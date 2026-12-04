/**
 * Motion Creator 2 — Phase 11 gaps (gaps11): Motion icon library to 200+ (P5)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps10 -> gaps11 (this file). The base engine file is
 * untouched.
 *
 * STARTING INVENTORY (counted from the code, 2026-12-04 — not ~110):
 *   - base iconList (motion_creator_2.js): 36 emoji, flat unsearchable grid
 *   - clay objects (gaps2 CLAY_OBJECTS): 34 entries, 14 of them new emoji
 *   - props (gaps3 PROPS): 41 entries, 21 of them new emoji
 *   - 36 + 34 + 41 = 111 entries, but only 71 DISTINCT emoji (the three
 *     lists overlap heavily: 🚀 💡 🏆 📱 🍔 … appear in two or three).
 *   So the honest baseline is 71 distinct icons, and this file adds 132
 *   NEW distinct emoji, taking the unified library to 203 distinct icons.
 *
 * What it builds (all original code, names and emoji choices, written for
 * this project — no third-party artwork, brand or marketing copy):
 *  1. 132 NEW ORIGINAL ICONS in 9 new categories, all as plain emoji
 *     chosen and named in-app (Bangla name + Bangla/English keywords):
 *     পেশা professions (20), খাবার food (20), উৎসব festivals (16),
 *     যানবাহন vehicles (16), সোশ্যাল social (16), প্রকৃতি ও প্রাণী
 *     nature & animals (12), খেলা sports (10), শিক্ষা education (10),
 *     দৈনন্দিন daily life (12).
 *  2. ONE UNIFIED PICKER replacing the flat 36-icon grid in the MC2
 *     inspector "icon" tab: all 203 distinct icons, grouped by category
 *     with per-group counts, collapsible group headers, and a live
 *     search box (Bangla name / English keyword / emoji). Clicking an
 *     icon still uses the SAME insert flow as before — the items keep
 *     the base classes (#mmIconGrid .mm-icon-item, data-icon), so the
 *     base click binding sets scene.icon exactly as it always did.
 *     The clay picker (gaps2) and the prop picker (gaps3) are untouched;
 *     their icons are also present in this unified picker.
 *  3. FOUR ENTRANCE ANIMATIONS for the scene icon, selectable per scene
 *     in the same icon tab (new select next to the existing motion
 *     select): pop-in, slide-in, fade-zoom, bounce-in (plus "none",
 *     the default — existing projects look exactly as before).
 *     scene.iconEntrance is a plain JSON string on the scene, so the
 *     existing localStorage + JSON project save/load (gaps1) round-trips
 *     icon + entrance with zero extra code.
 *  4. DETERMINISTIC BY CONSTRUCTION (same rule as Phase 2 poses and
 *     Phase 3 weather): the entrance transform is a pure function of
 *     the scene elapsed time `e` (seconds, from MC2.playbackTime, the
 *     same clock the render loop / export use). It is applied by
 *     wrapping renderSceneLayout and intercepting ONLY the fillText
 *     call that draws scene.icon, so it works in every layout that
 *     draws an icon (title, metrics, icon, …) and under every style,
 *     and preview, scrubbing and MP4/WebM export agree. No wall clock,
 *     no stored state.
 *
 * Notes / honest limits:
 *  - The entrance applies to the emoji icon (scene.icon). AI-drawn
 *    iconLib images (gaps3 G14) are drawn with drawImage, not fillText,
 *    so they do not get an entrance — the emoji icon does.
 *  - At exactly e = 0 the icon is at its entrance start state (small /
 *    faint, alpha floor ~0.12 so it is still faintly visible, never
 *    fully gone). Press play (or scrub forward) and it enters over
 *    0.6 s. This is what "entrance" means; after 0.6 s it is identical
 *    to having no entrance at all.
 *  - The GIF export in gaps4 sets MC2.playbackTime per frame with a
 *    pre-existing per-scene offset quirk; the entrance follows the
 *    same sceneElapsed() clock as the Phase 2 poses and Phase 3
 *    weather, so it agrees with them everywhere (MP4/WebM export
 *    drives playbackTime correctly from 0).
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

  /* ── state (all new state lives under MC2.gaps11) ─────────────────────── */
  MC2.gaps11 = MC2.gaps11 || {};
  var G = MC2.gaps11;
  G._bound = !!G._bound;
  G._q = G._q || '';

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
   * DATA — the unified icon library.
   * Order is the picker order. `c` is the category id; the first entry
   * for an emoji wins (base 36 first, then clay, then props, then new),
   * so the counts below are the DISTINCT counts per category.
   * ==================================================================== */
  var CATEGORIES = [
    { id: 'main',       label: '⭐ মূল আইকন' },
    { id: 'clay',       label: '🧱 ক্লে অবজেক্ট' },
    { id: 'prop',       label: '🧩 প্রপ' },
    { id: 'profession', label: '👨‍⚕️ পেশা' },
    { id: 'food',       label: '🍞 খাবার' },
    { id: 'festival',   label: '🎆 উৎসব' },
    { id: 'vehicle',    label: '🚌 যানবাহন' },
    { id: 'social',     label: '👍 সোশ্যাল' },
    { id: 'nature',     label: '🐶 প্রকৃতি ও প্রাণী' },
    { id: 'sport',      label: '🏏 খেলা' },
    { id: 'education',  label: '🖊️ শিক্ষা' },
    { id: 'daily',      label: '🛁 দৈনন্দিন' }
  ];
  function catLabel(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i].label;
    return id;
  }

  /* Bangla names for the 36 base icons (they had no names — only emoji),
   * so search and tooltips work for them too. */
  var BASE_NAMES = {
    '🚫': 'নিষেধ', '🚀': 'রকেট', '⚡': 'বিদ্যুৎ', '🔥': 'আগুন',
    '✨': 'ঝিলিক', '🎯': 'লক্ষ্য', '💡': 'আইডিয়া', '🎉': 'উৎসব',
    '🏆': 'ট্রফি', '💰': 'টাকা', '🛒': 'কার্ট', '🎁': 'উপহার',
    '💻': 'ল্যাপটপ', '📱': 'ফোন', '🧠': 'মস্তিষ্ক', '📊': 'চার্ট',
    '📈': 'বৃদ্ধি', '📉': 'পতন', '✅': 'ঠিক', '❤️': 'ভালোবাসা',
    '⭐': 'তারা', '👑': 'মুকুট', '💎': 'হীরা', '🌙': 'চাঁদ',
    '🕌': 'মসজিদ', '🌸': 'ফুল', '🍔': 'বার্গার', '☕': 'কফি',
    '🏥': 'হাসপাতাল', '📚': 'বই', '🎓': 'গ্র্যাজুয়েশন', '✈️': 'বিমান',
    '🏠': 'বাড়ি', '📦': 'বাক্স', '⏰': 'ঘড়ি', '🔒': 'তালা'
  };

  /* Fallbacks, used ONLY if the live gaps2/gaps3 lists are unavailable.
   * These are the deduped remainders (clay-only 14, props-only 21),
   * verified against the base 36 — they add no duplicate emoji. */
  var FALLBACK_CLAY = [
    { e: '📣', n: 'মেগাফোন', k: 'megaphone মেগাফোন প্রচার' },
    { e: '🧬', n: 'ডিএনএ', k: 'dna ডিএনএ জিন' },
    { e: '🔬', n: 'মাইক্রোস্কোপ', k: 'microscope মাইক্রোস্কোপ ল্যাব' },
    { e: '📷', n: 'ক্যামেরা', k: 'camera ক্যামেরা ছবি' },
    { e: '📖', n: 'বই', k: 'book বই পড়া' },
    { e: '🚗', n: 'গাড়ি', k: 'car গাড়ি' },
    { e: '🎵', n: 'গান', k: 'music গান সুর' },
    { e: '🌍', n: 'পৃথিবী', k: 'earth world পৃথিবী বিশ্ব' },
    { e: '🔑', n: 'চাবি', k: 'key চাবি' },
    { e: '🛡️', n: 'ঢাল', k: 'shield ঢাল সুরক্ষা' },
    { e: '🤖', n: 'রোবট', k: 'robot রোবট এআই' },
    { e: '⚽', n: 'ফুটবল', k: 'football soccer ফুটবল খেলা' },
    { e: '✏️', n: 'পেনসিল', k: 'pencil পেনসিল লেখা' },
    { e: '🎨', n: 'আর্ট', k: 'art আর্ট রং ডিজাইন' }
  ];
  var FALLBACK_PROPS = [
    { e: '🩺', n: 'স্টেথোস্কোপ', k: 'doctor stethoscope ডাক্তার চিকিৎসা' },
    { e: '💊', n: 'ওষুধ', k: 'medicine ওষুধ ফার্মেসি' },
    { e: '🩹', n: 'ব্যান্ডেজ', k: 'bandage ব্যান্ডেজ আঘাত' },
    { e: '🍕', n: 'পিজা', k: 'pizza পিজা খাবার' },
    { e: '🍰', n: 'কেক', k: 'cake কেক মিষ্টি' },
    { e: '🥗', n: 'সালাদ', k: 'salad সালাদ স্বাস্থ্যকর' },
    { e: '🍜', n: 'নুডলস', k: 'noodle নুডলস খাবার' },
    { e: '🍎', n: 'আপেল', k: 'apple fruit আপেল ফল' },
    { e: '⌚', n: 'স্মার্টওয়াচ', k: 'watch স্মার্টওয়াচ ঘড়ি' },
    { e: '🎧', n: 'হেডফোন', k: 'headphone হেডফোন গান' },
    { e: '🛋️', n: 'সোফা', k: 'sofa সোফা ফার্নিচার' },
    { e: '🛏️', n: 'বিছানা', k: 'bed বিছানা ঘুম' },
    { e: '🪴', n: 'গাছ', k: 'plant গাছ বাগান' },
    { e: '💼', n: 'ব্রিফকেস', k: 'briefcase job ব্রিফকেস চাকরি অফিস' },
    { e: '🤝', n: 'হ্যান্ডশেক', k: 'handshake deal হ্যান্ডশেক চুক্তি' },
    { e: '🌳', n: 'গাছ', k: 'tree গাছ প্রকৃতি' },
    { e: '🌞', n: 'সূর্য', k: 'sun সূর্য সকাল' },
    { e: '🌧️', n: 'বৃষ্টি', k: 'rain বৃষ্টি আবহাওয়া' },
    { e: '🦋', n: 'প্রজাপতি', k: 'butterfly প্রজাপতি প্রকৃতি' },
    { e: '⛰️', n: 'পাহাড়', k: 'mountain পাহাড় ভ্রমণ' },
    { e: '🌊', n: 'সাগর', k: 'sea wave সাগর ভ্রমণ' }
  ];

  /* 132 NEW icons: [emoji, Bangla name, search keywords].
   * Every emoji below was checked against the 71 distinct emoji already
   * in the app (36 base + 14 clay-only + 21 props-only) — none repeats. */
  var NEW_ICONS = {
    profession: [
      ['👮', 'পুলিশ', 'police পুলিশ আইন শৃঙ্খলা'],
      ['👷', 'নির্মাণ শ্রমিক', 'construction worker নির্মাণ শ্রমিক মিস্ত্রি'],
      ['🕵️', 'গোয়েন্দা', 'detective গোয়েন্দা তদন্ত'],
      ['💂', 'প্রহরী', 'guard প্রহরী পাহারা'],
      ['👨‍⚕️', 'ডাক্তার', 'doctor ডাক্তার চিকিৎসক'],
      ['👩‍🏫', 'শিক্ষিকা', 'teacher শিক্ষিকা শিক্ষক স্কুল'],
      ['👨‍🌾', 'কৃষক', 'farmer কৃষক চাষি ধান'],
      ['👩‍🍳', 'রাঁধুনি', 'cook রাঁধুনি বাবুর্চি রান্না'],
      ['👨‍🔧', 'মেকানিক', 'mechanic মেকানিক মিস্ত্রি গাড়ি'],
      ['👩‍🎨', 'চিত্রশিল্পী', 'artist চিত্রশিল্পী শিল্পী আঁকা'],
      ['👨‍✈️', 'পাইলট', 'pilot পাইলট বিমান'],
      ['👩‍🚀', 'নভোচারী', 'astronaut নভোচারী মহাকাশ'],
      ['🧑‍💻', 'প্রোগ্রামার', 'programmer প্রোগ্রামার কোডার কম্পিউটার'],
      ['👨‍⚖️', 'বিচারক', 'judge বিচারক আদালত'],
      ['🧑‍🔬', 'বিজ্ঞানী', 'scientist বিজ্ঞানী গবেষক ল্যাব'],
      ['👩‍💼', 'অফিস কর্মী', 'office worker অফিস কর্মী চাকরি'],
      ['🧑‍🎤', 'গায়ক', 'singer গায়ক গান'],
      ['🧑‍🏭', 'কারখানা শ্রমিক', 'factory worker কারখানা শ্রমিক'],
      ['👩‍⚕️', 'নার্স', 'nurse নার্স সেবিকা হাসপাতাল'],
      ['🧑‍🚒', 'দমকলকর্মী', 'firefighter দমকলকর্মী আগুন']
    ],
    food: [
      ['🍞', 'পাউরুটি', 'bread পাউরুটি রুটি নাশতা'],
      ['🥐', 'ক্রোয়াসাঁ', 'croissant ক্রোয়াসাঁ নাশতা'],
      ['🥞', 'প্যানকেক', 'pancake প্যানকেক নাশতা'],
      ['🧀', 'পনির', 'cheese পনির'],
      ['🍗', 'মুরগির রান', 'chicken মুরগি মাংস'],
      ['🍟', 'ফ্রেঞ্চ ফ্রাই', 'fries ফ্রেঞ্চ ফ্রাই আলু'],
      ['🌮', 'ট্যাকো', 'taco ট্যাকো'],
      ['🌯', 'বুরিটো', 'burrito বুরিটো'],
      ['🍿', 'পপকর্ন', 'popcorn পপকর্ন সিনেমা'],
      ['🍩', 'ডোনাট', 'donut ডোনাট মিষ্টি'],
      ['🍪', 'কুকি', 'cookie কুকি বিস্কুট'],
      ['🍦', 'আইসক্রিম', 'ice cream আইসক্রিম'],
      ['🍉', 'তরমুজ', 'watermelon তরমুজ ফল'],
      ['🍓', 'স্ট্রবেরি', 'strawberry স্ট্রবেরি ফল'],
      ['🍇', 'আঙুর', 'grapes আঙুর ফল'],
      ['🥭', 'আম', 'mango আম ফল'],
      ['🍌', 'কলা', 'banana কলা ফল'],
      ['🥛', 'দুধ', 'milk দুধ'],
      ['🧃', 'জুস', 'juice জুস শরবত'],
      ['🍵', 'চা', 'tea চা']
    ],
    festival: [
      ['🎄', 'বড়দিনের গাছ', 'christmas tree বড়দিন গাছ'],
      ['🎃', 'হ্যালোইন কুমড়ো', 'halloween pumpkin হ্যালোইন কুমড়ো'],
      ['🎆', 'আতশবাজি', 'fireworks আতশবাজি'],
      ['🎇', 'ফুলঝুরি', 'sparkler ফুলঝুরি আতশবাজি'],
      ['🧨', 'পটকা', 'firecracker পটকা'],
      ['🎊', 'কনফেত্তি', 'confetti কনফেত্তি উদযাপন'],
      ['🎈', 'বেলুন', 'balloon বেলুন'],
      ['🪔', 'প্রদীপ', 'diya lamp প্রদীপ দিয়া আলো'],
      ['🏮', 'লণ্ঠন', 'lantern লণ্ঠন আলো'],
      ['🎎', 'পুতুল', 'dolls পুতুল উৎসব'],
      ['🪅', 'পিনিয়াটা', 'pinata পিনিয়াটা'],
      ['🎀', 'ফিতা', 'ribbon ফিতা উপহার'],
      ['🎪', 'সার্কাস তাঁবু', 'circus সার্কাস তাঁবু'],
      ['🎭', 'নাটকের মুখোশ', 'theatre mask নাটক মুখোশ'],
      ['🥳', 'পার্টির মুখ', 'party face পার্টি আনন্দ'],
      ['🎂', 'জন্মদিনের কেক', 'birthday cake জন্মদিন কেক']
    ],
    vehicle: [
      ['🚌', 'বাস', 'bus বাস'],
      ['🚕', 'ট্যাক্সি', 'taxi ট্যাক্সি'],
      ['🚙', 'জিপ', 'jeep suv জিপ গাড়ি'],
      ['🏍️', 'মোটরসাইকেল', 'motorcycle মোটরসাইকেল বাইক'],
      ['🛵', 'স্কুটার', 'scooter স্কুটার'],
      ['🚲', 'সাইকেল', 'bicycle সাইকেল বাইসাইকেল'],
      ['🚂', 'ট্রেন', 'train ট্রেন রেল'],
      ['🚢', 'জাহাজ', 'ship জাহাজ'],
      ['⛵', 'নৌকা', 'boat sailboat নৌকা'],
      ['🚁', 'হেলিকপ্টার', 'helicopter হেলিকপ্টার'],
      ['🚜', 'ট্রাক্টর', 'tractor ট্রাক্টর'],
      ['🚚', 'ট্রাক', 'truck ট্রাক লরি'],
      ['🚓', 'পুলিশের গাড়ি', 'police car পুলিশ গাড়ি'],
      ['🚑', 'অ্যাম্বুলেন্স', 'ambulance অ্যাম্বুলেন্স'],
      ['🚒', 'দমকলের গাড়ি', 'fire truck দমকল গাড়ি'],
      ['🛺', 'অটোরিকশা', 'auto rickshaw অটোরিকশা রিকশা']
    ],
    social: [
      ['👍', 'লাইক', 'like thumbs up লাইক'],
      ['👎', 'ডিসলাইক', 'dislike thumbs down ডিসলাইক'],
      ['👏', 'হাততালি', 'clap applause হাততালি'],
      ['🙌', 'হাত তোলা', 'hands up হাত তোলা আনন্দ'],
      ['💬', 'মন্তব্য', 'comment speech মন্তব্য কথা'],
      ['🗨️', 'কথার বেলুন', 'speech bubble কথা বেলুন'],
      ['📢', 'লাউডস্পিকার', 'loudspeaker ঘোষণা মাইক'],
      ['🔔', 'ঘণ্টা', 'bell notification ঘণ্টা নোটিফিকেশন'],
      ['📲', 'মোবাইল বার্তা', 'mobile message মোবাইল বার্তা'],
      ['💌', 'প্রেমপত্র', 'love letter প্রেমপত্র চিঠি'],
      ['✉️', 'খাম', 'envelope খাম চিঠি'],
      ['📤', 'পাঠানো', 'send outbox পাঠানো'],
      ['📥', 'ইনবক্স', 'inbox ইনবক্স পাওয়া'],
      ['🔗', 'লিংক', 'link লিংক'],
      ['#️⃣', 'হ্যাশট্যাগ', 'hashtag হ্যাশট্যাগ'],
      ['👥', 'বন্ধুরা', 'friends group বন্ধুরা দল']
    ],
    nature: [
      ['🐶', 'কুকুর', 'dog কুকুর'],
      ['🐱', 'বিড়াল', 'cat বিড়াল'],
      ['🦁', 'সিংহ', 'lion সিংহ'],
      ['🐘', 'হাতি', 'elephant হাতি'],
      ['🐒', 'বানর', 'monkey বানর'],
      ['🦊', 'শিয়াল', 'fox শিয়াল'],
      ['🐼', 'পান্ডা', 'panda পান্ডা'],
      ['🐸', 'ব্যাঙ', 'frog ব্যাঙ'],
      ['🐢', 'কচ্ছপ', 'turtle কচ্ছপ'],
      ['🦜', 'তোতা', 'parrot তোতা পাখি'],
      ['🌵', 'ক্যাকটাস', 'cactus ক্যাকটাস গাছ'],
      ['🍀', 'ভাগ্যের পাতা', 'clover lucky ভাগ্য পাতা']
    ],
    sport: [
      ['🏏', 'ক্রিকেট', 'cricket ক্রিকেট ব্যাট'],
      ['🏸', 'ব্যাডমিন্টন', 'badminton ব্যাডমিন্টন'],
      ['🏀', 'বাস্কেটবল', 'basketball বাস্কেটবল'],
      ['🎾', 'টেনিস', 'tennis টেনিস'],
      ['🏊', 'সাঁতারু', 'swimmer সাঁতার'],
      ['🚴', 'সাইক্লিস্ট', 'cyclist সাইকেল রেস'],
      ['🤸', 'জিমন্যাস্ট', 'gymnast জিমন্যাস্ট'],
      ['🏋️', 'ভারোত্তোলক', 'weightlifter ভারোত্তোলক'],
      ['🎳', 'বোলিং', 'bowling বোলিং'],
      ['🥇', 'সোনার পদক', 'gold medal পদক সোনা']
    ],
    education: [
      ['🖊️', 'কলম', 'pen কলম'],
      ['🖍️', 'ক্রেয়ন', 'crayon ক্রেয়ন রং'],
      ['📐', 'জ্যামিতি', 'geometry triangle জ্যামিতি'],
      ['📏', 'রুলার', 'ruler রুলার স্কেল'],
      ['✂️', 'কাঁচি', 'scissors কাঁচি'],
      ['📝', 'নোট', 'memo note নোট লেখা'],
      ['📅', 'ক্যালেন্ডার', 'calendar ক্যালেন্ডার তারিখ'],
      ['🧮', 'অ্যাবাকাস', 'abacus অ্যাবাকাস হিসাব'],
      ['🔭', 'টেলিস্কোপ', 'telescope টেলিস্কোপ তারা'],
      ['🧲', 'চুম্বক', 'magnet চুম্বক']
    ],
    daily: [
      ['🛁', 'বাথটাব', 'bathtub বাথটাব গোসল'],
      ['🚿', 'শাওয়ার', 'shower শাওয়ার গোসল'],
      ['🧴', 'লোশনের বোতল', 'lotion bottle লোশন'],
      ['🪥', 'টুথব্রাশ', 'toothbrush টুথব্রাশ দাঁত'],
      ['🧺', 'ঝুড়ি', 'basket ঝুড়ি কাপড়'],
      ['🧹', 'ঝাড়ু', 'broom ঝাড়ু পরিষ্কার'],
      ['💈', 'নাপিতের চিহ্ন', 'barber pole নাপিত সেলুন'],
      ['🧳', 'লাগেজ', 'luggage লাগেজ ভ্রমণ'],
      ['🔋', 'ব্যাটারি', 'battery ব্যাটারি চার্জ'],
      ['🔌', 'প্লাগ', 'plug প্লাগ বিদ্যুৎ'],
      ['🕯️', 'মোমবাতি', 'candle মোমবাতি আলো'],
      ['🧸', 'টেডি বিয়ার', 'teddy bear টেডি খেলনা']
    ]
  };

  /* ======================================================================
   * UNIFIED LIBRARY — base 36 + clay + props + 132 new, deduped by emoji.
   * First occurrence wins, so an emoji keeps its earliest category.
   * ==================================================================== */
  function buildLibrary() {
    var out = [], seen = {};
    function add(e, n, c, k) {
      if (!e || seen[e]) return;
      seen[e] = true;
      out.push({ e: e, n: n || '', c: c, k: k || '', q: ((n || '') + ' ' + (k || '') + ' ' + e + ' ' + catLabel(c)).toLowerCase() });
    }
    var base = MC2.iconList || [];
    base.forEach(function (e) { add(e, BASE_NAMES[e] || '', 'main', BASE_NAMES[e] || ''); });
    var clay = (MC2.gaps2 && MC2.gaps2.CLAY_OBJECTS) || null;
    if (Array.isArray(clay) && clay.length) {
      clay.forEach(function (o) { if (o && o.emoji) add(o.emoji, o.name || '', 'clay', (o.name || '') + ' clay ক্লে'); });
    } else {
      FALLBACK_CLAY.forEach(function (o) { add(o.e, o.n, 'clay', o.k); });
    }
    var props = (MC2.gaps3 && MC2.gaps3.props) || null;
    if (Array.isArray(props) && props.length) {
      props.forEach(function (p) { if (p && p.e) add(p.e, p.n || '', 'prop', ((p.k || []).join(' ') + ' ' + (p.n || '') + ' প্রপ')); });
    } else {
      FALLBACK_PROPS.forEach(function (o) { add(o.e, o.n, 'prop', o.k); });
    }
    Object.keys(NEW_ICONS).forEach(function (cat) {
      NEW_ICONS[cat].forEach(function (row) { add(row[0], row[1], cat, row[2]); });
    });
    return out;
  }
  /* Built once at load (the source lists never change at runtime). */
  var LIBRARY = buildLibrary();
  function allIcons() { return LIBRARY.slice(); }
  function countByCategory() {
    var counts = {};
    CATEGORIES.forEach(function (c) { counts[c.id] = 0; });
    LIBRARY.forEach(function (ic) { counts[ic.c] = (counts[ic.c] || 0) + 1; });
    return counts;
  }
  function newIconCount() {
    var n = 0;
    Object.keys(NEW_ICONS).forEach(function (k) { n += NEW_ICONS[k].length; });
    return n;
  }
  function findIcon(emoji) {
    for (var i = 0; i < LIBRARY.length; i++) if (LIBRARY[i].e === emoji) return LIBRARY[i];
    return null;
  }

  /* ======================================================================
   * ENTRANCE ANIMATIONS — pure functions of scene elapsed time `e`.
   * Duration 0.6 s. Returns null once the entrance is finished (e >= 0.6)
   * so the render path is untouched after that. Alpha has a 0.12 floor
   * at e = 0 so the icon is faintly visible, never fully gone.
   * ==================================================================== */
  var ENTRANCE_DUR = 0.6;
  var ENTRANCES = [
    { id: 'none',      label: '— নেই —' },
    { id: 'pop-in',    label: 'পপ-ইন (হঠাৎ ফুটে ওঠা)' },
    { id: 'slide-in',  label: 'স্লাইড-ইন (পাশ থেকে আসা)' },
    { id: 'fade-zoom', label: 'ফেড-জুম (মৃদু বড় হওয়া)' },
    { id: 'bounce-in', label: 'বাউন্স-ইন (লাফিয়ে আসা)' }
  ];
  function findEntrance(id) {
    for (var i = 0; i < ENTRANCES.length; i++) if (ENTRANCES[i].id === id) return ENTRANCES[i];
    return null;
  }
  function entranceOf(scene) {
    if (!scene || typeof scene !== 'object') return 'none';
    var id = scene.iconEntrance || 'none';
    return findEntrance(id) ? id : 'none';
  }
  function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function easeOutBack(p) {
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }
  function easeOutBounce(p) {
    var n1 = 7.5625, d1 = 2.75;
    if (p < 1 / d1) return n1 * p * p;
    if (p < 2 / d1) { p -= 1.5 / d1; return n1 * p * p + 0.75; }
    if (p < 2.5 / d1) { p -= 2.25 / d1; return n1 * p * p + 0.9375; }
    p -= 2.625 / d1; return n1 * p * p + 0.984375;
  }
  /* { scale, dx, dy, alpha } at elapsed e, or null when finished / none. */
  function entranceTransform(id, e) {
    if (!id || id === 'none') return null;
    if (typeof e !== 'number' || isNaN(e) || e < 0) e = 0;
    if (e >= ENTRANCE_DUR) return null;
    var p = Math.max(0, Math.min(1, e / ENTRANCE_DUR));
    if (id === 'pop-in') {
      return { scale: Math.max(0.05, easeOutBack(p)), dx: 0, dy: 0, alpha: 0.12 + 0.88 * p };
    }
    if (id === 'slide-in') {
      return { scale: 1, dx: -80 * (1 - easeOutCubic(p)), dy: 0, alpha: 0.15 + 0.85 * p };
    }
    if (id === 'fade-zoom') {
      return { scale: 0.4 + 0.6 * easeOutCubic(p), dx: 0, dy: 0, alpha: 0.12 + 0.88 * p };
    }
    if (id === 'bounce-in') {
      return { scale: Math.max(0.05, easeOutBounce(p)), dx: 0, dy: -18 * (1 - p) * (1 - p), alpha: 0.12 + 0.88 * Math.min(1, p * 1.6) };
    }
    return null;
  }

  /* ======================================================================
   * TIME — scene elapsed seconds from MC2.playbackTime (same clock as
   * Phase 2 poses and Phase 3 weather). Pure function: the same
   * playbackTime always draws the same frame.
   * ==================================================================== */
  function sceneOffset(idx) {
    var acc = 0, scenes = (MC2.project && MC2.project.scenes) || [];
    for (var i = 0; i < idx && i < scenes.length; i++) acc += (scenes[i].duration || 3.4);
    return acc;
  }
  function sceneElapsed(scene) {
    var scenes = (MC2.project && MC2.project.scenes) || [];
    var idx = scene ? scenes.indexOf(scene) : -1;
    if (idx < 0) idx = MC2.activeSceneIndex || 0;
    var dur = (scene && scene.duration) || ((scenes[idx] && scenes[idx].duration) || 3.4);
    var t = (MC2.playbackTime || 0) - sceneOffset(idx);
    if (t < 0) t = 0;
    if (t > dur) t = dur;
    return t;
  }

  /* ======================================================================
   * RENDER — wrap renderSceneLayout and intercept ONLY the fillText call
   * that draws scene.icon. Every layout that draws an icon (title,
   * metrics, icon, …) and every style funnels through here, so the
   * entrance works everywhere the icon does, with the current transform
   * (style translate/scale) and the existing iconMotion offset intact.
   * The patch lives only for the duration of this one call and is
   * restored in a finally block.
   * ==================================================================== */
  wrap('renderSceneLayout', function (orig, args) {
    var ctx = args[0], scene = args[3] || {};
    var ent = entranceOf(scene);
    if (!ent || ent === 'none' || !scene.icon || !ctx || typeof ctx.fillText !== 'function') {
      return orig.apply(this, args);
    }
    var tr = entranceTransform(ent, sceneElapsed(scene));
    if (!tr) return orig.apply(this, args);
    var origFill = ctx.fillText;
    var iconStr = scene.icon;
    ctx.fillText = function (text) {
      if (text !== iconStr) return origFill.apply(ctx, arguments);
      var x = arguments[1], y = arguments[2];
      ctx.save();
      if (tr.alpha < 1) ctx.globalAlpha = (ctx.globalAlpha || 1) * tr.alpha;
      ctx.translate(x + (tr.dx || 0), y + (tr.dy || 0));
      if (tr.scale !== 1) ctx.scale(tr.scale, tr.scale);
      ctx.translate(-x, -y);
      try { return origFill.apply(ctx, arguments); }
      finally { ctx.restore(); }
    };
    try { return orig.apply(this, args); }
    finally { ctx.fillText = origFill; }
  });

  /* ======================================================================
   * UI — unified picker + entrance select in the inspector "icon" tab.
   * The grid keeps id #mmIconGrid and each item keeps the base classes
   * (.mm-icon-item, data-icon), so the base click binding in
   * bindInspectorInputs sets scene.icon exactly as before. Only the
   * grid's CONTENTS and the extra select below the motion select are new.
   * ==================================================================== */
  function pickerHtml() {
    var scene = curScene();
    var counts = countByCategory();
    var total = LIBRARY.length;
    var groups = CATEGORIES.map(function (cat) {
      var items = LIBRARY.filter(function (ic) { return ic.c === cat.id; });
      if (!items.length) return '';
      var cells = items.map(function (ic) {
        return '<div class="mm-icon-item' + (scene.icon === ic.e ? ' active' : '') + '" data-icon="' + esc(ic.e) + '" data-g11-search="' + esc(ic.q) + '" title="' + esc(ic.n || ic.e) + '">' + esc(ic.e) + '</div>';
      }).join('');
      return '<div class="mc2g11-cat" data-g11-catbox="' + cat.id + '">'
        + '<div class="mc2g11-cat-head" data-g11-cat="' + cat.id + '" style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;padding:7px 2px;font-size:12px;font-weight:700;color:#e2e8f0;border-bottom:1px solid #1e293b">'
        + '<span>' + esc(cat.label) + ' <span style="color:#94a3b8;font-weight:400">(' + bn(items.length) + ')</span></span>'
        + '<span class="mc2g11-chev" style="color:#94a3b8">▾</span></div>'
        + '<div class="mm-icon-grid mc2g11-cat-body" style="max-height:none;overflow:visible;margin-top:8px;margin-bottom:10px">' + cells + '</div>'
        + '</div>';
    }).join('');
    return '<div style="display:flex;gap:6px;margin-bottom:6px">'
      + '<input type="text" id="mc2g11IconSearch" class="mm-input" placeholder="🔍 আইকন খুঁজুন — যেমন: ডাক্তার, কেক, বাস" value="' + esc(G._q) + '" style="flex:1" />'
      + '</div>'
      + '<div id="mc2g11IconCount" style="font-size:11px;color:#94a3b8;margin-bottom:8px">মোট ' + bn(total) + 'টি আইকন • খুঁজে বাছুন বা বিভাগ খুলে দেখুন</div>'
      + '<div id="mmIconGrid">' + groups + '</div>'
      + '<div id="mc2g11NoResult" style="display:none;font-size:12px;color:#94a3b8;padding:10px 0">কিছু পাওয়া যায়নি — অন্য শব্দ লিখে দেখুন।</div>';
  }
  function entranceSelectHtml() {
    var scene = curScene();
    var cur = entranceOf(scene);
    var opts = ENTRANCES.map(function (en) {
      return '<option value="' + en.id + '"' + (cur === en.id ? ' selected' : '') + '>' + esc(en.label) + '</option>';
    }).join('');
    return '<div style="margin-top:12px">'
      + '<div style="font-size:12px;color:#94a3b8;margin-bottom:6px">আইকনের আগমন (Entrance Animation):</div>'
      + '<select class="mm-select" id="mmIconEntranceSelect">' + opts + '</select>'
      + '<div style="font-size:11px;color:#64748b;margin-top:4px">দৃশ্য শুরু হলে আইকনটি এভাবে আসবে (০.৬ সেকেন্ড) — প্রিভিউ, স্ক্রাব ও এক্সপোর্টে একইভাবে।</div>'
      + '</div>';
  }

  wrap('renderInspectorBody', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] !== 'icon') return html;
      /* 1) Replace the flat 36-icon grid with the unified picker. */
      var start = html.indexOf('<div class="mm-icon-grid" id="mmIconGrid">');
      var endMark = '<div style="margin-top:12px">';
      var end = start >= 0 ? html.indexOf(endMark, start) : -1;
      if (start >= 0 && end > start) {
        html = html.slice(0, start) + pickerHtml() + '\n          ' + html.slice(end);
      }
      /* 2) Entrance select right after the motion select. */
      var ms = html.indexOf('id="mmIconMotionSelect"');
      if (ms >= 0) {
        var close = html.indexOf('</select>', ms);
        if (close >= 0) html = html.slice(0, close + 9) + entranceSelectHtml() + html.slice(close + 9);
      }
    } catch (e) {}
    return html;
  });

  /* Search filter: hide non-matching items + empty groups, update count. */
  function applyFilter() {
    var grid = $('mmIconGrid');
    if (!grid) return;
    var q = String(G._q || '').trim().toLowerCase();
    var visible = 0;
    var items = grid.querySelectorAll('.mm-icon-item');
    for (var i = 0; i < items.length; i++) {
      var hay = items[i].getAttribute('data-g11-search') || '';
      var show = !q || hay.indexOf(q) !== -1;
      items[i].style.display = show ? '' : 'none';
      if (show) visible++;
    }
    var boxes = grid.querySelectorAll('[data-g11-catbox]');
    for (var j = 0; j < boxes.length; j++) {
      var any = false;
      var kids = boxes[j].querySelectorAll('.mm-icon-item');
      for (var k = 0; k < kids.length; k++) if (kids[k].style.display !== 'none') { any = true; break; }
      boxes[j].style.display = any ? '' : 'none';
    }
    var count = $('mc2g11IconCount');
    if (count) {
      count.textContent = q
        ? 'দেখাচ্ছে ' + bn(visible) + 'টি / মোট ' + bn(LIBRARY.length) + 'টি আইকন'
        : 'মোট ' + bn(LIBRARY.length) + 'টি আইকন • খুঁজে বাছুন বা বিভাগ খুলে দেখুন';
    }
    var none = $('mc2g11NoResult');
    if (none) none.style.display = visible === 0 ? '' : 'none';
  }

  /* ── delegated events on #tool2Card (survives inspector re-renders) ─── */
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el || el.id !== 'mc2g11IconSearch') return;
      G._q = el.value;
      applyFilter();
    });
    card.addEventListener('click', function (ev) {
      var head = ev.target && ev.target.closest ? ev.target.closest('[data-g11-cat]') : null;
      if (!head) return;
      var box = head.parentNode;
      if (!box) return;
      var body = box.querySelector('.mc2g11-cat-body');
      var chev = head.querySelector('.mc2g11-chev');
      if (!body) return;
      var hidden = body.style.display === 'none';
      body.style.display = hidden ? '' : 'none';
      if (chev) chev.textContent = hidden ? '▾' : '▸';
    });
    card.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || el.id !== 'mmIconEntranceSelect') return;
      var scene = curScene();
      scene.iconEntrance = el.value;
      refreshCanvas();
    });
  }
  /* Re-apply the search filter after any inspector re-render (the input
   * keeps its value from G._q, but the items are freshly rendered). */
  wrap('updateInspector', function (orig, args) {
    var r = orig.apply(this, args);
    try { if (G._q) applyFilter(); } catch (e) {}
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
  window.MC2Icons = {
    version: 'gaps11-phase11-p5',
    allIcons: allIcons,
    countByCategory: countByCategory,
    newIconCount: newIconCount,
    findIcon: findIcon,
    categories: CATEGORIES,
    entrances: ENTRANCES,
    entranceOf: entranceOf,
    entranceTransform: entranceTransform,
    entranceDuration: ENTRANCE_DUR,
    sceneElapsed: sceneElapsed,
    applyFilter: applyFilter
  };
  G.allIcons = allIcons;
  G.countByCategory = countByCategory;
  G.newIconCount = newIconCount;
  G.entrances = ENTRANCES;
  G.entranceTransform = entranceTransform;
  G.sceneElapsed = sceneElapsed;
})();
