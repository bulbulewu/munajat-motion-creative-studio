/* Munajat Phase 35 (worker 1) — shared tools (100% original):
   1) character actions + approximate lip-sync mouths (labels/options;
      the drawing lives in cartoon-studio/cartoon-engine.js)
   3) aspect ratios 4:5 + 21:9 (shared outputSize)
   4) PNG frame snapshot ("এই ফ্রেমের ছবি")
   6) cinema overlays: letterbox / film grain / vignette / light leak
   7) Reels/Shorts/TikTok safe-zone guides (preview only, never render)
  10) character-builder depth (skin tones, hairstyles, accessories,
      outfit accent colour) shared by Cartoon Studio 2 + Magic Studio.
   Worker 2 adds: 2) in-browser background removal (chroma + flood fill),
   5) comic/card elements, 8) export note, 9) AI-ad prompt + parser.
   No network, no secrets, everything local. Old saved data keeps working:
   every new field is optional with a safe default. */
(function () {
  'use strict';
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ================= 1) actions + lip-sync labels ================= */
  var ACTIONS = [
    { id: 'talk', label: '🗣 কথা বলা (মুখ নড়বে)' },
    { id: 'walk', label: '🚶 হাঁটা (এপাশ থেকে ওপাশ)' },
    { id: 'run', label: '🏃 দৌড়ানো' },
    { id: 'wave', label: '👋 হাত নাড়া' },
    { id: 'laugh', label: '😂 হাসা' },
    { id: 'sit', label: '🧎 বসা' },
    { id: 'point', label: '👉 ইশারা করা' },
    { id: 'idle', label: '🧍 দাঁড়ানো (শান্ত)' }
  ];
  var ACTION_IDS = ACTIONS.map(function (a) { return a.id; });
  var POSE_TO_ACTION = { stand: 'idle', sit: 'sit', walk: 'walk', wave: 'wave', point: 'point' };
  function normalizeAction(ch) {
    ch = ch || {};
    if (ACTION_IDS.indexOf(ch.action) >= 0) return ch.action;
    return POSE_TO_ACTION[ch.pose] || 'idle';
  }
  function actionOptions(selected) {
    var sel = ACTION_IDS.indexOf(selected) >= 0 ? selected : normalizeAction({ pose: selected });
    return ACTIONS.map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>'
        + esc(a.label) + '</option>';
    }).join('');
  }
  var LIP_NOTE_BN = 'মুখের নড়াচড়া আনুমানিক — দৃশ্য/লাইনের সময় অনুযায়ী মুখ খোলে-বন্ধ হয়, '
    + 'আসল ভয়েসের প্রতিটি ধ্বনির (phoneme) সঙ্গে হুবহু মিল নয়।';

  /* ================= 3) aspect ratios ================= */
  var FORMATS = [
    { id: '9:16', label: '9:16 — Reels / Shorts / TikTok' },
    { id: '16:9', label: '16:9 — YouTube' },
    { id: '1:1', label: '1:1 — Square' },
    { id: '4:5', label: '4:5 — Facebook / Instagram পোস্ট' },
    { id: '21:9', label: '21:9 — সিনেমাটিক চওড়া' }
  ];
  /* res = short-side quality ('720' | '1080' | number). Matches the old
     per-app outputSize/sizeFor exactly for 9:16, 16:9 and 1:1. */
  function outputSize(format, res) {
    var q = parseInt(res, 10) || 1080;
    var long = Math.round(q * 16 / 9 / 2) * 2; /* 720->1280, 1080->1920 */
    if (format === '9:16') return [q, long];
    if (format === '1:1') return [q, q];
    if (format === '4:5') return [q, Math.round(q * 5 / 4 / 2) * 2]; /* 1080x1350 */
    if (format === '21:9') return [Math.round(q * 21 / 9 / 2) * 2, q]; /* 2520x1080 */
    return [long, q]; /* 16:9 + fallback */
  }
  function isWide(format) { return format === '16:9' || format === '21:9'; }

  /* ================= 6) cinema overlays ================= */
  function normalizeCinema(c) {
    c = (c && typeof c === 'object') ? c : {};
    return {
      letterbox: !!c.letterbox, grain: !!c.grain,
      vignette: !!c.vignette, leak: !!c.leak,
      intensity: clamp(parseInt(c.intensity, 10) || 60, 5, 100)
    };
  }
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  /* Drawn over the finished frame in BOTH preview and render (same path).
     t = frame time in seconds; grain is seeded per 1/24s so preview,
     scrubbing and render agree, yet it still flickers like film. */
  function drawCinema(ctx, W, H, cfg, t) {
    cfg = normalizeCinema(cfg);
    if (!cfg.letterbox && !cfg.grain && !cfg.vignette && !cfg.leak) return;
    var k = cfg.intensity / 100;
    ctx.save();
    if (cfg.leak) {
      var pulse = 0.75 + 0.25 * Math.sin((t || 0) * 0.9);
      var lx = W * 0.92, ly = H * 0.04, lr = Math.max(W, H) * (0.35 + 0.45 * k);
      var g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, 'rgba(255,176,66,' + (0.5 * k * pulse).toFixed(3) + ')');
      g.addColorStop(0.45, 'rgba(244,114,182,' + (0.22 * k * pulse).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(244,114,182,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (cfg.vignette) {
      var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36,
        W / 2, H / 2, Math.max(W, H) * 0.74);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,' + (0.78 * k).toFixed(3) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (cfg.grain) {
      var frame = Math.floor((t || 0) * 24);
      var r = rng(1234567 + frame * 977);
      var n = Math.round((W * H) / 900 * k);
      var s = Math.max(1, Math.round(Math.min(W, H) / 540));
      for (var i = 0; i < n; i++) {
        var v = r();
        ctx.fillStyle = v > 0.5
          ? 'rgba(255,255,255,' + (0.16 * k).toFixed(3) + ')'
          : 'rgba(0,0,0,' + (0.2 * k).toFixed(3) + ')';
        ctx.fillRect(r() * W, r() * H, s, s);
      }
    }
    if (cfg.letterbox) {
      var bar = Math.round(H * 0.13 * k);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, bar);
      ctx.fillRect(0, H - bar, W, bar);
    }
    ctx.restore();
  }

  /* ================= 7) safe-zone guides (preview only) ================= */
  var SAFE_PLATFORMS = [
    { id: 'reels', label: 'Facebook / Instagram Reels' },
    { id: 'shorts', label: 'YouTube Shorts' },
    { id: 'tiktok', label: 'TikTok' }
  ];
  function normalizeSafe(s) {
    s = (s && typeof s === 'object') ? s : {};
    return {
      on: !!s.on,
      platform: SAFE_PLATFORMS.some(function (p) { return p.id === s.platform; }) ? s.platform : 'reels'
    };
  }
  /* Approximate UI danger areas on a 9:16 frame (fractions of W/H):
     top title bar, right action rail, bottom caption/profile block.
     The clear middle rectangle is where faces/text stay visible.
     Callers must ONLY call this for the on-screen preview — never for
     render or snapshot canvases. */
  function safeZones(platform) {
    var base = {
      reels: { top: 0.09, right: 0.16, bottom: 0.24, railTop: 0.42 },
      shorts: { top: 0.08, right: 0.15, bottom: 0.22, railTop: 0.46 },
      tiktok: { top: 0.1, right: 0.17, bottom: 0.26, railTop: 0.4 }
    };
    return base[platform] || base.reels;
  }
  function drawSafeZone(ctx, W, H, platform) {
    var z = safeZones(platform);
    var u = Math.min(W, H) / 720;
    ctx.save();
    ctx.lineWidth = Math.max(2, 3 * u);
    ctx.font = '700 ' + Math.max(15, 24 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    function danger(x, y, w, h, label) {
      ctx.fillStyle = 'rgba(220,38,38,0.20)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(255,45,120,0.95)';
      ctx.setLineDash([10 * u, 7 * u]);
      ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2,
        w - ctx.lineWidth, h - ctx.lineWidth);
      ctx.setLineDash([]);
      if (label) {
        ctx.fillStyle = '#ff2d78';
        ctx.textAlign = 'left';
        ctx.fillText(label, x + 10 * u, y + h / 2);
      }
    }
    danger(0, 0, W, H * z.top, 'উপরে শিরোনাম/বাটন');
    danger(W * (1 - z.right), H * z.railTop, W * z.right, H * (1 - z.railTop - z.bottom), '');
    danger(0, H * (1 - z.bottom), W, H * z.bottom, 'নিচে ক্যাপশন/প্রোফাইল');
    /* clear area */
    ctx.strokeStyle = 'rgba(45,255,170,0.95)';
    ctx.setLineDash([14 * u, 8 * u]);
    ctx.strokeRect(W * 0.04, H * z.top, W * (0.92 - z.right), H * (1 - z.top - z.bottom));
    ctx.setLineDash([]);
    ctx.fillStyle = '#2dffaa';
    ctx.textAlign = 'left';
    ctx.fillText('✓ নিরাপদ জায়গা', W * 0.06, H * z.top + 22 * u);
    ctx.fillStyle = '#ff2d78';
    ctx.save();
    ctx.translate(W * (1 - z.right / 2), H * (z.railTop + (1 - z.railTop - z.bottom) / 2));
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('ডানে লাইক/কমেন্ট বাটন', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  /* ================= 4) PNG frame snapshot ================= */
  /* drawFn(ctx, W, H) must draw the frame WITHOUT safe-zone guides.
     Resolves {w, h, blob}; downloads the PNG unless opts.download===false. */
  function snapshotFrame(drawFn, W, H, filename, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      try {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        drawFn(cv.getContext('2d'), W, H);
        cv.toBlob(function (blob) {
          if (!blob) { reject(new Error('ছবি বানানো যায়নি')); return; }
          if (opts.download !== false) downloadBlob(blob, filename || 'frame.png');
          resolve({ w: W, h: H, blob: blob, canvas: cv });
        }, 'image/png');
      } catch (e) { reject(e); }
    });
  }

  /* ================= injected UI styles (theme-aware) ================= */
  var styleDone = false;
  function injectStyles() {
    if (styleDone || typeof document === 'undefined') return;
    styleDone = true;
    var css = [
      '.p35{font-size:14px;line-height:1.55;margin-top:12px}',
      '.p35 h3{margin:10px 0 4px;font-size:15.5px}',
      '.p35 .p35-muted{opacity:.78;font-size:13px;margin:4px 0}',
      '.p35 .p35-row{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:6px 0}',
      '.p35 .p35-row>div{flex:1 1 160px;min-width:140px}',
      '.p35 label{display:block;font-weight:600;margin:6px 0 3px;font-size:13.5px}',
      '.p35 select{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid rgba(128,140,160,.55);background:transparent;color:inherit;font:inherit;font-size:14px}',
      '.p35 input[type=range]{width:100%}',
      '.p35 .p35-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;background:linear-gradient(135deg,#7c3aed,#0d9488);color:#fff}',
      '.p35 .p35-btn:disabled{opacity:.5;cursor:wait}',
      '.p35 .p35-status{margin:8px 0;font-size:13.5px;min-height:1.2em}',
      '.p35 .p35-status.ok{color:#059669}.p35 .p35-status.err{color:#dc2626}',
      '.p35 .p35-check{display:inline-flex;gap:7px;align-items:center;font-weight:600;cursor:pointer;margin:5px 14px 5px 0}',
      '.p35 .p35-swatches{display:flex;gap:7px;flex-wrap:wrap;margin:4px 0}',
      '.p35 .p35-swatch{width:34px;height:34px;border-radius:50%;border:2px solid rgba(128,140,160,.6);cursor:pointer;padding:0}',
      '.p35 .p35-swatch.on{border-color:#0d9488;box-shadow:0 0 0 3px rgba(13,148,136,.4)}',
      '.p35 input[type=text],.p35 textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid rgba(128,140,160,.55);background:transparent;color:inherit;font:inherit;font-size:14px}',
      '.p35 .p35-btn-ghost{background:transparent;color:inherit;border:1px solid rgba(128,140,160,.6)}',
      '.p35 .p35-btn-red{background:linear-gradient(135deg,#dc2626,#991b1b)}',
      '.p35 .p35-elgrid{display:flex;flex-wrap:wrap;gap:7px;margin:6px 0}',
      '.p35 .p35-elbtn{border:1px solid rgba(128,140,160,.55);background:transparent;color:inherit;border-radius:10px;padding:8px 11px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}',
      '.p35 .p35-elchips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}',
      '.p35 .p35-elchip{border:1px solid rgba(128,140,160,.55);background:transparent;color:inherit;border-radius:99px;padding:5px 11px;font:inherit;font-size:13px;cursor:pointer}',
      '.p35 .p35-elchip.on{border-color:#db2777;box-shadow:0 0 0 2px rgba(219,39,119,.35);font-weight:700}',
      '.p35 .p35-bgpreviews{display:flex;gap:14px;flex-wrap:wrap;margin:8px 0}',
      '.p35 .p35-bgpreviews figure{margin:0;flex:1 1 220px;max-width:420px}',
      '.p35 .p35-bgpreviews canvas{width:100%;height:auto;display:block;border-radius:10px;border:1px solid rgba(128,140,160,.5)}',
      '.p35 .p35-bgpreviews figcaption{font-size:12.5px;opacity:.78;margin-top:4px;text-align:center}',
      '.p35 .p35-checker{background:repeating-conic-gradient(#cbd5e1 0% 25%,#f8fafc 0% 50%) 0 0/22px 22px}'
    ].join('\n');
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* Frame tools panel: cinema toggles + intensity, safe-zone toggle,
     snapshot button. opts: { getState()->{cinema,safe}, onChange(),
     onSnapshot()->Promise<{w,h}>, showSafe (default true) }.
     The state objects returned by getState are mutated in place so the
     host app's project object stays the single source of truth. */
  function mountFrameTools(el, opts) {
    if (!el) return null;
    injectStyles();
    opts = opts || {};
    el.classList.add('p35');
    el.innerHTML =
      '<h3>🎬 সিনেমা ওভারলে (প্রিভিউ + রেন্ডার)</h3>'
      + '<div>'
      + '<label class="p35-check"><input type="checkbox" data-p35="letterbox"> লেটারবক্স বার (উপরে-নিচে কালো)</label>'
      + '<label class="p35-check"><input type="checkbox" data-p35="grain"> ফিল্ম গ্রেইন</label>'
      + '<label class="p35-check"><input type="checkbox" data-p35="vignette"> ভিনিয়েট (কোণা গাঢ়)</label>'
      + '<label class="p35-check"><input type="checkbox" data-p35="leak"> লাইট লিক (উষ্ণ আলো)</label>'
      + '</div>'
      + '<div class="p35-row"><div><label>ওভারলের জোর: <span data-p35="intVal"></span>%</label>'
      + '<input type="range" min="5" max="100" step="5" data-p35="intensity"></div></div>'
      + (opts.showSafe === false ? '' :
        '<h3>📐 সেফ-জোন গাইড (শুধু প্রিভিউতে)</h3>'
        + '<label class="p35-check"><input type="checkbox" data-p35="safeOn"> গাইড দেখান — মুখ/লেখা কোথায় নিরাপদ</label>'
        + '<div class="p35-row"><div><label>প্ল্যাটফর্ম</label><select data-p35="safePlatform">'
        + SAFE_PLATFORMS.map(function (p) {
            return '<option value="' + p.id + '">' + esc(p.label) + '</option>';
          }).join('')
        + '</select></div></div>'
        + '<p class="p35-muted">গাইডের জায়গা আনুমানিক (অ্যাপের বাটন/ক্যাপশন যেখানে থাকে)। '
        + 'এটি শুধু প্রিভিউতে দেখায় — রেন্ডার করা ভিডিও বা ছবিতে কখনোই আসবে না। '
        + '9:16 আকারে সবচেয়ে কাজের।</p>')
      + '<div class="p35-row" style="align-items:center">'
      + '<button type="button" class="p35-btn" data-p35="snapshot">📸 এই ফ্রেমের ছবি (PNG)</button>'
      + '<span class="p35-muted">রেন্ডার রেজোলিউশনে ডাউনলোড হবে; সেফ-জোন গাইড ছবিতে থাকবে না।</span></div>'
      + '<div class="p35-status" data-p35="status" role="status"></div>';
    function q(name) { return el.querySelector('[data-p35="' + name + '"]'); }
    function state() {
      var s = (opts.getState && opts.getState()) || {};
      if (!s.cinema || typeof s.cinema !== 'object') s.cinema = normalizeCinema(s.cinema);
      if (!s.safe || typeof s.safe !== 'object') s.safe = normalizeSafe(s.safe);
      return s;
    }
    function refresh() {
      var s = state();
      ['letterbox', 'grain', 'vignette', 'leak'].forEach(function (k) {
        q(k).checked = !!s.cinema[k];
      });
      q('intensity').value = s.cinema.intensity;
      q('intVal').textContent = bnNum(s.cinema.intensity);
      if (q('safeOn')) {
        q('safeOn').checked = !!s.safe.on;
        q('safePlatform').value = s.safe.platform;
      }
    }
    ['letterbox', 'grain', 'vignette', 'leak'].forEach(function (k) {
      q(k).addEventListener('change', function () {
        state().cinema[k] = q(k).checked;
        if (opts.onChange) opts.onChange();
      });
    });
    q('intensity').addEventListener('input', function () {
      state().cinema.intensity = parseInt(q('intensity').value, 10) || 60;
      q('intVal').textContent = bnNum(state().cinema.intensity);
      if (opts.onChange) opts.onChange();
    });
    if (q('safeOn')) {
      q('safeOn').addEventListener('change', function () {
        state().safe.on = q('safeOn').checked;
        if (opts.onChange) opts.onChange();
      });
      q('safePlatform').addEventListener('change', function () {
        state().safe.platform = q('safePlatform').value;
        if (opts.onChange) opts.onChange();
      });
    }
    q('snapshot').addEventListener('click', function () {
      var btn = q('snapshot'), st = q('status');
      if (!opts.onSnapshot) return;
      btn.disabled = true;
      st.className = 'p35-status'; st.textContent = 'ছবি বানানো হচ্ছে…';
      Promise.resolve().then(function () { return opts.onSnapshot(); })
        .then(function (r) {
          st.className = 'p35-status ok';
          st.textContent = '✅ ফ্রেমের ছবি ডাউনলোড হয়েছে'
            + (r && r.w ? ' (' + bnNum(r.w) + '×' + bnNum(r.h) + ' PNG)' : '') + '।';
        })
        .catch(function (e) {
          st.className = 'p35-status err';
          st.textContent = '❌ ছবি হয়নি: ' + (e && e.message ? e.message : e);
        })
        .then(function () { btn.disabled = false; });
    });
    refresh();
    return { refresh: refresh };
  }

  /* ================= 10) character builder depth ================= */
  var SKIN_TONES = [
    { id: 'fair', label: 'খুব ফর্সা', hex: '#f7d7b5' },
    { id: 'light', label: 'ফর্সা', hex: '#f2c79b' },
    { id: 'medium', label: 'মাঝারি', hex: '#d99e63' },
    { id: 'warm', label: 'শ্যামলা', hex: '#c07f45' },
    { id: 'deep', label: 'গাঢ়', hex: '#8a5a33' },
    { id: 'rich', label: 'খুব গাঢ়', hex: '#6b4423' }
  ];
  var HAIRSTYLES = [
    { id: 'short', label: 'ছোট চুল' },
    { id: 'side-part', label: 'সিঁথি করা' },
    { id: 'curly', label: 'কোঁকড়া চুল' },
    { id: 'spiky', label: 'খাড়া চুল' },
    { id: 'bun', label: 'খোঁপা' },
    { id: 'ponytail', label: 'ঝুঁটি (পোনিটেইল)' },
    { id: 'braid', label: 'বেণি' },
    { id: 'long', label: 'লম্বা চুল' },
    { id: 'bald', label: 'টাক' },
    { id: 'grey', label: 'পাকা চুল' }
  ];
  var HAIR_COLORS = ['#2b2118', '#000000', '#4a2c14', '#7c4a21', '#a16207', '#cbd5e1', '#ffffff'];
  var ACCENT_COLORS = ['#facc15', '#ffffff', '#0d9488', '#7c3aed', '#db2777', '#2563eb', '#dc2626', '#111827'];
  var ACCESSORIES = [
    { id: 'topi', label: '🕌 টুপি' },
    { id: 'tasbih', label: '📿 তসবি' },
    { id: 'glasses', label: '👓 চশমা' },
    { id: 'watch', label: '⌚ ঘড়ি' },
    { id: 'bag', label: '👜 ব্যাগ' }
  ];
  function skinHex(id) {
    var s = SKIN_TONES.filter(function (x) { return x.id === id; })[0];
    return s ? s.hex : '#d99e63';
  }
  /* Extra character fields with backward-compatible defaults. Old saved
     characters (no accessories/color2/hairColor) load unchanged. */
  function charExtras(c) {
    c = c || {};
    var acc = (c.accessories && typeof c.accessories === 'object') ? c.accessories : {};
    var skinKey = SKIN_TONES.some(function (s) { return s.id === c.skinKey; })
      ? c.skinKey
      : (SKIN_TONES.some(function (s) { return s.id === c.skin; }) ? c.skin : 'medium');
    var hair = HAIRSTYLES.some(function (h) { return h.id === c.hair; }) ? c.hair : 'short';
    return {
      skinKey: skinKey,
      skin: /^#[0-9a-fA-F]{6}$/.test(c.skin || '') ? c.skin : skinHex(skinKey),
      hair: hair,
      hairColor: /^#[0-9a-fA-F]{6}$/.test(c.hairColor || '') ? c.hairColor : '',
      color2: /^#[0-9a-fA-F]{6}$/.test(c.color2 || '') ? c.color2 : '',
      accessories: {
        topi: !!acc.topi, tasbih: !!acc.tasbih,
        glasses: !!(acc.glasses || c.glasses),
        watch: !!acc.watch, bag: !!acc.bag
      },
      glasses: !!(acc.glasses || c.glasses),
      cap: !!c.cap
    };
  }
  /* Builder extras panel. opts: { getChar()->custChar (mutated in place),
     onChange() }. Returns { refresh() } — call after setCustChar. */
  function mountBuilderExtras(el, opts) {
    if (!el) return null;
    injectStyles();
    opts = opts || {};
    el.classList.add('p35');
    function ch() {
      var c = opts.getChar && opts.getChar();
      if (!c) return null;
      var ex = charExtras(c);
      Object.keys(ex).forEach(function (k) { if (c[k] === undefined) c[k] = ex[k]; });
      if (!c.accessories) c.accessories = ex.accessories;
      return c;
    }
    function swatches(list, current, attr, titles) {
      return list.map(function (item, i) {
        var hex = typeof item === 'string' ? item : item.hex;
        var val = typeof item === 'string' ? item : item.id;
        var title = titles ? titles[i] : hex;
        return '<button type="button" class="p35-swatch' + (val === current ? ' on' : '')
          + '" data-p35b="' + attr + '" data-val="' + esc(val) + '" title="' + esc(title)
          + '" aria-label="' + esc(title) + '" style="background:' + hex + '"></button>';
      }).join('');
    }
    function render() {
      var c = ch();
      if (!c) { el.innerHTML = ''; return; }
      el.innerHTML =
        '<h3>🧑‍🎨 চরিত্র বিল্ডার — আরও অপশন</h3>'
        + '<label>গায়ের রঙ (৬টি টোন)</label><div class="p35-swatches">'
        + swatches(SKIN_TONES, c.skinKey, 'skin', SKIN_TONES.map(function (s) { return s.label; }))
        + '</div>'
        + '<div class="p35-row"><div><label>চুলের স্টাইল</label><select data-p35b="hair">'
        + HAIRSTYLES.map(function (h) {
            return '<option value="' + h.id + '"' + (h.id === c.hair ? ' selected' : '') + '>'
              + esc(h.label) + '</option>';
          }).join('')
        + '</select></div></div>'
        + '<label>চুলের রঙ</label><div class="p35-swatches">'
        + swatches(HAIR_COLORS, c.hairColor || '#2b2118', 'hairColor')
        + '</div>'
        + '<label>পোশাকের দ্বিতীয় রঙ (কিনারা/প্যানেল)</label><div class="p35-swatches">'
        + swatches(ACCENT_COLORS, c.color2, 'color2')
        + '<button type="button" class="p35-swatch' + (!c.color2 ? ' on' : '')
        + '" data-p35b="color2" data-val="" title="স্বয়ংক্রিয়" aria-label="স্বয়ংক্রিয় দ্বিতীয় রঙ"'
        + ' style="background:linear-gradient(135deg,#fff 45%,#dc2626 50%,#fff 55%)"></button>'
        + '</div>'
        + '<label>আনুষঙ্গিক (Accessories)</label><div>'
        + ACCESSORIES.map(function (a) {
            return '<label class="p35-check"><input type="checkbox" data-p35b="acc" data-val="'
              + a.id + '"' + (c.accessories[a.id] ? ' checked' : '') + '> ' + esc(a.label) + '</label>';
          }).join('')
        + '</div>'
        + '<p class="p35-muted">“আমার চরিত্রে সংরক্ষণ” করলে এই অপশনগুলোসহই সেভ হবে — '
        + 'কার্টুন স্টুডিও ২ আর ম্যাজিক স্টুডিও দুটোতেই একই চরিত্র পাবেন। পুরনো সেভ করা চরিত্রও আগের মতোই খুলবে।</p>';
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-p35b]');
      if (!b || b.tagName !== 'BUTTON') return;
      var c = ch(); if (!c) return;
      var kind = b.getAttribute('data-p35b'), val = b.getAttribute('data-val');
      if (kind === 'skin') { c.skinKey = val; c.skin = skinHex(val); }
      else if (kind === 'hairColor') c.hairColor = val;
      else if (kind === 'color2') c.color2 = val;
      else return;
      render();
      if (opts.onChange) opts.onChange();
    });
    el.addEventListener('change', function (e) {
      var t = e.target, kind = t.getAttribute && t.getAttribute('data-p35b');
      if (!kind) return;
      var c = ch(); if (!c) return;
      if (kind === 'hair') c.hair = t.value;
      else if (kind === 'acc') {
        c.accessories[t.getAttribute('data-val')] = t.checked;
        if (t.getAttribute('data-val') === 'glasses') c.glasses = t.checked;
      } else return;
      if (opts.onChange) opts.onChange();
    });
    render();
    return { refresh: render };
  }


  /* ================= 5) comic + card elements (worker 2) =================
     Original element pack drawn on canvas: speech/thought bubbles, comic
     burst stickers, price / rating-stars / countdown cards, lower-third
     name card, social handle card. Elements are plain data
     {id,type,x,y,scale,text,text2,color} with x/y as centre fractions of
     the frame, so old projects (no elements field) load unchanged and
     the same draw path serves preview + render in every host app. */
  var ELEMENT_TYPES = [
    { id: 'speech', label: '💬 কথা বেলুন', text: 'এখানে কথা লিখুন!', text2: '', textLabel: 'বেলুনের লেখা', text2Label: '', color: '#7c3aed' },
    { id: 'thought', label: '💭 ভাবনা বেলুন', text: 'হুম… ভাবছি!', text2: '', textLabel: 'ভাবনার লেখা', text2Label: '', color: '#0d9488' },
    { id: 'burst', label: '💥 কমিক বার্স্ট', text: 'ধামাকা!', text2: '', textLabel: 'বার্স্টের শব্দ (যেমন: ধামাকা! / ওয়াও! / সেরা অফার)', text2Label: '', color: '#dc2626' },
    { id: 'price', label: '🏷 দামের কার্ড', text: '৳৪৯৯', text2: 'আগে ৳৯৯৯ — আজই অর্ডার করুন', textLabel: 'দাম', text2Label: 'নিচের লাইন (পুরনো দাম / অফার)', color: '#7c3aed' },
    { id: 'stars', label: '⭐ রেটিং কার্ড', text: '৪.৯', text2: 'ক্রেতাদের রেটিং', textLabel: 'রেটিং (০–৫)', text2Label: 'নিচের লাইন', color: '#d97706' },
    { id: 'countdown', label: '⏳ কাউন্টডাউন কার্ড', text: 'অফার শেষ হতে বাকি', text2: '10', textLabel: 'উপরের লাইন', text2Label: 'শুরু কত সেকেন্ড থেকে গুনবে', color: '#dc2626' },
    { id: 'lower', label: '🎤 নামের কার্ড (লোয়ার-থার্ড)', text: 'নাম লিখুন', text2: 'পদবি / পরিচয়', textLabel: 'নাম', text2Label: 'পদবি / পরিচয়', color: '#0d9488' },
    { id: 'social', label: '📱 সোশ্যাল হ্যান্ডেল কার্ড', text: '@mojar_dhamaka_bd', text2: 'ফলো করুন', textLabel: 'হ্যান্ডেল (@সহ)', text2Label: 'নিচের লাইন', color: '#db2777' }
  ];
  var ELEMENT_BASE = { /* width/height in units of min(W,H), before scale */
    speech: [0.80, 0.36], thought: [0.76, 0.38], burst: [0.62, 0.62],
    price: [0.72, 0.40], stars: [0.78, 0.34], countdown: [0.66, 0.44],
    lower: [0.94, 0.30], social: [0.82, 0.30]
  };
  var elementSeq = 0;
  function elementType(id) {
    return ELEMENT_TYPES.filter(function (t) { return t.id === id; })[0] || ELEMENT_TYPES[0];
  }
  function makeElement(type, overrides) {
    var t = elementType(type);
    var el = {
      id: 'el' + Date.now().toString(36) + (++elementSeq) + Math.random().toString(36).slice(2, 6),
      type: t.id, x: 0.5, y: t.id === 'lower' ? 0.82 : 0.32,
      scale: 1, text: t.text, text2: t.text2, color: t.color
    };
    if (overrides) Object.keys(overrides).forEach(function (k) { el[k] = overrides[k]; });
    return el;
  }
  function normalizeElement(el) {
    if (!el || typeof el !== 'object') return null;
    var t = elementType(el.type);
    return {
      id: String(el.id || makeElement(t.id).id), type: t.id,
      x: clamp(parseFloat(el.x) || 0.5, 0.02, 0.98),
      y: clamp(parseFloat(el.y) || 0.32, 0.02, 0.98),
      scale: clamp(parseFloat(el.scale) || 1, 0.3, 2.6),
      text: el.text == null ? t.text : String(el.text),
      text2: el.text2 == null ? t.text2 : String(el.text2),
      color: /^#[0-9a-fA-F]{6}$/.test(el.color || '') ? el.color : t.color,
      motion: ['float', 'spin', 'bounce'].indexOf(el.motion) >= 0 ? el.motion : 'none'
    };
  }
  function normalizeElements(list) {
    if (!Array.isArray(list)) return [];
    return list.map(normalizeElement).filter(Boolean).slice(0, 24);
  }
  function elementBox(el, W, H) {
    var u = Math.min(W, H);
    var base = ELEMENT_BASE[el.type] || ELEMENT_BASE.speech;
    var w = base[0] * u * (el.scale || 1);
    var h = base[1] * u * (el.scale || 1);
    return { x: el.x * W - w / 2, y: el.y * H - h / 2, w: w, h: h, cx: el.x * W, cy: el.y * H };
  }
  function elementAt(elements, fx, fy, W, H) {
    var list = normalizeElements(elements);
    for (var i = list.length - 1; i >= 0; i--) {
      var b = elementBox(list[i], W, H);
      if (fx * W >= b.x && fx * W <= b.x + b.w && fy * H >= b.y && fy * H <= b.y + b.h) return list[i];
    }
    return null;
  }
  function elementHandleAt(el, fx, fy, W, H) {
    if (!el) return false;
    var b = elementBox(el, W, H);
    var r = Math.max(16, Math.min(W, H) * 0.035);
    return Math.abs(fx * W - (b.x + b.w)) <= r && Math.abs(fy * H - (b.y + b.h)) <= r;
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function wrapLines(ctx, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.slice(0, maxLines || 3);
  }
  function drawWrapped(ctx, text, cx, cy, maxW, fontPx, maxLines) {
    var lines = wrapLines(ctx, text, maxW, maxLines);
    var lh = fontPx * 1.22;
    var y = cy - (lines.length - 1) * lh / 2;
    lines.forEach(function (ln) { ctx.fillText(ln, cx, y); y += lh; });
    return lines.length;
  }
  function parseBnNumber(s) {
    var str = String(s == null ? '' : s).replace(/[০-৯]/g, function (d) { return BN.indexOf(d); });
    var m = str.match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  var EL_FONT = '"Hind Siliguri", system-ui, sans-serif';
  function drawElement(ctx, el, W, H, t) {
    var b = elementBox(el, W, H);
    var u = Math.min(W, H) / 720;
    var accent = el.color || '#7c3aed';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(2,6,23,0.35)';
    ctx.shadowBlur = 14 * u;
    ctx.shadowOffsetY = 5 * u;
    if (el.type === 'speech' || el.type === 'thought') {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, 4 * u);
      if (el.type === 'speech') {
        rr(ctx, b.x, b.y, b.w, b.h, 34 * u); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.beginPath(); /* tail */
        ctx.moveTo(b.x + b.w * 0.30, b.y + b.h - 2);
        ctx.lineTo(b.x + b.w * 0.22, b.y + b.h + 44 * u);
        ctx.lineTo(b.x + b.w * 0.46, b.y + b.h - 2);
        ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(b.cx, b.cy, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        [[0.30, 1.06, 17], [0.22, 1.22, 11], [0.16, 1.34, 7]].forEach(function (c) {
          ctx.beginPath();
          ctx.arc(b.x + b.w * c[0], b.y + b.h * c[1], c[2] * u, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
        });
      }
      ctx.fillStyle = '#1e293b';
      var fs = Math.max(17, 40 * u * (el.scale || 1));
      ctx.font = '700 ' + fs + 'px ' + EL_FONT;
      drawWrapped(ctx, el.text, b.cx, b.cy, b.w * 0.82, fs, 3);
    } else if (el.type === 'burst') {
      var spikes = 14, R = b.w / 2, r2 = R * 0.74;
      ctx.beginPath();
      for (var i = 0; i < spikes * 2; i++) {
        var ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        var rad = i % 2 === 0 ? R : r2;
        var px = b.cx + Math.cos(ang) * rad, py = b.cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#facc15'; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = accent; ctx.lineWidth = Math.max(2, 5 * u); ctx.stroke();
      ctx.fillStyle = accent;
      var bfs = Math.max(18, 52 * u * (el.scale || 1));
      ctx.font = '800 ' + bfs + 'px ' + EL_FONT;
      drawWrapped(ctx, el.text, b.cx, b.cy, b.w * 0.66, bfs, 3);
    } else if (el.type === 'price') {
      var g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
      g.addColorStop(0, accent); g.addColorStop(1, '#0d9488');
      rr(ctx, b.x, b.y, b.w, b.h, 30 * u); ctx.fillStyle = g; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(2, 3 * u);
      rr(ctx, b.x + 7 * u, b.y + 7 * u, b.w - 14 * u, b.h - 14 * u, 24 * u); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      var pfs = Math.max(22, 74 * u * (el.scale || 1));
      ctx.font = '800 ' + pfs + 'px ' + EL_FONT;
      ctx.fillText(el.text || '', b.cx, b.cy - (el.text2 ? b.h * 0.14 : 0));
      if (el.text2) {
        ctx.font = '600 ' + Math.max(14, 30 * u * (el.scale || 1)) + 'px ' + EL_FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        drawWrapped(ctx, el.text2, b.cx, b.cy + b.h * 0.27, b.w * 0.88,
          Math.max(14, 30 * u * (el.scale || 1)), 2);
      }
    } else if (el.type === 'stars') {
      rr(ctx, b.x, b.y, b.w, b.h, 28 * u);
      ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      var rating = parseBnNumber(el.text);
      if (isNaN(rating)) rating = 5;
      rating = clamp(rating, 0, 5);
      var sfs = Math.max(24, 66 * u * (el.scale || 1));
      ctx.font = '700 ' + sfs + 'px ' + EL_FONT;
      var stars = '★★★★★';
      var sw = ctx.measureText(stars).width;
      ctx.fillStyle = 'rgba(148,163,184,0.55)';
      ctx.fillText(stars, b.cx - b.w * 0.10, b.cy - b.h * 0.10);
      ctx.save();
      ctx.beginPath();
      ctx.rect(b.cx - b.w * 0.10 - sw / 2, b.y, sw * rating / 5, b.h);
      ctx.clip();
      ctx.fillStyle = '#facc15';
      ctx.fillText(stars, b.cx - b.w * 0.10, b.cy - b.h * 0.10);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.max(20, 52 * u * (el.scale || 1)) + 'px ' + EL_FONT;
      ctx.fillText(bnNum(rating.toFixed(1)), b.cx + b.w * 0.36, b.cy - b.h * 0.10);
      if (el.text2) {
        ctx.font = '600 ' + Math.max(14, 28 * u * (el.scale || 1)) + 'px ' + EL_FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText(el.text2, b.cx, b.cy + b.h * 0.30);
      }
    } else if (el.type === 'countdown') {
      rr(ctx, b.x, b.y, b.w, b.h, 30 * u);
      ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = accent; ctx.lineWidth = Math.max(2, 4 * u);
      rr(ctx, b.x, b.y, b.w, b.h, 30 * u); ctx.stroke();
      var start = parseBnNumber(el.text2);
      if (isNaN(start) || start <= 0) start = 10;
      var remain = Math.max(0, Math.ceil(start - (t || 0)));
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '700 ' + Math.max(15, 32 * u * (el.scale || 1)) + 'px ' + EL_FONT;
      drawWrapped(ctx, el.text, b.cx, b.cy - b.h * 0.30, b.w * 0.88,
        Math.max(15, 32 * u * (el.scale || 1)), 2);
      ctx.fillStyle = '#facc15';
      ctx.font = '800 ' + Math.max(30, 96 * u * (el.scale || 1)) + 'px ' + EL_FONT;
      ctx.fillText(bnNum(remain), b.cx, b.cy + b.h * 0.16);
    } else if (el.type === 'lower') {
      rr(ctx, b.x, b.y, b.w, b.h, 18 * u);
      ctx.fillStyle = 'rgba(15,23,42,0.86)'; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = accent;
      ctx.fillRect(b.x, b.y + 10 * u, Math.max(6, 12 * u), b.h - 20 * u);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.max(18, 44 * u * (el.scale || 1)) + 'px ' + EL_FONT;
      ctx.fillText(el.text || '', b.x + 34 * u, b.cy - (el.text2 ? b.h * 0.18 : 0), b.w - 52 * u);
      if (el.text2) {
        ctx.font = '600 ' + Math.max(14, 29 * u * (el.scale || 1)) + 'px ' + EL_FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText(el.text2, b.x + 34 * u, b.cy + b.h * 0.24, b.w - 52 * u);
      }
    } else if (el.type === 'social') {
      var sg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
      sg.addColorStop(0, accent); sg.addColorStop(1, '#7c3aed');
      rr(ctx, b.x, b.y, b.w, b.h, b.h / 2); ctx.fillStyle = sg; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.max(17, 40 * u * (el.scale || 1)) + 'px ' + EL_FONT;
      ctx.fillText(el.text || '', b.cx, b.cy - (el.text2 ? b.h * 0.16 : 0), b.w * 0.9);
      if (el.text2) {
        ctx.font = '600 ' + Math.max(13, 26 * u * (el.scale || 1)) + 'px ' + EL_FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillText(el.text2, b.cx, b.cy + b.h * 0.26);
      }
    }
    ctx.restore();
  }
  /* t = seconds inside the scene (countdown). opts.selectedId draws the
     editing outline + resize handle — preview only; render/snapshot
     callers must not pass it. */
  function drawElements(ctx, W, H, elements, t, opts) {
    var list = normalizeElements(elements);
    list.forEach(function (el) {
      if (!el.motion || el.motion === 'none') { drawElement(ctx, el, W, H, t || 0); return; }
      var b = elementBox(el, W, H);
      ctx.save();
      ctx.translate(b.cx, b.cy);
      if (el.motion === 'float') ctx.translate(0, Math.sin((t || 0) * 2.2) * b.h * 0.12);
      else if (el.motion === 'spin') ctx.rotate((t || 0) * 1.6);
      else if (el.motion === 'bounce') ctx.translate(0, -Math.abs(Math.sin((t || 0) * 3.4)) * b.h * 0.22);
      ctx.translate(-b.cx, -b.cy);
      drawElement(ctx, el, W, H, t || 0);
      ctx.restore();
    });
    if (opts && opts.selectedId) {
      var sel = list.filter(function (e) { return e.id === opts.selectedId; })[0];
      if (sel) {
        var b = elementBox(sel, W, H);
        var u = Math.min(W, H) / 720;
        ctx.save();
        ctx.strokeStyle = '#ff2d78';
        ctx.lineWidth = Math.max(2, 3 * u);
        ctx.setLineDash([10 * u, 7 * u]);
        ctx.strokeRect(b.x - 6 * u, b.y - 6 * u, b.w + 12 * u, b.h + 12 * u);
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff2d78';
        var hs = Math.max(14, 22 * u);
        ctx.fillRect(b.x + b.w - hs / 2, b.y + b.h - hs / 2, hs, hs);
        ctx.restore();
      }
    }
    return list.length;
  }
  /* Element editor panel. opts: { getElements()->array (mutated in
     place), onChange(), getSelectedId(), setSelectedId(id), title }.
     Dragging/resizing on the stage is the host's job (pointer events on
     its preview canvas); this panel adds/edits/deletes. */
  function mountElementEditor(el, opts) {
    if (!el) return null;
    injectStyles();
    opts = opts || {};
    el.classList.add('p35');
    function elements() {
      var list = opts.getElements && opts.getElements();
      return Array.isArray(list) ? list : [];
    }
    function selected() {
      var id = opts.getSelectedId && opts.getSelectedId();
      return elements().filter(function (e) { return e.id === id; })[0] || null;
    }
    function changed() { if (opts.onChange) opts.onChange(); }
    function render() {
      var list = elements();
      var sel = selected();
      var selType = sel ? elementType(sel.type) : null;
      el.innerHTML =
        '<h3>' + esc(opts.title || '🧩 কমিক ও কার্ড এলিমেন্ট') + '</h3>'
        + '<p class="p35-muted">এলিমেন্ট যোগ করে প্রিভিউতে টেনে (drag) জায়গা বদলান, '
        + 'কোণার গোলাপি হাতল টেনে বা নিচের স্লাইডারে আকার বদলান। প্রিভিউ আর রেন্ডার — দুটোতেই দেখাবে।</p>'
        + '<div class="p35-elgrid">'
        + ELEMENT_TYPES.map(function (t) {
            return '<button type="button" class="p35-elbtn" data-p35el-add="' + t.id + '">'
              + esc(t.label) + '</button>';
          }).join('')
        + '</div>'
        + (list.length
          ? '<div class="p35-elchips">' + list.map(function (e, i) {
              return '<button type="button" class="p35-elchip' + (sel && e.id === sel.id ? ' on' : '')
                + '" data-p35el-pick="' + esc(e.id) + '">' + bnNum(i + 1) + '. '
                + esc(elementType(e.type).label) + '</button>';
            }).join('') + '</div>'
          : '<p class="p35-muted">এখনো কোনো এলিমেন্ট নেই।</p>')
        + (sel
          ? '<label>' + esc(selType.textLabel) + '</label>'
            + '<input type="text" data-p35el="text" value="' + esc(sel.text) + '">'
            + (selType.text2Label
              ? '<label>' + esc(selType.text2Label) + '</label>'
                + '<input type="text" data-p35el="text2" value="' + esc(sel.text2) + '">'
              : '')
            + '<div class="p35-row"><div><label>আকার: <span data-p35el="scaleVal">'
            + bnNum(Math.round((sel.scale || 1) * 100)) + '</span>%</label>'
            + '<input type="range" min="40" max="220" step="5" data-p35el="scale" value="'
            + Math.round((sel.scale || 1) * 100) + '"></div>'
            + '<div style="flex:0 1 90px"><label>রঙ</label>'
            + '<input type="color" data-p35el="color" value="' + esc(sel.color) + '" '
            + 'style="width:100%;height:38px;padding:2px"></div></div>'
            + '<div class="p35-row" style="align-items:center">'
            + '<button type="button" class="p35-btn" data-p35el="dup">⧉ নকল করুন</button>'
            + '<button type="button" class="p35-btn p35-btn-red" data-p35el="del">🗑 এলিমেন্ট মুছুন</button>'
            + '</div>'
          : '');
    }
    el.addEventListener('click', function (e) {
      var add = e.target.closest('[data-p35el-add]');
      var pick = e.target.closest('[data-p35el-pick]');
      var act = e.target.closest('[data-p35el]');
      if (add) {
        var list = elements();
        if (!Array.isArray(list)) return;
        var ne = makeElement(add.getAttribute('data-p35el-add'));
        /* stagger repeated adds so they do not stack invisibly */
        ne.x = clamp(0.5 + (list.length % 3 - 1) * 0.08, 0.1, 0.9);
        ne.y = clamp(ne.y + (list.length % 3) * 0.05, 0.08, 0.92);
        list.push(ne);
        if (opts.setSelectedId) opts.setSelectedId(ne.id);
        render(); changed();
        return;
      }
      if (pick) {
        if (opts.setSelectedId) opts.setSelectedId(pick.getAttribute('data-p35el-pick'));
        render(); changed();
        return;
      }
      if (act && act.tagName === 'BUTTON') {
        var sel = selected();
        if (!sel) return;
        var kind = act.getAttribute('data-p35el');
        var list2 = elements();
        if (kind === 'del') {
          var idx = list2.indexOf(sel);
          if (idx >= 0) list2.splice(idx, 1);
          if (opts.setSelectedId) opts.setSelectedId(list2.length ? list2[list2.length - 1].id : '');
        } else if (kind === 'dup') {
          var copy = normalizeElement(JSON.parse(JSON.stringify(sel)));
          copy.id = makeElement(sel.type).id;
          copy.x = clamp(copy.x + 0.06, 0.05, 0.95);
          copy.y = clamp(copy.y + 0.06, 0.05, 0.95);
          list2.push(copy);
          if (opts.setSelectedId) opts.setSelectedId(copy.id);
        } else return;
        render(); changed();
      }
    });
    el.addEventListener('input', function (e) {
      var t = e.target;
      var kind = t.getAttribute && t.getAttribute('data-p35el');
      if (!kind) return;
      var sel = selected();
      if (!sel) return;
      if (kind === 'text') sel.text = t.value;
      else if (kind === 'text2') sel.text2 = t.value;
      else if (kind === 'color') sel.color = t.value;
      else if (kind === 'scale') {
        sel.scale = clamp((parseInt(t.value, 10) || 100) / 100, 0.3, 2.6);
        var lab = el.querySelector('[data-p35el="scaleVal"]');
        if (lab) lab.textContent = bnNum(Math.round(sel.scale * 100));
      } else return;
      changed();
    });
    render();
    return { refresh: render };
  }

  /* ================= 2) background removal (worker 2) =================
     Free, fully in-browser, no model download: colour-key (chroma)
     removal. The background colour is sampled from the four corners
     (or clicked by the user); only background-coloured pixels CONNECTED
     to the image border are made transparent (flood fill), so a subject
     part that happens to share the background colour but is enclosed
     stays. Tolerance = how far a colour may be from the key; feather =
     softness of the edge band. Honest limit (labelled in UI): works
     best on a plain, even background — busy backgrounds will leave
     patches. No CDN segmentation model: those are tens of MB on first
     load and cannot run offline, which breaks this app's free/offline
     promise; chroma is instant and verifiable. */
  function estimateBgColor(canvas) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var patch = Math.max(2, Math.min(12, Math.floor(Math.min(W, H) / 20)));
    var corners = [[0, 0], [W - patch, 0], [0, H - patch], [W - patch, H - patch]];
    var samples = corners.map(function (c) {
      var d = ctx.getImageData(c[0], c[1], patch, patch).data;
      var r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      return [r / n, g / n, b / n];
    });
    /* median-ish: pick the sample closest to the average of all four */
    var avg = [0, 1, 2].map(function (k) {
      return samples.reduce(function (s, x) { return s + x[k]; }, 0) / samples.length;
    });
    var best = samples[0], bestD = Infinity;
    samples.forEach(function (s) {
      var d = Math.pow(s[0] - avg[0], 2) + Math.pow(s[1] - avg[1], 2) + Math.pow(s[2] - avg[2], 2);
      if (d < bestD) { bestD = d; best = s; }
    });
    return { r: Math.round(best[0]), g: Math.round(best[1]), b: Math.round(best[2]) };
  }
  /* srcCanvas -> new canvas with transparent background.
     opts: { tolerance 0..100 (default 32), feather 0..100 (default 35),
             keyColor {r,g,b} (default: sampled from corners) } */
  function removeBackgroundCanvas(srcCanvas, opts) {
    opts = opts || {};
    var tol = clamp(parseFloat(opts.tolerance == null ? 32 : opts.tolerance), 0, 100);
    var fea = clamp(parseFloat(opts.feather == null ? 35 : opts.feather), 0, 100);
    var inner = 6 + tol * 1.15;          /* fully transparent below this distance */
    var band = 4 + fea * 0.95;           /* soft edge band width */
    var outer = inner + band;
    var W = srcCanvas.width, H = srcCanvas.height;
    var out = document.createElement('canvas');
    out.width = W; out.height = H;
    var ctx = out.getContext('2d');
    ctx.drawImage(srcCanvas, 0, 0);
    var img = ctx.getImageData(0, 0, W, H);
    var d = img.data;
    var key = opts.keyColor || estimateBgColor(srcCanvas);
    var n = W * H;
    var dist = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var dr = d[i * 4] - key.r, dg = d[i * 4 + 1] - key.g, db = d[i * 4 + 2] - key.b;
      dist[i] = Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
    }
    /* flood fill from the border through background-like pixels */
    var seen = new Uint8Array(n);
    var stack = new Int32Array(n);
    var sp = 0;
    function push(idx) {
      if (!seen[idx] && dist[idx] < outer) { seen[idx] = 1; stack[sp++] = idx; }
    }
    for (var x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
    for (var y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (sp > 0) {
      var cur = stack[--sp];
      var cx = cur % W, cy = (cur - cx) / W;
      if (cx > 0) push(cur - 1);
      if (cx < W - 1) push(cur + 1);
      if (cy > 0) push(cur - W);
      if (cy < H - 1) push(cur + W);
    }
    var removed = 0;
    for (var p = 0; p < n; p++) {
      if (!seen[p]) continue;
      var f;
      if (dist[p] <= inner) f = 0;
      else {
        var k = (dist[p] - inner) / band;
        f = k * k * (3 - 2 * k); /* smoothstep */
      }
      var a0 = d[p * 4 + 3] / 255;
      var a = a0 * f;
      if (a < a0) removed++;
      if (a > 0.02 && a < 0.98) {
        /* un-mix the key colour out of semi-transparent edge pixels */
        var mix = 1 - f;
        d[p * 4] = clamp(Math.round((d[p * 4] - key.r * mix) / Math.max(f, 0.05)), 0, 255);
        d[p * 4 + 1] = clamp(Math.round((d[p * 4 + 1] - key.g * mix) / Math.max(f, 0.05)), 0, 255);
        d[p * 4 + 2] = clamp(Math.round((d[p * 4 + 2] - key.b * mix) / Math.max(f, 0.05)), 0, 255);
      }
      d[p * 4 + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0);
    out._p35KeyColor = key;
    out._p35RemovedRatio = n ? removed / n : 0;
    return out;
  }
  function canvasFromImageSource(source, maxDim) {
    maxDim = maxDim || 1600;
    return new Promise(function (resolve, reject) {
      function fromImg(img) {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) { reject(new Error('ছবিটি পড়া যায়নি।')); return; }
        var f = Math.min(1, maxDim / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * f));
        cv.height = Math.max(1, Math.round(h * f));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv);
      }
      if (source && source.tagName === 'CANVAS') {
        var f2 = Math.min(1, maxDim / Math.max(source.width, source.height));
        if (f2 >= 1) { resolve(source); return; }
        var cv2 = document.createElement('canvas');
        cv2.width = Math.round(source.width * f2);
        cv2.height = Math.round(source.height * f2);
        cv2.getContext('2d').drawImage(source, 0, 0, cv2.width, cv2.height);
        resolve(cv2);
        return;
      }
      var url = null;
      if (typeof source === 'string') url = source;
      else if (source && typeof Blob !== 'undefined' && source instanceof Blob) url = URL.createObjectURL(source);
      else { reject(new Error('ছবি পাওয়া যায়নি।')); return; }
      var im = new Image();
      im.onload = function () { fromImg(im); if (url.indexOf('blob:') === 0) URL.revokeObjectURL(url); };
      im.onerror = function () { reject(new Error('ছবিটি পড়া যায়নি।')); };
      im.src = url;
    });
  }
  /* Background-remover panel. opts: { onUseScene(blob, sceneValue)
     -> Promise|string, getSceneOptions()->[{value,label}] (optional),
     useLabel }. Returns { setImageSource, process, getResultCanvas,
     refreshScenes }. */
  function mountBgRemover(el, opts) {
    if (!el) return null;
    injectStyles();
    opts = opts || {};
    el.classList.add('p35');
    el.innerHTML =
      '<h3>🪄 ব্যাকগ্রাউন্ড সরান (ছবি কাটআউট)</h3>'
      + '<p class="p35-muted">পণ্য বা মানুষের ছবি দিন — পেছনের রঙ সরিয়ে স্বচ্ছ (transparent) PNG বানানো হবে, '
      + 'সম্পূর্ণ ফ্রি ও ব্রাউজারেই (কোনো আপলোড/মডেল ডাউনলোড নেই)। '
      + '<b>সৎ সীমা:</b> একরঙা/সাধারণ পেছনের ছবিতে সবচেয়ে ভালো কাজ করে; ব্যস্ত পেছন (গাছপালা, ভিড়) হলে '
      + 'কিছু অংশ থেকে যেতে পারে — টলারেন্স বাড়িয়ে/কমিয়ে মিলিয়ে নিন। আসল ছবিতে পেছনের রঙে ক্লিক করলেও সেই রঙ ধরা হবে।</p>'
      + '<div class="p35-row" style="align-items:center">'
      + '<label class="p35-btn" style="cursor:pointer;display:inline-block">⬆ ছবি বাছুন'
      + '<input type="file" accept="image/*" data-p35bg="file" hidden></label>'
      + '<span class="p35-muted" data-p35bg="fileName">কোনো ছবি বাছা হয়নি</span></div>'
      + '<div class="p35-bgpreviews">'
      + '<figure><canvas data-p35bg="orig" width="320" height="240"></canvas>'
      + '<figcaption>আসল ছবি (পেছনের রঙে ক্লিক করে বাছুন)</figcaption></figure>'
      + '<figure><canvas data-p35bg="result" class="p35-checker" width="320" height="240"></canvas>'
      + '<figcaption>কাটআউট (চেকারবোর্ড = স্বচ্ছ অংশ)</figcaption></figure>'
      + '</div>'
      + '<div class="p35-row">'
      + '<div><label>টলারেন্স (কতটা রঙ সরবে): <span data-p35bg="tolVal"></span></label>'
      + '<input type="range" min="0" max="100" step="1" value="32" data-p35bg="tol"></div>'
      + '<div><label>কিনারা নরম (feather): <span data-p35bg="feaVal"></span></label>'
      + '<input type="range" min="0" max="100" step="1" value="35" data-p35bg="fea"></div>'
      + '</div>'
      + (opts.getSceneOptions
        ? '<div class="p35-row"><div><label>কোন দৃশ্যে বসাবেন</label>'
          + '<select data-p35bg="scene"></select></div></div>'
        : '')
      + '<div class="p35-row" style="align-items:center">'
      + '<button type="button" class="p35-btn" data-p35bg="download" disabled>⬇ স্বচ্ছ PNG ডাউনলোড</button>'
      + '<button type="button" class="p35-btn" data-p35bg="use" disabled>'
      + esc(opts.useLabel || '🎬 দৃশ্যে বসান') + '</button>'
      + '<button type="button" class="p35-btn p35-btn-ghost" data-p35bg="resetKey" disabled>↻ রঙ অটো ধরুন</button>'
      + '</div>'
      + '<div class="p35-status" data-p35bg="status" role="status"></div>';
    function q(name) { return el.querySelector('[data-p35bg="' + name + '"]'); }
    var srcCanvas = null, resultCanvas = null, keyColor = null, debounce = null;
    function status(msg, kind) {
      var st = q('status');
      st.textContent = msg || '';
      st.className = 'p35-status' + (kind ? ' ' + kind : '');
    }
    function refreshScenes() {
      var sel = q('scene');
      if (!sel || !opts.getSceneOptions) return;
      var cur = sel.value;
      var list = opts.getSceneOptions() || [];
      sel.innerHTML = list.length
        ? list.map(function (o) {
            return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
          }).join('')
        : '<option value="">(আগে দৃশ্য বানান)</option>';
      if (cur && list.some(function (o) { return String(o.value) === cur; })) sel.value = cur;
    }
    function drawInto(canvasEl, src) {
      canvasEl.width = src.width; canvasEl.height = src.height;
      canvasEl.getContext('2d').clearRect(0, 0, src.width, src.height);
      canvasEl.getContext('2d').drawImage(src, 0, 0);
    }
    function process() {
      if (!srcCanvas) return null;
      resultCanvas = removeBackgroundCanvas(srcCanvas, {
        tolerance: parseInt(q('tol').value, 10),
        feather: parseInt(q('fea').value, 10),
        keyColor: keyColor || undefined
      });
      drawInto(q('result'), resultCanvas);
      q('download').disabled = false;
      q('use').disabled = false;
      q('resetKey').disabled = !keyColor;
      var pct = Math.round((resultCanvas._p35RemovedRatio || 0) * 100);
      status('✅ ব্যাকগ্রাউন্ড সরানো হয়েছে — ছবির প্রায় ' + bnNum(pct)
        + '% স্বচ্ছ হয়েছে। কিনারা ঠিক না লাগলে টলারেন্স/ফেদার বদলান।', 'ok');
      return resultCanvas;
    }
    function schedule() {
      q('tolVal').textContent = bnNum(q('tol').value);
      q('feaVal').textContent = bnNum(q('fea').value);
      clearTimeout(debounce);
      debounce = setTimeout(process, 120);
    }
    function setImageSource(source, name) {
      return canvasFromImageSource(source, 1600).then(function (cv) {
        srcCanvas = cv;
        keyColor = null;
        drawInto(q('orig'), cv);
        if (name) q('fileName').textContent = name;
        process();
        return resultCanvas;
      }).catch(function (e) {
        status('❌ ' + (e.message || e), 'err');
        throw e;
      });
    }
    q('file').addEventListener('change', function () {
      var f = q('file').files && q('file').files[0];
      if (f) setImageSource(f, f.name).catch(function () {});
    });
    q('tol').addEventListener('input', schedule);
    q('fea').addEventListener('input', schedule);
    q('orig').addEventListener('click', function (ev) {
      if (!srcCanvas) return;
      var rect = q('orig').getBoundingClientRect();
      var x = Math.floor((ev.clientX - rect.left) / rect.width * srcCanvas.width);
      var y = Math.floor((ev.clientY - rect.top) / rect.height * srcCanvas.height);
      x = clamp(x, 0, srcCanvas.width - 1); y = clamp(y, 0, srcCanvas.height - 1);
      var d = srcCanvas.getContext('2d').getImageData(x, y, 1, 1).data;
      keyColor = { r: d[0], g: d[1], b: d[2] };
      process();
      status('🎯 ক্লিক করা রঙটাই ব্যাকগ্রাউন্ড ধরা হয়েছে। অটোতে ফিরতে “রঙ অটো ধরুন” চাপুন।', 'ok');
    });
    q('resetKey').addEventListener('click', function () { keyColor = null; process(); });
    function resultBlob() {
      return new Promise(function (resolve, reject) {
        if (!resultCanvas) { reject(new Error('আগে ছবি বাছুন।')); return; }
        resultCanvas.toBlob(function (blob) {
          if (blob) resolve(blob); else reject(new Error('PNG বানানো যায়নি।'));
        }, 'image/png');
      });
    }
    q('download').addEventListener('click', function () {
      resultBlob().then(function (blob) {
        downloadBlob(blob, 'munajat-cutout.png');
        status('✅ স্বচ্ছ PNG ডাউনলোড হয়েছে।', 'ok');
      }).catch(function (e) { status('❌ ' + e.message, 'err'); });
    });
    q('use').addEventListener('click', function () {
      if (!opts.onUseScene) return;
      var btn = q('use');
      btn.disabled = true;
      resultBlob().then(function (blob) {
        return opts.onUseScene(blob, q('scene') ? q('scene').value : '');
      }).then(function (msg) {
        status('✅ ' + (typeof msg === 'string' && msg ? msg : 'দৃশ্যে বসানো হয়েছে।'), 'ok');
      }).catch(function (e) {
        status('❌ ' + (e && e.message ? e.message : e), 'err');
      }).then(function () { btn.disabled = false; });
    });
    q('tolVal').textContent = bnNum(q('tol').value);
    q('feaVal').textContent = bnNum(q('fea').value);
    refreshScenes();
    return {
      setImageSource: setImageSource, process: process,
      getResultCanvas: function () { return resultCanvas; },
      getSourceCanvas: function () { return srcCanvas; },
      refreshScenes: refreshScenes
    };
  }

  /* ================= 9) AI ad from prompt (worker 2) =================
     Prompt/schema/parser shared; the host app owns the Gemini BYOK call
     and the copy-paste handoff, and turns the parsed ad into scenes. */
  var AD_PRESETS = [
    { id: 'eid', label: '🌙 ঈদ অফার', prompt: 'ঈদ উপলক্ষে আমাদের পাঞ্জাবি কালেকশনে বিশেষ অফার — নতুন ডিজাইন, আরামদায়ক কাপড়, পরিবারের সবার জন্য। দাম ও অর্ডারের তথ্য আকর্ষণীয়ভাবে দেখাও।' },
    { id: 'flash', label: '⚡ ফ্ল্যাশ সেল', prompt: 'আজকের ফ্ল্যাশ সেল — মাত্র কয়েক ঘণ্টার জন্য বড় ছাড়! স্টক সীমিত, দেরি না করে এখনই অর্ডার করুন।' },
    { id: 'restaurant', label: '🍛 রেস্টুরেন্ট ডিল', prompt: 'আমাদের রেস্টুরেন্টের আজকের স্পেশাল ডিল — গরম গরম বিরিয়ানি ও কাবাব, পরিবার নিয়ে খাওয়ার মতো অফার, হোম ডেলিভারিও আছে।' },
    { id: 'gadget', label: '🎧 গ্যাজেট প্রোমো', prompt: 'নতুন ওয়্যারলেস ইয়ারবাড — লম্বা ব্যাটারি, পরিষ্কার সাউন্ড, সাশ্রয়ী দাম। তরুণদের জন্য আকর্ষণীয় বিজ্ঞাপন বানাও।' }
  ];
  function buildAdPrompt(opts) {
    opts = opts || {};
    var format = opts.format || '9:16';
    var duration = parseInt(opts.duration, 10) || 30;
    return [
      'তুমি বাংলা বিজ্ঞাপন ভিডিওর স্ক্রিপ্ট লেখক। নিচের প্রম্পট দিয়ে একটি সম্পূর্ণ পণ্য-প্রোমো বিজ্ঞাপনের পরিকল্পনা বানাও।',
      '',
      'বিজ্ঞাপনের প্রম্পট: ' + (opts.prompt || ''),
      'ভিডিওর আকার: ' + format + ', মোট দৈর্ঘ্য: প্রায় ' + duration + ' সেকেন্ড',
      '',
      'নিয়ম:',
      '- পরিবার-বান্ধব পরিষ্কার ভাষা; মিথ্যা/অতিরঞ্জিত দাবি নয়, ধর্ম নিয়ে ঠাট্টা নয়।',
      '- প্রথম দৃশ্যেই আকর্ষণ (headline), মাঝে সুবিধা ও দাম/অফার, শেষে স্পষ্ট কেনার আহ্বান (CTA)।',
      '- দাম প্রম্পটে না থাকলে যুক্তিসংগত উদাহরণ দাম দাও এবং offer-এ তা উল্লেখ করো।',
      '- প্রতিটি দৃশ্যের narration ছোট ও প্রাণবন্ত (ভয়েসে পড়া হবে); visual-এ দৃশ্যের ছবির বর্ণনা।',
      '- মোট দৃশ্যের duration যোগ করে প্রায় ' + duration + ' সেকেন্ড হবে।',
      '',
      'শুধু নিচের JSON ফরম্যাটে উত্তর দাও — ভূমিকা, ব্যাখ্যা বা code fence দিও না:',
      '{',
      '  "title": "বিজ্ঞাপনের শিরোনাম",',
      '  "headline": "প্রথম দৃশ্যের বড় আকর্ষণ লাইন",',
      '  "price": "৳৪৯৯",',
      '  "oldPrice": "৳৯৯৯",',
      '  "offer": "অফারের সংক্ষিপ্ত বর্ণনা",',
      '  "cta": "এখনই অর্ডার করুন",',
      '  "scenes": [',
      '    { "headline": "দৃশ্যের বড় লেখা", "narration": "ভয়েসে যা বলা হবে",',
      '      "dialogue": [{ "speaker": "দোকানদার", "text": "সংলাপ" }],',
      '      "visual": "দৃশ্যের জায়গা ও ছবির বর্ণনা", "duration": 5, "caption": "পর্দায় দেখানোর লেখা" }',
      '  ]',
      '}'
    ].join('\n');
  }
  function adStr(v) { return v == null ? '' : String(v).trim(); }
  function normalizeAdScene(sc) {
    if (!sc || typeof sc !== 'object') return null;
    var dialogue = [];
    if (Array.isArray(sc.dialogue)) {
      dialogue = sc.dialogue.map(function (d) {
        if (typeof d === 'string') return { speaker: '', text: d.trim() };
        return { speaker: adStr(d && d.speaker), text: adStr(d && d.text) };
      }).filter(function (d) { return d.text; });
    }
    var out = {
      headline: adStr(sc.headline || sc.title),
      narration: adStr(sc.narration || sc.voiceover || sc.text),
      dialogue: dialogue,
      visual: adStr(sc.visual || sc.imagePrompt || sc.description || sc.scene),
      duration: clamp(parseFloat(sc.duration || sc.seconds) || 5, 2, 20),
      caption: adStr(sc.caption || sc.headline || sc.title)
    };
    if (!out.headline && !out.narration && !out.dialogue.length && !out.visual) return null;
    return out;
  }
  function normalizeAd(data) {
    if (!data || typeof data !== 'object') return null;
    var rawScenes = data.scenes || data.sceneList || data.scene_list || [];
    var scenes = (Array.isArray(rawScenes) ? rawScenes : []).map(normalizeAdScene).filter(Boolean);
    var ad = {
      title: adStr(data.title),
      headline: adStr(data.headline || data.hook),
      price: adStr(data.price),
      oldPrice: adStr(data.oldPrice || data.old_price || data.regularPrice),
      offer: adStr(data.offer || data.discount),
      cta: adStr(data.cta || data.callToAction || data.call_to_action),
      scenes: scenes
    };
    if (!ad.scenes.length && (ad.headline || ad.price || ad.cta)) {
      /* headline-only answers still become a usable 3-scene ad */
      ad.scenes = [
        { headline: ad.headline, narration: ad.headline, dialogue: [], visual: 'পণ্যের আকর্ষণীয় উপস্থাপনা', duration: 5, caption: ad.headline },
        { headline: ad.offer || ad.price, narration: (ad.offer ? ad.offer + '। ' : '') + (ad.price ? 'মাত্র ' + ad.price + '।' : ''), dialogue: [], visual: 'দোকানে পণ্য দেখানো হচ্ছে', duration: 5, caption: ad.price },
        { headline: ad.cta, narration: ad.cta, dialogue: [], visual: 'খুশি ক্রেতা পণ্য হাতে', duration: 5, caption: ad.cta }
      ].filter(function (s) { return s.headline || s.narration; });
    }
    if (!ad.scenes.length) return null;
    if (!ad.headline) ad.headline = ad.scenes[0].headline || ad.title;
    if (!ad.title) ad.title = ad.headline;
    return ad;
  }
  /* Robust parser: code fences, prose around the JSON, trailing commas
     and smart quotes are tolerated; a plain labelled-lines answer is
     also accepted. Throws a Bangla error when nothing usable is found. */
  function parseAdAnswer(text) {
    var raw = String(text || '').trim();
    if (!raw) throw new Error('উত্তর খালি — AI-এর উত্তরটি পেস্ট করুন।');
    var cleaned = raw.replace(/```(?:json)?/gi, '').trim();
    var start = cleaned.indexOf('{');
    var end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      var jsonText = cleaned.slice(start, end + 1)
        .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
        .replace(/,\s*([}\]])/g, '$1');
      try {
        var ad = normalizeAd(JSON.parse(jsonText));
        if (ad) return ad;
      } catch (e) { /* fall through to the line parser */ }
    }
    /* labelled-lines fallback: শিরোনাম:/Headline:, দাম:/Price:, CTA:,
       then numbered or bulleted scene lines */
    var data = { scenes: [] };
    cleaned.split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^\s*(?:[-*•]\s*)?(শিরোনাম|headline|title|দাম|price|পুরনো দাম|old ?price|অফার|offer|cta|কেনার আহ্বান)\s*[:：-]\s*(.+)$/i);
      if (m) {
        var k = m[1].toLowerCase();
        if (/শিরোনাম|headline|title/.test(k)) { if (!data.headline) data.headline = m[2].trim(); }
        else if (/পুরনো|old/.test(k)) data.oldPrice = m[2].trim();
        else if (/দাম|price/.test(k)) data.price = m[2].trim();
        else if (/অফার|offer/.test(k)) data.offer = m[2].trim();
        else data.cta = m[2].trim();
        return;
      }
      var s = line.match(/^\s*(?:দৃশ্য\s*)?\d+\s*[.)।:：-]\s*(.+)$/);
      if (s && s[1].trim().length > 3) {
        data.scenes.push({ headline: s[1].trim(), narration: s[1].trim(), visual: '', duration: 5 });
      }
    });
    var ad2 = normalizeAd(data);
    if (ad2) return ad2;
    throw new Error('উত্তর থেকে বিজ্ঞাপনের দৃশ্য পড়া যায়নি। প্রম্পটটি আবার কপি করে AI-কে শুধু JSON ফরম্যাটে উত্তর দিতে বলুন, তারপর পুরো উত্তরটি পেস্ট করুন।');
  }

  /* ================= 8) export options note (worker 2) ================= */
  var EXPORT_NOTE_BN = '1440p ও 60fps-এ ফাইল বড় হবে এবং রেন্ডার রিয়েল-টাইমেই হবে '
    + '(ভিডিও যত সেকেন্ড, প্রায় তত সেকেন্ড + MP4 রূপান্তর) — দুর্বল ডিভাইসে ফ্রেম কমতে পারে। '
    + '60fps বাছলে ক্যাপচার 60fps-এই চেষ্টা হবে; ডিভাইস/ডিসপ্লে ধীর হলে আসল অনন্য ফ্রেম কম হতে পারে, '
    + 'তাই মসৃণতা ডিভাইসের উপর নির্ভর করে — আমরা ভুয়া fps দাবি করি না।';

  window.MunajatP35 = {
    bnNum: bnNum, esc: esc, downloadBlob: downloadBlob,
    ACTIONS: ACTIONS, normalizeAction: normalizeAction, actionOptions: actionOptions,
    LIP_NOTE_BN: LIP_NOTE_BN,
    FORMATS: FORMATS, outputSize: outputSize, isWide: isWide,
    normalizeCinema: normalizeCinema, drawCinema: drawCinema,
    SAFE_PLATFORMS: SAFE_PLATFORMS, normalizeSafe: normalizeSafe,
    safeZones: safeZones, drawSafeZone: drawSafeZone,
    snapshotFrame: snapshotFrame, mountFrameTools: mountFrameTools,
    SKIN_TONES: SKIN_TONES, HAIRSTYLES: HAIRSTYLES, ACCESSORIES: ACCESSORIES,
    skinHex: skinHex, charExtras: charExtras, mountBuilderExtras: mountBuilderExtras,
    /* worker 2: elements, background removal, AI ad, export note */
    ELEMENT_TYPES: ELEMENT_TYPES, makeElement: makeElement,
    normalizeElement: normalizeElement, normalizeElements: normalizeElements,
    elementBox: elementBox, elementAt: elementAt, elementHandleAt: elementHandleAt,
    drawElements: drawElements, mountElementEditor: mountElementEditor,
    estimateBgColor: estimateBgColor, removeBackgroundCanvas: removeBackgroundCanvas,
    canvasFromImageSource: canvasFromImageSource, mountBgRemover: mountBgRemover,
    AD_PRESETS: AD_PRESETS, buildAdPrompt: buildAdPrompt, parseAdAnswer: parseAdAnswer,
    EXPORT_NOTE_BN: EXPORT_NOTE_BN
  };
})();
