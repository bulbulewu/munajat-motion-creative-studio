/* Munajat MotionZ Pro (Phase 32) — voiceover-first animated video maker.
   100% original code/artwork/copy. Reuses shared app pieces only:
   js/tts.js (MunajatTTS voice engines + BYOK key storage),
   cartoon-studio/cartoon-engine.js (corner character),
   cartoon-studio-2/cs2-data.js (synthesized BGM loop data),
   ai-video-maker/vendor/ffmpeg (ffmpeg.wasm MP4 transcode).
   Everything is free/BYOK; projects + blobs stay on this device
   (localStorage index + own IndexedDB). No account, no plan limits. */
(function () {
  'use strict';
  var TTS = window.MunajatTTS;
  var ENGINE = window.MunajatCartoon;
  var DATA = window.CS2Data || { BGM: [] };
  var P34 = window.MunajatP34;
  var P35 = window.MunajatP35;
  var P37B = window.MunajatP37B; /* Phase 37B features 3-10 */
  var P40 = window.MunajatP40; /* Phase 40 visual styles (corner character) */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    return bnNum(Math.floor(sec / 60)) + ':' + bnNum(String(sec % 60).padStart(2, '0'));
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36); }
  function setStatus(id, msg, kind) {
    var el = $(id); if (!el) return;
    el.textContent = msg || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
  }
  function safeFileName(name, fallback) {
    var s = String(name || '').trim().replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, '-').slice(0, 60);
    return s || fallback;
  }
  function copyText(text, statusId) {
    function done() { setStatus(statusId, '✅ কপি হয়েছে।', 'ok'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(); });
    } else fallbackCopy();
    function fallbackCopy() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { setStatus(statusId, 'কপি হয়নি — লেখাটা নিজে সিলেক্ট করে কপি করুন।', 'err'); }
      document.body.removeChild(ta);
    }
  }

  /* ================= own style library (video styles) ================= */
  var STYLES = [
    { id: 'sunrise', label: 'সূর্যোদয়', desc: 'বেগুনি–টিল, উজ্জ্বল ও বন্ধুসুলভ', bg: ['#3b1470', '#0d5c63'], accent: '#ffb454', accent2: '#2dd4bf', text: '#ffffff', sub: '#e9e4ff', card: 'rgba(255,255,255,.14)', deco: 'circles' },
    { id: 'night-neon', label: 'রাতের নিয়ন', desc: 'গাঢ় নীল, ঝকঝকে নিয়ন আলো', bg: ['#070b24', '#101b4d'], accent: '#38bdf8', accent2: '#f472b6', text: '#f8fafc', sub: '#c7d2fe', card: 'rgba(56,189,248,.14)', deco: 'stars' },
    { id: 'paper', label: 'কাগজের খাতা', desc: 'হালকা ক্রিম, বইয়ের পাতার মতো', bg: ['#fdf6e3', '#f7ead0'], accent: '#b45309', accent2: '#0f766e', text: '#3f2d12', sub: '#6b5636', card: 'rgba(180,83,9,.10)', deco: 'dots' },
    { id: 'mint-fresh', label: 'পুদিনা সতেজ', desc: 'হালকা সবুজ, পরিষ্কার ও শান্ত', bg: ['#e6f7ee', '#c9eed9'], accent: '#047857', accent2: '#0369a1', text: '#06392a', sub: '#2c5f4c', card: 'rgba(4,120,87,.10)', deco: 'waves' },
    { id: 'coral-pop', label: 'কোরাল পপ', desc: 'কমলা–গোলাপি, চনমনে ও মজার', bg: ['#7c1d3f', '#c2410c'], accent: '#fde047', accent2: '#fda4af', text: '#ffffff', sub: '#ffe4e6', card: 'rgba(255,255,255,.16)', deco: 'circles' },
    { id: 'royal', label: 'রাজকীয় সোনালি', desc: 'গাঢ় নীল ও সোনালি ছোঁয়া', bg: ['#0a1230', '#1c2a5e'], accent: '#f5c542', accent2: '#93c5fd', text: '#fdf6e3', sub: '#dbe4ff', card: 'rgba(245,197,66,.13)', deco: 'stars' },
    { id: 'chalk', label: 'চকবোর্ড', desc: 'সবুজ বোর্ড, ক্লাসরুমের ভাব', bg: ['#123524', '#1d4a32'], accent: '#fef08a', accent2: '#a7f3d0', text: '#f8fafc', sub: '#d1fae5', card: 'rgba(255,255,255,.10)', deco: 'dots' },
    { id: 'sunset', label: 'গোধূলি', desc: 'সূর্যাস্তের নরম রঙ', bg: ['#431407', '#9a3412'], accent: '#fdba74', accent2: '#f9a8d4', text: '#fff7ed', sub: '#ffedd5', card: 'rgba(255,255,255,.14)', deco: 'waves' },
    { id: 'ocean', label: 'সমুদ্র', desc: 'গভীর নীল, ঢেউয়ের ছন্দ', bg: ['#082f49', '#0369a1'], accent: '#7dd3fc', accent2: '#5eead4', text: '#f0f9ff', sub: '#bae6fd', card: 'rgba(125,211,252,.15)', deco: 'waves' },
    { id: 'mono', label: 'সাদা–কালো', desc: 'সাদামাটা, লেখাই আসল', bg: ['#111111', '#262626'], accent: '#ffffff', accent2: '#a3a3a3', text: '#fafafa', sub: '#d4d4d4', card: 'rgba(255,255,255,.10)', deco: 'plain' },
    { id: 'bijoy', label: 'বিজয়ের রঙ', desc: 'সবুজে লাল সূর্য — জাতীয় দিবসের ভাব', bg: ['#064e2b', '#0a7a3d'], accent: '#f42a41', accent2: '#ffd166', text: '#ffffff', sub: '#d9f5e3', card: 'rgba(255,255,255,.13)', deco: 'circles' },
    { id: 'tech-launch', label: 'টেক লঞ্চ', desc: 'গাঢ় নীলে সায়ান গ্রিড, পণ্য উন্মোচন', bg: ['#020617', '#0b2a4a'], accent: '#22d3ee', accent2: '#818cf8', text: '#f0f9ff', sub: '#bae6fd', card: 'rgba(34,211,238,.12)', deco: 'stars' },
    { id: 'cinematic', label: 'সিনেমাটিক গাঢ়', desc: 'কালো-সোনালি, সিনেমার পোস্টার ভাব', bg: ['#0c0a09', '#292524'], accent: '#eab308', accent2: '#f97316', text: '#fffbeb', sub: '#e7e5e4', card: 'rgba(234,179,8,.10)', deco: 'plain' },
    { id: 'clean-explain', label: 'পরিষ্কার এক্সপ্লেইনার', desc: 'সাদা পটভূমি, নীল-সবুজ — শিক্ষামূলক', bg: ['#ffffff', '#eef6ff'], accent: '#2563eb', accent2: '#059669', text: '#0f2a4a', sub: '#475569', card: 'rgba(37,99,235,.08)', deco: 'dots' }
  ];
  function styleById(id) { return STYLES.filter(function (s) { return s.id === id; })[0] || STYLES[0]; }

  var COLOR_THEMES = {
    'violet-teal': { bg: ['#2e1065', '#134e4a'], accent: '#c4b5fd', accent2: '#2dd4bf', text: '#ffffff', sub: '#ede9fe', card: 'rgba(255,255,255,.14)' },
    'sunset': { bg: ['#500724', '#9a3412'], accent: '#fda4af', accent2: '#fdba74', text: '#fff1f2', sub: '#ffe4e6', card: 'rgba(255,255,255,.14)' },
    'ocean': { bg: ['#0c1a3a', '#075985'], accent: '#38bdf8', accent2: '#22d3ee', text: '#f0f9ff', sub: '#bae6fd', card: 'rgba(56,189,248,.15)' },
    'forest': { bg: ['#052e16', '#166534'], accent: '#86efac', accent2: '#fde68a', text: '#f0fdf4', sub: '#dcfce7', card: 'rgba(134,239,172,.13)' },
    'royal': { bg: ['#0a1230', '#312e81'], accent: '#f5c542', accent2: '#a5b4fc', text: '#fdf6e3', sub: '#e0e7ff', card: 'rgba(245,197,66,.13)' },
    'mono': { bg: ['#0a0a0a', '#262626'], accent: '#ffffff', accent2: '#a3a3a3', text: '#fafafa', sub: '#d4d4d4', card: 'rgba(255,255,255,.10)' }
  };

  /* per-scene animation styles (prev/next arrows cycle these) */
  var SCENE_STYLES = [
    { id: 'kinetic', label: 'কাইনেটিক — শব্দ ধরে ধরে', sfx: 'pop' },
    { id: 'slide', label: 'স্লাইড — পাশ থেকে আসে', sfx: 'whoosh' },
    { id: 'pop', label: 'পপ — ঝাঁকি দিয়ে ফোটে', sfx: 'pop' },
    { id: 'typewriter', label: 'টাইপরাইটার — অক্ষর ধরে', sfx: 'tick' },
    { id: 'zoom', label: 'জুম — ধীরে বড় হয়', sfx: 'ding' },
    { id: 'flip', label: 'কার্ড ফ্লিপ — উল্টে আসে', sfx: 'whoosh' },
    { id: 'bounce', label: 'বাউন্স — লাফিয়ে ওঠে', sfx: 'boing' },
    { id: 'fade-up', label: 'ফেড-আপ — নরম ভেসে ওঠা', sfx: 'ding' }
  ];
  function sceneStyleById(id) { return SCENE_STYLES.filter(function (s) { return s.id === id; })[0] || SCENE_STYLES[0]; }

  var SCENE_TYPES = ['headline', 'bullets', 'counter', 'quote', 'offer', 'question', 'cta', 'image'];

  /* own icon set: name -> glyph drawn on canvas */
  var ICONS = {
    none: '', star: '⭐', heart: '❤️', check: '✅', bulb: '💡', book: '📖', money: '💰',
    phone: '📱', cart: '🛒', gift: '🎁', clock: '⏰', fire: '🔥', leaf: '🌿', smile: '😊',
    thumbs: '👍', chart: '📈', target: '🎯', shield: '🛡️', music: '🎵', camera: '📸',
    home: '🏠', school: '🎓', health: '🩺', warning: '⚠️', sun: '☀️', moon: '🌙',
    pray: '🤲', tea: '🍵', rocket: '🚀', bell: '🔔', sparkle: '✨', question: '❓'
  };
  var ICON_LABELS = {
    none: 'আইকন নেই', star: '⭐ তারা', heart: '❤️ হৃদয়', check: '✅ টিক', bulb: '💡 বুদ্ধি',
    book: '📖 বই', money: '💰 টাকা', phone: '📱 ফোন', cart: '🛒 কেনাকাটা', gift: '🎁 উপহার',
    clock: '⏰ সময়', fire: '🔥 আগুন/ট্রেন্ড', leaf: '🌿 প্রকৃতি', smile: '😊 হাসি', thumbs: '👍 ভালো',
    chart: '📈 উন্নতি', target: '🎯 লক্ষ্য', shield: '🛡️ সুরক্ষা', music: '🎵 গান', camera: '📸 ছবি',
    home: '🏠 বাড়ি', school: '🎓 পড়াশোনা', health: '🩺 স্বাস্থ্য', warning: '⚠️ সতর্ক', sun: '☀️ সূর্য',
    moon: '🌙 চাঁদ', pray: '🤲 দোয়া', tea: '🍵 চা', rocket: '🚀 গতি', bell: '🔔 ঘণ্টা',
    sparkle: '✨ ঝলক', question: '❓ প্রশ্ন'
  };

  /* music moods mapped onto the shared synthesized BGM loops */
  var MUSIC_MOODS = [
    { id: 'none', label: '🔇 মিউজিক নেই', desc: 'শুধু ভয়েস ও SFX' },
    { id: 'shanto-pad', label: '😌 শান্ত', desc: 'নরম প্যাড — গল্প, দোয়া, শিক্ষা' },
    { id: 'hasir-pluck', label: '😄 চনমন', desc: 'হালকা প্লাক — মজার ভিডিও' },
    { id: 'utsahi', label: '🚀 উৎসাহী', desc: 'বিটসহ — প্রোমো, ঘোষণা' },
    { id: 'bhorer-alo', label: '🌅 ভোরের আলো', desc: 'আশাবাদী, সকালের ভাব' },
    { id: 'gramer-bashi', label: '🎋 গ্রাম্য বাঁশি-ভাব', desc: 'গ্রামের গল্পে মানানসই' },
    { id: 'bachchader', label: '🧒 বাচ্চাদের মজা', desc: 'শিশুদের ভিডিওর জন্য' },
    { id: 'rohosso', label: '🌙 রহস্য', desc: 'গভীর, রহস্যময় আবহ' },
    { id: 'corporate', label: '💼 কর্পোরেট', desc: 'ব্যবসা, প্রেজেন্টেশন' },
    { id: 'piano-soft', label: '🎹 নরম পিয়ানো-ভাব', desc: 'আবেগী গল্প, কবিতা' },
    { id: 'lofi', label: '☕ লোফাই আরাম', desc: 'ধীর, আরামদায়ক আবহ' },
    { id: 'epic', label: '🏔️ মহাকাব্যিক', desc: 'বড় ঘোষণা, ইতিহাস' },
    { id: 'happy-pop', label: '🎉 খুশির পপ', desc: 'অফার, উদ্‌যাপন' },
    { id: 'sad-soft', label: '🌧️ দুঃখের সুর', desc: 'বিদায়, স্মৃতিচারণ' },
    { id: 'nasheed-pad', label: '🕌 শান্ত নাশিদ-ভাব', desc: 'কণ্ঠহীন নরম প্যাড — ইসলামিক ভিডিও' },
    { id: 'news-bed', label: '📰 সংবাদ আবহ', desc: 'খবর, তথ্যচিত্র' },
    { id: 'wedding', label: '💐 বিয়ে/অনুষ্ঠান', desc: 'আনন্দঘন অনুষ্ঠান' },
    { id: 'travel', label: '✈️ ভ্রমণ', desc: 'ট্রাভেল ভ্লগ, প্রকৃতি' },
    { id: 'custom', label: '⬆ নিজের মিউজিক', desc: 'আপলোড করা ফাইল লুপ হবে' }
  ];
  /* extra own synthesized BGM loops (merged with shared DATA.BGM at render) */
  var EXTRA_BGM = [
    { id: 'corporate', notes: [261.6, 392, 329.6, 440], tempo: 0.42, wave: 'triangle', mood: 'pluck' },
    { id: 'piano-soft', notes: [523.3, 493.9, 440, 392, 440], tempo: 0.65, wave: 'sine', mood: 'pad' },
    { id: 'lofi', notes: [220, 261.6, 329.6, 261.6], tempo: 0.6, wave: 'sine', mood: 'pad' },
    { id: 'epic', notes: [130.8, 196, 261.6, 392], tempo: 0.55, wave: 'sawtooth', mood: 'beat' },
    { id: 'happy-pop', notes: [523.3, 659.3, 784, 659.3], tempo: 0.26, wave: 'square', mood: 'beat' },
    { id: 'sad-soft', notes: [440, 415.3, 349.2, 329.6], tempo: 0.8, wave: 'sine', mood: 'dark' },
    { id: 'nasheed-pad', notes: [293.7, 349.2, 440, 523.3, 440], tempo: 0.85, wave: 'sine', mood: 'pad' },
    { id: 'news-bed', notes: [196, 196, 246.9, 293.7], tempo: 0.34, wave: 'triangle', mood: 'beat' },
    { id: 'wedding', notes: [392, 523.3, 659.3, 523.3, 587.3], tempo: 0.4, wave: 'triangle', mood: 'pluck' },
    { id: 'travel', notes: [329.6, 440, 523.3, 440, 587.3], tempo: 0.38, wave: 'triangle', mood: 'pluck' }
  ];

  /* own synthesized SFX library (per-scene selectable) */
  var SFX_KINDS = [
    { id: 'auto', label: '🤖 অটো (অ্যানিমেশন অনুযায়ী)' },
    { id: 'none', label: '🔇 শব্দ নেই' },
    { id: 'pop', label: '🫧 পপ' }, { id: 'ding', label: '🔔 ডিং' },
    { id: 'whoosh', label: '💨 হুশ' }, { id: 'boing', label: '🌀 বয়িং' },
    { id: 'tick', label: '⌨️ টিক' }, { id: 'bell', label: '🛎️ ঘণ্টা' },
    { id: 'success', label: '✅ সফল সুর' }, { id: 'error', label: '❌ ভুল বাজনা' },
    { id: 'click', label: '🖱️ ক্লিক' }, { id: 'sparkle', label: '✨ ঝলক' },
    { id: 'drum', label: '🥁 ঢোল' }, { id: 'riser', label: '📈 ওঠা সুর' },
    { id: 'drop', label: '📉 নামা সুর' }, { id: 'heartbeat', label: '💓 হৃদস্পন্দন' },
    { id: 'camera', label: '📸 ক্যামেরা ক্লিক' }, { id: 'coin', label: '🪙 কয়েন' },
    { id: 'thunder', label: '⛈️ বজ্র' }, { id: 'applause', label: '👏 হাততালি-ভাব' },
    { id: 'whistle', label: '🎵 শিস' }, { id: 'alarm', label: '⏰ অ্যালার্ম' }
  ];
  function sfxForScene(sc) {
    if (!sc) return 'pop';
    if (sc.sfx === 'none') return '';
    if (sc.sfx && sc.sfx !== 'auto') return sc.sfx;
    return sceneStyleById(sc.style).sfx;
  }

  /* ================= state + storage ================= */
  var LS_KEY = 'munajat-motionz-projects-v1';
  var P = null;               /* current project */
  var voiceBlob = null;       /* current voice audio blob */
  var musicBlob = null;       /* custom music blob */
  var imageCache = {};        /* sceneId -> HTMLImageElement */
  var parsedScenes = null;    /* step-3 validated scenes awaiting storyboard */
  var styleUndoStack = [];

  function newProject() {
    return {
      id: uid('mz'), name: '', createdAt: Date.now(), updatedAt: Date.now(),
      step: 'voice', script: '', format: '9:16', animType: 'normal',
      styleId: 'sunrise', character: 'off', visualStyle: '',
      audioName: '', audioDur: 0, scenes: [],
      theme: { font: 'Hind Siliguri', colorTheme: 'style', bg: 'gradient' },
      music: { track: 'shanto-pad', vol: 22, customName: '' },
      sfx: { on: true, vol: 50 }, quality: '720', fps: '30',
      wordCaption: { on: true, preset: 'box' }, brandKitId: '',
      /* Phase 35: cinema overlays (preview+render) + safe-zone (preview only) */
      cinema: { letterbox: false, grain: false, vignette: false, leak: false, intensity: 60 },
      safeZone: { on: false, platform: 'reels' },
      p37b: P37B ? P37B.defaults() : {}
    };
  }
  function readProjects() {
    try {
      var v = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function writeProjects(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  var saveTimer = null;
  function autosave(note) {
    if (!P) return;
    P.updatedAt = Date.now();
    var list = readProjects();
    var i = list.findIndex(function (x) { return x.id === P.id; });
    var copy = JSON.parse(JSON.stringify(P));
    if (i >= 0) list[i] = copy; else list.unshift(copy);
    if (!writeProjects(list)) {
      setStatus('globalStatus', '⚠️ ব্রাউজার স্টোরেজ ভরে গেছে — পুরোনো প্রজেক্ট মুছে জায়গা করুন।', 'err');
      return;
    }
    if (note !== false) {
      var el = $('autosaveNote');
      if (el) el.textContent = '💾 অটো-সেভ হয়েছে ' + new Date().toLocaleTimeString('bn-BD');
    }
  }
  function autosaveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { autosave(); }, 500);
  }

  /* IndexedDB for blobs (voice / custom music / scene images) */
  var idbPromise = null;
  function idb() {
    if (!idbPromise) {
      idbPromise = new Promise(function (resolve, reject) {
        var req = indexedDB.open('munajat-motionz', 1);
        req.onupgradeneeded = function () {
          if (!req.result.objectStoreNames.contains('blobs')) req.result.createObjectStore('blobs');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(new Error('IndexedDB খোলা যায়নি')); };
      });
    }
    return idbPromise;
  }
  function blobPut(key, blob) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').put(blob, key);
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(new Error('সংরক্ষণ ব্যর্থ')); };
      });
    });
  }
  function blobGet(key) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var req = db.transaction('blobs', 'readonly').objectStore('blobs').get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }
  function blobDel(key) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').delete(key);
        tx.oncomplete = resolve; tx.onerror = resolve;
      });
    }).catch(function () {});
  }
  function blobDelPrefix(prefix) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('blobs', 'readwrite');
        var req = tx.objectStore('blobs').openCursor();
        req.onsuccess = function () {
          var c = req.result;
          if (c) { if (String(c.key).indexOf(prefix) === 0) c.delete(); c.continue(); }
          else resolve();
        };
        req.onerror = function () { resolve(); };
      });
    }).catch(function () {});
  }

  /* ================= library ================= */
  function renderLibrary() {
    var list = readProjects();
    var box = $('projectList');
    if (!list.length) {
      box.innerHTML = '<p class="muted">এখনো কোনো প্রজেক্ট নেই। উপরে “নতুন ভিডিও বানাও” চেপে শুরু করুন।</p>';
      return;
    }
    box.innerHTML = list.map(function (pr) {
      var scenes = (pr.scenes || []).length;
      var dur = (pr.scenes || []).reduce(function (s, sc) { return s + (sc.duration || 0); }, 0);
      return '<div class="proj-card"><div class="proj-head"><b>' + esc(pr.name || 'নামহীন ভিডিও') + '</b>'
        + '<span class="pill">' + esc(pr.format || '9:16') + '</span>'
        + (scenes ? '<span class="pill ok">' + bnNum(scenes) + 'টি দৃশ্য · ' + fmtTime(dur) + '</span>' : '<span class="pill">খসড়া</span>')
        + '<span class="muted">' + new Date(pr.updatedAt || pr.createdAt).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }) + '</span>'
        + '<span style="flex:1"></span>'
        + '<button type="button" class="btn sm" data-open="' + pr.id + '">খুলুন</button>'
        + '<button type="button" class="btn ghost sm" data-del="' + pr.id + '">🗑 মুছুন</button>'
        + '</div></div>';
    }).join('');
    box.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function () { openProject(b.getAttribute('data-open')); });
    });
    box.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del');
        var pr = readProjects().filter(function (x) { return x.id === id; })[0];
        if (!window.confirm('“' + ((pr && pr.name) || 'নামহীন ভিডিও') + '” প্রজেক্টটি মুছে ফেলবেন? ভয়েস ও ছবিসহ সব মুছে যাবে, ফেরত আনা যাবে না।')) return;
        writeProjects(readProjects().filter(function (x) { return x.id !== id; }));
        blobDelPrefix(id + ':');
        if (P && P.id === id) { P = null; voiceBlob = null; musicBlob = null; }
        renderLibrary();
        setStatus('projectStatus', '🗑 প্রজেক্ট মোছা হয়েছে।', 'ok');
      });
    });
  }
  function openProject(id) {
    var pr = readProjects().filter(function (x) { return x.id === id; })[0];
    if (!pr) { setStatus('projectStatus', 'প্রজেক্টটি পাওয়া যায়নি।', 'err'); return; }
    P = Object.assign(newProject(), pr);
    P.theme = Object.assign(newProject().theme, pr.theme || {});
    P.music = Object.assign(newProject().music, pr.music || {});
    P.sfx = Object.assign(newProject().sfx, pr.sfx || {});
    P.wordCaption = Object.assign(newProject().wordCaption, pr.wordCaption || {});
    P.cinema = Object.assign(newProject().cinema, pr.cinema || {});
    P.safeZone = Object.assign(newProject().safeZone, pr.safeZone || {});
    if (P37B) P37B.normalizeProject(P);
    P.fps = (String(pr.fps) === '60') ? '60' : '30'; /* Phase 35 worker 2 */
    P.brandKitId = pr.brandKitId || '';
    parsedScenes = null; styleUndoStack = []; imageCache = {};
    stopPreview();
    Promise.all([blobGet(P.id + ':audio'), blobGet(P.id + ':music')]).then(function (blobs) {
      voiceBlob = blobs[0]; musicBlob = blobs[1];
      return loadSceneImages();
    }).then(function () {
      mountP37B();
    syncStep1UI(); syncWholeUI(); syncMusicUI(); renderSceneStrip(); selectScene(0, false);
      drawPreviewAt(0);
      var step = P.scenes.length ? (P.step === 'download' ? 'download' : 'edit') : 'voice';
      showStep(step);
      setStatus('globalStatus', '📂 “' + (P.name || 'নামহীন ভিডিও') + '” খোলা হয়েছে।', 'ok');
    });
  }
  function loadSceneImages() {
    var jobs = (P.scenes || []).filter(function (sc) { return sc.hasImage; }).map(function (sc) {
      return blobGet(P.id + ':img:' + sc.id).then(function (blob) {
        if (!blob) { sc.hasImage = false; return; }
        return blobToImage(blob).then(function (img) { imageCache[sc.id] = img; });
      });
    });
    return Promise.all(jobs);
  }
  function blobToImage(blob) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = URL.createObjectURL(blob);
    });
  }
  function startNewProject(sample) {
    P = newProject();
    voiceBlob = null; musicBlob = null; parsedScenes = null; styleUndoStack = []; imageCache = {};
    stopPreview();
    if (sample) {
      P.name = 'নমুনা: সকালের ভালো অভ্যাস';
      P.script = 'আসসালামু আলাইকুম! আজ আমরা জানব সকালের তিনটি ভালো অভ্যাস। প্রথমত, ফজরের পর হালকা হাঁটাহাঁটি শরীরকে চনমনে রাখে। দ্বিতীয়ত, সকালে এক গ্লাস পানি খাওয়া খুব উপকারী। তৃতীয়ত, দিনের কাজের তালিকা বানালে মন শান্ত থাকে। মাত্র দশ মিনিটেই এই অভ্যাসগুলো শুরু করা যায়। আজ থেকেই শুরু করুন, ইনশাআল্লাহ উপকার পাবেন!';
      P.scenes = autoScenesFromScript(P.script, 36);
      P.audioDur = 36;
    }
    autosave(false);
    syncStep1UI(); syncWholeUI(); syncMusicUI(); renderSceneStrip(); selectScene(0, false);
    drawPreviewAt(0);
    showStep(sample ? 'edit' : 'voice');
    if (sample) setStatus('editStatus', '🌟 নমুনা প্রজেক্ট — ভয়েস নেই, তাই প্রিভিউ নিজস্ব ঘড়িতে চলবে। নিজের ভয়েস বসাতে ১ নম্বর ধাপে যান।', 'ok');
  }

  /* ================= canvas scene renderer (own engine) ================= */
  function palette() {
    var st = styleById(P ? P.styleId : 'sunrise');
    var th = P && P.theme && COLOR_THEMES[P.theme.colorTheme];
    var pal = th ? Object.assign({}, st, th) : Object.assign({}, st);
    var kit = brandKit();
    if (kit) {
      /* brand colours drive accents + background gradient (non-destructive:
         removing the kit restores the style palette exactly) */
      pal.accent = kit.accent; pal.accent2 = kit.primary;
      pal.bg = [kit.primary, kit.accent];
      pal.text = kit.textColor;
    }
    return pal;
  }
  function totalDuration() {
    if (!P || !P.scenes.length) return P && P.audioDur ? P.audioDur : 0;
    return P.scenes.reduce(function (s, sc) { return s + (sc.duration || 0); }, 0);
  }
  /* ===== Phase 34 Part 2: word captions + brand kit ===== */
  function brandKit() { return (P34 && P && P.brandKitId) ? P34.getKit(P.brandKitId) : null; }
  function introDur() { return P34 ? P34.introDur(brandKit()) : 0; }
  function outroDur() { return P34 ? P34.outroDur(brandKit()) : 0; }
  function totalWithBrand() { return totalDuration() + introDur() + outroDur(); }
  function subtitleCues() {
    if (!P34 || !P) return [];
    return P34.cuesFromScenes(P.scenes,
      function (sc) { return [sc.caption || sc.headline || '']; },
      function (sc) { return sc.duration || 0; }, introDur());
  }
  function sceneAtTime(t) {
    if (!P || !P.scenes.length) return { index: -1, scene: null, local: 0, start: 0 };
    var acc = 0;
    for (var i = 0; i < P.scenes.length; i++) {
      var d = P.scenes[i].duration || 0;
      if (t < acc + d || i === P.scenes.length - 1) {
        return { index: i, scene: P.scenes[i], local: clamp(t - acc, 0, d), start: acc };
      }
      acc += d;
    }
    return { index: 0, scene: P.scenes[0], local: 0, start: 0 };
  }
  function easeOut(x) { return 1 - Math.pow(1 - clamp(x, 0, 1), 3); }
  function easeBack(x) {
    x = clamp(x, 0, 1);
    var c = 1.70158;
    return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
  }
  function wrapLines(ctx, text, maxW) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fontStack() {
    var kit = brandKit();
    if (P37B && P) return P37B.fontStack(P, kit && P34 ? P34.fontStack(kit) : undefined);
    if (kit && P34) return P34.fontStack(kit);
    var f = (P && P.theme && P.theme.font) || 'Hind Siliguri';
    return '"' + f + '", "Hind Siliguri", system-ui, sans-serif';
  }
  function drawBackground(ctx, W, H, t, pal) {
    var g = ctx.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, pal.bg[0]); g.addColorStop(1, pal.bg[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var deco = (P && P.theme && P.theme.bg && P.theme.bg !== 'gradient') ? P.theme.bg
      : (styleById(P ? P.styleId : 'sunrise').deco || 'circles');
    var u = Math.min(W, H) / 720;
    ctx.save();
    if (deco === 'circles') {
      for (var i = 0; i < 7; i++) {
        var cx = W * (0.12 + 0.15 * i) + Math.sin(t * 0.5 + i * 1.7) * 18 * u;
        var cy = H * (i % 2 ? 0.12 : 0.86) + Math.cos(t * 0.4 + i) * 14 * u;
        ctx.globalAlpha = 0.10;
        ctx.fillStyle = i % 2 ? pal.accent : pal.accent2;
        ctx.beginPath(); ctx.arc(cx, cy, (46 + (i % 3) * 30) * u, 0, Math.PI * 2); ctx.fill();
      }
    } else if (deco === 'dots') {
      ctx.globalAlpha = 0.16; ctx.fillStyle = pal.accent;
      var step = 64 * u, off = (t * 12 * u) % step;
      for (var x = -step; x < W + step; x += step)
        for (var y = -step; y < H + step; y += step) {
          ctx.beginPath(); ctx.arc(x + off, y + off * 0.5, 4.5 * u, 0, Math.PI * 2); ctx.fill();
        }
    } else if (deco === 'waves') {
      for (var wv = 0; wv < 3; wv++) {
        ctx.globalAlpha = 0.13 - wv * 0.03;
        ctx.fillStyle = wv % 2 ? pal.accent2 : pal.accent;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (var wx = 0; wx <= W; wx += 16) {
          ctx.lineTo(wx, H * (0.82 + wv * 0.055) + Math.sin(wx / (90 * u) + t * (0.9 + wv * 0.3)) * 20 * u);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      }
    } else if (deco === 'stars') {
      for (var si = 0; si < 70; si++) {
        var sx = ((si * 173.3) % 100) / 100 * W;
        var sy = ((si * 271.7) % 100) / 100 * H;
        ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + si));
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sx, sy, (1.6 + (si % 3)) * u, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  /* entrance transform per scene animation style; p = 0..1 entrance progress */
  function entrance(ctx, W, H, styleId, p, lively) {
    var amp = lively ? 1.5 : 1;
    if (styleId === 'slide') {
      var e = easeOut(p);
      ctx.translate((1 - e) * W * 0.55 * amp, 0);
      ctx.globalAlpha *= clamp(p * 2.2, 0, 1);
    } else if (styleId === 'pop') {
      var s = 0.55 + 0.45 * easeBack(p);
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.globalAlpha *= clamp(p * 2.5, 0, 1);
    } else if (styleId === 'zoom') {
      var zs = 0.92 + 0.08 * easeOut(p);
      ctx.translate(W / 2, H / 2); ctx.scale(zs, zs); ctx.translate(-W / 2, -H / 2);
      ctx.globalAlpha *= clamp(p * 1.8, 0, 1);
    } else if (styleId === 'flip') {
      var fx = Math.max(0.02, Math.abs(Math.cos((1 - easeOut(p)) * Math.PI / 2)));
      ctx.translate(W / 2, 0); ctx.scale(fx, 1); ctx.translate(-W / 2, 0);
      ctx.globalAlpha *= clamp(p * 2.5, 0, 1);
    } else if (styleId === 'bounce') {
      var by = (1 - easeBack(p)) * H * 0.16 * amp;
      ctx.translate(0, by);
      ctx.globalAlpha *= clamp(p * 2.5, 0, 1);
    } else if (styleId === 'fade-up' || styleId === 'typewriter' || styleId === 'kinetic') {
      ctx.translate(0, (1 - easeOut(p)) * 34 * (Math.min(W, H) / 720) * amp);
      ctx.globalAlpha *= clamp(p * 2, 0, 1);
    }
  }
  function drawCaption(ctx, W, H, scene, local, pal) {
    var text = String(scene.caption || '').trim();
    if (!text) return;
    var wc = (P && P.wordCaption) || {};
    if (P34 && wc.on !== false) {
      var kit = brandKit();
      var capOpts = {
        preset: wc.preset || 'box',
        progress: scene.duration ? clamp(local / scene.duration, 0, 1) : 0,
        font: fontStack(),
        color: '#ffffff',
        accent: kit ? kit.accent : pal.accent,
        size: (P && P.animType === 'bigcaption') ? 1.35 : 1,
        position: 'bottom', bgStyle: 'dark',
        localT: local, dur: scene.duration
      };
      if (P37B) P37B.drawSubtitle(ctx, W, H, text, capOpts, P, scene);
      else P34.drawWordCaption(ctx, W, H, text, capOpts);
      return;
    }
    var big = P && P.animType === 'bigcaption';
    var u = Math.min(W, H) / 720;
    var fs = (big ? 46 : 33) * u * (W > H ? 0.9 : 1);
    ctx.font = '700 ' + fs + 'px ' + fontStack();
    var words = text.split(/\s+/).filter(Boolean);
    var lines = wrapLines(ctx, text, W * 0.88).slice(0, big ? 3 : 2);
    var lineH = fs * 1.32;
    var boxH = lines.length * lineH + 26 * u;
    var boxY = H - boxH - H * 0.045;
    var boxW = W * 0.92, boxX = (W - boxW) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,20,.62)';
    roundRect(ctx, boxX, boxY, boxW, boxH, 18 * u); ctx.fill();
    /* word highlight approximated by scene timing */
    var prog = scene.duration ? clamp(local / scene.duration, 0, 1) : 0;
    var activeWord = Math.floor(prog * words.length);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var wordIdx = 0;
    lines.forEach(function (line, li) {
      var lineWords = line.split(/\s+/).filter(Boolean);
      var widths = lineWords.map(function (w) { return ctx.measureText(w + ' ').width; });
      var total = widths.reduce(function (a, b) { return a + b; }, 0);
      var x = W / 2 - total / 2;
      var y = boxY + 13 * u + lineH * (li + 0.5);
      lineWords.forEach(function (w, wi) {
        ctx.textAlign = 'left';
        ctx.fillStyle = (wordIdx === activeWord) ? pal.accent : '#ffffff';
        if (wordIdx === activeWord) {
          ctx.save();
          ctx.fillStyle = pal.accent;
          roundRect(ctx, x - 5 * u, y - fs * 0.62, widths[wi] - ctx.measureText(' ').width + 10 * u, fs * 1.24, 8 * u);
          ctx.globalAlpha = 0.28; ctx.fill(); ctx.restore();
          ctx.fillStyle = '#ffffff';
        }
        ctx.fillText(w, x, y);
        x += widths[wi];
        wordIdx++;
      });
    });
    ctx.restore();
  }
  function drawSceneContent(ctx, W, H, scene, local, pal) {
    var u = Math.min(W, H) / 720;
    var lively = P && P.animType === 'lively';
    var dur = Math.max(0.4, scene.duration || 3);
    var p = clamp(local / (lively ? 0.55 : 0.8), 0, 1);
    var cx = W / 2;
    var hasCaption = !!(scene.caption || '').trim();
    var cy = H * (hasCaption ? 0.42 : 0.48);
    ctx.save();
    entrance(ctx, W, H, scene.style || 'kinetic', p, lively);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    /* own image (image scene or inserted picture) */
    var img = scene.hasImage ? imageCache[scene.id] : null;
    if (img && img.width) {
      var iw = W * 0.86, ih = H * (scene.type === 'image' ? 0.52 : 0.34);
      var ix = (W - iw) / 2, iy = cy - ih / 2 - H * 0.10;
      ctx.save();
      roundRect(ctx, ix, iy, iw, ih, 22 * u); ctx.clip();
      var scale = Math.max(iw / img.width, ih / img.height) * (1 + 0.05 * clamp(local / dur, 0, 1));
      var dw = img.width * scale, dh = img.height * scale;
      ctx.drawImage(img, cx - dw / 2, iy + ih / 2 - dh / 2, dw, dh);
      ctx.restore();
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 3 * u;
      roundRect(ctx, ix, iy, iw, ih, 22 * u); ctx.stroke();
      cy = iy + ih + H * 0.085;
    } else if (scene.icon && ICONS[scene.icon]) {
      var bob = lively ? Math.sin(local * 3.2) * 10 * u : Math.sin(local * 1.8) * 5 * u;
      ctx.font = (92 * u) + 'px "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.fillText(ICONS[scene.icon], cx, cy - H * 0.185 + bob);
    }

    var headFs = (W > H ? 58 : 64) * u;
    if (scene.type === 'counter') headFs = 110 * u;
    if (scene.type === 'question') headFs = 56 * u;
    var headline = String(scene.headline || '').trim();
    var body = String(scene.body || '').trim();

    function drawHeadline(y) {
      if (!headline) return y;
      ctx.font = '800 ' + headFs + 'px ' + fontStack();
      var text = headline;
      if (scene.style === 'typewriter') {
        var chars = Math.floor(clamp(local / Math.min(1.6, dur * 0.6), 0, 1) * headline.length);
        text = headline.slice(0, Math.max(1, chars));
      }
      if (scene.type === 'counter') {
        var m = headline.match(/([0-9০-৯][0-9০-৯,\.]*)/);
        if (m) {
          var raw = m[1].replace(/[০-৯]/g, function (d) { return BN.indexOf(d); }).replace(/,/g, '');
          var target = parseFloat(raw) || 0;
          var shown = Math.round(target * easeOut(clamp(local / Math.min(1.8, dur * 0.7), 0, 1)));
          text = headline.replace(m[1], bnNum(shown.toLocaleString('en-IN')));
        }
      }
      var lines = wrapLines(ctx, text, W * 0.86).slice(0, 4);
      /* shrink until the widest line fits (webfont may differ from fallback metrics) */
      var guard = 0;
      while (guard++ < 8 && lines.some(function (ln) { return ctx.measureText(ln).width > W * 0.9; })) {
        headFs *= 0.92;
        ctx.font = '800 ' + headFs + 'px ' + fontStack();
        lines = wrapLines(ctx, text, W * 0.86).slice(0, 4);
      }
      var lh = headFs * 1.22;
      var startY = y - (lines.length - 1) * lh / 2;
      if (scene.style === 'kinetic' && scene.type !== 'counter') {
        /* word-by-word pop-in across the wrapped lines */
        var allWords = headline.split(/\s+/).filter(Boolean);
        var shownWords = Math.max(1, Math.ceil(clamp(local / Math.min(1.4, dur * 0.55), 0, 1) * allWords.length));
        var idx = 0;
        lines.forEach(function (line, li) {
          var lw = line.split(/\s+/).filter(Boolean);
          var widths = lw.map(function (w) { return ctx.measureText(w + ' ').width; });
          var total = widths.reduce(function (a, b) { return a + b; }, 0);
          var x = cx - total / 2;
          lw.forEach(function (w, wi) {
            if (idx < shownWords) {
              ctx.textAlign = 'left';
              ctx.fillStyle = (idx === shownWords - 1) ? pal.accent : pal.text;
              ctx.fillText(w, x, startY + li * lh);
            }
            x += widths[wi]; idx++;
          });
        });
        ctx.textAlign = 'center';
      } else {
        ctx.fillStyle = pal.text;
        lines.forEach(function (line, li) { ctx.fillText(line, cx, startY + li * lh); });
      }
      /* accent underline grows in */
      var uw = W * 0.34 * easeOut(p);
      ctx.fillStyle = pal.accent;
      roundRect(ctx, cx - uw / 2, startY + (lines.length - 0.5) * lh + 16 * u, uw, 7 * u, 4 * u);
      ctx.fill();
      return startY + (lines.length - 0.5) * lh + 44 * u;
    }

    if (scene.type === 'quote') {
      ctx.font = '800 ' + (120 * u) + 'px Georgia, serif';
      ctx.fillStyle = pal.accent;
      ctx.fillText('“', cx, cy - H * 0.16);
      var qy = drawHeadline(cy);
      if (body) {
        ctx.font = '600 ' + (34 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.sub;
        ctx.fillText('— ' + body, cx, qy + 26 * u);
      }
    } else if (scene.type === 'bullets') {
      var by = drawHeadline(cy - H * 0.10);
      var items = body.split(/\n|•|;/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 6);
      ctx.font = '600 ' + (38 * u) + 'px ' + fontStack();
      items.forEach(function (item, i) {
        var ip = clamp((local - 0.35 - i * (lively ? 0.28 : 0.45)) / 0.4, 0, 1);
        if (ip <= 0) return;
        ctx.save();
        ctx.globalAlpha *= ip;
        ctx.translate((1 - easeOut(ip)) * -40 * u, 0);
        var lines = wrapLines(ctx, item, W * 0.72).slice(0, 2);
        var iy = by + 30 * u + i * 74 * u;
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.arc(W * 0.14, iy, 13 * u, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 ' + (20 * u) + 'px ' + fontStack();
        ctx.fillText('✓', W * 0.14, iy + 1);
        ctx.font = '600 ' + (38 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.text;
        ctx.textAlign = 'left';
        lines.forEach(function (ln, li) { ctx.fillText(ln, W * 0.20, iy + (li - (lines.length - 1) / 2) * 46 * u); });
        ctx.textAlign = 'center';
        ctx.restore();
      });
    } else if (scene.type === 'offer') {
      var oy = drawHeadline(cy - H * 0.06);
      if (body) {
        ctx.font = '600 ' + (38 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.sub;
        wrapLines(ctx, body, W * 0.84).slice(0, 3).forEach(function (ln, li) {
          ctx.fillText(ln, cx, oy + 24 * u + li * 50 * u);
        });
      }
      var price = String(scene.price || '').trim();
      if (price) {
        var pulse = 1 + Math.sin(local * 4) * (lively ? 0.07 : 0.04);
        ctx.save();
        ctx.translate(cx, oy + H * 0.16); ctx.scale(pulse, pulse); ctx.rotate(-0.05);
        ctx.font = '800 ' + (46 * u) + 'px ' + fontStack();
        var pw = ctx.measureText(price).width + 64 * u;
        ctx.fillStyle = pal.accent;
        roundRect(ctx, -pw / 2, -42 * u, pw, 84 * u, 42 * u); ctx.fill();
        ctx.fillStyle = '#1a1207';
        ctx.fillText(price, 0, 2 * u);
        ctx.restore();
      }
    } else if (scene.type === 'cta') {
      var cyy = drawHeadline(cy - H * 0.05);
      if (body) {
        ctx.font = '600 ' + (38 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.sub;
        wrapLines(ctx, body, W * 0.84).slice(0, 2).forEach(function (ln, li) {
          ctx.fillText(ln, cx, cyy + 22 * u + li * 50 * u);
        });
      }
      var label = String(scene.cta || 'এখনই শুরু করুন').trim();
      var cpulse = 1 + Math.sin(local * 4.5) * 0.05;
      ctx.save();
      ctx.translate(cx, cyy + H * 0.17); ctx.scale(cpulse, cpulse);
      ctx.font = '800 ' + (42 * u) + 'px ' + fontStack();
      var cw = ctx.measureText(label).width + 84 * u;
      var cg = ctx.createLinearGradient(-cw / 2, 0, cw / 2, 0);
      cg.addColorStop(0, pal.accent); cg.addColorStop(1, pal.accent2);
      ctx.fillStyle = cg;
      roundRect(ctx, -cw / 2, -44 * u, cw, 88 * u, 44 * u); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, 0, 2 * u);
      ctx.restore();
    } else if (scene.type === 'question') {
      ctx.font = '800 ' + (130 * u) + 'px ' + fontStack();
      ctx.fillStyle = pal.accent;
      var qb = lively ? Math.abs(Math.sin(local * 3)) * 16 * u : Math.sin(local * 2) * 6 * u;
      ctx.fillText('?', cx, cy - H * 0.17 - qb);
      var qy2 = drawHeadline(cy + H * 0.02);
      if (body) {
        ctx.font = '600 ' + (36 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.sub;
        wrapLines(ctx, body, W * 0.84).slice(0, 2).forEach(function (ln, li) {
          ctx.fillText(ln, cx, qy2 + 24 * u + li * 48 * u);
        });
      }
    } else {
      /* headline / counter / image */
      var hy = drawHeadline(cy);
      if (body && scene.type !== 'counter') {
        ctx.font = '600 ' + (38 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.sub;
        wrapLines(ctx, body, W * 0.84).slice(0, 3).forEach(function (ln, li) {
          ctx.fillText(ln, cx, hy + 26 * u + li * 52 * u);
        });
      } else if (body && scene.type === 'counter') {
        ctx.font = '700 ' + (40 * u) + 'px ' + fontStack();
        ctx.fillStyle = pal.sub;
        wrapLines(ctx, body, W * 0.84).slice(0, 2).forEach(function (ln, li) {
          ctx.fillText(ln, cx, hy + 30 * u + li * 54 * u);
        });
      }
    }
    ctx.restore();
  }
  function drawCornerCharacter(ctx, W, H, t) {
    if (!P || P.character === 'off' || !ENGINE || !ENGINE.drawCharacterAt) return;
    var ch = P.character === 'hijab'
      ? { outfit: 'hijab', color: '#db2777', x: 0.86, scale: 0.62, pose: 'wave' }
      : { outfit: 'panjabi', color: '#0f766e', cap: true, x: 0.86, scale: 0.62, pose: 'wave' };
    try {
      ENGINE.drawCharacterAt(ctx, W, H, H * 0.985, ch, t,
        { visualStyle: (P && P.visualStyle) || undefined });
    } catch (e) { /* character is decorative */ }
  }
  function drawFrame(ctx, W, H, t, opts) {
    opts = opts || {};
    var kit = opts.brand === false ? null : brandKit();
    if (kit && P && P.scenes.length && opts.brandPhase !== false
        && P34.drawBrandPhase(ctx, W, H, kit, t, totalDuration(),
          function () { drawPreviewAt(previewTime()); })) {
      if (P35 && P && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
      if (P35 && P && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
      return;
    }
    if (kit && opts.brandPhase !== false) t = Math.max(0, t - introDur());
    var pal = palette();
    drawBackground(ctx, W, H, t, pal);
    if (!P || !P.scenes.length) {
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 ' + (Math.min(W, H) / 720 * 54) + 'px ' + fontStack();
      ctx.fillStyle = pal.text;
      ctx.fillText('🎙️ Munajat MotionZ Pro', W / 2, H / 2 - 30);
      ctx.font = '600 ' + (Math.min(W, H) / 720 * 32) + 'px ' + fontStack();
      ctx.fillStyle = pal.sub;
      ctx.fillText('দৃশ্য তৈরি হলে এখানে দেখা যাবে', W / 2, H / 2 + 40);
      ctx.restore();
      drawCornerCharacter(ctx, W, H, t);
      if (P35 && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
      if (P35 && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
      return;
    }
    var cur = sceneAtTime(t);
    var scene = cur.scene;
    if (P37B && opts.mode !== false) {
      ctx.save();
      P37B.applyModeTransform(ctx, W, H, t, P, cur.local, scene.duration);
    }
    /* crossfade from previous scene during the first 0.35s */
    if (cur.index > 0 && cur.local < 0.35 && !opts.noTransition) {
      var prev = P.scenes[cur.index - 1];
      ctx.save();
      ctx.globalAlpha = 1 - cur.local / 0.35;
      drawSceneContent(ctx, W, H, prev, Math.max(0, (prev.duration || 1) - 0.01), pal);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = cur.local / 0.35;
      drawSceneContent(ctx, W, H, scene, cur.local, pal);
      ctx.restore();
    } else {
      drawSceneContent(ctx, W, H, scene, cur.local, pal);
    }
    if (P37B && opts.mode !== false) {
      ctx.restore();
      P37B.drawModeOverlay(ctx, W, H, t, P, cur.local, scene.duration);
      P37B.drawSceneExtras(ctx, W, H, t, scene, P,
        { selectedLayerId: opts.selectedLayerId || '',
          onImageLoad: function () { drawPreviewAt(previewTime()); } });
    }
    drawCornerCharacter(ctx, W, H, t);
    drawCaption(ctx, W, H, scene, cur.local, pal);
    if (kit) P34.drawBrandOverlay(ctx, W, H, kit,
      function () { drawPreviewAt(previewTime()); });
    /* Phase 35: cinema in preview AND render; safe-zone preview-only */
    if (P35 && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
    if (P35 && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
    /* top progress bar */
    var total = totalDuration();
    if (total > 0 && !opts.noProgress) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.fillRect(0, 0, W, Math.max(3, H * 0.006));
      ctx.fillStyle = pal.accent;
      ctx.fillRect(0, 0, W * clamp(t / total, 0, 1), Math.max(3, H * 0.006));
      ctx.restore();
    }
  }
  /* quality = short side: 720p 9:16 = 720x1280, 16:9 = 1280x720, 1:1 = 720x720 */
  function sizeFor(format, quality) {
    /* Phase 35: shared sizes incl. 4:5 (1080x1350) + 21:9 (2520x1080) */
    if (P35) return P35.outputSize(format, quality);
    var q = parseInt(quality, 10) || 720;
    var long = Math.round(q * 16 / 9 / 2) * 2;
    if (format === '16:9') return [long, q];
    if (format === '1:1') return [q, q];
    return [q, long];
  }
  /* Phase 35: PNG snapshot of the current frame at render resolution */
  function snapshotFrame() {
    var size = sizeFor(P.format, P.quality || '720');
    return P35.snapshotFrame(function (ctx, W, H) {
      drawFrame(ctx, W, H, previewTime(), { noProgress: true });
    }, size[0], size[1], safeFileName(P.name, 'motionz') + '-frame.png');
  }

  /* ================= step navigation ================= */
  var currentStep = 'home';
  function showStep(step) {
    currentStep = step;
    document.querySelectorAll('[data-panel]').forEach(function (p) {
      p.hidden = p.getAttribute('data-panel') !== step;
    });
    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-step') === step);
    });
    if (P && step !== 'home') { P.step = step; autosaveSoon(); }
    if (step === 'home') renderLibrary();
    if (step === 'edit') { renderSceneStrip(); drawPreviewAt(previewTime()); }
    if (step === 'download') { syncDownloadUI(); refreshP34UIs(); }
    if (step === 'home' || step === 'voice') refreshP34UIs();
    if (step === 'prompt') syncGeminiKeyStatus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= step 1: voice ================= */
  var wavePeaks = null;
  function audioDurationOf(blob) {
    return new Promise(function (resolve) {
      var a = document.createElement('audio');
      var url = URL.createObjectURL(blob);
      a.preload = 'metadata';
      a.onloadedmetadata = function () { URL.revokeObjectURL(url); resolve(isFinite(a.duration) ? a.duration : 0); };
      a.onerror = function () { URL.revokeObjectURL(url); resolve(0); };
      a.src = url;
    });
  }
  function decodeAudio(blob) {
    var ctx = sharedAudioCtx();
    return blob.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab); });
  }
  function drawWaveform(progress) {
    var cv = $('waveCanvas');
    if (!cv || !wavePeaks) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    var pal = palette();
    var n = wavePeaks.length, bw = W / n;
    for (var i = 0; i < n; i++) {
      var h = Math.max(3, wavePeaks[i] * (H - 14));
      ctx.fillStyle = (progress != null && i / n <= progress) ? pal.accent : pal.accent2;
      ctx.globalAlpha = (progress != null && i / n > progress) ? 0.45 : 0.95;
      roundRect(ctx, i * bw + 1, (H - h) / 2, Math.max(1.5, bw - 2), h, 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function setVoiceBlob(blob, name, statusId) {
    voiceBlob = blob;
    P.audioName = name || 'voice';
    return audioDurationOf(blob).then(function (dur) {
      P.audioDur = dur;
      var url = URL.createObjectURL(blob);
      var va = $('voiceAudio');
      if (va.src) URL.revokeObjectURL(va.src);
      va.src = url;
      $('audioInfo').hidden = false;
      $('audioDurPill').textContent = '⏱ দৈর্ঘ্য: ' + fmtTime(dur) + ' (' + bnNum(dur.toFixed(1)) + ' সেকেন্ড)';
      $('audioNameText').textContent = P.audioName;
      $('btnPlayVoice').textContent = '▶ ভয়েস শুনুন';
      return decodeAudio(blob).then(function (buf) {
        var ch = buf.getChannelData(0);
        var bars = 110, per = Math.floor(ch.length / bars) || 1;
        wavePeaks = [];
        for (var i = 0; i < bars; i++) {
          var peak = 0;
          for (var j = 0; j < per; j += Math.max(1, Math.floor(per / 60))) {
            peak = Math.max(peak, Math.abs(ch[i * per + j] || 0));
          }
          wavePeaks.push(clamp(peak, 0.04, 1));
        }
        drawWaveform(0);
      }).catch(function () { wavePeaks = null; });
    }).then(function () {
      return blobPut(P.id + ':audio', blob).catch(function () {
        setStatus(statusId || 'voiceStatus', '⚠️ ভয়েস এই সেশনে চলবে, কিন্তু ব্রাউজারে সংরক্ষণ হয়নি (স্টোরেজ পূর্ণ হতে পারে)।', 'err');
      });
    }).then(function () {
      autosave();
      setStatus(statusId || 'voiceStatus', '✅ ভয়েস বসেছে — দৈর্ঘ্য ' + fmtTime(P.audioDur) + '। এবার স্টাইল বেছে প্রম্পট বানান।', 'ok');
      if (typeof voiceCleanupUI !== 'undefined' && voiceCleanupUI) voiceCleanupUI.refresh();
    });
  }
  function handleAudioFile(file) {
    if (!file) return;
    if (!/audio|\.mp3$|\.wav$|\.m4a$|\.ogg$/i.test(file.type + ' ' + file.name)) {
      setStatus('voiceStatus', '❌ এটি অডিও ফাইল মনে হচ্ছে না। MP3 / WAV / M4A / OGG ফাইল দিন।', 'err');
      return;
    }
    setStatus('voiceStatus', 'ভয়েস লোড হচ্ছে…', 'busy');
    setVoiceBlob(file, file.name).catch(function (e) {
      setStatus('voiceStatus', '❌ ভয়েস পড়া যায়নি: ' + e.message, 'err');
    });
  }
  function syncChips(containerId, attr, value) {
    var box = $(containerId); if (!box) return;
    box.querySelectorAll('.chip').forEach(function (c) {
      c.classList.toggle('active', c.getAttribute(attr) === value);
    });
  }
  function syncStep1UI() {
    if (!P) return;
    $('projName').value = P.name || '';
    $('scriptText').value = P.script || '';
    updateScriptMeta();
    syncChips('animChips', 'data-anim', P.animType);
    syncChips('formatChips', 'data-format', P.format);
    syncChips('charChips', 'data-char', P.character);
    if (stylePickerUI) stylePickerUI.refresh();
    renderStyleGrid();
    if (voiceBlob) {
      $('audioInfo').hidden = false;
      $('audioDurPill').textContent = '⏱ দৈর্ঘ্য: ' + fmtTime(P.audioDur) + ' (' + bnNum((P.audioDur || 0).toFixed(1)) + ' সেকেন্ড)';
      $('audioNameText').textContent = P.audioName || '';
      var va = $('voiceAudio');
      if (!va.src) va.src = URL.createObjectURL(voiceBlob);
      if (!wavePeaks) {
        decodeAudio(voiceBlob).then(function (buf) {
          var ch = buf.getChannelData(0), bars = 110, per = Math.floor(ch.length / bars) || 1;
          wavePeaks = [];
          for (var i = 0; i < bars; i++) {
            var peak = 0;
            for (var j = 0; j < per; j += Math.max(1, Math.floor(per / 60))) peak = Math.max(peak, Math.abs(ch[i * per + j] || 0));
            wavePeaks.push(clamp(peak, 0.04, 1));
          }
          drawWaveform(0);
        }).catch(function () {});
      } else drawWaveform(0);
    } else {
      $('audioInfo').hidden = true;
    }
    refreshTele();
    syncTtsKeyUI();
  }
  function updateScriptMeta() {
    var txt = $('scriptText').value.trim();
    var words = txt ? txt.split(/\s+/).length : 0;
    $('scriptMeta').textContent = txt
      ? bnNum(words) + 'টি শব্দ · পড়তে আনুমানিক ' + fmtTime(words / 2.4) + ' লাগবে'
      : 'স্ক্রিপ্ট খালি — AI শুধু অডিও শুনে দৃশ্য বানাবে; অটো-সিনের জন্য স্ক্রিপ্ট লাগবে।';
  }

  /* style cards with animated mini-preview */
  var stylePreviewRaf = null, styleHoverId = null;
  function drawStylePreview(cv, styleId, t) {
    var keepP = P;
    var fake = Object.assign(newProject(), P || {}, { styleId: styleId, character: 'off',
      theme: { font: (P && P.theme.font) || 'Hind Siliguri', colorTheme: 'style', bg: 'gradient' },
      scenes: [{ id: 'pv', type: 'headline', headline: 'আপনার শিরোনাম', body: 'এখানে মূল লেখা', caption: '', icon: 'sparkle', style: 'kinetic', duration: 3 }] });
    P = fake;
    var ctx = cv.getContext('2d');
    drawFrame(ctx, cv.width, cv.height, 0.4 + (t % 2.4), { noProgress: true, brandPhase: false, cinema: false });
    P = keepP;
  }
  function renderStyleGrid() {
    var grid = $('styleGrid');
    grid.innerHTML = STYLES.map(function (s) {
      return '<button type="button" class="stylecard' + (P && P.styleId === s.id ? ' selected' : '') + '" data-style="' + s.id + '">'
        + '<canvas width="320" height="200"></canvas><b>' + esc(s.label) + '</b><span>' + esc(s.desc) + '</span></button>';
    }).join('');
    grid.querySelectorAll('.stylecard').forEach(function (card) {
      var id = card.getAttribute('data-style');
      var cv = card.querySelector('canvas');
      drawStylePreview(cv, id, 0.8);
      card.addEventListener('click', function () {
        P.styleId = id;
        grid.querySelectorAll('.stylecard').forEach(function (c) { c.classList.toggle('selected', c === card); });
        $('wholeStyleSel').value = id;
        drawWaveform(0); drawPreviewAt(previewTime()); renderSceneStrip();
        autosaveSoon();
      });
      card.addEventListener('mouseenter', function () { styleHoverId = id; startStylePreviewLoop(); });
      card.addEventListener('mouseleave', function () { if (styleHoverId === id) styleHoverId = null; });
      card.addEventListener('touchstart', function () { styleHoverId = id; startStylePreviewLoop(); }, { passive: true });
    });
  }
  function startStylePreviewLoop() {
    if (stylePreviewRaf) return;
    var t0 = performance.now();
    (function loop(now) {
      var grid = $('styleGrid');
      if (!styleHoverId || !grid || $('voice') && document.querySelector('[data-panel="voice"]').hidden) {
        stylePreviewRaf = null; return;
      }
      var card = grid.querySelector('[data-style="' + styleHoverId + '"] canvas');
      if (card) drawStylePreview(card, styleHoverId, (now - t0) / 1000);
      stylePreviewRaf = requestAnimationFrame(loop);
    })(t0);
  }

  /* AI voice generation (shared MunajatTTS engines + key storage) */
  var TTS_ENGINES = {
    gemini: { label: 'Gemini', keyGetter: function () { return TTS.getGeminiKey(); }, keySetter: function (k) { TTS.setGeminiKey(k); } },
    elevenlabs: { label: 'ElevenLabs', keyGetter: function () { return TTS.getElevenKey(); }, keySetter: function (k) { TTS.setElevenKey(k); } },
    cartesia: { label: 'Cartesia', keyGetter: function () { return TTS.getCartesiaKey(); }, keySetter: function (k) { TTS.setCartesiaKey(k); } },
    fish: { label: 'Fish Audio', keyGetter: function () { return TTS.getFishKey(); }, keySetter: function (k) { TTS.setFishKey(k); } }
  };
  function syncTtsKeyUI() {
    var engine = $('ttsEngine').value;
    var row = $('ttsKeyRow');
    if (engine === 'edge') {
      row.hidden = true;
      $('ttsVoice').innerHTML = TTS.EDGE_PRESETS.map(function (p) {
        return '<option value="' + p.id + '">' + esc(p.label) + '</option>';
      }).join('');
      return;
    }
    row.hidden = false;
    var cfg = TTS_ENGINES[engine];
    $('ttsKeyLabel').textContent = cfg.label + ' API key (নিজের ব্রাউজারেই সংরক্ষিত থাকে, অন্য টুলের সঙ্গে শেয়ার হয়)';
    var has = false;
    try { has = !!cfg.keyGetter(); } catch (e) {}
    $('ttsKeyStatus').textContent = has
      ? '✅ ' + cfg.label + ' key সংরক্ষিত আছে — নতুন key দিলে আগেরটা বদলে যাবে।'
      : '⚠️ ' + cfg.label + ' key সংরক্ষিত নেই — উপরে নিজের ফ্রি key বসিয়ে সংরক্ষণ করুন, অথবা Edge TTS / নিজের ভয়েস আপলোড ব্যবহার করুন।';
    if (engine === 'gemini') {
      $('ttsVoice').innerHTML = TTS.GEMINI_VOICES.map(function (v) {
        return '<option value="' + v.id + '">' + esc(v.label) + '</option>';
      }).join('');
      $('ttsVoice').value = 'Aoede';
    } else if (!$('ttsVoice').options.length || $('ttsVoice').dataset.engine !== engine) {
      $('ttsVoice').innerHTML = '<option value="">— “ভয়েস তালিকা আনুন” চাপুন —</option>';
      $('ttsVoice').dataset.engine = engine;
    }
  }
  function loadTtsVoices() {
    var engine = $('ttsEngine').value;
    if (engine === 'edge' || engine === 'gemini') { syncTtsKeyUI(); setStatus('ttsStatus', 'ভয়েস তালিকা তৈরি আছে — একটি বাছুন।', 'ok'); return; }
    var makers = { elevenlabs: TTS.elevenLabsVoices, cartesia: TTS.cartesiaVoices, fish: TTS.fishVoices };
    setStatus('ttsStatus', 'ভয়েস তালিকা আনা হচ্ছে…', 'busy');
    makers[engine]().then(function (voices) {
      var list = Array.isArray(voices) ? voices : (voices && voices.voices) || [];
      if (!list.length) throw new Error('কোনো ভয়েস পাওয়া যায়নি — key ঠিক আছে কি না দেখুন।');
      $('ttsVoice').innerHTML = list.map(function (v) {
        var id = v.voice_id || v.id || v._id || '';
        var name = v.name || v.title || id;
        return '<option value="' + esc(id) + '">' + esc(name) + '</option>';
      }).join('');
      $('ttsVoice').dataset.engine = engine;
      setStatus('ttsStatus', '✅ ' + bnNum(list.length) + 'টি ভয়েস এসেছে — একটি বাছুন।', 'ok');
    }).catch(function (e) {
      setStatus('ttsStatus', '❌ ভয়েস তালিকা আনা যায়নি: ' + e.message, 'err');
    });
  }
  function generateAiVoice() {
    var text = $('scriptText').value.trim();
    if (!text) { setStatus('ttsStatus', 'আগে উপরে স্ক্রিপ্ট লিখুন — স্ক্রিপ্ট থেকেই ভয়েস তৈরি হবে।', 'err'); return; }
    var engine = $('ttsEngine').value;
    var btn = $('btnGenVoice');
    btn.disabled = true;
    setStatus('ttsStatus', '🎙️ ভয়েস তৈরি হচ্ছে… (লম্বা স্ক্রিপ্টে সময় লাগতে পারে)', 'busy');
    var job;
    if (engine === 'edge') {
      var preset = TTS.EDGE_PRESETS.filter(function (p) { return p.id === $('ttsVoice').value; })[0] || TTS.EDGE_PRESETS[0];
      job = TTS.edgeTtsMp3({ text: text, voice: preset.voice, pitch: preset.pitch, rate: preset.rate })
        .then(function (res) {
          var blob = res && res.blob ? res.blob : res;
          if (!blob || !blob.size) throw new Error('Edge TTS থেকে অডিও ফাইল পাওয়া যায়নি (ব্রাউজার থেকে সংযোগ হয়নি)। Gemini ভয়েস বা নিজের ভয়েস আপলোড ব্যবহার করুন।');
          return blob;
        });
    } else if (engine === 'gemini') {
      job = TTS.geminiTtsWav({ text: text, voice: $('ttsVoice').value || 'Aoede', apiKey: TTS.getGeminiKey() })
        .then(function (res) { return res && res.blob ? res.blob : res; });
    } else {
      var voiceId = $('ttsVoice').value;
      if (!voiceId) {
        btn.disabled = false;
        setStatus('ttsStatus', 'আগে “ভয়েস তালিকা আনুন” চেপে একটি ভয়েস বাছুন।', 'err');
        return;
      }
      var makers = { elevenlabs: TTS.elevenLabsTtsMp3, cartesia: TTS.cartesiaTtsMp3, fish: TTS.fishTtsMp3 };
      job = makers[engine]({ text: text, voiceId: voiceId })
        .then(function (res) { return res && res.blob ? res.blob : res; });
    }
    job.then(function (blob) {
      if (!blob || !blob.size) throw new Error('খালি অডিও এসেছে।');
      return setVoiceBlob(blob, 'ai-voice-' + engine + (blob.type.indexOf('wav') >= 0 ? '.wav' : '.mp3'), 'ttsStatus');
    }).then(function () {
      btn.disabled = false;
      setStatus('ttsStatus', '✅ AI ভয়েস তৈরি ও বসানো হয়েছে — উপরে শুনে দেখুন।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('ttsStatus', '❌ ভয়েস তৈরি হয়নি: ' + e.message, 'err');
    });
  }

  /* teleprompter record */
  var tele = { lines: [], idx: 0, rec: null, stream: null, chunks: [], blob: null };
  function refreshTele() {
    var txt = ($('scriptText').value || '').trim();
    tele.lines = txt ? txt.split(/\n+/).flatMap(function (para) {
      return para.split(/(?<=[।.!?])\s+/);
    }).map(function (s) { return s.trim(); }).filter(Boolean) : [];
    tele.idx = clamp(tele.idx, 0, Math.max(0, tele.lines.length - 1));
    $('teleLine').textContent = tele.lines.length ? tele.lines[tele.idx]
      : 'স্ক্রিপ্ট লিখলে এখানে লাইন ধরে ধরে দেখাবে।';
    $('teleCount').textContent = tele.lines.length
      ? 'লাইন ' + bnNum(tele.idx + 1) + ' / ' + bnNum(tele.lines.length) : '';
  }
  function toggleTeleRecord() {
    if (tele.rec && tele.rec.state === 'recording') { tele.rec.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('teleStatus', '❌ এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং চলে না। ভয়েস ফাইল আপলোড করুন।', 'err');
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      tele.stream = stream; tele.chunks = []; tele.blob = null;
      $('btnTeleUse').disabled = true;
      tele.rec = new MediaRecorder(stream);
      tele.rec.ondataavailable = function (e) { if (e.data.size) tele.chunks.push(e.data); };
      tele.rec.onstop = function () {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        tele.blob = new Blob(tele.chunks, { type: tele.rec.mimeType || 'audio/webm' });
        $('btnTeleRec').textContent = '🔴 রেকর্ড শুরু';
        $('btnTeleUse').disabled = !tele.blob.size;
        setStatus('teleStatus', tele.blob.size
          ? '✅ রেকর্ডিং শেষ — “রেকর্ডিং ভয়েস হিসেবে বসান” চাপুন।'
          : '❌ রেকর্ডিং খালি এসেছে — আবার চেষ্টা করুন।', tele.blob.size ? 'ok' : 'err');
      };
      tele.rec.start();
      $('btnTeleRec').textContent = '⏹ রেকর্ড থামান';
      setStatus('teleStatus', '🔴 রেকর্ড হচ্ছে… লাইনগুলো পড়ুন, শেষে থামান।', 'busy');
    }).catch(function (e) {
      setStatus('teleStatus', '❌ মাইক্রোফোন পাওয়া যায়নি: ' + e.message + ' — অনুমতি দিয়ে আবার চেষ্টা করুন।', 'err');
    });
  }

  /* ================= step 2: prompt + direct Gemini ================= */
  var ANIM_LABELS = { normal: 'সাধারণ অ্যানিমেশন', lively: 'বেশি animated (জোরালো নড়াচড়া, ঘন ঘন দৃশ্য বদল)', bigcaption: 'বড় বড় caption (ক্যাপশনই প্রধান)' };
  function buildPrompt() {
    var style = styleById(P.styleId);
    var dur = P.audioDur ? P.audioDur.toFixed(1) : '(অডিও শুনে বুঝে নাও)';
    var icons = Object.keys(ICONS).filter(function (k) { return k !== 'none'; }).join(', ');
    var sceneStyles = SCENE_STYLES.map(function (s) { return s.id; }).join(', ');
    return [
      'তুমি একজন বাংলা অ্যানিমেটেড ভিডিওর স্টোরিবোর্ড পরিচালক। আমি একটি ভয়েসওভার অডিও দিয়েছি'
        + (P.script.trim() ? ' এবং নিচে তার স্ক্রিপ্টও দিয়েছি' : '') + '।',
      'ভয়েসের কথা অনুযায়ী দৃশ্য ভাগ করে শুধু নিচের JSON ফরম্যাটে উত্তর দাও।',
      '',
      'ভিডিওর তথ্য:',
      '- আকার (format): ' + P.format,
      '- ভয়েসের মোট দৈর্ঘ্য: ' + dur + ' সেকেন্ড',
      '- ভিজ্যুয়াল স্টাইল: ' + style.label + ' (' + style.desc + ')',
      '- অ্যানিমেশনের ধরন: ' + (ANIM_LABELS[P.animType] || P.animType),
      '- কোণায় চরিত্র: ' + (P.character === 'off' ? 'নেই' : P.character === 'hijab' ? 'হিজাব পরা চরিত্র' : 'পাঞ্জাবি+টুপি পরা চরিত্র'),
      '',
      P.script.trim() ? 'স্ক্রিপ্ট:\n' + P.script.trim() + '\n' : '(স্ক্রিপ্ট দেওয়া হয়নি — অডিও শুনে কথাগুলো বুঝে নাও।)\n',
      'কঠোর নিয়ম (অবশ্যই মানবে):',
      '1. উত্তর হবে শুধু একটি JSON অবজেক্ট — আগে-পরে কোনো ব্যাখ্যা, ভূমিকা বা কোড-বেড়া (```) দেবে না।',
      '2. ফরম্যাট হুবহু এমন হবে:',
      '{"title":"ভিডিওর শিরোনাম","scenes":[{"type":"headline","headline":"বড় শিরোনাম","body":"ছোট ব্যাখ্যা","caption":"ভয়েসের এই অংশের হুবহু লাইন","icon":"star","style":"kinetic","start":0,"end":4.5}]}',
      '3. প্রতিটি দৃশ্যে এই ফিল্ডগুলো থাকবে: type, headline, body, caption, icon, style, start, end।',
      '   - type হবে এগুলোর একটি: headline, bullets, counter, quote, offer, question, cta, image',
      '   - icon হবে এগুলোর একটি: ' + icons + ', none',
      '   - style হবে এগুলোর একটি: ' + sceneStyles,
      '   - start/end সেকেন্ডে (সংখ্যা): প্রথম দৃশ্য 0 থেকে শুরু, প্রতিটি দৃশ্যের end = পরের দৃশ্যের start,',
      '     শেষ দৃশ্যের end = ভয়েসের মোট দৈর্ঘ্য। কোনো ফাঁক বা ওভারল্যাপ রাখবে না।',
      '4. প্রতিটি দৃশ্য ২.৫–৬ সেকেন্ডের মধ্যে রাখো; ভয়েস লম্বা হলে দৃশ্য বেশি হবে।',
      '5. caption-এ ভয়েসের হুবহু কথাটা লেখো (ওই দৃশ্যের অংশটুকু)। headline ছোট ও আকর্ষণীয় রাখো (৩–৭ শব্দ)।',
      '6. bullets দৃশ্যে body-তে প্রতি লাইনে একটি করে পয়েন্ট লেখো (\\n দিয়ে আলাদা)।',
      '7. counter দৃশ্যে headline-এ সংখ্যাটা রাখো (যেমন "৫০০+"), body-তে তার ব্যাখ্যা।',
      '8. offer দৃশ্যে অতিরিক্ত "price" ফিল্ডে দাম/অফার লেখো; cta দৃশ্যে অতিরিক্ত "cta" ফিল্ডে বোতামের লেখা।',
      '9. সব লেখা বাংলায় (স্ক্রিপ্টের ভাষা অনুযায়ী)। পরিবার-বান্ধব, পরিষ্কার ভাষা ব্যবহার করো।',
      '10. শেষ দৃশ্যটি cta ধরনের রাখো (দর্শককে পরের পদক্ষেপ বলো)।'
    ].join('\n');
  }
  function syncGeminiKeyStatus() {
    var has = false;
    try { has = !!TTS.getGeminiKey(); } catch (e) {}
    $('geminiKeyStatus').textContent = has
      ? '✅ Gemini key সংরক্ষিত আছে — সরাসরি বানানো যাবে।'
      : '⚠️ Gemini key সংরক্ষিত নেই — সরাসরি পথ চলবে না। উপরের ফ্রি কপি-পেস্ট পথ ব্যবহার করুন, অথবা ১ নম্বর ধাপে Gemini key বসান।';
    $('btnGeminiDirect').disabled = !has;
  }
  function blobToBase64(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var bytes = new Uint8Array(ab), bin = '';
      for (var i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    });
  }
  var GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  function geminiStoryboard() {
    var btn = $('btnGeminiDirect');
    btn.disabled = true;
    setStatus('geminiStatus', '✨ Gemini স্টোরিবোর্ড বানাচ্ছে… (অডিও পাঠানো হচ্ছে, একটু সময় লাগতে পারে)', 'busy');
    var partsPromise = Promise.resolve([{ text: buildPrompt() }]);
    if (voiceBlob && voiceBlob.size <= 15 * 1024 * 1024) {
      partsPromise = blobToBase64(voiceBlob).then(function (b64) {
        return [
          { text: buildPrompt() },
          { inline_data: { mime_type: voiceBlob.type || 'audio/mpeg', data: b64 } }
        ];
      });
    } else if (voiceBlob) {
      setStatus('geminiStatus', 'ভয়েস ফাইল বড় (১৫ MB-এর বেশি) — শুধু স্ক্রিপ্ট পাঠানো হচ্ছে…', 'busy');
    }
    partsPromise.then(function (parts) {
      return TTS.withKeyFailover('gemini', null, function (entry) {
        var chain = Promise.reject(new Error('শুরু'));
        GEMINI_MODELS.forEach(function (model) {
          chain = chain.catch(function (prevErr) {
            if (prevErr && [401, 402, 429].indexOf(prevErr.status) >= 0) throw prevErr;
            return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model
              + ':generateContent?key=' + encodeURIComponent(entry.key), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: parts }],
                generationConfig: { temperature: 0.7, maxOutputTokens: 8192, responseMimeType: 'application/json' }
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
              var ps = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
              var txt = '';
              ps.forEach(function (pt) { if (pt.text) txt += pt.text; });
              if (!txt.trim()) throw new Error('Gemini খালি উত্তর দিয়েছে।');
              return txt;
            });
          });
        });
        return chain;
      }, 'Gemini key দেওয়া হয়নি।');
    }).then(function (text) {
      btn.disabled = false;
      $('answerText').value = text;
      showStep('answer');
      checkAnswer();
      setStatus('answerStatus', '✅ Gemini-র উত্তর এসেছে — নিচে যাচাইয়ের ফল দেখুন, ঠিক থাকলে “স্টোরিবোর্ড বানাও” চাপুন।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('geminiStatus', '❌ সরাসরি বানানো যায়নি: ' + e.message + ' — উপরের ফ্রি কপি-পেস্ট পথটা ব্যবহার করুন।', 'err');
    });
  }

  /* ================= step 3: parser + validation + auto scenes ================= */
  function parseAiAnswer(raw) {
    var text = String(raw || '').trim();
    if (!text) throw new Error('উত্তর খালি — AI-এর পুরো উত্তরটা পেস্ট করুন।');
    text = text.replace(/```(?:json)?/gi, '').trim();
    var start = text.search(/[\{\[]/);
    if (start < 0) throw new Error('উত্তরে JSON খুঁজে পাওয়া যায়নি। AI Studio থেকে পুরো উত্তরটা কপি করে আবার পেস্ট করুন।');
    var end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (end <= start) throw new Error('JSON অসম্পূর্ণ মনে হচ্ছে — উত্তরটা পুরোটা কপি হয়েছে কি না দেখুন।');
    var jsonText = text.slice(start, end + 1);
    var data = null, lastErr = null;
    var attempts = [
      jsonText,
      jsonText.replace(/,\s*([}\]])/g, '$1'),
      jsonText.replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, '"').replace(/[‘’]/g, "'"),
      jsonText.replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, '"')
        .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
    ];
    for (var i = 0; i < attempts.length; i++) {
      try { data = JSON.parse(attempts[i]); break; }
      catch (e) { lastErr = e; }
    }
    if (!data) {
      throw new Error('JSON পড়া যায়নি (' + (lastErr ? lastErr.message : 'অজানা ভুল') + ')। '
        + 'AI-কে আবার Run করে পুরো উত্তর কপি করুন, অথবা নিচের “AI ছাড়া অটো-সিন” ব্যবহার করুন।');
    }
    var scenesRaw = Array.isArray(data) ? data : (data.scenes || data.storyboard || data.items);
    if (!Array.isArray(scenesRaw) || !scenesRaw.length) {
      throw new Error('JSON-এ "scenes" তালিকা পাওয়া যায়নি বা খালি। প্রম্পটটা আবার AI Studio-তে দিয়ে নতুন উত্তর আনুন।');
    }
    var title = (!Array.isArray(data) && data.title) ? String(data.title) : '';
    return { title: title, scenes: normalizeScenes(scenesRaw) };
  }
  function normalizeScenes(rawList) {
    var scenes = rawList.map(function (r, i) {
      r = r || {};
      var type = SCENE_TYPES.indexOf(r.type) >= 0 ? r.type : 'headline';
      var style = SCENE_STYLES.some(function (s) { return s.id === r.style; }) ? r.style : SCENE_STYLES[i % SCENE_STYLES.length].id;
      var icon = ICONS.hasOwnProperty(r.icon) ? r.icon : 'sparkle';
      var start = parseFloat(r.start), end = parseFloat(r.end), dur = parseFloat(r.duration);
      if (isFinite(start) && isFinite(end) && end > start) dur = end - start;
      if (!isFinite(dur) || dur <= 0) dur = 0;
      return {
        id: uid('sc'), type: type, style: style, icon: icon,
        headline: String(r.headline || r.title || '').trim(),
        body: Array.isArray(r.body) ? r.body.join('\n') : String(r.body || r.text || '').trim(),
        caption: String(r.caption || r.voice || '').trim(),
        price: String(r.price || '').trim(),
        cta: String(r.cta || '').trim(),
        duration: dur, hasImage: false, imageName: ''
      };
    }).filter(function (sc) { return sc.headline || sc.body || sc.caption; });
    if (!scenes.length) throw new Error('দৃশ্যগুলোতে কোনো লেখা পাওয়া যায়নি। নতুন উত্তর আনুন বা অটো-সিন ব্যবহার করুন।');
    /* timing: fill missing durations, then scale to voice length when known */
    var known = scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    var missing = scenes.filter(function (sc) { return !sc.duration; }).length;
    var target = P && P.audioDur > 0 ? P.audioDur : (known > 0 ? known : scenes.length * 4);
    if (missing) {
      var each = Math.max(1.2, (target - known) / missing);
      scenes.forEach(function (sc) { if (!sc.duration) sc.duration = each; });
    }
    var total = scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    if (P && P.audioDur > 0 && total > 0 && Math.abs(total - P.audioDur) / P.audioDur > 0.04) {
      var f = P.audioDur / total;
      scenes.forEach(function (sc) { sc.duration = Math.max(0.8, sc.duration * f); });
      total = scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    }
    scenes.forEach(function (sc) { sc.duration = Math.round(sc.duration * 10) / 10; });
    return scenes;
  }
  function checkAnswer() {
    var box = $('answerResult');
    try {
      var parsed = parseAiAnswer($('answerText').value);
      parsedScenes = parsed.scenes;
      if (parsed.title && !P.name) { P.name = parsed.title; $('projName').value = parsed.title; }
      var total = parsedScenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
      var voiceNote = P.audioDur > 0
        ? 'ভয়েসের দৈর্ঘ্য ' + fmtTime(P.audioDur) + ' — দৃশ্যের মোট সময় তার সঙ্গে মিলিয়ে দেওয়া হয়েছে।'
        : 'ভয়েসের দৈর্ঘ্য জানা নেই — দৃশ্যের সময় AI-এর দেওয়া হিসাবেই রাখা হয়েছে।';
      box.innerHTML = '<div class="validbox ok"><span class="tick">✅</span> <b>উত্তর ঠিক আছে!</b> '
        + bnNum(parsedScenes.length) + 'টি দৃশ্য পাওয়া গেছে, মোট দৈর্ঘ্য ' + fmtTime(total)
        + ' (' + bnNum(total.toFixed(1)) + ' সেকেন্ড)।<br><span class="muted">' + esc(voiceNote) + '</span></div>';
      $('btnMakeStoryboard').disabled = false;
      setStatus('answerStatus', '', '');
      autosaveSoon();
      return true;
    } catch (e) {
      parsedScenes = null;
      $('btnMakeStoryboard').disabled = true;
      box.innerHTML = '<div class="validbox err"><span class="tick">❌</span> <b>উত্তরটা পড়া যায়নি।</b><br>'
        + esc(e.message) + '<br><span class="muted">টিপস: AI Studio-তে উত্তরের পুরোটা সিলেক্ট করে কপি করুন; মাঝখান থেকে কাটা পড়লে JSON ভেঙে যায়। তবু না হলে নিচের অটো-সিন আছে।</span></div>';
      return false;
    }
  }
  function autoScenesFromScript(script, audioDur) {
    var text = String(script || '').trim();
    if (!text) return [];
    var sentences = text.split(/\n+/).flatMap(function (para) {
      return para.split(/(?<=[।.!?])\s+/);
    }).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!sentences.length) sentences = [text];
    /* group short sentences so each scene is a comfortable chunk */
    var totalChars = sentences.reduce(function (s, x) { return s + x.length; }, 0);
    var target = audioDur > 0 ? audioDur : Math.max(8, totalChars / 13);
    var sceneCount = clamp(Math.round(target / 4.2), 2, 40);
    var perScene = totalChars / sceneCount;
    var groups = [], cur = [], curLen = 0;
    sentences.forEach(function (s, i) {
      cur.push(s); curLen += s.length;
      if ((curLen >= perScene && groups.length < sceneCount - 1) || i === sentences.length - 1) {
        groups.push(cur); cur = []; curLen = 0;
      }
    });
    if (!groups.length) groups = [sentences];
    var iconsCycle = ['sparkle', 'bulb', 'check', 'star', 'heart', 'leaf', 'sun', 'smile'];
    return groups.map(function (group, i) {
      var joined = group.join(' ');
      var first = group[0];
      var type = 'headline';
      if (i === groups.length - 1 && groups.length > 2) type = 'cta';
      else if (/\?\s*$/.test(first) || first.indexOf('?') >= 0) type = 'question';
      else if (/[0-9০-৯]/.test(first) && first.length < 60) type = 'counter';
      else if (group.length >= 3) type = 'bullets';
      else if (/["“”]/.test(joined)) type = 'quote';
      var headline = first.replace(/[।.!?]+$/, '');
      if (headline.length > 42) headline = headline.slice(0, 42).trim() + '…';
      var body = '';
      if (type === 'bullets') body = group.slice(0, 5).map(function (s) { return s.replace(/[।.!?]+$/, ''); }).join('\n');
      else if (group.length > 1) body = group.slice(1).join(' ');
      if (type === 'cta') { headline = headline || 'আজই শুরু করুন'; body = body || 'ভিডিওটি শেয়ার করুন, উপকার ছড়িয়ে দিন।'; }
      var dur = Math.max(1.6, target * (joined.length / totalChars));
      return {
        id: uid('sc'), type: type,
        style: SCENE_STYLES[i % SCENE_STYLES.length].id,
        icon: type === 'question' ? 'question' : iconsCycle[i % iconsCycle.length],
        headline: headline, body: body, caption: joined,
        price: '', cta: type === 'cta' ? 'শেয়ার করুন' : '',
        duration: Math.round(dur * 10) / 10, hasImage: false, imageName: ''
      };
    });
  }

  /* ================= music + SFX synthesis (own loops) ================= */
  var audioCtxShared = null;
  function sharedAudioCtx() {
    if (!audioCtxShared) audioCtxShared = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtxShared.state === 'suspended') audioCtxShared.resume();
    return audioCtxShared;
  }
  function renderMusicBuffer(trackId, seconds) {
    var track = DATA.BGM.concat(EXTRA_BGM).filter(function (b) { return b.id === trackId; })[0];
    if (!track || trackId === 'none' || trackId === 'custom') return Promise.resolve(null);
    var sr = 44100;
    var off = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr);
    var master = off.createGain(); master.gain.value = 0.5; master.connect(off.destination);
    var step = track.tempo;
    var totalSteps = Math.ceil(seconds / step);
    for (var i = 0; i < totalSteps; i++) {
      var t = i * step;
      var osc = off.createOscillator();
      osc.type = track.wave; osc.frequency.value = track.notes[i % track.notes.length];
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
  /* schedule one synthesized SFX at ctx time `when`, into `dest` */
  function scheduleSfx(ctx, dest, kind, when, vol) {
    if (!kind || vol <= 0) return;
    var g = ctx.createGain();
    g.gain.value = vol;
    g.connect(dest);
    function tone(type, f0, f1, dur, peak) {
      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, when);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), when + dur);
      og.gain.setValueAtTime(0, when);
      og.gain.linearRampToValueAtTime(peak, when + 0.015);
      og.gain.exponentialRampToValueAtTime(0.001, when + dur);
      o.connect(og); og.connect(g);
      o.start(when); o.stop(when + dur + 0.05);
    }
    if (kind === 'pop') tone('sine', 520, 180, 0.16, 0.5);
    else if (kind === 'ding') { tone('sine', 1320, 1320, 0.5, 0.28); tone('sine', 1980, 1980, 0.35, 0.14); }
    else if (kind === 'boing') tone('triangle', 180, 620, 0.32, 0.42);
    else if (kind === 'tick') tone('square', 1800, 1400, 0.05, 0.12);
    else if (kind === 'whoosh') {
      var len = Math.floor(ctx.sampleRate * 0.4);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = 1.1;
      filt.frequency.setValueAtTime(420, when);
      filt.frequency.exponentialRampToValueAtTime(2400, when + 0.32);
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(0, when);
      ng.gain.linearRampToValueAtTime(0.4, when + 0.1);
      ng.gain.exponentialRampToValueAtTime(0.001, when + 0.4);
      src.connect(filt); filt.connect(ng); ng.connect(g);
      src.start(when);
    }
    else if (kind === 'bell') { tone('sine', 1568, 1568, 0.9, 0.3); tone('sine', 2093, 2093, 0.6, 0.16); }
    else if (kind === 'success') { tone('sine', 523, 523, 0.18, 0.3); tone('sine', 659, 659, 0.18, 0.3); tone('sine', 784, 784, 0.35, 0.32); }
    else if (kind === 'error') tone('sawtooth', 220, 160, 0.35, 0.22);
    else if (kind === 'click') tone('square', 2400, 1800, 0.04, 0.16);
    else if (kind === 'sparkle') { tone('sine', 1760, 2637, 0.4, 0.2); tone('sine', 2349, 3136, 0.35, 0.12); }
    else if (kind === 'drum') { tone('sine', 160, 55, 0.28, 0.6); tone('sine', 160, 55, 0.28, 0.45); }
    else if (kind === 'riser') tone('sawtooth', 220, 880, 0.6, 0.16);
    else if (kind === 'drop') tone('sawtooth', 880, 220, 0.6, 0.16);
    else if (kind === 'heartbeat') { tone('sine', 90, 50, 0.16, 0.65); tone('sine', 85, 50, 0.14, 0.5); }
    else if (kind === 'camera') { tone('square', 3000, 2200, 0.03, 0.2); tone('square', 2000, 1400, 0.05, 0.18); }
    else if (kind === 'coin') { tone('square', 988, 988, 0.09, 0.16); tone('square', 1319, 1319, 0.3, 0.16); }
    else if (kind === 'whistle') tone('sine', 1200, 1900, 0.45, 0.2);
    else if (kind === 'alarm') { tone('square', 1046, 1046, 0.16, 0.18); tone('square', 1046, 1046, 0.16, 0.18); }
    else if (kind === 'thunder' || kind === 'applause') {
      var len2 = Math.floor(ctx.sampleRate * (kind === 'thunder' ? 1.1 : 0.8));
      var buf2 = ctx.createBuffer(1, len2, ctx.sampleRate);
      var ch2 = buf2.getChannelData(0);
      for (var j = 0; j < len2; j++) ch2[j] = (Math.random() * 2 - 1) * (1 - j / len2) * (kind === 'applause' ? (0.4 + 0.6 * Math.abs(Math.sin(j / 900))) : 1);
      var src2 = ctx.createBufferSource(); src2.buffer = buf2;
      var filt2 = ctx.createBiquadFilter(); filt2.type = kind === 'thunder' ? 'lowpass' : 'bandpass';
      filt2.frequency.value = kind === 'thunder' ? 220 : 1600;
      var ng2 = ctx.createGain(); ng2.gain.value = kind === 'thunder' ? 0.7 : 0.35;
      src2.connect(filt2); filt2.connect(ng2); ng2.connect(g);
      src2.start(when);
    }
  }
  function playSfxNow(kind) {
    if (!P || !P.sfx.on) return;
    try {
      var ctx = sharedAudioCtx();
      scheduleSfx(ctx, ctx.destination, kind, ctx.currentTime + 0.01,
        ((P37B ? P37B.sfxVolumeFor(P, kind, P.sfx.vol) : P.sfx.vol) / 100) * 0.8);
    } catch (e) {}
  }

  /* ================= step 4: editor ================= */
  var selectedScene = 0;
  var preview = { playing: false, raf: null, virtualStart: 0, virtualBase: 0, lastSceneIdx: -1, voicePending: false, voiceTimer: null };
  function previewTime() {
    var va = $('voiceAudio');
    /* timeline includes brand intro/outro cards; voice starts after intro */
    if (voiceBlob && va && va.src && !preview.voicePending) return (va.currentTime || 0) + introDur();
    if (preview.playing) return preview.virtualBase + (performance.now() - preview.virtualStart) / 1000;
    return preview.virtualBase || 0;
  }
  function previewCanvasSize() {
    var size = sizeFor(P ? P.format : '9:16', 720);
    var scale = 540 / Math.max(size[0], size[1]);
    return [Math.round(size[0] * scale), Math.round(size[1] * scale)];
  }
  function drawPreviewAt(t) {
    var cv = $('previewCanvas');
    if (!cv || !P) return;
    var size = previewCanvasSize();
    if (cv.width !== size[0] || cv.height !== size[1]) { cv.width = size[0]; cv.height = size[1]; }
    cv.style.maxWidth = (P35 && P35.isWide(P.format)) ? '640px' : '400px';
    drawFrame(cv.getContext('2d'), cv.width, cv.height, t,
      { safeZone: !!(P.safeZone && P.safeZone.on) });
    var total = totalWithBrand();
    $('timeLabel').textContent = fmtTime(t) + ' / ' + fmtTime(total);
    if (document.activeElement !== $('seekBar')) {
      $('seekBar').value = total > 0 ? Math.round(clamp(t / total, 0, 1) * 1000) : 0;
    }
    var cur = sceneAtTime(Math.max(0, t - introDur()));
    if (cur.index >= 0 && cur.index !== preview.lastSceneIdx) {
      preview.lastSceneIdx = cur.index;
      highlightSceneCard(cur.index);
      if (preview.playing) playSfxNow(sfxForScene(cur.scene));
    }
  }
  function highlightSceneCard(idx) {
    document.querySelectorAll('#sceneStrip .scenecard').forEach(function (c, i) {
      c.classList.toggle('active', i === idx);
    });
  }
  function stopPreview() {
    preview.playing = false;
    preview.voicePending = false;
    if (preview.voiceTimer) { clearTimeout(preview.voiceTimer); preview.voiceTimer = null; }
    if (preview.raf) cancelAnimationFrame(preview.raf);
    preview.raf = null;
    var va = $('voiceAudio');
    if (va && !va.paused) va.pause();
    var btn = $('btnPlayPause');
    if (btn) btn.textContent = '▶ চালান';
    stopMusicPreview();
  }
  function togglePreview() {
    if (!P || !P.scenes.length) {
      setStatus('editStatus', 'আগে স্টোরিবোর্ড বানান (৩ নম্বর ধাপ)।', 'err');
      return;
    }
    if (preview.playing) {
      preview.virtualBase = previewTime();
      stopPreview();
      drawPreviewAt(preview.virtualBase);
      return;
    }
    var total = totalWithBrand();
    var startAt = previewTime();
    if (startAt >= total - 0.05) startAt = 0;
    preview.playing = true;
    preview.lastSceneIdx = -1;
    $('btnPlayPause').textContent = '⏸ থামান';
    var va = $('voiceAudio');
    if (voiceBlob && va.src) {
      va.onended = function () {
        if (outroDur() && preview.playing) {
          /* keep the outro card playing on the virtual clock */
          preview.virtualBase = introDur() + totalDuration();
          preview.virtualStart = performance.now();
          preview.voicePending = true;
        } else { stopPreview(); drawPreviewAt(totalWithBrand()); }
      };
      if (startAt < introDur()) {
        preview.virtualBase = startAt;
        preview.virtualStart = performance.now();
        preview.voicePending = true;
        preview.voiceTimer = setTimeout(function () {
          preview.voicePending = false; preview.voiceTimer = null;
          va.currentTime = 0;
          va.play().catch(function () {});
        }, Math.max(0, (introDur() - startAt) * 1000));
      } else {
        preview.voicePending = false;
        va.currentTime = Math.max(0, startAt - introDur());
        va.play().catch(function () {});
      }
    } else {
      preview.virtualBase = startAt;
      preview.virtualStart = performance.now();
    }
    startMusicPreview(startAt);
    (function loop() {
      if (!preview.playing) return;
      var t = previewTime();
      if (t >= total) { stopPreview(); preview.virtualBase = total; drawPreviewAt(total); return; }
      drawPreviewAt(t);
      preview.raf = requestAnimationFrame(loop);
    })();
  }
  function seekPreview(t) {
    var total = totalWithBrand();
    t = clamp(t, 0, Math.max(0, total - 0.01));
    var va = $('voiceAudio');
    if (preview.voiceTimer) { clearTimeout(preview.voiceTimer); preview.voiceTimer = null; }
    preview.voicePending = false;
    if (voiceBlob && va.src) {
      va.currentTime = Math.max(0, t - introDur());
      if (preview.playing && t < introDur()) {
        va.pause();
        preview.voicePending = true;
        preview.voiceTimer = setTimeout(function () {
          preview.voicePending = false; preview.voiceTimer = null;
          va.currentTime = 0;
          va.play().catch(function () {});
        }, Math.max(0, (introDur() - t) * 1000));
      }
    }
    preview.virtualBase = t;
    preview.virtualStart = performance.now();
    preview.lastSceneIdx = -1;
    drawPreviewAt(t);
    var cur = sceneAtTime(Math.max(0, t - introDur()));
    if (cur.index >= 0) selectScene(cur.index, false);
  }
  function renderSceneStrip() {
    var strip = $('sceneStrip');
    if (!P || !P.scenes.length) {
      strip.innerHTML = '<p class="muted">এখনো দৃশ্য নেই — ৩ নম্বর ধাপে স্টোরিবোর্ড বানান।</p>';
      return;
    }
    var acc = 0;
    strip.innerHTML = P.scenes.map(function (sc, i) {
      var start = acc; acc += sc.duration || 0;
      return '<button type="button" class="scenecard' + (i === selectedScene ? ' active' : '') + '" data-scene="' + i + '">'
        + '<canvas width="256" height="160"></canvas>'
        + '<b>' + bnNum(i + 1) + '. ' + esc(sc.headline || sc.caption || 'দৃশ্য') + '</b>'
        + '<span>' + fmtTime(start) + ' · ' + bnNum((sc.duration || 0).toFixed(1)) + ' সে.</span></button>';
    }).join('');
    var acc2 = 0;
    strip.querySelectorAll('.scenecard').forEach(function (card, i) {
      var sc = P.scenes[i];
      var start = acc2; acc2 += sc.duration || 0;
      var cv = card.querySelector('canvas');
      var size = sizeFor(P.format, 720);
      var scale = Math.max(cv.width / size[0], cv.height / size[1]);
      var ctx = cv.getContext('2d');
      ctx.save();
      ctx.translate(cv.width / 2, cv.height / 2);
      ctx.scale(scale, scale);
      ctx.translate(-size[0] / 2, -size[1] / 2);
      drawFrame(ctx, size[0], size[1], start + Math.min(1.2, (sc.duration || 2) / 2), { noProgress: true, noTransition: true, brandPhase: false });
      ctx.restore();
      card.addEventListener('click', function () {
        selectScene(i, true);
        seekPreview(start + 0.01);
      });
    });
  }
  function sceneStartTime(idx) {
    var acc = 0;
    for (var i = 0; i < idx && i < P.scenes.length; i++) acc += P.scenes[i].duration || 0;
    return acc;
  }
  function selectScene(idx, scroll) {
    if (!P || !P.scenes.length) return;
    selectedScene = clamp(idx, 0, P.scenes.length - 1);
    var sc = P.scenes[selectedScene];
    highlightSceneCard(selectedScene);
    $('sceneMeta').textContent = 'দৃশ্য ' + bnNum(selectedScene + 1) + ' / ' + bnNum(P.scenes.length)
      + ' · শুরু ' + fmtTime(sceneStartTime(selectedScene));
    $('sceneStyleName').textContent = sceneStyleById(sc.style).label;
    $('sceneTypeSel').value = sc.type;
    $('sceneHeadline').value = sc.headline || '';
    $('sceneBody').value = sc.body || '';
    $('sceneCaption').value = sc.caption || '';
    $('sceneIconSel').value = sc.icon || 'none';
    if ($('sceneSfxSel')) $('sceneSfxSel').value = sc.sfx || 'auto';
    $('sceneDurInput').value = (sc.duration || 0).toFixed(1);
    $('sceneTimeText').textContent = 'সময়: ' + fmtTime(sceneStartTime(selectedScene)) + ' – '
      + fmtTime(sceneStartTime(selectedScene) + (sc.duration || 0))
      + ' · মোট ভিডিও ' + fmtTime(totalDuration())
      + (P.audioDur ? ' · ভয়েস ' + fmtTime(P.audioDur) : '');
    $('btnRemoveSceneImage').hidden = !sc.hasImage;
    $('sceneImageName').textContent = sc.hasImage ? (sc.imageName || 'ছবি বসানো আছে') : '';
    if (scroll) {
      var card = document.querySelectorAll('#sceneStrip .scenecard')[selectedScene];
      if (card) card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }
  function currentScene() { return P && P.scenes[selectedScene]; }
  function refreshEditorAfterSceneEdit() {
    renderSceneStrip();
    selectScene(selectedScene, false);
    drawPreviewAt(sceneStartTime(selectedScene) + Math.min(1.2, ((currentScene() || {}).duration || 2) / 2));
    autosaveSoon();
  }
  function cycleSceneStyle(dir) {
    var sc = currentScene(); if (!sc) return;
    var idx = SCENE_STYLES.findIndex(function (s) { return s.id === sc.style; });
    idx = (idx + dir + SCENE_STYLES.length) % SCENE_STYLES.length;
    sc.style = SCENE_STYLES[idx].id;
    $('sceneStyleName').textContent = SCENE_STYLES[idx].label;
    playSfxNow(SCENE_STYLES[idx].sfx);
    refreshEditorAfterSceneEdit();
  }
  function syncWholeUI() {
    if (!P) return;
    $('wholeStyleSel').innerHTML = STYLES.map(function (s) {
      return '<option value="' + s.id + '">' + esc(s.label) + ' — ' + esc(s.desc) + '</option>';
    }).join('');
    $('wholeStyleSel').value = P.styleId;
    $('wholeFontSel').value = P.theme.font;
    $('wholeThemeSel').value = P.theme.colorTheme;
    $('wholeBgSel').value = P.theme.bg;
    syncChips('wholeFormatChips', 'data-format', P.format);
    syncChips('wholeCharChips', 'data-char', P.character);
    syncChips('wholeAnimChips', 'data-anim', P.animType);
    var wc = P.wordCaption || {};
    if ($('wordCaptionOn')) $('wordCaptionOn').checked = wc.on !== false;
    if ($('wordCaptionPreset')) $('wordCaptionPreset').value = wc.preset || 'box';
    refreshP34UIs();
  }
  function syncMusicUI() {
    if (!P) return;
    $('musicList').innerHTML = MUSIC_MOODS.map(function (m) {
      return '<button type="button" class="musiccard' + (P.music.track === m.id ? ' selected' : '') + '" data-music="' + m.id + '">'
        + '<b>' + esc(m.label) + '</b><span>' + esc(m.desc) + '</span></button>';
    }).join('');
    $('musicList').querySelectorAll('[data-music]').forEach(function (card) {
      card.addEventListener('click', function () {
        var id = card.getAttribute('data-music');
        if (id === 'custom' && !musicBlob) {
          setStatus('musicStatus', 'আগে “নিজের মিউজিক আপলোড” দিয়ে ফাইল বসান।', 'err');
          return;
        }
        P.music.track = id;
        syncMusicUI();
        autosaveSoon();
        setStatus('musicStatus', '🎵 মিউজিক বাছাই হয়েছে: ' + card.querySelector('b').textContent, 'ok');
      });
    });
    $('musicVol').value = P.music.vol;
    $('musicVolLabel').textContent = bnNum(P.music.vol) + '%';
    $('sfxOn').checked = !!P.sfx.on;
    $('sfxVol').value = P.sfx.vol;
    $('sfxVolLabel').textContent = bnNum(P.sfx.vol) + '%';
    $('musicNameText').textContent = P.music.customName ? 'নিজের ফাইল: ' + P.music.customName : '';
  }
  /* music preview (editor play + standalone button) */
  var musicPreview = { src: null, gain: null, playing: false };
  function stopMusicPreview() {
    if (musicPreview.src) { try { musicPreview.src.stop(); } catch (e) {} musicPreview.src = null; }
    musicPreview.playing = false;
    var btn = $('btnMusicPreview');
    if (btn) btn.textContent = '▶ মিউজিক শুনুন';
  }
  function musicBufferFor(seconds) {
    if (!P || P.music.track === 'none') return Promise.resolve(null);
    if (P.music.track === 'custom') {
      if (!musicBlob) return Promise.resolve(null);
      return decodeAudio(musicBlob);
    }
    return renderMusicBuffer(P.music.track, Math.min(Math.max(seconds, 8), 65));
  }
  function startMusicPreview(offset) {
    stopMusicPreview();
    if (!P || P.music.track === 'none') return;
    musicBufferFor(totalDuration() + 1).then(function (buf) {
      if (!buf || !preview.playing) return;
      var ctx = sharedAudioCtx();
      var src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.playbackRate.value = P37B ? P37B.musicRate(P) : 1;
      var g = ctx.createGain();
      g.gain.value = (P.music.vol / 100) * 0.9;
      src.connect(g); g.connect(ctx.destination);
      src.start(0, offset % buf.duration);
      musicPreview.src = src; musicPreview.gain = g; musicPreview.playing = true;
    }).catch(function () {});
  }
  function toggleMusicPreview() {
    if (musicPreview.playing && !preview.playing) { stopMusicPreview(); return; }
    if (!P || P.music.track === 'none') {
      setStatus('musicStatus', 'আগে একটি মিউজিক বাছুন।', 'err');
      return;
    }
    setStatus('musicStatus', 'মিউজিক বাজছে… আবার চাপলে থামবে।', 'busy');
    musicBufferFor(16).then(function (buf) {
      if (!buf) throw new Error('মিউজিক তৈরি হয়নি।');
      stopMusicPreview();
      var ctx = sharedAudioCtx();
      var src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.playbackRate.value = P37B ? P37B.musicRate(P) : 1;
      var g = ctx.createGain();
      g.gain.value = (P.music.vol / 100) * 0.9;
      src.connect(g); g.connect(ctx.destination);
      src.start();
      musicPreview.src = src; musicPreview.gain = g; musicPreview.playing = true;
      $('btnMusicPreview').textContent = '⏹ মিউজিক থামান';
      setStatus('musicStatus', '▶ মিউজিক বাজছে — রেন্ডারে পুরো ভিডিও জুড়ে লুপ হবে।', 'ok');
    }).catch(function (e) {
      setStatus('musicStatus', '❌ ' + e.message, 'err');
    });
  }

  /* ================= Phase 37B adapter (features 3-10) ================= */
  var p37bUI = null;
  function p37bAdapter() {
    return {
      app: 'motionz',
      getProject: function () { return P; },
      save: function () { autosaveSoon(); },
      draw: function () { drawPreviewAt(previewTime()); },
      status: function (msg, kind) { setStatus('editStatus', msg, kind); },
      currentSceneIdx: function () {
        return P && P.scenes.length ? sceneAtTime(previewTime()).index : 0;
      },
      currentScene: function () {
        return P && P.scenes.length ? sceneAtTime(previewTime()).scene : null;
      },
      drawFrame: function (ctx, W, H, t) { drawFrame(ctx, W, H, t, { noProgress: true }); },
      drawTransparent: function (ctx, W, H, t) {
        if (!P || !P.scenes.length) return;
        var cur = sceneAtTime(Math.max(0, t - introDur()));
        drawSceneContent(ctx, W, H, cur.scene, cur.local, palette());
        if (P37B) P37B.drawSceneExtras(ctx, W, H, t, cur.scene, P, {});
        drawCaption(ctx, W, H, cur.scene, cur.local, palette());
      },
      duration: function () { return totalWithBrand(); },
      format: function () { return P.format; },
      name: function () { return safeFileName(P.name, 'motionz-video'); },
      alphaSize: function () { return sizeFor(P.format, '720'); },
      subtitleCues: subtitleCues,
      downloadThumb: function () { downloadThumbnail(); },
      canvasEl: function () { return $('previewCanvas'); },
      onMusicFilter: function (cat) {
        var moodOf = { 'shanto-pad': 'pad', 'hasir-pluck': 'pluck', 'utsahi': 'beat',
          'bhorer-alo': 'pad', 'gramer-bashi': 'flute', 'bachchader': 'pluck',
          'rohosso': 'dark' };
        document.querySelectorAll('#musicList .musiccard').forEach(function (card) {
          var id = card.getAttribute('data-music');
          var show = !cat || cat === 'all' || id === 'none' || id === 'custom'
            || moodOf[id] === cat;
          card.style.display = show ? '' : 'none';
        });
      },
      renderAt: function (fmt) {
        var size = sizeFor(fmt, '720');
        return recordVideo({
          W: size[0], H: size[1], duration: totalWithBrand(), fps: 30,
          onProgress: function () {}
        }).then(function (res) {
          return { blob: res.blob, ext: res.ext, W: size[0], H: size[1] };
        });
      },
      refreshHost: function () { syncWholeUI(); syncMusicUI(); drawPreviewAt(previewTime()); }
    };
  }
  function mountP37B() {
    if (!P37B || p37bUI || !$('p37bTools')) return;
    p37bUI = P37B.mountPanel($('p37bTools'), p37bAdapter());
  }
  /* ================= step 5: render ================= */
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
  var renderState = { running: false, cancelled: false };
  function recordVideo(opts) {
    var canvas = document.createElement('canvas');
    canvas.width = opts.W; canvas.height = opts.H;
    var ctx = canvas.getContext('2d');
    var duration = Math.max(1, opts.duration);
    var stream = canvas.captureStream(opts.fps || 30);
    var audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    var dest = audioCtx.createMediaStreamDestination();
    dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
    var startFns = [];
    var jobs = [];
    if (voiceBlob) {
      jobs.push(voiceBlob.arrayBuffer()
        .then(function (ab) { return audioCtx.decodeAudioData(ab); })
        .then(function (buf) {
          startFns.push(function (t0) {
            var src = audioCtx.createBufferSource(); src.buffer = buf;
            var g = audioCtx.createGain(); g.gain.value = 1;
            src.connect(g); g.connect(dest);
            src.start(t0 + introDur());
          });
        }));
    }
    if (P.music.track !== 'none') {
      var musicJob = P.music.track === 'custom' && musicBlob
        ? musicBlob.arrayBuffer().then(function (ab) { return audioCtx.decodeAudioData(ab); })
        : renderMusicBuffer(P.music.track, Math.min(duration + 1, 65));
      jobs.push(Promise.resolve(musicJob).then(function (buf) {
        if (!buf) return;
        startFns.push(function (t0) {
          var src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
            src.playbackRate.value = P37B ? P37B.musicRate(P) : 1;
          var g = audioCtx.createGain();
          g.gain.value = (P.music.vol / 100) * 0.9;
          src.connect(g); g.connect(dest);
          src.start(t0);
          src.stop(t0 + duration + 0.3);
        });
      }).catch(function () { /* music is optional; voice carries the video */ }));
    }
    /* Phase 35 (worker 2): a suspended AudioContext (autoplay policy)
       stalls the muxer and the recording comes out empty — resume
       first; if the browser still blocks audio, drop the audio track
       and say so honestly instead of producing an empty file. */
    var audioDropped = false;
    return Promise.all(jobs).then(function () {
      return Promise.race([audioCtx.resume().catch(function () {}),
        new Promise(function (rs) { setTimeout(rs, 800); })]);
    }).then(function () {
      if (audioCtx.state !== 'running') {
        audioDropped = true;
        stream.getAudioTracks().forEach(function (tr) { stream.removeTrack(tr); });
      }
      var mime = '';
      ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
        .forEach(function (m) {
          if (!mime && window.MediaRecorder && MediaRecorder.isTypeSupported(m)) mime = m;
        });
      if (!mime) throw new Error('এই ব্রাউজারে ভিডিও রেকর্ডিং চলে না (MediaRecorder নেই)।');
      var bitrate = Math.round(Math.max(10000000,
        Math.min(24000000, opts.W * opts.H * (opts.fps || 30) * 0.14)));
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var done = new Promise(function (resolve) { rec.onstop = resolve; });
      drawFrame(ctx, opts.W, opts.H, 0, {});
      rec.start(250);
      var t0 = audioCtx.currentTime + 0.06;
      startFns.forEach(function (fn) { fn(t0); });
      if (P.sfx.on) {
        var acc = 0;
        P.scenes.forEach(function (sc) {
          scheduleSfx(audioCtx, dest, sfxForScene(sc),
            t0 + introDur() + acc + 0.03,
            ((P37B ? P37B.sfxVolumeFor(P, sfxForScene(sc), P.sfx.vol) : P.sfx.vol) / 100) * 0.8);
          acc += sc.duration || 0;
        });
      }
      var startWall = performance.now() + 60;
      var framesDrawn = 0;
      return new Promise(function (resolve) {
        (function frame() {
          if (renderState.cancelled) { try { rec.stop(); } catch (e) {} resolve('cancelled'); return; }
          var t = (performance.now() - startWall) / 1000;
          framesDrawn++;
          if (opts.onProgress) opts.onProgress(clamp(Math.round(t / duration * 88), 0, 88));
          if (t >= duration && framesDrawn < 12) {
            /* throttled rAF guard: give the recorder real frames first */
            drawFrame(ctx, opts.W, opts.H, Math.max(0, duration - 0.01 - framesDrawn * 0.001), {});
            setTimeout(frame, 60);
            return;
          }
          if (t >= duration) {
            drawFrame(ctx, opts.W, opts.H, duration - 0.01, {});
            setTimeout(function () { try { rec.stop(); } catch (e) {} }, 150);
            resolve('done');
            return;
          }
          drawFrame(ctx, opts.W, opts.H, Math.max(0, t), {});
          requestAnimationFrame(frame);
        })();
      }).then(function (outcome) {
        return done.then(function () { return outcome; });
      }).then(function (outcome) {
        audioCtx.close().catch(function () {});
        if (outcome === 'cancelled') throw new Error('রেন্ডার বাতিল করা হয়েছে।');
        var raw = new Blob(chunks, { type: mime.split(';')[0] });
        if (!raw.size) throw new Error('রেকর্ডিং খালি এসেছে।');
        var rawExt = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        if (opts.onProgress) opts.onProgress(92);
        return transcodeToMp4(raw, opts.fps || 30).then(function (mp4) {
          if (opts.onProgress) opts.onProgress(100);
          return { blob: mp4, ext: 'mp4', note: 'আসল MP4 (H.264 + AAC)'
            + (audioDropped ? ' — ⚠️ ব্রাউজার অডিও ব্লক করায় ভিডিওটি নীরব হয়েছে; পেজে ক্লিক করে আবার রেন্ডার করলে ভয়েস/গান আসবে' : '') };
        }).catch(function (err) {
          if (opts.onProgress) opts.onProgress(100);
          return { blob: raw, ext: rawExt,
            note: 'MP4 রূপান্তর হয়নি (' + err.message + ') — তাই আসল ফরম্যাটেই দেওয়া হলো: ' + rawExt.toUpperCase()
              + (audioDropped ? ' — ⚠️ ব্রাউজার অডিও ব্লক করায় ভিডিওটি নীরব হয়েছে' : '') };
        });
      });
    });
  }
  function syncDownloadUI() {
    if (!P) return;
    document.querySelectorAll('#qualityGrid .qualitycard').forEach(function (c) {
      c.classList.toggle('selected', c.getAttribute('data-quality') === String(P.quality));
    });
    document.querySelectorAll('#fpsGrid .qualitycard').forEach(function (c) {
      c.classList.toggle('selected', c.getAttribute('data-fps') === String(P.fps || '30'));
    });
    var size = sizeFor(P.format, P.quality);
    $('downloadSummary').textContent = P.scenes.length
      ? '“' + (P.name || 'নামহীন ভিডিও') + '” · ' + bnNum(P.scenes.length) + 'টি দৃশ্য · দৈর্ঘ্য '
        + fmtTime(totalWithBrand()) + ' · আকার ' + P.format + ' (' + bnNum(size[0]) + '×' + bnNum(size[1]) + ', ' + bnNum(P.fps || '30') + 'fps)'
        + (voiceBlob ? ' · ভয়েসসহ' : ' · ⚠️ ভয়েস নেই — নীরব ভিডিও হবে')
        + (P.music.track !== 'none' ? ' · মিউজিকসহ' : '')
        + (P.sfx.on ? ' · SFXসহ' : '')
      : 'এখনো দৃশ্য তৈরি হয়নি — আগে ৩ নম্বর ধাপে স্টোরিবোর্ড বানান।';
  }
  function renderMainVideo() {
    if (!P || !P.scenes.length) {
      setStatus('renderStatus', 'আগে স্টোরিবোর্ড বানান (৩ নম্বর ধাপ)।', 'err');
      return;
    }
    if (renderState.running) return;
    stopPreview();
    renderState.running = true;
    renderState.cancelled = false;
    var btn = $('btnRender');
    btn.disabled = true;
    $('btnCancelRender').hidden = false;
    $('renderProgress').hidden = false;
    $('renderProgress').value = 0;
    $('btnDownloadVideo').hidden = true;
    var size = sizeFor(P.format, P.quality);
    var duration = totalWithBrand();
    setStatus('renderStatus', '🎬 রেন্ডার হচ্ছে… ' + bnNum(size[0]) + '×' + bnNum(size[1]) + ', '
      + bnNum(P.fps || '30') + 'fps, ' + fmtTime(duration)
      + ' — রিয়েল-টাইমে হবে, ট্যাবটা সামনে খোলা রাখুন।', 'busy');
    var attempt = function (sz) {
      return recordVideo({
        W: sz[0], H: sz[1], duration: duration, fps: parseInt(P.fps, 10) || 30,
        onProgress: function (pc) { $('renderProgress').value = pc; }
      });
    };
    attempt(size).catch(function (err) {
      /* one plain retry: capture can flake empty on busy devices */
      if (renderState.cancelled) throw err;
      return attempt(size);
    }).catch(function (err) {
      /* Phase 35 (worker 2): weak devices may record nothing at 1440p —
         retry once at 1080p and label it, never fail empty. */
      if (String(P.quality) !== '1440' || renderState.cancelled) throw err;
      var fb = sizeFor(P.format, '1080');
      setStatus('renderStatus', '⚠️ 1440p এই ডিভাইসে রেকর্ড হয়নি — 1080p (' + bnNum(fb[0])
        + '×' + bnNum(fb[1]) + ')-তে আবার বানানো হচ্ছে…', 'busy');
      return attempt(fb).then(function (result) {
        result.note = '1440p এই ডিভাইসে রেকর্ড হয়নি বলে 1080p-তে বানানো হয়েছে — ' + result.note;
        return result;
      });
    }).then(function (result) {
      renderState.running = false;
      btn.disabled = false;
      $('btnCancelRender').hidden = true;
      var name = safeFileName(P.name, 'motionz-video') + '.' + result.ext;
      var url = URL.createObjectURL(result.blob);
      var video = $('resultVideo');
      if (video.src) URL.revokeObjectURL(video.src);
      video.src = url;
      video.hidden = false;
      var dl = $('btnDownloadVideo');
      dl.href = url;
      dl.download = name;
      dl.hidden = false;
      dl.textContent = '⬇ ভিডিও ডাউনলোড করুন (' + result.ext.toUpperCase() + ', '
        + bnNum((result.blob.size / 1048576).toFixed(2)) + ' MB)';
      if (P37B) P37B.afterExport(p37bAdapter());
      setStatus('renderStatus', '✅ ভিডিও তৈরি — ' + result.note + '। উপরে দেখে নিয়ে ডাউনলোড করুন।', 'ok');
    }).catch(function (e) {
      renderState.running = false;
      btn.disabled = false;
      $('btnCancelRender').hidden = true;
      setStatus('renderStatus', '❌ রেন্ডার হয়নি: ' + e.message, 'err');
    });
  }
  function downloadThumbnail() {
    if (!P || !P.scenes.length) { setStatus('bonusStatus', 'আগে স্টোরিবোর্ড বানান।', 'err'); return; }
    var size = P.format === '16:9' ? [1280, 720] : P.format === '1:1' ? [1080, 1080]
      : P.format === '4:5' ? [1080, 1350] : P.format === '21:9' ? [2520, 1080] : [1080, 1920];
    var cv = document.createElement('canvas');
    cv.width = size[0]; cv.height = size[1];
    var ctx = cv.getContext('2d');
    var first = P.scenes[0];
    drawFrame(ctx, size[0], size[1], Math.min(1.4, (first.duration || 2) / 2), { noProgress: true, noTransition: true, brandPhase: false });
    cv.toBlob(function (blob) {
      if (!blob) { setStatus('bonusStatus', 'থাম্বনেইল বানানো যায়নি।', 'err'); return; }
      downloadBlob(blob, safeFileName(P.name, 'motionz') + '-thumbnail.png');
      setStatus('bonusStatus', '✅ থাম্বনেইল PNG ডাউনলোড হয়েছে (' + bnNum(size[0]) + '×' + bnNum(size[1]) + ')।', 'ok');
    }, 'image/png');
  }
  function downloadKit() {
    if (!P || !P.scenes.length) { setStatus('bonusStatus', 'আগে স্টোরিবোর্ড বানান।', 'err'); return; }
    var title = P.name || (P.scenes[0] && P.scenes[0].headline) || 'আমার ভিডিও';
    var lines = [
      'শিরোনাম (Title): ' + title,
      '',
      'বর্ণনা (Description):',
      (P.script || P.scenes.map(function (sc) { return sc.caption; }).filter(Boolean).join(' ')).slice(0, 900),
      '',
      'হ্যাশট্যাগ: #বাংলা #অ্যানিমেশন #ভিডিও #MunajatMotionZPro',
      '',
      'দৃশ্যের তালিকা:'
    ];
    var acc = 0;
    P.scenes.forEach(function (sc, i) {
      lines.push(fmtTime(acc) + ' — দৃশ্য ' + bnNum(i + 1) + ': ' + (sc.headline || sc.caption || ''));
      acc += sc.duration || 0;
    });
    lines.push('', '— Munajat MotionZ Pro দিয়ে তৈরি (সম্পূর্ণ ফ্রি)');
    downloadBlob(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
      safeFileName(P.name, 'motionz') + '-upload-kit.txt');
    setStatus('bonusStatus', '✅ আপলোড কিট .txt ডাউনলোড হয়েছে।', 'ok');
  }

  /* ================= wiring ================= */
  function chipGroup(containerId, attr, onPick) {
    var box = $(containerId);
    if (!box) return;
    box.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        if (!P) { P = newProject(); }
        onPick(c.getAttribute(attr));
        syncChips(containerId, attr, c.getAttribute(attr));
        autosaveSoon();
      });
    });
  }
  var voiceCleanupUI = null;
  var brandKitUIs = [];
  var frameToolsUI = null;
  function refreshP34UIs() {
    brandKitUIs.forEach(function (ui) { if (ui) ui.refresh(); });
    if (voiceCleanupUI) voiceCleanupUI.refresh();
    if (frameToolsUI) frameToolsUI.refresh();
  }
  var stylePickerUI = null;
  function mountP40StylePicker() {
    if (!P40 || stylePickerUI || !$('p40StylePicker')) return;
    stylePickerUI = P40.mountStylePicker($('p40StylePicker'), {
      get: function () { return P ? (P.visualStyle || '') : ''; },
      set: function (v) { if (P) P.visualStyle = P40.validStyle(v); },
      onChange: function () { autosaveSoon(); drawPreviewAt(previewTime()); }
    });
  }
  function mountP35UIs() {
    mountP40StylePicker();
    if (!P35 || frameToolsUI || !$('p35FrameTools')) return;
    frameToolsUI = P35.mountFrameTools($('p35FrameTools'), {
      getState: function () {
        if (!P) return { cinema: P35.normalizeCinema(null), safe: P35.normalizeSafe(null) };
        if (!P.cinema) P.cinema = P35.normalizeCinema(null);
        if (!P.safeZone) P.safeZone = P35.normalizeSafe(null);
        return { cinema: P.cinema, safe: P.safeZone };
      },
      onChange: function () { autosaveSoon(); drawPreviewAt(previewTime()); },
      onSnapshot: function () { return snapshotFrame(); }
    });
  }
  function mountP34UIs() {
    if (!P34) return;
    if ($('wordCaptionPreset') && !$('wordCaptionPreset').options.length) {
      $('wordCaptionPreset').innerHTML = P34.wordPresetOptions('box');
    }
    if (!voiceCleanupUI && $('voiceCleanupBox')) {
      voiceCleanupUI = P34.mountVoiceCleanup($('voiceCleanupBox'), {
        getBlob: function () { return voiceBlob; },
        setBlob: function (blob, label) { setVoiceBlob(blob, label || 'ক্লিনআপ করা ভয়েস'); }
      });
    }
    ['brandKitBox', 'brandKitBoxHome'].forEach(function (id) {
      var el = $(id);
      if (!el || el._p34mounted) return;
      el._p34mounted = true;
      brandKitUIs.push(P34.mountBrandKit(el, {
        getAppliedId: function () { return P ? (P.brandKitId || '') : ''; },
        setAppliedId: function (id) { if (P) { P.brandKitId = id; autosaveSoon(); } },
        onChange: function () {
          refreshP34UIs();
          drawPreviewAt(previewTime());
          renderSceneStrip();
        }
      }));
    });
  }
  function init() {
    P = newProject();
    mountP34UIs();
    mountP35UIs();
    mountP37B();
    ['wordCaptionOn', 'wordCaptionPreset'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('change', function () {
        if (!P) P = newProject();
        P.wordCaption = { on: $('wordCaptionOn').checked, preset: $('wordCaptionPreset').value };
        autosaveSoon(); drawPreviewAt(previewTime());
      });
    });
    [['btnDownloadSrt', 'srt'], ['btnDownloadVtt', 'vtt']].forEach(function (pair) {
      var b = $(pair[0]);
      if (!b) return;
      b.addEventListener('click', function () {
        var cues = subtitleCues();
        if (!cues.length) {
          setStatus('bonusStatus', 'আগে স্টোরিবোর্ড বানান — সাবটাইটেল দৃশ্যের ক্যাপশন থেকে আসে।', 'err');
          return;
        }
        P34.downloadSubtitles(cues, pair[1], safeFileName(P.name, 'motionz-video'));
        setStatus('bonusStatus', '✅ .' + pair[1] + ' সাবটাইটেল ডাউনলোড হয়েছে (' + bnNum(cues.length) + 'টি লাইন)।', 'ok');
      });
    });
    if ($('sceneSfxSel')) $('sceneSfxSel').innerHTML = SFX_KINDS.map(function (k) {
      return '<option value="' + k.id + '">' + k.label + '</option>';
    }).join('');
    $('sceneIconSel').innerHTML = Object.keys(ICON_LABELS).map(function (k) {
      return '<option value="' + k + '">' + esc(ICON_LABELS[k]) + '</option>';
    }).join('');

    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.addEventListener('click', function () {
        var step = b.getAttribute('data-step');
        if (step !== 'home' && !P) P = newProject();
        if ((step === 'edit' || step === 'download') && P && !P.scenes.length) {
          setStatus('globalStatus', 'আগে ১–৩ ধাপে ভয়েস ও স্টোরিবোর্ড বানান।', 'err');
        }
        showStep(step);
      });
    });
    $('btnNewProject').addEventListener('click', function () { startNewProject(false); });
    $('btnSampleProject').addEventListener('click', function () { startNewProject(true); });

    /* step 1 */
    $('projName').addEventListener('input', function () { P.name = $('projName').value; autosaveSoon(); });
    $('scriptText').addEventListener('input', function () {
      P.script = $('scriptText').value;
      updateScriptMeta(); refreshTele(); autosaveSoon();
    });
    var drop = $('audioDrop'), audioInput = $('audioInput');
    drop.addEventListener('click', function () { audioInput.click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); audioInput.click(); } });
    audioInput.addEventListener('change', function () {
      handleAudioFile(audioInput.files[0]);
      audioInput.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); });
    });
    drop.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleAudioFile(f);
    });
    $('btnPlayVoice').addEventListener('click', function () {
      var va = $('voiceAudio');
      if (!va.src) return;
      if (va.paused) {
        va.play().catch(function () {});
        $('btnPlayVoice').textContent = '⏸ থামান';
        (function tick() {
          if (va.paused) { $('btnPlayVoice').textContent = '▶ ভয়েস শুনুন'; drawWaveform(0); return; }
          drawWaveform(va.duration ? va.currentTime / va.duration : 0);
          requestAnimationFrame(tick);
        })();
      } else {
        va.pause();
        $('btnPlayVoice').textContent = '▶ ভয়েস শুনুন';
      }
    });
    $('btnRemoveVoice').addEventListener('click', function () {
      voiceBlob = null; wavePeaks = null;
      P.audioName = ''; P.audioDur = 0;
      $('voiceAudio').pause();
      $('voiceAudio').removeAttribute('src');
      $('audioInfo').hidden = true;
      blobDel(P.id + ':audio');
      autosave();
      setStatus('voiceStatus', 'ভয়েস সরানো হয়েছে।', 'ok');
    });
    $('ttsEngine').addEventListener('change', syncTtsKeyUI);
    $('btnLoadVoices').addEventListener('click', loadTtsVoices);
    $('btnSaveTtsKey').addEventListener('click', function () {
      var engine = $('ttsEngine').value;
      var key = $('ttsKeyInput').value.trim();
      if (!TTS_ENGINES[engine]) return;
      if (!key) { setStatus('ttsStatus', 'আগে key পেস্ট করুন।', 'err'); return; }
      TTS_ENGINES[engine].keySetter(key);
      $('ttsKeyInput').value = '';
      syncTtsKeyUI();
      setStatus('ttsStatus', '✅ key সংরক্ষিত হয়েছে (শুধু এই ব্রাউজারে)।', 'ok');
    });
    $('btnGenVoice').addEventListener('click', generateAiVoice);
    $('btnTelePrev').addEventListener('click', function () { tele.idx = Math.max(0, tele.idx - 1); refreshTele(); });
    $('btnTeleNext').addEventListener('click', function () { tele.idx = Math.min(tele.lines.length - 1, tele.idx + 1); refreshTele(); });
    $('btnTeleRec').addEventListener('click', toggleTeleRecord);
    $('btnTeleUse').addEventListener('click', function () {
      if (!tele.blob) return;
      var ext = (tele.blob.type.indexOf('mp4') >= 0 || tele.blob.type.indexOf('m4a') >= 0) ? '.m4a' : '.webm';
      setVoiceBlob(tele.blob, 'own-voice' + ext, 'teleStatus');
    });
    chipGroup('animChips', 'data-anim', function (v) { P.animType = v; syncChips('wholeAnimChips', 'data-anim', v); drawPreviewAt(previewTime()); });
    chipGroup('formatChips', 'data-format', function (v) { P.format = v; syncChips('wholeFormatChips', 'data-format', v); drawPreviewAt(previewTime()); renderSceneStrip(); });
    chipGroup('charChips', 'data-char', function (v) { P.character = v; syncChips('wholeCharChips', 'data-char', v); drawPreviewAt(previewTime()); });
    $('btnMakePrompt').addEventListener('click', function () {
      P.name = $('projName').value.trim();
      P.script = $('scriptText').value;
      if (!voiceBlob && !P.script.trim()) {
        setStatus('step1Status', 'আগে ভয়েস আপলোড করুন অথবা স্ক্রিপ্ট লিখুন — দুটোর অন্তত একটি লাগবে।', 'err');
        return;
      }
      $('promptText').textContent = buildPrompt();
      autosave();
      showStep('prompt');
      setStatus('promptStatus', voiceBlob
        ? '✅ প্রম্পট তৈরি। AI Studio-তে প্রম্পটের সঙ্গে একই ভয়েস ফাইলটি attach করতে ভুলবেন না।'
        : '✅ প্রম্পট তৈরি (ভয়েস ছাড়া — স্ক্রিপ্ট দিয়েই দৃশ্য হবে)।', 'ok');
    });

    /* step 2 */
    $('btnCopyPrompt').addEventListener('click', function () {
      if (!$('promptText').textContent.trim()) $('promptText').textContent = buildPrompt();
      copyText($('promptText').textContent, 'promptStatus');
    });
    $('btnOpenAiStudio').addEventListener('click', function () {
      if (!$('promptText').textContent.trim()) $('promptText').textContent = buildPrompt();
      copyText($('promptText').textContent, 'promptStatus');
      window.open('https://aistudio.google.com', '_blank', 'noopener');
      setStatus('promptStatus', '✅ প্রম্পট কপি হয়েছে ও AI Studio নতুন ট্যাবে খুলেছে। সেখানে পেস্ট করুন, ভয়েস ফাইল attach করুন, Run চাপুন।', 'ok');
    });
    $('btnRegenPrompt').addEventListener('click', function () {
      $('promptText').textContent = buildPrompt();
      setStatus('promptStatus', '↻ প্রম্পট নতুন করে বানানো হয়েছে।', 'ok');
    });
    $('btnGeminiDirect').addEventListener('click', geminiStoryboard);

    /* step 3 */
    $('btnPasteAnswer').addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (txt) {
          if (!txt.trim()) { setStatus('answerStatus', 'ক্লিপবোর্ড খালি — AI-এর উত্তর আগে কপি করুন।', 'err'); return; }
          $('answerText').value = txt;
          checkAnswer();
        }).catch(function () {
          setStatus('answerStatus', 'ক্লিপবোর্ড পড়ার অনুমতি মেলেনি — বাক্সে ক্লিক করে Ctrl+V / লং-প্রেস পেস্ট করুন।', 'err');
        });
      } else {
        setStatus('answerStatus', 'এই ব্রাউজারে অটো-পেস্ট চলে না — বাক্সে ক্লিক করে পেস্ট করুন।', 'err');
      }
    });
    $('btnCheckAnswer').addEventListener('click', checkAnswer);
    $('answerText').addEventListener('input', function () {
      parsedScenes = null;
      $('btnMakeStoryboard').disabled = true;
    });
    $('btnAutoScenes').addEventListener('click', function () {
      var script = ($('scriptText').value || P.script || '').trim();
      if (!script) {
        setStatus('autoStatus', 'অটো-সিনের জন্য স্ক্রিপ্ট লাগবে — ১ নম্বর ধাপে স্ক্রিপ্ট লিখুন।', 'err');
        return;
      }
      parsedScenes = autoScenesFromScript(script, P.audioDur);
      if (!parsedScenes.length) {
        setStatus('autoStatus', 'স্ক্রিপ্ট থেকে দৃশ্য বানানো যায়নি।', 'err');
        return;
      }
      var total = parsedScenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
      $('answerResult').innerHTML = '<div class="validbox ok"><span class="tick">✅</span> <b>অটো-সিন তৈরি!</b> '
        + bnNum(parsedScenes.length) + 'টি দৃশ্য, মোট ' + fmtTime(total)
        + (P.audioDur ? ' (ভয়েস ' + fmtTime(P.audioDur) + ')' : '') + '। এডিটরে সব বদলাতে পারবেন।</div>';
      $('btnMakeStoryboard').disabled = false;
      setStatus('autoStatus', '', '');
    });
    $('btnMakeStoryboard').addEventListener('click', function () {
      if (!parsedScenes || !parsedScenes.length) {
        if (!checkAnswer()) return;
      }
      P.scenes = parsedScenes;
      parsedScenes = null;
      styleUndoStack = [];
      $('btnUndoStyles').disabled = true;
      selectedScene = 0;
      preview.virtualBase = 0;
      autosave();
      syncWholeUI(); syncMusicUI(); renderSceneStrip(); selectScene(0, false);
      drawPreviewAt(0);
      showStep('edit');
      setStatus('editStatus', '🎬 স্টোরিবোর্ড তৈরি — ▶ চালান চেপে ভয়েসের সঙ্গে প্রিভিউ দেখুন, দৃশ্যে ক্লিক করে সাজান।', 'ok');
    });

    /* step 4 */
    $('btnPlayPause').addEventListener('click', togglePreview);
    $('seekBar').addEventListener('input', function () {
      var total = totalWithBrand();
      seekPreview(($('seekBar').value / 1000) * total);
    });
    $('btnStylePrev').addEventListener('click', function () { cycleSceneStyle(-1); });
    $('btnStyleNext').addEventListener('click', function () { cycleSceneStyle(1); });
    document.querySelectorAll('[data-edittab]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-edittab]').forEach(function (x) { x.classList.toggle('active', x === b); });
        document.querySelectorAll('[data-editpanel]').forEach(function (p) {
          p.hidden = p.getAttribute('data-editpanel') !== b.getAttribute('data-edittab');
        });
      });
    });
    function sceneField(id, key) {
      $(id).addEventListener('input', function () {
        var sc = currentScene(); if (!sc) return;
        sc[key] = $(id).value;
        renderSceneStrip(); selectScene(selectedScene, false);
        drawPreviewAt(sceneStartTime(selectedScene) + Math.min(1.2, (sc.duration || 2) / 2));
        autosaveSoon();
      });
    }
    sceneField('sceneHeadline', 'headline');
    sceneField('sceneBody', 'body');
    sceneField('sceneCaption', 'caption');
    $('sceneTypeSel').addEventListener('change', function () {
      var sc = currentScene(); if (!sc) return;
      sc.type = $('sceneTypeSel').value;
      refreshEditorAfterSceneEdit();
    });
    $('sceneIconSel').addEventListener('change', function () {
      var sc = currentScene(); if (!sc) return;
      sc.icon = $('sceneIconSel').value;
      refreshEditorAfterSceneEdit();
    });
    if ($('sceneSfxSel')) $('sceneSfxSel').addEventListener('change', function () {
      var sc = currentScene(); if (!sc) return;
      sc.sfx = $('sceneSfxSel').value;
      autosaveSoon();
      if (sc.sfx !== 'none') playSfxNow(sfxForScene(sc));
    });
    $('sceneDurInput').addEventListener('change', function () {
      var sc = currentScene(); if (!sc) return;
      sc.duration = clamp(parseFloat($('sceneDurInput').value) || sc.duration, 0.8, 120);
      refreshEditorAfterSceneEdit();
    });
    $('sceneImageInput').addEventListener('change', function () {
      var file = $('sceneImageInput').files[0];
      $('sceneImageInput').value = '';
      var sc = currentScene();
      if (!file || !sc) return;
      if (!/^image\//.test(file.type)) {
        setStatus('editStatus', '❌ এটি ছবির ফাইল নয়।', 'err');
        return;
      }
      blobToImage(file).then(function (img) {
        if (!img) { setStatus('editStatus', '❌ ছবিটি পড়া যায়নি।', 'err'); return; }
        imageCache[sc.id] = img;
        sc.hasImage = true;
        sc.imageName = file.name;
        if (sc.type === 'headline') sc.type = 'image';
        return blobPut(P.id + ':img:' + sc.id, file).catch(function () {});
      }).then(function () {
        refreshEditorAfterSceneEdit();
        setStatus('editStatus', '🖼 ছবি বসেছে এই দৃশ্যে।', 'ok');
      });
    });
    $('btnRemoveSceneImage').addEventListener('click', function () {
      var sc = currentScene(); if (!sc) return;
      sc.hasImage = false; sc.imageName = '';
      delete imageCache[sc.id];
      blobDel(P.id + ':img:' + sc.id);
      refreshEditorAfterSceneEdit();
    });
    $('btnRandomize').addEventListener('click', function () {
      if (!P.scenes.length) return;
      styleUndoStack.push(P.scenes.map(function (sc) { return sc.style; }));
      $('btnUndoStyles').disabled = false;
      P.scenes.forEach(function (sc) {
        var next;
        do { next = SCENE_STYLES[Math.floor(Math.random() * SCENE_STYLES.length)].id; }
        while (next === sc.style && SCENE_STYLES.length > 1);
        sc.style = next;
      });
      refreshEditorAfterSceneEdit();
      playSfxNow('pop');
      setStatus('editStatus', '🎲 সব দৃশ্যের স্টাইল বদলেছে — পছন্দ না হলে “আগেরটা” চাপুন।', 'ok');
    });
    $('btnUndoStyles').addEventListener('click', function () {
      var prev = styleUndoStack.pop();
      if (!prev) return;
      P.scenes.forEach(function (sc, i) { if (prev[i]) sc.style = prev[i]; });
      $('btnUndoStyles').disabled = !styleUndoStack.length;
      refreshEditorAfterSceneEdit();
      setStatus('editStatus', '↩ আগের স্টাইল ফিরে এসেছে।', 'ok');
    });
    $('wholeStyleSel').addEventListener('change', function () {
      P.styleId = $('wholeStyleSel').value;
      renderStyleGrid(); refreshEditorAfterSceneEdit();
    });
    $('wholeFontSel').addEventListener('change', function () {
      P.theme.font = $('wholeFontSel').value;
      refreshEditorAfterSceneEdit();
    });
    $('wholeThemeSel').addEventListener('change', function () {
      P.theme.colorTheme = $('wholeThemeSel').value;
      refreshEditorAfterSceneEdit();
    });
    $('wholeBgSel').addEventListener('change', function () {
      P.theme.bg = $('wholeBgSel').value;
      refreshEditorAfterSceneEdit();
    });
    chipGroup('wholeFormatChips', 'data-format', function (v) { P.format = v; syncChips('formatChips', 'data-format', v); renderSceneStrip(); drawPreviewAt(previewTime()); });
    chipGroup('wholeCharChips', 'data-char', function (v) { P.character = v; syncChips('charChips', 'data-char', v); drawPreviewAt(previewTime()); });
    chipGroup('wholeAnimChips', 'data-anim', function (v) { P.animType = v; syncChips('animChips', 'data-anim', v); drawPreviewAt(previewTime()); });
    $('btnMusicPreview').addEventListener('click', toggleMusicPreview);
    $('musicInput').addEventListener('change', function () {
      var file = $('musicInput').files[0];
      $('musicInput').value = '';
      if (!file) return;
      musicBlob = file;
      P.music.track = 'custom';
      P.music.customName = file.name;
      blobPut(P.id + ':music', file).catch(function () {});
      syncMusicUI();
      autosave();
      setStatus('musicStatus', '✅ নিজের মিউজিক বসেছে: ' + file.name + ' (লুপ হয়ে বাজবে)।', 'ok');
    });
    $('musicVol').addEventListener('input', function () {
      P.music.vol = parseInt($('musicVol').value, 10);
      $('musicVolLabel').textContent = bnNum(P.music.vol) + '%';
      if (musicPreview.gain) musicPreview.gain.gain.value = (P.music.vol / 100) * 0.9;
      autosaveSoon();
    });
    $('sfxOn').addEventListener('change', function () {
      P.sfx.on = $('sfxOn').checked;
      autosaveSoon();
      if (P.sfx.on) playSfxNow('ding');
    });
    $('sfxVol').addEventListener('input', function () {
      P.sfx.vol = parseInt($('sfxVol').value, 10);
      $('sfxVolLabel').textContent = bnNum(P.sfx.vol) + '%';
      autosaveSoon();
    });
    $('btnGoDownload').addEventListener('click', function () { showStep('download'); });

    /* step 5 */
    document.querySelectorAll('#qualityGrid .qualitycard').forEach(function (c) {
      c.addEventListener('click', function () {
        P.quality = c.getAttribute('data-quality');
        syncDownloadUI();
        autosaveSoon();
      });
    });
    document.querySelectorAll('#fpsGrid .qualitycard').forEach(function (c) {
      c.addEventListener('click', function () {
        P.fps = c.getAttribute('data-fps');
        syncDownloadUI();
        autosaveSoon();
      });
    });
    $('btnRender').addEventListener('click', renderMainVideo);
    $('btnCancelRender').addEventListener('click', function () { renderState.cancelled = true; });
    $('btnThumb').addEventListener('click', downloadThumbnail);
    $('btnKit').addEventListener('click', downloadKit);

    syncStep1UI(); syncWholeUI(); syncMusicUI();
    renderLibrary();
    showStep('home');
    /* Munajat Easy Motion handoff (?easy=1) + project deep link
       (?project=<id> from the combined shell's projects hub). */
    try {
      var params = new URLSearchParams(window.location.search);
      var projId = params.get('project');
      if (projId) {
        var found = readProjects().filter(function (x) { return x.id === projId; })[0];
        if (found) {
          P = Object.assign(newProject(), found);
          syncStep1UI(); syncWholeUI(); syncMusicUI(); renderStyleGrid();
          showStep('voice');
          setStatus('globalStatus', '✅ প্রজেক্ট খোলা হয়েছে: ' + (P.name || ''), 'ok');
        }
      } else if (params.get('easy') === '1') {
        var rawH = localStorage.getItem('munajat-easy-motion-handoff');
        var h = rawH ? JSON.parse(rawH) : null;
        if (h && h.type === 'ad' && h.prompt && (Date.now() - (h.ts || 0)) < 600000) {
          localStorage.removeItem('munajat-easy-motion-handoff');
          P = newProject();
          P.name = String(h.prompt).split('\n')[0].slice(0, 60);
          P.script = String(h.prompt);
          if (['9:16', '16:9', '1:1', '4:5'].indexOf(h.format) >= 0) P.format = h.format;
          if (h.style && h.style.baseMotionz) P.styleId = styleById(h.style.baseMotionz).id;
          if (h.style && h.style.font) P.theme.font = h.style.font;
          if (h.style && h.style.motion) P.easyMotion = h.style.motion;
          P.easyStyle = h.style || null;
          autosave(false);
          syncStep1UI(); syncWholeUI(); syncMusicUI(); renderStyleGrid();
          showStep('voice');
          setStatus('globalStatus', '✅ Munajat Easy Motion থেকে লেখা, মাপ ও স্টাইল বসেছে — এবার ভয়েস দিন।', 'ok');
        }
      }
    } catch (e) {}
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { renderStyleGrid(); drawPreviewAt(0); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* small test/debug surface (no secrets, no user data beyond this page) */
  window.MotionZPro = {
    version: 'phase32-part1',
    parseAiAnswer: parseAiAnswer,
    autoScenesFromScript: autoScenesFromScript,
    buildPrompt: function () { return buildPrompt(); },
    drawFrame: drawFrame,
    sizeFor: sizeFor, snapshotFrame: snapshotFrame, drawPreviewAt: drawPreviewAt,
    getProject: function () { return P; },
    subtitleCues: subtitleCues, totalWithBrand: totalWithBrand,
    getVoiceBlob: function () { return voiceBlob; },
    getP37BAdapter: p37bAdapter,
    showStep: showStep
  };
})();
