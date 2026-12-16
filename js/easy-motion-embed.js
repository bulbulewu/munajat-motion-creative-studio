/* Munajat Easy Motion — embedded mode for Magic Studio / MotionZ Pro.
   When a page is opened inside the Munajat Easy Motion shell
   (?embed=easy-motion), hide the mother sidebar so the combined app
   feels like one app and there is no double sidebar. Standalone
   visits (no embed param) are completely unaffected. */
(function () {
  'use strict';
  var embedded = false;
  try {
    embedded = new URLSearchParams(window.location.search).get('embed') === 'easy-motion'
      || window.self !== window.top;
  } catch (e) { embedded = false; }
  if (!embedded) return;
  function apply() {
    if (!document.body) return;
    document.body.classList.add('sidebar-collapsed', 'easy-motion-embedded');
    var st = document.createElement('style');
    st.textContent =
      'body.easy-motion-embedded #btnExpandSidebar{display:none !important}' +
      'body.easy-motion-embedded .app-main-content{padding-left:16px !important;padding-right:16px !important;max-width:100% !important;width:100% !important}' +
      'body.easy-motion-embedded .mm-bg-anim{display:none !important}';
    document.head.appendChild(st);
  }
  if (document.body) apply();
  else document.addEventListener('DOMContentLoaded', apply);
  window.MunajatEasyMotionEmbedded = true;
})();
