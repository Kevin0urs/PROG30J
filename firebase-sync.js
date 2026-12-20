/**
 * FITMASS - Firebase Realtime Database Collaborative Sync (Google Auth Required)
 * Keeps a full localStorage backup as fallback & offline cache.
 * Firebase reads/writes only execute when authenticated with a Google account.
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  set,
  get,
  onValue,
  off
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCwrJslRL0APkq8WGmPEXNzikRX7PhCNYg",
  authDomain: "sport-d2328.firebaseapp.com",
  databaseURL: "https://sport-d2328-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "sport-d2328",
  storageBucket: "sport-d2328.firebasestorage.app",
  messagingSenderId: "896673165927",
  appId: "1:896673165927:web:cf40eb5dc934e6a4715ac2"
};

const ROOM_STORAGE_KEY = 'FITMASS_ROOM_ID';
const USER_STORAGE_KEY = 'FITMASS_USER_NAME';
const DEFAULT_ROOM_ID = 'equipe-fitmass';

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let currentRoomRef = null;
let connectedRef = null;
let isInitialized = false;
let isConnected = false;
let currentUser = null;
let currentStatus = 'signed_out'; // 'signed_out' | 'connected' | 'syncing' | 'offline' | 'error'
let lastErrorMessage = '';
let lastSyncInfo = { updatedAt: null, updatedBy: null };
let getLocalStateFnRef = null;
let onRemoteDataCallback = null;
let onStatusChangeCallback = null;
let onAuthChangeCallback = null;

function sanitizeRoomId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
  return cleaned || DEFAULT_ROOM_ID;
}

export function getRoomId() {
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (urlRoom) {
    const clean = sanitizeRoomId(urlRoom);
    localStorage.setItem(ROOM_STORAGE_KEY, clean);
    return clean;
  }
  const stored = localStorage.getItem(ROOM_STORAGE_KEY);
  return sanitizeRoomId(stored || DEFAULT_ROOM_ID);
}

export function setRoomId(newRoomId) {
  const clean = sanitizeRoomId(newRoomId);
  localStorage.setItem(ROOM_STORAGE_KEY, clean);
  return clean;
}

export function getUserName() {
  return localStorage.getItem(USER_STORAGE_KEY) || '';
}

export function setUserName(name) {
  const clean = String(name || '').trim().slice(0, 30);
  localStorage.setItem(USER_STORAGE_KEY, clean);
  return clean;
}

export function getCurrentUser() {
  if (!currentUser) return null;
  return {
    uid: currentUser.uid,
    displayName: currentUser.displayName || '',
    email: currentUser.email || '',
    photoURL: currentUser.photoURL || ''
  };
}

export function isAuthenticated() {
  return !!currentUser;
}

export function getSyncStatus() {
  return {
    status: currentStatus,
    isConnected,
    isAuthenticated: !!currentUser,
    user: getCurrentUser(),
    roomId: getRoomId(),
    userName: getUserName(),
    lastErrorMessage,
    lastSyncInfo
  };
}

function updateStatus(status, errorMsg = '') {
  currentStatus = status;
  lastErrorMessage = errorMsg;
  if (onStatusChangeCallback) {
    onStatusChangeCallback(getSyncStatus());
  }
}

export function getShareInviteUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set('room', getRoomId());
  return url.toString();
}

function detachRoomListener() {
  if (currentRoomRef) {
    off(currentRoomRef);
    currentRoomRef = null;
  }
}

function attachRoomListener() {
  if (!isInitialized || !currentUser) {
    detachRoomListener();
    updateStatus('signed_out');
    return;
  }

  detachRoomListener();

  const roomId = getRoomId();
  currentRoomRef = ref(db, `rooms/${roomId}/shared`);
  updateStatus('syncing');

  let firstSnapshot = true;

  onValue(
    currentRoomRef,
    (snapshot) => {
      const val = snapshot.val();

      if (val && typeof val === 'object') {
        lastSyncInfo = {
          updatedAt: val.updatedAt || null,
          updatedBy: val.updatedBy || null
        };
        updateStatus(isConnected ? 'connected' : 'offline');
        if (onRemoteDataCallback) {
          onRemoteDataCallback({
            days: val.days || {},
            waist: val.waist || { day1: '', day15: '', day30: '' },
            measurements: Array.isArray(val.measurements)
              ? val.measurements
              : (val.measurements && typeof val.measurements === 'object' ? Object.values(val.measurements) : []),
            updatedAt: val.updatedAt || null,
            updatedBy: val.updatedBy || null
          });
        }
      } else if (firstSnapshot) {
        const local = getLocalStateFnRef ? getLocalStateFnRef() : null;
        if (local) {
          pushStateToFirebase(local);
        } else {
          updateStatus(isConnected ? 'connected' : 'offline');
        }
      }

      firstSnapshot = false;
    },
    (error) => {
      console.error('Firebase read error:', error);
      const msg = error.code === 'PERMISSION_DENIED'
        ? 'Accès refusé : ce compte Google n\'est pas autorisé sur la base de données.'
        : (error.message || 'Erreur de connexion Firebase');
      updateStatus('error', msg);
    }
  );
}

function ensureFirebaseInit() {
  if (isInitialized) return true;
  try {
    app = initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
    db = getDatabase(app);

    // Minimum Google access: default profile & email only (no extra scopes)
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    isInitialized = true;

    // Handle redirect result on mobile browsers if popup was blocked
    getRedirectResult(auth).catch((err) => {
      console.warn('Redirect sign-in error:', err);
      updateStatus('error', err.message || 'Échec de la connexion Google');
    });

    connectedRef = ref(db, '.info/connected');
    onValue(connectedRef, (snap) => {
      isConnected = snap.val() === true;
      if (!currentUser) {
        updateStatus('signed_out');
      } else if (isConnected && currentStatus !== 'error') {
        updateStatus('connected');
      } else if (!isConnected && currentStatus !== 'error') {
        updateStatus('offline');
      }
    });

    onAuthStateChanged(auth, (user) => {
      currentUser = user || null;
      if (currentUser) {
        attachRoomListener();
      } else {
        detachRoomListener();
        lastSyncInfo = { updatedAt: null, updatedBy: null };
        updateStatus('signed_out');
      }
      if (onAuthChangeCallback) {
        onAuthChangeCallback(getSyncStatus());
      }
    });

    return true;
  } catch (err) {
    console.error('Firebase init failed:', err);
    updateStatus('error', err.message || 'Impossible d\'initialiser Firebase');
    return false;
  }
}

/**
 * Initialize Firebase Auth listener & start syncing ONLY once signed in with Google.
 */
