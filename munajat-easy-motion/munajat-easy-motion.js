/* Munajat Easy Motion — combined shell (Magic Studio cartoon flow +
   MotionZ Pro ad flow + original style/template library).
   Handoff: localStorage 'munajat-easy-motion-handoff' + ?embed=easy-motion&easy=1
   Receiving pages consume the handoff once (fresh < 10 min). */
(function () {
  'use strict';
  var DATA = window.MunajatEasyMotionData || { styles: [], templates: [], samples: [] };
  var HANDOFF_KEY = 'munajat-easy-motion-handoff';
  var state = { type: 'cartoon', format: '9:16', styleId: (DATA.styles[0] || {}).id || '', styleCat: 'সব', pvSet: '', pvExpr: '', pvTime: 'morning', pvWeather: 'sunny' }; /* Phase 45 bg */
  var loaded = { cartoon: false, ad: false };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bn(n) { return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[+d]; }); }
  function styleById(id) { return DATA.styles.filter(function (s) { return s.id === id; })[0] || DATA.styles[0] || null; }
  function setStatus(id, msg, cls) { var el = $(id); if (el) { el.textContent = msg; el.className = 'status ' + (cls || ''); } }

  /* ---------- tabs ---------- */
  function showTab(tab) {
    ['home', 'cartoon', 'ad', 'styles', 'templates', 'projects'].forEach(function (t) {
      var sec = $('tab-' + t); if (sec) sec.hidden = t !== tab;
    });
    document.querySelectorAll('.tabbtn2').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    if (tab === 'cartoon' && !loaded.cartoon) loadFlow('cartoon', false);
    if (tab === 'ad' && !loaded.ad) loadFlow('ad', false);
    if (tab === 'projects') renderProjects();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tabbtn2').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
  });

  /* ---------- home chooser ---------- */
  function setType(type) {
    state.type = type;
    $('typeCartoon').classList.toggle('selected', type === 'cartoon');
    $('typeAd').classList.toggle('selected', type === 'ad');
    updatePreview();
  }
  $('typeCartoon').addEventListener('click', function () { setType('cartoon'); });
  $('typeAd').addEventListener('click', function () { setType('ad'); });
  document.querySelectorAll('#fmtRow .fmtbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.format = b.getAttribute('data-fmt');
      document.querySelectorAll('#fmtRow .fmtbtn').forEach(function (x) { x.classList.toggle('selected', x === b); });
      updatePreview();
    });
  });
  $('promptText').addEventListener('input', updatePreview);
  $('btnPickStyle').addEventListener('click', function () { showTab('styles'); });

  /* ---------- live animated preview (Phase 42) ----------
     Root cause of the static preview: this used to be a gradient text
     card only — no canvas, no animation loop, no sample scene. Now the
     preview runs the app's own parametric cartoon engine
     (../cartoon-studio/cartoon-engine.js, window.MunajatCartoon) on a
     ready sample scene built from the current type/style/format/story
     text, so it animates on load and updates live. Play speaks the
     lines with the browser's free Bangla speechSynthesis voice when
     one exists; otherwise it says so honestly and runs caption-only.
     Music is a labelled synthesized WebAudio loop (no audio files). */
  var PV_SAMPLE = {
    cartoon: [
      'আসসালামু আলাইকুম! আমি রফিক, আজ শীতের সকাল!',
      'শিউলি, দেখো তো — টুনটুনটা কেমন লাফাচ্ছে!',
      'হি হি! চলো, আজকের মজার গল্পটা শুরু করি!'
    ],
    ad: [
      'আপনার পণ্যের জন্য ঝকঝকে মোশন অ্যাড!',
      'অফার চলছে — আজই অর্ডার করুন!',
      'Munajat Easy Motion দিয়ে সহজেই বানান।'
    ]
  };
  /* Phase 44: rotation includes the new sets; the pickers below list
     EVERY engine set (80) and expression (57) so nothing is hidden. */
  var PV_SETS = {
    cartoon: ['village-home-exterior', 'tea-stall', 'school-classroom', 'playground',
      'vegetable-market', 'farm-yard', 'folklore-village-night', 'river'],
    ad: ['city-street', 'market', 'office-room', 'wedding-hall',
      'sports-field', 'train-station', 'hospital-reception', 'rooftop']
  };
  var PV_EXPRS = ['joyful', 'laughing', 'excited', 'gentle', 'proud', 'happy'];
  function pvExpr(i, speakerTurn) {
    if (state.pvExpr) return speakerTurn ? state.pvExpr : 'gentle';
    return PV_EXPRS[i % PV_EXPRS.length];
  }
  function pvSetFor(i) {
    if (state.pvSet) return state.pvSet;
    var list = PV_SETS[state.type];
    var E = window.MunajatCartoon;
    var valid = list.filter(function (id) {
      return !E || !E.SETS || E.SETS.some(function (x) { return x.id === id; });
    });
    var use = valid.length ? valid : list;
    return use[i % use.length];
  }
  var PV_DIMS = { '9:16': [540, 960], '16:9': [960, 540], '1:1': [720, 720], '4:5': [720, 900] };
  var pv = {
    scenes: [], lines: [], total: 0, visualStyle: '',
    playing: false, paused: false, musicOn: false,
    offset: 0, startedAt: 0, raf: 0, lastCaption: '', playTimer: 0,
    audioCtx: null, musicTimer: 0, musicStep: 0,
    reduced: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  };

  function pvLines() {
    var prompt = ($('promptText').value || '').trim();
    if (!prompt) return PV_SAMPLE[state.type].slice();
    var parts = prompt.replace(/([।.!?])\s+/g, '$1\n').split(/\n+/)
      .map(function (x) { return x.trim(); })
      .filter(function (x) { return x.length > 1; });
    if (!parts.length) parts = [prompt];
    /* long single blob -> chunk so captions cycle */
    if (parts.length === 1 && parts[0].length > 90) {
      var words = parts[0].split(/\s+/), chunks = [], cur = '';
      words.forEach(function (w) {
        if ((cur + ' ' + w).length > 70 && cur) { chunks.push(cur); cur = w; }
        else cur = cur ? cur + ' ' + w : w;
      });
      if (cur) chunks.push(cur);
      parts = chunks;
    }
    return parts.slice(0, 6).map(function (x) { return x.slice(0, 110); });
  }

  function pvVisualStyle(st) {
    if (st && st.magicVisual) return st.magicVisual;
    var byMotion = { kinetic: 'comic', pop: 'kids-pastel', slide: 'flat-explainer',
      zoom: 'cinematic', bounce: 'comic', flip: 'neon', typewriter: 'whiteboard',
      'fade-up': 'storybook' };
    return (st && byMotion[st.motion]) || 'storybook';
  }

  function pvBuildScenes() {
    var st = styleById(state.styleId);
    var accent = (st && st.accent) || '#0d9488';
    var accent2 = (st && st.accent2) || '#db2777';
    pv.lines = pvLines();
    pv.visualStyle = pvVisualStyle(st);
    var speakers = state.type === 'cartoon' ? ['রফিক', 'শিউলি', 'টুনটুন'] : ['উপস্থাপক'];
    var raw = pv.lines.map(function (line, i) {
      var speaker = speakers[i % speakers.length];
      var chars;
      if (state.type === 'cartoon') {
        chars = [
          { name: 'রফিক', kind: 'human', gender: 'male', age: 'adult', outfit: 'panjabi-topi',
            headwear: 'tupi', beardStyle: 'full', color: accent, x: 0.30,
            action: speaker === 'রফিক' ? 'talk' : (i % 2 ? 'wave' : 'idle'),
            expression: pvExpr(i, speaker === 'রফিক') },
          { name: 'শিউলি', kind: 'human', gender: 'female', age: 'adult', outfit: 'hijab',
            headwear: 'hijab', color: accent2, x: 0.70,
            action: speaker === 'শিউলি' ? 'talk' : (i % 2 ? 'idle' : 'wave'),
            expression: pvExpr(i + 2, speaker === 'শিউলি') },
          { name: 'টুনটুন', kind: 'bird', x: 0.50, scale: 0.8,
            action: speaker === 'টুনটুন' ? 'talk' : 'idle', expression: pvExpr(i + 4, speaker === 'টুনটুন') }
        ];
      } else {
        chars = [
          { name: 'উপস্থাপক', kind: 'human', gender: 'male', age: 'adult', outfit: 'shirt-pants',
            headwear: 'none', hairStyle: 'short', color: accent, x: 0.34,
            action: 'talk', expression: pvExpr(i, true) },
          { name: 'সহউপস্থাপক', kind: 'human', gender: 'female', age: 'adult', outfit: 'hijab',
            headwear: 'hijab', color: accent2, x: 0.68,
            action: i % 2 ? 'point' : 'wave', expression: pvExpr(i + 3, false) }
        ];
      }
      return {
        duration: Math.max(2.8, Math.min(5, 1.6 + line.length / 14)),
        set: pvSetFor(i),
        timeOfDay: state.pvTime || 'morning', /* Phase 45 */
        weather: state.pvWeather || 'sunny',
        camera: i % 3 === 1 ? 'pan-right' : 'zoom-in',
        characters: chars,
        dialogue: [{ speaker: speaker, text: line }],
        narration: line, subtitle: true,
        visualStyle: pv.visualStyle
      };
    });
    var E = window.MunajatCartoon;
    pv.scenes = (E && E.normalizeScene)
      ? raw.map(function (sc, i) {
          var norm = E.normalizeScene(sc, i);
          /* Phase 45: keep chosen set/time/weather even if an older
             engine normalizeScene strips the new fields. */
          norm.set = sc.set;
          norm.timeOfDay = sc.timeOfDay;
          norm.weather = sc.weather;
          return norm;
        })
      : raw;
    pv.total = pv.scenes.reduce(function (a, sc) { return a + sc.duration; }, 0) || 1;
    if (pv.offset >= pv.total) pv.offset = 0;
  }

  function pvCurrentLine(t) {
    var acc = 0;
    for (var i = 0; i < pv.scenes.length; i++) {
      if (t < acc + pv.scenes[i].duration) return pv.lines[i] || '';
      acc += pv.scenes[i].duration;
    }
    return pv.lines[pv.lines.length - 1] || '';
  }

  function pvDrawFallback(ctx, W, H, t) {
    /* Engine script failed to load: still never a static/blank card. */
    var st = styleById(state.styleId);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, st ? st.bg[0] : '#bae6fd'); g.addColorStop(1, st ? st.bg[1] : '#fef9c3');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(W * (0.2 + 0.6 * ((t % 12) / 12)), H * 0.2, W * 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.fillRect(0, H * 0.78, W, H * 0.22);
    [0.32, 0.68].forEach(function (fx, i) {
      var bob = Math.sin(t * 4 + i * 2) * H * 0.012;
      ctx.fillStyle = i ? '#db2777' : '#0d9488';
      ctx.beginPath(); ctx.arc(W * fx, H * 0.58 + bob, W * 0.11, 0, 7); ctx.fill();
      ctx.fillRect(W * fx - W * 0.09, H * 0.66 + bob, W * 0.18, H * 0.14);
    });
    ctx.fillStyle = 'rgba(8,10,30,.78)'; ctx.fillRect(0, H * 0.86, W, H * 0.14);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 ' + Math.round(W * 0.045) + 'px "Hind Siliguri",sans-serif';
    ctx.fillText(pvCurrentLine(t).slice(0, 46), W / 2, H * 0.93);
  }

  function pvDraw(t) {
    var cv = $('previewCanvas'); if (!cv) return;
    var ctx = cv.getContext('2d');
    var E = window.MunajatCartoon;
    try {
      if (E && E.drawFrame && pv.scenes.length) {
        E.drawFrame(ctx, cv.width, cv.height, pv.scenes, t,
          { subtitles: true, visualStyle: pv.visualStyle, watermark: 'Munajat Easy Motion' });
      } else pvDrawFallback(ctx, cv.width, cv.height, t);
    } catch (e) { pvDrawFallback(ctx, cv.width, cv.height, t); }
    var line = pvCurrentLine(t);
    if (line !== pv.lastCaption) {
      pv.lastCaption = line;
      var cap = $('previewCaption'); if (cap) cap.textContent = line;
    }
  }

  function pvNow() {
    if (pv.paused || (pv.reduced && !pv.playing)) return pv.offset % pv.total;
    return (pv.offset + (performance.now() - pv.startedAt) / 1000) % pv.total;
  }

  function pvLoop() {
    pv.raf = requestAnimationFrame(pvLoop);
    if (document.hidden) return;
    var home = $('tab-home');
    if (home && home.hidden) return;
    pvDraw(pvNow());
  }

  function pvBanglaVoice() {
    if (!('speechSynthesis' in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    for (var i = 0; i < voices.length; i++) {
      if (/^bn([-_]|$)/i.test(voices[i].lang || '')) return voices[i];
    }
    return null;
  }

  function pvVoiceNote(msg) {
    var el = $('previewVoiceNote'); if (el) el.textContent = msg;
  }

  function pvRefreshVoiceNote() {
    if (pv.playing) return;
    if (pv.reduced) {
      pvVoiceNote('কম-মোশন (reduced-motion) সেটিং অনুযায়ী প্রিভিউ স্থির ফ্রেমে আছে — ▶ চাপলে চলবে।');
    } else if (pvBanglaVoice()) {
      pvVoiceNote('🎙️ ব্রাউজারের ফ্রি বাংলা ভয়েস তৈরি — ▶ চাপলে ভয়েসসহ প্রিভিউ চলবে।');
    } else {
      pvVoiceNote('🎙️ এই ব্রাউজারে বাংলা ভয়েস নেই — ▶ চাপলে ক্যাপশনসহ চলবে (ভয়েস ছাড়া)।');
    }
  }

  /* Synthesized music loop (labelled in the toggle; no audio files). */
  function pvMusicStart() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { pvVoiceNote('🎵 এই ব্রাউজারে মিউজিক চালানো যায়নি (WebAudio নেই)।'); return; }
    if (!pv.audioCtx) pv.audioCtx = new AC();
    if (pv.audioCtx.state === 'suspended') pv.audioCtx.resume();
    if (pv.musicTimer) return;
    var notes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33];
    pv.musicTimer = setInterval(function () {
      if (!pv.musicOn || pv.paused || !pv.audioCtx) return;
      var t0 = pv.audioCtx.currentTime;
      var osc = pv.audioCtx.createOscillator(), gain = pv.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[pv.musicStep++ % notes.length];
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.055, t0 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(gain); gain.connect(pv.audioCtx.destination);
      osc.start(t0); osc.stop(t0 + 0.45);
    }, 460);
  }
  function pvMusicStop() {
    if (pv.musicTimer) { clearInterval(pv.musicTimer); pv.musicTimer = 0; }
  }
  function pvSetMusic(on) {
    pv.musicOn = !!on;
    var btn = $('btnPreviewMusic');
    if (btn) {
      btn.setAttribute('aria-pressed', pv.musicOn ? 'true' : 'false');
      btn.textContent = pv.musicOn ? '🎵 মিউজিক: চালু (সিন্থেসাইজড)' : '🎵 মিউজিক: বন্ধ';
    }
    if (pv.musicOn) pvMusicStart(); else pvMusicStop();
  }

  function pvSetPlayBtn() {
    var btn = $('btnPreviewPlay'); if (!btn) return;
    btn.textContent = pv.playing && !pv.paused ? '⏸ বিরতি দিন'
      : pv.playing && pv.paused ? '▶ আবার চালান'
      : '▶ ভয়েসসহ প্রিভিউ চালান';
  }

  function pvStopPlayback(reset) {
    if (pv.playTimer) { clearTimeout(pv.playTimer); pv.playTimer = 0; }
    pv.playing = false; pv.paused = false;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (reset) { pv.offset = 0; pv.startedAt = performance.now(); }
    pvSetPlayBtn(); pvRefreshVoiceNote();
  }

  function pvPlay() {
    if (pv.playing && !pv.paused) { /* pause */
      pv.offset = pvNow(); pv.paused = true;
      if ('speechSynthesis' in window) window.speechSynthesis.pause();
      pvSetPlayBtn(); pvVoiceNote('⏸ প্রিভিউ বিরতিতে আছে — ▶ আবার চালান চাপুন।');
      return;
    }
    if (pv.playing && pv.paused) { /* resume */
      pv.paused = false; pv.startedAt = performance.now();
      if ('speechSynthesis' in window) window.speechSynthesis.resume();
      pvSetPlayBtn(); pvVoiceNote('▶ প্রিভিউ চলছে…');
      return;
    }
    /* fresh play from the top, scene sequence + voiceover */
    pv.playing = true; pv.paused = false;
    pv.offset = 0; pv.startedAt = performance.now();
    pvSetPlayBtn();
    var voice = pvBanglaVoice();
    if (voice && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      pv.lines.forEach(function (line) {
        var u = new SpeechSynthesisUtterance(line);
        try { u.voice = voice; } catch (e) { /* keep lang-only */ }
        u.lang = voice.lang || 'bn-BD'; u.rate = 0.95;
        try { window.speechSynthesis.speak(u); } catch (e) {}
      });
      pvVoiceNote('🎙️ বাংলা ভয়েসসহ প্রিভিউ চলছে (' + voice.name + ')।');
    } else {
      pvVoiceNote('🎙️ এই ব্রাউজারে বাংলা ভয়েস পাওয়া যায়নি — ক্যাপশনসহ প্রিভিউ চলছে (ভয়েস ছাড়া)।');
    }
    if (pv.musicOn) pvMusicStart();
    /* sequence ends -> back to ambient loop (never static) */
    if (pv.playTimer) clearTimeout(pv.playTimer);
    pv.playTimer = setTimeout(function () {
      pv.playTimer = 0;
      if (pv.playing && !pv.paused) {
        pv.offset = pvNow(); pv.startedAt = performance.now();
        pv.playing = false; pvSetPlayBtn(); pvRefreshVoiceNote();
      }
    }, pv.total * 1000 + 400);
  }

  function updatePreview() {
    var st = styleById(state.styleId);
    var prompt = ($('promptText').value || '').trim();
    var firstLine = prompt.split('\n')[0].slice(0, 70);
    $('previewTitle').textContent = firstLine ||
      (state.type === 'cartoon' ? 'আপনার কার্টুন গল্প' : 'আপনার মোশন অ্যাড');
    $('previewSub').textContent =
      (state.type === 'cartoon' ? '🎭 ২ডি কার্টুন গল্প' : '🚀 কমার্শিয়াল মোশন অ্যাড') +
      ' · ' + state.format + (st ? ' · ' + st.label : '');
    $('chosenStyleLabel').textContent = st ? st.label : '—';
    var box = $('previewBox'), badge = $('previewBadge');
    if (st) {
      box.style.background = 'linear-gradient(150deg,' + st.bg[0] + ',' + st.bg[1] + ')';
      box.style.fontFamily = "'" + (st.font || 'Hind Siliguri') + "','Hind Siliguri',sans-serif";
      badge.style.background = st.accent; badge.style.color = st.bg[0];
      badge.textContent = st.label;
    }
    var dims = PV_DIMS[state.format] || PV_DIMS['9:16'];
    var cv = $('previewCanvas');
    if (cv && (cv.width !== dims[0] || cv.height !== dims[1])) {
      cv.width = dims[0]; cv.height = dims[1];
    }
    box.style.maxWidth = state.format === '16:9' ? '560px'
      : state.format === '1:1' ? '400px' : state.format === '4:5' ? '360px' : '320px';
    pvBuildScenes();
    pv.lastCaption = '';
    pvDraw(pvNow()); /* immediate rich frame even before the loop ticks */
  }

  function pvInit() {
    pv.startedAt = performance.now();
    var play = $('btnPreviewPlay'), stop = $('btnPreviewStop'), music = $('btnPreviewMusic');
    if (play) play.addEventListener('click', pvPlay);
    if (stop) stop.addEventListener('click', function () {
      pvStopPlayback(true);
      pvVoiceNote('⏹ ভয়েস-প্রিভিউ থামানো হয়েছে — নমুনা অ্যানিমেশন চলছে।');
    });
    if (music) music.addEventListener('click', function () { pvSetMusic(!pv.musicOn); });
    if ('speechSynthesis' in window && window.speechSynthesis.addEventListener) {
      window.speechSynthesis.addEventListener('voiceschanged', pvRefreshVoiceNote);
    }
    pvRefreshVoiceNote();
    if (!pv.raf) pvLoop();
  }

  /* ---------- start / handoff ---------- */
  function loadFlow(type, withHandoff) {
    var frame = type === 'cartoon' ? $('frameCartoon') : $('frameAd');
    var base = type === 'cartoon' ? '../magic-studio/magic-studio.html' : '../motionz-pro/motionz-pro.html';
    frame.src = base + '?embed=easy-motion' + (withHandoff ? '&easy=1' : '') + '&t=' + Date.now();
    loaded[type] = true;
  }
  $('btnStart').addEventListener('click', function () {
    var prompt = ($('promptText').value || '').trim();
    if (!prompt) {
      setStatus('homeStatus', '⚠️ আগে গল্প/টপিক/বিজ্ঞাপনের লেখা দিন, অথবা টেমপ্লেট থেকে একটা বাছুন।', 'err');
      $('promptText').focus();
      return;
    }
    var st = styleById(state.styleId);
    var handoff = {
      type: state.type, prompt: prompt, format: state.format,
      styleId: state.styleId, style: st, ts: Date.now(),
      bg: { set: state.pvSet || '', timeOfDay: state.pvTime || 'morning',
        weather: state.pvWeather || 'sunny' } /* Phase 45 */
    };
    try { localStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff)); } catch (e) {}
    setStatus('homeStatus', '✅ এডিটরে পাঠানো হচ্ছে — লেখা, মাপ ও স্টাইল বসে যাবে।', 'ok');
    loadFlow(state.type, true);
    showTab(state.type);
  });

  /* ---------- styles ---------- */
  function renderStyleFilters() {
    var cats = ['সব'];
    DATA.styles.forEach(function (s) { if (cats.indexOf(s.cat) < 0) cats.push(s.cat); });
    $('styleFilters').innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (state.styleCat === c ? ' selected' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
    document.querySelectorAll('#styleFilters .chip').forEach(function (b) {
      b.addEventListener('click', function () { state.styleCat = b.getAttribute('data-cat'); renderStyleFilters(); renderStyles(); });
    });
  }
  function renderStyles() {
    var q = (($('styleSearch').value || '').trim()).toLowerCase();
    var list = DATA.styles.filter(function (s) {
      if (state.styleCat !== 'সব' && s.cat !== state.styleCat) return false;
      if (q && (s.label + ' ' + s.cat + ' ' + (s.desc || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    $('styleCount').textContent = bn(DATA.styles.length);
    $('styleGrid').innerHTML = list.map(function (s) {
      return '<button type="button" class="stylecard' + (state.styleId === s.id ? ' selected' : '') + '" data-style="' + esc(s.id) + '">' +
        '<span class="sw" style="background:linear-gradient(140deg,' + esc(s.bg[0]) + ',' + esc(s.bg[1]) + ');color:' + esc(s.text) + ';font-family:\'' + esc(s.font || 'Hind Siliguri') + '\',sans-serif">' + esc(s.label) + '</span>' +
        '<span class="meta"><b>' + esc(s.label) + '</b><span>' + esc(s.cat) + ' · ' + esc(s.desc || '') + '</span></span></button>';
    }).join('') || '<p class="muted">কোনো স্টাইল পাওয়া যায়নি — খোঁজ বদলান।</p>';
    document.querySelectorAll('#styleGrid .stylecard').forEach(function (card) {
      card.addEventListener('click', function () {
        state.styleId = card.getAttribute('data-style');
        renderStyles(); updatePreview();
        var st = styleById(state.styleId);
        setStatus('styleStatus', '✅ স্টাইল বাছা হয়েছে: ' + (st ? st.label : '') + ' — হোমে ফিরে ভিডিও শুরু করুন।', 'ok');
      });
    });
  }
  $('styleSearch').addEventListener('input', renderStyles);

  /* ---------- templates & samples ---------- */
  function applyTemplate(t) {
    setType(t.type);
    $('promptText').value = t.prompt || '';
    state.format = t.format || '9:16';
    document.querySelectorAll('#fmtRow .fmtbtn').forEach(function (x) {
      x.classList.toggle('selected', x.getAttribute('data-fmt') === state.format);
    });
    if (t.styleId && styleById(t.styleId)) state.styleId = t.styleId;
    renderStyles(); updatePreview();
    showTab('home');
    setStatus('homeStatus', '✅ টেমপ্লেট বসেছে: ' + t.label + ' — লেখা নিজের মতো বদলে শুরু করুন।', 'ok');
  }
  function renderTemplates() {
    $('templateGrid').innerHTML = DATA.templates.map(function (t, i) {
      return '<div class="tplcard"><span class="pill">' + (t.type === 'cartoon' ? '🎭 কার্টুন গল্প' : '🚀 মোশন অ্যাড') + '</span><span class="pill">' + esc(t.format) + '</span>' +
        '<b>' + esc(t.label) + '</b><p>' + esc(t.desc || '') + '</p>' +
        '<button type="button" class="btn sm" data-tpl="' + i + '">এটা দিয়ে শুরু করুন</button></div>';
    }).join('');
    document.querySelectorAll('[data-tpl]').forEach(function (b) {
      b.addEventListener('click', function () { applyTemplate(DATA.templates[+b.getAttribute('data-tpl')]); });
    });
  }
  function renderSamples(filter) {
    /* Fuller showcase: cartoon samples use the app's own original
       example posters; ad samples use the style gradient + big icon. */
    var posters = ['../assets/examples/poster-cha-er-bil.webp', '../assets/examples/poster-tuntun-proshno.webp',
      '../assets/examples/poster-english-bazar.webp', '../assets/examples/poster-biggan-gach.webp'];
    var pi = 0;
    $('sampleGrid').innerHTML = DATA.samples.filter(function (s) { return !filter || filter === 'all' || s.type === filter; }).map(function (s) {
      var st = styleById(s.styleId);
      var bg = st ? 'linear-gradient(140deg,' + st.bg[0] + ',' + st.bg[1] + ')' : '#ede9fe';
      var fg = st ? st.text : '#211d3d';
      var visual = s.type === 'cartoon'
        ? '<img src="' + posters[pi++ % posters.length] + '" alt="' + esc(s.label) + '" style="width:100%;height:180px;object-fit:cover;border-radius:12px;margin-bottom:10px;display:block">'
        : '<div style="border-radius:12px;padding:26px 14px;text-align:center;background:' + bg + ';color:' + fg + ';font-weight:800;font-size:19px;margin-bottom:10px">🚀 ' + esc(s.label) + '</div>';
      return '<div class="samplecard">' + visual +
        '<b>' + esc(s.label) + '</b>' +
        '<span class="pill">' + (s.type === 'cartoon' ? '🎭 কার্টুন গল্প' : '🚀 মোশন অ্যাড') + '</span><span class="pill">' + esc(s.format) + '</span>' +
        '<p>' + esc(s.desc || '') + '</p></div>';
    }).join('');
  }

  /* ---------- projects hub ---------- */
  function readJson(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function renderProjects() {
    var magic = readJson('munajat-magic-projects', []);
    var motionz = readJson('munajat-motionz-projects-v1', []);
    var cards = [];
    (Array.isArray(magic) ? magic : []).forEach(function (m) {
      cards.push({ kind: 'cartoon', id: m.id, name: m.name || 'কার্টুন প্রজেক্ট', format: m.format || '', updated: m.updated || m.created || 0, scenes: m.scenes });
    });
    (Array.isArray(motionz) ? motionz : []).forEach(function (m) {
      cards.push({ kind: 'ad', id: m.id, name: m.name || 'মোশন অ্যাড প্রজেক্ট', format: m.format || '', updated: m.updatedAt || m.createdAt || 0, scenes: (m.scenes || []).length });
    });
    cards.sort(function (a, b) { return b.updated - a.updated; });
    if (!cards.length) {
      $('projectGrid').innerHTML = '<p class="muted">এখনো কোনো প্রজেক্ট নেই — হোম থেকে প্রথম ভিডিও শুরু করুন।</p>';
      return;
    }
    $('projectGrid').innerHTML = cards.map(function (c, i) {
      var when = c.updated ? new Date(c.updated).toLocaleString('bn-BD') : '';
      return '<div class="projcard"><span class="pill">' + (c.kind === 'cartoon' ? '🎭 কার্টুন গল্প' : '🚀 মোশন অ্যাড') + '</span>' +
        (c.format ? '<span class="pill">' + esc(c.format) + '</span>' : '') +
        '<b>' + esc(c.name) + '</b><p>' + (c.scenes != null ? bn(c.scenes) + ' দৃশ্য · ' : '') + esc(when) + '</p>' +
        '<button type="button" class="btn sm" data-proj="' + i + '">খুলুন</button></div>';
    }).join('');
    document.querySelectorAll('[data-proj]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = cards[+b.getAttribute('data-proj')];
        var frame = c.kind === 'cartoon' ? $('frameCartoon') : $('frameAd');
        var base = c.kind === 'cartoon' ? '../magic-studio/magic-studio.html' : '../motionz-pro/motionz-pro.html';
        frame.src = base + '?embed=easy-motion&project=' + encodeURIComponent(c.id) + '&t=' + Date.now();
        loaded[c.kind] = true;
        showTab(c.kind);
      });
    });
  }

  /* ---------- init ---------- */
  renderStyleFilters();
  renderStyles();
  renderTemplates();
  renderSamples();
  document.querySelectorAll('#sampleFilters .chip').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#sampleFilters .chip').forEach(function (x) { x.classList.toggle('selected', x === b); });
      renderSamples(b.getAttribute('data-sfilter'));
    });
  });
  /* Phase 44 pickers: every engine set + expression, from the engine */
  (function fillPvPickers() {
    var E = window.MunajatCartoon;
    var setSel = $('pvSetSelect'), exprSel = $('pvExprSelect');
    if (setSel && E && E.SETS) E.SETS.forEach(function (x) {
      var o = document.createElement('option'); o.value = x.id; o.textContent = x.label || x.id;
      setSel.appendChild(o);
    });
    if (exprSel && E && E.EXPRESSION_OPTIONS) E.EXPRESSION_OPTIONS.forEach(function (x) {
      var o = document.createElement('option'); o.value = x.id; o.textContent = x.label || x.id;
      exprSel.appendChild(o);
    });
    if (setSel) setSel.addEventListener('change', function () { state.pvSet = setSel.value; updatePreview(); });
    if (exprSel) exprSel.addEventListener('change', function () { state.pvExpr = exprSel.value; updatePreview(); });
    /* Phase 45: time + weather selects and the ৭০০+ background library.
       Static Bangla options live in the HTML; engine labels win if given. */
    var timeSel = $('pvTimeSelect'), weatherSel = $('pvWeatherSelect');
    function relabel(sel, raw) {
      if (!sel || !Array.isArray(raw)) return;
      raw.forEach(function (item) {
        var id = typeof item === 'string' ? item : item && (item.id || item.value);
        if (id === 'day') id = 'morning';
        var label = item && typeof item === 'object' ? (item.label || item.name) : null;
        if (!id || !label) return;
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value === id) sel.options[i].textContent = label;
        }
      });
    }
    if (E) { relabel(timeSel, E.BG_TIMES); relabel(weatherSel, E.BG_WEATHER); }
    function syncPvBgControls() {
      if (setSel) {
        var has = false;
        for (var i = 0; i < setSel.options.length; i++) {
          if (setSel.options[i].value === state.pvSet) has = true;
        }
        if (!has && state.pvSet) {
          var o = document.createElement('option');
          o.value = state.pvSet; o.textContent = state.pvSet;
          setSel.appendChild(o);
        }
        setSel.value = state.pvSet;
      }
      if (timeSel) timeSel.value = state.pvTime || 'morning';
      if (weatherSel) weatherSel.value = state.pvWeather || 'sunny';
    }
    if (timeSel) timeSel.addEventListener('change', function () {
      state.pvTime = timeSel.value || 'morning'; updatePreview();
    });
    if (weatherSel) weatherSel.addEventListener('change', function () {
      state.pvWeather = weatherSel.value || 'sunny'; updatePreview();
    });
    var bgBtn = $('btnPvBgLibrary');
    if (bgBtn) bgBtn.addEventListener('click', function () {
      if (!window.MunajatBgPicker) return;
      window.MunajatBgPicker.open({
        current: { set: state.pvSet || pvSetFor(0),
          timeOfDay: state.pvTime || 'morning',
          weather: state.pvWeather || 'sunny' },
        onPick: function (pick) {
          state.pvSet = pick.set;
          state.pvTime = pick.timeOfDay;
          state.pvWeather = pick.weather;
          syncPvBgControls();
          updatePreview();
        }
      });
    });
    syncPvBgControls();
  })();
  updatePreview();
  pvInit();
  window.MunajatEasyMotion = { state: state, showTab: showTab, data: DATA,
    preview: { play: pvPlay, stop: function () { pvStopPlayback(true); },
      setMusic: pvSetMusic,
      getState: function () { return { playing: pv.playing, paused: pv.paused,
        musicOn: pv.musicOn, lines: pv.lines.slice(), total: pv.total,
        visualStyle: pv.visualStyle, reduced: pv.reduced,
        pvSet: state.pvSet, pvTime: state.pvTime, pvWeather: state.pvWeather,
          scenes: pv.scenes.map(function (sc) { return { set: sc.set,
            timeOfDay: sc.timeOfDay, weather: sc.weather,
            expressions: (sc.characters || []).map(function (c) { return c.expression; }) }; }) }; } } };
})();
