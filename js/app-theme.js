/* Munajat app theme (Phase 30) — shared by index.html and every subpage,
   following the js/app-font-size.js pattern (Phase 29).
   Light (default) / dark, persisted in localStorage 'munajat_app_theme',
   applied to <html data-app-theme> immediately in <head> so there is no
   flash of the wrong theme. Legacy index picker values ('munajat_theme':
   midnight/oled/cyberpunk/emerald/slate) are mapped slate→light, else
   dark, and kept in sync (body.theme-slate class + munajat_theme) so the
   older index rules stay coherent. A toggle button is injected into the
   sidebar footer (or landing topbar) plus a fixed pill on narrow screens
   where the sidebar stacks above the content. */
(function () {
  'use strict';
  var KEY = 'munajat_app_theme', LEGACY_KEY = 'munajat_theme';
  function saved() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'light' || v === 'dark') return v;
      var legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) return legacy === 'slate' ? 'light' : 'dark';
    } catch (e) {}
    return 'light';
  }
  var current = saved();
  /* Early apply — runs in <head>, before <body> exists. */
  document.documentElement.setAttribute('data-app-theme', current);

  function syncLegacy(mode) {
    try { localStorage.setItem(LEGACY_KEY, mode === 'light' ? 'slate' : 'midnight'); } catch (e) {}
    if (document.body) {
      document.body.classList.remove('theme-oled', 'theme-cyberpunk', 'theme-emerald', 'theme-slate');
      if (mode === 'light') document.body.classList.add('theme-slate');
    }
    var btns = document.querySelectorAll('.theme-choice-btn');
    for (var i = 0; i < btns.length; i++) {
      var t = btns[i].getAttribute('data-theme');
      var on = (t === mode) || (mode === 'light' && t === 'slate') || (mode === 'dark' && t === 'midnight');
      btns[i].classList.toggle('active', !!on);
    }
  }
  function label(mode) {
    return mode === 'light' ? '🌙 গাঢ় থিম (Dark)' : '☀️ হালকা থিম (Light)';
  }
  function refreshToggles() {
    var els = document.querySelectorAll('.munajat-theme-toggle');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = label(current);
      els[i].setAttribute('aria-pressed', current === 'dark' ? 'true' : 'false');
      els[i].title = current === 'light' ? 'গাঢ় (Dark) থিম চালু করুন' : 'হালকা (Light) থিম চালু করুন';
    }
  }
  function apply(mode, persist) {
    current = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-app-theme', current);
    if (persist !== false) {
      try { localStorage.setItem(KEY, current); } catch (e) {}
    }
    syncLegacy(current);
    refreshToggles();
    return current;
  }
  function toggle() { return apply(current === 'light' ? 'dark' : 'light'); }

  function makeToggle(extraClass) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'munajat-theme-toggle' + (extraClass ? ' ' + extraClass : '');
    b.setAttribute('aria-label', 'থিম বদলান / Toggle light-dark theme');
    b.addEventListener('click', toggle);
    return b;
  }
  function inject() {
    if (!document.body || document.querySelector('.munajat-theme-toggle')) { refreshToggles(); return; }
    var footer = document.querySelector('.sidebar-footer');
    var topbar = document.querySelector('.topbar');
    if (footer) footer.insertBefore(makeToggle(''), footer.firstChild);
    else if (topbar) topbar.appendChild(makeToggle(''));
    /* Narrow screens: sidebar stacks above content, so also offer a
       fixed pill (CSS shows it only ≤960px). */
    document.body.appendChild(makeToggle('munajat-theme-toggle-fixed'));
    apply(current, false);
  }
  if (document.body) inject();
  else document.addEventListener('DOMContentLoaded', inject);
  /* Keep tabs/pages in sync when the theme changes elsewhere. */
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark')) apply(e.newValue, false);
  });
  window.MunajatTheme = { apply: apply, toggle: toggle, current: function () { return current; } };
})();
