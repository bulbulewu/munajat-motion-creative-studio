/**
 * Motion Creator 2 — Phase 8 gaps (gaps8): Character Animation + Presets (P2)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps7 -> gaps8 (this file).
 *
 * What it builds (all original code and artwork, written for this project):
 *  1. FOUR ANIMATED POSES — walk, laugh, jump, dance — added to the pose
 *     picker next to stand / wave / point / sit. They ANIMATE during
 *     playback: every joint offset is a pure function of the scene elapsed
 *     time derived from MC2.playbackTime (the same clock the render loop
 *     and the MP4/WebM export use), so preview, playback, scrubbing and
 *     export all agree. When paused, the pose freezes at the scrubbed
 *     frame — it is never wall-clock driven.
 *       walk  — legs/arms swing in opposition, small body bob.
 *       laugh — body bounces, slight wobble, laughing face forced.
 *       jump  — parabolic hop (0.9 s cycle), legs tucked, arms up.
 *       dance — side sway + bob + alternating raised arms, slight tilt.
 *  2. FIFTEEN NAMED BANGLA CHARACTER PRESETS — original generic figures
 *     built in-app (canvas, same flat style as the existing figures).
 *     Each preset has a Bangla name, a distinct look (skin, shirt,
 *     pants, hair style + colour, accessory, expression, facing) and a
 *     default voice mapping to one of the existing voice actors
 *     (kotha_male / kotha_female / kian / arindam / pooja / google_bn).
 *     One click in the character editor applies the whole look AND the
 *     default voice (stored in project.voiceMap, the same store gaps4
 *     uses for per-character voices, and added to project.cast so the
 *     voice shows in the per-character voices panel).
 *     Names are everyday original Bangla names. They deliberately do NOT
 *     reuse the user's own Mojar Dhamaka cast names (টুনটুন / রফিক /
 *     শিউলি / কথক) and do NOT copy any other app's named characters,
 *     artwork, brand or marketing copy.
 *  3. New look fields per character — hairStyle, hairColor, accessory,
 *     pantsColor — editable in the character editor (hair/accessory as
 *     selects, colours as pickers). They are plain JSON fields on the
 *     character object, so the existing localStorage + JSON project
 *     save/load (gaps1) round-trips presets + poses with zero extra code.
 *
 * HOW THE RENDERING WORKS (why it cannot break the old figures):
 *  gaps4's drawCharacter is a closure-local function, so it cannot be
 *  wrapped directly. This file wraps renderCanvas OUTERMOST (it loads
 *  last): it temporarily hides scene.characters while the original
 *  render runs (engine + gaps1-7 overlays, including Motion Path
 *  positions for props/extras/bubbles), restores them, then draws ALL
 *  characters itself on an offscreen layer with a faithful port of
 *  gaps4's figure geometry (same ground line, sizes, expressions,
 *  speaking-mouth behaviour via MC2.gaps4._speakingChar) plus hair,
 *  accessories and the animated poses. The offscreen layer is then
 *  composited with the SAME transition transform gaps4 applies to the
 *  rest of the canvas (fade/slide/wipe/circle/zoom in the first 0.5 s
 *  of a scene while playing), so characters never pop in un-faded.
 *  Characters on a Motion Path (Phase 7) still move on the path's X
 *  only — this file reads the path position through the public
 *  window.MC2MotionPath.pathPosFor, exactly as Phase 7 computes it.
 *
 * Notes / honest limits:
 *  - No true phoneme lip-sync anywhere in this program (out of scope).
 *  - Hair/accessory art is simple flat vector shapes drawn on canvas,
 *    in the same style as the existing figures — not detailed portraits.
 *
 * Free tier / BYOK only. No secret is stored in this file.
 * No branding, artwork, icon library, proprietary format, or code
 * from any third-party app is copied here.
 */
