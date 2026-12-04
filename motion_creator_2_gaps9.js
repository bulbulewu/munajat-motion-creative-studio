/**
 * Motion Creator 2 — Phase 9 gaps (gaps9): Weather / Environment Effects (P3)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps8 -> gaps9 (this file).
 *
 * What it builds (all original code and artwork, written for this project):
 *  1. FIVE ANIMATED WEATHER / ENVIRONMENT EFFECTS — rain, sun rays,
 *     snow, drifting clouds, falling leaves — drawn as canvas particle
 *     systems ON TOP of the scene inside the renderCanvas wrapper, so
 *     preview, playback AND the MP4/WebM export (which records this
 *     same canvas through the same render loop) all show them.
 *  2. DETERMINISTIC BY CONSTRUCTION: every particle's position is a
 *     pure function of the scene elapsed time `e` (seconds, derived
 *     from MC2.playbackTime — the same clock Phase 2's poses and the
 *     render loop / export use). Each particle's fixed parameters
 *     (start position, speed, size, phase) come from a seeded PRNG
 *     (mulberry32) keyed only by the particle index, so there is no
 *     stored particle state at all: the same playbackTime always draws
 *     the same frame. Paused = frozen (like the poses), scrubbing and
 *     export agree with the preview. No wall clock anywhere.
 *  3. PER-SCENE SELECTION + INTENSITY: scene.weather =
 *     { effects: ['rain', 'snow', ...], intensity: 0..1 } — plain JSON
 *     on the scene, so the existing localStorage + JSON project
 *     save/load (gaps1) round-trips it with zero extra code. One or
 *     more effects per scene; the intensity slider (0-100%) scales the
 *     particle count (rain/snow/leaves/clouds) and the glow/ray alpha
 *     (sun) measurably — light rain vs heavy rain is visibly denser.
 *  4. BANGLA UI in the MC2 inspector "layout" tab (📐 দৃশ্যের ধরন —
 *     the scene/style panel, where the background colours already
 *     live): a "🌦️ আবহাওয়া ইফেক্ট" section with one toggle button
 *     per effect + an intensity slider, reusing the gaps4 panel
 *     classes (mc2g4-*) and the mm-opt-btn style like the Phase 7/8
 *     panels.
 *
 * Notes / honest limits:
 *  - Weather is a foreground overlay: rain/snow/leaves fall in front
 *    of characters and props (as real weather would in front of a
 *    camera), the sun glow is a light wash over the whole scene, and
 *    clouds drift across the top of the frame. There is no per-effect
 *    z-order control and no wind-direction control (rain slants
 *    slightly, leaves sway); those are out of scope for this phase.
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

  /* ── state (all new state lives under MC2.gaps9) ─────────────────────── */
  MC2.gaps9 = MC2.gaps9 || {};
  var G = MC2.gaps9;
  G._bound = !!G._bound;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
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
   * DATA — per-scene weather. Plain JSON on the scene, so save/load
   * round-trips with zero extra code (gaps1 serialises MC2.project).
   *   scene.weather = { effects: ['rain'], intensity: 0.6 }
   * intensity is 0..1; the slider shows it as 0..100%.
   * ==================================================================== */
  var EFFECTS = [
    { id: 'rain',   label: 'বৃষ্টি 🌧️',  max: 170, seed: 101 },
    { id: 'sun',    label: 'রোদ ☀️',    max: 1,   seed: 202 },
    { id: 'snow',   label: 'তুষার ❄️',  max: 110, seed: 303 },
    { id: 'clouds', label: 'মেঘ ☁️',    max: 6,   seed: 404 },
    { id: 'leaves', label: 'পাতা ঝরা 🍂', max: 36,  seed: 505 }
  ];
  function findEffect(id) {
    for (var i = 0; i < EFFECTS.length; i++) if (EFFECTS[i].id === id) return EFFECTS[i];
    return null;
  }
  function ensureWeather(scene) {
    if (!scene || typeof scene !== 'object') return { effects: [], intensity: 0.6 };
    if (!scene.weather || typeof scene.weather !== 'object') scene.weather = { effects: [], intensity: 0.6 };
    if (!Array.isArray(scene.weather.effects)) scene.weather.effects = [];
    // Drop unknown effect ids (e.g. from a hand-edited project).
    scene.weather.effects = scene.weather.effects.filter(function (id) { return !!findEffect(id); });
    if (typeof scene.weather.intensity !== 'number' || isNaN(scene.weather.intensity)) scene.weather.intensity = 0.6;
    scene.weather.intensity = Math.max(0, Math.min(1, scene.weather.intensity));
    return scene.weather;
  }
  function weatherOf(scene) { return ensureWeather(scene || curScene()); }
  function hasEffect(scene, id) { return weatherOf(scene).effects.indexOf(id) >= 0; }
  function toggleEffect(scene, id) {
    var w = ensureWeather(scene);
    var i = w.effects.indexOf(id);
    if (i >= 0) w.effects.splice(i, 1);
    else w.effects.push(id);
    return w;
  }
  function bnNum(n) {
    var d = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(n).replace(/[0-9]/g, function (c) { return d[+c]; });
  }
  function intensityWord(v) { // v: 0..100
    if (v <= 0) return 'বন্ধ';
    if (v < 34) return 'হালকা';
    if (v < 67) return 'মাঝারি';
    return 'ভারী';
  }

  /* ======================================================================
   * TIME — scene elapsed seconds from MC2.playbackTime (same clock as
   * Phase 2 poses and the render/export loop). Pure function: the same
   * playbackTime always draws the same frame.
   * ==================================================================== */
  function sceneOffset(idx) {
    var acc = 0, scenes = (MC2.project && MC2.project.scenes) || [];
    for (var i = 0; i < idx && i < scenes.length; i++) acc += (scenes[i].duration || 3.4);
    return acc;
  }
  function sceneElapsed() {
    var scene = curScene();
    var dur = scene.duration || 3.4;
    var idx = MC2.activeSceneIndex || 0;
    var t = (MC2.playbackTime || 0) - sceneOffset(idx);
    if (t < 0) t = 0;
    if (t > dur) t = dur;
    return t;
  }

  /* ======================================================================
   * SEEDED PARTICLES — mulberry32. Particle i of an effect gets its
   * fixed parameters from rng(effectSeed + i * 7919); nothing is stored
   * between frames, so position is a pure function of (i, e).
   * ==================================================================== */
  function rng(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mod1(v) { v = v % 1; return v < 0 ? v + 1 : v; }
  /* Particle count for an effect at intensity 0..1, scaled to canvas
   * area so a 16:9 canvas is denser than a small square one. */
  function particleCountFor(effectId, intensity, w, h) {
    var eff = findEffect(effectId);
    if (!eff || intensity <= 0) return 0;
    var areaScale = Math.max(0.6, Math.min(2, Math.sqrt((w * h) / (640 * 360))));
    return Math.max(1, Math.round(eff.max * intensity * areaScale));
  }

  /* ── rain: slanted streaks falling fast ─────────────────────────────── */
  function drawRain(ctx, w, h, e, intensity) {
    var n = particleCountFor('rain', intensity, w, h);
    if (!n) return;
    var len = h * 0.032;
    var slant = w * 0.012; // drops lean slightly with the fall
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 200, 235, ' + (0.28 + 0.35 * intensity).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1, w * 0.0016);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var r = rng(101 + i * 7919);
      var x0 = r(), y0 = r(), v = 0.55 + r() * 0.5; // fraction of H per second
      var frac = mod1(y0 + v * e / 1.0) * 1.2 - 0.1; // 0..1.1 travel, wraps
      var y = frac * h;
      var x = mod1(x0 + 0.05 * frac) * w;
      ctx.moveTo(x, y);
      ctx.lineTo(x - slant, y - len);
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ── sun: glowing disc + slowly rotating rays + warm wash ───────────── */
  function drawSun(ctx, w, h, e, intensity) {
    if (intensity <= 0) return;
    var cx = w * 0.82, cy = h * 0.17;
    var discR = h * 0.075;
    var glowR = h * 0.38;
    var a = intensity; // 0..1 scales the whole glow
    ctx.save();
    // Warm wash over the whole scene (very subtle).
    var wash = ctx.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, 'rgba(253, 224, 71, ' + (0.05 * a).toFixed(3) + ')');
    wash.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    // Glow halo.
    var g = ctx.createRadialGradient(cx, cy, discR * 0.4, cx, cy, glowR);
    g.addColorStop(0, 'rgba(253, 230, 138, ' + (0.55 * a).toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(250, 204, 21, ' + (0.18 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, Math.PI * 2); ctx.fill();
    // Rotating rays (slow: one full turn in ~2 minutes, plus a pulse).
    var rays = 12;
    ctx.strokeStyle = 'rgba(253, 230, 138, ' + (0.55 * a).toFixed(3) + ')';
    ctx.lineWidth = Math.max(2, h * 0.006);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < rays; i++) {
      var ang = (i / rays) * Math.PI * 2 + e * 0.05; // pure function of e
      var pulse = 1 + 0.12 * Math.sin(e * 1.5 + i);
      var r1 = discR * 1.35, r2 = discR * (1.35 + 0.85 * pulse);
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
    }
    ctx.stroke();
    // Disc.
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(cx, cy, discR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath(); ctx.arc(cx, cy, discR * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ── snow: slow flakes, sine sway ───────────────────────────────────── */
  function drawSnow(ctx, w, h, e, intensity) {
    var n = particleCountFor('snow', intensity, w, h);
    if (!n) return;
    ctx.save();
    for (var i = 0; i < n; i++) {
      var r = rng(303 + i * 7919);
      var x0 = r(), y0 = r(), v = 0.06 + r() * 0.08; // fraction of H per second
      var swayAmp = 0.015 + r() * 0.03, swayFreq = 0.8 + r() * 1.6, phase = r() * Math.PI * 2;
      var rad = (1.5 + r() * 2.5) * Math.max(0.7, h / 360);
      var y = mod1(y0 + v * e) * 1.1 * h - 0.05 * h;
      var x = mod1(x0 + swayAmp * Math.sin(e * swayFreq + phase)) * w;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.55 + 0.4 * r()).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ── clouds: soft ellipse clusters drifting across the top ──────────── */
  function drawClouds(ctx, w, h, e, intensity) {
    var n = particleCountFor('clouds', intensity, w, h);
    if (!n) return;
    ctx.save();
    for (var i = 0; i < n; i++) {
      var r = rng(404 + i * 7919);
      var y0 = 0.04 + r() * 0.28;                 // top 4%..32% of the frame
      var speed = 0.008 + r() * 0.014;            // fraction of W per second
      var scale = (0.7 + r() * 0.9) * (w / 640);  // cloud size
      var x0 = r();
      var x = mod1(x0 + speed * e) * 1.35 * w - 0.17 * w;
      var y = y0 * h;
      var alpha = 0.35 + 0.3 * intensity;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha.toFixed(3) + ')';
      // Cluster of 4 ellipses = one puffy cloud.
      var puffs = [[0, 0, 52, 20], [-34, 8, 36, 15], [36, 8, 38, 16], [6, -12, 34, 15]];
      for (var p = 0; p < puffs.length; p++) {
        ctx.beginPath();
        ctx.ellipse(x + puffs[p][0] * scale, y + puffs[p][1] * scale,
          puffs[p][2] * scale, puffs[p][3] * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ── leaves: tumbling, swaying leaves in autumn greens/oranges ──────── */
  var LEAF_COLORS = ['#65a30d', '#ca8a04', '#ea580c', '#16a34a', '#84cc16'];
  function drawLeaves(ctx, w, h, e, intensity) {
    var n = particleCountFor('leaves', intensity, w, h);
    if (!n) return;
    ctx.save();
    for (var i = 0; i < n; i++) {
      var r = rng(505 + i * 7919);
      var x0 = r(), y0 = r(), v = 0.08 + r() * 0.1; // fraction of H per second
      var swayAmp = 0.02 + r() * 0.05, swayFreq = 0.7 + r() * 1.2, phase = r() * Math.PI * 2;
      var spin = (r() - 0.5) * 3;                    // rad per second, either way
      var size = (5 + r() * 5) * Math.max(0.7, h / 360);
      var y = mod1(y0 + v * e) * 1.15 * h - 0.07 * h;
      var x = mod1(x0 + swayAmp * Math.sin(e * swayFreq + phase)) * w;
      var rot = phase + e * spin;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = LEAF_COLORS[i % LEAF_COLORS.length];
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-size, 0); ctx.lineTo(size, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  var DRAWERS = { rain: drawRain, sun: drawSun, snow: drawSnow, clouds: drawClouds, leaves: drawLeaves };

  /* ======================================================================
   * RENDER — outermost renderCanvas wrapper. The original chain draws
   * the whole scene (engine styles + gaps1-8 overlays, including the
   * Phase 2 animated characters), then this file draws the weather
   * effects on top. The MP4/WebM export records this same canvas via
   * the same render loop, so the weather is in the exported video,
   * not just the preview.
   * ==================================================================== */
  function drawWeatherLayer(scene, e) {
    var canvas = $('mmLiveCanvas');
    if (!canvas) return;
    var w = canvas.width, h = canvas.height;
    var wx = weatherOf(scene);
    if (!wx.effects.length || wx.intensity <= 0) return;
    var ctx = canvas.getContext('2d');
    try {
      wx.effects.forEach(function (id) {
        var fn = DRAWERS[id];
        if (fn) fn(ctx, w, h, e, wx.intensity);
      });
    } catch (err) {}
  }

  wrap('renderCanvas', function (orig, args) {
    var r = orig.apply(this, args);
    try { drawWeatherLayer(curScene(), sceneElapsed()); } catch (e) {}
    return r;
  });

  /* ======================================================================
   * UI — "🌦️ আবহাওয়া ইফেক্ট" panel appended to the inspector
   * "layout" tab (📐 দৃশ্যের ধরন — the scene/style panel, where the
   * background colours already live). Reuses the gaps4 panel classes
   * (mc2g4-*) and mm-opt-btn like the Phase 7/8 panels.
   * ==================================================================== */
  function weatherHtml() {
    var scene = curScene();
    var wx = weatherOf(scene);
    var pct = Math.round(wx.intensity * 100);
    var chips = EFFECTS.map(function (eff) {
      var on = wx.effects.indexOf(eff.id) >= 0;
      return '<button type="button" class="mm-opt-btn' + (on ? ' active' : '') + '" data-g9-effect="' + eff.id + '" style="padding:7px 10px;font-size:12px"' + (on ? ' aria-pressed="true"' : '') + '>' + esc(eff.label) + '</button>';
    }).join('');
    return '<div class="mc2g4-box" id="mc2g9WeatherBox">'
      + '<div class="mc2g4-title">🌦️ আবহাওয়া ইফেক্ট — Phase 9 (P3)</div>'
      + '<div class="mc2g4-note">এই দৃশ্যের ওপরে অ্যানিমেটেড আবহাওয়া বসান — প্রিভিউ, প্লেব্যাক ও এক্সপোর্ট করা ভিডিওতে একইভাবে দেখাবে। একসাথে একাধিক ইফেক্টও দেওয়া যায়।</div>'
      + '<div class="mc2g4-row">' + chips + '</div>'
      + '<div class="mc2g4-row" style="margin-top:10px"><label style="font-size:11px;color:#94a3b8;flex:1">তীব্রতা (Intensity) — <span id="mc2g9IntensityVal" style="color:#fbbf24;font-weight:700">' + bnNum(pct) + '% • ' + esc(intensityWord(pct)) + '</span><input type="range" id="mc2g9Intensity" min="0" max="100" step="1" value="' + pct + '" style="width:100%;accent-color:#eab308;margin-top:4px" /></label></div>'
      + (wx.effects.length
          ? '<div class="mc2g4-note" style="color:#a5b4fc">চালু: <b>' + wx.effects.map(function (id) { var f = findEffect(id); return f ? f.label : id; }).join(', ') + '</b> — এই দৃশ্যে সংরক্ষিত হবে (সেভ করলে থাকবে)।</div>'
          : '<div class="mc2g4-note">এখন কোনো ইফেক্ট চালু নেই — ওপরের বোতাম থেকে বাছুন।</div>')
      + (wx.effects.length ? '<div class="mc2g4-row"><button type="button" class="mc2g4-mini" data-g9="clear">✕ সব ইফেক্ট মুছুন</button></div>' : '')
      + '</div>';
  }

  wrap('renderInspectorBody', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'layout') html += weatherHtml();
    } catch (e) {}
    return html;
  });

  /* ── delegated events on #tool2Card (survives inspector re-renders) ─── */
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-g9-effect],[data-g9]') : null;
      if (!el) return;
      var scene = curScene();
      var effId = el.getAttribute('data-g9-effect');
      if (effId) {
        toggleEffect(scene, effId);
        refreshInspector(); refreshCanvas();
        return;
      }
      if (el.getAttribute('data-g9') === 'clear') {
        var wx = ensureWeather(scene);
        wx.effects = [];
        refreshInspector(); refreshCanvas();
      }
    });
    /* Slider: 'input' updates the value + label + canvas live WITHOUT
     * re-rendering the inspector (a re-render mid-drag would drop the
     * thumb); 'change' re-renders once, when the drag ends. */
    card.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el || el.id !== 'mc2g9Intensity') return;
      var wx = ensureWeather(curScene());
      wx.intensity = Math.max(0, Math.min(100, parseInt(el.value, 10) || 0)) / 100;
      var lab = $('mc2g9IntensityVal');
      if (lab) lab.textContent = bnNum(Math.round(wx.intensity * 100)) + '% • ' + intensityWord(Math.round(wx.intensity * 100));
      refreshCanvas();
    });
    card.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || el.id !== 'mc2g9Intensity') return;
      refreshInspector();
    });
  }

  wrap('updateView', function (orig, args) {
    var r = orig.apply(this, args);
    try { bindDelegated(); } catch (e) {}
    return r;
  });
  bindDelegated();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindDelegated(); });
  } else {
    setTimeout(function () { bindDelegated(); }, 500);
  }

  /* Test / debug API (read-only helpers + version marker). */
  window.MC2Weather = {
    version: 'gaps9-phase9-p3',
    effects: EFFECTS,
    findEffect: findEffect,
    ensureWeather: ensureWeather,
    weatherOf: weatherOf,
    hasEffect: hasEffect,
    toggleEffect: toggleEffect,
    sceneElapsed: sceneElapsed,
    particleCountFor: particleCountFor,
    drawWeatherLayer: drawWeatherLayer
  };
  G.effects = EFFECTS;
  G.ensureWeather = ensureWeather;
  G.drawWeatherLayer = drawWeatherLayer;
})();
