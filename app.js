/**
 * FITMASS 30 JOURS - GRAISSE VISCÉRALE
 * App Logic & Interactivity
 */

import {
  ACTIVITY_KEYS,
  DAYS_PROGRAM,
  WORKOUT_TYPES,
  FULL_BODY_EXERCISES,
  EQUIPMENT_MODES,
  CARDIO_HIIT_SPEC,
  CORDE_SAUTER_SPEC,
  CARDIO_ZONE2_SPEC,
  RECUP_ACTIVE_SPEC,
  NUTRITION_GUIDELINES,
  SLEEP_GUIDELINES
} from './data.js';

import {
  startRealtimeSync,
  reconnectRoom,
  signInWithGoogle,
  signOutGoogle,
  isAuthenticated,
  pushStateToFirebase,
  pullStateFromFirebase,
  getRoomId,
  setRoomId,
  getUserName,
  setUserName,
  getSyncStatus,
  getShareInviteUrl
} from './firebase-sync.js';

const STORAGE_KEY = 'FITMASS_30_PROGRESS_V1';
let firebasePushTimeout = null;

// Initial Application State (v3: calendar dates 'YYYY-MM-DD' + temporal measurements)
let state = {
  version: 3,
  days: {}, // { '2026-11-28': { activity: 'muscu'|'zone2'|'hiit'|'corde'|'repos'|null, e: false, n: false, s: false, notes: '', sets: {} } }
  equipmentMode: 'salle',
  waist: { day1: '', day15: '', day30: '' },
  measurements: [] // [{ date: 'YYYY-MM-DD', weight: '', waist: '', chest: '', arms: '', thighs: '', hips: '' }]
};

// ==========================================================================
// DATE HELPERS (Local Timezone Safe)
// ==========================================================================

function formatDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayDateStr() {
  return formatDateStr(new Date());
}

function parseDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(dateStr, delta) {
  const dt = parseDateStr(dateStr);
  dt.setDate(dt.getDate() + delta);
  return formatDateStr(dt);
}

function isIsoDateKey(key) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key);
}

const WEEKDAYS_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

function formatFrenchDateLabel(dateStr) {
  const dt = parseDateStr(dateStr);
  const today = getTodayDateStr();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);

  const dayName = WEEKDAYS_FR[dt.getDay()];
  const dayNum = dt.getDate();
  const monthName = MONTHS_FR[dt.getMonth()];

  if (dateStr === today) return `Aujourd'hui • ${dayName} ${dayNum} ${monthName}`;
  if (dateStr === yesterday) return `Hier • ${dayName} ${dayNum} ${monthName}`;
  if (dateStr === tomorrow) return `Demain • ${dayName} ${dayNum} ${monthName}`;
  return `${dayName} ${dayNum} ${monthName} ${dt.getFullYear()}`;
}

// Selected Calendar State
let selectedDateStr = getTodayDateStr();
let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth(); // 0-11

// Timer State
let restTimerInterval = null;
let restTimerSeconds = 0;

let hiitTimerInterval = null;
let hiitState = {
  active: false,
  phase: 'warmup', // 'warmup', 'sprint', 'rest', 'cooldown', 'finished'
  round: 1,
  totalRounds: 10,
  secondsLeft: 0,
  isPaused: false
};

// Web Audio API for Timer Beeps (No external MP3 needed!)
function playAudioBeep(freq = 800, duration = 0.2, type = 'sine') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    console.warn('Audio not supported or blocked', e);
  }
}

// Ensure a day record exists with all required fields
function getDayData(dateStr) {
  if (!state.days[dateStr]) {
    return { activity: null, e: false, n: false, s: false, notes: '', sets: {} };
  }
  const d = state.days[dateStr];
  return {
    activity: d.activity ?? null,
    e: !!d.e,
    n: !!d.n,
    s: !!d.s,
    notes: d.notes || '',
    sets: d.sets || {}
  };
}

function ensureDayData(dateStr) {
  state.days[dateStr] = getDayData(dateStr);
  return state.days[dateStr];
}

// Migrate legacy 1..30 numeric state to date-keyed calendar state (v2)
function migrateStateIfNeeded(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return { version: 2, days: {}, equipmentMode: 'salle', waist: { day1: '', day15: '', day30: '' } };
  }

  const rawDays = rawState.days || {};
  const keys = Object.keys(rawDays);
  const hasIsoKeys = keys.some(isIsoDateKey);
  const numericKeys = keys.filter(k => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b);

  let migratedDays = {};

  if (!hasIsoKeys && numericKeys.length > 0) {
    // Find the highest legacy day with any recorded progress
    let maxActiveDay = 0;
    numericKeys.forEach(num => {
      const d = rawDays[num];
      if (!d) return;
      const hasSets = d.sets && Object.values(d.sets).some(Boolean);
      if (d.e || d.n || d.s || (d.notes && d.notes.trim() !== '') || hasSets) {
        if (num > maxActiveDay) maxActiveDay = num;
      }
    });

    if (maxActiveDay > 0) {
      const todayStr = getTodayDateStr();
      for (let i = 1; i <= 30; i++) {
        const old = rawDays[i];
        if (!old) continue;
        const hasSets = old.sets && Object.values(old.sets).some(Boolean);
        const hasAny = old.e || old.n || old.s || (old.notes && old.notes.trim() !== '') || hasSets;
        if (!hasAny) continue;

        const dateStr = addDays(todayStr, i - maxActiveDay);
        const legacyType = DAYS_PROGRAM[i - 1] ? DAYS_PROGRAM[i - 1].type : null;
        const activity = old.e ? legacyType : (hasSets ? 'muscu' : null);

        migratedDays[dateStr] = {
          activity,
          e: !!old.e,
          n: !!old.n,
          s: !!old.s,
          notes: old.notes || '',
          sets: old.sets || {}
        };
      }
    }
  } else {
    // Copy ISO date entries cleanly
    keys.forEach(k => {
      if (isIsoDateKey(k) && rawDays[k]) {
        const d = rawDays[k];
        migratedDays[k] = {
          activity: d.activity ?? null,
          e: !!d.e,
          n: !!d.n,
          s: !!d.s,
          notes: d.notes || '',
          sets: d.sets || {}
        };
      }
    });
  }

  const normalizedMeasurements = normalizeMeasurements(rawState.measurements);

  return {
    version: 3,
    days: migratedDays,
    equipmentMode: rawState.equipmentMode || 'salle',
    waist: rawState.waist || { day1: '', day15: '', day30: '' },
    measurements: normalizedMeasurements
  };
}

