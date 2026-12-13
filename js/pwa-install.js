/* Munajat PWA install + service worker registration (Phase 31).
   Loaded early in <head> on index.html so the beforeinstallprompt event
   is captured before Motion Creator 2's gaps3 module (which also listens
   for it) — both keep a reference to the SAME event object, and
   promptInstall() clears both references after use so neither side can
   prompt a consumed event twice. Service worker registration is web-only:
   https origins except localhost / Capacitor (Android WebView) / file:. */
(function () {
  'use strict';
  /* Capture now: document.currentScript is null by window-load time,
     when registerSW() runs (QA Phase 31). */
  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
  var deferredPrompt = null;
  var installed = false;
  var listeners = [];

  function isStandalone() {
    try {
      return window.matchMedia('(display-mode: standalone)').matches
        || window.matchMedia('(display-mode: fullscreen)').matches
        || window.matchMedia('(display-mode: minimal-ui)').matches
        || window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  if (isStandalone()) installed = true;

  function notify() {
    var state = api.state();
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
  }
  function clearPrompt() {
    var ev = deferredPrompt;
    deferredPrompt = null;
    /* Keep MC2 gaps3 in sync: it stored the same event object. */
    try {
      var mc2 = window.MagicMotionStudio || window.MotionCreator2;
      if (mc2 && mc2.gaps3 && mc2.gaps3.installPrompt === ev) mc2.gaps3.installPrompt = null;
    } catch (e) {}
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    notify();
  });
  window.addEventListener('appinstalled', function () {
    installed = true;
    clearPrompt();
    notify();
  });

  var api = {
    state: function () {
      return {
        canInstall: !!deferredPrompt,
        installed: installed || isStandalone(),
        standalone: isStandalone()
      };
    },
    canInstall: function () { return !!deferredPrompt; },
    isInstalled: function () { return installed || isStandalone(); },
    onChange: function (fn) {
      if (typeof fn === 'function') { listeners.push(fn); fn(api.state()); }
    },
    /* Returns a Promise of {outcome: 'accepted'|'dismissed'|'unavailable'|'error'}.
       Never throws; a consumed/expired event resolves 'unavailable'. */
    promptInstall: function () {
      if (api.isInstalled()) return Promise.resolve({ outcome: 'installed' });
      var ev = deferredPrompt;
      if (!ev) return Promise.resolve({ outcome: 'unavailable' });
      clearPrompt();
      var shown;
      try { shown = ev.prompt(); } catch (e) { notify(); return Promise.resolve({ outcome: 'unavailable' }); }
      var choice = (shown && typeof shown.then === 'function')
        ? shown.then(function () { return ev.userChoice; })
        : Promise.resolve(ev.userChoice);
      return choice.then(function (c) {
        if (c && c.outcome === 'accepted') installed = true;
        notify();
        return { outcome: (c && c.outcome) || 'dismissed' };
      }).catch(function () {
        notify();
        return { outcome: 'error' };
      });
    }
  };
  window.MunajatPWA = api;

  /* ── Service worker (offline home shell) — https web only ── */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var loc = window.location;
    if (loc.protocol !== 'https:') return;                 /* file:/http desktop: no SW */
    if (loc.hostname === 'localhost' || loc.hostname === '127.0.0.1') return;
    if (window.Capacitor) return;                          /* Android app shell */
    var swUrl = 'sw.js';
    try {
      if (SCRIPT_SRC) swUrl = new URL('../sw.js', SCRIPT_SRC).href;
    } catch (e) {}
    navigator.serviceWorker.register(swUrl).catch(function () { /* offline shell is best-effort */ });
  }
  if (document.readyState === 'complete') registerSW();
  else window.addEventListener('load', registerSW);
})();
