/**
 * Motion Creator 2 — Phase 7 gaps (gaps7): Motion Path (P1)
 * ============================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> gaps2 -> gaps3 -> gaps4 -> gaps5 -> gaps6 -> gaps7 (this file).
 *
 * What it builds (all original code, written for this project):
 *  1. Path editor on the MC2 canvas — click to add points, drag a point
 *     to move it, double-click a point to delete it. The path is drawn
 *     on the canvas (amber dashed line + numbered points) ONLY while its
 *     edit mode is on, so the editor overlay can never be baked into an
 *     exported video. Paths live per scene: scene.motionPaths =
 *     [{ id, name, points: [{x, y}] }] with x/y in 0..100 percent.
 *  2. Any element can follow a path — props (emoji), extras (sticker /
 *     text / image), characters and bubbles. Each assignment stores
 *     motionPathId + motionPathStart / motionPathEnd (0..1 offsets) +
 *     motionPathRepeat (1..4 traversals per scene) on the element
 *     itself, so it round-trips with the project JSON / localStorage
 *     save-load exactly like every other scene field.
 *  3. EXPORT-SAFE by construction: the element's position is computed
 *     inside the renderCanvas wrapper — the SAME canvas render function
 *     the MP4/WebM export records (canvas.captureStream + MediaRecorder
 *     in gaps1/gaps4). The wrapper temporarily overrides the element's
 *     xPct/yPct with the path position, calls the original render (which
 *     draws all overlays, including the gaps4 extras/props/characters/
 *     bubbles), then restores the stored values. No preview-only layer.
 *     Position is a pure function of MC2.playbackTime, so preview,
 *     playback and export all agree.
 *  4. Bangla UI in the MC2 inspector "icon" tab (where props/extras
 *     already live): a "মোশন পাথ" panel to create / edit / delete
 *     paths, assign an element to a path with start/end/repeat
 *     controls, and preview the motion. Feedback goes in a status
 *     line INSIDE the panel, never a toast: the app's showToast puts
 *     a full-screen backdrop over the canvas for 3s, which would
 *     swallow the user's next canvas click (verified in the browser
 *     test — the first click after "new path" was eaten by it).
 *
 * Notes / honest limits:
 *  - Characters stand on the ground line (gaps4 draws them at a fixed
 *    y), so for a character only the path's X moves it; Y is ignored.
 *  - An element that follows a path cannot be canvas-dragged (its
 *    position comes from the path). Unassign it first to drag it again.
 *  - No true phoneme lip-sync anywhere in this program (out of scope).
 *
 * Free tier / BYOK only. No secret is stored in this file.
 * No branding, artwork, icon library, proprietary format, or code
 * from any third-party app is copied here.
 */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── state (all new state lives under MC2.gaps7) ─────────────────────── */
  MC2.gaps7 = MC2.gaps7 || {};
  var G = MC2.gaps7;
  G._editMode = !!G._editMode;
  G._editPathId = G._editPathId || null;
  G._dragPoint = null; // { pathId, idx }
  G._bound = !!G._bound;
  G._canvasBound = !!G._canvasBound;
  G._pathSeq = G._pathSeq || 0;
  G._lastBlockToast = 0;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  /* Status line inside the panel (NOT a toast): the app's showToast puts
   * a full-screen backdrop over the canvas for 3s, so a toast after
   * "new path" would swallow the user's very next canvas click — the
   * click that should add the first point. The panel's own line never
   * blocks the canvas. */
  function setStatus(msg) {
    G._status = msg || '';
    refreshInspector();
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function curScene() {
    return (MC2.project && MC2.project.scenes && MC2.project.scenes[MC2.activeSceneIndex]) || (MC2.project && MC2.project.scenes && MC2.project.scenes[0]) || {};
  }
  function refreshInspector() {
    try { if (typeof MC2.updateInspector === 'function') MC2.updateInspector(); } catch (e) {}
  }
  function refreshCanvas() { try { MC2.renderCanvas(); } catch (e) {} }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ======================================================================
   * DATA — paths live on the scene; assignments live on the element.
   * All plain JSON, so project save/load (gaps1 localStorage + JSON
   * file) round-trips them with zero extra code.
   * ==================================================================== */
  function ensurePaths(scene) {
    if (!scene || typeof scene !== 'object') return [];
    if (!Array.isArray(scene.motionPaths)) scene.motionPaths = [];
    return scene.motionPaths;
  }
  function findPath(scene, id) {
    var paths = ensurePaths(scene);
    for (var i = 0; i < paths.length; i++) if (paths[i] && paths[i].id === id) return paths[i];
    return null;
  }
  function newPath(scene) {
    var paths = ensurePaths(scene);
    G._pathSeq += 1;
    var p = {
      id: 'mp7_' + Date.now().toString(36) + '_' + G._pathSeq,
      name: 'পাথ ' + (paths.length + 1),
      points: [{ x: 15, y: 70 }, { x: 50, y: 30 }, { x: 85, y: 70 }]
    };
    paths.push(p);
    return p;
  }
  function deletePath(scene, id) {
    var paths = ensurePaths(scene);
    for (var i = paths.length - 1; i >= 0; i--) {
      if (paths[i] && paths[i].id === id) paths.splice(i, 1);
    }
    // Unassign every element that followed this path.
    ['props', 'extras', 'characters', 'bubbles'].forEach(function (arr) {
      (scene[arr] || []).forEach(function (el) {
        if (el && el.motionPathId === id) {
          delete el.motionPathId; delete el.motionPathStart;
          delete el.motionPathEnd; delete el.motionPathRepeat;
        }
      });
    });
    if (G._editPathId === id) { G._editPathId = null; G._editMode = false; }
  }

  /* Assignable elements of the current scene (props / extras /
   * characters / bubbles). Key format "arr:idx". */
  function assignableElements(scene) {
    var out = [];
    (scene.props || []).forEach(function (p, i) {
      out.push({ key: 'props:' + i, arr: 'props', idx: i, el: p, label: 'প্রপস ' + (p.emoji || '⭐') + ' #' + (i + 1) });
    });
    (scene.extras || []).forEach(function (e, i) {
      var c = String(e.content || '').slice(0, 18);
      out.push({ key: 'extras:' + i, arr: 'extras', idx: i, el: e, label: 'এক্সট্রা (' + (e.kind || 'sticker') + ') #' + (i + 1) + (c ? ' — ' + c : '') });
    });
    (scene.characters || []).forEach(function (ch, i) {
      out.push({ key: 'characters:' + i, arr: 'characters', idx: i, el: ch, label: 'চরিত্র ' + (ch.name || '#' + (i + 1)) });
    });
    (scene.bubbles || []).forEach(function (b, i) {
      out.push({ key: 'bubbles:' + i, arr: 'bubbles', idx: i, el: b, label: 'বাবল #' + (i + 1) + (b.text ? ' — ' + String(b.text).slice(0, 18) : '') });
    });
    return out;
  }
  function assignedElements(scene) {
    return assignableElements(scene).filter(function (it) { return it.el && it.el.motionPathId; });
  }

  /* ======================================================================
   * MATH — pure functions (also exposed for testing).
   * pointAt(path, u): arc-length interpolation along the polyline,
   * u in [0,1] -> {x, y} in percent. Single-point path -> that point.
   * sceneProgress(): 0..1 progress of the ACTIVE scene from
   * MC2.playbackTime (the same clock the render loop / export use).
   * pathPosFor(el, scene): {x, y} for an assigned element right now,
   * or null when it has no (valid) path.
   * ==================================================================== */
  function pointAt(path, u) {
    var pts = (path && path.points) || [];
    if (!pts.length) return null;
    if (pts.length === 1) return { x: pts[0].x, y: pts[0].y };
    var uu = Math.max(0, Math.min(1, +u || 0));
    var lens = [], total = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var dx = pts[i + 1].x - pts[i].x, dy = pts[i + 1].y - pts[i].y;
      var len = Math.sqrt(dx * dx + dy * dy);
      lens.push(len); total += len;
    }
    if (total <= 0) return { x: pts[0].x, y: pts[0].y };
    var target = uu * total;
    for (var j = 0; j < lens.length; j++) {
      if (target <= lens[j] || j === lens.length - 1) {
        var f = lens[j] > 0 ? Math.max(0, Math.min(1, target / lens[j])) : 0;
        return { x: pts[j].x + (pts[j + 1].x - pts[j].x) * f, y: pts[j].y + (pts[j + 1].y - pts[j].y) * f };
      }
      target -= lens[j];
    }
    var last = pts[pts.length - 1];
    return { x: last.x, y: last.y };
  }
  function sceneOffset(idx) {
    var acc = 0, scenes = MC2.project.scenes || [];
    for (var i = 0; i < idx && i < scenes.length; i++) acc += (scenes[i].duration || 3.4);
    return acc;
  }
  function sceneProgress() {
    var scene = curScene();
    var dur = scene.duration || 3.4;
    var idx = MC2.activeSceneIndex || 0;
    var t = (MC2.playbackTime || 0) - sceneOffset(idx);
    if (t < 0) t = 0;
    if (t > dur) t = dur;
    return dur > 0 ? t / dur : 0;
  }
  function pathUFor(el, progress) {
    var start = (typeof el.motionPathStart === 'number') ? el.motionPathStart : 0;
    var end = (typeof el.motionPathEnd === 'number') ? el.motionPathEnd : 1;
    var repeat = (typeof el.motionPathRepeat === 'number' && el.motionPathRepeat >= 1) ? el.motionPathRepeat : 1;
    var cyc = progress * repeat;
    var f = cyc - Math.floor(cyc);
    if (cyc > 0 && f === 0) f = 1; // exact cycle end -> path end, not jump to start
    return start + (end - start) * f;
  }
  function pathPosFor(el, scene) {
    if (!el || !el.motionPathId) return null;
    var path = findPath(scene || curScene(), el.motionPathId);
    if (!path || !Array.isArray(path.points) || !path.points.length) return null;
    return pointAt(path, pathUFor(el, sceneProgress()));
  }

  /* ======================================================================
   * RENDER — the export-safe core. Temporarily override each assigned
   * element's xPct/yPct with its path position, run the original render
   * (base styles + gaps4 overlays), then restore. The MP4/WebM export
   * records this same canvas via the same render loop, so the motion
   * is in the exported video, not just the preview.
   * ==================================================================== */
  function applyPathPositions(scene) {
    var stashed = [];
    assignableElements(scene).forEach(function (it) {
      var pos = pathPosFor(it.el, scene);
      if (!pos) return;
      stashed.push({ el: it.el, x: it.el.xPct, y: it.el.yPct });
      it.el.xPct = Math.round(pos.x * 10) / 10;
      it.el.yPct = Math.round(pos.y * 10) / 10;
    });
    return stashed;
  }
  function restorePositions(stashed) {
    stashed.forEach(function (s) { s.el.xPct = s.x; s.el.yPct = s.y; });
  }
  function exportModalOpen() {
    var m = $('mmExportModal');
    return !!(m && m.offsetParent !== null);
  }
  function drawPathOverlay(ctx, w, h, scene) {
    if (!G._editMode || !G._editPathId || exportModalOpen()) return;
    var path = findPath(scene, G._editPathId);
    if (!path || !Array.isArray(path.points) || !path.points.length) return;
    var pts = path.points;
    var r = Math.max(5, w * 0.012);
    ctx.save();
    // polyline
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    pts.forEach(function (p, i) {
      var px = p.x / 100 * w, py = p.y / 100 * h;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    // points
    pts.forEach(function (p, i) {
      var px = p.x / 100 * w, py = p.y / 100 * h;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#22c55e' : (i === pts.length - 1 ? '#ef4444' : '#f59e0b');
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.font = '700 ' + Math.max(9, Math.round(r)) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), px, py);
    });
    // live dots: where each element assigned to THIS path is right now
    assignedElements(scene).forEach(function (it) {
      if (it.el.motionPathId !== path.id) return;
      var pos = pathPosFor(it.el, scene);
      if (!pos) return;
      var px = pos.x / 100 * w, py = pos.y / 100 * h;
      ctx.beginPath();
      ctx.arc(px, py, r + 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, r - 1, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8'; ctx.fill();
    });
    ctx.restore();
  }

  wrap('renderCanvas', function (orig, args) {
    var scene = curScene();
    var stashed = [];
    try { stashed = applyPathPositions(scene); } catch (e) {}
    var r;
    try { r = orig.apply(this, args); } finally {
      try { restorePositions(stashed); } catch (e) {}
    }
    try {
      var canvas = $('mmLiveCanvas');
      if (canvas) {
        var ctx = canvas.getContext('2d');
        drawPathOverlay(ctx, canvas.width, canvas.height, scene);
      }
    } catch (e) {}
    return r;
  });

  /* Leaving the scene / opening export: never leave the editor overlay
   * on, so it can never be baked into a recording. */
  wrap('selectScene', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var scene = curScene();
      if (!findPath(scene, G._editPathId)) { G._editPathId = null; G._editMode = false; }
    } catch (e) {}
    return r;
  });
  wrap('showExportModal', function (orig, args) {
    G._editMode = false; G._editPathId = null; G._dragPoint = null;
    return orig.apply(this, args);
  });

  /* ======================================================================
   * CANVAS EDITING — click adds a point, drag moves a point,
   * double-click deletes a point. Bound on the canvas container in the
   * CAPTURE phase so it runs before gaps4's drag-to-move handler on the
   * canvas itself; stopPropagation keeps the two from fighting.
   * ==================================================================== */
  function canvasRect() {
    var c = $('mmLiveCanvas');
    return c ? c.getBoundingClientRect() : null;
  }
  function pctFromEvent(ev) {
    var rect = canvasRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(100, (ev.clientX - rect.left) / rect.width * 100)),
      y: Math.max(0, Math.min(100, (ev.clientY - rect.top) / rect.height * 100))
    };
  }
  function nearestPoint(path, pct, tolPct) {
    var best = -1, bestD = 1e9;
    (path.points || []).forEach(function (p, i) {
      var d = Math.sqrt((p.x - pct.x) * (p.x - pct.x) + (p.y - pct.y) * (p.y - pct.y));
      if (d < bestD) { bestD = d; best = i; }
    });
    return (best >= 0 && bestD <= tolPct) ? best : -1;
  }
  function nearestAssignedElement(pct) {
    var scene = curScene();
    var best = null, bestD = 1e9;
    assignedElements(scene).forEach(function (it) {
      var x = it.el.xPct == null ? 50 : it.el.xPct;
      var y = it.el.yPct == null ? 50 : it.el.yPct;
      var d = Math.sqrt((x - pct.x) * (x - pct.x) + (y - pct.y) * (y - pct.y));
      var rad = Math.max(6, ((it.el.sizePct || 12) * 0.6));
      if (d < rad && d < bestD) { best = it; bestD = d; }
    });
    return best;
  }
  function editPath() {
    if (!G._editMode || !G._editPathId) return null;
    return findPath(curScene(), G._editPathId);
  }
  function bindCanvasEditing() {
    if (G._canvasBound) return;
    var container = $('mmCanvasContainer') || $('mmLiveCanvas');
    if (!container) return;
    G._canvasBound = true;
    container.addEventListener('pointerdown', function (ev) {
      try {
        var pct = pctFromEvent(ev);
        if (!pct) return;
        var path = editPath();
        if (path) {
          var pi = nearestPoint(path, pct, 4);
          if (pi >= 0) {
            G._dragPoint = { pathId: path.id, idx: pi };
            ev.stopPropagation(); ev.preventDefault();
            return;
          }
          path.points.push({ x: Math.round(pct.x), y: Math.round(pct.y) });
          refreshCanvas(); refreshInspector();
          ev.stopPropagation(); ev.preventDefault();
          return;
        }
        // Not editing: a path-following element must not be dragged
        // (its position comes from the path) — block gaps4's drag.
        if (nearestAssignedElement(pct)) {
          ev.stopPropagation(); ev.preventDefault();
          var now = Date.now();
          if (now - G._lastBlockToast > 3000) {
            G._lastBlockToast = now;
            setStatus('এই এলিমেন্টটি মোশন পাথে চলছে — টেনে সরাতে হলে আগে পাথ থেকে সরিয়ে নিন।');
          }
        }
      } catch (e) {}
    }, true);
    window.addEventListener('pointermove', function (ev) {
      if (!G._dragPoint) return;
      try {
        var pct = pctFromEvent(ev);
        if (!pct) return;
        var path = findPath(curScene(), G._dragPoint.pathId);
        if (path && path.points[G._dragPoint.idx]) {
          path.points[G._dragPoint.idx].x = Math.round(pct.x);
          path.points[G._dragPoint.idx].y = Math.round(pct.y);
          refreshCanvas();
        }
      } catch (e) {}
    });
    function endDrag() {
      if (G._dragPoint) { G._dragPoint = null; refreshInspector(); }
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    container.addEventListener('dblclick', function (ev) {
      try {
        var path = editPath();
        if (!path) return;
        var pct = pctFromEvent(ev);
        if (!pct) return;
        var pi = nearestPoint(path, pct, 4);
        if (pi >= 0 && path.points.length > 2) {
          path.points.splice(pi, 1);
          refreshCanvas(); refreshInspector();
          ev.stopPropagation(); ev.preventDefault();
        } else if (pi >= 0) {
          setStatus('পাথে কমপক্ষে ২টি পয়েন্ট থাকতে হবে।');
          ev.stopPropagation(); ev.preventDefault();
        }
      } catch (e) {}
    }, true);
  }

  /* ======================================================================
   * UI — "মোশন পাথ" panel in the inspector "icon" tab (props/extras
   * live there). Reuses the gaps4 panel classes (mc2g4-*).
   * ==================================================================== */
  function motionPathHtml() {
    var scene = curScene();
    var paths = ensurePaths(scene);
    var editing = editPath();
    var els = assignableElements(scene);
    var assigned = assignedElements(scene);
    var html = '<div class="mc2g4-box" id="mc2g7PathBox"><div class="mc2g4-title">🛤️ মোশন পাথ — Phase 7 (P1)</div>'
      + (G._status ? '<div class="mc2g4-note" id="mc2g7Status" style="color:#fbbf24">' + esc(G._status) + '</div>' : '')
      + '<div class="mc2g4-note">ক্যানভাসে পথ আঁকুন — প্রপস, এক্সট্রা, চরিত্র বা বাবল সেই পথে চলবে। দৃশ্য চালু করলে ও এক্সপোর্ট করা ভিডিওতেও চলন থাকবে। চরিত্র শুধু পথের X-অক্ষে চলে (চরিত্র মাটির লাইনে দাঁড়ায়)।</div>';
    if (!paths.length) {
      html += '<div class="mc2g4-note">এই দৃশ্যে এখনো কোনো পাথ নেই।</div>';
    }
    paths.forEach(function (p) {
      var isEditing = editing && editing.id === p.id;
      var users = assigned.filter(function (it) { return it.el.motionPathId === p.id; }).length;
      html += '<div style="border-bottom:1px solid #1e293b;padding:6px 0">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">'
        + '<span style="font-size:12px;color:#f8fafc;font-weight:700">' + esc(p.name) + ' <span style="color:#94a3b8;font-weight:400">• ' + p.points.length + ' পয়েন্ট' + (users ? ' • ' + users + 'টি এলিমেন্ট চলছে' : '') + '</span></span>'
        + '<span><button type="button" class="mc2g4-mini" data-g7="edit-path" data-g7-path="' + esc(p.id) + '">' + (isEditing ? '✓ সম্পাদনা চলছে — শেষ করুন' : '✏️ আঁকুন / সম্পাদনা') + '</button> '
        + '<button type="button" class="mc2g4-mini" data-g7="del-path" data-g7-path="' + esc(p.id) + '">🗑</button></span>'
        + '</div></div>';
    });
    html += '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g7="add-path" style="padding:6px 12px">＋ নতুন পাথ</button>'
      + '<button type="button" class="mm-opt-btn" data-g7="preview-path" style="padding:6px 12px">▶️ পাথ প্রিভিউ</button></div>';
    if (editing) {
      html += '<div class="mc2g4-note" style="color:#fbbf24">✏️ “' + esc(editing.name) + '” সম্পাদনা চলছে — ক্যানভাসে ক্লিক করলে পয়েন্ট যোগ হবে, পয়েন্ট টেনে সরানো যাবে, পয়েন্টে ডাবল-ক্লিক করলে মুছে যাবে।</div>';
    }
    // Assign form
    if (paths.length && els.length) {
      html += '<div style="margin-top:10px;border-top:1px solid #1e293b;padding-top:8px">'
        + '<div style="font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:6px">এলিমেন্টকে পাথে বসান</div>'
        + '<div class="mc2g4-row"><select class="mc2g4-input" id="mc2g7ElSel" style="flex:1;margin-top:0">'
        + els.map(function (it) { return '<option value="' + esc(it.key) + '">' + esc(it.label) + '</option>'; }).join('')
        + '</select>'
        + '<select class="mc2g4-input" id="mc2g7PathSel" style="flex:1;margin-top:0">'
        + paths.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('')
        + '</select></div>'
        + '<div class="mc2g4-row"><label style="font-size:11px;color:#94a3b8">শুরু <input type="range" id="mc2g7Start" min="0" max="100" value="0" style="accent-color:#eab308" /> <span id="mc2g7StartVal">০%</span></label>'
        + '<label style="font-size:11px;color:#94a3b8">শেষ <input type="range" id="mc2g7End" min="0" max="100" value="100" style="accent-color:#eab308" /> <span id="mc2g7EndVal">১০০%</span></label>'
        + '<label style="font-size:11px;color:#94a3b8">বার <select class="mc2g4-input" id="mc2g7Repeat" style="margin-top:0"><option value="1">১ বার</option><option value="2">২ বার</option><option value="3">৩ বার</option><option value="4">৪ বার</option></select></label></div>'
        + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g7="assign" style="padding:6px 12px">📍 পাথে বসান</button></div>'
        + '<div class="mc2g4-note">শুরু/শেষ = দৃশ্যের কতটুকু জুড়ে পথে চলবে (যেমন ০%→৫০% মানে দৃশ্যের প্রথম অর্ধেকে পুরো পথ)। বার = এক দৃশ্যে পথটি কতবার ঘুরবে।</div>'
        + '</div>';
    } else if (paths.length && !els.length) {
      html += '<div class="mc2g4-note">পাথে বসানোর মতো কোনো এলিমেন্ট নেই — আগে একটি প্রপস / এক্সট্রা / চরিত্র / বাবল যোগ করুন।</div>';
    }
    if (assigned.length) {
      html += '<div style="margin-top:8px">';
      assigned.forEach(function (it) {
        var p = findPath(scene, it.el.motionPathId);
        var st = Math.round(((typeof it.el.motionPathStart === 'number') ? it.el.motionPathStart : 0) * 100);
        var en = Math.round(((typeof it.el.motionPathEnd === 'number') ? it.el.motionPathEnd : 1) * 100);
        var rp = (typeof it.el.motionPathRepeat === 'number') ? it.el.motionPathRepeat : 1;
        html += '<div style="border-bottom:1px solid #1e293b;padding:5px 0;display:flex;justify-content:space-between;align-items:center;gap:6px">'
          + '<span style="font-size:11px;color:#cbd5e1">' + esc(it.label) + ' → <b style="color:#fbbf24">' + esc(p ? p.name : '?') + '</b> (' + st + '%→' + en + '%, ' + rp + ' বার)</span>'
          + '<button type="button" class="mc2g4-mini" data-g7="unassign" data-g7-el="' + esc(it.key) + '">✕ সরান</button></div>';
      });
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  wrap('renderInspectorBody', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'icon') html += motionPathHtml();
    } catch (e) {}
    return html;
  });

  /* ── delegated events on #tool2Card (survives inspector re-renders) ─── */
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-g7]') : null;
      if (!el) return;
      var act = el.getAttribute('data-g7');
      var scene = curScene();
      if (act === 'add-path') {
        var p = newPath(scene);
        G._editPathId = p.id; G._editMode = true;
        refreshInspector(); refreshCanvas();
        setStatus('“' + p.name + '” তৈরি হয়েছে — ক্যানভাসে ক্লিক করে আরও পয়েন্ট যোগ করুন।');
      } else if (act === 'edit-path') {
        var pid = el.getAttribute('data-g7-path');
        if (G._editMode && G._editPathId === pid) { G._editMode = false; G._editPathId = null; }
        else { G._editPathId = pid; G._editMode = true; }
        refreshInspector(); refreshCanvas();
      } else if (act === 'del-path') {
        deletePath(scene, el.getAttribute('data-g7-path'));
        refreshInspector(); refreshCanvas();
        setStatus('পাথ মোছা হয়েছে — তার ওপর চলা এলিমেন্টের সংযোগও মুছে গেছে।');
      } else if (act === 'preview-path') {
        if (!MC2.isPlaying) { try { MC2.togglePlay(); } catch (e) {} }
        setStatus('প্রিভিউ চলছে — থামাতে প্লে বোতাম চাপুন।');
      } else if (act === 'assign') {
        var elSel = $('mc2g7ElSel'), pathSel = $('mc2g7PathSel');
        var stEl = $('mc2g7Start'), enEl = $('mc2g7End'), rpEl = $('mc2g7Repeat');
        if (!elSel || !pathSel) return;
        var parts = String(elSel.value).split(':');
        var arr = scene[parts[0]];
        var item = arr && arr[parseInt(parts[1], 10)];
        var path = findPath(scene, pathSel.value);
        if (!item || !path) { setStatus('বসানো যায়নি — এলিমেন্ট বা পাথ পাওয়া যায়নি।'); return; }
        var st = stEl ? Math.max(0, Math.min(100, parseInt(stEl.value, 10) || 0)) / 100 : 0;
        var en = enEl ? Math.max(0, Math.min(100, parseInt(enEl.value, 10) || 0)) / 100 : 1;
        if (en < st) { var tmp = st; st = en; en = tmp; }
        item.motionPathId = path.id;
        item.motionPathStart = st;
        item.motionPathEnd = en;
        item.motionPathRepeat = rpEl ? Math.max(1, Math.min(4, parseInt(rpEl.value, 10) || 1)) : 1;
        refreshInspector(); refreshCanvas();
        setStatus('পাথে বসানো হয়েছে — দৃশ্য চালালে এলিমেন্টটি “' + path.name + '” ধরে চলবে।');
      } else if (act === 'unassign') {
        var kparts = String(el.getAttribute('data-g7-el') || '').split(':');
        var a2 = scene[kparts[0]];
        var it2 = a2 && a2[parseInt(kparts[1], 10)];
        if (it2) {
          delete it2.motionPathId; delete it2.motionPathStart;
          delete it2.motionPathEnd; delete it2.motionPathRepeat;
          refreshInspector(); refreshCanvas();
          setStatus('পাথ থেকে সরানো হয়েছে — এলিমেন্টটি আবার আগের জায়গায় স্থির থাকবে।');
        }
      }
    });
    card.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el || !el.id) return;
      if (el.id === 'mc2g7Start') { var sv = $('mc2g7StartVal'); if (sv) sv.textContent = (el.value || '0') + '%'; }
      if (el.id === 'mc2g7End') { var ev2 = $('mc2g7EndVal'); if (ev2) ev2.textContent = (el.value || '100') + '%'; }
    });
  }

  wrap('updateView', function (orig, args) {
    var r = orig.apply(this, args);
    try { bindCanvasEditing(); bindDelegated(); } catch (e) {}
    return r;
  });
  bindCanvasEditing();
  bindDelegated();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindCanvasEditing(); bindDelegated(); });
  } else {
    setTimeout(function () { bindCanvasEditing(); bindDelegated(); }, 500);
  }

  /* Test / debug API (read-only helpers + version marker). */
  window.MC2MotionPath = {
    version: 'gaps7-phase7-p1',
    pointAt: pointAt,
    sceneProgress: sceneProgress,
    pathPosFor: pathPosFor,
    ensurePaths: ensurePaths,
    assignableElements: assignableElements
  };
  G.pointAt = pointAt;
  G.sceneProgress = sceneProgress;
  G.pathPosFor = pathPosFor;
})();