function normalizeMeasurements(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object') {
    list = Object.values(raw);
  }
  return list
    .filter(item => item && isIsoDateKey(item.date))
    .map(item => ({
      date: item.date,
      weight: item.weight ?? '',
      waist: item.waist ?? '',
      chest: item.chest ?? '',
      arms: item.arms ?? '',
      thighs: item.thighs ?? '',
      hips: item.hips ?? ''
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Load state from localStorage
function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      const needsSave = parsed.version !== 3;
      state = migrateStateIfNeeded(parsed);
      if (needsSave) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {
      console.error('Error reading localStorage', e);
    }
  } else {
    state = { version: 3, days: {}, equipmentMode: 'salle', waist: { day1: '', day15: '', day30: '' }, measurements: [] };
  }
}

// Save state to localStorage (always) + debounced sync to Firebase (only if signed in with Google)
function saveState(options = {}) {
  const { skipRemotePush = false } = options;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderStatsOverview();

  if (!skipRemotePush && isAuthenticated()) {
    if (firebasePushTimeout) clearTimeout(firebasePushTimeout);
    firebasePushTimeout = setTimeout(() => {
      pushStateToFirebase(state);
    }, 350);
  }
}

function renderSyncStatusBadge(info = getSyncStatus()) {
  const badge = document.getElementById('sync-status-badge');
  if (badge) {
    let dotClass = 'sync-dot-offline';
    let label = 'Local';
    if (info.status === 'connected') {
      dotClass = 'sync-dot-online';
      label = 'Sync';
    } else if (info.status === 'syncing') {
      dotClass = 'sync-dot-syncing';
      label = 'Sync...';
    } else if (info.status === 'signed_out') {
      dotClass = 'sync-dot-signed-out';
      label = 'Connexion';
    } else if (info.status === 'error') {
      dotClass = 'sync-dot-error';
      label = 'Erreur';
    }
    badge.innerHTML = `<span class="sync-dot ${dotClass}"></span><span>${label}</span>`;
    badge.title = info.lastErrorMessage || (info.isAuthenticated ? `Connecté : ${info.user?.email || ''} • Salon : ${info.roomId}` : 'Non connecté (cliquez pour vous connecter avec Google)');
  }

  // Also update live status text inside stats tab if visible
  const statusEl = document.getElementById('firebase-status-text');
  if (statusEl) {
    const map = {
      connected: '🟢 Connecté en temps réel (Google)',
      syncing: '🟡 Synchronisation en cours...',
      signed_out: '⚪ Non connecté (sauvegarde locale active)',
      offline: '🟠 Hors ligne (sauvegarde locale active)',
      error: `🔴 ${info.lastErrorMessage || 'Erreur Firebase'}`
    };
    statusEl.textContent = map[info.status] || '🟠 Mode local';
  }
  const metaEl = document.getElementById('firebase-last-sync-meta');
  if (metaEl) {
    if (info.lastSyncInfo && info.lastSyncInfo.updatedAt) {
      const d = new Date(info.lastSyncInfo.updatedAt);
      const when = isNaN(d.getTime()) ? info.lastSyncInfo.updatedAt : d.toLocaleString('fr-FR');
      metaEl.textContent = `Dernière synchro : ${when} par ${info.lastSyncInfo.updatedBy || 'Anonyme'}`;
    } else if (!info.isAuthenticated) {
      metaEl.textContent = 'Connectez-vous avec Google pour activer la synchronisation.';
    }
  }
}

function applyRemoteData(remote) {
  if (!remote || typeof remote !== 'object') return;
  const remoteDays = {};
  if (remote.days && typeof remote.days === 'object') {
    Object.keys(remote.days).forEach((k) => {
      if (isIsoDateKey(k) && remote.days[k]) {
        const d = remote.days[k];
        remoteDays[k] = {
          activity: d.activity ?? null,
          e: !!d.e,
          n: !!d.n,
          s: !!d.s,
          notes: d.notes || '',
          sets: d.sets || {}
        };
      }
    });
  }

  state.days = remoteDays;
  state.waist = remote.waist || state.waist || { day1: '', day15: '', day30: '' };
  state.measurements = normalizeMeasurements(remote.measurements ?? state.measurements);
  state.version = 3;

  saveState({ skipRemotePush: true });
  renderSelectedDayCard();
  renderCalendar();
  renderStatsTab();

  // If day detail modal is currently open, keep it fresh
  const modal = document.getElementById('day-modal');
  if (modal && modal.classList.contains('open')) {
    window.openDayDetail(selectedDateStr);
  }
}

function connectFirebaseSync() {
  startRealtimeSync(
    () => state,
    (remote) => applyRemoteData(remote),
    (statusInfo) => renderSyncStatusBadge(statusInfo),
    (authInfo) => {
      renderSyncStatusBadge(authInfo);
      renderStatsTab();
    }
  );
}

// Check if a real sport activity was performed on EACH of the 3 days strictly before dateStr (J-3, J-2, J-1)
function hasRecentWorkoutInLast3Days(dateStr) {
  for (let offset = 1; offset <= 3; offset++) {
    const prevDate = addDays(dateStr, -offset);
    const d = getDayData(prevDate);
    const hasSport = ACTIVITY_KEYS.includes(d.activity) || (d.e && d.activity !== 'repos');
    if (!hasSport) {
      return false;
    }
  }
  return true;
}

// Sport point rule:
// - If day is marked as Pause / Repos ('repos'), it counts ONLY if J-3, J-2 and J-1 ALL had a sport activity.
// - Otherwise, it counts when E is checked.
function doesDayCountForSport(dateStr) {
  const d = getDayData(dateStr);
  if (d.activity === 'repos') {
    return hasRecentWorkoutInLast3Days(dateStr);
  }
  return !!d.e;
}

// Monthly Stats Calculation (tied to currently displayed calendar month)
function calculateStats() {
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const mStr = String(viewMonth + 1).padStart(2, '0');
  let eCount = 0, nCount = 0, sCount = 0, perfectDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dStr = String(day).padStart(2, '0');
    const dateStr = `${viewYear}-${mStr}-${dStr}`;
    const d = getDayData(dateStr);
    const sportOk = doesDayCountForSport(dateStr);
    if (sportOk) eCount++;
    if (d.n) nCount++;
    if (d.s) sCount++;
    if (sportOk && d.n && d.s) perfectDays++;
  }
  return {
    eCount,
    nCount,
    sCount,
    perfectDays,
    totalDays: daysInMonth,
    monthLabel: `${MONTHS_FR[viewMonth]} ${viewYear}`
  };
}

// Render Overview Header Stats (for viewed month)
function renderStatsOverview() {
  const { eCount, nCount, sCount, perfectDays, totalDays, monthLabel } = calculateStats();
  const elE = document.getElementById('stat-e');
  const elN = document.getElementById('stat-n');
  const elS = document.getElementById('stat-s');
  const elTotal = document.getElementById('stat-total');
  const elBar = document.getElementById('overall-progress-bar');
  const elMonthLabel = document.getElementById('stats-month-label');
  const elMonthPct = document.getElementById('stats-month-pct');

  const totalChecks = eCount + nCount + sCount;
  const maxChecks = totalDays * 3;
  const pct = maxChecks > 0 ? Math.round((totalChecks / maxChecks) * 100) : 0;

  if (elMonthLabel) elMonthLabel.textContent = `📊 Bilan : ${monthLabel}`;
  if (elMonthPct) elMonthPct.textContent = `${pct}%`;

  if (elE) elE.textContent = `${eCount}/${totalDays}`;
  if (elN) elN.textContent = `${nCount}/${totalDays}`;
  if (elS) elS.textContent = `${sCount}/${totalDays}`;
  if (elTotal) elTotal.textContent = `${perfectDays}/${totalDays}`;

  if (elBar) {
    elBar.style.width = `${pct}%`;
  }
}

// ==========================================================================
// ADAPTIVE RECOMMENDATION ENGINE
// Rythme de référence : la musculation revient 1 fois toutes les 2 activités,
// entrecoupée des 3 autres (HIIT, Endurance, Corde à sauter).
// Les pauses ('repos') ne cassent jamais le rythme.
// ==========================================================================

const CARDIO_CYCLE_ORDER = ['hiit', 'zone2', 'corde'];

function getRecommendationForDate(targetDateStr) {
  // Collect all real workout days strictly before targetDateStr
  const priorWorkouts = Object.keys(state.days)
    .filter(k => isIsoDateKey(k) && k < targetDateStr)
    .sort()
    .map(dateStr => ({ dateStr, activity: state.days[dateStr].activity }))
    .filter(entry => ACTIVITY_KEYS.includes(entry.activity));

  if (priorWorkouts.length === 0) {
    return {
      type: 'muscu',
      reason: 'Début de cycle : commencez par la Musculation Full Body'
    };
  }

  const lastWorkout = priorWorkouts[priorWorkouts.length - 1];

  // If the last performed workout was NOT muscu, recommend muscu (1 every 2 activities)
  if (lastWorkout.activity !== 'muscu') {
    const lastLabel = WORKOUT_TYPES[lastWorkout.activity]?.label || lastWorkout.activity;
    return {
      type: 'muscu',
      reason: `Alternance 1/2 : votre dernière séance était ${lastLabel}`
    };
  }

  // Last performed workout WAS muscu -> pick among the 3 cardio/other activities
  const windowStart = addDays(targetDateStr, -21);
  const recentCounts = { hiit: 0, zone2: 0, corde: 0 };
  const lastDoneDate = { hiit: '', zone2: '', corde: '' };

  priorWorkouts.forEach(({ dateStr, activity }) => {
    if (CARDIO_CYCLE_ORDER.includes(activity)) {
      if (dateStr >= windowStart) {
        recentCounts[activity]++;
      }
      lastDoneDate[activity] = dateStr;
    }
  });

  // Sort candidates by: 1) lowest recent count, 2) oldest lastDoneDate ('' first), 3) reference order
  const sorted = [...CARDIO_CYCLE_ORDER].sort((a, b) => {
    if (recentCounts[a] !== recentCounts[b]) {
      return recentCounts[a] - recentCounts[b];
    }
    if (lastDoneDate[a] !== lastDoneDate[b]) {
      if (!lastDoneDate[a]) return -1;
      if (!lastDoneDate[b]) return 1;
      return lastDoneDate[a].localeCompare(lastDoneDate[b]);
    }
    return CARDIO_CYCLE_ORDER.indexOf(a) - CARDIO_CYCLE_ORDER.indexOf(b);
  });

  const best = sorted[0];
  const bestLabel = WORKOUT_TYPES[best].label;
  const reason = recentCounts[best] === 0
    ? `Équilibre cardio : ${bestLabel} non pratiquée récemment`
    : `Alternance après Musculation : ${bestLabel} la moins récente`;

  return { type: best, reason };
}

// Render Equipment Selector
function renderEquipmentSelector() {
  const container = document.getElementById('equipment-selector-container');
  if (!container) return;

  container.innerHTML = `
    <div class="equipment-selector-card">
      <div class="equipment-header">
        <span class="equipment-title">Mode d'équipement Musculation</span>
        <span style="font-size: 11px; color: var(--text-muted);">Modifiable à tout moment</span>
      </div>
      <div class="equipment-options">
        ${Object.keys(EQUIPMENT_MODES).map(key => {
          const mode = EQUIPMENT_MODES[key];
          const isActive = state.equipmentMode === key;
          return `
            <button class="equip-btn ${isActive ? 'active' : ''}" data-mode="${key}">
              ${mode.label}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('.equip-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      state.equipmentMode = e.currentTarget.getAttribute('data-mode');
      saveState();
      renderEquipmentSelector();
      renderSelectedDayCard();
      renderCalendar();
    });
  });
}

// ==========================================================================
// SELECTED DAY QUICK ACTION CARD + CALENDAR VIEW
// ==========================================================================

