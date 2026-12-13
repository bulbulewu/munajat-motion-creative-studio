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
      script: '', splitMode: 'auto',
      cast: castFromNames(tpl.cast),
      scenes: [],
      voice: { source: '', engine: 'edge', voiceId: '' },
      music: { track: tpl.music, voiceVol: 100, musicVol: 25, duck: true },
      watermark: '', subtitles: true,
      render: { format: tpl.format, res: '1080', fps: '30' },
      thumb: { size: '1280x720', text: '' },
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
  function loadProjectData(id) {
    try {
      var raw = localStorage.getItem(LS_PREFIX + id);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var base = defaultProject(data.name, data.template);
      Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
      return data;
    } catch (e) { return null; }
  }
  function createProject(name, templateId, seed) {
    var proj = defaultProject(name, templateId);
    if (seed) {
      Object.keys(seed).forEach(function (k) { if (k !== 'id') proj[k] = clone(seed[k]); });
      proj.id = uid(); proj.created = Date.now(); proj.updated = Date.now();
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
    if (step === 'home') { renderProjectList(); updateStorageUsage(); }
    if (step === 'script') renderSceneSummary();
    if (step === 'scenes') { renderSceneList(); drawPreviewFrame(player.t); }
    if (step === 'voice') { refreshTele(); }
    if (step === 'export') drawThumb();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString('bn-BD') + ' ' + d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
  }
  function renderProjectList() {
    var idx = readIndex().slice().sort(function (a, b) { return b.updated - a.updated; });
    var box = $('projectList');
    if (!idx.length) { box.innerHTML = '<p class="muted">কোনো প্রজেক্ট নেই — উপরে টেমপ্লেট বেছে শুরু করুন।</p>'; return; }
    box.innerHTML = idx.map(function (m) {
      var tpl = templateById(m.template);
      return '<div class="proj-card"><div class="proj-head"><b>' + tpl.icon + ' ' + esc(m.name) + '</b>'
        + (P && P.id === m.id ? '<span class="pill ok">খোলা আছে</span>' : '')
        + '<span class="muted">' + esc(tpl.label) + ' · ' + esc(m.format || '9:16') + ' · '
        + bnNum(m.scenes || 0) + 'টি দৃশ্য · ' + fmtDate(m.updated) + '</span>'
        + '<span style="margin-left:auto"></span>'
        + '<button type="button" class="btn sm" data-proj-open="' + m.id + '">খুলুন</button>'
        + '<button type="button" class="btn ghost sm" data-proj-dup="' + m.id + '">কপি</button>'
        + '<button type="button" class="btn ghost sm" data-proj-rename="' + m.id + '">নাম বদলান</button>'
        + '<button type="button" class="btn ghost sm" data-proj-export="' + m.id + '">JSON</button>'
        + '<button type="button" class="btn red sm" data-proj-del="' + m.id + '">মুছুন</button>'
        + '</div></div>';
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
        var known = (P.cast || []).some(function (c) { return c.name === name || c.name.indexOf(name) >= 0 || name.indexOf(c.name) >= 0; });
        if (known || line.charAt(0) === '[') {
          items.push({ type: 'dialogue', speaker: name, text: mDlg[2].trim() });
          return;
        }
      }
      items.push({ type: 'narration', text: line });
    });
    return items;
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
      var base = (P.cast || []).filter(function (c) {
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
      ch.pose = 'stand';
      ch.x = names.length <= 1 ? 0.5 : 0.26 + (0.48 * i) / Math.max(1, Math.min(names.length, 4) - 1);
      ch.flip = i % 2 === 1;
      return ch;
    });
    var spoken = narration + ' ' + dialogue.map(function (d) { return d.text; }).join(' ');
    return {
      duration: Math.round(estimateDuration(spoken) * 2) / 2,
      set: setFromText(desc), timeOfDay: todFromText(desc), camera: 'zoom-in',
      characters: chars, dialogue: dialogue, narration: narration,
      subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1, captionBg: true, sfx: '',
      imageSource: 'canvas', imagePrompt: '', bgImage: '', imageNote: ''
    };
  }
  function scriptToScenes(script, mode) {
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
  function cleanAiScript(text) {
    return String(text || '').replace(/```(?:\w+)?/g, '').trim();
  }
  function buildScriptPrompt() {
    readTopicForm();
    var tpl = templateById(P.template);
    var castNames = P.cast.map(function (c) { return c.name; }).join(', ');
    return [
      'তুমি বাংলা ভিডিওর স্ক্রিপ্ট লেখক। নিচের টপিক দিয়ে একটি সম্পূর্ণ ভিডিওর স্ক্রিপ্ট লেখো।',
      '',
      'ভিডিওর ধরন (টেমপ্লেট): ' + tpl.label,
      'শিরোনাম: ' + (P.title || '(তুমি একটি আকর্ষণীয় শিরোনাম দাও)'),
      'টপিক/আইডিয়া: ' + (P.topic || 'পরিবার নিয়ে মজার ও শিক্ষণীয় একটি গল্প'),
      'ভিডিওর আকার: ' + P.format + ', লক্ষ্য দৈর্ঘ্য: প্রায় ' + P.length + ' সেকেন্ড',
      'স্ক্রিপ্টের ভাষা/উপভাষা: ' + dialectLabel(P.dialect) + ' (সংলাপ এই ভাষাতেই লিখবে)',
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
    $('styleSel').value = P.style || 'gram-bangla-2d';
    renderTemplates();
  }
  function applyScript(script, statusId) {
    P.script = cleanAiScript(script);
    $('scriptText').value = P.script;
    P.scenes = scriptToScenes(P.script, P.splitMode || 'auto');
    autosave();
    renderSceneSummary();
    voiceTextFromScript();
    refreshTele();
    setStatus(statusId, '✅ স্ক্রিপ্ট বসেছে — ' + bnNum(P.scenes.length) + 'টি দৃশ্যে ভাগ হয়েছে (মোট প্রায় '
      + bnNum(scenesTotal().toFixed(1)) + ' সেকেন্ড)। দৃশ্য ও চরিত্র ধাপে সাজান।', 'ok');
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
    return (P.scenes || []).map(function (sc, i) { return ENGINE.normalizeScene(sc, i); });
  }
  function scenesTotal() {
    return (P.scenes || []).reduce(function (s, sc) { return s + (sc.duration || 4); }, 0);
  }
  function outputSize(format, res) {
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
  function drawCaption(ctx, W, H, text) {
    if (!text) return;
    var fontSize = Math.min(W, H) * 0.045;
    ctx.font = '700 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > W * 0.88 && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    lines = lines.slice(0, 3);
    var lineH = fontSize * 1.35;
    var boxH = lines.length * lineH + fontSize * 0.7;
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(W * 0.04, H - boxH - H * 0.03, W * 0.92, boxH);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      ctx.fillText(l, W / 2, H - boxH - H * 0.03 + fontSize * 0.35 + lineH * (i + 0.5));
    });
  }
  function drawMagicFrame(ctx, W, H, t, opts) {
    opts = opts || {};
    if (!P.scenes.length) {
      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 ' + Math.round(Math.min(W, H) / 18) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('আগে স্ক্রিপ্ট থেকে দৃশ্য বানান', W / 2, H / 2);
      return;
    }
    var at = sceneAtTime(Math.min(t, scenesTotal() - 0.01));
    var raw = P.scenes[at.idx];
    var sc = ENGINE.normalizeScene(raw, at.idx);
    var img = raw.bgImage ? bgImageFor(raw) : null;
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
      sc.characters.forEach(function (ch) {
        ENGINE.drawCharacterAt(ctx, W, H, H * 0.88, ch, at.local);
      });
      ENGINE.applyLook(ctx, W, H, P.style);
      if (opts.subtitles !== false) {
        var cap = sc.captionText || sc.narration
          || (sc.dialogue[0] ? sc.dialogue[0].speaker + ': ' + sc.dialogue[0].text : '');
        drawCaption(ctx, W, H, cap);
      }
    } else {
      ENGINE.drawScene(ctx, W, H, sc, at.local,
        { subtitles: opts.subtitles !== false, look: P.style });
    }
    if (opts.watermark) {
      ctx.font = '700 ' + Math.round(Math.min(W, H) * 0.032) + 'px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(opts.watermark, W - 18, 14);
    }
  }
  function drawPreviewFrame(t) {
    var canvas = $('previewCanvas');
    var size = outputSize(P.format, '720');
    if (canvas.width !== size[0] || canvas.height !== size[1]) {
      canvas.width = size[0]; canvas.height = size[1];
      canvas.style.maxWidth = P.format === '16:9' ? '640px' : '400px';
    }
    drawMagicFrame(canvas.getContext('2d'), canvas.width, canvas.height, t,
      { subtitles: P.subtitles, watermark: P.watermark });
    var total = scenesTotal();
    $('playTime').textContent = bnNum(t.toFixed(1)) + ' / ' + bnNum(total.toFixed(1)) + ' সেকেন্ড';
    if (total > 0) $('scrub').value = Math.round(t / total * 1000);
  }
  function stopPlayer() {
    player.playing = false;
    cancelAnimationFrame(player.raf);
    var b = $('btnPlayPause');
    if (b) b.textContent = '▶ চালান';
  }
  function togglePlayer() {
    if (player.playing) { stopPlayer(); return; }
    if (!P.scenes.length) { setStatus('editStatus', 'আগে দৃশ্য বানান।', 'err'); return; }
    player.playing = true;
    $('btnPlayPause').textContent = '⏸ থামান';
    player.lastTs = performance.now();
    var total = scenesTotal();
    if (player.t >= total - 0.05) player.t = 0;
    (function frame(now) {
      if (!player.playing) return;
      player.t += (now - player.lastTs) / 1000;
      player.lastTs = now;
      if (player.t >= total) { player.t = total - 0.01; drawPreviewFrame(player.t); stopPlayer(); return; }
      drawPreviewFrame(player.t);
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
  var POSE_LABELS = { stand: 'দাঁড়ানো', sit: 'বসা', walk: 'হাঁটা', wave: 'হাত নাড়া', point: 'ইশারা' };
  var CAM_LABELS = { static: 'স্থির', 'zoom-in': 'জুম ইন', 'zoom-out': 'জুম আউট', 'pan-left': 'বামে প্যান', 'pan-right': 'ডানে প্যান' };
  var TOD_LABELS = { day: 'দিন', evening: 'সন্ধ্যা', night: 'রাত' };
  var IMG_SOURCES = [
    { id: 'canvas', label: '🎨 কার্টুন দৃশ্য (ডিফল্ট, ফ্রি)' },
    { id: 'gemini', label: '✨ Gemini ছবি — নিজের key (BYOK, ফ্রি টিয়ারের বাইরে চার্জ হতে পারে)' },
    { id: 'pollinations', label: '🌐 Pollinations — ফ্রি (চরিত্র একই নাও থাকতে পারে)' },
    { id: 'flow', label: '🎥 Google Flow — প্রম্পট কপি করে নিজে বানিয়ে আপলোড (API নেই)' },
    { id: 'artistly', label: '🖌 Artistly Premium (আপনার কেনা) — প্রম্পট + রেফারেন্স, আপলোড (API নেই)' }
  ];
  function outfitLabel(id) {
    var o = ENGINE.OUTFITS.filter(function (x) { return x.id === id; })[0];
    return o ? o.label : id;
  }
  function buildImagePrompt(sc) {
    var setLabel = (ENGINE.SETS.filter(function (s) { return s.id === sc.set; })[0] || {}).label || sc.set;
    var chars = (sc.characters || []).map(function (ch) {
      return ch.name + ' (' + outfitLabel(ch.outfit) + ', ' + (EXPR_LABELS[ch.expression] || ch.expression) + ')';
    }).join(', ');
    var spoken = sceneSpokenText(sc);
    return 'Warm 3D cartoon illustration, Bengali Muslim household, modest dress '
      + '(women in hijab / modest salwar kameez, men in panjabi and topi cap), '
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
    box.innerHTML = P.scenes.map(function (sc, i) {
      var dlgText = (sc.dialogue || []).map(function (d) { return d.speaker + ': ' + d.text; }).join('\n');
      var charRows = (sc.characters || []).map(function (ch, ci) {
        var archIdx = DATA.CHARACTERS.findIndex(function (c) { return c.name === ch.name; });
        return '<div class="minirow" style="margin-top:8px">'
          + '<div><label>চরিত্র (লাইব্রেরি থেকে)</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="archetype">'
          + DATA.CHARACTERS.map(function (c, ai) {
              return '<option value="' + ai + '"' + (ai === archIdx ? ' selected' : '') + '>'
                + esc(c.cat) + ' — ' + esc(c.name) + '</option>';
            }).join('')
          + (archIdx < 0 ? '<option value="-1" selected>' + esc(ch.name) + ' (নিজের)</option>' : '')
          + '</select></div>'
          + '<div><label>পোশাক</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="outfit">'
          + selectOptions(ENGINE.OUTFITS, ch.outfit) + '</select></div>'
          + '<div><label>মুখের ভাব</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="expression">'
          + selectOptions(ENGINE.EXPRESSIONS, ch.expression || 'neutral', function (e) { return EXPR_LABELS[e]; }) + '</select></div>'
          + '<div><label>ভঙ্গি</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="pose">'
          + selectOptions(ENGINE.POSES, ch.pose || 'stand', function (e) { return POSE_LABELS[e]; }) + '</select></div>'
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
        + selectOptions(ENGINE.SETS, sc.set) + '</select></div>'
        + '<div><label>সময়</label><select data-sc="' + i + '" data-field="timeOfDay">'
        + selectOptions(['day', 'evening', 'night'], sc.timeOfDay || 'day', function (e) { return TOD_LABELS[e]; }) + '</select></div>'
        + '<div><label>ক্যামেরা</label><select data-sc="' + i + '" data-field="camera">'
        + selectOptions(Object.keys(CAM_LABELS), sc.camera || 'zoom-in', function (e) { return CAM_LABELS[e]; }) + '</select></div>'
        + '<div><label>দৈর্ঘ্য (সেকেন্ড)</label><input type="number" min="1" max="30" step="0.5" value="'
        + (sc.duration || 4) + '" data-sc="' + i + '" data-field="duration"></div>'
        + '</div>'
        + charRows
        + '<div class="btnrow"><button type="button" class="btn ghost sm" data-scene-char-add="' + i + '">➕ এই দৃশ্যে চরিত্র যোগ করুন</button></div>'
        + '<label>সংলাপ (প্রতি লাইনে: নাম: কথা)</label>'
        + '<textarea rows="2" data-sc="' + i + '" data-field="dialogue">' + esc(dlgText) + '</textarea>'
        + '<label>কথকের বর্ণনা (সাবটাইটেল)</label>'
        + '<input type="text" value="' + esc(sc.narration || '') + '" data-sc="' + i + '" data-field="narration">'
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
        + '<div class="status" id="imgStatus-' + i + '">' + esc(sc.imageNote || '') + '</div>'
        + '</div>';
    }).join('');
  }
  function downscaleImageToDataUrl(blob, maxDim) {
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
          cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cw, chh);
          cx.drawImage(im, 0, 0, cw, chh);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL('image/jpeg', 0.85));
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
      'ভাষা/উপভাষা: ' + dialectLabel(P.dialect),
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
    var wantAudio = opts.voiceBlob || (opts.musicId && opts.musicId !== 'none');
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
              src.start();
            });
          }));
      }
      if (opts.musicId && opts.musicId !== 'none') {
        jobs.push(renderMusicBuffer(opts.musicId, Math.min(duration + 1, 65)).then(function (buf) {
          if (!buf) return;
          startFns.push(function () {
            var src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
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
      prep = Promise.all(jobs);
    }
    return prep.then(function () {
      var mime = '';
      ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
        .forEach(function (m) {
          if (!mime && window.MediaRecorder && MediaRecorder.isTypeSupported(m)) mime = m;
        });
      if (!mime) throw new Error('এই ব্রাউজারে ভিডিও রেকর্ডিং চলে না (MediaRecorder নেই)।');
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var done = new Promise(function (resolve) { rec.onstop = resolve; });
      opts.draw(ctx, 0);
      rec.start(250);
      startFns.forEach(function (fn) { fn(); });
      var t0 = performance.now();
      return new Promise(function (resolve) {
        (function frame(now) {
          var t = (now - t0) / 1000;
          if (opts.onProgress) opts.onProgress(Math.min(100, Math.round(t / duration * 100)));
          if (t >= duration) {
            opts.draw(ctx, duration - 0.01);
            setTimeout(function () { rec.stop(); }, 120);
            resolve();
            return;
          }
          opts.draw(ctx, t);
          requestAnimationFrame(frame);
        })(t0);
      }).then(function () { return done; }).then(function () {
        if (audioCtx) audioCtx.close().catch(function () {});
        var raw = new Blob(chunks, { type: mime.split(';')[0] });
        if (!raw.size) throw new Error('রেকর্ডিং খালি এসেছে।');
        var rawExt = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        if (opts.onProgress) opts.onProgress(100);
        return transcodeToMp4(raw, opts.fps).then(function (mp4) {
          return { blob: mp4, ext: 'mp4', note: 'আসল MP4 (H.264 + AAC)' };
        }).catch(function (err) {
          return { blob: raw, ext: rawExt,
            note: 'MP4 রূপান্তর হয়নি (' + err.message + ') — তাই আসল ফরম্যাটেই দেওয়া হলো: ' + rawExt.toUpperCase() };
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
    P.subtitles = $('renderSubtitles').checked;
    P.format = P.render.format;
    saveProject(true);
    /* preload bg images so every frame can paint them */
    var preloads = P.scenes.filter(function (sc) { return sc.bgImage; }).map(function (sc) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = resolve; img.onerror = resolve;
        img.src = sc.bgImage;
        bgImageCache[sc.bgImage.slice(0, 64) + sc.bgImage.length] = img;
      });
    });
    var prep = Promise.all(preloads).then(function () {
      return voiceBlob ? audioDurationOf(voiceBlob) : 0;
    });
    prep.then(function (audioDur) {
      var total = scenesTotal();
      var scale = 1;
      if (audioDur > 1 && Math.abs(audioDur - total) > 0.5) scale = audioDur / total;
      var savedDurations = P.scenes.map(function (sc) { return sc.duration; });
      if (scale !== 1) P.scenes.forEach(function (sc) { sc.duration = Math.max(0.8, sc.duration * scale); });
      total = scenesTotal();
      var size = outputSize(P.render.format, P.render.res);
      setStatus('renderStatus', 'রেন্ডার হচ্ছে… ' + bnNum(total.toFixed(1))
        + ' সেকেন্ডের ভিডিও রিয়েল-টাইমে বানানো হচ্ছে (' + size[0] + '×' + size[1] + ')।', 'busy');
      var canvas = document.createElement('canvas');
      return recordVideo({
        canvas: canvas, W: size[0], H: size[1], duration: total,
        fps: parseInt(P.render.fps, 10) || 30,
        draw: function (ctx, t) {
          drawMagicFrame(ctx, size[0], size[1], t,
            { subtitles: P.subtitles, watermark: P.watermark });
        },
        voiceBlob: voiceBlob, musicId: P.music.track,
        voiceVol: P.music.voiceVol, musicVol: P.music.musicVol, duck: P.music.duck,
        onProgress: function (pc) { $('renderProgress').value = pc; }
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
      setStatus('renderStatus', '✅ ভিডিও তৈরি ও ডাউনলোড হয়েছে — ' + result.note
        + ' (' + (result.blob.size / 1048576).toFixed(2) + ' MB)।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('renderStatus', '❌ রেন্ডার ব্যর্থ: ' + e.message, 'err');
    });
  }

  /* ================= thumbnail + upload kit ================= */
  function drawThumb() {
    if (!P) return;
    P.thumb.size = $('thumbSize').value;
    P.thumb.text = $('thumbText').value;
    var parts = (P.thumb.size || '1280x720').split('x');
    var W = parseInt(parts[0], 10), H = parseInt(parts[1], 10);
    var canvas = $('thumbCanvas');
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext('2d');
    if (P.scenes.length) {
      var keepFormat = P.format;
      drawMagicFrame(ctx, W, H, Math.min(1, (P.scenes[0].duration || 4) / 2), { subtitles: false });
      P.format = keepFormat;
    } else {
      var grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#7c3aed'); grad.addColorStop(1, '#0d9488');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    }
    var title = P.thumb.text || P.title || P.name || 'ম্যাজিক ভিডিও';
    var u = Math.min(W, H) / 720;
    var fontSize = Math.max(34, 84 * u);
    ctx.font = '800 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var words = title.split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > W * 0.9 && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    lines = lines.slice(0, 2);
    var grad2 = ctx.createLinearGradient(0, H * 0.6, 0, H);
    grad2.addColorStop(0, 'rgba(2,6,23,0)');
    grad2.addColorStop(1, 'rgba(2,6,23,0.9)');
    ctx.fillStyle = grad2;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      var y = H - (lines.length - i) * fontSize * 1.25 - H * 0.04;
      ctx.lineWidth = fontSize * 0.16;
      ctx.strokeStyle = 'rgba(2,6,23,0.9)';
      ctx.lineJoin = 'round';
      ctx.strokeText(l, W / 2, y);
      ctx.fillStyle = '#fde047';
      ctx.fillText(l, W / 2, y);
    });
    autosave();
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

  /* ================= refresh + events ================= */
  function refreshAll() {
    if (!P) return;
    writeTopicForm();
    renderProjectList();
    $('scriptText').value = P.script || '';
    $('splitMode').value = P.splitMode || 'auto';
    renderSceneSummary();
    /* voice */
    $('bgmSelect').value = P.music.track || 'shanto-pad';
    $('voiceVol').value = P.music.voiceVol;
    $('musicVol').value = P.music.musicVol;
    $('voiceVolVal').textContent = bnNum(P.music.voiceVol);
    $('musicVolVal').textContent = bnNum(P.music.musicVol);
    $('ducking').checked = P.music.duck !== false;
    voiceTextFromScript();
    tele.takes = {}; tele.idx = 0;
    refreshTele();
    if (!voiceBlob) { $('voiceAudio').hidden = true; }
    /* export */
    $('renderFormat').value = P.render.format || P.format;
    $('renderRes').value = P.render.res || '1080';
    $('renderFps').value = P.render.fps || '30';
    $('watermarkText').value = P.watermark || '';
    $('renderSubtitles').checked = P.subtitles !== false;
    $('thumbSize').value = P.thumb.size || '1280x720';
    $('thumbText').value = P.thumb.text || '';
    $('kitTitle').value = P.kit.title || '';
    $('kitDesc').value = P.kit.desc || '';
    $('kitTags').value = P.kit.tags || '';
    $('kitCaption').value = P.kit.caption || '';
    $('btnUndoEdit').disabled = !undoStack.length;
    player.t = 0;
    if (currentStep === 'scenes') { renderSceneList(); drawPreviewFrame(0); }
    if (currentStep === 'export') drawThumb();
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
    }).join('');
    $('edgeVoice').innerHTML = TTS.EDGE_PRESETS.map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.label) + '</option>';
    }).join('');
    $('geminiVoice').innerHTML = TTS.GEMINI_VOICES.map(function (v) {
      return '<option value="' + v.id + '">' + esc(v.label) + '</option>';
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
    if (!P.script && !P.scenes.length) P.cast = castFromNames(tpl.cast);
    autosave();
    refreshAll();
    setStatus('topicStatus', '✅ “' + tpl.label + '” টেমপ্লেট বসেছে — আকার ' + tpl.format
      + ', দৈর্ঘ্য ~' + bnNum(tpl.length) + ' সেকেন্ড। টপিক লিখে পরের ধাপে যান।', 'ok');
  }

  function wireEvents() {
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
        var base = defaultProject(data.name || 'ইমপোর্ট করা প্রজেক্ট', data.template);
        Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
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

    /* topic */
    ['projTitle', 'topicText', 'formatSel', 'lengthSel', 'dialectSel', 'styleSel'].forEach(function (id) {
      $(id).addEventListener('input', function () { readTopicForm(); autosave(); });
      $(id).addEventListener('change', function () { readTopicForm(); autosave(); });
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
    $('btnSplitScenes').addEventListener('click', function () {
      P.script = $('scriptText').value;
      if (!P.script.trim()) { setStatus('scriptStatus', 'স্ক্রিপ্ট খালি — আগে লিখুন বা AI দিয়ে বানান।', 'err'); return; }
      P.splitMode = $('splitMode').value;
      P.scenes = scriptToScenes(P.script, P.splitMode);
      autosave();
      renderSceneSummary();
      voiceTextFromScript(); refreshTele();
      setStatus('scriptStatus', '✅ ' + bnNum(P.scenes.length) + 'টি দৃশ্যে ভাগ হয়েছে — মোট প্রায় '
        + bnNum(scenesTotal().toFixed(1)) + ' সেকেন্ড (লক্ষ্য ' + bnNum(P.length) + ' সেকেন্ড)।', 'ok');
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
      player.t = scenesTotal() * ($('scrub').value / 1000);
      drawPreviewFrame(player.t);
    });
    function addScene() {
      var tpl = templateById(P.template);
      P.scenes.push({
        duration: 4, set: tpl.set, timeOfDay: 'day', camera: 'zoom-in',
        characters: (P.cast || []).slice(0, 2).map(function (c, i) {
          var ch = clone(c); ch.expression = 'neutral'; ch.pose = 'stand';
          ch.x = i === 0 ? 0.32 : 0.68; ch.flip = i === 1;
          return ch;
        }),
        dialogue: [], narration: '', subtitle: true, captionText: '',
        captionColor: '#ffffff', captionSize: 1, captionBg: true, sfx: '',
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
          var ai = parseInt(el.value, 10);
          if (ai >= 0 && DATA.CHARACTERS[ai]) {
            var keep = { expression: ch.expression, pose: ch.pose, x: ch.x, flip: ch.flip };
            sc.characters[parseInt(ci, 10)] = Object.assign(clone(DATA.CHARACTERS[ai]), keep);
          }
        } else {
          ch[field] = el.value;
        }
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
      if (up) swap(parseInt(up.getAttribute('data-scene-up'), 10), parseInt(up.getAttribute('data-scene-up'), 10) - 1);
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
      } else if (imgRemove) {
        var ri = parseInt(imgRemove.getAttribute('data-img-remove'), 10);
        P.scenes[ri].bgImage = '';
        P.scenes[ri].imageNote = '';
        autosave(); renderSceneList(); drawPreviewFrame(player.t);
        setStatus('imgStatus-' + ri, 'ছবি সরানো হয়েছে — কার্টুন দৃশ্য ফিরেছে।', 'ok');
      }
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
      setVoiceBlob(file, 'আপলোড করা ফাইল: ' + file.name);
      setStatus('voiceStatus', '✅ অডিও ফাইল বসেছে: ' + file.name, 'ok');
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
    $('btnRender').addEventListener('click', renderMainVideo);
    ['renderFormat', 'renderRes', 'renderFps', 'watermarkText', 'renderSubtitles'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        P.render = { format: $('renderFormat').value, res: $('renderRes').value, fps: $('renderFps').value };
        P.watermark = $('watermarkText').value.trim();
        P.subtitles = $('renderSubtitles').checked;
        autosave();
      });
    });
    ['thumbSize', 'thumbText'].forEach(function (id) {
      $(id).addEventListener('input', drawThumb);
      $(id).addEventListener('change', drawThumb);
    });
    $('btnThumbDraw').addEventListener('click', function () {
      drawThumb();
      setStatus('thumbStatus', 'থাম্বনেইল আবার আঁকা হয়েছে।', 'ok');
    });
    $('btnThumbDownload').addEventListener('click', function () {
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
})();
