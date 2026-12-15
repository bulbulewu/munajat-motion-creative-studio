/* ============================================================================
   Munajat Cartoon Studio — original parametric canvas cartoon engine (Phase 26)
   ----------------------------------------------------------------------------
   100% original code written for this app: every character, set and prop is
   drawn from simple shapes by the functions below. No third-party artwork,
   characters, code or copy is used anywhere in this file.

   Public API (window.MunajatCartoon):
     SETS            — list of {id, label} background sets
     OUTFITS         — list of {id, label} outfits (hijab / panjabi+topi first)
     EXPRESSIONS     — happy / sad / angry / surprised / neutral
     POSES           — stand / sit / walk / wave / point (legacy)
     ACTIONS         — talk / walk / run / wave / laugh / sit / point / idle
                       (Phase 35; mouth animates while talking — approximate)
     normalizeScene(raw, index) -> clean scene object (tolerant, with defaults)
     drawFrame(ctx, W, H, scenes, timeSec, opts)
                     — draws the frame at timeSec; scenes carry .duration;
                       opts: { watermark, subtitles (bool), title }
     totalDuration(scenes)
     drawThumbnail(canvas, scene, title, watermark)

   Scene shape (the documented shot-list format):
     { duration, set, timeOfDay: day|evening|night,
       camera: static|zoom-in|zoom-out|pan-left|pan-right,
       characters: [{ name, outfit, skin, hair, beard, glasses, age,
                      expression, pose, x (0..1), scale, flip, color }],
       dialogue: [{ speaker, text }]  (or a plain string),
       narration: "…", subtitle: true|false }
   Drawing is a pure function of (scene, local time) so preview, scrubbing
   and the recorded export agree frame for frame.
   ========================================================================== */
