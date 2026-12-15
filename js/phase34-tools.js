/* Munajat Phase 34 Part 2 — shared tools (100% original):
   1) word-level animated captions (6 presets) + SRT/VTT subtitle export
   2) voice cleanup (silence trim + noise gate/high-pass + loudness
      normalize to approx -14 LUFS) — browser WebAudio/sample processing
   3) Brand Kit (saved presets: logo, colours, Bangla font, intro/outro
      cards, watermark) with manage UI + canvas overlay/card drawing.
   Used by Magic Studio, Cartoon Studio 2, MotionZ Pro, AI Video Maker,
   KothaShilpi and Home. No network, no secrets, everything local. */
(function () {
  'use strict';
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ================= injected UI styles (theme-aware) ================= */
  var styleDone = false;
  function injectStyles() {
    if (styleDone || typeof document === 'undefined') return;
    styleDone = true;
    var css = [
      '.p34{font-size:14px;line-height:1.55}',
      '.p34 h3{margin:0 0 6px;font-size:16px}',
      '.p34 .p34-muted{opacity:.78;font-size:13px;margin:4px 0}',
      '.p34 .p34-row{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:8px 0}',
      '.p34 .p34-row>div{flex:1 1 150px;min-width:130px}',
      '.p34 label{display:block;font-weight:600;margin:6px 0 3px;font-size:13.5px}',
      '.p34 input[type=text],.p34 select,.p34 textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:9px;border:1px solid rgba(128,140,160,.55);background:transparent;color:inherit;font:inherit;font-size:14px}',
      '.p34 input[type=color]{width:100%;height:38px;border:1px solid rgba(128,140,160,.55);border-radius:9px;background:transparent;padding:2px}',
      '.p34 input[type=range]{width:100%}',
      '.p34 .p34-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;background:linear-gradient(135deg,#7c3aed,#0d9488);color:#fff}',
      '.p34 .p34-btn.ghost{background:transparent;color:inherit;border:1.5px solid rgba(128,140,160,.7)}',
      '.p34 .p34-btn.red{background:#dc2626;color:#fff}',
      '.p34 .p34-btn:disabled{opacity:.5;cursor:wait}',
      '.p34 .p34-status{margin:8px 0;font-size:13.5px;min-height:1.2em}',
      '.p34 .p34-status.ok{color:#059669}.p34 .p34-status.err{color:#dc2626}',
      '.p34 .p34-check{display:flex;gap:7px;align-items:center;font-weight:600;cursor:pointer;margin:6px 0}',
      '.p34 audio{width:100%;margin:4px 0}',
      '.p34 .p34-levels{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}',
      '.p34 .p34-level{flex:1 1 200px;border:1px solid rgba(128,140,160,.5);border-radius:11px;padding:9px 12px}',
      '.p34 .p34-level b{display:block;margin-bottom:3px}',
      '.p34 .p34-kitlist{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}',
      '.p34 .p34-kitchip{display:flex;gap:7px;align-items:center;border:1.5px solid rgba(128,140,160,.6);border-radius:99px;padding:5px 12px 5px 6px;cursor:pointer;background:transparent;color:inherit;font:inherit;font-weight:700;font-size:13.5px}',
      '.p34 .p34-kitchip.on{border-color:#0d9488;box-shadow:0 0 0 2px rgba(13,148,136,.35)}',
      '.p34 .p34-sw{width:20px;height:20px;border-radius:50%;border:2px solid rgba(255,255,255,.85);box-shadow:0 0 0 1px rgba(0,0,0,.25);flex:none}',
      '.p34 .p34-logoimg{max-height:56px;max-width:160px;border-radius:8px;display:block;margin:4px 0}',
      '.p34 .p34-empty{border:1.5px dashed rgba(128,140,160,.65);border-radius:12px;padding:12px;margin:8px 0}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'p34-styles'; st.textContent = css;
    document.head.appendChild(st);
  }

  /* ================= 1. word-level captions ================= */
  var WORD_PRESETS = [
    { id: 'karaoke', label: '🎤 কারাওকে ফিল — বলা শব্দ রঙে ভরে' },
    { id: 'pop', label: '💥 পপ শব্দ — চলতি শব্দ বড় হয়ে লাফায়' },
    { id: 'box', label: '🟩 বাক্স হাইলাইট — চলতি শব্দে রঙিন বাক্স' },
    { id: 'underline', label: '〰️ আন্ডারলাইন — চলতি শব্দের নিচে দাগ' },
    { id: 'big-bold', label: '🔠 বড় বোল্ড — বড় লেখা, চলতি শব্দ জ্বলে' },
    { id: 'minimal', label: '🤍 মিনিমাল — হালকা, শুধু চলতি শব্দ উজ্জ্বল' }
  ];
  function wordPresetOptions(selected) {
    return WORD_PRESETS.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === selected ? ' selected' : '') + '>' + esc(p.label) + '</option>';
    }).join('');
  }
  function splitWords(text) { return String(text || '').split(/\s+/).filter(Boolean); }
  /* Active word index from 0..1 progress. Word timing is an honest
     approximation: the line duration is shared across words weighted by
     word length (longer words get a little more time). */
  function activeWordIndex(words, progress) {
    if (!words.length) return -1;
    var weights = words.map(function (w) { return 2 + Math.min(10, w.length); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var target = clamp(progress, 0, 0.9999) * total, acc = 0;
    for (var i = 0; i < words.length; i++) {
      acc += weights[i];
      if (target < acc) return i;
    }
    return words.length - 1;
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /* Draw animated word captions. opts: {preset, progress(0..1), font,
     color, accent, size(0.6..1.8), position bottom|top|center,
     bgStyle dark|light|brand|none, localT(seconds in line, for pop anim)}
     Returns the active word index (for tests / callers). */
  function drawWordCaption(ctx, W, H, text, opts) {
    opts = opts || {};
    var words = splitWords(text);
    if (!words.length) return -1;
    var preset = opts.preset || 'karaoke';
    var progress = clamp(opts.progress == null ? 0 : opts.progress, 0, 1);
    var active = activeWordIndex(words, progress);
    var u = Math.min(W, H) / 720;
    var sizeMul = clamp(opts.size || 1, 0.6, 1.9) * (preset === 'big-bold' ? 1.45 : 1);
    var fs = Math.max(15, 33 * u * (W < H ? 1.12 : 1) * sizeMul);
    var fontFamily = opts.font || '"Hind Siliguri", system-ui, sans-serif';
    var color = opts.color || '#ffffff';
    var accent = opts.accent || '#fde047';
    ctx.save();
    ctx.font = '700 ' + fs + 'px ' + fontFamily;
    /* wrap into lines of word objects with measured widths */
    var maxW = W * 0.86, spaceW = ctx.measureText(' ').width;
    var lines = [], cur = [], curW = 0;
    words.forEach(function (w, i) {
      var ww = ctx.measureText(w).width;
      if (cur.length && curW + spaceW + ww > maxW) { lines.push(cur); cur = []; curW = 0; }
      cur.push({ w: w, i: i, ww: ww });
      curW += (cur.length > 1 ? spaceW : 0) + ww;
    });
    if (cur.length) lines.push(cur);
    lines = lines.slice(0, 3);
    var lineH = fs * 1.38;
    var boxH = lines.length * lineH + 26 * u;
    var pos = opts.position || 'bottom';
    var boxY = pos === 'top' ? H * 0.035 : pos === 'center' ? (H - boxH) / 2 : H - boxH - H * 0.04;
    var bgStyle = opts.bgStyle || (preset === 'minimal' ? 'none' : 'dark');
    if (bgStyle !== 'none') {
      rr(ctx, W * 0.045, boxY, W * 0.91, boxH, 16 * u);
      ctx.fillStyle = bgStyle === 'light' ? 'rgba(255,255,255,0.90)'
        : bgStyle === 'brand' ? 'rgba(13,148,136,0.88)' : 'rgba(2,6,23,0.72)';
      ctx.fill();
    }
    ctx.textBaseline = 'middle';
    lines.forEach(function (line, li) {
      var totalW = line.reduce(function (s, o) { return s + o.ww; }, 0) + spaceW * (line.length - 1);
      var x = W / 2 - totalW / 2;
      var y = boxY + 13 * u + lineH * (li + 0.5);
      line.forEach(function (o) {
        var isActive = o.i === active, isPast = o.i < active;
        ctx.save();
        ctx.textAlign = 'left';
        if (preset === 'box' && isActive) {
          ctx.fillStyle = accent;
          rr(ctx, x - 6 * u, y - fs * 0.66, o.ww + 12 * u, fs * 1.32, 9 * u);
          ctx.fill();
        }
        if (preset === 'pop' && isActive) {
          /* pop scale pulses at the start of the word's slice */
          var wordsCount = words.length;
          var slice = progress * wordsCount - active;
          var pop = 1 + 0.34 * Math.max(0, 1 - slice * 2.4);
          ctx.translate(x + o.ww / 2, y);
          ctx.scale(pop, pop);
          ctx.translate(-(x + o.ww / 2), -y);
        }
        if (bgStyle === 'none' || preset === 'minimal') {
          ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 7 * u;
        }
        if (preset === 'karaoke') ctx.fillStyle = (isPast || isActive) ? accent : color;
        else if (preset === 'box') ctx.fillStyle = isActive ? '#111827' : color;
        else if (preset === 'pop') ctx.fillStyle = isActive ? accent : color;
        else if (preset === 'big-bold') ctx.fillStyle = isActive ? accent : color;
        else if (preset === 'minimal') {
          ctx.globalAlpha = isActive ? 1 : 0.55;
          ctx.fillStyle = isActive ? accent : color;
        } else ctx.fillStyle = color; /* underline */
        if (preset === 'big-bold') {
          ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(2,6,23,0.9)'; ctx.lineJoin = 'round';
          ctx.strokeText(o.w, x, y);
        }
        ctx.fillText(o.w, x, y);
        if (preset === 'underline' && isActive) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = accent;
          rr(ctx, x, y + fs * 0.58, o.ww, Math.max(3, fs * 0.11), fs * 0.05);
          ctx.fill();
        }
        ctx.restore();
        x += o.ww + spaceW;
      });
    });
    ctx.restore();
    return active;
  }
  var WORD_NOTE_BN = 'শব্দ ধরে হাইলাইটের সময় আনুমানিক — দৃশ্য/লাইনের সময়কে শব্দের দৈর্ঘ্য অনুযায়ী ভাগ করে হিসাব করা হয়, ভয়েসের আসল শব্দ-সময় নয়।';

  /* ================= SRT / VTT ================= */
  /* cues: [{start, end, text}] in seconds. */
  function fmtTs(sec, sep) {
    sec = Math.max(0, sec || 0);
    var ms = Math.round((sec - Math.floor(sec)) * 1000);
    var s = Math.floor(sec);
    if (ms === 1000) { ms = 0; s += 1; }
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return p2(h) + ':' + p2(m) + ':' + p2(ss) + sep + ('00' + ms).slice(-3);
  }
  function cleanCues(cues) {
    return (cues || []).filter(function (c) { return c && String(c.text || '').trim(); })
      .map(function (c) {
        var start = Math.max(0, c.start || 0);
        var end = Math.max(start + 0.4, c.end || start + 2);
        return { start: start, end: end, text: String(c.text).trim() };
      }).sort(function (a, b) { return a.start - b.start; });
  }
  function buildSrt(cues) {
    return cleanCues(cues).map(function (c, i) {
      return (i + 1) + '\n' + fmtTs(c.start, ',') + ' --> ' + fmtTs(c.end, ',') + '\n' + c.text;
    }).join('\n\n') + '\n';
  }
  function buildVtt(cues) {
    return 'WEBVTT\n\n' + cleanCues(cues).map(function (c) {
      return fmtTs(c.start, '.') + ' --> ' + fmtTs(c.end, '.') + '\n' + c.text;
    }).join('\n\n') + '\n';
  }
  /* Build cues from scenes. getLines(scene) -> [text,...] (dialogue lines
     or one narration/caption), getDur(scene) -> seconds. offset shifts
     everything (e.g. brand intro card). Lines share the scene time
     weighted by length — same honest approximation as word captions. */
  function cuesFromScenes(scenes, getLines, getDur, offset) {
    var cues = [], acc = offset || 0;
    (scenes || []).forEach(function (sc) {
      var dur = Math.max(0.4, getDur(sc) || 4);
      var lines = (getLines(sc) || []).map(function (t) { return String(t || '').trim(); }).filter(Boolean);
      if (lines.length) {
        var weights = lines.map(function (t) { return 4 + t.length; });
        var total = weights.reduce(function (a, b) { return a + b; }, 0);
        var t = acc;
        lines.forEach(function (line, i) {
          var d = dur * weights[i] / total;
          cues.push({ start: t, end: t + d, text: line });
          t += d;
        });
      }
      acc += dur;
    });
    return cues;
  }
  function downloadSubtitles(cues, format, baseName) {
    var isVtt = format === 'vtt';
    var text = isVtt ? buildVtt(cues) : buildSrt(cues);
    downloadBlob(new Blob(['\ufeff' + text],
      { type: (isVtt ? 'text/vtt' : 'text/plain') + ';charset=utf-8' }),
      (baseName || 'subtitles') + '.' + (isVtt ? 'vtt' : 'srt'));
    return text;
  }

  /* ================= 2. voice cleanup ================= */
  var audioCtxShared = null;
  function sharedCtx() {
    if (!audioCtxShared) {
      var AC = window.AudioContext || window.webkitAudioContext;
      audioCtxShared = new AC();
    }
    if (audioCtxShared.state === 'suspended') audioCtxShared.resume().catch(function () {});
    return audioCtxShared;
  }
  function decodeBlob(blob) {
    var ctx = sharedCtx();
    return blob.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab); });
  }
  /* Level measurement. lufs is an approximation: integrated RMS level
     (BS.1770-style offset -0.691, no K-weighting/gating) — labelled as
     approximate in the UI, never presented as studio metering. */
  function measureChannels(channels, sampleRate) {
    var sum = 0, peak = 0, n = 0;
    channels.forEach(function (ch) {
      for (var i = 0; i < ch.length; i++) {
        var v = ch[i]; sum += v * v; n++;
        var a = Math.abs(v); if (a > peak) peak = a;
      }
    });
    var rms = n ? Math.sqrt(sum / n) : 0;
    var rmsDb = rms > 0 ? 20 * Math.log10(rms) : -Infinity;
    return {
      duration: channels.length ? channels[0].length / sampleRate : 0,
      rmsDb: rmsDb,
      peakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity,
      lufsApprox: rms > 0 ? rmsDb - 0.691 : -Infinity
    };
  }
  function measureBuffer(buf) {
    var chans = [];
    for (var c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
    return measureChannels(chans, buf.sampleRate);
  }
  function encodeWavChannels(channels, sampleRate) {
    var numCh = channels.length, len = channels[0].length;
    var bytes = 44 + len * numCh * 2;
    var ab = new ArrayBuffer(bytes), v = new DataView(ab);
    function wstr(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    wstr(0, 'RIFF'); v.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, numCh, true); v.setUint32(24, sampleRate, true);
    v.setUint32(28, sampleRate * numCh * 2, true); v.setUint16(32, numCh * 2, true);
    v.setUint16(34, 16, true); wstr(36, 'data'); v.setUint32(40, len * numCh * 2, true);
    var off = 44;
    for (var i = 0; i < len; i++) {
      for (var c = 0; c < numCh; c++) {
        var s = clamp(channels[c][i], -1, 1);
        v.setInt16(off, Math.round(s * 32767), true); off += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  }
  /* Process an AudioBuffer.
     opts: {trimSilence, thresholdDb (-60..-20), maxPauseSec,
            noiseReduce, normalize, targetLufs (-14)}
     Returns {blob, before, after, removedSec, gainDb}. */
  function processBuffer(buf, opts) {
    opts = opts || {};
    var sr = buf.sampleRate, numCh = buf.numberOfChannels;
    var src = [];
    for (var c = 0; c < numCh; c++) src.push(new Float32Array(buf.getChannelData(c)));
    var before = measureChannels(src, sr);
    var len = src[0].length;
    /* mono envelope for silence detection */
    var mono = new Float32Array(len);
    for (var i = 0; i < len; i++) {
      var s = 0;
      for (var c2 = 0; c2 < numCh; c2++) s += src[c2][i];
      mono[i] = s / numCh;
    }
    /* noise reduction: 90 Hz one-pole high-pass (rumble/fan) + soft gate */
    if (opts.noiseReduce) {
      var alpha = 1 / (1 + 2 * Math.PI * 90 / sr);
      src = src.map(function (ch) {
        var out = new Float32Array(ch.length), prevIn = 0, prevOut = 0;
        for (var j = 0; j < ch.length; j++) {
          prevOut = alpha * (prevOut + ch[j] - prevIn);
          prevIn = ch[j]; out[j] = prevOut;
        }
        return out;
      });
      /* gate: smooth envelope, attenuate below threshold */
      var thr = Math.pow(10, (opts.thresholdDb == null ? -42 : opts.thresholdDb) / 20);
      var env = new Float32Array(len), e = 0;
      var atk = 1 - Math.exp(-1 / (0.004 * sr)), rel = 1 - Math.exp(-1 / (0.12 * sr));
      for (var k = 0; k < len; k++) {
        var a = Math.abs(mono[k]);
        e += (a - e) * (a > e ? atk : rel);
        env[k] = e;
      }
      src = src.map(function (ch) {
        var out = new Float32Array(ch.length);
        for (var j = 0; j < ch.length; j++) {
          var g = env[j] >= thr ? 1 : clamp(env[j] / thr, 0.08, 1);
          out[j] = ch[j] * (0.12 + 0.88 * g);
        }
        return out;
      });
    }
    /* silence trimming: cut pauses longer than maxPauseSec down to it */
    var removedSec = 0;
    if (opts.trimSilence) {
      var frame = Math.max(1, Math.round(sr * 0.01)); /* 10 ms frames */
      var nFrames = Math.ceil(len / frame);
      var thrDb = opts.thresholdDb == null ? -42 : opts.thresholdDb;
      var silent = new Array(nFrames);
      for (var f = 0; f < nFrames; f++) {
        var sum = 0, cnt = 0;
        for (var j2 = f * frame; j2 < Math.min(len, (f + 1) * frame); j2++) { sum += mono[j2] * mono[j2]; cnt++; }
        var db = cnt && sum > 0 ? 10 * Math.log10(sum / cnt) : -Infinity;
        silent[f] = db < thrDb;
      }
      var maxPauseFrames = Math.max(5, Math.round((opts.maxPauseSec || 0.45) / 0.01));
      var keep = new Array(nFrames).fill(true);
      var f2 = 0;
      while (f2 < nFrames) {
        if (!silent[f2]) { f2++; continue; }
        var start = f2;
        while (f2 < nFrames && silent[f2]) f2++;
        var runLen = f2 - start;
        var atEdge = start === 0 || f2 === nFrames;
        var allow = atEdge ? Math.min(runLen, 15) : maxPauseFrames; /* edges keep <=0.15s */
        if (runLen > allow) {
          var cutStart = start + Math.floor(allow / 2);
          var cutEnd = f2 - Math.ceil(allow / 2);
          for (var cf = cutStart; cf < cutEnd; cf++) keep[cf] = false;
        }
      }
      var keptSamples = 0;
      keep.forEach(function (k2, idx) { if (k2) keptSamples += Math.min(frame, len - idx * frame); });
      if (keptSamples > sr * 0.1 && keptSamples < len) {
        removedSec = (len - keptSamples) / sr;
        src = src.map(function (ch) {
          var out = new Float32Array(keptSamples), o = 0;
          keep.forEach(function (k2, idx) {
            if (!k2) return;
            var end = Math.min(len, (idx + 1) * frame);
            for (var j3 = idx * frame; j3 < end; j3++) out[o++] = ch[j3];
          });
          return out;
        });
        len = keptSamples;
      }
    }
    /* loudness normalize toward target (approx LUFS) with peak ceiling */
    var gainDb = 0;
    if (opts.normalize) {
      var mid = measureChannels(src, sr);
      var target = opts.targetLufs == null ? -14 : opts.targetLufs;
      if (isFinite(mid.lufsApprox)) {
        gainDb = clamp(target - mid.lufsApprox, -24, 24);
        var gain = Math.pow(10, gainDb / 20);
        var peakAfter = Math.pow(10, mid.peakDb / 20) * gain;
        var ceiling = Math.pow(10, -1 / 20);
        src = src.map(function (ch) {
          var out = new Float32Array(ch.length);
          for (var j = 0; j < ch.length; j++) {
            var v = ch[j] * gain;
            if (peakAfter > ceiling) v = Math.tanh(v / ceiling) * ceiling; /* soft limit */
            out[j] = clamp(v, -1, 1);
          }
          return out;
        });
      }
    }
    var after = measureChannels(src, sr);
    return {
      blob: encodeWavChannels(src, sr),
      before: before, after: after,
      removedSec: removedSec, gainDb: gainDb
    };
  }
  function fmtDb(v) { return isFinite(v) ? bnNum(v.toFixed(1)) : '−∞'; }
  function levelText(m) {
    return 'দৈর্ঘ্য ' + bnNum(m.duration.toFixed(1)) + ' সেকেন্ড · আনুমানিক লাউডনেস '
      + fmtDb(m.lufsApprox) + ' LUFS · সর্বোচ্চ ' + fmtDb(m.peakDb) + ' dB';
  }
  /* Mount voice-cleanup UI. opts: {getBlob()->Blob|null,
     setBlob(blob,label), onChange()} — apply replaces the app voice
     (so preview + render use cleaned audio), revert restores original. */
  function mountVoiceCleanup(el, opts) {
    if (!el) return null;
    injectStyles();
    el.classList.add('p34');
    el.innerHTML =
      '<h3>🧹 ভয়েস ক্লিনআপ (Voice Cleanup)</h3>'
      + '<p class="p34-muted">লম্বা নীরবতা ছেঁটে ফেলা, হালকা নয়েজ কমানো আর আওয়াজ প্রায় −14 LUFS-এ মেলানো — সব ব্রাউজারেই হয়, ফ্রি। '
      + 'সৎ কথা: এটি ব্রাউজার-প্রসেসিং, স্টুডিও-মানের নয়; লাউডনেসের হিসাব আনুমানিক। আপলোড করা, রেকর্ড করা বা AI-বানানো — সব ভয়েসেই চলবে।</p>'
      + '<div class="p34-row">'
      + '<div><label>নীরবতার সীমা (<span data-p34="thrVal">−42</span> dB) — বেশি হলে বেশি ছাঁটবে</label>'
      + '<input type="range" data-p34="thr" min="-60" max="-24" step="1" value="-42"></div>'
      + '<div><label>সর্বোচ্চ বিরতি রাখুন (<span data-p34="pauseVal">০.৪৫</span> সেকেন্ড)</label>'
      + '<input type="range" data-p34="pause" min="0.15" max="1.5" step="0.05" value="0.45"></div>'
      + '</div>'
      + '<label class="p34-check"><input type="checkbox" data-p34="trim" checked> ✂️ লম্বা নীরবতা ছাঁটুন</label>'
      + '<label class="p34-check"><input type="checkbox" data-p34="noise" checked> 🔇 নয়েজ কমান (হাই-পাস + গেট)</label>'
      + '<label class="p34-check"><input type="checkbox" data-p34="norm" checked> 🔊 আওয়াজ মেলান (প্রায় −14 LUFS)</label>'
      + '<div class="p34-row" style="align-items:center">'
      + '<button type="button" class="p34-btn" data-p34="process">🧹 ক্লিনআপ করে দেখুন</button>'
      + '<button type="button" class="p34-btn ghost" data-p34="apply" disabled>✅ এই ক্লিন ভয়েসটাই বসান</button>'
      + '<button type="button" class="p34-btn ghost" data-p34="revert" disabled>↩ আগের ভয়েসে ফিরুন</button>'
      + '</div>'
      + '<div class="p34-levels" data-p34="levels" hidden>'
      + '<div class="p34-level"><b>আগে</b><span data-p34="beforeText"></span><audio controls data-p34="beforeAudio"></audio></div>'
      + '<div class="p34-level"><b>পরে (ক্লিন)</b><span data-p34="afterText"></span><audio controls data-p34="afterAudio"></audio></div>'
      + '</div>'
      + '<div class="p34-status" data-p34="status" aria-live="polite"></div>';
    function q(name) { return el.querySelector('[data-p34="' + name + '"]'); }
    var state = { original: null, cleaned: null, applied: false, result: null };
    function setStatus(msg, kind) {
      var s = q('status'); s.textContent = msg || '';
      s.className = 'p34-status' + (kind ? ' ' + kind : '');
    }
    q('thr').addEventListener('input', function () { q('thrVal').textContent = bnNum(q('thr').value).replace('-', '−'); });
    q('pause').addEventListener('input', function () { q('pauseVal').textContent = bnNum(parseFloat(q('pause').value).toFixed(2)); });
    function refresh() {
      var has = !!(opts.getBlob && opts.getBlob());
      q('process').disabled = !has;
      if (!has) setStatus('আগে ভয়েস বসান (আপলোড / রেকর্ড / AI) — তারপর ক্লিনআপ করা যাবে।');
      else if (!state.result) setStatus('');
    }
    q('process').addEventListener('click', function () {
      var blob = opts.getBlob && opts.getBlob();
      if (!blob) { setStatus('ভয়েস পাওয়া যায়নি — আগে ভয়েস বসান।', 'err'); return; }
      q('process').disabled = true;
      setStatus('ক্লিনআপ হচ্ছে…');
      decodeBlob(blob).then(function (buf) {
        var res = processBuffer(buf, {
          trimSilence: q('trim').checked,
          noiseReduce: q('noise').checked,
          normalize: q('norm').checked,
          thresholdDb: parseInt(q('thr').value, 10),
          maxPauseSec: parseFloat(q('pause').value),
          targetLufs: -14
        });
        state.original = blob; state.cleaned = res.blob; state.result = res; state.applied = false;
        q('levels').hidden = false;
        q('beforeText').textContent = levelText(res.before);
        q('afterText').textContent = levelText(res.after)
          + (res.removedSec > 0.05 ? ' · নীরবতা ছাঁটা হয়েছে ' + bnNum(res.removedSec.toFixed(1)) + ' সেকেন্ড' : ' · ছাঁটার মতো লম্বা নীরবতা পাওয়া যায়নি');
        var ba = q('beforeAudio'), aa = q('afterAudio');
        if (ba.src) URL.revokeObjectURL(ba.src);
        if (aa.src) URL.revokeObjectURL(aa.src);
        ba.src = URL.createObjectURL(blob);
        aa.src = URL.createObjectURL(res.blob);
        q('apply').disabled = false; q('revert').disabled = true;
        setStatus('✅ ক্লিনআপ তৈরি — আগে/পরে শুনে দেখুন, পছন্দ হলে “বসান” চাপুন। বসালে প্রিভিউ আর রেন্ডার দুটোতেই ক্লিন ভয়েস চলবে।', 'ok');
      }).catch(function (e) {
        setStatus('❌ ক্লিনআপ হয়নি: ' + e.message, 'err');
      }).then(function () { q('process').disabled = false; });
    });
    q('apply').addEventListener('click', function () {
      if (!state.cleaned) return;
      opts.setBlob(state.cleaned, 'ক্লিনআপ করা ভয়েস');
      state.applied = true;
      q('apply').disabled = true; q('revert').disabled = false;
      setStatus('✅ ক্লিন ভয়েস বসেছে — প্রিভিউ ও রেন্ডারে এটাই চলবে। মন বদলালে “আগের ভয়েসে ফিরুন” চাপুন।', 'ok');
      if (opts.onChange) opts.onChange();
    });
    q('revert').addEventListener('click', function () {
      if (!state.original) return;
      opts.setBlob(state.original, 'আগের ভয়েস (ক্লিনআপ বাতিল)');
      state.applied = false;
      q('apply').disabled = false; q('revert').disabled = true;
      setStatus('↩ আগের ভয়েস ফিরে এসেছে।', 'ok');
      if (opts.onChange) opts.onChange();
    });
    refresh();
    return { refresh: refresh, state: state };
  }

  /* ================= 3. Brand Kit ================= */
  var LS_KITS = 'munajat-brand-kits-v1';
  var BRAND_FONTS = [
    { id: 'Hind Siliguri', label: 'Hind Siliguri (ডিফল্ট বাংলা)' },
    { id: 'Noto Sans Bengali', label: 'Noto Sans Bengali' },
    { id: 'Baloo Da 2', label: 'Baloo Da 2 (গোলগাল, মজার)' },
    { id: 'Tiro Bangla', label: 'Tiro Bangla (সেরিফ, গম্ভীর)' }
  ];
  var CARD_SEC = 2; /* intro / outro card duration when text is present */
  function normalizeKit(k) {
    k = k || {};
    function col(v, d) { return /^#[0-9a-fA-F]{6}$/.test(v || '') ? v : d; }
    return {
      id: k.id || uid('kit'),
      name: String(k.name || 'আমার ব্র্যান্ড').slice(0, 60),
      logo: typeof k.logo === 'string' ? k.logo : '',
      primary: col(k.primary, '#7c3aed'),
      accent: col(k.accent, '#0d9488'),
      textColor: col(k.textColor, '#ffffff'),
      font: BRAND_FONTS.some(function (f) { return f.id === k.font; }) ? k.font : 'Hind Siliguri',
      introText: String(k.introText || '').slice(0, 120),
      outroText: String(k.outroText || '').slice(0, 120),
      watermarkText: String(k.watermarkText || '').slice(0, 60),
      watermarkPosition: ['top-right', 'top-left', 'bottom-right', 'bottom-left'].indexOf(k.watermarkPosition) >= 0
        ? k.watermarkPosition : 'top-right',
      updated: k.updated || Date.now()
    };
  }
  function listKits() {
    try {
      var v = JSON.parse(localStorage.getItem(LS_KITS) || '[]');
      return Array.isArray(v) ? v.map(normalizeKit) : [];
    } catch (e) { return []; }
  }
  function saveKits(list) {
    try { localStorage.setItem(LS_KITS, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  function getKit(id) {
    if (!id) return null;
    return listKits().filter(function (k) { return k.id === id; })[0] || null;
  }
  function upsertKit(kit) {
    var list = listKits();
    var norm = normalizeKit(kit); norm.updated = Date.now();
    var i = list.findIndex(function (k) { return k.id === norm.id; });
    if (i >= 0) list[i] = norm; else list.push(norm);
    if (!saveKits(list)) return null;
    return norm;
  }
  function deleteKit(id) {
    return saveKits(listKits().filter(function (k) { return k.id !== id; }));
  }
  function introDur(kit) { return kit && kit.introText.trim() ? CARD_SEC : 0; }
  function outroDur(kit) { return kit && kit.outroText.trim() ? CARD_SEC : 0; }
  var logoCache = {};
  function kitLogoImg(kit, onload) {
    if (!kit || !kit.logo) return null;
    var hit = logoCache[kit.id];
    if (!hit || hit.src !== kit.logo) {
      var img = new Image();
      img.src = kit.logo;
      hit = { src: kit.logo, img: img };
      logoCache[kit.id] = hit;
      if (onload) img.onload = onload;
    }
    return (hit.img.complete && hit.img.naturalWidth) ? hit.img : null;
  }
  function fontStack(kit) {
    var f = (kit && kit.font) || 'Hind Siliguri';
    return '"' + f + '", "Hind Siliguri", system-ui, sans-serif';
  }
  /* Logo + watermark overlay (preview, render, thumbnail). */
  function drawBrandOverlay(ctx, W, H, kit, onload) {
    if (!kit) return;
    var img = kitLogoImg(kit, onload);
    var text = kit.watermarkText.trim();
    if (!img && !text) return;
    var pos = kit.watermarkPosition || 'top-right';
    var right = pos.indexOf('right') >= 0, bottom = pos.indexOf('bottom') >= 0;
    var pad = Math.min(W, H) * 0.028;
    var x = right ? W - pad : pad;
    var y = bottom ? H - pad : pad;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 6;
    if (img) {
      var ih = H * 0.085, iw = ih * (img.naturalWidth / img.naturalHeight);
      if (iw > W * 0.42) { iw = W * 0.42; ih = iw * (img.naturalHeight / img.naturalWidth); }
      ctx.drawImage(img, right ? x - iw : x, bottom ? y - ih : y, iw, ih);
      y = bottom ? y - ih - pad * 0.5 : y + ih + pad * 0.5;
    }
    if (text) {
      ctx.font = '700 ' + Math.round(Math.min(W, H) * 0.034) + 'px ' + fontStack(kit);
      ctx.textAlign = right ? 'right' : 'left';
      ctx.textBaseline = bottom ? 'bottom' : 'top';
      ctx.fillStyle = kit.textColor || 'rgba(255,255,255,0.92)';
      ctx.globalAlpha = 0.92;
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }
  function wrapCanvasText(ctx, text, maxW) {
    var words = splitWords(text), lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  /* Full-screen intro/outro card. progress 0..1 for fade/scale-in. */
  function drawBrandCard(ctx, W, H, kit, kind, progress, onload) {
    if (!kit) return;
    var text = (kind === 'outro' ? kit.outroText : kit.introText).trim() || kit.name;
    var p = clamp(progress == null ? 1 : progress, 0, 1);
    var u = Math.min(W, H) / 720;
    ctx.save();
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, kit.primary); g.addColorStop(1, kit.accent);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffffff';
    [[0.14, 0.16, 0.17], [0.88, 0.24, 0.22], [0.72, 0.86, 0.14], [0.18, 0.82, 0.1]].forEach(function (c) {
      ctx.beginPath(); ctx.arc(W * c[0], H * c[1], Math.min(W, H) * c[2], 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 0.3 + 0.7 * clamp(p * 2.2, 0, 1); /* visible from first frame */
    var scale = 0.92 + 0.08 * (1 - Math.pow(1 - p, 3));
    ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-W / 2, -H / 2);
    var img = kitLogoImg(kit, onload);
    var cy = H / 2;
    if (img) {
      var ih = H * 0.20, iw = ih * (img.naturalWidth / img.naturalHeight);
      if (iw > W * 0.6) { iw = W * 0.6; ih = iw * (img.naturalHeight / img.naturalWidth); }
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18 * u;
      ctx.drawImage(img, W / 2 - iw / 2, cy - ih - 30 * u, iw, ih);
      ctx.shadowBlur = 0;
      cy += 26 * u;
    }
    var fs = 58 * u * (W < H ? 1 : 0.92);
    ctx.font = '800 ' + fs + 'px ' + fontStack(kit);
    var lines = wrapCanvasText(ctx, text, W * 0.84).slice(0, 3);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = kit.textColor || '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 10 * u;
    lines.forEach(function (line, i) {
      ctx.fillText(line, W / 2, cy + (i - (lines.length - 1) / 2) * fs * 1.25 + (img ? 30 * u : 0));
    });
    ctx.shadowBlur = 0;
    /* accent bar under the text */
    var barY = cy + ((lines.length - 1) / 2) * fs * 1.25 + fs * 0.85 + (img ? 30 * u : 0);
    ctx.fillStyle = kit.textColor || '#ffffff';
    ctx.globalAlpha *= 0.85;
    rr(ctx, W / 2 - W * 0.11, barY, W * 0.22, Math.max(4, 7 * u), 4 * u);
    ctx.fill();
    ctx.restore();
  }
  /* If t falls in the intro/outro card, draw it and return true.
     sceneTotal = duration without cards. */
  function drawBrandPhase(ctx, W, H, kit, t, sceneTotal, onload) {
    if (!kit) return false;
    var id = introDur(kit), od = outroDur(kit);
    if (id && t < id) { drawBrandCard(ctx, W, H, kit, 'intro', t / id, onload); return true; }
    if (od && t >= id + sceneTotal) {
      drawBrandCard(ctx, W, H, kit, 'outro', (t - id - sceneTotal) / od, onload);
      return true;
    }
    return false;
  }
  function downscaleLogo(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 480, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.naturalWidth * s));
        cv.height = Math.max(1, Math.round(img.naturalHeight * s));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/png'));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('ছবিটি পড়া যায়নি')); };
      img.src = url;
    });
  }
  /* Mount Brand Kit manage + apply UI.
     opts: {getAppliedId()->id|'', setAppliedId(id), onChange(kit|null),
            showApply (default true)} */
  function mountBrandKit(el, opts) {
    if (!el) return null;
    opts = opts || {};
    injectStyles();
    el.classList.add('p34');
    var editingId = null; /* null = new kit form */
    var draftLogo = '';
    el.innerHTML =
      '<h3>🎨 ব্র্যান্ড কিট (Brand Kit)</h3>'
      + '<p class="p34-muted">আপনার চ্যানেলের লোগো, রঙ, বাংলা ফন্ট, শুরু/শেষের কার্ড আর ওয়াটারমার্ক একবার সাজিয়ে রাখুন — '
      + 'Magic Studio, Cartoon Studio 2 আর MotionZ Pro-তে এক ক্লিকে বসবে (প্রিভিউ, রেন্ডার, থাম্বনেইল)। '
      + 'কিট বসালে প্রজেক্টের নিজের লেখা/দৃশ্য মুছে যায় না; “কোনো কিট নয়” বাছলেই আগের মতো। সব এই ব্রাউজারেই থাকে, ফ্রি।</p>'
      + '<div data-p34="applyRow">'
      + '<label>এই প্রজেক্টে কোন কিট বসবে?</label>'
      + '<div class="p34-kitlist" data-p34="kitList"></div>'
      + '</div>'
      + '<div class="p34-empty" data-p34="empty" hidden>এখনো কোনো ব্র্যান্ড কিট নেই। নিচে নাম, রঙ আর চাইলে লোগো দিয়ে প্রথম কিটটি বানান — '
      + 'যেমন “মজার ধামাকা”। শুরু/শেষের লেখা দিলে ভিডিওর শুরুতে ও শেষে ২ সেকেন্ডের কার্ড আসবে।</div>'
      + '<h3 style="margin-top:14px" data-p34="formTitle">➕ নতুন কিট বানান</h3>'
      + '<div class="p34-row">'
      + '<div><label>কিটের নাম *</label><input type="text" data-p34="name" maxlength="60" placeholder="যেমন: মজার ধামাকা"></div>'
      + '<div><label>বাংলা ফন্ট</label><select data-p34="font">'
      + BRAND_FONTS.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.label) + '</option>'; }).join('')
      + '</select></div></div>'
      + '<div class="p34-row">'
      + '<div><label>মূল রঙ (Primary)</label><input type="color" data-p34="primary" value="#7c3aed"></div>'
      + '<div><label>সহায়ক রঙ (Accent)</label><input type="color" data-p34="accent" value="#0d9488"></div>'
      + '<div><label>লেখার রঙ</label><input type="color" data-p34="textColor" value="#ffffff"></div>'
      + '</div>'
      + '<div class="p34-row">'
      + '<div><label>লোগোর ছবি (ঐচ্ছিক, PNG ভালো)</label><input type="file" data-p34="logoFile" accept="image/*">'
      + '<img class="p34-logoimg" data-p34="logoImg" alt="লোগো" hidden>'
      + '<button type="button" class="p34-btn ghost" data-p34="logoRemove" hidden>লোগো সরান</button></div>'
      + '<div><label>ওয়াটারমার্ক লেখা (ঐচ্ছিক)</label><input type="text" data-p34="watermarkText" maxlength="60" placeholder="যেমন: মজার ধামাকা"></div>'
      + '<div><label>ওয়াটারমার্কের অবস্থান</label><select data-p34="watermarkPosition">'
      + '<option value="top-right">উপরে ডানে</option><option value="top-left">উপরে বামে</option>'
      + '<option value="bottom-right">নিচে ডানে</option><option value="bottom-left">নিচে বামে</option></select></div>'
      + '</div>'
      + '<div class="p34-row">'
      + '<div><label>শুরুর কার্ডের লেখা (Intro — খালি রাখলে কার্ড আসবে না)</label>'
      + '<input type="text" data-p34="introText" maxlength="120" placeholder="যেমন: মজার ধামাকায় স্বাগতম!"></div>'
      + '<div><label>শেষের কার্ডের লেখা (Outro — খালি রাখলে কার্ড আসবে না)</label>'
      + '<input type="text" data-p34="outroText" maxlength="120" placeholder="যেমন: ধন্যবাদ! সাবস্ক্রাইব করুন"></div>'
      + '</div>'
      + '<div class="p34-row" style="align-items:center">'
      + '<button type="button" class="p34-btn" data-p34="save">💾 কিট সংরক্ষণ করুন</button>'
      + '<button type="button" class="p34-btn ghost" data-p34="newForm">➕ নতুন কিটের ফর্ম</button>'
      + '<button type="button" class="p34-btn red" data-p34="delete" hidden>🗑 এই কিট মুছুন</button>'
      + '</div>'
      + '<div class="p34-status" data-p34="status" aria-live="polite"></div>';
    function q(name) { return el.querySelector('[data-p34="' + name + '"]'); }
    function setStatus(msg, kind) {
      var s = q('status'); s.textContent = msg || '';
      s.className = 'p34-status' + (kind ? ' ' + kind : '');
    }
    function appliedId() { return (opts.getAppliedId && opts.getAppliedId()) || ''; }
    function renderList() {
      var kits = listKits();
      q('empty').hidden = kits.length > 0;
      q('applyRow').style.display = opts.showApply === false ? 'none' : '';
      var html = '<button type="button" class="p34-kitchip' + (!appliedId() ? ' on' : '')
        + '" data-p34-apply=""><span class="p34-sw" style="background:repeating-conic-gradient(#94a3b8 0 25%,#e2e8f0 0 50%) 0 0/10px 10px"></span>কোনো কিট নয়</button>';
      html += kits.map(function (k) {
        return '<button type="button" class="p34-kitchip' + (appliedId() === k.id ? ' on' : '')
          + '" data-p34-apply="' + esc(k.id) + '">'
          + '<span class="p34-sw" style="background:linear-gradient(135deg,' + k.primary + ',' + k.accent + ')"></span>'
          + esc(k.name) + '</button>'
          + '<button type="button" class="p34-kitchip" data-p34-edit="' + esc(k.id) + '" title="এই কিট বদলান">✏️</button>';
      }).join('');
      q('kitList').innerHTML = html;
      q('kitList').querySelectorAll('[data-p34-apply]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-p34-apply');
          if (opts.setAppliedId) opts.setAppliedId(id);
          renderList();
          setStatus(id ? '✅ কিট বসেছে — প্রিভিউতে দেখুন।' : 'কিট সরানো হয়েছে — প্রজেক্ট আগের মতোই আছে।', 'ok');
          if (opts.onChange) opts.onChange(getKit(id));
        });
      });
      q('kitList').querySelectorAll('[data-p34-edit]').forEach(function (b) {
        b.addEventListener('click', function () { loadIntoForm(getKit(b.getAttribute('data-p34-edit'))); });
      });
    }
    function loadIntoForm(kit) {
      if (!kit) return;
      editingId = kit.id; draftLogo = kit.logo || '';
      q('formTitle').textContent = '✏️ কিট বদলান — ' + kit.name;
      q('name').value = kit.name; q('font').value = kit.font;
      q('primary').value = kit.primary; q('accent').value = kit.accent; q('textColor').value = kit.textColor;
      q('watermarkText').value = kit.watermarkText; q('watermarkPosition').value = kit.watermarkPosition;
      q('introText').value = kit.introText; q('outroText').value = kit.outroText;
      var img = q('logoImg');
      if (draftLogo) { img.src = draftLogo; img.hidden = false; q('logoRemove').hidden = false; }
      else { img.hidden = true; q('logoRemove').hidden = true; }
      q('delete').hidden = false;
      setStatus('');
    }
    function clearForm() {
      editingId = null; draftLogo = '';
      q('formTitle').textContent = '➕ নতুন কিট বানান';
      ['name', 'watermarkText', 'introText', 'outroText'].forEach(function (n) { q(n).value = ''; });
      q('font').value = 'Hind Siliguri';
      q('primary').value = '#7c3aed'; q('accent').value = '#0d9488'; q('textColor').value = '#ffffff';
      q('watermarkPosition').value = 'top-right';
      q('logoImg').hidden = true; q('logoRemove').hidden = true; q('delete').hidden = true;
      q('logoFile').value = '';
    }
    q('logoFile').addEventListener('change', function () {
      var f = q('logoFile').files && q('logoFile').files[0];
      if (!f) return;
      downscaleLogo(f).then(function (dataUrl) {
        draftLogo = dataUrl;
        var img = q('logoImg'); img.src = dataUrl; img.hidden = false;
        q('logoRemove').hidden = false;
        setStatus('লোগো তৈরি — “কিট সংরক্ষণ করুন” চাপলে সেভ হবে।', 'ok');
      }).catch(function (e) { setStatus('❌ ' + e.message, 'err'); });
    });
    q('logoRemove').addEventListener('click', function () {
      draftLogo = ''; q('logoImg').hidden = true; q('logoRemove').hidden = true; q('logoFile').value = '';
    });
    q('newForm').addEventListener('click', function () { clearForm(); setStatus(''); });
    q('save').addEventListener('click', function () {
      var name = q('name').value.trim();
      if (!name) { setStatus('❌ কিটের নাম দিন।', 'err'); q('name').focus(); return; }
      var saved = upsertKit({
        id: editingId || undefined, name: name, logo: draftLogo,
        primary: q('primary').value, accent: q('accent').value, textColor: q('textColor').value,
        font: q('font').value, introText: q('introText').value.trim(),
        outroText: q('outroText').value.trim(), watermarkText: q('watermarkText').value.trim(),
        watermarkPosition: q('watermarkPosition').value
      });
      if (!saved) { setStatus('❌ সংরক্ষণ হয়নি — ব্রাউজারের স্টোরেজ ভরে গেছে (লোগোর ছবি জায়গা নেয়)।', 'err'); return; }
      editingId = saved.id;
      q('formTitle').textContent = '✏️ কিট বদলান — ' + saved.name;
      q('delete').hidden = false;
      renderList();
      setStatus('✅ “' + saved.name + '” কিট সংরক্ষিত হয়েছে। উপরের চিপে ক্লিক করলেই এই প্রজেক্টে বসবে।', 'ok');
      if (opts.onChange) opts.onChange(getKit(appliedId()));
    });
    q('delete').addEventListener('click', function () {
      if (!editingId) return;
      var kit = getKit(editingId);
      if (!window.confirm('“' + ((kit && kit.name) || 'কিট') + '” ব্র্যান্ড কিটটি মুছে ফেলবেন? যেসব প্রজেক্টে বসানো আছে সেগুলোতে কিট আর দেখাবে না, তবে প্রজেক্টের নিজের লেখা/দৃশ্য অক্ষত থাকবে।')) return;
      var wasApplied = appliedId() === editingId;
      deleteKit(editingId);
      if (wasApplied && opts.setAppliedId) opts.setAppliedId('');
      clearForm(); renderList();
      setStatus('🗑 কিট মোছা হয়েছে।', 'ok');
      if (opts.onChange) opts.onChange(null);
    });
    renderList();
    return { refresh: renderList };
  }

  window.MunajatP34 = {
    bnNum: bnNum, esc: esc, downloadBlob: downloadBlob,
    WORD_PRESETS: WORD_PRESETS, wordPresetOptions: wordPresetOptions,
    splitWords: splitWords, activeWordIndex: activeWordIndex,
    drawWordCaption: drawWordCaption, WORD_NOTE_BN: WORD_NOTE_BN,
    buildSrt: buildSrt, buildVtt: buildVtt, cuesFromScenes: cuesFromScenes,
    downloadSubtitles: downloadSubtitles, fmtTs: fmtTs,
    decodeBlob: decodeBlob, measureBuffer: measureBuffer,
    processBuffer: processBuffer, mountVoiceCleanup: mountVoiceCleanup,
    BRAND_FONTS: BRAND_FONTS, CARD_SEC: CARD_SEC,
    listKits: listKits, getKit: getKit, upsertKit: upsertKit, deleteKit: deleteKit,
    introDur: introDur, outroDur: outroDur, fontStack: fontStack,
    drawBrandOverlay: drawBrandOverlay, drawBrandCard: drawBrandCard,
    drawBrandPhase: drawBrandPhase, mountBrandKit: mountBrandKit
  };
})();
