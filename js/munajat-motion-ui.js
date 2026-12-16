/* Munajat shared motion UI — scroll-reveal for all web apps (2026-12-16).
   Blocks/cards animate in as the user scrolls to them — BOTH directions:
   scrolling down they slide up from below, scrolling back up they slide
   down from above, and the animation replays every time a block fully
   leaves the screen and comes back (user request 2026-12-16 22:29).
   Safety: hidden state is added by this script only (no-JS = content visible);
   a block is reset only after it is fully out of view (80px hysteresis),
   never while it contains keyboard focus; editor stage / canvas / timeline /
   modal internals are never animated; prefers-reduced-motion reveals
   instantly with no replay hiding; focusin reveals instantly. */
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
    '.sec', '[class*="-sec"]', '[class*="section"]',
    '.feat', '[class*="-feat"]', '.stat', '.step', '[class*="-step"]',
    '.listrow', '[class*="list-row"]', '.home-quick', '.option-col',
    '.dropzone', '.empty', '.note', '.hint-box', '.page-head',
    'main > *', '.app-main-content > *', '.wrap > *', '.container > *',
    '[data-reveal]'
  ].join(',');

  var EXCLUDE_ANCESTOR = 'aside, nav, header, footer, [class*="sidebar"],' +
    '[class*="modal"], [class*="dialog"], [class*="toast"], [class*="drawer"],' +
    '[class*="timeline"], [class*="stage"], [class*="toolbar"], [role="dialog"]';
  var EXCLUDE_SELF = '[class*="stage"], [class*="timeline"], [class*="canvas"],' +
    '[class*="modal"], [class*="toast"], [class*="sidebar"], [data-no-reveal]';

  var PENDING = 'mj-reveal-pending';       /* enters from below (scroll down) */
  var PENDING_UP = 'mj-reveal-pending-up'; /* enters from above (scroll up)   */

  /* Reveal observer: fires when a block is meaningfully in view.
     Reset observer: root expanded by 80px, so "not intersecting" means the
     block is FULLY out of view plus hysteresis — partially visible blocks
     are never hidden while being read or clicked. Elements stay observed
     by both, so the animation replays on every re-entry, either direction. */
  var revealIO = null, resetIO = null;
  if (!reduced && 'IntersectionObserver' in window) {
    revealIO = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        /* small stagger for blocks entering together, capped */
        e.target.style.transitionDelay = Math.min(n, 6) * 60 + 'ms';
        n++;
        reveal(e.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });

    resetIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) return;
        reset(e.target, e.boundingClientRect);
      });
    }, { threshold: 0, rootMargin: '80px 0px 80px 0px' });
  }

  function reveal(el) {
    el.classList.remove(PENDING);
    el.classList.remove(PENDING_UP);
    el.classList.add('mj-revealed');
  }

  function reset(el, rect) {
    if (!el.classList.contains('mj-revealed')) return;
    /* Never hide a block the user is interacting with via keyboard. */
    if (document.activeElement && el.contains(document.activeElement)) return;
    rect = rect || el.getBoundingClientRect();
    el.classList.remove('mj-revealed');
    el.style.transitionDelay = '0ms';
    /* Exited through the top -> it will re-enter from the top when the user
       scrolls back up, so park it above. Exited through the bottom -> park
       it below for the next scroll down. Reset happens off-screen, so the
       snap to the parked state is never seen. */
    if (rect.bottom <= 0) el.classList.add(PENDING_UP);
    else el.classList.add(PENDING);
  }

  function eligible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.classList.contains('mj-revealed') ||
        el.classList.contains(PENDING) ||
        el.classList.contains(PENDING_UP)) return false;
    if (el.matches && el.matches(EXCLUDE_SELF)) return false;
    if (el.closest && el.closest(EXCLUDE_ANCESTOR)) return false;
    /* Never move an editor surface: skip big containers holding canvas/iframe */
    if (el.querySelector && el.querySelector('canvas, iframe') &&
        el.getBoundingClientRect().height > 320) return false;
    var r = el.getBoundingClientRect();
    if (r.height < 18 || r.width < 32) return false;      /* tiny chips/badges */
    if (r.height > window.innerHeight * 1.6) return false; /* huge wrappers */
    /* skip nested duplicates: ancestor already animating covers this one */
    var p = el.parentElement;
    while (p) {
      if (p.classList && (p.classList.contains(PENDING) ||
          p.classList.contains(PENDING_UP) ||
          p.classList.contains('mj-revealed'))) return false;
      p = p.parentElement;
    }
    return true;
  }

  function scan(root) {
    var list;
    try { list = (root || document).querySelectorAll(SELECTORS); }
    catch (e) { return; }
    list.forEach(function (el) {
      if (!eligible(el)) return;
      if (!revealIO) { el.classList.add('mj-revealed'); return; }
      /* Park on the side it will enter from: blocks above the viewport
         (already scrolled past) enter from the top on scroll-up. */
      var r = el.getBoundingClientRect();
      el.classList.add(r.bottom <= 0 ? PENDING_UP : PENDING);
      revealIO.observe(el);
      resetIO.observe(el);
      /* already in view -> revealIO fires immediately; safety net below */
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
        e.target.closest('.' + PENDING + ', .' + PENDING_UP);
      if (el) reveal(el);
    });
    /* Safety net: nothing in view may stay invisible (e.g. hidden tab
       panels, observer quirks). Only touches blocks actually on screen,
       so off-screen parked blocks still replay when scrolled to. */
    setInterval(function () {
      document.querySelectorAll('.' + PENDING + ', .' + PENDING_UP)
        .forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0 &&
              r.height > 0) reveal(el);
        });
    }, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