(function (global) {
  'use strict';

  var SETS = [
    { id: 'village-home-interior', label: 'গ্রামের ঘরের ভেতর' },
    { id: 'village-home-exterior', label: 'গ্রামের বাড়ির উঠান' },
    { id: 'tea-stall', label: 'চায়ের দোকান' },
    { id: 'school', label: 'স্কুল' },
    { id: 'field', label: 'মাঠ / ধানক্ষেত' },
    { id: 'mosque-exterior', label: 'মসজিদের সামনে' },
    { id: 'city-street', label: 'শহরের রাস্তা' },
    { id: 'night', label: 'রাতের গ্রাম' },
    { id: 'hospital', label: 'হাসপাতাল' },
    { id: 'market', label: 'বাজার / দোকানপাট' },
    { id: 'river', label: 'নদীর পাড়' },
    { id: 'forest', label: 'বন / জঙ্গল' },
    { id: 'palace', label: 'রাজপ্রাসাদ (রূপকথা)' },
    { id: 'lab', label: 'বিজ্ঞান ল্যাব' }
  ];
  var OUTFITS = [
    { id: 'hijab', label: 'হিজাব + সালোয়ার কামিজ' },
    { id: 'burqa', label: 'বোরকা + হিজাব' },
    { id: 'panjabi-topi', label: 'পাঞ্জাবি + টুপি' },
    { id: 'panjabi', label: 'পাঞ্জাবি' },
    { id: 'sari', label: 'শাড়ি' },
    { id: 'shirt-pants', label: 'শার্ট + প্যান্ট' },
    { id: 'school-uniform', label: 'স্কুল ইউনিফর্ম' },
    { id: 'frock', label: 'ফ্রক (শিশু মেয়ে)' },
    { id: 'tshirt-pants', label: 'টি-শার্ট + প্যান্ট (শিশু)' },
    { id: 'salwar-kameez', label: 'সালোয়ার কামিজ + ওড়না' },
    { id: 'doctor-coat', label: 'ডাক্তারের কোট' },
    { id: 'farmer', label: 'কৃষক (লুঙ্গি + গামছা)' }
  ];
  var EXPRESSIONS = ['happy', 'sad', 'angry', 'surprised', 'neutral'];
  var POSES = ['stand', 'sit', 'walk', 'wave', 'point'];
  /* Phase 35: character actions. pose stays as the legacy field
     (talk/laugh/idle -> stand, run -> walk) so old scenes/projects and
     older app versions keep rendering the same characters. */
  var ACTIONS = ['talk', 'walk', 'run', 'wave', 'laugh', 'sit', 'point', 'idle'];
  var ACTION_TO_POSE = { talk: 'stand', laugh: 'stand', idle: 'stand', run: 'walk',
    walk: 'walk', wave: 'wave', sit: 'sit', point: 'point' };
  var HAIRSTYLES = ['short', 'side-part', 'curly', 'spiky', 'bun', 'ponytail', 'braid', 'long', 'bald', 'grey'];
  var SKIN_TONES = { fair: '#f7d7b5', light: '#f2c79b', medium: '#d99e63', warm: '#c07f45', deep: '#8a5a33', rich: '#6b4423' };
  var PALETTE = ['#0d9488', '#7c3aed', '#d97706', '#2563eb', '#db2777', '#059669', '#b45309', '#4f46e5'];

  /* Phase 27: visual style ("look") presets — palette grade / vignette /
     grain / frame variations applied over the same parametric drawing.
     Honest scope: these are colour-grade looks, not different art engines. */
  var LOOKS = [
    { id: 'gram-bangla-2d', label: 'গ্রামবাংলা 2D', tint: null, vignette: 0.12, grain: 0, frame: null },
    { id: 'rupkotha', label: 'রূপকথা', tint: 'rgba(219,39,119,0.10)', vignette: 0.3, grain: 0, frame: '#db2777' },
    { id: 'deshi-family', label: 'দেশি পরিবার', tint: 'rgba(245,158,11,0.10)', vignette: 0.15, grain: 0, frame: null },
    { id: 'hand-drawn', label: 'হাতে আঁকা', tint: 'rgba(254,243,199,0.22)', vignette: 0.2, grain: 0.5, frame: '#92400e' },
    { id: 'flat-explainer', label: 'ফ্ল্যাট explainer', tint: 'rgba(56,189,248,0.08)', vignette: 0, grain: 0, frame: null },
    { id: 'horror', label: 'ভৌতিক', tint: 'rgba(15,23,42,0.38)', vignette: 0.62, grain: 0.35, frame: '#0f172a' },
    { id: 'old-days', label: 'পুরনো দিনের', tint: 'rgba(180,120,40,0.30)', vignette: 0.45, grain: 0.7, frame: '#78350f' },
    { id: 'gram-bangla-3d', label: 'গ্রামবাংলা 3D-look', tint: 'rgba(20,184,166,0.10)', vignette: 0.22, grain: 0, frame: null },
    { id: 'kids', label: 'বাচ্চাদের', tint: 'rgba(253,224,71,0.12)', vignette: 0.05, grain: 0, frame: '#f59e0b' },
    { id: 'cinematic', label: 'সিনেমাটিক', tint: 'rgba(30,58,138,0.16)', vignette: 0.5, grain: 0.25, frame: '#020617' }
  ];
  function lookById(id) {
    for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i];
    return LOOKS[0];
  }
  function applyLook(ctx, W, H, lookId) {
    var look = lookById(lookId);
    if (look.tint) { ctx.fillStyle = look.tint; ctx.fillRect(0, 0, W, H); }
    if (look.vignette > 0) {
      var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,' + look.vignette + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (look.grain > 0) {
      var r = rng(99);
      ctx.fillStyle = 'rgba(60,40,20,' + (0.10 * look.grain) + ')';
      var n = Math.round(500 * look.grain);
      for (var i = 0; i < n; i++) ctx.fillRect(r() * W, r() * H, 2, 2);
    }
    if (look.frame) {
      ctx.strokeStyle = look.frame;
      ctx.lineWidth = Math.max(6, Math.min(W, H) * 0.016);
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);
    }
  }

  /* Bangla / loose aliases an AI shot list might use -> canonical ids. */
  var SET_ALIASES = {
    'home': 'village-home-interior', 'interior': 'village-home-interior', 'room': 'village-home-interior',
    'ঘর': 'village-home-interior', 'ঘরের ভেতর': 'village-home-interior', 'বাড়ির ভেতর': 'village-home-interior',
    'courtyard': 'village-home-exterior', 'yard': 'village-home-exterior', 'house': 'village-home-exterior',
    'উঠান': 'village-home-exterior', 'বাড়ি': 'village-home-exterior', 'গ্রাম': 'village-home-exterior',
    'tea': 'tea-stall', 'stall': 'tea-stall', 'shop': 'tea-stall', 'চায়ের দোকান': 'tea-stall', 'দোকান': 'tea-stall',
    'স্কুল': 'school', 'classroom': 'school',
    'মাঠ': 'field', 'ক্ষেত': 'field', 'ধানক্ষেত': 'field', 'farm': 'field',
    'mosque': 'mosque-exterior', 'মসজিদ': 'mosque-exterior',
    'city': 'city-street', 'street': 'city-street', 'শহর': 'city-street', 'রাস্তা': 'city-street',
    'রাত': 'night',
    'hospital': 'hospital', 'হাসপাতাল': 'hospital',
    'market': 'market', 'বাজার': 'market',
    'river': 'river', 'নদী': 'river', 'নদীর পাড়': 'river',
    'forest': 'forest', 'বন': 'forest', 'জঙ্গল': 'forest',
    'palace': 'palace', 'প্রাসাদ': 'palace', 'রাজপ্রাসাদ': 'palace',
    'lab': 'lab', 'ল্যাব': 'lab', 'গবেষণাগার': 'lab'
  };
  var OUTFIT_ALIASES = {
    'হিজাব': 'hijab', 'burqa': 'burqa',
    'পাঞ্জাবি': 'panjabi', 'panjabi+topi': 'panjabi-topi', 'পাঞ্জাবি+টুপি': 'panjabi-topi', 'topi': 'panjabi-topi',
    'শাড়ি': 'sari', 'saree': 'sari',
    'shirt': 'shirt-pants', 'শার্ট': 'shirt-pants',
    'uniform': 'school-uniform', 'ইউনিফর্ম': 'school-uniform',
    'ফ্রক': 'frock', 'dress': 'frock',
    'tshirt': 'tshirt-pants', 'টি-শার্ট': 'tshirt-pants',
    'salwar': 'salwar-kameez', 'সালোয়ার কামিজ': 'salwar-kameez', 'কামিজ': 'salwar-kameez',
    'doctor': 'doctor-coat', 'ডাক্তার': 'doctor-coat',
    'farmer': 'farmer', 'কৃষক': 'farmer', 'লুঙ্গি': 'farmer',
    'বোরকা': 'burqa'
  };
  var EXPR_ALIASES = {
    'হাসি': 'happy', 'খুশি': 'happy', 'smile': 'happy', 'joy': 'happy',
    'দুঃখী': 'sad', 'কান্না': 'sad', 'cry': 'sad',
    'রাগী': 'angry', 'রাগ': 'angry',
    'অবাক': 'surprised', 'shock': 'surprised', 'wow': 'surprised',
    'স্বাভাবিক': 'neutral', 'calm': 'neutral'
  };
  var POSE_ALIASES = {
    'দাঁড়ানো': 'stand', 'standing': 'stand',
    'বসা': 'sit', 'sitting': 'sit', 'seated': 'sit',
    'হাঁটা': 'walk', 'walking': 'walk', 'run': 'run', 'দৌড়': 'run', 'running': 'run',
    'কথা': 'talk', 'talking': 'talk', 'speak': 'talk',
    'হাসা': 'laugh', 'laughing': 'laugh', 'শান্ত': 'idle',
    'হাত নাড়া': 'wave', 'waving': 'wave', 'hello': 'wave',
    'ইশারা': 'point', 'pointing': 'point', 'show': 'point'
  };

  function pick(map, value, fallback) {
    var v = String(value == null ? '' : value).trim().toLowerCase();
    if (!v) return fallback;
    if (map[v]) return map[v];
    return fallback;
  }
  function oneOf(list, value, fallback) {
    var v = String(value == null ? '' : value).trim().toLowerCase();
    return list.indexOf(v) >= 0 ? v : fallback;
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function num(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }

  function normalizeCharacter(raw, i, count) {
    raw = (raw && typeof raw === 'object') ? raw : { name: String(raw || '') };
    var outfit = oneOf(OUTFITS.map(function (o) { return o.id; }), raw.outfit, null)
      || pick(OUTFIT_ALIASES, raw.outfit, null) || 'panjabi-topi';
    var age = oneOf(['adult', 'child', 'elder'], raw.age, null)
      || (outfit === 'frock' || outfit === 'tshirt-pants' || outfit === 'school-uniform' ? 'child' : 'adult');
    var skinKey = oneOf(Object.keys(SKIN_TONES), raw.skinKey || raw.skin, 'medium');
    var skinHex = /^#[0-9a-fA-F]{6}$/.test(raw.skin || '') ? raw.skin : SKIN_TONES[skinKey];
    var defaultX = count <= 1 ? 0.5 : 0.22 + (0.56 * i) / Math.max(1, count - 1);
    return {
      name: String(raw.name || ('চরিত্র ' + (i + 1))).slice(0, 40),
      outfit: outfit,
      age: age,
      skin: skinHex,
      hair: oneOf(HAIRSTYLES, raw.hair,
        outfit === 'sari' ? 'bun' : (age === 'elder' ? 'grey' : 'short')),
      hairColor: /^#[0-9a-fA-F]{6}$/.test(raw.hairColor || '') ? raw.hairColor : '',
      color2: /^#[0-9a-fA-F]{6}$/.test(raw.color2 || '') ? raw.color2 : '',
      beard: !!raw.beard,
      glasses: !!((raw.accessories && raw.accessories.glasses) || raw.glasses),
      cap: !!raw.cap,
      accessories: (function () {
        var a = (raw.accessories && typeof raw.accessories === 'object') ? raw.accessories : {};
        return { topi: !!a.topi, tasbih: !!a.tasbih,
          glasses: !!(a.glasses || raw.glasses), watch: !!a.watch, bag: !!a.bag };
      })(),
      kind: oneOf(['human', 'cat', 'dog', 'bird', 'cow', 'goat', 'fish'], raw.kind, 'human'),
      skinKey: skinKey,
      expression: oneOf(EXPRESSIONS, raw.expression || raw.face || raw.mood, null)
        || pick(EXPR_ALIASES, raw.expression || raw.face || raw.mood, 'neutral'),
      action: (function () {
        var a = oneOf(ACTIONS, raw.action, null) || pick(POSE_ALIASES, raw.action, null);
        if (a) return a;
        var legacy = oneOf(POSES, raw.pose, null) || pick(POSE_ALIASES, raw.pose, null);
        return legacy === 'stand' || !legacy ? 'idle' : legacy;
      })(),
      pose: ACTION_TO_POSE[(function () {
        var a = oneOf(ACTIONS, raw.action, null) || pick(POSE_ALIASES, raw.action, null);
        if (a) return a;
        var legacy = oneOf(POSES, raw.pose, null) || pick(POSE_ALIASES, raw.pose, null);
        return legacy === 'stand' || !legacy ? 'idle' : legacy;
      })()] || 'stand',
      x: clamp(num(raw.x, defaultX), 0.06, 0.94),
      scale: clamp(num(raw.scale, age === 'child' ? 0.68 : 1), 0.4, 1.4),
      flip: !!raw.flip,
      color: /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : PALETTE[i % PALETTE.length]
    };
  }

  function normalizeScene(raw, index) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    var set = oneOf(SETS.map(function (s) { return s.id; }), raw.set || raw.location || raw.background, null)
      || pick(SET_ALIASES, raw.set || raw.location || raw.background, 'village-home-interior');
    var tod = oneOf(['day', 'evening', 'night'], raw.timeOfDay || raw.time, null)
      || (set === 'night' ? 'night' : 'day');
    var charsRaw = Array.isArray(raw.characters) ? raw.characters.slice(0, 5) : [];
    var dialogue = [];
    var dlg = raw.dialogue != null ? raw.dialogue : raw.line;
    if (typeof dlg === 'string' && dlg.trim()) {
      dialogue = [{ speaker: String(raw.speaker || ''), text: dlg.trim() }];
    } else if (Array.isArray(dlg)) {
      dialogue = dlg.filter(function (d) { return d && (d.text || d.line); }).map(function (d) {
        return { speaker: String(d.speaker || d.name || ''), text: String(d.text || d.line).trim() };
      }).slice(0, 4);
    }
    return {
      index: index || 0,
      duration: clamp(num(raw.duration != null ? raw.duration : raw.dur, 4), 1, 30),
      set: set,
      timeOfDay: tod,
      camera: oneOf(['static', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right'], raw.camera, 'zoom-in'),
      characters: charsRaw.map(function (c, i) { return normalizeCharacter(c, i, charsRaw.length); }),
      dialogue: dialogue,
      narration: String(raw.narration || raw.voiceover || '').trim(),
      subtitle: raw.subtitle === true,
      captionText: String(raw.captionText || '').trim(),
      captionColor: /^#[0-9a-fA-F]{6}$/.test(raw.captionColor || '') ? raw.captionColor : '#ffffff',
      captionSize: clamp(num(raw.captionSize, 1), 0.6, 1.8),
      captionBg: raw.captionBg !== false,
      captionPosition: oneOf(['bottom', 'top', 'center'], raw.captionPosition, 'bottom'),
      captionBgStyle: oneOf(['dark', 'light', 'brand', 'none'], raw.captionBgStyle,
        raw.captionBg === false ? 'none' : 'dark'),
      sfx: String(raw.sfx || '')
    };
  }

  function totalDuration(scenes) {
    return scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
  }

  /* ---------- small drawing helpers ---------- */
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
  function circle(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
    var g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
    var b = clamp(Math.round((n & 255) * f), 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  /* Deterministic pseudo-random from a seed (stars, leaves) so preview and
     export frames match. */
  function rng(seed) {
    var s = (seed * 2654435761) >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* ---------- sky / time of day ---------- */
  function drawSky(ctx, W, H, tod, seed) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (tod === 'night') { g.addColorStop(0, '#0b1026'); g.addColorStop(0.6, '#1b2450'); g.addColorStop(1, '#2b3a6b'); }
    else if (tod === 'evening') { g.addColorStop(0, '#7c4a8c'); g.addColorStop(0.55, '#e07a4f'); g.addColorStop(1, '#f7c873'); }
    else { g.addColorStop(0, '#7ec8f7'); g.addColorStop(0.6, '#bfe6fb'); g.addColorStop(1, '#e8f7ff'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var u = Math.min(W, H) / 720;
    if (tod === 'night') {
      var r = rng(seed + 7);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var i = 0; i < 90; i++) {
        var sx = r() * W, sy = r() * H * 0.55, sr = (0.8 + r() * 1.6) * u;
        ctx.globalAlpha = 0.35 + r() * 0.65;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      circle(ctx, W * 0.82, H * 0.14, 34 * u, '#f5eeda');
      circle(ctx, W * 0.82 - 14 * u, H * 0.14 - 8 * u, 30 * u, '#1b2450');
    } else {
      var sunY = tod === 'evening' ? H * 0.42 : H * 0.14;
      var sunX = tod === 'evening' ? W * 0.5 : W * 0.84;
      circle(ctx, sunX, sunY, 52 * u, tod === 'evening' ? 'rgba(255,150,60,0.35)' : 'rgba(255,220,90,0.4)');
      circle(ctx, sunX, sunY, 34 * u, tod === 'evening' ? '#ff9a3c' : '#ffd93c');
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      [[0.18, 0.12, 1], [0.55, 0.08, 0.7], [0.38, 0.2, 0.55]].forEach(function (c) {
        var cx = W * c[0], cy = H * c[1], s = c[2] * u;
        ellipse(ctx, cx, cy, 58 * s, 20 * s, 'rgba(255,255,255,0.92)');
        ellipse(ctx, cx - 34 * s, cy + 6 * s, 38 * s, 15 * s, 'rgba(255,255,255,0.92)');
        ellipse(ctx, cx + 36 * s, cy + 6 * s, 42 * s, 16 * s, 'rgba(255,255,255,0.92)');
      });
    }
  }

  function drawTree(ctx, x, groundY, s, dark) {
    ctx.fillStyle = dark ? '#3a2a1c' : '#6b4423';
    rr(ctx, x - 7 * s, groundY - 90 * s, 14 * s, 90 * s, 6 * s); ctx.fill();
    var leaf = dark ? '#14532d' : '#2e9e4f';
    var leaf2 = dark ? '#166534' : '#3cb75e';
    circle(ctx, x, groundY - 150 * s, 62 * s, leaf);
    circle(ctx, x - 48 * s, groundY - 112 * s, 42 * s, leaf2);
    circle(ctx, x + 48 * s, groundY - 112 * s, 42 * s, leaf2);
    circle(ctx, x, groundY - 196 * s, 40 * s, leaf2);
  }

  function drawHouse(ctx, x, groundY, w, h, wall, roof) {
    ctx.fillStyle = wall;
    rr(ctx, x, groundY - h, w, h, 6); ctx.fill();
    poly(ctx, [[x - w * 0.08, groundY - h], [x + w / 2, groundY - h - h * 0.42], [x + w * 1.08, groundY - h]], roof);
    ctx.fillStyle = '#5b3a1e';
    rr(ctx, x + w * 0.4, groundY - h * 0.62, w * 0.2, h * 0.62, 4); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    rr(ctx, x + w * 0.12, groundY - h * 0.72, w * 0.18, h * 0.3, 4); ctx.fill();
    rr(ctx, x + w * 0.7, groundY - h * 0.72, w * 0.18, h * 0.3, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(91,58,30,0.8)'; ctx.lineWidth = Math.max(2, w * 0.012);
    [0.12, 0.7].forEach(function (fx) {
      ctx.strokeRect(x + w * fx, groundY - h * 0.72, w * 0.18, h * 0.3);
      ctx.beginPath();
      ctx.moveTo(x + w * (fx + 0.09), groundY - h * 0.72);
      ctx.lineTo(x + w * (fx + 0.09), groundY - h * 0.42);
      ctx.stroke();
    });
  }

  /* ---------- sets ---------- */
  function drawSet(ctx, W, H, scene) {
    var tod = scene.timeOfDay;
    var dark = tod === 'night';
    var groundY = H * 0.84;
    var u = Math.min(W, H) / 720;

    if (scene.set === 'village-home-interior') {
      var wall = ctx.createLinearGradient(0, 0, 0, H);
      wall.addColorStop(0, dark ? '#3d3358' : '#f7e3c3');
      wall.addColorStop(1, dark ? '#2c2444' : '#eed3ab');
      ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
      /* floor */
      ctx.fillStyle = dark ? '#4a3626' : '#b07a45';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
      for (var i = 1; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, groundY + (H - groundY) * i / 6);
        ctx.lineTo(W, groundY + (H - groundY) * i / 6); ctx.stroke();
      }
      /* window with sky */
      var wx = W * 0.06, wy = H * 0.1, ww = W * 0.3, wh = H * 0.34;
      ctx.fillStyle = dark ? '#141c3d' : '#a8dcf7';
      rr(ctx, wx, wy, ww, wh, 10 * u); ctx.fill();
      if (dark) { circle(ctx, wx + ww * 0.72, wy + wh * 0.3, 16 * u, '#f5eeda'); }
      else { circle(ctx, wx + ww * 0.72, wy + wh * 0.3, 18 * u, '#ffd93c'); }
      ctx.fillStyle = dark ? '#1d4d2b' : '#57b96a';
      ctx.fillRect(wx, wy + wh * 0.78, ww, wh * 0.22);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7 * u;
      rr(ctx, wx, wy, ww, wh, 10 * u); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
      ctx.stroke();
      /* curtains */
      ctx.fillStyle = '#0d9488';
      poly(ctx, [[wx - 6 * u, wy - 8 * u], [wx + ww * 0.24, wy - 8 * u], [wx + ww * 0.1, wy + wh * 0.8], [wx - 6 * u, wy + wh * 0.8]], '#0d9488');
      poly(ctx, [[wx + ww + 6 * u, wy - 8 * u], [wx + ww * 0.76, wy - 8 * u], [wx + ww * 0.9, wy + wh * 0.8], [wx + ww + 6 * u, wy + wh * 0.8]], '#0d9488');
      /* wall clock + framed picture */
      circle(ctx, W * 0.86, H * 0.16, 34 * u, '#ffffff');
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.arc(W * 0.86, H * 0.16, 34 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.86, H * 0.16); ctx.lineTo(W * 0.86, H * 0.16 - 20 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.86, H * 0.16); ctx.lineTo(W * 0.86 + 15 * u, H * 0.16 + 6 * u); ctx.stroke();
      ctx.fillStyle = '#fff7e0';
      rr(ctx, W * 0.6, H * 0.08, W * 0.16, H * 0.16, 6 * u); ctx.fill();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      rr(ctx, W * 0.6, H * 0.08, W * 0.16, H * 0.16, 6 * u); ctx.stroke();
      poly(ctx, [[W * 0.615, H * 0.225], [W * 0.66, H * 0.14], [W * 0.7, H * 0.225]], '#57b96a');
      circle(ctx, W * 0.725, H * 0.125, 11 * u, '#ffd93c');
      /* sofa / bed + table */
      ctx.fillStyle = dark ? '#4c1d95' : '#7c3aed';
      rr(ctx, W * 0.04, groundY - H * 0.16, W * 0.34, H * 0.16, 16 * u); ctx.fill();
      ctx.fillStyle = dark ? '#5b21b6' : '#8b5cf6';
      rr(ctx, W * 0.04, groundY - H * 0.24, W * 0.34, H * 0.1, 16 * u); ctx.fill();
      rr(ctx, W * 0.07, groundY - H * 0.145, W * 0.13, H * 0.07, 10 * u); ctx.fillStyle = '#f59e0b'; ctx.fill();
      rr(ctx, W * 0.22, groundY - H * 0.145, W * 0.13, H * 0.07, 10 * u); ctx.fillStyle = '#14b8a6'; ctx.fill();
      ctx.fillStyle = '#7a4a21';
      rr(ctx, W * 0.68, groundY - H * 0.13, W * 0.26, H * 0.025, 4 * u); ctx.fill();
      ctx.fillRect(W * 0.7, groundY - H * 0.105, 8 * u, H * 0.105);
      ctx.fillRect(W * 0.9, groundY - H * 0.105, 8 * u, H * 0.105);
      /* teapot + cups on table */
      ellipse(ctx, W * 0.78, groundY - H * 0.155, 22 * u, 16 * u, '#e2e8f0');
      circle(ctx, W * 0.78, groundY - H * 0.175, 6 * u, '#94a3b8');
      rr(ctx, W * 0.85, groundY - H * 0.152, 20 * u, 14 * u, 4 * u); ctx.fillStyle = '#f8fafc'; ctx.fill();
      /* rug */
      ellipse(ctx, W * 0.5, H * 0.93, W * 0.34, H * 0.045, dark ? '#5b21b6' : '#db2777');
      ellipse(ctx, W * 0.5, H * 0.93, W * 0.26, H * 0.032, dark ? '#7c3aed' : '#f472b6');
      return groundY;
    }

    if (scene.set === 'hospital' || scene.set === 'lab') {
      var isLab = scene.set === 'lab';
      var wall2 = ctx.createLinearGradient(0, 0, 0, H);
      wall2.addColorStop(0, dark ? '#26314d' : (isLab ? '#e0f2fe' : '#ecfdf5'));
      wall2.addColorStop(1, dark ? '#1a2238' : (isLab ? '#bae6fd' : '#d1fae5'));
      ctx.fillStyle = wall2; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = dark ? '#334155' : '#cbd5e1';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = 'rgba(100,116,139,0.5)'; ctx.lineWidth = 2;
      for (var ti = 1; ti < 8; ti++) {
        ctx.beginPath(); ctx.moveTo(W * ti / 8, groundY); ctx.lineTo(W * ti / 8, H); ctx.stroke();
      }
      if (!isLab) {
        /* red cross sign + bed + curtain */
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.42, H * 0.06, W * 0.16, H * 0.11, 12 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(W * 0.485, H * 0.075, W * 0.03, H * 0.08);
        ctx.fillRect(W * 0.455, H * 0.1, W * 0.09, H * 0.03);
        ctx.fillStyle = '#f8fafc';
        rr(ctx, W * 0.05, groundY - H * 0.13, W * 0.4, H * 0.07, 10 * u); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        rr(ctx, W * 0.05, groundY - H * 0.13, W * 0.4, H * 0.035, 10 * u); ctx.fill();
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.07, groundY - H * 0.165, W * 0.11, H * 0.04, 10 * u); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * 0.07, groundY - H * 0.06, 8 * u, H * 0.06);
        ctx.fillRect(W * 0.41, groundY - H * 0.06, 8 * u, H * 0.06);
        /* IV stand */
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.52, groundY); ctx.lineTo(W * 0.52, groundY - H * 0.34); ctx.stroke();
        ctx.fillStyle = 'rgba(186,230,253,0.9)';
        rr(ctx, W * 0.495, groundY - H * 0.34, W * 0.05, H * 0.09, 8 * u); ctx.fill();
        /* window */
        ctx.fillStyle = dark ? '#141c3d' : '#a8dcf7';
        rr(ctx, W * 0.74, H * 0.09, W * 0.2, H * 0.26, 10 * u); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 6 * u;
        rr(ctx, W * 0.74, H * 0.09, W * 0.2, H * 0.26, 10 * u); ctx.stroke();
      } else {
        /* lab bench, flasks, board with formula-ish scribbles */
        ctx.fillStyle = '#14532d';
        rr(ctx, W * 0.08, H * 0.07, W * 0.5, H * 0.3, 10 * u); ctx.fill();
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
        rr(ctx, W * 0.08, H * 0.07, W * 0.5, H * 0.3, 10 * u); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '700 ' + Math.round(34 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('H₂O + CO₂', W * 0.13, H * 0.15);
        ctx.fillText('E = mc²', W * 0.13, H * 0.24);
        circle(ctx, W * 0.45, H * 0.26, 26 * u, 'rgba(255,255,255,0.25)');
        ctx.fillStyle = '#475569';
        rr(ctx, W * 0.06, groundY - H * 0.16, W * 0.55, H * 0.16, 8 * u); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * 0.05, groundY - H * 0.18, W * 0.57, H * 0.025);
        /* flasks */
        [[0.16, '#22c55e'], [0.3, '#e879f9'], [0.44, '#38bdf8']].forEach(function (f) {
          var fx = W * f[0], fy = groundY - H * 0.18;
          poly(ctx, [[fx - 22 * u, fy], [fx - 7 * u, fy - 52 * u], [fx + 7 * u, fy - 52 * u], [fx + 22 * u, fy]], 'rgba(226,232,240,0.85)');
          poly(ctx, [[fx - 16 * u, fy - 2 * u], [fx - 9 * u, fy - 26 * u], [fx + 9 * u, fy - 26 * u], [fx + 16 * u, fy - 2 * u]], f[1]);
          circle(ctx, fx - 4 * u, fy - 34 * u, 4 * u, f[1]);
          circle(ctx, fx + 5 * u, fy - 44 * u, 3 * u, f[1]);
        });
        /* shelf with bottles */
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(W * 0.7, H * 0.3, W * 0.24, 7 * u);
        ['#f59e0b', '#db2777', '#0d9488', '#7c3aed'].forEach(function (c, i) {
          ctx.fillStyle = c;
          rr(ctx, W * (0.72 + i * 0.055), H * 0.3 - H * 0.075, W * 0.04, H * 0.075, 6 * u); ctx.fill();
        });
      }
      return groundY;
    }

    /* outdoor sets share sky + ground */
    drawSky(ctx, W, H, tod, scene.index + 3);
    var grass = dark ? '#14532d' : (tod === 'evening' ? '#4d8f3a' : '#5cb85c');
    var grassDark = dark ? '#0f3d21' : (tod === 'evening' ? '#3f7a2f' : '#46a046');

    if (scene.set === 'city-street') {
      /* buildings */
      var cols = ['#cbd5e1', '#fca5a5', '#fcd34d', '#93c5fd', '#c4b5fd', '#fda4af'];
      var bx = -W * 0.02;
      var r = rng(11);
      for (var bi = 0; bx < W; bi++) {
        var bw = W * (0.16 + r() * 0.1), bh = H * (0.34 + r() * 0.3);
        ctx.fillStyle = dark ? shade('#334155', 0.8 + r() * 0.5) : cols[bi % cols.length];
        ctx.fillRect(bx, groundY - bh, bw, bh);
        ctx.fillStyle = dark ? '#fde68a' : 'rgba(255,255,255,0.75)';
        for (var wy2 = groundY - bh + 16 * u; wy2 < groundY - 30 * u; wy2 += 34 * u) {
          for (var wx2 = bx + 12 * u; wx2 < bx + bw - 18 * u; wx2 += 30 * u) {
            if (!dark || r() > 0.45) ctx.fillRect(wx2, wy2, 16 * u, 20 * u);
          }
        }
        bx += bw + W * 0.012;
      }
      /* road + footpath */
      ctx.fillStyle = dark ? '#475569' : '#94a3b8';
      ctx.fillRect(0, groundY, W, H * 0.05);
      ctx.fillStyle = dark ? '#1e293b' : '#334155';
      ctx.fillRect(0, groundY + H * 0.05, W, H - groundY - H * 0.05);
      ctx.fillStyle = '#facc15';
      for (var dx = 0; dx < W; dx += W * 0.12) ctx.fillRect(dx, H * 0.945, W * 0.06, 6 * u);
      /* rickshaw-ish cart silhouette at side */
      var rx = W * 0.06, ry = groundY + H * 0.02;
      ctx.strokeStyle = dark ? '#0f172a' : '#1e293b'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(rx + 30 * u, ry, 26 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx + 110 * u, ry, 26 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#0d9488';
      rr(ctx, rx + 18 * u, ry - 62 * u, 105 * u, 40 * u, 10 * u); ctx.fill();
      poly(ctx, [[rx + 14 * u, ry - 60 * u], [rx + 70 * u, ry - 108 * u], [rx + 128 * u, ry - 60 * u]], '#f59e0b');
      return groundY + H * 0.02;
    }

    /* grass ground */
    ctx.fillStyle = grass;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = grassDark;
    ellipse(ctx, W * 0.2, H * 0.97, W * 0.4, H * 0.06, grassDark);
    ellipse(ctx, W * 0.85, H * 0.92, W * 0.35, H * 0.05, grassDark);
    /* distant hills */
    ctx.fillStyle = dark ? '#134e2a' : '#8fd694';
    ellipse(ctx, W * 0.08, groundY + 4, W * 0.42, H * 0.09, ctx.fillStyle);
    ellipse(ctx, W * 0.95, groundY + 4, W * 0.45, H * 0.11, ctx.fillStyle);
    ctx.fillStyle = grass;
    ctx.fillRect(0, groundY + H * 0.012, W, H - groundY);

    if (scene.set === 'village-home-exterior' || scene.set === 'night') {
      drawHouse(ctx, W * 0.3, groundY + H * 0.01, W * 0.42, H * 0.34,
        dark ? '#8a6d4f' : '#fdf3d8', dark ? '#7f1d1d' : '#c2410c');
      if (dark) { /* warm window glow */
        ctx.fillStyle = 'rgba(255,190,80,0.35)';
        circle(ctx, W * 0.375, groundY - H * 0.19, 44 * u, 'rgba(255,190,80,0.3)');
        circle(ctx, W * 0.62, groundY - H * 0.19, 44 * u, 'rgba(255,190,80,0.3)');
      }
      drawTree(ctx, W * 0.1, groundY + H * 0.02, u * 1.15, dark);
      drawTree(ctx, W * 0.92, groundY + H * 0.02, u * 0.95, dark);
      /* dirt path */
      poly(ctx, [[W * 0.46, groundY + H * 0.01], [W * 0.56, groundY + H * 0.01], [W * 0.66, H], [W * 0.36, H]],
        dark ? '#5b4632' : '#d9b380');
      /* fence */
      ctx.fillStyle = dark ? '#4a3626' : '#92600f';
      for (var fx = 0; fx < 5; fx++) ctx.fillRect(W * (0.02 + fx * 0.045), groundY - H * 0.055, 7 * u, H * 0.07);
      ctx.fillRect(W * 0.015, groundY - H * 0.045, W * 0.22, 6 * u);
    } else if (scene.set === 'tea-stall') {
      drawTree(ctx, W * 0.93, groundY + H * 0.02, u, dark);
      /* stall: posts + tin roof + counter */
      var sx = W * 0.08, sw = W * 0.62, stop = groundY - H * 0.4;
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(sx, stop, 10 * u, H * 0.4);
      ctx.fillRect(sx + sw - 10 * u, stop, 10 * u, H * 0.4);
      poly(ctx, [[sx - W * 0.03, stop], [sx + sw / 2, stop - H * 0.1], [sx + sw + W * 0.03, stop]],
        dark ? '#155e75' : '#0e7490');
      ctx.fillStyle = dark ? '#8a6d4f' : '#fde9c8';
      ctx.fillRect(sx + 6 * u, stop + H * 0.02, sw - 12 * u, H * 0.2);
      /* shelf jars */
      var jarCols = ['#f59e0b', '#db2777', '#0d9488', '#7c3aed', '#dc2626'];
      for (var ji = 0; ji < 5; ji++) {
        ctx.fillStyle = jarCols[ji];
        rr(ctx, sx + sw * (0.08 + ji * 0.18), stop + H * 0.07, sw * 0.11, H * 0.09, 8 * u); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(sx + sw * (0.08 + ji * 0.18) + 4 * u, stop + H * 0.075, 6 * u, H * 0.08);
      }
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(sx + 4 * u, stop + H * 0.175, sw - 8 * u, 6 * u);
      /* counter */
      ctx.fillStyle = dark ? '#6b4423' : '#92600f';
      rr(ctx, sx - W * 0.01, groundY - H * 0.17, sw + W * 0.02, H * 0.17, 6 * u); ctx.fill();
      ctx.fillStyle = '#b07a45';
      ctx.fillRect(sx - W * 0.015, groundY - H * 0.185, sw + W * 0.03, H * 0.022);
      /* kettle + cups + steam */
      ellipse(ctx, sx + sw * 0.3, groundY - H * 0.215, 30 * u, 22 * u, '#cbd5e1');
      poly(ctx, [[sx + sw * 0.3 + 24 * u, groundY - H * 0.23], [sx + sw * 0.3 + 48 * u, groundY - H * 0.265], [sx + sw * 0.3 + 26 * u, groundY - H * 0.2]], '#94a3b8');
      circle(ctx, sx + sw * 0.3, groundY - H * 0.245, 7 * u, '#64748b');
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.3 + 46 * u, groundY - H * 0.28);
      ctx.quadraticCurveTo(sx + sw * 0.3 + 58 * u, groundY - H * 0.31, sx + sw * 0.3 + 46 * u, groundY - H * 0.34);
      ctx.stroke();
      for (var ci = 0; ci < 3; ci++) {
        rr(ctx, sx + sw * (0.55 + ci * 0.14), groundY - H * 0.21, 24 * u, 18 * u, 5 * u);
        ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx + sw * (0.55 + ci * 0.14) + 3 * u, groundY - H * 0.21 + 3 * u, 18 * u, 5 * u);
      }
      /* bench */
      ctx.fillStyle = '#7a4a21';
      rr(ctx, W * 0.74, groundY - H * 0.09, W * 0.22, H * 0.025, 5 * u); ctx.fill();
      ctx.fillRect(W * 0.76, groundY - H * 0.065, 8 * u, H * 0.065);
      ctx.fillRect(W * 0.92, groundY - H * 0.065, 8 * u, H * 0.065);
    } else if (scene.set === 'school') {
      var bx2 = W * 0.12, bw2 = W * 0.76, bh2 = H * 0.38;
      ctx.fillStyle = dark ? '#7c5a3a' : '#fde68a';
      rr(ctx, bx2, groundY - bh2, bw2, bh2, 8 * u); ctx.fill();
      poly(ctx, [[bx2 - W * 0.03, groundY - bh2], [bx2 + bw2 / 2, groundY - bh2 - H * 0.13], [bx2 + bw2 + W * 0.03, groundY - bh2]],
        dark ? '#7f1d1d' : '#b91c1c');
      /* sign board */
      ctx.fillStyle = '#14532d';
      rr(ctx, W * 0.36, groundY - bh2 - H * 0.055, W * 0.28, H * 0.05, 8 * u); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 ' + Math.round(30 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('স্কুল', W * 0.5, groundY - bh2 - H * 0.028);
      /* windows + door */
      ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
      [0.2, 0.36, 0.64, 0.8].forEach(function (fx) {
        rr(ctx, W * fx - W * 0.045, groundY - bh2 * 0.78, W * 0.09, bh2 * 0.42, 6 * u); ctx.fill();
      });
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4 * u;
      [0.2, 0.36, 0.64, 0.8].forEach(function (fx) {
        rr(ctx, W * fx - W * 0.045, groundY - bh2 * 0.78, W * 0.09, bh2 * 0.42, 6 * u); ctx.stroke();
      });
      ctx.fillStyle = '#5b3a1e';
      rr(ctx, W * 0.455, groundY - bh2 * 0.62, W * 0.09, bh2 * 0.62, 6 * u); ctx.fill();
      /* flag pole */
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(W * 0.055, groundY - H * 0.52, 6 * u, H * 0.52);
      ctx.fillStyle = '#006a4e';
      ctx.fillRect(W * 0.055 + 6 * u, groundY - H * 0.52, W * 0.11, H * 0.065);
      circle(ctx, W * 0.055 + 6 * u + W * 0.05, groundY - H * 0.52 + H * 0.0325, H * 0.021, '#f42a41');
      drawTree(ctx, W * 0.95, groundY + H * 0.02, u * 0.9, dark);
    } else if (scene.set === 'field') {
      /* rice paddy rows */
      ctx.strokeStyle = dark ? '#166534' : '#7ed957';
      ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      var r2 = rng(23);
      for (var fi = 0; fi < 130; fi++) {
        var gx = r2() * W, gy = groundY + H * 0.02 + r2() * (H - groundY - H * 0.03);
        var gh = (14 + r2() * 22) * u * (0.6 + (gy - groundY) / (H - groundY));
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx - 5 * u, gy - gh * 0.6, gx - 9 * u, gy - gh);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 2 * u, gy - gh * 0.7, gx + 3 * u, gy - gh * 1.1);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 6 * u, gy - gh * 0.6, gx + 11 * u, gy - gh * 0.9);
        ctx.stroke();
      }
      /* golden grain dots */
      ctx.fillStyle = '#facc15';
      for (var gi = 0; gi < 60; gi++) {
        var px = r2() * W, py = groundY + H * 0.03 + r2() * (H - groundY - H * 0.04);
        circle(ctx, px, py, 3.2 * u, '#facc15');
      }
      drawTree(ctx, W * 0.08, groundY + H * 0.015, u * 1.2, dark);
      /* haystack */
      poly(ctx, [[W * 0.8, groundY + H * 0.02], [W * 0.88, groundY - H * 0.16], [W * 0.96, groundY + H * 0.02]],
        dark ? '#92600f' : '#eab308');
      /* birds */
      if (!dark) {
        ctx.strokeStyle = 'rgba(51,65,85,0.8)'; ctx.lineWidth = 3.5 * u;
        [[0.3, 0.16], [0.42, 0.12], [0.62, 0.18]].forEach(function (b) {
          var bxx = W * b[0], byy = H * b[1];
          ctx.beginPath();
          ctx.moveTo(bxx - 16 * u, byy);
          ctx.quadraticCurveTo(bxx - 6 * u, byy - 10 * u, bxx, byy);
          ctx.quadraticCurveTo(bxx + 6 * u, byy - 10 * u, bxx + 16 * u, byy);
          ctx.stroke();
        });
      }
    } else if (scene.set === 'mosque-exterior') {
      var mx = W * 0.22, mw = W * 0.56, mh = H * 0.3;
      /* minaret */
      ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
      rr(ctx, W * 0.83, groundY - H * 0.58, W * 0.055, H * 0.58, 8 * u); ctx.fill();
      ctx.fillStyle = '#0d9488';
      rr(ctx, W * 0.818, groundY - H * 0.46, W * 0.08, H * 0.03, 6 * u); ctx.fill();
      poly(ctx, [[W * 0.822, groundY - H * 0.58], [W * 0.8575, groundY - H * 0.7], [W * 0.893, groundY - H * 0.58]], '#0d9488');
      circle(ctx, W * 0.8575, groundY - H * 0.715, 7 * u, '#facc15');
      /* main hall */
      ctx.fillStyle = dark ? '#e2e8f0' : '#ffffff';
      rr(ctx, mx, groundY - mh, mw, mh, 8 * u); ctx.fill();
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(mx - W * 0.01, groundY - mh - H * 0.018, mw + W * 0.02, H * 0.018);
      /* dome */
      ctx.beginPath();
      ctx.arc(W * 0.5, groundY - mh - H * 0.018, W * 0.17, Math.PI, 0);
      ctx.fillStyle = '#14b8a6'; ctx.fill();
      poly(ctx, [[W * 0.5 - 4 * u, groundY - mh - H * 0.018 - W * 0.17], [W * 0.5 + 4 * u, groundY - mh - H * 0.018 - W * 0.17], [W * 0.5, groundY - mh - H * 0.018 - W * 0.17 - 34 * u]], '#0d9488');
      circle(ctx, W * 0.5, groundY - mh - H * 0.018 - W * 0.17 - 40 * u, 8 * u, '#facc15');
      /* arched windows + door */
      function arch(cx, w2, h2, fill) {
        ctx.beginPath();
        ctx.moveTo(cx - w2 / 2, groundY);
        ctx.lineTo(cx - w2 / 2, groundY - h2 + w2 / 2);
        ctx.arc(cx, groundY - h2 + w2 / 2, w2 / 2, Math.PI, 0);
        ctx.lineTo(cx + w2 / 2, groundY);
        ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
      }
      arch(W * 0.5, W * 0.13, mh * 0.78, '#5b3a1e');
      [0.32, 0.68].forEach(function (fx) {
        arch(W * fx, W * 0.085, mh * 0.62, dark ? '#fde68a' : '#bae6fd');
      });
      drawTree(ctx, W * 0.09, groundY + H * 0.02, u, dark);
      /* path */
      poly(ctx, [[W * 0.455, groundY + H * 0.005], [W * 0.545, groundY + H * 0.005], [W * 0.64, H], [W * 0.36, H]],
        dark ? '#64748b' : '#e7e5e4');
    } else if (scene.set === 'market') {
      /* row of small shops with awnings + crates */
      var shopCols = ['#f59e0b', '#db2777', '#0d9488', '#7c3aed'];
      for (var si = 0; si < 4; si++) {
        var shx = W * (0.02 + si * 0.245), shw = W * 0.23, shh = H * 0.34;
        ctx.fillStyle = dark ? shade('#475569', 0.9) : '#fef3c7';
        rr(ctx, shx, groundY - shh, shw, shh, 6 * u); ctx.fill();
        poly(ctx, [[shx - 6 * u, groundY - shh + H * 0.045], [shx + shw + 6 * u, groundY - shh + H * 0.045],
          [shx + shw - 4 * u, groundY - shh - H * 0.02], [shx + 4 * u, groundY - shh - H * 0.02]], shopCols[si]);
        ctx.fillStyle = dark ? '#1e293b' : '#fff7e0';
        rr(ctx, shx + shw * 0.12, groundY - shh * 0.68, shw * 0.76, shh * 0.5, 6 * u); ctx.fill();
        /* goods dots */
        var gr = rng(si + 5);
        for (var gd = 0; gd < 14; gd++) {
          circle(ctx, shx + shw * (0.18 + gr() * 0.64), groundY - shh * (0.24 + gr() * 0.38),
            7 * u, shopCols[(si + gd) % 4]);
        }
        ctx.fillStyle = '#92600f';
        rr(ctx, shx + shw * 0.08, groundY - H * 0.075, shw * 0.84, H * 0.075, 5 * u); ctx.fill();
      }
      poly(ctx, [[W * 0.3, groundY + H * 0.01], [W * 0.7, groundY + H * 0.01], [W * 0.85, H], [W * 0.15, H]],
        dark ? '#5b4632' : '#d9b380');
    } else if (scene.set === 'river') {
      /* wide river band + boat + far bank trees */
      ctx.fillStyle = dark ? '#1e3a5f' : '#38bdf8';
      ctx.fillRect(0, groundY - H * 0.16, W, H * 0.17);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      var rr2 = rng(31);
      for (var wi = 0; wi < 22; wi++) {
        var wx3 = rr2() * W, wy3 = groundY - H * 0.14 + rr2() * H * 0.13;
        ctx.beginPath(); ctx.moveTo(wx3, wy3);
        ctx.quadraticCurveTo(wx3 + 18 * u, wy3 - 7 * u, wx3 + 36 * u, wy3); ctx.stroke();
      }
      drawTree(ctx, W * 0.08, groundY - H * 0.15, u * 0.8, dark);
      drawTree(ctx, W * 0.9, groundY - H * 0.15, u * 0.7, dark);
      /* boat */
      var bx3 = W * 0.62, by3 = groundY - H * 0.045;
      poly(ctx, [[bx3 - 90 * u, by3], [bx3 + 90 * u, by3], [bx3 + 58 * u, by3 + 34 * u], [bx3 - 58 * u, by3 + 34 * u]], '#92600f');
      ctx.fillStyle = '#f8fafc';
      poly(ctx, [[bx3, by3 - 6 * u], [bx3, by3 - 105 * u], [bx3 + 62 * u, by3 - 6 * u]], '#f8fafc');
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(bx3, by3); ctx.lineTo(bx3, by3 - 112 * u); ctx.stroke();
      /* sandy near bank */
      ctx.fillStyle = dark ? '#8a6d4f' : '#fde68a';
      ctx.fillRect(0, groundY + H * 0.01, W, H - groundY);
    } else if (scene.set === 'forest') {
      var fr = rng(47);
      for (var fi2 = 0; fi2 < 9; fi2++) {
        drawTree(ctx, W * (0.04 + fi2 * 0.115 + fr() * 0.03), groundY + H * 0.015,
          u * (0.85 + fr() * 0.7), dark);
      }
      /* bushes + flowers */
      for (var bu = 0; bu < 7; bu++) {
        ellipse(ctx, W * (0.06 + bu * 0.14), groundY + H * 0.045, 44 * u, 24 * u, dark ? '#14532d' : '#2e9e4f');
      }
      var fl = ['#f472b6', '#facc15', '#ffffff', '#fb923c'];
      for (var fw = 0; fw < 26; fw++) {
        circle(ctx, fr() * W, groundY + H * 0.03 + fr() * (H - groundY - H * 0.05), 4.5 * u, fl[fw % 4]);
      }
      poly(ctx, [[W * 0.44, groundY + H * 0.01], [W * 0.56, groundY + H * 0.01], [W * 0.68, H], [W * 0.32, H]],
        dark ? '#5b4632' : '#d9b380');
    } else if (scene.set === 'palace') {
      var px = W * 0.18, pw = W * 0.64, ph = H * 0.36;
      ctx.fillStyle = dark ? '#cbd5e1' : '#fff7e0';
      rr(ctx, px, groundY - ph, pw, ph, 8 * u); ctx.fill();
      /* side towers */
      [0.1, 0.84].forEach(function (fx) {
        ctx.fillStyle = dark ? '#e2e8f0' : '#ffedb8';
        rr(ctx, W * fx, groundY - ph * 1.25, W * 0.09, ph * 1.25, 8 * u); ctx.fill();
        poly(ctx, [[W * fx - 6 * u, groundY - ph * 1.25], [W * (fx + 0.045), groundY - ph * 1.25 - H * 0.11],
          [W * (fx + 0.09) + 6 * u, groundY - ph * 1.25]], '#b91c1c');
        circle(ctx, W * (fx + 0.045), groundY - ph * 1.25 - H * 0.115, 7 * u, '#facc15');
      });
      /* central dome */
      ctx.beginPath();
      ctx.arc(W * 0.5, groundY - ph, W * 0.16, Math.PI, 0);
      ctx.fillStyle = '#db2777'; ctx.fill();
      circle(ctx, W * 0.5, groundY - ph - W * 0.16 - 14 * u, 9 * u, '#facc15');
      /* arched door + windows */
      function arch2(cx, w2, h2, fill) {
        ctx.beginPath();
        ctx.moveTo(cx - w2 / 2, groundY);
        ctx.lineTo(cx - w2 / 2, groundY - h2 + w2 / 2);
        ctx.arc(cx, groundY - h2 + w2 / 2, w2 / 2, Math.PI, 0);
        ctx.lineTo(cx + w2 / 2, groundY);
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      }
      arch2(W * 0.5, W * 0.13, ph * 0.8, '#5b3a1e');
      [0.3, 0.7].forEach(function (fx) { arch2(W * fx, W * 0.08, ph * 0.6, dark ? '#fde68a' : '#bae6fd'); });
      drawTree(ctx, W * 0.05, groundY + H * 0.02, u * 0.9, dark);
      drawTree(ctx, W * 0.96, groundY + H * 0.02, u * 0.9, dark);
      poly(ctx, [[W * 0.45, groundY + H * 0.005], [W * 0.55, groundY + H * 0.005], [W * 0.66, H], [W * 0.34, H]],
        dark ? '#64748b' : '#fecdd3');
    }
    return groundY;
  }

  /* ---------- character ---------- */
  /* Phase 35: approximate lip-sync mouth for a speaking character.
     Deterministic in t (preview = scrub = render): cycles
     open -> wide -> close -> round with a speech-like envelope.
     Honest scope: timed to the scene/line, not to real phonemes. */
  function mouthAt(t, seed) {
    var shapes = ['open', 'wide', 'close', 'open', 'round', 'close', 'wide', 'open'];
    var step = Math.floor(t / 0.14 + (seed || 0) * 3);
    var shape = shapes[((step % shapes.length) + shapes.length) % shapes.length];
    var env = 0.45 + 0.55 * Math.abs(Math.sin(t * 6.3 + (seed || 0) * 1.7));
    var open = shape === 'close' ? 0.08 : shape === 'round' ? 0.55 * env : env;
    return { open: open, shape: shape };
  }

  function drawFace(ctx, cx, cy, r, ch, t) {
    var expr = ch.expression;
    var blink = (Math.sin(t * 1.7 + cx * 0.01) > 0.985) ? 0.12 : 1;
    var eyeY = cy - r * 0.08, eyeDX = r * 0.36, eyeR = r * 0.1;
    ctx.fillStyle = '#26221f';
    if (expr === 'happy' || ch.action === 'laugh') {
      ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
      [-1, 1].forEach(function (s) {
        ctx.beginPath();
        ctx.arc(cx + s * eyeDX, eyeY + r * 0.05, eyeR * 1.15, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
    } else {
      [-1, 1].forEach(function (s) {
        ellipse(ctx, cx + s * eyeDX, eyeY, eyeR * 0.82, eyeR * blink, '#26221f');
        if (blink > 0.5) circle(ctx, cx + s * eyeDX + eyeR * 0.3, eyeY - eyeR * 0.35, eyeR * 0.28, '#ffffff');
      });
    }
    /* brows */
    ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = r * 0.075; ctx.lineCap = 'round';
    [-1, 1].forEach(function (s) {
      var bx = cx + s * eyeDX, by = eyeY - r * 0.3;
      ctx.beginPath();
      if (expr === 'angry') { ctx.moveTo(bx - s * r * 0.16, by - r * 0.1); ctx.lineTo(bx + s * r * 0.16, by + r * 0.08); }
      else if (expr === 'sad') { ctx.moveTo(bx - s * r * 0.16, by + r * 0.06); ctx.lineTo(bx + s * r * 0.16, by - r * 0.12); }
      else if (expr === 'surprised') { ctx.moveTo(bx - r * 0.15, by - r * 0.12); ctx.quadraticCurveTo(bx, by - r * 0.24, bx + r * 0.15, by - r * 0.12); }
      else { ctx.moveTo(bx - r * 0.15, by); ctx.quadraticCurveTo(bx, by - r * 0.09, bx + r * 0.15, by); }
      ctx.stroke();
    });
    /* nose */
    ctx.strokeStyle = 'rgba(90,50,20,0.55)'; ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.03, cy + r * 0.08);
    ctx.quadraticCurveTo(cx + r * 0.12, cy + r * 0.24, cx, cy + r * 0.3);
    ctx.stroke();
    /* cheeks */
    ctx.globalAlpha = 0.35;
    ellipse(ctx, cx - r * 0.55, cy + r * 0.3, r * 0.17, r * 0.11, '#f28b82');
    ellipse(ctx, cx + r * 0.55, cy + r * 0.3, r * 0.17, r * 0.11, '#f28b82');
    ctx.globalAlpha = 1;
    /* mouth — Phase 35 lip-sync: ch._mouth = {open:0..1, shape} is set by
       drawScene/drawCharacter while this character is speaking (timing is
       approximate, from scene/line time — not phoneme-perfect). */
    var my = cy + r * 0.48;
    if (ch._mouth && ch._mouth.open > 0.03) {
      var mo = Math.min(1, ch._mouth.open), shape = ch._mouth.shape;
      if (shape === 'round') {
        ellipse(ctx, cx, my + r * 0.06, r * (0.1 + 0.08 * mo), r * (0.12 + 0.16 * mo), '#7f1d1d');
      } else if (shape === 'wide') {
        ctx.beginPath();
        ctx.arc(cx, my - r * 0.1, r * (0.24 + 0.1 * mo), Math.PI * 0.1, Math.PI * 0.9);
        ctx.closePath(); ctx.fillStyle = '#7f1d1d'; ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, my + r * 0.08, r * 0.15, 0, Math.PI);
        ctx.fillStyle = '#f28b82'; ctx.fill();
      } else { /* open / close */
        ellipse(ctx, cx, my + r * 0.05, r * 0.2, r * (0.04 + 0.2 * mo), '#7f1d1d');
        if (mo > 0.45) ellipse(ctx, cx, my + r * 0.13, r * 0.11, r * 0.06, '#f28b82');
      }
    } else if (expr === 'happy') {
      ctx.beginPath();
      ctx.arc(cx, my - r * 0.08, r * 0.3, Math.PI * 0.12, Math.PI * 0.88);
      ctx.closePath();
      ctx.fillStyle = '#7f1d1d'; ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, my + r * 0.1, r * 0.17, 0, Math.PI);
      ctx.fillStyle = '#f28b82'; ctx.fill();
    } else if (expr === 'sad') {
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.arc(cx, my + r * 0.3, r * 0.26, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    } else if (expr === 'angry') {
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = r * 0.075;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.22, my + r * 0.06);
      ctx.quadraticCurveTo(cx, my - r * 0.06, cx + r * 0.22, my + r * 0.06);
      ctx.stroke();
    } else if (expr === 'surprised') {
      ellipse(ctx, cx, my + r * 0.05, r * 0.14, r * 0.19, '#7f1d1d');
    } else {
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = r * 0.065;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, my);
      ctx.quadraticCurveTo(cx, my + r * 0.13, cx + r * 0.2, my);
      ctx.stroke();
    }
    if (ch.glasses) {
      ctx.strokeStyle = '#334155'; ctx.lineWidth = r * 0.055;
      [-1, 1].forEach(function (s) {
        ctx.beginPath(); ctx.arc(cx + s * eyeDX, eyeY, r * 0.24, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.beginPath(); ctx.moveTo(cx - eyeDX + r * 0.24, eyeY); ctx.lineTo(cx + eyeDX - r * 0.24, eyeY); ctx.stroke();
    }
  }

  function drawCharacter(ctx, W, H, groundY, ch, t) {
    var unit = Math.min(W, H) / 720;
    var bodyH = H * 0.42 * ch.scale;
    var action = ch.action || 'idle';
    var sitting = action === 'sit';
    var walking = action === 'walk';
    var running = action === 'run';
    var laughing = action === 'laugh';
    var cx = ch.x * W;
    /* walk/run cross the stage over the scene (progress set by drawScene;
       standalone previews stay centred with swinging limbs) */
    if ((walking || running) && typeof ch._progress === 'number') {
      var dir0 = ch.flip ? -1 : 1;
      cx += dir0 * (clamp(ch._progress, 0, 1) - 0.5) * W * (running ? 0.58 : 0.38);
      cx = clamp(cx, W * 0.07, W * 0.93);
    }
    if (action === 'talk' && !ch._mouth) ch._mouth = mouthAt(t, cx * 0.001);
    if (laughing) ch._mouth = { open: 0.65 + 0.35 * Math.abs(Math.sin(t * 9)), shape: 'wide' };
    var bob = running ? Math.abs(Math.sin(t * 11)) * bodyH * 0.045
      : walking ? Math.abs(Math.sin(t * 7)) * bodyH * 0.022
      : laughing ? Math.abs(Math.sin(t * 9)) * bodyH * 0.02
      : Math.sin(t * 1.6 + cx) * bodyH * 0.006;
    var feetY = groundY + H * 0.055 - bob;
    if (sitting) feetY = groundY + H * 0.045;
    var headR = bodyH * 0.155;
    var hipY = sitting ? feetY - bodyH * 0.3 - Math.sin(t * 1.6 + cx) * bodyH * 0.008 : feetY - bodyH * 0.46;
    var shoulderY = hipY - bodyH * 0.3;
    var headCY = shoulderY - headR * 1.12;
    var dir = ch.flip ? -1 : 1;
    var main = ch.color, darkC = shade(main, 0.72), lightC = ch.color2 || shade(main, 1.22);
    var skin = ch.skin;
    var walkSwing = running ? Math.sin(t * 11) : walking ? Math.sin(t * 7) : 0;

    /* soft shadow */
    ellipse(ctx, cx, groundY + H * 0.062, bodyH * 0.2, bodyH * 0.032, 'rgba(0,0,0,0.22)');

    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    function limb(x1, y1, x2, y2, w, color) {
      ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    function shoe(x, y) {
      ellipse(ctx, x + dir * bodyH * 0.02, y, bodyH * 0.055, bodyH * 0.026, '#3a2a1c');
    }

    var longGarment = (ch.outfit === 'panjabi-topi' || ch.outfit === 'panjabi' || ch.outfit === 'hijab' || ch.outfit === 'sari' || ch.outfit === 'frock' || ch.outfit === 'burqa');
    var legColor = ch.outfit === 'school-uniform' ? '#1e3a5f'
      : ch.outfit === 'shirt-pants' ? '#334155'
      : ch.outfit === 'tshirt-pants' ? '#475569'
      : ch.outfit === 'salwar-kameez' ? '#f8fafc'
      : ch.outfit === 'doctor-coat' ? '#334155'
      : ch.outfit === 'farmer' ? skin
      : '#f1f5f9'; /* pajama under panjabi */

    /* legs */
    if (sitting) {
      /* crossed / folded legs hint */
      ellipse(ctx, cx, feetY - bodyH * 0.035, bodyH * 0.21, bodyH * 0.055, longGarment ? darkC : legColor);
      shoe(cx - bodyH * 0.16, feetY - bodyH * 0.01);
      shoe(cx + bodyH * 0.16, feetY - bodyH * 0.01);
    } else if (ch.outfit === 'sari' || ch.outfit === 'frock' || ch.outfit === 'hijab' || ch.outfit === 'burqa') {
      /* garment covers legs; only feet peek out */
      var step = (walking || running) ? walkSwing * bodyH * (running ? 0.08 : 0.05) : bodyH * 0.045;
      shoe(cx - step, feetY);
      shoe(cx + step, feetY - ((walking || running) ? Math.abs(walkSwing) * bodyH * 0.02 : 0));
    } else {
      var hipDX = bodyH * 0.075;
      var swing = (walking || running) ? walkSwing * bodyH * (running ? 0.17 : 0.11) : 0;
      [-1, 1].forEach(function (s) {
        var fx = cx + s * hipDX + (s > 0 ? swing : -swing);
        var fy = feetY - ((walking || running) ? Math.max(0, s > 0 ? -walkSwing : walkSwing) * bodyH * (running ? 0.06 : 0.035) : 0);
        var kneeX = (cx + s * hipDX + fx) / 2 + dir * bodyH * 0.015;
        var kneeY = (hipY + fy) / 2;
        limb(cx + s * hipDX, hipY, kneeX, kneeY, bodyH * 0.085, legColor);
        limb(kneeX, kneeY, fx, fy - bodyH * 0.02, bodyH * 0.07, legColor);
        shoe(fx, fy);
      });
    }

    /* torso / garment */
    var shoulderW = bodyH * 0.17;
    if (ch.outfit === 'hijab' || ch.outfit === 'burqa') {
      /* long modest dress */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.21, feetY - bodyH * 0.03], [cx - bodyH * 0.21, feetY - bodyH * 0.03]
      ], main);
      ctx.fillStyle = darkC;
      ctx.fillRect(cx - bodyH * 0.21, feetY - bodyH * 0.065, bodyH * 0.42, bodyH * 0.035);
      /* chest panel */
      poly(ctx, [[cx - shoulderW * 0.7, shoulderY], [cx + shoulderW * 0.7, shoulderY],
        [cx + bodyH * 0.1, hipY + bodyH * 0.05], [cx - bodyH * 0.1, hipY + bodyH * 0.05]], lightC);
    } else if (ch.outfit === 'sari') {
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.2, feetY - bodyH * 0.02], [cx - bodyH * 0.2, feetY - bodyH * 0.02]
      ], main);
      /* drape across chest */
      poly(ctx, [
        [cx - shoulderW, shoulderY + bodyH * 0.02], [cx + shoulderW * 0.4, shoulderY - bodyH * 0.01],
        [cx + bodyH * 0.16, hipY + bodyH * 0.12], [cx - bodyH * 0.05, hipY + bodyH * 0.16]
      ], lightC);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = bodyH * 0.016;
      ctx.beginPath();
      ctx.moveTo(cx - shoulderW, shoulderY + bodyH * 0.02);
      ctx.lineTo(cx - bodyH * 0.05, hipY + bodyH * 0.16);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - bodyH * 0.2, feetY - bodyH * 0.055, bodyH * 0.4, bodyH * 0.028);
    } else if (ch.outfit === 'frock') {
      poly(ctx, [
        [cx - shoulderW * 0.85, shoulderY], [cx + shoulderW * 0.85, shoulderY],
        [cx + bodyH * 0.22, hipY + bodyH * 0.16], [cx - bodyH * 0.22, hipY + bodyH * 0.16]
      ], main);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - bodyH * 0.22, hipY + bodyH * 0.135, bodyH * 0.44, bodyH * 0.03);
      circle(ctx, cx, shoulderY + bodyH * 0.1, bodyH * 0.028, '#ffffff');
    } else if (ch.outfit === 'burqa') {
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.22, feetY - bodyH * 0.02], [cx - bodyH * 0.22, feetY - bodyH * 0.02]
      ], shade(main, 0.55));
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = bodyH * 0.012;
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.06); ctx.lineTo(cx, feetY - bodyH * 0.05); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - bodyH * 0.22, feetY - bodyH * 0.05, bodyH * 0.44, bodyH * 0.02);
    } else if (ch.outfit === 'salwar-kameez') {
      /* kameez to the knees + orna drape */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.19, hipY + bodyH * 0.24], [cx - bodyH * 0.19, hipY + bodyH * 0.24]
      ], main);
      poly(ctx, [
        [cx - shoulderW, shoulderY + bodyH * 0.03], [cx - shoulderW * 0.25, shoulderY - bodyH * 0.01],
        [cx + bodyH * 0.15, hipY + bodyH * 0.2], [cx + bodyH * 0.02, hipY + bodyH * 0.24]
      ], lightC);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - bodyH * 0.19, hipY + bodyH * 0.21, bodyH * 0.38, bodyH * 0.025);
      circle(ctx, cx, shoulderY + bodyH * 0.09, bodyH * 0.024, '#ffffff');
    } else if (ch.outfit === 'doctor-coat') {
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.17, hipY + bodyH * 0.22], [cx - bodyH * 0.17, hipY + bodyH * 0.22]
      ], '#f8fafc');
      poly(ctx, [[cx - bodyH * 0.07, shoulderY], [cx + bodyH * 0.07, shoulderY],
        [cx, hipY + bodyH * 0.1]], main);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = bodyH * 0.012;
      ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.07, shoulderY); ctx.lineTo(cx, hipY + bodyH * 0.1);
      ctx.lineTo(cx + bodyH * 0.07, shoulderY); ctx.stroke();
      /* stethoscope */
      ctx.strokeStyle = '#334155'; ctx.lineWidth = bodyH * 0.016;
      ctx.beginPath();
      ctx.arc(cx, shoulderY + bodyH * 0.07, bodyH * 0.085, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      circle(ctx, cx + bodyH * 0.085, shoulderY + bodyH * 0.13, bodyH * 0.028, '#94a3b8');
      rr(ctx, cx - bodyH * 0.14, hipY + bodyH * 0.08, bodyH * 0.09, bodyH * 0.08, bodyH * 0.012);
      ctx.strokeStyle = '#cbd5e1'; ctx.stroke();
    } else if (ch.outfit === 'farmer') {
      /* shirt + checked lungi to the knees + gamcha on shoulder */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.155, hipY + bodyH * 0.02], [cx - bodyH * 0.155, hipY + bodyH * 0.02]
      ], main);
      poly(ctx, [
        [cx - bodyH * 0.16, hipY], [cx + bodyH * 0.16, hipY],
        [cx + bodyH * 0.18, hipY + bodyH * 0.26], [cx - bodyH * 0.18, hipY + bodyH * 0.26]
      ], '#0e7490');
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = bodyH * 0.01;
      for (var li = -2; li <= 2; li++) {
        ctx.beginPath();
        ctx.moveTo(cx + li * bodyH * 0.07, hipY);
        ctx.lineTo(cx + li * bodyH * 0.08, hipY + bodyH * 0.26);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.17, hipY + bodyH * 0.13);
      ctx.lineTo(cx + bodyH * 0.17, hipY + bodyH * 0.13); ctx.stroke();
      poly(ctx, [[cx - shoulderW, shoulderY], [cx - shoulderW * 0.45, shoulderY - bodyH * 0.01],
        [cx - bodyH * 0.05, hipY - bodyH * 0.02], [cx - bodyH * 0.13, hipY + bodyH * 0.03]], '#dc2626');
    } else if (longGarment) { /* panjabi */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.185, hipY + bodyH * 0.2], [cx - bodyH * 0.185, hipY + bodyH * 0.2]
      ], main);
      /* placket + buttons */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.015); ctx.lineTo(cx, hipY + bodyH * 0.05); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      for (var bi = 0; bi < 3; bi++) circle(ctx, cx, shoulderY + bodyH * (0.05 + bi * 0.055), bodyH * 0.013, '#f8fafc');
      /* collar */
      poly(ctx, [[cx - bodyH * 0.055, shoulderY - bodyH * 0.005], [cx + bodyH * 0.055, shoulderY - bodyH * 0.005],
        [cx, shoulderY + bodyH * 0.045]], darkC);
      /* pocket */
      rr(ctx, cx + bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.07, bodyH * 0.07, bodyH * 0.012);
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.01; ctx.stroke();
    } else { /* shirt / uniform / tshirt */
      var shirt = ch.outfit === 'school-uniform' ? '#f8fafc' : main;
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.15, hipY + bodyH * 0.03], [cx - bodyH * 0.15, hipY + bodyH * 0.03]
      ], shirt);
      if (ch.outfit === 'school-uniform') {
        poly(ctx, [[cx - bodyH * 0.04, shoulderY], [cx + bodyH * 0.04, shoulderY],
          [cx + bodyH * 0.025, hipY], [cx, hipY + bodyH * 0.05], [cx - bodyH * 0.025, hipY]], '#b91c1c');
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(cx - bodyH * 0.15, hipY - bodyH * 0.01, bodyH * 0.3, bodyH * 0.035);
      } else {
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * 0.15, hipY - bodyH * 0.015, bodyH * 0.3, bodyH * 0.03);
        circle(ctx, cx, shoulderY + bodyH * 0.14, bodyH * 0.045, 'rgba(255,255,255,0.85)');
      }
    }

    /* Phase 35 accessory: shoulder bag (strap over torso, bag at hip) */
    if (ch.accessories && ch.accessories.bag) {
      ctx.strokeStyle = shade(main, 0.55); ctx.lineWidth = bodyH * 0.03;
      ctx.beginPath();
      ctx.moveTo(cx - dir * shoulderW * 0.8, shoulderY + bodyH * 0.02);
      ctx.lineTo(cx + dir * bodyH * 0.2, hipY + bodyH * 0.1);
      ctx.stroke();
      rr(ctx, cx + dir * bodyH * 0.14 - bodyH * 0.085, hipY + bodyH * 0.08,
        bodyH * 0.17, bodyH * 0.15, bodyH * 0.03);
      ctx.fillStyle = ch.color2 || '#92400e'; ctx.fill();
      ctx.fillStyle = shade(ch.color2 || '#92400e', 0.75);
      ctx.fillRect(cx + dir * bodyH * 0.14 - bodyH * 0.085, hipY + bodyH * 0.08,
        bodyH * 0.17, bodyH * 0.05);
      circle(ctx, cx + dir * bodyH * 0.14, hipY + bodyH * 0.15, bodyH * 0.018, '#facc15');
    }

    /* arms (sleeves + hands) — action driven (Phase 35) */
    var sleeve = ch.outfit === 'school-uniform' ? '#f8fafc'
      : ch.outfit === 'doctor-coat' ? '#f8fafc'
      : ch.outfit === 'burqa' ? shade(main, 0.55)
      : ch.outfit === 'sari' ? darkC : main;
    var armW = bodyH * 0.068;
    function arm(side, angle, bend) {
      var sx = cx + side * shoulderW * 0.92, sy = shoulderY + bodyH * 0.03;
      var upper = bodyH * 0.17, fore = bodyH * 0.155;
      var ex = sx + Math.sin(angle) * upper, ey = sy + Math.cos(angle) * upper;
      var hx = ex + Math.sin(angle + bend) * fore, hy = ey + Math.cos(angle + bend) * fore;
      limb(sx, sy, ex, ey, armW, sleeve);
      limb(ex, ey, hx, hy, armW * 0.82, (ch.outfit === 'hijab' || ch.outfit === 'burqa' || ch.outfit === 'salwar-kameez' || ch.outfit === 'doctor-coat' || ch.outfit === 'panjabi-topi' || ch.outfit === 'panjabi') ? sleeve : skin);
      circle(ctx, hx, hy, bodyH * 0.038, skin);
      return { x: hx, y: hy };
    }
    var idle = Math.sin(t * 1.6 + cx) * 0.05;
    var handL, handR;
    if (action === 'wave') {
      handL = arm(-dir, -0.28 + idle, -0.15);
      var waveA = dir * (2.55 + Math.sin(t * 6) * 0.35);
      handR = arm(dir, waveA, dir * 0.25);
      if (dir < 0) { var tmpH = handL; handL = handR; handR = tmpH; }
    } else if (action === 'point') {
      handL = arm(-dir, -0.3 + idle, -0.2);
      handR = arm(dir, dir * 1.5, 0);
      if (dir < 0) { var tmpH2 = handL; handL = handR; handR = tmpH2; }
    } else if (action === 'talk') {
      /* alternating hand gestures while speaking */
      var gest = Math.sin(t * 3.4 + cx * 0.01);
      handL = arm(-1, -0.5 + gest * 0.28, -1.0 - gest * 0.25);
      handR = arm(1, 0.5 - gest * 0.28, 1.0 + gest * 0.25);
    } else if (laughing) {
      var shake = Math.sin(t * 14) * 0.13;
      handL = arm(-1, -2.3 + shake, -0.55);
      handR = arm(1, 2.3 - shake, 0.55);
    } else if (running) {
      handL = arm(-1, -0.45 - walkSwing * 0.85, -1.15);
      handR = arm(1, 0.45 + walkSwing * 0.85, 1.15);
      /* speed lines behind the runner */
      ctx.strokeStyle = 'rgba(100,116,139,0.55)'; ctx.lineWidth = bodyH * 0.014;
      for (var sli = 0; sli < 3; sli++) {
        var sly = shoulderY + bodyH * (0.05 + sli * 0.14);
        ctx.beginPath();
        ctx.moveTo(cx - dir * bodyH * (0.3 + 0.06 * Math.sin(t * 11 + sli)), sly);
        ctx.lineTo(cx - dir * bodyH * 0.52, sly);
        ctx.stroke();
      }
    } else if (walking) {
      handL = arm(-1, -0.25 - walkSwing * 0.6, -0.35);
      handR = arm(1, 0.25 + walkSwing * 0.6, 0.35);
    } else if (sitting) {
      handL = arm(-1, -0.5 + idle, -0.9);
      handR = arm(1, 0.5 - idle, 0.9);
    } else {
      handL = arm(-1, -0.26 + idle, -0.18);
      handR = arm(1, 0.26 - idle, 0.18);
    }
    /* Phase 35 accessories on the hands: watch (left wrist), tasbih (right) */
    if (ch.accessories && ch.accessories.watch && handL) {
      circle(ctx, handL.x, handL.y - bodyH * 0.045, bodyH * 0.04, '#334155');
      circle(ctx, handL.x, handL.y - bodyH * 0.045, bodyH * 0.028, '#f8fafc');
      ctx.strokeStyle = '#334155'; ctx.lineWidth = bodyH * 0.008;
      ctx.beginPath();
      ctx.moveTo(handL.x, handL.y - bodyH * 0.045);
      ctx.lineTo(handL.x, handL.y - bodyH * 0.065);
      ctx.moveTo(handL.x, handL.y - bodyH * 0.045);
      ctx.lineTo(handL.x + bodyH * 0.016, handL.y - bodyH * 0.04);
      ctx.stroke();
    }
    if (ch.accessories && ch.accessories.tasbih && handR) {
      var tbX = handR.x, tbY = handR.y + bodyH * 0.085;
      for (var tbi = 0; tbi < 14; tbi++) {
        var ta = (tbi / 14) * Math.PI * 2;
        circle(ctx, tbX + Math.sin(ta) * bodyH * 0.045,
          tbY + Math.cos(ta) * bodyH * 0.07, bodyH * 0.014, '#7c2d12');
      }
      ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = bodyH * 0.01;
      ctx.beginPath();
      ctx.moveTo(tbX, tbY + bodyH * 0.07);
      ctx.lineTo(tbX, tbY + bodyH * 0.13);
      ctx.stroke();
      circle(ctx, tbX, tbY + bodyH * 0.145, bodyH * 0.02, '#b45309');
    }

    /* neck + head */
    ctx.fillStyle = shade(skin, 0.92);
    ctx.fillRect(cx - headR * 0.32, shoulderY - headR * 0.42, headR * 0.64, headR * 0.5);
    circle(ctx, cx - headR * 0.98, headCY + headR * 0.08, headR * 0.2, skin);
    circle(ctx, cx + headR * 0.98, headCY + headR * 0.08, headR * 0.2, skin);
    circle(ctx, cx, headCY, headR, skin);

    /* hair / head covering */
    var hairColor = ch.hairColor || (ch.hair === 'grey' || ch.age === 'elder' ? '#cbd5e1' : '#2b2118');
    if (ch.outfit === 'hijab') {
      /* wrap around head + drape over shoulders, face left open */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.05, headR * 1.14, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(cx + headR * 1.3, shoulderY + bodyH * 0.1);
      ctx.quadraticCurveTo(cx, shoulderY + bodyH * 0.2, cx - headR * 1.3, shoulderY + bodyH * 0.1);
      ctx.closePath();
      ctx.fillStyle = ch.outfit === 'burqa' ? shade(main, 0.6) : lightC; ctx.fill();
      /* re-draw face opening */
      circle(ctx, cx, headCY + headR * 0.04, headR * 0.94, skin);
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.12, headR * 1.02, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineWidth = headR * 0.3; ctx.strokeStyle = ch.outfit === 'burqa' ? shade(main, 0.6) : lightC; ctx.stroke();
      if (ch.outfit === 'burqa') {
        ctx.fillStyle = shade(main, 0.6);
        ctx.fillRect(cx - headR * 1.14, headCY - headR * 0.5, headR * 0.22, headR * 1.6);
        ctx.fillRect(cx + headR * 0.92, headCY - headR * 0.5, headR * 0.22, headR * 1.6);
      }
    } else if (ch.outfit === 'panjabi-topi') {
      /* topi (cap) */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.28, headR * 0.92, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc'; ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = headR * 0.06; ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.34, headR * 1.84, headR * 0.13);
      /* hair sides */
      ctx.fillStyle = hairColor;
      ctx.fillRect(cx - headR * 0.99, headCY - headR * 0.3, headR * 0.16, headR * 0.42);
      ctx.fillRect(cx + headR * 0.83, headCY - headR * 0.3, headR * 0.16, headR * 0.42);
    } else if (ch.hair === 'curly') {
      ctx.fillStyle = hairColor;
      for (var cui = 0; cui < 9; cui++) {
        var cua = Math.PI * (0.95 + cui * 0.14);
        circle(ctx, cx + Math.cos(cua) * headR * 0.82,
          headCY - headR * 0.18 + Math.sin(cua) * headR * 0.82, headR * 0.34, hairColor);
      }
      circle(ctx, cx, headCY - headR * 0.78, headR * 0.42, hairColor);
    } else if (ch.hair === 'spiky') {
      ctx.fillStyle = hairColor;
      for (var spi = -3; spi <= 3; spi++) {
        poly(ctx, [[cx + spi * headR * 0.27 - headR * 0.16, headCY - headR * 0.62],
          [cx + spi * headR * 0.27 + headR * 0.16, headCY - headR * 0.62],
          [cx + spi * headR * 0.3, headCY - headR * (1.25 - Math.abs(spi) * 0.09)]], hairColor);
      }
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
      ctx.closePath(); ctx.fill();
    } else if (ch.hair === 'side-part' || ch.hair === 'ponytail' || ch.hair === 'braid') {
      if (ch.hair === 'ponytail') {
        ctx.strokeStyle = hairColor; ctx.lineWidth = headR * 0.42; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + headR * 0.72, headCY - headR * 0.72);
        ctx.quadraticCurveTo(cx + headR * 1.25, headCY + headR * 0.2, cx + headR * 1.05, headCY + headR * 1.15);
        ctx.stroke();
        circle(ctx, cx + headR * 0.74, headCY - headR * 0.74, headR * 0.2, '#f472b6');
      }
      if (ch.hair === 'braid') {
        for (var bri = 0; bri < 5; bri++) {
          circle(ctx, cx + headR * (1.02 - bri * 0.05), headCY + headR * (0.05 + bri * 0.34),
            headR * (0.26 - bri * 0.025), hairColor);
        }
        circle(ctx, cx + headR * 0.82, headCY + headR * 1.78, headR * 0.13, '#f472b6');
      }
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.16, headR * 1.0, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(cx + headR * 0.55, headCY - headR * 0.95, cx - headR * 0.15, headCY - headR * 0.6);
      ctx.quadraticCurveTo(cx - headR * 0.7, headCY - headR * 0.72, cx - headR, headCY - headR * 0.16);
      ctx.closePath();
      ctx.fillStyle = hairColor; ctx.fill();
      if (ch.hair === 'side-part') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = headR * 0.06;
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.42, headCY - headR * 1.02);
        ctx.quadraticCurveTo(cx - headR * 0.1, headCY - headR * 0.72, cx + headR * 0.3, headCY - headR * 0.66);
        ctx.stroke();
      }
    } else if (ch.hair === 'bun' || ch.outfit === 'sari') {
      circle(ctx, cx + headR * 0.72, headCY - headR * 0.78, headR * 0.34, hairColor);
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.16, headR * 1.0, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(cx, headCY - headR * 0.72, cx - headR, headCY - headR * 0.16);
      ctx.closePath();
      ctx.fillStyle = hairColor; ctx.fill();
    } else if (ch.hair === 'long') {
      ctx.fillStyle = hairColor;
      rr(ctx, cx - headR * 1.12, headCY - headR * 0.9, headR * 2.24, headR * 2.5, headR * 0.9); ctx.fill();
      circle(ctx, cx, headCY + headR * 0.06, headR * 0.92, skin);
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.2, headR * 0.98, Math.PI, 0);
      ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
    } else if (ch.hair !== 'bald') {
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.18, headR * 1.0, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(cx + headR * 0.4, headCY - headR * 0.78, cx, headCY - headR * 0.66);
      ctx.quadraticCurveTo(cx - headR * 0.55, headCY - headR * 0.8, cx - headR, headCY - headR * 0.18);
      ctx.closePath();
      ctx.fillStyle = hairColor; ctx.fill();
      if (ch.age === 'child' && ch.outfit === 'frock') {
        circle(ctx, cx - headR * 0.95, headCY - headR * 0.55, headR * 0.3, hairColor);
        circle(ctx, cx + headR * 0.95, headCY - headR * 0.55, headR * 0.3, hairColor);
        circle(ctx, cx - headR * 0.95, headCY - headR * 0.55, headR * 0.13, '#f472b6');
        circle(ctx, cx + headR * 0.95, headCY - headR * 0.55, headR * 0.13, '#f472b6');
      }
    }

    if (ch.outfit === 'farmer') {
      /* gamcha wrapped on the head */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = headR * 0.07;
      ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.3, headR * 0.8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      circle(ctx, cx + headR * 0.85, headCY - headR * 0.62, headR * 0.22, '#b91c1c');
    } else if (ch.cap && ch.outfit !== 'panjabi-topi' && ch.outfit !== 'hijab' && ch.outfit !== 'burqa') {
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.32, headR * 0.95, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = darkC; ctx.fill();
      ellipse(ctx, cx + dir * headR * 0.95, headCY - headR * 0.34, headR * 0.55, headR * 0.14, darkC);
      circle(ctx, cx, headCY - headR * 1.22, headR * 0.13, lightC);
    }

    if (ch.accessories && ch.accessories.topi && ch.outfit !== 'panjabi-topi'
        && ch.outfit !== 'hijab' && ch.outfit !== 'burqa') {
      /* টুপি accessory on any outfit */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.28, headR * 0.92, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc'; ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = headR * 0.06; ctx.stroke();
      ctx.fillStyle = ch.color2 || '#e2e8f0';
      ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.34, headR * 1.84, headR * 0.13);
    }

    if (ch.beard || ch.age === 'elder') {
      ctx.beginPath();
      ctx.arc(cx, headCY + headR * 0.34, headR * 0.78, Math.PI * 0.08, Math.PI * 0.92);
      ctx.quadraticCurveTo(cx, headCY + headR * 1.5, cx - headR * 0.74, headCY + headR * 0.42);
      ctx.closePath();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = ch.age === 'elder' ? '#e2e8f0' : '#2b2118';
      ctx.fill();
      ctx.globalAlpha = 1;
      /* mouth area reopened */
      ellipse(ctx, cx, headCY + headR * 0.5, headR * 0.3, headR * 0.2, skin);
    }

    drawFace(ctx, cx, headCY + headR * 0.06, headR * 0.92, ch, t);

    return { cx: cx, headTopY: headCY - headR * 1.25, headR: headR, bodyH: bodyH };
  }

  /* ---------- animals (Phase 27, original simple shapes) ---------- */
  function drawAnimal(ctx, W, H, groundY, ch, t) {
    var bodyH = H * 0.42 * ch.scale;
    var cx = ch.x * W;
    var feetY = groundY + H * 0.055;
    var dir = ch.flip ? -1 : 1;
    var main = ch.color, darkC = shade(main, 0.7), lightC = shade(main, 1.3);
    var bob = Math.sin(t * 3 + cx) * bodyH * 0.012;
    ellipse(ctx, cx, groundY + H * 0.062, bodyH * 0.2, bodyH * 0.03, 'rgba(0,0,0,0.22)');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function eye(x, y, r) {
      circle(ctx, x, y, r, '#26221f');
      circle(ctx, x + r * 0.35, y - r * 0.35, r * 0.32, '#ffffff');
    }
    var headTopY = feetY - bodyH * 0.55;
    if (ch.kind === 'cat' || ch.kind === 'dog') {
      var bw = bodyH * 0.42, bh = bodyH * 0.26;
      var by = feetY - bh - bodyH * 0.1 + bob;
      /* tail */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.05;
      ctx.beginPath();
      ctx.moveTo(cx - dir * bw * 0.48, by + bh * 0.3);
      ctx.quadraticCurveTo(cx - dir * bw * 0.75, by - bh * 0.3,
        cx - dir * bw * 0.62, by - bh * (ch.kind === 'cat' ? 0.95 : 0.55) + Math.sin(t * 5) * bodyH * 0.02);
      ctx.stroke();
      /* legs */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.055;
      [-0.34, -0.18, 0.2, 0.36].forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(cx + dir * bw * f, by + bh * 0.8);
        ctx.lineTo(cx + dir * bw * f, feetY); ctx.stroke();
      });
      ellipse(ctx, cx, by + bh / 2, bw / 2, bh / 2, main);
      ellipse(ctx, cx + dir * bw * 0.1, by + bh * 0.62, bw * 0.3, bh * 0.32, lightC);
      var hx = cx + dir * bw * 0.52, hy = by + bh * 0.12, hr = bodyH * 0.13;
      if (ch.kind === 'cat') {
        poly(ctx, [[hx - hr * 0.8, hy - hr * 0.55], [hx - hr * 0.55, hy - hr * 1.35], [hx - hr * 0.05, hy - hr * 0.8]], main);
        poly(ctx, [[hx + hr * 0.05, hy - hr * 0.8], [hx + hr * 0.55, hy - hr * 1.35], [hx + hr * 0.8, hy - hr * 0.55]], main);
        poly(ctx, [[hx - hr * 0.62, hy - hr * 0.72], [hx - hr * 0.52, hy - hr * 1.12], [hx - hr * 0.22, hy - hr * 0.78]], '#f9a8d4');
        poly(ctx, [[hx + hr * 0.22, hy - hr * 0.78], [hx + hr * 0.52, hy - hr * 1.12], [hx + hr * 0.62, hy - hr * 0.72]], '#f9a8d4');
      } else {
        ellipse(ctx, hx - hr * 0.85, hy + hr * 0.15, hr * 0.34, hr * 0.72, darkC);
        ellipse(ctx, hx + hr * 0.85, hy + hr * 0.15, hr * 0.34, hr * 0.72, darkC);
      }
      circle(ctx, hx, hy, hr, main);
      ellipse(ctx, hx + dir * hr * 0.35, hy + hr * 0.42, hr * 0.5, hr * 0.36, lightC);
      eye(hx - hr * 0.34, hy - hr * 0.18, hr * 0.13);
      eye(hx + hr * 0.34, hy - hr * 0.18, hr * 0.13);
      poly(ctx, [[hx + dir * hr * 0.55, hy + hr * 0.28], [hx + dir * hr * 0.85, hy + hr * 0.28],
        [hx + dir * hr * 0.7, hy + hr * 0.52]], ch.kind === 'cat' ? '#ec4899' : '#26221f');
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = hr * 0.07;
      ctx.beginPath(); ctx.arc(hx + dir * hr * 0.45, hy + hr * 0.5, hr * 0.28, Math.PI * 0.1, Math.PI * 0.8); ctx.stroke();
      if (ch.kind === 'cat') {
        ctx.strokeStyle = 'rgba(38,34,31,0.6)'; ctx.lineWidth = hr * 0.045;
        [-1, 1].forEach(function (sd) {
          for (var wi = 0; wi < 3; wi++) {
            ctx.beginPath();
            ctx.moveTo(hx + sd * hr * 0.45, hy + hr * (0.3 + wi * 0.14));
            ctx.lineTo(hx + sd * hr * 1.25, hy + hr * (0.18 + wi * 0.2));
            ctx.stroke();
          }
        });
      }
      headTopY = hy - hr * 1.5;
    } else if (ch.kind === 'bird') {
      var flap = Math.sin(t * 9) * bodyH * 0.05;
      var bby = feetY - bodyH * 0.3 + bob;
      poly(ctx, [[cx - dir * bodyH * 0.14, bby], [cx - dir * bodyH * 0.34, bby - bodyH * 0.1],
        [cx - dir * bodyH * 0.3, bby + bodyH * 0.06]], darkC);
      ellipse(ctx, cx, bby, bodyH * 0.17, bodyH * 0.13, main);
      ellipse(ctx, cx + dir * bodyH * 0.04, bby + bodyH * 0.05, bodyH * 0.11, bodyH * 0.08, lightC);
      ellipse(ctx, cx - dir * bodyH * 0.02, bby - bodyH * 0.03 + flap * 0.4, bodyH * 0.11, bodyH * 0.06, darkC);
      var bhx = cx + dir * bodyH * 0.16, bhy = bby - bodyH * 0.13;
      circle(ctx, bhx, bhy, bodyH * 0.085, main);
      poly(ctx, [[bhx + dir * bodyH * 0.06, bhy - bodyH * 0.02], [bhx + dir * bodyH * 0.17, bhy + bodyH * 0.015],
        [bhx + dir * bodyH * 0.06, bhy + bodyH * 0.045]], '#f59e0b');
      eye(bhx + dir * bodyH * 0.02, bhy - bodyH * 0.02, bodyH * 0.016);
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = bodyH * 0.018;
      [-0.04, 0.05].forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(cx + bodyH * f, bby + bodyH * 0.12);
        ctx.lineTo(cx + bodyH * f, feetY); ctx.stroke();
      });
      headTopY = bhy - bodyH * 0.12;
    } else if (ch.kind === 'cow' || ch.kind === 'goat') {
      var cbw = bodyH * (ch.kind === 'cow' ? 0.62 : 0.46), cbh = bodyH * (ch.kind === 'cow' ? 0.34 : 0.27);
      var cby = feetY - cbh - bodyH * 0.16 + bob;
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.045;
      ctx.beginPath();
      ctx.moveTo(cx - dir * cbw * 0.48, cby + cbh * 0.2);
      ctx.quadraticCurveTo(cx - dir * cbw * 0.58, cby + cbh * 0.8,
        cx - dir * cbw * 0.52 + Math.sin(t * 4) * bodyH * 0.03, feetY - bodyH * 0.08);
      ctx.stroke();
      circle(ctx, cx - dir * cbw * 0.52, feetY - bodyH * 0.07, bodyH * 0.035, darkC);
      ctx.strokeStyle = shade(main, 0.85); ctx.lineWidth = bodyH * 0.06;
      [-0.36, -0.2, 0.22, 0.38].forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(cx + dir * cbw * f, cby + cbh * 0.75);
        ctx.lineTo(cx + dir * cbw * f, feetY); ctx.stroke();
        ellipse(ctx, cx + dir * cbw * f, feetY, bodyH * 0.04, bodyH * 0.02, '#3a2a1c');
      });
      rr(ctx, cx - cbw / 2, cby, cbw, cbh, cbh * 0.42);
      ctx.fillStyle = main; ctx.fill();
      if (ch.kind === 'cow') {
        ellipse(ctx, cx - cbw * 0.18, cby + cbh * 0.4, cbw * 0.16, cbh * 0.3, darkC);
        ellipse(ctx, cx + cbw * 0.22, cby + cbh * 0.62, cbw * 0.13, cbh * 0.26, darkC);
        ellipse(ctx, cx + cbw * 0.05, cby + cbh * 0.95, cbw * 0.14, cbh * 0.16, '#f9a8d4');
      }
      var chx = cx + dir * cbw * 0.56, chy = cby + cbh * 0.18, chr = bodyH * (ch.kind === 'cow' ? 0.13 : 0.105);
      /* horns + ears */
      ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = bodyH * 0.03;
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(chx + sd * chr * 0.55, chy - chr * 0.75);
        ctx.quadraticCurveTo(chx + sd * chr * 1.15, chy - chr * 1.25, chx + sd * chr * 1.05, chy - chr * 0.55);
        ctx.stroke();
        ellipse(ctx, chx + sd * chr * 1.05, chy - chr * 0.25, chr * 0.42, chr * 0.2, darkC);
      });
      ellipse(ctx, chx, chy, chr * 0.92, chr * 1.05, main);
      ellipse(ctx, chx + dir * chr * 0.25, chy + chr * 0.62, chr * 0.62, chr * 0.45,
        ch.kind === 'cow' ? '#fbcfe8' : lightC);
      eye(chx - chr * 0.36, chy - chr * 0.25, chr * 0.13);
      eye(chx + chr * 0.36, chy - chr * 0.25, chr * 0.13);
      circle(ctx, chx + dir * chr * 0.05, chy + chr * 0.62, chr * 0.09, '#9d4a63');
      circle(ctx, chx + dir * chr * 0.48, chy + chr * 0.62, chr * 0.09, '#9d4a63');
      if (ch.kind === 'goat') {
        poly(ctx, [[chx - chr * 0.25, chy + chr * 0.95], [chx + chr * 0.35, chy + chr * 0.95],
          [chx + chr * 0.05, chy + chr * 1.55]], '#e7e5e4');
      }
      headTopY = chy - chr * 1.5;
    } else if (ch.kind === 'fish') {
      var fy2 = feetY - bodyH * 0.28 + Math.sin(t * 2.4) * bodyH * 0.03;
      var wag = Math.sin(t * 7) * bodyH * 0.04;
      poly(ctx, [[cx - dir * bodyH * 0.16, fy2], [cx - dir * bodyH * 0.34, fy2 - bodyH * 0.13 + wag],
        [cx - dir * bodyH * 0.34, fy2 + bodyH * 0.13 + wag]], darkC);
      ellipse(ctx, cx, fy2, bodyH * 0.2, bodyH * 0.125, main);
      ellipse(ctx, cx + dir * bodyH * 0.03, fy2 + bodyH * 0.05, bodyH * 0.13, bodyH * 0.07, lightC);
      poly(ctx, [[cx - bodyH * 0.05, fy2 - bodyH * 0.11], [cx + bodyH * 0.05, fy2 - bodyH * 0.11],
        [cx, fy2 - bodyH * 0.2]], darkC);
      eye(cx + dir * bodyH * 0.11, fy2 - bodyH * 0.03, bodyH * 0.022);
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath(); ctx.arc(cx + dir * bodyH * 0.15, fy2 + bodyH * 0.03, bodyH * 0.035, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      ctx.strokeStyle = 'rgba(56,189,248,0.8)'; ctx.lineWidth = bodyH * 0.012;
      for (var bi2 = 0; bi2 < 3; bi2++) {
        ctx.beginPath();
        ctx.arc(cx + dir * bodyH * (0.22 + bi2 * 0.07), fy2 - bodyH * (0.1 + bi2 * 0.09),
          bodyH * (0.02 + bi2 * 0.012), 0, Math.PI * 2);
        ctx.stroke();
      }
      headTopY = fy2 - bodyH * 0.24;
    }
    return { cx: cx, headTopY: headTopY, headR: bodyH * 0.13, bodyH: bodyH };
  }

  /* ---------- speech bubble / subtitle / watermark ---------- */
  function wrapText(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }

  function drawBubble(ctx, W, H, anchor, text) {
    var u = Math.min(W, H) / 720;
    var fontSize = Math.max(20, 30 * u * (W < H ? 1.15 : 1));
    ctx.font = '600 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var maxW = W * 0.62;
    var lines = wrapText(ctx, text, maxW - 36 * u);
    var textW = 0;
    lines.forEach(function (l) { textW = Math.max(textW, ctx.measureText(l).width); });
    var bw = textW + 40 * u, bh = lines.length * fontSize * 1.32 + 30 * u;
    var bx = clamp(anchor.cx - bw / 2, 12 * u, W - bw - 12 * u);
    var by = Math.max(14 * u, anchor.headTopY - bh - 26 * u);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 14 * u; ctx.shadowOffsetY = 5 * u;
    rr(ctx, bx, by, bw, bh, 20 * u);
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill();
    ctx.restore();
    /* tail */
    var tailX = clamp(anchor.cx, bx + 26 * u, bx + bw - 26 * u);
    poly(ctx, [[tailX - 13 * u, by + bh - 3 * u], [tailX + 13 * u, by + bh - 3 * u],
      [anchor.cx, anchor.headTopY - 4 * u]], 'rgba(255,255,255,0.97)');
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      ctx.fillText(l, bx + bw / 2, by + 16 * u + fontSize * 0.66 + i * fontSize * 1.32);
    });
  }

  function drawSubtitle(ctx, W, H, text, style) {
    style = style || {};
    var u = Math.min(W, H) / 720;
    var fontSize = Math.max(16, 32 * u * (W < H ? 1.1 : 1) * (style.size || 1));
    ctx.font = '700 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var lines = wrapText(ctx, text, W * 0.88);
    var bh = lines.length * fontSize * 1.35 + 26 * u;
    /* Phase 34: caption position (bottom/top/center) + background presets.
       style.bg === false or bgStyle 'none' = no box (legacy behaviour). */
    var by = style.position === 'top' ? H * 0.035
      : style.position === 'center' ? (H - bh) / 2
      : H - bh - H * 0.035;
    var bgStyle = style.bg === false ? 'none' : (style.bgStyle || 'dark');
    if (bgStyle !== 'none') {
      rr(ctx, W * 0.04, by, W * 0.92, bh, 16 * u);
      ctx.fillStyle = bgStyle === 'light' ? 'rgba(255,255,255,0.90)'
        : bgStyle === 'brand' ? 'rgba(13,148,136,0.88)'
        : 'rgba(2,6,23,0.72)';
      ctx.fill();
    }
    ctx.fillStyle = style.color || '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = bgStyle === 'none' ? 8 * u : 0;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      ctx.fillText(l, W / 2, by + 14 * u + fontSize * 0.68 + i * fontSize * 1.35);
    });
    ctx.shadowBlur = 0;
  }

  function drawWatermark(ctx, W, H, text) {
    if (!text) return;
    var u = Math.min(W, H) / 720;
    ctx.font = '700 ' + Math.max(16, 26 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6 * u;
    ctx.fillText(text, W - 18 * u, H - 14 * u);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  /* ---------- one scene + full frame ---------- */
  function drawScene(ctx, W, H, scene, localT, opts) {
    var p = clamp(localT / scene.duration, 0, 1);
    ctx.save();
    /* camera move */
    var scale = 1, tx = 0;
    if (scene.camera === 'zoom-in') scale = 1 + p * 0.09;
    else if (scene.camera === 'zoom-out') scale = 1.09 - p * 0.09;
    else if (scene.camera === 'pan-left') { scale = 1.07; tx = (0.5 - p) * W * 0.05; }
    else if (scene.camera === 'pan-right') { scale = 1.07; tx = (p - 0.5) * W * 0.05; }
    ctx.translate(W / 2 + tx, H / 2);
    ctx.scale(scale, scale);
    ctx.translate(-W / 2, -H / 2);

    var groundY = drawSet(ctx, W, H, scene);
    /* Phase 35: who is speaking right now (dialogue lines share scene
       time in order) — that character's mouth animates; a 'talk' action
       character always animates. Timing is approximate by design. */
    var speaker = '';
    if (scene.dialogue.length) {
      var perLine = scene.duration / scene.dialogue.length;
      var lineIdx = Math.min(scene.dialogue.length - 1, Math.floor(localT / perLine));
      speaker = scene.dialogue[lineIdx].speaker || '';
    }
    var anchors = {};
    scene.characters.forEach(function (ch, ci) {
      ch._progress = p;
      ch._mouth = (ch.action === 'talk' || (speaker && ch.name === speaker))
        ? mouthAt(localT, ci + 1) : null;
      anchors[ch.name] = (ch.kind && ch.kind !== 'human')
        ? drawAnimal(ctx, W, H, groundY, ch, localT + scene.index * 3.7)
        : drawCharacter(ctx, W, H, groundY, ch, localT + scene.index * 3.7);
    });
    ctx.restore();

    /* dialogue bubbles: lines share the scene time in order */
    if (scene.dialogue.length) {
      var per = scene.duration / scene.dialogue.length;
      var idx = Math.min(scene.dialogue.length - 1, Math.floor(localT / per));
      var line = scene.dialogue[idx];
      var anchor = anchors[line.speaker] || anchors[Object.keys(anchors)[0]]
        || { cx: W / 2, headTopY: H * 0.42 };
      /* anchors were drawn under camera transform; approximate is fine
         because the move is slow/small — recompute x under same transform */
      var ax = (anchor.cx - W / 2) * scale + W / 2 + tx;
      var ay = (anchor.headTopY - H / 2) * scale + H / 2;
      drawBubble(ctx, W, H, { cx: ax, headTopY: ay }, line.text);
    }
    var capStyle = { color: scene.captionColor, size: scene.captionSize, bg: scene.captionBg,
      position: scene.captionPosition, bgStyle: scene.captionBgStyle };
    /* opts.caption === false lets the caller draw its own caption overlay
       (Magic Studio's global caption style) without double-drawing. */
    if (opts && opts.caption === false) {
      /* caller draws caption */
    } else if (scene.captionText) {
      drawSubtitle(ctx, W, H, scene.captionText, capStyle);
    } else if ((scene.subtitle || (opts && opts.subtitles)) && scene.narration) {
      drawSubtitle(ctx, W, H, scene.narration, capStyle);
    }
  }

  function drawFrame(ctx, W, H, scenes, timeSec, opts) {
    opts = opts || {};
    if (!scenes.length) {
      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 ' + Math.round(Math.min(W, H) / 24) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('আগে শট লিস্ট বানান', W / 2, H / 2);
      return;
    }
    var total = totalDuration(scenes);
    var t = clamp(timeSec, 0, Math.max(0, total - 0.001));
    var acc = 0, idx = 0;
    while (idx < scenes.length - 1 && t >= acc + scenes[idx].duration) {
      acc += scenes[idx].duration; idx++;
    }
    var scene = scenes[idx];
    var localT = t - acc;
    drawScene(ctx, W, H, scene, localT, opts);
    /* cross-dissolve into the next scene over the last 0.45 s */
    var fade = 0.45;
    if (idx < scenes.length - 1 && localT > scene.duration - fade) {
      var a = (localT - (scene.duration - fade)) / fade;
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      drawScene(ctx, W, H, scenes[idx + 1], 0, opts);
      ctx.restore();
    }
    if (opts.look) applyLook(ctx, W, H, opts.look);
    drawWatermark(ctx, W, H, opts.watermark || '');
  }

  /* Phase 27: draw one character (human or animal) standing at groundY —
     used for library previews and the thumbnail maker. chRaw is a raw
     character object; it is normalized here. */
  function drawCharacterAt(ctx, W, H, groundY, chRaw, t, opts) {
    var ch = normalizeCharacter(chRaw, 0, 1);
    if (chRaw && typeof chRaw.x === 'number') ch.x = clamp(chRaw.x, 0.02, 0.98);
    if (chRaw && typeof chRaw.scale === 'number') ch.scale = clamp(chRaw.scale, 0.2, 2.2);
    /* Phase 35: scene progress (walk/run crossing) + speaking mouth */
    if (opts && typeof opts.progress === 'number') ch._progress = clamp(opts.progress, 0, 1);
    else if (chRaw && typeof chRaw._progress === 'number') ch._progress = chRaw._progress;
    if (opts && opts.speaking) ch._mouth = mouthAt(t || 0, 1);
    else if (chRaw && chRaw._mouth) ch._mouth = chRaw._mouth;
    return (ch.kind !== 'human')
      ? drawAnimal(ctx, W, H, groundY, ch, t || 0)
      : drawCharacter(ctx, W, H, groundY, ch, t || 0);
  }
  function drawCharacterStandalone(canvas, chRaw, opts) {
    opts = opts || {};
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, W, H); }
    var ch = Object.assign({}, chRaw, { x: 0.5 });
    /* standalone previews fill the canvas: body height is H*0.42*scale */
    ch.scale = (typeof ch.scale === 'number' ? ch.scale : 1) * 1.85;
    drawCharacterAt(ctx, W, H, H * 0.86, ch, opts.t || 0.6);
  }

  function drawThumbnail(canvas, scene, title, watermark) {
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d');
    drawScene(ctx, W, H, scene, Math.min(1.2, scene.duration / 2), { subtitles: false });
    /* title band */
    var u = Math.min(W, H) / 720;
    var grad = ctx.createLinearGradient(0, H * 0.66, 0, H);
    grad.addColorStop(0, 'rgba(2,6,23,0)');
    grad.addColorStop(1, 'rgba(2,6,23,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    var fontSize = Math.max(30, 64 * u);
    ctx.font = '800 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var lines = wrapText(ctx, title || 'কার্টুন গল্প', W * 0.9).slice(0, 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      var y = H - (lines.length - i) * fontSize * 1.25 - H * 0.035;
      ctx.lineWidth = fontSize * 0.14;
      ctx.strokeStyle = 'rgba(2,6,23,0.9)';
      ctx.strokeText(l, W / 2, y);
      ctx.fillStyle = '#fde047';
      ctx.fillText(l, W / 2, y);
    });
    drawWatermark(ctx, W, H, watermark || '');
  }

  global.MunajatCartoon = {
    SETS: SETS, OUTFITS: OUTFITS, EXPRESSIONS: EXPRESSIONS, POSES: POSES,
    ACTIONS: ACTIONS, HAIRSTYLES: HAIRSTYLES, mouthAt: mouthAt,
    SKIN_TONES: SKIN_TONES, PALETTE: PALETTE, LOOKS: LOOKS,
    normalizeScene: normalizeScene,
    normalizeCharacter: normalizeCharacter,
    totalDuration: totalDuration,
    drawFrame: drawFrame,
    drawScene: drawScene,
    drawThumbnail: drawThumbnail,
    drawCharacterAt: drawCharacterAt,
    drawCharacterStandalone: drawCharacterStandalone,
    drawSubtitle: drawSubtitle,
    applyLook: applyLook
  };
})(window);
