/* ============================================================================
   Munajat Phase 36 — shared story logic + UI tools (window.MunajatP36)
   100% original code written for this app. Used by Cartoon Studio 2 and
   Magic Studio (and the Home guide). Everything is local: the story parser
   is rule-based Bangla keyword logic, ambience/music are WebAudio synth
   loops (honestly labelled — not recordings), no network calls here.
   Backward compatible: old projects gain a `p36` block with safe defaults;
   old scenes keep rendering (new scene fields are all optional).
   ========================================================================== */
(function (global) {
  'use strict';

  /* ================= tiny utils ================= */
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o == null ? null : o)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function $(id) { return document.getElementById(id); }
  function engine() { return global.MunajatCartoon || null; }
  function data() { return global.CS2Data || null; }
  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function copyText(text, done) {
    function ok() { if (done) done(true); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); }
      catch (e) { if (done) done(false); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else fallback();
  }
  /* deterministic pseudo-random for synth loops (same every render) */
  function seeded(seed) {
    var s = (seed * 2654435761) >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* ================= shared CSS (theme-aware, font 14) ================= */
  var cssDone = false;
  function injectCss() {
    if (cssDone || typeof document === 'undefined') return;
    cssDone = true;
    var st = document.createElement('style');
    st.id = 'p36-css';
    st.textContent = [
      '.p36-box{border:1px solid rgba(124,58,237,.45);border-radius:14px;padding:14px;margin-top:14px;',
      'background:linear-gradient(145deg,rgba(124,58,237,.10),rgba(20,184,166,.08));font-size:14px}',
      '.p36-box h3{margin:0 0 8px;font-size:16px}',
      '.p36-box h4{margin:14px 0 6px;font-size:14.5px}',
      '.p36-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}',
      '.p36-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:8px}',
      '.p36-chip{display:inline-flex;gap:6px;align-items:center;border:1px solid rgba(148,163,184,.5);',
      'border-radius:99px;padding:5px 12px;font-size:13px;font-weight:700;cursor:pointer;background:transparent;color:inherit;font-family:inherit}',
      '.p36-chip.active{background:linear-gradient(135deg,#7c3aed,#0d9488);color:#fff;border-color:transparent}',
      '.p36-chip .cnt{opacity:.85;font-weight:600}',
      '.p36-eye{border:1px solid rgba(148,163,184,.5);background:transparent;color:inherit;border-radius:10px;',
      'padding:7px 12px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit}',
      '.p36-eye.off{opacity:.45;text-decoration:line-through}',
      '.p36-table{width:100%;border-collapse:collapse;font-size:13.5px;margin-top:8px}',
      '.p36-table th,.p36-table td{border:1px solid rgba(148,163,184,.35);padding:6px 8px;text-align:left;vertical-align:top}',
      '.p36-table tr.bad td{background:rgba(220,38,38,.16);color:#fca5a5}',
      'html[data-app-theme="light"] .p36-table tr.bad td{color:#991b1b}',
      '.p36-line{display:flex;gap:8px;align-items:flex-start;border:1px solid rgba(148,163,184,.35);',
      'border-radius:10px;padding:8px 10px;margin-top:8px;font-size:14px}',
      '.p36-line .grow{flex:1;min-width:0}',
      '.p36-line.done{opacity:.75}',
      '.p36-drop{outline:2px dashed #14b8a6 !important;outline-offset:2px}',
      '.p36-helpbtn{width:26px;height:26px;border-radius:99px;border:1px solid rgba(148,163,184,.6);',
      'background:transparent;color:inherit;font-weight:800;cursor:pointer;font-size:14px;line-height:1;',
      'margin-left:8px;vertical-align:middle;font-family:inherit}',
      '.p36-pop{position:fixed;z-index:10050;max-width:min(340px,90vw);background:#111c33;color:#f1f5f9;',
      'border:1px solid #7c3aed;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.6;',
      'box-shadow:0 18px 50px rgba(0,0,0,.5)}',
      'html[data-app-theme="light"] .p36-pop{background:#ffffff;color:#1e293b}',
      '.p36-pop b{display:block;margin-bottom:4px}',
      '@keyframes p36pulse{0%{box-shadow:0 0 0 0 rgba(20,184,166,.75)}70%{box-shadow:0 0 0 12px rgba(20,184,166,0)}100%{box-shadow:0 0 0 0 rgba(20,184,166,0)}}',
      '.p36-glow{animation:p36pulse 1.6s ease-out infinite;border-color:#14b8a6 !important}',
      '@media (prefers-reduced-motion: reduce){.p36-glow{animation:none;outline:3px solid #14b8a6;outline-offset:2px}}',
      '.p36-modal-back{position:fixed;inset:0;background:rgba(2,6,23,.66);z-index:10040;display:flex;',
      'align-items:center;justify-content:center;padding:16px}',
      '.p36-modal{background:#111c33;color:#f1f5f9;border:1px solid #334155;border-radius:18px;',
      'max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:20px;font-size:14px;line-height:1.65}',
      'html[data-app-theme="light"] .p36-modal{background:#ffffff;color:#1e293b;border-color:#cbd5e1}',
      '.p36-modal h3{margin:0 0 10px;font-size:18px}',
      '.p36-modal ul{margin:8px 0;padding-left:20px}',
      '.p36-contents{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}',
      '.p36-tag{display:inline-flex;gap:6px;align-items:center;border:1px solid rgba(148,163,184,.45);',
      'border-radius:99px;padding:3px 6px 3px 12px;font-size:13px;font-weight:600}',
      '.p36-tag button{border:none;background:rgba(220,38,38,.85);color:#fff;border-radius:99px;',
      'width:20px;height:20px;cursor:pointer;font-size:12px;line-height:1;padding:0}',
      '.p36-fix{border:1px dashed rgba(20,184,166,.6);border-radius:12px;padding:10px;margin-top:12px}',
      '.p36-audio-item{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border:1px solid rgba(148,163,184,.35);',
      'border-radius:10px;padding:8px 10px;margin-top:8px;font-size:14px}',
      '.p36-audio-item .grow{flex:1;min-width:140px}',
      '.p36-audio-item.muted-item{opacity:.55}',
      '.p36-audio-item select{width:auto;min-width:150px}',
      '.p36-preview-panel{border:1px solid rgba(148,163,184,.4);border-radius:14px;padding:12px;margin-top:12px;text-align:center}',
      '.p36-preview-panel canvas{max-width:240px;width:100%;border-radius:12px;background:linear-gradient(180deg,#1e293b,#0f172a)}',
      '.p36-guide-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:12px}',
      '.p36-guide{border:1px solid rgba(148,163,184,.4);border-radius:14px;padding:14px;font-size:14px}',
      '.p36-guide b{display:block;font-size:15.5px;margin-bottom:6px}',
      '.p36-guide a{font-weight:700}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ================= spelling normalization (Avro / phone keyboard) ==== */
  /* Common variants people type with Avro or a phone keyboard. Applied to a
     COPY of the text before keyword matching only — the user's own script
     text is never rewritten. */
  var SPELLING = [
    [/ভূত/g, 'ভূত'], [/ভুত/g, 'ভূত'], [/ভুতুড়ে/g, 'ভুতুড়ে'],
    [/কোরে/g, 'করে'], [/করিয়া/g, 'করে'], [/হোয়ে/g, 'হয়ে'], [/হইয়া/g, 'হয়ে'],
    [/বললো/g, 'বলল'], [/বললেন/g, 'বললেন'], [/বল্ল/g, 'বলল'],
    [/জিজ্ঞাসা/g, 'জিজ্ঞেস'], [/জিগ্যেস/g, 'জিজ্ঞেস'], [/জিজ্ঞেসা/g, 'জিজ্ঞেস'],
    [/আসসালামু আলাইকুম/g, 'আসসালামু আলাইকুম'], [/আস্সালামু/g, 'আসসালামু'],
    [/স্কুলে/g, 'স্কুলে'], [/ইস্কুল/g, 'স্কুল'], [/ইসকুল/g, 'স্কুল'],
    [/হাসপাতাল/g, 'হাসপাতাল'], [/হসপিটাল/g, 'হাসপাতাল'], [/হাসপাতলে/g, 'হাসপাতালে'],
    [/মসজিদ/g, 'মসজিদ'], [/মসজীদ/g, 'মসজিদ'], [/মসজিদে/g, 'মসজিদে'],
    [/নিকাব/g, 'নিকাব'], [/নেকাব/g, 'নিকাব'], [/বোরখা/g, 'বোরকা'], [/বোরকা/g, 'বোরকা'],
    [/হিজাব/g, 'হিজাব'], [/হেজাব/g, 'হিজাব'],
    [/পাঞ্জাবী/g, 'পাঞ্জাবি'], [/পান্জাবি/g, 'পাঞ্জাবি'],
    [/টুপি/g, 'টুপি'], [/টুপী/g, 'টুপি'],
    [/শাড়ী/g, 'শাড়ি'], [/সাড়ি/g, 'শাড়ি'],
    [/চুড়ি/g, 'চুড়ি'], [/চুড়ী/g, 'চুড়ি'],
    [/টাকা/g, 'টাকা'], [/টাকার/g, 'টাকার'],
    [/দিলো/g, 'দিল'], [/নিলো/g, 'নিল'], [/গেলো/g, 'গেল'], [/এলো/g, 'এল'],
    [/খেলছে/g, 'খেলছে'], [/খেলতেছে/g, 'খেলছে'], [/খাইতেছে/g, 'খাচ্ছে'],
    [/যাইতেছে/g, 'যাচ্ছে'], [/যাচ্ছিল/g, 'যাচ্ছিল'],
    [/বসিয়া/g, 'বসে'], [/বসে আছে/g, 'বসে আছে'], [/শুইয়া/g, 'শুয়ে'],
    [/দাঁড়াইয়া/g, 'দাঁড়িয়ে'], [/দাড়িয়ে/g, 'দাঁড়িয়ে'], [/দাঁড়িয়ে/g, 'দাঁড়িয়ে'],
    [/উঠিয়া/g, 'উঠে'], [/ঘুমাইয়া/g, 'ঘুমিয়ে'],
    [/রেডিও/g, 'রেডিও'], [/রেডিউ/g, 'রেডিও'], [/টিভি/g, 'টিভি'], [/টেলিভিশন/g, 'টিভি'],
    [/মোবাইল/g, 'মোবাইল'], [/মুবাইল/g, 'মোবাইল'], [/ফোন/g, 'ফোন'],
    [/কম্পিউটার/g, 'কম্পিউটার'], [/কম্পুটার/g, 'কম্পিউটার'], [/ল্যাপটপ/g, 'কম্পিউটার'],
    [/চিঠি/g, 'চিঠি'], [/চিটি/g, 'চিঠি'],
    [/উপহার/g, 'উপহার'], [/গিফট/g, 'উপহার'],
    [/চকলেট/g, 'চকলেট'], [/চকোলেট/g, 'চকলেট'],
    [/পুতুল/g, 'পুতুল'], [/পুতোল/g, 'পুতুল'],
    [/সার্জন/g, 'সার্জন'], [/সার্জেন/g, 'সার্জন'],
    [/নার্স/g, 'নার্স'], [/নারস/g, 'নার্স'],
    [/পাইলট/g, 'পাইলট'], [/মুয়াজ্জিন/g, 'মুয়াজ্জিন'], [/মুয়াজ্জীন/g, 'মুয়াজ্জিন'],
    [/রাজা/g, 'রাজা'], [/রাণী/g, 'রানী'], [/রানি/g, 'রানী'],
    [/পরী/g, 'পরী'], [/পরি/g, 'পরী'],
    [/বর/g, 'বর'], [/কনে/g, 'কনে'], [/কণে/g, 'কনে'],
    [/ছোট ভাই/g, 'ছোট ভাই'], [/ছোটভাই/g, 'ছোট ভাই'], [/বড় ভাই/g, 'বড় ভাই'], [/বড়ভাই/g, 'বড় ভাই'],
    [/নানার বাড়ি/g, 'নানার বাড়ি'], [/নানাবাড়ি/g, 'নানার বাড়ি'],
    [/শ্বশুর বাড়ি/g, 'শ্বশুর বাড়ি'], [/শশুর বাড়ি/g, 'শ্বশুর বাড়ি'],
    [/মারা গেছেন/g, 'মারা গেছেন'], [/মারা গেছে/g, 'মারা গেছে'], [/মারা গেলেন/g, 'মারা গেছেন'],
    [/বিশ্বাস করি না/g, 'বিশ্বাস করি না'], [/বিশ্বাস করে না/g, 'বিশ্বাস করে না'],
    [/লেখেনি/g, 'লেখেনি'], [/লিখেনি/g, 'লেখেনি'], [/লিখে নি/g, 'লেখেনি'],
    [/দেয়নি/g, 'দেয়নি'], [/দেইনি/g, 'দেয়নি'], [/নেয়নি/g, 'নেয়নি'],
    [/আজান/g, 'আজান'], [/আযান/g, 'আজান'],
    [/দোয়া/g, 'দোয়া'], [/দুয়া/g, 'দোয়া'], [/মোনাজাত/g, 'মোনাজাত'], [/মুনাজাত/g, 'মোনাজাত'],
    [/প্রণাম/g, 'প্রণাম'], [/নমস্কার/g, 'নমস্কার'],
    [/বৃষ্টি/g, 'বৃষ্টি'], [/বৃস্টি/g, 'বৃষ্টি'],
    [/নদী/g, 'নদী'], [/নদি/g, 'নদী'],
    [/বাজার/g, 'বাজার'], [/বাজারে/g, 'বাজারে'],
    [/গ্রাম/g, 'গ্রাম'], [/গেরাম/g, 'গ্রাম'],
    [/শহর/g, 'শহর'], [/সহর/g, 'শহর'],
    [/হাট/g, 'হাট'], [/মেলা/g, 'মেলা'],
    [/বিয়ে/g, 'বিয়ে'], [/বিয়া/g, 'বিয়ে'],
    [/ঈদ/g, 'ঈদ'], [/ইদ/g, 'ঈদ'],
    [/সকাল/g, 'সকাল'], [/বিকাল/g, 'বিকেল'], [/বিকেল/g, 'বিকেল'],
    [/সন্ধ্যা/g, 'সন্ধ্যা'], [/সন্ধা/g, 'সন্ধ্যা'],
    [/রাত্রি/g, 'রাত'], [/রাতে/g, 'রাতে'],
    [/আম্মু/g, 'আম্মু'], [/আম্মা/g, 'আম্মু'], [/আব্বু/g, 'আব্বু'], [/আব্বা/g, 'আব্বু']
  ];
  function normalizeSpelling(text) {
    var t = String(text == null ? '' : text);
    /* unify zero-width / nukta variants phone keyboards produce */
    t = t.replace(/‌/g, '').replace(/য়/g, 'য়').replace(/ড়/g, 'ড়').replace(/ঢ়/g, 'ঢ়');
    for (var i = 0; i < SPELLING.length; i++) t = t.replace(SPELLING[i][0], SPELLING[i][1]);
    return t;
  }
  var BN_DIGIT_MAP = { '০': 0, '১': 1, '২': 2, '৩': 3, '৪': 4, '৫': 5, '৬': 6, '৭': 7, '৮': 8, '৯': 9 };
  function bnToNum(s) {
    var out = '';
    String(s || '').split('').forEach(function (c) {
      out += (BN_DIGIT_MAP[c] != null ? BN_DIGIT_MAP[c] : c);
    });
    var n = parseInt(out.replace(/[^0-9]/g, ''), 10);
    return isFinite(n) ? n : null;
  }
  var WORD_NUMS = { 'এক': 1, 'দুই': 2, 'দুজন': 2, 'তিন': 3, 'তিনজন': 3, 'চার': 4, 'চারজন': 4,
    'পাঁচ': 5, 'পাঁচজন': 5, 'ছয়': 6, 'সাত': 7, 'আট': 8, 'নয়': 9, 'দশ': 10,
    'বিশ': 20, 'ত্রিশ': 30, 'চল্লিশ': 40, 'পঞ্চাশ': 50, 'একশ': 100, 'একশো': 100,
    'দুইশ': 200, 'দুইশো': 200, 'পাঁচশ': 500, 'পাঁচশো': 500, 'হাজার': 1000, 'এক হাজার': 1000 };
  function wordNum(text) {
    var t = String(text || '');
    var keys = Object.keys(WORD_NUMS).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < keys.length; i++) {
      if (t.indexOf(keys[i]) >= 0) return WORD_NUMS[keys[i]];
    }
    return bnToNum(t);
  }

  /* ================= set / place keywords (all 60 engine sets) ========== */
  var SET_KEYWORDS = [
    [/গায়ে হলুদ|হলুদের অনুষ্ঠান/, 'gaye-holud'],
    [/বাসর ঘর/, 'basor-ghar'],
    [/বর-কনের স্টেজ|বিয়ের স্টেজ/, 'bor-kone-stage'],
    [/সাজানো গাড়ি|বরের গাড়ি/, 'decorated-car'],
    [/দাওয়াতের টেবিল|খাবার টেবিল|দাওয়াত/, 'dawat-table'],
    [/বিয়ের প্যান্ডেল|বিয়ের বাড়ি|বিয়েবাড়ি|বিয়ে/, 'wedding-pandal'],
    [/ওয়াজ|মাহফিল/, 'waz-mahfil'],
    [/ছাদে|বাড়ির ছাদ|ছাদ/, 'rooftop'],
    [/অ্যাম্বুলেন্স|হাসপাতালের গেট/, 'hospital-gate'],
    [/আইসিইউ|ICU/i, 'hospital-icu'],
    [/অপারেশন থিয়েটার|অপারেশন রুম/, 'hospital-ot'],
    [/জরুরি বিভাগ|ইমার্জেন্সি/, 'hospital-emergency'],
    [/হাসপাতালের কেবিন|কেবিন/, 'hospital-cabin'],
    [/টিকিট কাউন্টার/, 'hospital-ticket'],
    [/হাসপাতালের বারান্দা|হাসপাতালের করিডোর/, 'hospital-corridor'],
    [/ডাক্তারের চেম্বার|চেম্বার/, 'doctor-chamber'],
    [/ফার্মেসি|ওষুধের দোকান/, 'pharmacy'],
    [/নবজাতক/, 'newborn-icu'],
    [/প্যাথলজি|টেস্টের ল্যাব/, 'pathology-lab'],
    [/হাসপাতালের ওয়ার্ড|ওয়ার্ড/, 'hospital-ward'],
    [/হাসপাতাল/, 'hospital'],
    [/কবরস্থান|কবর/, 'graveyard'],
    [/শ্মশান/, 'crematorium'],
    [/যমুনা সেতু/, 'jamuna-bridge'],
    [/শহীদ মিনার/, 'shaheed-minar'],
    [/স্মৃতিসৌধ/, 'smriti-soudha'],
    [/আহসান মঞ্জিল/, 'ahsan-manzil'],
    [/সুন্দরবন/, 'sundarbans'],
    [/মেট্রোরেল|মেট্রো/, 'metro-rail'],
    [/পদ্মা সেতু/, 'padma-bridge'],
    [/সংসদ ভবন|জাতীয় সংসদ/, 'parliament'],
    [/সদরঘাট/, 'sadarghat'],
    [/সমুদ্র|সৈকত|সাগর/, 'sea-beach'],
    [/চা বাগান/, 'tea-garden'],
    [/গির্জা/, 'church'],
    [/বৌদ্ধ মন্দির|মঠ/, 'buddhist-monastery'],
    [/লাউয়ের মাচা|মাচা/, 'lau-macha'],
    [/কবুতরের খোপ/, 'pigeon-house'],
    [/হাঁসের খাঁচা/, 'duck-coop'],
    [/শ্যালো মেশিন/, 'shallow-machine'],
    [/টং ঘর/, 'tong-ghar'],
    [/পাটক্ষেত/, 'patkhet'],
    [/তালগাছ|বাবুই/, 'tal-gach'],
    [/কাশবন|কাশফুল/, 'kashbon'],
    [/শিমুল/, 'shimul-tree'],
    [/মাছ ধরার পুকুর|পুকুরে মাছ/, 'fishing-pond'],
    [/পুকুরঘাট|পুকুর/, 'pukurghat'],
    [/চায়ের দোকান|চা দোকান|চায়ের আড্ডা/, 'tea-stall'],
    [/মসজিদ/, 'mosque-exterior'],
    [/স্কুল|ক্লাসরুম|ক্লাস/, 'school'],
    [/বাজার|দোকানপাট|মার্কেট|হাট/, 'market'],
    [/নদী|নৌকা|ঘাট/, 'river'],
    [/বনে|বনের|বনভূমি|জঙ্গল|গভীর বন/, 'forest'],
    [/রাজপ্রাসাদ|প্রাসাদ|রাজবাড়ি/, 'palace'],
    [/ল্যাব|গবেষণা/, 'lab'],
    [/মাঠ|ধানক্ষেত|ক্ষেত|খেলার মাঠ/, 'field'],
    [/শহর|রাস্তা|অফিস|বাসস্ট্যান্ড/, 'city-street'],
    [/রাতের গ্রাম/, 'night'],
    [/উঠান|বাড়ির সামনে|বাড়ির বাইরে|বাইরে/, 'village-home-exterior'],
    [/শোবার ঘর|বসার ঘর|রান্নাঘর|ঘরের ভেতর|ঘরে|ভেতর|ঘর/, 'village-home-interior']
  ];
  function setFromText(text, fallback) {
    var t = normalizeSpelling(text || '');
    for (var i = 0; i < SET_KEYWORDS.length; i++) {
      if (SET_KEYWORDS[i][0].test(t)) return SET_KEYWORDS[i][1];
    }
    return fallback || 'village-home-interior';
  }
  function todFromText(text, fallback) {
    var t = normalizeSpelling(text || '');
    if (/মধ্যরাত|রাত|রাতে|ভোররাত/.test(t)) return 'night';
    if (/সন্ধ্যা|বিকেল|গোধূলি/.test(t)) return 'evening';
    if (/সকাল|দুপুর|দিন|ভোর/.test(t)) return 'day';
    return fallback || 'day';
  }
  function cameraFromText(text) {
    var t = normalizeSpelling(text || '');
    if (/উপর থেকে|পুরো গ্রাম|আকাশ থেকে|পাখির চোখে|aerial/i.test(t)) return 'aerial';
    if (/কাছে যাও|কাছে এসো|জুম করে কাছে|ধীরে কাছে/.test(t)) return 'push-slow';
    if (/দূরে যাও|পিছিয়ে যাও|ধীরে দূরে/.test(t)) return 'pull-slow';
    if (/রাগী|গর্বিত|বুক ফুলিয়ে|নিচ থেকে/.test(t)) return 'low-angle';
    if (/একা একা|খুব একা|উপর থেকে ছোট|high-angle/i.test(t)) return 'high-angle';
    return 'static'; /* Phase 36/L: calm default — zoom only when asked */
  }
  var CAM_LABELS = { static: 'স্থির (ডিফল্ট)', 'zoom-in': 'জুম ইন', 'zoom-out': 'জুম আউট',
    'pan-left': 'বামে প্যান', 'pan-right': 'ডানে প্যান', aerial: 'উপর থেকে (পুরো এলাকা)',
    'low-angle': 'নিচ থেকে (রাগী/গর্বিত)', 'high-angle': 'উপর থেকে (একা/ছোট)',
    'push-slow': 'ধীরে কাছে যাও', 'pull-slow': 'ধীরে দূরে যাও' };
  var ACTION_LABELS = { talk: '🗣 কথা বলা (মুখ নড়বে)', walk: '🚶 হাঁটা', run: '🏃 দৌড়/খেলা',
    wave: '👋 হাত নাড়া', laugh: '😂 হাসা', sit: '🧎 বসা', point: '👉 ইশারা',
    idle: '🧍 দাঁড়ানো (শান্ত)', lie: '🛏 শোয়া', dua: '🤲 দোয়া/মোনাজাত',
    pranam: '🙏 প্রণাম', namaskar: '🙏 নমস্কার', phone: '📱 ফোনে কথা',
    give: '🤲➡ দেওয়া', take: '⬅🤲 নেওয়া', fishing: '🎣 মাছ ধরা' };
  function actionOptions(selected) {
    var ids = Object.keys(ACTION_LABELS);
    var sel = ids.indexOf(selected) >= 0 ? selected : 'idle';
    return ids.map(function (id) {
      return '<option value="' + id + '"' + (id === sel ? ' selected' : '') + '>'
        + esc(ACTION_LABELS[id]) + '</option>';
    }).join('');
  }
  var POSITION_LABELS = { stand: 'দাঁড়ানো', 'sit-bed': 'বিছানায় বসা', 'lie-bed': 'বিছানায় শোয়া',
    'sit-chair': 'চেয়ারে বসা', 'sit-floor': 'মেঝেতে বসা', desk: 'ডেস্কে (কম্পিউটার/লেখা)' };
  var LIGHTING_LABELS = { auto: 'আলো: অটো', bulb: 'আলো: বাল্ব', tube: 'আলো: টিউবলাইট',
    hurricane: 'আলো: হারিকেন', candle: 'আলো: মোমবাতি', none: 'আলো: নেই (অন্ধকার)' };
  var WALL_LABELS = { auto: 'দেয়াল: অটো সাজ', calendar: 'দেয়াল: ক্যালেন্ডার', photo: 'দেয়াল: ছবি',
    clock: 'দেয়াল: ঘড়ি', mirror: 'দেয়াল: আয়না', shelf: 'দেয়াল: তাক', empty: 'দেয়াল: খালি' };
  var MODE_LABELS = { normal: 'সাধারণ দৃশ্য', 'phone-split': '📱 ফোনে কথা (দুই পাশ)',
    'memory-cloud': '☁️ স্মৃতি (মেঘের ভেতর)', 'device-voice': '📻 যন্ত্রের কণ্ঠ (রেডিও/টিভি/মাইক)' };

  /* ================= ambience + music library (J) =======================
     All synthesized with WebAudio in the browser — original loops, NOT
     recordings. The UI labels them honestly. Recipe kinds drive one synth
     engine: noise (filtered), chirp (bird-like sweeps), pulse (crickets /
     train), murmur (crowd), bell, water, wind. */
  var AMBIENCES = [
    { id: 'bhorer-pakhi', label: 'ভোরের পাখি', kind: 'chirp', base: 2400, density: 0.8, noise: 0.015, noiseFreq: 600 },
    { id: 'kokil', label: 'কোকিলের ডাক', kind: 'kokil', base: 620, density: 0.35, noise: 0.02, noiseFreq: 500 },
    { id: 'nodi', label: 'নদীর পানি', kind: 'water', base: 0, density: 0, noise: 0.16, noiseFreq: 700 },
    { id: 'brishti', label: 'বৃষ্টি', kind: 'rain', base: 0, density: 0, noise: 0.22, noiseFreq: 1800 },
    { id: 'rater-jhijhi', label: 'রাতের ঝিঁঝিঁ', kind: 'cricket', base: 4200, density: 1, noise: 0.012, noiseFreq: 400 },
    { id: 'hat-bazar', label: 'হাট-বাজার', kind: 'murmur', base: 300, density: 0.9, noise: 0.10, noiseFreq: 900 },
    { id: 'bhuture-bari', label: 'ভুতুড়ে বাড়ি', kind: 'wind', base: 110, density: 0.3, noise: 0.10, noiseFreq: 300 },
    { id: 'gramer-sokal', label: 'গ্রামের সকাল', kind: 'chirp', base: 2000, density: 0.6, noise: 0.03, noiseFreq: 500 },
    { id: 'shohorer-rasta', label: 'শহরের রাস্তা', kind: 'traffic', base: 90, density: 0.7, noise: 0.14, noiseFreq: 500 },
    { id: 'schooler-math', label: 'স্কুলের মাঠ', kind: 'murmur', base: 700, density: 0.8, noise: 0.06, noiseFreq: 1200 },
    { id: 'mosjider-angina', label: 'মসজিদের আঙিনা', kind: 'calm', base: 520, density: 0.25, noise: 0.025, noiseFreq: 450 },
    { id: 'biyer-bari', label: 'বিয়ের বাড়ি', kind: 'murmur', base: 500, density: 1, noise: 0.09, noiseFreq: 1000 },
    { id: 'hospital', label: 'হাসপাতাল', kind: 'beep', base: 880, density: 0.4, noise: 0.02, noiseFreq: 600 },
    { id: 'bon', label: 'বন', kind: 'chirp', base: 1800, density: 0.5, noise: 0.05, noiseFreq: 700 },
    { id: 'shomudro', label: 'সমুদ্রের ঢেউ', kind: 'waves', base: 0, density: 0, noise: 0.20, noiseFreq: 600 },
    { id: 'train', label: 'ট্রেন', kind: 'train', base: 70, density: 1, noise: 0.12, noiseFreq: 400 },
    { id: 'rickshaw', label: 'রিকশার ঘণ্টি', kind: 'bell', base: 1560, density: 0.5, noise: 0.05, noiseFreq: 700 },
    { id: 'cha-dokan', label: 'চায়ের দোকান', kind: 'murmur', base: 400, density: 0.7, noise: 0.07, noiseFreq: 900 },
    { id: 'tiner-chal-brishti', label: 'বৃষ্টির টিনের চাল', kind: 'rain', base: 0, density: 0, noise: 0.26, noiseFreq: 2600 },
    { id: 'jhor', label: 'ঝড়ো বাতাস', kind: 'wind', base: 80, density: 0.6, noise: 0.24, noiseFreq: 500 },
    { id: 'nouka', label: 'নৌকার ছলাৎ', kind: 'water', base: 0, density: 0.4, noise: 0.12, noiseFreq: 550 },
    { id: 'macher-bazar', label: 'মাছের বাজার', kind: 'murmur', base: 350, density: 1, noise: 0.11, noiseFreq: 950 },
    { id: 'eider-sokal', label: 'ঈদের সকাল', kind: 'chirp', base: 2200, density: 0.7, noise: 0.04, noiseFreq: 600 },
    { id: 'shiter-sokal', label: 'শীতের সকাল', kind: 'calm', base: 440, density: 0.3, noise: 0.03, noiseFreq: 420 },
    { id: 'goromer-dupur', label: 'গরমের দুপুর', kind: 'cricket', base: 3600, density: 0.6, noise: 0.02, noiseFreq: 500 },
    { id: 'sondhyar-shanto', label: 'সন্ধ্যার শান্ত ভাব (আজানের রেকর্ডিং নয়)', kind: 'calm', base: 392, density: 0.2, noise: 0.02, noiseFreq: 400 },
    { id: 'pukur-par', label: 'পুকুরপাড়', kind: 'water', base: 900, density: 0.35, noise: 0.07, noiseFreq: 650 },
    { id: 'dhan-khet', label: 'ধানক্ষেতের বাতাস', kind: 'wind', base: 0, density: 0.3, noise: 0.08, noiseFreq: 800 },
    { id: 'rannaghar', label: 'রান্নাঘর', kind: 'murmur', base: 600, density: 0.4, noise: 0.05, noiseFreq: 1100 },
    { id: 'ghorer-bhetor', label: 'ঘরের ভেতর (শান্ত)', kind: 'calm', base: 330, density: 0.12, noise: 0.012, noiseFreq: 380 },
    { id: 'uthan', label: 'বাড়ির উঠান', kind: 'chirp', base: 1900, density: 0.45, noise: 0.035, noiseFreq: 550 },
    { id: 'mela', label: 'মেলা', kind: 'murmur', base: 650, density: 1, noise: 0.10, noiseFreq: 1300 },
    { id: 'station', label: 'স্টেশন', kind: 'train', base: 60, density: 0.6, noise: 0.09, noiseFreq: 450 },
    { id: 'nodir-ghat', label: 'নদীর ঘাট', kind: 'water', base: 500, density: 0.4, noise: 0.09, noiseFreq: 600 },
    { id: 'cha-bagan', label: 'চা বাগান', kind: 'chirp', base: 2100, density: 0.5, noise: 0.04, noiseFreq: 650 },
    { id: 'kashbon', label: 'কাশবনের বাতাস', kind: 'wind', base: 0, density: 0.4, noise: 0.09, noiseFreq: 900 },
    { id: 'graveyard-night', label: 'কবরস্থানের রাত', kind: 'cricket', base: 3900, density: 0.8, noise: 0.03, noiseFreq: 350 },
    { id: 'waz-mahfil', label: 'ওয়াজ মাহফিলের ভিড়', kind: 'murmur', base: 280, density: 0.8, noise: 0.08, noiseFreq: 750 },
    { id: 'hospital-ward', label: 'হাসপাতালের ওয়ার্ড', kind: 'beep', base: 990, density: 0.55, noise: 0.015, noiseFreq: 550 },
    { id: 'biye-stage', label: 'বিয়ের স্টেজ', kind: 'murmur', base: 550, density: 0.9, noise: 0.08, noiseFreq: 1050 },
    { id: 'rooftop-evening', label: 'ছাদের সন্ধ্যা', kind: 'wind', base: 0, density: 0.35, noise: 0.06, noiseFreq: 700 }
  ];
  function ambienceById(id) {
    return AMBIENCES.filter(function (a) { return a.id === id; })[0] || null;
  }
  var MUSIC_MOODS = [
    { id: 'romantic', label: 'রোমান্টিক', notes: [261.6, 329.6, 392, 493.9, 392, 329.6], tempo: 0.62, wave: 'sine', mood: 'pad' },
    { id: 'bhoutik', label: 'ভৌতিক', notes: [130.8, 155.6, 196, 185, 146.8], tempo: 0.95, wave: 'triangle', mood: 'dark' },
    { id: 'koster', label: 'কষ্টের', notes: [220, 261.6, 329.6, 261.6, 196], tempo: 0.85, wave: 'sine', mood: 'pad' },
    { id: 'mojar', label: 'মজার', notes: [392, 523.3, 440, 587.3, 523.3, 659.3], tempo: 0.30, wave: 'triangle', mood: 'pluck' },
    { id: 'gramer-bashi', label: 'গ্রামের বাঁশি-ভাব', notes: [293.7, 349.2, 392, 440, 392, 349.2], tempo: 0.55, wave: 'sine', mood: 'flute' },
    { id: 'utsaho', label: 'উৎসাহ', notes: [329.6, 392, 493.9, 659.3, 587.3], tempo: 0.28, wave: 'square', mood: 'beat' },
    { id: 'shanto', label: 'শান্ত', notes: [261.6, 329.6, 392, 523.3], tempo: 0.9, wave: 'sine', mood: 'pad' },
    { id: 'kids', label: 'বাচ্চাদের', notes: [523.3, 587.3, 659.3, 784, 659.3, 587.3], tempo: 0.3, wave: 'triangle', mood: 'pluck' },
    { id: 'bhor', label: 'ভোরের আলো', notes: [349.2, 440, 523.3, 440], tempo: 0.7, wave: 'sine', mood: 'pad' },
    { id: 'rohosso', label: 'রহস্য', notes: [196, 233.1, 261.6, 233.1], tempo: 0.8, wave: 'sine', mood: 'dark' },
    { id: 'bijoy', label: 'বিজয়/গর্ব', notes: [261.6, 329.6, 392, 523.3, 659.3], tempo: 0.42, wave: 'triangle', mood: 'beat' },
    { id: 'biday', label: 'বিদায়', notes: [329.6, 293.7, 261.6, 220], tempo: 0.8, wave: 'sine', mood: 'pad' },
    { id: 'utsob', label: 'উৎসব/ঈদ', notes: [392, 493.9, 587.3, 493.9, 659.3], tempo: 0.36, wave: 'triangle', mood: 'beat' },
    { id: 'brishti-mood', label: 'বৃষ্টির দিন', notes: [293.7, 349.2, 440, 349.2], tempo: 0.75, wave: 'sine', mood: 'pad' },
    { id: 'sahos', label: 'সাহস', notes: [220, 220, 261.6, 329.6, 392], tempo: 0.4, wave: 'square', mood: 'beat' },
    { id: 'swapno', label: 'স্বপ্নের', notes: [523.3, 659.3, 784, 659.3, 587.3], tempo: 0.66, wave: 'sine', mood: 'pad' }
  ];
  function musicMoodById(id) {
    return MUSIC_MOODS.filter(function (m) { return m.id === id; })[0] || null;
  }
  var SET_AMBIENCE = {
    'village-home-interior': 'ghorer-bhetor', 'village-home-exterior': 'uthan',
    'tea-stall': 'cha-dokan', school: 'schooler-math', field: 'dhan-khet',
    'mosque-exterior': 'mosjider-angina', 'city-street': 'shohorer-rasta',
    night: 'rater-jhijhi', hospital: 'hospital', market: 'hat-bazar',
    river: 'nodi', forest: 'bon', palace: 'ghorer-bhetor', lab: 'ghorer-bhetor',
    'wedding-pandal': 'biyer-bari', 'bor-kone-stage': 'biye-stage',
    'gaye-holud': 'biyer-bari', 'basor-ghar': 'ghorer-bhetor',
    'decorated-car': 'shohorer-rasta', 'dawat-table': 'biyer-bari',
    'waz-mahfil': 'waz-mahfil', rooftop: 'rooftop-evening',
    'hospital-gate': 'hospital', 'hospital-ward': 'hospital-ward',
    'hospital-icu': 'hospital-ward', 'hospital-ot': 'hospital-ward',
    'hospital-emergency': 'hospital', 'hospital-cabin': 'hospital-ward',
    'hospital-ticket': 'hospital', 'hospital-corridor': 'hospital',
    'doctor-chamber': 'ghorer-bhetor', pharmacy: 'hat-bazar',
    'newborn-icu': 'hospital-ward', 'pathology-lab': 'hospital',
    graveyard: 'graveyard-night', crematorium: 'graveyard-night',
    'jamuna-bridge': 'jhor', 'shaheed-minar': 'shohorer-rasta',
    'smriti-soudha': 'gramer-sokal', 'ahsan-manzil': 'uthan',
    sundarbans: 'bon', 'metro-rail': 'train', 'padma-bridge': 'jhor',
    parliament: 'shohorer-rasta', sadarghat: 'nodir-ghat',
    'sea-beach': 'shomudro', 'tea-garden': 'cha-bagan', church: 'mosjider-angina',
    'buddhist-monastery': 'mosjider-angina', 'lau-macha': 'uthan',
    'pigeon-house': 'uthan', 'duck-coop': 'pukur-par',
    'shallow-machine': 'dhan-khet', 'tong-ghar': 'cha-dokan',
    patkhet: 'dhan-khet', 'tal-gach': 'gramer-sokal', kashbon: 'kashbon',
    'shimul-tree': 'gramer-sokal', pukurghat: 'pukur-par',
    'fishing-pond': 'pukur-par'
  };
  function ambienceForScene(sc) {
    if (!sc) return 'gramer-sokal';
    var text = normalizeSpelling((sc.narration || '') + ' '
      + (sc.dialogue || []).map(function (d) { return d.text; }).join(' ')
      + ' ' + (sc._desc || ''));
    if (/বৃষ্টি|ঝুম/.test(text)) {
      return /টিনের চাল/.test(text) ? 'tiner-chal-brishti' : 'brishti';
    }
    if (/ঝড়/.test(text)) return 'jhor';
    if (/কোকিল/.test(text)) return 'kokil';
    if (/ভূত|ভুতুড়ে/.test(text) && !/বিশ্বাস করি না|বিশ্বাস করে না|ভূত নেই/.test(text)) return 'bhuture-bari';
    if (/ঈদ/.test(text)) return 'eider-sokal';
    if (/শীতের সকাল|কুয়াশা/.test(text)) return 'shiter-sokal';
    if (/গরমের দুপুর|প্রখর রোদ/.test(text)) return 'goromer-dupur';
    if (/সন্ধ্যা/.test(text) && /মসজিদ|আজান/.test(text)) return 'sondhyar-shanto';
    if (/মাছের বাজার/.test(text)) return 'macher-bazar';
    if (/রিকশা/.test(text)) return 'rickshaw';
    if (/ট্রেন|স্টেশন/.test(text)) return 'train';
    if (/নৌকা/.test(text)) return 'nouka';
    if (/মেলা/.test(text)) return 'mela';
    if (sc.timeOfDay === 'night'
      && ['village-home-exterior', 'field', 'forest', 'river'].indexOf(sc.set) >= 0) {
      return 'rater-jhijhi';
    }
    return SET_AMBIENCE[sc.set] || 'gramer-sokal';
  }
  function autoPlaceAmbience(scenes) {
    var n = 0;
    (scenes || []).forEach(function (sc) {
      sc.ambience = ambienceForScene(sc);
      n++;
    });
    return n;
  }

  /* synth: one ambience loop buffer (seconds, loopable-ish) */
  function renderAmbienceBuffer(id, seconds) {
    var amb = ambienceById(id);
    if (!amb) return Promise.resolve(null);
    var sr = 44100;
    var dur = Math.max(1, Math.min(65, seconds || 8));
    var off = new OfflineAudioContext(1, Math.ceil(sr * dur), sr);
    var master = off.createGain(); master.gain.value = 0.9; master.connect(off.destination);
    var rnd = seeded(id.length * 131 + id.charCodeAt(0) * 17 + 7);
    /* filtered noise bed */
    if (amb.noise > 0) {
      var len = Math.ceil(sr * dur);
      var buf = off.createBuffer(1, len, sr);
      var d = buf.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) {
        var white = rnd() * 2 - 1;
        last = last * 0.72 + white * 0.28; /* soften */
        d[i] = last * 1.6;
      }
      var src = off.createBufferSource(); src.buffer = buf;
      var filt = off.createBiquadFilter();
      filt.type = amb.kind === 'rain' ? 'highpass' : 'lowpass';
      filt.frequency.value = amb.noiseFreq;
      var ng = off.createGain(); ng.gain.value = amb.noise;
      /* slow swell for waves/wind/water */
      if (['waves', 'wind', 'water'].indexOf(amb.kind) >= 0) {
        var lfo = off.createOscillator(); lfo.frequency.value = amb.kind === 'waves' ? 0.12 : 0.07;
        var lfoG = off.createGain(); lfoG.gain.value = amb.noise * 0.55;
        lfo.connect(lfoG); lfoG.connect(ng.gain);
        lfo.start(0); lfo.stop(dur);
      }
      src.connect(filt); filt.connect(ng); ng.connect(master);
      src.start(0);
    }
    function tone(type, f0, f1, t0, t1, peak) {
      if (t0 >= dur) return;
      var o = off.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(Math.max(30, f0), t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), Math.max(t0 + 0.02, t1));
      var g = off.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.05, (t1 - t0) / 3));
      g.gain.exponentialRampToValueAtTime(0.0008, t1);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t1 + 0.05);
    }
    var t, k;
    if (amb.kind === 'chirp') {
      for (t = 0.2; t < dur - 0.4; t += 0.5 + rnd() * 1.6 / Math.max(0.2, amb.density)) {
        var f = amb.base * (0.85 + rnd() * 0.4);
        tone('sine', f, f * (1.15 + rnd() * 0.25), t, t + 0.16, 0.055);
        if (rnd() > 0.5) tone('sine', f * 1.1, f * 0.95, t + 0.2, t + 0.34, 0.04);
      }
    } else if (amb.kind === 'kokil') {
      for (t = 0.6; t < dur - 1; t += 2.4 + rnd() * 2) {
        tone('sine', amb.base, amb.base * 1.02, t, t + 0.28, 0.09);
        tone('sine', amb.base * 1.26, amb.base * 1.28, t + 0.38, t + 0.72, 0.09);
      }
    } else if (amb.kind === 'cricket') {
      for (t = 0; t < dur; t += 0.14) {
        if (rnd() > amb.density) continue;
        tone('sine', amb.base * (0.95 + rnd() * 0.1), amb.base, t, t + 0.07, 0.028);
      }
    } else if (amb.kind === 'murmur') {
      for (t = 0.1; t < dur - 0.3; t += 0.18 + rnd() * 0.5 / Math.max(0.2, amb.density)) {
        var mf = amb.base * (0.8 + rnd() * 0.9);
        tone('triangle', mf, mf * (0.9 + rnd() * 0.25), t, t + 0.16 + rnd() * 0.14, 0.035);
      }
    } else if (amb.kind === 'bell') {
      for (t = 0.4; t < dur - 0.5; t += 0.9 + rnd() * 1.8) {
        tone('sine', amb.base, amb.base, t, t + 0.4, 0.07);
        tone('sine', amb.base * 1.5, amb.base * 1.5, t, t + 0.25, 0.03);
      }
    } else if (amb.kind === 'beep') {
      for (t = 0.5; t < dur - 0.3; t += 1.1 + rnd() * 0.8) {
        tone('sine', amb.base, amb.base, t, t + 0.12, 0.045);
      }
    } else if (amb.kind === 'train') {
      for (t = 0; t < dur; t += 0.42) {
        tone('sine', amb.base * 1.6, amb.base, t, t + 0.14, 0.16);
        tone('sine', amb.base * 1.6, amb.base, t + 0.18, t + 0.32, 0.13);
      }
    } else if (amb.kind === 'traffic') {
      for (t = 0.3; t < dur - 1; t += 1.4 + rnd() * 2.2) {
        tone('sawtooth', amb.base * (1 + rnd()), amb.base * 1.4, t, t + 0.7, 0.028);
        if (rnd() > 0.55) tone('square', 420 + rnd() * 160, 420, t + 0.2, t + 0.42, 0.022);
      }
    } else if (amb.kind === 'calm' || amb.kind === 'wind') {
      for (t = 0.8; t < dur - 1.2; t += 2.6 + rnd() * 2.4) {
        tone('sine', amb.base, amb.base * 1.01, t, t + 1.1, 0.03);
      }
    } else if (amb.kind === 'water') {
      for (t = 0.4; t < dur - 0.4; t += 0.7 + rnd() * 1.2) {
        tone('sine', 500 + rnd() * 500, 300 + rnd() * 200, t, t + 0.18, 0.025);
      }
    }
    /* gentle fade in/out so loops do not click */
    master.gain.setValueAtTime(0, 0);
    master.gain.linearRampToValueAtTime(0.9, Math.min(0.6, dur / 4));
    master.gain.setValueAtTime(0.9, Math.max(0, dur - Math.min(0.6, dur / 4)));
    master.gain.linearRampToValueAtTime(0, dur);
    return off.startRendering();
  }
  function renderMusicMoodBuffer(id, seconds) {
    var track = musicMoodById(id);
    if (!track) return Promise.resolve(null);
    var sr = 44100;
    var dur = Math.max(1, Math.min(65, seconds || 8));
    var off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    var master = off.createGain(); master.gain.value = 0.5; master.connect(off.destination);
    var step = track.tempo;
    var totalSteps = Math.ceil(dur / step);
    for (var i = 0; i < totalSteps; i++) {
      var t = i * step;
      var freq = track.notes[i % track.notes.length];
      var osc = off.createOscillator();
      osc.type = track.wave; osc.frequency.value = freq;
      var g = off.createGain();
      var peak = track.mood === 'pad' ? 0.16 : 0.22;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + Math.min(0.08, step * 0.3));
      g.gain.exponentialRampToValueAtTime(0.001, t + step * (track.mood === 'pad' ? 1.8 : 0.95));
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + step * 2);
      if (i % 4 === 0) {
        var bass = off.createOscillator();
        bass.type = 'sine'; bass.frequency.value = track.notes[0] / 2;
        var bg = off.createGain();
        bg.gain.setValueAtTime(0.14, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + step * 3.6);
        bass.connect(bg); bg.connect(master);
        bass.start(t); bass.stop(t + step * 4);
      }
      if (track.mood === 'beat' && i % 2 === 0) {
        var kick = off.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(140, t);
        kick.frequency.exponentialRampToValueAtTime(50, t + 0.14);
        var kg = off.createGain();
        kg.gain.setValueAtTime(0.35, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        kick.connect(kg); kg.connect(master);
        kick.start(t); kick.stop(t + 0.2);
      }
    }
    return off.startRendering();
  }

  /* ================= character roles / animals / ghosts (G) ============= */
  /* [regex, key, display name, archetype name in cs2-data, outfit, kind,
      ageStage, bagType] — order matters: specific before generic. */
  var ROLE_DEFS = [
    [/ছোট ভাই/, 'choto-bhai', 'ছোট ভাই', 'টুনটুন', 'tshirt-pants', 'human', 2, null],
    [/বড় ভাই/, 'boro-bhai', 'বড় ভাই', 'বড় ভাই', 'shirt-pants', 'human', 3, null],
    [/ছোট বোন/, 'choto-bon', 'ছোট বোন', 'মিম', 'frock', 'human', 2, null],
    [/বড় বোন/, 'boro-bon', 'বড় বোন', 'বড় বোন', 'salwar-kameez', 'human', 3, null],
    [/পেতনি|পেত্নী/, 'petni', 'পেতনি', 'পেতনি', 'sari', 'petni', 4, null],
    [/মেছো ভূত/, 'mecho', 'মেছো ভূত', 'মেছো ভূত', 'panjabi', 'mecho-ghost', 4, null],
    [/পুকুরের ভূত|পুকুর ভূত/, 'pukur-ghost', 'পুকুরের ভূত', 'পুকুরের ভূত', 'panjabi', 'pukur-ghost', 4, null],
    [/গেছো ভূত/, 'gecho', 'গেছো ভূত', 'গেছো ভূত', 'panjabi', 'gecho-ghost', 4, null],
    [/বাড়ির ভূত/, 'bari-ghost', 'বাড়ির ভূত', 'বাড়ির ভূত', 'panjabi', 'bari-ghost', 4, null],
    [/বাচ্চা ভূত/, 'bachcha-ghost', 'বাচ্চা ভূত', 'বাচ্চা ভূত', 'tshirt-pants', 'bachcha-ghost', 1, null],
    [/শ্মশানের ভূত/, 'shoshan-ghost', 'শ্মশানের ভূত', 'শ্মশানের ভূত', 'panjabi', 'shoshan-ghost', 4, null],
    [/কঙ্কাল/, 'kankal', 'কঙ্কাল', 'কঙ্কাল', 'panjabi', 'kankal', 4, null],
    [/ব্রহ্মদৈত্য/, 'brahmaditya', 'ব্রহ্মদৈত্য', 'ব্রহ্মদৈত্য', 'panjabi-topi', 'brahmaditya', 6, null],
    [/ভূত/, 'ghost', 'ভূত', 'বাড়ির ভূত', 'panjabi', 'bari-ghost', 4, null],
    [/সার্জন/, 'surgeon', 'সার্জন', 'সার্জন ডাক্তার', 'surgeon', 'human', 4, null],
    [/নার্স/, 'nurse', 'নার্স', 'নার্স সিস্টার', 'nurse', 'human', 4, null],
    [/রোগী/, 'patient', 'রোগী', 'রোগী (বিছানায়)', 'patient', 'human', 4, null],
    [/ফার্মাসিস্ট/, 'pharmacist', 'ফার্মাসিস্ট', 'ফার্মাসিস্ট', 'doctor-coat', 'human', 4, null],
    [/ডাক্তার/, 'doctor', 'ডাক্তার', 'ডাক্তার সাহেব', 'doctor-coat', 'human', 4, 'doctor'],
    [/রাজকন্যা/, 'princess', 'রাজকন্যা', 'রাজকন্যা ফুল', 'princess', 'human', 3, null],
    [/রাজপুত্র/, 'prince', 'রাজপুত্র', 'রাজপুত্র', 'panjabi', 'human', 3, null],
    [/রানী/, 'queen', 'রানী', 'রানী মা', 'queen', 'human', 4, null],
    [/রাজা/, 'king', 'রাজা', 'রাজা মশাই', 'king', 'human', 5, null],
    [/পরী/, 'fairy', 'পরী', 'পরী রানী', 'fairy', 'human', 3, null],
    [/জাদুকর/, 'wizard', 'জাদুকর', 'জাদুকর দাদু', 'wizard', 'human', 6, null],
    [/পাইলট/, 'pilot', 'পাইলট', 'পাইলট', 'pilot', 'human', 4, null],
    [/মুয়াজ্জিন/, 'muazzin', 'মুয়াজ্জিন', 'মুয়াজ্জিন সাহেব', 'muazzin', 'human', 4, null],
    [/হাফেজ/, 'hafez', 'হাফেজ', 'হাফেজ সাহেব', 'hafez', 'human', 3, null],
    [/ইমাম/, 'imam', 'ইমাম সাহেব', 'ইমাম সাহেব', 'panjabi-topi', 'human', 5, null],
    [/কনে/, 'kone', 'কনে', 'কনে', 'kone-lal-shari', 'human', 3, null],
    [/বর(?![্য])/, 'bor', 'বর', 'বর', 'bor-pagri', 'human', 3, null],
    [/কাজী/, 'kazi', 'কাজী সাহেব', 'কাজী সাহেব', 'panjabi-topi', 'human', 5, null],
    [/ঘটক/, 'ghotok', 'ঘটক', 'ঘটক', 'panjabi', 'human', 5, null],
    [/ট্রাফিক পুলিশ/, 'traffic', 'ট্রাফিক পুলিশ', 'ট্রাফিক পুলিশ', 'traffic-police', 'human', 4, null],
    [/পুলিশ/, 'police', 'পুলিশ', 'পুলিশ কনস্টেবল', 'police', 'human', 4, null],
    [/ডাকপিয়ন|পোস্টম্যান/, 'postman', 'ডাকপিয়ন', 'ডাকপিয়ন', 'postman', 'human', 4, 'postman'],
    [/ফায়ার সার্ভিস|দমকল/, 'firefighter', 'ফায়ার সার্ভিস কর্মী', 'ফায়ার সার্ভিস কর্মী', 'firefighter', 'human', 4, null],
    [/মুক্তিযোদ্ধা/, 'freedom', 'মুক্তিযোদ্ধা', 'মুক্তিযোদ্ধা', 'freedom-fighter', 'human', 3, null],
    [/গোয়েন্দা/, 'detective', 'গোয়েন্দা', 'গোয়েন্দা', 'detective', 'human', 4, null],
    [/ক্রিকেটার/, 'cricketer', 'ক্রিকেটার', 'ক্রিকেটার', 'player', 'human', 3, null],
    [/ফুটবলার/, 'footballer', 'ফুটবলার', 'ফুটবলার', 'player', 'human', 3, null],
    [/খেলোয়াড়/, 'player', 'খেলোয়াড়', 'ক্রিকেটার', 'player', 'human', 3, null],
    [/শিক্ষিকা/, 'teacher-f', 'শিক্ষিকা', 'শিক্ষিকা', 'hijab', 'human', 4, null],
    [/শিক্ষক|স্যার|ম্যাডাম/, 'teacher', 'শিক্ষক', 'শিক্ষক', 'shirt-pants', 'human', 4, null],
    [/ছাত্রী/, 'student-f', 'ছাত্রী', 'ছাত্রী ফাতিমা', 'hijab', 'human', 2, 'school'],
    [/ছাত্র/, 'student', 'ছাত্র', 'ছাত্র আরিফ', 'school-uniform', 'human', 2, 'school'],
    [/কৃষক|কৃষাণী/, 'farmer', 'কৃষক', 'কৃষক কাকা', 'farmer', 'human', 4, null],
    [/রাখাল/, 'rakhal', 'রাখাল', 'রাখাল ছেলে', 'rakhal', 'human', 2, null],
    [/গাছি/, 'gachi', 'গাছি', 'গাছি', 'gachi', 'human', 4, null],
    [/জেলে/, 'fisherman', 'জেলে', 'জেলে ভাই', 'farmer', 'human', 4, null],
    [/মাঝি/, 'majhi', 'মাঝি', 'মাঝি', 'farmer', 'human', 4, null],
    [/রিকশাওয়ালা/, 'rickshaw', 'রিকশাওয়ালা', 'রিকশাওয়ালা', 'shirt-pants', 'human', 4, null],
    [/দোকানদার/, 'shopkeeper', 'দোকানদার', 'দোকানদার', 'panjabi', 'human', 4, null],
    [/ড্রাইভার/, 'driver', 'ড্রাইভার', 'ড্রাইভার', 'shirt-pants', 'human', 4, null],
    [/বিজ্ঞানী/, 'scientist', 'বিজ্ঞানী', 'বিজ্ঞানী', 'doctor-coat', 'human', 4, null],
    [/নভোচারী/, 'astronaut', 'নভোচারী', 'নভোচারী', 'shirt-pants', 'human', 4, null],
    [/রোবট/, 'robot', 'রোবট', 'রোবট বন্ধু', 'shirt-pants', 'human', 4, null],
    [/দাদি|দাদী/, 'dadi', 'দাদি', 'দাদি', 'hijab', 'human', 6, null],
    [/দাদা/, 'dada', 'দাদা', 'দাদা', 'panjabi-topi', 'human', 6, null],
    [/নানি|নানী/, 'nani', 'নানি', 'দাদি', 'hijab', 'human', 6, null],
    [/নানা/, 'nana', 'নানা', 'দাদা', 'panjabi-topi', 'human', 6, null],
    [/চাচি|চাচী/, 'chachi', 'চাচি', 'খালা', 'sari', 'human', 4, null],
    [/চাচা/, 'chacha', 'চাচা', 'চাচা', 'panjabi', 'human', 4, null],
    [/খালা/, 'khala', 'খালা', 'খালা', 'sari', 'human', 4, null],
    [/ফুপু/, 'fupu', 'ফুপু', 'খালা', 'hijab', 'human', 4, null],
    [/মামি|মামী/, 'mami', 'মামি', 'খালা', 'sari', 'human', 4, null],
    [/মামা/, 'mama', 'মামা', 'চাচা', 'panjabi', 'human', 4, null],
    [/শ্বশুর/, 'shoshur', 'শ্বশুর', 'দাদা', 'panjabi-topi', 'human', 6, null],
    [/শাশুড়ি/, 'shashuri', 'শাশুড়ি', 'দাদি', 'hijab', 'human', 6, null],
    [/বাবা|আব্বু|আব্বা/, 'baba', 'বাবা', 'বাবা রফিক', 'panjabi-topi', 'human', 4, null],
    [/মা(?![নুষ])|আম্মু|আম্মা/, 'ma', 'মা', 'মা শিউলি', 'hijab', 'human', 4, null],
    [/বৃদ্ধা|বুড়ি|বুড়ী/, 'old-f', 'বৃদ্ধা', 'বুড়ি মা', 'sari', 'human', 6, null],
    [/বৃদ্ধ|বুড়ো/, 'old-m', 'বৃদ্ধ', 'মুরব্বি হাজী সাহেব', 'panjabi-topi', 'human', 6, null],
    [/শিশু|বাচ্চা|বাবু/, 'baby', 'শিশু', 'বাবু', 'tshirt-pants', 'human', 1, null],
    [/মেয়ে/, 'girl', 'মেয়ে', 'মিম', 'frock', 'human', 2, null],
    [/ছেলে/, 'boy', 'ছেলে', 'রাফি', 'panjabi-topi', 'human', 2, null],
    [/ভাই/, 'bhai', 'ভাই', 'বড় ভাই', 'shirt-pants', 'human', 3, null],
    [/বোন|আপু/, 'bon', 'বোন', 'বড় বোন', 'salwar-kameez', 'human', 3, null],
    [/স্বামী/, 'husband', 'স্বামী', 'বাবা রফিক', 'panjabi-topi', 'human', 4, null],
    [/স্ত্রী|বউ/, 'wife', 'স্ত্রী', 'মা শিউলি', 'hijab', 'human', 4, null],
    [/বন্ধু/, 'friend', 'বন্ধু', 'বরের বন্ধু', 'panjabi', 'human', 3, null],
    [/অতিথি|মেহমান/, 'guest', 'অতিথি', 'চাচা', 'panjabi', 'human', 4, null],
    [/প্রতিবেশী/, 'neighbour', 'প্রতিবেশী', 'খালা', 'sari', 'human', 4, null],
    [/মহিলা/, 'woman', 'মহিলা', 'পর্দানশীল মহিলা', 'burqa', 'human', 4, null],
    [/লোক|মানুষ/, 'man', 'লোক', 'ব্যবসায়ী', 'panjabi', 'human', 4, null]
  ];
  var ANIMAL_DEFS = [
    [/শিয়াল/, 'shiyal', 'শিয়াল', 'শিয়াল', 'shiyal'],
    [/সিংহ/, 'singho', 'সিংহ', 'সিংহ', 'singho'],
    [/খরগোশ/, 'khorgosh', 'খরগোশ', 'খরগোশ', 'khorgosh'],
    [/বানর/, 'banr', 'বানর', 'বানর', 'banr'],
    [/কচ্ছপ/, 'kochchop', 'কচ্ছপ', 'কচ্ছপ', 'kochchop'],
    [/কুমির/, 'kumir', 'কুমির', 'কুমির', 'kumir'],
    [/ভালুক/, 'valluk', 'ভালুক', 'ভালুক', 'valluk'],
    [/ইঁদুর/, 'idur', 'ইঁদুর', 'ইঁদুর', 'idur'],
    [/বাঘ/, 'bagh', 'বাঘ', 'বাঘ', 'bagh'],
    [/কাক/, 'kak', 'কাক', 'কাক', 'kak'],
    [/হাতি/, 'hati', 'হাতি', 'হাতি', 'hati'],
    [/বিড়াল/, 'cat', 'বিড়াল', 'বিড়াল মিনি', 'cat'],
    [/কুকুর/, 'dog', 'কুকুর', 'কুকুর টমি', 'dog'],
    [/টিয়া|দোয়েল|পাখি/, 'bird', 'পাখি', 'পাখি টিয়া', 'bird'],
    [/গরু/, 'cow', 'গরু', 'গরু লালি', 'cow'],
    [/ছাগল/, 'goat', 'ছাগল', 'ছাগল', 'goat'],
    [/মাছ/, 'fish', 'মাছ', 'মাছ রুই', 'fish'],
    [/হাঁস|মুরগি/, 'duck', 'হাঁস', 'পাখি টিয়া', 'bird']
  ];
  var GHOST_KEYS = ['petni', 'mecho', 'pukur-ghost', 'gecho', 'bari-ghost',
    'bachcha-ghost', 'shoshan-ghost', 'kankal', 'brahmaditya', 'ghost'];
  function archetypeByName(name) {
    var D = data();
    if (!D || !name) return null;
    var exact = D.CHARACTERS.filter(function (c) { return c.name === name; })[0];
    if (exact) return exact;
    return D.CHARACTERS.filter(function (c) {
      return c.name.indexOf(name) >= 0 || name.indexOf(c.name) >= 0;
    })[0] || null;
  }
  function isNegated(text, keywordRe) {
    var t = normalizeSpelling(text || '');
    if (!keywordRe.test(t)) return false;
    return /(না|নি|নেই|নয়|কখনো না|একদম না)\s*[।.!?]*$/.test(t.trim())
      || /(বিশ্বাস করি না|বিশ্বাস করে না|লেখেনি|দেয়নি|নেয়নি|আসেনি|যায়নি|খায়নি|দেখেনি|শোনেনি|নেই|ছিল না|হয়নি)/.test(t);
  }

  /* ================= story parser (A scene-first + G logic + L camera) ====
     Input: bracket script, plain Bangla story, scene-plan script, or a JSON
     plan ({scenes:[{set,time,lighting,camera,ambience,characters:[{name,
     position,outfit}],dialogue:[{speaker,text}],narration}]}).
     Output: scene objects the engine already understands, plus optional
     Phase 36 fields (mode/set2/device/props/lighting/room/wallDecor/
     ambience/sceneNo/poseNotes). Within one planned scene the set, light
     and clothes stay consistent across its shots; a new shot starts only
     when position/action/mode/age/place actually changes. */
  function parsePlanFields(desc) {
    /* "[দৃশ্য ১: জায়গা=চায়ের দোকান; সময়=বিকেল; আলো=বাল্ব; ক্যামেরা=static;
       শব্দ=চায়ের দোকান; কে কোথায়=রফি চেয়ারে বসা, শিউলি দাঁড়ানো; পোশাক=...]"
       or the plain "[দৃশ্য: চায়ের দোকান, বিকেল]" form. */
    var plan = { raw: String(desc || '') };
    var parts = String(desc || '').split(/[;；]/);
    var plain = [];
    parts.forEach(function (part) {
      var m = part.match(/^\s*([^=＝:：]{1,24})\s*[=＝]\s*(.+)$/);
      if (!m) { if (part.trim()) plain.push(part.trim()); return; }
      var k = m[1].trim(), v = m[2].trim();
      if (/জায়গা|স্থান|সেট|set|place/i.test(k)) plan.place = v;
      else if (/সময়|time/i.test(k)) plan.time = v;
      else if (/আলো|light/i.test(k)) plan.lightingText = v;
      else if (/ক্যামেরা|camera/i.test(k)) plan.cameraText = v;
      else if (/শব্দ|আবহ|ambience|sound/i.test(k)) plan.ambienceText = v;
      else if (/কে কোথায়|কে|চরিত্র|characters/i.test(k)) plan.who = v;
      else if (/পোশাক|outfit|clothes/i.test(k)) plan.clothes = v;
      else if (/ঘর|room/i.test(k)) plan.roomText = v;
      else if (/দেয়াল|wall/i.test(k)) plan.wallText = v;
      else if (/ধরন|mode/i.test(k)) plan.modeText = v;
      else plain.push(part.trim());
    });
    plan.plain = plain.join(', ');
    return plan;
  }
  function lightingFromText(text, tod) {
    var t = normalizeSpelling(text || '');
    if (/হারিকেন/.test(t)) return 'hurricane';
    if (/মোমবাতি|মোম/.test(t)) return 'candle';
    if (/টিউবলাইট|টিউব লাইট/.test(t)) return 'tube';
    if (/বাল্ব|বাতি জ্বল|লাইট জ্বল/.test(t)) return 'bulb';
    if (/অন্ধকার|আলো নেই|বাতি নিভ/.test(t)) return 'none';
    return 'auto';
  }
  function roomFromText(text) {
    var t = normalizeSpelling(text || '');
    if (/শোবার ঘর|বিছানা|শুয়ে|ঘুম/.test(t)) return { room: 'bedroom', furniture: 'bed' };
    if (/বসার ঘর|সোফা|ডাইনিং|খাবার টেবিল/.test(t)) return { room: 'living', furniture: 'dining' };
    if (/অফিসের ডেস্ক|কম্পিউটারের টেবিল|ডেস্ক/.test(t)) return { room: null, furniture: 'office-desk' };
    return { room: null, furniture: 'auto' };
  }
  function wallFromText(text) {
    var t = normalizeSpelling(text || '');
    if (/দেয়ালে ক্যালেন্ডার|ক্যালেন্ডার/.test(t)) return 'calendar';
    if (/দেয়ালে ছবি|ছবি টাঙানো/.test(t)) return 'photo';
    if (/দেয়াল ঘড়ি|ঘড়ি/.test(t)) return 'clock';
    if (/আয়না/.test(t)) return 'mirror';
    if (/তাক|শেলফ/.test(t)) return 'shelf';
    if (/খালি দেয়াল/.test(t)) return 'empty';
    return 'auto';
  }
  function expressionFromText(text) {
    var t = String(text || '');
    if (/হা হা|হাস|মজা|খুশি|দারুণ|বাহ|ধন্যবাদ|আলহামদুলিল্লাহ/.test(t)) return 'happy';
    if (/কাঁদ|দুঃখ|কষ্ট|আহারে|মন খারাপ|আফসোস|মাফ করে/.test(t)) return 'sad';
    if (/রাগ|থাম|চুপ|ধমক/.test(t)) return 'angry';
    if (/ওমা|অবাক|সত্যি\?|কীভাবে|হায়/.test(t)) return 'surprised';
    if (/[!！]/.test(t)) return 'happy';
    return 'neutral';
  }
  var ITEM_DEFS = [
    [/১০০০ টাকার নোট|1000 টাকার নোট|এক হাজার টাকা|১০০০ টাকা|1000 টাকা/, 'note-1000'],
    [/৫০০ টাকার নোট|500 টাকার নোট|পাঁচশ টাকা|৫০০ টাকা|500 টাকা/, 'note-500'],
    [/২০০ টাকার নোট|200 টাকার নোট|দুইশ টাকা|২০০ টাকা|200 টাকা/, 'note-200'],
    [/১০০ টাকার নোট|100 টাকার নোট|একশ টাকা|১০০ টাকা|100 টাকা/, 'note-100'],
    [/৫০ টাকার নোট|50 টাকার নোট|পঞ্চাশ টাকা|৫০ টাকা|50 টাকা/, 'note-50'],
    [/২০ টাকার নোট|20 টাকার নোট|বিশ টাকা|২০ টাকা|20 টাকা/, 'note-20'],
    [/১০ টাকার নোট|10 টাকার নোট|দশ টাকা|১০ টাকা|10 টাকা/, 'note-10'],
    [/৫ টাকার নোট|5 টাকার নোট|পাঁচ টাকা|৫ টাকা|5 টাকা/, 'note-5'],
    [/২ টাকার নোট|2 টাকার নোট|দুই টাকা|২ টাকা|2 টাকা/, 'note-2'],
    [/টাকার বান্ডিল|বান্ডিল/, 'money-bundle'],
    [/টাকার স্তূপ|টাকার পাহাড়/, 'money-stack'],
    [/খুচরা পয়সা|পয়সা|কয়েন/, 'coins'],
    [/মানিব্যাগ/, 'wallet'],
    [/সিন্দুক/, 'sinduk'],
    [/মাটির ব্যাংক.*আম|আম ব্যাংক/, 'matir-bank-aam'],
    [/মাটির ব্যাংক.*মুরগি/, 'matir-bank-murgi'],
    [/মাটির ব্যাংক.*হাতি/, 'matir-bank-hati'],
    [/মাটির ব্যাংক.*মাছ/, 'matir-bank-mach'],
    [/ভাঙা মাটির ব্যাংক|ব্যাংক ভেঙে/, 'broken-bank'],
    [/মাটির ব্যাংক/, 'matir-bank'],
    [/পানির গ্লাস|গ্লাস/, 'water-glass'],
    [/উপহার|গিফট/, 'gift'],
    [/চকলেট/, 'chocolate'],
    [/পুতুল/, 'doll'],
    [/চুড়ি/, 'bangles'],
    [/চিঠি/, 'letter'],
    [/জামা|কাপড়|শাড়ি|পাঞ্জাবি/, 'clothes'],
    [/রেডিও/, 'radio'],
    [/টিভি/, 'tv'],
    [/মাইক/, 'mic'],
    [/মোবাইল|ফোন/, 'phone'],
    [/বঁড়শি|ছিপ/, 'fishing-rod'],
    [/টাকা/, 'note-100']
  ];
  function itemFromText(text) {
    var t = normalizeSpelling(text || '');
    for (var i = 0; i < ITEM_DEFS.length; i++) {
      if (ITEM_DEFS[i][0].test(t)) return ITEM_DEFS[i][1];
    }
    return null;
  }

  function parseStory(script, opts) {
    opts = opts || {};
    var cast = opts.cast || [];
    var myChars = opts.myChars || [];
    var defaultSet = opts.defaultSet || 'village-home-interior';
    var rawScript = String(script || '');

    /* ---- JSON plan answer ---- */
    var jsonScenes = null;
    var trimmed = rawScript.trim().replace(/```(?:json)?/gi, '').trim();
    if (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') {
      try {
        var parsed = JSON.parse(trimmed.slice(trimmed.indexOf(trimmed.charAt(0)),
          trimmed.lastIndexOf(trimmed.charAt(0) === '{' ? '}' : ']') + 1));
        var arr = Array.isArray(parsed) ? parsed : parsed.scenes;
        if (Array.isArray(arr) && arr.length) jsonScenes = arr;
      } catch (e) { jsonScenes = null; }
    }
    if (jsonScenes) {
      return jsonScenes.map(function (js, idx) {
        return sceneFromPlanObject(js, idx, cast, myChars, defaultSet);
      });
    }

    /* ---- character registry (identity persists across scenes) ---- */
    var registry = {};   /* key -> template character state */
    var regOrder = [];
    var palette = (engine() && engine().PALETTE) || ['#0d9488', '#db2777', '#f59e0b'];
    function baseFromArchetype(archName, fallback) {
      var arch = archetypeByName(archName);
      var base = arch ? clone(arch) : {};
      var out = {
        name: fallback.name, outfit: fallback.outfit || base.outfit || 'panjabi-topi',
        age: base.age || (fallback.ageStage != null && fallback.ageStage <= 2 ? 'child'
          : fallback.ageStage != null && fallback.ageStage >= 6 ? 'elder' : 'adult'),
        skinKey: base.skinKey || base.skin || 'medium',
        hair: base.hair || 'short', beard: !!base.beard, glasses: !!base.glasses,
        cap: !!base.cap, kind: fallback.kind || base.kind || 'human',
        color: base.color || palette[regOrder.length % palette.length],
        scale: typeof base.scale === 'number' ? base.scale : 1
      };
      if (base.accessories) out.accessories = clone(base.accessories);
      if (base.color2) out.color2 = base.color2;
      if (base.hairColor) out.hairColor = base.hairColor;
      /* Phase 40: keep the archetype's character-art fields */
      ['faceShape', 'eyeStyle', 'noseStyle', 'mouthStyle', 'browStyle',
        'hairStyle', 'beardStyle', 'headwear', 'headwearColor', 'outfitColors',
        'pattern', 'glassesStyle', 'accessoriesList', 'build', 'height',
        'heightScale', 'proportion', 'ageGroup', 'gender'].forEach(function (k) {
        if (base[k] != null) out[k] = clone(base[k]);
      });
      if (fallback.ageStage != null) out.ageStage = fallback.ageStage;
      else if (base.ageStage != null) out.ageStage = base.ageStage;
      if (fallback.bagType) {
        out.accessories = out.accessories || {};
        out.accessories.bagType = fallback.bagType;
      }
      return out;
    }
    function ensureChar(key, spec) {
      if (registry[key]) {
        if (spec && spec.name && registry[key].name === key) registry[key].name = spec.name;
        return registry[key];
      }
      var ch = baseFromArchetype(spec.arch, spec);
      ch.name = spec.name;
      ch.position = spec.position || 'stand';
      ch.action = 'idle';
      ch.handItem = null;
      ch.expression = 'neutral';
      registry[key] = ch;
      regOrder.push(key);
      return ch;
    }
    function castKeyForName(name) {
      var n = normalizeSpelling(String(name || '')).trim();
      if (!n) return null;
      var pools = cast.concat(myChars);
      for (var i = 0; i < pools.length; i++) {
        var cn = normalizeSpelling(pools[i].name || '');
        if (cn === n) return { key: 'cast:' + cn, char: pools[i] };
      }
      for (var j = 0; j < pools.length; j++) {
        var cn2 = normalizeSpelling(pools[j].name || '');
        var tokens = cn2.split(/\s+/);
        if (tokens.indexOf(n) >= 0 || cn2.indexOf(n) >= 0) {
          return { key: 'cast:' + cn2, char: pools[j] };
        }
      }
      return null;
    }
    function roleDefForName(name) {
      var n = normalizeSpelling(String(name || '')).trim();
      for (var i = 0; i < ANIMAL_DEFS.length; i++) {
        if (ANIMAL_DEFS[i][0].test(n)) {
          return { key: 'animal:' + ANIMAL_DEFS[i][1], name: n, arch: ANIMAL_DEFS[i][3],
            outfit: 'panjabi', kind: ANIMAL_DEFS[i][4], ageStage: 4, animal: true };
        }
      }
      for (var j = 0; j < ROLE_DEFS.length; j++) {
        if (ROLE_DEFS[j][0].test(n)) {
          return { key: 'role:' + ROLE_DEFS[j][1], name: n, arch: ROLE_DEFS[j][3],
            outfit: ROLE_DEFS[j][4], kind: ROLE_DEFS[j][5], ageStage: ROLE_DEFS[j][6],
            bagType: ROLE_DEFS[j][7] };
        }
      }
      return null;
    }
    /* Resolve a speaker/addressed name to a registry key, creating the
       character if needed. Ordinary বাবা/মা never become king/ghost: role
       matching is exact-keyword only. */
    function resolveName(name, contextText) {
      var aliasName = String(name || '').trim();
      if (aliasName === 'দাদা' && registry['role:boro-bhai']) return 'role:boro-bhai';
      if ((aliasName === 'দিদি' || aliasName === 'আপা') && registry['role:boro-bon']) return 'role:boro-bon';
      var n = normalizeSpelling(String(name || '')).trim()
        .replace(/^(জনাব|মিসেস|মিস্টার)\s+/, '');
      if (!n) return null;
      if (/^(কথক|বর্ণনাকারী|narrator)$/i.test(n)) return null;
      var castHit = castKeyForName(n);
      if (castHit) {
        if (!registry[castHit.key]) {
          var c = clone(castHit.char);
          c.name = castHit.char.name;
          c.position = c.position || 'stand';
          c.action = 'idle'; c.handItem = c.handItem || null;
          c.expression = 'neutral';
          if (c.ageStage == null && c.age === 'child') c.ageStage = 1;
          if (c.ageStage == null && c.age === 'elder') c.ageStage = 6;
          registry[castHit.key] = c;
          regOrder.push(castHit.key);
        }
        return castHit.key;
      }
      var role = roleDefForName(n);
      if (role) { ensureChar(role.key, role); return role.key; }
      var key = 'name:' + n;
      ensureChar(key, { name: n, arch: n, outfit: guessOutfit(n, contextText),
        kind: 'human', ageStage: 4 });
      return key;
    }
    function guessOutfit(name, contextText) {
      var t = normalizeSpelling((contextText || '') + ' ' + name);
      if (/নিকাব/.test(t)) return 'burqa-niqab';
      if (/বোরকা/.test(t)) return 'burqa';
      if (/হিজাব|আপু|খালা|ফুপু|মামি|চাচি|দাদি|নানি|শাশুড়ি/.test(t)) return 'hijab';
      if (/(শিউলি|ফাতিমা|নুসরাত|আয়েশা|মরিয়ম|রোকেয়া|সালমা|হালিমা|জোহরা|আমেনা|খাদিজা|রাবেয়া|শারমিন|তানিয়া|রিয়া|মিম|পাখি)/.test(name)) return 'hijab';
      return 'panjabi-topi';
    }

    /* Find people/animals mentioned in a NARRATION line (never used on
       dialogue text, so names/places inside speech spawn nobody). */
    function findMentioned(text) {
      var t = normalizeSpelling(text || '');
      /* places that must spawn nobody */
      var work = t
        .replace(/নানার বাড়ি|নানাবাড়ি|শ্বশুর বাড়ি|শ্বশুরবাড়ি|বাবার বাড়ি|মায়ের বাড়ি|দাদার বাড়ি|খালার বাড়ি|মামার বাড়ি/g, ' বাড়ি ')
        .replace(/মায়ের কাছে|বাবার কাছে/g, ' কাছে ');
      var found = []; /* {key, at} */
      var seen = {};
      function add(key, at) {
        if (!key || seen[key]) return;
        seen[key] = true;
        found.push({ key: key, at: at == null ? 999 : at });
      }
      /* possessive parent: ডাক্তারের বাবা = father (ordinary), not a doctor */
      var poss = work.match(/(ডাক্তার|রাজা|রানী|শিক্ষক|পুলিশ|সার্জন|নার্স|পাইলট)(?:ের|র)\s+(বাবা|মা)/);
      if (poss) {
        add(resolveName(poss[2]), work.indexOf(poss[0]));
        work = work.replace(poss[0], ' ');
      }
      /* cast / my characters by name */
      cast.concat(myChars).forEach(function (c) {
        var cn = normalizeSpelling(c.name || '');
        var tokens = cn.split(/\s+/).filter(function (x) { return x.length > 1; });
        var at = work.indexOf(cn);
        if (at < 0) {
          for (var i = 0; i < tokens.length; i++) {
            var ti = work.indexOf(tokens[i]);
            if (ti >= 0) { at = ti; break; }
          }
        }
        if (at >= 0) add(resolveName(c.name), at);
      });
      /* animals */
      ANIMAL_DEFS.forEach(function (def) {
        var m = work.match(def[0]);
        if (m) {
          var key = 'animal:' + def[1];
          ensureChar(key, { name: def[2], arch: def[3], outfit: 'panjabi',
            kind: def[4], ageStage: 4 });
          add(key, work.indexOf(m[0]));
        }
      });
      /* roles (skip negated ghost: ভূতে বিশ্বাস করে না / ভূত নেই) */
      var ghostNegated = /ভূতে বিশ্বাস (করি|করে) না|ভূত নেই|ভূত বলে কিছু নেই|ভূত দেখেনি/.test(work);
      ROLE_DEFS.forEach(function (def) {
        var m = work.match(def[0]);
        if (!m) return;
        if (ghostNegated && GHOST_KEYS.indexOf(def[1]) >= 0) return;
        /* বর inside বরং/বড়, মা inside মানুষ/মাঠ already guarded by regex */
        var key = 'role:' + def[1];
        ensureChar(key, { name: def[2], arch: def[3], outfit: def[4],
          kind: def[5], ageStage: def[6], bagType: def[7] });
        add(key, work.indexOf(m[0]));
        /* consume the matched words: ছোট ভাই must not also spawn ভাই */
        work = work.replace(m[0], ' '.repeat(m[0].length));
      });
      found.sort(function (a, b) { return a.at - b.at; });
      return found.map(function (f) { return f.key; });
    }
    function isAnimalKey(key) { return key && key.indexOf('animal:') === 0; }
    function isHumanKey(key) {
      var ch = registry[key];
      return ch && (!ch.kind || ch.kind === 'human');
    }

    /* ---- split script into beats ---- */
    var beats = [];
    var sceneNoCounter = 0;
    rawScript.split(/\r?\n/).forEach(function (rawLine) {
      var line = rawLine.trim();
      if (!line) {
        if (opts.splitMode === 'para') beats.push({ type: 'para' });
        return;
      }
      var mScene = line.match(/^\[\s*(?:দৃশ্য|Scene)\s*([০-৯0-9]*)\s*[:：]\s*(.*?)\s*\]\s*(.*)$/i)
        || line.match(/^(?:দৃশ্য|Scene)\s*([০-৯0-9]+)\s*[:：-]\s*(.+)$/i);
      if (mScene) {
        sceneNoCounter++;
        var num = bnToNum(mScene[1]) || sceneNoCounter;
        beats.push({ type: 'scene', sceneNo: num, desc: mScene[2] || '',
          rest: mScene[3] || '' });
        if (mScene[3] && mScene[3].trim()) {
          beats.push({ type: 'narration', text: mScene[3].trim() });
        }
        return;
      }
      var mPlan = line.match(/^\[\s*(?:পরিকল্পনা|Plan)\s*[:：]\s*(.*?)\s*\]\s*$/i);
      if (mPlan) { beats.push({ type: 'plan', desc: mPlan[1] }); return; }
      var mChar = line.match(/^\[\s*(?:চরিত্র|Character)\s*[:：]\s*(.+?)\s*\]\s*(.+)$/i);
      if (mChar) {
        beats.push({ type: 'dialogue', speaker: mChar[1].trim(), text: mChar[2].trim() });
        return;
      }
      /* "রাফি বলল, ..." / "রাফি বললেন: “...”" / "মা জিজ্ঞেস করলেন, ..." */
      var norm = normalizeSpelling(line);
      var mSaid = norm.match(/^(.{1,28}?)\s+(বলল|বললেন|বললো|জিজ্ঞেস করল|জিজ্ঞেস করলেন|ডাকল|ডাকলেন|চিৎকার করে বলল|হেসে বলল|কেঁদে বলল|রেগে বলল)\s*[,，:：]?\s*[“"']?\s*(.+?)[”"']?\s*$/);
      if (mSaid && mSaid[3] && !/^(যে|তাকে|তাদের)/.test(mSaid[3])) {
        var spk = mSaid[1].replace(/^(তখন|তারপর|এরপর|হঠাৎ)\s+/, '').trim();
        if (spk && spk.split(/\s+/).length <= 3) {
          beats.push({ type: 'dialogue', speaker: spk, text: mSaid[3].trim() });
          return;
        }
      }
      /* quoted speech with speaker after: "“...” রাফি বলল।" */
      var mQuote = norm.match(/^[“"](.+?)[”"]\s*[-—]?\s*(.{1,24}?)\s+(বলল|বললেন|জিজ্ঞেস করল|জিজ্ঞেস করলেন)\s*।?$/);
      if (mQuote) {
        beats.push({ type: 'dialogue', speaker: mQuote[2].trim(), text: mQuote[1].trim() });
        return;
      }
      /* "নাম: কথা" — only when the name looks like a person (short, no
         label words), so Title:/জায়গা: lines stay narration/plan. */
      var mColon = line.match(/^([^:：\[\]]{1,30})\s*[:：]\s*(.+)$/);
      if (mColon) {
        var nm = normalizeSpelling(mColon[1]).trim();
        var labelWord = /^(জায়গা|স্থান|সময়|আলো|ক্যামেরা|শব্দ|আবহ|পোশাক|কে কোথায়|ঘর|দেয়াল|ধরন|title|description|tags|caption|শিরোনাম|বর্ণনা)$/i.test(nm);
        if (labelWord) {
          beats.push({ type: 'plan', desc: mColon[1] + '=' + mColon[2] });
          return;
        }
        var known = castKeyForName(nm) || roleDefForName(nm);
        if (known || (nm.split(/\s+/).length <= 2 && !/[।.!?]$/.test(nm)
          && mColon[2].trim().length > 1 && !/^https?$/i.test(nm))) {
          beats.push({ type: 'dialogue', speaker: nm, text: mColon[2].trim() });
          return;
        }
      }
      beats.push({ type: 'narration', text: line });
    });

    /* animal-only story? (animals mentioned, no human speaker/role) */
    var mentionedAll = [];
    beats.forEach(function (b) {
      if (b.type === 'narration') mentionedAll = mentionedAll.concat(findMentioned(b.text));
      if (b.type === 'dialogue') {
        var k = resolveName(b.speaker, b.text);
        if (k) mentionedAll.push(k);
      }
      if (b.type === 'scene') mentionedAll = mentionedAll.concat(findMentioned(b.desc));
    });
    var hasAnimal = mentionedAll.some(isAnimalKey);
    var hasHuman = mentionedAll.some(isHumanKey);
    var animalOnly = hasAnimal && !hasHuman;

    /* ---- build shots ---- */
    var scenes = [];
    var shot = null;
    var lastSubjectKey = null;
    var ageOffset = 0; /* বিশ বছর পর etc. applies from then on */
    function newShot(plan, sceneNo, inherit) {
      var base = inherit || {};
      var placeText = plan.place || plan.plain || '';
      var set = base.set || setFromText(placeText, defaultSet);
      if (plan.place || plan.plain) set = setFromText(placeText, set);
      var tod = base.timeOfDay || 'day';
      if (plan.time || plan.plain) tod = todFromText((plan.time || '') + ' ' + (plan.plain || ''), tod);
      var roomInfo = roomFromText(placeText + ' ' + (plan.roomText || ''));
      shot = {
        sceneNo: sceneNo, desc: plan.raw || base.desc || '',
        set: set, timeOfDay: tod,
        lighting: plan.lightingText ? lightingFromText(plan.lightingText, tod)
          : (base.lighting || lightingFromText(placeText, tod)),
        room: roomInfo.room || base.room || null,
        furniture: roomInfo.furniture !== 'auto' ? roomInfo.furniture
          : (base.furniture || 'auto'),
        wallDecor: plan.wallText ? wallFromText(plan.wallText)
          : (base.wallDecor || wallFromText(placeText)),
        camera: plan.cameraText ? cameraFromText(plan.cameraText)
          : (base.camera || cameraFromText(placeText)),
        mode: base.mode || 'normal', set2: base.set2 || null,
        device: base.device || 'radio',
        ambience: null, ambienceText: plan.ambienceText || base.ambienceText || '',
        present: (base.present || []).slice(),
        dialogue: [], narration: [], props: clone(base.props || []),
        poseNotes: [], plan: plan
      };
      if (plan.modeText) {
        if (/ফোন/.test(plan.modeText)) shot.mode = 'phone-split';
        else if (/স্মৃতি|মেঘ/.test(plan.modeText)) shot.mode = 'memory-cloud';
        else if (/রেডিও|টিভি|মাইক|যন্ত্র/.test(plan.modeText)) shot.mode = 'device-voice';
      }
      /* plan "কে কোথায়" + clothes */
      if (plan.who) applyWhoPlan(plan.who);
      if (plan.clothes) applyClothesPlan(plan.clothes);
      return shot;
    }
    function applyWhoPlan(whoText) {
      String(whoText).split(/[,，]/).forEach(function (part) {
        var p = normalizeSpelling(part).trim();
        if (!p) return;
        var keys = findMentioned(p);
        var key = keys[0] || resolveName(p.split(/\s+/)[0], p);
        if (!key) return;
        addPresent(key);
        applyPositionAction(key, p, true);
      });
    }
    function applyClothesPlan(clothesText) {
      var t = normalizeSpelling(clothesText);
      shot.present.forEach(function (key) {
        var ch = registry[key];
        if (!ch || ch.kind !== 'human') return;
        if (/নিকাব/.test(t) && /মা|মহিলা|স্ত্রী|বউ|মেয়ে|বোন/.test(ch.name + t)) ch.outfit = 'burqa-niqab';
        else if (/বোরকা/.test(t) && /মা|মহিলা|স্ত্রী|বউ|মেয়ে|বোন/.test(ch.name)) ch.outfit = 'burqa';
        else if (/হিজাব/.test(t) && /মা|মহিলা|স্ত্রী|বউ|মেয়ে|বোন|শিউলি/.test(ch.name)) ch.outfit = 'hijab';
        else if (/পাঞ্জাবি/.test(t) && /বাবা|রফিক|ছেলে|ভাই|দাদা/.test(ch.name)) ch.outfit = 'panjabi-topi';
      });
    }
    function addPresent(key) {
      if (key && shot.present.indexOf(key) < 0) shot.present.push(key);
    }
    function shotHasContent() {
      return shot && (shot.dialogue.length || shot.narration.length);
    }
    function splitShot() {
      if (!shotHasContent()) return;
      finalizeShot();
      var inherit = {
        set: shot.set, timeOfDay: shot.timeOfDay, lighting: shot.lighting,
        room: shot.room, furniture: shot.furniture, wallDecor: shot.wallDecor,
        camera: shot.camera, mode: shot.mode, set2: shot.set2, device: shot.device,
        present: shot.present.slice(), props: clone(shot.props),
        desc: shot.desc, ambienceText: shot.ambienceText
      };
      newShot({ raw: shot.desc }, shot.sceneNo, inherit);
    }
    /* position/action from a narration fragment for one character.
       Returns true when something changed (shot may need splitting). */
    function applyPositionAction(key, text, fromPlan) {
      var ch = registry[key];
      if (!ch) return false;
      var t = normalizeSpelling(text);
      var changed = false;
      function setPos(pos, action) {
        if (ch.position !== pos || (action && ch.action !== action)) changed = true;
        ch.position = pos;
        if (action) ch.action = action;
      }
      if (/কম্পিউটার|ল্যাপটপ|ডেস্কে বসে|টেবিলে বসে লিখ/.test(t)) {
        setPos('desk', 'idle');
        ch.handItem = null; /* computer work: no notebook in hand */
      } else if (/শুয়ে|শুয়ে আছে|ঘুমিয়ে|ঘুমাচ্ছে|বিছানায় শু/.test(t)) {
        setPos('lie-bed', 'lie');
      } else if (/বিছানায় বসে|খাটে বসে/.test(t)) {
        setPos('sit-bed', 'sit');
      } else if (/চেয়ারে বসে|চেয়ারে/.test(t) && /বস/.test(t)) {
        setPos('sit-chair', 'sit');
      } else if (/মেঝেতে বসে|মাটিতে বসে|পাটিতে বসে|জায়নামাজে বসে/.test(t)) {
        setPos('sit-floor', 'sit');
      } else if (/উঠে দাঁড়াল|উঠে দাঁড়িয়ে|দাঁড়িয়ে গেল/.test(t)) {
        setPos('stand', 'idle');
      } else if (/বসে আছে|বসে পড়ল|বসল|বসে/.test(t)) {
        setPos(shot && (shot.room === 'bedroom') ? 'sit-bed' : 'sit-chair', 'sit');
      } else if (/দাঁড়িয়ে আছে|দাঁড়িয়ে/.test(t)) {
        setPos('stand', ch.action === 'sit' || ch.action === 'lie' ? 'idle' : ch.action);
      }
      if (/দোয়া|মোনাজাত|হাত তুলে দোয়া/.test(t)) { ch.action = 'dua'; changed = true; }
      else if (/প্রণাম/.test(t)) { ch.action = 'pranam'; changed = true; }
      else if (/নমস্কার/.test(t)) { ch.action = 'namaskar'; changed = true; }
      else if (/মাছ ধর|বঁড়শি|ছিপ ফেল/.test(t)) {
        ch.action = 'fishing'; ch.handItem = 'fishing-rod'; changed = true;
        if (ch.position === 'stand') ch.position = 'sit-floor';
      } else if (/খেলছে|খেলতে|খেলা করছে/.test(t)) {
        ch.action = 'run'; /* play — active, never eating */ changed = true;
        ch.poseNote = 'খেলছে';
      } else if (/স্কুলে যাচ্ছে|স্কুলে যাবে|হেঁটে যাচ্ছে|হাঁটছে|যাচ্ছে|আসছে|ঢুকল|বের হলো|চলল/.test(t)) {
        if (ch.position !== 'stand') { ch.position = 'stand'; changed = true; }
        ch.action = 'walk'; changed = true;
      } else if (/দৌড়/.test(t)) { ch.action = 'run'; changed = true; }
      else if (/হাত নাড়|হাত নেড়ে/.test(t)) { ch.action = 'wave'; changed = true; }
      else if (/হাসছে|হেসে উঠল|হা হা/.test(t)) { ch.action = 'laugh'; changed = true; }
      else if (/ইশারা|দেখিয়ে দিল|আঙুল তুলে/.test(t)) { ch.action = 'point'; changed = true; }
      if (changed && shot) {
        shot.poseNotes.push(ch.name + ': ' + (POSITION_LABELS[ch.position] || ch.position)
          + ' / ' + (ACTION_LABELS[ch.action] || ch.action));
      }
      return changed;
    }
    function applyOutfitCues(key, text) {
      var ch = registry[key];
      if (!ch || ch.kind !== 'human') return;
      var t = normalizeSpelling(text);
      /* মা gets niqab/burqa ONLY when the story says so for her */
      if (/নিকাব পর|নিকাব পরে|নিকাব পরা/.test(t)) ch.outfit = 'burqa-niqab';
      else if (/বোরকা পর|বোরকা পরে|বোরকা পরা/.test(t)) ch.outfit = 'burqa';
      else if (/হিজাব পর|হিজাব পরে/.test(t)) ch.outfit = 'hijab';
      else if (/শাড়ি পর|শাড়ি পরে/.test(t)) ch.outfit = 'sari';
      else if (/পাঞ্জাবি পর|পাঞ্জাবি পরে/.test(t)) ch.outfit = 'panjabi-topi';
      else if (/স্কুলের পোশাক|ইউনিফর্ম/.test(t)) ch.outfit = 'school-uniform';
      /* role-fitting bags only */
      ch.accessories = ch.accessories || {};
      if (/স্কুলে যাচ্ছে|স্কুলের ব্যাগ/.test(t) && (ch.ageStage <= 2 || /ছাত্র|ছেলে|মেয়ে/.test(ch.name))) {
        ch.accessories.bagType = 'school';
      } else if (/বাজারের ব্যাগ|বাজার করে/.test(t)) ch.accessories.bagType = 'bazar';
      else if (/অফিসের ব্যাগ/.test(t)) ch.accessories.bagType = 'office';
      /* doctor's father must not carry a doctor bag: only the doctor does */
      if (ch.accessories.bagType === 'doctor' && key !== 'role:doctor'
        && key !== 'role:surgeon' && ch.outfit !== 'doctor-coat') {
        delete ch.accessories.bagType;
      }
    }
    function finalizeShot() {
      if (!shot) return;
      if (!shot.dialogue.length && !shot.narration.length) return;
      var present = shot.present.slice();
      /* speakers/addressed first, cap 5 (engine limit) */
      var speakerKeys = [];
      shot.dialogue.forEach(function (d) {
        var k = resolveName(d.speaker, d.text);
        if (k && speakerKeys.indexOf(k) < 0) speakerKeys.push(k);
        if (d.addressed) {
          var ak = resolveName(d.addressed, d.text);
          if (ak && present.indexOf(ak) < 0) present.push(ak);
        }
      });
      speakerKeys.forEach(function (k) {
        if (present.indexOf(k) < 0) present.unshift(k);
      });
      if (!present.length) {
        if (animalOnly) {
          present = mentionedAll.filter(isAnimalKey).slice(0, 3);
        } else if (cast.length) {
          present = cast.slice(0, 2).map(function (c) { return resolveName(c.name); })
            .filter(Boolean);
        } else {
          present = [resolveName('রফিক'), resolveName('শিউলি')].filter(Boolean);
        }
      }
      present = present.slice(0, 5);
      var chars = present.map(function (key, i) {
        var tpl = registry[key];
        var ch = clone(tpl);
        delete ch.poseNote;
        ch.name = tpl.name;
        var myLines = shot.dialogue.filter(function (d) {
          return resolveName(d.speaker, d.text) === key;
        });
        if (myLines.length) ch.expression = expressionFromText(myLines[0].text);
        /* mouth: engine animates the current dialogue speaker; other
           speakers/listeners stay idle so only the speaker's mouth moves.
           A lone speaker may 'talk'; phone/give/take/dua etc. keep action. */
        var keepAction = ['phone', 'give', 'take', 'dua', 'pranam', 'namaskar',
          'fishing', 'lie', 'sit', 'walk', 'run', 'wave', 'laugh', 'point'];
        if (shot.mode === 'phone-split' && myLines.length) ch.action = 'phone';
        else if (keepAction.indexOf(ch.action) < 0) {
          ch.action = (myLines.length && speakerKeys.length === 1) ? 'talk' : 'idle';
        }
        ch.pose = ch.action === 'walk' || ch.action === 'run' ? 'walk'
          : ch.action === 'wave' ? 'wave'
          : ch.action === 'point' || ch.action === 'give' || ch.action === 'take' ? 'point'
          : ch.action === 'sit' || ch.action === 'lie' || ch.action === 'fishing' ? 'sit'
          : 'stand';
        if (ch.kind === 'human' || !ch.kind) {
          var baseStage = ch.ageStage != null ? ch.ageStage
            : ch.age === 'child' ? 1 : ch.age === 'elder' ? 6 : 4;
          ch.ageStage = clamp(baseStage + ageOffset, 0, 7);
          ch.age = ch.ageStage <= 2 ? 'child' : ch.ageStage >= 6 ? 'elder' : 'adult';
          if (ch.ageStageExplicit == null) ch.scale = 1;
        }
        ch.x = present.length <= 1 ? 0.5
          : 0.22 + 0.56 * i / Math.max(1, present.length - 1);
        ch.flip = i % 2 === 1;
        return ch;
      });
      var spokenChars = shot.narration.join(' ').length
        + shot.dialogue.reduce(function (s, d) { return s + d.text.length; }, 0);
      var scene = {
        duration: Math.max(2.5, Math.min(12, 1.4 + spokenChars / 12)),
        set: shot.set, timeOfDay: shot.timeOfDay, camera: shot.camera || 'static',
        lighting: shot.lighting || 'auto', furniture: shot.furniture || 'auto',
        room: shot.room || null, wallDecor: shot.wallDecor || 'auto',
        mode: shot.mode || 'normal', set2: shot.set2 || null,
        device: shot.device || 'radio',
        props: clone(shot.props || []),
        characters: chars,
        dialogue: shot.dialogue.map(function (d) {
          return { speaker: registry[resolveName(d.speaker, d.text)]
              ? registry[resolveName(d.speaker, d.text)].name : d.speaker,
            text: d.text, addressed: d.addressed || '' };
        }),
        narration: shot.narration.join(' '),
        subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1,
        captionBg: true, captionPosition: 'bottom', captionBgStyle: 'dark',
        sfx: '', imageSource: 'canvas', imagePrompt: '', bgImage: '', imageNote: '',
        sceneNo: shot.sceneNo, poseNotes: shot.poseNotes.slice(),
        planDesc: shot.desc || ''
      };
      scene.ambience = shot.ambienceText
        ? (ambienceById(shot.ambienceText) ? shot.ambienceText
          : ambienceForScene({ set: scene.set, timeOfDay: scene.timeOfDay,
              narration: shot.ambienceText, dialogue: [] }))
        : ambienceForScene(scene);
      scenes.push(scene);
    }

    var currentSceneNo = 0;
    newShot({ raw: '' }, 1, null);
    shot.present = [];
    beats.forEach(function (beat) {
      if (beat.type === 'scene') {
        finalizeShot();
        currentSceneNo = beat.sceneNo;
        var plan = parsePlanFields(beat.desc);
        newShot(plan, currentSceneNo, null);
        shot.present = [];
        /* place description may name people (কে কোথায় handled in plan) */
        if (!plan.who) {
          findMentioned(beat.desc).forEach(addPresent);
        }
        return;
      }
      if (beat.type === 'plan') {
        var p = parsePlanFields(beat.desc);
        if (p.place) shot.set = setFromText(p.place, shot.set);
        if (p.time) shot.timeOfDay = todFromText(p.time, shot.timeOfDay);
        if (p.lightingText) shot.lighting = lightingFromText(p.lightingText, shot.timeOfDay);
        if (p.cameraText) shot.camera = cameraFromText(p.cameraText);
        if (p.ambienceText) shot.ambienceText = p.ambienceText;
        if (p.who) applyWhoPlan(p.who);
        if (p.clothes) applyClothesPlan(p.clothes);
        return;
      }
      if (beat.type === 'para') {
        if (shotHasContent()) {
          finalizeShot();
          currentSceneNo++;
          newShot({ raw: '' }, currentSceneNo, null);
          shot.present = [];
        }
        return;
      }
      if (beat.type === 'dialogue') {
        if (shot.dialogue.length >= 4) splitShot();
        var speakerKey = resolveName(beat.speaker, beat.text);
        if (speakerKey) { addPresent(speakerKey); lastSubjectKey = speakerKey; }
        /* addressed person: "মা, আমাকে মাফ করে দাও" — listener, not speaker */
        var addressed = '';
        var mAddr = normalizeSpelling(beat.text)
          .match(/^(মা|আম্মু|বাবা|আব্বু|দাদা|দাদি|নানা|নানি|চাচা|খালা|ভাই|আপু|বোন|স্যার|ম্যাডাম|[^\s,，]{2,14})[,，]\s*(.+)$/);
        if (mAddr) {
          var addrKey = castKeyForName(mAddr[1]) || roleDefForName(mAddr[1]);
          /* "বন্ধু, ..." is a vocative, not a new person (animal tales) */
          if (addrKey && addrKey.key === 'role:friend') addrKey = null;
          var addrName = addrKey && addrKey.char ? addrKey.char.name
            : addrKey ? addrKey.name : null;
          if (addrName && normalizeSpelling(addrName) !== normalizeSpelling(beat.speaker)) {
            addressed = addrName;
            var ak = resolveName(addrName, beat.text);
            if (ak) addPresent(ak);
          }
        }
        /* give/take spoken cue: "এই নাও, ৫০০ টাকা" */
        var dt = normalizeSpelling(beat.text);
        if (speakerKey && /(এই নাও|নাও,|দিলাম|দিচ্ছি)/.test(dt) && itemFromText(dt)) {
          if (shotHasContent() && shot.dialogue.length) splitShot();
          var sp = registry[speakerKey];
          sp.action = 'give'; sp.handItem = itemFromText(dt);
          if (sp.handItem === 'bangles' && addressed) {
            var rk = resolveName(addressed, dt);
            if (rk && registry[rk]) {
              registry[rk].accessories = registry[rk].accessories || {};
              registry[rk].accessories.bangles = true;
              registry[rk].action = 'take';
            }
          }
        }
        shot.dialogue.push({ speaker: beat.speaker, text: beat.text, addressed: addressed });
        return;
      }
      /* narration beat: stage direction analysis */
      var text = beat.text;
      var t = normalizeSpelling(text);
      var mentioned = findMentioned(
        /(বছর পর|বৃদ্ধ হয়ে|বুড়ো হয়ে|তখন বৃদ্ধ|তখন বুড়ো)/.test(normalizeSpelling(text))
          ? text.replace(/বৃদ্ধা|বৃদ্ধ|বুড়ো|বুড়ি/g, ' ') : text);
      /* new story segment: narration introduces only people who were not
         in the current shot (animal tale -> brothers -> memory). Start a
         fresh shot so earlier characters do not leak into it; place and
         light carry over unless the narration names a new place. */
      if (shot.dialogue.length && mentioned.length
          && !mentioned.some(function (k) { return shot.present.indexOf(k) >= 0; })) {
        var prevShot = shot;
        finalizeShot();
        currentSceneNo++;
        newShot({ raw: text, plain: text }, currentSceneNo, {
          set: prevShot.set, timeOfDay: prevShot.timeOfDay,
          lighting: prevShot.lighting, room: prevShot.room,
          furniture: prevShot.furniture, wallDecor: prevShot.wallDecor,
          camera: 'static', mode: 'normal', present: [], props: [],
          desc: prevShot.desc, ambienceText: ''
        });
        var segSet = setFromText(t, null);
        if (segSet) shot.set = segSet;
      }
      /* age jump */
      var ageJump = 0;
      var mYears = t.match(/(বিশ|ত্রিশ|চল্লিশ|পঞ্চাশ|দশ|\d+|[০-৯]+)\s*বছর পর/);
      if (mYears) {
        var yrs = wordNum(mYears[1]) || 20;
        ageJump = yrs >= 30 ? 3 : yrs >= 15 ? 2 : 1;
      } else if (/অনেক বছর পর|বহু বছর পর/.test(t)) ageJump = 2;
      else if (/তখন বৃদ্ধ|তখন বুড়ো|বৃদ্ধ হয়ে গেল|বুড়ো হয়ে গেল/.test(t)) ageJump = 3;
      else if (/ছোটবেলায়|শৈশবে|তখন ছোট/.test(t)) ageJump = -3;
      if (ageJump !== 0) {
        if (shotHasContent()) splitShot();
        ageOffset = clamp(ageOffset + ageJump, -3, 4);
        regOrder.forEach(function (k) {
          if (registry[k].action === 'walk' || registry[k].action === 'run') {
            registry[k].action = 'idle';
          }
        });
        if (ageJump >= 3) {
          regOrder.forEach(function (k) {
            if (registry[k].kind === 'human' && registry[k].ageStage != null
              && registry[k].ageStage + ageOffset < 6) {
              /* "তখন বৃদ্ধ" — main characters are old now */
            }
          });
        }
      }
      /* mode detection */
      var newMode = null, newDevice = null;
      if (/(ফোন|মোবাইল|কল)/.test(t) && /(কথা|বলল|করল|করছে|এল|ধরল|দিল)/.test(t) && !/ফোন নম্বর|মোবাইল নম্বর/.test(t)) newMode = 'phone-split';
      else if (/রেডিওতে|রেডিও শুন/.test(t)) { newMode = 'device-voice'; newDevice = 'radio'; }
      else if (/টিভিতে|টেলিভিশনে/.test(t)) { newMode = 'device-voice'; newDevice = 'tv'; }
      else if (/মাইকে|মাইক হাতে ঘোষণা/.test(t)) { newMode = 'device-voice'; newDevice = 'mic'; }
      else if (/স্মৃতিতে|মনে পড়ল|মনে পড়ে|স্বপ্নে দেখল/.test(t)
        || (/মারা গেছেন|মারা গেছে|মৃত/.test(t) && mentioned.length)) newMode = 'memory-cloud';
      if (newMode && newMode !== shot.mode) {
        if (shotHasContent()) splitShot();
        shot.mode = newMode;
        if (newDevice) shot.device = newDevice;
        if (newMode === 'phone-split') {
          var other = mentioned.filter(function (k) { return k !== lastSubjectKey; })[0];
          shot.set2 = setFromText(t.replace(/ফোনে|মোবাইলে/g, ''), 'village-home-interior');
          if (other) addPresent(other);
        }
      }
      /* first narration may name the place: "শিয়াল বনে ছিল" */
      if (!shotHasContent() && !scenes.length) {
        var firstSet = setFromText(t, null);
        if (firstSet) shot.set = firstSet;
        shot.timeOfDay = todFromText(t, shot.timeOfDay);
      }
      /* place/time change mid-story */
      var placeSet = null;
      if (/(গেল|এল|পৌঁছল|ঢুকল|ফিরল|নামল|উঠল|বসল|দাঁড়াল)/.test(t)) {
        var cand = setFromText(t, null);
        if (cand && cand !== shot.set) placeSet = cand;
      }
      if (placeSet) {
        if (shotHasContent()) {
          finalizeShot();
          currentSceneNo++;
          newShot({ raw: text }, currentSceneNo, null);
          shot.present = [];
          shot.set = placeSet;
        } else {
          shot.set = placeSet;
        }
        shot.timeOfDay = todFromText(t, shot.timeOfDay);
        shot.camera = cameraFromText(t);
        var ri = roomFromText(t);
        if (ri.room) shot.room = ri.room;
        if (ri.furniture !== 'auto') shot.furniture = ri.furniture;
      }
      if (/রাত হয়ে গেল|রাত হলো|সন্ধ্যা হলো|সকাল হলো/.test(t)) {
        shot.timeOfDay = todFromText(t, shot.timeOfDay);
      }
      shot.lighting = lightingFromText(t, shot.timeOfDay) !== 'auto'
        ? lightingFromText(t, shot.timeOfDay) : shot.lighting;
      var wall = wallFromText(t);
      if (wall !== 'auto') shot.wallDecor = wall;
      /* explicit furnished room in narration: শোবার/বসার ঘর, ডাইনিং */
      if (/শোবার ঘর|বসার ঘর|ডাইনিং|খাবার টেবিল|সোফা/.test(t)) {
        var rInfo = roomFromText(t);
        if (rInfo.room) shot.room = rInfo.room;
        if (rInfo.furniture !== 'auto') shot.furniture = rInfo.furniture;
      }
      var cam = cameraFromText(t);
      if (cam !== 'static') shot.camera = cam;
      /* count: তিনজন/চারজন → that many on stage */
      var mCount = t.match(/(তিনজন|চারজন|পাঁচজন|দুজন|তিন জন|চার জন)/);
      /* family scene: রাতে সবাই / সবাই মিলে */
      var familyScene = /সবাই মিলে|সবাই একসঙ্গে|পরিবারের সবাই|রাতে সবাই|সবাই বসে|সবাই[^।]{0,24}(বসে|খাচ্ছে|খেতে)/.test(t);
      mentioned.forEach(addPresent);
      if (familyScene && !animalOnly) {
        var fam = cast.length ? cast.slice(0, 4).map(function (c) { return resolveName(c.name); })
          : [resolveName('বাবা'), resolveName('মা'), resolveName('টুনটুন')];
        fam.filter(Boolean).forEach(addPresent);
      }
      if (mCount) {
        var want = wordNum(mCount[1]) || 3;
        var guard = 0;
        while (shot.present.length < Math.min(5, want) && guard < 6) {
          guard++;
          var extraName = 'বন্ধু ' + bnNum(shot.present.length + 1);
          var ek = resolveName(extraName, t);
          if (ek) addPresent(ek); else break;
        }
      }
      /* subject for position/action: first mentioned, else last subject,
         else everyone present for "সবাই ..." */
      var subjects = mentioned.length ? mentioned
        : (/সবাই/.test(t) ? shot.present.slice()
          : lastSubjectKey ? [lastSubjectKey] : shot.present.slice(0, 1));
      var willChange = subjects.some(function (k) {
        var before = registry[k] ? registry[k].position + '/' + registry[k].action : '';
        /* dry-run check via regex presence */
        return /(বসে|শুয়ে|ঘুম|দাঁড়িয়ে|উঠে|খেলছে|যাচ্ছে|দৌড়|দোয়া|মোনাজাত|প্রণাম|নমস্কার|মাছ ধর|কম্পিউটার)/.test(t)
          && before !== '';
      });
      if (willChange && shot.dialogue.length) splitShot();
      /* sentence-level: "ছোট ভাই খেলছে। বড় ভাই বসে আছে।" — each
         sentence's pose applies only to the people named in it */
      var sentences = t.split(/[।.!?]+/).map(function (x) { return x.trim(); })
        .filter(Boolean);
      if (sentences.length <= 1) sentences = [t];
      var anySentenceSubject = false;
      sentences.forEach(function (sent) {
        var named = mentioned.filter(function (k) {
          var nm = registry[k] ? registry[k].name : '';
          return nm && sent.indexOf(nm) >= 0;
        });
        var targets = named.length ? named
          : (/সবাই/.test(sent) ? shot.present.slice() : []);
        if (targets.length) anySentenceSubject = true;
        targets.forEach(function (k) {
          applyPositionAction(k, sent);
          applyOutfitCues(k, sent);
          lastSubjectKey = k;
        });
      });
      if (!anySentenceSubject) {
        subjects.forEach(function (k) {
          applyPositionAction(k, t);
          applyOutfitCues(k, t);
          lastSubjectKey = k;
        });
      }
      /* give / take with item (negation blocks it) */
      var giveNeg = /(দেয়নি|দিল না|দেয় নি)/.test(t);
      var takeNeg = /(নেয়নি|নিল না|নেয় নি)/.test(t);
      var item = itemFromText(t);
      if (item && /(দিল|দিচ্ছে|দিয়ে দিল|হাতে দিল|তুলে দিল)/.test(t) && !giveNeg) {
        if (shot.dialogue.length) splitShot();
        var giver = mentioned[0] || lastSubjectKey;
        var receiver = mentioned.filter(function (k) { return k !== giver; })[0];
        if (giver && registry[giver]) {
          registry[giver].action = 'give';
          registry[giver].handItem = item;
          addPresent(giver);
        }
        if (receiver && registry[receiver]) {
          registry[receiver].action = 'take';
          addPresent(receiver);
          if (item === 'bangles') {
            registry[receiver].accessories = registry[receiver].accessories || {};
            registry[receiver].accessories.bangles = true;
          }
        }
        shot.poseNotes.push('দেওয়া-নেওয়া: ' + item);
      } else if (item && /(নিল|নিচ্ছে|হাতে নিল|তুলে নিল)/.test(t) && !takeNeg) {
        if (shot.dialogue.length) splitShot();
        var taker = mentioned[0] || lastSubjectKey;
        if (taker && registry[taker]) {
          registry[taker].action = 'take';
          registry[taker].handItem = item;
          addPresent(taker);
          if (item === 'bangles') {
            registry[taker].accessories = registry[taker].accessories || {};
            registry[taker].accessories.bangles = true;
          }
        }
      }
      /* props from narration (negated letter/ghost never appear) */
      var letterNeg = /চিঠি লেখেনি|চিঠি লিখেনি|চিঠি লেখে নি/.test(t);
      if (item && !letterNeg && /(চিঠি|উপহার|পুতুল|চকলেট|গ্লাস|মানিব্যাগ|সিন্দুক|মাটির ব্যাংক)/.test(t)
        && !/(দিল|নিল|দিচ্ছে|নিচ্ছে)/.test(t)) {
        if (!shot.props.some(function (p) { return p.id === item; })) {
          shot.props.push({ id: item, x: 0.5, y: 0.82, scale: 1, motion: 'none', flip: false });
        }
      }
      if (/খাচ্ছে|খেতে বসল/.test(t) && subjects.length) {
        /* eating is not play: calm sit, glass only if mentioned */
        subjects.forEach(function (k) {
          if (registry[k].action === 'run') registry[k].action = 'sit';
        });
      }
      shot.narration.push(text);
    });
    finalizeShot();
    if (!scenes.length) {
      newShot({ raw: '' }, 1, null);
      shot.narration.push('');
      finalizeShot();
    }
    /* scale toward requested total length (gentle, like before) */
    var target = opts.length || 0;
    var total = scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    if (target >= 10 && total > 0 && Math.abs(total - target) / target > 0.45) {
      var f = target / total;
      scenes.forEach(function (sc) {
        sc.duration = Math.max(1.5, Math.min(15, sc.duration * f));
      });
    }
    return scenes;
  }
  function sceneFromPlanObject(js, idx, cast, myChars, defaultSet) {
    js = js || {};
    var setText = String(js.set || js.place || js.location || '');
    var set = (engine() && engine().SETS.some(function (s) { return s.id === setText; }))
      ? setText : setFromText(setText, defaultSet);
    var dialogue = (Array.isArray(js.dialogue) ? js.dialogue : []).map(function (d) {
      return { speaker: String(d.speaker || d.name || ''), text: String(d.text || d.line || ''),
        addressed: String(d.addressed || d.to || '') };
    }).filter(function (d) { return d.text; });
    var charsIn = Array.isArray(js.characters) ? js.characters : [];
    var chars = charsIn.slice(0, 5).map(function (c, i) {
      c = (c && typeof c === 'object') ? c : { name: String(c || '') };
      var arch = archetypeByName(c.archetype || c.name);
      var base = arch ? clone(arch) : {};
      var out = Object.assign({}, base, {
        name: String(c.name || base.name || ('চরিত্র ' + (i + 1))),
        outfit: c.outfit || base.outfit || 'panjabi-topi',
        kind: c.kind || base.kind || 'human',
        position: c.position || base.position || 'stand',
        action: c.action || 'idle',
        handItem: c.handItem || null,
        expression: c.expression || 'neutral',
        x: typeof c.x === 'number' ? c.x : null,
        flip: i % 2 === 1
      });
      if (c.ageStage != null) out.ageStage = clamp(Math.round(c.ageStage), 0, 7);
      if (c.accessories) out.accessories = c.accessories;
      if (out.x == null) {
        out.x = charsIn.length <= 1 ? 0.5 : 0.22 + 0.56 * i / Math.max(1, Math.min(charsIn.length, 5) - 1);
      }
      return out;
    });
    if (!chars.length && cast.length) {
      chars = cast.slice(0, 2).map(function (c, i) {
        var ch = clone(c); ch.position = 'stand'; ch.action = 'idle';
        ch.x = i === 0 ? 0.32 : 0.68; ch.flip = i === 1;
        return ch;
      });
    }
    var narration = String(js.narration || js.voiceover || '');
    var spoken = narration.length + dialogue.reduce(function (s, d) { return s + d.text.length; }, 0);
    var scene = {
      duration: clamp(parseFloat(js.duration) || Math.max(2.5, Math.min(12, 1.4 + spoken / 12)), 1, 30),
      set: set,
      timeOfDay: ['day', 'evening', 'night'].indexOf(js.timeOfDay || js.time) >= 0
        ? (js.timeOfDay || js.time) : todFromText(String(js.time || ''), 'day'),
      camera: (engine() && engine().CAMERAS.indexOf(js.camera) >= 0) ? js.camera
        : cameraFromText(String(js.camera || '')),
      lighting: js.lighting || lightingFromText(String(js.lighting || ''), 'day'),
      furniture: js.furniture || 'auto', room: js.room || null,
      wallDecor: js.wallDecor || 'auto',
      mode: ['normal', 'phone-split', 'memory-cloud', 'device-voice'].indexOf(js.mode) >= 0
        ? js.mode : 'normal',
      set2: js.set2 || null, device: js.device || 'radio',
      props: Array.isArray(js.props) ? js.props : [],
      characters: chars, dialogue: dialogue, narration: narration,
      subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1,
      captionBg: true, captionPosition: 'bottom', captionBgStyle: 'dark',
      sfx: js.sfx || '', imageSource: 'canvas', imagePrompt: '', bgImage: '', imageNote: '',
      sceneNo: js.sceneNo || js.no || idx + 1, poseNotes: [], planDesc: setText
    };
    scene.ambience = js.ambience && ambienceById(js.ambience) ? js.ambience
      : ambienceForScene(scene);
    return scene;
  }
  /* Convert a JSON plan answer into the bracket script format so it can be
     stored/edited as text and re-parsed identically. */
  function planToScript(text) {
    var scenes = parseStory(text, {});
    return scenes.map(function (sc, i) {
      var setLabel = (engine() && (engine().SETS.filter(function (s) {
        return s.id === sc.set;
      })[0] || {}).label) || sc.set;
      var who = (sc.characters || []).map(function (c) {
        return c.name + ' ' + (POSITION_LABELS[c.position] || 'দাঁড়ানো');
      }).join(', ');
      var lines = ['[দৃশ্য ' + bnNum(sc.sceneNo || i + 1) + ': জায়গা=' + setLabel
        + '; সময়=' + (sc.timeOfDay === 'night' ? 'রাত' : sc.timeOfDay === 'evening' ? 'সন্ধ্যা' : 'দিন')
        + '; আলো=' + (LIGHTING_LABELS[sc.lighting] || 'অটো').replace('আলো: ', '')
        + '; ক্যামেরা=' + (sc.camera || 'static')
        + '; শব্দ=' + (sc.ambience || '')
        + (who ? '; কে কোথায়=' + who : '') + ']'];
      if (sc.narration) lines.push(sc.narration);
      (sc.dialogue || []).forEach(function (d) {
        lines.push('[চরিত্র: ' + d.speaker + '] ' + d.text);
      });
      return lines.join('\n');
    }).join('\n');
  }
  function cleanAiAnswer(text) {
    var t = String(text || '').replace(/```(?:json)?/gi, '').trim();
    if (t.charAt(0) === '{' || t.charAt(0) === '[') {
      try { return planToScript(t); } catch (e) { return t; }
    }
    return t;
  }

  /* ================= scene-first AI planning (A + L) ==================== */
  function buildAiPrompt(o) {
    o = o || {};
    var sets = engine() ? engine().SETS.map(function (s) { return s.label; }).join(', ') : '';
    var amb = AMBIENCES.map(function (a) { return a.id; }).join(', ');
    return [
      'তুমি বাংলা কার্টুন ভিডিওর স্ক্রিপ্ট লেখক। প্রথমে দৃশ্য পরিকল্পনা করো, তারপর সংলাপ লেখো — এক উত্তরে পুরো পরিকল্পনা দাও, মাঝখানে থামবে না।',
      '',
      'শিরোনাম: ' + (o.title || '(তুমি একটি মজার শিরোনাম দাও)'),
      'গল্পের আইডিয়া/টপিক: ' + (o.idea || o.topic || 'পরিবার নিয়ে মজার ও শিক্ষণীয় একটি গল্প'),
      o.templateLabel ? 'ভিডিওর ধরন: ' + o.templateLabel : '',
      o.guidance ? 'ধরন অনুযায়ী নির্দেশনা: ' + o.guidance : '',
      'ভিডিওর আকার: ' + (o.format || '9:16') + ', দৈর্ঘ্য: প্রায় ' + (o.length || 45) + ' সেকেন্ড',
      'ভাষা/উপভাষা: ' + (o.dialectLabel || 'সহজ বাংলা') + ' (সংলাপ এই ভাষাতেই লিখবে)'
        + (o.dialectGuidance ? ' ' + o.dialectGuidance : ''),
      'চরিত্র: ' + (o.castNames || 'রফিক, শিউলি, টুনটুন'),
      '',
      'কাজের ধাপ (মনে মনে): ১) গল্পকে দৃশ্যে ভাগ করো — প্রতিটি দৃশ্যে জায়গা, সময়, কে কোথায় বসা/দাঁড়ানো/শোয়া, পোশাক, আলো, আবহশব্দ, ক্যামেরা ঠিক করো। ২) তারপর প্রতিটি দৃশ্যের সংলাপ লেখো। একই দৃশ্যের সব লাইনে জায়গা, আলো আর পোশাক একই থাকবে — লাইন বদলালেই জায়গা/পোশাক বদলাবে না।',
      '',
      'আউটপুট ফরম্যাট (হুবহু এইভাবে, প্রতিটি দৃশ্য নম্বরসহ):',
      '[দৃশ্য ১: জায়গা=গ্রামের ঘরের ভেতর; সময়=সকাল; আলো=বাল্ব; ক্যামেরা=static; শব্দ=ghorer-bhetor; কে কোথায়=রফিক চেয়ারে বসা, শিউলি দাঁড়ানো; পোশাক=শিউলি হিজাব, রফিক পাঞ্জাবি-টুপি]',
      'কথকের বর্ণনা সাধারণ লাইনে।',
      '[চরিত্র: রফিক] সংলাপ এখানে।',
      '[চরিত্র: শিউলি] জবাব এখানে।',
      '',
      'নিয়ম:',
      '- ক্যামেরা সাধারণত static (স্থির) রাখো। শুধু গল্পে সত্যিই দরকার হলে push-slow (ধীরে কাছে) বা pull-slow (ধীরে দূরে) লিখো; পুরো গ্রাম উপর থেকে দেখালে aerial, রাগী/গর্বিত মুহূর্তে low-angle, একা/ছোট লাগলে high-angle।',
      '- শব্দ (আবহ) এই তালিকা থেকে একটি id লিখো: ' + amb + '। এগুলো অ্যাপের নিজস্ব তৈরি (সিন্থেসাইজড) শব্দ, রেকর্ডিং নয়।',
      '- জায়গা এই তালিকা থেকে বাছো: ' + sets + '।',
      '- ফোনে কথা হলে ধরন আলাদা করে লিখো না — বর্ণনায় "ফোনে কথা বলল" লিখলেই অ্যাপ দুই পাশ দেখাবে; শ্রোতার মুখ নড়বে না। মৃত/স্মৃতির মানুষ এলে বর্ণনায় "স্মৃতিতে" লিখো। রেডিও/টিভি/মাইকের কণ্ঠ হলে বর্ণনায় তা লিখো।',
      '- যাকে ডাকা হচ্ছে সে বক্তা নয়: "মা, আমাকে মাফ করে দাও" — বক্তা অন্য জন, [চরিত্র:]-তে আসল বক্তার নাম দাও।',
      '- সংলাপের ভেতরে নাম/জায়গা থাকলেই নতুন মানুষ বা নতুন দৃশ্য বানাবে না।',
      '- পোশাক শালীন: মহিলারা হিজাব/শালীন পোশাকে (নিকাব শুধু গল্পে বলা থাকলে), পুরুষরা পাঞ্জাবি-টুপিতে। সাধারণ বাবা-মাকে রাজা/ভূত বানাবে না।',
      '- পরিবার-বান্ধব পরিষ্কার হাসি; অশ্লীলতা, ধর্ম নিয়ে ঠাট্টা বা হারাম বিষয় নয়।',
      '- মোট দৃশ্য এমন রাখো যাতে দৈর্ঘ্য প্রায় ' + (o.length || 45) + ' সেকেন্ড হয়; প্রতিটি সংলাপ ছোট ও প্রাণবন্ত; শেষে ছোট্ট শিক্ষা।',
      '- লম্বা গল্প হলে ভাগ করে দাও: প্রতিটি ভাগের শুরুতে "ভাগ ১/৩" এভাবে লিখো এবং দৃশ্যের নম্বর ধারাবাহিক রাখো (ভাগ ২-এ দৃশ্য ৭ থেকে শুরু ইত্যাদি), যাতে অ্যাপ ভাগগুলো জোড়া দিতে পারে।',
      '- শুধু স্ক্রিপ্টটাই দাও — ভূমিকা বা ব্যাখ্যা দিও না।'
    ].filter(Boolean).join('\n');
  }
  function buildContinuePrompt(o) {
    o = o || {};
    return [
      'নিচের কার্টুন স্ক্রিপ্টটি যেখানে শেষ হয়েছে, ঠিক সেখান থেকে পরের ভাগ লেখো। আগের দৃশ্য আবার লিখবে না।',
      'দৃশ্যের নম্বর ধারাবাহিক রাখো: পরের দৃশ্য হবে দৃশ্য ' + bnNum(o.nextSceneNo || 1) + ' থেকে।',
      'একই ফরম্যাট: [দৃশ্য নম্বর: জায়গা=...; সময়=...; আলো=...; ক্যামেরা=static; শব্দ=...; কে কোথায়=...; পোশাক=...] তারপর বর্ণনা ও [চরিত্র: নাম] সংলাপ।',
      'চরিত্র, পোশাক আর জায়গার ধারাবাহিকতা আগের ভাগের মতোই রাখো। ক্যামেরা সাধারণত static।',
      o.partsExpected ? 'মোট ভাগ ' + bnNum(o.partsExpected) + 'টি; এটি ভাগ ' + bnNum(o.partNo || 2) + '।' : '',
      '',
      'আগের স্ক্রিপ্ট:',
      o.script || ''
    ].filter(Boolean).join('\n');
  }
  /* Split a script into numbered scene blocks for continue-merge. */
  function sceneBlocks(script) {
    var blocks = [];
    var cur = null;
    String(script || '').split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^\[\s*(?:দৃশ্য|Scene)\s*([০-৯0-9]*)\s*[:：]/i)
        || line.match(/^(?:দৃশ্য|Scene)\s*([০-৯0-9]+)\s*[:：-]/i);
      if (m) {
        cur = { no: bnToNum(m[1]) || blocks.length + 1, lines: [line] };
        blocks.push(cur);
      } else if (cur) {
        cur.lines.push(line);
      } else if (line.trim()) {
        cur = { no: null, lines: [line] };
        blocks.push(cur);
      }
    });
    return blocks;
  }
  function mergeContinuation(existingScript, continuation) {
    var existing = sceneBlocks(existingScript);
    var contText = String(continuation || '');
    if (!/\[\s*দৃশ্য/.test(contText)) contText = cleanAiAnswer(contText);
    else contText = contText.replace(/```[a-z]*|```/g, '');
    var incoming = sceneBlocks(contText);
    var have = {};
    existing.forEach(function (b) { if (b.no != null) have[b.no] = true; });
    var added = [], skipped = [];
    var maxNo = existing.reduce(function (m, b) { return Math.max(m, b.no || 0); }, 0);
    incoming.forEach(function (b) {
      if (b.no != null && have[b.no]) { skipped.push(b.no); return; }
      if (b.no == null) { maxNo++; b.no = maxNo; }
      have[b.no] = true;
      added.push(b.no);
      existing.push(b);
    });
    existing.sort(function (a, b) { return (a.no || 0) - (b.no || 0); });
    return {
      script: existing.map(function (b) { return b.lines.join('\n').trim(); })
        .filter(Boolean).join('\n'),
      added: added, skipped: skipped,
      received: existing.map(function (b) { return b.no; }).filter(function (n) { return n != null; })
    };
  }
  function splitTrackerState(project) {
    var p36 = normalizeProject(project);
    var received = sceneBlocks(project.script || '')
      .map(function (b) { return b.no; }).filter(function (n) { return n != null; });
    var expectedScenes = p36.split.expectedScenes || 0;
    var missing = [];
    if (expectedScenes > 0) {
      for (var i = 1; i <= expectedScenes; i++) {
        if (received.indexOf(i) < 0) missing.push(i);
      }
    }
    return { partsExpected: p36.split.partsExpected || 0,
      partsReceived: p36.split.partsReceived || [],
      expectedScenes: expectedScenes, receivedScenes: received, missing: missing };
  }
  function voiceScriptText(script, scenes) {
    var lines = [];
    if (scenes && scenes.length) {
      scenes.forEach(function (sc) {
        if (sc.narration && sc.narration.trim()) lines.push(sc.narration.trim());
        (sc.dialogue || []).forEach(function (d) {
          if (d.text && d.text.trim()) lines.push(d.text.trim());
        });
      });
    } else {
      parseStory(script || '', {}).forEach(function (sc) {
        if (sc.narration) lines.push(sc.narration);
        (sc.dialogue || []).forEach(function (d) { lines.push(d.text); });
      });
    }
    return lines.join('\n');
  }

  /* ================= project p36 block (H/I/J/K state) ================== */
  function defaultP36() {
    return {
      layers: { subtitle: true, voice: true, sfx: true, ambience: true, music: true },
      subtitleSize: 100, /* percent, saved per project */
      alignment: null,   /* {hash, source, lines:[{text,speaker,sceneIdx,start,end,checked}]} */
      split: { partsExpected: 0, partsReceived: [], expectedScenes: 0 },
      audioMuted: {},    /* key -> true (whole-video mute from audio list) */
      audioReplace: {},  /* key -> replacement ambience/music id */
      musicMood: '',     /* '' = use project music track */
      previewed: false,
      normalizeVoice: false,
      voiceTable: null
    };
  }
  function normalizeProject(project) {
    if (!project || typeof project !== 'object') return defaultP36();
    var base = defaultP36();
    if (!project.p36 || typeof project.p36 !== 'object') project.p36 = base;
    var p = project.p36;
    Object.keys(base).forEach(function (k) { if (p[k] === undefined) p[k] = base[k]; });
    if (!p.layers || typeof p.layers !== 'object') p.layers = base.layers;
    Object.keys(base.layers).forEach(function (k) {
      if (p.layers[k] === undefined) p.layers[k] = true;
    });
    if (!p.split || typeof p.split !== 'object') p.split = base.split;
    if (!Array.isArray(p.split.partsReceived)) p.split.partsReceived = [];
    if (!p.audioMuted || typeof p.audioMuted !== 'object') p.audioMuted = {};
    if (!p.audioReplace || typeof p.audioReplace !== 'object') p.audioReplace = {};
    /* subtitle size persistence + old-project auto-fix for tiny sizes */
    var size = parseFloat(p.subtitleSize);
    if (!isFinite(size) || size < 60) size = 100;
    p.subtitleSize = clamp(Math.round(size), 60, 200);
    if (project.captionStyle && typeof project.captionStyle === 'object') {
      var cs = parseFloat(project.captionStyle.size);
      if (!isFinite(cs) || cs < 60) project.captionStyle.size = p.subtitleSize;
    }
    (project.scenes || []).forEach(function (sc) {
      if (sc && typeof sc.captionSize === 'number' && sc.captionSize < 0.6) {
        sc.captionSize = p.subtitleSize / 100;
      }
    });
    return p;
  }
  function setSubtitleSize(project, percent) {
    var p = normalizeProject(project);
    p.subtitleSize = clamp(Math.round(percent) || 100, 60, 200);
    if (project.captionStyle) project.captionStyle.size = p.subtitleSize;
    (project.scenes || []).forEach(function (sc) {
      sc.captionSize = p.subtitleSize / 100;
    });
    return p.subtitleSize;
  }

  /* ================= subtitle alignment (H) ============================= */
  function alignmentLines(scenes) {
    var lines = [];
    (scenes || []).forEach(function (sc, si) {
      if (sc.captionText && sc.captionText.trim()) {
        lines.push({ text: sc.captionText.trim(), speaker: '', sceneIdx: si });
        return;
      }
      if (sc.narration && sc.narration.trim()) {
        lines.push({ text: sc.narration.trim(), speaker: 'কথক', sceneIdx: si });
      }
      (sc.dialogue || []).forEach(function (d) {
        if (d.text && d.text.trim()) {
          lines.push({ text: d.text.trim(), speaker: d.speaker || '',
            addressed: d.addressed || '', sceneIdx: si });
        }
      });
    });
    return lines;
  }
  function textHash(s) {
    var h = 0;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return String(h);
  }
  /* Cached alignment: computed once, stored in the project, reused on open
     (fast open — no recompute). Re-aligning preserves manual edits/checks
     for lines whose text is unchanged. */
  function ensureAlignment(project, opts) {
    opts = opts || {};
    var p = normalizeProject(project);
    var lines = alignmentLines(project.scenes || []);
    var hash = textHash(lines.map(function (l) { return l.speaker + ':' + l.text; }).join('|')
      + '#' + (project.scenes || []).map(function (s) { return s.duration || 4; }).join(','));
    if (p.alignment && p.alignment.hash === hash && !opts.force) {
      return p.alignment;
    }
    var oldByText = {};
    if (p.alignment && Array.isArray(p.alignment.lines)) {
      p.alignment.lines.forEach(function (l) { oldByText[l.text] = l; });
    }
    var starts = [];
    var acc = 0;
    (project.scenes || []).forEach(function (sc) {
      starts.push(acc);
      acc += sc.duration || 4;
    });
    var byScene = {};
    lines.forEach(function (l) {
      byScene[l.sceneIdx] = byScene[l.sceneIdx] || [];
      byScene[l.sceneIdx].push(l);
    });
    var out = [];
    Object.keys(byScene).forEach(function (si) {
      var sc = (project.scenes || [])[si] || {};
      var dur = Math.max(0.4, sc.duration || 4);
      var group = byScene[si];
      var weights = group.map(function (l) { return 4 + l.text.length; });
      var totalW = weights.reduce(function (a, b) { return a + b; }, 0);
      var t = starts[si] || 0;
      group.forEach(function (l, i) {
        var d = dur * weights[i] / totalW;
        var old = oldByText[l.text];
        out.push({
          text: l.text, speaker: l.speaker, addressed: l.addressed || '',
          sceneIdx: l.sceneIdx,
          start: old && old.edited ? old.start : Math.round(t * 100) / 100,
          end: old && old.edited ? old.end : Math.round((t + d) * 100) / 100,
          checked: old ? !!old.checked : false,
          edited: old ? !!old.edited : false
        });
        t += d;
      });
    });
    out.sort(function (a, b) { return a.start - b.start; });
    p.alignment = { hash: hash, source: opts.source || 'auto', lines: out,
      updated: Date.now() };
    return p.alignment;
  }
  function parseSrt(text) {
    var cues = [];
    String(text || '').replace(/\r/g, '').split(/\n\n+/).forEach(function (block) {
      var lines = block.split('\n').filter(function (l) { return l.trim(); });
      if (!lines.length) return;
      var timeLine = lines.filter(function (l) { return l.indexOf('-->') >= 0; })[0];
      if (!timeLine) return;
      var m = timeLine.match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);
      if (!m) return;
      function sec(h, mi, s, ms) {
        return (+h) * 3600 + (+mi) * 60 + (+s) + (+ms) / 1000;
      }
      var body = lines.slice(lines.indexOf(timeLine) + 1).join(' ')
        .replace(/<[^>]+>/g, '').trim();
      cues.push({ start: sec(m[1], m[2], m[3], m[4]),
        end: sec(m[5], m[6], m[7], m[8]), text: body });
    });
    return cues;
  }
  function applySrtToProject(project, srtText) {
    var cues = parseSrt(srtText);
    if (!cues.length) throw new Error('SRT ফাইলে কোনো সময়সহ লাইন পাওয়া যায়নি।');
    var alignment = ensureAlignment(project, {});
    var lines = alignment.lines;
    cues.forEach(function (cue, i) {
      /* match by text first, else by order */
      var target = lines.filter(function (l) {
        return cue.text && l.text.indexOf(cue.text.slice(0, 24)) >= 0;
      })[0] || lines[i];
      if (target) {
        target.start = Math.round(cue.start * 100) / 100;
        target.end = Math.round(cue.end * 100) / 100;
        target.edited = true;
      }
    });
    alignment.source = 'srt';
    alignment.updated = Date.now();
    return { cues: cues.length, lines: lines.length };
  }
  function alignmentLineAt(project, t) {
    var p = project && project.p36;
    if (!p || !p.alignment || !Array.isArray(p.alignment.lines)) return null;
    var lines = p.alignment.lines;
    for (var i = 0; i < lines.length; i++) {
      if (t >= lines[i].start && t < lines[i].end) {
        return { text: (lines[i].speaker && lines[i].speaker !== 'কথক'
            ? lines[i].speaker + ': ' : '') + lines[i].text,
          progress: clamp((t - lines[i].start) / Math.max(0.1, lines[i].end - lines[i].start), 0, 1),
          index: i };
      }
    }
    return null;
  }

  /* ================= character-voice matching table (H) ================= */
  function voiceTableRows(scenes) {
    var rows = [];
    (scenes || []).forEach(function (sc, si) {
      if (sc.narration && sc.narration.trim()) {
        rows.push({ scene: si + 1, speaker: 'কথক', to: 'দর্শক',
          text: sc.narration.trim(), error: '' });
      }
      (sc.dialogue || []).forEach(function (d) {
        var err = '';
        if (!d.speaker) err = 'বক্তার নাম নেই';
        else if (d.addressed && d.addressed === d.speaker) err = 'বক্তা আর যাকে ডাকা হচ্ছে একই — ভুল হতে পারে';
        rows.push({ scene: si + 1, speaker: d.speaker || '(নাম নেই)',
          to: d.addressed || '(সবাইকে)', text: d.text, error: err });
      });
    });
    return rows;
  }
  function voiceMatchingFileText(project) {
    var rows = voiceTableRows(project.scenes || []);
    var lines = [
      'কার্টুন ভিডিওর কণ্ঠ মেলানো — প্রতিটি লাইনে কে কাকে বলছে যাচাই করুন।',
      'উত্তর এই ফরম্যাটে দিন (প্রতি লাইনে): নম্বর. বক্তা → যাকে বলছে',
      'যেমন: ১. রফিক → শিউলি',
      'ভুল থাকলে ঠিক নাম লিখুন; কথকের লাইনে বক্তা "কথক" লিখুন।',
      ''
    ];
    rows.forEach(function (r, i) {
      lines.push(bnNum(i + 1) + '. [দৃশ্য ' + bnNum(r.scene) + '] '
        + r.speaker + ' → ' + r.to + ' : ' + r.text);
    });
    return lines.join('\n');
  }
  function applyVoiceTableAnswer(project, answerText) {
    var rows = voiceTableRows(project.scenes || []);
    var applied = 0, errors = [];
    String(answerText || '').split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^\s*([০-৯0-9]+)\s*[.)।]\s*(.+?)\s*(?:→|->|=>)\s*(.+?)\s*(?::.*)?$/);
      if (!m) return;
      var idx = (bnToNum(m[1]) || 0) - 1;
      if (idx < 0 || idx >= rows.length) {
        errors.push('লাইন ' + m[1] + ': এই নম্বরের লাইন নেই');
        return;
      }
      rows[idx].speaker = m[2].trim();
      rows[idx].to = m[3].trim();
      applied++;
    });
    /* write back into scene dialogue in order */
    var flat = [];
    (project.scenes || []).forEach(function (sc) {
      if (sc.narration && sc.narration.trim()) flat.push(null);
      (sc.dialogue || []).forEach(function (d) { flat.push(d); });
    });
    rows.forEach(function (r, i) {
      var d = flat[i];
      if (!d) return;
      if (r.speaker && r.speaker !== '(নাম নেই)') d.speaker = r.speaker;
      d.addressed = r.to && r.to !== '(সবাইকে)' && r.to !== 'দর্শক' ? r.to : '';
      r.error = (!r.speaker || r.speaker === '(নাম নেই)') ? 'বক্তার নাম নেই'
        : (d.addressed && d.addressed === d.speaker)
          ? 'বক্তা আর যাকে ডাকা হচ্ছে একই — ভুল হতে পারে' : '';
    });
    var p = normalizeProject(project);
    p.voiceTable = { rows: rows, updated: Date.now() };
    return { applied: applied, errors: errors, rows: rows };
  }

  /* ================= scene fix (I) ====================================== */
  function sceneFixLocal(scene, instruction, ctx) {
    ctx = ctx || {};
    var t = normalizeSpelling(instruction || '');
    if (!t.trim()) return null;
    var notes = [];
    var changed = false;
    /* remove character: "X থাকবে না / X-কে সরাও" */
    (scene.characters || []).slice().forEach(function (ch) {
      var name = normalizeSpelling(ch.name);
      var tokens = name.split(/\s+/);
      var hit = t.indexOf(name) >= 0 || tokens.some(function (tok) {
        return tok.length > 1 && t.indexOf(tok) >= 0;
      });
      if (hit && /(থাকবে না|সরাও|সরিয়ে|বাদ দাও|রেখো না|চাই না)/.test(t)) {
        scene.characters = scene.characters.filter(function (c) { return c !== ch; });
        notes.push(ch.name + '-কে এই দৃশ্য থেকে সরানো হয়েছে');
        changed = true;
      }
    });
    if (/ঘরের ভিতরে|ঘরের ভেতরে|ভিতরে নাও|ভেতরে নাও/.test(t)) {
      scene.set = 'village-home-interior'; notes.push('জায়গা: ঘরের ভেতর'); changed = true;
    } else if (/বাইরে নাও|উঠানে|বাড়ির বাইরে/.test(t)) {
      scene.set = 'village-home-exterior'; notes.push('জায়গা: বাড়ির উঠান'); changed = true;
    } else {
      var cand = setFromText(t, null);
      if (cand && cand !== scene.set && /(জায়গা|নিয়ে যাও|করো|হবে|বদল)/.test(t)) {
        scene.set = cand;
        var lbl = engine() && (engine().SETS.filter(function (s) {
          return s.id === cand;
        })[0] || {}).label;
        notes.push('জায়গা বদলে: ' + (lbl || cand));
        changed = true;
      }
    }
    if (/রাত করো|রাত হবে|রাতের দৃশ্য/.test(t)) {
      scene.timeOfDay = 'night'; notes.push('সময়: রাত'); changed = true;
    } else if (/দিন করো|সকাল করো|দিনের দৃশ্য/.test(t)) {
      scene.timeOfDay = 'day'; notes.push('সময়: দিন'); changed = true;
    } else if (/সন্ধ্যা|বিকেল/.test(t) && /(করো|হবে)/.test(t)) {
      scene.timeOfDay = 'evening'; notes.push('সময়: সন্ধ্যা'); changed = true;
    }
    /* posture for all or named character */
    var posture = null;
    if (/শোয়া|শুয়ে|ঘুম/.test(t)) posture = { position: 'lie-bed', action: 'lie', label: 'শোয়া' };
    else if (/বসা|বসবে|বসে/.test(t)) posture = { position: 'sit-chair', action: 'sit', label: 'বসা' };
    else if (/দাঁড়ানো|দাঁড়াবে|দাঁড়িয়ে/.test(t)) posture = { position: 'stand', action: 'idle', label: 'দাঁড়ানো' };
    if (posture && /(থাকবে|হবে|করো|বসা|শোয়া|দাঁড়ানো)/.test(t)) {
      var named = (scene.characters || []).filter(function (ch) {
        return t.indexOf(normalizeSpelling(ch.name)) >= 0
          || normalizeSpelling(ch.name).split(/\s+/).some(function (tok) {
            return tok.length > 1 && t.indexOf(tok) >= 0;
          });
      });
      var targets = named.length ? named : (scene.characters || []);
      targets.forEach(function (ch) {
        ch.position = posture.position; ch.action = posture.action;
      });
      if (targets.length) {
        notes.push(targets.map(function (c) { return c.name; }).join(', ')
          + ' এখন ' + posture.label);
        changed = true;
      }
    }
    if (/শোবার ঘর সাজাও|শোবার ঘর/.test(t) && /(সাজা|করো|হবে)/.test(t)) {
      scene.room = 'bedroom'; scene.furniture = 'bed';
      scene.set = 'village-home-interior';
      notes.push('শোবার ঘর সাজানো হয়েছে'); changed = true;
    }
    if (/বসার ঘর সাজাও|বসার ঘর/.test(t) && /(সাজা|করো|হবে)/.test(t)) {
      scene.room = 'living'; scene.furniture = 'dining';
      scene.set = 'village-home-interior';
      notes.push('বসার ঘর সাজানো হয়েছে'); changed = true;
    }
    var wall = wallFromText(t);
    if (wall !== 'auto' && /দেয়াল/.test(t)) {
      scene.wallDecor = wall; notes.push('দেয়ালের সাজ: ' + WALL_LABELS[wall]); changed = true;
    }
    var light = lightingFromText(t, scene.timeOfDay);
    if (light !== 'auto' && /(আলো|হারিকেন|মোম|বাল্ব|টিউব|অন্ধকার)/.test(t)) {
      scene.lighting = light; notes.push(LIGHTING_LABELS[light]); changed = true;
    }
    if (/ক্যামেরা স্থির|স্থির ক্যামেরা/.test(t)) {
      scene.camera = 'static'; notes.push('ক্যামেরা স্থির'); changed = true;
    } else {
      var cam = cameraFromText(t);
      if (cam !== 'static') { scene.camera = cam; notes.push('ক্যামেরা: ' + CAM_LABELS[cam]); changed = true; }
    }
    if (changed) scene.ambience = ambienceForScene(scene);
    return changed ? { changed: true, notes: notes } : null;
  }
  function sceneFixPrompt(scene, instruction, idx) {
    return [
      'নিচের কার্টুন দৃশ্যটি নির্দেশনা অনুযায়ী বদলে শুধু এই একটি দৃশ্যের নতুন পরিকল্পনা দাও। অন্য দৃশ্য বদলাবে না।',
      'নির্দেশনা: ' + instruction,
      'বর্তমান দৃশ্য ' + bnNum((idx || 0) + 1) + ': জায়গা=' + scene.set
        + '; সময়=' + scene.timeOfDay + '; ক্যামেরা=' + (scene.camera || 'static')
        + '; চরিত্র=' + (scene.characters || []).map(function (c) {
          return c.name + ' (' + (POSITION_LABELS[c.position] || 'দাঁড়ানো') + ')';
        }).join(', '),
      'সংলাপ: ' + (scene.dialogue || []).map(function (d) {
        return d.speaker + ': ' + d.text;
      }).join(' | '),
      '',
      'উত্তর এই ফরম্যাটে দাও:',
      '[দৃশ্য ' + bnNum((idx || 0) + 1) + ': জায়গা=...; সময়=...; আলো=...; ক্যামেরা=static; শব্দ=...; কে কোথায়=নাম বসা/দাঁড়ানো/শোয়া, ...]',
      'বর্ণনা (যদি থাকে)',
      '[চরিত্র: নাম] সংলাপ'
    ].join('\n');
  }
  function applySceneFixAnswer(scene, answerText, ctx) {
    var scenes = parseStory(cleanAiAnswer(answerText), ctx || {});
    if (!scenes.length) throw new Error('উত্তর থেকে দৃশ্য পড়া যায়নি।');
    var ns = scenes[0];
    ['set', 'timeOfDay', 'camera', 'lighting', 'furniture', 'room', 'wallDecor',
      'mode', 'set2', 'device', 'props', 'characters', 'ambience'].forEach(function (k) {
      if (ns[k] !== undefined) scene[k] = ns[k];
    });
    if (ns.dialogue && ns.dialogue.length) scene.dialogue = ns.dialogue;
    if (ns.narration) scene.narration = ns.narration;
    return scene;
  }

  /* ================= audio list (J) ===================================== */
  function audioItems(project) {
    var p = normalizeProject(project);
    var items = [];
    var musicId = p.musicMood ? 'mood:' + p.musicMood
      : (project.music && project.music.track) || 'none';
    if (musicId && musicId !== 'none') {
      var mood = p.musicMood ? musicMoodById(p.musicMood) : null;
      items.push({ key: 'music', kind: 'music',
        label: '🎵 গান: ' + (mood ? mood.label + ' (মুড)' : musicId),
        id: musicId, muted: !!p.audioMuted.music || p.layers.music === false,
        replace: p.audioReplace.music || '' });
    }
    var ambSeen = {};
    (project.scenes || []).forEach(function (sc, i) {
      var ambId = sc.ambience || ambienceForScene(sc);
      var key = 'ambience:' + ambId;
      if (!ambSeen[key]) {
        ambSeen[key] = true;
        var amb = ambienceById(ambId);
        items.push({ key: key, kind: 'ambience',
          label: '🌿 আবহশব্দ: ' + (amb ? amb.label : ambId) + ' (সিন্থেসাইজড, রেকর্ডিং নয়)',
          id: ambId, muted: !!p.audioMuted[key] || p.layers.ambience === false,
          replace: p.audioReplace[key] || '' });
      }
      if (sc.sfx) {
        var skey = 'sfx:' + sc.sfx;
        if (!ambSeen[skey]) {
          ambSeen[skey] = true;
          items.push({ key: skey, kind: 'sfx', label: '🔔 SFX: ' + sc.sfx,
            id: sc.sfx, muted: !!p.audioMuted[skey] || p.layers.sfx === false,
            replace: '' });
        }
      }
    });
    return items;
  }
  function effectiveAmbience(project, scene) {
    var p = normalizeProject(project);
    if (p.layers.ambience === false) return null;
    var ambId = scene.ambience || ambienceForScene(scene);
    var key = 'ambience:' + ambId;
    if (p.audioMuted[key]) return null;
    return p.audioReplace[key] || ambId;
  }
  function effectiveMusicId(project) {
    var p = normalizeProject(project);
    if (p.layers.music === false || p.audioMuted.music) return 'none';
    if (p.audioReplace.music) return 'mood:' + p.audioReplace.music;
    if (p.musicMood) return 'mood:' + p.musicMood;
    return (project.music && project.music.track) || 'none';
  }

  /* ================= scene templates library (I) ======================== */
  var LS_TEMPLATES = 'munajat-p36-scene-templates';
  function listTemplates() {
    try {
      var v = JSON.parse(localStorage.getItem(LS_TEMPLATES) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function saveTemplate(name, scene) {
    var list = listTemplates();
    var tpl = { id: 't' + Date.now().toString(36), name: String(name || 'আমার দৃশ্য').slice(0, 60),
      scene: clone(scene), created: Date.now() };
    delete tpl.scene.bgImage; delete tpl.scene.cutoutImage;
    list.unshift(tpl);
    try { localStorage.setItem(LS_TEMPLATES, JSON.stringify(list.slice(0, 40))); }
    catch (e) { throw new Error('টেমপ্লেট সংরক্ষণ করা যায়নি — স্টোরেজ ভরে গেছে।'); }
    return tpl;
  }
  function deleteTemplate(id) {
    var list = listTemplates().filter(function (t) { return t.id !== id; });
    try { localStorage.setItem(LS_TEMPLATES, JSON.stringify(list)); } catch (e) {}
    return list;
  }

  /* ================= audio merge / normalize (H/J) ====================== */
  var sharedCtx = null;
  function audioCtx() {
    if (!sharedCtx) sharedCtx = new (global.AudioContext || global.webkitAudioContext)();
    if (sharedCtx.state === 'suspended') sharedCtx.resume();
    return sharedCtx;
  }
  function decodeBlob(blob) {
    var ctx = audioCtx();
    return blob.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab); });
  }
  function encodeWav(buffer) {
    var ch = buffer.getChannelData(0);
    var sr = buffer.sampleRate;
    var bytes = 44 + ch.length * 2;
    var ab = new ArrayBuffer(bytes);
    var v = new DataView(ab);
    function wstr(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    wstr(0, 'RIFF'); v.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    wstr(36, 'data'); v.setUint32(40, ch.length * 2, true);
    for (var i = 0; i < ch.length; i++) {
      var s = Math.max(-1, Math.min(1, ch[i]));
      v.setInt16(44 + i * 2, s * 32767, true);
    }
    return ab;
  }
  function bufferPeak(buf) {
    var peak = 0;
    for (var c = 0; c < buf.numberOfChannels; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < d.length; i += 7) {
        var a = Math.abs(d[i]);
        if (a > peak) peak = a;
      }
    }
    return peak;
  }
  /* Merge voice parts into one WAV. Quiet parts are lifted (normalize)
     when asked — honest gain only, no fake "AI enhancement". */
  function mergeAudioBlobs(blobs, opts) {
    opts = opts || {};
    var gap = opts.gapSec == null ? 0.25 : opts.gapSec;
    return Promise.all(blobs.map(decodeBlob)).then(function (buffers) {
      var sr = 44100;
      var total = buffers.reduce(function (s, b) { return s + b.duration + gap; }, 0);
      var off = new OfflineAudioContext(1, Math.ceil(sr * Math.max(0.1, total)), sr);
      var peaks = buffers.map(bufferPeak);
      var t = 0;
      buffers.forEach(function (b, i) {
        var src = off.createBufferSource(); src.buffer = b;
        var g = off.createGain();
        g.gain.value = (opts.normalize && peaks[i] > 0.01)
          ? Math.min(16, 0.89 / peaks[i]) : 1;
        src.connect(g); g.connect(off.destination);
        src.start(t);
        t += b.duration + gap;
      });
      return off.startRendering().then(function (rendered) {
        return { blob: new Blob([encodeWav(rendered)], { type: 'audio/wav' }),
          duration: rendered.duration, peaks: peaks, parts: buffers.length };
      });
    });
  }
  function normalizeBlob(blob) {
    return mergeAudioBlobs([blob], { normalize: true, gapSec: 0 })
      .then(function (r) { return r.blob; });
  }
  function playBufferPreview(buf, gainVal) {
    var ctx = audioCtx();
    var src = ctx.createBufferSource(); src.buffer = buf;
    var g = ctx.createGain(); g.gain.value = gainVal == null ? 0.8 : gainVal;
    src.connect(g); g.connect(ctx.destination);
    src.start();
    return src;
  }

  /* Preview ambience: loops the current scene's ambience under the voice,
     ducked while the voice element is playing. Honored layers/mutes. */
  var previewAudio = { ctx: null, src: null, gain: null, ambId: '', timer: null };
  function stopPreviewAudio() {
    if (previewAudio.timer) { clearInterval(previewAudio.timer); previewAudio.timer = null; }
    if (previewAudio.src) {
      try { previewAudio.src.stop(); } catch (e) {}
      previewAudio.src = null;
    }
    previewAudio.ambId = '';
  }
  function startPreviewAudio(adapter) {
    stopPreviewAudio();
    var project = adapter.getProject();
    if (!project) return;
    var p = normalizeProject(project);
    if (p.layers.ambience === false) return;
    function tick() {
      var proj = adapter.getProject();
      if (!proj || !proj.scenes || !proj.scenes.length) return;
      var idx = adapter.currentSceneIdx ? adapter.currentSceneIdx() : 0;
      var sc = proj.scenes[clamp(idx, 0, proj.scenes.length - 1)];
      var ambId = effectiveAmbience(proj, sc);
      var voiceEl = adapter.voiceAudioEl ? adapter.voiceAudioEl() : null;
      var voicePlaying = voiceEl && !voiceEl.paused && !voiceEl.hidden;
      if (previewAudio.gain) {
        previewAudio.gain.gain.value = voicePlaying ? 0.10 : 0.30; /* auto-duck */
      }
      if (!ambId || ambId === previewAudio.ambId) return;
      previewAudio.ambId = ambId;
      renderAmbienceBuffer(ambId, 12).then(function (buf) {
        if (!buf || previewAudio.ambId !== ambId) return;
        var ctx = audioCtx();
        if (previewAudio.src) { try { previewAudio.src.stop(); } catch (e) {} }
        var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        var g = ctx.createGain(); g.gain.value = 0.30;
        src.connect(g); g.connect(ctx.destination);
        src.start();
        previewAudio.src = src; previewAudio.gain = g;
      }).catch(function () {});
    }
    tick();
    previewAudio.timer = setInterval(tick, 700);
  }

  /* ================= drag-drop AI answer file (A) ======================= */
  function attachDrop(el, onText) {
    if (!el || el._p36Drop) return;
    el._p36Drop = true;
    ['dragenter', 'dragover'].forEach(function (ev) {
      el.addEventListener(ev, function (e) {
        e.preventDefault();
        el.classList.add('p36-drop');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      el.addEventListener(ev, function (e) {
        e.preventDefault();
        el.classList.remove('p36-drop');
      });
    });
    el.addEventListener('drop', function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      if (!/\.(txt|json|md)$/i.test(file.name) && file.type.indexOf('text') !== 0
        && file.type !== 'application/json') {
        if (onText) onText(null, 'শুধু .txt বা .json ফাইল দিন।');
        return;
      }
      file.text().then(function (text) {
        el.value = text;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        if (onText) onText(text, null, file.name);
      }).catch(function (err) {
        if (onText) onText(null, 'ফাইল পড়া যায়নি: ' + err.message);
      });
    });
  }

  /* ================= story tools UI (A) ================================= */
  function statusOf(adapter, msg, kind) {
    if (adapter.status) adapter.status(msg, kind);
  }
  function mountStoryTools(el, adapter) {
    injectCss();
    if (!el) return null;
    el.innerHTML = '<div class="p36-box"><h3>🎬 দৃশ্য-প্রথম পরিকল্পনা ও লম্বা গল্পের ভাগ</h3>'
      + '<p class="muted" style="margin:0">AI প্রম্পটে এখন আগে দৃশ্যের পরিকল্পনা (জায়গা, সময়, কে কোথায় বসা/দাঁড়ানো, পোশাক, আলো, আবহশব্দ, ক্যামেরা) আসে, তারপর সংলাপ — একই দৃশ্যে জায়গা/আলো/পোশাক বদলায় না। ক্যামেরা সাধারণত স্থির থাকে। AI-এর উত্তর ফাইল (.txt/.json) স্ক্রিপ্ট বাক্সে টেনে ছাড়লেও চলবে।</p>'
      + '<div class="p36-grid">'
      + '<div><label>মোট ভাগ (লম্বা গল্পে)</label><input type="number" min="0" max="20" data-p36="partsExpected" value="0"></div>'
      + '<div><label>মোট দৃশ্য আশা করছি</label><input type="number" min="0" max="200" data-p36="expectedScenes" value="0"></div>'
      + '</div>'
      + '<div class="p36-row"><span data-p36="tracker" class="muted"></span></div>'
      + '<label>পরের ভাগের AI উত্তর পেস্ট করুন (Continue)</label>'
      + '<textarea rows="4" data-p36="continuePaste" placeholder="[দৃশ্য ৭: জায়গা=...] এভাবে পরের ভাগ পেস্ট করুন — একই নম্বরের দৃশ্য দুবার বসবে না।"></textarea>'
      + '<div class="p36-row">'
      + '<button type="button" class="btn ghost sm" data-p36="continuePrompt">📋 পরের ভাগের প্রম্পট কপি</button>'
      + '<button type="button" class="btn sm" data-p36="mergeContinue">➕ পরের ভাগ জুড়ুন</button>'
      + '<button type="button" class="btn ghost sm" data-p36="voiceCopy">🎙 ভয়েস স্ক্রিপ্ট এক ক্লিকে কপি</button>'
      + '<button type="button" class="btn ghost sm" data-p36="planPreview">👁 দৃশ্য পরিকল্পনা দেখুন</button>'
      + '</div><div data-p36="planOut"></div>'
      + '<div class="status" data-p36="status"></div></div>';
    function q(sel) { return el.querySelector('[data-p36="' + sel + '"]'); }
    function setSt(msg, kind) {
      var s = q('status');
      s.textContent = msg || '';
      s.className = 'status' + (kind ? ' ' + kind : '');
      statusOf(adapter, msg, kind);
    }
    function refresh() {
      var project = adapter.getProject();
      if (!project) return;
      var p = normalizeProject(project);
      q('partsExpected').value = p.split.partsExpected || 0;
      q('expectedScenes').value = p.split.expectedScenes || 0;
      var tr = splitTrackerState(project);
      var txt = 'পাওয়া দৃশ্য: ' + (tr.receivedScenes.length
        ? tr.receivedScenes.map(bnNum).join(', ') : 'এখনো নেই');
      if (tr.partsExpected) {
        txt += ' · ভাগ পাওয়া: ' + bnNum(tr.partsReceived.length) + '/' + bnNum(tr.partsExpected);
      }
      if (tr.expectedScenes) {
        txt += tr.missing.length
          ? ' · বাকি দৃশ্য: ' + tr.missing.map(bnNum).join(', ')
          : ' · ✅ সব দৃশ্য পাওয়া গেছে';
      }
      q('tracker').textContent = txt;
    }
    ['partsExpected', 'expectedScenes'].forEach(function (k) {
      q(k).addEventListener('change', function () {
        var project = adapter.getProject();
        var p = normalizeProject(project);
        p.split[k] = Math.max(0, parseInt(q(k).value, 10) || 0);
        adapter.save();
        refresh();
      });
    });
    attachDrop(q('continuePaste'), function (text, err, name) {
      if (err) setSt('❌ ' + err, 'err');
      else setSt('✅ ফাইল বসেছে: ' + name + ' — এখন “পরের ভাগ জুড়ুন” চাপুন।', 'ok');
    });
    q('continuePrompt').addEventListener('click', function () {
      var project = adapter.getProject();
      var blocks = sceneBlocks(project.script || '');
      var maxNo = blocks.reduce(function (m, b) { return Math.max(m, b.no || 0); }, 0);
      var p = normalizeProject(project);
      copyText(buildContinuePrompt({
        script: project.script || '', nextSceneNo: maxNo + 1,
        partsExpected: p.split.partsExpected,
        partNo: (p.split.partsReceived.length || 1) + 1
      }), function (ok) {
        setSt(ok ? '✅ পরের ভাগের প্রম্পট কপি হয়েছে — AI-তে পেস্ট করুন।'
          : 'কপি করা যায়নি।', ok ? 'ok' : 'err');
      });
    });
    q('mergeContinue').addEventListener('click', function () {
      var project = adapter.getProject();
      var paste = q('continuePaste').value.trim();
      if (!paste) { setSt('আগে পরের ভাগের উত্তর পেস্ট করুন।', 'err'); return; }
      var res = mergeContinuation(project.script || '', paste);
      adapter.setScript(res.script);
      var p = normalizeProject(project);
      var partNo = (p.split.partsReceived.length || 1) + 1;
      if (p.split.partsReceived.indexOf(partNo) < 0) p.split.partsReceived.push(partNo);
      adapter.save();
      q('continuePaste').value = '';
      refresh();
      setSt('✅ ভাগ জোড়া হয়েছে — নতুন দৃশ্য: '
        + (res.added.length ? res.added.map(bnNum).join(', ') : 'নেই')
        + (res.skipped.length ? ' · একই নম্বর বলে বাদ: ' + res.skipped.map(bnNum).join(', ') : '')
        + '। এবার “স্ক্রিপ্ট থেকে দৃশ্য বানান” চাপুন।', 'ok');
    });
    q('voiceCopy').addEventListener('click', function () {
      var project = adapter.getProject();
      var text = voiceScriptText(project.script || '', project.scenes);
      if (!text.trim()) { setSt('স্ক্রিপ্টে ভয়েসের লাইন নেই।', 'err'); return; }
      copyText(text, function (ok) {
        setSt(ok ? '✅ ভয়েস স্ক্রিপ্ট কপি হয়েছে (' + bnNum(text.split('\n').length)
          + 'টি লাইন) — Google AI Studio বা ভয়েস বাক্সে পেস্ট করুন।'
          : 'কপি করা যায়নি।', ok ? 'ok' : 'err');
      });
    });
    q('planPreview').addEventListener('click', function () {
      var project = adapter.getProject();
      var scenes = project.scenes && project.scenes.length ? project.scenes
        : parseStory(project.script || '', { cast: project.cast || [] });
      if (!scenes.length) { setSt('আগে স্ক্রিপ্ট লিখুন।', 'err'); return; }
      q('planOut').innerHTML = '<table class="p36-table"><tr><th>দৃশ্য</th><th>জায়গা/সময়</th>'
        + '<th>কে কোথায়</th><th>আলো/ক্যামেরা/শব্দ</th></tr>'
        + scenes.map(function (sc, i) {
          var setLabel = engine() && (engine().SETS.filter(function (s) {
            return s.id === sc.set;
          })[0] || {}).label;
          return '<tr><td>' + bnNum(sc.sceneNo || i + 1) + '</td><td>'
            + esc(setLabel || sc.set) + ' · ' + esc(sc.timeOfDay) + '</td><td>'
            + esc((sc.characters || []).map(function (c) {
              return c.name + ' (' + (POSITION_LABELS[c.position] || 'দাঁড়ানো') + ')';
            }).join(', ')) + '</td><td>'
            + esc((LIGHTING_LABELS[sc.lighting] || 'অটো') + ' · '
              + (CAM_LABELS[sc.camera] || sc.camera) + ' · '
              + ((ambienceById(sc.ambience) || {}).label || sc.ambience || '')) + '</td></tr>';
        }).join('') + '</table>';
    });
    refresh();
    return { refresh: refresh };
  }

  /* ================= voice + subtitle tools UI (H) ====================== */
  function mountVoiceTools(el, adapter) {
    injectCss();
    if (!el) return null;
    el.innerHTML = '<div class="p36-box"><h3>🎙 ভয়েস ও সাবটাইটেল — Phase 36</h3>'
      + '<details><summary>Google AI Studio-তে ফ্রি ভয়েস বানান — ধাপে ধাপে</summary>'
      + '<ol style="margin:8px 0;padding-left:22px;line-height:1.8">'
      + '<li>উপরে “ভয়েস স্ক্রিপ্ট এক ক্লিকে কপি” চেপে লাইনগুলো কপি করুন (গল্প ধাপে আছে, নিচেও বোতাম আছে)।</li>'
      + '<li>ব্রাউজারে <b>aistudio.google.com</b> খুলে নিজের Google অ্যাকাউন্টে সাইন ইন করুন (ফ্রি)।</li>'
      + '<li>বাম পাশে <b>Generate speech</b> / Text-to-speech অপশন বাছুন, একটি বাংলা-চলা কণ্ঠ বাছুন।</li>'
      + '<li>কপি করা লাইনগুলো পেস্ট করে <b>Run</b> চাপুন, শুনে দেখুন।</li>'
      + '<li>অডিও ফাইলটি ডাউনলোড করুন, তারপর এখানে “ভয়েস ফাইল আপলোড” দিয়ে বসান। লম্বা হলে ভাগে ভাগে বানিয়ে নিচের “পরের ভাগ জুড়ুন” দিয়ে এক করুন।</li>'
      + '<li>সৎ কথা: AI Studio-র ফ্রি সীমা Google ঠিক করে — সীমা শেষ হলে পরে আবার চেষ্টা করুন বা অ্যাপের অন্য ফ্রি ভয়েস ব্যবহার করুন।</li>'
      + '</ol></details>'
      + '<div class="p36-row"><button type="button" class="btn ghost sm" data-p36="voiceCopy2">🎙 ভয়েস স্ক্রিপ্ট কপি করুন</button>'
      + '<label class="check-label"><input type="checkbox" data-p36="normalizeVoice"> আপলোডের সময় আস্তে ভয়েস জোরে করুন (নরমালাইজ)</label></div>'
      + '<h4>🧩 পরের ভাগ জুড়ুন (একাধিক ভয়েস ফাইল এক করুন)</h4>'
      + '<input type="file" accept="audio/*" multiple data-p36="partsInput">'
      + '<div data-p36="partsList"></div>'
      + '<div class="p36-row"><button type="button" class="btn sm" data-p36="mergeParts">🧩 সব ভাগ জুড়ে এক ভয়েস বানান</button>'
      + '<span class="muted" data-p36="mergeInfo"></span></div>'
      + '<audio controls hidden data-p36="mergePreview" style="width:100%;margin-top:10px"></audio>'
      + '<h4>📝 সাবটাইটেল আকার ও মেলানো (অ্যালাইনমেন্ট)</h4>'
      + '<label>সাবটাইটেলের আকার (<span data-p36="subSizeVal">১০০</span>%) — প্রজেক্টে সংরক্ষিত থাকে</label>'
      + '<input type="range" min="60" max="200" step="5" value="100" data-p36="subSize">'
      + '<div class="p36-row">'
      + '<button type="button" class="btn ghost sm" data-p36="alignAuto">↻ লাইন মেলান (অটো)</button>'
      + '<label class="btn ghost sm" style="cursor:pointer;margin:0">⬆ SRT আমদানি<input type="file" accept=".srt,text/plain" hidden data-p36="srtInput"></label>'
      + '<button type="button" class="btn ghost sm" data-p36="tapStart">👆 ট্যাপ করে মেলান শুরু</button>'
      + '<button type="button" class="btn sm" data-p36="tapBtn" disabled>এই লাইন এখন শুরু (ট্যাপ)</button>'
      + '</div><p class="muted" data-p36="alignInfo"></p>'
      + '<div data-p36="alignList"></div>'
      + '<h4>🎭 কে কাকে বলছে — চরিত্র-কণ্ঠ মেলানো</h4>'
      + '<div class="p36-row">'
      + '<button type="button" class="btn ghost sm" data-p36="tableAuto">↻ গল্প থেকে অটো ভরুন</button>'
      + '<button type="button" class="btn ghost sm" data-p36="tableDownload">⬇ মেলানোর ফাইল ডাউনলোড</button>'
      + '</div>'
      + '<label>AI-এর উত্তর পেস্ট করুন (নম্বর. বক্তা → যাকে বলছে)</label>'
      + '<textarea rows="3" data-p36="tablePaste" placeholder="১. রফিক → শিউলি"></textarea>'
      + '<div class="p36-row"><button type="button" class="btn sm" data-p36="tableApply">✅ উত্তর বসান</button></div>'
      + '<div data-p36="tableOut"></div>'
      + '<div class="status" data-p36="status"></div></div>';
    function q(sel) { return el.querySelector('[data-p36="' + sel + '"]'); }
    function setSt(msg, kind) {
      var s = q('status');
      s.textContent = msg || '';
      s.className = 'status' + (kind ? ' ' + kind : '');
      statusOf(adapter, msg, kind);
    }
    var partFiles = [];
    var tapState = null;
    function renderParts() {
      q('partsList').innerHTML = partFiles.map(function (f, i) {
        return '<div class="p36-line"><span class="grow">' + bnNum(i + 1) + '. '
          + esc(f.name) + ' <span class="muted">(' + (f.size / 1024).toFixed(0) + ' KB)</span></span>'
          + '<button type="button" class="btn ghost sm" data-part-play="' + i + '">▶ শুনুন</button>'
          + '<button type="button" class="btn red sm" data-part-del="' + i + '">✕</button></div>';
      }).join('');
    }
    q('partsInput').addEventListener('change', function (e) {
      partFiles = partFiles.concat(Array.prototype.slice.call(e.target.files || []));
      e.target.value = '';
      renderParts();
      setSt(bnNum(partFiles.length) + 'টি ভাগ বাছা হয়েছে — ক্রম ঠিক আছে কিনা দেখে জুড়ুন।', 'ok');
    });
    q('partsList').addEventListener('click', function (e) {
      var play = e.target.closest('[data-part-play]');
      var del = e.target.closest('[data-part-del]');
      if (play) {
        var f = partFiles[parseInt(play.getAttribute('data-part-play'), 10)];
        var audio = q('mergePreview');
        if (audio.src) URL.revokeObjectURL(audio.src);
        audio.src = URL.createObjectURL(f);
        audio.hidden = false;
        audio.play();
      } else if (del) {
        partFiles.splice(parseInt(del.getAttribute('data-part-del'), 10), 1);
        renderParts();
      }
    });
    q('mergeParts').addEventListener('click', function () {
      var existing = adapter.getVoiceBlob ? adapter.getVoiceBlob() : null;
      var blobs = [];
      if (existing) blobs.push(existing);
      blobs = blobs.concat(partFiles);
      if (blobs.length < 2) {
        setSt('জুড়তে অন্তত দুটি ভাগ লাগবে — আগের ভয়েস থাকলে তার সঙ্গে নতুন ফাইল বাছুন।', 'err');
        return;
      }
      setSt('অপেক্ষা করুন — ভাগগুলো জোড়া হচ্ছে…', 'busy');
      var project = adapter.getProject();
      var p = normalizeProject(project);
      mergeAudioBlobs(blobs, { normalize: p.normalizeVoice !== false, gapSec: 0.25 })
        .then(function (res) {
          adapter.setVoiceBlob(res.blob, 'জোড়া দেওয়া ভয়েস (' + bnNum(res.parts) + ' ভাগ)');
          var audio = q('mergePreview');
          if (audio.src) URL.revokeObjectURL(audio.src);
          audio.src = URL.createObjectURL(res.blob);
          audio.hidden = false;
          q('mergeInfo').textContent = 'মোট দৈর্ঘ্য প্রায় ' + bnNum(res.duration.toFixed(1)) + ' সেকেন্ড';
          partFiles = [];
          renderParts();
          setSt('✅ ' + bnNum(res.parts) + 'টি ভাগ জুড়ে এক ভয়েস হয়েছে ('
            + bnNum(res.duration.toFixed(1)) + ' সেকেন্ড)। শুনে দেখুন।', 'ok');
          if (adapter.onVoiceReady) adapter.onVoiceReady();
        }).catch(function (err) {
          setSt('❌ জোড়া যায়নি: ' + err.message, 'err');
        });
    });
    q('voiceCopy2').addEventListener('click', function () {
      var project = adapter.getProject();
      var text = voiceScriptText(project.script || '', project.scenes);
      if (!text.trim()) { setSt('স্ক্রিপ্টে ভয়েসের লাইন নেই।', 'err'); return; }
      copyText(text, function (ok) {
        setSt(ok ? '✅ ভয়েস স্ক্রিপ্ট কপি হয়েছে।' : 'কপি করা যায়নি।', ok ? 'ok' : 'err');
      });
    });
    q('normalizeVoice').addEventListener('change', function () {
      var project = adapter.getProject();
      normalizeProject(project).normalizeVoice = q('normalizeVoice').checked;
      adapter.save();
    });
    function renderAlignment() {
      var project = adapter.getProject();
      if (!project || !project.scenes || !project.scenes.length) {
        q('alignList').innerHTML = '<p class="muted">আগে দৃশ্য বানান — তারপর লাইন মেলানো যাবে।</p>';
        return;
      }
      var alignment = ensureAlignment(project, {});
      q('alignInfo').textContent = 'মেলানো সংরক্ষিত আছে (' + alignment.source
        + ') — প্রজেক্ট খুললে আবার হিসাব হয় না, তাই দ্রুত খোলে। লাইন বদলালে আবার মেলান।';
      q('alignList').innerHTML = alignment.lines.map(function (l, i) {
        return '<div class="p36-line' + (l.checked ? ' done' : '') + '">'
          + '<input type="checkbox" data-align-check="' + i + '"' + (l.checked ? ' checked' : '')
          + ' aria-label="লাইন যাচাই হয়েছে">'
          + '<span class="grow"><b>' + esc(l.speaker || 'কথক') + ':</b> ' + esc(l.text)
          + '<br><span class="muted">' + bnNum(l.start.toFixed(1)) + '–'
          + bnNum(l.end.toFixed(1)) + ' সেকেন্ড · দৃশ্য ' + bnNum(l.sceneIdx + 1) + '</span></span>'
          + '<button type="button" class="btn ghost sm" data-align-listen="' + i + '">▶ শুনুন</button></div>';
      }).join('');
    }
    q('alignList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-align-listen]');
      if (!btn) return;
      var project = adapter.getProject();
      var alignment = ensureAlignment(project, {});
      var line = alignment.lines[parseInt(btn.getAttribute('data-align-listen'), 10)];
      var audio = adapter.voiceAudioEl ? adapter.voiceAudioEl() : null;
      if (!audio || !audio.src) {
        setSt('আগে ভয়েস বানান বা আপলোড করুন — তারপর লাইন শোনা যাবে।', 'err');
        return;
      }
      audio.currentTime = Math.max(0, line.start);
      audio.play();
      var stopAt = line.end;
      var iv = setInterval(function () {
        if (audio.paused || audio.currentTime >= stopAt) {
          audio.pause();
          clearInterval(iv);
        }
      }, 120);
    });
    q('alignList').addEventListener('change', function (e) {
      var box = e.target.closest('[data-align-check]');
      if (!box) return;
      var project = adapter.getProject();
      var alignment = ensureAlignment(project, {});
      alignment.lines[parseInt(box.getAttribute('data-align-check'), 10)].checked = box.checked;
      adapter.save();
      renderAlignment();
    });
    q('alignAuto').addEventListener('click', function () {
      var project = adapter.getProject();
      setSt('অপেক্ষা করুন — লাইন মেলানো হচ্ছে…', 'busy');
      setTimeout(function () {
        ensureAlignment(project, { force: true, source: 'auto' });
        adapter.save();
        renderAlignment();
        setSt('✅ লাইন মেলানো হয়েছে — নিজে ঠিক করা সময় আর যাচাই-চিহ্ন রয়ে গেছে।', 'ok');
      }, 30);
    });
    q('srtInput').addEventListener('change', function (e) {
      var file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      file.text().then(function (text) {
        var project = adapter.getProject();
        var res = applySrtToProject(project, text);
        adapter.save();
        renderAlignment();
        setSt('✅ SRT থেকে ' + bnNum(res.cues) + 'টি লাইনের সময় বসেছে।', 'ok');
      }).catch(function (err) {
        setSt('❌ ' + err.message, 'err');
      });
    });
    q('tapStart').addEventListener('click', function () {
      var project = adapter.getProject();
      var audio = adapter.voiceAudioEl ? adapter.voiceAudioEl() : null;
      if (!audio || !audio.src) {
        setSt('আগে ভয়েস বানান বা আপলোড করুন — ভয়েস বাজবে, আপনি লাইন শুরুতে ট্যাপ করবেন।', 'err');
        return;
      }
      ensureAlignment(project, {});
      tapState = { idx: 0 };
      q('tapBtn').disabled = false;
      audio.currentTime = 0;
      audio.play();
      setSt('▶ ভয়েস বাজছে — প্রতিটি লাইন শুরু হলেই “ট্যাপ” বোতাম চাপুন (লাইন ১)।', 'busy');
    });
    q('tapBtn').addEventListener('click', function () {
      if (!tapState) return;
      var project = adapter.getProject();
      var audio = adapter.voiceAudioEl();
      var alignment = ensureAlignment(project, {});
      var line = alignment.lines[tapState.idx];
      if (!line) return;
      line.start = Math.round(audio.currentTime * 100) / 100;
      line.edited = true;
      if (tapState.idx > 0) {
        alignment.lines[tapState.idx - 1].end = line.start;
      }
      tapState.idx++;
      if (tapState.idx >= alignment.lines.length) {
        line.end = Math.round((audio.duration || line.start + 2) * 100) / 100;
        alignment.source = 'tap';
        tapState = null;
        q('tapBtn').disabled = true;
        adapter.save();
        renderAlignment();
        setSt('✅ ট্যাপ করে সব লাইন মেলানো হয়েছে ও সংরক্ষিত।', 'ok');
      } else {
        setSt('লাইন ' + bnNum(tapState.idx + 1) + ' শুরু হলে ট্যাপ করুন…', 'busy');
        adapter.save();
        renderAlignment();
      }
    });
    q('subSize').addEventListener('input', function () {
      var project = adapter.getProject();
      var size = setSubtitleSize(project, parseInt(q('subSize').value, 10));
      q('subSizeVal').textContent = bnNum(size);
      adapter.save();
      if (adapter.draw) adapter.draw();
    });
    function renderTable(rows) {
      if (!rows || !rows.length) {
        q('tableOut').innerHTML = '<p class="muted">আগে দৃশ্য বানান।</p>';
        return;
      }
      q('tableOut').innerHTML = '<table class="p36-table"><tr><th>#</th><th>দৃশ্য</th>'
        + '<th>বক্তা</th><th>যাকে বলছে</th><th>লাইন</th></tr>'
        + rows.map(function (r, i) {
          return '<tr' + (r.error ? ' class="bad"' : '') + '><td>' + bnNum(i + 1)
            + '</td><td>' + bnNum(r.scene) + '</td><td>' + esc(r.speaker) + '</td><td>'
            + esc(r.to) + '</td><td>' + esc(r.text)
            + (r.error ? '<br><b>⚠️ ' + esc(r.error) + '</b>' : '') + '</td></tr>';
        }).join('') + '</table>';
    }
    q('tableAuto').addEventListener('click', function () {
      var project = adapter.getProject();
      renderTable(voiceTableRows(project.scenes || []));
      setSt('✅ গল্পের লজিক থেকে টেবিল ভরা হয়েছে — লাল লাইন থাকলে ঠিক করুন।', 'ok');
    });
    q('tableDownload').addEventListener('click', function () {
      var project = adapter.getProject();
      downloadBlob(new Blob([voiceMatchingFileText(project)], { type: 'text/plain;charset=utf-8' }),
        'voice-matching.txt');
      setSt('✅ মেলানোর ফাইল ডাউনলোড হয়েছে — AI-কে দিয়ে উত্তর এনে নিচে পেস্ট করুন।', 'ok');
    });
    q('tableApply').addEventListener('click', function () {
      var project = adapter.getProject();
      var res = applyVoiceTableAnswer(project, q('tablePaste').value);
      adapter.save();
      renderTable(res.rows);
      if (adapter.rerenderScenes) adapter.rerenderScenes();
      setSt(res.applied
        ? '✅ ' + bnNum(res.applied) + 'টি লাইনের বক্তা বসেছে।'
          + (res.errors.length ? ' ভুল: ' + res.errors.join('; ') : '')
        : 'উত্তরে “নম্বর. বক্তা → যাকে” ফরম্যাট পাওয়া যায়নি।',
        res.applied ? 'ok' : 'err');
    });
    function refresh() {
      var project = adapter.getProject();
      if (!project) return;
      var p = normalizeProject(project);
      q('subSize').value = p.subtitleSize;
      q('subSizeVal').textContent = bnNum(p.subtitleSize);
      q('normalizeVoice').checked = !!p.normalizeVoice;
      renderAlignment();
      renderTable(p.voiceTable && p.voiceTable.rows
        ? p.voiceTable.rows : voiceTableRows(project.scenes || []));
    }
    refresh();
    return { refresh: refresh };
  }

  /* ================= edit tools UI (I/J/K big preview) ================== */
  function mountEditTools(el, adapter) {
    injectCss();
    if (!el) return null;
    el.innerHTML = '<div class="p36-box"><h3>🎛 লেয়ার, শব্দ ও বড় প্রিভিউ</h3>'
      + '<p class="muted" style="margin:0">চোখের বোতামে পুরো ভিডিওর লেয়ার চালু/বন্ধ করুন — প্রিভিউ ও রেন্ডার দুটোতেই মানা হবে। আবহশব্দ ও গান অ্যাপের নিজস্ব তৈরি (সিন্থেসাইজড), রেকর্ডিং নয়।</p>'
      + '<div class="p36-row" data-p36="layers"></div>'
      + '<h4>🔊 এই ভিডিওতে যা যা বাজছে</h4>'
      + '<div class="p36-row"><button type="button" class="btn ghost sm" data-p36="autoAmbience">🪄 দৃশ্য অনুযায়ী আবহশব্দ বসান</button>'
      + '<select data-p36="ambPreviewSel" style="width:auto;min-width:180px"></select>'
      + '<button type="button" class="btn ghost sm" data-p36="ambPreview">▶ আবহ শুনুন</button>'
      + '<select data-p36="moodSel" style="width:auto;min-width:170px"></select>'
      + '<button type="button" class="btn ghost sm" data-p36="moodPreview">▶ মুড গান শুনুন</button></div>'
      + '<div data-p36="audioList"></div>'
      + '<h4>🖼 বড় প্রিভিউ</h4>'
      + '<div class="p36-row">'
      + '<button type="button" class="btn ghost sm" data-p36="collapseList">📋 দৃশ্যের তালিকা লুকান/দেখান</button>'
      + '<button type="button" class="btn ghost sm" data-p36="swapSides">⇄ পাশ বদলান</button>'
      + '<label style="margin:0">প্রিভিউর আকার <input type="range" min="300" max="900" step="20" value="400" data-p36="previewSize" style="width:150px;vertical-align:middle"></label>'
      + '</div>'
      + '<h4>💾 দৃশ্যের টেমপ্লেট</h4>'
      + '<div class="p36-row"><input type="text" data-p36="tplName" placeholder="টেমপ্লেটের নাম" style="width:auto;flex:1;min-width:160px">'
      + '<button type="button" class="btn ghost sm" data-p36="tplSave">বর্তমান দৃশ্য সংরক্ষণ</button></div>'
      + '<div data-p36="tplList"></div>'
      + '<div class="status" data-p36="status"></div></div>';
    function q(sel) { return el.querySelector('[data-p36="' + sel + '"]'); }
    function setSt(msg, kind) {
      var s = q('status');
      s.textContent = msg || '';
      s.className = 'status' + (kind ? ' ' + kind : '');
      statusOf(adapter, msg, kind);
    }
    var LAYER_LABELS = { subtitle: '👁 সাবটাইটেল', voice: '👁 ভয়েস', sfx: '👁 SFX',
      ambience: '👁 আবহশব্দ', music: '👁 গান' };
    function renderLayers() {
      var project = adapter.getProject();
      var p = normalizeProject(project);
      q('layers').innerHTML = Object.keys(LAYER_LABELS).map(function (k) {
        var on = p.layers[k] !== false;
        return '<button type="button" class="p36-eye' + (on ? '' : ' off')
          + '" data-layer="' + k + '" aria-pressed="' + on + '">'
          + LAYER_LABELS[k] + (on ? '' : ' (বন্ধ)') + '</button>';
      }).join('');
    }
    q('layers').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-layer]');
      if (!btn) return;
      var project = adapter.getProject();
      var p = normalizeProject(project);
      var k = btn.getAttribute('data-layer');
      p.layers[k] = p.layers[k] === false ? true : false;
      adapter.save();
      renderLayers();
      renderAudioList();
      if (adapter.draw) adapter.draw();
      setSt(LAYER_LABELS[k] + (p.layers[k] ? ' চালু হয়েছে।' : ' বন্ধ হয়েছে — প্রিভিউ ও রেন্ডারে বাজবে/দেখাবে না।'), 'ok');
    });
    function renderAudioList() {
      var project = adapter.getProject();
      if (!project) return;
      var items = audioItems(project);
      if (!items.length) {
        q('audioList').innerHTML = '<p class="muted">এখনো কোনো শব্দ বসেনি — দৃশ্য বানালে আবহশব্দ আসবে।</p>';
        return;
      }
      q('audioList').innerHTML = items.map(function (it) {
        var replaceOpts = '';
        if (it.kind === 'ambience') {
          replaceOpts = '<select data-audio-replace="' + esc(it.key) + '">'
            + '<option value="">বদলি: আগেরটাই</option>'
            + AMBIENCES.map(function (a) {
              return '<option value="' + a.id + '"'
                + (it.replace === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>';
            }).join('') + '</select>';
        } else if (it.kind === 'music') {
          replaceOpts = '<select data-audio-replace="' + esc(it.key) + '">'
            + '<option value="">বদলি: আগেরটাই</option>'
            + MUSIC_MOODS.map(function (m) {
              return '<option value="' + m.id + '"'
                + (it.replace === m.id ? ' selected' : '') + '>মুড: ' + esc(m.label) + '</option>';
            }).join('') + '</select>';
        }
        return '<div class="p36-audio-item' + (it.muted ? ' muted-item' : '') + '">'
          + '<span class="grow">' + esc(it.label) + (it.muted ? ' — বন্ধ' : '') + '</span>'
          + replaceOpts
          + '<button type="button" class="btn ghost sm" data-audio-mute="' + esc(it.key) + '">'
          + (it.muted ? '🔊 চালু করুন' : '🔇 বন্ধ করুন') + '</button></div>';
      }).join('');
    }
    q('audioList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-audio-mute]');
      if (!btn) return;
      var project = adapter.getProject();
      var p = normalizeProject(project);
      var key = btn.getAttribute('data-audio-mute');
      if (p.audioMuted[key]) delete p.audioMuted[key];
      else p.audioMuted[key] = true;
      adapter.save();
      renderAudioList();
      setSt(p.audioMuted[key] ? '🔇 পুরো ভিডিওতে বন্ধ হয়েছে।' : '🔊 আবার চালু হয়েছে।', 'ok');
    });
    q('audioList').addEventListener('change', function (e) {
      var sel = e.target.closest('[data-audio-replace]');
      if (!sel) return;
      var project = adapter.getProject();
      var p = normalizeProject(project);
      var key = sel.getAttribute('data-audio-replace');
      if (sel.value) p.audioReplace[key] = sel.value;
      else delete p.audioReplace[key];
      adapter.save();
      renderAudioList();
      setSt('✅ বদলি বসেছে — প্রিভিউ ও রেন্ডারে নতুন শব্দ বাজবে।', 'ok');
    });
    q('autoAmbience').addEventListener('click', function () {
      var project = adapter.getProject();
      if (!project.scenes || !project.scenes.length) {
        setSt('আগে দৃশ্য বানান।', 'err');
        return;
      }
      var n = autoPlaceAmbience(project.scenes);
      adapter.save();
      renderAudioList();
      if (adapter.rerenderScenes) adapter.rerenderScenes();
      setSt('✅ ' + bnNum(n) + 'টি দৃশ্যে জায়গা অনুযায়ী আবহশব্দ বসেছে (ভয়েসের সময় নিজে কমে যাবে)।', 'ok');
    });
    q('ambPreviewSel').innerHTML = AMBIENCES.map(function (a) {
      return '<option value="' + a.id + '">' + esc(a.label) + '</option>';
    }).join('');
    q('moodSel').innerHTML = '<option value="">গানের মুড: আগের ট্র্যাক</option>'
      + MUSIC_MOODS.map(function (m) {
        return '<option value="' + m.id + '">মুড: ' + esc(m.label) + '</option>';
      }).join('');
    q('ambPreview').addEventListener('click', function () {
      setSt('আবহশব্দ বাজছে (নমুনা, সিন্থেসাইজড)…', 'busy');
      renderAmbienceBuffer(q('ambPreviewSel').value, 6).then(function (buf) {
        playBufferPreview(buf, 0.9);
        setSt('▶ আবহশব্দের নমুনা বাজছে।', 'ok');
      }).catch(function (err) { setSt('❌ ' + err.message, 'err'); });
    });
    q('moodSel').addEventListener('change', function () {
      var project = adapter.getProject();
      normalizeProject(project).musicMood = q('moodSel').value;
      adapter.save();
      renderAudioList();
      setSt(q('moodSel').value ? '✅ গানের মুড বসেছে।' : 'আগের গানের ট্র্যাকেই ফিরেছে।', 'ok');
    });
    q('moodPreview').addEventListener('click', function () {
      var id = q('moodSel').value || 'shanto';
      setSt('মুড গান বাজছে (নমুনা)…', 'busy');
      renderMusicMoodBuffer(id, 8).then(function (buf) {
        playBufferPreview(buf, 0.9);
        setSt('▶ মুড গানের নমুনা বাজছে।', 'ok');
      }).catch(function (err) { setSt('❌ ' + err.message, 'err'); });
    });
    /* big preview: collapse side list, drag-resize via range, swap sides */
    var listHidden = false;
    q('collapseList').addEventListener('click', function () {
      var list = adapter.listEl && adapter.listEl();
      if (!list) return;
      listHidden = !listHidden;
      list.style.display = listHidden ? 'none' : '';
      setSt(listHidden ? 'দৃশ্যের তালিকা লুকানো — প্রিভিউ বড় করে দেখুন।' : 'দৃশ্যের তালিকা আবার দেখাচ্ছে।', 'ok');
    });
    q('swapSides').addEventListener('click', function () {
      var card = adapter.cardEl && adapter.cardEl();
      var list = adapter.listEl && adapter.listEl();
      if (!card || !list) return;
      var swapped = card.classList.toggle('p36-swapped');
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      list.style.order = swapped ? '-1' : '';
      setSt(swapped ? 'তালিকা উপরে, প্রিভিউ নিচে।' : 'আগের সাজে ফিরেছে।', 'ok');
    });
    q('previewSize').addEventListener('input', function () {
      var canvas = adapter.canvasEl && adapter.canvasEl();
      if (!canvas) return;
      canvas.style.maxWidth = q('previewSize').value + 'px';
      canvas.style.width = '100%';
    });
    function renderTemplates() {
      var list = listTemplates();
      q('tplList').innerHTML = list.length ? list.map(function (t) {
        return '<div class="p36-line"><span class="grow">💾 ' + esc(t.name)
          + ' <span class="muted">(' + esc(t.scene.set || '') + ')</span></span>'
          + '<button type="button" class="btn ghost sm" data-tpl-use="' + t.id + '">দৃশ্য হিসেবে যোগ করুন</button>'
          + '<button type="button" class="btn red sm" data-tpl-del="' + t.id + '">✕</button></div>';
      }).join('') : '<p class="muted">কোনো টেমপ্লেট নেই — পছন্দের দৃশ্য সংরক্ষণ করে অন্য গল্পেও ব্যবহার করুন।</p>';
    }
    q('tplSave').addEventListener('click', function () {
      var project = adapter.getProject();
      if (!project.scenes || !project.scenes.length) {
        setSt('আগে দৃশ্য বানান।', 'err');
        return;
      }
      var idx = adapter.currentSceneIdx ? adapter.currentSceneIdx() : 0;
      var sc = project.scenes[clamp(idx, 0, project.scenes.length - 1)];
      try {
        var tpl = saveTemplate(q('tplName').value.trim() || ('দৃশ্য ' + bnNum(idx + 1)), sc);
        q('tplName').value = '';
        renderTemplates();
        setSt('✅ টেমপ্লেট সংরক্ষিত: ' + tpl.name + ' — অন্য গল্পেও পাবেন।', 'ok');
      } catch (err) { setSt('❌ ' + err.message, 'err'); }
    });
    q('tplList').addEventListener('click', function (e) {
      var use = e.target.closest('[data-tpl-use]');
      var del = e.target.closest('[data-tpl-del]');
      if (use) {
        var tpl = listTemplates().filter(function (t) {
          return t.id === use.getAttribute('data-tpl-use');
        })[0];
        if (!tpl) return;
        var project = adapter.getProject();
        project.scenes = project.scenes || [];
        project.scenes.push(clone(tpl.scene));
        adapter.save();
        if (adapter.rerenderScenes) adapter.rerenderScenes();
        if (adapter.draw) adapter.draw();
        setSt('✅ টেমপ্লেটের দৃশ্য যোগ হয়েছে: ' + tpl.name, 'ok');
      } else if (del) {
        deleteTemplate(del.getAttribute('data-tpl-del'));
        renderTemplates();
        setSt('টেমপ্লেট মোছা হয়েছে।', 'ok');
      }
    });
    function refresh() {
      var project = adapter.getProject();
      if (!project) return;
      var p = normalizeProject(project);
      q('moodSel').value = p.musicMood || '';
      renderLayers();
      renderAudioList();
      renderTemplates();
    }
    refresh();
    return { refresh: refresh };
  }

  /* ================= character folders + preview (G) ==================== */
  function mountCharacterFolders(el, adapter) {
    injectCss();
    if (!el || !data()) return null;
    var D = data();
    var counts = D.COUNTS || { byCategory: {} };
    var selectedCat = D.CATEGORIES[0];
    var previewChar = null;
    var previewAction = 'talk';
    var raf = 0;
    el.innerHTML = '<div class="p36-box"><h3>🗂 চরিত্রের ফোল্ডার ('
      + bnNum(D.CHARACTERS.length) + 'টি চরিত্র · ' + bnNum(D.CATEGORIES.length) + 'টি ফোল্ডার)</h3>'
      + '<div class="p36-row" data-p36="cats"></div>'
      + '<div class="chargrid" data-p36="grid"></div>'
      + '<div class="p36-preview-panel" data-p36="preview" hidden>'
      + '<canvas width="360" height="450" data-p36="previewCanvas"></canvas>'
      + '<p style="margin:8px 0 0"><b data-p36="previewName"></b></p>'
      + '<div class="p36-row" style="justify-content:center" data-p36="previewActions"></div>'
      + '<div class="p36-row" style="justify-content:center">'
      + '<button type="button" class="btn sm" data-p36="addCast">➕ কাস্টে যোগ করুন</button>'
      + '<button type="button" class="btn ghost sm" data-p36="addScene">🎬 দৃশ্যে বসান</button>'
      + '<button type="button" class="btn ghost sm" data-p36="customize">🎨 কাস্টমাইজ করুন</button>'
      + '</div></div>'
      + '<div class="status" data-p36="status"></div></div>';
    function q(sel) { return el.querySelector('[data-p36="' + sel + '"]'); }
    function setSt(msg, kind) {
      var s = q('status');
      s.textContent = msg || '';
      s.className = 'status' + (kind ? ' ' + kind : '');
      statusOf(adapter, msg, kind);
    }
    var PREVIEW_ACTIONS = [
      ['talk', '🗣 কথা'], ['walk', '🚶 হাঁটা'], ['sit', '🧎 বসা'],
      ['dua', '🤲 দোয়া'], ['pranam', '🙏 প্রণাম'], ['namaskar', '🙏 নমস্কার'],
      ['phone', '📱 ফোন'], ['give', '🤲 দেওয়া'], ['lie', '🛏 শোয়া']
    ];
    q('previewActions').innerHTML = PREVIEW_ACTIONS.map(function (a) {
      return '<button type="button" class="p36-chip' + (a[0] === previewAction ? ' active' : '')
        + '" data-preview-action="' + a[0] + '">' + a[1] + '</button>';
    }).join('');
    function drawPreview(t) {
      if (!previewChar || !engine()) return;
      var ch = clone(previewChar);
      ch.action = previewAction;
      ch.position = previewAction === 'lie' ? 'lie-bed'
        : previewAction === 'sit' ? 'sit-chair' : (ch.position || 'stand');
      engine().drawCharacterStandalone(q('previewCanvas'), ch, { t: t || 0.6 });
    }
    function animatePreview() {
      cancelAnimationFrame(raf);
      var t0 = performance.now();
      (function frame(now) {
        if (q('preview').hidden) return;
        drawPreview(((now - t0) / 1000) % 4);
        raf = requestAnimationFrame(frame);
      })(t0);
    }
    function renderCats() {
      q('cats').innerHTML = D.CATEGORIES.map(function (cat) {
        var n = counts.byCategory && counts.byCategory[cat] != null
          ? counts.byCategory[cat]
          : D.CHARACTERS.filter(function (c) { return c.cat === cat; }).length;
        return '<button type="button" class="p36-chip' + (cat === selectedCat ? ' active' : '')
          + '" data-cat="' + esc(cat) + '">' + esc(cat)
          + ' <span class="cnt">(' + bnNum(n) + ')</span></button>';
      }).join('');
    }
    function renderGrid() {
      var chars = D.CHARACTERS.filter(function (c) { return c.cat === selectedCat; });
      var grid = q('grid');
      grid.innerHTML = chars.map(function (ch) {
        return '<button type="button" class="charcell" data-char-idx="'
          + D.CHARACTERS.indexOf(ch) + '"><canvas width="192" height="240"></canvas>'
          + '<span class="nm">' + esc(ch.name) + '</span></button>';
      }).join('');
      var canvases = grid.querySelectorAll('canvas');
      chars.forEach(function (ch, i) {
        if (canvases[i] && engine()) engine().drawCharacterStandalone(canvases[i], ch, {});
      });
    }
    q('cats').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-cat]');
      if (!chip) return;
      selectedCat = chip.getAttribute('data-cat');
      renderCats();
      renderGrid();
    });
    q('grid').addEventListener('click', function (e) {
      var cell = e.target.closest('[data-char-idx]');
      if (!cell) return;
      previewChar = clone(D.CHARACTERS[parseInt(cell.getAttribute('data-char-idx'), 10)]);
      q('preview').hidden = false;
      q('previewName').textContent = previewChar.name + ' — ' + previewChar.cat;
      animatePreview();
      q('preview').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    q('previewActions').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-preview-action]');
      if (!btn) return;
      previewAction = btn.getAttribute('data-preview-action');
      q('previewActions').querySelectorAll('[data-preview-action]').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      animatePreview();
    });
    q('addCast').addEventListener('click', function () {
      if (!previewChar) return;
      if (adapter.addToCast) adapter.addToCast(clone(previewChar));
      setSt('✅ “' + previewChar.name + '” কাস্টে যোগ হয়েছে।', 'ok');
    });
    q('addScene').addEventListener('click', function () {
      if (!previewChar) return;
      var ok = adapter.addToScene ? adapter.addToScene(clone(previewChar)) : false;
      setSt(ok ? '✅ “' + previewChar.name + '” দৃশ্যে বসেছে।'
        : 'আগে দৃশ্য বানান, তারপর দৃশ্যে বসান।', ok ? 'ok' : 'err');
    });
    q('customize').addEventListener('click', function () {
      if (!previewChar) return;
      if (adapter.setCustChar) adapter.setCustChar(clone(previewChar));
      setSt('🎨 “' + previewChar.name + '” কাস্টমাইজারে বসেছে — বয়সের ধাপসহ সাজান।', 'ok');
    });
    renderCats();
    renderGrid();
    return { refresh: function () { renderCats(); renderGrid(); } };
  }

  /* ================= per-scene card extras (G/I) ======================== */
  function sceneCardExtras(scene, i) {
    injectCss();
    var amb = ambienceById(scene.ambience || ambienceForScene(scene));
    var contents = [];
    (scene.characters || []).forEach(function (ch, ci) {
      contents.push({ label: '🧑 ' + ch.name, kind: 'char', idx: ci });
      if (ch.handItem) {
        var propLabel = engine() && (engine().PROPS.filter(function (p) {
          return p.id === ch.handItem;
        })[0] || {}).label;
        contents.push({ label: '✋ ' + ch.name + ': ' + (propLabel || ch.handItem),
          kind: 'hand', idx: ci });
      }
    });
    (scene.props || []).forEach(function (pr, pi) {
      var lbl = engine() && (engine().PROPS.filter(function (p) {
        return p.id === pr.id;
      })[0] || {}).label;
      contents.push({ label: '🧩 ' + (lbl || pr.id), kind: 'prop', idx: pi });
    });
    var charRows = (scene.characters || []).map(function (ch, ci) {
      var ageOpts = (engine() ? engine().AGE_STAGES : []).map(function (a) {
        return '<option value="' + a.id + '"'
          + ((ch.ageStage == null ? 4 : ch.ageStage) === a.id ? ' selected' : '')
          + '>' + esc(a.label) + '</option>';
      }).join('');
      return '<div class="minirow" style="margin-top:6px">'
        + '<div><label>' + esc(ch.name) + ' — অবস্থান</label><select data-sc="' + i
        + '" data-ci="' + ci + '" data-p36-field="position">'
        + Object.keys(POSITION_LABELS).map(function (k) {
          return '<option value="' + k + '"'
            + ((ch.position || 'stand') === k ? ' selected' : '') + '>'
            + esc(POSITION_LABELS[k]) + '</option>';
        }).join('') + '</select></div>'
        + '<div><label>বয়সের ধাপ</label><select data-sc="' + i + '" data-ci="' + ci
        + '" data-p36-field="ageStage">' + ageOpts + '</select></div>'
        + '<div><label>হাতে যা আছে</label><select data-sc="' + i + '" data-ci="' + ci
        + '" data-p36-field="handItem"><option value="">কিছু না</option>'
        + (engine() ? engine().PROPS.map(function (p) {
          return '<option value="' + p.id + '"'
            + (ch.handItem === p.id ? ' selected' : '') + '>' + esc(p.label) + '</option>';
        }).join('') : '') + '</select></div>'
        + '</div>';
    }).join('');
    var propRows = (scene.props || []).map(function (pr, pi) {
      var lbl = engine() && (engine().PROPS.filter(function (p) {
        return p.id === pr.id;
      })[0] || {}).label;
      return '<div class="minirow" style="margin-top:6px"><div><label>🧩 '
        + esc(lbl || pr.id) + ' — নড়াচড়া</label><select data-sc="' + i
        + '" data-pi="' + pi + '" data-p36-field="propMotion">'
        + [['none', 'স্থির'], ['walk', 'হাঁটবে'], ['fly', 'উড়বে'],
          ['rotate', 'ঘুরবে'], ['sway', 'দুলবে']].map(function (m) {
          return '<option value="' + m[0] + '"'
            + ((pr.motion || 'none') === m[0] ? ' selected' : '') + '>' + m[1] + '</option>';
        }).join('') + '</select></div>'
        + '<div><label>কোন শটে</label><select data-sc="' + i + '" data-pi="' + pi
        + '" data-p36-field="propScope"><option value="this"'
        + (pr.scope === 'all' ? '' : ' selected') + '>শুধু এই শটে</option>'
        + '<option value="all"' + (pr.scope === 'all' ? ' selected' : '')
        + '>সব শটে</option></select></div></div>';
    }).join('');
    return '<div class="p36-fix">'
      + '<div class="p36-row" style="margin-top:0"><b>শটের দৈর্ঘ্য</b>'
      + '<button type="button" class="btn ghost sm" data-p36-dur="' + i + ':-0.5">− ০.৫</button>'
      + '<span>' + bnNum((scene.duration || 4).toFixed(1)) + ' সেকেন্ড</span>'
      + '<button type="button" class="btn ghost sm" data-p36-dur="' + i + ':0.5">+ ০.৫</button>'
      + '<span class="muted">আবহ: ' + esc(amb ? amb.label : '') + ' · '
      + esc(MODE_LABELS[scene.mode || 'normal']) + '</span></div>'
      + '<div class="minirow" style="margin-top:8px">'
      + '<div><label>আলো</label><select data-sc="' + i + '" data-p36-field="lighting">'
      + Object.keys(LIGHTING_LABELS).map(function (k) {
        return '<option value="' + k + '"'
          + ((scene.lighting || 'auto') === k ? ' selected' : '') + '>'
          + esc(LIGHTING_LABELS[k]) + '</option>';
      }).join('') + '</select></div>'
      + '<div><label>দেয়ালের সাজ</label><select data-sc="' + i + '" data-p36-field="wallDecor">'
      + Object.keys(WALL_LABELS).map(function (k) {
        return '<option value="' + k + '"'
          + ((scene.wallDecor || 'auto') === k ? ' selected' : '') + '>'
          + esc(WALL_LABELS[k]) + '</option>';
      }).join('') + '</select></div>'
      + '<div><label>দৃশ্যের ধরন</label><select data-sc="' + i + '" data-p36-field="mode">'
      + Object.keys(MODE_LABELS).map(function (k) {
        return '<option value="' + k + '"'
          + ((scene.mode || 'normal') === k ? ' selected' : '') + '>'
          + esc(MODE_LABELS[k]) + '</option>';
      }).join('') + '</select></div>'
      + '<div><label>আবহশব্দ</label><select data-sc="' + i + '" data-p36-field="ambience">'
      + AMBIENCES.map(function (a) {
        return '<option value="' + a.id + '"'
          + ((scene.ambience || '') === a.id ? ' selected' : '') + '>'
          + esc(a.label) + '</option>';
      }).join('') + '</select></div>'
      + '</div>'
      + '<div class="p36-row">'
      + '<button type="button" class="btn ghost sm" data-p36-room="' + i + ':bedroom">🛏 শোবার ঘর সাজান</button>'
      + '<button type="button" class="btn ghost sm" data-p36-room="' + i + ':living">🛋 বসার ঘর সাজান</button>'
      + '</div>'
      + charRows + propRows
      + '<label>এই শটে যা যা আছে</label><div class="p36-contents">'
      + (contents.length ? contents.map(function (c) {
        return '<span class="p36-tag">' + esc(c.label)
          + '<button type="button" data-p36-remove="' + i + ':' + c.kind + ':' + c.idx
          + '" aria-label="সরান">✕</button></span>';
      }).join('') : '<span class="muted">কিছু নেই</span>')
      + '</div>'
      + '<label>এই দৃশ্য ঠিক নেই? বদলান</label>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + '<input type="text" data-p36-fix-input="' + i + '" style="flex:1;min-width:200px" '
      + 'placeholder="যেমন: রাত করো / ঘরের ভিতরে নাও / টুনটুন থাকবে না / সবাই বসা থাকবে">'
      + '<button type="button" class="btn sm" data-p36-fix="' + i + '">ঠিক করুন</button>'
      + '<button type="button" class="btn ghost sm" data-p36-fix-ai="' + i + '">🤖 AI দিয়ে</button>'
      + '</div>'
      + '<div data-p36-fix-box="' + i + '" hidden>'
      + '<label>AI প্রম্পট (কপি করে AI-তে দিন)</label>'
      + '<textarea rows="4" data-p36-fix-prompt="' + i + '"></textarea>'
      + '<div class="p36-row"><button type="button" class="btn ghost sm" data-p36-fix-copy="'
      + i + '">📋 প্রম্পট কপি</button></div>'
      + '<label>AI-এর উত্তর পেস্ট করুন</label>'
      + '<textarea rows="3" data-p36-fix-paste="' + i + '"></textarea>'
      + '<div class="p36-row"><button type="button" class="btn sm" data-p36-fix-apply="'
      + i + '">✅ শুধু এই দৃশ্যে বসান</button></div></div>'
      + '<div class="status" data-p36-fix-status="' + i + '"></div>'
      + '</div>';
  }
  /* Returns true when the event was a Phase 36 scene-card control. */
  function handleSceneCardChange(e, adapter) {
    var el = e.target;
    var field = el.getAttribute && el.getAttribute('data-p36-field');
    if (!field) return false;
    var project = adapter.getProject();
    var sc = project.scenes[parseInt(el.getAttribute('data-sc'), 10)];
    if (!sc) return true;
    var ci = el.getAttribute('data-ci');
    var pi = el.getAttribute('data-pi');
    if (ci != null && sc.characters[ci]) {
      var ch = sc.characters[ci];
      if (field === 'ageStage') {
        ch.ageStage = parseInt(el.value, 10);
        ch.age = ch.ageStage <= 2 ? 'child' : ch.ageStage >= 6 ? 'elder' : 'adult';
        ch.scale = 1;
      } else if (field === 'handItem') {
        ch.handItem = el.value || null;
      } else if (field === 'position') {
        ch.position = el.value;
        if (el.value === 'lie-bed') ch.action = 'lie';
        else if (el.value.indexOf('sit') === 0 || el.value === 'desk') ch.action = 'sit';
        else if (ch.action === 'lie' || ch.action === 'sit') ch.action = 'idle';
      }
    } else if (pi != null && sc.props && sc.props[pi]) {
      if (field === 'propMotion') sc.props[pi].motion = el.value;
      if (field === 'propScope') {
        sc.props[pi].scope = el.value;
        if (el.value === 'all') {
          project.scenes.forEach(function (other) {
            if (other === sc) return;
            other.props = other.props || [];
            if (!other.props.some(function (p) { return p.id === sc.props[pi].id; })) {
              other.props.push(clone(sc.props[pi]));
            }
          });
        }
      }
    } else {
      sc[field] = el.value;
      if (field === 'mode' && el.value === 'device-voice' && !sc.device) sc.device = 'radio';
    }
    adapter.save();
    if (adapter.draw) adapter.draw();
    return true;
  }
  function handleSceneCardClick(e, adapter) {
    var durBtn = e.target.closest && e.target.closest('[data-p36-dur]');
    var roomBtn = e.target.closest && e.target.closest('[data-p36-room]');
    var removeBtn = e.target.closest && e.target.closest('[data-p36-remove]');
    var fixBtn = e.target.closest && e.target.closest('[data-p36-fix]');
    var fixAiBtn = e.target.closest && e.target.closest('[data-p36-fix-ai]');
    var fixCopyBtn = e.target.closest && e.target.closest('[data-p36-fix-copy]');
    var fixApplyBtn = e.target.closest && e.target.closest('[data-p36-fix-apply]');
    if (!durBtn && !roomBtn && !removeBtn && !fixBtn && !fixAiBtn && !fixCopyBtn && !fixApplyBtn) {
      return false;
    }
    var project = adapter.getProject();
    function fixStatus(i, msg, kind) {
      var s = document.querySelector('[data-p36-fix-status="' + i + '"]');
      if (s) { s.textContent = msg; s.className = 'status' + (kind ? ' ' + kind : ''); }
      statusOf(adapter, msg, kind);
    }
    if (durBtn) {
      var parts = durBtn.getAttribute('data-p36-dur').split(':');
      var sc1 = project.scenes[parseInt(parts[0], 10)];
      sc1.duration = clamp((sc1.duration || 4) + parseFloat(parts[1]), 1, 30);
      adapter.save();
      if (adapter.rerenderScenes) adapter.rerenderScenes();
      if (adapter.draw) adapter.draw();
      return true;
    }
    if (roomBtn) {
      var rp = roomBtn.getAttribute('data-p36-room').split(':');
      var sc2 = project.scenes[parseInt(rp[0], 10)];
      sc2.set = 'village-home-interior';
      if (rp[1] === 'bedroom') { sc2.room = 'bedroom'; sc2.furniture = 'bed'; }
      else { sc2.room = 'living'; sc2.furniture = 'dining'; }
      if (sc2.wallDecor === 'empty') sc2.wallDecor = 'auto';
      adapter.save();
      if (adapter.rerenderScenes) adapter.rerenderScenes();
      if (adapter.draw) adapter.draw();
      statusOf(adapter, rp[1] === 'bedroom' ? '🛏 শোবার ঘর সাজানো হয়েছে।' : '🛋 বসার ঘর সাজানো হয়েছে।', 'ok');
      return true;
    }
    if (removeBtn) {
      var mp = removeBtn.getAttribute('data-p36-remove').split(':');
      var sc3 = project.scenes[parseInt(mp[0], 10)];
      var idx = parseInt(mp[2], 10);
      if (mp[1] === 'char') sc3.characters.splice(idx, 1);
      else if (mp[1] === 'hand' && sc3.characters[idx]) sc3.characters[idx].handItem = null;
      else if (mp[1] === 'prop' && sc3.props) sc3.props.splice(idx, 1);
      adapter.save();
      if (adapter.rerenderScenes) adapter.rerenderScenes();
      if (adapter.draw) adapter.draw();
      return true;
    }
    if (fixBtn) {
      var fi = parseInt(fixBtn.getAttribute('data-p36-fix'), 10);
      var input = document.querySelector('[data-p36-fix-input="' + fi + '"]');
      var res = sceneFixLocal(project.scenes[fi], input.value, {});
      if (res) {
        adapter.save();
        if (adapter.rerenderScenes) adapter.rerenderScenes();
        if (adapter.draw) adapter.draw();
        fixStatus(fi, '✅ শুধু এই দৃশ্য বদলেছে: ' + res.notes.join(' · '), 'ok');
      } else {
        fixStatus(fi, 'এই নির্দেশনা নিজে বুঝতে পারিনি — “🤖 AI দিয়ে” চেপে প্রম্পট কপি করে AI-এর উত্তর বসান।', 'err');
        var box = document.querySelector('[data-p36-fix-box="' + fi + '"]');
        if (box) {
          box.hidden = false;
          document.querySelector('[data-p36-fix-prompt="' + fi + '"]').value =
            sceneFixPrompt(project.scenes[fi], input.value, fi);
        }
      }
      return true;
    }
    if (fixAiBtn) {
      var ai = parseInt(fixAiBtn.getAttribute('data-p36-fix-ai'), 10);
      var input2 = document.querySelector('[data-p36-fix-input="' + ai + '"]');
      var box2 = document.querySelector('[data-p36-fix-box="' + ai + '"]');
      box2.hidden = false;
      document.querySelector('[data-p36-fix-prompt="' + ai + '"]').value =
        sceneFixPrompt(project.scenes[ai], input2.value || 'দৃশ্যটি আরও ভালো করো', ai);
      return true;
    }
    if (fixCopyBtn) {
      var ci2 = parseInt(fixCopyBtn.getAttribute('data-p36-fix-copy'), 10);
      copyText(document.querySelector('[data-p36-fix-prompt="' + ci2 + '"]').value,
        function (ok) {
          fixStatus(ci2, ok ? '✅ প্রম্পট কপি হয়েছে।' : 'কপি করা যায়নি।', ok ? 'ok' : 'err');
        });
      return true;
    }
    if (fixApplyBtn) {
      var pi2 = parseInt(fixApplyBtn.getAttribute('data-p36-fix-apply'), 10);
      var paste = document.querySelector('[data-p36-fix-paste="' + pi2 + '"]').value;
      try {
        applySceneFixAnswer(project.scenes[pi2], paste, { cast: project.cast || [] });
        adapter.save();
        if (adapter.rerenderScenes) adapter.rerenderScenes();
        if (adapter.draw) adapter.draw();
        fixStatus(pi2, '✅ AI-এর বদল শুধু এই দৃশ্যে বসেছে।', 'ok');
      } catch (err) {
        fixStatus(pi2, '❌ ' + err.message, 'err');
      }
      return true;
    }
    return false;
  }

  /* ================= flow: next glow, help, changelog (K) =============== */
  /* Single release constant: bump these two together every release;
     popup header + seen-key derive from them, never hardcode elsewhere. */
  var APP_VERSION = 'v1.5.0';
  var CHANGELOG_PHASE = 'Phase 45';
  var CHANGELOG_VERSION = CHANGELOG_PHASE.toLowerCase().replace(/\s+/g, '') + '-' + APP_VERSION;
  var CHANGELOG_HTML = '<h3>✨ নতুন যা এসেছে — ' + CHANGELOG_PHASE + ' (' + APP_VERSION + ')</h3>'
    + '<ul>'
    + '<li>🏞️ <b>ব্যাকগ্রাউন্ড লাইব্রেরি ৯০০টি</b> — ১৫০টি আঁকা জায়গা (৭০টি নতুন: মেঠোপথ, টিনের ঘর, ফ্লাইওভার, পুরান ঢাকা, ঘরের রুম, স্কুল-কলেজ, হাসপাতাল, হাট-বাজার, মসজিদ-ঈদগাহ, বাস-লঞ্চ-ফেরি-বিমানবন্দর, হাওর-ঝরনা-পাহাড়, উৎসব, ব্যাংক-আদালত-গার্মেন্টস, লালবাগ কেল্লা, সেন্টমার্টিন…) × ৬ সময় (ভোর/সকাল/দুপুর/বিকাল/সন্ধ্যা/রাত — প্রতিটা চোখে আলাদা)। Cartoon Studio 2, Magic Studio আর Easy Motion-এ সার্চ ও বিভাগ/সময়/আবহাওয়া ফিল্টারসহ পিকার।</li>'
    + '<li>🌦️ আবহাওয়া: রোদ/মেঘলা/বৃষ্টি/কুয়াশা/শীত/বসন্ত — ৯০০ গণনার বাইরে বাড়তি।</li>'
    + '</ul><p class="muted">সৎ হিসাব: এগুলো আঁকা অ্যানিমেটেড সেট, ছবির ব্যাকগ্রাউন্ড নয়। সব ফ্রি/BYOK, পুরনো প্রজেক্ট আগের মতোই খুলবে।</p>'
    + '<h3>আগের — Phase 44 (v1.4.0)</h3>'
    + '<ul>'
    + '<li>🧰 নতুন <b>Munajat ক্রিয়েটর টুলকিট</b> — হোম, Cartoon Studio 2, Magic Studio আর Easy Motion-এ: এক ক্লিকে সেটআপ প্রিসেট, গল্প লাইব্রেরি (৩২ গল্প, ১৬ স্ক্রিপ্ট, ২৬ প্রম্পট), নিজের লেখা হুবহু দৃশ্য ভাগ, লাইন-ভয়েস, থাম্বনেইল + SRT + SEO পাবলিশ কিট, API-key ভল্ট (মাস্ক করা), কোন AI কোথায় ম্যাট্রিক্স আর সাহায্য — বাংলা/English দুটোতেই।</li>'
    + '<li>👥 রেডি চরিত্র এখন <b>৪৫৮টি</b>, দৃশ্যের সেট <b>৮০টি</b> (হাসপাতাল, স্কুল, বিয়ের হল, মেহেদি স্টেজ, খেলার মাঠ, সবজি বাজার, মসজিদের আঙিনা, মাদ্রাসা, অফিস, থানা, খামার, রেলস্টেশনসহ নতুন সেট) আর মুখের ভাব <b>৫৭টি</b>। Easy Motion প্রিভিউতেও এখন সব সেট ও মুখের ভাব বেছে নেওয়া যায়।</li>'
    + '<li>📁 হোমে সব অ্যাপের প্রজেক্ট এক জায়গায় — ফোল্ডার, খোঁজ, নাম বদল আর মোছা।</li>'
    + '</ul><p class="muted">সব ফ্রি/BYOK, ব্রাউজারেই চলে। পুরনো প্রজেক্ট ও চরিত্র আগের মতোই খুলবে।</p>'
    + '<h3>আগের — Phase 43 (v1.3.2)</h3>'
    + '<ul>'
    + '<li>🎨 নতুন ভিজ্যুয়াল স্টাইল: <b>পরিষ্কার কার্টুন</b> — মোটা মসৃণ আউটলাইন, বড় চোখ, গোলগাল মুখ আর উজ্জ্বল ফ্ল্যাট রঙের পরিষ্কার কার্টুন লুক। Cartoon Studio 2, Magic Studio আর Easy Motion-এ স্টাইল তালিকার একদম উপরে পাবেন; বেবি থেকে বয়স্ক, হিজাব/বোরকা/পাঞ্জাবি/শাড়ি/লুঙ্গি/আধুনিক পোশাক — সব চরিত্রেই কাজ করে।</li>'
    + '<li>📰 নতুন সেট: <b>নিউজ স্টুডিও</b> (লাইভ ব্যাজ, স্ক্রলিং টিকার, উপস্থাপকের ডেস্ক), <b>মেলার ভিড়</b> (ঘূর্ণায়মান নাগরদোলা, দোকানপাট, ভিড়), <b>শীতের গ্রাম</b> আর <b>নামাজের ঘর</b>।</li>'
    + '<li>🗣️ এখন শুধু যিনি কথা বলছেন তাঁরই মুখ নড়বে — বাকিরা চুপ করে তাঁর দিকে তাকিয়ে শুনবে, ঠিক আসল কথোপকথনের মতো।</li>'
    + '<li>👨‍👩‍👧‍👦 এক দৃশ্যে এখন ৬টি পর্যন্ত চরিত্র (পরিবার + মুরগি একসাথে!) আর নতুন পোশাক: পাঞ্জাবি + চেক লুঙ্গি।</li>'
    + '<li>🛒 শপের প্রতিটি অ্যাপের পেজ এখন আরও বিস্তারিত — কী করে, ফিচার, ব্যবহারের গাইড, কার জন্য, ট্রায়াল/লাইসেন্স তথ্য আর সম্পর্কিত অ্যাপ।</li>'
    + '</ul><p class="muted">সব ফ্রি/BYOK, ব্রাউজারেই চলে। পুরনো প্রজেক্ট ও চরিত্র আগের মতোই খুলবে।</p>';
  function showChangelog() {
    injectCss();
    var back = document.createElement('div');
    back.className = 'p36-modal-back';
    back.innerHTML = '<div class="p36-modal" role="dialog" aria-modal="true">'
      + CHANGELOG_HTML
      + '<div class="p36-row" style="justify-content:flex-end">'
      + '<button type="button" class="btn" data-p36-close>বুঝেছি</button></div></div>';
    document.body.appendChild(back);
    var modalBox = back.querySelector('.p36-modal'); if (modalBox) modalBox.scrollTop = 0;
    function close() {
      try { localStorage.setItem('munajat-p36-changelog-seen', CHANGELOG_VERSION); } catch (e) {}
      back.remove();
    }
    back.querySelector('[data-p36-close]').addEventListener('click', close);
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
    back.querySelector('[data-p36-close]').focus();
    return back;
  }
  function maybeShowChangelog() {
    var seen = null;
    try { seen = localStorage.getItem('munajat-p36-changelog-seen'); } catch (e) {}
    if (seen !== CHANGELOG_VERSION) {
      setTimeout(showChangelog, 900);
      return true;
    }
    return false;
  }
  var HELP_TEXTS = [
    [/চরিত্র/, 'চরিত্র বাছুন', 'ফোল্ডার থেকে চরিত্র বেছে প্রিভিউতে কথা/হাঁটা/দোয়া দেখে কাস্টে যোগ করুন। বয়সের ধাপ বদলালে একই মুখ ছোট/বড় হয়।'],
    [/গল্প|Script|স্ক্রিপ্ট|টপিক/, 'গল্প ও স্ক্রিপ্ট', 'AI প্রম্পট কপি করে যেকোনো AI-তে দিন, উত্তর এনে পেস্ট করুন — অথবা নিজে লিখুন। "রাফি বলল, ..." আর "রাফি: ..." দুটোই চলবে।'],
    [/Voice|ভয়েস|মিউজিক/, 'ভয়েস ও গান', 'ফ্রি ভয়েস বানান, ভাগে ভাগে হলে জুড়ুন, সাবটাইটেলের লাইন মেলান। আবহশব্দ দৃশ্য অনুযায়ী নিজে বসে।'],
    [/Edit|দৃশ্য/, 'দৃশ্য সাজান', 'প্রতিটি দৃশ্যে জায়গা, ক্যামেরা, কে কোথায় বসা/দাঁড়ানো বদলান। "এই দৃশ্য ঠিক নেই? বদলান" বাক্সে বাংলায় লিখলেই ঠিক হবে।'],
    [/Render|এক্সপোর্ট/, 'ভিডিও বানান', 'আগে প্রিভিউ দেখে তারপর রেন্ডার করুন। সাবটাইটেল SRT/VTT ডাউনলোডও এখানে।'],
    [/থাম্বনেইল|SEO|কিট/, 'থাম্বনেইল ও SEO', 'থাম্বনেইল ছবি আর Title/Description/Tags বানান।'],
    [/মোশন|প্রোমো/, 'মোশন ও প্রোমো', 'টেক্সট মোশন ভিডিও আর প্রোডাক্ট প্রোমো বানান।'],
    [/হোম|প্রজেক্ট|টেমপ্লেট/, 'হোম', 'নতুন ভিডিও শুরু করুন বা আগের প্রজেক্ট খুলুন।']
  ];
  function injectHelpButtons(root) {
    injectCss();
    root = root || document;
    root.querySelectorAll('.card > h2, .card h2').forEach(function (h) {
      if (h.querySelector('.p36-helpbtn')) return;
      var text = h.textContent || '';
      var hit = HELP_TEXTS.filter(function (x) { return x[0].test(text); })[0];
      if (!hit) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'p36-helpbtn';
      btn.textContent = '?';
      btn.setAttribute('aria-label', hit[1] + ' — সাহায্য');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        document.querySelectorAll('.p36-pop').forEach(function (p) { p.remove(); });
        var pop = document.createElement('div');
        pop.className = 'p36-pop';
        pop.innerHTML = '<b>' + esc(hit[1]) + '</b>' + esc(hit[2]);
        document.body.appendChild(pop);
        var r = btn.getBoundingClientRect();
        pop.style.left = Math.max(8, Math.min(window.innerWidth - 350, r.left)) + 'px';
        pop.style.top = (r.bottom + 8) + 'px';
        setTimeout(function () {
          document.addEventListener('click', function once() {
            pop.remove();
            document.removeEventListener('click', once);
          });
        }, 10);
      });
      h.appendChild(btn);
    });
  }
  /* Highlight the next step button (pulse; respects reduced motion). */
  function highlightNext(order, current, doneMap) {
    var next = null;
    var idx = order.indexOf(current);
    for (var i = idx + 1; i < order.length; i++) {
      if (!doneMap || !doneMap[order[i]]) { next = order[i]; break; }
    }
    if (!next && idx >= 0 && idx < order.length - 1) next = order[idx + 1];
    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.classList.toggle('p36-glow', b.getAttribute('data-step') === next);
    });
    return next;
  }
  function mountFlowBar(el, adapter) {
    injectCss();
    if (!el) return null;
    el.innerHTML = '<div class="p36-row" style="margin:8px 0">'
      + '<button type="button" class="btn ghost sm" data-p36="changelog">✨ নতুন যা এসেছে</button>'
      + '<span class="muted" data-p36="nextHint"></span></div>';
    el.querySelector('[data-p36="changelog"]').addEventListener('click', showChangelog);
    injectHelpButtons(document);
    maybeShowChangelog();
    return {
      refresh: function () { injectHelpButtons(document); },
      setNextHint: function (text) {
        el.querySelector('[data-p36="nextHint"]').textContent = text || '';
      }
    };
  }
  /* Soft render guard: first render click without previewing asks first;
     it never blocks forever — second click (or the button) proceeds. */
  function renderGuard(adapter) {
    var project = adapter.getProject();
    var p = normalizeProject(project);
    if (p.previewed) return false;
    var boxId = 'p36RenderGuard';
    var existing = $(boxId);
    if (existing) { existing.remove(); p.previewed = true; adapter.save(); return false; }
    var box = document.createElement('div');
    box.id = boxId;
    box.className = 'p36-box';
    box.innerHTML = '<h3>👁 আগে প্রিভিউ দেখে নিন?</h3>'
      + '<p style="margin:0">রেন্ডারের আগে Edit/দৃশ্য ধাপে প্রিভিউ চালিয়ে দেখলে ভুল ধরা পড়ে, সময় বাঁচে।</p>'
      + '<div class="p36-row"><button type="button" class="btn sm" data-guard="preview">▶ প্রিভিউতে যাই</button>'
      + '<button type="button" class="btn ghost sm" data-guard="render">তবু রেন্ডার করুন</button></div>';
    var anchor = adapter.renderAnchorEl ? adapter.renderAnchorEl() : null;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
    else document.body.appendChild(box);
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    box.querySelector('[data-guard="preview"]').addEventListener('click', function () {
      p.previewed = true;
      adapter.save();
      box.remove();
      if (adapter.gotoPreview) adapter.gotoPreview();
    });
    box.querySelector('[data-guard="render"]').addEventListener('click', function () {
      p.previewed = true;
      adapter.save();
      box.remove();
      if (adapter.doRender) adapter.doRender();
    });
    return true;
  }
  function markPreviewed(adapter) {
    var project = adapter.getProject();
    if (!project) return;
    normalizeProject(project).previewed = true;
    adapter.save();
  }

  /* ================= home guide (K) ===================================== */
  /* Honest library counts from the real data (cs2-data loads on Home);
     fallback text matches the Phase 41 library if data is absent. */
  function homeCharCountText() {
    var d = (typeof window !== 'undefined' && window.CS2Data) || null;
    if (d && d.CHARACTERS && d.CATEGORIES) {
      return bnNum(d.CATEGORIES.length) + 'টি ফোল্ডারে '
        + bnNum(d.CHARACTERS.length)
        + 'টি চরিত্র — শিশু ও বেবি, আধুনিক শহর, গ্রামবাংলা, বয়স্ক, বিয়ে, হাসপাতাল, ভূত, পশুপাখি।';
    }
    return '২৪টি ফোল্ডারে ৩৩০টি চরিত্র — শিশু ও বেবি, আধুনিক শহর, গ্রামবাংলা, বয়স্ক, বিয়ে, হাসপাতাল, ভূত, পশুপাখি।';
  }
  function mountHomeGuide(el) {
    injectCss();
    if (!el) return null;
    el.innerHTML = '<div class="p36-guide-grid">'
      + '<div class="p36-guide"><b>🎬 ১. গল্প বানান</b>'
      + 'কার্টুন স্টুডিও ২ বা ম্যাজিক স্টুডিওতে টপিক লিখুন। AI প্রম্পট কপি করে ফ্রি AI-তে দিলে দৃশ্য-প্রথম পরিকল্পনাসহ স্ক্রিপ্ট আসবে। '
      + '<a href="cartoon-studio-2/cartoon-studio-2.html?action=own-story">নিজের গল্প শুরু করুন</a></div>'
      + '<div class="p36-guide"><b>🧑 ২. চরিত্র বাছুন</b>'
      + homeCharCountText() + ' চরিত্র বিল্ডারে বয়স (বেবি→বয়স্ক), মুখ-চুল-পোশাক নিজের মতো সাজান, ১৯টি ভিজ্যুয়াল স্টাইল থেকে বাছুন। '
      + '<a href="cartoon-studio-2/cartoon-studio-2.html?action=characters">চরিত্র দেখুন</a></div>'
      + '<div class="p36-guide"><b>🎙 ৩. ভয়েস দিন</b>'
      + 'নিজের গলায় রেকর্ড করুন, ফ্রি AI ভয়েস বানান, বা Google AI Studio থেকে এনে ভাগ জুড়ুন। সাবটাইটেল নিজে মিলে যায়। '
      + '<a href="magic-studio/magic-studio.html">ম্যাজিক স্টুডিও</a></div>'
      + '<div class="p36-guide"><b>🎛 ৪. সাজিয়ে রেন্ডার</b>'
      + 'দৃশ্য ঠিক নেই? বাংলায় লিখলেই বদলাবে। আবহশব্দ দৃশ্য অনুযায়ী বসে, প্রিভিউ দেখে MP4 বানান। '
      + '<button type="button" class="btn ghost sm" data-p36-home-changelog>✨ নতুন যা এসেছে</button></div>'
      + '</div>'
      + '<details style="margin-top:14px"><summary>📖 ছোট্ট টিউটোরিয়াল — প্রথম ভিডিও ৫ মিনিটে</summary>'
      + '<ol style="line-height:1.9;margin:10px 0;padding-left:22px">'
      + '<li>“রেডি গল্প” থেকে একটি গল্প খুলুন — দৃশ্য তৈরি পাবেন।</li>'
      + '<li>Voice ধাপে নিজের গলায় লাইন ধরে রেকর্ড করুন অথবা AI ভয়েস বানান।</li>'
      + '<li>Edit ধাপে ▶ চালিয়ে প্রিভিউ দেখুন; দৃশ্য ঠিক না লাগলে “এই দৃশ্য ঠিক নেই? বদলান” বাক্সে লিখুন (যেমন: রাত করো)।</li>'
      + '<li>Render ধাপে ভিডিও বানিয়ে ডাউনলোড করুন, থাম্বনেইল ও SEO বানিয়ে আপলোড করুন।</li>'
      + '<li>নিজের গল্পে: “রাফি বলল, মা, আমি এসেছি” — এভাবে লিখলেই অ্যাপ বক্তা বুঝে নেয়; ফোনে কথা, স্মৃতি, টাকা দেওয়া-নেওয়াও নিজে সাজায়।</li>'
      + '</ol></details>';
    var btn = el.querySelector('[data-p36-home-changelog]');
    if (btn) btn.addEventListener('click', showChangelog);
    maybeShowChangelog();
    return { refresh: function () {} };
  }

  /* ================= exports ============================================ */
  global.MunajatP36 = {
    bnNum: bnNum, esc: esc, clone: clone,
    normalizeSpelling: normalizeSpelling, bnToNum: bnToNum, wordNum: wordNum,
    setFromText: setFromText, todFromText: todFromText,
    cameraFromText: cameraFromText, lightingFromText: lightingFromText,
    CAM_LABELS: CAM_LABELS, ACTION_LABELS: ACTION_LABELS,
    POSITION_LABELS: POSITION_LABELS, LIGHTING_LABELS: LIGHTING_LABELS,
    WALL_LABELS: WALL_LABELS, MODE_LABELS: MODE_LABELS,
    actionOptions: actionOptions,
    AMBIENCES: AMBIENCES, MUSIC_MOODS: MUSIC_MOODS,
    ambienceById: ambienceById, musicMoodById: musicMoodById,
    ambienceForScene: ambienceForScene, autoPlaceAmbience: autoPlaceAmbience,
    renderAmbienceBuffer: renderAmbienceBuffer,
    renderMusicMoodBuffer: renderMusicMoodBuffer,
    parseStory: parseStory, parsePlanFields: parsePlanFields,
    planToScript: planToScript, cleanAiAnswer: cleanAiAnswer,
    buildAiPrompt: buildAiPrompt, buildContinuePrompt: buildContinuePrompt,
    sceneBlocks: sceneBlocks, mergeContinuation: mergeContinuation,
    splitTrackerState: splitTrackerState, voiceScriptText: voiceScriptText,
    defaultP36: defaultP36, normalizeProject: normalizeProject,
    setSubtitleSize: setSubtitleSize,
    alignmentLines: alignmentLines, ensureAlignment: ensureAlignment,
    parseSrt: parseSrt, applySrtToProject: applySrtToProject,
    alignmentLineAt: alignmentLineAt,
    voiceTableRows: voiceTableRows, voiceMatchingFileText: voiceMatchingFileText,
    applyVoiceTableAnswer: applyVoiceTableAnswer,
    sceneFixLocal: sceneFixLocal, sceneFixPrompt: sceneFixPrompt,
    applySceneFixAnswer: applySceneFixAnswer,
    audioItems: audioItems, effectiveAmbience: effectiveAmbience,
    effectiveMusicId: effectiveMusicId,
    listTemplates: listTemplates, saveTemplate: saveTemplate,
    deleteTemplate: deleteTemplate,
    mergeAudioBlobs: mergeAudioBlobs, normalizeBlob: normalizeBlob,
    decodeBlob: decodeBlob, encodeWav: encodeWav,
    startPreviewAudio: startPreviewAudio, stopPreviewAudio: stopPreviewAudio,
    attachDrop: attachDrop,
    mountStoryTools: mountStoryTools, mountVoiceTools: mountVoiceTools,
    mountEditTools: mountEditTools, mountCharacterFolders: mountCharacterFolders,
    sceneCardExtras: sceneCardExtras,
    handleSceneCardChange: handleSceneCardChange,
    handleSceneCardClick: handleSceneCardClick,
    mountFlowBar: mountFlowBar, injectHelpButtons: injectHelpButtons,
    highlightNext: highlightNext, showChangelog: showChangelog,
    maybeShowChangelog: maybeShowChangelog,
    renderGuard: renderGuard, markPreviewed: markPreviewed,
    mountHomeGuide: mountHomeGuide,
    CHANGELOG_VERSION: CHANGELOG_VERSION
  };
})(window);
