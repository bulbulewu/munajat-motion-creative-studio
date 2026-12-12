/* Munajat app font size (Phase 29) — shared by index.html and every
   subpage so the Settings choice (localStorage 'munajat_app_font_size',
   default 14, range 12–20) applies everywhere, not only on the home page.
   How it scales: almost every size in these pages is a fixed px value
   (including inline styles), so root font-size alone would resize
   nothing. body zoom scales ALL rendered text/layout proportionally in
   Chrome/Edge; root + body font-size and the CSS variables are set as
   well so rem/inherited text follows and computed sizes reflect the
   setting. Default 14 → zoom 1 (no visual change). */
(function () {
  'use strict';
  var DEFAULT = 14, MIN = 12, MAX = 20, KEY = 'munajat_app_font_size';
  function clamp(px) {
    var n = parseInt(px, 10);
    if (!n) n = DEFAULT;
    return Math.min(MAX, Math.max(MIN, n));
  }
  function apply(px, persist) {
    var size = clamp(px);
    if (persist !== false) {
      try { localStorage.setItem(KEY, String(size)); } catch (e) {}
    }
    var root = document.documentElement;
    root.style.fontSize = size + 'px';
    root.style.setProperty('--app-font-size', size + 'px');
    root.style.setProperty('--app-font-scale', String(size / DEFAULT));
    if (document.body) {
      document.body.style.zoom = String(size / DEFAULT);
      document.body.style.fontSize = size + 'px';
    }
    return size;
  }
  function saved() {
    try { return clamp(localStorage.getItem(KEY)); } catch (e) { return DEFAULT; }
  }
  function init() { apply(saved(), false); }
  if (document.body) init();
  else document.addEventListener('DOMContentLoaded', init);
  /* Apply the root size immediately (before body exists) to avoid a flash. */
  try {
    document.documentElement.style.fontSize = saved() + 'px';
    document.documentElement.style.setProperty('--app-font-size', saved() + 'px');
    document.documentElement.style.setProperty('--app-font-scale', String(saved() / DEFAULT));
  } catch (e) {}
  window.MunajatFontSize = { apply: apply, saved: saved, DEFAULT: DEFAULT, MIN: MIN, MAX: MAX };
})();
