/* ============================================================================
 * Motion Creator 2 — Phase 2 gaps (gaps2)
 * Implements gap-spec rows G1, G2, G7, G8, G10, G11, G13, G17, G19, G21,
 * G22, G23, G27 as ONE additive layer on top of motion_creator_2.js.
 * All code below is original, written for this project. No branding, artwork,
 * code or proprietary format from any third-party app is used here.
 * Free tier / BYOK only. No secret is stored in this file: the Gemini key is
 * only ever read at runtime from MC2.geminiApiKey / browser localStorage.
 * Load order: motion_creator_2.js -> gaps1 -> gaps2 (this file) -> gaps3.
 * Every wrapped method calls its original; wrappers chain in load order.
 * ========================================================================== */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ------------------------------------------------------------------ */
  /* State + small helpers                                               */
  /* ------------------------------------------------------------------ */

  MC2.gaps2 = MC2.gaps2 || {};
  var G2 = MC2.gaps2;

  G2.TEXT_ANIMS = ['fade', 'slide-up', 'slide-left', 'slide-down', 'zoom', 'bounce',
    'blur-in', 'typewriter', 'mask-reveal', 'glitch', 'flip', 'rotate', 'pop',
    'stagger-words', 'scale', 'skew', 'flicker', 'wave', 'rise'];
  G2.TEXT_ANIM_LABELS = {
    'fade': 'ফেড (Fade)', 'slide-up': 'উপরে ওঠা (Slide Up)', 'slide-left': 'বাম থেকে (Slide Left)',
    'slide-down': 'নিচে নামা (Slide Down)', 'zoom': 'জুম (Zoom)', 'bounce': 'বাউন্স (Bounce)',
    'blur-in': 'ঝাপসা থেকে (Blur In)', 'typewriter': 'টাইপরাইটার (Typewriter)',
    'mask-reveal': 'মাস্ক রিভিল (Mask Reveal)', 'glitch': 'গ্লিচ (Glitch)', 'flip': 'ফ্লিপ (Flip)',
    'rotate': 'ঘোরা (Rotate)', 'pop': 'পপ (Pop)', 'stagger-words': 'শব্দে শব্দে (Stagger Words)',
    'scale': 'স্কেল (Scale)', 'skew': 'বাঁকা (Skew)', 'flicker': 'ঝলকানি (Flicker)',
    'wave': 'ঢেউ (Wave)', 'rise': 'উত্থান (Rise)'
  };

  G2.NEW_LAYOUTS = ['countdown', 'stacked', 'glowtext', 'kinetic', 'bigstack',
    'neonwords', 'outline', 'shadow3d', 'barrace', 'donut', 'timeline',
    'map_world', 'map_bd', 'dialogue'];
  G2.BIGTEXT_LAYOUTS = [
    { id: 'countdown', name: 'কাউন্টডাউন', icon: '⏱' },
    { id: 'stacked', name: 'স্তরে স্তরে', icon: '☰' },
    { id: 'glowtext', name: 'গ্লো লেখা', icon: '✨' },
    { id: 'kinetic', name: 'কাইনেটিক', icon: '💥' },
    { id: 'bigstack', name: 'বড় স্তূপ', icon: '🗂' },
    { id: 'neonwords', name: 'নিয়ন শব্দ', icon: '💡' },
    { id: 'outline', name: 'আউটলাইন', icon: '🔲' },
    { id: 'shadow3d', name: 'থ্রিডি ছায়া', icon: '🕶' }
  ];
  G2.CHART_LAYOUTS = [
    { id: 'barrace', name: 'বার রেস', icon: '📊' },
    { id: 'donut', name: 'ডোনাট চার্ট', icon: '🍩' },
    { id: 'timeline', name: 'টাইমলাইন', icon: '📅' }
  ];
  G2.MAP_LAYOUTS = [
    { id: 'map_world', name: 'বিশ্ব মানচিত্র', icon: '🌍' },
    { id: 'map_bd', name: 'বাংলাদেশ মানচিত্র', icon: '🇧🇩' }
  ];
  G2.DIALOGUE_LAYOUT = [{ id: 'dialogue', name: 'সংলাপ', icon: '💬' }];

  function ensureProjectDefaults() {
    if (!MC2.project) return;
    if (!Array.isArray(MC2.project.cast)) MC2.project.cast = [];
    if (!Array.isArray(MC2.project.chapters)) MC2.project.chapters = [];
    if (!Array.isArray(MC2.project.customLooks)) MC2.project.customLooks = [];
    if (!Array.isArray(MC2.project.clayCustom)) MC2.project.clayCustom = [];
    if (typeof MC2.project.showSubtitles === 'undefined') MC2.project.showSubtitles = true;
  }
  ensureProjectDefaults();

  function curScene() {
    if (!MC2.project || !Array.isArray(MC2.project.scenes)) return null;
    return MC2.project.scenes[MC2.activeSceneIndex] || MC2.project.scenes[0] || null;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOut(k) { return 1 - Math.pow(1 - k, 3); }
  function easeOutBack(k) { var c = 1.70158; var u = k - 1; return 1 + (c + 1) * u * u * u + c * u * u; }
  function hexRgb(hex) {
    if (!hex) return [0, 0, 0];
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    if (isNaN(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbDist(a, b) {
    var x = hexRgb(a), y = hexRgb(b);
    return Math.sqrt(Math.pow(x[0] - y[0], 2) + Math.pow(x[1] - y[1], 2) + Math.pow(x[2] - y[2], 2));
  }
  function relLum(hex) {
    var c = hexRgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrastRatio(fg, bg) {
    var l1 = relLum(fg), l2 = relLum(bg);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }
  function wrapText(ctx, text, maxW) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], line = '';
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }
  function toast(title, msg) {
    if (typeof window.showToast === 'function') { try { window.showToast(title, msg); return; } catch (e) {} }
    if (msg) alert(title + '\n' + msg); else alert(title);
  }
  function sceneStartOffset(idx) {
    var acc = 0;
    for (var i = 0; i < idx && MC2.project.scenes[i]; i++) acc += (MC2.project.scenes[i].duration || 3.4);
    return acc;
  }
  function currentSceneProgress() {
    var s = curScene();
    if (!s) return 0;
    var dur = s.duration || 3.4;
    var start = sceneStartOffset(MC2.activeSceneIndex || 0);
    var local;
    if (MC2.isPlaying && typeof MC2.playbackTime === 'number') {
      local = clamp((MC2.playbackTime - start) / dur, 0, 1);
    } else {
      local = ((performance.now() / 1000) % dur) / dur;
    }
    return local;
  }

  /* ------------------------------------------------------------------ */
  /* G2 styles (own classes, mc2g2- prefix)                              */
  /* ------------------------------------------------------------------ */

  function injectCss() {
    if (document.getElementById('mc2g2-style')) return;
    var st = document.createElement('style');
    st.id = 'mc2g2-style';
    st.textContent = [
      '.mc2g2-section{margin-top:16px;border-top:1px solid #1e293b;padding-top:12px}',
      '.mc2g2-title{font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:6px}',
      '.mc2g2-note{font-size:11px;color:#94a3b8;line-height:1.5;margin-top:6px}',
      '.mc2g2-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}',
      '.mc2g2-stock-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}',
      '.mc2g2-stock-item{cursor:pointer;border-radius:8px;overflow:hidden;border:1px solid #1e293b;background:#0f172a}',
      '.mc2g2-stock-item img{width:100%;height:64px;object-fit:cover;display:block}',
      '.mc2g2-stock-item div{font-size:9.5px;color:#cbd5e1;padding:4px;line-height:1.3}',
      '.mc2g2-stock-item:hover{border-color:#eab308}',
      '.mc2g2-row{display:flex;gap:6px;align-items:center}',
      '.mc2g2-row .mm-input{flex:1}',
      '.mc2g2-chip{display:inline-block;background:#1e293b;color:#e2e8f0;border-radius:10px;padding:2px 8px;font-size:11px;margin:2px}',
      '.mc2g2-cast-item{display:flex;gap:8px;align-items:center;background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:6px;margin-bottom:6px}',
      '.mc2g2-look-item{display:flex;gap:8px;align-items:center;background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:6px;margin-bottom:6px}',
      '.mc2g2-dot{width:22px;height:22px;border-radius:50%;flex:none}',
      '.mc2g2-chapter-panel{position:fixed;right:18px;top:64px;width:340px;max-height:70vh;overflow-y:auto;background:#0f1523;border:1px solid #eab308;border-radius:12px;padding:14px;z-index:9999;color:#f8fafc;box-shadow:0 12px 40px rgba(0,0,0,.6)}',
      '.mc2g2-chapter-item{display:flex;gap:6px;align-items:center;background:#111827;border:1px solid #1e293b;border-radius:8px;padding:6px;margin-bottom:6px;font-size:12px}',
      '.mc2g2-mini-btn{background:#1e293b;border:1px solid #334155;color:#e2e8f0;border-radius:6px;padding:3px 8px;font-size:11px;cursor:pointer}',
      '.mc2g2-mini-btn:hover{border-color:#eab308}',
      '.mm-thumb-preview{position:relative;overflow:hidden}',
      '.mc2g2-prev-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:6px}',
      '.mc2g2-live-badge{position:absolute;right:4px;bottom:4px;background:rgba(0,0,0,.65);color:#facc15;font-size:9px;font-weight:700;padding:1px 6px;border-radius:8px;z-index:3}'
    ].join('\n');
    document.head.appendChild(st);
  }
  injectCss();

  /* ------------------------------------------------------------------ */
  /* G21 (a) SRT parsing — shared helper                                 */
  /* ------------------------------------------------------------------ */

  function srtTimeToSec(s) {
    var m = String(s || '').trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) return 0;
    return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
  }
  function parseSRT(text) {
    var words = [], lines = [];
    var blocks = String(text || '').replace(/\r\n/g, '\n').split(/\n\s*\n/);
    var base = null;
    blocks.forEach(function (block) {
      var ls = block.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      if (ls.length < 2) return;
      var ti = -1;
      for (var i = 0; i < ls.length; i++) { if (ls[i].indexOf('-->') !== -1) { ti = i; break; } }
      if (ti === -1) return;
      var parts = ls[ti].split('-->');
      var start = srtTimeToSec(parts[0]), end = srtTimeToSec(parts[1] || parts[0]);
      if (base === null) base = start;
      var cueText = ls.slice(ti + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (!cueText) return;
      lines.push(cueText);
      var ws = cueText.split(/\s+/).filter(Boolean);
      var dur = Math.max(0.2, end - start);
      ws.forEach(function (w, j) {
        words.push({ w: w, t: +(start - base + (dur * (j + 0.5)) / ws.length).toFixed(2) });
      });
    });
    return { words: words, text: lines.join(' ') };
  }

  /* ------------------------------------------------------------------ */
  /* G21 (b) Gemini audio transcription (BYOK)                           */
  /* ------------------------------------------------------------------ */

  var GEMINI_KEY_STORE = 'mm_gemini_api_key';
  function getGeminiKey() {
    try { return MC2.geminiApiKey || localStorage.getItem(GEMINI_KEY_STORE) || ''; }
    catch (e) { return MC2.geminiApiKey || ''; }
  }
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }
  function audioDurationSec(blob) {
    return new Promise(function (resolve) {
      try {
        var url = URL.createObjectURL(blob);
        var a = new Audio();
        a.preload = 'metadata';
        a.onloadedmetadata = function () { var d = a.duration; URL.revokeObjectURL(url); resolve(isFinite(d) && d > 0 ? d : 10); };
        a.onerror = function () { URL.revokeObjectURL(url); resolve(10); };
        a.src = url;
        setTimeout(function () { resolve(10); }, 5000);
      } catch (e) { resolve(10); }
    });
  }
  function transcribeGeminiAudio(audioBlob) {
    return Promise.resolve().then(function () {
      var key = getGeminiKey();
      if (!key) throw new Error('Gemini API Key পাওয়া যায়নি — সেটিংসে আপনার ফ্রি Google Gemini API Key যোগ করুন।');
      return Promise.all([blobToBase64(audioBlob), audioDurationSec(audioBlob)]).then(function (res) {
        var b64 = res[0], dur = res[1];
        var mime = audioBlob.type || 'audio/webm';
        var body = {
          contents: [{ parts: [
            { inlineData: { mimeType: mime, data: b64 } },
            { text: 'Transcribe this audio exactly, word by word, in its original language (Bangla or English). Reply with ONLY a JSON object like {"text": "full transcript here"}. No extra words.' }
          ] }]
        };
        return fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + encodeURIComponent(key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        }).then(function (r) {
          if (!r.ok) throw new Error('Gemini অনুরোধ ব্যর্থ হয়েছে (HTTP ' + r.status + ')। Key / কোটা দেখে নিন।');
          return r.json();
        }).then(function (json) {
          var txt = '';
          try { txt = json.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join(' '); } catch (e) {}
          txt = txt.replace(/```json|```/g, '').trim();
          var parsed = null;
          try { parsed = JSON.parse(txt); } catch (e) {}
          var transcript = (parsed && parsed.text) ? String(parsed.text) : txt.replace(/^\{.*?"text"\s*:\s*"/, '').replace(/"\s*\}\s*$/, '');
          transcript = transcript.trim();
          if (!transcript) throw new Error('Gemini থেকে কোনো লেখা পাওয়া যায়নি।');
          var ws = transcript.split(/\s+/).filter(Boolean);
          var words = ws.map(function (w, i) { return { w: w, t: +((dur * (i + 0.5)) / ws.length).toFixed(2) }; });
          return { words: words, text: transcript };
        });
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* G13 Clay 3D object library (original emoji + gradient drawings)     */
  /* ------------------------------------------------------------------ */

  G2.CLAY_OBJECTS = [
    { key: 'rocket', emoji: '🚀', name: 'রকেট', c1: '#f97316', c2: '#fde68a' },
    { key: 'trophy', emoji: '🏆', name: 'ট্রফি', c1: '#eab308', c2: '#fef9c3' },
    { key: 'megaphone', emoji: '📣', name: 'মেগাফোন', c1: '#ef4444', c2: '#fecaca' },
    { key: 'dna', emoji: '🧬', name: 'ডিএনএ', c1: '#22c55e', c2: '#bbf7d0' },
    { key: 'microscope', emoji: '🔬', name: 'মাইক্রোস্কোপ', c1: '#38bdf8', c2: '#bae6fd' },
    { key: 'heart', emoji: '❤️', name: 'হৃদয়', c1: '#e11d48', c2: '#fecdd3' },
    { key: 'star', emoji: '⭐', name: 'তারা', c1: '#facc15', c2: '#fef9c3' },
    { key: 'camera', emoji: '📷', name: 'ক্যামেরা', c1: '#64748b', c2: '#e2e8f0' },
    { key: 'gift', emoji: '🎁', name: 'উপহার', c1: '#ec4899', c2: '#fbcfe8' },
    { key: 'book', emoji: '📖', name: 'বই', c1: '#8b5cf6', c2: '#ddd6fe' },
    { key: 'bulb', emoji: '💡', name: 'বাল্ব / আইডিয়া', c1: '#f59e0b', c2: '#fef3c7' },
    { key: 'cart', emoji: '🛒', name: 'শপিং কার্ট', c1: '#06b6d4', c2: '#cffafe' },
    { key: 'phone', emoji: '📱', name: 'ফোন', c1: '#334155', c2: '#cbd5e1' },
    { key: 'laptop', emoji: '💻', name: 'ল্যাপটপ', c1: '#475569', c2: '#e2e8f0' },
    { key: 'money', emoji: '💰', name: 'টাকা', c1: '#16a34a', c2: '#bbf7d0' },
    { key: 'car', emoji: '🚗', name: 'গাড়ি', c1: '#dc2626', c2: '#fecaca' },
    { key: 'house', emoji: '🏠', name: 'বাড়ি', c1: '#d97706', c2: '#fde68a' },
    { key: 'music', emoji: '🎵', name: 'গান', c1: '#a855f7', c2: '#e9d5ff' },
    { key: 'food', emoji: '🍔', name: 'খাবার', c1: '#ea580c', c2: '#fed7aa' },
    { key: 'coffee', emoji: '☕', name: 'কফি', c1: '#92400e', c2: '#d6a97c' },
    { key: 'flower', emoji: '🌸', name: 'ফুল', c1: '#f472b6', c2: '#fbcfe8' },
    { key: 'crown', emoji: '👑', name: 'মুকুট', c1: '#eab308', c2: '#fef9c3' },
    { key: 'gem', emoji: '💎', name: 'হীরা', c1: '#0ea5e9', c2: '#bae6fd' },
    { key: 'fire', emoji: '🔥', name: 'আগুন', c1: '#f97316', c2: '#fde68a' },
    { key: 'lightning', emoji: '⚡', name: 'বিদ্যুৎ', c1: '#facc15', c2: '#fef9c3' },
    { key: 'globe', emoji: '🌍', name: 'পৃথিবী', c1: '#22c55e', c2: '#bfdbfe' },
    { key: 'clock', emoji: '⏰', name: 'ঘড়ি', c1: '#ef4444', c2: '#fecaca' },
    { key: 'key', emoji: '🔑', name: 'চাবি', c1: '#eab308', c2: '#fef9c3' },
    { key: 'shield', emoji: '🛡️', name: 'ঢাল / সুরক্ষা', c1: '#3b82f6', c2: '#bfdbfe' },
    { key: 'robot', emoji: '🤖', name: 'রোবট', c1: '#94a3b8', c2: '#e2e8f0' },
    { key: 'plane', emoji: '✈️', name: 'বিমান', c1: '#38bdf8', c2: '#e0f2fe' },
    { key: 'ball', emoji: '⚽', name: 'ফুটবল', c1: '#16a34a', c2: '#dcfce7' },
    { key: 'pencil', emoji: '✏️', name: 'পেনসিল', c1: '#f59e0b', c2: '#fef3c7' },
    { key: 'paint', emoji: '🎨', name: 'আর্ট', c1: '#ec4899', c2: '#fbcfe8' }
  ];
  G2.CLAY_KEYWORDS = [
    [/রকেট|rocket|মহাকাশ|space|চাঁদ|moon/i, 'rocket'],
    [/ট্রফি|trophy|জয়|win|পুরস্কার|prize|চ্যাম্পিয়ন/i, 'trophy'],
    [/ঘোষণা|announce|প্রচার|promo|মেগাফোন|megaphone/i, 'megaphone'],
    [/ডিএনএ|dna|জিন|gene|বিজ্ঞান|science/i, 'dna'],
    [/স্বাস্থ্য|health|ডাক্তার|doctor|হাসপাতাল|hospital|ওষুধ|medicine/i, 'microscope'],
    [/ভালোবাসা|love|হৃদয়|heart|বিয়ে|wedding/i, 'heart'],
    [/ক্যামেরা|camera|ছবি|photo|ভিডিও|video/i, 'camera'],
    [/উপহার|gift|জন্মদিন|birthday/i, 'gift'],
    [/বই|book|পড়া|read|শিক্ষা|education|স্কুল|school/i, 'book'],
    [/আইডিয়া|idea|ভাবনা|চিন্তা|বুদ্ধি/i, 'bulb'],
    [/দোকান|shop|কেনা|buy|অফার|offer|ছাড়|sale/i, 'cart'],
    [/ফোন|phone|মোবাইল|mobile|কল|call/i, 'phone'],
    [/টাকা|money|ব্যাংক|bank|আয়|income|ব্যবসা|business/i, 'money'],
    [/গাড়ি|car|ভ্রমণ|travel|রাস্তা|road/i, 'car'],
    [/বাড়ি|house|ফ্ল্যাট|flat|জমি|land/i, 'house'],
    [/গান|music|সুর|song/i, 'music'],
    [/খাবার|food|রেস্টুরেন্ট|restaurant|রান্না|cook/i, 'food'],
    [/কফি|coffee|চা|tea/i, 'coffee'],
    [/ফুল|flower|বাগান|garden/i, 'flower'],
    [/রাজা|king|মুকুট|crown|সেরা|best/i, 'crown'],
    [/আগুন|fire|গরম|hot/i, 'fire'],
    [/বিদ্যুৎ|electric|বিল|bill|চার্জ|charge/i, 'lightning'],
    [/পৃথিবী|earth|বিশ্ব|world|দেশ|country/i, 'globe'],
    [/সময়|time|ঘড়ি|clock|ঘণ্টা/i, 'clock'],
    [/সুরক্ষা|safe|নিরাপত্তা|security/i, 'shield'],
    [/রোবট|robot|এআই|ai|অটো/i, 'robot'],
    [/বিমান|plane|ফ্লাইট|flight|উড়া/i, 'plane'],
    [/খেলা|sport|ফুটবল|football|ক্রিকেট|cricket/i, 'ball'],
    [/লেখা|write|পেনসিল|pencil|আঁকা|draw/i, 'pencil'],
    [/আর্ট|art|রং|color|ডিজাইন|design/i, 'paint']
  ];
  function clayByKey(key) {
    var all = G2.CLAY_OBJECTS.concat((MC2.project && MC2.project.clayCustom) || []);
    for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i];
    return null;
  }
  function clayForTopic(text) {
    var t = String(text || '');
    for (var i = 0; i < G2.CLAY_KEYWORDS.length; i++) {
      if (G2.CLAY_KEYWORDS[i][0].test(t)) return G2.CLAY_KEYWORDS[i][1];
    }
    return '';
  }
  function drawClayObject(ctx, obj, cx, cy, r, t) {
    if (!obj) return;
    var bob = Math.sin(t * 2) * 4;
    var g = ctx.createRadialGradient(cx - r * 0.3, cy + bob - r * 0.3, r * 0.1, cx, cy + bob, r * 1.05);
    g.addColorStop(0, obj.c2 || '#ffffff');
    g.addColorStop(1, obj.c1 || '#94a3b8');
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy + bob, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    ctx.font = (r * 1.05) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(obj.emoji || '✦', cx, cy + bob + r * 0.05);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* G8 chart data + G7 map data parsing                                  */
  /* ------------------------------------------------------------------ */

  function parseChartData(csv) {
    var rows = [];
    String(csv || '').split('\n').forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var idx = line.lastIndexOf(',');
      if (idx === -1) return;
      var label = line.slice(0, idx).trim();
      var val = parseFloat(line.slice(idx + 1).trim().replace(/[^0-9.\-]/g, ''));
      if (label && !isNaN(val)) rows.push({ label: label, value: val });
    });
    return rows;
  }
  function parseMapData(scene) {
    var pins = [], routes = [];
    try {
      var d = scene.mapData;
      if (typeof d === 'string' && d.trim()) {
        try { var o = JSON.parse(d); pins = o.pins || []; routes = o.routes || []; }
        catch (e) {
          d.split('\n').forEach(function (line) {
            var p = line.trim().split(',');
            if (p.length >= 2) {
              var x = parseFloat(p[0]), y = parseFloat(p[1]);
              if (!isNaN(x) && !isNaN(y)) {
                if (x > 1) x /= 100; if (y > 1) y /= 100;
                pins.push({ x: x, y: y, label: (p[2] || '').trim() });
              }
            }
          });
        }
      } else if (d && typeof d === 'object') {
        pins = d.pins || []; routes = d.routes || [];
      }
    } catch (e) {}
    return { pins: pins, routes: routes };
  }
  /* Own simplified outlines — hand-drawn stylised blobs, NOT GeoJSON. */
  G2.WORLD_BLOBS = [
    [[0.05, 0.25], [0.12, 0.12], [0.25, 0.10], [0.30, 0.20], [0.22, 0.30], [0.14, 0.38], [0.06, 0.34]],
    [[0.24, 0.42], [0.32, 0.40], [0.36, 0.52], [0.30, 0.68], [0.25, 0.58]],
    [[0.48, 0.14], [0.55, 0.10], [0.58, 0.18], [0.52, 0.24], [0.47, 0.20]],
    [[0.47, 0.32], [0.56, 0.30], [0.60, 0.40], [0.55, 0.55], [0.49, 0.48], [0.45, 0.38]],
    [[0.58, 0.10], [0.75, 0.08], [0.88, 0.16], [0.85, 0.28], [0.72, 0.30], [0.62, 0.22]],
    [[0.80, 0.62], [0.90, 0.60], [0.92, 0.70], [0.82, 0.72]]
  ];
  G2.BD_OUTLINE = [[0.30, 0.12], [0.42, 0.08], [0.55, 0.14], [0.62, 0.26], [0.70, 0.30], [0.66, 0.45], [0.72, 0.58], [0.60, 0.70], [0.48, 0.78], [0.38, 0.88], [0.30, 0.80], [0.22, 0.62], [0.18, 0.45], [0.24, 0.28]];

  function drawPolyBlob(ctx, pts, cx, cy, scaleX, scaleY, fill, stroke) {
    ctx.beginPath();
    pts.forEach(function (p, i) {
      var x = cx + (p[0] - 0.5) * scaleX, y = cy + (p[1] - 0.5) * scaleY;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function drawMapPin(ctx, x, y, label, accent, pop) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.fillStyle = accent || '#ef4444';
    ctx.beginPath(); ctx.arc(0, -6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(0, 8); ctx.lineTo(6, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('●', 0, -3);
    if (label) {
      ctx.font = '600 11px sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, 0, 22);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* New scene layouts — renderSceneLayout wrapper (G11, G8, G7, G27)   */
  /* Early return ONLY for our own layout types; everything else calls   */
  /* the original. Coordinates here are centre-relative: the style       */
  /* drawers translate to (w/2, h/2) before calling renderSceneLayout.   */
  /* ------------------------------------------------------------------ */

  var origRenderSceneLayout = MC2.renderSceneLayout;
  MC2.renderSceneLayout = function (ctx, w, h, scene, t, progress) {
    var layout = scene.layoutType || 'title';
    if (G2.NEW_LAYOUTS.indexOf(layout) === -1) {
      return origRenderSceneLayout.apply(this, arguments);
    }
    var font = (this.project && this.project.fontFamily) || 'sans-serif';
    var accent = scene.accentColor || '#eab308';
    var textCol = scene.textColor || '#f8fafc';
    var headline = String(scene.headline || '').replace(/[\[\]]/g, '');
    var subhead = scene.subhead || '';
    var p = clamp(progress || 0, 0, 1);

    ctx.save();
    ctx.textAlign = 'center';

    if (layout === 'countdown') {
      var target = parseInt(scene.bigTextTarget, 10);
      if (isNaN(target)) {
        var m = headline.match(/\d+/);
        target = m ? parseInt(m[0], 10) : 10;
      }
      var val = Math.round(target * easeOut(p));
      ctx.fillStyle = textCol; ctx.font = '600 13px ' + font;
      ctx.fillText(subhead || 'শুরু হচ্ছে...', 0, -70);
      ctx.fillStyle = accent; ctx.font = '900 84px sans-serif';
      ctx.shadowColor = accent; ctx.shadowBlur = 24 * p + 4;
      ctx.fillText(String(val), 0, 10);
      ctx.shadowBlur = 0;
      ctx.fillStyle = textCol; ctx.font = '800 22px ' + font;
      ctx.fillText(headline || ('লক্ষ্য: ' + target), 0, 55);
      ctx.fillStyle = '#94a3b8'; ctx.font = '500 12px ' + font;
      ctx.fillText('০ থেকে ' + target + ' পর্যন্ত গুনছে', 0, 80);

    } else if (layout === 'stacked' || layout === 'bigstack') {
      var words = headline.split(/\s+/).filter(Boolean);
      if (!words.length) words = ['নমুনা'];
      var big = layout === 'bigstack' ? 40 : 30;
      var lh = big * 1.15;
      var startY = -((words.length - 1) * lh) / 2 + 6;
      words.forEach(function (wd, i) {
        var appear = clamp((p * words.length - i), 0, 1);
        ctx.globalAlpha = appear;
        ctx.fillStyle = i % 2 === 0 ? textCol : accent;
        ctx.font = '900 ' + big + 'px ' + font;
        ctx.fillText(wd, 0, startY + i * lh);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#94a3b8'; ctx.font = '500 12px ' + font;
      ctx.fillText(subhead, 0, startY + words.length * lh + 8);

    } else if (layout === 'glowtext') {
      ctx.save();
      ctx.shadowColor = accent; ctx.shadowBlur = 18 + Math.sin(t * 3) * 8;
      ctx.fillStyle = textCol; ctx.font = '900 40px ' + font;
      var gl = wrapText(ctx, headline || 'গ্লো লেখা', 420);
      gl.forEach(function (ln, i) { ctx.fillText(ln, 0, -20 + i * 52); });
      ctx.restore();
      ctx.fillStyle = accent; ctx.font = '600 14px ' + font;
      ctx.fillText(subhead, 0, -20 + gl.length * 52 + 14);

    } else if (layout === 'kinetic') {
      var kwords = headline.split(/\s+/).filter(Boolean);
      if (!kwords.length) kwords = ['কাইনেটিক', 'লেখা'];
      var kw = 0, totalW = 0;
      ctx.font = '900 34px ' + font;
      kwords.forEach(function (wd) { totalW += ctx.measureText(wd + ' ').width; });
      var kx = -totalW / 2;
      kwords.forEach(function (wd, i) {
        var wp = clamp(p * kwords.length - i, 0, 1);
        var sc = 0.4 + 0.6 * easeOutBack(wp);
        var ww = ctx.measureText(wd + ' ').width;
        ctx.save();
        ctx.translate(kx + ww / 2, 0); ctx.scale(sc, sc);
        ctx.globalAlpha = wp;
        ctx.fillStyle = i % 2 === 0 ? textCol : accent;
        ctx.font = '900 34px ' + font;
        ctx.fillText(wd, 0, 0);
        ctx.restore();
        kx += ww; kw++;
      });
      ctx.fillStyle = '#94a3b8'; ctx.font = '500 13px ' + font;
      ctx.fillText(subhead, 0, 48);

    } else if (layout === 'neonwords') {
      var nwords = headline.split(/\s+/).filter(Boolean);
      if (!nwords.length) nwords = ['নিয়ন'];
      var neonCols = ['#f472b6', '#38bdf8', '#facc15', '#a78bfa'];
      ctx.font = '900 30px ' + font;
      var nw = 0; nwords.forEach(function (wd) { nw += ctx.measureText(wd + ' ').width; });
      var nx = -nw / 2;
      nwords.forEach(function (wd, i) {
        var ww2 = ctx.measureText(wd + ' ').width;
        ctx.save();
        ctx.shadowColor = neonCols[i % neonCols.length]; ctx.shadowBlur = 16;
        ctx.fillStyle = neonCols[i % neonCols.length];
        ctx.fillText(wd, nx + ww2 / 2, 0);
        ctx.restore();
        nx += ww2;
      });
      ctx.fillStyle = textCol; ctx.font = '600 13px ' + font;
      ctx.fillText(subhead, 0, 44);

    } else if (layout === 'outline') {
      ctx.save();
      ctx.font = '900 42px ' + font;
      ctx.lineWidth = 2; ctx.strokeStyle = accent;
      var ol = wrapText(ctx, headline || 'আউটলাইন', 420);
      ol.forEach(function (ln, i) { ctx.strokeText(ln, 0, -10 + i * 54); });
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ol.forEach(function (ln, i) { ctx.fillText(ln, 0, -10 + i * 54); });
      ctx.restore();
      ctx.fillStyle = '#94a3b8'; ctx.font = '500 13px ' + font;
      ctx.fillText(subhead, 0, -10 + ol.length * 54 + 16);

    } else if (layout === 'shadow3d') {
      ctx.save();
      ctx.font = '900 40px ' + font;
      var sl = wrapText(ctx, headline || 'থ্রিডি ছায়া', 420);
      var layers = ['#1e293b', '#334155', '#475569', accent];
      sl.forEach(function (ln, li) {
        layers.forEach(function (col, k) {
          ctx.fillStyle = col;
          ctx.fillText(ln, (k - 1.5) * 3, -10 + li * 52 + (k - 1.5) * 3);
        });
        ctx.fillStyle = textCol;
        ctx.fillText(ln, 0, -10 + li * 52);
      });
      ctx.restore();
      ctx.fillStyle = '#94a3b8'; ctx.font = '500 13px ' + font;
      ctx.fillText(subhead, 0, -10 + sl.length * 52 + 16);

    } else if (layout === 'barrace' || layout === 'donut' || layout === 'timeline') {
      var rows = parseChartData(scene.chartData || '');
      if (!rows.length) rows = [{ label: 'নমুনা ক', value: 80 }, { label: 'নমুনা খ', value: 55 }, { label: 'নমুনা গ', value: 35 }];
      ctx.fillStyle = textCol; ctx.font = '800 20px ' + font;
      ctx.fillText(headline || 'ডেটা চার্ট', 0, -95);
      if (layout === 'barrace') {
        var sorted = rows.slice().sort(function (a, b) { return b.value - a.value; });
        var max = Math.max.apply(null, sorted.map(function (r) { return r.value; })) || 1;
        var cols = [accent, '#38bdf8', '#22c55e', '#f472b6', '#a78bfa', '#f97316'];
        sorted.slice(0, 6).forEach(function (r, i) {
          var y = -58 + i * 30;
          var bw = 300 * (r.value / max) * easeOut(p);
          ctx.fillStyle = '#94a3b8'; ctx.font = '600 11px ' + font; ctx.textAlign = 'left';
          ctx.fillText((i + 1) + '. ' + r.label, -170, y + 4);
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.fillRect(-60, y - 9, 190, 16);
          ctx.fillStyle = cols[i % cols.length];
          ctx.fillRect(-60, y - 9, Math.max(2, bw * (190 / 300)), 16);
          ctx.fillStyle = textCol; ctx.font = '700 11px sans-serif';
          ctx.fillText(String(r.value), -55 + Math.max(2, bw * (190 / 300)) + 4, y + 4);
          ctx.textAlign = 'center';
        });
      } else if (layout === 'donut') {
        var total = rows.reduce(function (a, r) { return a + r.value; }, 0) || 1;
        var cols2 = [accent, '#38bdf8', '#22c55e', '#f472b6', '#a78bfa', '#f97316'];
        var ang = -Math.PI / 2, cx0 = -70, cy0 = 0, rad = 62;
        rows.slice(0, 6).forEach(function (r, i) {
          var frac = r.value / total;
          var sweep = frac * Math.PI * 2 * easeOut(p);
          ctx.beginPath(); ctx.strokeStyle = cols2[i % cols2.length]; ctx.lineWidth = 26;
          ctx.arc(cx0, cy0, rad, ang, ang + sweep); ctx.stroke();
          ang += frac * Math.PI * 2;
        });
        ctx.fillStyle = textCol; ctx.font = '900 18px sans-serif';
        ctx.fillText(String(total), cx0, cy0 + 6);
        ctx.textAlign = 'left';
        rows.slice(0, 6).forEach(function (r, i) {
          var y = -58 + i * 22;
          ctx.fillStyle = cols2[i % cols2.length];
          ctx.fillRect(30, y - 8, 10, 10);
          ctx.fillStyle = textCol; ctx.font = '600 11px ' + font;
          ctx.fillText(r.label + ' (' + Math.round(r.value / total * 100) + '%)', 46, y + 1);
        });
        ctx.textAlign = 'center';
      } else {
        var n = rows.length;
        ctx.strokeStyle = accent; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-180, 0); ctx.lineTo(-180 + 360 * easeOut(p), 0); ctx.stroke();
        rows.forEach(function (r, i) {
          var x = n === 1 ? 0 : -160 + (320 * i) / (n - 1);
          var appear = clamp(p * n - i, 0, 1);
          if (appear <= 0) return;
          ctx.globalAlpha = appear;
          ctx.fillStyle = accent;
          ctx.beginPath(); ctx.arc(x, 0, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = textCol; ctx.font = '700 12px ' + font;
          ctx.fillText(r.label, x, i % 2 === 0 ? -24 : 34);
          ctx.fillStyle = '#94a3b8'; ctx.font = '600 11px sans-serif';
          ctx.fillText(String(r.value), x, i % 2 === 0 ? -40 : 50);
          ctx.globalAlpha = 1;
        });
      }

    } else if (layout === 'map_world' || layout === 'map_bd') {
      var md = parseMapData(scene);
      ctx.fillStyle = textCol; ctx.font = '800 18px ' + font;
      ctx.fillText(headline || (layout === 'map_bd' ? 'বাংলাদেশ' : 'বিশ্ব মানচিত্র'), 0, -105);
      var mapW = 340, mapH = 190;
      if (layout === 'map_world') {
        G2.WORLD_BLOBS.forEach(function (blob, i) {
          drawPolyBlob(ctx, blob, 0, 5, mapW, mapH, i % 2 ? '#1d4ed8' : '#2563eb', accent);
        });
      } else {
        drawPolyBlob(ctx, G2.BD_OUTLINE, 0, 5, 260, 190, '#16a34a', accent);
        ctx.fillStyle = '#94a3b8'; ctx.font = '500 10px ' + font;
        ctx.fillText('সরলীকৃত রূপরেখা (নিজের আঁকা)', 0, 112);
      }
      md.routes.forEach(function (route) {
        if (!route || route.length < 2) return;
        ctx.save();
        ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath();
        route.forEach(function (pt, i) {
          var rx = (pt[0] - 0.5) * mapW, ry = (pt[1] - 0.5) * mapH + 5;
          if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        });
        ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      });
      md.pins.forEach(function (pin, i) {
        var pop = clamp(p * (md.pins.length + 1) - i, 0, 1);
        if (pop <= 0) return;
        var px = (pin.x - 0.5) * mapW, py = (pin.y - 0.5) * mapH + 5;
        drawMapPin(ctx, px, py, pin.label || '', accent, easeOutBack(pop));
      });
      if (!md.pins.length) {
        ctx.fillStyle = '#94a3b8'; ctx.font = '500 11px ' + font;
        ctx.fillText('পিন যোগ করতে ইনস্পেক্টরে "x,y,নাম" লাইন লিখুন', 0, 96);
      }

    } else if (layout === 'dialogue') {
      var cast = (MC2.project && MC2.project.cast) || [];
      var dlg = Array.isArray(scene.dialogue) ? scene.dialogue : [];
      if (!dlg.length) {
        var sp = scene.speaker || 'কথক';
        dlg = [{ speaker: sp, line: scene.script || scene.headline || '...' }];
      }
      ctx.fillStyle = textCol; ctx.font = '800 16px ' + font;
      ctx.fillText(headline || 'সংলাপ', 0, -100);
      var shown = dlg.slice(0, 3);
      shown.forEach(function (d, i) {
        var member = null;
        cast.forEach(function (c) { if (c.name === d.speaker) member = c; });
        var avatar = member ? (member.avatar || '🙂') : '🎙️';
        var col = member ? (member.color || accent) : accent;
        var y = -62 + i * 62;
        var appear = clamp(p * 3 - i, 0, 1);
        if (appear <= 0) return;
        ctx.save();
        ctx.globalAlpha = appear;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath(); ctx.roundRect(-180, y - 22, 360, 50, 12); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(-158, y + 3, 16, 0, Math.PI * 2); ctx.fill();
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(avatar, -158, y + 9);
        ctx.textAlign = 'left';
        ctx.fillStyle = col; ctx.font = '700 11px ' + font;
        ctx.fillText(d.speaker || 'কথক', -134, y - 6);
        ctx.fillStyle = textCol; ctx.font = '500 12.5px ' + font;
        wrapText(ctx, d.line || '', 300).slice(0, 2).forEach(function (ln, li) {
          ctx.fillText(ln, -134, y + 12 + li * 15);
        });
        ctx.restore();
      });
      ctx.textAlign = 'center';
    }
    ctx.restore();
  };

  /* ------------------------------------------------------------------ */
  /* G23 Text animation presets — drawBracketHighlightText wrapper       */
  /* ------------------------------------------------------------------ */

  var origDrawBracket = MC2.drawBracketHighlightText;
  MC2.drawBracketHighlightText = function (ctx, rawText, centerX, centerY, accentCol, normalCol, fontSizeStr) {
    var scene = curScene();
    var inPreset = scene && scene.textAnimIn ? scene.textAnimIn : '';
    var outPreset = scene && scene.textAnimOut ? scene.textAnimOut : '';
    if ((!inPreset && !outPreset) || !rawText) {
      return origDrawBracket.apply(this, arguments);
    }
    var dur = (scene && scene.duration) || 3.4;
    var prog = currentSceneProgress();
    var secIn = prog * dur;
    var secOut = dur - secIn;
    var active = null, k = 1;
    if (inPreset && secIn < 0.6) { active = inPreset; k = clamp(secIn / 0.6, 0, 1); }
    else if (outPreset && secOut < 0.5) { active = outPreset; k = clamp(secOut / 0.5, 0, 1); }
    if (!active || !G2.TEXT_ANIMS.includes(active)) active = 'fade';
    if (!active) return origDrawBracket.apply(this, arguments);

    var text = rawText;
    if (active === 'typewriter' && secIn < 0.6) {
      var chars = String(rawText).replace(/[\[\]]/g, '');
      var keep = Math.max(1, Math.ceil(chars.length * k));
      var plain = chars.slice(0, keep);
      text = plain;
    }
    var fs = parseInt(fontSizeStr, 10) || 28;
    ctx.save();
    ctx.translate(centerX, centerY);
    var a = 1, dx = 0, dy = 0, sc = 1, rot = 0, skew = 0, blurPx = 0;
    var entering = secIn < 0.6 && inPreset === active;
    if (active === 'fade') a = k;
    else if (active === 'slide-up') { dy = (entering ? 1 - k : k) * 40; a = k; }
    else if (active === 'slide-left') { dx = (entering ? 1 - k : -k) * 60; a = k; }
    else if (active === 'slide-down') { dy = (entering ? -(1 - k) : -k) * 40; a = k; }
    else if (active === 'zoom' || active === 'scale') sc = entering ? 0.5 + 0.5 * k : 1 - 0.4 * (1 - k);
    else if (active === 'bounce' || active === 'pop') sc = entering ? easeOutBack(k) : 1 - 0.3 * (1 - k);
    else if (active === 'blur-in') { blurPx = (1 - k) * 8; a = k; }
    else if (active === 'mask-reveal') { a = k; }
    else if (active === 'glitch') { dx = (Math.sin(k * 40) * 4) * (1 - k); a = 0.6 + 0.4 * Math.abs(Math.sin(k * 25)); }
    else if (active === 'flip') sc = Math.max(0.05, k);
    else if (active === 'rotate') rot = (1 - k) * 0.5 * (entering ? 1 : -1);
    else if (active === 'stagger-words') { dy = (1 - k) * 20; a = 0.4 + 0.6 * k; }
    else if (active === 'skew') skew = (1 - k) * 0.3;
    else if (active === 'flicker') a = k * (0.55 + 0.45 * Math.abs(Math.sin(k * 35)));
    else if (active === 'wave') dy = Math.sin(k * Math.PI * 3) * 6 * (1 - k);
    else if (active === 'rise') { dy = (1 - k) * 50; a = k; }
    if (active === 'mask-reveal') {
      var measCtx = ctx;
      measCtx.font = '800 ' + fontSizeStr + ' ' + ((this.project && this.project.fontFamily) || 'sans-serif');
      var tw = 0;
      String(text).split('\n').forEach(function (ln) { tw = Math.max(tw, measCtx.measureText(ln.replace(/[\[\]]/g, '')).width); });
      ctx.beginPath();
      ctx.rect(-tw / 2 - 10, -fs * 1.2, (tw + 20) * k, fs * 2.6);
      ctx.clip();
    }
    ctx.globalAlpha = clamp(a, 0, 1);
    if (blurPx > 0) { try { ctx.filter = 'blur(' + blurPx.toFixed(1) + 'px)'; } catch (e) {} }
    ctx.translate(dx, dy);
    if (rot) ctx.rotate(rot);
    if (sc !== 1) ctx.scale(sc, sc);
    if (skew) ctx.transform(1, 0, skew, 1, 0, 0);
    origDrawBracket.call(this, ctx, text, 0, 0, accentCol, normalCol, fontSizeStr);
    ctx.restore();
    try { ctx.filter = 'none'; } catch (e) {}
  };

  /* ------------------------------------------------------------------ */
  /* G19 subtitles + G13 clay overlay + stock-image restore              */
  /* renderCanvas wrapper (post-draw only; original always runs first)   */
  /* ------------------------------------------------------------------ */

  function restoreStockImage(scene) {
    if (!scene || !scene.stockImage || scene.customImage || scene._g2StockLoading) return;
    scene._g2StockLoading = true;
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () { scene.customImage = img; scene._g2StockLoading = false; if (MC2.renderCanvas) MC2.renderCanvas(); };
    img.onerror = function () { scene._g2StockLoading = false; };
    img.src = scene.stockImage;
  }

  function subtitleWordsFor(scene) {
    var text = scene.subtitles || scene.script || '';
    if (Array.isArray(scene.subtitleWords) && scene.subtitleWords.length) {
      return { words: scene.subtitleWords, text: text };
    }
    var ws = String(text).split(/\s+/).filter(Boolean);
    var dur = scene.duration || 3.4;
    var words = ws.map(function (w, i) { return { w: w, t: (dur * (i + 0.5)) / ws.length }; });
    return { words: words, text: text };
  }

  function drawSubtitleBar(ctx, w, h, scene, t) {
    if (!MC2.project || MC2.project.showSubtitles === false) return;
    if (!scene.subtitles && !scene.subtitleWords) return;
    var data = subtitleWordsFor(scene);
    if (!data.words.length) return;
    var dur = scene.duration || 3.4;
    var prog = ((performance.now() / 1000) % dur) / dur;
    var nowSec = prog * dur;
    var curIdx = 0;
    for (var i = 0; i < data.words.length; i++) {
      if ((data.words[i].t || 0) <= nowSec) curIdx = i; else break;
    }
    var barH = 36, barY = h - barH - 10;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath(); ctx.roundRect(14, barY, w - 28, barH, 10); ctx.fill();
    ctx.font = '600 13px ' + ((MC2.project && MC2.project.fontFamily) || 'sans-serif');
    var accent = scene.accentColor || MC2.project.accentColor || '#eab308';
    var totalW = 0;
    data.words.forEach(function (wd) { totalW += ctx.measureText(wd.w + ' ').width; });
    var maxW = w - 48;
    var scale = totalW > maxW ? maxW / totalW : 1;
    var x = w / 2 - (totalW * scale) / 2;
    var y = barY + barH / 2 + 5;
    ctx.save();
    ctx.translate(w / 2, y); ctx.scale(scale, scale); ctx.translate(-w / 2, -y);
    data.words.forEach(function (wd, i) {
      var ww = ctx.measureText(wd.w + ' ').width;
      ctx.fillStyle = i === curIdx ? accent : '#f8fafc';
      ctx.font = (i === curIdx ? '800 13px ' : '600 13px ') + ((MC2.project && MC2.project.fontFamily) || 'sans-serif');
      ctx.textAlign = 'left';
      ctx.fillText(wd.w, x, y);
      x += ww;
    });
    ctx.restore();
    ctx.restore();
  }

  var origRenderCanvas = MC2.renderCanvas;
  MC2.renderCanvas = function () {
    var r = origRenderCanvas.apply(this, arguments);
    try {
      var canvas = document.getElementById('mmLiveCanvas');
      if (!canvas) return r;
      var ctx = canvas.getContext('2d');
      var w = canvas.width, h = canvas.height;
      var scene = curScene();
      if (!scene) return r;
      restoreStockImage(scene);
      var t = performance.now() / 1000;
      /* G13: clay object floating in a corner (auto-picked from topic if unset) */
      var clayKey = scene.clayObject;
      if (!clayKey) {
        clayKey = clayForTopic((MC2.project && MC2.project.title) + ' ' + (scene.headline || '') + ' ' + (scene.script || ''));
        if (clayKey) scene.clayObject = clayKey;
      }
      var obj = clayKey ? clayByKey(clayKey) : null;
      if (obj) {
        var r0 = Math.min(w, h) * 0.085;
        drawClayObject(ctx, obj, w - r0 - 16, h - r0 - 56, r0, t);
      }
      /* G19: word-by-word subtitle bar */
      drawSubtitleBar(ctx, w, h, scene, t);
    } catch (e) {}
    return r;
  };

  /* ------------------------------------------------------------------ */
  /* G1 Animated style previews — renderTemplateCards wrapper            */
  /* Lazy, throttled (max 3 live at once), pauses when offscreen.        */
  /* ------------------------------------------------------------------ */

  G2.STYLE_DRAWERS = {
    spotlight: 'drawKeynoteStyle', keynote: 'drawKeynoteStyle', dark_prod: 'drawKeynoteStyle',
    street: 'drawStreetStyle', poster: 'drawPosterStyle', kinetic: 'drawPosterStyle',
    bold_clean: 'drawBoldCleanStyle', swiss: 'drawSwissIndexStyle',
    neon: 'drawNeonStyle', synthwave: 'drawSynthwaveStyle', browser: 'drawBrowserStyle',
    stomp: 'drawStompStyle', rush: 'drawStompStyle', ticker: 'drawTickerTapeStyle',
    cutout: 'drawPaperCutoutStyle', gold: 'drawGoldStyle', cinema: 'drawCinemaStyle'
  };
  G2.previewTimers = G2.previewTimers || {};
  G2.activePreviews = G2.activePreviews || 0;

  function drawOnePreviewFrame(tpl, canvas) {
    try {
      var ctx = canvas.getContext('2d');
      var w = canvas.width, h = canvas.height;
      var rt = tpl.renderType || tpl.id || '';
      var drawerName = G2.STYLE_DRAWERS[rt] || G2.STYLE_DRAWERS[tpl.id] || 'drawDynamicStyle';
      if (tpl.id === 'character_25d') drawerName = 'draw25DCharacterStyle';
      var fn = MC2[drawerName];
      if (typeof fn !== 'function') fn = MC2.drawDynamicStyle;
      if (typeof fn !== 'function') return;
      var scene = {
        headline: 'নমুনা', subhead: '', icon: '✦', badge: tpl.badge || '',
        bgColor: tpl.bg, accentColor: tpl.accent, textColor: tpl.fg,
        layoutType: 'title', duration: 2.5
      };
      var t = (performance.now() / 1000) % 2.5;
      var progress = t / 2.5;
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      fn.call(MC2, ctx, w, h, scene, t, progress, tpl);
      ctx.restore();
    } catch (e) {}
  }

  function initStylePreviews() {
    if (typeof IntersectionObserver === 'undefined') return;
    var cards = document.querySelectorAll('.mm-template-card');
    cards.forEach(function (card) {
      if (card.dataset.g2Preview === '1') return;
      var thumb = card.querySelector('.mm-thumb-preview');
      if (!thumb) return;
      var tplId = card.getAttribute('data-tpl');
      var tpl = (MC2.templates || []).find(function (x) { return x.id === tplId; });
      if (!tpl) return;
      card.dataset.g2Preview = '1';
      var cv = document.createElement('canvas');
      cv.width = 160; cv.height = 90;
      cv.className = 'mc2g2-prev-canvas';
      thumb.appendChild(cv);
      var badge = document.createElement('span');
      badge.className = 'mc2g2-live-badge';
      badge.textContent = '▶ লাইভ';
      thumb.appendChild(badge);
      drawOnePreviewFrame(tpl, cv);
      var raf = null, visible = false;
      var tick = function () {
        if (!visible) { raf = null; return; }
        drawOnePreviewFrame(tpl, cv);
        raf = requestAnimationFrame(tick);
      };
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          visible = en.isIntersecting;
          if (visible && raf === null && G2.activePreviews < 3) {
            G2.activePreviews++;
            raf = requestAnimationFrame(tick);
          } else if (!visible && raf !== null) {
            cancelAnimationFrame(raf); raf = null;
            G2.activePreviews = Math.max(0, G2.activePreviews - 1);
          }
        });
      }, { rootMargin: '80px' });
      obs.observe(card);
    });
  }

  var origRenderTemplateCards = MC2.renderTemplateCards;
  MC2.renderTemplateCards = function () {
    var html = origRenderTemplateCards.apply(this, arguments);
    setTimeout(initStylePreviews, 60);
    return html;
  };

  /* ------------------------------------------------------------------ */
  /* G10 Stock media — drawer content, dock switch, studio HTML          */
  /* ------------------------------------------------------------------ */

  function pexelsKey() {
    try { return localStorage.getItem('mm_pexels_key') || ''; } catch (e) { return ''; }
  }
  function stockPanelHtml() {
    var q = G2.stockQuery || '';
    var results = G2.stockResults || [];
    var status = G2.stockStatus || 'Openverse (ফ্রি, চাবি ছাড়া) দিয়ে ছবি খুঁজুন। Pexels চাবি থাকলে সেটিংসে দিলে Pexels ছবি+ভিডিও পোস্টারও আসবে।';
    var items = results.map(function (it, i) {
      return '<div class="mc2g2-stock-item" data-g2-stock="' + i + '" title="' + esc(it.title || '') + '">' +
        '<img src="' + esc(it.thumb) + '" alt="" loading="lazy" />' +
        '<div>' + esc((it.title || 'স্টক').slice(0, 42)) + (it.isVideo ? ' 🎬' : '') + '<br><span style="color:#64748b">' + esc(it.source) + '</span></div>' +
        '</div>';
    }).join('');
    return '<div>' +
      '<div style="font-weight:700;font-size:14px;color:#f8fafc;margin-bottom:6px">🖼️ স্টক মিডিয়া (Stock)</div>' +
      '<div style="font-size:11px;color:#94a3b8;line-height:1.4;margin-bottom:10px">ফ্রি স্টক ছবি খুঁজে বর্তমান দৃশ্যে বসান। ভিডিওর ক্ষেত্রে এই ধাপে পোস্টার ছবিটি বসে — ভিডিও ব্যাকগ্রাউন্ড হিসেবে বসানো এই ফেজের বাইরে।</div>' +
      '<div class="mc2g2-row"><input type="text" class="mm-input" id="mmG2StockQuery" placeholder="যেমন: sunset, ঢাকা, rocket" value="' + esc(q) + '" />' +
      '<button type="button" class="mm-opt-btn" data-g2="stock-search" style="padding:8px 12px">🔍 খুঁজুন</button></div>' +
      '<div class="mc2g2-note">' + esc(status) + '</div>' +
      '<div class="mc2g2-stock-grid" id="mmG2StockResults">' + items + '</div>' +
      '</div>';
  }

  function searchStock(query) {
    query = String(query || '').trim();
    if (!query) { G2.stockStatus = 'খোঁজার শব্দ লিখুন।'; refreshStockPanel(); return; }
    G2.stockQuery = query;
    G2.stockStatus = 'খুঁজছি…';
    G2.stockResults = [];
    refreshStockPanel();
    var jobs = [];
    /* FIX (2026-12-03): remember WHY Openverse failed instead of a generic
       message, and fall back to Wikimedia Commons (free, no key, CORS
       enabled) when Openverse is blocked/unreachable from this browser.
       The Openverse endpoint/params/response shape were verified correct
       against the live API (200, results[].url/thumbnail/title) — the
       live-browser failure was the request itself being rejected (e.g.
       Cloudflare 403 on a flagged UA/IP, or the anonymous rate limit),
       so a second free source + a cause-naming message is the fix. */
    var ovFailed = null; /* { kind: 'http'|'network', status?: number } */
    jobs.push(fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(query) + '&page_size=12')
      .then(function (r) { if (!r.ok) throw { http: r.status }; return r.json(); })
      .then(function (j) {
        (j.results || []).forEach(function (it) {
          if (it.url) G2.stockResults.push({ thumb: it.thumbnail || it.url, full: it.url, title: it.title || '', source: 'Openverse', isVideo: false });
        });
      })
      .catch(function (e) { ovFailed = (e && e.http) ? { kind: 'http', status: e.http } : { kind: 'network' }; }));
    var pk = pexelsKey();
    if (pk) {
      jobs.push(fetch('https://api.pexels.com/v1/search?query=' + encodeURIComponent(query) + '&per_page=6', { headers: { Authorization: pk } })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          (j.photos || []).forEach(function (p) {
            G2.stockResults.push({ thumb: (p.src && p.src.small) || '', full: (p.src && p.src.large) || '', title: p.alt || '', source: 'Pexels', isVideo: false });
          });
        }).catch(function () {}));
      jobs.push(fetch('https://api.pexels.com/v1/videos/search?query=' + encodeURIComponent(query) + '&per_page=4', { headers: { Authorization: pk } })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          (j.videos || []).forEach(function (v) {
            if (v.image) G2.stockResults.push({ thumb: v.image, full: v.image, title: 'ভিডিও পোস্টার', source: 'Pexels ভিডিও', isVideo: true });
          });
        }).catch(function () {}));
    }
    Promise.all(jobs).then(function () {
      if (G2.stockResults.length) {
        G2.stockStatus = G2.stockResults.length + 'টি ফলাফল — ক্লিক করলে বর্তমান দৃশ্যে বসবে।';
        refreshStockPanel();
        return;
      }
      if (ovFailed && !pk) {
        /* Openverse failed and no Pexels key — try Wikimedia Commons. */
        G2.stockStatus = 'Openverse থেকে পাওয়া যায়নি — Wikimedia Commons-এ খুঁজছি…';
        refreshStockPanel();
        fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrsearch=' + encodeURIComponent(query) + '&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url%7Csize&iiurlwidth=300&origin=*')
          .then(function (r) { if (!r.ok) throw { http: r.status }; return r.json(); })
          .then(function (j) {
            ((j.query && j.query.pages) || []).forEach(function (p) {
              var ii = (p.imageinfo && p.imageinfo[0]) || {};
              var u = ii.thumburl || ii.url;
              if (u) G2.stockResults.push({ thumb: u, full: ii.url || u, title: String(p.title || '').replace(/^File:/, ''), source: 'Wikimedia Commons', isVideo: false });
            });
            if (G2.stockResults.length) G2.stockStatus = G2.stockResults.length + 'টি ফলাফল (Wikimedia Commons) — ক্লিক করলে বর্তমান দৃশ্যে বসবে।';
            else G2.stockStatus = stockFailMessage(ovFailed);
            refreshStockPanel();
          })
          .catch(function () { G2.stockStatus = stockFailMessage(ovFailed); refreshStockPanel(); });
        return;
      }
      if (ovFailed) { G2.stockStatus = stockFailMessage(ovFailed); refreshStockPanel(); return; }
      G2.stockStatus = 'কিছু পাওয়া যায়নি — অন্য শব্দে খুঁজুন।';
      refreshStockPanel();
    });
  }
  function stockFailMessage(ovFailed) {
    if (ovFailed && ovFailed.kind === 'http' && ovFailed.status === 429) return 'Openverse এখন অনেক অনুরোধ পেয়েছে (429) — একটু পরে আবার চেষ্টা করুন।';
    if (ovFailed && ovFailed.kind === 'http') return 'Openverse সাড়া দিচ্ছে না (HTTP ' + ovFailed.status + ') — এই ব্রাউজার/নেটওয়ার্ক থেকে Openverse ব্লক হচ্ছে মনে হচ্ছে।';
    return 'Openverse-এ পৌঁছানো যাচ্ছে না — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।';
  }
  function refreshStockPanel() {
    var drawer = document.getElementById('mmLeftDrawer');
    if (drawer && MC2.dockTab === 'stock') drawer.innerHTML = stockPanelHtml();
  }
  function insertStockImage(item) {
    var scene = curScene();
    if (!scene || !item) return;
    scene.stockImage = item.full;
    scene.layoutType = 'image';
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () { scene.customImage = img; MC2.renderCanvas(); toast('ছবি বসানো হয়েছে', 'স্টক ছবিটি বর্তমান দৃশ্যে বসেছে।'); };
    img.onerror = function () {
      var img2 = new Image();
      img2.onload = function () { scene.customImage = img2; MC2.renderCanvas(); };
      img2.src = item.full;
      toast('ছবি বসানো হয়েছে', 'সরাসরি লোড হচ্ছে — প্রিভিউতে দেখা যাবে।');
    };
    img.src = item.full;
    MC2.renderCanvas();
  }

  var origRenderDrawerContent = MC2.renderDrawerContent;
  MC2.renderDrawerContent = function (dock) {
    if (dock === 'stock') return stockPanelHtml();
    return origRenderDrawerContent.apply(this, arguments);
  };

  var origSwitchDock = MC2.switchDock;
  MC2.switchDock = function (dock) {
    if (dock === 'stock') {
      this.dockTab = 'stock';
      document.querySelectorAll('.mm-dock-btn').forEach(function (b) {
        if (b.getAttribute('data-dock') === 'stock') b.classList.add('active'); else b.classList.remove('active');
      });
      var drawer = document.getElementById('mmLeftDrawer');
      if (drawer) { drawer.innerHTML = stockPanelHtml(); if (typeof this.bindDrawerEvents === 'function') this.bindDrawerEvents(); }
      return;
    }
    return origSwitchDock.apply(this, arguments);
  };

  /* G22 chapters — button + panel injected into the studio shell */
  function chaptersPanelHtml() {
    var chs = (MC2.project && MC2.project.chapters) || [];
    var items = chs.map(function (c, i) {
      return '<div class="mc2g2-chapter-item"><span style="flex:1">' + (i + 1) + '. ' + esc(c.name || ('অধ্যায় ' + (i + 1))) +
        ' <span style="color:#64748b">(' + ((c.project && c.project.scenes) ? c.project.scenes.length : 0) + ' দৃশ্য)</span></span>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-chapter-load="' + i + '">খুলুন</button>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-chapter-up="' + i + '">↑</button>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-chapter-down="' + i + '">↓</button>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-chapter-rename="' + i + '">✏️</button>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-chapter-del="' + i + '">🗑</button></div>';
    }).join('');
    return '<div class="mc2g2-chapter-panel" id="mc2g2ChaptersPanel" style="display:none">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<b>📚 অধ্যায় (Chapters)</b><button type="button" class="mc2g2-mini-btn" data-g2="chapters-toggle">✕</button></div>' +
      '<div style="font-size:11px;color:#94a3b8;line-height:1.5;margin-bottom:8px">লম্বা ভিডিওকে কয়েকটি অধ্যায়ে ভাগ করুন। প্রতিটি অধ্যায় = একটি সম্পূর্ণ প্রজেক্টের স্ন্যাপশট; সেভ/লোডে পুরো প্রজেক্ট JSON-এ থাকে।</div>' +
      '<div class="mc2g2-row"><input type="text" class="mm-input" id="mmG2ChapterName" placeholder="অধ্যায়ের নাম" />' +
      '<button type="button" class="mm-opt-btn" data-g2="chapter-add" style="padding:8px 10px">+ যোগ করুন</button></div>' +
      '<div style="margin-top:10px">' + (items || '<div class="mc2g2-note">এখনো কোনো অধ্যায় নেই।</div>') + '</div>' +
      '<button type="button" class="mm-opt-btn" data-g2="chapters-export" style="width:100%;padding:9px;margin-top:10px;justify-content:center">⬇ সব অধ্যায় এক্সপোর্ট করুন</button>' +
      '<div class="mc2g2-note" id="mc2g2ChaptersNote"></div></div>';
  }

  var origRenderStudioHtml = MC2.renderStudioHtml;
  MC2.renderStudioHtml = function () {
    var html = origRenderStudioHtml.apply(this, arguments);
    var stockBtn = '<button type="button" class="mm-dock-btn" data-dock="stock" id="mmDockStock">' +
      '<span style="font-size:18px">🖼️</span><span>স্টক</span></button>';
    var marker = '</button>';
    var idx = html.indexOf('id="mmDockAi"');
    if (idx !== -1) {
      var closeIdx = html.indexOf(marker, idx);
      if (closeIdx !== -1) html = html.slice(0, closeIdx + marker.length) + '\n' + stockBtn + html.slice(closeIdx + marker.length);
    } else {
      html += stockBtn;
    }
    var exportBtn = '<button type="button" id="mmBtnChaptersG2" data-g2="chapters-toggle" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">📚 অধ্যায়</button>';
    if (html.indexOf('id="mmBtnExport"') !== -1) {
      html = html.replace('id="mmBtnExport"', 'id="mmBtnExport" data-g2-export="1"');
      html = html.replace(/<button type="button" class="mm-gold-btn" id="mmBtnExport"/, exportBtn + '\n            <button type="button" class="mm-gold-btn" id="mmBtnExport"');
    } else {
      html += exportBtn;
    }
    html += chaptersPanelHtml();
    return html;
  };

  /* ------------------------------------------------------------------ */
  /* G17 auto-look, G27 cast, G2 custom looks — Design drawer wrapper    */
  /* ------------------------------------------------------------------ */

  function topicPrefersDark(text) {
    var t = String(text || '').toLowerCase();
    if (/রাত|night|ভূত|ghost|হরর|horror|অন্ধকার|dark|ভয়|fear/.test(t)) return 'dark';
    if (/সকাল|morning|ঈদ|eid|বাচ্চা|kids|শিশু|আনন্দ|joy|উৎসব|festival|ফুল|flower/.test(t)) return 'light';
    return null;
  }
  function autoLookFromBrand() {
    ensureProjectDefaults();
    var topic = (MC2.project.title || '') + ' ' + ((MC2.project.scenes || []).map(function (s) { return (s.headline || '') + ' ' + (s.script || ''); }).join(' '));
    var primary = MC2.project.primaryColor || '#38bdf8';
    var accent = MC2.project.accentColor || '#eab308';
    var pref = topicPrefersDark(topic);
    var best = null, bestScore = Infinity;
    (MC2.templates || []).forEach(function (tpl) {
      var isLight = relLum(tpl.bg || '#000000') > 0.5;
      if (pref === 'dark' && isLight) return;
      if (pref === 'light' && !isLight) return;
      var score = rgbDist(primary, tpl.bg || '#000') * 0.6 + rgbDist(primary, tpl.fg || '#000') * 0.3 + rgbDist(accent, tpl.accent || '#000') * 0.5;
      if (score < bestScore) { bestScore = score; best = tpl; }
    });
    if (!best) best = MC2.templates[0];
    if (!best) return null;
    var bg = best.bg || '#0f172a';
    var fg = best.fg || '#f8fafc';
    if (contrastRatio(fg, bg) < 4.5) {
      fg = relLum(bg) > 0.5 ? '#0f172a' : '#f8fafc';
    }
    MC2.selectedTemplate = best.id;
    MC2.project.primaryColor = best.fg || primary;
    MC2.project.accentColor = best.accent || accent;
    var scene = curScene();
    if (scene) { scene.style = best.id; scene.textColor = fg; scene.accentColor = best.accent || accent; }
    if (typeof MC2.renderCanvas === 'function') MC2.renderCanvas();
    return { template: best, fg: fg, pref: pref };
  }
  G2.autoLookFromBrand = autoLookFromBrand;

  function castSectionHtml() {
    var cast = (MC2.project && MC2.project.cast) || [];
    var items = cast.map(function (c, i) {
      return '<div class="mc2g2-cast-item"><span class="mc2g2-dot" style="background:' + esc(c.color || '#38bdf8') + ';display:flex;align-items:center;justify-content:center;font-size:13px">' + esc(c.avatar || '🙂') + '</span>' +
        '<span style="flex:1"><b>' + esc(c.name) + '</b> <span style="color:#94a3b8;font-size:11px">' + esc(c.voice || '') + '</span></span>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-cast-del="' + i + '">🗑</button></div>';
    }).join('');
    return '<div class="mc2g2-section"><div class="mc2g2-title">👥 চরিত্রের দল (Cast)</div>' +
      '<div class="mc2g2-note">সংলাপ দৃশ্যে এই চরিত্রগুলোর অবতার + রং ব্যবহার হবে। খালি থাকলে ডিফল্ট কথক ব্যবহার হবে।</div>' +
      '<div style="margin:8px 0">' + (items || '<div class="mc2g2-note">এখনো কোনো চরিত্র নেই।</div>') + '</div>' +
      '<div class="mc2g2-row"><input type="text" class="mm-input" id="mmG2CastName" placeholder="নাম" />' +
      '<input type="text" class="mm-input" id="mmG2CastAvatar" placeholder="😀" style="max-width:52px;text-align:center" />' +
      '<input type="color" id="mmG2CastColor" value="#38bdf8" style="width:36px;height:32px;border:none;border-radius:4px;cursor:pointer" /></div>' +
      '<div class="mc2g2-row" style="margin-top:6px"><input type="text" class="mm-input" id="mmG2CastVoice" placeholder="ভয়েস (যেমন: কথক)" />' +
      '<button type="button" class="mm-opt-btn" data-g2="cast-add" style="padding:8px 12px">+ যোগ করুন</button></div></div>';
  }

  function looksSectionHtml() {
    var looks = (MC2.project && MC2.project.customLooks) || [];
    var items = looks.map(function (lk, i) {
      return '<div class="mc2g2-look-item"><span class="mc2g2-dot" style="background:' + esc(lk.bg || '#333') + ';border:2px solid ' + esc(lk.accent || '#eab308') + '"></span>' +
        '<span style="flex:1"><b>' + esc(lk.name) + '</b><br><span style="color:#94a3b8;font-size:11px">' + esc(lk.bg || '') + ' • ' + esc(lk.accent || '') + ' • গতি ' + esc(lk.speed || '') + '</span></span>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-look-apply="' + i + '">প্রয়োগ</button>' +
        '<button type="button" class="mc2g2-mini-btn" data-g2-look-del="' + i + '">🗑</button></div>';
    }).join('');
    return '<div class="mc2g2-section"><div class="mc2g2-title">🎬 নিজের Look (ভিডিও থেকে)</div>' +
      '<div class="mc2g2-note">যেকোনো ভিডিও দিন — ফ্রেম থেকে প্রধান রং ও গতির ধারণা নিয়ে আপনার নিজের Look বানানো হবে (আমাদের নিজস্ব JSON ফরম্যাট)। শুধু স্টাইল নেওয়া হয়, ভিডিওর লোগো/লেখা/ফুটেজ নয়।</div>' +
      '<div class="mc2g2-row" style="margin-top:8px"><input type="text" class="mm-input" id="mmG2LookName" placeholder="Look-এর নাম" />' +
      '<button type="button" class="mm-opt-btn" data-g2="look-pick-video" style="padding:8px 10px">📹 ভিডিও দিন</button></div>' +
      '<input type="file" id="mmG2LookVideo" accept="video/*" style="display:none" />' +
      '<div style="margin:8px 0">' + (items || '<div class="mc2g2-note">এখনো কোনো Look সংরক্ষিত নেই।</div>') + '</div>' +
      '<div class="mc2g2-row"><button type="button" class="mm-opt-btn" data-g2="look-export" style="flex:1;padding:7px;justify-content:center">⬇ Look JSON এক্সপোর্ট</button>' +
      '<button type="button" class="mm-opt-btn" data-g2="look-import" style="flex:1;padding:7px;justify-content:center">⬆ Look JSON ইমপোর্ট</button></div>' +
      '<input type="file" id="mmG2LookImport" accept="application/json,.json" style="display:none" /></div>';
  }

  var origRenderDesignSubTabContent = MC2.renderDesignSubTabContent;
  MC2.renderDesignSubTabContent = function (sub) {
    var html = origRenderDesignSubTabContent.apply(this, arguments);
    ensureProjectDefaults();
    if (sub === 'style') {
      var autoBtn = '<div style="margin-bottom:12px"><button type="button" class="mm-opt-btn" data-g2="autolook" style="width:100%;padding:9px;justify-content:center">✨ অটো লুক (Smart Design) — ব্র্যান্ড রং + বিষয় থেকে বেছে নিন</button></div>';
      var pillMarker = '<!-- Category filter pills';
      if (html.indexOf(pillMarker) !== -1) html = html.replace(pillMarker, autoBtn + '\n          ' + pillMarker);
      else html = autoBtn + html;
      html += looksSectionHtml();
    } else if (sub === 'brand') {
      html += castSectionHtml();
    }
    return html;
  };

  /* ------------------------------------------------------------------ */
  /* Inspector additions — renderInspectorBody wrapper (G11, G19, G21,  */
  /* G8, G7, G13, G27, G23)                                              */
  /* ------------------------------------------------------------------ */

  function animSelectHtml(id, current) {
    var opts = '<option value="">— ডিফল্ট —</option>' + G2.TEXT_ANIMS.map(function (a) {
      return '<option value="' + a + '"' + (current === a ? ' selected' : '') + '>' + G2.TEXT_ANIM_LABELS[a] + '</option>';
    }).join('');
    return '<select class="mm-select" id="' + id + '" style="width:100%">' + opts + '</select>';
  }

  function subtitlesSectionHtml(scene) {
    var subs = scene.subtitles || '';
    var hasWords = Array.isArray(scene.subtitleWords) && scene.subtitleWords.length;
    return '<div class="mc2g2-section"><div class="mc2g2-title">💬 সাবটাইটেল (শব্দে শব্দে)</div>' +
      '<textarea class="mm-textarea" id="mmG2Subtitles" style="min-height:60px" placeholder="এই দৃশ্যের সাবটাইটেল লিখুন…">' + esc(subs) + '</textarea>' +
      '<label style="font-size:11px;color:#cbd5e1;display:flex;gap:6px;align-items:center;margin-top:6px">' +
      '<input type="checkbox" id="mmG2SubtitleToggle" ' + (MC2.project.showSubtitles !== false ? 'checked' : '') + ' /> প্রিভিউতে সাবটাইটেল দেখান (বর্তমান শব্দ হাইলাইট হবে)</label>' +
      '<div class="mc2g2-note">' + (hasWords ? '⏱ ' + scene.subtitleWords.length + 'টি শব্দের সময় আছে (SRT / Gemini থেকে)।' : 'সময় না দিলে শব্দগুলো দৃশ্যের সময় অনুযায়ী সমান ভাগে দেখাবে।') + '</div>' +
      '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">' +
      '<button type="button" class="mm-opt-btn" data-g2="srt-pick" style="padding:7px 10px">📄 SRT ফাইল দিন</button>' +
      '<button type="button" class="mm-opt-btn" data-g2="gemini-transcribe" style="padding:7px 10px">🌟 Gemini দিয়ে লিখুন (BYOK)</button>' +
      '<button type="button" class="mm-opt-btn" data-g2="listen-toggle" style="padding:7px 10px">🎙️ শুনে লিখুন</button></div>' +
      '<input type="file" id="mmG2SrtFile" accept=".srt,text/plain" style="display:none" />' +
      '<input type="file" id="mmG2AudioFile" accept="audio/*" style="display:none" />' +
      '<div class="mc2g2-note" id="mmG2ListenNote">শুনে লেখা ব্রাউজারের SpeechRecognition ব্যবহার করে — বাংলা চেনা ব্রাউজার/ভাষা সেটিংসের উপর নির্ভর করে, সব ব্রাউজারে সমান ভালো নাও হতে পারে। Gemini লেখার জন্য সেটিংসে ফ্রি Gemini Key লাগবে।</div></div>';
  }

  function textAnimSectionHtml(scene) {
    return '<div class="mc2g2-section"><div class="mc2g2-title">🎞️ লেখার অ্যানিমেশন (১৯টি প্রিসেট)</div>' +
      '<div style="font-size:11px;color:#94a3b8;margin-bottom:4px">ঢোকার অ্যানিমেশন (প্রথম ০.৬ সেকেন্ড):</div>' +
      animSelectHtml('mmG2TextAnimIn', scene.textAnimIn || '') +
      '<div style="font-size:11px;color:#94a3b8;margin:8px 0 4px">বের হওয়ার অ্যানিমেশন (শেষ ০.৫ সেকেন্ড):</div>' +
      animSelectHtml('mmG2TextAnimOut', scene.textAnimOut || '') +
      '<div class="mc2g2-note">অচেনা প্রিসেট হলে স্বয়ংক্রিয়ভাবে ফেড ব্যবহার হবে।</div></div>';
  }

  function layoutExtrasHtml(scene) {
    var lt = scene.layoutType || '';
    var clayOpts = G2.CLAY_OBJECTS.concat((MC2.project && MC2.project.clayCustom) || []).map(function (o) {
      return '<option value="' + esc(o.key) + '"' + (scene.clayObject === o.key ? ' selected' : '') + '>' + esc(o.emoji + ' ' + o.name) + '</option>';
    }).join('');
    var cast = (MC2.project && MC2.project.cast) || [];
    var dlg = Array.isArray(scene.dialogue) ? scene.dialogue : [];
    var dlgText = dlg.map(function (d) { return (d.speaker || '') + ': ' + (d.line || ''); }).join('\n');
    var html = '<div class="mc2g2-section"><div class="mc2g2-title">🧩 এই দৃশ্যের বাড়তি সেটিংস</div>';
    if (G2.BIGTEXT_LAYOUTS.some(function (x) { return x.id === lt; })) {
      html += '<div style="font-size:11px;color:#94a3b8;margin-bottom:4px">কাউন্টডাউনের লক্ষ্য সংখ্যা:</div>' +
        '<input type="number" class="mm-input" id="mmG2BigTarget" value="' + esc(scene.bigTextTarget == null ? '' : scene.bigTextTarget) + '" placeholder="যেমন: 10" style="width:120px" />';
    }
    if (G2.CHART_LAYOUTS.some(function (x) { return x.id === lt; })) {
      html += '<div style="font-size:11px;color:#94a3b8;margin:8px 0 4px">চার্টের ডেটা (প্রতি লাইনে "নাম,মান"):</div>' +
        '<textarea class="mm-textarea" id="mmG2ChartData" style="min-height:70px;font-family:monospace;font-size:11px" placeholder="ঢাকা,৮০\nচট্টগ্রাম,৫৫\nসিলেট,৩৫">' + esc(scene.chartData || '') + '</textarea>';
    }
    if (lt === 'map_world' || lt === 'map_bd') {
      var pinsText = '';
      try {
        var md = parseMapData(scene);
        pinsText = md.pins.map(function (p) { return Math.round(p.x * 100) + ',' + Math.round(p.y * 100) + ',' + (p.label || ''); }).join('\n');
      } catch (e) {}
      html += '<div style="font-size:11px;color:#94a3b8;margin:8px 0 4px">ম্যাপের পিন (প্রতি লাইনে "x,y,নাম" — x,y ০–১০০):</div>' +
        '<textarea class="mm-textarea" id="mmG2MapPins" style="min-height:60px;font-family:monospace;font-size:11px" placeholder="50,30,ঢাকা\n70,60,চট্টগ্রাম">' + esc(pinsText) + '</textarea>' +
        '<div class="mc2g2-note">মানচিত্রটি আমাদের নিজের আঁকা সরলীকৃত রূপরেখা।</div>';
    }
    if (lt === 'dialogue') {
      html += '<div style="font-size:11px;color:#94a3b8;margin:8px 0 4px">সংলাপ (প্রতি লাইনে "বক্তা: লাইন"):</div>' +
        '<textarea class="mm-textarea" id="mmG2Dialogue" style="min-height:80px" placeholder="রফিক: আজ কী দারুণ দিন!\nশিউলি: হ্যাঁ, চলো শুরু করি">' + esc(dlgText) + '</textarea>' +
        '<div class="mc2g2-note">বক্তার নাম Cast-এর নামের সঙ্গে মিললে তার অবতার + রং ব্যবহার হবে। Cast খালি থাকলে ডিফল্ট কথক দেখাবে।</div>';
    }
    html += '<div style="font-size:11px;color:#94a3b8;margin:10px 0 4px">Clay 3D অবজেক্ট (বিষয় দেখে নিজে থেকেও বসে):</div>' +
      '<select class="mm-select" id="mmG2ClaySelect" style="width:100%"><option value="">— কোনোটিই নয় —</option>' + clayOpts + '</select>' +
      '<div class="mc2g2-row" style="margin-top:6px"><input type="text" class="mm-input" id="mmG2ClayEmoji" placeholder="নতুন ইমোজি 😀" style="max-width:90px" />' +
      '<input type="text" class="mm-input" id="mmG2ClayName" placeholder="নতুন অবজেক্টের নাম" />' +
      '<button type="button" class="mm-opt-btn" data-g2="clay-add" style="padding:7px 10px">+ যোগ</button></div>' +
      '<div class="mc2g2-note">নিজের অবজেক্ট প্রজেক্টে সংরক্ষিত হয়।</div></div>';
    return html;
  }

  var origRenderInspectorBody = MC2.renderInspectorBody;
  MC2.renderInspectorBody = function (tab) {
    var html = origRenderInspectorBody.apply(this, arguments);
    var scene = curScene();
    if (!scene) return html;
    ensureProjectDefaults();
    if (tab === 'text') {
      html += subtitlesSectionHtml(scene) + textAnimSectionHtml(scene);
    } else if (tab === 'layout') {
      var extraCards = '<div class="mm-layout-grid" style="margin-top:6px">' + G2.BIGTEXT_LAYOUTS.concat(G2.CHART_LAYOUTS, G2.MAP_LAYOUTS, G2.DIALOGUE_LAYOUT).map(function (ly) {
        return '<div class="mm-layout-card ' + (scene.layoutType === ly.id ? 'active' : '') + '" data-layout="' + ly.id + '">' +
          '<div class="mm-layout-icon">' + ly.icon + '</div><div class="mm-layout-label">' + ly.name + '</div></div>';
      }).join('') + '</div>';
      var swatchMarker = '<!-- Background Color Swatches';
      if (html.indexOf(swatchMarker) !== -1) html = html.replace(swatchMarker, extraCards + '\n          ' + swatchMarker);
      else if (html.indexOf('id="mmLayoutGrid"') !== -1) html = html.replace(/<\/div>\s*$/, extraCards + '</div>');
      else html += '<div class="mm-layout-grid">' + extraCards + '</div>';
      html += layoutExtrasHtml(scene);
    }
    return html;
  };

  /* ------------------------------------------------------------------ */
  /* G10 — Pexels key field in Settings modal                            */
  /* ------------------------------------------------------------------ */

  var origShowSettingsModal = MC2.showSettingsModal;
  MC2.showSettingsModal = function () {
    var r = origShowSettingsModal.apply(this, arguments);
    try {
      var modal = document.getElementById('mmSettingsModal');
      if (!modal) return r;
      var inner = modal.querySelector('div');
      if (!inner || document.getElementById('mmG2PexelsKey')) return r;
      var box = document.createElement('div');
      box.style.cssText = 'background:#111827;border:1px solid #1f293d;border-radius:10px;padding:12px;margin-bottom:14px';
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<div style="display:flex;align-items:center;gap:6px"><span style="font-size:16px">🖼️</span>' +
        '<span style="font-weight:700;font-size:13px">Pexels (ফ্রি স্টক)</span></div>' +
        '<span style="font-size:11px;background:#334155;color:#fff;padding:1px 8px;border-radius:10px">ঐচ্ছিক</span></div>' +
        '<div style="font-size:11px;color:#94a3b8;margin-bottom:6px">Pexels-এর ফ্রি API Key দিলে স্টক প্যানেলে Pexels ছবি + ভিডিও পোস্টারও খোঁজা যাবে। চাবিটি শুধু আপনার ব্রাউজারে থাকে।</div>' +
        '<div style="display:flex;gap:8px"><input type="text" id="mmG2PexelsKey" class="mm-input" placeholder="আপনার Pexels API Key" value="' + esc(pexelsKey()) + '" style="flex:1" autocomplete="off" />' +
        '<button type="button" id="mmG2PexelsSave" class="mm-opt-btn" style="padding:6px 14px">সংরক্ষণ</button></div>';
      var foot = inner.querySelector('div[style*="font-size:11px;color:#64748b"]');
      if (foot && foot.parentNode) foot.parentNode.insertBefore(box, foot);
      else inner.appendChild(box);
      var saveBtn = document.getElementById('mmG2PexelsSave');
      if (saveBtn) saveBtn.onclick = function () {
        var v = (document.getElementById('mmG2PexelsKey').value || '').trim();
        try { if (v) localStorage.setItem('mm_pexels_key', v); else localStorage.removeItem('mm_pexels_key'); } catch (e) {}
        toast('Pexels Key সংরক্ষিত!', v ? 'Pexels স্টক খোঁজা চালু হয়েছে।' : 'Pexels Key মুছে ফেলা হয়েছে।');
        modal.remove();
      };
    } catch (e) {}
    return r;
  };

  /* ------------------------------------------------------------------ */
  /* G2 Custom Look from a video — frame sampling + histogram            */
  /* ------------------------------------------------------------------ */

  function quantizeColors(samples) {
    var buckets = {};
    samples.forEach(function (rgb) {
      var key = Math.round(rgb[0] / 32) + ',' + Math.round(rgb[1] / 32) + ',' + Math.round(rgb[2] / 32);
      if (!buckets[key]) buckets[key] = { count: 0, r: 0, g: 0, b: 0 };
      buckets[key].count++;
      buckets[key].r += rgb[0]; buckets[key].g += rgb[1]; buckets[key].b += rgb[2];
    });
    var list = Object.keys(buckets).map(function (k) {
      var b = buckets[k];
      return { count: b.count, rgb: [Math.round(b.r / b.count), Math.round(b.g / b.count), Math.round(b.b / b.count)] };
    }).sort(function (a, b) { return b.count - a.count; });
    function toHex(rgb) {
      return '#' + rgb.map(function (v) { var s = v.toString(16); return s.length === 1 ? '0' + s : s; }).join('');
    }
    var bg = list[0] ? toHex(list[0].rgb) : '#0f172a';
    var accent = list[1] ? toHex(list[1].rgb) : '#eab308';
    var fg = list[2] ? toHex(list[2].rgb) : '#f8fafc';
    if (contrastRatio(fg, bg) < 4.5) fg = relLum(bg) > 0.5 ? '#0f172a' : '#f8fafc';
    return { bg: bg, fg: fg, accent: accent };
  }

  function makeLookFromVideo(file, name) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('ভিডিও ফাইল পাওয়া যায়নি।')); return; }
      var url = URL.createObjectURL(file);
      var video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.preload = 'auto';
      video.onloadedmetadata = function () {
        var dur = video.duration || 5;
        var times = [0.15, 0.35, 0.55, 0.75, 0.9].map(function (f) { return Math.min(dur - 0.05, Math.max(0, dur * f)); });
        var canvas = document.createElement('canvas');
        canvas.width = 64; canvas.height = 36;
        var ctx = canvas.getContext('2d');
        var samples = [], prev = null, diffs = [];
        var i = 0;
        function step() {
          if (i >= times.length) {
            URL.revokeObjectURL(url);
            var cols = quantizeColors(samples.length ? samples : [[15, 23, 42], [56, 189, 248], [234, 179, 8]]);
            var avgDiff = diffs.length ? diffs.reduce(function (a, b) { return a + b; }, 0) / diffs.length : 0;
            var speed = avgDiff > 18 ? 'fast' : avgDiff > 7 ? 'medium' : 'slow';
            resolve({ kind: 'mc2-look', version: 1, name: name || ('Look ' + ((MC2.project.customLooks || []).length + 1)), bg: cols.bg, fg: cols.fg, accent: cols.accent, textAnim: 'fade', speed: speed, createdAt: new Date().toISOString() });
            return;
          }
          video.currentTime = times[i];
        }
        video.onseeked = function () {
          try {
            ctx.drawImage(video, 0, 0, 64, 36);
            var data = ctx.getImageData(0, 0, 64, 36).data;
            var frameAvg = [0, 0, 0], n = 0;
            for (var p = 0; p < data.length; p += 16) {
              samples.push([data[p], data[p + 1], data[p + 2]]);
              frameAvg[0] += data[p]; frameAvg[1] += data[p + 1]; frameAvg[2] += data[p + 2]; n++;
            }
            frameAvg = frameAvg.map(function (v) { return v / n; });
            if (prev) diffs.push(Math.abs(frameAvg[0] - prev[0]) + Math.abs(frameAvg[1] - prev[1]) + Math.abs(frameAvg[2] - prev[2]));
            prev = frameAvg;
          } catch (e) {}
          i++;
          step();
        };
        video.onerror = function () { URL.revokeObjectURL(url); reject(new Error('ভিডিওটি পড়া যায়নি।')); };
        step();
      };
      video.onerror = function () { URL.revokeObjectURL(url); reject(new Error('ভিডিওটি পড়া যায়নি।')); };
      video.src = url;
    });
  }

  function downloadJson(filename, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ------------------------------------------------------------------ */
  /* G22 Chapter export — gaps1 first, else minimal canvas recorder      */
  /* ------------------------------------------------------------------ */

  function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  function recordCurrentProjectWebM(seconds) {
    return new Promise(function (resolve, reject) {
      var canvas = document.getElementById('mmLiveCanvas');
      if (!canvas || typeof canvas.captureStream !== 'function') {
        reject(new Error('এই ব্রাউজারে ক্যানভাস রেকর্ড করা যায় না।'));
        return;
      }
      var stream = canvas.captureStream(30);
      var rec;
      try { rec = new MediaRecorder(stream, { mimeType: 'video/webm' }); }
      catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { reject(e2); return; } }
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () { resolve(new Blob(chunks, { type: 'video/webm' })); };
      MC2.playbackTime = 0;
      MC2.activeSceneIndex = 0;
      MC2.isPlaying = true;
      rec.start(250);
      setTimeout(function () {
        MC2.isPlaying = false;
        try { rec.stop(); } catch (e) { resolve(new Blob(chunks, { type: 'video/webm' })); }
      }, Math.max(1000, seconds * 1000));
    });
  }

  function exportAllChapters() {
    var note = document.getElementById('mc2g2ChaptersNote');
    var setNote = function (t) { if (note) note.textContent = t; };
    var chs = (MC2.project && MC2.project.chapters) || [];
    if (!chs.length) { setNote('কোনো অধ্যায় নেই — প্রথমে একটি অধ্যায় যোগ করুন।'); return; }
    var savedProject = JSON.parse(JSON.stringify(MC2.project));
    var savedIdx = MC2.activeSceneIndex;
    setNote('এক্সপোর্ট চলছে… (' + chs.length + 'টি অধ্যায়)');
    var chain = Promise.resolve();
    chs.forEach(function (ch, i) {
      chain = chain.then(function () {
        setNote('অধ্যায় ' + (i + 1) + '/' + chs.length + ' এক্সপোর্ট হচ্ছে: ' + (ch.name || ''));
        var snap = JSON.parse(JSON.stringify(ch.project || {}));
        MC2.project = snap;
        ensureProjectDefaults();
        MC2.activeSceneIndex = 0;
        MC2.playbackTime = 0;
        if (typeof MC2.renderCanvas === 'function') MC2.renderCanvas();
        if (window.MC2Gaps1 && typeof window.MC2Gaps1.exportVideo === 'function') {
          try { return Promise.resolve(window.MC2Gaps1.exportVideo()); }
          catch (e) { /* fall through to recorder */ }
        }
        var total = (snap.scenes || []).reduce(function (a, s) { return a + (s.duration || 3.4); }, 0);
        return recordCurrentProjectWebM(total).then(function (blob) {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'chapter-' + (i + 1) + '-' + String(ch.name || 'video').replace(/[^\w\-]+/g, '-') + '.webm';
          document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
        });
      });
    });
    chain.then(function () {
      MC2.project = savedProject;
      MC2.activeSceneIndex = savedIdx;
      MC2.playbackTime = 0;
      if (typeof MC2.renderCanvas === 'function') MC2.renderCanvas();
      setNote('সব অধ্যায় এক্সপোর্ট সম্পন্ন হয়েছে।');
      toast('অধ্যায় এক্সপোর্ট সম্পন্ন', chs.length + 'টি অধ্যায় ডাউনলোড হয়েছে।');
    }).catch(function (e) {
      MC2.project = savedProject;
      MC2.activeSceneIndex = savedIdx;
      if (typeof MC2.renderCanvas === 'function') MC2.renderCanvas();
      setNote('এক্সপোর্ট থেমে গেছে: ' + (e && e.message ? e.message : 'অজানা ত্রুটি'));
    });
  }

  function refreshChaptersPanel() {
    var panel = document.getElementById('mc2g2ChaptersPanel');
    if (!panel) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = chaptersPanelHtml();
    var fresh = tmp.firstChild;
    fresh.style.display = panel.style.display;
    panel.replaceWith(fresh);
  }

  /* ------------------------------------------------------------------ */
  /* SpeechRecognition — in-app listen (G21c)                            */
  /* ------------------------------------------------------------------ */

  G2.recognition = null;
  G2.listening = false;
  function toggleListen() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var note = document.getElementById('mmG2ListenNote');
    if (!SR) {
      if (note) note.textContent = 'এই ব্রাউজারে SpeechRecognition নেই — Chrome/Edge-এ চেষ্টা করুন, অথবা SRT / Gemini ব্যবহার করুন।';
      return;
    }
    if (G2.listening && G2.recognition) {
      try { G2.recognition.stop(); } catch (e) {}
      G2.listening = false;
      if (note) note.textContent = 'শোনা থামানো হয়েছে।';
      return;
    }
    var rec = new SR();
    rec.lang = 'bn-BD';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = function (ev) {
      var scene = curScene();
      if (!scene) return;
      var finalText = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript + ' ';
      }
      if (finalText) {
        scene.subtitles = ((scene.subtitles || '') + ' ' + finalText).trim();
        var ta = document.getElementById('mmG2Subtitles');
        if (ta) ta.value = scene.subtitles;
        MC2.renderCanvas();
      }
    };
    rec.onerror = function (ev) {
      G2.listening = false;
      if (note) note.textContent = 'শুনতে সমস্যা হয়েছে (' + (ev.error || 'ত্রুটি') + ') — মাইকের অনুমতি দিন, অথবা SRT / Gemini ব্যবহার করুন। বাংলা চেনা ব্রাউজারের উপর নির্ভর করে।';
    };
    rec.onend = function () { G2.listening = false; };
    try {
      rec.start();
      G2.recognition = rec;
      G2.listening = true;
      if (note) note.textContent = 'শুনছি… কথা বলুন — লেখা সাবটাইটেল ঘরে জমা হবে। থামাতে আবার চাপুন।';
    } catch (e) {
      if (note) note.textContent = 'শোনা শুরু করা যায়নি: ' + e.message;
    }
  }

  /* ------------------------------------------------------------------ */
  /* ONE delegated handler on #tool2Card (guarded against double-bind)   */
  /* ------------------------------------------------------------------ */

  function refreshDrawer() {
    if (typeof MC2.switchDock === 'function') { try { MC2.switchDock(MC2.dockTab); } catch (e) {} }
  }
  function refreshInspector() {
    var body = document.getElementById('mmInspectorBody');
    if (body && typeof MC2.renderInspectorBody === 'function') {
      body.innerHTML = MC2.renderInspectorBody(MC2.inspectorTab);
      if (typeof MC2.bindInspectorInputs === 'function') MC2.bindInspectorInputs();
    }
  }

  function onG2Click(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest('[data-g2],[data-g2-stock],[data-g2-cast-del],[data-g2-look-apply],[data-g2-look-del],[data-g2-chapter-load],[data-g2-chapter-up],[data-g2-chapter-down],[data-g2-chapter-rename],[data-g2-chapter-del],[data-layout]');
    if (!el) return;
    var scene = curScene();

    if (el.hasAttribute('data-layout')) {
      /* Layout cards added by gaps2 (extra grid) — original binding covers
         cards inside #mmLayoutGrid; this covers any fallback placement. */
      if (el.closest('#mmLayoutGrid')) return;
      if (scene) {
        scene.layoutType = el.getAttribute('data-layout');
        document.querySelectorAll('[data-layout]').forEach(function (c) { c.classList.remove('active'); });
        el.classList.add('active');
        MC2.renderCanvas();
        refreshInspector();
      }
      return;
    }
    if (el.hasAttribute('data-g2-stock')) {
      var item = (G2.stockResults || [])[parseInt(el.getAttribute('data-g2-stock'), 10)];
      insertStockImage(item);
      return;
    }
    if (el.hasAttribute('data-g2-cast-del')) {
      var ci = parseInt(el.getAttribute('data-g2-cast-del'), 10);
      MC2.project.cast.splice(ci, 1);
      refreshDrawer();
      return;
    }
    if (el.hasAttribute('data-g2-look-apply')) {
      var lk = (MC2.project.customLooks || [])[parseInt(el.getAttribute('data-g2-look-apply'), 10)];
      if (lk && scene) {
        MC2.project.primaryColor = lk.fg || MC2.project.primaryColor;
        MC2.project.accentColor = lk.accent || MC2.project.accentColor;
        scene.lookOverride = lk.name;
        scene.bgColor = lk.bg;
        if (lk.textAnim) scene.textAnimIn = lk.textAnim;
        MC2.renderCanvas();
        toast('Look প্রয়োগ হয়েছে', '“' + lk.name + '” Look-এর রং এই দৃশ্যে বসেছে।');
      }
      return;
    }
    if (el.hasAttribute('data-g2-look-del')) {
      MC2.project.customLooks.splice(parseInt(el.getAttribute('data-g2-look-del'), 10), 1);
      refreshDrawer();
      return;
    }
    if (el.hasAttribute('data-g2-chapter-load')) {
      var ch = (MC2.project.chapters || [])[parseInt(el.getAttribute('data-g2-chapter-load'), 10)];
      if (ch && ch.project) {
        var keepChapters = MC2.project.chapters;
        MC2.project = JSON.parse(JSON.stringify(ch.project));
        MC2.project.chapters = keepChapters;
        ensureProjectDefaults();
        MC2.activeSceneIndex = 0;
        MC2.playbackTime = 0;
        if (typeof MC2.updateView === 'function') MC2.updateView();
        else MC2.renderCanvas();
        toast('অধ্যায় খোলা হয়েছে', '“' + (ch.name || '') + '” এখন সম্পাদনা করা যাবে।');
      }
      return;
    }
    if (el.hasAttribute('data-g2-chapter-up') || el.hasAttribute('data-g2-chapter-down')) {
      var idx2 = parseInt(el.getAttribute('data-g2-chapter-up') || el.getAttribute('data-g2-chapter-down'), 10);
      var dir = el.hasAttribute('data-g2-chapter-up') ? -1 : 1;
      var arr = MC2.project.chapters;
      var j = idx2 + dir;
      if (j >= 0 && j < arr.length) { var tmp2 = arr[idx2]; arr[idx2] = arr[j]; arr[j] = tmp2; }
      refreshChaptersPanel();
      return;
    }
    if (el.hasAttribute('data-g2-chapter-rename')) {
      var ri = parseInt(el.getAttribute('data-g2-chapter-rename'), 10);
      var nn = prompt('অধ্যায়ের নতুন নাম:', MC2.project.chapters[ri].name || '');
      if (nn !== null && nn.trim()) { MC2.project.chapters[ri].name = nn.trim(); refreshChaptersPanel(); }
      return;
    }
    if (el.hasAttribute('data-g2-chapter-del')) {
      var di = parseInt(el.getAttribute('data-g2-chapter-del'), 10);
      if (confirm('এই অধ্যায়টি মুছে ফেলবেন?')) { MC2.project.chapters.splice(di, 1); refreshChaptersPanel(); }
      return;
    }

    var action = el.getAttribute('data-g2');
    switch (action) {
      case 'stock-search': {
        var q = document.getElementById('mmG2StockQuery');
        searchStock(q ? q.value : '');
        break;
      }
      case 'autolook': {
        var res = autoLookFromBrand();
        if (res) toast('অটো লুক প্রয়োগ হয়েছে', 'স্টাইল: ' + res.template.name + (res.pref ? ' (' + (res.pref === 'dark' ? 'গাঢ়' : 'হালকা') + ' পছন্দ)' : '') + ' — প্রয়োজনে হাতে বদলাতে পারবেন।');
        break;
      }
      case 'cast-add': {
        var name = (document.getElementById('mmG2CastName') || {}).value || '';
        var avatar = (document.getElementById('mmG2CastAvatar') || {}).value || '🙂';
        var color = (document.getElementById('mmG2CastColor') || {}).value || '#38bdf8';
        var voice = (document.getElementById('mmG2CastVoice') || {}).value || '';
        if (!name.trim()) { toast('নাম দিন', 'চরিত্রের একটি নাম লিখুন।'); break; }
        MC2.project.cast.push({ name: name.trim(), avatar: avatar.trim(), color: color, voice: voice.trim() });
        refreshDrawer();
        break;
      }
      case 'look-pick-video': {
        var fi = document.getElementById('mmG2LookVideo');
        if (fi) fi.click();
        break;
      }
      case 'look-export': {
        downloadJson('mc2-looks.json', { kind: 'mc2-looks', version: 1, looks: MC2.project.customLooks || [] });
        break;
      }
      case 'look-import': {
        var imp = document.getElementById('mmG2LookImport');
        if (imp) imp.click();
        break;
      }
      case 'srt-pick': {
        var sf = document.getElementById('mmG2SrtFile');
        if (sf) sf.click();
        break;
      }
      case 'gemini-transcribe': {
        var af = document.getElementById('mmG2AudioFile');
        if (af) af.click();
        break;
      }
      case 'listen-toggle': {
        toggleListen();
        break;
      }
      case 'clay-add': {
        var em = (document.getElementById('mmG2ClayEmoji') || {}).value || '';
        var nm = (document.getElementById('mmG2ClayName') || {}).value || '';
        if (!em.trim() || !nm.trim()) { toast('ইমোজি + নাম দিন', 'নিজের অবজেক্টের জন্য ইমোজি ও নাম দুটোই লাগবে।'); break; }
        var key = 'custom_' + Date.now();
        MC2.project.clayCustom.push({ key: key, emoji: em.trim(), name: nm.trim(), c1: '#94a3b8', c2: '#e2e8f0' });
        if (scene) scene.clayObject = key;
        refreshInspector();
        MC2.renderCanvas();
        break;
      }
      case 'chapters-toggle': {
        var panel = document.getElementById('mc2g2ChaptersPanel');
        if (panel) panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
        break;
      }
      case 'chapter-add': {
        var cn = (document.getElementById('mmG2ChapterName') || {}).value || '';
        var snap = JSON.parse(JSON.stringify(MC2.project));
        delete snap.chapters;
        MC2.project.chapters.push({ name: cn.trim() || ('অধ্যায় ' + (MC2.project.chapters.length + 1)), project: snap });
        refreshChaptersPanel();
        toast('অধ্যায় যোগ হয়েছে', 'বর্তমান প্রজেক্টের একটি স্ন্যাপশট অধ্যায় হিসেবে সংরক্ষিত হয়েছে।');
        break;
      }
      case 'chapters-export': {
        exportAllChapters();
        break;
      }
    }
  }

  function onG2Input(e) {
    var t = e.target;
    if (!t || !t.id) return;
    var scene = curScene();
    if (!scene) return;
    switch (t.id) {
      case 'mmG2Subtitles':
        scene.subtitles = t.value;
        MC2.renderCanvas();
        break;
      case 'mmG2SubtitleToggle':
        MC2.project.showSubtitles = !!t.checked;
        MC2.renderCanvas();
        break;
      case 'mmG2TextAnimIn':
        scene.textAnimIn = t.value || undefined;
        MC2.renderCanvas();
        break;
      case 'mmG2TextAnimOut':
        scene.textAnimOut = t.value || undefined;
        MC2.renderCanvas();
        break;
      case 'mmG2ChartData':
        scene.chartData = t.value;
        MC2.renderCanvas();
        break;
      case 'mmG2MapPins':
        scene.mapData = t.value;
        MC2.renderCanvas();
        break;
      case 'mmG2Dialogue': {
        scene.dialogue = t.value.split('\n').map(function (line) {
          var i = line.indexOf(':');
          if (i === -1) return { speaker: 'কথক', line: line.trim() };
          return { speaker: line.slice(0, i).trim(), line: line.slice(i + 1).trim() };
        }).filter(function (d) { return d.line; });
        MC2.renderCanvas();
        break;
      }
      case 'mmG2ClaySelect':
        scene.clayObject = t.value || undefined;
        MC2.renderCanvas();
        break;
      case 'mmG2BigTarget':
        scene.bigTextTarget = t.value === '' ? undefined : parseInt(t.value, 10);
        MC2.renderCanvas();
        break;
    }
  }

  function onG2Change(e) {
    var t = e.target;
    if (!t || !t.id) return;
    var scene = curScene();
    if (t.id === 'mmG2SrtFile' && t.files && t.files[0]) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = parseSRT(String(reader.result || ''));
          if (!parsed.words.length) { toast('SRT পড়া যায়নি', 'ফাইলটিতে সময়সহ সাবটাইটেল লাইন পাওয়া যায়নি।'); return; }
          if (scene) {
            scene.subtitleWords = parsed.words;
            scene.subtitles = parsed.text;
            MC2.renderCanvas();
            refreshInspector();
            toast('SRT আমদানি হয়েছে', parsed.words.length + 'টি শব্দের সময়সহ সাবটাইটেল বসেছে।');
          }
        } catch (err) { toast('SRT পড়া যায়নি', err.message); }
      };
      reader.readAsText(t.files[0]);
      t.value = '';
    } else if (t.id === 'mmG2AudioFile' && t.files && t.files[0]) {
      var note = document.getElementById('mmG2ListenNote');
      if (note) note.textContent = 'Gemini দিয়ে লেখা হচ্ছে… (অডিও পাঠানো হচ্ছে)';
      transcribeGeminiAudio(t.files[0]).then(function (res) {
        if (scene) {
          scene.subtitleWords = res.words;
          scene.subtitles = res.text;
          MC2.renderCanvas();
          refreshInspector();
          toast('ট্রান্সক্রিপশন হয়েছে', res.words.length + 'টি শব্দের সাবটাইটেল বসেছে।');
        }
      }).catch(function (err) {
        if (note) note.textContent = 'Gemini লেখা যায়নি: ' + err.message;
      });
      t.value = '';
    } else if (t.id === 'mmG2LookVideo' && t.files && t.files[0]) {
      var name = (document.getElementById('mmG2LookName') || {}).value || '';
      toast('Look বানানো হচ্ছে', 'ভিডিওর ফ্রেম থেকে রং ও গতি পড়া হচ্ছে…');
      makeLookFromVideo(t.files[0], name.trim()).then(function (look) {
        MC2.project.customLooks.push(look);
        refreshDrawer();
        toast('Look তৈরি হয়েছে', '“' + look.name + '” সংরক্ষিত হয়েছে — গতি: ' + look.speed + '।');
      }).catch(function (err) { toast('Look বানানো যায়নি', err.message); });
      t.value = '';
    } else if (t.id === 'mmG2LookImport' && t.files && t.files[0]) {
      var r2 = new FileReader();
      r2.onload = function () {
        try {
          var data = JSON.parse(String(r2.result || '{}'));
          var looks = Array.isArray(data) ? data : (data.looks || []);
          var ok = 0;
          looks.forEach(function (lk) {
            if (lk && lk.name && lk.bg) { MC2.project.customLooks.push({ kind: 'mc2-look', version: 1, name: lk.name, bg: lk.bg, fg: lk.fg || '#f8fafc', accent: lk.accent || '#eab308', textAnim: lk.textAnim || 'fade', speed: lk.speed || 'medium' }); ok++; }
          });
          refreshDrawer();
          toast('Look ইমপোর্ট হয়েছে', ok + 'টি Look যোগ হয়েছে।');
        } catch (err) { toast('ইমপোর্ট যায়নি', 'ফাইলটি আমাদের Look JSON ফরম্যাটের নয়।'); }
      };
      r2.readAsText(t.files[0]);
      t.value = '';
    } else if (t.id === 'mmG2StockQuery') {
      /* Enter key handled by keydown below; change alone does nothing. */
    }
  }

  function bindDelegated() {
    var root = document.getElementById('tool2Card') || document.body;
    if (!root || MC2._gaps2Delegated) return;
    MC2._gaps2Delegated = true;
    root.addEventListener('click', onG2Click);
    root.addEventListener('input', onG2Input);
    root.addEventListener('change', onG2Change);
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'mmG2StockQuery') {
        e.preventDefault();
        searchStock(e.target.value);
      }
    });
  }
  bindDelegated();
  /* Re-bind if #tool2Card appears later (wizard -> studio re-render). */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindDelegated);
  }
  setTimeout(bindDelegated, 500);

  /* ------------------------------------------------------------------ */
  /* Shared helpers for later phases + auto-look reuse                    */
  /* ------------------------------------------------------------------ */

  window.MC2Gaps2 = {
    parseSRT: parseSRT,
    transcribeGeminiAudio: transcribeGeminiAudio,
    autoLook: autoLookFromBrand,
    autoLookFromBrand: autoLookFromBrand,
    clayForTopic: clayForTopic,
    clayByKey: clayByKey,
    parseChartData: parseChartData,
    parseMapData: parseMapData,
    searchStock: searchStock,
    makeLookFromVideo: makeLookFromVideo,
    exportAllChapters: exportAllChapters,
    TEXT_ANIMS: G2.TEXT_ANIMS,
    CLAY_OBJECTS: G2.CLAY_OBJECTS,
    NEW_LAYOUTS: G2.NEW_LAYOUTS
  };

})();
