// Tree Studio: drag boxes, pan and zoom, add and delete, tidy layout.
// It plugs into app.js through window.Studio.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const cam = { x: 0, y: 0, scale: 1 };
  const tree = () => appState.customTrees.find(t => t.id === appState.activeTreeId) || appState.customTrees[0];
  const findNode = id => { const t = tree(); return t && t.nodes.find(n => n.id === id); };
  let started = false;

  // ---------- camera ----------
  function applyCam() {
    $('layer').style.transform = 'translate(' + cam.x + 'px,' + cam.y + 'px) scale(' + cam.scale + ')';
    $('zoomLabel').textContent = Math.round(cam.scale * 100) + '%';
  }
  function zoomAt(factor, cx, cy) {
    const r = $('viewport').getBoundingClientRect();
    const px = (cx === undefined ? r.width / 2 : cx - r.left);
    const py = (cy === undefined ? r.height / 2 : cy - r.top);
    const ns = Math.max(0.2, Math.min(2.6, cam.scale * factor));
    const k = ns / cam.scale;
    cam.x = px - (px - cam.x) * k;
    cam.y = py - (py - cam.y) * k;
    cam.scale = ns;
    applyCam();
  }
  function resetCam() { cam.x = 0; cam.y = 0; cam.scale = 1; applyCam(); }

  // ---------- drawing ----------
  function render() {
    const t = tree();
    if (!t) return;
    $('treeSelect').innerHTML = appState.customTrees.map(x =>
      '<option value="' + escapeHtml(x.id) + '"' + (x.id === t.id ? ' selected' : '') + '>' + escapeHtml(x.name) + ' (' + x.nodes.length + ')</option>').join('');

    $('nodesLayer').innerHTML = t.nodes.map(n =>
      '<div class="node ' + (n.shape === 'circle' ? 'circle ' : '') + (n.id === appState.selectedNodeId ? 'selected ' : '') + (n.imp ? 'imp' : '') +
      '" id="node-' + escapeHtml(n.id) + '" data-id="' + escapeHtml(n.id) + '" style="left:' + n.x + 'px;top:' + n.y + 'px">' +
      '<div class="title">' + (n.imp ? '★ ' : '') + escapeHtml(n.title) + '</div>' +
      (n.formula ? '<div class="formula">' + escapeHtml(n.formula) + '</div>' : '') + '</div>').join('');
    drawLines();
    applyCam();
  }

  function size(n) {
    const el = document.getElementById('node-' + n.id);
    if (el && el.offsetWidth) return { w: el.offsetWidth, h: el.offsetHeight };
    return n.shape === 'circle' ? { w: 132, h: 132 } : { w: 175, h: 54 };
  }
  function drawLines() {
    const t = tree(), svg = $('studioLines');
    if (!t || !svg) return;
    svg.setAttribute('width', 2000);
    svg.setAttribute('height', 1400);
    let h = '';
    t.nodes.forEach(n => {
      const p = n.parentId && t.nodes.find(x => x.id === n.parentId);
      if (!p) return;
      const a = size(p), b = size(n);
      const x1 = p.x + a.w / 2, y1 = p.y + a.h / 2, x2 = n.x + b.w / 2, y2 = n.y + b.h / 2, cx = (x1 + x2) / 2;
      h += '<path d="M ' + x1 + ' ' + y1 + ' C ' + cx + ' ' + y1 + ', ' + cx + ' ' + y2 + ', ' + x2 + ' ' + y2 + '" fill="none" stroke="#8ab4ff" stroke-opacity=".6" stroke-width="2.2"/>';
    });
    svg.innerHTML = h;
  }

  // ---------- selecting ----------
  function select(id) {
    appState.selectedNodeId = id;
    document.querySelectorAll('#nodesLayer .node').forEach(el => el.classList.toggle('selected', el.dataset.id === id));
  }
  function inspect(id) {
    select(id);
    openInspector({ kind: 'node', treeId: appState.activeTreeId, nodeId: id });
  }

  // ---------- dragging a box ----------
  let drag = null, lastId = null, lastT = 0;
  function onNodeDown(e) {
    const el = e.target.closest('.node');
    if (!el) return;
    e.stopPropagation();
    const id = el.dataset.id, n = findNode(id);
    if (!n) return;
    const now = Date.now();
    if (lastId === id && now - lastT < 320) { lastT = 0; inspect(id); return; }   // double tap
    lastId = id; lastT = now;
    select(id);
    drag = { id, el, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag) return;
    const n = findNode(drag.id);
    if (!n) return;
    const dx = (e.clientX - drag.sx) / cam.scale, dy = (e.clientY - drag.sy) / cam.scale;
    if (!drag.moved && Math.hypot(dx, dy) * cam.scale < 3) return;   // ignore finger jitter
    drag.moved = true;
    n.x = Math.round(Math.max(10, Math.min(1820, drag.ox + dx)));
    n.y = Math.round(Math.max(10, Math.min(1260, drag.oy + dy)));
    drag.el.style.left = n.x + 'px';
    drag.el.style.top = n.y + 'px';
    drawLines();
  }
  function onUp() {
    if (drag && drag.moved) autoSave();
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  }

  // ---------- pan and pinch on the empty canvas ----------
  const pointers = new Map();
  let pan = null, pinch = null;
  function onViewDown(e) {
    if (e.target.closest('.node') || e.target.closest('button')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { $('viewport').setPointerCapture(e.pointerId); } catch (err) {}
    if (pointers.size === 1) {
      pan = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: cam.scale };
      pan = null;
    }
  }
  function onViewMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0 && pinch.d > 0) {
        const target = Math.max(0.2, Math.min(2.6, pinch.s * d / pinch.d));
        zoomAt(target / cam.scale, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    } else if (pan && pointers.size === 1) {
      cam.x = pan.cx + (e.clientX - pan.sx);
      cam.y = pan.cy + (e.clientY - pan.sy);
      applyCam();
    }
  }
  function onViewUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) pan = null;
    else if (pointers.size === 1) {
      const p = [...pointers.values()][0];
      pan = { sx: p.x, sy: p.y, cx: cam.x, cy: cam.y };
    }
  }

  // ---------- actions ----------
  function addNode(shape) {
    const t = tree();
    if (!t) return;
    const parent = findNode(appState.selectedNodeId) || t.nodes.find(n => !n.parentId) || t.nodes[0];
    const kids = t.nodes.filter(n => n.parentId === parent.id).length;
    const n = {
      id: uid('node'), parentId: parent.id,
      x: Math.min(1700, parent.x + 240), y: Math.max(25, Math.round(parent.y + (kids - 0.5) * 95)),
      shape: shape, title: shape === 'circle' ? 'Formula / Concept' : 'New branch',
      formula: '', imp: false, notes: '', photos: [], pdfs: [], comments: []
    };
    t.nodes.push(n);
    appState.selectedNodeId = n.id;
    autoSave(); render();
  }

  function deleteSelected() {
    const t = tree(), n = findNode(appState.selectedNodeId);
    if (!t || !n) { showToast('Tap a box first'); return; }
    if (!n.parentId) { showToast('The main box cannot be deleted'); return; }
    const gone = new Set([n.id]);
    let changed = true;
    while (changed) {
      changed = false;
      t.nodes.forEach(x => { if (x.parentId && gone.has(x.parentId) && !gone.has(x.id)) { gone.add(x.id); changed = true; } });
    }
    t.nodes = t.nodes.filter(x => !gone.has(x.id));
    appState.selectedNodeId = null;
    if (!getInspected()) closeInspector();
    autoSave(); render();
    showToast('Deleted. Use undo to bring it back');
  }

  function newTree() {
    const count = appState.customTrees.length + 1;
    const rootId = uid('node');
    const t = {
      id: uid('tree'), name: 'Study Tree #' + count,
      nodes: [{ id: rootId, parentId: null, x: 60, y: 160, shape: 'box', title: 'Chapter ' + count + ' core', formula: '', imp: false, notes: '', photos: [], pdfs: [], comments: [] }]
    };
    appState.customTrees.push(t);
    appState.activeTreeId = t.id;
    appState.selectedNodeId = rootId;
    autoSave(); renderSidebar(); render();
    showToast('Created ' + t.name);
  }

  function selectTree(id) {
    appState.activeTreeId = id;
    appState.selectedNodeId = null;
    autoSave(); renderSidebar(); render();
  }

  function tidy() {
    const t = tree();
    if (!t || !t.nodes.length) return;
    let row = 0;
    const kids = id => t.nodes.filter(n => n.parentId === id);
    const seen = new Set();
    const place = (n, d) => {
      if (seen.has(n.id)) return;
      seen.add(n.id);
      n.x = 50 + d * 255;
      const k = kids(n.id);
      if (!k.length) { n.y = 40 + row++ * 110; return; }
      k.forEach(c => place(c, d + 1));
      n.y = Math.round((k[0].y + k[k.length - 1].y) / 2);
    };
    t.nodes.filter(n => !n.parentId).forEach(r => place(r, 0));
    t.nodes.forEach(n => { if (!seen.has(n.id)) place(n, 0); });
    resetCam();
    autoSave(); render();
  }

  function undoRedo(dir) { if (stepHistory(dir)) { closeInspector(); renderAll(); } }

  // ---------- start ----------
  function init() {
    if (started) return;
    started = true;
    $('nodesLayer').addEventListener('pointerdown', onNodeDown);
    $('nodesLayer').addEventListener('dblclick', e => { const el = e.target.closest('.node'); if (el) inspect(el.dataset.id); });
    const vp = $('viewport');
    vp.addEventListener('pointerdown', onViewDown);
    vp.addEventListener('pointermove', onViewMove);
    vp.addEventListener('pointerup', onViewUp);
    vp.addEventListener('pointercancel', onViewUp);
    vp.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY); }, { passive: false });

    $('zoomIn').addEventListener('click', () => zoomAt(1.15));
    $('zoomOut').addEventListener('click', () => zoomAt(1 / 1.15));
    $('zoomReset').addEventListener('click', resetCam);
    $('treeSelect').addEventListener('change', e => selectTree(e.target.value));
    $('btnNewTree').addEventListener('click', newTree);
    $('btnAddBox').addEventListener('click', () => addNode('box'));
    $('btnAddCircle').addEventListener('click', () => addNode('circle'));
    $('btnDeleteNode').addEventListener('click', deleteSelected);
    $('btnTidy').addEventListener('click', tidy);
    $('btnUndo').addEventListener('click', () => undoRedo(-1));
    $('btnRedo').addEventListener('click', () => undoRedo(1));
    $('btnExport').addEventListener('click', () => showToast('Export comes in a later file'));
  }

  window.Studio = { init, render, selectTree };
})();