(function () {
  'use strict';

  var MC2 = window.MagicMotionStudio || window.MotionCreator2;
  if (!MC2) return;

  /* ── state (all new state lives under MC2.gaps8) ─────────────────────── */
  MC2.gaps8 = MC2.gaps8 || {};
  var G = MC2.gaps8;
  G._bound = !!G._bound;
  G._off8 = G._off8 || null;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function curScene() {
    return (MC2.project && MC2.project.scenes && MC2.project.scenes[MC2.activeSceneIndex]) || (MC2.project && MC2.project.scenes && MC2.project.scenes[0]) || {};
  }
  function refreshInspector() {
    try { if (typeof MC2.updateInspector === 'function') MC2.updateInspector(); } catch (e) {}
  }
  function refreshCanvas() { try { MC2.renderCanvas(); } catch (e) {} }

  /* Wrap helper: only wraps when the method exists; always calls orig. */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* ======================================================================
   * DATA — 15 original Bangla character presets.
   * voiceActor ids are the existing voice actors (see gaps4 voiceMap):
   * kotha_male, kotha_female, kian, arindam, pooja, google_bn.
   * ==================================================================== */
  var VOICE_LABELS = {
    kotha_male: 'কথাশিল্পী-কথক', kotha_female: 'কথাশিল্পী-অনন্যা',
    kian: 'Kian', arindam: 'Arindam', pooja: 'Pooja',
    google_bn: 'Google বাংলা', fish_audio: 'Fish Audio'
  };
  var HAIR_STYLES = ['short', 'spiky', 'long', 'bun', 'ponytail', 'curly', 'hijab', 'topi', 'cap', 'bald'];
  var HAIR_LABELS = {
    short: 'ছোট চুল', spiky: 'খাড়া চুল', long: 'লম্বা চুল', bun: 'খোঁপা',
    ponytail: 'ঝুঁটি', curly: 'কোঁকড়া চুল', hijab: 'হিজাব', topi: 'টুপি',
    cap: 'ক্যাপ', bald: 'টাক'
  };
  var ACCESSORIES = ['none', 'glasses', 'moustache', 'beard'];
  var ACCESSORY_LABELS = { none: 'নেই', glasses: 'চশমা', moustache: 'গোঁফ', beard: 'দাড়ি' };

  var PRESETS = [
    { id: 'abir', name: 'আবির', desc: 'তরুণ, প্রাণবন্ত', gender: 'male', voiceActor: 'kotha_male', voiceDesc: 'তরুণ, প্রাণবন্ত কণ্ঠ',
      skinTone: '#f2c89b', shirtColor: '#16a34a', pantsColor: '#1e3a8a', hairStyle: 'short', hairColor: '#111827', accessory: 'none', expression: 'happy', facing: 'right' },
    { id: 'mehjabin', name: 'মেহজাবিন', desc: 'শান্ত, ভদ্র', gender: 'female', voiceActor: 'kotha_female', voiceDesc: 'শান্ত, মিষ্টি কণ্ঠ',
      skinTone: '#eab892', shirtColor: '#0d9488', pantsColor: '#134e4a', hairStyle: 'hijab', hairColor: '#7f1d1d', accessory: 'none', expression: 'calm', facing: 'left' },
    { id: 'sakib', name: 'সাকিব', desc: 'দুষ্টু ছেলে', gender: 'male', voiceActor: 'kian', voiceDesc: 'চঞ্চল, ছেলেমানুষি কণ্ঠ',
      skinTone: '#d9a066', shirtColor: '#2563eb', pantsColor: '#1e293b', hairStyle: 'spiky', hairColor: '#111827', accessory: 'none', expression: 'happy', facing: 'right' },
    { id: 'nusrat', name: 'নুসরাত', desc: 'হাসিখুশি মেয়ে', gender: 'female', voiceActor: 'pooja', voiceDesc: 'হাসিখুশি, মিষ্টি কণ্ঠ',
      skinTone: '#f2c89b', shirtColor: '#ec4899', pantsColor: '#831843', hairStyle: 'long', hairColor: '#3f2d20', accessory: 'none', expression: 'happy', facing: 'left' },
    { id: 'rahat', name: 'রাহাত', desc: 'গম্ভীর, দায়িত্বশীল', gender: 'male', voiceActor: 'arindam', voiceDesc: 'গম্ভীর, ভরসার কণ্ঠ',
      skinTone: '#c98d5a', shirtColor: '#ea580c', pantsColor: '#292524', hairStyle: 'short', hairColor: '#111827', accessory: 'moustache', expression: 'calm', facing: 'right' },
    { id: 'tania', name: 'তানিয়া', desc: 'চটপটে, বুদ্ধিমতী', gender: 'female', voiceActor: 'kotha_female', voiceDesc: 'চটপটে, স্পষ্ট কণ্ঠ',
      skinTone: '#f2c89b', shirtColor: '#7c3aed', pantsColor: '#2e1065', hairStyle: 'bun', hairColor: '#111827', accessory: 'none', expression: 'happy', facing: 'left' },
    { id: 'imran', name: 'ইমরান', desc: 'নম্র, ধার্মিক', gender: 'male', voiceActor: 'kotha_male', voiceDesc: 'নম্র, গম্ভীর কণ্ঠ',
      skinTone: '#d9a066', shirtColor: '#f8fafc', pantsColor: '#334155', hairStyle: 'topi', hairColor: '#f8fafc', accessory: 'none', expression: 'calm', facing: 'right' },
    { id: 'sumaiya', name: 'সুমাইয়া', desc: 'মিষ্টি, চঞ্চল', gender: 'female', voiceActor: 'pooja', voiceDesc: 'মিষ্টি, চঞ্চল কণ্ঠ',
      skinTone: '#eab892', shirtColor: '#eab308', pantsColor: '#713f12', hairStyle: 'ponytail', hairColor: '#111827', accessory: 'none', expression: 'happy', facing: 'right' },
    { id: 'arif', name: 'আরিফ', desc: 'সাহসী, বন্ধুবৎসল', gender: 'male', voiceActor: 'kian', voiceDesc: 'সাহসী, জোরালো কণ্ঠ',
      skinTone: '#c98d5a', shirtColor: '#dc2626', pantsColor: '#1c1917', hairStyle: 'short', hairColor: '#111827', accessory: 'beard', expression: 'calm', facing: 'left' },
    { id: 'farhana', name: 'ফারহানা', desc: 'বুদ্ধিমতী, স্নেহময়ী', gender: 'female', voiceActor: 'kotha_female', voiceDesc: 'স্নেহময়ী, শান্ত কণ্ঠ',
      skinTone: '#f2c89b', shirtColor: '#be185d', pantsColor: '#500724', hairStyle: 'hijab', hairColor: '#0f766e', accessory: 'none', expression: 'happy', facing: 'right' },
    { id: 'rakib', name: 'রাকিব', desc: 'খেলাধুলাপ্রিয়', gender: 'male', voiceActor: 'arindam', voiceDesc: 'উদ্যমী, খেলোয়াড়ি কণ্ঠ',
      skinTone: '#d9a066', shirtColor: '#0284c7', pantsColor: '#0c4a6e', hairStyle: 'cap', hairColor: '#dc2626', accessory: 'none', expression: 'happy', facing: 'right' },
    { id: 'mim', name: 'মিম', desc: 'কৌতূহলী, মজার', gender: 'female', voiceActor: 'pooja', voiceDesc: 'কৌতূহলী, মজার কণ্ঠ',
      skinTone: '#f2c89b', shirtColor: '#059669', pantsColor: '#064e3b', hairStyle: 'curly', hairColor: '#3f2d20', accessory: 'none', expression: 'happy', facing: 'left' },
    { id: 'hasan', name: 'হাসান', desc: 'বয়স্ক, জ্ঞানী', gender: 'male', voiceActor: 'kotha_male', voiceDesc: 'বয়স্ক, জ্ঞানী কণ্ঠ',
      skinTone: '#c98d5a', shirtColor: '#92400e', pantsColor: '#292524', hairStyle: 'short', hairColor: '#57534e', accessory: 'beard', expression: 'calm', facing: 'right' },
    { id: 'labonya', name: 'লাবণ্য', desc: 'শিল্পীমন, কোমল', gender: 'female', voiceActor: 'kotha_female', voiceDesc: 'কোমল, শিল্পীমন কণ্ঠ',
      skinTone: '#eab892', shirtColor: '#9333ea', pantsColor: '#3b0764', hairStyle: 'long', hairColor: '#111827', accessory: 'none', expression: 'happy', facing: 'left' },
    { id: 'joy', name: 'জয়', desc: 'আধুনিক, স্টাইলিশ', gender: 'male', voiceActor: 'kian', voiceDesc: 'আধুনিক, স্টাইলিশ কণ্ঠ',
      skinTone: '#f2c89b', shirtColor: '#0891b2', pantsColor: '#164e63', hairStyle: 'spiky', hairColor: '#7c2d12', accessory: 'glasses', expression: 'happy', facing: 'right' }
  ];
  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  var NEW_POSES = ['walk', 'laugh', 'jump', 'dance'];
  var NEW_POSE_LABELS = { walk: 'হাঁটা 🚶', laugh: 'হাসা 😂', jump: 'লাফ ⬆️', dance: 'নাচ 💃' };

  /* ======================================================================
   * POSE MATH — pure functions of the scene elapsed time `e` (seconds,
   * from MC2.playbackTime). No wall clock, no stored state: the same
   * playbackTime always draws the same frame, so preview, scrubbing
   * and export agree.
   * ==================================================================== */
  function sceneOffset(idx) {
    var acc = 0, scenes = (MC2.project && MC2.project.scenes) || [];
    for (var i = 0; i < idx && i < scenes.length; i++) acc += (scenes[i].duration || 3.4);
    return acc;
  }
  function sceneElapsed() {
    var scene = curScene();
    var dur = scene.duration || 3.4;
    var idx = MC2.activeSceneIndex || 0;
    var t = (MC2.playbackTime || 0) - sceneOffset(idx);
    if (t < 0) t = 0;
    if (t > dur) t = dur;
    return t;
  }
  /* Joint offsets for a pose at elapsed time e. figH/bodyW scale them
   * so the motion looks the same at any canvas size. */
  function poseOffsets(pose, e, figH, bodyW) {
    var a = {
      dy: 0, rot: 0, swayX: 0,
      legMode: 'normal', legSwing: 0,
      armMode: 'normal', armSwing: 0, armLiftL: 0, armLiftR: 0,
      forceLaugh: false
    };
    if (pose === 'sit') { a.legMode = 'none'; return a; }
    if (pose === 'wave') { a.armMode = 'wave'; return a; }
    if (pose === 'point') { a.armMode = 'point'; return a; }
    if (pose === 'walk') {
      var wPh = 2 * Math.PI * e / 0.7; // full left+right cycle every 0.7 s
      a.legMode = 'swing';
      a.legSwing = Math.sin(wPh) * 0.5;
      a.armMode = 'swing';
      a.armSwing = -Math.sin(wPh) * 0.5;
      a.dy = -Math.abs(Math.sin(wPh)) * figH * 0.03;
      return a;
    }
    if (pose === 'laugh') {
      var lPh = e * 6;
      a.forceLaugh = true;
      a.dy = -Math.abs(Math.sin(lPh)) * figH * 0.07;
      a.rot = Math.sin(lPh) * 0.06;
      a.armMode = 'laugh';
      return a;
    }
    if (pose === 'jump') {
      var jPh = (e % 0.9) / 0.9; // one hop every 0.9 s
      a.dy = -Math.sin(jPh * Math.PI) * figH * 0.45;
      a.legMode = 'tuck';
      a.armMode = 'up';
      return a;
    }
    if (pose === 'dance') {
      var dPh = e * 4;
      a.swayX = Math.sin(dPh) * bodyW * 0.4;
      a.dy = -Math.abs(Math.sin(e * 8)) * figH * 0.02;
      a.rot = Math.sin(dPh) * 0.07;
      a.legMode = 'swing';
      a.legSwing = Math.sin(dPh) * 0.35;
      a.armMode = 'dance';
      a.armLiftL = Math.max(0, Math.sin(dPh)) * 0.45;
      a.armLiftR = Math.max(0, -Math.sin(dPh)) * 0.45;
      return a;
    }
    return a; // 'stand' and anything unknown: static
  }

  /* ======================================================================
   * APPLY PRESET — one click applies the whole look + default voice.
   * Look fields live on the character (plain JSON -> save/load safe);
   * the voice lives in project.voiceMap (gaps4's per-character voice
   * store) and the character joins project.cast so the voice shows in
   * the "প্রতি চরিত্রের কণ্ঠ" panel.
   * ==================================================================== */
  function applyPresetToCharacter(ch, preset) {
    if (!ch || !preset) return false;
    ch.presetId = preset.id;
    ch.name = preset.name;
    ch.skinTone = preset.skinTone;
    ch.shirtColor = preset.shirtColor;
    ch.pantsColor = preset.pantsColor;
    ch.hairStyle = preset.hairStyle;
    ch.hairColor = preset.hairColor;
    ch.accessory = preset.accessory;
    ch.expression = preset.expression;
    ch.facing = preset.facing;
    try {
      if (!MC2.project.voiceMap || typeof MC2.project.voiceMap !== 'object') MC2.project.voiceMap = {};
      MC2.project.voiceMap[preset.name] = {
        gender: preset.gender,
        voiceActor: preset.voiceActor,
        description: preset.voiceDesc || preset.desc || ''
      };
    } catch (e) {}
    try {
      if (!Array.isArray(MC2.project.cast)) MC2.project.cast = [];
      var found = false;
      MC2.project.cast.forEach(function (c) { if (c && c.name === preset.name) found = true; });
      if (!found) {
        MC2.project.cast.push({
          name: preset.name,
          avatar: preset.gender === 'female' ? '👩' : '👨',
          color: preset.shirtColor,
          voice: preset.voiceActor
        });
      }
    } catch (e) {}
    return true;
  }

  /* ======================================================================
   * CHARACTER DRAWING — faithful port of gaps4's drawCharacter geometry
   * (same ground line, sizes, expressions, speaking mouth) + hair,
   * accessory and the animated poses. All motion comes from poseOffsets
   * (pure function of elapsed playback time).
   * ==================================================================== */
  function drawHair(ctx, ch, headY, headR, facing) {
    var style = ch.hairStyle || 'short';
    var col = ch.hairColor || '#111827';
    if (style === 'bald') return;
    ctx.save();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    if (style === 'hijab') {
      // Outer cover + smaller face window + shoulder drape.
      ctx.beginPath(); ctx.arc(0, headY, headR * 1.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ch.skinTone || '#f2c89b';
      ctx.beginPath(); ctx.arc(0, headY + headR * 0.12, headR * 0.82, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(-headR * 1.15, headY + headR * 0.45, headR * 2.3, headR * 1.5, 6); ctx.fill(); }
      else ctx.fillRect(-headR * 1.15, headY + headR * 0.45, headR * 2.3, headR * 1.5);
      ctx.restore();
      return;
    }
    if (style === 'topi') {
      ctx.beginPath(); ctx.arc(0, headY, headR * 1.02, Math.PI, 0); ctx.fill();
      ctx.fillRect(-headR * 1.02, headY - headR * 0.45, headR * 2.04, headR * 0.45);
      ctx.restore();
      return;
    }
    if (style === 'cap') {
      ctx.beginPath(); ctx.arc(0, headY, headR * 1.02, Math.PI, 0); ctx.fill();
      ctx.fillRect(-headR * 1.02, headY - headR * 0.35, headR * 2.04, headR * 0.35);
      // brim on the facing side
      ctx.fillRect(facing > 0 ? 0 : -headR * 1.5, headY - headR * 0.28, headR * 1.5, headR * 0.22);
      ctx.restore();
      return;
    }
    // Common cap for short / spiky / long / bun / ponytail / curly.
    ctx.beginPath(); ctx.arc(0, headY, headR * 1.02, Math.PI, 0); ctx.fill();
    if (style === 'spiky') {
      for (var k = -1; k <= 1; k++) {
        var bx = k * headR * 0.5;
        ctx.beginPath();
        ctx.moveTo(bx - headR * 0.28, headY - headR * 0.55);
        ctx.lineTo(bx, headY - headR * 1.35);
        ctx.lineTo(bx + headR * 0.28, headY - headR * 0.55);
        ctx.closePath(); ctx.fill();
      }
    } else if (style === 'long') {
      ctx.fillRect(-headR * 1.05, headY - headR * 0.2, headR * 0.34, headR * 2.1);
      ctx.fillRect(headR * 0.71, headY - headR * 0.2, headR * 0.34, headR * 2.1);
    } else if (style === 'bun') {
      ctx.beginPath(); ctx.arc(0, headY - headR * 1.25, headR * 0.45, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'ponytail') {
      ctx.beginPath(); ctx.arc(facing * headR * 1.05, headY + headR * 0.55, headR * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = headR * 0.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(facing * headR * 0.9, headY - headR * 0.2); ctx.lineTo(facing * headR * 1.05, headY + headR * 0.5); ctx.stroke();
    } else if (style === 'curly') {
      [[-0.62, -0.82], [0, -1.02], [0.62, -0.82]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0] * headR, headY + p[1] * headR, headR * 0.42, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.restore();
  }

  function drawAnimatedCharacter(ctx, w, h, ch, e, scene) {
    var xPct = (ch.xPct == null ? 50 : ch.xPct);
    // Motion Path (Phase 7): characters follow the path's X only.
    try {
      if (ch.motionPathId && window.MC2MotionPath && typeof window.MC2MotionPath.pathPosFor === 'function') {
        var pos = window.MC2MotionPath.pathPosFor(ch, scene);
        if (pos) xPct = pos.x;
      }
    } catch (err) {}
    var x = xPct / 100 * w;
    var baseY = h * 0.86;
    var pose = ch.pose || 'stand';
    var figH = h * 0.30;
    if (pose === 'sit') figH = h * 0.20;
    var headR = h * 0.048;
    var bodyW = w * 0.055;
    var skin = ch.skinTone || '#f2c89b';
    var shirt = ch.shirtColor || '#38bdf8';
    var pants = ch.pantsColor || '#1e293b';
    var facing = ch.facing === 'left' ? -1 : 1;
    var anim = poseOffsets(pose, e, figH, bodyW);
    var expr = anim.forceLaugh ? 'laughing' : (ch.expression || 'happy');
    var speaking = false;
    try {
      speaking = !!(MC2.gaps4 && MC2.gaps4._speakingChar === ch.name && window.speechSynthesis && window.speechSynthesis.speaking);
    } catch (err2) {}

    ctx.save();
    ctx.translate(x + anim.swayX, baseY + anim.dy);
    if (anim.rot) ctx.rotate(anim.rot);
    /* Keyframes (gaps15): rotation / scale / opacity from scene.keyframes. */
    if (typeof ch.rotation === 'number') ctx.rotate(ch.rotation * Math.PI / 180);
    var kfScale = (typeof ch.scale === 'number' && ch.scale > 0) ? ch.scale : 1;
    if (kfScale !== 1) ctx.scale(kfScale, kfScale);
    if (typeof ch.opacity === 'number') ctx.globalAlpha = Math.max(0, Math.min(1, ch.opacity));
    // body (gaps4 geometry)
    ctx.fillStyle = shirt;
    if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(-bodyW / 2, -figH, bodyW, figH * 0.72, 8); ctx.fill(); }
    else ctx.fillRect(-bodyW / 2, -figH, bodyW, figH * 0.72);
    // legs
    if (anim.legMode === 'normal') {
      ctx.fillStyle = pants;
      ctx.fillRect(-bodyW / 2, -figH * 0.28, bodyW * 0.38, figH * 0.28);
      ctx.fillRect(bodyW * 0.12, -figH * 0.28, bodyW * 0.38, figH * 0.28);
    } else if (anim.legMode === 'swing') {
      var legLen = figH * 0.28;
      ctx.strokeStyle = pants; ctx.lineWidth = bodyW * 0.38; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.25, -figH * 0.28);
      ctx.lineTo(-bodyW * 0.25 + Math.sin(anim.legSwing) * legLen, -figH * 0.28 + Math.cos(anim.legSwing) * legLen);
      ctx.moveTo(bodyW * 0.25, -figH * 0.28);
      ctx.lineTo(bodyW * 0.25 + Math.sin(-anim.legSwing) * legLen, -figH * 0.28 + Math.cos(-anim.legSwing) * legLen);
      ctx.stroke();
    } else if (anim.legMode === 'tuck') {
      var tuckLen = figH * 0.16;
      ctx.strokeStyle = pants; ctx.lineWidth = bodyW * 0.38; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.25, -figH * 0.28);
      ctx.lineTo(-bodyW * 0.15, -figH * 0.28 + tuckLen);
      ctx.moveTo(bodyW * 0.25, -figH * 0.28);
      ctx.lineTo(bodyW * 0.15, -figH * 0.28 + tuckLen);
      ctx.stroke();
    }
    // arms
    ctx.strokeStyle = shirt; ctx.lineWidth = Math.max(3, h * 0.012); ctx.lineCap = 'round';
    ctx.beginPath();
    var armLen = figH * 0.45;
    function armEnd(side, ang, lift) {
      // side -1 = left, +1 = right; ang = swing from straight-down.
      var sx = side * bodyW / 2, sy = -figH * 0.85;
      var ly = -figH * (0.85 + 0.45 * (lift || 0));
      if (lift) return { x: side * bodyW * 0.95, y: ly };
      return { x: sx + Math.sin(ang) * armLen, y: sy + Math.cos(ang) * armLen };
    }
    if (anim.armMode === 'wave') {
      ctx.moveTo(facing * bodyW / 2, -figH * 0.85); ctx.lineTo(facing * bodyW * 1.1, -figH * 1.25);
    } else if (anim.armMode === 'point') {
      ctx.moveTo(facing * bodyW / 2, -figH * 0.85); ctx.lineTo(facing * bodyW * 1.4, -figH * 0.8);
    } else if (anim.armMode === 'swing') {
      var aL = armEnd(-1, anim.armSwing, 0), aR = armEnd(1, -anim.armSwing, 0);
      ctx.moveTo(-bodyW / 2, -figH * 0.85); ctx.lineTo(aL.x, aL.y);
      ctx.moveTo(bodyW / 2, -figH * 0.85); ctx.lineTo(aR.x, aR.y);
    } else if (anim.armMode === 'up') {
      ctx.moveTo(-bodyW / 2, -figH * 0.85); ctx.lineTo(-bodyW * 0.8, -figH * 1.3);
      ctx.moveTo(bodyW / 2, -figH * 0.85); ctx.lineTo(bodyW * 0.8, -figH * 1.3);
    } else if (anim.armMode === 'laugh') {
      ctx.moveTo(-bodyW / 2, -figH * 0.85); ctx.lineTo(-bodyW * 0.85, -figH * 0.95);
      ctx.moveTo(bodyW / 2, -figH * 0.85); ctx.lineTo(bodyW * 0.85, -figH * 0.95);
    } else if (anim.armMode === 'dance') {
      var dL = armEnd(-1, 0, anim.armLiftL), dR = armEnd(1, 0, anim.armLiftR);
      ctx.moveTo(-bodyW / 2, -figH * 0.85); ctx.lineTo(dL.x, dL.y);
      ctx.moveTo(bodyW / 2, -figH * 0.85); ctx.lineTo(dR.x, dR.y);
    } else {
      ctx.moveTo(-bodyW / 2, -figH * 0.85); ctx.lineTo(-bodyW * 0.75, -figH * 0.4);
      ctx.moveTo(bodyW / 2, -figH * 0.85); ctx.lineTo(bodyW * 0.75, -figH * 0.4);
    }
    ctx.stroke();
    // head (gaps4 geometry)
    var headY = -figH - headR * 0.9;
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill();
    // hair / head covering
    drawHair(ctx, ch, headY, headR, facing);
    // beard (under the mouth, so it is drawn before eyes/mouth)
    if (ch.accessory === 'beard') {
      ctx.strokeStyle = ch.hairColor || '#111827';
      ctx.lineWidth = headR * 0.32; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, headY + headR * 0.08, headR * 0.92, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    }
    // eyes (gaps4 geometry)
    var ex = headR * 0.38, ey = -figH - headR * 1.05;
    if (expr === 'happy' || expr === 'laughing') {
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-ex, ey, headR * 0.16, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, headR * 0.16, Math.PI, 0); ctx.stroke();
    } else {
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-ex, ey, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    // mouth by expression (+ lip-sync open/close while speaking)
    var my = -figH - headR * 0.55;
    ctx.strokeStyle = '#111827'; ctx.fillStyle = '#7f1d1d'; ctx.lineWidth = 1.5;
    if (speaking) {
      var open = (Math.sin(e * 14) + 1) / 2 * headR * 0.5 + 1;
      ctx.beginPath(); ctx.ellipse(0, my, headR * 0.22, open, 0, 0, Math.PI * 2); ctx.fill();
    } else if (expr === 'happy' || expr === 'laughing') {
      ctx.beginPath(); ctx.arc(0, my - headR * 0.15, headR * 0.35, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (expr === 'sad' || expr === 'worried') {
      ctx.beginPath(); ctx.arc(0, my + headR * 0.25, headR * 0.3, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
    } else if (expr === 'angry') {
      ctx.beginPath(); ctx.moveTo(-headR * 0.3, my); ctx.lineTo(headR * 0.3, my); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-ex - 3, ey - 4); ctx.lineTo(-ex + 3, ey - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + 3, ey - 4); ctx.lineTo(ex - 3, ey - 1); ctx.stroke();
    } else if (expr === 'surprised') {
      ctx.beginPath(); ctx.arc(0, my, headR * 0.18, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-headR * 0.25, my); ctx.lineTo(headR * 0.25, my); ctx.stroke();
    }
    // moustache (above the mouth line, drawn after the mouth)
    if (ch.accessory === 'moustache') {
      ctx.fillStyle = ch.hairColor || '#111827';
      ctx.beginPath(); ctx.ellipse(0, my - headR * 0.22, headR * 0.34, headR * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    }
    // glasses (drawn last so they sit on top of the eyes)
    if (ch.accessory === 'glasses') {
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-ex, ey, headR * 0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, headR * 0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-ex + headR * 0.28, ey); ctx.lineTo(ex - headR * 0.28, ey); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-ex - headR * 0.28, ey); ctx.lineTo(-headR * 0.95, ey - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + headR * 0.28, ey); ctx.lineTo(headR * 0.95, ey - 1); ctx.stroke();
    }
    // name label (gaps4 geometry)
    if (ch.name) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.font = '600 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(ch.name, 0, 12);
    }
    ctx.restore();
  }

  /* Composite the character layer with the same transition gaps4
   * applies to the rest of the canvas, so characters never pop in
   * un-faded during the first 0.5 s of a scene while playing. */
  function drawCharactersLayer(scene, e) {
    var canvas = $('mmLiveCanvas');
    if (!canvas) return;
    var w = canvas.width, h = canvas.height;
    var chars = (scene && Array.isArray(scene.characters)) ? scene.characters : [];
    if (!chars.length) return;
    try {
      if (!G._off8) G._off8 = document.createElement('canvas');
      if (G._off8.width !== w || G._off8.height !== h) { G._off8.width = w; G._off8.height = h; }
      var octx = G._off8.getContext('2d');
      octx.clearRect(0, 0, w, h);
      chars.forEach(function (ch) { drawAnimatedCharacter(octx, w, h, ch, e, scene); });
      var ctx = canvas.getContext('2d');
      var tr = scene.transition || 'fade';
      if (!MC2.isPlaying || e >= 0.5 || tr === 'cut') {
        ctx.drawImage(G._off8, 0, 0);
        return;
      }
      var p = Math.max(0, Math.min(1, e / 0.5));
      ctx.save();
      if (tr === 'fade') {
        ctx.globalAlpha = p;
        ctx.drawImage(G._off8, 0, 0);
      } else if (tr === 'slide') {
        ctx.drawImage(G._off8, (1 - p) * w, 0);
      } else if (tr === 'wipe') {
        ctx.beginPath(); ctx.rect(0, 0, p * w, h); ctx.clip();
        ctx.drawImage(G._off8, 0, 0);
      } else if (tr === 'circle') {
        var r = p * Math.max(w, h) * 0.75;
        ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(G._off8, 0, 0);
      } else if (tr === 'zoom') {
        var s = 1.15 - 0.15 * p;
        ctx.translate(w / 2, h / 2); ctx.scale(s, s); ctx.globalAlpha = 0.4 + 0.6 * p;
        ctx.drawImage(G._off8, -w / 2, -h / 2);
      } else {
        ctx.drawImage(G._off8, 0, 0);
      }
      ctx.restore();
    } catch (err) {}
  }

  /* ======================================================================
   * RENDER — outermost renderCanvas wrapper. Hide the characters while
   * the original chain renders (so gaps4 cannot draw its static copy),
   * restore them, then draw this file's animated characters. The
   * MP4/WebM export records this same canvas via the same render loop,
   * so the animation is in the exported video, not just the preview.
   * ==================================================================== */
  wrap('renderCanvas', function (orig, args) {
    var scene = curScene();
    var stashed = null;
    if (Array.isArray(scene.characters) && scene.characters.length) {
      stashed = scene.characters;
      scene.characters = [];
    }
    var r;
    try { r = orig.apply(this, args); }
    finally { if (stashed) scene.characters = stashed; }
    try { drawCharactersLayer(scene, sceneElapsed()); } catch (e) {}
    return r;
  });

  /* ======================================================================
   * UI — extend the pose picker + add the preset picker in the character
   * editor (inspector "layout" tab, built by gaps4's charactersHtml).
   * Hair / accessory / pants / hair-colour controls reuse gaps4's
   * generic data-g4-ch handler (change -> store + refreshCanvas), so
   * they need no new handler of their own.
   * ==================================================================== */
  function optList(map, cur) {
    return Object.keys(map).map(function (k) {
      return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>';
    }).join('');
  }
  function presetOptions(curId) {
    var out = '<option value="">🎭 প্রিসেট বাছুন…</option>';
    PRESETS.forEach(function (p) {
      out += '<option value="' + p.id + '"' + (curId === p.id ? ' selected' : '') + '>' + esc(p.name) + ' — ' + esc(p.desc) + '</option>';
    });
    return out;
  }
  function injectCharacterExtras(html) {
    var scene = curScene();
    var chs = Array.isArray(scene.characters) ? scene.characters : [];
    // 1) New poses into each pose <select>.
    html = html.replace(
      /(<select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-ch="(\d+)" data-g4-ch-field="pose">)([\s\S]*?)(<\/select>)/g,
      function (m, open, idx, inner, close) {
        var ch = chs[parseInt(idx, 10)] || {};
        var extra = NEW_POSES.map(function (p) {
          return '<option value="' + p + '"' + (ch.pose === p ? ' selected' : '') + '>' + esc(NEW_POSE_LABELS[p]) + '</option>';
        }).join('');
        return open + inner + extra + close;
      }
    );
    // 2) Preset picker + hair / accessory / colours after each name input.
    html = html.replace(
      /<input class="mc2g4-input" data-g4-ch="(\d+)" data-g4-ch-field="name"[^>]*\/>/g,
      function (m, idx) {
        var i = parseInt(idx, 10);
        var ch = chs[i] || {};
        var preset = ch.presetId ? findPreset(ch.presetId) : null;
        var voiceNote = preset
          ? '<div class="mc2g4-note" style="color:#a5b4fc">প্রিসেট: <b>' + esc(preset.name) + '</b> • কণ্ঠ: <b>' + esc(VOICE_LABELS[preset.voiceActor] || preset.voiceActor) + '</b> — কণ্ঠ project.voiceMap-এ সংরক্ষিত।</div>'
          : '<div class="mc2g4-note">প্রিসেট বাছলে চেহারা + ডিফল্ট কণ্ঠ এক ক্লিকে বসবে।</div>';
        return m
          + '<div class="mc2g4-row"><select class="mc2g4-input" style="flex:1;margin-top:0" data-g8-preset="' + i + '" title="চরিত্র প্রিসেট — Phase 8 (P2)">' + presetOptions(ch.presetId || '') + '</select>'
          + '<select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-ch="' + i + '" data-g4-ch-field="hairStyle" title="চুলের ধরন">' + optList(HAIR_LABELS, ch.hairStyle || 'short') + '</select>'
          + '<select class="mc2g4-input" style="flex:1;margin-top:0" data-g4-ch="' + i + '" data-g4-ch-field="accessory" title="অতিরিক্ত">' + optList(ACCESSORY_LABELS, ch.accessory || 'none') + '</select></div>'
          + '<div class="mc2g4-row"><label style="font-size:11px;color:#94a3b8">প্যান্টের রং <input type="color" data-g4-ch="' + i + '" data-g4-ch-field="pantsColor" value="' + esc(ch.pantsColor || '#1e293b') + '" style="width:34px;height:26px;border:none;border-radius:4px" /></label>'
          + '<label style="font-size:11px;color:#94a3b8">চুলের রং <input type="color" data-g4-ch="' + i + '" data-g4-ch-field="hairColor" value="' + esc(ch.hairColor || '#111827') + '" style="width:34px;height:26px;border:none;border-radius:4px" /></label></div>'
          + voiceNote;
      }
    );
    return html;
  }

  wrap('renderInspectorBody', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      if (args[0] === 'layout') html = injectCharacterExtras(html);
    } catch (e) {}
    return html;
  });

  /* ── delegated events on #tool2Card (survives inspector re-renders) ─── */
  function bindDelegated() {
    var card = $('tool2Card');
    if (!card || G._bound) return;
    G._bound = true;
    card.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || !el.getAttribute) return;
      var pi = el.getAttribute('data-g8-preset');
      if (pi === null || pi === undefined || pi === '') return;
      var preset = findPreset(el.value);
      if (!preset) return;
      var ch = (curScene().characters || [])[parseInt(pi, 10)];
      if (!ch) return;
      applyPresetToCharacter(ch, preset);
      refreshInspector();
      refreshCanvas();
    });
  }

  wrap('updateView', function (orig, args) {
    var r = orig.apply(this, args);
    try { bindDelegated(); } catch (e) {}
    return r;
  });
  bindDelegated();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindDelegated(); });
  } else {
    setTimeout(function () { bindDelegated(); }, 500);
  }

  /* Test / debug API (read-only helpers + version marker). */
  window.MC2CharAnim = {
    version: 'gaps8-phase8-p2',
    presets: PRESETS,
    newPoses: NEW_POSES,
    hairStyles: HAIR_STYLES,
    accessories: ACCESSORIES,
    findPreset: findPreset,
    applyPresetToCharacter: applyPresetToCharacter,
    poseOffsets: poseOffsets,
    sceneElapsed: sceneElapsed
  };
  G.presets = PRESETS;
  G.poseOffsets = poseOffsets;
  G.applyPresetToCharacter = applyPresetToCharacter;
})();
