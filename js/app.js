// Main app: subjects graph, sidebar, inspector, startup.
// Tree Studio lives in js/studio.js and plugs in through window.Studio.

const $ = id => document.getElementById(id);
const getSubject = id => appState.syllabus.find(s => s.id === id);
const studio = () => window.Studio || null;

// ---------- what the inspector is looking at ----------
function getInspected() {
  const r = appState.inspected;
  if (!r) return null;
  if (r.kind === 'node') {
    const tree = appState.customTrees.find(t => t.id === r.treeId);
    return tree ? (tree.nodes.find(n => n.id === r.nodeId) || null) : null;
  }
  const sub = getSubject(r.subjectId);
  const unit = sub && sub.units.find(u => u.id === r.unitId);
  if (!unit) return null;
  return r.kind === 'topic' ? ((unit.topics || []).find(t => t.id === r.topicId) || null) : unit;
}

// ---------- confirm dialog ----------
function confirmDialog(title, body, okLabel, onOk) {
  const d = document.createElement('div');
  d.className = 'overlay';
  d.innerHTML = '<div class="dialog" role="alertdialog"><h4></h4><p class="dim" style="margin:0"></p>' +
    '<div class="row end" style="margin-top:14px"><button class="btn" data-x>Cancel</button><button class="btn danger" data-ok></button></div></div>';
  d.querySelector('h4').textContent = title;
  d.querySelector('p').textContent = body;
  d.querySelector('[data-ok]').textContent = okLabel || 'OK';
  d.addEventListener('click', e => { if (e.target === d || e.target.hasAttribute('data-x')) d.remove(); });
  d.querySelector('[data-ok]').onclick = () => { d.remove(); onOk(); };
  document.body.appendChild(d);
  d.querySelector('[data-x]').focus();
}

// ---------- redraw everything ----------
function renderAll() {
  renderSidebar();
  if (appState.mode === 'graph') renderGraph();
  else if (studio()) studio().render();
  if ($('drawer').classList.contains('open')) refreshInspector();
}

function switchMode(mode) {
  appState.mode = mode;
  $('graphView').style.display = mode === 'graph' ? '' : 'none';
  const sv = $('studioView');
  sv.classList.remove('hidden');
  sv.style.display = mode === 'studio' ? 'flex' : 'none';
  $('tabGraph').classList.toggle('on', mode === 'graph');
  $('tabStudio').classList.toggle('on', mode === 'studio');
  document.body.classList.remove('menu-open');
  renderAll();
}

// ---------- sidebar ----------
function renderSidebar() {
  const box = $('sidebarList');
  const q = appState.searchQuery.toLowerCase();
  $('searchInput').style.display = appState.mode === 'graph' ? '' : 'none';
  $('btnImpOnly').style.display = appState.mode === 'graph' ? '' : 'none';
  $('btnImpOnly').classList.toggle('primary', appState.impOnly);

  if (appState.mode === 'studio') {
    box.innerHTML = appState.customTrees.map(t => {
      const on = t.id === appState.activeTreeId;
      return '<div class="card ' + (on ? 'active' : '') + '" data-act="tree" data-id="' + escapeHtml(t.id) + '">' +
        '<h3>' + escapeHtml(t.name) + '</h3><div class="dim" style="font-size:12px">' + t.nodes.length + ' nodes</div></div>';
    }).join('');
    return;
  }

  let html = '<button class="btn ' + (appState.activeSubjectId ? '' : 'primary') + '" data-act="home">Home</button>';
  appState.syllabus.forEach(s => {
    const hit = !q || s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) ||
      s.units.some(u => (u.title + ' ' + u.formula + ' ' + u.notes).toLowerCase().includes(q));
    if (!hit) return;
    const imp = s.units.filter(u => u.imp).length;
    html += '<div class="card ' + (s.id === appState.activeSubjectId ? 'active' : '') + '" data-act="subject" data-id="' + escapeHtml(s.id) + '">' +
      '<div class="row" style="justify-content:space-between"><b style="color:' + escapeHtml(s.color) + '">' + escapeHtml(s.code) + '</b>' +
      '<span class="badge">' + s.units.length + ' units' + (imp ? ' · ★' + imp : '') + '</span></div>' +
      '<div class="dim" style="font-size:12px">' + escapeHtml(s.name) + '</div></div>';
  });
  box.innerHTML = html;
}

