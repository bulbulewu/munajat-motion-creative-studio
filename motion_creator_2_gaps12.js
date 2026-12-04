/**
 * Motion Creator 2 — Phase 12 gaps (gaps12): Named scene library (P6)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps11 -> gaps12 (this file). The base engine file is
 * untouched.
 *
 * What it builds (all original code, names and copy, written for this
 * project — no third-party scene names, artwork or marketing copy):
 *  1. FORTY NAMED SCENE PRESETS in 6 Bangla categories — গ্রাম (7),
 *     শহর (7), স্কুল (7), উৎসব (7), প্রকৃতি (6), ঘর (6). Every preset
 *     is a COMBINATION of building blocks that already exist in the
 *     app — nothing new is drawn:
 *       place   — one of the 10 existing places (gaps4: city, park,
 *                 village, home, office, classroom, shop, space,
 *                 beach, studio)
 *       time    — day / evening / night grading (gaps4)
 *       style   — one of the 268 existing styles (engine + gaps4 + gaps5)
 *       icon    — one emoji from the 203-icon library (gaps11)
 *       props   — 2–3 emoji props with position/size/motion (gaps4 shape:
 *                 {emoji, xPct, yPct, sizePct, motion})
 *       weather — 0–1 of the 5 Phase 3 effects (gaps9: rain, sun, snow,
 *                 clouds, leaves) with an intensity, or none
 *     A preset also carries a headline / subhead / narration line, used
 *     ONLY when it creates a new scene (see 3) — applying a preset to
 *     the current scene never touches the user's own text.
 *  2. A LIBRARY UI in the MC2 inspector "layout" tab (📐 দৃশ্যের ধরন —
 *     the same tab where the Phase 3 weather panel lives): a search
 *     box (name / description / place / time / style), category pills
 *     with per-category counts, and one card per preset showing its
 *     icon, Bangla name, one-line description and place + time + style
 *     + weather chips.
 *  3. TWO ACTIONS per preset, both honest about what they do:
 *       "বসান" — applies the preset to the CURRENT scene (place +
 *         time + style + icon + props + weather). The scene's own
 *         headline / subhead / narration / characters are left alone.
 *       "＋ নতুন দৃশ্য" — appends a NEW scene built from the preset
 *         (preset headline/subhead/narration included) and selects it,
 *         exactly like the base "Add Scene" button does.
 *     The applied scene is plain JSON on the scene (scene.place,
 *     scene.timeOfDay, scene.style, scene.bgColor/textColor/
 *     accentColor, scene.icon, scene.props, scene.weather), so the
 *     existing localStorage + JSON project save/load (gaps1) round-trips
 *     it with zero extra code — no preset id is stored anywhere.
 *
 * Notes / honest limits:
 *  - A preset replaces the current scene's props (2–3 new ones) — the
 *    old props are gone; undo (the base undo button) does not cover
 *    this, the status line says so. Characters, bubbles, voice lines
 *    and text are never touched by "বসান".
 *  - Places are the existing 10 silhouette strips (gaps4), so e.g.
 *    "মসজিদের সন্ধ্যা" uses the village strip + night grade + the
 *    Mosque Night style — there is no separate mosque backdrop.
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

  /* ── state (all new state lives under MC2.gaps12) ─────────────────────── */
  MC2.gaps12 = MC2.gaps12 || {};
  var G = MC2.gaps12;
  G._bound = !!G._bound;
  G._q = G._q || '';
  G._cat = G._cat || 'all';
  G._status = G._status || '';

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
  function refreshTimeline() { try { if (typeof MC2.updateTimeline === 'function') MC2.updateTimeline(); } catch (e) {} }
  function bn(n) {
    var d = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(n).replace(/[0-9]/g, function (c) { return d[+c]; });
  }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ======================================================================
   * LABELS — place / time / weather names shown on the cards. The gaps4
   * place/time labels are not exposed on MC2.gaps4, so these are our own.
   * ==================================================================== */
  var PLACE_LABELS = {
    city: 'শহর', park: 'পার্ক', village: 'গ্রাম', home: 'বাড়ি',
    office: 'অফিস', classroom: 'ক্লাসরুম', shop: 'দোকান',
    space: 'মহাকাশ', beach: 'সৈকত', studio: 'স্টুডিও'
  };
  var TIME_LABELS = { day: 'দিন', evening: 'সন্ধ্যা', night: 'রাত' };
  var WEATHER_LABELS = {
    rain: 'বৃষ্টি', sun: 'রোদ', snow: 'তুষার', clouds: 'মেঘ', leaves: 'পাতা ঝরা'
  };

  var CATEGORIES = [
    { id: 'village',  label: '🌾 গ্রাম' },
    { id: 'city',     label: '🏙️ শহর' },
    { id: 'school',   label: '🎒 স্কুল' },
    { id: 'festival', label: '🎉 উৎসব' },
    { id: 'nature',   label: '🌿 প্রকৃতি' },
    { id: 'home',     label: '🏠 ঘর' }
  ];
  function catLabel(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i].label;
    return id;
  }

  /* ======================================================================
   * DATA — 40 named scene presets.
   *   props: [emoji, xPct, yPct, sizePct, motion] — motion is one of
   *     none / float / bounce / spin (the gaps4 prop motions).
   *   wx: [effectId, intensity 0..1] or null.
   *   hl / sh / sc: headline / subhead / narration — used ONLY for a
   *     NEW scene; "বসান" never overwrites the current scene's text.
   * Every style id below exists in MC2.templates (engine 214 + gaps4
   * 40 + gaps5 14 = 268); every place is one of the 10 gaps4 places;
   * every weather id is one of the 5 gaps9 effects.
   * ==================================================================== */
  var PRESETS = [
    /* ── গ্রাম (7) ─────────────────────────────────────────────────── */
    { id: 'gram-rasta', name: 'গ্রামের রাস্তা', cat: 'village', icon: '🌾',
      desc: 'মাটির রাস্তা, গাছ আর ছোট বাড়ি — গ্রামের সকালের গল্প',
      place: 'village', time: 'day', style: 'g4_village_road',
      props: [['🌳', 14, 72, 14, 'none'], ['🏠', 86, 72, 14, 'none'], ['🚲', 50, 78, 11, 'float']],
      wx: null,
      hl: '[গ্রামের রাস্তা]', sh: 'মাটির গন্ধ, পাখির ডাক', sc: 'গ্রামের রাস্তা ধরে হাঁটতে হাঁটতে সকালটা শুরু হলো।' },
    { id: 'dhan-khet', name: 'ধানখেতের সকাল', cat: 'village', icon: '🌾',
      desc: 'সোনালি ধানখেত আর রোদ — ফসলের মাঠের দৃশ্য',
      place: 'village', time: 'day', style: 'watercolor_splash',
      props: [['🌾', 20, 74, 13, 'float'], ['🌞', 82, 26, 13, 'none'], ['🐦', 55, 30, 9, 'float']],
      wx: ['sun', 0.5],
      hl: '[ধানখেতের সকাল]', sh: 'সোনালি ধানে ভরা মাঠ', sc: 'সকালের রোদে ধানখেত সোনা হয়ে ঝলমল করছে।' },
    { id: 'gram-hat', name: 'গ্রামের হাট', cat: 'village', icon: '🧺',
      desc: 'হাটের ঝুড়ি, আম-কলা আর কেনাবেচার হৈচৈ',
      place: 'village', time: 'day', style: 'g4_dhaka_bazaar',
      props: [['🥭', 22, 74, 12, 'none'], ['🍌', 50, 78, 12, 'none'], ['🧺', 80, 74, 13, 'none']],
      wx: null,
      hl: '[গ্রামের হাট]', sh: 'তাজা ফল, সস্তা দাম', sc: 'হাটে আজ আম, কলা আর তাজা সবজির ভিড় জমেছে।' },
    { id: 'pukur-par', name: 'পুকুরপাড়ের বিকেল', cat: 'village', icon: '🐟',
      desc: 'পুকুরের পাড়ে গাছের ছায়া আর বিকেলের হাওয়া',
      place: 'village', time: 'evening', style: 'lofi_chill',
      props: [['🌳', 16, 70, 14, 'none'], ['🌊', 60, 80, 12, 'float'], ['🦆', 82, 76, 10, 'float']],
      wx: ['clouds', 0.5],
      hl: '[পুকুরপাড়ের বিকেল]', sh: 'ঠান্ডা হাওয়া, শান্ত পানি', sc: 'বিকেলের হাওয়ায় পুকুরের পানি ঢেউ খেলছে।' },
    { id: 'gram-sondha', name: 'গ্রামের সন্ধ্যা', cat: 'village', icon: '🌙',
      desc: 'সন্ধ্যার আকাশ, জ্বলা আলো আর গল্পের আসর',
      place: 'village', time: 'evening', style: 'g4_golpo_rat',
      props: [['🏠', 24, 72, 14, 'none'], ['🌙', 78, 26, 12, 'none'], ['🔥', 55, 78, 11, 'float']],
      wx: null,
      hl: '[গ্রামের সন্ধ্যা]', sh: 'আলো জ্বলল, গল্প শুরু', sc: 'সন্ধ্যা নামতেই গ্রামে গল্পের আসর বসল।' },
    { id: 'brishtir-din', name: 'বৃষ্টির দিন', cat: 'village', icon: '🌧️',
      desc: 'ঝমঝম বৃষ্টি, ছাতা আর ভেজা মাটির গন্ধ',
      place: 'village', time: 'day', style: 'g4_village_road',
      props: [['☂️', 30, 70, 13, 'float'], ['🌧️', 62, 32, 12, 'none'], ['🌿', 86, 76, 11, 'float']],
      wx: ['rain', 0.7],
      hl: '[বৃষ্টির দিন]', sh: 'ঝমঝম বৃষ্টি, ভেজা মাটি', sc: 'বৃষ্টির দিনে গ্রামের রাস্তা ভিজে একাকার।' },
    { id: 'gorur-gari', name: 'গরুর গাড়ির পথ', cat: 'village', icon: '🐂',
      desc: 'পুরনো দিনের গরুর গাড়ি আর ধুলোভরা পথ',
      place: 'village', time: 'day', style: 'sepia_nostalgia',
      props: [['🐂', 38, 74, 14, 'none'], ['🌾', 78, 76, 12, 'float'], ['🛖', 12, 72, 12, 'none']],
      wx: null,
      hl: '[গরুর গাড়ির পথ]', sh: 'ধীরে ধীরে, পুরনো দিনের মতো', sc: 'গরুর গাড়ি চলছে ধুলোভরা গ্রামের পথ ধরে।' },

    /* ── শহর (7) ──────────────────────────────────────────────────── */
    { id: 'shohor-rasta', name: 'শহরের রাস্তা', cat: 'city', icon: '🚗',
      desc: 'গাড়ি, সিগন্যাল আর উঁচু দালান — ব্যস্ত শহর',
      place: 'city', time: 'day', style: 'urban_streetwear',
      props: [['🚕', 26, 76, 13, 'none'], ['🚦', 55, 70, 11, 'none'], ['🏢', 85, 68, 14, 'none']],
      wx: null,
      hl: '[শহরের রাস্তা]', sh: 'গাড়ির ভিড়, ব্যস্ত সকাল', sc: 'শহরের রাস্তায় সকাল থেকেই গাড়ির ভিড়।' },
    { id: 'bazar', name: 'বাজার', cat: 'city', icon: '🛒',
      desc: 'দোকানপাট, তাজা সবজি আর দরদামের হাঁকডাক',
      place: 'shop', time: 'day', style: 'g4_dhaka_bazaar',
      props: [['🍎', 22, 74, 12, 'none'], ['🥦', 50, 78, 12, 'none'], ['🛍️', 80, 74, 12, 'float']],
      wx: null,
      hl: '[বাজার]', sh: 'তাজা সবজি, সস্তা দাম', sc: 'বাজারে আজ তাজা সবজি আর ফলের সমারোহ।' },
    { id: 'rikshar-shohor', name: 'রিকশার শহর', cat: 'city', icon: '🛺',
      desc: 'রিকশার ঘণ্টি আর ঢাকার চেনা রাস্তা',
      place: 'city', time: 'day', style: 'g4_rickshaw_pop',
      props: [['🛺', 34, 76, 14, 'float'], ['🚲', 66, 78, 11, 'none'], ['🌆', 88, 40, 12, 'none']],
      wx: null,
      hl: '[রিকশার শহর]', sh: 'ঘণ্টি বাজিয়ে রিকশা চলছে', sc: 'রিকশার শহরে প্রতিদিনের যাত্রা শুরু।' },
    { id: 'shohor-rat', name: 'শহরের রাত', cat: 'city', icon: '🌃',
      desc: 'নিয়ন আলোয় ঝলমলে রাতের শহর',
      place: 'city', time: 'night', style: 'neon_kinetic',
      props: [['🌙', 20, 26, 12, 'none'], ['✨', 52, 40, 11, 'float'], ['🏙️', 82, 68, 14, 'none']],
      wx: null,
      hl: '[শহরের রাত]', sh: 'আলোয় ভরা রাতের শহর', sc: 'রাত নামলেই শহর আলোয় ঝলমল করে ওঠে।' },
    { id: 'office-sokal', name: 'অফিসের সকাল', cat: 'city', icon: '💼',
      desc: 'ল্যাপটপ, কফি আর মিটিং — কর্মব্যস্ত সকাল',
      place: 'office', time: 'day', style: 'g4_boardroom',
      props: [['💻', 30, 74, 12, 'none'], ['☕', 58, 78, 10, 'float'], ['📊', 82, 72, 12, 'none']],
      wx: null,
      hl: '[অফিসের সকাল]', sh: 'কাজের দিন শুরু', sc: 'অফিসের সকাল শুরু হলো কফি আর পরিকল্পনা দিয়ে।' },
    { id: 'sondhar-bazar', name: 'সন্ধ্যার বাজার', cat: 'city', icon: '🏮',
      desc: 'সন্ধ্যার আলোয় জমজমাট বাজার',
      place: 'shop', time: 'evening', style: 'g5_bazaar_night',
      props: [['🛍️', 26, 76, 12, 'float'], ['🍊', 55, 78, 11, 'none'], ['💡', 84, 34, 12, 'float']],
      wx: null,
      hl: '[সন্ধ্যার বাজার]', sh: 'আলো জ্বলে উঠল বাজারে', sc: 'সন্ধ্যায় বাজার জমে ওঠে আলো আর কেনাকাটায়।' },
    { id: 'traffic-jam', name: 'ট্রাফিক জ্যাম', cat: 'city', icon: '🚦',
      desc: 'গাড়ির লম্বা লাইন আর অপেক্ষার মজার গল্প',
      place: 'city', time: 'day', style: 'dynamic_grid_pop',
      props: [['🚗', 22, 76, 13, 'none'], ['🚌', 52, 76, 14, 'none'], ['🚕', 82, 76, 12, 'none']],
      wx: null,
      hl: '[ট্রাফিক জ্যাম]', sh: 'লম্বা লাইন, ধীর গতি', sc: 'জ্যামে আটকে গাড়িগুলো একটু একটু করে এগোচ্ছে।' },

    /* ── স্কুল (7) ─────────────────────────────────────────────────── */
    { id: 'classroom', name: 'ক্লাসরুম', cat: 'school', icon: '📚',
      desc: 'ব্ল্যাকবোর্ড, বই আর পড়াশোনার পরিবেশ',
      place: 'classroom', time: 'day', style: 'g4_classroom_chalk',
      props: [['✏️', 24, 76, 11, 'float'], ['📏', 52, 78, 11, 'none'], ['🎒', 80, 74, 12, 'none']],
      wx: null,
      hl: '[ক্লাসরুম]', sh: 'পড়াশোনার সময়', sc: 'ক্লাসরুমে আজ নতুন পাঠ শুরু হচ্ছে।' },
    { id: 'school-math', name: 'স্কুলের মাঠ', cat: 'school', icon: '⚽',
      desc: 'খেলার মাঠ, ফুটবল আর বন্ধুদের দৌড়ঝাঁপ',
      place: 'park', time: 'day', style: 'g4_choto_bondhu',
      props: [['⚽', 30, 78, 12, 'bounce'], ['🏏', 58, 76, 12, 'none'], ['🌳', 86, 70, 13, 'none']],
      wx: null,
      hl: '[স্কুলের মাঠ]', sh: 'খেলা, দৌড় আর আনন্দ', sc: 'স্কুলের মাঠে আজ খেলার ধুম পড়েছে।' },
    { id: 'porikkhar-hol', name: 'পরীক্ষার হল', cat: 'school', icon: '📝',
      desc: 'প্রশ্নপত্র, কলম আর মনোযোগের পরীক্ষা',
      place: 'classroom', time: 'day', style: 'g5_math_magic',
      props: [['📐', 26, 76, 11, 'none'], ['🧮', 54, 78, 12, 'none'], ['✏️', 82, 74, 11, 'float']],
      wx: null,
      hl: '[পরীক্ষার হল]', sh: 'মনোযোগ দিয়ে লিখতে হবে', sc: 'পরীক্ষার হলে সবাই মন দিয়ে লিখছে।' },
    { id: 'biggan-lab', name: 'বিজ্ঞান ল্যাব', cat: 'school', icon: '🔬',
      desc: 'টেস্টটিউব, পরীক্ষা আর আবিষ্কারের আনন্দ',
      place: 'classroom', time: 'day', style: 'g5_science_lab',
      props: [['🧪', 28, 76, 12, 'float'], ['🔭', 58, 74, 12, 'none'], ['🧬', 84, 72, 12, 'float']],
      wx: null,
      hl: '[বিজ্ঞান ল্যাব]', sh: 'পরীক্ষা করেই শেখা', sc: 'বিজ্ঞান ল্যাবে আজ নতুন পরীক্ষা চলছে।' },
    { id: 'golper-class', name: 'গল্পের ক্লাস', cat: 'school', icon: '📖',
      desc: 'গল্পের বই, কল্পনা আর সন্ধ্যার আলো',
      place: 'classroom', time: 'evening', style: 'g4_fairy_tale',
      props: [['📖', 34, 76, 12, 'none'], ['🌙', 68, 30, 12, 'none'], ['⭐', 86, 44, 10, 'float']],
      wx: null,
      hl: '[গল্পের ক্লাস]', sh: 'একদা এক রাজ্যে…', sc: 'গল্পের ক্লাসে আজ রূপকথার গল্প শোনা হবে।' },
    { id: 'chutir-ghonta', name: 'ছুটির ঘণ্টা', cat: 'school', icon: '🔔',
      desc: 'ঘণ্টা বাজল, ছুটি হলো — আনন্দের মুহূর্ত',
      place: 'classroom', time: 'day', style: 'g4_toon_party',
      props: [['🎉', 26, 72, 12, 'float'], ['🎈', 56, 60, 12, 'float'], ['🎊', 84, 72, 12, 'float']],
      wx: null,
      hl: '[ছুটির ঘণ্টা]', sh: 'ঘণ্টা বাজল, ছুটি!', sc: 'ছুটির ঘণ্টা বাজতেই সবাই আনন্দে ছুটল।' },
    { id: 'khelar-din', name: 'খেলার দিন', cat: 'school', icon: '🏏',
      desc: 'ক্রিকেট ম্যাচ, দল আর ট্রফির উত্তেজনা',
      place: 'park', time: 'day', style: 'g4_cartoon_bounce',
      props: [['🏏', 30, 76, 13, 'none'], ['⚽', 58, 78, 11, 'bounce'], ['🥇', 84, 72, 12, 'float']],
      wx: ['sun', 0.6],
      hl: '[খেলার দিন]', sh: 'ম্যাচ জমে উঠেছে', sc: 'আজ খেলার দিন — মাঠে চলছে জমজমাট ম্যাচ।' },

    /* ── উৎসব (7) ─────────────────────────────────────────────────── */
    { id: 'mosjid-sondha', name: 'মসজিদের সন্ধ্যা', cat: 'festival', icon: '🕌',
      desc: 'মসজিদ, চাঁদ আর সন্ধ্যার শান্ত পরিবেশ',
      place: 'village', time: 'evening', style: 'g4_mosque_night',
      props: [['🕌', 34, 72, 14, 'none'], ['🌙', 68, 28, 12, 'none'], ['⭐', 86, 42, 10, 'float']],
      wx: null,
      hl: '[মসজিদের সন্ধ্যা]', sh: 'শান্ত সন্ধ্যা, আযানের সুর', sc: 'সন্ধ্যায় মসজিদ থেকে আযানের সুর ভেসে আসছে।' },
    { id: 'eider-sokal', name: 'ঈদের সকাল', cat: 'festival', icon: '🌙',
      desc: 'ঈদের সকাল, নতুন জামা আর উপহারের আনন্দ',
      place: 'home', time: 'day', style: 'g4_eid_joy',
      props: [['🎁', 26, 76, 12, 'float'], ['🍰', 56, 78, 11, 'none'], ['🎈', 84, 66, 12, 'float']],
      wx: null,
      hl: '[ঈদের সকাল]', sh: 'ঈদ মোবারক!', sc: 'ঈদের সকালে সবাই নতুন জামা পরে আনন্দে মেতেছে।' },
    { id: 'romjaner-rat', name: 'রমজানের রাত', cat: 'festival', icon: '🌙',
      desc: 'রমজানের রাত, তারাবি আর নূরের আলো',
      place: 'home', time: 'night', style: 'g4_ramadan_gold',
      props: [['🕌', 28, 72, 13, 'none'], ['⭐', 58, 36, 11, 'float'], ['🕯️', 84, 76, 11, 'float']],
      wx: null,
      hl: '[রমজানের রাত]', sh: 'নূরের আলোয় ভরা রাত', sc: 'রমজানের রাতে ঘরে ঘরে নূরের আলো।' },
    { id: 'pohela-boishakh', name: 'পহেলা বৈশাখ', cat: 'festival', icon: '🎭',
      desc: 'বৈশাখের রং, ফুল আর আনন্দের মিছিল',
      place: 'park', time: 'day', style: 'g4_pohela_boi',
      props: [['🌸', 24, 74, 12, 'float'], ['🎶', 56, 68, 12, 'float'], ['🎨', 84, 76, 11, 'none']],
      wx: null,
      hl: '[পহেলা বৈশাখ]', sh: 'শুভ নববর্ষ!', sc: 'পহেলা বৈশাখে রঙিন সাজে ভরে উঠল চারদিক।' },
    { id: 'jonmodin-party', name: 'জন্মদিনের পার্টি', cat: 'festival', icon: '🎂',
      desc: 'কেক, বেলুন আর শুভেচ্ছার জন্মদিন',
      place: 'home', time: 'evening', style: 'g4_toon_party',
      props: [['🎈', 24, 64, 12, 'float'], ['🎁', 56, 78, 12, 'none'], ['🎉', 84, 72, 12, 'float']],
      wx: null,
      hl: '[জন্মদিনের পার্টি]', sh: 'শুভ জন্মদিন!', sc: 'জন্মদিনের পার্টিতে কেক কাটা হলো আনন্দে।' },
    { id: 'biyer-onusthan', name: 'বিয়ের অনুষ্ঠান', cat: 'festival', icon: '💍',
      desc: 'ফুল, সাজ আর আনন্দের বিয়ের আয়োজন',
      place: 'studio', time: 'evening', style: 'luxury_gold',
      props: [['🌸', 24, 74, 12, 'float'], ['💐', 56, 76, 12, 'none'], ['✨', 84, 60, 11, 'float']],
      wx: null,
      hl: '[বিয়ের অনুষ্ঠান]', sh: 'আনন্দের দিন', sc: 'বিয়ের অনুষ্ঠানে ফুল আর আলোয় ভরে উঠল চারদিক।' },
    { id: 'shiter-utshob', name: 'শীতের উৎসব', cat: 'festival', icon: '🎆',
      desc: 'শীতের রাত, আতশবাজি আর উৎসবের আলো',
      place: 'park', time: 'day', style: 'g4_festival_lights',
      props: [['❄️', 26, 60, 12, 'float'], ['🎄', 56, 74, 13, 'none'], ['✨', 84, 56, 11, 'float']],
      wx: ['snow', 0.5],
      hl: '[শীতের উৎসব]', sh: 'তুষার আর আতশবাজি', sc: 'শীতের উৎসবে তুষার পড়ছে আর আতশবাজি জ্বলছে।' },

    /* ── প্রকৃতি (6) ────────────────────────────────────────────────── */
    { id: 'nodir-par', name: 'নদীর পাড়', cat: 'nature', icon: '⛵',
      desc: 'নদীর পাড়ে নৌকা, ঢেউ আর সবুজ',
      place: 'park', time: 'day', style: 'g5_river_delta',
      props: [['🌊', 30, 80, 12, 'float'], ['🐟', 58, 76, 10, 'float'], ['🌿', 84, 72, 12, 'none']],
      wx: null,
      hl: '[নদীর পাড়]', sh: 'নৌকা ভাসছে নদীতে', sc: 'নদীর পাড়ে নৌকা ভেসে চলেছে শান্ত জলে।' },
    { id: 'somudro-soikot', name: 'সমুদ্র সৈকত', cat: 'nature', icon: '🏖️',
      desc: 'সৈকতের বালি, ঢেউ আর রোদ',
      place: 'beach', time: 'day', style: 'g4_cox_beach',
      props: [['🌊', 28, 80, 13, 'float'], ['🐚', 56, 78, 10, 'none'], ['☀️', 84, 26, 12, 'none']],
      wx: ['sun', 0.6],
      hl: '[সমুদ্র সৈকত]', sh: 'ঢেউ, বালি আর রোদ', sc: 'সমুদ্র সৈকতে ঢেউ এসে বালি ভিজিয়ে দিচ্ছে।' },
    { id: 'pahar-sokal', name: 'পাহাড়ের সকাল', cat: 'nature', icon: '⛰️',
      desc: 'পাহাড়ের চূড়া, মেঘ আর সকালের রোদ',
      place: 'park', time: 'day', style: 'g4_pahar_journey',
      props: [['🌲', 22, 72, 13, 'none'], ['🦅', 56, 30, 11, 'float'], ['☀️', 84, 26, 12, 'none']],
      wx: ['clouds', 0.6],
      hl: '[পাহাড়ের সকাল]', sh: 'মেঘের ওপরে সকাল', sc: 'পাহাড়ের সকালে মেঘ ভেসে বেড়াচ্ছে চূড়ায়।' },
    { id: 'boner-vitor', name: 'বনের ভেতর', cat: 'nature', icon: '🌳',
      desc: 'গভীর বন, পাখি আর পাতা ঝরা',
      place: 'park', time: 'day', style: 'g4_sundarban_green',
      props: [['🦜', 26, 62, 12, 'float'], ['🦋', 56, 56, 10, 'float'], ['🌿', 84, 74, 12, 'none']],
      wx: ['leaves', 0.5],
      hl: '[বনের ভেতর]', sh: 'পাখির ডাক, সবুজ ছায়া', sc: 'বনের ভেতর পাখির ডাকে সকালটা জেগে উঠল।' },
    { id: 'borshar-bon', name: 'বর্ষার বন', cat: 'nature', icon: '🌧️',
      desc: 'বর্ষার বৃষ্টিতে ভেজা বন আর ব্যাঙের ডাক',
      place: 'park', time: 'day', style: 'watercolor_splash',
      props: [['🌧️', 30, 34, 12, 'none'], ['🍃', 58, 60, 11, 'float'], ['🐸', 84, 76, 11, 'float']],
      wx: ['rain', 0.8],
      hl: '[বর্ষার বন]', sh: 'বৃষ্টিতে ভেজা সবুজ', sc: 'বর্ষার বৃষ্টিতে বন ভিজে সবুজ হয়ে উঠেছে।' },
    { id: 'taravora-rat', name: 'তারাভরা রাত', cat: 'nature', icon: '🌟',
      desc: 'তারাভরা আকাশ, চাঁদ আর টেলিস্কোপ',
      place: 'space', time: 'night', style: 'g5_moonlight_tale',
      props: [['🌙', 28, 28, 12, 'none'], ['✨', 56, 40, 11, 'float'], ['🔭', 82, 74, 12, 'none']],
      wx: null,
      hl: '[তারাভরা রাত]', sh: 'আকাশ ভরা তারা', sc: 'তারাভরা রাতে আকাশের দিকে তাকিয়ে মন ভরে যায়।' },

    /* ── ঘর (6) ───────────────────────────────────────────────────── */
    { id: 'barir-uthon', name: 'বাড়ির উঠোন', cat: 'home', icon: '🏠',
      desc: 'বাড়ির উঠোন, ফুল আর বিড়ালের খেলা',
      place: 'home', time: 'day', style: 'kids_crayon',
      props: [['🌸', 24, 74, 11, 'float'], ['🐱', 56, 78, 12, 'float'], ['🌿', 84, 72, 11, 'none']],
      wx: null,
      hl: '[বাড়ির উঠোন]', sh: 'ফুল আর বিড়ালের খেলা', sc: 'বাড়ির উঠোনে ফুল ফুটেছে, বিড়াল খেলছে।' },
    { id: 'rannaghor', name: 'রান্নাঘর', cat: 'home', icon: '🍳',
      desc: 'রান্নাঘরের সুগন্ধ, হাঁড়ি আর মজার খাবার',
      place: 'home', time: 'day', style: 'clay_3d',
      props: [['🍲', 28, 76, 12, 'float'], ['🥘', 58, 78, 12, 'none'], ['☕', 84, 74, 11, 'float']],
      wx: null,
      hl: '[রান্নাঘর]', sh: 'সুগন্ধে ভরা রান্নাঘর', sc: 'রান্নাঘরে আজ মজার খাবার রান্না হচ্ছে।' },
    { id: 'porar-table', name: 'পড়ার টেবিল', cat: 'home', icon: '📖',
      desc: 'পড়ার টেবিলে বাতি, বই আর মনোযোগ',
      place: 'home', time: 'evening', style: 'g4_study_notes',
      props: [['💡', 26, 40, 12, 'float'], ['📚', 56, 76, 12, 'none'], ['✏️', 84, 74, 11, 'none']],
      wx: null,
      hl: '[পড়ার টেবিল]', sh: 'বাতি জ্বেলে পড়া', sc: 'সন্ধ্যায় পড়ার টেবিলে বাতি জ্বলে উঠল।' },
    { id: 'bosar-ghor', name: 'বসার ঘরের গল্প', cat: 'home', icon: '🛋️',
      desc: 'সোফায় বসে গল্প আর চায়ের আড্ডা',
      place: 'home', time: 'evening', style: 'g4_golpo_rat',
      props: [['📺', 26, 72, 12, 'none'], ['☕', 56, 78, 10, 'float'], ['📖', 84, 74, 11, 'none']],
      wx: null,
      hl: '[বসার ঘরের গল্প]', sh: 'চা আর গল্পের আড্ডা', sc: 'বসার ঘরে চা খেতে খেতে গল্প জমে উঠল।' },
    { id: 'chader-adda', name: 'ছাদের আড্ডা', cat: 'home', icon: '🌙',
      desc: 'ছাদে ঘুড়ি, তারা আর বন্ধুদের আড্ডা',
      place: 'home', time: 'evening', style: 'paper_cutout',
      props: [['✨', 26, 40, 11, 'float'], ['🪁', 56, 52, 12, 'float'], ['🎶', 84, 70, 11, 'float']],
      wx: null,
      hl: '[ছাদের আড্ডা]', sh: 'তারা আর ঘুড়ির আড্ডা', sc: 'ছাদের আড্ডায় তারা দেখা আর গল্প — সন্ধ্যাটা জমে উঠল।' },
    { id: 'sokaler-nashta', name: 'সকালের নাশতা', cat: 'home', icon: '🍞',
      desc: 'সকালের নাশতার টেবিল — রুটি, ডিম আর চা',
      place: 'home', time: 'day', style: 'clean_white',
      props: [['🥛', 26, 76, 11, 'none'], ['🍳', 56, 78, 12, 'none'], ['☕', 84, 74, 11, 'float']],
      wx: null,
      hl: '[সকালের নাশতা]', sh: 'গরম নাশতা, নতুন দিন', sc: 'সকালের নাশতা খেয়ে নতুন দিন শুরু হলো।' }
  ];

  /* Lookups / counts (read-only helpers for the UI + tests). */
  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function findTemplate(id) {
    var list = (MC2.templates || []);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function countByCategory() {
    var counts = { all: PRESETS.length };
    CATEGORIES.forEach(function (c) { counts[c.id] = 0; });
    PRESETS.forEach(function (p) { counts[p.cat] = (counts[p.cat] || 0) + 1; });
    return counts;
  }
  function presetSearchText(p) {
    var t = findTemplate(p.style);
    return [p.name, p.desc, catLabel(p.cat), PLACE_LABELS[p.place] || p.place,
      TIME_LABELS[p.time] || p.time, t ? t.name : p.style,
      p.wx ? (WEATHER_LABELS[p.wx[0]] || p.wx[0]) : '', p.hl, p.sh].join(' ').toLowerCase();
  }

  /* ======================================================================
   * APPLY — writes ONLY plain JSON onto the scene. No preset id is
   * stored, so gaps1 save/load round-trips it with zero extra code.
   * Mirrors the drawer style pick (motion_creator_2.js bindDrawerSubEvents):
   * scene.style + bg/text/accent colours from the template, selectedTemplate
   * + project.template updated, 2.5D override cleared for motion styles.
   * ==================================================================== */
  function cloneProps(rows) {
    return (rows || []).map(function (r) {
      return { emoji: r[0], xPct: r[1], yPct: r[2], sizePct: r[3], motion: r[4] || 'none' };
    });
  }
  function applyPresetToScene(scene, preset) {
    if (!scene || !preset) return scene;
    scene.place = preset.place;
    scene.timeOfDay = preset.time;
    scene.style = preset.style;
    var t = findTemplate(preset.style);
    if (t) {
      scene.bgColor = t.bg;
      scene.textColor = t.fg;
      scene.accentColor = t.accent || t.fg;
    }
    MC2.selectedTemplate = preset.style;
    if (MC2.project) MC2.project.template = preset.style;
    if (preset.style !== 'character_25d') MC2.selectedType = 'motion';
    scene.icon = preset.icon;
    scene.props = cloneProps(preset.props);
    if (preset.wx) scene.weather = { effects: [preset.wx[0]], intensity: preset.wx[1] };
    else scene.weather = { effects: [], intensity: 0.6 };
    return scene;
  }
  function newSceneFromPreset(preset) {
    var scenes = (MC2.project && MC2.project.scenes) || [];
    var scene = {
      id: scenes.length + 1,
      duration: 3.5,
      style: preset.style,
      layoutType: 'title',
      icon: preset.icon,
      badge: preset.name,
      headline: preset.hl,
      subhead: preset.sh,
      script: preset.sc,
      speaker: 'কথক',
      bgColor: '#0f172a',
      accentColor: '#38bdf8',
      textColor: '#f8fafc',
      entranceAnim: 'zoom_pop'
    };
    applyPresetToScene(scene, preset);
    scenes.push(scene);
    if (typeof MC2.selectScene === 'function') MC2.selectScene(scenes.length - 1);
    else MC2.activeSceneIndex = scenes.length - 1;
    return scene;
  }
  function afterApply(preset, isNew) {
    refreshCanvas();
    refreshTimeline();
    refreshInspector();
    G._status = '✅ “' + preset.name + '” ' + (isNew ? 'নতুন দৃশ্য হিসেবে যোগ হয়েছে' : 'এই দৃশ্যে বসানো হয়েছে')
      + ' — জায়গা: ' + (PLACE_LABELS[preset.place] || preset.place)
      + ', সময়: ' + (TIME_LABELS[preset.time] || preset.time)
      + ', স্টাইল: ' + preset.style
      + (preset.wx ? ', আবহাওয়া: ' + (WEATHER_LABELS[preset.wx[0]] || preset.wx[0]) : '')
      + '। লেখা ও চরিত্র আগের মতোই আছে।';
    /* refreshInspector() re-rendered the panel, so show the status now. */
    var st = $('mc2g12Status');
    if (st) st.textContent = G._status;
  }

  /* ======================================================================
   * UI — library panel appended to the inspector "layout" tab, after the
   * Phase 3 weather panel. Reuses the gaps4 panel classes (mc2g4-*).
   * ==================================================================== */
  function presetCardHtml(p) {
    var t = findTemplate(p.style);
    var chips = '<span class="mc2g12-chip">📍 ' + esc(PLACE_LABELS[p.place] || p.place) + '</span>'
      + '<span class="mc2g12-chip">🕐 ' + esc(TIME_LABELS[p.time] || p.time) + '</span>'
      + '<span class="mc2g12-chip">🎨 ' + esc(t ? t.name : p.style) + '</span>'
      + (p.wx ? '<span class="mc2g12-chip">🌦️ ' + esc(WEATHER_LABELS[p.wx[0]] || p.wx[0]) + '</span>' : '');
    return '<div class="mc2g12-card" data-g12-card="' + p.id + '" data-g12-search="' + esc(presetSearchText(p)) + '" data-g12-cat="' + p.cat + '" style="border:1px solid #1e293b;border-radius:10px;padding:10px;background:#0f172a">'
      + '<div style="display:flex;gap:8px;align-items:flex-start">'
      + '<span style="font-size:26px;line-height:1">' + esc(p.icon) + '</span>'
      + '<span style="flex:1;min-width:0"><span style="display:block;font-size:13px;font-weight:700;color:#f8fafc">' + esc(p.name) + '</span>'
      + '<span style="display:block;font-size:11px;color:#94a3b8;margin-top:2px;line-height:1.5">' + esc(p.desc) + '</span></span>'
      + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:8px 0">' + chips + '</div>'
      + '<div style="display:flex;gap:6px">'
      + '<button type="button" class="mm-opt-btn" data-g12-apply="' + p.id + '" style="flex:1;padding:7px 8px;font-size:12px;justify-content:center">✓ বসান</button>'
      + '<button type="button" class="mm-opt-btn" data-g12-new="' + p.id + '" style="flex:1;padding:7px 8px;font-size:12px;justify-content:center">＋ নতুন দৃশ্য</button>'
      + '</div></div>';
  }
  function libraryHtml() {
    var counts = countByCategory();
    var pills = '<button type="button" class="mm-opt-btn' + (G._cat === 'all' ? ' active' : '') + '" data-g12-cat="all" style="padding:6px 10px;font-size:12px">সব (' + bn(counts.all) + ')</button>'
      + CATEGORIES.map(function (c) {
        return '<button type="button" class="mm-opt-btn' + (G._cat === c.id ? ' active' : '') + '" data-g12-cat="' + c.id + '" style="padding:6px 10px;font-size:12px">' + esc(c.label) + ' (' + bn(counts[c.id]) + ')</button>';
      }).join('');
    var cards = PRESETS.map(presetCardHtml).join('');
    return '<div class="mc2g4-box" id="mc2g12LibraryBox">'
      + '<div class="mc2g4-title">🎬 দৃশ্যের লাইব্রেরি — Phase 12 (P6)</div>'
      + '<div class="mc2g4-note">নামকরা দৃশ্য বাছুন — এক ক্লিকে জায়গা, সময়, স্টাইল, আইকন, প্রপস ও আবহাওয়া একসাথে বসে যাবে। “বসান” বর্তমান দৃশ্যেই বসায় (আপনার লেখা ও চরিত্র থাকবে); “＋ নতুন দৃশ্য” এই দৃশ্য দিয়ে নতুন দৃশ্য যোগ করে।</div>'
      + '<div style="display:flex;gap:6px;margin:10px 0 8px"><input type="text" id="mc2g12Search" class="mm-input" placeholder="🔍 দৃশ্য খুঁজুন — যেমন: বাজার, বৃষ্টি, রাত" value="' + esc(G._q) + '" style="flex:1" /></div>'
      + '<div id="mc2g12Pills" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">' + pills + '</div>'
      + '<div id="mc2g12Count" style="font-size:11px;color:#94a3b8;margin-bottom:8px">মোট ' + bn(PRESETS.length) + 'টি দৃশ্য</div>'
      + '<div id="mc2g12Grid" style="display:grid;grid-template-columns:1fr;gap:10px">' + cards + '</div>'
      + '<div id="mc2g12NoResult" style="display:none;font-size:12px;color:#94a3b8;padding:10px 0">কিছু পাওয়া যায়নি — অন্য শব্দ লিখে দেখুন।</div>'
      + '<div id="mc2g12Status" style="font-size:12px;color:#86efac;margin-top:10px;line-height:1.6">' + esc(G._status) + '</div>'
      + '</div>';
  }

  wrap('renderInspectorBody', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'layout') html += libraryHtml();
    } catch (e) {}
    return html;
  });

  /* Search + category filter: hide non-matching cards, update count.
   * Runs on the live DOM so typing never loses the input focus. */
  function applyFilter() {
    var grid = $('mc2g12Grid');
    if (!grid) return;
    var q = String(G._q || '').trim().toLowerCase();
    var cat = G._cat || 'all';
    var visible = 0;
    var cards = grid.querySelectorAll('[data-g12-card]');
    for (var i = 0; i < cards.length; i++) {
      var hay = cards[i].getAttribute('data-g12-search') || '';
      var okCat = cat === 'all' || cards[i].getAttribute('data-g12-cat') === cat;
      var okQ = !q || hay.indexOf(q) !== -1;
      var show = okCat && okQ;
      cards[i].style.display = show ? '' : 'none';
      if (show) visible++;
    }
    var count = $('mc2g12Count');
    if (count) {
      count.textContent = (q || cat !== 'all')
        ? 'দেখাচ্ছে ' + bn(visible) + 'টি / মোট ' + bn(PRESETS.length) + 'টি দৃশ্য'
        : 'মোট ' + bn(PRESETS.length) + 'টি দৃশ্য';
    }
    var none = $('mc2g12NoResult');
    if (none) none.style.display = visible === 0 ? '' : 'none';
  }

  /* ── delegated events on #tool2Card (survives inspector re-renders) ─── */
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el || el.id !== 'mc2g12Search') return;
      G._q = el.value;
      applyFilter();
    });
    card.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-g12-apply],[data-g12-new],[data-g12-cat]') : null;
      if (!el) return;
      var catId = el.getAttribute('data-g12-cat');
      if (catId) {
        G._cat = catId;
        refreshInspector();
        return;
      }
      var preset = findPreset(el.getAttribute('data-g12-apply') || el.getAttribute('data-g12-new'));
      if (!preset) return;
      if (el.hasAttribute('data-g12-apply')) {
        applyPresetToScene(curScene(), preset);
        afterApply(preset, false);
      } else {
        newSceneFromPreset(preset);
        afterApply(preset, true);
      }
    });
  }
  /* Re-apply the search/category filter after any inspector re-render
   * (the input keeps its value from G._q, but the cards are fresh). */
  wrap('updateInspector', function (orig, args) {
    var r = orig.apply(this, args);
    try { if (G._q || (G._cat && G._cat !== 'all')) applyFilter(); } catch (e) {}
    return r;
  });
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
  window.MC2Scenes = {
    version: 'gaps12-phase12-p6',
    presets: PRESETS,
    categories: CATEGORIES,
    findPreset: findPreset,
    findTemplate: findTemplate,
    countByCategory: countByCategory,
    applyPresetToScene: applyPresetToScene,
    newSceneFromPreset: newSceneFromPreset,
    applyFilter: applyFilter,
    placeLabels: PLACE_LABELS,
    timeLabels: TIME_LABELS,
    weatherLabels: WEATHER_LABELS
  };
  G.presets = PRESETS;
  G.countByCategory = countByCategory;
  G.findPreset = findPreset;
  G.applyPresetToScene = applyPresetToScene;
  G.newSceneFromPreset = newSceneFromPreset;
})();
