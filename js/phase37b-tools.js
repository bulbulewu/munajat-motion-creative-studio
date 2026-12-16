/* ============================================================================
   Munajat Phase 37 (Worker B) — features 3-10, shared by Magic Studio,
   Cartoon Studio 2 and MotionZ Pro (stickers/templates also mountable in
   Motion Creator 2). 100% original canvas rendering, free/BYOK only.
   3 cinematic + paper-collage modes · 4 product-ad 6 types · 5 GIF /
   transparent / all-sizes / SRT+thumbnail export · 6 own font upload ·
   7 subtitle extras · 8 music BPM + category + SFX volumes ·
   9 my templates · 10 thought bubble / tone / object motion / stickers /
   extra layers. Preview and render share the same draw functions.
   ========================================================================== */
(function (global) {
  'use strict';
  var P34 = global.MunajatP34 || null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function bn(n) { return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }); }
  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /* deterministic pseudo-random from a seed (stable grain/jitter per frame) */
  function rng(seed) {
    var s = (seed | 0) || 1;
    return function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  }

  /* ================= project state (P.p37b) ================= */
  var MODES = [
    { id: 'none', label: 'সাধারণ (মোড নেই)' },
    { id: 'cinematic', label: '🎬 সিনেমাটিক মোশন' },
    { id: 'collage-doc', label: '📰 পেপার কোলাজ — ডকুমেন্টারি' },
    { id: 'collage-color', label: '🎨 পেপার কোলাজ — রঙিন রূপক' }
  ];
  var CINE_PRESETS = [
    { id: 'push', label: 'ধীরে এগিয়ে যাওয়া (slow push) + আলোর রশ্মি' },
    { id: 'orbit', label: 'হালকা ঘূর্ণন (orbit) + গভীরতা' },
    { id: 'rays', label: 'আলোর রশ্মি + ভিনিয়েট (film look)' },
    { id: 'parallax', label: 'প্যারালাক্স স্তর + ধীর প্যান' }
  ];
  var TONES = [
    { id: 'normal', label: 'স্বাভাবিক', color: '#ffffff', hint: 'স্বাভাবিক, পরিষ্কার গলায় বলো' },
    { id: 'happy', label: 'খুশি', color: '#fde047', hint: 'খুশি ও হাসিমুখে, উচ্ছ্বসিত গলায় বলো' },
    { id: 'sad', label: 'দুঃখী', color: '#93c5fd', hint: 'দুঃখী, ধীর ও ভারী গলায় বলো' },
    { id: 'angry', label: 'রাগী', color: '#fca5a5', hint: 'রাগী কিন্তু চিৎকার নয়, কড়া গলায় বলো' },
    { id: 'surprised', label: 'অবাক', color: '#f0abfc', hint: 'অবাক হয়ে, হঠাৎ উঁচু গলায় বলো' },
    { id: 'whispering', label: 'ফিসফিস', color: '#cbd5e1', hint: 'ফিসফিস করে, খুব আস্তে বলো' },
    { id: 'excited', label: 'উত্তেজিত', color: '#fdba74', hint: 'খুব উত্তেজিত, দ্রুত ও জোরে বলো' },
    { id: 'serious', label: 'গম্ভীর', color: '#e2e8f0', hint: 'গম্ভীর ও মর্যাদাপূর্ণ গলায় বলো' },
    { id: 'funny', label: 'মজার', color: '#86efac', hint: 'মজার ঢঙে, হাসি চেপে বলো' },
    { id: 'emotional', label: 'আবেগী', color: '#fda4af', hint: 'আবেগী, কাঁপা গলায় ধীরে বলো' }
  ];
  function toneById(id) {
    return TONES.filter(function (t) { return t.id === id; })[0] || TONES[0];
  }
  function defaults() {
    return {
      mode: 'none', cinePreset: 'push', modeIntensity: 70,
      subtitle: { entry: 'fade', wordsPerLine: 0, position: 'bottom', lines: 2 },
      music: { bpm: 120, category: 'all', popVol: 70, whooshVol: 70 },
      fontFamily: '',
      exp: { gifWidth: 360, gifFps: 10, includeSrt: false, includeThumb: false },
      ad: { type: 'showcase', name: '', price: '', oldPrice: '', offer: '',
        benefits: '', review: '', reviewer: '', style: 'auto' }
    };
  }
  function normalizeProject(P) {
    if (!P) return defaults();
    var d = defaults();
    if (!P.p37b || typeof P.p37b !== 'object') P.p37b = d;
    Object.keys(d).forEach(function (k) {
      if (P.p37b[k] === undefined) P.p37b[k] = d[k];
      else if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) {
        if (!P.p37b[k] || typeof P.p37b[k] !== 'object') P.p37b[k] = d[k];
        else Object.keys(d[k]).forEach(function (s) {
          if (P.p37b[k][s] === undefined) P.p37b[k][s] = d[k][s];
        });
      }
    });
    return P.p37b;
  }
  function sceneExtras(sc) {
    if (!sc) return { thought: '', thinking: false, tone: 'normal', stickers: [], layers: [] };
    if (!sc.p37b || typeof sc.p37b !== 'object') sc.p37b = {};
    var e = sc.p37b;
    if (e.thought === undefined) e.thought = '';
    if (e.thinking === undefined) e.thinking = false;
    if (!e.tone) e.tone = 'normal';
    if (!Array.isArray(e.stickers)) e.stickers = [];
    if (!Array.isArray(e.layers)) e.layers = [];
    return e;
  }
  function toneVoiceHint(sc) {
    var t = toneById(sceneExtras(sc).tone);
    return t.id === 'normal' ? '' : ('[বলার ঢঙ: ' + t.label + ' — ' + t.hint + ']');
  }

  /* ================= 6. fonts ================= */
  var BUILTIN_FONTS = [
    { family: 'Hind Siliguri', label: 'Hind Siliguri (ডিফল্ট বাংলা)' },
    { family: 'Noto Sans Bengali', label: 'Noto Sans Bengali' },
    { family: 'Noto Serif Bengali', label: 'Noto Serif Bengali' },
    { family: 'Baloo Da 2', label: 'Baloo Da 2 (গোলগাল)' },
    { family: 'Tiro Bangla', label: 'Tiro Bangla (সেরিফ)' },
    { family: 'Galada', label: 'Galada (হাতের লেখা ধাঁচ)' },
    { family: 'Mina', label: 'Mina' },
    { family: 'Hind', label: 'Hind' },
    { family: 'Anek Bangla', label: 'Anek Bangla' },
    { family: 'Noto Sans', label: 'Noto Sans (ইংরেজি)' }
  ];
  var fontsLoaded = {};
  function ensureBuiltinFont(family) {
    if (!family || fontsLoaded[family]) return Promise.resolve(true);
    fontsLoaded[family] = true;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' +
      encodeURIComponent(family).replace(/%20/g, '+') + ':wght@400;700;800&display=swap';
    document.head.appendChild(link);
    if (document.fonts && document.fonts.load) {
      return document.fonts.load('700 32px "' + family + '"')
        .then(function () { return true; }).catch(function () { return false; });
    }
    return Promise.resolve(true);
  }
  /* own fonts in IndexedDB: {id, name, family, blob} */
  var fontDbP = null;
  function fontDb() {
    if (!fontDbP) {
      fontDbP = new Promise(function (resolve, reject) {
        var req = indexedDB.open('munajat-fonts', 1);
        req.onupgradeneeded = function () {
          if (!req.result.objectStoreNames.contains('fonts')) {
            req.result.createObjectStore('fonts', { keyPath: 'id' });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(new Error('IndexedDB খোলা যায়নি')); };
      });
    }
    return fontDbP;
  }
  function fontTx(mode, fn) {
    return fontDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('fonts', mode);
        var req = fn(tx.objectStore('fonts'));
        tx.oncomplete = function () { resolve(req ? req.result : undefined); };
        tx.onerror = function () { reject(new Error('ফন্ট সংরক্ষণ ব্যর্থ')); };
      });
    });
  }
  var ownFonts = []; /* [{id,name,family}] metadata, blobs stay in IDB */
  function registerFontFace(family, blob) {
    return blob.arrayBuffer().then(function (ab) {
      var face = new FontFace(family, ab);
      return face.load().then(function (loaded) {
        document.fonts.add(loaded);
        return loaded;
      });
    });
  }
  function loadOwnFonts() {
    return fontTx('readonly', function (st) { return st.getAll(); }).then(function (rows) {
      ownFonts = (rows || []).map(function (r) {
        return { id: r.id, name: r.name, family: r.family };
      });
      return Promise.all((rows || []).map(function (r) {
        return registerFontFace(r.family, r.blob).catch(function () { return null; });
      })).then(function () { return ownFonts; });
    }).catch(function () { ownFonts = []; return ownFonts; });
  }
  function addFontFile(file) {
    if (!file) return Promise.reject(new Error('আগে .ttf বা .otf ফন্ট ফাইল বাছুন।'));
    if (!/\.(ttf|otf)$/i.test(file.name)) {
      return Promise.reject(new Error('শুধু .ttf / .otf ফন্ট ফাইল চলবে — এই ফাইলটি ফন্ট নয়।'));
    }
    if (file.size > 12 * 1024 * 1024) {
      return Promise.reject(new Error('ফন্ট ফাইলটি ১২ MB-এর বেশি — ছোট ফন্ট দিন।'));
    }
    var base = file.name.replace(/\.(ttf|otf)$/i, '').replace(/[-_]+/g, ' ').trim() || 'আমার ফন্ট';
    var family = 'MunajatOwn-' + base.replace(/[^\w\u0980-\u09FF ]/g, '').trim().replace(/\s+/g, '-')
      + '-' + Math.random().toString(36).slice(2, 6);
    var rec = { id: uid('font'), name: base, family: family, blob: file };
    return registerFontFace(family, file).then(function () {
      return fontTx('readwrite', function (st) { st.put(rec); });
    }).then(function () {
      ownFonts.push({ id: rec.id, name: rec.name, family: rec.family });
      return rec;
    }).catch(function (e) {
      throw new Error('ফন্টটি পড়া যায়নি — ফাইলটি নষ্ট বা আসল ফন্ট নয়। (' + (e.message || e) + ')');
    });
  }
  function removeFont(id) {
    return fontTx('readwrite', function (st) { st.delete(id); }).then(function () {
      ownFonts = ownFonts.filter(function (f) { return f.id !== id; });
      return ownFonts;
    });
  }
  function fontStack(P, fallback) {
    var fam = P && P.p37b && P.p37b.fontFamily;
    if (fam) return '"' + fam + '", ' + (fallback || '"Hind Siliguri", system-ui, sans-serif');
    return fallback || '"Hind Siliguri", system-ui, sans-serif';
  }

  /* ================= 3. cinematic + paper collage modes ================= */
  /* Transform applied around the host scene draw (push/orbit/parallax pan,
     stop-motion jitter for collage). Host: save → apply → draw → restore. */
  function applyModeTransform(ctx, W, H, t, P, local, dur) {
    var b = normalizeProject(P);
    if (b.mode === 'none') return;
    var p = clamp(dur ? local / dur : 0, 0, 1);
    var k = clamp(b.modeIntensity, 0, 100) / 100;
    if (b.mode === 'cinematic') {
      var s = 1, dx = 0, dy = 0, rot = 0;
      if (b.cinePreset === 'push') s = 1 + 0.14 * k * p;
      else if (b.cinePreset === 'orbit') { s = 1.06 + 0.05 * k * p; rot = (p - 0.5) * 0.02 * k; dx = Math.sin(p * Math.PI) * W * 0.02 * k; }
      else if (b.cinePreset === 'parallax') { s = 1.08; dx = (p - 0.5) * W * 0.05 * k; }
      else s = 1.04 + 0.04 * k * p;
      ctx.translate(W / 2 + dx, H / 2 + dy);
      ctx.rotate(rot); ctx.scale(s, s);
      ctx.translate(-W / 2, -H / 2);
    } else {
      /* stop-motion: position/rotation jump at ~8 fps, held between steps */
      var step = Math.floor(t * 8);
      var r = rng(step * 7919 + 13);
      var jx = (r() - 0.5) * W * 0.012 * k, jy = (r() - 0.5) * H * 0.012 * k;
      var jr = (r() - 0.5) * 0.012 * k;
      ctx.translate(W / 2 + jx, H / 2 + jy);
      ctx.rotate(jr); ctx.scale(1.03, 1.03);
      ctx.translate(-W / 2, -H / 2);
    }
  }
  function grain(ctx, W, H, t, amount, mono) {
    var r = rng(Math.floor(t * 12) * 104729 + 7);
    var n = Math.round(amount * 900);
    ctx.save();
    for (var i = 0; i < n; i++) {
      var x = r() * W, y = r() * H, a = 0.05 + r() * 0.16;
      ctx.fillStyle = mono
        ? (r() > 0.5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')')
        : 'rgba(255,240,200,' + a * 0.7 + ')';
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.restore();
  }
  function vignette(ctx, W, H, strength) {
    var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42,
      W / 2, H / 2, Math.max(W, H) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,' + strength + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function drawModeOverlay(ctx, W, H, t, P, local, dur) {
    var b = normalizeProject(P);
    if (b.mode === 'none') return;
    var k = clamp(b.modeIntensity, 0, 100) / 100;
    var p = clamp(dur ? local / dur : 0, 0, 1);
    ctx.save();
    if (b.mode === 'cinematic') {
      /* warm film grade */
      ctx.fillStyle = 'rgba(255,166,66,' + (0.05 * k) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(10,30,60,' + (0.08 * k) + ')';
      ctx.fillRect(0, H * 0.72, W, H * 0.28);
      /* moving light rays from top corner */
      if (b.cinePreset === 'rays' || b.cinePreset === 'push') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var ox = W * (0.78 + 0.1 * Math.sin(t * 0.35)), oy = -H * 0.08;
        for (var i = 0; i < 5; i++) {
          var ang = 1.95 + i * 0.16 + Math.sin(t * 0.22 + i) * 0.03;
          var len = Math.max(W, H) * 1.25;
          var grad = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
          grad.addColorStop(0, 'rgba(255,224,150,' + (0.16 * k) + ')');
          grad.addColorStop(1, 'rgba(255,224,150,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(ang - 0.045) * len, oy + Math.sin(ang - 0.045) * len);
          ctx.lineTo(ox + Math.cos(ang + 0.045) * len, oy + Math.sin(ang + 0.045) * len);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      /* parallax foreground silhouettes drifting at different speeds */
      if (b.cinePreset === 'parallax' || b.cinePreset === 'orbit') {
        ctx.fillStyle = 'rgba(6,12,24,' + (0.20 * k) + ')';
        var off1 = (t * W * 0.012) % (W * 0.5);
        for (var j = -1; j < 4; j++) {
          var bx = j * W * 0.5 - off1;
          ctx.beginPath();
          ctx.ellipse(bx, H * 1.02, W * 0.34, H * 0.13, 0, Math.PI, 0);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(6,12,24,' + (0.32 * k) + ')';
        var off2 = (t * W * 0.03) % (W * 0.7);
        for (var m = -1; m < 3; m++) {
          var cx = m * W * 0.7 - off2;
          ctx.beginPath();
          ctx.ellipse(cx, H * 1.05, W * 0.42, H * 0.16, 0, Math.PI, 0);
          ctx.fill();
        }
      }
      vignette(ctx, W, H, 0.42 * k);
      grain(ctx, W, H, t, k * 0.7, false);
      /* letterbox bars ease in */
      var bar = H * 0.055 * k * clamp(local / 0.6, 0, 1);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
    } else if (b.mode === 'collage-doc') {
      /* aged newspaper wash + halftone dots */
      ctx.fillStyle = 'rgba(214,196,158,' + (0.20 * k) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(40,32,20,' + (0.16 * k) + ')';
      var stepPx = Math.max(9, Math.min(W, H) / 64);
      for (var y = stepPx / 2; y < H; y += stepPx) {
        for (var x = ((y / stepPx) % 2) * stepPx / 2; x < W; x += stepPx) {
          ctx.beginPath();
          ctx.arc(x, y, stepPx * 0.16, 0, Math.PI * 2); ctx.fill();
        }
      }
      /* torn-paper frame */
      tornFrame(ctx, W, H, '#f3ead2', k, 3);
      /* tape strips */
      tape(ctx, W * 0.10, H * 0.035, W * 0.20, H * 0.028, -0.5);
      tape(ctx, W * 0.90, H * 0.035, W * 0.20, H * 0.028, 0.45);
      tape(ctx, W * 0.12, H * 0.965, W * 0.18, H * 0.028, 0.35);
      /* rubber stamp, pops in */
      var sp = clamp((local - 0.3) / 0.25, 0, 1);
      if (sp > 0) {
        ctx.save();
        ctx.translate(W * 0.80, H * 0.16);
        ctx.rotate(-0.22);
        var ss = 1.6 - 0.6 * sp;
        ctx.scale(ss, ss);
        ctx.globalAlpha = sp * 0.85;
        ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = Math.max(2, W * 0.004);
        var sw = W * 0.30, sh = H * 0.045;
        rr(ctx, -sw / 2, -sh / 2, sw, sh, sh * 0.25); ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.font = '800 ' + Math.round(sh * 0.52) + 'px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('সংবাদ সংগ্রহ', 0, 1);
        ctx.restore();
      }
      grain(ctx, W, H, t, k, true);
      vignette(ctx, W, H, 0.30 * k);
    } else if (b.mode === 'collage-color') {
      /* bright cut-paper shapes, stop-motion stepped */
      var stepT = Math.floor(t * 8);
      var cols = ['#f59e0b', '#ec4899', '#14b8a6', '#3b82f6', '#a855f7', '#ef4444'];
      var r2 = rng(4242);
      for (var s2 = 0; s2 < 14; s2++) {
        var fx = r2(), fy = r2(), fr = 0.03 + r2() * 0.07, rot = r2() * Math.PI;
        var jr = rng(stepT * 31 + s2 * 101);
        var jx = (jr() - 0.5) * W * 0.01, jy = (jr() - 0.5) * H * 0.01;
        ctx.save();
        ctx.translate(fx * W + jx, fy * H + jy);
        ctx.rotate(rot + (jr() - 0.5) * 0.2);
        ctx.globalAlpha = 0.75 * k + 0.1;
        ctx.fillStyle = cols[s2 % cols.length];
        ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4;
        var rad = Math.min(W, H) * fr;
        if (s2 % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); }
        else if (s2 % 3 === 1) ctx.fillRect(-rad, -rad * 0.6, rad * 2, rad * 1.2);
        else {
          ctx.beginPath();
          ctx.moveTo(0, -rad); ctx.lineTo(rad, rad); ctx.lineTo(-rad, rad);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      tornFrame(ctx, W, H, '#ffffff', k * 0.9, 11);
      tape(ctx, W * 0.5, H * 0.03, W * 0.24, H * 0.03, 0.06);
      grain(ctx, W, H, t, k * 0.35, true);
    }
    ctx.restore();
  }
  function tornFrame(ctx, W, H, color, k, seed) {
    var m = Math.min(W, H) * 0.028;
    var r = rng(seed * 977);
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.92 * k + 0.08;
    ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 8;
    /* four torn strips with jagged inner edges */
    function strip(horizontal, flip) {
      ctx.beginPath();
      var len = horizontal ? W : H;
      var steps = 26;
      for (var i = 0; i <= steps; i++) {
        var u = (i / steps) * len;
        var jag = m * (0.55 + r() * 0.8);
        var x, y;
        if (horizontal) { x = u; y = flip ? H - jag : jag; }
        else { x = flip ? W - jag : jag; y = u; }
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      if (horizontal) { ctx.lineTo(W, flip ? H : 0); ctx.lineTo(0, flip ? H : 0); }
      else { ctx.lineTo(flip ? W : 0, H); ctx.lineTo(flip ? W : 0, 0); }
      ctx.closePath(); ctx.fill();
    }
    strip(true, false); strip(true, true); strip(false, false); strip(false, true);
    ctx.restore();
  }
  function tape(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = 'rgba(250,230,160,0.55)';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-w / 2, -h / 2, w, h * 0.35);
    ctx.restore();
  }

  /* ================= 10. stickers (32 original vector shapes) ================= */
  var STICKERS = [
    ['star', 'তারা'], ['heart', 'হৃদয়'], ['sun', 'সূর্য'], ['moon', 'চাঁদ'],
    ['cloud', 'মেঘ'], ['flower', 'ফুল'], ['leaf', 'পাতা'], ['bolt', 'বিদ্যুৎ'],
    ['check', 'টিক'], ['cross', 'ক্রস'], ['arrow', 'তীর'], ['burst', 'ঝলক'],
    ['balloon', 'বেলুন'], ['gift', 'উপহার'], ['crown', 'মুকুট'], ['bell', 'ঘণ্টা'],
    ['book', 'বই'], ['pencil', 'পেন্সিল'], ['bulb', 'বাতি'], ['music', 'সুর'],
    ['smile', 'হাসি'], ['wow', 'অবাক মুখ'], ['sleep', 'ঘুম'], ['thumb', 'থাম্বস আপ'],
    ['fire', 'আগুন'], ['drop', 'ফোঁটা'], ['snow', 'তুষার'], ['rainbow', 'রংধনু'],
    ['mosque', 'মসজিদ গম্বুজ'], ['date', 'খেজুর'], ['lantern', 'ফানুস'], ['kite', 'ঘুড়ি']
  ].map(function (s) { return { id: s[0], label: s[1] }; });
  function drawStickerShape(ctx, id, r, color) {
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function poly(pts, fill) {
      ctx.beginPath();
      pts.forEach(function (pt, i) {
        if (i === 0) ctx.moveTo(pt[0] * r, pt[1] * r); else ctx.lineTo(pt[0] * r, pt[1] * r);
      });
      ctx.closePath();
      if (fill === false) ctx.stroke(); else ctx.fill();
    }
    switch (id) {
      case 'star': case 'burst': {
        var pts = [], n = id === 'star' ? 5 : 12;
        for (var i = 0; i < n * 2; i++) {
          var a = -Math.PI / 2 + i * Math.PI / n;
          var rad = i % 2 ? r * (id === 'star' ? 0.48 : 0.62) : r;
          pts.push([Math.cos(a) * rad / r, Math.sin(a) * rad / r]);
        }
        poly(pts); break;
      }
      case 'heart':
        ctx.beginPath();
        ctx.moveTo(0, r * 0.85);
        ctx.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.62, -r * 1.05, 0, -r * 0.42);
        ctx.bezierCurveTo(r * 0.62, -r * 1.05, r * 1.25, -r * 0.05, 0, r * 0.85);
        ctx.fill(); break;
      case 'sun':
        ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
        for (var s = 0; s < 8; s++) {
          var sa = s * Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa) * r * 0.7, Math.sin(sa) * r * 0.7);
          ctx.lineTo(Math.cos(sa) * r, Math.sin(sa) * r); ctx.stroke();
        } break;
      case 'moon':
        ctx.beginPath(); ctx.arc(0, 0, r * 0.9, Math.PI * 0.35, Math.PI * 1.65); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.1, r * 0.78, 0, Math.PI * 2); ctx.fill();
        ctx.restore(); break;
      case 'cloud':
        [[-0.45, 0.18, 0.42], [0, -0.12, 0.55], [0.48, 0.16, 0.4]].forEach(function (c) {
          ctx.beginPath(); ctx.arc(c[0] * r, c[1] * r, c[2] * r, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillRect(-r * 0.82, r * 0.1, r * 1.64, r * 0.42); break;
      case 'flower':
        for (var f = 0; f < 6; f++) {
          var fa = f * Math.PI / 3;
          ctx.beginPath();
          ctx.ellipse(Math.cos(fa) * r * 0.55, Math.sin(fa) * r * 0.55, r * 0.42, r * 0.28, fa, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fff7cc';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill(); break;
      case 'leaf':
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, r * 0.8);
        ctx.quadraticCurveTo(-r * 0.85, -r * 0.7, r * 0.85, -r * 0.85);
        ctx.quadraticCurveTo(r * 0.8, r * 0.75, -r * 0.8, r * 0.8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = r * 0.08;
        ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.7); ctx.lineTo(r * 0.7, -r * 0.7); ctx.stroke(); break;
      case 'bolt': poly([[0.25, -1], [-0.45, 0.15], [-0.02, 0.15], [-0.3, 1], [0.5, -0.2], [0.05, -0.2]]); break;
      case 'check':
        ctx.lineWidth = r * 0.3;
        ctx.beginPath(); ctx.moveTo(-r * 0.75, 0); ctx.lineTo(-r * 0.2, r * 0.6); ctx.lineTo(r * 0.8, -r * 0.65); ctx.stroke(); break;
      case 'cross':
        ctx.lineWidth = r * 0.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.6, r * 0.6);
        ctx.moveTo(r * 0.6, -r * 0.6); ctx.lineTo(-r * 0.6, r * 0.6); ctx.stroke(); break;
      case 'arrow':
        poly([[-0.9, -0.22], [0.25, -0.22], [0.25, -0.6], [0.95, 0], [0.25, 0.6], [0.25, 0.22], [-0.9, 0.22]]); break;
      case 'balloon':
        ctx.beginPath(); ctx.ellipse(0, -r * 0.25, r * 0.62, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
        poly([[-0.12, 0.48], [0.12, 0.48], [0, 0.68]]);
        ctx.lineWidth = r * 0.06;
        ctx.beginPath(); ctx.moveTo(0, r * 0.68);
        ctx.quadraticCurveTo(r * 0.3, r * 0.85, 0, r); ctx.stroke(); break;
      case 'gift':
        ctx.fillRect(-r * 0.7, -r * 0.25, r * 1.4, r * 1.05);
        ctx.fillRect(-r * 0.8, -r * 0.55, r * 1.6, r * 0.32);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(-r * 0.12, -r * 0.55, r * 0.24, r * 1.35);
        ctx.strokeStyle = color; ctx.lineWidth = r * 0.12;
        ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.72, r * 0.28, r * 0.18, -0.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(r * 0.28, -r * 0.72, r * 0.28, r * 0.18, 0.5, 0, Math.PI * 2); ctx.stroke(); break;
      case 'crown': poly([[-0.85, 0.65], [-0.85, -0.35], [-0.4, 0.05], [0, -0.7], [0.4, 0.05], [0.85, -0.35], [0.85, 0.65]]); break;
      case 'bell':
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, r * 0.45);
        ctx.quadraticCurveTo(-r * 0.6, -r * 0.55, 0, -r * 0.7);
        ctx.quadraticCurveTo(r * 0.6, -r * 0.55, r * 0.65, r * 0.45);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(-r * 0.78, r * 0.45, r * 1.56, r * 0.18);
        ctx.beginPath(); ctx.arc(0, r * 0.82, r * 0.18, 0, Math.PI * 2); ctx.fill(); break;
      case 'book':
        rr(ctx, -r * 0.65, -r * 0.8, r * 1.3, r * 1.6, r * 0.12); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(-r * 0.45, -r * 0.55, r * 0.9, r * 0.14);
        ctx.fillRect(-r * 0.45, -r * 0.2, r * 0.9, r * 0.14);
        ctx.fillRect(-r * 0.45, r * 0.15, r * 0.6, r * 0.14); break;
      case 'pencil':
        ctx.save(); ctx.rotate(0.7);
        ctx.fillRect(-r * 0.2, -r * 0.85, r * 0.4, r * 1.25);
        poly([[-0.2, 0.4], [0.2, 0.4], [0, 0.9]]);
        ctx.fillStyle = '#fda4af'; ctx.fillRect(-r * 0.2, -r * 1.0, r * 0.4, r * 0.18);
        ctx.restore(); break;
      case 'bulb':
        ctx.beginPath(); ctx.arc(0, -r * 0.2, r * 0.62, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-r * 0.25, r * 0.38, r * 0.5, r * 0.42);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = r * 0.07;
        [0.5, 0.66].forEach(function (yy) {
          ctx.beginPath(); ctx.moveTo(-r * 0.25, r * yy); ctx.lineTo(r * 0.25, r * yy); ctx.stroke();
        }); break;
      case 'music':
        ctx.beginPath(); ctx.ellipse(-r * 0.4, r * 0.62, r * 0.34, r * 0.25, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(r * 0.45, r * 0.45, r * 0.34, r * 0.25, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = r * 0.13;
        ctx.beginPath(); ctx.moveTo(-r * 0.08, r * 0.55); ctx.lineTo(-r * 0.08, -r * 0.7);
        ctx.lineTo(r * 0.77, -r * 0.88); ctx.lineTo(r * 0.77, r * 0.38); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.08, -r * 0.7); ctx.lineTo(r * 0.77, -r * 0.88);
        ctx.lineTo(r * 0.77, -r * 0.55); ctx.lineTo(-r * 0.08, -r * 0.38); ctx.closePath(); ctx.fill(); break;
      case 'smile': case 'wow': case 'sleep':
        ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#1f2937'; ctx.lineWidth = r * 0.09;
        if (id === 'sleep') {
          [-0.34, 0.34].forEach(function (ex) {
            ctx.beginPath(); ctx.arc(ex * r, -r * 0.18, r * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
          });
          ctx.beginPath(); ctx.arc(0, r * 0.42, r * 0.16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = color; ctx.font = '800 ' + Math.round(r * 0.8) + 'px sans-serif';
          ctx.textAlign = 'center'; ctx.fillText('Z', r * 0.85, -r * 0.75);
        } else {
          [-0.34, 0.34].forEach(function (ex) {
            ctx.beginPath(); ctx.arc(ex * r, -r * 0.22, id === 'wow' ? r * 0.15 : r * 0.11, 0, Math.PI * 2); ctx.fill();
          });
          if (id === 'wow') { ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.2, r * 0.3, 0, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.48, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); }
        } break;
      case 'thumb':
        rr(ctx, -r * 0.75, -r * 0.05, r * 0.42, r * 0.85, r * 0.1); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, r * 0.8); ctx.lineTo(-r * 0.3, -r * 0.05);
        ctx.quadraticCurveTo(r * 0.05, -r * 0.15, r * 0.12, -r * 0.75);
        ctx.quadraticCurveTo(r * 0.5, -r * 0.85, r * 0.42, -r * 0.25);
        ctx.lineTo(r * 0.8, -r * 0.2);
        ctx.quadraticCurveTo(r * 0.95, r * 0.55, r * 0.6, r * 0.8);
        ctx.closePath(); ctx.fill(); break;
      case 'fire':
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.bezierCurveTo(r * 0.75, -r * 0.25, r * 0.8, r * 0.35, r * 0.45, r * 0.75);
        ctx.bezierCurveTo(r * 0.15, r * 1.02, -r * 0.5, r * 0.95, -r * 0.68, r * 0.5);
        ctx.bezierCurveTo(-r * 0.85, r * 0.05, -r * 0.3, -r * 0.3, 0, -r);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.25);
        ctx.bezierCurveTo(r * 0.4, r * 0.15, r * 0.38, r * 0.6, 0, r * 0.8);
        ctx.bezierCurveTo(-r * 0.38, r * 0.6, -r * 0.4, r * 0.15, 0, -r * 0.25);
        ctx.fill(); break;
      case 'drop':
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.bezierCurveTo(r * 0.72, -r * 0.1, r * 0.72, r * 0.45, r * 0.42, r * 0.75);
        ctx.bezierCurveTo(r * 0.12, r * 1.02, -r * 0.42, r * 0.95, -r * 0.62, r * 0.55);
        ctx.bezierCurveTo(-r * 0.8, r * 0.1, -r * 0.4, -r * 0.45, 0, -r);
        ctx.fill(); break;
      case 'snow':
        ctx.lineWidth = r * 0.13;
        for (var sn = 0; sn < 6; sn++) {
          var na = sn * Math.PI / 3;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(na) * r, Math.sin(na) * r); ctx.stroke();
          [0.55, 0.8].forEach(function (d) {
            [-0.6, 0.6].forEach(function (off) {
              ctx.beginPath();
              ctx.moveTo(Math.cos(na) * r * d, Math.sin(na) * r * d);
              ctx.lineTo(Math.cos(na + off) * r * (d + 0.28), Math.sin(na + off) * r * (d + 0.28));
              ctx.stroke();
            });
          });
        } break;
      case 'rainbow': {
        var cols = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6'];
        cols.forEach(function (c, i) {
          ctx.strokeStyle = c; ctx.lineWidth = r * 0.17;
          ctx.beginPath(); ctx.arc(0, r * 0.55, r * (0.92 - i * 0.17), Math.PI, 0); ctx.stroke();
        });
        ctx.fillStyle = '#ffffff';
        [[-0.85, 0.55], [0.85, 0.55]].forEach(function (c) {
          ctx.beginPath(); ctx.arc(c[0] * r, c[1] * r, r * 0.3, 0, Math.PI * 2); ctx.fill();
        }); break;
      }
      case 'mosque':
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, r * 0.85); ctx.lineTo(-r * 0.62, r * 0.05);
        ctx.quadraticCurveTo(-r * 0.62, -r * 0.55, 0, -r * 0.85);
        ctx.quadraticCurveTo(r * 0.62, -r * 0.55, r * 0.62, r * 0.05);
        ctx.lineTo(r * 0.62, r * 0.85); ctx.closePath(); ctx.fill();
        ctx.fillRect(-r * 0.92, -r * 0.35, r * 0.2, r * 1.2);
        ctx.fillRect(r * 0.72, -r * 0.35, r * 0.2, r * 1.2);
        poly([[-0.98, -0.35], [-0.66, -0.35], [-0.82, -0.75]]);
        poly([[0.66, -0.35], [0.98, -0.35], [0.82, -0.75]]);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, r * 0.85); ctx.lineTo(-r * 0.2, r * 0.3);
        ctx.quadraticCurveTo(0, r * 0.05, r * 0.2, r * 0.3);
        ctx.lineTo(r * 0.2, r * 0.85); ctx.closePath(); ctx.fill(); break;
      case 'date':
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = r * 0.1;
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.15, -r * 0.6, 0, -r * 0.35); ctx.stroke();
        [[-0.38, -0.15], [0.38, -0.15], [-0.5, 0.35], [0, 0.3], [0.5, 0.35], [-0.25, 0.78], [0.25, 0.78]]
          .forEach(function (c) {
            ctx.beginPath(); ctx.ellipse(c[0] * r, c[1] * r, r * 0.24, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
          }); break;
      case 'lantern':
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-r * 0.3, -r * 0.98, r * 0.6, r * 0.2);
        ctx.fillRect(-r * 0.3, r * 0.78, r * 0.6, r * 0.2);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = r * 0.06;
        [-0.35, 0, 0.35].forEach(function (xx) {
          ctx.beginPath(); ctx.ellipse(xx * r * 0.4, 0, Math.abs(xx) * r + r * 0.1, r * 0.8, 0, 0, Math.PI * 2); ctx.stroke();
        }); break;
      case 'kite':
        poly([[0, -1], [0.72, -0.1], [0, 0.85], [-0.72, -0.1]]);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = r * 0.06;
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r * 0.85);
        ctx.moveTo(-r * 0.72, -r * 0.1); ctx.lineTo(r * 0.72, -r * 0.1); ctx.stroke();
        ctx.strokeStyle = color;
        ctx.beginPath(); ctx.moveTo(0, r * 0.85);
        ctx.quadraticCurveTo(r * 0.4, r * 1.05, r * 0.15, r * 1.2); ctx.stroke(); break;
      default:
        ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  function objectMotionTransform(ctx, motion, t, size) {
    if (!motion || motion === 'none') return;
    if (motion === 'float') ctx.translate(0, Math.sin(t * 2.2) * size * 0.12);
    else if (motion === 'spin') ctx.rotate(t * 1.6);
    else if (motion === 'bounce') ctx.translate(0, -Math.abs(Math.sin(t * 3.4)) * size * 0.22);
  }
  var imgCache = {};
  function imgFor(src, onload) {
    if (!src) return null;
    if (!imgCache[src]) {
      var img = new Image();
      img.onload = function () { if (onload) onload(); };
      img.src = src;
      imgCache[src] = img;
    }
    var el = imgCache[src];
    return (el.complete && el.naturalWidth) ? el : null;
  }
  function wrapText(ctx, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(test).width > maxW) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.slice(0, maxLines || 4);
  }
  /* thought bubble + stickers + extra layers + ad graphics for one scene */
  function drawSceneExtras(ctx, W, H, t, sc, P, opts) {
    opts = opts || {};
    if (!sc) return;
    var e = sceneExtras(sc);
    var u = Math.min(W, H) / 720;
    /* extra layers under stickers */
    e.layers.forEach(function (lay) {
      ctx.save();
      var lx = (lay.x == null ? 0.5 : lay.x) * W, ly = (lay.y == null ? 0.5 : lay.y) * H;
      ctx.translate(lx, ly);
      objectMotionTransform(ctx, lay.motion, t, Math.min(W, H) * 0.2);
      if (lay.type === 'image') {
        var img = imgFor(lay.src, opts.onImageLoad);
        var lw = W * 0.4 * (lay.scale || 1);
        if (img) {
          var lh = lw * img.naturalHeight / img.naturalWidth;
          ctx.drawImage(img, -lw / 2, -lh / 2, lw, lh);
        } else {
          ctx.fillStyle = 'rgba(100,116,139,0.5)';
          ctx.fillRect(-lw / 2, -lw * 0.3, lw, lw * 0.6);
        }
      } else {
        var fs = 44 * u * (lay.scale || 1);
        ctx.font = '800 ' + fs + 'px ' + fontStack(P);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = fs * 0.16; ctx.strokeStyle = 'rgba(2,6,23,0.85)'; ctx.lineJoin = 'round';
        var lines = wrapText(ctx, lay.text || '', W * 0.85, 3);
        lines.forEach(function (line, i) {
          var yy = (i - (lines.length - 1) / 2) * fs * 1.25;
          ctx.strokeText(line, 0, yy);
          ctx.fillStyle = lay.color || '#ffffff';
          ctx.fillText(line, 0, yy);
        });
      }
      if (opts.selectedLayerId && lay.id === opts.selectedLayerId) {
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
        var bw = W * 0.42 * (lay.scale || 1);
        ctx.strokeRect(-bw / 2, -bw * 0.32, bw, bw * 0.64);
      }
      ctx.restore();
    });
    /* stickers */
    e.stickers.forEach(function (st) {
      ctx.save();
      var sx = (st.x == null ? 0.8 : st.x) * W, sy = (st.y == null ? 0.2 : st.y) * H;
      var r = Math.min(W, H) * 0.055 * (st.scale || 1);
      ctx.translate(sx, sy);
      var anim = st.anim || 'pop';
      if (anim === 'pop') {
        var pp = clamp(t / 0.35, 0, 1);
        var sc2 = pp < 1 ? (0.3 + 0.9 * pp - 0.2 * pp * pp) : 1 + Math.sin(t * 3) * 0.04;
        ctx.scale(sc2, sc2);
      } else if (anim === 'float') ctx.translate(0, Math.sin(t * 2.4 + sx) * r * 0.18);
      else if (anim === 'spin') ctx.rotate(t * 1.8);
      objectMotionTransform(ctx, st.motion, t, r * 2);
      ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
      drawStickerShape(ctx, st.id, r, st.color || '#f59e0b');
      ctx.restore();
    });
    /* thought bubble */
    if (e.thinking && e.thought && e.thought.trim()) {
      ctx.save();
      var pop = clamp(t / 0.4, 0, 1);
      var bx = W * 0.62, by = H * 0.20;
      ctx.translate(bx, by);
      ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      ctx.globalAlpha = pop;
      var bw2 = W * 0.52, bh = H * 0.15;
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
      [[-0.32, 0.1, 0.30], [-0.12, -0.28, 0.34], [0.16, -0.3, 0.36], [0.36, 0.02, 0.3], [0, 0.12, 0.42]]
        .forEach(function (c) {
          ctx.beginPath();
          ctx.ellipse(c[0] * bw2, c[1] * bh, c[2] * bw2, c[2] * bh * 1.5, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      ctx.shadowBlur = 0;
      /* trailing thought dots toward the thinker */
      [[-0.42, 0.75, 0.055], [-0.55, 1.25, 0.038], [-0.66, 1.7, 0.026]].forEach(function (c) {
        ctx.beginPath();
        ctx.arc(c[0] * bw2, c[1] * bh, c[2] * bw2, 0, Math.PI * 2);
        ctx.fill();
      });
      var fs2 = Math.max(16, 30 * u);
      ctx.font = '700 ' + fs2 + 'px ' + fontStack(P);
      ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tlines = wrapText(ctx, e.thought.trim(), bw2 * 0.78, 3);
      tlines.forEach(function (line, i) {
        ctx.fillText(line, 0, (i - (tlines.length - 1) / 2) * fs2 * 1.28);
      });
      ctx.restore();
    }
    if (e.ad) drawAdGraphic(ctx, W, H, t, sc, P, opts);
  }

  /* ================= 4. product ad — 6 types ================= */
  var AD_TYPES = [
    { id: 'showcase', label: '🛍 শোকেস — পণ্য পরিচিতি' },
    { id: 'before-after', label: '↔️ আগে / পরে — স্লাইডার রিভিল' },
    { id: 'reasons', label: '🔢 ৩টি কারণ — নম্বরসহ সুবিধা' },
    { id: 'countdown', label: '⏳ অফার কাউন্টডাউন — দামসহ' },
    { id: 'review', label: '⭐ ক্রেতার রিভিউ — তারা ও মন্তব্য' },
    { id: 'combo', label: '🎁 কম্বো অফার — একসাথে সব পণ্য' }
  ];
  function adScene(fields, image, allImages, phase, extra) {
    var sc = {
      duration: 4, set: 'market', timeOfDay: 'day', camera: 'static',
      lighting: 'auto', furniture: 'auto', room: null, wallDecor: 'auto',
      mode: 'normal', props: [], ambience: '',
      characters: [], dialogue: [], narration: '',
      subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1,
      captionBg: true, captionPosition: 'bottom', captionBgStyle: 'dark', sfx: '',
      imageSource: 'canvas', imagePrompt: '', bgImage: '', imageNote: '',
      cutoutImage: image || '', elements: []
    };
    sc.p37b = { thought: '', thinking: false, tone: 'excited', stickers: [], layers: [],
      ad: Object.assign({ type: fields.type, phase: phase, name: fields.name,
        price: fields.price, oldPrice: fields.oldPrice, offer: fields.offer,
        image: image || '', images: allImages || [] }, extra || {}) };
    return sc;
  }
  /* Distinct scene sequence per type. fields: {type,name,price,oldPrice,
     offer,benefits(one per line),review,reviewer}. Returns scene objects
     compatible with Magic/CS2 (product photo as cutout over the set). */
  function buildAdScenes(fields, image, allImages) {
    var name = fields.name || 'আমাদের পণ্য';
    var benefits = String(fields.benefits || '').split('\n')
      .map(function (s) { return s.trim(); }).filter(Boolean);
    if (!benefits.length) benefits = ['ভালো মান', 'সাশ্রয়ী দাম', 'দ্রুত ডেলিভারি'];
    var priceLine = fields.price ? ('মাত্র ' + fields.price) : 'আজই অর্ডার করুন';
    var scenes = [];
    function add(phase, caption, narration, dur, extra) {
      var sc = adScene(fields, image, allImages, phase, extra);
      sc.captionText = caption; sc.narration = narration;
      sc.duration = dur || 4;
      scenes.push(sc);
      return sc;
    }
    if (fields.type === 'before-after') {
      add('ba', name + ' — আগে আর পরে দেখুন!', 'আগে কেমন ছিল, আর এখন কেমন — নিজেই দেখুন।', 6);
      add('price', priceLine + (fields.offer ? ' · ' + fields.offer : ''),
        name + ' এখন ' + priceLine + '। ' + (fields.offer || ''), 4);
    } else if (fields.type === 'reasons') {
      add('hook', name + ' কেন নেবেন? ৩টি কারণ!', name + ' কেন নেবেন, শুনুন তিনটি কারণ।', 3.5);
      benefits.slice(0, 3).forEach(function (b, i) {
        add('reason', 'কারণ ' + bn(i + 1) + ': ' + b, 'কারণ ' + bn(i + 1) + ' — ' + b + '।', 3.5,
          { reasonNo: i + 1, reasonText: b });
      });
      add('price', priceLine, 'তাহলে আর দেরি কেন? ' + priceLine + '।', 4);
    } else if (fields.type === 'countdown') {
      add('count', fields.offer || 'সীমিত সময়ের অফার!',
        (fields.offer || 'সীমিত সময়ের অফার') + ' — সময় শেষ হওয়ার আগেই অর্ডার করুন।', 7);
      add('price', priceLine, name + ' ' + priceLine + '।', 4);
    } else if (fields.type === 'review') {
      add('hook', name + ' — ক্রেতারা যা বললেন', name + ' নিয়ে ক্রেতারা যা বললেন।', 3.5);
      add('review', '⭐⭐⭐⭐⭐ ' + (fields.reviewer || 'একজন সন্তুষ্ট ক্রেতা'),
        fields.review || 'খুবই ভালো পণ্য, সবাইকে বলব নিতে।', 5,
        { review: fields.review || 'খুবই ভালো পণ্য, সবাইকে বলব নিতে।',
          reviewer: fields.reviewer || 'একজন সন্তুষ্ট ক্রেতা' });
      add('price', priceLine, 'আপনিও নিন — ' + priceLine + '।', 4);
    } else if (fields.type === 'combo') {
      add('combo', name + ' — কম্বো প্যাক!', name + ' কম্বো প্যাকে সব একসাথে পাচ্ছেন।', 5);
      benefits.slice(0, 3).forEach(function (b) {
        add('benefit', b, b + '।', 3, { reasonText: b });
      });
      add('price', priceLine + (fields.oldPrice ? ' (আগে ' + fields.oldPrice + ')' : ''),
        'পুরো কম্বো ' + priceLine + '।', 4);
    } else { /* showcase */
      add('hook', name, 'পরিচয় করিয়ে দিই — ' + name + '।', 4);
      benefits.slice(0, 3).forEach(function (b) {
        add('benefit', b, b + '।', 3.5, { reasonText: b });
      });
      add('price', priceLine + (fields.offer ? ' · ' + fields.offer : ''),
        name + ' ' + priceLine + '। আজই অর্ডার করুন।', 4);
    }
    return scenes;
  }
  function drawAdGraphic(ctx, W, H, t, sc, P, opts) {
    var ad = sceneExtras(sc).ad;
    if (!ad) return;
    var u = Math.min(W, H) / 720;
    var dur = Math.max(1, sc.duration || 4);
    var p = clamp(t / dur, 0, 1);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    function bigText(text, y, size, color) {
      ctx.font = '800 ' + size + 'px ' + fontStack(P);
      ctx.lineWidth = size * 0.16; ctx.strokeStyle = 'rgba(2,6,23,0.88)'; ctx.lineJoin = 'round';
      wrapText(ctx, text, W * 0.9, 2).forEach(function (line, i, arr) {
        var yy = y + (i - (arr.length - 1) / 2) * size * 1.22;
        ctx.strokeText(line, W / 2, yy);
        ctx.fillStyle = color || '#ffffff';
        ctx.fillText(line, W / 2, yy);
      });
    }
    function priceBadge(y) {
      if (!ad.price) return;
      var pop = 1 + Math.sin(t * 4) * 0.03;
      ctx.save();
      ctx.translate(W / 2, y); ctx.scale(pop, pop);
      var label = 'মাত্র ' + ad.price;
      ctx.font = '800 ' + Math.round(54 * u) + 'px ' + fontStack(P);
      var tw = ctx.measureText(label).width + 64 * u;
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
      rr(ctx, -tw / 2, -44 * u, tw, 88 * u, 44 * u);
      ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, 0, 2);
      if (ad.oldPrice) {
        ctx.font = '700 ' + Math.round(34 * u) + 'px ' + fontStack(P);
        var old = 'আগে ' + ad.oldPrice;
        ctx.fillStyle = '#fde68a';
        ctx.fillText(old, 0, 78 * u);
        var ow = ctx.measureText(old).width;
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.moveTo(-ow / 2, 78 * u); ctx.lineTo(ow / 2, 78 * u); ctx.stroke();
      }
      ctx.restore();
    }
    if (ad.phase === 'hook' || ad.phase === 'benefit') {
      bigText(ad.phase === 'hook' ? ad.name : (ad.reasonText || ''), H * 0.14, 58 * u, '#fde047');
      if (ad.offer && ad.phase === 'hook') bigText(ad.offer, H * 0.22, 40 * u, '#ffffff');
      if (ad.type === 'combo' && ad.phase === 'benefit') {
        bigText('🎁 কম্বো প্যাকে আরও আছে!', H * 0.23, 38 * u, '#86efac');
      }
      if (ad.type === 'showcase' && ad.phase === 'benefit') {
        ctx.save();
        ctx.translate(W * 0.84, H * 0.24);
        drawStickerShape(ctx, 'check', 34 * u, '#22c55e');
        ctx.restore();
      }
    } else if (ad.phase === 'reason') {
      /* big numbered badge */
      ctx.save();
      ctx.translate(W * 0.20, H * 0.20);
      var rp = clamp(t / 0.35, 0, 1);
      ctx.scale(0.4 + 0.6 * rp, 0.4 + 0.6 * rp);
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(0, 0, 62 * u, 0, Math.PI * 2);
      ctx.fillStyle = '#0d9488'; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.round(72 * u) + 'px ' + fontStack(P);
      ctx.fillText(bn(ad.reasonNo || 1), 0, 3);
      ctx.restore();
      bigText(ad.reasonText || '', H * 0.20, 52 * u, '#ffffff');
    } else if (ad.phase === 'ba') {
      /* before/after split with moving slider over the product image */
      var img = imgFor(ad.image, opts && opts.onImageLoad);
      var bx = W * 0.08, by = H * 0.16, bw = W * 0.84, bh = H * 0.52;
      var split = bx + bw * (0.15 + 0.7 * (0.5 - 0.5 * Math.cos(p * Math.PI * 2)));
      ctx.save();
      rr(ctx, bx, by, bw, bh, 24 * u); ctx.clip();
      if (img) {
        var s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
        var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        /* after (colour) full, before (grey/dim) left of slider */
        ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
        ctx.save();
        ctx.beginPath(); ctx.rect(bx, by, split - bx, bh); ctx.clip();
        ctx.filter = 'grayscale(1) brightness(0.72)';
        ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
        ctx.filter = 'none';
        ctx.restore();
      } else {
        ctx.fillStyle = '#64748b'; ctx.fillRect(bx, by, split - bx, bh);
        ctx.fillStyle = '#14b8a6'; ctx.fillRect(split, by, bx + bw - split, bh);
      }
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(split - 3 * u, by, 6 * u, bh);
      ctx.beginPath(); ctx.arc(split, by + bh / 2, 30 * u, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.round(30 * u) + 'px sans-serif';
      ctx.fillText('↔', split, by + bh / 2 + 1);
      bigText('আগে', by - 34 * u, 40 * u, '#e2e8f0');
      ctx.save(); ctx.textAlign = 'right';
      ctx.font = '800 ' + Math.round(40 * u) + 'px ' + fontStack(P);
      ctx.lineWidth = 7 * u; ctx.strokeStyle = 'rgba(2,6,23,0.88)';
      ctx.strokeText('পরে', bx + bw, by - 34 * u);
      ctx.fillStyle = '#fde047'; ctx.fillText('পরে', bx + bw, by - 34 * u);
      ctx.restore();
    } else if (ad.phase === 'count') {
      bigText(ad.offer || 'সীমিত সময়ের অফার!', H * 0.13, 52 * u, '#fde047');
      var remain = Math.max(0, Math.ceil(dur - t));
      ctx.save();
      ctx.translate(W / 2, H * 0.30);
      var frac = (dur - t) % 1;
      var cs = 1 + frac * 0.18;
      ctx.scale(cs, cs);
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(0, 0, 86 * u, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7 * u;
      ctx.beginPath();
      ctx.arc(0, 0, 74 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p));
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.round(88 * u) + 'px ' + fontStack(P);
      ctx.fillText(bn(remain), 0, 4);
      ctx.restore();
      priceBadge(H * 0.47);
    } else if (ad.phase === 'review') {
      var cw = W * 0.86, ch = H * 0.34, cx = W / 2, cy = H * 0.34;
      var slide = clamp(t / 0.45, 0, 1);
      ctx.save();
      ctx.translate(cx, cy + (1 - slide) * H * 0.08);
      ctx.globalAlpha = slide;
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      rr(ctx, -cw / 2, -ch / 2, cw, ch, 28 * u);
      ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill();
      ctx.shadowBlur = 0;
      for (var si = 0; si < 5; si++) {
        ctx.save();
        ctx.translate((si - 2) * 74 * u, -ch / 2 + 58 * u);
        var sp2 = clamp((t - 0.2 - si * 0.14) / 0.25, 0, 1);
        ctx.scale(sp2, sp2);
        drawStickerShape(ctx, 'star', 30 * u, '#f59e0b');
        ctx.restore();
      }
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 ' + Math.round(38 * u) + 'px ' + fontStack(P);
      wrapText(ctx, '“' + (ad.review || '') + '”', cw * 0.86, 3).forEach(function (line, i, arr) {
        ctx.fillText(line, 0, 6 * u + (i - (arr.length - 1) / 2) * 50 * u);
      });
      ctx.font = '700 ' + Math.round(32 * u) + 'px ' + fontStack(P);
      ctx.fillStyle = '#0d9488';
      ctx.fillText('— ' + (ad.reviewer || 'সন্তুষ্ট ক্রেতা'), 0, ch / 2 - 42 * u);
      ctx.restore();
    } else if (ad.phase === 'combo') {
      bigText(ad.name + ' কম্বো!', H * 0.12, 54 * u, '#fde047');
      var imgs = (ad.images && ad.images.length ? ad.images : [ad.image]).filter(Boolean);
      var n = Math.min(4, Math.max(1, imgs.length));
      var gw = W * 0.84, cell = gw / n;
      for (var gi = 0; gi < n; gi++) {
        var gim = imgFor(imgs[gi], opts && opts.onImageLoad);
        var gx = W / 2 - gw / 2 + cell * gi + cell * 0.06;
        var gy = H * 0.24 + Math.sin(t * 2.4 + gi * 1.3) * 8 * u;
        var gs = cell * 0.88;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
        rr(ctx, gx, gy, gs, gs, 20 * u);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.clip();
        if (gim) {
          var s3 = Math.max(gs / gim.naturalWidth, gs / gim.naturalHeight);
          ctx.drawImage(gim, gx + (gs - gim.naturalWidth * s3) / 2,
            gy + (gs - gim.naturalHeight * s3) / 2,
            gim.naturalWidth * s3, gim.naturalHeight * s3);
        }
        ctx.restore();
        if (gi < n - 1) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 ' + Math.round(52 * u) + 'px sans-serif';
          ctx.fillText('+', gx + gs + cell * 0.06, gy + gs / 2);
        }
      }
      priceBadge(H * 0.24 + cell + 90 * u);
    } else if (ad.phase === 'price') {
      bigText(ad.name, H * 0.14, 56 * u, '#ffffff');
      priceBadge(H * 0.28);
      if (ad.offer) bigText(ad.offer, H * 0.40, 42 * u, '#fde047');
      if (ad.type === 'before-after') {
        bigText('আগে ↔ পরে — পার্থক্য নিজেই দেখলেন!', H * 0.48, 36 * u, '#93c5fd');
      } else if (ad.type === 'countdown') {
        bigText('⏳ সময় প্রায় শেষ — এখনই নিন!', H * 0.48, 38 * u, '#fca5a5');
      } else if (ad.type === 'combo') {
        bigText('🎁 পুরো কম্বো এক দামে!', H * 0.48, 38 * u, '#86efac');
      } else if (ad.type === 'review') {
        bigText('⭐⭐⭐⭐⭐ ক্রেতাদের পছন্দ!', H * 0.48, 36 * u, '#fde047');
      }
      bigText('আজই অর্ডার করুন!', H * 0.78, 46 * u, '#86efac');
    }
    ctx.restore();
  }

  /* ================= 7. subtitle extras ================= */
  var ENTRY_ANIMS = [
    { id: 'fade', label: 'ফেড (fade)' }, { id: 'pop', label: 'পপ (pop)' },
    { id: 'slide-up', label: 'নিচ থেকে ওঠা (slide-up)' },
    { id: 'typewriter', label: 'টাইপরাইটার (typewriter)' },
    { id: 'bounce', label: 'লাফ (bounce)' }, { id: 'glow', label: 'ঝলক (glow)' },
    { id: 'none', label: 'অ্যানিমেশন নেই' }
  ];
  /* Chunked word caption: words-per-line, entry animation, position,
     line count, tone colour hint, own font — same in preview + render.
     opts: {preset, progress, color, accent, size, bgStyle, localT, dur} */
  function drawSubtitle(ctx, W, H, text, opts, P, sc) {
    opts = opts || {};
    var b = normalizeProject(P);
    var sub = b.subtitle;
    var words = String(text || '').split(/\s+/).filter(Boolean);
    if (!words.length) return -1;
    var progress = clamp(opts.progress == null ? 0 : opts.progress, 0, 1);
    var localT = opts.localT == null ? progress * (opts.dur || 3) : opts.localT;
    /* active word (length-weighted, same honest approximation as P34) */
    var weights = words.map(function (w) { return 2 + Math.min(10, w.length); });
    var totalW = weights.reduce(function (a, c) { return a + c; }, 0);
    var target = progress * totalW, acc = 0, active = words.length - 1;
    for (var i = 0; i < words.length; i++) {
      acc += weights[i];
      if (target < acc) { active = i; break; }
    }
    var wpl = parseInt(sub.wordsPerLine, 10) || 0;
    var maxLines = clamp(parseInt(sub.lines, 10) || 2, 1, 2);
    var preset = opts.preset || 'karaoke';
    var u = Math.min(W, H) / 720;
    var sizeMul = clamp(opts.size || 1, 0.6, 1.9) * (preset === 'big-bold' ? 1.4 : 1);
    var fs = Math.max(15, 34 * u * (W < H ? 1.12 : 1) * sizeMul);
    var tone = toneById(sc ? sceneExtras(sc).tone : 'normal');
    var color = tone.id !== 'normal' ? tone.color : (opts.color || '#ffffff');
    var accent = opts.accent || '#fde047';
    ctx.save();
    ctx.font = '700 ' + fs + 'px ' + fontStack(P, opts.font);
    /* build display lines: fixed words-per-line chunks (page follows the
       active word) or auto wrap */
    var lines = [];
    if (wpl > 0) {
      var perPage = wpl * maxLines;
      var pageStart = Math.floor(active / perPage) * perPage;
      for (var li = 0; li < maxLines; li++) {
        var chunk = [];
        for (var wi = 0; wi < wpl; wi++) {
          var idx = pageStart + li * wpl + wi;
          if (idx < words.length) chunk.push({ w: words[idx], i: idx });
        }
        if (chunk.length) lines.push(chunk);
      }
    } else {
      var maxW = W * 0.86, spaceW0 = ctx.measureText(' ').width;
      var cur = [], curW = 0;
      words.forEach(function (w, idx) {
        var ww = ctx.measureText(w).width;
        if (cur.length && curW + spaceW0 + ww > maxW) { lines.push(cur); cur = []; curW = 0; }
        cur.push({ w: w, i: idx }); curW += (cur.length > 1 ? spaceW0 : 0) + ww;
      });
      if (cur.length) lines.push(cur);
      if (lines.length > maxLines) {
        var activeLine = 0;
        lines.forEach(function (line, li2) {
          line.forEach(function (o) { if (o.i === active) activeLine = li2; });
        });
        var start = clamp(activeLine - (maxLines - 1), 0, lines.length - maxLines);
        lines = lines.slice(start, start + maxLines);
      }
    }
    /* typewriter: reveal characters across the first 60% of the line */
    var typeChars = Infinity;
    if (sub.entry === 'typewriter') {
      var fullLen = words.join(' ').length;
      typeChars = Math.floor(clamp(localT / Math.max(0.4, (opts.dur || 3) * 0.6), 0, 1) * fullLen);
    }
    var lineH = fs * 1.38;
    var boxH = lines.length * lineH + 26 * u;
    var pos = sub.position || opts.position || 'bottom';
    var boxY = pos === 'top' ? H * 0.035 : pos === 'middle' ? (H - boxH) / 2 : H - boxH - H * 0.04;
    /* entry animation over the first 0.45 s of the caption line */
    var ep = clamp(localT / 0.45, 0, 1);
    ctx.translate(W / 2, boxY + boxH / 2);
    if (sub.entry === 'fade') ctx.globalAlpha = ep;
    else if (sub.entry === 'pop') { var ps = 0.6 + 0.45 * ep - 0.05 * ep * ep; ctx.scale(ps, ps); ctx.globalAlpha = clamp(ep * 1.6, 0, 1); }
    else if (sub.entry === 'slide-up') { ctx.translate(0, (1 - ep) * H * 0.06); ctx.globalAlpha = ep; }
    else if (sub.entry === 'bounce') ctx.translate(0, -Math.abs(Math.sin(ep * Math.PI * 2)) * (1 - ep) * H * 0.03);
    else if (sub.entry === 'glow') { ctx.shadowColor = accent; ctx.shadowBlur = (1 - ep) * 34 * u + 6 * u; }
    ctx.translate(-W / 2, -(boxY + boxH / 2));
    var bgStyle = opts.bgStyle || (preset === 'minimal' ? 'none' : 'dark');
    if (bgStyle !== 'none') {
      rr(ctx, W * 0.045, boxY, W * 0.91, boxH, 16 * u);
      ctx.fillStyle = bgStyle === 'light' ? 'rgba(255,255,255,0.90)'
        : bgStyle === 'brand' ? 'rgba(13,148,136,0.88)' : 'rgba(2,6,23,0.72)';
      ctx.fill();
    }
    ctx.textBaseline = 'middle';
    var spaceW = ctx.measureText(' ').width;
    var shown = 0;
    lines.forEach(function (line, li3) {
      var widths = line.map(function (o) { return ctx.measureText(o.w).width; });
      var totalLineW = widths.reduce(function (a, c) { return a + c; }, 0) + spaceW * (line.length - 1);
      var x = W / 2 - totalLineW / 2;
      var y = boxY + 13 * u + lineH * (li3 + 0.5);
      line.forEach(function (o, oi) {
        var wordText = o.w;
        if (typeChars !== Infinity) {
          var remain = typeChars - shown;
          wordText = remain <= 0 ? '' : o.w.slice(0, remain);
          shown += o.w.length + 1;
        }
        if (wordText) {
          ctx.save();
          ctx.textAlign = 'left';
          var isActive = o.i === active, isPast = o.i < active;
          if (preset === 'box' && isActive) {
            ctx.fillStyle = accent;
            rr(ctx, x - 6 * u, y - fs * 0.66, widths[oi] + 12 * u, fs * 1.32, 9 * u);
            ctx.fill();
          }
          if (bgStyle === 'none' || preset === 'minimal') {
            ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 7 * u;
          }
          if (preset === 'karaoke') ctx.fillStyle = (isPast || isActive) ? accent : color;
          else if (preset === 'box') ctx.fillStyle = isActive ? '#111827' : color;
          else if (preset === 'minimal') {
            ctx.globalAlpha *= isActive ? 1 : 0.55;
            ctx.fillStyle = isActive ? accent : color;
          } else ctx.fillStyle = isActive ? accent : color;
          if (preset === 'big-bold') {
            ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(2,6,23,0.9)'; ctx.lineJoin = 'round';
            ctx.strokeText(wordText, x, y);
          }
          ctx.fillText(wordText, x, y);
          if (preset === 'underline' && isActive) {
            ctx.shadowBlur = 0; ctx.fillStyle = accent;
            rr(ctx, x, y + fs * 0.58, widths[oi], Math.max(3, fs * 0.11), fs * 0.05);
            ctx.fill();
          }
          ctx.restore();
        }
        x += widths[oi] + spaceW;
      });
    });
    ctx.restore();
    return active;
  }

  /* ================= 8. music tempo / category / SFX volumes ================= */
  var MUSIC_CATS = [
    { id: 'all', label: 'সব ধরনের গান' },
    { id: 'pad', label: 'শান্ত প্যাড' }, { id: 'pluck', label: 'হালকা প্লাক' },
    { id: 'flute', label: 'বাঁশি-ভাব' }, { id: 'beat', label: 'বিট / উৎসাহী' },
    { id: 'dark', label: 'রহস্যময়' }, { id: 'mood', label: 'মুড ট্র্যাক (Phase 36)' }
  ];
  function musicRate(P) {
    var bpm = clamp(parseInt(normalizeProject(P).music.bpm, 10) || 120, 60, 180);
    return bpm / 120;
  }
  function sfxVolumeFor(P, sfxId, fallback) {
    var m = normalizeProject(P).music;
    if (sfxId === 'pop') return clamp(parseInt(m.popVol, 10) || 0, 0, 100);
    if (sfxId === 'whoosh') return clamp(parseInt(m.whooshVol, 10) || 0, 0, 100);
    return fallback == null ? 70 : fallback;
  }
  /* Hide non-matching options in a host BGM <select>. Track mood comes
     from CS2Data.BGM when present; "mood:" ids are Phase 36 mood tracks. */
  function filterMusicSelect(sel, category) {
    if (!sel) return 0;
    var data = (global.CS2Data && global.CS2Data.BGM) || [];
    var shown = 0;
    Array.prototype.forEach.call(sel.options, function (opt) {
      var id = opt.value;
      var track = data.filter(function (b) { return b.id === id; })[0];
      var cat = id === 'none' ? 'all'
        : id.indexOf('mood:') === 0 ? 'mood'
        : (track && track.mood) || 'all';
      var show = !category || category === 'all' || cat === category || id === 'none';
      opt.hidden = !show;
      opt.disabled = !show;
      if (show) shown++;
    });
    return shown;
  }

  /* ================= 5. export upgrades ================= */
  /* --- real animated GIF (GIF89a, 3-3-2 palette, LZW) --- */
  function gifEncode(frames, W, H, delayCs) {
    var bytes = [];
    function pushStr(s) { for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); }
    function push16(v) { bytes.push(v & 255, (v >> 8) & 255); }
    pushStr('GIF89a'); push16(W); push16(H);
    bytes.push(0xF7, 0, 0); /* 256-colour global palette */
    for (var pi = 0; pi < 256; pi++) {
      bytes.push(((pi >> 5) & 7) * 36, ((pi >> 2) & 7) * 36, (pi & 3) * 85);
    }
    /* NETSCAPE loop */
    bytes.push(0x21, 0xFF, 11); pushStr('NETSCAPE2.0');
    bytes.push(3, 1, 0, 0, 0);
    frames.forEach(function (idx) {
      bytes.push(0x21, 0xF9, 4, 0); push16(delayCs); bytes.push(0, 0);
      bytes.push(0x2C); push16(0); push16(0); push16(W); push16(H); bytes.push(0);
      bytes.push(8); /* LZW min code size */
      var data = lzwEncode(idx, 8);
      for (var o = 0; o < data.length; o += 255) {
        var chunk = data.slice(o, o + 255);
        bytes.push(chunk.length);
        for (var ci = 0; ci < chunk.length; ci++) bytes.push(chunk[ci]);
      }
      bytes.push(0);
    });
    bytes.push(0x3B);
    return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
  }
  function lzwEncode(indices, minCode) {
    var clear = 1 << minCode, eoi = clear + 1;
    var out = [], cur = 0, curBits = 0;
    var codeSize, dict, nextCode;
    function reset() {
      dict = {}; nextCode = eoi + 1; codeSize = minCode + 1;
      for (var i = 0; i < clear; i++) dict[i] = i;
    }
    function emit(code) {
      cur |= code << curBits; curBits += codeSize;
      while (curBits >= 8) { out.push(cur & 255); cur >>= 8; curBits -= 8; }
    }
    reset();
    emit(clear);
    var prefix = indices[0];
    for (var i = 1; i < indices.length; i++) {
      var k = indices[i];
      var key = prefix * 256 + k;
      if (dict[key] !== undefined) { prefix = dict[key]; continue; }
      emit(prefix);
      if (nextCode < 4096) {
        dict[key] = nextCode++;
        if (nextCode - 1 >= (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clear); reset();
      }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (curBits > 0) out.push(cur & 255);
    return out;
  }
  function frameToIndices(ctx, W, H) {
    var img = ctx.getImageData(0, 0, W, H).data;
    var idx = new Uint8Array(W * H);
    for (var i = 0, j = 0; i < img.length; i += 4, j++) {
      idx[j] = ((img[i] >> 5) << 5) | ((img[i + 1] >> 5) << 2) | (img[i + 2] >> 6);
    }
    return idx;
  }
  /* adapter: {drawFrame(ctx,W,H,t), duration(), format(), name()} */
  function exportGif(adapter, opts) {
    opts = opts || {};
    var width = clamp(parseInt(opts.width, 10) || 360, 160, 720);
    var fps = clamp(parseInt(opts.fps, 10) || 10, 4, 20);
    var fmt = adapter.format ? adapter.format() : '9:16';
    var ratio = fmt === '16:9' ? 9 / 16 : fmt === '1:1' ? 1 : fmt === '4:5' ? 5 / 4
      : fmt === '21:9' ? 9 / 21 : 16 / 9;
    var W = width, H = Math.round(width * ratio / 2) * 2;
    var dur = Math.max(0.5, Math.min(30, adapter.duration()));
    var count = Math.max(2, Math.round(dur * fps));
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var frames = [];
    var i = 0;
    return new Promise(function (resolve, reject) {
      (function step() {
        var batch = 0;
        while (i < count && batch < 6) {
          adapter.drawFrame(ctx, W, H, Math.min(dur - 0.01, i / fps));
          frames.push(frameToIndices(ctx, W, H));
          i++; batch++;
        }
        if (opts.onProgress) opts.onProgress(Math.round(i / count * 100));
        if (i < count) { setTimeout(step, 0); return; }
        try {
          var blob = gifEncode(frames, W, H, Math.max(2, Math.round(100 / fps)));
          resolve({ blob: blob, W: W, H: H, frames: count, fps: fps });
        } catch (e) { reject(e); }
      })();
    });
  }
  /* --- transparent WebM (alpha) with honest verification + fallbacks --- */
  function recordAlphaVideo(adapter, opts) {
    opts = opts || {};
    var W = opts.W || 540, H = opts.H || 960;
    var dur = Math.max(0.5, Math.min(30, adapter.duration()));
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { alpha: true });
    var stream = canvas.captureStream(30);
    var mime = '';
    ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].forEach(function (m) {
      if (!mime && global.MediaRecorder && MediaRecorder.isTypeSupported(m)) mime = m;
    });
    if (!mime) return Promise.reject(new Error('এই ব্রাউজারে WebM রেকর্ডিং চলে না।'));
    var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    var done = new Promise(function (res) { rec.onstop = res; });
    var preload = Promise.resolve();
    if (adapter.getProject) {
      var proj = adapter.getProject();
      var srcs = [];
      ((proj && proj.scenes) || []).forEach(function (sc) {
        if (sc.cutoutImage) srcs.push(sc.cutoutImage);
        if (sc.bgImage) srcs.push(sc.bgImage);
        var e = sc.p37b || {};
        if (e.ad && e.ad.image) srcs.push(e.ad.image);
      });
      preload = Promise.all(srcs.map(function (src) {
        return new Promise(function (resolve) {
          var img = imgFor(src, resolve);
          if (img) resolve(); else setTimeout(resolve, 1200);
        });
      }));
    }
    function drawAt(t) {
      ctx.clearRect(0, 0, W, H);
      if (opts.greenScreen) { ctx.fillStyle = '#00b140'; ctx.fillRect(0, 0, W, H); }
      adapter.drawTransparent(ctx, W, H, t);
    }
    var t0 = performance.now();
    return preload.then(function () {
      drawAt(0);
      rec.start(200);
      t0 = performance.now();
      return new Promise(function (resolve) {
      (function frame(now) {
        var t = (now - t0) / 1000;
        if (opts.onProgress) opts.onProgress(Math.min(100, Math.round(t / dur * 100)));
        if (t >= dur) { drawAt(dur - 0.01); setTimeout(function () { rec.stop(); }, 100); resolve(); return; }
        drawAt(t);
        requestAnimationFrame(frame);
      })(t0);
      });
    }).then(function () { return done; }).then(function () {
      return { blob: new Blob(chunks, { type: 'video/webm' }), W: W, H: H, mime: mime };
    });
  }
  /* Decode the recorded file and check real alpha pixels survive. */
  function verifyAlpha(blob) {
    return new Promise(function (resolve) {
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true;
      var url = URL.createObjectURL(blob);
      var settled = false;
      function finish(ok, note) {
        if (settled) return; settled = true;
        URL.revokeObjectURL(url);
        resolve({ alpha: ok, note: note });
      }
      v.onloadedmetadata = function () {
        v.currentTime = Math.min(0.4, (v.duration || 1) / 2);
      };
      v.onseeked = function () {
        try {
          var cv = document.createElement('canvas');
          cv.width = Math.min(160, v.videoWidth || 160);
          cv.height = Math.max(2, Math.round(cv.width * (v.videoHeight || 160) / (v.videoWidth || 160)));
          var cx = cv.getContext('2d', { willReadFrequently: true });
          cx.clearRect(0, 0, cv.width, cv.height);
          cx.drawImage(v, 0, 0, cv.width, cv.height);
          var data = cx.getImageData(0, 0, cv.width, cv.height).data;
          var transparent = 0, opaque = 0;
          for (var i = 3; i < data.length; i += 16) {
            if (data[i] < 40) transparent++; else if (data[i] > 200) opaque++;
          }
          finish(transparent > 20 && opaque > 5,
            'স্বচ্ছ পিক্সেল ' + transparent + ', অস্বচ্ছ ' + opaque);
        } catch (e) { finish(false, 'যাচাই করা যায়নি: ' + e.message); }
      };
      v.onerror = function () { finish(false, 'ভিডিও ফাইলটি পড়া যায়নি'); };
      setTimeout(function () { finish(false, 'যাচাইয়ে সময় শেষ'); }, 8000);
      v.src = url;
    });
  }
  function exportPngSequence(adapter, opts) {
    opts = opts || {};
    var W = opts.W || 540, H = opts.H || 960, fps = opts.fps || 12;
    var dur = Math.max(0.5, Math.min(15, adapter.duration()));
    var count = Math.max(2, Math.round(dur * fps));
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { alpha: true });
    var files = [];
    var i = 0;
    return new Promise(function (resolve) {
      (function step() {
        if (i >= count) { resolve(files); return; }
        ctx.clearRect(0, 0, W, H);
        adapter.drawTransparent(ctx, W, H, Math.min(dur - 0.01, i / fps));
        canvas.toBlob(function (blob) {
          files.push({ blob: blob, name: 'frame-' + ('000' + (i + 1)).slice(-3) + '.png' });
          i++;
          if (opts.onProgress) opts.onProgress(Math.round(i / count * 100));
          setTimeout(step, 0);
        }, 'image/png');
      })();
    });
  }
  /* --- all sizes together (sequential, progress, individual downloads) --- */
  function exportAllSizes(adapter, opts) {
    opts = opts || {};
    var formats = opts.formats || ['9:16', '16:9', '1:1'];
    var results = [];
    var chain = Promise.resolve();
    formats.forEach(function (fmt, i) {
      chain = chain.then(function () {
        if (opts.onProgress) {
          opts.onProgress(Math.round(i / formats.length * 100),
            bn(i + 1) + '/' + bn(formats.length) + ' — ' + fmt + ' বানানো হচ্ছে…');
        }
        return adapter.renderAt(fmt).then(function (res) {
          results.push({ format: fmt, blob: res.blob, ext: res.ext || 'mp4',
            W: res.W, H: res.H });
          if (opts.onEach) opts.onEach(results[results.length - 1]);
        });
      });
    });
    return chain.then(function () {
      if (opts.onProgress) opts.onProgress(100, 'সব সাইজ তৈরি।');
      return results;
    });
  }

  /* ================= 9. my templates ================= */
  var LS_TEMPLATES = 'munajat-my-templates-v1';
  function listTemplates() {
    try {
      var v = JSON.parse(localStorage.getItem(LS_TEMPLATES) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function writeTemplates(list) {
    localStorage.setItem(LS_TEMPLATES, JSON.stringify(list));
  }
  /* Snapshot the look/layout settings of a project (not its scenes). */
  function snapshotSettings(P, app) {
    normalizeProject(P);
    return {
      kind: 'munajat-template', version: 1, app: app || '',
      name: '', created: Date.now(),
      settings: {
        style: P.style || '', format: P.format || '9:16',
        captionStyle: clone(P.captionStyle || {}),
        wordCaption: clone(P.wordCaption || {}),
        brandKitId: P.brandKitId || '',
        cinema: clone(P.cinema || {}),
        music: clone(P.music || {}),
        watermark: P.watermark || '',
        logoPosition: P.logoPosition || 'top-right',
        logoSize: P.logoSize || 100,
        subtitles: P.subtitles !== false,
        p37b: clone(P.p37b)
      }
    };
  }
  function applySettings(P, tpl) {
    if (!P || !tpl || !tpl.settings) throw new Error('টেমপ্লেটটি ঠিক নয়।');
    var s = tpl.settings;
    if (s.style) P.style = s.style;
    if (s.format) { P.format = s.format; if (P.render) P.render.format = s.format; }
    if (s.captionStyle) P.captionStyle = Object.assign({}, P.captionStyle, clone(s.captionStyle));
    if (s.wordCaption) P.wordCaption = Object.assign({}, P.wordCaption, clone(s.wordCaption));
    if (s.brandKitId !== undefined) P.brandKitId = s.brandKitId;
    if (s.cinema) P.cinema = Object.assign({}, P.cinema, clone(s.cinema));
    if (s.music) P.music = Object.assign({}, P.music, clone(s.music));
    if (s.watermark !== undefined) P.watermark = s.watermark;
    if (s.logoPosition) P.logoPosition = s.logoPosition;
    if (s.logoSize) P.logoSize = s.logoSize;
    if (s.subtitles !== undefined) P.subtitles = s.subtitles;
    if (s.p37b) P.p37b = clone(s.p37b);
    normalizeProject(P);
    return P;
  }
  function validateTemplate(obj) {
    if (!obj || typeof obj !== 'object') {
      throw new Error('ফাইলটি টেমপ্লেট নয় — JSON ফাইলটি পড়া যায়নি।');
    }
    if (obj.kind !== 'munajat-template' || !obj.settings
        || typeof obj.settings !== 'object') {
      throw new Error('এটি মুনাজাত টেমপ্লেট ফাইল নয় — “টেমপ্লেট JSON” দিয়ে বের করা ফাইল দিন।');
    }
    return obj;
  }
  function saveTemplate(name, P, app) {
    if (!name || !name.trim()) throw new Error('আগে টেমপ্লেটের নাম লিখুন।');
    var tpl = snapshotSettings(P, app);
    tpl.id = uid('tpl'); tpl.name = name.trim();
    var list = listTemplates();
    list.unshift(tpl);
    writeTemplates(list);
    return tpl;
  }
  function deleteTemplate(id) {
    writeTemplates(listTemplates().filter(function (t) { return t.id !== id; }));
  }
  function importTemplateText(text) {
    var obj;
    try { obj = JSON.parse(text); }
    catch (e) { throw new Error('ফাইলটি JSON নয় — মুনাজাত টেমপ্লেটের .json ফাইল দিন।'); }
    validateTemplate(obj);
    if (!obj.id) obj.id = uid('tpl');
    if (!obj.name) obj.name = 'আমদানি করা টেমপ্লেট';
    var list = listTemplates().filter(function (t) { return t.id !== obj.id; });
    list.unshift(obj);
    writeTemplates(list);
    return obj;
  }

  /* ================= panel UI (mounted in Magic / CS2 / MotionZ) ================= */
  var cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    var st = document.createElement('style');
    st.textContent = [
      '.p37b details{border:1px solid var(--border,#cbd5e1);border-radius:12px;padding:10px 12px;margin:10px 0}',
      '.p37b summary{cursor:pointer;font-weight:700;font-size:15px}',
      '.p37b .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}',
      '.p37b .row>div{flex:1 1 160px}',
      '.p37b label{display:block;font-size:13px;margin-bottom:4px;opacity:.85}',
      '.p37b select,.p37b input[type=text],.p37b input[type=number],.p37b textarea{width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid var(--border,#cbd5e1);background:var(--surface,#fff);color:inherit;font:inherit}',
      '.p37b input[type=range]{width:100%}',
      '.p37b .btnrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
      '.p37b .muted{opacity:.75;font-size:13px}',
      '.p37b .stickergrid{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
      '.p37b .stickergrid button{padding:6px 9px;border-radius:999px;border:1px solid var(--border,#cbd5e1);background:var(--surface,#fff);color:inherit;cursor:pointer;font:inherit;font-size:13px}',
      '.p37b .listrow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px}',
      '.p37b progress{width:100%;margin-top:8px}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function options(list, selected, valueKey, labelKey) {
    return list.map(function (o) {
      var v = valueKey ? o[valueKey] : o.id;
      var l = labelKey ? o[labelKey] : o.label;
      return '<option value="' + esc(v) + '"' + (String(v) === String(selected) ? ' selected' : '')
        + '>' + esc(l) + '</option>';
    }).join('');
  }
  /* adapter: {app, getProject, save, draw, status(msg,kind), currentScene(),
     drawFrame(ctx,W,H,t), drawTransparent(ctx,W,H,t), duration(), format(),
     name(), renderAt(fmt), subtitleCues(), downloadThumb(), canvasEl(),
     musicSelectEl(), createAdVariant(name,seed), applyAdToCurrent(scenes,fields),
     refreshHost()} — optional members hide their controls honestly. */
  function mountPanel(el, adapter) {
    if (!el || el._p37bMounted) return null;
    el._p37bMounted = true;
    injectCss();
    var isMagic = adapter.app === 'magic';
    el.innerHTML =
      '<div class="p37b">'
      + '<h2>✨ Phase 37 — নতুন টুলস</h2>'
      + '<p class="muted">সিনেমাটিক/কোলাজ মোড, বিজ্ঞাপন, GIF/স্বচ্ছ এক্সপোর্ট, নিজের ফন্ট, '
      + 'সাবটাইটেল সাজ, গানের গতি, আমার টেমপ্লেট, স্টিকার ও লেয়ার — প্রিভিউ আর রেন্ডারে একই দেখাবে।</p>'

      + '<details open><summary>🎬 মোড: সিনেমাটিক / পেপার কোলাজ</summary>'
      + '<div class="row"><div><label>মোড বাছুন</label><select data-f="mode">'
      + options(MODES, 'none') + '</select></div>'
      + '<div><label>সিনেমাটিক ধরন</label><select data-f="cinePreset">'
      + options(CINE_PRESETS, 'push') + '</select></div>'
      + '<div><label>মোডের জোর: <span data-f="modeIntensityVal">৭০</span>%</label>'
      + '<input type="range" min="0" max="100" value="70" data-f="modeIntensity"></div></div>'
      + '<p class="muted">সিনেমাটিক: ধীর পুশ/অরবিট ক্যামেরা, আলোর রশ্মি, ভিনিয়েট, ফিল্ম গ্রেইন। '
      + 'কোলাজ ডকুমেন্টারি: খবরের কাগজের ভাব, হাফটোন, ছেঁড়া কাগজ, টেপ ও সিল। '
      + 'কোলাজ রঙিন: উজ্জ্বল কাগজের আকার ও স্টপ-মোশন ঝাঁকুনি।</p></details>'

      + (isMagic
        ? '<details><summary>🛍 প্রোডাক্ট বিজ্ঞাপন — ৬ ধরন</summary>'
          + '<div class="row"><div><label>বিজ্ঞাপনের ধরন</label><select data-f="adType">'
          + options(AD_TYPES, 'showcase') + '</select></div>'
          + '<div><label>স্টাইল</label><select data-f="adStyle">'
          + '<option value="auto">অটো (প্রজেক্টের স্টাইল)</option>'
          + '<option value="deshi-family">দেশি পরিবার</option>'
          + '<option value="cinematic">সিনেমাটিক</option>'
          + '<option value="flat-explainer">ফ্ল্যাট এক্সপ্লেইনার</option>'
          + '<option value="gram-bangla-2d">গ্রাম বাংলা 2D</option></select></div></div>'
          + '<div class="row"><div><label>পণ্যের নাম</label><input type="text" data-f="adName" placeholder="যেমন: খাঁটি সরিষার তেল ১ লিটার"></div>'
          + '<div><label>দাম</label><input type="text" data-f="adPrice" placeholder="৳৪৯৯"></div>'
          + '<div><label>আগের দাম</label><input type="text" data-f="adOldPrice" placeholder="৳৬৫০"></div>'
          + '<div><label>অফারের লেখা</label><input type="text" data-f="adOffer" placeholder="আজই অর্ডারে ডেলিভারি ফ্রি"></div></div>'
          + '<div class="row"><div><label>সুবিধা (প্রতি লাইনে একটি)</label>'
          + '<textarea rows="3" data-f="adBenefits" placeholder="১০০% খাঁটি&#10;ঘানিতে ভাঙানো&#10;সারাদেশে ডেলিভারি"></textarea></div>'
          + '<div><label>ক্রেতার মন্তব্য (রিভিউ ধরনে)</label>'
          + '<textarea rows="2" data-f="adReview" placeholder="খুবই ভালো পণ্য!"></textarea>'
          + '<label style="margin-top:6px">ক্রেতার নাম</label><input type="text" data-f="adReviewer" placeholder="রহিমা বেগম, ঢাকা"></div></div>'
          + '<div class="row"><div><label>পণ্যের ছবি (একাধিক দিলে প্রতিটির জন্য আলাদা বিজ্ঞাপন প্রজেক্ট হবে)</label>'
          + '<input type="file" accept="image/*" multiple data-f="adImages"></div></div>'
          + '<div class="btnrow"><button type="button" class="btn" data-act="adCurrent">এই প্রজেক্টে বিজ্ঞাপন বসান</button>'
          + '<button type="button" class="btn ghost" data-act="adVariants">ছবি অনুযায়ী আলাদা প্রজেক্ট বানান</button></div>'
          + '<p class="muted">Brand Kit বাছাই করা থাকলে বিজ্ঞাপনেও লোগো/রঙ আসবে। দাম ও অফার নিজে যাচাই করুন — মিথ্যা দাবি নয়।</p></details>'
        : '')

      + '<details><summary>⬇ এক্সপোর্ট আপগ্রেড: GIF / স্বচ্ছ / সব সাইজ</summary>'
      + '<div class="row"><div><label>GIF প্রস্থ (px)</label><select data-f="gifWidth">'
      + '<option value="240">২৪০ (ছোট ফাইল)</option><option value="360" selected>৩৬০</option>'
      + '<option value="480">৪৮০</option><option value="720">৭২০ (বড় ফাইল)</option></select></div>'
      + '<div><label>GIF fps</label><select data-f="gifFps">'
      + '<option value="8">৮</option><option value="10" selected>১০</option>'
      + '<option value="12">১২</option><option value="15">১৫</option></select></div></div>'
      + '<p class="muted">GIF-এ শব্দ থাকে না এবং ফাইল বড় হতে পারে — ছোট প্রস্থ/fps-এ ফাইল ছোট হয়। '
      + 'স্বচ্ছ ভিডিওতে শুধু চরিত্র/স্টিকার/ক্যাপশন থাকে (পেছনের দৃশ্য নয়)।</p>'
      + '<div class="btnrow">'
      + '<button type="button" class="btn" data-act="gif">🎞 GIF বানান ও ডাউনলোড</button>'
      + '<button type="button" class="btn ghost" data-act="alpha">🫥 স্বচ্ছ WebM (alpha যাচাইসহ)</button>'
      + '<button type="button" class="btn ghost" data-act="pngseq">🖼 স্বচ্ছ PNG সিকোয়েন্স</button>'
      + '<button type="button" class="btn ghost" data-act="green">🟩 গ্রিন-স্ক্রিন WebM</button>'
      + '<button type="button" class="btn ghost" data-act="allsizes">📐 সব সাইজ একসাথে (9:16+16:9+1:1)</button>'
      + '</div>'
      + '<label class="check-label" style="margin-top:10px"><input type="checkbox" data-f="includeSrt"> ভিডিও রেন্ডারের সাথে SRT সাবটাইটেল ফাইলও ডাউনলোড</label>'
      + '<label class="check-label"><input type="checkbox" data-f="includeThumb"> ভিডিও রেন্ডারের সাথে থাম্বনেইল PNG-ও ডাউনলোড</label>'
      + '<progress data-f="expProgress" value="0" max="100" hidden></progress>'
      + '<div data-f="expResults"></div></details>'

      + '<details><summary>🔤 ফন্ট: নিজের ফন্ট + বাংলা ফন্ট</summary>'
      + '<div class="row"><div><label>ক্যাপশন/থাম্বনেইল/লেখার ফন্ট</label><select data-f="fontFamily"></select></div>'
      + '<div><label>নিজের ফন্ট আপলোড (.ttf/.otf, এই ব্রাউজারেই থাকবে)</label>'
      + '<input type="file" accept=".ttf,.otf" data-f="fontFile"></div></div>'
      + '<div data-f="fontList"></div>'
      + '<p class="muted">বিল্ট-ইন বাংলা ফন্ট Google Fonts থেকে লোড হয় (ইন্টারনেট লাগে); '
      + 'আপলোড করা ফন্ট অফলাইনেও চলবে।</p></details>'

      + '<details><summary>💬 সাবটাইটেল সাজ</summary>'
      + '<div class="row"><div><label>ঢোকার অ্যানিমেশন</label><select data-f="subEntry">'
      + options(ENTRY_ANIMS, 'fade') + '</select></div>'
      + '<div><label>প্রতি লাইনে শব্দ</label><select data-f="subWpl">'
      + '<option value="0">অটো</option><option value="1">১</option><option value="2">২</option>'
      + '<option value="3">৩</option><option value="4">৪</option><option value="6">৬</option></select></div>'
      + '<div><label>অবস্থান</label><select data-f="subPos">'
      + '<option value="bottom">নিচে</option><option value="middle">মাঝখানে</option>'
      + '<option value="top">উপরে</option></select></div>'
      + '<div><label>লাইন সংখ্যা</label><select data-f="subLines">'
      + '<option value="1">১ লাইন</option><option value="2">২ লাইন</option></select></div></div>'
      + '<p class="muted">শব্দ-হাইলাইট প্রিসেটের সাথেই কাজ করে, প্রিভিউ ও রেন্ডারে একই।</p></details>'

      + '<details><summary>🎵 গানের গতি (BPM) ও শব্দ</summary>'
      + '<div class="row"><div><label>গানের গতি: <span data-f="bpmVal">১২০</span> BPM</label>'
      + '<input type="range" min="60" max="180" step="2" value="120" data-f="bpm"></div>'
      + '<div><label>গানের ধরন (ফিল্টার)</label><select data-f="musicCat">'
      + options(MUSIC_CATS, 'all') + '</select></div></div>'
      + '<div class="row"><div><label>পপ শব্দের আওয়াজ: <span data-f="popVal">৭০</span>%</label>'
      + '<input type="range" min="0" max="100" value="70" data-f="popVol"></div>'
      + '<div><label>হুশ শব্দের আওয়াজ: <span data-f="whooshVal">৭০</span>%</label>'
      + '<input type="range" min="0" max="100" value="70" data-f="whooshVol"></div></div>'
      + '<p class="muted">সৎ নোট: BPM বদলালে গানের গতি বদলায়, সাথে সুরের পিচও একটু বদলায় '
      + '(playbackRate) — ১২০ BPM-এ আসল গতি।</p></details>'

      + '<details><summary>🗂 আমার টেমপ্লেট</summary>'
      + '<div class="row"><div><label>টেমপ্লেটের নাম</label>'
      + '<input type="text" data-f="tplName" placeholder="যেমন: আমার রিলস লুক"></div></div>'
      + '<div class="btnrow"><button type="button" class="btn" data-act="tplSave">বর্তমান সাজ সংরক্ষণ করুন</button>'
      + '<label class="btn ghost" style="cursor:pointer">📂 টেমপ্লেট ফাইল খুলুন'
      + '<input type="file" accept=".json,application/json" data-f="tplFile" hidden></label></div>'
      + '<div data-f="tplList"></div>'
      + '<p class="muted">স্টাইল, ক্যাপশন, Brand Kit, মোড, ফন্ট, গান ও লেআউট সাজ সংরক্ষিত হয় — দৃশ্য নয়। '
      + 'JSON ফাইল বের করে অন্য ব্রাউজার/ডিভাইসে নেওয়া যায়।</p></details>'

      + '<details><summary>💭 এই দৃশ্য: ভাবনা, ঢঙ, স্টিকার, লেয়ার</summary>'
      + '<p class="muted" data-f="sceneNote">চলতি দৃশ্যে বসবে।</p>'
      + '<label class="check-label"><input type="checkbox" data-f="thinking"> 💭 ভাবনার বুদবুদ দেখাও</label>'
      + '<div class="row"><div><label>ভাবনার লেখা</label>'
      + '<input type="text" data-f="thought" placeholder="যেমন: আজ তো বিল আমাকেই দিতে হবে…"></div>'
      + '<div><label>বলার ঢঙ (ভয়েস প্রম্পট + ক্যাপশনের রঙে প্রভাব)</label><select data-f="tone">'
      + options(TONES, 'normal') + '</select></div></div>'
      + '<div class="row"><div><label>স্টিকারের রঙ</label><input type="color" value="#f59e0b" data-f="stickerColor"></div>'
      + '<div><label>স্টিকারের আকার: <span data-f="stickerSizeVal">১০০</span>%</label>'
      + '<input type="range" min="40" max="260" value="100" data-f="stickerSize"></div>'
      + '<div><label>স্টিকার অ্যানিমেশন</label><select data-f="stickerAnim">'
      + '<option value="pop">পপ</option><option value="float">ভাসা</option>'
      + '<option value="spin">ঘূর্ণন</option><option value="none">নেই</option></select></div>'
      + '<div><label>জিনিসের নড়াচড়া (স্টিকার/লেয়ার)</label><select data-f="objMotion">'
      + '<option value="none">নেই</option><option value="float">ভাসা (float)</option>'
      + '<option value="spin">ঘূর্ণন (spin)</option><option value="bounce">লাফ (bounce)</option></select></div></div>'
      + '<p class="muted" style="margin-bottom:0">স্টিকার বসাতে নামে চাপ দিন (৩২টি নিজস্ব স্টিকার):</p>'
      + '<div class="stickergrid" data-f="stickerGrid">'
      + STICKERS.map(function (s) {
          return '<button type="button" data-sticker="' + s.id + '">' + esc(s.label) + '</button>';
        }).join('')
      + '</div>'
      + '<div data-f="stickerList"></div>'
      + '<div class="row"><div><label>নতুন লেখা লেয়ার</label>'
      + '<input type="text" data-f="layerText" placeholder="লেখা লিখুন"></div>'
      + '<div><label>লেয়ারের রঙ</label><input type="color" value="#ffffff" data-f="layerColor"></div>'
      + '<div><label>ছবি লেয়ার</label><input type="file" accept="image/*" data-f="layerImage"></div></div>'
      + '<div class="btnrow"><button type="button" class="btn ghost" data-act="layerAddText">➕ লেখা লেয়ার যোগ</button></div>'
      + '<div data-f="layerList"></div>'
      + '<p class="muted">লেয়ার প্রিভিউ ক্যানভাসে টেনে (drag) সরানো যায়; আকার স্লাইডারে বদলান।</p>'
      + '</details>'
      + '</div>';

    function q(f) { return el.querySelector('[data-f="' + f + '"]'); }
    function P() { return adapter.getProject(); }
    function b() { return normalizeProject(P()); }
    function status(msg, kind) { if (adapter.status) adapter.status(msg, kind); }
    function changed(redraw) {
      adapter.save();
      if (redraw !== false && adapter.draw) adapter.draw();
    }
    var selectedLayerId = '';

    function refreshFonts() {
      var sel = q('fontFamily');
      var cur = b().fontFamily || '';
      var html = '<option value="">ডিফল্ট (প্রজেক্ট/Brand Kit ফন্ট)</option>'
        + BUILTIN_FONTS.map(function (f) {
            return '<option value="' + esc(f.family) + '"'
              + (f.family === cur ? ' selected' : '') + '>' + esc(f.label) + '</option>';
          }).join('')
        + ownFonts.map(function (f) {
            return '<option value="' + esc(f.family) + '"'
              + (f.family === cur ? ' selected' : '') + '>⭐ আমার: ' + esc(f.name) + '</option>';
          }).join('');
      sel.innerHTML = html;
      q('fontList').innerHTML = ownFonts.length
        ? ownFonts.map(function (f) {
            return '<div class="listrow"><span>⭐ ' + esc(f.name) + '</span>'
              + '<button type="button" class="btn ghost sm" data-font-del="' + f.id + '">মুছুন</button></div>';
          }).join('')
        : '<p class="muted">নিজের ফন্ট এখনো যোগ হয়নি।</p>';
    }
    function refreshTemplates() {
      var list = listTemplates();
      q('tplList').innerHTML = list.length ? list.map(function (t) {
        return '<div class="listrow"><b>' + esc(t.name) + '</b>'
          + '<span class="muted">' + esc(t.app || '') + '</span>'
          + '<button type="button" class="btn ghost sm" data-tpl-apply="' + t.id + '">বসান</button>'
          + '<button type="button" class="btn ghost sm" data-tpl-export="' + t.id + '">⬇ JSON</button>'
          + '<button type="button" class="btn ghost sm" data-tpl-del="' + t.id + '">মুছুন</button></div>';
      }).join('') : '<p class="muted">সংরক্ষিত টেমপ্লেট নেই।</p>';
    }
    function refreshScene() {
      var sc = adapter.currentScene ? adapter.currentScene() : null;
      var note = q('sceneNote');
      if (!sc) {
        note.textContent = 'আগে দৃশ্য বানান — তারপর ভাবনা/স্টিকার/লেয়ার বসানো যাবে।';
        q('stickerList').innerHTML = ''; q('layerList').innerHTML = '';
        return;
      }
      var idx = adapter.currentSceneIdx ? adapter.currentSceneIdx() : 0;
      note.textContent = 'চলতি দৃশ্য ' + bn(idx + 1) + '-এ বসবে (প্রিভিউতে দৃশ্য বদলালে এখানেও বদলাবে)।';
      var e = sceneExtras(sc);
      q('thinking').checked = !!e.thinking;
      if (document.activeElement !== q('thought')) q('thought').value = e.thought || '';
      q('tone').value = e.tone || 'normal';
      q('stickerList').innerHTML = e.stickers.length ? e.stickers.map(function (st, i) {
        var label = (STICKERS.filter(function (s) { return s.id === st.id; })[0] || {}).label || st.id;
        return '<div class="listrow"><span>' + esc(label) + ' (' + esc(st.anim || 'pop') + ')</span>'
          + '<button type="button" class="btn ghost sm" data-sticker-del="' + i + '">মুছুন</button></div>';
      }).join('') : '';
      q('layerList').innerHTML = e.layers.length ? e.layers.map(function (lay, i) {
        return '<div class="listrow"><span>' + (lay.type === 'image' ? '🖼 ছবি লেয়ার'
          : '✏️ ' + esc((lay.text || '').slice(0, 24))) + '</span>'
          + '<input type="range" min="30" max="300" value="' + Math.round((lay.scale || 1) * 100)
          + '" data-layer-size="' + i + '" style="width:110px">'
          + '<button type="button" class="btn ghost sm" data-layer-del="' + i + '">মুছুন</button></div>';
      }).join('') : '';
    }
    function refresh() {
      if (!P()) return;
      var bb = b();
      q('mode').value = bb.mode; q('cinePreset').value = bb.cinePreset;
      q('modeIntensity').value = bb.modeIntensity;
      q('modeIntensityVal').textContent = bn(bb.modeIntensity);
      q('subEntry').value = bb.subtitle.entry;
      q('subWpl').value = String(bb.subtitle.wordsPerLine || 0);
      q('subPos').value = bb.subtitle.position;
      q('subLines').value = String(bb.subtitle.lines || 2);
      q('bpm').value = bb.music.bpm; q('bpmVal').textContent = bn(bb.music.bpm);
      q('musicCat').value = bb.music.category || 'all';
      q('popVol').value = bb.music.popVol; q('popVal').textContent = bn(bb.music.popVol);
      q('whooshVol').value = bb.music.whooshVol; q('whooshVal').textContent = bn(bb.music.whooshVol);
      q('gifWidth').value = String(bb.exp.gifWidth || 360);
      q('gifFps').value = String(bb.exp.gifFps || 10);
      q('includeSrt').checked = !!bb.exp.includeSrt;
      q('includeThumb').checked = !!bb.exp.includeThumb;
      if (isMagic) {
        q('adType').value = bb.ad.type || 'showcase';
        q('adStyle').value = bb.ad.style || 'auto';
        if (document.activeElement !== q('adName')) q('adName').value = bb.ad.name || '';
        q('adPrice').value = bb.ad.price || ''; q('adOldPrice').value = bb.ad.oldPrice || '';
        q('adOffer').value = bb.ad.offer || '';
        if (document.activeElement !== q('adBenefits')) q('adBenefits').value = bb.ad.benefits || '';
        if (document.activeElement !== q('adReview')) q('adReview').value = bb.ad.review || '';
        q('adReviewer').value = bb.ad.reviewer || '';
      }
      refreshFonts(); refreshTemplates(); refreshScene();
      applyMusicFilter();
    }
    function applyMusicFilter() {
      if (adapter.musicSelectEl) {
        filterMusicSelect(adapter.musicSelectEl(), b().music.category);
      }
      if (adapter.onMusicFilter) adapter.onMusicFilter(b().music.category);
    }
    function readAdFields() {
      var bb = b();
      bb.ad = { type: q('adType').value, style: q('adStyle').value,
        name: q('adName').value.trim(), price: q('adPrice').value.trim(),
        oldPrice: q('adOldPrice').value.trim(), offer: q('adOffer').value.trim(),
        benefits: q('adBenefits').value, review: q('adReview').value.trim(),
        reviewer: q('adReviewer').value.trim() };
      adapter.save();
      return bb.ad;
    }
    function readImages(input) {
      var files = Array.prototype.slice.call(input.files || []);
      return Promise.all(files.map(function (f) {
        return new Promise(function (resolve) {
          var r = new FileReader();
          r.onload = function () { resolve(String(r.result || '')); };
          r.onerror = function () { resolve(''); };
          r.readAsDataURL(f);
        });
      })).then(function (list) { return list.filter(Boolean); });
    }
    function progress(pc, show) {
      var bar = q('expProgress');
      bar.hidden = show === false;
      bar.value = pc;
    }
    function resultLink(blob, name, label) {
      var url = URL.createObjectURL(blob);
      var div = document.createElement('div');
      div.className = 'listrow';
      div.innerHTML = '<a class="btn ghost sm" href="' + url + '" download="' + esc(name)
        + '">⬇ ' + esc(label) + ' (' + (blob.size / 1048576).toFixed(2) + ' MB)</a>';
      q('expResults').appendChild(div);
      return url;
    }

    el.addEventListener('change', function (ev) {
      var f = ev.target.getAttribute && ev.target.getAttribute('data-f');
      if (!f || !P()) return;
      var bb = b();
      if (f === 'mode') { bb.mode = ev.target.value; changed(); }
      else if (f === 'cinePreset') { bb.cinePreset = ev.target.value; changed(); }
      else if (f === 'subEntry') { bb.subtitle.entry = ev.target.value; changed(); }
      else if (f === 'subWpl') { bb.subtitle.wordsPerLine = parseInt(ev.target.value, 10) || 0; changed(); }
      else if (f === 'subPos') { bb.subtitle.position = ev.target.value; changed(); }
      else if (f === 'subLines') { bb.subtitle.lines = parseInt(ev.target.value, 10) || 2; changed(); }
      else if (f === 'musicCat') { bb.music.category = ev.target.value; changed(false); applyMusicFilter(); }
      else if (f === 'gifWidth') { bb.exp.gifWidth = parseInt(ev.target.value, 10) || 360; changed(false); }
      else if (f === 'gifFps') { bb.exp.gifFps = parseInt(ev.target.value, 10) || 10; changed(false); }
      else if (f === 'includeSrt') { bb.exp.includeSrt = ev.target.checked; changed(false); }
      else if (f === 'includeThumb') { bb.exp.includeThumb = ev.target.checked; changed(false); }
      else if (f === 'fontFamily') {
        bb.fontFamily = ev.target.value;
        changed(false);
        ensureBuiltinFont(bb.fontFamily).then(function () { changed(); });
        status(bb.fontFamily ? '🔤 ফন্ট বসেছে: ' + bb.fontFamily : '🔤 ডিফল্ট ফন্টে ফিরল।', 'ok');
      } else if (f === 'fontFile') {
        var file = ev.target.files && ev.target.files[0];
        if (!file) return;
        addFontFile(file).then(function (rec) {
          bb.fontFamily = rec.family;
          changed(); refreshFonts();
          status('✅ নিজের ফন্ট যোগ ও বসানো হয়েছে: ' + rec.name, 'ok');
        }).catch(function (e) { status('❌ ' + e.message, 'err'); });
        ev.target.value = '';
      } else if (f === 'tplFile') {
        var tf = ev.target.files && ev.target.files[0];
        if (!tf) return;
        tf.text().then(function (text) {
          var tpl = importTemplateText(text);
          refreshTemplates();
          status('✅ টেমপ্লেট আমদানি হয়েছে: ' + tpl.name + ' — “বসান” চাপলেই প্রয়োগ হবে।', 'ok');
        }).catch(function (e) { status('❌ ' + e.message, 'err'); });
        ev.target.value = '';
      } else if (f === 'thinking' || f === 'tone') {
        var sc = adapter.currentScene && adapter.currentScene();
        if (!sc) { status('আগে দৃশ্য বানান।', 'err'); return; }
        var e = sceneExtras(sc);
        if (f === 'thinking') e.thinking = ev.target.checked;
        else e.tone = ev.target.value;
        changed();
      } else if (f === 'layerImage') {
        var lf = ev.target.files && ev.target.files[0];
        var sc2 = adapter.currentScene && adapter.currentScene();
        if (!lf || !sc2) return;
        readImages(ev.target).then(function (imgs) {
          if (!imgs.length) return;
          sceneExtras(sc2).layers.push({ id: uid('lay'), type: 'image', src: imgs[0],
            x: 0.5, y: 0.45, scale: 1, motion: q('objMotion').value });
          changed(); refreshScene();
          status('✅ ছবি লেয়ার যোগ হয়েছে — প্রিভিউতে টেনে সরান।', 'ok');
        });
        ev.target.value = '';
      }
    });
    el.addEventListener('input', function (ev) {
      var f = ev.target.getAttribute && ev.target.getAttribute('data-f');
      if (!P()) return;
      var bb = b();
      if (f === 'modeIntensity') {
        bb.modeIntensity = parseInt(ev.target.value, 10) || 0;
        q('modeIntensityVal').textContent = bn(bb.modeIntensity); changed();
      } else if (f === 'bpm') {
        bb.music.bpm = parseInt(ev.target.value, 10) || 120;
        q('bpmVal').textContent = bn(bb.music.bpm); changed(false);
        status('🎵 গানের গতি ' + bn(bb.music.bpm) + ' BPM (আসল গতির '
          + musicRate(P()).toFixed(2) + '×) — প্রিভিউ/রেন্ডারে বাজবে।', 'ok');
      } else if (f === 'popVol') {
        bb.music.popVol = parseInt(ev.target.value, 10) || 0;
        q('popVal').textContent = bn(bb.music.popVol); changed(false);
      } else if (f === 'whooshVol') {
        bb.music.whooshVol = parseInt(ev.target.value, 10) || 0;
        q('whooshVal').textContent = bn(bb.music.whooshVol); changed(false);
      } else if (f === 'stickerSize') {
        q('stickerSizeVal').textContent = bn(ev.target.value);
      } else if (f === 'thought') {
        var sc = adapter.currentScene && adapter.currentScene();
        if (sc) { sceneExtras(sc).thought = ev.target.value; changed(); }
      }
      var layerSize = ev.target.getAttribute && ev.target.getAttribute('data-layer-size');
      if (layerSize != null) {
        var sc3 = adapter.currentScene && adapter.currentScene();
        if (sc3) {
          var lay = sceneExtras(sc3).layers[parseInt(layerSize, 10)];
          if (lay) { lay.scale = (parseInt(ev.target.value, 10) || 100) / 100; changed(); }
        }
      }
    });
    el.addEventListener('click', function (ev) {
      var t = ev.target;
      function attr(name) { return t.getAttribute && t.getAttribute(name); }
      var stickerId = attr('data-sticker');
      if (stickerId) {
        var sc = adapter.currentScene && adapter.currentScene();
        if (!sc) { status('আগে দৃশ্য বানান, তারপর স্টিকার বসান।', 'err'); return; }
        var e = sceneExtras(sc);
        e.stickers.push({ id: stickerId, color: q('stickerColor').value,
          scale: (parseInt(q('stickerSize').value, 10) || 100) / 100,
          anim: q('stickerAnim').value, motion: q('objMotion').value,
          x: 0.18 + (e.stickers.length % 4) * 0.2, y: 0.16 + (e.stickers.length % 3) * 0.1 });
        changed(); refreshScene();
        status('✅ স্টিকার বসেছে চলতি দৃশ্যে।', 'ok');
        return;
      }
      if (attr('data-sticker-del') != null) {
        var scd = adapter.currentScene();
        sceneExtras(scd).stickers.splice(parseInt(attr('data-sticker-del'), 10), 1);
        changed(); refreshScene(); return;
      }
      if (attr('data-layer-del') != null) {
        var scl = adapter.currentScene();
        sceneExtras(scl).layers.splice(parseInt(attr('data-layer-del'), 10), 1);
        changed(); refreshScene(); return;
      }
      if (attr('data-font-del')) {
        removeFont(attr('data-font-del')).then(function () {
          refreshFonts(); status('ফন্ট মুছে ফেলা হয়েছে।', 'ok');
        });
        return;
      }
      if (attr('data-tpl-apply')) {
        var tpl = listTemplates().filter(function (x) { return x.id === attr('data-tpl-apply'); })[0];
        if (tpl) {
          try {
            applySettings(P(), tpl);
            if (adapter.refreshHost) adapter.refreshHost();
            changed(); refresh();
            status('✅ টেমপ্লেট বসেছে: ' + tpl.name, 'ok');
          } catch (err) { status('❌ ' + err.message, 'err'); }
        }
        return;
      }
      if (attr('data-tpl-export')) {
        var tpl2 = listTemplates().filter(function (x) { return x.id === attr('data-tpl-export'); })[0];
        if (tpl2) {
          downloadBlob(new Blob([JSON.stringify(tpl2, null, 2)], { type: 'application/json' }),
            tpl2.name.replace(/[^\w\u0980-\u09FF -]/g, '') + '.munajat-template.json');
          status('⬇ টেমপ্লেট JSON ডাউনলোড হয়েছে।', 'ok');
        }
        return;
      }
      if (attr('data-tpl-del')) {
        deleteTemplate(attr('data-tpl-del')); refreshTemplates();
        status('টেমপ্লেট মুছে ফেলা হয়েছে।', 'ok');
        return;
      }
      var act = attr('data-act');
      if (!act) return;
      if (act === 'tplSave') {
        try {
          var saved = saveTemplate(q('tplName').value, P(), adapter.app);
          q('tplName').value = '';
          refreshTemplates();
          status('✅ টেমপ্লেট সংরক্ষিত: ' + saved.name, 'ok');
        } catch (err) { status('❌ ' + err.message, 'err'); }
      } else if (act === 'layerAddText') {
        var sct = adapter.currentScene && adapter.currentScene();
        if (!sct) { status('আগে দৃশ্য বানান।', 'err'); return; }
        var text = q('layerText').value.trim();
        if (!text) { status('আগে লেয়ারের লেখা লিখুন।', 'err'); return; }
        sceneExtras(sct).layers.push({ id: uid('lay'), type: 'text', text: text,
          color: q('layerColor').value, x: 0.5, y: 0.4, scale: 1,
          motion: q('objMotion').value });
        q('layerText').value = '';
        changed(); refreshScene();
        status('✅ লেখা লেয়ার যোগ হয়েছে — প্রিভিউতে টেনে সরান।', 'ok');
      } else if (act === 'adCurrent' || act === 'adVariants') {
        var fields = readAdFields();
        if (!fields.name) { status('আগে পণ্যের নাম লিখুন।', 'err'); return; }
        readImages(q('adImages')).then(function (images) {
          if (act === 'adCurrent') {
            var scenes = buildAdScenes(fields, images[0] || '', images);
            adapter.applyAdToCurrent(scenes, fields);
            changed(); refreshScene();
            status('✅ বিজ্ঞাপন বসেছে — ' + bn(scenes.length) + 'টি দৃশ্য ('
              + (AD_TYPES.filter(function (x) { return x.id === fields.type; })[0] || {}).label + ')।', 'ok');
          } else {
            if (!images.length) {
              status('আলাদা প্রজেক্টের জন্য আগে পণ্যের ছবি বাছুন (একাধিক চলবে)।', 'err');
              return;
            }
            var made = [];
            images.forEach(function (img, i) {
              var scs = buildAdScenes(fields, img, images);
              var id = adapter.createAdVariant(
                fields.name + ' — বিজ্ঞাপন ' + bn(i + 1), scs, fields);
              made.push(id);
            });
            status('✅ ' + bn(made.length) + 'টি আলাদা বিজ্ঞাপন প্রজেক্ট তৈরি হয়েছে — '
              + 'হোমের প্রজেক্ট তালিকায় পাবেন।', 'ok');
            if (adapter.refreshHost) adapter.refreshHost();
          }
        });
      } else if (act === 'gif') {
        progress(0);
        status('🎞 GIF বানানো হচ্ছে…', 'busy');
        exportGif(adapter, { width: b().exp.gifWidth, fps: b().exp.gifFps,
          onProgress: function (pc) { progress(pc); } }).then(function (res) {
          progress(100);
          resultLink(res.blob, adapter.name() + '.gif',
            'GIF ' + res.W + '×' + res.H + ', ' + bn(res.frames) + ' ফ্রেম');
          downloadBlob(res.blob, adapter.name() + '.gif');
          status('✅ GIF তৈরি (' + (res.blob.size / 1048576).toFixed(2) + ' MB, '
            + bn(res.frames) + ' ফ্রেম)। বড় হলে প্রস্থ/fps কমান।', 'ok');
        }).catch(function (e) { status('❌ GIF হয়নি: ' + e.message, 'err'); });
      } else if (act === 'alpha' || act === 'green') {
        progress(0);
        status(act === 'alpha' ? '🫥 স্বচ্ছ WebM রেকর্ড হচ্ছে…' : '🟩 গ্রিন-স্ক্রিন WebM রেকর্ড হচ্ছে…', 'busy');
        var size = adapter.alphaSize ? adapter.alphaSize() : [540, 960];
        recordAlphaVideo(adapter, { W: size[0], H: size[1],
          greenScreen: act === 'green',
          onProgress: function (pc) { progress(pc); } }).then(function (res) {
          if (act === 'green') {
            resultLink(res.blob, adapter.name() + '-greenscreen.webm', 'গ্রিন-স্ক্রিন WebM');
            downloadBlob(res.blob, adapter.name() + '-greenscreen.webm');
            status('✅ গ্রিন-স্ক্রিন WebM তৈরি — এডিটরে chroma-key দিয়ে পেছন সরান।', 'ok');
            return null;
          }
          return verifyAlpha(res.blob).then(function (v) {
            resultLink(res.blob, adapter.name() + '-transparent.webm', 'স্বচ্ছ WebM');
            downloadBlob(res.blob, adapter.name() + '-transparent.webm');
            if (v.alpha) {
              status('✅ স্বচ্ছ WebM তৈরি ও যাচাই হয়েছে — ফাইলে আসল alpha আছে (' + v.note + ')।', 'ok');
            } else {
              status('⚠️ WebM তৈরি, কিন্তু এই ব্রাউজার alpha রাখেনি (' + v.note + ') — '
                + 'ফাইলটি স্বচ্ছ নাও হতে পারে। নিশ্চিত স্বচ্ছতার জন্য “স্বচ্ছ PNG সিকোয়েন্স” '
                + 'বা “গ্রিন-স্ক্রিন WebM” ব্যবহার করুন।', 'err');
            }
          });
        }).catch(function (e) { status('❌ হয়নি: ' + e.message, 'err'); });
      } else if (act === 'pngseq') {
        progress(0);
        status('🖼 স্বচ্ছ PNG ফ্রেম বানানো হচ্ছে…', 'busy');
        var size2 = adapter.alphaSize ? adapter.alphaSize() : [540, 960];
        exportPngSequence(adapter, { W: size2[0], H: size2[1], fps: 12,
          onProgress: function (pc) { progress(pc); } }).then(function (files) {
          files.forEach(function (f, i) {
            setTimeout(function () { downloadBlob(f.blob, adapter.name() + '-' + f.name); }, i * 350);
          });
          status('✅ ' + bn(files.length) + 'টি স্বচ্ছ PNG ফ্রেম ডাউনলোড হচ্ছে '
            + '(ব্রাউজার একাধিক ডাউনলোডের অনুমতি চাইতে পারে)।', 'ok');
        }).catch(function (e) { status('❌ হয়নি: ' + e.message, 'err'); });
      } else if (act === 'allsizes') {
        progress(0);
        status('📐 সব সাইজ একে একে বানানো হচ্ছে (রিয়েল-টাইম)…', 'busy');
        exportAllSizes(adapter, {
          onProgress: function (pc, label) { progress(pc); if (label) status('📐 ' + label, 'busy'); },
          onEach: function (res) {
            resultLink(res.blob, adapter.name() + '-' + res.format.replace(':', 'x') + '.' + res.ext,
              res.format + ' (' + res.W + '×' + res.H + ')');
          }
        }).then(function (results) {
          status('✅ সব সাইজ তৈরি — উপরের লিংক থেকে প্রতিটি ডাউনলোড করুন ('
            + results.map(function (r) { return r.format + ' ' + r.W + '×' + r.H; }).join(', ') + ')।', 'ok');
        }).catch(function (e) { status('❌ সব সাইজ হয়নি: ' + e.message, 'err'); });
      }
    });

    /* drag extra layers on the host preview canvas */
    var canvas = adapter.canvasEl && adapter.canvasEl();
    if (canvas && !canvas._p37bDrag) {
      canvas._p37bDrag = true;
      var dragging = null;
      function posOf(ev) {
        var r = canvas.getBoundingClientRect();
        var src = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
        return { x: (src.clientX - r.left) / r.width, y: (src.clientY - r.top) / r.height };
      }
      canvas.addEventListener('pointerdown', function (ev) {
        var sc = adapter.currentScene && adapter.currentScene();
        if (!sc) return;
        var p = posOf(ev);
        var layers = sceneExtras(sc).layers;
        for (var i = layers.length - 1; i >= 0; i--) {
          var lay = layers[i];
          if (Math.abs(p.x - (lay.x == null ? 0.5 : lay.x)) < 0.22 * (lay.scale || 1)
              && Math.abs(p.y - (lay.y == null ? 0.5 : lay.y)) < 0.12 * (lay.scale || 1)) {
            dragging = lay; selectedLayerId = lay.id;
            if (adapter.draw) adapter.draw();
            ev.preventDefault();
            return;
          }
        }
      });
      canvas.addEventListener('pointermove', function (ev) {
        if (!dragging) return;
        var p = posOf(ev);
        dragging.x = clamp(p.x, 0.02, 0.98);
        dragging.y = clamp(p.y, 0.02, 0.98);
        if (adapter.draw) adapter.draw();
      });
      ['pointerup', 'pointerleave'].forEach(function (name) {
        canvas.addEventListener(name, function () {
          if (dragging) { dragging = null; adapter.save(); }
        });
      });
    }

    loadOwnFonts().then(function () {
      var fam = P() && b().fontFamily;
      if (fam) ensureBuiltinFont(fam);
      refreshFonts();
      if (adapter.draw) adapter.draw();
    });
    refresh();
    return { refresh: refresh, refreshScene: refreshScene,
      getSelectedLayerId: function () { return selectedLayerId; } };
  }

  /* after a host video render: optional SRT + thumbnail downloads */
  function afterExport(adapter) {
    var P = adapter.getProject();
    if (!P) return;
    var bb = normalizeProject(P);
    if (bb.exp.includeSrt && adapter.subtitleCues && P34) {
      var srt = P34.buildSrt(adapter.subtitleCues());
      downloadBlob(new Blob([srt], { type: 'text/plain;charset=utf-8' }),
        adapter.name() + '.srt');
    }
    if (bb.exp.includeThumb && adapter.downloadThumb) adapter.downloadThumb();
  }

  global.MunajatP37B = {
    MODES: MODES, CINE_PRESETS: CINE_PRESETS, TONES: TONES, AD_TYPES: AD_TYPES,
    STICKERS: STICKERS, ENTRY_ANIMS: ENTRY_ANIMS, MUSIC_CATS: MUSIC_CATS,
    BUILTIN_FONTS: BUILTIN_FONTS,
    defaults: defaults, normalizeProject: normalizeProject,
    sceneExtras: sceneExtras, toneById: toneById, toneVoiceHint: toneVoiceHint,
    applyModeTransform: applyModeTransform, drawModeOverlay: drawModeOverlay,
    drawSceneExtras: drawSceneExtras, drawStickerShape: drawStickerShape,
    drawSubtitle: drawSubtitle, buildAdScenes: buildAdScenes,
    fontStack: fontStack, ensureBuiltinFont: ensureBuiltinFont,
    loadOwnFonts: loadOwnFonts, addFontFile: addFontFile, removeFont: removeFont,
    ownFonts: function () { return ownFonts.slice(); },
    musicRate: musicRate, sfxVolumeFor: sfxVolumeFor,
    filterMusicSelect: filterMusicSelect,
    exportGif: exportGif, recordAlphaVideo: recordAlphaVideo,
    verifyAlpha: verifyAlpha, exportPngSequence: exportPngSequence,
    exportAllSizes: exportAllSizes, afterExport: afterExport,
    listTemplates: listTemplates, saveTemplate: saveTemplate,
    deleteTemplate: deleteTemplate, importTemplateText: importTemplateText,
    snapshotSettings: snapshotSettings, applySettings: applySettings,
    validateTemplate: validateTemplate, mountPanel: mountPanel,
    downloadBlob: downloadBlob
  };
})(window);