// ---------- subject graph ----------
function unitMatches(u) {
  const q = appState.searchQuery.toLowerCase();
  if (appState.impOnly && !u.imp && !(u.topics || []).some(t => t.imp)) return false;
  if (!q) return true;
  return (u.title + ' ' + u.formula + ' ' + u.notes).toLowerCase().includes(q) ||
    (u.topics || []).some(t => t.title.toLowerCase().includes(q));
}

function renderGraph() {
  const sub = getSubject(appState.activeSubjectId);
  const home = $('homeView'), wrap = $('graphWrap');

  if (!sub) {
    wrap.classList.add('hidden');
    home.style.display = '';
    const hr = new Date().getHours();
    const hi = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    home.innerHTML = '<h2 style="margin:0 0 4px">' + hi + '</h2><p class="dim" style="margin:0 0 14px">Pick a subject on the left to open its units.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">' +
      appState.syllabus.map(s => '<div class="card" data-act="subject" data-id="' + escapeHtml(s.id) + '"><b style="color:' + escapeHtml(s.color) + '">' +
        escapeHtml(s.code) + '</b><h3>' + escapeHtml(s.name) + '</h3><div class="dim" style="font-size:12px">' + s.units.length + ' units</div></div>').join('') + '</div>';
    return;
  }

  home.style.display = 'none';
  wrap.classList.remove('hidden');

  $('colRoot').innerHTML = '<div class="card active" style="border-color:' + escapeHtml(sub.color) + '">' +
    '<span class="badge" style="background:' + escapeHtml(sub.color) + ';color:#0d1526">' + escapeHtml(sub.code) + '</span>' +
    '<h3 style="margin-top:6px">' + escapeHtml(sub.name) + '</h3>' +
    '<button class="btn" style="margin-top:8px;width:100%" data-act="add-unit">+ Add unit</button></div>';
  $('colRoot').firstChild.id = 'rootCard';

  $('colUnits').innerHTML = sub.units.filter(unitMatches).map(u => {
    const on = u.id === appState.activeUnitId;
    return '<div id="u-' + escapeHtml(u.id) + '" class="card ' + (on ? 'active ' : '') + (u.imp ? 'imp' : '') + '" data-act="unit" data-id="' + escapeHtml(u.id) + '">' +
      '<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3>' + (u.imp ? '★ ' : '') + escapeHtml(u.title) + '</h3>' +
      '<span class="row" style="flex-wrap:nowrap"><button class="btn" style="min-height:28px;padding:0 8px" data-act="edit-unit" data-id="' + escapeHtml(u.id) + '" aria-label="Edit">Edit</button>' +
      '<button class="btn danger" style="min-height:28px;padding:0 8px" data-act="del-unit" data-id="' + escapeHtml(u.id) + '" aria-label="Delete unit">Delete</button></span></div>' +
      (u.formula ? '<div class="formula">' + escapeHtml(u.formula) + '</div>' : '') +
      '<div class="dim" style="font-size:12px;margin-top:4px">' + (u.topics || []).length + ' sub-topics</div></div>';
  }).join('') || '<div class="dim">No units match.</div>';

  const unit = sub.units.find(u => u.id === appState.activeUnitId);
  if (unit) {
    const topics = (unit.topics || []).filter(t => !appState.impOnly || t.imp);
    $('colTopics').innerHTML = '<div class="row" style="justify-content:space-between"><b class="dim">Sub-topics</b><button class="btn" data-act="add-topic">+ Add</button></div>' +
      (topics.map(t => '<div id="t-' + escapeHtml(t.id) + '" class="card ' + (t.imp ? 'imp' : '') + '" data-act="topic" data-id="' + escapeHtml(t.id) + '">' +
        '<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3>' + (t.imp ? '★ ' : '') + escapeHtml(t.title) + '</h3>' +
        '<button class="btn danger" style="min-height:28px;padding:0 8px" data-act="del-topic" data-id="' + escapeHtml(t.id) + '" aria-label="Delete sub-topic">Delete</button></div>' +
        (t.formula ? '<div class="formula">' + escapeHtml(t.formula) + '</div>' : '') + '</div>').join('') ||
        '<div class="dim">No sub-topics yet. Tap + Add.</div>');
  } else {
    $('colTopics').innerHTML = '';
  }
  requestAnimationFrame(drawGraphLines);
}

