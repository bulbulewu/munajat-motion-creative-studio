/* ============================================================================
   Munajat Phase 44 — creator toolkit UI (100% original).
   One shared module mounted on: mother Home (index.html), Cartoon Studio 2,
   Magic Studio and Munajat Easy Motion. It EXTENDS the existing systems:
   - projects stay in the existing stores (munajat-cs2-*, munajat-magic-*);
     presets / story library / verbatim / one-line idea create a real
     project there and open it in the editor (defaults filled by the app).
   - API keys stay in the existing MunajatTTS key store (js/tts.js):
     device-only localStorage, masked on screen, sent only to the provider
     the user chose — never to any Munajat server (there is none).
   - story content comes from window.MUNAJAT44 (js/phase44-library.js,
     built by a sibling worker) when present; every consumer normalizes
     defensively and falls back to CS2Data ready stories / built-in help,
     so the UI works with or without the library file.
   Pure helpers are exported for node tests (no DOM needed). */
(function (global) {
  'use strict';

  /* ================= pure helpers (node-testable) ================= */
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function asArray(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.keys(v).map(function (k) {
      var o = v[k];
      if (o && typeof o === 'object' && !o.id) o = Object.assign({ id: k }, o);
      return o;
    });
    return [];
  }
  function pick(o, keys) {
    if (!o || typeof o !== 'object') return '';
    for (var i = 0; i < keys.length; i++) {
      var v = o[keys[i]];
      if (v != null && String(v).trim() !== '') return v;
    }
    return '';
  }

  /* ---------- setup presets (8) ---------- */
  var PRESETS = [
    { id: 'shorts-funny', icon: '😂', name: 'মজার Shorts', nameEn: 'Funny Shorts',
      desc: '৯:১৬ পারিবারিক কমেডি — Reels/Shorts-এর জন্য', format: '9:16',
      style: 'deshi-family', dialect: 'cholito', length: 45, engine: 'edge',
      caption: 'karaoke', music: 'hasir-pluck', app: 'cs2' },
    { id: 'youtube-story', icon: '📺', name: 'YouTube গল্প', nameEn: 'YouTube Story',
      desc: '১৬:৯ গ্রামবাংলা গল্প — লম্বা ভিডিওর জন্য', format: '16:9',
      style: 'gram-bangla-2d', dialect: 'sohoj-bangla', length: 90, engine: 'gemini',
      caption: 'karaoke', music: 'gramer-bashi', app: 'cs2' },
    { id: 'kids-rhyme', icon: '🧸', name: 'বাচ্চাদের মজা', nameEn: 'Kids Fun',
      desc: '৯:১৬ রঙিন বাচ্চাদের গল্প ও ছড়া', format: '9:16',
      style: 'kids', dialect: 'sohoj-bangla', length: 40, engine: 'edge',
      caption: 'karaoke', music: 'bachchader', app: 'cs2' },
    { id: 'islamic-lesson', icon: '🕌', name: 'ইসলামিক শিক্ষা', nameEn: 'Islamic Lesson',
      desc: '৯:১৬ শান্ত ভঙ্গিতে দ্বীনি গল্প ও শিক্ষা', format: '9:16',
      style: 'deshi-family', dialect: 'sohoj-bangla', length: 60, engine: 'gemini',
      caption: 'karaoke', music: 'shanto-pad', app: 'cs2' },
    { id: 'english-learn', icon: '🔤', name: 'English শেখা', nameEn: 'Learn English',
      desc: '৯:১৬ সহজ English সংলাপ, বাংলা ক্যাপশনসহ', format: '9:16',
      style: 'flat-explainer', dialect: 'english', length: 45, engine: 'edge',
      caption: 'karaoke', music: 'utsahi', app: 'cs2' },
    { id: 'rupkotha', icon: '👑', name: 'রূপকথা', nameEn: 'Folk Tale',
      desc: '১৬:৯ রাজা-রানির রূপকথা, সিনেমাটিক ভাব', format: '16:9',
      style: 'rupkotha', dialect: 'cholito', length: 90, engine: 'gemini',
      caption: 'karaoke', music: 'bhorer-alo', app: 'cs2' },
    { id: 'product-promo', icon: '🛍️', name: 'প্রোডাক্ট প্রোমো', nameEn: 'Product Promo',
      desc: '৯:১৬ পণ্যের পরিচিতি ও অফার (Magic Studio)', format: '9:16',
      style: 'flat-explainer', dialect: 'cholito', length: 30, engine: 'edge',
      caption: 'karaoke', music: 'utsahi', app: 'magic', template: 'product-promo' },
    { id: 'square-post', icon: '⬛', name: 'Facebook স্কয়ার', nameEn: 'Facebook Square',
      desc: '১:১ স্কয়ার পোস্ট — ফিডে বড় দেখায়', format: '1:1',
      style: 'deshi-family', dialect: 'cholito', length: 45, engine: 'edge',
      caption: 'karaoke', music: 'hasir-pluck', app: 'cs2' }
  ];
  var STYLE_ALIAS = { 'clean-cartoon': 'deshi-family', 'kids-pastel': 'kids',
    'storybook': 'rupkotha', 'flat': 'flat-explainer' };
  function normalizePreset(p, i) {
    if (!p || typeof p !== 'object') return null;
    if (p.settings && typeof p.settings === 'object') {
      p = Object.assign({}, p.settings, p);
      delete p.settings;
    }
    var format = String(pick(p, ['format', 'aspect', 'aspectRatio', 'ratio']) || '9:16');
    if (['9:16', '16:9', '1:1', '4:5'].indexOf(format) < 0) format = '9:16';
    return {
      id: String(p.id || ('preset-' + i)),
      icon: String(pick(p, ['icon', 'emoji']) || '🎬'),
      name: String(pick(p, ['name', 'title', 'label']) || 'প্রিসেট'),
      nameEn: String(pick(p, ['nameEn', 'titleEn']) || ''),
      desc: String(pick(p, ['desc', 'description', 'note']) || ''),
      format: format,
      style: STYLE_ALIAS[String(pick(p, ['style', 'visualStyle', 'look']) || '')]
        || String(pick(p, ['style', 'visualStyle', 'look']) || 'deshi-family'),
      dialect: String(pick(p, ['dialect', 'language', 'lang']) || 'sohoj-bangla'),
      length: parseInt(pick(p, ['length', 'lengthSec', 'duration', 'seconds']), 10) || 45,
      engine: (function (v) { return ['edge', 'gemini', 'elevenlabs', 'cartesia', 'fish']
        .indexOf(v) >= 0 ? v : 'edge'; })(String(pick(p, ['engine', 'voiceEngine', 'voice']) || 'edge')),
      caption: 'karaoke',
      music: String(pick(p, ['music', 'musicTrack']) || 'shanto-pad'),
      app: p.app === 'magic' ? 'magic' : 'cs2',
      template: String(p.template || '')
    };
  }
  function getPresets(lib) {
    var fromLib = asArray(lib && lib.presets).map(normalizePreset).filter(Boolean);
    return fromLib.length ? fromLib : PRESETS.slice();
  }

  /* ---------- story library normalization (defensive) ---------- */
  function normalizeStory(s, i, kind) {
    if (typeof s === 'string') s = { title: s.slice(0, 60), script: s };
    if (!s || typeof s !== 'object') return null;
    var script = String(pick(s, ['script', 'text', 'body', 'content', 'story', 'prompt', 'bangla']) || '');
    if (!script && Array.isArray(s.scenes) && s.scenes.length) {
      script = s.scenes.map(function (sc) {
        var head = '[দৃশ্য: ' + (sc.mood || sc.set || 'দৃশ্য') + ']';
        var lines = (sc.dialogue || []).map(function (d) {
          return '[চরিত্র: ' + (d.speaker || 'কথক') + '] ' + (d.text || '');
        });
        if (sc.narration) lines.unshift('কথক: ' + sc.narration);
        return head + '\n' + lines.join('\n');
      }).join('\n\n');
    }
    var title = String(pick(s, ['title', 'name', 'label']) || ('আইটেম ' + (i + 1)));
    if (!script && kind !== 'examples') return null;
    var format = String(pick(s, ['format', 'aspect', 'aspectRatio']) || '9:16');
    if (['9:16', '16:9', '1:1', '4:5'].indexOf(format) < 0) format = '9:16';
    return {
      id: String(s.id || (kind + '-' + i)), kind: kind, title: title, script: script,
      cat: String(pick(s, ['cat', 'categoryLabel', 'category', 'genre', 'tag']) || ''),
      desc: String(pick(s, ['desc', 'description', 'summary', 'moral', 'logline', 'howMade', 'useFor', 'note']) || ''),
      format: format,
      style: String(pick(s, ['style', 'visualStyle']) || ''),
      dialect: String(pick(s, ['dialect', 'language']) || ''),
      length: parseInt(pick(s, ['length', 'durationSec', 'duration', 'seconds']), 10) || 0,
      scenes: Array.isArray(s.scenes) ? s.scenes : null,
      english: String(s.english || ''),
      cast: asArray(s.cast || s.characters).map(function (c) {
        return typeof c === 'string' ? { name: c } : c;
      }).filter(function (c) { return c && c.name; })
    };
  }
  function normalizeLibrary(lib) {
    lib = lib || {};
    function list(keys, kind) {
      var out = [];
      keys.forEach(function (k) {
        asArray(lib[k]).forEach(function (s, i) {
          var n = normalizeStory(s, i, kind);
          if (n) out.push(n);
        });
      });
      return out;
    }
    return {
      stories: list(['stories', 'story'], 'stories'),
      scripts: list(['scripts', 'scriptTemplates'], 'scripts'),
      prompts: list(['prompts', 'promptTemplates'], 'prompts'),
      examples: list(['examples', 'exampleStories'], 'examples'),
      presets: getPresets(lib),
      aiMatrix: asArray(lib.aiMatrix || lib.matrix || lib.whichAi),
      help: lib.help || null,
      hasLibrary: !!(lib && (lib.stories || lib.scripts || lib.prompts || lib.examples
        || lib.presets || lib.aiMatrix || lib.help))
    };
  }

  /* ---------- verbatim paste: exact text, split into scenes ---------- */
  function splitSentencesExact(text) {
    /* keep each sentence byte-exact (incl. its punctuation) */
    var parts = String(text).match(/[^।.!?…]+[।.!?…]+["”']?\s*|[^।.!?…]+$/g) || [text];
    return parts.map(function (p) { return p.trim(); }).filter(Boolean);
  }
  function splitVerbatim(text) {
    var raw = String(text || '').replace(/\r\n/g, '\n');
    var scenes = [];
    var cur = null;
    function ensure(desc) {
      if (!cur) { cur = { desc: desc || '', lines: [] }; scenes.push(cur); }
      return cur;
    }
    raw.split('\n').forEach(function (line) {
      var mScene = line.match(/^\s*\[\s*দৃশ্য\s*[:：]\s*(.*?)\s*\]\s*(.*)$/);
      if (mScene) {
        cur = { desc: mScene[1], lines: [] };
        scenes.push(cur);
        if (mScene[2].trim()) cur.lines.push(mScene[2]);
        return;
      }
      if (!line.trim()) { cur = null; return; } /* blank line = new scene */
      ensure('').lines.push(line);
    });
    /* long single-paragraph scenes: group sentences 2 per scene, exact text */
    var out = [];
    scenes.forEach(function (sc) {
      var joined = sc.lines.join('\n');
      if (sc.lines.length === 1 && joined.length > 220) {
        var sents = splitSentencesExact(joined);
        if (sents.length > 2) {
          for (var i = 0; i < sents.length; i += 2) {
            out.push({ desc: sc.desc, lines: [sents.slice(i, i + 2).join(' ')] });
          }
          return;
        }
      }
      if (sc.lines.length) out.push(sc);
    });
    return out;
  }
  function verbatimToScript(text) {
    var scenes = splitVerbatim(text);
    var parts = [];
    scenes.forEach(function (sc, i) {
      parts.push('[দৃশ্য: ' + (sc.desc || ('দৃশ্য ' + (i + 1))) + ']');
      sc.lines.forEach(function (line) {
        var t = line.trim();
        if (/^\[\s*চরিত্র\s*[:：]/.test(t)) { parts.push(t); return; }
        var m = t.match(/^([^:：।.!?]{1,30})[:：]\s*(.+)$/);
        /* "নাম: কথা" with a short name (<=3 words) becomes dialogue;
           the spoken words stay byte-exact */
        if (m && m[1].trim().split(/\s+/).length <= 3 && !/\d/.test(m[1])) {
          parts.push('[চরিত্র: ' + m[1].trim() + '] ' + m[2]);
        } else {
          parts.push(t);
        }
      });
      parts.push('');
    });
    return parts.join('\n').trim();
  }
  function ideaToScript(idea) {
    var topic = String(idea || '').trim();
    if (!topic) return '';
    return [
      '[দৃশ্য: গ্রামের বাড়ির উঠান, সকাল]',
      'কথক: আজকের গল্প — ' + topic,
      '[চরিত্র: রফিক] শিউলি, শুনেছো? ' + topic,
      '',
      '[দৃশ্য: বাড়ির ভেতর]',
      '[চরিত্র: শিউলি] সত্যি? তাহলে তো মজার ব্যাপার!',
      '[চরিত্র: টুনটুন] আমিও যাবো! আমিও যাবো!',
      '',
      '[দৃশ্য: গ্রামের পথ]',
      'কথক: তারপর যা হলো, কেউ ভাবতেই পারেনি…',
      '[চরিত্র: রফিক] আরে! এটা কী হলো?',
      '',
      '[দৃশ্য: উঠান, বিকেল]',
      '[চরিত্র: শিউলি] দেখলে তো, ধৈর্য ধরলেই সব ঠিক হয়ে যায়।',
      '[চরিত্র: টুনটুন] হি হি! আজকের দিনটা সেরা!',
      '',
      '[দৃশ্য: সূর্যাস্ত, সবাই একসাথে]',
      'কথক: গল্পের শিক্ষা — ভালো কাজে মন দিলে ফল ভালোই হয়।',
      '[চরিত্র: রফিক] আলহামদুলিল্লাহ! কাল আবার নতুন গল্প হবে।'
    ].join('\n');
  }

  /* ---------- SRT from scenes/dialogue timing ---------- */
  function srtTime(sec) {
    sec = Math.max(0, sec);
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
    var s = Math.floor(sec % 60), ms = Math.round((sec - Math.floor(sec)) * 1000);
    if (ms === 1000) { ms = 0; s += 1; }
    function p(n, w) { return String(n).padStart(w, '0'); }
    return p(h, 2) + ':' + p(m, 2) + ':' + p(s, 2) + ',' + p(ms, 3);
  }
  function sceneLines(sc) {
    var lines = [];
    if (!sc) return lines;
    (sc.dialogue || []).forEach(function (d) {
      if (d && d.text && String(d.text).trim()) {
        lines.push({ speaker: d.speaker || '', text: String(d.text).trim() });
      }
    });
    if (sc.narration && String(sc.narration).trim()) {
      lines.unshift({ speaker: 'কথক', text: String(sc.narration).trim() });
    }
    if (!lines.length && sc.captionText && String(sc.captionText).trim()) {
      lines.push({ speaker: '', text: String(sc.captionText).trim() });
    }
    if (!lines.length && sc.text && String(sc.text).trim()) {
      lines.push({ speaker: '', text: String(sc.text).trim() });
    }
    return lines;
  }
  function estimateSeconds(text) {
    /* ~13 Bangla chars/sec spoken, min 1.6s */
    return Math.max(1.6, String(text || '').length / 13);
  }
  function buildSrt(scenes) {
    var cues = [], t = 0;
    (scenes || []).forEach(function (sc) {
      var lines = sceneLines(sc);
      if (!lines.length) { t += (sc && sc.duration) || 0; return; }
      var weights = lines.map(function (l) { return Math.max(8, l.text.length); });
      var totalW = weights.reduce(function (a, b) { return a + b; }, 0);
      var sceneDur = (sc && sc.duration > 0) ? sc.duration
        : lines.reduce(function (a, l) { return a + estimateSeconds(l.text); }, 0);
      lines.forEach(function (l, i) {
        var dur = Math.max(0.8, sceneDur * weights[i] / totalW);
        cues.push({ start: t, end: t + dur,
          text: (l.speaker && l.speaker !== 'কথক' ? l.speaker + ': ' : '') + l.text });
        t += dur;
      });
    });
    return cues.map(function (c, i) {
      return (i + 1) + '\n' + srtTime(c.start) + ' --> ' + srtTime(c.end) + '\n' + c.text;
    }).join('\n\n') + (cues.length ? '\n' : '');
  }
  function projectLines(project) {
    var out = [];
    ((project && project.scenes) || []).forEach(function (sc, si) {
      sceneLines(sc).forEach(function (l) {
        out.push({ scene: si, speaker: l.speaker, text: l.text });
      });
    });
    if (!out.length && project && project.script) {
      String(project.script).split(/\r?\n/).forEach(function (raw) {
        var line = raw.trim();
        if (!line || /^\[\s*দৃশ্য/.test(line)) return;
        var m = line.match(/^\[\s*চরিত্র\s*[:：]\s*(.*?)\s*\]\s*(.*)$/);
        if (m) out.push({ scene: 0, speaker: m[1], text: m[2] });
        else out.push({ scene: 0, speaker: 'কথক', text: line.replace(/^কথক[:：]\s*/, '') });
      });
    }
    return out;
  }

  /* ---------- title / description / hashtags (template) ---------- */
  function templateSeo(title, script, platform) {
    var t = String(title || 'নতুন বাংলা কার্টুন গল্প').trim();
    var words = String(script || '').replace(/\[.*?\]/g, ' ')
      .split(/[\s,।.!?;:()"“”']+/).filter(function (w) { return w.length >= 4; });
    var freq = {};
    words.forEach(function (w) { freq[w] = (freq[w] || 0) + 1; });
    var top = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 6);
    var tags = ['বাংলাকার্টুন', 'কার্টুনগল্প', 'মজারভিডিও', 'বাংলাগল্প', 'Munajat']
      .concat(top.map(function (w) { return w.replace(/\s+/g, ''); }));
    var seen = {}, uniq = [];
    tags.forEach(function (x) { if (!seen[x]) { seen[x] = 1; uniq.push(x); } });
    var plat = platform || 'youtube';
    var titles = [t, t + ' 😂 | বাংলা কার্টুন গল্প', 'শেষে কী হলো? ' + t];
    if (plat === 'facebook') titles = [t + ' ❤️', t + ' — পুরোটা দেখুন!'];
    if (plat === 'tiktok') titles = [t + ' #fyp', t];
    return {
      titles: titles,
      desc: t + '\n\nআমাদের নিজের তৈরি বাংলা কার্টুন গল্প — পরিবারের সবাই মিলে দেখুন। '
        + 'ভালো লাগলে লাইক, কমেন্ট আর শেয়ার করুন, আর নতুন গল্প পেতে ফলো/সাবস্ক্রাইব করুন।\n\n'
        + uniq.slice(0, 8).map(function (x) { return '#' + x; }).join(' '),
      hashtags: uniq.map(function (x) { return '#' + x; }).join(' ')
    };
  }

  /* ---------- built-in AI matrix / help (used if library absent) ---------- */
  var BUILTIN_MATRIX = [
    { name: 'Edge TTS (বাংলা ভয়েস)', job: 'ভয়েসওভার', cost: 'ফ্রি', key: 'লাগবে না',
      note: 'Nabanita/Pradeep বাংলা কণ্ঠ; অনানুষ্ঠানিক এন্ডপয়েন্ট, মাঝে মাঝে ব্যর্থ হতে পারে।' },
    { name: 'Gemini (Google)', job: 'স্ক্রিপ্ট, SEO, ভয়েস', cost: 'ফ্রি টিয়ার (BYOK)', key: 'নিজের ফ্রি key',
      note: 'Google AI Studio থেকে ফ্রি key; ভয়েসের দৈনিক সীমা ছোট।' },
    { name: 'ElevenLabs', job: 'ভয়েস', cost: 'ফ্রি ক্রেডিট, তারপর PAID (BYOK)', key: 'নিজের key',
      note: 'ফ্রি প্ল্যানে বাণিজ্যিক লাইসেন্স নেই, কৃতিত্ব দিতে হয়।' },
    { name: 'Cartesia', job: 'ভয়েস', cost: 'ফ্রি ক্রেডিট, তারপর PAID (BYOK)', key: 'নিজের key',
      note: 'বাংলা (bn) সমর্থন আছে।' },
    { name: 'Fish Audio', job: 'ভয়েস', cost: 'ফ্রি টিয়ার, তারপর PAID (BYOK)', key: 'নিজের key',
      note: 'নিজের ওয়ার্কস্পেসের ভয়েস ব্যবহার হয়।' },
    { name: 'Google Flow', job: 'ছবি/ভিডিও', cost: 'ফ্রি', key: 'Google অ্যাকাউন্ট',
      note: 'গাইডেড হ্যান্ডঅফ — ছবি বানিয়ে অ্যাপে বসান।' },
    { name: 'Pollinations', job: 'ছবি', cost: 'ফ্রি', key: 'লাগবে না',
      note: 'মজার ধামাকায় ব্যবহার হয় না (নিয়ম অনুযায়ী Flow/Artistly)।' },
    { name: 'Cloudflare Workers AI', job: 'ছবি/টেক্সট', cost: 'ফ্রি টিয়ার (BYOK)', key: 'নিজের key',
      note: 'key যাচাই ডেস্কটপ অ্যাপে হয়, ব্রাউজারে নয়।' },
    { name: 'Together AI', job: 'ছবি', cost: 'PAID', key: 'নিজের key',
      note: 'PAID — ফ্রি নয়; ক্রেডিট কিনতে হয়।' },
    { name: 'Artistly (আপনার কেনা)', job: 'ছবি', cost: 'PAID (আপনার লাইসেন্স)', key: 'আপনার অ্যাকাউন্ট',
      note: 'গাইডেড হ্যান্ডঅফ; অফিসিয়াল পাবলিক API নেই।' }
  ];
  var BUILTIN_HELP = {
    whatsNew: [
      'প্রিসেট পিকার — এক ক্লিকে মাপ/স্টাইল/ভয়েস/ক্যাপশনসহ নতুন ভিডিও।',
      'গল্প লাইব্রেরি — রেডি গল্প, স্ক্রিপ্ট ও প্রম্পট এক ক্লিকে এডিটরে।',
      'হুবহু পেস্ট মোড — আপনার লেখা এক অক্ষরও বদলাবে না, দৃশ্যে ভাগ হবে।',
      'লাইন ধরে ভয়েস আবার বানানো, থাম্বনেইল মেকার, SRT ও টাইটেল জেনারেটর।',
      'API-key ভল্ট, কোন AI কোথায় — ম্যাট্রিক্স, PC ফোল্ডারে সেভ।'
    ],
    faq: [
      { q: 'প্রজেক্ট কোথায় থাকে?', a: 'এই ডিভাইসের এই ব্রাউজারেই (localStorage/IndexedDB)। কোথাও আপলোড হয় না। ব্রাউজারের ডেটা মুছলে প্রজেক্টও মুছবে — গুরুত্বপূর্ণ প্রজেক্ট PC ফোল্ডারে সেভ করে রাখুন।' },
      { q: 'API key কি নিরাপদ?', a: 'Key শুধু এই ব্রাউজারে থাকে, মাস্ক করে দেখানো হয়, আর শুধু সেই প্রোভাইডারের কাছেই পাঠানো হয় যার key। আমাদের কোনো সার্ভারে যায় না।' },
      { q: 'ভয়েস বানাতে টাকা লাগবে?', a: 'না — Edge বাংলা ভয়েস সম্পূর্ণ ফ্রি, key-ও লাগে না। Gemini-র ফ্রি টিয়ারও আছে।' },
      { q: 'অটোসেভ কি চালু আছে?', a: 'হ্যাঁ — লিখলেই কয়েক মুহূর্তে সেভ হয়; উপরে/কোণে “অটোসেভ হয়েছে” সময়সহ দেখা যায়।' }
    ],
    troubleshoot: [
      { q: 'ভয়েস বানানো ব্যর্থ হচ্ছে', a: 'ইন্টারনেট যাচাই করুন, তারপর আবার চেষ্টা করুন। Edge এন্ডপয়েন্ট মাঝে মাঝে সীমা দেয় — কিছুক্ষণ পরে বা Gemini ফ্রি key দিয়ে চেষ্টা করুন।' },
      { q: 'Key যাচাই ব্যর্থ', a: 'Key ঠিকমতো কপি হয়েছে কিনা দেখুন (আগে-পিছে স্পেস নয়)। Gemini হলে Google AI Studio-তে API সক্রিয় আছে কিনা দেখুন।' },
      { q: 'স্টোরেজ ভরে গেছে', a: 'হোমের “আমার প্রজেক্ট” থেকে পুরনো প্রজেক্ট মুছুন, বা PC ফোল্ডারে সেভ করে তারপর মুছুন।' },
      { q: 'PC ফোল্ডারে সেভ হচ্ছে না', a: 'এই সুবিধা Chrome/Edge-এ চলে। অন্য ব্রাউজারে ফাইলগুলো সাধারণ ডাউনলোড হিসেবে নামবে।' }
    ]
  };

  var api = {
    PRESETS: PRESETS, getPresets: getPresets, normalizePreset: normalizePreset,
    normalizeLibrary: normalizeLibrary, normalizeStory: normalizeStory,
    splitVerbatim: splitVerbatim, verbatimToScript: verbatimToScript,
    ideaToScript: ideaToScript, buildSrt: buildSrt, srtTime: srtTime,
    projectLines: projectLines, templateSeo: templateSeo,
    BUILTIN_MATRIX: BUILTIN_MATRIX, BUILTIN_HELP: BUILTIN_HELP, bnNum: bnNum
  };
  global.MunajatP44 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  /* ================= DOM layer ================= */
  function $(id) { return document.getElementById(id); }
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function uid(p) { return (p || 'p') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  var PATH = (global.location && global.location.pathname) || '';
  var BASE = /\/(cartoon-studio-2|magic-studio|munajat-easy-motion|motionz-pro)\//.test(PATH) ? '../' : '';
  var PAGE = /cartoon-studio-2/.test(PATH) ? 'cs2'
    : /magic-studio/.test(PATH) ? 'magic'
    : /munajat-easy-motion/.test(PATH) ? 'easy' : 'home';

  /* language: new UI BN/EN, synced with the existing munajat_app_lang
     framework (setAppLanguage in index.html) when present */
  var lang = 'bn';
  try { lang = localStorage.getItem('munajat_app_lang') === 'en' ? 'en' : 'bn'; } catch (e) {}
  var STR = {
    bn: { title: '🧰 Munajat ক্রিয়েটর টুলকিট', sub: 'প্রিসেট, গল্প লাইব্রেরি, পাবলিশ কিট, key ভল্ট — সব এক জায়গায়',
      presets: '🚀 প্রিসেট', library: '📚 গল্প লাইব্রেরি', paste: '✍️ নিজের লেখা', lines: '🎙️ লাইন ভয়েস',
      publish: '🖼️ পাবলিশ কিট', vault: '🔑 API-key ভল্ট', matrix: '🤖 কোন AI কোথায়', help: '❓ সাহায্য',
      saved: '✅ অটোসেভ হয়েছে', saving: '✏️ সেভ হচ্ছে…', ready: '💾 অটোসেভ চালু' },
    en: { title: '🧰 Munajat Creator Toolkit', sub: 'Presets, story library, publish kit, key vault — all in one place',
      presets: '🚀 Presets', library: '📚 Story Library', paste: '✍️ Your Text', lines: '🎙️ Line Voice',
      publish: '🖼️ Publish Kit', vault: '🔑 API-key Vault', matrix: '🤖 Which AI Where', help: '❓ Help',
      saved: '✅ Autosaved', saving: '✏️ Saving…', ready: '💾 Autosave on' }
  };
  function T(k) { return (STR[lang] && STR[lang][k]) || STR.bn[k] || k; }
  function setLang(next) {
    lang = next === 'en' ? 'en' : 'bn';
    try { localStorage.setItem('munajat_app_lang', lang); } catch (e) {}
    if (typeof global.setAppLanguage === 'function') {
      try { global.setAppLanguage(lang); } catch (e) {}
    }
    document.querySelectorAll('[data-p44-root]').forEach(function (r) { renderRoot(r); });
    paintAutosave();
  }

  /* autosave indicator */
  var autosaveState = { mode: 'ready', at: 0 };
  function paintAutosave() {
    var label = T(autosaveState.mode)
      + (autosaveState.mode === 'saved' && autosaveState.at
        ? ' ' + new Date(autosaveState.at).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'bn-BD',
            { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
    document.querySelectorAll('[data-p44-autosave]').forEach(function (el) {
      el.textContent = label;
      el.className = el.className.replace(/\b(ok|busy)\b/g, '').trim()
        + (autosaveState.mode === 'saved' ? ' ok' : autosaveState.mode === 'saving' ? ' busy' : '');
    });
  }
  function markSaving() { autosaveState = { mode: 'saving', at: 0 }; paintAutosave(); }
  function markSaved(at) { autosaveState = { mode: 'saved', at: at || Date.now() }; paintAutosave(); }
  api.markSaved = markSaved; api.markSaving = markSaving;

  function status(root, msg, kind) {
    var el = root && root.querySelector('[data-p44-status]');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'p44-status' + (kind ? ' ' + kind : '');
  }

  /* ---------- project creation in existing stores ---------- */
  var DEFAULT_CAST = [
    { name: 'রফিক', outfit: 'panjabi-topi', age: 'adult', skinKey: 'medium', hair: 'short', beard: false, glasses: false, cap: false, kind: 'human', color: '#0d9488', scale: 1 },
    { name: 'শিউলি', outfit: 'hijab', age: 'adult', skinKey: 'medium', hair: 'long', beard: false, glasses: false, cap: false, kind: 'human', color: '#db2777', scale: 1 },
    { name: 'টুনটুন', outfit: 'tshirt-pants', age: 'child', skinKey: 'medium', hair: 'short', beard: false, glasses: false, cap: false, kind: 'human', color: '#f59e0b', scale: 0.68 }
  ];
  function castFromNames(cast) {
    if (!cast || !cast.length) return JSON.parse(JSON.stringify(DEFAULT_CAST));
    return cast.map(function (c, i) {
      var base = JSON.parse(JSON.stringify(DEFAULT_CAST[i % DEFAULT_CAST.length]));
      Object.keys(c).forEach(function (k) { if (c[k] != null && c[k] !== '') base[k] = c[k]; });
      return base;
    });
  }
  function writeProject(store, proj, meta) {
    var idx = readJSON(store.index, []);
    if (!Array.isArray(idx)) idx = [];
    idx = idx.filter(function (m) { return m && m.id !== proj.id; });
    idx.unshift(meta);
    localStorage.setItem(store.prefix + proj.id, JSON.stringify(proj));
    localStorage.setItem(store.index, JSON.stringify(idx));
    localStorage.setItem(store.current, proj.id);
  }
  function createCs2Project(seed) {
    seed = seed || {};
    var now = Date.now();
    var proj = {
      id: uid('p'), name: seed.name || 'নতুন কার্টুন ভিডিও',
      created: now, updated: now,
      title: seed.title || '', style: seed.style || 'deshi-family', visualStyle: '',
      format: seed.format || '9:16', length: seed.length || 45,
      dialect: seed.dialect || 'sohoj-bangla', idea: seed.idea || '',
      script: seed.script || '', cast: castFromNames(seed.cast),
      scenes: Array.isArray(seed.scenes) ? seed.scenes : [],
      voice: { source: '', engine: seed.engine || 'edge', voiceId: seed.voiceId || '' },
      music: { track: seed.music || 'shanto-pad', voiceVol: 100, musicVol: 25, duck: true },
      watermark: '', subtitles: seed.subtitles !== false,
      wordCaption: { on: seed.subtitles !== false, preset: seed.caption || 'karaoke' },
      brandKitId: '',
      render: { format: seed.format || '9:16', res: '1080', fps: '30' },
      thumb: { size: '1280x720', bgMode: 'scene', bgColor: '#7c3aed', sceneIdx: 0,
        text1: seed.title || seed.name || '', text2: '', highlight: '',
        template: 'bold-bottom', fontScale: 100, textColor: '#fde047',
        outlineColor: '#020617', shadow: true, chars: [] },
      seo: { platform: 'youtube', lang: 'bangla', title: '', desc: '', tags: '' }
    };
    writeProject({ index: 'munajat-cs2-projects', prefix: 'munajat-cs2-project-',
      current: 'munajat-cs2-current' }, proj,
      { id: proj.id, name: proj.name, created: now, updated: now, scenes: 0, format: proj.format });
    return proj;
  }
  function createMagicProject(seed) {
    seed = seed || {};
    var now = Date.now();
    var proj = {
      id: uid('p'), name: seed.name || 'নতুন ম্যাজিক ভিডিও',
      created: now, updated: now, template: seed.template || 'family-fun',
      title: seed.title || '', topic: seed.idea || seed.topic || '',
      format: seed.format || '9:16', length: seed.length || 45,
      dialect: seed.dialect || 'sohoj-bangla', style: seed.style || 'deshi-family',
      visualStyle: '', script: seed.script || '', splitMode: 'auto',
      cast: castFromNames(seed.cast), scenes: [],
      voice: { source: '', engine: seed.engine || 'edge', voiceId: '' },
      music: { track: seed.music || 'shanto-pad', voiceVol: 100, musicVol: 25, duck: true },
      watermark: '', subtitles: seed.subtitles !== false,
      wordCaption: { on: seed.subtitles !== false, preset: seed.caption || 'karaoke' },
      brandKitId: '', render: { format: seed.format || '9:16', res: '1080', fps: '30' },
      thumb: { size: '1280x720', text: '', text1: seed.title || seed.name || '', text2: '',
        highlight: '', template: 'bold-bottom', fontScale: 100, textColor: '#fde047',
        outlineColor: '#020617', shadow: true, bgMode: 'scene', bgColor: '#7c3aed',
        bgGradient: 'violet-teal', sceneIdx: 0, chars: [], textPos: null },
      kit: { title: '', desc: '', tags: '', caption: '' }
    };
    writeProject({ index: 'munajat-magic-projects', prefix: 'munajat-magic-project-',
      current: 'munajat-magic-current' }, proj,
      { id: proj.id, name: proj.name, created: now, updated: now, scenes: 0,
        format: proj.format, template: proj.template });
    return proj;
  }
  function openProject(app, id) {
    var url = app === 'magic'
      ? BASE + 'magic-studio/magic-studio.html?project=' + encodeURIComponent(id)
      : BASE + 'cartoon-studio-2/cartoon-studio-2.html?project=' + encodeURIComponent(id);
    global.location.href = url;
  }
  function listAllProjects() {
    var out = [];
    [['cs2', 'munajat-cs2-projects', 'munajat-cs2-project-', 'কার্টুন স্টুডিও ২'],
     ['magic', 'munajat-magic-projects', 'munajat-magic-project-', 'ম্যাজিক স্টুডিও']]
    .forEach(function (cfg) {
      asArray(readJSON(cfg[1], [])).forEach(function (m) {
        if (m && m.id) out.push({ app: cfg[0], id: m.id, name: m.name || 'নামহীন',
          appLabel: cfg[3], prefix: cfg[2], updated: m.updated || 0 });
      });
    });
    return out.sort(function (a, b) { return b.updated - a.updated; });
  }
  function loadProject(app, id) {
    var prefix = app === 'magic' ? 'munajat-magic-project-' : 'munajat-cs2-project-';
    return readJSON(prefix + id, null);
  }
  function currentProject() {
    if (PAGE === 'cs2' && global.CartoonStudio2) return { app: 'cs2', proj: global.CartoonStudio2.getProject() };
    if (PAGE === 'magic' && global.MagicStudio) return { app: 'magic', proj: global.MagicStudio.getProject() };
    var list = listAllProjects();
    if (!list.length) return { app: 'cs2', proj: null };
    return { app: list[0].app, proj: loadProject(list[0].app, list[0].id) };
  }

  /* ---------- download + PC folder (File System Access) ---------- */
  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function safeName(s, fallback) {
    var n = String(s || '').trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
    return n || fallback;
  }
  /* files: [{name, blob}] — real folder write when supported, honest
     fallback to normal downloads otherwise. Resolves 'folder'|'download'. */
  function saveToPcFolder(files) {
    if (typeof global.showDirectoryPicker !== 'function') {
      files.forEach(function (f, i) {
        setTimeout(function () { downloadBlob(f.blob, f.name); }, i * 350);
      });
      return Promise.resolve('download');
    }
    return global.showDirectoryPicker({ mode: 'readwrite' }).then(function (dir) {
      var chain = Promise.resolve();
      files.forEach(function (f) {
        chain = chain.then(function () {
          return dir.getFileHandle(f.name, { create: true })
            .then(function (fh) { return fh.createWritable(); })
            .then(function (w) { return w.write(f.blob).then(function () { return w.close(); }); });
        });
      });
      return chain.then(function () { return 'folder'; });
    });
  }
  api.saveToPcFolder = saveToPcFolder;
  api.createCs2Project = createCs2Project;
  api.createMagicProject = createMagicProject;

  /* ---------- Gemini text (BYOK, same pattern as CS2/Magic) ---------- */
  function geminiText(prompt) {
    var TTS = global.MunajatTTS;
    if (!TTS || !TTS.withKeyFailover) return Promise.reject(new Error('ভয়েস/key ইঞ্জিন লোড হয়নি।'));
    var models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
    return TTS.withKeyFailover('gemini', null, function (entry) {
      var chain = Promise.reject(new Error('শুরু'));
      models.forEach(function (model) {
        chain = chain.catch(function (prev) {
          if (prev && [401, 402, 429].indexOf(prev.status) >= 0) throw prev;
          return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model
            + ':generateContent?key=' + encodeURIComponent(entry.key), {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.8, maxOutputTokens: 4096 } })
          }).then(function (r) {
            if (!r.ok) {
              var err = new Error('Gemini (' + r.status + ')'); err.status = r.status; throw err;
            }
            return r.json();
          }).then(function (j) {
            var parts = (j.candidates && j.candidates[0] && j.candidates[0].content
              && j.candidates[0].content.parts) || [];
            var txt = parts.map(function (p) { return p.text || ''; }).join('');
            if (!txt.trim()) throw new Error('Gemini খালি উত্তর দিয়েছে।');
            return txt;
          });
        });
      });
      return chain;
    }, 'Gemini key দেওয়া হয়নি — নিচের API-key ভল্টে নিজের ফ্রি key বসান।');
  }
  function hasGeminiKey() {
    var TTS = global.MunajatTTS;
    try { return !!(TTS && TTS.getGeminiKey && TTS.getGeminiKey()); } catch (e) { return false; }
  }

  /* ================= sections ================= */
  function lib() { return normalizeLibrary(global.MUNAJAT44 || null); }
  function cs2FallbackStories() {
    var list = (global.CS2Data && global.CS2Data.STORIES) || [];
    return list.map(function (s, i) { return normalizeStory(s, i, 'stories'); }).filter(Boolean);
  }

  function sectionPresets(root) {
    var presets = lib().presets;
    return '<div class="p44-panel"><h4>🚀 এক ক্লিকে নতুন ভিডিও — সেটআপ প্রিসেট</h4>'
      + '<p class="p44-note">প্রিসেটে চাপ দিলেই মাপ, স্টাইল, ভয়েস ইঞ্জিন আর ক্যাপশন বসানো নতুন প্রজেক্ট খুলবে। পরে সব বদলানো যাবে।</p>'
      + '<div class="p44-grid">' + presets.map(function (p) {
          return '<button type="button" class="p44-card" data-p44-preset="' + esc(p.id) + '">'
            + '<span class="p44-ico" aria-hidden="true">' + esc(p.icon) + '</span>'
            + '<b>' + esc(lang === 'en' && p.nameEn ? p.nameEn : p.name) + '</b>'
            + '<span>' + esc(p.desc) + '</span>'
            + '<span class="p44-pills"><span class="p44-pill">' + esc(p.format) + '</span>'
            + '<span class="p44-pill">' + esc(p.style) + '</span>'
            + '<span class="p44-pill">' + esc(p.engine === 'edge' ? 'Edge ভয়েস (ফ্রি)' : p.engine) + '</span>'
            + '<span class="p44-pill">ক্যাপশন: ' + esc(p.caption) + '</span></span></button>';
        }).join('') + '</div></div>';
  }
  function applyPreset(id, root) {
    var p = lib().presets.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    try {
      var seed = { name: p.name + ' — নতুন ভিডিও', title: '', format: p.format,
        style: p.style, dialect: p.dialect, length: p.length, engine: p.engine,
        caption: p.caption, music: p.music, template: p.template };
      var proj = p.app === 'magic' ? createMagicProject(seed) : createCs2Project(seed);
      markSaved();
      status(root, '✅ প্রিসেট বসেছে — এডিটর খুলছে…', 'ok');
      openProject(p.app, proj.id);
    } catch (e) {
      status(root, '❌ প্রজেক্ট বানানো যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে। পুরনো প্রজেক্ট মুছুন।', 'err');
    }
  }

  var LIB_TABS = [
    { id: 'stories', label: '📖 রেডি গল্প' }, { id: 'scripts', label: '📜 স্ক্রিপ্ট' },
    { id: 'prompts', label: '💡 প্রম্পট' }, { id: 'examples', label: '🌟 উদাহরণ' }
  ];
  function sectionLibrary(root) {
    var L = lib();
    var counts = { stories: L.stories.length || cs2FallbackStories().length,
      scripts: L.scripts.length, prompts: L.prompts.length, examples: L.examples.length };
    var tab = root._p44LibTab || 'stories';
    var items = tab === 'stories' && !L.stories.length ? cs2FallbackStories() : (L[tab] || []);
    var q = (root._p44LibQ || '').toLowerCase();
    var shown = items.filter(function (s) {
      return !q || (s.title + ' ' + s.cat + ' ' + s.desc).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 60);
    return '<div class="p44-panel"><h4>📚 গল্প লাইব্রেরি</h4>'
      + '<p class="p44-note">' + (L.hasLibrary
          ? 'লাইব্রেরি থেকে এক ক্লিকে এডিটরে লোড করুন — স্ক্রিপ্ট, মাপ ও স্টাইল বসে যাবে।'
          : 'রেডি গল্পগুলো দেখাচ্ছি। (সম্পূর্ণ লাইব্রেরি ফাইল লোড হলে স্ক্রিপ্ট/প্রম্পট/উদাহরণও এখানে আসবে।)')
      + '</p>'
      + '<div class="p44-row">' + LIB_TABS.map(function (t) {
          return '<button type="button" class="p44-btn sm' + (tab === t.id ? ' primary' : '')
            + '" data-p44-libtab="' + t.id + '">' + t.label + ' (' + bnNum(counts[t.id]) + ')</button>';
        }).join('')
      + '<input type="search" data-p44-libq placeholder="🔎 খুঁজুন…" value="' + esc(root._p44LibQ || '')
      + '" aria-label="লাইব্রেরিতে খুঁজুন"></div>'
      + (shown.length ? '<div class="p44-grid">' + shown.map(function (s) {
          return '<div class="p44-card"><b>' + esc(s.title) + '</b>'
            + (s.desc ? '<span>' + esc(s.desc) + '</span>' : '')
            + '<span class="p44-pills">'
            + (s.cat ? '<span class="p44-pill">' + esc(s.cat) + '</span>' : '')
            + '<span class="p44-pill">' + esc(s.format) + '</span>'
            + (s.length ? '<span class="p44-pill">প্রায় ' + bnNum(s.length) + ' সেকেন্ড</span>' : '')
            + '</span>'
            + '<span class="p44-row" style="margin:0">'
            + (tab === 'prompts'
              ? '<button type="button" class="p44-btn primary sm" data-p44-copy="' + esc(tab + ':' + s.id)
                + '">📋 প্রম্পট কপি করুন</button>'
              : '<button type="button" class="p44-btn primary sm" data-p44-load="' + esc(tab + ':' + s.id)
                + '">🎬 এডিটরে লোড করুন</button>')
            + '<button type="button" class="p44-btn sm" data-p44-view="' + esc(tab + ':' + s.id)
            + '">👁️ দেখুন</button></span></div>';
        }).join('') + '</div>'
        : '<p class="p44-note">এই বিভাগে এখনো কিছু নেই / খোঁজে মেলেনি।</p>')
      + '<div data-p44-libview></div></div>';
  }
  function findLibItem(ref) {
    var parts = String(ref).split(':');
    var tab = parts[0], id = parts.slice(1).join(':');
    var L = lib();
    var items = tab === 'stories' && !L.stories.length ? cs2FallbackStories() : (L[tab] || []);
    return items.filter(function (s) { return s.id === id; })[0] || null;
  }
  function loadLibItem(ref, root) {
    var s = findLibItem(ref);
    if (!s) { status(root, 'আইটেমটি পাওয়া যায়নি।', 'err'); return; }
    try {
      var script = s.script;
      var scenes = null;
      if (s.scenes && s.scenes.length) {
        var castNames = (s.cast || []).map(function (c) { return c.name; });
        scenes = s.scenes.map(function (sc) {
          var dialogue = (sc.dialogue || []).map(function (d) {
            return { speaker: d.speaker || 'কথক', text: d.text || '' };
          });
          var speakers = [];
          dialogue.forEach(function (d) {
            if (speakers.indexOf(d.speaker) < 0) speakers.push(d.speaker);
          });
          var chars = dialogue.reduce(function (a, d) { return a + d.text.length; }, 0)
            + String(sc.narration || '').length;
          return {
            duration: Math.max(2.5, Math.min(9, chars / 11 || 4)),
            set: sc.set || 'village-home-exterior', timeOfDay: 'day',
            camera: sc.camera || 'zoom-in',
            characters: (speakers.length ? speakers : castNames.slice(0, 2)).slice(0, 5)
              .map(function (name, i, arr) {
                var base = castFromNames([{ name: name }])[0];
                base.x = arr.length <= 1 ? 0.5 : 0.22 + 0.56 * i / Math.max(1, arr.length - 1);
                base.flip = i % 2 === 1;
                base.expression = 'neutral'; base.action = 'idle'; base.pose = 'stand';
                return base;
              }),
            dialogue: dialogue, narration: sc.narration || '',
            subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1,
            captionBg: true, sfx: ''
          };
        });
      }
      /* prompts/examples without a full script become the idea/topic */
      var proj = createCs2Project({
        name: s.title, title: s.title, format: s.format,
        style: s.style || 'deshi-family', dialect: s.dialect || 'sohoj-bangla',
        length: s.length || 45, script: script, idea: script ? '' : s.title,
        cast: s.cast, scenes: scenes
      });
      markSaved();
      status(root, '✅ “' + s.title + '” লোড হয়েছে — এডিটর খুলছে…', 'ok');
      openProject('cs2', proj.id);
    } catch (e) {
      status(root, '❌ লোড করা যায়নি — স্টোরেজ ভরে গেছে।', 'err');
    }
  }

  function sectionPaste(root) {
    return '<div class="p44-panel"><h4>✍️ নিজের লেখা — হুবহু পেস্ট / এক লাইনের আইডিয়া</h4>'
      + '<p class="p44-note"><b>হুবহু মোড:</b> আপনার লেখা এক অক্ষরও বদলাবে না — শুধু ফাঁকা লাইন ধরে দৃশ্যে ভাগ হবে, '
      + '“নাম: কথা” লাইন সংলাপ হবে। <b>এক লাইন মোড:</b> এক লাইনের আইডিয়া থেকে ৫ দৃশ্যের খসড়া স্ক্রিপ্ট বানাবে'
      + (hasGeminiKey() ? ' (Gemini key আছে — AI দিয়েও বানাতে পারবেন)' : ' (Gemini key বসালে AI দিয়েও বানানো যাবে)') + '।</p>'
      + '<div class="p44-row"><label>শিরোনাম <input type="text" data-p44-paste-title '
      + 'placeholder="ভিডিওর নাম…" style="min-width:14rem"></label>'
      + '<label>মাপ <select data-p44-paste-format><option>9:16</option><option>16:9</option>'
      + '<option>1:1</option><option>4:5</option></select></label></div>'
      + '<textarea data-p44-paste-text placeholder="এখানে পুরো গল্প/স্ক্রিপ্ট পেস্ট করুন, অথবা এক লাইনের আইডিয়া লিখুন…"></textarea>'
      + '<div class="p44-row">'
      + '<button type="button" class="p44-btn primary" data-p44-verbatim>📋 হুবহু লেখা দিয়ে ভিডিও বানান</button>'
      + '<button type="button" class="p44-btn" data-p44-idea>💡 এক লাইন থেকে খসড়া বানান</button>'
      + '<button type="button" class="p44-btn" data-p44-idea-ai' + (hasGeminiKey() ? '' : ' disabled title="আগে API-key ভল্টে Gemini key বসান"')
      + '>🤖 AI দিয়ে স্ক্রিপ্ট (Gemini BYOK)</button>'
      + '<button type="button" class="p44-btn" data-p44-paste-preview>👁️ দৃশ্য ভাগ দেখুন</button></div>'
      + '<div data-p44-paste-out></div></div>';
  }
  function pasteSeed(root, script) {
    return {
      name: (root.querySelector('[data-p44-paste-title]').value || '').trim() || 'আমার গল্প',
      title: (root.querySelector('[data-p44-paste-title]').value || '').trim(),
      format: root.querySelector('[data-p44-paste-format]').value,
      script: script
    };
  }
  function wirePaste(root) {
    var text = function () { return root.querySelector('[data-p44-paste-text]').value; };
    root.querySelector('[data-p44-verbatim]').addEventListener('click', function () {
      if (!text().trim()) { status(root, 'আগে লেখা পেস্ট করুন।', 'err'); return; }
      try {
        var proj = createCs2Project(pasteSeed(root, verbatimToScript(text())));
        markSaved(); openProject('cs2', proj.id);
      } catch (e) { status(root, '❌ স্টোরেজ ভরে গেছে।', 'err'); }
    });
    root.querySelector('[data-p44-idea]').addEventListener('click', function () {
      var idea = text().trim().split('\n')[0];
      if (!idea) { status(root, 'আগে এক লাইনের আইডিয়া লিখুন।', 'err'); return; }
      try {
        var seed = pasteSeed(root, ideaToScript(idea));
        if (!seed.title) { seed.title = idea.slice(0, 60); seed.name = seed.title; }
        seed.idea = idea;
        var proj = createCs2Project(seed);
        markSaved(); openProject('cs2', proj.id);
      } catch (e) { status(root, '❌ স্টোরেজ ভরে গেছে।', 'err'); }
    });
    var aiBtn = root.querySelector('[data-p44-idea-ai]');
    if (aiBtn && !aiBtn.disabled) aiBtn.addEventListener('click', function () {
      var idea = text().trim();
      if (!idea) { status(root, 'আগে আইডিয়া/গল্পের লেখা দিন।', 'err'); return; }
      aiBtn.disabled = true;
      status(root, '🤖 Gemini দিয়ে স্ক্রিপ্ট বানানো হচ্ছে…', 'busy');
      var prompt = 'তুমি বাংলা কার্টুন গল্পের স্ক্রিপ্ট লেখক। নিচের আইডিয়া থেকে ৫-৭ দৃশ্যের '
        + 'মজার, পরিষ্কার পারিবারিক বাংলা কার্টুন স্ক্রিপ্ট বানাও। চরিত্র: রফিক, শিউলি, টুনটুন, কথক।\n'
        + 'ঠিক এই ফরম্যাটে লেখো, অন্য কিছু নয়:\n[দৃশ্য: জায়গার বর্ণনা]\nকথক: বর্ণনা\n'
        + '[চরিত্র: রফিক] সংলাপ\n\nআইডিয়া: ' + idea;
      geminiText(prompt).then(function (script) {
        var seed = pasteSeed(root, script.trim());
        if (!seed.title) { seed.title = idea.split('\n')[0].slice(0, 60); seed.name = seed.title; }
        seed.idea = idea;
        var proj = createCs2Project(seed);
        markSaved(); openProject('cs2', proj.id);
      }).catch(function (e) {
        aiBtn.disabled = false;
        status(root, '❌ ' + e.message, 'err');
      });
    });
    root.querySelector('[data-p44-paste-preview]').addEventListener('click', function () {
      var scenes = splitVerbatim(text());
      var out = root.querySelector('[data-p44-paste-out]');
      out.innerHTML = scenes.length
        ? '<p class="p44-note">মোট ' + bnNum(scenes.length) + 'টি দৃশ্য হবে:</p>'
          + scenes.map(function (sc, i) {
              return '<details><summary>দৃশ্য ' + bnNum(i + 1)
                + (sc.desc ? ' — ' + esc(sc.desc) : '') + ' (' + bnNum(sc.lines.length) + ' লাইন)</summary>'
                + '<div>' + sc.lines.map(esc).join('<br>') + '</div></details>';
            }).join('')
        : '<p class="p44-note">আগে লেখা পেস্ট করুন।</p>';
    });
  }

  /* ---------- per-line voice regeneration ---------- */
  var EMOTIONS = [
    { id: '', label: 'স্বাভাবিক', gemini: '', pitch: 0, rate: 0 },
    { id: 'happy', label: '😊 খুশি', gemini: '[খুশি ও উৎসাহী ভঙ্গিতে বলো] ', pitch: 6, rate: 4 },
    { id: 'sad', label: '😢 দুঃখী', gemini: '[দুঃখী, ধীর ভঙ্গিতে বলো] ', pitch: -6, rate: -10 },
    { id: 'angry', label: '😠 রাগী', gemini: '[রাগী ভঙ্গিতে বলো] ', pitch: -2, rate: 6 },
    { id: 'surprised', label: '😲 অবাক', gemini: '[অবাক হয়ে বলো] ', pitch: 10, rate: 2 },
    { id: 'calm', label: '😌 শান্ত', gemini: '[শান্ত, নরম ভঙ্গিতে বলো] ', pitch: -2, rate: -6 },
    { id: 'excited', label: '🤩 উত্তেজিত', gemini: '[খুব উত্তেজিত ভঙ্গিতে বলো] ', pitch: 8, rate: 10 }
  ];
  function engineReady(engine) {
    var TTS = global.MunajatTTS;
    if (!TTS) return { ok: false, why: 'ভয়েস ইঞ্জিন (tts.js) এই পেজে লোড হয়নি।' };
    if (engine === 'edge') return { ok: true };
    var key = '';
    try {
      key = engine === 'gemini' ? TTS.getGeminiKey()
        : engine === 'elevenlabs' ? TTS.getElevenKey()
        : engine === 'cartesia' ? TTS.getCartesiaKey() : TTS.getFishKey();
    } catch (e) {}
    return key ? { ok: true }
      : { ok: false, why: 'এই ইঞ্জিনের key বসানো নেই — API-key ভল্টে নিজের key বসান, অথবা ফ্রি Edge ভয়েস বাছুন।' };
  }
  function sectionLines(root) {
    var cur = currentProject();
    var lines = cur.proj ? projectLines(cur.proj) : [];
    var TTS = global.MunajatTTS;
    var edgeOpts = (TTS && TTS.EDGE_PRESETS || []).map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.label) + '</option>';
    }).join('');
    var gemOpts = (TTS && TTS.GEMINI_VOICES || []).map(function (v) {
      var name = typeof v === 'string' ? v : (v.id || v.name || '');
      return '<option value="' + esc(name) + '">' + esc(name) + '</option>';
    }).join('');
    return '<div class="p44-panel"><h4>🎙️ লাইন ধরে ভয়েস আবার বানান</h4>'
      + '<p class="p44-note">'
      + (cur.proj ? 'প্রজেক্ট: <b>' + esc(cur.proj.name || 'নামহীন') + '</b> — ' + bnNum(lines.length) + 'টি লাইন। '
        : 'কোনো প্রজেক্ট পাওয়া যায়নি — আগে প্রিসেট/গল্প দিয়ে প্রজেক্ট বানান। ')
      + 'একটি লাইন বেছে আবেগ ও গতি দিয়ে শুধু সেই লাইনটাই আবার বানান, শুনুন ও ডাউনলোড করুন। '
      + 'সৎ কথা: এই অডিও মূল ভয়েস ট্র্যাকে নিজে থেকে বসে না — ডাউনলোড করে এডিটরে বসাতে হবে।</p>'
      + '<div class="p44-row"><label>ইঞ্জিন <select data-p44-line-engine>'
      + '<option value="edge">Edge বাংলা (ফ্রি, key লাগে না)</option>'
      + '<option value="gemini">Gemini (ফ্রি টিয়ার, BYOK)</option>'
      + '<option value="elevenlabs">ElevenLabs (BYOK)</option>'
      + '<option value="cartesia">Cartesia (BYOK)</option>'
      + '<option value="fish">Fish Audio (BYOK)</option></select></label>'
      + '<label data-p44-voice-edge>ভয়েস <select data-p44-edge-voice>' + edgeOpts + '</select></label>'
      + '<label data-p44-voice-gemini hidden>ভয়েস <select data-p44-gemini-voice>' + gemOpts + '</select></label>'
      + '<label data-p44-voice-id hidden>Voice ID <input type="text" data-p44-voice-id-input '
      + 'placeholder="ভয়েস তালিকা থেকে ID বসান" style="min-width:13rem"></label>'
      + '<label>আবেগ <select data-p44-emotion>'
      + EMOTIONS.map(function (e) { return '<option value="' + e.id + '">' + e.label + '</option>'; }).join('')
      + '</select></label>'
      + '<label>গতি <input type="range" data-p44-speed min="70" max="130" value="100" step="5"> '
      + '<span data-p44-speed-val>১০০%</span></label>'
      + '<button type="button" class="p44-btn sm" data-p44-lines-refresh>🔄 লাইন তালিকা নবায়ন</button></div>'
      + '<div data-p44-line-list>'
      + (lines.length ? lines.map(function (l, i) {
          return '<div class="p44-line"><span class="p44-speaker">' + bnNum(i + 1) + '. '
            + esc(l.speaker || 'কথক') + '</span>'
            + '<textarea data-p44-line-text="' + i + '">' + esc(l.text) + '</textarea>'
            + '<button type="button" class="p44-btn primary sm" data-p44-regen="' + i + '">🔁 এই লাইন বানান</button>'
            + '<span data-p44-line-out="' + i + '" style="flex:1 1 100%"></span></div>';
        }).join('')
        : '<p class="p44-note">এই প্রজেক্টে এখনো সংলাপ নেই — স্ক্রিপ্ট লিখে দৃশ্য বানালে লাইনগুলো এখানে আসবে।</p>')
      + '</div></div>';
  }
  function regenLine(root, idx, btn) {
    var TTS = global.MunajatTTS;
    var engine = root.querySelector('[data-p44-line-engine]').value;
    var ready = engineReady(engine);
    var out = root.querySelector('[data-p44-line-out="' + idx + '"]');
    if (!ready.ok) { status(root, '⚠️ ' + ready.why, 'err'); return; }
    var text = root.querySelector('[data-p44-line-text="' + idx + '"]').value.trim();
    if (!text) { status(root, 'লাইনটি খালি।', 'err'); return; }
    var emo = EMOTIONS.filter(function (e) {
      return e.id === root.querySelector('[data-p44-emotion]').value;
    })[0] || EMOTIONS[0];
    var speed = parseInt(root.querySelector('[data-p44-speed]').value, 10) / 100;
    btn.disabled = true;
    status(root, '🎙️ লাইন ' + bnNum(idx + 1) + ' বানানো হচ্ছে…', 'busy');
    var job;
    if (engine === 'edge') {
      var preset = (TTS.EDGE_PRESETS || []).filter(function (p) {
        return p.id === root.querySelector('[data-p44-edge-voice]').value;
      })[0] || (TTS.EDGE_PRESETS || [])[0];
      var ratePct = Math.round((speed - 1) * 100) + emo.rate;
      job = TTS.edgeTtsMp3({ text: text, voice: preset.voice,
        pitch: (emo.pitch >= 0 ? '+' : '') + emo.pitch + 'Hz',
        rate: (ratePct >= 0 ? '+' : '') + ratePct + '%' });
    } else if (engine === 'gemini') {
      job = TTS.geminiTtsWav({ text: emo.gemini + text,
        voice: root.querySelector('[data-p44-gemini-voice]').value,
        apiKey: TTS.getGeminiKey() });
    } else {
      var voiceId = root.querySelector('[data-p44-voice-id-input]').value.trim();
      if (!voiceId) {
        btn.disabled = false;
        status(root, '⚠️ আগে Voice ID বসান (Voice ধাপে “ভয়েস তালিকা আনুন” থেকে পাবেন)।', 'err');
        return;
      }
      var makers = { elevenlabs: TTS.elevenLabsTtsMp3, cartesia: TTS.cartesiaTtsMp3, fish: TTS.fishTtsMp3 };
      job = makers[engine]({ text: text, voiceId: voiceId, speed: speed });
    }
    job.then(function (blob) {
      btn.disabled = false;
      var url = URL.createObjectURL(blob);
      var ext = blob.type.indexOf('wav') >= 0 ? 'wav' : 'mp3';
      out.innerHTML = '<audio controls autoplay src="' + url + '"></audio>'
        + '<span class="p44-row"><a class="p44-btn sm" download="line-' + (idx + 1) + '.' + ext
        + '" href="' + url + '">⬇ লাইন ' + bnNum(idx + 1) + ' ডাউনলোড</a></span>';
      var audio = out.querySelector('audio');
      if (audio && engine !== 'edge') audio.playbackRate = speed;
      status(root, '✅ লাইন ' + bnNum(idx + 1) + ' তৈরি — শুনে দেখুন।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      status(root, '❌ ' + e.message, 'err');
    });
  }
  function wireLines(root) {
    var eng = root.querySelector('[data-p44-line-engine]');
    if (!eng) return;
    eng.addEventListener('change', function () {
      root.querySelector('[data-p44-voice-edge]').hidden = eng.value !== 'edge';
      root.querySelector('[data-p44-voice-gemini]').hidden = eng.value !== 'gemini';
      root.querySelector('[data-p44-voice-id]').hidden =
        ['elevenlabs', 'cartesia', 'fish'].indexOf(eng.value) < 0;
      var ready = engineReady(eng.value);
      if (!ready.ok) status(root, '⚠️ ' + ready.why, 'err');
      else status(root, '', '');
    });
    var speed = root.querySelector('[data-p44-speed]');
    speed.addEventListener('input', function () {
      root.querySelector('[data-p44-speed-val]').textContent = bnNum(speed.value) + '%';
    });
    root.querySelector('[data-p44-lines-refresh]').addEventListener('click', function () {
      renderRoot(root, 'lines');
    });
    root.querySelectorAll('[data-p44-regen]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        regenLine(root, parseInt(btn.getAttribute('data-p44-regen'), 10), btn);
      });
    });
  }

  /* ---------- publish kit: thumbnail + SRT + SEO + PC folder ---------- */
  var THUMB_BGS = [
    { id: 'violet-teal', label: 'বেগুনি-সবুজ', a: '#4c1d95', b: '#0f766e' },
    { id: 'sunset', label: 'সূর্যাস্ত', a: '#7c2d12', b: '#f59e0b' },
    { id: 'night', label: 'রাতের আকাশ', a: '#020617', b: '#1e3a5f' },
    { id: 'rose', label: 'গোলাপি', a: '#831843', b: '#ec4899' },
    { id: 'green', label: 'সবুজ মাঠ', a: '#14532d', b: '#22c55e' },
    { id: 'ocean', label: 'সমুদ্র', a: '#082f49', b: '#06b6d4' }
  ];
  function sectionPublish(root) {
    var projects = listAllProjects();
    var cur = currentProject();
    var curKey = cur.proj ? cur.app + ':' + cur.proj.id : '';
    return '<div class="p44-panel"><h4>🖼️ পাবলিশ কিট — থাম্বনেইল, SRT, টাইটেল</h4>'
      + '<p class="p44-note">থাম্বনেইল 1280×720 PNG, দৃশ্য/সংলাপ থেকে SRT সাবটাইটেল, আর টাইটেল-বর্ণনা-হ্যাশট্যাগ — '
      + 'সব একসাথে PC ফোল্ডারেও সেভ করা যাবে। (Cartoon Studio 2 / Magic-এর নিজের থাম্বনেইল ধাপও আগের মতোই আছে।)</p>'
      + '<div class="p44-row"><label>প্রজেক্ট <select data-p44-pub-project>'
      + (projects.length ? projects.map(function (p) {
          var k = p.app + ':' + p.id;
          return '<option value="' + esc(k) + '"' + (k === curKey ? ' selected' : '') + '>'
            + esc(p.appLabel) + ' — ' + esc(p.name) + '</option>';
        }).join('') : '<option value="">কোনো প্রজেক্ট নেই</option>')
      + '</select></label>'
      + '<label>প্ল্যাটফর্ম <select data-p44-pub-platform><option value="youtube">YouTube</option>'
      + '<option value="facebook">Facebook</option><option value="tiktok">TikTok/Reels</option></select></label></div>'
      + '<div class="p44-row"><label>থাম্বনেইল শিরোনাম <input type="text" data-p44-thumb-title '
      + 'style="min-width:16rem" value="' + esc(cur.proj ? (cur.proj.title || cur.proj.name || '') : '') + '"></label>'
      + '<label>ছোট লেখা <input type="text" data-p44-thumb-sub placeholder="যেমন: শেষে কী হলো?"></label>'
      + '<label>পটভূমি <select data-p44-thumb-bg>'
      + THUMB_BGS.map(function (b) { return '<option value="' + b.id + '">' + b.label + '</option>'; }).join('')
      + '</select></label>'
      + '<label>চরিত্র/আইকন <select data-p44-thumb-icon><option>🎬</option><option>😂</option>'
      + '<option>🧒</option><option>🕌</option><option>🌙</option><option>🐱</option><option>📚</option>'
      + '<option>🛍️</option></select></label>'
      + '<label>নিজের ছবি <input type="file" accept="image/*" data-p44-thumb-img></label></div>'
      + '<canvas class="p44-thumb" data-p44-thumb-canvas width="1280" height="720" '
      + 'aria-label="থাম্বনেইল প্রিভিউ 1280x720"></canvas>'
      + '<div class="p44-row">'
      + '<button type="button" class="p44-btn primary" data-p44-thumb-dl>⬇ থাম্বনেইল PNG</button>'
      + '<button type="button" class="p44-btn" data-p44-srt-dl>⬇ SRT সাবটাইটেল</button>'
      + '<button type="button" class="p44-btn" data-p44-seo>✍️ টাইটেল/বর্ণনা বানান</button>'
      + '<button type="button" class="p44-btn" data-p44-seo-ai' + (hasGeminiKey() ? '' : ' disabled title="আগে API-key ভল্টে Gemini key বসান"')
      + '>🤖 AI দিয়ে (Gemini BYOK)</button>'
      + '<button type="button" class="p44-btn" data-p44-pc-save>🗂️ PC ফোল্ডারে সব সেভ করুন</button></div>'
      + '<div data-p44-seo-out></div></div>';
  }
  function pubProject(root) {
    var v = root.querySelector('[data-p44-pub-project]').value;
    if (!v) return null;
    var parts = v.split(':');
    return { app: parts[0], proj: loadProject(parts[0], parts.slice(1).join(':')) };
  }
  function drawThumb(root) {
    var canvas = root.querySelector('[data-p44-thumb-canvas]');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = 1280, H = 720;
    var bg = THUMB_BGS.filter(function (b) {
      return b.id === root.querySelector('[data-p44-thumb-bg]').value;
    })[0] || THUMB_BGS[0];
    var grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bg.a); grad.addColorStop(1, bg.b);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if (root._p44ThumbImg) {
      var img = root._p44ThumbImg;
      var scale = Math.max(W / img.width, H / img.height);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, (W - img.width * scale) / 2, (H - img.height * scale) / 2,
        img.width * scale, img.height * scale);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(2,6,23,0.35)'; ctx.fillRect(0, 0, W, H);
    }
    /* decorative circles (original) */
    ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffffff';
    [[180, 130, 150], [1120, 590, 190], [1050, 110, 90]].forEach(function (c) {
      ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    var icon = root.querySelector('[data-p44-thumb-icon]').value;
    ctx.font = '190px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icon, 1050, 360);
    var title = root.querySelector('[data-p44-thumb-title]').value.trim() || 'বাংলা কার্টুন গল্প';
    var sub = root.querySelector('[data-p44-thumb-sub]').value.trim();
    ctx.textAlign = 'left';
    var words = title.split(/\s+/), lines = [], line = '';
    ctx.font = '900 92px "Hind Siliguri", sans-serif';
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > 820 && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    lines = lines.slice(0, 4);
    var startY = H / 2 - (lines.length - 1) * 58 - (sub ? 40 : 0);
    lines.forEach(function (l, i) {
      ctx.lineWidth = 16; ctx.strokeStyle = '#020617'; ctx.lineJoin = 'round';
      ctx.strokeText(l, 70, startY + i * 116);
      ctx.fillStyle = '#fde047';
      ctx.fillText(l, 70, startY + i * 116);
    });
    if (sub) {
      ctx.font = '800 54px "Hind Siliguri", sans-serif';
      var y = startY + lines.length * 116 + 16;
      ctx.lineWidth = 11; ctx.strokeStyle = '#020617';
      ctx.strokeText(sub, 70, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(sub, 70, y);
    }
    ctx.font = '700 34px "Hind Siliguri", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('Munajat', 70, H - 48);
  }
  function seoHtml(seo) {
    return '<div class="p44-panel" style="margin:0"><h4>✍️ টাইটেল অপশন</h4>'
      + seo.titles.map(function (t) { return '<p style="margin:.3rem 0"><b>' + esc(t) + '</b></p>'; }).join('')
      + '<h4 style="margin-top:.8rem">বর্ণনা</h4><p style="white-space:pre-wrap;margin:.3rem 0">'
      + esc(seo.desc) + '</p><h4 style="margin-top:.8rem">হ্যাশট্যাগ</h4><p style="margin:.3rem 0">'
      + esc(seo.hashtags) + '</p>'
      + '<div class="p44-row"><button type="button" class="p44-btn sm" data-p44-seo-copy>📋 সব কপি করুন</button></div></div>';
  }
  function wirePublish(root) {
    if (!root.querySelector('[data-p44-thumb-canvas]')) return;
    drawThumb(root);
    ['[data-p44-thumb-title]', '[data-p44-thumb-sub]', '[data-p44-thumb-bg]', '[data-p44-thumb-icon]']
      .forEach(function (sel) {
        root.querySelector(sel).addEventListener('input', function () { drawThumb(root); });
        root.querySelector(sel).addEventListener('change', function () { drawThumb(root); });
      });
    root.querySelector('[data-p44-thumb-img]').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var img = new Image();
      img.onload = function () { root._p44ThumbImg = img; drawThumb(root); };
      img.src = URL.createObjectURL(f);
    });
    root.querySelector('[data-p44-pub-project]').addEventListener('change', function () {
      var p = pubProject(root);
      if (p && p.proj) {
        root.querySelector('[data-p44-thumb-title]').value = p.proj.title || p.proj.name || '';
        drawThumb(root);
      }
    });
    function baseName() {
      var p = pubProject(root);
      return safeName(p && p.proj && (p.proj.title || p.proj.name), 'munajat-video');
    }
    function thumbBlob() {
      return new Promise(function (resolve) {
        root.querySelector('[data-p44-thumb-canvas]').toBlob(resolve, 'image/png');
      });
    }
    function srtText() {
      var p = pubProject(root);
      return p && p.proj ? buildSrt(p.proj.scenes || []) : '';
    }
    function seoNow() {
      var p = pubProject(root);
      var title = root.querySelector('[data-p44-thumb-title]').value.trim()
        || (p && p.proj && (p.proj.title || p.proj.name)) || '';
      return templateSeo(title, p && p.proj ? p.proj.script : '',
        root.querySelector('[data-p44-pub-platform]').value);
    }
    root.querySelector('[data-p44-thumb-dl]').addEventListener('click', function () {
      thumbBlob().then(function (b) {
        downloadBlob(b, baseName() + '-thumbnail-1280x720.png');
        status(root, '✅ থাম্বনেইল (1280×720) ডাউনলোড হচ্ছে।', 'ok');
      });
    });
    root.querySelector('[data-p44-srt-dl]').addEventListener('click', function () {
      var srt = srtText();
      if (!srt) { status(root, '⚠️ এই প্রজেক্টে দৃশ্য/সংলাপ নেই — আগে স্ক্রিপ্ট থেকে দৃশ্য বানান।', 'err'); return; }
      downloadBlob(new Blob(['\ufeff' + srt], { type: 'text/plain;charset=utf-8' }), baseName() + '.srt');
      status(root, '✅ SRT ডাউনলোড হচ্ছে (সময় দৃশ্যের দৈর্ঘ্য অনুযায়ী আনুমানিক)।', 'ok');
    });
    function showSeo(seo) {
      root._p44Seo = seo;
      var out = root.querySelector('[data-p44-seo-out]');
      out.innerHTML = seoHtml(seo);
      out.querySelector('[data-p44-seo-copy]').addEventListener('click', function () {
        var text = seo.titles[0] + '\n\n' + seo.desc + '\n\n' + seo.hashtags;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            status(root, '✅ কপি হয়েছে।', 'ok');
          });
        }
      });
    }
    root.querySelector('[data-p44-seo]').addEventListener('click', function () { showSeo(seoNow()); });
    var aiBtn = root.querySelector('[data-p44-seo-ai]');
    if (aiBtn && !aiBtn.disabled) aiBtn.addEventListener('click', function () {
      var p = pubProject(root);
      aiBtn.disabled = true;
      status(root, '🤖 Gemini দিয়ে টাইটেল/বর্ণনা বানানো হচ্ছে…', 'busy');
      var prompt = 'বাংলা কার্টুন ভিডিওর জন্য Title, Description, Hashtags বানাও।\nশিরোনাম: '
        + root.querySelector('[data-p44-thumb-title]').value + '\nস্ক্রিপ্ট:\n'
        + String(p && p.proj ? p.proj.script || '' : '').slice(0, 2500)
        + '\nঠিক এই ফরম্যাটে উত্তর দাও:\nTitle: ...\nDescription: ...\nHashtags: #... #...';
      geminiText(prompt).then(function (txt) {
        aiBtn.disabled = false;
        var grab = function (re) { var m = txt.match(re); return m ? m[1].trim() : ''; };
        var seo = { titles: [grab(/Title\s*[:：]\s*(.+)/i) || seoNow().titles[0]],
          desc: grab(/Description\s*[:：]\s*([\s\S]*?)(?=\nHashtags|$)/i),
          hashtags: grab(/Hashtags\s*[:：]\s*(.+)/i) };
        if (!seo.desc) seo.desc = seoNow().desc;
        if (!seo.hashtags) seo.hashtags = seoNow().hashtags;
        showSeo(seo);
        status(root, '✅ AI টাইটেল/বর্ণনা তৈরি।', 'ok');
      }).catch(function (e) {
        aiBtn.disabled = false;
        status(root, '❌ ' + e.message, 'err');
      });
    });
    root.querySelector('[data-p44-pc-save]').addEventListener('click', function () {
      var p = pubProject(root);
      thumbBlob().then(function (thumb) {
        var seo = root._p44Seo || seoNow();
        var files = [
          { name: baseName() + '-thumbnail-1280x720.png', blob: thumb },
          { name: baseName() + '-title-description.txt',
            blob: new Blob(['\ufeff' + seo.titles.join('\n') + '\n\n' + seo.desc + '\n\n' + seo.hashtags],
              { type: 'text/plain;charset=utf-8' }) }
        ];
        var srt = srtText();
        if (srt) files.push({ name: baseName() + '.srt',
          blob: new Blob(['\ufeff' + srt], { type: 'text/plain;charset=utf-8' }) });
        if (p && p.proj) files.push({ name: baseName() + '-project.json',
          blob: new Blob([JSON.stringify(p.proj, null, 2)], { type: 'application/json' }) });
        return saveToPcFolder(files);
      }).then(function (how) {
        status(root, how === 'folder'
          ? '✅ PC ফোল্ডারে সব ফাইল সেভ হয়েছে।'
          : 'ℹ️ এই ব্রাউজারে ফোল্ডার সেভ চলে না (Chrome/Edge লাগবে) — ফাইলগুলো ডাউনলোড হচ্ছে।', 'ok');
      }).catch(function (e) {
        if (e && e.name === 'AbortError') status(root, 'ফোল্ডার বাছাই বাতিল হয়েছে।', '');
        else status(root, '❌ সেভ করা যায়নি: ' + (e && e.message || e), 'err');
      });
    });
  }

  /* ---------- unified API-key vault (existing MunajatTTS store) ---------- */
  var VAULT_ENGINES = [
    { id: 'gemini', icon: '✨', name: 'Google Gemini', cost: 'ফ্রি টিয়ার', free: true,
      note: 'স্ক্রিপ্ট, SEO ও ভয়েস। Google AI Studio থেকে ফ্রি key পাবেন।' },
    { id: 'elevenlabs', icon: '🎙️', name: 'ElevenLabs', cost: 'ফ্রি ক্রেডিট → PAID', free: false,
      note: 'ভয়েস। ফ্রি প্ল্যানে বাণিজ্যিক লাইসেন্স নেই।' },
    { id: 'cartesia', icon: '🗣️', name: 'Cartesia', cost: 'ফ্রি ক্রেডিট → PAID', free: false,
      note: 'বাংলা ভয়েস (bn)।' },
    { id: 'fish', icon: '🐟', name: 'Fish Audio', cost: 'ফ্রি টিয়ার → PAID', free: false,
      note: 'নিজের ওয়ার্কস্পেসের ভয়েস।' },
    { id: 'together', icon: '🖼️', name: 'Together AI', cost: 'PAID', free: false,
      note: 'PAID — ফ্রি নয়, ক্রেডিট কিনতে হয়। ছবির জন্য।' }
  ];
  function maskKey(k) {
    var TTS = global.MunajatTTS;
    if (TTS && TTS.maskApiKey) return TTS.maskApiKey(k);
    k = String(k || '');
    return k.length <= 8 ? '••••' : k.slice(0, 3) + '…' + k.slice(-4);
  }
  function sectionVault(root) {
    var TTS = global.MunajatTTS;
    if (!TTS || !TTS.getKeyEntries) {
      return '<div class="p44-panel"><h4>🔑 API-key ভল্ট</h4>'
        + '<p class="p44-note">⚠️ Key ইঞ্জিন এই পেজে লোড হয়নি — হোম বা স্টুডিও পেজ থেকে key বসান।</p></div>';
    }
    return '<div class="p44-panel"><h4>🔑 API-key ভল্ট (সব ইঞ্জিন এক জায়গায়)</h4>'
      + '<p class="p44-note">🔒 Key শুধু <b>এই ডিভাইসের এই ব্রাউজারে</b> থাকে (localStorage), মাস্ক করে দেখানো হয়, '
      + 'আর শুধু সেই প্রোভাইডারের কাছেই পাঠানো হয় — <b>আমাদের কোনো সার্ভারে কখনো যায় না</b>। '
      + 'Edge বাংলা ভয়েসের জন্য কোনো key-ই লাগে না।</p>'
      + VAULT_ENGINES.map(function (eng) {
          var entries = TTS.getKeyEntries(eng.id) || [];
          var activeId = TTS.getActiveKeyId(eng.id);
          return '<div class="p44-vault-engine"><h5>' + eng.icon + ' ' + esc(eng.name)
            + ' <span class="p44-pill ' + (eng.free ? 'free' : 'paid') + '">' + esc(eng.cost) + '</span>'
            + ' <span class="p44-pill">' + bnNum(entries.length) + 'টি key</span></h5>'
            + '<p class="p44-note" style="margin:0 0 .4rem">' + esc(eng.note) + '</p>'
            + entries.map(function (en) {
                return '<div class="p44-keyrow"><label><input type="radio" name="p44-active-'
                  + eng.id + '" data-p44-key-active="' + eng.id + ':' + esc(en.id) + '"'
                  + (en.id === activeId ? ' checked' : '') + '> চালু</label>'
                  + '<b>' + esc(en.label || 'Key') + '</b><code>' + esc(maskKey(en.key)) + '</code>'
                  + (en.checkOk === true ? '<span class="p44-pill free">✅ যাচাই হয়েছে</span>'
                    : en.checkOk === false ? '<span class="p44-pill paid">⚠️ যাচাই ব্যর্থ</span>' : '')
                  + '<button type="button" class="p44-btn sm" data-p44-key-test="'
                  + eng.id + ':' + esc(en.id) + '">🧪 টেস্ট করুন</button>'
                  + '<button type="button" class="p44-btn sm danger" data-p44-key-del="'
                  + eng.id + ':' + esc(en.id) + '">🗑️ মুছুন</button></div>';
              }).join('')
            + '<div class="p44-row"><input type="text" data-p44-key-label="' + eng.id
            + '" placeholder="নাম (যেমন: আমার key)" style="min-width:11rem">'
            + '<input type="password" data-p44-key-input="' + eng.id
            + '" placeholder="' + esc(eng.name) + ' key পেস্ট করুন" autocomplete="off" style="min-width:16rem">'
            + '<button type="button" class="p44-btn sm" data-p44-key-eye="' + eng.id
            + '" aria-label="key দেখুন/লুকান">👁️</button>'
            + '<button type="button" class="p44-btn primary sm" data-p44-key-add="' + eng.id
            + '">➕ key সংরক্ষণ করুন</button></div></div>';
        }).join('')
      + '</div>';
  }
  function wireVault(root) {
    var TTS = global.MunajatTTS;
    if (!TTS || !TTS.getKeyEntries) return;
    root.querySelectorAll('[data-p44-key-eye]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var input = root.querySelector('[data-p44-key-input="' + btn.getAttribute('data-p44-key-eye') + '"]');
        input.type = input.type === 'password' ? 'text' : 'password';
      });
    });
    root.querySelectorAll('[data-p44-key-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var eng = btn.getAttribute('data-p44-key-add');
        var input = root.querySelector('[data-p44-key-input="' + eng + '"]');
        var label = root.querySelector('[data-p44-key-label="' + eng + '"]').value.trim();
        var key = input.value.trim();
        if (key.length < 10) { status(root, '⚠️ সঠিক key দিন (অন্তত ১০ অক্ষর)।', 'err'); return; }
        var entry = TTS.addKeyEntry(eng, label || 'আমার key', key);
        input.value = '';
        markSaved();
        renderRoot(root, 'vault');
        status(root, '✅ key সংরক্ষিত হয়েছে (এই ডিভাইসেই)। “টেস্ট করুন” চেপে যাচাই করুন।', 'ok');
        return entry;
      });
    });
    root.querySelectorAll('[data-p44-key-active]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        var parts = radio.getAttribute('data-p44-key-active').split(':');
        TTS.setActiveKeyId(parts[0], parts.slice(1).join(':'));
        markSaved();
        status(root, '✅ চালু key বদলানো হয়েছে।', 'ok');
      });
    });
    root.querySelectorAll('[data-p44-key-test]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.getAttribute('data-p44-key-test').split(':');
        var eng = parts[0], id = parts.slice(1).join(':');
        var entry = (TTS.getKeyEntries(eng) || []).filter(function (e) { return e.id === id; })[0];
        if (!entry) return;
        btn.disabled = true;
        status(root, '🧪 key যাচাই হচ্ছে (শুধু প্রোভাইডারের কাছে)…', 'busy');
        TTS.checkApiKey(eng, entry.key).then(function (res) {
          if (TTS.recordKeyCheckResult) TTS.recordKeyCheckResult(eng, id, res);
          renderRoot(root, 'vault');
          status(root, (res.ok ? '✅ ' : '⚠️ ') + res.message, res.ok ? 'ok' : 'err');
        }).catch(function (e) {
          btn.disabled = false;
          status(root, '❌ যাচাই করা যায়নি: ' + e.message, 'err');
        });
      });
    });
    root.querySelectorAll('[data-p44-key-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!btn.classList.contains('armed')) {
          btn.classList.add('armed');
          btn.textContent = 'সত্যিই মুছবেন?';
          setTimeout(function () {
            if (btn.isConnected) { btn.classList.remove('armed'); btn.textContent = '🗑️ মুছুন'; }
          }, 3000);
          return;
        }
        var parts = btn.getAttribute('data-p44-key-del').split(':');
        TTS.deleteKeyEntry(parts[0], parts.slice(1).join(':'));
        markSaved();
        renderRoot(root, 'vault');
        status(root, 'key মোছা হয়েছে।', 'ok');
      });
    });
  }

  /* ---------- which-AI matrix + help ---------- */
  function sectionMatrix(root) {
    var rows = lib().aiMatrix;
    var norm = rows.length ? rows.map(function (r) {
      if (Array.isArray(r)) return { name: r[0], job: r[1], cost: r[2], key: r[3], note: r[4] };
      return { name: pick(r, ['name', 'ai', 'provider', 'title', 'job']),
        job: pick(r, ['bestFree', 'use', 'task', 'for', 'কাজ']) || pick(r, ['job']),
        cost: pick(r, ['cost', 'price', 'tier', 'খরচ']),
        key: pick(r, ['alternative', 'key', 'apiKey', 'needsKey']),
        note: [pick(r, ['why', 'note', 'desc', 'description', 'details']),
          pick(r, ['steps'])].filter(Boolean).join(' ') };
    }).filter(function (r) { return r.name; }) : BUILTIN_MATRIX;
    return '<div class="p44-panel"><h4>🤖 কোন AI কোথায় ব্যবহার করবেন</h4>'
      + '<p class="p44-note">ফ্রি অপশন আগে। PAID লেখা থাকলে সেটা সত্যিই পেইড — ভুল করে ফ্রি ভাববেন না।</p>'
      + '<div class="p44-tablewrap"><table><thead><tr><th>AI / ইঞ্জিন</th><th>কাজ</th>'
      + '<th>খরচ</th><th>বিকল্প / Key</th><th>কেন ও কীভাবে</th></tr></thead><tbody>'
      + norm.map(function (r) {
          var paid = /paid|পেইড/i.test(String(r.cost)) && !/free|ফ্রি/i.test(String(r.cost));
          return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.job) + '</td>'
            + '<td><span class="p44-pill ' + (paid ? 'paid' : 'free') + '">' + esc(r.cost) + '</span></td>'
            + '<td>' + esc(r.key) + '</td><td>' + esc(r.note) + '</td></tr>';
        }).join('')
      + '</tbody></table></div></div>';
  }
  function helpItems(v) {
    return asArray(v).map(function (x) {
      if (typeof x === 'string') return { q: '', a: x };
      return { q: String(pick(x, ['q', 'question', 'title', 'problem']) || ''),
        a: String(pick(x, ['a', 'answer', 'text', 'body', 'desc', 'solution']) || '') };
    }).filter(function (x) { return x.q || x.a; });
  }
  function sectionHelp(root) {
    var h = lib().help || {};
    var whatsNew = helpItems(h.whatsNew || h.whats_new || h.new || BUILTIN_HELP.whatsNew);
    var faq = helpItems(h.faq || h.questions || BUILTIN_HELP.faq);
    var trouble = helpItems(h.troubleshoot || h.troubleshooting || h.problems || BUILTIN_HELP.troubleshoot);
    function block(title, items) {
      if (!items.length) return '';
      return '<h4 style="margin-top:1rem">' + title + '</h4>' + items.map(function (x) {
        return x.q
          ? '<details><summary>' + esc(x.q) + '</summary><div>' + esc(x.a) + '</div></details>'
          : '<div class="p44-keyrow" style="border:1.5px solid var(--mt-border,#e4ddf5);'
            + 'border-radius:14px;background:var(--mt-card,#fff);padding:.7rem 1rem;margin-bottom:.6rem">'
            + esc(x.a) + '</div>';
      }).join('');
    }
    var startSteps = helpItems(h.startSteps || h.start || []);
    var safety = helpItems(h.safety || []);
    var claude = h.claudeGuidance && typeof h.claudeGuidance === 'object'
      ? helpItems(asArray(h.claudeGuidance.steps)) : [];
    return '<div class="p44-panel"><h4>❓ সাহায্য — নতুন কী, সাধারণ প্রশ্ন, সমস্যা সমাধান</h4>'
      + block('🆕 নতুন কী এসেছে', whatsNew)
      + block('🚀 শুরু করার ধাপ', startSteps)
      + block('💬 সাধারণ প্রশ্ন', faq)
      + block('🛠️ সমস্যা হলে', trouble)
      + (claude.length ? block('🤖 ' + esc(h.claudeGuidance.title || 'Claude গাইড'), claude) : '')
      + block('🛡️ নিরাপত্তা', safety)
      + '</div>';
  }

  /* ================= root render / mount ================= */
  var SECTIONS = {
    presets: { render: sectionPresets, wire: null },
    library: { render: sectionLibrary, wire: null },
    paste: { render: sectionPaste, wire: wirePaste },
    lines: { render: sectionLines, wire: wireLines },
    publish: { render: sectionPublish, wire: wirePublish },
    vault: { render: sectionVault, wire: wireVault },
    matrix: { render: sectionMatrix, wire: null },
    help: { render: sectionHelp, wire: null }
  };
  function sectionsFor(variant) {
    return variant === 'studio'
      ? ['lines', 'publish', 'vault', 'matrix', 'help']
      : ['presets', 'library', 'paste', 'lines', 'publish', 'vault', 'matrix', 'help'];
  }
  function renderRoot(root, keepSection) {
    var variant = root.getAttribute('data-p44-variant') || 'home';
    var secs = sectionsFor(variant);
    var active = keepSection && secs.indexOf(keepSection) >= 0 ? keepSection
      : (root._p44Section && secs.indexOf(root._p44Section) >= 0 ? root._p44Section : secs[0]);
    root._p44Section = active;
    root.innerHTML =
      '<div class="p44-head"><h3>' + T('title') + '</h3><p>' + T('sub') + '</p>'
      + '<span class="p44-spacer"><span class="p44-chip" data-p44-autosave></span>'
      + '<span class="p44-lang" role="group" aria-label="ভাষা / Language">'
      + '<button type="button" data-p44-lang="bn"' + (lang === 'bn' ? ' class="active"' : '') + '>বাংলা</button>'
      + '<button type="button" data-p44-lang="en"' + (lang === 'en' ? ' class="active"' : '') + '>EN</button>'
      + '</span></span></div>'
      + '<div class="p44-nav">' + secs.map(function (id) {
          return '<button type="button" data-p44-sec="' + id + '"'
            + (id === active ? ' class="active"' : '') + '>' + T(id) + '</button>';
        }).join('') + '</div>'
      + '<div class="p44-status" data-p44-status aria-live="polite"></div>'
      + '<div data-p44-body>' + SECTIONS[active].render(root) + '</div>';
    paintAutosave();
    root.querySelectorAll('[data-p44-sec]').forEach(function (btn) {
      btn.addEventListener('click', function () { renderRoot(root, btn.getAttribute('data-p44-sec')); });
    });
    root.querySelectorAll('[data-p44-lang]').forEach(function (btn) {
      btn.addEventListener('click', function () { setLang(btn.getAttribute('data-p44-lang')); });
    });
    root.querySelectorAll('[data-p44-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () { applyPreset(btn.getAttribute('data-p44-preset'), root); });
    });
    root.querySelectorAll('[data-p44-libtab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        root._p44LibTab = btn.getAttribute('data-p44-libtab');
        renderRoot(root, 'library');
      });
    });
    var libQ = root.querySelector('[data-p44-libq]');
    if (libQ) libQ.addEventListener('input', function () {
      root._p44LibQ = libQ.value;
      var pos = libQ.selectionStart;
      renderRoot(root, 'library');
      var again = root.querySelector('[data-p44-libq]');
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelectorAll('[data-p44-load]').forEach(function (btn) {
      btn.addEventListener('click', function () { loadLibItem(btn.getAttribute('data-p44-load'), root); });
    });
    root.querySelectorAll('[data-p44-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = findLibItem(btn.getAttribute('data-p44-copy'));
        if (!s) return;
        var text = s.script + (s.english ? '\n\n' + s.english : '');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            status(root, '✅ প্রম্পট কপি হয়েছে — Gemini/Claude/ChatGPT-তে পেস্ট করুন, উত্তর এনে “নিজের লেখা”-তে বসান।', 'ok');
          }, function () { status(root, 'কপি করা যায়নি — “দেখুন” থেকে সিলেক্ট করে কপি করুন।', 'err'); });
        } else {
          status(root, 'কপি করা যায়নি — “দেখুন” থেকে সিলেক্ট করে কপি করুন।', 'err');
        }
      });
    });
    root.querySelectorAll('[data-p44-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = findLibItem(btn.getAttribute('data-p44-view'));
        var out = root.querySelector('[data-p44-libview]');
        if (s && out) {
          out.innerHTML = '<details open><summary>' + esc(s.title) + '</summary><div style="white-space:pre-wrap">'
            + esc((s.script || s.desc || '(লেখা নেই)')
              + (s.english ? '\n\n— English —\n' + s.english : '')) + '</div></details>';
          out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    });
    if (SECTIONS[active].wire) SECTIONS[active].wire(root);
  }

  function mount() {
    var host = null, variant = 'home';
    if (PAGE === 'home') {
      host = $('homeCard');
      if (!host) return;
    } else if (PAGE === 'easy') {
      host = $('tab-home') || document.querySelector('main .wrap') || document.body;
    } else {
      variant = 'studio';
      host = document.querySelector('main .wrap') || document.querySelector('.wrap')
        || document.querySelector('main') || document.body;
    }
    if ($('p44Toolkit')) return;
    var root = document.createElement('section');
    root.id = 'p44Toolkit';
    root.className = 'p44';
    root.setAttribute('data-p44-root', '1');
    root.setAttribute('data-p44-variant', variant);
    root.setAttribute('aria-label', 'Munajat ক্রিয়েটর টুলকিট');
    if (PAGE === 'home') {
      var bottom = host.querySelector('.home-bottom-grid');
      if (bottom) host.insertBefore(root, bottom);
      else host.appendChild(root);
    } else {
      host.appendChild(root);
    }
    renderRoot(root);
    /* library file may arrive after us — refresh once if it appears */
    if (!global.MUNAJAT44) {
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        if (global.MUNAJAT44) { clearInterval(iv); renderRoot(root); }
        else if (tries > 20) clearInterval(iv);
      }, 500);
    }
    watchAutosave();
  }

  /* autosave indicator: studio pages save on input (500ms debounce in the
     apps) — show "saving" on edit, "saved + time" when the stored
     project's updated stamp actually changes. Home: storage events. */
  var watchStarted = false;
  function watchAutosave() {
    if (watchStarted) return;
    watchStarted = true;
    if (PAGE === 'cs2' || PAGE === 'magic') {
      var chip = document.createElement('div');
      chip.className = 'p44-autosave-float';
      chip.setAttribute('data-p44-autosave', '1');
      chip.setAttribute('aria-live', 'polite');
      document.body.appendChild(chip);
      paintAutosave();
      var lastStamp = 0;
      document.addEventListener('input', function (e) {
        if (e.target.closest && e.target.closest('#p44Toolkit')) return;
        markSaving();
      }, true);
      setInterval(function () {
        var cur = currentProject();
        var stamp = cur.proj && (cur.proj.updated || cur.proj.updatedAt) || 0;
        if (stamp && stamp !== lastStamp) {
          if (lastStamp) markSaved(stamp);
          lastStamp = stamp;
        }
      }, 900);
    } else {
      global.addEventListener('storage', function (e) {
        if (e.key && /munajat-(cs2|magic|home)/.test(e.key)) markSaved();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})(typeof window !== 'undefined' ? window : globalThis);
