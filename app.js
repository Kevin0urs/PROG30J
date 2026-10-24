/**
 * FITMASS 30 JOURS - GRAISSE VISCÉRALE
 * App Logic & Interactivity
 */

import {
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

const STORAGE_KEY = 'FITMASS_30_PROGRESS_V1';

// Initial Application State
let state = {
  days: {}, // { 1: { e: false, n: false, s: false, notes: '' }, ... }
  equipmentMode: 'salle',
  waist: { day1: '', day15: '', day30: '' }
};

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

// Load state from localStorage
function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      state = JSON.parse(saved);
    } catch (e) {
      console.error('Error reading localStorage', e);
    }
  }

  // Fill default values for all 30 days if missing
  for (let i = 1; i <= 30; i++) {
    if (!state.days[i]) {
      state.days[i] = { e: false, n: false, s: false, notes: '', sets: {} };
    } else if (!state.days[i].sets) {
      state.days[i].sets = {};
    }
  }

  if (!state.equipmentMode) state.equipmentMode = 'salle';
  if (!state.waist) state.waist = { day1: '', day15: '', day30: '' };
}

// Save state to localStorage
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderStatsOverview();
}

// Global Stats Calculation
function calculateStats() {
  let eCount = 0, nCount = 0, sCount = 0, perfectDays = 0;
  for (let i = 1; i <= 30; i++) {
    const d = state.days[i] || { e: false, n: false, s: false };
    if (d.e) eCount++;
    if (d.n) nCount++;
    if (d.s) sCount++;
    if (d.e && d.n && d.s) perfectDays++;
  }
  return { eCount, nCount, sCount, perfectDays, totalDays: 30 };
}

// Render Overview Header Stats
function renderStatsOverview() {
  const { eCount, nCount, sCount, perfectDays } = calculateStats();
  const elE = document.getElementById('stat-e');
  const elN = document.getElementById('stat-n');
  const elS = document.getElementById('stat-s');
  const elTotal = document.getElementById('stat-total');
  const elBar = document.getElementById('overall-progress-bar');

  if (elE) elE.textContent = `${eCount}/30`;
  if (elN) elN.textContent = `${nCount}/30`;
  if (elS) elS.textContent = `${sCount}/30`;
  if (elTotal) elTotal.textContent = `${perfectDays}/30`;

  if (elBar) {
    const totalChecks = eCount + nCount + sCount;
    const maxChecks = 30 * 3;
    const pct = Math.round((totalChecks / maxChecks) * 100);
    elBar.style.width = `${pct}%`;
  }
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
      renderDaysGrid();
    });
  });
}

// Render 30 Days Grid
function renderDaysGrid() {
  const grid = document.getElementById('days-grid-container');
  if (!grid) return;

  grid.innerHTML = DAYS_PROGRAM.map(item => {
    const dayNum = item.day;
    const dayData = state.days[dayNum] || { e: false, n: false, s: false };
    const wType = WORKOUT_TYPES[item.type];
    const isCompleted = dayData.e && dayData.n && dayData.s;

    return `
      <div class="day-card ${isCompleted ? 'completed' : ''}" id="day-card-${dayNum}">
        <div class="day-card-header">
          <span class="day-number-badge">JOUR ${dayNum < 10 ? '0' + dayNum : dayNum}</span>
          <span class="day-type-tag" style="background:${wType.bg}; color:${wType.color};">
            ${wType.label}
          </span>
        </div>

        <div class="day-title">${item.title}</div>
        <div class="day-subtitle">${item.subtitle}</div>

        <div class="check-buttons-row">
          <button class="check-btn ${dayData.e ? 'e-checked' : ''}" onclick="window.toggleCheck(${dayNum}, 'e')">
            <span class="letter">E</span>
            <span class="sub">Entraînement</span>
          </button>
          <button class="check-btn ${dayData.n ? 'n-checked' : ''}" onclick="window.toggleCheck(${dayNum}, 'n')" title="Valider si YAZIO indique une journée verte (déficit calorique)">
            <span class="letter">N</span>
            <span class="sub">YAZIO Vert</span>
          </button>
          <button class="check-btn ${dayData.s ? 's-checked' : ''}" onclick="window.toggleCheck(${dayNum}, 's')">
            <span class="letter">S</span>
            <span class="sub">Sommeil 8h</span>
          </button>
        </div>

        <button class="day-open-btn" onclick="window.openDayDetail(${dayNum})">
          <span>Voir la séance & détails</span> →
        </button>
      </div>
    `;
  }).join('');
}

