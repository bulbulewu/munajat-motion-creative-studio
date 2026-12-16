/* ============================================================================
   Munajat Phase 37 (Worker A) — Series / Cast / Episode builder, shared by
   Cartoon Studio 2 and Magic Studio (window.MunajatP37).
   100% original code, presets, names and sample script written for this app.
   Series live in localStorage 'munajat-series-v1' so BOTH apps see the same
   series/cast/sets/episodes. Episode projects are normal CS2/Magic projects
   (created through the host adapter) linked back with seriesId/episodeNo.
   AI routes: Gemini BYOK direct (user's own free key via js/tts.js failover)
   + copy-paste handoff + local template fallback. Nothing paid, no network
   except the user's own Gemini key call.
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_SERIES = 'munajat-series-v1';
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o == null ? null : o)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function uid(p) {
    return (p || 'id') + '-' + Date.now().toString(36)
      + Math.random().toString(36).slice(2, 8);
  }
  function engine() { return global.MunajatCartoon || null; }
  function hexOk(v) { return /^#[0-9a-fA-F]{6}$/.test(v || ''); }
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); if (done) done(true); }
      catch (e) { if (done) done(false); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { if (done) done(true); }, fallback);
    } else fallback();
  }

  /* ================= catalogues ================= */
  var SPECIES_FALLBACK = [
    ['human', 'human', 'মানুষ'], ['cat', 'cat', 'বিড়াল'], ['dog', 'dog', 'কুকুর'],
    ['tiger', 'bagh', 'বাঘ'], ['lion', 'singho', 'সিংহ'], ['rabbit', 'khorgosh', 'খরগোশ'],
    ['bear', 'valluk', 'ভালুক'], ['panda', 'panda', 'পান্ডা'], ['fox', 'shiyal', 'শিয়াল'],
    ['monkey', 'banr', 'বানর'], ['mouse', 'idur', 'ইঁদুর'], ['pig', 'pig', 'শূকর ছানা'],
    ['cow', 'cow', 'গরু'], ['goat', 'goat', 'ছাগল'], ['elephant', 'hati', 'হাতি'],
    ['bird', 'bird', 'পাখি'], ['owl', 'owl', 'প্যাঁচা'], ['duck', 'duck', 'হাঁস'],
    ['frog', 'frog', 'ব্যাঙ'], ['robot', 'robot', 'রোবট'], ['ghost', 'ghost', 'ভূত (মিষ্টি)'],
    ['alien', 'alien', 'এলিয়েন'], ['monster', 'monster', 'দৈত্য (মজার)'],
    ['dragon', 'dragon', 'ড্রাগন']
  ];
  function speciesList() {
    var e = engine();
    if (e && e.SPECIES37) return e.SPECIES37;
    return SPECIES_FALLBACK.map(function (r) { return { id: r[0], kind: r[1], label: r[2] }; });
  }
  function kindForSpecies(id) {
    var hit = speciesList().filter(function (s) { return s.id === id; })[0];
    return hit ? hit.kind : 'human';
  }
  function speciesForKind(kind) {
    var hit = speciesList().filter(function (s) { return s.kind === kind; })[0];
    return hit ? hit.id : 'human';
  }
  var WALK_STYLES = [
    { id: 'normal', label: 'স্বাভাবিক হাঁটা' }, { id: 'hurried', label: 'তাড়াহুড়ো' },
    { id: 'hopping', label: 'লাফিয়ে লাফিয়ে' }, { id: 'proud', label: 'গর্বিত ভঙ্গি' },
    { id: 'slow', label: 'ধীরে ধীরে' }, { id: 'sneaky', label: 'চুপিচুপি (টিপটিপ)' },
    { id: 'with-stick', label: 'লাঠি নিয়ে' }
  ];
  var DIALECTS37 = [
    { id: 'standard', label: 'প্রমিত / চলিত বাংলা', note: 'সাধারণ চলিত বাংলায় সংলাপ লেখো।' },
    { id: 'noakhali', label: 'নোয়াখালী', note: 'নোয়াখালীর আঞ্চলিক টানে সংলাপ লেখো (যেমন: হেতে, আঁই, কিতা ধরনের শব্দ হালকাভাবে)।' },
    { id: 'old-dhaka', label: 'পুরান ঢাকা', note: 'পুরান ঢাকার ঢাকাইয়া টানে সংলাপ লেখো (যেমন: কইতাছি, খাইতাছি ধরনের চল)।' },
    { id: 'chattogram', label: 'চট্টগ্রাম', note: 'চট্টগ্রামের আঞ্চলিক টানে সংলাপ লেখো (যেমন: আঁই, তুঁই, ক্যানে ধরনের শব্দ হালকাভাবে)।' },
    { id: 'sylheti', label: 'সিলেটি', note: 'সিলেটি টানে সংলাপ লেখো (যেমন: আমি কিতা কইরাম ধরনের চল হালকাভাবে)।' },
    { id: 'rangpur', label: 'রংপুর', note: 'রংপুরের আঞ্চলিক টানে সংলাপ লেখো (যেমন: মুই, তুই ধরনের শব্দ হালকাভাবে)।' },
    { id: 'mymensingh', label: 'ময়মনসিংহ', note: 'ময়মনসিংহের আঞ্চলিক টানে সংলাপ লেখো হালকাভাবে।' },
    { id: 'barisal', label: 'বরিশাল', note: 'বরিশালের আঞ্চলিক টানে সংলাপ লেখো (যেমন: মুই, হেই ধরনের শব্দ হালকাভাবে)।' }
  ];
  function dialectById(id) {
    return DIALECTS37.filter(function (d) { return d.id === id; })[0] || DIALECTS37[0];
  }
  var AGE_PRESETS = [
    { id: 'baby', label: 'শিশু', age: 'child', ageStage: 0, scale: 0.62 },
    { id: 'child', label: 'বাচ্চা', age: 'child', ageStage: 1, scale: 0.72 },
    { id: 'teen', label: 'কিশোর/কিশোরী', age: 'child', ageStage: 2, scale: 0.85 },
    { id: 'young', label: 'তরুণ/তরুণী', age: 'adult', ageStage: 3, scale: 0.96 },
    { id: 'adult', label: 'প্রাপ্তবয়স্ক', age: 'adult', ageStage: 4, scale: 1 },
    { id: 'middle', label: 'মধ্যবয়সী', age: 'adult', ageStage: 5, scale: 1 },
    { id: 'elder', label: 'বয়স্ক', age: 'elder', ageStage: 6, scale: 0.96 },
    { id: 'very-elder', label: 'অনেক বয়স্ক', age: 'elder', ageStage: 7, scale: 0.9 }
  ];
  var SERIES_COLORS = ['#7c3aed', '#0d9488', '#db2777', '#d97706', '#2563eb',
    '#059669', '#b45309', '#4f46e5', '#be185d', '#0e7490'];
  var SKIN_KEYS = [
    { id: 'fair', label: 'খুব ফর্সা' }, { id: 'light', label: 'ফর্সা' },
    { id: 'medium', label: 'মাঝারি' }, { id: 'warm', label: 'শ্যামলা' },
    { id: 'deep', label: 'গাঢ় শ্যামলা' }, { id: 'rich', label: 'গাঢ়' }
  ];

  /* ================= character / series normalize ================= */
  function normalizeCast37(raw) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    var species = speciesList().some(function (s) { return s.id === raw.species; })
      ? raw.species : speciesForKind(raw.kind || 'human');
    var agePreset = AGE_PRESETS.filter(function (a) { return a.id === raw.agePreset; })[0]
      || AGE_PRESETS[4];
    var out = {
      id: raw.id || uid('ch'),
      name: String(raw.name || 'চরিত্র').slice(0, 40),
      species: species,
      kind: kindForSpecies(species),
      outfit: String(raw.outfit || 'panjabi-topi'),
      age: raw.age || agePreset.age,
      agePreset: agePreset.id,
      ageStage: raw.ageStage != null ? clamp(Math.round(raw.ageStage), 0, 7) : agePreset.ageStage,
      skinKey: SKIN_KEYS.some(function (s) { return s.id === raw.skinKey; }) ? raw.skinKey : 'medium',
      hair: String(raw.hair || 'short'),
      hairColor: hexOk(raw.hairColor) ? raw.hairColor : '',
      beard: !!raw.beard,
      beardStyle: ['none', 'short', 'full', 'long', 'goatee', 'mustache'].indexOf(raw.beardStyle) >= 0
        ? raw.beardStyle : (raw.beard ? 'full' : 'none'),
      glasses: !!raw.glasses,
      cap: !!raw.cap,
      build: ['thin', 'medium', 'chubby'].indexOf(raw.build) >= 0 ? raw.build : 'medium',
      heightScale: clamp(parseFloat(raw.heightScale) || 1, 0.7, 1.3),
      scale: typeof raw.scale === 'number' ? clamp(raw.scale, 0.4, 1.4) : agePreset.scale,
      eyeStyle: ['round', 'sleepy', 'big'].indexOf(raw.eyeStyle) >= 0 ? raw.eyeStyle : 'round',
      blush: raw.blush === true,
      headwear: ['none', 'hijab', 'burqa', 'tupi', 'pagri', 'cap', 'crown', 'flower']
        .indexOf(raw.headwear) >= 0 ? raw.headwear : 'none',
      heldItem: ['none', 'bag', 'camera', 'stick', 'phone', 'book', 'umbrella', 'basket']
        .indexOf(raw.heldItem) >= 0 ? raw.heldItem : 'none',
      color: hexOk(raw.color) ? raw.color : '#0d9488',
      color2: hexOk(raw.color2) ? raw.color2 : '',
      color3: hexOk(raw.color3) ? raw.color3 : '',
      walkStyle: WALK_STYLES.some(function (w) { return w.id === raw.walkStyle; })
        ? raw.walkStyle : 'normal',
      personality: String(raw.personality || '').slice(0, 300),
      dialect: DIALECTS37.some(function (d) { return d.id === raw.dialect; })
        ? raw.dialect : 'standard',
      voiceDesc: String(raw.voiceDesc || '').slice(0, 200),
      accessories: (raw.accessories && typeof raw.accessories === 'object')
        ? clone(raw.accessories) : {}
    };
    if (raw.position) out.position = raw.position;
    if (raw.handItem) out.handItem = raw.handItem;
    return out;
  }
  /* Fields host apps must preserve when normalizing cast characters. */
  function charExtras(c) {
    var n = normalizeCast37(c || {});
    return {
      species: n.species, build: n.build, heightScale: n.heightScale,
      eyeStyle: n.eyeStyle, beardStyle: n.beardStyle, blush: n.blush,
      headwear: n.headwear, heldItem: n.heldItem, color3: n.color3,
      walkStyle: n.walkStyle, personality: n.personality,
      dialect: n.dialect, voiceDesc: n.voiceDesc, agePreset: n.agePreset
    };
  }
  function normalizeSet37(raw) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    var e = engine();
    var setId = String(raw.set || 'village-home-interior');
    if (e && !e.SETS.some(function (s) { return s.id === setId; })) setId = 'village-home-interior';
    var sc = (raw.setColors && typeof raw.setColors === 'object') ? raw.setColors : {};
    return {
      id: raw.id || uid('set'),
      name: String(raw.name || 'আমার সেট').slice(0, 60),
      set: setId,
      timeOfDay: ['day', 'evening', 'night'].indexOf(raw.timeOfDay) >= 0 ? raw.timeOfDay : 'day',
      setColors: {
        wall: hexOk(sc.wall) ? sc.wall : '',
        floor: hexOk(sc.floor) ? sc.floor : '',
        accent: hexOk(sc.accent) ? sc.accent : ''
      }
    };
  }
  function normalizeSeries(raw) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    var cast = (Array.isArray(raw.cast) ? raw.cast : []).slice(0, 12).map(normalizeCast37);
    var faceId = raw.faceCharId || (cast[0] && cast[0].id) || '';
    if (!cast.some(function (c) { return c.id === faceId; })) faceId = cast[0] ? cast[0].id : '';
    return {
      id: raw.id || uid('series'),
      name: String(raw.name || 'নতুন সিরিজ').slice(0, 80),
      channelName: String(raw.channelName || '').slice(0, 80),
      description: String(raw.description || '').slice(0, 500),
      color: hexOk(raw.color) ? raw.color : '#7c3aed',
      faceCharId: faceId,
      cast: cast,
      sets: (Array.isArray(raw.sets) ? raw.sets : []).slice(0, 20).map(normalizeSet37),
      episodes: (Array.isArray(raw.episodes) ? raw.episodes : []).map(function (ep) {
        ep = ep || {};
        return {
          no: Math.max(1, Math.round(ep.no) || 1),
          title: String(ep.title || '').slice(0, 120),
          idea: String(ep.idea || '').slice(0, 500),
          format: ep.format === '16:9' ? '16:9' : '9:16',
          app: ep.app === 'magic' ? 'magic' : 'cs2',
          projectId: String(ep.projectId || ''),
          created: ep.created || Date.now()
        };
      }),
      created: raw.created || Date.now(),
      updated: raw.updated || Date.now()
    };
  }

  /* ================= store (shared by CS2 + Magic) ================= */
  function listSeries() {
    try {
      var v = JSON.parse(localStorage.getItem(LS_SERIES) || '[]');
      return Array.isArray(v) ? v.map(normalizeSeries) : [];
    } catch (e) { return []; }
  }
  function saveAll(list) {
    try { localStorage.setItem(LS_SERIES, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  function getSeries(id) {
    return listSeries().filter(function (s) { return s.id === id; })[0] || null;
  }
  function saveSeries(series) {
    var norm = normalizeSeries(series);
    norm.updated = Date.now();
    var list = listSeries();
    var i = list.findIndex(function (s) { return s.id === norm.id; });
    if (i >= 0) list[i] = norm; else list.unshift(norm);
    return saveAll(list) ? norm : null;
  }
  function deleteSeries(id) {
    return saveAll(listSeries().filter(function (s) { return s.id !== id; }));
  }

  /* ================= ready cast presets (100% original) ================= */
  function presetChar(name, o) { return normalizeCast37(Object.assign({ name: name }, o || {})); }
  var SERIES_PRESETS = [
    {
      id: 'royal-court', icon: '👑', label: 'মজার রাজদরবার',
      desc: 'বাদশাহ, উজির আর দরবারের মজার কাণ্ড — প্রতিদিন নতুন ফরমান, নতুন ঝামেলা।',
      color: '#b45309',
      cast: [
        presetChar('বাদশাহ হুমায়ুন', { outfit: 'king', color: '#b45309', color2: '#facc15', color3: '#7f1d1d', build: 'chubby', beardStyle: 'full', beard: true, walkStyle: 'proud', personality: 'গম্ভীর ভাব ধরে, কিন্তু ছোট কথায় হেসে ফেলে; ফরমান দিতে ভালোবাসে', voiceDesc: 'ভারী, রাজকীয় গলা', dialect: 'standard' }),
        presetChar('উজির কেরামত', { outfit: 'panjabi-topi', color: '#0f766e', color3: '#facc15', build: 'thin', glasses: true, beardStyle: 'goatee', heldItem: 'book', walkStyle: 'hurried', personality: 'চতুর, সব সমস্যার হিসাবি সমাধান বের করে', voiceDesc: 'দ্রুত, বুদ্ধিদীপ্ত গলা', dialect: 'old-dhaka' }),
        presetChar('সেনাপতি ঝন্টু', { outfit: 'police', color: '#1e3a5f', build: 'medium', beardStyle: 'mustache', walkStyle: 'proud', personality: 'সাহসী কিন্তু মাকড়সা দেখলেই পালায়', voiceDesc: 'জোরালো হুকুমের গলা', dialect: 'standard' }),
        presetChar('রাজকন্যা মেহের', { outfit: 'hijab', color: '#db2777', color2: '#fbcfe8', color3: '#facc15', eyeStyle: 'big', blush: true, personality: 'বুদ্ধিমতী, দরবারের আসল সমাধান সেই দেয়', voiceDesc: 'মিষ্টি, আত্মবিশ্বাসী গলা', dialect: 'standard' })
      ],
      sets: [
        { name: 'রাজদরবার', set: 'palace', timeOfDay: 'day', setColors: { wall: '#f59e0b', floor: '#92400e', accent: '#dc2626' } },
        { name: 'প্রাসাদের উঠান', set: 'village-home-exterior', timeOfDay: 'day', setColors: { wall: '', floor: '', accent: '#b45309' } },
        { name: 'রাতের প্রাসাদ', set: 'palace', timeOfDay: 'night', setColors: { wall: '#312e81', floor: '#1e293b', accent: '#facc15' } }
      ]
    },
    {
      id: 'fairy-kingdom', icon: '🧚', label: 'পরীর রাজ্য',
      desc: 'পরী, জাদুকর আর ছোট্ট ড্রাগনের রূপকথার অভিযান।',
      color: '#db2777',
      cast: [
        presetChar('পরী নীলিমা', { outfit: 'fairy', color: '#38bdf8', color2: '#fbcfe8', color3: '#facc15', hair: 'long', eyeStyle: 'big', blush: true, walkStyle: 'hopping', personality: 'দয়ালু, সবার ইচ্ছা পূরণ করতে চায় কিন্তু জাদু মাঝে মাঝে উল্টো হয়', voiceDesc: 'হালকা, ঝুনঝুনে গলা', dialect: 'standard' }),
        presetChar('জাদুকর ধূমকেতু', { outfit: 'wizard', color: '#4f46e5', color3: '#facc15', beardStyle: 'long', beard: true, agePreset: 'elder', age: 'elder', walkStyle: 'slow', personality: 'ভুলোমনা, মন্ত্রের শেষ লাইন প্রায়ই ভুলে যায়', voiceDesc: 'বুড়ো, কাঁপা কাঁপা গলা', dialect: 'standard' }),
        presetChar('ড্রাগন পুচকে', { species: 'dragon', color: '#22c55e', color3: '#f59e0b', agePreset: 'child', scale: 0.72, walkStyle: 'hopping', personality: 'আগুনের বদলে ধোঁয়ার রিং বের করে, খুব লাজুক', voiceDesc: 'ছোট্ট, কিউট গলা', dialect: 'standard' }),
        presetChar('প্যাঁচা পণ্ডিত', { species: 'owl', color: '#92400e', glasses: true, eyeStyle: 'sleepy', personality: 'সব জানে ভাব করে, আসলে ঘুম পায়', voiceDesc: 'গম্ভীর, ধীর গলা', dialect: 'standard' })
      ],
      sets: [
        { name: 'পরীর বন', set: 'forest', timeOfDay: 'day', setColors: { wall: '#a7f3d0', floor: '#065f46', accent: '#f472b6' } },
        { name: 'জাদুর প্রাসাদ', set: 'palace', timeOfDay: 'evening', setColors: { wall: '#c084fc', floor: '#581c87', accent: '#facc15' } },
        { name: 'চাঁদের রাত', set: 'night', timeOfDay: 'night', setColors: { wall: '', floor: '', accent: '#facc15' } }
      ]
    },
    {
      id: 'two-friends', icon: '🧑‍🤝‍🧑', label: 'দুই বন্ধু',
      desc: 'রফিক আর শিউলির সংসারের রোজকার হাসি — চায়ের দোকান থেকে বাজার।',
      color: '#0d9488',
      cast: [
        presetChar('রফিক', { outfit: 'panjabi-topi', color: '#0d9488', color3: '#f59e0b', personality: 'ভালো মানুষ, কিন্তু "পাঁচ মিনিট" বললে তিন ঘণ্টা লাগে', voiceDesc: 'সাধারণ পুরুষ গলা', dialect: 'standard' }),
        presetChar('শিউলি', { outfit: 'hijab', color: '#db2777', color2: '#fbcfe8', blush: true, personality: 'সংসারের আসল চালক, রফিকের সব চালাকি ধরে ফেলে', voiceDesc: 'মিষ্টি কিন্তু দৃঢ় গলা', dialect: 'standard' }),
        presetChar('টুনটুন', { outfit: 'tshirt-pants', color: '#f59e0b', agePreset: 'child', age: 'child', scale: 0.68, walkStyle: 'hopping', personality: 'সব কথার মাঝখানে মজার প্রশ্ন করে', voiceDesc: 'বাচ্চার কিউট গলা', dialect: 'standard' })
      ],
      sets: [
        { name: 'বাসার ভেতর', set: 'village-home-interior', timeOfDay: 'day', setColors: { wall: '', floor: '', accent: '#0d9488' } },
        { name: 'চায়ের দোকান', set: 'tea-stall', timeOfDay: 'evening', setColors: { wall: '', floor: '', accent: '#d97706' } },
        { name: 'বাজার', set: 'market', timeOfDay: 'day', setColors: { wall: '', floor: '', accent: '#db2777' } }
      ]
    },
    {
      id: 'badshah-wazir', icon: '🕌', label: 'বাদশাহ ও জ্ঞানী উজির',
      desc: 'প্রতিটি পর্বে একটি সমস্যা, উজিরের বুদ্ধিতে সুন্দর শিক্ষা।',
      color: '#059669',
      cast: [
        presetChar('বাদশাহ সুলতান', { outfit: 'king', color: '#065f46', color2: '#a7f3d0', color3: '#facc15', beardStyle: 'full', beard: true, walkStyle: 'proud', personality: 'ন্যায়পরায়ণ, প্রজাদের কথা মন দিয়ে শোনে', voiceDesc: 'শান্ত, ভারী গলা', dialect: 'standard' }),
        presetChar('উজির নসরুদ্দিন', { outfit: 'panjabi-topi', color: '#f8fafc', color3: '#059669', beardStyle: 'long', beard: true, agePreset: 'elder', age: 'elder', walkStyle: 'with-stick', heldItem: 'stick', personality: 'এক লাইনের কথায় বড় শিক্ষা দেয়', voiceDesc: 'বয়স্ক, শান্ত গলা', dialect: 'standard' }),
        presetChar('দারোয়ান কালু', { outfit: 'traffic-police', color: '#334155', build: 'chubby', beardStyle: 'mustache', personality: 'ঘুমকাতুরে, কিন্তু মনটা খুব ভালো', voiceDesc: 'ঘুমঘুম ভারী গলা', dialect: 'barisal' })
      ],
      sets: [
        { name: 'দরবার হল', set: 'palace', timeOfDay: 'day', setColors: { wall: '#a7f3d0', floor: '#065f46', accent: '#facc15' } },
        { name: 'মসজিদের সামনে', set: 'mosque-exterior', timeOfDay: 'day', setColors: { wall: '', floor: '', accent: '#059669' } },
        { name: 'নদীর পাড়', set: 'river', timeOfDay: 'evening', setColors: { wall: '', floor: '', accent: '#0ea5e9' } }
      ]
    },
    {
      id: 'forest-animals', icon: '🦊', label: 'বনের পশুপাখি',
      desc: 'শিয়াল, খরগোশ, পান্ডা আর ব্যাঙের বনের মজার গল্প।',
      color: '#65a30d',
      cast: [
        presetChar('শিয়াল পণ্ডিত', { species: 'fox', color: '#ea580c', walkStyle: 'sneaky', personality: 'চালাক, কিন্তু নিজের ফাঁদে নিজেই পড়ে', voiceDesc: 'চিকন, চালাক গলা', dialect: 'standard' }),
        presetChar('খরগোশ টুকটুকি', { species: 'rabbit', color: '#f9a8d4', walkStyle: 'hopping', eyeStyle: 'big', blush: true, personality: 'দ্রুত দৌড়ায়, সবার আগে খবর পৌঁছে দেয়', voiceDesc: 'ছোট্ট মিষ্টি গলা', dialect: 'standard' }),
        presetChar('পান্ডা গোলু', { species: 'panda', color: '#f8fafc', build: 'chubby', walkStyle: 'slow', personality: 'খেতে আর ঘুমাতে ভালোবাসে, বিপদে সবচেয়ে শান্ত', voiceDesc: 'নরম, ধীর গলা', dialect: 'standard' }),
        presetChar('ব্যাঙ লাফু', { species: 'frog', color: '#22c55e', walkStyle: 'hopping', personality: 'সব কথায় লাফ দিয়ে রাজি হয়', voiceDesc: 'ঘ্যাঙর ঘ্যাং মজার গলা', dialect: 'standard' }),
        presetChar('প্যাঁচা দাদু', { species: 'owl', color: '#78350f', eyeStyle: 'sleepy', glasses: true, personality: 'রাত জেগে বনের পাহারা দেয়', voiceDesc: 'বুড়ো গম্ভীর গলা', dialect: 'standard' })
      ],
      sets: [
        { name: 'গভীর বন', set: 'forest', timeOfDay: 'day', setColors: { wall: '#bbf7d0', floor: '#166534', accent: '#f59e0b' } },
        { name: 'পুকুরঘাট', set: 'pukurghat', timeOfDay: 'day', setColors: { wall: '', floor: '', accent: '#0ea5e9' } },
        { name: 'রাতের বন', set: 'forest', timeOfDay: 'night', setColors: { wall: '#1e3a5f', floor: '#052e16', accent: '#facc15' } }
      ]
    },
    {
      id: 'magic-world', icon: '🪄', label: 'জাদুর দুনিয়া',
      desc: 'রোবট, এলিয়েন আর ছোট্ট দৈত্যের আজব অভিযান।',
      color: '#7c3aed',
      cast: [
        presetChar('রোবট টিনটিন', { species: 'robot', color: '#38bdf8', color3: '#facc15', walkStyle: 'hurried', personality: 'সব হিসাব করে বলে, কিন্তু অনুভূতি বুঝতে শিখছে', voiceDesc: 'রোবটের মতো সমান টোন', dialect: 'standard' }),
        presetChar('এলিয়েন জুকু', { species: 'alien', color: '#4ade80', eyeStyle: 'big', personality: 'পৃথিবীর সবকিছু দেখে অবাক হয়', voiceDesc: 'চিকন, আজব গলা', dialect: 'standard' }),
        presetChar('দৈত্য গুবলু', { species: 'monster', color: '#a855f7', build: 'chubby', blush: true, personality: 'দেখতে ভয়ংকর, মনটা ফুলের মতো নরম', voiceDesc: 'ভারী কিন্তু মিষ্টি গলা', dialect: 'standard' }),
        presetChar('ভূত ফুসফুস', { species: 'ghost', color: '#e0f2fe', walkStyle: 'sneaky', personality: 'ভয় দেখাতে এসে নিজেই ভয় পায়', voiceDesc: 'ফিসফিসে গলা', dialect: 'standard' })
      ],
      sets: [
        { name: 'জাদুর ল্যাব', set: 'lab', timeOfDay: 'day', setColors: { wall: '#c4b5fd', floor: '#4c1d95', accent: '#22d3ee' } },
        { name: 'রাতের গ্রাম', set: 'night', timeOfDay: 'night', setColors: { wall: '', floor: '', accent: '#a855f7' } },
        { name: 'শহরের রাস্তা', set: 'city-street', timeOfDay: 'evening', setColors: { wall: '', floor: '', accent: '#f472b6' } }
      ]
    }
  ];
  function seriesFromPreset(presetId) {
    var p = SERIES_PRESETS.filter(function (x) { return x.id === presetId; })[0];
    if (!p) return null;
    var cast = p.cast.map(function (c) {
      var n = normalizeCast37(clone(c)); n.id = uid('ch'); return n;
    });
    return normalizeSeries({
      id: uid('series'), name: p.label, channelName: '', description: p.desc,
      color: p.color, faceCharId: cast[0] ? cast[0].id : '',
      cast: cast, sets: clone(p.sets), episodes: []
    });
  }

  /* ================= Gemini BYOK (user's own free key) ================= */
  var GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  function geminiText(prompt) {
    var TTS = global.MunajatTTS;
    if (!TTS || !TTS.withKeyFailover) {
      return Promise.reject(new Error('Gemini key পাওয়া যায়নি। কথাশিল্পী বা AI Video Maker-এ নিজের ফ্রি Gemini key সংরক্ষণ করুন, অথবা কপি-পেস্ট পদ্ধতি ব্যবহার করুন।'));
    }
    return TTS.withKeyFailover('gemini', null, function (entry) {
      var chain = Promise.reject(new Error('শুরু'));
      GEMINI_MODELS.forEach(function (model) {
        chain = chain.catch(function () {
          return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model
            + ':generateContent?key=' + encodeURIComponent(entry.key), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.8, maxOutputTokens: 8192 }
            })
          }).then(function (r) {
            if (!r.ok) {
              return r.text().then(function (t) {
                var msg = 'Gemini (' + r.status + ')';
                try {
                  var j = JSON.parse(t);
                  if (j.error && j.error.message) msg += ': ' + j.error.message;
                } catch (e) {}
                var err = new Error(msg); err.status = r.status;
                throw err;
              });
            }
            return r.json();
          }).then(function (j) {
            var txt = '';
            try {
              txt = j.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('');
            } catch (e) {}
            if (!txt.trim()) throw new Error('Gemini খালি উত্তর দিয়েছে।');
            return txt;
          });
        });
      });
      return chain;
    }, 'Gemini key দেওয়া হয়নি। কথাশিল্পী বা AI Video Maker-এ নিজের ফ্রি Gemini key সংরক্ষণ করুন, অথবা কপি-পেস্ট পদ্ধতি ব্যবহার করুন।');
  }
  function extractJson(text) {
    var s = String(text || '').replace(/```(?:json)?/gi, '').trim();
    var start = s.indexOf('{'), end = s.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try { return JSON.parse(s.slice(start, end + 1)); } catch (e) { return null; }
  }

  /* ================= AI: one-line idea -> series ================= */
  function buildSeriesPrompt(idea) {
    var species = speciesList().map(function (s) { return s.id; }).join(', ');
    var sets = engine() ? engine().SETS.map(function (s) { return s.id; }).join(', ') : '';
    return [
      'তুমি বাংলা কার্টুন সিরিজের পরিকল্পনাকারী। নিচের এক লাইনের আইডিয়া থেকে একটি পারিবারিক, পরিষ্কার-হাসির কার্টুন সিরিজ বানাও।',
      'আইডিয়া: ' + String(idea || '').slice(0, 500),
      '',
      'শুধু JSON দাও, অন্য কিছু নয়। ফরম্যাট:',
      '{"name":"সিরিজের নাম","channelName":"চ্যানেলের নাম","description":"২ লাইনের বর্ণনা","color":"#7c3aed",',
      '"cast":[{"name":"নাম","species":"human","outfit":"panjabi-topi","color":"#0d9488","color3":"#f59e0b","build":"medium","walkStyle":"normal","headwear":"none","heldItem":"none","eyeStyle":"round","beardStyle":"none","personality":"স্বভাব","dialect":"standard","voiceDesc":"গলার বর্ণনা"}],',
      '"sets":[{"name":"সেটের নাম","set":"village-home-interior","timeOfDay":"day","setColors":{"wall":"","floor":"","accent":"#0d9488"}}]}',
      '',
      'নিয়ম: cast ৩-৫ জন; species এই তালিকা থেকে: ' + species + '।',
      'outfit উদাহরণ: hijab, burqa, panjabi-topi, panjabi, sari, salwar-kameez, shirt-pants, tshirt-pants, frock, king, queen, fairy, wizard, doctor-coat, farmer।',
      'build: thin/medium/chubby; walkStyle: normal/hurried/hopping/proud/slow/sneaky/with-stick;',
      'headwear: none/hijab/burqa/tupi/pagri/cap/crown/flower; heldItem: none/bag/camera/stick/phone/book/umbrella/basket;',
      'dialect: ' + DIALECTS37.map(function (d) { return d.id; }).join('/') + '।',
      sets ? 'set এই তালিকা থেকে: ' + sets + '।' : '',
      'মুসলিম পরিবারের চরিত্র হলে শালীন পোশাক (হিজাব/বোরকা/পাঞ্জাবি+টুপি) দাও। অশ্লীলতা, ধর্ম নিয়ে ঠাট্টা, হারাম কিছু নয়।'
    ].join('\n');
  }
  function parseSeriesAnswer(text) {
    var j = extractJson(text);
    if (!j || !Array.isArray(j.cast) || !j.cast.length) return null;
    return normalizeSeries({
      id: uid('series'), name: j.name, channelName: j.channelName,
      description: j.description, color: j.color,
      cast: j.cast, sets: Array.isArray(j.sets) ? j.sets : [], episodes: []
    });
  }

  /* ================= episode: prompt / parse / template / sample ================= */
  function castPromptLines(series) {
    return series.cast.map(function (c) {
      var sp = speciesList().filter(function (s) { return s.id === c.species; })[0];
      return '- ' + c.name + ' (' + (sp ? sp.label : c.species)
        + ', পোশাক: ' + c.outfit + ', রঙ: ' + c.color
        + (c.headwear !== 'none' ? ', মাথায়: ' + c.headwear : '')
        + ') স্বভাব: ' + (c.personality || 'সাধারণ')
        + ' | ভাষা: ' + dialectById(c.dialect).label + ' — ' + dialectById(c.dialect).note
        + ' | গলা: ' + (c.voiceDesc || 'সাধারণ');
    }).join('\n');
  }
  function setPromptLines(series) {
    if (!series.sets.length) return '- village-home-interior (ঘরের ভেতর)';
    return series.sets.map(function (s) {
      return '- ' + s.name + ' [set id: ' + s.set + ', সময়: ' + s.timeOfDay + ']';
    }).join('\n');
  }
  function buildEpisodePrompt(series, idea, format) {
    var isWide = format === '16:9';
    return [
      'তুমি বাংলা কার্টুন সিরিজ "' + series.name + '"-এর পর্ব লেখক।',
      series.channelName ? 'চ্যানেল: ' + series.channelName : '',
      series.description ? 'সিরিজের বর্ণনা: ' + series.description : '',
      '',
      'স্থায়ী কাস্ট (প্রতিটি পর্বে একই চরিত্র, একই স্বভাব, একই ভাষা — বদলাবে না):',
      castPromptLines(series),
      '',
      'স্থায়ী সেট (শুধু এগুলোই ব্যবহার করো):',
      setPromptLines(series),
      '',
      'এই পর্বের আইডিয়া: ' + String(idea || 'মজার একটি ছোট ঘটনা').slice(0, 500),
      'ফরম্যাট: ' + (isWide ? '16:9, ২-৪ মিনিট, ১০-১৬টি দৃশ্য' : '9:16, ৪০-৭৫ সেকেন্ড, ৫-৮টি দৃশ্য') + '।',
      '',
      'শুধু JSON দাও, অন্য কিছু নয়। ফরম্যাট:',
      '{"title":"পর্বের শিরোনাম","scenes":[{"set":"সেটের নাম অথবা set id","timeOfDay":"day","narration":"কথকের লাইন (খালি রাখা যায়)","dialogue":[{"speaker":"কাস্টের নাম","text":"সংলাপ"}]}]}',
      '',
      'নিয়ম: প্রতিটি দৃশ্যে ১-৩টি সংলাপ; speaker শুধু উপরের কাস্টের নাম; প্রতিটি চরিত্রের সংলাপ তার নিজের ভাষা/উপভাষা ও স্বভাব অনুযায়ী লেখো;',
      'পরিবার-বান্ধব পরিষ্কার হাসি; অশ্লীলতা, ধর্ম নিয়ে ঠাট্টা, হারাম কিছু নয়; শেষে ছোট্ট সুন্দর শিক্ষা বা মজার মোড়।'
    ].filter(Boolean).join('\n');
  }
  function sceneDuration(scene) {
    var chars = (scene.narration || '').length
      + (scene.dialogue || []).reduce(function (s, d) { return s + d.text.length; }, 0);
    return clamp(Math.round((chars / 11) * 10) / 10, 2.5, 9);
  }
  function buildScenesFromPlan(series, planScenes) {
    var castByName = {};
    series.cast.forEach(function (c) { castByName[c.name] = c; });
    var cameras = ['zoom-in', 'static', 'pan-right', 'zoom-out', 'pan-left'];
    return (planScenes || []).slice(0, 20).map(function (ps, idx) {
      ps = ps || {};
      var setDef = series.sets.filter(function (s) {
        return s.name === ps.set || s.set === ps.set;
      })[0] || series.sets[0] || null;
      var dialogue = (Array.isArray(ps.dialogue) ? ps.dialogue : [])
        .filter(function (d) { return d && d.text && castByName[d.speaker]; })
        .slice(0, 4)
        .map(function (d) { return { speaker: d.speaker, text: String(d.text).slice(0, 300) }; });
      var names = [];
      dialogue.forEach(function (d) { if (names.indexOf(d.speaker) < 0) names.push(d.speaker); });
      if (!names.length) names = series.cast.slice(0, 2).map(function (c) { return c.name; });
      var characters = names.slice(0, 5).map(function (name, i) {
        var ch = clone(castByName[name]);
        var first = dialogue.filter(function (d) { return d.speaker === name; })[0];
        ch.expression = first && /[!！]$/.test(first.text.trim()) ? 'happy' : 'neutral';
        ch.action = first ? 'talk' : 'idle';
        ch.pose = 'stand';
        ch.x = names.length <= 1 ? 0.5
          : 0.22 + 0.56 * i / Math.max(1, Math.min(names.length, 5) - 1);
        ch.flip = i % 2 === 1;
        return ch;
      });
      var scene = {
        duration: 4,
        set: setDef ? setDef.set : 'village-home-interior',
        timeOfDay: ['day', 'evening', 'night'].indexOf(ps.timeOfDay) >= 0
          ? ps.timeOfDay : (setDef ? setDef.timeOfDay : 'day'),
        camera: cameras[idx % cameras.length],
        characters: characters,
        dialogue: dialogue,
        narration: String(ps.narration || '').slice(0, 400),
        subtitle: true, captionText: '', captionColor: '#ffffff',
        captionSize: 1, captionBg: true, sfx: '',
        customSetName: setDef ? setDef.name : '',
        setColors: setDef ? clone(setDef.setColors) : null
      };
      scene.duration = sceneDuration(scene);
      return scene;
    }).filter(function (sc) { return sc.dialogue.length || sc.narration; });
  }
  function scriptFromScenes(series, scenes) {
    var lines = [];
    scenes.forEach(function (sc) {
      var setName = sc.customSetName || sc.set;
      lines.push('[দৃশ্য: ' + setName + (sc.timeOfDay === 'night' ? ', রাত'
        : sc.timeOfDay === 'evening' ? ', সন্ধ্যা' : ', দিন') + ']');
      if (sc.narration) lines.push(sc.narration);
      sc.dialogue.forEach(function (d) { lines.push('[চরিত্র: ' + d.speaker + '] ' + d.text); });
      lines.push('');
    });
    return lines.join('\n').trim();
  }
  function parseEpisodeAnswer(text, series, format) {
    var j = extractJson(text);
    if (!j || !Array.isArray(j.scenes) || !j.scenes.length) return null;
    var scenes = buildScenesFromPlan(series, j.scenes);
    if (!scenes.length) return null;
    return {
      title: String(j.title || 'নতুন পর্ব').slice(0, 120),
      scenes: scenes, script: scriptFromScenes(series, scenes), format: format
    };
  }
  /* Local template fallback — no AI needed, uses the real cast/sets. */
  function templateEpisode(series, idea, format) {
    var cast = series.cast.length ? series.cast : [normalizeCast37({ name: 'রফিক' })];
    var a = cast[0], b = cast[1] || cast[0], c = cast[2] || b;
    var setName = function (i) {
      return series.sets.length ? series.sets[i % series.sets.length].name : 'ঘরের ভেতর';
    };
    var topic = String(idea || 'আজকের মজার ঘটনা').slice(0, 120);
    var plan = [
      { set: setName(0), narration: 'আজকের গল্প: ' + topic + '।',
        dialogue: [{ speaker: a.name, text: 'শোনো শোনো, আজ একটা দারুণ ব্যাপার ঘটেছে!' }] },
      { set: setName(0), dialogue: [
        { speaker: b.name, text: 'কী ব্যাপার? তোমার মুখ দেখেই বুঝছি কিছু একটা হয়েছে।' },
        { speaker: a.name, text: 'আরে, ' + topic + ' — এই নিয়েই তো সব ঝামেলা!' }] },
      { set: setName(1), dialogue: [
        { speaker: c.name, text: 'আমি একটা বুদ্ধি দিই? আগে সবাই মিলে ভাবি।' },
        { speaker: b.name, text: 'ঠিক বলেছো। তাড়াহুড়ো করলেই ভুল হয়।' }] },
      { set: setName(1), dialogue: [
        { speaker: a.name, text: 'তাহলে ঠিক হলো — সবাই মিলে কাজটা করবো!' },
        { speaker: c.name, text: 'হ্যাঁ! একসাথে করলে কঠিন কাজও সহজ।' }] },
      { set: setName(2), narration: 'শেষে সবাই মিলে হাসতে হাসতে কাজটা শেষ করলো।',
        dialogue: [{ speaker: b.name, text: 'দেখলে তো, মিলেমিশে করলেই সব হয়!' }] }
    ];
    if (format === '16:9') {
      plan.splice(3, 0,
        { set: setName(2), dialogue: [
          { speaker: b.name, text: 'একটু দাঁড়াও, আগে চা খেয়ে নিই, তারপর ভাবি।' },
          { speaker: a.name, text: 'চা! এই একটা কথায় আমি সবসময় রাজি।' }] },
        { set: setName(0), dialogue: [
          { speaker: c.name, text: 'চা শেষ। এবার আসল কাজে নামি সবাই।' }] });
    }
    var scenes = buildScenesFromPlan(series, plan);
    return {
      title: topic.slice(0, 60) || 'নতুন পর্ব',
      scenes: scenes, script: scriptFromScenes(series, scenes), format: format
    };
  }
  /* Original sample episode — playable with no AI at all. */
  function sampleEpisode(series, format) {
    var cast = series.cast.length ? series.cast : [normalizeCast37({ name: 'রফিক' })];
    var a = cast[0], b = cast[1] || cast[0], c = cast[2] || b;
    var setName = function (i) {
      return series.sets.length ? series.sets[i % series.sets.length].name : 'ঘরের ভেতর';
    };
    var plan = [
      { set: setName(0), narration: 'এক সকালে ' + a.name + ' ঘুম থেকে উঠে দেখলো, তার প্রিয় জিনিসটা নেই!',
        dialogue: [{ speaker: a.name, text: 'আরে! আমার জিনিসটা গেল কোথায়? কাল রাতেও তো এখানেই ছিল!' }] },
      { set: setName(0), dialogue: [
        { speaker: b.name, text: 'আবার হারিয়েছো? তুমি জিনিস রাখো এক জায়গায়, খোঁজো আরেক জায়গায়!' },
        { speaker: a.name, text: 'হাসবে না বলছি! সবাই মিলে খুঁজতে হবে এখন।' }] },
      { set: setName(1), dialogue: [
        { speaker: c.name, text: 'আমি দেখেছি! কাল তুমি নিজেই ওটা সরিয়ে রেখেছিলে, যাতে হারিয়ে না যায়!' },
        { speaker: a.name, text: 'কী! নিজেই লুকিয়ে নিজেই খুঁজছি?' }] },
      { set: setName(1), narration: 'সবাই হেসে ফেললো। ' + a.name + 'ও হাসতে হাসতে মাথা চুলকালো।',
        dialogue: [{ speaker: b.name, text: 'শিক্ষা হলো — জিনিস লুকানোর আগে মনে রাখতে হয় কোথায় লুকালে!' }] },
      { set: setName(2), dialogue: [
        { speaker: a.name, text: 'ঠিক আছে, আজ থেকে সব জিনিসের একটা করে নির্দিষ্ট জায়গা থাকবে।' },
        { speaker: c.name, text: 'আর সেই জায়গাটা আমরাও জানবো, যাতে আবার খুঁজতে না হয়!' }] }
    ];
    var scenes = buildScenesFromPlan(series, plan);
    return {
      title: 'হারানো জিনিসের রহস্য (নমুনা পর্ব)',
      scenes: scenes, script: scriptFromScenes(series, scenes),
      format: format || '9:16'
    };
  }
  function episodeSeed(series, ep, format) {
    var total = ep.scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    return {
      name: series.name + ' — ' + ep.title,
      title: ep.title,
      format: format,
      length: Math.round(total),
      dialect: 'sohoj-bangla',
      idea: ep.idea || '',
      script: ep.script,
      cast: series.cast.map(function (c) { return clone(c); }),
      scenes: clone(ep.scenes),
      seriesId: series.id,
      seriesName: series.name,
      channelName: series.channelName || ''
    };
  }

  /* ================= series UI (mounted in CS2 + Magic home) ================= */
  var cssDone = false;
  function injectCss() {
    if (cssDone || typeof document === 'undefined') return;
    cssDone = true;
    var st = document.createElement('style');
    st.id = 'p37-css';
    st.textContent = [
      '.p37{font-size:14px;line-height:1.55}',
      '.p37 h3{margin:0 0 6px;font-size:16px}',
      '.p37 h4{margin:16px 0 6px;font-size:14.5px}',
      '.p37 .p37-muted{opacity:.78;font-size:13px;margin:4px 0}',
      '.p37 .p37-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}',
      '.p37 .p37-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0}',
      '.p37 label{display:block;font-weight:600;margin:8px 0 3px;font-size:13.5px}',
      '.p37 input[type=text],.p37 select,.p37 textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid rgba(128,140,160,.55);background:transparent;color:inherit;font:inherit;font-size:14px}',
      '.p37 textarea{min-height:64px;resize:vertical}',
      '.p37 input[type=color]{width:52px;height:38px;border:1px solid rgba(128,140,160,.55);border-radius:9px;background:transparent;padding:2px;cursor:pointer}',
      '.p37 input[type=range]{width:100%}',
      '.p37 .p37-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;background:linear-gradient(135deg,#7c3aed,#0d9488);color:#fff}',
      '.p37 .p37-btn.ghost{background:transparent;color:inherit;border:1.5px solid rgba(128,140,160,.7)}',
      '.p37 .p37-btn.red{background:#dc2626;color:#fff}',
      '.p37 .p37-btn.sm{padding:6px 11px;font-size:13px}',
      '.p37 .p37-btn:disabled{opacity:.5;cursor:wait}',
      '.p37 .p37-status{margin:8px 0;font-size:13.5px;min-height:1.2em}',
      '.p37 .p37-status.ok{color:#059669}.p37 .p37-status.err{color:#dc2626}.p37 .p37-status.busy{color:#d97706}',
      '.p37 .p37-card{border:1px solid rgba(128,140,160,.45);border-radius:14px;padding:12px;margin:10px 0}',
      '.p37 .p37-presets{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:8px 0}',
      '.p37 .p37-preset{text-align:left;border:1.5px solid rgba(128,140,160,.5);border-radius:14px;padding:12px;background:transparent;color:inherit;font:inherit;cursor:pointer}',
      '.p37 .p37-preset:hover{border-color:#0d9488}',
      '.p37 .p37-preset .big{font-size:26px;display:block}',
      '.p37 .p37-cast{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}',
      '.p37 .p37-castcell{text-align:center;border:1.5px solid rgba(128,140,160,.5);border-radius:14px;padding:8px;width:104px;background:transparent;color:inherit;font:inherit;cursor:pointer}',
      '.p37 .p37-castcell.on{border-color:#7c3aed;box-shadow:0 0 0 2px rgba(124,58,237,.4)}',
      '.p37 .p37-castcell canvas{width:80px;height:100px;display:block;margin:0 auto}',
      '.p37 .p37-swatches{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:6px 0}',
      '.p37 .p37-sw{width:32px;height:32px;border-radius:10px;border:2px solid rgba(128,140,160,.6);cursor:pointer;padding:0}',
      '.p37 .p37-sw.on{border-color:#fff;box-shadow:0 0 0 2px #7c3aed}',
      '.p37 .p37-check{display:flex;gap:7px;align-items:center;font-weight:600;cursor:pointer;margin:6px 0}',
      '.p37 .p37-ep{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border:1px solid rgba(128,140,160,.4);border-radius:11px;padding:8px 11px;margin:6px 0}',
      '.p37 .p37-dot{width:14px;height:14px;border-radius:50%;flex:none;border:2px solid rgba(255,255,255,.8);box-shadow:0 0 0 1px rgba(0,0,0,.25)}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function mountSeriesUI(el, adapter) {
    if (!el) return null;
    injectCss();
    adapter = adapter || {};
    var state = {
      seriesId: '', charId: '', pose: 'front', poseT: 0.6, anim: null,
      epFormat: '9:16'
    };
    el.innerHTML =
      '<div class="p37">'
      + '<h3>📺 সিরিজ / কাস্ট / এপিসোড বিল্ডার</h3>'
      + '<p class="p37-muted">একবার সিরিজ বানালে চরিত্র, পোশাক, গলা আর সেট প্রতিটি পর্বে একই থাকবে। '
      + 'সিরিজ কার্টুন স্টুডিও ২ ও ম্যাজিক স্টুডিও — দুটোতেই একই দেখাবে (এই ব্রাউজারেই সংরক্ষিত)।</p>'
      + '<div data-p37="list"></div>'
      + '<h4>✨ রেডি কাস্ট দিয়ে এক ক্লিকে সিরিজ</h4>'
      + '<div class="p37-presets" data-p37="presets"></div>'
      + '<h4>➕ নতুন সিরিজ</h4>'
      + '<div class="p37-grid"><div><label>এক লাইনে আইডিয়া (AI সিরিজ বানাবে)</label>'
      + '<input type="text" data-p37="idea" placeholder="যেমন: গ্রামের চায়ের দোকানে দুই বন্ধুর মজার আড্ডা"></div></div>'
      + '<div class="p37-row">'
      + '<button type="button" class="p37-btn" data-p37="aiSeries">✨ Gemini দিয়ে বানান (নিজের ফ্রি key)</button>'
      + '<button type="button" class="p37-btn ghost" data-p37="copySeriesPrompt">📋 প্রম্পট কপি (Claude/ChatGPT)</button>'
      + '<button type="button" class="p37-btn ghost" data-p37="manualSeries">✍️ নিজে বানান</button></div>'
      + '<label>AI-এর JSON উত্তর এখানে পেস্ট করুন</label>'
      + '<textarea data-p37="pasteSeries" placeholder="কপি-পেস্ট পদ্ধতিতে পাওয়া JSON এখানে বসান"></textarea>'
      + '<div class="p37-row"><button type="button" class="p37-btn ghost sm" data-p37="applySeriesPaste">পেস্ট করা উত্তর থেকে সিরিজ বানান</button></div>'
      + '<div class="p37-status" data-p37="status"></div>'
      + '<div data-p37="editor"></div>'
      + '</div>';
    function q(name) { return el.querySelector('[data-p37="' + name + '"]'); }
    function setStatus(msg, kind) {
      var s = q('status');
      s.textContent = msg || '';
      s.className = 'p37-status' + (kind ? ' ' + kind : '');
      if (adapter.status) adapter.status(msg, kind);
    }
    function current() { return state.seriesId ? getSeries(state.seriesId) : null; }

    function renderPresets() {
      q('presets').innerHTML = SERIES_PRESETS.map(function (p) {
        return '<button type="button" class="p37-preset" data-preset="' + p.id + '">'
          + '<span class="big">' + p.icon + '</span><b>' + esc(p.label) + '</b>'
          + '<span class="p37-muted" style="display:block">' + esc(p.desc) + '</span>'
          + '<span class="p37-muted">' + bnNum(p.cast.length) + 'টি চরিত্র • '
          + bnNum(p.sets.length) + 'টি সেট</span></button>';
      }).join('');
      q('presets').querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = seriesFromPreset(btn.getAttribute('data-preset'));
          if (!s) return;
          var saved = saveSeries(s);
          if (!saved) { setStatus('সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে।', 'err'); return; }
          state.seriesId = saved.id;
          state.charId = saved.cast[0] ? saved.cast[0].id : '';
          renderAll();
          setStatus('✅ “' + saved.name + '” সিরিজ তৈরি — কাস্ট আর সেট সাজানো আছে। নিচে পর্ব বানান।', 'ok');
        });
      });
    }
    function renderList() {
      var list = listSeries();
      if (!list.length) {
        q('list').innerHTML = '<p class="p37-muted">এখনো কোনো সিরিজ নেই — নিচের রেডি কাস্ট থেকে শুরু করুন।</p>';
        return;
      }
      q('list').innerHTML = '<h4>আমার সিরিজ (' + bnNum(list.length) + 'টি)</h4>'
        + list.map(function (s) {
          var face = s.cast.filter(function (c) { return c.id === s.faceCharId; })[0];
          return '<div class="p37-ep"><span class="p37-dot" style="background:' + esc(s.color) + '"></span>'
            + '<b>' + esc(s.name) + '</b>'
            + (s.channelName ? '<span class="p37-muted">' + esc(s.channelName) + '</span>' : '')
            + '<span class="p37-muted">' + bnNum(s.cast.length) + ' চরিত্র • '
            + bnNum(s.sets.length) + ' সেট • ' + bnNum(s.episodes.length) + ' পর্ব'
            + (face ? ' • মুখ: ' + esc(face.name) : '') + '</span>'
            + '<span style="flex:1"></span>'
            + '<button type="button" class="p37-btn sm' + (s.id === state.seriesId ? '' : ' ghost')
            + '" data-open="' + s.id + '">' + (s.id === state.seriesId ? 'খোলা আছে' : 'খুলুন') + '</button>'
            + '<button type="button" class="p37-btn sm red" data-del="' + s.id + '">মুছুন</button></div>';
        }).join('');
      q('list').querySelectorAll('[data-open]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.seriesId = btn.getAttribute('data-open');
          var s = current();
          state.charId = s && s.cast[0] ? s.cast[0].id : '';
          renderAll();
        });
      });
      q('list').querySelectorAll('[data-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var s = getSeries(btn.getAttribute('data-del'));
          if (!window.confirm('“' + (s ? s.name : 'সিরিজ') + '” সিরিজটি মুছে ফেলবেন? তৈরি করা পর্বের প্রজেক্টগুলো থাকবে, শুধু সিরিজের তালিকা মুছবে।')) return;
          deleteSeries(btn.getAttribute('data-del'));
          if (state.seriesId === btn.getAttribute('data-del')) state.seriesId = '';
          renderAll();
          setStatus('🗑 সিরিজ মোছা হয়েছে।', 'ok');
        });
      });
    }

    function options(list, selected, labelFn) {
      return list.map(function (item) {
        var v = typeof item === 'string' ? item : item.id;
        var label = labelFn ? labelFn(item) : (item.label || item.id);
        return '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '')
          + '>' + esc(label) + '</option>';
      }).join('');
    }
    function drawCharPreview(canvas, ch, pose, t) {
      var e = engine();
      if (!e || !canvas) return;
      var raw = clone(ch);
      raw.x = 0.5;
      if (pose === 'walk') { raw.action = 'walk'; raw.pose = 'walk'; }
      else if (pose === 'talk') { raw.action = 'talk'; raw.pose = 'stand'; }
      else if (pose === 'wave') { raw.action = 'wave'; raw.pose = 'wave'; }
      else if (pose === 'happy') { raw.action = 'laugh'; raw.expression = 'happy'; }
      else { raw.action = 'idle'; raw.pose = 'stand'; }
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#1e293b'); grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
      var draw = clone(raw);
      draw.scale = (typeof draw.scale === 'number' ? draw.scale : 1) * 1.8;
      e.drawCharacterAt(ctx, canvas.width, canvas.height, canvas.height * 0.88,
        draw, t, { speaking: pose === 'talk', progress: pose === 'walk' ? 0.5 : undefined });
    }

    function renderEditor() {
      var box = q('editor');
      var s = current();
      if (state.anim) { cancelAnimationFrame(state.anim); state.anim = null; }
      if (!s) { box.innerHTML = ''; return; }
      var e = engine();
      var outfits = e ? e.OUTFITS : [{ id: 'panjabi-topi', label: 'পাঞ্জাবি + টুপি' }];
      var hairs = e ? e.HAIRSTYLES.map(function (h) { return { id: h, label: h }; }) : [];
      var ch = s.cast.filter(function (c) { return c.id === state.charId; })[0] || s.cast[0];
      if (ch) state.charId = ch.id;
      var html = '<div class="p37-card"><h4 style="margin-top:0">🎬 সিরিজ: ' + esc(s.name) + '</h4>'
        + '<div class="p37-grid">'
        + '<div><label>সিরিজের নাম</label><input type="text" data-f="name" value="' + esc(s.name) + '"></div>'
        + '<div><label>চ্যানেলের নাম</label><input type="text" data-f="channelName" value="' + esc(s.channelName) + '" placeholder="যেমন: মজার ধামাকা"></div>'
        + '<div><label>চ্যানেলের মুখ (প্রধান চরিত্র)</label><select data-f="faceCharId">'
        + s.cast.map(function (c) {
          return '<option value="' + c.id + '"' + (c.id === s.faceCharId ? ' selected' : '')
            + '>' + esc(c.name) + '</option>';
        }).join('') + '</select></div>'
        + '</div>'
        + '<label>বর্ণনা</label><textarea data-f="description">' + esc(s.description) + '</textarea>'
        + '<label>সিরিজের রঙ</label><div class="p37-swatches">'
        + SERIES_COLORS.map(function (c) {
          return '<button type="button" class="p37-sw' + (c === s.color ? ' on' : '')
            + '" data-color="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>';
        }).join('')
        + '<input type="color" data-f="color" value="' + esc(s.color) + '" title="নিজের রঙ"></div>'
        + '<h4>🧑‍🤝‍🧑 কাস্ট (' + bnNum(s.cast.length) + ' জন)</h4>'
        + '<div class="p37-cast">'
        + s.cast.map(function (c) {
          return '<button type="button" class="p37-castcell' + (ch && c.id === ch.id ? ' on' : '')
            + '" data-char="' + c.id + '"><canvas width="160" height="200" data-thumb="' + c.id
            + '"></canvas><b>' + esc(c.name) + '</b></button>';
        }).join('')
        + '</div>'
        + '<div class="p37-row"><button type="button" class="p37-btn ghost sm" data-act="addChar">➕ চরিত্র যোগ করুন</button>'
        + (ch ? '<button type="button" class="p37-btn ghost sm" data-act="dupChar">⧉ কপি করুন</button>'
          + '<button type="button" class="p37-btn red sm" data-act="delChar">🗑 এই চরিত্র মুছুন</button>' : '')
        + '</div>';
      if (ch) {
        html += '<div class="p37-grid" style="grid-template-columns:200px 1fr">'
          + '<div><canvas data-p37="charPreview" width="240" height="300" style="width:100%;max-width:200px;border-radius:14px;border:1px solid rgba(128,140,160,.5)"></canvas>'
          + '<div class="p37-row">'
          + [['front', 'সামনে'], ['walk', 'হাঁটা'], ['talk', 'কথা'], ['wave', 'হাত নাড়া'], ['happy', 'খুশি']]
            .map(function (p) {
              return '<button type="button" class="p37-btn sm' + (state.pose === p[0] ? '' : ' ghost')
                + '" data-pose="' + p[0] + '">' + p[1] + '</button>';
            }).join('')
          + '</div></div>'
          + '<div>'
          + '<div class="p37-grid">'
          + '<div><label>নাম</label><input type="text" data-c="name" value="' + esc(ch.name) + '"></div>'
          + '<div><label>প্রজাতি</label><select data-c="species">' + options(speciesList(), ch.species) + '</select></div>'
          + '<div><label>পোশাক</label><select data-c="outfit">' + options(outfits, ch.outfit) + '</select></div>'
          + '<div><label>বয়স</label><select data-c="agePreset">' + options(AGE_PRESETS, ch.agePreset) + '</select></div>'
          + '<div><label>গড়ন</label><select data-c="build">'
          + options([{ id: 'thin', label: 'চিকন' }, { id: 'medium', label: 'মাঝারি' }, { id: 'chubby', label: 'মোটাসোটা' }], ch.build) + '</select></div>'
          + '<div><label>গায়ের রঙ</label><select data-c="skinKey">' + options(SKIN_KEYS, ch.skinKey) + '</select></div>'
          + '<div><label>চোখ</label><select data-c="eyeStyle">'
          + options([{ id: 'round', label: 'গোল' }, { id: 'sleepy', label: 'ঘুমঘুম' }, { id: 'big', label: 'বড়' }], ch.eyeStyle) + '</select></div>'
          + '<div><label>চুল</label><select data-c="hair">' + options(hairs, ch.hair) + '</select></div>'
          + '<div><label>দাড়ি</label><select data-c="beardStyle">'
          + options([{ id: 'none', label: 'দাড়ি নেই' }, { id: 'short', label: 'ছোট দাড়ি' }, { id: 'full', label: 'ভরাট দাড়ি' }, { id: 'long', label: 'লম্বা দাড়ি' }, { id: 'goatee', label: 'থুতনির দাড়ি' }, { id: 'mustache', label: 'শুধু গোঁফ' }], ch.beardStyle) + '</select></div>'
          + '<div><label>মাথার পোশাক</label><select data-c="headwear">'
          + options([{ id: 'none', label: 'কিছু না' }, { id: 'hijab', label: 'হিজাব' }, { id: 'burqa', label: 'বোরকা + হিজাব' }, { id: 'tupi', label: 'টুপি' }, { id: 'pagri', label: 'পাগড়ি' }, { id: 'cap', label: 'ক্যাপ' }, { id: 'crown', label: 'মুকুট' }, { id: 'flower', label: 'ফুলের মালা' }], ch.headwear) + '</select></div>'
          + '<div><label>হাতে যা থাকবে</label><select data-c="heldItem">'
          + options([{ id: 'none', label: 'খালি হাত' }, { id: 'bag', label: 'ব্যাগ' }, { id: 'camera', label: 'ক্যামেরা' }, { id: 'stick', label: 'লাঠি' }, { id: 'phone', label: 'মোবাইল' }, { id: 'book', label: 'বই' }, { id: 'umbrella', label: 'ছাতা' }, { id: 'basket', label: 'ঝুড়ি' }], ch.heldItem) + '</select></div>'
          + '<div><label>হাঁটার স্টাইল</label><select data-c="walkStyle">' + options(WALK_STYLES, ch.walkStyle) + '</select></div>'
          + '<div><label>ভাষা / উপভাষা</label><select data-c="dialect">' + options(DIALECTS37, ch.dialect) + '</select></div>'
          + '</div>'
          + '<label>উচ্চতা: <span data-p37="heightVal">' + bnNum(Math.round(ch.heightScale * 100)) + '%</span></label>'
          + '<input type="range" min="70" max="130" step="1" data-c="heightScale" value="' + Math.round(ch.heightScale * 100) + '">'
          + '<div class="p37-row">'
          + '<span><label>পোশাকের রঙ ১</label><input type="color" data-c="color" value="' + esc(ch.color) + '"></span>'
          + '<span><label>রঙ ২</label><input type="color" data-c="color2" value="' + esc(ch.color2 || '#fbcfe8') + '"></span>'
          + '<span><label>রঙ ৩ (কোমরবন্ধ/অ্যাকসেন্ট)</label><input type="color" data-c="color3" value="' + esc(ch.color3 || '#facc15') + '"></span>'
          + '<span><label>চুলের রঙ</label><input type="color" data-c="hairColor" value="' + esc(ch.hairColor || '#2b2118') + '"></span>'
          + '</div>'
          + '<div class="p37-row">'
          + '<label class="p37-check"><input type="checkbox" data-c="glasses"' + (ch.glasses ? ' checked' : '') + '> চশমা</label>'
          + '<label class="p37-check"><input type="checkbox" data-c="blush"' + (ch.blush ? ' checked' : '') + '> গালে লালচে ভাব (ব্লাশ)</label>'
          + '</div>'
          + '<label>স্বভাব / ব্যক্তিত্ব (AI স্ক্রিপ্টে যাবে)</label>'
          + '<textarea data-c="personality" placeholder="যেমন: ভালো মানুষ, কিন্তু পাঁচ মিনিট বললে তিন ঘণ্টা লাগে">' + esc(ch.personality) + '</textarea>'
          + '<label>গলার বর্ণনা (ভয়েস বাছতে সাহায্য করবে)</label>'
          + '<input type="text" data-c="voiceDesc" value="' + esc(ch.voiceDesc) + '" placeholder="যেমন: ভারী, রাজকীয় গলা">'
          + '</div></div>';
      }
      /* sets */
      html += '<h4>🏠 সেট (' + bnNum(s.sets.length) + 'টি) — ৬০টি তৈরি সেট থেকে বাছুন, রঙ বদলান</h4>'
        + s.sets.map(function (st, i) {
          return '<div class="p37-card" style="margin:8px 0"><div class="p37-grid">'
            + '<div><label>সেটের নাম</label><input type="text" data-set="' + i + '" data-sf="name" value="' + esc(st.name) + '"></div>'
            + '<div><label>তৈরি সেট</label><select data-set="' + i + '" data-sf="set">'
            + (e ? options(e.SETS, st.set) : '') + '</select></div>'
            + '<div><label>সময়</label><select data-set="' + i + '" data-sf="timeOfDay">'
            + options([{ id: 'day', label: 'দিন' }, { id: 'evening', label: 'সন্ধ্যা' }, { id: 'night', label: 'রাত' }], st.timeOfDay)
            + '</select></div></div>'
            + '<div class="p37-row">'
            + '<span><label>দেয়ালের রঙ</label><input type="color" data-set="' + i + '" data-sf="wall" value="' + esc(st.setColors.wall || '#fde68a') + '"></span>'
            + '<span><label>মেঝের রঙ</label><input type="color" data-set="' + i + '" data-sf="floor" value="' + esc(st.setColors.floor || '#92400e') + '"></span>'
            + '<span><label>অ্যাকসেন্ট রঙ</label><input type="color" data-set="' + i + '" data-sf="accent" value="' + esc(st.setColors.accent || '#0d9488') + '"></span>'
            + '<button type="button" class="p37-btn ghost sm" data-setclear="' + i + '">রঙ মুছুন (আসল সেট)</button>'
            + '<button type="button" class="p37-btn red sm" data-setdel="' + i + '">সেট মুছুন</button>'
            + '</div></div>';
        }).join('')
        + '<div class="p37-row"><button type="button" class="p37-btn ghost sm" data-act="addSet">➕ সেট যোগ করুন</button></div>';
      /* episodes */
      html += '<h4>🎞 নতুন পর্ব</h4>'
        + '<label>পর্বের আইডিয়া</label>'
        + '<input type="text" data-p37="epIdea" placeholder="যেমন: বাজারে গিয়ে লিস্ট ভুলে যাওয়া">'
        + '<div class="p37-row" role="group" aria-label="ফরম্যাট">'
        + '<button type="button" class="p37-btn sm' + (state.epFormat === '9:16' ? '' : ' ghost') + '" data-epformat="9:16">📱 9:16 (৪০–৭৫ সেকেন্ড)</button>'
        + '<button type="button" class="p37-btn sm' + (state.epFormat === '16:9' ? '' : ' ghost') + '" data-epformat="16:9">🖥 16:9 (২–৪ মিনিট)</button>'
        + '</div>'
        + '<div class="p37-row">'
        + '<button type="button" class="p37-btn" data-act="epGemini">✨ Gemini দিয়ে পর্ব বানান (নিজের ফ্রি key)</button>'
        + '<button type="button" class="p37-btn ghost" data-act="epCopyPrompt">📋 প্রম্পট কপি</button>'
        + '<button type="button" class="p37-btn ghost" data-act="epTemplate">🧩 টেমপ্লেট দিয়ে বানান (AI ছাড়া)</button>'
        + '<button type="button" class="p37-btn ghost" data-act="epSample">▶ নমুনা পর্ব চালান</button>'
        + '</div>'
        + '<label>AI-এর JSON উত্তর এখানে পেস্ট করুন</label>'
        + '<textarea data-p37="epPaste" placeholder="কপি-পেস্ট পদ্ধতিতে পাওয়া JSON এখানে বসান"></textarea>'
        + '<div class="p37-row"><button type="button" class="p37-btn ghost sm" data-act="epApplyPaste">পেস্ট করা উত্তর থেকে পর্ব বানান</button></div>'
        + '<p class="p37-muted">পর্ব তৈরি হলে এই অ্যাপের এডিটরেই খুলবে — একই চরিত্র, পোশাক, ভাষা আর সেট নিয়ে। ভয়েস ও রেন্ডার আগের মতোই।</p>'
        + '<h4>📚 পর্বের তালিকা (' + bnNum(s.episodes.length) + 'টি)</h4>'
        + (s.episodes.length ? s.episodes.slice().sort(function (x, y) { return x.no - y.no; })
          .map(function (ep) {
            return '<div class="p37-ep"><b>পর্ব ' + bnNum(ep.no) + '</b><span>' + esc(ep.title) + '</span>'
              + '<span class="p37-muted">' + ep.format + ' • ' + (ep.app === 'magic' ? 'ম্যাজিক স্টুডিও' : 'কার্টুন স্টুডিও ২') + '</span>'
              + '<span style="flex:1"></span>'
              + (ep.projectId
                ? '<a class="p37-btn sm ghost" style="text-decoration:none" href="'
                  + (ep.app === 'magic' ? '../magic-studio/magic-studio.html?project='
                    : '../cartoon-studio-2/cartoon-studio-2.html?project=')
                  + encodeURIComponent(ep.projectId) + '">প্রজেক্ট খুলুন</a>'
                : '<span class="p37-muted">প্রজেক্ট লিংক নেই</span>')
              + '</div>';
          }).join('')
          : '<p class="p37-muted">এখনো কোনো পর্ব নেই — উপরে আইডিয়া দিয়ে প্রথম পর্ব বানান, অথবা নমুনা পর্ব চালিয়ে দেখুন।</p>')
        + '</div>';
      box.innerHTML = html;
      wireEditor(s, ch);
      /* thumbnails */
      box.querySelectorAll('[data-thumb]').forEach(function (cv) {
        var c = s.cast.filter(function (x) { return x.id === cv.getAttribute('data-thumb'); })[0];
        if (c) drawCharPreview(cv, c, 'front', 0.6);
      });
      startPreviewAnim(ch);
    }
    function startPreviewAnim(ch) {
      if (state.anim) { cancelAnimationFrame(state.anim); state.anim = null; }
      var cv = q('editor').querySelector('[data-p37="charPreview"]');
      if (!cv || !ch) return;
      var t0 = performance.now();
      var tick = function (now) {
        if (!document.body.contains(cv)) { state.anim = null; return; }
        drawCharPreview(cv, ch, state.pose, (now - t0) / 1000 + 0.6);
        state.anim = requestAnimationFrame(tick);
      };
      state.anim = requestAnimationFrame(tick);
    }
    function mutate(fn, rerender) {
      var s = current();
      if (!s) return null;
      fn(s);
      var saved = saveSeries(s);
      if (!saved) { setStatus('সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে।', 'err'); return null; }
      if (rerender) renderAll();
      return saved;
    }
    function wireEditor(s, ch) {
      var box = q('editor');
      box.querySelectorAll('[data-f]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var f = inp.getAttribute('data-f');
          mutate(function (ser) { ser[f] = inp.value; }, f === 'color' || f === 'faceCharId');
          if (f === 'name') renderList();
        });
      });
      box.querySelectorAll('[data-color]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          mutate(function (ser) { ser.color = btn.getAttribute('data-color'); }, true);
        });
      });
      box.querySelectorAll('[data-char]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.charId = btn.getAttribute('data-char');
          renderEditor();
        });
      });
      box.querySelectorAll('[data-pose]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.pose = btn.getAttribute('data-pose');
          renderEditor();
        });
      });
      if (ch) {
        box.querySelectorAll('[data-c]').forEach(function (inp) {
          var ev = inp.type === 'range' || inp.type === 'color' ? 'input' : 'change';
          inp.addEventListener(ev, function () {
            var f = inp.getAttribute('data-c');
            var val = inp.type === 'checkbox' ? inp.checked : inp.value;
            if (f === 'heightScale') {
              val = parseInt(inp.value, 10) / 100;
              var hv = box.querySelector('[data-p37="heightVal"]');
              if (hv) hv.textContent = bnNum(inp.value) + '%';
            }
            var saved = mutate(function (ser) {
              var c = ser.cast.filter(function (x) { return x.id === ch.id; })[0];
              if (!c) return;
              c[f] = val;
              if (f === 'species') c.kind = kindForSpecies(val);
              if (f === 'agePreset') {
                var ap = AGE_PRESETS.filter(function (a) { return a.id === val; })[0];
                if (ap) { c.age = ap.age; c.ageStage = ap.ageStage; c.scale = ap.scale; }
              }
              if (f === 'beardStyle') c.beard = val !== 'none';
            }, false);
            if (!saved) return;
            var fresh = saved.cast.filter(function (x) { return x.id === ch.id; })[0];
            if (fresh) {
              Object.assign(ch, fresh);
              startPreviewAnim(ch);
              var thumb = box.querySelector('[data-thumb="' + ch.id + '"]');
              if (thumb) drawCharPreview(thumb, ch, 'front', 0.6);
              if (f === 'name') renderList();
            }
          });
        });
      }
      box.querySelectorAll('[data-set]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var i = parseInt(inp.getAttribute('data-set'), 10);
          var f = inp.getAttribute('data-sf');
          mutate(function (ser) {
            var st = ser.sets[i];
            if (!st) return;
            if (f === 'wall' || f === 'floor' || f === 'accent') st.setColors[f] = inp.value;
            else st[f] = inp.value;
          }, false);
        });
      });
      box.querySelectorAll('[data-setclear]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = parseInt(btn.getAttribute('data-setclear'), 10);
          mutate(function (ser) {
            if (ser.sets[i]) ser.sets[i].setColors = { wall: '', floor: '', accent: '' };
          }, true);
        });
      });
      box.querySelectorAll('[data-setdel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = parseInt(btn.getAttribute('data-setdel'), 10);
          mutate(function (ser) { ser.sets.splice(i, 1); }, true);
        });
      });
      box.querySelectorAll('[data-epformat]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.epFormat = btn.getAttribute('data-epformat');
          renderEditor();
        });
      });
      box.querySelectorAll('[data-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          handleAction(btn.getAttribute('data-act'), btn);
        });
      });
    }
    function createEpisode(ep, idea) {
      var s = current();
      if (!s || !ep || !ep.scenes.length) {
        setStatus('পর্ব তৈরি হয়নি — দৃশ্য পাওয়া যায়নি।', 'err');
        return;
      }
      ep.idea = idea || '';
      var seed = episodeSeed(s, ep, state.epFormat);
      seed.episodeNo = s.episodes.length + 1;
      var projectId = '';
      if (adapter.createEpisode) {
        try { projectId = adapter.createEpisode(seed, s, ep) || ''; }
        catch (err) {
          setStatus('পর্বের প্রজেক্ট খোলা যায়নি: ' + (err.message || err), 'err');
          return;
        }
      }
      mutate(function (ser) {
        ser.episodes.push({
          no: ser.episodes.length + 1, title: ep.title, idea: idea || '',
          format: state.epFormat, app: adapter.app === 'magic' ? 'magic' : 'cs2',
          projectId: projectId, created: Date.now()
        });
      }, true);
      setStatus('✅ পর্ব তৈরি — এডিটরে খুলেছে (' + bnNum(ep.scenes.length)
        + 'টি দৃশ্য, একই কাস্ট ও সেট)। ভয়েস দিয়ে রেন্ডার করুন।', 'ok');
    }
    function handleAction(act, btn) {
      var s = current();
      if (!s) return;
      if (act === 'addChar') {
        var nc = normalizeCast37({ name: 'নতুন চরিত্র ' + bnNum(s.cast.length + 1) });
        mutate(function (ser) { ser.cast.push(nc); }, false);
        state.charId = nc.id;
        renderAll();
      } else if (act === 'dupChar') {
        var src = s.cast.filter(function (c) { return c.id === state.charId; })[0];
        if (!src) return;
        var copy = normalizeCast37(clone(src));
        copy.id = uid('ch'); copy.name = src.name + ' (কপি)';
        mutate(function (ser) { ser.cast.push(copy); }, false);
        state.charId = copy.id;
        renderAll();
      } else if (act === 'delChar') {
        if (s.cast.length <= 1) { setStatus('সিরিজে অন্তত একজন চরিত্র রাখতে হবে।', 'err'); return; }
        var victim = s.cast.filter(function (c) { return c.id === state.charId; })[0];
        if (!window.confirm('“' + (victim ? victim.name : 'চরিত্র') + '” মুছে ফেলবেন? আগের পর্বের প্রজেক্টে তিনি থেকে যাবেন।')) return;
        mutate(function (ser) {
          ser.cast = ser.cast.filter(function (c) { return c.id !== state.charId; });
        }, false);
        var fresh = current();
        state.charId = fresh && fresh.cast[0] ? fresh.cast[0].id : '';
        renderAll();
      } else if (act === 'addSet') {
        mutate(function (ser) {
          ser.sets.push(normalizeSet37({ name: 'নতুন সেট ' + bnNum(ser.sets.length + 1) }));
        }, true);
      } else if (act === 'epSample') {
        createEpisode(sampleEpisode(s, state.epFormat), 'নমুনা পর্ব');
      } else if (act === 'epTemplate') {
        var idea = (q('editor').querySelector('[data-p37="epIdea"]') || {}).value || '';
        createEpisode(templateEpisode(s, idea, state.epFormat), idea);
      } else if (act === 'epCopyPrompt') {
        var idea2 = (q('editor').querySelector('[data-p37="epIdea"]') || {}).value || '';
        copyText(buildEpisodePrompt(s, idea2, state.epFormat), function (ok) {
          setStatus(ok
            ? '📋 প্রম্পট কপি হয়েছে — Claude/ChatGPT/Gemini-তে পেস্ট করুন, JSON উত্তর এনে নিচের বাক্সে বসান।'
            : 'কপি করা যায়নি — আবার চেষ্টা করুন।', ok ? 'ok' : 'err');
        });
      } else if (act === 'epApplyPaste') {
        var txt = (q('editor').querySelector('[data-p37="epPaste"]') || {}).value || '';
        var ep = parseEpisodeAnswer(txt, s, state.epFormat);
        if (!ep) {
          setStatus('JSON উত্তরটি বোঝা যায়নি — পুরো উত্তরটি ( { থেকে } পর্যন্ত ) পেস্ট করুন, speaker যেন কাস্টের নাম হয়।', 'err');
          return;
        }
        var idea3 = (q('editor').querySelector('[data-p37="epIdea"]') || {}).value || '';
        createEpisode(ep, idea3);
      } else if (act === 'epGemini') {
        var idea4 = (q('editor').querySelector('[data-p37="epIdea"]') || {}).value || '';
        btn.disabled = true;
        setStatus('Gemini দিয়ে পর্ব লেখা হচ্ছে (আপনার নিজের ফ্রি key)…', 'busy');
        geminiText(buildEpisodePrompt(s, idea4, state.epFormat)).then(function (text) {
          var ep2 = parseEpisodeAnswer(text, s, state.epFormat);
          if (!ep2) throw new Error('Gemini-র উত্তর থেকে দৃশ্য বানানো যায়নি। আবার চেষ্টা করুন বা টেমপ্লেট ব্যবহার করুন।');
          createEpisode(ep2, idea4);
        }).catch(function (err) {
          setStatus('❌ ' + (err.message || err), 'err');
        }).then(function () { btn.disabled = false; });
      }
    }

    /* create-series actions */
    q('manualSeries').addEventListener('click', function () {
      var s = normalizeSeries({
        id: uid('series'), name: 'আমার সিরিজ', color: '#7c3aed',
        cast: [
          normalizeCast37({ name: 'রফিক', outfit: 'panjabi-topi', color: '#0d9488' }),
          normalizeCast37({ name: 'শিউলি', outfit: 'hijab', color: '#db2777' })
        ],
        sets: [normalizeSet37({ name: 'বাসার ভেতর', set: 'village-home-interior' })],
        episodes: []
      });
      var saved = saveSeries(s);
      if (!saved) { setStatus('সংরক্ষণ করা যায়নি।', 'err'); return; }
      state.seriesId = saved.id;
      state.charId = saved.cast[0].id;
      renderAll();
      setStatus('✅ সিরিজ তৈরি — নাম, কাস্ট আর সেট নিজের মতো সাজান।', 'ok');
    });
    q('copySeriesPrompt').addEventListener('click', function () {
      copyText(buildSeriesPrompt(q('idea').value), function (ok) {
        setStatus(ok
          ? '📋 প্রম্পট কপি হয়েছে — Claude/ChatGPT/Gemini-তে পেস্ট করুন, JSON উত্তর নিচের বাক্সে বসান।'
          : 'কপি করা যায়নি — আবার চেষ্টা করুন।', ok ? 'ok' : 'err');
      });
    });
    q('applySeriesPaste').addEventListener('click', function () {
      var s = parseSeriesAnswer(q('pasteSeries').value);
      if (!s) { setStatus('JSON উত্তরটি বোঝা যায়নি — পুরো উত্তরটি পেস্ট করুন।', 'err'); return; }
      var saved = saveSeries(s);
      if (!saved) { setStatus('সংরক্ষণ করা যায়নি।', 'err'); return; }
      state.seriesId = saved.id;
      state.charId = saved.cast[0] ? saved.cast[0].id : '';
      renderAll();
      setStatus('✅ “' + saved.name + '” সিরিজ তৈরি হয়েছে।', 'ok');
    });
    q('aiSeries').addEventListener('click', function () {
      var btn = q('aiSeries');
      var idea = q('idea').value.trim();
      if (!idea) { setStatus('আগে এক লাইনে আইডিয়া লিখুন।', 'err'); return; }
      btn.disabled = true;
      setStatus('Gemini দিয়ে সিরিজ বানানো হচ্ছে (আপনার নিজের ফ্রি key)…', 'busy');
      geminiText(buildSeriesPrompt(idea)).then(function (text) {
        var s = parseSeriesAnswer(text);
        if (!s) throw new Error('Gemini-র উত্তর থেকে সিরিজ বানানো যায়নি। আবার চেষ্টা করুন।');
        var saved = saveSeries(s);
        if (!saved) throw new Error('সংরক্ষণ করা যায়নি।');
        state.seriesId = saved.id;
        state.charId = saved.cast[0] ? saved.cast[0].id : '';
        renderAll();
        setStatus('✅ “' + saved.name + '” সিরিজ তৈরি — কাস্ট সাজিয়ে পর্ব বানান।', 'ok');
      }).catch(function (err) {
        setStatus('❌ ' + (err.message || err), 'err');
      }).then(function () { btn.disabled = false; });
    });

    function renderAll() { renderList(); renderEditor(); }
    renderPresets();
    var existing = listSeries();
    if (existing.length && !state.seriesId) {
      state.seriesId = existing[0].id;
      state.charId = existing[0].cast[0] ? existing[0].cast[0].id : '';
    }
    renderAll();
    return {
      refresh: renderAll,
      getState: function () { return state; },
      openSeries: function (id) { state.seriesId = id; renderAll(); }
    };
  }

  global.MunajatP37 = {
    LS_SERIES: LS_SERIES,
    speciesList: speciesList, kindForSpecies: kindForSpecies,
    WALK_STYLES: WALK_STYLES, DIALECTS37: DIALECTS37, AGE_PRESETS: AGE_PRESETS,
    SERIES_COLORS: SERIES_COLORS, SERIES_PRESETS: SERIES_PRESETS,
    normalizeCast37: normalizeCast37, charExtras: charExtras,
    normalizeSet37: normalizeSet37, normalizeSeries: normalizeSeries,
    listSeries: listSeries, getSeries: getSeries, saveSeries: saveSeries,
    deleteSeries: deleteSeries, seriesFromPreset: seriesFromPreset,
    buildSeriesPrompt: buildSeriesPrompt, parseSeriesAnswer: parseSeriesAnswer,
    buildEpisodePrompt: buildEpisodePrompt, parseEpisodeAnswer: parseEpisodeAnswer,
    buildScenesFromPlan: buildScenesFromPlan, templateEpisode: templateEpisode,
    sampleEpisode: sampleEpisode, episodeSeed: episodeSeed,
    geminiText: geminiText, mountSeriesUI: mountSeriesUI, bnNum: bnNum
  };
})(window);
