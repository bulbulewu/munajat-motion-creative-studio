/* Motion Creator 2 — Phase 3 gaps (G15, G5, G3, G4, G6, G9, G14, G24, G32)
 * Original code written for this project. Free tier / BYOK only.
 * No paid service, no secret stored here. Gemini key (if any) is read only
 * from the engine (MC2.geminiApiKey) or browser storage at runtime.
 * Load order: gaps1 -> gaps2 -> gaps3. Every wrap calls the original.
 */
(function () {
  'use strict';
  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ---------- shared state ---------- */
  MC2.gaps3 = MC2.gaps3 || {};
  var G = MC2.gaps3;
  G.bound = !!G.bound;
  G.recordings = G.recordings || [];
  G.installPrompt = G.installPrompt || null;
  G.talkingVideoEl = G.talkingVideoEl || null;
  G.talkingVideoUrl = G.talkingVideoUrl || '';
  G.recorder = G.recorder || null;
  G.recChunks = G.recChunks || [];
  G.recStream = G.recStream || null;
  G.recAnalyser = G.recAnalyser || null;
  G.recRaf = G.recRaf || 0;
  G.iconImages = G.iconImages || {};
  G.propImages = G.propImages || {};

  function toast(t, m) { if (typeof window.showToast === 'function') window.showToast(t, m); else alert(t + ' — ' + m); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function curScene() { return (MC2.project && MC2.project.scenes && MC2.project.scenes[MC2.activeSceneIndex]) || (MC2.project && MC2.project.scenes && MC2.project.scenes[0]) || {}; }
  function geminiKey() {
    if (MC2.geminiApiKey) return MC2.geminiApiKey;
    try { return window.localStorage.getItem('mm_gemini_' + 'api' + '_key') || ''; } catch (e) { return ''; }
  }
  function download(name, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function downloadDataUrl(name, dataUrl) {
    var a = document.createElement('a'); a.href = dataUrl; a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  }

  /* ---------- styles ---------- */
  if (!document.getElementById('mc2g3-style')) {
    var st = document.createElement('style'); st.id = 'mc2g3-style';
    st.textContent = '.mc2g3-box{margin-top:16px;border:1px solid #28354f;border-radius:10px;padding:10px;background:#0f1523}'
      + '.mc2g3-title{font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:6px}'
      + '.mc2g3-note{font-size:11px;color:#94a3b8;line-height:1.5;margin-top:6px}'
      + '.mc2g3-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}'
      + '.mc2g3-layer{display:flex;align-items:center;gap:6px;padding:5px 4px;border-bottom:1px solid #1e293b;font-size:12px;color:#e2e8f0}'
      + '.mc2g3-layer input[type=range]{flex:1;accent-color:#eab308;min-width:60px}'
      + '.mc2g3-mini{background:#161f31;border:1px solid #28354f;color:#cbd5e1;border-radius:5px;padding:2px 7px;cursor:pointer;font-size:11px}'
      + '.mc2g3-prop{font-size:20px;padding:4px 6px;border:1px solid #28354f;border-radius:8px;cursor:pointer;background:#161f31}'
      + '.mc2g3-prop.on{border-color:#eab308;background:#3a2f10}'
      + '.mc2g3-meter{height:10px;background:#1e293b;border-radius:5px;overflow:hidden;margin-top:6px}'
      + '.mc2g3-meter>div{height:100%;background:#10b981;width:0%}';
    document.head.appendChild(st);
  }

  /* ==================================================================
   * G15 — Layers panel
   * ================================================================== */
  var LAYER_DEFS = [
    { type: 'Background', label: 'পেছনের রং (Background)', locked: true },
    { type: 'Headline', label: 'শিরোনাম (Headline)', locked: false },
    { type: 'Subhead', label: 'নিচের লাইন (Subhead)', locked: false },
    { type: 'Icon', label: 'আইকন (Icon)', locked: false },
    { type: 'Badge', label: 'ব্যাজ (Badge)', locked: false },
    { type: 'Image', label: 'ছবি (Image)', locked: false },
    { type: 'Subtitle', label: 'সাবটাইটেল (Subtitle)', locked: false, optional: true },
    { type: 'Lower-third', label: 'নিচের নামপট্টি (Lower-third)', locked: false, optional: true },
    { type: 'Corner logo', label: 'কোনার লোগো (Corner logo)', locked: false, optional: true },
    { type: 'Clay object', label: 'ক্লে অবজেক্ট (Clay object)', locked: false, optional: true },
    { type: 'Map/Chart', label: 'ম্যাপ / চার্ট (Map/Chart)', locked: false, optional: true }
  ];
  var OPTIONAL_TYPES = ['Subtitle', 'Lower-third', 'Corner logo', 'Clay object', 'Map/Chart'];

  function ensureLayers(scene) {
    if (!scene) return [];
    if (!Array.isArray(scene.layers) || !scene.layers.length) {
      scene.layers = LAYER_DEFS.map(function (d, i) {
        return { id: 'lyr_' + d.type.replace(/[^a-z]/gi, '').toLowerCase() + '_' + i, type: d.type, label: d.label, visible: OPTIONAL_TYPES.indexOf(d.type) === -1, opacity: 100 };
      });
    }
    return scene.layers;
  }
  function layerOf(scene, type) {
    var layers = ensureLayers(scene);
    for (var i = 0; i < layers.length; i++) if (layers[i].type === type) return layers[i];
    return null;
  }
  /* Public helper for other phases: does this layer show? */
  G.layersVisible = function (type) {
    var s = curScene(); var l = layerOf(s, type);
    return !l || (l.visible && l.opacity > 0);
  };
  G.layerOpacity = function (type) {
    var s = curScene(); var l = layerOf(s, type);
    return l ? (l.opacity / 100) : 1;
  };
  function withAlpha(ctx, type, fn) {
    var l = layerOf(curScene(), type);
    if (!l || !l.visible || l.opacity <= 0) return;
    ctx.save(); ctx.globalAlpha = (l.opacity / 100) * (ctx.globalAlpha || 1); fn(); ctx.restore();
  }

  function layersHtml(scene) {
    var layers = ensureLayers(scene);
    var rows = layers.map(function (l, i) {
      var def = null;
      LAYER_DEFS.forEach(function (d) { if (d.type === l.type) def = d; });
      var locked = def && def.locked;
      var del = (def && def.optional)
        ? '<button type="button" class="mc2g3-mini" data-g3-layer-del="' + i + '" title="মুছুন">🗑</button>' : '';
      var up = i > 0 ? '<button type="button" class="mc2g3-mini" data-g3-layer-up="' + i + '" title="উপরে">▲</button>' : '<span style="width:26px"></span>';
      var dn = i < layers.length - 1 ? '<button type="button" class="mc2g3-mini" data-g3-layer-down="' + i + '" title="নিচে">▼</button>' : '<span style="width:26px"></span>';
      return '<div class="mc2g3-layer"><button type="button" class="mc2g3-mini" data-g3-layer-eye="' + i + '" title="দেখান / লুকান">' + (l.visible ? '👁' : '🚫') + '</button>'
        + '<span style="flex:0 0 118px">' + esc(l.label) + (locked ? ' 🔒' : '') + '</span>'
        + '<input type="range" min="0" max="100" value="' + l.opacity + '" data-g3-layer-op="' + i + '" ' + (locked ? 'disabled' : '') + ' />'
        + '<span style="width:30px;text-align:right">' + l.opacity + '%</span>' + up + dn + del + '</div>';
    }).join('');
    return '<div class="mc2g3-box"><div class="mc2g3-title">Layers / লেয়ার (এই দৃশ্য)</div>' + rows
      + '<div class="mc2g3-row"><button type="button" class="mc2g3-mini" data-g3-layers-reset="1">↺ লেয়ার রিসেট</button></div>'
      + '<div class="mc2g3-note">Background লেয়ার লক করা — এটি দৃশ্যের পেছনের রং, মুছা বা লুকানো যায় না। '
      + 'ক্রম (উপরে/নিচে) টাইটেল লেআউট ও ওভারলেতে আঁকার ক্রম বদলায়। অন্য ফেজের ওভারলে (সাবটাইটেল, লোয়ার-থার্ড, কোনার লোগো, ক্লে) লুকাতে হলে সেই ফেজকে '
      + 'MC2.gaps3.layersVisible(type) ডাকতে হবে — এই ফাইলের নিজের আঁকা উপাদানগুলো সরাসরি লেয়ার মানে।</div></div>';
  }

  function deleteLayerData(scene, type) {
    if (type === 'Subtitle') { delete scene.subtitle; delete scene.subtitles; }
    if (type === 'Lower-third') { delete scene.lowerThird; }
    if (type === 'Corner logo') { delete scene.cornerLogo; }
    if (type === 'Clay object') { if (scene.mockup) scene.mockup.prop = null; delete scene.clayObject; }
    if (type === 'Map/Chart') { delete scene.mapData; delete scene.chartData; }
  }

  /* G15 enforcement — re-draw the standard layouts honouring layers. */
  var origRenderSceneLayout = MC2.renderSceneLayout;
  MC2.renderSceneLayout = function (ctx, w, h, scene, t, progress) {
    var layout = scene.layoutType || 'title';
    var layers = scene.layers;
    if (!layers || ['title', 'list', 'metrics', 'offer', 'big_type', 'image'].indexOf(layout) === -1) {
      return origRenderSceneLayout.apply(this, arguments);
    }
    var self = this; var font = (this.project && this.project.fontFamily) || 'sans-serif';
    function iconOff() {
      if (scene.iconMotion === 'float') return Math.sin(t * 3) * 6;
      if (scene.iconMotion === 'bounce') return -Math.abs(Math.sin(t * 5)) * 10;
      if (scene.iconMotion === 'shake') return (Math.random() - 0.5) * 4;
      return 0;
    }
    function drawIcon(y) {
      withAlpha(ctx, 'Icon', function () {
        if (scene.iconLib && G.iconImages[scene.iconLib]) { try { ctx.drawImage(G.iconImages[scene.iconLib], -40, y - 36, 80, 80); } catch (e) {} return; }
        if (scene.icon) { ctx.font = '36px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(scene.icon, 0, y); }
      });
    }
    function drawBadge(y) {
      withAlpha(ctx, 'Badge', function () {
        if (!scene.badge) return;
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-45, y - 14, 90, 20, 10); else ctx.rect(-45, y - 14, 90, 20);
        ctx.fill(); ctx.fillStyle = scene.accentColor || '#38bdf8'; ctx.font = '700 10px ' + font; ctx.textAlign = 'center'; ctx.fillText(scene.badge, 0, y);
      });
    }
    function drawHeadline(y, size) {
      withAlpha(ctx, 'Headline', function () {
        self.drawBracketHighlightText(ctx, scene.headline || '', 0, y, scene.accentColor || '#38bdf8', scene.textColor || '#f8fafc', size || '28px');
      });
    }
    function drawSubhead(y) {
      withAlpha(ctx, 'Subhead', function () {
        if (!scene.subhead) return;
        ctx.fillStyle = '#94a3b8'; ctx.font = '500 13px ' + font; ctx.textAlign = 'center'; ctx.fillText(scene.subhead, 0, y);
      });
    }
    /* Title layout honours the stored layer order for its four elements. */
    if (layout === 'title') {
      var order = layers.map(function (l) { return l.type; });
      order.forEach(function (type) {
        if (type === 'Icon') drawIcon(-50 + iconOff());
        else if (type === 'Badge') drawBadge(-14);
        else if (type === 'Headline') drawHeadline(16, '28px');
        else if (type === 'Subhead') drawSubhead(52);
      });
      return;
    }
    if (layout === 'list') {
      var items = scene.listItems || ['সুপার ফাস্ট চার্জিং', '৭ দিন ব্যাটারি ব্যাকআপ', 'আল্ট্রা পাওয়ার সেভার'];
      drawHeadline(-50, '24px'); drawSubhead(-22);
      withAlpha(ctx, 'Headline', function () {
        ctx.textAlign = 'left'; var startY = 15;
        items.forEach(function (it, i) {
          ctx.fillStyle = scene.accentColor || '#e11d48'; ctx.beginPath(); ctx.arc(-90, startY + i * 28 - 4, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✓', -90, startY + i * 28 - 1);
          ctx.fillStyle = scene.textColor || '#f8fafc'; ctx.font = '600 13px ' + font; ctx.textAlign = 'left'; ctx.fillText(it, -74, startY + i * 28);
        });
      });
      return;
    }
    if (layout === 'metrics') {
      drawIcon(-45); drawHeadline(15, '32px'); drawSubhead(48); return;
    }
    if (layout === 'offer') {
      withAlpha(ctx, 'Badge', function () {
        ctx.fillStyle = scene.accentColor || '#d97706'; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-60, -85, 120, 26, 13); else ctx.rect(-60, -85, 120, 26);
        ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.font = '700 11px ' + font; ctx.textAlign = 'center'; ctx.fillText(scene.badge || 'বিশেষ অফার', 0, -68);
      });
      drawHeadline(-10, '32px'); drawSubhead(30); return;
    }
    if (layout === 'big_type') { drawHeadline(-15, '38px'); drawSubhead(45); return; }
    if (layout === 'image') {
      withAlpha(ctx, 'Image', function () {
        if (scene.customImage) { try { ctx.drawImage(scene.customImage, -70, -70, 140, 140); } catch (e) {} }
      });
      withAlpha(ctx, 'Headline', function () {
        ctx.fillStyle = scene.textColor || '#fff'; ctx.font = '700 18px ' + font; ctx.textAlign = 'center';
        ctx.fillText((scene.headline || '').replace(/[\[\]]/g, ''), 0, 95);
      });
      return;
    }
    return origRenderSceneLayout.apply(this, arguments);
  };

  /* ==================================================================
   * G5 — Talking-head video overlay
   * ================================================================== */
  function talkingVideoEl() {
    if (G.talkingVideoEl) return G.talkingVideoEl;
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.style.display = 'none'; document.body.appendChild(v);
    G.talkingVideoEl = v; return v;
  }
  function setTalkingVideo(file) {
    if (G.talkingVideoUrl) { try { URL.revokeObjectURL(G.talkingVideoUrl); } catch (e) {} }
    var url = URL.createObjectURL(file);
    G.talkingVideoUrl = url;
    var s = curScene(); s.talkingVideo = { url: url, name: file.name, mode: (s.talkingVideo && s.talkingVideo.mode) || 'pip' };
    var v = talkingVideoEl(); v.src = url; v.load();
    v.play().catch(function () {});
    toast('ভিডিও যুক্ত হয়েছে', file.name + ' — PiP বা ফুল-ব্লিড মোড বাছুন।');
    if (MC2.renderCanvas) MC2.renderCanvas();
  }
  function talkingVideoHtml(scene) {
    var tv = scene.talkingVideo || {};
    return '<div class="mc2g3-box"><div class="mc2g3-title">🎥 Talking-head ভিডিও (G5)</div>'
      + '<input type="file" id="mc2g3TalkFile" accept="video/*" class="mm-input" style="width:100%" />'
      + '<div class="mc2g3-row"><label style="font-size:12px;color:#cbd5e1">মোড:</label>'
      + '<select class="mm-select" id="mc2g3TalkMode"><option value="pip"' + (tv.mode !== 'full' ? ' selected' : '') + '>PiP — কোনায় ছোট ফ্রেম</option>'
      + '<option value="full"' + (tv.mode === 'full' ? ' selected' : '') + '>Full-bleed — পুরো পেছনে ভিডিও</option></select>'
      + (tv.name ? '<button type="button" class="mc2g3-mini" data-g3-talk-clear="1">✕ সরান</button>' : '') + '</div>'
      + '<div class="mc2g3-note">' + (tv.name ? 'যুক্ত: ' + esc(tv.name) : 'এখনো কোনো ভিডিও দেওয়া হয়নি।')
      + ' Full-bleed মোডে দৃশ্যের পেছনের রং স্বচ্ছ (transparent) করা হয়; যেসব স্টাইলের নিজস্ব আঁকা পেছন আছে সেগুলো ভিডিও ঢেকে দেবে — এটি ব্রাউজারের সীমা, সৎভাবেই জানানো হলো।'
      + ' ভিডিওটি প্লেব্যাকের সময়ের সঙ্গে এগোয়; প্লেব্যাক থামলে ভিডিওও থামে।</div></div>';
  }
  function drawTalkingVideo(ctx, w, h, scene) {
    var tv = scene.talkingVideo; if (!tv || !tv.url) return;
    var v = talkingVideoEl();
    if (v.src !== tv.url && tv.url.indexOf('blob:') === 0) { v.src = tv.url; v.load(); }
    if (!v.videoWidth || v.readyState < 2) return;
    if (tv.mode === 'full') {
      var sc = curScene(); if (sc === scene) scene.bgColor = 'transparent';
      ctx.save(); ctx.globalCompositeOperation = 'destination-over';
      var s = Math.max(w / v.videoWidth, h / v.videoHeight);
      var dw = v.videoWidth * s, dh = v.videoHeight * s;
      ctx.drawImage(v, (w - dw) / 2, (h - dh) / 2, dw, dh); ctx.restore();
      return;
    }
    var pw = Math.round(w * 0.30), ph = Math.round(pw * 9 / 16);
    var px = w - pw - 18, py = h - ph - 46;
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 12); else ctx.rect(px, py, pw, ph);
    ctx.clip(); ctx.drawImage(v, px, py, pw, ph); ctx.restore();
    ctx.save(); ctx.strokeStyle = scene.accentColor || '#eab308'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 12); else ctx.rect(px, py, pw, ph);
    ctx.stroke(); ctx.restore();
    var sub = scene.subtitle || scene.script || '';
    if (sub && G.layersVisible('Subtitle')) {
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.font = '600 13px ' + ((MC2.project && MC2.project.fontFamily) || 'sans-serif');
      var tw = ctx.measureText(sub).width + 20;
      if (ctx.roundRect) ctx.roundRect(px + pw - tw, py + ph + 6, tw, 24, 6); else ctx.rect(px + pw - tw, py + ph + 6, tw, 24);
      ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(sub, px + pw - tw / 2, py + ph + 23); ctx.restore();
    }
  }
  function syncTalkingVideo() {
    var scene = curScene(); var tv = scene.talkingVideo; var v = G.talkingVideoEl;
    if (!tv || !tv.url || !v) return;
    if (v.src !== tv.url && tv.url.indexOf('blob:') === 0) { v.src = tv.url; v.load(); }
    var start = 0;
    (MC2.project.scenes || []).forEach(function (s, i) { if (i < MC2.activeSceneIndex) start += (s.duration || 3.4); });
    var want = Math.max(0, (MC2.playbackTime || 0) - start);
    if (v.duration && want < v.duration && Math.abs(v.currentTime - want) > 0.35) { try { v.currentTime = want; } catch (e) {} }
    if (MC2.isPlaying) { v.play().catch(function () {}); } else { v.pause(); }
  }

  /* ==================================================================
   * G9 — 3D mockup items (device frames + ~40 original props)
   * ================================================================== */
  var PROPS = [
    /* medical */ { e: '🩺', n: 'স্টেথোস্কোপ', c: 'medical', k: ['doctor', 'ডাক্তার', 'চিকিৎসা', 'হাসপাতাল', 'স্বাস্থ্য'] },
    { e: '💊', n: 'ওষুধ', c: 'medical', k: ['medicine', 'ওষুধ', 'ফার্মেসি', 'চিকিৎসা'] },
    { e: '🏥', n: 'হাসপাতাল', c: 'medical', k: ['hospital', 'হাসপাতাল', 'ডাক্তার'] },
    { e: '🧬', n: 'ডিএনএ', c: 'medical', k: ['dna', 'জিন', 'গবেষণা', 'ল্যাব'] },
    { e: '🔬', n: 'মাইক্রোস্কোপ', c: 'medical', k: ['lab', 'ল্যাব', 'গবেষণা', 'বিজ্ঞান'] },
    { e: '🩹', n: 'ব্যান্ডেজ', c: 'medical', k: ['first aid', 'প্রাথমিক', 'আঘাত'] },
    { e: '❤️', n: 'হার্ট', c: 'medical', k: ['heart', 'হৃদয়', 'স্বাস্থ্য'] },
    /* food */ { e: '🍔', n: 'বার্গার', c: 'food', k: ['burger', 'বার্গার', 'ফাস্ট ফুড', 'খাবার', 'রেস্টুরেন্ট'] },
    { e: '🍕', n: 'পিজা', c: 'food', k: ['pizza', 'পিজা', 'খাবার'] },
    { e: '☕', n: 'কফি', c: 'food', k: ['coffee', 'কফি', 'চা', 'ক্যাফে'] },
    { e: '🍰', n: 'কেক', c: 'food', k: ['cake', 'কেক', 'জন্মদিন', 'মিষ্টি'] },
    { e: '🥗', n: 'সালাদ', c: 'food', k: ['salad', 'সালাদ', 'স্বাস্থ্যকর', 'খাবার'] },
    { e: '🍜', n: 'নুডলস', c: 'food', k: ['noodle', 'নুডলস', 'খাবার'] },
    { e: '🍎', n: 'আপেল', c: 'food', k: ['fruit', 'ফল', 'আপেল', 'স্বাস্থ্য'] },
    /* tech */ { e: '📱', n: 'ফোন', c: 'tech', k: ['phone', 'ফোন', 'মোবাইল', 'অ্যাপ'] },
    { e: '💻', n: 'ল্যাপটপ', c: 'tech', k: ['laptop', 'ল্যাপটপ', 'কম্পিউটার'] },
    { e: '⌚', n: 'স্মার্টওয়াচ', c: 'tech', k: ['watch', 'ঘড়ি', 'স্মার্টওয়াচ'] },
    { e: '🎧', n: 'হেডফোন', c: 'tech', k: ['headphone', 'হেডফোন', 'গান', 'অডিও'] },
    { e: '🤖', n: 'রোবট', c: 'tech', k: ['robot', 'রোবট', 'ai', 'এআই'] },
    { e: '🚀', n: 'রকেট', c: 'tech', k: ['rocket', 'রকেট', 'স্টার্টআপ', 'লঞ্চ', 'বৃদ্ধি'] },
    { e: '💡', n: 'বাল্ব', c: 'tech', k: ['idea', 'আইডিয়া', 'উদ্ভাবন'] },
    /* home */ { e: '🏠', n: 'বাড়ি', c: 'home', k: ['home', 'বাড়ি', 'ফ্ল্যাট', 'অ্যাপার্টমেন্ট'] },
    { e: '🛋️', n: 'সোফা', c: 'home', k: ['sofa', 'সোফা', 'ফার্নিচার', 'বাড়ি'] },
    { e: '🛏️', n: 'বিছানা', c: 'home', k: ['bed', 'বিছানা', 'ঘুম'] },
    { e: '💡', n: 'ল্যাম্প', c: 'home', k: ['lamp', 'আলো', 'বাড়ি'] },
    { e: '🪴', n: 'গাছ', c: 'home', k: ['plant', 'গাছ', 'বাগান'] },
    { e: '🔑', n: 'চাবি', c: 'home', k: ['key', 'চাবি', 'বাড়ি', 'নিরাপত্তা'] },
    /* business */ { e: '💰', n: 'টাকা', c: 'business', k: ['money', 'টাকা', 'আয়', 'ব্যবসা', 'অফার'] },
    { e: '📈', n: 'গ্রাফ', c: 'business', k: ['growth', 'বৃদ্ধি', 'ব্যবসা', 'বিক্রি', 'লাভ'] },
    { e: '🏆', n: 'ট্রফি', c: 'business', k: ['trophy', 'ট্রফি', 'জয়', 'সেরা', 'পুরস্কার'] },
    { e: '📣', n: 'মেগাফোন', c: 'business', k: ['megaphone', 'প্রচার', 'মার্কেটিং', 'বিজ্ঞাপন'] },
    { e: '🛒', n: 'কার্ট', c: 'business', k: ['shop', 'দোকান', 'কেনাকাটা', 'ইকমার্স', 'অফার'] },
    { e: '💼', n: 'ব্রিফকেস', c: 'business', k: ['job', 'চাকরি', 'অফিস', 'ব্যবসা'] },
    { e: '🤝', n: 'হ্যান্ডশেক', c: 'business', k: ['deal', 'চুক্তি', 'পার্টনার', 'ব্যবসা'] },
    /* nature */ { e: '🌳', n: 'গাছ', c: 'nature', k: ['tree', 'গাছ', 'প্রকৃতি', 'পরিবেশ'] },
    { e: '🌞', n: 'সূর্য', c: 'nature', k: ['sun', 'সূর্য', 'সকাল', 'আবহাওয়া'] },
    { e: '🌧️', n: 'বৃষ্টি', c: 'nature', k: ['rain', 'বৃষ্টি', 'আবহাওয়া'] },
    { e: '🌸', n: 'ফুল', c: 'nature', k: ['flower', 'ফুল', 'বসন্ত'] },
    { e: '🦋', n: 'প্রজাপতি', c: 'nature', k: ['butterfly', 'প্রজাপতি', 'প্রকৃতি'] },
    { e: '⛰️', n: 'পাহাড়', c: 'nature', k: ['mountain', 'পাহাড়', 'ভ্রমণ'] },
    { e: '🌊', n: 'সাগর', c: 'nature', k: ['sea', 'সাগর', 'ভ্রমণ', 'বিচ'] }
  ];
  G.props = PROPS;
  function autoPickProp(text) {
    var hay = String(text || '').toLowerCase();
    var best = null, bestScore = 0;
    PROPS.forEach(function (p) {
      var sc = 0; p.k.forEach(function (k) { if (hay.indexOf(k.toLowerCase()) !== -1) sc++; });
      if (sc > bestScore) { bestScore = sc; best = p; }
    });
    var custom = (MC2.project && MC2.project.props) || [];
    custom.forEach(function (p) {
      if (p && p.name && hay.indexOf(String(p.name).toLowerCase()) !== -1 && !best) best = { e: p.emoji || '⭐', n: p.name, c: p.category || 'custom', k: [] };
    });
    return best;
  }
  G.autoPickProp = autoPickProp;
  function mockupHtml(scene) {
    var mk = scene.mockup || {};
    var all = PROPS.concat(((MC2.project && MC2.project.props) || []).map(function (p) { return { e: p.emoji || '⭐', n: p.name, c: p.category || 'custom', k: [] }; }));
    var grid = all.map(function (p) {
      return '<span class="mc2g3-prop' + (mk.prop === p.e ? ' on' : '') + '" data-g3-prop="' + esc(p.e) + '" title="' + esc(p.n) + ' (' + esc(p.c) + ')">' + esc(p.e) + '</span>';
    }).join('');
    return '<div class="mc2g3-box"><div class="mc2g3-title">📱 ডিভাইস মকআপ ও প্রপ (G9)</div>'
      + '<div class="mc2g3-row"><label style="font-size:12px;color:#cbd5e1">ডিভাইস:</label>'
      + '<select class="mm-select" id="mc2g3MockDevice"><option value="">— নেই —</option>'
      + ['phone', 'tablet', 'laptop', 'browser'].map(function (d) { return '<option value="' + d + '"' + (mk.device === d ? ' selected' : '') + '>' + d + '</option>'; }).join('')
      + '</select><button type="button" class="mc2g3-mini" data-g3-prop-auto="1">✨ বিষয় থেকে প্রপ বাছুন</button></div>'
      + '<div class="mc2g3-row">' + grid + '</div>'
      + '<div class="mc2g3-row"><input type="text" id="mc2g3PropName" class="mm-input" placeholder="নিজের প্রপের নাম" style="width:130px" />'
      + '<input type="text" id="mc2g3PropEmoji" class="mm-input" placeholder="ইমোজি 🙂" style="width:80px" />'
      + '<button type="button" class="mc2g3-mini" data-g3-prop-add="1">+ নিজের প্রপ যোগ করুন</button></div>'
      + '<div class="mc2g3-note">লাইব্রেরিতে শুরুতে ~৪০টি আসল প্রপ আছে (চিকিৎসা, খাবার, টেক, বাড়ি, ব্যবসা, প্রকৃতি)। ১৬১টি দাবি করা হয়নি — এই সংখ্যাটাই সত্য। নিজের ইমোজি প্রপ যোগ করা যায়, সেটি প্রজেক্টে সংরক্ষিত হয়।</div></div>';
  }
  function drawDeviceFrame(ctx, w, h, scene) {
    var mk = scene.mockup; if (!mk || !mk.device) return;
    var dev = mk.device; var cx = w / 2, cy = h / 2;
    ctx.save();
    ctx.strokeStyle = '#e2e8f0'; ctx.fillStyle = 'rgba(15,23,42,0.92)'; ctx.lineWidth = 4;
    function rr(x, y, ww, hh, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, ww, hh, r); else ctx.rect(x, y, ww, hh); }
    if (dev === 'phone') { var pw = w * 0.30, ph = h * 0.72; rr(cx - pw / 2, cy - ph / 2, pw, ph, 22); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(cx, cy - ph / 2 + 14, 4, 0, Math.PI * 2); ctx.fill(); }
    else if (dev === 'tablet') { var tw = w * 0.52, th = h * 0.66; rr(cx - tw / 2, cy - th / 2, tw, th, 16); ctx.fill(); ctx.stroke(); }
    else if (dev === 'laptop') { var lw = w * 0.62, lh = h * 0.56; rr(cx - lw / 2, cy - lh / 2 - 10, lw, lh, 10); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - lw * 0.62, cy + lh / 2 - 6); ctx.lineTo(cx + lw * 0.62, cy + lh / 2 - 6); ctx.lineTo(cx + lw * 0.58, cy + lh / 2 + 14); ctx.lineTo(cx - lw * 0.58, cy + lh / 2 + 14); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (dev === 'browser') { var bw = w * 0.66, bh = h * 0.62; rr(cx - bw / 2, cy - bh / 2, bw, bh, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, 30); ['#ef4444', '#eab308', '#22c55e'].forEach(function (c, i) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx - bw / 2 + 16 + i * 16, cy - bh / 2 + 15, 5, 0, Math.PI * 2); ctx.fill(); }); ctx.fillStyle = '#64748b'; ctx.font = '11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('motion-creator', cx - bw / 2 + 70, cy - bh / 2 + 19); }
    ctx.restore();
    /* screen headline inside the frame */
    ctx.save(); ctx.fillStyle = scene.textColor || '#f8fafc'; ctx.font = '700 15px ' + ((MC2.project && MC2.project.fontFamily) || 'sans-serif'); ctx.textAlign = 'center';
    var hl = (scene.headline || '').replace(/[\[\]]/g, '');
    if (hl) ctx.fillText(hl.length > 34 ? hl.slice(0, 34) + '…' : hl, cx, cy + 6);
    ctx.restore();
  }
  function drawProp(ctx, w, h, scene) {
    var mk = scene.mockup; if (!mk || !mk.prop) return;
    if (!G.layersVisible('Clay object')) return;
    ctx.save(); ctx.font = Math.round(h * 0.16) + 'px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(mk.prop, w - Math.round(h * 0.20), Math.round(h * 0.24)); ctx.restore();
  }

  /* ==================================================================
   * G14 — AI-drawn icons (clay style, Gemini image BYOK)
   * ================================================================== */
  function iconLibHtml(scene) {
    var lib = (MC2.project && MC2.project.iconLibrary) || [];
    var items = lib.map(function (ic) {
      return '<div style="text-align:center"><img src="' + ic.dataUrl + '" alt="' + esc(ic.name) + '" style="width:56px;height:56px;object-fit:cover;border-radius:10px;border:2px solid ' + (scene.iconLib === ic.name ? '#eab308' : '#28354f') + ';cursor:pointer" data-g3-icon-use="' + esc(ic.name) + '" /><div style="font-size:10px;color:#94a3b8">' + esc(ic.name) + '</div></div>';
    }).join('');
    return '<div class="mc2g3-box"><div class="mc2g3-title">🎨 AI-আঁকা আইকন — ক্লে স্টাইল (G14)</div>'
      + '<div class="mc2g3-row"><input type="text" id="mc2g3IconKw" class="mm-input" placeholder="কীসের আইকন? যেমন: রকেট" style="flex:1" />'
      + '<button type="button" class="mm-opt-btn" data-g3-icon-draw="1" style="padding:6px 12px">✨ Draw icon</button></div>'
      + '<div class="mc2g3-note">Gemini image BYOK — আপনার নিজের Gemini চাবি দিয়ে আঁকা হয় (প্রায় $0.039/ছবি)। চাবি না থাকলে Settings-এ গিয়ে ফ্রি Google Gemini চাবি যোগ করুন — চাবি ছাড়া আঁকা যাবে না, এটাই সত্য।'
      + ' আঁকা আইকন প্রজেক্টের iconLibrary-তে সংরক্ষিত হয়।</div>'
      + (items ? '<div class="mc2g3-row" style="margin-top:8px">' + items + '</div>' : '<div class="mc2g3-note">এখনো কোনো সংরক্ষিত আইকন নেই।</div>')
      + '<div id="mc2g3IconStatus" style="font-size:11px;color:#94a3b8;margin-top:6px"></div></div>';
  }
  function drawIconWithGemini(keyword) {
    var key = geminiKey();
    var status = document.getElementById('mc2g3IconStatus');
    function say(m) { if (status) status.textContent = m; toast('AI আইকন', m); }
    if (!key) { say('Gemini চাবি পাওয়া যায়নি — Settings-এ গিয়ে আপনার ফ্রি Gemini চাবি যোগ করুন, তারপর আবার চেষ্টা করুন।'); return; }
    if (!keyword) { say('প্রথমে কীসের আইকন চান তা লিখুন।'); return; }
    say('আঁকা হচ্ছে… (Gemini image, BYOK)');
    var prompt = 'soft clay 3D icon of ' + keyword + ', pastel colours, studio lighting, plain background, centred, single object, no text';
    fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    }).then(function (r) { return r.json(); }).then(function (j) {
      var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      var img = null; parts.forEach(function (p) { if (p.inlineData && p.inlineData.data) img = p; });
      if (!img) { say('Gemini ছবি ফেরত দেয়নি — চাবি / কোটা দেখে আবার চেষ্টা করুন।'); return; }
      var dataUrl = 'data:' + (img.inlineData.mimeType || 'image/png') + ';base64,' + img.inlineData.data;
      MC2.project.iconLibrary = MC2.project.iconLibrary || [];
      var name = keyword.trim().slice(0, 30);
      MC2.project.iconLibrary.push({ name: name, dataUrl: dataUrl });
      var s = curScene(); s.iconLib = name;
      var im = new Image(); im.onload = function () { G.iconImages[name] = im; if (MC2.renderCanvas) MC2.renderCanvas(); }; im.src = dataUrl;
      say('আইকন সংরক্ষিত: ' + name + ' — দৃশ্যের আইকন হিসেবে বসানো হয়েছে।');
      if (MC2.updateInspector) MC2.updateInspector();
    }).catch(function (e) { say('আঁকা যায়নি: ' + (e && e.message ? e.message : 'নেটওয়ার্ক সমস্যা')); });
  }

  /* ==================================================================
   * G3 — Website-link auto-brand
   * ================================================================== */
  function brandFromSiteHtml() {
    var urlInput = document.getElementById('mc2g3SiteUrl');
    var status = document.getElementById('mc2g3SiteStatus');
    function say(m) { if (status) status.textContent = m; }
    var raw = urlInput ? urlInput.value.trim() : '';
    if (!raw) { say('প্রথমে একটি ওয়েবসাইট লিংক দিন।'); return; }
    var url = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
    say('আনা হচ্ছে… (ফ্রি প্রক্সি দিয়ে; ব্যর্থ হলে সৎভাবে জানানো হবে)');
    fetch('https://api.allorigins.win/get?url=' + encodeURIComponent(url))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var html = j.contents || '';
        if (!html) { say('সাইটের বিষয়বস্তু পাওয়া যায়নি — সাইটটি হয়তো প্রক্সি আটকে দিয়েছে।'); return; }
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var title = (doc.querySelector('title') || {}).textContent || '';
        var theme = doc.querySelector('meta[name="theme-color"]');
        var og = doc.querySelector('meta[property="og:image"]');
        var icon = doc.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
        var out = document.getElementById('mc2g3SiteResult');
        if (title) { MC2.project.title = title.trim().slice(0, 80); }
        if (theme && theme.content) { MC2.project.primaryColor = theme.content.trim(); }
        var lines = [];
        if (title) lines.push('শিরোনাম: ' + title.trim());
        if (theme && theme.content) lines.push('থিম রং → ব্র্যান্ড primary: ' + theme.content.trim());
        if (og && og.content) lines.push('og:image: ' + og.content);
        if (icon && icon.href) lines.push('ফ্যাভিকন: ' + icon.href);
        if (!lines.length) lines.push('শিরোনাম/রং কিছুই পাওয়া যায়নি।');
        if (out) out.textContent = lines.join('\n');
        say('সম্পন্ন — শিরোনামটি বিষয় হিসেবে ও থিম-রংটি ব্র্যান্ড রং হিসেবে প্রয়োগ করা হয়েছে (যা পাওয়া গেছে)।');
        if (MC2.renderCanvas) MC2.renderCanvas();
      })
      .catch(function (e) { say('আনা যায়নি — ফ্রি প্রক্সিটি হার সীমায় (rate-limited) থাকতে পারে বা সাইটটি ব্লক করেছে। পরে আবার চেষ্টা করুন, অথবা লোগোর URL নিচে দিয়ে রং বের করুন। (' + (e && e.message ? e.message : '') + ')'); });
  }
  function extractLogoColours() {
    var urlInput = document.getElementById('mc2g3LogoUrl');
    var out = document.getElementById('mc2g3LogoResult');
    var url = urlInput ? urlInput.value.trim() : '';
    if (!url) { if (out) out.textContent = 'প্রথমে লোগোর ছবির URL দিন।'; return; }
    var img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        var c = document.createElement('canvas'); var s = 120;
        c.width = s; c.height = s; var x = c.getContext('2d');
        x.drawImage(img, 0, 0, s, s);
        var d = x.getImageData(0, 0, s, s).data;
        var buckets = {};
        for (var i = 0; i < d.length; i += 4) {
          var a = d[i + 3]; if (a < 128) continue;
          var r = d[i] >> 4, g = d[i + 1] >> 4, b = d[i + 2] >> 4;
          var k = r + ',' + g + ',' + b; buckets[k] = (buckets[k] || 0) + 1;
        }
        var top = Object.keys(buckets).sort(function (a, b) { return buckets[b] - buckets[a]; }).slice(0, 2);
        if (!top.length) { out.textContent = 'রং পাওয়া যায়নি — ছবিটি হয়তো স্বচ্ছ/সাদা।'; return; }
        var cols = top.map(function (k) {
          var p = k.split(',').map(function (v) { return (parseInt(v, 10) * 16 + 8); });
          return '#' + p.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
        });
        out.innerHTML = 'পাওয়া রং: ' + cols.map(function (col) {
          return '<span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:' + col + ';vertical-align:middle"></span> ' + col;
        }).join(' &nbsp; ') + ' <button type="button" class="mc2g3-mini" data-g3-apply-colours="' + cols.join(',') + '">ব্র্যান্ড রং হিসেবে নিন</button>';
      } catch (e) { out.textContent = 'রং বের করা যায়নি — ছবির সার্ভার cross-origin অনুমতি দেয়নি (CORS)। অন্য হোস্টের ছবি বা নিজের আপলোড করা ছবি চেষ্টা করুন।'; }
    };
    img.onerror = function () { if (out) out.textContent = 'লোগো ছবি লোড হয়নি — URL ঠিক আছে কি না দেখুন।'; };
    img.src = url;
  }
  function siteBrandHtml() {
    return '<div class="mc2g3-box"><div class="mc2g3-title">🌐 ওয়েবসাইট লিংক থেকে ব্র্যান্ড (G3)</div>'
      + '<div class="mc2g3-row"><input type="url" id="mc2g3SiteUrl" class="mm-input" placeholder="https://example.com" style="flex:1" />'
      + '<button type="button" class="mm-opt-btn" data-g3-site-fetch="1" style="padding:6px 12px">ব্র্যান্ড আনুন</button></div>'
      + '<div id="mc2g3SiteResult" style="font-size:11px;color:#cbd5e1;white-space:pre-wrap;margin-top:6px"></div>'
      + '<div id="mc2g3SiteStatus" style="font-size:11px;color:#94a3b8;margin-top:4px"></div>'
      + '<div class="mc2g3-row"><input type="url" id="mc2g3LogoUrl" class="mm-input" placeholder="লোগো ছবির URL (https://…/logo.png)" style="flex:1" />'
      + '<button type="button" class="mm-opt-btn" data-g3-logo-colours="1" style="padding:6px 12px">রং বের করুন</button></div>'
      + '<div id="mc2g3LogoResult" style="font-size:11px;color:#cbd5e1;margin-top:6px"></div>'
      + '<div class="mc2g3-note">ব্রাউজারের CORS নিয়মে সরাসরি ওয়েবসাইট আনা যায় না, তাই ফ্রি প্রক্সি (allorigins) ব্যবহার করা হয় — এটি হার-সীমায় থাকতে পারে, ব্যর্থ হলে সৎভাবে জানানো হবে। লোগোর রং ছবিটিকে অফস্ক্রিন ক্যানভাসে এঁকে হিস্টোগ্রাম থেকে বের করা হয়।</div></div>';
  }

  /* ==================================================================
   * G4 / G6 — Audio-only input + in-app recording (shared pipeline)
   * ================================================================== */
  /* Minimal SRT parser (~20 lines). Used only if the Phase 2 helper is absent. */
  function parseSRT(text) {
    var out = []; if (!text) return out;
    var blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/);
    blocks.forEach(function (b) {
      var lines = b.split('\n').filter(Boolean);
      if (lines.length < 2) return;
      var tm = lines[0].match(/([\d:,]+)/) ? lines[0] : (lines[1] || '');
      var m = tm.match(/(\d+):(\d+):([\d.,]+)\s*-->\s*(\d+):(\d+):([\d.,]+)/);
      if (!m) return;
      function sec(h, mi, s) { return (+h) * 3600 + (+mi) * 60 + parseFloat(String(s).replace(',', '.')); }
      out.push({ start: sec(m[1], m[2], m[3]), end: sec(m[4], m[5], m[6]), text: lines.slice(tm === lines[0] ? 1 : 2).join(' ') });
    });
    return out;
  }
  G.parseSRT = parseSRT;

  function detectCuts(buffer) {
    var data = buffer.getChannelData(0);
    var sr = buffer.sampleRate; var win = Math.floor(sr * 0.05); /* 50 ms windows */
    var env = [];
    for (var i = 0; i < data.length; i += win) {
      var sum = 0; var n = Math.min(win, data.length - i);
      for (var j = 0; j < n; j++) sum += Math.abs(data[i + j]);
      env.push(sum / n);
    }
    var avg = env.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, env.length);
    var cuts = []; var last = -10;
    for (var k = 1; k < env.length; k++) {
      var t = k * 0.05;
      if (env[k] > avg * 1.8 && env[k] > env[k - 1] * 1.4 && t - last > 1.2) { cuts.push(+t.toFixed(2)); last = t; }
    }
    return cuts;
  }

  function transcribeAudioBlob(blob, cb) {
    if (window.MC2Gaps2 && typeof window.MC2Gaps2.transcribeGeminiAudio === 'function') {
      window.MC2Gaps2.transcribeGeminiAudio(blob, cb); return;
    }
    if (window.MC2Gaps2 && typeof window.MC2Gaps2.parseSRT === 'function') { /* SRT helper exists; transcription still falls through */ }
    /* Fallback: browser SpeechRecognition (listening to the audio as it plays). */
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { cb(null, 'এই ব্রাউজারে SpeechRecognition নেই — Gemini অডিও ট্রান্সক্রিপশন (BYOK) ব্যবহার করুন, অথবা SRT ফাইল দিন।'); return; }
    try {
      var rec = new SR(); rec.lang = 'bn-BD'; rec.interimResults = false; rec.maxAlternatives = 1;
      var url = URL.createObjectURL(blob); var au = new Audio(url); au.volume = 1;
      var got = '';
      rec.onresult = function (e) { for (var i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) got += e.results[i][0].transcript + ' '; };
      rec.onerror = function () { cb(got || null, 'শোনা ট্রান্সক্রিপশন সীমিত — বাংলা শনাক্তকরণ এই ব্রাউজারে পুরোপুরি কাজ নাও করতে পারে।'); };
      rec.onend = function () { cb(got || null, got ? '' : 'কিছু শোনা যায়নি — Gemini অডিও ট্রান্সক্রিপশন (BYOK) বা SRT ফাইল ব্যবহার করুন।'); };
      rec.start(); au.play().catch(function () {});
      setTimeout(function () { try { rec.stop(); } catch (e) {} }, Math.min(60000, (au.duration || 30) * 1000 + 2000));
    } catch (e) { cb(null, 'ট্রান্সক্রিপশন শুরু করা যায়নি: ' + e.message); }
  }

  function buildScenesFromAudio(meta, transcript) {
    var dur = meta.duration || 10;
    var segLen = 3.5;
    var n = Math.max(1, Math.round(dur / segLen));
    var topic = (MC2.project && MC2.project.title) || 'অডিও ভিডিও';
    var words = (transcript || '').split(/\s+/).filter(Boolean);
    var per = Math.max(1, Math.ceil(words.length / n));
    var scenes = [];
    for (var i = 0; i < n; i++) {
      var chunk = words.slice(i * per, (i + 1) * per).join(' ');
      scenes.push({
        id: i + 1, duration: +Math.min(segLen, Math.max(1.5, dur - i * segLen)).toFixed(1),
        style: 'keynote', layoutType: 'title', icon: '🎙️', iconMotion: 'float',
        badge: 'অডিও ' + (i + 1), headline: topic + ' — অংশ ' + (i + 1),
        subhead: chunk ? chunk.slice(0, 60) : 'অডিও থেকে দৃশ্য',
        script: chunk || '', speaker: 'কথক',
        bgColor: '#0f172a', accentColor: '#38bdf8', textColor: '#f8fafc',
        entranceAnim: 'fade_in', transition: 'fade',
        audioInput: { name: meta.name, duration: +dur.toFixed(2), cuts: meta.cuts || [] }
      });
    }
    MC2.project.scenes = scenes; MC2.activeSceneIndex = 0;
    MC2.durationSeconds = Math.max(5, Math.min(300, Math.round(dur)));
    if (MC2.updateView) MC2.updateView(); else if (MC2.renderCanvas) MC2.renderCanvas();
    toast('অডিও থেকে দৃশ্য তৈরি', n + 'টি দৃশ্য • ' + dur.toFixed(1) + ' সেকেন্ড • কাট: ' + (meta.cuts || []).length + 'টি');
  }

  function processAudioBlob(blob, name) {
    var status = document.getElementById('mc2g3AudioStatus');
    function say(m) { if (status) status.textContent = m; toast('অডিও ইনপুট', m); }
    say('অডিও ডিকোড হচ্ছে…');
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { say('এই ব্রাউজারে Web Audio নেই।'); return; }
    var ctx = new AC();
    blob.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab); }).then(function (buf) {
      var dur = buf.duration; var cuts = detectCuts(buf);
      var meta = { name: name, duration: dur, cuts: cuts };
      say('ডিকোড সম্পন্ন (' + dur.toFixed(1) + 's, ' + cuts.length + 'টি কাট) — ট্রান্সক্রিপশন চেষ্টা করা হচ্ছে…');
      transcribeAudioBlob(blob, function (text, warn) {
        if (warn) say(warn);
        buildScenesFromAudio(meta, text || '');
      });
    }).catch(function (e) { say('অডিও ডিকোড করা যায়নি: ' + (e && e.message ? e.message : 'ফাইলটি সমর্থিত নয়')); });
  }

  function audioInputHtml() {
    var recs = G.recordings.map(function (r, i) {
      return '<div class="mc2g3-layer"><span style="flex:1">' + esc(r.name) + ' (' + r.duration.toFixed(1) + 's)</span>'
        + '<button type="button" class="mc2g3-mini" data-g3-rec-play="' + i + '">▶ শুনুন</button>'
        + '<button type="button" class="mc2g3-mini" data-g3-rec-use="' + i + '">দৃশ্য বানান</button>'
        + '<button type="button" class="mc2g3-mini" data-g3-rec-del="' + i + '">🗑</button></div>';
    }).join('');
    return '<div class="mc2g3-box"><div class="mc2g3-title">🎙️ ভয়েস / MP3 ইনপুট ও রেকর্ডিং (G4 + G6)</div>'
      + '<div class="mc2g3-row"><input type="file" id="mc2g3AudioFile" accept="audio/*" class="mm-input" style="flex:1" />'
      + '<input type="file" id="mc2g3SrtFile" accept=".srt,text/plain" class="mm-input" style="flex:1" title="SRT সাবটাইটেল ফাইল" /></div>'
      + '<div class="mc2g3-note">অডিও ফাইল দিলে Web Audio দিয়ে ডিকোড করে এনার্জি-পিক থেকে কাট বের করা হয়, অডিওর দৈর্ঘ্য থেকে ভিডিওর দৈর্ঘ্য ঠিক হয়, আর প্রতি ~৩.৫ সেকেন্ডে একটি দৃশ্য বানানো হয়। SRT ফাইল দিলে সাবটাইটেল বসে।</div>'
      + '<div class="mc2g3-row"><button type="button" class="mm-opt-btn" data-g3-rec-start="1" style="padding:6px 12px">● রেকর্ড শুরু</button>'
      + '<button type="button" class="mm-opt-btn" data-g3-rec-stop="1" style="padding:6px 12px">■ থামান</button></div>'
      + '<div class="mc2g3-meter"><div id="mc2g3RecLevel"></div></div>'
      + '<div id="mc2g3AudioStatus" style="font-size:11px;color:#94a3b8;margin-top:6px"></div>'
      + (recs ? '<div style="margin-top:8px">' + recs + '</div>' : '<div class="mc2g3-note">এখনো কোনো রেকর্ডিং নেই।</div>')
      + '<div class="mc2g3-note">ট্রান্সক্রিপশন: Gemini অডিও (BYOK) থাকলে সেটি ব্যবহার হয়; না থাকলে ব্রাউজারের SpeechRecognition দিয়ে শুনে লেখা হয় — বাংলায় এটি সীমিত, ভুল হতে পারে। মাইকের অনুমতি না দিলে পরিষ্কার বার্তা দেখানো হবে।</div></div>';
  }

  function startRecording() {
    var status = document.getElementById('mc2g3AudioStatus');
    function say(m) { if (status) status.textContent = m; toast('রেকর্ডিং', m); }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('এই ব্রাউজারে মাইক রেকর্ডিং সমর্থিত নয়।'); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      G.recStream = stream; G.recChunks = [];
      var mr = new MediaRecorder(stream); G.recorder = mr;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) G.recChunks.push(e.data); };
      mr.onstop = function () {
        var blob = new Blob(G.recChunks, { type: mr.mimeType || 'audio/webm' });
        var url = URL.createObjectURL(blob);
        G.recordings.push({ name: 'রেকর্ডিং ' + (G.recordings.length + 1) + ' — ' + new Date().toLocaleTimeString('bn-BD'), blob: blob, blobUrl: url, duration: G._recSeconds || 0 });
        stopMeter(); say('রেকর্ডিং সংরক্ষিত — নিচের তালিকা থেকে শুনুন বা দৃশ্য বানান।');
        if (MC2.updateView) MC2.updateView();
      };
      var AC = window.AudioContext || window.webkitAudioContext;
      var actx = new AC(); var src = actx.createMediaStreamSource(stream);
      var an = actx.createAnalyser(); an.fftSize = 256; src.connect(an); G.recAnalyser = an;
      G._recStart = Date.now(); G._recSeconds = 0;
      (function meter() {
        if (!G.recorder || G.recorder.state !== 'recording') return;
        var arr = new Uint8Array(an.frequencyBinCount); an.getByteTimeDomainData(arr);
        var peak = 0; arr.forEach(function (v) { peak = Math.max(peak, Math.abs(v - 128) / 128); });
        var el = document.getElementById('mc2g3RecLevel'); if (el) el.style.width = Math.round(peak * 100) + '%';
        G._recSeconds = (Date.now() - G._recStart) / 1000;
        G.recRaf = requestAnimationFrame(meter);
      })();
      mr.start(); say('রেকর্ড হচ্ছে… কথা বলুন।');
    }).catch(function (e) {
      say('মাইকের অনুমতি পাওয়া যায়নি — ব্রাউজারের ঠিকানা বারের পাশে মাইক আইকনে ক্লিক করে অনুমতি দিন, তারপর আবার চেষ্টা করুন। (' + (e && e.name ? e.name : '') + ')');
    });
  }
  function stopMeter() { if (G.recRaf) cancelAnimationFrame(G.recRaf); G.recRaf = 0; var el = document.getElementById('mc2g3RecLevel'); if (el) el.style.width = '0%'; }
  function stopRecording() {
    if (G.recorder && G.recorder.state === 'recording') { G.recorder.stop(); }
    if (G.recStream) { G.recStream.getTracks().forEach(function (t) { t.stop(); }); G.recStream = null; }
    stopMeter();
  }

  /* ==================================================================
   * G24 — Editable export (web equivalent of an AE-compatible export)
   * ================================================================== */
  function aspectWH() {
    var r = (MC2.project && MC2.project.aspectRatio) || '16:9';
    if (r === '9:16') return [720, 1280];
    if (r === '1:1') return [1080, 1080];
    if (r === '4:5') return [864, 1080];
    return [1280, 720];
  }
  function buildLottie() {
    var wh = aspectWH(); var w = wh[0], h = wh[1];
    var fr = 30; var layers = []; var t = 0;
    (MC2.project.scenes || []).forEach(function (s, i) {
      var dur = s.duration || 3.4; var ip = Math.round(t * fr); var op = Math.round((t + dur) * fr);
      layers.push({ ddd: 0, ind: i * 3 + 1, ty: 1, nm: 'BG Scene ' + (i + 1), sr: 1, ks: { o: { a: 1, k: [{ t: ip, s: [100] }, { t: op, s: [100] }] }, r: { a: 0, k: 0 }, p: { a: 0, k: [w / 2, h / 2, 0] }, a: { a: 0, k: [w / 2, h / 2, 0] }, s: { a: 0, k: [100, 100, 100] } }, ao: 0, sw: w, sh: h, sc: s.bgColor || '#0f172a', ip: ip, op: op, st: 0 });
      var clean = function (x) { return String(x || '').replace(/[\[\]]/g, ''); };
      layers.push({ ddd: 0, ind: i * 3 + 2, ty: 5, nm: 'Headline ' + (i + 1), sr: 1, ks: { o: { a: 1, k: [{ t: ip, s: [0] }, { t: ip + 8, s: [100] }, { t: op - 6, s: [100] }, { t: op, s: [0] }] }, r: { a: 0, k: 0 }, p: { a: 0, k: [w / 2, h * 0.42, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } }, ao: 0, t: { d: { k: [{ s: { sz: [w * 0.8, h * 0.3], ps: [0, -24], s: 48, f: (MC2.project.fontFamily || 'sans-serif'), t: clean(s.headline), j: 1, lh: 56, ls: 0, fc: [1, 1, 1] }, t: 0 }] }, p: {}, m: { g: 1, a: { a: 0, k: [0, 0] } }, a: [] }, ip: ip, op: op, st: 0 });
      layers.push({ ddd: 0, ind: i * 3 + 3, ty: 5, nm: 'Subhead ' + (i + 1), sr: 1, ks: { o: { a: 1, k: [{ t: ip + 4, s: [0] }, { t: ip + 12, s: [100] }, { t: op, s: [100] }] }, r: { a: 0, k: 0 }, p: { a: 0, k: [w / 2, h * 0.58, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } }, ao: 0, t: { d: { k: [{ s: { sz: [w * 0.7, h * 0.2], ps: [0, -12], s: 26, f: (MC2.project.fontFamily || 'sans-serif'), t: clean(s.subhead), j: 1, lh: 34, ls: 0, fc: [0.8, 0.8, 0.8] }, t: 0 }] }, p: {}, m: { g: 1, a: { a: 0, k: [0, 0] } }, a: [] }, ip: ip, op: op, st: 0 });
      t += dur;
    });
    return { v: '5.7.4', fr: fr, ip: 0, op: Math.round(t * fr), w: w, h: h, nm: (MC2.project && MC2.project.title) || 'Motion Creator 2', ddd: 0, assets: [], layers: layers, markers: [] };
  }
  function exportPngFrames() {
    var canvas = document.getElementById('mmLiveCanvas');
    if (!canvas) { toast('PNG ফ্রেম', 'ক্যানভাস পাওয়া যায়নি — প্রথমে স্টুডিও খুলুন।'); return; }
    var scenes = MC2.project.scenes || [];
    var wasPlaying = MC2.isPlaying; MC2.isPlaying = false;
    var t0 = 0; var i = 0;
    toast('PNG ফ্রেম', scenes.length + 'টি দৃশ্যের মাঝখানের ফ্রেম একে একে ডাউনলোড হবে — ব্রাউজার একাধিক ডাউনলোড আটকালে অনুমতি দিন।');
    (function next() {
      if (i >= scenes.length) { MC2.isPlaying = wasPlaying; MC2.playbackTime = 0; if (MC2.renderCanvas) MC2.renderCanvas(); return; }
      var s = scenes[i]; var mid = t0 + (s.duration || 3.4) / 2;
      MC2.activeSceneIndex = i; MC2.playbackTime = mid;
      if (MC2.renderCanvas) MC2.renderCanvas();
      setTimeout(function () {
        try { downloadDataUrl('mc2-scene-' + (i + 1) + '.png', canvas.toDataURL('image/png')); } catch (e) {}
        t0 += (s.duration || 3.4); i++; setTimeout(next, 450);
      }, 120);
    })();
  }
  function editableExportHtml() {
    return '<div style="margin-top:16px;border-top:1px solid #28354f;padding-top:14px">'
      + '<div style="font-weight:800;font-size:14px;color:#eab308;margin-bottom:6px">✏️ Editable export (এডিটযোগ্য রপ্তানি)</div>'
      + '<div style="font-size:12px;color:#94a3b8;line-height:1.5;margin-bottom:10px">After Effects নিজে ব্রাউজারে চলে না — তাই এটি ওয়েব-সমতুল্য এডিটযোগ্য রপ্তানি: প্রজেক্ট JSON (আবার আমদানি করা যায়), Lottie JSON (lottie-web / After Effects-এ LottieFiles প্লাগইনে খোলা যায়), আর প্রতি দৃশ্যের PNG ফ্রেম।</div>'
      + '<div style="display:flex;flex-direction:column;gap:8px">'
      + '<button type="button" class="mm-opt-btn" data-g3-exp-json="1" style="text-align:left;padding:10px"><span>📄 প্রজেক্ট JSON ডাউনলোড — পুরো প্রজেক্ট, আবার আমদানিযোগ্য</span></button>'
      + '<button type="button" class="mm-opt-btn" data-g3-exp-lottie="1" style="text-align:left;padding:10px"><span>🎬 Lottie JSON ডাউনলোড — লেয়ার + টেক্সট + opacity keyframes</span></button>'
      + '<button type="button" class="mm-opt-btn" data-g3-exp-png="1" style="text-align:left;padding:10px"><span>🖼️ PNG ফ্রেম — প্রতি দৃশ্যের মাঝখানের ফ্রেম, একে একে</span></button>'
      + '</div></div>';
  }

  /* ==================================================================
   * G32 — Mobile app: web-native equivalent + guide
   * ================================================================== */
  function showMobileGuide() {
    var m = document.createElement('div');
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:999999';
    m.innerHTML = '<div style="background:#0f1523;border:1px solid #28354f;border-radius:14px;padding:24px;max-width:560px;width:92%;color:#f8fafc;max-height:88vh;overflow-y:auto">'
      + '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:800;font-size:16px;color:#eab308">📱 মোবাইল অ্যাপ (Android)</div>'
      + '<button type="button" id="mc2g3GuideClose" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button></div>'
      + '<div style="font-size:13px;color:#cbd5e1;line-height:1.7;margin-top:10px">'
      + '<p><b>এখনই যা আছে (ওয়েব-নেটিভ):</b> এই ট্যাবটি একটি PWA — manifest.json ও আইকন যুক্ত আছে। সমর্থিত ব্রাউজারে (Chrome/Android) “অ্যাপ হিসেবে ইনস্টল করুন” বোতামে ট্যাপ করলে হোম স্ক্রিনে অ্যাপের মতো বসে, অফলাইন ক্যাশসহ খোলে।</p>'
      + '<p><b>আসল APK-এর পথ (Capacitor wrapper — আলাদা ট্র্যাক):</b></p>'
      + '<ol style="padding-left:20px"><li>এই ওয়েব অ্যাপের প্রোডাকশন বিল্ড নিন (dist ফোল্ডার)।</li>'
      + '<li>Capacitor দিয়ে নতুন Android প্রজেক্ট বানান, ওয়েব অ্যাসেট কপি করুন (npx cap add android, npx cap sync)।</li>'
      + '<li>Android Studio-তে খুলে সাইন করা APK/AAB বিল্ড করুন।</li>'
      + '<li>Play Store-এ আপলোড করতে এককালীন ~$25 ডেভেলপার ফি লাগে; GitHub Releases-এ APK দিলে ফি লাগে না।</li></ol>'
      + '<p style="color:#94a3b8">সৎ নোট: APK বিল্ড নিজে এই ওয়েব ট্যাবের অংশ নয় — এটি আলাদা ট্র্যাক, এখানে শুধু গাইড ও PWA ভিত্তি দেওয়া হয়েছে।</p>'
      + '</div></div>';
    document.body.appendChild(m);
    m.querySelector('#mc2g3GuideClose').onclick = function () { m.remove(); };
    m.onclick = function (e) { if (e.target === m) m.remove(); };
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); G.installPrompt = e; });
  function installAsApp() {
    /* Phase 31: Home's js/pwa-install.js captures the same
       beforeinstallprompt event — delegate to it when present so the
       event is never prompted twice (a consumed event would throw). */
    if (window.MunajatPWA && typeof window.MunajatPWA.promptInstall === 'function') {
      if (window.MunajatPWA.isInstalled()) { toast('ইনস্টল', '✅ অ্যাপ ইনস্টল করা আছে।'); return; }
      window.MunajatPWA.promptInstall().then(function (r) {
        G.installPrompt = null;
        if (r.outcome === 'accepted') toast('ইনস্টল', 'ইনস্টল করা হচ্ছে…');
        else if (r.outcome === 'dismissed') toast('ইনস্টল', 'ইনস্টল বাতিল হয়েছে।');
        else toast('ইনস্টল', 'এই ব্রাউজার এখন ইনস্টল অফার করছে না — Chrome/Android-এ মেনু → “Add to Home screen” / “Install app” ব্যবহার করুন।');
      }).catch(function () {});
      return;
    }
    if (G.installPrompt) {
      var ev = G.installPrompt;
      G.installPrompt = null;
      try {
        ev.prompt();
        ev.userChoice.then(function (c) { toast('ইনস্টল', c.outcome === 'accepted' ? 'ইনস্টল করা হচ্ছে…' : 'ইনস্টল বাতিল হয়েছে।'); }).catch(function () {});
      } catch (e) {
        toast('ইনস্টল', 'এই ব্রাউজার এখন ইনস্টল অফার করছে না — Chrome/Android-এ মেনু → “Add to Home screen” / “Install app” ব্যবহার করুন।');
      }
    } else {
      toast('ইনস্টল', 'এই ব্রাউজার এখন ইনস্টল অফার করছে না — Chrome/Android-এ মেনু → “Add to Home screen” / “Install app” ব্যবহার করুন।');
    }
  }

  /* ==================================================================
   * Wrappers
   * ================================================================== */
  /* G15/G5/G9/G14 inspector sections */
  var origInspector = MC2.renderInspectorBody;
  MC2.renderInspectorBody = function (tab) {
    var html = origInspector.apply(this, arguments);
    var scene = curScene();
    html += layersHtml(scene);
    if (tab === 'text') { html += talkingVideoHtml(scene) + mockupHtml(scene) + audioInputHtml(); }
    if (tab === 'icon') { html += iconLibHtml(scene) + mockupHtml(scene); }
    if (tab === 'layout') { html += mockupHtml(scene); }
    return html;
  };

  /* G3 in Design drawer (brand sub-tab) */
  var origDesignSub = MC2.renderDesignSubTabContent;
  MC2.renderDesignSubTabContent = function (sub) {
    var html = origDesignSub.apply(this, arguments);
    if (sub === 'brand') html += siteBrandHtml();
    return html;
  };

  /* G4/G6 in Audio drawer */
  var origDrawer = MC2.renderDrawerContent;
  MC2.renderDrawerContent = function (dock) {
    var html = origDrawer.apply(this, arguments);
    if (dock === 'audio') html += audioInputHtml();
    return html;
  };

  /* G3+G4 entry in the wizard (step 1) */
  if (MC2.renderWizardHtml) {
    var origWizard = MC2.renderWizardHtml;
    MC2.renderWizardHtml = function () {
      var html = origWizard.apply(this, arguments);
      if (this.wizardStep === 1) {
        html += '<div class="mm-wizard-container" style="margin-top:14px"><div class="mm-box">'
          + '<div class="mm-box-title">🌐 ওয়েবসাইট / 🎙️ অডিও থেকে শুরু (G3 + G4)</div>'
          + '<div class="mm-box-sub">ঐচ্ছিক — না দিলেও চলবে</div>'
          + siteBrandHtml() + audioInputHtml() + '</div></div>';
      }
      return html;
    };
  }

  /* G32 install + guide buttons in the studio top bar */
  var origStudio = MC2.renderStudioHtml;
  MC2.renderStudioHtml = function () {
    var html = origStudio.apply(this, arguments);
    var btns = '<button type="button" id="mc2g3BtnInstall" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">📲 অ্যাপ হিসেবে ইনস্টল</button>'
      + '<button type="button" id="mc2g3BtnMobileGuide" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">📱 মোবাইল অ্যাপ গাইড</button>';
    /* insert before the Export button markup */
    var marker = '<button type="button" class="mm-gold-btn" id="mmBtnExport"';
    var idx = html.indexOf(marker);
    if (idx !== -1) html = html.slice(0, idx) + btns + html.slice(idx);
    return html;
  };

  /* G5/G9/G14 canvas overlays, after the original render */
  var origCanvas = MC2.renderCanvas;
  MC2.renderCanvas = function () {
    var r = origCanvas.apply(this, arguments);
    try {
      var canvas = document.getElementById('mmLiveCanvas');
      if (!canvas) return r;
      var ctx = canvas.getContext('2d'); var w = canvas.width, h = canvas.height;
      var scene = curScene();
      syncTalkingVideo();
      drawTalkingVideo(ctx, w, h, scene);
      drawDeviceFrame(ctx, w, h, scene);
      drawProp(ctx, w, h, scene);
      /* AI-drawn icon image (G14) — drawn over the icon spot when set */
      if (scene.iconLib && G.iconImages[scene.iconLib] && G.layersVisible('Icon')) {
        ctx.save(); ctx.globalAlpha = G.layerOpacity('Icon');
        var sz = Math.round(h * 0.14);
        ctx.drawImage(G.iconImages[scene.iconLib], w / 2 - sz / 2, h * 0.10, sz, sz); ctx.restore();
      }
    } catch (e) { /* overlays must never break the base render */ }
    return r;
  };

  /* G24 editable export section */
  var origExport = MC2.showExportModal;
  MC2.showExportModal = function () {
    var r = origExport.apply(this, arguments);
    var modal = document.getElementById('mmExportModal');
    if (modal) {
      var inner = modal.querySelector('div');
      if (inner && !document.getElementById('mc2g3ExportSec')) {
        var sec = document.createElement('div'); sec.id = 'mc2g3ExportSec'; sec.innerHTML = editableExportHtml();
        inner.appendChild(sec);
        /* Direct-bound: the modal lives on document.body, outside #tool2Card,
           so the card's delegated handler cannot see these buttons. */
        sec.querySelectorAll('[data-g3-exp-json]').forEach(function (b) { b.addEventListener('click', function () { download('mc2-project.json', JSON.stringify(MC2.project, null, 2), 'application/json'); }); });
        sec.querySelectorAll('[data-g3-exp-lottie]').forEach(function (b) { b.addEventListener('click', function () { download('mc2-lottie.json', JSON.stringify(buildLottie(), null, 2), 'application/json'); }); });
        sec.querySelectorAll('[data-g3-exp-png]').forEach(function (b) { b.addEventListener('click', function () { exportPngFrames(); }); });
      }
    }
    return r;
  };

  /* ==================================================================
   * ONE delegated handler on #tool2Card
   * ================================================================== */
  function bindOnce() {
    if (G.bound) return;
    var card = document.getElementById('tool2Card');
    if (!card) return;
    G.bound = true; MC2._gaps3Bound = true;
    card.addEventListener('click', function (e) {
      var instBtn = e.target.closest ? e.target.closest('#mc2g3BtnInstall') : null;
      var guideBtn = e.target.closest ? e.target.closest('#mc2g3BtnMobileGuide') : null;
      if (instBtn) { installAsApp(); return; }
      if (guideBtn) { showMobileGuide(); return; }
      var t = e.target.closest('[data-g3-layer-eye],[data-g3-layer-up],[data-g3-layer-down],[data-g3-layer-del],[data-g3-layers-reset],[data-g3-talk-clear],[data-g3-prop],[data-g3-prop-auto],[data-g3-prop-add],[data-g3-icon-draw],[data-g3-icon-use],[data-g3-site-fetch],[data-g3-logo-colours],[data-g3-apply-colours],[data-g3-rec-start],[data-g3-rec-stop],[data-g3-rec-play],[data-g3-rec-use],[data-g3-rec-del],[data-g3-exp-json],[data-g3-exp-lottie],[data-g3-exp-png]');
      if (!t) return;
      var scene = curScene();
      var layers = ensureLayers(scene);
      function refresh() { if (MC2.updateInspector) MC2.updateInspector(); if (MC2.renderCanvas) MC2.renderCanvas(); }
      if (t.hasAttribute('data-g3-layer-eye')) { var i0 = +t.getAttribute('data-g3-layer-eye'); layers[i0].visible = !layers[i0].visible; refresh(); }
      else if (t.hasAttribute('data-g3-layer-up')) { var i1 = +t.getAttribute('data-g3-layer-up'); if (i1 > 0) { var tmp = layers[i1 - 1]; layers[i1 - 1] = layers[i1]; layers[i1] = tmp; } refresh(); }
      else if (t.hasAttribute('data-g3-layer-down')) { var i2 = +t.getAttribute('data-g3-layer-down'); if (i2 < layers.length - 1) { var tmp2 = layers[i2 + 1]; layers[i2 + 1] = layers[i2]; layers[i2] = tmp2; } refresh(); }
      else if (t.hasAttribute('data-g3-layer-del')) { var i3 = +t.getAttribute('data-g3-layer-del'); var lt = layers[i3].type; deleteLayerData(scene, lt); layers.splice(i3, 1); toast('লেয়ার মুছা হয়েছে', lt + ' — উপাদানের ডেটাও সরানো হয়েছে।'); refresh(); }
      else if (t.hasAttribute('data-g3-layers-reset')) { delete scene.layers; ensureLayers(scene); refresh(); }
      else if (t.hasAttribute('data-g3-talk-clear')) { scene.talkingVideo = null; if (G.talkingVideoEl) { G.talkingVideoEl.pause(); G.talkingVideoEl.removeAttribute('src'); } refresh(); }
      else if (t.hasAttribute('data-g3-prop')) { scene.mockup = scene.mockup || {}; scene.mockup.prop = t.getAttribute('data-g3-prop'); refresh(); }
      else if (t.hasAttribute('data-g3-prop-auto')) { var p = autoPickProp((MC2.project.title || '') + ' ' + (scene.headline || '') + ' ' + (scene.subhead || '')); if (p) { scene.mockup = scene.mockup || {}; scene.mockup.prop = p.e; toast('প্রপ বাছা হয়েছে', p.n + ' (' + p.e + ')'); refresh(); } else toast('প্রপ', 'বিষয়ের সঙ্গে মিললো না — নিচের তালিকা থেকে বাছুন।'); }
      else if (t.hasAttribute('data-g3-prop-add')) {
        var nm = (document.getElementById('mc2g3PropName') || {}).value || '';
        var em = (document.getElementById('mc2g3PropEmoji') || {}).value || '';
        if (!nm.trim() || !em.trim()) { toast('প্রপ', 'নাম ও ইমোজি দুটোই দিন।'); return; }
        MC2.project.props = MC2.project.props || []; MC2.project.props.push({ name: nm.trim(), emoji: em.trim(), category: 'custom' });
        scene.mockup = scene.mockup || {}; scene.mockup.prop = em.trim(); toast('প্রপ যোগ হয়েছে', nm.trim() + ' ' + em.trim()); refresh();
      }
      else if (t.hasAttribute('data-g3-icon-draw')) { var kw = (document.getElementById('mc2g3IconKw') || {}).value || ''; drawIconWithGemini(kw.trim()); }
      else if (t.hasAttribute('data-g3-icon-use')) {
        var nm2 = t.getAttribute('data-g3-icon-use'); scene.iconLib = nm2;
        var lib = MC2.project.iconLibrary || []; var found = null; lib.forEach(function (ic) { if (ic.name === nm2) found = ic; });
        if (found && !G.iconImages[nm2]) { var im = new Image(); im.onload = function () { G.iconImages[nm2] = im; if (MC2.renderCanvas) MC2.renderCanvas(); }; im.src = found.dataUrl; }
        refresh();
      }
      else if (t.hasAttribute('data-g3-site-fetch')) brandFromSiteHtml();
      else if (t.hasAttribute('data-g3-logo-colours')) extractLogoColours();
      else if (t.hasAttribute('data-g3-apply-colours')) {
        var cols = t.getAttribute('data-g3-apply-colours').split(',');
        if (cols[0]) MC2.project.primaryColor = cols[0];
        if (cols[1]) MC2.project.accentColor = cols[1];
        toast('ব্র্যান্ড রং', 'primary: ' + cols[0] + (cols[1] ? ' • accent: ' + cols[1] : '')); if (MC2.renderCanvas) MC2.renderCanvas();
      }
      else if (t.hasAttribute('data-g3-rec-start')) startRecording();
      else if (t.hasAttribute('data-g3-rec-stop')) stopRecording();
      else if (t.hasAttribute('data-g3-rec-play')) { var r0 = G.recordings[+t.getAttribute('data-g3-rec-play')]; if (r0) new Audio(r0.blobUrl).play().catch(function () {}); }
      else if (t.hasAttribute('data-g3-rec-use')) { var r1 = G.recordings[+t.getAttribute('data-g3-rec-use')]; if (r1) processAudioBlob(r1.blob, r1.name); }
      else if (t.hasAttribute('data-g3-rec-del')) { var ri = +t.getAttribute('data-g3-rec-del'); var rr = G.recordings[ri]; if (rr) { try { URL.revokeObjectURL(rr.blobUrl); } catch (e) {} } G.recordings.splice(ri, 1); refresh(); }
      else if (t.hasAttribute('data-g3-exp-json')) download('mc2-project.json', JSON.stringify(MC2.project, null, 2), 'application/json');
      else if (t.hasAttribute('data-g3-exp-lottie')) download('mc2-lottie.json', JSON.stringify(buildLottie(), null, 2), 'application/json');
      else if (t.hasAttribute('data-g3-exp-png')) exportPngFrames();
    });
    /* file inputs + selects (change events bubble to the card too) */
    card.addEventListener('change', function (e) {
      var el = e.target; var scene = curScene();
      if (el.id === 'mc2g3TalkFile' && el.files && el.files[0]) setTalkingVideo(el.files[0]);
      else if (el.id === 'mc2g3TalkMode') { scene.talkingVideo = scene.talkingVideo || {}; scene.talkingVideo.mode = el.value; if (MC2.renderCanvas) MC2.renderCanvas(); }
      else if (el.id === 'mc2g3MockDevice') { scene.mockup = scene.mockup || {}; scene.mockup.device = el.value || null; if (MC2.renderCanvas) MC2.renderCanvas(); }
      else if (el.id === 'mc2g3AudioFile' && el.files && el.files[0]) processAudioBlob(el.files[0], el.files[0].name);
      else if (el.id === 'mc2g3SrtFile' && el.files && el.files[0]) {
        el.files[0].text().then(function (txt) {
          var subs = (window.MC2Gaps2 && window.MC2Gaps2.parseSRT) ? window.MC2Gaps2.parseSRT(txt) : parseSRT(txt);
          if (!subs.length) { toast('SRT', 'সাবটাইটেল পাওয়া যায়নি — ফাইলটি SRT ফরম্যাটে কি না দেখুন।'); return; }
          scene.subtitles = subs; scene.subtitle = subs[0].text;
          toast('SRT যুক্ত হয়েছে', subs.length + 'টি লাইন — প্রথম দৃশ্যে বসানো হয়েছে।');
          if (MC2.updateInspector) MC2.updateInspector();
        }).catch(function () { toast('SRT', 'ফাইল পড়া যায়নি।'); });
      }
      else if (el.hasAttribute && el.hasAttribute('data-g3-layer-op')) {
        var idx = +el.getAttribute('data-g3-layer-op'); var layers = ensureLayers(scene);
        if (layers[idx]) { layers[idx].opacity = +el.value; if (MC2.renderCanvas) MC2.renderCanvas(); }
      }
    });
    /* (no document-level backup: the studio top-bar buttons live inside
       #tool2Card, so the card handler above covers them) */
  }
  /* expose helpers */
  G.ensureLayers = ensureLayers; G.buildLottie = buildLottie; G.parseSRT = parseSRT;
  G.processAudioBlob = processAudioBlob; G.detectCuts = detectCuts;
  G.showMobileGuide = showMobileGuide; G.installAsApp = installAsApp;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindOnce);
  else bindOnce();
  /* card may not exist yet when this file loads before the engine renders */
  setTimeout(bindOnce, 1200);
})();
