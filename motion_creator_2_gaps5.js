/**
 * Motion Creator 2 — Phase 5 gaps (gaps5)
 * ============================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> gaps2 -> gaps3 -> gaps4 -> gaps5 (this file).
 *
 * Items built here (all original code, written for this project):
 *  1. Style count gap — 14 new original styles (254 -> 268), matching
 *     BanglaMotionPro's verified total of 268 BY COUNT only. Every
 *     name, palette and composition below is our own original; no
 *     Look name, preview video, artwork or branding from any
 *     third-party app is copied. renderType values are all reused
 *     from the engine's existing renderers. New styles go to the
 *     thinnest categories first (UI 3, News 2, Education 2, Islamic 2,
 *     BD Ads 1, Travel 1, Story 1, Cartoon 1, Professional 1).
 *  2. BGM count gap — 67 new original synthesized BGM tracks
 *     (34 -> 101), matching their verified total of 101 BY COUNT
 *     only. Same WebAudio technique as the engine / gaps1 / gaps4:
 *     a note set + wave type + step time per track (see
 *     G5_BGM_PATTERNS below). No copyrighted audio, no downloads.
 *     Tracks are spread across all 14 BGM categories, thinnest first
 *     (Festival +7, Cartoon +7, Cinematic +6, Kids +6, Islamic +6,
 *     Education/Travel/News/Food/Sports +5, Tech +4, Promo +3,
 *     Business +2, Story +1).
 *
 * Free tier / BYOK only. No secret is stored in this file.
 * No branding, artwork, icon library, proprietary format, or code
 * from any third-party app is copied here.
 */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── state (all new state lives under MC2.gaps5) ─────────────────────── */
  MC2.gaps5 = MC2.gaps5 || {};
  var G = MC2.gaps5;
  G._bgmBaseVol = 0;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function toast(t, m) {
    if (typeof window.showToast === 'function') { try { window.showToast(t, m); return; } catch (e) {} }
    if (window.console) console.log('[MC2 gaps5] ' + t + ' — ' + (m || ''));
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ======================================================================
   * ITEM 1 — 14 NEW original style templates (254 -> 268)
   * ==================================================================== */
  var NEW_STYLES = [
    // UI Motion (3) — thinnest category
    { id: 'g5_app_night', category: 'ui', name: 'App Night', desc: 'অ্যাপের রাত — গাঢ় নীল, সায়ান হাইলাইট', bg: '#0a0f1e', fg: '#e0f2fe', accent: '#22d3ee', badge: 'অ্যাপ', renderType: 'browser' },
    { id: 'g5_widget_pop', category: 'ui', name: 'Widget Pop', desc: 'উইজেট কার্ড — হালকা হলুদ, বড় বাক্স', bg: '#fefce8', fg: '#1c1917', accent: '#f59e0b', badge: 'উইজেট', renderType: 'bento' },
    { id: 'g5_hud_pulse', category: 'ui', name: 'HUD Pulse', desc: 'হেডস-আপ ডিসপ্লে — সায়ান পালস, গোলাপি ঝলক', bg: '#04121a', fg: '#a5f3fc', accent: '#f472b6', badge: 'HUD', renderType: 'hud' },
    // News (2)
    { id: 'g5_desk_midnight', category: 'news', name: 'Desk Midnight', desc: 'মধ্যরাতের ডেস্ক — নেভি, আকাশি হাইলাইট', bg: '#0f172a', fg: '#f1f5f9', accent: '#38bdf8', badge: 'ডেস্ক', renderType: 'news' },
    { id: 'g5_ticker_red', category: 'news', name: 'Ticker Red', desc: 'লাল টিকার — গাঢ় লাল, সোনালি লেখা', bg: '#7f1d1d', fg: '#fef2f2', accent: '#fbbf24', badge: 'টিকার', renderType: 'ticker' },
    // Education (2)
    { id: 'g5_math_magic', category: 'education', name: 'Math Magic', desc: 'গণিতের জাদু — গাঢ় নীল বোর্ড, হলুদ চক', bg: '#1e3a5f', fg: '#f8fafc', accent: '#fde047', badge: 'গণিত', renderType: 'chalk' },
    { id: 'g5_science_lab', category: 'education', name: 'Science Lab', desc: 'বিজ্ঞান ল্যাব — হালকা সায়ান, নীল নকশা', bg: '#ecfeff', fg: '#164e63', accent: '#06b6d4', badge: 'বিজ্ঞান', renderType: 'blueprint' },
    // Islamic & Festival (2)
    { id: 'g5_noor_glow', category: 'islamic', name: 'Noor Glow', desc: 'নূরের আলো — গভীর সবুজ, সোনালি জ্যোতি', bg: '#052e16', fg: '#fef9c3', accent: '#fbbf24', badge: 'নূর', renderType: 'gold' },
    { id: 'g5_jummah_green', category: 'islamic', name: 'Jummah Green', desc: 'জুমার সবুজ — পান্না সবুজ, হালকা হলুদ', bg: '#064e3b', fg: '#ecfdf5', accent: '#fde68a', badge: 'জুমা', renderType: 'emerald' },
    // BD Ad Styles (1)
    { id: 'g5_bazaar_night', category: 'bdads', name: 'Bazaar Night', desc: 'রাতের বাজার — নিয়ন গোলাপি, উষ্ণ হলুদ', bg: '#1c1917', fg: '#fde68a', accent: '#fb7185', badge: 'রাতের বাজার', renderType: 'neon' },
    // Travel & Nature (1)
    { id: 'g5_river_delta', category: 'travel', name: 'River Delta', desc: 'নদীর মোহনা — গভীর নীল, ঢেউয়ের সবুজ', bg: '#082f49', fg: '#e0f2fe', accent: '#34d399', badge: 'নদী', renderType: 'wave' },
    // Story & Mystery (1)
    { id: 'g5_moonlight_tale', category: 'story', name: 'Moonlight Tale', desc: 'চাঁদের আলোর গল্প — বেগুনি রাত, ল্যাভেন্ডার', bg: '#1e1b4b', fg: '#e0e7ff', accent: '#c4b5fd', badge: 'চাঁদ', renderType: 'cinema' },
    // Cartoon (1)
    { id: 'g5_bubble_toon', category: 'cartoon', name: 'Bubble Toon', desc: 'বাবল টুন — হালকা বেগুনি, হলুদ বাবল', bg: '#fdf4ff', fg: '#701a75', accent: '#facc15', badge: 'বাবল', renderType: 'sticker' },
    // Professional (1)
    { id: 'g5_exec_dark', category: 'professional', name: 'Exec Dark', desc: 'এক্সিকিউটিভ ডার্ক — চারকোল, পান্না হাইলাইট', bg: '#111827', fg: '#e5e7eb', accent: '#10b981', badge: 'এক্সিকিউটিভ', renderType: 'flat_corp' }
  ];
  if (Array.isArray(MC2.templates)) {
    NEW_STYLES.forEach(function (s) {
      if (!MC2.templates.some(function (t) { return t.id === s.id; })) MC2.templates.push(s);
    });
  }
  G.newStyles = NEW_STYLES;
  G.totalStyles = MC2.templates ? MC2.templates.length : 0;

  /* ======================================================================
   * ITEM 2 — 67 NEW original synthesized BGM tracks (34 -> 101)
   * Same WebAudio technique as the engine / gaps1 / gaps4: each track
   * maps to a note set + wave type + step time (G5_BGM_PATTERNS).
   * ==================================================================== */
  var NEW_BGM = [
    // Festival (7) — thinnest category
    { id: 'g5_ekushey_feb', name: 'Ekushey Feb', category: 'festival', badge: 'ফেব্রুয়ারি', desc: '২১শে ফেব্রুয়ারি — ভাষার প্রতি শ্রদ্ধা, গম্ভীর ও আবেগী', bpm: 96, mood: 'ekushey' },
    { id: 'g5_durga_dhak', name: 'Durga Dhak', category: 'festival', badge: 'পূজা', desc: 'দুর্গাপূজা — ঢাকের তালে উৎসব', bpm: 132, mood: 'dhak' },
    { id: 'g5_christmas_bell', name: 'Christmas Bell', category: 'festival', badge: 'বড়দিন', desc: 'বড়দিন — ঘণ্টা ও উষ্ণ সুর', bpm: 104, mood: 'xmas' },
    { id: 'g5_holi_color', name: 'Holi Color', category: 'festival', badge: 'হোলি', desc: 'হোলি উৎসব — রঙিন ও চঞ্চল', bpm: 122, mood: 'holi' },
    { id: 'g5_eid_morning', name: 'Eid Morning', category: 'festival', badge: 'ঈদ সকাল', desc: 'ঈদের সকাল — আনন্দ ও শান্তি', bpm: 112, mood: 'eidmorning' },
    { id: 'g5_noboborsho', name: 'Noboborsho', category: 'festival', badge: 'নববর্ষ', desc: 'বাংলা নববর্ষ — মঙ্গল শোভাযাত্রার তাল', bpm: 118, mood: 'noboborsho' },
    { id: 'g5_lantern_night', name: 'Lantern Night', category: 'festival', badge: 'ফানুস', desc: 'ফানুস ও আলোর রাত — নরম ও স্বপ্নিল', bpm: 88, mood: 'lantern' },
    // Cartoon (7)
    { id: 'g5_toon_chase', name: 'Toon Chase', category: 'cartoon', badge: 'দৌড়', desc: 'কার্টুন দৌড়ঝাঁপ — দ্রুত ও হাস্যকর', bpm: 138, mood: 'chase' },
    { id: 'g5_baby_lullaby', name: 'Baby Lullaby', category: 'cartoon', badge: 'ঘুম', desc: 'শিশুর ঘুমপাড়ানি — খুব নরম ও ধীর', bpm: 72, mood: 'lullaby' },
    { id: 'g5_robot_buddy', name: 'Robot Buddy', category: 'cartoon', badge: 'রোবট', desc: 'রোবট বন্ধুর গল্প — বর্গাকার সিন্থ সুর', bpm: 116, mood: 'robot' },
    { id: 'g5_magic_school', name: 'Magic School', category: 'cartoon', badge: 'জাদু', desc: 'জাদুর স্কুল — রহস্য ও কৌতূহল', bpm: 108, mood: 'magic' },
    { id: 'g5_jungle_crew', name: 'Jungle Crew', category: 'cartoon', badge: 'জঙ্গল', desc: 'জঙ্গলের অভিযান — চঞ্চল ড্রাম সুর', bpm: 120, mood: 'jungle' },
    { id: 'g5_pirate_map', name: 'Pirate Map', category: 'cartoon', badge: 'জলদস্যু', desc: 'জলদস্যুর অভিযান — সাহসী ও মজার', bpm: 124, mood: 'pirate' },
    { id: 'g5_candy_shop', name: 'Candy Shop', category: 'cartoon', badge: 'মিষ্টি', desc: 'মিষ্টির দোকান — মিষ্টি ও খেলনা-সুর', bpm: 126, mood: 'candy' },
    // Cinematic (6)
    { id: 'g5_epic_dawn', name: 'Epic Dawn', category: 'cinematic', badge: 'মহাকাব্য', desc: 'মহাকাব্যিক ভোর — ধীরে ধীরে উত্থান', bpm: 90, mood: 'epicdawn' },
    { id: 'g5_final_battle', name: 'Final Battle', category: 'cinematic', badge: 'লড়াই', desc: 'শেষ লড়াই — তীব্র ও নাটকীয়', bpm: 136, mood: 'battle' },
    { id: 'g5_hero_return', name: 'Hero Return', category: 'cinematic', badge: 'নায়ক', desc: 'নায়কের ফেরা — বিজয়ী ও আবেগী', bpm: 100, mood: 'hero' },
    { id: 'g5_slow_reveal', name: 'Slow Reveal', category: 'cinematic', badge: 'উন্মোচন', desc: 'ধীরে ধীরে উন্মোচন — রহস্যময় ও গভীর', bpm: 80, mood: 'reveal' },
    { id: 'g5_chase_night', name: 'Chase Night', category: 'cinematic', badge: 'ধাওয়া', desc: 'রাতের ধাওয়া — টানটান ও দ্রুত', bpm: 134, mood: 'chasenight' },
    { id: 'g5_triumph_gate', name: 'Triumph Gate', category: 'cinematic', badge: 'বিজয়', desc: 'বিজয়ের মুহূর্ত — উজ্জ্বল ও গর্বিত', bpm: 110, mood: 'triumph' },
    // Kids (6)
    { id: 'g5_abc_song', name: 'ABC Song', category: 'kids', badge: 'অক্ষর', desc: 'অক্ষর শেখা — সহজ ও আনন্দের সুর', bpm: 110, mood: 'abc' },
    { id: 'g5_counting_fun', name: 'Counting Fun', category: 'kids', badge: 'গণনা', desc: '১-২-৩ গুনতে শেখা — ছন্দে ছন্দে', bpm: 116, mood: 'counting' },
    { id: 'g5_animal_parade', name: 'Animal Parade', category: 'kids', badge: 'পশু', desc: 'পশুদের মিছিল — হাঁটা-চলার তালে', bpm: 122, mood: 'animals' },
    { id: 'g5_rainy_play', name: 'Rainy Play', category: 'kids', badge: 'বৃষ্টি খেলা', desc: 'বৃষ্টিতে খেলা — ভিজে ভিজে আনন্দ', bpm: 118, mood: 'rainyplay' },
    { id: 'g5_kite_sky', name: 'Kite Sky', category: 'kids', badge: 'ঘুড়ি', desc: 'ঘুড়ি ওড়ানো — হালকা ও উড়ন্ত', bpm: 112, mood: 'kite' },
    { id: 'g5_birthday_bash', name: 'Birthday Bash', category: 'kids', badge: 'জন্মদিন', desc: 'জন্মদিনের পার্টি — খুশি ও হইচই', bpm: 128, mood: 'birthday' },
    // Islamic (6)
    { id: 'g5_fajr_light', name: 'Fajr Light', category: 'islamic', badge: 'ফজর', desc: 'ফজরের ভোর — শান্ত ও পবিত্র', bpm: 78, mood: 'fajr' },
    { id: 'g5_quran_tajweed', name: 'Quran Tajweed', category: 'islamic', badge: 'কুরআন', desc: 'কুরআন তিলাওয়াতের পেছনে — গভীর ও শান্ত', bpm: 74, mood: 'tajweed' },
    { id: 'g5_madrasa_day', name: 'Madrasa Day', category: 'islamic', badge: 'মাদ্রাসা', desc: 'মাদ্রাসার দিন — শৃঙ্খলা ও শান্তি', bpm: 94, mood: 'madrasa' },
    { id: 'g5_hajj_journey', name: 'Hajj Journey', category: 'islamic', badge: 'হজ', desc: 'হজের সফর — আবেগ ও ভক্তি', bpm: 86, mood: 'hajj' },
    { id: 'g5_nasheed_soft', name: 'Nasheed Soft', category: 'islamic', badge: 'নাশিদ', desc: 'নরম নাশিদ — কণ্ঠসুরের মতো সুর', bpm: 90, mood: 'nasheed' },
    { id: 'g5_iftar_table', name: 'Iftar Table', category: 'islamic', badge: 'ইফতার', desc: 'ইফতারের আনন্দ — উষ্ণ ও পারিবারিক', bpm: 98, mood: 'iftar' },
    // Education (5)
    { id: 'g5_math_puzzle', name: 'Math Puzzle', category: 'education', badge: 'গণিত', desc: 'গণিতের ধাঁধা — চিন্তা ও কৌতূহল', bpm: 104, mood: 'mathpuzzle' },
    { id: 'g5_english_class', name: 'English Class', category: 'education', badge: 'ইংরেজি', desc: 'ইংরেজি ক্লাস — স্পষ্ট ও মনোযোগী', bpm: 100, mood: 'english' },
    { id: 'g5_history_tales', name: 'History Tales', category: 'education', badge: 'ইতিহাস', desc: 'ইতিহাসের গল্প — গম্ভীর ও কাহিনিময়', bpm: 88, mood: 'history' },
    { id: 'g5_coding_kids', name: 'Coding Kids', category: 'education', badge: 'কোডিং', desc: 'কোডিং শেখা — আধুনিক ও চঞ্চল', bpm: 118, mood: 'coding' },
    { id: 'g5_exam_hall', name: 'Exam Hall', category: 'education', badge: 'পরীক্ষা', desc: 'পরীক্ষার হল — নীরব ও মনোযোগী', bpm: 84, mood: 'examhall' },
    // Travel (5)
    { id: 'g5_river_cruise', name: 'River Cruise', category: 'travel', badge: 'নদী', desc: 'নদীতে ভ্রমণ — ঢেউয়ের ছন্দে', bpm: 96, mood: 'cruise' },
    { id: 'g5_mountain_trek', name: 'Mountain Trek', category: 'travel', badge: 'ট্রেক', desc: 'পাহাড়ি ট্রেক — ধাপে ধাপে উত্থান', bpm: 108, mood: 'trek' },
    { id: 'g5_desert_dusk', name: 'Desert Dusk', category: 'travel', badge: 'মরু', desc: 'মরুর সন্ধ্যা — নিস্তব্ধ ও বিস্তৃত', bpm: 86, mood: 'desert' },
    { id: 'g5_city_lights', name: 'City Lights', category: 'travel', badge: 'শহর', desc: 'শহরের রাতের আলো — আধুনিক ও ঝলমলে', bpm: 114, mood: 'citylights' },
    { id: 'g5_island_breeze', name: 'Island Breeze', category: 'travel', badge: 'দ্বীপ', desc: 'দ্বীপের হাওয়া — নরম ও মুক্ত', bpm: 92, mood: 'island' },
    // News (5)
    { id: 'g5_morning_brief', name: 'Morning Brief', category: 'news', badge: 'সকাল', desc: 'সকালের খবর — সতেজ ও পেশাদার', bpm: 116, mood: 'brief' },
    { id: 'g5_investigate', name: 'Investigate', category: 'news', badge: 'তদন্ত', desc: 'তদন্তের গল্প — টানটান ও গম্ভীর', bpm: 100, mood: 'investigate' },
    { id: 'g5_weather_watch', name: 'Weather Watch', category: 'news', badge: 'আবহাওয়া', desc: 'আবহাওয়ার খবর — হালকা ও তথ্যপূর্ণ', bpm: 108, mood: 'weather' },
    { id: 'g5_sports_desk', name: 'Sports Desk', category: 'news', badge: 'খেলা', desc: 'খেলার খবর — উত্তেজনা ও গতি', bpm: 124, mood: 'sportsdesk' },
    { id: 'g5_election_night', name: 'Election Night', category: 'news', badge: 'নির্বাচন', desc: 'নির্বাচনের রাত — অপেক্ষা ও টানটান', bpm: 112, mood: 'election' },
    // Food (5)
    { id: 'g5_biriyani_night', name: 'Biriyani Night', category: 'food', badge: 'বিরিয়ানি', desc: 'বিরিয়ানির ঘ্রাণ — উৎসব ও আড্ডা', bpm: 110, mood: 'biriyani' },
    { id: 'g5_tea_stall', name: 'Tea Stall', category: 'food', badge: 'চা', desc: 'চায়ের দোকানের আড্ডা — উষ্ণ ও গল্পময়', bpm: 98, mood: 'teastall' },
    { id: 'g5_sweet_misti', name: 'Sweet Misti', category: 'food', badge: 'মিষ্টি', desc: 'মিষ্টির দোকান — মিষ্টি ও আনন্দের সুর', bpm: 106, mood: 'misti' },
    { id: 'g5_fisherman_catch', name: 'Fisherman Catch', category: 'food', badge: 'মাছ', desc: 'জেলের মাছ ধরা — ভোরের কাজের সুর', bpm: 114, mood: 'fisherman' },
    { id: 'g5_bbq_evening', name: 'BBQ Evening', category: 'food', badge: 'বারবিকিউ', desc: 'বারবিকিউ সন্ধ্যা — আগুন ও আড্ডা', bpm: 120, mood: 'bbq' },
    // Sports (5)
    { id: 'g5_football_goal', name: 'Football Goal', category: 'sports', badge: 'গোল', desc: 'ফুটবল গোল — জোরালো ও উত্তেজিত', bpm: 134, mood: 'goal' },
    { id: 'g5_marathon_run', name: 'Marathon Run', category: 'sports', badge: 'ম্যারাথন', desc: 'ম্যারাথন দৌড় — ছন্দে ছন্দে দৌড়', bpm: 128, mood: 'marathon' },
    { id: 'g5_swim_lane', name: 'Swim Lane', category: 'sports', badge: 'সাঁতার', desc: 'সাঁতারের ছন্দ — ঢেউয়ের মতো', bpm: 116, mood: 'swim' },
    { id: 'g5_boxing_bell', name: 'Boxing Bell', category: 'sports', badge: 'বক্সিং', desc: 'বক্সিং রিং — ঘণ্টা ও তাল', bpm: 130, mood: 'boxing' },
    { id: 'g5_yoga_morning', name: 'Yoga Morning', category: 'sports', badge: 'যোগা', desc: 'সকালের যোগা — শান্ত ও গভীর শ্বাস', bpm: 76, mood: 'yoga' },
    // Tech (4)
    { id: 'g5_ai_lab', name: 'AI Lab', category: 'tech', badge: 'এআই', desc: 'এআই ল্যাব — ভবিষ্যতের সুর', bpm: 122, mood: 'ailab' },
    { id: 'g5_app_launch', name: 'App Launch', category: 'tech', badge: 'লঞ্চ', desc: 'অ্যাপ লঞ্চ — আধুনিক ও উত্তেজিত', bpm: 126, mood: 'applaunch' },
    { id: 'g5_cyber_shield', name: 'Cyber Shield', category: 'tech', badge: 'সাইবার', desc: 'সাইবার নিরাপত্তা — গম্ভীর ও সতর্ক', bpm: 110, mood: 'cyber' },
    { id: 'g5_drone_sky', name: 'Drone Sky', category: 'tech', badge: 'ড্রোন', desc: 'ড্রোনের আকাশ — উড়ন্ত ও আধুনিক', bpm: 118, mood: 'drone' },
    // Promo (3)
    { id: 'g5_flash_deal', name: 'Flash Deal', category: 'promo', badge: 'ফ্ল্যাশ', desc: 'ফ্ল্যাশ ডিল — জরুরি ও লোভনীয়', bpm: 132, mood: 'flashdeal' },
    { id: 'g5_grand_open', name: 'Grand Open', category: 'promo', badge: 'উদ্বোধন', desc: 'গ্র্যান্ড ওপেনিং — জমকালো ও আনন্দের', bpm: 120, mood: 'grandopen' },
    { id: 'g5_mega_sale', name: 'Mega Sale', category: 'promo', badge: 'মেগা সেল', desc: 'মেগা সেল — ধামাকা অফার', bpm: 136, mood: 'megasale' },
    // Business (2)
    { id: 'g5_board_meeting', name: 'Board Meeting', category: 'business', badge: 'বোর্ড', desc: 'বোর্ড মিটিং — পেশাদার ও স্থির', bpm: 104, mood: 'board' },
    { id: 'g5_stock_rise', name: 'Stock Rise', category: 'business', badge: 'শেয়ার', desc: 'শেয়ার উত্থান — আশাবাদী ও গতিময়', bpm: 112, mood: 'stockrise' },
    // Story (1)
    { id: 'g5_old_letter', name: 'Old Letter', category: 'story', badge: 'চিঠি', desc: 'পুরনো চিঠি — স্মৃতি ও আবেগ', bpm: 84, mood: 'letter' }
  ];
  if (Array.isArray(MC2.bgmTracks)) {
    NEW_BGM.forEach(function (t) {
      if (!MC2.bgmTracks.some(function (x) { return x.id === t.id; })) MC2.bgmTracks.push(t);
    });
  }
  G.newBgmTracks = NEW_BGM;
  G.totalBgm = MC2.bgmTracks ? MC2.bgmTracks.length : 0;

  /* Original synth patterns for the 67 new tracks (notes in Hz). */
  var G5_BGM_PATTERNS = {
    g5_ekushey_feb:    { notes: [146.83, 174.61, 196, 220, 261.63, 293.66], type: 'sine', step: 0.28, pulse: false },
    g5_durga_dhak:     { notes: [146.83, 174.61, 220, 261.63, 293.66, 349.23], type: 'triangle', step: 0.14, pulse: true },
    g5_christmas_bell: { notes: [523.25, 587.33, 659.25, 783.99, 880], type: 'triangle', step: 0.22, pulse: false },
    g5_holi_color:     { notes: [261.63, 293.66, 329.63, 392, 440, 523.25], type: 'triangle', step: 0.17, pulse: false },
    g5_eid_morning:    { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.20, pulse: false },
    g5_noboborsho:     { notes: [196, 220, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.16, pulse: true },
    g5_lantern_night:  { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.30, pulse: false },
    g5_toon_chase:     { notes: [392, 440, 523.25, 587.33, 659.25, 783.99], type: 'triangle', step: 0.13, pulse: true },
    g5_baby_lullaby:   { notes: [196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.36, pulse: false },
    g5_robot_buddy:    { notes: [220, 261.63, 293.66, 349.23, 392, 440], type: 'sawtooth', step: 0.18, pulse: false },
    g5_magic_school:   { notes: [220, 261.63, 293.66, 329.63, 392, 440], type: 'triangle', step: 0.21, pulse: false },
    g5_jungle_crew:    { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.15, pulse: true },
    g5_pirate_map:     { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.16, pulse: true },
    g5_candy_shop:     { notes: [329.63, 369.99, 415.30, 493.88, 554.37, 659.25], type: 'sine', step: 0.17, pulse: false },
    g5_epic_dawn:      { notes: [130.81, 155.56, 196, 220, 261.63, 293.66], type: 'sine', step: 0.28, pulse: false },
    g5_final_battle:   { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23], type: 'sawtooth', step: 0.13, pulse: true },
    g5_hero_return:    { notes: [220, 277.18, 329.63, 392, 440, 493.88, 554.37], type: 'triangle', step: 0.22, pulse: false },
    g5_slow_reveal:    { notes: [196, 233.08, 261.63, 293.66, 349.23, 392], type: 'sine', step: 0.32, pulse: false },
    g5_chase_night:    { notes: [164.81, 196, 220, 246.94, 293.66, 329.63], type: 'sawtooth', step: 0.14, pulse: true },
    g5_triumph_gate:   { notes: [233.08, 261.63, 293.66, 349.23, 392, 440], type: 'triangle', step: 0.19, pulse: false },
    g5_abc_song:       { notes: [261.63, 293.66, 329.63, 392, 440, 523.25], type: 'triangle', step: 0.20, pulse: false },
    g5_counting_fun:   { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.19, pulse: false },
    g5_animal_parade:  { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.16, pulse: true },
    g5_rainy_play:     { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.20, pulse: false },
    g5_kite_sky:       { notes: [220, 261.63, 293.66, 329.63, 392, 493.88], type: 'triangle', step: 0.21, pulse: false },
    g5_birthday_bash:  { notes: [329.63, 369.99, 415.30, 493.88, 554.37, 659.25], type: 'triangle', step: 0.16, pulse: true },
    g5_fajr_light:     { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.33, pulse: false },
    g5_quran_tajweed:  { notes: [110, 130.81, 146.83, 164.81, 196, 220], type: 'sine', step: 0.35, pulse: false },
    g5_madrasa_day:    { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.24, pulse: false },
    g5_hajj_journey:   { notes: [130.81, 155.56, 196, 220, 261.63, 293.66], type: 'sine', step: 0.29, pulse: false },
    g5_nasheed_soft:   { notes: [164.81, 196, 220, 246.94, 293.66, 329.63], type: 'sine', step: 0.26, pulse: false },
    g5_iftar_table:    { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.22, pulse: false },
    g5_math_puzzle:    { notes: [261.63, 293.66, 329.63, 392, 440, 523.25], type: 'triangle', step: 0.22, pulse: false },
    g5_english_class:  { notes: [233.08, 261.63, 293.66, 349.23, 392, 440], type: 'triangle', step: 0.23, pulse: false },
    g5_history_tales:  { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23], type: 'sine', step: 0.28, pulse: false },
    g5_coding_kids:    { notes: [220, 261.63, 293.66, 349.23, 392, 440], type: 'sawtooth', step: 0.17, pulse: false },
    g5_exam_hall:      { notes: [220, 261.63, 293.66, 329.63, 392, 440], type: 'sine', step: 0.30, pulse: false },
    g5_river_cruise:   { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.24, pulse: false },
    g5_mountain_trek:  { notes: [220, 277.18, 329.63, 392, 440, 493.88, 554.37], type: 'triangle', step: 0.20, pulse: false },
    g5_desert_dusk:    { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.31, pulse: false },
    g5_city_lights:    { notes: [329.63, 369.99, 415.30, 493.88, 554.37, 659.25], type: 'triangle', step: 0.18, pulse: false },
    g5_island_breeze:  { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.27, pulse: false },
    g5_morning_brief:  { notes: [220, 261.63, 329.63, 392, 440, 523.25], type: 'triangle', step: 0.18, pulse: true },
    g5_investigate:    { notes: [130.81, 155.56, 196, 220, 261.63, 293.66], type: 'sawtooth', step: 0.20, pulse: true },
    g5_weather_watch:  { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.21, pulse: false },
    g5_sports_desk:    { notes: [196, 220, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.15, pulse: true },
    g5_election_night: { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23], type: 'sawtooth', step: 0.17, pulse: true },
    g5_biriyani_night: { notes: [196, 220, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.19, pulse: false },
    g5_tea_stall:      { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.23, pulse: false },
    g5_sweet_misti:    { notes: [261.63, 293.66, 329.63, 392, 440, 523.25], type: 'sine', step: 0.22, pulse: false },
    g5_fisherman_catch:{ notes: [220, 261.63, 293.66, 329.63, 392, 440], type: 'triangle', step: 0.18, pulse: true },
    g5_bbq_evening:    { notes: [164.81, 196, 220, 246.94, 293.66, 329.63], type: 'triangle', step: 0.16, pulse: true },
    g5_football_goal:  { notes: [220, 277.18, 329.63, 440, 554.37, 659.25], type: 'sawtooth', step: 0.14, pulse: true },
    g5_marathon_run:   { notes: [146.83, 174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.15, pulse: true },
    g5_swim_lane:      { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'sine', step: 0.19, pulse: false },
    g5_boxing_bell:    { notes: [164.81, 196, 220, 246.94, 293.66, 329.63], type: 'sawtooth', step: 0.15, pulse: true },
    g5_yoga_morning:   { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'sine', step: 0.34, pulse: false },
    g5_ai_lab:         { notes: [220, 261.63, 293.66, 349.23, 392, 493.88], type: 'sawtooth', step: 0.17, pulse: false },
    g5_app_launch:     { notes: [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33], type: 'triangle', step: 0.16, pulse: true },
    g5_cyber_shield:   { notes: [130.81, 155.56, 196, 220, 261.63, 293.66], type: 'sawtooth', step: 0.18, pulse: true },
    g5_drone_sky:      { notes: [220, 277.18, 329.63, 392, 440, 493.88, 554.37], type: 'triangle', step: 0.18, pulse: false },
    g5_flash_deal:     { notes: [261.63, 293.66, 329.63, 392, 440, 523.25], type: 'sawtooth', step: 0.14, pulse: true },
    g5_grand_open:     { notes: [233.08, 261.63, 293.66, 349.23, 392, 440], type: 'triangle', step: 0.17, pulse: false },
    g5_mega_sale:      { notes: [329.63, 369.99, 415.30, 493.88, 554.37, 659.25], type: 'sawtooth', step: 0.13, pulse: true },
    g5_board_meeting:  { notes: [174.61, 220, 261.63, 329.63, 392, 440], type: 'triangle', step: 0.20, pulse: false },
    g5_stock_rise:     { notes: [196, 220, 246.94, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.18, pulse: false },
    g5_old_letter:     { notes: [220, 261.63, 293.66, 329.63, 392, 440], type: 'sine', step: 0.30, pulse: false }
  };

  /* Synthesize one of our 67 new tracks (same technique as gaps4). */
  function playG5Bgm(trackId, durationSec) {
    var pat = G5_BGM_PATTERNS[trackId];
    if (!pat) return false;
    try {
      var ctx = MC2.getAudioContext();
      if (!ctx) return false;
      if (MC2.activeBgmNodes && MC2.activeBgmNodes.length) {
        MC2.activeBgmNodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
      }
      MC2.activeBgmNodes = [];
      var now = ctx.currentTime;
      var vol = ((MC2.project.bgmVolume || 50) / 100) * 0.18;
      G._bgmBaseVol = vol;
      var master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(vol, now + 0.08);
      master.gain.setValueAtTime(vol, now + durationSec - 0.4);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      master.connect(ctx.destination);
      var steps = Math.floor(durationSec / pat.step);
      for (var i = 0; i < steps; i++) {
        var f = pat.notes[i % pat.notes.length];
        var start = now + i * pat.step, dur = pat.step * 1.25;
        var osc = ctx.createOscillator(), ng = ctx.createGain();
        osc.type = pat.type; osc.frequency.setValueAtTime(f, start);
        ng.gain.setValueAtTime(0.0001, start);
        ng.gain.linearRampToValueAtTime(0.8, start + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(ng); ng.connect(master);
        osc.start(start); osc.stop(start + dur);
        MC2.activeBgmNodes.push(osc);
      }
      var bass = ctx.createOscillator(), bg = ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(pat.notes[0] * (pat.notes[0] > 120 ? 0.5 : 1), now);
      bg.gain.setValueAtTime(0.3, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      bass.connect(bg); bg.connect(master);
      bass.start(now); bass.stop(now + durationSec);
      MC2.activeBgmNodes.push(bass);
      MC2.bgmOsc = bass; MC2.bgmGain = master;
      return true;
    } catch (e) { return false; }
  }
  G.playG5Bgm = playG5Bgm;

  /* ── playSynthesizedBgm wrapper: our 67 tracks, else chain on ────────── */
  wrap('playSynthesizedBgm', function (orig, args) {
    try {
      var name = String(args[0] || '');
      var track = (MC2.bgmTracks || []).find(function (t) { return t.name === name || t.id === name; });
      if (track && G5_BGM_PATTERNS[track.id]) {
        var ok = playG5Bgm(track.id, args[1] || 4.0);
        if (ok) return;
      }
    } catch (e) {}
    return orig.apply(this, args);
  });

  /* ── renderDesignSubTabContent wrapper: Phase 5 style note ───────────── */
  wrap('renderDesignSubTabContent', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'style') {
        html += '<div class="mc2g4-note">Phase 5: মোট ' + MC2.templates.length + 'টি স্টাইল (আগে ২৫৪) — নতুন ১৪টি: UI Motion ৩, News ২, Education ২, Islamic ২, BD Ad ১, Travel ১, Story ১, Cartoon ১, Professional ১। BanglaMotionPro-র ২৬৮-এর সাথে সংখ্যায় সমতা।</div>';
      }
    } catch (e) {}
    return html;
  });

  /* ── renderAudioSubTabContent wrapper: Phase 5 BGM note ──────────────── */
  wrap('renderAudioSubTabContent', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'bgm') {
        html += '<div class="mc2g4-note">Phase 5: মোট ' + MC2.bgmTracks.length + 'টি BGM ট্র্যাক (আগে ৩৪) — নতুন ৬৭টি, সব অরিজিনাল সিনথেসাইজড। ১০১-এর সাথে সংখ্যায় সমতা — এগুলো আমাদের নিজের সুর, ওদের ট্র্যাকের কপি নয়।</div>';
      }
    } catch (e) {}
    return html;
  });

  /* ======================================================================
   * FIX (2026-12-04) — live-browser audit in the user's own Chrome found
   * 2 UI bugs. Both are wrapper-only fixes; the engine is untouched.
   *
   *  BUG 1 — wizard style picker still hard-codes 214 (engine string)
   *    and only the 8 original categories, while the grid itself already
   *    renders all 268 cards. Fixed here by rebuilding the pill row
   *    from the live template list (same category order/labels as the
   *    Design panel in gaps4). The wizard's own bindWizardEvents binds
   *    clicks on the live DOM after render, so the rebuilt pills get
   *    their filter handlers automatically.
   *  BUG 2 — the Design drawer has NO close path at all in the engine:
   *    dock buttons only switch tabs, there is no Escape handler and
   *    no ✕ button, so the drawer covers the canvas forever. Fixed
   *    here: clicking the active dock icon toggles the drawer closed,
   *    Escape closes it, and a ✕ button is added at the top of the
   *    drawer. Closed state survives studio re-renders (renderStudioHtml
   *    wrapper). Programmatic switchDock() calls (gaps2/gaps6 refresh)
   *    are NOT toggled — only real dock-icon clicks toggle.
   * ==================================================================== */

  /* ── Bengali digits (the engine writes counts as ২১৪, ৩০, ২৬) ───────── */
  function toBn(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '০১২৩৪৫৬৭৮৯'.charAt(+d); });
  }

  /* ── BUG 1: wizard pill row rebuilt from live template data ────────── */
  var WIZ_CATS = [
    { id: 'all', label: 'সব স্টাইল' },
    { id: 'promo', label: 'Kinetic Promo' },
    { id: 'saas', label: 'Tech / SaaS' },
    { id: 'retro', label: 'Retro & Vintage' },
    { id: 'handcrafted', label: 'Handcrafted' },
    { id: 'elegant', label: 'Elegant & Luxury' },
    { id: 'social', label: 'Modern Social' },
    { id: 'explainer', label: 'Explainer & Corp' },
    { id: 'spatial3d', label: '3D & Spatial' },
    { id: 'news', label: 'News / খবর' },
    { id: 'education', label: 'Education / শিক্ষা' },
    { id: 'islamic', label: 'Islamic & Festival' },
    { id: 'bdads', label: 'BD Ad Styles' },
    { id: 'travel', label: 'Travel & Nature' },
    { id: 'story', label: 'Story & Mystery' },
    { id: 'cartoon', label: 'Cartoon' },
    { id: 'professional', label: 'Professional' },
    { id: 'layout', label: 'Layout Systems' },
    { id: 'ui', label: 'UI Motion' }
  ];
  function wizCount(cat) {
    if (!Array.isArray(MC2.templates)) return 0;
    if (cat === 'all') return MC2.templates.length;
    return MC2.templates.filter(function (t) { return t.category === cat; }).length;
  }
  wrap('renderWizardHtml', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (MC2.wizardStep === 1 && Array.isArray(MC2.templates) && MC2.templates.length) {
        var pills = WIZ_CATS.map(function (c, i) {
          return '<button type="button" class="mm-pill' + (i === 0 ? ' active' : '') + '" data-cat="' + c.id + '">' + esc(c.label) + ' (' + toBn(wizCount(c.id)) + ')</button>';
        }).join('');
        var row = '<div class="mm-pill-row" id="mmWizardPillRow">' + pills + '</div>';
        html = html.replace(/<div class="mm-pill-row" id="mmWizardPillRow">[\s\S]*?<\/div>/, row);
      }
    } catch (e) {}
    return html;
  });

  /* ── BUG 2: drawer open/close ───────────────────────────────────────── */
  G._drawerOpen = (typeof G._drawerOpen === 'boolean') ? G._drawerOpen : true;

  function drawerEl() { return $('mmLeftDrawer'); }
  function modalVisible(id) {
    var m = document.getElementById(id);
    if (!m) return false;
    try { return window.getComputedStyle(m).display !== 'none'; } catch (e) { return true; }
  }
  function closeDrawer() {
    G._drawerOpen = false;
    var d = drawerEl();
    if (d) d.style.display = 'none';
    document.querySelectorAll('.mm-dock-btn').forEach(function (b) { b.classList.remove('active'); });
  }
  function openDrawer(dock) {
    G._drawerOpen = true;
    var d = drawerEl();
    if (d) d.style.display = '';
    MC2.switchDock(dock);
  }

  /* ✕ button at the top of the drawer (added on every drawer render). */
  wrap('renderDrawerContent', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      html = '<div style="display:flex;justify-content:flex-end;margin:-2px 0 8px">'
        + '<button type="button" data-g5-drawer-close title="ড্রয়ার বন্ধ করুন (Esc)" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:4px 10px;border-radius:6px;font-size:12px;cursor:pointer">✕ বন্ধ করুন</button></div>'
        + html;
    } catch (e) {}
    return html;
  });

  /* Dock icons toggle: the active icon closes, another icon opens + switches. */
  wrap('bindStudioEvents', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      document.querySelectorAll('.mm-dock-btn').forEach(function (btn) {
        btn.onclick = function () {
          var d = btn.getAttribute('data-dock');
          if (G._drawerOpen && MC2.dockTab === d) closeDrawer();
          else openDrawer(d);
        };
      });
    } catch (e) {}
    return r;
  });

  /* Keep the closed state across studio re-renders (updateView). */
  wrap('renderStudioHtml', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (G._drawerOpen === false) {
        html = html.replace('<div class="mm-left-drawer" id="mmLeftDrawer">',
          '<div class="mm-left-drawer" id="mmLeftDrawer" style="display:none">');
        html = html.split('mm-dock-btn active').join('mm-dock-btn');
      }
    } catch (e) {}
    return html;
  });

  /* One-time global handlers: Escape closes, ✕ button closes. */
  if (!G._drawerKeysBound) {
    G._drawerKeysBound = true;
    document.addEventListener('keydown', function (e) {
      try {
        if (!e || (e.key !== 'Escape' && e.key !== 'Esc')) return;
        if (MC2.currentView !== 'studio') return;
        if (G._drawerOpen !== true) return;
        var ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return;
        if (modalVisible('mmExportModal') || modalVisible('mmSettingsModal')) return;
        var card = document.getElementById('tool2Card');
        if (card && card.style && card.style.display === 'none') return;
        closeDrawer();
      } catch (err) {}
    });
    document.addEventListener('click', function (e) {
      try {
        var t = e.target && e.target.closest ? e.target.closest('[data-g5-drawer-close]') : null;
        if (t) closeDrawer();
      } catch (err) {}
    });
  }

})();
