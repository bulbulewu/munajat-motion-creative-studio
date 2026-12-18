/* Munajat Home dashboard (Phase 31) — default landing tab of index.html.
   100% original. Reads (never modifies) the project indexes of Cartoon
   Studio 2 / Magic Studio / AI Video Maker, counts Cartoon Studio skills
   read-only, and keeps its own folder assignments in
   'munajat-home-folders-v1'. Example stories come from cs2-data.js
   (window.CS2Data) so scripts stay exact. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function fmtDate(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (e) { return ''; }
  }
  function fmtBytes(bytes) {
    if (!bytes || bytes < 1) return '০ KB';
    if (bytes < 1024) return bnNum(Math.round(bytes)) + ' B';
    if (bytes < 1048576) return bnNum((bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)) + ' KB';
    if (bytes < 1073741824) return bnNum((bytes / 1048576).toFixed(2)) + ' MB';
    return bnNum((bytes / 1073741824).toFixed(2)) + ' GB';
  }

  /* ── tab deep link (?tab=…) ── */
  var TAB_ALLOW = ['home', 'masterhub', 'tool', 'tool2', 'metadata', 'promptify', 'editor', 'aiapi', 'settings'];
  function applyTabFromUrl() {
    var tab = null;
    try { tab = new URLSearchParams(window.location.search).get('tab'); } catch (e) {}
    if (TAB_ALLOW.indexOf(tab) === -1) tab = 'home';
    if (typeof window.showTab === 'function') window.showTab(tab);
    return tab;
  }

  /* ── install button ── */
  function wireInstall() {
    var btn = $('homeInstallBtn'), help = $('homeInstallHelp');
    if (!btn) return;
    function render(state) {
      if (state && state.installed) {
        btn.textContent = '✅ অ্যাপ ইনস্টল করা আছে';
        btn.disabled = true;
        if (help) help.hidden = true;
      } else if (state && state.canInstall) {
        btn.textContent = '📲 অ্যাপ ইনস্টল করুন';
        btn.disabled = false;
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
          if (r.outcome !== 'accepted' && r.outcome !== 'installed') {
            if (help) help.hidden = false;
          }
        });
      } else if (help) {
        help.hidden = !help.hidden;
        if (!help.hidden) help.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  /* ── example stories ── */
  var EXAMPLES = [
    { id: 'story-cha-er-bil', slug: 'cha-er-bil' },
    { id: 'story-tuntun-proshno', slug: 'tuntun-proshno' },
    { id: 'story-english-bazar', slug: 'english-bazar' },
    { id: 'story-biggan-gach', slug: 'biggan-gach' }
  ];
  function storyById(id) {
    var list = (window.CS2Data && window.CS2Data.STORIES) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function renderExamples() {
    var box = $('homeExamples');
    if (!box) return;
    var html = '';
    EXAMPLES.forEach(function (ex) {
      var st = storyById(ex.id);
      if (!st) return;
      var wide = st.format === '16:9';
      var fmtLabel = wide ? '16:9 — YouTube' : '9:16 — Shorts / Reels';
      var poster = 'assets/examples/poster-' + ex.slug + '.webp';
      var sample = 'assets/examples/sample-' + ex.slug + '.webm';
      var remake = 'cartoon-studio-2/cartoon-studio-2.html?story=' + encodeURIComponent(st.id) + '&voice=1';
      html += '<article class="home-example">'
        + '<div class="home-example-media' + (wide ? ' wide' : '') + '">'
        + '<video controls preload="none" poster="' + poster + '" src="' + sample + '"'
        + ' aria-label="' + esc(st.title) + ' — ৬ সেকেন্ডের নমুনা ঝলক"></video></div>'
        + '<div class="home-example-body">'
        + '<h4>' + esc(st.title) + '</h4>'
        + '<div class="home-example-meta">'
        + '<span class="home-pill">উদাহরণ গল্প</span>'
        + '<span class="home-pill">' + esc(st.cat) + '</span>'
        + '<span class="home-pill">' + esc(fmtLabel) + '</span>'
        + '<span class="home-pill">প্রায় ' + bnNum(st.length) + ' সেকেন্ড</span>'
        + '<span class="home-pill">' + bnNum(st.cast.length) + 'টি চরিত্র</span>'
        + '</div>'
        + '<p class="home-example-note">উপরে ৬ সেকেন্ডের নমুনা ঝলক (পোস্টার অ্যানিমেশন, শব্দ নেই) — '
        + 'পুরো গল্পটা নিজের গলায় বা AI ভয়েসে বানিয়ে নিন।</p>'
        + '<div class="home-example-actions">'
        + '<a class="home-btn home-btn-primary home-btn-sm" href="' + remake + '">🎙️ নিজের গলায় বানান</a>'
        + '<button type="button" class="home-btn home-btn-ghost home-btn-sm" data-home-script="'
        + esc(st.id) + '">📜 Script দেখুন</button>'
        + '</div></div></article>';
    });
    box.innerHTML = html || '<div class="home-empty">উদাহরণ গল্প লোড হয়নি।</div>';
  }

  /* script modal */
  var modalLastFocus = null;
  function openScriptModal(storyId) {
    var st = storyById(storyId);
    var modal = $('homeScriptModal');
    if (!st || !modal) return;
    modalLastFocus = document.activeElement;
    $('homeScriptTitle').textContent = st.title;
    $('homeScriptMeta').textContent = st.cat + ' • ' + st.format + ' • প্রায় ' + bnNum(st.length) + ' সেকেন্ড';
    $('homeScriptText').textContent = st.script;
    $('homeScriptRemake').href = 'cartoon-studio-2/cartoon-studio-2.html?story='
      + encodeURIComponent(st.id) + '&voice=1';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    $('homeScriptClose').focus();
  }
  function closeScriptModal() {
    var modal = $('homeScriptModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (modalLastFocus && modalLastFocus.focus) modalLastFocus.focus();
  }
  function wireScriptModal() {
    var modal = $('homeScriptModal');
    if (!modal) return;
    $('homeExamples').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-home-script]') : null;
      if (b) openScriptModal(b.getAttribute('data-home-script'));
    });
    $('homeScriptClose').addEventListener('click', closeScriptModal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeScriptModal(); });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') { closeScriptModal(); return; }
      if (e.key === 'Tab') {
        var focusables = modal.querySelectorAll('button, a[href]');
        if (!focusables.length) return;
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ── unified projects + folders ── */
  var FOLDERS_KEY = 'munajat-home-folders-v1';
  var MAGIC_TEMPLATES = {
    'family-fun': 'মজার পারিবারিক', 'islamic-story': 'ইসলামিক গল্প',
    'english-learn': 'ইংরেজি শেখা', 'product-promo': 'প্রোডাক্ট প্রোমো',
    'stock-motion': 'স্টক মোশন', 'custom': 'নিজের মতো'
  };
  var folderState = { folders: [], assignments: {} };
  var filterFolder = 'all'; /* 'all' | 'none' | folderId */
  var searchText = '';
  var allProjects = [];
  var DISPLAY_CAP = 24;

  function loadFolders() {
    var data = readJSON(FOLDERS_KEY, null);
    if (data && Array.isArray(data.folders) && data.assignments && typeof data.assignments === 'object') {
      folderState = {
        folders: data.folders.filter(function (f) { return f && f.id && f.name; }),
        assignments: data.assignments
      };
    } else {
      folderState = { folders: [], assignments: {} };
    }
  }
  function saveFolders() {
    try { localStorage.setItem(FOLDERS_KEY, JSON.stringify(folderState)); return true; }
    catch (e) { return false; }
  }
  function folderName(id) {
    for (var i = 0; i < folderState.folders.length; i++) {
      if (folderState.folders[i].id === id) return folderState.folders[i].name;
    }
    return '';
  }
  function collectProjects() {
    var out = [];
    var cs2 = readJSON('munajat-cs2-projects', []);
    if (Array.isArray(cs2)) cs2.forEach(function (m) {
      if (!m || !m.id) return;
      out.push({
        key: 'cs2:' + m.id, app: 'cs2', icon: '🎬', appLabel: 'কার্টুন স্টুডিও ২',
        name: m.name || 'নামহীন প্রজেক্ট', updated: m.updated || m.created || 0,
        meta: (m.format || '9:16') + ' • ' + bnNum(m.scenes || 0) + 'টি দৃশ্য',
        url: 'cartoon-studio-2/cartoon-studio-2.html?project=' + encodeURIComponent(m.id)
      });
    });
    var magic = readJSON('munajat-magic-projects', []);
    if (Array.isArray(magic)) magic.forEach(function (m) {
      if (!m || !m.id) return;
      out.push({
        key: 'magic:' + m.id, app: 'magic', icon: '🪄', appLabel: 'ম্যাজিক স্টুডিও',
        name: m.name || 'নামহীন প্রজেক্ট', updated: m.updated || m.created || 0,
        meta: (MAGIC_TEMPLATES[m.template] || 'ম্যাজিক') + ' • ' + (m.format || '9:16')
          + ' • ' + bnNum(m.scenes || 0) + 'টি দৃশ্য',
        url: 'magic-studio/magic-studio.html?project=' + encodeURIComponent(m.id)
      });
    });
    var lib = readJSON('mmvs-aivm-library-v1', null);
    if (lib && Array.isArray(lib.projects)) lib.projects.forEach(function (m) {
      if (!m || !m.id) return;
      var secs = Math.max(0, Math.round(m.seconds || 0));
      out.push({
        key: 'aivm:' + m.id, app: 'aivm', icon: '🎥', appLabel: 'AI Video Maker',
        name: m.name || 'নামহীন প্রজেক্ট', updated: m.updatedAt || m.createdAt || 0,
        meta: bnNum(m.scenes || 0) + 'টি দৃশ্য • মোট প্রায় ' + bnNum(secs) + ' সেকেন্ড',
        url: 'ai-video-maker/ai-video-maker.html?project=' + encodeURIComponent(m.id)
      });
    });
    /* Phase 44: MotionZ Pro projects (also the Easy Motion ad flow) */
    var motionz = readJSON('munajat-motionz-projects-v1', []);
    if (Array.isArray(motionz)) motionz.forEach(function (m) {
      if (!m || !m.id) return;
      out.push({
        key: 'motionz:' + m.id, app: 'motionz', icon: '🎙️', appLabel: 'MotionZ Pro / Easy Motion',
        name: m.name || 'নামহীন প্রজেক্ট', updated: m.updatedAt || m.createdAt || 0,
        meta: (m.format || '9:16') + ' • ' + bnNum((m.scenes || []).length) + 'টি দৃশ্য',
        url: 'motionz-pro/motionz-pro.html?project=' + encodeURIComponent(m.id)
      });
    });
    out.sort(function (a, b) { return b.updated - a.updated; });
    return out;
  }

  /* Phase 44: rename / delete a project in its own store (confirm first).
     Folder assignment (move) already existed via the card <select>. */
  var PROJECT_STORES = {
    cs2: { index: 'munajat-cs2-projects', prefix: 'munajat-cs2-project-',
      current: 'munajat-cs2-current', voiceDb: 'munajat-cartoon-studio-2' },
    magic: { index: 'munajat-magic-projects', prefix: 'munajat-magic-project-',
      current: 'munajat-magic-current', voiceDb: 'munajat-magic-studio' }
  };
  function renameProject(app, id, name) {
    name = String(name || '').trim().slice(0, 80);
    if (!name) return false;
    try {
      if (PROJECT_STORES[app]) {
        var st = PROJECT_STORES[app];
        var data = readJSON(st.prefix + id, null);
        if (data) { data.name = name; data.updated = Date.now();
          localStorage.setItem(st.prefix + id, JSON.stringify(data)); }
        var idx = readJSON(st.index, []);
        if (Array.isArray(idx)) {
          idx = idx.map(function (m) {
            return m && m.id === id ? Object.assign({}, m, { name: name }) : m;
          });
          localStorage.setItem(st.index, JSON.stringify(idx));
        }
        return true;
      }
      if (app === 'motionz') {
        var list = readJSON('munajat-motionz-projects-v1', []);
        if (!Array.isArray(list)) return false;
        var found = false;
        list = list.map(function (m) {
          if (m && m.id === id) { found = true; return Object.assign({}, m, { name: name }); }
          return m;
        });
        if (found) localStorage.setItem('munajat-motionz-projects-v1', JSON.stringify(list));
        return found;
      }
      if (app === 'aivm') {
        var lib = readJSON('mmvs-aivm-library-v1', null);
        if (!lib || !Array.isArray(lib.projects)) return false;
        var hit = false;
        lib.projects = lib.projects.map(function (m) {
          if (m && m.id === id) { hit = true; return Object.assign({}, m, { name: name }); }
          return m;
        });
        if (hit) localStorage.setItem('mmvs-aivm-library-v1', JSON.stringify(lib));
        return hit;
      }
    } catch (e) { return false; }
    return false;
  }
  function deleteProjectEverywhere(app, id, key) {
    try {
      if (PROJECT_STORES[app]) {
        var st = PROJECT_STORES[app];
        localStorage.removeItem(st.prefix + id);
        var idx = readJSON(st.index, []);
        if (Array.isArray(idx)) {
          localStorage.setItem(st.index, JSON.stringify(
            idx.filter(function (m) { return m && m.id !== id; })));
        }
        if (localStorage.getItem(st.current) === id) localStorage.removeItem(st.current);
        /* best-effort: drop the saved narration blob too (only if the
           DB already exists — opening a fresh one would create an empty
           DB without the app's object store) */
        try {
          if (indexedDB.databases) {
            indexedDB.databases().then(function (dbs) {
              if (!(dbs || []).some(function (d) { return d.name === st.voiceDb; })) return;
              var req = indexedDB.open(st.voiceDb);
              req.onsuccess = function () {
                var db = req.result;
                try {
                  if (db.objectStoreNames.contains('audio')) {
                    db.transaction('audio', 'readwrite').objectStore('audio').delete('voice-' + id);
                  }
                } catch (e) {}
                db.close();
              };
            }).catch(function () {});
          }
        } catch (e) {}
      } else if (app === 'motionz') {
        var list = readJSON('munajat-motionz-projects-v1', []);
        if (Array.isArray(list)) {
          localStorage.setItem('munajat-motionz-projects-v1', JSON.stringify(
            list.filter(function (m) { return m && m.id !== id; })));
        }
      } else if (app === 'aivm') {
        var lib = readJSON('mmvs-aivm-library-v1', null);
        if (lib && Array.isArray(lib.projects)) {
          lib.projects = lib.projects.filter(function (m) { return m && m.id !== id; });
          localStorage.setItem('mmvs-aivm-library-v1', JSON.stringify(lib));
        }
      } else return false;
      if (folderState.assignments[key]) {
        delete folderState.assignments[key];
        saveFolders();
      }
      return true;
    } catch (e) { return false; }
  }

  function projectStatus(msg, kind) {
    var el = $('homeProjectStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'home-status' + (kind ? ' ' + kind : '');
  }

  function renderFolderControls() {
    var chips = $('homeFolderChips');
    var sel = $('homeFolderFilter');
    if (sel) {
      var cur = filterFolder;
      sel.innerHTML = '<option value="all">সব ফোল্ডার</option>'
        + '<option value="none">ফোল্ডার ছাড়া</option>'
        + folderState.folders.map(function (f) {
            return '<option value="' + esc(f.id) + '">📁 ' + esc(f.name) + '</option>';
          }).join('');
      sel.value = cur;
      if (sel.value !== cur) { filterFolder = 'all'; sel.value = 'all'; }
    }
    if (!chips) return;
    function chip(value, label) {
      return '<button type="button" class="home-folder-chip' + (filterFolder === value ? ' active' : '')
        + '" data-home-folder-filter="' + esc(value) + '">' + esc(label) + '</button>';
    }
    var html = chip('all', 'সব') + chip('none', 'ফোল্ডার ছাড়া');
    folderState.folders.forEach(function (f) {
      var count = allProjects.filter(function (p) {
        return folderState.assignments[p.key] === f.id;
      }).length;
      html += chip(f.id, '📁 ' + f.name + ' (' + bnNum(count) + ')')
        + '<button type="button" class="home-folder-del" data-home-folder-del="' + esc(f.id)
        + '" aria-label="' + esc(f.name) + ' ফোল্ডার মুছুন" title="ফোল্ডার মুছুন (প্রজেক্ট মুছবে না)">✕</button>';
    });
    chips.innerHTML = html;
  }

  function renderProjects() {
    var box = $('homeProjects');
    if (!box) return;
    allProjects = collectProjects();
    renderFolderControls();
    var countEl = $('homeProjectCount');
    if (countEl) countEl.textContent = 'মোট ' + bnNum(allProjects.length) + 'টি প্রজেক্ট';
    updateHeroMini();

    if (!allProjects.length) {
      box.innerHTML = '<div class="home-empty">এখনো কোনো প্রজেক্ট নেই।<br>'
        + 'উপরে “নতুন ভিডিও” বা “রেডি গল্প” দিয়ে প্রথম ভিডিওটা শুরু করুন — '
        + 'প্রজেক্ট এখানেই জমা হবে, এই ব্রাউজারেই থাকবে।</div>';
      return;
    }
    var q = searchText.trim().toLowerCase();
    var filtered = allProjects.filter(function (p) {
      var fid = folderState.assignments[p.key] || '';
      if (filterFolder === 'none' && fid) return false;
      if (filterFolder !== 'all' && filterFolder !== 'none' && fid !== filterFolder) return false;
      if (q) {
        var hay = (p.name + ' ' + p.appLabel + ' ' + folderName(fid)).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (!filtered.length) {
      box.innerHTML = '<div class="home-empty">খোঁজে কিছু মেলেনি।<br>'
        + 'অন্য নাম লিখে বা ফোল্ডার বদলে আবার দেখুন।</div>';
      return;
    }
    var shown = filtered.slice(0, DISPLAY_CAP);
    var folderOpts = function (current) {
      return '<option value="">ফোল্ডার ছাড়া</option>' + folderState.folders.map(function (f) {
        return '<option value="' + esc(f.id) + '"' + (f.id === current ? ' selected' : '')
          + '>📁 ' + esc(f.name) + '</option>';
      }).join('');
    };
    box.innerHTML = '<div class="home-projects-grid">' + shown.map(function (p) {
      var fid = folderState.assignments[p.key] || '';
      if (fid && !folderName(fid)) fid = '';
      return '<article class="home-project">'
        + '<div class="home-project-top"><span class="home-project-icon" aria-hidden="true">' + p.icon + '</span>'
        + '<div><h4>' + esc(p.name) + '</h4>'
        + '<div class="home-project-meta">' + esc(p.appLabel) + ' • ' + esc(p.meta)
        + (p.updated ? '<br>শেষ সম্পাদনা: ' + esc(fmtDate(p.updated)) : '')
        + (fid ? '<br>📁 ' + esc(folderName(fid)) : '')
        + '</div></div></div>'
        + '<div class="home-project-row">'
        + '<a class="home-btn home-btn-primary home-btn-sm" href="' + esc(p.url) + '">📂 খুলুন</a>'
        + '<select class="home-select" data-home-assign="' + esc(p.key) + '" aria-label="'
        + esc(p.name) + ' কোন ফোল্ডারে রাখবেন">' + folderOpts(fid) + '</select>'
        + '</div>'
        + '<div class="home-project-row">'
        + '<button type="button" class="home-btn home-btn-ghost home-btn-sm" data-home-rename="'
        + esc(p.key) + '">✏️ নাম বদলান</button>'
        + '<button type="button" class="home-btn home-btn-ghost home-btn-sm home-project-del" '
        + 'data-home-delete="' + esc(p.key) + '">🗑️ মুছুন</button>'
        + '</div>'
        + '<div class="home-project-rename" data-home-rename-box="' + esc(p.key) + '" hidden>'
        + '<input type="text" class="home-input" maxlength="80" value="' + esc(p.name)
        + '" data-home-rename-input="' + esc(p.key) + '" aria-label="নতুন নাম">'
        + '<button type="button" class="home-btn home-btn-primary home-btn-sm" data-home-rename-save="'
        + esc(p.key) + '">✅ সেভ</button>'
        + '<button type="button" class="home-btn home-btn-ghost home-btn-sm" data-home-rename-cancel="'
        + esc(p.key) + '">বাতিল</button></div>'
        + '</article>';
    }).join('') + '</div>'
      + (filtered.length > shown.length
        ? '<p class="home-more-note">আরও ' + bnNum(filtered.length - shown.length)
          + 'টি প্রজেক্ট আছে — উপরে খুঁজে বা ফোল্ডার বেছে বের করুন।</p>'
        : '');
  }

  function createFolder() {
    var input = $('homeNewFolderName');
    var name = (input.value || '').trim().slice(0, 40);
    if (!name) { projectStatus('ফোল্ডারের নাম লিখুন।', 'err'); input.focus(); return; }
    var exists = folderState.folders.some(function (f) {
      return f.name.toLowerCase() === name.toLowerCase();
    });
    if (exists) { projectStatus('এই নামে ফোল্ডার আগেই আছে।', 'err'); return; }
    var id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    folderState.folders.push({ id: id, name: name, created: Date.now() });
    if (!saveFolders()) {
      folderState.folders.pop();
      projectStatus('ফোল্ডার সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ ভরে গেছে।', 'err');
      return;
    }
    input.value = '';
    filterFolder = 'all'; /* keep project cards visible so user can assign */
    renderProjects();
    projectStatus('✅ ফোল্ডার তৈরি হয়েছে: ' + name + ' — প্রজেক্টের কার্ড থেকে ফোল্ডার বেছে দিন।', 'ok');
  }

  function wireProjects() {
    var search = $('homeProjectSearch');
    if (search) search.addEventListener('input', function () {
      searchText = search.value || '';
      renderProjects();
    });
    var sel = $('homeFolderFilter');
    if (sel) sel.addEventListener('change', function () {
      filterFolder = sel.value;
      renderProjects();
    });
    var btn = $('homeNewFolderBtn');
    if (btn) btn.addEventListener('click', createFolder);
    var input = $('homeNewFolderName');
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); createFolder(); }
    });
    var chips = $('homeFolderChips');
    if (chips) chips.addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('[data-home-folder-del]') : null;
      if (del) {
        var id = del.getAttribute('data-home-folder-del');
        if (!del.classList.contains('armed')) {
          del.classList.add('armed');
          del.textContent = 'মুছুন?';
          setTimeout(function () {
            if (del.isConnected) { del.classList.remove('armed'); del.textContent = '✕'; }
          }, 3000);
          return;
        }
        var name = folderName(id);
        folderState.folders = folderState.folders.filter(function (f) { return f.id !== id; });
        Object.keys(folderState.assignments).forEach(function (k) {
          if (folderState.assignments[k] === id) delete folderState.assignments[k];
        });
        if (filterFolder === id) filterFolder = 'all';
        saveFolders();
        renderProjects();
        projectStatus('ফোল্ডার মোছা হয়েছে: ' + name + ' (প্রজেক্টগুলো মুছেনি)।', 'ok');
        return;
      }
      var chipBtn = e.target.closest ? e.target.closest('[data-home-folder-filter]') : null;
      if (chipBtn) {
        filterFolder = chipBtn.getAttribute('data-home-folder-filter');
        renderProjects();
        var againChip = null;
        try { againChip = chips.querySelector('[data-home-folder-filter="' + (window.CSS && CSS.escape ? CSS.escape(filterFolder) : filterFolder) + '"]'); } catch (e2) {}
        if (againChip) againChip.focus();
      }
    });
    var box = $('homeProjects');
    if (box) box.addEventListener('change', function (e) {
      var s = e.target.closest ? e.target.closest('[data-home-assign]') : null;
      if (!s) return;
      var key = s.getAttribute('data-home-assign');
      if (s.value) folderState.assignments[key] = s.value;
      else delete folderState.assignments[key];
      if (!saveFolders()) {
        projectStatus('ফোল্ডার বাছাই সংরক্ষণ করা যায়নি — স্টোরেজ ভরে গেছে।', 'err');
        return;
      }
      renderProjects();
      /* Re-render replaced the <select>; restore focus for keyboard users. */
      var again = null;
      try { again = box.querySelector('[data-home-assign="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]'); } catch (e2) {}
      if (again) again.focus();
      projectStatus(s.value ? '✅ প্রজেক্টটি “' + folderName(s.value) + '” ফোল্ডারে রাখা হয়েছে।'
        : 'প্রজেক্টটি ফোল্ডার থেকে সরানো হয়েছে।', 'ok');
    });
    /* Phase 44: rename (inline) + delete (two-step confirm) */
    if (box) box.addEventListener('click', function (e) {
      function find(attr) {
        return e.target.closest ? e.target.closest('[' + attr + ']') : null;
      }
      var ren = find('data-home-rename');
      if (ren) {
        var rbox = box.querySelector('[data-home-rename-box="'
          + (window.CSS && CSS.escape ? CSS.escape(ren.getAttribute('data-home-rename'))
            : ren.getAttribute('data-home-rename')) + '"]');
        if (rbox) {
          rbox.hidden = false;
          var input = rbox.querySelector('input');
          if (input) { input.focus(); input.select(); }
        }
        return;
      }
      var cancel = find('data-home-rename-cancel');
      if (cancel) {
        var cbox = cancel.closest('[data-home-rename-box]');
        if (cbox) cbox.hidden = true;
        return;
      }
      var save = find('data-home-rename-save');
      if (save) {
        var key = save.getAttribute('data-home-rename-save');
        var parts = key.split(':');
        var app = parts[0], id = parts.slice(1).join(':');
        var inp = box.querySelector('[data-home-rename-input="'
          + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
        var name = inp ? inp.value.trim() : '';
        if (!name) { projectStatus('নাম খালি রাখা যাবে না।', 'err'); return; }
        if (renameProject(app, id, name)) {
          renderProjects(); renderStorage();
          projectStatus('✅ নাম বদলানো হয়েছে: ' + name, 'ok');
        } else {
          projectStatus('নাম বদলানো যায়নি — স্টোরেজ যাচাই করুন।', 'err');
        }
        return;
      }
      var del = find('data-home-delete');
      if (del) {
        if (!del.classList.contains('armed')) {
          del.classList.add('armed');
          del.textContent = 'সত্যিই মুছবেন? আবার চাপুন';
          setTimeout(function () {
            if (del.isConnected) {
              del.classList.remove('armed');
              del.textContent = '🗑️ মুছুন';
            }
          }, 3500);
          return;
        }
        var dkey = del.getAttribute('data-home-delete');
        var dparts = dkey.split(':');
        var proj = allProjects.filter(function (p) { return p.key === dkey; })[0];
        if (deleteProjectEverywhere(dparts[0], dparts.slice(1).join(':'), dkey)) {
          renderProjects(); renderStorage();
          projectStatus('🗑️ প্রজেক্ট মোছা হয়েছে: ' + (proj ? proj.name : dkey), 'ok');
        } else {
          projectStatus('প্রজেক্ট মোছা যায়নি।', 'err');
        }
      }
    });
    if (box) box.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var inp = e.target.closest ? e.target.closest('[data-home-rename-input]') : null;
      if (!inp) return;
      e.preventDefault();
      var saveBtn = box.querySelector('[data-home-rename-save="'
        + (window.CSS && CSS.escape ? CSS.escape(inp.getAttribute('data-home-rename-input'))
          : inp.getAttribute('data-home-rename-input')) + '"]');
      if (saveBtn) saveBtn.click();
    });
  }

  /* ── storage ── */
  var heroStorageText = '';
  function updateHeroMini() {
    var el = $('homeStorageMini');
    if (!el) return;
    var parts = [];
    if (allProjects.length) parts.push('প্রজেক্ট ' + bnNum(allProjects.length) + 'টি');
    if (heroStorageText) parts.push(heroStorageText);
    el.textContent = parts.join(' • ');
  }
  function localStorageBuckets() {
    var buckets = [
      { name: 'কার্টুন স্টুডিও ২', bytes: 0, test: function (k) { return k.indexOf('munajat-cs2') === 0; } },
      { name: 'ম্যাজিক স্টুডিও', bytes: 0, test: function (k) { return k.indexOf('munajat-magic') === 0; } },
      { name: 'AI Video Maker', bytes: 0, test: function (k) { return k.indexOf('mmvs-aivm') === 0; } },
      { name: 'MotionZ / Easy Motion', bytes: 0, test: function (k) {
          return k.indexOf('munajat-motionz') === 0 || k.indexOf('munajat-easy-motion') === 0;
        } },
      { name: 'হোম ফোল্ডার', bytes: 0, test: function (k) { return k.indexOf('munajat-home') === 0; } },
      { name: 'অন্যান্য সেটিংস', bytes: 0, test: function (k) {
          return k.indexOf('munajat') === 0 || k.indexOf('mmvs') === 0 || k.indexOf('mm_') === 0;
        } }
    ];
    var total = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        var len = 0;
        try { len = (localStorage.getItem(k) || '').length; } catch (e) {}
        var bytes = (k.length + len) * 2; /* UTF-16 approximation */
        for (var b = 0; b < buckets.length; b++) {
          if (buckets[b].test(k)) { buckets[b].bytes += bytes; total += bytes; break; }
        }
      }
    } catch (e) {}
    return { buckets: buckets, total: total };
  }
  function renderStorage() {
    var box = $('homeStorage');
    if (!box) return;
    var ls = localStorageBuckets();
    var maxBucket = Math.max(1, Math.max.apply(null, ls.buckets.map(function (b) { return b.bytes; })));
    var rows = ls.buckets.map(function (b) {
      return '<div class="home-storage-row"><span class="hs-name">' + esc(b.name) + '</span>'
        + '<span class="home-bar"><i style="width:' + Math.round(b.bytes / maxBucket * 100) + '%"></i></span>'
        + '<span class="hs-size">~' + fmtBytes(b.bytes) + '</span></div>';
    }).join('');
    function paint(estimateHtml) {
      box.innerHTML = estimateHtml
        + '<div class="home-storage-rows">' + rows + '</div>'
        + '<p>উপরের হিসাব localStorage-এর আনুমানিক আকার (UTF-16)। ভয়েস অডিও ও স্কিল '
        + 'IndexedDB-তে থাকে, অফলাইন ক্যাশও জায়গা নেয় — সবই এই ডিভাইসের এই ব্রাউজারেই '
        + 'থাকে, কোথাও আপলোড হয় না।</p>';
    }
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (est) {
        var usage = est.usage || 0, quota = est.quota || 0;
        var pct = quota ? Math.min(100, usage / quota * 100) : 0;
        heroStorageText = 'স্টোরেজ ~' + fmtBytes(usage);
        updateHeroMini();
        paint('<p><b>মোট ব্যবহৃত: ~' + fmtBytes(usage) + '</b>'
          + (quota ? ' / ~' + fmtBytes(quota) + ' (' + bnNum(pct.toFixed(1)) + '%)' : '')
          + ' — ব্রাউজারের হিসাব, IndexedDB ও অফলাইন ক্যাশসহ।</p>'
          + '<div class="home-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div>');
      }).catch(function () {
        heroStorageText = 'স্টোরেজ ~' + fmtBytes(ls.total);
        updateHeroMini();
        paint('<p><b>প্রজেক্ট ও সেটিংস: ~' + fmtBytes(ls.total) + '</b> (localStorage হিসাব)।</p>');
      });
    } else {
      heroStorageText = 'স্টোরেজ ~' + fmtBytes(ls.total);
      updateHeroMini();
      paint('<p><b>প্রজেক্ট ও সেটিংস: ~' + fmtBytes(ls.total) + '</b> (localStorage হিসাব)। '
        + 'এই ব্রাউজার মোট স্টোরেজের হিসাব দেয় না।</p>');
    }
  }

  /* ── Cartoon Studio skills count (read-only) ── */
  function renderSkills() {
    var box = $('homeSkills');
    if (!box) return;
    function paint(html) { box.innerHTML = html; }
    var link = '<p><a class="home-btn home-btn-ghost home-btn-sm" '
      + 'href="cartoon-studio/cartoon-studio.html?action=use">🧩 স্কিল দিয়ে ভিডিও বানান</a></p>';
    if (!window.indexedDB || typeof indexedDB.databases !== 'function') {
      paint('<p>এই ব্রাউজারে স্কিলের সংখ্যা হোম থেকে দেখা যাচ্ছে না — '
        + 'কার্টুন স্টুডিও খুললেই তালিকা দেখবেন।</p>' + link);
      return;
    }
    indexedDB.databases().then(function (dbs) {
      var exists = (dbs || []).some(function (d) { return d.name === 'munajat-cartoon-studio'; });
      if (!exists) {
        paint('<p>এখনো কোনো স্কিল সংরক্ষিত নেই। কার্টুন স্টুডিও প্রথমবার খুললে '
          + 'বিল্ট-ইন “বাংলা কার্টুন গল্প” স্কিলটি তৈরি হয়ে যাবে।</p>' + link);
        return;
      }
      var req = indexedDB.open('munajat-cartoon-studio');
      req.onerror = function () {
        paint('<p>স্কিলের সংখ্যা পড়া যায়নি — কার্টুন স্টুডিওতে তালিকা দেখুন।</p>' + link);
      };
      req.onsuccess = function () {
        var db = req.result;
        try {
          if (!db.objectStoreNames.contains('skills')) {
            db.close();
            paint('<p>এখনো কোনো স্কিল সংরক্ষিত নেই।</p>' + link);
            return;
          }
          var countReq = db.transaction('skills', 'readonly').objectStore('skills').count();
          countReq.onsuccess = function () {
            var n = countReq.result || 0;
            db.close();
            paint('<p><b>' + bnNum(n) + 'টি স্কিল</b> সংরক্ষিত আছে (বিল্ট-ইনসহ)। '
              + 'স্কিল বাছলেই ফর্ম আসবে — স্ক্রিপ্ট দিন, শট লিস্ট বানান, ভিডিও তৈরি।</p>' + link);
          };
          countReq.onerror = function () {
            db.close();
            paint('<p>স্কিলের সংখ্যা পড়া যায়নি — কার্টুন স্টুডিওতে তালিকা দেখুন।</p>' + link);
          };
        } catch (e) {
          try { db.close(); } catch (e2) {}
          paint('<p>স্কিলের সংখ্যা পড়া যায়নি — কার্টুন স্টুডিওতে তালিকা দেখুন।</p>' + link);
        }
      };
    }).catch(function () {
      paint('<p>স্কিলের সংখ্যা এই ব্রাউজারে দেখা যাচ্ছে না — কার্টুন স্টুডিওতে তালিকা দেখুন।</p>' + link);
    });
  }

  /* ── quick-start Motion Creator 2 (same page tab) ── */
  function wireQuick() {
    document.querySelectorAll('[data-home-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (typeof window.showTab === 'function') window.showTab(btn.getAttribute('data-home-tab'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  /* Phase 42: app-bar scroll-reveal. Bars animate in (staggered) as
     they enter the viewport; the class is added by JS only, so with
     JS/IO unavailable or reduced motion every bar is simply visible.
     Re-filtering (group click) replays the reveal for shown bars. */
  function wireAppBarReveal() {
    var bars = document.querySelectorAll('.home-apps-grid .app-card');
    if (!bars.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.dataset.barRevealed = '1';
          en.target.classList.add('bar-in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -4% 0px' });
    bars.forEach(function (bar, i) {
      bar.style.setProperty('--bar-delay', ((i % 6) * 45) + 'ms');
      /* drop the class when done so the animation's final keyframe
         can never override the 3D hover transform */
      bar.addEventListener('animationend', function (ev) {
        if (ev.animationName === 'appBarIn') bar.classList.remove('bar-in');
      });
      io.observe(bar);
    });
    /* group filter toggles display — replay reveal for the new set
       (only bars already revealed once; unseen bars keep their
       scroll-reveal for when they first enter the viewport) */
    var grid = document.querySelector('.home-apps-grid');
    if (grid && 'MutationObserver' in window) {
      var mo = new MutationObserver(function () {
        bars.forEach(function (bar) {
          if (bar.style.display !== 'none' && bar.dataset.barRevealed) {
            bar.classList.remove('bar-in');
            void bar.offsetWidth; /* restart the CSS animation */
            bar.classList.add('bar-in');
          }
        });
      });
      bars.forEach(function (bar) {
        mo.observe(bar, { attributes: true, attributeFilter: ['style'] });
      });
    }
  }

  function refresh() {
    if (brandKitUI) brandKitUI.refresh();
    loadFolders();
    renderProjects();
    renderStorage();
    renderSkills();
  }

  /* Phase 34 Part 2: Brand Kit manage UI on Home (apply happens inside
     each studio's project; here kits are created/edited/deleted). */
  var brandKitUI = null;
  function mountBrandKit() {
    if (brandKitUI || !window.MunajatP34 || !$('homeBrandKit')) return;
    brandKitUI = window.MunajatP34.mountBrandKit($('homeBrandKit'), {
      showApply: false,
      getAppliedId: function () { return ''; },
      setAppliedId: function () {},
      onChange: function () {}
    });
  }
  /* Phase 36: home guide cards + tutorial + changelog (show once) */
  var homeGuideUI = null;
  function mountHomeGuide() {
    if (homeGuideUI || !window.MunajatP36 || !$('p36HomeGuide')) return;
    homeGuideUI = window.MunajatP36.mountHomeGuide($('p36HomeGuide'));
  }
  function init() {
    if (!$('homeCard')) return;
    mountBrandKit();
    mountHomeGuide();
    loadFolders();
    wireInstall();
    wireQuick();
    wireAppBarReveal();
    renderExamples();
    wireScriptModal();
    wireProjects();
    renderProjects();
    renderStorage();
    renderSkills();
    applyTabFromUrl();
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key.indexOf('munajat-cs2') === 0 || e.key.indexOf('munajat-magic') === 0
        || e.key.indexOf('mmvs-aivm') === 0 || e.key === FOLDERS_KEY) refresh();
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && $('homeCard').style.display !== 'none') refresh();
    });
  }
  window.MunajatHome = { refresh: refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