function drawGraphLines() {
  const wrap = $('graphWrap'), svg = $('graphLines'), root = $('rootCard');
  if (!wrap || !svg || !root || wrap.classList.contains('hidden')) return;
  const pos = el => {
    let x = 0, y = 0, n = el;
    while (n && n !== wrap) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { l: x, t: y, w: el.offsetWidth, h: el.offsetHeight };
  };
  svg.setAttribute('width', wrap.scrollWidth);
  svg.setAttribute('height', wrap.scrollHeight);
  const sub = getSubject(appState.activeSubjectId);
  if (!sub) { svg.innerHTML = ''; return; }
  const r = pos(root), x1 = r.l + r.w, y1 = r.t + r.h / 2;
  let paths = '';
  sub.units.forEach(u => {
    const el = document.getElementById('u-' + u.id);
    if (!el) return;
    const p = pos(el), x2 = p.l, y2 = p.t + p.h / 2, cx = (x1 + x2) / 2;
    const sel = u.id === appState.activeUnitId;
    paths += '<path d="M ' + x1 + ' ' + y1 + ' C ' + cx + ' ' + y1 + ', ' + cx + ' ' + y2 + ', ' + x2 + ' ' + y2 + '" fill="none" stroke="' + (sel ? '#8ab4ff' : '#3a4150') + '" stroke-width="' + (sel ? 2.4 : 1.5) + '"/>';
    if (sel) {
      (u.topics || []).forEach(t => {
        const te = document.getElementById('t-' + t.id);
        if (!te) return;
        const q = pos(te), ux = p.l + p.w, tx = q.l, ty = q.t + q.h / 2, c2 = (ux + tx) / 2;
        paths += '<path d="M ' + ux + ' ' + y2 + ' C ' + c2 + ' ' + y2 + ', ' + c2 + ' ' + ty + ', ' + tx + ' ' + ty + '" fill="none" stroke="#a855f7" stroke-width="2"/>';
      });
    }
  });
  svg.innerHTML = paths;
}

// ---------- subject actions ----------
function selectSubject(id) {
  appState.activeSubjectId = id;
  const sub = getSubject(id);
  appState.activeUnitId = sub && sub.units.length ? sub.units[0].id : null;
  document.body.classList.remove('menu-open');
  renderAll();
}
function goHome() { appState.activeSubjectId = null; appState.activeUnitId = null; document.body.classList.remove('menu-open'); renderAll(); }

function addUnit() {
  const sub = getSubject(appState.activeSubjectId);
  if (!sub) return;
  const u = { id: uid(sub.id.toLowerCase()), title: 'Unit ' + (sub.units.length + 1) + ': New topic', formula: '', imp: false, notes: '', photos: [], pdfs: [], comments: [], topics: [] };
  sub.units.push(u);
  appState.activeUnitId = u.id;
  autoSave(); renderAll();
  openInspector({ kind: 'unit', subjectId: sub.id, unitId: u.id });
}
function addTopic() {
  const sub = getSubject(appState.activeSubjectId);
  const unit = sub && sub.units.find(u => u.id === appState.activeUnitId);
  if (!unit) return;
  unit.topics = unit.topics || [];
  const t = { id: uid('topic'), title: 'Concept ' + (unit.topics.length + 1), formula: '', imp: false, notes: '', photos: [], pdfs: [], comments: [] };
  unit.topics.push(t);
  autoSave(); renderAll();
  openInspector({ kind: 'topic', subjectId: sub.id, unitId: unit.id, topicId: t.id });
}
function deleteUnit(id) {
  const sub = getSubject(appState.activeSubjectId);
  const u = sub && sub.units.find(x => x.id === id);
  if (!u) return;
  confirmDialog('Delete this unit?', u.title + ' and its sub-topics will be removed. Undo can bring it back.', 'Delete', () => {
    sub.units = sub.units.filter(x => x !== u);
    if (appState.activeUnitId === id) appState.activeUnitId = sub.units[0] ? sub.units[0].id : null;
    if (!getInspected()) closeInspector();
    autoSave(); renderAll(); showToast('Unit deleted. Use undo to restore');
  });
}
function deleteTopic(id) {
  const sub = getSubject(appState.activeSubjectId);
  const unit = sub && sub.units.find(u => u.id === appState.activeUnitId);
  const t = unit && (unit.topics || []).find(x => x.id === id);
  if (!t) return;
  confirmDialog('Delete this sub-topic?', t.title + ' will be removed. Undo can bring it back.', 'Delete', () => {
    unit.topics = unit.topics.filter(x => x !== t);
    if (!getInspected()) closeInspector();
    autoSave(); renderAll(); showToast('Sub-topic deleted');
  });
}

