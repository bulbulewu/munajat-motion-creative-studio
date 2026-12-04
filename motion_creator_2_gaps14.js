/**
 * Motion Creator 2 — Phase 14 gaps (gaps14): Showcase gallery (P8)
 * ============================================================================
 * ONE self-contained add-on file. It only WRAPS methods on
 * window.MagicMotionStudio (== window.MotionCreator2) and never replaces
 * one without calling the original, so wrappers chain in load order
 * gaps1 -> ... -> gaps13 -> gaps14 (this file). The base engine file is
 * untouched.
 *
 * What MC2 already had (read from the code before writing this file):
 *  - THREE sample projects in gaps4 (MC2.gaps4.samples): 'promo'
 *    ("নোভা চা" প্রোডাক্ট প্রোমো), 'story' ("টুনটুনের হারানো ছাতা"),
 *    'kinetic' ("গতি" কাইনেটিক প্রোমো), loaded by the existing
 *    MC2.gaps4.loadSample(key) — it deep-copies the sample, fills
 *    per-scene defaults (style/icon/iconMotion/speaker/entranceAnim/
 *    transition/colours) and opens the studio. Any extra plain-JSON
 *    field on a scene (motionPaths, weather, characters, props,
 *    extras, place, timeOfDay) passes through untouched.
 *  - A first-screen fork (gaps10, wizardStep 0): "কার্টুন গল্প বানাব"
 *    vs "দোকানের অ্যাড বানাব", plus the old step-1 form with gaps4's
 *    three sample buttons. The fork must keep routing to both flows.
 *
 * What it builds (all original code, names and copy, written for this
 * project — nothing copied from any third-party site or app):
 *  1. FIVE NEW SAMPLE PROJECTS, added to MC2.gaps4.samples so the
 *     existing loadSample flow opens them with zero new load code.
 *     Each one showcases a Phase 1-7 feature with plain JSON using
 *     only existing styles / places / characters / icons:
 *       - 'kite'    "ঘুড়ি উড়ছে" — motion path (P1): a 🪁 sticker
 *         extra follows a 4-point path across the sky.
 *       - 'dance'   "সাকিবের নাচের আসর" — animated poses + named
 *         preset characters (P2): সাকিব (preset 'sakib') dances,
 *         মিম (preset 'mim') laughs.
 *       - 'rain'    "বৃষ্টির দিনের গল্প" — weather effect (P3):
 *         rain at 0.7 intensity over the village scenes.
 *       - 'mosque'  "মসজিদের সন্ধ্যা" — named scene preset (P6):
 *         the 'mosjid-sondha' preset's place + time + style +
 *         props, with ইমরান (preset 'imran') in dialogue.
 *       - 'party'   "জন্মদিনের পার্টি" — motion icons + entrances
 *         (P5): 🎂/🎁/🎉 icons with bounce-in, slide-in and
 *         pop-in entrances and party-icon extras.
 *     Together with the 3 existing samples the gallery has 8 entries.
 *  2. A SHOWCASE GALLERY modal ("🎬 শোকেস"): a grid of cards, one
 *     per sample. Each card's visual is a styled card built from the
 *     project's own data — the first scene's bgColor/accentColor as
 *     the gradient, its icon as the big emblem — no hotlinked or
 *     external images. Each card shows the Bangla title, a short
 *     description, feature chips naming what it showcases, scene
 *     count and total length. One click loads that sample into the
 *     editor through the existing loadSample flow, so the user can
 *     play with it, edit it and export it.
 *  3. ENTRY POINTS that do not touch the fork routing: a "🎬 শোকেস
 *     দেখুন" teaser under the two fork cards (wizardStep 0), a
 *     "🎬 শোকেস গ্যালারি" button on wizard step 1 (below gaps4's
 *     sample buttons), and a small "🎬 শোকেস" button in the studio
 *     header next to "← উইজার্ডে ফিরুন".
 *
 * Notes / honest limits:
 *  - The card visuals are styled cards from project data, not video
 *    stills: rendering 8 live canvas thumbnails would mean swapping
 *    the editor project 8 times on every gallery open. The gradient
 *    + icon + colours ARE the project's own first scene, so the card
 *    honestly previews the project.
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

  /* ── state (all new state lives under MC2.gaps14) ─────────────────────── */
  MC2.gaps14 = MC2.gaps14 || {};
  var G = MC2.gaps14;
  G._bound = !!G._bound;
  G._cssDone = !!G._cssDone;
  G._studioBtnDone = !!G._studioBtnDone;

  /* ── small helpers ──────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toast(title, msg) { try { if (typeof MC2.showToast === 'function') MC2.showToast(title, msg); } catch (e) {} }
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function toBn(v) { return String(v).replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; }); }

  /* ======================================================================
   * 1. FIVE NEW SAMPLES — plain JSON, existing fields only.
   *    Added to MC2.gaps4.samples so gaps4's loadSample(key) opens
   *    them exactly like the 3 existing samples.
   * ==================================================================== */
  var NEW_SAMPLES = {
    kite: {
      title: 'ঘুড়ি উড়ছে — মোশন পাথ', brand: 'মজার ধামাকা', ratio: '9:16', style: 'g4_village_road',
      scenes: [
        { layoutType: 'title', headline: '[ঘুড়ি উড়ছে]', subhead: 'আকাশের পথে পথে', script: 'বিকেলের আকাশে ঘুড়ি উড়ছে — এদিক ওদিক, উপর নিচে।', icon: '🪁', badge: 'মোশন পাথ', duration: 4.0, bgColor: '#dbeafe', accentColor: '#2563eb', textColor: '#1e3a8a', place: 'park', timeOfDay: 'day',
          motionPaths: [{ id: 'mp14_kite', name: 'ঘুড়ির পথ', points: [{ x: 8, y: 78 }, { x: 35, y: 28 }, { x: 62, y: 55 }, { x: 92, y: 30 }] }],
          extras: [{ kind: 'sticker', content: '🪁', xPct: 8, yPct: 78, sizePct: 16, motionPathId: 'mp14_kite', motionPathStart: 0, motionPathEnd: 1, motionPathRepeat: 1 }] },
        { layoutType: 'dialogue', headline: '[আমার ঘুড়িটা দেখো!]', subhead: 'সাকিবের ঘুড়ি সবার উপরে', script: 'সাকিব বলল, দেখো, আমার ঘুড়িটা সবার উপরে উড়ছে!', icon: '💬', badge: 'সংলাপ', duration: 4.0, bgColor: '#eff6ff', accentColor: '#0891b2', textColor: '#164e63', place: 'park', timeOfDay: 'day',
          characters: [{ presetId: 'sakib', name: 'সাকিব', pose: 'point', expression: 'happy', xPct: 40, skinTone: '#d9a066', shirtColor: '#2563eb', pantsColor: '#1e293b', hairStyle: 'spiky', hairColor: '#111827', accessory: 'none', facing: 'right' }],
          dialogue: [{ speaker: 'সাকিব', line: 'দেখো, আমার ঘুড়িটা সবার উপরে উড়ছে!' }],
          voiceLines: [{ character: 'সাকিব', line: 'দেখো, আমার ঘুড়িটা সবার উপরে উড়ছে!', tone: 'excited' }] },
        { layoutType: 'cta', headline: '[মজার ধামাকা]', subhead: 'আরও মজার গল্প পেতে ফলো করুন', script: 'আরও মজার গল্প পেতে ফলো করুন।', icon: '🎉', badge: 'শেষ', duration: 3.2, bgColor: '#1e3a8a', accentColor: '#facc15', textColor: '#dbeafe' }
      ]
    },
    dance: {
      title: 'সাকিবের নাচের আসর', brand: 'মজার ধামাকা', ratio: '9:16', style: 'g4_cartoon_bounce',
      scenes: [
        { layoutType: 'title', headline: '[সাকিবের নাচের আসর]', subhead: 'গান বাজলেই নাচ শুরু', script: 'গান বাজতেই সাকিব নাচতে শুরু করল — সবাই হেসে উঠল।', icon: '💃', badge: 'অ্যানিমেশন', duration: 4.0, bgColor: '#fdf2f8', accentColor: '#db2777', textColor: '#831843', place: 'home', timeOfDay: 'evening',
          characters: [
            { presetId: 'sakib', name: 'সাকিব', pose: 'dance', expression: 'happy', xPct: 35, skinTone: '#d9a066', shirtColor: '#2563eb', pantsColor: '#1e293b', hairStyle: 'spiky', hairColor: '#111827', accessory: 'none', facing: 'right' },
            { presetId: 'mim', name: 'মিম', pose: 'laugh', expression: 'happy', xPct: 68, skinTone: '#f2c89b', shirtColor: '#059669', pantsColor: '#064e3b', hairStyle: 'curly', hairColor: '#3f2d20', accessory: 'none', facing: 'left' }
          ] },
        { layoutType: 'dialogue', headline: '[আরও জোরে নাচো!]', subhead: 'মিম হেসে হেসে বলল', script: 'মিম বলল, আরও জোরে নাচো, সাকিব!', icon: '😂', badge: 'সংলাপ', duration: 4.0, bgColor: '#fff7ed', accentColor: '#ea580c', textColor: '#7c2d12', place: 'home', timeOfDay: 'evening',
          characters: [
            { presetId: 'sakib', name: 'সাকিব', pose: 'dance', expression: 'happy', xPct: 35, skinTone: '#d9a066', shirtColor: '#2563eb', pantsColor: '#1e293b', hairStyle: 'spiky', hairColor: '#111827', accessory: 'none', facing: 'right' },
            { presetId: 'mim', name: 'মিম', pose: 'laugh', expression: 'happy', xPct: 68, skinTone: '#f2c89b', shirtColor: '#059669', pantsColor: '#064e3b', hairStyle: 'curly', hairColor: '#3f2d20', accessory: 'none', facing: 'left' }
          ],
          dialogue: [{ speaker: 'মিম', line: 'আরও জোরে নাচো, সাকিব!' }],
          voiceLines: [{ character: 'মিম', line: 'আরও জোরে নাচো, সাকিব!', tone: 'happy' }] },
        { layoutType: 'cta', headline: '[মজার ধামাকা]', subhead: 'আরও মজার গল্প পেতে ফলো করুন', script: 'আরও মজার গল্প পেতে ফলো করুন।', icon: '🎉', badge: 'শেষ', duration: 3.2, bgColor: '#3b0764', accentColor: '#facc15', textColor: '#f5d0fe' }
      ]
    },
    rain: {
      title: 'বৃষ্টির দিনের গল্প', brand: 'মজার ধামাকা', ratio: '9:16', style: 'g4_village_road',
      scenes: [
        { layoutType: 'title', headline: '[বৃষ্টির দিনের গল্প]', subhead: 'ঝমঝম বৃষ্টি, ভেজা মাটি', script: 'বৃষ্টির দিনে গ্রামের রাস্তা ভিজে একাকার — টুনটুন ছাতা নিয়ে বেরোল।', icon: '🌧️', badge: 'আবহাওয়া', duration: 4.0, bgColor: '#334155', accentColor: '#38bdf8', textColor: '#f0f9ff', place: 'village', timeOfDay: 'day',
          weather: { effects: ['rain'], intensity: 0.7 },
          characters: [{ name: 'টুনটুন', pose: 'wave', expression: 'happy', xPct: 50, skinTone: '#f2c89b', shirtColor: '#22c55e', facing: 'right' }],
          props: [{ emoji: '☂️', xPct: 78, yPct: 70, sizePct: 13, motion: 'float' }] },
        { layoutType: 'dialogue', headline: '[বৃষ্টিতে ভিজব না!]', subhead: 'রফিক ছাতা ধরল', script: 'রফিক বলল, বৃষ্টিতে ভিজলে জ্বর আসবে, ছাতার নিচে এসো!', icon: '💬', badge: 'সংলাপ', duration: 4.2, bgColor: '#1e293b', accentColor: '#7dd3fc', textColor: '#e0f2fe', place: 'village', timeOfDay: 'day',
          weather: { effects: ['rain'], intensity: 0.7 },
          characters: [
            { name: 'টুনটুন', pose: 'stand', expression: 'surprised', xPct: 35, skinTone: '#f2c89b', shirtColor: '#22c55e', facing: 'right' },
            { name: 'রফিক', pose: 'point', expression: 'calm', xPct: 68, skinTone: '#d9a066', shirtColor: '#38bdf8', facing: 'left' }
          ],
          dialogue: [{ speaker: 'রফিক', line: 'বৃষ্টিতে ভিজলে জ্বর আসবে, ছাতার নিচে এসো!' }],
          voiceLines: [{ character: 'রফিক', line: 'বৃষ্টিতে ভিজলে জ্বর আসবে, ছাতার নিচে এসো!', tone: 'worried' }] },
        { layoutType: 'title', headline: '[বৃষ্টি থামল]', subhead: 'রোদ উঠল, রংধনু ফুটল', script: 'বৃষ্টি থামতেই রোদ উঠল — আকাশে রংধনু ফুটে উঠল।', icon: '🌈', badge: 'শেষ', duration: 3.4, bgColor: '#fef9c3', accentColor: '#16a34a', textColor: '#14532d', place: 'village', timeOfDay: 'evening',
          characters: [{ name: 'টুনটুন', pose: 'wave', expression: 'happy', xPct: 50, skinTone: '#f2c89b', shirtColor: '#22c55e', facing: 'right' }] }
      ]
    },
    mosque: {
      title: 'মসজিদের সন্ধ্যা', brand: 'মজার ধামাকা', ratio: '9:16', style: 'g4_mosque_night',
      scenes: [
        { layoutType: 'title', headline: '[মসজিদের সন্ধ্যা]', subhead: 'শান্ত সন্ধ্যা, আযানের সুর', script: 'সন্ধ্যায় মসজিদ থেকে আযানের সুর ভেসে আসছে।', icon: '🕌', badge: 'দৃশ্য প্রিসেট', duration: 3.8, bgColor: '#0f172a', accentColor: '#38bdf8', textColor: '#f8fafc', place: 'village', timeOfDay: 'evening',
          props: [{ emoji: '🕌', xPct: 34, yPct: 72, sizePct: 14, motion: 'none' }, { emoji: '🌙', xPct: 68, yPct: 28, sizePct: 12, motion: 'none' }, { emoji: '⭐', xPct: 86, yPct: 42, sizePct: 10, motion: 'float' }] },
        { layoutType: 'dialogue', headline: '[আযান শুনে যাই]', subhead: 'ইমরান মসজিদের দিকে চলল', script: 'ইমরান বলল, আযান হচ্ছে, চলো মসজিদে যাই।', icon: '💬', badge: 'সংলাপ', duration: 4.0, bgColor: '#1e1b4b', accentColor: '#a5b4fc', textColor: '#e0e7ff', place: 'village', timeOfDay: 'evening',
          characters: [{ presetId: 'imran', name: 'ইমরান', pose: 'walk', expression: 'calm', xPct: 50, skinTone: '#d9a066', shirtColor: '#f8fafc', pantsColor: '#334155', hairStyle: 'topi', hairColor: '#f8fafc', accessory: 'none', facing: 'right' }],
          dialogue: [{ speaker: 'ইমরান', line: 'আযান হচ্ছে, চলো মসজিদে যাই।' }],
          voiceLines: [{ character: 'ইমরান', line: 'আযান হচ্ছে, চলো মসজিদে যাই।', tone: 'normal' }] },
        { layoutType: 'cta', headline: '[মজার ধামাকা]', subhead: 'আরও মজার গল্প পেতে ফলো করুন', script: 'আরও মজার গল্প পেতে ফলো করুন।', icon: '🎉', badge: 'শেষ', duration: 3.2, bgColor: '#3b0764', accentColor: '#facc15', textColor: '#f5d0fe' }
      ]
    },
    party: {
      title: 'জন্মদিনের পার্টি', brand: 'মজার ধামাকা', ratio: '9:16', style: 'g4_cartoon_bounce',
      scenes: [
        { layoutType: 'title', headline: '[জন্মদিনের পার্টি]', subhead: 'কেক, বেলুন আর উপহার', script: 'আজ মিমের জন্মদিন — কেক কাটা হবে, বেলুন উড়বে!', icon: '🎂', badge: 'মোশন আইকন', duration: 3.6, bgColor: '#fdf2f8', accentColor: '#db2777', textColor: '#831843', place: 'home', timeOfDay: 'evening',
          entranceAnim: 'bounce-in', iconMotion: 'float',
          characters: [{ presetId: 'mim', name: 'মিম', pose: 'jump', expression: 'happy', xPct: 50, skinTone: '#f2c89b', shirtColor: '#059669', pantsColor: '#064e3b', hairStyle: 'curly', hairColor: '#3f2d20', accessory: 'none', facing: 'right' }],
          extras: [{ kind: 'sticker', content: '🎈', xPct: 18, yPct: 30, sizePct: 12 }, { kind: 'sticker', content: '🎉', xPct: 84, yPct: 32, sizePct: 12 }, { kind: 'sticker', content: '🎁', xPct: 82, yPct: 74, sizePct: 12 }] },
        { layoutType: 'title', headline: '[উপহারের বাক্স]', subhead: 'ভেতরে কী আছে?', script: 'উপহারের বাক্স খুলতেই বেরিয়ে এলো একটা ছোট্ট খেলনা গাড়ি!', icon: '🎁', badge: 'মোশন আইকন', duration: 3.4, bgColor: '#fff7ed', accentColor: '#ea580c', textColor: '#7c2d12', place: 'home', timeOfDay: 'evening',
          entranceAnim: 'slide-in', iconMotion: 'float',
          extras: [{ kind: 'sticker', content: '🚗', xPct: 50, yPct: 72, sizePct: 14 }] },
        { layoutType: 'cta', headline: '[শুভ জন্মদিন, মিম!]', subhead: 'আরও মজার গল্প পেতে ফলো করুন', script: 'শুভ জন্মদিন, মিম! আরও মজার গল্প পেতে ফলো করুন।', icon: '🎉', badge: 'শেষ', duration: 3.2, bgColor: '#3b0764', accentColor: '#facc15', textColor: '#f5d0fe', entranceAnim: 'pop-in' }
      ]
    }
  };

  /* Register the new samples on gaps4's SAMPLES object (same object
   * loadSample reads), so the existing load flow opens them. */
  function registerSamples() {
    var G4 = MC2.gaps4 || {};
    if (!G4.samples) return 0;
    var n = 0;
    Object.keys(NEW_SAMPLES).forEach(function (k) {
      if (!G4.samples[k]) { G4.samples[k] = NEW_SAMPLES[k]; n++; }
    });
    return n;
  }
  registerSamples();

  /* ======================================================================
   * 2. GALLERY METADATA — Bangla title + description + feature chips
   *    per entry. Titles come from the sample data itself; the
   *    descriptions here are original copy written for this gallery.
   * ==================================================================== */
  var GALLERY = [
    { key: 'promo', desc: 'দোকানের পণ্যের প্রোমো — দাম, অফার আর অর্ডার বোতামসহ ৪ দৃশ্যের বিজ্ঞাপন।', features: ['প্রোডাক্ট অ্যাড', 'অফার দৃশ্য'] },
    { key: 'story', desc: 'টুনটুনের হারানো ছাতা — চরিত্র, সংলাপ আর ভয়েস লাইনসহ মজার ছোট গল্প।', features: ['কার্টুন গল্প', 'সংলাপ'] },
    { key: 'kinetic', desc: 'দ্রুত টেক্সট আর সংখ্যার ঝলক — কাইনেটিক মোশন গ্রাফিক্সের প্রোমো।', features: ['কাইনেটিক টেক্সট', 'মোশন গ্রাফিক্স'] },
    { key: 'kite', desc: 'ঘুড়ি আকাশের পথ ধরে উড়ে যায় — মোশন পাথ দিয়ে যেকোনো জিনিসকে পথে চালান।', features: ['মোশন পাথ', 'স্টিকার'] },
    { key: 'dance', desc: 'সাকিব নাচে, মিম হাসে — নামকরা চরিত্র প্রিসেট আর অ্যানিমেটেড পোজের নমুনা।', features: ['চরিত্র প্রিসেট', 'নাচের পোজ'] },
    { key: 'rain', desc: 'ঝমঝম বৃষ্টির নিচে গল্প — অ্যানিমেটেড আবহাওয়া ইফেক্টসহ গ্রামের দৃশ্য।', features: ['বৃষ্টির ইফেক্ট', 'আবহাওয়া'] },
    { key: 'mosque', desc: 'মসজিদের সন্ধ্যার নামকরা দৃশ্য প্রিসেট — জায়গা, সময়, স্টাইল আর প্রপস এক ক্লিকে।', features: ['দৃশ্য প্রিসেট', 'হাঁটার পোজ'] },
    { key: 'party', desc: 'কেক, বেলুন, উপহার — ২০০+ মোশন আইকন আর বাউন্স-ইন এন্ট্রান্সের নমুনা।', features: ['মোশন আইকন', 'এন্ট্রান্স অ্যানিমেশন'] }
  ];

  function sampleOf(key) {
    var G4 = MC2.gaps4 || {};
    return (G4.samples && G4.samples[key]) || null;
  }
  function totalSeconds(s) {
    var t = 0;
    (s.scenes || []).forEach(function (sc) { t += parseFloat(sc.duration) || 3.4; });
    return Math.round(t * 10) / 10;
  }
  function fmtSec(v) {
    var s = Math.round(v * 10) / 10;
    return toBn(s % 1 === 0 ? String(s) : s.toFixed(1));
  }

  /* Card visual: styled card from the project's own first scene —
   * its bgColor/accentColor gradient + its icon. No external image. */
  function cardHtml(entry) {
    var s = sampleOf(entry.key);
    if (!s) return '';
    var first = (s.scenes && s.scenes[0]) || {};
    var bg = first.bgColor || '#0f172a', ac = first.accentColor || '#eab308';
    var icon = first.icon || '🎬';
    var n = (s.scenes || []).length;
    var chips = entry.features.map(function (f) {
      return '<span class="mc2g14-chip">' + esc(f) + '</span>';
    }).join('');
    return '<button type="button" class="mc2g14-card" data-g14-load="' + esc(entry.key) + '">'
      + '<span class="mc2g14-thumb" style="background:linear-gradient(135deg,' + esc(bg) + ' 0%,' + esc(ac) + ' 160%)">'
      + '<span class="mc2g14-thumb-icon">' + esc(icon) + '</span>'
      + '<span class="mc2g14-thumb-badge">' + toBn(n) + ' দৃশ্য • ' + fmtSec(totalSeconds(s)) + 'সে</span>'
      + '</span>'
      + '<span class="mc2g14-card-body">'
      + '<span class="mc2g14-card-title">' + esc(s.title || entry.key) + '</span>'
      + '<span class="mc2g14-card-desc">' + esc(entry.desc) + '</span>'
      + '<span class="mc2g14-chips">' + chips + '</span>'
      + '<span class="mc2g14-open">খুলুন →</span>'
      + '</span></button>';
  }

  /* ── injected CSS (same pattern as gaps1: one <style> in <head>) ─────── */
  function ensureCss() {
    if (G._cssDone || !document.head) return;
    G._cssDone = true;
    var st = document.createElement('style');
    st.textContent = [
      '.mc2g14-modal{position:fixed;inset:0;z-index:9990;background:rgba(2,6,23,.78);display:flex;align-items:flex-start;justify-content:center;padding:28px 12px;overflow-y:auto}',
      '.mc2g14-modal-card{background:#0f172a;border:1px solid #1e293b;border-radius:14px;max-width:860px;width:100%;padding:18px 18px 14px}',
      '.mc2g14-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}',
      '@media (max-width:640px){.mc2g14-grid{grid-template-columns:1fr}}',
      '.mc2g14-card{display:block;width:100%;text-align:left;background:#111c33;border:1px solid #1e293b;border-radius:12px;overflow:hidden;cursor:pointer;padding:0;font-family:inherit}',
      '.mc2g14-card:hover{border-color:#eab308;box-shadow:0 6px 22px rgba(0,0,0,.45)}',
      '.mc2g14-thumb{position:relative;display:flex;align-items:center;justify-content:center;height:110px}',
      '.mc2g14-thumb-icon{font-size:52px;line-height:1;filter:drop-shadow(0 4px 10px rgba(0,0,0,.45))}',
      '.mc2g14-thumb-badge{position:absolute;right:8px;bottom:8px;background:rgba(2,6,23,.75);color:#f8fafc;font-size:11px;font-weight:700;padding:3px 8px;border-radius:20px}',
      '.mc2g14-card-body{display:flex;flex-direction:column;gap:6px;padding:12px 12px 10px}',
      '.mc2g14-card-title{display:block;font-size:14px;font-weight:800;color:#f8fafc}',
      '.mc2g14-card-desc{display:block;font-size:12px;color:#94a3b8;line-height:1.6}',
      '.mc2g14-chips{display:flex;flex-wrap:wrap;gap:5px}',
      '.mc2g14-chip{background:#1e293b;color:#fde68a;font-size:11px;font-weight:700;padding:2px 8px;border-radius:20px}',
      '.mc2g14-open{display:block;font-size:12px;font-weight:800;color:#38bdf8;margin-top:2px}',
      '.mc2g14-teaser{margin-top:18px;padding:14px;border:1px dashed #334155;border-radius:12px;text-align:center;background:#0f1523}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ======================================================================
   * 3. GALLERY MODAL — one click loads the sample via the existing
   *    gaps4 loadSample flow, then closes the modal.
   * ==================================================================== */
  function openShowcase() {
    ensureCss();
    closeShowcase();
    var ov = document.createElement('div');
    ov.className = 'mc2g14-modal';
    ov.id = 'mc2g14Modal';
    var cards = GALLERY.map(cardHtml).join('');
    ov.innerHTML = '<div class="mc2g14-modal-card">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">'
      + '<div><div style="font-weight:800;font-size:17px;color:#f8fafc">🎬 শোকেস — কী বানানো যায়, দেখে নিন</div>'
      + '<div style="font-size:12px;color:#94a3b8;margin-top:3px;line-height:1.6">যেকোনো একটায় ক্লিক করলেই সেটা স্টুডিওতে খুলবে — নিজের মতো বদলে, চালিয়ে আর এক্সপোর্ট করে দেখুন। সব ফ্রি।</div></div>'
      + '<button type="button" data-g14-close style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer;flex-shrink:0">✕</button>'
      + '</div>'
      + '<div class="mc2g14-grid">' + cards + '</div>'
      + '<div style="text-align:center;margin-top:12px"><button type="button" data-g14-close style="background:transparent;border:none;color:#38bdf8;font-size:13px;cursor:pointer;text-decoration:underline">বন্ধ করুন</button></div>'
      + '</div>';
    ov.addEventListener('click', function (ev) {
      if (ev.target === ov) { closeShowcase(); return; }
      var closeBtn = ev.target && ev.target.closest ? ev.target.closest('[data-g14-close]') : null;
      if (closeBtn) { closeShowcase(); return; }
      var card = ev.target && ev.target.closest ? ev.target.closest('[data-g14-load]') : null;
      if (card) loadEntry(card.getAttribute('data-g14-load'));
    });
    document.body.appendChild(ov);
  }
  function closeShowcase() {
    var old = $('mc2g14Modal');
    if (old) old.remove();
  }
  function loadEntry(key) {
    var G4 = MC2.gaps4 || {};
    if (typeof G4.loadSample !== 'function') { toast('শোকেস খোলা যায়নি', 'নমুনা লোডার পাওয়া যায়নি।'); return; }
    closeShowcase();
    G4.loadSample(key);
  }

  /* ======================================================================
   * ENTRY POINTS (wrappers — always call the original)
   * ==================================================================== */
  function wrap(name, fn) {
    var orig = MC2[name];
    if (typeof orig !== 'function') return;
    MC2[name] = function () { return fn.call(this, orig, arguments); };
  }

  /* Teaser under the fork cards (step 0) + a gallery button on step 1.
   * The fork cards themselves are untouched, so both routes keep working. */
  wrap('renderWizardHtml', function (orig, args) {
    var html = orig.apply(this, args);
    try {
      ensureCss();
      if (MC2.wizardStep === 0) {
        html += '<div class="mc2g14-teaser">'
          + '<div style="font-size:14px;font-weight:800;color:#f8fafc">🎬 শোকেস — আগে দেখে নিন কী বানানো যায়</div>'
          + '<div style="font-size:12px;color:#94a3b8;margin-top:4px;line-height:1.6">মোশন পাথ, নাচের চরিত্র, বৃষ্টি, দৃশ্য প্রিসেট, মোশন আইকন — ৮টি তৈরি উদাহরণ, এক ক্লিকে স্টুডিওতে খুলবে।</div>'
          + '<button type="button" class="mm-opt-btn" data-g14-open style="margin-top:10px;padding:8px 18px">🎬 শোকেস দেখুন</button>'
          + '</div>';
      } else if (MC2.wizardStep === 1) {
        html += '<div class="mc2g4-box" style="margin:14px 0">'
          + '<div class="mc2g4-title">🎬 শোকেস গ্যালারি — Phase 14</div>'
          + '<div class="mc2g4-note">৮টি তৈরি উদাহরণ — মোশন পাথ, অ্যানিমেটেড চরিত্র, বৃষ্টি, দৃশ্য প্রিসেট আর মোশন আইকনসহ। এক ক্লিকে স্টুডিওতে খুলবে।</div>'
          + '<div class="mc2g4-row"><button type="button" class="mm-opt-btn" data-g14-open style="padding:8px 14px">🎬 শোকেস গ্যালারি খুলুন</button></div>'
          + '</div>';
      }
    } catch (e) {}
    return html;
  });

  /* Studio header button next to "← উইজার্ডে ফিরুন" (gaps10 re-binds
   * that button's onclick; this only adds a sibling, never replaces it). */
  wrap('bindStudioEvents', function (orig, args) {
    var r = orig.apply(this, args);
    try {
      ensureCss();
      var back = $('mmBtnBackWizard');
      if (back && back.parentNode && !$('mc2g14StudioBtn')) {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'mc2g14StudioBtn';
        b.textContent = '🎬 শোকেস';
        b.style.cssText = 'background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:700';
        b.onclick = function () { openShowcase(); };
        back.parentNode.insertBefore(b, back.nextSibling);
      }
    } catch (e) {}
    return r;
  });

  /* ── delegated open clicks (fork teaser + step-1 button) ────────────── */
  function bindOnce() {
    if (G._bound) return;
    G._bound = true;
    document.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-g14-open]') : null;
      if (el) openShowcase();
    }, false);
  }
  bindOnce();
  ensureCss();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindOnce(); registerSamples(); });
  } else {
    setTimeout(function () { bindOnce(); registerSamples(); }, 500);
  }

  /* Test / debug API (read-only helpers + version marker). */
  window.MC2Showcase = {
    version: 'gaps14-phase14-p8',
    entries: function () {
      return GALLERY.map(function (e) {
        var s = sampleOf(e.key);
        return { key: e.key, title: s ? s.title : e.key, desc: e.desc, features: e.features.slice(), scenes: s ? (s.scenes || []).length : 0 };
      });
    },
    count: function () { return GALLERY.filter(function (e) { return !!sampleOf(e.key); }).length; },
    openShowcase: openShowcase,
    closeShowcase: closeShowcase,
    loadEntry: loadEntry,
    newSamples: function () { return Object.keys(NEW_SAMPLES); }
  };
  G.entries = GALLERY;
  G.openShowcase = openShowcase;
})();
