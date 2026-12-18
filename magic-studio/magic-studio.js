/* ============================================================================
   Munajat Magic Studio — guided topic-to-video (Phase 28)
   Original code for this app. Reuses:
     - ../cartoon-studio/cartoon-engine.js (parametric cartoon engine)
     - ../cartoon-studio-2/cs2-data.js (character archetypes, dialects, BGM)
     - ../js/tts.js (voice engines + BYOK key store + failover)
     - ../ai-video-maker/vendor/ffmpeg/ (self-hosted ffmpeg.wasm MP4 export)
   Projects live in localStorage; voice audio blobs in IndexedDB.
   Image providers per scene: canvas cartoon (default, free), Pollinations
   (free), Gemini image (BYOK — may cost on the user's key beyond the free
   tier, labelled honestly), Google Flow + Artistly guided handoffs (no API;
   copy prompt, generate there, upload back — credentials never asked).
   ========================================================================== */
(function () {
  'use strict';
  var ENGINE = window.MunajatCartoon;
  var TTS = window.MunajatTTS;
  var DATA = window.CS2Data;
  var P34 = window.MunajatP34;
  var P35 = window.MunajatP35;
  var P36 = window.MunajatP36; /* Phase 36 shared story/UI tools */
  var P37 = window.MunajatP37; /* Phase 37 series/cast/episode */
  var P37B = window.MunajatP37B; /* Phase 37B features 3-10 */
  var P40 = window.MunajatP40; /* Phase 40 character art + visual styles */

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; });
  }
  function setStatus(id, msg, kind) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function safeFileName(s, fallback) {
    var n = String(s || '').trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
    return n || fallback;
  }
  function copyText(text, statusId) {
    function done() { setStatus(statusId, '✅ কপি হয়েছে।', 'ok'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { setStatus(statusId, 'কপি করা যায়নি — লেখাটি সিলেক্ট করে নিজে কপি করুন।', 'err'); }
      ta.remove();
    }
  }
  function uid() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ================= templates ================= */
  var TEMPLATES = [
    { id: 'family-fun', icon: '😄', label: 'মজার পারিবারিক', desc: 'ঘরের মজার কাণ্ড, পরিষ্কার হাসি',
      format: '9:16', length: 45, dialect: 'cholito', style: 'deshi-family', music: 'hasir-pluck',
      topicHint: 'পরিবারের এক মজার কাণ্ড লিখুন — কে কী ভুল করল, শেষে কীভাবে হাসিতে শেষ হলো।',
      guidance: 'পরিবার-বান্ধব পরিষ্কার হাসি; স্বামী-স্ত্রী-সন্তানের মজার কথোপকথন; শেষে ছোট্ট শিক্ষা।',
      cast: ['বাবা রফিক', 'মা শিউলি', 'টুনটুন'], set: 'village-home-interior' },
    { id: 'islamic-story', icon: '🕌', label: 'ইসলামিক গল্প', desc: 'শিক্ষণীয় গল্প, শালীন উপস্থাপনা',
      format: '9:16', length: 60, dialect: 'sohoj-bangla', style: 'gram-bangla-2d', music: 'shanto-pad',
      topicHint: 'কোন শিক্ষা নিয়ে গল্প? যেমন: সততা, দান, বাবা-মায়ের সেবা, ধৈর্য।',
      guidance: 'ইসলামিক শিক্ষণীয় গল্প; ধর্ম নিয়ে ঠাট্টা নয়; চরিত্ররা শালীন পোশাকে (হিজাব, পাঞ্জাবি+টুপি); শেষে স্পষ্ট শিক্ষা।',
      cast: ['দাদা', 'মা শিউলি', 'রাফি'], set: 'mosque-exterior' },
    { id: 'english-learn', icon: '🔤', label: 'ইংরেজি শেখা', desc: 'বাংলা ব্যাখ্যায় ইংরেজি শব্দ/বাক্য',
      format: '9:16', length: 45, dialect: 'sohoj-bangla', style: 'flat-explainer', music: 'bachchader',
      topicHint: 'কী শেখাবেন? যেমন: বাজারে ইংরেজিতে কথা বলা, ৫টি দৈনন্দিন বাক্য।',
      guidance: 'ইংরেজি শেখার ভিডিও: প্রতিটি দৃশ্যে একটি ইংরেজি বাক্য, তারপর বাংলায় অর্থ ও ব্যবহার; সহজ ও উৎসাহব্যঞ্জক।',
      cast: ['শিক্ষিকা', 'ছাত্রী ফাতিমা', 'টুনটুন'], set: 'school' },
    { id: 'product-promo', icon: '🛍', label: 'প্রোডাক্ট প্রোমো', desc: 'পণ্যের পরিচিতি ও অফার',
      format: '9:16', length: 30, dialect: 'cholito', style: 'deshi-family', music: 'utsahi',
      topicHint: 'পণ্যের নাম, দাম, অফার ও কার জন্য — সব লিখুন।',
      guidance: 'প্রোডাক্ট প্রোমো: প্রথম দৃশ্যেই আকর্ষণ, পণ্যের সুবিধা, দাম ও অফার, শেষে কেনার আহ্বান। মিথ্যা দাবি নয়।',
      cast: ['দোকানদার', 'মা শিউলি'], set: 'market' },
    { id: 'stock-motion', icon: '🎞', label: 'স্টক মোশন', desc: 'শান্ত দৃশ্য, তথ্য/উক্তি ভিডিও',
      format: '16:9', length: 30, dialect: 'sohoj-bangla', style: 'cinematic', music: 'bhorer-alo',
      topicHint: 'কোন বিষয়ে শান্ত মোশন ভিডিও? যেমন: ভোরের গ্রাম, প্রকৃতির উক্তি।',
      guidance: 'স্টক মোশন ধাঁচের: কম সংলাপ, কথকের শান্ত বর্ণনা, প্রতিটি দৃশ্যে একটি করে সুন্দর মুহূর্ত/তথ্য।',
      cast: ['কৃষক কাকা'], set: 'field' },
    { id: 'cinematic-motion', icon: '🎬', label: 'সিনেমাটিক মোশন', desc: 'আলো-গভীরতা, ধীর ক্যামেরা, ফিল্ম লুক',
      format: '16:9', length: 45, dialect: 'sohoj-bangla', style: 'cinematic', music: 'bhorer-alo', mode: 'cinematic',
      topicHint: 'কোন গল্প/মুহূর্ত সিনেমাটিকভাবে দেখাবেন? যেমন: ভোরে গ্রামের পথ, মায়ের দোয়া।',
      guidance: 'সিনেমাটিক উপস্থাপনা: কম সংলাপ, আবেগী বর্ণনা, শালীন পোশাক, প্রতিটি দৃশ্যে একটি সুন্দর মুহূর্ত।',
      cast: ['বাবা রফিক', 'মা শিউলি', 'রাফি'], set: 'village-home-interior' },
    { id: 'collage-doc', icon: '📰', label: 'পেপার কোলাজ ডকুমেন্টারি', desc: 'খবরের কাগজ, ছেঁড়া কাগজ, টেপ ও সিল',
      format: '9:16', length: 45, dialect: 'cholito', style: 'flat-explainer', music: 'shanto-pad', mode: 'collage-doc',
      topicHint: 'কোন তথ্য/ঘটনা ডকুমেন্টারি ধাঁচে বলবেন?',
      guidance: 'তথ্যভিত্তিক বর্ণনা, প্রতিটি দৃশ্যে একটি তথ্য, সূত্রের ভাব; মিথ্যা দাবি নয়।',
      cast: ['কথক'], set: 'school' },
    { id: 'collage-color', icon: '🎨', label: 'পেপার কোলাজ রঙিন', desc: 'উজ্জ্বল কাগজের আকার, স্টপ-মোশন মজা',
      format: '9:16', length: 40, dialect: 'cholito', style: 'deshi-family', music: 'bachchader', mode: 'collage-color',
      topicHint: 'মজার কোন গল্প রঙিন কাগজের ধাঁচে বলবেন?',
      guidance: 'পরিষ্কার মজার গল্প, রূপক দিয়ে বোঝানো, শালীন পোশাক, শেষে শিক্ষা।',
      cast: ['মা শিউলি', 'টুনটুন'], set: 'village-home-interior' },
    { id: 'custom', icon: '✨', label: 'নিজের মতো', desc: 'খালি ক্যানভাস, আপনার পরিকল্পনা',
      format: '9:16', length: 45, dialect: 'sohoj-bangla', style: 'gram-bangla-2d', music: 'shanto-pad',
      topicHint: 'আপনার আইডিয়া বিস্তারিত লিখুন।',
      guidance: 'ব্যবহারকারীর টপিক অনুযায়ী সেরা কাঠামো বেছে নিন; পরিবার-বান্ধব ও পরিষ্কার রাখুন।',
      cast: ['বাবা রফিক', 'মা শিউলি', 'টুনটুন'], set: 'village-home-interior' }
  ];
  function templateById(id) {
    return TEMPLATES.filter(function (t) { return t.id === id; })[0] || TEMPLATES[0];
  }
  function castFromNames(names) {
    return names.map(function (name) {
      var found = DATA.CHARACTERS.filter(function (c) { return c.name === name; })[0];
      return found ? clone(found)
        : { name: name, outfit: 'panjabi-topi', age: 'adult', skinKey: 'medium', hair: 'short',
            beard: false, glasses: false, cap: false, kind: 'human', color: '#0d9488', scale: 1 };
    });
  }

  /* ================= project store (localStorage) ================= */
  var LS_INDEX = 'munajat-magic-projects';
  var LS_PREFIX = 'munajat-magic-project-';
  var LS_CURRENT = 'munajat-magic-current';
  /* Phase 34: shared with Cartoon Studio 2 (saved characters) and Home
     (project folders, assignments keyed 'magic:<projectId>') so both
     apps see the same data. Project records themselves are untouched. */
  var LS_MYCHARS = 'munajat-cs2-my-characters';
  var LS_FOLDERS = 'munajat-home-folders-v1';

  function readIndex() {
    try { return JSON.parse(localStorage.getItem(LS_INDEX) || '[]'); } catch (e) { return []; }
  }
  function writeIndex(idx) { localStorage.setItem(LS_INDEX, JSON.stringify(idx)); }

  function defaultProject(name, templateId) {
    var tpl = templateById(templateId || 'family-fun');
    return {
      id: uid(), name: name || 'নতুন ম্যাজিক ভিডিও',
      created: Date.now(), updated: Date.now(),
      template: tpl.id, title: '', topic: '',
      format: tpl.format, length: tpl.length, dialect: tpl.dialect, style: tpl.style,
      visualStyle: '',
      script: '', splitMode: 'auto',
      cast: castFromNames(tpl.cast),
      scenes: [],
      voice: { source: '', engine: 'edge', voiceId: '' },
      music: { track: tpl.music, voiceVol: 100, musicVol: 25, duck: true },
      /* watermark = logo/name text (Phase 34 relabel; key kept for
         backward compatibility with saved projects) */
      watermark: '', subtitles: true,
      logoImage: '', logoPosition: 'top-right', logoSize: 100,
      captionStyle: { preset: 'default', size: 100, color: '#ffffff',
        position: 'bottom', bgStyle: 'dark' },
      sfxVolume: 70,
      wordCaption: { on: true, preset: 'karaoke' },
      brandKitId: '',
      /* Phase 35: cinema overlays (preview+render) + safe-zone (preview only) */
      cinema: { letterbox: false, grain: false, vignette: false, leak: false, intensity: 60 },
      safeZone: { on: false, platform: 'reels' },
      /* Phase 35 (worker 2): AI-ad headline/price/CTA (optional, old
         projects gain empty defaults; scenes carry elements/cutout) */
      ad: { headline: '', price: '', oldPrice: '', offer: '', cta: '' },
      /* Phase 36: layers/alignment/split/audio state */
      p36: P36 ? P36.defaultP36() : {},
      p37b: P37B ? P37B.defaults() : {},
      render: { format: tpl.format, res: '1080', fps: '30' },
      thumb: { size: '1280x720', text: '', text1: '', text2: '', highlight: '',
        template: 'bold-bottom', fontScale: 100, textColor: '#fde047',
        outlineColor: '#020617', shadow: true, bgMode: 'scene',
        bgColor: '#7c3aed', bgGradient: 'violet-teal', sceneIdx: 0,
        chars: [], textPos: null },
      kit: { title: '', desc: '', tags: '', caption: '' }
    };
  }

  var P = null;
  var voiceBlob = null;
  var saveTimer = null;
  var currentStep = 'home';

  function saveProject(silent) {
    if (!P) return true;
    P.updated = Date.now();
    try {
      localStorage.setItem(LS_PREFIX + P.id, JSON.stringify(P));
      var idx = readIndex();
      var meta = { id: P.id, name: P.name, created: P.created, updated: P.updated,
        scenes: P.scenes.length, format: P.format, template: P.template };
      var found = false;
      idx = idx.map(function (m) { if (m.id === P.id) { found = true; return meta; } return m; });
      if (!found) idx.unshift(meta);
      writeIndex(idx);
      localStorage.setItem(LS_CURRENT, P.id);
      updateStorageUsage();
      return true;
    } catch (e) {
      if (!silent) setStatus('globalStatus', '⚠️ সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে (দৃশ্যের ছবি জায়গা নেয়)। পুরনো প্রজেক্ট মুছে বা JSON ব্যাকআপ নিয়ে জায়গা খালি করুন।', 'err');
      return false;
    }
  }
  function autosave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveProject(true); }, 500);
  }
  /* Fill any missing fields from defaults (nested too) so projects saved
     by older versions gain Phase 34 fields without losing their data. */
  function normalizeProjectData(data) {
    if (!data || typeof data !== 'object') return data;
    var base = defaultProject(data.name, data.template);
    Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
    ['voice', 'music', 'render', 'thumb', 'kit', 'captionStyle', 'wordCaption', 'cinema', 'safeZone', 'ad'].forEach(function (k) {
      if (!data[k] || typeof data[k] !== 'object') data[k] = base[k];
      else Object.keys(base[k]).forEach(function (sub) {
        if (data[k][sub] === undefined) data[k][sub] = base[k][sub];
      });
    });
    if (!Array.isArray(data.cast)) data.cast = base.cast;
    if (!Array.isArray(data.scenes)) data.scenes = [];
    /* legacy thumb.text <-> new thumb.text1 stay in sync */
    if (!data.thumb.text1 && data.thumb.text) data.thumb.text1 = data.thumb.text;
    if (!Array.isArray(data.thumb.chars)) data.thumb.chars = [];
    if (P36) P36.normalizeProject(data);
    if (P37B) P37B.normalizeProject(data);
    data.sfxVolume = Math.max(0, Math.min(100, parseInt(data.sfxVolume, 10) || 70));
    data.logoSize = Math.max(40, Math.min(220, parseInt(data.logoSize, 10) || 100));
    return data;
  }
  function loadProjectData(id) {
    try {
      var raw = localStorage.getItem(LS_PREFIX + id);
      if (!raw) return null;
      return normalizeProjectData(JSON.parse(raw));
    } catch (e) { return null; }
  }
  function createProject(name, templateId, seed) {
    var proj = defaultProject(name, templateId);
    if (seed) {
      Object.keys(seed).forEach(function (k) { if (k !== 'id') proj[k] = clone(seed[k]); });
      proj.id = uid(); proj.created = Date.now(); proj.updated = Date.now();
      normalizeProjectData(proj);
    }
    P = proj;
    voiceBlob = null;
    undoStack = [];
    if (!saveProject()) return null;
    refreshAll();
    return proj;
  }
  function openProject(id) {
    if (P && P.id !== id) saveProject(true);
    var data = loadProjectData(id);
    if (!data) { setStatus('projectStatus', 'প্রজেক্টটি পাওয়া যায়নি।', 'err'); return false; }
    P = data;
    voiceBlob = null;
    undoStack = [];
    localStorage.setItem(LS_CURRENT, id);
    refreshAll();
    loadVoiceBlob();
    return true;
  }
  function deleteProject(id) {
    localStorage.removeItem(LS_PREFIX + id);
    writeIndex(readIndex().filter(function (m) { return m.id !== id; }));
    idbDelete('voice-' + id);
    loadFolders();
    if (folderState.assignments['magic:' + id]) {
      delete folderState.assignments['magic:' + id];
      saveFolders();
    }
    if (P && P.id === id) {
      var idx = readIndex();
      if (idx.length) { openProject(idx[0].id); }
      else { createProject('নতুন ম্যাজিক ভিডিও', 'family-fun'); }
    } else {
      renderProjectList(); updateStorageUsage();
    }
  }
  function updateStorageUsage() {
    var bytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('munajat-magic') === 0) bytes += (localStorage.getItem(k) || '').length * 2;
      }
    } catch (e) {}
    var mb = bytes / 1048576;
    var pct = Math.min(100, mb / 5 * 100);
    var fill = $('storageFill'), txt = $('storageText');
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (txt) txt.textContent = 'ম্যাজিক স্টুডিওর প্রজেক্ট: প্রায় ' + bnNum(mb.toFixed(2))
      + ' MB (ব্রাউজারের সীমা সাধারণত ~৫ MB)। ভয়েস অডিও আলাদা IndexedDB-তে থাকে।';
  }

  /* ================= IndexedDB for voice blobs ================= */
  var idbPromise = null;
  function idb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open('munajat-magic-studio', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('audio'); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return idbPromise;
  }
  function idbPut(key, blob) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('audio', 'readwrite');
        tx.objectStore('audio').put(blob, key);
        tx.oncomplete = resolve; tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {});
  }
  function idbGet(key) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var req = db.transaction('audio', 'readonly').objectStore('audio').get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }
  function idbDelete(key) {
    return idb().then(function (db) {
      db.transaction('audio', 'readwrite').objectStore('audio').delete(key);
    }).catch(function () {});
  }
  function setVoiceBlob(blob, sourceLabel) {
    voiceBlob = blob;
    var audio = $('voiceAudio');
    if (audio.src) URL.revokeObjectURL(audio.src);
    if (blob) {
      audio.src = URL.createObjectURL(blob);
      audio.hidden = false;
      P.voice.source = sourceLabel || '';
      idbPut('voice-' + P.id, blob);
    } else {
      audio.removeAttribute('src');
      audio.hidden = true;
      P.voice.source = '';
      idbDelete('voice-' + P.id);
    }
    autosave();
    if (typeof voiceCleanupUI !== 'undefined' && voiceCleanupUI) voiceCleanupUI.refresh();
  }
  function loadVoiceBlob() {
    var pid = P.id;
    idbGet('voice-' + pid).then(function (blob) {
      if (!P || P.id !== pid || !blob) return;
      voiceBlob = blob;
      var audio = $('voiceAudio');
      if (audio.src) URL.revokeObjectURL(audio.src);
      audio.src = URL.createObjectURL(blob);
      audio.hidden = false;
      if (typeof voiceCleanupUI !== 'undefined' && voiceCleanupUI) voiceCleanupUI.refresh();
    });
  }

  /* ================= my characters (shared with CS2) ================= */
  function normalizeCastChar(c) {
    c = c || {};
    var out = {
      name: c.name || 'চরিত্র', outfit: c.outfit || 'panjabi-topi',
      age: c.age || 'adult', skinKey: c.skinKey || c.skin || 'medium',
      hair: c.hair || 'short', beard: !!c.beard, glasses: !!c.glasses, cap: !!c.cap,
      kind: c.kind || 'human', color: c.color || '#0d9488',
      scale: typeof c.scale === 'number' ? c.scale : (c.age === 'child' ? 0.68 : 1)
    };
    /* Phase 35 builder depth (skin/hairColor/color2/accessories);
       old saved characters gain safe defaults, nothing is lost. */
    if (P35) Object.assign(out, P35.charExtras(c));
    /* Phase 36: age stage / position / hand item / role accessories */
    if (c.ageStage != null) out.ageStage = c.ageStage;
    if (c.position) out.position = c.position;
    if (c.handItem) out.handItem = c.handItem;
    out.accessories = Object.assign({}, out.accessories || {},
      Array.isArray(c.accessories) ? {} : (c.accessories || {}));
    /* Phase 37 series character extras (species/build/walk/dialect/...) */
    if (P37) Object.assign(out, P37.charExtras(c));
    /* Phase 40 character-art fields — applied last (Phase 35/37 validate
       against smaller legacy lists and would drop the new values). */
    if (P40) Object.assign(out, P40.charExtras(c));
    else if (c.ageGroup) out.ageGroup = c.ageGroup;
    /* Phase 41 library metadata */
    if (c.gender) out.gender = c.gender;
    if (c.tags) out.tags = c.tags;
    return out;
  }
  function myCharacters() {
    try {
      var list = JSON.parse(localStorage.getItem(LS_MYCHARS) || '[]');
      return Array.isArray(list) ? list.map(normalizeCastChar) : [];
    } catch (e) { return []; }
  }
  function saveMyCharacters(list) {
    try { localStorage.setItem(LS_MYCHARS, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }

  /* ================= project folders (shared with Home) ================= */
  var folderState = { folders: [], assignments: {} };
  var filterFolder = 'all'; /* 'all' | 'none' | folderId */
  var projectSearchText = '';
  function loadFolders() {
    try {
      var data = JSON.parse(localStorage.getItem(LS_FOLDERS) || 'null');
      if (data && Array.isArray(data.folders) && data.assignments
          && typeof data.assignments === 'object') {
        folderState = {
          folders: data.folders.filter(function (f) { return f && f.id && f.name; }),
          assignments: data.assignments
        };
        return;
      }
    } catch (e) {}
    folderState = { folders: [], assignments: {} };
  }
  function saveFolders() {
    try { localStorage.setItem(LS_FOLDERS, JSON.stringify(folderState)); return true; }
    catch (e) { return false; }
  }
  function folderName(id) {
    for (var i = 0; i < folderState.folders.length; i++) {
      if (folderState.folders[i].id === id) return folderState.folders[i].name;
    }
    return '';
  }
  function projectFolderId(projectId) {
    var fid = folderState.assignments['magic:' + projectId] || '';
    return fid && folderName(fid) ? fid : '';
  }


  /* ================= Phase 36 adapter + mounts ================= */
  var P36_STEP_ORDER = ['home', 'topic', 'script', 'scenes', 'voice', 'aiedit', 'export'];
  var p36UIs = {};
  var p36AdapterObj = null;
  function p36Status(msg, kind) {
    var ids = { home: 'globalStatus', topic: 'topicStatus', script: 'scriptStatus',
      scenes: 'editStatus', voice: 'voiceStatus', aiedit: 'aiEditStatus',
      export: 'renderStatus' };
    setStatus(ids[currentStep] || 'globalStatus', msg, kind);
  }
  function p36Adapter() {
    if (p36AdapterObj) return p36AdapterObj;
    p36AdapterObj = {
      app: 'magic',
      getProject: function () { return P; },
      save: function () { autosave(); },
      rerenderScenes: function () {
        renderSceneList(); renderSceneSummary(); drawPreviewFrame(player.t);
        refreshP36UIs();
      },
      draw: function () { drawPreviewFrame(player.t); },
      status: p36Status,
      getScript: function () { return P ? P.script : ''; },
      setScript: function (text) {
        P.script = text;
        $('scriptText').value = text;
        autosave(); refreshP36UIs();
      },
      getVoiceBlob: function () { return voiceBlob; },
      setVoiceBlob: function (blob, label) { setVoiceBlob(blob, label); refreshP36UIs(); },
      voiceAudioEl: function () { return $('voiceAudio'); },
      gotoStep: gotoStep,
      currentSceneIdx: function () { return Math.max(0, currentSceneIdx()); },
      addToCast: function (ch) {
        var c = normalizeCastChar(clone(ch));
        var i = P.cast.findIndex(function (x) { return x.name === c.name; });
        if (i >= 0) P.cast[i] = c; else P.cast.push(c);
        autosave(); renderCast();
        setStatus('charStatus', '✅ “' + c.name + '” কাস্টে যোগ হয়েছে।', 'ok');
        return true;
      },
      addToScene: function (ch) {
        var idx = addCharToScene(ch);
        if (idx === -1) {
          setStatus('charStatus', 'আগে দৃশ্য বানান, তারপর চরিত্র দৃশ্যে যোগ করুন।', 'err');
          return false;
        }
        if (idx === -2) {
          setStatus('charStatus', 'এক দৃশ্যে সর্বোচ্চ ৫টি চরিত্র।', 'err');
          return false;
        }
        setStatus('charStatus', '✅ “' + ch.name + '” দৃশ্য ' + bnNum(idx + 1) + '-এ যোগ হয়েছে।', 'ok');
        return true;
      },
      setCustChar: function (ch) {
        setCustChar(ch);
        $('custName').scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
      canvasEl: function () { return $('previewCanvas'); },
      listEl: function () { return $('sceneList'); },
      cardEl: function () { return $('sceneList').closest('.card'); },
      renderAnchorEl: function () { return $('btnRender'); },
      gotoPreview: function () { gotoStep('scenes'); },
      doRender: function () { renderMainVideo(); },
      onVoiceReady: function () {
        refreshP36UIs();
        gotoStep('aiedit');
        setStatus('aiEditStatus', '✅ ভয়েস তৈরি — চাইলে AI এডিট করুন, নইলে এক্সপোর্ট ধাপে যান।', 'ok');
      }
    };
    return p36AdapterObj;
  }
  function refreshP36UIs() {
    if (!P36 || !P) return;
    P36.normalizeProject(P);
    Object.keys(p36UIs).forEach(function (k) {
      if (p36UIs[k] && p36UIs[k].refresh) p36UIs[k].refresh();
    });
    var eff = P36.effectiveMusicId(P);
    var bgm = $('bgmSelect');
    if (bgm && eff && bgm.value !== eff
        && bgm.querySelector('option[value="' + eff + '"]')) bgm.value = eff;
    if ($('captionSize')) writeCaptionForm();
    var done = {
      topic: !!(P.topic && P.topic.trim()),
      script: P.scenes.length > 0,
      scenes: !!(P.p36 && P.p36.previewed),
      voice: !!voiceBlob
    };
    P36.highlightNext(P36_STEP_ORDER, currentStep, done);
  }
  function mountP36UIs() {
    if (!P36) return;
    var ad = p36Adapter();
    if (!p36UIs.flow && $('p36FlowBar')) p36UIs.flow = P36.mountFlowBar($('p36FlowBar'), ad);
    if (!p36UIs.story && $('p36StoryTools')) p36UIs.story = P36.mountStoryTools($('p36StoryTools'), ad);
    if (!p36UIs.voice && $('p36VoiceTools')) p36UIs.voice = P36.mountVoiceTools($('p36VoiceTools'), ad);
    if (!p36UIs.edit && $('p36EditTools')) p36UIs.edit = P36.mountEditTools($('p36EditTools'), ad);
    if (!p36UIs.folders && $('p36CharFolders')) p36UIs.folders = P36.mountCharacterFolders($('p36CharFolders'), ad);
    /* drag-drop AI answer files onto paste + script boxes */
    if ($('scriptPaste')) P36.attachDrop($('scriptPaste'), function (text) {
      $('scriptPaste').value = text;
      setStatus('scriptAiStatus', '✅ ফাইল নেওয়া হয়েছে — “পেস্ট করা স্ক্রিপ্ট বসান” চাপুন।', 'ok');
    });
    if ($('scriptText')) P36.attachDrop($('scriptText'), function (text) {
      $('scriptText').value = P36.cleanAiAnswer(text);
      P.script = $('scriptText').value;
      autosave(); refreshP36UIs();
      setStatus('scriptStatus', '✅ ফাইল থেকে স্ক্রিপ্ট নেওয়া হয়েছে — দৃশ্যে ভাগ করুন।', 'ok');
    });
  }

  /* ================= steps ================= */
  function gotoStep(step) {
    currentStep = step;
    document.querySelectorAll('[data-panel]').forEach(function (el) {
      el.hidden = el.getAttribute('data-panel') !== step;
    });
    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-step') === step);
    });
    if (step !== 'scenes') stopPlayer();
    if (step === 'home') { loadFolders(); renderProjectList(); renderReadyStoryLinks(); updateStorageUsage(); refreshP34UIs(); }
    if (step === 'script') renderSceneSummary();
    if (step === 'scenes') {
      renderSceneList(); drawPreviewFrame(player.t);
      renderMyChars(); renderCast();
      if (!custChar) setCustChar((P.cast && P.cast[1]) || DATA.CHARACTERS[1]);
      else drawCustPreview();
    }
    if (step === 'voice') { refreshTele(); if (voiceCleanupUI) voiceCleanupUI.refresh(); }
    if (step === 'export') { writeThumbForm(); refreshThumbSceneOptions(); drawThumb(); renderThumbCharGrid(); refreshP34UIs(); }
    refreshP36UIs();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString('bn-BD') + ' ' + d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
  }
  function renderFolderControls(allIdx) {
    var sel = $('projectFolderFilter'), chips = $('folderChips');
    if (sel) {
      sel.innerHTML = '<option value="all">সব ফোল্ডার</option>'
        + '<option value="none">ফোল্ডার ছাড়া</option>'
        + folderState.folders.map(function (f) {
            return '<option value="' + esc(f.id) + '">📁 ' + esc(f.name) + '</option>';
          }).join('');
      sel.value = filterFolder;
      if (sel.value !== filterFolder) { filterFolder = 'all'; sel.value = 'all'; }
    }
    if (!chips) return;
    function chip(value, label) {
      return '<button type="button" class="catchip' + (filterFolder === value ? ' active' : '')
        + '" data-folder-filter="' + esc(value) + '">' + esc(label) + '</button>';
    }
    var html = chip('all', 'সব') + chip('none', 'ফোল্ডার ছাড়া');
    folderState.folders.forEach(function (f) {
      var count = (allIdx || []).filter(function (m) {
        return projectFolderId(m.id) === f.id;
      }).length;
      html += chip(f.id, '📁 ' + f.name + ' (' + bnNum(count) + ')')
        + '<button type="button" class="folder-del" data-folder-del="' + esc(f.id)
        + '" aria-label="' + esc(f.name) + ' ফোল্ডার মুছুন" title="ফোল্ডার মুছুন (প্রজেক্ট মুছবে না)">✕</button>';
    });
    chips.innerHTML = html;
  }
  function renderProjectList() {
    loadFolders();
    var idx = readIndex().slice().sort(function (a, b) { return b.updated - a.updated; });
    renderFolderControls(idx);
    var box = $('projectList');
    if (!idx.length) { box.innerHTML = '<p class="muted">কোনো প্রজেক্ট নেই — উপরে টেমপ্লেট বেছে শুরু করুন।</p>'; return; }
    var q = projectSearchText.trim().toLowerCase();
    var filtered = idx.filter(function (m) {
      var fid = projectFolderId(m.id);
      if (filterFolder === 'none' && fid) return false;
      if (filterFolder !== 'all' && filterFolder !== 'none' && fid !== filterFolder) return false;
      if (q) {
        var hay = (m.name + ' ' + templateById(m.template).label + ' ' + folderName(fid)).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (!filtered.length) {
      box.innerHTML = '<p class="muted">খোঁজে কিছু মেলেনি — অন্য নাম লিখে বা ফোল্ডার বদলে আবার দেখুন।</p>';
      return;
    }
    box.innerHTML = filtered.map(function (m) {
      var tpl = templateById(m.template);
      var fid = projectFolderId(m.id);
      var folderOpts = '<option value="">ফোল্ডার ছাড়া</option>'
        + folderState.folders.map(function (f) {
            return '<option value="' + esc(f.id) + '"' + (f.id === fid ? ' selected' : '')
              + '>📁 ' + esc(f.name) + '</option>';
          }).join('');
      return '<div class="proj-card"><div class="proj-head"><b>' + tpl.icon + ' ' + esc(m.name) + '</b>'
        + (P && P.id === m.id ? '<span class="pill ok">খোলা আছে</span>' : '')
        + (fid ? '<span class="pill idle">📁 ' + esc(folderName(fid)) + '</span>' : '')
        + '<span class="muted">' + esc(tpl.label) + ' · ' + esc(m.format || '9:16') + ' · '
        + bnNum(m.scenes || 0) + 'টি দৃশ্য · ' + fmtDate(m.updated) + '</span>'
        + '<span style="margin-left:auto"></span>'
        + '<button type="button" class="btn sm" data-proj-open="' + m.id + '">খুলুন</button>'
        + '<button type="button" class="btn ghost sm" data-proj-dup="' + m.id + '">কপি</button>'
        + '<button type="button" class="btn ghost sm" data-proj-rename="' + m.id + '">নাম বদলান</button>'
        + '<button type="button" class="btn ghost sm" data-proj-export="' + m.id + '">JSON</button>'
        + '<button type="button" class="btn red sm" data-proj-del="' + m.id + '">মুছুন</button>'
        + '</div><div style="margin-top:8px;max-width:320px"><label>ফোল্ডার</label>'
        + '<select data-proj-folder="' + m.id + '" aria-label="' + esc(m.name)
        + ' কোন ফোল্ডারে রাখবেন">' + folderOpts + '</select></div></div>';
    }).join('');
  }
  function renderReadyStoryLinks() {
    var countEl = $('readyStoryCount'), box = $('readyStoryLinks');
    var stories = DATA.STORIES || [];
    if (countEl) countEl.textContent = 'কার্টুন স্টুডিও ২-তে ' + bnNum(stories.length)
      + 'টি নিজের লেখা রেডি গল্প — তালিকা খুলুন';
    if (!box) return;
    box.innerHTML = stories.slice(0, 4).map(function (st) {
      return '<div class="scene-row"><b>' + esc(st.title) + '</b> '
        + '<span class="muted">' + esc(st.cat) + ' · ' + esc(st.format) + ' · প্রায় '
        + bnNum(st.length) + ' সেকেন্ড</span> '
        + '<a class="btn ghost sm" style="text-decoration:none;float:right" href="'
        + '../cartoon-studio-2/cartoon-studio-2.html?story=' + encodeURIComponent(st.id)
        + '">📖 এই গল্প দিয়ে শুরু করুন</a></div>';
    }).join('');
  }
  function renderTemplates() {
    var html = TEMPLATES.map(function (t) {
      return '<button type="button" class="startcard tplcard' + (P && P.template === t.id ? ' selected' : '')
        + '" data-template="' + t.id + '"><span class="big">' + t.icon + '</span><b>' + esc(t.label)
        + '</b><span>' + esc(t.desc) + ' · ' + t.format + ' · ~' + bnNum(t.length) + ' সেকেন্ড</span></button>';
    }).join('');
    $('templateGrid').innerHTML = html;
    $('templateGrid2').innerHTML = html;
  }

  /* ================= script parsing + scene split ================= */
  function setFromText(text) {
    var t = String(text || '');
    var rules = [
      [/মসজিদ/, 'mosque-exterior'], [/চায়ের দোকান|চা দোকান/, 'tea-stall'],
      [/স্কুল|ক্লাস/, 'school'], [/বাজার|দোকানপাট|মার্কেট/, 'market'],
      [/হাসপাতাল|ডাক্তারখানা/, 'hospital'], [/নদী/, 'river'],
      [/বন|জঙ্গল/, 'forest'], [/রাজপ্রাসাদ|প্রাসাদ/, 'palace'],
      [/ল্যাব|গবেষণা/, 'lab'], [/শহর|রাস্তা/, 'city-street'],
      [/মাঠ|ধানক্ষেত|ক্ষেত/, 'field'], [/উঠান|বাড়ির সামনে/, 'village-home-exterior'],
      [/রাত/, 'night']
    ];
    for (var i = 0; i < rules.length; i++) if (rules[i][0].test(t)) return rules[i][1];
    return templateById(P.template).set;
  }
  function todFromText(text) {
    var t = String(text || '');
    if (/রাত|মধ্যরাত/.test(t)) return 'night';
    if (/সন্ধ্যা|বিকেল|গোধূলি/.test(t)) return 'evening';
    return 'day';
  }
  function parseScriptLines(script) {
    var items = [];
    String(script || '').split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line) return;
      var mScene = line.match(/^\[(?:দৃশ্য|Scene)\s*[:：]\s*(.+?)\]\s*(.*)$/i);
      if (mScene) {
        items.push({ type: 'scene', desc: mScene[1].trim() });
        if (mScene[2].trim()) items.push({ type: 'narration', text: mScene[2].trim() });
        return;
      }
      var mDlg = line.match(/^\[(?:চরিত্র|Character)\s*[:：]\s*(.+?)\]\s*(.+)$/i)
        || line.match(/^([^:：\[\]]{1,30})\s*[:：]\s*(.+)$/);
      if (mDlg && mDlg[2] && mDlg[2].trim() && !/^(https?|Title|Description|Tags|Caption)$/i.test(mDlg[1].trim())) {
        /* plain "নাম: কথা" only counts when the name is a known cast member
           or short — otherwise treat as narration */
        var name = mDlg[1].trim();
        var known = (P.cast || []).concat(myCharacters()).some(function (c) { return c.name === name || c.name.indexOf(name) >= 0 || name.indexOf(c.name) >= 0; });
        if (known || line.charAt(0) === '[') {
          items.push({ type: 'dialogue', speaker: name, text: mDlg[2].trim() });
          return;
        }
      }
      items.push({ type: 'narration', text: line });
    });
    return items;
  }
  /* Script format checker (Phase 34, ported from CS2's checkScript and
     extended for Magic: malformed bracket lines are hard errors with
     Bangla guidance; format-less plain scripts only warn, because Magic
     can still split them line/paragraph-wise). */
  function checkScript(script) {
    var errors = [], warnings = [];
    var text = String(script || '');
    if (!text.trim()) {
      errors.push('স্ক্রিপ্ট খালি — আগে গল্প লিখুন বা AI দিয়ে বানান।');
      return { errors: errors, warnings: warnings, sceneCount: 0, dlgCount: 0 };
    }
    /* Phase 36: scene-first plan / plain "রাফি বলল" / JSON plan are valid */
    if (P36) {
      try {
        var parsed = P36.parseStory(text, {
          cast: P.cast || [], myChars: myCharacters(), length: P.length || 0,
          splitMode: P.splitMode || 'auto'
        });
        var pDlg = parsed.reduce(function (n, sc) { return n + (sc.dialogue || []).length; }, 0);
        if (!pDlg) warnings.push('কোনো সংলাপ পাওয়া যায়নি — "রাফি বলল, ..." বা "রাফি: ..." বা [চরিত্র: নাম] সংলাপ এভাবে লিখলে ভিডিও জীবন্ত হবে।');
        if (parsed.length > 40) warnings.push('দৃশ্য অনেক বেশি (' + bnNum(parsed.length) + 'টি) — রেন্ডারে সময় বেশি লাগবে।');
        return { errors: errors, warnings: warnings,
          sceneCount: parsed.length, dlgCount: pDlg };
      } catch (e) { /* fall through to the classic checker */ }
    }
    if (/```/.test(text)) {
      warnings.push('স্ক্রিপ্টে ``` (কোড ব্লকের চিহ্ন) আছে — AI-এর উত্তর থেকে শুধু স্ক্রিপ্টের লাইনগুলো রাখুন।');
    }
    var sceneCount = 0, dlgCount = 0, seenScene = false, warnedBeforeScene = false;
    var knownNames = (P.cast || []).concat(myCharacters()).map(function (c) { return c.name; });
    var unknown = {};
    text.split(/\r?\n/).forEach(function (raw, i) {
      var line = raw.trim(), lineNo = i + 1;
      if (!line) return;
      var mScene = line.match(/^\[(?:দৃশ্য|Scene)\s*[:：]\s*(.*?)\]\s*(.*)$/i);
      var mDlg = line.match(/^\[(?:চরিত্র|Character)\s*[:：]\s*(.*?)\]\s*(.*)$/i);
      if (mScene) {
        sceneCount++; seenScene = true;
        if (!mScene[1].trim()) {
          errors.push('লাইন ' + bnNum(lineNo) + ': দৃশ্যের বর্ণনা খালি — জায়গার নাম লিখুন, যেমন [দৃশ্য: চায়ের দোকান, বিকেল]।');
        }
        return;
      }
      if (mDlg) {
        dlgCount++;
        if (!seenScene && !warnedBeforeScene) {
          warnings.push('লাইন ' + bnNum(lineNo) + ': দৃশ্য শুরুর আগেই সংলাপ এসেছে — প্রথম লাইনটি [দৃশ্য: ...] দিয়ে শুরু করুন।');
          warnedBeforeScene = true;
        }
        var speaker = mDlg[1].trim(), dlgText = mDlg[2].trim();
        if (!speaker) {
          errors.push('লাইন ' + bnNum(lineNo) + ': [চরিত্র: ]-তে নাম নেই — এভাবে লিখুন: [চরিত্র: টুনটুন] সংলাপ।');
        }
        if (!dlgText) {
          errors.push('লাইন ' + bnNum(lineNo) + ': সংলাপ খালি — নামের পর কথা লিখুন, যেমন [চরিত্র: ' + (speaker || 'টুনটুন') + '] মা, আমি এসেছি!');
        }
        if (speaker && knownNames.length
            && !knownNames.some(function (n) { return n === speaker || n.indexOf(speaker) >= 0 || speaker.indexOf(n) >= 0; })) {
          unknown[speaker] = true;
        }
        if (dlgText.length > 160) {
          warnings.push('লাইন ' + bnNum(lineNo) + ': সংলাপ অনেক লম্বা (' + bnNum(dlgText.length) + ' অক্ষর) — ছোট ছোট লাইনে ভাগ করলে পড়তে সুবিধা হবে।');
        }
        return;
      }
      if (line.charAt(0) === '[') {
        /* bracket line that matches neither format = malformed */
        if (/^\[(?:দৃশ্য|Scene)\b/i.test(line)) {
          errors.push('লাইন ' + bnNum(lineNo) + ': দৃশ্যের লাইন ঠিকমতো লেখা হয়নি — এভাবে লিখুন: [দৃশ্য: গ্রামের ঘরের ভেতর, সকাল] (কোলন ও শেষের ] দরকার)।');
        } else if (/^\[(?:চরিত্র|Character)\b/i.test(line)) {
          errors.push('লাইন ' + bnNum(lineNo) + ': চরিত্রের লাইন ঠিকমতো লেখা হয়নি — এভাবে লিখুন: [চরিত্র: টুনটুন] সংলাপ (কোলন ও ] দরকার)।');
        } else {
          errors.push('লাইন ' + bnNum(lineNo) + ': এই লাইনটি ফরম্যাটের বাইরে — [দৃশ্য: জায়গা, সময়] অথবা [চরিত্র: নাম] সংলাপ ব্যবহার করুন, নইলে ব্র্যাকেট ছাড়া সাধারণ লাইনে লিখুন।');
        }
        return;
      }
      if (!seenScene && sceneCount === 0 && !warnedBeforeScene
          && /\[(?:দৃশ্য|Scene)\s*[:：]/i.test(text)) {
        warnings.push('লাইন ' + bnNum(lineNo) + ': দৃশ্য শুরুর আগেই লেখা এসেছে — প্রথম লাইনটি [দৃশ্য: ...] দিয়ে শুরু করুন।');
        warnedBeforeScene = true;
      }
      if (line.length > 220) {
        warnings.push('লাইন ' + bnNum(lineNo) + ': লাইনটি অনেক লম্বা — ছোট করে ভাগ করলে ভয়েস ও ক্যাপশনে সুবিধা হবে।');
      }
    });
    if (!sceneCount && !errors.length) {
      warnings.push('কোনো [দৃশ্য: ...] লাইন নেই — ফরম্যাট ছাড়া লেখা লাইন/অনুচ্ছেদ ধরে দৃশ্যে ভাগ হবে। ভালো ফলের জন্য প্রতিটি দৃশ্য এভাবে শুরু করুন: [দৃশ্য: গ্রামের ঘরের ভেতর, সকাল]');
    }
    if (!dlgCount && !errors.length) {
      warnings.push('কোনো সংলাপ নেই — [চরিত্র: নাম] সংলাপ এভাবে লাইন যোগ করলে ভিডিও জীবন্ত হবে।');
    }
    Object.keys(unknown).forEach(function (name) {
      warnings.push('“' + name + '” কাস্টে বা আমার চরিত্রে নেই — দৃশ্য বানানোর সময় তাকে ডিফল্ট পোশাকে যোগ করা হবে। চাইলে “দৃশ্য ও চরিত্র” ধাপে আগে কাস্টে যোগ করুন।');
    });
    if (sceneCount > 40) {
      warnings.push('দৃশ্য অনেক বেশি (' + bnNum(sceneCount) + 'টি) — রেন্ডারে সময় বেশি লাগবে।');
    }
    return { errors: errors, warnings: warnings, sceneCount: sceneCount, dlgCount: dlgCount };
  }
  function runScriptCheck() {
    P.script = $('scriptText').value;
    var res = checkScript(P.script);
    var html = '<ul class="checklist">';
    res.errors.forEach(function (m) { html += '<li class="bad">❌ ' + esc(m) + '</li>'; });
    res.warnings.forEach(function (m) { html += '<li class="warnli">⚠️ ' + esc(m) + '</li>'; });
    if (!res.errors.length) {
      html += '<li class="good">✅ ফরম্যাট ঠিক আছে — ' + bnNum(res.sceneCount)
        + 'টি দৃশ্য, ' + bnNum(res.dlgCount) + 'টি সংলাপের লাইন।</li>';
    }
    html += '</ul>';
    $('scriptCheckResult').innerHTML = html;
    return res;
  }
  function expressionFromText(text) {
    var t = String(text || '');
    if (/হা হা|হাস|মজা|খুশি|ধন্যবাদ|আলহামদুলিল্লাহ/.test(t)) return 'happy';
    if (/দুঃখ|কাঁদ|মন খারাপ|আফসোস/.test(t)) return 'sad';
    if (/রাগ|চুপ|ধমক/.test(t)) return 'angry';
    if (/ওমা|কী!|অবাক|সত্যি\?|হায়/.test(t)) return 'surprised';
    return 'neutral';
  }
  function estimateDuration(text) {
    var chars = String(text || '').replace(/\s+/g, '').length;
    return Math.max(2, Math.min(12, 1.2 + chars / 14));
  }
  function makeScene(desc, dialogue, narration) {
    var names = [];
    dialogue.forEach(function (d) { if (names.indexOf(d.speaker) < 0) names.push(d.speaker); });
    if (!names.length) names = (P.cast || []).slice(0, 2).map(function (c) { return c.name; });
    var chars = names.slice(0, 4).map(function (name, i) {
      var base = (P.cast || []).concat(myCharacters()).filter(function (c) {
        return c.name === name || c.name.indexOf(name) >= 0 || name.indexOf(c.name) >= 0;
      })[0];
      if (!base) {
        base = DATA.CHARACTERS.filter(function (c) { return c.name === name; })[0]
          || { name: name, outfit: i % 2 ? 'hijab' : 'panjabi-topi', age: 'adult', skinKey: 'medium',
               hair: 'short', beard: false, glasses: false, cap: false, kind: 'human',
               color: ENGINE.PALETTE[i % ENGINE.PALETTE.length], scale: 1 };
      }
      var ch = clone(base);
      ch.name = name;
      var firstLine = dialogue.filter(function (d) { return d.speaker === name; })[0];
      ch.expression = firstLine ? expressionFromText(firstLine.text) : 'neutral';
      /* Phase 35: speakers talk (mouth animates), others stand calm */
      ch.action = firstLine ? 'talk' : 'idle';
      ch.pose = 'stand';
      ch.x = names.length <= 1 ? 0.5 : 0.26 + (0.48 * i) / Math.max(1, Math.min(names.length, 4) - 1);
      ch.flip = i % 2 === 1;
      return ch;
    });
    var spoken = narration + ' ' + dialogue.map(function (d) { return d.text; }).join(' ');
    var newSet = setFromText(desc);
    return {
      duration: Math.round(estimateDuration(spoken) * 2) / 2,
      set: newSet, timeOfDay: todFromText(desc),
      /* Phase 36: new scenes start with a static camera */
      camera: 'static', lighting: 'auto', furniture: 'auto', room: null,
      wallDecor: 'auto', mode: 'normal', props: [],
      ambience: P36 ? P36.ambienceForScene({ set: newSet, narration: narration, dialogue: dialogue }) : '',
      characters: chars, dialogue: dialogue, narration: narration,
      subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1, captionBg: true,
      captionPosition: 'bottom', captionBgStyle: 'dark', sfx: '',
      imageSource: 'canvas', imagePrompt: '', bgImage: '', imageNote: ''
    };
  }
  function scriptToScenes(script, mode) {
    /* Phase 36 story logic (scene-first consistency, speaker/addressed,
       phone/memory/device, negation, give-take, age swaps). Existing
       scene images/cutouts/elements survive a re-split when the scene
       at the same index keeps the same set. */
    if (P36) {
      var tpl = templateById(P.template);
      var p36Scenes = P36.parseStory(script, {
        cast: P.cast || [], myChars: myCharacters(),
        defaultSet: tpl.set || 'village-home-interior',
        length: P.length || 0, splitMode: mode || 'auto'
      });
      var oldScenes = P.scenes || [];
      p36Scenes.forEach(function (sc, i) {
        sc.imageSource = 'canvas'; sc.imagePrompt = '';
        sc.bgImage = ''; sc.imageNote = '';
        if (sc.sfx == null) sc.sfx = '';
        if (sc.captionSize == null) sc.captionSize = 1;
        var old = oldScenes[i];
        if (old && old.set === sc.set) {
          sc.imageSource = old.imageSource || 'canvas';
          sc.imagePrompt = old.imagePrompt || '';
          sc.bgImage = old.bgImage || '';
          sc.imageNote = old.imageNote || '';
          if (old.cutoutImage) sc.cutoutImage = old.cutoutImage;
          if (old.elements) sc.elements = old.elements;
          if (old.sfx) sc.sfx = old.sfx;
        }
      });
      return p36Scenes;
    }
    var scenes = [];
    var hasMarkers = /\[(?:দৃশ্য|Scene)\s*[:：]/i.test(script || '');
    if (mode === 'line' || mode === 'para' || (mode === 'auto' && !hasMarkers)) {
      var chunks;
      if (mode === 'para') {
        chunks = String(script || '').split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (chunks.length <= 1) chunks = String(script || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      } else {
        chunks = String(script || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      }
      chunks.forEach(function (chunk) {
        var items = parseScriptLines(chunk);
        var dialogue = items.filter(function (i) { return i.type === 'dialogue'; })
          .map(function (i) { return { speaker: i.speaker, text: i.text }; });
        var narration = items.filter(function (i) { return i.type === 'narration'; })
          .map(function (i) { return i.text; }).join(' ');
        var descItem = items.filter(function (i) { return i.type === 'scene'; })[0];
        scenes.push(makeScene(descItem ? descItem.desc : chunk, dialogue, narration));
      });
    } else {
      var items = parseScriptLines(script);
      var cur = null;
      function ensure(desc) {
        cur = { desc: desc || '', dialogue: [], narration: [] };
        scenes.push(cur);
        return cur;
      }
      items.forEach(function (it) {
        if (it.type === 'scene') ensure(it.desc);
        else {
          if (!cur) ensure('');
          if (it.type === 'dialogue') cur.dialogue.push({ speaker: it.speaker, text: it.text });
          else cur.narration.push(it.text);
        }
      });
      scenes = scenes.map(function (s) {
        return makeScene(s.desc, s.dialogue, s.narration.join(' '));
      });
    }
    /* scale toward the target length when far off */
    var total = scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    var target = P.length || 45;
    if (scenes.length && total > 0 && (total < target * 0.55 || total > target * 1.8)) {
      var f = target / total;
      scenes.forEach(function (sc) { sc.duration = Math.max(1.5, Math.round(sc.duration * f * 2) / 2); });
    }
    return scenes;
  }
  function scriptLinesForVoice(script) {
    if (P36) {
      return P36.voiceScriptText(script,
        P && P.scenes && P.scenes.length ? P.scenes : null)
        .split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    }
    return parseScriptLines(script)
      .filter(function (i) { return i.type === 'dialogue' || i.type === 'narration'; })
      .map(function (i) { return i.text; })
      .filter(function (t) { return t && t.trim(); });
  }
  function sceneSpokenText(sc) {
    var parts = [];
    if (sc.narration) parts.push(sc.narration);
    (sc.dialogue || []).forEach(function (d) { parts.push(d.text); });
    return parts.join(' ');
  }

  /* ================= Gemini text (BYOK + failover) ================= */
  var GEMINI_TEXT_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  function geminiTextOnce(model, key, prompt) {
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model
      + ':generateContent?key=' + encodeURIComponent(key), {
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
          try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) {}
          var err = new Error(msg); err.status = r.status;
          throw err;
        });
      }
      return r.json();
    }).then(function (j) {
      var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      var txt = '';
      parts.forEach(function (pt) { if (pt.text) txt += pt.text; });
      if (!txt.trim()) throw new Error('Gemini খালি উত্তর দিয়েছে।');
      return txt;
    });
  }
  function geminiText(prompt) {
    return TTS.withKeyFailover('gemini', null, function (entry) {
      var chain = Promise.reject(new Error('শুরু'));
      GEMINI_TEXT_MODELS.forEach(function (model) {
        chain = chain.catch(function (prevErr) {
          if (prevErr && [401, 402, 429].indexOf(prevErr.status) >= 0) throw prevErr;
          return geminiTextOnce(model, entry.key, prompt);
        });
      });
      return chain;
    }, 'Gemini key দেওয়া হয়নি। কথাশিল্পী বা AI Video Maker-এ নিজের ফ্রি Gemini key সংরক্ষণ করুন, অথবা কপি-পেস্ট পদ্ধতি ব্যবহার করুন।');
  }
  function dialectLabel(id) {
    var d = DATA.DIALECTS.filter(function (x) { return x.id === id; })[0];
    return d ? d.label : id;
  }
  /* Phase 34: English US/UK spelling + voice guidance */
  function dialectGuidance(id) {
    if (id === 'english-us') {
      return 'American English-এ লিখবে: US বানান (color, favorite, center, organize) ও আমেরিকান শব্দ ব্যবহার করবে।';
    }
    if (id === 'english-uk') {
      return 'British English-এ লিখবে: UK বানান (colour, favourite, centre, organise) ও ব্রিটিশ শব্দ ব্যবহার করবে।';
    }
    return '';
  }
  function dialectHintText(id) {
    if (id === 'english-us') return 'US বানান (color, favorite) — ভয়েসে Edge “English US” বাছুন।';
    if (id === 'english-uk') return 'UK বানান (colour, favourite) — ভয়েসে Edge “English UK” বাছুন।';
    return '';
  }
  function cleanAiScript(text) {
    if (P36) return P36.cleanAiAnswer(text);
    return String(text || '').replace(/```(?:\w+)?/g, '').trim();
  }
  function buildScriptPrompt() {
    readTopicForm();
    var tpl = templateById(P.template);
    if (P36) {
      return P36.buildAiPrompt({
        title: P.title, topic: P.topic, templateLabel: tpl.label,
        guidance: tpl.guidance, format: P.format, length: P.length,
        dialectLabel: dialectLabel(P.dialect),
        dialectGuidance: dialectGuidance(P.dialect),
        castNames: P.cast.map(function (c) { return c.name; }).join(', '),
        partsExpected: (P.p36 && P.p36.split && P.p36.split.partsExpected) || 1
      });
    }
    var castNames = P.cast.map(function (c) { return c.name; }).join(', ');
    return [
      'তুমি বাংলা ভিডিওর স্ক্রিপ্ট লেখক। নিচের টপিক দিয়ে একটি সম্পূর্ণ ভিডিওর স্ক্রিপ্ট লেখো।',
      '',
      'ভিডিওর ধরন (টেমপ্লেট): ' + tpl.label,
      'শিরোনাম: ' + (P.title || '(তুমি একটি আকর্ষণীয় শিরোনাম দাও)'),
      'টপিক/আইডিয়া: ' + (P.topic || 'পরিবার নিয়ে মজার ও শিক্ষণীয় একটি গল্প'),
      'ভিডিওর আকার: ' + P.format + ', লক্ষ্য দৈর্ঘ্য: প্রায় ' + P.length + ' সেকেন্ড',
      'স্ক্রিপ্টের ভাষা/উপভাষা: ' + dialectLabel(P.dialect) + ' (সংলাপ এই ভাষাতেই লিখবে)'
        + (dialectGuidance(P.dialect) ? ' ' + dialectGuidance(P.dialect) : ''),
      'চরিত্র: ' + castNames,
      'ধরন অনুযায়ী নির্দেশনা: ' + tpl.guidance,
      '',
      'নিয়ম:',
      '- পরিবার-বান্ধব পরিষ্কার ভাষা; অশ্লীলতা, ধর্ম নিয়ে ঠাট্টা বা হারাম বিষয় নয়।',
      '- পোশাক শালীন: মহিলারা হিজাব/শালীন পোশাকে, পুরুষরা পাঞ্জাবি-টুপিতে — বর্ণনায় তা মাথায় রাখো।',
      '- প্রতিটি দৃশ্য শুরু হবে এই ফরম্যাটে: [দৃশ্য: জায়গার বর্ণনা, সময়]  (যেমন: [দৃশ্য: চায়ের দোকান, বিকেল])',
      '- সংলাপের প্রতিটি লাইন: [চরিত্র: নাম] সংলাপ',
      '- কথকের বর্ণনা সাধারণ লাইনে (কোনো ব্র্যাকেট ছাড়া)।',
      '- জায়গা হতে পারে: ঘরের ভেতর, বাড়ির উঠান, চায়ের দোকান, স্কুল, মাঠ, মসজিদের সামনে, শহরের রাস্তা, বাজার, নদীর পাড়, বন, হাসপাতাল, রাজপ্রাসাদ, বিজ্ঞান ল্যাব, রাতের গ্রাম।',
      '- মোট দৃশ্য এমনভাবে রাখো যাতে মোট দৈর্ঘ্য প্রায় ' + P.length + ' সেকেন্ড হয়; প্রতিটি সংলাপ ছোট ও প্রাণবন্ত।',
      '- শুধু স্ক্রিপ্টটাই দাও — ভূমিকা বা ব্যাখ্যা দিও না।'
    ].join('\n');
  }
  function readTopicForm() {
    if (!P) return;
    P.title = $('projTitle').value.trim();
    P.topic = $('topicText').value;
    P.format = $('formatSel').value;
    P.length = Math.max(10, Math.min(600, parseInt($('lengthSel').value, 10) || 45));
    P.dialect = $('dialectSel').value;
    P.style = $('styleSel').value;
    if (P.title && (!P.name || P.name.indexOf('নতুন ') === 0)) P.name = P.title;
  }
  function writeTopicForm() {
    $('projTitle').value = P.title || '';
    $('topicText').value = P.topic || '';
    $('topicText').placeholder = templateById(P.template).topicHint;
    $('formatSel').value = P.format || '9:16';
    $('lengthSel').value = P.length || 45;
    $('dialectSel').value = P.dialect || 'sohoj-bangla';
    if ($('dialectHint')) $('dialectHint').textContent = dialectHintText(P.dialect);
    $('styleSel').value = P.style || 'gram-bangla-2d';
    renderTemplates();
  }
  function applyScript(script, statusId) {
    P.script = cleanAiScript(script);
    $('scriptText').value = P.script;
    P.scenes = scriptToScenes(P.script, P.splitMode || 'auto');
    if (P36) { P36.autoPlaceAmbience(P.scenes); P36.normalizeProject(P); }
    autosave();
    renderSceneSummary();
    voiceTextFromScript();
    refreshTele();
    var check = runScriptCheck();
    var appliedMsg = '✅ স্ক্রিপ্ট বসেছে — ' + bnNum(P.scenes.length) + 'টি দৃশ্যে ভাগ হয়েছে (মোট প্রায় '
      + bnNum(scenesTotal().toFixed(1)) + ' সেকেন্ড)। দৃশ্য ও চরিত্র ধাপে সাজান।'
      + (check.errors.length
        ? ' ⚠️ ফরম্যাটে ' + bnNum(check.errors.length) + 'টি ভুল আছে — নিচের যাচাইয়ের ফল দেখে ঠিক করুন।'
        : '');
    setStatus(statusId, appliedMsg, check.errors.length ? 'err' : 'ok');
    refreshP36UIs();
    if (!check.errors.length && statusId !== 'aiEditStatus') {
      gotoStep('scenes');
      setStatus('editStatus', appliedMsg, 'ok');
    }
  }
  function renderSceneSummary() {
    var box = $('sceneSummaryList');
    if (!P.scenes.length) {
      box.innerHTML = '<p class="muted">কোনো দৃশ্য নেই — স্ক্রিপ্ট লিখে “দৃশ্যে ভাগ করুন” চাপুন।</p>';
      return;
    }
    box.innerHTML = P.scenes.map(function (sc, i) {
      var setLabel = (ENGINE.SETS.filter(function (s) { return s.id === sc.set; })[0] || {}).label || sc.set;
      var text = sceneSpokenText(sc).slice(0, 90);
      return '<div class="scene-row"><b>দৃশ্য ' + bnNum(i + 1) + '</b> · ' + esc(setLabel)
        + ' · ~' + bnNum((sc.duration || 4).toFixed(1)) + ' সেকেন্ড'
        + '<span style="float:right">'
        + '<button type="button" class="btn ghost sm" data-sum-up="' + i + '">⬆</button> '
        + '<button type="button" class="btn ghost sm" data-sum-down="' + i + '">⬇</button> '
        + '<button type="button" class="btn red sm" data-sum-del="' + i + '">মুছুন</button></span>'
        + '<div class="muted">' + esc(text || '(কোনো সংলাপ/বর্ণনা নেই)') + '</div></div>';
    }).join('');
  }

  /* ================= scenes: preview player ================= */
  var player = { playing: false, t: 0, raf: 0, lastTs: 0 };
  var bgImageCache = {};
  function bgImageFor(sc) {
    if (!sc.bgImage) return null;
    var img = bgImageCache[sc.bgImage.slice(0, 64) + sc.bgImage.length];
    if (!img) {
      img = new Image();
      img.src = sc.bgImage;
      bgImageCache[sc.bgImage.slice(0, 64) + sc.bgImage.length] = img;
    }
    return (img.complete && img.naturalWidth) ? img : null;
  }
  function normScenes() {
    return (P.scenes || []).map(function (sc, i) {
      var norm = ENGINE.normalizeScene(sc, i);
      norm.timeOfDay = normTod(sc.timeOfDay); /* Phase 45 */
      norm.weather = sc.weather || 'sunny';
      return norm;
    });
  }
  function scenesTotal() {
    return (P.scenes || []).reduce(function (s, sc) { return s + (sc.duration || 4); }, 0);
  }
  function outputSize(format, res) {
    /* Phase 35: shared sizes incl. 4:5 (1080x1350) + 21:9 (2520x1080) */
    if (P35) return P35.outputSize(format, res);
    var long = res === '720' ? 1280 : 1920;
    var short = res === '720' ? 720 : 1080;
    if (format === '9:16') return [short, long];
    if (format === '1:1') return [short, short];
    return [long, short];
  }
  function sceneAtTime(t) {
    var acc = 0;
    for (var i = 0; i < P.scenes.length; i++) {
      var d = P.scenes[i].duration || 4;
      if (t < acc + d || i === P.scenes.length - 1) return { idx: i, local: Math.max(0, t - acc), start: acc };
      acc += d;
    }
    return { idx: 0, local: 0, start: 0 };
  }
  /* Phase 34: caption style presets (global, applied in preview + render) */
  var CAPTION_PRESETS = {
    'default': { size: 100, color: '#ffffff', position: 'bottom', bgStyle: 'dark' },
    'big-yellow': { size: 140, color: '#fde047', position: 'bottom', bgStyle: 'dark' },
    'top': { size: 100, color: '#ffffff', position: 'top', bgStyle: 'dark' },
    'center-brand': { size: 115, color: '#ffffff', position: 'center', bgStyle: 'brand' },
    'light-box': { size: 100, color: '#1e293b', position: 'bottom', bgStyle: 'light' },
    'no-box': { size: 110, color: '#ffffff', position: 'bottom', bgStyle: 'none' }
  };
  function captionStyleOf() {
    var cs = (P && P.captionStyle) || {};
    return {
      size: Math.max(60, Math.min(180, parseInt(cs.size, 10) || 100)) / 100,
      color: /^#[0-9a-fA-F]{6}$/.test(cs.color || '') ? cs.color : '#ffffff',
      position: ['bottom', 'top', 'center'].indexOf(cs.position) >= 0 ? cs.position : 'bottom',
      bgStyle: ['dark', 'light', 'brand', 'none'].indexOf(cs.bgStyle) >= 0 ? cs.bgStyle : 'dark'
    };
  }
  function drawCaption(ctx, W, H, text) {
    if (!text) return;
    if (ENGINE.drawSubtitle) { ENGINE.drawSubtitle(ctx, W, H, text, captionStyleOf()); return; }
    /* fallback if an older engine is cached */
    var fontSize = Math.min(W, H) * 0.045;
    ctx.font = '700 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(text).slice(0, 80), W / 2, H - fontSize);
  }
  /* ===== Phase 34 Part 2: word captions + brand kit helpers ===== */
  function brandKit() { return (P34 && P && P.brandKitId) ? P34.getKit(P.brandKitId) : null; }
  function introDur() { return P34 ? P34.introDur(brandKit()) : 0; }
  function outroDur() { return P34 ? P34.outroDur(brandKit()) : 0; }
  function totalWithBrand() { return scenesTotal() + introDur() + outroDur(); }
  function sceneCaptionLines(sc) {
    if (sc.captionText && sc.captionText.trim()) return [sc.captionText.trim()];
    var lines = [];
    if (sc.narration && sc.narration.trim()) lines.push(sc.narration.trim());
    (sc.dialogue || []).forEach(function (d) {
      if (d.text && d.text.trim()) lines.push((d.speaker ? d.speaker + ': ' : '') + d.text.trim());
    });
    return lines;
  }
  /* current caption line + progress inside it (honest approximation) */
  function captionLineAt(sc, local) {
    var lines = sceneCaptionLines(sc);
    if (!lines.length) return null;
    var dur = Math.max(0.4, sc.duration || 4);
    var weights = lines.map(function (t) { return 4 + t.length; });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var acc = 0;
    for (var i = 0; i < lines.length; i++) {
      var d = dur * weights[i] / total;
      if (local < acc + d || i === lines.length - 1) {
        return { text: lines[i], progress: Math.max(0, Math.min(1, (local - acc) / d)) };
      }
      acc += d;
    }
    return { text: lines[0], progress: 0 };
  }
  function subtitleCues() {
    if (P36 && P && P.p36 && P.p36.alignment && P.p36.alignment.lines
        && P.p36.alignment.lines.length) {
      return P.p36.alignment.lines.map(function (l) {
        return { start: introDur() + l.start, end: introDur() + l.end,
          text: (l.speaker && l.speaker !== 'কথক' ? l.speaker + ': ' : '') + l.text };
      });
    }
    if (!P34) return [];
    return P34.cuesFromScenes(P.scenes, sceneCaptionLines,
      function (sc) { return sc.duration || 4; }, introDur());
  }
  var logoImageCache = { src: '', img: null };
  function logoImageEl() {
    if (!P || !P.logoImage) return null;
    if (logoImageCache.src !== P.logoImage) {
      var img = new Image();
      img.src = P.logoImage;
      logoImageCache = { src: P.logoImage, img: img };
      img.onload = function () { if (currentStep === 'scenes') drawPreviewFrame(player.t); };
    }
    var el = logoImageCache.img;
    return (el && el.complete && el.naturalWidth) ? el : null;
  }
  /* Logo/name overlay: text (P.watermark, legacy key) and/or uploaded
     image, at the chosen corner. opts.logo === false hides it (thumbnail
     background), opts.watermark overrides the text. */
  function drawLogo(ctx, W, H, opts) {
    if (opts && opts.logo === false) return;
    var text = (opts && opts.watermark !== undefined) ? opts.watermark : (P.watermark || '');
    var img = (opts && opts.logoImage === false) ? null : logoImageEl();
    if (!text && !img) return;
    var pos = P.logoPosition || 'top-right';
    var scale = Math.max(40, Math.min(220, parseInt(P.logoSize, 10) || 100)) / 100;
    var pad = Math.min(W, H) * 0.025;
    var right = pos.indexOf('right') >= 0, bottom = pos.indexOf('bottom') >= 0;
    var x = right ? W - pad : pad;
    var y = bottom ? H - pad : pad;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 6;
    if (img) {
      var ih = H * 0.085 * scale;
      var iw = ih * (img.naturalWidth / img.naturalHeight);
      var maxW = W * 0.42;
      if (iw > maxW) { iw = maxW; ih = iw * (img.naturalHeight / img.naturalWidth); }
      ctx.drawImage(img, right ? x - iw : x, bottom ? y - ih : y, iw, ih);
      y = bottom ? y - ih - pad * 0.5 : y + ih + pad * 0.5;
    }
    if (text) {
      ctx.font = '700 ' + Math.round(Math.min(W, H) * 0.032 * scale) + 'px "Hind Siliguri", sans-serif';
      ctx.textAlign = right ? 'right' : 'left';
      ctx.textBaseline = bottom ? 'bottom' : 'top';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }
  function drawMagicFrame(ctx, W, H, t, opts) {
    opts = opts || {};
    var kit = opts.brand === false ? null : brandKit();
    if (kit && P.scenes.length && opts.brandPhase !== false
        && P34.drawBrandPhase(ctx, W, H, kit, t, scenesTotal(),
          function () { if (currentStep === 'scenes') drawPreviewFrame(player.t); })) {
      if (P35 && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
      if (P35 && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
      return;
    }
    if (kit && opts.brandPhase !== false) t = Math.max(0, t - introDur());
    if (!P.scenes.length) {
      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 ' + Math.round(Math.min(W, H) / 18) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('আগে স্ক্রিপ্ট থেকে দৃশ্য বানান', W / 2, H / 2);
      drawLogo(ctx, W, H, opts);
      return;
    }
    var at = sceneAtTime(Math.min(t, scenesTotal() - 0.01));
    var raw = P.scenes[at.idx];
    /* Phase 40: per-scene visualStyle wins; project style is the default.
       '' = legacy look, unchanged for old projects. */
    var vs40 = raw.visualStyle || P.visualStyle || '';
    var sc = ENGINE.normalizeScene(
      Object.assign({}, raw, { visualStyle: vs40 }), at.idx);
    var img = raw.bgImage ? bgImageFor(raw) : null;
    if (P37B && opts.mode !== false) {
      ctx.save();
      P37B.applyModeTransform(ctx, W, H, t, P, at.local, sc.duration);
    }
    if (img) {
      /* generated/uploaded image replaces the canvas background;
         parametric characters + captions stay on top */
      var p = sc.duration ? at.local / sc.duration : 0;
      var zoom = sc.camera === 'zoom-in' ? 1 + p * 0.12
        : sc.camera === 'zoom-out' ? 1.12 - p * 0.12 : 1.04;
      var panX = sc.camera === 'pan-left' ? (0.5 - p) * W * 0.06
        : sc.camera === 'pan-right' ? (p - 0.5) * W * 0.06 : 0;
      var s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
      var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2, dw, dh);
      var dlg = sc.dialogue || [];
      var speaker = dlg.length
        ? (dlg[Math.min(dlg.length - 1, Math.floor(at.local / (sc.duration / dlg.length)))] || {}).speaker
        : '';
      sc.characters.forEach(function (ch) {
        ENGINE.drawCharacterAt(ctx, W, H, H * 0.88, ch, at.local, {
          progress: sc.duration ? at.local / sc.duration : 0,
          speaking: ch.action === 'talk' || (speaker && ch.name === speaker),
          visualStyle: vs40 || undefined
        });
      });
      if (!vs40) ENGINE.applyLook(ctx, W, H, P.style);
    } else {
      /* caption:false — we draw the caption ourselves below so the
         global caption style applies identically on both paths */
      ENGINE.drawScene(ctx, W, H, sc, at.local,
        { subtitles: false, caption: false, look: P.style });
      if (!vs40) ENGINE.applyLook(ctx, W, H, P.style);
    }
    if (P37B && opts.mode !== false) {
      ctx.restore();
      P37B.drawModeOverlay(ctx, W, H, t, P, at.local, sc.duration);
      P37B.drawSceneExtras(ctx, W, H, t, raw, P,
        { selectedLayerId: opts.selectedLayerId || '',
          onImageLoad: function () { if (currentStep === 'scenes') drawPreviewFrame(player.t); } });
    }
    /* Phase 35 (worker 2): transparent cutout (background-removed photo)
       sits over the scene, contain-fitted; same path preview + render */
    if (raw.cutoutImage && opts.cutout !== false) {
      var cut = bgImageFor({ bgImage: raw.cutoutImage });
      if (cut) {
        var cs2 = Math.min(W * 0.86 / cut.naturalWidth, H * 0.60 / cut.naturalHeight);
        var cw2 = cut.naturalWidth * cs2, ch2 = cut.naturalHeight * cs2;
        ctx.save();
        ctx.shadowColor = 'rgba(2,6,23,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
        ctx.drawImage(cut, (W - cw2) / 2, H * 0.54 - ch2 / 2, cw2, ch2);
        ctx.restore();
      }
    }
    /* Phase 36: alignment timing + subtitle layer eye */
    var line = (P36 && P.p36 && P.p36.alignment)
      ? P36.alignmentLineAt(P, at.start + at.local) : null;
    if (!line) line = captionLineAt(raw, at.local);
    var cap = line ? line.text : '';
    var p36Layers = (P.p36 && P.p36.layers) || {};
    if (cap && p36Layers.subtitle !== false
        && (sc.captionText || opts.subtitles !== false)) {
      var wc = P.wordCaption || {};
      if (P34 && wc.on !== false) {
        var cs = captionStyleOf();
        /* Phase 40: style caption defaults only while the user keeps the
           default caption preset (their own preset always wins). */
        var vsCap = ENGINE.visualStyleById(vs40);
        if (vsCap && (!P.captionStyle || !P.captionStyle.preset
            || P.captionStyle.preset === 'default')) {
          cs = Object.assign({}, cs, { bgStyle: vsCap.captionBgStyle,
            color: vsCap.captionColor });
        }
        var capOpts = {
          preset: wc.preset || 'karaoke', progress: line.progress,
          font: kit ? P34.fontStack(kit) : undefined,
          color: cs.color, accent: kit ? kit.accent : '#fde047',
          size: cs.size, position: cs.position, bgStyle: cs.bgStyle,
          localT: at.local, dur: sc.duration
        };
        if (P37B) P37B.drawSubtitle(ctx, W, H, cap, capOpts, P, raw);
        else P34.drawWordCaption(ctx, W, H, cap, capOpts);
      } else drawCaption(ctx, W, H, cap);
    }
    drawLogo(ctx, W, H, opts);
    if (kit && opts.logo !== false) {
      P34.drawBrandOverlay(ctx, W, H, kit,
        function () { if (currentStep === 'scenes') drawPreviewFrame(player.t); });
    }
    /* Phase 35 (worker 2): comic/card elements for this scene — same
       draw path in preview and render; the editing outline is only
       passed by the preview (opts.selectedElementId). */
    if (P35 && raw.elements && raw.elements.length) {
      P35.drawElements(ctx, W, H, raw.elements, at.local,
        { selectedId: opts.selectedElementId || '' });
    }
    /* Phase 35: cinema overlays in preview AND render; safe-zone guides
       only when the preview explicitly asks (never render/snapshot). */
    if (P35 && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
    if (P35 && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
  }
  /* Phase 35: PNG snapshot of the current frame at render resolution */
  function snapshotFrame() {
    var size = outputSize(P.render.format || P.format, P.render.res || '1080');
    return P35.snapshotFrame(function (ctx, W, H) {
      drawMagicFrame(ctx, W, H, player.t, { subtitles: P.subtitles, watermark: P.watermark });
    }, size[0], size[1], safeFileName(P.name, 'magic') + '-frame.png');
  }
  function drawPreviewFrame(t) {
    var canvas = $('previewCanvas');
    var size = outputSize(P.format, '720');
    if (canvas.width !== size[0] || canvas.height !== size[1]) {
      canvas.width = size[0]; canvas.height = size[1];
      canvas.style.maxWidth = (P35 && P35.isWide(P.format)) ? '640px' : '400px';
    }
    drawMagicFrame(canvas.getContext('2d'), canvas.width, canvas.height, t,
      { subtitles: P.subtitles, watermark: P.watermark,
        safeZone: !!(P.safeZone && P.safeZone.on),
        selectedElementId: selectedElementId });
    /* element editor follows the scene under the playhead */
    var curIdx = P.scenes.length
      ? sceneAtTime(Math.min(Math.max(0, t - introDur()), Math.max(0, scenesTotal() - 0.01))).idx : -1;
    if (curIdx !== lastElementSceneIdx) {
      lastElementSceneIdx = curIdx;
      if (elementEditorUI) elementEditorUI.refresh();
    }
    var total = totalWithBrand();
    $('playTime').textContent = bnNum(t.toFixed(1)) + ' / ' + bnNum(total.toFixed(1)) + ' সেকেন্ড';
    if (total > 0) $('scrub').value = Math.round(t / total * 1000);
  }
  var previewVoiceOn = false;
  function stopPlayer() {
    player.playing = false;
    cancelAnimationFrame(player.raf);
    var b = $('btnPlayPause');
    if (b) b.textContent = '▶ চালান';
    if (P36) P36.stopPreviewAudio();
    if (previewVoiceOn) {
      previewVoiceOn = false;
      var va = $('voiceAudio');
      if (va && !va.paused) va.pause();
    }
  }
  function togglePlayer() {
    if (player.playing) { stopPlayer(); return; }
    if (!P.scenes.length) { setStatus('editStatus', 'আগে দৃশ্য বানান।', 'err'); return; }
    player.playing = true;
    $('btnPlayPause').textContent = '⏸ থামান';
    player.lastTs = performance.now();
    var total = totalWithBrand();
    if (player.t >= total - 0.05) player.t = 0;
    if (P36) {
      P36.markPreviewed(p36Adapter());
      P36.startPreviewAudio(p36Adapter());
      var layers = (P.p36 && P.p36.layers) || {};
      if (voiceBlob && layers.voice !== false) {
        var va = $('voiceAudio');
        try {
          va.currentTime = Math.max(0, player.t - introDur());
          va.play();
          previewVoiceOn = true;
        } catch (e) { /* preview continues silently */ }
      }
    }
    var lastSfxScene = -1;
    (function frame(now) {
      if (!player.playing) return;
      player.t += (now - player.lastTs) / 1000;
      player.lastTs = now;
      if (player.t >= total) { player.t = total - 0.01; drawPreviewFrame(player.t); stopPlayer(); return; }
      drawPreviewFrame(player.t);
      /* scene SFX in preview, same timing as render */
      var at = sceneAtTime(Math.min(Math.max(0, player.t - introDur()), scenesTotal() - 0.01));
      if (at.idx !== lastSfxScene) {
        lastSfxScene = at.idx;
        var sfxId = P.scenes[at.idx] && P.scenes[at.idx].sfx;
        var layersNow = (P.p36 && P.p36.layers) || {};
        var mutedNow = (P.p36 && P.p36.audioMuted) || {};
        if (sfxId && layersNow.sfx !== false && !mutedNow['sfx:' + sfxId]) playSfx(sfxId);
      }
      player.raf = requestAnimationFrame(frame);
    })(player.lastTs);
  }
  function sceneStartTime(idx) {
    var t = 0;
    for (var i = 0; i < idx; i++) t += P.scenes[i].duration || 4;
    return t;
  }
  function selectOptions(list, value, labelFn) {
    return list.map(function (item) {
      var v = typeof item === 'string' ? item : item.id;
      var l = labelFn ? labelFn(item) : (typeof item === 'string' ? item : item.label);
      return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }
  var EXPR_LABELS = { happy: 'হাসি', sad: 'দুঃখী', angry: 'রাগী', surprised: 'অবাক', neutral: 'স্বাভাবিক' };
  /* Phase 44: merge engine expression labels (57 named expressions) */
  if (ENGINE.EXPRESSION_OPTIONS) ENGINE.EXPRESSION_OPTIONS.forEach(function (o) { EXPR_LABELS[o.id] = o.label; });
  var POSE_LABELS = { stand: 'দাঁড়ানো', sit: 'বসা', walk: 'হাঁটা', wave: 'হাত নাড়া', point: 'ইশারা' };
  var CAM_LABELS = P36 ? P36.CAM_LABELS
    : { static: 'স্থির', 'zoom-in': 'জুম ইন', 'zoom-out': 'জুম আউট', 'pan-left': 'বামে প্যান', 'pan-right': 'ডানে প্যান' };
  /* Phase 45: 6 times of day (legacy day = morning) + weather.
     Engine BG_TIMES/BG_WEATHER labels win when present; fallbacks keep the
     selects working even before/without those engine fields. */
  var TOD_LABELS = { day: 'দিন', dawn: 'ভোর', morning: 'সকাল', noon: 'দুপুর',
    afternoon: 'বিকেল', evening: 'সন্ধ্যা', night: 'রাত' };
  var WEATHER_LABELS = { sunny: '☀️ রোদেলা', cloudy: '☁️ মেঘলা', rain: '🌧️ বৃষ্টি',
    fog: '🌫️ কুয়াশা', winter: '❄️ শীত', spring: '🌸 বসন্ত' };
  function bgOptionIds(raw, fallback, labels) {
    var ids = fallback.slice();
    if (Array.isArray(raw)) raw.forEach(function (item) {
      var id = typeof item === 'string' ? item : item && (item.id || item.value);
      if (!id) return;
      if (id === 'day') id = 'morning';
      if (item && typeof item === 'object' && (item.label || item.name)) labels[id] = item.label || item.name;
      if (ids.indexOf(id) < 0) ids.push(id);
    });
    return ids;
  }
  var BG_TIME_IDS = bgOptionIds(ENGINE.BG_TIMES,
    ['dawn', 'morning', 'noon', 'afternoon', 'evening', 'night'], TOD_LABELS);
  var BG_WEATHER_IDS = bgOptionIds(ENGINE.BG_WEATHER,
    ['sunny', 'cloudy', 'rain', 'fog', 'winter', 'spring'], WEATHER_LABELS);
  function normTod(v) { return !v || v === 'day' ? 'morning' : v; }
  var IMG_SOURCES = [
    { id: 'canvas', label: '🎨 কার্টুন দৃশ্য (ডিফল্ট, ফ্রি)' },
    { id: 'gemini', label: '✨ Gemini ছবি — নিজের key (BYOK, ফ্রি টিয়ারের বাইরে চার্জ হতে পারে)' },
    { id: 'pollinations', label: '🌐 Pollinations — ফ্রি (চরিত্র একই নাও থাকতে পারে)' },
    { id: 'flow', label: '🎥 Google Flow — প্রম্পট কপি করে নিজে বানিয়ে আপলোড (API নেই)' },
    { id: 'artistly', label: '🖌 Artistly Premium (আপনার কেনা) — প্রম্পট + রেফারেন্স, আপলোড (API নেই)' }
  ];
  function outfitLabel(id) {
    if (P40) return P40.outfitLabel(id);
    var o = ENGINE.OUTFITS.filter(function (x) { return x.id === id; })[0];
    return o ? o.label : id;
  }
  function buildImagePrompt(sc) {
    var setLabel = (ENGINE.SETS.filter(function (s) { return s.id === sc.set; })[0] || {}).label || sc.set;
    var chars = (sc.characters || []).map(function (ch) {
      return ch.name + ' (' + outfitLabel(ch.outfit) + ', ' + (EXPR_LABELS[ch.expression] || ch.expression) + ')';
    }).join(', ');
    var spoken = sceneSpokenText(sc);
    return 'Warm 3D cartoon illustration, Bengali household, family-friendly dress '
      + 'exactly as described for each character (hijab/burqa/panjabi, modern city '
      + 'dress with visible hair, or village lungi/sari — whichever is listed), '
      + 'scene: ' + setLabel + ', time: ' + (TOD_LABELS[sc.timeOfDay] || sc.timeOfDay)
      + (chars ? ', characters: ' + chars : '')
      + (P.topic ? ', story topic: ' + P.topic.slice(0, 160) : '')
      + (spoken ? ', moment: ' + spoken.slice(0, 160) : '')
      + ', aspect ratio ' + P.format + ', clean family-friendly, no text, no watermark, no logo.';
  }
  function renderSceneList() {
    var box = $('sceneList');
    if (!P.scenes.length) {
      box.innerHTML = '<p class="muted">কোনো দৃশ্য নেই। “AI স্ক্রিপ্ট” ধাপে স্ক্রিপ্ট থেকে দৃশ্য বানান, অথবা উপরে “দৃশ্য যোগ করুন” চাপুন।</p>';
      return;
    }
    var myChars = myCharacters();
    box.innerHTML = P.scenes.map(function (sc, i) {
      var dlgText = (sc.dialogue || []).map(function (d) { return d.speaker + ': ' + d.text; }).join('\n');
      var charRows = (sc.characters || []).map(function (ch, ci) {
        var archIdx = DATA.CHARACTERS.findIndex(function (c) { return c.name === ch.name; });
        var myIdx = myChars.findIndex(function (c) { return c.name === ch.name; });
        return '<div class="minirow" style="margin-top:8px">'
          + '<div><label>চরিত্র (লাইব্রেরি / আমার চরিত্র)</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="archetype">'
          + myChars.map(function (c, mi) {
              return '<option value="my:' + mi + '"'
                + (archIdx < 0 && mi === myIdx ? ' selected' : '') + '>'
                + '⭐ আমার চরিত্র — ' + esc(c.name) + '</option>';
            }).join('')
          + DATA.CHARACTERS.map(function (c, ai) {
              return '<option value="' + ai + '"' + (ai === archIdx ? ' selected' : '') + '>'
                + esc(c.cat) + ' — ' + esc(c.name) + '</option>';
            }).join('')
          + (archIdx < 0 && myIdx < 0 ? '<option value="-1" selected>' + esc(ch.name) + ' (নিজের)</option>' : '')
          + '</select></div>'
          + '<div><label>পোশাক</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="outfit">'
          + (P40 ? P40.outfitOptionsHtml(ch.outfit)
            : selectOptions(ENGINE.OUTFITS, ch.outfit)) + '</select></div>'
          + '<div><label>মুখের ভাব</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="expression">'
          + selectOptions(ENGINE.EXPRESSIONS, ch.expression || 'neutral', function (e) { return EXPR_LABELS[e]; }) + '</select></div>'
          + '<div><label>অ্যাকশন</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="action">'
          + (P36 ? P36.actionOptions(ch.action || 'idle')
            : P35 ? P35.actionOptions(ch.action || ch.pose)
            : selectOptions(ENGINE.POSES, ch.pose || 'stand', function (e) { return POSE_LABELS[e]; }))
          + '</select></div>'
          + '<div style="align-self:end"><button type="button" class="btn red sm" data-scene-char-del="' + i + ':' + ci + '">চরিত্র সরান</button></div>'
          + '</div>';
      }).join('');
      var src = sc.imageSource || 'canvas';
      return '<div class="scene-card" data-scene-card="' + i + '">'
        + '<div class="proj-head"><b>দৃশ্য ' + bnNum(i + 1) + '</b>'
        + '<span class="muted">' + bnNum((sc.duration || 4).toFixed(1)) + ' সেকেন্ড</span>'
        + (sc.bgImage ? '<span class="pill ok">AI/আপলোড ছবি বসানো</span>' : '<span class="pill idle">কার্টুন দৃশ্য</span>')
        + '<span style="margin-left:auto"></span>'
        + '<button type="button" class="btn ghost sm" data-scene-up="' + i + '">⬆</button>'
        + '<button type="button" class="btn ghost sm" data-scene-down="' + i + '">⬇</button>'
        + '<button type="button" class="btn ghost sm" data-scene-preview="' + i + '">👁 দেখুন</button>'
        + '<button type="button" class="btn red sm" data-scene-del="' + i + '">মুছুন</button></div>'
        + '<div class="minirow">'
        + '<div><label>জায়গা (সেট)</label><select data-sc="' + i + '" data-field="set">'
        + selectOptions(ENGINE.SETS, sc.set) + '</select>'
        + '<button type="button" class="btn ghost sm" data-bg-pick="' + i
        + '" style="margin-top:6px;width:100%">🏞️ ব্যাকগ্রাউন্ড লাইব্রেরি (৭০০+)</button></div>'
        + '<div><label>সময়</label><select data-sc="' + i + '" data-field="timeOfDay">'
        + selectOptions(BG_TIME_IDS, normTod(sc.timeOfDay), function (e) { return TOD_LABELS[e] || e; }) + '</select></div>'
        + '<div><label>আবহাওয়া</label><select data-sc="' + i + '" data-field="weather">'
        + selectOptions(BG_WEATHER_IDS, sc.weather || 'sunny', function (e) { return WEATHER_LABELS[e] || e; }) + '</select></div>'
        + '<div><label>ক্যামেরা</label><select data-sc="' + i + '" data-field="camera">'
        + selectOptions(Object.keys(CAM_LABELS), sc.camera || 'static', function (e) { return CAM_LABELS[e]; }) + '</select></div>'
        + '<div><label>দৈর্ঘ্য (সেকেন্ড)</label><input type="number" min="1" max="30" step="0.5" value="'
        + (sc.duration || 4) + '" data-sc="' + i + '" data-field="duration"></div>'
        + '<div><label>ভিজ্যুয়াল স্টাইল (এই দৃশ্য)</label><select data-sc="' + i
        + '" data-field="visualStyle">'
        + (P40 ? P40.sceneStyleOptions(sc.visualStyle || '') : '') + '</select></div>'
        + '</div>'
        + charRows
        + '<div class="btnrow"><button type="button" class="btn ghost sm" data-scene-char-add="' + i + '">➕ এই দৃশ্যে চরিত্র যোগ করুন</button></div>'
        + '<label>সংলাপ (প্রতি লাইনে: নাম: কথা)</label>'
        + '<textarea rows="2" data-sc="' + i + '" data-field="dialogue">' + esc(dlgText) + '</textarea>'
        + '<label>কথকের বর্ণনা (সাবটাইটেল)</label>'
        + '<input type="text" value="' + esc(sc.narration || '') + '" data-sc="' + i + '" data-field="narration">'
        + '<div class="minirow">'
        + '<div><label>ক্যাপশন লেখা (ঐচ্ছিক — দিলে বর্ণনার বদলে দেখাবে)</label>'
        + '<input type="text" value="' + esc(sc.captionText || '') + '" data-sc="' + i + '" data-field="captionText"></div>'
        + '<div><label>শব্দ এফেক্ট (SFX)</label><div style="display:flex;gap:8px">'
        + '<select style="flex:1" data-sc="' + i + '" data-field="sfx">'
        + selectOptions(DATA.SFX, sc.sfx || '') + '</select>'
        + '<button type="button" class="btn ghost sm" data-sfx-preview="' + i + '">▶ শুনুন</button>'
        + '</div></div></div>'
        + '<label>দৃশ্যের ছবির উৎস</label>'
        + '<select data-sc="' + i + '" data-field="imageSource">' + selectOptions(IMG_SOURCES, src) + '</select>'
        + '<label>ছবির প্রম্পট (AI ছবির জন্য — নিজে বদলাতে পারেন)</label>'
        + '<textarea rows="3" data-sc="' + i + '" data-field="imagePrompt">' + esc(sc.imagePrompt || buildImagePrompt(sc)) + '</textarea>'
        + '<div class="btnrow">'
        + '<button type="button" class="btn ghost sm" data-img-prompt-refresh="' + i + '">↻ প্রম্পট আবার বানান</button>'
        + '<button type="button" class="btn ghost sm" data-img-copy="' + i + '">📋 প্রম্পট কপি</button>'
        + (src === 'gemini' ? '<button type="button" class="btn sm" data-img-gemini="' + i + '">✨ Gemini দিয়ে ছবি বানান (BYOK)</button>' : '')
        + (src === 'pollinations' ? '<button type="button" class="btn sm" data-img-pollinations="' + i + '">🌐 Pollinations দিয়ে ছবি বানান (ফ্রি)</button>' : '')
        + (src === 'flow' ? '<button type="button" class="btn sm" data-img-flow="' + i + '">🎥 প্রম্পট কপি + Flow খুলুন</button>' : '')
        + (src === 'artistly' ? '<button type="button" class="btn sm" data-img-artistly="' + i + '">🖌 প্রম্পট কপি + রেফারেন্স ডাউনলোড + Artistly খুলুন</button>' : '')
        + '<label class="btn ghost sm" style="cursor:pointer;margin:0">⬆ ছবি আপলোড'
        + '<input type="file" accept="image/*" hidden data-img-upload="' + i + '"></label>'
        + (sc.bgImage ? '<button type="button" class="btn red sm" data-img-remove="' + i + '">ছবি সরিয়ে কার্টুনে ফিরুন</button>' : '')
        + '</div>'
        + (sc.bgImage ? '<img class="scene-img" alt="দৃশ্য ' + bnNum(i + 1) + '-এর ছবি" src="' + sc.bgImage + '">' : '')
        + (sc.cutoutImage
          ? '<div class="btnrow" style="align-items:center"><span class="pill ok">✂️ কাটআউট বসানো (ব্যাকগ্রাউন্ড সরানো ছবি)</span>'
            + '<button type="button" class="btn red sm" data-cutout-remove="' + i + '">কাটআউট সরান</button></div>'
            + '<img class="scene-img" alt="দৃশ্য ' + bnNum(i + 1) + '-এর কাটআউট" src="' + sc.cutoutImage + '">'
          : '')
        + ((sc.elements && sc.elements.length)
          ? '<div class="muted">🧩 এই দৃশ্যে ' + bnNum(sc.elements.length) + 'টি এলিমেন্ট আছে (প্রিভিউতে টেনে সাজান)।</div>' : '')
        + '<div class="status" id="imgStatus-' + i + '">' + esc(sc.imageNote || '') + '</div>'
        /* Phase 36 per-shot tools below the image controls */
        + (P36 ? P36.sceneCardExtras(sc, i) : '')
        + '</div>';
    }).join('');
    refreshBgSceneOptions();
  }
  function refreshBgSceneOptions() {
    if (bgRemoverUI) bgRemoverUI.refreshScenes();
  }
  function downscaleImageToDataUrl(blob, maxDim, preserveAlpha) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth, h = im.naturalHeight;
          var f = Math.min(1, maxDim / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * f)), chh = Math.max(1, Math.round(h * f));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = chh;
          var cx = cv.getContext('2d');
          if (!preserveAlpha) { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cw, chh); }
          cx.drawImage(im, 0, 0, cw, chh);
          URL.revokeObjectURL(url);
          resolve(preserveAlpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('ছবিটি পড়া যায়নি।')); };
      im.src = url;
    });
  }
  function setSceneImage(i, blob, note) {
    return downscaleImageToDataUrl(blob, 960).then(function (dataUrl) {
      P.scenes[i].bgImage = dataUrl;
      P.scenes[i].imageNote = note;
      autosave();
      renderSceneList();
      player.t = sceneStartTime(i) + 0.4;
      /* wait for the image element to decode, then paint */
      var img = new Image();
      img.onload = function () { drawPreviewFrame(player.t); };
      img.src = dataUrl;
      drawPreviewFrame(player.t);
      setStatus('imgStatus-' + i, '✅ ' + note, 'ok');
    });
  }
  /* Phase 35 (worker 2): background-removed cutout into a scene */
  function setSceneCutout(i, blob) {
    if (!P.scenes[i]) return Promise.reject(new Error('আগে দৃশ্য বানান, তারপর কাটআউট বসান।'));
    return downscaleImageToDataUrl(blob, 960, true).then(function (dataUrl) {
      P.scenes[i].cutoutImage = dataUrl;
      autosave();
      renderSceneList();
      player.t = sceneStartTime(i) + 0.4;
      var img = new Image();
      img.onload = function () { drawPreviewFrame(player.t); };
      img.src = dataUrl;
      drawPreviewFrame(player.t);
      return 'কাটআউট দৃশ্য ' + bnNum(i + 1) + '-এ বসেছে — প্রিভিউতে দেখুন।';
    });
  }
  var GEMINI_IMAGE_MODEL = 'gemini-2.5-flash-image';
  function geminiImageBlob(prompt, aspect, key) {
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_IMAGE_MODEL
      + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: aspect } }
      })
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) {
        var msg = 'Gemini ছবি ব্যর্থ (' + r.status + ')';
        try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) {}
        var err = new Error(msg); err.status = r.status; throw err;
      });
      return r.json();
    }).then(function (j) {
      var cparts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      var b64 = null, mime = 'image/png';
      for (var k = 0; k < cparts.length; k++) {
        if (cparts[k].inlineData && cparts[k].inlineData.data) {
          b64 = cparts[k].inlineData.data; mime = cparts[k].inlineData.mimeType || mime; break;
        }
      }
      if (!b64) throw new Error('Gemini কোনো ছবি ফেরত দেয়নি।');
      var bin = atob(b64.replace(/\s/g, ''));
      var bytes = new Uint8Array(bin.length);
      for (var b = 0; b < bin.length; b++) bytes[b] = bin.charCodeAt(b);
      return new Blob([bytes], { type: mime });
    });
  }
  function pollinationsImageBlob(prompt) {
    var size = outputSize(P.format, '720');
    var url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt)
      + '?width=' + size[0] + '&height=' + size[1]
      + '&seed=' + (Math.floor(Math.random() * 100000)) + '&nologo=true';
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('Pollinations ব্যর্থ (' + r.status + ') — কিছুক্ষণ পরে আবার চেষ্টা করুন।');
      return r.blob();
    });
  }
  function downloadReferencePng(sc, i) {
    var ch = (sc.characters || [])[0];
    var canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 640;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 512, 640);
    if (ch) ENGINE.drawCharacterStandalone(canvas, ch, { t: 0.6 });
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        if (blob) downloadBlob(blob, 'character-reference-scene-' + (i + 1) + '.png');
        resolve(!!blob);
      }, 'image/png');
    });
  }

  /* ================= music (original synthesized loops) ================= */
  var audioCtxShared = null;
  function sharedAudioCtx() {
    if (!audioCtxShared) audioCtxShared = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtxShared.state === 'suspended') audioCtxShared.resume();
    return audioCtxShared;
  }
  function renderMusicBuffer(trackId, seconds) {
    if (P36 && trackId && trackId.indexOf('mood:') === 0) {
      return P36.renderMusicMoodBuffer(trackId.slice(5), seconds);
    }
    var track = DATA.BGM.filter(function (b) { return b.id === trackId; })[0];
    if (!track || trackId === 'none') return Promise.resolve(null);
    var sr = 44100;
    var off = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr);
    var master = off.createGain(); master.gain.value = 0.5; master.connect(off.destination);
    var step = track.tempo;
    var totalSteps = Math.ceil(seconds / step);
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
  function playBuffer(buf, gainVal) {
    if (!buf) return;
    var ctx = sharedAudioCtx();
    var src = ctx.createBufferSource(); src.buffer = buf;
    var g = ctx.createGain(); g.gain.value = gainVal == null ? 0.8 : gainVal;
    src.connect(g); g.connect(ctx.destination);
    src.start();
  }

  /* ================= SFX (original synthesized, ported from CS2) ================= */
  function renderSfxBuffer(sfxId) {
    if (!sfxId) return Promise.resolve(null);
    var sr = 44100, dur = 0.7;
    var off = new OfflineAudioContext(1, Math.ceil(sr * dur), sr);
    var g = off.createGain(); g.gain.value = 0.6; g.connect(off.destination);
    function tone(type, f0, f1, t0, t1, peak) {
      var o = off.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t1);
      var og = off.createGain();
      og.gain.setValueAtTime(peak, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t1);
      o.connect(og); og.connect(g);
      o.start(t0); o.stop(t1 + 0.05);
    }
    if (sfxId === 'pop') tone('sine', 500, 900, 0, 0.14, 0.7);
    else if (sfxId === 'ding') { tone('sine', 1318, 1318, 0, 0.55, 0.5); tone('sine', 1975, 1975, 0, 0.4, 0.25); }
    else if (sfxId === 'boing') tone('triangle', 180, 520, 0, 0.4, 0.7);
    else if (sfxId === 'bell') { tone('sine', 880, 880, 0, 0.65, 0.5); tone('sine', 1320, 1320, 0, 0.5, 0.3); tone('sine', 1760, 1760, 0, 0.35, 0.18); }
    else if (sfxId === 'drum') { tone('sine', 160, 55, 0, 0.3, 0.9); tone('sine', 160, 55, 0.22, 0.5, 0.7); }
    else if (sfxId === 'whoosh') {
      var len = Math.ceil(sr * 0.55);
      var buf = off.createBuffer(1, len, sr);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
      var src = off.createBufferSource(); src.buffer = buf;
      var filt = off.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = 1.2;
      filt.frequency.setValueAtTime(400, 0);
      filt.frequency.exponentialRampToValueAtTime(2400, 0.3);
      filt.frequency.exponentialRampToValueAtTime(500, 0.55);
      src.connect(filt); filt.connect(g); src.start(0);
    }
    return off.startRendering();
  }
  function sfxLabel(id) {
    var s = DATA.SFX.filter(function (x) { return x.id === id; })[0];
    return s ? s.label : id;
  }
  function playSfx(sfxId, statusId) {
    if (!sfxId) return Promise.resolve(false);
    var vol = Math.max(0, Math.min(100, P37B && P ? P37B.sfxVolumeFor(P, sfxId, P.sfxVolume) : (parseInt(P && P.sfxVolume, 10) || 0)));
    return renderSfxBuffer(sfxId).then(function (buf) {
      playBuffer(buf, vol / 100);
      if (statusId) {
        setStatus(statusId, '▶ ' + sfxLabel(sfxId) + ' বাজছে (আওয়াজ ' + bnNum(vol) + '%)।', 'ok');
      }
      return true;
    }).catch(function (e) {
      if (statusId) setStatus(statusId, '❌ শব্দ বাজানো যায়নি: ' + e.message, 'err');
      return false;
    });
  }
  /* Auto SFX: honest keyword heuristic over each scene's spoken text —
     only fills scenes that have no SFX yet, never overwrites a choice. */
  function autoSfxForScene(sc, idx, total) {
    var text = sceneSpokenText(sc) + ' ' + (sc.captionText || '');
    if (/হা হা|হাস|মজা|লাফ|পড়ে গেল|উল্টে/.test(text)) return 'boing';
    if (/ঘণ্টা|স্কুল|ক্লাস|নামাজ|আজান/.test(text)) return 'bell';
    if (/ঢোল|উৎসব|বিয়ে|নাচ|গান গাই/.test(text)) return 'drum';
    if (/বাতাস|দৌড়|ছুট|ঝড়|উড়ে/.test(text)) return 'whoosh';
    if (/ধন্যবাদ|আলহামদুলিল্লাহ|সফল|জিত|পেরেছি|শেষে সবাই/.test(text)) return 'ding';
    if (/ওমা|অবাক|কী!|হায়|সত্যি\?/.test(text)) return 'pop';
    if (idx === total - 1 && total > 1) return 'ding';
    return '';
  }

  /* ================= voice ================= */
  var tele = { lines: [], idx: 0, takes: {}, recording: false, rec: null, stream: null };
  function refreshTele() {
    tele.lines = scriptLinesForVoice(P ? P.script : '');
    if (tele.idx >= tele.lines.length) tele.idx = Math.max(0, tele.lines.length - 1);
    var lineEl = $('teleLine');
    if (!lineEl) return;
    lineEl.textContent = tele.lines.length
      ? tele.lines[tele.idx]
      : 'স্ক্রিপ্ট তৈরি হলে এখানে লাইন ধরে ধরে দেখাবে। আগে “AI স্ক্রিপ্ট” ধাপে স্ক্রিপ্ট লিখুন।';
    $('teleCount').textContent = tele.lines.length
      ? 'লাইন ' + bnNum(tele.idx + 1) + ' / ' + bnNum(tele.lines.length)
        + (tele.takes[tele.idx] ? ' · ✅ এই লাইন রেকর্ড হয়েছে' : '')
      : '';
    var taken = Object.keys(tele.takes).length;
    $('teleTakes').innerHTML = taken
      ? '<p class="muted">রেকর্ড করা লাইন: ' + bnNum(taken) + ' / ' + bnNum(tele.lines.length) + '</p>' : '';
  }
  function voiceTextFromScript() {
    var lines = scriptLinesForVoice(P.script);
    if (P37B && P.scenes && P.scenes.length) {
      var hints = P.scenes.map(function (sc, i) {
        var h = P37B.toneVoiceHint(sc);
        return h ? ('দৃশ্য ' + bnNum(i + 1) + ': ' + h) : '';
      }).filter(Boolean);
      if (hints.length) lines = lines.concat(['', '— বলার ঢঙ (ভয়েসে পড়বেন না, শুধু নির্দেশনা) —'].concat(hints));
    }
    $('voiceText').value = lines.join('\n');
    return lines;
  }
  function generateVoiceForText(text) {
    var engine = $('voiceEngine').value;
    if (engine === 'edge') {
      var preset = TTS.EDGE_PRESETS.filter(function (p) { return p.id === $('edgeVoice').value; })[0]
        || TTS.EDGE_PRESETS[0];
      return TTS.edgeTtsMp3({ text: text, voice: preset.voice, pitch: preset.pitch, rate: preset.rate });
    }
    if (engine === 'gemini') {
      return TTS.geminiTtsWav({ text: text, voice: $('geminiVoice').value, apiKey: TTS.getGeminiKey() });
    }
    var makers = { elevenlabs: TTS.elevenLabsTtsMp3, cartesia: TTS.cartesiaTtsMp3, fish: TTS.fishTtsMp3 };
    var voiceId = $(engine + 'Voice').value;
    if (!voiceId) return Promise.reject(new Error('আগে “ভয়েস তালিকা আনুন” চেপে একটি ভয়েস বাছুন।'));
    return makers[engine]({ text: text, voiceId: voiceId });
  }
  function decodeBlobToBuffer(blob) {
    var ctx = sharedAudioCtx();
    return blob.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab); });
  }
  function buffersToWavBlob(buffers, gapSec) {
    var sr = 44100;
    var total = buffers.reduce(function (s, b) { return s + b.duration + (gapSec || 0); }, 0);
    var off = new OfflineAudioContext(1, Math.ceil(sr * Math.max(0.1, total)), sr);
    var t = 0;
    buffers.forEach(function (b) {
      var src = off.createBufferSource(); src.buffer = b;
      src.connect(off.destination);
      src.start(t);
      t += b.duration + (gapSec || 0);
    });
    return off.startRendering().then(function (rendered) {
      return new Blob([encodeWav(rendered)], { type: 'audio/wav' });
    });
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
  function audioDurationOf(blob) {
    return new Promise(function (resolve) {
      var a = document.createElement('audio');
      var url = URL.createObjectURL(blob);
      a.onloadedmetadata = function () { URL.revokeObjectURL(url); resolve(isFinite(a.duration) ? a.duration : 0); };
      a.onerror = function () { URL.revokeObjectURL(url); resolve(0); };
      a.src = url;
    });
  }

  /* ================= AI edit (preview + undo) ================= */
  var undoStack = [];
  var pendingEdit = null;
  function buildEditPrompt(instruction) {
    readTopicForm();
    var tpl = templateById(P.template);
    return [
      'তুমি বাংলা ভিডিওর স্ক্রিপ্ট সম্পাদক। নিচের স্ক্রিপ্টটি নির্দেশনা অনুযায়ী বদলে পুরো নতুন স্ক্রিপ্ট দাও।',
      '',
      'ভিডিওর ধরন: ' + tpl.label + ', আকার: ' + P.format + ', লক্ষ্য দৈর্ঘ্য: প্রায় ' + P.length + ' সেকেন্ড',
      'ভাষা/উপভাষা: ' + dialectLabel(P.dialect)
        + (dialectGuidance(P.dialect) ? ' — ' + dialectGuidance(P.dialect) : ''),
      'টপিক: ' + (P.topic || ''),
      'বদলের নির্দেশনা: ' + instruction,
      '',
      'নিয়ম:',
      '- একই ফরম্যাট রাখো: [দৃশ্য: জায়গা, সময়], [চরিত্র: নাম] সংলাপ, কথকের লাইন সাধারণ।',
      '- পরিবার-বান্ধব পরিষ্কার ভাষা; শালীন পোশাকের বর্ণনা (হিজাব, পাঞ্জাবি+টুপি) বজায় রাখো।',
      '- শুধু বদলানো পুরো স্ক্রিপ্টটাই দাও — ব্যাখ্যা দিও না।',
      '',
      'বর্তমান স্ক্রিপ্ট:',
      P.script || '(স্ক্রিপ্ট খালি — টপিক থেকে নতুন স্ক্রিপ্ট লেখো)'
    ].join('\n');
  }
  function diffSummary(oldScript, newScript) {
    var oldLines = String(oldScript || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var newLines = String(newScript || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var oldSet = {}, newSet = {};
    oldLines.forEach(function (l) { oldSet[l] = true; });
    newLines.forEach(function (l) { newSet[l] = true; });
    var added = newLines.filter(function (l) { return !oldSet[l]; });
    var removed = oldLines.filter(function (l) { return !newSet[l]; });
    var oldScenes = scriptToScenes(oldScript || '', 'auto').length;
    var newScenes = scriptToScenes(newScript || '', 'auto').length;
    return { added: added, removed: removed, oldScenes: oldScenes, newScenes: newScenes,
      oldLines: oldLines.length, newLines: newLines.length };
  }
  function showEditPreview(newScript) {
    pendingEdit = cleanAiScript(newScript);
    var d = diffSummary(P.script, pendingEdit);
    var html = '<div class="diffbox"><b>বদলের প্রিভিউ</b> — লাইন ' + bnNum(d.oldLines) + ' → ' + bnNum(d.newLines)
      + ', দৃশ্য ' + bnNum(d.oldScenes) + ' → ' + bnNum(d.newScenes);
    if (d.added.length) {
      html += '<div style="margin-top:8px"><span class="add">➕ নতুন/বদলানো লাইন (' + bnNum(d.added.length) + '):</span>'
        + d.added.slice(0, 8).map(function (l) { return '<div class="add">+ ' + esc(l) + '</div>'; }).join('')
        + (d.added.length > 8 ? '<div class="muted">… আরও ' + bnNum(d.added.length - 8) + 'টি</div>' : '') + '</div>';
    }
    if (d.removed.length) {
      html += '<div style="margin-top:8px"><span class="del">➖ বাদ যাওয়া লাইন (' + bnNum(d.removed.length) + '):</span>'
        + d.removed.slice(0, 8).map(function (l) { return '<div class="del">− ' + esc(l) + '</div>'; }).join('')
        + (d.removed.length > 8 ? '<div class="muted">… আরও ' + bnNum(d.removed.length - 8) + 'টি</div>' : '') + '</div>';
    }
    if (!d.added.length && !d.removed.length) html += '<div class="muted" style="margin-top:8px">কোনো বদল ধরা পড়েনি — স্ক্রিপ্ট হুবহু একই।</div>';
    html += '<div class="btnrow"><button type="button" class="btn" id="btnApplyEdit">✅ এই বদল বসান</button>'
      + '<button type="button" class="btn ghost" id="btnCancelEdit">বাতিল</button></div></div>';
    $('editPreview').innerHTML = html;
    $('btnApplyEdit').addEventListener('click', function () {
      undoStack.push(P.script);
      $('btnUndoEdit').disabled = false;
      applyScript(pendingEdit, 'aiEditStatus');
      pendingEdit = null;
      $('editPreview').innerHTML = '';
      setStatus('aiEditStatus', '✅ বদল বসেছে। পছন্দ না হলে “আনডু” চাপুন।', 'ok');
    });
    $('btnCancelEdit').addEventListener('click', function () {
      pendingEdit = null;
      $('editPreview').innerHTML = '';
      setStatus('aiEditStatus', 'বদল বাতিল — স্ক্রিপ্ট আগের মতোই আছে।', 'ok');
    });
  }

  /* ================= render (record + ffmpeg.wasm MP4) ================= */
  var FFMPEG_VENDOR = {
    ffmpegJs: '../ai-video-maker/vendor/ffmpeg/ffmpeg.js',
    coreJs: '../ai-video-maker/vendor/ffmpeg/ffmpeg-core.js',
    coreWasm: '../ai-video-maker/vendor/ffmpeg/ffmpeg-core.wasm'
  };
  var ffmpegInstance = null, ffmpegLoadPromise = null;
  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('script লোড হয়নি: ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadFfmpeg() {
    if (ffmpegInstance) return Promise.resolve(ffmpegInstance);
    if (ffmpegLoadPromise) return ffmpegLoadPromise;
    ffmpegLoadPromise = loadScriptOnce(FFMPEG_VENDOR.ffmpegJs).then(function () {
      var FF = window.FFmpegWASM && window.FFmpegWASM.FFmpeg;
      if (!FF) throw new Error('ffmpeg.wasm লাইব্রেরি পাওয়া যায়নি।');
      var ff = new FF();
      return ff.load({
        coreURL: new URL(FFMPEG_VENDOR.coreJs, document.baseURI).href,
        wasmURL: new URL(FFMPEG_VENDOR.coreWasm, document.baseURI).href
      }).then(function () { ffmpegInstance = { ff: ff }; return ffmpegInstance; });
    }).catch(function (err) {
      ffmpegLoadPromise = null;
      throw new Error('ffmpeg.wasm লোড হয়নি (' + (err.message || err) + ')');
    });
    return ffmpegLoadPromise;
  }
  function transcodeToMp4(blob, fps) {
    return loadFfmpeg().then(function (inst) {
      var ff = inst.ff;
      return blob.arrayBuffer().then(function (ab) {
        return ff.writeFile('in.bin', new Uint8Array(ab)).then(function () {
          return ff.exec(['-i', 'in.bin', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
            '-r', String(fps || 30), '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '128k',
            '-movflags', '+faststart', 'out.mp4']);
        }).then(function (code) {
          if (code !== 0) throw new Error('ffmpeg ব্যর্থ (code ' + code + ')');
          return ff.readFile('out.mp4');
        }).then(function (data) {
          var out = new Blob([data], { type: 'video/mp4' });
          if (!out.size) throw new Error('MP4 ফাইলটি খালি এসেছে।');
          return out;
        }).catch(function (err) {
          try { ff.deleteFile('in.bin'); } catch (e) {}
          try { ff.deleteFile('out.mp4'); } catch (e) {}
          throw err;
        });
      });
    });
  }
  function recordVideo(opts) {
    var canvas = opts.canvas;
    canvas.width = opts.W; canvas.height = opts.H;
    var ctx = canvas.getContext('2d');
    var duration = Math.max(1, opts.duration);
    var stream = canvas.captureStream(opts.fps || 30);
    var audioCtx = null;
    var startFns = [];
    var prep = Promise.resolve();
    var wantAudio = opts.voiceBlob || (opts.musicId && opts.musicId !== 'none')
      || (opts.sfxEvents && opts.sfxEvents.length)
      || (opts.ambienceEvents && opts.ambienceEvents.length);
    if (wantAudio) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var dest = audioCtx.createMediaStreamDestination();
      dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
      var jobs = [];
      var voiceDur = 0;
      if (opts.voiceBlob) {
        jobs.push(opts.voiceBlob.arrayBuffer()
          .then(function (ab) { return audioCtx.decodeAudioData(ab); })
          .then(function (buf) {
            voiceDur = buf.duration;
            startFns.push(function () {
              var src = audioCtx.createBufferSource(); src.buffer = buf;
              var g = audioCtx.createGain();
              g.gain.value = (opts.voiceVol == null ? 100 : opts.voiceVol) / 100;
              src.connect(g); g.connect(dest);
              src.start(audioCtx.currentTime + (opts.voiceDelay || 0));
            });
          }));
      }
      if (opts.musicId && opts.musicId !== 'none') {
        jobs.push(renderMusicBuffer(opts.musicId, Math.min(duration + 1, 65)).then(function (buf) {
          if (!buf) return;
          startFns.push(function () {
            var src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
            src.playbackRate.value = opts.musicRate || 1;
            var g = audioCtx.createGain();
            var base = (opts.musicVol == null ? 25 : opts.musicVol) / 100;
            if (opts.duck && voiceDur > 0) {
              g.gain.setValueAtTime(base * 0.35, audioCtx.currentTime);
              var riseAt = audioCtx.currentTime + Math.min(voiceDur, duration);
              g.gain.setValueAtTime(base * 0.35, Math.max(audioCtx.currentTime, riseAt - 0.4));
              g.gain.linearRampToValueAtTime(base, riseAt + 0.6);
            } else {
              g.gain.value = base;
            }
            src.connect(g); g.connect(dest);
            src.start();
            setTimeout(function () { try { src.stop(); } catch (e) {} }, (duration + 0.5) * 1000);
          });
        }));
      }
      /* Phase 36 ambience loops per scene, ducked under the voice */
      (opts.ambienceEvents || []).forEach(function (ev) {
        if (!P36) return;
        jobs.push(P36.renderAmbienceBuffer(ev.id, Math.min(16, ev.dur + 1)).then(function (buf) {
          if (!buf) return;
          startFns.push(function () {
            var src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
            var g = audioCtx.createGain();
            var t0 = audioCtx.currentTime + Math.max(0, ev.t);
            var voiceEnd = audioCtx.currentTime + (opts.voiceDelay || 0)
              + (opts.voiceDur || voiceDur || 0);
            if (opts.duck && (opts.voiceDur || voiceDur) > 0 && t0 < voiceEnd) {
              g.gain.setValueAtTime(0.07, t0);
              g.gain.setValueAtTime(0.07, Math.max(t0, voiceEnd - 0.4));
              g.gain.linearRampToValueAtTime(0.16, voiceEnd + 0.6);
            } else {
              g.gain.value = 0.16;
            }
            src.connect(g); g.connect(dest);
            src.start(t0);
            src.stop(t0 + ev.dur + 0.3);
          });
        }));
      });
      (opts.sfxEvents || []).forEach(function (ev) {
        jobs.push(renderSfxBuffer(ev.id).then(function (buf) {
          if (!buf) return;
          startFns.push(function () {
            var src = audioCtx.createBufferSource(); src.buffer = buf;
            var g = audioCtx.createGain();
            g.gain.value = Math.max(0, Math.min(100,
              ev.vol == null ? (opts.sfxVolume == null ? 70 : opts.sfxVolume) : ev.vol)) / 100;
            src.connect(g); g.connect(dest);
            src.start(audioCtx.currentTime + Math.max(0, ev.t));
          });
        }));
      });
      prep = Promise.all(jobs);
    }
    /* Phase 35 (worker 2): suspended AudioContext stalls the muxer
       (empty recording) — resume; if still blocked, drop audio and
       label the result honestly instead of failing empty. */
    var audioDropped = false;
    return prep.then(function () {
      return audioCtx ? Promise.race([audioCtx.resume().catch(function () {}),
        new Promise(function (rs) { setTimeout(rs, 800); })]) : null;
    }).then(function () {
      if (audioCtx && audioCtx.state !== 'running') {
        audioDropped = true;
        stream.getAudioTracks().forEach(function (tr) { stream.removeTrack(tr); });
      }
      var mime = '';
      ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
        .forEach(function (m) {
          if (!mime && window.MediaRecorder && MediaRecorder.isTypeSupported(m)) mime = m;
        });
      if (!mime) throw new Error('এই ব্রাউজারে ভিডিও রেকর্ডিং চলে না (MediaRecorder নেই)।');
      var bitrate = Math.round(Math.max(8000000,
        Math.min(24000000, opts.W * opts.H * (opts.fps || 30) * 0.14)));
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var done = new Promise(function (resolve) { rec.onstop = resolve; });
      opts.draw(ctx, 0);
      rec.start(250);
      startFns.forEach(function (fn) { fn(); });
      var t0 = performance.now();
      var framesDrawn = 0;
      return new Promise(function (resolve) {
        (function frame(now) {
          var t = (now - t0) / 1000;
          if (opts.onProgress) opts.onProgress(Math.min(100, Math.round(t / duration * 100)));
          if (t >= duration) {
            /* rAF can be throttled (hidden tab): never stop before the
               recorder has seen a handful of frames, or it stays empty */
            if (framesDrawn < 12) {
              opts.draw(ctx, Math.max(0, duration - 0.01 - framesDrawn * 0.001));
              framesDrawn++;
              setTimeout(function () { frame(performance.now()); }, 60);
              return;
            }
            opts.draw(ctx, duration - 0.01);
            setTimeout(function () { rec.stop(); }, 120);
            resolve();
            return;
          }
          opts.draw(ctx, t);
          framesDrawn++;
          requestAnimationFrame(frame);
        })(t0);
      }).then(function () { return done; }).then(function () {
        if (audioCtx) audioCtx.close().catch(function () {});
        var raw = new Blob(chunks, { type: mime.split(';')[0] });
        if (!raw.size) throw new Error('রেকর্ডিং খালি এসেছে।');
        var rawExt = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        if (opts.onProgress) opts.onProgress(100);
        return transcodeToMp4(raw, opts.fps).then(function (mp4) {
          return { blob: mp4, ext: 'mp4', note: 'আসল MP4 (H.264 + AAC)'
            + (audioDropped ? ' — ⚠️ ব্রাউজার অডিও ব্লক করায় ভিডিওটি নীরব হয়েছে; পেজে ক্লিক করে আবার রেন্ডার করলে ভয়েস/গান আসবে' : '') };
        }).catch(function (err) {
          return { blob: raw, ext: rawExt,
            note: 'MP4 রূপান্তর হয়নি (' + err.message + ') — তাই আসল ফরম্যাটেই দেওয়া হলো: ' + rawExt.toUpperCase()
              + (audioDropped ? ' — ⚠️ ব্রাউজার অডিও ব্লক করায় ভিডিওটি নীরব হয়েছে' : '') };
        });
      });
    });
  }
  function renderMainVideo() {
    if (!P.scenes.length) { setStatus('renderStatus', 'আগে দৃশ্য বানান (AI স্ক্রিপ্ট ধাপ)।', 'err'); return; }
    stopPlayer();
    var btn = $('btnRender');
    btn.disabled = true;
    P.render = { format: $('renderFormat').value, res: $('renderRes').value, fps: $('renderFps').value };
    P.watermark = $('watermarkText').value.trim();
    P.logoPosition = $('logoPosition').value;
    P.logoSize = parseInt($('logoSize').value, 10) || 100;
    P.subtitles = $('renderSubtitles').checked;
    P.format = P.render.format;
    saveProject(true);
    /* preload bg images + logo so every frame can paint them */
    var preloads = P.scenes.filter(function (sc) { return sc.bgImage; }).map(function (sc) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = resolve; img.onerror = resolve;
        img.src = sc.bgImage;
        bgImageCache[sc.bgImage.slice(0, 64) + sc.bgImage.length] = img;
      });
    });
    if (P.logoImage) {
      preloads.push(new Promise(function (resolve) {
        var img = new Image();
        img.onload = resolve; img.onerror = resolve;
        img.src = P.logoImage;
        logoImageCache = { src: P.logoImage, img: img };
      }));
    }
    var p36 = P36 ? P36.normalizeProject(P) : null;
    var layers = p36 ? p36.layers : {};
    var effVoice = layers.voice === false ? null : voiceBlob;
    var prep = Promise.all(preloads).then(function () {
      return effVoice ? audioDurationOf(effVoice) : 0;
    });
    prep.then(function (audioDur) {
      var total = scenesTotal();
      var scale = 1;
      if (audioDur > 1 && Math.abs(audioDur - total) > 0.5) scale = audioDur / total;
      var savedDurations = P.scenes.map(function (sc) { return sc.duration; });
      if (scale !== 1) P.scenes.forEach(function (sc) { sc.duration = Math.max(0.8, sc.duration * scale); });
      total = scenesTotal();
      var sfxEvents = [], ambienceEvents = [], acc = 0;
      P.scenes.forEach(function (sc) {
        if (sc.sfx && layers.sfx !== false
            && !(p36 && p36.audioMuted['sfx:' + sc.sfx])) {
          sfxEvents.push({ t: introDur() + acc + 0.1, id: sc.sfx,
            vol: P37B ? P37B.sfxVolumeFor(P, sc.sfx, P.sfxVolume) : P.sfxVolume });
        }
        if (P36) {
          var ambId = P36.effectiveAmbience(P, sc);
          if (ambId) ambienceEvents.push({ t: introDur() + acc, dur: sc.duration || 4, id: ambId });
        }
        acc += sc.duration || 4;
      });
      total = total + introDur() + outroDur();
      var size = outputSize(P.render.format, P.render.res);
      setStatus('renderStatus', 'রেন্ডার হচ্ছে… ' + bnNum(total.toFixed(1))
        + ' সেকেন্ডের ভিডিও রিয়েল-টাইমে বানানো হচ্ছে (' + size[0] + '×' + size[1]
        + ', ' + bnNum(parseInt(P.render.fps, 10) || 30) + 'fps) — ট্যাবটা সামনে রাখুন।', 'busy');
      var attempt = function (sz) {
        return recordVideo({
          canvas: document.createElement('canvas'), W: sz[0], H: sz[1], duration: total,
          fps: parseInt(P.render.fps, 10) || 30,
          draw: function (ctx, t) {
            drawMagicFrame(ctx, sz[0], sz[1], t,
              { subtitles: P.subtitles, watermark: P.watermark });
          },
          voiceBlob: effVoice, voiceDelay: introDur(), voiceDur: audioDur,
          musicId: P36 ? P36.effectiveMusicId(P) : P.music.track,
          voiceVol: P.music.voiceVol, musicVol: P.music.musicVol, duck: P.music.duck,
          musicRate: P37B ? P37B.musicRate(P) : 1,
          sfxEvents: sfxEvents, ambienceEvents: ambienceEvents,
          sfxVolume: P.sfxVolume,
          onProgress: function (pc) { $('renderProgress').value = pc; }
        });
      };
      return attempt(size).catch(function () {
        return attempt(size); /* one plain retry on flaky capture */
      }).catch(function (err) {
        /* Phase 35 (worker 2): 1440p empty on weak devices -> 1080p retry, labelled */
        if (String(P.render.res) !== '1440') throw err;
        var fb = outputSize(P.render.format, '1080');
        setStatus('renderStatus', '⚠️ 1440p এই ডিভাইসে রেকর্ড হয়নি — 1080p (' + fb[0]
          + '×' + fb[1] + ')-তে আবার বানানো হচ্ছে…', 'busy');
        return attempt(fb).then(function (result) {
          result.note = '1440p এই ডিভাইসে রেকর্ড হয়নি বলে 1080p-তে বানানো হয়েছে — ' + result.note;
          return result;
        });
      }).then(function (result) {
        P.scenes.forEach(function (sc, i) { sc.duration = savedDurations[i]; });
        return result;
      }, function (err) {
        P.scenes.forEach(function (sc, i) { sc.duration = savedDurations[i]; });
        throw err;
      });
    }).then(function (result) {
      btn.disabled = false;
      var name = safeFileName(P.title || P.name, 'magic-video');
      downloadBlob(result.blob, name + '.' + result.ext);
      var video = $('renderVideo');
      if (video.src) URL.revokeObjectURL(video.src);
      video.src = URL.createObjectURL(result.blob);
      video.hidden = false;
      if (P37B) P37B.afterExport(p37bAdapter());
      setStatus('renderStatus', '✅ ভিডিও তৈরি ও ডাউনলোড হয়েছে — ' + result.note
        + ' (' + (result.blob.size / 1048576).toFixed(2) + ' MB)।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('renderStatus', '❌ রেন্ডার ব্যর্থ: ' + e.message, 'err');
    });
  }

  /* ================= thumbnail + upload kit =================
     Phase 34: thumbnail controls ported from Cartoon Studio 2
     (backgrounds, highlight word, outline, shadow, templates,
     drag character + drag main text), adapted to Magic scenes. */
  var thumbSelChar = -1;
  var thumbTextBox = null; /* canvas coords of main text, for dragging */
  var THUMB_BG_COLORS = ['#7c3aed', '#0d9488', '#db2777', '#d97706', '#2563eb',
    '#059669', '#b91c1c', '#0f172a', '#f59e0b', '#ec4899'];
  var THUMB_GRADIENTS = [
    { id: 'violet-teal', label: 'ভায়োলেট → টিল', from: '#4c1d95', mid: '#7c3aed', to: '#0d9488' },
    { id: 'sunset', label: 'সূর্যাস্ত', from: '#7c2d12', mid: '#ea580c', to: '#fbbf24' },
    { id: 'ocean', label: 'সমুদ্র', from: '#082f49', mid: '#0369a1', to: '#22d3ee' },
    { id: 'rose', label: 'গোলাপি', from: '#831843', mid: '#db2777', to: '#f9a8d4' },
    { id: 'green', label: 'সবুজ', from: '#14532d', mid: '#16a34a', to: '#86efac' },
    { id: 'night', label: 'রাত', from: '#020617', mid: '#1e3a5f', to: '#7c3aed' }
  ];
  function refreshThumbSceneOptions() {
    var sel = $('thumbSceneIdx');
    if (!sel) return;
    sel.innerHTML = (P.scenes.length ? P.scenes : [{}]).map(function (sc, i) {
      var setLabel = (ENGINE.SETS.filter(function (x) { return x.id === sc.set; })[0] || {}).label || 'দৃশ্য';
      return '<option value="' + i + '">দৃশ্য ' + bnNum(i + 1) + ' — ' + esc(setLabel) + '</option>';
    }).join('');
    sel.value = String(Math.min(P.thumb.sceneIdx || 0, Math.max(0, P.scenes.length - 1)));
  }
  function readThumbForm() {
    var th = P.thumb;
    th.size = $('thumbSize').value;
    th.bgMode = $('thumbBgMode').value;
    th.sceneIdx = parseInt($('thumbSceneIdx').value, 10) || 0;
    th.text1 = $('thumbText').value;
    th.text = th.text1; /* legacy key stays in sync */
    th.text2 = $('thumbText2').value;
    th.highlight = $('thumbHighlight').value.trim();
    th.template = $('thumbTemplate').value;
    th.fontScale = parseInt($('thumbFontSize').value, 10) || 100;
    th.textColor = $('thumbTextColor').value;
    th.outlineColor = $('thumbOutlineColor').value;
    th.shadow = $('thumbShadow').checked;
    $('thumbFontSizeVal').textContent = bnNum(th.fontScale);
    autosave();
  }
  function writeThumbForm() {
    var th = P.thumb;
    $('thumbSize').value = th.size || '1280x720';
    $('thumbBgMode').value = th.bgMode || 'scene';
    $('thumbText').value = th.text1 || th.text || '';
    $('thumbText2').value = th.text2 || '';
    $('thumbHighlight').value = th.highlight || '';
    $('thumbTemplate').value = th.template || 'bold-bottom';
    $('thumbFontSize').value = th.fontScale || 100;
    $('thumbTextColor').value = th.textColor || '#fde047';
    $('thumbOutlineColor').value = th.outlineColor || '#020617';
    $('thumbShadow').checked = th.shadow !== false;
    $('thumbFontSizeVal').textContent = bnNum(th.fontScale || 100);
    renderThumbBgSwatches();
    refreshThumbSceneOptions();
  }
  function renderThumbBgSwatches() {
    $('thumbBgSwatches').innerHTML = THUMB_BG_COLORS.map(function (c) {
      return '<button type="button" class="swatch' + (P.thumb.bgColor === c ? ' selected' : '')
        + '" data-thumbbg="' + c + '" style="background:' + c + '" aria-label="পেছনের রঙ ' + c + '"></button>';
    }).join('');
    $('thumbGradSwatches').innerHTML = THUMB_GRADIENTS.map(function (g) {
      return '<button type="button" class="swatch' + (P.thumb.bgGradient === g.id ? ' selected' : '')
        + '" data-thumbgrad="' + g.id + '" title="' + esc(g.label) + '" aria-label="' + esc(g.label)
        + '" style="background:linear-gradient(135deg,' + g.from + ',' + g.mid + ',' + g.to + ')"></button>';
    }).join('');
  }
  function wrapThumbLines(ctx, text, maxW) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }
  function drawThumbText(ctx, W, H) {
    var th = P.thumb;
    var u = Math.min(W, H) / 720;
    var fontSize = 92 * u * ((th.fontScale || 100) / 100) * (W < H ? 0.92 : 1);
    var kitF = brandKit();
    ctx.font = '800 ' + fontSize + 'px ' + (P37B ? P37B.fontStack(P, kitF && P34 ? P34.fontStack(kitF) : undefined) : (kitF && P34 ? P34.fontStack(kitF) : '"Hind Siliguri", system-ui, sans-serif'));
    var lines = wrapThumbLines(ctx, th.text1 || P.title || P.name || 'ম্যাজিক ভিডিও', W * 0.92);
    var lineH = fontSize * 1.22;
    var blockH = lines.length * lineH;
    var startY, textX = null;
    if (th.textPos && typeof th.textPos.x === 'number') {
      /* user dragged the text: textPos is the block centre, as fractions */
      startY = th.textPos.y * H - blockH / 2 + lineH / 2;
      textX = th.textPos.x * W;
    } else if (th.template === 'top-band') startY = H * 0.06 + lineH / 2;
    else if (th.template === 'center-pop') startY = H / 2 - blockH / 2 + lineH / 2;
    else if (th.template === 'side-text') startY = H * 0.3;
    else startY = H - H * 0.05 - blockH + lineH / 2;
    if (!th.textPos && th.template === 'top-band') {
      ctx.fillStyle = 'rgba(2,6,23,0.78)';
      ctx.fillRect(0, 0, W, blockH + H * 0.1);
    } else if (!th.textPos && th.template === 'bold-bottom') {
      var grad = ctx.createLinearGradient(0, H * 0.55, 0, H);
      grad.addColorStop(0, 'rgba(2,6,23,0)');
      grad.addColorStop(1, 'rgba(2,6,23,0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.5, W, H * 0.5);
    }
    var sideLeft = th.template === 'side-text' && !th.textPos;
    ctx.textAlign = sideLeft ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    var maxLineW = 0;
    lines.forEach(function (line, i) {
      var y = startY + i * lineH;
      var x = sideLeft ? W * 0.05 : (textX != null ? textX : W / 2);
      maxLineW = Math.max(maxLineW, ctx.measureText(line).width);
      ctx.lineWidth = fontSize * 0.16;
      ctx.strokeStyle = th.outlineColor || '#020617';
      ctx.lineJoin = 'round';
      if (th.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 18 * u; ctx.shadowOffsetY = 6 * u; }
      var hl = th.highlight;
      if (hl && line.indexOf(hl) >= 0 && !sideLeft) {
        var before = line.slice(0, line.indexOf(hl));
        var after = line.slice(line.indexOf(hl) + hl.length);
        var totalW = ctx.measureText(line).width;
        var bx = x - totalW / 2;
        ctx.textAlign = 'left';
        ctx.strokeText(before, bx, y); ctx.fillStyle = th.textColor; ctx.fillText(before, bx, y);
        bx += ctx.measureText(before).width;
        ctx.strokeText(hl, bx, y); ctx.fillStyle = '#f43f5e'; ctx.fillText(hl, bx, y);
        bx += ctx.measureText(hl).width;
        ctx.strokeText(after, bx, y); ctx.fillStyle = th.textColor; ctx.fillText(after, bx, y);
        ctx.textAlign = 'center';
      } else {
        ctx.strokeText(line, x, y);
        ctx.fillStyle = th.textColor || '#fde047';
        ctx.fillText(line, x, y);
      }
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    });
    var cx = sideLeft ? W * 0.05 + maxLineW / 2 : (textX != null ? textX : W / 2);
    thumbTextBox = { x: cx - maxLineW / 2, y: startY - lineH / 2,
      w: maxLineW, h: blockH, cx: cx, cy: startY - lineH / 2 + blockH / 2 };
    if (th.text2) {
      var fs2 = fontSize * 0.52;
      ctx.font = '700 ' + fs2 + 'px "Hind Siliguri", system-ui, sans-serif';
      var y2;
      if (th.textPos) y2 = thumbTextBox.y + blockH + fs2 * 0.8;
      else if (th.template === 'top-band') y2 = blockH + H * 0.1 + fs2;
      else if (th.template === 'center-pop') y2 = H / 2 + blockH / 2 + fs2;
      else if (th.template === 'side-text') y2 = startY + blockH + fs2 * 0.4;
      else y2 = startY - lineH * 0.75;
      ctx.textAlign = sideLeft ? 'left' : 'center';
      var x2 = sideLeft ? W * 0.05 : cx;
      ctx.lineWidth = fs2 * 0.16;
      ctx.strokeStyle = th.outlineColor || '#020617';
      ctx.lineJoin = 'round';
      if (th.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 14 * u; ctx.shadowOffsetY = 5 * u; }
      ctx.strokeText(th.text2, x2, y2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(th.text2, x2, y2);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
  }
  function drawThumb() {
    if (!P) return;
    readThumbForm();
    var th = P.thumb;
    var parts = (th.size || '1280x720').split('x');
    var W = parseInt(parts[0], 10), H = parseInt(parts[1], 10);
    var canvas = $('thumbCanvas');
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext('2d');
    if (th.bgMode === 'scene' && P.scenes.length) {
      var idx = Math.min(th.sceneIdx || 0, P.scenes.length - 1);
      var start = sceneStartTime(idx);
      drawMagicFrame(ctx, W, H, start + Math.min(0.4, (P.scenes[idx].duration || 4) / 2),
        { subtitles: false, logo: false, brandPhase: false, cinema: false });
    } else if (th.bgMode === 'gradient') {
      var g = THUMB_GRADIENTS.filter(function (x) { return x.id === th.bgGradient; })[0]
        || THUMB_GRADIENTS[0];
      var grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, g.from); grad.addColorStop(0.55, g.mid); grad.addColorStop(1, g.to);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffffff';
      [[0.12, 0.18, 0.16], [0.88, 0.3, 0.2], [0.7, 0.85, 0.13]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(W * c[0], H * c[1], Math.min(W, H) * c[2], 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    } else {
      var grad2 = ctx.createLinearGradient(0, 0, W, H);
      grad2.addColorStop(0, th.bgColor || '#7c3aed');
      grad2.addColorStop(1, '#0b1120');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff';
      [[0.12, 0.18, 0.16], [0.88, 0.3, 0.2], [0.7, 0.85, 0.13]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(W * c[0], H * c[1], Math.min(W, H) * c[2], 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    (th.chars || []).forEach(function (item, i) {
      var ch = clone(item.char);
      ch.x = item.x;
      ch.scale = (item.char.scale || 1) * (item.scale || 1);
      ENGINE.drawCharacterAt(ctx, W, H, H * item.y, ch, 0.6,
        { visualStyle: P.visualStyle || undefined });
      if (i === thumbSelChar) {
        ctx.strokeStyle = 'rgba(167,139,250,0.9)';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        var bw = W * 0.24 * (item.scale || 1), bh = H * 0.5 * (item.scale || 1);
        ctx.strokeRect(W * item.x - bw / 2, H * item.y - bh, bw, bh);
        ctx.setLineDash([]);
      }
    });
    drawThumbText(ctx, W, H);
    var kit = brandKit();
    if (kit && P34) P34.drawBrandOverlay(ctx, W, H, kit, function () { drawThumb(); });
  }
  function charCellHtml(ch, attr, idx) {
    return '<button type="button" class="charcell" ' + attr + '="' + idx + '">'
      + '<canvas width="192" height="240"></canvas><span class="nm">' + esc(ch.name) + '</span></button>';
  }
  function paintCharCells(container, chars) {
    var canvases = container.querySelectorAll('canvas');
    chars.forEach(function (ch, i) {
      if (canvases[i]) ENGINE.drawCharacterStandalone(canvases[i], ch, {});
    });
  }
  function renderThumbCharGrid() {
    var pool = (P.cast || []).concat(myCharacters());
    var grid = $('thumbCharGrid');
    if (!grid) return;
    if (!pool.length) { grid.innerHTML = '<p class="muted">কাস্টে চরিত্র যোগ করুন আগে।</p>'; return; }
    grid.innerHTML = pool.map(function (ch, i) {
      return charCellHtml(ch, 'data-thumbchar', i);
    }).join('');
    paintCharCells(grid, pool);
    grid._pool = pool;
  }

  function buildKitPrompt() {
    readTopicForm();
    return [
      'তুমি সোশ্যাল মিডিয়া SEO বিশেষজ্ঞ। নিচের ভিডিওর জন্য আপলোড কিট বানাও (বাংলায়)।',
      '',
      'ভিডিওর ধরন: ' + templateById(P.template).label + ', আকার: ' + P.format,
      'শিরোনাম (খসড়া): ' + (P.title || P.name),
      'টপিক: ' + (P.topic || ''),
      'স্ক্রিপ্ট:',
      (P.script || '').slice(0, 2500) || '(স্ক্রিপ্ট নেই — টপিক থেকে অনুমান করো)',
      '',
      'ঠিক এই ফরম্যাটে উত্তর দাও, অন্য কিছু লিখো না:',
      'Title: (আকর্ষণীয় শিরোনাম, ৬০ অক্ষরের মধ্যে)',
      'Description: (২–৪ লাইনের বর্ণনা, শেষে লাইক/কমেন্ট/শেয়ারের আহ্বান)',
      'Tags: (কমা দিয়ে ১০–১৫টি ট্যাগ/হ্যাশট্যাগ)',
      'Caption: (Facebook-এর জন্য ১–২ লাইনের ক্যাপশন, হ্যাশট্যাগসহ)'
    ].join('\n');
  }
  function parseKitText(text) {
    var out = { title: '', desc: '', tags: '', caption: '' };
    var cur = null;
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^\s*(Title|শিরোনাম|Description|বর্ণনা|Tags|ট্যাগ|Hashtags|Caption|ক্যাপশন)\s*[:：]\s*(.*)$/i);
      if (m) {
        var key = m[1].toLowerCase();
        cur = (key === 'title' || key === 'শিরোনাম') ? 'title'
          : (key === 'description' || key === 'বর্ণনা') ? 'desc'
          : (key === 'caption' || key === 'ক্যাপশন') ? 'caption' : 'tags';
        out[cur] = m[2].trim();
      } else if (cur && line.trim()) {
        out[cur] += (out[cur] ? '\n' : '') + line.trim();
      }
    });
    if (!out.title && !out.desc && !out.tags && !out.caption) return null;
    return out;
  }
  function applyKit(kit) {
    if (kit.title) { P.kit.title = kit.title; $('kitTitle').value = kit.title; }
    if (kit.desc) { P.kit.desc = kit.desc; $('kitDesc').value = kit.desc; }
    if (kit.tags) { P.kit.tags = kit.tags; $('kitTags').value = kit.tags; }
    if (kit.caption) { P.kit.caption = kit.caption; $('kitCaption').value = kit.caption; }
    autosave();
  }
  function kitFromTemplate() {
    var tpl = templateById(P.template);
    var title = P.title || P.name;
    return {
      title: title,
      desc: (P.topic ? P.topic.slice(0, 220) + '\n' : '')
        + 'পরিবার নিয়ে ' + tpl.label + ' ভিডিও — শেষ পর্যন্ত দেখুন, ভালো লাগলে লাইক, কমেন্ট আর শেয়ার করুন।',
      tags: '#বাংলা_ভিডিও, #কার্টুন, #' + tpl.label.replace(/\s+/g, '_') + ', #মজার_ভিডিও, #bangla, #cartoon, #shorts, #reels',
      caption: title + ' 😄 শেষ পর্যন্ত দেখুন! ' + '#বাংলা_ভিডিও #কার্টুন #shorts'
    };
  }

  /* ================= character customizer + my characters =================
     Ported from CS2; saved characters share CS2's localStorage key. */
  var custChar = null;
  var SKIN_ORDER = ['light', 'medium', 'warm', 'deep'];
  var SKIN_LABELS = { light: 'ফর্সা', medium: 'মাঝারি', warm: 'শ্যামলা', deep: 'গাঢ়' };
  function renderMyChars() {
    var list = myCharacters();
    var grid = $('myCharGrid');
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = '<p class="muted">এখনো কোনো চরিত্র সংরক্ষণ করা হয়নি। উপরে কাস্টমাইজ করে “আমার চরিত্রে সংরক্ষণ” চাপুন।</p>';
      return;
    }
    grid.innerHTML = list.map(function (ch, i) {
      return '<div class="charcell" data-mychar="' + i + '" role="button" tabindex="0">'
        + '<canvas width="192" height="240"></canvas><span class="nm">' + esc(ch.name) + '</span>'
        + '<button type="button" class="btn ghost sm" data-mychar-scene="' + i + '" style="margin-top:4px">🎬 দৃশ্যে বসান</button> '
        + '<button type="button" class="btn red sm" data-mychar-del="' + i + '" style="margin-top:4px">মুছুন</button></div>';
    }).join('');
    paintCharCells(grid, list);
  }
  function renderCast() {
    var row = $('castRow');
    if (!row) return;
    if (!P || !P.cast.length) {
      row.innerHTML = '<p class="muted">কাস্ট খালি — কাস্টমাইজার থেকে চরিত্র যোগ করুন।</p>';
      return;
    }
    row.innerHTML = P.cast.map(function (ch, i) {
      return '<div class="castcell"><canvas width="176" height="220"></canvas>'
        + '<span class="nm" style="font-weight:700;font-size:13px">' + esc(ch.name) + '</span>'
        + '<div class="btnrow" style="justify-content:center;margin-top:6px">'
        + '<button type="button" class="btn ghost sm" data-cast-edit="' + i + '">বদলান</button>'
        + '<button type="button" class="btn red sm" data-cast-del="' + i + '">সরান</button></div></div>';
    }).join('');
    paintCharCells(row, P.cast);
  }
  function syncCustControls() {
    if (!custChar) return;
    $('custName').value = custChar.name;
    $('custOutfit').value = custChar.outfit;
    $('custHair').value = custChar.hairStyle || custChar.hair;
    $('custAge').value = custChar.age;
    if ($('custAgeStage')) $('custAgeStage').value = custChar.ageStage != null
      ? custChar.ageStage
      : (custChar.age === 'child' ? 1 : custChar.age === 'elder' ? 6 : 4);
    $('custGlasses').checked = custChar.glasses;
    $('custBeard').checked = custChar.beard;
    $('custCap').checked = custChar.cap;
    renderCustSwatches();
  }
  function setCustChar(ch) {
    if (!ch) return;
    custChar = normalizeCastChar(clone(ch));
    syncCustControls();
    if (builderExtrasUI) builderExtrasUI.refresh();
    drawCustPreview();
  }
  function renderCustSwatches() {
    if (!custChar) return;
    $('custSkin').innerHTML = ENGINE.SKIN_TONE_OPTIONS.map(function (o) {
      return '<button type="button" class="swatch' + (custChar.skinKey === o.id ? ' selected' : '')
        + '" data-skin="' + o.id + '" title="' + esc(o.label)
        + '" aria-label="গায়ের রঙ ' + esc(o.label)
        + '" style="background:' + o.hex + '"></button>';
    }).join('');
    $('custColor').innerHTML = ENGINE.PALETTE.map(function (c) {
      return '<button type="button" class="swatch' + (custChar.color === c ? ' selected' : '')
        + '" data-color="' + c + '" aria-label="পোশাকের রঙ ' + c + '" style="background:' + c + '"></button>';
    }).join('');
  }
  function readCustChar() {
    if (!custChar) return null;
    custChar.name = $('custName').value.trim() || 'চরিত্র';
    custChar.outfit = $('custOutfit').value;
    custChar.hair = $('custHair').value;
    custChar.hairStyle = custChar.hair;
    custChar.age = $('custAge').value;
    custChar.glasses = $('custGlasses').checked;
    if (custChar.accessories) custChar.accessories.glasses = custChar.glasses;
    custChar.beard = $('custBeard').checked;
    custChar.cap = $('custCap').checked;
    custChar.scale = custChar.age === 'child' ? 0.68 : 1;
    if (custChar.kind && custChar.kind !== 'human') custChar.scale = 0.9;
    if ($('custAgeStage')) {
      custChar.ageStage = parseInt($('custAgeStage').value, 10);
      custChar.age = custChar.ageStage <= 2 ? 'child'
        : custChar.ageStage >= 6 ? 'elder' : 'adult';
      if (!custChar.kind || custChar.kind === 'human') custChar.scale = 1;
    }
    return custChar;
  }
  function drawCustPreview() {
    var ch = readCustChar();
    if (!ch) return;
    ENGINE.drawCharacterStandalone($('charPreview'), ch, {});
    $('charPreviewName').textContent = ch.name + ' — ' + outfitLabel(ch.outfit);
  }
  /* Add a character to the scene currently shown in the preview
     (or the first scene). Returns the scene index used, or -1. */
  function addCharToScene(ch) {
    if (!P.scenes.length) return -1;
    var idx = sceneAtTime(Math.min(player.t, Math.max(0, scenesTotal() - 0.01))).idx;
    var sc = P.scenes[idx];
    if (sc.characters.length >= 5) return -2;
    var copy = normalizeCastChar(clone(ch));
    copy.expression = 'neutral'; copy.pose = 'stand'; copy.action = 'idle';
    copy.position = copy.position || 'stand';
    copy.x = 0.2 + sc.characters.length * 0.18;
    copy.flip = sc.characters.length % 2 === 1;
    sc.characters.push(copy);
    autosave();
    renderSceneList();
    player.t = sceneStartTime(idx) + 0.4;
    drawPreviewFrame(player.t);
    return idx;
  }

  /* ================= caption style + logo form ================= */
  function writeCaptionForm() {
    var cs = P.captionStyle || {};
    $('captionPreset').value = cs.preset || 'default';
    $('captionSize').value = cs.size || 100;
    $('captionSizeVal').textContent = bnNum(cs.size || 100);
    $('captionColor').value = /^#[0-9a-fA-F]{6}$/.test(cs.color || '') ? cs.color : '#ffffff';
    $('captionPosition').value = cs.position || 'bottom';
    $('captionBgStyle').value = cs.bgStyle || 'dark';
    var wc = P.wordCaption || {};
    if ($('wordCaptionOn')) $('wordCaptionOn').checked = wc.on !== false;
    if ($('wordCaptionPreset')) $('wordCaptionPreset').value = wc.preset || 'karaoke';
  }
  function readCaptionForm() {
    P.captionStyle = {
      preset: $('captionPreset').value,
      size: parseInt($('captionSize').value, 10) || 100,
      color: $('captionColor').value,
      position: $('captionPosition').value,
      bgStyle: $('captionBgStyle').value
    };
    $('captionSizeVal').textContent = bnNum(P.captionStyle.size);
    if (P36) P36.setSubtitleSize(P, P.captionStyle.size);
    autosave();
    drawPreviewFrame(player.t);
  }
  function writeLogoForm() {
    $('watermarkText').value = P.watermark || '';
    $('logoPosition').value = P.logoPosition || 'top-right';
    $('logoSize').value = P.logoSize || 100;
    $('logoSizeVal').textContent = bnNum(P.logoSize || 100);
    var img = $('logoPreview');
    if (P.logoImage) { img.src = P.logoImage; img.hidden = false; }
    else { img.removeAttribute('src'); img.hidden = true; }
    $('btnLogoRemove').hidden = !P.logoImage;
  }
  function readLogoForm() {
    P.watermark = $('watermarkText').value.trim();
    P.logoPosition = $('logoPosition').value;
    P.logoSize = parseInt($('logoSize').value, 10) || 100;
    $('logoSizeVal').textContent = bnNum(P.logoSize);
    autosave();
    drawPreviewFrame(player.t);
  }

  /* ================= PWA install (home logic, honest states) ================= */
  function wireInstall() {
    var btn = $('magicInstallBtn'), help = $('magicInstallHelp');
    if (!btn) return;
    function render(state) {
      if (state && state.installed) {
        btn.textContent = '✅ অ্যাপ ইনস্টল করা আছে';
        btn.disabled = true;
        if (help) help.hidden = true;
      } else {
        btn.textContent = '📲 অ্যাপ ইনস্টল করুন';
        btn.disabled = false;
      }
    }
    if (window.MunajatPWA) window.MunajatPWA.onChange(render);
    else render(null);
    btn.addEventListener('click', function () {
      if (window.MunajatPWA && window.MunajatPWA.canInstall()) {
        window.MunajatPWA.promptInstall().then(function (r) {
          if (r.outcome !== 'accepted' && r.outcome !== 'installed' && help) help.hidden = false;
        });
      } else if (help) {
        help.hidden = !help.hidden;
        if (!help.hidden) help.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  /* ================= refresh + events ================= */
  function refreshAll() {
    if (!P) return;
    if (P36) P36.normalizeProject(P);
    writeTopicForm();
    renderProjectList();
    $('scriptText').value = P.script || '';
    $('splitMode').value = P.splitMode || 'auto';
    renderSceneSummary();
    /* voice */
    $('bgmSelect').value = (P36 ? P36.effectiveMusicId(P) : P.music.track) || 'shanto-pad';
    $('voiceVol').value = P.music.voiceVol;
    $('musicVol').value = P.music.musicVol;
    $('voiceVolVal').textContent = bnNum(P.music.voiceVol);
    $('musicVolVal').textContent = bnNum(P.music.musicVol);
    $('ducking').checked = P.music.duck !== false;
    $('sfxVolume').value = P.sfxVolume;
    $('sfxVolumeVal').textContent = bnNum(P.sfxVolume);
    writeCaptionForm();
    voiceTextFromScript();
    tele.takes = {}; tele.idx = 0;
    refreshTele();
    if (!voiceBlob) { $('voiceAudio').hidden = true; }
    /* export */
    $('renderFormat').value = P.render.format || P.format;
    $('renderRes').value = P.render.res || '1080';
    $('renderFps').value = P.render.fps || '30';
    writeLogoForm();
    $('renderSubtitles').checked = P.subtitles !== false;
    thumbSelChar = -1;
    writeThumbForm();
    $('kitTitle').value = P.kit.title || '';
    $('kitDesc').value = P.kit.desc || '';
    $('kitTags').value = P.kit.tags || '';
    $('kitCaption').value = P.kit.caption || '';
    $('btnUndoEdit').disabled = !undoStack.length;
    player.t = 0;
    renderReadyStoryLinks();
    if (currentStep === 'scenes') {
      renderSceneList(); drawPreviewFrame(0); renderMyChars(); renderCast();
    }
    if (currentStep === 'export') { drawThumb(); renderThumbCharGrid(); }
    refreshP34UIs();
    refreshP36UIs();
    stylePickerUIs.forEach(function (ui) { ui.refresh(); });
    if (p37bUI) p37bUI.refresh();
    updateStorageUsage();
  }
  function initStaticOptions() {
    $('dialectSel').innerHTML = DATA.DIALECTS.map(function (d) {
      return '<option value="' + d.id + '">' + esc(d.label) + '</option>';
    }).join('');
    $('styleSel').innerHTML = ENGINE.LOOKS.map(function (l) {
      return '<option value="' + l.id + '">' + esc(l.label) + '</option>';
    }).join('');
    $('bgmSelect').innerHTML = DATA.BGM.map(function (b) {
      return '<option value="' + b.id + '">' + esc(b.label) + '</option>';
    }).join('') + (P36
      ? '<optgroup label="গানের মুড (Phase 36, নিজস্ব তৈরি)">'
        + P36.MUSIC_MOODS.map(function (m) {
            return '<option value="mood:' + m.id + '">' + esc(m.label) + '</option>';
          }).join('') + '</optgroup>'
      : '');
    $('edgeVoice').innerHTML = TTS.EDGE_PRESETS.map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.label) + '</option>';
    }).join('');
    $('geminiVoice').innerHTML = TTS.GEMINI_VOICES.map(function (v) {
      return '<option value="' + v.id + '">' + esc(v.label) + '</option>';
    }).join('');
    if (P34 && $('wordCaptionPreset')) $('wordCaptionPreset').innerHTML = P34.wordPresetOptions('karaoke');
    $('sfxPreviewSelect').innerHTML = DATA.SFX.filter(function (s) { return s.id; })
      .map(function (s) {
        return '<option value="' + s.id + '">' + esc(s.label) + '</option>';
      }).join('');
    $('custOutfit').innerHTML = P40 ? P40.outfitOptionsHtml('')
      : ENGINE.OUTFITS.map(function (o) {
        return '<option value="' + o.id + '">' + esc(o.label) + '</option>';
      }).join('');
    $('custBase').innerHTML = DATA.CATEGORIES.map(function (cat) {
      var opts = DATA.CHARACTERS.map(function (c, i) {
        return c.cat === cat
          ? '<option value="' + i + '">' + esc(c.name) + '</option>' : '';
      }).join('');
      return opts ? '<optgroup label="' + esc(cat) + '">' + opts + '</optgroup>' : '';
    }).join('');
    $('custBase').value = '1'; /* মা শিউলি (হিজাব) */
    if ($('custHair')) $('custHair').innerHTML = ENGINE.HAIR_STYLE_OPTIONS.map(function (o) {
      return '<option value="' + o.id + '">' + esc(o.label) + '</option>';
    }).join('');
  }
  function applyTemplate(tplId, createNew) {
    var tpl = templateById(tplId);
    if (createNew) {
      if (createProject('নতুন ' + tpl.label + ' ভিডিও', tpl.id)) gotoStep('topic');
      return;
    }
    P.template = tpl.id;
    P.format = tpl.format;
    P.length = tpl.length;
    P.dialect = tpl.dialect;
    P.style = tpl.style;
    P.music.track = tpl.music;
    P.render.format = tpl.format;
    if (P37B) P37B.normalizeProject(P).mode = tpl.mode || 'none';
    if (!P.script && !P.scenes.length) P.cast = castFromNames(tpl.cast);
    autosave();
    refreshAll();
    setStatus('topicStatus', '✅ “' + tpl.label + '” টেমপ্লেট বসেছে — আকার ' + tpl.format
      + ', দৈর্ঘ্য ~' + bnNum(tpl.length) + ' সেকেন্ড। টপিক লিখে পরের ধাপে যান।', 'ok');
  }

  var voiceCleanupUI = null;
  var brandKitUIs = [];
  var frameToolsUI = null;
  var builderExtrasUI = null;
  function refreshP34UIs() {
    brandKitUIs.forEach(function (ui) { if (ui) ui.refresh(); });
    if (voiceCleanupUI) voiceCleanupUI.refresh();
    if (frameToolsUI) frameToolsUI.refresh();
    if (elementEditorUI) elementEditorUI.refresh();
    if (bgRemoverUI) bgRemoverUI.refreshScenes();
  }
  function mountP35UIs() {
    if (!P35) return;
    if (!frameToolsUI && $('p35FrameTools')) {
      frameToolsUI = P35.mountFrameTools($('p35FrameTools'), {
        getState: function () {
          if (!P) return { cinema: P35.normalizeCinema(null), safe: P35.normalizeSafe(null) };
          if (!P.cinema) P.cinema = P35.normalizeCinema(null);
          if (!P.safeZone) P.safeZone = P35.normalizeSafe(null);
          return { cinema: P.cinema, safe: P.safeZone };
        },
        onChange: function () { autosave(); drawPreviewFrame(player.t); },
        onSnapshot: function () { return snapshotFrame(); }
      });
    }
    mountP35Worker2UIs();
    if (!builderExtrasUI && $('custExtras')) {
      /* Phase 40 full builder (falls back to Phase 35 panel if absent) */
      var mountBuilder = P40 ? P40.mountBuilder : P35.mountBuilderExtras;
      builderExtrasUI = mountBuilder($('custExtras'), {
        getChar: function () { return custChar; },
        onChange: function () {
          syncCustControls();
          drawCustPreview();
        }
      });
    }
    mountP40StylePickers();
  }
  var stylePickerUIs = [];
  function mountP40StylePickers() {
    if (!P40 || stylePickerUIs.length) return;
    ['p40StylePicker', 'p40StylePickerEdit'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      stylePickerUIs.push(P40.mountStylePicker(el, {
        get: function () { return P ? (P.visualStyle || '') : ''; },
        set: function (v) { if (P) P.visualStyle = P40.validStyle(v); },
        onChange: function () {
          stylePickerUIs.forEach(function (ui) { ui.refresh(); });
          autosave();
          if (currentStep === 'scenes') drawPreviewFrame(player.t);
          if (currentStep === 'export') drawThumb();
        }
      }));
    });
  }
  /* ================= Phase 35 worker 2: elements / bg / ad ================= */
  var selectedElementId = '';
  var lastElementSceneIdx = -1;
  var elementEditorUI = null;
  var bgRemoverUI = null;
  var adWired = false;
  function currentSceneIdx() {
    if (!P || !P.scenes.length) return -1;
    return sceneAtTime(Math.min(Math.max(0, player.t - introDur()),
      Math.max(0, scenesTotal() - 0.01))).idx;
  }
  function currentSceneElements() {
    var i = currentSceneIdx();
    if (i < 0) return [];
    var sc = P.scenes[i];
    if (!Array.isArray(sc.elements)) sc.elements = [];
    return sc.elements;
  }
  function mountP35Worker2UIs() {
    if (!P35) return;
    if (!elementEditorUI && $('p35Elements')) {
      elementEditorUI = P35.mountElementEditor($('p35Elements'), {
        title: '🧩 কমিক ও কার্ড এলিমেন্ট (বর্তমান দৃশ্যে)',
        getElements: currentSceneElements,
        getSelectedId: function () { return selectedElementId; },
        setSelectedId: function (id) { selectedElementId = id || ''; },
        onChange: function () { autosave(); drawPreviewFrame(player.t); }
      });
      wireElementDrag();
    }
    if (!bgRemoverUI && $('p35BgRemover')) {
      bgRemoverUI = P35.mountBgRemover($('p35BgRemover'), {
        useLabel: '🎬 দৃশ্যে বসান',
        getSceneOptions: function () {
          return (P ? P.scenes : []).map(function (sc, i) {
            return { value: String(i), label: 'দৃশ্য ' + bnNum(i + 1) };
          });
        },
        onUseScene: function (blob, sceneValue) {
          var i = parseInt(sceneValue, 10);
          if (isNaN(i)) i = currentSceneIdx();
          return setSceneCutout(i, blob);
        }
      });
    }
    if (!adWired && $('btnGeminiAd')) { adWired = true; wireAd(); }
  }
  /* Drag / resize elements directly on the preview stage. Coordinates
     are frame fractions, so preview and render agree at any size. */
  function wireElementDrag() {
    var canvas = $('previewCanvas');
    if (!canvas || canvas._p35DragWired) return;
    canvas._p35DragWired = true;
    canvas.style.touchAction = 'none';
    var drag = null;
    function pos(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        fx: (ev.clientX - r.left) / Math.max(1, r.width),
        fy: (ev.clientY - r.top) / Math.max(1, r.height)
      };
    }
    canvas.addEventListener('pointerdown', function (ev) {
      if (!P || !P.scenes.length) return;
      var p = pos(ev);
      var list = currentSceneElements();
      var sel = list.filter(function (e) { return e.id === selectedElementId; })[0];
      if (sel && P35.elementHandleAt(sel, p.fx, p.fy, canvas.width, canvas.height)) {
        drag = { mode: 'resize', el: sel, startScale: sel.scale || 1,
          startDist: Math.max(0.02, Math.hypot(p.fx - sel.x, p.fy - sel.y)) };
      } else {
        var hit = P35.elementAt(list, p.fx, p.fy, canvas.width, canvas.height);
        if (!hit) {
          if (selectedElementId) {
            selectedElementId = '';
            if (elementEditorUI) elementEditorUI.refresh();
            drawPreviewFrame(player.t);
          }
          return;
        }
        var real = list.filter(function (e) { return e.id === hit.id; })[0];
        selectedElementId = real.id;
        drag = { mode: 'move', el: real, dx: real.x - p.fx, dy: real.y - p.fy };
        if (elementEditorUI) elementEditorUI.refresh();
      }
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      ev.preventDefault();
      drawPreviewFrame(player.t);
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      var p = pos(ev);
      if (drag.mode === 'move') {
        drag.el.x = Math.max(0.03, Math.min(0.97, p.fx + drag.dx));
        drag.el.y = Math.max(0.03, Math.min(0.97, p.fy + drag.dy));
      } else {
        var d = Math.max(0.02, Math.hypot(p.fx - drag.el.x, p.fy - drag.el.y));
        drag.el.scale = Math.max(0.3, Math.min(2.6, drag.startScale * d / drag.startDist));
      }
      drawPreviewFrame(player.t);
    });
    function endDrag() {
      if (!drag) return;
      drag = null;
      autosave();
      if (elementEditorUI) elementEditorUI.refresh();
      drawPreviewFrame(player.t);
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }
  /* ---- AI ad from prompt ---- */
  function adFormValues() {
    return {
      prompt: $('adPrompt').value.trim(),
      format: $('adFormat').value || P.format || '9:16',
      duration: Math.max(10, Math.min(120, parseInt($('adDuration').value, 10) || 30))
    };
  }
  function applyAd(ad, form) {
    P.template = 'product-promo';
    if (!P.cast || !P.cast.length) P.cast = castFromNames(templateById('product-promo').cast);
    P.title = ad.title || P.title;
    P.topic = form.prompt || P.topic;
    P.format = form.format;
    P.render.format = form.format;
    P.ad = { headline: ad.headline, price: ad.price, oldPrice: ad.oldPrice,
      offer: ad.offer, cta: ad.cta };
    var scenes = ad.scenes.map(function (asc, i) {
      var sc = makeScene(asc.visual || asc.headline || 'দোকান', asc.dialogue, asc.narration);
      sc.duration = Math.max(2, Math.min(20, asc.duration || 5));
      sc.captionText = asc.caption || asc.headline || '';
      sc.imagePrompt = '';
      sc.elements = [];
      if (i === 0 && ad.headline) {
        sc.elements.push(P35.makeElement('burst',
          { text: ad.offer || 'ধামাকা অফার!', x: 0.78, y: 0.16, scale: 0.8 }));
      }
      if (ad.price && (i === ad.scenes.length - 2 || ad.scenes.length === 1)) {
        sc.elements.push(P35.makeElement('price', {
          text: ad.price,
          text2: (ad.oldPrice ? 'আগে ' + ad.oldPrice + ' — ' : '') + (ad.offer || 'আজই অর্ডার করুন'),
          x: 0.5, y: 0.30
        }));
      }
      if (i === ad.scenes.length - 1 && ad.cta) {
        sc.elements.push(P35.makeElement('social',
          { text: ad.cta, text2: ad.price ? 'মাত্র ' + ad.price : '', x: 0.5, y: 0.24 }));
      }
      return sc;
    });
    P.scenes = scenes;
    P.length = Math.round(scenes.reduce(function (s2, sc) { return s2 + sc.duration; }, 0));
    P.script = scenes.map(function (sc, i) {
      var lines = ['[দৃশ্য: ' + (ad.scenes[i].visual || 'দোকান') + ']'];
      if (sc.narration) lines.push(sc.narration);
      (sc.dialogue || []).forEach(function (d) {
        lines.push('[চরিত্র: ' + (d.speaker || 'দোকানদার') + '] ' + d.text);
      });
      return lines.join('\n');
    }).join('\n');
    selectedElementId = '';
    lastElementSceneIdx = -1;
    player.t = 0;
    saveProject(true);
    refreshAll();
    voiceTextFromScript();
    setStatus('adStatus', '✅ বিজ্ঞাপন তৈরি — ' + bnNum(scenes.length) + 'টি দৃশ্য বসেছে'
      + (ad.headline ? ' · Headline: ' + ad.headline : '')
      + (ad.price ? ' · দাম: ' + ad.price : '')
      + (ad.cta ? ' · CTA: ' + ad.cta : '')
      + '। “দৃশ্য ও চরিত্র” ধাপে দেখে সাজান, দাম/অফার যাচাই করুন।', 'ok');
    return scenes.length;
  }
  function wireAd() {
    var row = $('adPresetRow');
    if (row && P35.AD_PRESETS) {
      row.innerHTML = P35.AD_PRESETS.map(function (pr) {
        return '<button type="button" class="btn ghost sm" data-ad-preset="' + pr.id + '">'
          + esc(pr.label) + '</button>';
      }).join('');
      row.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ad-preset]');
        if (!b) return;
        var pr = P35.AD_PRESETS.filter(function (x) {
          return x.id === b.getAttribute('data-ad-preset');
        })[0];
        if (pr) {
          $('adPrompt').value = pr.prompt;
          setStatus('adStatus', 'প্রম্পট বসেছে — নিজের পণ্য/দাম অনুযায়ী বদলে নিন, তারপর বিজ্ঞাপন বানান।', 'ok');
        }
      });
    }
    $('btnHandoffAd').addEventListener('click', function () {
      var form = adFormValues();
      if (!form.prompt) { setStatus('adStatus', 'আগে বিজ্ঞাপনের প্রম্পট লিখুন (বা উপরের রেডি প্রম্পট বাছুন)।', 'err'); return; }
      $('adHandoffPrompt').value = P35.buildAdPrompt(form);
      setStatus('adStatus', 'প্রম্পট তৈরি — কপি করে Claude / ChatGPT / Gemini-তে পেস্ট করুন, JSON উত্তর এনে নিচে পেস্ট করুন।', 'ok');
    });
    $('btnCopyAdPrompt').addEventListener('click', function () {
      if (!$('adHandoffPrompt').value.trim()) $('btnHandoffAd').click();
      copyText($('adHandoffPrompt').value, 'adStatus');
    });
    $('btnApplyAdPaste').addEventListener('click', function () {
      try {
        var ad = P35.parseAdAnswer($('adPaste').value);
        applyAd(ad, adFormValues());
        gotoStep('scenes');
      } catch (e) {
        setStatus('adStatus', '❌ ' + e.message, 'err');
      }
    });
    $('btnGeminiAd').addEventListener('click', function () {
      var form = adFormValues();
      if (!form.prompt) { setStatus('adStatus', 'আগে বিজ্ঞাপনের প্রম্পট লিখুন (বা উপরের রেডি প্রম্পট বাছুন)।', 'err'); return; }
      var btn = $('btnGeminiAd');
      btn.disabled = true;
      setStatus('adStatus', 'Gemini দিয়ে বিজ্ঞাপন বানানো হচ্ছে (নিজের key)…', 'busy');
      geminiText(P35.buildAdPrompt(form)).then(function (text) {
        var ad = P35.parseAdAnswer(text);
        applyAd(ad, form);
        gotoStep('scenes');
      }).catch(function (err) {
        setStatus('adStatus', '❌ ' + err.message, 'err');
      }).then(function () { btn.disabled = false; });
    });
  }
  /* ================= Phase 37B adapter (features 3-10) ================= */
  var p37bUI = null;
  function p37bAdapter() {
    return {
      app: 'magic',
      getProject: function () { return P; },
      save: function () { autosave(); },
      draw: function () { if (currentStep === 'scenes') drawPreviewFrame(player.t); },
      status: function (msg, kind) { setStatus('editStatus', msg, kind); },
      currentSceneIdx: function () { return Math.max(0, currentSceneIdx()); },
      currentScene: function () {
        var i = currentSceneIdx();
        return i >= 0 ? P.scenes[i] : null;
      },
      drawFrame: function (ctx, W, H, t) {
        drawMagicFrame(ctx, W, H, t, { subtitles: P.subtitles, watermark: P.watermark });
      },
      drawTransparent: function (ctx, W, H, t) {
        if (!P.scenes.length) return;
        var at = sceneAtTime(Math.min(Math.max(0, t - introDur()),
          Math.max(0, scenesTotal() - 0.01)));
        var raw = P.scenes[at.idx];
        var sc = ENGINE.normalizeScene(raw, at.idx);
        if (raw.cutoutImage) {
          var cut = bgImageFor({ bgImage: raw.cutoutImage });
          if (cut) {
            var cs = Math.min(W * 0.86 / cut.naturalWidth, H * 0.60 / cut.naturalHeight);
            ctx.drawImage(cut, (W - cut.naturalWidth * cs) / 2,
              H * 0.54 - cut.naturalHeight * cs / 2,
              cut.naturalWidth * cs, cut.naturalHeight * cs);
          }
        }
        sc.characters.forEach(function (ch) {
          ENGINE.drawCharacterAt(ctx, W, H, H * 0.88, ch, at.local,
            { progress: sc.duration ? at.local / sc.duration : 0, speaking: ch.action === 'talk' });
        });
        if (P37B) P37B.drawSceneExtras(ctx, W, H, t, raw, P, {});
        var line = captionLineAt(raw, at.local);
        if (line && P37B) {
          var cs2 = captionStyleOf();
          P37B.drawSubtitle(ctx, W, H, line.text, {
            preset: (P.wordCaption || {}).preset || 'karaoke', progress: line.progress,
            color: cs2.color, accent: '#fde047', size: cs2.size,
            bgStyle: cs2.bgStyle, localT: at.local, dur: sc.duration
          }, P, raw);
        }
      },
      duration: function () { return totalWithBrand(); },
      format: function () { return P.format; },
      name: function () { return safeFileName(P.title || P.name, 'magic-video'); },
      alphaSize: function () { return outputSize(P.format, '720'); },
      subtitleCues: subtitleCues,
      downloadThumb: function () {
        thumbSelChar = -1;
        drawThumb();
        $('thumbCanvas').toBlob(function (blob) {
          if (blob) downloadBlob(blob, safeFileName(P.title || P.name, 'thumbnail') + '-thumbnail.png');
        }, 'image/png');
      },
      canvasEl: function () { return $('previewCanvas'); },
      musicSelectEl: function () { return $('bgmSelect'); },
      renderAt: function (fmt) {
        var size = outputSize(fmt, '720');
        var total = totalWithBrand();
        return recordVideo({
          canvas: document.createElement('canvas'), W: size[0], H: size[1],
          duration: total, fps: 30,
          draw: function (ctx, t) {
            drawMagicFrame(ctx, size[0], size[1], t,
              { subtitles: P.subtitles, watermark: P.watermark });
          },
          voiceBlob: voiceBlob, voiceDelay: introDur(),
          musicId: P36 ? P36.effectiveMusicId(P) : P.music.track,
          voiceVol: P.music.voiceVol, musicVol: P.music.musicVol, duck: P.music.duck,
          musicRate: P37B ? P37B.musicRate(P) : 1,
          onProgress: function () {}
        }).then(function (res) {
          return { blob: res.blob, ext: res.ext, W: size[0], H: size[1] };
        });
      },
      applyAdToCurrent: function (scenes, fields) {
        P.template = 'product-promo';
        if (fields.style && fields.style !== 'auto') P.style = fields.style;
        P.title = fields.name || P.title;
        P.ad = { headline: fields.name, price: fields.price,
          oldPrice: fields.oldPrice, offer: fields.offer, cta: 'আজই অর্ডার করুন' };
        P.scenes = scenes;
        P.length = Math.round(scenes.reduce(function (s, sc) { return s + sc.duration; }, 0));
        P.script = scenes.map(function (sc) {
          return '[দৃশ্য: দোকান]\n' + (sc.narration || sc.captionText || '');
        }).join('\n');
        player.t = 0; lastElementSceneIdx = -1;
        saveProject(true); refreshAll(); voiceTextFromScript();
        drawPreviewFrame(0);
      },
      createAdVariant: function (name, scenes, fields) {
        var origId = P.id;
        var seed = {
          template: 'product-promo', title: fields.name, topic: fields.name,
          style: fields.style && fields.style !== 'auto' ? fields.style : P.style,
          format: P.format, brandKitId: P.brandKitId || '',
          cast: clone(P.cast || []), scenes: scenes,
          ad: { headline: fields.name, price: fields.price,
            oldPrice: fields.oldPrice, offer: fields.offer, cta: 'আজই অর্ডার করুন' },
          p37b: clone(P37B.normalizeProject(P)),
          script: scenes.map(function (sc) {
            return '[দৃশ্য: দোকান]\n' + (sc.narration || sc.captionText || '');
          }).join('\n'),
          length: Math.round(scenes.reduce(function (s, sc) { return s + sc.duration; }, 0))
        };
        var proj = createProject(name, 'product-promo', seed);
        var newId = proj ? proj.id : '';
        openProject(origId);
        return newId;
      },
      refreshHost: function () { refreshAll(); }
    };
  }
  function mountP37B() {
    if (!P37B || p37bUI || !$('p37bTools')) return;
    p37bUI = P37B.mountPanel($('p37bTools'), p37bAdapter());
  }
  function mountP34UIs() {
    if (!P34) return;
    if (!voiceCleanupUI && $('voiceCleanupBox')) {
      voiceCleanupUI = P34.mountVoiceCleanup($('voiceCleanupBox'), {
        getBlob: function () { return voiceBlob; },
        setBlob: function (blob, label) { setVoiceBlob(blob, label); }
      });
    }
    ['brandKitBox', 'brandKitBoxHome'].forEach(function (id) {
      var el = $(id);
      if (!el || el._p34mounted) return;
      el._p34mounted = true;
      brandKitUIs.push(P34.mountBrandKit(el, {
        getAppliedId: function () { return P ? (P.brandKitId || '') : ''; },
        setAppliedId: function (id) { if (P) { P.brandKitId = id; autosave(); } },
        onChange: function () {
          refreshP34UIs();
          if (currentStep === 'scenes') drawPreviewFrame(player.t);
          if (currentStep === 'export') drawThumb();
        }
      }));
    });
  }
  /* Phase 37: series/cast/episode builder (shared with Cartoon Studio 2) */
  var p37SeriesUI = null;
  function mountP37Series() {
    if (!P37 || p37SeriesUI || !$('p37SeriesTools')) return;
    p37SeriesUI = P37.mountSeriesUI($('p37SeriesTools'), {
      app: 'magic',
      status: function (msg, kind) { setStatus('globalStatus', msg, kind); },
      createEpisode: function (seed) {
        var proj = createProject(seed.name, 'family-fun', seed);
        if (!proj) throw new Error('প্রজেক্ট তৈরি হয়নি — স্টোরেজ ভরে গেছে হতে পারে।');
        gotoStep('scenes');
        return proj.id;
      }
    });
  }
  function wireEvents() {
    mountP34UIs();
    mountP35UIs();
    mountP36UIs();
    mountP37Series();
    mountP37B();
    wireInstall();
    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.addEventListener('click', function () { gotoStep(b.getAttribute('data-step')); });
    });
    document.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () { gotoStep(b.getAttribute('data-goto')); });
    });

    /* home + templates */
    $('templateGrid').addEventListener('click', function (e) {
      var card = e.target.closest('[data-template]');
      if (card) applyTemplate(card.getAttribute('data-template'), true);
    });
    $('templateGrid2').addEventListener('click', function (e) {
      var card = e.target.closest('[data-template]');
      if (card) applyTemplate(card.getAttribute('data-template'), false);
    });
    $('importProjectInput').addEventListener('change', function (e) {
      var file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      file.text().then(function (text) {
        var data;
        try { data = JSON.parse(text); } catch (err) { throw new Error('JSON পড়া যায়নি।'); }
        if (!data || typeof data !== 'object' || !Array.isArray(data.scenes)) {
          throw new Error('এটি ম্যাজিক স্টুডিওর প্রজেক্ট ফাইল নয়।');
        }
        if (!data.name) data.name = 'ইমপোর্ট করা প্রজেক্ট';
        normalizeProjectData(data);
        data.id = uid(); data.created = Date.now();
        P = data; voiceBlob = null; undoStack = [];
        if (saveProject()) {
          refreshAll();
          setStatus('projectStatus', '✅ প্রজেক্ট ইমপোর্ট হয়েছে: ' + P.name, 'ok');
        }
      }).catch(function (err) {
        setStatus('projectStatus', '❌ ইমপোর্ট ব্যর্থ: ' + err.message, 'err');
      });
    });
    $('projectList').addEventListener('click', function (e) {
      var open = e.target.closest('[data-proj-open]');
      var dup = e.target.closest('[data-proj-dup]');
      var ren = e.target.closest('[data-proj-rename]');
      var exp = e.target.closest('[data-proj-export]');
      var del = e.target.closest('[data-proj-del]');
      if (open) { if (openProject(open.getAttribute('data-proj-open'))) gotoStep('topic'); }
      else if (dup) {
        var data = loadProjectData(dup.getAttribute('data-proj-dup'));
        if (data) {
          data.id = uid(); data.name = data.name + ' (কপি)'; data.created = Date.now();
          var keep = P;
          P = data;
          if (saveProject()) setStatus('projectStatus', '✅ কপি তৈরি হয়েছে: ' + data.name, 'ok');
          P = keep;
          renderProjectList();
        }
      } else if (ren) {
        var id = ren.getAttribute('data-proj-rename');
        var proj = loadProjectData(id);
        if (!proj) return;
        var name = window.prompt('প্রজেক্টের নতুন নাম:', proj.name);
        if (name && name.trim()) {
          proj.name = name.trim();
          if (P && P.id === id) { P.name = proj.name; saveProject(true); }
          else {
            localStorage.setItem(LS_PREFIX + id, JSON.stringify(proj));
            writeIndex(readIndex().map(function (m) {
              if (m.id === id) m.name = proj.name;
              return m;
            }));
          }
          renderProjectList();
        }
      } else if (exp) {
        var d2 = loadProjectData(exp.getAttribute('data-proj-export'));
        if (d2) {
          downloadBlob(new Blob([JSON.stringify(d2, null, 2)], { type: 'application/json' }),
            safeFileName(d2.name, 'project') + '.json');
          setStatus('projectStatus', '✅ JSON ব্যাকআপ ডাউনলোড হয়েছে।', 'ok');
        }
      } else if (del) {
        var did = del.getAttribute('data-proj-del');
        var meta = readIndex().filter(function (m) { return m.id === did; })[0];
        if (window.confirm('“' + (meta ? meta.name : '') + '” প্রজেক্টটি মুছে ফেলবেন? এই কাজ ফেরত আনা যাবে না।')) {
          deleteProject(did);
          setStatus('projectStatus', 'প্রজেক্ট মোছা হয়েছে।', 'ok');
        }
      }
    });

    /* project search + folders (shared with Home; project data untouched) */
    $('projectSearch').addEventListener('input', function () {
      projectSearchText = $('projectSearch').value;
      renderProjectList();
    });
    $('projectFolderFilter').addEventListener('change', function () {
      filterFolder = $('projectFolderFilter').value;
      renderProjectList();
    });
    function createFolder() {
      var input = $('newFolderName');
      var name = (input.value || '').trim().slice(0, 40);
      if (!name) { setStatus('projectStatus', 'ফোল্ডারের নাম লিখুন।', 'err'); input.focus(); return; }
      loadFolders();
      if (folderState.folders.some(function (f) { return f.name.toLowerCase() === name.toLowerCase(); })) {
        setStatus('projectStatus', 'এই নামে ফোল্ডার আগেই আছে।', 'err'); return;
      }
      folderState.folders.push({
        id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: name, created: Date.now()
      });
      if (!saveFolders()) {
        folderState.folders.pop();
        setStatus('projectStatus', 'ফোল্ডার সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে।', 'err');
        return;
      }
      input.value = '';
      filterFolder = 'all';
      renderProjectList();
      setStatus('projectStatus', '✅ “' + name + '” ফোল্ডার তৈরি — প্রজেক্টের কার্ড থেকে ফোল্ডার বেছে দিন।', 'ok');
    }
    $('btnNewFolder').addEventListener('click', createFolder);
    $('newFolderName').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); createFolder(); }
    });
    $('folderChips').addEventListener('click', function (e) {
      var del = e.target.closest('[data-folder-del]');
      var chipBtn = e.target.closest('[data-folder-filter]');
      if (del) {
        var id = del.getAttribute('data-folder-del');
        var name = folderName(id);
        if (!window.confirm('“' + name + '” ফোল্ডারটি মুছে ফেলবেন? প্রজেক্টগুলো মুছবে না, শুধু ফোল্ডার থেকে বেরিয়ে আসবে।')) return;
        loadFolders();
        folderState.folders = folderState.folders.filter(function (f) { return f.id !== id; });
        Object.keys(folderState.assignments).forEach(function (k) {
          if (folderState.assignments[k] === id) delete folderState.assignments[k];
        });
        if (filterFolder === id) filterFolder = 'all';
        saveFolders();
        renderProjectList();
        setStatus('projectStatus', '“' + name + '” ফোল্ডার মোছা হয়েছে — প্রজেক্টগুলো আগের মতোই আছে।', 'ok');
      } else if (chipBtn) {
        filterFolder = chipBtn.getAttribute('data-folder-filter');
        renderProjectList();
      }
    });
    $('projectList').addEventListener('change', function (e) {
      var sel = e.target.closest('[data-proj-folder]');
      if (!sel) return;
      var pid = sel.getAttribute('data-proj-folder');
      loadFolders();
      if (sel.value) folderState.assignments['magic:' + pid] = sel.value;
      else delete folderState.assignments['magic:' + pid];
      if (!saveFolders()) {
        setStatus('projectStatus', 'ফোল্ডার সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে।', 'err');
      } else {
        setStatus('projectStatus', sel.value
          ? '✅ প্রজেক্টটি “' + folderName(sel.value) + '” ফোল্ডারে রাখা হয়েছে।'
          : 'প্রজেক্টটি ফোল্ডার থেকে বের করা হয়েছে।', 'ok');
      }
      renderProjectList();
    });

    /* topic */
    ['projTitle', 'topicText', 'formatSel', 'lengthSel', 'dialectSel', 'styleSel'].forEach(function (id) {
      $(id).addEventListener('input', function () { readTopicForm(); autosave(); });
      $(id).addEventListener('change', function () {
        readTopicForm(); autosave();
        if (id === 'dialectSel' && $('dialectHint')) {
          $('dialectHint').textContent = dialectHintText(P.dialect);
        }
      });
    });

    /* script */
    $('scriptText').addEventListener('input', function () {
      P.script = $('scriptText').value;
      autosave();
    });
    $('splitMode').addEventListener('change', function () {
      P.splitMode = $('splitMode').value;
      autosave();
    });
    $('btnHandoffScript').addEventListener('click', function () {
      $('scriptPrompt').value = buildScriptPrompt();
      setStatus('scriptAiStatus', 'প্রম্পট তৈরি — কপি করে Claude / ChatGPT / Gemini-তে পেস্ট করুন, উত্তর এনে নিচে পেস্ট করুন।', 'ok');
    });
    $('btnCopyScriptPrompt').addEventListener('click', function () {
      if (!$('scriptPrompt').value) $('scriptPrompt').value = buildScriptPrompt();
      copyText($('scriptPrompt').value, 'scriptAiStatus');
    });
    $('btnGeminiScript').addEventListener('click', function () {
      var btn = $('btnGeminiScript');
      btn.disabled = true;
      setStatus('scriptAiStatus', 'Gemini দিয়ে স্ক্রিপ্ট বানানো হচ্ছে…', 'busy');
      geminiText(buildScriptPrompt()).then(function (text) {
        btn.disabled = false;
        applyScript(text, 'scriptAiStatus');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('scriptAiStatus', '❌ ' + e.message, 'err');
      });
    });
    $('btnApplyPaste').addEventListener('click', function () {
      var text = $('scriptPaste').value.trim();
      if (!text) { setStatus('scriptAiStatus', 'আগে AI-এর উত্তর পেস্ট করুন।', 'err'); return; }
      applyScript(text, 'scriptAiStatus');
    });
    $('btnCheckScript').addEventListener('click', function () {
      var res = runScriptCheck();
      setStatus('scriptStatus', res.errors.length
        ? '❌ ' + bnNum(res.errors.length) + 'টি ভুল আছে — উপরের নির্দেশনা অনুযায়ী ঠিক করুন।'
        : '✅ ফরম্যাট ঠিক আছে — এখন দৃশ্যে ভাগ করুন।', res.errors.length ? 'err' : 'ok');
    });
    $('btnSplitScenes').addEventListener('click', function () {
      P.script = $('scriptText').value;
      if (!P.script.trim()) { setStatus('scriptStatus', 'স্ক্রিপ্ট খালি — আগে লিখুন বা AI দিয়ে বানান।', 'err'); return; }
      var check = runScriptCheck();
      if (check.errors.length) {
        setStatus('scriptStatus', '❌ আগে উপরের ফরম্যাটের ভুলগুলো ঠিক করুন, তারপর দৃশ্যে ভাগ করুন।', 'err');
        return;
      }
      P.splitMode = $('splitMode').value;
      P.scenes = scriptToScenes(P.script, P.splitMode);
      if (P36) { P36.autoPlaceAmbience(P.scenes); P36.normalizeProject(P); }
      autosave();
      renderSceneSummary();
      voiceTextFromScript(); refreshTele();
      var splitMsg = '✅ ' + bnNum(P.scenes.length) + 'টি দৃশ্যে ভাগ হয়েছে — মোট প্রায় '
        + bnNum(scenesTotal().toFixed(1)) + ' সেকেন্ড (লক্ষ্য ' + bnNum(P.length) + ' সেকেন্ড)।';
      setStatus('scriptStatus', splitMsg, 'ok');
      refreshP36UIs();
      gotoStep('scenes');
      setStatus('editStatus', splitMsg + ' প্রিভিউ দেখে সাজান।', 'ok');
    });
    $('sceneSummaryList').addEventListener('click', function (e) {
      var up = e.target.closest('[data-sum-up]');
      var down = e.target.closest('[data-sum-down]');
      var del = e.target.closest('[data-sum-del]');
      function swap(a, b) {
        if (b < 0 || b >= P.scenes.length) return;
        var tmp = P.scenes[a]; P.scenes[a] = P.scenes[b]; P.scenes[b] = tmp;
        autosave(); renderSceneSummary();
      }
      if (up) swap(parseInt(up.getAttribute('data-sum-up'), 10), parseInt(up.getAttribute('data-sum-up'), 10) - 1);
      else if (down) swap(parseInt(down.getAttribute('data-sum-down'), 10), parseInt(down.getAttribute('data-sum-down'), 10) + 1);
      else if (del) {
        var i = parseInt(del.getAttribute('data-sum-del'), 10);
        if (window.confirm('দৃশ্য ' + bnNum(i + 1) + ' মুছে ফেলবেন?')) {
          P.scenes.splice(i, 1);
          autosave(); renderSceneSummary();
        }
      }
    });
    $('btnAddSceneSummary').addEventListener('click', function () { addScene(); renderSceneSummary(); });

    /* scenes */
    $('btnPlayPause').addEventListener('click', togglePlayer);
    $('scrub').addEventListener('input', function () {
      stopPlayer();
      player.t = totalWithBrand() * ($('scrub').value / 1000);
      drawPreviewFrame(player.t);
    });
    function addScene() {
      var tpl = templateById(P.template);
      P.scenes.push({
        duration: 4, set: tpl.set, timeOfDay: 'day',
        camera: 'static', lighting: 'auto', furniture: 'auto', room: null,
        wallDecor: 'auto', mode: 'normal', props: [],
        ambience: P36 ? P36.ambienceForScene({ set: tpl.set, narration: '', dialogue: [] }) : '',
        characters: (P.cast || []).slice(0, 2).map(function (c, i) {
          var ch = clone(c); ch.expression = 'neutral'; ch.pose = 'stand';
          ch.action = 'idle'; ch.position = ch.position || 'stand';
          ch.x = i === 0 ? 0.32 : 0.68; ch.flip = i === 1;
          return ch;
        }),
        dialogue: [], narration: '', subtitle: true, captionText: '',
        captionColor: '#ffffff',
        captionSize: P.p36 && P.p36.subtitleSize ? P.p36.subtitleSize / 100 : 1,
        captionBg: true,
      captionPosition: 'bottom', captionBgStyle: 'dark', sfx: '',
        imageSource: 'canvas', imagePrompt: '', bgImage: '', imageNote: ''
      });
      autosave();
    }
    $('btnAddScene').addEventListener('click', function () {
      addScene(); renderSceneList(); drawPreviewFrame(player.t);
    });
    $('sceneList').addEventListener('input', onSceneField);
    $('sceneList').addEventListener('change', onSceneField);
    function onSceneField(e) {
      if (P36 && P36.handleSceneCardChange(e, p36Adapter())) return;
      var el = e.target;
      var uploadIdx = el.getAttribute('data-img-upload');
      if (uploadIdx != null) {
        var file = el.files && el.files[0];
        el.value = '';
        if (!file) return;
        var ui = parseInt(uploadIdx, 10);
        setStatus('imgStatus-' + ui, 'ছবি বসানো হচ্ছে…', 'busy');
        setSceneImage(ui, file, 'আপলোড করা ছবি দৃশ্যের পেছনে বসেছে।').catch(function (err) {
          setStatus('imgStatus-' + ui, '❌ ' + err.message, 'err');
        });
        return;
      }
      var si = el.getAttribute('data-sc');
      var field = el.getAttribute('data-field');
      if (si == null || !field) return;
      var sc = P.scenes[parseInt(si, 10)];
      if (!sc) return;
      var ci = el.getAttribute('data-ci');
      if (ci != null) {
        var ch = sc.characters[parseInt(ci, 10)];
        if (!ch) return;
        if (field === 'archetype') {
          var keep = { expression: ch.expression, pose: ch.pose, action: ch.action,
            x: ch.x, flip: ch.flip, position: ch.position, ageStage: ch.ageStage,
            handItem: ch.handItem };
          if (String(el.value).indexOf('my:') === 0) {
            var mine = myCharacters()[parseInt(String(el.value).slice(3), 10)];
            if (mine) sc.characters[parseInt(ci, 10)] = Object.assign(clone(mine), keep);
          } else {
            var ai = parseInt(el.value, 10);
            if (ai >= 0 && DATA.CHARACTERS[ai]) {
              sc.characters[parseInt(ci, 10)] = Object.assign(clone(DATA.CHARACTERS[ai]), keep);
            }
          }
        } else {
          ch[field] = el.value;
        }
      } else if (field === 'timeOfDay') {
        sc.timeOfDay = normTod(el.value); /* Phase 45: 6 times, day = morning */
      } else if (field === 'weather') {
        sc.weather = el.value || 'sunny'; /* Phase 45 */
      } else if (field === 'duration') {
        sc.duration = Math.max(1, Math.min(30, parseFloat(el.value) || 4));
      } else if (field === 'dialogue') {
        sc.dialogue = el.value.split(/\n/).map(function (line) {
          var m = line.match(/^\s*([^:：]{1,30})\s*[:：]\s*(.*)$/);
          return m && m[2].trim() ? { speaker: m[1].trim(), text: m[2].trim() } : null;
        }).filter(Boolean);
      } else {
        sc[field] = el.value;
      }
      autosave();
      if (field === 'imageSource' || field === 'archetype') renderSceneList();
      drawPreviewFrame(player.t);
    }
    $('sceneList').addEventListener('click', function (e) {
      var bgPick = e.target.closest && e.target.closest('[data-bg-pick]');
      if (bgPick) {
        var bgIdx = parseInt(bgPick.getAttribute('data-bg-pick'), 10);
        var bgScene = P.scenes[bgIdx];
        if (bgScene && window.MunajatBgPicker) {
          window.MunajatBgPicker.open({
            current: { set: bgScene.set, timeOfDay: normTod(bgScene.timeOfDay),
              weather: bgScene.weather || 'sunny' },
            onPick: function (pick) {
              bgScene.set = pick.set;
              bgScene.timeOfDay = pick.timeOfDay;
              bgScene.weather = pick.weather;
              autosave(); renderSceneList(); drawPreviewFrame(player.t);
            }
          });
        }
        return;
      }
      if (P36 && P36.handleSceneCardClick(e, p36Adapter())) return;
      var up = e.target.closest('[data-scene-up]');
      var down = e.target.closest('[data-scene-down]');
      var del = e.target.closest('[data-scene-del]');
      var prev = e.target.closest('[data-scene-preview]');
      var charAdd = e.target.closest('[data-scene-char-add]');
      var charDel = e.target.closest('[data-scene-char-del]');
      var promptRefresh = e.target.closest('[data-img-prompt-refresh]');
      var imgCopy = e.target.closest('[data-img-copy]');
      var imgGemini = e.target.closest('[data-img-gemini]');
      var imgPoll = e.target.closest('[data-img-pollinations]');
      var imgFlow = e.target.closest('[data-img-flow]');
      var imgArtistly = e.target.closest('[data-img-artistly]');
      var imgRemove = e.target.closest('[data-img-remove]');
      var cutoutRemove = e.target.closest('[data-cutout-remove]');
      var sfxPrev = e.target.closest('[data-sfx-preview]');
      function swap(a, b) {
        if (b < 0 || b >= P.scenes.length) return;
        var tmp = P.scenes[a]; P.scenes[a] = P.scenes[b]; P.scenes[b] = tmp;
        autosave(); renderSceneList(); drawPreviewFrame(player.t);
      }
      function promptOf(i) {
        var sc = P.scenes[i];
        if (!sc.imagePrompt) sc.imagePrompt = buildImagePrompt(sc);
        return sc.imagePrompt;
      }
      if (sfxPrev) {
        var sfxScene = P.scenes[parseInt(sfxPrev.getAttribute('data-sfx-preview'), 10)];
        if (sfxScene && sfxScene.sfx) playSfx(sfxScene.sfx, 'editStatus');
        else setStatus('editStatus', 'আগে এই দৃশ্যের জন্য একটি শব্দ (SFX) বাছুন।', 'err');
      }
      else if (up) swap(parseInt(up.getAttribute('data-scene-up'), 10), parseInt(up.getAttribute('data-scene-up'), 10) - 1);
      else if (down) swap(parseInt(down.getAttribute('data-scene-down'), 10), parseInt(down.getAttribute('data-scene-down'), 10) + 1);
      else if (del) {
        var i = parseInt(del.getAttribute('data-scene-del'), 10);
        if (window.confirm('দৃশ্য ' + bnNum(i + 1) + ' মুছে ফেলবেন?')) {
          P.scenes.splice(i, 1);
          autosave(); renderSceneList(); drawPreviewFrame(player.t);
        }
      } else if (prev) {
        stopPlayer();
        player.t = sceneStartTime(parseInt(prev.getAttribute('data-scene-preview'), 10)) + 0.4;
        drawPreviewFrame(player.t);
        $('previewCanvas').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (charAdd) {
        var si = parseInt(charAdd.getAttribute('data-scene-char-add'), 10);
        var sc2 = P.scenes[si];
        if (sc2.characters.length >= 5) { setStatus('editStatus', 'এক দৃশ্যে সর্বোচ্চ ৫টি চরিত্র।', 'err'); return; }
        var base = (P.cast || [])[sc2.characters.length % Math.max(1, (P.cast || []).length)]
          || DATA.CHARACTERS[0];
        var ch = clone(base);
        ch.expression = 'neutral'; ch.pose = 'stand';
        ch.x = 0.2 + sc2.characters.length * 0.18;
        sc2.characters.push(ch);
        autosave(); renderSceneList(); drawPreviewFrame(player.t);
      } else if (charDel) {
        var parts = charDel.getAttribute('data-scene-char-del').split(':');
        P.scenes[parseInt(parts[0], 10)].characters.splice(parseInt(parts[1], 10), 1);
        autosave(); renderSceneList(); drawPreviewFrame(player.t);
      } else if (promptRefresh) {
        var pi = parseInt(promptRefresh.getAttribute('data-img-prompt-refresh'), 10);
        P.scenes[pi].imagePrompt = buildImagePrompt(P.scenes[pi]);
        autosave(); renderSceneList();
        setStatus('imgStatus-' + pi, 'প্রম্পট আবার বানানো হয়েছে।', 'ok');
      } else if (imgCopy) {
        var ci2 = parseInt(imgCopy.getAttribute('data-img-copy'), 10);
        copyText(promptOf(ci2), 'imgStatus-' + ci2);
      } else if (imgGemini) {
        var gi = parseInt(imgGemini.getAttribute('data-img-gemini'), 10);
        imgGemini.disabled = true;
        setStatus('imgStatus-' + gi, 'Gemini দিয়ে ছবি বানানো হচ্ছে (নিজের key)…', 'busy');
        TTS.withKeyFailover('gemini', TTS.getGeminiKey(), function (entry) {
          return geminiImageBlob(promptOf(gi), P.format, entry.key);
        }, 'Gemini key দেওয়া হয়নি। কথাশিল্পী বা AI Video Maker-এ নিজের ফ্রি Gemini key সংরক্ষণ করুন।')
          .then(function (blob) {
            return setSceneImage(gi, blob, 'Gemini ছবি দৃশ্যের পেছনে বসেছে।');
          }).catch(function (err) {
            setStatus('imgStatus-' + gi, '❌ ' + err.message, 'err');
            renderSceneList();
          });
      } else if (imgPoll) {
        var poi = parseInt(imgPoll.getAttribute('data-img-pollinations'), 10);
        imgPoll.disabled = true;
        setStatus('imgStatus-' + poi, 'Pollinations দিয়ে ফ্রি ছবি বানানো হচ্ছে…', 'busy');
        pollinationsImageBlob(promptOf(poi)).then(function (blob) {
          return setSceneImage(poi, blob, 'Pollinations ছবি বসেছে (ফ্রি — চরিত্র সব দৃশ্যে একই নাও থাকতে পারে)।');
        }).catch(function (err) {
          setStatus('imgStatus-' + poi, '❌ ' + err.message, 'err');
          renderSceneList();
        });
      } else if (imgFlow) {
        var fi = parseInt(imgFlow.getAttribute('data-img-flow'), 10);
        if (navigator.clipboard) navigator.clipboard.writeText(promptOf(fi)).catch(function () {});
        window.open('https://flow.google.com/', '_blank');
        setStatus('imgStatus-' + fi, '✅ প্রম্পট কপি হয়েছে, Flow খুলছে। Flow-তে ছবি বানিয়ে ডাউনলোড করে এখানে “ছবি আপলোড” দিয়ে আনুন। (Flow-তে API নেই, লগইন Flow-র নিজের সাইটে।)', 'ok');
      } else if (imgArtistly) {
        var ai2 = parseInt(imgArtistly.getAttribute('data-img-artistly'), 10);
        if (navigator.clipboard) navigator.clipboard.writeText(promptOf(ai2)).catch(function () {});
        downloadReferencePng(P.scenes[ai2], ai2);
        window.open('https://app.artistly.ai/ai/image-designer-v6', '_blank');
        setStatus('imgStatus-' + ai2, '✅ প্রম্পট কপি হয়েছে, চরিত্রের রেফারেন্স ছবি ডাউনলোড হচ্ছে, Artistly খুলছে। Consistent Character-এ রেফারেন্স দিয়ে ছবি বানিয়ে এখানে “ছবি আপলোড” দিয়ে আনুন। (Artistly-তে API নেই, লগইন Artistly-র নিজের সাইটে।)', 'ok');
      } else if (cutoutRemove) {
        var cri = parseInt(cutoutRemove.getAttribute('data-cutout-remove'), 10);
        P.scenes[cri].cutoutImage = '';
        autosave(); renderSceneList(); drawPreviewFrame(player.t);
        setStatus('editStatus', 'কাটআউট সরানো হয়েছে।', 'ok');
      } else if (imgRemove) {
        var ri = parseInt(imgRemove.getAttribute('data-img-remove'), 10);
        P.scenes[ri].bgImage = '';
        P.scenes[ri].imageNote = '';
        autosave(); renderSceneList(); drawPreviewFrame(player.t);
        setStatus('imgStatus-' + ri, 'ছবি সরানো হয়েছে — কার্টুন দৃশ্য ফিরেছে।', 'ok');
      }
    });

    /* caption style */
    $('captionPreset').addEventListener('change', function () {
      var preset = CAPTION_PRESETS[$('captionPreset').value];
      if (preset) {
        $('captionSize').value = preset.size;
        $('captionColor').value = preset.color;
        $('captionPosition').value = preset.position;
        $('captionBgStyle').value = preset.bgStyle;
      }
      readCaptionForm();
    });
    ['captionSize', 'captionColor', 'captionPosition', 'captionBgStyle'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        $('captionPreset').value = 'custom';
        readCaptionForm();
      });
      $(id).addEventListener('change', function () {
        $('captionPreset').value = 'custom';
        readCaptionForm();
      });
    });

    /* Phase 34 Part 2: word captions */
    ['wordCaptionOn', 'wordCaptionPreset'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('change', function () {
        P.wordCaption = { on: $('wordCaptionOn').checked, preset: $('wordCaptionPreset').value };
        autosave(); drawPreviewFrame(player.t);
      });
    });

    /* character customizer + my characters (shared with CS2) */
    $('custBase').addEventListener('change', function () {
      var base = DATA.CHARACTERS[parseInt($('custBase').value, 10)];
      if (base) setCustChar(base);
    });
    ['custName', 'custOutfit', 'custHair', 'custAge', 'custAgeStage', 'custGlasses', 'custBeard', 'custCap']
      .forEach(function (id) {
        $(id).addEventListener('input', drawCustPreview);
        $(id).addEventListener('change', drawCustPreview);
      });
    $('custAge').addEventListener('change', function () {
      if (custChar) delete custChar.ageGroup; /* legacy age chosen by hand */
      if (builderExtrasUI) builderExtrasUI.refresh();
      if ($('custAgeStage')) {
        $('custAgeStage').value = $('custAge').value === 'child' ? 1
          : $('custAge').value === 'elder' ? 6 : 4;
      }
      drawCustPreview();
    });
    $('custSkin').addEventListener('click', function (e) {
      var b = e.target.closest('[data-skin]');
      if (!b || !custChar) return;
      custChar.skinKey = b.getAttribute('data-skin');
      custChar.skin = ENGINE.SKIN_TONES[custChar.skinKey] || custChar.skin;
      if (builderExtrasUI) builderExtrasUI.refresh();
      renderCustSwatches(); drawCustPreview();
    });
    $('custColor').addEventListener('click', function (e) {
      var b = e.target.closest('[data-color]');
      if (!b || !custChar) return;
      custChar.color = b.getAttribute('data-color');
      if (custChar.outfitColors) custChar.outfitColors.top = custChar.color;
      if (builderExtrasUI) builderExtrasUI.refresh();
      renderCustSwatches(); drawCustPreview();
    });
    /* Phase 40: legacy দাড়ি/চশমা/ক্যাপ checkboxes keep style fields in sync */
    [['custBeard', 'beard'], ['custGlasses', 'glasses'], ['custCap', 'cap']]
      .forEach(function (pair) {
        $(pair[0]).addEventListener('change', function () {
          if (P40 && custChar) P40.legacyChanged(custChar, pair[1], $(pair[0]).checked);
          syncCustControls();
          if (builderExtrasUI) builderExtrasUI.refresh();
          drawCustPreview();
        });
      });
    $('custAgeStage').addEventListener('change', function () {
      if (custChar) delete custChar.ageGroup; /* legacy stage chosen by hand */
      if (builderExtrasUI) builderExtrasUI.refresh();
      drawCustPreview();
    });
    $('btnSaveMyChar').addEventListener('click', function () {
      var ch = normalizeCastChar(clone(readCustChar()));
      var list = myCharacters();
      var existing = list.findIndex(function (c) { return c.name === ch.name; });
      if (existing >= 0) list[existing] = ch; else list.push(ch);
      if (!saveMyCharacters(list)) {
        setStatus('charStatus', '❌ সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে।', 'err');
        return;
      }
      renderMyChars();
      if (currentStep === 'scenes') renderSceneList();
      setStatus('charStatus', '✅ “' + ch.name + '” আমার চরিত্রে সংরক্ষিত — কার্টুন স্টুডিও ২-তেও পাবেন, আর দৃশ্যের চরিত্র তালিকায় ⭐ দিয়ে দেখাবে।', 'ok');
    });
    $('btnAddToCast').addEventListener('click', function () {
      var ch = normalizeCastChar(clone(readCustChar()));
      var existing = P.cast.findIndex(function (c) { return c.name === ch.name; });
      if (existing >= 0) P.cast[existing] = ch; else P.cast.push(ch);
      autosave(); renderCast();
      setStatus('charStatus', '✅ “' + ch.name + '” এই প্রজেক্টের কাস্টে যোগ হয়েছে — স্ক্রিপ্টে [চরিত্র: ' + ch.name + '] লিখলেই তাকে পাওয়া যাবে।', 'ok');
    });
    $('btnCustToScene').addEventListener('click', function () {
      var ch = normalizeCastChar(clone(readCustChar()));
      var idx = addCharToScene(ch);
      if (idx === -1) setStatus('charStatus', 'আগে দৃশ্য বানান (AI স্ক্রিপ্ট ধাপ), তারপর চরিত্র বসান।', 'err');
      else if (idx === -2) setStatus('charStatus', 'এই দৃশ্যে ইতিমধ্যে ৫টি চরিত্র আছে — অন্য দৃশ্য বেছে আবার চেষ্টা করুন।', 'err');
      else setStatus('charStatus', '✅ “' + ch.name + '” দৃশ্য ' + bnNum(idx + 1) + '-এ বসেছে — উপরে প্রিভিউতে দেখুন।', 'ok');
    });
    $('myCharGrid').addEventListener('click', function (e) {
      var del = e.target.closest('[data-mychar-del]');
      var toScene = e.target.closest('[data-mychar-scene]');
      var cell = e.target.closest('[data-mychar]');
      if (del) {
        var list = myCharacters();
        var removed = list.splice(parseInt(del.getAttribute('data-mychar-del'), 10), 1)[0];
        saveMyCharacters(list);
        renderMyChars();
        if (currentStep === 'scenes') renderSceneList();
        setStatus('charStatus', '“' + (removed ? removed.name : '') + '” আমার চরিত্র থেকে মোছা হয়েছে (কার্টুন স্টুডিও ২ থেকেও যাবে)।', 'ok');
        return;
      }
      if (toScene) {
        var ch2 = myCharacters()[parseInt(toScene.getAttribute('data-mychar-scene'), 10)];
        if (!ch2) return;
        var idx2 = addCharToScene(ch2);
        if (idx2 === -1) setStatus('charStatus', 'আগে দৃশ্য বানান (AI স্ক্রিপ্ট ধাপ), তারপর চরিত্র বসান।', 'err');
        else if (idx2 === -2) setStatus('charStatus', 'এই দৃশ্যে ইতিমধ্যে ৫টি চরিত্র আছে।', 'err');
        else setStatus('charStatus', '✅ “' + ch2.name + '” দৃশ্য ' + bnNum(idx2 + 1) + '-এ বসেছে।', 'ok');
        return;
      }
      if (cell) {
        var ch3 = myCharacters()[parseInt(cell.getAttribute('data-mychar'), 10)];
        if (ch3) {
          setCustChar(ch3);
          setStatus('charStatus', '“' + ch3.name + '” কাস্টমাইজারে এসেছে — বদলে আবার সংরক্ষণ করতে পারেন।', 'ok');
        }
      }
    });
    $('castRow').addEventListener('click', function (e) {
      var edit = e.target.closest('[data-cast-edit]');
      var del = e.target.closest('[data-cast-del]');
      if (edit) {
        var ch = P.cast[parseInt(edit.getAttribute('data-cast-edit'), 10)];
        if (ch) setCustChar(ch);
      } else if (del) {
        P.cast.splice(parseInt(del.getAttribute('data-cast-del'), 10), 1);
        autosave(); renderCast();
      }
    });

    /* SFX preview / volume / auto */
    $('btnSfxPreview').addEventListener('click', function () {
      playSfx($('sfxPreviewSelect').value, 'sfxStatus');
    });
    $('sfxVolume').addEventListener('input', function () {
      P.sfxVolume = parseInt($('sfxVolume').value, 10) || 0;
      $('sfxVolumeVal').textContent = bnNum(P.sfxVolume);
      autosave();
    });
    $('btnAutoSfx').addEventListener('click', function () {
      if (!P.scenes.length) {
        setStatus('sfxStatus', 'আগে দৃশ্য বানান, তারপর অটো SFX বসান।', 'err');
        return;
      }
      var added = 0;
      P.scenes.forEach(function (sc, i) {
        if (sc.sfx) return; /* never overwrite a manual choice */
        var id = autoSfxForScene(sc, i, P.scenes.length);
        if (id) { sc.sfx = id; added++; }
      });
      autosave();
      if (currentStep === 'scenes') renderSceneList();
      setStatus('sfxStatus', added
        ? '✅ ' + bnNum(added) + 'টি দৃশ্যে অটো SFX বসেছে — “দৃশ্য ও চরিত্র” ধাপে শুনে বদলাতে পারেন।'
        : 'কোনো দৃশ্যে নতুন শব্দ বসেনি — হয় সব দৃশ্যে আগেই শব্দ আছে, নয়তো লেখা থেকে মিল পাওয়া যায়নি। নিজে বেছে দিন।',
        added ? 'ok' : 'err');
    });

    /* voice */
    $('voiceTabs').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-vtab]');
      if (!tab) return;
      document.querySelectorAll('#voiceTabs .tab2').forEach(function (b) {
        b.classList.toggle('active', b === tab);
      });
      document.querySelectorAll('[data-vpanel]').forEach(function (el) {
        el.hidden = el.getAttribute('data-vpanel') !== tab.getAttribute('data-vtab');
      });
      if (tab.getAttribute('data-vtab') === 'record') refreshTele();
    });
    $('voiceEngine').addEventListener('change', function () {
      var eng = $('voiceEngine').value;
      ['edge', 'gemini', 'elevenlabs', 'cartesia', 'fish'].forEach(function (id) {
        $('vbox-' + id).hidden = id !== eng;
      });
      P.voice.engine = eng;
      autosave();
    });
    document.querySelectorAll('[data-loadvoices]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var eng = btn.getAttribute('data-loadvoices');
        btn.disabled = true;
        setStatus('voiceStatus', 'ভয়েস তালিকা আনা হচ্ছে…', 'busy');
        var loaders = { elevenlabs: TTS.elevenLabsVoices, cartesia: TTS.cartesiaVoices, fish: TTS.fishVoices };
        loaders[eng]().then(function (voices) {
          btn.disabled = false;
          var sel = $(eng + 'Voice');
          sel.innerHTML = (voices || []).map(function (v) {
            var id = v.id || v.voice_id || v._id || '';
            var label = v.label || v.name || id;
            return '<option value="' + esc(id) + '">' + esc(label) + '</option>';
          }).join('');
          setStatus('voiceStatus', voices && voices.length
            ? '✅ ' + bnNum(voices.length) + 'টি ভয়েস পাওয়া গেছে।'
            : 'কোনো ভয়েস পাওয়া যায়নি — key ঠিক আছে কি না দেখুন।', voices && voices.length ? 'ok' : 'err');
        }).catch(function (e) {
          btn.disabled = false;
          setStatus('voiceStatus', '❌ ' + e.message, 'err');
        });
      });
    });
    $('btnVoiceTextFromScript').addEventListener('click', function () {
      var lines = voiceTextFromScript();
      setStatus('voiceStatus', lines.length
        ? 'স্ক্রিপ্ট থেকে ' + bnNum(lines.length) + 'টি লাইন আনা হয়েছে।'
        : 'স্ক্রিপ্ট খালি — আগে স্ক্রিপ্ট লিখুন।', lines.length ? 'ok' : 'err');
    });
    $('btnVoicePreviewLine').addEventListener('click', function () {
      var line = ($('voiceText').value.split(/\n/).filter(Boolean)[0] || '').trim();
      if (!line) { setStatus('voiceStatus', 'আগে ভয়েসের লেখা দিন।', 'err'); return; }
      setStatus('voiceStatus', 'প্রিভিউ বানানো হচ্ছে…', 'busy');
      generateVoiceForText(line).then(function (blob) {
        var a = new Audio(URL.createObjectURL(blob));
        a.play();
        setStatus('voiceStatus', '▶ প্রথম লাইন বাজছে।', 'ok');
      }).catch(function (e) { setStatus('voiceStatus', '❌ ' + e.message, 'err'); });
    });
    $('btnAiVoice').addEventListener('click', function () {
      var btn = $('btnAiVoice');
      var mode = $('voiceMode').value;
      var texts;
      if (mode === 'perscene') {
        texts = P.scenes.map(sceneSpokenText).filter(function (t) { return t.trim(); });
        if (!texts.length) { setStatus('voiceStatus', 'দৃশ্যে কোনো সংলাপ/বর্ণনা নেই।', 'err'); return; }
      } else if (mode === 'perline') {
        texts = $('voiceText').value.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      } else {
        var full = $('voiceText').value.trim();
        texts = full ? [full] : [];
      }
      if (!texts.length) { setStatus('voiceStatus', 'আগে ভয়েসের লেখা দিন (স্ক্রিপ্ট থেকে আনুন)।', 'err'); return; }
      btn.disabled = true;
      setStatus('voiceStatus', 'AI ভয়েস বানানো হচ্ছে (' + bnNum(texts.length) + ' অংশ)…', 'busy');
      var blobs = [];
      var chain = Promise.resolve();
      texts.forEach(function (text, i) {
        chain = chain.then(function () {
          setStatus('voiceStatus', 'ভয়েস বানানো হচ্ছে… অংশ ' + bnNum(i + 1) + ' / ' + bnNum(texts.length), 'busy');
          return generateVoiceForText(text).then(function (blob) { blobs.push(blob); });
        });
      });
      chain.then(function () {
        if (blobs.length === 1) return blobs[0];
        return Promise.all(blobs.map(decodeBlobToBuffer))
          .then(function (buffers) { return buffersToWavBlob(buffers, 0.25); });
      }).then(function (blob) {
        btn.disabled = false;
        setVoiceBlob(blob, 'AI ভয়েস (' + $('voiceEngine').value + ')');
        setStatus('voiceStatus', '✅ AI ভয়েস তৈরি — শুনে দেখুন, তারপর এক্সপোর্টে যান।', 'ok');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('voiceStatus', '❌ ' + e.message, 'err');
      });
    });
    $('voiceFile').addEventListener('change', function (e) {
      var file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (P36 && P.p36 && P.p36.normalizeVoice) {
        setStatus('voiceStatus', 'ভয়েসের শব্দ সমান করা হচ্ছে…', 'busy');
        P36.normalizeBlob(file).then(function (blob) {
          setVoiceBlob(blob, 'আপলোড (শব্দ সমান করা): ' + file.name);
          setStatus('voiceStatus', '✅ অডিও ফাইল বসেছে ও শব্দ সমান করা হয়েছে: ' + file.name, 'ok');
          refreshP36UIs();
        }).catch(function () {
          setVoiceBlob(file, 'আপলোড করা ফাইল: ' + file.name);
          setStatus('voiceStatus', 'শব্দ সমান করা যায়নি — আসল ফাইলটাই বসেছে: ' + file.name, 'ok');
          refreshP36UIs();
        });
        return;
      }
      setVoiceBlob(file, 'আপলোড করা ফাইল: ' + file.name);
      setStatus('voiceStatus', '✅ অডিও ফাইল বসেছে: ' + file.name, 'ok');
      refreshP36UIs();
    });
    $('btnClearVoice').addEventListener('click', function () {
      setVoiceBlob(null, '');
      setStatus('voiceStatus', 'ভয়েস মোছা হয়েছে — ভিডিও নীরব হবে (গান থাকতে পারে)।', 'ok');
    });

    /* teleprompter */
    $('btnTelePrev').addEventListener('click', function () {
      tele.idx = Math.max(0, tele.idx - 1); refreshTele();
    });
    $('btnTeleNext').addEventListener('click', function () {
      tele.idx = Math.min(Math.max(0, tele.lines.length - 1), tele.idx + 1); refreshTele();
    });
    $('btnTeleRecord').addEventListener('click', function () {
      var btn = $('btnTeleRecord');
      if (tele.recording) { tele.rec.stop(); return; }
      if (!tele.lines.length) { setStatus('voiceStatus', 'আগে স্ক্রিপ্ট লিখুন।', 'err'); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        setStatus('voiceStatus', 'এই ব্রাউজারে মাইক রেকর্ডিং চলে না।', 'err');
        return;
      }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        tele.stream = stream;
        var rec = new MediaRecorder(stream);
        tele.rec = rec;
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          tele.recording = false;
          btn.textContent = '🎙 এই লাইন রেকর্ড করুন';
          stream.getTracks().forEach(function (tr) { tr.stop(); });
          var blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          if (blob.size) {
            tele.takes[tele.idx] = blob;
            setStatus('voiceStatus', '✅ লাইন ' + bnNum(tele.idx + 1) + ' রেকর্ড হয়েছে।', 'ok');
            if (tele.idx < tele.lines.length - 1) tele.idx++;
            refreshTele();
          }
        };
        rec.start();
        tele.recording = true;
        btn.textContent = '⏹ থামান';
        setStatus('voiceStatus', 'রেকর্ড হচ্ছে… লাইনটি পড়ুন, তারপর থামান।', 'busy');
      }).catch(function (e) {
        setStatus('voiceStatus', '❌ মাইক পাওয়া যায়নি: ' + e.message + ' — ব্রাউজারে মাইকের অনুমতি দিন।', 'err');
      });
    });
    $('btnTeleJoin').addEventListener('click', function () {
      var idxs = Object.keys(tele.takes).map(Number).sort(function (a, b) { return a - b; });
      if (!idxs.length) { setStatus('voiceStatus', 'আগে অন্তত একটি লাইন রেকর্ড করুন।', 'err'); return; }
      setStatus('voiceStatus', 'টেকগুলো জোড়া দেওয়া হচ্ছে…', 'busy');
      Promise.all(idxs.map(function (i) { return decodeBlobToBuffer(tele.takes[i]); }))
        .then(function (buffers) { return buffersToWavBlob(buffers, 0.25); })
        .then(function (blob) {
          setVoiceBlob(blob, 'নিজের রেকর্ডিং (' + idxs.length + 'টি লাইন)');
          setStatus('voiceStatus', '✅ রেকর্ডিং জোড়া দিয়ে ভয়েস তৈরি। শুনে দেখুন।', 'ok');
        }).catch(function (e) {
          setStatus('voiceStatus', '❌ ' + e.message, 'err');
        });
    });

    /* music */
    function readMusicForm() {
      if (P36 && P.p36) {
        var selTrack = $('bgmSelect').value;
        P.p36.musicMood = selTrack.indexOf('mood:') === 0 ? selTrack.slice(5) : '';
      }
      P.music = { track: $('bgmSelect').value,
        voiceVol: parseInt($('voiceVol').value, 10),
        musicVol: parseInt($('musicVol').value, 10),
        duck: $('ducking').checked };
      $('voiceVolVal').textContent = bnNum(P.music.voiceVol);
      $('musicVolVal').textContent = bnNum(P.music.musicVol);
      autosave();
    }
    ['bgmSelect', 'voiceVol', 'musicVol', 'ducking'].forEach(function (id) {
      $(id).addEventListener('input', readMusicForm);
      $(id).addEventListener('change', readMusicForm);
    });
    $('btnBgmPreview').addEventListener('click', function () {
      var track = $('bgmSelect').value;
      if (track === 'none') { setStatus('musicStatus', 'আগে একটি গান বাছুন।', 'err'); return; }
      setStatus('musicStatus', 'গান বাজছে (৮ সেকেন্ডের নমুনা)…', 'busy');
      renderMusicBuffer(track, 8).then(function (buf) {
        playBuffer(buf, ($('musicVol').value / 100) * 2.2);
        setStatus('musicStatus', '▶ নমুনা বাজছে — রেন্ডারে পুরো ভিডিও জুড়ে লুপ হবে।', 'ok');
      }).catch(function (e) { setStatus('musicStatus', '❌ ' + e.message, 'err'); });
    });

    /* AI edit */
    document.querySelectorAll('[data-quick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('editInstruction').value = btn.getAttribute('data-quick');
        setStatus('aiEditStatus', 'নির্দেশনা বসেছে — এখন Gemini বা কপি-পেস্ট পথ বাছুন।', 'ok');
      });
    });
    $('btnHandoffEdit').addEventListener('click', function () {
      var instruction = $('editInstruction').value.trim();
      if (!instruction) { setStatus('aiEditStatus', 'আগে লিখুন কী বদলাতে চান।', 'err'); return; }
      $('editPrompt').value = buildEditPrompt(instruction);
      setStatus('aiEditStatus', 'প্রম্পট তৈরি — কপি করে Claude / ChatGPT / Gemini-তে পেস্ট করুন, বদলানো স্ক্রিপ্ট এনে নিচে পেস্ট করুন।', 'ok');
    });
    $('btnCopyEditPrompt').addEventListener('click', function () {
      if (!$('editPrompt').value) {
        var instruction = $('editInstruction').value.trim();
        if (!instruction) { setStatus('aiEditStatus', 'আগে লিখুন কী বদলাতে চান।', 'err'); return; }
        $('editPrompt').value = buildEditPrompt(instruction);
      }
      copyText($('editPrompt').value, 'aiEditStatus');
    });
    $('btnGeminiEdit').addEventListener('click', function () {
      var instruction = $('editInstruction').value.trim();
      if (!instruction) { setStatus('aiEditStatus', 'আগে লিখুন কী বদলাতে চান।', 'err'); return; }
      var btn = $('btnGeminiEdit');
      btn.disabled = true;
      setStatus('aiEditStatus', 'Gemini স্ক্রিপ্ট বদলাচ্ছে…', 'busy');
      geminiText(buildEditPrompt(instruction)).then(function (text) {
        btn.disabled = false;
        showEditPreview(text);
        setStatus('aiEditStatus', 'বদলের প্রিভিউ দেখুন — পছন্দ হলে “এই বদল বসান” চাপুন।', 'ok');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('aiEditStatus', '❌ ' + e.message, 'err');
      });
    });
    $('btnPreviewEditPaste').addEventListener('click', function () {
      var text = $('editPaste').value.trim();
      if (!text) { setStatus('aiEditStatus', 'আগে বদলানো স্ক্রিপ্ট পেস্ট করুন।', 'err'); return; }
      showEditPreview(text);
      setStatus('aiEditStatus', 'বদলের প্রিভিউ দেখুন — পছন্দ হলে “এই বদল বসান” চাপুন।', 'ok');
    });
    $('btnUndoEdit').addEventListener('click', function () {
      if (!undoStack.length) return;
      var prev = undoStack.pop();
      $('btnUndoEdit').disabled = !undoStack.length;
      applyScript(prev, 'aiEditStatus');
      setStatus('aiEditStatus', '↩ আগের স্ক্রিপ্ট ফিরে এসেছে।', 'ok');
    });

    /* export */
    $('btnRender').addEventListener('click', function () {
      if (P36 && P36.renderGuard(p36Adapter())) return;
      renderMainVideo();
    });
    [['btnDownloadSrt', 'srt'], ['btnDownloadVtt', 'vtt']].forEach(function (pair) {
      var b = $(pair[0]);
      if (!b) return;
      b.addEventListener('click', function () {
        var cues = subtitleCues();
        if (!cues.length) {
          setStatus('subtitleStatus', 'আগে দৃশ্য বানান — সাবটাইটেলের লেখা দৃশ্যের সংলাপ/বর্ণনা থেকে আসে।', 'err');
          return;
        }
        P34.downloadSubtitles(cues, pair[1], safeFileName(P.title || P.name, 'magic-video'));
        setStatus('subtitleStatus', '✅ .' + pair[1] + ' সাবটাইটেল ডাউনলোড হয়েছে (' + bnNum(cues.length) + 'টি লাইন, দৃশ্যের সময় অনুযায়ী)।', 'ok');
      });
    });
    ['renderFormat', 'renderRes', 'renderFps', 'renderSubtitles'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        P.render = { format: $('renderFormat').value, res: $('renderRes').value, fps: $('renderFps').value };
        P.subtitles = $('renderSubtitles').checked;
        autosave();
      });
    });
    /* logo / name (text + image) */
    ['watermarkText', 'logoPosition', 'logoSize'].forEach(function (id) {
      $(id).addEventListener('input', readLogoForm);
      $(id).addEventListener('change', readLogoForm);
    });
    $('logoImageInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      setStatus('logoStatus', 'লোগোর ছবি বসানো হচ্ছে…', 'busy');
      downscaleImageToDataUrl(file, 480).then(function (dataUrl) {
        P.logoImage = dataUrl;
        logoImageCache = { src: '', img: null };
        autosave();
        writeLogoForm();
        drawPreviewFrame(player.t);
        setStatus('logoStatus', '✅ লোগোর ছবি বসেছে — “দৃশ্য ও চরিত্র” ধাপের প্রিভিউ আর রেন্ডারে দেখাবে।', 'ok');
      }).catch(function (err) {
        setStatus('logoStatus', '❌ ' + err.message, 'err');
      });
    });
    $('btnLogoRemove').addEventListener('click', function () {
      P.logoImage = '';
      logoImageCache = { src: '', img: null };
      autosave();
      writeLogoForm();
      drawPreviewFrame(player.t);
      setStatus('logoStatus', 'লোগোর ছবি সরানো হয়েছে।', 'ok');
    });

    /* thumbnail controls (ported from CS2 + drag text) */
    ['thumbSize', 'thumbBgMode', 'thumbSceneIdx', 'thumbText', 'thumbText2',
     'thumbHighlight', 'thumbFontSize', 'thumbTextColor', 'thumbOutlineColor',
     'thumbShadow'].forEach(function (id) {
      $(id).addEventListener('input', drawThumb);
      $(id).addEventListener('change', drawThumb);
    });
    $('thumbTemplate').addEventListener('change', function () {
      P.thumb.textPos = null; /* template takes over text placement again */
      drawThumb();
    });
    $('thumbBgSwatches').addEventListener('click', function (e) {
      var b = e.target.closest('[data-thumbbg]');
      if (!b) return;
      P.thumb.bgColor = b.getAttribute('data-thumbbg');
      P.thumb.bgMode = 'solid';
      $('thumbBgMode').value = 'solid';
      renderThumbBgSwatches();
      drawThumb();
    });
    $('thumbGradSwatches').addEventListener('click', function (e) {
      var b = e.target.closest('[data-thumbgrad]');
      if (!b) return;
      P.thumb.bgGradient = b.getAttribute('data-thumbgrad');
      P.thumb.bgMode = 'gradient';
      $('thumbBgMode').value = 'gradient';
      renderThumbBgSwatches();
      drawThumb();
    });
    $('thumbCharGrid').addEventListener('click', function (e) {
      var cell = e.target.closest('[data-thumbchar]');
      if (!cell) return;
      var pool = $('thumbCharGrid')._pool || [];
      var ch = pool[parseInt(cell.getAttribute('data-thumbchar'), 10)];
      if (!ch) return;
      if (!Array.isArray(P.thumb.chars)) P.thumb.chars = [];
      P.thumb.chars.push({ char: clone(ch), x: 0.28 + (P.thumb.chars.length % 3) * 0.22, y: 0.92, scale: 1 });
      thumbSelChar = P.thumb.chars.length - 1;
      $('thumbCharSize').value = 100;
      $('thumbCharSizeVal').textContent = bnNum(100);
      autosave();
      drawThumb();
      setStatus('thumbStatus', '✅ “' + ch.name + '” থাম্বনেইলে যোগ হয়েছে — টেনে জায়গা বদলান।', 'ok');
    });
    $('thumbCharSize').addEventListener('input', function () {
      $('thumbCharSizeVal').textContent = bnNum($('thumbCharSize').value);
      if (thumbSelChar >= 0 && P.thumb.chars[thumbSelChar]) {
        P.thumb.chars[thumbSelChar].scale = parseInt($('thumbCharSize').value, 10) / 100;
        autosave();
        drawThumb();
      }
    });
    $('btnThumbRemoveChar').addEventListener('click', function () {
      if (thumbSelChar < 0 || !P.thumb.chars[thumbSelChar]) {
        setStatus('thumbStatus', 'আগে থাম্বনেইলের একটি চরিত্রে ক্লিক করে বাছুন।', 'err');
        return;
      }
      P.thumb.chars.splice(thumbSelChar, 1);
      thumbSelChar = -1;
      autosave();
      drawThumb();
      setStatus('thumbStatus', 'চরিত্রটি থাম্বনেইল থেকে সরানো হয়েছে।', 'ok');
    });
    /* drag characters and the main text on the thumbnail */
    var thumbCanvas = $('thumbCanvas');
    function thumbPos(e) {
      var rect = thumbCanvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
        px: (e.clientX - rect.left) / rect.width * thumbCanvas.width,
        py: (e.clientY - rect.top) / rect.height * thumbCanvas.height
      };
    }
    var thumbDrag = null;
    thumbCanvas.addEventListener('pointerdown', function (e) {
      var pos = thumbPos(e);
      var best = -1, bestDist = 0.22;
      (P.thumb.chars || []).forEach(function (item, i) {
        var d = Math.hypot(item.x - pos.x, (item.y - 0.22) - pos.y);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      if (best >= 0) {
        thumbSelChar = best;
        thumbDrag = { kind: 'char', idx: best,
          dx: P.thumb.chars[best].x - pos.x, dy: P.thumb.chars[best].y - pos.y };
        $('thumbCharSize').value = Math.round((P.thumb.chars[best].scale || 1) * 100);
        $('thumbCharSizeVal').textContent = bnNum($('thumbCharSize').value);
        try { thumbCanvas.setPointerCapture(e.pointerId); } catch (err) {}
        drawThumb();
        return;
      }
      if (thumbTextBox && pos.px >= thumbTextBox.x - 20 && pos.px <= thumbTextBox.x + thumbTextBox.w + 20
          && pos.py >= thumbTextBox.y - 20 && pos.py <= thumbTextBox.y + thumbTextBox.h + 20) {
        thumbDrag = { kind: 'text',
          dx: thumbTextBox.cx / thumbCanvas.width - pos.x,
          dy: thumbTextBox.cy / thumbCanvas.height - pos.y };
        try { thumbCanvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    thumbCanvas.addEventListener('pointermove', function (e) {
      if (!thumbDrag) return;
      var pos = thumbPos(e);
      if (thumbDrag.kind === 'char') {
        var item = P.thumb.chars[thumbDrag.idx];
        if (!item) return;
        item.x = Math.max(0.05, Math.min(0.95, pos.x + thumbDrag.dx));
        item.y = Math.max(0.3, Math.min(1.05, pos.y + thumbDrag.dy));
      } else {
        P.thumb.textPos = {
          x: Math.max(0.08, Math.min(0.92, pos.x + thumbDrag.dx)),
          y: Math.max(0.06, Math.min(0.96, pos.y + thumbDrag.dy))
        };
      }
      drawThumb();
    });
    thumbCanvas.addEventListener('pointerup', function () {
      if (thumbDrag) autosave();
      thumbDrag = null;
    });
    $('btnThumbDraw').addEventListener('click', function () {
      drawThumb();
      setStatus('thumbStatus', 'থাম্বনেইল আবার আঁকা হয়েছে।', 'ok');
    });
    $('btnThumbDownload').addEventListener('click', function () {
      thumbSelChar = -1; /* selection box must not end up in the PNG */
      drawThumb();
      $('thumbCanvas').toBlob(function (blob) {
        if (!blob) { setStatus('thumbStatus', 'থাম্বনেইল বানানো যায়নি।', 'err'); return; }
        downloadBlob(blob, safeFileName(P.title || P.name, 'thumbnail') + '-thumbnail.png');
        setStatus('thumbStatus', '✅ থাম্বনেইল PNG ডাউনলোড হয়েছে (' + P.thumb.size + ')।', 'ok');
      }, 'image/png');
    });
    ['kitTitle', 'kitDesc', 'kitTags', 'kitCaption'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        P.kit = { title: $('kitTitle').value, desc: $('kitDesc').value,
          tags: $('kitTags').value, caption: $('kitCaption').value };
        autosave();
      });
    });
    $('btnKitPrompt').addEventListener('click', function () {
      $('kitPrompt').value = buildKitPrompt();
      setStatus('kitStatus', 'প্রম্পট তৈরি — কপি করে AI-তে পেস্ট করুন, উত্তর এনে নিচে পেস্ট করুন।', 'ok');
    });
    $('btnCopyKitPrompt').addEventListener('click', function () {
      if (!$('kitPrompt').value) $('kitPrompt').value = buildKitPrompt();
      copyText($('kitPrompt').value, 'kitStatus');
    });
    $('btnKitGemini').addEventListener('click', function () {
      var btn = $('btnKitGemini');
      btn.disabled = true;
      setStatus('kitStatus', 'Gemini দিয়ে আপলোড কিট বানানো হচ্ছে…', 'busy');
      geminiText(buildKitPrompt()).then(function (text) {
        btn.disabled = false;
        var kit = parseKitText(text);
        if (!kit) throw new Error('Gemini-র উত্তর থেকে ঘরগুলো পড়া যায়নি।');
        applyKit(kit);
        setStatus('kitStatus', '✅ আপলোড কিট তৈরি — দেখে নিয়ে .txt ডাউনলোড করুন।', 'ok');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('kitStatus', '❌ ' + e.message, 'err');
      });
    });
    $('btnKitApply').addEventListener('click', function () {
      var kit = parseKitText($('kitPaste').value);
      if (!kit) { setStatus('kitStatus', 'উত্তর থেকে Title/Description/Tags/Caption পড়া যায়নি — ফরম্যাট মিলিয়ে পেস্ট করুন।', 'err'); return; }
      applyKit(kit);
      setStatus('kitStatus', '✅ ঘরগুলো ভরা হয়েছে।', 'ok');
    });
    $('btnKitTemplate').addEventListener('click', function () {
      applyKit(kitFromTemplate());
      setStatus('kitStatus', '✅ টেমপ্লেট থেকে ভরা হয়েছে — নিজের মতো বদলে নিন।', 'ok');
    });
    $('btnKitDownload').addEventListener('click', function () {
      P.kit = { title: $('kitTitle').value, desc: $('kitDesc').value,
        tags: $('kitTags').value, caption: $('kitCaption').value };
      if (!P.kit.title && !P.kit.desc) {
        setStatus('kitStatus', 'আগে কিট বানান (AI বা টেমপ্লেট) অথবা ঘরগুলো নিজে ভরুন।', 'err');
        return;
      }
      autosave();
      var chapters = P.scenes.map(function (sc, i) {
        return bnNum(i + 1) + '. দৃশ্য ' + bnNum(i + 1) + ' — '
          + ((ENGINE.SETS.filter(function (s) { return s.id === sc.set; })[0] || {}).label || sc.set)
          + ' (' + bnNum((sc.duration || 4).toFixed(1)) + ' সেকেন্ড)';
      }).join('\n');
      var text = [
        'শিরোনাম (Title):', P.kit.title, '',
        'বর্ণনা (Description):', P.kit.desc, '',
        'ট্যাগ (Tags):', P.kit.tags, '',
        'Facebook ক্যাপশন:', P.kit.caption, '',
        'দৃশ্যের তালিকা:', chapters, '',
        'ভিডিও: ' + P.format + ', প্রায় ' + bnNum(scenesTotal().toFixed(1)) + ' সেকেন্ড, '
          + templateById(P.template).label,
        'Munajat Magic Studio দিয়ে তৈরি — সম্পূর্ণ ফ্রি।'
      ].join('\n');
      downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }),
        safeFileName(P.title || P.name, 'upload-kit') + '-upload-kit.txt');
      setStatus('kitStatus', '✅ আপলোড কিট .txt ডাউনলোড হয়েছে।', 'ok');
    });
  }

  function init() {
    initStaticOptions();
    wireEvents();
    var currentId = null;
    try { currentId = localStorage.getItem(LS_CURRENT); } catch (e) {}
    var data = currentId ? loadProjectData(currentId) : null;
    if (data) {
      P = data;
      refreshAll();
      loadVoiceBlob();
    } else {
      var idx = readIndex();
      if (idx.length && loadProjectData(idx[0].id)) {
        P = loadProjectData(idx[0].id);
        refreshAll();
        loadVoiceBlob();
      } else {
        createProject('নতুন ম্যাজিক ভিডিও', 'family-fun');
      }
    }
    gotoStep('home');
    handleDeepLink();
  }

  /* ================= deep links from Home (Phase 31) =================
     ?template=<allowlisted id>  (new project with that template)
     ?project=<id>               (open existing project, land on topic)
     Params are stripped after handling so a refresh never creates a
     duplicate project. Runs after init's normal open-current flow. */
  function handleDeepLink() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    var templateId = params.get('template');
    var projectId = params.get('project');
    /* Munajat Easy Motion handoff (?easy=1): consume the one-time
       localStorage handoff from the combined shell and open a new
       cartoon project with prompt + format + style already filled. */
    if (params.get('easy') === '1') {
      try {
        var rawH = localStorage.getItem('munajat-easy-motion-handoff');
        var h = rawH ? JSON.parse(rawH) : null;
        if (h && h.type === 'cartoon' && h.prompt && (Date.now() - (h.ts || 0)) < 600000) {
          localStorage.removeItem('munajat-easy-motion-handoff');
          var title = String(h.prompt).split('\n')[0].slice(0, 60);
          createProject(title || 'নতুন কার্টুন গল্প', 'family-fun');
          if (P) {
            P.title = title;
            P.topic = String(h.prompt);
            if (['9:16', '16:9', '1:1', '4:5'].indexOf(h.format) >= 0) P.format = h.format;
            P.easyStyle = h.style || null;
            if (h.style && h.style.magicVisual && P40 && P40.validStyle) {
              P.visualStyle = P40.validStyle(h.style.magicVisual);
            }
            saveProject(true);
            refreshAll();
          }
          gotoStep('topic');
          setStatus('globalStatus', '✅ Munajat Easy Motion থেকে গল্প, মাপ ও স্টাইল বসেছে — এবার স্ক্রিপ্ট বানান।', 'ok');
          return;
        }
      } catch (e) {}
    }
    if (!templateId && !projectId) return;
    try {
      var u = new URL(window.location.href);
      u.searchParams.delete('template');
      u.searchParams.delete('project');
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
    if (projectId) {
      if (/^[A-Za-z0-9_-]+$/.test(projectId) && loadProjectData(projectId)) {
        if (!(P && P.id === projectId)) openProject(projectId);
        gotoStep('topic');
        setStatus('globalStatus', '✅ প্রজেক্ট খোলা হয়েছে: ' + (P ? P.name : ''), 'ok');
      } else {
        gotoStep('home');
        setStatus('globalStatus', '⚠️ প্রজেক্টটি পাওয়া যায়নি — হয়তো মুছে ফেলা হয়েছে।', 'err');
      }
      return;
    }
    var known = TEMPLATES.some(function (t) { return t.id === templateId; });
    if (known) {
      applyTemplate(templateId, true);
      setTimeout(function () { var t = $('topicText'); if (t) t.focus(); }, 60);
    } else {
      gotoStep('home');
      setStatus('globalStatus', '⚠️ ওই টেমপ্লেটটি পাওয়া যায়নি — নিচে থেকে বাছুন।', 'err');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  /* small test/debug surface (no secrets) */
  window.MagicStudio = {
    getProject: function () { return P; },
    drawFrame: drawMagicFrame, subtitleCues: subtitleCues,
    totalWithBrand: totalWithBrand, gotoStep: gotoStep,
    outputSize: outputSize, snapshotFrame: snapshotFrame,
    drawPreviewFrame: drawPreviewFrame, renderSceneList: renderSceneList,
    applyAd: applyAd, setSceneCutout: setSceneCutout,
    getBgRemover: function () { return bgRemoverUI; },
    getElementEditor: function () { return elementEditorUI; },
    getSelectedElementId: function () { return selectedElementId; },
    getVoiceBlob: function () { return voiceBlob; },
    getAdapter: p36Adapter, getP37BAdapter: p37bAdapter, scriptToScenes: scriptToScenes,
    checkScript: checkScript, buildScriptPrompt: buildScriptPrompt
  };
})();
