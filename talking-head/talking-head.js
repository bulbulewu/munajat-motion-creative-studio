/* ============================================================================
   Munajat Talking Head (Phase 37, Worker A) — talking-head auto-edit.
   100% original code and looks written for this app.
   Upload your own talking video/audio -> auto cut silences (WebAudio RMS
   analysis) -> optional filler-word cuts from a transcript (offline Whisper
   tiny in-browser, paste SRT/VTT/text, or Gemini BYOK) -> jump-cut zoom,
   word captions, lower-third, progress bar, 12 original looks, Brand Kit
   intro/outro -> export MP4 (ffmpeg.wasm) or honest WebM.
   The render pipeline draws the SAME frame function as the preview, so
   cuts + zoom + captions + lower-third + progress + look are all baked
   into the exported file. Everything local; Gemini only with user's key.
   ========================================================================== */
(function (global) {
  'use strict';
  var P34 = global.MunajatP34 || null;
  var BN = '০১২৩৪৫৬৭৮৯';
  function bnNum(n) { return String(n).replace(/[0-9]/g, function (d) { return BN[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function $(id) { return document.getElementById(id); }
  function fmtClock(sec) {
    sec = Math.max(0, sec || 0);
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return (m < 10 ? '০' : '') + bnNum(m) + ':' + (s < 10 ? '০' : '') + bnNum(s.toFixed(1));
  }

  /* ================= pure timeline logic (unit-testable) ================= */
  /* RMS silence detection over mono samples. Returns [{start,end}]. */
  function detectSilencesFromData(data, sampleRate, threshold, minSilence) {
    var win = Math.max(1, Math.round(0.05 * sampleRate));
    var out = [], start = -1;
    for (var i = 0; i < data.length; i += win) {
      var end = Math.min(data.length, i + win);
      var sum = 0;
      for (var j = i; j < end; j++) { var v = data[j]; sum += v * v; }
      var rms = Math.sqrt(sum / Math.max(1, end - i));
      var t = i / sampleRate;
      if (rms < threshold) {
        if (start < 0) start = t;
      } else if (start >= 0) {
        if (t - start >= minSilence) out.push({ start: start, end: t });
        start = -1;
      }
    }
    if (start >= 0) {
      var dur = data.length / sampleRate;
      if (dur - start >= minSilence) out.push({ start: start, end: dur });
    }
    return out;
  }
  /* Keep-segments = [0,duration] minus removal ranges (with padding kept
     around speech). Ranges: [{start,end,kind}] kind: silence|filler. */
  function buildKeepSegments(duration, removals, pad) {
    pad = pad == null ? 0.08 : pad;
    var ranges = (removals || []).map(function (r) {
      return {
        start: clamp(r.start + (r.kind === 'filler' ? 0.02 : pad), 0, duration),
        end: clamp(r.end - (r.kind === 'filler' ? 0.02 : pad), 0, duration),
        kind: r.kind || 'silence'
      };
    }).filter(function (r) { return r.end - r.start > 0.05; })
      .sort(function (a, b) { return a.start - b.start; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r.start <= last.end + 0.03) last.end = Math.max(last.end, r.end);
      else merged.push({ start: r.start, end: r.end, kind: r.kind });
    });
    var keep = [], cursor = 0;
    merged.forEach(function (r) {
      if (r.start > cursor + 0.04) keep.push({ start: cursor, end: r.start });
      cursor = Math.max(cursor, r.end);
    });
    if (cursor < duration - 0.02) keep.push({ start: cursor, end: duration });
    if (!keep.length) keep.push({ start: 0, end: duration });
    return { keep: keep, removed: merged };
  }
  function editedDuration(keep) {
    return keep.reduce(function (s, k) { return s + (k.end - k.start); }, 0);
  }
  /* edited time -> {srcTime, segIdx, segT} */
  function mapEditedTime(keep, tEdited) {
    var acc = 0;
    for (var i = 0; i < keep.length; i++) {
      var len = keep[i].end - keep[i].start;
      if (tEdited < acc + len || i === keep.length - 1) {
        var off = clamp(tEdited - acc, 0, len);
        return { srcTime: keep[i].start + off, segIdx: i, segT: off, segLen: len };
      }
      acc += len;
    }
    return { srcTime: 0, segIdx: 0, segT: 0, segLen: 0 };
  }
  function zoomForSegment(segIdx, zoomAlt) {
    if (!zoomAlt) return 1;
    return segIdx % 2 === 0 ? 1 : 1.12;
  }

  /* ================= transcript parsing ================= */
  function parseSrtTime(s) {
    var m = String(s || '').trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) {
      m = String(s || '').trim().match(/(\d+):(\d+)[,.](\d+)/);
      if (!m) return null;
      return (+m[1]) * 60 + (+m[2]) + (+m[3]) / 1000;
    }
    return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
  }
  /* SRT/VTT -> cues [{start,end,text}] and words with shared timing. */
  function parseSrt(text) {
    var cues = [];
    var blocks = String(text || '').replace(/\r/g, '').split(/\n\n+/);
    blocks.forEach(function (block) {
      var lines = block.split('\n').filter(function (l) { return l.trim(); });
      var ti = -1;
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf('-->') >= 0) { ti = i; break; }
      }
      if (ti < 0) return;
      var parts = lines[ti].split('-->');
      var start = parseSrtTime(parts[0]);
      var end = parseSrtTime((parts[1] || '').trim().split(/\s+/)[0]);
      var txt = lines.slice(ti + 1).join(' ')
        .replace(/<[^>]+>/g, '').trim();
      if (start == null || end == null || end <= start || !txt) return;
      cues.push({ start: start, end: end, text: txt });
    });
    cues.sort(function (a, b) { return a.start - b.start; });
    return cues;
  }
  function wordsFromCues(cues) {
    var words = [];
    cues.forEach(function (cue) {
      var ws = cue.text.split(/\s+/).filter(Boolean);
      if (!ws.length) return;
      var per = (cue.end - cue.start) / ws.length;
      ws.forEach(function (w, i) {
        words.push({ text: w, start: cue.start + i * per, end: cue.start + (i + 1) * per });
      });
    });
    return words;
  }
  /* Plain transcript: spread words over the speech (honest approximation). */
  function wordsFromPlainText(text, duration) {
    var ws = String(text || '').split(/\s+/).filter(Boolean);
    if (!ws.length || !duration) return [];
    var weights = ws.map(function (w) { return 2 + Math.min(10, w.length); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var acc = 0;
    return ws.map(function (w, i) {
      var start = acc / total * duration;
      acc += weights[i];
      return { text: w, start: start, end: acc / total * duration };
    });
  }
  function cuesFromWords(words, maxWords) {
    var cues = [], cur = null;
    (words || []).forEach(function (w) {
      if (!cur || cur.words.length >= (maxWords || 7) || w.start - cur.end > 1.2) {
        cur = { start: w.start, end: w.end, text: w.text, words: [w] };
        cues.push(cur);
      } else {
        cur.end = w.end; cur.text += ' ' + w.text; cur.words.push(w);
      }
    });
    return cues;
  }
  var DEFAULT_FILLERS = ['মানে', 'আসলে', 'ইয়ে', 'উম', 'উম্', 'আহ', 'আহ্', 'হুম', 'হুম্',
    'এ্যাঁ', 'um', 'uh', 'umm', 'uhh', 'er', 'erm', 'like', 'you know'];
  function normalizeWord(w) {
    return String(w || '').replace(/[।,.!?…"'’“”()\-]/g, '').trim().toLowerCase();
  }
  /* Filler occurrences -> removal ranges (multi-word fillers supported). */
  function fillerRanges(words, fillers) {
    var list = (fillers || []).map(normalizeWord).filter(Boolean);
    var singles = {}, multis = [];
    list.forEach(function (f) {
      if (f.indexOf(' ') >= 0) multis.push(f.split(/\s+/));
      else singles[f] = true;
    });
    var out = [];
    var norm = (words || []).map(function (w) { return normalizeWord(w.text); });
    for (var i = 0; i < words.length; i++) {
      var matched = 0;
      multis.forEach(function (seq) {
        if (seq.length <= matched) return;
        var ok = true;
        for (var k = 0; k < seq.length; k++) {
          if (norm[i + k] !== seq[k]) { ok = false; break; }
        }
        if (ok) matched = seq.length;
      });
      if (!matched && singles[norm[i]]) matched = 1;
      if (matched) {
        out.push({
          start: words[i].start, end: words[i + matched - 1].end, kind: 'filler',
          text: words.slice(i, i + matched).map(function (w) { return w.text; }).join(' ')
        });
        i += matched - 1;
      }
    }
    return out;
  }

  /* ================= 12 original looks + overlay accents ================= */
  var LOOKS = [
    { id: 'white-studio', label: '🤍 হোয়াইট স্টুডিও', bg: ['#ffffff', '#e8edf5'], frame: '#cbd5e1', cap: '#111827', accent: '#7c3aed', lower: 'light', dark: false },
    { id: 'podcast-dark', label: '🎙 পডকাস্ট ডার্ক', bg: ['#17122b', '#0b0a18'], frame: '#7c3aed', cap: '#ffffff', accent: '#a78bfa', lower: 'dark', dark: true },
    { id: 'news-desk', label: '📰 নিউজ ডেস্ক', bg: ['#0b2a5b', '#071a3a'], frame: '#dc2626', cap: '#ffffff', accent: '#facc15', lower: 'news', dark: true },
    { id: 'notebook-teacher', label: '📓 নোটবুক শিক্ষক', bg: ['#fffdf2', '#f5edd8'], frame: '#d97706', cap: '#292524', accent: '#b45309', lower: 'light', dark: false },
    { id: 'headline-stack', label: '🗞 হেডলাইন স্ট্যাক', bg: ['#f8fafc', '#e2e8f0'], frame: '#0f172a', cap: '#0f172a', accent: '#dc2626', lower: 'headline', dark: false },
    { id: 'keyword-pop', label: '💥 কিওয়ার্ড পপ', bg: ['#fef08a', '#fde047'], frame: '#111827', cap: '#111827', accent: '#db2777', lower: 'pop', dark: false },
    { id: 'calm-pastel', label: '🌸 শান্ত প্যাস্টেল', bg: ['#fdf2f8', '#e0f2fe'], frame: '#f9a8d4', cap: '#334155', accent: '#db2777', lower: 'light', dark: false },
    { id: 'neon-wall', label: '🌃 নিয়ন দেয়াল', bg: ['#12082b', '#1e0a45'], frame: '#22d3ee', cap: '#ffffff', accent: '#e879f9', lower: 'dark', dark: true },
    { id: 'evidence-board', label: '📌 এভিডেন্স বোর্ড', bg: ['#3f2d20', '#2a1e14'], frame: '#dc2626', cap: '#fffbeb', accent: '#f59e0b', lower: 'dark', dark: true },
    { id: 'chapter-card', label: '📖 চ্যাপ্টার কার্ড', bg: ['#1c1917', '#0c0a09'], frame: '#d6d3d1', cap: '#fafaf9', accent: '#d97706', lower: 'serif', dark: true },
    { id: 'viral-reel', label: '🔥 ভাইরাল রিল', bg: ['#7c2d12', '#431407'], frame: '#facc15', cap: '#ffffff', accent: '#facc15', lower: 'pop', dark: true },
    { id: 'editorial-serif', label: '✒️ এডিটোরিয়াল সেরিফ', bg: ['#faf7f0', '#efe7d8'], frame: '#44403c', cap: '#1c1917', accent: '#92400e', lower: 'serif', dark: false }
  ];
  function lookById(id) {
    return LOOKS.filter(function (l) { return l.id === id; })[0] || LOOKS[0];
  }
  var OVERLAY_STYLES = [
    { id: 'none', label: 'কোনো ওভারলে নয়' },
    { id: 'corners', label: 'কোণার ব্র্যাকেট' },
    { id: 'top-ribbon', label: 'উপরে রিবন' },
    { id: 'side-bar', label: 'পাশে রঙের বার' },
    { id: 'dots', label: 'ডট প্যাটার্ন' },
    { id: 'sparkle', label: 'ঝিলমিল তারা' },
    { id: 'double-frame', label: 'ডাবল ফ্রেম' }
  ];
  var ASPECTS = {
    '9:16': { w: 720, h: 1280, label: '9:16 (রিল/শর্টস)' },
    '16:9': { w: 1280, h: 720, label: '16:9 (ইউটিউব)' },
    '1:1': { w: 960, h: 960, label: '1:1 (স্কয়ার)' },
    '4:5': { w: 960, h: 1200, label: '4:5 (ফিড)' }
  };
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
  function drawLookBackground(ctx, W, H, look, t) {
    var g = ctx.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, look.bg[0]); g.addColorStop(1, look.bg[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var u = Math.min(W, H) / 720;
    ctx.save();
    if (look.id === 'white-studio') {
      ctx.fillStyle = 'rgba(124,58,237,0.07)';
      ctx.beginPath(); ctx.arc(W * 0.85, H * 0.12, 180 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(20,184,166,0.08)';
      ctx.beginPath(); ctx.arc(W * 0.08, H * 0.9, 150 * u, 0, Math.PI * 2); ctx.fill();
    } else if (look.id === 'podcast-dark') {
      ctx.strokeStyle = 'rgba(167,139,250,0.35)'; ctx.lineWidth = 3 * u;
      for (var i = 0; i < 5; i++) {
        var bh = (60 + 90 * Math.abs(Math.sin(t * 2.2 + i * 1.3))) * u;
        rr(ctx, W * 0.06 + i * 26 * u, H * 0.08, 14 * u, bh, 7 * u);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(124,58,237,0.18)';
      ctx.beginPath(); ctx.arc(W * 0.9, H * 0.85, 200 * u, 0, Math.PI * 2); ctx.fill();
    } else if (look.id === 'news-desk') {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (var gx = 0; gx < W; gx += 90 * u) ctx.fillRect(gx, 0, 2 * u, H);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, H * 0.045, W, 8 * u);
    } else if (look.id === 'notebook-teacher') {
      ctx.strokeStyle = 'rgba(59,130,246,0.28)'; ctx.lineWidth = 2 * u;
      for (var ly = 70 * u; ly < H; ly += 56 * u) {
        ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(W, ly); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(220,38,38,0.4)';
      ctx.beginPath(); ctx.moveTo(W * 0.09, 0); ctx.lineTo(W * 0.09, H); ctx.stroke();
    } else if (look.id === 'headline-stack') {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H * 0.055);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(0, H * 0.055, W * 0.34, 7 * u);
    } else if (look.id === 'keyword-pop') {
      ctx.fillStyle = 'rgba(17,24,39,0.9)';
      for (var dx = 30 * u; dx < W; dx += 74 * u) {
        for (var dy = 30 * u; dy < H; dy += 74 * u) {
          ctx.beginPath(); ctx.arc(dx, dy, 5 * u, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (look.id === 'calm-pastel') {
      ctx.fillStyle = 'rgba(249,168,212,0.35)';
      ctx.beginPath(); ctx.arc(W * 0.88, H * 0.1, 150 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(125,211,252,0.35)';
      ctx.beginPath(); ctx.arc(W * 0.1, H * 0.88, 170 * u, 0, Math.PI * 2); ctx.fill();
    } else if (look.id === 'neon-wall') {
      ctx.strokeStyle = 'rgba(34,211,238,0.5)'; ctx.lineWidth = 3 * u;
      ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 16 * u;
      rr(ctx, W * 0.05, H * 0.05, W * 0.9, H * 0.9, 30 * u); ctx.stroke();
      ctx.strokeStyle = 'rgba(232,121,249,0.45)';
      ctx.shadowColor = '#e879f9';
      rr(ctx, W * 0.09, H * 0.09, W * 0.82, H * 0.82, 24 * u); ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (look.id === 'evidence-board') {
      ctx.strokeStyle = 'rgba(220,38,38,0.65)'; ctx.lineWidth = 3 * u;
      var pts = [[0.12, 0.14], [0.85, 0.1], [0.7, 0.42], [0.2, 0.55], [0.88, 0.8]];
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p[0] * W, p[1] * H);
        else ctx.lineTo(p[0] * W, p[1] * H);
      });
      ctx.stroke();
      pts.forEach(function (p) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(p[0] * W, p[1] * H, 9 * u, 0, Math.PI * 2); ctx.fill();
      });
    } else if (look.id === 'chapter-card') {
      ctx.strokeStyle = 'rgba(214,211,209,0.5)'; ctx.lineWidth = 2.5 * u;
      rr(ctx, W * 0.045, H * 0.04, W * 0.91, H * 0.92, 6 * u); ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.font = '700 ' + Math.round(30 * u) + 'px Georgia, "Tiro Bangla", serif';
      ctx.textAlign = 'center';
      ctx.fillText('❦', W / 2, H * 0.075);
    } else if (look.id === 'viral-reel') {
      var vg = ctx.createRadialGradient(W / 2, H * 0.4, 60 * u, W / 2, H * 0.5, H * 0.75);
      vg.addColorStop(0, 'rgba(250,204,21,0.28)');
      vg.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    } else if (look.id === 'editorial-serif') {
      ctx.fillStyle = '#44403c';
      ctx.fillRect(W * 0.06, H * 0.045, W * 0.88, 3 * u);
      ctx.fillRect(W * 0.06, H * 0.045 + 8 * u, W * 0.88, 1.6 * u);
    }
    ctx.restore();
  }
  function drawOverlayAccent(ctx, W, H, styleId, look, t) {
    if (!styleId || styleId === 'none') return;
    var u = Math.min(W, H) / 720;
    ctx.save();
    ctx.strokeStyle = look.accent; ctx.fillStyle = look.accent;
    if (styleId === 'corners') {
      ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
      var m = 26 * u, len = 74 * u;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]
        .forEach(function (c) {
          ctx.beginPath();
          ctx.moveTo(c[0] + c[2] * len, c[1]);
          ctx.lineTo(c[0], c[1]);
          ctx.lineTo(c[0], c[1] + c[3] * len);
          ctx.stroke();
        });
    } else if (styleId === 'top-ribbon') {
      ctx.fillRect(0, 0, W, 16 * u);
      ctx.globalAlpha = 0.55; ctx.fillRect(0, 16 * u, W, 7 * u); ctx.globalAlpha = 1;
    } else if (styleId === 'side-bar') {
      ctx.fillRect(0, 0, 18 * u, H);
      ctx.globalAlpha = 0.55; ctx.fillRect(18 * u, 0, 8 * u, H); ctx.globalAlpha = 1;
    } else if (styleId === 'dots') {
      ctx.globalAlpha = 0.5;
      for (var i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(W - 34 * u, 60 * u + i * 44 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(34 * u, H - 60 * u - i * 44 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (styleId === 'sparkle') {
      for (var si = 0; si < 14; si++) {
        var sx = ((si * 197) % 100) / 100 * W;
        var sy = ((si * 311) % 100) / 100 * H;
        var tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4 + si * 1.7));
        ctx.globalAlpha = tw;
        var r = (7 + (si % 3) * 4) * u;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.28, sy - r * 0.28);
        ctx.lineTo(sx + r, sy); ctx.lineTo(sx + r * 0.28, sy + r * 0.28);
        ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.28, sy + r * 0.28);
        ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.28, sy - r * 0.28);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (styleId === 'double-frame') {
      ctx.lineWidth = 5 * u;
      rr(ctx, 18 * u, 18 * u, W - 36 * u, H - 36 * u, 22 * u); ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.lineWidth = 2.5 * u;
      rr(ctx, 34 * u, 34 * u, W - 68 * u, H - 68 * u, 16 * u); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function drawLowerThird(ctx, W, H, lt, look, tEdited) {
    if (!lt || !lt.on || !lt.name) return;
    var start = lt.start || 0, dur = lt.dur || 5;
    if (tEdited < start || tEdited > start + dur) return;
    var p = clamp((tEdited - start) / 0.45, 0, 1);
    var out = clamp((start + dur - tEdited) / 0.4, 0, 1);
    var alpha = Math.min(p, out);
    var u = Math.min(W, H) / 720;
    var slide = (1 - p) * -60 * u;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(slide, 0);
    var x = W * 0.06, y = H * 0.74;
    var serif = look.lower === 'serif';
    var font = serif ? 'Georgia, "Tiro Bangla", serif'
      : '"Hind Siliguri", system-ui, sans-serif';
    ctx.font = '800 ' + Math.round(44 * u) + 'px ' + font;
    var nameW = ctx.measureText(lt.name).width;
    ctx.font = '600 ' + Math.round(30 * u) + 'px ' + font;
    var idW = lt.identity ? ctx.measureText(lt.identity).width : 0;
    var boxW = Math.min(W * 0.88, Math.max(nameW, idW) + 56 * u);
    var boxH = (lt.identity ? 118 : 78) * u;
    if (look.lower === 'news') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y, 14 * u, boxH);
      ctx.fillStyle = 'rgba(7,26,58,0.92)';
      ctx.fillRect(x + 14 * u, y, boxW, boxH);
      ctx.fillStyle = '#ffffff';
    } else if (look.lower === 'pop') {
      ctx.fillStyle = '#111827';
      rr(ctx, x + 7 * u, y + 7 * u, boxW, boxH, 16 * u); ctx.fill();
      ctx.fillStyle = '#ffffff';
      rr(ctx, x, y, boxW, boxH, 16 * u); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 4 * u; ctx.stroke();
      ctx.fillStyle = '#111827';
    } else if (look.lower === 'headline') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, y, boxW, boxH);
      ctx.fillStyle = '#ffffff';
    } else if (look.lower === 'dark' || look.lower === 'serif') {
      ctx.fillStyle = 'rgba(10,10,20,0.78)';
      rr(ctx, x, y, boxW, boxH, 14 * u); ctx.fill();
      ctx.fillStyle = look.accent;
      ctx.fillRect(x, y, 8 * u, boxH);
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      rr(ctx, x, y, boxW, boxH, 14 * u); ctx.fill();
      ctx.fillStyle = look.accent;
      ctx.fillRect(x, y, 8 * u, boxH);
      ctx.fillStyle = '#111827';
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '800 ' + Math.round(44 * u) + 'px ' + font;
    ctx.fillText(lt.name, x + 30 * u, y + (lt.identity ? 38 : boxH / 2 / u) * u);
    if (lt.identity) {
      ctx.globalAlpha = alpha * 0.85;
      ctx.font = '600 ' + Math.round(30 * u) + 'px ' + font;
      ctx.fillText(lt.identity, x + 30 * u, y + 86 * u);
    }
    ctx.restore();
  }
  function drawProgressBar(ctx, W, H, progress, look) {
    var u = Math.min(W, H) / 720;
    ctx.save();
    ctx.fillStyle = look.dark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, 0, W, 10 * u);
    ctx.fillStyle = look.accent;
    ctx.fillRect(0, 0, W * clamp(progress, 0, 1), 10 * u);
    ctx.restore();
  }

  /* ================= frame drawing (preview === export) ================= */
  /* state: settings + keep + cues; src: {video|null, isVideo}
     tEdited: edited-timeline seconds (excluding brand cards; caller
     handles intro/outro phases). Returns {srcTime, segIdx, zoom}. */
  function drawFrame(ctx, W, H, st, src, tEdited) {
    var look = lookById(st.look);
    var map = mapEditedTime(st.keep, tEdited);
    var zoom = zoomForSegment(map.segIdx, st.zoomAlt);
    drawLookBackground(ctx, W, H, look, tEdited);
    var video = src && src.video;
    var hasVideo = !!(video && video.videoWidth > 0);
    if (hasVideo) {
      var vw = video.videoWidth, vh = video.videoHeight;
      var margin = st.framing === 'fit' ? Math.min(W, H) * 0.045 : 0;
      var boxW = W - margin * 2, boxH = H - margin * 2;
      if (st.framing === 'fit' && st.bgMode === 'blur') {
        /* blurred fill behind the fitted video */
        ctx.save();
        try { ctx.filter = 'blur(' + Math.round(Math.min(W, H) * 0.045) + 'px)'; } catch (e) {}
        var bs = Math.max(W / vw, H / vh) * 1.15;
        ctx.drawImage(video, (W - vw * bs) / 2, (H - vh * bs) / 2, vw * bs, vh * bs);
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, W, H);
      } else if (st.framing === 'fit' && st.bgMode === 'color') {
        /* solid chosen colour replaces the look background */
        ctx.fillStyle = st.bgColor || '#111827';
        ctx.fillRect(0, 0, W, H);
      }
      var scale = st.framing === 'fit'
        ? Math.min(boxW / vw, boxH / vh)
        : Math.max(W / vw, H / vh);
      scale *= zoom;
      var dw = vw * scale, dh = vh * scale;
      var dx = (W - dw) / 2, dy = (H - dh) / 2;
      ctx.save();
      if (st.framing === 'fit') {
        rr(ctx, dx, dy, dw, dh, Math.min(W, H) * 0.03);
        ctx.clip();
      }
      ctx.drawImage(video, dx, dy, dw, dh);
      ctx.restore();
      if (st.framing === 'fit') {
        ctx.strokeStyle = look.frame; ctx.lineWidth = Math.max(3, Math.min(W, H) * 0.006);
        rr(ctx, dx, dy, dw, dh, Math.min(W, H) * 0.03); ctx.stroke();
      }
    } else {
      /* audio-only: look background + mic disc + waveform bars */
      var u = Math.min(W, H) / 720;
      var cx = W / 2, cy = H * 0.42;
      ctx.save();
      ctx.fillStyle = look.accent;
      ctx.globalAlpha = 0.16;
      ctx.beginPath(); ctx.arc(cx, cy, 190 * u, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(cx, cy, 130 * u, 0, Math.PI * 2);
      ctx.fillStyle = look.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.strokeStyle = look.accent; ctx.lineWidth = 5 * u; ctx.stroke();
      /* mic glyph (drawn, not emoji) */
      ctx.fillStyle = look.accent;
      rr(ctx, cx - 34 * u, cy - 92 * u, 68 * u, 128 * u, 34 * u); ctx.fill();
      ctx.strokeStyle = look.accent; ctx.lineWidth = 13 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy + 6 * u, 72 * u, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy + 78 * u); ctx.lineTo(cx, cy + 118 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 44 * u, cy + 118 * u); ctx.lineTo(cx + 44 * u, cy + 118 * u); ctx.stroke();
      /* animated bars from the real waveform peaks if available */
      var peaks = st.peaks || [];
      var bars = 36, bw = (W * 0.72) / bars;
      for (var bi = 0; bi < bars; bi++) {
        var srcT = map.srcTime + (bi - bars / 2) * 0.09;
        var pk = 0.15;
        if (peaks.length && st.duration) {
          var pi = clamp(Math.floor(srcT / st.duration * peaks.length), 0, peaks.length - 1);
          pk = clamp(peaks[pi] * 2.4, 0.08, 1);
        }
        var bh = (26 + pk * 120) * u;
        ctx.fillStyle = look.accent;
        ctx.globalAlpha = bi === Math.floor(bars / 2) ? 1 : 0.55;
        rr(ctx, W * 0.14 + bi * bw + bw * 0.18, H * 0.66 - bh / 2, bw * 0.64, bh, bw * 0.3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    drawOverlayAccent(ctx, W, H, st.overlayStyle, look, tEdited);
    /* word captions from transcript timing (source-time based) */
    if (st.captionOn && st.cues && st.cues.length) {
      var cue = null;
      for (var ci = 0; ci < st.cues.length; ci++) {
        if (map.srcTime >= st.cues[ci].start && map.srcTime <= st.cues[ci].end) {
          cue = st.cues[ci]; break;
        }
      }
      if (cue && P34 && P34.drawWordCaption) {
        P34.drawWordCaption(ctx, W, H, cue.text, {
          preset: st.captionPreset || 'karaoke',
          progress: clamp((map.srcTime - cue.start) / Math.max(0.1, cue.end - cue.start), 0, 1),
          color: look.cap, accent: look.accent,
          bgStyle: look.dark ? 'dark' : 'light',
          position: 'bottom', size: 1,
          localT: map.srcTime - cue.start
        });
      }
    }
    drawLowerThird(ctx, W, H, st.lowerThird, look, tEdited);
    if (st.progressBar) {
      var total = editedDuration(st.keep);
      drawProgressBar(ctx, W, H, total ? tEdited / total : 0, look);
    }
    if (st.brandKit && P34 && P34.drawBrandOverlay) {
      P34.drawBrandOverlay(ctx, W, H, st.brandKit);
    }
    return { srcTime: map.srcTime, segIdx: map.segIdx, zoom: zoom };
  }
  function brandCardDur(st, kind) {
    if (!st.brandKit) return 0;
    if (kind === 'intro' && st.introOn
      && (st.brandKit.introText.trim() || st.brandKit.logo)) return 2;
    if (kind === 'outro' && st.outroOn
      && (st.brandKit.outroText.trim() || st.brandKit.logo)) return 2;
    return 0;
  }
  function totalWithCards(st) {
    return brandCardDur(st, 'intro') + editedDuration(st.keep) + brandCardDur(st, 'outro');
  }
  /* Full timeline incl. brand cards. Returns phase info. */
  function drawTimelineFrame(ctx, W, H, st, src, t) {
    var intro = brandCardDur(st, 'intro');
    var body = editedDuration(st.keep);
    if (intro && t < intro && P34) {
      P34.drawBrandCard(ctx, W, H, st.brandKit, 'intro', t / intro);
      return { phase: 'intro', srcTime: st.keep[0] ? st.keep[0].start : 0, segIdx: 0, zoom: 1 };
    }
    if (t >= intro + body && brandCardDur(st, 'outro') && P34) {
      P34.drawBrandCard(ctx, W, H, st.brandKit, 'outro',
        (t - intro - body) / brandCardDur(st, 'outro'));
      return { phase: 'outro', srcTime: st.duration || 0, segIdx: st.keep.length - 1, zoom: 1 };
    }
    var r = drawFrame(ctx, W, H, st, src, clamp(t - intro, 0, body));
    r.phase = 'body';
    return r;
  }

  /* ================= IndexedDB project store ================= */
  var IDB_NAME = 'munajat-talking-head', IDB_STORE = 'projects';
  function idb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = function () {
        req.result.createObjectStore(IDB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function idbTx(mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, mode);
        var store = tx.objectStore(IDB_STORE);
        var req = fn(store);
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  var store = {
    save: function (proj) { return idbTx('readwrite', function (s) { return s.put(proj); }); },
    get: function (id) { return idbTx('readonly', function (s) { return s.get(id); }); },
    remove: function (id) { return idbTx('readwrite', function (s) { return s.delete(id); }); },
    list: function () {
      return idbTx('readonly', function (s) { return s.getAll(); })
        .then(function (all) {
          return (all || []).map(function (p) {
            return { id: p.id, name: p.name, updated: p.updated, duration: p.duration };
          }).sort(function (a, b) { return b.updated - a.updated; });
        });
    }
  };

  /* ================= app ================= */
  var DEFAULT_SETTINGS = {
    threshold: 0.012, minSilence: 0.6, silenceOn: true, zoomAlt: true,
    fillerOn: true, fillers: DEFAULT_FILLERS.join(', '),
    look: 'white-studio', overlayStyle: 'corners',
    aspect: '9:16', framing: 'crop', bgMode: 'blur', bgColor: '#111827',
    captionOn: true, captionPreset: 'karaoke',
    lowerThird: { on: true, name: '', identity: '', start: 0.5, dur: 5 },
    progressBar: true, brandKitId: '', introOn: false, outroOn: false
  };
  var S = {
    id: '', name: 'আমার টকিং হেড ভিডিও',
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    media: null, /* {blob,fileName,isVideo,duration,videoEl,audioBuffer,peaks} */
    words: [], cues: [], transcriptSource: '',
    keep: [], removed: [], silences: [], fillerHits: [],
    playing: false, playT: 0, playStartCtx: 0, playStartT: 0,
    audioCtx: null, sources: [], raf: null, exporting: false
  };
  function settings() { return S.settings; }
  function frameState() {
    var st = Object.assign({}, S.settings, {
      keep: S.keep.length ? S.keep : [{ start: 0, end: S.media ? S.media.duration : 1 }],
      cues: S.cues,
      duration: S.media ? S.media.duration : 0,
      peaks: S.media ? S.media.peaks : [],
      brandKit: (P34 && S.settings.brandKitId) ? P34.getKit(S.settings.brandKitId) : null
    });
    return st;
  }
  function setStatus(msg, kind) {
    var el = $('thStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function outputSize() {
    return ASPECTS[S.settings.aspect] || ASPECTS['9:16'];
  }

  function recomputeCuts() {
    if (!S.media) { S.keep = []; S.removed = []; return; }
    var removals = [];
    if (S.settings.silenceOn) {
      S.silences = detectSilencesFromData(
        S.media.mono, S.media.sampleRate,
        S.settings.threshold, S.settings.minSilence);
      removals = removals.concat(S.silences.map(function (r) {
        return { start: r.start, end: r.end, kind: 'silence' };
      }));
    } else S.silences = [];
    S.fillerHits = [];
    if (S.settings.fillerOn && S.words.length) {
      var fillers = S.settings.fillers.split(/[,\n]/).map(function (f) { return f.trim(); })
        .filter(Boolean);
      S.fillerHits = fillerRanges(S.words, fillers);
      removals = removals.concat(S.fillerHits);
    }
    var res = buildKeepSegments(S.media.duration, removals, 0.08);
    S.keep = res.keep;
    S.removed = res.removed;
    renderCutList();
    updateStats();
    drawPreview(S.playT);
  }
  function updateStats() {
    var el = $('thStats');
    if (!el) return;
    if (!S.media) { el.textContent = ''; return; }
    var orig = S.media.duration, edited = editedDuration(S.keep);
    el.innerHTML = 'মূল দৈর্ঘ্য: <b>' + fmtClock(orig) + '</b> → কাটার পর: <b>'
      + fmtClock(edited) + '</b> (বাদ গেছে ' + fmtClock(Math.max(0, orig - edited))
      + ') • ' + bnNum(S.keep.length) + 'টি অংশ • নীরবতা কাটা: '
      + bnNum(S.removed.filter(function (r) { return r.kind === 'silence'; }).length)
      + 'টি • ফিলার কাটা: ' + bnNum(S.fillerHits.length) + 'টি';
    var seek = $('thSeek');
    if (seek) {
      seek.max = String(Math.max(0.1, totalWithCards(frameState())));
      seek.value = String(S.playT);
    }
    var time = $('thTime');
    if (time) {
      time.textContent = fmtClock(S.playT) + ' / '
        + fmtClock(totalWithCards(frameState()));
    }
  }
  function renderCutList() {
    var el = $('thCutList');
    if (!el) return;
    if (!S.media) { el.innerHTML = ''; return; }
    if (!S.removed.length) {
      el.innerHTML = '<p class="muted">কাটার মতো নীরবতা/ফিলার পাওয়া যায়নি — স্লাইডার বদলে আবার দেখুন।</p>';
      return;
    }
    el.innerHTML = S.removed.map(function (r, i) {
      return '<div class="cutrow"><span>' + (r.kind === 'filler' ? '🗣 ফিলার' : '🔇 নীরবতা')
        + ' ' + bnNum(i + 1) + ': ' + fmtClock(r.start) + ' → ' + fmtClock(r.end)
        + ' (' + bnNum((r.end - r.start).toFixed(1)) + ' সে.)</span>'
        + '<button type="button" class="btn ghost sm" data-seek-src="' + r.start + '">▶ মূল ভিডিওতে দেখুন</button></div>';
    }).join('');
    el.querySelectorAll('[data-seek-src]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = $('thSourceVideo');
        if (v && v.src) {
          v.currentTime = Math.max(0, parseFloat(btn.getAttribute('data-seek-src')) - 0.4);
          v.play().catch(function () {});
        }
      });
    });
  }

  /* ---------- media load / decode ---------- */
  function loadMedia(blob, fileName) {
    stopPlayback();
    var isVideo = /^video\//.test(blob.type || '')
      || /\.(mp4|webm|mov|mkv)$/i.test(fileName || '');
    var url = URL.createObjectURL(blob);
    var video = $('thSourceVideo');
    var audio = $('thSourceAudio');
    return blob.arrayBuffer().then(function (ab) {
      var AC = global.AudioContext || global.webkitAudioContext;
      var ctx = new AC();
      return ctx.decodeAudioData(ab.slice(0)).then(function (buf) {
        ctx.close().catch(function () {});
        var mono = buf.getChannelData(0);
        if (buf.numberOfChannels > 1) {
          var ch1 = buf.getChannelData(1);
          mono = new Float32Array(buf.length);
          for (var i = 0; i < buf.length; i++) mono[i] = (buf.getChannelData(0)[i] + ch1[i]) / 2;
        }
        var peaks = [];
        var bucket = Math.max(1, Math.floor(mono.length / 600));
        for (var b = 0; b < mono.length; b += bucket) {
          var mx = 0;
          for (var j = b; j < Math.min(mono.length, b + bucket); j++) {
            mx = Math.max(mx, Math.abs(mono[j]));
          }
          peaks.push(mx);
        }
        S.media = {
          blob: blob, fileName: fileName || 'media', isVideo: isVideo,
          duration: buf.duration, audioBuffer: buf, mono: mono,
          sampleRate: buf.sampleRate, peaks: peaks, url: url
        };
        if (isVideo) {
          video.src = url; video.hidden = false; video.muted = false;
          audio.hidden = true; audio.removeAttribute('src');
        } else {
          audio.src = url; audio.hidden = false;
          video.hidden = true; video.removeAttribute('src');
        }
        $('thFileInfo').textContent = 'ফাইল: ' + S.media.fileName + ' • '
          + (blob.size / 1048576).toFixed(1) + ' MB • দৈর্ঘ্য ' + fmtClock(buf.duration)
          + (isVideo ? ' • ভিডিও' : ' • অডিও (লুকের ব্যাকগ্রাউন্ডে মাইক-ভিজ্যুয়াল আসবে)');
        S.playT = 0;
        recomputeCuts();
        drawPreview(0);
        autosave();
        setStatus('✅ ফাইল তৈরি — নীরবতা বিশ্লেষণ হয়ে গেছে। প্রিভিউ চালিয়ে দেখুন।', 'ok');
      });
    }).catch(function (err) {
      setStatus('❌ ফাইলটি পড়া যায়নি (' + (err.message || err)
        + ')। mp4/webm/mp3/m4a/wav ফাইল দিন।', 'err');
    });
  }

  /* ---------- preview playback (edited timeline) ---------- */
  function ensureAudioCtx() {
    if (!S.audioCtx) {
      S.audioCtx = new (global.AudioContext || global.webkitAudioContext)();
    }
    if (S.audioCtx.state === 'suspended') S.audioCtx.resume();
    return S.audioCtx;
  }
  function scheduleAudio(fromT, destNode) {
    /* Segment buffer sources at edited offsets — precise cuts in both
       preview (speakers) and export (recording destination). */
    var ctx = ensureAudioCtx();
    var st = frameState();
    var intro = brandCardDur(st, 'intro');
    var sources = [];
    var startAt = ctx.currentTime + 0.06;
    var acc = intro;
    S.keep.forEach(function (seg) {
      var segLen = seg.end - seg.start;
      var segEditedStart = acc;
      acc += segLen;
      if (acc <= fromT) return;
      var offsetInSeg = Math.max(0, fromT - segEditedStart);
      var when = startAt + Math.max(0, segEditedStart - fromT);
      var src = ctx.createBufferSource();
      src.buffer = S.media.audioBuffer;
      src.connect(destNode || ctx.destination);
      src.start(when, seg.start + offsetInSeg, segLen - offsetInSeg);
      sources.push(src);
    });
    return { sources: sources, startAt: startAt };
  }
  function stopSources() {
    S.sources.forEach(function (src) { try { src.stop(); } catch (e) {} });
    S.sources = [];
  }
  function drawPreview(t) {
    var canvas = $('thPreview');
    if (!canvas) return;
    var size = outputSize();
    if (canvas.width !== size.w || canvas.height !== size.h) {
      canvas.width = size.w; canvas.height = size.h;
    }
    var ctx = canvas.getContext('2d');
    var video = S.media && S.media.isVideo ? $('thSourceVideo') : null;
    var r = drawTimelineFrame(ctx, size.w, size.h, frameState(),
      { video: video }, t);
    /* keep the (muted during edited playback) source roughly in sync */
    if (video && S.playing && r.phase === 'body'
      && Math.abs(video.currentTime - r.srcTime) > 0.3) {
      try { video.currentTime = r.srcTime; } catch (e) {}
    }
    var seek = $('thSeek');
    if (seek && document.activeElement !== seek) seek.value = String(t);
    var time = $('thTime');
    if (time) time.textContent = fmtClock(t) + ' / ' + fmtClock(totalWithCards(frameState()));
    return r;
  }
  function playPreview() {
    if (!S.media || S.playing) return;
    var actx0 = ensureAudioCtx();
    if (actx0.state !== 'running') {
      actx0.resume().then(function () { playPreview(); });
      return;
    }
    var total = totalWithCards(frameState());
    if (S.playT >= total - 0.05) S.playT = 0;
    var video = $('thSourceVideo');
    if (S.media.isVideo) {
      video.muted = true;
      var map = mapEditedTime(S.keep, Math.max(0, S.playT - brandCardDur(frameState(), 'intro')));
      try { video.currentTime = map.srcTime; } catch (e) {}
      video.play().catch(function () {});
    }
    var sched = scheduleAudio(S.playT, null);
    S.sources = sched.sources;
    S.playStartCtx = sched.startAt;
    S.playStartT = S.playT;
    S.playing = true;
    $('thPlayBtn').textContent = '⏸ থামান';
    var tick = function () {
      if (!S.playing) return;
      var ctx = ensureAudioCtx();
      S.playT = S.playStartT + (ctx.currentTime - S.playStartCtx);
      if (S.playT >= totalWithCards(frameState())) {
        S.playT = totalWithCards(frameState());
        stopPlayback();
        drawPreview(S.playT);
        return;
      }
      drawPreview(S.playT);
      S.raf = requestAnimationFrame(tick);
    };
    S.raf = requestAnimationFrame(tick);
  }
  function stopPlayback() {
    S.playing = false;
    stopSources();
    if (S.raf) cancelAnimationFrame(S.raf);
    S.raf = null;
    var video = $('thSourceVideo');
    if (video && S.media && S.media.isVideo) { video.pause(); video.muted = false; }
    var btn = $('thPlayBtn');
    if (btn) btn.textContent = '▶ প্রিভিউ চালান';
  }

  /* ---------- transcript routes ---------- */
  function applyTranscript(words, sourceLabel) {
    S.words = words || [];
    S.cues = cuesFromWords(S.words, 7);
    S.transcriptSource = sourceLabel;
    $('thTranscriptInfo').textContent = S.words.length
      ? 'ট্রান্সক্রিপ্ট: ' + bnNum(S.words.length) + 'টি শব্দ (' + sourceLabel + ')'
      : 'ট্রান্সক্রিপ্ট নেই — ফিলার কাটা ও ক্যাপশনের জন্য ট্রান্সক্রিপ্ট দিন।';
    recomputeCuts();
    autosave();
  }
  var whisperWorker = null, whisperReady = false;
  function whisperTranscribe() {
    if (!S.media) { setStatus('আগে ভিডিও/অডিও ফাইল দিন।', 'err'); return Promise.resolve(); }
    setStatus('অফলাইন Whisper মডেল লোড হচ্ছে… (প্রথমবার ~৪০ MB ডাউনলোড হবে, তারপর অফলাইনে চলবে)', 'busy');
    var buf = S.media.audioBuffer;
    var offline = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000);
    var src = offline.createBufferSource();
    src.buffer = buf; src.connect(offline.destination); src.start(0);
    return offline.startRendering().then(function (rendered) {
      var audio16k = rendered.getChannelData(0).slice();
      return new Promise(function (resolve, reject) {
        if (!whisperWorker) {
          var code = [
            "importScripts('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.4/dist/transformers.min.js');",
            'let tr = null;',
            'self.onmessage = async function (e) {',
            '  const msg = e.data || {};',
            '  try {',
            "    if (msg.type === 'load') {",
            '      const { pipeline, env } = self.transformers;',
            '      env.allowLocalModels = false;',
            "      tr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {",
            "        progress_callback: function (p) { self.postMessage({ type: 'progress', data: p }); }",
            '      });',
            "      self.postMessage({ type: 'loaded' }); return;",
            '    }',
            "    if (msg.type === 'transcribe') {",
            '      const out = await tr(msg.audio, { return_timestamps: "word", chunk_length_s: 30, stride_length_s: 5 });',
            "      self.postMessage({ type: 'done', data: out }); return;",
            '    }',
            '  } catch (err) {',
            "    self.postMessage({ type: 'error', message: (err && err.message) ? err.message : String(err) });",
            '  }',
            '};'
          ].join('\n');
          whisperWorker = new Worker(URL.createObjectURL(
            new Blob([code], { type: 'text/javascript' })));
        }
        var timer = setTimeout(function () {
          reject(new Error('মডেল ডাউনলোডে খুব বেশি সময় লাগছে — ইন্টারনেট দেখে আবার চেষ্টা করুন।'));
        }, 10 * 60 * 1000);
        whisperWorker.onmessage = function (e) {
          var m = e.data || {};
          if (m.type === 'progress') {
            var p = m.data || {};
            if (p.status === 'progress' && p.total) {
              setStatus('মডেল ডাউনলোড: ' + Math.round(p.loaded / p.total * 100)
                + '% (' + Math.round(p.loaded / 1048576) + '/'
                + Math.round(p.total / 1048576) + ' MB)', 'busy');
            }
          } else if (m.type === 'loaded') {
            whisperReady = true;
            setStatus('ট্রান্সক্রাইব করা হচ্ছে… (ডিভাইসেই চলছে)', 'busy');
            whisperWorker.postMessage({ type: 'transcribe', audio: audio16k });
          } else if (m.type === 'done') {
            clearTimeout(timer);
            var words = ((m.data && m.data.chunks) || []).map(function (c) {
              var ts = c.timestamp || [0, 0];
              return { text: String(c.text || '').trim(), start: ts[0] || 0, end: ts[1] || 0 };
            }).filter(function (w) { return w.text; });
            if (!words.length) {
              reject(new Error('কোনো কথা শনাক্ত হয়নি — ফাইলে স্পষ্ট কথা আছে কিনা দেখুন।'));
              return;
            }
            applyTranscript(words, 'অফলাইন Whisper (আনুমানিক)');
            setStatus('✅ ট্রান্সক্রিপ্ট তৈরি — ফিলার কাটা ও ক্যাপশন বসেছে। Whisper tiny-র বাংলা আনুমানিক, ভুল থাকতে পারে।', 'ok');
            resolve();
          } else if (m.type === 'error') {
            clearTimeout(timer);
            reject(new Error(m.message));
          }
        };
        whisperWorker.onerror = function () {
          clearTimeout(timer);
          reject(new Error('Whisper লাইব্রেরি লোড হয়নি — ইন্টারনেট সংযোগ দেখুন, অথবা SRT পেস্ট / Gemini পথ ব্যবহার করুন।'));
        };
        if (whisperReady) {
          setStatus('ট্রান্সক্রাইব করা হচ্ছে… (ডিভাইসেই চলছে)', 'busy');
          whisperWorker.postMessage({ type: 'transcribe', audio: audio16k });
        } else {
          whisperWorker.postMessage({ type: 'load' });
        }
      });
    }).catch(function (err) {
      setStatus('❌ ট্রান্সক্রাইব হয়নি: ' + (err.message || err), 'err');
    });
  }
  function geminiTranscribe() {
    if (!S.media) { setStatus('আগে ভিডিও/অডিও ফাইল দিন।', 'err'); return Promise.resolve(); }
    var P37 = global.MunajatP37;
    var TTS = global.MunajatTTS;
    if (!TTS || !TTS.withKeyFailover) {
      setStatus('Gemini key পাওয়া যায়নি — কথাশিল্পীতে নিজের ফ্রি key সংরক্ষণ করুন, অথবা Whisper/SRT পথ ব্যবহার করুন।', 'err');
      return Promise.resolve();
    }
    if (S.media.blob.size > 18 * 1048576) {
      setStatus('ফাইলটি বড় (১৮ MB-এর বেশি) — Gemini-তে সরাসরি পাঠানো যাবে না। Whisper বা SRT পথ ব্যবহার করুন।', 'err');
      return Promise.resolve();
    }
    setStatus('Gemini দিয়ে ট্রান্সক্রাইব করা হচ্ছে (আপনার নিজের ফ্রি key)…', 'busy');
    return S.media.blob.arrayBuffer().then(function (ab) {
      var bytes = new Uint8Array(ab);
      var bin = '';
      for (var i = 0; i < bytes.length; i += 32768) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
      }
      var b64 = btoa(bin);
      var mime = S.media.blob.type || (S.media.isVideo ? 'video/mp4' : 'audio/mpeg');
      return TTS.withKeyFailover('gemini', null, function (entry) {
        return fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='
          + encodeURIComponent(entry.key), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [
              { text: 'এই অডিও/ভিডিওর কথাগুলো হুবহু ট্রান্সক্রাইব করে SRT সাবটাইটেল ফরম্যাটে দাও। প্রতিটি কিউ ২-৫ সেকেন্ডের, সময় ঠিকঠাক দাও। শুধু SRT দাও, অন্য কিছু নয়।' },
              { inline_data: { mime_type: mime, data: b64 } }
            ] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
          })
        }).then(function (r) {
          if (!r.ok) {
            return r.text().then(function (t) {
              var msg = 'Gemini (' + r.status + ')';
              try {
                var j = JSON.parse(t);
                if (j.error && j.error.message) msg += ': ' + j.error.message;
              } catch (e) {}
              var err = new Error(msg); err.status = r.status;
              throw err;
            });
          }
          return r.json();
        }).then(function (j) {
          var txt = '';
          try {
            txt = j.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('');
          } catch (e) {}
          if (!txt.trim()) throw new Error('Gemini খালি উত্তর দিয়েছে।');
          return txt;
        });
      }, 'Gemini key দেওয়া হয়নি।');
    }).then(function (srt) {
      var cues = parseSrt(srt);
      if (!cues.length) throw new Error('Gemini-র উত্তর থেকে SRT বোঝা যায়নি — আবার চেষ্টা করুন।');
      applyTranscript(wordsFromCues(cues), 'Gemini (নিজের key)');
      setStatus('✅ ট্রান্সক্রিপ্ট তৈরি — ফিলার কাটা ও ক্যাপশন বসেছে।', 'ok');
      void P37;
    }).catch(function (err) {
      setStatus('❌ ট্রান্সক্রাইব হয়নি: ' + (err.message || err), 'err');
    });
  }
  function aiLowerThird() {
    var P37 = global.MunajatP37;
    if (!P37 || !P37.geminiText) {
      setStatus('Gemini key পাওয়া যায়নি — নাম/পরিচয় নিজে লিখুন।', 'err');
      return;
    }
    var text = S.words.map(function (w) { return w.text; }).join(' ').slice(0, 1200);
    if (!text) { setStatus('আগে ট্রান্সক্রিপ্ট বানান, তারপর AI নাম-পরিচয় সাজাবে।', 'err'); return; }
    setStatus('AI নাম-পরিচয় সাজাচ্ছে…', 'busy');
    P37.geminiText('নিচের বক্তব্য থেকে বক্তার নাম ও পরিচয় বের করো। শুধু JSON দাও: '
      + '{"name":"নাম","identity":"পরিচয় (পদবি/বিষয়)"}। নাম না থাকলে বিষয়ভিত্তিক শিরোনাম দাও।\n\n'
      + text).then(function (ans) {
      var m = String(ans).match(/\{[\s\S]*\}/);
      var j = m ? JSON.parse(m[0]) : null;
      if (!j || !j.name) throw new Error('বোঝা যায়নি');
      S.settings.lowerThird.name = String(j.name).slice(0, 60);
      S.settings.lowerThird.identity = String(j.identity || '').slice(0, 80);
      S.settings.lowerThird.on = true;
      syncForm();
      drawPreview(S.playT);
      autosave();
      setStatus('✅ নাম-পরিচয় বসেছে — চাইলে বদলে নিন।', 'ok');
    }).catch(function (err) {
      setStatus('❌ AI সাজাতে পারেনি: ' + (err.message || err) + ' — নিজে লিখুন।', 'err');
    });
  }

  /* ---------- export (same frame fn as preview) ---------- */
  var FFMPEG_VENDOR = {
    ffmpegJs: '../ai-video-maker/vendor/ffmpeg/ffmpeg.js',
    coreJs: '../ai-video-maker/vendor/ffmpeg/ffmpeg-core.js',
    coreWasm: '../ai-video-maker/vendor/ffmpeg/ffmpeg-core.wasm'
  };
  var ffmpegPromise = null;
  function loadFfmpeg() {
    if (ffmpegPromise) return ffmpegPromise;
    ffmpegPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = FFMPEG_VENDOR.ffmpegJs;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('ffmpeg.wasm লাইব্রেরি লোড হয়নি')); };
      document.head.appendChild(s);
    }).then(function () {
      var FF = global.FFmpegWASM && global.FFmpegWASM.FFmpeg;
      if (!FF) throw new Error('ffmpeg.wasm পাওয়া যায়নি');
      var ff = new FF();
      return ff.load({
        coreURL: new URL(FFMPEG_VENDOR.coreJs, document.baseURI).href,
        wasmURL: new URL(FFMPEG_VENDOR.coreWasm, document.baseURI).href
      }).then(function () { return ff; });
    }).catch(function (err) { ffmpegPromise = null; throw err; });
    return ffmpegPromise;
  }
  function transcodeToMp4(blob) {
    return loadFfmpeg().then(function (ff) {
      return blob.arrayBuffer().then(function (ab) {
        return ff.writeFile('in.bin', new Uint8Array(ab))
          .then(function () {
            return ff.exec(['-i', 'in.bin', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
              '-r', '30', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '128k',
              '-movflags', '+faststart', 'out.mp4']);
          })
          .then(function (code) {
            if (code !== 0) throw new Error('ffmpeg ব্যর্থ (code ' + code + ')');
            return ff.readFile('out.mp4');
          })
          .then(function (data) {
            var out = new Blob([data], { type: 'video/mp4' });
            if (!out.size) throw new Error('MP4 ফাইল খালি এসেছে');
            return out;
          });
      });
    });
  }
  function exportVideo(wantMp4) {
    if (!S.media || S.exporting) return Promise.resolve(null);
    stopPlayback();
    S.exporting = true;
    var size = outputSize();
    var canvas = document.createElement('canvas');
    canvas.width = size.w; canvas.height = size.h;
    var ctx = canvas.getContext('2d');
    var st = frameState();
    var total = totalWithCards(st);
    var stream = canvas.captureStream(30);
    var actx = ensureAudioCtx();
    var dest = actx.createMediaStreamDestination();
    dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
    var mime = '';
    ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
      .forEach(function (m) {
        if (!mime && global.MediaRecorder && MediaRecorder.isTypeSupported(m)) mime = m;
      });
    if (!mime) {
      S.exporting = false;
      setStatus('এই ব্রাউজারে ভিডিও রেকর্ডিং চলে না (MediaRecorder নেই)। Chrome/Edge ব্যবহার করুন।', 'err');
      return Promise.resolve(null);
    }
    var video = S.media.isVideo ? $('thSourceVideo') : null;
    var bar = $('thExportBar'), barWrap = $('thExportProgress');
    /* Make sure the audio clock is actually running before recording —
       a suspended context would stretch the file. */
    if (actx.state !== 'running') {
      return actx.resume().then(function () {
        S.exporting = false;
        return exportVideo(wantMp4);
      });
    }
    if (barWrap) barWrap.hidden = false;
    setStatus('🎬 রেন্ডার হচ্ছে… কাটা, জুম, ক্যাপশন, লোয়ার-থার্ড, লুক — সব বসছে। '
      + 'সময় লাগবে প্রায় ভিডিওর দৈর্ঘ্যের সমান।', 'busy');
    return new Promise(function (resolve) {
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var sched = null;
      var startWall = 0;
      function finish() {
        var blob = new Blob(chunks, { type: mime.split(';')[0] });
        if (video) { video.pause(); video.muted = false; }
        var done = function (outBlob, ext, note) {
          S.exporting = false;
          if (barWrap) barWrap.hidden = true;
          var url = URL.createObjectURL(outBlob);
          var res = $('thResult');
          res.hidden = false;
          $('thResultVideo').src = url;
          var dl = $('thDownload');
          dl.href = url;
          dl.download = 'munajat-talking-head.' + ext;
          dl.textContent = '⬇ ' + ext.toUpperCase() + ' ডাউনলোড (' + (outBlob.size / 1048576).toFixed(1) + ' MB)';
          setStatus('✅ তৈরি! ' + note, 'ok');
          resolve({ blob: outBlob, ext: ext, duration: total });
        };
        if (wantMp4 && mime.indexOf('mp4') < 0) {
          setStatus('MP4-তে রূপান্তর হচ্ছে (ffmpeg.wasm)…', 'busy');
          transcodeToMp4(blob).then(function (mp4) {
            done(mp4, 'mp4', 'MP4 ফাইল তৈরি — কাটা/জুম/ক্যাপশন সব বসানো।');
          }).catch(function (err) {
            done(blob, 'webm', 'MP4 রূপান্তর হয়নি (' + (err.message || err)
              + ') — WebM ফাইল দেওয়া হলো, এটাও সব জায়গায় চলবে।');
          });
        } else {
          done(blob, mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm',
            'কাটা/জুম/ক্যাপশন সব বসানো।');
        }
      }
      rec.onstop = finish;
      drawTimelineFrame(ctx, size.w, size.h, st, { video: video }, 0);
      if (video) {
        video.muted = true;
        try { video.currentTime = S.keep[0] ? S.keep[0].start : 0; } catch (e) {}
        video.play().catch(function () {});
      }
      sched = scheduleAudio(0, dest);
      S.sources = sched.sources;
      rec.start(250);
      /* Wall clock drives the render length (audio is scheduled on the
         same timeline, 60ms lead-in). */
      startWall = performance.now();
      var tick = function () {
        var t = (performance.now() - startWall) / 1000;
        if (t >= total) {
          drawTimelineFrame(ctx, size.w, size.h, st, { video: video }, total - 0.01);
          setTimeout(function () { try { rec.stop(); } catch (e) { finish(); } }, 120);
          return;
        }
        var r = drawTimelineFrame(ctx, size.w, size.h, st, { video: video }, Math.max(0, t));
        if (video && r.phase === 'body'
          && Math.abs(video.currentTime - r.srcTime) > 0.3) {
          try { video.currentTime = r.srcTime; } catch (e) {}
        }
        if (bar) bar.style.width = Math.round(clamp(t / total, 0, 1) * 100) + '%';
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- autosave / reopen ---------- */
  var saveTimer = null;
  function autosave() {
    if (!S.media) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (!S.id) S.id = 'th-' + Date.now().toString(36);
      store.save({
        id: S.id, name: S.name, updated: Date.now(),
        duration: S.media.duration,
        fileName: S.media.fileName, blob: S.media.blob,
        settings: JSON.parse(JSON.stringify(S.settings)),
        words: S.words, transcriptSource: S.transcriptSource
      }).then(function () { renderProjectList(); })
        .catch(function () {
          setStatus('⚠️ অটোসেভ হয়নি — ব্রাউজারের স্টোরেজে জায়গা নেই হতে পারে।', 'err');
        });
    }, 600);
  }
  function renderProjectList() {
    var el = $('thProjectList');
    if (!el) return;
    store.list().then(function (list) {
      if (!list.length) {
        el.innerHTML = '<p class="muted">সংরক্ষিত প্রজেক্ট নেই — ফাইল দিলেই অটোসেভ হবে।</p>';
        return;
      }
      el.innerHTML = list.map(function (p) {
        return '<div class="cutrow"><span><b>' + esc(p.name) + '</b> • '
          + fmtClock(p.duration || 0) + '</span><span>'
          + '<button type="button" class="btn ghost sm" data-open-proj="' + p.id + '">খুলুন</button> '
          + '<button type="button" class="btn red sm" data-del-proj="' + p.id + '">মুছুন</button>'
          + '</span></div>';
      }).join('');
      el.querySelectorAll('[data-open-proj]').forEach(function (btn) {
        btn.addEventListener('click', function () { openProject(btn.getAttribute('data-open-proj')); });
      });
      el.querySelectorAll('[data-del-proj]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!window.confirm('প্রজেক্টটি মুছে ফেলবেন? মিডিয়া ফাইলসহ মুছে যাবে।')) return;
          store.remove(btn.getAttribute('data-del-proj')).then(renderProjectList);
        });
      });
    }).catch(function () {
      el.innerHTML = '<p class="muted">প্রজেক্ট তালিকা পড়া যায়নি।</p>';
    });
  }
  function openProject(id) {
    store.get(id).then(function (p) {
      if (!p) { setStatus('প্রজেক্টটি পাওয়া যায়নি।', 'err'); return; }
      S.id = p.id; S.name = p.name;
      S.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), p.settings || {});
      S.settings.lowerThird = Object.assign(
        { on: true, name: '', identity: '', start: 0.5, dur: 5 },
        (p.settings && p.settings.lowerThird) || {});
      $('thProjectName').value = S.name;
      syncForm();
      return loadMedia(p.blob, p.fileName).then(function () {
        if (p.words && p.words.length) applyTranscript(p.words, p.transcriptSource || 'সংরক্ষিত');
        setStatus('✅ প্রজেক্ট খুলেছে: ' + p.name, 'ok');
      });
    }).catch(function (err) {
      setStatus('প্রজেক্ট খোলা যায়নি: ' + (err.message || err), 'err');
    });
  }

  /* ---------- form sync + wiring ---------- */
  function syncForm() {
    var s = S.settings;
    $('thThreshold').value = String(Math.round(s.threshold * 1000));
    $('thThresholdVal').textContent = bnNum(Math.round(s.threshold * 1000));
    $('thMinSilence').value = String(Math.round(s.minSilence * 10));
    $('thMinSilenceVal').textContent = bnNum(s.minSilence.toFixed(1)) + ' সে.';
    $('thSilenceOn').checked = s.silenceOn;
    $('thZoomAlt').checked = s.zoomAlt;
    $('thFillerOn').checked = s.fillerOn;
    $('thFillers').value = s.fillers;
    $('thLook').value = s.look;
    $('thOverlay').value = s.overlayStyle;
    $('thAspect').value = s.aspect;
    $('thFraming').value = s.framing;
    $('thBgMode').value = s.bgMode;
    $('thBgColor').value = s.bgColor;
    $('thCaptionOn').checked = s.captionOn;
    $('thCaptionPreset').value = s.captionPreset;
    $('thLtOn').checked = s.lowerThird.on;
    $('thLtName').value = s.lowerThird.name;
    $('thLtIdentity').value = s.lowerThird.identity;
    $('thLtStart').value = String(s.lowerThird.start);
    $('thLtDur').value = String(s.lowerThird.dur);
    $('thProgressBar').checked = s.progressBar;
    $('thIntroOn').checked = s.introOn;
    $('thOutroOn').checked = s.outroOn;
    renderBrandKitSelect();
    renderLookGrid();
  }
  function renderBrandKitSelect() {
    var sel = $('thBrandKit');
    if (!sel) return;
    var kits = P34 ? P34.listKits() : [];
    sel.innerHTML = '<option value="">ব্র্যান্ড কিট নেই</option>' + kits.map(function (k) {
      return '<option value="' + k.id + '"'
        + (k.id === S.settings.brandKitId ? ' selected' : '') + '>'
        + esc(k.name) + '</option>';
    }).join('');
    if (!kits.length) {
      $('thBrandNote').textContent = 'ব্র্যান্ড কিট বানাতে কার্টুন স্টুডিও ২ / ম্যাজিক স্টুডিওর হোমে যান — এখানে সেটাই ব্যবহার হবে।';
    } else {
      $('thBrandNote').textContent = 'ইনট্রো/আউট্রো কার্ডে কিটের লোগো ও লেখা আসবে।';
    }
  }
  function renderLookGrid() {
    var grid = $('thLookGrid');
    if (!grid) return;
    grid.innerHTML = LOOKS.map(function (l) {
      return '<button type="button" class="lookcell' + (l.id === S.settings.look ? ' on' : '')
        + '" data-look="' + l.id + '"><canvas width="180" height="240" data-lookcv="'
        + l.id + '"></canvas><span>' + esc(l.label) + '</span></button>';
    }).join('');
    grid.querySelectorAll('[data-lookcv]').forEach(function (cv) {
      var look = lookById(cv.getAttribute('data-lookcv'));
      var ctx = cv.getContext('2d');
      drawLookBackground(ctx, 180, 240, look, 1.2);
      ctx.fillStyle = look.accent;
      ctx.beginPath(); ctx.arc(90, 96, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.dark ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.85)';
      rr(ctx, 22, 168, 136, 30, 8); ctx.fill();
      ctx.fillStyle = look.cap;
      ctx.font = '700 15px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ক্যাপশন', 90, 189);
      drawOverlayAccent(ctx, 180, 240, S.settings.overlayStyle, look, 1.2);
    });
    grid.querySelectorAll('[data-look]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        S.settings.look = btn.getAttribute('data-look');
        $('thLook').value = S.settings.look;
        renderLookGrid();
        drawPreview(S.playT);
        autosave();
      });
    });
  }
  function onSettingsChanged(recompute) {
    if (recompute) recomputeCuts();
    else { updateStats(); drawPreview(S.playT); }
    autosave();
  }
  function init() {
    if (!$('thPreview')) return;
    /* fill selects */
    $('thLook').innerHTML = LOOKS.map(function (l) {
      return '<option value="' + l.id + '">' + esc(l.label) + '</option>';
    }).join('');
    $('thOverlay').innerHTML = OVERLAY_STYLES.map(function (o) {
      return '<option value="' + o.id + '">' + esc(o.label) + '</option>';
    }).join('');
    $('thAspect').innerHTML = Object.keys(ASPECTS).map(function (k) {
      return '<option value="' + k + '">' + esc(ASPECTS[k].label) + '</option>';
    }).join('');
    if (P34) $('thCaptionPreset').innerHTML = P34.wordPresetOptions(S.settings.captionPreset);
    syncForm();
    drawPreview(0);
    renderProjectList();

    var fileInput = $('thFile');
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) {
        S.id = '';
        loadMedia(fileInput.files[0], fileInput.files[0].name);
      }
    });
    var drop = $('thDrop');
    ['dragover', 'dragenter'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); });
    });
    drop.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) { S.id = ''; loadMedia(f, f.name); }
    });
    drop.addEventListener('click', function () { fileInput.click(); });

    $('thProjectName').addEventListener('change', function () {
      S.name = this.value.slice(0, 80) || S.name;
      autosave();
    });
    $('thThreshold').addEventListener('input', function () {
      S.settings.threshold = parseInt(this.value, 10) / 1000;
      $('thThresholdVal').textContent = bnNum(this.value);
      recomputeCuts(); autosave();
    });
    $('thMinSilence').addEventListener('input', function () {
      S.settings.minSilence = parseInt(this.value, 10) / 10;
      $('thMinSilenceVal').textContent = bnNum(S.settings.minSilence.toFixed(1)) + ' সে.';
      recomputeCuts(); autosave();
    });
    [['thSilenceOn', 'silenceOn', true], ['thZoomAlt', 'zoomAlt', false],
     ['thFillerOn', 'fillerOn', true], ['thCaptionOn', 'captionOn', false],
     ['thProgressBar', 'progressBar', false], ['thIntroOn', 'introOn', false],
     ['thOutroOn', 'outroOn', false]].forEach(function (row) {
      $(row[0]).addEventListener('change', function () {
        S.settings[row[1]] = this.checked;
        onSettingsChanged(row[2]);
      });
    });
    $('thFillers').addEventListener('change', function () {
      S.settings.fillers = this.value;
      onSettingsChanged(true);
    });
    [['thLook', 'look'], ['thOverlay', 'overlayStyle'], ['thAspect', 'aspect'],
     ['thFraming', 'framing'], ['thBgMode', 'bgMode'], ['thBgColor', 'bgColor'],
     ['thCaptionPreset', 'captionPreset'], ['thBrandKit', 'brandKitId']]
      .forEach(function (row) {
        $(row[0]).addEventListener('change', function () {
          S.settings[row[1]] = this.value;
          if (row[1] === 'look' || row[1] === 'overlayStyle') renderLookGrid();
          onSettingsChanged(false);
        });
      });
    $('thLtOn').addEventListener('change', function () {
      S.settings.lowerThird.on = this.checked; onSettingsChanged(false);
    });
    [['thLtName', 'name'], ['thLtIdentity', 'identity']].forEach(function (row) {
      $(row[0]).addEventListener('input', function () {
        S.settings.lowerThird[row[1]] = this.value;
        drawPreview(S.playT); autosave();
      });
    });
    [['thLtStart', 'start'], ['thLtDur', 'dur']].forEach(function (row) {
      $(row[0]).addEventListener('change', function () {
        S.settings.lowerThird[row[1]] = clamp(parseFloat(this.value) || 0, 0, 120);
        onSettingsChanged(false);
      });
    });
    $('thAiLower').addEventListener('click', aiLowerThird);

    $('thPlayBtn').addEventListener('click', function () {
      if (S.playing) { stopPlayback(); drawPreview(S.playT); }
      else playPreview();
    });
    $('thSeek').addEventListener('input', function () {
      stopPlayback();
      S.playT = parseFloat(this.value) || 0;
      var video = $('thSourceVideo');
      if (S.media && S.media.isVideo) {
        var map = mapEditedTime(S.keep,
          Math.max(0, S.playT - brandCardDur(frameState(), 'intro')));
        try { video.currentTime = map.srcTime; } catch (e) {}
        video.addEventListener('seeked', function once() {
          video.removeEventListener('seeked', once);
          drawPreview(S.playT);
        });
      }
      drawPreview(S.playT);
    });

    $('thWhisperBtn').addEventListener('click', whisperTranscribe);
    $('thGeminiBtn').addEventListener('click', geminiTranscribe);
    $('thPasteBtn').addEventListener('click', function () {
      var txt = $('thPaste').value.trim();
      if (!txt) { setStatus('আগে SRT/VTT বা ট্রান্সক্রিপ্ট লেখা পেস্ট করুন।', 'err'); return; }
      if (!S.media) { setStatus('আগে ভিডিও/অডিও ফাইল দিন।', 'err'); return; }
      var cues = parseSrt(txt);
      if (cues.length) {
        applyTranscript(wordsFromCues(cues), 'পেস্ট করা SRT/VTT');
        setStatus('✅ SRT বসেছে — ফিলার কাটা ও ক্যাপশন তৈরি।', 'ok');
      } else {
        applyTranscript(wordsFromPlainText(txt, S.media.duration),
          'পেস্ট করা লেখা (সময় আনুমানিকভাবে ছড়ানো)');
        setStatus('✅ লেখা বসেছে — সময় আনুমানিকভাবে ছড়িয়ে দেওয়া হয়েছে, তাই ক্যাপশন/ফিলার কাটা আনুমানিক হবে। নিখুঁত সময়ের জন্য SRT দিন।', 'ok');
      }
    });
    $('thSampleSrtBtn').addEventListener('click', function () {
      if (!S.media) { setStatus('আগে ভিডিও/অডিও ফাইল দিন।', 'err'); return; }
      var d = S.media.duration;
      var fmt = function (s) {
        var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60),
          sec = Math.floor(s % 60), ms = Math.round((s - Math.floor(s)) * 1000);
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return p(h) + ':' + p(m) + ':' + p(sec) + ',' + (ms < 100 ? (ms < 10 ? '00' : '0') : '') + ms;
      };
      var cues = [
        [0, d * 0.3, 'আসসালামু আলাইকুম, মানে আজ আমরা একটা গুরুত্বপূর্ণ বিষয় নিয়ে কথা বলবো।'],
        [d * 0.32, d * 0.62, 'আসলে বিষয়টা খুবই সহজ, um, মন দিয়ে শুনলেই বুঝতে পারবেন।'],
        [d * 0.64, d * 0.98, 'শেষে একটা ছোট্ট অনুরোধ, ভিডিওটা শেয়ার করে দিন। ধন্যবাদ!']
      ];
      $('thPaste').value = cues.map(function (c, i) {
        return (i + 1) + '\n' + fmt(c[0]) + ' --> ' + fmt(c[1]) + '\n' + c[2];
      }).join('\n\n');
      setStatus('নমুনা SRT বসানো হয়েছে — "পেস্ট করা ট্রান্সক্রিপ্ট বসান" চাপুন। নিজের ভিডিওর জন্য আসল ট্রান্সক্রিপ্ট ব্যবহার করুন।', 'ok');
    });

    $('thExportMp4').addEventListener('click', function () { exportVideo(true); });
    $('thExportWebm').addEventListener('click', function () { exportVideo(false); });
    $('thNewProject').addEventListener('click', function () {
      stopPlayback();
      S.id = ''; S.media = null; S.words = []; S.cues = []; S.keep = [];
      S.name = 'আমার টকিং হেড ভিডিও';
      $('thProjectName').value = S.name;
      $('thFileInfo').textContent = 'এখনো কোনো ফাইল বাছা হয়নি।';
      $('thSourceVideo').hidden = true;
      $('thSourceAudio').hidden = true;
      $('thResult').hidden = true;
      applyTranscript([], '');
      drawPreview(0);
      setStatus('নতুন প্রজেক্ট — ফাইল দিন।', 'ok');
    });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else init();
  }

  global.MunajatTalkingHead = {
    LOOKS: LOOKS, OVERLAY_STYLES: OVERLAY_STYLES, ASPECTS: ASPECTS,
    DEFAULT_FILLERS: DEFAULT_FILLERS,
    detectSilencesFromData: detectSilencesFromData,
    buildKeepSegments: buildKeepSegments, editedDuration: editedDuration,
    mapEditedTime: mapEditedTime, zoomForSegment: zoomForSegment,
    parseSrt: parseSrt, wordsFromCues: wordsFromCues,
    wordsFromPlainText: wordsFromPlainText, cuesFromWords: cuesFromWords,
    fillerRanges: fillerRanges, drawFrame: drawFrame,
    drawTimelineFrame: drawTimelineFrame, totalWithCards: totalWithCards,
    lookById: lookById,
    /* app hooks for verification */
    _state: S, _loadMedia: loadMedia, _exportVideo: exportVideo,
    _frameState: frameState, _recomputeCuts: recomputeCuts,
    _applyTranscript: applyTranscript, _drawPreview: drawPreview,
    _store: store
  };
})(window);
