/* ============================================================================
   Munajat Cartoon Studio — Skills system (Phase 26)
   ----------------------------------------------------------------------------
   A "skill" is a ZIP package of DATA ONLY:
     skill.json       manifest {name, description, version, inputs[], output{}}
     instructions.md  how the AI should turn the inputs into a shot list
     reference/       reference text the AI should follow (optional)
     examples/        example shot lists / scripts (optional)
     assets/          extra text assets, e.g. upload-kit-template.txt
   Skills are NEVER executed. There is no code runner in this app at all:
   script/executable files inside a ZIP are rejected on upload, and the
   only thing a skill can influence is the prompt text and the form fields.
   The video itself is drawn by the built-in original canvas engine
   (cartoon-engine.js) from a JSON shot list.

   Storage: IndexedDB 'munajat-cartoon-studio' (own database — the shared
   'munajat-web-v2' voice/image database is never touched).
   Voice + Gemini keys reuse ../js/tts.js (MunajatTTS) and its existing
   localStorage key lists (munajat-<engine>-keys). MP4 export reuses the
   self-hosted ffmpeg.wasm vendor files of AI Video Maker.
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var TTS = window.MunajatTTS;
  var ENGINE = window.MunajatCartoon;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function bnNum(n) { return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }); }
  function setStatus(id, msg, kind) {
    var el = $(id); if (!el) return;
    el.textContent = msg || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
  }
  function safeFileName(s, fallback) {
    var out = String(s || '').trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 60);
    return out || fallback;
  }

  /* ================= ZIP read/write (self-written, no library) =================
     Writer: stored (no compression) — same approach as AI Video Maker's
     picture ZIP. Reader: stored + deflate (method 8) via the browser's
     DecompressionStream('deflate-raw'), so ZIPs made by Windows/7-Zip/
     Claude skills open fine. Every entry path is validated before use. */
  function crc32(buf) {
    var table = crc32.table;
    if (!table) {
      table = crc32.table = new Int32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function zipWrite(files) {
    /* files: [{name, data:Uint8Array}] -> Blob */
    var parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var nameBytes = new TextEncoder().encode(f.name);
      var crc = crc32(f.data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); /* UTF-8 filename flag */
      lh.setUint32(14, crc, true);
      lh.setUint32(18, f.data.length, true); lh.setUint32(22, f.data.length, true);
      lh.setUint16(26, nameBytes.length, true);
      parts.push(lh.buffer, nameBytes, f.data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, f.data.length, true); ch.setUint32(24, f.data.length, true);
      ch.setUint16(28, nameBytes.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, nameBytes);
      offset += 30 + nameBytes.length + f.data.length;
    });
    var cdSize = central.reduce(function (s, p) { return s + p.byteLength; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  }

  var BLOCKED_EXT = ['py', 'exe', 'bat', 'cmd', 'ps1', 'sh', 'com', 'scr', 'msi', 'dll', 'so',
    'jar', 'js', 'mjs', 'cjs', 'html', 'htm', 'php', 'rb', 'pl', 'vbs', 'wsf', 'app', 'dmg', 'deb', 'apk'];

  function validateZipPath(name) {
    /* Returns a clean relative path or throws a Bangla error. */
    var p = String(name || '').replace(/\\/g, '/');
    if (!p || p.endsWith('/')) return null; /* directory entry */
    if (p.charAt(0) === '/' || /^[a-zA-Z]:/.test(p)) {
      throw new Error('ZIP-এ অনিরাপদ পথ আছে ("' + name + '") — স্কিলটি নেওয়া হয়নি।');
    }
    var parts = p.split('/').filter(function (s) { return s !== '' && s !== '.'; });
    if (parts.some(function (s) { return s === '..'; })) {
      throw new Error('ZIP-এ "../" পথ আছে ("' + name + '") — নিরাপত্তার জন্য স্কিলটি নেওয়া হয়নি।');
    }
    var clean = parts.join('/');
    var ext = (clean.split('.').pop() || '').toLowerCase();
    if (BLOCKED_EXT.indexOf(ext) >= 0) {
      throw new Error('স্কিলে কোড/প্রোগ্রাম ফাইল (.' + ext + ') রাখা যায় না — "' + clean +
        '" পাওয়া গেছে। স্কিল শুধু লেখা ও ছবির ফাইল হতে পারে; কোনো কোড চালানো হয় না।');
    }
    return clean;
  }

  function zipRead(arrayBuffer) {
    /* -> Promise<[{name, data:Uint8Array}]> with all safety checks. */
    var bytes = new Uint8Array(arrayBuffer);
    var view = new DataView(arrayBuffer);
    if (bytes.length < 22) return Promise.reject(new Error('ফাইলটি ZIP নয় বা নষ্ট।'));
    /* find End Of Central Directory (scan last 64 KB) */
    var eocd = -1;
    for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return Promise.reject(new Error('ZIP-এর তালিকা পাওয়া যায়নি — ফাইলটি নষ্ট হতে পারে।'));
    var count = view.getUint16(eocd + 10, true);
    var cdOffset = view.getUint32(eocd + 16, true);
    if (count > 200) return Promise.reject(new Error('ZIP-এ ফাইল অনেক বেশি (' + bnNum(count) + 'টি) — সর্বোচ্চ ২০০টি।'));
    var entries = [];
    var pos = cdOffset;
    var totalSize = 0;
    try {
      for (var n = 0; n < count; n++) {
        if (view.getUint32(pos, true) !== 0x02014b50) throw new Error('ZIP-এর তালিকা নষ্ট।');
        var method = view.getUint16(pos + 10, true);
        var compSize = view.getUint32(pos + 20, true);
        var rawSize = view.getUint32(pos + 24, true);
        var nameLen = view.getUint16(pos + 28, true);
        var extraLen = view.getUint16(pos + 30, true);
        var commentLen = view.getUint16(pos + 32, true);
        var localOffset = view.getUint32(pos + 42, true);
        var name = new TextDecoder('utf-8').decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
        pos += 46 + nameLen + extraLen + commentLen;
        var clean = validateZipPath(name);
        if (!clean) continue;
        if (rawSize > 10 * 1024 * 1024) throw new Error('"' + clean + '" ফাইলটি অনেক বড় (সর্বোচ্চ ১০ MB)।');
        totalSize += rawSize;
        if (totalSize > 50 * 1024 * 1024) throw new Error('ZIP খুললে মোট আকার ৫০ MB-এর বেশি — নেওয়া হয়নি।');
        entries.push({ name: clean, method: method, compSize: compSize, rawSize: rawSize, localOffset: localOffset });
      }
    } catch (e) { return Promise.reject(e); }

    var jobs = entries.map(function (en) {
      var lo = en.localOffset;
      if (view.getUint32(lo, true) !== 0x04034b50) return Promise.reject(new Error('ZIP-এর "' + en.name + '" অংশটি নষ্ট।'));
      var lNameLen = view.getUint16(lo + 26, true);
      var lExtraLen = view.getUint16(lo + 28, true);
      var dataStart = lo + 30 + lNameLen + lExtraLen;
      var comp = bytes.subarray(dataStart, dataStart + en.compSize);
      if (en.method === 0) return Promise.resolve({ name: en.name, data: new Uint8Array(comp) });
      if (en.method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          return Promise.reject(new Error('এই ব্রাউজারে সংকুচিত ZIP খোলা যায় না — নতুন Chrome ব্যবহার করুন।'));
        }
        var stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(stream).arrayBuffer().then(function (ab) {
          return { name: en.name, data: new Uint8Array(ab) };
        });
      }
      return Promise.reject(new Error('ZIP-এর সংকোচন পদ্ধতি (' + en.method + ') সমর্থিত নয়।'));
    });
    return Promise.all(jobs);
  }

  /* ================= skill manifest validation ================= */
  var INPUT_TYPES = ['text', 'textarea', 'audio', 'image', 'select', 'number'];

  function validateManifest(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Error('skill.json ঠিক ফরম্যাটে নেই।');
    if (!String(m.name || '').trim()) throw new Error('skill.json-এ স্কিলের "name" নেই।');
    var inputs = Array.isArray(m.inputs) ? m.inputs : [];
    if (inputs.length > 20) throw new Error('স্কিলে ইনপুট অনেক বেশি (সর্বোচ্চ ২০টি)।');
    var seen = {};
    var cleanInputs = inputs.map(function (inp, i) {
      inp = inp || {};
      var id = String(inp.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (!id) throw new Error('ইনপুট ' + bnNum(i + 1) + '-এর "id" নেই বা ভুল।');
      if (seen[id]) throw new Error('ইনপুট id "' + id + '" দুইবার আছে।');
      seen[id] = 1;
      var type = INPUT_TYPES.indexOf(inp.type) >= 0 ? inp.type : 'text';
      var options = Array.isArray(inp.options)
        ? inp.options.map(function (o) {
            return (o && typeof o === 'object')
              ? { value: String(o.value != null ? o.value : o.label || ''), label: String(o.label || o.value || '') }
              : { value: String(o), label: String(o) };
          }).filter(function (o) { return o.value !== ''; })
        : [];
      if (type === 'select' && !options.length) throw new Error('"' + id + '" select ইনপুটে options নেই।');
      return {
        id: id,
        label: String(inp.label || id).slice(0, 120),
        type: type,
        options: options,
        required: !!inp.required,
        default: inp.default != null ? String(inp.default) : ''
      };
    });
    var out = (m.output && typeof m.output === 'object') ? m.output : {};
    return {
      name: String(m.name).trim().slice(0, 120),
      description: String(m.description || '').trim().slice(0, 500),
      version: String(m.version || '1.0').trim().slice(0, 30),
      inputs: cleanInputs,
      output: {
        format: ['9:16', '16:9', '1:1'].indexOf(out.format) >= 0 ? out.format : '9:16',
        length: Math.max(5, Math.min(600, parseInt(out.length, 10) || 45)),
        style: String(out.style || '').slice(0, 300),
        subtitles: out.subtitles === true
      }
    };
  }

  /* Turn raw ZIP files into a skill record. A single top folder wrapping
     everything (common when zipping a folder) is unwrapped. */
  function skillFromFiles(files) {
    var names = files.map(function (f) { return f.name; });
    var manifestPath = names.filter(function (n) { return /(^|\/)skill\.json$/.test(n); })
      .sort(function (a, b) { return a.length - b.length; })[0];
    if (!manifestPath) throw new Error('ZIP-এর ভেতরে skill.json পাওয়া যায়নি। স্কিল ZIP-এ skill.json থাকতেই হবে।');
    var prefix = manifestPath.slice(0, manifestPath.length - 'skill.json'.length);
    var byPath = {};
    files.forEach(function (f) {
      var p = f.name;
      if (prefix && p.indexOf(prefix) === 0) p = p.slice(prefix.length);
      if (p) byPath[p] = f.data;
    });
    var manifest;
    try { manifest = validateManifest(JSON.parse(new TextDecoder('utf-8').decode(byPath['skill.json']))); }
    catch (e) { throw new Error('skill.json পড়া যায়নি: ' + e.message); }
    var instructions = byPath['instructions.md']
      ? new TextDecoder('utf-8').decode(byPath['instructions.md']) : '';
    if (!instructions.trim()) {
      throw new Error('ZIP-এর ভেতরে instructions.md নেই বা খালি। AI-কে নির্দেশ দেওয়ার জন্য এই ফাইলটি লাগবে।');
    }
    /* Keep text files as text; images/audio as binary. Everything else is
       kept only if it is small text — unknown binaries are dropped loudly. */
    var stored = {};
    var dropped = [];
    Object.keys(byPath).forEach(function (p) {
      if (p === 'skill.json' || p === 'instructions.md') return;
      var data = byPath[p];
      var ext = (p.split('.').pop() || '').toLowerCase();
      if (['md', 'txt', 'json', 'csv'].indexOf(ext) >= 0) {
        stored[p] = { kind: 'text', text: new TextDecoder('utf-8').decode(data).slice(0, 200000) };
      } else if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp3', 'wav', 'ogg'].indexOf(ext) >= 0) {
        stored[p] = { kind: 'binary', data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) };
      } else {
        dropped.push(p);
      }
    });
    return { manifest: manifest, instructions: instructions.slice(0, 200000), files: stored, dropped: dropped };
  }

  function skillToZipBlob(skill) {
    var enc = new TextEncoder();
    var files = [
      { name: 'skill.json', data: enc.encode(JSON.stringify(skill.manifest, null, 2)) },
      { name: 'instructions.md', data: enc.encode(skill.instructions) }
    ];
    Object.keys(skill.files || {}).sort().forEach(function (p) {
      var f = skill.files[p];
      files.push({ name: p, data: f.kind === 'text' ? enc.encode(f.text) : new Uint8Array(f.data) });
    });
    return zipWrite(files);
  }

  /* ================= IndexedDB store ================= */
  var DB_NAME = 'munajat-cartoon-studio';
  function openDb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains('skills')) {
          req.result.createObjectStore('skills', { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(new Error('IndexedDB খোলা যায়নি।')); };
    });
  }
  function dbOp(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('skills', mode);
        var req = fn(tx.objectStore('skills'));
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = function () { reject(new Error('সংরক্ষণ ব্যর্থ হয়েছে।')); };
      });
    });
  }
  function dbAll() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var out = [];
        var req = db.transaction('skills', 'readonly').objectStore('skills').openCursor();
        req.onsuccess = function () {
          var c = req.result;
          if (c) { out.push(c.value); c.continue(); }
          else resolve(out.sort(function (a, b) { return a.createdAt - b.createdAt; }));
        };
        req.onerror = function () { reject(new Error('স্কিল তালিকা পড়া যায়নি।')); };
      });
    });
  }
  function dbPut(skill) { return dbOp('readwrite', function (s) { return s.put(skill); }); }
  function dbDelete(id) { return dbOp('readwrite', function (s) { return s.delete(id); }); }

  /* ================= built-in starter skill (our own) ================= */
  var STARTER_ID = 'builtin-bangla-cartoon-golpo';
  function starterSkill() {
    return {
      id: STARTER_ID,
      builtin: true,
      enabled: true,
      createdAt: Date.now(),
      manifest: {
        name: 'বাংলা কার্টুন গল্প',
        description: 'বাংলা স্ক্রিপ্ট থেকে পারিবারিক কার্টুন গল্পের ভিডিও — বাঙালি মুসলিম পরিবার, শালীন পোশাক, পরিষ্কার হাসির গল্প।',
        version: '1.0',
        inputs: [
          { id: 'script', label: 'গল্পের স্ক্রিপ্ট (প্রতি লাইনে এক দৃশ্য বা সংলাপ)', type: 'textarea', required: true, default: '' },
          { id: 'narrationAudio', label: 'বর্ণনার অডিও (ঐচ্ছিক — নিজের রেকর্ডিং)', type: 'audio', required: false, default: '' },
          { id: 'title', label: 'ভিডিওর শিরোনাম', type: 'text', required: false, default: '' },
          { id: 'watermark', label: 'ওয়াটারমার্ক লেখা (খালি রাখলে থাকবে না)', type: 'text', required: false, default: '' },
          { id: 'format', label: 'ভিডিওর আকার', type: 'select', required: false, default: '9:16',
            options: [
              { value: '9:16', label: '9:16 — Reels / Shorts' },
              { value: '16:9', label: '16:9 — YouTube' },
              { value: '1:1', label: '1:1 — Square' }
            ] },
          { id: 'length', label: 'মোট দৈর্ঘ্য (সেকেন্ড)', type: 'number', required: false, default: '45' }
        ],
        output: { format: '9:16', length: 45, style: 'উজ্জ্বল রঙের 2D কার্টুন, বাঙালি মুসলিম পরিবার', subtitles: false }
      },
      instructions: [
        '# বাংলা কার্টুন গল্প — নির্দেশনা',
        '',
        'তুমি একজন বাংলা কার্টুন গল্পের শট-লিস্ট লেখক। ব্যবহারকারীর দেওয়া স্ক্রিপ্টকে',
        'দৃশ্য অনুযায়ী ভাগ করে একটি JSON শট লিস্ট বানাও।',
        '',
        '## নিয়ম',
        '- গল্পটি পরিষ্কার পারিবারিক হাসির হবে — অশ্লীলতা, গালি, হিংসা বা হারাম কিছু নয়।',
        '- চরিত্ররা বাঙালি মুসলিম পরিবারের: মহিলারা হিজাব বা শালীন পোশাকে (outfit: "hijab"),',
        '  পুরুষরা পাঞ্জাবি ও টুপিতে (outfit: "panjabi-topi"), শিশুরা বয়স অনুযায়ী পোশাকে।',
        '- একই চরিত্রের নাম, পোশাক ও রঙ সব দৃশ্যে একই রাখো।',
        '- প্রতি দৃশ্যে সর্বোচ্চ ৩টি চরিত্র রাখো, যাতে ছবি পরিষ্কার থাকে।',
        '- সংলাপ ছোট রাখো (প্রতি লাইন সর্বোচ্চ ১২ শব্দ) — বক্তৃতা-বেলুনে ধরতে হবে।',
        '- বর্ণনা (narration) হবে কথকের লাইন; সংলাপ (dialogue) হবে চরিত্রের মুখের কথা।',
        '- দৃশ্যের সময়কাল সংলাপ/বর্ণনার দৈর্ঘ্য অনুযায়ী দাও (সাধারণত ৩–৬ সেকেন্ড)।',
        '- জায়গা (set) বাছো এই তালিকা থেকে: village-home-interior, village-home-exterior,',
        '  tea-stall, school, field, mosque-exterior, city-street, night।',
        '- মুখের ভাব (expression): happy, sad, angry, surprised, neutral।',
        '- অ্যাকশন (action): talk, walk, run, wave, laugh, sit, point, idle (পুরনো pose: stand, sit, walk, wave, point-ও চলবে)। কথা বলার দৃশ্যে talk দাও — মুখ আনুমানিকভাবে নড়বে।',
        '- ক্যামেরা (camera): static, zoom-in, zoom-out, pan-left, pan-right — বেশিরভাগ zoom-in।',
        '- শেষ দৃশ্যে গল্পের শিক্ষা বা মজার মোড়টি রাখো।'
      ].join('\n'),
      files: {
        'reference/characters.md': { kind: 'text', text: [
          '# চরিত্রের ধরন (উদাহরণ)',
          '- বাবা: outfit "panjabi-topi", age "adult", beard true হতে পারে',
          '- মা: outfit "hijab", age "adult"',
          '- দাদি/নানি: outfit "hijab" বা "sari", age "elder", glasses true হতে পারে',
          '- ছেলে শিশু: outfit "tshirt-pants" বা "school-uniform", age "child"',
          '- মেয়ে শিশু: outfit "frock" বা "school-uniform", age "child"',
          'প্রতিটি চরিত্রের color একটি hex রঙ দাও (যেমন "#0d9488") এবং সব দৃশ্যে একই রাখো।'
        ].join('\n') },
        'examples/example-shotlist.json': { kind: 'text', text: JSON.stringify({
          scenes: [
            { duration: 4, set: 'village-home-interior', timeOfDay: 'day', camera: 'zoom-in',
              characters: [
                { name: 'রফিক', outfit: 'panjabi-topi', age: 'adult', expression: 'happy', pose: 'stand', x: 0.32, color: '#0d9488' },
                { name: 'শিউলি', outfit: 'hijab', age: 'adult', expression: 'neutral', pose: 'stand', x: 0.68, color: '#db2777' }
              ],
              dialogue: [{ speaker: 'রফিক', text: 'আজ আমি সব কাজ একাই করব!' }],
              narration: 'রফিকের আত্মবিশ্বাস আজ তুঙ্গে।' },
            { duration: 4, set: 'village-home-exterior', timeOfDay: 'day', camera: 'pan-right',
              characters: [
                { name: 'রফিক', outfit: 'panjabi-topi', age: 'adult', expression: 'surprised', pose: 'point', x: 0.5, color: '#0d9488' }
              ],
              dialogue: [{ speaker: 'রফিক', text: 'আরে! এটা আবার কী হলো?' }],
              narration: 'কিন্তু কাজটা যত সহজ ভেবেছিল, তত সহজ নয়।' }
          ]
        }, null, 2) }
      }
    };
  }

  /* ================= app state ================= */
  var state = {
    skills: [],
    activeSkillId: null,
    inputValues: {},      /* id -> string */
    inputFiles: {},       /* id -> File (audio/image inputs) */
    scenes: [],           /* normalized shot list */
    narrationBlob: null,  /* uploaded / recorded / AI voice */
    narrationLabel: '',
    playing: false,
    playStart: 0,
    audioEl: null,
    lastVideo: null       /* {blob, ext} */
  };

  function activeSkill() {
    return state.skills.filter(function (s) { return s.id === state.activeSkillId; })[0] || null;
  }
  function inputVal(id, fallback) {
    var v = state.inputValues[id];
    return (v == null || v === '') ? (fallback || '') : v;
  }

  /* ================= library UI ================= */
  function renderLibrary() {
    var box = $('skillLibrary');
    if (!state.skills.length) {
      box.innerHTML = '<div class="muted">কোনো স্কিল নেই। উপরে থেকে স্কিল ZIP আপলোড করুন, অথবা নিচের উইজার্ড দিয়ে নিজে বানান।</div>';
    } else {
      box.innerHTML = state.skills.map(function (s) {
        var m = s.manifest;
        return '<div class="skill-card' + (s.enabled ? '' : ' disabled') + '" data-skill="' + esc(s.id) + '">'
          + '<div class="skill-head"><b>' + esc(m.name) + '</b>'
          + '<span class="pill ' + (s.enabled ? 'ok' : 'idle') + '">' + (s.enabled ? 'চালু' : 'বন্ধ') + '</span>'
          + (s.builtin ? '<span class="pill busy">বিল্ট-ইন</span>' : '')
          + '<span class="muted">v' + esc(m.version) + '</span></div>'
          + '<div class="muted skill-detail" title="' + esc((m.description || '') + ' · ইনপুট: ' + m.inputs.length + 'টি · আউটপুট: ' + m.output.format + ' · প্রায় ' + m.output.length + ' সেকেন্ড') + '">'
          + esc(m.description || '') + ' · ইনপুট: ' + bnNum(m.inputs.length) + 'টি · আউটপুট: ' + esc(m.output.format)
          + ' · প্রায় ' + bnNum(m.output.length) + ' সেকেন্ড</div>'
          + '<div class="btnrow">'
          + '<button type="button" class="btn sm" data-act="use" ' + (s.enabled ? '' : 'disabled') + '>▶ ব্যবহার করুন</button>'
          + '<button type="button" class="btn ghost sm" data-act="toggle">' + (s.enabled ? 'বন্ধ করুন' : 'চালু করুন') + '</button>'
          + '<button type="button" class="btn ghost sm" data-act="export">⬇ ZIP ডাউনলোড</button>'
          + '<button type="button" class="btn red sm" data-act="delete">🗑 মুছুন</button>'
          + '</div></div>';
      }).join('');
    }
    /* use-skill picker: enabled skills only */
    var sel = $('useSkillSelect');
    var prev = sel.value;
    sel.innerHTML = state.skills.filter(function (s) { return s.enabled; })
      .map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.manifest.name) + '</option>'; }).join('')
      || '<option value="">— চালু স্কিল নেই —</option>';
    if (prev && state.skills.some(function (s) { return s.id === prev && s.enabled; })) sel.value = prev;
    if (sel.value && sel.value !== state.activeSkillId) selectSkill(sel.value);
  }

  function refreshSkills() {
    return dbAll().then(function (skills) {
      state.skills = skills;
      renderLibrary();
    }).catch(function (e) { setStatus('libraryStatus', e.message, 'err'); });
  }

  function seedStarterIfNeeded() {
    var seeded = false;
    try { seeded = localStorage.getItem('munajat-cartoon-seeded') === '1'; } catch (e) {}
    return dbAll().then(function (skills) {
      if (!seeded && !skills.some(function (s) { return s.id === STARTER_ID; })) {
        return dbPut(starterSkill()).then(function () {
          try { localStorage.setItem('munajat-cartoon-seeded', '1'); } catch (e) {}
        });
      }
      try { localStorage.setItem('munajat-cartoon-seeded', '1'); } catch (e) {}
    });
  }

  function onLibraryClick(ev) {
    var btn = ev.target.closest('button[data-act]');
    if (!btn) return;
    var card = ev.target.closest('[data-skill]');
    var skill = state.skills.filter(function (s) { return s.id === card.getAttribute('data-skill'); })[0];
    if (!skill) return;
    var act = btn.getAttribute('data-act');
    if (act === 'use') {
      $('useSkillSelect').value = skill.id;
      selectSkill(skill.id);
      $('useSkillCard').scrollIntoView({ behavior: 'smooth' });
    } else if (act === 'toggle') {
      skill.enabled = !skill.enabled;
      dbPut(skill).then(refreshSkills).then(function () {
        setStatus('libraryStatus', '"' + skill.manifest.name + '" ' + (skill.enabled ? 'চালু করা হয়েছে।' : 'বন্ধ করা হয়েছে।'), 'ok');
      }).catch(function (e) { setStatus('libraryStatus', e.message, 'err'); });
    } else if (act === 'export') {
      downloadBlob(skillToZipBlob(skill), safeFileName(skill.manifest.name, 'skill') + '.zip');
      setStatus('libraryStatus', '"' + skill.manifest.name + '" ZIP ডাউনলোড হয়েছে।', 'ok');
    } else if (act === 'delete') {
      if (!window.confirm('"' + skill.manifest.name + '" স্কিলটি মুছে ফেলবেন? এই কাজ ফেরত আনা যাবে না।')) return;
      dbDelete(skill.id).then(function () {
        if (state.activeSkillId === skill.id) state.activeSkillId = null;
        return refreshSkills();
      }).then(function () {
        setStatus('libraryStatus', 'স্কিলটি মোছা হয়েছে।', 'ok');
      }).catch(function (e) { setStatus('libraryStatus', e.message, 'err'); });
    }
  }

  function onSkillUpload(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setStatus('libraryStatus', 'ZIP ফাইলটি অনেক বড় (সর্বোচ্চ ২৫ MB)।', 'err');
      return;
    }
    setStatus('libraryStatus', 'স্কিল যাচাই করা হচ্ছে…', 'busy');
    file.arrayBuffer().then(zipRead).then(function (files) {
      var parsed = skillFromFiles(files);
      var skill = {
        id: 'skill-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36),
        builtin: false, enabled: true, createdAt: Date.now(),
        manifest: parsed.manifest, instructions: parsed.instructions, files: parsed.files
      };
      return dbPut(skill).then(function () { return { skill: skill, dropped: parsed.dropped }; });
    }).then(function (res) {
      return refreshSkills().then(function () {
        var msg = '✅ "' + res.skill.manifest.name + '" স্কিল যোগ হয়েছে।';
        if (res.dropped.length) msg += ' (অজানা ধরনের ' + bnNum(res.dropped.length) + 'টি ফাইল বাদ দেওয়া হয়েছে: ' + res.dropped.join(', ') + ')';
        setStatus('libraryStatus', msg, 'ok');
      });
    }).catch(function (e) {
      setStatus('libraryStatus', '❌ ' + e.message, 'err');
    });
  }

  /* ================= use-skill: dynamic form ================= */
  function selectSkill(id) {
    var skill = state.skills.filter(function (s) { return s.id === id; })[0];
    state.activeSkillId = skill ? skill.id : null;
    state.inputValues = {};
    state.inputFiles = {};
    var form = $('skillInputForm');
    if (!skill) { form.innerHTML = '<div class="muted">আগে একটি চালু স্কিল বাছুন।</div>'; return; }
    skill.manifest.inputs.forEach(function (inp) { state.inputValues[inp.id] = inp.default || ''; });
    form.innerHTML = skill.manifest.inputs.map(function (inp) {
      var req = inp.required ? ' <span style="color:#f87171">*</span>' : '';
      var head = '<label for="inp-' + esc(inp.id) + '">' + esc(inp.label) + req + '</label>';
      if (inp.type === 'textarea') {
        return head + '<textarea id="inp-' + esc(inp.id) + '" data-input="' + esc(inp.id) + '">' + esc(inp.default) + '</textarea>';
      }
      if (inp.type === 'select') {
        return head + '<select id="inp-' + esc(inp.id) + '" data-input="' + esc(inp.id) + '">'
          + inp.options.map(function (o) {
              return '<option value="' + esc(o.value) + '"' + (o.value === inp.default ? ' selected' : '') + '>' + esc(o.label) + '</option>';
            }).join('') + '</select>';
      }
      if (inp.type === 'audio' || inp.type === 'image') {
        return head + '<input type="file" id="inp-' + esc(inp.id) + '" data-file-input="' + esc(inp.id)
          + '" accept="' + (inp.type === 'audio' ? 'audio/*' : 'image/*') + '">'
          + '<div class="muted" id="fileNote-' + esc(inp.id) + '"></div>';
      }
      return head + '<input type="' + (inp.type === 'number' ? 'number' : 'text') + '" id="inp-' + esc(inp.id)
        + '" data-input="' + esc(inp.id) + '" value="' + esc(inp.default) + '">';
    }).join('') || '<div class="muted">এই স্কিলে কোনো ইনপুট নেই।</div>';
    form.querySelectorAll('[data-input]').forEach(function (el) {
      el.addEventListener('input', function () { state.inputValues[el.getAttribute('data-input')] = el.value; });
      el.addEventListener('change', function () { state.inputValues[el.getAttribute('data-input')] = el.value; });
    });
    form.querySelectorAll('[data-file-input]').forEach(function (el) {
      el.addEventListener('change', function () {
        var id = el.getAttribute('data-file-input');
        var f = el.files && el.files[0];
        state.inputFiles[id] = f || null;
        var note = $('fileNote-' + id);
        if (note) note.textContent = f ? ('বাছা হয়েছে: ' + f.name) : '';
        /* an audio input doubles as the narration track */
        var inp = skill.manifest.inputs.filter(function (i) { return i.id === id; })[0];
        if (f && inp && inp.type === 'audio') setNarration(f, 'আপলোড করা অডিও: ' + f.name);
      });
    });
    updateVoiceTextPreview();
  }

  function collectInputs() {
    var skill = activeSkill();
    if (!skill) throw new Error('আগে একটি স্কিল বাছুন।');
    var missing = [];
    skill.manifest.inputs.forEach(function (inp) {
      if (!inp.required) return;
      if (inp.type === 'audio' || inp.type === 'image') {
        if (!state.inputFiles[inp.id]) missing.push(inp.label);
      } else if (!String(state.inputValues[inp.id] || '').trim()) missing.push(inp.label);
    });
    if (missing.length) throw new Error('আবশ্যক ইনপুট বাকি: ' + missing.join(', '));
    return skill;
  }

  /* ================= shot-list prompt (Gemini + handoff share it) ================= */
  var SHOT_FORMAT_SPEC = [
    '## আউটপুট ফরম্যাট (ঠিক এই JSON-ই দাও, আর কিছু নয়)',
    '```json',
    '{',
    '  "scenes": [',
    '    {',
    '      "duration": 4,',
    '      "set": "village-home-interior",',
    '      "timeOfDay": "day",',
    '      "camera": "zoom-in",',
    '      "characters": [',
    '        { "name": "রফিক", "outfit": "panjabi-topi", "age": "adult", "skin": "medium",',
    '          "expression": "happy", "pose": "stand", "x": 0.35, "color": "#0d9488" }',
    '      ],',
    '      "dialogue": [ { "speaker": "রফিক", "text": "সংলাপ এখানে" } ],',
    '      "narration": "কথকের বর্ণনা এখানে"',
    '    }',
    '  ]',
    '}',
    '```',
    '- set: village-home-interior | village-home-exterior | tea-stall | school | field | mosque-exterior | city-street | night',
    '- outfit: hijab | panjabi-topi | panjabi | sari | shirt-pants | school-uniform | frock | tshirt-pants',
    '- expression: happy | sad | angry | surprised | neutral;  action: talk | walk | run | wave | laugh | sit | point | idle (legacy pose also works)',
    '- camera: static | zoom-in | zoom-out | pan-left | pan-right;  timeOfDay: day | evening | night',
    '- x হলো চরিত্রের অবস্থান (0 = বাম, 1 = ডান)। একই চরিত্রের নাম/পোশাক/রঙ সব দৃশ্যে একই রাখো।',
    '- শুধু JSON দাও — ভূমিকা, ব্যাখ্যা বা কোড-বেড়া (```) দিও না।'
  ].join('\n');

  function buildShotPrompt(skill) {
    var parts = [];
    parts.push('# স্কিল: ' + skill.manifest.name);
    if (skill.manifest.description) parts.push(skill.manifest.description);
    parts.push('\n## স্কিলের নির্দেশনা\n' + skill.instructions);
    var refs = Object.keys(skill.files || {}).filter(function (p) {
      return skill.files[p].kind === 'text' && (p.indexOf('reference/') === 0 || p.indexOf('examples/') === 0);
    }).sort();
    refs.forEach(function (p) {
      parts.push('\n## রেফারেন্স ফাইল: ' + p + '\n' + skill.files[p].text.slice(0, 8000));
    });
    parts.push('\n## ব্যবহারকারীর ইনপুট');
    skill.manifest.inputs.forEach(function (inp) {
      if (inp.type === 'audio' || inp.type === 'image') {
        parts.push('- ' + inp.label + ': ' + (state.inputFiles[inp.id] ? '(ফাইল দেওয়া আছে)' : '(দেওয়া হয়নি)'));
      } else {
        parts.push('- ' + inp.label + ':\n' + String(state.inputValues[inp.id] || '(খালি)'));
      }
    });
    var targetLen = parseInt(inputVal('length', ''), 10) || skill.manifest.output.length;
    parts.push('\nমোট ভিডিও প্রায় ' + targetLen + ' সেকেন্ড হবে — দৃশ্যগুলোর duration যোগ করে যেন প্রায় ততই হয়।');
    if (skill.manifest.output.style) parts.push('স্টাইল: ' + skill.manifest.output.style);
    parts.push('\n' + SHOT_FORMAT_SPEC);
    return parts.join('\n');
  }

  /* Gemini text call — same pattern as AI Video Maker (BYOK, saved key list,
     failover on 401/402/429 via MunajatTTS.withKeyFailover). */
  var GEMINI_TEXT_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  function geminiTextOnce(model, key, prompt) {
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model
      + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 8192 }
      })
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) {
          var msg = 'Gemini (' + r.status + ')';
          try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) {}
          var err = new Error(msg); err.status = r.status;
          throw err;
        });
      }
      return r.json();
    }).then(function (j) {
      var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      var txt = '';
      parts.forEach(function (pt) { if (pt.text) txt += pt.text; });
      if (!txt.trim()) throw new Error('Gemini খালি উত্তর দিয়েছে।');
      return txt;
    });
  }
  function geminiText(prompt) {
    return TTS.withKeyFailover('gemini', null, function (entry) {
      var chain = Promise.reject(new Error('শুরু'));
      GEMINI_TEXT_MODELS.forEach(function (model) {
        chain = chain.catch(function (prevErr) {
          /* a key problem (401/402/429) must bubble up to failover, not
             retry the next model with the same bad key */
          if (prevErr && [401, 402, 429].indexOf(prevErr.status) >= 0) throw prevErr;
          return geminiTextOnce(model, entry.key, prompt);
        });
      });
      return chain;
    }, 'Gemini key দেওয়া হয়নি। কথাশিল্পী বা AI Video Maker-এ নিজের ফ্রি Gemini key সংরক্ষণ করুন, অথবা নিচের কপি-পেস্ট পদ্ধতি ব্যবহার করুন।');
  }

  /* ================= tolerant shot-list parsing ================= */
  function parseShotList(text) {
    var raw = String(text || '').trim();
    if (!raw) throw new Error('শট লিস্ট খালি — AI-এর উত্তরটি পেস্ট করুন।');
    raw = raw.replace(/```(?:json)?/gi, '').trim();
    var start = raw.search(/[\[{]/);
    if (start < 0) throw new Error('উত্তরে JSON পাওয়া যায়নি। AI-কে শুধু JSON দিতে বলুন, তারপর আবার পেস্ট করুন।');
    var end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'));
    var slice = raw.slice(start, end + 1);
    var data = null;
    var attempts = [slice, slice.replace(/,\s*([}\]])/g, '$1')];
    for (var i = 0; i < attempts.length && !data; i++) {
      try { data = JSON.parse(attempts[i]); } catch (e) { /* try next */ }
    }
    if (!data) throw new Error('JSON পড়া যায়নি — মাঝখানে কিছু কাটা পড়েছে কি? পুরো উত্তরটি আবার পেস্ট করুন।');
    var scenesRaw = Array.isArray(data) ? data : (data.scenes || data.shots || data.shotList);
    if (!Array.isArray(scenesRaw) || !scenesRaw.length) {
      throw new Error('JSON-এ "scenes" তালিকা পাওয়া যায়নি বা খালি।');
    }
    if (scenesRaw.length > 60) scenesRaw = scenesRaw.slice(0, 60);
    var scenes = scenesRaw.map(function (s, idx) { return ENGINE.normalizeScene(s, idx); });
    /* scale to the requested total length when one is set */
    var skill = activeSkill();
    var target = parseInt(inputVal('length', ''), 10) || (skill && skill.manifest.output.length) || 0;
    var total = ENGINE.totalDuration(scenes);
    if (target >= 5 && total > 0 && Math.abs(total - target) / target > 0.25) {
      var f = target / total;
      scenes.forEach(function (sc) { sc.duration = Math.max(1.2, sc.duration * f); });
    }
    return scenes;
  }

  function applyScenes(scenes, sourceLabel) {
    state.scenes = scenes;
    var total = ENGINE.totalDuration(scenes);
    $('sceneSummary').innerHTML = scenes.map(function (sc, i) {
      var setLabel = (ENGINE.SETS.filter(function (s) { return s.id === sc.set; })[0] || {}).label || sc.set;
      var chars = sc.characters.map(function (c) { return c.name; }).join(', ') || '—';
      var dlg = sc.dialogue.map(function (d) { return d.text; }).join(' / ');
      return '<div class="scene-row"><b>দৃশ্য ' + bnNum(i + 1) + '</b> · ' + esc(setLabel)
        + ' · ' + bnNum(sc.duration.toFixed(1)) + ' সেকেন্ড<br>'
        + '<span class="muted">চরিত্র: ' + esc(chars) + '</span>'
        + (dlg ? '<br>💬 ' + esc(dlg) : '')
        + (sc.narration ? '<br><span class="muted">🎙 ' + esc(sc.narration) + '</span>' : '')
        + '</div>';
    }).join('');
    setStatus('shotStatus', '✅ ' + bnNum(scenes.length) + 'টি দৃশ্য তৈরি (' + sourceLabel + '), মোট প্রায় '
      + bnNum(total.toFixed(1)) + ' সেকেন্ড। নিচে প্রিভিউ দেখুন।', 'ok');
    updateVoiceTextPreview();
    drawPreviewFrame(0);
  }

  /* No-AI fallback: split the script into scenes locally. Honest and simple —
     one line = one scene, alternating sets, default family characters. */
  function localShotList() {
    var script = inputVal('script', '') || Object.keys(state.inputValues)
      .map(function (k) { return state.inputValues[k]; }).join('\n');
    var lines = String(script).split(/\r\n|\r|\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!lines.length) throw new Error('স্ক্রিপ্ট খালি — আগে স্ক্রিপ্ট লিখুন।');
    var sets = ['village-home-interior', 'village-home-exterior', 'tea-stall', 'field', 'school', 'mosque-exterior'];
    var scenes = lines.slice(0, 40).map(function (line, i) {
      var m = line.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
      var speaker = m ? m[1].trim() : '';
      var text = m ? m[2].trim() : line;
      var isFemale = /মা|শিউলি|দাদি|নানি|আমেনা|মেয়ে|বোন|খালা|ফুফু/.test(speaker);
      var isChild = /টুনটুন|রাফি|ছেলে|মেয়ে|শিশু/.test(speaker);
      var main = {
        name: speaker || 'কথক',
        outfit: isChild ? 'tshirt-pants' : (isFemale ? 'hijab' : 'panjabi-topi'),
        age: isChild ? 'child' : 'adult',
        expression: /!/.test(text) ? 'surprised' : 'happy',
        pose: 'stand', x: 0.38, color: isFemale ? '#db2777' : '#0d9488'
      };
      var other = {
        name: isFemale ? 'রফিক' : 'শিউলি',
        outfit: isFemale ? 'panjabi-topi' : 'hijab',
        age: 'adult', expression: 'neutral', pose: 'stand', x: 0.66,
        color: isFemale ? '#0d9488' : '#db2777'
      };
      return ENGINE.normalizeScene({
        duration: Math.max(2.5, Math.min(7, text.length / 9)),
        set: sets[i % sets.length],
        timeOfDay: 'day',
        camera: i % 3 === 2 ? 'pan-right' : 'zoom-in',
        characters: speaker ? [main, other] : [other, main],
        dialogue: speaker ? [{ speaker: speaker, text: text }] : [],
        narration: speaker ? '' : text
      }, i);
    });
    return scenes;
  }

  /* ================= preview ================= */
  function outputSize() {
    var skill = activeSkill();
    var fmt = inputVal('format', '') || (skill && skill.manifest.output.format) || '9:16';
    if (fmt === '16:9') return [1280, 720];
    if (fmt === '1:1') return [960, 960];
    return [720, 1280];
  }
  function drawPreviewFrame(t) {
    var canvas = $('previewCanvas');
    var size = outputSize();
    if (canvas.width !== size[0] || canvas.height !== size[1]) {
      canvas.width = size[0]; canvas.height = size[1];
    }
    var skill = activeSkill();
    ENGINE.drawFrame(canvas.getContext('2d'), size[0], size[1], state.scenes, t, {
      watermark: inputVal('watermark', ''),
      subtitles: !!(skill && skill.manifest.output.subtitles)
    });
  }
  function stopPreview() {
    state.playing = false;
    if (state.audioEl) { try { state.audioEl.pause(); } catch (e) {} }
    $('btnPreview').textContent = '▶ প্রিভিউ চালান';
  }
  function togglePreview() {
    if (state.playing) { stopPreview(); return; }
    if (!state.scenes.length) { setStatus('shotStatus', 'আগে শট লিস্ট বানান।', 'err'); return; }
    state.playing = true;
    $('btnPreview').textContent = '⏸ থামান';
    var total = ENGINE.totalDuration(state.scenes);
    var t0 = performance.now();
    if (state.narrationBlob) {
      if (!state.audioEl) state.audioEl = new Audio();
      if (state.audioEl.src) URL.revokeObjectURL(state.audioEl.src);
      state.audioEl.src = URL.createObjectURL(state.narrationBlob);
      state.audioEl.currentTime = 0;
      state.audioEl.play().catch(function () {});
    }
    (function frame(now) {
      if (!state.playing) return;
      var t = (now - t0) / 1000;
      if (t >= total) { drawPreviewFrame(total - 0.01); stopPreview(); return; }
      drawPreviewFrame(t);
      requestAnimationFrame(frame);
    })(t0);
  }

  /* ================= voice ================= */
  function setNarration(blob, label) {
    state.narrationBlob = blob;
    state.narrationLabel = label || '';
    var audio = $('narrationAudio');
    if (audio.src) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(blob);
    audio.hidden = false;
    setStatus('voiceStatus', '✅ বর্ণনার অডিও তৈরি: ' + state.narrationLabel
      + ' — রেন্ডারের সময় ভিডিওর দৈর্ঘ্য এই অডিও অনুযায়ী হবে।', 'ok');
  }
  function voiceText() {
    if (state.scenes.length) {
      var lines = [];
      state.scenes.forEach(function (sc) {
        if (sc.narration) lines.push(sc.narration);
        sc.dialogue.forEach(function (d) { lines.push(d.text); });
      });
      if (lines.length) return lines.join('\n');
    }
    return inputVal('script', '');
  }
  function updateVoiceTextPreview() {
    var el = $('voiceTextPreview');
    if (el) el.value = voiceText();
    buildTeleprompter();
  }

  /* teleprompter self-record */
  var recorder = { stream: null, rec: null, chunks: [], line: 0, lines: [] };
  function buildTeleprompter() {
    var text = voiceText();
    recorder.lines = String(text).split(/\r\n|\r|\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (recorder.line >= recorder.lines.length) recorder.line = Math.max(0, recorder.lines.length - 1);
    var el = $('teleLine');
    if (el) {
      el.textContent = recorder.lines.length
        ? ('লাইন ' + bnNum(recorder.line + 1) + '/' + bnNum(recorder.lines.length) + ': ' + recorder.lines[recorder.line])
        : 'স্ক্রিপ্ট বা শট লিস্ট তৈরি হলে এখানে লাইন ধরে ধরে দেখাবে।';
    }
  }
  function toggleRecord() {
    if (recorder.rec && recorder.rec.state === 'recording') {
      recorder.rec.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('voiceStatus', 'এই ব্রাউজারে মাইক রেকর্ডিং চলে না — অডিও ফাইল আপলোড করুন।', 'err');
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recorder.stream = stream;
      recorder.chunks = [];
      recorder.rec = new MediaRecorder(stream);
      recorder.rec.ondataavailable = function (e) { if (e.data.size) recorder.chunks.push(e.data); };
      recorder.rec.onstop = function () {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        $('btnRecord').textContent = '🎙 রেকর্ড শুরু করুন';
        var blob = new Blob(recorder.chunks, { type: recorder.rec.mimeType || 'audio/webm' });
        if (blob.size) setNarration(blob, 'নিজের রেকর্ডিং (টেলিপ্রম্পটার)');
        else setStatus('voiceStatus', 'রেকর্ডিং খালি এসেছে — আবার চেষ্টা করুন।', 'err');
      };
      recorder.rec.start();
      $('btnRecord').textContent = '⏹ রেকর্ড থামান';
      setStatus('voiceStatus', 'রেকর্ড হচ্ছে… লাইনগুলো পড়ুন, শেষ হলে থামান।', 'busy');
    }).catch(function (e) {
      setStatus('voiceStatus', 'মাইক পাওয়া যায়নি (' + e.message + ') — ব্রাউজারে মাইকের অনুমতি দিন।', 'err');
    });
  }

  /* AI voice via existing engines */
  function refreshVoicePickers() {
    var edgeSel = $('edgeVoiceSelect');
    edgeSel.innerHTML = TTS.EDGE_PRESETS.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.label) + '</option>';
    }).join('');
    var gemSel = $('geminiVoiceSelect');
    gemSel.innerHTML = TTS.GEMINI_VOICES.map(function (v) {
      return '<option value="' + esc(v.id) + '"' + (v.id === 'Charon' ? ' selected' : '') + '>' + esc(v.label) + '</option>';
    }).join('');
  }
  function onVoiceEngineChange() {
    var engine = $('voiceEngineSelect').value;
    ['edge', 'gemini', 'elevenlabs', 'cartesia', 'fish'].forEach(function (e) {
      $('voiceBox-' + e).hidden = e !== engine;
    });
  }
  function loadByokVoices(engine) {
    var sel = $(engine + 'VoiceSelect');
    var keyGetters = { elevenlabs: TTS.getElevenKey, cartesia: TTS.getCartesiaKey, fish: TTS.getFishKey };
    var listers = { elevenlabs: TTS.elevenLabsVoices, cartesia: TTS.cartesiaVoices, fish: TTS.fishVoices };
    var key = keyGetters[engine]();
    if (!key) {
      setStatus('voiceStatus', 'এই ইঞ্জিনের key সংরক্ষণ করা নেই — কথাশিল্পীতে নিজের key দিয়ে আসুন। (BYOK: key শুধু আপনার ব্রাউজারে থাকে।)', 'err');
      return;
    }
    setStatus('voiceStatus', 'ভয়েস তালিকা আনা হচ্ছে…', 'busy');
    listers[engine](key).then(function (voices) {
      sel.innerHTML = voices.map(function (v) {
        return '<option value="' + esc(v.id || v.voiceId || v._id) + '">' + esc(v.name || v.id) + '</option>';
      }).join('');
      setStatus('voiceStatus', voices.length
        ? '✅ ' + bnNum(voices.length) + 'টি ভয়েস পাওয়া গেছে — একটি বাছুন।'
        : 'কোনো ভয়েস পাওয়া যায়নি — key ঠিক আছে কি?', voices.length ? 'ok' : 'err');
    }).catch(function (e) { setStatus('voiceStatus', '❌ ' + e.message, 'err'); });
  }
  function generateAiVoice() {
    var text = $('voiceTextPreview').value.trim();
    if (!text) { setStatus('voiceStatus', 'ভয়েসের লেখা খালি — আগে স্ক্রিপ্ট/শট লিস্ট বানান।', 'err'); return; }
    var engine = $('voiceEngineSelect').value;
    var btn = $('btnAiVoice');
    btn.disabled = true;
    setStatus('voiceStatus', 'ভয়েস বানানো হচ্ছে…', 'busy');
    var job;
    if (engine === 'edge') {
      var preset = TTS.EDGE_PRESETS.filter(function (p) { return p.id === $('edgeVoiceSelect').value; })[0]
        || TTS.EDGE_PRESETS[0];
      job = TTS.edgeTtsMp3({ text: text, voice: preset.voice, pitch: preset.pitch, rate: preset.rate });
    } else if (engine === 'gemini') {
      job = TTS.geminiTtsWav({ text: text, voice: $('geminiVoiceSelect').value, apiKey: TTS.getGeminiKey() });
    } else {
      var voiceId = $(engine + 'VoiceSelect').value;
      if (!voiceId) {
        btn.disabled = false;
        setStatus('voiceStatus', 'আগে "ভয়েস তালিকা আনুন" চেপে একটি ভয়েস বাছুন।', 'err');
        return;
      }
      var makers = { elevenlabs: TTS.elevenLabsTtsMp3, cartesia: TTS.cartesiaTtsMp3, fish: TTS.fishTtsMp3 };
      var keyGetters2 = { elevenlabs: TTS.getElevenKey, cartesia: TTS.getCartesiaKey, fish: TTS.getFishKey };
      job = makers[engine]({ text: text, voiceId: voiceId, apiKey: keyGetters2[engine]() });
    }
    job.then(function (blob) {
      btn.disabled = false;
      var names = { edge: 'Edge TTS (ফ্রি)', gemini: 'Gemini (নিজের key)', elevenlabs: 'ElevenLabs (নিজের key)', cartesia: 'Cartesia (নিজের key)', fish: 'Fish Audio (নিজের key)' };
      setNarration(blob, 'AI ভয়েস — ' + names[engine]);
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('voiceStatus', '❌ ভয়েস বানানো যায়নি: ' + e.message, 'err');
    });
  }

  /* ================= render + MP4 export =================
     Same path as AI Video Maker Phase 19: record the canvas with
     MediaRecorder (WebM in Chrome), then transcode in-browser to real
     H.264/AAC MP4 with the SELF-HOSTED ffmpeg.wasm vendor files of
     AI Video Maker (../ai-video-maker/vendor/ffmpeg/). Any failure falls
     back to the honest raw WebM — never labelled MP4. */
  var FFMPEG_VENDOR = {
    ffmpegJs: '../ai-video-maker/vendor/ffmpeg/ffmpeg.js',
    coreJs: '../ai-video-maker/vendor/ffmpeg/ffmpeg-core.js',
    coreWasm: '../ai-video-maker/vendor/ffmpeg/ffmpeg-core.wasm'
  };
  var ffmpegInstance = null, ffmpegLoadPromise = null;
  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('script লোড হয়নি: ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadFfmpeg() {
    if (ffmpegInstance) return Promise.resolve(ffmpegInstance);
    if (ffmpegLoadPromise) return ffmpegLoadPromise;
    ffmpegLoadPromise = loadScriptOnce(FFMPEG_VENDOR.ffmpegJs).then(function () {
      var FF = window.FFmpegWASM && window.FFmpegWASM.FFmpeg;
      if (!FF) throw new Error('ffmpeg.wasm লাইব্রেরি পাওয়া যায়নি।');
      var ff = new FF();
      return ff.load({
        coreURL: new URL(FFMPEG_VENDOR.coreJs, document.baseURI).href,
        wasmURL: new URL(FFMPEG_VENDOR.coreWasm, document.baseURI).href
      }).then(function () { ffmpegInstance = { ff: ff }; return ffmpegInstance; });
    }).catch(function (err) {
      ffmpegLoadPromise = null;
      throw new Error('ffmpeg.wasm লোড হয়নি (' + (err.message || err) + ')');
    });
    return ffmpegLoadPromise;
  }
  function transcodeToMp4(blob) {
    return loadFfmpeg().then(function (inst) {
      var ff = inst.ff;
      return blob.arrayBuffer().then(function (ab) {
        return ff.writeFile('in.bin', new Uint8Array(ab)).then(function () {
          return ff.exec(['-i', 'in.bin', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '30',
            '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', 'out.mp4']);
        }).then(function (code) {
          if (code !== 0) throw new Error('ffmpeg ব্যর্থ (code ' + code + ')');
          return ff.readFile('out.mp4');
        }).then(function (data) {
          var out = new Blob([data], { type: 'video/mp4' });
          if (!out.size) throw new Error('MP4 ফাইলটি খালি এসেছে।');
          return out;
        }).catch(function (err) {
          try { ff.deleteFile('in.bin'); } catch (e) {}
          try { ff.deleteFile('out.mp4'); } catch (e) {}
          throw err;
        });
      });
    });
  }

  function audioDurationOf(blob) {
    return new Promise(function (resolve) {
      var a = document.createElement('audio');
      var url = URL.createObjectURL(blob);
      a.onloadedmetadata = function () { URL.revokeObjectURL(url); resolve(isFinite(a.duration) ? a.duration : 0); };
      a.onerror = function () { URL.revokeObjectURL(url); resolve(0); };
      a.src = url;
    });
  }

  function renderVideo() {
    if (!state.scenes.length) { setStatus('renderStatus', 'আগে শট লিস্ট বানান।', 'err'); return; }
    stopPreview();
    var btn = $('btnRender');
    btn.disabled = true;
    var scenes = state.scenes.map(function (sc) { return Object.assign({}, sc); });
    var prep = state.narrationBlob ? audioDurationOf(state.narrationBlob) : Promise.resolve(0);
    prep.then(function (audioDur) {
      var total = ENGINE.totalDuration(scenes);
      if (audioDur > 1 && Math.abs(audioDur - total) > 0.5) {
        var f = audioDur / total;
        scenes.forEach(function (sc) { sc.duration = Math.max(0.8, sc.duration * f); });
        total = ENGINE.totalDuration(scenes);
      }
      var size = outputSize();
      var canvas = $('previewCanvas');
      canvas.width = size[0]; canvas.height = size[1];
      var ctx = canvas.getContext('2d');
      var skill = activeSkill();
      var opts = { watermark: inputVal('watermark', ''), subtitles: !!(skill && skill.manifest.output.subtitles) };

      var stream = canvas.captureStream(30);
      var audioCtx = null, audioSource = null;
      var startAudio = Promise.resolve();
      if (state.narrationBlob) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        var dest = audioCtx.createMediaStreamDestination();
        dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
        startAudio = state.narrationBlob.arrayBuffer()
          .then(function (ab) { return audioCtx.decodeAudioData(ab); })
          .then(function (buf) {
            audioSource = audioCtx.createBufferSource();
            audioSource.buffer = buf;
            audioSource.connect(dest);
          });
      }
      return startAudio.then(function () {
        var mime = '';
        ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
          .forEach(function (m) {
            if (!mime && window.MediaRecorder && MediaRecorder.isTypeSupported(m)) mime = m;
          });
        if (!mime) throw new Error('এই ব্রাউজারে ভিডিও রেকর্ডিং চলে না (MediaRecorder নেই)।');
        var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        var done = new Promise(function (resolve) { rec.onstop = resolve; });
        setStatus('renderStatus', 'রেন্ডার হচ্ছে… ' + bnNum(total.toFixed(1)) + ' সেকেন্ডের ভিডিও রিয়েল-টাইমে বানানো হচ্ছে।', 'busy');
        ENGINE.drawFrame(ctx, size[0], size[1], scenes, 0, opts);
        rec.start(250);
        if (audioSource) audioSource.start();
        var t0 = performance.now();
        return new Promise(function (resolve) {
          (function frame(now) {
            var t = (now - t0) / 1000;
            $('renderProgress').value = Math.min(100, Math.round(t / total * 100));
            if (t >= total) {
              ENGINE.drawFrame(ctx, size[0], size[1], scenes, total - 0.01, opts);
              setTimeout(function () { rec.stop(); }, 120);
              resolve();
              return;
            }
            ENGINE.drawFrame(ctx, size[0], size[1], scenes, t, opts);
            requestAnimationFrame(frame);
          })(t0);
        }).then(function () { return done; }).then(function () {
          if (audioCtx) audioCtx.close().catch(function () {});
          var raw = new Blob(chunks, { type: mime.split(';')[0] });
          if (!raw.size) throw new Error('রেকর্ডিং খালি এসেছে।');
          var rawExt = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
          setStatus('renderStatus', 'রেকর্ডিং শেষ — MP4-তে রূপান্তর হচ্ছে (ffmpeg.wasm, প্রথমবার ~৩২ MB লোড হতে পারে)…', 'busy');
          return transcodeToMp4(raw).then(function (mp4) {
            return { blob: mp4, ext: 'mp4', note: 'আসল MP4 (H.264 + AAC)' };
          }).catch(function (err) {
            return { blob: raw, ext: rawExt, note: 'MP4 রূপান্তর হয়নি (' + err.message + ') — তাই আসল ফরম্যাটেই দেওয়া হলো: ' + rawExt.toUpperCase() };
          });
        });
      });
    }).then(function (result) {
      btn.disabled = false;
      $('renderProgress').value = 100;
      state.lastVideo = result;
      var title = safeFileName(inputVal('title', '') || (activeSkill() && activeSkill().manifest.name), 'cartoon-video');
      downloadBlob(result.blob, title + '.' + result.ext);
      var video = $('resultVideo');
      if (video.src) URL.revokeObjectURL(video.src);
      video.src = URL.createObjectURL(result.blob);
      video.hidden = false;
      setStatus('renderStatus', '✅ ভিডিও তৈরি ও ডাউনলোড হয়েছে — ' + result.note
        + ' (' + (result.blob.size / 1048576).toFixed(2) + ' MB)।', 'ok');
    }).catch(function (e) {
      btn.disabled = false;
      setStatus('renderStatus', '❌ রেন্ডার ব্যর্থ: ' + e.message, 'err');
    });
  }

  function downloadThumbnail() {
    if (!state.scenes.length) { setStatus('renderStatus', 'আগে শট লিস্ট বানান।', 'err'); return; }
    var fmt = inputVal('format', '9:16');
    var canvas = document.createElement('canvas');
    if (fmt === '9:16') { canvas.width = 720; canvas.height = 1280; }
    else if (fmt === '1:1') { canvas.width = 1080; canvas.height = 1080; }
    else { canvas.width = 1280; canvas.height = 720; }
    var title = inputVal('title', '') || (activeSkill() && activeSkill().manifest.name) || 'কার্টুন গল্প';
    ENGINE.drawThumbnail(canvas, state.scenes[0], title, inputVal('watermark', ''));
    canvas.toBlob(function (b) {
      if (!b) { setStatus('renderStatus', 'থাম্বনেইল বানানো যায়নি।', 'err'); return; }
      downloadBlob(b, safeFileName(title, 'thumbnail') + '-thumbnail.png');
      setStatus('renderStatus', '✅ থাম্বনেইল PNG ডাউনলোড হয়েছে।', 'ok');
    }, 'image/png');
  }

  function downloadUploadKit() {
    var skill = activeSkill();
    var title = inputVal('title', '') || (skill && skill.manifest.name) || 'কার্টুন গল্প';
    var script = inputVal('script', '');
    var chapters = [];
    var acc = 0;
    state.scenes.forEach(function (sc, i) {
      var mm = String(Math.floor(acc / 60)).padStart(2, '0');
      var ss = String(Math.floor(acc % 60)).padStart(2, '0');
      chapters.push(mm + ':' + ss + ' দৃশ্য ' + (i + 1) + (sc.narration ? ' — ' + sc.narration.slice(0, 60) : ''));
      acc += sc.duration;
    });
    var template = skill && skill.files && skill.files['assets/upload-kit-template.txt']
      ? skill.files['assets/upload-kit-template.txt'].text : null;
    var text;
    if (template) {
      text = template
        .replace(/\{\{title\}\}/g, title)
        .replace(/\{\{script\}\}/g, script)
        .replace(/\{\{chapters\}\}/g, chapters.join('\n'))
        .replace(/\{\{skill\}\}/g, skill.manifest.name);
    } else {
      text = [
        'শিরোনাম (Title):', title, '',
        'বিকল্প শিরোনাম:', title + ' | বাংলা কার্টুন গল্প', title + ' — মজার পারিবারিক গল্প', '',
        'বর্ণনা (Description):',
        'বাংলা কার্টুন গল্প: ' + title,
        script ? script.split('\n').slice(0, 3).join(' ') : '',
        'পরিবারের সবাই মিলে দেখুন। ভালো লাগলে লাইক, কমেন্ট ও শেয়ার করুন।', '',
        'ট্যাগ (Tags):',
        'বাংলা কার্টুন, কার্টুন গল্প, মজার ভিডিও, পারিবারিক গল্প, bangla cartoon, cartoon story', '',
        'অধ্যায় (Chapters):',
        chapters.join('\n') || '(শট লিস্ট তৈরি হলে অধ্যায় আসবে)', '',
        'Facebook ক্যাপশন:',
        '🎬 ' + title + '\nবাংলা কার্টুন গল্প — পরিবারের সবাই মিলে দেখুন! 😊\n#বাংলাকার্টুন #কার্টুনগল্প #মজারভিডিও'
      ].join('\n');
    }
    downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }),
      safeFileName(title, 'upload-kit') + '-upload-kit.txt');
    setStatus('renderStatus', '✅ আপলোড কিট (.txt) ডাউনলোড হয়েছে।', 'ok');
  }

  /* ================= skill creator wizard ================= */
  var creatorInputs = [
    { id: 'script', label: 'গল্পের স্ক্রিপ্ট', type: 'textarea', required: true, options: '' },
    { id: 'title', label: 'ভিডিওর শিরোনাম', type: 'text', required: false, options: '' }
  ];
  function renderCreatorInputs() {
    $('creatorInputs').innerHTML = creatorInputs.map(function (inp, i) {
      return '<div class="creator-input-row" data-row="' + i + '">'
        + '<input type="text" data-f="id" value="' + esc(inp.id) + '" placeholder="id (ইংরেজি)" aria-label="ইনপুট id">'
        + '<input type="text" data-f="label" value="' + esc(inp.label) + '" placeholder="লেবেল (বাংলা)" aria-label="লেবেল">'
        + '<select data-f="type" aria-label="ধরন">'
        + INPUT_TYPES.map(function (t) {
            return '<option value="' + t + '"' + (t === inp.type ? ' selected' : '') + '>' + t + '</option>';
          }).join('') + '</select>'
        + '<input type="text" data-f="options" value="' + esc(inp.options) + '" placeholder="select হলে: মান|লেবেল, মান|লেবেল" aria-label="অপশন">'
        + '<label class="check-label"><input type="checkbox" data-f="required"' + (inp.required ? ' checked' : '') + '> আবশ্যক</label>'
        + '<button type="button" class="btn red sm" data-remove="' + i + '">✕</button>'
        + '</div>';
    }).join('');
    $('creatorInputs').querySelectorAll('[data-remove]').forEach(function (b) {
      b.addEventListener('click', function () {
        syncCreatorInputs();
        creatorInputs.splice(parseInt(b.getAttribute('data-remove'), 10), 1);
        renderCreatorInputs();
      });
    });
  }
  function syncCreatorInputs() {
    $('creatorInputs').querySelectorAll('.creator-input-row').forEach(function (row) {
      var i = parseInt(row.getAttribute('data-row'), 10);
      if (!creatorInputs[i]) return;
      row.querySelectorAll('[data-f]').forEach(function (el) {
        var f = el.getAttribute('data-f');
        creatorInputs[i][f] = f === 'required' ? el.checked : el.value;
      });
    });
  }
  function creatorManifest() {
    syncCreatorInputs();
    var name = $('creatorName').value.trim();
    if (!name) throw new Error('স্কিলের নাম দিন।');
    var inputs = creatorInputs.filter(function (i) { return i.id.trim(); }).map(function (i) {
      var options = [];
      if (i.type === 'select') {
        options = i.options.split(',').map(function (part) {
          var kv = part.split('|');
          return { value: (kv[0] || '').trim(), label: (kv[1] || kv[0] || '').trim() };
        }).filter(function (o) { return o.value; });
      }
      return { id: i.id.trim(), label: i.label.trim() || i.id.trim(), type: i.type,
        required: !!i.required, options: options, default: '' };
    });
    return validateManifest({
      name: name,
      description: $('creatorDesc').value.trim(),
      version: '1.0',
      inputs: inputs,
      output: {
        format: $('creatorFormat').value,
        length: parseInt($('creatorLength').value, 10) || 45,
        style: $('creatorStyle').value.trim(),
        subtitles: $('creatorSubtitles').checked
      }
    });
  }
  function creatorPrompt(manifest) {
    return [
      'তুমি Munajat Cartoon Studio-এর জন্য একটি স্কিলের instructions.md লিখছ।',
      'স্কিলের নাম: ' + manifest.name,
      'বর্ণনা: ' + (manifest.description || '(নেই)'),
      'স্টাইল: ' + (manifest.output.style || '(সাধারণ কার্টুন)'),
      'ইনপুটসমূহ: ' + manifest.inputs.map(function (i) { return i.id + ' (' + i.label + ', ' + i.type + ')'; }).join('; '),
      '',
      'instructions.md লেখো বাংলায় — AI কীভাবে এই ইনপুট থেকে দৃশ্য অনুযায়ী JSON শট লিস্ট বানাবে,',
      'কোন নিয়ম মানবে (পরিষ্কার পারিবারিক বিষয়, শালীন পোশাক: মহিলা hijab, পুরুষ panjabi-topi),',
      'সংলাপ কত ছোট রাখবে, চরিত্রের ধারাবাহিকতা কীভাবে রাখবে — সব পরিষ্কার করে লেখো।',
      'শুধু instructions.md-এর লেখাটাই দাও, অন্য কিছু নয়।'
    ].join('\n');
  }
  function creatorTemplateInstructions(manifest) {
    return [
      '# ' + manifest.name + ' — নির্দেশনা', '',
      manifest.description || '', '',
      '## কাজ',
      'ব্যবহারকারীর ইনপুট থেকে দৃশ্য অনুযায়ী JSON শট লিস্ট বানাও।',
      manifest.output.style ? ('স্টাইল: ' + manifest.output.style) : '', '',
      '## নিয়ম',
      '- বিষয় পরিষ্কার ও পারিবারিক হবে — অশ্লীলতা, গালি, হিংসা নয়।',
      '- মহিলা চরিত্রে outfit "hijab", পুরুষ চরিত্রে "panjabi-topi" ব্যবহার করো।',
      '- একই চরিত্রের নাম, পোশাক ও রঙ সব দৃশ্যে একই রাখো।',
      '- সংলাপ ছোট রাখো (প্রতি লাইন সর্বোচ্চ ১২ শব্দ)।',
      '- প্রতি দৃশ্যে সর্বোচ্চ ৩টি চরিত্র।'
    ].filter(Boolean).join('\n');
  }
  function saveCreatedSkill(instructions) {
    var manifest = creatorManifest();
    if (!instructions || !instructions.trim()) throw new Error('instructions খালি — আগে তৈরি করুন।');
    var skill = {
      id: 'skill-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36),
      builtin: false, enabled: true, createdAt: Date.now(),
      manifest: manifest, instructions: instructions.trim(), files: {}
    };
    return dbPut(skill).then(refreshSkills).then(function () { return skill; });
  }

  /* ================= wiring ================= */
  function copyText(text, statusId) {
    var done = function () { setStatus(statusId, '✅ প্রম্পট কপি হয়েছে — Claude / ChatGPT / Gemini / Antigravity-তে পেস্ট করুন।', 'ok'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        setStatus(statusId, 'কপি হয়নি — লেখাটি নিজে সিলেক্ট করে কপি করুন।', 'err');
      });
    } else {
      setStatus(statusId, 'কপি হয়নি — লেখাটি নিজে সিলেক্ট করে কপি করুন।', 'err');
    }
  }

  function init() {
    $('skillLibrary').addEventListener('click', onLibraryClick);
    $('skillZipInput').addEventListener('change', function (e) {
      onSkillUpload(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    $('useSkillSelect').addEventListener('change', function (e) { selectSkill(e.target.value); });

    $('btnGeminiShots').addEventListener('click', function () {
      var skill;
      try { skill = collectInputs(); } catch (e) { setStatus('shotStatus', e.message, 'err'); return; }
      var btn = $('btnGeminiShots');
      btn.disabled = true;
      setStatus('shotStatus', 'Gemini শট লিস্ট বানাচ্ছে… (নিজের key, ১টি অনুরোধ)', 'busy');
      geminiText(buildShotPrompt(skill)).then(function (txt) {
        btn.disabled = false;
        $('pasteBack').value = txt;
        applyScenes(parseShotList(txt), 'Gemini');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('shotStatus', '❌ ' + e.message, 'err');
      });
    });
    $('btnHandoffPrompt').addEventListener('click', function () {
      var skill;
      try { skill = collectInputs(); } catch (e) { setStatus('shotStatus', e.message, 'err'); return; }
      $('handoffPrompt').value = buildShotPrompt(skill);
      setStatus('shotStatus', 'প্রম্পট তৈরি — "প্রম্পট কপি করুন" চেপে যেকোনো AI-তে পেস্ট করুন, উত্তর এনে নিচে পেস্ট করুন।', 'ok');
    });
    $('btnCopyPrompt').addEventListener('click', function () {
      if (!$('handoffPrompt').value.trim()) {
        try {
          var skill = collectInputs();
          $('handoffPrompt').value = buildShotPrompt(skill);
        } catch (e) { setStatus('shotStatus', e.message, 'err'); return; }
      }
      copyText($('handoffPrompt').value, 'shotStatus');
    });
    $('btnParsePaste').addEventListener('click', function () {
      try { applyScenes(parseShotList($('pasteBack').value), 'পেস্ট করা উত্তর'); }
      catch (e) { setStatus('shotStatus', '❌ ' + e.message, 'err'); }
    });
    $('btnLocalShots').addEventListener('click', function () {
      try { collectInputs(); applyScenes(localShotList(), 'AI ছাড়া, স্ক্রিপ্ট থেকে'); }
      catch (e) { setStatus('shotStatus', '❌ ' + e.message, 'err'); }
    });

    $('btnPreview').addEventListener('click', togglePreview);
    $('btnRender').addEventListener('click', renderVideo);
    $('btnThumbnail').addEventListener('click', downloadThumbnail);
    $('btnUploadKit').addEventListener('click', downloadUploadKit);

    $('narrationUpload').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) setNarration(f, 'আপলোড করা অডিও: ' + f.name);
    });
    $('btnRecord').addEventListener('click', toggleRecord);
    $('btnTelePrev').addEventListener('click', function () {
      recorder.line = Math.max(0, recorder.line - 1); buildTeleprompter();
    });
    $('btnTeleNext').addEventListener('click', function () {
      recorder.line = Math.min(Math.max(0, recorder.lines.length - 1), recorder.line + 1); buildTeleprompter();
    });
    $('voiceEngineSelect').addEventListener('change', onVoiceEngineChange);
    ['elevenlabs', 'cartesia', 'fish'].forEach(function (engine) {
      $('btnVoices-' + engine).addEventListener('click', function () { loadByokVoices(engine); });
    });
    $('btnAiVoice').addEventListener('click', generateAiVoice);

    renderCreatorInputs();
    $('btnAddCreatorInput').addEventListener('click', function () {
      syncCreatorInputs();
      creatorInputs.push({ id: '', label: '', type: 'text', required: false, options: '' });
      renderCreatorInputs();
    });
    $('btnCreatorTemplate').addEventListener('click', function () {
      try {
        $('creatorInstructions').value = creatorTemplateInstructions(creatorManifest());
        setStatus('creatorStatus', 'খসড়া instructions তৈরি — চাইলে সম্পাদনা করে সংরক্ষণ করুন।', 'ok');
      } catch (e) { setStatus('creatorStatus', e.message, 'err'); }
    });
    $('btnCreatorGemini').addEventListener('click', function () {
      var manifest;
      try { manifest = creatorManifest(); } catch (e) { setStatus('creatorStatus', e.message, 'err'); return; }
      var btn = $('btnCreatorGemini');
      btn.disabled = true;
      setStatus('creatorStatus', 'Gemini instructions লিখছে… (নিজের key)', 'busy');
      geminiText(creatorPrompt(manifest)).then(function (txt) {
        btn.disabled = false;
        $('creatorInstructions').value = txt.trim();
        setStatus('creatorStatus', '✅ instructions তৈরি — দেখে নিয়ে সংরক্ষণ করুন।', 'ok');
      }).catch(function (e) {
        btn.disabled = false;
        setStatus('creatorStatus', '❌ ' + e.message, 'err');
      });
    });
    $('btnCreatorHandoff').addEventListener('click', function () {
      try {
        $('creatorHandoffPrompt').value = creatorPrompt(creatorManifest());
        setStatus('creatorStatus', 'প্রম্পট তৈরি — কপি করে যেকোনো AI-তে পেস্ট করুন, উত্তর এনে instructions বাক্সে পেস্ট করুন।', 'ok');
      } catch (e) { setStatus('creatorStatus', e.message, 'err'); }
    });
    $('btnCreatorCopy').addEventListener('click', function () {
      if (!$('creatorHandoffPrompt').value.trim()) $('btnCreatorHandoff').click();
      if ($('creatorHandoffPrompt').value.trim()) copyText($('creatorHandoffPrompt').value, 'creatorStatus');
    });
    $('btnCreatorSave').addEventListener('click', function () {
      saveCreatedSkill($('creatorInstructions').value).then(function (skill) {
        setStatus('creatorStatus', '✅ "' + skill.manifest.name + '" স্কিল লাইব্রেরিতে সংরক্ষিত হয়েছে।', 'ok');
        $('skillLibraryCard').scrollIntoView({ behavior: 'smooth' });
      }).catch(function (e) { setStatus('creatorStatus', '❌ ' + e.message, 'err'); });
    });
    $('btnCreatorExport').addEventListener('click', function () {
      try {
        var manifest = creatorManifest();
        var instructions = $('creatorInstructions').value.trim() || creatorTemplateInstructions(manifest);
        downloadBlob(skillToZipBlob({ manifest: manifest, instructions: instructions, files: {} }),
          safeFileName(manifest.name, 'skill') + '.zip');
        setStatus('creatorStatus', '✅ স্কিল ZIP ডাউনলোড হয়েছে।', 'ok');
      } catch (e) { setStatus('creatorStatus', '❌ ' + e.message, 'err'); }
    });

    refreshVoicePickers();
    onVoiceEngineChange();
    /* Deep link from Home (Phase 31): ?action=use scrolls to the
       use-skill card. Param stripped so refresh stays put. */
    try {
      var _params = new URLSearchParams(window.location.search);
      if (_params.get('action') === 'use') {
        var _u = new URL(window.location.href);
        _u.searchParams.delete('action');
        window.history.replaceState(null, '', _u.pathname + _u.search + _u.hash);
        setTimeout(function () {
          var card = $('useSkillCard');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
          var sel = $('useSkillSelect');
          if (sel) sel.focus();
        }, 450);
      }
    } catch (e) {}
    seedStarterIfNeeded().then(refreshSkills).then(function () {
      var sel = $('useSkillSelect');
      if (sel.value) selectSkill(sel.value);
      drawPreviewFrame(0);
    }).catch(function (e) { setStatus('libraryStatus', e.message, 'err'); });
  }

  /* exposed for the headless verification harness (read-only helpers) */
  window.MunajatCartoonStudio = {
    zipRead: zipRead, zipWrite: zipWrite, skillFromFiles: skillFromFiles,
    parseShotList: parseShotList, buildShotPrompt: buildShotPrompt,
    validateManifest: validateManifest, state: state
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
