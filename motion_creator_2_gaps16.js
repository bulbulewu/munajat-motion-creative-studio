/**
 * Motion Creator 2 — Phase 37B gaps16: stickers + my templates.
 * Wraps renderCanvas (calls original first) to draw the active scene's
 * Phase 37B stickers (32 original vector shapes, colour/size/animation)
 * over the frame — preview and export share renderCanvas. Templates save
 * the project look (look/ratio/font/colours/BGM) into the shared
 * munajat-my-templates-v1 store with JSON export/import round-trip.
 */
(function () {
  'use strict';
  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  var P37B = window.MunajatP37B;
  if (!MC2 || !P37B) return;
  var LS = 'munajat-my-templates-v1';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function scene() {
    return MC2.project.scenes[MC2.activeSceneIndex] || MC2.project.scenes[0];
  }
  function stickers() {
    var sc = scene();
    if (!sc) return [];
    if (!Array.isArray(sc.p37bStickers)) sc.p37bStickers = [];
    return sc.p37bStickers;
  }
  var origRender = MC2.renderCanvas;
  MC2.renderCanvas = function () {
    var out = origRender.apply(this, arguments);
    try {
      var canvas = document.getElementById('mmLiveCanvas');
      var list = stickers();
      if (canvas && list.length) {
        var ctx = canvas.getContext('2d');
        var fakeScene = { p37b: { thought: '', thinking: false, tone: 'normal',
          stickers: list, layers: [] } };
        P37B.drawSceneExtras(ctx, canvas.width, canvas.height,
          performance.now() / 1000, fakeScene, { p37b: P37B.defaults() }, {});
      }
    } catch (e) { /* stickers never break the render */ }
    return out;
  };
  function listTemplates() {
    try {
      var v = JSON.parse(localStorage.getItem(LS) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function snapshotMc2(name) {
    var p = MC2.project;
    return {
      id: 'tpl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      kind: 'munajat-template', version: 1, app: 'mc2', name: name,
      created: Date.now(),
      settings: {
        format: p.aspectRatio || '16:9',
        p37b: P37B.defaults(),
        mc2: { look: p.look, aspectRatio: p.aspectRatio,
          fontFamily: p.fontFamily, primaryColor: p.primaryColor,
          accentColor: p.accentColor, bgmTrack: p.bgmTrack,
          bgmBpm: p.bgmBpm, bgmVolume: p.bgmVolume, sfxVolume: p.sfxVolume }
      }
    };
  }
  function applyMc2(tpl) {
    var m = tpl && tpl.settings && tpl.settings.mc2;
    if (!m) throw new Error('এই টেমপ্লেটে Motion Creator 2-এর সাজ নেই।');
    Object.keys(m).forEach(function (k) { if (m[k] !== undefined) MC2.project[k] = m[k]; });
    if (MC2.setupCanvas) MC2.setupCanvas();
    if (MC2.renderCanvas) MC2.renderCanvas();
    if (MC2.updateInspector) MC2.updateInspector();
  }
  function mount() {
    var holder = document.getElementById('mmCanvasContainer');
    if (!holder || document.getElementById('p37bMc2Panel')) return;
    var panel = document.createElement('div');
    panel.id = 'p37bMc2Panel';
    panel.style.cssText = 'margin:12px auto;max-width:720px;padding:12px;border:1px solid var(--border,#cbd5e1);border-radius:12px;font-size:14px';
    panel.innerHTML =
      '<b>✨ Phase 37 — স্টিকার ও আমার টেমপ্লেট</b>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center">'
      + '<label>রঙ <input type="color" id="p37bMc2Color" value="#f59e0b"></label>'
      + '<label>আকার <input type="range" id="p37bMc2Size" min="40" max="260" value="100" style="width:90px"></label>'
      + '<label>অ্যানিমেশন <select id="p37bMc2Anim"><option value="pop">পপ</option>'
      + '<option value="float">ভাসা</option><option value="spin">ঘূর্ণন</option>'
      + '<option value="none">নেই</option></select></label></div>'
      + '<div id="p37bMc2Grid" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'
      + P37B.STICKERS.map(function (s) {
          return '<button type="button" data-mc2-sticker="' + s.id
            + '" style="padding:5px 9px;border-radius:999px;cursor:pointer">' + esc(s.label) + '</button>';
        }).join('')
      + '</div><div id="p37bMc2List" style="margin-top:8px"></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center">'
      + '<input type="text" id="p37bMc2TplName" placeholder="টেমপ্লেটের নাম" style="padding:7px;border-radius:8px">'
      + '<button type="button" id="p37bMc2TplSave">বর্তমান সাজ সংরক্ষণ</button>'
      + '<label style="cursor:pointer">📂 টেমপ্লেট ফাইল খুলুন'
      + '<input type="file" id="p37bMc2TplFile" accept=".json,application/json" hidden></label></div>'
      + '<div id="p37bMc2TplList" style="margin-top:8px"></div>'
      + '<div id="p37bMc2Status" style="margin-top:8px;opacity:.85"></div>';
    holder.parentNode.insertBefore(panel, holder.nextSibling);
    function status(msg) { document.getElementById('p37bMc2Status').textContent = msg; }
    function refreshList() {
      var list = stickers();
      document.getElementById('p37bMc2List').innerHTML = list.length
        ? list.map(function (st, i) {
            var label = (P37B.STICKERS.filter(function (s) { return s.id === st.id; })[0] || {}).label || st.id;
            return '<span style="margin-right:8px">' + esc(label)
              + ' <button type="button" data-mc2-del="' + i + '">মুছুন</button></span>';
          }).join('')
        : '<span style="opacity:.7">এই দৃশ্যে স্টিকার নেই — উপরে নামে চাপ দিয়ে বসান।</span>';
      var tpls = listTemplates();
      document.getElementById('p37bMc2TplList').innerHTML = tpls.length
        ? tpls.map(function (t) {
            return '<div style="margin-top:4px"><b>' + esc(t.name) + '</b> '
              + '<span style="opacity:.7">' + esc(t.app || '') + '</span> '
              + '<button type="button" data-mc2-tpl-apply="' + t.id + '">বসান</button> '
              + '<button type="button" data-mc2-tpl-export="' + t.id + '">⬇ JSON</button> '
              + '<button type="button" data-mc2-tpl-del="' + t.id + '">মুছুন</button></div>';
          }).join('')
        : '<span style="opacity:.7">সংরক্ষিত টেমপ্লেট নেই।</span>';
    }
    panel.addEventListener('click', function (ev) {
      var t = ev.target;
      var sid = t.getAttribute && t.getAttribute('data-mc2-sticker');
      if (sid) {
        var list = stickers();
        list.push({ id: sid,
          color: document.getElementById('p37bMc2Color').value,
          scale: (parseInt(document.getElementById('p37bMc2Size').value, 10) || 100) / 100,
          anim: document.getElementById('p37bMc2Anim').value, motion: 'none',
          x: 0.18 + (list.length % 4) * 0.2, y: 0.18 + (list.length % 3) * 0.12 });
        refreshList();
        if (MC2.renderCanvas) MC2.renderCanvas();
        status('✅ স্টিকার বসেছে চলতি দৃশ্যে।');
        return;
      }
      if (t.getAttribute && t.getAttribute('data-mc2-del') != null) {
        stickers().splice(parseInt(t.getAttribute('data-mc2-del'), 10), 1);
        refreshList();
        if (MC2.renderCanvas) MC2.renderCanvas();
        return;
      }
      var applyId = t.getAttribute && t.getAttribute('data-mc2-tpl-apply');
      var exportId = t.getAttribute && t.getAttribute('data-mc2-tpl-export');
      var delId = t.getAttribute && t.getAttribute('data-mc2-tpl-del');
      if (applyId) {
        var tpl = listTemplates().filter(function (x) { return x.id === applyId; })[0];
        try { applyMc2(tpl); status('✅ টেমপ্লেট বসেছে: ' + tpl.name); }
        catch (e) { status('❌ ' + e.message); }
      } else if (exportId) {
        var tpl2 = listTemplates().filter(function (x) { return x.id === exportId; })[0];
        if (tpl2) {
          P37B.downloadBlob(new Blob([JSON.stringify(tpl2, null, 2)],
            { type: 'application/json' }),
            tpl2.name.replace(/[^\w\u0980-\u09FF -]/g, '') + '.munajat-template.json');
          status('⬇ টেমপ্লেট JSON ডাউনলোড হয়েছে।');
        }
      } else if (delId) {
        localStorage.setItem(LS, JSON.stringify(
          listTemplates().filter(function (x) { return x.id !== delId; })));
        refreshList(); status('টেমপ্লেট মুছে ফেলা হয়েছে।');
      } else if (t.id === 'p37bMc2TplSave') {
        var name = document.getElementById('p37bMc2TplName').value.trim();
        if (!name) { status('আগে টেমপ্লেটের নাম লিখুন।'); return; }
        var list2 = listTemplates();
        list2.unshift(snapshotMc2(name));
        localStorage.setItem(LS, JSON.stringify(list2));
        document.getElementById('p37bMc2TplName').value = '';
        refreshList(); status('✅ টেমপ্লেট সংরক্ষিত: ' + name);
      }
    });
    panel.addEventListener('change', function (ev) {
      if (ev.target.id !== 'p37bMc2TplFile') return;
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      f.text().then(function (text) {
        var tpl = P37B.importTemplateText(text);
        refreshList();
        status('✅ টেমপ্লেট আমদানি হয়েছে: ' + tpl.name);
      }).catch(function (e) { status('❌ ' + e.message); });
      ev.target.value = '';
    });
    refreshList();
  }
  var tries = 0;
  var timer = setInterval(function () {
    mount();
    if (document.getElementById('p37bMc2Panel') || ++tries > 120) clearInterval(timer);
  }, 500);
  window.MunajatP37BMc2 = { mount: mount, snapshotMc2: snapshotMc2, applyMc2: applyMc2 };
})();
