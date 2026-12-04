/**
 * Motion Creator 2 — Phase 15 gaps (gaps15): Keyframe Animation (P9)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps14 -> gaps15 (this file). The base engine file is
 * untouched.
 *
 * What it builds (all original code, written for this project):
 *  1. KEYFRAMES per scene: scene.keyframes = [{ id, target, t, x, y,
 *     scale, rotation, opacity, easing }] with target "arr:idx"
 *     (props / extras / characters / bubbles — the same key format
 *     gaps7's assignableElements() uses). t is seconds into the scene.
 *     Only the fields that apply to that element type are stored:
 *       props / extras : x, y, scale, rotation, opacity
 *       characters     : x, scale, rotation, opacity (no y — a character
 *                        stands on the fixed ground line, gaps4/gaps8)
 *       bubbles        : x, y, rotation, opacity (no scale — bubbles
 *                        have no sizePct, gaps4 draws them at fixed size)
 *     Plain JSON on the scene, so the existing localStorage autosave +
 *     named saves + JSON export/import (gaps1) round-trip keyframes
 *     with zero extra code.
 *  2. INSPECTOR panel in the "timing" tab (⏱️ সময় ও নড়াচড়া — the
 *     natural home for time-based animation), in gaps7/gaps8 panel
 *     style (mc2g4-box): an element selector, a "＋ কীফ্রেম যোগ করুন
 *     (এই সময়ে)" button that captures the element's CURRENT values
 *     (on-screen at the playhead — i.e. the interpolated value when
 *     keyframes already exist, else the stored base value) at the
 *     current playhead time, and a keyframe list for the selected
 *     element showing time + values with a per-keyframe easing select
 *     (linear / ease-in / ease-out / ease-in-out) and a delete button.
 *     The values for the new keyframe are shown as small editable
 *     number inputs prefilled with the captured current values: a
 *     keyframed element is held on its keyframed position by the
 *     render, so it cannot be canvas-dragged to a new spot — typing
 *     the new value here is how the next keyframe gets a different
 *     position / size / rotation / opacity.
 *     Clicking a keyframe's time seeks the playhead to that keyframe.
 *  3. TIMELINE KEYFRAME LANE under the P7 timeline tracks (same
 *     .mm-track-row pattern gaps13 uses for the music lane): one ◆
 *     marker per keyframe at its time position, coloured per element
 *     type, grouped by element via the marker title. Clicking a marker
 *     selects that keyframe in the inspector (switches to the timing
 *     tab + that scene) and seeks the playhead to it.
 *  4. INTERPOLATION in the renderCanvas wrapper (gaps7 stash / apply /
 *     restore pattern): at the scene elapsed time (MC2.playbackTime,
 *     same clock gaps7/gaps8 use) the surrounding keyframes of each
 *     target are found and x / y / scale / rotation / opacity are
 *     linearly interpolated with the easing of the segment's STARTING
 *     keyframe. Original values are stashed, interpolated values are
 *     applied, orig() runs, values are restored. Before the first
 *     keyframe the first value holds; after the last the last holds.
 *  5. EXPORT-SAFE by construction: the MP4/WebM export records this
 *     same canvas through the same renderCanvas, so keyframes animate
 *     in the exported video, not just the preview. This file loads
 *     LAST, so its wrapper is outermost: gaps8 draws its animated
 *     characters INSIDE orig() — after this file applied the
 *     interpolated values and before it restores them — so characters
 *     get their keyframed x / scale / rotation / opacity too.
 *  6. RENDERER EXTENSIONS (minimal, backward-compatible, in gaps4.js /
 *     gaps8.js — those files only READ the new fields when present):
 *     gaps4 drawEmojiItem reads item.scale (multiplier on sizePct),
 *     item.rotation and item.opacity; gaps4 drawBubble reads
 *     b.rotation and b.opacity; gaps8 drawAnimatedCharacter reads
 *     ch.rotation / ch.scale / ch.opacity. Elements without keyframes
 *     have none of these fields, so old projects render identically.
 *
 * Honest scope (also stated in the panel's help text, in Bangla):
 * বাস্তবসম্মত কীফ্রেম সিস্টেম — বেজিয়ে গ্রাফ এডিটর, এক্সপ্রেশন,
 * নেস্টেড কম্পোজিশন ও ট্র্যাক ম্যাট এখনো নেই।
 *
 * Notes / honest limits:
 *  - An element that follows a Motion Path (Phase 7) keeps the path's
 *    x/y: the path is applied after the keyframes inside the render
 *    chain, so it wins for position; keyframed rotation / opacity /
 *    scale still apply to it.
 *  - A keyframed element cannot be canvas-dragged to a new home: the
 *    next render puts it back on its keyframed position. Delete its
 *    keyframes first to drag it again.
 *  - Characters never move in Y (fixed ground line) and bubbles never
 *    scale — that is how gaps4 draws them, so no keyframe field for
 *    those exists.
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

  /* ── state (all new state lives under MC2.gaps15) ─────────────────────── */
  MC2.gaps15 = MC2.gaps15 || {};
  var G = MC2.gaps15;
  G._bound = !!G._bound;
  G._cssDone = !!G._cssDone;
  G._kfSeq = G._kfSeq || 0;
  G._selTarget = G._selTarget || null;
  G._selKfId = G._selKfId || null;
  G._status = G._status || '';

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function curScene() {
    return (MC2.project && MC2.project.scenes && MC2.project.scenes[MC2.activeSceneIndex]) || (MC2.project && MC2.project.scenes && MC2.project.scenes[0]) || {};
  }
  function scenes() { return (MC2.project && MC2.project.scenes) || []; }
  function durOf(s) { var d = parseFloat(s && s.duration); return d > 0 ? d : 3.4; }
  function sceneOffset(idx) {
    var acc = 0, ss = scenes();
    for (var i = 0; i < idx && i < ss.length; i++) acc += durOf(ss[i]);
    return acc;
  }
  function totalDur() { var t = 0, ss = scenes(); for (var i = 0; i < ss.length; i++) t += durOf(ss[i]); return t; }
  /* Scene elapsed time (seconds, clamped 0..dur) — same clock gaps8 uses. */
  function sceneElapsed() {
    var scene = curScene();
    var dur = durOf(scene);
    var idx = MC2.activeSceneIndex || 0;
    var t = (MC2.playbackTime || 0) - sceneOffset(idx);
    if (t < 0) t = 0;
    if (t > dur) t = dur;
    return t;
  }
  function refreshInspector() {
    try { if (typeof MC2.updateInspector === 'function') MC2.updateInspector(); } catch (e) {}
  }
  function refreshCanvas() { try { MC2.renderCanvas(); } catch (e) {} }
  function refreshTimeline() { try { if (typeof MC2.updateTimeline === 'function') MC2.updateTimeline(); } catch (e) {} }
  function setStatus(msg) { G._status = msg || ''; refreshInspector(); }

  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function toBn(v) {
    return String(v).replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; });
  }
  function fmtSec(s) {
    var v = Math.round(s * 10) / 10;
    return toBn(v % 1 === 0 ? String(v) : v.toFixed(1));
  }
  function fmtNum(v, dec) {
    var n = Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec);
    return toBn(dec === 0 ? String(n) : n.toFixed(dec));
  }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ── injected CSS (same pattern as gaps1/gaps13: one <style> in <head>) ── */
  function ensureCss() {
    if (G._cssDone || !document.head) return;
    G._cssDone = true;
    var st = document.createElement('style');
    st.textContent = [
      '.mm-timeline-bar{height:362px !important}',
      '.mm-g15-marker{position:absolute;top:50%;transform:translate(-50%,-50%);font-size:15px;line-height:1;cursor:pointer;user-select:none;-webkit-user-select:none}',
      '.mm-g15-marker:hover{font-size:19px}',
      '.mm-g15-marker-sel{font-size:19px;text-shadow:0 0 8px #fff,0 0 4px #fff}',
      '.mm-g15-kfrow{display:flex;justify-content:space-between;align-items:center;gap:6px;border-bottom:1px solid #1e293b;padding:5px 0}',
      '.mm-g15-kfrow-sel{background:rgba(234,179,8,.12);border-radius:4px;padding-left:4px;padding-right:4px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ======================================================================
   * DATA — keyframes live on the scene: scene.keyframes = [{ id, target,
   * t, x, y, scale, rotation, opacity, easing }]. Plain JSON, so project
   * save/load round-trips them with zero extra code.
   * ==================================================================== */
  /* Which fields apply to each element type (characters: no y — fixed
   * ground line; bubbles: no scale — no sizePct). */
  var APPLIES = {
    props: ['x', 'y', 'scale', 'rotation', 'opacity'],
    extras: ['x', 'y', 'scale', 'rotation', 'opacity'],
    characters: ['x', 'scale', 'rotation', 'opacity'],
    bubbles: ['x', 'y', 'rotation', 'opacity']
  };
  var EASINGS = {
    'linear': 'লিনিয়ার',
    'ease-in': 'ধীরে শুরু',
    'ease-out': 'ধীরে শেষ',
    'ease-in-out': 'ধীরে শুরু-শেষ'
  };
  var TYPE_LABELS = { props: 'প্রপস', extras: 'এক্সট্রা', characters: 'চরিত্র', bubbles: 'বাবল' };
  var TYPE_COLORS = { props: '#f59e0b', extras: '#38bdf8', characters: '#22c55e', bubbles: '#f472b6' };

  function ensureKeyframes(scene) {
    if (!scene || typeof scene !== 'object') return [];
    if (!Array.isArray(scene.keyframes)) scene.keyframes = [];
    return scene.keyframes;
  }
  function keyframesOf(scene, targetKey) {
    var out = [];
    ensureKeyframes(scene).forEach(function (k) {
      if (k && k.target === targetKey && typeof k.t === 'number') out.push(k);
    });
    out.sort(function (a, b) { return a.t - b.t; });
    return out;
  }
  function findKeyframe(scene, id) {
    var kfs = ensureKeyframes(scene);
    for (var i = 0; i < kfs.length; i++) if (kfs[i] && kfs[i].id === id) return kfs[i];
    return null;
  }

  /* Assignable elements of a scene (props / extras / characters /
   * bubbles). Key format "arr:idx" — same as gaps7. Reuses gaps7's
   * public list when present, else the same logic locally. */
  function assignableElements(scene) {
    try {
      if (window.MC2MotionPath && typeof window.MC2MotionPath.assignableElements === 'function') {
        return window.MC2MotionPath.assignableElements(scene) || [];
      }
    } catch (e) {}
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
  function labelFor(scene, targetKey) {
    var els = assignableElements(scene || curScene());
    for (var i = 0; i < els.length; i++) if (els[i].key === targetKey) return els[i].label;
    return targetKey || '';
  }
  function elementFor(scene, targetKey) {
    var parts = String(targetKey || '').split(':');
    var arr = scene ? scene[parts[0]] : null;
    return (arr && arr[parseInt(parts[1], 10)]) || null;
  }

  /* ======================================================================
   * MATH — pure functions (also exposed for testing).
   * easeFn(name, u): easing of the segment's STARTING keyframe.
   * valueAt(scene, targetKey, e, el): interpolated {x,y,scale,rotation,
   * opacity} at scene elapsed time e, or null when the target has no
   * keyframes. Holds the first value before the first keyframe and
   * the last value after the last one. Missing fields fall back to
   * the element's base value, so old/partial keyframes stay valid.
   * ==================================================================== */
  function easeFn(name, u) {
    u = Math.max(0, Math.min(1, +u || 0));
    if (name === 'ease-in') return u * u;
    if (name === 'ease-out') return 1 - (1 - u) * (1 - u);
    if (name === 'ease-in-out') return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    return u; // 'linear' and anything unknown
  }
  function baseValue(el, f) {
    if (!el) return f === 'opacity' || f === 'scale' ? 1 : 0;
    if (f === 'x') return (el.xPct == null ? 50 : el.xPct);
    if (f === 'y') return (el.yPct == null ? 50 : el.yPct);
    if (f === 'scale') return (typeof el.scale === 'number' && el.scale > 0) ? el.scale : 1;
    if (f === 'rotation') return (typeof el.rotation === 'number') ? el.rotation : 0;
    if (f === 'opacity') return (typeof el.opacity === 'number') ? el.opacity : 1;
    return 0;
  }
  function valueAt(scene, targetKey, e, el) {
    var kfs = keyframesOf(scene, targetKey);
    if (!kfs.length) return null;
    var arr = String(targetKey || '').split(':')[0];
    var fields = APPLIES[arr] || APPLIES.props;
    function snap(kf) {
      var v = {};
      fields.forEach(function (f) {
        v[f] = (kf && typeof kf[f] === 'number') ? kf[f] : baseValue(el, f);
      });
      return v;
    }
    if (e <= kfs[0].t) return snap(kfs[0]);
    var last = kfs[kfs.length - 1];
    if (e >= last.t) return snap(last);
    for (var i = 0; i < kfs.length - 1; i++) {
      var a = kfs[i], b = kfs[i + 1];
      if (e >= a.t && e <= b.t) {
        var span = b.t - a.t;
        var u = easeFn(a.easing || 'linear', span > 0 ? (e - a.t) / span : 0);
        var va = snap(a), vb = snap(b), out = {};
        fields.forEach(function (f) { out[f] = va[f] + (vb[f] - va[f]) * u; });
        return out;
      }
    }
    return snap(last);
  }

  /* Capture the element's CURRENT on-screen values at time t: the
   * interpolated value when keyframes exist, else the base value. */
  function captureCurrent(scene, targetKey, t, el) {
    var v = valueAt(scene, targetKey, t, el);
    var out = {};
    var arr = String(targetKey || '').split(':')[0];
    var fields = APPLIES[arr] || APPLIES.props;
    fields.forEach(function (f) {
      var val = (v && typeof v[f] === 'number') ? v[f] : baseValue(el, f);
      if (f === 'x' || f === 'y' || f === 'rotation') val = Math.round(val * 10) / 10;
      else val = Math.round(val * 100) / 100;
      out[f] = val;
    });
    return out;
  }
  function addKeyframe(scene, targetKey, valsOverride) {
    var el = elementFor(scene, targetKey);
    if (!el) return null;
    var t = Math.round(sceneElapsed() * 100) / 100;
    var dur = durOf(scene);
    if (t < 0) t = 0;
    if (t > dur) t = dur;
    var vals = valsOverride || captureCurrent(scene, targetKey, t, el);
    var kfs = ensureKeyframes(scene);
    var existing = null;
    kfs.forEach(function (k) {
      if (k && k.target === targetKey && Math.abs(k.t - t) < 0.05) existing = k;
    });
    var arr = String(targetKey || '').split(':')[0];
    var fields = APPLIES[arr] || APPLIES.props;
    if (existing) {
      fields.forEach(function (f) { existing[f] = vals[f]; });
      return { kf: existing, replaced: true };
    }
    G._kfSeq += 1;
    var kf = {
      id: 'kf15_' + Date.now().toString(36) + '_' + G._kfSeq,
      target: targetKey,
      t: t,
      easing: 'linear'
    };
    fields.forEach(function (f) { kf[f] = vals[f]; });
    kfs.push(kf);
    return { kf: kf, replaced: false };
  }
  function deleteKeyframe(scene, id) {
    var kfs = ensureKeyframes(scene);
    for (var i = kfs.length - 1; i >= 0; i--) {
      if (kfs[i] && kfs[i].id === id) { kfs.splice(i, 1); return true; }
    }
    return false;
  }

  /* ======================================================================
   * RENDER — the export-safe core (gaps7 pattern). Temporarily override
   * each keyframed element's fields with the interpolated values, run
   * the original render (base + gaps1-14 overlays, including gaps8's
   * animated characters, which are drawn INSIDE orig()), then restore.
   * The MP4/WebM export records this same canvas via the same render
   * loop, so the keyframe motion is in the exported video too.
   * ==================================================================== */
  function applyKeyframes(scene, e) {
    var stashed = [];
    ['props', 'extras', 'characters', 'bubbles'].forEach(function (arr) {
      (scene[arr] || []).forEach(function (el, i) {
        var v = valueAt(scene, arr + ':' + i, e, el);
        if (!v) return;
        stashed.push({ el: el, xPct: el.xPct, yPct: el.yPct, rotation: el.rotation, opacity: el.opacity, scale: el.scale });
        if (typeof v.x === 'number') el.xPct = Math.round(v.x * 10) / 10;
        if (typeof v.y === 'number') el.yPct = Math.round(v.y * 10) / 10;
        if (typeof v.rotation === 'number') el.rotation = v.rotation;
        if (typeof v.opacity === 'number') el.opacity = v.opacity;
        if (typeof v.scale === 'number') el.scale = v.scale;
      });
    });
    return stashed;
  }
  function restoreKeyframes(stashed) {
    stashed.forEach(function (s) {
      s.el.xPct = s.xPct; s.el.yPct = s.yPct;
      if (s.rotation === undefined) delete s.el.rotation; else s.el.rotation = s.rotation;
      if (s.opacity === undefined) delete s.el.opacity; else s.el.opacity = s.opacity;
      if (s.scale === undefined) delete s.el.scale; else s.el.scale = s.scale;
    });
  }

  wrap('renderCanvas', function (orig, args) {
    var scene = curScene();
    var stashed = [];
    try { stashed = applyKeyframes(scene, sceneElapsed()); } catch (e) {}
    var r;
    try { r = orig.apply(this, args); } finally {
      try { restoreKeyframes(stashed); } catch (e) {}
    }
    return r;
  });

  /* ======================================================================
   * TIMELINE KEYFRAME LANE — one ◆ marker per keyframe under the P7
   * timeline tracks (same .mm-track-row pattern gaps13 uses for the
   * music lane). Marker position = (scene start + kf.t) / total time.
   * ==================================================================== */
  function refreshKfLane() {
    var tracks = document.querySelector('.mm-timeline-tracks');
    if (!tracks) return;
    var row = $('mmTrackKfRow');
    if (!row) {
      row = document.createElement('div');
      row.className = 'mm-track-row';
      row.id = 'mmTrackKfRow';
      row.innerHTML = '<div class="mm-track-label">◆ কীফ্রেম</div>'
        + '<div id="mmTrackKf" style="flex:1;display:flex;min-width:0;align-items:center;position:relative;height:26px"></div>';
      tracks.appendChild(row);
    }
    var lane = $('mmTrackKf');
    if (!lane) return;
    var total = totalDur();
    var html = '';
    scenes().forEach(function (sc, si) {
      var start = sceneOffset(si);
      (sc.keyframes || []).forEach(function (kf) {
        if (!kf || typeof kf.t !== 'number' || !kf.target) return;
        var pct = total > 0 ? ((start + kf.t) / total * 100) : 0;
        if (pct < 0) pct = 0;
        if (pct > 100) pct = 100;
        var arr = String(kf.target).split(':')[0];
        var col = TYPE_COLORS[arr] || '#eab308';
        var sel = (G._selTarget === kf.target && G._selKfId === kf.id);
        html += '<span class="mm-g15-marker' + (sel ? ' mm-g15-marker-sel' : '') + '"'
          + ' data-g15-marker="' + esc(kf.id) + '" data-g15-scene="' + si + '" data-g15-target="' + esc(kf.target) + '"'
          + ' title="' + esc(labelFor(sc, kf.target) + ' • ' + fmtSec(kf.t) + 'সে') + '"'
          + ' style="left:' + pct.toFixed(2) + '%;color:' + col + '">◆</span>';
      });
    });
    if (!html) html = '<span style="font-size:10px;color:#64748b;padding-left:4px">কোনো কীফ্রেম নেই — টাইমিং ট্যাবে যোগ করুন</span>';
    lane.innerHTML = html;
  }

  wrap('updateTimeline', function (orig, args) {
    var r = orig.apply(this, args);
    try { refreshKfLane(); } catch (e) {}
    return r;
  });

  /* ======================================================================
   * UI — "◆ কীফ্রেম অ্যানিমেশন" panel in the inspector "timing" tab
   * (⏱️ সময় ও নড়াচড়া). Same mc2g4-* panel classes gaps7/gaps8 use.
   * ==================================================================== */
  function valuesText(kf) {
    var parts = [];
    if (typeof kf.x === 'number') parts.push('x ' + fmtNum(kf.x, 0));
    if (typeof kf.y === 'number') parts.push('y ' + fmtNum(kf.y, 0));
    if (typeof kf.scale === 'number') parts.push('স্কেল ' + fmtNum(kf.scale, 2));
    if (typeof kf.rotation === 'number') parts.push('ঘূর্ণন ' + fmtNum(kf.rotation, 0) + '°');
    if (typeof kf.opacity === 'number') parts.push('অস্বচ্ছতা ' + fmtNum(kf.opacity * 100, 0) + '%');
    return parts.join(' • ');
  }
  function clampField(f, v) {
    if (f === 'x' || f === 'y') return Math.max(0, Math.min(100, v));
    if (f === 'scale') return Math.max(0.1, Math.min(3, Math.round(v * 100) / 100));
    if (f === 'rotation') return Math.max(-180, Math.min(180, Math.round(v * 10) / 10));
    if (f === 'opacity') return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
    return v;
  }
  /* Editable inputs for the NEW keyframe's values, prefilled with the
   * captured current values (see header §2 for why typing is needed:
   * a keyframed element is held on its keyframed position, so it
   * cannot be canvas-dragged to a new spot). */
  function newValueInputs(scene, targetKey, e) {
    var el = elementFor(scene, targetKey);
    if (!el) return '';
    var cur = captureCurrent(scene, targetKey, e, el);
    var arr = String(targetKey || '').split(':')[0];
    var fields = APPLIES[arr] || APPLIES.props;
    var defs = {
      x: { label: 'X', min: 0, max: 100, step: 1 },
      y: { label: 'Y', min: 0, max: 100, step: 1 },
      scale: { label: 'স্কেল', min: 0.1, max: 3, step: 0.05 },
      rotation: { label: 'ঘূর্ণন°', min: -180, max: 180, step: 1 },
      opacity: { label: 'অস্বচ্ছতা', min: 0, max: 1, step: 0.05 }
    };
    var out = '<div class="mc2g4-row" style="flex-wrap:wrap">';
    fields.forEach(function (f) {
      var d = defs[f];
      out += '<label style="font-size:11px;color:#94a3b8">' + d.label
        + ' <input type="number" class="mc2g4-input" id="mc2g15In_' + f + '" value="' + cur[f] + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" style="width:64px;margin-top:0;padding:3px 5px" /></label>';
    });
    out += '</div>'
      + '<div class="mc2g4-note">উপরের মানগুলো এই মুহূর্তে পর্দায় যা দেখা যাচ্ছে তা থেকে নেওয়া — বদলে নিয়ে কীফ্রেম যোগ করুন।</div>';
    return out;
  }
  function easingOptions(cur) {
    return Object.keys(EASINGS).map(function (k) {
      return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(EASINGS[k]) + '</option>';
    }).join('');
  }
  function keyframeHtml() {
    var scene = curScene();
    var els = assignableElements(scene);
    var selTarget = G._selTarget;
    if (!selTarget || !elementFor(scene, selTarget)) {
      selTarget = els.length ? els[0].key : null;
      G._selTarget = selTarget;
    }
    var kfs = selTarget ? keyframesOf(scene, selTarget) : [];
    var e = sceneElapsed();
    var dur = durOf(scene);
    var html = '<div class="mc2g4-box" id="mc2g15KfBox"><div class="mc2g4-title">◆ কীফ্রেম অ্যানিমেশন — Motion Creator 2</div>'
      + (G._status ? '<div class="mc2g4-note" id="mc2g15Status" style="color:#fbbf24">' + esc(G._status) + '</div>' : '')
      + '<div class="mc2g4-note">এলিমেন্ট বাছুন, প্লেহেড যে সময়ে আছে সেখানে কীফ্রেম যোগ করুন, তারপর আরেক সময়ে আরেকটি কীফ্রেম যোগ করুন — মাঝের সময়ে এলিমেন্টটি নিজে থেকেই সরে / বড়-ছোট হবে / ঘুরবে / ফিকে হবে। দৃশ্য চালু করলে ও এক্সপোর্ট করা ভিডিওতেও চলন থাকবে।</div>'
      + '<div class="mc2g4-note">বর্তমান সময়: <b style="color:#fbbf24">' + fmtSec(e) + 'সে</b> / ' + fmtSec(dur) + 'সে (এই দৃশ্য)</div>'
      + '<div class="mc2g4-note">বাস্তবসম্মত কীফ্রেম সিস্টেম — বেজিয়ে গ্রাফ এডিটর, এক্সপ্রেশন, নেস্টেড কম্পোজিশন ও ট্র্যাক ম্যাট এখনো নেই।</div>'
      + '<div class="mc2g4-note">মোশন পাথে চলা এলিমেন্টের x/y পাথই নিয়ন্ত্রণ করে (ঘূর্ণন / অস্বচ্ছতা / স্কেল কীফ্রেম তবুও কাজ করে)। কীফ্রেম আছে এমন এলিমেন্ট ক্যানভাসে টেনে সরানো যায় না — সরাতে হলে আগে তার কীফ্রেম মুছে নিন।</div>';
    if (!els.length) {
      html += '<div class="mc2g4-note">কীফ্রেম যোগ করার মতো কোনো এলিমেন্ট নেই — আগে একটি প্রপস / এক্সট্রা / চরিত্র / বাবল যোগ করুন।</div>';
    } else {
      html += '<div class="mc2g4-row"><select class="mc2g4-input" id="mc2g15ElSel" style="flex:1;margin-top:0">'
        + els.map(function (it) {
            var arr = it.key.split(':')[0];
            return '<option value="' + esc(it.key) + '"' + (it.key === selTarget ? ' selected' : '') + '>' + esc((TYPE_LABELS[arr] || '') + ' — ' + it.label) + '</option>';
          }).join('')
        + '</select></div>'
        + newValueInputs(scene, selTarget, e)
        + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g15="add-kf" style="padding:6px 12px">＋ কীফ্রেম যোগ করুন (এই সময়ে)</button></div>';
      if (!kfs.length) {
        html += '<div class="mc2g4-note">এই এলিমেন্টে এখনো কোনো কীফ্রেম নেই — উপরের বোতামে বর্তমান সময়ে প্রথম কীফ্রেম যোগ করুন, তারপর প্লেহেড সরিয়ে আরেকটি যোগ করুন।</div>';
      } else {
        html += '<div style="margin-top:8px">';
        kfs.forEach(function (kf) {
          var sel = G._selKfId === kf.id;
          html += '<div class="mm-g15-kfrow' + (sel ? ' mm-g15-kfrow-sel' : '') + '">'
            + '<span style="font-size:11px;color:#cbd5e1">'
            + '<button type="button" class="mc2g4-mini" data-g15="seek-kf" data-g15-kf="' + esc(kf.id) + '" title="প্লেহেড এই কীফ্রেমের সময়ে নিন">◆ ' + fmtSec(kf.t) + 'সে</button> '
            + '<span data-g15="sel-kf" data-g15-kf="' + esc(kf.id) + '" style="cursor:pointer" title="এই কীফ্রেমটি বাছুন">' + esc(valuesText(kf)) + '</span></span>'
            + '<span style="display:flex;gap:4px;align-items:center">'
            + '<select class="mc2g4-input" style="margin-top:0;padding:2px 4px;font-size:11px" data-g15-easing="' + esc(kf.id) + '" title="এই কীফ্রেম থেকে পরের কীফ্রেম পর্যন্ত কেমন করে বদলাবে">' + easingOptions(kf.easing || 'linear') + '</select>'
            + '<button type="button" class="mc2g4-mini" data-g15="del-kf" data-g15-kf="' + esc(kf.id) + '" title="এই কীফ্রেমটি মুছুন">🗑</button>'
            + '</span></div>';
        });
        html += '</div>'
          + '<div class="mc2g4-note">ইজিং = এই কীফ্রেম থেকে পরের কীফ্রেম পর্যন্ত বদলের ধরন। শেষ কীফ্রেমের ইজিং কাজ করে না (তার পরে আর কিছু নেই)। সময়ের বোতামে ক্লিক করলে প্লেহেড সেই সময়ে যাবে।</div>';
      }
    }
    html += '</div>';
    return html;
  }

  wrap('renderInspectorBody', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'timing') html += keyframeHtml();
    } catch (e) {}
    return html;
  });

  /* ── delegated events on #tool2Card (survives inspector re-renders) ─── */
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-g15]') : null;
      if (!el) return;
      var act = el.getAttribute('data-g15');
      var scene = curScene();
      if (act === 'add-kf') {
        var sel = $('mc2g15ElSel');
        var target = (sel && sel.value) || G._selTarget;
        if (!target || !elementFor(scene, target)) { setStatus('কীফ্রেম যোগ করা যায়নি — এলিমেন্ট পাওয়া যায়নি।'); return; }
        G._selTarget = target;
        var vals = null;
        var el0 = elementFor(scene, target);
        if (el0) {
          vals = captureCurrent(scene, target, sceneElapsed(), el0);
          var arr0 = String(target).split(':')[0];
          (APPLIES[arr0] || APPLIES.props).forEach(function (f) {
            var inp = $('mc2g15In_' + f);
            if (inp) {
              var v = parseFloat(inp.value);
              if (!isNaN(v)) vals[f] = clampField(f, v);
            }
          });
        }
        var res = addKeyframe(scene, target, vals);
        if (!res) { setStatus('কীফ্রেম যোগ করা যায়নি।'); return; }
        G._selKfId = res.kf.id;
        refreshInspector(); refreshCanvas(); refreshTimeline();
        setStatus(res.replaced
          ? 'এই সময়ের কীফ্রেমটি নতুন মান দিয়ে বদলে দেওয়া হয়েছে (' + fmtSec(res.kf.t) + 'সে)।'
          : 'কীফ্রেম যোগ হয়েছে ' + fmtSec(res.kf.t) + 'সে-তে — এবার প্লেহেড সরিয়ে আরেকটি যোগ করুন।');
      } else if (act === 'del-kf') {
        var id = el.getAttribute('data-g15-kf');
        if (deleteKeyframe(scene, id)) {
          if (G._selKfId === id) G._selKfId = null;
          refreshInspector(); refreshCanvas(); refreshTimeline();
          setStatus('কীফ্রেম মোছা হয়েছে।');
        }
      } else if (act === 'seek-kf') {
        var kf = findKeyframe(scene, el.getAttribute('data-g15-kf'));
        if (!kf) return;
        G._selKfId = kf.id;
        G._selTarget = kf.target;
        MC2.playbackTime = sceneOffset(MC2.activeSceneIndex || 0) + kf.t;
        refreshCanvas();
        try { if (typeof MC2.updateTimelineProgress === 'function') MC2.updateTimelineProgress(); } catch (e2) {}
        refreshInspector();
      } else if (act === 'sel-kf') {
        G._selKfId = el.getAttribute('data-g15-kf');
        var kf2 = findKeyframe(scene, G._selKfId);
        if (kf2) G._selTarget = kf2.target;
        refreshInspector();
      }
    });
    card.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || !el.getAttribute) return;
      if (el.id === 'mc2g15ElSel') {
        G._selTarget = el.value;
        G._selKfId = null;
        refreshInspector();
        return;
      }
      var kfId = el.getAttribute('data-g15-easing');
      if (kfId) {
        var kf = findKeyframe(curScene(), kfId);
        if (kf && EASINGS[el.value]) {
          kf.easing = el.value;
          refreshCanvas();
        }
      }
    });
  }

  /* Timeline marker clicks live outside #tool2Card, so they get their
   * own document-level handler (same pattern gaps13 uses). Clicking a
   * marker selects that keyframe, switches to its scene + the timing
   * tab, and seeks the playhead to the keyframe's time. */
  function onDocumentClick(ev) {
    var m = ev.target && ev.target.closest ? ev.target.closest('[data-g15-marker]') : null;
    if (!m) return;
    try {
      var si = parseInt(m.getAttribute('data-g15-scene'), 10);
      var target = m.getAttribute('data-g15-target');
      var kfId = m.getAttribute('data-g15-marker');
      var sc = scenes()[si];
      if (!sc || isNaN(si)) return;
      var kf = null;
      (sc.keyframes || []).forEach(function (k) { if (k && k.id === kfId) kf = k; });
      if (!kf) return;
      G._selTarget = target;
      G._selKfId = kfId;
      MC2.playbackTime = sceneOffset(si) + kf.t;
      MC2.inspectorTab = 'timing';
      try {
        document.querySelectorAll('[data-itab]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-itab') === 'timing');
        });
      } catch (e) {}
      MC2.selectScene(si); // updateTimeline + updateInspector + renderCanvas
    } catch (e) {}
  }

  wrap('updateView', function (orig, args) {
    var r = orig.apply(this, args);
    try { bindDelegated(); ensureCss(); refreshKfLane(); } catch (e) {}
    return r;
  });
  bindDelegated();
  ensureCss();
  document.addEventListener('click', onDocumentClick, false);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindDelegated(); ensureCss(); refreshKfLane(); });
  } else {
    setTimeout(function () { bindDelegated(); ensureCss(); refreshKfLane(); }, 500);
  }

  /* Test / debug API (read-only helpers + version marker). */
  window.MC2Keyframes = {
    version: 'gaps15-phase15-p9',
    valueAt: valueAt,
    easeFn: easeFn,
    sceneElapsed: sceneElapsed,
    ensureKeyframes: ensureKeyframes,
    keyframesOf: keyframesOf,
    addKeyframe: addKeyframe,
    deleteKeyframe: deleteKeyframe,
    applyKeyframes: applyKeyframes,
    assignableElements: assignableElements
  };
  G.valueAt = valueAt;
  G.easeFn = easeFn;
  G.addKeyframe = addKeyframe;
  G.sceneElapsed = sceneElapsed;
})();