// ---------- inspector ----------
let editingNote = -1;
const noteList = n => String(n.notes || '').split(/\n\s*\n/).filter(t => t.trim());

function openInspector(ref) {
  appState.inspected = ref;
  editingNote = -1;
  refreshInspector();
  $('drawer').classList.add('open');
}
function closeInspector() { $('drawer').classList.remove('open'); }

function refreshInspector() {
  const n = getInspected();
  if (!n) { closeInspector(); return; }
  $('inspSubtitle').textContent = n.title || 'Untitled';
  $('inspTitle').value = n.title || '';
  $('inspFormula').value = n.formula || '';
  $('inspImp').classList.toggle('primary', !!n.imp);
  $('inspNotes').value = '';
  renderNotes(n);
}

function renderNotes(n) {
  const list = $('inspNotesList');
  list.innerHTML = noteList(n).map((t, i) =>
    '<div class="bubble">' + escapeHtml(t) +
    '<div style="text-align:right"><button class="btn" style="min-height:24px;padding:0 8px" data-note="edit" data-i="' + i + '">Edit</button> ' +
    '<button class="btn danger" style="min-height:24px;padding:0 8px" data-note="del" data-i="' + i + '" data-double-tap>Delete</button></div></div>').join('');
  list.scrollTop = list.scrollHeight;
}

let rerenderTimer = null;
function inspectorEdited(field, value) {
  const n = getInspected();
  if (!n) return;
  n[field] = value;
  if (field === 'title') $('inspSubtitle').textContent = value || 'Untitled';
  autoSave();
  clearTimeout(rerenderTimer);
  rerenderTimer = setTimeout(() => {
    // redraw the lists but leave the open inspector alone
    renderSidebar();
    if (appState.mode === 'graph') renderGraph(); else if (studio()) studio().render();
  }, 300);
}

function saveNote() {
  const n = getInspected();
  const text = $('inspNotes').value.replace(/\n\s*\n/g, '\n').trim();
  if (!n || !text) return;
  const notes = noteList(n);
  if (editingNote >= 0 && editingNote < notes.length) notes[editingNote] = text; else notes.push(text);
  editingNote = -1;
  n.notes = notes.join('\n\n');
  $('inspNotes').value = '';
  autoSave(); renderNotes(n); showToast('Note saved');
}

// ---------- backup dialog ----------
function openBackupDialog() {
  const d = document.createElement('div');
  d.className = 'overlay';
  d.innerHTML = '<div class="dialog"><h4>Backup and restore</h4>' +
    '<p class="dim" style="margin:0 0 12px">A file in your Downloads is the only copy that survives if the browser clears its data. Keep one on Drive.</p>' +
    '<div class="row"><button class="btn primary" data-dl>Download backup</button>' +
    '<label class="btn" style="cursor:pointer">Restore from file<input type="file" accept="application/json,.json" hidden data-file></label>' +
    '<button class="btn" data-x>Close</button></div></div>';
  d.addEventListener('click', e => { if (e.target === d || e.target.hasAttribute('data-x')) d.remove(); });
  d.querySelector('[data-dl]').onclick = downloadBackup;
  d.querySelector('[data-file]').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (await restoreBackupFile(f)) { d.remove(); renderAll(); }
  };
  document.body.appendChild(d);
}

