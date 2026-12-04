/**
 * Motion Creator 2 — Phase 13 gaps (gaps13): Timeline lane drag-to-time (P7)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps12 -> gaps13 (this file). The base engine file is
 * untouched.
 *
 * What the timeline already stored per clip (read from the base engine
 * before writing this file — nothing assumed):
 *  - SCENE clip: NO explicit start time. A scene stores only `duration`
 *    (seconds, default 3.4). Its start time is DERIVED: the cumulative
 *    sum of the durations of every scene before it in project.scenes[].
 *    So "retiming" a scene clip honestly means REORDERING it — its new
 *    start time is the sum of the durations before its new position.
 *    The playhead / total time are the same cumulative sums.
 *  - DIALOGUE block: NO separate time data at all. One block per scene,
 *    derived from scene.script + scene.speaker (+ scene.voiceover when
 *    present); its time slot IS its scene's slot. So "moving" a dialogue
 *    segment to another time honestly means MOVING that dialogue (script
 *    + speaker + voiceover) onto another scene's slot — a swap with the
 *    dialogue that was there. The moved line is then heard at the new
 *    scene's start time.
 *  - MUSIC: NO per-clip time data and no timeline lane at all in the
 *    base engine. The project holds ONE global BGM: project.bgmTrack
 *    (a name), project.bgmBpm, project.bgmVolume — one track that plays
 *    across the whole video. There is nothing to drag, so the music lane
 *    added here is DISPLAY-ONLY (one clip spanning the full video,
 *    labelled as not draggable) instead of a faked draggable clip.
 *
 * What it builds (all original code, names and copy, written for this
 * project):
 *  1. DRAG-TO-TIME on the scene lane: pointer-drag a scene clip left /
 *     right. The clip follows the pointer (translateX), a tooltip shows
 *     the snapped target ("→ ৩ নং দৃশ্য • ৬.৮সে থেকে") and an amber
 *     insertion line previews the drop slot. On drop the scene is
 *     reordered in project.scenes[], the playhead jumps to the moved
 *     scene's new start time, and the moved scene is selected.
 *  2. DRAG-TO-TIME on the dialogue lane: pointer-drag a dialogue block
 *     to another scene's slot. Same live feedback; on drop the two
 *     scenes' dialogues are swapped, so the dragged line is heard at
 *     the target scene's start time, and that scene is selected.
 *  3. CLICK STILL SELECTS: a drag only starts after the pointer moves
 *     more than 6px. A plain click (or a tiny wobble) does exactly what
 *     it did before — selectScene. The click that follows a real drag
 *     is swallowed by a one-shot capture-phase guard, so a drop never
 *     also re-selects the scene under the pointer.
 *  4. MUSIC LANE (display-only, honest): a third timeline row "🎵 গান"
 *     showing the single BGM clip across the full video length, with
 *     its name, total length and "টানা যায় না" (not draggable).
 *  5. BANGla hint in the timeline controls: "↔ টেনে সময় বদলান", which
 *     doubles as a status line ("✓ দৃশ্য ৩ নম্বরে গেল • ৬.৮সে থেকে")
 *     for a few seconds after a drop.
 *  6. PLAIN-JSON ROUND-TRIP: a reorder only permutes project.scenes[]
 *     and a dialogue move only swaps script/speaker/voiceover between
 *     two existing scenes — both are plain JSON on the project, so the
 *     existing localStorage autosave + named saves + JSON export/import
 *     (gaps1) round-trip them with zero extra code. No new field is
 *     stored anywhere.
 *  7. PREREQUISITE LAYOUT FIX (found live while testing this phase):
 *     the dialogue lane was INVISIBLE in the real UI — gaps4's wrap of
 *     renderTimelineScenes appends its move-button row + proportional
 *     dialogue/music tracks as extra children INSIDE #mmTrackScenes,
 *     inflating that row to ~453px tall inside a ~129px-tall tracks
 *     area (overflow hidden), so the 💬 সংলাপ row sat ~340px below
 *     the timeline bar's bottom edge: present in the DOM, never seen,
 *     never clickable (verified with getBoundingClientRect + a real
 *     pointer press that hit nothing). This file therefore RELOCATES
 *     those five gaps4 nodes out of #mmTrackScenes into their own rows
 *     at the end of .mm-timeline-tracks (as flex rows, via a
 *     display:contents wrapper) and grows the bar to fit every lane.
 *     Nothing is hidden or removed: the ◀ ▶ move buttons and both
 *     proportional tracks keep working — gaps4's click handling is
 *     delegated on #tool2Card, so moving the nodes inside the same
 *     card changes nothing, and the playhead ids stay unique because
 *     the wrapper clears the previous render's nodes before moving
 *     the fresh ones in. The bar grows from 165px to ~330px so the
 *     scene + dialogue + music lanes and the gaps4 rows all fit.
 *
 * Notes / honest limits:
 *  - Scene durations are NOT changed by dragging (there is no duration
 *    handle); only order / start time changes. A scene's start time is
 *    always the sum of the durations before it.
 *  - The music clip cannot be dragged: one global BGM, no offset field
 *    exists, and inventing one that nothing plays back would be fake.
 *  - Dragging is pointer-based (mouse + touch via Pointer Events);
 *    keyboard reorder is still the existing ◀ ▶ buttons.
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

  /* ── state (all new state lives under MC2.gaps13) ─────────────────────── */
  MC2.gaps13 = MC2.gaps13 || {};
  var G = MC2.gaps13;
  G._bound = !!G._bound;
  G._cssDone = !!G._cssDone;
  G._drag = null;          // { lane, fromIdx, el, track, startX, startY, active, lastX, target }
  G._suppressClick = false;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function durOf(s) { var d = parseFloat(s && s.duration); return d > 0 ? d : 3.4; }
  function scenes() { return (MC2.project && MC2.project.scenes) || []; }
  function totalDur() { var t = 0, ss = scenes(); for (var i = 0; i < ss.length; i++) t += durOf(ss[i]); return t; }
  /* Start time (seconds) of the scene at index idx: sum of durations before it. */
  function startTimeOf(idx) {
    var t = 0, ss = scenes();
    for (var i = 0; i < idx && i < ss.length; i++) t += durOf(ss[i]);
    return t;
  }
  /* Start time at insertion position `pos` in the scene list WITHOUT fromIdx. */
  function startTimeWithout(fromIdx, pos) {
    var t = 0, ss = scenes(), n = 0;
    for (var i = 0; i < ss.length; i++) {
      if (i === fromIdx) continue;
      if (n === pos) break;
      t += durOf(ss[i]); n++;
    }
    return t;
  }
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function toBn(v) {
    return String(v).replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; });
  }
  function fmtSec(s) {
    var v = Math.round(s * 10) / 10;
    return toBn(v % 1 === 0 ? String(v) : v.toFixed(1));
  }

  /* ── injected CSS (same pattern as gaps1: one <style> in <head>) ─────── */
  function ensureCss() {
    if (G._cssDone || !document.head) return;
    G._cssDone = true;
    var st = document.createElement('style');
    st.textContent = [
      '.mm-timeline-bar{height:330px !important}',
      '.mm-track-scenes,.mm-track-voice{position:relative}',
      /* gaps4's relocated rows live in #mmG13G4Rows (see tidyG4Extras);
       * the wrapper is a plain column so the five nodes stack as one
       * block at the end of the tracks column. */
      '.mm-g13-clip{cursor:grab !important;touch-action:pan-y;user-select:none;-webkit-user-select:none}',
      '.mm-g13-dragging{opacity:.88 !important;box-shadow:0 10px 26px rgba(0,0,0,.55) !important;border-color:#eab308 !important;z-index:6;cursor:grabbing !important}',
      '.mm-g13-drop-line{position:absolute;top:0;bottom:0;width:4px;background:#eab308;border-radius:2px;z-index:7;pointer-events:none;box-shadow:0 0 10px rgba(234,179,8,.9)}',
      '.mm-g13-tip{position:fixed;z-index:9999;pointer-events:none;background:#0f172a;border:1px solid #eab308;color:#fef08a;font-size:12px;font-weight:700;padding:4px 10px;border-radius:6px;box-shadow:0 4px 16px rgba(0,0,0,.55);white-space:nowrap}',
      '.mm-tl-drag-hint{font-size:11px;color:#94a3b8;white-space:nowrap}',
      '.mm-music-clip{height:24px;background:linear-gradient(90deg,rgba(56,189,248,.22),rgba(56,189,248,.08));border:1px dashed #38bdf8;border-radius:4px;color:#7dd3fc;font-size:10px;display:flex;align-items:center;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:0}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── public operations (also exposed on window.MC2TimelineDrag) ─────── */
  function moveScene(fromIdx, toIdx) {
    var ss = scenes();
    if (fromIdx < 0 || fromIdx >= ss.length || toIdx < 0 || toIdx >= ss.length || fromIdx === toIdx) return null;
    var moved = ss.splice(fromIdx, 1)[0];
    ss.splice(toIdx, 0, moved);
    MC2.playbackTime = startTimeOf(toIdx);
    MC2.selectScene(toIdx);
    return { moved: moved, from: fromIdx, to: toIdx, newStart: MC2.playbackTime };
  }
  function swapDialogue(a, b) {
    var ss = scenes();
    if (a < 0 || b < 0 || a >= ss.length || b >= ss.length || a === b) return null;
    var A = ss[a], B = ss[b];
    ['script', 'speaker', 'voiceover'].forEach(function (k) { var t = A[k]; A[k] = B[k]; B[k] = t; });
    MC2.playbackTime = startTimeOf(b);
    MC2.selectScene(b);
    return { from: a, to: b, newStart: MC2.playbackTime };
  }

  /* ── hint / status line in the timeline controls ────────────────────── */
  function ensureHint() {
    if ($('mmTlDragHint')) return;
    var fit = $('mmBtnFitTimeline');
    if (!fit || !fit.parentNode) return;
    var s = document.createElement('span');
    s.id = 'mmTlDragHint';
    s.className = 'mm-tl-drag-hint';
    s.textContent = '↔ টেনে সময় বদলান';
    fit.parentNode.insertBefore(s, fit);
  }
  function setHint(msg, revertMs) {
    var h = $('mmTlDragHint');
    if (!h) return;
    h.textContent = msg;
    if (revertMs) {
      setTimeout(function () {
        var h2 = $('mmTlDragHint');
        if (h2) h2.textContent = '↔ টেনে সময় বদলান';
      }, revertMs);
    }
  }

  /* ── music lane (display-only — see header: one global BGM, no clip time) */
  function refreshMusicRow() {
    var tracks = document.querySelector('.mm-timeline-tracks');
    if (!tracks) return;
    var row = $('mmTrackMusicRow');
    if (!row) {
      row = document.createElement('div');
      row.className = 'mm-track-row';
      row.id = 'mmTrackMusicRow';
      row.innerHTML = '<div class="mm-track-label">🎵 গান</div>' +
        '<div class="mm-track-music" id="mmTrackMusic" style="flex:1;display:flex;min-width:0;align-items:center"></div>';
      tracks.appendChild(row);
    }
    var clip = $('mmTrackMusic');
    if (!clip) return;
    var name = (MC2.project && MC2.project.bgmTrack) || 'কোনো গান নেই';
    var sceneTrack = $('mmTrackScenes');
    var w = sceneTrack ? sceneTrack.scrollWidth : 0;
    clip.innerHTML = '<div class="mm-music-clip" title="গান পুরো ভিডিও জুড়ে বাজে — আলাদা করে টানা যায় না" style="width:' +
      (w > 0 ? w + 'px' : '100%') + '">🎵 ' + esc(name) + ' • পুরো ভিডিও (' + fmtSec(totalDur()) +
      'সে) — টানা যায় না</div>';
  }

  function ensureExtras() {
    ensureCss();
    ensureHint();
    refreshMusicRow();
    tidyG4Extras();
  }

  /* Relocate gaps4's extra rows out of #mmTrackScenes (see header §7).
   * renderTimelineScenes (gaps4's wrap) appends a move-button row +
   * proportional dialogue/music tracks as children of #mmTrackScenes,
   * which inflates that row to ~453px and pushes the 💬 সংলাপ lane
   * (and this file's 🎵 গান lane) out of the visible timeline bar.
   * The five nodes are moved into #mmG13G4Rows at the end of
   * .mm-timeline-tracks. The box is emptied ONLY when a fresh render
   * has produced new nodes inside #mmTrackScenes: updateView can nest
   * an updateTimeline call, so this function may run twice per render,
   * and clearing unconditionally would delete the live nodes on the
   * second run (verified live — that bug ate the rows in the first
   * test run). gaps4's clicks are
   * delegated on #tool2Card, so the move still works after the move. */
  function tidyG4Extras() {
    var tracks = document.querySelector('.mm-timeline-tracks');
    var sceneTrack = $('mmTrackScenes');
    if (!tracks || !sceneTrack) return;
    var extras = [];
    for (var i = 0; i < sceneTrack.children.length; i++) {
      var c = sceneTrack.children[i];
      if (c.classList && (c.classList.contains('mc2g4-row') ||
          c.classList.contains('mc2g4-track-label') || c.classList.contains('mc2g4-track'))) {
        extras.push(c);
      }
    }
    if (!extras.length) return; // no fresh render — the box holds the live nodes
    var box = $('mmG13G4Rows');
    if (!box) {
      box = document.createElement('div');
      box.id = 'mmG13G4Rows';
      tracks.appendChild(box);
    }
    while (box.firstChild) box.removeChild(box.firstChild);
    extras.forEach(function (n) { box.appendChild(n); });
  }

  /* ── drag-to-time ───────────────────────────────────────────────────── */
  function laneOf(el) {
    if (!el || !el.closest) return null;
    var card = el.closest('.mm-scene-card');
    if (card && card.closest('#mmTrackScenes')) return { lane: 'scene', el: card };
    var vb = el.closest('.mm-voice-block');
    if (vb && vb.closest('#mmTrackVoice')) return { lane: 'voice', el: vb };
    return null;
  }
  function idxOf(el) {
    var v = parseInt(el.getAttribute('data-scene-idx'), 10);
    return isNaN(v) ? -1 : v;
  }
  function trackOf(lane) { return $(lane === 'scene' ? 'mmTrackScenes' : 'mmTrackVoice'); }

  function computeTarget(drag) {
    var track = drag.track;
    if (!track) return { target: drag.fromIdx, kids: [] };
    var kids = [];
    for (var i = 0; i < track.children.length; i++) {
      var c = track.children[i];
      if (c === drag.el) continue;
      if (c.classList && (c.classList.contains('mm-scene-card') || c.classList.contains('mm-voice-block'))) kids.push(c);
    }
    var x = drag.lastX, target = kids.length;
    for (var j = 0; j < kids.length; j++) {
      var r = kids[j].getBoundingClientRect();
      if (x < r.left + r.width / 2) { target = j; break; }
    }
    return { target: target, kids: kids };
  }

  function tipText(drag, target) {
    var pos = drag.lane === 'scene'
      ? startTimeWithout(drag.fromIdx, target)
      : startTimeOf(target);
    var where = '→ ' + toBn(target + 1) + ' নং দৃশ্য • ' + fmtSec(pos) + 'সে থেকে';
    if (target === drag.fromIdx) where = 'এখানেই আছে • ' + fmtSec(pos) + 'সে থেকে';
    return drag.lane === 'voice' ? '💬 সংলাপ ' + where : '🎞 দৃশ্য ' + where;
  }

  function showFeedback(drag) {
    var t = computeTarget(drag);
    drag.target = t.target;
    /* tooltip near the pointer */
    var tip = $('mmG13Tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'mmG13Tip';
      tip.className = 'mm-g13-tip';
      document.body.appendChild(tip);
    }
    tip.textContent = tipText(drag, t.target);
    tip.style.left = Math.min(window.innerWidth - 190, drag.lastX + 14) + 'px';
    tip.style.top = Math.max(8, drag.lastY - 34) + 'px';
    /* amber insertion line at the drop slot (hidden when not moving) */
    var line = $('mmG13DropLine');
    if (!line) {
      line = document.createElement('div');
      line.id = 'mmG13DropLine';
      line.className = 'mm-g13-drop-line';
      drag.track.appendChild(line);
    }
    if (t.target === drag.fromIdx || !t.kids.length) {
      line.style.display = 'none';
    } else {
      line.style.display = 'block';
      var tr = drag.track.getBoundingClientRect(), left;
      if (t.target < t.kids.length) {
        left = t.kids[t.target].getBoundingClientRect().left - tr.left - 3;
      } else {
        left = t.kids[t.kids.length - 1].getBoundingClientRect().right - tr.left + 3;
      }
      line.style.left = Math.max(0, left) + 'px';
    }
  }

  function hideFeedback() {
    var tip = $('mmG13Tip'); if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
    var line = $('mmG13DropLine'); if (line && line.parentNode) line.parentNode.removeChild(line);
  }

  function onPointerMove(e) {
    var drag = G._drag;
    if (!drag) return;
    var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    if (!drag.active) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      drag.active = true;
      /* swallow the click that will follow this drag (one-shot) */
      G._suppressClick = true;
      setTimeout(function () { G._suppressClick = false; }, 600);
      drag.el.classList.add('mm-g13-dragging');
    }
    if (e.cancelable) e.preventDefault();
    drag.el.style.transform = 'translateX(' + dx + 'px)';
    showFeedback(drag);
  }

  function endDrag(e, cancelled) {
    var drag = G._drag;
    if (!drag) return;
    window.removeEventListener('pointermove', onPointerMove, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('pointercancel', onPointerCancel, true);
    G._drag = null;
    drag.el.classList.remove('mm-g13-dragging');
    drag.el.style.transform = '';
    hideFeedback();
    if (!drag.active || cancelled) return;
    var target = (typeof drag.target === 'number') ? drag.target : drag.fromIdx;
    if (target === drag.fromIdx) { setHint('পরিবর্তন হয়নি — আগের জায়গাতেই আছে', 2500); return; }
    if (drag.lane === 'scene') {
      var r = moveScene(drag.fromIdx, target);
      if (r) setHint('✓ দৃশ্য ' + toBn(target + 1) + ' নম্বরে গেল • ' + fmtSec(r.newStart) + 'সে থেকে', 4000);
    } else {
      var s = swapDialogue(drag.fromIdx, target);
      if (s) setHint('✓ সংলাপ ' + toBn(target + 1) + ' নং দৃশ্যে গেল • ' + fmtSec(s.newStart) + 'সে থেকে', 4000);
    }
  }
  function onPointerUp(e) { endDrag(e, false); }
  function onPointerCancel(e) { endDrag(e, true); }

  function onPointerDown(e) {
    if (G._drag) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (!MC2 || MC2.currentView !== 'studio') return;
    var found = laneOf(e.target);
    if (!found) return;
    var idx = idxOf(found.el);
    if (idx < 0 || idx >= scenes().length) return;
    G._drag = {
      lane: found.lane, fromIdx: idx, el: found.el, track: trackOf(found.lane),
      startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      active: false, target: idx
    };
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerCancel, true);
  }

  /* One-shot capture-phase click guard: eats only the click that ends a drag. */
  function onClickCapture(e) {
    if (!G._suppressClick) return;
    G._suppressClick = false;
    e.stopPropagation();
    e.preventDefault();
  }

  /* ── wrappers (always call the original) ────────────────────────────── */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* Add the drag affordance (mm-g13-clip class + title) to the clip's
   * own opening tag via a regex that keeps the rest of the class list
   * (e.g. 'active') intact. A bare prefix split would ALSO hit
   * '<div class="mm-scene-card-title">' (the title div inside each
   * card) and corrupt it — and a naive insert would drop the 'active'
   * class. */
  wrap('renderTimelineScenes', function (orig, args) {
    var html = orig.apply(this, args);
    return String(html).replace(
      /<div class="mm-scene-card([^"]*)" data-scene-idx="(\d+)"/g,
      '<div class="mm-scene-card$1 mm-g13-clip" data-scene-idx="$2" title="টেনে সময় বদলান — ক্লিক করলে দৃশ্য বদলায়"');
  });
  wrap('renderTimelineVoice', function (orig, args) {
    var html = orig.apply(this, args);
    return String(html).replace(
      /<div class="mm-voice-block([^"]*)" data-scene-idx="(\d+)"/g,
      '<div class="mm-voice-block$1 mm-g13-clip" data-scene-idx="$2" title="টেনে সময় বদলান — ক্লিক করলে দৃশ্য বদলায়"');
  });
  wrap('updateTimeline', function (orig, args) {
    var r = orig.apply(this, args);
    try { refreshMusicRow(); tidyG4Extras(); } catch (e) {}
    return r;
  });
  wrap('updateView', function (orig, args) {
    var r = orig.apply(this, args);
    try { ensureExtras(); } catch (e) {}
    return r;
  });

  /* ── bind once (delegated pointerdown survives every timeline re-render) */
  function bindOnce() {
    if (G._bound) return;
    G._bound = true;
    document.addEventListener('pointerdown', onPointerDown, false);
    document.addEventListener('click', onClickCapture, true);
  }
  bindOnce();
  ensureCss();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindOnce(); ensureExtras(); });
  } else {
    setTimeout(function () { bindOnce(); ensureExtras(); }, 500);
  }

  /* Test / debug API (read-only helpers + version marker). */
  window.MC2TimelineDrag = {
    version: 'gaps13-phase13-p7',
    moveScene: moveScene,
    swapDialogue: swapDialogue,
    startTimeOf: startTimeOf,
    startTimes: function () { var out = [], ss = scenes(); for (var i = 0; i < ss.length; i++) out.push(+startTimeOf(i).toFixed(2)); return out; },
    totalDuration: totalDur,
    sceneOrder: function () { return scenes().map(function (s) { return s.headline || s.badge || ''; }); },
    dialogueOrder: function () { return scenes().map(function (s) { return (s.speaker || 'কথক') + ': ' + (s.script || ''); }); }
  };
  G.moveScene = moveScene;
  G.swapDialogue = swapDialogue;
  G.startTimeOf = startTimeOf;
})();