// Toggle Checkbox (E, N, S)
window.toggleCheck = function(dayNum, key) {
  if (!state.days[dayNum]) {
    state.days[dayNum] = { e: false, n: false, s: false, notes: '' };
  }
  state.days[dayNum][key] = !state.days[dayNum][key];
  playAudioBeep(state.days[dayNum][key] ? 900 : 400, 0.1);
  saveState();
  renderDaysGrid();
};

// Open Day Detail Modal
window.openDayDetail = function(dayNum) {
  const item = DAYS_PROGRAM.find(d => d.day === dayNum);
  if (!item) return;

  const dayData = state.days[dayNum] || { e: false, n: false, s: false, notes: '' };
  const wType = WORKOUT_TYPES[item.type];
  const modeObj = EQUIPMENT_MODES[state.equipmentMode];

  const modal = document.getElementById('day-modal');
  const body = document.getElementById('day-modal-body');

  let detailHTML = '';

  if (item.type === 'muscu') {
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
        <span style="color: var(--text-muted); font-size: 12px;">Durée estimée : 45 à 60 min. Repos 60s à 90s (Clean & Press : 2 min).</span>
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
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Chrono de Repos entre séries</div>
        <div class="timer-display" id="rest-timer-text">00:00</div>
        <div class="timer-controls">
          <button class="btn-primary" onclick="window.startRestTimer(60)">Start 60s</button>
          <button class="btn-primary" onclick="window.startRestTimer(90)">Start 90s</button>
          <button class="btn-primary" onclick="window.startRestTimer(120)">Start 2 min</button>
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
            <button class="set-check-btn ${isChecked ? 'checked' : ''}" onclick="window.toggleSetCheck(${dayNum}, ${idx}, ${sIdx})">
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
  } else if (item.type === 'hiit') {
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
  } else if (item.type === 'corde') {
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
  } else if (item.type === 'zone2') {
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
          <div class="guide-icon-badge" style="background: var(--color-purple);">😴</div>
          <div class="guide-title">${item.title}</div>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
          Journée dédiée au sommeil profond, à la baisse du cortisol et à la reconstruction musculaire.
        </p>

        <div class="list-check mb-12">
          <li>8 heures de sommeil complet par nuit.</li>
          <li>10 000 pas de marche douce pour favoriser le retour veineux.</li>
          <li>Zéro écran 45 min avant de dormir.</li>
        </div>
      </div>
    `;
  }

  body.innerHTML = `
    <div class="modal-header">
      <div class="modal-title-group">
        <div style="font-size: 12px; font-weight: 800; color: ${wType.color}; text-transform: uppercase;">
          JOUR ${dayNum < 10 ? '0' + dayNum : dayNum} • ${wType.label}
        </div>
        <h2>${item.title}</h2>
      </div>
      <button class="close-btn" onclick="window.closeModal('day-modal')">✕</button>
    </div>

    <!-- Quick Checkins Bar inside Modal -->
    <div class="check-buttons-row mb-16">
      <button class="check-btn ${dayData.e ? 'e-checked' : ''}" onclick="window.toggleCheckModal(${dayNum}, 'e')">
        <span class="letter">E</span>
        <span class="sub">Entraînement</span>
      </button>
      <button class="check-btn ${dayData.n ? 'n-checked' : ''}" onclick="window.toggleCheckModal(${dayNum}, 'n')">
        <span class="letter">N</span>
        <span class="sub">YAZIO Vert</span>
      </button>
      <button class="check-btn ${dayData.s ? 's-checked' : ''}" onclick="window.toggleCheckModal(${dayNum}, 's')">
        <span class="letter">S</span>
        <span class="sub">Sommeil 8h</span>
      </button>
    </div>

    ${detailHTML}
  `;

  modal.classList.add('open');
};

window.toggleCheckModal = function(dayNum, key) {
  window.toggleCheck(dayNum, key);
  window.openDayDetail(dayNum);
};

window.toggleSetCheck = function(dayNum, exIdx, setIdx) {
  if (!state.days[dayNum]) {
    state.days[dayNum] = { e: false, n: false, s: false, notes: '', sets: {} };
  }
  if (!state.days[dayNum].sets) {
    state.days[dayNum].sets = {};
  }

  const setKey = `${exIdx}_${setIdx}`;
  state.days[dayNum].sets[setKey] = !state.days[dayNum].sets[setKey];

  playAudioBeep(state.days[dayNum].sets[setKey] ? 850 : 450, 0.08);

  // Check if all sets for this day are completed
  let totalSets = 0;
  let completedSets = 0;
  FULL_BODY_EXERCISES.forEach((ex, i) => {
    totalSets += ex.sets;
    for (let s = 0; s < ex.sets; s++) {
      if (state.days[dayNum].sets[`${i}_${s}`]) {
        completedSets++;
      }
    }
  });

  // Auto-check Entraînement (E) if all 21 sets are completed
  if (completedSets === totalSets && !state.days[dayNum].e) {
    state.days[dayNum].e = true;
  }

  saveState();
  renderDaysGrid();
  window.openDayDetail(dayNum);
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

  container.innerHTML = `
    <div class="measurement-box">
      <h3>📏 Suivi du Tour de Taille (Mètre Ruban)</h3>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">
        Le mètre ruban est votre meilleur juge de paix contre la graisse viscérale.
      </p>

      <div class="input-group">
        <input type="number" class="form-input" id="waist-day1" placeholder="Jour 1 (cm)" value="${state.waist.day1 || ''}">
        <input type="number" class="form-input" id="waist-day15" placeholder="Jour 15 (cm)" value="${state.waist.day15 || ''}">
        <input type="number" class="form-input" id="waist-day30" placeholder="Jour 30 (cm)" value="${state.waist.day30 || ''}">
      </div>

      <button class="btn-primary mt-12" style="width: 100%; justify-content: center;" onclick="window.saveWaistMeasurements()">
        Enregistrer les mesures
      </button>
    </div>

    <div class="measurement-box">
      <h3>💾 Sauvegarde & Exportation des Données</h3>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 14px;">
        Vos données sont conservées localement dans votre navigateur. Vous pouvez exporter votre fichier de sauvegarde JSON pour le transférer vers un autre téléphone.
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

window.saveWaistMeasurements = function() {
  const d1 = document.getElementById('waist-day1').value;
  const d15 = document.getElementById('waist-day15').value;
  const d30 = document.getElementById('waist-day30').value;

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
        state = imported;

        // Ensure full backwards compatibility for old JSON backups lacking 'sets'
        for (let i = 1; i <= 30; i++) {
          if (!state.days[i]) {
            state.days[i] = { e: false, n: false, s: false, notes: '', sets: {} };
          } else if (!state.days[i].sets) {
            state.days[i].sets = {};
          }
        }
        if (!state.equipmentMode) state.equipmentMode = 'salle';
        if (!state.waist) state.waist = { day1: '', day15: '', day30: '' };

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
  if (confirm('Voulez-vous vraiment réinitialiser toutes vos données de progression 30 Jours ?')) {
    localStorage.removeItem(STORAGE_KEY);
    state = { days: {}, equipmentMode: 'salle', waist: { day1: '', day15: '', day30: '' } };
    loadState();
    initApp();
  }
};

// Navigation Tab Switching Logic
function setupNavigation() {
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
  renderDaysGrid();
  renderNutritionTab();
  renderSleepTab();
  renderStatsTab();
  setupNavigation();
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', initApp);