function renderSelectedDayCard() {
  const container = document.getElementById('selected-day-card-container');
  if (!container) return;

  const dayData = getDayData(selectedDateStr);
  const rec = getRecommendationForDate(selectedDateStr);
  const recType = WORKOUT_TYPES[rec.type];
  const activeType = dayData.activity ? WORKOUT_TYPES[dayData.activity] : null;
  const isToday = selectedDateStr === getTodayDateStr();

  const choiceKeys = ['muscu', 'zone2', 'hiit', 'corde', 'repos'];

  container.innerHTML = `
    <div class="selected-day-card">
      <!-- Date Header Navigation -->
      <div class="selected-day-header">
        <button class="cal-nav-btn" onclick="window.shiftSelectedDate(-1)" title="Jour précédent">‹</button>
        <div class="selected-day-title-wrap">
          <div class="selected-day-date">${formatFrenchDateLabel(selectedDateStr)}</div>
          ${!isToday ? `<button class="today-pill-btn" onclick="window.jumpToToday()">Revenir à aujourd'hui</button>` : ''}
        </div>
        <button class="cal-nav-btn" onclick="window.shiftSelectedDate(1)" title="Jour suivant">›</button>
      </div>

      <!-- Adaptive Recommendation Banner -->
      <div class="recommendation-banner" style="border-left-color: ${recType.color};">
        <div class="rec-info">
          <div class="rec-eyebrow">💡 Recommandation du jour</div>
          <div class="rec-title" style="color: ${recType.color};">${recType.emoji} ${recType.label}</div>
          <div class="rec-reason">${rec.reason}</div>
        </div>
        ${dayData.activity !== rec.type ? `
          <button class="rec-apply-btn" style="background: ${recType.badgeBg};" onclick="window.selectDayActivity('${selectedDateStr}', '${rec.type}')">
            Choisir
          </button>
        ` : `
          <span class="rec-followed-badge">✓ Choisie</span>
        `}
      </div>

      <!-- 1-Tap Activity / Pause Chooser -->
      <div class="activity-picker-label">Votre choix pour ce jour (1 tap) :</div>
      <div class="activity-picker-grid">
        ${choiceKeys.map(key => {
          const wt = WORKOUT_TYPES[key];
          const isSelected = dayData.activity === key;
          const isRec = rec.type === key;
          return `
            <button
              class="activity-pick-btn ${isSelected ? 'selected' : ''} ${isRec && !isSelected ? 'recommended-hint' : ''}"
              style="${isSelected ? `background: ${wt.bg}; border-color: ${wt.color}; color: #fff; box-shadow: 0 0 14px ${wt.bg};` : ''}"
              onclick="window.selectDayActivity('${selectedDateStr}', '${key}')">
              <span class="act-emoji">${wt.emoji}</span>
              <span class="act-label">${wt.label}</span>
            </button>
          `;
        }).join('')}
      </div>

      <!-- Launch Workout / Details Button when an activity is selected -->
      ${activeType && dayData.activity !== 'repos' ? `
        <button class="open-session-btn" style="background: ${activeType.badgeBg};" onclick="window.openDayDetail('${selectedDateStr}')">
          <span>▶ Ouvrir la séance : ${activeType.label}</span>
        </button>
      ` : `
        ${dayData.activity === 'repos' ? (() => {
          const earned = hasRecentWorkoutInLast3Days(selectedDateStr);
          return `
            <div class="pause-rule-banner ${earned ? 'earned' : 'not-earned'}">
              ${earned
                ? '✅ Pause active : compte comme 1 point Sport (séance réalisée à J-3, J-2 et J-1).'
                : 'ℹ️ Pause non comptée en point Sport (il faut une séance à J-3, J-2 et J-1).'}
            </div>
          `;
        })() : ''}
        <button class="day-open-btn" style="margin-top: 10px;" onclick="window.openDayDetail('${selectedDateStr}')">
          <span>${dayData.activity === 'repos' ? '🌙 Détails du jour de pause' : '📋 Voir les détails du jour'}</span> →
        </button>
      `}

      <!-- Daily E / N / S Tracking (Unchanged) -->
      <div class="check-buttons-row mt-12">
        <button class="check-btn ${doesDayCountForSport(selectedDateStr) ? 'e-checked' : ''}" onclick="window.toggleCheck('${selectedDateStr}', 'e')">
          <span class="letter">E</span>
          <span class="sub">${dayData.activity === 'repos' ? (hasRecentWorkoutInLast3Days(selectedDateStr) ? 'Pause ✓' : 'Pause (0pt)') : 'Entraînement'}</span>
        </button>
        <button class="check-btn ${dayData.n ? 'n-checked' : ''}" onclick="window.toggleCheck('${selectedDateStr}', 'n')" title="Valider si YAZIO indique une journée verte (déficit calorique)">
          <span class="letter">N</span>
          <span class="sub">YAZIO Vert</span>
        </button>
        <button class="check-btn ${dayData.s ? 's-checked' : ''}" onclick="window.toggleCheck('${selectedDateStr}', 's')">
          <span class="letter">S</span>
          <span class="sub">Sommeil 8h</span>
        </button>
      </div>
    </div>
  `;
}

function renderCalendar() {
  const container = document.getElementById('calendar-view-container');
  if (!container) return;

  const todayStr = getTodayDateStr();
  const firstDay = new Date(viewYear, viewMonth, 1);
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7;

  const weekdaysShort = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  let cellsHTML = '';
  for (let i = 0; i < startOffset; i++) {
    cellsHTML += `<div class="cal-cell empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const mStr = String(viewMonth + 1).padStart(2, '0');
    const dStr = String(day).padStart(2, '0');
    const dateStr = `${viewYear}-${mStr}-${dStr}`;
    const dayData = getDayData(dateStr);
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === selectedDateStr;
    const activeType = dayData.activity ? WORKOUT_TYPES[dayData.activity] : null;
    const sportOk = doesDayCountForSport(dateStr);
    const isCompleted = sportOk && dayData.n && dayData.s;

    // Show subtle recommendation hint for today if no activity chosen yet
    let hintHTML = '';
    if (!activeType && isToday) {
      const rec = getRecommendationForDate(dateStr);
      hintHTML = `<span class="cal-cell-hint" title="Recommandé : ${WORKOUT_TYPES[rec.type].label}">${WORKOUT_TYPES[rec.type].emoji}</span>`;
    }

    cellsHTML += `
      <button
        class="cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isCompleted ? 'completed' : ''}"
        onclick="window.selectCalendarDate('${dateStr}')">
        <span class="cal-day-num">${day}</span>
        ${activeType ? `
          <span class="cal-activity-pill" style="background: ${activeType.bg}; color: ${activeType.color}; border-color: ${activeType.color};">
            ${activeType.emoji}
          </span>
        ` : hintHTML}
        <div class="cal-dots">
          ${sportOk ? '<span class="cal-dot dot-e"></span>' : ''}
          ${dayData.n ? '<span class="cal-dot dot-n"></span>' : ''}
          ${dayData.s ? '<span class="cal-dot dot-s"></span>' : ''}
        </div>
      </button>
    `;
  }

  container.innerHTML = `
    <div class="calendar-card">
      <div class="calendar-header">
        <button class="cal-nav-btn" onclick="window.changeCalendarMonth(-1)" title="Mois précédent">‹</button>
        <div class="calendar-month-title">${MONTHS_FR[viewMonth]} ${viewYear}</div>
        <button class="cal-nav-btn" onclick="window.changeCalendarMonth(1)" title="Mois suivant">›</button>
      </div>

      <div class="calendar-weekdays">
        ${weekdaysShort.map(w => `<div class="cal-weekday">${w}</div>`).join('')}
      </div>

      <div class="calendar-grid">
        ${cellsHTML}
      </div>

      <div class="calendar-legend">
        <span><i class="cal-dot dot-e"></i> Sport (E)</span>
        <span><i class="cal-dot dot-n"></i> Yazio (N)</span>
        <span><i class="cal-dot dot-s"></i> Sommeil (S)</span>
      </div>
    </div>
  `;
}

window.selectCalendarDate = function(dateStr) {
  selectedDateStr = dateStr;
  const dt = parseDateStr(dateStr);
  viewYear = dt.getFullYear();
  viewMonth = dt.getMonth();
  renderStatsOverview();
  renderSelectedDayCard();
  renderCalendar();
};

window.shiftSelectedDate = function(delta) {
  window.selectCalendarDate(addDays(selectedDateStr, delta));
};

window.jumpToToday = function() {
  window.selectCalendarDate(getTodayDateStr());
};

window.changeCalendarMonth = function(delta) {
  viewMonth += delta;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear--;
  } else if (viewMonth > 11) {
    viewMonth = 0;
    viewYear++;
  }
  renderStatsOverview();
  renderCalendar();
};

window.selectDayActivity = function(dateStr, activityKey) {
  const dayData = ensureDayData(dateStr);
  // Tap again on already selected activity clears it back to null
  dayData.activity = dayData.activity === activityKey ? null : activityKey;
  playAudioBeep(dayData.activity ? 780 : 420, 0.09);
  saveState();
  renderSelectedDayCard();
  renderCalendar();
};

// Toggle Checkbox (E, N, S)
window.toggleCheck = function(dateStr, key) {
  const dayData = ensureDayData(dateStr);
  dayData[key] = !dayData[key];
  playAudioBeep(dayData[key] ? 900 : 400, 0.1);
  saveState();
  renderSelectedDayCard();
  renderCalendar();
};

// Open Day Detail Modal
window.openDayDetail = function(dateStr) {
  const dayData = getDayData(dateStr);
  const rec = getRecommendationForDate(dateStr);
  const effectiveType = dayData.activity || rec.type;
  const wType = WORKOUT_TYPES[effectiveType] || WORKOUT_TYPES.repos;
  const modeObj = EQUIPMENT_MODES[state.equipmentMode];

  const modal = document.getElementById('day-modal');
  const body = document.getElementById('day-modal-body');

  let detailHTML = '';

  if (effectiveType === 'muscu') {
    // Calcul de la progression des séries
    let totalWorkoutSets = 0;
    let completedWorkoutSets = 0;
    FULL_BODY_EXERCISES.forEach((ex, exIdx) => {
      totalWorkoutSets += ex.sets;
      for (let s = 0; s < ex.sets; s++) {
        if (dayData.sets && dayData.sets[`${exIdx}_${s}`]) {
          completedWorkoutSets++;
        }
      }
    });

    const setsPct = Math.round((completedWorkoutSets / totalWorkoutSets) * 100);

    detailHTML = `
      <div style="background: rgba(239, 35, 60, 0.08); border-left: 3px solid var(--accent-red); padding: 10px 14px; border-radius: 8px; margin-bottom: 14px; font-size: 13px;">
        <strong>Mode actif :</strong> ${modeObj.label}<br/>
        <span style="color: var(--text-muted); font-size: 12px;">Durée estimée : 45 min. Repos : 60s entre chaque série.</span>
      </div>

      <!-- Workout Sets Overall Progress Card -->
      <div class="workout-progress-card">
        <div class="workout-progress-header">
          <span>📊 Progression de la Séance</span>
          <span style="color: ${completedWorkoutSets === totalWorkoutSets ? 'var(--color-green)' : 'var(--accent-red)'}; font-weight: 800;">
            ${completedWorkoutSets} / ${totalWorkoutSets} séries (${setsPct}%)
          </span>
        </div>
        <div class="progress-bar-container" style="margin-top: 6px;">
          <div class="progress-bar-fill" style="width: ${setsPct}%; background: ${completedWorkoutSets === totalWorkoutSets ? 'var(--color-green)' : 'var(--accent-red)'};"></div>
        </div>
      </div>

      <!-- Built-in Rest Timer -->
      <div class="rest-timer-box">
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Chrono de Repos entre séries (60s)</div>
        <div class="timer-display" id="rest-timer-text">00:00</div>
        <div class="timer-controls">
          <button class="btn-primary" onclick="window.startRestTimer(60)">Start 60s</button>
          <button class="btn-secondary" onclick="window.stopRestTimer()">Stop / Reset</button>
        </div>
      </div>

      <h3 style="font-size: 15px; font-weight: 700; margin: 16px 0 10px;">Les 6 Exercices & Valider vos Séries :</h3>
      ${FULL_BODY_EXERCISES.map((ex, idx) => {
        const varInfo = ex.variations[state.equipmentMode];
        const setsHTML = Array.from({ length: ex.sets }).map((_, sIdx) => {
          const setKey = `${idx}_${sIdx}`;
          const isChecked = dayData.sets && dayData.sets[setKey];
          return `
            <button class="set-check-btn ${isChecked ? 'checked' : ''}" onclick="window.toggleSetCheck('${dateStr}', ${idx}, ${sIdx})">
              <span>Série ${sIdx + 1}</span> ${isChecked ? '✓' : ''}
            </button>
          `;
        }).join('');

        return `
          <div class="exercise-card">
            <div class="exercise-header">
              <div class="exercise-title">${idx + 1}. ${varInfo.title}</div>
              <div class="exercise-focus">${ex.focus}</div>
            </div>
            <div class="exercise-specs">
              <div class="spec-item">Séries: <span class="highlight">${ex.sets}</span></div>
              <div class="spec-item">Reps: <span class="highlight">${ex.reps}</span></div>
              <div class="spec-item">Tempo: <span class="highlight">${ex.tempo}</span></div>
              <div class="spec-item">Repos: <span class="highlight">${ex.rest}s</span></div>
            </div>
            <div class="variation-box">
              <div class="variation-tip">💡 <em>${varInfo.tip}</em></div>
            </div>
            
            <div class="sets-container">
              <div class="sets-header">
                <span>Cocher les séries réalisées (${ex.sets} séries)</span>
              </div>
              <div class="sets-row">
                ${setsHTML}
              </div>
            </div>
          </div>
        `;
      }).join('')}
    `;
  } else if (effectiveType === 'hiit') {
    detailHTML = `
      <div class="guide-card mb-16">
        <div class="guide-card-header">
          <div class="guide-icon-badge" style="background: var(--accent-red);">⚡</div>
          <div class="guide-title">Protocole Cardio Fractionné (HIIT) ~25 min</div>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">${CARDIO_HIIT_SPEC.why}</p>

        <div style="background: rgba(0,0,0,0.3); padding: 12px; border-radius: 8px; font-size: 13px; margin-bottom: 14px;">
          • <strong>Échauffement :</strong> 10 min allure facile progressive<br/>
          • <strong>Bloc HIIT :</strong> 10 séries de [20 sec SPRINT MAX / 40 sec Récupération lente]<br/>
          • <strong>Retour au calme :</strong> 5 min marche
        </div>

        <button class="btn-primary" style="width: 100%; justify-content: center;" onclick="window.openHiitTimerModal()">
          ⏱️ Lancer le Chrono Guidé HIIT (10x 20s/40s)
        </button>
      </div>
    `;
  } else if (effectiveType === 'corde') {
    detailHTML = `
      <div class="guide-card mb-16">
        <div class="guide-card-header">
          <div class="guide-icon-badge" style="background: #ff5722;">🔥</div>
          <div class="guide-title">Séance Corde à Sauter (42 Phases · ~30 min)</div>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">${CORDE_SAUTER_SPEC.why}</p>

        <div style="background: rgba(255, 87, 34, 0.1); border-left: 3px solid #ff5722; padding: 12px; border-radius: 8px; font-size: 13px; margin-bottom: 14px;">
          • <strong>1. Échauffement :</strong> ${CORDE_SAUTER_SPEC.warmupLabel}<br/>
          • <strong>2. Bloc 20 tours :</strong> ${CORDE_SAUTER_SPEC.protocol}<br/>
          • <strong>3. Fin de séance :</strong> ${CORDE_SAUTER_SPEC.cooldownLabel}<br/>
          • <strong>Conseil technique :</strong> ${CORDE_SAUTER_SPEC.tips}
        </div>

        <button class="btn-primary" style="width: 100%; justify-content: center; background: #ff5722; border-color: #ff5722; box-shadow: 0 8px 25px rgba(255, 87, 34, 0.3);" onclick="window.openRopeTimerModal()">
          ⏱️ Lancer le Chrono Guidé (42 Phases)
        </button>
      </div>
    `;
  } else if (effectiveType === 'zone2') {
    detailHTML = `
      <div class="guide-card">
        <div class="guide-card-header">
          <div class="guide-icon-badge" style="background: var(--color-blue);">🫀</div>
          <div class="guide-title">Cardio Zone 2 - Endurance (45 min)</div>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">${CARDIO_ZONE2_SPEC.why}</p>

        <div style="background: rgba(0,180,216,0.1); border-left: 3px solid var(--color-blue); padding: 10px 14px; border-radius: 8px; font-size: 13px; margin-bottom: 12px;">
          • <strong>Allure :</strong> Continu & confortable (60-70% FC Max)<br/>
          • <strong>Test ultime :</strong> Vous devez pouvoir tenir une conversation sans vous étouffer.<br/>
          • <strong>Choix :</strong> Course à pied, vélo, rameur, SkiErg, assault bike.
        </div>

        <p style="font-size: 12px; color: var(--text-muted);">💡 <em>${CARDIO_ZONE2_SPEC.tips}</em></p>
      </div>
    `;
  } else {
    detailHTML = `
      <div class="guide-card">
        <div class="guide-card-header">
          <div class="guide-icon-badge" style="background: var(--color-purple);">🌙</div>
          <div class="guide-title">Pause / Jour de Repos</div>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
          Journée dédiée au sommeil profond, à la baisse du cortisol et à la reconstruction musculaire. Cette pause ne casse pas votre rythme de recommandations !
        </p>

        <div class="list-check mb-12">
          <li>8 heures de sommeil complet par nuit.</li>
          <li>10 000 pas de marche douce pour favoriser le retour veineux.</li>
          <li>Zéro écran 45 min avant de dormir.</li>
        </div>
      </div>
    `;
  }

  const choiceKeys = ['muscu', 'zone2', 'hiit', 'corde', 'repos'];

  body.innerHTML = `
    <div class="modal-header">
      <div class="modal-title-group">
        <div style="font-size: 12px; font-weight: 800; color: ${wType.color}; text-transform: uppercase;">
          ${formatFrenchDateLabel(dateStr)}
        </div>
        <h2>${dayData.activity ? `${wType.emoji} ${wType.label}` : `💡 Conseil : ${wType.label}`}</h2>
      </div>
      <button class="close-btn" onclick="window.closeModal('day-modal')">✕</button>
    </div>

    <!-- 1-Tap Activity Switcher inside Modal -->
    <div class="activity-picker-grid mb-12">
      ${choiceKeys.map(key => {
        const wt = WORKOUT_TYPES[key];
        const isSelected = dayData.activity === key;
        return `
          <button
            class="activity-pick-btn ${isSelected ? 'selected' : ''}"
            style="${isSelected ? `background: ${wt.bg}; border-color: ${wt.color}; color: #fff;` : ''}"
            onclick="window.selectDayActivityModal('${dateStr}', '${key}')">
            <span class="act-emoji">${wt.emoji}</span>
            <span class="act-label">${wt.shortLabel}</span>
          </button>
        `;
      }).join('')}
    </div>

    <!-- Quick Checkins Bar inside Modal (E, N, S unchanged) -->
    <div class="check-buttons-row mb-16">
      <button class="check-btn ${doesDayCountForSport(dateStr) ? 'e-checked' : ''}" onclick="window.toggleCheckModal('${dateStr}', 'e')">
        <span class="letter">E</span>
        <span class="sub">${dayData.activity === 'repos' ? (hasRecentWorkoutInLast3Days(dateStr) ? 'Pause ✓' : 'Pause (0pt)') : 'Entraînement'}</span>
      </button>
      <button class="check-btn ${dayData.n ? 'n-checked' : ''}" onclick="window.toggleCheckModal('${dateStr}', 'n')">
        <span class="letter">N</span>
        <span class="sub">YAZIO Vert</span>
      </button>
      <button class="check-btn ${dayData.s ? 's-checked' : ''}" onclick="window.toggleCheckModal('${dateStr}', 's')">
        <span class="letter">S</span>
        <span class="sub">Sommeil 8h</span>
      </button>
    </div>

    ${detailHTML}
  `;

  modal.classList.add('open');
};

window.selectDayActivityModal = function(dateStr, activityKey) {
  window.selectDayActivity(dateStr, activityKey);
  window.openDayDetail(dateStr);
};

window.toggleCheckModal = function(dateStr, key) {
  window.toggleCheck(dateStr, key);
  window.openDayDetail(dateStr);
};

window.toggleSetCheck = function(dateStr, exIdx, setIdx) {
  const dayData = ensureDayData(dateStr);
  if (!dayData.activity) {
    dayData.activity = 'muscu';
  }
  if (!dayData.sets) {
    dayData.sets = {};
  }

  const setKey = `${exIdx}_${setIdx}`;
  dayData.sets[setKey] = !dayData.sets[setKey];

  playAudioBeep(dayData.sets[setKey] ? 850 : 450, 0.08);

  // Check if all sets for this day are completed
  let totalSets = 0;
  let completedSets = 0;
  FULL_BODY_EXERCISES.forEach((ex, i) => {
    totalSets += ex.sets;
    for (let s = 0; s < ex.sets; s++) {
      if (dayData.sets[`${i}_${s}`]) {
        completedSets++;
      }
    }
  });

  // Auto-check Entraînement (E) if all 21 sets are completed
  if (completedSets === totalSets && !dayData.e) {
    dayData.e = true;
  }

  saveState();
  renderSelectedDayCard();
  renderCalendar();
  window.openDayDetail(dateStr);
};

window.closeModal = function(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('open');
};

// Rest Timer Functions
window.startRestTimer = function(seconds) {
  window.stopRestTimer();
  restTimerSeconds = seconds;
  updateRestTimerDisplay();

  playAudioBeep(600, 0.15);

  restTimerInterval = setInterval(() => {
    restTimerSeconds--;
    updateRestTimerDisplay();
    if (restTimerSeconds <= 0) {
      window.stopRestTimer();
      playAudioBeep(1200, 0.6, 'square');
      alert('⏰ TEMPS DE REPOS TERMINÉ ! Série suivante !');
    }
  }, 1000);
};

window.stopRestTimer = function() {
  if (restTimerInterval) clearInterval(restTimerInterval);
  restTimerInterval = null;
  restTimerSeconds = 0;
  updateRestTimerDisplay();
};

function updateRestTimerDisplay() {
  const el = document.getElementById('rest-timer-text');
  if (!el) return;
  const m = Math.floor(restTimerSeconds / 60);
  const s = restTimerSeconds % 60;
  el.textContent = `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
}

// HIIT Timer Interactive Modal
window.openHiitTimerModal = function() {
  window.closeModal('day-modal');
  const modal = document.getElementById('hiit-modal');
  if (modal) modal.classList.add('open');
  resetHiitState();
  renderHiitTimer();
};

function resetHiitState() {
  if (hiitTimerInterval) clearInterval(hiitTimerInterval);
  hiitState = {
    active: false,
    phase: 'warmup',
    round: 1,
    totalRounds: 10,
    secondsLeft: 600, // 10 min warmup
    isPaused: false
  };
}

function renderHiitTimer() {
  const body = document.getElementById('hiit-modal-body');
  if (!body) return;

  let badgeClass = 'hiit-phase-warmup';
  let phaseText = 'ÉCHAUFFEMENT (10 MIN)';

  if (hiitState.phase === 'sprint') {
    badgeClass = 'hiit-phase-sprint';
    phaseText = `⚡ SPRINT MAXIMUM (20 SEC)`;
  } else if (hiitState.phase === 'rest') {
    badgeClass = 'hiit-phase-rest';
    phaseText = `🟢 RÉCUPÉRATION LENTE (40 SEC)`;
  } else if (hiitState.phase === 'cooldown') {
    badgeClass = 'hiit-phase-cooldown';
    phaseText = `🧘 RETOUR AU CALME (5 MIN)`;
  } else if (hiitState.phase === 'finished') {
    badgeClass = 'hiit-phase-rest';
    phaseText = `🏆 SÉANCE HIIT TERMINÉE !`;
  }

  const m = Math.floor(hiitState.secondsLeft / 60);
  const s = hiitState.secondsLeft % 60;
  const timeFormatted = `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;

  body.innerHTML = `
    <div class="modal-header">
      <div class="modal-title-group">
        <h2>Chrono HIIT 10× (20″ / 40″)</h2>
        <p>Suivez les signaux visuels et sonores</p>
      </div>
      <button class="close-btn" onclick="window.closeModal('hiit-modal')">✕</button>
    </div>

    <div class="hiit-container">
      <div class="hiit-phase-badge ${badgeClass}">${phaseText}</div>

      <div class="hiit-timer-large">${timeFormatted}</div>

      <div class="hiit-round-counter">
        ${hiitState.phase === 'sprint' || hiitState.phase === 'rest' ? `SÉRIE : ${hiitState.round} / ${hiitState.totalRounds}` : ''}
      </div>

      <div class="timer-controls">
        ${!hiitState.active ? `
          <button class="btn-primary" onclick="window.startHiitTimer()">DÉMARRER</button>
        ` : `
          <button class="btn-secondary" onclick="window.togglePauseHiit()">
            ${hiitState.isPaused ? 'REPRENDRE' : 'PAUSE'}
          </button>
        `}
        <button class="btn-secondary" onclick="window.skipHiitPhase()">PASSER À LA SUITE</button>
        <button class="btn-secondary" onclick="window.resetHiitTimer()">RESET</button>
      </div>
    </div>
  `;
}

window.startHiitTimer = function() {
  if (hiitState.active) return;
  hiitState.active = true;
  hiitState.isPaused = false;
  playAudioBeep(800, 0.2);

  hiitTimerInterval = setInterval(() => {
    if (hiitState.isPaused) return;

    hiitState.secondsLeft--;
    if (hiitState.secondsLeft <= 0) {
      advanceHiitPhase();
    }
    renderHiitTimer();
  }, 1000);
  renderHiitTimer();
};

window.togglePauseHiit = function() {
  hiitState.isPaused = !hiitState.isPaused;
  renderHiitTimer();
};

window.skipHiitPhase = function() {
  advanceHiitPhase();
  renderHiitTimer();
};

window.resetHiitTimer = function() {
  resetHiitState();
  renderHiitTimer();
};

function advanceHiitPhase() {
  if (hiitState.phase === 'warmup') {
    hiitState.phase = 'sprint';
    hiitState.secondsLeft = 20;
    hiitState.round = 1;
    playAudioBeep(1200, 0.4, 'square');
  } else if (hiitState.phase === 'sprint') {
    hiitState.phase = 'rest';
    hiitState.secondsLeft = 40;
    playAudioBeep(500, 0.3);
  } else if (hiitState.phase === 'rest') {
    if (hiitState.round < hiitState.totalRounds) {
      hiitState.round++;
      hiitState.phase = 'sprint';
      hiitState.secondsLeft = 20;
      playAudioBeep(1200, 0.4, 'square');
    } else {
      hiitState.phase = 'cooldown';
      hiitState.secondsLeft = 300; // 5 min
      playAudioBeep(700, 0.4);
    }
  } else if (hiitState.phase === 'cooldown') {
    hiitState.phase = 'finished';
    hiitState.secondsLeft = 0;
    if (hiitTimerInterval) clearInterval(hiitTimerInterval);
    hiitState.active = false;
    playAudioBeep(1000, 0.8, 'triangle');
  }
}

// ==========================================================================
// CHRONO CORDE À SAUTER (42 PHASES)
// 1. Échauffement (5 min)
// 20× [ 20s Pause / 40s Corde à sauter ]
// 42. Retour au calme / Étirements (5 min)
// ==========================================================================

function generateRopePhases() {
  const phases = [];

  // Phase 1 : 5 minutes d'échauffement
  phases.push({
    phaseIndex: 1,
    name: 'ÉCHAUFFEMENT',
    type: 'warmup',
    duration: 300, // 5 min = 300 s
    label: 'Échauffement articulaire & petits sautillements légers',
    badgeClass: 'hiit-phase-warmup'
  });

  // 20 fois : { 20s de pause suivi de 40s de corde à sauter }
  for (let r = 1; r <= 20; r++) {
    // Phase pause (20s)
    phases.push({
      phaseIndex: phases.length + 1,
      name: `PAUSE (TOUR ${r}/20)`,
      type: 'pause',
      round: r,
      totalRounds: 20,
      duration: 20,
      label: 'Respirez profondément, relâchez les épaules',
      badgeClass: 'rope-phase-pause'
    });

    // Phase corde (40s)
    phases.push({
      phaseIndex: phases.length + 1,
      name: `CORDE À SAUTER (TOUR ${r}/20)`,
      type: 'jump',
      round: r,
      totalRounds: 20,
      duration: 40,
      label: '40 SEC DE SAUTS DYNAMIQUES !',
      badgeClass: 'rope-phase-jump'
    });
  }

  // Phase 42 : 5 minutes de retour au calme / étirements
  phases.push({
    phaseIndex: 42,
    name: 'RETOUR AU CALME & ÉTIREMENTS',
    type: 'cooldown',
    duration: 300, // 5 min = 300 s
    label: 'Marche lente, respiration ventrale & étirements doux',
    badgeClass: 'hiit-phase-cooldown'
  });

  return phases;
}

const ROPE_PHASES = generateRopePhases();
let ropeTimerInterval = null;
let ropeState = {
  active: false,
  currentPhaseIdx: 0,
  secondsLeft: 300,
  isPaused: false,
  finished: false
};

window.openRopeTimerModal = function() {
  window.closeModal('day-modal');
  const modal = document.getElementById('rope-modal');
  if (modal) modal.classList.add('open');
  resetRopeState();
  renderRopeTimer();
};

function resetRopeState() {
  if (ropeTimerInterval) clearInterval(ropeTimerInterval);
  ropeTimerInterval = null;
  ropeState = {
    active: false,
    currentPhaseIdx: 0,
    secondsLeft: ROPE_PHASES[0].duration,
    isPaused: false,
    finished: false
  };
}

function renderRopeTimer() {
  const body = document.getElementById('rope-modal-body');
  if (!body) return;

  if (ropeState.finished) {
    body.innerHTML = `
      <div class="modal-header">
        <div class="modal-title-group">
          <h2>Chrono Corde à Sauter</h2>
          <p>42 phases complétées !</p>
        </div>
        <button class="close-btn" onclick="window.closeModal('rope-modal')">✕</button>
      </div>

      <div class="hiit-container">
        <div class="hiit-phase-badge rope-phase-jump" style="font-size: 16px;">🏆 42 PHASES VALIDÉES !</div>
        <div class="hiit-timer-large" style="color: var(--color-green); margin: 16px 0;">SÉANCE TERMINÉE</div>
        <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 20px;">
          Félicitations ! Vous avez complété les 20 blocs de corde ainsi que l'échauffement et le retour au calme.
        </p>
        <button class="btn-primary" style="background: #ff5722; border-color: #ff5722; width: 100%; justify-content: center;" onclick="window.resetRopeTimer()">
          Recommencer la séance
        </button>
      </div>
    `;
    return;
  }

  const currentPhase = ROPE_PHASES[ropeState.currentPhaseIdx];
  const m = Math.floor(ropeState.secondsLeft / 60);
  const s = ropeState.secondsLeft % 60;
  const timeFormatted = `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;

  body.innerHTML = `
    <div class="modal-header">
      <div class="modal-title-group">
        <h2>Chrono Corde à Sauter (42 Phases)</h2>
        <p>5′ échauff. + 20× (20″ pause / 40″ corde) + 5′ calme</p>
      </div>
      <button class="close-btn" onclick="window.closeModal('rope-modal')">✕</button>
    </div>

    <div class="hiit-container">
      <div class="rope-phase-indicator">
        PHASE ${currentPhase.phaseIndex} / 42
      </div>

      <div class="hiit-phase-badge ${currentPhase.badgeClass}">
        ${currentPhase.name}
      </div>

      <div class="hiit-timer-large" style="${currentPhase.type === 'jump' ? 'color: #ff5722; text-shadow: 0 0 20px rgba(255,87,34,0.5);' : ''}">
        ${timeFormatted}
      </div>

      <div class="hiit-round-counter">
        ${currentPhase.round ? `<strong>Tour ${currentPhase.round} / ${currentPhase.totalRounds}</strong><br/>` : ''}
        <span style="font-size: 13px;">${currentPhase.label}</span>
      </div>

      <!-- Overall progress bar across 42 phases -->
      <div class="progress-bar-container" style="max-width: 320px; margin: 0 auto 16px;">
        <div class="progress-bar-fill" style="width: ${Math.round(((currentPhase.phaseIndex) / 42) * 100)}%; background: #ff5722;"></div>
      </div>

      <div class="timer-controls">
        ${!ropeState.active ? `
          <button class="btn-primary" style="background: #ff5722; border-color: #ff5722;" onclick="window.startRopeTimer()">DÉMARRER</button>
        ` : `
          <button class="btn-secondary" onclick="window.togglePauseRope()">
            ${ropeState.isPaused ? 'REPRENDRE' : 'PAUSE'}
          </button>
        `}
        <button class="btn-secondary" onclick="window.skipRopePhase()">SUIVANT ⏭️</button>
        <button class="btn-secondary" onclick="window.resetRopeTimer()">RESET</button>
      </div>
    </div>
  `;
}

window.startRopeTimer = function() {
  if (ropeState.active) return;
  ropeState.active = true;
  ropeState.isPaused = false;
  playAudioBeep(800, 0.2);

  ropeTimerInterval = setInterval(() => {
    if (ropeState.isPaused) return;

    // Bip de compte à rebours 3, 2, 1 s
    if (ropeState.secondsLeft <= 4 && ropeState.secondsLeft > 1) {
      playAudioBeep(700, 0.08, 'sine');
    }

    ropeState.secondsLeft--;
    if (ropeState.secondsLeft <= 0) {
      advanceRopePhase();
    }
    renderRopeTimer();
  }, 1000);
  renderRopeTimer();
};

window.togglePauseRope = function() {
  ropeState.isPaused = !ropeState.isPaused;
  renderRopeTimer();
};

window.skipRopePhase = function() {
  advanceRopePhase();
  renderRopeTimer();
};

window.resetRopeTimer = function() {
  resetRopeState();
  renderRopeTimer();
};

function advanceRopePhase() {
  if (ropeState.currentPhaseIdx < ROPE_PHASES.length - 1) {
    ropeState.currentPhaseIdx++;
    const nextPhase = ROPE_PHASES[ropeState.currentPhaseIdx];
    ropeState.secondsLeft = nextPhase.duration;

    if (nextPhase.type === 'jump') {
      playAudioBeep(1200, 0.5, 'square');
    } else if (nextPhase.type === 'pause') {
      playAudioBeep(520, 0.35, 'sine');
    } else if (nextPhase.type === 'cooldown') {
      playAudioBeep(750, 0.5, 'triangle');
    }
  } else {
    // Terminé les 42 phases
    if (ropeTimerInterval) clearInterval(ropeTimerInterval);
    ropeState.active = false;
    ropeState.finished = true;
    playAudioBeep(1000, 0.8, 'triangle');
  }
}

// Render Static Guides Tabs
function renderNutritionTab() {
  const container = document.getElementById('nutrition-tab-content');
  if (!container) return;

  container.innerHTML = `
    <div class="yazio-banner">
      <h3>📱 RÈGLE YAZIO (Condition validation "N")</h3>
      <p style="font-size: 13px; color: var(--text-muted);">${NUTRITION_GUIDELINES.yazioRule.desc}</p>
    </div>

    <div class="guide-card mb-16">
      <div class="guide-card-header">
        <div class="guide-icon-badge" style="background: var(--accent-red);">✕</div>
        <div class="guide-title">ON SUPPRIME</div>
      </div>
      <ul class="list-cross">
        ${NUTRITION_GUIDELINES.suppress.map(item => `
          <li><strong>${item.title} :</strong> ${item.detail}</li>
        `).join('')}
      </ul>
    </div>

    <div class="guide-card mb-16">
      <div class="guide-card-header">
        <div class="guide-icon-badge" style="background: var(--color-green);">✓</div>
        <div class="guide-title">ON PRIVILÉGIE</div>
      </div>
      <ul class="list-check">
        ${NUTRITION_GUIDELINES.privilege.map(item => `
          <li><strong>${item.title} :</strong> ${item.detail}</li>
        `).join('')}
      </ul>
    </div>

    <div class="guide-card mb-16">
      <div class="guide-card-header">
        <div class="guide-icon-badge" style="background: var(--color-blue);">🐟</div>
        <div class="guide-title">${NUTRITION_GUIDELINES.omega3.title}</div>
      </div>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 8px;">Objectif : ${NUTRITION_GUIDELINES.omega3.frequency}</p>
      <div style="display: flex; flex-wrap: wrap; gap: 6px;">
        ${NUTRITION_GUIDELINES.omega3.foods.map(f => `
          <span style="background: rgba(255,255,255,0.06); padding: 4px 10px; border-radius: 12px; font-size: 12px;">${f}</span>
        `).join('')}
      </div>
    </div>

    <div class="guide-card">
      <div class="guide-card-header">
        <div class="guide-icon-badge" style="background: var(--color-yellow);">🥕</div>
        <div class="guide-title">${NUTRITION_GUIDELINES.carotenoides.title}</div>
      </div>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 8px;">Objectif : ${NUTRITION_GUIDELINES.carotenoides.frequency}</p>
      <div style="display: flex; flex-wrap: wrap; gap: 6px;">
        ${NUTRITION_GUIDELINES.carotenoides.foods.map(f => `
          <span style="background: rgba(255,255,255,0.06); padding: 4px 10px; border-radius: 12px; font-size: 12px;">${f}</span>
        `).join('')}
      </div>
    </div>
  `;
}

function renderSleepTab() {
  const container = document.getElementById('sleep-tab-content');
  if (!container) return;

  container.innerHTML = `
    <div class="guide-card mb-16">
      <div class="guide-card-header">
        <div class="guide-icon-badge" style="background: var(--color-purple);">🌙</div>
        <div class="guide-title">SOMMEIL & RÉCUPÉRATION - LE PILIER N°1</div>
      </div>
      <div style="font-size: 32px; font-weight: 900; color: #fff; text-align: center; margin: 10px 0;">8h DE SOMMEIL / NUIT</div>
      <p style="font-size: 13px; color: var(--text-muted); text-align: center; margin-bottom: 16px;">
        ${SLEEP_GUIDELINES.why}
      </p>

      ${SLEEP_GUIDELINES.pillars.map(p => `
        <div style="background: rgba(0,0,0,0.25); border-radius: 10px; padding: 12px; margin-bottom: 10px;">
          <div style="font-weight: 700; font-size: 14px; color: #fff; margin-bottom: 4px;">${p.title}</div>
          <div style="font-size: 12px; color: var(--text-muted);">${p.detail}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderStatsTab() {
  const container = document.getElementById('stats-tab-content');
  if (!container) return;

  const syncInfo = getSyncStatus();
  const statusMap = {
    connected: '🟢 Connecté en temps réel (Google)',
    syncing: '🟡 Synchronisation en cours...',
    signed_out: '⚪ Non connecté (sauvegarde locale active)',
    offline: '🟠 Hors ligne (sauvegarde locale active)',
    error: `🔴 ${syncInfo.lastErrorMessage || 'Erreur Firebase'}`
  };
  let lastSyncText = syncInfo.isAuthenticated
    ? 'En attente de synchronisation...'
    : 'Connectez-vous avec Google pour activer la synchronisation.';
  if (syncInfo.lastSyncInfo && syncInfo.lastSyncInfo.updatedAt) {
    const d = new Date(syncInfo.lastSyncInfo.updatedAt);
    const when = isNaN(d.getTime()) ? syncInfo.lastSyncInfo.updatedAt : d.toLocaleString('fr-FR');
    lastSyncText = `Dernière synchro : ${when} par ${syncInfo.lastSyncInfo.updatedBy || 'Anonyme'}`;
  }

  const user = syncInfo.user;
  const authSectionHTML = !syncInfo.isAuthenticated ? `
    <div style="margin-bottom: 12px;">
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 10px;">
        L'accès à la base de données partagée est réservé aux comptes Google autorisés. Uniquement vos informations de base (nom, e-mail) sont demandées.
      </p>
      <button class="google-signin-btn" onclick="window.signInGoogleHandler()">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        <span>Se connecter avec Google</span>
      </button>
    </div>
  ` : `
    <div class="google-user-row">
      <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
        ${user && user.photoURL ? `<img class="google-avatar" src="${user.photoURL}" alt="" referrerpolicy="no-referrer">` : `<div class="google-avatar-fallback">${(user?.displayName || user?.email || 'G').charAt(0).toUpperCase()}</div>`}
        <div style="min-width: 0;">
          <div style="font-size: 13px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${user?.displayName || 'Compte Google'}</div>
          <div style="font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${user?.email || ''}</div>
        </div>
      </div>
      <button class="btn-secondary" style="padding: 8px 12px; font-size: 12px; flex-shrink: 0;" onclick="window.signOutGoogleHandler()">Déconnexion</button>
    </div>

    <div class="sync-form-grid">
      <div>
        <label class="sync-label" for="sync-user-name">Pseudo affiché (optionnel)</label>
        <input type="text" class="form-input" id="sync-user-name" placeholder="${user?.displayName || 'Ex: Kevin'}" value="${syncInfo.userName || ''}">
      </div>
      <div>
        <label class="sync-label" for="sync-room-id">Code du salon partagé</label>
        <input type="text" class="form-input" id="sync-room-id" placeholder="Ex: equipe-fitmass" value="${syncInfo.roomId || ''}">
      </div>
    </div>

    <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px;">
      <button class="btn-primary" style="flex: 1; justify-content: center;" onclick="window.saveFirebaseSettings()">
        Enregistrer / Rejoindre
      </button>
      <button class="btn-secondary" style="flex: 1; justify-content: center;" onclick="window.copyInviteLink()">
        🔗 Copier lien d'invite
      </button>
    </div>

    <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px;">
      <button class="btn-secondary" style="flex: 1;" onclick="window.forcePushFirebase()">⬆️ Envoyer vers Cloud</button>
      <button class="btn-secondary" style="flex: 1;" onclick="window.forcePullFirebase()">⬇️ Recharger du Cloud</button>
    </div>
  `;

  container.innerHTML = `
    <div class="measurement-box firebase-sync-card">
      <h3>☁️ Collaboration & Synchronisation Firebase</h3>
      <div class="sync-status-panel">
        <div id="firebase-status-text" style="font-size: 13px; font-weight: 700;">${statusMap[syncInfo.status] || '🟠 Mode local'}</div>
        <div id="firebase-last-sync-meta" style="font-size: 11px; color: var(--text-muted); margin-top: 3px;">${lastSyncText}</div>
      </div>
      ${authSectionHTML}
    </div>

    <div class="measurement-box">
      <h3>📏 Ajouter des Mensurations</h3>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">
        Saisissez une ou plusieurs mesures pour une date donnée : un nouveau point s'ajoute automatiquement sur chaque courbe correspondante.
      </p>

      <div class="meas-form-date-row">
        <label class="sync-label" for="meas-date">Date de mesure</label>
        <input type="date" class="form-input" id="meas-date" value="${getTodayDateStr()}">
      </div>

      <div class="meas-form-grid">
        ${MEASUREMENT_METRICS.map(m => `
          <div>
            <label class="sync-label" for="meas-${m.key}">${m.emoji} ${m.label} (${m.unit})</label>
            <input type="number" step="0.1" class="form-input" id="meas-${m.key}" placeholder="Ex: ${m.placeholder}">
          </div>
        `).join('')}
      </div>

      <button class="btn-primary mt-12" style="width: 100%; justify-content: center;" onclick="window.saveMeasurementEntry()">
        ➕ Enregistrer le point de mesure
      </button>
    </div>

    <div class="measurement-box">
      <h3>📈 Courbes de Suivi des Mensurations</h3>
      <div class="meas-charts-grid">
        ${MEASUREMENT_METRICS.map(m => renderMeasurementChartCard(m)).join('')}
      </div>
    </div>

    ${(state.measurements && state.measurements.length > 0) ? `
      <div class="measurement-box">
        <h3>🗂️ Historique des Mesures (${state.measurements.length})</h3>
        <div class="meas-history-list">
          ${[...state.measurements].sort((a, b) => b.date.localeCompare(a.date)).map(entry => {
            const parts = MEASUREMENT_METRICS
              .filter(m => entry[m.key] !== '' && entry[m.key] !== null && entry[m.key] !== undefined)
              .map(m => `<span class="meas-history-chip" style="border-color: ${m.color};">${m.emoji} ${entry[m.key]} ${m.unit}</span>`)
              .join('');
            const dt = parseDateStr(entry.date);
            const dateLabel = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
            return `
              <div class="meas-history-row">
                <div style="flex: 1; min-width: 0;">
                  <div class="meas-history-date">${dateLabel}</div>
                  <div class="meas-history-chips">${parts}</div>
                </div>
                <button class="meas-delete-btn" onclick="window.deleteMeasurementEntry('${entry.date}')" title="Supprimer">🗑️</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}

    <div class="measurement-box">
      <h3>💾 Sauvegarde Locale de Secours & Export</h3>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 14px;">
        Vos données sont toujours enregistrées localement dans ce navigateur en plus de Firebase. Vous pouvez aussi exporter ou importer un fichier JSON.
      </p>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button class="btn-secondary" style="flex: 1;" onclick="window.exportDataJSON()">📥 Exporter JSON</button>
        <button class="btn-secondary" style="flex: 1;" onclick="document.getElementById('import-file-input').click()">📤 Importer JSON</button>
        <input type="file" id="import-file-input" style="display: none;" accept=".json" onchange="window.importDataJSON(event)">
      </div>

      <button class="btn-secondary" style="width: 100%; margin-top: 14px; color: var(--accent-red); border-color: rgba(239,35,60,0.3);" onclick="window.resetAllData()">
        ⚠️ Réinitialiser tout le programme
      </button>
    </div>
  `;
}

window.signInGoogleHandler = async function() {
  const res = await signInWithGoogle();
  if (!res.ok && !res.cancelled && res.error) {
    alert(`❌ ${res.error}`);
  }
};

window.signOutGoogleHandler = async function() {
  await signOutGoogle();
  renderStatsTab();
  alert('ℹ️ Déconnecté. Vos données restent enregistrées localement sur cet appareil.');
};

window.saveFirebaseSettings = function() {
  const nameInput = document.getElementById('sync-user-name');
  const roomInput = document.getElementById('sync-room-id');
  const newName = setUserName(nameInput ? nameInput.value : '');
  const newRoom = setRoomId(roomInput ? roomInput.value : '');

  if (nameInput) nameInput.value = newName;
  if (roomInput) roomInput.value = newRoom;

  reconnectRoom();
  alert(`✅ Salon partagé mis à jour : "${newRoom}"${newName ? ` (${newName})` : ''}.`);
};

window.copyInviteLink = async function() {
  const inviteUrl = getShareInviteUrl();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(inviteUrl);
      alert(`🔗 Lien d'invitation copié !\n${inviteUrl}`);
    } else {
      prompt('Copiez ce lien pour inviter un utilisateur :', inviteUrl);
    }
  } catch (e) {
    prompt('Copiez ce lien pour inviter un utilisateur :', inviteUrl);
  }
};

window.forcePushFirebase = async function() {
  const ok = await pushStateToFirebase(state);
  if (ok) {
    alert('✅ Données locales envoyées vers Firebase !');
  } else {
    alert('⚠️ Impossible d\'envoyer vers Firebase (sauvegarde locale conservée).');
  }
};

window.forcePullFirebase = async function() {
  const remote = await pullStateFromFirebase();
  if (remote) {
    applyRemoteData(remote);
    alert('✅ Données rechargées depuis Firebase !');
  } else {
    alert('ℹ️ Aucune donnée trouvée sur Firebase pour ce salon (sauvegarde locale conservée).');
  }
};

window.openSyncTab = function() {
  const statsNavBtn = document.querySelector('.nav-item[data-tab="stats"]');
  if (statsNavBtn) statsNavBtn.click();
};

const MEASUREMENT_METRICS = [
  { key: 'weight', label: 'Poids', unit: 'kg', emoji: '⚖️', color: '#00b4d8', placeholder: '78.5' },
  { key: 'waist', label: 'Tour de taille', unit: 'cm', emoji: '📏', color: '#ef233c', placeholder: '86' },
  { key: 'chest', label: 'Tour de poitrine', unit: 'cm', emoji: '🫁', color: '#10b981', placeholder: '100' },
  { key: 'arms', label: 'Tour de bras', unit: 'cm', emoji: '💪', color: '#f59e0b', placeholder: '35' },
  { key: 'thighs', label: 'Tour de cuisses', unit: 'cm', emoji: '🦵', color: '#8b5cf6', placeholder: '58' },
  { key: 'hips', label: 'Tour de hanches', unit: 'cm', emoji: '📐', color: '#ec4899', placeholder: '96' }
];

function renderMeasurementChartCard(metric) {
  const points = (state.measurements || [])
    .filter(e => e[metric.key] !== '' && e[metric.key] !== null && e[metric.key] !== undefined && !isNaN(Number(e[metric.key])))
    .map(e => ({ date: e.date, value: Number(e[metric.key]) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (points.length === 0) {
    return `
      <div class="meas-chart-card">
        <div class="meas-chart-header">
          <span class="meas-chart-title">${metric.emoji} ${metric.label}</span>
          <span class="meas-chart-empty-badge">Aucune donnée</span>
        </div>
        <div class="meas-chart-empty">Ajoutez une première mesure pour tracer la courbe.</div>
      </div>
    `;
  }

  const latest = points[points.length - 1];
  const first = points[0];
  const delta = latest.value - first.value;
  const deltaStr = points.length >= 2
    ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)} ${metric.unit}`
    : '';

  const width = 320;
  const height = 140;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const vals = points.map(p => p.value);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  if (minV === maxV) {
    minV -= 1;
    maxV += 1;
  } else {
    const pad = (maxV - minV) * 0.15;
    minV -= pad;
    maxV += pad;
  }

  const minTs = parseDateStr(points[0].date).getTime();
  const maxTs = parseDateStr(points[points.length - 1].date).getTime();
  const tsSpan = maxTs - minTs;

  const coords = points.map((p, i) => {
    const x = points.length === 1
      ? padL + plotW / 2
      : (tsSpan > 0
        ? padL + ((parseDateStr(p.date).getTime() - minTs) / tsSpan) * plotW
        : padL + (i / (points.length - 1)) * plotW);
    const y = padT + (1 - (p.value - minV) / (maxV - minV)) * plotH;
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath = coords.length >= 2
    ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
    : '';

  const formatShortDate = (dStr) => {
    const dt = parseDateStr(dStr);
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  };

  return `
    <div class="meas-chart-card">
      <div class="meas-chart-header">
        <span class="meas-chart-title">${metric.emoji} ${metric.label}</span>
        <div class="meas-chart-stats">
          <strong style="color: ${metric.color};">${latest.value.toFixed(1)} ${metric.unit}</strong>
          ${deltaStr ? `<span class="meas-delta-badge">${deltaStr}</span>` : ''}
        </div>
      </div>

      <svg class="meas-chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="grad-${metric.key}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${metric.color}" stop-opacity="0.32" />
            <stop offset="100%" stop-color="${metric.color}" stop-opacity="0.02" />
          </linearGradient>
        </defs>

        <!-- Horizontal grid lines -->
        <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,3" />
        <line x1="${padL}" y1="${padT + plotH / 2}" x2="${width - padR}" y2="${padT + plotH / 2}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3,3" />
        <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="rgba(255,255,255,0.12)" />

        <!-- Y-axis labels -->
        <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" font-size="9" fill="#94a3b8">${maxV.toFixed(1)}</text>
        <text x="${padL - 5}" y="${padT + plotH + 3}" text-anchor="end" font-size="9" fill="#94a3b8">${minV.toFixed(1)}</text>

        <!-- Area fill & Line -->
        ${areaPath ? `<path d="${areaPath}" fill="url(#grad-${metric.key})" />` : ''}
        ${coords.length >= 2 ? `<path d="${linePath}" fill="none" stroke="${metric.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : ''}

        <!-- Points & value tooltips -->
        ${coords.map((c, idx) => `
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="#0d0f12" stroke="${metric.color}" stroke-width="2.2" />
          ${(coords.length <= 7 || idx === 0 || idx === coords.length - 1) ? `
            <text x="${c.x.toFixed(1)}" y="${Math.max(11, c.y - 7).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#f8fafc">${c.value}</text>
          ` : ''}
        `).join('')}

        <!-- X-axis date labels (first & last) -->
        <text x="${coords[0].x.toFixed(1)}" y="${height - 6}" text-anchor="${coords.length === 1 ? 'middle' : 'start'}" font-size="9" fill="#94a3b8">${formatShortDate(coords[0].date)}</text>
        ${coords.length >= 2 ? `
          <text x="${coords[coords.length - 1].x.toFixed(1)}" y="${height - 6}" text-anchor="end" font-size="9" fill="#94a3b8">${formatShortDate(coords[coords.length - 1].date)}</text>
        ` : ''}
      </svg>
    </div>
  `;
}

window.saveMeasurementEntry = function() {
  const dateInput = document.getElementById('meas-date');
  const dateStr = dateInput && isIsoDateKey(dateInput.value) ? dateInput.value : getTodayDateStr();

  const values = {};
  let hasAny = false;
  MEASUREMENT_METRICS.forEach(m => {
    const el = document.getElementById(`meas-${m.key}`);
    const raw = el ? el.value.trim() : '';
    if (raw !== '' && !isNaN(Number(raw))) {
      values[m.key] = Number(raw);
      hasAny = true;
    } else {
      values[m.key] = '';
    }
  });

  if (!hasAny) {
    alert('⚠️ Saisissez au moins une mesure avant d\'enregistrer.');
    return;
  }

  if (!Array.isArray(state.measurements)) {
    state.measurements = [];
  }

  const existingIdx = state.measurements.findIndex(e => e.date === dateStr);
  if (existingIdx >= 0) {
    // Merge: keep previous values on that date for empty inputs
    const existing = state.measurements[existingIdx];
    const merged = { date: dateStr };
    MEASUREMENT_METRICS.forEach(m => {
      merged[m.key] = values[m.key] !== '' ? values[m.key] : (existing[m.key] ?? '');
    });
    state.measurements[existingIdx] = merged;
  } else {
    state.measurements.push({ date: dateStr, ...values });
  }

  state.measurements.sort((a, b) => a.date.localeCompare(b.date));
  playAudioBeep(860, 0.12);
  saveState();
  renderStatsTab();
  alert('✅ Mesures enregistrées et courbes mises à jour !');
};

window.deleteMeasurementEntry = function(dateStr) {
  if (!confirm(`Supprimer les mesures du ${dateStr} ?`)) return;
  state.measurements = (state.measurements || []).filter(e => e.date !== dateStr);
  saveState();
  renderStatsTab();
};

window.saveWaistMeasurements = function() {
  const d1 = document.getElementById('waist-day1')?.value || '';
  const d15 = document.getElementById('waist-day15')?.value || '';
  const d30 = document.getElementById('waist-day30')?.value || '';

  state.waist = { day1: d1, day15: d15, day30: d30 };
  saveState();
  alert('✅ Tour de taille enregistré !');
};

window.exportDataJSON = function() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `fitmass_30_sauvegarde_${new Date().toISOString().slice(0,10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
};

window.importDataJSON = function(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const imported = JSON.parse(e.target.result);
      if (imported && imported.days) {
        state = migrateStateIfNeeded(imported);
        saveState();
        initApp();
        alert('✅ Sauvegarde importée avec succès !');
      } else {
        alert('❌ Fichier JSON invalide.');
      }
    } catch (err) {
      alert('❌ Erreur de lecture du fichier.');
    }
  };
  reader.readAsText(file);
};

window.resetAllData = function() {
  if (confirm('Voulez-vous vraiment réinitialiser toutes vos données ?')) {
    localStorage.removeItem(STORAGE_KEY);
    state = { version: 3, days: {}, equipmentMode: 'salle', waist: { day1: '', day15: '', day30: '' }, measurements: [] };
    loadState();
    initApp();
  }
};

// Navigation Tab Switching Logic
let navigationInitialized = false;
function setupNavigation() {
  if (navigationInitialized) return;
  navigationInitialized = true;

  const navButtons = document.querySelectorAll('.nav-item');
  const tabContents = document.querySelectorAll('.tab-content');

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');

      navButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const targetEl = document.getElementById(`tab-${targetTab}`);
      if (targetEl) targetEl.classList.add('active');
    });
  });
}

// App Initialization
function initApp() {
  loadState();
  renderStatsOverview();
  renderEquipmentSelector();
  renderSelectedDayCard();
  renderCalendar();
  renderNutritionTab();
  renderSleepTab();
  renderStatsTab();
  renderSyncStatusBadge();
  setupNavigation();
  connectFirebaseSync();
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', initApp);
