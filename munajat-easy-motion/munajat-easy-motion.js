/* Munajat Easy Motion — combined shell (Magic Studio cartoon flow +
   MotionZ Pro ad flow + original style/template library).
   Handoff: localStorage 'munajat-easy-motion-handoff' + ?embed=easy-motion&easy=1
   Receiving pages consume the handoff once (fresh < 10 min). */
(function () {
  'use strict';
  var DATA = window.MunajatEasyMotionData || { styles: [], templates: [], samples: [] };
  var HANDOFF_KEY = 'munajat-easy-motion-handoff';
  var state = { type: 'cartoon', format: '9:16', styleId: (DATA.styles[0] || {}).id || '', styleCat: 'সব' };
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

  function updatePreview() {
    var st = styleById(state.styleId);
    var prompt = ($('promptText').value || '').trim();
    var firstLine = prompt.split('\n')[0].slice(0, 70);
    $('previewTitle').textContent = firstLine || (state.type === 'cartoon' ? 'আপনার কার্টুন গল্প' : 'আপনার মোশন অ্যাড');
    $('previewSub').textContent = (state.type === 'cartoon' ? '🎭 ২ডি কার্টুন গল্প' : '🚀 কমার্শিয়াল মোশন অ্যাড') + ' · ' + state.format + (st ? ' · ' + st.label : '');
    $('chosenStyleLabel').textContent = st ? st.label : '—';
    var box = $('previewBox');
    if (st) {
      box.style.background = 'linear-gradient(150deg,' + st.bg[0] + ',' + st.bg[1] + ')';
      box.style.color = st.text;
      box.style.fontFamily = "'" + (st.font || 'Hind Siliguri') + "','Hind Siliguri',sans-serif";
      var badge = $('previewBadge');
      badge.style.background = st.accent; badge.style.color = st.bg[0];
      badge.textContent = st.label;
    }
    var ratio = { '9:16': '9 / 13', '16:9': '16 / 9', '1:1': '1 / 1', '4:5': '4 / 5' }[state.format] || '9 / 13';
    box.style.aspectRatio = ratio;
    box.style.maxWidth = state.format === '9:16' ? '340px' : '560px';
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
      styleId: state.styleId, style: st, ts: Date.now()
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
  updatePreview();
  window.MunajatEasyMotion = { state: state, showTab: showTab, data: DATA };
})();
