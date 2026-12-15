/**
 * Motion Creator 2 — Phase 1 gaps (G25, G26, G20, G30, G12, G16, G28, G29, G31, G18)
 * --------------------------------------------------------------------------------
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces one
 * without calling the original, so later gap files (gaps2, gaps3) chain on top.
 *
 * Hook points used (all in motion_creator_2.js):
 *  G25/G26  wrap showExportModal (~6418) — real MediaRecorder export + picker
 *  G20      wrap renderStudioHtml (~3789) — Save/Load buttons in the top bar;
 *           wrap updateView (~2656) — delegated binding + autosave start
 *  G30      scheduler queue key 'munajat-scheduler-queue-v1' (read from
 *           scheduler/scheduler.html) — entry pushed in the scheduler's own
 *           shape {id, filename, title, caption, platform, scheduled_at,
 *           privacy, approved, status, url, source} + extra mc2Project
 *  G12      wrap renderCanvas (~5320) — intro overlay on scene 0;
 *           wrap renderInspectorBody (~4338) — Logo-intro picker on scene 0
 *  G16      wrap setupCanvas (~5262) — 0.5x backing store in Light mode
 *  G28      MC2.bgmTracks extended (+8 original synth tracks);
 *           wrap playSynthesizedBgm (~6111) + wrap togglePlay (~6280);
 *           wrap renderAudioSubTabContent (~4153, sub 'bgm') — upload UI
 *  G29      wrap playSfx (~6233) — 6 new synth types + own-SFX upload;
 *           wrap renderAudioSubTabContent (~4153, sub 'sfx')
 *  G31      wrap bindWizardEvents (~3287) — "Claude বেছে দিক" now really
 *           matches (colour distance + topic light/dark); shared helper
 *           MC2.gaps1.autoPickStyle(topic, brandColor); Smart Auto Look
 *           button added via renderDesignSubTabContent (~4032, sub 'style')
 *  G18      wrap renderCanvas — lower-third + corner logo overlays;
 *           wrap renderDesignSubTabContent (~4032, sub 'brand') — fields
 *
 * Free tier / BYOK only. No paid service, no secret, no copied branding,
 * artwork, icon library or proprietary format. All code here is original.
 */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── constants ─────────────────────────────────────────────────────────── */
  var KEY_PROJECTS = 'mm2_projects_v1';
  var KEY_AUTOSAVE = 'mm2_autosave_v1';
  var SCHED_KEY = 'munajat-scheduler-queue-v1'; // scheduler/scheduler.html reads this
  var MAX_KEEP_BYTES = 2 * 1024 * 1024; // 2 MB — data-URL keep limit

  var LOGO_INTROS = [
    { id: 'none', name: 'বন্ধ (কোনো ইন্ট্রো নয়)' },
    { id: 'fade-zoom', name: 'Fade Zoom — ধীরে বড় হয়ে আসা' },
    { id: 'spin-in', name: 'Spin In — ঘুরে আসা' },
    { id: 'slide-in', name: 'Slide In — পাশ থেকে স্লাইড' },
    { id: 'draw-on', name: 'Draw On — বৃত্ত এঁকে আসা' },
    { id: 'glitch', name: 'Glitch — গ্লিচ ঝাঁকুনি' },
    { id: 'bounce-in', name: 'Bounce In — লাফিয়ে আসা' },
    { id: 'blur-in', name: 'Blur In — ঝাপসা থেকে স্পষ্ট' },
    { id: 'flip-in', name: 'Flip In — উল্টে আসা' },
    { id: 'wipe-in', name: 'Wipe In — মুছে আসা' },
    { id: 'pop-in', name: 'Pop In — পপ করে আসা' },
    { id: 'rotate-in', name: 'Rotate In — ঘূর্ণন' },
    { id: 'scale-pulse', name: 'Scale Pulse — স্পন্দন' },
    { id: 'neon-flicker', name: 'Neon Flicker — নিয়ন ঝলকানি' },
    { id: 'split-reveal', name: 'Split Reveal — দুই ভাগে খোলা' },
    { id: 'orbit-in', name: 'Orbit In — কক্ষপথে ঘুরে আসা' }
  ];

  // 8 NEW original synthesized BGM tracks (same technique as the built-in 10:
  // name/id keywords map to a note set + wave type + step time in the wrapper).
  var NEW_BGM = [
    { id: 'ramadan_night', name: 'Ramadan Night', category: 'story', badge: 'ইসলামিক', desc: 'রমজান, ইফতার ও শান্ত রাতের সুর — নরম ও আধ্যাত্মিক', bpm: 96, mood: 'islamic' },
    { id: 'wedding_joy', name: 'Wedding Joy', category: 'cinematic', badge: 'বিয়ে', desc: 'বিয়ে ও আনন্দের অনুষ্ঠান — উজ্জ্বল ও উৎসবমুখর', bpm: 118, mood: 'wedding' },
    { id: 'rainy_day', name: 'Rainy Day Calm', category: 'story', badge: 'বৃষ্টি', desc: 'বৃষ্টির দিনের শান্ত মেলোডি — নরম ও ধীর', bpm: 76, mood: 'rain' },
    { id: 'festival_dhol', name: 'Festival Dhol Beat', category: 'promo', badge: 'উৎসব', desc: 'পহেলা বৈশাখ ও উৎসব — ঢোলের তালে জমজমাট', bpm: 132, mood: 'festival' },
    { id: 'docu_calm', name: 'Documentary Calm', category: 'story', badge: 'ডকু', desc: 'ডকুমেন্টারি ও তথ্যচিত্র — গম্ভীর ও শান্ত', bpm: 90, mood: 'documentary' },
    { id: 'breaking_news', name: 'Breaking News', category: 'business', badge: 'ব্রেকিং', desc: 'ব্রেকিং নিউজ ও জরুরি খবর — দ্রুত ও টানটান', bpm: 130, mood: 'news' },
    { id: 'romantic_soft', name: 'Romantic Soft', category: 'story', badge: 'রোমান্টিক', desc: 'ভালোবাসার গল্প — মিষ্টি ও নরম সুর', bpm: 82, mood: 'romantic' },
    { id: 'eid_celebration', name: 'Eid Celebration', category: 'kids', badge: 'ঈদ', desc: 'ঈদ ও উৎসবের আনন্দ — চঞ্চল ও খুশির সুর', bpm: 126, mood: 'eid' }
  ];

  // Original synth patterns for the 8 new tracks (notes in Hz).
  var NEW_BGM_PATTERNS = {
    ramadan:     { notes: [110, 130.81, 164.81, 196, 220, 261.63], type: 'sine', step: 0.30, pulse: false },
    wedding:     { notes: [261.63, 329.63, 392, 523.25, 659.25, 587.33], type: 'triangle', step: 0.18, pulse: false },
    rain:        { notes: [220, 261.63, 293.66, 329.63, 392], type: 'sine', step: 0.32, pulse: false },
    festival:    { notes: [146.83, 174.61, 220, 261.63, 293.66, 349.23], type: 'triangle', step: 0.15, pulse: true },
    documentary: { notes: [174.61, 196, 220, 261.63, 293.66, 329.63], type: 'triangle', step: 0.26, pulse: false },
    breaking:    { notes: [220, 233.08, 220, 261.63, 220, 311.13, 233.08], type: 'sawtooth', step: 0.13, pulse: true },
    romantic:    { notes: [246.94, 293.66, 329.63, 392, 440, 493.88], type: 'sine', step: 0.24, pulse: false },
    eid:         { notes: [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25], type: 'triangle', step: 0.16, pulse: false }
  };

  var NEW_SFX = [
    { id: 'applause', label: '👏 Applause / হাততালি' },
    { id: 'drumroll', label: '🥁 Drumroll / ড্রাম রোল' },
    { id: 'camera', label: '📸 Camera / ক্যামেরা ক্লিক' },
    { id: 'notification', label: '🔔 Notification / নোটিফিকেশন চাইম' },
    { id: 'sweep', label: '🌊 Sweep / সুইপ ট্রানজিশন' },
    { id: 'whoosh2', label: '💨 Whoosh 2 / লম্বা সুইশ' }
  ];

  /* ── gaps1 state (all new state lives here) ────────────────────────────── */
  MC2.gaps1 = MC2.gaps1 || {};
  var G = MC2.gaps1;
  G.exportOpts = G.exportOpts || { format: 'webm', res: '720p' };
  G.lastExportFileName = G.lastExportFileName || null;
  G.customAudio = G.customAudio || null;
  G._customSrc = G._customSrc || null;
  G._exporting = false;
  G._exportDest = null;
  G._exportTimer = null;
  G._exportEscHandler = null;
  G._delegatedBound = false;
  G._autosaveStarted = false;
  G._noiseBuf = null;
  G.logoIntros = LOGO_INTROS;
  G.newBgmTracks = NEW_BGM;
  G.newSfx = NEW_SFX;

  /* ── small helpers ─────────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function toast(title, msg) {
    if (typeof showToast === 'function') { try { showToast(title, msg); return; } catch (e) {} }
    if (window.console) console.log('[MC2 gaps1] ' + title + ' — ' + (msg || ''));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function slug(s) {
    return String(s || 'motion-creator-2').trim().replace(/\s+/g, '-').replace(/[^\w\-\u0980-\u09FF]+/g, '').slice(0, 40) || 'motion-creator-2';
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
  }
  function totalDuration() {
    if (!MC2.project || !MC2.project.scenes) return 0;
    return MC2.project.scenes.reduce(function (acc, s) { return acc + (parseFloat(s.duration) || 3.4); }, 0);
  }
  function ensureDefaults(p) {
    if (!p) return p;
    if (!p.previewQuality) p.previewQuality = 'full'; // 'light' | 'full'
    if (!p.logoIntro) p.logoIntro = 'fade-zoom';
    if (!p.lowerThird) p.lowerThird = { name: p.brand || '', title: '', phone: '', show: false };
    else if (typeof p.lowerThird.show === 'undefined') p.lowerThird.show = false;
    if (!p.cornerLogo) p.cornerLogo = { show: false };
    if (!Array.isArray(p.customSfx)) p.customSfx = [];
    return p;
  }
  function hexRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    if (h.length !== 6) return null;
    var n = parseInt(h, 16);
    if (isNaN(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(rgb) { return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; }
  function colorDist(a, b) {
    var d0 = a[0] - b[0], d1 = a[1] - b[1], d2 = a[2] - b[2];
    return Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2);
  }
  function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function easeOutBack(p) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }
  function easeOutBounce(p) {
    var n1 = 7.5625, d1 = 2.75;
    if (p < 1 / d1) return n1 * p * p;
    if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
    if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
    return n1 * (p -= 2.625 / d1) * p + 0.984375;
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
    else { ctx.beginPath(); ctx.rect(x, y, w, h); }
  }

  /* ── injected CSS (all classes prefixed mc2g1-) ───────────────────────── */
  function injectCss() {
    if ($('mc2g1Style')) return;
    var st = document.createElement('style');
    st.id = 'mc2g1Style';
    st.textContent = [
      '.mc2g1-export-opts{margin:4px 0 12px;padding:12px;border:1px solid #28354f;border-radius:10px;background:#0b1120;text-align:left}',
      '.mc2g1-pill-row{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}',
      '.mc2g1-pill{background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:999px;font-size:12px;cursor:pointer;font-weight:600}',
      '.mc2g1-pill.active{background:#eab308;color:#0b0f19;border-color:#eab308;font-weight:800}',
      '.mc2g1-note{font-size:11px;color:#94a3b8;line-height:1.55}',
      '.mc2g1-warn{color:#fbbf24}',
      '.mc2g1-block{margin-top:16px;border-top:1px solid #1e293b;padding-top:12px}',
      '.mc2g1-block-title{font-size:12px;font-weight:800;color:#f8fafc;margin-bottom:6px}',
      '.mc2g1-file{font-size:12px;color:#cbd5e1;width:100%}',
      '.mc2g1-mini-btn{background:#161f31;border:1px solid #28354f;color:#eab308;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer}',
      '.mc2g1-mini-btn:hover{border-color:#eab308}',
      '.mc2g1-modal{position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:999999}',
      '.mc2g1-modal-card{background:#0f1523;border:1px solid #28354f;border-radius:14px;padding:22px;max-width:540px;width:92%;color:#f8fafc;max-height:86vh;overflow:auto}',
      '.mc2g1-save-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px;border:1px solid #1e293b;border-radius:8px;margin-bottom:6px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ══════════════════════════════════════════════════════════════════════
     G31 — Smart Auto Look (verify/complete)
     VERIFIED: "Claude বেছে দিক" only set selectedStyleMode='claude' and hid
     the template area; selectedTemplate stayed at its default ('keynote') —
     no matching happened at all. This is the real matcher.
     ══════════════════════════════════════════════════════════════════════ */
  G.autoPickStyle = function (topic, brandColor) {
    var brand = hexRgb(brandColor) || hexRgb(MC2.project.primaryColor) || [56, 189, 248];
    var text = String(topic || MC2.project.title || '');
    var darkPref = /(রাত|অন্ধকার|রহস্য|ভূত|হরর|সিনেমা|গোপন|তদন্ত|অপরাধ|night|horror|dark|mystery|cinema|ghost|crime)/i.test(text);
    var lightPref = /(দিন|সকাল|শিশু|বাচ্চা|ঈদ|উৎসব|আনন্দ|ফুল|সকাল|kids|morning|festival|bright|baby|eid)/i.test(text);
    var best = null, bestScore = Infinity;
    (MC2.templates || []).forEach(function (t) {
      var bg = hexRgb(t.bg), fg = hexRgb(t.fg), ac = hexRgb(t.accent);
      if (!bg || !fg || !ac) return;
      // Nearest template by Euclidean RGB distance from the brand primary
      // colour, measured against the template's bg/fg/accent palette.
      var d = Math.min(colorDist(brand, fg), colorDist(brand, ac), colorDist(brand, bg));
      var l = luminance(bg);
      if (darkPref && l > 130) d += 120; // dark topic → penalise light backgrounds
      if (lightPref && l < 110) d += 120; // light topic → penalise dark backgrounds
      if (d < bestScore) { bestScore = d; best = t; }
    });
    return best || (MC2.templates && MC2.templates[0]) || null;
  };

  function smartLookStudio() {
    var picked = G.autoPickStyle(MC2.project.title, MC2.project.primaryColor);
    if (!picked) return;
    MC2.selectedTemplate = picked.id;
    var cur = MC2.project.scenes[MC2.activeSceneIndex];
    if (cur) cur.style = picked.id;
    MC2.updateView();
    toast('Smart Auto Look', '"' + picked.name + '" বেছে নেওয়া হয়েছে — বিষয় ও ব্র্যান্ডের রং মিলিয়ে।');
  }

  // Wire the wizard "Claude বেছে দিক" button to the real matcher.
  var origBindWizardEvents = MC2.bindWizardEvents;
  MC2.bindWizardEvents = function () {
    var r = origBindWizardEvents.apply(this, arguments);
    var self = this;
    var btnClaude = $('mmBtnStyleClaude');
    if (btnClaude) {
      btnClaude.onclick = function () {
        self.selectedStyleMode = 'claude';
        btnClaude.classList.add('active');
        var btnCustom = $('mmBtnStyleCustom');
        if (btnCustom) btnCustom.classList.remove('active');
        var area = $('mmCustomTemplateArea');
        if (area) area.style.display = 'none';
        var topicEl = $('mmInputTopic');
        var topic = (topicEl && topicEl.value.trim()) || self.project.title;
        var picked = G.autoPickStyle(topic, self.project.primaryColor);
        if (picked) {
          self.selectedTemplate = picked.id;
          var hero = $('mmStyleHeroPreview');
          if (hero) {
            hero.outerHTML = self.renderStyleHeroPreview(picked);
            self.bindHeroLivePreview();
          }
          toast('স্মার্ট লুক বাছা হয়েছে!', '"' + picked.name + '" — বিষয় ও ব্র্যান্ডের রং মিলিয়ে বেছে নেওয়া হয়েছে।');
        }
      };
    }
    // "কপি করে Claude খুলুন" — auto-pick first when Claude mode is on, so the
    // prompt carries the matched style instead of the stale default.
    var btnNext = $('mmBtnToStep2');
    if (btnNext) {
      var prev = btnNext.onclick;
      if (prev && prev._g1Wrapped) prev = prev._g1Orig;
      var wrapped = function () {
        if (self.selectedStyleMode === 'claude') {
          var topicEl2 = $('mmInputTopic');
          var topic2 = (topicEl2 && topicEl2.value.trim()) || self.project.title;
          var picked2 = G.autoPickStyle(topic2, self.project.primaryColor);
          if (picked2) self.selectedTemplate = picked2.id;
        }
        if (prev) prev();
      };
      wrapped._g1Wrapped = true;
      wrapped._g1Orig = prev;
      btnNext.onclick = wrapped;
    }
    return r;
  };

  /* ══════════════════════════════════════════════════════════════════════
     G28 — More BGM + own music upload
     ══════════════════════════════════════════════════════════════════════ */
  NEW_BGM.forEach(function (t) {
    if (!MC2.bgmTracks.some(function (x) { return x.id === t.id; })) MC2.bgmTracks.push(t);
  });

  // Auto-match also knows the new tracks for their topics.
  var origMatchMusic = MC2.matchMusicToTopic;
  MC2.matchMusicToTopic = function (customText) {
    var str = String(customText || this.project.title || this.project.brand || '');
    var find = function (id) { return MC2.bgmTracks.find(function (t) { return t.id === id; }); };
    if (/(রমজান|ইফতার|রোজা|ramadan|iftar)/i.test(str)) return find('ramadan_night') || origMatchMusic.apply(this, arguments);
    if (/(ঈদ|eid)/i.test(str)) return find('eid_celebration') || origMatchMusic.apply(this, arguments);
    if (/(বিয়ে|বিবাহ|wedding)/i.test(str)) return find('wedding_joy') || origMatchMusic.apply(this, arguments);
    if (/(বৃষ্টি|rain)/i.test(str)) return find('rainy_day') || origMatchMusic.apply(this, arguments);
    return origMatchMusic.apply(this, arguments);
  };

  function newBgmKey(name) {
    var n = String(name || '').toLowerCase();
    if (/ramadan|islamic/.test(n)) return 'ramadan';
    if (/wedding/.test(n)) return 'wedding';
    if (/rain/.test(n)) return 'rain';
    if (/festival|dhol/.test(n)) return 'festival';
    if (/document|docu/.test(n)) return 'documentary';
    if (/breaking|news/.test(n)) return 'breaking';
    if (/romantic/.test(n)) return 'romantic';
    if (/eid|celebration/.test(n)) return 'eid';
    return null;
  }

  function isCustomBgm() {
    return !!(MC2.project && MC2.project.bgmTrack && String(MC2.project.bgmTrack).indexOf('custom:') === 0);
  }

  function ensureCustomAudio() {
    var c = MC2.project && MC2.project.bgmCustom;
    if (!c) return;
    if (!G.customAudio) {
      G.customAudio = new Audio();
      G.customAudio.loop = true;
      G.customAudio.preload = 'auto';
    }
    var src = c.dataUrl || c.url;
    if (src && G._customSrc !== src) {
      G.customAudio.src = src;
      G._customSrc = src;
    }
    G.customAudio.volume = ((MC2.project.bgmVolume || 50) / 100) * 0.9;
  }

  // On reload, a blob: URL from a previous session is dead — drop it honestly.
  function restoreCustomAudio() {
    var c = MC2.project && MC2.project.bgmCustom;
    if (!c) return;
    if (!c.dataUrl && c.url && String(c.url).indexOf('blob:') === 0) {
      MC2.project.bgmCustom = null;
      if (isCustomBgm()) MC2.project.bgmTrack = 'Energetic Promo';
      return;
    }
    ensureCustomAudio();
  }

  function playCustomBgm() {
    ensureCustomAudio();
    if (!G.customAudio) return;
    try {
      G.customAudio.currentTime = 0;
      var pr = G.customAudio.play();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
  }

  // Original synth technique (master-gain envelope + arpeggio + sub-bass),
  // with the new tracks' own note sets.
  function synthNewBgm(key, durationSec) {
    try {
      var ctx = this.getAudioContext();
      if (!ctx) return;
      if (this.activeBgmNodes && this.activeBgmNodes.length) {
        this.activeBgmNodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
      }
      this.activeBgmNodes = [];
      var pat = NEW_BGM_PATTERNS[key] || NEW_BGM_PATTERNS.ramadan;
      var notes = pat.notes, oscType = pat.type, stepTime = pat.step;
      var dur = Math.max(1, durationSec || 4);
      var now = ctx.currentTime;
      var vol = ((this.project.bgmVolume || 50) / 100) * 0.18;
      var masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.linearRampToValueAtTime(vol, now + 0.08);
      masterGain.gain.setValueAtTime(vol, now + dur - 0.4);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      masterGain.connect(ctx.destination);
      var totalSteps = Math.floor(dur / stepTime);
      for (var i = 0; i < totalSteps; i++) {
        var noteFreq = notes[i % notes.length];
        var noteStart = now + (i * stepTime);
        var noteDur = stepTime * 1.25;
        var osc = ctx.createOscillator();
        var noteGain = ctx.createGain();
        osc.type = oscType;
        osc.frequency.setValueAtTime(noteFreq, noteStart);
        if (pat.pulse) osc.frequency.exponentialRampToValueAtTime(noteFreq * 0.98, noteStart + noteDur);
        noteGain.gain.setValueAtTime(0.0001, noteStart);
        noteGain.gain.linearRampToValueAtTime(0.8, noteStart + 0.02);
        noteGain.gain.exponentialRampToValueAtTime(0.001, noteStart + noteDur);
        osc.connect(noteGain);
        noteGain.connect(masterGain);
        osc.start(noteStart);
        osc.stop(noteStart + noteDur);
        this.activeBgmNodes.push(osc);
      }
      var bassOsc = ctx.createOscillator();
      var bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(notes[0] * (notes[0] > 120 ? 0.5 : 1.0), now);
      bassGain.gain.setValueAtTime(0.3, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      bassOsc.connect(bassGain);
      bassGain.connect(masterGain);
      bassOsc.start(now);
      bassOsc.stop(now + dur);
      this.activeBgmNodes.push(bassOsc);
      this.bgmOsc = bassOsc;
      this.bgmGain = masterGain;
    } catch (e) {
      if (window.console) console.warn('G28 synth BGM error:', e);
    }
  }

  var origPlayBgm = MC2.playSynthesizedBgm;
  MC2.playSynthesizedBgm = function (trackName, durationSec) {
    var name = String(trackName || '');
    if (name.indexOf('custom:') === 0) { playCustomBgm(); return; }
    if (G.customAudio) { try { G.customAudio.pause(); } catch (e) {} }
    var key = newBgmKey(name);
    if (key) synthNewBgm.call(this, key, durationSec);
    else origPlayBgm.apply(this, arguments);
    // Route the synth into the export recorder when one is running (G25).
    if (G._exportDest && this.bgmGain) {
      try { this.bgmGain.connect(G._exportDest); } catch (e) {}
    }
  };

  // Custom BGM keeps playing/pausing with the transport.
  var origTogglePlay = MC2.togglePlay;
  MC2.togglePlay = function () {
    var r = origTogglePlay.apply(this, arguments);
    if (!this.isPlaying && G.customAudio) { try { G.customAudio.pause(); } catch (e) {} }
    return r;
  };

  /* ══════════════════════════════════════════════════════════════════════
     G29 — More SFX + own SFX upload
     ══════════════════════════════════════════════════════════════════════ */
  function noiseBuffer(ctx) {
    if (G._noiseBuf) return G._noiseBuf;
    var len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    G._noiseBuf = buf;
    return buf;
  }

  function synthNewSfx(type) {
    try {
      var ctx = this.getAudioContext();
      if (!ctx) return;
      var now = ctx.currentTime;
      var v = (this.project.sfxVolume || 60) / 100;
      var self = this;
      function tone(freq0, freq1, t0, dur, wave, peak) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = wave;
        o.frequency.setValueAtTime(freq0, t0);
        if (freq1) o.frequency.exponentialRampToValueAtTime(freq1, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak * v, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0); o.stop(t0 + dur + 0.05);
      }
      function noise(t0, dur, peak, filterFreq) {
        var src = ctx.createBufferSource();
        src.buffer = noiseBuffer(ctx);
        var f = ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.8;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak * v, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f); f.connect(g); g.connect(ctx.destination);
        src.start(t0); src.stop(t0 + dur + 0.05);
      }
      if (type === 'applause') {
        // Crowd claps: many short filtered noise bursts, 1.4 s.
        for (var i = 0; i < 28; i++) noise(now + i * 0.05 + Math.random() * 0.02, 0.12, 0.10 + Math.random() * 0.08, 900 + Math.random() * 1200);
      } else if (type === 'drumroll') {
        for (var j = 0; j < 14; j++) tone(120, 90, now + j * 0.06, 0.06, 'triangle', 0.28);
        tone(55, 40, now + 0.9, 0.5, 'triangle', 0.35);
        noise(now + 0.9, 0.4, 0.18, 2500);
      } else if (type === 'camera') {
        tone(1800, null, now, 0.02, 'square', 0.18);
        tone(1800, null, now + 0.12, 0.03, 'square', 0.2);
        noise(now, 0.05, 0.12, 3000);
      } else if (type === 'notification') {
        tone(1046, null, now, 0.14, 'sine', 0.2);
        tone(1318, null, now + 0.14, 0.3, 'sine', 0.2);
      } else if (type === 'sweep') {
        var o = ctx.createOscillator(), g2 = ctx.createGain(), f2 = ctx.createBiquadFilter();
        o.type = 'sine';
        o.frequency.setValueAtTime(180, now);
        o.frequency.exponentialRampToValueAtTime(2400, now + 0.55);
        f2.type = 'lowpass';
        f2.frequency.setValueAtTime(900, now);
        f2.frequency.exponentialRampToValueAtTime(6000, now + 0.55);
        g2.gain.setValueAtTime(0.0001, now);
        g2.gain.linearRampToValueAtTime(0.22 * v, now + 0.05);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        o.connect(f2); f2.connect(g2); g2.connect(ctx.destination);
        o.start(now); o.stop(now + 0.6);
      } else if (type === 'whoosh2') {
        tone(90, 1400, now, 0.3, 'sine', 0.16);
        tone(1400, 110, now + 0.3, 0.3, 'sine', 0.16);
        noise(now, 0.6, 0.06, 800);
      }
    } catch (e) {}
  }

  function playCustomSfx(idx) {
    var list = (MC2.project && MC2.project.customSfx) || [];
    var item = list[parseInt(idx, 10)];
    if (!item) return;
    var src = item.dataUrl || item.url;
    if (!src) return;
    try {
      var a = new Audio(src);
      a.volume = ((MC2.project.sfxVolume || 60) / 100) * 0.9;
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
  }

  var NEW_SFX_IDS = {};
  NEW_SFX.forEach(function (s) { NEW_SFX_IDS[s.id] = true; });

  var origPlaySfx = MC2.playSfx;
  MC2.playSfx = function (type) {
    var t = String(type || '');
    if (t.indexOf('custom:') === 0) { playCustomSfx(t.slice(7)); return; }
    if (NEW_SFX_IDS[t]) { synthNewSfx.call(this, t); return; }
    return origPlaySfx.apply(this, arguments);
  };

  /* ══════════════════════════════════════════════════════════════════════
     G16 — Light / Full preview toggle (export always uses full quality)
     ══════════════════════════════════════════════════════════════════════ */
  var origSetupCanvas = MC2.setupCanvas;
  MC2.setupCanvas = function () {
    var r = origSetupCanvas.apply(this, arguments);
    try {
      var canvas = $('mmLiveCanvas');
      if (!canvas) return r;
      // Keep the displayed (CSS) size in sync with the full backing size,
      // so a later ratio change cannot leave a stale style size behind.
      canvas.style.width = canvas.width + 'px';
      canvas.style.height = canvas.height + 'px';
      if (this.project && this.project.previewQuality === 'light') {
        var fw = canvas.width, fh = canvas.height;
        canvas.width = Math.max(2, Math.round(fw / 2));
        canvas.height = Math.max(2, Math.round(fh / 2));
        this.renderCanvas();
      }
    } catch (e) {}
    return r;
  };

  function toggleQuality() {
    ensureDefaults(MC2.project);
    MC2.project.previewQuality = MC2.project.previewQuality === 'light' ? 'full' : 'light';
    MC2.updateView(); // re-renders studio html (button label) + setupCanvas
    if (MC2.project.previewQuality === 'light') {
      toast('Light প্রিভিউ চালু', 'প্রিভিউ অর্ধেক রেজোলিউশনে চলবে — এক্সপোর্ট সবসময় ফুল কোয়ালিটি।');
    } else {
      toast('Full প্রিভিউ চালু', 'প্রিভিউ ফুল কোয়ালিটিতে চলছে।');
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     G12 + G18 — canvas overlays (logo intro on scene 0; lower-third +
     corner logo on every scene unless the scene opts out)
     ══════════════════════════════════════════════════════════════════════ */
  function drawLogoContent(ctx, logoSize, nameSize) {
    ctx.font = '900 ' + logoSize + 'px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(String(MC2.project.brandLogo || '✨'), 0, 0);
    var name = String(MC2.project.brand || '');
    if (name) {
      ctx.font = '700 ' + nameSize + 'px ' + (MC2.project.fontFamily || 'sans-serif');
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(name, 0, Math.round(logoSize * 0.72));
    }
  }

  function drawLogoIntro(ctx, w, h, preset, p) {
    var cx = w / 2, cy = h * 0.42;
    var logoSize = Math.round(h * 0.20), nameSize = Math.round(h * 0.062);
    var accent = MC2.project.accentColor || '#eab308';
    var pe = easeOutCubic(p);
    var alpha = 1, sx = 1, sy = 1, rot = 0, tx = 0, ty = 0, blur = 0;
    var flicker = false, glitch = false, wipe = 0, split = 0, orbit = false;
    if (preset === 'fade-zoom') { alpha = p; sx = sy = 0.6 + 0.4 * pe; }
    else if (preset === 'spin-in') { rot = (1 - p) * Math.PI * 2; sx = sy = 0.4 + 0.6 * pe; alpha = Math.min(1, p * 2); }
    else if (preset === 'slide-in') { tx = (1 - pe) * -w * 0.55; alpha = Math.min(1, p * 2); }
    else if (preset === 'bounce-in') { sx = sy = Math.max(0.05, easeOutBounce(p)); alpha = Math.min(1, p * 3); }
    else if (preset === 'flip-in') { sx = Math.max(0.05, Math.cos((1 - p) * Math.PI / 2)); alpha = Math.min(1, p * 2); }
    else if (preset === 'pop-in') { sx = sy = Math.max(0.05, easeOutBack(p)); alpha = Math.min(1, p * 3); }
    else if (preset === 'rotate-in') { rot = (1 - p) * Math.PI; sx = sy = 0.7 + 0.3 * pe; alpha = Math.min(1, p * 2); }
    else if (preset === 'scale-pulse') { sx = sy = (0.7 + 0.3 * pe) * (1 + 0.07 * Math.sin(p * Math.PI * 6) * (1 - p)); alpha = p; }
    else if (preset === 'blur-in') { blur = (1 - p) * 14; alpha = p; }
    else if (preset === 'neon-flicker') { flicker = true; sx = sy = 0.9 + 0.1 * pe; }
    else if (preset === 'wipe-in') { wipe = p; alpha = 1; }
    else if (preset === 'glitch') { glitch = true; sx = sy = 0.85 + 0.15 * pe; alpha = Math.min(1, p * 2); }
    else if (preset === 'split-reveal') { split = p; }
    else if (preset === 'orbit-in') { orbit = true; sx = sy = 0.5 + 0.5 * pe; alpha = Math.min(1, p * 2); }
    else if (preset === 'draw-on') { alpha = Math.min(1, p * 1.5); sx = sy = 0.85 + 0.15 * pe; }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(cx, cy);
    if (orbit) {
      var ang = (1 - p) * Math.PI * 2, rad = (1 - p) * Math.min(w, h) * 0.32;
      tx += Math.cos(ang) * rad;
      ty += Math.sin(ang) * rad * 0.6;
    }
    ctx.translate(tx, ty);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 12;
    if (blur > 0) { try { ctx.filter = 'blur(' + blur.toFixed(1) + 'px)'; } catch (e) {} }
    if (flicker) {
      ctx.globalAlpha = p < 0.3 ? (Math.floor(p * 36) % 2 === 0 ? 1 : 0.25) : 1;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 26;
    }
    if (glitch) {
      var gx = (Math.sin(p * 47) * 7) * (1 - p);
      ctx.font = '900 ' + logoSize + 'px sans-serif';
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ff2d55'; ctx.fillText(String(MC2.project.brandLogo || '✨'), -gx, 2);
      ctx.fillStyle = '#00e5ff'; ctx.fillText(String(MC2.project.brandLogo || '✨'), gx, -2);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      drawLogoContent(ctx, logoSize, nameSize);
    } else if (wipe > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w * 0.31, -h * 0.3, w * 0.62 * wipe, h * 0.6);
      ctx.clip();
      drawLogoContent(ctx, logoSize, nameSize);
      ctx.restore();
    } else if (split > 0) {
      var off = (1 - easeOutCubic(split)) * w * 0.22;
      ctx.save();
      ctx.beginPath(); ctx.rect(-w, -h * 0.3, w * 2, h * 0.3); ctx.clip();
      ctx.translate(-off, 0); drawLogoContent(ctx, logoSize, nameSize); ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(-w, 0, w * 2, h * 0.3); ctx.clip();
      ctx.translate(off, 0); drawLogoContent(ctx, logoSize, nameSize); ctx.restore();
    } else {
      drawLogoContent(ctx, logoSize, nameSize);
      if (preset === 'draw-on') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p * 1.5));
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(3, h * 0.012);
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, logoSize * 0.78, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    try { ctx.filter = 'none'; } catch (e) {}
    ctx.restore();
  }

  function drawLowerThird(ctx, w, h) {
    var lt = MC2.project.lowerThird;
    if (!lt) return;
    var barH = Math.max(30, Math.round(h * 0.15));
    var barW = Math.round(w * 0.54);
    var x = Math.round(w * 0.035), y = h - barH - Math.round(h * 0.05);
    ctx.save();
    ctx.fillStyle = 'rgba(7,11,22,0.82)';
    roundRectPath(ctx, x, y, barW, barH, Math.round(barH * 0.18));
    ctx.fill();
    ctx.fillStyle = MC2.project.accentColor || '#eab308';
    ctx.fillRect(x, y, Math.max(4, Math.round(barH * 0.09)), barH);
    var tx = x + Math.round(barH * 0.32);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 ' + Math.round(barH * 0.34) + 'px ' + (MC2.project.fontFamily || 'sans-serif');
    ctx.fillText(String(lt.name || MC2.project.brand || ''), tx, y + barH * 0.36);
    var sub = String(lt.title || '');
    if (lt.phone) sub = (sub ? sub + '  •  ' : '') + '☎ ' + lt.phone;
    if (sub) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '400 ' + Math.round(barH * 0.22) + 'px ' + (MC2.project.fontFamily || 'sans-serif');
      ctx.fillText(sub, tx, y + barH * 0.72);
    }
    ctx.restore();
  }

  function drawCornerLogo(ctx, w, h) {
    var r = Math.max(14, Math.round(h * 0.055));
    var cx = w - r - Math.round(w * 0.02), cy = r + Math.round(h * 0.03);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7,11,22,0.72)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = MC2.project.accentColor || '#eab308';
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 ' + Math.round(r * 1.05) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(MC2.project.brandLogo || '✨'), cx, cy + 1);
    ctx.restore();
  }

  var origRenderCanvas = MC2.renderCanvas;
  MC2.renderCanvas = function () {
    var r = origRenderCanvas.apply(this, arguments);
    try {
      ensureDefaults(this.project);
      var canvas = $('mmLiveCanvas');
      if (!canvas) return r;
      var ctx = canvas.getContext('2d');
      var w = canvas.width, h = canvas.height;
      var scene = this.project.scenes[this.activeSceneIndex] || {};
      // G12 — logo intro, FIRST scene only, first ~1.2 s.
      if (this.activeSceneIndex === 0) {
        var preset = this.project.logoIntro || 'fade-zoom';
        if (preset && preset !== 'none') {
          var p;
          if (this.playbackTime <= 1.2) {
            p = this.isPlaying
              ? this.playbackTime / 1.2
              : (performance.now() / 1000 % 1.2) / 1.2; // paused: looping preview
          }
          if (typeof p === 'number') drawLogoIntro(ctx, w, h, preset, Math.max(0, Math.min(1, p)));
        }
      }
      // G18 — lower-third + corner logo.
      if (this.project.lowerThird && this.project.lowerThird.show && !scene.hideLowerThird) drawLowerThird(ctx, w, h);
      if (this.project.cornerLogo && this.project.cornerLogo.show) drawCornerLogo(ctx, w, h);
    } catch (e) {}
    return r;
  };

  /* ══════════════════════════════════════════════════════════════════════
     G20 — Project save / load (named saves + autosave + JSON file)
     ══════════════════════════════════════════════════════════════════════ */
  function loadSaveList() {
    try { return JSON.parse(localStorage.getItem(KEY_PROJECTS) || '[]') || []; } catch (e) { return []; }
  }
  function saveProjectNamed(name) {
    var list = loadSaveList();
    var entry = { name: name, savedAt: new Date().toISOString(), project: MC2.project };
    var idx = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].name === name) { idx = i; break; } }
    if (idx >= 0) list[idx] = entry; else list.push(entry);
    try { localStorage.setItem(KEY_PROJECTS, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  function autosave() {
    try {
      localStorage.setItem(KEY_AUTOSAVE, JSON.stringify({ savedAt: new Date().toISOString(), project: MC2.project }));
    } catch (e) { /* quota full (e.g. big embedded audio) — stay silent */ }
  }
  function startAutosave() {
    if (G._autosaveStarted) return;
    G._autosaveStarted = true;
    setInterval(autosave, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') autosave();
    });
    window.addEventListener('beforeunload', autosave);
  }
  function applyLoadedProject(p) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.scenes) || !p.scenes.length) return false;
    p.scenes.forEach(function (s) {
      if (!s || typeof s !== 'object') return;
      if (!parseFloat(s.duration)) s.duration = 3.4;
      if (!s.headline && !s.badge) s.headline = 'দৃশ্য';
    });
    MC2.project = p;
    ensureDefaults(MC2.project);
    MC2.activeSceneIndex = 0;
    MC2.playbackTime = 0;
    MC2.isPlaying = false;
    if (p.scenes[0] && p.scenes[0].style) MC2.selectedTemplate = p.scenes[0].style;
    if (p.aspectRatio) MC2.selectedRatio = p.aspectRatio;
    restoreCustomAudio();
    MC2.currentView = 'studio';
    MC2.wizardStep = 1;
    MC2.updateView();
    return true;
  }
  function exportProjectJson() {
    var blob = new Blob([JSON.stringify(MC2.project, null, 2)], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, slug(MC2.project.title || 'motion-creator-2') + '-project.json');
    toast('JSON ডাউনলোড হয়েছে', 'প্রজেক্ট ফাইলটি সংরক্ষণ করুন — পরে যেকোনো ব্রাউজারে ইমপোর্ট করা যাবে।');
  }
  function importProjectJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (applyLoadedProject(parsed)) {
          closeModal('mc2g1SaveModal');
          toast('প্রজেক্ট লোড হয়েছে!', '"' + (parsed.title || 'ভিডিও') + '" — ' + parsed.scenes.length + 'টি দৃশ্য।');
        } else {
          toast('ভুল ফাইল', 'এটি Motion Creator 2 প্রজেক্ট JSON নয় (scenes পাওয়া যায়নি)।');
        }
      } catch (e) {
        toast('পড়া যায়নি', 'ফাইলটি ভ্যালিড JSON নয়।');
      }
    };
    reader.readAsText(file);
  }

  /* ── generic modal helpers (body-level; bound directly) ──────────────── */
  function openModal(id, title, bodyHtml) {
    closeModal(id);
    var m = document.createElement('div');
    m.id = id;
    m.className = 'mc2g1-modal';
    m.innerHTML = '<div class="mc2g1-modal-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><div style="font-weight:800;font-size:15px;color:#eab308">' + title + '</div><button type="button" data-mc2g1-close style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button></div>' + bodyHtml + '</div>';
    m.addEventListener('click', function (e) {
      if (e.target === m || (e.target && e.target.hasAttribute && e.target.hasAttribute('data-mc2g1-close'))) closeModal(id);
    });
    document.body.appendChild(m);
    return m;
  }
  function closeModal(id) {
    var m = $(id);
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }

  function openSaveModal() {
    var list = loadSaveList();
    var auto = null;
    try { auto = JSON.parse(localStorage.getItem(KEY_AUTOSAVE) || 'null'); } catch (e) {}
    var rows = list.map(function (e, i) {
      return '<div class="mc2g1-save-row"><div><div style="font-weight:700;font-size:12.5px">' + esc(e.name) + '</div><div class="mc2g1-note">' + new Date(e.savedAt).toLocaleString('bn-BD') + ' • ' + (e.project && e.project.scenes ? e.project.scenes.length : 0) + 'টি দৃশ্য</div></div><div style="display:flex;gap:6px"><button type="button" class="mc2g1-mini-btn" data-mc2g1-load="' + i + '">লোড</button><button type="button" class="mc2g1-mini-btn" data-mc2g1-del="' + i + '">🗑</button></div></div>';
    }).join('') || '<div class="mc2g1-note">এখনো কোনো সেভ করা প্রজেক্ট নেই।</div>';
    var autoRow = auto
      ? '<div class="mc2g1-save-row"><div><div style="font-weight:700;font-size:12.5px">💾 অটোসেভ</div><div class="mc2g1-note">' + new Date(auto.savedAt).toLocaleString('bn-BD') + ' • ' + (auto.project && auto.project.scenes ? auto.project.scenes.length : 0) + 'টি দৃশ্য</div></div><button type="button" class="mc2g1-mini-btn" data-mc2g1-load-auto="1">লোড</button></div>'
      : '';
    var m = openModal('mc2g1SaveModal', '💾 প্রজেক্ট সেভ / লোড',
      '<div style="display:flex;gap:8px;margin-bottom:12px"><input type="text" id="mc2g1SaveName" class="mm-input" style="flex:1" value="' + esc(MC2.project.title || 'আমার ভিডিও') + '" /><button type="button" class="mc2g1-mini-btn" id="mc2g1DoSave" style="padding:8px 14px">সেভ করুন</button></div>'
      + '<div style="display:flex;gap:8px;margin-bottom:12px"><button type="button" class="mc2g1-mini-btn" id="mc2g1DoExportJson">⬇ JSON ডাউনলোড</button><button type="button" class="mc2g1-mini-btn" id="mc2g1DoImportJson">⬆ JSON ইমপোর্ট</button><input type="file" id="mc2g1ImportFile" accept="application/json,.json" style="display:none" /></div>'
      + '<div class="mc2g1-note" style="margin-bottom:10px">প্রতি ৩০ সেকেন্ডে অটোসেভ হয় (ব্রাউজারে)। JSON ফাইল ডাউনলোড করে অন্য ব্রাউজার/কম্পিউটারে নেওয়া যায়।</div>'
      + autoRow + rows);
    m.querySelector('#mc2g1DoSave').onclick = function () {
      var name = m.querySelector('#mc2g1SaveName').value.trim() || 'আমার ভিডিও';
      if (saveProjectNamed(name)) {
        toast('সেভ হয়েছে!', '"' + name + '" ব্রাউজারে সংরক্ষিত।');
        openSaveModal();
      } else {
        toast('সেভ হয়নি', 'ব্রাউজার স্টোরেজে জায়গা নাও থাকতে পারে (বড় অডিওসহ প্রজেক্ট)।');
      }
    };
    m.querySelector('#mc2g1DoExportJson').onclick = exportProjectJson;
    m.querySelector('#mc2g1DoImportJson').onclick = function () { m.querySelector('#mc2g1ImportFile').click(); };
    m.querySelector('#mc2g1ImportFile').onchange = function () {
      if (this.files && this.files[0]) importProjectJson(this.files[0]);
      this.value = '';
    };
    Array.prototype.forEach.call(m.querySelectorAll('[data-mc2g1-load]'), function (btn) {
      btn.onclick = function () {
        var entry = loadSaveList()[parseInt(btn.getAttribute('data-mc2g1-load'), 10)];
        if (entry && applyLoadedProject(entry.project)) {
          closeModal('mc2g1SaveModal');
          toast('প্রজেক্ট লোড হয়েছে!', '"' + entry.name + '" — ' + entry.project.scenes.length + 'টি দৃশ্য।');
        }
      };
    });
    Array.prototype.forEach.call(m.querySelectorAll('[data-mc2g1-del]'), function (btn) {
      btn.onclick = function () {
        var l = loadSaveList();
        l.splice(parseInt(btn.getAttribute('data-mc2g1-del'), 10), 1);
        try { localStorage.setItem(KEY_PROJECTS, JSON.stringify(l)); } catch (e) {}
        openSaveModal();
      };
    });
    var btnAuto = m.querySelector('[data-mc2g1-load-auto]');
    if (btnAuto) {
      btnAuto.onclick = function () {
        var a = null;
        try { a = JSON.parse(localStorage.getItem(KEY_AUTOSAVE) || 'null'); } catch (e) {}
        if (a && applyLoadedProject(a.project)) {
          closeModal('mc2g1SaveModal');
          toast('অটোসেভ লোড হয়েছে!', (a.project.scenes || []).length + 'টি দৃশ্য।');
        }
      };
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     G25 + G26 — REAL MP4/WebM export + resolution picker
     (the old #mmBtnDownloadCanvas was only a toast stub)
     How it works: resize the canvas to the export size, restart playback
     from 0, captureStream(60) + MediaRecorder. BGM synth audio is routed
     through a MediaStreamDestination (see playSynthesizedBgm wrapper) and
     an uploaded custom BGM goes through its <audio> element's
     captureStream. Export always uses full quality, ignoring Light preview.
     ══════════════════════════════════════════════════════════════════════ */
  function pickMime(fmt) {
    var mp4 = ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4'];
    var webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    function first(list) {
      for (var i = 0; i < list.length; i++) {
        try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
      }
      return '';
    }
    if (fmt === 'mp4') {
      var m = first(mp4);
      if (m) return { mime: m, ext: 'mp4', mp4Fallback: false };
      return { mime: first(webm), ext: 'webm', mp4Fallback: true }; // Firefox/Safari → WebM
    }
    return { mime: first(webm), ext: 'webm', mp4Fallback: false };
  }
  function mp4Supported() {
    try {
      return !!(window.MediaRecorder && (MediaRecorder.isTypeSupported('video/mp4') || MediaRecorder.isTypeSupported('video/mp4;codecs="avc1.42E01E,mp4a.40.2"')));
    } catch (e) { return false; }
  }
  function exportDims(resKey) {
    var ar = MC2.project.aspectRatio || '16:9';
    var base = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [720, 720], '4:5': [720, 900] }[ar] || [1280, 720];
    if (resKey === '1080p') return { w: Math.round(base[0] * 1.5), h: Math.round(base[1] * 1.5) };
    if (resKey === 'original') {
      var c = $('mmLiveCanvas');
      if (c) return { w: c.width, h: c.height };
    }
    return { w: base[0], h: base[1] };
  }
  function suggestedFileName(ext) {
    var d = new Date();
    return slug(MC2.project.title || 'motion-creator-2') + '-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.' + ext;
  }
  function updateExportStatus(msg) {
    var el = $('mc2g1ExportStatus');
    if (el) el.textContent = msg || '';
  }

  function exportVideo() {
    if (G._exporting) { toast('এক্সপোর্ট চলছে', 'আগের এক্সপোর্ট শেষ হওয়া পর্যন্ত অপেক্ষা করুন।'); return; }
    var canvas = $('mmLiveCanvas');
    if (!canvas || typeof canvas.captureStream !== 'function') {
      toast('এক্সপোর্ট করা যায়নি', 'এই ব্রাউজারে canvas capture সাপোর্ট নেই (Chrome ব্যবহার করুন)।');
      return;
    }
    var totalDur = totalDuration();
    if (!totalDur || !MC2.project.scenes.length) { toast('এক্সপোর্ট করা যায়নি', 'প্রজেক্টে কোনো দৃশ্য নেই।'); return; }
    var fmt = G.exportOpts.format, resKey = G.exportOpts.res;
    var mime = pickMime(fmt);
    var dims = exportDims(resKey);

    var prevW = canvas.width, prevH = canvas.height;
    var rect = canvas.getBoundingClientRect();
    var prevStyleW = canvas.style.width, prevStyleH = canvas.style.height;
    var wasPlaying = MC2.isPlaying;

    G._exporting = true;
    updateExportStatus('রেকর্ড হচ্ছে… 0 / ' + totalDur.toFixed(1) + ' সেকেন্ড — ট্যাবটি খোলা রাখুন।');
    if (mime.mp4Fallback) toast('MP4 সাপোর্ট নেই', 'এই ব্রাউজারে MP4 রেকর্ড হয় না — WebM-এ এক্সপোর্ট হচ্ছে (Chrome-এ MP4 কাজ করে)।');

    // 1. Resize canvas to the export size (CSS size unchanged).
    canvas.width = dims.w;
    canvas.height = dims.h;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';

    // 2. Restart playback from 0; BGM (synth or custom) starts with it.
    MC2.playbackTime = 0;
    MC2.activeSceneIndex = 0;
    if (wasPlaying) MC2.isPlaying = false; // togglePlay() below flips it back on
    try {
      var actx = MC2.getAudioContext();
      if (actx) G._exportDest = actx.createMediaStreamDestination();
    } catch (e) { G._exportDest = null; }
    MC2.togglePlay();
    try { MC2.playSynthesizedBgm(MC2.project.bgmTrack, totalDur); } catch (e) {}

    // 3. Build the recording stream: canvas video + BGM audio tracks.
    // Phase 35 (worker 2): comic/card elements composite over the live
    // canvas through an offscreen canvas when any exist.
    var mc2Els = window.MunajatMC2Elements;
    var compCanvas = null, compRaf = 0;
    if (mc2Els && mc2Els.getElements().length) {
      compCanvas = document.createElement('canvas');
      compCanvas.width = dims.w; compCanvas.height = dims.h;
      var compCtx = compCanvas.getContext('2d');
      var compT0 = Date.now();
      (function drawComp() {
        try {
          compCtx.drawImage(canvas, 0, 0, dims.w, dims.h);
          mc2Els.draw(compCtx, dims.w, dims.h, (Date.now() - compT0) / 1000);
        } catch (e) {}
        compRaf = requestAnimationFrame(drawComp);
        G._p35CompRaf = compRaf;
      })();
    }
    G._p35CompRaf = compRaf;
    var stream;
    try { stream = (compCanvas || canvas).captureStream(60); } catch (e) {
      finishExportFail('canvas capture শুরু করা যায়নি।');
      return;
    }
    if (G.customAudio && isCustomBgm()) {
      try {
        G.customAudio.currentTime = 0;
        var pr = G.customAudio.play();
        if (pr && pr.catch) pr.catch(function () {});
        G.customAudio.captureStream().getAudioTracks().forEach(function (t) { try { stream.addTrack(t); } catch (e2) {} });
      } catch (e) {}
    }
    if (G._exportDest) {
      G._exportDest.stream.getAudioTracks().forEach(function (t) { try { stream.addTrack(t); } catch (e2) {} });
    }

    var chunks = [];
    var rec;
    try {
      var opts = {};
      if (mime.mime) opts.mimeType = mime.mime;
      opts.videoBitsPerSecond = resKey === '1080p' ? 12000000 : 8000000;
      rec = new MediaRecorder(stream, opts);
    } catch (e) {
      finishExportFail('MediaRecorder শুরু করা যায়নি: ' + (e && e.message ? e.message : e));
      return;
    }
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
    rec.onerror = function () { finishExportFail('রেকর্ডিংয়ে সমস্যা হয়েছে।'); };
    rec.onstop = function () { finishExportOk(chunks, mime.ext); };
    try { rec.start(250); } catch (e) { finishExportFail('রেকর্ডিং শুরু করা যায়নি।'); return; }

    G._exportTimer = setInterval(function () {
      updateExportStatus('রেকর্ড হচ্ছে… ' + Math.min(totalDur, MC2.playbackTime).toFixed(1) + ' / ' + totalDur.toFixed(1) + ' সেকেন্ড — ট্যাবটি খোলা রাখুন।');
    }, 250);
    setTimeout(function () {
      try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {}
    }, totalDur * 1000);

    function restoreAfterExport() {
      if (G._p35CompRaf) { cancelAnimationFrame(G._p35CompRaf); G._p35CompRaf = 0; }
      clearInterval(G._exportTimer);
      G._exporting = false;
      MC2.isPlaying = false;
      var pi = $('mmPlayIcon');
      if (pi) pi.textContent = '▶';
      MC2.playbackTime = 0;
      try { if (MC2.bgmOsc) MC2.bgmOsc.stop(); } catch (e) {}
      try { if (G.customAudio) G.customAudio.pause(); } catch (e) {}
      if (G._exportDest) {
        try { if (MC2.bgmGain) MC2.bgmGain.disconnect(G._exportDest); } catch (e) {}
        G._exportDest = null;
      }
      canvas.width = prevW;
      canvas.height = prevH;
      canvas.style.width = prevStyleW;
      canvas.style.height = prevStyleH;
      MC2.setupCanvas(); // restores preview size (incl. Light 0.5x) + re-renders
    }
    function finishExportFail(msg) {
      restoreAfterExport();
      updateExportStatus('');
      toast('এক্সপোর্ট ব্যর্থ', msg);
    }
    function finishExportOk(chunksDone, ext) {
      restoreAfterExport();
      var blob = new Blob(chunksDone, { type: mime.mime || 'video/webm' });
      var fileName = suggestedFileName(ext);
      G.lastExportFileName = fileName;
      downloadBlob(blob, fileName);
      updateExportStatus('এক্সপোর্ট সম্পন্ন: ' + fileName);
      toast('এক্সপোর্ট সম্পন্ন!', fileName + ' ডাউনলোড হয়েছে। Scheduler-এ পাঠাতে পারেন।');
    }
  }

  /* ── Export dialog: always closable (fix 2026-12-03) ───────────────────
     Bug: after an MP4 export the dialog stayed open with its header + ✕
     above the viewport — the base overlay centres the card with flex, and
     the gaps1/gaps3/gaps4 sections make the card taller than the viewport,
     so the top overflows off-screen; there was no Escape/backdrop close and
     the download button (now exportVideo()) no longer closes the dialog.
     Fix (all inside this wrapper — the base markup is not touched):
     overlay scrolls + card gets margin:auto (centred when it fits,
     top-aligned + scrollable when taller), card max-height + own scroll,
     sticky header so ✕ stays visible, Escape + backdrop click close it,
     and a "বন্ধ করুন" button is appended at the very bottom of the card
     (setTimeout: the gaps3/gaps4 sections are appended after this wrapper
     returns, so the button lands last). ─────────────────────────────── */
  function closeExportModal() {
    var m = $('mmExportModal');
    if (m && m.parentNode) m.parentNode.removeChild(m);
    if (G._exportEscHandler) {
      document.removeEventListener('keydown', G._exportEscHandler);
      G._exportEscHandler = null;
    }
  }
  function makeExportModalClosable(modal) {
    var card = modal.firstElementChild; // the inner dialog card
    if (card) {
      // Overlay: allow scrolling; card margin:auto centres it when it fits
      // and top-aligns it (scrollable) when it is taller than the viewport.
      modal.style.alignItems = 'flex-start';
      modal.style.overflowY = 'auto';
      modal.style.padding = '24px 12px';
      modal.style.boxSizing = 'border-box';
      card.style.margin = 'auto';
      card.style.maxHeight = 'calc(100vh - 48px)';
      card.style.overflowY = 'auto';
      card.style.boxSizing = 'border-box';
      // Header row (title + ✕) sticks to the top while the card scrolls.
      var head = card.firstElementChild;
      if (head) {
        head.style.position = 'sticky';
        head.style.top = '0';
        head.style.background = '#0f1523';
        head.style.zIndex = '5';
        head.style.paddingTop = '2px';
        head.style.paddingBottom = '8px';
      }
      card.scrollTop = 0; // auto-scroll to top on open
    }
    // Escape closes the dialog (bound once; removed when the dialog closes).
    if (!G._exportEscHandler) {
      G._exportEscHandler = function (e) {
        if (e && (e.key === 'Escape' || e.key === 'Esc')) closeExportModal();
      };
      document.addEventListener('keydown', G._exportEscHandler);
    }
    // Backdrop click closes the dialog (clicks inside the card do not).
    modal.addEventListener('click', function (e) { if (e.target === modal) closeExportModal(); });
    // Header ✕ goes through the same close path (cleans up the Escape handler).
    var xBtn = modal.querySelector('#mmModalClose');
    if (xBtn) xBtn.onclick = function () { closeExportModal(); };
    // Visible "বন্ধ করুন" button at the BOTTOM of the dialog body.
    setTimeout(function () {
      var m = $('mmExportModal');
      if (!m) return;
      var c = m.firstElementChild;
      if (!c || c.querySelector('#mc2g1BtnCloseExport')) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.id = 'mc2g1BtnCloseExport';
      b.className = 'mm-opt-btn';
      b.style.cssText = 'width:100%;text-align:center;padding:12px;margin-top:16px;border-color:#eab308;font-weight:700';
      b.textContent = '✕ বন্ধ করুন';
      b.onclick = function () { closeExportModal(); };
      c.appendChild(b);
    }, 0);
  }

  function syncExportModal(modal) {
    Array.prototype.forEach.call(modal.querySelectorAll('[data-mc2g1-fmt]'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-mc2g1-fmt') === G.exportOpts.format);
    });
    Array.prototype.forEach.call(modal.querySelectorAll('[data-mc2g1-res]'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-mc2g1-res') === G.exportOpts.res);
    });
    var dlTitle = modal.querySelector('#mmBtnDownloadCanvas .mm-opt-title');
    if (dlTitle) dlTitle.textContent = '⚡ সরাসরি ব্রাউজারে ডাউনলোড (' + (G.exportOpts.format === 'mp4' ? 'MP4' : 'WebM') + ' • ' + G.exportOpts.res + ')';
    var note = modal.querySelector('#mc2g1ExportNote');
    if (note) {
      var parts = [];
      if (G.exportOpts.format === 'mp4' && !mp4Supported()) parts.push('<span class="mc2g1-warn">⚠ এই ব্রাউজারে MP4 সাপোর্ট নেই — WebM-এ এক্সপোর্ট হবে (Chrome-এ MP4 কাজ করে)।</span>');
      if (G.exportOpts.res === '1080p') parts.push('<span class="mc2g1-warn">⚠ 1080p-তে বেশি মেমোরি লাগবে — ছোট স্ক্রিন/কম RAM-এ সতর্ক থাকুন।</span>');
      parts.push('🎵 ভিডিওর সাথে BGM অডিও রেকর্ড হবে। এক্সপোর্ট চলাকালীন ট্যাবটি খোলা রাখুন (ব্যাকগ্রাউন্ডে গেলে ফ্রেম থেমে যেতে পারে)।');
      note.innerHTML = parts.join('<br>');
    }
  }

  var origShowExportModal = MC2.showExportModal;
  MC2.showExportModal = function () {
    var r = origShowExportModal.apply(this, arguments);
    var modal = $('mmExportModal');
    if (!modal) return r;
    makeExportModalClosable(modal);
    var dlBtn = modal.querySelector('#mmBtnDownloadCanvas');
    if (!dlBtn || modal.querySelector('.mc2g1-export-opts')) return r;
    if (!mp4Supported()) G.exportOpts.format = 'webm';
    var div = document.createElement('div');
    div.className = 'mc2g1-export-opts';
    div.innerHTML = '<div class="mc2g1-block-title">🎞 ফরম্যাট</div>'
      + '<div class="mc2g1-pill-row"><button type="button" class="mc2g1-pill" data-mc2g1-fmt="mp4">MP4 (Chrome)</button><button type="button" class="mc2g1-pill" data-mc2g1-fmt="webm">WebM</button></div>'
      + '<div class="mc2g1-block-title" style="margin-top:10px">📐 রেজোলিউশন</div>'
      + '<div class="mc2g1-pill-row"><button type="button" class="mc2g1-pill" data-mc2g1-res="720p">720p</button><button type="button" class="mc2g1-pill" data-mc2g1-res="1080p">1080p</button><button type="button" class="mc2g1-pill" data-mc2g1-res="original">আসল সাইজ</button></div>'
      + '<div class="mc2g1-note" id="mc2g1ExportNote"></div>'
      + '<div class="mc2g1-note" id="mc2g1ExportStatus" style="margin-top:6px;color:#eab308"></div>';
    dlBtn.parentNode.insertBefore(div, dlBtn);
    Array.prototype.forEach.call(div.querySelectorAll('[data-mc2g1-fmt]'), function (b) {
      b.onclick = function () { G.exportOpts.format = b.getAttribute('data-mc2g1-fmt'); syncExportModal(modal); };
    });
    Array.prototype.forEach.call(div.querySelectorAll('[data-mc2g1-res]'), function (b) {
      b.onclick = function () { G.exportOpts.res = b.getAttribute('data-mc2g1-res'); syncExportModal(modal); };
    });
    syncExportModal(modal);
    // Replace the old toast-stub handler with the real export.
    dlBtn.onclick = function () { exportVideo(); };
    // G30 button inside the export modal.
    var schedBtn = document.createElement('button');
    schedBtn.type = 'button';
    schedBtn.className = 'mm-opt-btn';
    schedBtn.style.cssText = 'text-align:left;align-items:flex-start;padding:12px;border-color:#eab308';
    schedBtn.innerHTML = '<div class="mm-opt-title">📅 Scheduler-এ পাঠান</div><div class="mm-opt-desc">প্রজেক্ট + ফাইলের নাম Scheduler কিউতে যোগ করুন</div>';
    schedBtn.onclick = function () {
      openSchedulerModal(G.lastExportFileName || suggestedFileName(G.exportOpts.format === 'mp4' && mp4Supported() ? 'mp4' : 'webm'));
    };
    dlBtn.parentNode.appendChild(schedBtn);
    return r;
  };

  /* ══════════════════════════════════════════════════════════════════════
     G30 — Send to Scheduler (scheduler.html's own queue key + entry shape)
     ══════════════════════════════════════════════════════════════════════ */
  function tomorrow18() {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(18, 0, 0, 0);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function sendToScheduler(opts) {
    var q = [];
    try { q = JSON.parse(localStorage.getItem(SCHED_KEY) || '[]') || []; } catch (e) { q = []; }
    var entry = {
      id: 'sched-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
      filename: opts.fileName || '',
      title: opts.title || MC2.project.title || 'Motion Creator 2 ভিডিও',
      caption: opts.caption || '',
      platform: opts.platform || 'youtube',
      scheduled_at: new Date(opts.when).toISOString(),
      privacy: opts.privacy || 'public',
      approved: false, // scheduler never publishes without approval
      status: 'scheduled',
      url: '',
      source: 'motion-creator-2',
      mc2Project: MC2.project
    };
    q.push(entry);
    try {
      localStorage.setItem(SCHED_KEY, JSON.stringify(q));
      return true;
    } catch (e) {
      // Quota (e.g. big embedded audio in mc2Project) — retry without it.
      delete entry.mc2Project;
      try { localStorage.setItem(SCHED_KEY, JSON.stringify(q)); return true; } catch (e2) { return false; }
    }
  }
  function openSchedulerModal(fileName) {
    var m = openModal('mc2g1SchedModal', '📅 Scheduler-এ পাঠান',
      '<div class="mc2g1-note" style="margin-bottom:10px">ভিডিওটি Scheduler কিউতে যোগ হবে (অনুমোদন ছাড়া পাবলিশ হবে না)। Scheduler পাতা থেকে প্রকাশের সময় ভিডিও ফাইলটি আবার বেছে দিতে হবে — ব্রাউজার বন্ধ করলে ফাইল মনে থাকে না।</div>'
      + '<div style="font-size:12px;color:#94a3b8;margin-bottom:4px">প্ল্যাটফর্ম:</div><select class="mm-select" id="mc2g1SchPlatform" style="width:100%"><option value="youtube">YouTube</option><option value="facebook">Facebook</option></select>'
      + '<div style="font-size:12px;color:#94a3b8;margin:10px 0 4px">প্রকাশের সময়:</div><input type="datetime-local" id="mc2g1SchWhen" class="mm-input" value="' + tomorrow18() + '" />'
      + '<div style="font-size:12px;color:#94a3b8;margin:10px 0 4px">গোপনীয়তা:</div><select class="mm-select" id="mc2g1SchPrivacy" style="width:100%"><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select>'
      + '<div style="font-size:12px;color:#94a3b8;margin:10px 0 4px">ফাইলের নাম:</div><input type="text" id="mc2g1SchFile" class="mm-input" value="' + esc(fileName || '') + '" />'
      + '<div style="font-size:12px;color:#94a3b8;margin:10px 0 4px">ক্যাপশন (ঐচ্ছিক):</div><textarea id="mc2g1SchCaption" class="mm-textarea" style="min-height:55px"></textarea>'
      + '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" class="mc2g1-mini-btn" id="mc2g1DoSchedule" style="flex:1;padding:10px">✅ কিউতে যোগ করুন</button><button type="button" class="mc2g1-mini-btn" id="mc2g1OpenScheduler" style="padding:10px">Scheduler খুলুন ↗</button></div>');
    m.querySelector('#mc2g1DoSchedule').onclick = function () {
      var whenVal = m.querySelector('#mc2g1SchWhen').value;
      if (!whenVal) { toast('সময় দিন', 'প্রকাশের সময় না দিলে কিউতে যোগ করা যাবে না।'); return; }
      var ok = sendToScheduler({
        title: MC2.project.title,
        fileName: m.querySelector('#mc2g1SchFile').value.trim(),
        caption: m.querySelector('#mc2g1SchCaption').value.trim(),
        platform: m.querySelector('#mc2g1SchPlatform').value,
        privacy: m.querySelector('#mc2g1SchPrivacy').value,
        when: whenVal
      });
      if (ok) {
        closeModal('mc2g1SchedModal');
        toast('Scheduler কিউতে যোগ হয়েছে!', 'অনুমোদন ছাড়া পাবলিশ হবে না — Scheduler পাতায় গিয়ে দেখুন।');
      } else {
        toast('যোগ করা যায়নি', 'ব্রাউজার স্টোরেজে লেখা যায়নি।');
      }
    };
    m.querySelector('#mc2g1OpenScheduler').onclick = function () {
      try { window.open('scheduler/scheduler.html', '_blank'); } catch (e) {}
    };
  }

  /* ══════════════════════════════════════════════════════════════════════
     G28/G29 upload handlers + G20/G30/G16/G31 UI injection
     ══════════════════════════════════════════════════════════════════════ */
  function refreshAudioSub() {
    var sub = $('mmAudioSubContent');
    if (sub && MC2.audioSubTab) {
      sub.innerHTML = MC2.renderAudioSubTabContent(MC2.audioSubTab);
      MC2.bindAudioSubEvents();
    }
  }
  function handleBgmUpload(file) {
    if (!file) return;
    var keepEl = $('mc2g1BgmKeep');
    var wantKeep = !keepEl || keepEl.checked;
    var done = function (url, dataUrl) {
      ensureDefaults(MC2.project);
      MC2.project.bgmCustom = { name: file.name, url: url, dataUrl: dataUrl || null };
      MC2.project.bgmTrack = 'custom:' + file.name;
      ensureCustomAudio();
      refreshAudioSub();
      toast('নিজের গান যুক্ত হয়েছে!', '"' + file.name + '" এখন BGM হিসেবে বাজবে।');
    };
    var blobUrl = URL.createObjectURL(file);
    if (wantKeep && file.size < MAX_KEEP_BYTES) {
      var r = new FileReader();
      r.onload = function () { done(blobUrl, r.result); };
      r.onerror = function () { done(blobUrl, null); };
      r.readAsDataURL(file);
    } else {
      if (wantKeep && file.size >= MAX_KEEP_BYTES) toast('ফাইল ২ MB-এর বেশি', 'প্রজেক্টের সাথে সংরক্ষণ করা হয়নি — শুধু এই সেশনে বাজবে, রিলোডে হারাবে।');
      done(blobUrl, null);
    }
  }
  function handleSfxUpload(file) {
    if (!file) return;
    var keepEl = $('mc2g1SfxKeep');
    var wantKeep = !keepEl || keepEl.checked;
    var done = function (url, dataUrl) {
      ensureDefaults(MC2.project);
      MC2.project.customSfx.push({ name: file.name, url: url, dataUrl: dataUrl || null });
      refreshAudioSub();
      toast('নিজের SFX যুক্ত হয়েছে!', '"' + file.name + '" এখন SFX লাইব্রেরিতে আছে।');
    };
    var blobUrl = URL.createObjectURL(file);
    if (wantKeep && file.size < MAX_KEEP_BYTES) {
      var r = new FileReader();
      r.onload = function () { done(blobUrl, r.result); };
      r.onerror = function () { done(blobUrl, null); };
      r.readAsDataURL(file);
    } else {
      if (wantKeep && file.size >= MAX_KEEP_BYTES) toast('ফাইল ২ MB-এর বেশি', 'প্রজেক্টের সাথে সংরক্ষণ করা হয়নি — শুধু এই সেশনে থাকবে।');
      done(blobUrl, null);
    }
  }
  function removeCustomBgm() {
    if (MC2.project.bgmTrack && String(MC2.project.bgmTrack).indexOf('custom:') === 0) MC2.project.bgmTrack = 'Energetic Promo';
    MC2.project.bgmCustom = null;
    if (G.customAudio) { try { G.customAudio.pause(); } catch (e) {} }
    refreshAudioSub();
  }
  function removeCustomSfx(idx) {
    var l = (MC2.project && MC2.project.customSfx) || [];
    l.splice(parseInt(idx, 10), 1);
    refreshAudioSub();
  }

  function customBgmBlock() {
    var c = MC2.project.bgmCustom;
    var status = c
      ? ('✅ যুক্ত আছে: <b>' + esc(c.name) + '</b>' + (c.dataUrl ? ' (প্রজেক্টে সংরক্ষিত)' : ' (শুধু এই সেশনে — রিলোডে হারাবে)'))
      : 'এখনো নিজের গান যোগ করা হয়নি।';
    var card = '';
    if (c) {
      card = '<div class="mm-opt-btn" data-bgm-name="custom:' + esc(c.name) + '" style="align-items:flex-start;text-align:left;padding:10px;display:flex;margin-top:8px">'
        + '<div style="display:flex;justify-content:space-between;width:100%;align-items:center"><div style="display:flex;align-items:center;gap:6px"><span class="mm-opt-title" style="font-size:12.5px">🎵 ' + esc(c.name) + '</span><span style="font-size:9.5px;background:#eab308;color:#0b0f19;padding:1px 6px;border-radius:4px;font-weight:700">নিজের গান</span></div>'
        + '<div style="display:flex;gap:6px;align-items:center"><button type="button" class="mm-play-track-preview" data-track-id="custom:' + esc(c.name) + '" style="background:transparent;border:none;color:#eab308;font-size:15px;cursor:pointer;padding:2px 6px" title="শুনুন">▶</button></div></div>'
        + '<div class="mm-opt-desc" style="margin-top:3px;font-size:10px">আপনার আপলোড করা গান — বাছলে BGM হিসেবে বাজবে</div></div>'
        + '<button type="button" class="mm-opt-btn" data-g1-action="bgm-custom-remove" style="width:100%;justify-content:center;padding:6px;font-size:11px;margin-top:6px"><span>🗑 নিজের গান সরান</span></button>';
    }
    return '<div class="mc2g1-block"><div class="mc2g1-block-title">🎵 নিজের গান / মিউজিক যোগ করুন</div>'
      + '<input type="file" id="mc2g1BgmUpload" accept="audio/*" class="mc2g1-file" />'
      + '<label class="mc2g1-note" style="display:block;margin-top:6px"><input type="checkbox" id="mc2g1BgmKeep" checked /> ২ MB-এর কম হলে প্রজেক্টের সাথে সংরক্ষণ করুন (২ MB-এর বেশি হলে শুধু এই সেশনে থাকবে)</label>'
      + '<div class="mc2g1-note" style="margin-top:6px">' + status + '</div>' + card + '</div>';
  }

  function customSfxBlock() {
    var list = (MC2.project && MC2.project.customSfx) || [];
    var rows = list.map(function (s, i) {
      return '<div style="display:flex;gap:6px;align-items:center"><button type="button" class="mm-opt-btn mm-sfx-btn" data-sfx="custom:' + i + '" style="flex:1;align-items:flex-start;padding:8px 12px;text-align:left"><div style="font-weight:700;font-size:12px">🔊 ' + esc(s.name) + '</div></button><button type="button" class="mm-opt-btn" data-g1-action="sfx-remove" data-g1-idx="' + i + '" style="padding:8px 10px" title="সরান">🗑</button></div>';
    }).join('');
    var newRows = NEW_SFX.map(function (s) {
      return '<button type="button" class="mm-opt-btn mm-sfx-btn" data-sfx="' + s.id + '" style="align-items:flex-start;padding:8px 12px;text-align:left"><div style="font-weight:700;font-size:12px">' + s.label + '</div></button>';
    }).join('');
    return '<div class="mc2g1-block"><div class="mc2g1-block-title">✨ আরও সাউন্ড ইফেক্ট</div>'
      + '<div style="display:flex;flex-direction:column;gap:8px">' + newRows + '</div></div>'
      + '<div class="mc2g1-block"><div class="mc2g1-block-title">🔊 নিজের SFX যোগ করুন</div>'
      + '<input type="file" id="mc2g1SfxUpload" accept="audio/*" class="mc2g1-file" />'
      + '<label class="mc2g1-note" style="display:block;margin-top:6px"><input type="checkbox" id="mc2g1SfxKeep" checked /> ২ MB-এর কম হলে প্রজেক্টের সাথে সংরক্ষণ করুন</label>'
      + (rows ? '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' + rows + '</div>' : '<div class="mc2g1-note" style="margin-top:6px">এখনো নিজের SFX যোগ করা হয়নি।</div>')
      + '</div>';
  }

  function lowerThirdBlock() {
    var lt = MC2.project.lowerThird || { name: '', title: '', phone: '', show: false };
    var cl = MC2.project.cornerLogo || { show: false };
    return '<div class="mc2g1-block"><div class="mc2g1-block-title">👤 লোয়ার-থার্ড ও কর্নার লোগো</div>'
      + '<label class="mc2g1-note" style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><input type="checkbox" id="mc2g1LtShow" ' + (lt.show ? 'checked' : '') + ' /> লোয়ার-থার্ড দেখান (নাম + পদবি + ফোন)</label>'
      + '<div style="font-size:12px;color:#94a3b8;margin-bottom:4px">নাম:</div><input type="text" class="mm-input" data-g1-lt="name" value="' + esc(lt.name || '') + '" placeholder="যেমন: মোঃ আব্দুল করিম" />'
      + '<div style="font-size:12px;color:#94a3b8;margin:8px 0 4px">পদবি / পরিচয়:</div><input type="text" class="mm-input" data-g1-lt="title" value="' + esc(lt.title || '') + '" placeholder="যেমন: প্রতিষ্ঠাতা, নোভা" />'
      + '<div style="font-size:12px;color:#94a3b8;margin:8px 0 4px">ফোন:</div><input type="text" class="mm-input" data-g1-lt="phone" value="' + esc(lt.phone || '') + '" placeholder="যেমন: ০১৭১২-৩৪৫৬৭৮" />'
      + '<label class="mc2g1-note" style="display:flex;gap:6px;align-items:center;margin-top:10px"><input type="checkbox" id="mc2g1CornerShow" ' + (cl.show ? 'checked' : '') + ' /> কর্নার লোগো দেখান (ডান-উপরে ব্র্যান্ড লোগো)</label>'
      + '<div class="mc2g1-note" style="margin-top:6px">প্রতিটি দৃশ্যের Timing ট্যাবে লোয়ার-থার্ড লুকানো যায়।</div></div>';
  }

  function logoIntroBlock() {
    var cur = MC2.project.logoIntro || 'fade-zoom';
    var opts = G.logoIntros.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === cur ? ' selected' : '') + '>' + p.name + '</option>';
    }).join('');
    return '<div class="mc2g1-block"><div class="mc2g1-block-title">🎬 লোগো ইন্ট্রো (প্রথম দৃশ্য)</div>'
      + '<select class="mm-select" id="mc2g1LogoIntro" style="width:100%">' + opts + '</select>'
      + '<div class="mc2g1-note" style="margin-top:6px">প্রথম দৃশ্যের প্রথম ১.২ সেকেন্ডে ব্র্যান্ড লোগো + নাম আসবে। থামানো অবস্থায় প্রিভিউ লুপ করে চলে।</div></div>';
  }

  /* ── render wrappers (UI injection) ────────────────────────────────────── */
  var origRenderStudioHtml = MC2.renderStudioHtml;
  MC2.renderStudioHtml = function () {
    var html = origRenderStudioHtml.apply(this, arguments);
    ensureDefaults(this.project);
    var anchor = html.indexOf('id="mmBtnExport"');
    if (anchor !== -1) {
      var closeIdx = html.indexOf('</button>', anchor);
      if (closeIdx !== -1) {
        var q = this.project.previewQuality === 'light' ? '⚡ Light প্রিভিউ' : '🎬 Full প্রিভিউ';
        var btns = ''
          + '<button type="button" id="mmBtnG1Save" data-g1-action="save-open" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">💾 সেভ</button>'
          + '<button type="button" id="mmBtnG1Load" data-g1-action="load-open" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">📂 লোড</button>'
          + '<button type="button" id="mmBtnG1Quality" data-g1-action="quality-toggle" title="Light/Full প্রিভিউ (এক্সপোর্ট সবসময় ফুল কোয়ালিটি)" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">' + q + '</button>'
          + '<button type="button" id="mmBtnG1Sched" data-g1-action="scheduler-open" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">📅 Scheduler</button>';
        html = html.slice(0, closeIdx + 9) + btns + html.slice(closeIdx + 9);
      }
    }
    return html;
  };

  var origRenderInspectorBody = MC2.renderInspectorBody;
  MC2.renderInspectorBody = function (tab) {
    var html = origRenderInspectorBody.apply(this, arguments);
    ensureDefaults(this.project);
    var cur = this.project.scenes[this.activeSceneIndex] || {};
    if (this.activeSceneIndex === 0) html += logoIntroBlock();
    if (tab === 'timing') {
      html += '<div class="mc2g1-block"><label class="mc2g1-note" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="mc2g1HideLT" ' + (cur.hideLowerThird ? 'checked' : '') + ' /> এই দৃশ্যে লোয়ার-থার্ড লুকান</label></div>';
    }
    return html;
  };

  var origRenderDesignSub = MC2.renderDesignSubTabContent;
  MC2.renderDesignSubTabContent = function (sub) {
    var html = origRenderDesignSub.apply(this, arguments);
    ensureDefaults(this.project);
    if (sub === 'brand') html += lowerThirdBlock();
    if (sub === 'style') {
      html += '<div class="mc2g1-block"><div class="mc2g1-block-title">🪄 Smart Auto Look</div>'
        + '<button type="button" class="mm-opt-btn" data-g1-action="smart-look" style="width:100%;justify-content:center;padding:9px;font-size:12px"><span>🪄 বিষয় ও ব্র্যান্ডের রং দেখে স্টাইল বাছুন</span></button>'
        + '<div class="mc2g1-note" style="margin-top:6px">ব্র্যান্ডের প্রধান রঙের সবচেয়ে কাছের স্টাইল + বিষয়ের আলো/অন্ধকার মুড মিলিয়ে বাছা হয়।</div></div>';
    }
    return html;
  };

  var origRenderAudioSub = MC2.renderAudioSubTabContent;
  MC2.renderAudioSubTabContent = function (sub) {
    var html = origRenderAudioSub.apply(this, arguments);
    ensureDefaults(this.project);
    if (sub === 'bgm') html += customBgmBlock();
    if (sub === 'sfx') html += customSfxBlock();
    return html;
  };

  /* ── ONE delegated handler on #tool2Card (studio UI re-renders often) ─── */
  function onG1Click(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-g1-action]') : null;
    if (!t) return;
    var a = t.getAttribute('data-g1-action');
    if (a === 'save-open' || a === 'load-open') openSaveModal();
    else if (a === 'quality-toggle') toggleQuality();
    else if (a === 'scheduler-open') openSchedulerModal(G.lastExportFileName || suggestedFileName('mp4'));
    else if (a === 'smart-look') smartLookStudio();
    else if (a === 'bgm-custom-remove') removeCustomBgm();
    else if (a === 'sfx-remove') removeCustomSfx(t.getAttribute('data-g1-idx'));
  }
  function onG1Change(e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'mc2g1LogoIntro') {
      MC2.project.logoIntro = t.value;
      MC2.renderCanvas();
    } else if (t.id === 'mc2g1BgmUpload') {
      if (t.files && t.files[0]) handleBgmUpload(t.files[0]);
      t.value = '';
    } else if (t.id === 'mc2g1SfxUpload') {
      if (t.files && t.files[0]) handleSfxUpload(t.files[0]);
      t.value = '';
    } else if (t.id === 'mc2g1LtShow') {
      ensureDefaults(MC2.project);
      MC2.project.lowerThird.show = t.checked;
      MC2.renderCanvas();
    } else if (t.id === 'mc2g1CornerShow') {
      ensureDefaults(MC2.project);
      MC2.project.cornerLogo.show = t.checked;
      MC2.renderCanvas();
    } else if (t.id === 'mc2g1HideLT') {
      var s = MC2.project.scenes[MC2.activeSceneIndex];
      if (s) { s.hideLowerThird = t.checked; MC2.renderCanvas(); }
    }
  }
  function onG1Input(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var f = t.getAttribute('data-g1-lt');
    if (f) {
      ensureDefaults(MC2.project);
      MC2.project.lowerThird[f] = t.value;
      MC2.renderCanvas();
    }
  }
  function ensureDelegated() {
    var card = $('tool2Card');
    if (!card || G._delegatedBound) return;
    G._delegatedBound = true;
    card.addEventListener('click', onG1Click);
    card.addEventListener('change', onG1Change);
    card.addEventListener('input', onG1Input);
  }

  /* ── updateView wrapper: keep delegation + autosave alive ─────────────── */
  var origUpdateView = MC2.updateView;
  MC2.updateView = function () {
    var r = origUpdateView.apply(this, arguments);
    ensureDefaults(this.project);
    ensureDelegated();
    startAutosave();
    return r;
  };

  /* ── init ──────────────────────────────────────────────────────────────── */
  injectCss();
  ensureDefaults(MC2.project);
  restoreCustomAudio();
  ensureDelegated();
  startAutosave();

})();
