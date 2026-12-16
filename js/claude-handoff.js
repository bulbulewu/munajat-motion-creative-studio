/* Munajat — Claude handoff for every app.
   Flow: app builds a prompt -> one click copies it and opens claude.ai ->
   user pastes there, copies Claude's answer/code, comes back ->
   the answer is auto-pasted from the clipboard into the app's own
   answer/script box (or one clear click if the browser asks permission),
   then the app's own apply/check step is triggered where one exists.
   No API key, no cost. Password/key/token fields are never read. */
(function () {
  'use strict';
  if (window.__munajatClaudeHandoff) return;
  window.__munajatClaudeHandoff = true;

  var path = location.pathname.toLowerCase();

  /* Per-app wiring: promptBtn/promptField reuse the app's own prompt builder
     where one already exists; target = where Claude's answer belongs;
     applyBtn = the app's own next step after the answer lands. */
  var APPS = [
    { key: 'motionz-pro', name: 'Munajat MotionZ Pro', promptField: 'promptText',
      target: 'answerText', applyBtn: 'btnCheckAnswer', context: ['projName', 'scriptText'],
      task: 'নিচের স্ক্রিপ্ট/ভয়েসওভারের কথা অনুযায়ী অ্যানিমেটেড মোশন ভিডিওর স্টোরিবোর্ড বানাও। উত্তর হবে শুধু একটি JSON অবজেক্ট, আগে-পরে কোনো ব্যাখ্যা বা কোড-বেড়া নয়। ফরম্যাট: {"title":"ভিডিওর শিরোনাম","scenes":[{"type":"headline","headline":"বড় শিরোনাম","body":"ছোট ব্যাখ্যা","caption":"ভয়েসের এই অংশের হুবহু লাইন","icon":"star","style":"kinetic","start":0,"end":4.5}]} — type: headline/bullets/counter/quote/offer/question/cta/image; প্রতিটি দৃশ্য ২.৫–৬ সেকেন্ড, start/end ধারাবাহিক, শেষ দৃশ্য cta। সব লেখা বাংলায়, পরিবার-বান্ধব।' },
    { key: 'magic-studio', name: 'Munajat Magic Studio', promptBtn: 'btnHandoffScript', promptField: 'scriptPrompt',
      target: 'scriptPaste', applyBtn: 'btnApplyPaste', context: ['projTitle', 'topicText'] },
    { key: 'cartoon-studio-2', name: 'Munajat Cartoon Studio 2', promptBtn: 'btnHandoffScript', promptField: 'scriptPrompt',
      target: 'scriptText', applyBtn: 'btnCheckScript', context: ['projTitle', 'projIdea'] },
    { key: 'cartoon-studio', name: 'Munajat Cartoon Studio', promptBtn: 'btnHandoffPrompt', promptField: 'handoffPrompt',
      target: 'pasteBack', applyBtn: 'btnParsePaste', context: [] },
    { key: 'munajat-easy-motion', name: 'Munajat Easy Motion', target: 'promptText', context: ['promptText'],
      task: 'নিচের আইডিয়া থেকে একটি সম্পূর্ণ বাংলা মোশন/কার্টুন ভিডিওর স্ক্রিপ্ট ও দৃশ্য-পরিকল্পনা বানাও: প্রতি দৃশ্যে [দৃশ্য: জায়গা, সময়] তারপর [চরিত্র: নাম] সংলাপ। পরিবার-বান্ধব পরিষ্কার ভাষা, শালীন পোশাক (মহিলা হিজাব, পুরুষ পাঞ্জাবি-টুপি)। শুধু স্ক্রিপ্টটাই দাও, ভূমিকা নয়।' },
    { key: 'ai-video-maker', name: 'AI Video Maker', target: 'scriptText', context: ['projTitle', 'scriptText'],
      task: 'নিচের আইডিয়া থেকে ভিডিওর স্ক্রিপ্ট বানাও: প্রতি লাইন = এক দৃশ্যের সংলাপ/বর্ণনা, ছোট ও প্রাণবন্ত লাইন, পরিবার-বান্ধব বাংলা। শুধু লাইনগুলো দাও, নম্বর বা ব্যাখ্যা নয়।' },
    { key: 'talking-head', name: 'Munajat Talking Head', target: 'thPaste', applyBtn: 'thPasteBtn', context: [],
      task: 'আমার টকিং-হেড ভিডিওর জন্য বাংলা স্ক্রিপ্ট বানাও, প্রতি লাইনে একটি করে বাক্য (ক্যাপশনের জন্য)। বিষয় আমি নিচে দিচ্ছি; বিষয় না থাকলে একটি আকর্ষণীয় সাধারণ বিষয়ে ৩০ সেকেন্ডের স্ক্রিপ্ট দাও। শুধু লাইনগুলো দাও।' },
    { key: 'bangla-voice-studio', name: 'Munajat Bangla Voice Studio', target: 'bvs-script', context: ['bvs-script'],
      task: 'ভয়েসওভারের জন্য সুন্দর, স্পষ্ট বাংলা লেখা তৈরি/ঠিক করে দাও — বাক্য ছোট, উচ্চারণে সহজ, পরিবার-বান্ধব। শুধু বলার লেখাটাই দাও, ব্যাখ্যা নয়।' },
    { key: 'kothashilpi', name: 'কথাশিল্পী', target: 'ttsText', context: ['ttsText'],
      task: 'ভয়েসওভারের জন্য সুন্দর, স্পষ্ট বাংলা লেখা তৈরি/ঠিক করে দাও — বাক্য ছোট, উচ্চারণে সহজ, পরিবার-বান্ধব। শুধু বলার লেখাটাই দাও, ব্যাখ্যা নয়।' },
    { key: 'promptify', name: 'Promptify Pro', target: null, context: [],
      task: 'আমার জন্য একটি শক্তিশালী, বিস্তারিত AI প্রম্পট বানাও। বিষয় নিচে দিচ্ছি; বিষয় না থাকলে বাংলা ভিডিও তৈরির জন্য একটি মাস্টার প্রম্পট দাও। শুধু প্রম্পটটাই দাও।' },
    { key: 'scheduler', name: 'Scheduler', target: null, context: [],
      task: 'আমার সোশ্যাল মিডিয়া পোস্টের জন্য বাংলা ক্যাপশন/লেখা বানাও — আকর্ষণীয়, পরিবার-বান্ধব, হ্যাশট্যাগসহ। বিষয় নিচে দিচ্ছি। শুধু পোস্টের লেখাটাই দাও।' },
    { key: 'screen-recorder', name: 'স্ক্রিন রেকর্ডার', target: 'promptText', context: ['promptText'],
      task: 'আমার স্ক্রিন-রেকর্ডিং ভিডিওর জন্য বাংলা ধারাভাষ্য স্ক্রিপ্ট বানাও, ধাপে ধাপে, সহজ ভাষায়। বিষয় নিচে দিচ্ছি। শুধু স্ক্রিপ্টটাই দাও।' },
    { key: 'transcribe', name: 'ট্রান্সক্রাইব', target: 'transcriptPlain', context: ['transcriptPlain'],
      task: 'নিচের ট্রান্সক্রিপ্টটা পরিষ্কার করে দাও: বানান ও যতিচিহ্ন ঠিক করো, অনুচ্ছেদ ভাগ করো, অর্থ বদলাবে না। শুধু পরিষ্কার লেখাটাই দাও।' },
    { key: 'adobe-stock-tracker', name: 'Adobe Stock Tracker', target: 'csvText', context: [],
      task: 'Adobe Stock-এর জন্য ছবি/ভিডিওর শিরোনাম ও কিওয়ার্ড বানাও (ইংরেজিতে, কমা দিয়ে আলাদা)। বিষয় নিচে দিচ্ছি। শুধু শিরোনাম ও কিওয়ার্ড দাও।' },
    { key: 'stock-metadata', name: 'Stock Metadata Studio', target: null, context: [],
      task: 'স্টক ছবি/ভিডিওর জন্য শিরোনাম, বিবরণ ও কিওয়ার্ড বানাও (ইংরেজিতে)। বিষয় নিচে দিচ্ছি।' }
  ];
  var app = null;
  for (var i = 0; i < APPS.length; i++) {
    if (path.indexOf(APPS[i].key) !== -1) { app = APPS[i]; break; }
  }
  if (!app) {
    /* Mother app (Motion Creator / Master Prompt Hub / home) */
    app = { key: 'mother', name: 'Munajat Motion Video Studio', target: 'mmJsonInput',
      applyBtn: 'mmBtnBuildVideo', context: ['mmInputTopic', 'mmInputBrand'],
      task: 'নিচের বিষয়ে একটি অ্যানিমেটেড মোশন ভিডিওর দৃশ্য-পরিকল্পনা JSON আকারে বানাও: {"title":"শিরোনাম","scenes":[{"headline":"বড় শিরোনাম","body":"ছোট ব্যাখ্যা","caption":"ক্যাপশন লাইন","duration":4}]} — ৬–১০টি দৃশ্য, সব লেখা বাংলায়, পরিবার-বান্ধব। শুধু JSON দাও, ব্যাখ্যা বা কোড-বেড়া নয়।' };
  }

  function $(id) { return id ? document.getElementById(id) : null; }
  function fieldValue(el) {
    if (!el) return '';
    var v = ('value' in el && el.value != null) ? el.value : (el.textContent || '');
    return String(v).trim();
  }
  function isSecret(el) {
    var s = ((el.id || '') + ' ' + (el.name || '') + ' ' + (el.type || '') + ' ' + (el.placeholder || '')).toLowerCase();
    return /pass|key|token|secret|otp|pin/.test(s);
  }

  function buildPrompt() {
    /* Reuse the app's own prompt builder when it has one. */
    if (app.promptBtn && $(app.promptBtn)) {
      try { $(app.promptBtn).click(); } catch (e) {}
    }
    if (app.promptField) {
      var existing = fieldValue($(app.promptField));
      if (existing.length > 40) return existing;
    }
    var lines = [];
    lines.push('তুমি বাংলা ভিডিও/কনটেন্ট তৈরির বিশেষজ্ঞ। অ্যাপ: ' + app.name + '।');
    lines.push(app.task || 'নিচের তথ্য দিয়ে আমার কাজের জন্য তৈরি উত্তর/কোড দাও। শুধু উত্তরটাই দাও, ভূমিকা বা ব্যাখ্যা নয়।');
    var ctx = [];
    (app.context || []).forEach(function (id) {
      var el = $(id);
      if (el && !isSecret(el)) {
        var v = fieldValue(el);
        if (v) ctx.push(v.slice(0, 4000));
      }
    });
    /* Generic context: visible script/topic/title fields, never secrets. */
    if (!ctx.length) {
      var fields = document.querySelectorAll('textarea, input[type="text"]');
      for (var j = 0; j < fields.length && ctx.length < 3; j++) {
        var f = fields[j];
        if (isSecret(f) || f.closest('#munajatClaudePanel')) continue;
        var hint = ((f.id || '') + ' ' + (f.placeholder || '')).toLowerCase();
        if (/script|topic|story|title|idea|prompt|text/.test(hint)) {
          var fv = fieldValue(f);
          if (fv.length > 3) ctx.push(fv.slice(0, 4000));
        }
      }
    }
    lines.push('');
    lines.push(ctx.length ? 'আমার তথ্য/আইডিয়া:\n' + ctx.join('\n---\n')
      : 'আমার বিষয়: (এখানে নিজের বিষয় লিখুন — যেমন: শীতের সকালে রফিকের মজার কাণ্ড)');
    return lines.join('\n');
  }

  function findTarget() {
    var el = $(app.target);
    if (el) return el;
    var sels = ['textarea[id*="answer" i]', 'textarea[id*="paste" i]', 'textarea[id*="script" i]',
      'textarea[id*="story" i]', 'textarea[id*="text" i]', 'textarea'];
    for (var k = 0; k < sels.length; k++) {
      var list = document.querySelectorAll(sels[k]);
      for (var m = 0; m < list.length; m++) {
        if (!list[m].closest('#munajatClaudePanel') && !isSecret(list[m])) return list[m];
      }
    }
    return null;
  }

  /* ---------- UI ---------- */
  var style = document.createElement('style');
  style.textContent =
    '#munajatClaudeBtn{position:fixed;left:14px;bottom:14px;z-index:99990;background:linear-gradient(135deg,#b45309,#92400e);color:#fff;border:0;border-radius:999px;padding:13px 20px;font-size:17px;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35);font-family:inherit}' +
    '#munajatClaudeBtn:hover{transform:translateY(-2px);filter:brightness(1.08)}' +
    '#munajatClaudePanel{position:fixed;left:14px;bottom:72px;z-index:99991;width:min(480px,calc(100vw - 28px));max-height:82vh;overflow:auto;background:#fffdf7;color:#1c1917;border:2px solid #b45309;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.4);padding:16px;font-family:inherit;display:none}' +
    '#munajatClaudePanel h3{margin:0 0 8px;font-size:20px}' +
    '#munajatClaudePanel p{font-size:16px;line-height:1.55;margin:6px 0}' +
    '#munajatClaudePanel textarea{width:100%;box-sizing:border-box;min-height:130px;font-size:15px;border:1.5px solid #d6d3d1;border-radius:10px;padding:10px;font-family:inherit}' +
    '#munajatClaudePanel .mc-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}' +
    '#munajatClaudePanel button{flex:1 1 180px;border:0;border-radius:12px;padding:14px 12px;font-size:16.5px;font-weight:800;cursor:pointer;font-family:inherit}' +
    '#munajatClaudePanel button:hover{transform:translateY(-2px);filter:brightness(1.06)}' +
    '#mcOpen{background:linear-gradient(135deg,#b45309,#92400e);color:#fff}' +
    '#mcPaste{background:linear-gradient(135deg,#15803d,#166534);color:#fff}' +
    '#mcClose{background:#e7e5e4;color:#1c1917;flex:0 0 auto}' +
    '#mcStatus{font-size:16px;font-weight:700;margin-top:10px;min-height:24px}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'munajatClaudeBtn';
  btn.type = 'button';
  btn.textContent = '🤖 Claude দিয়ে বানান';
  btn.title = 'Claude-এর জন্য প্রম্পট তৈরি করে কপি + claude.ai খুলবে; উত্তর কপি করে ফিরলেই এখানে বসে যাবে';
  document.body.appendChild(btn);

  var panel = document.createElement('div');
  panel.id = 'munajatClaudePanel';
  panel.innerHTML =
    '<h3>🤖 Claude দিয়ে কোড/উত্তর আনুন</h3>' +
    '<p><b>১.</b> নিচের বোতামে চাপ দিন — প্রম্পট কপি হয়ে <b>claude.ai</b> নতুন ট্যাবে খুলবে, সেখানে <b>Ctrl+V</b> পেস্ট করে পাঠান।<br>' +
    '<b>২.</b> Claude-এর উত্তর/কোড <b>কপি</b> করে এই অ্যাপে ফিরে আসুন — উত্তরটা <b>নিজে নিজেই</b> অ্যাপের ঘরে বসে যাবে।<br>' +
    '<b>৩.</b> তারপর অ্যাপের নিজের ধাপে ভিডিও তৈরি করুন।</p>' +
    '<label style="font-weight:700;font-size:15px">Claude-এর জন্য প্রম্পট (চাইলে বদলাতে পারবেন):</label>' +
    '<textarea id="mcPrompt"></textarea>' +
    '<div class="mc-row">' +
    '<button type="button" id="mcOpen">📋 কপি করে Claude খুলুন ↗</button>' +
    '<button type="button" id="mcPaste">📥 ক্লিপবোর্ড থেকে উত্তর বসান</button>' +
    '<button type="button" id="mcClose">✕ বন্ধ</button>' +
    '</div>' +
    '<div id="mcStatus" role="status"></div>';
  document.body.appendChild(panel);

  var promptEl = panel.querySelector('#mcPrompt');
  var statusEl = panel.querySelector('#mcStatus');
  function setStatus(msg, ok) {
    statusEl.textContent = msg;
    statusEl.style.color = ok === false ? '#b91c1c' : '#166534';
  }
  function openPanel() {
    panel.style.display = 'block';
    if (!promptEl.value.trim()) promptEl.value = buildPrompt();
  }
  btn.addEventListener('click', function () {
    if (panel.style.display === 'block') { panel.style.display = 'none'; return; }
    openPanel();
  });
  panel.querySelector('#mcClose').addEventListener('click', function () { panel.style.display = 'none'; });

  var PENDING_KEY = 'munajat-claude-pending:' + app.key;
  function markPending(prompt) {
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ t: Date.now(), prompt: prompt.slice(0, 200) }));
    } catch (e) {}
  }
  function pending() {
    try {
      var raw = sessionStorage.getItem(PENDING_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (Date.now() - p.t > 60 * 60 * 1000) return null;
      return p;
    } catch (e) { return null; }
  }
  function clearPending() { try { sessionStorage.removeItem(PENDING_KEY); } catch (e) {} }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    var ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return Promise.resolve();
  }

  panel.querySelector('#mcOpen').addEventListener('click', function () {
    var prompt = promptEl.value.trim() || buildPrompt();
    promptEl.value = prompt;
    markPending(prompt);
    copyText(prompt).then(function () {
      setStatus('✅ প্রম্পট কপি হয়েছে, Claude খুলছে — সেখানে Ctrl+V পেস্ট করে পাঠান। উত্তর কপি করে এখানে ফিরলেই বসে যাবে।');
    }).catch(function () {
      setStatus('⚠️ অটো-কপি হয়নি — প্রম্পটের ঘরে ক্লিক করে Ctrl+A, Ctrl+C করে Claude-এ পেস্ট করুন।', false);
    });
    window.open('https://claude.ai/new', '_blank', 'noopener');
  });

  function applyAnswer(text, how) {
    text = String(text || '').trim();
    if (!text) { setStatus('ক্লিপবোর্ড খালি — আগে Claude-এর উত্তর কপি করুন।', false); return false; }
    var target = findTarget();
    if (!target) {
      promptEl.value = text;
      setStatus('✅ উত্তর পাওয়া গেছে, উপরের ঘরে রাখা হলো — কপি করে যেখানে লাগবে বসান।');
      clearPending();
      return true;
    }
    target.value = text;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    clearPending();
    var applied = false;
    if (app.applyBtn && $(app.applyBtn)) {
      try { $(app.applyBtn).click(); applied = true; } catch (e) {}
    }
    setStatus('✅ Claude-এর উত্তর ' + how + ' অ্যাপের ঘরে বসে গেছে' +
      (applied ? ' এবং পরের ধাপ চালু হয়েছে — এখন ভিডিও তৈরির ধাপে এগিয়ে যান।'
               : ' — এখন অ্যাপের নিজের বোতামে ভিডিও তৈরি করুন।'));
    try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    return true;
  }

  function tryAutoPaste() {
    var p = pending();
    if (!p) return;
    if (!navigator.clipboard || !navigator.clipboard.readText) return;
    navigator.clipboard.readText().then(function (text) {
      text = String(text || '').trim();
      if (!text) return;
      if (p.prompt && text.slice(0, 200) === p.prompt) return; /* still our prompt */
      openPanel();
      applyAnswer(text, 'অটোমেটিক');
    }).catch(function () {
      /* Browser wants permission: one clear click does it. */
      openPanel();
      setStatus('👋 ফিরে এসেছেন! উত্তর বসাতে সবুজ বোতামে একবার চাপ দিন — ব্রাউজার অনুমতি চাইলে Allow দিন।');
    });
  }

  panel.querySelector('#mcPaste').addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (text) {
        applyAnswer(text, '');
      }).catch(function () {
        setStatus('⚠️ ক্লিপবোর্ড পড়ার অনুমতি মেলেনি — অ্যাপের উত্তর/স্ক্রিপ্টের ঘরে ক্লিক করে Ctrl+V পেস্ট করুন।', false);
        var t = findTarget(); if (t) t.focus();
      });
    } else {
      setStatus('এই ব্রাউজারে অটো-পেস্ট চলে না — অ্যাপের ঘরে ক্লিক করে Ctrl+V পেস্ট করুন।', false);
      var t2 = findTarget(); if (t2) t2.focus();
    }
  });

  /* Returning from the Claude tab: auto-paste. */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) setTimeout(tryAutoPaste, 350);
  });
  window.addEventListener('focus', function () { setTimeout(tryAutoPaste, 350); });
  /* Ctrl+V anywhere (outside a field) while waiting also routes the answer. */
  document.addEventListener('paste', function (e) {
    if (!pending()) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'TEXTAREA' || tag === 'INPUT') return;
    var text = e.clipboardData && e.clipboardData.getData('text');
    if (text && text.trim()) { e.preventDefault(); openPanel(); applyAnswer(text, 'অটোমেটিক'); }
  });

  window.MunajatClaudeHandoff = { app: app.name, buildPrompt: buildPrompt, applyAnswer: applyAnswer };
})();
