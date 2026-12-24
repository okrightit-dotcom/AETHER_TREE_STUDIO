// Storage: app state, saving to the browser, undo/redo, backup files.
// Also holds two tiny helpers used everywhere: showToast and escapeHtml.

// ---------- helpers ----------
function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}

function uid(prefix) {
  return (prefix || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

const clone = o => JSON.parse(JSON.stringify(o));

// ---------- the one shared state ----------
const appState = {
  mode: 'graph',            // 'graph' or 'studio'
  syllabus: [],
  customTrees: [],
  activeTreeId: null,
  activeSubjectId: null,
  activeUnitId: null,
  selectedNodeId: null,     // selected box in Tree Studio
  inspected: null,          // what the inspector shows: {kind:'unit'|'topic'|'node', ...ids}
  settings: {},
  searchQuery: '',
  impOnly: false
};

// ---------- cleaning data from outside (backup files) ----------
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

function sanitizeVault(d) {
  if (!d || typeof d !== 'object') return null;
  const map = new Map();
  const fix = id => {
    if (typeof id !== 'string') return id;
    if (SAFE_ID.test(id)) return id;
    if (!map.has(id)) map.set(id, 'safe-' + map.size + '-' + Date.now().toString(36));
    return map.get(id);
  };
  if (!Array.isArray(d.syllabus) || !Array.isArray(d.customTrees)) return null;

  d.syllabus.forEach(s => {
    s.id = fix(s.id);
    if (!HEX.test(s.color || '')) s.color = '#8ab4ff';
    (s.units || []).forEach(u => {
      u.id = fix(u.id);
      (u.topics || []).forEach(t => { t.id = fix(t.id); });
    });
  });
  d.customTrees.forEach(t => {
    t.id = fix(t.id);
    (t.nodes || []).forEach(n => {
      n.id = fix(n.id);
      if (n.parentId) n.parentId = fix(n.parentId);
      n.x = Number(n.x) || 0;
      n.y = Number(n.y) || 0;
      if (!['box', 'circle'].includes(n.shape)) n.shape = 'box';
    });
  });
  if (d.activeTreeId) d.activeTreeId = fix(d.activeTreeId);
  return d;
}

// ---------- IndexedDB (main storage) with localStorage as a fallback ----------
const DB_NAME = 'AetherTreeStudio';
const STORE = 'vault';
const LS_KEY = 'aether_vault_backup';
let db = null;

function openDB() {
  return new Promise(resolve => {
    if (!window.indexedDB) return resolve(null);
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = e => {
      if (!e.target.result.objectStoreNames.contains(STORE)) e.target.result.createObjectStore(STORE);
    };
    req.onsuccess = e => { db = e.target.result; resolve(db); };
    req.onerror = () => resolve(null);
  });
}

function dbGet(key) {
  return new Promise(resolve => {
    if (!db) return resolve(null);
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

function dbPut(key, value) {
  return new Promise(resolve => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = tx.onabort = () => resolve(false);
    } catch { resolve(false); }
  });
}

function currentPayload() {
  return {
    syllabus: appState.syllabus,
    customTrees: appState.customTrees,
    activeTreeId: appState.activeTreeId,
    settings: appState.settings,
    savedAt: Date.now()
  };
}

async function loadVault() {
  await openDB();
  let data = await dbGet('state');
  try {
    const raw = localStorage.getItem(LS_KEY);
    const ls = raw ? JSON.parse(raw) : null;
    if (ls && (!data || (ls.savedAt || 0) > (data.savedAt || 0))) data = ls;
  } catch {}

  if (data && sanitizeVault(data)) {
    appState.syllabus = data.syllabus;
    appState.customTrees = data.customTrees.length ? data.customTrees : clone(DEFAULT_CUSTOM_TREES);
    appState.activeTreeId = data.activeTreeId || appState.customTrees[0].id;
    appState.settings = data.settings || {};
  } else {
    // first run: start from the sample data
    appState.syllabus = clone(DEFAULT_SYLLABUS);
    appState.customTrees = clone(DEFAULT_CUSTOM_TREES);
    appState.activeTreeId = appState.customTrees[0].id;
    appState.settings = {};
    await saveVault();
  }
}

async function saveVault() {
  const payload = currentPayload();
  const inDb = await dbPut('state', payload);
  let inLs = false;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(payload));
    inLs = true;
  } catch {}
  const badge = document.getElementById('saveStatus');
  const ok = inDb || inLs;
  if (badge) badge.textContent = ok ? 'Saved' : 'NOT saved!';
  if (!ok) showToast('Could not save. Download a backup now.');
  return ok;
}

let saveTimer = null;
function autoSave() {
  const badge = document.getElementById('saveStatus');
  if (badge) badge.textContent = 'Saving...';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveVault, 400);
  scheduleHistory();
}

// ---------- undo / redo (last 30 changes) ----------
const undoStack = [], redoStack = [];
let histNow = null, histTimer = null;

function snapshot() {
  return JSON.stringify({
    s: appState.syllabus, t: appState.customTrees, a: appState.activeTreeId
  });
}
function startHistory() { histNow = snapshot(); }

function commitHistory() {
  clearTimeout(histTimer);
  const next = snapshot();
  if (histNow === null) { histNow = next; return; }
  if (next === histNow) return;
  undoStack.push(histNow);
  if (undoStack.length > 30) undoStack.shift();
  redoStack.length = 0;
  histNow = next;
}
function scheduleHistory() {
  clearTimeout(histTimer);
  histTimer = setTimeout(commitHistory, 500);
}

function stepHistory(dir) {
  commitHistory();
  const from = dir < 0 ? undoStack : redoStack;
  const to = dir < 0 ? redoStack : undoStack;
  if (!from.length) { showToast(dir < 0 ? 'Nothing to undo' : 'Nothing to redo'); return false; }
  to.push(histNow);
  histNow = from.pop();
  const d = JSON.parse(histNow);
  appState.syllabus = d.s;
  appState.customTrees = d.t;
  appState.activeTreeId = d.a;
  appState.selectedNodeId = null;
  appState.inspected = null;
  clearTimeout(saveTimer);
  saveVault();
  showToast(dir < 0 ? 'Undone' : 'Redone');
  return true;   // app.js redraws after this returns true
}

// ---------- backup files ----------
function downloadBackup() {
  const payload = Object.assign({ app: 'AETHER TREE STUDIO', version: 1 }, currentPayload());
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Aether_Backup_' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  try { localStorage.setItem('aether_last_backup', String(Date.now())); } catch {}
  showToast('Backup downloaded');
}

// returns a promise: true if restored
function restoreBackupFile(file) {
  return new Promise(resolve => {
    if (!file) return resolve(false);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const d = sanitizeVault(JSON.parse(reader.result));
        if (!d) throw new Error('bad file');
        appState.syllabus = d.syllabus;
        appState.customTrees = d.customTrees.length ? d.customTrees : clone(DEFAULT_CUSTOM_TREES);
        appState.activeTreeId = d.activeTreeId || appState.customTrees[0].id;
        if (d.settings) appState.settings = d.settings;
        appState.activeSubjectId = null;
        appState.activeUnitId = null;
        appState.selectedNodeId = null;
        appState.inspected = null;
        await saveVault();
        startHistory();
        showToast('Backup restored');
        resolve(true);
      } catch {
        showToast('That is not a valid backup file');
        resolve(false);
      }
    };
    reader.onerror = () => { showToast('Could not read the file'); resolve(false); };
    reader.readAsText(file);
  });
}

// ask the browser to keep our data when storage is tight
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
