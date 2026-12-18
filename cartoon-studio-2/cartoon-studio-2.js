/* ============================================================================
   Munajat Cartoon Studio 2 — 5-step Bangla cartoon wizard (Phase 27)
   Original code for this app. Reuses:
     - ../cartoon-studio/cartoon-engine.js (parametric cartoon engine)
     - ../js/tts.js (voice engines + BYOK key store + failover)
     - ../ai-video-maker/vendor/ffmpeg/ (self-hosted ffmpeg.wasm MP4 export)
   Projects live in localStorage; voice audio blobs in IndexedDB.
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
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ================= project store (localStorage) ================= */
  var LS_INDEX = 'munajat-cs2-projects';
  var LS_PREFIX = 'munajat-cs2-project-';
  var LS_CURRENT = 'munajat-cs2-current';
  var LS_MYCHARS = 'munajat-cs2-my-characters';

  function readIndex() {
    try { return JSON.parse(localStorage.getItem(LS_INDEX) || '[]'); } catch (e) { return []; }
  }
  function writeIndex(idx) { localStorage.setItem(LS_INDEX, JSON.stringify(idx)); }

  function defaultProject(name) {
    return {
      id: uid(), name: name || 'নতুন কার্টুন ভিডিও',
      created: Date.now(), updated: Date.now(),
      title: '', style: 'gram-bangla-2d', visualStyle: '', format: '9:16', length: 45,
      dialect: 'sohoj-bangla', idea: '', script: '',
      cast: [
        { name: 'রফিক', outfit: 'panjabi-topi', age: 'adult', skinKey: 'medium', hair: 'short', beard: false, glasses: false, cap: false, kind: 'human', color: '#0d9488', scale: 1 },
        { name: 'শিউলি', outfit: 'hijab', age: 'adult', skinKey: 'medium', hair: 'long', beard: false, glasses: false, cap: false, kind: 'human', color: '#db2777', scale: 1 },
        { name: 'টুনটুন', outfit: 'tshirt-pants', age: 'child', skinKey: 'medium', hair: 'short', beard: false, glasses: false, cap: false, kind: 'human', color: '#f59e0b', scale: 0.68 }
      ],
      scenes: [],
      voice: { source: '', engine: 'edge', voiceId: '' },
      music: { track: 'shanto-pad', voiceVol: 100, musicVol: 25, duck: true },
      watermark: '', subtitles: true,
      wordCaption: { on: true, preset: 'karaoke' }, brandKitId: '',
      /* Phase 35: cinema overlays (preview+render) + safe-zone (preview only) */
      cinema: { letterbox: false, grain: false, vignette: false, leak: false, intensity: 60 },
      safeZone: { on: false, platform: 'reels' },
      /* Phase 36: layers/alignment/split/audio state (old projects gain defaults on load) */
      p36: P36 ? P36.defaultP36() : {},
      p37b: P37B ? P37B.defaults() : {},
      render: { format: '9:16', res: '1080', fps: '30' },
      thumb: { size: '1280x720', bgMode: 'scene', bgColor: '#7c3aed', sceneIdx: 0,
        text1: '', text2: '', highlight: '', template: 'bold-bottom',
        fontScale: 100, textColor: '#fde047', outlineColor: '#020617', shadow: true, chars: [] },
      seo: { platform: 'youtube', lang: 'bangla', title: '', desc: '', tags: '' },
      motion: { lines: '', anim: 'pop', bg: 'violet-teal', format: '9:16',
        font: "'Hind Siliguri', sans-serif", duration: 0, logo: '', music: 'hasir-pluck' },
      promo: { headline: '', price: '', offer: '', layout: 'zoom', format: '9:16', music: 'utsahi', voiceText: '' }
    };
  }

  var P = null;            /* current project */
  var voiceBlob = null;    /* current narration audio (Blob) */
  var saveTimer = null;

  function saveProject(silent) {
    if (!P) return true;
    P.updated = Date.now();
    try {
      localStorage.setItem(LS_PREFIX + P.id, JSON.stringify(P));
      var idx = readIndex();
      var meta = { id: P.id, name: P.name, created: P.created, updated: P.updated,
        scenes: P.scenes.length, format: P.format };
      var found = false;
      idx = idx.map(function (m) { if (m.id === P.id) { found = true; return meta; } return m; });
      if (!found) idx.unshift(meta);
      writeIndex(idx);
      localStorage.setItem(LS_CURRENT, P.id);
      updateStorageUsage();
      return true;
    } catch (e) {
      if (!silent) setStatus('globalStatus', '⚠️ সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে। পুরনো প্রজেক্ট মুছে বা JSON ব্যাকআপ নিয়ে জায়গা খালি করুন।', 'err');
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
      var base = defaultProject(data.name);
      Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
      if (!data.wordCaption || typeof data.wordCaption !== 'object') data.wordCaption = base.wordCaption;
      if (P36) P36.normalizeProject(data);
    if (P37B) P37B.normalizeProject(data);
      ['cinema', 'safeZone'].forEach(function (k) {
        if (!data[k] || typeof data[k] !== 'object') data[k] = base[k];
        else Object.keys(base[k]).forEach(function (sub) {
          if (data[k][sub] === undefined) data[k][sub] = base[k][sub];
        });
      });
      return data;
    } catch (e) { return null; }
  }
  function createProject(name, seed) {
    var proj = defaultProject(name);
    if (seed) {
      Object.keys(seed).forEach(function (k) { if (k !== 'id') proj[k] = clone(seed[k]); });
      proj.id = uid(); proj.created = Date.now(); proj.updated = Date.now();
    }
    P = proj;
    voiceBlob = null;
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
      else { createProject('নতুন কার্টুন ভিডিও'); }
    } else {
      renderProjectList(); updateStorageUsage();
    }
  }

  function updateStorageUsage() {
    var bytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('munajat-cs2') === 0) bytes += (localStorage.getItem(k) || '').length * 2;
      }
    } catch (e) {}
    var mb = bytes / 1048576;
    var pct = Math.min(100, mb / 5 * 100); /* ~5MB typical localStorage quota */
    var fill = $('storageFill'), txt = $('storageText');
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (txt) txt.textContent = 'কার্টুন স্টুডিও ২-এর প্রজেক্ট: প্রায় ' + bnNum(mb.toFixed(2))
      + ' MB (ব্রাউজারের সীমা সাধারণত ~৫ MB)। ভয়েস অডিও আলাদা IndexedDB-তে থাকে।';
  }

  /* ================= IndexedDB for voice blobs ================= */
  var idbPromise = null;
  function idb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open('munajat-cartoon-studio-2', 1);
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
    if (P) {
      P.voice.source = sourceLabel || '';
      if (blob) idbPut('voice-' + P.id, blob); else idbDelete('voice-' + P.id);
      autosave();
    }
    var audio = $('voiceAudio');
    if (blob) {
      if (audio.src) URL.revokeObjectURL(audio.src);
      audio.src = URL.createObjectURL(blob);
      audio.hidden = false;
    } else {
      audio.hidden = true;
      audio.removeAttribute('src');
    }
    if (typeof voiceCleanupUI !== 'undefined' && voiceCleanupUI) voiceCleanupUI.refresh();
  }
  function loadVoiceBlob() {
    if (!P) return;
    var pid = P.id;
    idbGet('voice-' + pid).then(function (blob) {
      if (blob && P && P.id === pid) {
        voiceBlob = blob;
        var audio = $('voiceAudio');
        if (audio.src) URL.revokeObjectURL(audio.src);
        audio.src = URL.createObjectURL(blob);
        audio.hidden = false;
        setStatus('voiceStatus', 'সংরক্ষিত ভয়েস লোড হয়েছে (' + (P.voice.source || 'আগের') + ')।', 'ok');
        if (typeof voiceCleanupUI !== 'undefined' && voiceCleanupUI) voiceCleanupUI.refresh();
      }
    });
  }


  /* ================= Phase 36 adapter + mounts ================= */
  var P36_STEP_ORDER = ['home', 'characters', 'story', 'voice', 'edit', 'render', 'thumbseo', 'motion'];
  var p36UIs = {};
  var p36AdapterObj = null;
  function p36Status(msg, kind) {
    var ids = { home: 'globalStatus', characters: 'charStatus', story: 'scriptStatus',
      voice: 'voiceStatus', edit: 'editStatus', render: 'renderStatus',
      thumbseo: 'thumbStatus', motion: 'motionStatus' };
    setStatus(ids[currentStep] || 'globalStatus', msg, kind);
  }
  function p36CurrentSceneIdx() {
    if (!P || !P.scenes.length) return 0;
    var t = Math.max(0, player.t - introDur()), acc = 0;
    for (var i = 0; i < P.scenes.length; i++) {
      acc += P.scenes[i].duration || 4;
      if (t < acc) return i;
    }
    return P.scenes.length - 1;
  }
  function p36Adapter() {
    if (p36AdapterObj) return p36AdapterObj;
    p36AdapterObj = {
      app: 'cs2',
      getProject: function () { return P; },
      save: function () { autosave(); },
      rerenderScenes: function () { renderSceneList(); drawEditFrame(player.t); refreshP36UIs(); },
      draw: function () { drawEditFrame(player.t); },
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
      currentSceneIdx: p36CurrentSceneIdx,
      addToCast: function (ch) {
        var c = normalizeCastChar(clone(ch));
        var i = P.cast.findIndex(function (x) { return x.name === c.name; });
        if (i >= 0) P.cast[i] = c; else P.cast.push(c);
        autosave(); renderCast();
        setStatus('charStatus', '✅ “' + c.name + '” কাস্টে যোগ হয়েছে।', 'ok');
        return true;
      },
      addToScene: function (ch) {
        if (!P.scenes.length) {
          setStatus('charStatus', 'আগে দৃশ্য বানান, তারপর চরিত্র দৃশ্যে যোগ করুন।', 'err');
          return false;
        }
        var sc = P.scenes[p36CurrentSceneIdx()];
        if ((sc.characters || []).length >= 5) {
          setStatus('charStatus', 'এক দৃশ্যে সর্বোচ্চ ৫টি চরিত্র।', 'err');
          return false;
        }
        var c = normalizeCastChar(clone(ch));
        c.expression = 'neutral'; c.action = 'idle'; c.pose = 'stand';
        c.position = c.position || 'stand';
        c.x = 0.2 + sc.characters.length * 0.16;
        sc.characters.push(c);
        autosave(); renderSceneList(); drawEditFrame(player.t);
        setStatus('charStatus', '✅ “' + c.name + '” বর্তমান দৃশ্যে যোগ হয়েছে।', 'ok');
        return true;
      },
      setCustChar: function (ch) {
        setCustChar(ch);
        $('custName').scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
      canvasEl: function () { return $('editCanvas'); },
      listEl: function () { return $('sceneList'); },
      cardEl: function () { return $('sceneList').closest('.card'); },
      renderAnchorEl: function () { return $('btnRender'); },
      gotoPreview: function () { gotoStep('edit'); },
      doRender: function () { renderMainVideo(); },
      onVoiceReady: function () {
        refreshP36UIs();
        gotoStep('edit');
        setStatus('editStatus', '✅ ভয়েস তৈরি — প্রিভিউ চালিয়ে দেখুন, তারপর Render ধাপে যান।', 'ok');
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
    var done = {
      characters: P.cast.length > 0,
      story: P.scenes.length > 0,
      voice: !!voiceBlob,
      edit: !!(P.p36 && P.p36.previewed)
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
    if ($('scriptText')) P36.attachDrop($('scriptText'), function (text) {
      $('scriptText').value = P36.cleanAiAnswer(text);
      readStoryForm(); autosave(); refreshP36UIs();
      setStatus('scriptStatus', '✅ ফাইল থেকে স্ক্রিপ্ট নেওয়া হয়েছে — যাচাই করে দৃশ্য বানান।', 'ok');
    });
  }

  /* Phase 37: series/cast/episode builder (shared with Magic Studio) */
  var p37SeriesUI = null;
  function mountP37Series() {
    if (!P37 || p37SeriesUI || !$('p37SeriesTools')) return;
    p37SeriesUI = P37.mountSeriesUI($('p37SeriesTools'), {
      app: 'cs2',
      status: function (msg, kind) { setStatus('globalStatus', msg, kind); },
      createEpisode: function (seed) {
        var proj = createProject(seed.name, seed);
        if (!proj) throw new Error('প্রজেক্ট তৈরি হয়নি — স্টোরেজ ভরে গেছে হতে পারে।');
        gotoStep('edit');
        return proj.id;
      }
    });
  }

  /* ================= navigation ================= */
  var currentStep = 'home';
  function gotoStep(step) {
    currentStep = step;
    document.querySelectorAll('[data-panel]').forEach(function (el) {
      el.hidden = el.getAttribute('data-panel') !== step;
    });
    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-step') === step);
    });
    if (step !== 'edit') stopPlayer();
    if (step === 'edit') { renderSceneList(); drawEditFrame(player.t); }
    if (step === 'thumbseo') { refreshThumbSceneOptions(); drawThumb(); renderThumbCharGrid(); }
    if (step === 'characters') { renderCast(); }
    if (step === 'home') { renderProjectList(); updateStorageUsage(); refreshP34UIs(); }
    if (step === 'voice' && voiceCleanupUI) voiceCleanupUI.refresh();
    if (step === 'render') refreshP34UIs();
    refreshP36UIs();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= home: projects + ready stories ================= */
  function fmtDate(ts) {
    try { return new Date(ts).toLocaleDateString('bn-BD'); } catch (e) { return ''; }
  }
  function renderProjectList() {
    var idx = readIndex().slice().sort(function (a, b) { return b.updated - a.updated; });
    var box = $('projectList');
    if (!idx.length) { box.innerHTML = '<p class="muted">কোনো প্রজেক্ট নেই। উপরে থেকে নতুন ভিডিও শুরু করুন।</p>'; return; }
    box.innerHTML = idx.map(function (m) {
      var isCur = P && P.id === m.id;
      return '<div class="proj-card"><div class="proj-head"><b>' + esc(m.name) + '</b>'
        + (isCur ? '<span class="pill ok">খোলা আছে</span>' : '')
        + '<span class="muted">' + esc(m.format || '9:16') + ' · ' + bnNum(m.scenes || 0) + 'টি দৃশ্য · '
        + esc(fmtDate(m.updated)) + '</span></div>'
        + '<div class="btnrow">'
        + '<button type="button" class="btn sm" data-proj-open="' + m.id + '">খুলুন</button>'
        + '<button type="button" class="btn ghost sm" data-proj-dup="' + m.id + '">কপি করুন</button>'
        + '<button type="button" class="btn ghost sm" data-proj-rename="' + m.id + '">নাম বদলান</button>'
        + '<button type="button" class="btn ghost sm" data-proj-export="' + m.id + '">⬇ JSON ব্যাকআপ</button>'
        + '<button type="button" class="btn red sm" data-proj-del="' + m.id + '">মুছুন</button>'
        + '</div></div>';
    }).join('');
  }
  function renderReadyStories() {
    $('readyStoryList').innerHTML = DATA.STORIES.map(function (st) {
      return '<div class="story-card"><div class="proj-head"><b>' + esc(st.title) + '</b>'
        + '<span class="pill idle">' + esc(st.cat) + '</span>'
        + '<span class="muted">' + esc(st.format) + ' · প্রায় ' + bnNum(st.length) + ' সেকেন্ড · '
        + bnNum(st.cast.length) + 'টি চরিত্র</span></div>'
        + '<div class="btnrow"><button type="button" class="btn sm" data-story="' + st.id + '">📖 এই গল্প দিয়ে শুরু করুন</button></div></div>';
    }).join('');
  }
  function loadReadyStory(st, targetStep) {
    var proj = createProject(st.title, {
      name: st.title, title: st.title, style: st.style, format: st.format,
      length: st.length, dialect: st.dialect, script: st.script,
      cast: st.cast.map(normalizeCastChar),
      idea: ''
    });
    if (!proj) return;
    proj.scenes = scriptToScenes(st.script, proj);
    proj.render.format = st.format;
    proj.thumb.text1 = st.title;
    saveProject(true);
    refreshAll();
    if (targetStep === 'voice') {
      /* Home example remake: scenes + teleprompter lines are ready, land
         on Voice so the user can self-record or pick an AI voice. */
      voiceTextFromScript();
      refreshTele();
      gotoStep('voice');
      setStatus('voiceStatus', '✅ “' + st.title + '” নতুন প্রজেক্ট হিসেবে তৈরি — '
        + bnNum(proj.scenes.length) + 'টি দৃশ্য ও টেলিপ্রম্পটারের লাইন তৈরি। '
        + 'নিজের গলায় লাইন ধরে রেকর্ড করুন, অথবা উপরে AI ভয়েস বেছে বানান।', 'ok');
    } else {
      gotoStep('story');
    }
    setStatus('scriptStatus', '✅ রেডি গল্প লোড হয়েছে — ' + bnNum(proj.scenes.length)
      + 'টি দৃশ্য তৈরি। চাইলে স্ক্রিপ্ট বদলে আবার দৃশ্য বানান।', 'ok');
    return proj;
  }

  /* ================= deep links from Home (Phase 31) =================
     ?action=new|own-story|characters|ready|promo
     ?story=<id>&voice=1  (example remake into a NEW project)
     ?project=<id>        (open existing project)
     ?step=<panel>        (allowlisted panel)
     Params are stripped after handling so a refresh never creates a
     duplicate project. Runs after init's normal open-current flow. */
  function stripDeepLinkParams(keys) {
    try {
      var u = new URL(window.location.href);
      keys.forEach(function (k) { u.searchParams.delete(k); });
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  function handleDeepLink() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    var action = params.get('action');
    var storyId = params.get('story');
    var projectId = params.get('project');
    var step = params.get('step');
    if (!action && !storyId && !projectId && !step) return;
    stripDeepLinkParams(['action', 'story', 'voice', 'project', 'step']);
    var STEPS = ['home', 'characters', 'story', 'voice', 'edit', 'render', 'thumbseo', 'motion'];
    if (storyId) {
      var st = DATA.STORIES.filter(function (x) { return x.id === storyId; })[0];
      if (st) { loadReadyStory(st, params.get('voice') === '1' ? 'voice' : 'story'); return; }
      gotoStep('home');
      setStatus('globalStatus', '⚠️ ওই উদাহরণ গল্পটি পাওয়া যায়নি — রেডি গল্পের তালিকা থেকে বাছুন।', 'err');
      return;
    }
    if (projectId) {
      if (/^[A-Za-z0-9_-]+$/.test(projectId) && loadProjectData(projectId)) {
        if (P && P.id === projectId) { gotoStep('characters'); }
        else if (openProject(projectId)) { gotoStep('characters'); }
        setStatus('globalStatus', '✅ প্রজেক্ট খোলা হয়েছে: ' + (P ? P.name : ''), 'ok');
      } else {
        gotoStep('home');
        setStatus('globalStatus', '⚠️ প্রজেক্টটি পাওয়া যায়নি — হয়তো মুছে ফেলা হয়েছে।', 'err');
      }
      return;
    }
    if (action === 'new') {
      if (createProject('নতুন কার্টুন ভিডিও')) gotoStep('characters');
    } else if (action === 'own-story') {
      if (createProject('আমার গল্প')) {
        gotoStep('story');
        setTimeout(function () { $('scriptText').focus(); }, 60);
      }
    } else if (action === 'characters') {
      gotoStep('characters'); /* current project from init — no new project */
    } else if (action === 'ready') {
      gotoStep('home');
      setTimeout(function () {
        $('readyStoriesCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 380);
    } else if (action === 'promo') {
      gotoStep('motion');
      setTimeout(function () {
        var card = $('promoCard') || $('promoHeadline');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 380);
    } else if (!action && step && STEPS.indexOf(step) !== -1) {
      gotoStep(step);
    } else {
      /* Unknown action/step: say so in Bangla instead of silently
         landing on Home (QA Phase 31). */
      gotoStep('home');
      setStatus('globalStatus', '⚠️ ওই লিংকটি বোঝা যায়নি — হোম থেকে আবার বাছুন।', 'err');
    }
  }
  function normalizeCastChar(c) {
    c = c || {};
    var out = {
      name: c.name || 'চরিত্র', outfit: c.outfit || 'panjabi-topi',
      age: c.age || 'adult', skinKey: c.skinKey || c.skin || 'medium',
      hair: c.hair || 'short', beard: !!c.beard, glasses: !!c.glasses, cap: !!c.cap,
      kind: c.kind || 'human', color: c.color || '#0d9488',
      scale: typeof c.scale === 'number' ? c.scale : (c.age === 'child' ? 0.68 : 1)
    };
    /* Phase 35 builder depth; old saved characters gain safe defaults */
    if (P35) Object.assign(out, P35.charExtras(c));
    /* Phase 36: age stage / position / hand item / role accessories */
    if (c.ageStage != null) out.ageStage = c.ageStage;
    if (c.position) out.position = c.position;
    if (c.handItem) out.handItem = c.handItem;
    out.accessories = Object.assign({}, out.accessories || {},
      Array.isArray(c.accessories) ? {} : (c.accessories || {}));
    /* Phase 37 series character extras (species/build/walk/dialect/...) */
    if (P37) Object.assign(out, P37.charExtras(c));
    /* Phase 40 character-art fields — applied last because Phase 35/37
       validate against smaller legacy lists (hair 10, builds 3, ...). */
    if (P40) Object.assign(out, P40.charExtras(c));
    else if (c.ageGroup) out.ageGroup = c.ageGroup;
    /* Phase 41 library metadata */
    if (c.gender) out.gender = c.gender;
    if (c.tags) out.tags = c.tags;
    return out;
  }

  /* ================= characters ================= */
  var selectedCat = 'পরিবার';
  var custChar = null; /* character being customized */
  var SKIN_ORDER = ['light', 'medium', 'warm', 'deep'];
  var SKIN_LABELS = { light: 'ফর্সা', medium: 'মাঝারি', warm: 'শ্যামলা', deep: 'গাঢ়' };

  function combinationCount() {
    /* honest factors of what the customize panel can actually produce
       (Phase 40 catalogues straight from the engine) */
    return {
      archetypes: DATA.CHARACTERS.length,
      folders: DATA.CATEGORIES.length,
      skins: ENGINE.SKIN_TONE_OPTIONS.length,
      outfits: P40 ? P40.outfits().length : ENGINE.OUTFITS.length,
      ageGroups: P40 ? P40.ageGroups().length : 0,
      hairs: ENGINE.HAIR_STYLE_OPTIONS.length,
      faces: ENGINE.FACE_SHAPES.length, eyes: ENGINE.EYE_STYLES.length,
      noses: ENGINE.NOSE_STYLES.length, mouths: ENGINE.MOUTH_STYLES.length,
      brows: ENGINE.BROW_STYLES.length, beards: ENGINE.BEARD_STYLES.length,
      headwear: ENGINE.HEADWEAR_STYLES.length,
      patterns: ENGINE.PATTERNS.length, glasses: ENGINE.GLASSES_STYLES.length,
      builds: ENGINE.BUILDS.length, heights: ENGINE.HEIGHTS.length,
      proportions: ENGINE.PROPORTIONS.length,
      accessories: P40 ? P40.accessoryOptions().length : ENGINE.ACCESSORY_OPTIONS.length,
      styles: P40 ? P40.visualStyles().length : ENGINE.VISUAL_STYLES.length
    };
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
  function renderCharCats() {
    $('charCatChips').innerHTML = DATA.CATEGORIES.map(function (cat) {
      var n = DATA.CHARACTERS.filter(function (c) { return c.cat === cat; }).length;
      return '<button type="button" class="catchip' + (cat === selectedCat ? ' active' : '')
        + '" data-cat="' + esc(cat) + '">' + esc(cat) + ' (' + bnNum(n) + ')</button>';
    }).join('');
  }
  var charSearchText = '';
  function charMatches(ch, q) {
    if (!q) return true;
    var hay = (ch.name + ' ' + ch.cat + ' ' + (ch.tags || '') + ' '
      + (P40 ? P40.outfitLabel(ch.outfit) : ch.outfit) + ' '
      + (ch.ageGroup && P40 ? P40.ageGroupLabel(ch.ageGroup) : '')).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (w) {
      return !w || hay.indexOf(w) >= 0;
    });
  }
  function renderCharGrid() {
    var q = charSearchText.trim();
    var chars = DATA.CHARACTERS.filter(function (c) {
      return q ? charMatches(c, q) : c.cat === selectedCat;
    });
    var grid = $('charGrid');
    grid.innerHTML = chars.length ? chars.map(function (ch) {
      return charCellHtml(ch, 'data-char', DATA.CHARACTERS.indexOf(ch));
    }).join('')
      : '<p class="muted">“' + esc(q) + '” দিয়ে কোনো চরিত্র পাওয়া যায়নি — '
        + 'যেমন লিখুন: বেবি, লুঙ্গি, রিকশা, জেলে, হিজাব, আধুনিক, বয়স্ক।</p>';
    paintCharCells(grid, chars);
    var note = $('charSearchNote');
    if (note) note.textContent = q
      ? '🔎 “' + q + '” — সব ফোল্ডার মিলিয়ে ' + bnNum(chars.length) + 'টি চরিত্র পাওয়া গেছে।'
      : '';
  }
  function myCharacters() {
    try { return JSON.parse(localStorage.getItem(LS_MYCHARS) || '[]'); } catch (e) { return []; }
  }
  function saveMyCharacters(list) { localStorage.setItem(LS_MYCHARS, JSON.stringify(list)); }
  function renderMyChars() {
    var list = myCharacters();
    var grid = $('myCharGrid');
    if (!list.length) {
      grid.innerHTML = '<p class="muted">এখনো কোনো চরিত্র সংরক্ষণ করা হয়নি। উপরে কাস্টমাইজ করে “আমার চরিত্রে সংরক্ষণ” চাপুন।</p>';
      return;
    }
    grid.innerHTML = list.map(function (ch, i) {
      return '<div class="charcell" data-mychar="' + i + '" role="button" tabindex="0">'
        + '<canvas width="192" height="240"></canvas><span class="nm">' + esc(ch.name) + '</span>'
        + '<button type="button" class="btn red sm" data-mychar-del="' + i + '" style="margin-top:4px">মুছুন</button></div>';
    }).join('');
    paintCharCells(grid, list);
  }
  function renderCast() {
    var row = $('castRow');
    if (!P || !P.cast.length) {
      row.innerHTML = '<p class="muted">কাস্ট খালি — লাইব্রেরি থেকে চরিত্র বেছে যোগ করুন।</p>';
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
    custChar = normalizeCastChar(clone(ch));
    syncCustControls();
    if (builderExtrasUI) builderExtrasUI.refresh();
    drawCustPreview();
  }
  function renderCustSwatches() {
    $('custSkin').innerHTML = ENGINE.SKIN_TONE_OPTIONS.map(function (o) {
      return '<button type="button" class="swatch' + (custChar.skinKey === o.id ? ' selected' : '')
        + '" data-skin="' + o.id + '" title="' + esc(o.label) + '" aria-label="'
        + esc(o.label) + '" style="background:' + o.hex + '"></button>';
    }).join('');
    $('custColor').innerHTML = ENGINE.PALETTE.map(function (c) {
      return '<button type="button" class="swatch' + (custChar.color === c ? ' selected' : '')
        + '" data-color="' + c + '" style="background:' + c + '"></button>';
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
    /* Phase 36: explicit age stage carries its own scale in the engine */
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
    $('charPreviewName').textContent = ch.name;
  }

  /* ================= script: check + parse ================= */
  var SET_KEYWORDS = [
    [/হাসপাতাল/, 'hospital'], [/ল্যাব|গবেষণা/, 'lab'], [/মসজিদ/, 'mosque-exterior'],
    [/স্কুল|ক্লাস/, 'school'], [/চায়ের দোকান|চা দোকান/, 'tea-stall'],
    [/বাজার|দোকানপাট/, 'market'], [/নদী/, 'river'], [/বন|জঙ্গল/, 'forest'],
    [/প্রাসাদ|রাজবাড়ি/, 'palace'], [/মাঠ|ধানক্ষেত|ক্ষেত/, 'field'],
    [/শহর|রাস্তা|অফিস/, 'city-street'], [/রাতের গ্রাম/, 'night'],
    [/উঠান|বাড়ির সামনে|বাড়ির বাইরে/, 'village-home-exterior'],
    [/ঘর|ভেতর|রান্নাঘর|শোবার/, 'village-home-interior']
  ];
  function setFromText(text) {
    for (var i = 0; i < SET_KEYWORDS.length; i++) {
      if (SET_KEYWORDS[i][0].test(text)) return SET_KEYWORDS[i][1];
    }
    return 'village-home-interior';
  }
  function todFromText(text) {
    if (/রাত|মধ্যরাত|ভোররাত/.test(text)) return 'night';
    if (/সন্ধ্যা|বিকেল|গোধূলি/.test(text)) return 'evening';
    return 'day';
  }
  function parseScriptLines(script) {
    var lines = String(script || '').split(/\r?\n/);
    var items = [];
    lines.forEach(function (raw, i) {
      var line = raw.trim();
      if (!line) return;
      var mScene = line.match(/^\[\s*দৃশ্য\s*[:：]\s*(.*?)\s*\]\s*(.*)$/);
      var mChar = line.match(/^\[\s*চরিত্র\s*[:：]\s*(.*?)\s*\]\s*(.*)$/);
      if (mScene) items.push({ type: 'scene', desc: mScene[1], rest: mScene[2], lineNo: i + 1 });
      else if (mChar) items.push({ type: 'dialogue', speaker: mChar[1], text: mChar[2], lineNo: i + 1 });
      else items.push({ type: 'narration', text: line, lineNo: i + 1 });
    });
    return items;
  }
  function checkScript(script, proj) {
    var items = parseScriptLines(script);
    var errors = [], warnings = [];
    if (!String(script || '').trim()) {
      errors.push('স্ক্রিপ্ট খালি — আগে গল্প লিখুন বা AI দিয়ে বানান।');
      return { errors: errors, warnings: warnings, items: items };
    }
    /* Phase 36: scene-first plan / plain "রাফি বলল" / JSON plan are valid */
    if (P36) {
      try {
        var parsed = P36.parseStory(script, {
          cast: proj ? proj.cast : [], myChars: myCharacters(),
          length: proj ? proj.length : 0
        });
        var pDlg = parsed.reduce(function (n, sc) { return n + (sc.dialogue || []).length; }, 0);
        if (!pDlg) warnings.push('কোনো সংলাপ পাওয়া যায়নি — "রাফি বলল, ..." বা "রাফি: ..." বা [চরিত্র: নাম] সংলাপ এভাবে লিখলে ভিডিও জীবন্ত হবে।');
        if (parsed.length > 40) warnings.push('দৃশ্য অনেক বেশি (' + bnNum(parsed.length) + 'টি) — রেন্ডারে সময় বেশি লাগবে।');
        return { errors: errors, warnings: warnings, items: items,
          sceneCount: parsed.length, dlgCount: pDlg };
      } catch (e) { /* fall through to the classic checker */ }
    }
    var sceneCount = items.filter(function (i) { return i.type === 'scene'; }).length;
    var dlgCount = items.filter(function (i) { return i.type === 'dialogue'; }).length;
    if (!sceneCount) errors.push('কোনো [দৃশ্য: ...] লাইন নেই — প্রতিটি দৃশ্য এভাবে শুরু করুন: [দৃশ্য: গ্রামের ঘরের ভেতর, সকাল]');
    if (!dlgCount) warnings.push('কোনো সংলাপ নেই — [চরিত্র: নাম] সংলাপ এভাবে লাইন যোগ করলে ভিডিও জীবন্ত হবে।');
    var seenScene = false;
    var castNames = (proj && proj.cast ? proj.cast : []).map(function (c) { return c.name; });
    var unknown = {};
    items.forEach(function (it) {
      if (it.type === 'scene') {
        seenScene = true;
        if (!it.desc) warnings.push('লাইন ' + bnNum(it.lineNo) + ': দৃশ্যের বর্ণনা খালি — জায়গার নাম লিখুন, যেমন [দৃশ্য: চায়ের দোকান, বিকেল]।');
      } else if (!seenScene) {
        warnings.push('লাইন ' + bnNum(it.lineNo) + ': দৃশ্য শুরুর আগেই লেখা এসেছে — প্রথম লাইনটি [দৃশ্য: ...] দিয়ে শুরু করুন।');
        seenScene = true; /* warn once */
      }
      if (it.type === 'dialogue') {
        if (!it.speaker) errors.push('লাইন ' + bnNum(it.lineNo) + ': [চরিত্র: ]-তে নাম নেই।');
        if (!it.text) errors.push('লাইন ' + bnNum(it.lineNo) + ': সংলাপ খালি — নামের পর কথা লিখুন।');
        if (it.speaker && castNames.length && castNames.indexOf(it.speaker) < 0) unknown[it.speaker] = true;
        if (it.text && it.text.length > 160) warnings.push('লাইন ' + bnNum(it.lineNo) + ': সংলাপ অনেক লম্বা (' + bnNum(it.text.length) + ' অক্ষর) — ছোট ছোট লাইনে ভাগ করলে বাবল পড়তে সুবিধা হবে।');
      }
      if (it.type === 'narration' && /^\[.*\]$/.test(it.text)) {
        warnings.push('লাইন ' + bnNum(it.lineNo) + ': এই লাইনটি ফরম্যাটের বাইরে — [দৃশ্য: ...] অথবা [চরিত্র: নাম] ব্যবহার করুন।');
      }
    });
    Object.keys(unknown).forEach(function (name) {
      warnings.push('“' + name + '” কাস্টে নেই — দৃশ্য বানানোর সময় তাকে ডিফল্ট পোশাকে যোগ করা হবে। চাইলে চরিত্র ধাপে আগে যোগ করুন।');
    });
    if (sceneCount > 40) warnings.push('দৃশ্য অনেক বেশি (' + bnNum(sceneCount) + 'টি) — রেন্ডারে সময় বেশি লাগবে।');
    return { errors: errors, warnings: warnings, items: items,
      sceneCount: sceneCount, dlgCount: dlgCount };
  }
  function expressionFromText(text) {
    if (/[!！]\s*$/.test(text) && /(হা হা|মজা|দারুণ|খুশি|বাহ)/.test(text)) return 'happy';
    if (/(কাঁদ|দুঃখ|কষ্ট|আহারে)/.test(text)) return 'sad';
    if (/(রাগ|থাম|চুপ|ধমক)/.test(text)) return 'angry';
    if (/(ওমা|অবাক|সত্যি\?|কীভাবে)/.test(text)) return 'surprised';
    if (/[!！]/.test(text)) return 'happy';
    return 'neutral';
  }
  function poseFromText(text) {
    /* Phase 35: returns an action id */
    if (/(আসসালামু|হ্যালো|হাই|স্বাগতম)/.test(text)) return 'wave';
    if (/(দেখো|ওই যে|ওদিকে|এদিকে)/.test(text)) return 'point';
    if (/(দৌড়)/.test(text)) return 'run';
    if (/(চলো|যাই|হাঁট)/.test(text)) return 'walk';
    if (/(হা হা|হাস)/.test(text)) return 'laugh';
    return 'talk';
  }
  function scriptToScenes(script, proj) {
    /* Phase 36 story logic: scene-first consistency, speaker/addressed,
       phone/memory/device modes, negation, give-take, age swaps... */
    if (P36) {
      var p36Scenes = P36.parseStory(script, {
        cast: proj.cast || [], myChars: myCharacters(),
        defaultSet: 'village-home-interior', length: proj.length || 0
      });
      p36Scenes.forEach(function (sc) {
        if (sc.sfx == null) sc.sfx = '';
        if (sc.captionSize == null) sc.captionSize = 1;
      });
      return p36Scenes;
    }
    var items = parseScriptLines(script);
    var castByName = {};
    (proj.cast || []).forEach(function (c) { castByName[c.name] = c; });
    var scenes = [];
    var cur = null;
    function ensureScene(desc) {
      cur = {
        duration: 4, set: setFromText(desc || ''), timeOfDay: todFromText(desc || ''),
        camera: 'zoom-in', characters: [], dialogue: [], narration: '',
        subtitle: true, captionText: '', captionColor: '#ffffff', captionSize: 1,
        captionBg: true, sfx: '', _speakers: [], _desc: desc || ''
      };
      scenes.push(cur);
      return cur;
    }
    items.forEach(function (it) {
      if (it.type === 'scene') { ensureScene(it.desc); if (it.rest) cur.narration = it.rest; return; }
      if (!cur) ensureScene('');
      if (it.type === 'dialogue') {
        cur.dialogue.push({ speaker: it.speaker, text: it.text });
        if (cur._speakers.indexOf(it.speaker) < 0) cur._speakers.push(it.speaker);
      } else {
        cur.narration = cur.narration ? cur.narration + ' ' + it.text : it.text;
      }
    });
    if (!scenes.length) ensureScene('');
    var cameras = ['zoom-in', 'static', 'pan-right', 'zoom-out', 'pan-left'];
    scenes.forEach(function (sc, idx) {
      var names = sc._speakers.length ? sc._speakers
        : (proj.cast || []).slice(0, 2).map(function (c) { return c.name; });
      sc.characters = names.slice(0, 5).map(function (name, i) {
        var base = castByName[name] || { name: name, outfit: 'panjabi-topi', color: ENGINE.PALETTE[i % ENGINE.PALETTE.length] };
        var ch = normalizeCastChar(base);
        ch.name = name;
        var firstLine = sc.dialogue.filter(function (d) { return d.speaker === name; })[0];
        ch.expression = firstLine ? expressionFromText(firstLine.text) : 'neutral';
        ch.action = firstLine ? poseFromText(firstLine.text) : 'idle';
        ch.pose = ch.action === 'walk' || ch.action === 'run' ? 'walk'
          : ['wave', 'point'].indexOf(ch.action) >= 0 ? ch.action : 'stand';
        ch.x = names.length <= 1 ? 0.5 : 0.22 + 0.56 * i / Math.max(1, Math.min(names.length, 5) - 1);
        ch.flip = i % 2 === 1;
        return ch;
      });
      var chars = sc.narration.length
        + sc.dialogue.reduce(function (s, d) { return s + d.text.length; }, 0);
      sc.duration = Math.max(2.5, Math.min(9, chars / 11));
      sc.camera = cameras[idx % cameras.length];
      delete sc._speakers; delete sc._desc;
    });
    /* scale toward the requested total length */
    var target = proj.length || 0;
    var total = scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
    if (target >= 10 && total > 0 && Math.abs(total - target) / target > 0.3) {
      var f = target / total;
      scenes.forEach(function (sc) { sc.duration = Math.max(1.5, sc.duration * f); });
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

  /* ================= AI script (Gemini BYOK + handoff) ================= */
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
  function styleLabel(id) {
    var l = ENGINE.LOOKS.filter(function (x) { return x.id === id; })[0];
    return l ? l.label : id;
  }
  function dialectLabel(id) {
    var d = DATA.DIALECTS.filter(function (x) { return x.id === id; })[0];
    return d ? d.label : id;
  }
  function buildScriptPrompt() {
    readStoryForm();
    if (P36) {
      return P36.buildAiPrompt({
        title: P.title, idea: P.idea, style: styleLabel(P.style),
        format: P.format, length: P.length,
        dialectLabel: dialectLabel(P.dialect),
        castNames: P.cast.map(function (c) { return c.name; }).join(', '),
        partsExpected: (P.p36 && P.p36.split && P.p36.split.partsExpected) || 1
      });
    }
    var castNames = P.cast.map(function (c) { return c.name; }).join(', ') || 'রফিক, শিউলি, টুনটুন';
    return [
      'তুমি বাংলা কার্টুন গল্পের স্ক্রিপ্ট লেখক। নিচের তথ্য দিয়ে একটি সম্পূর্ণ কার্টুন ভিডিওর স্ক্রিপ্ট লেখো।',
      '',
      'শিরোনাম: ' + (P.title || '(তুমি একটি মজার শিরোনাম দাও)'),
      'গল্পের আইডিয়া: ' + (P.idea || 'পরিবার নিয়ে মজার ও শিক্ষণীয় একটি গল্প'),
      'ভিজ্যুয়াল স্টাইল: ' + styleLabel(P.style),
      'ভিডিওর আকার: ' + P.format + ', দৈর্ঘ্য: প্রায় ' + P.length + ' সেকেন্ড',
      'স্ক্রিপ্টের ভাষা/উপভাষা: ' + dialectLabel(P.dialect) + ' (সংলাপ এই ভাষাতেই লিখবে)',
      'চরিত্র: ' + castNames,
      '',
      'নিয়ম:',
      '- পরিবার-বান্ধব পরিষ্কার হাসি; অশ্লীলতা, ধর্ম নিয়ে ঠাট্টা বা হারাম বিষয় নয়।',
      '- পোশাক শালীন: মহিলারা হিজাব/শালীন পোশাকে, পুরুষরা পাঞ্জাবি-টুপিতে — বর্ণনায় তা মাথায় রাখো।',
      '- প্রতিটি দৃশ্য শুরু হবে এই ফরম্যাটে: [দৃশ্য: জায়গার বর্ণনা, সময়]  (যেমন: [দৃশ্য: চায়ের দোকান, বিকেল])',
      '- সংলাপের প্রতিটি লাইন: [চরিত্র: নাম] সংলাপ',
      '- কথকের বর্ণনা সাধারণ লাইনে (কোনো ব্র্যাকেট ছাড়া)।',
      '- জায়গা হতে পারে: ঘরের ভেতর, বাড়ির উঠান, চায়ের দোকান, স্কুল, মাঠ, মসজিদের সামনে, শহরের রাস্তা, বাজার, নদীর পাড়, বন, হাসপাতাল, রাজপ্রাসাদ, বিজ্ঞান ল্যাব, রাতের গ্রাম।',
      '- মোট দৃশ্য ৬–১২টি, প্রতিটি সংলাপ ছোট ও প্রাণবন্ত। শেষে ছোট্ট একটি শিক্ষা থাকবে।',
      '- শুধু স্ক্রিপ্টটাই দাও — ভূমিকা বা ব্যাখ্যা দিও না।'
    ].join('\n');
  }
  function cleanAiScript(text) {
    if (P36) return P36.cleanAiAnswer(text);
    return String(text || '').replace(/```(?:\w+)?/g, '').trim();
  }
  function readStoryForm() {
    if (!P) return;
    P.title = $('projTitle').value.trim();
    P.style = $('projStyle').value;
    P.format = $('projFormat').value;
    P.length = Math.max(10, Math.min(600, parseInt($('projLength').value, 10) || 45));
    P.dialect = $('projDialect').value;
    P.idea = $('projIdea').value;
    P.script = $('scriptText').value;
    if (P.title && (P.name === 'নতুন কার্টুন ভিডিও' || !P.name)) P.name = P.title;
  }
  function writeStoryForm() {
    $('projTitle').value = P.title || '';
    $('projStyle').value = P.style || 'gram-bangla-2d';
    $('projFormat').value = P.format || '9:16';
    $('projLength').value = P.length || 45;
    $('projDialect').value = P.dialect || 'sohoj-bangla';
    $('projIdea').value = P.idea || '';
    $('scriptText').value = P.script || '';
  }

  /* ================= generated music + SFX (original synth) ================= */
  var audioCtxShared = null;
  function sharedAudioCtx() {
    if (!audioCtxShared) audioCtxShared = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtxShared.state === 'suspended') audioCtxShared.resume();
    return audioCtxShared;
  }
  function renderMusicBuffer(trackId, seconds) {
    /* Phase 36 music moods: track id "mood:<id>" */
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
      /* soft bass root every 4 steps */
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
    $('teleLine').textContent = tele.lines.length
      ? tele.lines[tele.idx]
      : 'স্ক্রিপ্ট তৈরি হলে এখানে লাইন ধরে ধরে দেখাবে। আগে “গল্প ও Script” ধাপে স্ক্রিপ্ট লিখুন।';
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

  /* ================= edit: scenes + player ================= */
  var player = { playing: false, t: 0, raf: 0, lastTs: 0 };
  function normScenes() {
    /* Phase 40: per-scene visualStyle wins; project style is the default.
       Injected into the normalized copy so preview/render/thumbnail and
       the cross-dissolve all agree. '' = legacy look, unchanged. */
    return (P.scenes || []).map(function (sc, i) {
      var raw = sc.visualStyle ? sc
        : Object.assign({}, sc, { visualStyle: P.visualStyle || '' });
      var norm = ENGINE.normalizeScene(raw, i);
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
  /* ===== Phase 34 Part 2: word captions + brand kit ===== */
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
    /* Phase 36: cached alignment timings win (SRT/tap edits included) */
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
  /* One frame with brand cards/overlay + word captions (preview+render).
     scenes = normalized scenes (render may scale durations). */
  function drawCs2Frame(ctx, W, H, t, scenes, opts) {
    opts = opts || {};
    var kit = brandKit();
    var sceneTotal = scenes.reduce(function (sum, sc) { return sum + (sc.duration || 4); }, 0);
    if (kit && scenes.length && P34.drawBrandPhase(ctx, W, H, kit, t, sceneTotal,
        function () { if (currentStep === 'edit') drawEditFrame(player.t); })) {
      if (P35 && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
      if (P35 && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
      return;
    }
    var st = Math.max(0, t - introDur());
    var wc = P.wordCaption || {};
    /* Phase 36 layer eye: subtitle layer off hides engine + word captions */
    var p36Layers = (P.p36 && P.p36.layers) || {};
    var subsOn = P.subtitles !== false && p36Layers.subtitle !== false
      && opts.subtitles !== false;
    var wordOn = !!(P34 && wc.on !== false && subsOn);
    var atIdx = 0, atAcc = 0;
    while (atIdx < scenes.length - 1 && st >= atAcc + (scenes[atIdx].duration || 4)) {
      atAcc += scenes[atIdx].duration || 4; atIdx++;
    }
    var atLocal = scenes.length ? Math.max(0, st - atAcc) : 0;
    var rawScene = P.scenes[atIdx] || scenes[atIdx];
    if (P37B && scenes.length && opts.mode !== false) {
      ctx.save();
      P37B.applyModeTransform(ctx, W, H, t, P, atLocal, scenes[atIdx].duration);
    }
    ENGINE.drawFrame(ctx, W, H, scenes, st,
      { look: P.style, subtitles: subsOn, watermark: P.watermark,
        caption: wordOn ? false : undefined });
    if (P37B && scenes.length && opts.mode !== false) {
      ctx.restore();
      P37B.drawModeOverlay(ctx, W, H, t, P, atLocal, scenes[atIdx].duration);
      P37B.drawSceneExtras(ctx, W, H, t, rawScene, P,
        { selectedLayerId: opts.selectedLayerId || '',
          onImageLoad: function () { if (currentStep === 'edit') drawEditFrame(player.t); } });
    }
    if (wordOn && scenes.length) {
      var acc = 0, idx = 0;
      while (idx < scenes.length - 1 && st >= acc + (scenes[idx].duration || 4)) {
        acc += scenes[idx].duration || 4; idx++;
      }
      var raw = P.scenes[idx] || scenes[idx];
      /* Phase 36 alignment timing when the user aligned lines */
      var line = (P36 && P.p36 && P.p36.alignment)
        ? P36.alignmentLineAt(P, st) : null;
      if (!line) line = captionLineAt(scenes[idx], st - acc);
      if (line && (raw.captionText || P.subtitles !== false)) {
        var capOpts = {
          preset: wc.preset || 'karaoke', progress: line.progress,
          font: kit ? P34.fontStack(kit) : undefined,
          color: scenes[idx].captionColor || '#ffffff',
          accent: kit ? kit.accent : '#fde047',
          size: scenes[idx].captionSize || 1,
          position: scenes[idx].captionPosition || 'bottom',
          bgStyle: scenes[idx].captionBgStyle || (scenes[idx].captionBg === false ? 'none' : 'dark'),
          localT: st - acc, dur: scenes[idx].duration
        };
        /* Phase 40: visual-style caption defaults unless scene set its own */
        var vs40 = ENGINE.visualStyleById(scenes[idx].visualStyle);
        if (vs40 && !scenes[idx].captionExplicit) {
          capOpts.bgStyle = vs40.captionBgStyle;
          capOpts.color = vs40.captionColor;
        }
        if (P37B) P37B.drawSubtitle(ctx, W, H, line.text, capOpts, P, raw);
        else P34.drawWordCaption(ctx, W, H, line.text, capOpts);
      }
    }
    if (kit) P34.drawBrandOverlay(ctx, W, H, kit,
      function () { if (currentStep === 'edit') drawEditFrame(player.t); });
    /* Phase 35: cinema in preview AND render; safe-zone preview-only */
    if (P35 && opts.cinema !== false) P35.drawCinema(ctx, W, H, P.cinema, t);
    if (P35 && opts.safeZone) P35.drawSafeZone(ctx, W, H, (P.safeZone || {}).platform);
  }
  /* Phase 35: PNG snapshot of the current frame at render resolution */
  function snapshotFrame() {
    var size = outputSize(P.render.format || P.format, P.render.res || '1080');
    return P35.snapshotFrame(function (ctx, W, H) {
      drawCs2Frame(ctx, W, H, player.t, normScenes(), {});
    }, size[0], size[1], safeFileName(P.name, 'cartoon') + '-frame.png');
  }
  function drawEditFrame(t) {
    var canvas = $('editCanvas');
    var size = outputSize(P.format, '720');
    if (canvas.width !== size[0] || canvas.height !== size[1]) {
      canvas.width = size[0]; canvas.height = size[1];
      canvas.style.maxWidth = (P35 && P35.isWide(P.format)) ? '640px' : '400px';
    }
    var ctx = canvas.getContext('2d');
    var scenes = normScenes();
    if (!scenes.length) {
      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 34px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('আগে স্ক্রিপ্ট থেকে দৃশ্য বানান', canvas.width / 2, canvas.height / 2);
    } else {
      drawCs2Frame(ctx, canvas.width, canvas.height, t, scenes,
        { safeZone: !!(P.safeZone && P.safeZone.on) });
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
    /* Phase 36: stop preview ambience + synced voice */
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
    /* Phase 36: previewed flag, ambience loop (ducked), voice sync, SFX */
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
      if (player.t >= total) { player.t = total - 0.01; drawEditFrame(player.t); stopPlayer(); return; }
      drawEditFrame(player.t);
      if (P36) {
        var sIdx = p36CurrentSceneIdx();
        if (sIdx !== lastSfxScene) {
          lastSfxScene = sIdx;
          var scNow = P.scenes[sIdx];
          var layersNow = (P.p36 && P.p36.layers) || {};
          var mutedNow = (P.p36 && P.p36.audioMuted) || {};
          if (scNow && scNow.sfx && layersNow.sfx !== false
              && !mutedNow['sfx:' + scNow.sfx]) {
            renderSfxBuffer(scNow.sfx).then(function (buf) { playBuffer(buf, 0.7); });
          }
        }
      }
      player.raf = requestAnimationFrame(frame);
    })(player.lastTs);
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

  function renderSceneList() {
    var box = $('sceneList');
    if (!P.scenes.length) {
      box.innerHTML = '<p class="muted">কোনো দৃশ্য নেই। “গল্প ও Script” ধাপে স্ক্রিপ্ট থেকে দৃশ্য বানান, অথবা উপরে “দৃশ্য যোগ করুন” চাপুন।</p>';
      return;
    }
    box.innerHTML = P.scenes.map(function (sc, i) {
      var dlgText = (sc.dialogue || []).map(function (d) { return d.speaker + ': ' + d.text; }).join('\n');
      var charRows = (sc.characters || []).map(function (ch, ci) {
        return '<div class="minirow" style="margin-top:8px">'
          + '<div><label>চরিত্র</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="charname">'
          + P.cast.map(function (c) {
              return '<option value="' + esc(c.name) + '"' + (c.name === ch.name ? ' selected' : '') + '>' + esc(c.name) + '</option>';
            }).join('')
          + (P.cast.some(function (c) { return c.name === ch.name; }) ? '' : '<option value="' + esc(ch.name) + '" selected>' + esc(ch.name) + '</option>')
          + '</select></div>'
          + '<div><label>মুখের ভাব</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="expression">'
          + selectOptions(ENGINE.EXPRESSIONS, ch.expression || 'neutral', function (e) { return EXPR_LABELS[e]; }) + '</select></div>'
          + '<div><label>অ্যাকশন</label><select data-sc="' + i + '" data-ci="' + ci + '" data-field="action">'
          + (P36 ? P36.actionOptions(ch.action || 'idle')
            : P35 ? P35.actionOptions(ch.action || ch.pose)
            : selectOptions(ENGINE.POSES, ch.pose || 'stand', function (e) { return POSE_LABELS[e]; }))
          + '</select></div>'
          + '<div><label>অবস্থান (বাম↔ডান)</label><input type="range" min="5" max="95" value="'
          + Math.round((ch.x == null ? 0.5 : ch.x) * 100) + '" data-sc="' + i + '" data-ci="' + ci + '" data-field="x"></div>'
          + '<div style="align-self:end"><button type="button" class="btn red sm" data-scene-char-del="' + i + ':' + ci + '">চরিত্র সরান</button></div>'
          + '</div>';
      }).join('');
      return '<div class="scene-card" data-scene-card="' + i + '">'
        + '<div class="proj-head"><b>দৃশ্য ' + bnNum(i + 1) + '</b>'
        + '<span class="muted">' + bnNum((sc.duration || 4).toFixed(1)) + ' সেকেন্ড</span>'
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
        + '<div><label>শব্দ (SFX)</label><select data-sc="' + i + '" data-field="sfx">'
        + selectOptions(DATA.SFX, sc.sfx || '') + '</select></div>'
        + '<div><label>ভিজ্যুয়াল স্টাইল (এই দৃশ্য)</label><select data-sc="' + i
        + '" data-field="visualStyle">'
        + (P40 ? P40.sceneStyleOptions(sc.visualStyle || '') : '') + '</select></div>'
        + '</div>'
        + charRows
        + '<div class="btnrow"><button type="button" class="btn ghost sm" data-scene-char-add="' + i + '">➕ এই দৃশ্যে চরিত্র যোগ করুন</button></div>'
        + '<label>সংলাপ (প্রতি লাইনে: নাম: কথা)</label>'
        + '<textarea rows="3" data-sc="' + i + '" data-field="dialogue">' + esc(dlgText) + '</textarea>'
        + '<label>কথকের বর্ণনা (সাবটাইটেল)</label>'
        + '<input type="text" value="' + esc(sc.narration || '') + '" data-sc="' + i + '" data-field="narration">'
        + '<div class="minirow">'
        + '<div><label>ক্যাপশন লেখা (ঐচ্ছিক)</label><input type="text" value="' + esc(sc.captionText || '') + '" data-sc="' + i + '" data-field="captionText"></div>'
        + '<div><label>ক্যাপশন রঙ</label><input type="color" value="' + esc(sc.captionColor || '#ffffff') + '" data-sc="' + i + '" data-field="captionColor"></div>'
        + '<div><label>ক্যাপশন আকার</label><input type="range" min="60" max="180" value="'
        + Math.round((sc.captionSize || 1) * 100) + '" data-sc="' + i + '" data-field="captionSize"></div>'
        + '<div><label class="check-label" style="margin-top:34px"><input type="checkbox" '
        + (sc.captionBg === false ? '' : 'checked') + ' data-sc="' + i + '" data-field="captionBg"> ক্যাপশনের পেছনে বাক্স</label></div>'
        + '</div>'
        /* Phase 36 per-shot tools: fix box, contents, room, props, duration */
        + (P36 ? P36.sceneCardExtras(sc, i) : '')
        + '</div>';
    }).join('');
  }
  function sceneStartTime(idx) {
    var t = 0;
    for (var i = 0; i < idx; i++) t += P.scenes[i].duration || 4;
    return t;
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
  /* Generic real-time canvas recorder with voice/music/SFX mixing.
     opts: {canvas,W,H,duration,fps,draw(t),voiceBlob,musicId,voiceVol,
            musicVol,duck,sfxEvents:[{t,id}],onProgress} */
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
              /* ducking: music stays low while the voice speaks, then rises */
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
            var g = audioCtx.createGain(); g.gain.value = (ev.vol == null ? 70 : ev.vol) / 100;
            src.connect(g); g.connect(dest);
            src.start(audioCtx.currentTime + Math.max(0, ev.t));
          });
        }));
      });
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
          return { blob: mp4, ext: 'mp4', note: 'আসল MP4 (H.264 + AAC)' };
        }).catch(function (err) {
          return { blob: raw, ext: rawExt,
            note: 'MP4 রূপান্তর হয়নি (' + err.message + ') — তাই আসল ফরম্যাটেই দেওয়া হলো: ' + rawExt.toUpperCase() };
        });
      });
    });
  }
  function renderMainVideo() {
    if (!P.scenes.length) { setStatus('renderStatus', 'আগে দৃশ্য বানান (গল্প ও Script ধাপ)।', 'err'); return; }
    stopPlayer();
    var btn = $('btnRender');
    btn.disabled = true;
    P.render = { format: $('renderFormat').value, res: $('renderRes').value, fps: $('renderFps').value };
    P.watermark = $('watermarkText').value.trim();
    P.subtitles = $('renderSubtitles').checked;
    P.format = P.render.format;
    saveProject(true);
    var scenes = normScenes();
    /* Phase 36 layers + whole-video mute/replace */
    var p36 = P36 ? P36.normalizeProject(P) : null;
    var layers = p36 ? p36.layers : {};
    var effVoice = layers.voice === false ? null : voiceBlob;
    var prep = effVoice ? audioDurationOf(effVoice) : Promise.resolve(0);
    prep.then(function (audioDur) {
      var total = ENGINE.totalDuration(scenes);
      if (audioDur > 1 && Math.abs(audioDur - total) > 0.5) {
        var f = audioDur / total;
        scenes.forEach(function (sc) { sc.duration = Math.max(0.8, sc.duration * f); });
        total = ENGINE.totalDuration(scenes);
      }
      var size = outputSize(P.render.format, P.render.res);
      var sfxEvents = [];
      var ambienceEvents = [];
      var acc = 0;
      scenes.forEach(function (sc, si) {
        if (sc.sfx && layers.sfx !== false
            && !(p36 && p36.audioMuted['sfx:' + sc.sfx])) {
          sfxEvents.push({ t: introDur() + acc + 0.1, id: sc.sfx,
            vol: P37B ? P37B.sfxVolumeFor(P, sc.sfx, 70) : 70 });
        }
        if (P36) {
          var ambId = P36.effectiveAmbience(P, P.scenes[si] || sc);
          if (ambId) ambienceEvents.push({ t: introDur() + acc, dur: sc.duration, id: ambId });
        }
        acc += sc.duration;
      });
      total = total + introDur() + outroDur();
      setStatus('renderStatus', 'রেন্ডার হচ্ছে… ' + bnNum(total.toFixed(1))
        + ' সেকেন্ডের ভিডিও রিয়েল-টাইমে বানানো হচ্ছে (' + size[0] + '×' + size[1] + ')।', 'busy');
      var canvas = document.createElement('canvas');
      return recordVideo({
        canvas: canvas, W: size[0], H: size[1], duration: total,
        fps: parseInt(P.render.fps, 10) || 30,
        draw: function (ctx, t) {
          drawCs2Frame(ctx, size[0], size[1], t, scenes, {});
        },
        voiceBlob: effVoice, voiceDelay: introDur(),
        voiceDur: audioDur,
        musicId: P36 ? P36.effectiveMusicId(P) : P.music.track,
        voiceVol: P.music.voiceVol, musicVol: P.music.musicVol, duck: P.music.duck,
        musicRate: P37B ? P37B.musicRate(P) : 1,
        sfxEvents: sfxEvents, ambienceEvents: ambienceEvents,
        onProgress: function (pc) { $('renderProgress').value = pc; }
      });
    }).then(function (result) {
      btn.disabled = false;
      var name = safeFileName(P.title || P.name, 'cartoon-video');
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

  /* ================= thumbnail ================= */
  var thumbSelChar = -1;
  var THUMB_BG_COLORS = ['#7c3aed', '#0d9488', '#db2777', '#d97706', '#2563eb', '#059669', '#b91c1c', '#0f172a', '#f59e0b', '#ec4899'];
  function refreshThumbSceneOptions() {
    var sel = $('thumbSceneIdx');
    sel.innerHTML = (P.scenes.length ? P.scenes : [{}]).map(function (sc, i) {
      var setLabel = (ENGINE.SETS.filter(function (s) { return s.id === sc.set; })[0] || {}).label || 'দৃশ্য';
      return '<option value="' + i + '">দৃশ্য ' + bnNum(i + 1) + ' — ' + esc(setLabel) + '</option>';
    }).join('');
    sel.value = String(Math.min(P.thumb.sceneIdx || 0, Math.max(0, P.scenes.length - 1)));
  }
  function readThumbForm() {
    var th = P.thumb;
    th.size = $('thumbSize').value;
    th.bgMode = $('thumbBgMode').value;
    th.sceneIdx = parseInt($('thumbSceneIdx').value, 10) || 0;
    th.text1 = $('thumbText1').value;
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
    $('thumbText1').value = th.text1 || P.title || '';
    $('thumbText2').value = th.text2 || '';
    $('thumbHighlight').value = th.highlight || '';
    $('thumbTemplate').value = th.template || 'bold-bottom';
    $('thumbFontSize').value = th.fontScale || 100;
    $('thumbTextColor').value = th.textColor || '#fde047';
    $('thumbOutlineColor').value = th.outlineColor || '#020617';
    $('thumbShadow').checked = th.shadow !== false;
    $('thumbFontSizeVal').textContent = bnNum(th.fontScale || 100);
    renderThumbBgSwatches();
  }
  function renderThumbBgSwatches() {
    $('thumbBgSwatches').innerHTML = THUMB_BG_COLORS.map(function (c) {
      return '<button type="button" class="swatch' + (P.thumb.bgColor === c ? ' selected' : '')
        + '" data-thumbbg="' + c + '" style="background:' + c + '"></button>';
    }).join('');
  }
  function wrapLines(ctx, text, maxW) {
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
    var fontSize = 92 * u * (th.fontScale / 100) * (W < H ? 0.92 : 1);
    var kitF = brandKit();
    ctx.font = '800 ' + fontSize + 'px ' + (P37B ? P37B.fontStack(P, kitF && P34 ? P34.fontStack(kitF) : undefined) : (kitF && P34 ? P34.fontStack(kitF) : '"Hind Siliguri", system-ui, sans-serif'));
    var lines = wrapLines(ctx, th.text1 || P.title || 'কার্টুন গল্প', W * 0.92);
    var lineH = fontSize * 1.22;
    var blockH = lines.length * lineH;
    var startY;
    if (th.template === 'top-band') startY = H * 0.06 + lineH / 2;
    else if (th.template === 'center-pop') startY = H / 2 - blockH / 2 + lineH / 2;
    else if (th.template === 'side-text') startY = H * 0.3;
    else startY = H - H * 0.05 - blockH + lineH / 2;
    if (th.template === 'top-band') {
      ctx.fillStyle = 'rgba(2,6,23,0.78)';
      ctx.fillRect(0, 0, W, blockH + H * 0.1);
    } else if (th.template === 'bold-bottom') {
      var grad = ctx.createLinearGradient(0, H * 0.55, 0, H);
      grad.addColorStop(0, 'rgba(2,6,23,0)');
      grad.addColorStop(1, 'rgba(2,6,23,0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.5, W, H * 0.5);
    }
    ctx.textAlign = th.template === 'side-text' ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    lines.forEach(function (line, i) {
      var y = startY + i * lineH;
      var x = th.template === 'side-text' ? W * 0.05 : W / 2;
      ctx.lineWidth = fontSize * 0.16;
      ctx.strokeStyle = th.outlineColor;
      ctx.lineJoin = 'round';
      if (th.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 18 * u; ctx.shadowOffsetY = 6 * u; }
      /* highlight word drawn in a contrasting colour */
      var hl = th.highlight;
      if (hl && line.indexOf(hl) >= 0 && th.template !== 'side-text') {
        var before = line.slice(0, line.indexOf(hl));
        var after = line.slice(line.indexOf(hl) + hl.length);
        var totalW = ctx.measureText(line).width;
        var bx = W / 2 - totalW / 2;
        ctx.textAlign = 'left';
        ctx.strokeText(before, bx, y); ctx.fillStyle = th.textColor; ctx.fillText(before, bx, y);
        bx += ctx.measureText(before).width;
        ctx.strokeText(hl, bx, y); ctx.fillStyle = '#f43f5e'; ctx.fillText(hl, bx, y);
        bx += ctx.measureText(hl).width;
        ctx.strokeText(after, bx, y); ctx.fillStyle = th.textColor; ctx.fillText(after, bx, y);
        ctx.textAlign = 'center';
      } else {
        ctx.strokeText(line, x, y);
        ctx.fillStyle = th.textColor;
        ctx.fillText(line, x, y);
      }
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    });
    if (th.text2) {
      var fs2 = fontSize * 0.52;
      ctx.font = '700 ' + fs2 + 'px "Hind Siliguri", system-ui, sans-serif';
      var y2 = th.template === 'top-band' ? blockH + H * 0.1 + fs2
        : (th.template === 'center-pop' ? H / 2 + blockH / 2 + fs2
        : H - H * 0.03 - fs2 / 2 - (th.template === 'bold-bottom' ? 0 : 0));
      if (th.template === 'bold-bottom') y2 = startY - lineH * 0.75;
      if (th.template === 'side-text') { ctx.textAlign = 'left'; y2 = startY + blockH + fs2 * 0.4; }
      var x2 = th.template === 'side-text' ? W * 0.05 : W / 2;
      ctx.lineWidth = fs2 * 0.16;
      ctx.strokeStyle = th.outlineColor;
      ctx.strokeText(th.text2, x2, y2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(th.text2, x2, y2);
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
    if (th.bgMode === 'solid' || !P.scenes.length) {
      var grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, th.bgColor);
      grad.addColorStop(1, '#0b1120');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      /* decorative circles */
      ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff';
      [[0.12, 0.18, 0.16], [0.88, 0.3, 0.2], [0.7, 0.85, 0.13]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(W * c[0], H * c[1], Math.min(W, H) * c[2], 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    } else {
      var scenes = normScenes();
      var idx = Math.min(th.sceneIdx || 0, scenes.length - 1);
      var sc = scenes[idx];
      ENGINE.drawScene(ctx, W, H, sc, Math.min(1.2, sc.duration / 2), { subtitles: false });
      if (!sc.visualStyle) ENGINE.applyLook(ctx, W, H, P.style);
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
  function renderThumbCharGrid() {
    var pool = P.cast.concat(myCharacters());
    var grid = $('thumbCharGrid');
    if (!pool.length) { grid.innerHTML = '<p class="muted">কাস্টে চরিত্র যোগ করুন আগে।</p>'; return; }
    grid.innerHTML = pool.map(function (ch, i) {
      return charCellHtml(ch, 'data-thumbchar', i);
    }).join('');
    paintCharCells(grid, pool);
    grid._pool = pool;
  }

  /* ================= SEO ================= */
  function buildSeoPrompt() {
    P.seo.platform = $('seoPlatform').value;
    P.seo.lang = $('seoLang').value;
    var platformName = { youtube: 'YouTube', facebook: 'Facebook', tiktok: 'TikTok' }[P.seo.platform];
    var langName = { bangla: 'বাংলা', english: 'English', both: 'বাংলা + English মিশিয়ে' }[P.seo.lang];
    var scriptText = (P.script || '').slice(0, 2500);
    return [
      'তুমি সোশ্যাল মিডিয়া SEO বিশেষজ্ঞ। নিচের কার্টুন ভিডিওর জন্য ' + platformName
        + '-এর উপযোগী Title, Description আর Tags বানাও। ভাষা: ' + langName + '।',
      '',
      'ভিডিওর শিরোনাম (খসড়া): ' + (P.title || P.name),
      'স্টাইল: ' + styleLabel(P.style) + ', আকার: ' + P.format,
      'স্ক্রিপ্ট:',
      scriptText || '(স্ক্রিপ্ট নেই — শিরোনাম থেকে অনুমান করো)',
      '',
      'ঠিক এই ফরম্যাটে উত্তর দাও, অন্য কিছু লিখো না:',
      'Title: (আকর্ষণীয় শিরোনাম, ৬০ অক্ষরের মধ্যে)',
      'Description: (২–৪ লাইনের বর্ণনা, শেষে লাইক/কমেন্ট/শেয়ারের আহ্বান)',
      'Tags: (কমা দিয়ে ১০–১৫টি ট্যাগ/হ্যাশট্যাগ)'
    ].join('\n');
  }
  function parseSeoText(text) {
    var out = { title: '', desc: '', tags: '' };
    var lines = String(text || '').split(/\r?\n/);
    var cur = null;
    lines.forEach(function (line) {
      var m = line.match(/^\s*(Title|শিরোনাম|Description|বর্ণনা|Tags|ট্যাগ|Hashtags)\s*[:：]\s*(.*)$/i);
      if (m) {
        var key = m[1].toLowerCase();
        cur = (key === 'title' || key === 'শিরোনাম') ? 'title'
          : (key === 'description' || key === 'বর্ণনা') ? 'desc' : 'tags';
        out[cur] = m[2].trim();
      } else if (cur && line.trim()) {
        out[cur] += (out[cur] ? '\n' : '') + line.trim();
      }
    });
    if (!out.title && !out.desc && !out.tags) return null;
    return out;
  }
  function applySeo(seo) {
    if (seo.title) { P.seo.title = seo.title; $('seoTitle').value = seo.title; }
    if (seo.desc) { P.seo.desc = seo.desc; $('seoDesc').value = seo.desc; }
    if (seo.tags) { P.seo.tags = seo.tags; $('seoTags').value = seo.tags; }
    autosave();
  }

  /* ================= motion studio: text video + product promo ================= */
  var motionVoiceBlob = null;
  var promoImage = null; /* HTMLImageElement */
  function motionLines() {
    return $('motionLines').value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  }
  function motionDuration() {
    var manual = parseInt($('motionDuration').value, 10) || 0;
    if (manual > 0) return Math.max(10, Math.min(60, manual));
    return Math.max(4, Math.min(60, motionLines().length * 2.6));
  }
  function drawMotionBg(ctx, W, H, bg, t) {
    var grad;
    if (bg === 'sunset') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#7c2d12'); grad.addColorStop(0.55, '#ea580c'); grad.addColorStop(1, '#fbbf24'); }
    else if (bg === 'night') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#020617'); grad.addColorStop(1, '#1e3a5f'); }
    else if (bg === 'green') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#14532d'); grad.addColorStop(1, '#22c55e'); }
    else if (bg === 'paper') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#fef9c3'); grad.addColorStop(1, '#fde68a'); }
    /* Phase 34: 6 more original background styles (6 -> 12) */
    else if (bg === 'ocean') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#082f49'); grad.addColorStop(0.55, '#0369a1'); grad.addColorStop(1, '#22d3ee'); }
    else if (bg === 'rose') { grad = ctx.createLinearGradient(0, 0, W, H); grad.addColorStop(0, '#831843'); grad.addColorStop(0.55, '#db2777'); grad.addColorStop(1, '#f9a8d4'); }
    else if (bg === 'mint') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#ecfdf5'); grad.addColorStop(1, '#6ee7b7'); }
    else if (bg === 'royal') { grad = ctx.createLinearGradient(0, 0, W, H); grad.addColorStop(0, '#451a03'); grad.addColorStop(0.55, '#b45309'); grad.addColorStop(1, '#fbbf24'); }
    else if (bg === 'sky') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#e0f2fe'); grad.addColorStop(1, '#7dd3fc'); }
    else if (bg === 'charcoal') { grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#111827'); grad.addColorStop(1, '#4b5563'); }
    else { grad = ctx.createLinearGradient(0, 0, W, H); grad.addColorStop(0, '#4c1d95'); grad.addColorStop(0.55, '#7c3aed'); grad.addColorStop(1, '#0d9488'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if (bg === 'night') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var i = 0; i < 70; i++) {
        var sx = ((i * 137.5) % W), sy = ((i * 89.3) % (H * 0.7));
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i));
        ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f5eeda';
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, Math.min(W, H) * 0.05, 0, Math.PI * 2); ctx.fill();
    } else if (bg === 'dots') {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      var gap = Math.min(W, H) / 9;
      for (var x = gap / 2; x < W; x += gap) {
        for (var y = gap / 2; y < H; y += gap) {
          ctx.beginPath(); ctx.arc(x, y + Math.sin(t * 2 + x * 0.01) * 4, gap * 0.14, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffffff';
      [[0.15, 0.2, 0.22], [0.85, 0.75, 0.26], [0.75, 0.15, 0.14]].forEach(function (c, i) {
        ctx.beginPath();
        ctx.arc(W * c[0] + Math.sin(t * 0.7 + i * 2) * 18, H * c[1], Math.min(W, H) * c[2], 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
  }
  function drawMotionFrame(ctx, W, H, t) {
    var lines = motionLines();
    var dur = motionDuration();
    drawMotionBg(ctx, W, H, $('motionBg').value, t);
    var dark = ['paper', 'mint', 'sky'].indexOf($('motionBg').value) >= 0;
    if (!lines.length) {
      ctx.fillStyle = dark ? '#78350f' : '#e2e8f0';
      ctx.font = '700 ' + Math.round(Math.min(W, H) / 16) + 'px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('উপরে লাইন লিখুন', W / 2, H / 2);
      return;
    }
    var per = dur / lines.length;
    var idx = Math.min(lines.length - 1, Math.floor(t / per));
    var local = (t - idx * per) / per; /* 0..1 within the line */
    var anim = $('motionAnim').value;
    var text = lines[idx];
    var fontSize = Math.min(W, H) * 0.105;
    ctx.font = '800 ' + fontSize + 'px ' + $('motionFont').value;
    /* shrink to fit */
    var wrapped = wrapLines(ctx, text, W * 0.86);
    while (wrapped.length > 3 && fontSize > 22) {
      fontSize *= 0.88;
      ctx.font = '800 ' + fontSize + 'px ' + $('motionFont').value;
      wrapped = wrapLines(ctx, text, W * 0.86);
    }
    var alpha = 1, scale = 1, dx = 0, dy = 0;
    var enter = Math.min(1, local / 0.22);
    var exit = local > 0.88 ? 1 - (local - 0.88) / 0.12 : 1;
    if (anim === 'pop') { scale = 0.6 + 0.4 * (1 - Math.pow(1 - enter, 3)) + Math.sin(Math.min(1, enter) * Math.PI) * 0.06; alpha = Math.min(enter * 2, exit); }
    else if (anim === 'fade') { alpha = Math.min(enter, exit); dy = (1 - enter) * 26; }
    else if (anim === 'slide') { dx = (1 - enter) * W * 0.7 * (idx % 2 ? -1 : 1); alpha = Math.min(enter * 1.6, exit); }
    else if (anim === 'zoom') { scale = 0.7 + local * 0.45; alpha = Math.min(enter * 2, exit); }
    else if (anim === 'wave') { alpha = Math.min(enter * 2, exit); }
    else if (anim === 'typewriter') { alpha = exit; }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(W / 2 + dx, H / 2 + dy);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var lineH = fontSize * 1.3;
    var startY = -(wrapped.length - 1) * lineH / 2;
    wrapped.forEach(function (line, li) {
      var y = startY + li * lineH;
      var shown = line;
      if (anim === 'typewriter') {
        var totalChars = wrapped.join('').length;
        var upto = Math.floor(totalChars * Math.min(1, local / 0.7));
        var before = wrapped.slice(0, li).join('').length;
        shown = line.slice(0, Math.max(0, upto - before));
        if (li === wrapped.length - 1 || shown.length < line.length) shown += '▌';
      }
      if (anim === 'wave') {
        /* per-character wave */
        var chars = line.split('');
        var widths = chars.map(function (c) { return ctx.measureText(c).width; });
        var totalW = widths.reduce(function (s, w) { return s + w; }, 0);
        var cx = -totalW / 2;
        ctx.textAlign = 'left';
        chars.forEach(function (c, ci) {
          var wy = y + Math.sin(t * 6 + ci * 0.55) * fontSize * 0.09;
          ctx.lineWidth = fontSize * 0.14; ctx.strokeStyle = 'rgba(2,6,23,0.55)'; ctx.lineJoin = 'round';
          ctx.strokeText(c, cx, wy);
          ctx.fillStyle = dark ? '#7c2d12' : '#ffffff';
          ctx.fillText(c, cx, wy);
          cx += widths[ci];
        });
        ctx.textAlign = 'center';
      } else {
        ctx.lineWidth = fontSize * 0.14; ctx.strokeStyle = 'rgba(2,6,23,0.55)'; ctx.lineJoin = 'round';
        ctx.strokeText(shown, 0, y);
        ctx.fillStyle = dark ? '#7c2d12' : '#ffffff';
        ctx.fillText(shown, 0, y);
      }
    });
    ctx.restore();
    /* progress dots */
    lines.forEach(function (_, i) {
      ctx.beginPath();
      ctx.arc(W / 2 + (i - (lines.length - 1) / 2) * 26, H * 0.9, i === idx ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = i === idx ? '#fde047' : 'rgba(255,255,255,0.45)';
      ctx.fill();
    });
    var logo = $('motionLogo').value.trim();
    if (logo) {
      ctx.font = '700 ' + Math.round(Math.min(W, H) * 0.038) + 'px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = dark ? 'rgba(120,53,15,0.85)' : 'rgba(255,255,255,0.85)';
      ctx.fillText(logo, W / 2, H * 0.955);
    }
  }
  function drawPromoFrame(ctx, W, H, t, dur) {
    drawMotionBg(ctx, W, H, 'violet-teal', t);
    var layout = $('promoLayout').value;
    var p = Math.min(1, t / Math.max(1, dur));
    var enter = Math.min(1, t / 0.9);
    var ease = 1 - Math.pow(1 - enter, 3);
    /* product image card */
    var cardW = W * 0.72, cardH = H * 0.44;
    var cardX = W / 2 - cardW / 2, cardY = H * 0.1;
    var imgScale = layout === 'zoom' ? 0.85 + p * 0.3 : 1;
    var slideX = layout === 'slide' ? (1 - ease) * W * 0.8 : 0;
    var bounceY = layout === 'bounce' ? -Math.abs(Math.sin(t * 3.2)) * H * 0.025 : 0;
    ctx.save();
    ctx.translate(cardX + cardW / 2 + slideX, cardY + cardH / 2 + bounceY);
    ctx.scale(imgScale, imgScale);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#ffffff';
    var r = 28;
    ctx.beginPath();
    ctx.moveTo(-cardW / 2 + r, -cardH / 2);
    ctx.arcTo(cardW / 2, -cardH / 2, cardW / 2, cardH / 2, r);
    ctx.arcTo(cardW / 2, cardH / 2, -cardW / 2, cardH / 2, r);
    ctx.arcTo(-cardW / 2, cardH / 2, -cardW / 2, -cardH / 2, r);
    ctx.arcTo(-cardW / 2, -cardH / 2, cardW / 2, -cardH / 2, r);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.clip();
    if (promoImage) {
      var iw = promoImage.naturalWidth, ih = promoImage.naturalHeight;
      var s = Math.max(cardW / iw, cardH / ih);
      ctx.drawImage(promoImage, -iw * s / 2, -ih * s / 2, iw * s, ih * s);
    } else {
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 ' + Math.round(Math.min(W, H) * 0.05) + 'px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('পণ্যের ছবি আপলোড করুন', 0, 0);
    }
    ctx.restore();
    /* texts */
    var headline = $('promoHeadline').value.trim() || 'আমাদের পণ্য';
    var price = $('promoPrice').value.trim();
    var offer = $('promoOffer').value.trim();
    var fs = Math.min(W, H) * 0.085;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, (t - 0.3) / 0.5));
    ctx.font = '800 ' + fs + 'px "Hind Siliguri", sans-serif';
    var hl = wrapLines(ctx, headline, W * 0.9);
    hl.forEach(function (line, i) {
      ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(2,6,23,0.6)'; ctx.lineJoin = 'round';
      ctx.strokeText(line, W / 2, H * 0.63 + i * fs * 1.25);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, W / 2, H * 0.63 + i * fs * 1.25);
    });
    ctx.restore();
    if (price) {
      var pop = Math.min(1, Math.max(0, (t - 0.9) / 0.45));
      var pscale = 0.5 + 0.5 * (1 - Math.pow(1 - pop, 3)) + Math.sin(pop * Math.PI) * 0.12;
      ctx.save();
      ctx.translate(W / 2, H * 0.78);
      ctx.scale(pscale, pscale);
      ctx.font = '800 ' + fs * 1.15 + 'px "Hind Siliguri", sans-serif';
      var pw = ctx.measureText(price).width + fs;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      var ph = fs * 1.7, pr = ph / 2;
      ctx.moveTo(-pw / 2 + pr, -ph / 2);
      ctx.arcTo(pw / 2, -ph / 2, pw / 2, ph / 2, pr);
      ctx.arcTo(pw / 2, ph / 2, -pw / 2, ph / 2, pr);
      ctx.arcTo(-pw / 2, ph / 2, -pw / 2, -ph / 2, pr);
      ctx.arcTo(-pw / 2, -ph / 2, pw / 2, -ph / 2, pr);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.fillText(price, 0, fs * 0.06);
      ctx.restore();
    }
    if (offer) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, (t - 1.4) / 0.5));
      ctx.font = '700 ' + fs * 0.62 + 'px "Hind Siliguri", sans-serif';
      ctx.lineWidth = fs * 0.09; ctx.strokeStyle = 'rgba(2,6,23,0.6)'; ctx.lineJoin = 'round';
      ctx.strokeText(offer, W / 2, H * 0.9);
      ctx.fillStyle = '#fde047';
      ctx.fillText(offer, W / 2, H * 0.9);
      ctx.restore();
    }
  }
  var previewAnim = { raf: 0, kind: '' };
  function stopPreviewAnim() { cancelAnimationFrame(previewAnim.raf); previewAnim.kind = ''; }
  function runPreview(kind) {
    stopPreviewAnim();
    previewAnim.kind = kind;
    var canvas = kind === 'motion' ? $('motionCanvas') : $('promoCanvas');
    var format = kind === 'motion' ? $('motionFormat').value : $('promoFormat').value;
    var size = outputSize(format, '720');
    canvas.width = size[0]; canvas.height = size[1];
    canvas.style.maxWidth = format === '16:9' ? '640px' : '400px';
    var dur = kind === 'motion' ? motionDuration() : 8;
    var t0 = performance.now();
    (function frame(now) {
      if (previewAnim.kind !== kind) return;
      var t = ((now - t0) / 1000) % (dur + 0.6);
      var ctx = canvas.getContext('2d');
      if (kind === 'motion') drawMotionFrame(ctx, size[0], size[1], Math.min(t, dur - 0.01));
      else drawPromoFrame(ctx, size[0], size[1], Math.min(t, dur - 0.01), dur);
      previewAnim.raf = requestAnimationFrame(frame);
    })(t0);
  }
  function renderMotionVideo() {
    var lines = motionLines();
    if (!lines.length) { setStatus('motionStatus', 'আগে লাইন লিখুন।', 'err'); return; }
    stopPreviewAnim();
    var btn = $('btnMotionRender'); btn.disabled = true;
    var format = $('motionFormat').value;
    var size = outputSize(format, '1080');
    var dur = motionDuration();
    var prep = motionVoiceBlob ? audioDurationOf(motionVoiceBlob) : Promise.resolve(0);
    prep.then(function (audioDur) {
      if (audioDur > 1) dur = Math.max(4, Math.min(60, audioDur + 0.4));
      setStatus('motionStatus', 'রেন্ডার হচ্ছে… ' + bnNum(dur.toFixed(1)) + ' সেকেন্ড।', 'busy');
      return recordVideo({
        canvas: $('motionCanvas'), W: size[0], H: size[1], duration: dur, fps: 30,
        draw: function (ctx, t) { drawMotionFrame(ctx, size[0], size[1], t); },
        voiceBlob: motionVoiceBlob, musicId: $('motionMusic').value,
        voiceVol: 100, musicVol: 22, duck: true,
        onProgress: function (pc) { $('motionProgress').value = pc; }
      });
    }).then(function (result) {
      btn.disabled = false;
      downloadBlob(result.blob, 'motion-text-video.' + result.ext);
      var v = $('motionVideo');
      if (v.src) URL.revokeObjectURL(v.src);
      v.src = URL.createObjectURL(result.blob); v.hidden = false;
      setStatus('motionStatus', '✅ টেক্সট ভিডিও তৈরি — ' + result.note
        + ' (' + (result.blob.size / 1048576).toFixed(2) + ' MB)।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('motionStatus', '❌ রেন্ডার ব্যর্থ: ' + e.message, 'err');
    });
  }
  function renderPromoVideo() {
    stopPreviewAnim();
    var btn = $('btnPromoRender'); btn.disabled = true;
    var format = $('promoFormat').value;
    var size = outputSize(format, '1080');
    var voiceText = $('promoVoiceText').value.trim();
    var dur = 8;
    var prep = Promise.resolve(null);
    if (voiceText) {
      setStatus('promoStatus', 'ফ্রি Edge ভয়েস বানানো হচ্ছে…', 'busy');
      var preset = TTS.EDGE_PRESETS[0];
      prep = TTS.edgeTtsMp3({ text: voiceText, voice: preset.voice, pitch: preset.pitch, rate: preset.rate })
        .catch(function (e) {
          setStatus('promoStatus', 'ভয়েস হয়নি (' + e.message + ') — ভয়েস ছাড়াই রেন্ডার হচ্ছে।', 'err');
          return null;
        });
    }
    prep.then(function (vBlob) {
      var durPrep = vBlob ? audioDurationOf(vBlob) : Promise.resolve(0);
      return durPrep.then(function (audioDur) {
        if (audioDur > 1) dur = Math.max(5, Math.min(30, audioDur + 1));
        setStatus('promoStatus', 'রেন্ডার হচ্ছে… ' + bnNum(dur.toFixed(1)) + ' সেকেন্ড।', 'busy');
        return recordVideo({
          canvas: $('promoCanvas'), W: size[0], H: size[1], duration: dur, fps: 30,
          draw: function (ctx, t) { drawPromoFrame(ctx, size[0], size[1], t, dur); },
          voiceBlob: vBlob, musicId: $('promoMusic').value,
          voiceVol: 100, musicVol: 22, duck: true,
          onProgress: function (pc) { $('promoProgress').value = pc; }
        });
      });
    }).then(function (result) {
      btn.disabled = false;
      downloadBlob(result.blob, 'product-promo.' + result.ext);
      var v = $('promoVideo');
      if (v.src) URL.revokeObjectURL(v.src);
      v.src = URL.createObjectURL(result.blob); v.hidden = false;
      setStatus('promoStatus', '✅ প্রোডাক্ট প্রোমো তৈরি — ' + result.note
        + ' (' + (result.blob.size / 1048576).toFixed(2) + ' MB)।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('promoStatus', '❌ রেন্ডার ব্যর্থ: ' + e.message, 'err');
    });
  }

  /* ================= refresh + events ================= */
  function refreshAll() {
    if (!P) return;
    if (P36) P36.normalizeProject(P);
    writeStoryForm();
    renderProjectList();
    renderCast();
    /* voice */
    $('bgmSelect').value = (P36 ? P36.effectiveMusicId(P) : P.music.track) || 'shanto-pad';
    $('voiceVol').value = P.music.voiceVol;
    $('musicVol').value = P.music.musicVol;
    $('voiceVolVal').textContent = bnNum(P.music.voiceVol);
    $('musicVolVal').textContent = bnNum(P.music.musicVol);
    $('ducking').checked = P.music.duck !== false;
    voiceTextFromScript();
    tele.takes = {}; tele.idx = 0;
    refreshTele();
    if (!voiceBlob) { $('voiceAudio').hidden = true; }
    /* render */
    $('renderFormat').value = P.render.format || P.format;
    $('renderRes').value = P.render.res || '1080';
    $('renderFps').value = P.render.fps || '30';
    $('watermarkText').value = P.watermark || '';
    $('renderSubtitles').checked = P.subtitles !== false;
    /* thumb + seo */
    writeThumbForm();
    refreshThumbSceneOptions();
    $('seoPlatform').value = P.seo.platform || 'youtube';
    $('seoLang').value = P.seo.lang || 'bangla';
    $('seoTitle').value = P.seo.title || '';
    $('seoDesc').value = P.seo.desc || '';
    $('seoTags').value = P.seo.tags || '';
    /* motion + promo */
    $('motionLines').value = P.motion.lines || '';
    $('motionAnim').value = P.motion.anim || 'pop';
    $('motionBg').value = P.motion.bg || 'violet-teal';
    $('motionFormat').value = P.motion.format || '9:16';
    $('motionFont').value = P.motion.font || "'Hind Siliguri', sans-serif";
    $('motionDuration').value = P.motion.duration || 0;
    $('motionLogo').value = P.motion.logo || '';
    $('motionMusic').value = P.motion.music || 'hasir-pluck';
    $('promoHeadline').value = P.promo.headline || '';
    $('promoPrice').value = P.promo.price || '';
    $('promoOffer').value = P.promo.offer || '';
    $('promoLayout').value = P.promo.layout || 'zoom';
    $('promoFormat').value = P.promo.format || '9:16';
    $('promoMusic').value = P.promo.music || 'utsahi';
    $('promoVoiceText').value = P.promo.voiceText || '';
    var wc = P.wordCaption || {};
    if ($('wordCaptionOn')) $('wordCaptionOn').checked = wc.on !== false;
    if ($('wordCaptionPreset')) $('wordCaptionPreset').value = wc.preset || 'karaoke';
    refreshP34UIs();
    refreshP36UIs();
    stylePickerUIs.forEach(function (ui) { ui.refresh(); });
    player.t = 0;
    if (currentStep === 'edit') { renderSceneList(); drawEditFrame(0); }
    if (currentStep === 'thumbseo') { drawThumb(); renderThumbCharGrid(); }
    updateStorageUsage();
  }
  function saveMotionPromo() {
    P.motion = { lines: $('motionLines').value, anim: $('motionAnim').value, bg: $('motionBg').value,
      format: $('motionFormat').value, font: $('motionFont').value,
      duration: parseInt($('motionDuration').value, 10) || 0, logo: $('motionLogo').value,
      music: $('motionMusic').value };
    P.promo = { headline: $('promoHeadline').value, price: $('promoPrice').value,
      offer: $('promoOffer').value, layout: $('promoLayout').value, format: $('promoFormat').value,
      music: $('promoMusic').value, voiceText: $('promoVoiceText').value };
    autosave();
  }

  function initStaticOptions() {
    if (P34 && $('wordCaptionPreset')) $('wordCaptionPreset').innerHTML = P34.wordPresetOptions('karaoke');
    $('projStyle').innerHTML = ENGINE.LOOKS.map(function (l) {
      return '<option value="' + l.id + '">' + esc(l.label) + '</option>';
    }).join('');
    $('projDialect').innerHTML = DATA.DIALECTS.map(function (d) {
      return '<option value="' + d.id + '">' + esc(d.label) + '</option>';
    }).join('');
    $('custOutfit').innerHTML = P40 ? P40.outfitOptionsHtml('')
      : ENGINE.OUTFITS.map(function (o) {
        return '<option value="' + o.id + '">' + esc(o.label) + '</option>';
      }).join('');
    if ($('custHair')) $('custHair').innerHTML = ENGINE.HAIR_STYLE_OPTIONS.map(function (o) {
      return '<option value="' + o.id + '">' + esc(o.label) + '</option>';
    }).join('');
    var bgmOpts = DATA.BGM.map(function (b) {
      return '<option value="' + b.id + '">' + esc(b.label) + '</option>';
    }).join('');
    $('bgmSelect').innerHTML = bgmOpts + (P36
      ? '<optgroup label="গানের মুড (Phase 36, নিজস্ব তৈরি)">'
        + P36.MUSIC_MOODS.map(function (m) {
            return '<option value="mood:' + m.id + '">' + esc(m.label) + '</option>';
          }).join('') + '</optgroup>'
      : '');
    $('motionMusic').innerHTML = bgmOpts;
    $('promoMusic').innerHTML = bgmOpts;
    $('sfxPreviewSelect').innerHTML = DATA.SFX.filter(function (s) { return s.id; }).map(function (s) {
      return '<option value="' + s.id + '">' + esc(s.label) + '</option>';
    }).join('');
    $('edgeVoice').innerHTML = TTS.EDGE_PRESETS.map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.label) + '</option>';
    }).join('');
    $('geminiVoice').innerHTML = TTS.GEMINI_VOICES.map(function (v) {
      return '<option value="' + v.id + '">' + esc(v.label) + '</option>';
    }).join('');
    var cc = combinationCount();
    $('charCountText').textContent = bnNum(cc.archetypes) + 'টি তৈরি চরিত্র ('
      + bnNum(cc.folders) + 'টি ফোল্ডার) · কাস্টমাইজ করে কোটি কোটি কম্বিনেশন — গায়ের রঙ '
      + bnNum(cc.skins) + ' × পোশাক ' + bnNum(cc.outfits) + ' × চুল ' + bnNum(cc.hairs)
      + ' × মুখ ' + bnNum(cc.faces) + ' × চোখ ' + bnNum(cc.eyes) + ' × নাক ' + bnNum(cc.noses)
      + ' × ঠোঁট ' + bnNum(cc.mouths) + ' × ভ্রু ' + bnNum(cc.brows) + ' × দাড়ি ' + bnNum(cc.beards)
      + ' × মাথার পোশাক ' + bnNum(cc.headwear) + ' × নকশা ' + bnNum(cc.patterns)
      + ' × চশমা ' + bnNum(cc.glasses) + ' × গড়ন ' + bnNum(cc.builds)
      + ' × উচ্চতা ' + bnNum(cc.heights) + ' × অনুপাত ' + bnNum(cc.proportions)
      + ' × আনুষঙ্গিক ' + bnNum(cc.accessories) + 'টি (একাধিক) × ৩-জোন পোশাকের রঙ'
      + ' × বয়সের প্রিসেট ' + bnNum(cc.ageGroups) + 'টি (বেবি→বয়স্ক)'
      + ' · ভিজ্যুয়াল স্টাইল ' + bnNum(cc.styles) + 'টি।';
  }

  var voiceCleanupUI = null;
  var brandKitUIs = [];
  var frameToolsUI = null;
  var builderExtrasUI = null;
  function refreshP34UIs() {
    brandKitUIs.forEach(function (ui) { if (ui) ui.refresh(); });
    if (voiceCleanupUI) voiceCleanupUI.refresh();
    if (frameToolsUI) frameToolsUI.refresh();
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
        onChange: function () { autosave(); drawEditFrame(player.t); },
        onSnapshot: function () { return snapshotFrame(); }
      });
    }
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
          if (currentStep === 'edit') drawEditFrame(player.t);
          if (currentStep === 'thumbseo') drawThumb();
        }
      }));
    });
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
          if (currentStep === 'edit') drawEditFrame(player.t);
          if (currentStep === 'thumbseo') drawThumb();
        }
      }));
    });
  }
  /* ================= Phase 37B adapter (features 3-10) ================= */
  var p37bUI = null;
  function p37bSceneAt(t) {
    var st = Math.max(0, t - introDur()), acc = 0;
    for (var i = 0; i < P.scenes.length; i++) {
      var d = P.scenes[i].duration || 4;
      if (st < acc + d || i === P.scenes.length - 1) {
        return { idx: i, local: Math.min(st - acc, d - 0.01) };
      }
      acc += d;
    }
    return { idx: 0, local: 0 };
  }
  function p37bAdapter() {
    return {
      app: 'cs2',
      getProject: function () { return P; },
      save: function () { autosave(); },
      draw: function () { if (currentStep === 'edit') drawEditFrame(player.t); },
      status: function (msg, kind) { setStatus('editStatus', msg, kind); },
      currentSceneIdx: function () { return p36CurrentSceneIdx(); },
      currentScene: function () { return P.scenes[p36CurrentSceneIdx()] || null; },
      drawFrame: function (ctx, W, H, t) { drawCs2Frame(ctx, W, H, t, normScenes(), {}); },
      drawTransparent: function (ctx, W, H, t) {
        if (!P.scenes.length) return;
        var at = p37bSceneAt(t);
        var raw = P.scenes[at.idx];
        var sc = ENGINE.normalizeScene(raw, at.idx);
        sc.characters.forEach(function (ch) {
          ENGINE.drawCharacterAt(ctx, W, H, H * 0.88, ch, at.local,
            { progress: sc.duration ? at.local / sc.duration : 0, speaking: ch.action === 'talk' });
        });
        if (P37B) P37B.drawSceneExtras(ctx, W, H, t, raw, P, {});
        var line = captionLineAt(raw, at.local);
        if (line && P37B) {
          P37B.drawSubtitle(ctx, W, H, line.text, {
            preset: (P.wordCaption || {}).preset || 'karaoke', progress: line.progress,
            color: raw.captionColor || '#ffffff', accent: '#fde047',
            size: raw.captionSize || 1, bgStyle: raw.captionBgStyle || 'dark',
            localT: at.local, dur: sc.duration
          }, P, raw);
        }
      },
      duration: function () { return totalWithBrand(); },
      format: function () { return P.format; },
      name: function () { return safeFileName(P.title || P.name, 'cartoon-video'); },
      alphaSize: function () { return outputSize(P.format, '720'); },
      subtitleCues: subtitleCues,
      downloadThumb: function () {
        thumbSelChar = -1;
        drawThumb();
        $('thumbCanvas').toBlob(function (b) {
          if (b) downloadBlob(b, safeFileName(P.title || P.name, 'thumbnail') + '-thumbnail.png');
        }, 'image/png');
      },
      canvasEl: function () { return $('editCanvas'); },
      musicSelectEl: function () { return $('bgmSelect'); },
      renderAt: function (fmt) {
        var size = outputSize(fmt, '720');
        var scenes = normScenes();
        return recordVideo({
          canvas: document.createElement('canvas'), W: size[0], H: size[1],
          duration: totalWithBrand(), fps: 30,
          draw: function (ctx, t) { drawCs2Frame(ctx, size[0], size[1], t, scenes, {}); },
          voiceBlob: voiceBlob, voiceDelay: introDur(),
          musicId: P36 ? P36.effectiveMusicId(P) : P.music.track,
          voiceVol: P.music.voiceVol, musicVol: P.music.musicVol, duck: P.music.duck,
          musicRate: P37B ? P37B.musicRate(P) : 1,
          onProgress: function () {}
        }).then(function (res) {
          return { blob: res.blob, ext: res.ext, W: size[0], H: size[1] };
        });
      },
      refreshHost: function () { refreshAll(); }
    };
  }
  function mountP37B() {
    if (!P37B || p37bUI || !$('p37bTools')) return;
    p37bUI = P37B.mountPanel($('p37bTools'), p37bAdapter());
  }
  function wireEvents() {
    mountP34UIs();
    mountP35UIs();
    mountP36UIs();
    mountP37Series();
    mountP37B();
    ['wordCaptionOn', 'wordCaptionPreset'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('change', function () {
        P.wordCaption = { on: $('wordCaptionOn').checked, preset: $('wordCaptionPreset').value };
        autosave(); drawEditFrame(player.t);
      });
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
        P34.downloadSubtitles(cues, pair[1], safeFileName(P.title || P.name, 'cartoon-video'));
        setStatus('subtitleStatus', '✅ .' + pair[1] + ' সাবটাইটেল ডাউনলোড হয়েছে (' + bnNum(cues.length) + 'টি লাইন, দৃশ্যের সময় অনুযায়ী)।', 'ok');
      });
    });
    document.querySelectorAll('#stepbar .stepbtn').forEach(function (b) {
      b.addEventListener('click', function () { gotoStep(b.getAttribute('data-step')); });
    });
    document.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () { gotoStep(b.getAttribute('data-goto')); });
    });

    /* home */
    $('startNew').addEventListener('click', function () {
      if (createProject('নতুন কার্টুন ভিডিও')) gotoStep('characters');
    });
    $('startOwnStory').addEventListener('click', function () {
      if (createProject('আমার গল্প')) { gotoStep('story'); $('scriptText').focus(); }
    });
    $('startReady').addEventListener('click', function () {
      $('readyStoriesCard').scrollIntoView({ behavior: 'smooth' });
    });
    $('importProjectInput').addEventListener('change', function (e) {
      var file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      file.text().then(function (text) {
        var data;
        try { data = JSON.parse(text); } catch (err) { throw new Error('JSON পড়া যায়নি।'); }
        if (!data || typeof data !== 'object' || !Array.isArray(data.scenes)) {
          throw new Error('এটি কার্টুন স্টুডিও ২-এর প্রজেক্ট ফাইল নয়।');
        }
        var base = defaultProject(data.name || 'ইমপোর্ট করা প্রজেক্ট');
        Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
        data.id = uid(); data.created = Date.now();
        P = data; voiceBlob = null;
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
      if (open) { if (openProject(open.getAttribute('data-proj-open'))) gotoStep('characters'); }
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
            var idx = readIndex().map(function (m) {
              if (m.id === id) m.name = proj.name;
              return m;
            });
            writeIndex(idx);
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
    $('readyStoryList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-story]');
      if (!btn) return;
      var st = DATA.STORIES.filter(function (s) { return s.id === btn.getAttribute('data-story'); })[0];
      if (st) loadReadyStory(st);
    });

    /* characters */
    $('charCatChips').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-cat]');
      if (!chip) return;
      selectedCat = chip.getAttribute('data-cat');
      renderCharCats(); renderCharGrid();
    });
    $('charGrid').addEventListener('click', function (e) {
      var cell = e.target.closest('[data-char]');
      if (!cell) return;
      document.querySelectorAll('#charGrid .charcell').forEach(function (c) { c.classList.remove('selected'); });
      cell.classList.add('selected');
      setCustChar(DATA.CHARACTERS[parseInt(cell.getAttribute('data-char'), 10)]);
    });
    ['custName', 'custOutfit', 'custHair', 'custAge', 'custAgeStage', 'custGlasses', 'custBeard', 'custCap']
      .forEach(function (id) {
        $(id).addEventListener('input', drawCustPreview);
        $(id).addEventListener('change', drawCustPreview);
      });
    /* keep age select and age-stage select in sync */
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
      if (!b) return;
      custChar.skinKey = b.getAttribute('data-skin');
      custChar.skin = ENGINE.SKIN_TONES[custChar.skinKey] || custChar.skin;
      if (builderExtrasUI) builderExtrasUI.refresh();
      renderCustSwatches(); drawCustPreview();
    });
    $('custColor').addEventListener('click', function (e) {
      var b = e.target.closest('[data-color]');
      if (!b) return;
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
    if ($('charSearch')) $('charSearch').addEventListener('input', function () {
      charSearchText = $('charSearch').value;
      renderCharGrid();
    });
    $('btnAddToCast').addEventListener('click', function () {
      var ch = clone(readCustChar());
      var existing = P.cast.findIndex(function (c) { return c.name === ch.name; });
      if (existing >= 0) P.cast[existing] = ch; else P.cast.push(ch);
      autosave(); renderCast();
      setStatus('charStatus', '✅ “' + ch.name + '” কাস্টে যোগ হয়েছে।', 'ok');
    });
    $('btnSaveMyChar').addEventListener('click', function () {
      var ch = clone(readCustChar());
      var list = myCharacters();
      var existing = list.findIndex(function (c) { return c.name === ch.name; });
      if (existing >= 0) list[existing] = ch; else list.push(ch);
      saveMyCharacters(list);
      renderMyChars();
      setStatus('charStatus', '✅ “' + ch.name + '” আমার চরিত্রে সংরক্ষিত — সব প্রজেক্টে পাবেন।', 'ok');
    });
    $('myCharGrid').addEventListener('click', function (e) {
      var del = e.target.closest('[data-mychar-del]');
      if (del) {
        var list = myCharacters();
        var removed = list.splice(parseInt(del.getAttribute('data-mychar-del'), 10), 1)[0];
        saveMyCharacters(list);
        renderMyChars();
        setStatus('charStatus', '“' + (removed ? removed.name : '') + '” মোছা হয়েছে।', 'ok');
        return;
      }
      var cell = e.target.closest('[data-mychar]');
      if (cell) setCustChar(myCharacters()[parseInt(cell.getAttribute('data-mychar'), 10)]);
    });
    $('castRow').addEventListener('click', function (e) {
      var edit = e.target.closest('[data-cast-edit]');
      var del = e.target.closest('[data-cast-del]');
      if (edit) {
        setCustChar(P.cast[parseInt(edit.getAttribute('data-cast-edit'), 10)]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (del) {
        P.cast.splice(parseInt(del.getAttribute('data-cast-del'), 10), 1);
        autosave(); renderCast();
      }
    });

    /* story */
    ['projTitle', 'projStyle', 'projFormat', 'projLength', 'projDialect', 'projIdea', 'scriptText']
      .forEach(function (id) {
        $(id).addEventListener('input', function () { readStoryForm(); autosave(); });
        $(id).addEventListener('change', function () { readStoryForm(); autosave(); });
      });
    $('btnHandoffScript').addEventListener('click', function () {
      $('scriptPrompt').value = buildScriptPrompt();
      setStatus('scriptAiStatus', 'প্রম্পট তৈরি — কপি করে Claude / ChatGPT / Gemini-তে পেস্ট করুন, উত্তর এনে নিচের স্ক্রিপ্ট বাক্সে পেস্ট করুন।', 'ok');
    });
    $('btnCopyScriptPrompt').addEventListener('click', function () {
      if (!$('scriptPrompt').value) $('scriptPrompt').value = buildScriptPrompt();
      copyText($('scriptPrompt').value, 'scriptAiStatus');
    });
    $('btnGeminiScript').addEventListener('click', function () {
      var btn = $('btnGeminiScript');
      btn.disabled = true;
      setStatus('scriptAiStatus', 'Gemini স্ক্রিপ্ট লিখছে…', 'busy');
      geminiText(buildScriptPrompt()).then(function (text) {
        btn.disabled = false;
        $('scriptText').value = cleanAiScript(text);
        readStoryForm(); autosave();
        setStatus('scriptAiStatus', '✅ স্ক্রিপ্ট তৈরি — নিচে দেখে ফরম্যাট যাচাই করুন।'
          + (TTS.failoverNote ? ' ' + TTS.failoverNote(text) : ''), 'ok');
        runScriptCheck();
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('scriptAiStatus', '❌ ' + e.message, 'err');
      });
    });
    function runScriptCheck() {
      readStoryForm();
      var res = checkScript(P.script, P);
      var html = '<ul class="checklist">';
      res.errors.forEach(function (m) { html += '<li class="bad">❌ ' + esc(m) + '</li>'; });
      res.warnings.forEach(function (m) { html += '<li class="warnli">⚠️ ' + esc(m) + '</li>'; });
      if (!res.errors.length) {
        html += '<li class="good">✅ ফরম্যাট ঠিক আছে — ' + bnNum(res.sceneCount || 0)
          + 'টি দৃশ্য, ' + bnNum(res.dlgCount || 0) + 'টি সংলাপের লাইন।</li>';
      }
      html += '</ul>';
      $('scriptCheckResult').innerHTML = html;
      return res;
    }
    $('btnCheckScript').addEventListener('click', runScriptCheck);
    $('btnScriptToScenes').addEventListener('click', function () {
      var res = runScriptCheck();
      if (res.errors.length) {
        setStatus('scriptStatus', 'আগে উপরের ভুলগুলো ঠিক করুন।', 'err');
        return;
      }
      P.scenes = scriptToScenes(P.script, P);
      if (P36) { P36.autoPlaceAmbience(P.scenes); P36.normalizeProject(P); }
      saveProject(true);
      voiceTextFromScript();
      refreshTele();
      var builtMsg = '✅ ' + bnNum(P.scenes.length) + 'টি দৃশ্য তৈরি, মোট প্রায় '
        + bnNum(scenesTotal().toFixed(1)) + ' সেকেন্ড। এখন Voice ধাপ — ভয়েস দিন, তারপর Edit-এ সাজান।';
      setStatus('scriptStatus', builtMsg, 'ok');
      refreshP36UIs();
      gotoStep('voice');
      setStatus('voiceStatus', builtMsg, 'ok');
    });

    /* voice tabs */
    $('voiceTabs').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-vtab]');
      if (!tab) return;
      document.querySelectorAll('#voiceTabs .tab2').forEach(function (b) {
        b.classList.toggle('active', b === tab);
      });
      document.querySelectorAll('[data-vpanel]').forEach(function (p) {
        p.hidden = p.getAttribute('data-vpanel') !== tab.getAttribute('data-vtab');
      });
      if (tab.getAttribute('data-vtab') === 'record') refreshTele();
    });
    $('voiceEngine').addEventListener('change', function () {
      ['edge', 'gemini', 'elevenlabs', 'cartesia', 'fish'].forEach(function (eng) {
        $('vbox-' + eng).hidden = eng !== $('voiceEngine').value;
      });
    });
    document.querySelectorAll('[data-loadvoices]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var eng = btn.getAttribute('data-loadvoices');
        var loaders = { elevenlabs: TTS.elevenLabsVoices, cartesia: TTS.cartesiaVoices, fish: TTS.fishVoices };
        btn.disabled = true;
        setStatus('voiceStatus', 'ভয়েস তালিকা আনা হচ্ছে…', 'busy');
        loaders[eng]().then(function (voices) {
          btn.disabled = false;
          var sel = $(eng + 'Voice');
          sel.innerHTML = (voices || []).map(function (v) {
            return '<option value="' + esc(v.id) + '">' + esc(v.label || v.name || v.id) + '</option>';
          }).join('');
          setStatus('voiceStatus', voices && voices.length
            ? '✅ ' + bnNum(voices.length) + 'টি ভয়েস পাওয়া গেছে।'
            : 'কোনো ভয়েস পাওয়া যায়নি — key ঠিক আছে কিনা দেখুন।', voices && voices.length ? 'ok' : 'err');
        }).catch(function (e) {
          btn.disabled = false;
          setStatus('voiceStatus', '❌ ' + e.message, 'err');
        });
      });
    });
    $('btnVoiceTextFromScript').addEventListener('click', function () {
      readStoryForm();
      var lines = voiceTextFromScript();
      setStatus('voiceStatus', lines.length
        ? 'স্ক্রিপ্ট থেকে ' + bnNum(lines.length) + 'টি লাইন আনা হয়েছে।'
        : 'স্ক্রিপ্টে কোনো লাইন নেই — আগে স্ক্রিপ্ট লিখুন।', lines.length ? 'ok' : 'err');
    });
    $('btnVoicePreviewLine').addEventListener('click', function () {
      var first = $('voiceText').value.split(/\n/).filter(function (l) { return l.trim(); })[0];
      if (!first) { setStatus('voiceStatus', 'আগে ভয়েসের লেখা দিন।', 'err'); return; }
      var btn = $('btnVoicePreviewLine'); btn.disabled = true;
      setStatus('voiceStatus', 'প্রিভিউ বানানো হচ্ছে…', 'busy');
      generateVoiceForText(first).then(function (blob) {
        btn.disabled = false;
        var audio = $('voiceAudio');
        if (audio.src) URL.revokeObjectURL(audio.src);
        audio.src = URL.createObjectURL(blob);
        audio.hidden = false;
        audio.play();
        setStatus('voiceStatus', '▶ প্রথম লাইনের প্রিভিউ চলছে।', 'ok');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('voiceStatus', '❌ ' + e.message, 'err');
      });
    });
    $('btnAiVoice').addEventListener('click', function () {
      var mode = $('voiceMode').value;
      var btn = $('btnAiVoice'); btn.disabled = true;
      if (mode === 'perline') {
        var lines = $('voiceText').value.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
        if (!lines.length) { btn.disabled = false; setStatus('voiceStatus', 'আগে ভয়েসের লেখা দিন।', 'err'); return; }
        setStatus('voiceStatus', 'লাইন ধরে ভয়েস বানানো হচ্ছে (০/' + bnNum(lines.length) + ')…', 'busy');
        var buffers = [];
        var chain = Promise.resolve();
        lines.forEach(function (line, i) {
          chain = chain.then(function () {
            setStatus('voiceStatus', 'লাইন ধরে ভয়েস বানানো হচ্ছে (' + bnNum(i + 1) + '/' + bnNum(lines.length) + ')…', 'busy');
            return generateVoiceForText(line).then(decodeBlobToBuffer).then(function (buf) { buffers.push(buf); });
          });
        });
        chain.then(function () { return buffersToWavBlob(buffers, 0.25); })
          .then(function (blob) {
            btn.disabled = false;
            setVoiceBlob(blob, 'AI ভয়েস (লাইন ধরে)');
            setStatus('voiceStatus', '✅ ভয়েস তৈরি ও জোড়া দেওয়া হয়েছে। শুনে দেখুন।', 'ok');
          }).catch(function (e) {
            btn.disabled = false;
            setStatus('voiceStatus', '❌ ' + e.message, 'err');
          });
      } else {
        var text = $('voiceText').value.trim();
        if (!text) { btn.disabled = false; setStatus('voiceStatus', 'আগে ভয়েসের লেখা দিন।', 'err'); return; }
        setStatus('voiceStatus', 'AI ভয়েস বানানো হচ্ছে…', 'busy');
        generateVoiceForText(text).then(function (blob) {
          btn.disabled = false;
          setVoiceBlob(blob, 'AI ভয়েস');
          setStatus('voiceStatus', '✅ ভয়েস তৈরি। শুনে দেখুন।', 'ok');
        }).catch(function (e) {
          btn.disabled = false;
          setStatus('voiceStatus', '❌ ' + e.message, 'err');
        });
      }
    });
    $('voiceFile').addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      /* Phase 36: optional quiet-voice auto-loud on import */
      if (P36 && P.p36 && P.p36.normalizeVoice) {
        setStatus('voiceStatus', 'ভয়েসের শব্দ সমান করা হচ্ছে…', 'busy');
        P36.normalizeBlob(file).then(function (blob) {
          setVoiceBlob(blob, 'আপলোড (শব্দ সমান করা): ' + file.name);
          setStatus('voiceStatus', '✅ ভয়েস ফাইল নেওয়া হয়েছে ও শব্দ সমান করা হয়েছে: ' + file.name, 'ok');
          refreshP36UIs();
        }).catch(function () {
          setVoiceBlob(file, 'আপলোড করা ফাইল: ' + file.name);
          setStatus('voiceStatus', 'শব্দ সমান করা যায়নি — আসল ফাইলটাই নেওয়া হয়েছে: ' + file.name, 'ok');
          refreshP36UIs();
        });
        return;
      }
      setVoiceBlob(file, 'আপলোড করা ফাইল: ' + file.name);
      setStatus('voiceStatus', '✅ ভয়েস ফাইল নেওয়া হয়েছে: ' + file.name, 'ok');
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
      /* Phase 36: choosing a mood in this select drives p36.musicMood */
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
    $('btnSfxPreview').addEventListener('click', function () {
      renderSfxBuffer($('sfxPreviewSelect').value).then(function (buf) { playBuffer(buf, 0.9); });
    });

    /* edit */
    $('btnPlayPause').addEventListener('click', togglePlayer);
    $('scrub').addEventListener('input', function () {
      stopPlayer();
      player.t = totalWithBrand() * ($('scrub').value / 1000);
      drawEditFrame(player.t);
    });
    $('btnAddScene').addEventListener('click', function () {
      P.scenes.push({
        duration: 4, set: 'village-home-interior', timeOfDay: 'day',
        /* Phase 36: new scenes start with a static camera */
        camera: 'static', lighting: 'auto', furniture: 'auto', room: null,
        wallDecor: 'auto', mode: 'normal', props: [],
        ambience: P36 ? P36.ambienceForScene({ set: 'village-home-interior', narration: '', dialogue: [] }) : '',
        characters: P.cast.slice(0, 2).map(function (c, i) {
          var ch = clone(c); ch.expression = 'neutral'; ch.pose = 'stand';
          ch.action = 'idle'; ch.position = ch.position || 'stand';
          ch.x = i === 0 ? 0.32 : 0.68; ch.flip = i === 1;
          return ch;
        }),
        dialogue: [], narration: '', subtitle: true, captionText: '',
        captionColor: '#ffffff',
        captionSize: P.p36 && P.p36.subtitleSize ? P.p36.subtitleSize / 100 : 1,
        captionBg: true, sfx: ''
      });
      autosave(); renderSceneList(); drawEditFrame(player.t);
    });
    $('btnScenesFromScript').addEventListener('click', function () {
      if (!P.script.trim()) { setStatus('editStatus', 'স্ক্রিপ্ট খালি — আগে “গল্প ও Script” ধাপে লিখুন।', 'err'); return; }
      if (P.scenes.length && !window.confirm('বর্তমান দৃশ্যগুলো স্ক্রিপ্ট থেকে নতুন করে বানানো হবে — Edit-এর বদলগুলো হারিয়ে যাবে। চলবে?')) return;
      P.scenes = scriptToScenes(P.script, P);
      autosave(); renderSceneList(); player.t = 0; drawEditFrame(0);
      setStatus('editStatus', '✅ স্ক্রিপ্ট থেকে ' + bnNum(P.scenes.length) + 'টি দৃশ্য আবার তৈরি।', 'ok');
    });
    $('sceneList').addEventListener('input', onSceneField);
    $('sceneList').addEventListener('change', onSceneField);
    function onSceneField(e) {
      if (P36 && P36.handleSceneCardChange(e, p36Adapter())) return;
      var el = e.target;
      var si = el.getAttribute('data-sc');
      var field = el.getAttribute('data-field');
      if (si == null || !field) return;
      var sc = P.scenes[parseInt(si, 10)];
      if (!sc) return;
      var ci = el.getAttribute('data-ci');
      if (ci != null) {
        var ch = sc.characters[parseInt(ci, 10)];
        if (!ch) return;
        if (field === 'charname') {
          var base = P.cast.filter(function (c) { return c.name === el.value; })[0];
          if (base) {
            var keep = { expression: ch.expression, pose: ch.pose, action: ch.action,
              x: ch.x, flip: ch.flip, position: ch.position, ageStage: ch.ageStage,
              handItem: ch.handItem, accessories: ch.accessories };
            sc.characters[parseInt(ci, 10)] = Object.assign(clone(base), keep);
          } else ch.name = el.value;
        } else if (field === 'x') ch.x = parseInt(el.value, 10) / 100;
        else ch[field] = el.value;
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
      } else if (field === 'captionSize') {
        sc.captionSize = parseInt(el.value, 10) / 100;
      } else if (field === 'captionBg') {
        sc.captionBg = el.checked;
      } else {
        sc[field] = el.value;
      }
      autosave();
      drawEditFrame(player.t);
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
              autosave(); renderSceneList(); drawEditFrame(player.t);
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
      function swap(a, b) {
        if (b < 0 || b >= P.scenes.length) return;
        var tmp = P.scenes[a]; P.scenes[a] = P.scenes[b]; P.scenes[b] = tmp;
        autosave(); renderSceneList(); drawEditFrame(player.t);
      }
      if (up) swap(parseInt(up.getAttribute('data-scene-up'), 10), parseInt(up.getAttribute('data-scene-up'), 10) - 1);
      else if (down) swap(parseInt(down.getAttribute('data-scene-down'), 10), parseInt(down.getAttribute('data-scene-down'), 10) + 1);
      else if (del) {
        var i = parseInt(del.getAttribute('data-scene-del'), 10);
        if (window.confirm('দৃশ্য ' + bnNum(i + 1) + ' মুছে ফেলবেন?')) {
          P.scenes.splice(i, 1);
          autosave(); renderSceneList(); drawEditFrame(player.t);
        }
      } else if (prev) {
        stopPlayer();
        player.t = sceneStartTime(parseInt(prev.getAttribute('data-scene-preview'), 10)) + 0.4;
        drawEditFrame(player.t);
        $('editCanvas').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (charAdd) {
        var si = parseInt(charAdd.getAttribute('data-scene-char-add'), 10);
        var sc = P.scenes[si];
        if (sc.characters.length >= 5) { setStatus('editStatus', 'এক দৃশ্যে সর্বোচ্চ ৫টি চরিত্র।', 'err'); return; }
        var base = P.cast[sc.characters.length % Math.max(1, P.cast.length)] || { name: 'চরিত্র', outfit: 'panjabi-topi', color: '#0d9488' };
        var ch = clone(base);
        ch.expression = 'neutral'; ch.pose = 'stand';
        ch.x = 0.2 + sc.characters.length * 0.18;
        sc.characters.push(ch);
        autosave(); renderSceneList(); drawEditFrame(player.t);
      } else if (charDel) {
        var parts = charDel.getAttribute('data-scene-char-del').split(':');
        P.scenes[parseInt(parts[0], 10)].characters.splice(parseInt(parts[1], 10), 1);
        autosave(); renderSceneList(); drawEditFrame(player.t);
      }
    });

    /* render */
    $('btnRender').addEventListener('click', function () {
      /* Phase 36 soft guard: preview first (never blocks forever) */
      if (P36 && P36.renderGuard(p36Adapter())) return;
      renderMainVideo();
    });
    ['renderFormat', 'renderRes', 'renderFps', 'watermarkText', 'renderSubtitles'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        P.render = { format: $('renderFormat').value, res: $('renderRes').value, fps: $('renderFps').value };
        P.watermark = $('watermarkText').value.trim();
        P.subtitles = $('renderSubtitles').checked;
        autosave();
      });
    });

    /* thumbnail */
    ['thumbSize', 'thumbBgMode', 'thumbSceneIdx', 'thumbText1', 'thumbText2', 'thumbHighlight',
     'thumbTemplate', 'thumbFontSize', 'thumbTextColor', 'thumbOutlineColor', 'thumbShadow']
      .forEach(function (id) {
        $(id).addEventListener('input', drawThumb);
        $(id).addEventListener('change', drawThumb);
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
    $('thumbCharGrid').addEventListener('click', function (e) {
      var cell = e.target.closest('[data-thumbchar]');
      if (!cell) return;
      var pool = $('thumbCharGrid')._pool || [];
      var ch = pool[parseInt(cell.getAttribute('data-thumbchar'), 10)];
      if (!ch) return;
      P.thumb.chars.push({ char: clone(ch), x: 0.28 + (P.thumb.chars.length % 3) * 0.22, y: 0.92, scale: 1 });
      thumbSelChar = P.thumb.chars.length - 1;
      $('thumbCharSize').value = 100;
      $('thumbCharSizeVal').textContent = bnNum(100);
      autosave(); drawThumb();
      setStatus('thumbStatus', '✅ “' + ch.name + '” থাম্বনেইলে যোগ হয়েছে — টেনে জায়গা বদলান।', 'ok');
    });
    $('thumbCharSize').addEventListener('input', function () {
      $('thumbCharSizeVal').textContent = bnNum($('thumbCharSize').value);
      if (thumbSelChar >= 0 && P.thumb.chars[thumbSelChar]) {
        P.thumb.chars[thumbSelChar].scale = parseInt($('thumbCharSize').value, 10) / 100;
        autosave(); drawThumb();
      }
    });
    $('btnThumbRemoveChar').addEventListener('click', function () {
      if (thumbSelChar < 0 || !P.thumb.chars[thumbSelChar]) {
        setStatus('thumbStatus', 'আগে থাম্বনেইলের একটি চরিত্রে ক্লিক করে বাছুন।', 'err');
        return;
      }
      P.thumb.chars.splice(thumbSelChar, 1);
      thumbSelChar = -1;
      autosave(); drawThumb();
    });
    /* drag characters on the thumbnail */
    var drag = null;
    var thumbCanvas = $('thumbCanvas');
    function thumbPos(e) {
      var rect = thumbCanvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
    }
    thumbCanvas.addEventListener('pointerdown', function (e) {
      var pos = thumbPos(e);
      var best = -1, bestDist = 0.22;
      (P.thumb.chars || []).forEach(function (item, i) {
        var d = Math.hypot(item.x - pos.x, (item.y - 0.22) - pos.y);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      if (best >= 0) {
        thumbSelChar = best;
        drag = { idx: best, dx: P.thumb.chars[best].x - pos.x, dy: P.thumb.chars[best].y - pos.y };
        $('thumbCharSize').value = Math.round((P.thumb.chars[best].scale || 1) * 100);
        $('thumbCharSizeVal').textContent = bnNum($('thumbCharSize').value);
        thumbCanvas.setPointerCapture(e.pointerId);
        drawThumb();
      }
    });
    thumbCanvas.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var pos = thumbPos(e);
      var item = P.thumb.chars[drag.idx];
      item.x = Math.max(0.05, Math.min(0.95, pos.x + drag.dx));
      item.y = Math.max(0.3, Math.min(1.05, pos.y + drag.dy));
      drawThumb();
    });
    thumbCanvas.addEventListener('pointerup', function () {
      if (drag) { drag = null; autosave(); }
    });
    $('btnThumbDownload').addEventListener('click', function () {
      thumbSelChar = -1;
      drawThumb();
      thumbCanvas.toBlob(function (b) {
        if (!b) { setStatus('thumbStatus', 'থাম্বনেইল বানানো যায়নি।', 'err'); return; }
        downloadBlob(b, safeFileName(P.title || P.name, 'thumbnail') + '-thumbnail.png');
        setStatus('thumbStatus', '✅ থাম্বনেইল PNG ডাউনলোড হয়েছে (' + thumbCanvas.width + '×' + thumbCanvas.height + ')।', 'ok');
      }, 'image/png');
    });

    /* SEO */
    $('btnSeoPrompt').addEventListener('click', function () {
      $('seoPrompt').value = buildSeoPrompt();
      autosave();
      setStatus('seoStatus', 'প্রম্পট তৈরি — কপি করে যেকোনো AI-তে পেস্ট করুন, উত্তর এনে নিচে পেস্ট করুন।', 'ok');
    });
    $('btnCopySeoPrompt').addEventListener('click', function () {
      if (!$('seoPrompt').value) $('seoPrompt').value = buildSeoPrompt();
      copyText($('seoPrompt').value, 'seoStatus');
    });
    $('btnSeoParse').addEventListener('click', function () {
      var seo = parseSeoText($('seoPaste').value);
      if (!seo) {
        setStatus('seoStatus', 'উত্তরে Title:/Description:/Tags: ফরম্যাট পাওয়া যায়নি।', 'err');
        return;
      }
      applySeo(seo);
      setStatus('seoStatus', '✅ ঘরগুলো ভরা হয়েছে — দেখে কপি করুন।', 'ok');
    });
    $('btnSeoGemini').addEventListener('click', function () {
      var btn = $('btnSeoGemini'); btn.disabled = true;
      setStatus('seoStatus', 'Gemini SEO লিখছে…', 'busy');
      geminiText(buildSeoPrompt()).then(function (text) {
        btn.disabled = false;
        var seo = parseSeoText(text);
        if (seo) {
          applySeo(seo);
          setStatus('seoStatus', '✅ SEO তৈরি — ঘরগুলো দেখে কপি করুন।', 'ok');
        } else {
          $('seoPaste').value = text;
          setStatus('seoStatus', 'উত্তর এসেছে কিন্তু ফরম্যাট মেলেনি — নিচের বাক্সে রেখে দেওয়া হলো।', 'err');
        }
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('seoStatus', '❌ ' + e.message, 'err');
      });
    });
    ['seoTitle', 'seoDesc', 'seoTags', 'seoPlatform', 'seoLang'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        P.seo.title = $('seoTitle').value;
        P.seo.desc = $('seoDesc').value;
        P.seo.tags = $('seoTags').value;
        P.seo.platform = $('seoPlatform').value;
        P.seo.lang = $('seoLang').value;
        autosave();
      });
    });
    document.querySelectorAll('[data-copyfield]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var field = $(btn.getAttribute('data-copyfield'));
        if (!field.value.trim()) { setStatus('seoStatus', 'ঘরটি খালি।', 'err'); return; }
        copyText(field.value, 'seoStatus');
      });
    });

    /* motion + promo */
    ['motionLines', 'motionAnim', 'motionBg', 'motionFormat', 'motionFont', 'motionDuration',
     'motionLogo', 'motionMusic', 'promoHeadline', 'promoPrice', 'promoOffer', 'promoLayout',
     'promoFormat', 'promoMusic', 'promoVoiceText'].forEach(function (id) {
      $(id).addEventListener('input', saveMotionPromo);
      $(id).addEventListener('change', saveMotionPromo);
    });
    $('motionVoiceFile').addEventListener('change', function (e) {
      motionVoiceBlob = e.target.files[0] || null;
      setStatus('motionStatus', motionVoiceBlob
        ? '✅ ভয়েস ফাইল নেওয়া হয়েছে: ' + motionVoiceBlob.name
        : 'ভয়েস ফাইল সরানো হয়েছে।', 'ok');
    });
    $('btnMotionAiVoice').addEventListener('click', function () {
      var lines = motionLines();
      if (!lines.length) { setStatus('motionStatus', 'আগে লাইন লিখুন।', 'err'); return; }
      var btn = $('btnMotionAiVoice'); btn.disabled = true;
      setStatus('motionStatus', 'ফ্রি Edge ভয়েস বানানো হচ্ছে…', 'busy');
      var preset = TTS.EDGE_PRESETS[0];
      TTS.edgeTtsMp3({ text: lines.join('। '), voice: preset.voice, pitch: preset.pitch, rate: preset.rate })
        .then(function (blob) {
          btn.disabled = false;
          motionVoiceBlob = blob;
          setStatus('motionStatus', '✅ AI ভয়েস তৈরি — রেন্ডারে যোগ হবে।', 'ok');
        }).catch(function (e) {
          btn.disabled = false;
          setStatus('motionStatus', '❌ ' + e.message, 'err');
        });
    });
    $('btnMotionPreview').addEventListener('click', function () { runPreview('motion'); });
    $('btnMotionRender').addEventListener('click', renderMotionVideo);
    $('promoImage').addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var img = new Image();
      img.onload = function () {
        promoImage = img;
        setStatus('promoStatus', '✅ ছবি নেওয়া হয়েছে — প্রিভিউ দেখুন।', 'ok');
        runPreview('promo');
      };
      img.onerror = function () { setStatus('promoStatus', 'ছবিটি পড়া যায়নি।', 'err'); };
      img.src = URL.createObjectURL(file);
    });
    $('btnPromoPreview').addEventListener('click', function () { runPreview('promo'); });
    $('btnPromoRender').addEventListener('click', renderPromoVideo);
  }

  /* ================= init ================= */
  function init() {
    initStaticOptions();
    renderCharCats();
    renderCharGrid();
    renderMyChars();
    renderReadyStories();
    setCustChar(DATA.CHARACTERS[0]);
    wireEvents();
    var currentId = localStorage.getItem(LS_CURRENT);
    var idx = readIndex();
    if (currentId && loadProjectData(currentId)) {
      P = loadProjectData(currentId);
      refreshAll();
      loadVoiceBlob();
    } else if (idx.length) {
      openProject(idx[0].id);
    } else {
      createProject('নতুন কার্টুন ভিডিও');
    }
    gotoStep('home');
    handleDeepLink();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.CartoonStudio2 = {
    getProject: function () { return P; },
    drawFrame: drawCs2Frame, subtitleCues: subtitleCues,
    totalWithBrand: totalWithBrand, gotoStep: gotoStep,
    outputSize: outputSize, snapshotFrame: snapshotFrame,
    drawEditFrame: drawEditFrame, renderSceneList: renderSceneList,
    getVoiceBlob: function () { return voiceBlob; },
    /* Phase 36 hooks for verification */
    getAdapter: p36Adapter, getP37BAdapter: p37bAdapter, scriptToScenes: scriptToScenes,
    checkScript: checkScript, buildScriptPrompt: buildScriptPrompt
  };
})();
