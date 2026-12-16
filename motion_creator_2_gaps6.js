/**
 * Motion Creator 2 — Phase 6 gaps (gaps6)
 * ============================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> gaps2 -> gaps3 -> gaps4 -> gaps5 -> gaps6 (this file).
 *
 * Items built here (all original code, written for this project):
 *  1. Look & Theme Search — a live search box in the MC2 style picker
 *     (filters the 268 styles by name / description / category as you
 *     type) + a "★ আমার Look" tab that lists the user's own saved
 *     custom Looks (G2's own-JSON format). No third-party brand,
 *     name, artwork or code is copied.
 *  2. Web update notice — CHECK ONLY. The page fetches the site's own
 *     version.json and compares it with the built-in version; if they
 *     differ it shows a small Bangla "নতুন ভার্সন এসেছে — পেজটি
 *     রিফ্রেশ করুন" notice. Nothing is downloaded or installed.
 *     Offline / fetch failure = silent (no error spam).
 *
 * Free tier / BYOK only. No secret is stored in this file.
 */

/* ── Pure helpers (also unit-tested in Node) ───────────────────────────── */
function mmvsParseVersion(v) {
  var m = String(v == null ? '' : v).trim().match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!m) return null;
  return [parseInt(m[1], 10) || 0, parseInt(m[2] || '0', 10) || 0, parseInt(m[3] || '0', 10) || 0];
}
function mmvsIsNewer(remote, local) {
  var r = mmvsParseVersion(remote), l = mmvsParseVersion(local);
  if (!r || !l) return false;
  for (var i = 0; i < 3; i++) {
    if (r[i] > l[i]) return true;
    if (r[i] < l[i]) return false;
  }
  return false;
}
/* Does one style template match a search query? (name / desc / category) */
function mmvsStyleMatches(tpl, query) {
  var q = String(query == null ? '' : query).trim().toLowerCase();
  if (!q) return true;
  var hay = [
    tpl.name || '', tpl.desc || '', tpl.category || '',
    (mmvsStyleMatches._catLabels && mmvsStyleMatches._catLabels[tpl.category]) || ''
  ].join(' ').toLowerCase();
  return hay.indexOf(q) !== -1;
}
mmvsStyleMatches._catLabels = {
  all: 'সব', promo: 'Kinetic Promo', saas: 'Tech SaaS', retro: 'Retro Vintage',
  handcrafted: 'Handcrafted', elegant: 'Elegant Luxury', social: 'Modern Social',
  explainer: 'Explainer Corp', spatial3d: '3D Spatial', news: 'News খবর',
  education: 'Education শিক্ষা', islamic: 'Islamic Festival', bdads: 'BD Ad Styles',
  travel: 'Travel Nature', story: 'Story Mystery', cartoon: 'Cartoon',
  professional: 'Professional', layout: 'Layout Systems', ui: 'UI Motion'
};
if (typeof window !== 'undefined') {
  window.MMVSVersionCheck = { isNewer: mmvsIsNewer, builtIn: 'v1.1.11', styleMatches: mmvsStyleMatches };
}

/* ========================================================================
 * ITEM 2 — Web update notice (CHECK ONLY, no download / install)
 * ====================================================================== */
(function () {
  'use strict';
  var BUILT_IN = 'v1.1.11';
  var VERSION_URL = 'version.json';

  function showBanner(remoteVer) {
    try {
      if (document.getElementById('mmvsUpdateBanner')) return;
      var bar = document.createElement('div');
      bar.id = 'mmvsUpdateBanner';
      bar.setAttribute('style', 'position:relative;z-index:9998;background:#78350f;color:#fde68a;font:12.5px/1.4 system-ui,sans-serif;padding:4px 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;border-bottom:1px solid #92400e');
      bar.innerHTML = '🔄 <b>নতুন ভার্সন এসেছে (' + remoteVer + ')</b> — পেজটি রিফ্রেশ করুন। '
        + '<button type="button" id="mmvsUpdateRefresh" style="margin-left:8px;background:#f59e0b;color:#451a03;border:none;border-radius:6px;padding:2px 12px;font-weight:700;cursor:pointer">↻ রিফ্রেশ করুন</button>'
        + ' <button type="button" id="mmvsUpdateDismiss" style="margin-left:4px;background:transparent;border:1px solid #fbbf24;color:#fde68a;border-radius:6px;padding:1px 8px;cursor:pointer">✕</button>';
      var anchor = document.getElementById('webScopeNotice');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor.nextSibling);
      else if (document.body) document.body.insertBefore(bar, document.body.firstChild);
      var rb = document.getElementById('mmvsUpdateRefresh');
      if (rb) rb.onclick = function () { location.reload(); };
      var db = document.getElementById('mmvsUpdateDismiss');
      if (db) db.onclick = function () { bar.remove(); };
    } catch (e) { /* never break the page over a notice */ }
  }

  function check() {
    try {
      if (typeof fetch !== 'function') return;
      var ctl = null, timer = null;
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 8000);
      }
      var opts = { cache: 'no-store' };
      if (ctl) opts.signal = ctl.signal;
      fetch(VERSION_URL, opts).then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r || !r.ok) return null;
        return r.json();
      }).then(function (d) {
        if (d && d.version && mmvsIsNewer(d.version, BUILT_IN)) showBanner(String(d.version));
      }).catch(function () { /* offline / same version — silent, no error spam */ });
    } catch (e) { /* silent */ }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check);
    else check();
  }
})();

