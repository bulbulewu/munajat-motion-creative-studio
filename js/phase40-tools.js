/* Munajat Phase 40 (worker B) — character art upgrade UI (100% original):
   1) full character builder panel (face/eye/nose/mouth/brow, hair 24 +
      colours, beard 12, headwear 20 + colour, outfit 3-zone colours +
      pattern, glasses, accessories multi-select, build/height/skin 10/
      proportion/age stage) with live preview via the host + 🎲 randomize
      (sensible, modest-by-default combos);
   2) visual-style picker cards with live mini scene previews (cached
      thumbnails) for the 12 engine VISUAL_STYLES + legacy look.
   Shared by Cartoon Studio 2 + Magic Studio (+ style picker in MotionZ).
   Every field is optional/backward compatible: old saved characters and
   projects load unchanged. Accessories are stored BOTH as the legacy
   object (old code paths) and accessoriesList[] (Phase 40 contract).
   Honest scope: 2D parametric cartoon, not photoreal — realistic images
   stay on the Flow/Artistly/Gemini route in the host apps. */
(function () {
  'use strict';
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function engine() { return window.MunajatCartoon || null; }
  function hexOk(v) { return /^#[0-9a-fA-F]{6}$/.test(v || ''); }
  function ids(list) { return (list || []).map(function (o) { return o.id; }); }
  function oneOf(list, v, fb) { return ids(list).indexOf(v) >= 0 ? v : fb; }

  /* Fallback catalogues (engine is the source of truth when loaded). */
  var FB = {
    FACE_SHAPES: [{ id: 'round', label: 'গোল মুখ' }],
    EYE_STYLES: [{ id: 'round', label: 'গোল চোখ' }],
    NOSE_STYLES: [{ id: 'small', label: 'ছোট নাক' }],
    MOUTH_STYLES: [{ id: 'smile', label: 'হাসিমুখ' }],
    BROW_STYLES: [{ id: 'natural', label: 'স্বাভাবিক ভ্রু' }],
    BEARD_STYLES: [{ id: 'none', label: 'দাড়ি নেই' }, { id: 'full', label: 'ভরাট দাড়ি' }],
    HEADWEAR_STYLES: [{ id: 'none', label: 'কিছু না' }],
    HAIR_STYLE_OPTIONS: [{ id: 'short', label: 'ছোট চুল' }],
    HAIR_COLORS: [{ id: 'black', label: 'কালো', hex: '#2b2118' }],
    SKIN_TONE_OPTIONS: [{ id: 'medium', label: 'মাঝারি', hex: '#d99e63' }],
    PATTERNS: [{ id: 'plain', label: 'সাদামাটা' }],
    GLASSES_STYLES: [{ id: 'none', label: 'চশমা নেই' }, { id: 'round', label: 'গোল চশমা' }],
    ACCESSORY_OPTIONS: [],
    BUILDS: [{ id: 'medium', label: 'মাঝারি' }],
    HEIGHTS: [{ id: 'medium', label: 'মাঝারি', scale: 1 }],
    PROPORTIONS: [{ id: 'balanced', label: 'স্বাভাবিক অনুপাত' }],
    VISUAL_STYLES: []
  };
  function cat(name) {
    var e = engine();
    return (e && e[name] && e[name].length) ? e[name] : FB[name];
  }

  var AGE_STAGE_LABELS = ['০ — কোলে শিশু', '১ — ছোট শিশু', '২ — স্কুলের বাচ্চা',
    '৩ — কিশোর', '৪ — প্রাপ্তবয়স্ক', '৫ — মধ্যবয়সী', '৬ — বয়স্ক', '৭ — অতি বয়স্ক'];
  var ZONE_LABELS = { top: 'উপরের অংশ', bottom: 'নিচের অংশ', accent: 'কিনারা/অ্যাকসেন্ট' };
  var COLOR_SWATCHES = ['#0d9488', '#7c3aed', '#d97706', '#2563eb', '#db2777',
    '#059669', '#b45309', '#4f46e5', '#dc2626', '#f59e0b', '#0ea5e9', '#16a34a',
    '#f8fafc', '#334155', '#111827', '#fef3c7'];

  /* ---------- accessories: legacy object <-> Phase 40 list ---------- */
  function accListFrom(c) {
    c = c || {};
    var valid = ids(cat('ACCESSORY_OPTIONS'));
    var out = [];
    function push(id) { if (valid.indexOf(id) >= 0 && out.indexOf(id) < 0) out.push(id); }
    if (Array.isArray(c.accessoriesList)) c.accessoriesList.forEach(push);
    if (Array.isArray(c.accessories)) c.accessories.forEach(push);
    else if (c.accessories && typeof c.accessories === 'object') {
      var a = c.accessories;
      if (a.watch) push('watch');
      if (a.tasbih) push('tasbih');
      if (a.bag) push('bag');
      if (a.bagType) push('bag-' + a.bagType);
      if (a.bangles) push('bangles');
      if (a.necklace) push('jewelry-necklace');
      if (a.earrings) push('jewelry-earrings');
      if (a.bracelet) push('bracelet');
      if (a.scarf) push('scarf');
      if (a.flowerClip) push('flower-clip');
    }
    return out;
  }
  /* Write both forms. The legacy object can hold one bagType; the full
     list (incl. several bag types) survives in accessoriesList. */
  function accWrite(c, list) {
    var valid = ids(cat('ACCESSORY_OPTIONS'));
    var clean = [];
    (list || []).forEach(function (id) {
      if (valid.indexOf(id) >= 0 && clean.indexOf(id) < 0) clean.push(id);
    });
    var prev = (c.accessories && typeof c.accessories === 'object'
      && !Array.isArray(c.accessories)) ? c.accessories : {};
    var bagType = null;
    clean.forEach(function (id) {
      if (id.indexOf('bag-') === 0 && !bagType) bagType = id.slice(4);
    });
    c.accessoriesList = clean;
    c.accessories = {
      topi: !!prev.topi, tasbih: clean.indexOf('tasbih') >= 0,
      glasses: c.glassesStyle ? c.glassesStyle !== 'none' : !!c.glasses,
      watch: clean.indexOf('watch') >= 0, bag: clean.indexOf('bag') >= 0,
      bagType: bagType, bangles: clean.indexOf('bangles') >= 0,
      necklace: clean.indexOf('jewelry-necklace') >= 0,
      earrings: clean.indexOf('jewelry-earrings') >= 0,
      bracelet: clean.indexOf('bracelet') >= 0,
      scarf: clean.indexOf('scarf') >= 0,
      flowerClip: clean.indexOf('flower-clip') >= 0
    };
    return clean;
  }

  /* ---------- normalized Phase 40 character fields ----------
     Hosts apply this AFTER Phase 35/37 extras (those validate against
     smaller legacy lists and would drop the new values). Old characters
     gain defaults that render exactly as before: beardStyle '' keeps the
     legacy beard/elder rule, headwear 'none' + legacy cap/topi flags are
     left untouched (no double-draw), glassesStyle derives from glasses. */
  function charExtras(c) {
    c = c || {};
    var skins = cat('SKIN_TONE_OPTIONS');
    var skinKey = oneOf(skins, c.skinKey, null)
      || oneOf(skins, c.skin, null) || 'medium';
    var skinHex = hexOk(c.skin) ? c.skin
      : (skins.filter(function (s) { return s.id === skinKey; })[0] || {}).hex || '#d99e63';
    var hair = oneOf(cat('HAIR_STYLE_OPTIONS'), c.hairStyle || c.hair, 'short');
    var hairColor = hexOk(c.hairColor) ? c.hairColor
      : (cat('HAIR_COLORS').filter(function (h) { return h.id === c.hairColor; })[0] || {}).hex || '';
    var glassesStyle = oneOf(cat('GLASSES_STYLES'), c.glassesStyle, null)
      || (c.glasses || (c.accessories && !Array.isArray(c.accessories)
        && c.accessories.glasses) ? 'round' : 'none');
    var beardStyle = oneOf(cat('BEARD_STYLES'), c.beardStyle, '');
    var headwear = oneOf(cat('HEADWEAR_STYLES'),
      c.headwear === 'topi' ? 'tupi' : c.headwear, 'none');
    var oc = (c.outfitColors && typeof c.outfitColors === 'object') ? c.outfitColors : {};
    var height = oneOf(cat('HEIGHTS'), c.height, null)
      || (typeof c.height === 'number' ? 'medium' : 'medium');
    var heightScale = c.heightScale != null && isFinite(parseFloat(c.heightScale))
      ? Math.max(0.7, Math.min(1.3, parseFloat(c.heightScale)))
      : (typeof c.height === 'number'
        ? Math.max(0.7, Math.min(1.3, c.height))
        : (cat('HEIGHTS').filter(function (h) { return h.id === height; })[0] || {}).scale || 1);
    var tmp = { accessories: c.accessories, accessoriesList: c.accessoriesList,
      glassesStyle: glassesStyle, glasses: glassesStyle !== 'none' };
    var list = accListFrom(c);
    accWrite(tmp, list);
    return {
      faceShape: oneOf(cat('FACE_SHAPES'), c.faceShape, 'round'),
      eyeStyle: oneOf(cat('EYE_STYLES'), c.eyeStyle, 'round'),
      noseStyle: oneOf(cat('NOSE_STYLES'), c.noseStyle, 'small'),
      mouthStyle: oneOf(cat('MOUTH_STYLES'), c.mouthStyle, 'smile'),
      browStyle: oneOf(cat('BROW_STYLES'), c.browStyle, 'natural'),
      hair: hair, hairStyle: hair, hairColor: hairColor,
      beardStyle: beardStyle,
      beard: beardStyle ? beardStyle !== 'none' : !!c.beard,
      headwear: headwear,
      headwearColor: hexOk(c.headwearColor) ? c.headwearColor : '',
      outfitColors: {
        top: hexOk(oc.top) ? oc.top : '',
        bottom: hexOk(oc.bottom) ? oc.bottom : '',
        accent: hexOk(oc.accent) ? oc.accent : ''
      },
      pattern: oneOf(cat('PATTERNS'), c.pattern, 'plain'),
      glassesStyle: glassesStyle, glasses: glassesStyle !== 'none',
      accessories: tmp.accessories, accessoriesList: tmp.accessoriesList,
      build: oneOf(cat('BUILDS'), c.build, 'medium'),
      height: height, heightScale: heightScale,
      skinKey: skinKey, skin: skinHex,
      proportion: oneOf(cat('PROPORTIONS'), c.proportion, 'balanced')
    };
  }
  /* Mutate a character in place to the normalized Phase 40 shape. */
  function normalizeChar(c) {
    if (!c || typeof c !== 'object') return c;
    var ex = charExtras(c);
    Object.keys(ex).forEach(function (k) { c[k] = ex[k]; });
    return c;
  }
  /* Host legacy checkbox (দাড়ি/চশমা/ক্যাপ) explicitly toggled by the user:
     keep the Phase 40 style fields in sync so the preview obeys. */
  function legacyChanged(c, field, checked) {
    if (!c) return;
    normalizeChar(c);
    if (field === 'beard') {
      c.beard = !!checked;
      c.beardStyle = checked
        ? (c.beardStyle && c.beardStyle !== 'none' ? c.beardStyle : 'full')
        : 'none';
    } else if (field === 'glasses') {
      c.glasses = !!checked;
      c.glassesStyle = checked
        ? (c.glassesStyle && c.glassesStyle !== 'none' ? c.glassesStyle : 'round')
        : 'none';
      if (c.accessories) c.accessories.glasses = !!checked;
    } else if (field === 'cap') {
      c.cap = !!checked;
      if (checked && (c.headwear === 'cap' || c.headwear === 'cap-back')) {
        /* headwear cap already draws; legacy flag would double-draw */
        c.cap = false;
      }
    }
  }

  /* ---------- 🎲 randomize: sensible, modest-by-default combos ---------- */
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function chance(p) { return Math.random() < p; }
  var PALETTES = [
    ['#0d9488', '#134e4a', '#facc15'], ['#2563eb', '#1e3a5f', '#f8fafc'],
    ['#db2777', '#831843', '#fde68a'], ['#7c3aed', '#4c1d95', '#facc15'],
    ['#d97706', '#92400e', '#fef3c7'], ['#059669', '#064e3b', '#fde68a'],
    ['#dc2626', '#7f1d1d', '#fef3c7'], ['#0ea5e9', '#075985', '#f8fafc'],
    ['#f8fafc', '#334155', '#0d9488'], ['#fef3c7', '#b45309', '#dc2626'],
    ['#16a34a', '#14532d', '#facc15'], ['#334155', '#0f172a', '#38bdf8']
  ];
  function randomize(c) {
    if (!c) return c;
    normalizeChar(c);
    var stage = c.ageStage != null ? c.ageStage
      : (c.age === 'child' ? 1 : c.age === 'elder' ? 6 : 4);
    var child = stage <= 2, elder = stage >= 6;
    c.faceShape = pick(ids(cat('FACE_SHAPES')));
    c.eyeStyle = pick(['round', 'round', 'big', 'almond', 'wide', 'starry', 'half']);
    c.noseStyle = pick(ids(cat('NOSE_STYLES')));
    c.mouthStyle = pick(['smile', 'smile', 'wide', 'small', 'grin', 'lips']);
    c.browStyle = pick(ids(cat('BROW_STYLES')));
    c.skinKey = pick(ids(cat('SKIN_TONE_OPTIONS')));
    c.skin = (cat('SKIN_TONE_OPTIONS').filter(function (s) {
      return s.id === c.skinKey;
    })[0] || {}).hex || c.skin;
    c.build = child ? pick(['thin', 'slim', 'medium', 'chubby'])
      : pick(ids(cat('BUILDS')));
    c.height = child ? pick(['short', 'medium'])
      : pick(['short', 'medium', 'medium', 'tall', 'very-tall']);
    c.heightScale = (cat('HEIGHTS').filter(function (h) {
      return h.id === c.height;
    })[0] || {}).scale || 1;
    c.proportion = child ? pick(['balanced', 'chibi', 'big-head'])
      : pick(['balanced', 'balanced', 'realistic', 'slim-tall', 'big-head']);
    c.pattern = pick(['plain', 'plain', 'plain', 'stripe', 'check', 'dots', 'border']);
    var pal = pick(PALETTES);
    c.color = pal[0];
    c.outfitColors = { top: pal[0], bottom: pal[1], accent: pal[2] };
    c.color2 = pal[2];
    c.glassesStyle = chance(0.22)
      ? pick(['round', 'square', 'half', 'sunglasses']) : 'none';
    c.glasses = c.glassesStyle !== 'none';
    c.hairColor = elder && chance(0.7) ? pick(['#9ca3af', '#e5e7eb'])
      : pick(['#2b2118', '#2b2118', '#4a2c17', '#7a4a21', '#9a3412']);
    if (c.kind && c.kind !== 'human') { /* animals/ghosts: colour + build only */
      accWrite(c, []);
      return c;
    }
    var female = chance(0.5);
    var acc = [];
    c.cap = false;
    if (child) {
      if (female) {
        c.outfit = pick(['frock', 'hijab', 'school-uniform', 'salwar-kameez']);
        c.hair = c.hairStyle = pick(['long', 'braid', 'pigtails', 'twin-buns', 'ponytail', 'bob']);
        c.headwear = c.outfit === 'hijab'
          ? pick(['hijab', 'hijab-pin', 'none']) : pick(['none', 'none', 'flower']);
        if (chance(0.4)) acc.push('flower-clip');
        if (chance(0.3)) acc.push('bangles');
      } else {
        c.outfit = pick(['tshirt-pants', 'panjabi-topi', 'school-uniform', 'hoodie-pants']);
        c.hair = c.hairStyle = pick(['short', 'side-part', 'curly', 'spiky', 'fringe', 'buzz']);
        c.headwear = c.outfit === 'panjabi-topi'
          ? pick(['tupi', 'topi-embroidered', 'none']) : pick(['none', 'none', 'cap']);
      }
      c.beardStyle = 'none'; c.beard = false;
      if (c.outfit === 'school-uniform' && chance(0.7)) acc.push('bag-school');
      if (chance(0.25)) acc.push('watch');
    } else if (female) {
      c.outfit = pick(['hijab', 'hijab', 'abaya', 'salwar-kameez', 'sari',
        'kurti', 'burqa', 'burqa-niqab']);
      c.hair = c.hairStyle = elder ? pick(['grey', 'bun'])
        : pick(['long', 'bun', 'braid', 'wavy', 'side-braid', 'bob']);
      c.headwear = (c.outfit === 'hijab' || c.outfit === 'abaya')
        ? pick(['hijab', 'hijab-drape', 'hijab-pin', 'none'])
        : (c.outfit === 'burqa' || c.outfit === 'burqa-niqab')
          ? 'none' : pick(['none', 'none', 'scarf', 'flower']);
      c.beardStyle = 'none'; c.beard = false;
      if (chance(0.45)) acc.push('bangles');
      if (chance(0.3)) acc.push('bag-hand');
      if (chance(0.2)) acc.push('jewelry-earrings');
      if (chance(0.15)) acc.push('jewelry-necklace');
    } else {
      c.outfit = pick(['panjabi-topi', 'panjabi-topi', 'panjabi', 'shirt-pants',
        'blazer-pants', 'hoodie-pants', 'sweater-pants', 'shopkeeper', 'chef', 'raincoat']);
      c.hair = c.hairStyle = elder ? pick(['grey', 'bald', 'short'])
        : pick(['short', 'side-part', 'curly', 'wavy', 'buzz', 'undercut', 'fringe', 'curtain']);
      c.headwear = (c.outfit === 'panjabi-topi' || c.outfit === 'panjabi')
        ? pick(['tupi', 'topi-embroidered', 'topi-knit', 'topi-flat', 'none', 'pagri-simple'])
        : pick(['none', 'none', 'cap', 'cap-back', 'hat']);
      c.beardStyle = chance(elder ? 0.75 : 0.45)
        ? pick(['short', 'full', 'long', 'goatee', 'stubble', 'rounded', 'mustache'])
        : 'none';
      c.beard = c.beardStyle !== 'none';
      if (chance(0.35)) acc.push('watch');
      if (chance(0.2)) acc.push('tasbih');
      if (c.outfit === 'blazer-pants' && chance(0.5)) acc.push('bag-office');
    }
    c.headwearColor = c.headwear === 'none' ? '' : pick([pal[0], pal[1], '#f8fafc', '#334155']);
    if (c.accessories) c.accessories.topi = false;
    accWrite(c, acc);
    if (c.accessories) c.accessories.topi = false;
    return c;
  }

  /* ---------- styles ---------- */
  var styleDone = false;
  function injectStyles() {
    if (styleDone || typeof document === 'undefined') return;
    styleDone = true;
    var css = [
      '.p40{font-size:14px;line-height:1.55;margin-top:12px}',
      '.p40 h3{margin:12px 0 4px;font-size:15.5px}',
      '.p40 .p40-muted{opacity:.8;font-size:13px;margin:4px 0}',
      '.p40 .p40-row{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:6px 0}',
      '.p40 .p40-row>div{flex:1 1 150px;min-width:130px}',
      '.p40 label{display:block;font-weight:600;margin:6px 0 3px;font-size:13.5px}',
      '.p40 select{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid var(--mt-input-border,rgba(128,140,160,.55));background:var(--mt-input,transparent);color:inherit;font:inherit;font-size:14px}',
      '.p40 .p40-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;background:linear-gradient(135deg,#7c3aed,#0d9488);color:#fff}',
      '.p40 .p40-check{display:inline-flex;gap:7px;align-items:center;font-weight:600;cursor:pointer;margin:5px 14px 5px 0}',
      '.p40 .p40-swatches{display:flex;gap:7px;flex-wrap:wrap;margin:4px 0;align-items:center}',
      '.p40 .p40-swatch{width:34px;height:34px;border-radius:50%;border:2px solid rgba(128,140,160,.6);cursor:pointer;padding:0}',
      '.p40 .p40-swatch.on{border-color:#0d9488;box-shadow:0 0 0 3px rgba(13,148,136,.4)}',
      '.p40 .p40-zone{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
      '.p40 .p40-zone input[type=color]{width:52px;height:38px;border:1px solid rgba(128,140,160,.6);border-radius:9px;background:transparent;padding:2px;cursor:pointer}',
      '.p40 .p40-auto{border:1px solid rgba(128,140,160,.6);background:transparent;color:inherit;border-radius:99px;padding:5px 11px;font:inherit;font-size:13px;cursor:pointer}',
      '.p40 .p40-auto.on{border-color:#0d9488;font-weight:700}',
      '.p40-styles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:8px 0}',
      '.p40-stylecard{border:2px solid var(--mt-border,rgba(128,140,160,.5));background:var(--mt-card-soft,transparent);color:inherit;border-radius:12px;padding:6px;cursor:pointer;font:inherit;text-align:center}',
      '.p40-stylecard canvas{width:100%;height:auto;display:block;border-radius:8px}',
      '.p40-stylecard .nm{display:block;font-weight:700;font-size:13.5px;margin-top:5px}',
      '.p40-stylecard.on{border-color:#0d9488;box-shadow:0 0 0 3px rgba(13,148,136,.35)}',
      '@media (max-width:640px){.p40-styles{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}}'
    ].join('\n');
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ---------- builder panel ----------
     opts: { getChar()->custChar (mutated in place), onChange() }.
     Returns { refresh() } — call after the host swaps the character. */
  function mountBuilder(el, opts) {
    if (!el) return null;
    injectStyles();
    opts = opts || {};
    el.classList.add('p40');
    function ch() {
      var c = opts.getChar && opts.getChar();
      if (!c) return null;
      return normalizeChar(c);
    }
    function sel(field, label, list, current, extra) {
      return '<div><label>' + esc(label) + '</label><select data-p40="' + field + '">'
        + (extra || '')
        + list.map(function (o) {
          return '<option value="' + esc(o.id) + '"'
            + (o.id === current ? ' selected' : '') + '>' + esc(o.label) + '</option>';
        }).join('') + '</select></div>';
    }
    function swatches(list, current, attr) {
      return list.map(function (item) {
        var hex = typeof item === 'string' ? item : item.hex;
        var val = typeof item === 'string' ? item : item.hex;
        var title = typeof item === 'string' ? item : item.label;
        return '<button type="button" class="p40-swatch'
          + (val === current ? ' on' : '') + '" data-p40b="' + attr
          + '" data-val="' + esc(val) + '" title="' + esc(title)
          + '" aria-label="' + esc(title) + '" style="background:' + hex + '"></button>';
      }).join('');
    }
    function zoneRow(c, zone) {
      var val = c.outfitColors[zone];
      return '<div><label>পোশাকের রঙ — ' + ZONE_LABELS[zone] + '</label>'
        + '<div class="p40-zone"><input type="color" data-p40zone="' + zone
        + '" value="' + (val || '#0d9488') + '" aria-label="' + ZONE_LABELS[zone] + ' রঙ">'
        + '<button type="button" class="p40-auto' + (!val ? ' on' : '')
        + '" data-p40zone-auto="' + zone + '">স্বয়ংক্রিয়</button></div></div>';
    }
    function render() {
      var c = ch();
      if (!c) { el.innerHTML = ''; return; }
      var stage = c.ageStage != null ? c.ageStage
        : (c.age === 'child' ? 1 : c.age === 'elder' ? 6 : 4);
      el.innerHTML =
        '<h3>🧑‍🎨 চরিত্র বিল্ডার — মুখ, চুল, পোশাক (Phase 40)</h3>'
        + '<div class="p40-row" style="align-items:center">'
        + '<button type="button" class="p40-btn" data-p40="random">🎲 এলোমেলো সাজান</button>'
        + '<span class="p40-muted">শালীন, মানানসই কম্বিনেশন নিজে থেকে বসবে — নাম ও বয়সের ধাপ থাকবে।</span></div>'
        + '<div class="p40-row">'
        + sel('faceShape', 'মুখের আকৃতি (' + bnNum(cat('FACE_SHAPES').length) + 'টি)', cat('FACE_SHAPES'), c.faceShape)
        + sel('eyeStyle', 'চোখ (' + bnNum(cat('EYE_STYLES').length) + 'টি)', cat('EYE_STYLES'), c.eyeStyle)
        + sel('noseStyle', 'নাক (' + bnNum(cat('NOSE_STYLES').length) + 'টি)', cat('NOSE_STYLES'), c.noseStyle)
        + '</div><div class="p40-row">'
        + sel('mouthStyle', 'মুখ/ঠোঁট (' + bnNum(cat('MOUTH_STYLES').length) + 'টি)', cat('MOUTH_STYLES'), c.mouthStyle)
        + sel('browStyle', 'ভ্রু (' + bnNum(cat('BROW_STYLES').length) + 'টি)', cat('BROW_STYLES'), c.browStyle)
        + sel('glassesStyle', 'চশমা (' + bnNum(cat('GLASSES_STYLES').length) + 'টি)', cat('GLASSES_STYLES'), c.glassesStyle)
        + '</div>'
        + '<label>গায়ের রঙ (' + bnNum(cat('SKIN_TONE_OPTIONS').length) + 'টি টোন)</label>'
        + '<div class="p40-swatches">' + swatches(cat('SKIN_TONE_OPTIONS'),
          (cat('SKIN_TONE_OPTIONS').filter(function (s) {
            return s.id === c.skinKey;
          })[0] || {}).hex, 'skin') + '</div>'
        + '<div class="p40-row">'
        + sel('hairStyle', 'চুলের স্টাইল (' + bnNum(cat('HAIR_STYLE_OPTIONS').length) + 'টি)', cat('HAIR_STYLE_OPTIONS'), c.hairStyle)
        + sel('beardStyle', 'দাড়ি (' + bnNum(cat('BEARD_STYLES').length) + 'টি)', cat('BEARD_STYLES'), c.beardStyle,
          '<option value=""' + (!c.beardStyle ? ' selected' : '') + '>স্বয়ংক্রিয় (আগের নিয়ম)</option>')
        + '</div>'
        + '<label>চুলের রঙ (' + bnNum(cat('HAIR_COLORS').length) + 'টি)</label>'
        + '<div class="p40-swatches">' + swatches(cat('HAIR_COLORS'), c.hairColor, 'hairColor')
        + '<button type="button" class="p40-auto' + (!c.hairColor ? ' on' : '')
        + '" data-p40b="hairColor" data-val="">স্বয়ংক্রিয়</button></div>'
        + '<div class="p40-row">'
        + sel('headwear', 'মাথার পোশাক (' + bnNum(cat('HEADWEAR_STYLES').length) + 'টি)', cat('HEADWEAR_STYLES'), c.headwear)
        + '<div><label>মাথার পোশাকের রঙ</label><div class="p40-zone">'
        + '<input type="color" data-p40="headwearColor" value="'
        + (c.headwearColor || '#f8fafc') + '" aria-label="মাথার পোশাকের রঙ">'
        + '<button type="button" class="p40-auto' + (!c.headwearColor ? ' on' : '')
        + '" data-p40b="headwearColor" data-val="">স্বয়ংক্রিয়</button></div></div>'
        + '</div>'
        + '<div class="p40-row">'
        + zoneRow(c, 'top') + zoneRow(c, 'bottom') + zoneRow(c, 'accent')
        + '</div>'
        + '<label>পোশাকের রঙের প্যালেট (উপরের অংশে বসবে)</label>'
        + '<div class="p40-swatches">' + swatches(COLOR_SWATCHES, c.outfitColors.top, 'topColor') + '</div>'
        + '<div class="p40-row">'
        + sel('pattern', 'পোশাকের নকশা (' + bnNum(cat('PATTERNS').length) + 'টি)', cat('PATTERNS'), c.pattern)
        + sel('build', 'শরীরের গড়ন (' + bnNum(cat('BUILDS').length) + 'টি)', cat('BUILDS'), c.build)
        + sel('height', 'উচ্চতা (' + bnNum(cat('HEIGHTS').length) + 'টি)', cat('HEIGHTS'), c.height)
        + '</div><div class="p40-row">'
        + sel('proportion', 'অনুপাত (' + bnNum(cat('PROPORTIONS').length) + 'টি)', cat('PROPORTIONS'), c.proportion)
        + '<div><label>বয়সের ধাপ (' + bnNum(8) + 'টি)</label><select data-p40="ageStage">'
        + AGE_STAGE_LABELS.map(function (l, i) {
          return '<option value="' + i + '"' + (i === stage ? ' selected' : '')
            + '>' + esc(l) + '</option>';
        }).join('') + '</select></div>'
        + '</div>'
        + '<label>আনুষঙ্গিক — একাধিক বাছা যায় (' + bnNum(cat('ACCESSORY_OPTIONS').length) + 'টি)</label><div>'
        + cat('ACCESSORY_OPTIONS').map(function (a) {
          return '<label class="p40-check"><input type="checkbox" data-p40acc="'
            + a.id + '"' + (c.accessoriesList.indexOf(a.id) >= 0 ? ' checked' : '')
            + '> ' + esc(a.label) + '</label>';
        }).join('')
        + '</div>'
        + '<p class="p40-muted">“আমার চরিত্রে সংরক্ষণ” করলে এই সব অপশনসহই সেভ হবে — '
        + 'কার্টুন স্টুডিও ২ আর ম্যাজিক স্টুডিও দুটোতেই একই চরিত্র পাবেন। '
        + 'পুরনো সেভ করা চরিত্রও আগের মতোই খুলবে। চরিত্র 2D প্যারামেট্রিক কার্টুন — '
        + 'ছবির মতো বাস্তব চাইলে Flow / Artistly / Gemini পথ ব্যবহার করুন।</p>';
    }
    function changed(rerender) {
      if (rerender) render();
      if (opts.onChange) opts.onChange();
    }
    el.addEventListener('click', function (e) {
      var rnd = e.target.closest('[data-p40="random"]');
      var c = ch(); if (!c) return;
      if (rnd) { randomize(c); changed(true); return; }
      var auto = e.target.closest('[data-p40zone-auto]');
      if (auto) {
        c.outfitColors[auto.getAttribute('data-p40zone-auto')] = '';
        changed(true); return;
      }
      var b = e.target.closest('[data-p40b]');
      if (!b) return;
      var kind = b.getAttribute('data-p40b'), val = b.getAttribute('data-val');
      if (kind === 'skin') {
        var s = cat('SKIN_TONE_OPTIONS').filter(function (x) { return x.hex === val; })[0];
        if (s) { c.skinKey = s.id; c.skin = s.hex; }
      } else if (kind === 'hairColor') c.hairColor = val;
      else if (kind === 'headwearColor') c.headwearColor = val;
      else if (kind === 'topColor') { c.outfitColors.top = val; c.color = val; }
      else return;
      changed(true);
    });
    el.addEventListener('input', function (e) {
      var t = e.target;
      var zone = t.getAttribute && t.getAttribute('data-p40zone');
      var c = ch(); if (!c) return;
      if (zone) { c.outfitColors[zone] = t.value; changed(false); return; }
      if (t.getAttribute && t.getAttribute('data-p40') === 'headwearColor') {
        c.headwearColor = t.value; changed(false);
      }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      var c = ch(); if (!c) return;
      var acc = t.getAttribute && t.getAttribute('data-p40acc');
      if (acc) {
        var list = c.accessoriesList.slice();
        if (t.checked && list.indexOf(acc) < 0) list.push(acc);
        if (!t.checked) list = list.filter(function (x) { return x !== acc; });
        accWrite(c, list);
        changed(false); return;
      }
      var field = t.getAttribute && t.getAttribute('data-p40');
      if (!field || field === 'headwearColor') return;
      if (field === 'ageStage') {
        c.ageStage = parseInt(t.value, 10);
        c.age = c.ageStage <= 2 ? 'child' : c.ageStage >= 6 ? 'elder' : 'adult';
      } else if (field === 'hairStyle') { c.hairStyle = t.value; c.hair = t.value; }
      else if (field === 'beardStyle') {
        c.beardStyle = t.value;
        c.beard = t.value ? t.value !== 'none' : c.beard;
      } else if (field === 'glassesStyle') {
        c.glassesStyle = t.value;
        c.glasses = t.value !== 'none';
        if (c.accessories) c.accessories.glasses = c.glasses;
      } else if (field === 'headwear') {
        c.headwear = t.value;
        if (t.value !== 'none') { /* avoid legacy cap/topi double-draw */
          c.cap = false;
          if (c.accessories) c.accessories.topi = false;
        }
      } else if (field === 'height') {
        c.height = t.value;
        c.heightScale = (cat('HEIGHTS').filter(function (h) {
          return h.id === t.value;
        })[0] || {}).scale || 1;
      } else c[field] = t.value;
      changed(false);
    });
    render();
    return { refresh: render };
  }

  /* ---------- visual style picker ----------
     opts: { get()->visualStyleId ('' = legacy look), set(id), onChange() }
     Cards render a character pair in a scene per style; thumbnails are
     cached per style id so re-renders stay cheap. */
  var styleThumbCache = {};
  function styleScene(styleId) {
    var e = engine();
    return e.normalizeScene({
      duration: 4, set: 'village-home-interior', timeOfDay: 'day',
      camera: 'static', visualStyle: styleId || undefined,
      characters: [
        { name: 'রফিক', outfit: 'panjabi-topi', color: '#0d9488', x: 0.34,
          faceShape: 'oval', beardStyle: 'short', pattern: 'border',
          outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#facc15' } },
        { name: 'শিউলি', outfit: 'hijab', color: '#db2777', x: 0.67,
          faceShape: 'heart', eyeStyle: 'big', pattern: 'dots',
          outfitColors: { top: '#db2777', bottom: '#831843', accent: '#fde68a' } }
      ],
      dialogue: [], narration: 'আসসালামু আলাইকুম!', subtitle: true
    }, 0);
  }
  function paintStyleThumb(canvas, styleId) {
    var e = engine();
    if (!e || !canvas) return;
    var key = styleId || '__legacy';
    if (styleThumbCache[key]) {
      var ctx0 = canvas.getContext('2d');
      ctx0.drawImage(styleThumbCache[key], 0, 0);
      return;
    }
    var sc = styleScene(styleId);
    e.drawScene(canvas.getContext('2d'), canvas.width, canvas.height, sc, 1.2,
      { subtitles: true, visualStyle: styleId || undefined });
    var copy = document.createElement('canvas');
    copy.width = canvas.width; copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    styleThumbCache[key] = copy;
  }
  function mountStylePicker(el, opts) {
    if (!el) return null;
    injectStyles();
    opts = opts || {};
    el.classList.add('p40');
    function render() {
      var current = (opts.get && opts.get()) || '';
      var styles = [{ id: '', label: 'আগের লুক (ডিফল্ট)' }].concat(cat('VISUAL_STYLES'));
      el.innerHTML = '<h3>🎨 ভিজ্যুয়াল স্টাইল (' + bnNum(cat('VISUAL_STYLES').length)
        + 'টি নতুন + আগের লুক)</h3>'
        + '<p class="p40-muted">কার্ডে চাপলেই পুরো প্রজেক্টে বসবে — প্রিভিউ, রেন্ডার আর '
        + 'থাম্বনেইলে একই স্টাইল। প্রতি দৃশ্যে আলাদা স্টাইলও দেওয়া যায় (দৃশ্যের কার্ডে)। '
        + 'পুরনো প্রজেক্টে “আগের লুক”-ই থাকে, কিছু বদলায় না।</p>'
        + '<div class="p40-styles">'
        + styles.map(function (s) {
          return '<button type="button" class="p40-stylecard'
            + (s.id === current ? ' on' : '') + '" data-p40style="' + esc(s.id)
            + '" aria-pressed="' + (s.id === current) + '">'
            + '<canvas width="240" height="150"></canvas>'
            + '<span class="nm">' + esc(s.label) + '</span></button>';
        }).join('') + '</div>';
      var cards = el.querySelectorAll('[data-p40style]');
      cards.forEach(function (card) {
        paintStyleThumb(card.querySelector('canvas'),
          card.getAttribute('data-p40style'));
      });
    }
    el.addEventListener('click', function (e) {
      var card = e.target.closest('[data-p40style]');
      if (!card) return;
      if (opts.set) opts.set(card.getAttribute('data-p40style'));
      render();
      if (opts.onChange) opts.onChange();
    });
    render();
    return { refresh: render };
  }
  /* Per-scene style <select> options: '' = project style. */
  function sceneStyleOptions(current) {
    return '<option value=""' + (!current ? ' selected' : '')
      + '>প্রজেক্টের স্টাইল</option>'
      + cat('VISUAL_STYLES').map(function (s) {
        return '<option value="' + esc(s.id) + '"'
          + (s.id === current ? ' selected' : '') + '>' + esc(s.label) + '</option>';
      }).join('');
  }
  function styleLabel(id) {
    if (!id) return 'আগের লুক';
    var s = cat('VISUAL_STYLES').filter(function (x) { return x.id === id; })[0];
    return s ? s.label : id;
  }
  function validStyle(id) {
    return ids(cat('VISUAL_STYLES')).indexOf(id) >= 0 ? id : '';
  }

  window.MunajatP40 = {
    bnNum: bnNum, esc: esc,
    charExtras: charExtras, normalizeChar: normalizeChar,
    legacyChanged: legacyChanged, randomize: randomize,
    accListFrom: accListFrom, accWrite: accWrite,
    mountBuilder: mountBuilder, mountStylePicker: mountStylePicker,
    sceneStyleOptions: sceneStyleOptions, styleLabel: styleLabel,
    validStyle: validStyle, AGE_STAGE_LABELS: AGE_STAGE_LABELS
  };
})();
