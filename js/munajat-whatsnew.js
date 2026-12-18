/* Munajat per-app "what's new" — SINGLE DATA SOURCE.
   Every release: update RELEASE + each app's changes below, bump version.
   Banner shows at top of each app once per version (dismissible);
   a new version reappears automatically. Date/weekday/time are formatted
   from RELEASE.at in Asia/Dhaka, Bangla. */
(function () {
  'use strict';
  var RELEASE = {
    version: 'v1.5.0',
    phase: 'Phase 45',
    at: '2026-12-18T12:45:00+06:00'
  };
  var BG = '🏞️ ব্যাকগ্রাউন্ড লাইব্রেরি ৯০০টি (১৫০ জায়গা × ৬ সময়: ভোর/সকাল/দুপুর/বিকাল/সন্ধ্যা/রাত) + ৬ আবহাওয়া (রোদ/মেঘলা/বৃষ্টি/কুয়াশা/শীত/বসন্ত), সার্চ ও বিভাগ ফিল্টারসহ পিকার।';
  var APPS = {
    'home': { name: 'Munajat Motion Video Studio (হোম)', changes: [BG, '🧰 ক্রিয়েটর টুলকিট, গল্প লাইব্রেরি ও My Projects হোমেই পাবেন।'] },
    'cartoon-studio-2': { name: 'Munajat Cartoon Studio 2', changes: [BG, 'দৃশ্য কার্ডে “ব্যাকগ্রাউন্ড লাইব্রেরি (৭০০+)” বাটন, সময় ৬টি ও আবহাওয়া বাছাই।'] },
    'magic-studio': { name: 'Munajat Magic Studio', changes: [BG, 'দৃশ্য কার্ডে “ব্যাকগ্রাউন্ড লাইব্রেরি (৭০০+)” বাটন, সময় ৬টি ও আবহাওয়া বাছাই।'] },
    'munajat-easy-motion': { name: 'Munajat Easy Motion', changes: [BG, 'প্রিভিউতে লাইব্রেরি বাটন + সময়/আবহাওয়া বাছাই, বাছলেই প্রিভিউ বদলায়।'] },
    'cartoon-studio': { name: 'Munajat Cartoon Studio', changes: ['🎨 একই কার্টুন ইঞ্জিনে এখন ১৫০ জায়গা × ৬ সময়ের ব্যাকগ্রাউন্ড ও আবহাওয়া।'] },
    'motionz-pro': { name: 'Munajat MotionZ Pro', changes: ['সংস্করণ v1.5.0 হালনাগাদ; মূল অ্যাপে ৯০০ ব্যাকগ্রাউন্ড লাইব্রেরি এসেছে।'] },
    'talking-head': { name: 'Munajat Talking Head', changes: ['সংস্করণ v1.5.0 হালনাগাদ; মূল অ্যাপে ৯০০ ব্যাকগ্রাউন্ড লাইব্রেরি এসেছে।'] },
    'ai-video-maker': { name: 'AI Video Maker', changes: ['সংস্করণ v1.5.0 হালনাগাদ; মূল অ্যাপে ৯০০ ব্যাকগ্রাউন্ড লাইব্রেরি এসেছে।'] },
    'munajat-kotha': { name: 'Munajat Kotha — ভয়েস কিবোর্ড', changes: ['🎙️ নতুন অ্যাপ: ভাসমান বোতাম + ভয়েস কিবোর্ডে বাংলায় বললেই পরিষ্কার লেখা যেকোনো অ্যাপে, ২০+ ভাষায় লেখা, অটো-সেন্ড, PC সংস্করণসহ। ২ দিনের ফ্রি ট্রায়াল।'] },
    'kothashilpi': { name: 'কথাশিল্পী', changes: ['সংস্করণ v1.5.0 হালনাগাদ; ভয়েস আগের মতোই ফ্রি/BYOK।'] },
    'bangla-voice-studio': { name: 'Munajat Bangla Voice Studio', changes: ['সংস্করণ v1.5.0 হালনাগাদ; ক্লোন ভয়েস আগের মতোই নিজের PC থেকে চলবে।'] },
    'promptify': { name: 'Master Prompt Hub', changes: ['সংস্করণ v1.5.0 হালনাগাদ।'] },
    'scheduler': { name: 'Scheduler', changes: ['সংস্করণ v1.5.0 হালনাগাদ।'] },
    'screen-recorder': { name: 'Screen Recorder', changes: ['সংস্করণ v1.5.0 হালনাগাদ।'] },
    'transcribe': { name: 'Transcribe', changes: ['সংস্করণ v1.5.0 হালনাগাদ।'] },
    'adobe-stock-tracker': { name: 'Adobe Stock Tracker', changes: ['সংস্করণ v1.5.0 হালনাগাদ।'] },
    'stock-metadata-studio': { name: 'Stock Metadata Studio', changes: ['সংস্করণ v1.5.0 হালনাগাদ।'] }
  };
  function slugFromPath() {
    var p = (location.pathname || '').toLowerCase();
    if (p.indexOf('cartoon-studio-2') >= 0) return 'cartoon-studio-2';
    if (p.indexOf('magic-studio') >= 0) return 'magic-studio';
    if (p.indexOf('munajat-easy-motion') >= 0) return 'munajat-easy-motion';
    if (p.indexOf('cartoon-studio') >= 0) return 'cartoon-studio';
    if (p.indexOf('motionz-pro') >= 0) return 'motionz-pro';
    if (p.indexOf('talking-head') >= 0) return 'talking-head';
    if (p.indexOf('ai-video-maker') >= 0) return 'ai-video-maker';
    if (p.indexOf('munajat-kotha') >= 0) return 'munajat-kotha';
    if (p.indexOf('kothashilpi') >= 0) return 'kothashilpi';
    if (p.indexOf('bangla-voice-studio') >= 0) return 'bangla-voice-studio';
    if (p.indexOf('promptify') >= 0) return 'promptify';
    if (p.indexOf('scheduler') >= 0) return 'scheduler';
    if (p.indexOf('screen-recorder') >= 0) return 'screen-recorder';
    if (p.indexOf('transcribe') >= 0) return 'transcribe';
    if (p.indexOf('adobe-stock-tracker') >= 0) return 'adobe-stock-tracker';
    if (p.indexOf('stock-metadata') >= 0) return 'stock-metadata-studio';
    return 'home';
  }
  function bnDateTime(iso) {
    var BN = '০১২৩৪৫৬৭৮৯';
    var bn = function (n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); };
    var WEEK = { Sunday: 'রবিবার', Monday: 'সোমবার', Tuesday: 'মঙ্গলবার', Wednesday: 'বুধবার', Thursday: 'বৃহস্পতিবার', Friday: 'শুক্রবার', Saturday: 'শনিবার' };
    var MON = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
    try {
      var parts = {};
      new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: false })
        .formatToParts(new Date(iso)).forEach(function (x) { parts[x.type] = x.value; });
      var h = (+parts.hour) % 24;
      var part = h < 5 ? 'রাত' : h < 7 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
      var h12 = h % 12 === 0 ? 12 : h % 12;
      return WEEK[parts.weekday] + ', ' + bn(parts.day) + ' ' + MON[+parts.month - 1] + ' ' + bn(parts.year)
        + ', ' + part + ' ' + bn(h12) + ':' + bn(parts.minute);
    } catch (e) { return 'শুক্রবার, ১৮ ডিসেম্বর ২০২৬, দুপুর ১২:৪৫'; }
  }
  function show(force) {
    var slug = slugFromPath();
    var app = APPS[slug] || APPS.home;
    var key = 'munajat-whatsnew-' + slug + '-' + RELEASE.version;
    if (!force) { try { if (localStorage.getItem(key)) return false; } catch (e) {} }
    if (document.getElementById('munajatWhatsNew')) return true;
    var bar = document.createElement('div');
    bar.id = 'munajatWhatsNew';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'নতুন আপডেট');
    bar.style.cssText = 'position:relative;z-index:9998;background:linear-gradient(90deg,#065f46,#0f766e);color:#ecfdf5;font:16px/1.55 "Hind Siliguri",system-ui,sans-serif;padding:12px 16px;border-bottom:3px solid #f59e0b';
    var items = app.changes.map(function (c) { return '<li>' + c + '</li>'; }).join('');
    bar.innerHTML = '<div style="max-width:1100px;margin:0 auto;display:flex;gap:12px;align-items:flex-start">'
      + '<div style="flex:1"><b style="font-size:19px">✨ নতুন আপডেট — ' + app.name + ' ' + RELEASE.version + ' (' + RELEASE.phase + ')</b>'
      + '<div>🗓️ আপডেট: ' + bnDateTime(RELEASE.at) + '</div>'
      + '<ul style="margin:6px 0 0 20px;padding:0">' + items + '</ul></div>'
      + '<button type="button" id="munajatWhatsNewClose" style="font:700 16px inherit;background:#fff;color:#065f46;border:0;border-radius:10px;padding:10px 16px;cursor:pointer;min-height:44px">বুঝেছি ✕</button></div>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.getElementById('munajatWhatsNewClose').addEventListener('click', function () {
      try { localStorage.setItem(key, '1'); } catch (e) {}
      bar.remove();
    });
    return true;
  }
  window.MunajatWhatsNew = { RELEASE: RELEASE, APPS: APPS, show: show, slug: slugFromPath, when: bnDateTime(RELEASE.at) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { show(false); });
  else show(false);
})();