/* ========================================================================
 * ITEM 1 — Look & Theme Search + ★ আমার Look tab (Motion Creator 2)
 * ====================================================================== */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── state (all new state lives under MC2.gaps6) ─────────────────────── */
  MC2.gaps6 = MC2.gaps6 || {};
  var G = MC2.gaps6;
  G._query = G._query || '';
  G._myLooksOpen = !!G._myLooksOpen;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ── My Looks panel HTML (G2 custom Looks, own JSON format) ─────────── */
  function myLooksPanelHtml() {
    var looks = (MC2.project && MC2.project.customLooks) || [];
    var head = '<div class="mc2g6-title">★ আমার Look — নিজের সংরক্ষিত Look</div>';
    if (!looks.length) {
      return head
        + '<div class="mc2g6-note">এখনো কোনো নিজের Look সেভ করা হয়নি।</div>'
        + '<div class="mc2g6-note">Design ট্যাবের নিচে “🎬 নিজের Look (ভিডিও থেকে)” থেকে যেকোনো ভিডিও দিয়ে নিজের Look বানান — অথবা সেখানে Look JSON ইমপোর্ট করুন। বানানো Look এখানে দেখা যাবে।</div>';
    }
    var items = looks.map(function (lk, i) {
      return '<div data-g6-look-item style="display:flex;align-items:center;gap:8px;border-bottom:1px solid #1e293b;padding:7px 0">'
        + '<span style="width:26px;height:26px;border-radius:50%;flex:none;background:' + esc(lk.bg || '#334155') + ';border:2px solid ' + esc(lk.accent || '#eab308') + '"></span>'
        + '<span style="flex:1;min-width:0"><b>' + esc(lk.name) + '</b><br><span style="color:#94a3b8;font-size:11px">' + esc(lk.bg || '') + ' • ' + esc(lk.accent || '') + ' • গতি ' + esc(lk.speed || '') + '</span></span>'
        + '<button type="button" class="mm-opt-btn" data-g2-look-apply="' + i + '" style="padding:5px 10px">প্রয়োগ</button>'
        + '<button type="button" class="mm-opt-btn" data-g2-look-del="' + i + '" style="padding:5px 10px">🗑</button>'
        + '</div>';
    }).join('');
    return head + items
      + '<div class="mc2g6-note">“প্রয়োগ” চাপলে Look-এর রং বর্তমান দৃশ্যে বসবে। এক্সপোর্ট / ইমপোর্ট করতে নিচে “🎬 নিজের Look (ভিডিও থেকে)” দেখুন।</div>';
  }

  /* ── Combined filter: active category pill AND search query ─────────── */
  function applyG6Filter() {
    try {
      var grid = $('mmDrawerTemplateGrid');
      var q = (G._query || '').trim().toLowerCase();
      var shown = 0;
      if (grid) {
        var pill = document.querySelector('[data-drawer-cat].active');
        var cat = pill ? pill.getAttribute('data-drawer-cat') : 'all';
        grid.querySelectorAll('.mm-template-card').forEach(function (c) {
          var okCat = (cat === 'all' || c.getAttribute('data-category') === cat);
          var tpl = {
            name: (c.querySelector('.mm-thumb-title') || {}).textContent || '',
            desc: (c.querySelector('.mm-thumb-sub') || {}).textContent || '',
            category: c.getAttribute('data-category') || ''
          };
          var okQ = mmvsStyleMatches(tpl, q);
          c.style.display = (okCat && okQ) ? 'flex' : 'none';
          if (okCat && okQ) shown++;
        });
      }
      var panel = $('mmG6MyLooksPanel');
      var shownL = 0, totalL = 0;
      if (panel) {
        panel.querySelectorAll('[data-g6-look-item]').forEach(function (it) {
          totalL++;
          var ok = !q || (it.textContent || '').toLowerCase().indexOf(q) !== -1;
          it.style.display = ok ? '' : 'none';
          if (ok) shownL++;
        });
      }
      var noRes = $('mmG6NoResults');
      if (noRes) {
        var nothing = G._myLooksOpen
          ? (totalL > 0 && shownL === 0)
          : (grid && shown === 0);
        noRes.style.display = nothing ? 'block' : 'none';
      }
    } catch (e) { /* never break the drawer over a filter */ }
  }

  function refreshDrawer() {
    if (typeof MC2.switchDock === 'function') {
      try { MC2.switchDock(MC2.dockTab); } catch (e) {}
    }
  }

  /* ── renderDesignSubTabContent wrapper: search + tabs (sub 'style') ─── */
  wrap('renderDesignSubTabContent', function (orig, args) {
    var sub = args[0];
    var html = orig.apply(this, args);
    try {
      if (sub === 'style') {
        var looks = (MC2.project && MC2.project.customLooks) || [];
        var q = esc(G._query || '');
        var searchBar = ''
          + '<div style="margin:2px 0 10px">'
          + '<input type="text" id="mmG6StyleSearch" class="mm-input" placeholder="🔎 Look / থিম খুঁজুন — নাম, ধরন বা ক্যাটাগরি লিখুন…" value="' + q + '" autocomplete="off" />'
          + '<div style="display:flex;gap:6px;margin-top:8px">'
          + '<button type="button" class="mm-pill' + (G._myLooksOpen ? '' : ' active') + '" data-g6-tab="styles">🎬 সব স্টাইল</button>'
          + '<button type="button" class="mm-pill' + (G._myLooksOpen ? ' active' : '') + '" data-g6-tab="mylooks">★ আমার Look (' + looks.length + ')</button>'
          + '</div>'
          + '<div id="mmG6NoResults" style="display:none;margin-top:8px;color:#fbbf24;font-size:12px">কোনো স্টাইল মেলেনি — অন্য শব্দ লিখে দেখুন।</div>'
          + '</div>'
          + '<div id="mmG6MyLooksPanel" style="display:' + (G._myLooksOpen ? 'block' : 'none') + ';margin-bottom:10px">'
          + myLooksPanelHtml()
          + '</div>';
        var marker = '<div class="mm-pill-row">';
        if (html.indexOf(marker) !== -1) {
          var pillRow = marker;
          if (G._myLooksOpen) pillRow = '<div class="mm-pill-row" style="display:none">';
          html = html.replace(marker, searchBar + pillRow);
        } else {
          html = searchBar + html;
        }
        if (G._myLooksOpen) {
          html = html.replace(
            '<div class="mm-template-grid" id="mmDrawerTemplateGrid">',
            '<div class="mm-template-grid" id="mmDrawerTemplateGrid" style="display:none">');
          /* Hide the G2 management section too while the tab is open —
             the panel above already shows the same Looks (Apply/Delete). */
          html = html.replace(
            '<div class="mc2g2-section"><div class="mc2g2-title">🎬 নিজের Look (ভিডিও থেকে)</div>',
            '<div class="mc2g2-section" style="display:none"><div class="mc2g2-title">🎬 নিজের Look (ভিডিও থেকে)</div>');
        }
        /* Fresh HTML resets card visibility (all = category 'all');
           re-apply the saved query / tab filter after the DOM updates. */
        setTimeout(applyG6Filter, 0);
      }
    } catch (e) {}
    return html;
  });

  /* ── Delegated listeners (document-level, bound once) ───────────────── */
  function onG6Click(e) {
    try {
      var t = e.target;
      var tabBtn = t.closest ? t.closest('[data-g6-tab]') : null;
      if (tabBtn) {
        G._myLooksOpen = (tabBtn.getAttribute('data-g6-tab') === 'mylooks');
        refreshDrawer();
        return;
      }
      /* Category pills: the engine's own handler runs first (target
         phase); re-apply the combined filter right after it. */
      var pill = t.closest ? t.closest('[data-drawer-cat]') : null;
      if (pill) setTimeout(applyG6Filter, 0);
    } catch (err) {}
  }
  function onG6Input(e) {
    try {
      var t = e.target;
      if (t && t.id === 'mmG6StyleSearch') {
        G._query = t.value || '';
        applyG6Filter();
      }
    } catch (err) {}
  }
  function bindDelegated() {
    if (MC2._gaps6Delegated) return;
    MC2._gaps6Delegated = true;
    document.addEventListener('click', onG6Click);
    document.addEventListener('input', onG6Input);
  }
  bindDelegated();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindDelegated);
  }
  setTimeout(bindDelegated, 500);

  /* Test hooks (used by the Node verification harness, harmless in browser). */
  window.MC2Gaps6 = { applyFilter: applyG6Filter, isNewer: mmvsIsNewer, styleMatches: mmvsStyleMatches };
})();