export function startRealtimeSync(getLocalStateFn, onRemoteData, onStatusChange, onAuthChange) {
  getLocalStateFnRef = getLocalStateFn;
  onRemoteDataCallback = onRemoteData;
  onStatusChangeCallback = onStatusChange;
  onAuthChangeCallback = onAuthChange;

  if (!ensureFirebaseInit()) {
    return;
  }

  if (currentUser) {
    attachRoomListener();
  } else {
    updateStatus('signed_out');
  }
}

/**
 * Re-subscribe when the user changes roomId (only if authenticated).
 */
export function reconnectRoom() {
  if (!ensureFirebaseInit()) return;
  if (currentUser) {
    attachRoomListener();
  } else {
    updateStatus('signed_out');
  }
}

/**
 * Sign in with Google (minimal default scopes).
 */
export async function signInWithGoogle() {
  if (!ensureFirebaseInit()) return { ok: false, error: 'Firebase non initialisé' };

  try {
    updateStatus('syncing');
    await signInWithPopup(auth, googleProvider);
    return { ok: true };
  } catch (err) {
    console.error('Google sign-in popup error:', err);
    // Mobile browsers sometimes block popups: fall back to redirect
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await signInWithRedirect(auth, googleProvider);
        return { ok: true, redirecting: true };
      } catch (redirectErr) {
        updateStatus('error', redirectErr.message || 'Échec de connexion Google');
        return { ok: false, error: redirectErr.message || 'Échec de connexion Google' };
      }
    }
    if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
      updateStatus(currentUser ? 'connected' : 'signed_out');
      return { ok: false, cancelled: true };
    }
    const msg = err.code === 'auth/unauthorized-domain'
      ? 'Domaine non autorisé dans Firebase Auth (ajoutez ce domaine dans Authentication > Settings).'
      : (err.message || 'Échec de la connexion Google');
    updateStatus('error', msg);
    return { ok: false, error: msg };
  }
}

/**
 * Sign out from Google and stop syncing (localStorage backup remains untouched).
 */
export async function signOutGoogle() {
  if (!ensureFirebaseInit()) return;
  detachRoomListener();
  await signOut(auth);
  currentUser = null;
  updateStatus('signed_out');
}

/**
 * Push collaborative state (days & waist) to Firebase ONLY when signed in with Google.
 */
export async function pushStateToFirebase(localState) {
  if (!ensureFirebaseInit() || !currentUser) return false;

  const roomId = getRoomId();
  const targetRef = ref(db, `rooms/${roomId}/shared`);
  const authorName = getUserName() || currentUser.displayName || currentUser.email || 'Utilisateur Google';

  const payload = {
    version: 3,
    days: localState.days || {},
    waist: localState.waist || { day1: '', day15: '', day30: '' },
    measurements: Array.isArray(localState.measurements) ? localState.measurements : [],
    updatedAt: new Date().toISOString(),
    updatedBy: authorName,
    updatedByUid: currentUser.uid
  };

  try {
    updateStatus('syncing');
    await set(targetRef, payload);
    lastSyncInfo = { updatedAt: payload.updatedAt, updatedBy: payload.updatedBy };
    updateStatus('connected');
    return true;
  } catch (err) {
    console.error('Firebase write error:', err);
    const msg = err.code === 'PERMISSION_DENIED'
      ? 'Écriture refusée : ce compte Google n\'est pas autorisé.'
      : (err.message || 'Hors ligne (sauvegarde locale active)');
    updateStatus(navigator.onLine ? 'error' : 'offline', msg);
    return false;
  }
}

/**
 * Force-fetch remote state once from Firebase (ONLY when signed in with Google).
 */
export async function pullStateFromFirebase() {
  if (!ensureFirebaseInit() || !currentUser) return null;

  const roomId = getRoomId();
  const targetRef = ref(db, `rooms/${roomId}/shared`);
  try {
    updateStatus('syncing');
    const snap = await get(targetRef);
    const val = snap.val();
    if (val && typeof val === 'object') {
      lastSyncInfo = {
        updatedAt: val.updatedAt || null,
        updatedBy: val.updatedBy || null
      };
      updateStatus('connected');
      return val;
    }
    updateStatus('connected');
    return null;
  } catch (err) {
    console.error('Firebase pull error:', err);
    const msg = err.code === 'PERMISSION_DENIED'
      ? 'Lecture refusée : ce compte Google n\'est pas autorisé.'
      : (err.message || 'Impossible de charger depuis Firebase');
    updateStatus('error', msg);
    return null;
  }
}
