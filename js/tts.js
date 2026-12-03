/* ============================================================================
   Munajat Motion Video Studio — Web v2.0 shared voice library (js/tts.js)
   Written fresh for the public web version. No server needed.

   Three engines, all running in the visitor's own browser:
   1. Edge TTS (FREE, no key) — Microsoft Edge Read Aloud voices over a
      WebSocket, the same voices/protocol as the desktop app's free
      fallback (bn-BD-NabanitaNeural / bn-BD-PradeepNeural). Returns a
      real MP3 file you can download and reuse.
   2. Gemini TTS (BYOK, paid per use) — Google's Gemini TTS REST API with
      the visitor's own key (kept in their browser localStorage only,
      sent only to generativelanguage.googleapis.com). Returns 24 kHz
      PCM, converted to WAV here in the browser.
   3. Browser voices (FREE, playback only) — the browser's built-in
      speechSynthesis (on Windows this includes the same
      Microsoft Nabanita / Pradeep Bangla voices). Sound only, no file:
      the browser cannot capture speechSynthesis output as a file.

   The only token-like string in this file is EDGE_TRUSTED_CLIENT_TOKEN:
   a fixed PUBLIC protocol constant published by the open-source
   Edge TTS protocol (Microsoft Edge Read Aloud service). It is NOT an
   account credential, API key, or secret — anyone can read it in the
   public protocol documentation. No real key is stored anywhere here.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------- public Edge TTS protocol constants (not secrets) ----------
     Endpoint (Microsoft migrated it in 2026 — the old
     speech.platform.bing.com host now rejects the WebSocket handshake
     with 403): wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1
     Auth (query params — browsers cannot set WebSocket headers):
       Ocp-Apim-Subscription-Key = TRUSTED_CLIENT_TOKEN (public constant
         from the open-source Edge TTS protocol; NOT an account credential)
       Sec-MS-GEC = SHA-256 UPPERCASE hex of (Windows FILETIME ticks of
         the current time rounded down to a 5-minute window, concatenated
         with TRUSTED_CLIENT_TOKEN); Sec-MS-GEC-Version = Edge version.
     If the server ever rejects the Sec-MS-GEC form, the code retries
     once with the token alone (also accepted by the service). */
  var EDGE_TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
  var EDGE_WSS_BASE = 'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1';
  var EDGE_SEC_MS_GEC_VERSION = '1-140.0.3485.14';
  var EDGE_AUDIO_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

  /* ---------- voice presets (same voices as the desktop app) ---------- */
  var EDGE_PRESETS = [
    { id: 'female',    label: 'মহিলা — নাবানিতা (Nabanita)', voice: 'bn-BD-NabanitaNeural', pitch: '+0Hz',  rate: '+0%' },
    { id: 'male',      label: 'পুরুষ — প্রদীপ (Pradeep)',    voice: 'bn-BD-PradeepNeural',  pitch: '+0Hz',  rate: '+0%' },
    { id: 'deep',      label: 'গভীর পুরুষ কণ্ঠ (Deep male)', voice: 'bn-BD-PradeepNeural',  pitch: '-8Hz', rate: '-5%' },
    { id: 'soft',      label: 'নরম মহিলা কণ্ঠ (Soft female)', voice: 'bn-BD-NabanitaNeural', pitch: '+6Hz', rate: '-5%' },
    { id: 'child-boy', label: 'শিশু ছেলে (Child boy)',        voice: 'bn-BD-NabanitaNeural', pitch: '+16Hz', rate: '+6%' },
    { id: 'child-girl',label: 'শিশু মেয়ে (Child girl)',      voice: 'bn-BD-NabanitaNeural', pitch: '+18Hz', rate: '+2%' },
    { id: 'english-f', label: 'English — মহিলা (Aria)',       voice: 'en-US-AriaNeural',     pitch: '+0Hz',  rate: '+0%' },
    { id: 'english-m', label: 'English — পুরুষ (Guy)',        voice: 'en-US-GuyNeural',      pitch: '+0Hz',  rate: '+0%' }
  ];

  /* Gemini prebuilt voices (same list as the desktop KothaShilpi server). */
  var GEMINI_VOICES = [
    { id: 'Kore',     label: 'Kore — নরম মহিলা' },
    { id: 'Aoede',    label: 'Aoede — কাব্যিক মহিলা' },
    { id: 'Leda',     label: 'Leda — প্রাণবন্ত মহিলা' },
    { id: 'Callisto', label: 'Callisto — স্পষ্ট মহিলা' },
    { id: 'Charon',   label: 'Charon — গম্ভীর কথক' },
    { id: 'Fenrir',   label: 'Fenrir — রফিক / পুরুষ' },
    { id: 'Zephyr',   label: 'Zephyr — টুনটুন / তরুণ' },
    { id: 'Puck',     label: 'Puck — চঞ্চল তরুণ' },
    { id: 'Orus',     label: 'Orus — সুরেলা পুরুষ' },
    { id: 'Alcor',    label: 'Alcor — প্রবীণ পুরুষ' }
  ];
  var GEMINI_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
  var GEMINI_TTS_URL = 'https://generativelanguage.googleapis.com/v1beta/models/'
    + GEMINI_TTS_MODEL + ':generateContent';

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

  function sha256Hex(str) {
    /* Web Crypto SHA-256 -> UPPERCASE hex. Returns a Promise; resolves
       null when crypto.subtle is unavailable (non-secure context). */
    if (!global.crypto || !global.crypto.subtle || !global.crypto.subtle.digest) {
      return Promise.resolve(null);
    }
    var data = new TextEncoder().encode(str);
    return global.crypto.subtle.digest('SHA-256', data).then(function (buf) {
      var bytes = new Uint8Array(buf), out = '';
      for (var i = 0; i < bytes.length; i++) out += ('0' + bytes[i].toString(16)).slice(-2);
      return out.toUpperCase();
    }).catch(function () { return null; });
  }

  function generateSecMsGec() {
    /* Time-based token, as the open-source Edge TTS protocol documents:
       Unix seconds -> +11644473600 (Windows epoch) -> round down to a
       300-second window -> x10,000,000 (100-ns ticks) -> concat with the
       trusted client token -> SHA-256 -> UPPERCASE hex. Valid ~5 min. */
    var ticks = Math.floor(Date.now() / 1000);
    ticks += 11644473600;
    ticks -= ticks % 300;
    ticks *= 10000000;
    return sha256Hex(String(ticks) + EDGE_TRUSTED_CLIENT_TOKEN);
  }

  function edgeWssUrl(withGec) {
    /* Browsers cannot set WebSocket headers, so all auth rides in the
       URL query string. ConnectionId is a fresh random UUID per socket. */
    var base = EDGE_WSS_BASE + '?Ocp-Apim-Subscription-Key=' + EDGE_TRUSTED_CLIENT_TOKEN
      + '&ConnectionId=' + uuidHex();
    if (!withGec) return Promise.resolve(base);
    return generateSecMsGec().then(function (gec) {
      if (!gec) return base; /* no crypto.subtle — token alone still works */
      return base + '&Sec-MS-GEC=' + gec + '&Sec-MS-GEC-Version=' + EDGE_SEC_MS_GEC_VERSION;
    });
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

  function edgeTtsOneChunkAttempt(text, voice, pitch, rate, timeoutMs, withGec) {
    return edgeWssUrl(withGec).then(function (url) {
    return new Promise(function (resolve, reject) {
      var audioParts = [];
      var finished = false;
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
          + 'X-Timestamp:' + edgeDateString() + '\r\n'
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
              done(null, new Blob(audioParts, { type: 'audio/mpeg' }));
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
          done(new Error('Edge TTS-এ সংযোগ করা যায়নি (সার্ভার সংযোগ প্রত্যাখ্যান করেছে বা ব্যস্ত)। একটু পরে আবার চেষ্টা করুন, অথবা Gemini ভয়েস / ব্রাউজার ভয়েস ব্যবহার করুন।'));
        }
      };
      ws.onclose = function () {
        if (!finished) {
          if (audioParts.length) done(null, new Blob(audioParts, { type: 'audio/mpeg' }));
          else done(new Error('Edge TTS সংযোগটি অডিও ছাড়াই বন্ধ হয়ে গেছে। আবার চেষ্টা করুন, অথবা Gemini / ব্রাউজার ভয়েস ব্যবহার করুন।'));
        }
      };
    });
    });
  }

  function edgeTtsOneChunk(text, voice, pitch, rate, timeoutMs) {
    /* First attempt: full auth (token + time-based Sec-MS-GEC). If the
       server rejects the handshake before any audio arrives, retry once
       with the token alone — the plain form is also accepted. */
    return edgeTtsOneChunkAttempt(text, voice, pitch, rate, timeoutMs, true)
      .catch(function (err) {
        if (err && err.noAudio) {
          return edgeTtsOneChunkAttempt(text, voice, pitch, rate, timeoutMs, false);
        }
        throw err;
      });
  }

  function edgeTtsMp3(opts) {
    /* opts: { text, voice, pitch, rate, volume, onProgress(chunkIndex, chunkCount) } */
    var chunks = chunkText(opts.text || '', 1500);
    var results = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        return edgeTtsOneChunk(chunk, opts.voice, opts.pitch || '+0Hz', opts.rate || '+0%');
      }).then(function (blob) { results.push(blob); });
    });
    return chain.then(function () {
      /* MP3 frames concatenate cleanly into one valid MP3 file. */
      return new Blob(results, { type: 'audio/mpeg' });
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
       only (same pattern as the desktop app); never stored in this file. */
    if (!opts.apiKey || opts.apiKey.trim().length < 10) {
      return Promise.reject(new Error('Gemini key দেওয়া হয়নি। আপনার নিজের Gemini API key দিন (শুধু আপনার ব্রাউজারে থাকবে)।'));
    }
    var chunks = chunkText(opts.text || '', 3000);
    var pcmParts = [];
    var chain = Promise.resolve();
    chunks.forEach(function (chunk, i) {
      chain = chain.then(function () {
        if (opts.onProgress) opts.onProgress(i + 1, chunks.length);
        return fetch(GEMINI_TTS_URL + '?key=' + encodeURIComponent(opts.apiKey.trim()), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: chunk }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voice || 'Kore' } } }
            }
          })
        }).then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'Gemini TTS ব্যর্থ (' + r.status + ')';
              try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) {}
              throw new Error(msg + ' — key / কোটা যাচাই করুন।');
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
  var DB_NAME = 'munajat-web-v2';
  var DB_STORE = 'voices';
  function openDb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(DB_STORE)) {
          req.result.createObjectStore(DB_STORE, { keyPath: 'id' });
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
    edgeTtsMp3: edgeTtsMp3,
    geminiTtsWav: geminiTtsWav,
    listBrowserVoices: listBrowserVoices,
    speakWithBrowserVoice: speakWithBrowserVoice,
    audioDuration: audioDuration,
    downloadBlob: downloadBlob,
    saveVoiceAudio: saveVoiceAudio,
    listSavedVoices: listSavedVoices,
    getSavedVoiceBlob: getSavedVoiceBlob,
    deleteSavedVoice: deleteSavedVoice,
    /* key storage: the visitor's own Gemini key lives ONLY in their browser */
    getGeminiKey: function () { try { return localStorage.getItem('munajat-gemini-key') || ''; } catch (e) { return ''; } },
    setGeminiKey: function (k) { try { localStorage.setItem('munajat-gemini-key', k || ''); } catch (e) {} }
  };
})(window);
