/**
 * Motion Creator 2 — Phase 10 gaps (gaps10): Cartoon vs Ad first-screen fork (P4)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps9 -> gaps10 (this file).
 *
 * What it builds (all original code and copy, written for this project):
 *  1. A FIRST-SCREEN FORK on the MC2 wizard (new wizardStep 0, shown on
 *     a fresh load instead of the old step-1 form): one-click choice
 *     between "🎬 কার্টুন গল্প বানাব" and "🛍️ দোকানের অ্যাড বানাব".
 *  2. REAL FLOWS, no stubs. Cartoon opens the existing wizard step 1
 *     with the 2.5D type pre-selected, so the existing 4-genre picker
 *     (স্টোরি টাইম / কার্টুন গল্প / এক্সপ্লেনার / বাচ্চাদের) is right
 *     there. Ad opens the existing Product Ad Maker (gaps4, 6 steps)
 *     as a modal over the fork; closing it lands back on the fork.
 *  3. NOTHING REMOVED. The old step-1 form is still there (Cartoon
 *     leads to it; a "সব অপশন একসাথে দেখুন" link on the fork goes
 *     straight to it), and gaps4's "🛍️ প্রোডাক্ট অ্যাড বানান" box at
 *     the bottom of step 1 is untouched — the fork is an added front
 *     door, not a gate.
 *  4. OBVIOUS WAY BACK / SWITCHING TRACKS, three of them:
 *       - a "‹ কী বানাবেন? বদলান" bar at the top of wizard step 1
 *         returns to the fork;
 *       - the studio's "Back to wizard" button now returns to the
 *         fork (starting a new project shows the fork again);
 *       - closing the Ad Maker modal returns to the fork underneath.
 *
 * Notes / honest limits:
 *  - The fork only routes: it adds no new video types, no accounts,
 *    no paywall, and no branding or copy from any third-party app.
 *  - No true phoneme lip-sync anywhere in this program (out of scope).
 *
 * Free tier / BYOK only. No secret is stored in this file.
 * No branding, artwork, icon library, proprietary format, or code
 * from any third-party app is copied here.
 */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── state (all new state lives under MC2.gaps10) ─────────────────────── */
  MC2.gaps10 = MC2.gaps10 || {};
  var G = MC2.gaps10;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ======================================================================
   * ROUTES — the three fork actions. All three only call existing flows.
   * ==================================================================== */
  function goCartoon() {
    // Existing cartoon/story flow: wizard step 1 with the 2.5D type
    // pre-selected, so the 4-genre picker is visible immediately.
    MC2.selectedType = '2.5d';
    MC2.currentView = 'wizard';
    MC2.wizardStep = 1;
    MC2.updateView();
  }
  function goAd() {
    // Existing Product Ad Maker (gaps4, 6 steps). It opens as a modal
    // over the fork; closing it lands back on the fork. If it is ever
    // unavailable, fall back to wizard step 1 instead of stranding
    // the user on a dead screen.
    try {
      if (MC2.gaps4 && typeof MC2.gaps4.openAdMaker === 'function') {
        MC2.gaps4.openAdMaker();
        return true;
      }
    } catch (e) {}
    MC2.currentView = 'wizard';
    MC2.wizardStep = 1;
    MC2.updateView();
    return false;
  }
  function goFork() {
    MC2.currentView = 'wizard';
    MC2.wizardStep = 0;
    MC2.updateView();
  }
  function goAllOptions() {
    // The old first screen, exactly as it was (current type kept).
    MC2.currentView = 'wizard';
    MC2.wizardStep = 1;
    MC2.updateView();
  }

  /* ======================================================================
   * FORK HTML — wizardStep 0. Reuses the wizard's own classes
   * (.mm-wizard-container / .mm-box / .mm-opt-btn) so it looks like
   * the rest of the wizard. All copy is original, written for this app.
   * ==================================================================== */
  function forkHtml() {
    return ''
      + '<div class="mm-wizard-container" id="mc2g10Fork">'
      + '<div class="mm-wizard-header">'
      + '<div class="mm-wizard-title"><span>‹</span> <span>নতুন ভিডিও তৈরি করুন</span></div>'
      + '<div class="mm-step-badge">শুরু</div>'
      + '</div>'
      + '<div style="margin:6px 0 4px">'
      + '<div style="font-size:19px;font-weight:800;color:#f8fafc">কী বানাতে চান?</div>'
      + '<div style="font-size:13px;color:#94a3b8;margin-top:4px;line-height:1.6">একটা বেছে নিন — পরে যেকোনো সময় অন্যটায় যেতে পারবেন। দুটোই ফ্রি, কোনো অ্যাকাউন্ট বা পেমেন্ট লাগবে না।</div>'
      + '</div>'
      + '<div class="mm-grid-2col" style="margin-top:18px">'
      + '<div class="mm-box">'
      + '<button type="button" class="mm-opt-btn" id="mc2g10BtnCartoon" style="width:100%;min-height:170px;padding:22px 16px">'
      + '<span style="font-size:38px;line-height:1">🎬</span>'
      + '<div class="mm-opt-title" style="font-size:17px">কার্টুন গল্প বানাব</div>'
      + '<div class="mm-opt-desc" style="font-size:12px;line-height:1.6">চরিত্র, সংলাপ আর গল্প দিয়ে মজার কার্টুন ভিডিও — স্টোরি টাইম, এক্সপ্লেনার বা বাচ্চাদের গল্প</div>'
      + '</button>'
      + '</div>'
      + '<div class="mm-box">'
      + '<button type="button" class="mm-opt-btn" id="mc2g10BtnAd" style="width:100%;min-height:170px;padding:22px 16px">'
      + '<span style="font-size:38px;line-height:1">🛍️</span>'
      + '<div class="mm-opt-title" style="font-size:17px">দোকানের অ্যাড বানাব</div>'
      + '<div class="mm-opt-desc" style="font-size:12px;line-height:1.6">পণ্যের ছবি, দাম আর অফার দিয়ে দোকানের বিজ্ঞাপন — ৬ ধাপে, Claude ছাড়াই</div>'
      + '</button>'
      + '</div>'
      + '</div>'
      + '<div style="text-align:center;margin-top:20px">'
      + '<button type="button" id="mc2g10BtnAll" style="background:transparent;border:none;color:#38bdf8;font-size:13px;cursor:pointer;text-decoration:underline">আগের মতো সব অপশন একসাথে দেখুন →</button>'
      + '</div>'
      + '</div>';
  }

  /* Back-to-fork bar shown at the top of the old step-1 form. */
  function backBarHtml() {
    return ''
      + '<div id="mc2g10BackBar" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 12px;padding:10px 14px;background:#0f1523;border:1px solid #1e293b;border-radius:10px">'
      + '<button type="button" id="mc2g10BackToFork" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:700">‹ কী বানাবেন? বদলান</button>'
      + '<span style="font-size:12px;color:#94a3b8">এখন কার্টুন / গল্পের ফ্লোতে আছেন — দোকানের অ্যাড বানাতে চাইলে শুরুতে ফিরুন।</span>'
      + '</div>';
  }

  /* ======================================================================
   * WRAPPERS
   * ==================================================================== */

  /* renderWizardHtml: step 0 IS the fork (the original returns the
   * step-2 form for any step other than 1, so it must not be called
   * for step 0). Step 1 keeps the original HTML plus the back bar. */
  wrap('renderWizardHtml', function (orig, args) {
    if (MC2.wizardStep === 0) return forkHtml();
    var html = orig.apply(this, args);
    try {
      if (MC2.wizardStep === 1) html = backBarHtml() + html;
    } catch (e) {}
    return html;
  });

  /* bindWizardEvents: orig binds step 1 / step 2 controls (all guarded
   * by null checks, so calling it on the fork screen is harmless);
   * then bind the fork buttons / back bar when they exist. */
  wrap('bindWizardEvents', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var bCartoon = $('mc2g10BtnCartoon');
      if (bCartoon) bCartoon.onclick = function () { goCartoon(); };
      var bAd = $('mc2g10BtnAd');
      if (bAd) bAd.onclick = function () { goAd(); };
      var bAll = $('mc2g10BtnAll');
      if (bAll) bAll.onclick = function () { goAllOptions(); };
      var bBack = $('mc2g10BackToFork');
      if (bBack) bBack.onclick = function () { goFork(); };
    } catch (e) {}
    return r;
  });

  /* bindStudioEvents: the studio's "Back to wizard" button used to go
   * to wizardStep 1; starting a new project should now show the fork. */
  wrap('bindStudioEvents', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      var btnBack = $('mmBtnBackWizard');
      if (btnBack) btnBack.onclick = function () {
        MC2.currentView = 'wizard';
        MC2.wizardStep = 0;
        MC2.updateView();
      };
    } catch (e) {}
    return r;
  });

  /* First screen on a fresh load is the fork. This runs at script
   * parse time, before the DOMContentLoaded auto-init calls
   * updateView() for the first time. A restored project opens in the
   * studio view (currentView === 'studio'), so it is unaffected. */
  if (MC2.currentView === 'wizard' && MC2.wizardStep === 1) MC2.wizardStep = 0;

  /* Test / debug API (read-only routing helpers + version marker). */
  window.MC2Fork = {
    version: 'gaps10-phase10-p4',
    goCartoon: goCartoon,
    goAd: goAd,
    goFork: goFork,
    goAllOptions: goAllOptions
  };
  G.goCartoon = goCartoon;
  G.goAd = goAd;
  G.goFork = goFork;
  G.goAllOptions = goAllOptions;
})();
