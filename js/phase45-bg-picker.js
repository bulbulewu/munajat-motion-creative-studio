/* ============================================================================
   Munajat Phase 45 — shared background library picker (৭০০+ ব্যাকগ্রাউন্ড)
   ----------------------------------------------------------------------------
   window.MunajatBgPicker.open({
     current: { set, timeOfDay, weather },
     onPick: function ({ set, timeOfDay, weather }) {}
   })

   Engine contract (cartoon-studio/cartoon-engine.js, window.MunajatCartoon):
     SETS >= 140 x {id, label, cat}; BG_CATEGORIES [{id, label}];
     BG_TIMES ids dawn/morning/noon/afternoon/evening/night (legacy day =
     morning); BG_WEATHER ids sunny/cloudy/rain/fog/winter/spring;
     bgCatalog() = base places x 6 times (>= 840);
     drawBackgroundThumb(canvas, setId, timeOfDay, weather).

   Everything is read defensively at open() time: if any engine field is
   missing (older engine, partial load), built-in Bangla fallbacks keep the
   modal working — places x 6 times are derived from SETS, thumbnails fall
   back to drawThumbnail(), then to a plain gradient. No external assets.
   ========================================================================== */
(function (global) {
  'use strict';

  var FALLBACK_TIMES = [
    { id: 'dawn', label: 'ভোর' },
    { id: 'morning', label: 'সকাল' },
    { id: 'noon', label: 'দুপুর' },
    { id: 'afternoon', label: 'বিকেল' },
    { id: 'evening', label: 'সন্ধ্যা' },
    { id: 'night', label: 'রাত' }
  ];
  var FALLBACK_WEATHER = [
    { id: 'sunny', label: '☀️ রোদেলা' },
    { id: 'cloudy', label: '☁️ মেঘলা' },
    { id: 'rain', label: '🌧️ বৃষ্টি' },
    { id: 'fog', label: '🌫️ কুয়াশা' },
    { id: 'winter', label: '❄️ শীত' },
    { id: 'spring', label: '🌸 বসন্ত' }
  ];
  var PAGE = 60; /* cards rendered at a time; 'আরও দেখান' adds another page */

  function bn(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '০১২৩৪৫৬৭৮৯'[+d]; });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function engine() { return global.MunajatCartoon || {}; }

  /* Merge an engine option list ([{id,label}] or ['id',…]) over the Bangla
     fallback: fallback order/ids always survive, engine labels win, extra
     engine ids are appended. Legacy 'day' is folded into 'morning'. */
  function mergeOptions(raw, fallback) {
    var out = fallback.map(function (o) { return { id: o.id, label: o.label }; });
    var byId = {};
    out.forEach(function (o) { byId[o.id] = o; });
    if (Array.isArray(raw)) raw.forEach(function (item) {
      var id = typeof item === 'string' ? item : item && (item.id || item.value);
      if (!id) return;
      id = String(id);
      if (id === 'day') id = 'morning';
      var label = item && typeof item === 'object' ? (item.label || item.name) : null;
      if (byId[id]) { if (label) byId[id].label = String(label); }
      else { byId[id] = { id: id, label: String(label || id) }; out.push(byId[id]); }
    });
    return out;
  }
  function times() { return mergeOptions(engine().BG_TIMES, FALLBACK_TIMES); }
  function weathers() { return mergeOptions(engine().BG_WEATHER, FALLBACK_WEATHER); }
  function labelOf(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id || '';
  }
  function normTime(v) {
    if (!v || v === 'day') return 'morning';
    return String(v);
  }
  function normWeather(v) { return v ? String(v) : 'sunny'; }

  function sets() {
    var raw = engine().SETS;
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    raw.forEach(function (s) {
      var id = typeof s === 'string' ? s : s && s.id;
      if (!id || seen[id]) return;
      seen[id] = true;
      out.push({
        id: String(id),
        label: String((s && s.label) || id),
        cat: s && s.cat != null ? String(s.cat) : ''
      });
    });
    return out;
  }

  /* Categories: engine BG_CATEGORIES first, then any set.cat not covered
     (cat may carry the category id or its Bangla label). */
  function categories(setList) {
    var out = [], byId = {}, byLabel = {};
    var raw = engine().BG_CATEGORIES;
    if (Array.isArray(raw)) raw.forEach(function (c) {
      var id = typeof c === 'string' ? c : c && (c.id || c.value);
      if (!id || byId[id]) return;
      var item = { id: String(id), label: String((c && (c.label || c.name)) || id) };
      byId[item.id] = item; byLabel[item.label] = item; out.push(item);
    });
    setList.forEach(function (s) {
      if (!s.cat) return;
      if (byId[s.cat]) s.catId = s.cat;
      else if (byLabel[s.cat]) s.catId = byLabel[s.cat].id;
      else {
        s.catId = s.cat;
        byId[s.cat] = { id: s.cat, label: s.cat };
        out.push(byId[s.cat]);
      }
    });
    return out;
  }

  /* Catalog = places x times. Prefer engine bgCatalog() when it parses into
     at least as many unique place+time pairs as the derived list; otherwise
     derive from SETS so the picker never breaks on a shape change. */
  function catalog() {
    var setList = sets();
    var timeList = times();
    var cats = categories(setList);
    var setById = {}, catLabel = {};
    setList.forEach(function (s) { setById[s.id] = s; });
    cats.forEach(function (c) { catLabel[c.id] = c.label; });
    var timeIds = {};
    timeList.forEach(function (t) { timeIds[t.id] = true; });

    function makeItem(setId, timeId, catId) {
      var s = setById[setId];
      return {
        set: setId,
        timeOfDay: timeId,
        placeLabel: s ? s.label : setId,
        timeLabel: labelOf(timeList, timeId),
        catId: catId || (s ? (s.catId || '') : ''),
        catLabel: catLabel[catId || (s ? s.catId : '')] || ''
      };
    }

    var derived = [];
    setList.forEach(function (s) {
      timeList.forEach(function (t) { derived.push(makeItem(s.id, t.id)); });
    });

    var items = derived;
    try {
      var rawCat = typeof engine().bgCatalog === 'function' ? engine().bgCatalog() : null;
      if (Array.isArray(rawCat) && rawCat.length) {
        var seen = {}, parsed = [];
        rawCat.forEach(function (it) {
          if (!it || typeof it !== 'object') return;
          var setId = it.set || it.setId || it.place || it.placeId || null;
          var timeId = it.timeOfDay || it.time || it.tod || null;
          if ((!setId || !timeId) && it.id) {
            /* composite ids like "village-home-exterior__dawn" */
            var parts = String(it.id).split(/__|:|\|/);
            if (parts.length >= 2) { setId = setId || parts[0]; timeId = timeId || parts[parts.length - 1]; }
          }
          if (!setId || !setById[setId]) return;
          timeId = normTime(timeId);
          if (!timeIds[timeId]) return;
          var key = setId + '|' + timeId;
          if (seen[key]) return;
          seen[key] = true;
          var catId = it.cat || it.category || null;
          if (catId && !catLabel[catId]) {
            var match = cats.filter(function (c) { return c.label === catId; })[0];
            catId = match ? match.id : setById[setId].catId;
          }
          parsed.push(makeItem(setId, timeId, catId));
        });
        if (parsed.length >= derived.length && parsed.length) items = parsed;
      }
    } catch (e) { items = derived; }

    var places = {};
    items.forEach(function (it) { places[it.set] = true; });
    return {
      items: items, sets: setList, times: timeList, weathers: weathers(),
      categories: cats, placeCount: Object.keys(places).length
    };
  }

  /* ---------------- modal ---------------- */
  var els = null;       /* built once, reused */
  var state = null;     /* per-open state */
  var observer = null;
  var lastFocus = null;
  var prevOverflow = '';

  var CSS = [
    '.mbgp-backdrop{position:fixed;inset:0;z-index:99999;background:rgba(2,6,23,.66);',
    'display:flex;align-items:flex-end;justify-content:center;padding:0}',
    '.mbgp-panel{background:var(--card,#fff);color:var(--text,#111827);width:100%;max-width:1080px;',
    'max-height:94dvh;display:flex;flex-direction:column;border-radius:18px 18px 0 0;',
    'box-shadow:0 -12px 48px rgba(0,0,0,.45);font-size:17px;line-height:1.45}',
    '@media(min-width:720px){.mbgp-backdrop{align-items:center;padding:18px}',
    '.mbgp-panel{border-radius:18px;max-height:92dvh}}',
    '@media(prefers-color-scheme:dark){.mbgp-panel{background:var(--card,#0f172a);color:var(--text,#f1f5f9)}',
    '.mbgp-chip,.mbgp-card,.mbgp-input,.mbgp-select{background:#1e293b;color:#f1f5f9;border-color:#334155}}',
    '.mbgp-head{display:flex;align-items:center;gap:10px;padding:14px 16px 6px}',
    '.mbgp-title{font-size:22px;font-weight:800;margin:0;flex:1}',
    '.mbgp-close{min-height:46px;padding:8px 16px;font-size:17px;font-weight:700;border-radius:12px;',
    'border:1px solid #cbd5e1;background:transparent;color:inherit;cursor:pointer}',
    '.mbgp-count{padding:2px 16px 8px;font-size:17px;font-weight:600;opacity:.92}',
    '.mbgp-tools{padding:0 16px 10px;display:flex;flex-direction:column;gap:10px}',
    '.mbgp-row{display:flex;flex-wrap:wrap;gap:10px;align-items:end}',
    '.mbgp-row label{display:flex;flex-direction:column;gap:4px;font-weight:700;font-size:16px;flex:1;min-width:150px}',
    '.mbgp-input,.mbgp-select{min-height:48px;font-size:17px;padding:8px 12px;border-radius:12px;',
    'border:1.5px solid #cbd5e1;background:#fff;color:#111827;width:100%;box-sizing:border-box}',
    '.mbgp-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;-webkit-overflow-scrolling:touch}',
    '.mbgp-chip{flex:0 0 auto;min-height:44px;padding:8px 16px;font-size:16px;font-weight:700;',
    'border-radius:999px;border:1.5px solid #cbd5e1;background:#fff;color:#111827;cursor:pointer}',
    '.mbgp-chip.mbgp-on{background:#0d9488;border-color:#0d9488;color:#fff}',
    '.mbgp-grid{overflow-y:auto;padding:6px 16px 16px;display:grid;gap:12px;',
    'grid-template-columns:repeat(auto-fill,minmax(150px,1fr));align-content:start}',
    '@media(min-width:720px){.mbgp-grid{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}}',
    '.mbgp-card{display:flex;flex-direction:column;gap:6px;padding:8px;text-align:left;cursor:pointer;',
    'border:2px solid #e2e8f0;border-radius:14px;background:#fff;color:#111827;font-size:16px}',
    '.mbgp-card:hover{border-color:#0d9488}',
    '.mbgp-card.mbgp-current{border-color:#0d9488;box-shadow:0 0 0 2px #0d9488 inset}',
    '.mbgp-card canvas{width:100%;aspect-ratio:16/9;height:auto;border-radius:9px;background:#bae6fd;display:block}',
    '.mbgp-card b{font-size:16px;line-height:1.35}',
    '.mbgp-card span{font-size:14.5px;opacity:.85}',
    '.mbgp-empty{grid-column:1/-1;text-align:center;padding:34px 10px;font-size:18px}',
    '.mbgp-more{margin:0 16px 16px;min-height:52px;font-size:18px;font-weight:800;border-radius:14px;',
    'border:none;background:#0d9488;color:#fff;cursor:pointer}',
    '.mbgp-more[hidden]{display:none}'
  ].join('');

  function build() {
    if (els) return els;
    if (!document.getElementById('mbgp-style')) {
      var style = document.createElement('style');
      style.id = 'mbgp-style';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    var backdrop = document.createElement('div');
    backdrop.className = 'mbgp-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML =
      '<div class="mbgp-panel" role="dialog" aria-modal="true" aria-label="ব্যাকগ্রাউন্ড লাইব্রেরি">'
      + '<div class="mbgp-head"><h2 class="mbgp-title">🏞️ ব্যাকগ্রাউন্ড লাইব্রেরি</h2>'
      + '<button type="button" class="mbgp-close" data-mbgp-close>✕ বন্ধ করুন</button></div>'
      + '<div class="mbgp-count" data-mbgp-count></div>'
      + '<div class="mbgp-tools">'
      + '<input type="search" class="mbgp-input" data-mbgp-search '
      + 'placeholder="🔎 জায়গার নাম খুঁজুন… (যেমন: গ্রাম, স্কুল, নদী)" aria-label="ব্যাকগ্রাউন্ড খুঁজুন">'
      + '<div class="mbgp-chips" data-mbgp-chips role="group" aria-label="বিভাগ বাছুন"></div>'
      + '<div class="mbgp-row">'
      + '<label>🕐 সময়<select class="mbgp-select" data-mbgp-time aria-label="সময় বাছুন"></select></label>'
      + '<label>🌤️ আবহাওয়া<select class="mbgp-select" data-mbgp-weather aria-label="আবহাওয়া বাছুন"></select></label>'
      + '</div></div>'
      + '<div class="mbgp-grid" data-mbgp-grid></div>'
      + '<button type="button" class="mbgp-more" data-mbgp-more hidden>আরও দেখান</button>'
      + '</div>';
    document.body.appendChild(backdrop);
    els = {
      backdrop: backdrop,
      count: backdrop.querySelector('[data-mbgp-count]'),
      search: backdrop.querySelector('[data-mbgp-search]'),
      chips: backdrop.querySelector('[data-mbgp-chips]'),
      time: backdrop.querySelector('[data-mbgp-time]'),
      weather: backdrop.querySelector('[data-mbgp-weather]'),
      grid: backdrop.querySelector('[data-mbgp-grid]'),
      more: backdrop.querySelector('[data-mbgp-more]')
    };
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop || e.target.closest('[data-mbgp-close]')) close();
    });
    els.search.addEventListener('input', function () {
      state.query = els.search.value.trim().toLowerCase();
      renderGrid(true);
    });
    els.chips.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-mbgp-cat]');
      if (!chip) return;
      state.cat = chip.getAttribute('data-mbgp-cat');
      renderChips();
      renderGrid(true);
    });
    els.time.addEventListener('change', function () {
      state.time = els.time.value;
      renderGrid(true);
    });
    els.weather.addEventListener('change', function () {
      state.weather = els.weather.value;
      renderGrid(false); /* same cards, thumbnails redrawn with new weather */
    });
    els.more.addEventListener('click', function () {
      state.shown += PAGE;
      renderGrid(false);
    });
    els.grid.addEventListener('click', function (e) {
      var card = e.target.closest('[data-mbgp-set]');
      if (!card || !state) return;
      var pick = {
        set: card.getAttribute('data-mbgp-set'),
        timeOfDay: card.getAttribute('data-mbgp-time'),
        weather: state.weather
      };
      var onPick = state.onPick;
      close();
      if (typeof onPick === 'function') {
        try { onPick(pick); } catch (err) { /* host page error must not trap the modal */ }
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state && !els.backdrop.hidden) close();
    });
    return els;
  }

  function filtered() {
    var q = state.query;
    return state.data.items.filter(function (it) {
      if (state.cat !== 'all' && it.catId !== state.cat) return false;
      if (state.time !== 'all' && it.timeOfDay !== state.time) return false;
      if (q) {
        var hay = (it.placeLabel + ' ' + it.set + ' ' + it.catLabel + ' ' + it.timeLabel).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function renderChips() {
    var cats = [{ id: 'all', label: 'সব বিভাগ' }].concat(state.data.categories);
    els.chips.innerHTML = cats.map(function (c) {
      return '<button type="button" class="mbgp-chip' + (state.cat === c.id ? ' mbgp-on' : '')
        + '" data-mbgp-cat="' + esc(c.id) + '" aria-pressed="' + (state.cat === c.id ? 'true' : 'false') + '">' + esc(c.label) + '</button>';
    }).join('');
  }

  function drawThumb(canvas) {
    if (canvas.getAttribute('data-mbgp-drawn')) return;
    canvas.setAttribute('data-mbgp-drawn', '1');
    var setId = canvas.getAttribute('data-set');
    var timeId = canvas.getAttribute('data-time');
    var weatherId = state ? state.weather : 'sunny';
    var E = engine();
    try {
      if (typeof E.drawBackgroundThumb === 'function') {
        E.drawBackgroundThumb(canvas, setId, timeId, weatherId);
        return;
      }
      throw new Error('no drawBackgroundThumb');
    } catch (e1) {
      try {
        if (typeof E.drawThumbnail === 'function') {
          var legacy = timeId === 'evening' || timeId === 'night' ? timeId : 'day';
          E.drawThumbnail(canvas, {
            set: setId, timeOfDay: legacy, weather: weatherId,
            duration: 4, characters: [], dialogue: [], narration: ''
          }, ' ', '');
          return;
        }
        throw new Error('no drawThumbnail');
      } catch (e2) { /* plain gradient below */ }
    }
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    var sky = { dawn: ['#fda4af', '#fef3c7'], morning: ['#7dd3fc', '#e0f2fe'],
      noon: ['#38bdf8', '#bae6fd'], afternoon: ['#fbbf24', '#fef3c7'],
      evening: ['#fb923c', '#7c2d12'], night: ['#0f172a', '#1e3a8a'] }[timeId] || ['#7dd3fc', '#e0f2fe'];
    var g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = weatherId === 'winter' ? '#f8fafc' : '#22c55e';
    ctx.fillRect(0, canvas.height * 0.78, canvas.width, canvas.height * 0.22);
    ctx.font = '44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(timeId === 'night' ? '🌙' : '☀️', canvas.width * 0.82, canvas.height * 0.3);
    if (weatherId === 'rain') ctx.fillText('🌧️', canvas.width * 0.2, canvas.height * 0.3);
    if (weatherId === 'fog') ctx.fillText('🌫️', canvas.width * 0.2, canvas.height * 0.3);
  }

  function renderGrid(resetShown) {
    if (!state) return;
    if (resetShown) state.shown = PAGE;
    var list = filtered();
    var visible = list.slice(0, state.shown);
    var weatherLabel = labelOf(state.data.weathers, state.weather);
    if (observer) { observer.disconnect(); observer = null; }
    if (!visible.length) {
      els.grid.innerHTML = '<div class="mbgp-empty">😔 এই খোঁজে কোনো ব্যাকগ্রাউন্ড পাওয়া যায়নি।<br>'
        + 'খোঁজের লেখা মুছে বা অন্য বিভাগ/সময় বেছে দেখুন।</div>';
    } else {
      els.grid.innerHTML = visible.map(function (it) {
        var isCurrent = state.current.set === it.set
          && state.current.timeOfDay === it.timeOfDay
          && state.current.weather === state.weather;
        return '<button type="button" class="mbgp-card' + (isCurrent ? ' mbgp-current' : '')
          + '" data-mbgp-set="' + esc(it.set) + '" data-mbgp-time="' + esc(it.timeOfDay) + '">'
          + '<canvas width="320" height="180" data-set="' + esc(it.set)
          + '" data-time="' + esc(it.timeOfDay) + '" aria-hidden="true"></canvas>'
          + '<b>' + esc(it.placeLabel) + ' — ' + esc(it.timeLabel) + '</b>'
          + '<span>' + esc(it.catLabel || 'ব্যাকগ্রাউন্ড') + ' · ' + esc(weatherLabel)
          + (isCurrent ? ' · ✅ এখন বসানো' : '') + '</span></button>';
      }).join('');
    }
    els.more.hidden = list.length <= state.shown;
    if (!els.more.hidden) {
      els.more.textContent = 'আরও দেখান (বাকি ' + bn(list.length - state.shown) + 'টি)';
    }
    var total = state.data.items.length;
    els.count.textContent = 'মোট ' + bn(total) + 'টি ব্যাকগ্রাউন্ড ('
      + bn(state.data.placeCount) + ' জায়গা × ' + bn(state.data.times.length)
      + ' সময়) + আবহাওয়া · এই ফিল্টারে ' + bn(list.length) + 'টি';
    /* Lazy thumbnails: only cards near the visible grid area are drawn. */
    var canvases = els.grid.querySelectorAll('canvas[data-set]');
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { drawThumb(en.target); observer.unobserve(en.target); }
        });
      }, { root: els.grid, rootMargin: '240px' });
      canvases.forEach(function (cv) { observer.observe(cv); });
    } else {
      canvases.forEach(drawThumb);
    }
  }

  function open(opts) {
    if (typeof document === 'undefined' || !document.body) return false;
    opts = opts || {};
    var current = opts.current || {};
    var data = catalog();
    build();
    state = {
      data: data,
      onPick: opts.onPick,
      current: {
        set: current.set || current.setId || '',
        timeOfDay: normTime(current.timeOfDay || current.time || current.tod),
        weather: normWeather(current.weather)
      },
      query: '',
      cat: 'all',
      /* Start on the scene's current time so the placed card is visible;
         'সব সময়' shows every place x time combination. */
      time: current.timeOfDay || current.time || current.tod ? normTime(current.timeOfDay || current.time || current.tod) : 'all',
      weather: normWeather(current.weather),
      shown: PAGE
    };
    els.search.value = '';
    els.time.innerHTML = '<option value="all">সব সময়</option>' + data.times.map(function (t) {
      return '<option value="' + esc(t.id) + '">' + esc(t.label) + '</option>';
    }).join('');
    els.time.value = state.time;
    if (els.time.value !== state.time) { state.time = 'all'; els.time.value = 'all'; }
    els.weather.innerHTML = data.weathers.map(function (w) {
      return '<option value="' + esc(w.id) + '">' + esc(w.label) + '</option>';
    }).join('');
    els.weather.value = state.weather;
    if (els.weather.value !== state.weather) { state.weather = 'sunny'; els.weather.value = 'sunny'; }
    renderChips();
    renderGrid(true);
    lastFocus = document.activeElement;
    prevOverflow = document.body.style.overflow || '';
    document.body.style.overflow = 'hidden';
    els.backdrop.hidden = false;
    els.grid.scrollTop = 0;
    /* Focus search on desktop only — on mobile it would pop the keyboard
       over the grid before the user has seen any background. */
    if (!global.matchMedia || global.matchMedia('(pointer:fine)').matches) {
      try { els.search.focus({ preventScroll: true }); } catch (e) { els.search.focus(); }
    }
    return true;
  }

  function close() {
    if (!els || els.backdrop.hidden) { state = null; return; }
    els.backdrop.hidden = true;
    if (observer) { observer.disconnect(); observer = null; }
    document.body.style.overflow = prevOverflow;
    state = null;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    lastFocus = null;
  }

  global.MunajatBgPicker = {
    open: open,
    close: close,
    /* exposed for host pages/tests; not required by the contract */
    catalog: catalog,
    times: times,
    weathers: weathers,
    normTime: normTime,
    normWeather: normWeather
  };
})(typeof window !== 'undefined' ? window : globalThis);
