/* ============================================================================
   Munajat Motion Video Studio — Web v3.0 shared voice library (js/tts.js)
   Written fresh for the public web version. No server needed.

   Six engines, all running in the visitor's own browser:
   1. Edge TTS (FREE, no key) — Microsoft Edge Read Aloud voices over a
      WebSocket, the same voices/protocol as the desktop app's free
      fallback (bn-BD-NabanitaNeural / bn-BD-PradeepNeural). Returns a
      real MP3 file you can download and reuse. Unofficial endpoint —
      can fail (rate limits, handshake rules); the app says so honestly.
   2. Gemini TTS (BYOK, free tier) — Google AI Studio key, model
      gemini-3.8-flash-tts (the 2.5 names shut down 18 Dec 2026).
      bn-BD language, any of the 30 prebuilt voices, 2-speaker dialogue.
      Free tier is tiny (~10 requests/day reported) — the app shows a
      daily counter and warns before a 12-scene video. Returns 24 kHz
      PCM, converted to WAV here in the browser.
   3. ElevenLabs (BYOK, free tier) — eleven_v4, 10,000 credits/month
      (~10 min), Bengali among 90+ languages (no named Bengali voice —
      audition from the voice list). Free = no commercial licence,
      attribution required. Returns MP3. CORS verified.
   4. Cartesia (BYOK, free tier) — sonic-3.6, Bengali 'bn', MP3 out
      (128 kbps / 44.1 kHz). CORS verified 2026-12-04 by curl: the
      OPTIONS preflight on /tts/bytes and /voices returns
      Access-Control-Allow-Origin: *, so direct browser calls work —
      the old "raw keys forbidden in browsers" note was wrong for the
      API itself. The key lives ONLY in the visitor's own browser
      (localStorage), same risk profile as the ElevenLabs BYOK above;
      it is sent only to api.cartesia.ai. Desktop ALSO has a
      server-side Cartesia path (/api/cartesia/*, key in app/voice/.env).
   5. Fish Audio (BYOK, free tier) — s3-pro-free model (free developer
      tier, sent as the `model` header), MP3 out (128 kbps). CORS
      verified 2026-12-04 by curl: the OPTIONS preflight on /v1/tts
      returns Access-Control-Allow-Origin: *, so direct browser calls
      work — the old "CORS-blocked" note was wrong. The key lives ONLY
      in the visitor's own browser (localStorage), same as ElevenLabs
      BYOK; sent only to api.fish.audio. Voice list shows the user's
      OWN workspace voices (GET /model?self=true); TTS is POST
      /v1/tts with reference_id = the voice model ID.
   6. Browser voices (FREE, playback only) — the browser's built-in
      speechSynthesis (on Windows this includes the same
      Microsoft Nabanita / Pradeep Bangla voices). Sound only, no file:
      the browser cannot capture speechSynthesis output as a file.

   NOT added on purpose: Azure Speech F0 has true bn-BD voices but
   needs a card — a future option.

   The only token-like string in this file is EDGE_TRUSTED_CLIENT_TOKEN:
   a fixed PUBLIC protocol constant published by the open-source
   Edge TTS protocol (Microsoft Edge Read Aloud service). It is NOT an
   account credential, API key, or secret — anyone can read it in the
   public protocol documentation. No real key is stored anywhere here.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------- public Edge TTS protocol constants (not secrets) ----------
     Endpoint — the desktop app's edge-tts library (v7.4.2, what
     `pip install edge-tts` gives today) still uses the ORIGINAL host:
       wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1
       ?TrustedClientToken=<public constant>
     The Dec 2026 fix that moved the web code to api.msedgeservices.com
     was a wrong turn: no desktop edge-tts version ever used that host.
     Auth (query params — browsers cannot set WebSocket headers):
       TrustedClientToken = TRUSTED_CLIENT_TOKEN (public constant from
         the open-source Edge TTS protocol; NOT an account credential)
       Sec-MS-GEC = v2 token (see generateSecMsGecV2): "<16 hex>-<64 hex>"
       Sec-MS-GEC-Version = "2-143.0.3650.75".
     WHY v2: Microsoft changed the token in late 2026 (edge-tts 7.x).
     The old v1 token (plain SHA-256 hex) is now REJECTED by the server
     with 403 — that is what broke the web build in Dec 2026 even though
     the endpoint, the timestamp math and the SSML were all correct.
     The v2 token is a custom SHA-256 variant (tweaked round constant
     and initial state) plus a CS64 checksum, ported 1:1 from the
     open-source edge-tts drm.py — no key, no secret, pure arithmetic.
     ROUND-2 DIAGNOSIS (Dec 2026, after the v2 fix still failed 0/12 in
     the cloud browser): this file was compared field-by-field with the
     edge-tts 7.x library source (communicate.py / drm.py / protocol.py /
     constants.py, master branch): endpoint, TrustedClientToken,
     ConnectionId format (32 hex, no dashes), Sec-MS-GEC v2 token math,
     Sec-MS-GEC-Version "2-143.0.3650.75", X-Timestamp format (incl. the
     trailing "Z" quirk on the SSML message), speech.config JSON, SSML
     shape and the 2-byte-header binary framing ALL match. The token
     was never the (only) problem. Three remaining differences, all in
     the WebSocket HANDSHAKE, which a browser page cannot control:
     (1) the library sends Origin:
     chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold, a Cookie:
     muid=<random> header and an Edge User-Agent — the browser sends
     the page's own Origin and UA and no Cookie header; (2) in Oct 2026
     Microsoft migrated the synthesis host (see EDGE_WSS_BASE_NEW) —
     the old host's handshake now 403s for some clients; both hosts
     were tried from browsers and both failed, so the host alone is
     not the cause either; (3) the service rate-limits rapid
     connections (~5 in a burst, then ~1 per 3-4 s, ~15-20/min) — 12
     scenes synthesized back-to-back trip this, and a shared cloud
     egress IP can already be over the limit (0/12). What this file
     does about it: the retry ladder in edgeTtsOneChunk() tries BOTH
     endpoints, the v2 token on adjacent 5-minute windows (the library
     corrects clock skew from the server Date header on 403 — browsers
     cannot read that header, so adjacent windows are the browser-side
     equivalent), wider backoff retries (8 s, then 15 s) for rate limits, and the
     legacy v1 token last. What it CANNOT do: send the extension
     Origin / muid cookie / Edge UA. If Microsoft enforces those,
     Edge TTS can never work from a plain web page — the honest
     fallback is the browser voice (listen-only) or Gemini TTS (file,
     own key). This sandbox blocks ALL WebSocket handshakes, so none
     of this is live-verifiable here; only the token math (Node, vs
     the Python library) and the code comparison above were verified.
     Browsers also cannot send the desktop library's Origin
     (chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold) or its
     `Cookie: muid=...` header; the page's own Origin is sent instead.
     If Edge still fails, the code falls back AUTOMATICALLY to the
     browser voice — see speakTextWithFallback(). */
  var EDGE_TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
  var EDGE_WSS_BASE = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1';
  /* Round-2 endpoint (Oct 2026 migration): Microsoft moved the read-aloud
     synthesis host to api.msedgeservices.com; the old bing.com handshake
     now 403s for some clients. Auth param here is Ocp-Apim-Subscription-Key
     (same public token value); Sec-MS-GEC / Sec-MS-GEC-Version /
     ConnectionId are still accepted as extra query params. Both hosts are
     tried by the retry ladder below — neither worked from a browser yet,
     so the host alone is not the cause. */
  var EDGE_WSS_BASE_NEW = 'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1';
  var EDGE_SEC_MS_GEC_VERSION = '2-143.0.3650.75';
  var EDGE_SEC_MS_GEC_VERSION_V1 = '1-130.0.2849.68';
  var EDGE_AUDIO_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

  /* ---------- voice presets (same voices as the desktop app) ---------- */
  var EDGE_PRESETS = [
    { id: 'female',    label: 'মহিলা — নাবানিতা (Nabanita)', voice: 'bn-BD-NabanitaNeural', pitch: '+0Hz',  rate: '+0%' },
    { id: 'male',      label: 'পুরুষ — প্রদীপ (Pradeep)',    voice: 'bn-BD-PradeepNeural',  pitch: '+0Hz',  rate: '+0%' },
    { id: 'deep',      label: 'গভীর পুরুষ কণ্ঠ (Deep male)', voice: 'bn-BD-PradeepNeural',  pitch: '-8Hz', rate: '-5%' },
    { id: 'soft',      label: 'নরম মহিলা কণ্ঠ (Soft female)', voice: 'bn-BD-NabanitaNeural', pitch: '+6Hz', rate: '-5%' },
    { id: 'child-boy', label: 'শিশু ছেলে (Child boy)',        voice: 'bn-BD-NabanitaNeural', pitch: '+16Hz', rate: '+6%' },
    { id: 'child-girl',label: 'শিশু মেয়ে (Child girl)',      voice: 'bn-BD-NabanitaNeural', pitch: '+18Hz', rate: '+2%' },
    { id: 'english-f', label: 'English US — মহিলা (Aria)',    voice: 'en-US-AriaNeural',     pitch: '+0Hz',  rate: '+0%' },
    { id: 'english-m', label: 'English US — পুরুষ (Guy)',     voice: 'en-US-GuyNeural',      pitch: '+0Hz',  rate: '+0%' },
    { id: 'english-uk-f', label: 'English UK — মহিলা (Sonia)', voice: 'en-GB-SoniaNeural',   pitch: '+0Hz',  rate: '+0%' },
    { id: 'english-uk-m', label: 'English UK — পুরুষ (Ryan)',  voice: 'en-GB-RyanNeural',    pitch: '+0Hz',  rate: '+0%' }
  ];

  /* Gemini prebuilt voices — the official 30 (Google's docs). No voice
     is Bengali-named; any of them speaks Bengali with language bn-BD.
     (v3.0: the old list had 'Callisto'/'Alcor', which are NOT in the
     official 30 — dropped so a voice can never fail on a bad name.
     The 2.5 model names shut down 18 Dec 2026 — model is 3.8 now.) */
  var GEMINI_VOICES = [
    { id: 'Achernar', label: 'Achernar', tags: ['story'] },
    { id: 'Achird', label: 'Achird', tags: ['story', 'educational'] },
    { id: 'Algenib', label: 'Algenib', tags: ['calm', 'story'] },
    { id: 'Algieba', label: 'Algieba', tags: ['calm', 'story'] },
    { id: 'Alnilam', label: 'Alnilam', tags: ['story', 'motivational'] },
    { id: 'Aoede', label: 'Aoede — কাব্যিক মহিলা', tags: ['story', 'calm'] },
    { id: 'Autonoe', label: 'Autonoe', tags: ['calm', 'story'] },
    { id: 'Callirrhoe', label: 'Callirrhoe', tags: ['story', 'educational'] },
    { id: 'Charon', label: 'Charon — গম্ভীর কথক', tags: ['story', 'calm', 'educational'] },
    { id: 'Despina', label: 'Despina', tags: ['energetic', 'playful'] },
    { id: 'Enceladus', label: 'Enceladus', tags: ['motivational', 'story'] },
    { id: 'Erinome', label: 'Erinome', tags: ['calm', 'bedtime'] },
    { id: 'Fenrir', label: 'Fenrir — রফিক / পুরুষ', tags: ['story', 'motivational'] },
    { id: 'Gacrux', label: 'Gacrux', tags: ['story', 'calm'] },
    { id: 'Iapetus', label: 'Iapetus', tags: ['calm', 'story'] },
    { id: 'Kore', label: 'Kore — নরম মহিলা', tags: ['calm', 'bedtime'] },
    { id: 'Laomedeia', label: 'Laomedeia', tags: ['story', 'playful'] },
    { id: 'Leda', label: 'Leda — প্রাণবন্ত মহিলা', tags: ['energetic', 'playful'] },
    { id: 'Orus', label: 'Orus — সুরেলা পুরুষ', tags: ['calm', 'story'] },
    { id: 'Pulcherrima', label: 'Pulcherrima', tags: ['story', 'calm'] },
    { id: 'Puck', label: 'Puck — চঞ্চল তরুণ', tags: ['playful', 'energetic'] },
    { id: 'Rasalgethi', label: 'Rasalgethi', tags: ['story', 'motivational'] },
    { id: 'Sadachbia', label: 'Sadachbia', tags: ['calm', 'bedtime'] },
    { id: 'Sadaltager', label: 'Sadaltager', tags: ['story', 'educational'] },
    { id: 'Schedar', label: 'Schedar', tags: ['calm', 'story'] },
    { id: 'Sulafat', label: 'Sulafat — নরম মহিলা', tags: ['calm', 'bedtime'] },
    { id: 'Umbriel', label: 'Umbriel', tags: ['calm', 'story'] },
    { id: 'Vindemiatrix', label: 'Vindemiatrix', tags: ['energetic', 'story'] },
    { id: 'Zephyr', label: 'Zephyr — টুনটুন / তরুণ', tags: ['energetic', 'playful', 'story'] },
    { id: 'Zubenelgenubi', label: 'Zubenelgenubi', tags: ['story', 'motivational'] }
  ];
  var GEMINI_TTS_MODEL = 'gemini-3.8-flash-tts';
  var GEMINI_TTS_URL = 'https://generativelanguage.googleapis.com/v1beta/models/'
    + GEMINI_TTS_MODEL + ':generateContent';
  /* v3.0: Gemini free tier is ~10 requests/day (reported) — a 12-scene
     video can exceed one day. Count each request locally (per day) so
     the page can warn honestly BEFORE the user burns the quota. */
  var GEMINI_USAGE_KEY = 'munajat-gemini-tts-usage';
  function getGeminiUsageToday() {
    try {
      var raw = localStorage.getItem(GEMINI_USAGE_KEY);
      if (!raw) return 0;
      var d = JSON.parse(raw);
      var today = new Date().toISOString().slice(0, 10);
      return (d && d.date === today) ? (d.count || 0) : 0;
    } catch (e) { return 0; }
  }
  function recordGeminiUsage() {
    try {
      var today = new Date().toISOString().slice(0, 10);
      var raw = localStorage.getItem(GEMINI_USAGE_KEY);
      var d = raw ? JSON.parse(raw) : null;
      if (!d || d.date !== today) d = { date: today, count: 0 };
      d.count = (d.count || 0) + 1;
      localStorage.setItem(GEMINI_USAGE_KEY, JSON.stringify(d));
    } catch (e) {}
  }

  /* ---------- multi-key storage (Phase 16) ----------
     One saved key LIST per engine, so the user can keep several keys
     (free + paid, or theirs + a family member's) and pick the active
     one. List: munajat-<engine>-keys = [{id, label, key}], active id:
     munajat-<engine>-keys-active. MIGRATION: the old single key
     (munajat-<engine>-key) is imported as the first entry ("আগের key")
     the first time the list is read — and the old entry is KEPT and
     kept in sync with the active key, because other pages read it
     directly (e.g. Stock Metadata Studio reads munajat-gemini-key).
     getKey() returns the ACTIVE list entry's key, falling back to the
     old single key when the list is empty, so every existing caller
     (voice list, TTS, preview) works unchanged. Keys are NEVER shown
     in full — maskApiKey() shows only first 3 + … + last 4 chars. */
  var KEY_STORE_ENGINES = {
    gemini:     { single: 'munajat-gemini-key',     list: 'munajat-gemini-keys',     active: 'munajat-gemini-keys-active' },
    elevenlabs: { single: 'munajat-elevenlabs-key', list: 'munajat-elevenlabs-keys', active: 'munajat-elevenlabs-keys-active' },
    cartesia:   { single: 'munajat-cartesia-key',   list: 'munajat-cartesia-keys',   active: 'munajat-cartesia-keys-active' },
    fish:       { single: 'munajat-fish-key',       list: 'munajat-fish-keys',       active: 'munajat-fish-keys-active' },
    /* Phase 20: Together AI (image engine) — single Bearer key, same
       list/active/single shape as the voice engines. Cloudflare keys
       are NOT kept here: they live in the desktop server's .env only
       (server-side), and the page reaches them via /api/cloudflare/*. */
    together:   { single: 'munajat-together-key',   list: 'munajat-together-keys',   active: 'munajat-together-keys-active' }
  };
  function _newKeyEntryId() {
    return 'k-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
  }
  function _cleanKeyEntries(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (e) {
      return e && typeof e.id === 'string' && e.id && typeof e.key === 'string' && e.key.trim();
    }).map(function (e) {
      var out = { id: e.id, label: (typeof e.label === 'string' && e.label.trim()) ? e.label.trim() : 'Key', key: e.key.trim() };
      /* Phase 20: pair keys carry an Account ID alongside the token
         (Cloudflare) — the token stays masked, the Account ID is
         shown plainly (it is not secret the same way). */
      if (typeof e.accountId === 'string' && e.accountId.trim()) out.accountId = e.accountId.trim();
      /* key-check outcome (Phase 17) — carried through so the dropdown
         can show a ✅ / ⚠️ badge */
      if (typeof e.lastChecked === 'number') out.lastChecked = e.lastChecked;
      if (typeof e.checkOk === 'boolean') out.checkOk = e.checkOk;
      if (typeof e.checkStatus === 'number') out.checkStatus = e.checkStatus;
      return out;
    });
  }
  function _writeKeyList(engine, list) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return;
    try { localStorage.setItem(cfg.list, JSON.stringify(list)); } catch (e) {}
    /* keep the legacy single key in sync with the active key, so pages
       that read it directly keep working */
    var active = null;
    try {
      var aid = localStorage.getItem(cfg.active);
      for (var i = 0; i < list.length; i++) if (list[i].id === aid) { active = list[i]; break; }
    } catch (e2) {}
    if (!active && list.length) active = list[0];
    try { if (active) localStorage.setItem(cfg.single, active.key); } catch (e3) {}
  }
  function _readKeyList(engine) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return [];
    var list = [];
    try {
      var raw = localStorage.getItem(cfg.list);
      if (raw) list = _cleanKeyEntries(JSON.parse(raw));
    } catch (e) { list = []; }
    if (!list.length) {
      /* migrate the old single key into the list (kept in place too) */
      try {
        var old = localStorage.getItem(cfg.single) || '';
        if (old.trim()) {
          list = [{ id: _newKeyEntryId(), label: 'আগের key', key: old.trim() }];
          try { localStorage.setItem(cfg.list, JSON.stringify(list)); } catch (e2) {}
          try { localStorage.setItem(cfg.active, list[0].id); } catch (e3) {}
        }
      } catch (e4) {}
    }
    return list;
  }
  function getKeyEntries(engine) { return _readKeyList(engine); }
  function getActiveKeyId(engine) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return '';
    var list = _readKeyList(engine);
    if (!list.length) return '';
    try {
      var aid = localStorage.getItem(cfg.active) || '';
      for (var i = 0; i < list.length; i++) if (list[i].id === aid) return aid;
    } catch (e) {}
    return list[0].id;
  }
  function setActiveKeyId(engine, id) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return false;
    var list = _readKeyList(engine);
    var ok = false;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { ok = true; break; }
    if (!ok) return false;
    try { localStorage.setItem(cfg.active, id); } catch (e) {}
    _writeKeyList(engine, list);
    return true;
  }
  function getActiveKey(engine) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return '';
    var list = _readKeyList(engine);
    if (list.length) {
      var aid = getActiveKeyId(engine);
      for (var i = 0; i < list.length; i++) if (list[i].id === aid) return list[i].key;
      return list[0].key;
    }
    try { return localStorage.getItem(cfg.single) || ''; } catch (e) { return ''; }
  }
  function addKeyEntry(engine, label, key, extra) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return { ok: false, error: 'অজানা ইঞ্জিন।' };
    key = (key || '').trim();
    if (key.length < 10) return { ok: false, error: 'সঠিক key দিন (অন্তত ১০ অক্ষর)।' };
    var list = _readKeyList(engine);
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) return { ok: false, dup: true, error: 'এই key-টি আগেই আছে।' };
    }
    var entry = { id: _newKeyEntryId(), label: (label || '').trim() || ('Key ' + (list.length + 1)), key: key };
    /* Phase 20: optional pair-key Account ID (Cloudflare) — carried
       on the entry, never mixed into the token. */
    if (extra && typeof extra.accountId === 'string' && extra.accountId.trim()) entry.accountId = extra.accountId.trim();
    list.push(entry);
    _writeKeyList(engine, list);
    setActiveKeyId(engine, entry.id);
    return { ok: true, entry: entry };
  }
  function deleteKeyEntry(engine, id) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return false;
    var list = _readKeyList(engine);
    var idx = -1, wasActive = false;
    var aid = getActiveKeyId(engine);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; wasActive = (id === aid); break; }
    if (idx < 0) return false;
    list.splice(idx, 1);
    if (wasActive && list.length) {
      try { localStorage.setItem(cfg.active, list[0].id); } catch (e) {}
    } else if (!list.length) {
      /* last key deleted — clear the legacy single too, or "delete"
         would silently resurrect it through the fallback */
      try { localStorage.removeItem(cfg.active); } catch (e2) {}
      try { localStorage.removeItem(cfg.single); } catch (e3) {}
    }
    _writeKeyList(engine, list);
    return true;
  }
  function maskApiKey(k) {
    k = (k || '').trim();
    if (!k) return '';
    if (k.length <= 8) return '••••••••';
    return k.slice(0, 3) + '…' + k.slice(-4);
  }

  /* ---------- automatic key failover (Phase 17) ----------
     When the active key fails with 401 (wrong/expired), 402 (credits
     finished) or 429 (rate limit), the next saved key is tried
     automatically — active key first, then the others in list order.
     ONLY 401/402/429 fail over; any other error (400, 403, 500,
     network failure) surfaces immediately, with no further tries.
     When a fallback key succeeds it becomes the new active key
     (persisted), and the result carries usedKeyLabel / fellBackFrom
     so the page can show a note. If ALL keys fail, the error carries
     the last message plus a per-key summary by LABEL only — key
     values never appear in any message. */
  function _failoverStatus(s) { return s === 401 || s === 402 || s === 429; }
  function _httpError(msg, status) {
    var e = new Error(msg);
    if (status) e.status = status;
    return e;
  }
  function _orderedKeyCandidates(engine, preferredKey) {
    var list = getKeyEntries(engine);
    var out = [];
    var seen = {};
    var pref = (preferredKey || '').trim();
    if (pref.length >= 10) {
      var m = null;
      for (var i = 0; i < list.length; i++) if (list[i].key === pref) { m = list[i]; break; }
      if (m) { out.push(m); seen[m.id] = 1; }
      else out.push({ id: '', label: 'বর্তমান key', key: pref });
    }
    list.forEach(function (e) { if (!seen[e.id]) { seen[e.id] = 1; out.push(e); } });
    return out;
  }
  function _withKeyFailover(engine, preferredKey, attempt, noKeyMsg) {
    var candidates = _orderedKeyCandidates(engine, preferredKey);
    if (!candidates.length) return Promise.reject(new Error(noKeyMsg));
    var attempts = [];
    function fail(i, err) {
      var status = (err && typeof err.status === 'number') ? err.status : 0;
      attempts.push({ label: candidates[i].label, status: status, message: (err && err.message) || String(err) });
      if (_failoverStatus(status) && i + 1 < candidates.length) return tryAt(i + 1);
      if (_failoverStatus(status) && attempts.length > 1) {
        var summary = attempts.map(function (a) { return "'" + a.label + "' " + (a.status || ''); }).join(', ');
        var e2 = _httpError(attempts[attempts.length - 1].message + ' — ' + attempts.length + 'টি key-ই ব্যর্থ: ' + summary, status);
        e2.failoverAttempts = attempts;
        throw e2;
      }
      err.failoverAttempts = attempts;
      throw err;
    }
    function tryAt(i) {
      return attempt(candidates[i]).then(function (res) {
        if (i > 0) {
          if (candidates[i].id) setActiveKeyId(engine, candidates[i].id);
          if (res && typeof res === 'object') {
            try { res.usedKeyLabel = candidates[i].label; res.fellBackFrom = candidates[0].label; res.fellBack = true; } catch (e) {}
          }
        }
        return res;
      }, function (err) { return fail(i, err); });
    }
    return tryAt(0);
  }
  function failoverNote(res) {
    if (!res || !res.fellBack) return '';
    return 'অটো-বদল: "' + res.fellBackFrom + '" key কাজ করেনি — "' + res.usedKeyLabel + '" দিয়ে বানানো হয়েছে।';
  }
  /* Per-engine get/set — get returns the ACTIVE key (list first, old
     single key as fallback); set updates the ACTIVE entry's key (or the
     old single key when no list exists yet). Every existing caller
     keeps working unchanged. */
  function _setActiveKeyValue(engine, k) {
    var cfg = KEY_STORE_ENGINES[engine];
    if (!cfg) return;
    k = (k || '').trim();
    var list = _readKeyList(engine);
    if (list.length) {
      var aid = getActiveKeyId(engine);
      for (var i = 0; i < list.length; i++) if (list[i].id === aid) list[i].key = k;
      _writeKeyList(engine, list);
    } else {
      try { localStorage.setItem(cfg.single, k); } catch (e) {}
    }
  }
  function getGeminiKey() { return getActiveKey('gemini'); }
  function setGeminiKey(k) { _setActiveKeyValue('gemini', k); }

  /* ---------- ElevenLabs (BYOK, free tier) ----------
     Free: 10,000 credits/month (~10 min), 1 credit/char, NO commercial
     licence on free, attribution required. Bengali is among the 90+
     languages on eleven_v4, but there is NO named Bengali voice —
     voices are UUIDs from GET /v1/voices; the user auditions them.
     CORS verified (access-control-allow-origin: *). MP3 out. */
  var ELEVEN_BASE = 'https://api.elevenlabs.io/v1';
  var ELEVEN_MODEL = 'eleven_v4';
  function getElevenKey() { return getActiveKey('elevenlabs'); }
  function setElevenKey(k) { _setActiveKeyValue('elevenlabs', k); }
  function elevenLabsVoices(apiKey) {
    /* auto-failover (Phase 17): tries the saved keys in order */
    return _withKeyFailover('elevenlabs', apiKey, function (entry) { return _elevenLabsVoicesWithKey(entry.key); },
      'ElevenLabs key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _elevenLabsVoicesWithKey(apiKey) {
    if (!apiKey || apiKey.trim().length < 10) {
      return Promise.reject(new Error('ElevenLabs key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    return fetch(ELEVEN_BASE + '/voices', {
      headers: { 'xi-api-key': apiKey.trim() }
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) {
          var msg = 'ElevenLabs ভয়েস তালিকা ব্যর্থ (' + r.status + ')';
          if (r.status === 401) msg += ' — key ভুল বা মেয়াদ শেষ।';
          else { try { var j = JSON.parse(t); if (j.detail && j.detail.message) msg += ': ' + j.detail.message; } catch (e) {} }
          throw _httpError(msg, r.status);
        });
      }
      return r.json();
    }).then(function (j) {
      var list = (j && j.voices) || [];
      return list.map(function (v) {
        var lang = (v.labels && v.labels.language) || '';
        return { id: v.voice_id, label: v.name + (lang ? ' (' + lang + ')' : ''), name: v.name };
      });
    });
  }
  function elevenLabsTtsMp3(opts) {
    /* opts: { text, voiceId, apiKey, speed (0.7–1.2), stability,
               similarity, onProgress } — MP3 frames concatenate like Edge.
       auto-failover (Phase 17): tries the saved keys in order. */
    return _withKeyFailover('elevenlabs', opts.apiKey, function (entry) {
      var o = {}; for (var k in opts) o[k] = opts[k]; o.apiKey = entry.key;
      return _elevenLabsTtsMp3WithKey(o);
    }, 'ElevenLabs key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _elevenLabsTtsMp3WithKey(opts) {
    if (!opts.apiKey || opts.apiKey.trim().length < 10) {
      return Promise.reject(new Error('ElevenLabs key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    if (!opts.voiceId) return Promise.reject(new Error('ElevenLabs ভয়েস বাছা হয়নি — আগে ভয়েস তালিকা এনে একটি ভয়েস বাছুন।'));
    var chunks = chunkText(opts.text || '', 3000);
    var results = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        return fetch(ELEVEN_BASE + '/text-to-speech/' + encodeURIComponent(opts.voiceId), {
          method: 'POST',
          headers: { 'xi-api-key': opts.apiKey.trim(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: chunk,
            model_id: ELEVEN_MODEL,
            voice_settings: {
              stability: (opts.stability != null ? opts.stability : 0.5),
              similarity_boost: (opts.similarity != null ? opts.similarity : 0.75),
              speed: Math.min(1.2, Math.max(0.7, (opts.speed != null ? opts.speed : 1)))
            },
            output_format: 'mp3_44100_128'
          })
        }).then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'ElevenLabs ব্যর্থ (' + r.status + ')';
              if (r.status === 401) msg += ' — key ভুল বা মেয়াদ শেষ।';
              else if (r.status === 402) msg += ' — ফ্রি ক্রেডিট (১০,০০০/মাস) শেষ। আগামী মাসে আবার পাবেন, অথবা Starter নিন।';
              else if (r.status === 429) msg += ' — বেশি অনুরোধ হচ্ছে, একটু পরে আবার চেষ্টা করুন।';
              else { try { var j = JSON.parse(t); if (j.detail && j.detail.message) msg += ': ' + j.detail.message; } catch (e) {} }
              throw _httpError(msg, r.status);
            });
          }
          return r.blob();
        });
      }).then(function (blob) { results.push(blob); });
    });
    return chain.then(function () { return new Blob(results, { type: 'audio/mpeg' }); });
  }

  /* ---------- Cartesia (BYOK, direct browser calls — CORS-open) ----------
     Model sonic-3.6, Bengali language 'bn', MP3 out (128 kbps /
     44.1 kHz). Same endpoints/body as the desktop server
     (app/voice/server.ts): base has NO /v1/ prefix, headers are
     Bearer + X-Api-Key + Cartesia-Version 2026-08-14, voices are
     GET /voices (Bengali first, then the full list), TTS is
     POST /tts/bytes with { model_id, transcript, voice, language,
     output_format, generation_config: { speed } }. CORS verified
     2026-12-04 by curl (OPTIONS preflight on both endpoints returns
     Access-Control-Allow-Origin: * with all four headers allowed).
     Free tier: sign up at play.cartesia.ai — free credits on signup. */
  var CARTESIA_BASE = 'https://api.cartesia.ai';
  var CARTESIA_VERSION = '2026-08-14';
  var CARTESIA_MODEL = 'sonic-3.6';
  function getCartesiaKey() { return getActiveKey('cartesia'); }
  function setCartesiaKey(k) { _setActiveKeyValue('cartesia', k); }
  function cartesiaHeaders(apiKey) {
    return {
      'Authorization': 'Bearer ' + apiKey.trim(),
      'X-Api-Key': apiKey.trim(),
      'Cartesia-Version': CARTESIA_VERSION,
      'Content-Type': 'application/json'
    };
  }
  function cartesiaVoices(apiKey) {
    /* auto-failover (Phase 17): tries the saved keys in order */
    return _withKeyFailover('cartesia', apiKey, function (entry) { return _cartesiaVoicesWithKey(entry.key); },
      'Cartesia key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _cartesiaVoicesWithKey(apiKey) {
    if (!apiKey || apiKey.trim().length < 10) {
      return Promise.reject(new Error('Cartesia key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    function fetchPage(qs) {
      return fetch(CARTESIA_BASE + '/voices' + qs, { headers: cartesiaHeaders(apiKey) })
        .then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'Cartesia ভয়েস তালিকা ব্যর্থ (' + r.status + ')';
              if (r.status === 401) msg += ' — key ভুল বা মেয়াদ শেষ।';
              else if (r.status === 402) msg += ' — ক্রেডিট শেষ।';
              else if (r.status === 429) msg += ' — বেশি অনুরোধ হচ্ছে, একটু পরে আবার চেষ্টা করুন।';
              else if (t) msg += ': ' + t.slice(0, 200);
              throw _httpError(msg, r.status);
            });
          }
          return r.json();
        }).then(function (j) {
          var list = (j && j.data) || [];
          return list.filter(function (v) { return v && v.id; }).map(function (v) {
            return { id: v.id, label: (v.name || v.id) + (v.language ? ' (' + v.language + ')' : ''), name: v.name || v.id };
          });
        });
    }
    /* Bengali-capable voices first; if none, fall back to the full list
       (same as the desktop server). */
    return fetchPage('?language=bn&limit=100').then(function (voices) {
      if (voices.length) return voices;
      return fetchPage('?limit=100');
    });
  }
  function cartesiaTtsMp3(opts) {
    /* opts: { text, voiceId, apiKey, speed (0.6–1.5), onProgress } —
       MP3 chunks concatenate like ElevenLabs.
       auto-failover (Phase 17): tries the saved keys in order. */
    return _withKeyFailover('cartesia', opts.apiKey, function (entry) {
      var o = {}; for (var k in opts) o[k] = opts[k]; o.apiKey = entry.key;
      return _cartesiaTtsMp3WithKey(o);
    }, 'Cartesia key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _cartesiaTtsMp3WithKey(opts) {
    if (!opts.apiKey || opts.apiKey.trim().length < 10) {
      return Promise.reject(new Error('Cartesia key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    if (!opts.voiceId) return Promise.reject(new Error('Cartesia ভয়েস বাছা হয়নি — আগে ভয়েস তালিকা এনে একটি ভয়েস বাছুন।'));
    var speed = (opts.speed != null && opts.speed >= 0.6 && opts.speed <= 1.5) ? opts.speed : 1;
    var chunks = chunkText(opts.text || '', 3000);
    var results = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        return fetch(CARTESIA_BASE + '/tts/bytes', {
          method: 'POST',
          headers: cartesiaHeaders(opts.apiKey),
          body: JSON.stringify({
            model_id: CARTESIA_MODEL,
            transcript: chunk,
            voice: opts.voiceId,
            language: 'bn',
            output_format: { container: 'mp3', bit_rate: 128000, sample_rate: 44100 },
            generation_config: { speed: speed }
          })
        }).then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'Cartesia ব্যর্থ (' + r.status + ')';
              if (r.status === 401) msg += ' — key ভুল বা মেয়াদ শেষ।';
              else if (r.status === 402) msg += ' — ক্রেডিট শেষ।';
              else if (r.status === 429) msg += ' — বেশি অনুরোধ হচ্ছে, একটু পরে আবার চেষ্টা করুন।';
              else if (t) msg += ': ' + t.slice(0, 200);
              throw _httpError(msg, r.status);
            });
          }
          return r.blob();
        });
      }).then(function (blob) { results.push(blob); });
    });
    return chain.then(function () { return new Blob(results, { type: 'audio/mpeg' }); });
  }

  /* ---------- Fish Audio (BYOK, direct browser calls — CORS-open) ----------
     TTS: POST /v1/tts, Bearer key, model via the `model` HEADER
     (s3-pro-free = free developer tier; s3-pro = paid default — the
     header is used so a free key works without a 402). Body:
     { text, reference_id, format: 'mp3', language: 'bn',
       latency: 'balanced', mp3_bitrate: 128 }.
     Voice list: GET /model (NO /v1/ prefix — the official OpenAPI at
     https://api.fish.audio/openapi.json lists it at /model), response
     { total, items: [{ _id, title, languages }] }. The list fetches
     TWO sets and merges them (own first): the user's OWN workspace
     voices (self=true) AND public Bangla voices (language=bn,
     sort_by=score — the OpenAPI's `language` query param). Public
     items are client-side filtered to languages containing bn, and
     deduped by _id. If the public fetch fails, own voices still
     return; only if BOTH fail does the list error. Each voice gets
     a `source` field ('own' | 'public') and a label tag
     (⭐ নিজের / 🌐 পাবলিক). CORS verified 2026-12-04 by curl:
     OPTIONS preflight on /v1/tts returns Access-Control-Allow-Origin: *
     (authorization, content-type, model all allowed), so direct
     browser calls work. Free tier: sign up at fish.audio. */
  var FISH_BASE = 'https://api.fish.audio';
  var FISH_MODEL = 's3-pro-free';
  /* Phase 20: Together AI (image engine) — browser-direct calls work
     (CORS verified 2026-12-05 by curl: OPTIONS on
     /v1/images/generations returns Access-Control-Allow-Origin: *,
     POST/OPTIONS + authorization/content-type allowed). PAID: $0 free
     credit — an API key requires a $25 purchase (account
     mygpt5.2@gmail.com got $0.00, no free credit). */
  var TOGETHER_BASE = 'https://api.together.xyz';
  function getFishKey() { return getActiveKey('fish'); }
  function setFishKey(k) { _setActiveKeyValue('fish', k); }
  function fishVoices(apiKey) {
    /* auto-failover (Phase 17): tries the saved keys in order */
    return _withKeyFailover('fish', apiKey, function (entry) { return _fishVoicesWithKey(entry.key); },
      'Fish Audio key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _fishVoicesWithKey(apiKey) {
    if (!apiKey || apiKey.trim().length < 10) {
      return Promise.reject(new Error('Fish Audio key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    var key = apiKey.trim();
    function fetchModels(url) {
      return fetch(url, {
        headers: { 'Authorization': 'Bearer ' + key }
      }).then(function (r) {
        if (!r.ok) {
          return r.text().then(function (t) {
            var msg = 'Fish Audio ভয়েস তালিকা ব্যর্থ (' + r.status + ')';
            if (r.status === 401) msg += ' — key ভুল বা মেয়াদ শেষ।';
            else if (r.status === 402) msg += ' — ক্রেডিট শেষ।';
            else if (r.status === 429) msg += ' — বেশি অনুরোধ হচ্ছে, একটু পরে আবার চেষ্টা করুন।';
            else { try { var j = JSON.parse(t); if (j.message) msg += ': ' + j.message; } catch (e) {} }
            throw _httpError(msg, r.status);
          });
        }
        return r.json();
      }).then(function (j) { return (j && j.items) || []; });
    }
    function toVoice(m, source) {
      var langs = (m.languages || []).join(', ');
      var tag = source === 'own' ? '⭐ নিজের' : '🌐 পাবলিক';
      return {
        id: m._id,
        label: tag + ' ' + (m.title || m._id) + (langs ? ' (' + langs + ')' : ''),
        name: m.title || m._id,
        source: source
      };
    }
    function isBangla(m) {
      var langs = (m.languages || []).map(function (l) { return String(l).toLowerCase(); });
      if (!langs.length) return true;
      return langs.some(function (l) { return l === 'bn' || l === 'bengali' || l.indexOf('bn-') === 0; });
    }
    var ownP = fetchModels(FISH_BASE + '/model?self=true&page_size=100')
      .then(function (items) { return { ok: true, items: items }; }, function (e) { return { ok: false, err: e }; });
    var pubP = fetchModels(FISH_BASE + '/model?language=bn&page_size=100&sort_by=score')
      .then(function (items) { return { ok: true, items: items }; }, function (e) { return { ok: false, err: e }; });
    return Promise.all([ownP, pubP]).then(function (results) {
      if (!results[0].ok && !results[1].ok) throw results[0].err;
      var seen = {};
      var out = [];
      (results[0].ok ? results[0].items : []).forEach(function (m) {
        if (m && m._id && !seen[m._id]) { seen[m._id] = 1; out.push(toVoice(m, 'own')); }
      });
      (results[1].ok ? results[1].items : []).forEach(function (m) {
        if (!m || !m._id || seen[m._id] || !isBangla(m)) return;
        seen[m._id] = 1; out.push(toVoice(m, 'public'));
      });
      return out;
    });
  }
  function fishTtsMp3(opts) {
    /* opts: { text, voiceId, apiKey, onProgress } — MP3 128 kbps, bn.
       auto-failover (Phase 17): tries the saved keys in order. */
    return _withKeyFailover('fish', opts.apiKey, function (entry) {
      var o = {}; for (var k in opts) o[k] = opts[k]; o.apiKey = entry.key;
      return _fishTtsMp3WithKey(o);
    }, 'Fish Audio key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _fishTtsMp3WithKey(opts) {
    if (!opts.apiKey || opts.apiKey.trim().length < 10) {
      return Promise.reject(new Error('Fish Audio key দেওয়া হয়নি। আপনার নিজের key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    if (!opts.voiceId) return Promise.reject(new Error('Fish Audio ভয়েস বাছা হয়নি — আগে ভয়েস তালিকা এনে একটি ভয়েস বাছুন।'));
    var chunks = chunkText(opts.text || '', 3000);
    var results = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        return fetch(FISH_BASE + '/v1/tts', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + opts.apiKey.trim(),
            'Content-Type': 'application/json',
            'model': FISH_MODEL
          },
          body: JSON.stringify({
            text: chunk,
            reference_id: opts.voiceId,
            format: 'mp3',
            language: 'bn',
            latency: 'balanced',
            mp3_bitrate: 128
          })
        }).then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'Fish Audio ব্যর্থ (' + r.status + ')';
              if (r.status === 401) msg += ' — key ভুল বা মেয়াদ শেষ।';
              else if (r.status === 402) msg += ' — ক্রেডিট শেষ (s3-pro-free ফ্রি সীমা)।';
              else if (r.status === 429) msg += ' — বেশি অনুরোধ হচ্ছে, একটু পরে আবার চেষ্টা করুন।';
              else { try { var j = JSON.parse(t); if (j.message) msg += ': ' + j.message; } catch (e) {} }
              throw _httpError(msg, r.status);
            });
          }
          return r.blob();
        });
      }).then(function (blob) { results.push(blob); });
    });
    return chain.then(function () { return new Blob(results, { type: 'audio/mpeg' }); });
  }

  /* ---------- key check (Phase 17) ----------
     Cheap READ-ONLY validation — never a TTS generation, so no credits
     are burned. ElevenLabs: GET /v1/user; Fish: GET /model?page_size=1;
     Cartesia: GET /voices?limit=1; Gemini: GET /v1beta/models?key=...
     checkApiKey() resolves { ok, status, message } (it never rejects
     for HTTP errors — the page shows the honest result inline).
     recordKeyCheckResult() stores lastChecked + checkOk on the saved
     entry so the dropdown can show a ✅ / ⚠️ badge. Saving is never
     blocked by a failed check — the key is saved anyway with a
     "যাচাই ব্যর্থ" badge. */
  function _checkMessage(status) {
    if (status === 200) return '✅ Key কাজ করছে';
    if (status === 400) return 'key ভুল বা মেয়াদ শেষ।';
    if (status === 401) return 'key ভুল বা মেয়াদ শেষ।';
    if (status === 402) return 'ক্রেডিট শেষ।';
    if (status === 403) return 'key-র অনুমতি নেই — API সক্রিয় আছে কি না দেখুন।';
    if (status === 429) return 'বেশি অনুরোধ হচ্ছে — একটু পরে আবার চেষ্টা করুন।';
    if (status === 0) return 'নেটওয়ার্ক সমস্যা — ইন্টারনেট যাচাই করুন।';
    return 'যাচাই ব্যর্থ (' + status + ')।';
  }
  function checkApiKey(engine, key) {
    var k = (key || '').trim();
    if (k.length < 10) return Promise.resolve({ ok: false, status: 0, message: 'সঠিক key দিন (অন্তত ১০ অক্ষর)।' });
    var url, headers;
    if (engine === 'elevenlabs') { url = ELEVEN_BASE + '/user'; headers = { 'xi-api-key': k }; }
    else if (engine === 'fish') { url = FISH_BASE + '/model?page_size=1'; headers = { 'Authorization': 'Bearer ' + k }; }
    else if (engine === 'cartesia') { url = CARTESIA_BASE + '/voices?limit=1'; headers = cartesiaHeaders(k); }
    else if (engine === 'gemini') { url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(k); headers = {}; }
    else if (engine === 'together') { url = TOGETHER_BASE + '/v1/models'; headers = { 'Authorization': 'Bearer ' + k }; }
    else if (engine === 'cloudflare') {
      /* No browser probe exists: api.cloudflare.com answers 405 to
         OPTIONS, so a browser-direct check is CORS-blocked. The key
         is checked server-side on desktop (POST
         /api/cloudflare/keys/check) — never pretend a browser check
         ran. */
      return Promise.resolve({ ok: false, status: 0, message: 'Cloudflare key যাচাই শুধু ডেস্কটপ অ্যাপে হয় — ব্রাউজার থেকে Cloudflare API-তে সরাসরি যাওয়া যায় না।' });
    }
    else return Promise.resolve({ ok: false, status: 0, message: 'অজানা ইঞ্জিন।' });
    return fetch(url, { headers: headers }).then(function (r) {
      return { ok: r.ok, status: r.status, message: r.ok ? '✅ Key কাজ করছে' : _checkMessage(r.status) };
    }, function () {
      return { ok: false, status: 0, message: _checkMessage(0) };
    });
  }
  function recordKeyCheckResult(engine, key, result) {
    var k = (key || '').trim();
    if (!k) return false;
    var list = _readKeyList(engine);
    var found = false;
    list.forEach(function (e) {
      if (e.key === k) {
        e.lastChecked = Date.now();
        e.checkOk = !!(result && result.ok);
        e.checkStatus = (result && result.status) || 0;
        found = true;
      }
    });
    if (found) _writeKeyList(engine, list);
    return found;
  }
  function checkBadgeFor(entry) {
    if (!entry) return '';
    if (entry.checkOk === true) return ' ✅';
    if (entry.checkOk === false) return ' ⚠️';
    return '';
  }

  /* ---------- small helpers ---------- */
  function uuidHex() {
    if (global.crypto && global.crypto.randomUUID) {
      return global.crypto.randomUUID().replace(/-/g, '');
    }
    var s = '';
    for (var i = 0; i < 32; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)];
    return s;
  }

  function edgeDateString() {
    /* JavaScript-style UTC date string, as the Edge TTS protocol expects:
       "Mon Dec 02 2026 12:00:00 GMT+0000 (Coordinated Universal Time)" */
    var d = new Date();
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return days[d.getUTCDay()] + ' ' + months[d.getUTCMonth()] + ' ' + p(d.getUTCDate())
      + ' ' + d.getUTCFullYear() + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes())
      + ':' + p(d.getUTCSeconds()) + ' GMT+0000 (Coordinated Universal Time)';
  }

  /* ---------- Sec-MS-GEC tokens (v2 current, v1 legacy) ----------
     Both tokens hash the same input string: Windows FILETIME ticks of
     the current time rounded down to a 5-minute window, concatenated
     with TRUSTED_CLIENT_TOKEN. Ticks are computed with BigInt so the
     17-digit value is exact (a plain JS number happens to be exact
     here too — the value is a multiple of 3e9 — but BigInt removes
     all doubt). Verified against the Python edge-tts 7.4.2 reference
     for fixed timestamps (see the token test vectors in the repo
     history of this fix); the v2 form is a port of that library's
     drm.py: a SHA-256 compression with a tweaked initial state and
     one tweaked round constant (K[14]), plus a CS64 checksum. */

  var _SHA256_INITIAL = [0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19];
  var _SHA256_STATE = [0xFD9FBEA2, 0x91243CE7, 0xBE499094, 0xCD2E1E0A, 0x6C006F49, 0x04BD35AB, 0xFEB0A7E4, 0x03EFFBD2];
  var _SHA256_SCHEDULE = [0xEB24BF9E, 0x1558691F, 0xA0C09EE2, 0x0CFA32BA, 0xA622EE8C, 0xD1DD9491, 0xC0DD25A0, 0xF9E70AB6, 0xF0C31573, 0x7058CE4E, 0x7188E606, 0x00E5AB33, 0xD258B060, 0x72766564];
  var _SHA256_K = [0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5, 0x3956C25B, 0x59F111F1, 0x923F82A4, 0xAB1C5ED5, 0xD807AA98, 0x12835B01, 0x243185BE, 0x550C7DC3, 0x72BE5D74, 0x80DEB1FE, 0x9BDC06A7, 0xC19BF174, 0xE49B69C1, 0xEFBE4786, 0x0FC19DC6, 0x240CA1CC, 0x2DE92C6F, 0x4A7484AA, 0x5CB0A9DC, 0x76F988DA, 0x983E5152, 0xA831C66D, 0xB00327C8, 0xBF597FC7, 0xC6E00BF3, 0xD5A79147, 0x06CA6351, 0x14292967, 0x27B70A85, 0x2E1B2138, 0x4D2C6DFC, 0x53380D13, 0x650A7354, 0x766A0ABB, 0x81C2C92E, 0x92722C85, 0xA2BFE8A1, 0xA81A664B, 0xC24B8B70, 0xC76C51A3, 0xD192E819, 0xD6990624, 0xF40E3585, 0x106AA070, 0x19A4C116, 0x1E376C08, 0x2748774C, 0x34B0BCB5, 0x391C0CB3, 0x4ED8AA4A, 0x5B9CCA4F, 0x682E6FF3, 0x748F82EE, 0x78A5636F, 0x84C87814, 0x8CC70208, 0x90BEFFFA, 0xA4506CEB, 0xBEF9A3F7, 0xC67178F2];
  var _SHA256_ADJUSTMENT = 0xC9DC06A7;
  var _SHA256_SIGMA0_ADJ = 0x059C0B80;
  var _SHA256_SIGMA1_ADJ = 0x000B92C0;
  var _CS64_COEFFS = [[0xE82E91B1, 0xB32700D0], [0x44DE24C6, 0x88DFF51D], [0x3BEB65BC, 0x29514038], [0xC89C5933, 0xB328CBDF], [0x8D1EC211, 0xD405B4D5], [0x314EF5D5, 0x26E55F3C], [0xE92491B1, 0x607801C6], [0xF0A5B9D5, 0x82B2C1FB], [0x06064CF3, 0xFA51A3DA], [0xDA79FA60, 0x207CC464], [0xBED20560, 0x3C3C74F3], [0x89F9C9F8, 0xD2D14B61], [0x35FA38C6, 0xBB04A2C1], [0xCB49E3C6, 0xC5626167]];
  var _CS64_FACTOR = 0x82893933;
  var _CS64_ADJ0 = 0xF2F90B1A;
  var _CS64_ADJ1 = 0x0B1A0000;

  function _rotr32(x, n) { return (x >>> n) | (x << (32 - n)); }
  function _sigma0msg(x) { return (_rotr32(x, 7) ^ _rotr32(x, 18) ^ (x >>> 3)) | 0; }
  function _sigma1msg(x) { return (_rotr32(x, 17) ^ _rotr32(x, 19) ^ (x >>> 10)) | 0; }
  function _sha256Expand(w, firstWord) {
    for (var i = firstWord; i < 64; i++) {
      w[i] = (_sigma1msg(w[i - 2]) + w[i - 7] + _sigma0msg(w[i - 15]) + w[i - 16]) | 0;
    }
  }
  function _sha256Rounds(state, w, firstRound, K) {
    var a = state[0], b = state[1], c = state[2], d = state[3];
    var e = state[4], f = state[5], g = state[6], h = state[7];
    for (var i = firstRound; i < 64; i++) {
      var S1 = (_rotr32(e, 6) ^ _rotr32(e, 11) ^ _rotr32(e, 25)) | 0;
      var ch = (e & f) ^ (~e & g);
      var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      var S0 = (_rotr32(a, 2) ^ _rotr32(a, 13) ^ _rotr32(a, 22)) | 0;
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    return [a, b, c, d, e, f, g, h];
  }
  function _addState(s, w) {
    var out = new Array(8);
    for (var i = 0; i < 8; i++) out[i] = (s[i] + w[i]) | 0;
    return out;
  }
  function _u32be(bytes, off) {
    return ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) | 0;
  }
  function _sha256InitV2(first7) {
    var w = new Array(64);
    for (var z = 0; z < 64; z++) w[z] = 0;
    w[14] = ((first7[0] << 16) | (first7[1] << 8) | first7[2]) | 0;
    w[15] = _u32be(first7, 3);
    var index, value;
    for (index = 16; index < 30; index++) {
      value = _SHA256_SCHEDULE[index - 16];
      if (index - 2 >= 14) {
        value = (value + (index === 16 ? (_sigma1msg(w[index - 2]) ^ _SHA256_SIGMA1_ADJ) : _sigma1msg(w[index - 2]))) | 0;
      }
      if (index - 7 >= 14) value = (value + w[index - 7]) | 0;
      if (index - 15 >= 14) {
        value = (value + (index === 29 ? (_sigma0msg(w[index - 15]) ^ _SHA256_SIGMA0_ADJ) : _sigma0msg(w[index - 15]))) | 0;
      }
      w[index] = value | 0;
    }
    w[30] = (_sigma1msg(w[28]) + w[23] + _sigma0msg(w[15]) + w[14] + _SHA256_ADJUSTMENT - _SHA256_K[14]) | 0;
    _sha256Expand(w, 31);
    var Kblock = _SHA256_K.slice();
    Kblock[14] = _SHA256_ADJUSTMENT;
    return _addState(_SHA256_INITIAL, _sha256Rounds(_SHA256_STATE, w, 14, Kblock));
  }
  function _sha256DigestV2(data) {
    if (data.length < 7) throw new Error('token data too short');
    var length = 57 + data.length;
    var padZeros = (((55 - length) % 64) + 64) % 64;
    var padded = [];
    var i;
    for (i = 7; i < data.length; i++) padded.push(data[i]);
    padded.push(0x80);
    for (i = 0; i < padZeros; i++) padded.push(0);
    var bitLen = length * 8;
    var hi = Math.floor(bitLen / 4294967296);
    var lo = bitLen >>> 0;
    padded.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
                (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var state = _sha256InitV2(data.slice(0, 7));
    for (var off = 0; off < padded.length; off += 64) {
      var w = new Array(64);
      for (i = 0; i < 16; i++) w[i] = _u32be(padded, off + i * 4);
      _sha256Expand(w, 16);
      state = _addState(state, _sha256Rounds(state, w, 0, _SHA256_K));
    }
    var out = [];
    for (i = 0; i < 8; i++) {
      var v = state[i] >>> 0;
      out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
    }
    return out;
  }
  function _rol16(v) { v = v | 0; return ((v << 16) | (v >>> 16)) | 0; }
  function _wordsLe4Even(data) {
    var bytes = [0].concat(data);
    while (bytes.length % 4 !== 0) bytes.push(0);
    var words = [];
    for (var i = 0; i < bytes.length; i += 4) {
      words.push((bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24)) | 0);
    }
    if (words.length % 2) words.push(0);
    return words;
  }
  function _cs64Digest(data, digest) {
    var keyA = (((digest[0] | (digest[1] << 8) | (digest[2] << 16) | (digest[3] << 24)) | 0) | 1);
    var keyB = (((digest[4] | (digest[5] << 8) | (digest[6] << 16) | (digest[7] << 24)) | 0) | 1);
    var factors = [Math.imul(keyA, _CS64_FACTOR) | 0, Math.imul(keyB, _CS64_FACTOR) | 0];
    var terms = [], offsets = [];
    var i;
    for (i = 0; i < _CS64_COEFFS.length; i++) {
      terms.push(Math.imul(_CS64_COEFFS[i][0], factors[i % 2]) | 0);
      offsets.push(_CS64_COEFFS[i][1]);
    }
    var words = _wordsLe4Even(data);
    for (i = 0; i < words.length; i++) {
      var word = words[i];
      var term = Math.imul(word, (i % 2 === 0 ? keyA : keyB)) | 0;
      var offset = Math.imul(_rol16(word), (i % 2 === 0 ? 0xEF0569FB : 0xC31713DB)) | 0;
      if (i === 0) {
        term = (term + Math.imul(_CS64_ADJ0, factors[0])) | 0;
        offset = (offset + _CS64_ADJ1) | 0;
      }
      terms.push(term | 0);
      offsets.push(offset | 0);
    }
    var swapAcc = 0, swapLast = 0, state = 0, acc = 0;
    for (i = 0; i < terms.length; i += 2) {
      var x = terms[i], y = terms[i + 1];
      var t = _rol16((offsets[i] + x) | 0);
      var q = Math.imul(t, 0x76F50F34) | 0;
      swapAcc = (swapAcc + ((Math.imul(_rol16(q), 0xC3EFEA97) + q) | 0)) | 0;
      t = _rol16((offsets[i + 1] + y) | 0);
      q = Math.imul(t, 0x1881CE3C) | 0;
      swapLast = (Math.imul(_rol16(q), 0x35BD1EC9) + q) | 0;
      swapAcc = (swapAcc + swapLast) | 0;
      state = (Math.imul(state, keyA) + x) | 0;
      state = Math.imul(_rol16(state), 0xCF98B111) | 0;
      state = Math.imul(_rol16(state), 0x87085B9F) | 0;
      state = Math.imul(_rol16(state), 0x12CEB96D) | 0;
      state = Math.imul(_rol16(state), 0x257E1D83) | 0;
      acc = (acc + state) | 0;
      t = (Math.imul(state, keyB) + y) | 0;
      t = Math.imul(_rol16(t), 0xA27416F5) | 0;
      t = Math.imul(_rol16(t), 0xD38396FF) | 0;
      state = Math.imul(_rol16((Math.imul(_rol16(t), 0x7C932B89) | 0)), 0xBFA49F69) | 0;
      acc = (acc + state) | 0;
    }
    return [swapLast ^ state, swapAcc ^ acc];
  }
  function _hexOfBytes(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += ('0' + (bytes[i] & 255).toString(16)).slice(-2);
    return s.toUpperCase();
  }
  function _tokenHashV2(data) {
    var digest = _sha256DigestV2(data);
    var cs = _cs64Digest(data, digest);
    var csBytes = [];
    var v, k;
    for (k = 0; k < 2; k++) {
      v = cs[k] >>> 0;
      csBytes.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
    }
    return { cs64: _hexOfBytes(csBytes), sha256: _hexOfBytes(digest) };
  }

  function edgeTicksString(unixSeconds) {
    /* Windows FILETIME ticks of the time rounded down to a 5-minute
       window, as an exact decimal string. */
    if (typeof BigInt === 'function') {
      var t = BigInt(Math.floor(unixSeconds)) + 11644473600n;
      t -= t % 300n;
      return (t * 10000000n).toString();
    }
    var t2 = Math.floor(unixSeconds) + 11644473600;
    t2 -= t2 % 300;
    return String(t2 * 10000000);
  }
  function asciiBytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 255);
    return out;
  }

  function generateSecMsGecV2(unixSeconds) {
    /* Current token (edge-tts 7.x): "<16 hex CS64>-<64 hex SHA-256>". */
    var h = _tokenHashV2(asciiBytes(edgeTicksString(unixSeconds) + EDGE_TRUSTED_CLIENT_TOKEN));
    return h.cs64 + '-' + h.sha256;
  }

  function sha256HexStd(ascii) {
    /* Plain standard SHA-256 (sync, no WebCrypto needed) — used for the
       legacy v1 token, and to keep the code working in non-secure
       contexts where crypto.subtle is unavailable. */
    var bytes = asciiBytes(ascii);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
               (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var state = _SHA256_INITIAL.slice();
    for (var off = 0; off < bytes.length; off += 64) {
      var w = new Array(64);
      for (var i = 0; i < 16; i++) w[i] = _u32be(bytes, off + i * 4);
      _sha256Expand(w, 16);
      state = _addState(state, _sha256Rounds(state, w, 0, _SHA256_K));
    }
    var out = '';
    for (var j = 0; j < 8; j++) out += ('00000000' + (state[j] >>> 0).toString(16)).slice(-8);
    return out.toUpperCase();
  }

  function generateSecMsGecV1(unixSeconds) {
    /* Legacy token (edge-tts 6.x): plain SHA-256 UPPERCASE hex. The
       server stopped accepting it in late 2026; kept only as the
       second-chance retry. */
    return sha256HexStd(edgeTicksString(unixSeconds) + EDGE_TRUSTED_CLIENT_TOKEN);
  }

  function edgeWssUrl(kind, endpoint, unixSeconds) {
    /* Browsers cannot set WebSocket headers, so all auth rides in the
       URL query string. ConnectionId is a fresh random UUID per socket.
       kind: 'v2' (current) or 'v1' (legacy retry) or 'none'.
       endpoint: 'bing' (library default) or 'msedge' (Oct 2026 new host,
       auth param Ocp-Apim-Subscription-Key, same token value).
       unixSeconds: token time base — adjacent 5-minute windows are used
       for the clock-skew retries (see edgeTtsOneChunk). */
    var nowSec = unixSeconds || Date.now() / 1000;
    var base;
    if (endpoint === 'msedge') {
      base = EDGE_WSS_BASE_NEW + '?Ocp-Apim-Subscription-Key=' + EDGE_TRUSTED_CLIENT_TOKEN
        + '&ConnectionId=' + uuidHex();
    } else {
      base = EDGE_WSS_BASE + '?TrustedClientToken=' + EDGE_TRUSTED_CLIENT_TOKEN
        + '&ConnectionId=' + uuidHex();
    }
    if (kind === 'v2') {
      return base + '&Sec-MS-GEC=' + generateSecMsGecV2(nowSec)
        + '&Sec-MS-GEC-Version=' + EDGE_SEC_MS_GEC_VERSION;
    }
    if (kind === 'v1') {
      return base + '&Sec-MS-GEC=' + generateSecMsGecV1(nowSec)
        + '&Sec-MS-GEC-Version=' + EDGE_SEC_MS_GEC_VERSION_V1;
    }
    return base;
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function chunkText(text, maxLen) {
    /* Split on sentence boundaries so no chunk exceeds maxLen chars. */
    var parts = String(text).split(/(?<=[।!?।\n])\s+/);
    var chunks = [];
    var cur = '';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      if ((cur + ' ' + p).trim().length > maxLen && cur.trim()) {
        chunks.push(cur.trim());
        cur = p;
      } else {
        cur = (cur ? cur + ' ' : '') + p;
      }
    }
    if (cur.trim()) chunks.push(cur.trim());
    return chunks.length ? chunks : [String(text)];
  }

  function concatBytes(arrays) {
    var total = 0, i;
    for (i = 0; i < arrays.length; i++) total += arrays[i].length;
    var out = new Uint8Array(total);
    var off = 0;
    for (i = 0; i < arrays.length; i++) { out.set(arrays[i], off); off += arrays[i].length; }
    return out;
  }

  /* ---------- Edge TTS (WebSocket, free, returns MP3) ---------- */
  function edgeSsml(text, voice, pitch, rate, volume) {
    return "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>"
      + "<voice name='" + voice + "'>"
      + "<prosody pitch='" + pitch + "' rate='" + rate + "' volume='" + (volume || '+0%') + "'>"
      + escapeXml(text)
      + '</prosody></voice></speak>';
  }

  function edgeTtsOneChunkAttempt(text, voice, pitch, rate, timeoutMs, url) {
    /* url is built by the caller (edgeTtsOneChunk) so one chunk can be
       retried on the other endpoint / another time window. */
    return new Promise(function (resolve, reject) {
      var audioParts = [];
      var finished = false;
      var opened = false; /* Phase 21: did the WebSocket handshake ever open? */
      var timer = null, connectTimer = null;
      var ws;
      try {
        ws = new WebSocket(url);
      } catch (e) {
        reject(new Error('WebSocket খোলা যায়নি: ' + (e.message || e)));
        return;
      }
      ws.binaryType = 'arraybuffer';

      function done(err, blob) {
        if (finished) return;
        finished = true;
        /* Phase 21: callers (ladder / probe) must know whether the
           socket ever opened — a handshake that never opened will
           fail the same way on every retry. */
        if (err) err.opened = opened;
        if (timer) clearTimeout(timer);
        if (connectTimer) clearTimeout(connectTimer);
        try { ws.close(); } catch (e) {}
        if (err) {
          if (!audioParts.length) err.noAudio = true; /* failed before any audio */
          reject(err);
        }
        else resolve(blob);
      }

      timer = setTimeout(function () {
        done(new Error('Edge TTS সাড়া দিচ্ছে না (timeout)। আবার চেষ্টা করুন, অথবা Gemini / ব্রাউজার ভয়েস ব্যবহার করুন।'));
      }, timeoutMs || 60000);

      /* Handshake stall guard: 10 s without an open socket = fail fast
         (the old code waited the full 60 s and left buttons disabled). */
      connectTimer = setTimeout(function () {
        done(new Error('Edge TTS সার্ভারে সংযোগ হচ্ছে না (১০ সেকেন্ডে সাড়া নেই)। নেটওয়ার্ক যাচাই করে আবার চেষ্টা করুন, অথবা Gemini / ব্রাউজার ভয়েস ব্যবহার করুন।'));
      }, 10000);

      ws.onopen = function () {
        opened = true;
        if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
        var configMsg = 'X-Timestamp:' + edgeDateString() + '\r\n'
          + 'Content-Type:application/json; charset=utf-8\r\n'
          + 'Path:speech.config\r\n\r\n'
          + '{"context":{"synthesis":{"audio":{"metadataoptions":'
          + '{"sentenceBoundaryEnabled":"true","wordBoundaryEnabled":"false"},'
          + '"outputFormat":"' + EDGE_AUDIO_FORMAT + '"}}}}\r\n';
        ws.send(configMsg);
        var ssmlMsg = 'X-RequestId:' + uuidHex() + '\r\n'
          + 'Content-Type:application/ssml+xml\r\n'
          + 'X-Timestamp:' + edgeDateString() + 'Z\r\n' /* trailing Z: an Edge quirk, kept by the desktop library in both 6.x and 7.x */
          + 'Path:ssml\r\n\r\n'
          + edgeSsml(text, voice, pitch, rate);
        ws.send(ssmlMsg);
      };

      ws.onmessage = function (ev) {
        try {
          if (typeof ev.data === 'string') {
            var idx = ev.data.indexOf('\r\n\r\n');
            var head = idx >= 0 ? ev.data.slice(0, idx) : ev.data;
            if (head.indexOf('Path:turn.end') !== -1) {
              /* Phase 29: turn.end with NO audio frames is a failure,
                 never an empty-blob "success". */
              if (!audioParts.length) {
                done(new Error('Edge TTS কোনো অডিও পাঠায়নি — এই ব্রাউজারে Edge ভয়েস কাজ নাও করতে পারে। Gemini key ব্যবহার করুন।'));
              } else {
                done(null, new Blob(audioParts, { type: 'audio/mpeg' }));
              }
            }
            /* turn.start / response / audio.metadata need no action here */
            return;
          }
          /* Binary frame: [2-byte big-endian header length][header][audio] */
          var bytes = new Uint8Array(ev.data);
          if (bytes.length < 4) return;
          var headerLen = (bytes[0] << 8) | bytes[1];
          var audioStart = 2 + headerLen;
          var headerText = '';
          if (audioStart <= bytes.length) {
            try { headerText = new TextDecoder().decode(bytes.slice(2, audioStart)); } catch (e) { headerText = ''; }
          }
          if (headerText.indexOf('Path:audio') === -1) {
            /* Fallback: find the header/body separator instead. */
            var sep = -1;
            for (var i = 2; i < bytes.length - 3; i++) {
              if (bytes[i] === 13 && bytes[i + 1] === 10 && bytes[i + 2] === 13 && bytes[i + 3] === 10) { sep = i; break; }
            }
            if (sep === -1) return;
            try { headerText = new TextDecoder().decode(bytes.slice(2, sep)); } catch (e2) { headerText = ''; }
            if (headerText.indexOf('Path:audio') === -1) return;
            audioStart = sep + 4;
          }
          var audio = bytes.slice(audioStart);
          if (audio.length) audioParts.push(audio);
        } catch (e) { /* ignore one bad frame */ }
      };

      ws.onerror = function () {
        if (!audioParts.length) {
          done(new Error('Edge TTS-এ সংযোগ করা যায়নি — এই ব্রাউজারে Edge ভয়েস কাজ নাও করতে পারে (সার্ভার সংযোগ প্রত্যাখ্যান করেছে, ব্যস্ত, অথবা প্রতি মিনিটের সীমা শেষ)। Gemini key ব্যবহার করুন, অথবা একটু পরে আবার চেষ্টা করুন।'));
        }
      };
      ws.onclose = function (ev) {
        /* Phase 21: read the close code/reason — ws.onerror gives no
           HTTP code, but onclose usually carries one (e.g. 1006). */
        if (!finished) {
          if (audioParts.length) done(null, new Blob(audioParts, { type: 'audio/mpeg' }));
          else {
            var code = ev && ev.code, reason = ev && ev.reason;
            var err = new Error('Edge TTS সংযোগটি অডিও ছাড়াই বন্ধ হয়ে গেছে'
              + (code ? ' (কোড ' + code + (reason ? ': ' + reason : '') + ')' : '')
              + '। আবার চেষ্টা করুন, অথবা Gemini / ব্রাউজার ভয়েস ব্যবহার করুন।');
            err.closeCode = code; err.closeReason = reason;
            done(err);
          }
        }
      };
    });
  }

  function edgeTtsOneChunk(text, voice, pitch, rate, timeoutMs) {
    /* Round-2 retry ladder (see the note at the top of this file). Each
       step runs ONLY if the previous one failed before any audio arrived
       (err.noAudio) — a failure AFTER audio started is not retried, the
       partial audio is kept by the caller path that closed the socket.
       Order: (1) library-default host, v2 token, current window;
       (2) new Oct-2026 host, v2 token — this combination was never tried
       from our pages before; (3) same, after an 8 s pause, because the
       service rate-limits rapid connections (~5 in a burst, ~15-20/min);
       (4) same host, after a 15 s pause, on the previous 5-minute
       window; (5) v2 token on the adjacent 5-minute windows — the browser
       cannot read the server Date header the Python library uses to
       correct clock skew, so adjacent windows are the equivalent;
       (6) legacy v1 token, last resort. Worst case the ladder takes
       ~a minute per chunk (handshake rejections fail fast, usually
       ~1 s each); a stalled handshake is cut off by the 10 s guard.
       Phase 21: if the handshake NEVER opened (err.opened === false),
       the remaining steps are skipped — they would 403 the same way
       (browser Origin / no Cookie / shared-egress-IP limit). Only a
       socket that opened and then closed is retried (rate/token
       suspicion). */
    var nowSec = Date.now() / 1000;
    var attempts = [
      { endpoint: 'bing', kind: 'v2', offset: 0, waitBefore: 0 },
      { endpoint: 'msedge', kind: 'v2', offset: 0, waitBefore: 0 },
      { endpoint: 'msedge', kind: 'v2', offset: 0, waitBefore: 8000 },
      { endpoint: 'bing', kind: 'v2', offset: -300, waitBefore: 15000 },
      { endpoint: 'msedge', kind: 'v2', offset: 300, waitBefore: 0 },
      { endpoint: 'bing', kind: 'v1', offset: 0, waitBefore: 0 }
    ];
    var lastErr = null;
    var result = null;
    var handshakeDead = false; /* Phase 21: handshake never opened — stop the ladder */
    var chain = Promise.resolve();
    attempts.forEach(function (att) {
      chain = chain.then(function () {
        if (result || handshakeDead) return;
        var wait = att.waitBefore
          ? new Promise(function (res) { setTimeout(res, att.waitBefore); })
          : Promise.resolve();
        return wait.then(function () {
          var url;
          try {
            url = edgeWssUrl(att.kind, att.endpoint, nowSec + att.offset);
          } catch (e) {
            throw new Error('Edge টোকেন বানানো যায়নি: ' + (e.message || e));
          }
          return edgeTtsOneChunkAttempt(text, voice, pitch, rate, timeoutMs, url);
        }).then(function (blob) { result = blob; })
        .catch(function (err) {
          if (err && err.noAudio) {
            lastErr = err;
            if (err.opened === false) handshakeDead = true;
            return;
          }
          throw err;
        });
      });
    });
    return chain.then(function () {
      if (result) return result;
      throw lastErr || new Error('Edge TTS ব্যর্থ।');
    });
  }

  /* Phase 21: probe-first — ONE short attempt (bing host, v2 token,
     10 s timeout) so the page can tell the user Edge is down BEFORE
     running the full ladder on every scene. Resolves with the audio
     blob on success; rejects with err.opened === false when the
     handshake never opened (the usual failure in browsers). */
  function edgeTtsProbe(text) {
    var url = edgeWssUrl('v2', 'bing', Date.now() / 1000);
    return edgeTtsOneChunkAttempt(text || 'পরীক্ষা', 'bn-BD-NabanitaNeural', '+0Hz', '+0%', 10000, url);
  }

  function edgeTtsMp3(opts) {
    /* opts: { text, voice, pitch, rate, speed, volume,
               onProgress(chunkIndex, chunkCount),
               onChunkError(chunkIndex, chunkCount, error) }
       speed: 0.75–1.25 multiplier from the UI (v3.0). Edge SSML takes a
       percent rate, so the multiplier becomes extra percent and is ADDED
       to the preset's own rate (never silently replaced) — honest speed.
       Per-chunk reporting: a failed chunk is reported through
       onChunkError AND attached to the thrown error as
       err.failedChunks = [{ chunkIndex, chunkCount, message }] so a
       caller that builds voices scene-by-scene (AI Video Maker) can
       say exactly which scene got no voice instead of hiding it.
       The error also carries err.engine = 'edge' and err.noAudio
       when no audio was produced at all. */
    var baseRate = parseInt(String(opts.rate || '+0%').replace('%', ''), 10) || 0;
    var speedPct = (opts.speed && opts.speed !== 1) ? Math.round((opts.speed - 1) * 100) : 0;
    var effRate = (baseRate + speedPct >= 0 ? '+' : '') + (baseRate + speedPct) + '%';
    if (!String(opts.text || '').trim()) {
      var emptyErr = new Error('ভয়েসের লেখা খালি — আগে লেখা দিন।');
      emptyErr.engine = 'edge'; emptyErr.noAudio = true;
      return Promise.reject(emptyErr);
    }
    var chunks = chunkText(opts.text || '', 1500);
    var results = [];
    var failedChunks = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        return edgeTtsOneChunk(chunk, opts.voice, opts.pitch || '+0Hz', effRate);
      }).then(function (blob) { results.push(blob); })
      .catch(function (err) {
        var rec = { chunkIndex: i + 1, chunkCount: chunks.length, message: (err && err.message) || String(err) };
        failedChunks.push(rec);
        if (opts.onChunkError) { try { opts.onChunkError(rec.chunkIndex, rec.chunkCount, err); } catch (e) {} }
        var wrapped = err instanceof Error ? err : new Error(String(err));
        wrapped.engine = 'edge';
        wrapped.failedChunks = failedChunks.slice();
        if (!results.length) wrapped.noAudio = true;
        throw wrapped;
      });
    });
    return chain.then(function () {
      /* MP3 frames concatenate cleanly into one valid MP3 file.
         Phase 29: a zero-byte result is a failure, never a success. */
      var blob = new Blob(results, { type: 'audio/mpeg' });
      if (!blob.size) {
        var err = new Error('Edge TTS খালি অডিও ফেরত দিয়েছে — এই ব্রাউজারে Edge ভয়েস কাজ নাও করতে পারে। Gemini key ব্যবহার করুন।');
        err.engine = 'edge'; err.noAudio = true;
        throw err;
      }
      return blob;
    });
  }

  /* ---------- Gemini TTS (BYOK, returns WAV) ---------- */
  function pcm16ToWav(pcmBytes, sampleRate) {
    var rate = sampleRate || 24000;
    var dataLen = pcmBytes.length;
    var buf = new ArrayBuffer(44 + dataLen);
    var v = new DataView(buf);
    function wstr(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    wstr(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    wstr(36, 'data'); v.setUint32(40, dataLen, true);
    new Uint8Array(buf, 44).set(pcmBytes);
    return new Blob([buf], { type: 'audio/wav' });
  }

  function base64ToBytes(b64) {
    var bin = atob(b64.replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function geminiTtsWav(opts) {
    /* opts: { text, voice, apiKey, onProgress } — key goes in the URL query
       only (same pattern as the desktop app); never stored in this file.
       v3.0: languageCode 'bn-BD' (Bengali–Bangladesh, GA) is sent so the
       model does not guess the language; each request is counted locally
       because the free tier is only ~10/day — the caller shows the
       counter before the user starts a 12-scene video.
       auto-failover (Phase 17): tries the saved keys in order. */
    return _withKeyFailover('gemini', opts.apiKey, function (entry) {
      var o = {}; for (var k in opts) o[k] = opts[k]; o.apiKey = entry.key;
      return _geminiTtsWavWithKey(o);
    }, 'Gemini key দেওয়া হয়নি। আপনার নিজের Gemini API key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _geminiTtsWavWithKey(opts) {
    if (!opts.apiKey || opts.apiKey.trim().length < 10) {
      return Promise.reject(new Error('Gemini key দেওয়া হয়নি। আপনার নিজের Gemini API key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    var chunks = chunkText(opts.text || '', 3000);
    var pcmParts = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        recordGeminiUsage();
        return fetch(GEMINI_TTS_URL + '?key=' + encodeURIComponent(opts.apiKey.trim()), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: chunk }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                languageCode: 'bn-BD',
                voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voice || 'Kore' } }
              }
            }
          })
        }).then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'Gemini TTS ব্যর্থ (' + r.status + ')';
              if (r.status === 429) msg += ' — ফ্রি দৈনিক সীমা (~১০টি অনুরোধ/দিন) শেষ হতে পারে। আগামীকাল আবার চেষ্টা করুন, অথবা ElevenLabs / Edge ভয়েস ব্যবহার করুন।';
              else { try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) {} }
              throw _httpError(msg + ' — key / কোটা যাচাই করুন।', r.status);
            });
          }
          return r.json();
        }).then(function (j) {
          var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
          var b64 = null;
          for (var k = 0; k < parts.length; k++) {
            if (parts[k].inlineData && parts[k].inlineData.data) { b64 = parts[k].inlineData.data; break; }
          }
          if (!b64) throw new Error('Gemini কোনো অডিও ফেরত দেয়নি।');
          pcmParts.push(base64ToBytes(b64));
        });
      });
    });
    return chain.then(function () {
      return pcm16ToWav(concatBytes(pcmParts), 24000);
    });
  }

  function geminiTtsDialogueWav(opts) {
    /* v3.0: 2-speaker dialogue (Gemini Flash only). opts: { text, voiceA,
       voiceB, apiKey }. Narration lines starting with "A:" / "B:" (or
       "১:" / "২:") become Speaker 1 / Speaker 2; lines without a prefix
       are Speaker 1. ONE request for the whole scene (the free tier is
       ~10/day — dialogue is one scene = one request, like single voice).
       auto-failover (Phase 17): tries the saved keys in order. */
    return _withKeyFailover('gemini', opts.apiKey, function (entry) {
      var o = {}; for (var k in opts) o[k] = opts[k]; o.apiKey = entry.key;
      return _geminiTtsDialogueWavWithKey(o);
    }, 'Gemini key দেওয়া হয়নি। আপনার নিজের Gemini API key দিন (শুধু আপনার ব্রাউজারে থাকবে)।');
  }
  function _geminiTtsDialogueWavWithKey(opts) {
    if (!opts.apiKey || opts.apiKey.trim().length < 10) {
      return Promise.reject(new Error('Gemini key দেওয়া হয়নি। আপনার নিজের Gemini API key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    var turns = [];
    String(opts.text || '').split(/\r\n|\r|\n/).forEach(function (ln) {
      var line = ln.trim();
      if (!line) return;
      var m = /^\s*(A|B|১|২)\s*[:：]\s*(.*)$/.exec(line);
      if (m) turns.push({ speaker: (m[1] === 'A' || m[1] === '১') ? 'Speaker 1' : 'Speaker 2', text: m[2] });
      else turns.push({ speaker: 'Speaker 1', text: line });
    });
    if (!turns.length) return Promise.reject(new Error('সংলাপ খালি। "A: …" / "B: …" দিয়ে দুই কণ্ঠের লাইন লিখুন।'));
    var prompt = turns.map(function (t) { return t.speaker + ': ' + t.text; }).join('\n');
    recordGeminiUsage();
    return fetch(GEMINI_TTS_URL + '?key=' + encodeURIComponent(opts.apiKey.trim()), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            languageCode: 'bn-BD',
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                { speaker: 'Speaker 1', voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voiceA || 'Fenrir' } } },
                { speaker: 'Speaker 2', voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voiceB || 'Kore' } } }
              ]
            }
          }
        }
      })
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) {
          var msg = 'Gemini সংলাপ ব্যর্থ (' + r.status + ')';
          if (r.status === 429) msg += ' — ফ্রি দৈনিক সীমা (~১০টি/দিন) শেষ হতে পারে।';
          else { try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) {} }
          throw _httpError(msg, r.status);
        });
      }
      return r.json();
    }).then(function (j) {
      var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      var b64 = null;
      for (var k = 0; k < parts.length; k++) {
        if (parts[k].inlineData && parts[k].inlineData.data) { b64 = parts[k].inlineData.data; break; }
      }
      if (!b64) throw new Error('Gemini কোনো অডিও ফেরত দেয়নি।');
      return pcm16ToWav(base64ToBytes(b64), 24000);
    });
  }

  /* ---------- Browser voices (playback only, no file) ---------- */
  function listBrowserVoices() {
    if (!('speechSynthesis' in global)) return [];
    return global.speechSynthesis.getVoices().map(function (v) {
      return { name: v.name, lang: v.lang, uri: v.voiceURI, local: !!v.localService };
    });
  }

  function speakWithBrowserVoice(text, voiceURI, rate, pitch) {
    return new Promise(function (resolve, reject) {
      if (!('speechSynthesis' in global)) {
        reject(new Error('এই ব্রাউজারে speechSynthesis নেই। Edge বা Gemini ভয়েস ব্যবহার করুন।'));
        return;
      }
      global.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var voices = global.speechSynthesis.getVoices();
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].voiceURI === voiceURI) { u.voice = voices[i]; break; }
      }
      u.rate = rate || 1; u.pitch = pitch || 1;
      u.onend = function () { resolve(); };
      u.onerror = function (e) { reject(new Error('ব্রাউজার ভয়েস ব্যর্থ: ' + (e.error || 'অজানা ত্রুটি'))); };
      global.speechSynthesis.speak(u);
    });
  }

  /* ---------- automatic fallback: Edge -> browser voice ----------
     Edge TTS can refuse the browser handshake (see the note at the top
     of this file). When it does, the user should NOT have to click
     anything extra: speakTextWithFallback() tries Edge first and, on
     failure, immediately plays the text with the best browser voice.
     The result object is always honest about what actually happened:
       { ok, engine: 'edge' | 'browser' | 'none', blob, audioProduced,
         fileProduced, played, voiceName, isBangla, message, edgeError }
     A browser voice plays sound but produces NO file (fileProduced
     false, audioProduced false) — callers must never show a download
     or a "voice ready" success for it, only "played". If no Bangla
     voice exists in this browser, isBangla is false and the message
     says so plainly instead of letting English audio pass as Bangla. */
  function pickBrowserVoice() {
    var voices = listBrowserVoices();
    if (!voices.length) return null;
    var bn = voices.filter(function (v) { return /^bn/i.test(v.lang || ''); });
    var pick = null;
    if (bn.length) {
      pick = bn[0];
      for (var i = 0; i < bn.length; i++) {
        if (/nabanita|pradeep|zobaida/i.test(bn[i].name || '')) { pick = bn[i]; break; }
      }
      return { voice: pick, isBangla: true, hasBanglaVoice: true };
    }
    return { voice: voices[0], isBangla: false, hasBanglaVoice: false };
  }

  function speakWithBestBrowserVoice(text, rate, pitch) {
    var picked = pickBrowserVoice();
    if (!picked) {
      var err = new Error('এই ব্রাউজারে কোনো ভয়েস নেই — Gemini ভয়েস ব্যবহার করুন।');
      err.noVoice = true;
      return Promise.reject(err);
    }
    return speakWithBrowserVoice(text, picked.voice.uri, rate, pitch).then(function () {
      return { voiceName: picked.voice.name, lang: picked.voice.lang, isBangla: picked.isBangla };
    }).catch(function (e) {
      var err2 = e instanceof Error ? e : new Error(String(e));
      err2.noBanglaVoice = !picked.isBangla;
      throw err2;
    });
  }

  function speakTextWithFallback(opts) {
    /* opts: { text, voice, pitch, rate, browserRate, browserPitch,
               onProgress, onChunkError, onEdgeFailed(edgeError) } — always
       resolves with a result object (see above); rejects only on empty
       text. Use it per scene in the AI Video Maker so each scene's voice
       result is recorded: engine 'edge' = MP3 file ready; 'browser' =
       only heard, no file; 'none' = nothing was produced — report the
       scene as failed. */
    var text = (opts.text || '').trim();
    if (!text) return Promise.reject(new Error('আগে লেখা দিন।'));
    var edgeErrMsg = '';
    return edgeTtsMp3({
      text: text, voice: opts.voice, pitch: opts.pitch || '+0Hz', rate: opts.rate || '+0%',
      onProgress: opts.onProgress, onChunkError: opts.onChunkError
    }).then(function (blob) {
      if (blob && blob.size > 0) {
        return { ok: true, engine: 'edge', blob: blob, audioProduced: true, fileProduced: true,
                 played: false, voiceName: '', isBangla: true,
                 message: 'Edge ভয়েস তৈরি হয়েছে।' };
      }
      throw new Error('Edge TTS খালি অডিও ফেরত দিয়েছে।');
    }).catch(function (err) {
      edgeErrMsg = (err && err.message) || String(err);
      if (opts.onEdgeFailed) { try { opts.onEdgeFailed(err); } catch (e) {} }
      return speakWithBestBrowserVoice(text,
        opts.browserRate || 1, opts.browserPitch || 1).then(function (info) {
        var msg = info.isBangla
          ? 'Edge ভয়েসে সংযোগ হয়নি — ব্রাউজার ভয়েসে (' + info.voiceName + ') শুনুন। ফাইল লাগলে Gemini ভয়েস ব্যবহার করুন।'
          : 'Edge ভয়েসে সংযোগ হয়নি — এই ব্রাউজারে বাংলা ভয়েস নেই, তাই ইংরেজি ভয়েসে (' + info.voiceName + ') শোনাবে। ফাইল লাগলে Gemini ভয়েস ব্যবহার করুন।';
        return { ok: true, engine: 'browser', blob: null, audioProduced: false, fileProduced: false,
                 played: true, voiceName: info.voiceName, isBangla: info.isBangla,
                 message: msg, edgeError: edgeErrMsg };
      }).catch(function (berr) {
        return { ok: false, engine: 'none', blob: null, audioProduced: false, fileProduced: false,
                 played: false, voiceName: '', isBangla: false,
                 message: 'Edge ভয়েসে সংযোগ হয়নি, আর ব্রাউজার ভয়েসও চলল না (' + ((berr && berr.message) || String(berr)) + ') — Gemini ভয়েস (নিজের key) চেষ্টা করুন।',
                 edgeError: edgeErrMsg };
      });
    });
  }

  /* ---------- audio helpers ---------- */
  function audioDuration(blob) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(blob);
      var a = new Audio();
      a.preload = 'metadata';
      a.onloadedmetadata = function () {
        var d = isFinite(a.duration) ? a.duration : 0;
        URL.revokeObjectURL(url);
        resolve(d);
      };
      a.onerror = function () { URL.revokeObjectURL(url); resolve(0); };
      a.src = url;
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
  }

  /* ---------- IndexedDB: share voice audio with the AI Video Maker ---------- */
  /* Phase 23 (Fix 2c): DB version 2 — adds the 'images' store for
     AI Video Maker scene images (same DB as the saved voices, so one
     open covers both). onupgradeneeded creates each store only if
     missing, so a v1 database keeps its saved voices untouched. */
  var DB_NAME = 'munajat-web-v2';
  var DB_STORE = 'voices';
  var DB_VERSION = 2;
  var DB_IMAGE_STORE = 'images';
  function openDb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(DB_STORE)) {
          req.result.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
        if (!req.result.objectStoreNames.contains(DB_IMAGE_STORE)) {
          req.result.createObjectStore(DB_IMAGE_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(new Error('IndexedDB খোলা যায়নি: ' + (req.error && req.error.message))); };
    });
  }
  function saveVoiceAudio(meta) {
    /* meta: { name, blob, mimeType, voice, engine } — returns the saved id */
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var id = 'voice-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
        var rec = {
          id: id, name: meta.name || 'Voice', blob: meta.blob,
          mimeType: meta.mimeType || (meta.blob && meta.blob.type) || 'audio/mpeg',
          voice: meta.voice || '', engine: meta.engine || '', createdAt: Date.now()
        };
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(rec);
        tx.oncomplete = function () { resolve(id); };
        tx.onerror = function () { reject(new Error('ভয়েস সংরক্ষণ ব্যর্থ।')); };
      });
    });
  }
  function listSavedVoices() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var out = [];
        var tx = db.transaction(DB_STORE, 'readonly');
        var req = tx.objectStore(DB_STORE).openCursor();
        req.onsuccess = function () {
          var c = req.result;
          if (c) {
            var v = c.value;
            out.push({ id: v.id, name: v.name, mimeType: v.mimeType, voice: v.voice, engine: v.engine, createdAt: v.createdAt, size: v.blob ? v.blob.size : 0 });
            c.continue();
          } else resolve(out.sort(function (a, b) { return b.createdAt - a.createdAt; }));
        };
        req.onerror = function () { reject(new Error('সংরক্ষিত ভয়েস পড়া যায়নি।')); };
      });
    });
  }
  function getSavedVoiceBlob(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(id);
        req.onsuccess = function () {
          if (req.result && req.result.blob) resolve(req.result.blob);
          else reject(new Error('ভয়েসটি পাওয়া যায়নি।'));
        };
        req.onerror = function () { reject(new Error('ভয়েস পড়া যায়নি।')); };
      });
    });
  }
  function deleteSavedVoice(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(new Error('মোছা যায়নি।')); };
      });
    });
  }

  /* ---------- public API ---------- */
  global.MunajatTTS = {
    EDGE_PRESETS: EDGE_PRESETS,
    GEMINI_VOICES: GEMINI_VOICES,
    edgeTtsProbe: edgeTtsProbe,
    edgeTtsMp3: edgeTtsMp3,
    geminiTtsWav: geminiTtsWav,
    geminiTtsDialogueWav: geminiTtsDialogueWav,
    getGeminiUsageToday: getGeminiUsageToday,
    elevenLabsVoices: elevenLabsVoices,
    elevenLabsTtsMp3: elevenLabsTtsMp3,
    getElevenKey: getElevenKey,
    setElevenKey: setElevenKey,
    cartesiaVoices: cartesiaVoices,
    cartesiaTtsMp3: cartesiaTtsMp3,
    getCartesiaKey: getCartesiaKey,
    setCartesiaKey: setCartesiaKey,
    fishVoices: fishVoices,
    fishTtsMp3: fishTtsMp3,
    getFishKey: getFishKey,
    setFishKey: setFishKey,
    listBrowserVoices: listBrowserVoices,
    speakWithBrowserVoice: speakWithBrowserVoice,
    pickBrowserVoice: pickBrowserVoice,
    speakWithBestBrowserVoice: speakWithBestBrowserVoice,
    speakTextWithFallback: speakTextWithFallback,
    generateSecMsGecV2: function (unixSeconds) { return generateSecMsGecV2(unixSeconds || Date.now() / 1000); },
    generateSecMsGecV1: function (unixSeconds) { return generateSecMsGecV1(unixSeconds || Date.now() / 1000); },
    audioDuration: audioDuration,
    downloadBlob: downloadBlob,
    saveVoiceAudio: saveVoiceAudio,
    listSavedVoices: listSavedVoices,
    getSavedVoiceBlob: getSavedVoiceBlob,
    deleteSavedVoice: deleteSavedVoice,
    /* key storage: the visitor's own keys live ONLY in their browser —
       one list per engine (see the multi-key section above) */
    getGeminiKey: getGeminiKey,
    setGeminiKey: setGeminiKey,
    /* multi-key lists (Phase 16): entries {id, label, key}; full keys
       are never shown on screen — maskApiKey() masks them */
    getKeyEntries: getKeyEntries,
    getActiveKeyId: getActiveKeyId,
    setActiveKeyId: setActiveKeyId,
    getActiveKey: getActiveKey,
    addKeyEntry: addKeyEntry,
    deleteKeyEntry: deleteKeyEntry,
    maskApiKey: maskApiKey,
    /* automatic key failover + key check (Phase 17): failoverNote()
       builds the Bangla note for a result that used a fallback key;
       checkApiKey() is a cheap read-only validation (no TTS, no
       credits burned); recordKeyCheckResult() stores the outcome on
       the saved entry so the dropdown can show a ✅ / ⚠️ badge.
       Phase 20: withKeyFailover() is also exported so the page can
       wrap IMAGE calls (Gemini / Together) in the same failover. */
    withKeyFailover: _withKeyFailover,
    failoverNote: failoverNote,
    checkApiKey: checkApiKey,
    recordKeyCheckResult: recordKeyCheckResult,
    checkBadgeFor: checkBadgeFor
  };
})(window);
