/* Munajat shared motion UI — scroll-reveal for all web apps (2026-12-16).
   Blocks/cards animate in as the user scrolls down to them.
   Safety: hidden state is added by this script only (no-JS = content visible);
   editor stage / canvas / timeline / modal internals are never animated;
   prefers-reduced-motion reveals instantly; focusin reveals instantly. */
(function () {
  'use strict';
  if (window.__munajatMotionUI) return;
  window.__munajatMotionUI = true;

  var reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SELECTORS = [
    'section', 'article',
    '.card', '[class*="-card"]', '[class*="card-"]',
    '.panel', '[class*="-panel"]',
    '.block', '[class*="-block"]',
    '.tile', '[class*="-tile"]',
    '.box', '[class*="-box"]',
    '[data-reveal]'
  ].join(',');

  var EXCLUDE_ANCESTOR = 'aside, nav, header, footer, [class*="sidebar"],' +
    '[class*="modal"], [class*="dialog"], [class*="toast"], [class*="drawer"],' +
    '[class*="timeline"], [class*="stage"], [class*="toolbar"], [role="dialog"]';
  var EXCLUDE_SELF = '[class*="stage"], [class*="timeline"], [class*="canvas"],' +
    '[class*="modal"], [class*="toast"], [class*="sidebar"], [data-no-reveal]';

  var io = null;
  if (!reduced && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) reveal(e.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
  }

  function reveal(el) {
    if (io) io.unobserve(el);
    el.classList.remove('mj-reveal-pending');
    el.classList.add('mj-revealed');
  }

  function eligible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.classList.contains('mj-revealed') ||
        el.classList.contains('mj-reveal-pending')) return false;
    if (el.matches && el.matches(EXCLUDE_SELF)) return false;
    if (el.closest && el.closest(EXCLUDE_ANCESTOR)) return false;
    /* Never move an editor surface: skip big containers holding canvas/iframe */
    if (el.querySelector && el.querySelector('canvas, iframe') &&
        el.getBoundingClientRect().height > 320) return false;
    var r = el.getBoundingClientRect();
    if (r.height < 24 || r.width < 40) return false;      /* tiny chips/badges */
    if (r.height > window.innerHeight * 1.6) return false; /* huge wrappers */
    /* skip nested duplicates: ancestor already animating covers this one */
    var p = el.parentElement;
    while (p) {
      if (p.classList && (p.classList.contains('mj-reveal-pending') ||
          p.classList.contains('mj-revealed'))) return false;
      p = p.parentElement;
    }
    return true;
  }

  function scan(root) {
    var list;
    try { list = (root || document).querySelectorAll(SELECTORS); }
    catch (e) { return; }
    var i = 0;
    list.forEach(function (el) {
      if (!eligible(el)) return;
      if (!io) { el.classList.add('mj-revealed'); return; }
      /* small stagger for items entering together, capped */
      el.style.transitionDelay = Math.min(i % 6, 5) * 60 + 'ms';
      i++;
      el.classList.add('mj-reveal-pending');
      io.observe(el);
      /* already in view -> IO fires immediately; safety net below */
    });
  }

  function init() {
    scan(document);
    /* Dynamically added content (tabs, grids, projects) */
    if ('MutationObserver' in window && document.body) {
      var pending = false;
      new MutationObserver(function () {
        if (pending) return;
        pending = true;
        setTimeout(function () { pending = false; scan(document); }, 350);
      }).observe(document.body, { childList: true, subtree: true });
    }
    /* Accessibility: keyboard focus inside a pending block reveals it now */
    document.addEventListener('focusin', function (e) {
      var el = e.target && e.target.closest &&
        e.target.closest('.mj-reveal-pending');
      if (el) reveal(el);
    });
    /* Safety net: nothing may stay invisible (e.g. hidden tab panels) */
    setTimeout(function () {
      document.querySelectorAll('.mj-reveal-pending').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) reveal(el);
      });
    }, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
