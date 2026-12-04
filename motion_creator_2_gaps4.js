/**
 * Motion Creator 2 — Phase 4 gaps (gaps4)
 * ============================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> gaps2 -> gaps3 -> gaps4 (this file).
 *
 * Items built here (all original code, written for this project):
 *  1. Style + BGM count gap — 40 new original styles (214 -> 254) and
 *     16 new original synthesized BGM tracks (18 -> 34 with gaps1).
 *  2. Product Ad Maker — 6-step wizard (no Claude needed).
 *  3. Brand Kit — logo, contact, colours, end-button text.
 *  4. Export options — GIF (own GIF89a encoder), transparent WebM
 *     (experimental), SRT file, thumbnail JPG, fps picker, all-sizes.
 *  5. Editor completions — speaking style, FPS picker, Baloo/Atma/
 *     serif fonts + custom font upload, My Templates & Styles.
 *  6. Scene editor detail — place, time of day, max 3 characters,
 *     voice lines with tone, thought/text bubbles, props, extras with
 *     drag-to-move, extended transitions, scene move buttons,
 *     dialogue + music timeline tracks.
 *  7. Voice — per-character voice map, lip-sync note + mouth animation,
 *     music ducking, line count/duration, Fish Audio BYOK.
 *  8. Claude answer flow — clipboard read, file open, Make video,
 *     edit-request prompt builder + scoped apply.
 *  9. Sample projects — 3 original samples in the wizard.
 *
 * Free tier / BYOK only. No secret is stored in this file; the Fish
 * Audio key is only ever read at runtime from browser localStorage.
 * No branding, artwork, icon library, proprietary format, or code
 * from any third-party app is copied here.
 */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── state (all new state lives under MC2.gaps4) ─────────────────────── */
  MC2.gaps4 = MC2.gaps4 || {};
  var G = MC2.gaps4;
  G.adDraft = G.adDraft || null;
  G.exportOpts = G.exportOpts || { fps: 30, sfxAtCuts: false, srtToo: false, thumbPng: false };
  G._bound = !!G._bound;
  G._dragBound = false;
  G._dragCanvas = null;
  G._dragItem = null;
  G._lastSceneIdx = -1;
  G._sceneStartT = 0;
  G._off = null; // offscreen canvas for transitions
  G._speakingChar = null;
  G._bgmBaseVol = 0;
  G._extraImgs = G._extraImgs || {};
  G._gifBusy = false;
  G._recBusy = false;
  G._adStep = 0;
  G._emojiFilter = '';

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function toast(t, m) {
    if (typeof window.showToast === 'function') { try { window.showToast(t, m); return; } catch (e) {} }
    if (window.console) console.log('[MC2 gaps4] ' + t + ' — ' + (m || ''));
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function curScene() {
    return (MC2.project && MC2.project.scenes && MC2.project.scenes[MC2.activeSceneIndex]) || (MC2.project && MC2.project.scenes && MC2.project.scenes[0]) || {};
  }
  function totalDuration() {
    return (MC2.project.scenes || []).reduce(function (a, s) { return a + (s.duration || 3.4); }, 0);
  }
  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }
  function downloadText(name, text, mime) {
    downloadBlob(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }), name);
  }
  function downloadDataUrl(name, dataUrl) {
    var a = document.createElement('a'); a.href = dataUrl; a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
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

  /* ── project defaults (JSON-serializable fields, exact names) ───────── */
  function ensureDefaults() {
    try {
      if (!MC2.project) return;
      if (typeof MC2.project.fps !== 'number') MC2.project.fps = 30;
      if (!MC2.project.speakingStyle) MC2.project.speakingStyle = 'narrator';
      if (typeof MC2.project.showBubbles !== 'boolean') MC2.project.showBubbles = true;
      if (!MC2.project.voiceMap || typeof MC2.project.voiceMap !== 'object') MC2.project.voiceMap = {};
      if (!Array.isArray(MC2.project.customFonts)) MC2.project.customFonts = [];
      if (!MC2.project.brandKit || typeof MC2.project.brandKit !== 'object') {
        MC2.project.brandKit = {
          logo: '', pageName: '', phone: '', whatsapp: '', website: '',
          slogan: '', endButtonText: 'এখনই অর্ডার করুন',
          colors: { primary: '#38bdf8', accent: '#eab308' },
          nameFont: "'Hind Siliguri', sans-serif"
        };
      }
      var bk = MC2.project.brandKit;
      if (!bk.colors) bk.colors = { primary: '#38bdf8', accent: '#eab308' };
      if (typeof bk.endButtonText !== 'string' || !bk.endButtonText) bk.endButtonText = 'এখনই অর্ডার করুন';
      if (!Array.isArray(MC2.project.cast)) MC2.project.cast = [];
    } catch (e) {}
  }
  ensureDefaults();

  /* ── injected styles (all classes prefixed mc2g4-) ─────────────────── */
  if (!document.getElementById('mc2g4-style')) {
    var st = document.createElement('style');
    st.id = 'mc2g4-style';
    st.textContent =
      '.mc2g4-box{margin-top:16px;border:1px solid #28354f;border-radius:10px;padding:10px;background:#0f1523}'
      + '.mc2g4-title{font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:6px}'
      + '.mc2g4-note{font-size:11px;color:#94a3b8;line-height:1.5;margin-top:6px}'
      + '.mc2g4-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}'
      + '.mc2g4-mini{background:#161f31;border:1px solid #28354f;color:#cbd5e1;border-radius:5px;padding:3px 8px;cursor:pointer;font-size:11px}'
      + '.mc2g4-mini.on{border-color:#eab308;color:#fde68a}'
      + '.mc2g4-input{width:100%;background:#161f31;border:1px solid #28354f;color:#f8fafc;border-radius:6px;padding:6px 8px;font-size:12px;margin-top:4px;box-sizing:border-box}'
      + '.mc2g4-label{font-size:11px;color:#94a3b8;margin-top:8px}'
      + '.mc2g4-track{position:relative;height:18px;background:#111827;border:1px solid #1e293b;border-radius:4px;margin-top:4px;overflow:hidden}'
      + '.mc2g4-bar{position:absolute;top:0;bottom:0;border-radius:3px}'
      + '.mc2g4-playhead{position:absolute;top:-2px;bottom:-2px;width:2px;background:#eab308;z-index:2}'
      + '.mc2g4-track-label{font-size:10px;color:#94a3b8;margin-top:8px}'
      + '.mc2g4-emoji{font-size:20px;padding:4px 6px;border:1px solid #28354f;border-radius:8px;cursor:pointer;background:#161f31}'
      + '.mc2g4-emoji:hover{border-color:#eab308}'
      + '.mc2g4-adstep{font-size:12px;color:#cbd5e1;line-height:1.6}'
      + '.mc2g4-modal{position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:999999}'
      + '.mc2g4-modal-card{background:#0f1523;border:1px solid #28354f;border-radius:14px;padding:22px;max-width:560px;width:92%;max-height:88vh;overflow-y:auto;color:#f8fafc}';
    document.head.appendChild(st);
  }

  /* ======================================================================
   * ITEM 1a — 40 NEW original style templates (214 -> 254)
   * Categories mirror the verified live inventory (News, Education,
   * Islamic & Festival, BD Ad Styles, Travel & Nature, Story & Mystery,
   * Cartoon, Professional, Layout Systems, UI Motion). renderType values
   * are all reused from the engine's existing renderers.
   * ==================================================================== */
  var NEW_STYLES = [
    // News (4)
    { id: 'g4_news_desk', category: 'news', name: 'News Desk', desc: 'খবরের ডেস্ক — গাঢ় নীল, লাল লাইভ ব্যান্ড', bg: '#0b1220', fg: '#f8fafc', accent: '#ef4444', badge: 'লাইভ', renderType: 'news' },
    { id: 'g4_breaking_banner', category: 'news', name: 'Breaking Banner', desc: 'ব্রেকিং খবর — চলমান টিকার ব্যান্ড', bg: '#111827', fg: '#fde047', accent: '#dc2626', badge: 'ব্রেকিং', renderType: 'ticker' },
    { id: 'g4_headline_strip', category: 'news', name: 'Headline Strip', desc: 'সাদা কাগজে বড় কালো শিরোনাম', bg: '#ffffff', fg: '#111827', accent: '#dc2626', badge: 'শিরোনাম', renderType: 'bold_clean' },
    { id: 'g4_field_report', category: 'news', name: 'Field Report', desc: 'মাঠের রিপোর্ট — রাস্তার ধাঁচ, জরুরি টোন', bg: '#1c1917', fg: '#fbbf24', accent: '#f97316', badge: 'রিপোর্ট', renderType: 'street' },
    // Education (4)
    { id: 'g4_classroom_chalk', category: 'education', name: 'Classroom Chalk', desc: 'চকবোর্ড — সবুজ বোর্ডে সাদা চক লেখা', bg: '#14532d', fg: '#f8fafc', accent: '#fde047', badge: 'ক্লাস', renderType: 'chalk' },
    { id: 'g4_lesson_board', category: 'education', name: 'Lesson Board', desc: 'হোয়াইটবোর্ড পাঠ — পরিষ্কার, হালকা', bg: '#f8fafc', fg: '#0f172a', accent: '#2563eb', badge: 'পাঠ', renderType: 'whiteboard' },
    { id: 'g4_quiz_pop', category: 'education', name: 'Quiz Pop', desc: 'কুইজ ও প্রশ্ন — চঞ্চল পপ রং', bg: '#4c1d95', fg: '#fde68a', accent: '#f472b6', badge: 'কুইজ', renderType: 'pop' },
    { id: 'g4_study_notes', category: 'education', name: 'Study Notes', desc: 'নোটবুক পাতা — হাতে লেখা পড়ার নোট', bg: '#fef9c3', fg: '#1e293b', accent: '#dc2626', badge: 'নোট', renderType: 'notebook' },
    // Islamic & Festival (4)
    { id: 'g4_ramadan_gold', category: 'islamic', name: 'Ramadan Gold', desc: 'রমজান — সোনালি জ্যোতি, গাঢ় সবুজ', bg: '#022c22', fg: '#fde68a', accent: '#d4af37', badge: 'রমজান', renderType: 'gold' },
    { id: 'g4_eid_joy', category: 'islamic', name: 'Eid Joy', desc: 'ঈদের আনন্দ — উজ্জ্বল রং, উৎসব', bg: '#7c2d12', fg: '#fef3c7', accent: '#fbbf24', badge: 'ঈদ', renderType: 'pop' },
    { id: 'g4_mosque_night', category: 'islamic', name: 'Mosque Night', desc: 'মসজিদের রাত — নীল আকাশ, শান্ত আলো', bg: '#0c1a3a', fg: '#e0e7ff', accent: '#38bdf8', badge: 'রাত', renderType: 'spotlight' },
    { id: 'g4_festival_lights', category: 'islamic', name: 'Festival Lights', desc: 'উৎসবের আলো — নিয়ন ঝলকানি', bg: '#1e1b4b', fg: '#fbcfe8', accent: '#e879f9', badge: 'উৎসব', renderType: 'neon' },
    // BD Ad Styles (5)
    { id: 'g4_dhaka_bazaar', category: 'bdads', name: 'Dhaka Bazaar', desc: 'ঢাকার বাজার — জমজমাট রাস্তার বিজ্ঞাপন', bg: '#292524', fg: '#fde047', accent: '#ea580c', badge: 'বাজার', renderType: 'street' },
    { id: 'g4_rickshaw_pop', category: 'bdads', name: 'Rickshaw Pop', desc: 'রিকশা আর্ট — রঙিন দেশি পপ', bg: '#881337', fg: '#fef3c7', accent: '#22d3ee', badge: 'দেশি', renderType: 'pop' },
    { id: 'g4_deshi_deal', category: 'bdads', name: 'Deshi Deal', desc: 'দেশি অফার — বড় ছাড়ের ব্যাজ', bg: '#fef3c7', fg: '#991b1b', accent: '#16a34a', badge: 'ছাড়', renderType: 'sale' },
    { id: 'g4_bazar_banner', category: 'bdads', name: 'Bazar Banner', desc: 'বাজারের ব্যানার — পোস্টার ধাঁচ', bg: '#0b0f19', fg: '#facc15', accent: '#ef4444', badge: 'ব্যানার', renderType: 'poster' },
    { id: 'g4_pohela_boi', category: 'bdads', name: 'Pohela Boi', desc: 'পহেলা বৈশাখ — লাল-সাদা উৎসব', bg: '#ffffff', fg: '#dc2626', accent: '#16a34a', badge: 'বৈশাখ', renderType: 'stomp' },
    // Travel & Nature (4)
    { id: 'g4_pahar_journey', category: 'travel', name: 'Pahar Journey', desc: 'পাহাড়ি ভ্রমণ — নীল আকাশ, সবুজ পাহাড়', bg: '#0c4a6e', fg: '#e0f2fe', accent: '#f59e0b', badge: 'ভ্রমণ', renderType: 'travel' },
    { id: 'g4_cox_beach', category: 'travel', name: 'Cox Beach', desc: 'সমুদ্র সৈকত — ঢেউয়ের নীল', bg: '#155e75', fg: '#f0f9ff', accent: '#fde047', badge: 'সৈকত', renderType: 'wave' },
    { id: 'g4_sundarban_green', category: 'travel', name: 'Sundarban Green', desc: 'সুন্দরবন — গভীর সবুজ প্রকৃতি', bg: '#052e16', fg: '#dcfce7', accent: '#4ade80', badge: 'প্রকৃতি', renderType: 'emerald' },
    { id: 'g4_village_road', category: 'travel', name: 'Village Road', desc: 'গ্রামের পথ — মাটির রং, হালকা কাগজ', bg: '#fef3c7', fg: '#451a03', accent: '#b45309', badge: 'গ্রাম', renderType: 'kraft' },
    // Story & Mystery (4)
    { id: 'g4_golpo_rat', category: 'story', name: 'Golpo Rat', desc: 'গল্পের রাত — সিনেমাটিক অন্ধকার', bg: '#09090b', fg: '#e4e4e7', accent: '#f59e0b', badge: 'গল্প', renderType: 'cinema' },
    { id: 'g4_rohossho_dark', category: 'story', name: 'Rohossho Dark', desc: 'রহস্য — গ্লিচ, টানটান অন্ধকার', bg: '#020617', fg: '#a5f3fc', accent: '#ef4444', badge: 'রহস্য', renderType: 'glitch' },
    { id: 'g4_detective_board', category: 'story', name: 'Detective Board', desc: 'গোয়েন্দা বোর্ড — নোট, সুতো, সূত্র', bg: '#fefce8', fg: '#1c1917', accent: '#b91c1c', badge: 'তদন্ত', renderType: 'notebook' },
    { id: 'g4_fairy_tale', category: 'story', name: 'Fairy Tale', desc: 'রূপকথা — নরম প্যাস্টেল, স্বপ্নিল', bg: '#fdf2f8', fg: '#831843', accent: '#c084fc', badge: 'রূপকথা', renderType: 'pastel' },
    // Cartoon (4)
    { id: 'g4_cartoon_bounce', category: 'cartoon', name: 'Cartoon Bounce', desc: 'কার্টুন — কমিক ধাঁচ, লাফানো লেখা', bg: '#fef9c3', fg: '#1e3a8a', accent: '#ef4444', badge: 'কার্টুন', renderType: 'comic' },
    { id: 'g4_choto_bondhu', category: 'cartoon', name: 'Choto Bondhu', desc: 'ছোটদের বন্ধু — ক্রেয়ন রং', bg: '#fff7ed', fg: '#9a3412', accent: '#22c55e', badge: 'শিশু', renderType: 'crayon' },
    { id: 'g4_moja_toon', category: 'cartoon', name: 'Moja Toon', desc: 'মজার টুন — স্টিকার ধাঁচ', bg: '#ecfeff', fg: '#164e63', accent: '#f97316', badge: 'মজা', renderType: 'sticker' },
    { id: 'g4_toon_party', category: 'cartoon', name: 'Toon Party', desc: 'টুন পার্টি — ডিস্কো রং', bg: '#3b0764', fg: '#f5d0fe', accent: '#facc15', badge: 'পার্টি', renderType: 'disco' },
    // Professional (4)
    { id: 'g4_boardroom', category: 'professional', name: 'Boardroom', desc: 'বোর্ডরুম — ফ্ল্যাট কর্পোরেট, নেভি', bg: '#0f172a', fg: '#e2e8f0', accent: '#38bdf8', badge: 'কর্পোরেট', renderType: 'flat_corp' },
    { id: 'g4_annual_report', category: 'professional', name: 'Annual Report', desc: 'বার্ষিক রিপোর্ট — ড্যাশবোর্ড ধাঁচ', bg: '#f1f5f9', fg: '#0f172a', accent: '#0ea5e9', badge: 'রিপোর্ট', renderType: 'dashboard' },
    { id: 'g4_corporate_blue', category: 'professional', name: 'Corporate Blue', desc: 'কর্পোরেট নীল — ব্রাউজার/অ্যাপ ধাঁচ', bg: '#eff6ff', fg: '#1e3a8a', accent: '#2563eb', badge: 'অফিস', renderType: 'browser' },
    { id: 'g4_pitch_deck', category: 'professional', name: 'Pitch Deck', desc: 'পিচ ডেক — মঞ্চের স্পটলাইট', bg: '#111827', fg: '#f9fafb', accent: '#f59e0b', badge: 'পিচ', renderType: 'spotlight' },
    // Layout Systems (4)
    { id: 'g4_grid_magazine', category: 'layout', name: 'Grid Magazine', desc: 'ম্যাগাজিন গ্রিড — সারি সারি কার্ড', bg: '#fafafa', fg: '#111827', accent: '#dc2626', badge: 'গ্রিড', renderType: 'grid' },
    { id: 'g4_bento_cards', category: 'layout', name: 'Bento Cards', desc: 'বেন্টো কার্ড — বাক্সে বাক্সে তথ্য', bg: '#0f172a', fg: '#f1f5f9', accent: '#a78bfa', badge: 'বেন্টো', renderType: 'bento' },
    { id: 'g4_split_story', category: 'layout', name: 'Split Story', desc: 'দুই ভাগের গল্প — স্প্লিট স্ক্রিন', bg: '#1c1917', fg: '#fef3c7', accent: '#f97316', badge: 'স্প্লিট', renderType: 'split' },
    { id: 'g4_timeline_flow', category: 'layout', name: 'Timeline Flow', desc: 'সময়রেখা — ধাপে ধাপে গল্প', bg: '#f8fafc', fg: '#0f172a', accent: '#0891b2', badge: 'টাইমলাইন', renderType: 'timeline' },
    // UI Motion (3)
    { id: 'g4_app_showcase', category: 'ui', name: 'App Showcase', desc: 'অ্যাপ শোকেস — ব্রাউজার/অ্যাপ ফ্রেম', bg: '#0b1220', fg: '#e0f2fe', accent: '#38bdf8', badge: 'অ্যাপ', renderType: 'browser' },
    { id: 'g4_phone_peek', category: 'ui', name: 'Phone Peek', desc: 'ফোনের পর্দা — মোবাইল ধাঁচ', bg: '#18181b', fg: '#fafafa', accent: '#22c55e', badge: 'মোবাইল', renderType: 'mobile' },
    { id: 'g4_hud_interface', category: 'ui', name: 'HUD Interface', desc: 'হেডস-আপ ডিসপ্লে — টেক ইন্টারফেস', bg: '#020617', fg: '#67e8f9', accent: '#22d3ee', badge: 'HUD', renderType: 'hud' }
  ];
  var STYLE_CATS = [
    { id: 'all', label: 'সব' }, { id: 'promo', label: 'Kinetic Promo' },
    { id: 'saas', label: 'Tech / SaaS' }, { id: 'retro', label: 'Retro & Vintage' },
    { id: 'handcrafted', label: 'Handcrafted' }, { id: 'elegant', label: 'Elegant & Luxury' },
    { id: 'social', label: 'Modern Social' }, { id: 'explainer', label: 'Explainer & Corp' },
    { id: 'spatial3d', label: '3D & Spatial' },
    { id: 'news', label: 'News / খবর' }, { id: 'education', label: 'Education / শিক্ষা' },
    { id: 'islamic', label: 'Islamic & Festival' }, { id: 'bdads', label: 'BD Ad Styles' },
    { id: 'travel', label: 'Travel & Nature' }, { id: 'story', label: 'Story & Mystery' },
    { id: 'cartoon', label: 'Cartoon' }, { id: 'professional', label: 'Professional' },
    { id: 'layout', label: 'Layout Systems' }, { id: 'ui', label: 'UI Motion' }
  ];
  function styleCount(cat) {
    if (cat === 'all') return MC2.templates.length;
    return MC2.templates.filter(function (t) { return t.category === cat; }).length;
  }
  if (Array.isArray(MC2.templates)) {
    NEW_STYLES.forEach(function (s) {
      if (!MC2.templates.some(function (t) { return t.id === s.id; })) MC2.templates.push(s);
    });
  }
  G.newStyles = NEW_STYLES;
  G.totalStyles = MC2.templates ? MC2.templates.length : 0;

  /* ======================================================================
   * ITEM 1b — 16 NEW original synthesized BGM tracks (10 + 8 gaps1 + 16 = 34)
   * Same WebAudio technique as playSynthesizedBgm: name keywords map to a
   * note set + wave type + step time (see G4_BGM_PATTERNS below).
   * Categories cover 10 of the 12 verified categories; "Recommended" is a
   * meta-pick (auto-match) and "Calm & Education" is covered by Education.
   * ==================================================================== */
  var NEW_BGM = [
    { id: 'g4_sufi_dawn', name: 'Sufi Dawn', category: 'islamic', badge: 'সুফি', desc: 'ভোরের সুফি সুর — শান্ত ও আধ্যাত্মিক', bpm: 88, mood: 'sufi' },
    { id: 'g4_tilawat_calm', name: 'Tilawat Calm', category: 'islamic', badge: 'তিলাওয়াত', desc: 'তিলাওয়াতের পেছনের নরম সুর — ধীর ও গভীর', bpm: 76, mood: 'tilawat' },
    { id: 'g4_classroom_bell', name: 'Classroom Bell', category: 'education', badge: 'ক্লাস', desc: 'শ্রেণিকক্ষের পাঠ — হালকা ও মনোযোগী', bpm: 100, mood: 'classroom' },
    { id: 'g4_exam_focus', name: 'Exam Focus', category: 'education', badge: 'পরীক্ষা', desc: 'পরীক্ষার প্রস্তুতি — শান্ত ফোকাস সুর', bpm: 92, mood: 'focus' },
    { id: 'g4_pahar_hawa', name: 'Pahar Hawa', category: 'travel', badge: 'পাহাড়', desc: 'পাহাড়ি হাওয়া — উন্মুক্ত ও হালকা', bpm: 96, mood: 'mountain' },
    { id: 'g4_beach_wave', name: 'Beach Wave', category: 'travel', badge: 'সৈকত', desc: 'সাগরের ঢেউ — ধীর ও আরামদায়ক', bpm: 84, mood: 'beach' },
    { id: 'g4_news_studio', name: 'News Studio', category: 'news', badge: 'স্টুডিও', desc: 'খবরের স্টুডিও — গম্ভীর ও পেশাদার', bpm: 120, mood: 'newsstudio' },
    { id: 'g4_market_rush', name: 'Market Rush', category: 'news', badge: 'বাজার', desc: 'বাজারের ব্যস্ততা — দ্রুত রিদম', bpm: 126, mood: 'market' },
    { id: 'g4_ranna_ghor', name: 'Ranna Ghor', category: 'food', badge: 'রান্না', desc: 'রান্নাঘরের গল্প — উষ্ণ ও ঘরোয়া', bpm: 112, mood: 'kitchen' },
    { id: 'g4_street_food', name: 'Street Food', category: 'food', badge: 'স্ট্রিট ফুড', desc: 'স্ট্রিট ফুড ভ্লগ — চঞ্চল ও মজার', bpm: 124, mood: 'streetfood' },
    { id: 'g4_cricket_cheer', name: 'Cricket Cheer', category: 'sports', badge: 'ক্রিকেট', desc: 'ক্রিকেটের উত্তেজনা — জোরালো বিট', bpm: 132, mood: 'cricket' },
    { id: 'g4_gym_power', name: 'Gym Power', category: 'sports', badge: 'জিম', desc: 'জিম ও ফিটনেস — শক্তিশালী ড্রাইভ', bpm: 128, mood: 'gym' },
    { id: 'g4_boishakh_dhol', name: 'Boishakh Dhol', category: 'festival', badge: 'বৈশাখ', desc: 'পহেলা বৈশাখের ঢোল — উৎসবের তাল', bpm: 130, mood: 'dhol' },
    { id: 'g4_toon_masti', name: 'Toon Masti', category: 'cartoon', badge: 'টুন', desc: 'কার্টুন মাস্তি — খেলনা-সুর, চঞ্চল', bpm: 128, mood: 'toon' },
    { id: 'g4_golpo_night', name: 'Golpo Night', category: 'story', badge: 'গল্প', desc: 'রাতের গল্প — নরম, রহস্যময়', bpm: 86, mood: 'storynight' },
    { id: 'g4_startup_pitch', name: 'Startup Pitch', category: 'business', badge: 'পিচ', desc: 'স্টার্টআপ পিচ — আত্মবিশ্বাসী ও আধুনিক', bpm: 118, mood: 'pitch' }
  ];
  var G4_BGM_PATTERNS = {
    g4_sufi_dawn:     { notes: [146.83, 174.61, 196, 220, 261.63, 293.66], type: 'sine', step: 0.30, pulse: false },
    g4_tilawat_calm:  { notes: [110, 130.81, 146.83, 164.81, 196, 220], type: 'sine', step: 0.34, pulse: false },
    g4_classroom_bell:{ notes: [523.25, 587.33, 659.25, 783.99, 880], type: 'triangle', step: 0.22, pulse: false },
    g4_exam_focus:    { notes: [220, 261.63, 293.66, 329.63, 392, 440], type: 'sine', step: 0.26, pulse: false },
    g4_pahar_hawa:    { notes: [196, 220, 261.63, 293.66, 329.63, 392], type: 'triangle', step: 0.24, pulse: false },
    g4_beach_wave:    { notes: [174.61, 196, 220, 246.94, 261.63, 293.66], type: 'sine', step: 0.30, pulse: false },
    g4_news_studio:   { notes: [220, 261.63, 329.63, 392, 440, 523.25], type: 'sawtooth', step: 0.16, pulse: true },
    g4_market_rush:   { notes: [146.83, 174.61, 220, 261.63, 293.66, 349.23], type: 'triangle', step: 0.14, pulse: true },
    g4_ranna_ghor:    { notes: [261.63, 293.66, 329.63, 392, 440, 493.88], type: 'triangle', step: 0.20, pulse: false },
    g4_street_food:   { notes: [293.66, 329.63, 392, 440, 523.25, 587.33], type: 'triangle', step: 0.16, pulse: true },
    g4_cricket_cheer: { notes: [220, 277.18, 329.63, 440, 554.37, 659.25], type: 'sawtooth', step: 0.15, pulse: true },
    g4_gym_power:     { notes: [110, 130.81, 164.81, 196, 246.94, 293.66], type: 'sawtooth', step: 0.15, pulse: true },
    g4_boishakh_dhol: { notes: [146.83, 174.61, 220, 261.63, 293.66, 349.23, 392], type: 'triangle', step: 0.14, pulse: true },
    g4_toon_masti:    { notes: [392, 440, 523.25, 587.33, 659.25, 783.99, 880], type: 'sine', step: 0.17, pulse: false },
    g4_golpo_night:   { notes: [130.81, 146.83, 174.61, 196, 220, 261.63], type: 'sine', step: 0.32, pulse: false },
    g4_startup_pitch: { notes: [174.61, 220, 261.63, 329.63, 392, 523.25], type: 'triangle', step: 0.18, pulse: false }
  };
  var BGM_CATS = [
    { id: 'all', label: 'সব সুর' }, { id: 'business', label: 'ব্যবসা ও প্রেজেন্ট' },
    { id: 'tech', label: 'প্রযুক্তি' }, { id: 'promo', label: 'বিজ্ঞাপন ও সেল' },
    { id: 'cinematic', label: 'সিনেমাটিক' }, { id: 'kids', label: 'উৎসব ও কিডস' },
    { id: 'story', label: 'গল্প ও আবেগ' }, { id: 'islamic', label: 'ইসলামিক' },
    { id: 'education', label: 'শিক্ষা' }, { id: 'travel', label: 'ভ্রমণ' },
    { id: 'news', label: 'খবর' }, { id: 'food', label: 'খাবার' },
    { id: 'sports', label: 'খেলাধুলা' }, { id: 'festival', label: 'উৎসব' },
    { id: 'cartoon', label: 'কার্টুন' }
  ];
  if (Array.isArray(MC2.bgmTracks)) {
    NEW_BGM.forEach(function (t) {
      if (!MC2.bgmTracks.some(function (x) { return x.id === t.id; })) MC2.bgmTracks.push(t);
    });
  }
  G.newBgmTracks = NEW_BGM;
  G.totalBgm = MC2.bgmTracks ? MC2.bgmTracks.length : 0;

  /* Synthesize one of our 16 new tracks (same technique as the engine). */
  function playG4Bgm(trackId, durationSec) {
    var pat = G4_BGM_PATTERNS[trackId];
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
  G.playG4Bgm = playG4Bgm;

  /* Music ducking: lower BGM to ~20% while a voice line speaks. */
  function duckBgm(on) {
    try {
      var gainNode = MC2.bgmGain;
      if (!gainNode || !gainNode.gain) return;
      var base = G._bgmBaseVol || ((MC2.project.bgmVolume || 50) / 100) * 0.18;
      var target = on ? base * 0.2 : base;
      if (gainNode.gain.setTargetAtTime) gainNode.gain.setTargetAtTime(target, gainNode.context ? gainNode.context.currentTime : 0, 0.1);
      else gainNode.gain.value = target;
    } catch (e) {}
  }
  G.duckBgm = duckBgm;

  /* ======================================================================
   * ITEM 6a–6f — canvas overlays: place, time of day, characters,
   * bubbles, props, extras. All drawn AFTER the original canvas render,
   * so the original art stays on top of nothing — overlays sit above it
   * with see-through alpha where stated.
   * ==================================================================== */
  var PLACES = ['city', 'park', 'village', 'home', 'office', 'classroom', 'shop', 'space', 'beach', 'studio'];
  var PLACE_LABELS = { city: 'শহর (City)', park: 'পার্ক (Park)', village: 'গ্রাম (Village)', home: 'বাড়ি (Home)', office: 'অফিস (Office)', classroom: 'ক্লাসরুম (Classroom)', shop: 'দোকান (Shop)', space: 'মহাকাশ (Space)', beach: 'সৈকত (Beach)', studio: 'স্টুডিও (Studio)' };
  var TIMES = ['day', 'evening', 'night'];
  var TIME_LABELS = { day: 'দিন (Day)', evening: 'সন্ধ্যা (Evening)', night: 'রাত (Night)' };
  var POSES = ['stand', 'wave', 'point', 'sit'];
  var POSE_LABELS = { stand: 'দাঁড়ানো', wave: 'হাত নাড়া', point: 'আঙুল দেখানো', sit: 'বসা' };
  var EXPRESSIONS = ['happy', 'sad', 'angry', 'surprised', 'calm'];
  var EXPR_LABELS = { happy: 'খুশি', sad: 'দুঃখী', angry: 'রাগী', surprised: 'অবাক', calm: 'শান্ত' };
  var TONES = ['normal', 'happy', 'excited', 'sad', 'angry', 'surprised', 'whisper', 'laughing', 'worried', 'calm'];
  var TONE_LABELS = { normal: 'স্বাভাবিক', happy: 'খুশি', excited: 'উত্তেজিত', sad: 'দুঃখী', angry: 'রাগী', surprised: 'অবাক', whisper: 'ফিসফিস', laughing: 'হাসি', worried: 'চিন্তিত', calm: 'শান্ত' };
  var TONE_VOICE = {
    normal: { rate: 1.0, pitch: 1.0 }, happy: { rate: 1.05, pitch: 1.15 },
    excited: { rate: 1.25, pitch: 1.3 }, sad: { rate: 0.85, pitch: 0.85 },
    angry: { rate: 1.1, pitch: 0.8 }, surprised: { rate: 1.15, pitch: 1.4 },
    whisper: { rate: 0.9, pitch: 0.9 }, laughing: { rate: 1.2, pitch: 1.35 },
    worried: { rate: 0.95, pitch: 1.1 }, calm: { rate: 0.9, pitch: 0.95 }
  };
  var EMOJIS = ['🎉', '⭐', '❤️', '🔥', '💡', '🎁', '📱', '💰', '🛒', '🏠', '🚗', '🌸', '🍔', '☕', '📚', '🎓', '⚽', '🎵', '🌙', '☀️', '🌧️', '🎄', '🕌', '📷', '💎', '👑', '🚀', '🎯', '✅', '💬', '📣', '🎬', '🏆', '🌿', '🍕', '🎈', '🐱', '🐶', '🌺', '📦'];
  G.PLACES = PLACES; G.TONES = TONES; G.EMOJIS = EMOJIS;

  function layersOk(type) {
    try {
      if (MC2.gaps3 && typeof MC2.gaps3.layersVisible === 'function') return MC2.gaps3.layersVisible(type);
    } catch (e) {}
    return true;
  }

  function drawPlace(ctx, w, h, scene, t) {
    var place = scene.place;
    if (!place || !layersOk('Background')) return;
    var baseY = h * 0.86, stripH = h * 0.14;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#0b1220';
    if (place === 'city' || place === 'office') {
      var bw = w / 9;
      for (var i = 0; i < 9; i++) {
        var bh = stripH * (0.5 + ((i * 37) % 50) / 100);
        ctx.fillRect(i * bw + 2, baseY + stripH - bh, bw - 4, bh);
        ctx.fillStyle = 'rgba(253,224,71,0.7)';
        for (var wy = 0; wy < 3; wy++) ctx.fillRect(i * bw + 6, baseY + stripH - bh + 4 + wy * 9, 3, 3);
        ctx.fillStyle = '#0b1220';
      }
    } else if (place === 'park' || place === 'village') {
      for (var j = 0; j < 6; j++) {
        var tx = w * (0.08 + j * 0.17);
        ctx.fillStyle = '#14532d';
        ctx.beginPath(); ctx.arc(tx, baseY + stripH * 0.35, h * 0.045, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#451a03'; ctx.fillRect(tx - 2, baseY + stripH * 0.35, 4, stripH * 0.6);
        ctx.fillStyle = '#0b1220';
      }
      if (place === 'village') {
        ctx.fillStyle = '#7c2d12';
        ctx.beginPath(); ctx.moveTo(w * 0.42, baseY + stripH * 0.55); ctx.lineTo(w * 0.5, baseY + stripH * 0.1); ctx.lineTo(w * 0.58, baseY + stripH * 0.55); ctx.closePath(); ctx.fill();
        ctx.fillRect(w * 0.44, baseY + stripH * 0.55, w * 0.12, stripH * 0.45);
      }
    } else if (place === 'home') {
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath(); ctx.moveTo(w * 0.38, baseY + stripH * 0.6); ctx.lineTo(w * 0.5, baseY + stripH * 0.05); ctx.lineTo(w * 0.62, baseY + stripH * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#92400e'; ctx.fillRect(w * 0.41, baseY + stripH * 0.6, w * 0.18, stripH * 0.4);
      ctx.fillStyle = 'rgba(253,224,71,0.8)'; ctx.fillRect(w * 0.48, baseY + stripH * 0.72, w * 0.04, stripH * 0.28);
    } else if (place === 'classroom') {
      ctx.fillStyle = '#334155';
      for (var d = 0; d < 4; d++) ctx.fillRect(w * (0.1 + d * 0.22), baseY + stripH * 0.55, w * 0.16, stripH * 0.3);
    } else if (place === 'shop') {
      ctx.fillStyle = '#991b1b'; ctx.fillRect(w * 0.3, baseY + stripH * 0.15, w * 0.4, stripH * 0.3);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(w * 0.32, baseY + stripH * 0.45, w * 0.36, stripH * 0.55);
    } else if (place === 'space') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var s = 0; s < 24; s++) {
        var sx = ((s * 97) % 100) / 100 * w, sy = ((s * 53) % 60) / 100 * h;
        ctx.beginPath(); ctx.arc(sx, sy, 1.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (place === 'beach') {
      ctx.strokeStyle = 'rgba(125,211,252,0.9)'; ctx.lineWidth = 2;
      for (var wv = 0; wv < 3; wv++) {
        ctx.beginPath();
        for (var bx = 0; bx <= w; bx += 12) ctx.lineTo(bx, baseY + stripH * (0.25 + wv * 0.25) + Math.sin(bx / 40 + t * 2 + wv) * 3);
        ctx.stroke();
      }
    } else if (place === 'studio') {
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.7);
      ctx.fillStyle = 'rgba(234,179,8,0.5)';
      ctx.beginPath(); ctx.arc(w * 0.9, h * 0.12, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawTimeTint(ctx, w, h, scene) {
    if (!scene.timeOfDay || scene.timeOfDay === 'day' || !layersOk('Background')) return;
    ctx.save();
    if (scene.timeOfDay === 'evening') { ctx.fillStyle = 'rgba(255,120,40,0.10)'; }
    else if (scene.timeOfDay === 'night') { ctx.fillStyle = 'rgba(10,20,80,0.20)'; }
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawCharacter(ctx, w, h, ch, t, scene) {
    var x = (ch.xPct == null ? 50 : ch.xPct) / 100 * w;
    var baseY = h * 0.86;
    var figH = h * 0.30;
    if (ch.pose === 'sit') figH = h * 0.20;
    var headR = h * 0.048;
    var bodyW = w * 0.055;
    var skin = ch.skinTone || '#f2c89b';
    var shirt = ch.shirtColor || '#38bdf8';
    var facing = ch.facing === 'left' ? -1 : 1;
    var speaking = G._speakingChar === ch.name && window.speechSynthesis && window.speechSynthesis.speaking;
    ctx.save();
    ctx.translate(x, baseY);
    // body
    ctx.fillStyle = shirt;
    if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(-bodyW / 2, -figH, bodyW, figH * 0.72, 8); ctx.fill(); }
    else ctx.fillRect(-bodyW / 2, -figH, bodyW, figH * 0.72);
    // legs (standing only)
    if (ch.pose !== 'sit') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-bodyW / 2, -figH * 0.28, bodyW * 0.38, figH * 0.28);
      ctx.fillRect(bodyW * 0.12, -figH * 0.28, bodyW * 0.38, figH * 0.28);
    }
    // arms by pose
    ctx.strokeStyle = shirt; ctx.lineWidth = Math.max(3, h * 0.012); ctx.lineCap = 'round';
    ctx.beginPath();
    if (ch.pose === 'wave') {
      ctx.moveTo(facing * bodyW / 2, -figH * 0.85); ctx.lineTo(facing * bodyW * 1.1, -figH * 1.25);
    } else if (ch.pose === 'point') {
      ctx.moveTo(facing * bodyW / 2, -figH * 0.85); ctx.lineTo(facing * bodyW * 1.4, -figH * 0.8);
    } else {
      ctx.moveTo(-bodyW / 2, -figH * 0.85); ctx.lineTo(-bodyW * 0.75, -figH * 0.4);
      ctx.moveTo(bodyW / 2, -figH * 0.85); ctx.lineTo(bodyW * 0.75, -figH * 0.4);
    }
    ctx.stroke();
    // head
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, -figH - headR * 0.9, headR, 0, Math.PI * 2); ctx.fill();
    // eyes
    ctx.fillStyle = '#111827';
    var ex = headR * 0.38, ey = -figH - headR * 1.05;
    if (ch.expression === 'happy' || ch.expression === 'laughing') {
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-ex, ey, headR * 0.16, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, headR * 0.16, Math.PI, 0); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-ex, ey, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    // mouth by expression (+ lip-sync open/close while speaking)
    var my = -figH - headR * 0.55;
    ctx.strokeStyle = '#111827'; ctx.fillStyle = '#7f1d1d'; ctx.lineWidth = 1.5;
    if (speaking) {
      var open = (Math.sin(t * 14) + 1) / 2 * headR * 0.5 + 1;
      ctx.beginPath(); ctx.ellipse(0, my, headR * 0.22, open, 0, 0, Math.PI * 2); ctx.fill();
    } else if (ch.expression === 'happy' || ch.expression === 'laughing') {
      ctx.beginPath(); ctx.arc(0, my - headR * 0.15, headR * 0.35, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (ch.expression === 'sad' || ch.expression === 'worried') {
      ctx.beginPath(); ctx.arc(0, my + headR * 0.25, headR * 0.3, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
    } else if (ch.expression === 'angry') {
      ctx.beginPath(); ctx.moveTo(-headR * 0.3, my); ctx.lineTo(headR * 0.3, my); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-ex - 3, ey - 4); ctx.lineTo(-ex + 3, ey - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + 3, ey - 4); ctx.lineTo(ex - 3, ey - 1); ctx.stroke();
    } else if (ch.expression === 'surprised') {
      ctx.beginPath(); ctx.arc(0, my, headR * 0.18, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-headR * 0.25, my); ctx.lineTo(headR * 0.25, my); ctx.stroke();
    }
    // name label
    if (ch.name) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.font = '600 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(ch.name, 0, 12);
    }
    ctx.restore();
  }

  function drawBubble(ctx, w, h, b, t) {
    if (!b.text) return;
    var x = (b.xPct == null ? 50 : b.xPct) / 100 * w;
    var y = (b.yPct == null ? 25 : b.yPct) / 100 * h;
    var font = MC2.project.fontFamily || 'sans-serif';
    ctx.save();
    if (typeof b.opacity === 'number') ctx.globalAlpha = Math.max(0, Math.min(1, b.opacity)); // gaps15 keyframes
    if (typeof b.rotation === 'number') { ctx.translate(x, y); ctx.rotate(b.rotation * Math.PI / 180); ctx.translate(-x, -y); } // gaps15 keyframes (degrees)
    ctx.font = '600 13px ' + font;
    var tw = ctx.measureText(b.text).width;
    var bw = Math.min(w * 0.6, tw + 24), bh = 34;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (b.type === 'thought') {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x - bw / 2 + 14, y, 14, 0, Math.PI * 2);
      ctx.arc(x, y - 6, 17, 0, Math.PI * 2);
      ctx.arc(x + bw / 2 - 14, y, 14, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x - bw / 2 - 6, y + 22, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x - bw / 2 - 12, y + 34, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillText(b.text, x, y);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 10); ctx.fill(); ctx.stroke(); }
      else { ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh); ctx.strokeRect(x - bw / 2, y - bh / 2, bw, bh); }
      ctx.beginPath(); ctx.moveTo(x - 8, y + bh / 2); ctx.lineTo(x + 8, y + bh / 2); ctx.lineTo(x, y + bh / 2 + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillText(b.text, x, y);
    }
    ctx.restore();
  }

  function drawEmojiItem(ctx, w, h, item, t, isExtra) {
    var x = (item.xPct == null ? 50 : item.xPct) / 100 * w;
    var y = (item.yPct == null ? 50 : item.yPct) / 100 * h;
    var kfScale = (typeof item.scale === 'number' && item.scale > 0) ? item.scale : 1; // gaps15 keyframes: scale multiplier
    var size = h * ((item.sizePct || 10) / 100) * kfScale;
    var motion = item.motion || 'none';
    var dy = 0, rot = 0;
    if (motion === 'float') dy = Math.sin(t * 2 + x) * 6;
    else if (motion === 'bounce') dy = -Math.abs(Math.sin(t * 3)) * 12;
    else if (motion === 'spin') rot = t * 1.5;
    if (typeof item.rotation === 'number') rot += item.rotation * Math.PI / 180; // gaps15 keyframes (degrees)
    ctx.save();
    if (typeof item.opacity === 'number') ctx.globalAlpha = Math.max(0, Math.min(1, item.opacity)); // gaps15 keyframes
    ctx.translate(x, y + dy);
    if (rot) ctx.rotate(rot);
    if (isExtra && item.kind === 'image' && item.content && String(item.content).indexOf('data:image') === 0) {
      var img = G._extraImgs[item.content.slice(0, 64)];
      if (!img) {
        img = new Image();
        img.onload = function () { refreshCanvas(); };
        img.src = item.content;
        G._extraImgs[item.content.slice(0, 64)] = img;
      } else if (img.complete && img.naturalWidth) {
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
      }
    } else if (isExtra && item.kind === 'text') {
      ctx.font = '700 ' + Math.round(size * 0.5) + 'px ' + (MC2.project.fontFamily || 'sans-serif');
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(String(item.content || ''), 0, 0);
    } else {
      ctx.font = Math.round(size) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(item.emoji || item.content || '⭐'), 0, 0);
    }
    ctx.restore();
  }

  /* Transition post-process: copy canvas to offscreen, redraw with transform. */
  function applyTransition(ctx, w, h, scene, elapsed) {
    var tr = scene.transition || 'fade';
    if (tr === 'cut' || elapsed >= 0.5) return;
    var p = Math.max(0, Math.min(1, elapsed / 0.5));
    try {
      if (!G._off) G._off = document.createElement('canvas');
      if (G._off.width !== w || G._off.height !== h) { G._off.width = w; G._off.height = h; }
      var octx = G._off.getContext('2d');
      octx.clearRect(0, 0, w, h);
      octx.drawImage(ctx.canvas, 0, 0);
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      if (tr === 'fade') {
        ctx.globalAlpha = p;
        ctx.drawImage(G._off, 0, 0);
      } else if (tr === 'slide') {
        ctx.drawImage(G._off, (1 - p) * w, 0);
      } else if (tr === 'wipe') {
        ctx.beginPath(); ctx.rect(0, 0, p * w, h); ctx.clip();
        ctx.drawImage(G._off, 0, 0);
      } else if (tr === 'circle') {
        var r = p * Math.max(w, h) * 0.75;
        ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(G._off, 0, 0);
      } else if (tr === 'zoom') {
        var s = 1.15 - 0.15 * p;
        ctx.translate(w / 2, h / 2); ctx.scale(s, s); ctx.globalAlpha = 0.4 + 0.6 * p;
        ctx.drawImage(G._off, -w / 2, -h / 2);
      } else {
        ctx.drawImage(G._off, 0, 0);
      }
      ctx.restore();
    } catch (e) {}
  }

  /* ── renderCanvas wrapper: overlays + transitions ─────────────────────── */
  wrap('renderCanvas', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var canvas = $('mmLiveCanvas');
      if (!canvas) return r;
      var ctx = canvas.getContext('2d');
      var w = canvas.width, h = canvas.height;
      var scene = curScene();
      var t = performance.now() / 1000;
      var idx = MC2.activeSceneIndex || 0;
      if (idx !== G._lastSceneIdx) { G._lastSceneIdx = idx; G._sceneStartT = performance.now(); }
      var elapsed = (performance.now() - G._sceneStartT) / 1000;
      drawPlace(ctx, w, h, scene, t);
      drawTimeTint(ctx, w, h, scene);
      if (Array.isArray(scene.characters)) scene.characters.forEach(function (ch) { drawCharacter(ctx, w, h, ch, t, scene); });
      if (MC2.project.showBubbles !== false && Array.isArray(scene.bubbles)) {
        scene.bubbles.forEach(function (b) { drawBubble(ctx, w, h, b, t); });
      }
      if (Array.isArray(scene.props)) scene.props.forEach(function (p) { drawEmojiItem(ctx, w, h, p, t, false); });
      if (Array.isArray(scene.extras)) scene.extras.forEach(function (e) { drawEmojiItem(ctx, w, h, e, t, true); });
      if (MC2.isPlaying) applyTransition(ctx, w, h, scene, elapsed);
      bindCanvasDrag(canvas);
    } catch (e) {}
    return r;
  });

  /* ── renderSceneLayout wrapper: CTA end-button text + narrator caption ── */
  wrap('renderSceneLayout', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var ctx = args[0], w = args[1], h = args[2], scene = args[3];
      var layout = scene.layoutType || 'title';
      var bk = MC2.project.brandKit || {};
      if (layout === 'cta' && bk.endButtonText) {
        var font = MC2.project.fontFamily || 'sans-serif';
        ctx.save();
        ctx.font = '800 15px ' + font;
        var tw = ctx.measureText(bk.endButtonText).width + 36;
        var bw = Math.min(w * 0.7, tw), bh = 34;
        ctx.fillStyle = '#16a34a';
        if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(-bw / 2, h * 0.32, bw, bh, 17); ctx.fill(); }
        else ctx.fillRect(-bw / 2, h * 0.32, bw, bh);
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(bk.endButtonText, 0, h * 0.32 + bh / 2);
        ctx.restore();
      }
      if (layout === 'dialogue' && MC2.project.speakingStyle === 'narrator' && scene.script) {
        ctx.save();
        ctx.font = '600 12px ' + (MC2.project.fontFamily || 'sans-serif');
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        var sw = ctx.measureText('🎙 কথক: ' + scene.script).width + 20;
        if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(-Math.min(w * 0.8, sw) / 2, h * 0.38, Math.min(w * 0.8, sw), 24, 12); ctx.fill(); }
        else ctx.fillRect(-w * 0.4, h * 0.38, w * 0.8, 24);
        ctx.fillStyle = '#fde68a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🎙 কথক: ' + scene.script, 0, h * 0.38 + 12);
        ctx.restore();
      }
    } catch (e) {}
    return r;
  });

  /* ── playSynthesizedBgm wrapper: our 16 tracks + ducking ─────────────── */
  wrap('playSynthesizedBgm', function (orig, args) {
    try {
      var name = String(args[0] || '');
      var track = (MC2.bgmTracks || []).find(function (t) { return t.name === name || t.id === name; });
      if (track && G4_BGM_PATTERNS[track.id]) {
        var ok = playG4Bgm(track.id, args[1] || 4.0);
        if (ok) {
          if (window.speechSynthesis && window.speechSynthesis.speaking) duckBgm(true);
          return;
        }
      }
    } catch (e) {}
    var r = orig.apply(this, args);
    try {
      G._bgmBaseVol = ((MC2.project.bgmVolume || 50) / 100) * 0.18;
      if (window.speechSynthesis && window.speechSynthesis.speaking) duckBgm(true);
    } catch (e) {}
    return r;
  });

  /* ── togglePlay wrapper: restore BGM gain when speech ends ───────────── */
  wrap('togglePlay', function (orig, args) {
    var r = orig.apply(this, args);
    try { if (!MC2.isPlaying) duckBgm(false); } catch (e) {}
    return r;
  });

  /* ======================================================================
   * ITEM 2 + 9 — wizard: Product Ad Maker entry + Sample projects picker
   * ==================================================================== */
  wrap('renderWizardHtml', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (MC2.wizardStep === 1) {
        html += '<div class="mc2g4-box" style="margin:14px 0">'
          + '<div class="mc2g4-title">🛍️ প্রোডাক্ট অ্যাড মেকার (Product Ad) — Phase 4</div>'
          + '<div class="mc2g4-note">ছবি + দাম + অফার দিন — ৬ ধাপে তৈরি হবে প্রোডাক্ট বিজ্ঞাপনের ভিডিও। Claude লাগবে না।</div>'
          + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="open-ad-maker" style="padding:8px 14px">🛍️ প্রোডাক্ট অ্যাড বানান</button></div>'
          + '<div class="mc2g4-title" style="margin-top:14px">📂 নমুনা প্রজেক্ট (Samples) — Phase 4</div>'
          + '<div class="mc2g4-note">এক ক্লিকে নমুনা খুলে স্টুডিওতে দেখুন — নিজের মতো বদলে নিন।</div>'
          + '<div class="mc2g4-row">'
          + '<button type="button" class="mm-opt-btn" data-g4-sample="promo" style="padding:8px 12px">🛍️ প্রোডাক্ট প্রোমো</button>'
          + '<button type="button" class="mm-opt-btn" data-g4-sample="story" style="padding:8px 12px">📖 গল্প ও অ্যানিমেশন</button>'
          + '<button type="button" class="mm-opt-btn" data-g4-sample="kinetic" style="padding:8px 12px">⚡ মোশন গ্রাফিক্স</button>'
          + '</div></div>';
      }
    } catch (e) {}
    return html;
  });

  /* ── renderDesignSubTabContent wrapper: style pills / brand kit / fonts ── */
  wrap('renderDesignSubTabContent', function (orig, args) {
    var sub = args[0];
    var html = orig.apply(this, args);
    try {
      if (sub === 'style') {
        // Replace the hardcoded 8-category pill row with the full list
        // (counts are computed live from MC2.templates).
        var pills = STYLE_CATS.map(function (c) {
          return '<button type="button" class="mm-pill" data-drawer-cat="' + c.id + '">' + esc(c.label) + ' (' + styleCount(c.id) + ')</button>';
        }).join('');
        html = html.replace(/<div class="mm-pill-row">[\s\S]*?<\/div>/, '<div class="mm-pill-row">' + pills + '</div>');
        html = html.replace('সব (২১৪)', 'সব (' + MC2.templates.length + ')');
        html += '<div class="mc2g4-note">Phase 4: মোট ' + MC2.templates.length + 'টি স্টাইল (আগে ২১৪) — নতুন ৪০টি: News, Education, Islamic, BD Ad, Travel, Story, Cartoon, Professional, Layout, UI Motion।</div>';
      } else if (sub === 'brand') {
        ensureDefaults();
        var bk = MC2.project.brandKit;
        html += '<div class="mc2g4-box"><div class="mc2g4-title">🏷️ ব্র্যান্ড কিট (Brand Kit) — Phase 4</div>'
          + '<div class="mc2g4-note">এই তথ্য শেষের CTA দৃশ্য ও ব্র্যান্ডিংয়ে ব্যবহৃত হয়। লোগো ২০০ KB-র বেশি হলে সতর্কবার্তা দেখাবে।</div>'
          + '<div class="mc2g4-label">পেজ/ব্র্যান্ডের নাম</div><input class="mc2g4-input" data-g4-bk="pageName" value="' + esc(bk.pageName || '') + '" placeholder="যেমন: মজার ধামাকা" />'
          + '<div class="mc2g4-label">লোগো ছবি (ছোট ছবি দিন)</div><input type="file" accept="image/*" class="mc2g4-input" data-g4-bk-file="logo" />'
          + (bk.logo ? '<div class="mc2g4-note">✅ লোগো সেট আছে (' + Math.round(bk.logo.length / 1024) + ' KB)</div>' : '')
          + '<div class="mc2g4-label">ফোন</div><input class="mc2g4-input" data-g4-bk="phone" value="' + esc(bk.phone || '') + '" placeholder="01XXXXXXXXX" />'
          + '<div class="mc2g4-label">WhatsApp</div><input class="mc2g4-input" data-g4-bk="whatsapp" value="' + esc(bk.whatsapp || '') + '" placeholder="01XXXXXXXXX" />'
          + '<div class="mc2g4-label">ওয়েবসাইট</div><input class="mc2g4-input" data-g4-bk="website" value="' + esc(bk.website || '') + '" placeholder="https://example.com" />'
          + '<div class="mc2g4-label">স্লোগান (ঐচ্ছিক)</div><input class="mc2g4-input" data-g4-bk="slogan" value="' + esc(bk.slogan || '') + '" placeholder="যেমন: সেরা মান, সেরা দাম" />'
          + '<div class="mc2g4-label">শেষ বোতামের লেখা (CTA)</div><input class="mc2g4-input" data-g4-bk="endButtonText" value="' + esc(bk.endButtonText || '') + '" />'
          + '<div class="mc2g4-row"><div><div class="mc2g4-label">প্রধান রং</div><input type="color" data-g4-bk-color="primary" value="' + esc((bk.colors && bk.colors.primary) || '#38bdf8') + '" style="width:60px;height:34px;border:none;border-radius:6px;cursor:pointer" /></div>'
          + '<div><div class="mc2g4-label">হাইলাইট রং</div><input type="color" data-g4-bk-color="accent" value="' + esc((bk.colors && bk.colors.accent) || '#eab308') + '" style="width:60px;height:34px;border:none;border-radius:6px;cursor:pointer" /></div></div>'
          + '<div class="mc2g4-label">নামের ফন্ট (প্রিসেট)</div><div class="mc2g4-row">'
          + ['#38bdf8', '#eab308', '#ef4444', '#22c55e', '#a855f7', '#f97316', '#ec4899', '#06b6d4'].map(function (c) {
              return '<button type="button" class="mc2g4-mini" data-g4-bk-preset="' + c + '" style="background:' + c + ';color:#fff">' + c + '</button>';
            }).join('') + '</div></div>';
      } else if (sub === 'fonts') {
        ensureDefaults();
        var extra = '<option value="\'Baloo 2\', cursive">Baloo 2 (গোলগাল ও মজার)</option>'
          + '<option value="\'Atma\', cursive">Atma (হাতের লেখার মতো)</option>'
          + '<option value="Georgia, \'Tiro Bangla\', serif">Serif (সেরিফ — মার্জিত)</option>';
        MC2.project.customFonts.forEach(function (f) {
          extra += '<option value="\'' + esc(f.name) + '\', sans-serif">' + esc(f.name) + ' (নিজের ফন্ট — এই সেশন)</option>';
        });
        html = html.replace('<option value="\'Kalpurush\', sans-serif">Kalpurush (ক্লাসিক বাংলা)</option>',
          '<option value="\'Kalpurush\', sans-serif">Kalpurush (ক্লাসিক বাংলা)</option>' + extra);
        html += '<div class="mc2g4-box"><div class="mc2g4-title">🔤 নিজের ফন্ট (.ttf / .otf) — Phase 4</div>'
          + '<div class="mc2g4-note">ফন্ট শুধু এই সেশনে থাকবে — সেভ করা প্রজেক্ট JSON-এ বড় ফন্ট ফাইল ঢোকানো হয় না (ফাইল ভারী হয়ে যাবে)।</div>'
          + '<input type="file" accept=".ttf,.otf" class="mc2g4-input" data-g4-font-file="1" />'
          + '<div class="mc2g4-label">গ্লোবাল লেখার রং (বর্তমান দৃশ্যে প্রযোজ্য)</div>'
          + '<input type="color" data-g4-text-color="1" value="' + esc((curScene().textColor) || '#f8fafc') + '" style="width:60px;height:34px;border:none;border-radius:6px;cursor:pointer" /></div>';
      }
    } catch (e) {}
    return html;
  });

  /* ── renderAudioSubTabContent wrapper: BGM pills + voice panel ────────── */
  wrap('renderAudioSubTabContent', function (orig, args) {
    var sub = args[0];
    var html = orig.apply(this, args);
    try {
      if (sub === 'bgm') {
        var active = MC2.activeBgmCategory || 'all';
        var pills = BGM_CATS.map(function (c) {
          return '<button type="button" class="mm-pill' + (active === c.id ? ' active' : '') + '" data-bgm-cat="' + c.id + '">' + esc(c.label) + '</button>';
        }).join('');
        html = html.replace(/<div class="mm-pill-row" id="mmBgmPillRow">[\s\S]*?<\/div>/, '<div class="mm-pill-row" id="mmBgmPillRow">' + pills + '</div>');
        html += '<div class="mc2g4-note">Phase 4: মোট ' + MC2.bgmTracks.length + 'টি BGM ট্র্যাক (আগে ১০, gaps1-সহ ১৮) — নতুন ১৬টি। ১০১-এর সাথে সমতা নয়, তবে ব্যবধান অনেক কমেছে।</div>';
      } else if (sub === 'voice') {
        ensureDefaults();
        var lines = 0, words = 0;
        (MC2.project.scenes || []).forEach(function (s) {
          var vl = Array.isArray(s.voiceLines) ? s.voiceLines : [];
          lines += vl.length;
          vl.forEach(function (v) { words += String(v.line || '').split(/\s+/).filter(Boolean).length; });
          var scr = s.script || s.voiceover || '';
          if (scr && !vl.length) { lines += 1; words += scr.split(/\s+/).filter(Boolean).length; }
        });
        var estSec = words ? (words / 2.5).toFixed(1) : '0';
        var cast = MC2.project.cast || [];
        var vm = MC2.project.voiceMap || {};
        var castHtml = cast.length ? cast.map(function (ch) {
          var m = vm[ch.name] || {};
          return '<div class="mc2g4-row" style="border-bottom:1px solid #1e293b;padding:6px 0">'
            + '<span style="font-size:12px;min-width:70px">' + esc(ch.avatar || '🎭') + ' ' + esc(ch.name) + '</span>'
            + '<select class="mc2g4-input" style="width:100px;margin-top:0" data-g4-vm="' + esc(ch.name) + '" data-g4-vm-field="gender">'
            + '<option value="">লিঙ্গ</option><option value="male"' + (m.gender === 'male' ? ' selected' : '') + '>পুরুষ</option><option value="female"' + (m.gender === 'female' ? ' selected' : '') + '>নারী</option></select>'
            + '<select class="mc2g4-input" style="width:130px;margin-top:0" data-g4-vm="' + esc(ch.name) + '" data-g4-vm-field="voiceActor">'
            + '<option value="">কণ্ঠশিল্পী</option>'
            + ['kotha_male', 'kotha_female', 'kian', 'arindam', 'pooja', 'google_bn', 'fish_audio'].map(function (v) {
                return '<option value="' + v + '"' + (m.voiceActor === v ? ' selected' : '') + '>' + v + '</option>';
              }).join('') + '</select>'
            + '<input class="mc2g4-input" style="flex:1;margin-top:0" placeholder="কণ্ঠের বর্ণনা (যেমন: গম্ভীর, মিষ্টি)" data-g4-vm="' + esc(ch.name) + '" data-g4-vm-field="description" value="' + esc(m.description || '') + '" />'
            + '</div>';
        }).join('') : '<div class="mc2g4-note">কোনো কাস্ট নেই — গল্প/সংলাপ দৃশ্যে কাস্ট যোগ করলে (gaps2) এখানে প্রতিটি চরিত্রের কণ্ঠ সাজানো যাবে।</div>';
        var fishKey = '';
        try { fishKey = window.localStorage.getItem('mm_fish_key') || ''; } catch (e) {}
        html += '<div class="mc2g4-box"><div class="mc2g4-title">🎙️ প্রতি চরিত্রের কণ্ঠ (Per-character voices) — Phase 4</div>'
          + '<div class="mc2g4-note">একই চরিত্রের কণ্ঠ সব দৃশ্যে একই থাকবে (নাম ধরে সংরক্ষিত)। ঠোঁট মেলানো (lip-sync) আনুমানিক: কথা বলার সময় চরিত্রের মুখ খোলে-বন্ধ হয় (শব্দের তালে), আসল লিপ-সিঙ্ক নয়।</div>'
          + castHtml
          + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="copy-voice-desc" style="padding:6px 12px">📋 কণ্ঠের বর্ণনা কপি করুন</button>'
          + '<button type="button" class="mm-opt-btn" data-g4="copy-script" style="padding:6px 12px">📋 স্ক্রিপ্ট কপি করুন</button></div>'
          + '<div class="mc2g4-note">মোট ভয়েস লাইন: <b style="color:#f8fafc">' + lines + 'টি</b> • মোট শব্দ: <b style="color:#f8fafc">' + words + '</b> • আনুমানিক সময়: <b style="color:#f8fafc">' + estSec + ' সেকেন্ড</b> (বাংলা ~২.৫ শব্দ/সেকেন্ড)।</div>'
          + '<div class="mc2g4-title" style="margin-top:12px">🐟 Fish Audio (BYOK — ঐচ্ছিক)</div>'
          + (fishKey
            ? '<div class="mc2g4-note">Fish Audio কী সংযুক্ত আছে (Settings-এ)। Voice ID দিন, তারপর "Fish Audio দিয়ে বলান" চাপুন।</div>'
              + '<input class="mc2g4-input" data-g4-fish-voice="" placeholder="Fish Audio Voice ID" value="' + esc((function () { try { return window.localStorage.getItem('mm_fish_voice_id') || ''; } catch (e) { return ''; } })()) + '" />'
              + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="fish-speak" style="padding:6px 12px">🐟 Fish Audio দিয়ে বলান</button></div>'
            : '<div class="mc2g4-note">Fish Audio কী সেট করা নেই — Settings → Fish Audio-তে নিজের কী দিন (BYOK)। কী ছাড়াও "স্ক্রিপ্ট কপি করুন" দিয়ে যেকোনো TTS-এ ব্যবহার করা যাবে।</div>')
          + '</div>';
      }
    } catch (e) {}
    return html;
  });

  /* ── renderDrawerContent wrapper: Claude answer flow ──────────────────── */
  wrap('renderDrawerContent', function (orig, args) {
    var dock = args[0];
    var html = orig.apply(this, args);
    try {
      if (dock === 'ai') {
        html += '<div class="mc2g4-box"><div class="mc2g4-title">📥 Claude-এর উত্তর আনা — Phase 4</div>'
          + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="read-clipboard" style="padding:6px 12px">📋 ক্লিপবোর্ড পড়ুন</button>'
          + '<button type="button" class="mm-opt-btn" data-g4="open-claude-file" style="padding:6px 12px">📂 .json / .txt ফাইল খুলুন</button></div>'
          + '<input type="file" accept=".json,.txt" style="display:none" id="mc2g4ClaudeFile" />'
          + '<textarea class="mc2g4-input" id="mc2g4PasteArea" style="min-height:70px" placeholder="Claude-এর উত্তর এখানে বসান (JSON বা লাইন)…"></textarea>'
          + '<div class="mc2g4-label">কোথায় প্রয়োগ হবে</div>'
          + '<select class="mc2g4-input" id="mc2g4ApplyScope"><option value="whole">পুরো ভিডিও</option><option value="scene1">শুধু দৃশ্য ১</option></select>'
          + '<div class="mc2g4-row"><button type="button" class="mm-gold-btn" data-g4="make-video" style="padding:8px 14px">🎬 ভিডিও বানান</button>'
          + '<button type="button" class="mm-opt-btn" data-g4="apply-claude" style="padding:8px 12px">✔ প্রয়োগ করুন</button></div>'
          + '<div class="mc2g4-title" style="margin-top:14px">✏️ এডিট অনুরোধ (Claude-কে বলুন)</div>'
          + '<textarea class="mc2g4-input" id="mc2g4EditReq" style="min-height:60px" placeholder="সাধারণ ভাষায় লিখুন — যেমন: ২ নম্বর দৃশ্যের লেখা আরও মজার করো"></textarea>'
          + '<select class="mc2g4-input" id="mc2g4EditScope"><option value="scene">শুধু বর্তমান দৃশ্য</option><option value="video">পুরো ভিডিও</option></select>'
          + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="copy-edit-prompt" style="padding:6px 12px">📋 এডিট প্রম্পট কপি করুন</button></div>'
          + '<div class="mc2g4-note">Claude-এর এডিট উত্তর পেলে উপরের "প্রয়োগ করুন" দিয়ে বসান — স্কোপ অনুযায়ী শুধু দৃশ্য ১ বা পুরো ভিডিও বদলাবে।</div></div>';
      }
    } catch (e) {}
    return html;
  });

  /* ── renderStudioHtml wrapper: FPS picker + speaking style + templates ── */
  wrap('renderStudioHtml', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      ensureDefaults();
      var controls = '<span style="display:inline-flex;gap:6px;align-items:center;margin-right:8px">'
        + '<select id="mc2g4Fps" title="FPS" style="background:#161f31;color:#cbd5e1;border:1px solid #28354f;border-radius:6px;padding:5px 6px;font-size:12px">'
        + [24, 30, 60].map(function (f) { return '<option value="' + f + '"' + (MC2.project.fps === f ? ' selected' : '') + '>' + f + ' FPS</option>'; }).join('')
        + '</select>'
        + '<select id="mc2g4Speak" title="বলার ধরন" style="background:#161f31;color:#cbd5e1;border:1px solid #28354f;border-radius:6px;padding:5px 6px;font-size:12px">'
        + '<option value="narrator"' + (MC2.project.speakingStyle === 'narrator' ? ' selected' : '') + '>🎙 কথক (Narrator)</option>'
        + '<option value="dialogue"' + (MC2.project.speakingStyle === 'dialogue' ? ' selected' : '') + '>💬 সংলাপ (Dialogue)</option>'
        + '</select>'
        + '<label title="স্পিচ বাবল দেখান" style="font-size:11px;color:#94a3b8;display:inline-flex;align-items:center;gap:3px"><input type="checkbox" id="mc2g4Bubbles" ' + (MC2.project.showBubbles !== false ? 'checked' : '') + ' /> বাবল</label>'
        + '<button type="button" id="mc2g4TplBtn" title="My Templates & Styles" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:12px">💾 টেমপ্লেট</button>'
        + '</span>';
      /* FIX (2026-12-03): the G4 controls must be inserted BEFORE the whole
         Export <button> tag — never inside it. The old code did
         html.replace('id="mmBtnExport"', controls + 'id="mmBtnExport"'),
         which dropped a <span> (with nested <select>/<button>) between
         `class="mm-gold-btn"` and `id=`, i.e. inside the opening tag. The
         browser then auto-closed the Export button at the nested <button>
         and spilled `id="mmBtnExport" data-g2-export="1" style="…">` as
         visible raw text, leaving "⬇ এক্সপোর্ট" as plain text. */
      var expMarker = '<button type="button" class="mm-gold-btn" id="mmBtnExport"';
      var expIdx = html.indexOf(expMarker);
      if (expIdx !== -1) html = html.slice(0, expIdx) + controls + html.slice(expIdx);
    } catch (e) {}
    return html;
  });

  /* ======================================================================
   * ITEM 6 — inspector + timeline wrappers
   * ==================================================================== */
  function optList(map, cur) {
    return Object.keys(map).map(function (k) {
      return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>';
    }).join('');
  }
  function sceneDetailsHtml() {
    var s = curScene();
    var place = s.place || '';
    var tod = s.timeOfDay || 'day';
    var html = '<div class="mc2g4-box"><div class="mc2g4-title">📍 জায়গা ও সময় — Phase 4</div>'
      + '<div class="mc2g4-label">জায়গা (Place)</div><select class="mc2g4-input" data-g4-scene-field="place"><option value="">— নেই —</option>' + optList(PLACE_LABELS, place) + '</select>'
      + '<div class="mc2g4-label">দিনের সময় (Time of day)</div><select class="mc2g4-input" data-g4-scene-field="timeOfDay">' + optList(TIME_LABELS, tod) + '</select>'
      + '<div class="mc2g4-note">জায়গা = নিচে হালকা সিলুয়েট; সময় = সন্ধ্যায় উষ্ণ / রাতে নীল হালকা রং — ক্যানভাসে দেখা যাবে।</div></div>';
    // Voice lines with tone
    var vl = Array.isArray(s.voiceLines) ? s.voiceLines : [];
    var castNames = (MC2.project.cast || []).map(function (c) { return c.name; });
    html += '<div class="mc2g4-box"><div class="mc2g4-title">🎙️ ভয়েস লাইন ও টোন — Phase 4</div>';
    vl.forEach(function (v, i) {
      html += '<div style="border-bottom:1px solid #1e293b;padding:6px 0">'
        + '<select class="mc2g4-input" data-g4-vl="' + i + '" data-g4-vl-field="character"><option value="কথক">কথক</option>'
        + castNames.map(function (n) { return '<option value="' + esc(n) + '"' + (v.character === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>'
        + '<input class="mc2g4-input" data-g4-vl="' + i + '" data-g4-vl-field="line" value="' + esc(v.line || '') + '" placeholder="লাইনটি লিখুন…" />'
        + '<div class="mc2g4-row"><select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-vl="' + i + '" data-g4-vl-field="tone">' + optList(TONE_LABELS, v.tone || 'normal') + '</select>'
        + '<button type="button" class="mc2g4-mini" data-g4="speak-vl" data-g4-idx="' + i + '">▶ শুনুন</button>'
        + '<button type="button" class="mc2g4-mini" data-g4="del-vl" data-g4-idx="' + i + '">🗑</button></div></div>';
    });
    html += '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="add-vl" style="padding:6px 12px">＋ লাইন যোগ করুন</button></div>'
      + '<div class="mc2g4-note">টোন বদলালে বলার গতি/সুর বদলায় (speech synthesis) ও বাবলের ধরন বদলায়।</div></div>';
    return html;
  }
  function charactersHtml() {
    var s = curScene();
    var chs = Array.isArray(s.characters) ? s.characters : [];
    var html = '<div class="mc2g4-box"><div class="mc2g4-title">🧑‍🤝‍🧑 চরিত্র (সর্বোচ্চ ৩টি) — Phase 4</div>';
    chs.forEach(function (ch, i) {
      html += '<div style="border-bottom:1px solid #1e293b;padding:6px 0">'
        + '<input class="mc2g4-input" data-g4-ch="' + i + '" data-g4-ch-field="name" value="' + esc(ch.name || '') + '" placeholder="চরিত্রের নাম" />'
        + '<div class="mc2g4-row"><select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-ch="' + i + '" data-g4-ch-field="pose">' + optList(POSE_LABELS, ch.pose || 'stand') + '</select>'
        + '<select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-ch="' + i + '" data-g4-ch-field="expression">' + optList(EXPR_LABELS, ch.expression || 'happy') + '</select>'
        + '<select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-ch="' + i + '" data-g4-ch-field="facing"><option value="right"' + (ch.facing !== 'left' ? ' selected' : '') + '>ডানে</option><option value="left"' + (ch.facing === 'left' ? ' selected' : '') + '>বামে</option></select></div>'
        + '<div class="mc2g4-row"><label style="font-size:11px;color:#94a3b8">অবস্থান <input type="range" min="5" max="95" value="' + (ch.xPct == null ? 50 : ch.xPct) + '" data-g4-ch="' + i + '" data-g4-ch-field="xPct" style="accent-color:#eab308" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">গায়ের রং <input type="color" data-g4-ch="' + i + '" data-g4-ch-field="skinTone" value="' + esc(ch.skinTone || '#f2c89b') + '" style="width:34px;height:26px;border:none;border-radius:4px" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">জামার রং <input type="color" data-g4-ch="' + i + '" data-g4-ch-field="shirtColor" value="' + esc(ch.shirtColor || '#38bdf8') + '" style="width:34px;height:26px;border:none;border-radius:4px" /></label>'
        + '<button type="button" class="mc2g4-mini" data-g4="del-ch" data-g4-idx="' + i + '">🗑</button></div></div>';
    });
    html += '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="add-ch" style="padding:6px 12px">＋ চরিত্র যোগ করুন</button></div>'
      + (chs.length >= 3 ? '<div class="mc2g4-note">সর্বোচ্চ ৩টি চরিত্র — আর যোগ করা যাবে না।</div>' : '')
      + '</div>';
    // Bubbles
    var bbs = Array.isArray(s.bubbles) ? s.bubbles : [];
    html += '<div class="mc2g4-box"><div class="mc2g4-title">💭 চিন্তা / টেক্সট বাবল — Phase 4</div>';
    bbs.forEach(function (b, i) {
      html += '<div style="border-bottom:1px solid #1e293b;padding:6px 0">'
        + '<div class="mc2g4-row"><select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-bb="' + i + '" data-g4-bb-field="type"><option value="text"' + (b.type !== 'thought' ? ' selected' : '') + '>টেক্সট বাবল</option><option value="thought"' + (b.type === 'thought' ? ' selected' : '') + '>চিন্তার মেঘ</option></select>'
        + '<button type="button" class="mc2g4-mini" data-g4="del-bb" data-g4-idx="' + i + '">🗑</button></div>'
        + '<input class="mc2g4-input" data-g4-bb="' + i + '" data-g4-bb-field="text" value="' + esc(b.text || '') + '" placeholder="বাবলের লেখা…" />'
        + '<div class="mc2g4-row"><label style="font-size:11px;color:#94a3b8">X <input type="range" min="5" max="95" value="' + (b.xPct == null ? 50 : b.xPct) + '" data-g4-bb="' + i + '" data-g4-bb-field="xPct" style="accent-color:#eab308" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">Y <input type="range" min="5" max="80" value="' + (b.yPct == null ? 25 : b.yPct) + '" data-g4-bb="' + i + '" data-g4-bb-field="yPct" style="accent-color:#eab308" /></label></div></div>';
    });
    html += '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="add-bb" style="padding:6px 12px">＋ বাবল যোগ করুন</button></div></div>';
    return html;
  }
  function propsExtrasHtml() {
    var s = curScene();
    var filter = (G._emojiFilter || '').trim();
    var shown = EMOJIS.filter(function (e) { return !filter || e.indexOf(filter) !== -1; });
    var html = '<div class="mc2g4-box"><div class="mc2g4-title">🎈 প্রপস (Props) — Phase 4</div>'
      + '<input class="mc2g4-input" id="mc2g4EmojiSearch" placeholder="ইমোজি খুঁজুন (যেমন: 🎉)…" value="' + esc(G._emojiFilter || '') + '" />'
      + '<div class="mc2g4-row" id="mc2g4EmojiGrid">' + shown.map(function (e) { return '<button type="button" class="mc2g4-emoji" data-g4="add-prop" data-g4-emoji="' + e + '">' + e + '</button>'; }).join('') + '</div>';
    var props = Array.isArray(s.props) ? s.props : [];
    props.forEach(function (p, i) {
      html += '<div style="border-bottom:1px solid #1e293b;padding:6px 0"><span style="font-size:18px">' + esc(p.emoji || '⭐') + '</span>'
        + '<div class="mc2g4-row"><label style="font-size:11px;color:#94a3b8">X <input type="range" min="0" max="100" value="' + (p.xPct == null ? 50 : p.xPct) + '" data-g4-pr="' + i + '" data-g4-pr-field="xPct" style="accent-color:#eab308" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">Y <input type="range" min="0" max="100" value="' + (p.yPct == null ? 50 : p.yPct) + '" data-g4-pr="' + i + '" data-g4-pr-field="yPct" style="accent-color:#eab308" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">সাইজ <input type="range" min="4" max="30" value="' + (p.sizePct || 10) + '" data-g4-pr="' + i + '" data-g4-pr-field="sizePct" style="accent-color:#eab308" /></label></div>'
        + '<div class="mc2g4-row"><select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-pr="' + i + '" data-g4-pr-field="motion"><option value="none"' + ((p.motion || 'none') === 'none' ? ' selected' : '') + '>স্থির</option><option value="float"' + (p.motion === 'float' ? ' selected' : '') + '>ভাসা</option><option value="bounce"' + (p.motion === 'bounce' ? ' selected' : '') + '>বাউন্স</option><option value="spin"' + (p.motion === 'spin' ? ' selected' : '') + '>ঘোরা</option></select>'
        + '<button type="button" class="mc2g4-mini" data-g4="del-pr" data-g4-idx="' + i + '">🗑</button></div></div>';
    });
    html += '</div>';
    // Extras
    var exs = Array.isArray(s.extras) ? s.extras : [];
    html += '<div class="mc2g4-box"><div class="mc2g4-title">✨ এক্সট্রা (ছবি / স্টিকার / লেখা) — Phase 4</div>'
      + '<div class="mc2g4-note">ক্যানভাসে এক্সট্রা/প্রপস টেনে সরানো যায় (ড্র্যাগ করুন)।</div>'
      + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4="add-ex-image" style="padding:6px 12px">🖼️ ছবি যোগ করুন</button>'
      + '<button type="button" class="mm-opt-btn" data-g4="add-ex-sticker" style="padding:6px 12px">⭐ স্টিকার যোগ করুন</button>'
      + '<button type="button" class="mm-opt-btn" data-g4="add-ex-text" style="padding:6px 12px">🔤 লেখা যোগ করুন</button></div>'
      + '<input type="file" accept="image/*" style="display:none" id="mc2g4ExtraImg" />';
    exs.forEach(function (e, i) {
      html += '<div style="border-bottom:1px solid #1e293b;padding:6px 0"><span style="font-size:12px;color:#f8fafc">' + esc(e.kind || 'sticker') + ': ' + esc(String(e.content || '').slice(0, 24)) + '</span>'
        + '<div class="mc2g4-row"><label style="font-size:11px;color:#94a3b8">X <input type="range" min="0" max="100" value="' + (e.xPct == null ? 50 : e.xPct) + '" data-g4-ex="' + i + '" data-g4-ex-field="xPct" style="accent-color:#eab308" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">Y <input type="range" min="0" max="100" value="' + (e.yPct == null ? 50 : e.yPct) + '" data-g4-ex="' + i + '" data-g4-ex-field="yPct" style="accent-color:#eab308" /></label>'
        + '<label style="font-size:11px;color:#94a3b8">সাইজ <input type="range" min="4" max="40" value="' + (e.sizePct || 12) + '" data-g4-ex="' + i + '" data-g4-ex-field="sizePct" style="accent-color:#eab308" /></label>'
        + '<button type="button" class="mc2g4-mini" data-g4="del-ex" data-g4-idx="' + i + '">🗑</button></div></div>';
    });
    html += '</div>';
    return html;
  }

  wrap('renderInspectorBody', function (orig, args) {
    var tab = args[0];
    var html = orig.apply(this, args);
    try {
      if (tab === 'text') html += sceneDetailsHtml();
      else if (tab === 'icon') html += propsExtrasHtml();
      else if (tab === 'layout') html += charactersHtml();
      else {
        // Timing tab: duration slider already exists in the engine — verified,
        // so we only extend the transition picker (fade/slide/zoom -> +wipe/circle/cut).
        html += '<div class="mc2g4-box"><div class="mc2g4-title">🎬 আরও ট্রানজিশন — Phase 4</div>'
          + '<div class="mc2g4-row">'
          + '<button type="button" class="mm-opt-btn" data-trans="wipe" style="padding:8px"><span>মোছা (Wipe)</span></button>'
          + '<button type="button" class="mm-opt-btn" data-trans="circle" style="padding:8px"><span>বৃত্ত (Circle)</span></button>'
          + '<button type="button" class="mm-opt-btn" data-trans="cut" style="padding:8px"><span>কাট (Cut)</span></button>'
          + '</div><div class="mc2g4-note">দৃশ্যের প্রথম ০.৫ সেকেন্ডে ট্রানজিশন দেখা যাবে (চালু অবস্থায়)।</div></div>';
      }
    } catch (e) {}
    return html;
  });

  /* ── timeline: move buttons + dialogue/music tracks ───────────────────── */
  wrap('renderTimelineScenes', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      var scenes = MC2.project.scenes || [];
      var total = totalDuration() || 1;
      var moveRow = '<div class="mc2g4-row" style="margin-top:6px">' + scenes.map(function (s, i) {
        return '<span style="font-size:11px;color:#94a3b8">দৃশ্য ' + (i + 1) + '</span>'
          + '<button type="button" class="mc2g4-mini" data-g4-move="' + i + '" data-g4-dir="-1" title="বামে সরান">◀</button>'
          + '<button type="button" class="mc2g4-mini" data-g4-move="' + i + '" data-g4-dir="1" title="ডানে সরান">▶</button>';
      }).join('') + '</div>';
      var acc = 0;
      var dlgBars = scenes.map(function (s) {
        var wPct = ((s.duration || 3.4) / total * 100);
        var left = (acc / total * 100); acc += (s.duration || 3.4);
        var hasDlg = (Array.isArray(s.dialogue) && s.dialogue.length) || (Array.isArray(s.voiceLines) && s.voiceLines.length) || !!s.script;
        return '<div class="mc2g4-bar" style="left:' + left.toFixed(1) + '%;width:' + Math.max(2, wPct).toFixed(1) + '%;background:' + (hasDlg ? '#38bdf8' : '#1e293b') + '" title="দৃশ্য: ' + esc(s.headline || '') + '"></div>';
      }).join('');
      var tracks = '<div class="mc2g4-track-label">💬 সংলাপ ট্র্যাক (নীল = সংলাপ/ভয়েস আছে)</div>'
        + '<div class="mc2g4-track">' + dlgBars + '<div class="mc2g4-playhead" id="mc2g4DlgPlayhead" style="left:0%"></div></div>'
        + '<div class="mc2g4-track-label">🎵 মিউজিক ট্র্যাক — ' + esc(MC2.project.bgmTrack || 'কোনো BGM নেই') + '</div>'
        + '<div class="mc2g4-track"><div class="mc2g4-bar" style="left:0%;width:100%;background:#eab308;opacity:0.55"></div><div class="mc2g4-playhead" id="mc2g4MusPlayhead" style="left:0%"></div></div>';
      html += moveRow + tracks;
    } catch (e) {}
    return html;
  });

  wrap('updateTimelineProgress', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var total = totalDuration();
      if (total > 0) {
        var pct = Math.min(100, Math.max(0, ((MC2.playbackTime || 0) / total) * 100)) + '%';
        var d = $('mc2g4DlgPlayhead'); if (d) d.style.left = pct;
        var m = $('mc2g4MusPlayhead'); if (m) m.style.left = pct;
      }
    } catch (e) {}
    return r;
  });

  /* ── Settings modal: Fish Audio BYOK key ──────────────────────────────── */
  wrap('showSettingsModal', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var modal = $('mmSettingsModal');
      if (modal && !modal.querySelector('#mc2g4FishBox')) {
        var card = modal.firstElementChild || modal;
        var box = document.createElement('div');
        box.id = 'mc2g4FishBox';
        box.style.cssText = 'margin-top:16px;border-top:1px solid #1e293b;padding-top:12px';
        var savedKey = '';
        try { savedKey = window.localStorage.getItem('mm_fish_key') || ''; } catch (e) {}
        box.innerHTML = '<div style="font-weight:700;font-size:13px;color:#f8fafc">🐟 Fish Audio (BYOK — ঐচ্ছিক)</div>'
          + '<div style="font-size:11px;color:#94a3b8;line-height:1.5;margin:4px 0">নিজের Fish Audio API কী দিন — ভয়েস ট্যাবে Fish Audio দিয়ে বলানো যাবে। কী শুধু এই ব্রাউজারে থাকে, কোথাও পাঠানো হয় না।</div>'
          + '<div style="display:flex;gap:8px"><input type="password" id="mc2g4FishKey" class="mm-input" placeholder="Fish Audio API Key" value="' + esc(savedKey) + '" style="flex:1" />'
          + '<button type="button" id="mc2g4FishSave" class="mm-opt-btn" style="padding:6px 14px">সংরক্ষণ</button></div>'
          + '<div style="font-size:11px;color:#94a3b8;margin-top:6px">Voice ID: <input type="text" id="mc2g4FishVoiceId" class="mm-input" placeholder="Fish Audio Voice ID" value="' + esc((function () { try { return window.localStorage.getItem('mm_fish_voice_id') || ''; } catch (e) { return ''; } })()) + '" style="margin-top:4px" /></div>';
        card.appendChild(box);
        var saveBtn = box.querySelector('#mc2g4FishSave');
        if (saveBtn) saveBtn.onclick = function () {
          try {
            window.localStorage.setItem('mm_fish_key', box.querySelector('#mc2g4FishKey').value.trim());
            window.localStorage.setItem('mm_fish_voice_id', box.querySelector('#mc2g4FishVoiceId').value.trim());
          } catch (e) {}
          toast('Fish Audio সংরক্ষিত!', 'Fish Audio কী ও Voice ID এই ব্রাউজারে সংরক্ষিত হয়েছে।');
        };
      }
    } catch (e) {}
    return r;
  });

  /* ── generateClaudePrompt wrapper: edit mode ──────────────────────────── */
  function buildEditPrompt(req, scope) {
    var scenes = MC2.project.scenes || [];
    var summary = scenes.map(function (s, i) {
      return 'দৃশ্য ' + (i + 1) + ': শিরোনাম=' + (s.headline || '') + ' | ন্যারেশন=' + (s.script || '') + ' | লেআউট=' + (s.layoutType || 'title');
    }).join('\n');
    var scopeTxt = scope === 'scene' ? 'শুধু বর্তমান দৃশ্য (দৃশ্য ' + (MC2.activeSceneIndex + 1) + ')' : 'পুরো ভিডিও';
    return 'তুমি একজন মোশন ভিডিও এডিটর। নিচের ভিডিও প্রজেক্টের সারাংশ দেখে ব্যবহারকারীর অনুরোধ অনুযায়ী বদলে দাও।\n\nপরিসর: ' + scopeTxt
      + '\n\nবর্তমান প্রজেক্ট:\nশিরোনাম: ' + (MC2.project.title || '') + '\n' + summary
      + '\n\nব্যবহারকারীর অনুরোধ: ' + req
      + '\n\nউত্তরে শুধু JSON দাও — বদলে যাওয়া দৃশ্য/প্রজেক্ট, আগের মতো একই ফরম্যাটে (headline, subhead, script, layoutType, duration)। কোনো ব্যাখ্যা নয়।';
  }
  G.buildEditPrompt = buildEditPrompt;
  wrap('generateClaudePrompt', function (orig, args) {
    if (args[5]) return buildEditPrompt(String(args[5]), String(args[6] || 'video'));
    return orig.apply(this, args);
  });

  /* Scoped apply of Claude's edit reply (reuses parseAndBuild for whole). */
  function applyClaudeReply(text, scope) {
    var clean = String(text || '').replace(/```(?:json)?([\s\S]*?)```/gi, '$1').trim();
    if (scope === 'scene1') {
      try {
        var parsed = JSON.parse(clean);
        var arr = parsed.scenes || (Array.isArray(parsed) ? parsed : null);
        var first = arr && arr[0];
        if (!first) { toast('দৃশ্য পাওয়া যায়নি', 'উত্তরে scenes অ্যারে নেই — পুরো ভিডিও হিসেবে প্রয়োগ করুন।'); return; }
        var sc = MC2.project.scenes[0];
        if (!sc) { toast('দৃশ্য নেই', 'প্রজেক্টে কোনো দৃশ্য নেই।'); return; }
        ['headline', 'subhead', 'script', 'voiceover', 'layoutType', 'duration', 'icon', 'badge', 'bgColor', 'accentColor', 'textColor', 'transition', 'listItems'].forEach(function (k) { if (first[k] !== undefined) sc[k] = first[k]; });
        if (typeof MC2.updateView === 'function') MC2.updateView(); else refreshCanvas();
        toast('দৃশ্য ১ আপডেট হয়েছে', 'Claude-এর এডিট শুধু দৃশ্য ১-এ প্রয়োগ করা হয়েছে।');
      } catch (e) { toast('পার্স করা যায়নি', 'JSON ঠিকমতো পেস্ট হয়েছে কি না দেখুন।'); }
      return;
    }
    MC2.parseAndBuild(text);
  }
  G.applyClaudeReply = applyClaudeReply;

  /* ======================================================================
   * ITEM 7 — voice: tone-aware speech, Fish Audio BYOK
   * ==================================================================== */
  function speakVoiceLine(line, tone, charName) {
    if (!('speechSynthesis' in window)) { toast('ভয়েস সাপোর্ট নেই', 'এই ব্রাউজারে speech synthesis নেই।'); return; }
    try { window.speechSynthesis.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(line);
    u.lang = 'bn-BD';
    var tv = TONE_VOICE[tone] || TONE_VOICE.normal;
    u.rate = tv.rate; u.pitch = tv.pitch;
    try {
      var vs = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      var bn = null;
      for (var i = 0; i < vs.length; i++) { if (String(vs[i].lang || '').toLowerCase().indexOf('bn') === 0) { bn = vs[i]; break; } }
      if (bn) u.voice = bn;
    } catch (e) {}
    G._speakingChar = charName || null;
    duckBgm(true);
    u.onend = function () { G._speakingChar = null; duckBgm(false); refreshCanvas(); };
    u.onerror = function () { G._speakingChar = null; duckBgm(false); };
    window.speechSynthesis.speak(u);
    refreshCanvas();
  }
  G.speakVoiceLine = speakVoiceLine;

  function collectAllVoiceText() {
    var parts = [];
    (MC2.project.scenes || []).forEach(function (s, i) {
      var vl = Array.isArray(s.voiceLines) ? s.voiceLines : [];
      if (vl.length) vl.forEach(function (v) { parts.push((v.character || 'কথক') + ': ' + (v.line || '')); });
      else if (s.script) parts.push('দৃশ্য ' + (i + 1) + ' কথক: ' + s.script);
    });
    return parts.join('\n');
  }
  G.collectAllVoiceText = collectAllVoiceText;

  function fishSpeak(text) {
    var key = '';
    try { key = window.localStorage.getItem('mm_fish_key') || ''; } catch (e) {}
    if (!key) { toast('Fish Audio কী নেই', 'Settings-এ Fish Audio কী দিন, অথবা স্ক্রিপ্ট কপি করুন।'); return; }
    var voiceId = '';
    try { voiceId = window.localStorage.getItem('mm_fish_voice_id') || ''; } catch (e) {}
    if (!voiceId) { toast('Voice ID দিন', 'Fish Audio Voice ID লিখে আবার চেষ্টা করুন।'); return; }
    duckBgm(true);
    fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, reference_id: voiceId, format: 'mp3' })
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.blob();
    }).then(function (blob) {
      var audio = new Audio(URL.createObjectURL(blob));
      audio.onended = function () { duckBgm(false); };
      audio.onerror = function () { duckBgm(false); };
      audio.play();
    }).catch(function () {
      duckBgm(false);
      toast('Fish Audio ব্যর্থ', 'কী / Voice ID যাচাই করুন — অথবা স্ক্রিপ্ট কপি করে ব্যবহার করুন।');
    });
  }
  G.fishSpeak = fishSpeak;

  /* ======================================================================
   * ITEM 4 — export: SRT builder, GIF89a encoder, video recorder
   * ==================================================================== */
  function srtTime(sec) {
    function p(n, l) { n = String(n); while (n.length < l) n = '0' + n; return n; }
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = Math.floor(sec % 60), ms = Math.floor((sec % 1) * 1000);
    return p(h, 2) + ':' + p(m, 2) + ':' + p(s, 2) + ',' + p(ms, 3);
  }
  function buildSrt() {
    var out = [], t = 0;
    (MC2.project.scenes || []).forEach(function (sc, i) {
      var d = sc.duration || 3.4;
      var text = '';
      if (Array.isArray(sc.subtitles) && sc.subtitles.length) text = sc.subtitles.join(' ');
      else if (Array.isArray(sc.subtitleWords) && sc.subtitleWords.length) text = sc.subtitleWords.map(function (w) { return typeof w === 'string' ? w : (w.text || ''); }).join(' ');
      else text = sc.script || sc.voiceover || sc.headline || '';
      text = String(text).replace(/\[|\]/g, '').trim() || '(কোনো লেখা নেই)';
      out.push((i + 1) + '\n' + srtTime(t) + ' --> ' + srtTime(t + d) + '\n' + text + '\n');
      t += d;
    });
    return out.join('\n');
  }
  G.buildSrt = buildSrt;

  /* --- Compact GIF89a encoder (own implementation, verified by round-trip
   * test in Node before shipping): uniform 3-3-2 palette (256 colours),
   * standard GIF LZW with clear-code resets. --- */
  function lzwEncode(indices, minCodeSize) {
    var clear = 1 << minCodeSize, eoi = clear + 1;
    var out = [], bitBuf = 0, bitCnt = 0;
    function write(code, size) {
      bitBuf |= (code << bitCnt); bitCnt += size;
      while (bitCnt >= 8) { out.push(bitBuf & 255); bitBuf >>= 8; bitCnt -= 8; }
    }
    var dict = {}, codeSize = minCodeSize + 1, next = eoi + 1;
    function reset() { dict = {}; codeSize = minCodeSize + 1; next = eoi + 1; }
    if (!indices.length) return out;
    write(clear, codeSize);
    var prefix = indices[0];
    for (var i = 1; i < indices.length; i++) {
      var k = indices[i], key = prefix + ',' + k;
      if (dict.hasOwnProperty(key)) { prefix = dict[key]; }
      else {
        write(prefix, codeSize);
        dict[key] = next++;
        // Grow the code size only AFTER assigning code (1<<codeSize):
        // the decoder's dictionary lags the encoder's by exactly one
        // entry, so growing when next === 2^codeSize would make the
        // encoder switch one code too early and desync the stream.
        if (next - 1 === (1 << codeSize) && codeSize < 12) codeSize++;
        if (next > 4095) { write(clear, codeSize); reset(); }
        prefix = k;
      }
    }
    write(prefix, codeSize);
    write(eoi, codeSize);
    if (bitCnt > 0) out.push(bitBuf & 255);
    return out;
  }
  function encodeGif(frames, w, h, delayCs) {
    // 256-colour uniform palette: 3 bits R, 3 bits G, 2 bits B.
    var palette = [];
    for (var i = 0; i < 256; i++) {
      palette.push(((i >> 5) & 7) * 36, ((i >> 2) & 7) * 36, (i & 3) * 85);
    }
    function idxOf(r, g, b) {
      return (((r * 7 / 255) | 0) << 5) | (((g * 7 / 255) | 0) << 2) | ((b * 3 / 255) | 0);
    }
    var bytes = [];
    function pushStr(s) { for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); }
    function push16(v) { bytes.push(v & 255, (v >> 8) & 255); }
    pushStr('GIF89a');
    push16(w); push16(h);
    bytes.push(0xF7, 0, 0); // GCT present, 8-bit colour, 256-entry table
    for (var p = 0; p < 256; p++) bytes.push(palette[p * 3], palette[p * 3 + 1], palette[p * 3 + 2]);
    // NETSCAPE2.0 looping extension (loop forever)
    bytes.push(0x21, 0xFF, 11);
    pushStr('NETSCAPE2.0');
    bytes.push(3, 1, 0, 0, 0);
    frames.forEach(function (fr) {
      var data = fr.data;
      // Graphic Control Extension: delay + disposal 1 (keep)
      bytes.push(0x21, 0xF9, 4, 0x04, delayCs & 255, (delayCs >> 8) & 255, 0, 0);
      // Image Descriptor
      bytes.push(0x2C); push16(0); push16(0); push16(w); push16(h); bytes.push(0);
      var indices = new Array(w * h);
      for (var px = 0; px < w * h; px++) {
        indices[px] = idxOf(data[px * 4], data[px * 4 + 1], data[px * 4 + 2]);
      }
      var comp = lzwEncode(indices, 8);
      bytes.push(8);
      for (var off = 0; off < comp.length; off += 255) {
        var chunk = comp.slice(off, off + 255);
        bytes.push(chunk.length);
        for (var c = 0; c < chunk.length; c++) bytes.push(chunk[c]);
      }
      bytes.push(0); // block terminator
    });
    bytes.push(0x3B); // trailer
    return bytes;
  }
  G.encodeGif = encodeGif;
  G.lzwEncode = lzwEncode;

  function exportGif() {
    if (G._gifBusy) { toast('GIF চলছে', 'আগের GIF এক্সপোর্ট শেষ হওয়া পর্যন্ত অপেক্ষা করুন।'); return; }
    var canvas = $('mmLiveCanvas');
    if (!canvas) { toast('GIF করা যায়নি', 'ক্যানভাস পাওয়া যায়নি।'); return; }
    var total = totalDuration();
    if (!total || !MC2.project.scenes.length) { toast('GIF করা যায়নি', 'প্রজেক্টে কোনো দৃশ্য নেই।'); return; }
    G._gifBusy = true;
    toast('GIF তৈরি হচ্ছে…', 'ছোট সাইজে (৩২০px) ফ্রেম সংগ্রহ করা হচ্ছে — ট্যাবটি খোলা রাখুন।');
    var gw = 320, gh = Math.max(2, Math.round(320 * canvas.height / canvas.width));
    var off = document.createElement('canvas');
    off.width = gw; off.height = gh;
    var octx = off.getContext('2d');
    var step = 0.5, maxFrames = 40, frames = [];
    var savedIdx = MC2.activeSceneIndex, savedTime = MC2.playbackTime;
    var wasPlaying = MC2.isPlaying;
    if (wasPlaying) MC2.togglePlay();
    var tAcc = 0, fi = 0;
    function grabOne() {
      if (fi >= maxFrames || tAcc >= total) {
        MC2.activeSceneIndex = savedIdx; MC2.playbackTime = savedTime;
        MC2.renderCanvas();
        var bytes = encodeGif(frames, gw, gh, Math.round(step * 100));
        downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'image/gif' }), 'motion-creator-2.gif');
        toast('GIF এক্সপোর্ট সম্পন্ন!', frames.length + ' ফ্রেম, ' + gw + '×' + gh + ' — ছোট সাইজ, ২৫৬ রং।');
        G._gifBusy = false;
        return;
      }
      var acc = 0, si = 0;
      for (var s = 0; s < MC2.project.scenes.length; s++) {
        var d = MC2.project.scenes[s].duration || 3.4;
        if (tAcc < acc + d) { si = s; break; }
        acc += d;
      }
      MC2.activeSceneIndex = si;
      MC2.playbackTime = tAcc - acc;
      MC2.renderCanvas();
      setTimeout(function () {
        try {
          octx.drawImage(canvas, 0, 0, gw, gh);
          frames.push({ data: octx.getImageData(0, 0, gw, gh).data });
        } catch (e) {}
        tAcc += step; fi++;
        grabOne();
      }, 70);
    }
    grabOne();
  }
  G.exportGif = exportGif;

  /* Cut sound for exports: own synth, routed to speakers AND the export
   * audio destination (the engine's playSfx only goes to speakers, so the
   * export would otherwise miss the cut sounds). */
  function playCutSound(dest) {
    try {
      var ctx = MC2.getAudioContext();
      if (!ctx) return;
      var now = ctx.currentTime;
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.08);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.08);
      osc.connect(gain); gain.connect(ctx.destination);
      if (dest) { try { gain.connect(dest); } catch (e) {} }
      osc.start(now); osc.stop(now + 0.1);
      var osc2 = ctx.createOscillator(), gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(100, now);
      osc2.frequency.exponentialRampToValueAtTime(800, now + 0.15);
      osc2.frequency.exponentialRampToValueAtTime(200, now + 0.3);
      gain2.gain.setValueAtTime(0.12, now);
      gain2.gain.linearRampToValueAtTime(0, now + 0.3);
      osc2.connect(gain2); gain2.connect(ctx.destination);
      if (dest) { try { gain2.connect(dest); } catch (e) {} }
      osc2.start(now); osc2.stop(now + 0.3);
    } catch (e) {}
  }

  /* Generic video recorder (own implementation — gaps1's exportVideo is
   * not exposed, so "all sizes" and transparent video use this one).
   * fps comes from project.fps (24/30/60). */
  function recordVideo(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var canvas = $('mmLiveCanvas');
      if (!canvas || typeof canvas.captureStream !== 'function') {
        toast('এক্সপোর্ট করা যায়নি', 'এই ব্রাউজারে canvas capture সাপোর্ট নেই (Chrome ব্যবহার করুন)।');
        resolve(false); return;
      }
      var total = totalDuration();
      if (!total || !MC2.project.scenes.length) {
        toast('এক্সপোর্ট করা যায়নি', 'প্রজেক্টে কোনো দৃশ্য নেই।');
        resolve(false); return;
      }
      var fps = opts.fps || MC2.project.fps || 30;
      var saved = { ratio: MC2.project.aspectRatio, idx: MC2.activeSceneIndex, time: MC2.playbackTime, playing: MC2.isPlaying };
      if (opts.ratio && opts.ratio !== saved.ratio) {
        MC2.project.aspectRatio = opts.ratio;
        try { if (typeof MC2.setupCanvas === 'function') MC2.setupCanvas(); } catch (e) {}
      }
      var thumbDataUrl = null;
      if (opts.thumbPng) { try { thumbDataUrl = canvas.toDataURL('image/png'); } catch (e) {} }
      var dest = null;
      try { var actx = MC2.getAudioContext(); if (actx) dest = actx.createMediaStreamDestination(); } catch (e) {}
      MC2.playbackTime = 0; MC2.activeSceneIndex = 0;
      if (MC2.isPlaying) MC2.togglePlay();
      MC2.togglePlay();
      try { MC2.playSynthesizedBgm(MC2.project.bgmTrack, total); } catch (e) {}
      if (dest && MC2.bgmGain) { try { MC2.bgmGain.connect(dest); } catch (e) {} }
      var stream;
      try { stream = canvas.captureStream(fps); } catch (e) {
        toast('এক্সপোর্ট ব্যর্থ', 'canvas capture শুরু করা যায়নি।');
        resolve(false); return;
      }
      if (dest) dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
      var mime = opts.mime || '';
      if (mime && typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && !MediaRecorder.isTypeSupported(mime)) mime = '';
      var rec;
      try { rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8000000 }); }
      catch (e) { toast('এক্সপোর্ট ব্যর্থ', 'এই ব্রাউজারে রেকর্ডার চালু হয়নি।'); resolve(false); return; }
      var chunks = [];
      rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
      var lastIdx = 0, cutTimer = null;
      if (opts.sfxAtCuts) {
        cutTimer = setInterval(function () {
          if (MC2.activeSceneIndex !== lastIdx) { lastIdx = MC2.activeSceneIndex; playCutSound(dest); }
        }, 200);
      }
      rec.onstop = function () {
        if (cutTimer) clearInterval(cutTimer);
        MC2.playbackTime = saved.time; MC2.activeSceneIndex = saved.idx;
        if (MC2.isPlaying) MC2.togglePlay();
        if (opts.ratio && opts.ratio !== saved.ratio) {
          MC2.project.aspectRatio = saved.ratio;
          try { if (typeof MC2.setupCanvas === 'function') MC2.setupCanvas(); } catch (e) {}
        }
        try { if (MC2.bgmOsc) MC2.bgmOsc.stop(); } catch (e) {}
        if (dest && MC2.bgmGain) { try { MC2.bgmGain.disconnect(dest); } catch (e) {} }
        MC2.renderCanvas();
        var blob = new Blob(chunks, { type: (mime || 'video/webm').split(';')[0] });
        downloadBlob(blob, opts.filename || 'motion-creator-2.webm');
        if (opts.srtToo) downloadText('motion-creator-2.srt', buildSrt(), 'text/plain;charset=utf-8');
        if (opts.thumbPng && thumbDataUrl) downloadDataUrl('motion-creator-2-thumbnail.png', thumbDataUrl);
        toast('এক্সপোর্ট সম্পন্ন!', opts.filename || 'motion-creator-2.webm');
        resolve(true);
      };
      rec.start(250);
      setTimeout(function () { try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {} }, total * 1000 + 400);
    });
  }
  G.recordVideo = recordVideo;

  function exportAllSizes() {
    if (G._recBusy) { toast('এক্সপোর্ট চলছে', 'আগের এক্সপোর্ট শেষ হওয়া পর্যন্ত অপেক্ষা করুন।'); return; }
    G._recBusy = true;
    toast('সব সাইজ এক্সপোর্ট হচ্ছে…', '১৬:৯, ৯:১৬, ১:১, ৪:৫ — একটার পর একটা রেকর্ড হবে, সময় লাগবে। ট্যাবটি খোলা রাখুন।');
    var ratios = ['16:9', '9:16', '1:1', '4:5'];
    var chain = Promise.resolve();
    ratios.forEach(function (r) {
      chain = chain.then(function () {
        return recordVideo({
          ratio: r, fps: MC2.project.fps || 30,
          filename: 'motion-creator-2-' + r.replace(':', 'x') + '.webm',
          sfxAtCuts: G.exportOpts.sfxAtCuts, srtToo: false, thumbPng: false
        });
      });
    });
    chain.then(function () {
      if (G.exportOpts.srtToo) downloadText('motion-creator-2.srt', buildSrt(), 'text/plain;charset=utf-8');
      G._recBusy = false;
      toast('সব সাইজ সম্পন্ন!', '৪টি ভিডিও ডাউনলোড হয়েছে।');
    });
  }
  G.exportAllSizes = exportAllSizes;

  /* ── showExportModal wrapper: second section (runs after gaps1's) ────── */
  wrap('showExportModal', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var modal = $('mmExportModal');
      if (!modal || modal.querySelector('#mc2g4ExpBox')) return r;
      var card = modal.querySelector('div[style*="max-width"]') || modal.firstElementChild;
      if (!card) return r;
      var box = document.createElement('div');
      box.id = 'mc2g4ExpBox';
      box.style.cssText = 'margin-top:16px;border-top:1px solid #1e293b;padding-top:14px';
      var fps = MC2.project.fps || 30;
      box.innerHTML = '<div style="font-weight:800;font-size:13px;color:#eab308;margin-bottom:8px">🎞️ আরও এক্সপোর্ট (Phase 4)</div>'
        + '<div style="font-size:12px;color:#94a3b8;margin-bottom:4px">FPS (ফ্রেম/সেকেন্ড):</div>'
        + '<div class="mc2g4-row" style="margin-top:0">'
        + [24, 30, 60].map(function (f) { return '<button type="button" class="mc2g4-mini' + (fps === f ? ' on' : '') + '" data-g4-exp-fps="' + f + '">' + f + '</button>'; }).join('')
        + '<span style="font-size:11px;color:#94a3b8">FPS রেকর্ডিং (captureStream) ও GIF-এ ব্যবহৃত হয়।</span></div>'
        + '<div class="mc2g4-row">'
        + '<button type="button" class="mm-opt-btn" data-g4-exp="gif" style="padding:8px 12px">🎞️ GIF ডাউনলোড</button>'
        + '<button type="button" class="mm-opt-btn" data-g4-exp="transparent" style="padding:8px 12px">🫧 স্বচ্ছ ভিডিও (WebM VP9, পরীক্ষামূলক)</button>'
        + '<button type="button" class="mm-opt-btn" data-g4-exp="srt" style="padding:8px 12px">📝 SRT সাবটাইটেল</button>'
        + '<button type="button" class="mm-opt-btn" data-g4-exp="thumb" style="padding:8px 12px">🖼️ থাম্বনেইল JPG</button>'
        + '</div>'
        + '<div class="mc2g4-note">স্বচ্ছ ভিডিও পরীক্ষামূলক: বেশিরভাগ স্টাইলের পেছন অস্বচ্ছ (opaque) রং আঁকে, তাই আসল স্বচ্ছতা শুধু স্বচ্ছ ব্যাকগ্রাউন্ডের স্টাইলে দেখা যাবে।</div>'
        + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g4-exp="all-sizes" style="padding:8px 12px;border-color:#eab308">📐 সব সাইজ একসাথে (১৬:৯ + ৯:১৬ + ১:১ + ৪:৫)</button></div>'
        + '<div style="margin-top:10px;font-size:12px;color:#cbd5e1">'
        + '<label style="display:block;margin-top:4px"><input type="checkbox" id="mc2g4ExpSfx"' + (G.exportOpts.sfxAtCuts ? ' checked' : '') + ' /> দৃশ্য বদলে pop ও whoosh শব্দ (এক্সপোর্ট অডিওতেও থাকবে)</label>'
        + '<label style="display:block;margin-top:4px"><input type="checkbox" id="mc2g4ExpSrt"' + (G.exportOpts.srtToo ? ' checked' : '') + ' /> ভিডিওর সাথে SRT ফাইলও ডাউনলোড করুন</label>'
        + '<label style="display:block;margin-top:4px"><input type="checkbox" id="mc2g4ExpThumb"' + (G.exportOpts.thumbPng ? ' checked' : '') + ' /> বর্তমান ফ্রেমের থাম্বনেইল PNG</label>'
        + '</div>';
      card.appendChild(box);
      box.querySelectorAll('[data-g4-exp-fps]').forEach(function (b) {
        b.onclick = function () {
          MC2.project.fps = parseInt(b.getAttribute('data-g4-exp-fps'), 10);
          box.querySelectorAll('[data-g4-exp-fps]').forEach(function (x) { x.classList.toggle('on', x === b); });
          var fpsSel = $('mc2g4Fps'); if (fpsSel) fpsSel.value = String(MC2.project.fps);
          toast('FPS: ' + MC2.project.fps, 'এক্সপোর্ট ও GIF-এ এই FPS ব্যবহৃত হবে।');
        };
      });
      box.querySelectorAll('[data-g4-exp]').forEach(function (b) {
        b.onclick = function () {
          var kind = b.getAttribute('data-g4-exp');
          if (kind === 'gif') { document.body.removeChild(modal); exportGif(); }
          else if (kind === 'transparent') {
            document.body.removeChild(modal);
            toast('স্বচ্ছ ভিডিও রেকর্ড হচ্ছে…', 'WebM VP9 (alpha, best-effort) — পরীক্ষামূলক।');
            recordVideo({ mime: 'video/webm;codecs=vp9', filename: 'motion-creator-2-transparent.webm', fps: MC2.project.fps || 30, sfxAtCuts: G.exportOpts.sfxAtCuts, srtToo: G.exportOpts.srtToo, thumbPng: G.exportOpts.thumbPng });
          }
          else if (kind === 'srt') { downloadText('motion-creator-2.srt', buildSrt(), 'text/plain;charset=utf-8'); toast('SRT ডাউনলোড হয়েছে', 'motion-creator-2.srt'); }
          else if (kind === 'thumb') {
            var canvas = $('mmLiveCanvas');
            if (canvas) { downloadDataUrl('motion-creator-2-thumbnail.jpg', canvas.toDataURL('image/jpeg', 0.9)); toast('থাম্বনেইল JPG ডাউনলোড হয়েছে', 'বর্তমান ফ্রেম থেকে।'); }
          }
          else if (kind === 'all-sizes') { document.body.removeChild(modal); exportAllSizes(); }
        };
      });
      var sfxCb = box.querySelector('#mc2g4ExpSfx');
      if (sfxCb) sfxCb.onchange = function () { G.exportOpts.sfxAtCuts = sfxCb.checked; };
      var srtCb = box.querySelector('#mc2g4ExpSrt');
      if (srtCb) srtCb.onchange = function () { G.exportOpts.srtToo = srtCb.checked; };
      var thCb = box.querySelector('#mc2g4ExpThumb');
      if (thCb) thCb.onchange = function () { G.exportOpts.thumbPng = thCb.checked; };
    } catch (e) {}
    return r;
  });

  /* ======================================================================
   * ITEM 2 — Product Ad Maker (6 steps, no Claude needed)
   * ==================================================================== */
  var AD_TYPES = [
    { id: 'showcase', name: 'পণ্য প্রদর্শনী (Product Showcase)', desc: 'ছবি + দাম + সুবিধা' },
    { id: 'before_after', name: 'আগে / পরে (Before / After)', desc: 'দুটি ছবির তুলনা' },
    { id: 'reasons', name: '৩টি কারণ (3 Reasons)', desc: 'কেন কিনবেন — ৩টি কারণ' },
    { id: 'countdown', name: 'অফার কাউন্টডাউন (Offer Countdown)', desc: 'সীমিত সময়ের অফার' },
    { id: 'review', name: 'গ্রাহক রিভিউ (Customer Review)', desc: 'সন্তুষ্ট গ্রাহকের কথা' },
    { id: 'combo', name: 'কম্বো অফার (Combo Offer)', desc: 'একসাথে কিনলে ছাড়' }
  ];
  function openAdMaker() {
    ensureDefaults();
    var bk = MC2.project.brandKit || {};
    G.adDraft = {
      type: 'showcase', photos: [], name: '', price: '', oldPrice: '', offer: '', benefits: '',
      pageName: bk.pageName || '', phone: bk.phone || '', whatsapp: bk.whatsapp || '',
      website: bk.website || '', slogan: bk.slogan || '',
      ratio: MC2.project.aspectRatio || '9:16', style: MC2.selectedTemplate || 'keynote'
    };
    G._adStep = 0;
    var old = $('mc2g4AdModal'); if (old) old.remove();
    var ov = document.createElement('div');
    ov.className = 'mc2g4-modal'; ov.id = 'mc2g4AdModal';
    ov.innerHTML = '<div class="mc2g4-modal-card"><div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:800;font-size:15px;color:#eab308">🛍️ প্রোডাক্ট অ্যাড মেকার</div><button type="button" id="mc2g4AdClose" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button></div><div id="mc2g4AdBody" style="margin-top:12px"></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#mc2g4AdClose').onclick = function () { ov.remove(); };
    renderAdStep();
  }
  function renderAdStep() {
    var body = $('mc2g4AdBody');
    if (!body) return;
    var d = G.adDraft, step = G._adStep;
    var nav = '<div class="mc2g4-row" style="margin-top:16px">'
      + (step > 0 ? '<button type="button" class="mm-opt-btn" data-ad-nav="prev" style="padding:8px 14px">‹ পেছনে</button>' : '')
      + (step < 5 ? '<button type="button" class="mm-gold-btn" data-ad-nav="next" style="padding:8px 16px">পরের ধাপ ›</button>' : '')
      + (step === 5 ? '<button type="button" class="mm-gold-btn" data-ad-nav="make" style="padding:8px 16px">🎬 অ্যাড বানান</button>' : '')
      + '</div>';
    var html = '<div style="font-size:11px;color:#94a3b8;margin-bottom:8px">ধাপ ' + (step + 1) + ' / ৬</div>';
    if (step === 0) {
      html += '<div class="mc2g4-title">১. অ্যাডের ধরন বাছুন</div><div class="mc2g4-adstep">';
      AD_TYPES.forEach(function (t) {
        html += '<button type="button" class="mm-opt-btn' + (d.type === t.id ? ' active' : '') + '" data-ad-type="' + t.id + '" style="width:100%;text-align:left;padding:10px;margin-top:6px"><span><b>' + esc(t.name) + '</b><br><span style="font-size:11px;color:#94a3b8">' + esc(t.desc) + '</span></span></button>';
      });
      html += '</div>';
    } else if (step === 1) {
      html += '<div class="mc2g4-title">২. পণ্যের ছবি দিন</div><div class="mc2g4-note">প্রতিটি ছবি = একটি দৃশ্য। আগে/পরে অ্যাডের জন্য ২টি ছবি দিন (প্রথমটি "আগে", দ্বিতীয়টি "পরে")।</div>'
        + '<input type="file" id="mc2g4AdPhotos" accept="image/*" multiple class="mc2g4-input" />'
        + '<div class="mc2g4-note">ছবি যোগ হয়েছে: <b style="color:#f8fafc">' + d.photos.length + 'টি</b></div>';
    } else if (step === 2) {
      html += '<div class="mc2g4-title">৩. পণ্যের তথ্য</div>'
        + '<div class="mc2g4-label">পণ্যের নাম</div><input class="mc2g4-input" data-ad-field="name" value="' + esc(d.name) + '" placeholder="যেমন: নোভা চা" />'
        + '<div class="mc2g4-label">দাম (৳)</div><input class="mc2g4-input" data-ad-field="price" value="' + esc(d.price) + '" placeholder="যেমন: ১২০" />'
        + '<div class="mc2g4-label">আগের দাম (ঐচ্ছিক)</div><input class="mc2g4-input" data-ad-field="oldPrice" value="' + esc(d.oldPrice) + '" placeholder="যেমন: ১৫০" />'
        + '<div class="mc2g4-label">অফার (ঐচ্ছিক)</div><input class="mc2g4-input" data-ad-field="offer" value="' + esc(d.offer) + '" placeholder="যেমন: ঈদ অফার — ২০% ছাড়" />'
        + '<div class="mc2g4-label">সুবিধা — প্রতি লাইনে একটি</div><textarea class="mc2g4-input" data-ad-field="benefits" style="min-height:70px" placeholder="তাজা পাতা&#10;গভীর স্বাদ&#10;সারা দেশে ডেলিভারি">' + esc(d.benefits) + '</textarea>';
    } else if (step === 3) {
      html += '<div class="mc2g4-title">৪. ব্র্যান্ড কিট</div><div class="mc2g4-note">এই তথ্য ব্র্যান্ড কিটেও সংরক্ষিত হবে।</div>'
        + '<div class="mc2g4-label">পেজ/ব্র্যান্ডের নাম</div><input class="mc2g4-input" data-ad-field="pageName" value="' + esc(d.pageName) + '" />'
        + '<div class="mc2g4-label">ফোন</div><input class="mc2g4-input" data-ad-field="phone" value="' + esc(d.phone) + '" />'
        + '<div class="mc2g4-label">WhatsApp</div><input class="mc2g4-input" data-ad-field="whatsapp" value="' + esc(d.whatsapp) + '" />'
        + '<div class="mc2g4-label">ওয়েবসাইট</div><input class="mc2g4-input" data-ad-field="website" value="' + esc(d.website) + '" />'
        + '<div class="mc2g4-label">স্লোগান</div><input class="mc2g4-input" data-ad-field="slogan" value="' + esc(d.slogan) + '" />';
    } else if (step === 4) {
      html += '<div class="mc2g4-title">৫. ভিডিওর মাপ (Aspect ratio)</div><div class="mc2g4-row">'
        + ['16:9', '9:16', '1:1', '4:5'].map(function (r) {
            return '<button type="button" class="mm-opt-btn' + (d.ratio === r ? ' active' : '') + '" data-ad-ratio="' + r + '" style="padding:8px 14px">' + r + '</button>';
          }).join('') + '</div>';
    } else {
      var styles = MC2.templates.filter(function (t) { return t.category === 'promo' || t.category === 'bdads' || t.category === 'cartoon'; }).slice(0, 10);
      html += '<div class="mc2g4-title">৬. স্টাইল বাছুন — তারপর "অ্যাড বানান"</div><div class="mc2g4-row">'
        + styles.map(function (t) {
            return '<button type="button" class="mm-opt-btn' + (d.style === t.id ? ' active' : '') + '" data-ad-style="' + t.id + '" style="padding:6px 10px">' + esc(t.name) + '</button>';
          }).join('') + '</div>'
        + '<div class="mc2g4-note">পণ্য: <b style="color:#f8fafc">' + esc(d.name || '(নাম দেওয়া হয়নি)') + '</b> • ছবি: ' + d.photos.length + 'টি • মাপ: ' + d.ratio + '</div>';
    }
    body.innerHTML = html + nav;
    body.querySelectorAll('[data-ad-type]').forEach(function (b) {
      b.onclick = function () { d.type = b.getAttribute('data-ad-type'); renderAdStep(); };
    });
    body.querySelectorAll('[data-ad-ratio]').forEach(function (b) {
      b.onclick = function () { d.ratio = b.getAttribute('data-ad-ratio'); renderAdStep(); };
    });
    body.querySelectorAll('[data-ad-style]').forEach(function (b) {
      b.onclick = function () { d.style = b.getAttribute('data-ad-style'); renderAdStep(); };
    });
    body.querySelectorAll('[data-ad-field]').forEach(function (inp) {
      inp.oninput = function () { d[inp.getAttribute('data-ad-field')] = inp.value; };
    });
    var photoInput = body.querySelector('#mc2g4AdPhotos');
    if (photoInput) photoInput.onchange = function () {
      Array.prototype.forEach.call(photoInput.files || [], function (f) {
        if (f.size > 3 * 1024 * 1024) { toast('ছবি বড়', f.name + ' — ৩ MB-র বেশি, বাদ দেওয়া হয়েছে।'); return; }
        var rd = new FileReader();
        rd.onload = function () { d.photos.push(rd.result); renderAdStep(); };
        rd.readAsDataURL(f);
      });
    };
    body.querySelectorAll('[data-ad-nav]').forEach(function (b) {
      b.onclick = function () {
        var navTo = b.getAttribute('data-ad-nav');
        if (navTo === 'prev') G._adStep = Math.max(0, G._adStep - 1);
        else if (navTo === 'next') G._adStep = Math.min(5, G._adStep + 1);
        else if (navTo === 'make') { makeAd(); return; }
        renderAdStep();
      };
    });
  }
  function buildAdScenes(d) {
    var scenes = [], id = 1;
    function mk(o) {
      o.id = id++; o.duration = o.duration || 3.4; o.style = d.style || 'keynote';
      o.icon = o.icon || '🛍️'; o.iconMotion = 'float'; o.entranceAnim = 'zoom_pop';
      o.transition = 'fade'; o.bgColor = o.bgColor || '#0f172a';
      o.accentColor = o.accentColor || '#eab308'; o.textColor = o.textColor || '#f8fafc';
      o.speaker = 'কথক';
      return o;
    }
    scenes.push(mk({ layoutType: 'title', headline: '[' + (d.name || 'আমাদের পণ্য') + ']', subhead: d.slogan || d.offer || 'সেরা মান, সেরা দাম', script: (d.name || 'আমাদের পণ্য') + ' — ' + (d.slogan || 'এখনই দেখুন'), badge: 'নতুন' }));
    d.photos.forEach(function (ph, i) {
      scenes.push(mk({
        layoutType: 'image',
        headline: d.name || '',
        subhead: d.type === 'before_after' ? (i === 0 ? 'আগে' : 'পরে') : (i === 0 && d.price ? 'মাত্র ৳' + d.price : ''),
        script: d.name || '',
        stockImage: ph, image: ph,
        badge: d.type === 'before_after' ? (i === 0 ? 'আগে' : 'পরে') : 'ছবি ' + (i + 1)
      }));
    });
    var benefits = String(d.benefits || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (d.type === 'reasons') {
      scenes.push(mk({ layoutType: 'list', headline: '[৩টি কারণ] কেন কিনবেন', subhead: d.name || '', script: 'কেন ' + (d.name || 'এই পণ্য') + ' কিনবেন — ৩টি কারণ', listItems: benefits.slice(0, 3), badge: 'কারণ' }));
    } else if (benefits.length) {
      scenes.push(mk({ layoutType: 'list', headline: '[যা যা পাবেন]', subhead: d.name || '', script: benefits.join(', '), listItems: benefits.slice(0, 5), badge: 'সুবিধা' }));
    }
    if (d.type === 'countdown' || d.offer) {
      scenes.push(mk({ layoutType: 'countdown', headline: '[' + (d.offer || 'সীমিত অফার') + ']', subhead: d.price ? 'মাত্র ৳' + d.price + (d.oldPrice ? ' (আগে ৳' + d.oldPrice + ')' : '') : '', script: d.offer || 'সীমিত সময়ের অফার', badge: 'অফার' }));
    } else if (d.price) {
      scenes.push(mk({ layoutType: 'offer', headline: '[৳' + d.price + ']', subhead: d.oldPrice ? 'আগে ৳' + d.oldPrice : 'বিশেষ দাম', script: 'মাত্র ' + d.price + ' টাকায় ' + (d.name || 'পণ্যটি') + ' পান', badge: 'অফার' }));
    }
    if (d.type === 'review') {
      scenes.push(mk({ layoutType: 'testimonial', headline: '[গ্রাহকরা যা বললেন]', subhead: 'সন্তুষ্ট গ্রাহকের অভিজ্ঞতা', script: 'গ্রাহকরা ' + (d.name || 'এই পণ্য') + ' ব্যবহার করে খুশি।', badge: 'রিভিউ' }));
    }
    scenes.push(mk({ layoutType: 'cta', headline: '[এখনই অর্ডার] করুন', subhead: (d.phone ? 'কল: ' + d.phone : '') + (d.whatsapp ? ' • WhatsApp: ' + d.whatsapp : ''), script: 'দেরি না করে আজই অর্ডার করুন', badge: 'অর্ডার', icon: '🛒' }));
    return scenes;
  }
  function makeAd() {
    var d = G.adDraft;
    if (!d) return;
    ensureDefaults();
    var scenes = buildAdScenes(d);
    MC2.project.scenes = scenes;
    MC2.project.title = d.name || 'প্রোডাক্ট অ্যাড';
    MC2.project.brand = d.pageName || MC2.project.brand || d.name || '';
    MC2.project.aspectRatio = d.ratio || '9:16';
    MC2.selectedRatio = d.ratio || '9:16';
    var bk = MC2.project.brandKit;
    bk.pageName = d.pageName || bk.pageName;
    bk.phone = d.phone || bk.phone;
    bk.whatsapp = d.whatsapp || bk.whatsapp;
    bk.website = d.website || bk.website;
    bk.slogan = d.slogan || bk.slogan;
    MC2.activeSceneIndex = 0;
    MC2.currentView = 'studio';
    var modal = $('mc2g4AdModal'); if (modal) modal.remove();
    if (typeof MC2.updateView === 'function') MC2.updateView();
    MC2.renderCanvas();
    toast('প্রোডাক্ট অ্যাড তৈরি!', scenes.length + 'টি দৃশ্য — স্টুডিওতে দেখুন।');
  }
  G.openAdMaker = openAdMaker;
  G.buildAdScenes = buildAdScenes;

  /* ======================================================================
   * ITEM 9 — 3 original sample projects
   * ==================================================================== */
  var SAMPLES = {
    promo: {
      title: 'নোভা চা — প্রোডাক্ট প্রোমো', brand: 'নোভা চা', ratio: '9:16', style: 'g4_deshi_deal',
      scenes: [
        { layoutType: 'title', headline: '[নোভা চা] এক কাপেই জেগে উঠুন', subhead: 'সেরা পাতা, সেরা স্বাদ', script: 'নোভা চা — এক কাপেই জেগে উঠুন।', icon: '🍵', badge: 'নতুন', duration: 3.4, bgColor: '#fef3c7', accentColor: '#991b1b', textColor: '#1e293b' },
        { layoutType: 'list', headline: '[যা যা পাবেন]', subhead: 'প্রতিটি প্যাকেটে', script: 'তাজা পাতা, গভীর স্বাদ, সাশ্রয়ী দাম।', icon: '🌿', badge: 'সুবিধা', duration: 3.6, bgColor: '#0f172a', accentColor: '#eab308', textColor: '#f8fafc', listItems: ['তাজা পাতা, সরাসরি বাগান থেকে', 'গভীর স্বাদ, কম দামে', 'সারা দেশে হোম ডেলিভারি'] },
        { layoutType: 'offer', headline: '[৳১২০]', subhead: 'আগে ৳১৫০', script: 'মাত্র একশো বিশ টাকায় নোভা চা পান।', icon: '💰', badge: 'অফার', duration: 3.2, bgColor: '#fef3c7', accentColor: '#d97706', textColor: '#1e293b' },
        { layoutType: 'cta', headline: '[আজই অর্ডার] করুন', subhead: 'সারা দেশে ফ্রি হোম ডেলিভারি', script: 'দেরি না করে আজই অর্ডার করুন।', icon: '🛒', badge: 'অর্ডার', duration: 3.4, bgColor: '#eab308', accentColor: '#000000', textColor: '#000000' }
      ]
    },
    story: {
      title: 'টুনটুনের হারানো ছাতা', brand: 'মজার ধামাকা', ratio: '9:16', style: 'g4_cartoon_bounce',
      scenes: [
        { layoutType: 'title', headline: '[টুনটুনের হারানো ছাতা]', subhead: 'একটি মজার ছোট গল্প', script: 'একদিন টুনটুনের ছাতা হারিয়ে গেল।', icon: '☂️', badge: 'গল্প', duration: 3.4, bgColor: '#fef9c3', accentColor: '#1e3a8a', textColor: '#1e293b', place: 'park', timeOfDay: 'day', characters: [{ name: 'টুনটুন', pose: 'wave', expression: 'happy', xPct: 50, skinTone: '#f2c89b', shirtColor: '#22c55e', facing: 'right' }] },
        { layoutType: 'dialogue', headline: '[ছাতা কই গেল?]', subhead: 'টুনটুন খুঁজতে বেরোল', script: 'টুনটুন বলল, আমার ছাতা কই গেল?', icon: '💬', badge: 'সংলাপ', duration: 4.0, bgColor: '#ecfeff', accentColor: '#f97316', textColor: '#164e63', place: 'park', timeOfDay: 'day', characters: [{ name: 'টুনটুন', pose: 'point', expression: 'surprised', xPct: 35, skinTone: '#f2c89b', shirtColor: '#22c55e', facing: 'right' }, { name: 'রফিক', pose: 'stand', expression: 'calm', xPct: 68, skinTone: '#d9a066', shirtColor: '#38bdf8', facing: 'left' }], dialogue: [{ speaker: 'টুনটুন', line: 'আমার ছাতা কই গেল?' }, { speaker: 'রফিক', line: 'বৃষ্টি আসছে, তাড়াতাড়ি খোঁজো!' }], voiceLines: [{ character: 'টুনটুন', line: 'আমার ছাতা কই গেল?', tone: 'surprised' }, { character: 'রফিক', line: 'বৃষ্টি আসছে, তাড়াতাড়ি খোঁজো!', tone: 'worried' }] },
        { layoutType: 'title', headline: '[ছাতা পাওয়া গেল!]', subhead: 'গাছের নিচে লুকিয়ে ছিল', script: 'শেষে গাছের নিচে ছাতাটা পাওয়া গেল।', icon: '🌳', badge: 'মজা', duration: 3.4, bgColor: '#f0fdf4', accentColor: '#16a34a', textColor: '#052e16', place: 'park', timeOfDay: 'evening', characters: [{ name: 'টুনটুন', pose: 'wave', expression: 'happy', xPct: 50, skinTone: '#f2c89b', shirtColor: '#22c55e', facing: 'right' }], bubbles: [{ type: 'thought', text: 'পেয়ে গেছি!', xPct: 50, yPct: 22 }] },
        { layoutType: 'cta', headline: '[মজার ধামাকা]', subhead: 'আরও মজার গল্প পেতে ফলো করুন', script: 'আরও মজার গল্প পেতে ফলো করুন।', icon: '🎉', badge: 'শেষ', duration: 3.2, bgColor: '#3b0764', accentColor: '#facc15', textColor: '#f5d0fe' }
      ]
    },
    kinetic: {
      title: 'গতি — কাইনেটিক প্রোমো', brand: 'গতি', ratio: '16:9', style: 'g4_grid_magazine',
      scenes: [
        { layoutType: 'title', headline: '[গতি] থামে না', subhead: 'দ্রুত, নির্ভুল, আধুনিক', script: 'গতি — থামে না।', icon: '⚡', badge: 'কাইনেটিক', duration: 3.2, bgColor: '#fafafa', accentColor: '#dc2626', textColor: '#111827' },
        { layoutType: 'metrics', headline: '[৯৯%]', subhead: 'সন্তুষ্ট গ্রাহক', script: 'নিরানব্বই শতাংশ সন্তুষ্ট গ্রাহক।', icon: '📈', badge: 'সংখ্যা', duration: 3.4, bgColor: '#0f172a', accentColor: '#a78bfa', textColor: '#f1f5f9' },
        { layoutType: 'list', headline: '[৩ ধাপে শুরু]', subhead: 'সহজ, দ্রুত, নিশ্চিত', script: 'তিন ধাপে শুরু করুন।', icon: '✅', badge: 'ধাপ', duration: 3.6, bgColor: '#f8fafc', accentColor: '#0891b2', textColor: '#0f172a', listItems: ['অ্যাকাউন্ট খুলুন', 'প্রোফাইল সাজান', 'প্রথম ভিডিও বানান'] },
        { layoutType: 'cta', headline: '[আজই শুরু] করুন', subhead: 'ফ্রি — কোনো কার্ড লাগবে না', script: 'আজই শুরু করুন — সম্পূর্ণ ফ্রি।', icon: '🚀', badge: 'শুরু', duration: 3.4, bgColor: '#111827', accentColor: '#f59e0b', textColor: '#f9fafb' }
      ]
    }
  };
  G.samples = SAMPLES;
  function loadSample(key) {
    var s = SAMPLES[key];
    if (!s) return;
    var copy = JSON.parse(JSON.stringify(s));
    MC2.project.title = copy.title;
    MC2.project.brand = copy.brand;
    MC2.project.aspectRatio = copy.ratio;
    MC2.selectedRatio = copy.ratio;
    MC2.project.scenes = copy.scenes.map(function (sc, i) {
      sc.id = i + 1; sc.duration = sc.duration || 3.4;
      sc.style = sc.style || copy.style || 'keynote';
      sc.icon = sc.icon || '⚡'; sc.iconMotion = sc.iconMotion || 'float';
      sc.speaker = sc.speaker || 'কথক';
      sc.entranceAnim = sc.entranceAnim || 'zoom_pop'; sc.transition = sc.transition || 'fade';
      sc.bgColor = sc.bgColor || '#0f172a'; sc.accentColor = sc.accentColor || '#eab308'; sc.textColor = sc.textColor || '#f8fafc';
      return sc;
    });
    MC2.activeSceneIndex = 0;
    MC2.currentView = 'studio';
    if (typeof MC2.updateView === 'function') MC2.updateView();
    MC2.renderCanvas();
    toast('নমুনা খোলা হয়েছে', copy.title);
  }
  G.loadSample = loadSample;

  /* ======================================================================
   * ITEM 5 — My Templates & Styles (localStorage 'mm2_templates_v1')
   * ==================================================================== */
  function openTplModal() {
    var KEY = 'mm2_templates_v1';
    function readList() { try { return JSON.parse(window.localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
    function writeList(l) { try { window.localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { toast('সেভ করা যায়নি', 'ব্রাউজার স্টোরেজে জায়গা নেই হতে পারে।'); } }
    var old = $('mc2g4TplModal'); if (old) old.remove();
    var ov = document.createElement('div');
    ov.className = 'mc2g4-modal'; ov.id = 'mc2g4TplModal';
    ov.innerHTML = '<div class="mc2g4-modal-card">'
      + '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:800;font-size:15px;color:#eab308">💾 My Templates &amp; Styles</div><button type="button" id="mc2g4TplClose" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button></div>'
      + '<div class="mc2g4-label">বর্তমান প্রজেক্ট টেমপ্লেট হিসেবে সেভ করুন</div>'
      + '<div class="mc2g4-row"><input class="mc2g4-input" id="mc2g4TplName" style="flex:1;margin-top:0" placeholder="টেমপ্লেটের নাম…" /><button type="button" class="mm-opt-btn" id="mc2g4TplSave" style="padding:6px 14px">💾 সেভ</button></div>'
      + '<div id="mc2g4TplList" style="margin-top:12px"></div>'
      + '<div class="mc2g4-title" style="margin-top:14px">🎨 স্টাইল ফাইল (JSON)</div>'
      + '<div class="mc2g4-note">স্টাইল ফাইলে থাকে: টেমপ্লেট, রং, ফন্ট, ব্র্যান্ড কিট।</div>'
      + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" id="mc2g4StyleExport" style="padding:6px 12px">⬇ স্টাইল ফাইল সেভ করুন</button>'
      + '<button type="button" class="mm-opt-btn" id="mc2g4StyleImportBtn" style="padding:6px 12px">⬆ স্টাইল ফাইল খুলুন</button></div>'
      + '<input type="file" accept=".json" style="display:none" id="mc2g4StyleImport" />'
      + '</div>';
    document.body.appendChild(ov);
    ov.querySelector('#mc2g4TplClose').onclick = function () { ov.remove(); };
    function renderList() {
      var list = readList();
      var box = ov.querySelector('#mc2g4TplList');
      if (!list.length) { box.innerHTML = '<div class="mc2g4-note">কোনো টেমপ্লেট সেভ করা নেই।</div>'; return; }
      box.innerHTML = list.map(function (t, i) {
        return '<div class="mc2g4-row" style="border-bottom:1px solid #1e293b;padding:6px 0"><span style="flex:1;font-size:12px">' + esc(t.name) + ' <span style="color:#64748b">(' + esc(t.savedAt || '') + ')</span></span>'
          + '<button type="button" class="mc2g4-mini" data-tpl-load="' + i + '">খুলুন</button>'
          + '<button type="button" class="mc2g4-mini" data-tpl-del="' + i + '">🗑</button></div>';
      }).join('');
      box.querySelectorAll('[data-tpl-load]').forEach(function (b) {
        b.onclick = function () {
          var t = readList()[parseInt(b.getAttribute('data-tpl-load'), 10)];
          if (!t || !t.project) return;
          MC2.project = JSON.parse(JSON.stringify(t.project));
          MC2.activeSceneIndex = 0;
          MC2.currentView = 'studio';
          ov.remove();
          if (typeof MC2.updateView === 'function') MC2.updateView();
          MC2.renderCanvas();
          toast('টেমপ্লেট খোলা হয়েছে', t.name);
        };
      });
      box.querySelectorAll('[data-tpl-del]').forEach(function (b) {
        b.onclick = function () {
          var l = readList();
          l.splice(parseInt(b.getAttribute('data-tpl-del'), 10), 1);
          writeList(l); renderList();
        };
      });
    }
    ov.querySelector('#mc2g4TplSave').onclick = function () {
      var name = ov.querySelector('#mc2g4TplName').value.trim();
      if (!name) { toast('নাম দিন', 'টেমপ্লেটের একটি নাম লিখুন।'); return; }
      var l = readList();
      l.push({ name: name, savedAt: new Date().toISOString().slice(0, 10), project: JSON.parse(JSON.stringify(MC2.project)) });
      writeList(l);
      ov.querySelector('#mc2g4TplName').value = '';
      renderList();
      toast('টেমপ্লেট সেভ হয়েছে', name);
    };
    ov.querySelector('#mc2g4StyleExport').onclick = function () {
      ensureDefaults();
      var styleFile = {
        template: MC2.selectedTemplate || '',
        colours: { primary: MC2.project.primaryColor || '', accent: MC2.project.accentColor || '', brandKit: MC2.project.brandKit ? MC2.project.brandKit.colors : {} },
        fonts: MC2.project.fontFamily || '',
        brandKit: MC2.project.brandKit || {}
      };
      downloadText('motion-creator-2-style.json', JSON.stringify(styleFile, null, 2), 'application/json');
      toast('স্টাইল ফাইল সেভ হয়েছে', 'motion-creator-2-style.json');
    };
    ov.querySelector('#mc2g4StyleImportBtn').onclick = function () { ov.querySelector('#mc2g4StyleImport').click(); };
    ov.querySelector('#mc2g4StyleImport').onchange = function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var sf = JSON.parse(rd.result);
          if (sf.template) MC2.selectedTemplate = sf.template;
          if (sf.fonts) MC2.project.fontFamily = sf.fonts;
          if (sf.brandKit) MC2.project.brandKit = sf.brandKit;
          if (sf.colours) {
            if (sf.colours.primary) MC2.project.primaryColor = sf.colours.primary;
            if (sf.colours.accent) MC2.project.accentColor = sf.colours.accent;
          }
          ov.remove();
          if (typeof MC2.updateView === 'function') MC2.updateView();
          MC2.renderCanvas();
          toast('স্টাইল ফাইল প্রয়োগ হয়েছে', 'টেমপ্লেট, রং, ফন্ট ও ব্র্যান্ড কিট বদলে গেছে।');
        } catch (e) { toast('ফাইল পড়া যায়নি', 'সঠিক স্টাইল JSON ফাইল দিন।'); }
      };
      rd.readAsText(f);
    };
    renderList();
  }
  G.openTplModal = openTplModal;

  /* ======================================================================
   * Canvas drag-to-move for props / extras
   * ==================================================================== */
  function bindCanvasDrag(canvas) {
    if (G._dragBound && G._dragCanvas === canvas) return;
    G._dragBound = true; G._dragCanvas = canvas;
    canvas.addEventListener('pointerdown', function (ev) {
      var scene = curScene();
      var items = [];
      (scene.props || []).forEach(function (p, i) { items.push({ arr: 'props', idx: i, x: p.xPct == null ? 50 : p.xPct, y: p.yPct == null ? 50 : p.yPct, r: Math.max(6, (p.sizePct || 10) * 0.6) }); });
      (scene.extras || []).forEach(function (e, i) { items.push({ arr: 'extras', idx: i, x: e.xPct == null ? 50 : e.xPct, y: e.yPct == null ? 50 : e.yPct, r: Math.max(6, (e.sizePct || 12) * 0.6) }); });
      if (!items.length) return;
      var rect = canvas.getBoundingClientRect();
      var px = (ev.clientX - rect.left) / rect.width * 100;
      var py = (ev.clientY - rect.top) / rect.height * 100;
      var best = null, bestD = 1e9;
      items.forEach(function (it) {
        var d = Math.sqrt((it.x - px) * (it.x - px) + (it.y - py) * (it.y - py));
        if (d < it.r && d < bestD) { best = it; bestD = d; }
      });
      if (best) {
        G._dragItem = best;
        try { if (canvas.setPointerCapture) canvas.setPointerCapture(ev.pointerId); } catch (e) {}
        ev.preventDefault();
      }
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!G._dragItem) return;
      var rect = canvas.getBoundingClientRect();
      var px = Math.max(0, Math.min(100, (ev.clientX - rect.left) / rect.width * 100));
      var py = Math.max(0, Math.min(100, (ev.clientY - rect.top) / rect.height * 100));
      var scene = curScene();
      var arr = scene[G._dragItem.arr];
      if (arr && arr[G._dragItem.idx]) {
        arr[G._dragItem.idx].xPct = Math.round(px);
        arr[G._dragItem.idx].yPct = Math.round(py);
      }
      refreshCanvas();
    });
    function endDrag() { G._dragItem = null; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }
  G.bindCanvasDrag = bindCanvasDrag;

  /* ======================================================================
   * ONE delegated handler on #tool2Card (guarded by flag)
   * ==================================================================== */
  function copyText(text, okTitle, okMsg) {
    function done() { toast(okTitle, okMsg); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else fallbackCopy(text), done();
    function fallbackCopy(t) {
      var ta = document.createElement('textarea');
      ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
  }
  function readFileAsText(file, cb) {
    var rd = new FileReader();
    rd.onload = function () { cb(rd.result); };
    rd.readAsText(file);
  }
  function readFileAsDataUrl(file, cb) {
    var rd = new FileReader();
    rd.onload = function () { cb(rd.result); };
    rd.readAsDataURL(file);
  }
  function moveScene(idx, dir) {
    var scenes = MC2.project.scenes || [];
    var j = idx + dir;
    if (idx < 0 || idx >= scenes.length || j < 0 || j >= scenes.length) return;
    var tmp = scenes[idx]; scenes[idx] = scenes[j]; scenes[j] = tmp;
    if (MC2.activeSceneIndex === idx) MC2.activeSceneIndex = j;
    else if (MC2.activeSceneIndex === j) MC2.activeSceneIndex = idx;
    if (typeof MC2.updateTimeline === 'function') MC2.updateTimeline();
    else if (typeof MC2.updateView === 'function') MC2.updateView();
    refreshCanvas();
  }
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-g4], [data-g4-sample], [data-g4-move], [data-g4-bk-preset], #mc2g4TplBtn') : null;
      if (!el) return;
      var s = curScene();
      if (el.id === 'mc2g4TplBtn') { openTplModal(); return; }
      var sample = el.getAttribute('data-g4-sample');
      if (sample) { loadSample(sample); return; }
      var mv = el.getAttribute('data-g4-move');
      if (mv !== null && mv !== undefined && mv !== '') { moveScene(parseInt(mv, 10), parseInt(el.getAttribute('data-g4-dir') || '0', 10)); return; }
      var preset = el.getAttribute('data-g4-bk-preset');
      if (preset) {
        ensureDefaults();
        MC2.project.brandKit.colors.primary = preset;
        MC2.project.primaryColor = preset;
        refreshCanvas();
        toast('প্রধান রং বদলেছে', preset);
        return;
      }
      var act = el.getAttribute('data-g4');
      if (!act) return;
      var idx = parseInt(el.getAttribute('data-g4-idx') || '-1', 10);
      if (act === 'open-ad-maker') openAdMaker();
      else if (act === 'add-ch') {
        s.characters = Array.isArray(s.characters) ? s.characters : [];
        if (s.characters.length >= 3) { toast('সর্বোচ্চ ৩টি চরিত্র', 'এক দৃশ্যে ৩টির বেশি চরিত্র যোগ করা যায় না।'); return; }
        s.characters.push({ name: '', pose: 'stand', expression: 'happy', xPct: 50, skinTone: '#f2c89b', shirtColor: '#38bdf8', facing: 'right' });
        refreshInspector();
      }
      else if (act === 'del-ch') { if (Array.isArray(s.characters)) s.characters.splice(idx, 1); refreshInspector(); }
      else if (act === 'add-vl') {
        s.voiceLines = Array.isArray(s.voiceLines) ? s.voiceLines : [];
        s.voiceLines.push({ character: 'কথক', line: '', tone: 'normal' });
        refreshInspector();
      }
      else if (act === 'del-vl') { if (Array.isArray(s.voiceLines)) s.voiceLines.splice(idx, 1); refreshInspector(); }
      else if (act === 'speak-vl') {
        var vl = (s.voiceLines || [])[idx];
        if (vl && vl.line) speakVoiceLine(vl.line, vl.tone || 'normal', vl.character);
        else toast('লাইন খালি', 'আগে লাইনটি লিখুন।');
      }
      else if (act === 'add-bb') {
        s.bubbles = Array.isArray(s.bubbles) ? s.bubbles : [];
        s.bubbles.push({ type: 'text', text: '', xPct: 50, yPct: 25 });
        refreshInspector();
      }
      else if (act === 'del-bb') { if (Array.isArray(s.bubbles)) s.bubbles.splice(idx, 1); refreshInspector(); }
      else if (act === 'add-prop') {
        s.props = Array.isArray(s.props) ? s.props : [];
        s.props.push({ emoji: el.getAttribute('data-g4-emoji') || '⭐', xPct: 50, yPct: 50, sizePct: 10, motion: 'none' });
        refreshInspector();
      }
      else if (act === 'del-pr') { if (Array.isArray(s.props)) s.props.splice(idx, 1); refreshInspector(); }
      else if (act === 'add-ex-image') { var fi = $('mc2g4ExtraImg'); if (fi) fi.click(); }
      else if (act === 'add-ex-sticker') {
        s.extras = Array.isArray(s.extras) ? s.extras : [];
        s.extras.push({ kind: 'sticker', content: '⭐', xPct: 50, yPct: 50, sizePct: 12 });
        refreshInspector();
      }
      else if (act === 'add-ex-text') {
        var txt = window.prompt ? window.prompt('লেখাটি লিখুন:', '') : '';
        if (txt) {
          s.extras = Array.isArray(s.extras) ? s.extras : [];
          s.extras.push({ kind: 'text', content: txt, xPct: 50, yPct: 50, sizePct: 12 });
          refreshInspector();
        }
      }
      else if (act === 'del-ex') { if (Array.isArray(s.extras)) s.extras.splice(idx, 1); refreshInspector(); }
      else if (act === 'copy-voice-desc') {
        ensureDefaults();
        var lines = Object.keys(MC2.project.voiceMap || {}).map(function (n) {
          var m = MC2.project.voiceMap[n];
          return n + ' (' + (m.gender || '?') + ', ' + (m.voiceActor || '?') + '): ' + (m.description || '');
        });
        copyText(lines.join('\n') || 'কোনো কণ্ঠের বর্ণনা নেই।', 'কপি হয়েছে', 'কণ্ঠের বর্ণনা ক্লিপবোর্ডে কপি হয়েছে।');
      }
      else if (act === 'copy-script') copyText(collectAllVoiceText() || 'কোনো স্ক্রিপ্ট নেই।', 'স্ক্রিপ্ট কপি হয়েছে', 'সব ভয়েস লাইন ক্লিপবোর্ডে কপি হয়েছে।');
      else if (act === 'fish-speak') fishSpeak(collectAllVoiceText() || (s.script || s.headline || ''));
      else if (act === 'read-clipboard') {
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(function (t) {
            var area = $('mc2g4PasteArea');
            if (area) area.value = t || '';
            toast('ক্লিপবোর্ড পড়া হয়েছে', 'Claude-এর উত্তর বসানো হয়েছে — "ভিডিও বানান" চাপুন।');
          }, function () { toast('ক্লিপবোর্ড পড়া যায়নি', 'ব্রাউজার অনুমতি দেয়নি — হাতে পেস্ট করুন।'); });
        } else toast('ক্লিপবোর্ড সাপোর্ট নেই', 'হাতে পেস্ট করুন।');
      }
      else if (act === 'open-claude-file') { var cf = $('mc2g4ClaudeFile'); if (cf) cf.click(); }
      else if (act === 'make-video') {
        var area = $('mc2g4PasteArea');
        if (area && area.value.trim()) MC2.parseAndBuild(area.value);
        else toast('কিছু নেই', 'আগে Claude-এর উত্তর বসান বা ফাইল খুলুন।');
      }
      else if (act === 'apply-claude') {
        var area2 = $('mc2g4PasteArea');
        var scopeSel = $('mc2g4ApplyScope');
        if (area2 && area2.value.trim()) applyClaudeReply(area2.value, scopeSel ? scopeSel.value : 'whole');
        else toast('কিছু নেই', 'আগে Claude-এর উত্তর বসান।');
      }
      else if (act === 'copy-edit-prompt') {
        var req = $('mc2g4EditReq');
        var scSel = $('mc2g4EditScope');
        if (!req || !req.value.trim()) { toast('অনুরোধ লিখুন', 'আগে এডিট অনুরোধটি লিখুন।'); return; }
        copyText(buildEditPrompt(req.value.trim(), scSel ? scSel.value : 'video'), 'এডিট প্রম্পট কপি হয়েছে', 'Claude-এ পেস্ট করে উত্তর নিন।');
      }
    });
    card.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || !el.getAttribute) return;
      var s = curScene();
      var field = el.getAttribute('data-g4-scene-field');
      if (field) { s[field] = el.value; refreshCanvas(); return; }
      var chIdx = el.getAttribute('data-g4-ch');
      if (chIdx !== null && chIdx !== undefined && chIdx !== '') {
        var ch = (s.characters || [])[parseInt(chIdx, 10)];
        if (ch) {
          var cf2 = el.getAttribute('data-g4-ch-field');
          ch[cf2] = cf2 === 'xPct' ? parseInt(el.value, 10) : el.value;
          refreshCanvas();
        }
        return;
      }
      var vlIdx = el.getAttribute('data-g4-vl');
      if (vlIdx !== null && vlIdx !== undefined && vlIdx !== '') {
        var vl = (s.voiceLines || [])[parseInt(vlIdx, 10)];
        if (vl) vl[el.getAttribute('data-g4-vl-field')] = el.value;
        return;
      }
      var bbIdx = el.getAttribute('data-g4-bb');
      if (bbIdx !== null && bbIdx !== undefined && bbIdx !== '') {
        var bb = (s.bubbles || [])[parseInt(bbIdx, 10)];
        if (bb) {
          var bf = el.getAttribute('data-g4-bb-field');
          bb[bf] = (bf === 'xPct' || bf === 'yPct') ? parseInt(el.value, 10) : el.value;
          refreshCanvas();
        }
        return;
      }
      var prIdx = el.getAttribute('data-g4-pr');
      if (prIdx !== null && prIdx !== undefined && prIdx !== '') {
        var pr = (s.props || [])[parseInt(prIdx, 10)];
        if (pr) {
          var pf = el.getAttribute('data-g4-pr-field');
          pr[pf] = (pf === 'xPct' || pf === 'yPct' || pf === 'sizePct') ? parseInt(el.value, 10) : el.value;
          refreshCanvas();
        }
        return;
      }
      var exIdx = el.getAttribute('data-g4-ex');
      if (exIdx !== null && exIdx !== undefined && exIdx !== '') {
        var ex = (s.extras || [])[parseInt(exIdx, 10)];
        if (ex) {
          var ef = el.getAttribute('data-g4-ex-field');
          ex[ef] = (ef === 'xPct' || ef === 'yPct' || ef === 'sizePct') ? parseInt(el.value, 10) : el.value;
          refreshCanvas();
        }
        return;
      }
      var bkField = el.getAttribute('data-g4-bk');
      if (bkField) { ensureDefaults(); MC2.project.brandKit[bkField] = el.value; refreshCanvas(); return; }
      var bkColor = el.getAttribute('data-g4-bk-color');
      if (bkColor) {
        ensureDefaults();
        MC2.project.brandKit.colors[bkColor] = el.value;
        if (bkColor === 'primary') MC2.project.primaryColor = el.value;
        if (bkColor === 'accent') MC2.project.accentColor = el.value;
        refreshCanvas();
        return;
      }
      var vmName = el.getAttribute('data-g4-vm');
      if (vmName) {
        ensureDefaults();
        var vm = MC2.project.voiceMap[vmName] || {};
        vm[el.getAttribute('data-g4-vm-field')] = el.value;
        MC2.project.voiceMap[vmName] = vm;
        return;
      }
      if (el.id === 'mc2g4Fps') { MC2.project.fps = parseInt(el.value, 10); return; }
      if (el.id === 'mc2g4Speak') { MC2.project.speakingStyle = el.value; refreshCanvas(); return; }
      if (el.id === 'mc2g4Bubbles') { MC2.project.showBubbles = el.checked; refreshCanvas(); return; }
      if (el.getAttribute('data-g4-fish-voice') !== null && el.getAttribute('data-g4-fish-voice') !== undefined) {
        try { window.localStorage.setItem('mm_fish_voice_id', el.value.trim()); } catch (e) {}
        return;
      }
      if (el.getAttribute('data-g4-text-color') !== null) {
        s.textColor = el.value; refreshCanvas(); return;
      }
      if (el.getAttribute('data-g4-bk-file')) {
        var lf = el.files && el.files[0];
        if (lf) readFileAsDataUrl(lf, function (du) {
          ensureDefaults();
          MC2.project.brandKit.logo = du;
          if (du.length > 200 * 1024) toast('লোগো বড়', 'লোগো ~' + Math.round(du.length / 1024) + ' KB — ২০০ KB-র বেশি; ছোট ছবি ব্যবহার করলে প্রজেক্ট হালকা থাকবে।');
          else toast('লোগো সেট হয়েছে', 'ব্র্যান্ড কিটে লোগো যোগ হয়েছে।');
          refreshInspector(); refreshCanvas();
        });
        return;
      }
      if (el.getAttribute('data-g4-font-file')) {
        var ff = el.files && el.files[0];
        if (ff) {
          var fname = ff.name.replace(/\.(ttf|otf)$/i, '');
          try {
            var face = new FontFace(fname, ff);
            face.load().then(function (loaded) {
              document.fonts.add(loaded);
              ensureDefaults();
              MC2.project.customFonts.push({ name: fname, sessionOnly: true });
              toast('ফন্ট যোগ হয়েছে', fname + ' — এই সেশনে ব্যবহার করা যাবে।');
              refreshInspector();
            }, function () { toast('ফন্ট লোড হয়নি', 'ফাইলটি সঠিক .ttf/.otf কি না দেখুন।'); });
          } catch (e) { toast('ফন্ট লোড হয়নি', 'এই ব্রাউজারে FontFace সাপোর্ট নেই হতে পারে।'); }
        }
        return;
      }
      if (el.id === 'mc2g4ClaudeFile') {
        var cf2 = el.files && el.files[0];
        if (cf2) readFileAsText(cf2, function (txt) {
          var scopeSel = $('mc2g4ApplyScope');
          var scope = scopeSel ? scopeSel.value : 'whole';
          if (scope === 'scene1') applyClaudeReply(txt, 'scene1');
          else MC2.parseAndBuild(txt);
        });
        return;
      }
      if (el.id === 'mc2g4ExtraImg') {
        var ef2 = el.files && el.files[0];
        if (ef2) readFileAsDataUrl(ef2, function (du) {
          var sc = curScene();
          sc.extras = Array.isArray(sc.extras) ? sc.extras : [];
          sc.extras.push({ kind: 'image', content: du, xPct: 50, yPct: 50, sizePct: 20 });
          refreshInspector(); refreshCanvas();
        });
        return;
      }
    });
    card.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el || !el.getAttribute) return;
      if (el.id === 'mc2g4EmojiSearch') {
        G._emojiFilter = el.value;
        var grid = $('mc2g4EmojiGrid');
        if (grid) {
          var f = (G._emojiFilter || '').trim();
          var shown = EMOJIS.filter(function (e) { return !f || e.indexOf(f) !== -1; });
          grid.innerHTML = shown.map(function (e) { return '<button type="button" class="mc2g4-emoji" data-g4="add-prop" data-g4-emoji="' + e + '">' + e + '</button>'; }).join('');
        }
        return;
      }
      var bkField = el.getAttribute('data-g4-bk');
      if (bkField) { ensureDefaults(); MC2.project.brandKit[bkField] = el.value; return; }
      var vmName = el.getAttribute('data-g4-vm');
      if (vmName) {
        ensureDefaults();
        var vm = MC2.project.voiceMap[vmName] || {};
        vm[el.getAttribute('data-g4-vm-field')] = el.value;
        MC2.project.voiceMap[vmName] = vm;
        return;
      }
      var chIdx = el.getAttribute('data-g4-ch');
      if (chIdx !== null && chIdx !== '') {
        var ch = (curScene().characters || [])[parseInt(chIdx, 10)];
        if (ch) ch[el.getAttribute('data-g4-ch-field')] = el.value;
        return;
      }
      var vlIdx = el.getAttribute('data-g4-vl');
      if (vlIdx !== null && vlIdx !== '') {
        var vl = (curScene().voiceLines || [])[parseInt(vlIdx, 10)];
        if (vl) vl[el.getAttribute('data-g4-vl-field')] = el.value;
        return;
      }
      var bbIdx = el.getAttribute('data-g4-bb');
      if (bbIdx !== null && bbIdx !== '') {
        var bb = (curScene().bubbles || [])[parseInt(bbIdx, 10)];
        if (bb) bb[el.getAttribute('data-g4-bb-field')] = el.value;
        return;
      }
    });
  }

  /* Bind delegation now + whenever the view re-renders. */
  wrap('updateView', function (orig, args) {
    var r = orig.apply(this, args);
    try { ensureDefaults(); bindDelegated(); } catch (e) {}
    return r;
  });
  bindDelegated();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindDelegated);
  } else {
    setTimeout(bindDelegated, 500);
  }

})();