// ---------- two-tap safety on delete buttons ----------
(function doubleTap() {
  let armed = null, label = '', timer = null;
  const disarm = () => { clearTimeout(timer); if (armed) { armed.textContent = label; armed.classList.remove('armed'); armed = null; } };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-double-tap]');
    if (b && b === armed) { disarm(); return; }       // second tap: let the action run
    disarm();
    if (!b) return;
    e.preventDefault(); e.stopPropagation();           // first tap: only arm
    armed = b; label = b.textContent;
    b.textContent = 'Sure?'; b.classList.add('armed');
    timer = setTimeout(disarm, 3000);
  }, true);
})();

// ---------- clicks ----------
document.addEventListener('click', e => {
  const note = e.target.closest('[data-note]');
  if (note) {
    const n = getInspected(), i = Number(note.dataset.i);
    if (!n) return;
    if (note.dataset.note === 'edit') { editingNote = i; $('inspNotes').value = noteList(n)[i] || ''; $('inspNotes').focus(); }
    else { const notes = noteList(n); notes.splice(i, 1); editingNote = -1; n.notes = notes.join('\n\n'); autoSave(); renderNotes(n); }
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const id = el.dataset.id, sub = appState.activeSubjectId;
  switch (el.dataset.act) {
    case 'home': goHome(); break;
    case 'subject': selectSubject(id); break;
    case 'unit': appState.activeUnitId = id; renderGraph(); break;
    case 'edit-unit': e.stopPropagation(); appState.activeUnitId = id; renderGraph(); openInspector({ kind: 'unit', subjectId: sub, unitId: id }); break;
    case 'topic': openInspector({ kind: 'topic', subjectId: sub, unitId: appState.activeUnitId, topicId: id }); break;
    case 'add-unit': addUnit(); break;
    case 'add-topic': addTopic(); break;
    case 'del-unit': e.stopPropagation(); deleteUnit(id); break;
    case 'del-topic': e.stopPropagation(); deleteTopic(id); break;
    case 'tree': if (studio()) studio().selectTree(id); document.body.classList.remove('menu-open'); break;
  }
});

// ---------- wiring and startup ----------
function wire() {
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => switchMode(b.dataset.mode)));
  $('menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));
  $('searchInput').addEventListener('input', e => { appState.searchQuery = e.target.value.trim(); renderSidebar(); renderGraph(); });
  $('btnImpOnly').addEventListener('click', () => { appState.impOnly = !appState.impOnly; renderSidebar(); renderGraph(); });
  $('btnBackup').addEventListener('click', openBackupDialog);

  $('btnInspect').addEventListener('click', () => {
    if ($('drawer').classList.contains('open')) { closeInspector(); return; }
    if (getInspected()) { refreshInspector(); $('drawer').classList.add('open'); }
    else showToast('Tap a unit or box first');
  });
  $('inspClose').addEventListener('click', closeInspector);
  $('inspTitle').addEventListener('input', e => inspectorEdited('title', e.target.value));
  $('inspFormula').addEventListener('input', e => inspectorEdited('formula', e.target.value));
  $('inspSaveNote').addEventListener('click', saveNote);
  $('inspImp').addEventListener('click', () => {
    const n = getInspected();
    if (!n) return;
    n.imp = !n.imp;
    $('inspImp').classList.toggle('primary', n.imp);
    autoSave(); renderSidebar(); appState.mode === 'graph' ? renderGraph() : studio() && studio().render();
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeInspector(); });
  window.addEventListener('resize', () => requestAnimationFrame(drawGraphLines));
  $('graphView').addEventListener('scroll', drawGraphLines);
}

async function startApp() {
  await loadVault();
  startHistory();
  wire();
  switchMode('graph');
  if (studio() && studio().init) studio().init();
}
startApp();
