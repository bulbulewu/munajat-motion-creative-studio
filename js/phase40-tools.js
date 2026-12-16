/* Munajat Phase 40 + 41 (worker B) — character art upgrade UI (100% original):
   Phase 41 adds the ageGroup preset picker (baby..old), modern-city +
   village outfit groups, village props and 7 more visual styles. The
   Phase 41 contract catalogues below are merged with the engine lists
   (engine wins on duplicates), so the UI shows every contract id even
   before/without a newer engine, and auto-uses engine labels when the
   engine ships them.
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
  /* ---------- Phase 41 contract catalogues ----------
     Ids are the shared contract with the engine worker; labels here are
     only a fallback — when the engine exports the same id, its label
     (and order) wins and nothing is duplicated. */
  var AGE_GROUPS_FB = [
    { id: 'baby', label: 'বেবি (০–১ বছর)' },
    { id: 'toddler', label: 'টডলার (২–৩ বছর)' },
    { id: 'child', label: 'শিশু (৪–৭ বছর)' },
    { id: 'preteen', label: 'প্রাক-কিশোর (৮–১২ বছর)' },
    { id: 'teen', label: 'কিশোর-কিশোরী (১৩–১৯ বছর)' },
    { id: 'young', label: 'তরুণ-তরুণী (২০–৩০ বছর)' },
    { id: 'adult', label: 'প্রাপ্তবয়স্ক (৩১–৪৫ বছর)' },
    { id: 'middle', label: 'মধ্যবয়সী (৪৬–৬০ বছর)' },
    { id: 'old', label: 'বয়স্ক (৬০+ বছর)' }
  ];
  /* ageGroup -> legacy ageStage/age sync (engine: ageGroup wins) */
  var AGE_GROUP_STAGE = { baby: 0, toddler: 0, child: 1, preteen: 2,
    teen: 3, young: 3, adult: 4, middle: 5, old: 7 };
  var NEW_OUTFITS = [
    /* আধুনিক শহর — পুরুষ */
    { id: 'tshirt-jeans', label: 'টি-শার্ট + জিন্স (আধুনিক)', group: 'modern' },
    { id: 'polo-pants', label: 'পোলো শার্ট + প্যান্ট (আধুনিক)', group: 'modern' },
    { id: 'shirt-jeans', label: 'শার্ট + জিন্স (আধুনিক)', group: 'modern' },
    { id: 'suit-tie', label: 'স্যুট + টাই (আধুনিক)', group: 'modern' },
    { id: 'jacket-pants', label: 'জ্যাকেট + প্যান্ট (আধুনিক)', group: 'modern' },
    { id: 'shorts-tshirt', label: 'হাফপ্যান্ট + টি-শার্ট (আধুনিক)', group: 'modern' },
    { id: 'office-formal', label: 'অফিস ফরমাল (আধুনিক)', group: 'modern' },
    /* আধুনিক শহর — নারী (চুল দেখা যায়) */
    { id: 'salwar-modern', label: 'আধুনিক সালোয়ার কামিজ (চুল খোলা)', group: 'modern' },
    { id: 'sari-modern', label: 'আধুনিক শাড়ি (চুল খোলা)', group: 'modern' },
    { id: 'gown', label: 'গাউন (আধুনিক)', group: 'modern' },
    { id: 'skirt-top', label: 'স্কার্ট + টপ (আধুনিক)', group: 'modern' },
    { id: 'jeans-top', label: 'জিন্স + টপ (আধুনিক)', group: 'modern' },
    { id: 'office-woman', label: 'অফিস পোশাক — নারী (আধুনিক)', group: 'modern' },
    { id: 'party-dress', label: 'পার্টি ড্রেস (আধুনিক)', group: 'modern' },
    /* শিশু ও বেবি */
    { id: 'baby-romper', label: 'বেবি রম্পার (শিশু)', group: 'kids' },
    { id: 'halfpant-tshirt', label: 'হাফপ্যান্ট + টি-শার্ট (শিশু)', group: 'kids' },
    { id: 'school-modern', label: 'আধুনিক স্কুল পোশাক (শিশু)', group: 'kids' },
    /* গ্রামবাংলা */
    { id: 'lungi-shirt', label: 'লুঙ্গি + শার্ট (গ্রাম)', group: 'village' },
    { id: 'lungi-genji', label: 'লুঙ্গি + গেঞ্জি (গ্রাম)', group: 'village' },
    { id: 'fisherman', label: 'জেলে (গ্রাম)', group: 'village' },
    { id: 'rickshaw-puller', label: 'রিকশাচালক (গ্রাম/শহর)', group: 'village' },
    { id: 'boatman', label: 'মাঝি (গ্রাম)', group: 'village' },
    { id: 'tea-stall', label: 'চা-স্টল মামা (গ্রাম)', group: 'village' },
    { id: 'imam', label: 'ইমাম সাহেব (গ্রাম)', group: 'village' },
    { id: 'madrasa-boy', label: 'মাদ্রাসার ছাত্র (গ্রাম)', group: 'village' },
    { id: 'madrasa-girl', label: 'মাদ্রাসার ছাত্রী (গ্রাম)', group: 'village' },
    { id: 'village-sari', label: 'গ্রামের শাড়ি', group: 'village' },
    { id: 'village-salwar', label: 'গ্রামের সালোয়ার কামিজ', group: 'village' },
    { id: 'village-burqa', label: 'গ্রামের বোরকা', group: 'village' },
    { id: 'village-old-man', label: 'গ্রামের বুড়ো (লাঠিসহ)', group: 'village' },
    { id: 'village-old-woman', label: 'গ্রামের বুড়ি', group: 'village' },
    { id: 'genji-halfpant', label: 'গেঞ্জি + হাফপ্যান্ট (গ্রাম)', group: 'village' }
  ];
  var NEW_ACCESSORIES = [
    { id: 'hasua', label: 'হাসুয়া (কাস্তে)' },
    { id: 'jaal', label: 'মাছ ধরার জাল' },
    { id: 'ketli', label: 'চায়ের কেতলি' },
    { id: 'kodal', label: 'কোদাল' },
    { id: 'boi', label: 'বই' },
    { id: 'walking-stick', label: 'লাঠি (হাঁটার)' },
    { id: 'gamchha-shoulder', label: 'কাঁধে গামছা' }
  ];
  var NEW_STYLES = [
    { id: 'anime', label: 'অ্যানিমে' },
    { id: 'pixel', label: 'পিক্সেল আর্ট' },
    { id: 'neon', label: 'নিয়ন' },
    { id: 'vintage-poster', label: 'ভিনটেজ পোস্টার' },
    { id: 'clay', label: 'ক্লে (মাটির পুতুল ভাব)' },
    { id: 'stained-glass', label: 'রঙিন কাচ (স্টেইনড গ্লাস)' },
    { id: 'sketch', label: 'স্কেচ (পেন্সিল আঁকা)' }
  ];
  var CONTRACT_EXTRA = {
    AGE_GROUPS: AGE_GROUPS_FB,
    ACCESSORY_OPTIONS: NEW_ACCESSORIES,
    VISUAL_STYLES: NEW_STYLES
  };
  function merged(list, extra) {
    var have = ids(list), out = (list || []).slice();
    (extra || []).forEach(function (o) {
      if (have.indexOf(o.id) < 0) out.push(o);
    });
    return out;
  }
  function cat(name) {
    var e = engine();
    var base = (e && e[name] && e[name].length) ? e[name] : (FB[name] || []);
    return CONTRACT_EXTRA[name] ? merged(base, CONTRACT_EXTRA[name]) : base;
  }
  function ageGroups() { return cat('AGE_GROUPS'); }
  function validAgeGroup(v) {
    return ids(ageGroups()).indexOf(v) >= 0 ? v : '';
  }
  function ageGroupLabel(id) {
    var g = ageGroups().filter(function (x) { return x.id === id; })[0];
    return g ? g.label : id;
  }
  /* All outfits: engine list + contract outfits not yet in the engine. */
  function outfits() {
    var e = engine();
    return merged((e && e.OUTFITS) || [], NEW_OUTFITS);
  }
  function outfitLabel(id) {
    var o = outfits().filter(function (x) { return x.id === id; })[0];
    return o ? o.label : id;
  }
  var OUTFIT_GROUP_LABELS = { modern: '🏙️ আধুনিক শহর', village: '🌾 গ্রামবাংলা',
    kids: '🧸 শিশু ও বেবি', legacy: 'আগের সব পোশাক' };
  /* Grouped <option> html for outfit pickers (modern/village/kids first,
     then every older outfit). Works whichever side shipped first. */
  function outfitOptionsHtml(current) {
    var groupOf = {};
    NEW_OUTFITS.forEach(function (o) { groupOf[o.id] = o.group; });
    var groups = { modern: [], village: [], kids: [], legacy: [] };
    outfits().forEach(function (o) {
      groups[groupOf[o.id] || 'legacy'].push(o);
    });
    return ['modern', 'village', 'kids', 'legacy'].map(function (g) {
      if (!groups[g].length) return '';
      return '<optgroup label="' + esc(OUTFIT_GROUP_LABELS[g]) + '">'
        + groups[g].map(function (o) {
          return '<option value="' + esc(o.id) + '"'
            + (o.id === current ? ' selected' : '') + '>' + esc(o.label) + '</option>';
        }).join('') + '</optgroup>';
    }).join('');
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
    /* Phase 41: ageGroup (optional; absent = legacy age/ageStage rules,
       old saved characters unchanged). When present it wins in the
       engine, so keep legacy age/ageStage in sync for host logic. */
    var ageGroup = validAgeGroup(c.ageGroup);
    var ageSync = ageGroup ? {
      ageGroup: ageGroup,
      ageStage: AGE_GROUP_STAGE[ageGroup],
      age: AGE_GROUP_STAGE[ageGroup] <= 2 ? 'child'
        : (ageGroup === 'old' ? 'elder' : 'adult')
    } : {};
    var out = {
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
    Object.keys(ageSync).forEach(function (k) { out[k] = ageSync[k]; });
    if (c.gender === 'male' || c.gender === 'female') out.gender = c.gender;
    return out;
  }
  /* Set/clear the Phase 41 age preset on a character (keeps legacy
     age/ageStage in sync; clearing returns to the legacy stage rule). */
  function setAgeGroup(c, group) {
    if (!c) return c;
    var g = validAgeGroup(group);
    if (g) {
      c.ageGroup = g;
      c.ageStage = AGE_GROUP_STAGE[g];
      c.age = AGE_GROUP_STAGE[g] <= 2 ? 'child'
        : (g === 'old' ? 'elder' : 'adult');
      if (typeof c.scale === 'number' && c.scale < 1
        && (g === 'teen' || g === 'young' || g === 'adult'
          || g === 'middle' || g === 'old')) c.scale = 1;
    } else {
      delete c.ageGroup;
    }
    return c;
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

  /* ---------- 🎲 randomize: modern / village / classic ---------- */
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
  /* Phase 41 randomize: theme (modern city / village / classic modest)
     x ageGroup variety. Age usually stays, sometimes shifts so repeated
     taps show baby..old; outfit always fits the resulting age + theme.
     Women in modern/village dress keep visible hair; hijab/burqa/
     panjabi combos stay in the classic pool. Name/kind are kept. */
  function randomize(c) {
    if (!c) return c;
    normalizeChar(c);
    var group = validAgeGroup(c.ageGroup);
    if (!group) {
      var st0 = c.ageStage != null ? c.ageStage
        : (c.age === 'child' ? 1 : c.age === 'elder' ? 6 : 4);
      group = st0 <= 0 ? 'baby' : st0 === 1 ? 'toddler' : st0 === 2 ? 'child'
        : st0 === 3 ? 'teen' : st0 === 5 ? 'middle' : st0 >= 6 ? 'old' : 'adult';
    }
    if (chance(0.35)) {
      group = pick(['baby', 'toddler', 'child', 'child', 'preteen', 'teen',
        'teen', 'young', 'young', 'adult', 'adult', 'middle', 'old']);
    }
    setAgeGroup(c, group);
    var stage = c.ageStage;
    var child = stage <= 2, elder = group === 'old' || group === 'middle';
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
    c.proportion = (group === 'baby' || group === 'toddler')
      ? pick(['chibi', 'big-head', 'balanced'])
      : child ? pick(['balanced', 'chibi', 'big-head'])
      : pick(['balanced', 'balanced', 'realistic', 'slim-tall', 'big-head']);
    c.pattern = pick(['plain', 'plain', 'plain', 'stripe', 'check', 'dots', 'border']);
    var pal = pick(PALETTES);
    c.color = pal[0];
    c.outfitColors = { top: pal[0], bottom: pal[1], accent: pal[2] };
    c.color2 = pal[2];
    c.glassesStyle = chance(group === 'old' ? 0.45 : 0.2)
      ? pick(['round', 'square', 'half', 'sunglasses']) : 'none';
    c.glasses = c.glassesStyle !== 'none';
    c.hairColor = group === 'old' && chance(0.75) ? pick(['#9ca3af', '#e5e7eb'])
      : group === 'middle' && chance(0.35) ? '#9ca3af'
      : pick(['#2b2118', '#2b2118', '#4a2c17', '#7a4a21', '#9a3412']);
    if (c.kind && c.kind !== 'human') { /* animals/ghosts: colour + build only */
      delete c.ageGroup;
      accWrite(c, []);
      return c;
    }
    var female = chance(0.5);
    c.gender = female ? 'female' : 'male';
    var theme = pick(['modern', 'village', 'classic', 'modern', 'village']);
    var acc = [];
    c.cap = false;
    var girlHair = ['long', 'braid', 'pigtails', 'twin-buns', 'ponytail', 'bob', 'wavy'];
    var womanHair = group === 'old' ? ['grey', 'bun']
      : ['long', 'bun', 'braid', 'wavy', 'side-braid', 'bob', 'ponytail'];
    var boyHair = ['short', 'side-part', 'curly', 'spiky', 'fringe', 'buzz'];
    var manHair = group === 'old' ? ['grey', 'bald', 'short']
      : ['short', 'side-part', 'curly', 'wavy', 'buzz', 'undercut', 'fringe', 'curtain'];
    function beardFor(p) {
      c.beardStyle = !female && chance(p)
        ? pick(['short', 'full', 'long', 'goatee', 'stubble', 'rounded', 'mustache'])
        : 'none';
      c.beard = c.beardStyle !== 'none';
    }
    if (group === 'baby' || group === 'toddler') {
      c.outfit = theme === 'village' && group === 'toddler'
        ? pick(['genji-halfpant', 'baby-romper']) : 'baby-romper';
      c.hair = c.hairStyle = female ? pick(['twin-buns', 'pigtails', 'bob', 'fringe'])
        : pick(['fringe', 'short', 'curly']);
      c.headwear = female && chance(0.4) ? 'flower' : 'none';
      beardFor(0);
      if (female && chance(0.4)) acc.push('flower-clip');
    } else if (group === 'child' || group === 'preteen') {
      if (female) {
        c.outfit = theme === 'modern'
          ? pick(['school-modern', 'skirt-top', 'jeans-top', 'salwar-modern', 'frock'])
          : theme === 'village'
            ? pick(['village-salwar', 'madrasa-girl', 'frock', 'salwar-kameez'])
            : pick(['frock', 'hijab', 'school-uniform', 'salwar-kameez']);
        c.hair = c.hairStyle = pick(girlHair);
        c.headwear = (c.outfit === 'hijab' || c.outfit === 'madrasa-girl')
          ? pick(['hijab', 'hijab-pin', 'none']) : pick(['none', 'none', 'flower']);
        if (chance(0.4)) acc.push('flower-clip');
        if (chance(0.3)) acc.push('bangles');
      } else {
        c.outfit = theme === 'modern'
          ? pick(['halfpant-tshirt', 'school-modern', 'tshirt-jeans', 'shorts-tshirt'])
          : theme === 'village'
            ? pick(['genji-halfpant', 'madrasa-boy', 'lungi-shirt', 'rakhal'])
            : pick(['tshirt-pants', 'panjabi-topi', 'school-uniform', 'hoodie-pants']);
        c.hair = c.hairStyle = pick(boyHair);
        c.headwear = (c.outfit === 'panjabi-topi' || c.outfit === 'madrasa-boy')
          ? pick(['tupi', 'topi-embroidered', 'none']) : pick(['none', 'none', 'cap']);
        if (c.outfit === 'genji-halfpant' && chance(0.4)) acc.push('gamchha-shoulder');
      }
      beardFor(0);
      if (chance(0.45)) acc.push('bag-school');
      if (chance(0.2)) acc.push('boi');
      if (chance(0.2)) acc.push('watch');
    } else if (female) {
      if (theme === 'modern') {
        c.outfit = group === 'old'
          ? pick(['sari-modern', 'salwar-modern', 'office-woman'])
          : pick(['salwar-modern', 'sari-modern', 'gown', 'skirt-top',
            'jeans-top', 'office-woman', 'party-dress', 'kurti']);
        c.headwear = 'none'; /* hair visible */
      } else if (theme === 'village') {
        c.outfit = group === 'old'
          ? pick(['village-old-woman', 'village-sari', 'village-burqa'])
          : pick(['village-sari', 'village-salwar', 'village-burqa', 'sari']);
        c.headwear = c.outfit === 'village-burqa' ? 'none'
          : pick(['none', 'none', 'scarf']);
      } else {
        c.outfit = pick(['hijab', 'hijab', 'abaya', 'salwar-kameez', 'sari',
          'kurti', 'burqa', 'burqa-niqab']);
        c.headwear = (c.outfit === 'hijab' || c.outfit === 'abaya')
          ? pick(['hijab', 'hijab-drape', 'hijab-pin', 'none'])
          : (c.outfit === 'burqa' || c.outfit === 'burqa-niqab')
            ? 'none' : pick(['none', 'none', 'scarf', 'flower']);
      }
      c.hair = c.hairStyle = pick(womanHair);
      beardFor(0);
      if (chance(0.45)) acc.push('bangles');
      if (chance(0.3)) acc.push('bag-hand');
      if (chance(0.2)) acc.push('jewelry-earrings');
      if (chance(0.15)) acc.push('jewelry-necklace');
      if (group === 'old' && chance(0.4)) acc.push('walking-stick');
    } else {
      if (theme === 'modern') {
        c.outfit = group === 'old'
          ? pick(['polo-pants', 'shirt-jeans', 'jacket-pants'])
          : pick(['tshirt-jeans', 'polo-pants', 'shirt-jeans', 'suit-tie',
            'jacket-pants', 'office-formal', 'blazer-pants', 'hoodie-pants']);
        c.headwear = pick(['none', 'none', 'none', 'cap', 'cap-back']);
        if (c.outfit === 'suit-tie' || c.outfit === 'office-formal') c.headwear = 'none';
      } else if (theme === 'village') {
        c.outfit = group === 'old'
          ? pick(['village-old-man', 'lungi-shirt', 'imam'])
          : pick(['lungi-shirt', 'lungi-genji', 'fisherman', 'rickshaw-puller',
            'boatman', 'tea-stall', 'imam', 'farmer']);
        c.headwear = c.outfit === 'imam'
          ? pick(['tupi', 'topi-embroidered', 'pagri-simple'])
          : pick(['none', 'gamcha', 'gamcha', 'hat-wide']);
        if (c.outfit === 'fisherman' && chance(0.6)) acc.push('jaal');
        if (c.outfit === 'tea-stall' && chance(0.6)) acc.push('ketli');
        if (c.outfit === 'farmer' && chance(0.4)) acc.push(pick(['hasua', 'kodal']));
        if (chance(0.35)) acc.push('gamchha-shoulder');
        if (group === 'old' && chance(0.55)) acc.push('walking-stick');
      } else {
        c.outfit = pick(['panjabi-topi', 'panjabi-topi', 'panjabi', 'shirt-pants',
          'blazer-pants', 'hoodie-pants', 'sweater-pants', 'shopkeeper', 'chef', 'raincoat']);
        c.headwear = (c.outfit === 'panjabi-topi' || c.outfit === 'panjabi')
          ? pick(['tupi', 'topi-embroidered', 'topi-knit', 'topi-flat', 'none', 'pagri-simple'])
          : pick(['none', 'none', 'cap', 'cap-back', 'hat']);
      }
      c.hair = c.hairStyle = pick(manHair);
      beardFor(elder ? 0.7 : 0.4);
      if (chance(0.3)) acc.push('watch');
      if (chance(0.18)) acc.push('tasbih');
      if ((c.outfit === 'suit-tie' || c.outfit === 'office-formal'
        || c.outfit === 'blazer-pants') && chance(0.5)) acc.push('bag-office');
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
        '<h3>🧑‍🎨 চরিত্র বিল্ডার — বয়স, মুখ, চুল, পোশাক</h3>'
        + '<div class="p40-row" style="align-items:center">'
        + '<button type="button" class="p40-btn" data-p40="random">🎲 এলোমেলো সাজান</button>'
        + '<span class="p40-muted">আধুনিক শহর / গ্রামবাংলা / হিজাব-পাঞ্জাবি — মানানসই কম্বিনেশন নিজে থেকে বসবে, মাঝে মাঝে বয়সও বদলাবে। নাম থাকবে।</span></div>'
        + '<div class="p40-row">'
        + '<div><label>👶➡️👴 বয়সের প্রিসেট (' + bnNum(ageGroups().length) + 'টি — বেবি থেকে বয়স্ক)</label>'
        + '<select data-p40="ageGroup">'
        + '<option value=""' + (!validAgeGroup(c.ageGroup) ? ' selected' : '')
        + '>আগের বয়সের ধাপ (নিচের অপশন)</option>'
        + ageGroups().map(function (g) {
          return '<option value="' + esc(g.id) + '"'
            + (g.id === c.ageGroup ? ' selected' : '') + '>' + esc(g.label) + '</option>';
        }).join('') + '</select></div>'
        + '<div><label>পোশাকের ধরন</label><p class="p40-muted" style="margin:8px 0">'
        + 'উপরের “পোশাক” তালিকায় 🏙️ আধুনিক শহর (চুল খোলা নারীসহ), 🌾 গ্রামবাংলা '
        + '(লুঙ্গি/গামছা/জেলে/রিকশা/মাঝি/ইমাম/মাদ্রাসা/গ্রামের শাড়ি-বোরকা) আর '
        + '🧸 শিশু ও বেবি পোশাক আলাদা গ্রুপে আছে — হিজাব/বোরকা/পাঞ্জাবিও আগের মতোই আছে।</p></div>'
        + '</div>'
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
      if (field === 'ageGroup') {
        setAgeGroup(c, t.value);
        changed(true); return;
      } else if (field === 'ageStage') {
        /* legacy stage chosen by hand: it must win, so clear the preset */
        delete c.ageGroup;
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
    validStyle: validStyle, AGE_STAGE_LABELS: AGE_STAGE_LABELS,
    /* Phase 41 */
    ageGroups: ageGroups, validAgeGroup: validAgeGroup,
    ageGroupLabel: ageGroupLabel, setAgeGroup: setAgeGroup,
    outfits: outfits, outfitLabel: outfitLabel,
    outfitOptionsHtml: outfitOptionsHtml,
    accessoryOptions: function () { return cat('ACCESSORY_OPTIONS'); },
    visualStyles: function () { return cat('VISUAL_STYLES'); }
  };
})();
