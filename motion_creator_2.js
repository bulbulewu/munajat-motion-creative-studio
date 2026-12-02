/**
 * ══════════════════════════════════════════════════════════════════════════
 * MOTION CREATOR 2 ("Magic Motion Studio Pro v2.10")
 * 100% Interactive Scene-Based, Timeline-Driven Motion Graphics Studio
 * ══════════════════════════════════════════════════════════════════════════
 */

(function () {
  'use strict';

  // Canvas roundRect Polyfill for Older Browsers / WebViews
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
      if (!radii) radii = 0;
      if (typeof radii === 'number') radii = [radii, radii, radii, radii];
      const r = Math.min(w / 2, h / 2, radii[0] || 0);
      this.beginPath();
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
      return this;
    };
  }

  // Global Studio Namespace
  window.MagicMotionStudio = window.MotionCreator2 = {
    initialized: false,
    currentView: 'wizard', // 'wizard' or 'studio'
    wizardStep: 1, // 1 or 2
    selectedType: 'motion', // 'motion' or '2.5d'
    selectedGenre: 'cartoon_story', // for 2.5d
    selectedSpeaker: 'narrator',
    selectedRatio: '16:9', // 16:9, 9:16, 1:1, 4:5
    selectedStyleMode: 'claude', // 'claude' or 'custom'
    selectedTemplate: 'keynote',
    durationSeconds: 19,
    activeSceneIndex: 0,
    isPlaying: false,
    playbackTime: 0,
    animFrameId: null,
    audioCtx: null,
    bgmOsc: null,
    bgmGain: null,
    previewAudioTimeout: null,

    // Left Drawer State
    dockTab: 'design', // 'design', 'audio', 'ai'
    designSubTab: 'style', // 'style', 'brand', 'fonts', 'ratio'
    audioSubTab: 'bgm', // 'bgm', 'voice', 'sfx'
    audioCategory: 'all',
    aiTargetScope: 'scene', // 'scene' or 'video'

    // Right Inspector State
    inspectorTab: 'text', // 'text', 'icon', 'layout', 'timing'

    // Default 100% Rich Demo Project (Matches User Images 2 - 9)
    project: {
      title: "নোভা এক্স ওয়ান স্মার্টওয়াচ",
      brand: "Nova",
      brandLogo: "✨",
      aspectRatio: "16:9",
      fps: 30,
      look: "midnight",
      bgmTrack: "Energetic Promo",
      bgmBpm: 115,
      bgmVolume: 50,
      sfxVolume: 60,
      fontFamily: "'Hind Siliguri', sans-serif",
      primaryColor: "#38bdf8",
      accentColor: "#eab308",
      scenes: [
        {
          id: 1,
          duration: 3.4,
          style: "keynote",
          layoutType: "title",
          icon: "⚡",
          iconMotion: "float",
          badge: "পরিচিতি",
          headline: "নোভা [এক্স ওয়ান]",
          subhead: "পরিচয় করিয়ে দিচ্ছি",
          script: "পরিচয় করিয়ে দিচ্ছি, নতুন নোভা এক্স ওয়ান।",
          speaker: "কথক",
          bgColor: "#0f172a",
          accentColor: "#38bdf8",
          textColor: "#f8fafc",
          entranceAnim: "zoom_pop",
          transition: "fade"
        },
        {
          id: 2,
          duration: 2.8,
          style: "paper_cutout",
          layoutType: "offer",
          icon: "🎁",
          iconMotion: "bounce",
          badge: "অফার",
          headline: "[৮৮৮,৯৯৯] টাকা\nলঞ্চ অফার",
          subhead: "সীমিত সময়ের জন্য বিশেষ ছাড়",
          script: "প্রথম ১০০ জনের জন্য বিশেষ ছাড়।",
          speaker: "কথক",
          bgColor: "#fef3c7",
          accentColor: "#d97706",
          textColor: "#1e293b",
          entranceAnim: "slide_up",
          transition: "slide"
        },
        {
          id: 3,
          duration: 4.1,
          style: "paper_cutout",
          layoutType: "list",
          icon: "🔋",
          iconMotion: "shake",
          badge: "ব্যাটারি",
          headline: "[৭ দিন] এক চার্জে",
          subhead: "একবার চার্জ, পুরো সপ্তাহ",
          script: "একবার চার্জ দিলেই চলবে পুরো সপ্তাহ।",
          speaker: "কথক",
          bgColor: "#1e1b4b",
          accentColor: "#e11d48",
          textColor: "#f8fafc",
          entranceAnim: "zoom_pop",
          transition: "wipe",
          listItems: ["সুপার ফাস্ট চার্জিং", "৭ দিন ফুল ব্যাকআপ", "আল্ট্রা পাওয়ার সেভার মোড"]
        },
        {
          id: 4,
          duration: 3.2,
          style: "swiss_index",
          layoutType: "big_type",
          icon: "💧",
          iconMotion: "float",
          badge: "ওয়াটারপ্রুফ",
          headline: "[৫০ মিটার]\nপানির নিচে",
          subhead: "সাঁতার কাটুন নিশ্চিন্তে",
          script: "৫০ মিটার পানির নিচেও শতভাগ সুরক্ষিত।",
          speaker: "কথক",
          bgColor: "#083344",
          accentColor: "#06b6d4",
          textColor: "#ffffff",
          entranceAnim: "mask_reveal",
          transition: "zoom"
        },
        {
          id: 5,
          duration: 3.0,
          style: "keynote",
          layoutType: "metrics",
          icon: "🔥",
          iconMotion: "bounce",
          badge: "রেটিং",
          headline: "[৯৯%] পজিটিভ রিভিউ",
          subhead: "হাজারো সন্তুষ্ট গ্রাহকের পছন্দ",
          script: "হাজারো সন্তুষ্ট গ্রাহকের এক নম্বর পছন্দ।",
          speaker: "কথক",
          bgColor: "#090d16",
          accentColor: "#eab308",
          textColor: "#f8fafc",
          entranceAnim: "pop",
          transition: "fade"
        },
        {
          id: 6,
          duration: 3.5,
          style: "ticker_tape",
          layoutType: "cta",
          icon: "🛒",
          iconMotion: "spin",
          badge: "অর্ডার",
          headline: "[আজই প্রি-অর্ডার] করুন",
          subhead: "সারা দেশে ফ্রি হোম ডেলিভারি",
          script: "দেরি না করে আজই আপনার প্রি-অর্ডার নিশ্চিত করুন।",
          speaker: "কথক",
          bgColor: "#eab308",
          accentColor: "#000000",
          textColor: "#000000",
          entranceAnim: "slide_up",
          transition: "slide"
        }
      ]
    },

    // 10 Visual Templates Library
    templates: [
  {
    "id": "keynote",
    "category": "promo",
    "name": "Keynote Stage",
    "desc": "বড় মঞ্চের মত ইভেন্ট, কালো পর্দা, তীব্র স্পটলাইট আলো",
    "bg": "#0f172a",
    "fg": "#38bdf8",
    "accent": "#eab308",
    "badge": "হিট",
    "renderType": "spotlight"
  },
  {
    "id": "kinetic_poster_qdm1",
    "category": "promo",
    "name": "Kinetic Poster (QDM 1)",
    "desc": "রঙিন poster, ঝলক করে বড় শব্দ, কোণ থেকে বৃত্ত",
    "bg": "#0b0f19",
    "fg": "#facc15",
    "accent": "#ef4444",
    "badge": "সেরা",
    "renderType": "poster"
  },
  {
    "id": "bold_minimal",
    "category": "promo",
    "name": "Bold Minimal",
    "desc": "সাদা ব্যাকগ্রাউন্ডে শক্তিশালী কালো বোল্ড টাইপোগ্রাফি",
    "bg": "#ffffff",
    "fg": "#090d16",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "bold_clean"
  },
  {
    "id": "swiss_grid",
    "category": "promo",
    "name": "Swiss Grid",
    "desc": "সুইস গ্রিড আন্তর্জাতিক লেআউট ও লাল হাইলাইটার",
    "bg": "#f8fafc",
    "fg": "#dc2626",
    "accent": "#000000",
    "badge": "",
    "renderType": "swiss"
  },
  {
    "id": "fast_cut_stomp",
    "category": "promo",
    "name": "Fast Cut Stomp",
    "desc": "অ্যাকশন বীট স্টম্প, দ্রুত টেক্সট ফ্লিপ ও কার্ড কাট",
    "bg": "#000000",
    "fg": "#ffffff",
    "accent": "#22c55e",
    "badge": "ভাইরাল",
    "renderType": "stomp"
  },
  {
    "id": "neon_kinetic",
    "category": "promo",
    "name": "Neon Kinetic",
    "desc": "গাঢ় ব্যাকগ্রাউন্ডে নিয়ন গ্লোয়িং বর্ডার ও টেক্সট ট্র্যাকার",
    "bg": "#09090b",
    "fg": "#a855f7",
    "accent": "#06b6d4",
    "badge": "",
    "renderType": "neon"
  },
  {
    "id": "urban_streetwear",
    "category": "promo",
    "name": "Urban Streetwear",
    "desc": "রাফ স্প্রে গ্রাফিতি ও ওভারসাইজড বোল্ড হেডার",
    "bg": "#18181b",
    "fg": "#fbbf24",
    "accent": "#f97316",
    "badge": "",
    "renderType": "street"
  },
  {
    "id": "ultra_headline",
    "category": "promo",
    "name": "Ultra Bold Headline",
    "desc": "স্ক্রিন জোড়া জাম্বো ফন্ট ও ব্যাকগ্রাউন্ড কন্ট্রাস্ট",
    "bg": "#020617",
    "fg": "#f8fafc",
    "accent": "#3b82f6",
    "badge": "",
    "renderType": "jumbo"
  },
  {
    "id": "typographic_punch",
    "category": "promo",
    "name": "Typographic Punch",
    "desc": "পাঞ্চিন টেক্সট স্কেলিং ও ড্রপ শ্যাডো এক্সপ্লোশন",
    "bg": "#450a0a",
    "fg": "#fecaca",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "punch"
  },
  {
    "id": "flash_sale_banner",
    "category": "promo",
    "name": "Flash Sale Banner",
    "desc": "হলুদ মারকুই স্ট্রাইপ ও ফ্ল্যাশ অফার ব্যাজ",
    "bg": "#facc15",
    "fg": "#000000",
    "accent": "#b91c1c",
    "badge": "হিট",
    "renderType": "sale"
  },
  {
    "id": "dynamic_slash",
    "category": "promo",
    "name": "Dynamic Slash",
    "desc": "তির্যক স্ল্যাশ ট্রানজিশন ও গতিময় লেয়ারিং",
    "bg": "#0c4a6e",
    "fg": "#e0f2fe",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "slash"
  },
  {
    "id": "mega_ticker",
    "category": "promo",
    "name": "Mega Ticker Tape",
    "desc": "চলন্ত রিভার্স মারকুই টেক্সট লুপ ও হাইলাইট বক্স",
    "bg": "#111827",
    "fg": "#facc15",
    "accent": "#ffffff",
    "badge": "",
    "renderType": "ticker"
  },
  {
    "id": "minimal_brutalism",
    "category": "promo",
    "name": "Minimalist Brutalism",
    "desc": "র’ ব্রুটালিস্ট বর্ডার, মনোস্পেস টাইপ ও কড়া বর্ডার",
    "bg": "#fafafa",
    "fg": "#171717",
    "accent": "#2563eb",
    "badge": "",
    "renderType": "brutalist"
  },
  {
    "id": "monospaced_type",
    "category": "promo",
    "name": "Monospaced Cyber",
    "desc": "কোডার মনোস্পেস টার্মিনাল ফন্ট ও ফিক্সড কলাম",
    "bg": "#050505",
    "fg": "#4ade80",
    "accent": "#22c55e",
    "badge": "",
    "renderType": "mono"
  },
  {
    "id": "high_contrast_pop",
    "category": "promo",
    "name": "High Contrast Pop",
    "desc": "সায়ান ও ম্যাজেন্টা আল্ট্রা পপ কালার কন্ট্রাস্ট",
    "bg": "#000000",
    "fg": "#06b6d4",
    "accent": "#ec4899",
    "badge": "",
    "renderType": "pop"
  },
  {
    "id": "action_poster",
    "category": "promo",
    "name": "Action Motion Poster",
    "desc": "সিনেমাটিক মুভি টিজার টাইপ পোস্টার মোশন",
    "bg": "#1c1917",
    "fg": "#fdba74",
    "accent": "#ea580c",
    "badge": "",
    "renderType": "cinema"
  },
  {
    "id": "bold_bauhaus",
    "category": "promo",
    "name": "Bold Bauhaus",
    "desc": "বাউহস জ্যামিতিক শেপস, লাল-হলুদ-নীল ক্লাসিক ডিজাইন",
    "bg": "#fef3c7",
    "fg": "#1e3a8a",
    "accent": "#dc2626",
    "badge": "",
    "renderType": "bauhaus"
  },
  {
    "id": "headline_rush",
    "category": "promo",
    "name": "Headline Rush",
    "desc": "ঝড়ো গতিতে টেক্সট ভেসে ওঠা ও স্ন্যাপ ট্রানজিশন",
    "bg": "#090d16",
    "fg": "#ffffff",
    "accent": "#eab308",
    "badge": "",
    "renderType": "rush"
  },
  {
    "id": "glitch_stomp",
    "category": "promo",
    "name": "Glitch Stomp",
    "desc": "RGB স্প্লিট গ্লিচ ট্রানজিশন ও সাইবার সাউন্ড সিঙ্ক",
    "bg": "#030712",
    "fg": "#38bdf8",
    "accent": "#f43f5e",
    "badge": "",
    "renderType": "glitch"
  },
  {
    "id": "bold_splitter",
    "category": "promo",
    "name": "Bold Splitter",
    "desc": "স্ক্রিন মাঝামাঝি দ্বিখণ্ডিত হয়ে টেক্সট রিভিল",
    "bg": "#1e1b4b",
    "fg": "#c7d2fe",
    "accent": "#818cf8",
    "badge": "",
    "renderType": "split"
  },
  {
    "id": "rhythm_pulse",
    "category": "promo",
    "name": "Rhythm Pulse",
    "desc": "বিটের তালে তালে জুম পালস ও স্কেলিং হেডার",
    "bg": "#18181b",
    "fg": "#f43f5e",
    "accent": "#fb7185",
    "badge": "",
    "renderType": "pulse"
  },
  {
    "id": "dynamic_grid_pop",
    "category": "promo",
    "name": "Dynamic Grid Pop",
    "desc": "৯টি গ্রিড বক্সে টাইপ ও আইকন পপিং অ্যানিমেশন",
    "bg": "#082f49",
    "fg": "#7dd3fc",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "grid"
  },
  {
    "id": "hyper_kinetic",
    "category": "promo",
    "name": "Hyper Kinetic Wave",
    "desc": "ওয়েভি টাইপোগ্রাফি ডিসপ্লে ও ফাস্ট প্যানিং",
    "bg": "#0a0a0a",
    "fg": "#e11d48",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "wave"
  },
  {
    "id": "impact_banner",
    "category": "promo",
    "name": "Impact Banner Hero",
    "desc": "বিজ্ঞাপন হিরো ব্যানার, ডিসকাউন্ট রিবন ও টেক্সট",
    "bg": "#172554",
    "fg": "#93c5fd",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "banner"
  },
  {
    "id": "contrast_clash",
    "category": "promo",
    "name": "Contrast Clash",
    "desc": "ব্ল্যাক অ্যান্ড হোয়াইট ইনভার্ট ফ্লিকার ও ড্রপবক্স",
    "bg": "#000000",
    "fg": "#ffffff",
    "accent": "#eab308",
    "badge": "",
    "renderType": "clash"
  },
  {
    "id": "kinetic_vibe",
    "category": "promo",
    "name": "Kinetic Vibe",
    "desc": "স্মুথ বাউন্স টাইপোগ্রাফি ও মর্ডান পডকাস্ট ভাইব",
    "bg": "#2e1065",
    "fg": "#e9d5ff",
    "accent": "#c084fc",
    "badge": "",
    "renderType": "vibe"
  },
  {
    "id": "stomp_magazine",
    "category": "promo",
    "name": "Stomp Magazine",
    "desc": "ম্যাগাজিন এডিটোরিয়াল টাইটেল কাট ও স্ট্যাম্প",
    "bg": "#fdf4ff",
    "fg": "#701a75",
    "accent": "#d946ef",
    "badge": "",
    "renderType": "mag_stomp"
  },
  {
    "id": "heavy_sans",
    "category": "promo",
    "name": "Heavy Sans Punch",
    "desc": "এক্সট্রা ব্ল্যাক সান্স সেরিফ টাইপ ও সলিড কালার ব্লক",
    "bg": "#042f2e",
    "fg": "#99f6e4",
    "accent": "#2dd4bf",
    "badge": "",
    "renderType": "heavy"
  },
  {
    "id": "split_wordplay",
    "category": "promo",
    "name": "Split Wordplay",
    "desc": "শব্দ ভেঙে শব্দ গড়ার অ্যানিমেশন ও কালার সোয়াইপ",
    "bg": "#31104b",
    "fg": "#f3e8ff",
    "accent": "#f472b6",
    "badge": "",
    "renderType": "wordplay"
  },
  {
    "id": "action_rush_30",
    "category": "promo",
    "name": "Ultra Rush Stomp",
    "desc": "আল্ট্রা হাই-এনার্জি লঞ্চ স্টম্প ও ফ্লিকার পার্টিক্যালস",
    "bg": "#050811",
    "fg": "#eab308",
    "accent": "#38bdf8",
    "badge": "হট",
    "renderType": "rush"
  },
  {
    "id": "saas_clean",
    "category": "saas",
    "name": "SaaS Clean",
    "desc": "পরিচ্ছন্ন অ্যাপ ইন্টারফেস, ব্রাউজার উইন্ডো ও সাবলীল মোশন",
    "bg": "#ffffff",
    "fg": "#1e293b",
    "accent": "#3b82f6",
    "badge": "সেরা",
    "renderType": "browser"
  },
  {
    "id": "dark_product",
    "category": "saas",
    "name": "Dark Product",
    "desc": "ডার্ক মোড প্রোডাক্ট শোকেস, সাবটেল শ্যাডো ও কোন লাইট",
    "bg": "#0b0f19",
    "fg": "#f8fafc",
    "accent": "#6366f1",
    "badge": "হিট",
    "renderType": "dark_prod"
  },
  {
    "id": "glassmorphism",
    "category": "saas",
    "name": "Glassmorphism",
    "desc": "ফ্রস্টেড গ্লাস ব্লার কার্ড, সফট গ্রেডিয়েন্ট ও রিফ্লেকশন",
    "bg": "#1e1b4b",
    "fg": "#ffffff",
    "accent": "#c084fc",
    "badge": "",
    "renderType": "glass"
  },
  {
    "id": "cyber_dashboard",
    "category": "saas",
    "name": "Cyber Dashboard",
    "desc": "অ্যানালিটিক্স গ্রাফ, লাইভ মেট্রিক কাউন্টার ও ড্যাশবোর্ড",
    "bg": "#030712",
    "fg": "#38bdf8",
    "accent": "#22c55e",
    "badge": "",
    "renderType": "dashboard"
  },
  {
    "id": "dev_terminal",
    "category": "saas",
    "name": "Developer Terminal",
    "desc": "কমান্ড প্রম্পট কার্সর ব্লিংক ও কোড হাইলাইটার",
    "bg": "#090d16",
    "fg": "#22c55e",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "terminal"
  },
  {
    "id": "neon_wireframe",
    "category": "saas",
    "name": "Neon Wireframe",
    "desc": "আইসোমেট্রিক 3D গ্রিড ওয়্যারফ্রেম ও সাইবার স্পেস",
    "bg": "#050510",
    "fg": "#a855f7",
    "accent": "#06b6d4",
    "badge": "",
    "renderType": "wireframe"
  },
  {
    "id": "minimal_b2b",
    "category": "saas",
    "name": "Minimalist B2B",
    "desc": "এন্টারপ্রাইজ সফটওয়্যার প্রেজেন্টেশন ও কর্পোরেট ফন্ট",
    "bg": "#f1f5f9",
    "fg": "#0f172a",
    "accent": "#0284c7",
    "badge": "",
    "renderType": "b2b"
  },
  {
    "id": "ai_gradient_glow",
    "category": "saas",
    "name": "AI Gradient Glow",
    "desc": "জেমিনাই/চ্যাটজিপিটি গ্রেডিয়েন্ট অরা গ্লো ও ফ্লোটিং চিপ",
    "bg": "#090d16",
    "fg": "#ffffff",
    "accent": "#ec4899",
    "badge": "ট্রেন্ডিং",
    "renderType": "ai_glow"
  },
  {
    "id": "cloud_modern",
    "category": "saas",
    "name": "Cloud Modern",
    "desc": "ক্লাউড ইনফ্রাস্ট্রাকচার নেটওয়ার্ক নোড ও কানেক্টিভিটি",
    "bg": "#0c1a30",
    "fg": "#93c5fd",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "cloud"
  },
  {
    "id": "metric_growth",
    "category": "saas",
    "name": "Metric Growth",
    "desc": "১০x সেলস গ্রোথ চার্ট, আপওয়ার্ড অ্যারো ও গ্রিন ক্যান্ডেল",
    "bg": "#064e3b",
    "fg": "#a7f3d0",
    "accent": "#34d399",
    "badge": "",
    "renderType": "growth"
  },
  {
    "id": "bento_grid",
    "category": "saas",
    "name": "SaaS Bento Grid",
    "desc": "অ্যাপল স্টাইল বেন্টো গ্রিড লেআউট ও ইন্টারেক্টিভ উইজেট",
    "bg": "#18181b",
    "fg": "#f4f4f5",
    "accent": "#a1a1aa",
    "badge": "সেরা",
    "renderType": "bento"
  },
  {
    "id": "mobile_showcase",
    "category": "saas",
    "name": "Mobile App Showcase",
    "desc": "স্মার্টফোন ফ্রেমের ভেতর স্ক্রিন সোয়াইপ ও ট্যাপ অ্যানিমেশন",
    "bg": "#0f172a",
    "fg": "#e2e8f0",
    "accent": "#818cf8",
    "badge": "",
    "renderType": "mobile"
  },
  {
    "id": "dark_mode_sleek",
    "category": "saas",
    "name": "Dark Mode Sleek",
    "desc": "ম্যাট ব্ল্যাক ফিনিশ, স্লিট টাইপোগ্রাফি ও সফট ড্রপশ্যাডো",
    "bg": "#09090b",
    "fg": "#fafafa",
    "accent": "#eab308",
    "badge": "",
    "renderType": "sleek"
  },
  {
    "id": "deep_blue_enterprise",
    "category": "saas",
    "name": "Deep Blue Enterprise",
    "desc": "গভীর নেভি ব্লু প্রফেশনাল টেক ব্যাকড্রপ ও সিলভার লাইন",
    "bg": "#0f2042",
    "fg": "#e0f2fe",
    "accent": "#60a5fa",
    "badge": "",
    "renderType": "enterprise"
  },
  {
    "id": "gradient_glass",
    "category": "saas",
    "name": "Gradient Glass Stack",
    "desc": "রঙিন গ্রেডিয়েন্ট গ্লাস কার্ড লেয়ারিং ও ডেপথ ওভারলে",
    "bg": "#1e1145",
    "fg": "#f5d0fe",
    "accent": "#e879f9",
    "badge": "",
    "renderType": "glass_stack"
  },
  {
    "id": "quantum_dark",
    "category": "saas",
    "name": "Quantum Dark",
    "desc": "কোয়ান্টাম কম্পিউটিং পার্টিক্যালস ও লেজার স্ক্যানার",
    "bg": "#020617",
    "fg": "#38bdf8",
    "accent": "#818cf8",
    "badge": "",
    "renderType": "quantum"
  },
  {
    "id": "silicon_crisp",
    "category": "saas",
    "name": "Silicon Valley Crisp",
    "desc": "সিলিকন ভ্যালি স্টার্টআপ পিচ ডেকে নিখুঁত মিনিমালিজম",
    "bg": "#f8fafc",
    "fg": "#1e293b",
    "accent": "#2563eb",
    "badge": "",
    "renderType": "silicon"
  },
  {
    "id": "vector_mesh",
    "category": "saas",
    "name": "Vector Mesh Gradient",
    "desc": "অ্যানিমেটেড ভেক্টর মেশ গ্রেডিয়েন্ট ফ্লো ও সিল্কি মোশন",
    "bg": "#2e0249",
    "fg": "#ffd56b",
    "accent": "#ff4c29",
    "badge": "",
    "renderType": "mesh"
  },
  {
    "id": "clean_code",
    "category": "saas",
    "name": "Clean Code Editor",
    "desc": "VS Code স্টাইল সিনট্যাক্স হাইলাইটেড কোড অ্যানিমেশন",
    "bg": "#1e1e1e",
    "fg": "#d4d4d4",
    "accent": "#569cd6",
    "badge": "",
    "renderType": "code"
  },
  {
    "id": "aurora_glow",
    "category": "saas",
    "name": "Aurora SaaS Glow",
    "desc": "নরদার্ন লাইটস অরোরা মোশন ও নরম গ্লোয়িং টেক্সট",
    "bg": "#051923",
    "fg": "#b2f7ef",
    "accent": "#70e000",
    "badge": "",
    "renderType": "aurora"
  },
  {
    "id": "futuristic_hud",
    "category": "saas",
    "name": "Futuristic HUD UI",
    "desc": "সায়েন্স ফিকশন হেডস-আপ ডিসপ্লে ডায়াল ও সেন্সর",
    "bg": "#03071e",
    "fg": "#ffba08",
    "accent": "#00f5d4",
    "badge": "",
    "renderType": "hud"
  },
  {
    "id": "crypto_modern",
    "category": "saas",
    "name": "Crypto & Web3 Modern",
    "desc": "ব্লকচেইন নোড নেটওয়ার্ক ও টোকেন কাউন্টার ডিসপ্লে",
    "bg": "#0d131f",
    "fg": "#38bdf8",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "crypto"
  },
  {
    "id": "data_stream",
    "category": "saas",
    "name": "Data Stream Pipeline",
    "desc": "ডেটা পাইপলাইন ফ্লো, প্রসেসিং বার ও লাইভ অ্যানালিটিক্স",
    "bg": "#0a1128",
    "fg": "#00e8c6",
    "accent": "#1c77c3",
    "badge": "",
    "renderType": "stream"
  },
  {
    "id": "isometric_saas",
    "category": "saas",
    "name": "Clean Isometric SaaS",
    "desc": "আইসোমেট্রিক প্রজেকশন প্ল্যাটফর্ম ও ফ্লোটিং কার্ডস",
    "bg": "#111827",
    "fg": "#f3f4f6",
    "accent": "#6366f1",
    "badge": "",
    "renderType": "iso"
  },
  {
    "id": "fintech_blue",
    "category": "saas",
    "name": "FinTech Blue Chip",
    "desc": "ব্যাংকিং সিকিউরিটি শিল্ড, কার্ড সোয়াইপ ও ট্রানজাকশন",
    "bg": "#0a2540",
    "fg": "#ffffff",
    "accent": "#00d4b2",
    "badge": "",
    "renderType": "fintech"
  },
  {
    "id": "security_shield",
    "category": "saas",
    "name": "Zero Trust Cyber",
    "desc": "সাইবার সিকিউরিটি লক, এনক্রিপশন স্ক্যানার অ্যানিমেশন",
    "bg": "#030b15",
    "fg": "#00f2fe",
    "accent": "#4facfe",
    "badge": "",
    "renderType": "shield"
  },
  {
    "id": "saas_launchpad",
    "category": "saas",
    "name": "SaaS Launchpad Rocket",
    "desc": "প্রোডাক্ট হান্ট শীর্ষ লঞ্চ রকেট অ্যানিমেশন ও স্ট্যাটস",
    "bg": "#0f172a",
    "fg": "#f97316",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "launch"
  },
  {
    "id": "saas_pulse_28",
    "category": "saas",
    "name": "Ultra SaaS Horizon",
    "desc": "সফ্টওয়্যার হরাইজন লাইট ও প্রফেশনাল সিঙ্গল পেজার",
    "bg": "#070b14",
    "fg": "#e2e8f0",
    "accent": "#38bdf8",
    "badge": "হট",
    "renderType": "horizon"
  },
  {
    "id": "synthwave_80s",
    "category": "retro",
    "name": "Synthwave 80s",
    "desc": "রেট্রো নিয়ন সান, পার্পল ওয়্যারফ্রেম গ্রিড ও ৮০ দশকের ড্রাইভ",
    "bg": "#120324",
    "fg": "#ff2a85",
    "accent": "#00ffff",
    "badge": "সেরা",
    "renderType": "synthwave"
  },
  {
    "id": "vaporwave",
    "category": "retro",
    "name": "Vaporwave",
    "desc": "সায়ান ও পিংক ডুওটোন স্প্লিট, গ্রিক ভাস্কর্য ও উইন্ডোজ ৯৫ ভাইব",
    "bg": "#ff71ce",
    "fg": "#01cdfe",
    "accent": "#05ffa1",
    "badge": "হিট",
    "renderType": "vapor"
  },
  {
    "id": "y2k_chrome",
    "category": "retro",
    "name": "Y2K Chrome",
    "desc": "২০০০ সালের মেটালিক ক্রোম লোগো, ব্লার স্টার ও মেটালিক শাইন",
    "bg": "#101321",
    "fg": "#e2e8f0",
    "accent": "#a855f7",
    "badge": "",
    "renderType": "y2k"
  },
  {
    "id": "grunge_90s",
    "category": "retro",
    "name": "90s Grunge Collage",
    "desc": "রাফ জেরক্স টেক্সচার, ছেঁড়া টেপ ও আন্ডারগ্রাউন্ড জিঙ্ক পোস্টার",
    "bg": "#1c1917",
    "fg": "#fafaf9",
    "accent": "#dc2626",
    "badge": "",
    "renderType": "grunge"
  },
  {
    "id": "psychedelic_70s",
    "category": "retro",
    "name": "70s Psychedelic",
    "desc": "ওয়েভি ডিসকো ফন্ট, অরেঞ্জ ও ব্রাউন কার্ভড রেট্রো স্ট্রাইপ",
    "bg": "#451a03",
    "fg": "#fbbf24",
    "accent": "#ea580c",
    "badge": "",
    "renderType": "psyche"
  },
  {
    "id": "vhs_crt",
    "category": "retro",
    "name": "VHS CRT Glitch",
    "desc": "ভিএইচএস টেপ ট্র্যাক এরর, টিভি স্ক্যানলাইন ও প্লে ব্যাজ",
    "bg": "#050505",
    "fg": "#22c55e",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "vhs"
  },
  {
    "id": "retro_cassette",
    "category": "retro",
    "name": "Retro Cassette Mixtape",
    "desc": "অডিও ক্যাসেট ফিতা রোলিং ও ভিন্টেজ স্পিকার বিট",
    "bg": "#18181b",
    "fg": "#facc15",
    "accent": "#f43f5e",
    "badge": "",
    "renderType": "cassette"
  },
  {
    "id": "pixel_arcade",
    "category": "retro",
    "name": "8-Bit Pixel Arcade",
    "desc": "নস্টালজিক রেট্রো গেম পিক্সেল আর্ট ও কয়েন ইনসার্ট টেক্সট",
    "bg": "#030712",
    "fg": "#fbbf24",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "arcade"
  },
  {
    "id": "vintage_newspaper",
    "category": "retro",
    "name": "Vintage Newspaper",
    "desc": "পুরনো সেপিয়া পত্রিকা পাতা, টাইপরাইটার হেডলাইন ও ফ্রেম",
    "bg": "#fef3c7",
    "fg": "#451a03",
    "accent": "#78350f",
    "badge": "",
    "renderType": "news"
  },
  {
    "id": "disco_neon",
    "category": "retro",
    "name": "Disco Neon 70s",
    "desc": "ডিসকো বল রিফ্লেকশন, স্পার্কল লাইট ও ফাঙ্কি টাইপোগ্রাফি",
    "bg": "#2e1065",
    "fg": "#f472b6",
    "accent": "#fde047",
    "badge": "",
    "renderType": "disco"
  },
  {
    "id": "retro_billboard",
    "category": "retro",
    "name": "Retro Billboard",
    "desc": "হাইওয়ের পুরনো নিয়ন সাইনবোর্ড ও সানসেট ব্যাকগ্রাউন্ড",
    "bg": "#1c1917",
    "fg": "#f97316",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "billboard"
  },
  {
    "id": "sepia_nostalgia",
    "category": "retro",
    "name": "Sepia Nostalgia",
    "desc": "ভিন্টেজ ফিল্ম ড্রপ, ডাস্ট ও স্ক্র্যাচ মেমরি ফ্রেম",
    "bg": "#292524",
    "fg": "#fed7aa",
    "accent": "#d97706",
    "badge": "",
    "renderType": "sepia"
  },
  {
    "id": "technicolor_pop",
    "category": "retro",
    "name": "Technicolor 50s",
    "desc": "ক্লাসিক হলিউড গোল্ডেন এজ রঙিন ফিল্ম প্যালেট",
    "bg": "#fffbeb",
    "fg": "#991b1b",
    "accent": "#0284c7",
    "badge": "",
    "renderType": "techni"
  },
  {
    "id": "lofi_chill",
    "category": "retro",
    "name": "Lo-Fi Chill Beats",
    "desc": "লফি স্টাডি রুম, সফট অ্যানিমেটেড উইন্ডো ও রিল্যাক্স ভাইব",
    "bg": "#1e1b4b",
    "fg": "#e0e7ff",
    "accent": "#f472b6",
    "badge": "",
    "renderType": "lofi"
  },
  {
    "id": "cyber_neon_84",
    "category": "retro",
    "name": "Cyber Neon 1984",
    "desc": "ব্লেড রানার স্টাইল রেইনি নিয়ন সাইবার সিটি মোশন",
    "bg": "#0a0a14",
    "fg": "#00f5d4",
    "accent": "#7b2cbf",
    "badge": "",
    "renderType": "cyber84"
  },
  {
    "id": "memphis_80s",
    "category": "retro",
    "name": "Memphis Geometric 80s",
    "desc": "মেমফিস স্টাইল ট্রায়াঙ্গেল, জিগজ্যাগ লাইন ও ব্রাইট পেস্টেল",
    "bg": "#fff1f2",
    "fg": "#be123c",
    "accent": "#0284c7",
    "badge": "",
    "renderType": "memphis"
  },
  {
    "id": "comic_halftone",
    "category": "retro",
    "name": "Retro Comic Halftone",
    "desc": "ভিন্টেজ কমিক বই হাফটোন ডটস, স্পিচ বাবল ও BANG!",
    "bg": "#fef08a",
    "fg": "#dc2626",
    "accent": "#1d4ed8",
    "badge": "",
    "renderType": "comic"
  },
  {
    "id": "travel_poster",
    "category": "retro",
    "name": "Vintage Travel Poster",
    "desc": "ক্লাসিক ইউরোপ ট্রাভেল আর্ট পোস্টার ও ফ্ল্যাট ল্যান্ডস্কেপ",
    "bg": "#ecfeff",
    "fg": "#155e75",
    "accent": "#ea580c",
    "badge": "",
    "renderType": "travel"
  },
  {
    "id": "miami_sunset",
    "category": "retro",
    "name": "Retro Miami Sunset",
    "desc": "পাম গাছ সিলুয়েট, অরেঞ্জ সানসেট ও মায়ামি ভাইস নিয়ন",
    "bg": "#3b0764",
    "fg": "#f43f5e",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "miami"
  },
  {
    "id": "mod_60s",
    "category": "retro",
    "name": "60s Mod Culture",
    "desc": "সুইংগিং সিক্সটিস পপ আর্ট, রাউন্ড ফ্রেম ও অরেঞ্জ সার্কেল",
    "bg": "#ffedd5",
    "fg": "#c2410c",
    "accent": "#0369a1",
    "badge": "",
    "renderType": "mod"
  },
  {
    "id": "polarized_film",
    "category": "retro",
    "name": "Polarized Film Roll",
    "desc": "পোলারয়েড ফটো ফ্রেম, এজিং টোন ও হ্যান্ডরিটেন ডেট",
    "bg": "#18181b",
    "fg": "#f5f5f4",
    "accent": "#eab308",
    "badge": "",
    "renderType": "polar"
  },
  {
    "id": "golden_cinema",
    "category": "retro",
    "name": "Golden Age Cinema",
    "desc": "সাইলেন্ট সিনেমা কাউন্টডাউন টাইমার ৫, ৪, ৩, ২, ১",
    "bg": "#0c0a09",
    "fg": "#d6d3d1",
    "accent": "#fafaf9",
    "badge": "",
    "renderType": "countdown"
  },
  {
    "id": "risograph_print",
    "category": "retro",
    "name": "Risograph Retro Print",
    "desc": "রাইসোগ্রাফ প্রিন্ট টেক্সচার, ডাবল কালার ওভারলে",
    "bg": "#fff7ed",
    "fg": "#ea580c",
    "accent": "#0284c7",
    "badge": "",
    "renderType": "riso"
  },
  {
    "id": "art_deco_1920",
    "category": "retro",
    "name": "Art Deco Great Gatsby",
    "desc": "গ্রেট গ্যাটসবি গোল্ডেন জ্যামিতিক লাক্সারি লাইন আর্ট",
    "bg": "#09090b",
    "fg": "#fbbf24",
    "accent": "#d97706",
    "badge": "",
    "renderType": "deco"
  },
  {
    "id": "groovy_waves",
    "category": "retro",
    "name": "Groovy Retro Waves",
    "desc": "হিপ্পি ওয়েভি ফন্ট, ফ্লাওয়ার পাওয়ার ও ক্লাউড বর্ডার",
    "bg": "#451a03",
    "fg": "#fed7aa",
    "accent": "#f97316",
    "badge": "",
    "renderType": "groovy"
  },
  {
    "id": "stamp_badge_retro",
    "category": "retro",
    "name": "Stamp Badge Vintage",
    "desc": "সার্কুলার সিল ব্যাজ, রাবার স্ট্যাম্প ও স্যাটিস্ফ্যাকশন গ্যারান্টি",
    "bg": "#1e1b4b",
    "fg": "#818cf8",
    "accent": "#facc15",
    "badge": "",
    "renderType": "stamp"
  },
  {
    "id": "paper_cutout",
    "category": "handcrafted",
    "name": "Paper Cutout",
    "desc": "ওয়ার্ম ক্রাফট পেপার ও লাল-সাদা ঢেউয়ের স্তর লেয়ারিং",
    "bg": "#fef3c7",
    "fg": "#e11d48",
    "accent": "#d97706",
    "badge": "সেরা",
    "renderType": "cutout"
  },
  {
    "id": "notebook_sketch",
    "category": "handcrafted",
    "name": "Notebook Sketch",
    "desc": "খাতার দাগটানা পৃষ্ঠা ও ব্লু জেল পেন ড্রয়িং ও স্কেচ",
    "bg": "#f8fafc",
    "fg": "#2563eb",
    "accent": "#dc2626",
    "badge": "হিট",
    "renderType": "notebook"
  },
  {
    "id": "chalkboard",
    "category": "handcrafted",
    "name": "Chalkboard",
    "desc": "সবুজ ব্ল্যাকবোর্ড ও চক টেক্সচার ডাস্ট হ্যান্ডরাইটিং",
    "bg": "#14532d",
    "fg": "#fef08a",
    "accent": "#ffffff",
    "badge": "",
    "renderType": "chalk"
  },
  {
    "id": "watercolor_splash",
    "category": "handcrafted",
    "name": "Watercolor Splash",
    "desc": "পানি রঙের স্প্ল্যাশ ব্লটিং ও আর্ট পেপার টেক্সচার",
    "bg": "#fdf4ff",
    "fg": "#86198f",
    "accent": "#06b6d4",
    "badge": "",
    "renderType": "water"
  },
  {
    "id": "claymation",
    "category": "handcrafted",
    "name": "Claymation Studio",
    "desc": "নরম ক্লে টেক্সচার শেপস, হ্যান্ডমেড ফিঙ্গারপ্রিন্ট ডিটেইল",
    "bg": "#ffedd5",
    "fg": "#9a3412",
    "accent": "#15803d",
    "badge": "",
    "renderType": "clay"
  },
  {
    "id": "scrapbook",
    "category": "handcrafted",
    "name": "Scrapbook Collage",
    "desc": "কাটিং ফটো, পিন, পেপারক্লিপ ও টেপ স্টিকার লেআউট",
    "bg": "#f5f5f4",
    "fg": "#1c1917",
    "accent": "#eab308",
    "badge": "",
    "renderType": "scrap"
  },
  {
    "id": "kids_crayon",
    "category": "handcrafted",
    "name": "Kids Crayon Doodle",
    "desc": "বাচ্চাদের রঙিন মোম রঙে আঁকা হাসিখুশি ক্যারেক্টার ও কার্টুন",
    "bg": "#fffbeb",
    "fg": "#dc2626",
    "accent": "#2563eb",
    "badge": "",
    "renderType": "crayon"
  },
  {
    "id": "blueprint_arch",
    "category": "handcrafted",
    "name": "Architectural Blueprint",
    "desc": "আর্কিটেকচার ব্লুপ্রিন্ট গ্রিড, মেজারমেন্ট রুলার ও হোয়াইট ড্রয়িং",
    "bg": "#172554",
    "fg": "#eff6ff",
    "accent": "#60a5fa",
    "badge": "",
    "renderType": "blueprint"
  },
  {
    "id": "origami_fold",
    "category": "handcrafted",
    "name": "Origami Paper Fold",
    "desc": "জাপানি অরিগামি পেপার ফোল্ডিং অ্যানিমেশন ও শ্যাডো",
    "bg": "#fef2f2",
    "fg": "#991b1b",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "origami"
  },
  {
    "id": "kraft_cardboard",
    "category": "handcrafted",
    "name": "Kraft Cardboard Box",
    "desc": "ব্রাউন প্যাকেজিং কার্টন টেক্সচার ও হ্যান্ড স্ট্যাম্পড লোগো",
    "bg": "#78350f",
    "fg": "#fef3c7",
    "accent": "#000000",
    "badge": "",
    "renderType": "kraft"
  },
  {
    "id": "charcoal_sketch",
    "category": "handcrafted",
    "name": "Charcoal Rough Sketch",
    "desc": "ডার্ক চারকোল স্মাজ ড্রয়িং ও পেন্সিল শেডিং ট্রানজিশন",
    "bg": "#292524",
    "fg": "#f5f5f4",
    "accent": "#a8a29e",
    "badge": "",
    "renderType": "charcoal"
  },
  {
    "id": "woodcut_print",
    "category": "handcrafted",
    "name": "Woodcut Block Print",
    "desc": "ঐতিহ্যবাহী কাঠের খোদাই প্রিন্ট ও ব্ল্যাক ইনক প্রেস",
    "bg": "#fefce8",
    "fg": "#1c1917",
    "accent": "#b91c1c",
    "badge": "",
    "renderType": "woodcut"
  },
  {
    "id": "stamp_ink_seal",
    "category": "handcrafted",
    "name": "Hand Inked Stamp",
    "desc": "অফিসিয়াল ইনক প্যাড স্ট্যাম্প প্রভাব ও অথেনটিক সিল",
    "bg": "#fdf2f8",
    "fg": "#9d174d",
    "accent": "#be185d",
    "badge": "",
    "renderType": "seal"
  },
  {
    "id": "botanical_flora",
    "category": "handcrafted",
    "name": "Botanical Herbarium",
    "desc": "হাতে আঁকা বোটানিক্যাল ফুল, পাতা ও ভেষজ চিত্র",
    "bg": "#f0fdf4",
    "fg": "#14532d",
    "accent": "#84cc16",
    "badge": "",
    "renderType": "botanical"
  },
  {
    "id": "coffee_aesthetic",
    "category": "handcrafted",
    "name": "Coffee Shop Cozy",
    "desc": "ক্যাফে লাতে ফোম, ওয়ার্ম কাপ ও বুক স্টাডি ভাইব",
    "bg": "#3e2723",
    "fg": "#d7ccc8",
    "accent": "#ffb74d",
    "badge": "",
    "renderType": "coffee"
  },
  {
    "id": "torn_paper_edge",
    "category": "handcrafted",
    "name": "Torn Paper Reveal",
    "desc": "কাগজ ছিঁড়ে ভেতর থেকে টেক্সট ও ছবি প্রকাশ পাওয়ার মোশন",
    "bg": "#18181b",
    "fg": "#ffffff",
    "accent": "#eab308",
    "badge": "",
    "renderType": "torn"
  },
  {
    "id": "pastel_chalk",
    "category": "handcrafted",
    "name": "Pastel Soft Chalk",
    "desc": "সফট ডাস্ট প্যাস্টেল কালার স্মাজিং ও ব্লেন্ডিং মোশন",
    "bg": "#f5f3ff",
    "fg": "#5b21b6",
    "accent": "#f43f5e",
    "badge": "",
    "renderType": "pastel"
  },
  {
    "id": "pencil_crosshatch",
    "category": "handcrafted",
    "name": "Pencil Crosshatching",
    "desc": "সূক্ষ্ম পেন্সিল ক্রসহ্যাচিং টেক্সচার ও ড্রয়িং ইন ফিল",
    "bg": "#fafaf9",
    "fg": "#292524",
    "accent": "#0284c7",
    "badge": "",
    "renderType": "pencil"
  },
  {
    "id": "felt_craft",
    "category": "handcrafted",
    "name": "Felt Fabric Craft",
    "desc": "নরম পশমি কাপড় ও সেলাই সুতোর হ্যান্ডক্রাফট স্টাইল",
    "bg": "#fff1f2",
    "fg": "#9f1239",
    "accent": "#f43f5e",
    "badge": "",
    "renderType": "felt"
  },
  {
    "id": "marker_highlight",
    "category": "handcrafted",
    "name": "Highlighter Pen Doodle",
    "desc": "ফ্লুরোসেন্ট ইয়েলো মার্কার স্ট্রোক দিয়ে জরুরি পয়েন্ট দাগানো",
    "bg": "#ffffff",
    "fg": "#0f172a",
    "accent": "#facc15",
    "badge": "",
    "renderType": "marker"
  },
  {
    "id": "stencil_spray",
    "category": "handcrafted",
    "name": "Stencil Spray Paint",
    "desc": "স্টেনসিল কাটআউট দিয়ে স্প্রে পেইন্ট ড্রিপ আর্ট",
    "bg": "#09090b",
    "fg": "#e4e4e7",
    "accent": "#e11d48",
    "badge": "",
    "renderType": "stencil"
  },
  {
    "id": "linen_cloth",
    "category": "handcrafted",
    "name": "Linen Canvas Weave",
    "desc": "অরিজিনাল লিনেন কাপড়ের ক্যানভাস টেক্সচার ও ফ্যাব্রিক",
    "bg": "#fdfbf7",
    "fg": "#3f3f46",
    "accent": "#d97706",
    "badge": "",
    "renderType": "linen"
  },
  {
    "id": "gouache_flat",
    "category": "handcrafted",
    "name": "Gouache Paint Strokes",
    "desc": "থিক গুয়াশ পেইন্ট ব্রাশ ও ম্যাট কালার ব্লকস",
    "bg": "#fff7ed",
    "fg": "#9a3412",
    "accent": "#0284c7",
    "badge": "",
    "renderType": "gouache"
  },
  {
    "id": "wax_seal",
    "category": "handcrafted",
    "name": "Royal Wax Seal Letter",
    "desc": "লাল মোমের সিল মোহর ড্রপ ও ইনভিটেশন লেটার স্ক্রোল",
    "bg": "#450a0a",
    "fg": "#fef2f2",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "wax"
  },
  {
    "id": "stitched_thread",
    "category": "handcrafted",
    "name": "Embroidered Stitch",
    "desc": "হস্তশিল্প নকশিকাঁথা স্টিচিং মোশন ও বর্ডার",
    "bg": "#042f2e",
    "fg": "#ccfbf1",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "stitch"
  },
  {
    "id": "character_25d_v2",
    "category": "handcrafted",
    "name": "2.5D Animated Story",
    "desc": "কথা বলা অ্যানিমেটেড চরিত্র, পলক ফেলা ও প্রাণবন্ত এক্সপ্রেশন",
    "bg": "#fef2f2",
    "fg": "#dc2626",
    "accent": "#38bdf8",
    "badge": "হট",
    "renderType": "character"
  },
  {
    "id": "luxury_gold",
    "category": "elegant",
    "name": "Luxury Gold",
    "desc": "কালো ব্যাকগ্রাউন্ডে শিমারিং গোল্ড ডাস্ট ও লাক্সারি টেক্সট",
    "bg": "#09090b",
    "fg": "#fbbf24",
    "accent": "#f59e0b",
    "badge": "সেরা",
    "renderType": "gold"
  },
  {
    "id": "clean_white",
    "category": "elegant",
    "name": "Clean White",
    "desc": "মিনিমাল পিওর হোয়াইট এডিটোরিয়াল স্পেস ও ডিপ ব্ল্যাক টাইপ",
    "bg": "#ffffff",
    "fg": "#09090b",
    "accent": "#71717a",
    "badge": "হিট",
    "renderType": "white"
  },
  {
    "id": "elegant_cream",
    "category": "elegant",
    "name": "Elegant Cream",
    "desc": "ওয়ার্ম ক্রিম ব্যাকগ্রাউন্ড ও সরু ক্লাসিক সেরিফ বর্ডার",
    "bg": "#faf6f0",
    "fg": "#2b231d",
    "accent": "#a16207",
    "badge": "",
    "renderType": "cream"
  },
  {
    "id": "minimal_serif",
    "category": "elegant",
    "name": "Minimal Serif Vogue",
    "desc": "ভোগ ম্যাগাজিন টাইটেল স্টাইল ও হাই-এন্ড এলিগ্যান্স",
    "bg": "#18181b",
    "fg": "#fafafa",
    "accent": "#e4e4e7",
    "badge": "",
    "renderType": "vogue"
  },
  {
    "id": "marble_chic",
    "category": "elegant",
    "name": "Marble Chic & Gold",
    "desc": "হোয়াইট মার্বেল টেক্সচার ও মেটালিক গোল্ডেন ফ্রেম লাইন",
    "bg": "#f8fafc",
    "fg": "#0f172a",
    "accent": "#d97706",
    "badge": "",
    "renderType": "marble"
  },
  {
    "id": "velvet_midnight",
    "category": "elegant",
    "name": "Velvet Midnight Royal",
    "desc": "রাজকীয় গাঢ় নীল ভেলভেট ফ্যাব্রিক ও গোল্ডেন গ্লো",
    "bg": "#030712",
    "fg": "#fef08a",
    "accent": "#eab308",
    "badge": "",
    "renderType": "velvet"
  },
  {
    "id": "rose_gold",
    "category": "elegant",
    "name": "Rose Gold Metallic",
    "desc": "রোজ গোল্ড মেটালিক শাইন ও প্যাস্টেল ব্লাশ ব্যাকড্রপ",
    "bg": "#fff1f2",
    "fg": "#881337",
    "accent": "#fb7185",
    "badge": "",
    "renderType": "rosegold"
  },
  {
    "id": "arch_gallery",
    "category": "elegant",
    "name": "Architectural Gallery",
    "desc": "মডার্ন আর্ট মিউজিয়াম ফ্রেম ও এস্থেটিক হোয়াইট স্পেস",
    "bg": "#f4f4f5",
    "fg": "#18181b",
    "accent": "#52525b",
    "badge": "",
    "renderType": "gallery"
  },
  {
    "id": "parisian_couture",
    "category": "elegant",
    "name": "Parisian Haute Couture",
    "desc": "প্যারিস ফ্যাশন উইক ক্যালিগ্রাফিক লোগো ও স্লাইড কাট",
    "bg": "#000000",
    "fg": "#ffffff",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "paris"
  },
  {
    "id": "obsidian_stealth",
    "category": "elegant",
    "name": "Obsidian Stealth Luxury",
    "desc": "ম্যাট অবসিডিয়ান গ্লাস ও ব্ল্যাক-অন-ব্ল্যাক টেক্সচার",
    "bg": "#0a0a0c",
    "fg": "#e5e7eb",
    "accent": "#9ca3af",
    "badge": "",
    "renderType": "obsidian"
  },
  {
    "id": "pearl_lustre",
    "category": "elegant",
    "name": "Pearl Lustre Shimmer",
    "desc": "মুক্তার মতো মুক্ত শুভ্র রিফ্লেকশন ও সফট গ্লোয়িং বর্ডার",
    "bg": "#fdfbfb",
    "fg": "#334155",
    "accent": "#94a3b8",
    "badge": "",
    "renderType": "pearl"
  },
  {
    "id": "emerald_gold",
    "category": "elegant",
    "name": "Deep Emerald & Gold",
    "desc": "পান্না সবুজ ব্যাকড্রপ ও প্রাচীন রাজকীয় সোনালী অলংকরণ",
    "bg": "#022c22",
    "fg": "#fef08a",
    "accent": "#eab308",
    "badge": "",
    "renderType": "emerald"
  },
  {
    "id": "champagne_sparkle",
    "category": "elegant",
    "name": "Champagne Sparkle",
    "desc": "শ্যাম্পেন গ্লাস বাবলস, গোল্ড ফ্লেক ও স্পার্কলিং পার্টিকেলস",
    "bg": "#1c1917",
    "fg": "#fde68a",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "champagne"
  },
  {
    "id": "monochrome_high",
    "category": "elegant",
    "name": "Monochrome High Fashion",
    "desc": "বিশুদ্ধ ব্ল্যাক অ্যান্ড হোয়াইট হাই-ফ্যাশন স্টাইলিশ মোশন",
    "bg": "#000000",
    "fg": "#ffffff",
    "accent": "#ffffff",
    "badge": "",
    "renderType": "mono_high"
  },
  {
    "id": "classic_monogram",
    "category": "elegant",
    "name": "Classic Monogram Crest",
    "desc": "ব্র্যান্ড মনোগ্রাম ক্রেস্ট ও সিগনেচার স্ট্যাম্প মোশন",
    "bg": "#0f172a",
    "fg": "#cbd5e1",
    "accent": "#eab308",
    "badge": "",
    "renderType": "monogram"
  },
  {
    "id": "silk_ribbon",
    "category": "elegant",
    "name": "Flowing Silk Ribbon",
    "desc": "বাতাসে ওড়া রেশমি রিবন কার্ভ ও আলট্রা স্মুথ ফ্লোট",
    "bg": "#18181b",
    "fg": "#f43f5e",
    "accent": "#fbcfe8",
    "badge": "",
    "renderType": "silk"
  },
  {
    "id": "ivory_clean",
    "category": "elegant",
    "name": "Ivory Minimalist Quiet",
    "desc": "আইভরি সাদা সফট ব্যাকড্রপ ও নিঃশব্দ লাক্সারি ভাব",
    "bg": "#fbfaf8",
    "fg": "#1c1917",
    "accent": "#78716c",
    "badge": "",
    "renderType": "ivory"
  },
  {
    "id": "royal_sapphire",
    "category": "elegant",
    "name": "Royal Sapphire Gem",
    "desc": "নীলমণি নীল ক্রিস্টাল কাটিং ও ডায়মন্ড রিফ্লেকশন",
    "bg": "#081a3e",
    "fg": "#e0e7ff",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "sapphire"
  },
  {
    "id": "bokeh_glow",
    "category": "elegant",
    "name": "Golden Glow Bokeh",
    "desc": "সোনালী বোকেহ লাইটস ও নরম ফোকাস ব্লার ব্যাকগ্রাউন্ড",
    "bg": "#1c1306",
    "fg": "#fef3c7",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "bokeh"
  },
  {
    "id": "fineline_elegance",
    "category": "elegant",
    "name": "Fine Line Minimal Art",
    "desc": "এক টানের সূক্ষ্ম সোনালী লাইন আর্ট ও সেরিফ কোটস",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "fineline"
  },
  {
    "id": "platinum_sleek",
    "category": "elegant",
    "name": "Platinum Sleek Metal",
    "desc": "প্লাটিনাম মেটালিক ব্রাশড অ্যালুমিনিয়াম ফিনিশ ও শাইন",
    "bg": "#18181b",
    "fg": "#f4f4f5",
    "accent": "#d4d4d8",
    "badge": "",
    "renderType": "platinum"
  },
  {
    "id": "magazine_cover",
    "category": "elegant",
    "name": "Editorial Magazine Cover",
    "desc": "টাইম/ফোর্বস কভার ফ্রেম ও ক্যারেক্টার পোর্ট্রেট স্টোরি",
    "bg": "#111827",
    "fg": "#fbbf24",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "mag_cover"
  },
  {
    "id": "diamond_shimmer",
    "category": "elegant",
    "name": "Diamond Shimmer Luxury",
    "desc": "হীরা কাটা আলোর বিচ্ছুরণ ও প্রিমিয়াম প্রডাক্ট শোকেস",
    "bg": "#05070f",
    "fg": "#ffffff",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "diamond"
  },
  {
    "id": "nordic_light",
    "category": "elegant",
    "name": "Nordic Scandinavian Light",
    "desc": "স্ক্যান্ডিনেভিয়ান লাইট উড, প্যাস্টেল পেপার ও ন্যাচারাল সানলাইট",
    "bg": "#faf8f5",
    "fg": "#292524",
    "accent": "#0d9488",
    "badge": "",
    "renderType": "nordic"
  },
  {
    "id": "quiet_luxury",
    "category": "elegant",
    "name": "Quiet Luxury Signature",
    "desc": "শান্ত স্নিগ্ধ মিনিমালিজম, আভিজাত্য ও পাওয়ারফুল মেসেজিং",
    "bg": "#171717",
    "fg": "#f5f5f5",
    "accent": "#a3a3a3",
    "badge": "",
    "renderType": "quiet"
  },
  {
    "id": "timeless_classic_26",
    "category": "elegant",
    "name": "Timeless Heritage Classic",
    "desc": "শতবর্ষী হেরিটেজ ব্র্যান্ড লুক ও সোনালী সিলমোহর",
    "bg": "#1a1008",
    "fg": "#fef3c7",
    "accent": "#d97706",
    "badge": "হট",
    "renderType": "heritage"
  },
  {
    "id": "split_screen_hook",
    "category": "social",
    "name": "Split Screen Hook",
    "desc": "উপরে প্রশ্ন নিচে সমাধান, ভাইরাল টিকটক স্প্লিট স্ক্রিন",
    "bg": "#090d16",
    "fg": "#ffffff",
    "accent": "#eab308",
    "badge": "সেরা",
    "renderType": "split_hook"
  },
  {
    "id": "countdown_drop",
    "category": "social",
    "name": "Viral Countdown Drop",
    "desc": "৩ সেকেন্ড টাইমার ড্রপ, এনার্জেটিক সাউন্ড ও রিভিল",
    "bg": "#000000",
    "fg": "#ef4444",
    "accent": "#facc15",
    "badge": "হিট",
    "renderType": "countdown"
  },
  {
    "id": "ticker_tape_yellow",
    "category": "social",
    "name": "Ticker Tape Yellow",
    "desc": "হলুদ ফিতা মারকুই ও ব্রেকিং নিউজ সোশ্যাল অ্যালার্ট",
    "bg": "#facc15",
    "fg": "#000000",
    "accent": "#dc2626",
    "badge": "",
    "renderType": "ticker"
  },
  {
    "id": "sticker_bomb",
    "category": "social",
    "name": "Sticker Bomb Pop",
    "desc": "সোশ্যাল স্টিকার্স, ইমোজি ও রঙিন পপআপ ব্যাজেস",
    "bg": "#18181b",
    "fg": "#f43f5e",
    "accent": "#fde047",
    "badge": "",
    "renderType": "sticker"
  },
  {
    "id": "brutalist_reel",
    "category": "social",
    "name": "Brutalist TikTok Reel",
    "desc": "কালো বর্ডার, হলুদ হাইলাইট বক্স ও বড় ফন্ট হুক",
    "bg": "#ffffff",
    "fg": "#000000",
    "accent": "#facc15",
    "badge": "",
    "renderType": "brutalist"
  },
  {
    "id": "glitch_pop_short",
    "category": "social",
    "name": "Glitch Pop Shorts",
    "desc": "সাইবার গ্লিচ এফেক্ট, ফাস্ট ভিউয়ার রিটেনশন হুক",
    "bg": "#050505",
    "fg": "#06b6d4",
    "accent": "#ec4899",
    "badge": "",
    "renderType": "glitch"
  },
  {
    "id": "emoji_explode",
    "category": "social",
    "name": "Emoji Explosion",
    "desc": "স্ক্রিন জোড়া রিএকশন ইমোজি স্প্ল্যাশ ও লাইক বাটন",
    "bg": "#1e1b4b",
    "fg": "#fef08a",
    "accent": "#f43f5e",
    "badge": "",
    "renderType": "emoji"
  },
  {
    "id": "podcast_wave",
    "category": "social",
    "name": "Podcast Audio Wave",
    "desc": "অডিও স্পেকট্রাম ওয়েভফর্ম ও সাবটাইটেল হাইলাইটার",
    "bg": "#0f172a",
    "fg": "#38bdf8",
    "accent": "#a855f7",
    "badge": "",
    "renderType": "podcast"
  },
  {
    "id": "yt_shorts_glow",
    "category": "social",
    "name": "YouTube Shorts Glow",
    "desc": "শর্টস ডার্ক ব্যাকগ্রাউন্ড ও নিয়ন টেক্সট ট্র্যাকিং",
    "bg": "#0a0a0a",
    "fg": "#ffffff",
    "accent": "#ff0000",
    "badge": "",
    "renderType": "shorts"
  },
  {
    "id": "quick_tip",
    "category": "social",
    "name": "Quick Tip 30 Sec",
    "desc": "১ মিনিটে ১টি টেক টিপস, স্টেপ বাই স্টেপ বক্স",
    "bg": "#042f2e",
    "fg": "#5eead4",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "tip"
  },
  {
    "id": "viral_hook_drop",
    "category": "social",
    "name": "Viral Hook Drop",
    "desc": "প্রথম ৩ সেকেন্ডের স্ট্রং ভিজ্যুয়াল হুক ও অ্যাটেনশন গ্র্যাবার",
    "bg": "#1c1917",
    "fg": "#fbbf24",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "hook"
  },
  {
    "id": "before_after_flip",
    "category": "social",
    "name": "Before & After Flip",
    "desc": "বিফোর ভার্সেস আফটার স্প্লিট সোয়াইপ কার্ড",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#22c55e",
    "badge": "",
    "renderType": "before_after"
  },
  {
    "id": "quiz_poll_card",
    "category": "social",
    "name": "Quiz & Poll Interactive",
    "desc": "সোশ্যাল মিডিয়া কুইজ বাটন ও রাইট অ্যান্সার গ্রিন গ্লো",
    "bg": "#1e1b4b",
    "fg": "#e0e7ff",
    "accent": "#10b981",
    "badge": "",
    "renderType": "poll"
  },
  {
    "id": "quote_of_day",
    "category": "social",
    "name": "Quote of the Day",
    "desc": "দৈনিক মোটিভেশনাল উক্তি ও সিনেমাটিক ব্যাকগ্রাউন্ড",
    "bg": "#18181b",
    "fg": "#facc15",
    "accent": "#ffffff",
    "badge": "",
    "renderType": "quote"
  },
  {
    "id": "trend_alert_red",
    "category": "social",
    "name": "Trend Alert Red",
    "desc": "ব্রেকিং নিউজ সাইরেন, রেড অ্যালার্ট ফ্ল্যাশ ও ব্যাজ",
    "bg": "#450a0a",
    "fg": "#fecaca",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "alert"
  },
  {
    "id": "unboxing_reveal",
    "category": "social",
    "name": "Unboxing Product Reveal",
    "desc": "প্যাকেজ ওপেনিং ও ফার্স্ট লুক প্রোডাক্ট কার্ড মোশন",
    "bg": "#090d16",
    "fg": "#38bdf8",
    "accent": "#eab308",
    "badge": "",
    "renderType": "unbox"
  },
  {
    "id": "ugc_creator_frame",
    "category": "social",
    "name": "UGC Creator Frame",
    "desc": "ইউজার জেনারেটেড ভিডিও টেস্টামনি ফ্রেম ও স্টার রেটিং",
    "bg": "#ffffff",
    "fg": "#1e293b",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "ugc"
  },
  {
    "id": "micro_vlog_frame",
    "category": "social",
    "name": "Micro Vlog Daily Story",
    "desc": "টাইমস্ট্যাম্প, ব্যাটারি ও লোকেশন স্টিকার সহ মিনি ভ্লগ",
    "bg": "#18181b",
    "fg": "#fafafa",
    "accent": "#a855f7",
    "badge": "",
    "renderType": "vlog"
  },
  {
    "id": "fast_review_pill",
    "category": "social",
    "name": "Fast Review Pros & Cons",
    "desc": "সুবিধা বনাম অসুবিধা টিক ও ক্রস আইকন স্পিড কাট",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#22c55e",
    "badge": "",
    "renderType": "review"
  },
  {
    "id": "comment_reaction",
    "category": "social",
    "name": "Comment Reaction Box",
    "desc": "ভাইরাল কমেন্ট স্ক্রিনশট ও অ্যানিমেটেড রিপ্লাই বাবল",
    "bg": "#1e293b",
    "fg": "#ffffff",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "comment"
  },
  {
    "id": "swipe_up_arrow",
    "category": "social",
    "name": "Swipe Up Call to Action",
    "desc": "অ্যানিমেটেড সোয়াইপ আপ অ্যারো ও লিংক ইন বায়ো প্রমো",
    "bg": "#020617",
    "fg": "#facc15",
    "accent": "#f43f5e",
    "badge": "",
    "renderType": "swipe"
  },
  {
    "id": "top_5_listicle",
    "category": "social",
    "name": "Top 5 Listicle Ranking",
    "desc": "৫টি সেরা টপিক নাম্বারিং কাউন্টডাউন ১ থেকে ৫",
    "bg": "#083344",
    "fg": "#ecfeff",
    "accent": "#06b6d4",
    "badge": "",
    "renderType": "top5"
  },
  {
    "id": "social_burst_pop",
    "category": "social",
    "name": "Neon Burst Story",
    "desc": "রঙিন আতশবাজি ব্রাস্ট ও এনার্জেটিক কনগ্র্যাচুলেশন",
    "bg": "#2e1065",
    "fg": "#fde047",
    "accent": "#ec4899",
    "badge": "",
    "renderType": "burst"
  },
  {
    "id": "kinetic_captions",
    "category": "social",
    "name": "Kinetic Word By Word",
    "desc": "মুখে বলার সাথে সাথে প্রতিটি শব্দ লাফিয়ে ওঠার ক্যাপশন",
    "bg": "#000000",
    "fg": "#ffffff",
    "accent": "#eab308",
    "badge": "",
    "renderType": "word_by_word"
  },
  {
    "id": "sub_counter_live",
    "category": "social",
    "name": "Follower Counter Ticker",
    "desc": "লাইভ সাবস্ক্রাইবার বা ফলোয়ার সংখ্যা দ্রুত বাড়ার মোশন",
    "bg": "#0a0a0a",
    "fg": "#ef4444",
    "accent": "#ffffff",
    "badge": "",
    "renderType": "follower"
  },
  {
    "id": "viral_hook_26",
    "category": "social",
    "name": "Mega Hook Viral Drop",
    "desc": "সোশ্যাল মিডিয়া স্ক্রোল স্টপিং থাম্বনেইল মোশন",
    "bg": "#060913",
    "fg": "#facc15",
    "accent": "#38bdf8",
    "badge": "হট",
    "renderType": "megahook"
  },
  {
    "id": "whiteboard_marker",
    "category": "explainer",
    "name": "Whiteboard Marker",
    "desc": "সাদা বোর্ডে কালো মার্কার দিয়ে হাত দিয়ে আঁকার অ্যানিমেশন",
    "bg": "#ffffff",
    "fg": "#1e293b",
    "accent": "#2563eb",
    "badge": "সেরা",
    "renderType": "whiteboard"
  },
  {
    "id": "flat_vector_corp",
    "category": "explainer",
    "name": "Flat Vector Corporate",
    "desc": "ক্লিন কর্পোরেট ফ্ল্যাট ডিজাইন ও ইনফোগ্রাফিক চার্টস",
    "bg": "#f8fafc",
    "fg": "#0f172a",
    "accent": "#0284c7",
    "badge": "হিট",
    "renderType": "flat_corp"
  },
  {
    "id": "isometric_biz",
    "category": "explainer",
    "name": "2.5D Isometric Business",
    "desc": "আইসোমেট্রিক অফিস রুম, ল্যাপটপ ও টিম ওয়ার্কস্পেস",
    "bg": "#0f172a",
    "fg": "#e2e8f0",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "iso_biz"
  },
  {
    "id": "character_narrative",
    "category": "explainer",
    "name": "Character Narrative Story",
    "desc": "সমস্যা ও সমাধানের গল্পে চরিত্র ভিত্তিক বর্ণনামূলক অ্যানিমেশন",
    "bg": "#fff7ed",
    "fg": "#431407",
    "accent": "#ea580c",
    "badge": "",
    "renderType": "narrative"
  },
  {
    "id": "step_roadmap",
    "category": "explainer",
    "name": "Step by Step Roadmap",
    "desc": "১ম, ২য়, ৩য় ধাপের প্রজেক্ট রোডম্যাপ ও অগ্রগতি লাইন",
    "bg": "#1e1b4b",
    "fg": "#e0e7ff",
    "accent": "#818cf8",
    "badge": "",
    "renderType": "roadmap"
  },
  {
    "id": "metric_counter_viz",
    "category": "explainer",
    "name": "Animated Metric Counter",
    "desc": "০ থেকে ১ মিলিয়নে লাইভ নম্বর বাড়ার অ্যানিমেশন",
    "bg": "#042f2e",
    "fg": "#99f6e4",
    "accent": "#2dd4bf",
    "badge": "",
    "renderType": "metric"
  },
  {
    "id": "comparison_matrix",
    "category": "explainer",
    "name": "Comparison Matrix Table",
    "desc": "আগে কেমন ছিল বনাম এখন কেমন কম্প্যারিজন বক্স",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "matrix"
  },
  {
    "id": "pie_bar_viz",
    "category": "explainer",
    "name": "Pie & Bar Data Visualizer",
    "desc": "পাই চার্ট ও গ্রোথ বার চার্ট ফিল আপ মোশন",
    "bg": "#18181b",
    "fg": "#f4f4f5",
    "accent": "#a855f7",
    "badge": "",
    "renderType": "pie"
  },
  {
    "id": "client_testimonial",
    "category": "explainer",
    "name": "Client Testimonial Pill",
    "desc": "গ্রাহকের রিভিউ কোটেশন ও ৫ স্টার ভেরিফাইড ব্যাজ",
    "bg": "#f1f5f9",
    "fg": "#1e293b",
    "accent": "#eab308",
    "badge": "",
    "renderType": "testi"
  },
  {
    "id": "case_study_clean",
    "category": "explainer",
    "name": "Case Study Clean Brief",
    "desc": "কেস স্টাডি প্রব্লেম, স্ট্র্যাটেজি ও সলিউশন সামারি",
    "bg": "#ffffff",
    "fg": "#0f172a",
    "accent": "#16a34a",
    "badge": "",
    "renderType": "casestudy"
  },
  {
    "id": "financial_report",
    "category": "explainer",
    "name": "Financial Annual Report",
    "desc": "বাৎসরিক বাজেট ও রেভিনিউ প্রবৃদ্ধি ড্যাশবোর্ড মোশন",
    "bg": "#0b1329",
    "fg": "#dbeafe",
    "accent": "#3b82f6",
    "badge": "",
    "renderType": "finance"
  },
  {
    "id": "edu_blackboard",
    "category": "explainer",
    "name": "Educational Chalkboard",
    "desc": "অনলাইন শিক্ষক ও ক্লাসরুমের অংক বা ফর্মুলা লার্নিং",
    "bg": "#14532d",
    "fg": "#fef08a",
    "accent": "#86efac",
    "badge": "",
    "renderType": "edu"
  },
  {
    "id": "medical_health",
    "category": "explainer",
    "name": "Medical & Healthcare Clean",
    "desc": "ডাক্তারি সেবা, হেলথ কেয়ার ও ক্লিনিক্যাল ক্রস আইকন",
    "bg": "#f0fdfa",
    "fg": "#134e4a",
    "accent": "#0d9488",
    "badge": "",
    "renderType": "med"
  },
  {
    "id": "real_estate_show",
    "category": "explainer",
    "name": "Real Estate Modern Space",
    "desc": "ফ্ল্যাট ও প্লট বিক্রির আর্কিটেকচার ফিচার ও লোকেশন ম্যাপ",
    "bg": "#1c1917",
    "fg": "#f5f5f4",
    "accent": "#d97706",
    "badge": "",
    "renderType": "realestate"
  },
  {
    "id": "job_hiring_alert",
    "category": "explainer",
    "name": "Job Hiring Opportunity",
    "desc": "কোম্পানিতে নিয়োগ বিজ্ঞপ্তি, পজিশন ও অ্যাপ্লাই বাটন",
    "bg": "#1e3a8a",
    "fg": "#eff6ff",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "job"
  },
  {
    "id": "startup_pitch_deck",
    "category": "explainer",
    "name": "Startup Pitch Deck Slides",
    "desc": "ইনভেস্টর পিচ ডেক স্লাইড ট্রানজিশন ও ভিশন মোশন",
    "bg": "#090d16",
    "fg": "#f8fafc",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "pitch"
  },
  {
    "id": "timeline_milestones",
    "category": "explainer",
    "name": "Timeline Milestones Story",
    "desc": "কোম্পানির ইতিহাস ও ঐতিহাসিক মাইলফলক অ্যানিমেশন",
    "bg": "#082f49",
    "fg": "#e0f2fe",
    "accent": "#0ea5e9",
    "badge": "",
    "renderType": "timeline"
  },
  {
    "id": "flowchart_logic",
    "category": "explainer",
    "name": "Flowchart Logic System",
    "desc": "অ্যালগরিদম ফ্লোচার্ট সংযোগ ও ডিসিশন বক্স অ্যানিমেশন",
    "bg": "#18181b",
    "fg": "#e4e4e7",
    "accent": "#22c55e",
    "badge": "",
    "renderType": "flow"
  },
  {
    "id": "knowledge_capsule",
    "category": "explainer",
    "name": "Knowledge Capsule Facts",
    "desc": "আপনি কি জানেন? শিক্ষণীয় মজার তথ্য ও অ্যানিমেশন",
    "bg": "#312e81",
    "fg": "#e0e7ff",
    "accent": "#a5b4fc",
    "badge": "",
    "renderType": "capsule"
  },
  {
    "id": "problem_solution",
    "category": "explainer",
    "name": "Problem & Solution Split",
    "desc": "সমস্যা দিয়ে শুরু ও জাদুকরী সমাধান পাওয়ার অ্যানিমেশন",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#10b981",
    "badge": "",
    "renderType": "probsol"
  },
  {
    "id": "feature_breakdown",
    "category": "explainer",
    "name": "Feature Breakdown 1-2-3",
    "desc": "প্রোডাক্টের প্রতিটি ফিচারের নিখুঁত অ্যারো ও ডেসক্রিপশন",
    "bg": "#111827",
    "fg": "#f3f4f6",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "feature"
  },
  {
    "id": "faq_accordion_viz",
    "category": "explainer",
    "name": "FAQ Question & Answer",
    "desc": "সচরাচর জিজ্ঞাসিত প্রশ্ন ও উত্তরের ড্রপডাউন মোশন",
    "bg": "#ffffff",
    "fg": "#1e293b",
    "accent": "#6366f1",
    "badge": "",
    "renderType": "faq"
  },
  {
    "id": "training_module",
    "category": "explainer",
    "name": "Training Module Course",
    "desc": "অনলাইন কোর্স লেকচার ফ্রেম ও লার্নিং সার্টিফিকেট",
    "bg": "#0c4a6e",
    "fg": "#f0f9ff",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "train"
  },
  {
    "id": "exec_brief_corp",
    "category": "explainer",
    "name": "Executive Brief Corporate",
    "desc": "সিইও ও বোর্ড মিটিং এক্সিকিউটিভ প্রেজেন্টেশন লুক",
    "bg": "#020617",
    "fg": "#f8fafc",
    "accent": "#94a3b8",
    "badge": "",
    "renderType": "exec"
  },
  {
    "id": "security_trust_seal",
    "category": "explainer",
    "name": "Trust & Certified Shield",
    "desc": "১০০% বিশ্বস্ততা ও মানসম্মত সেবার অফিশিয়াল ব্যাজ",
    "bg": "#052e16",
    "fg": "#bbf7d0",
    "accent": "#4ade80",
    "badge": "",
    "renderType": "trust"
  },
  {
    "id": "scientific_diagram",
    "category": "explainer",
    "name": "Scientific Diagram Lab",
    "desc": "বিজ্ঞান, বায়োলজি ও কেমিস্ট্রি রিসার্চ ল্যাবরেটরি মোশন",
    "bg": "#090d16",
    "fg": "#67e8f9",
    "accent": "#06b6d4",
    "badge": "হট",
    "renderType": "science"
  },
  {
    "id": "clay_3d",
    "category": "spatial3d",
    "name": "Soft Clay 3D",
    "desc": "নরম রাউন্ডেড 3D ক্লে মডেলিং ও পেস্টেল শ্যাডো মোশন",
    "bg": "#ffedd5",
    "fg": "#9a3412",
    "accent": "#0284c7",
    "badge": "সেরা",
    "renderType": "clay3d"
  },
  {
    "id": "holographic_prism",
    "category": "spatial3d",
    "name": "Holographic Prism",
    "desc": "প্রিজম আলোর সাত রঙা রিফ্লেকশন ও ফ্লোটিং কার্ডস",
    "bg": "#080811",
    "fg": "#ffffff",
    "accent": "#c084fc",
    "badge": "হিট",
    "renderType": "holo"
  },
  {
    "id": "spotlight_arena",
    "category": "spatial3d",
    "name": "Spotlight Arena 3D",
    "desc": "3D স্টেজ ফ্লোর রিফ্লেকশন ও টুইন স্পটলাইট রোটেশন",
    "bg": "#0a0d16",
    "fg": "#38bdf8",
    "accent": "#eab308",
    "badge": "",
    "renderType": "arena"
  },
  {
    "id": "spatial_cards",
    "category": "spatial3d",
    "name": "Floating Spatial Cards",
    "desc": "অ্যাপল ভিশন প্রো স্টাইল স্পেশাল গ্লাস উইন্ডোজ মোশন",
    "bg": "#111827",
    "fg": "#f9fafb",
    "accent": "#60a5fa",
    "badge": "",
    "renderType": "spatial_cards"
  },
  {
    "id": "neon_cubes",
    "category": "spatial3d",
    "name": "Neon Isometric Cubes",
    "desc": "আইসোমেট্রিক কিউবস রোটেশন ও নিয়ন এজ লাইটিং",
    "bg": "#030712",
    "fg": "#00f5d4",
    "accent": "#7b2cbf",
    "badge": "",
    "renderType": "cubes"
  },
  {
    "id": "liquid_metal",
    "category": "spatial3d",
    "name": "Liquid Metal Fluid",
    "desc": "ক্রোম লিকুইড মার্কারির ড্রপলেট ও মেটালিক ফ্লো",
    "bg": "#09090b",
    "fg": "#f4f4f5",
    "accent": "#e4e4e7",
    "badge": "",
    "renderType": "liquid"
  },
  {
    "id": "depth_sphere",
    "category": "spatial3d",
    "name": "Depth Gradient Sphere",
    "desc": "3D গ্রেডিয়েন্ট অর্ব অরবিট ও স্মুথ গ্র্যাভিটি মোশন",
    "bg": "#1e1145",
    "fg": "#f0abfc",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "sphere"
  },
  {
    "id": "device_3d_mockup",
    "category": "spatial3d",
    "name": "3D Mockup Device",
    "desc": "ল্যাপটপ ও আইফোন 3D রোটেশন ও ফিচার ট্যুর",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#818cf8",
    "badge": "",
    "renderType": "device3d"
  },
  {
    "id": "glass_orb",
    "category": "spatial3d",
    "name": "Glass Orb Glow",
    "desc": "স্বচ্ছ ক্রিস্টাল বলের ভেতর দিয়ে দৃশ্যপটের আলো বিচ্ছুরণ",
    "bg": "#020617",
    "fg": "#bae6fd",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "orb"
  },
  {
    "id": "infinite_tunnel",
    "category": "spatial3d",
    "name": "Infinite Tunnel Run",
    "desc": "সাইবারস্পেস টানেলের ভেতর দিয়ে হাইপারস্পিড মুভমেন্ট",
    "bg": "#000000",
    "fg": "#eab308",
    "accent": "#ef4444",
    "badge": "",
    "renderType": "tunnel"
  },
  {
    "id": "coin_3d_gold",
    "category": "spatial3d",
    "name": "3D Coin & Gold Spin",
    "desc": "সোনার কয়েন 3D ঘুরতে থাকা ও ড্রপ ক্যাশ এফেক্ট",
    "bg": "#1c1306",
    "fg": "#fef3c7",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "coin"
  },
  {
    "id": "spatial_window",
    "category": "spatial3d",
    "name": "Spatial UI Horizon",
    "desc": "স্পেশাল কম্পিউটিং উইন্ডো ও এয়ার জেসচার মোশন",
    "bg": "#0a0f1d",
    "fg": "#ffffff",
    "accent": "#a855f7",
    "badge": "",
    "renderType": "window3d"
  },
  {
    "id": "cyber_grid_3d",
    "category": "spatial3d",
    "name": "Cyber Hologram Grid",
    "desc": "3D ম্যাট্রিক্স হলোগ্রাম প্রজেকশন ও ব্লু লেজার বিম",
    "bg": "#030816",
    "fg": "#00e8c6",
    "accent": "#3b82f6",
    "badge": "",
    "renderType": "matrix3d"
  },
  {
    "id": "floating_badge_3d",
    "category": "spatial3d",
    "name": "Floating 3D Badges",
    "desc": "ভাসমান 3D গোল্ড ও সিলভার মেডেলিয়ান অ্যানিমেশন",
    "bg": "#090d16",
    "fg": "#fbbf24",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "badge3d"
  },
  {
    "id": "pill_container_3d",
    "category": "spatial3d",
    "name": "3D Pill Containers",
    "desc": "ক্যাপসুল শেপ বাটন 3D লিফট ও সফট ড্রপ শ্যাডো",
    "bg": "#1e1b4b",
    "fg": "#c7d2fe",
    "accent": "#818cf8",
    "badge": "",
    "renderType": "pill3d"
  },
  {
    "id": "glossy_plastic",
    "category": "spatial3d",
    "name": "Glossy Plastic 3D",
    "desc": "চকচকে প্লাস্টিক টয় ম্যাটেরিয়াল ও হাইলাইট গ্লস",
    "bg": "#fff1f2",
    "fg": "#e11d48",
    "accent": "#fbbf24",
    "badge": "",
    "renderType": "plastic"
  },
  {
    "id": "parallax_depth",
    "category": "spatial3d",
    "name": "Parallax Depth Layers",
    "desc": "মাউস বা ক্যামেরার সাথে একাধিক স্তরের প্যারালাক্স ডেপথ",
    "bg": "#0f172a",
    "fg": "#f8fafc",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "parallax"
  },
  {
    "id": "cyber_crystal",
    "category": "spatial3d",
    "name": "Cyber Crystal Cluster",
    "desc": "আম্বর ও ভায়োলেট ক্রিস্টাল পাথর আলো প্রতিফলন",
    "bg": "#130424",
    "fg": "#e9d5ff",
    "accent": "#c084fc",
    "badge": "",
    "renderType": "crystal"
  },
  {
    "id": "prism_flare",
    "category": "spatial3d",
    "name": "Prism Light Flare",
    "desc": "ক্যামেরা লেন্স ফ্লেয়ার ও অপটিক্যাল গ্লো অ্যানিমেশন",
    "bg": "#050508",
    "fg": "#ffffff",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "flare"
  },
  {
    "id": "spatial_stage_box",
    "category": "spatial3d",
    "name": "Spatial Stage Cubicle",
    "desc": "3D রুমের ৩টি দেওয়ালে টেক্সট ও গ্রাফিক্স প্রজেকশন",
    "bg": "#0b1120",
    "fg": "#cbd5e1",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "stage3d"
  },
  {
    "id": "abstract_ribbon_3d",
    "category": "spatial3d",
    "name": "Abstract 3D Ribbon Flow",
    "desc": "বাতাসে প্যাঁচানো 3D রেশমি ফিতা ও কালার গ্রেডিয়েন্ট",
    "bg": "#18181b",
    "fg": "#fb7185",
    "accent": "#38bdf8",
    "badge": "",
    "renderType": "ribbon3d"
  },
  {
    "id": "matte_minimal_3d",
    "category": "spatial3d",
    "name": "Matte Minimalist 3D",
    "desc": "ম্যাট সারফেস 3D শেপস ও নিখুঁত আর্কিটেকচার শ্যাডো",
    "bg": "#f1f5f9",
    "fg": "#1e293b",
    "accent": "#2563eb",
    "badge": "",
    "renderType": "matte3d"
  },
  {
    "id": "volumetric_light",
    "category": "spatial3d",
    "name": "Volumetric Light Rays",
    "desc": "মেঘের ফাঁক দিয়ে সূর্যের ভলিউম্যাট্রিক আলোর কিরণ",
    "bg": "#0c0a09",
    "fg": "#fef3c7",
    "accent": "#f59e0b",
    "badge": "",
    "renderType": "lightrays"
  },
  {
    "id": "chromatic_3d",
    "category": "spatial3d",
    "name": "Chromatic 3D Prism",
    "desc": "ক্রোম্যাটিক অ্যাবারেশন ও ডাবল ভিশন 3D পপ",
    "bg": "#09090b",
    "fg": "#f43f5e",
    "accent": "#06b6d4",
    "badge": "",
    "renderType": "chromatic"
  },
  {
    "id": "floating_island",
    "category": "spatial3d",
    "name": "Floating 3D Island",
    "desc": "শূন্যে ভাসমান ছোট সবুজ দ্বীপ, গাছ ও বাড়ির মডেল",
    "bg": "#ecfeff",
    "fg": "#155e75",
    "accent": "#16a34a",
    "badge": "",
    "renderType": "island"
  },
  {
    "id": "hyper_depth_26",
    "category": "spatial3d",
    "name": "Hyper Depth Spatial Arena",
    "desc": "সীমাহীন গভীরতার স্পেশাল অ্যারেনা ও সুপারসনিক মোশন",
    "bg": "#030712",
    "fg": "#facc15",
    "accent": "#a855f7",
    "badge": "হট",
    "renderType": "hyper"
  }
],

    // 12 Scene Layouts (Image 5)
    layouts: [
      { id: 'title', name: 'শিরোনাম', icon: 'H' },
      { id: 'big_type', name: 'বড় শব্দ', icon: '⚡' },
      { id: 'icon', name: 'আইকন', icon: '⭐' },
      { id: 'image', name: 'ছবি', icon: '🖼' },
      { id: 'phone', name: 'ফোন', icon: '📱' },
      { id: 'offer', name: 'অফার', icon: '🏷' },
      { id: 'list', name: 'তালিকা', icon: '☰' },
      { id: 'quote', name: 'উদ্ধৃতি', icon: '❝' },
      { id: 'metrics', name: 'সংখ্যা', icon: '123' },
      { id: 'chart', name: 'চার্ট', icon: '📊' },
      { id: 'testimonial', name: 'উক্তি', icon: '❞' },
      { id: 'cta', name: 'শেষ ডাক', icon: '🎯' }
    ],

    // 36 Emojis / Icons (Image 6)
    iconList: [
      '🚫', '🚀', '⚡', '🔥', '✨', '🎯',
      '💡', '🎉', '🏆', '💰', '🛒', '🎁',
      '💻', '📱', '🧠', '📊', '📈', '📉',
      '✅', '❤️', '⭐', '👑', '💎', '🌙',
      '🕌', '🌸', '🍔', '☕', '🏥', '📚',
      '🎓', '✈️', '🏠', '📦', '⏰', '🔒'
    ],

    // Audio BGM Tracks (Image 3)
    bgmTracks: [
      { id: 'suspense_pulse', name: 'Suspense Pulse', category: 'business', badge: 'ইনভেস্টিগেটিভ', desc: 'দরপতন, ব্রেকিং নিউজ ও রহস্য — টেনশন ডার্ক বিট', bpm: 98, mood: 'news' },
      { id: 'corporate_trust', name: 'Corporate Business', category: 'business', badge: 'বিজনেস', desc: 'শেয়ারবাজার, ব্যাংক ও অর্থনৈতিক বিশ্লেষণ — সিরিয়াস ও ট্রাস্টেড', bpm: 105, mood: 'finance' },
      { id: 'tech_horizon', name: 'Tech Horizon AI', category: 'tech', badge: 'ফিউচারিস্টিক', desc: 'এআই, ক্লাউড ও গ্যাজেট — সাইবার ইলেকট্রনিক মেলোডি', bpm: 122, mood: 'ai' },
      { id: 'startup', name: 'Startup Pop', category: 'tech', badge: 'নতুন', desc: 'টেক পণ্য, অ্যাপ লঞ্চ — মডার্ন ড্রপ ও পপ সিন্থ', bpm: 120, mood: 'tech' },
      { id: 'energetic', name: 'Energetic Promo', category: 'promo', badge: 'সেরা হিট', desc: 'সেল, লঞ্চ ও ইভেন্ট — দ্রুত রিদম ও কমার্শিয়াল প্রমো বিট', bpm: 124, mood: 'promo' },
      { id: 'sale', name: 'Big Sale Flash', category: 'promo', badge: 'হিট', desc: '৫০% ছাড়, ধামাকা অফার — হাই এনার্জি রিটেইল বিট', bpm: 128, mood: 'sale' },
      { id: 'cinematic_epic', name: 'Cinematic Rise', category: 'cinematic', badge: 'সিনেমাটিক', desc: 'নাটকীয় উত্থান, ইন্সপায়ারিং মুভি থিম ও এপিক ক্লাইম্যাক্স', bpm: 92, mood: 'epic' },
      { id: 'kids', name: 'Kids Playground', category: 'kids', badge: 'কিডস', desc: 'কার্টুন, শিশুতোষ গল্প ও মজার ফানি অ্যানিমেশন', bpm: 125, mood: 'kids' },
      { id: 'acoustic', name: 'Acoustic Warmth', category: 'story', badge: 'আবেগ', desc: 'শান্ত জীবনের গল্প, স্মৃতিচারণ ও অনুভূতির প্রকাশ', bpm: 88, mood: 'story' },
      { id: 'minimal_lofi', name: 'Lofi Focus Chill', category: 'tech', badge: 'রিল্যাক্স', desc: 'টিউটোরিয়াল ও এক্সপ্লেইনার — মৃদু ড্রাম ও আরামদায়ক লফি বিট', bpm: 84, mood: 'lofi' }
    ],

    // Topic & Script Semantic Background Music Matching Engine (Image 1)
    matchMusicToTopic: function (customText) {
      const text = customText || this.project.title || this.project.brand || (this.project.scenes ? this.project.scenes.map(s => (s.headline || '') + ' ' + (s.subhead || '')).join(' ') : '');
      const str = String(text).toLowerCase();

      // 1. Finance / Stock Market / News / Investigation / Crash
      if (/(?:শেয়ারবাজার|দরপতন|মার্কেট|স্টক|ব্যাংক|অর্থনীতি|টাকা|বিনিয়োগ|ব্রেকিং|নিউজ|খবর|তদন্ত|স্ক্যাম|লিপটন|পতন|কোম্পানি|finance|stock|market|crash|economy|money|news)/i.test(str)) {
        return this.bgmTracks.find(t => t.id === 'suspense_pulse') || this.bgmTracks.find(t => t.id === 'corporate_trust') || this.bgmTracks[0];
      }
      // 2. Tech / AI / Gadgets / Software / SaaS
      if (/(?:টেক|এআই|প্রযুক্তি|কম্পিউটার|রোবট|স্মার্ট|ঘড়ি|ফোন|ল্যাপটপ|সফটওয়্যার|অ্যাপ|ক্লাউড|ডিজিটাল|ai|tech|saas|app|gadget|software|smart)/i.test(str)) {
        return this.bgmTracks.find(t => t.id === 'tech_horizon') || this.bgmTracks.find(t => t.id === 'startup') || this.bgmTracks[0];
      }
      // 3. Sale / Discount / Promo / Offer
      if (/(?:ছাড়|সেল|অফার|ডিসকাউন্ট|কেনাকাটা|কিনুন|মূল্য|শপ|দোকান|লঞ্চ|বিজ্ঞাপন|sale|discount|offer|promo|shop|deal|buy)/i.test(str)) {
        return this.bgmTracks.find(t => t.id === 'sale') || this.bgmTracks.find(t => t.id === 'energetic') || this.bgmTracks[0];
      }
      // 4. Kids / Cartoon / Animation
      if (/(?:বাচ্চা|কার্টুন|ছোটদের|কিডস|মজা|খেলনা|শিশু|অ্যানিমেশন|kids|cartoon|fun|baby)/i.test(str)) {
        return this.bgmTracks.find(t => t.id === 'kids') || this.bgmTracks[0];
      }
      // 5. Emotion / Story / Calm
      if (/(?:গল্প|জীবন|স্মৃতি|অনুভূতি|আবেগ|ভালোবাসা|শান্ত|প্রকৃতি|কবিতা|story|life|calm|love|emotion)/i.test(str)) {
        return this.bgmTracks.find(t => t.id === 'acoustic') || this.bgmTracks[0];
      }
      // 6. Cinematic / Movie / Epic
      if (/(?:সিনেমা|নাটক|রোমাঞ্চ|যুদ্ধ|নায়ক|বিপ্লব|এপিক|বীর|মুভি|movie|film|cinema|epic)/i.test(str)) {
        return this.bgmTracks.find(t => t.id === 'cinematic_epic') || this.bgmTracks[0];
      }

      return this.bgmTracks[0];
    },

    // ──────────────────────────────────────────────────────────────────────────
    // INITIALIZATION & LIFECYCLE
    // ──────────────────────────────────────────────────────────────────────────
    init: function () {
      if (!this.initialized) {
        this.initialized = true;
        this.bindEvents();
        this.updateView();
        this.startRenderLoop();
      } else {
        if (this.currentView === 'studio') {
          this.setupCanvas();
          this.renderCanvas();
        } else {
          this.updateView();
        }
      }
    },

    bindEvents: function () {
      const self = this;

      // Top Bar Settings Button
      const btnQuickSet = document.getElementById('mmBtnQuickSettings');
      if (btnQuickSet) btnQuickSet.onclick = () => self.showSettingsModal();

      // Spacebar Play/Pause
      window.addEventListener('keydown', function (e) {
        if (e.code === 'Space' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') {
          const card = document.getElementById('tool2Card');
          if (card && card.style.display !== 'none' && self.currentView === 'studio') {
            e.preventDefault();
            self.togglePlay();
          }
        }
      });
    },

    updateView: function () {
      const card = document.getElementById('tool2Card');
      if (!card) return;

      if (this.currentView === 'wizard') {
        card.innerHTML = this.renderWizardHtml();
        this.bindWizardEvents();
      } else {
        card.innerHTML = this.renderStudioHtml();
        this.bindStudioEvents();
        this.setupCanvas();
        this.updateTimeline();
        this.updateInspector();
      }
    },

    // ──────────────────────────────────────────────────────────────────────────
    // WIZARD VIEW HTML & LOGIC (Images 10 & Wizard Step 1 & 2)
    // ──────────────────────────────────────────────────────────────────────────
    renderWizardHtml: function () {
      const selectedTpl = this.templates.find(t => t.id === this.selectedTemplate) || this.templates[0];
      const minutesVal = (this.durationSeconds / 60).toFixed(1);

      if (this.wizardStep === 1) {
        return `
        <div class="mm-wizard-container">
          <div class="mm-wizard-header">
            <div class="mm-wizard-title" id="mmBtnWizardHeaderBack" style="cursor:pointer">
              <span>‹</span> <span>নতুন ভিডিও তৈরি করুন</span>
            </div>
            <div class="mm-step-badge">ধাপ ১ / ২</div>
          </div>

          <div class="mm-grid-2col">
            <!-- Box 1: Video Type -->
            <div class="mm-box">
              <div class="mm-box-num">১</div>
              <div class="mm-box-header">
                <div class="mm-box-title">কী ধরনের ভিডিও?</div>
                <div class="mm-box-sub">দুই রকম ভিডিও বানানো যায়</div>
              </div>
              <div class="mm-opt-row">
                <div class="mm-opt-btn ${this.selectedType === 'motion' ? 'active' : ''}" id="mmOptMotion">
                  <span style="font-size:20px">⚡</span>
                  <div class="mm-opt-title">মোশন গ্রাফিক্স</div>
                  <div class="mm-opt-desc">প্রোমো, অফার, বড় টেক্সট</div>
                </div>
                <div class="mm-opt-btn ${this.selectedType === '2.5d' ? 'active' : ''}" id="mmOpt25D">
                  <span style="font-size:20px">👥</span>
                  <div class="mm-opt-title">২.৫D অ্যানিমেশন</div>
                  <div class="mm-opt-desc">কার্টুন, এক্সপ্লেনার, গল্প</div>
                </div>
              </div>

              <!-- 2.5D Genres -->
              <div id="mm25DGenresBox" style="display:${this.selectedType === '2.5d' ? 'block' : 'none'};margin-top:16px">
                <div style="font-size:12px;color:#94a3b8;margin-bottom:8px">অ্যানিমেশনের ধরন:</div>
                <div class="mm-genre-grid">
                  <div class="mm-genre-card ${this.selectedGenre === 'story_time' ? 'active' : ''}" data-genre="story_time">
                    <span>🎬</span> <div><div style="font-size:12px;font-weight:700">স্টোরি টাইম</div><div style="font-size:10px;color:#94a3b8">কখনও নিজের গল্প</div></div>
                  </div>
                  <div class="mm-genre-card ${this.selectedGenre === 'cartoon_story' ? 'active' : ''}" data-genre="cartoon_story">
                    <span>😊</span> <div><div style="font-size:12px;font-weight:700">কার্টুন গল্প</div><div style="font-size:10px;color:#94a3b8">চরিত্র, সংলাপ, গল্প</div></div>
                  </div>
                  <div class="mm-genre-card ${this.selectedGenre === 'explainer' ? 'active' : ''}" data-genre="explainer">
                    <span>💡</span> <div><div style="font-size:12px;font-weight:700">এক্সপ্লেনার</div><div style="font-size:10px;color:#94a3b8">সার্ভিস বা আইডিয়া</div></div>
                  </div>
                  <div class="mm-genre-card ${this.selectedGenre === 'kids' ? 'active' : ''}" data-genre="kids">
                    <span>⭐</span> <div><div style="font-size:12px;font-weight:700">বাচ্চাদের</div><div style="font-size:10px;color:#94a3b8">শেখা, ছড়া, মজার গল্প</div></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Box 3: Post Location / Aspect Ratio -->
            <div class="mm-box">
              <div class="mm-box-num">৩</div>
              <div class="mm-box-header">
                <div class="mm-box-title">কোথায় (পোস্ট করবেন)?</div>
                <div class="mm-box-sub">সেই অনুযায়ী ভিডিওর মাপ ঠিক হবে</div>
              </div>
              <div class="mm-opt-row">
                <div class="mm-opt-btn ${this.selectedRatio === '16:9' ? 'active' : ''}" data-ratio="16:9">
                  <span style="font-size:18px">📺</span>
                  <div class="mm-opt-title">১৬:৯</div>
                  <div class="mm-opt-desc">YouTube • Wide</div>
                </div>
                <div class="mm-opt-btn ${this.selectedRatio === '9:16' ? 'active' : ''}" data-ratio="9:16">
                  <span style="font-size:18px">📱</span>
                  <div class="mm-opt-title">৯:১৬</div>
                  <div class="mm-opt-desc">Reels • Story • Shorts</div>
                </div>
                <div class="mm-opt-btn ${this.selectedRatio === '1:1' ? 'active' : ''}" data-ratio="1:1">
                  <span style="font-size:18px">🔳</span>
                  <div class="mm-opt-title">১:১</div>
                  <div class="mm-opt-desc">পোস্ট • Square</div>
                </div>
                <div class="mm-opt-btn ${this.selectedRatio === '4:5' ? 'active' : ''}" data-ratio="4:5">
                  <span style="font-size:18px">📱</span>
                  <div class="mm-opt-title">৪:৫</div>
                  <div class="mm-opt-desc">ফিড • Portrait</div>
                </div>
              </div>
            </div>

            <!-- Box 2: Topic & Brand -->
            <div class="mm-box">
              <div class="mm-box-num">২</div>
              <div class="mm-box-header">
                <div class="mm-box-title">ভিডিওটা কী নিয়ে?</div>
                <div class="mm-box-sub">এক লাইনে বিষয় লিখুন, অথবা নিজের লেখা দিন</div>
              </div>
              <div style="display:flex;gap:10px;margin-bottom:10px">
                <button type="button" class="mm-opt-btn active" id="mmBtnTopicShort" style="padding:6px;flex:1">
                  <span style="font-size:12px">✨ শুধু বিষয়</span>
                </button>
                <button type="button" class="mm-opt-btn" id="mmBtnTopicFull" style="padding:6px;flex:1">
                  <span style="font-size:12px">📝 পুরো লেখা</span>
                </button>
              </div>
              <textarea class="mm-textarea" id="mmInputTopic" placeholder="যেমন: নোভা এক্স ওয়ান স্মার্টওয়াচ লঞ্চ অফার, ৭ দিন ব্যাটারি, ওয়াটারপ্রুফ">${this.project.title}</textarea>
              <div style="margin-top:12px">
                <div style="font-size:12px;color:#94a3b8;margin-bottom:4px;display:flex;justify-content:space-between">
                  <span>ব্র্যান্ড বা পেজের নাম</span> <span style="font-size:10px;color:#64748b">ঐচ্ছিক</span>
                </div>
                <input type="text" class="mm-input" id="mmInputBrand" placeholder="যেমন: Webix Travels বা Nova" value="${this.project.brand}" />
              </div>
            </div>

            <!-- Box 4: Look & Feel / 214+ Templates (Images 3-8) -->
            <div class="mm-box" style="grid-column: span 1">
              <div class="mm-box-num">৪</div>
              <div class="mm-box-header">
                <div class="mm-box-title">দেখতে কেমন হবে?</div>
                <div class="mm-box-sub">না জানলে "Claude বেছে দিক" রাখুন</div>
              </div>
              <div style="display:flex;gap:10px;margin-bottom:14px">
                <button type="button" class="mm-opt-btn ${this.selectedStyleMode === 'claude' ? 'active' : ''}" id="mmBtnStyleClaude" style="flex:1">
                  <span>🪄 Claude বেছে দিক</span>
                </button>
                <button type="button" class="mm-opt-btn ${this.selectedStyleMode === 'custom' ? 'active' : ''}" id="mmBtnStyleCustom" style="flex:1">
                  <span>🎨 নিজে পছন্দ করব</span>
                </button>
              </div>

              <div id="mmCustomTemplateArea" style="display:${this.selectedStyleMode === 'custom' ? 'block' : 'none'}">
                <!-- Selected Style Hero / Video Preview Box (Image 8) -->
                ${this.renderStyleHeroPreview(selectedTpl)}

                <!-- 8 Filter Category Pills with Counts (Images 3-7) -->
                <div class="mm-pill-row" id="mmWizardPillRow">
                  <button type="button" class="mm-pill active" data-cat="all">সব স্টাইল (২১৪)</button>
                  <button type="button" class="mm-pill" data-cat="promo">Kinetic Promo (৩০)</button>
                  <button type="button" class="mm-pill" data-cat="saas">Tech / SaaS (২৮)</button>
                  <button type="button" class="mm-pill" data-cat="retro">Retro & Vintage (২৬)</button>
                  <button type="button" class="mm-pill" data-cat="handcrafted">Handcrafted (২৬)</button>
                  <button type="button" class="mm-pill" data-cat="elegant">Elegant & Luxury (২৬)</button>
                  <button type="button" class="mm-pill" data-cat="social">Modern Social (২৬)</button>
                  <button type="button" class="mm-pill" data-cat="explainer">Explainer & Corp (২৬)</button>
                  <button type="button" class="mm-pill" data-cat="spatial3d">3D & Spatial (২৬)</button>
                </div>

                <!-- 214 Styles Grid -->
                <div class="mm-template-grid" id="mmTemplateGrid">
                  ${this.renderTemplateCards('all')}
                </div>
              </div>
            </div>

            <!-- Box 5: Video Length / Customizable Minutes (Image 9) -->
            <div class="mm-box" style="grid-column: span 2">
              <div class="mm-box-num">৫</div>
              <div class="mm-box-header">
                <div class="mm-box-title">কত লম্বা?</div>
                <div class="mm-box-sub">ছোট ভিডিও বেশি দেখা হয় — ২০-৩০ সেকেন্ড ভালো</div>
              </div>
              
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:center">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                    <span style="font-size:13px;font-weight:700;color:#f8fafc">দৈর্ঘ্য (সেকেন্ড)</span>
                    <span style="font-size:13px;color:#eab308;font-weight:700" id="mmDurationLabel">${this.durationSeconds} সেকেন্ড (${minutesVal} মিনিট)</span>
                  </div>
                  <input type="range" min="5" max="300" step="1" value="${Math.min(this.durationSeconds, 300)}" id="mmDurationSlider" style="width:100%;accent-color:#eab308" />
                </div>

                <div>
                  <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">
                    অথবা নিজে লিখুন (মিনিট) — যত লম্বা চান
                  </div>
                  <input type="number" step="0.1" min="0.1" max="15.0" class="mm-input" id="mmInputMinutes" value="${minutesVal}" placeholder="যেমন: ০.৪ বা ২.৫ মিনিট" />
                </div>
              </div>

              <div style="font-size:11.5px;color:#64748b;margin-top:10px;line-height:1.5;display:flex;align-items:center;gap:6px">
                <span style="color:#eab308">💡</span> 
                <span>রিলস/শর্টস (১৫-৬০ সেঃ) থেকে বড় এক্সপ্লেনার ভিডিও (১-১০ মিনিট) পর্যন্ত এই অ্যাপে শতভাগ স্মুথ ও নিখুঁতভাবে চলবে।</span>
              </div>
            </div>
          </div>

          <!-- Bottom Action Buttons (Image 10) -->
          <div class="mm-cta-bar" style="margin-top:24px">
            <button type="button" class="mm-gold-btn" id="mmBtnToStep2" style="padding:14px 36px;font-size:15px;border-radius:30px">
              <span>কপি করে Claude খুলুন ↗</span>
            </button>
            <div style="display:flex;gap:12px;align-items:center;margin-top:12px">
              <span style="font-size:12px;color:#94a3b8">Claude-এর ফ্রি অ্যাকাউন্টেই চলবে</span>
              <span style="color:#475569">•</span>
              <button type="button" id="mmBtnDirectDemo" style="background:transparent;border:none;color:#38bdf8;font-size:12.5px;cursor:pointer;text-decoration:underline">
                ✨ অথবা সরাসরি ডেমো প্রজেক্ট লোড করুন
              </button>
            </div>
          </div>
        </div>
        `;
      } else {
        // Wizard Step 2
        return `
        <div class="mm-wizard-container" style="max-width:850px">
          <div class="mm-wizard-header">
            <div class="mm-wizard-title" id="mmBtnBackToStep1" style="cursor:pointer">
              <span>‹</span> <span>Claude-এর উত্তর দিন</span>
            </div>
            <div class="mm-step-badge">ধাপ ২ / ২</div>
          </div>

          <div class="mm-box" style="margin-bottom:20px;border-color:#38bdf8">
            <div style="display:flex;gap:14px;align-items:flex-start">
              <span style="font-size:24px;color:#38bdf8">ⓘ</span>
              <div>
                <div style="font-weight:700;font-size:14px;color:#f8fafc;margin-bottom:8px">
                  এখন যা করবেন (প্রম্পটটি ক্লিপবোর্ডে কপি করা আছে এবং Claude নতুন ট্যাবে খোলা হয়েছে):
                </div>
                <ol style="margin:0;padding-left:18px;font-size:13px;color:#cbd5e1;line-height:1.8">
                  <li>Claude-এর ট্যাবে গিয়ে প্রম্পটটি পেস্ট (Ctrl+V) করে সেন্ড করুন।</li>
                  <li>Claude উত্তর তৈরি শেষ করলে উত্তরের নিচে "Copy" বাটন চাপুন।</li>
                  <li>এই অ্যাপে ফিরে এসে নিচের "📋 কপি করা উত্তর নিন" বাটনে ক্লিক করুন।</li>
                </ol>
              </div>
            </div>
          </div>

          <div style="text-align:center;margin-bottom:24px">
            <button type="button" class="mm-gold-btn" id="mmBtnPasteClipboard" style="width:100%;justify-content:center;padding:14px;font-size:14.5px;border-radius:10px">
              <span>📋 কপি করা উত্তর নিন (অটোমেটিক লোড)</span>
            </button>
          </div>

          <div style="font-size:12px;color:#94a3b8;margin-bottom:8px">অথবা নিজে সরাসরি পেস্ট করুন:</div>
          <textarea class="mm-textarea" id="mmJsonInput" style="min-height:190px;font-family:monospace;font-size:12px" placeholder="Claude-এর দেওয়া JSON উত্তরটি এখানে পেস্ট (Ctrl+V) করুন..."></textarea>

          <div style="display:flex;gap:12px;margin-top:20px;justify-content:space-between;align-items:center;flex-wrap:wrap">
            <button type="button" id="mmBtnBackStep1" style="background:#1e293b;color:#cbd5e1;border:none;padding:10px 18px;border-radius:8px;font-size:13px;cursor:pointer">
              ← আগের ধাপ
            </button>
            <div style="display:flex;gap:10px;align-items:center">
              <button type="button" class="mm-opt-btn" id="mmBtnDirectDemoStep2" style="padding:10px 18px;border-color:#38bdf8;color:#38bdf8">
                ✨ ডেমো প্রজেক্ট লোড করুন
              </button>
              <button type="button" class="mm-gold-btn" id="mmBtnBuildVideo" style="padding:12px 32px;font-size:14px">
                <span>🎬 ভিডিও বানান</span>
              </button>
            </div>
          </div>
        </div>
        `;
      }
    },

    // Selected Style Hero / Preview Box Component (Image 8)
    // Designed Artwork Renderer for Style Cards & Hero Previews (Image 10)
    renderCardArtwork: function (t) {
      if (!t) t = this.templates[0];
      const rt = t.renderType || '';
      const id = t.id || '';
      const cat = t.category || '';

      // 1. Poster / Radar Concentric Rings (Kinetic Poster QDM 1 - Image 10)
      if (rt === 'poster' || id.includes('poster') || id.includes('radar') || rt === 'kinetic') {
        return `
          <div class="mm-art-poster-bg"></div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#94a3b8;font-weight:700;margin-bottom:2px">${t.badge || 'সেরা'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:#22c55e;color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:6px;margin:2px 0;letter-spacing:0.5px">দেখুন</div>
            <div style="font-size:8.5px;color:#64748b;margin-top:2px">Magic Motion Studio</div>
          </div>
        `;
      }

      // 2. Bold Minimal (Image 10: White background, outline watermark, red 01)
      if (rt === 'bold_clean' || id === 'bold_minimal' || id.includes('bold')) {
        return `
          <div class="mm-art-bold-bg">
            <div class="mm-art-watermark">স্টাইল</div>
            <div class="mm-art-num">০১</div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#64748b;font-weight:700;margin-bottom:2px">${t.badge || 'স্টাইল'}</div>
            <div style="font-size:14px;font-weight:900;color:#000000;line-height:1.1">স্টাইল</div>
            <div style="font-size:14px;font-weight:900;color:#dc2626;line-height:1.1">দেখুন</div>
            <div style="font-size:8.5px;color:#94a3b8;margin-top:4px">Magic Motion Studio</div>
          </div>
        `;
      }

      // 3. Swiss Grid (Image 10: Red corner crops, red 01, red solid badge)
      if (rt === 'swiss' || id.includes('swiss')) {
        return `
          <div class="mm-art-swiss-bg">
            <div class="mm-art-swiss-crops"></div>
            <div class="mm-art-swiss-crops br"></div>
            <div class="mm-art-num">০১</div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#dc2626;font-weight:700;margin-bottom:2px">${t.badge || 'স্টাইল'}</div>
            <div style="font-size:14px;font-weight:900;color:#000000;line-height:1.1">স্টাইল</div>
            <div style="background:#dc2626;color:#ffffff;font-size:12px;font-weight:900;padding:2px 8px;border-radius:2px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#64748b;margin-top:2px">Magic Motion Studio</div>
          </div>
        `;
      }

      // 4. Pop Art / Cutout / Memphis (Image 10: bottom-left yellow + hot pink blob)
      if (rt === 'pop' || id.includes('pop') || rt === 'cutout' || id.includes('cutout') || rt === 'memphis') {
        return `
          <div class="mm-art-cutout-bg" style="background:#fde047">
            <div style="position:absolute;top:-15px;right:-15px;width:75px;height:75px;background:#ec4899;border-radius:50%"></div>
            <div style="position:absolute;bottom:8px;left:8px;width:35px;height:6px;border-bottom:2px dashed #000"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#831843;font-weight:700;margin-bottom:2px">${t.badge || 'হিট'}</div>
            <div style="font-size:14px;font-weight:900;color:#000000;line-height:1.1">স্টাইল</div>
            <div style="background:#000000;color:#fde047;font-size:12px;font-weight:900;padding:2px 8px;border-radius:6px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#475569;margin-top:2px">Magic Motion Studio</div>
          </div>
        `;
      }

      // 5. Ticker Tape (Image 10: bottom-right black card with marquee banner)
      if (rt === 'ticker' || id.includes('ticker')) {
        return `
          <div style="position:absolute;inset:0;background:#09090b;overflow:hidden">
            <div style="position:absolute;top:0;left:0;right:0;background:#ffffff;color:#000000;font-size:7px;font-weight:900;white-space:nowrap;padding:2px 0;letter-spacing:1px;text-align:center">
              ★ MOTION STUDIO ★ MOTION STUDIO ★
            </div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px;margin-top:6px">
            <div style="font-size:9.5px;color:#facc15;font-weight:700;margin-bottom:2px">${t.badge || 'লাইভ'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:#facc15;color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#71717a;margin-top:2px">Magic Motion Studio</div>
          </div>
        `;
      }

      // 6. Fast Cut Stomp / Action Slashes
      if (rt === 'stomp' || id.includes('stomp') || id.includes('action') || rt === 'rush') {
        return `
          <div class="mm-art-stomp-bg">
            <div class="mm-art-stomp-stripes"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#facc15;font-weight:900;margin-bottom:2px">${t.badge || 'ফাস্ট'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:#eab308;color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#a1a1aa;margin-top:2px">Fast Stomp</div>
          </div>
        `;
      }

      // 7. Neon Glow Kinetic
      if (rt === 'neon' || id.includes('neon') || id.includes('glow')) {
        return `
          <div class="mm-art-neon-bg"></div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#06b6d4;font-weight:900;margin-bottom:2px">${t.badge || 'নিয়ন'}</div>
            <div style="font-size:14px;font-weight:900;color:#f43f5e;text-shadow:0 0 8px #f43f5e;line-height:1.1">স্টাইল</div>
            <div style="background:#06b6d4;color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0;box-shadow:0 0 10px #06b6d4">দেখুন</div>
            <div style="font-size:8.5px;color:#a5f3fc;margin-top:2px">Neon Kinetic</div>
          </div>
        `;
      }

      // 8. Neo-Brutalist
      if (rt === 'brutalist' || id.includes('brutalist')) {
        return `
          <div class="mm-art-brutalist-bg"></div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#000000;font-weight:900;margin-bottom:2px">${t.badge || 'বোল্ড'}</div>
            <div style="font-size:14px;font-weight:900;color:#000000;line-height:1.1">স্টাইল</div>
            <div style="background:#000000;color:#ffffff;font-size:12px;font-weight:900;padding:2px 8px;border-radius:0;margin:2px 0;box-shadow:2px 2px 0 #000">দেখুন</div>
            <div style="font-size:8.5px;color:#000000;font-weight:700;margin-top:2px">Neo-Brutalist</div>
          </div>
        `;
      }

      // 9. Glitch / Cyber
      if (rt === 'glitch' || id.includes('glitch') || id.includes('vhs')) {
        return `
          <div class="mm-art-glitch-bg"></div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#ef4444;font-weight:900;margin-bottom:2px">${t.badge || 'গ্লিচ'}</div>
            <div style="font-size:14px;font-weight:900;color:#22d3ee;text-shadow:-1px 0 #ef4444, 1px 0 #22d3ee;line-height:1.1">স্টাইল</div>
            <div style="background:#ef4444;color:#ffffff;font-size:12px;font-weight:900;padding:2px 8px;border-radius:2px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#94a3b8;margin-top:2px">Glitch Studio</div>
          </div>
        `;
      }

      // 10. Cinema Widescreen
      if (rt === 'cinema' || id.includes('cinema') || id.includes('film')) {
        return `
          <div class="mm-art-cinema-bg">
            <div class="mm-art-cinema-bar-top"></div>
            <div class="mm-art-cinema-bar-bot"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#eab308;font-weight:700;margin-bottom:2px">${t.badge || 'সিনেমা'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;letter-spacing:1px;line-height:1.1">স্টাইল</div>
            <div style="background:#eab308;color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:3px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#94a3b8;margin-top:2px">Cinematic 4K</div>
          </div>
        `;
      }

      // 11. SaaS / Browser Window (3 traffic light dots)
      if (rt === 'browser' || cat === 'saas' || id.includes('browser') || id.includes('saas') || id.includes('dashboard')) {
        return `
          <div class="mm-art-browser-bg">
            <div class="mm-art-browser-win">
              <div class="mm-art-browser-bar">
                <span class="dot r"></span>
                <span class="dot y"></span>
                <span class="dot g"></span>
              </div>
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px">
                <div style="font-size:13px;font-weight:900;color:#0f172a">স্টাইল</div>
                <div style="background:#3b82f6;color:#ffffff;font-size:11px;font-weight:900;padding:1px 6px;border-radius:4px;margin:2px 0">দেখুন</div>
                <div style="font-size:8px;color:#64748b">SaaS Platform</div>
              </div>
            </div>
          </div>
        `;
      }

      // 12. Spotlight / Keynote Stage (Dramatic spotlight cone)
      if (rt === 'spotlight' || id.includes('keynote') || id.includes('spotlight') || (cat === 'promo' && (id.includes('stage') || id.includes('dark')))) {
        return `
          <div class="mm-art-spotlight-bg">
            <div class="mm-art-spotlight-cone"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#38bdf8;font-weight:700;margin-bottom:2px">${t.badge || 'হিট'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:#eab308;color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#94a3b8;margin-top:2px">Keynote Stage</div>
          </div>
        `;
      }

      // 13. Synthwave 80s (Retro sun + 3D grid)
      if (rt === 'synthwave' || id.includes('synth') || id.includes('cyber') || id.includes('arcade')) {
        return `
          <div class="mm-art-synthwave-bg">
            <div class="mm-art-synth-sun"></div>
            <div class="mm-art-synth-grid"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#ff71ce;font-weight:700;margin-bottom:2px">${t.badge || '৮০s'}</div>
            <div style="font-size:14px;font-weight:900;color:#01cdfe;text-shadow:0 0 6px #01cdfe;line-height:1.1">স্টাইল</div>
            <div style="background:#ff007f;color:#ffffff;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0;box-shadow:0 0 8px #ff007f">দেখুন</div>
            <div style="font-size:8.5px;color:#cbd5e1;margin-top:2px">Synthwave Pro</div>
          </div>
        `;
      }

      // 14. Vaporwave Split
      if (rt === 'vapor' || id.includes('vapor') || id.includes('lofi')) {
        return `
          <div class="mm-art-vapor-bg"></div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#ffffff;font-weight:700;margin-bottom:2px">${t.badge || 'VIBE'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:#000000;color:#ff71ce;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#000000;margin-top:2px;font-weight:700">Aesthetic 90s</div>
          </div>
        `;
      }

      // 15. Y2K Chrome Stars
      if (rt === 'y2k' || id.includes('y2k') || id.includes('star')) {
        return `
          <div class="mm-art-y2k-bg">
            <span class="mm-art-y2k-star s1">✦</span>
            <span class="mm-art-y2k-star s2">★</span>
            <span class="mm-art-y2k-star s3">✦</span>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#f472b6;font-weight:700;margin-bottom:2px">${t.badge || 'Y2K'}</div>
            <div style="font-size:14px;font-weight:900;color:#38bdf8;line-height:1.1">স্টাইল</div>
            <div style="background:#a855f7;color:#ffffff;font-size:12px;font-weight:900;padding:2px 8px;border-radius:6px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#94a3b8;margin-top:2px">Chrome Stars</div>
          </div>
        `;
      }

      // 16. Frosted Glassmorphism
      if (rt === 'glass' || id.includes('glass') || id.includes('frosted')) {
        return `
          <div class="mm-art-glass-bg">
            <div class="mm-art-glass-card">
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px">
                <div style="font-size:9.5px;color:#a5b4fc;font-weight:700">${t.badge || 'গ্লাস'}</div>
                <div style="font-size:13px;font-weight:900;color:#ffffff">স্টাইল</div>
                <div style="background:rgba(255,255,255,0.25);color:#fff;font-size:11px;font-weight:900;padding:1px 6px;border-radius:4px;margin:2px 0">দেখুন</div>
                <div style="font-size:8px;color:#cbd5e1">Frosted Glass</div>
              </div>
            </div>
          </div>
        `;
      }

      // 17. Notebook Paper
      if (rt === 'notebook' || id.includes('notebook') || id.includes('paper')) {
        return `
          <div class="mm-art-notebook-bg">
            <div class="mm-art-notebook-margin"></div>
            <div class="mm-art-notebook-holes">
              <div class="mm-art-notebook-hole"></div>
              <div class="mm-art-notebook-hole"></div>
              <div class="mm-art-notebook-hole"></div>
            </div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px;margin-left:14px">
            <div style="font-size:9.5px;color:#64748b;font-weight:700">${t.badge || 'নোটবুক'}</div>
            <div style="font-size:14px;font-weight:900;color:#1e293b;line-height:1.1">স্টাইল</div>
            <div style="background:#3b82f6;color:#ffffff;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#64748b;margin-top:2px">Handwritten Note</div>
          </div>
        `;
      }

      // 18. Chalkboard
      if (rt === 'chalk' || id.includes('chalk') || id.includes('board')) {
        return `
          <div class="mm-art-chalk-bg">
            <div class="mm-art-chalk-inner"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#fef08a;font-weight:700">${t.badge || 'চকবোর্ড'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:#15803d;color:#fef08a;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0;border:1px dashed #fef08a">দেখুন</div>
            <div style="font-size:8.5px;color:#bbf7d0;margin-top:2px">Chalkboard Class</div>
          </div>
        `;
      }

      // 19. Luxury Gold
      if (rt === 'gold' || cat === 'elegant' || id.includes('gold') || id.includes('luxury')) {
        return `
          <div class="mm-art-gold-bg">
            <div class="mm-art-gold-sparkles"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
            <div style="font-size:9.5px;color:#facc15;font-weight:700">${t.badge || 'লাক্সারি'}</div>
            <div style="font-size:14px;font-weight:900;color:#ffffff;line-height:1.1">স্টাইল</div>
            <div style="background:linear-gradient(135deg, #facc15, #ca8a04);color:#000000;font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
            <div style="font-size:8.5px;color:#e4e4e7;margin-top:2px">Gold Sparkle</div>
          </div>
        `;
      }

      // 20. Default Stylized Card (Dynamic gradient with soft glowing aura)
      return `
        <div class="mm-art-default-bg" style="background:${t.bg || '#0f172a'}">
          <div class="mm-art-default-orb" style="background:${t.accent || '#38bdf8'}"></div>
        </div>
        <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6px">
          <div style="font-size:9.5px;color:${t.fg || '#ffffff'};opacity:0.85;font-weight:700;margin-bottom:2px">${t.badge || 'স্টাইল'}</div>
          <div style="font-size:14px;font-weight:900;color:${t.fg || '#ffffff'};line-height:1.1">স্টাইল</div>
          <div style="background:${t.accent || '#3b82f6'};color:${t.bg || '#000000'};font-size:12px;font-weight:900;padding:2px 8px;border-radius:4px;margin:2px 0">দেখুন</div>
          <div style="font-size:8.5px;color:${t.fg || '#ffffff'};opacity:0.75;margin-top:2px">Magic Motion Studio</div>
        </div>
      `;
    },

    renderStyleHeroPreview: function (t) {
      if (!t) t = this.templates[0];
      return `
      <div class="mm-style-hero-preview" id="mmStyleHeroPreview">
        <div class="mm-style-hero-card" style="position:relative;overflow:hidden;border-color:${t.accent}">
          ${this.renderCardArtwork(t)}
        </div>

        <div class="mm-style-hero-info">
          <div style="display:flex;gap:8px;align-items:center">
            <div class="mm-style-hero-badge">${t.badge || 'প্রিমিয়াম স্টাইল'}</div>
            <span style="font-size:11px;color:#94a3b8">${t.category.toUpperCase()}</span>
          </div>
          <div class="mm-style-hero-title">${t.name}</div>
          <div class="mm-style-hero-desc">${t.desc}</div>
          <button type="button" class="mm-style-hero-btn" id="mmBtnHeroLivePreview" data-tpl="${t.id}">
            <span>► লাইভ প্রিভিউ</span>
          </button>
        </div>
      </div>
      `;
    },

    // 214 Styles Grid Renderer with Rich Artwork
    renderTemplateCards: function (category) {
      category = category || 'all';
      return this.templates.map(t => {
        const matches = category === 'all' || t.category === category;
        const displayStyle = matches ? 'flex' : 'none';
        const isActive = this.selectedTemplate === t.id;

        return `
        <div class="mm-template-card ${isActive ? 'active' : ''}" data-tpl="${t.id}" data-category="${t.category}" style="display:${displayStyle}">
          <div class="mm-thumb-preview" style="border-color:${t.accent}">
            ${this.renderCardArtwork(t)}
          </div>
          <div class="mm-thumb-title">${t.name}</div>
          <div class="mm-thumb-sub">${t.desc}</div>
        </div>
        `;
      }).join('');
    },

    bindWizardEvents: function () {
      const self = this;

      if (this.wizardStep === 1) {
        // Video type switch (মোশন গ্রাফিক্স / 2.5D অ্যানিমেশন)
        const btnMotion = document.getElementById('mmOptMotion');
        const btn25D = document.getElementById('mmOpt25D');
        const box25D = document.getElementById('mm25DGenresBox');
        if (btnMotion) {
          btnMotion.onclick = () => {
            self.selectedType = 'motion';
            btnMotion.classList.add('active');
            if (btn25D) btn25D.classList.remove('active');
            if (box25D) box25D.style.display = 'none';
          };
        }
        if (btn25D) {
          btn25D.onclick = () => {
            self.selectedType = '2.5d';
            btn25D.classList.add('active');
            if (btnMotion) btnMotion.classList.remove('active');
            if (box25D) box25D.style.display = 'block';
          };
        }

        // 2.5D Genre clicks
        document.querySelectorAll('.mm-genre-card').forEach(card => {
          card.onclick = () => {
            document.querySelectorAll('.mm-genre-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            self.selectedGenre = card.getAttribute('data-genre');
          };
        });

        // Topic Mode switch (✨ শুধু বিষয় / 📝 পুরো লেখা - Issue 1)
        const btnTopicShort = document.getElementById('mmBtnTopicShort');
        const btnTopicFull = document.getElementById('mmBtnTopicFull');
        const inputTopic = document.getElementById('mmInputTopic');

        if (btnTopicShort && btnTopicFull) {
          btnTopicShort.onclick = () => {
            self.topicMode = 'short';
            btnTopicShort.classList.add('active');
            btnTopicFull.classList.remove('active');
            if (inputTopic) {
              inputTopic.placeholder = "যেমন: নোভা এক্স ওয়ান স্মার্টওয়াচ লঞ্চ অফার, ৭ দিন ব্যাটারি, ওয়াটারপ্রুফ";
              inputTopic.style.minHeight = "85px";
            }
          };
          btnTopicFull.onclick = () => {
            self.topicMode = 'full';
            btnTopicFull.classList.add('active');
            btnTopicShort.classList.remove('active');
            if (inputTopic) {
              inputTopic.placeholder = "এখানে আপনার সম্পূর্ণ স্ক্রিপ্ট বা প্যারাগ্রাফ পেস্ট করুন। প্রতিটি লাইনের মূল বক্তব্য স্বয়ংক্রিয়ভাবে দৃশ্যে রূপান্তরিত হবে...";
              inputTopic.style.minHeight = "160px";
            }
          };
        }

        // Ratio buttons (১৬:৯, ৯:১৬, ১:১, ৪:৫)
        document.querySelectorAll('[data-ratio]').forEach(el => {
          el.onclick = () => {
            document.querySelectorAll('[data-ratio]').forEach(r => r.classList.remove('active'));
            el.classList.add('active');
            self.selectedRatio = el.getAttribute('data-ratio');
            self.project.aspectRatio = self.selectedRatio;
            // update hero preview if visible
            const hero = document.getElementById('mmStyleHeroPreview');
            if (hero) {
              const curTpl = self.templates.find(t => t.id === self.selectedTemplate) || self.templates[0];
              hero.outerHTML = self.renderStyleHeroPreview(curTpl);
              self.bindHeroLivePreview();
            }
          };
        });

        // Style mode (Claude বেছে দিক / নিজে পছন্দ করব)
        const btnClaude = document.getElementById('mmBtnStyleClaude');
        const btnCustom = document.getElementById('mmBtnStyleCustom');
        const areaCustom = document.getElementById('mmCustomTemplateArea');
        if (btnClaude) btnClaude.onclick = () => {
          self.selectedStyleMode = 'claude';
          btnClaude.classList.add('active');
          if (btnCustom) btnCustom.classList.remove('active');
          if (areaCustom) areaCustom.style.display = 'none';
        };
        if (btnCustom) btnCustom.onclick = () => {
          self.selectedStyleMode = 'custom';
          btnCustom.classList.add('active');
          if (btnClaude) btnClaude.classList.remove('active');
          if (areaCustom) areaCustom.style.display = 'block';
        };

        // Category pills filtering (all 8 categories + count)
        document.querySelectorAll('#mmWizardPillRow .mm-pill').forEach(el => {
          el.onclick = () => {
            document.querySelectorAll('#mmWizardPillRow .mm-pill').forEach(p => p.classList.remove('active'));
            el.classList.add('active');
            const cat = el.getAttribute('data-cat');
            document.querySelectorAll('#mmTemplateGrid .mm-template-card').forEach(c => {
              if (cat === 'all' || c.getAttribute('data-category') === cat) {
                c.style.display = 'flex';
              } else {
                c.style.display = 'none';
              }
            });
          };
        });

        // Style card click in wizard -> Updates Hero Preview (Image 8)
        const bindCardClicks = () => {
          document.querySelectorAll('#mmTemplateGrid .mm-template-card').forEach(el => {
            el.onclick = () => {
              self.selectedTemplate = el.getAttribute('data-tpl');
              document.querySelectorAll('#mmTemplateGrid .mm-template-card').forEach(c => c.classList.remove('active'));
              el.classList.add('active');

              const curTpl = self.templates.find(t => t.id === self.selectedTemplate) || self.templates[0];
              const hero = document.getElementById('mmStyleHeroPreview');
              if (hero) {
                hero.outerHTML = self.renderStyleHeroPreview(curTpl);
                self.bindHeroLivePreview();
              }
            };
          });
        };
        bindCardClicks();
        self.bindHeroLivePreview();

        // Duration Slider & Minutes Input Two-Way Synchronization (Image 9)
        const slider = document.getElementById('mmDurationSlider');
        const dlabel = document.getElementById('mmDurationLabel');
        const minInput = document.getElementById('mmInputMinutes');

        if (slider) {
          slider.oninput = () => {
            self.durationSeconds = parseInt(slider.value, 10);
            const m = (self.durationSeconds / 60).toFixed(1);
            if (minInput) minInput.value = m;
            if (dlabel) dlabel.textContent = `${self.durationSeconds} সেকেন্ড (${m} মিনিট)`;
          };
        }

        if (minInput) {
          minInput.oninput = () => {
            const m = parseFloat(minInput.value);
            if (!isNaN(m) && m > 0) {
              const sec = Math.round(m * 60);
              self.durationSeconds = sec;
              if (slider) slider.value = Math.min(sec, 300);
              if (dlabel) dlabel.textContent = `${sec} সেকেন্ড (${m.toFixed(1)} মিনিট)`;
            }
          };
        }

        // Direct demo button
        const btnDemo = document.getElementById('mmBtnDirectDemo');
        if (btnDemo) {
          btnDemo.onclick = () => {
            self.currentView = 'studio';
            self.updateView();
            if (typeof showToast === 'function') {
              showToast('ডেমো লোড হয়েছে!', 'নোভা এক্স ওয়ান স্মার্টওয়াচ প্রজেক্ট সফলভাবে লোড হয়েছে।');
            }
          };
        }

        // Step 2 Trigger: "কপি করে Claude খুলুন ↗" (Images 9 & 10)
        const btnNext = document.getElementById('mmBtnToStep2');
        if (btnNext) {
          btnNext.onclick = () => {
            const topicEl = document.getElementById('mmInputTopic');
            const brandEl = document.getElementById('mmInputBrand');
            const topic = (topicEl && topicEl.value.trim()) || self.project.title;
            const brand = (brandEl && brandEl.value.trim()) || self.project.brand;
            self.project.title = topic;
            self.project.brand = brand;

            const masterPrompt = self.generateClaudePrompt(topic, brand, self.selectedRatio, self.durationSeconds, self.selectedTemplate);

            // 1. Copy to Clipboard
            if (navigator.clipboard) {
              navigator.clipboard.writeText(masterPrompt).catch(() => {});
            }

            // 2. Open Claude in New Tab
            try {
              window.open('https://claude.ai/new', '_blank');
            } catch (e) {
              console.log('Pop-up blocked or not allowed:', e);
            }

            // 3. User feedback
            if (typeof showToast === 'function') {
              showToast('প্রম্পট কপি হয়েছে ও Claude খোলা হয়েছে!', 'Claude-এ পেস্ট (Ctrl+V) করে পাঠান। এরপর কপি করা উত্তরটি এখানে দিন।');
            }

            self.wizardStep = 2;
            self.updateView();
          };
        }
      } else {
        // Step 2 Events
        const btnBack = document.getElementById('mmBtnBackToStep1');
        const btnBack2 = document.getElementById('mmBtnBackStep1');
        if (btnBack) btnBack.onclick = () => { self.wizardStep = 1; self.updateView(); };
        if (btnBack2) btnBack2.onclick = () => { self.wizardStep = 1; self.updateView(); };

        const btnDemoStep2 = document.getElementById('mmBtnDirectDemoStep2');
        if (btnDemoStep2) {
          btnDemoStep2.onclick = () => {
            self.currentView = 'studio';
            self.updateView();
          };
        }

        const btnPaste = document.getElementById('mmBtnPasteClipboard');
        if (btnPaste) {
          btnPaste.onclick = async () => {
            try {
              if (navigator.clipboard) {
                const text = await navigator.clipboard.readText();
                const jsonEl = document.getElementById('mmJsonInput');
                if (jsonEl) jsonEl.value = text;
                self.parseAndBuild(text);
              }
            } catch (err) {
              if (typeof showToast === 'function') showToast('ক্লিপবোর্ড নোটিশ', 'নিচের বক্সে সরাসরি পেস্ট (Ctrl+V) করুন।');
            }
          };
        }

        const btnBuild = document.getElementById('mmBtnBuildVideo');
        if (btnBuild) {
          btnBuild.onclick = () => {
            const jsonEl = document.getElementById('mmJsonInput');
            const text = jsonEl ? jsonEl.value.trim() : '';
            if (!text) {
              self.currentView = 'studio';
              self.updateView();
              return;
            }
            self.parseAndBuild(text);
          };
        }
      }
    },

    bindHeroLivePreview: function () {
      const self = this;
      const btn = document.getElementById('mmBtnHeroLivePreview');
      if (btn) {
        btn.onclick = () => {
          self.playSfx('whoosh');
          if (typeof showToast === 'function') {
            const t = self.templates.find(item => item.id === self.selectedTemplate) || self.templates[0];
            showToast('লাইভ প্রিভিউ!', `"${t.name}" স্টাইল প্রিভিউ চালু করা হয়েছে।`);
          }
        };
      }
    },

    // Ultra-Accurate Global Standard Master Prompt Generator
    generateClaudePrompt: function (topic, brand, ratio, duration, templateId) {
      topic = topic || (document.getElementById('mmInputTopic') ? document.getElementById('mmInputTopic').value.trim() : '') || 'নোভা এক্স ওয়ান স্মার্টওয়াচ';
      brand = brand || (document.getElementById('mmInputBrand') ? document.getElementById('mmInputBrand').value.trim() : '') || this.project.brand || 'Nova';
      ratio = ratio || this.selectedRatio || '16:9';
      duration = duration || this.durationSeconds || 25;
      templateId = templateId || this.selectedTemplate || 'keynote';

      const tpl = this.templates.find(t => t.id === templateId) || this.templates[0];
      const cleanTitle = String(topic).replace(/\\n/g, ' ').substring(0, 40);
      const minutes = (duration / 60).toFixed(1);

      // Calculate ideal scenes count based on duration (3.0s to 4.5s per scene)
      const sceneDuration = 3.6;
      const sceneCount = Math.max(4, Math.round(duration / sceneDuration));

      return `তুমি একজন আন্তর্জাতিক মানের মোশন গ্রাফিক্স ডিরেক্টর, অ্যাওয়ার্ড-উইনিং স্ক্রিপ্টরাইটার এবং অ্যানিমেশন ইঞ্জিনিয়ার।
তুমি আন্তর্জাতিক ব্র্যান্ডগুলোর (Apple Keynote, Stripe, Nike, Vox Motion) স্ট্যান্ডার্ডে আকর্ষণীয় মোশন ভিডিও স্ক্রিপ্ট তৈরি করো।

নিচের স্পেসিফিকেশন অনুযায়ী একটি উচ্চমানের মোশন ভিডিও প্রজেক্ট JSON তৈরি করো:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[প্রজেক্ট স্পেসিফিকেশন]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• বিষয় (Topic): ${topic}
• ব্র্যান্ড বা পেজের নাম: ${brand}
• ভিডিওর স্ক্রিন সাইজ (Aspect Ratio): ${ratio} (১৬:৯ YouTube / ৯:১৬ Reels / ১:১ Post / ৪:৫ Feed)
• ভিডিওর মোট সময়কাল: ${duration} সেকেন্ড (${minutes} মিনিট)
• মোট দৃশ্যের সংখ্যা (Scene Count): ${sceneCount}টি সুবিন্যস্ত দৃশ্য (প্রতিটি দৃশ্য ৩.০ থেকে ৪.২ সেকেন্ড)
• নির্ধারিত ভিজ্যুয়াল স্টাইল (Visual Theme): "${tpl.name}" (${tpl.category.toUpperCase()})
• স্টাইল নান্দনিকতা: ${tpl.desc}
• প্রস্তাবিত কালার প্যালেট:
  - ব্যাকগ্রাউন্ড: ${tpl.bg}
  - টেক্সট কালার: ${tpl.fg}
  - অ্যাকসেন্ট হাইলাইট: ${tpl.accent}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[ভিজ্যুয়াল ও ভয়েস ওভারের শতভাগ নিখুঁত সমন্বয়ের নিয়মাবলী]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
১. **দৃশ্যের বিষয়বস্তু ও ভয়েসের ১০০% মিল (Tight Sync):**
   প্রতিটি দৃশ্যে যা স্ক্রিনে বড় হরফে দেখানো হবে, ভয়েস ওভারে ঠিক সেই পয়েন্টটিই আকর্ষণীয় বাংলায় বর্ণনা করতে হবে। কোনো বিভ্রান্তিকর বা অপ্রাসঙ্গিক কথা বলা যাবে না।

২. **ব্র্যাকেট হাইলাইট সিনট্যাক্স ([কী-ওয়ার্ড]):**
   প্রতিটি দৃশ্যের শিরোনাম (headline)-এ মূল ফোকাস বা আকর্ষণীয় শব্দকে অবশ্যই [তৃতীয় বন্ধনী] দিয়ে ঘিরে দিতে হবে (যেমন: "নোভা [এক্সট্রা ওয়ান]", "[৮৮৮,৯৯৯] টাকা অফার", "[৭ দিন] ব্যাটারি লাইফ")। এই শব্দগুলো অ্যাপে স্বয়ংক্রিয়ভাবে অ্যাকসেন্ট রঙে জাম্বো সাইজে অ্যানিমেটেড হবে।

৩. **আকর্ষণীয় ও সাবলীল বাংলা ভয়েস ওভার (Natural High-Converting Voiceover):**
   ভয়েস ওভারটি হবে আন্তর্জাতিক স্ট্যান্ডার্ডের—স্মার্ট, প্রফেশনাল, স্পষ্ট ও আবেগপূর্ণ বাংলা। প্রতিটি দৃশ্যের ভয়েস লাইন এমনভাবে লিখবে যেন নির্ধারিত ৩-৪ সেকেন্ডে স্বাভাবিক গতিতে স্পষ্টভাবে বলা যায় (প্রতি সেকেন্ডে ২.৫ থেকে ৩টি বাংলা শব্দ)।

৪. **লেআউটের বৈচিত্র্য (Layout Variety):**
   সব দৃশ্য একই লেআউটে রাখবে না। ক্রমানুসারে বিভিন্ন দৃশ্যে বিভিন্ন লেআউট ব্যবহার করবে:
   - "title" (ইন্ট্রো বা বড় শিরোনাম)
   - "big_type" (বড় শব্দ বা চমকপ্রদ তথ্য)
   - "offer" (মূল্য ছাড় বা অফার)
   - "metrics" (সংখ্যা বা রেটিং কাউন্টার)
   - "list" (ফিচারের তালিকা)
   - "quote" (উদ্ধৃতি বা ট্যাগলাইন)
   - "chart" (গ্রাফ বা পরিসংখ্যান)
   - "cta" (কল টু অ্যাকশন বা শেষ ডাক)

৫. **এনট্রান্স অ্যানিমেশন:**
   প্রতিটি দৃশ্যের মুড অনুযায়ী অ্যানিমেশন নির্বাচন করবে: "zoom_pop", "slide_up", "mask_reveal", "typewriter", "pop", "float"।

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[আউটপুট ফরম্যাট - শুধুমাত্র ভ্যালিড JSON প্রদান করো, কোনো ভূমিকা বা বাড়তি কথা ছাড়া]:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
\`\`\`json
{
  "wm": "video",
  "v": 1,
  "title": "${cleanTitle}",
  "brand": "${brand}",
  "aspectRatio": "${ratio}",
  "durationSeconds": ${duration},
  "style": "${tpl.id}",
  "primaryColor": "${tpl.fg}",
  "accentColor": "${tpl.accent}",
  "scenes": [
    {
      "id": 1,
      "duration": 3.5,
      "style": "${tpl.id}",
      "layoutType": "title",
      "icon": "⚡",
      "badge": "পরিচিতি",
      "headline": "${brand} [নতুন উদ্ভাবন]",
      "subhead": "পরিচয় করিয়ে দিচ্ছি পরবর্তী প্রজন্মের প্রযুক্তি",
      "script": "পরিচয় করিয়ে দিচ্ছি, নতুন ${brand}। আপনার দৈনন্দিন জীবনের আধুনিক সঙ্গী।",
      "speaker": "কথক",
      "bgColor": "${tpl.bg}",
      "accentColor": "${tpl.accent}",
      "textColor": "${tpl.fg}",
      "entranceAnim": "zoom_pop",
      "transition": "fade"
    }
  ]
}
\`\`\``;
    },

    // Ultra-Resilient Claude Output & JSON Parser and Scene Builder (Issue 3)
    parseAndBuild: function (rawText) {
      const self = this;
      if (!rawText || typeof rawText !== 'string') {
        self.currentView = 'studio';
        self.updateView();
        return;
      }

      let parsed = null;
      let text = rawText.trim();

      // 1. Remove markdown code blocks if wrapped in ```json ... ``` or ``` ... ```
      text = text.replace(/```(?:json)?([\s\S]*?)```/gi, '$1').trim();

      // 2. Try direct JSON parse
      try {
        parsed = JSON.parse(text);
      } catch (e1) {
        // 3. Try finding outermost { ... }
        const firstBrace = text.indexOf('{');
        const lastBrace = text.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          try {
            const sub = text.substring(firstBrace, lastBrace + 1);
            parsed = JSON.parse(sub);
          } catch (e2) {
            // Try cleaning trailing commas
            try {
              const cleaned = text.substring(firstBrace, lastBrace + 1)
                .replace(/,\s*([\]}])/g, '$1')
                .replace(/(\w+)\s*:/g, '"$1":');
              parsed = JSON.parse(cleaned);
            } catch (e3) {}
          }
        }

        // 4. Try finding outermost [ ... ]
        if (!parsed) {
          const firstBracket = text.indexOf('[');
          const lastBracket = text.lastIndexOf(']');
          if (firstBracket !== -1 && lastBracket > firstBracket) {
            try {
              parsed = JSON.parse(text.substring(firstBracket, lastBracket + 1));
            } catch (e4) {
              try {
                const cleaned = text.substring(firstBracket, lastBracket + 1)
                  .replace(/,\s*([\]}])/g, '$1');
                parsed = JSON.parse(cleaned);
              } catch (e5) {}
            }
          }
        }
      }

      // 5. If JSON parsing still failed, use Regex Extraction for scenes
      let scenes = [];
      if (parsed) {
        if (Array.isArray(parsed)) {
          scenes = parsed;
        } else if (parsed.scenes && Array.isArray(parsed.scenes)) {
          scenes = parsed.scenes;
          if (parsed.title) self.project.title = parsed.title;
          if (parsed.brand) self.project.brand = parsed.brand;
          if (parsed.template) self.selectedTemplate = parsed.template;
        }
      }

      // If no valid scenes yet, regex find objects containing "headline" or "title" or "text"
      if (!scenes || scenes.length === 0) {
        const sceneRegex = /\{[^{}]*(?:headline|title|text|subhead|voiceover|vo)[^{}]*\}/gi;
        const matches = text.match(sceneRegex);
        if (matches && matches.length > 0) {
          matches.forEach(m => {
            try {
              const c = m.replace(/,\s*([\]}])/g, '$1');
              const obj = JSON.parse(c);
              if (obj) scenes.push(obj);
            } catch (err) {
              const hl = (m.match(/"?headline"?\s*:\s*"([^"]+)"/i) || [])[1] || '';
              const sh = (m.match(/"?subhead"?\s*:\s*"([^"]+)"/i) || [])[1] || '';
              const vo = (m.match(/"?(?:voiceover|vo)"?\s*:\s*"([^"]+)"/i) || [])[1] || '';
              if (hl || sh || vo) {
                scenes.push({ headline: hl, subhead: sh, voiceover: vo });
              }
            }
          });
        }
      }

      // Fallback: If still no scenes, parse plain text line-by-line
      if (!scenes || scenes.length === 0) {
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('//') && !l.startsWith('#'));
        if (lines.length > 0) {
          for (let i = 0; i < lines.length; i += 2) {
            scenes.push({
              badge: `দৃশ্য ${Math.floor(i / 2) + 1}`,
              headline: lines[i] || '',
              subhead: lines[i + 1] || '',
              voiceover: lines[i] + ' ' + (lines[i + 1] || ''),
              duration: 3
            });
          }
        }
      }

      // If still empty, keep default scenes
      if (!scenes || scenes.length === 0) {
        scenes = self.project.scenes || [];
      }

      // Normalize each scene
      self.project.scenes = scenes.map((s, idx) => ({
        id: s.id || `scene_${Date.now()}_${idx}`,
        badge: s.badge || `দৃশ্য ${idx + 1}`,
        headline: s.headline || s.title || `দৃশ্য ${idx + 1}`,
        subhead: s.subhead || s.subtitle || '',
        voiceover: s.voiceover || s.vo || s.narration || '',
        duration: parseFloat(s.duration) || 3,
        style: s.style || self.selectedTemplate || 'keynote',
        bg: s.bg || '',
        fg: s.fg || ''
      }));

      // Play transition sfx & toast
      self.playSfx('whoosh');
      if (typeof showToast === 'function') {
        showToast('ভিডিও তৈরি সম্পন্ন!', `${self.project.scenes.length}টি দৃশ্য লোড করা হয়েছে।`);
      }

      // Switch to studio view
      self.currentView = 'studio';
      self.wizardStep = 1;
      self.activeSceneIndex = 0;
      self.currentTime = 0;
      self.updateView();
      self.setupCanvas();
      self.renderCanvas();
    },

    renderStudioHtml: function () {
      const curScene = this.project.scenes[this.activeSceneIndex] || this.project.scenes[0] || {};
      const totalScenes = this.project.scenes.length;

      return `
      <div class="mm-studio-wrap">
        <!-- Top Bar -->
        <div class="mm-studio-topbar">
          <div class="mm-topbar-left">
            <button type="button" id="mmBtnBackWizard" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:700">
              ‹ নতুন ভিডিও
            </button>
            <div class="mm-topbar-logo">
              <span style="color:#eab308;font-size:18px">▶</span>
              <span>Magic Motion Studio Pro</span>
            </div>
            <div style="font-size:13px;color:#94a3b8;border-left:1px solid #28354f;padding-left:12px;font-weight:600">
              ${this.project.title}
            </div>
          </div>

          <div class="mm-topbar-right">
            <button type="button" id="mmBtnUndo" title="Undo" style="background:transparent;border:none;color:#94a3b8;font-size:16px;cursor:pointer">↩</button>
            <button type="button" id="mmBtnRedo" title="Redo" style="background:transparent;border:none;color:#94a3b8;font-size:16px;cursor:pointer">↪</button>
            <button type="button" id="mmBtnQuickSettings" style="background:#161f31;border:1px solid #28354f;color:#cbd5e1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer">
              ⚙ সেটিংস
            </button>
            <button type="button" class="mm-gold-btn" id="mmBtnExport" style="padding:6px 20px;font-size:13px;border-radius:8px">
              <span>⬇ এক্সপোর্ট</span>
            </button>
          </div>
        </div>

        <!-- 3-Column Workspace -->
        <div class="mm-workspace">
          <!-- Column 1: Left Dock -->
          <div class="mm-left-dock">
            <button type="button" class="mm-dock-btn ${this.dockTab === 'design' ? 'active' : ''}" data-dock="design" id="mmDockDesign">
              <span style="font-size:18px">🎨</span>
              <span>ডিজাইন</span>
            </button>
            <button type="button" class="mm-dock-btn ${this.dockTab === 'audio' ? 'active' : ''}" data-dock="audio" id="mmDockAudio">
              <span style="font-size:18px">🎵</span>
              <span>শব্দ</span>
            </button>
            <button type="button" class="mm-dock-btn ${this.dockTab === 'ai' ? 'active' : ''}" data-dock="ai" id="mmDockAi">
              <span style="font-size:18px">🪄</span>
              <span>AI সাহায্য</span>
            </button>
          </div>

          <!-- Column 1 (Drawer): Left Drawer Content -->
          <div class="mm-left-drawer" id="mmLeftDrawer">
            ${this.renderDrawerContent(this.dockTab)}
          </div>

          <!-- Column 2: Center Live Canvas Stage -->
          <div class="mm-center-stage">
            <div class="mm-canvas-holder" id="mmCanvasContainer">
              <canvas id="mmLiveCanvas"></canvas>
            </div>
            <div class="mm-stage-bottom-info">
              <span>${this.project.aspectRatio}</span>
              <span>•</span>
              <span>দৃশ্য ${this.activeSceneIndex + 1} / ${totalScenes}</span>
              <span>•</span>
              <span style="color:#64748b">Space চেপে চালান / থামান</span>
            </div>
          </div>

          <!-- Column 3: Right Property Inspector -->
          <div class="mm-right-inspector">
            <div class="mm-inspector-header">
              <div style="font-weight:700;font-size:13px;color:#f8fafc">
                দৃশ্য ${this.activeSceneIndex + 1} / ${totalScenes} • ${curScene.duration || 3.4}s
              </div>
              <div style="display:flex;gap:6px">
                <button type="button" id="mmBtnPrevScene" title="আগের দৃশ্য" style="background:#161f31;border:none;color:#cbd5e1;padding:4px 8px;border-radius:4px;cursor:pointer">◀</button>
                <button type="button" id="mmBtnNextScene" title="পরের দৃশ্য" style="background:#161f31;border:none;color:#cbd5e1;padding:4px 8px;border-radius:4px;cursor:pointer">▶</button>
                <button type="button" id="mmBtnDupScene" title="ডুপ্লিকেট দৃশ্য" style="background:#161f31;border:none;color:#cbd5e1;padding:4px 8px;border-radius:4px;cursor:pointer">📋</button>
                <button type="button" id="mmBtnDelScene" title="ডিলিট দৃশ্য" style="background:#161f31;border:none;color:#ef4444;padding:4px 8px;border-radius:4px;cursor:pointer">🗑</button>
              </div>
            </div>

            <!-- Inspector Tabs (Images 2, 5, 6, 7) -->
            <div class="mm-inspector-tabs">
              <button type="button" class="mm-itab ${this.inspectorTab === 'text' ? 'active' : ''}" data-itab="text">📝 লেখা</button>
              <button type="button" class="mm-itab ${this.inspectorTab === 'icon' ? 'active' : ''}" data-itab="icon">${this.selectedType === '2.5d' ? '👥 চরিত্র ও ক্যামেরা' : '⭐ আইকন'}</button>
              <button type="button" class="mm-itab ${this.inspectorTab === 'layout' ? 'active' : ''}" data-itab="layout">📐 দৃশ্যের ধরন</button>
              <button type="button" class="mm-itab ${this.inspectorTab === 'timing' ? 'active' : ''}" data-itab="timing">⏱️ সময় ও নড়াচড়া</button>
            </div>

            <!-- Inspector Body Content -->
            <div class="mm-inspector-body" id="mmInspectorBody">
              ${this.renderInspectorBody(this.inspectorTab)}
            </div>
          </div>
        </div>

        <!-- Bottom Multi-Track Timeline (Images 2, 8) -->
        <div class="mm-timeline-bar">
          <div class="mm-timeline-controls">
            <div class="mm-tl-actions-left">
              <button type="button" id="mmBtnAddScene" style="background:#161e31;border:1px solid #28354f;color:#eab308;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer">
                + দৃশ্য
              </button>
              <button type="button" id="mmBtnDupSceneBar" title="ডুপ্লিকেট" style="background:transparent;border:none;color:#cbd5e1;cursor:pointer;font-size:13px">📋</button>
              <button type="button" id="mmBtnPrevSceneBar" title="আগের দৃশ্য" style="background:transparent;border:none;color:#cbd5e1;cursor:pointer;font-size:12px">◀</button>
              <button type="button" id="mmBtnNextSceneBar" title="পরের দৃশ্য" style="background:transparent;border:none;color:#cbd5e1;cursor:pointer;font-size:12px">▶</button>
              <button type="button" id="mmBtnDelSceneBar" title="ডিলিট" style="background:transparent;border:none;color:#ef4444;cursor:pointer;font-size:13px">🗑</button>
            </div>

            <div class="mm-tl-actions-center">
              <button type="button" class="mm-play-circle-btn" id="mmBtnPlay">
                <span id="mmPlayIcon">▶</span>
              </button>
              <div style="font-size:12px;font-weight:700;color:#f8fafc;min-width:70px" id="mmTimeDisplay">
                0:00 / 0:19
              </div>
            </div>

            <div class="mm-tl-actions-right">
              <span style="font-size:12px;color:#94a3b8">🔊</span>
              <input type="range" min="0" max="100" value="${this.project.bgmVolume}" id="mmTlVolume" style="width:70px;accent-color:#eab308" />
              <button type="button" id="mmBtnFitTimeline" style="background:#161e31;border:1px solid #28354f;color:#cbd5e1;padding:3px 8px;border-radius:4px;font-size:11px;cursor:pointer">
                পুরোটা
              </button>
            </div>
          </div>

          <!-- Draggable Timeline Scrubber -->
          <div class="mm-timeline-scrubber" id="mmTimelineScrubber">
            <div class="mm-timeline-progress" id="mmTimelineProgress"></div>
            <div class="mm-timeline-playhead" id="mmTimelinePlayhead"></div>
          </div>

          <!-- Multi-Tracks: Track 1 (Scenes) & Track 2 (Dialogue) -->
          <div class="mm-timeline-tracks">
            <div class="mm-track-row">
              <div class="mm-track-label">🎞 দৃশ্য</div>
              <div class="mm-track-scenes" id="mmTrackScenes">
                ${this.renderTimelineScenes()}
              </div>
            </div>

            <div class="mm-track-row">
              <div class="mm-track-label">💬 সংলাপ</div>
              <div class="mm-track-voice" id="mmTrackVoice">
                ${this.renderTimelineVoice()}
              </div>
            </div>
          </div>
        </div>
      </div>
      `;
    },

    // ──────────────────────────────────────────────────────────────────────────
    // DRAWER CONTENT GENERATION (Design, Audio, AI Tabs)
    // ──────────────────────────────────────────────────────────────────────────
    renderDrawerContent: function (dock) {
      const curScene = this.project.scenes[this.activeSceneIndex] || {};

      if (dock === 'design') {
        // Image 2: 4 Sub-Tabs: স্টাইল, ব্র্যান্ড, লেখা ও রং, ভিডিওর মাপ
        return `
        <div class="mm-drawer-subtabs">
          <button type="button" class="mm-dtab ${this.designSubTab === 'style' ? 'active' : ''}" data-dsub="style">🎨 স্টাইল</button>
          <button type="button" class="mm-dtab ${this.designSubTab === 'brand' ? 'active' : ''}" data-dsub="brand">🏷 ব্র্যান্ড</button>
          <button type="button" class="mm-dtab ${this.designSubTab === 'fonts' ? 'active' : ''}" data-dsub="fonts">🔤 লেখা ও রং</button>
          <button type="button" class="mm-dtab ${this.designSubTab === 'ratio' ? 'active' : ''}" data-dsub="ratio">📐 ভিডিওর মাপ</button>
        </div>

        <div id="mmDrawerSubContent">
          ${this.renderDesignSubTabContent(this.designSubTab)}
        </div>
        `;
      } else if (dock === 'audio') {
        // Image 3: 3 Sub-Tabs: ব্যাকগ্রাউন্ড মিউজিক, ভয়েস, ইফেক্ট শব্দ
        return `
        <div class="mm-drawer-subtabs">
          <button type="button" class="mm-dtab ${this.audioSubTab === 'bgm' ? 'active' : ''}" data-asub="bgm">🎵 ব্যাকগ্রাউন্ড মিউজিক</button>
          <button type="button" class="mm-dtab ${this.audioSubTab === 'voice' ? 'active' : ''}" data-asub="voice">🎙️ ভয়েস</button>
          <button type="button" class="mm-dtab ${this.audioSubTab === 'sfx' ? 'active' : ''}" data-asub="sfx">🔊 ইফেক্ট শব্দ</button>
        </div>

        <div id="mmAudioSubContent">
          ${this.renderAudioSubTabContent(this.audioSubTab)}
        </div>
        `;
      } else {
        // Image 4: AI Assistant Tab
        return `
        <div>
          <div style="font-weight:700;font-size:14px;color:#f8fafc;margin-bottom:6px">🪄 AI সাহায্য</div>
          <div style="font-size:11px;color:#94a3b8;line-height:1.4;margin-bottom:12px">
            পুরো ভিডিও বা বর্তমান দৃশ্যকে এক ক্লিকে আপগ্রেড করুন
          </div>

          <div style="font-size:12px;color:#cbd5e1;font-weight:700;margin-bottom:6px">
            Claude-কে বলুন কী বদলাবেন:
          </div>
          <textarea class="mm-textarea" id="mmAiInstruction" style="min-height:90px" placeholder="সাধারণ ভাষায় লিখুন — Claude নতুন করে সাজিয়ে দেবে। যেমন: এই দৃশ্যের লেখা আরো আকর্ষণীয় করো, বা ৩ নম্বর দৃশ্যে একটা চার্ট দাও"></textarea>

          <div style="margin-top:12px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">কোথায় বদলাবে:</div>
            <div style="display:flex;gap:10px">
              <button type="button" class="mm-opt-btn ${this.aiTargetScope === 'scene' ? 'active' : ''}" id="mmScopeScene" style="flex:1;padding:8px">
                <span>শুধু দৃশ্য ${this.activeSceneIndex + 1}</span>
              </button>
              <button type="button" class="mm-opt-btn ${this.aiTargetScope === 'video' ? 'active' : ''}" id="mmScopeVideo" style="flex:1;padding:8px">
                <span>পুরো ভিডিও</span>
              </button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px">
            <button type="button" class="mm-gold-btn" id="mmBtnAiCopyClaude" style="justify-content:center;padding:10px;font-size:13px;border-radius:8px">
              <span>কপি করে Claude খুলুন ↗</span>
            </button>
            <button type="button" class="mm-opt-btn" id="mmBtnAiPasteClaude" style="padding:10px;justify-content:center">
              <span>📋 Claude-এর উত্তর বসান</span>
            </button>
          </div>

          <!-- Developer JSON Accordion -->
          <div style="margin-top:20px;border-top:1px solid #1e293b;padding-top:10px">
            <div class="mm-collapse-header" id="mmToggleJson">
              <span>ডেভেলপারদের জন্য: JSON কোড</span>
              <span id="mmJsonArrow">▾</span>
            </div>
            <div id="mmJsonAreaWrap" style="display:none;margin-top:8px">
              <textarea class="mm-textarea" id="mmRawJsonEditor" style="min-height:160px;font-family:monospace;font-size:11px">${JSON.stringify(this.project, null, 2)}</textarea>
              <button type="button" id="mmBtnApplyJson" class="mm-opt-btn" style="margin-top:6px;width:100%;padding:6px;color:#38bdf8">
                ✔ JSON প্রজেক্টে প্রয়োগ করুন
              </button>
            </div>
          </div>
        </div>
        `;
      }
    },

    renderDesignSubTabContent: function (sub) {
      const curScene = this.project.scenes[this.activeSceneIndex] || {};

      if (sub === 'style') {
        // Image 2: Keynote Stage active card + Live Preview button + categories
        const curTpl = this.templates.find(t => t.id === curScene.style) || this.templates[0];
        return `
        <div>
          <!-- Active Style Hero Card (Image 2) -->
          <div style="background:#121929;border:1.5px solid #eab308;border-radius:10px;padding:12px;margin-bottom:14px">
            <div style="display:flex;gap:10px;align-items:center">
              <div style="width:50px;height:65px;border-radius:6px;background:${curTpl.bg};color:${curTpl.fg};display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;box-shadow:inset 0 0 10px rgba(0,0,0,0.5)">
                ${curScene.icon || '⚡'}
              </div>
              <div style="flex:1">
                <div style="font-weight:800;font-size:13px;color:#f8fafc">${curTpl.name}</div>
                <div style="font-size:10px;color:#94a3b8;margin:2px 0 6px 0;line-height:1.3">${curTpl.desc}</div>
                <button type="button" id="mmBtnLivePreviewTpl" style="background:#eab308;color:#0b0f19;border:none;border-radius:4px;padding:3px 10px;font-size:10.5px;font-weight:700;cursor:pointer">
                  ► লাইভ প্রিভিউ
                </button>
              </div>
            </div>
          </div>

          <!-- Category filter pills (8 Categories - 214 Styles) -->
          <div class="mm-pill-row">
            <button type="button" class="mm-pill active" data-drawer-cat="all">সব (২১৪)</button>
            <button type="button" class="mm-pill" data-drawer-cat="promo">Kinetic Promo (৩০)</button>
            <button type="button" class="mm-pill" data-drawer-cat="saas">Tech / SaaS (২৮)</button>
            <button type="button" class="mm-pill" data-drawer-cat="retro">Retro & Vintage (২৬)</button>
            <button type="button" class="mm-pill" data-drawer-cat="handcrafted">Handcrafted (২৬)</button>
            <button type="button" class="mm-pill" data-drawer-cat="elegant">Elegant & Luxury (২৬)</button>
            <button type="button" class="mm-pill" data-drawer-cat="social">Modern Social (২৬)</button>
            <button type="button" class="mm-pill" data-drawer-cat="explainer">Explainer & Corp (২৬)</button>
            <button type="button" class="mm-pill" data-drawer-cat="spatial3d">3D & Spatial (২৬)</button>
          </div>

          <!-- Grid of templates -->
          <div class="mm-template-grid" id="mmDrawerTemplateGrid">
            ${this.renderTemplateCards()}
          </div>
        </div>
        `;
      } else if (sub === 'brand') {
        return `
        <div>
          <div style="font-size:12px;color:#94a3b8;margin-bottom:4px">ব্র্যান্ডের নাম:</div>
          <input type="text" class="mm-input" id="mmDrawerBrandName" value="${this.project.brand}" />

          <div style="margin-top:12px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:4px">ব্র্যান্ড লোগো (ইমোজি বা সংক্ষেপ):</div>
            <input type="text" class="mm-input" id="mmDrawerBrandLogo" value="${this.project.brandLogo || '✨'}" />
          </div>

          <div style="margin-top:14px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:4px">ব্র্যান্ডের প্রধান রং (Primary Color):</div>
            <input type="color" id="mmDrawerBrandColor" value="${this.project.primaryColor || '#38bdf8'}" style="width:100%;height:38px;border-radius:6px;border:none;cursor:pointer" />
          </div>

          <div style="margin-top:14px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:4px">হাইলাইট রং (Accent Color):</div>
            <input type="color" id="mmDrawerAccentColor" value="${this.project.accentColor || '#eab308'}" style="width:100%;height:38px;border-radius:6px;border:none;cursor:pointer" />
          </div>
        </div>
        `;
      } else if (sub === 'fonts') {
        return `
        <div>
          <div style="font-size:12px;color:#94a3b8;margin-bottom:4px">বাংলা ফন্ট নির্বাচন:</div>
          <select class="mm-select" id="mmFontSelect">
            <option value="'Hind Siliguri', sans-serif">Hind Siliguri (আধুনিক ও স্পষ্ট)</option>
            <option value="'Noto Sans Bengali', sans-serif">Noto Sans Bengali (ক্লিন ও বোল্ড)</option>
            <option value="'Galada', cursive">Galada (বোল্ড ক্যালিগ্রাফি)</option>
            <option value="'Tiro Bangla', serif">Tiro Bangla (সাহিত্য ও মার্জিত)</option>
            <option value="'Kalpurush', sans-serif">Kalpurush (ক্লাসিক বাংলা)</option>
          </select>

          <div style="margin-top:16px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">গ্লোবাল কালার প্যালেট:</div>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button type="button" class="mm-opt-btn" data-palette="midnight" style="align-items:flex-start;padding:8px 12px;text-align:left">
                <div style="font-weight:700;font-size:12px;color:#38bdf8">🌟 Midnight Neon (নীল ও হলুদ)</div>
              </button>
              <button type="button" class="mm-opt-btn" data-palette="crimson" style="align-items:flex-start;padding:8px 12px;text-align:left">
                <div style="font-weight:700;font-size:12px;color:#f43f5e">🔥 Crimson Flame (লাল ও সোনালী)</div>
              </button>
              <button type="button" class="mm-opt-btn" data-palette="emerald" style="align-items:flex-start;padding:8px 12px;text-align:left">
                <div style="font-weight:700;font-size:12px;color:#10b981">🌲 Emerald Forest (সবুজ ও সাদা)</div>
              </button>
            </div>
          </div>
        </div>
        `;
      } else {
        // Aspect Ratio Tab
        return `
        <div>
          <div style="font-size:12px;color:#94a3b8;margin-bottom:8px">ভিডিওর মাপ / অ্যাসপেক্ট রেশিও:</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button type="button" class="mm-opt-btn ${this.project.aspectRatio === '16:9' ? 'active' : ''}" data-stage-ratio="16:9" style="align-items:flex-start;padding:10px;text-align:left">
              <div class="mm-opt-title">📺 ১৬:৯ (YouTube Landscape)</div>
              <div class="mm-opt-desc">বড় স্ক্রিন ও ল্যান্ডস্কেপ প্রিভিউ</div>
            </button>
            <button type="button" class="mm-opt-btn ${this.project.aspectRatio === '9:16' ? 'active' : ''}" data-stage-ratio="9:16" style="align-items:flex-start;padding:10px;text-align:left">
              <div class="mm-opt-title">📱 ৯:১৬ (Reels • Shorts • Story)</div>
              <div class="mm-opt-desc">ভার্টিক্যাল ফুল স্ক্রিন মোবাইল ভিডিও</div>
            </button>
            <button type="button" class="mm-opt-btn ${this.project.aspectRatio === '1:1' ? 'active' : ''}" data-stage-ratio="1:1" style="align-items:flex-start;padding:10px;text-align:left">
              <div class="mm-opt-title">🔳 ১:১ (Square Post)</div>
              <div class="mm-opt-desc">ইনস্টাগ্রাম ও ফেসবুক স্কয়ার পোস্ট</div>
            </button>
            <button type="button" class="mm-opt-btn ${this.project.aspectRatio === '4:5' ? 'active' : ''}" data-stage-ratio="4:5" style="align-items:flex-start;padding:10px;text-align:left">
              <div class="mm-opt-title">📱 ৪:৫ (Social Feed)</div>
              <div class="mm-opt-desc">সোশ্যাল মিডিয়া পোর্ট্রেট ফিড</div>
            </button>
          </div>
        </div>
        `;
      }
    },

    renderAudioSubTabContent: function (sub) {
      if (sub === 'bgm') {
        // Image 1: Category pills + Track Cards with Auto Match & Play Preview
        const bestMatch = this.matchMusicToTopic();
        const activeCategory = this.activeBgmCategory || 'all';

        return `
        <div>
          <!-- Auto Match Music to Topic / Script Button (Image 1) -->
          <button type="button" id="mmBtnAutoMatchBgm" style="background:linear-gradient(135deg, rgba(234, 179, 8, 0.22), rgba(249, 115, 22, 0.22));border:1px solid #eab308;padding:9px 12px;margin-bottom:12px;width:100%;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;text-align:left">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="font-size:16px">🎯</span>
              <div>
                <div style="font-weight:800;font-size:12px;color:#fef08a">বিষয়ের সাথে সুর মেলান (AI Auto Match)</div>
                <div style="font-size:9.5px;color:#94a3b8">স্ক্রিপ্ট অনুযায়ী সেরা ব্যাকগ্রাউন্ড মিউজিক বাছুন</div>
              </div>
            </div>
            <span style="background:#eab308;color:#000;font-size:10.5px;font-weight:900;padding:3px 8px;border-radius:4px">ম্যাচ করুন</span>
          </button>

          <!-- Category Pills (Image 1) -->
          <div class="mm-pill-row" id="mmBgmPillRow">
            <button type="button" class="mm-pill ${activeCategory === 'all' ? 'active' : ''}" data-bgm-cat="all">সব সুর</button>
            <button type="button" class="mm-pill ${activeCategory === 'business' ? 'active' : ''}" data-bgm-cat="business">ব্যবসা ও প্রেজেন্ট</button>
            <button type="button" class="mm-pill ${activeCategory === 'tech' ? 'active' : ''}" data-bgm-cat="tech">প্রযুক্তি</button>
            <button type="button" class="mm-pill ${activeCategory === 'promo' ? 'active' : ''}" data-bgm-cat="promo">বিজ্ঞাপন ও সেল</button>
            <button type="button" class="mm-pill ${activeCategory === 'cinematic' ? 'active' : ''}" data-bgm-cat="cinematic">সিনেমাটিক</button>
            <button type="button" class="mm-pill ${activeCategory === 'kids' ? 'active' : ''}" data-bgm-cat="kids">উৎসব ও কিডস</button>
          </div>

          <!-- Track Cards (Image 1) -->
          <div style="display:flex;flex-direction:column;gap:8px" id="mmBgmTrackList">
            ${this.bgmTracks.map(trk => {
              const isSelected = (this.project.bgmTrack === trk.name) || (!this.project.bgmTrack && trk.id === bestMatch.id);
              const isBest = (bestMatch && bestMatch.id === trk.id);
              const matchesCat = (activeCategory === 'all' || trk.category === activeCategory);
              const displayStyle = matchesCat ? 'flex' : 'none';

              return `
              <div class="mm-opt-btn ${isSelected ? 'active' : ''}" data-bgm-name="${trk.name}" data-bgm-cat="${trk.category}" style="align-items:flex-start;text-align:left;padding:10px;display:${displayStyle};border-color:${isBest ? '#eab308' : ''}">
                <div style="display:flex;justify-content:space-between;width:100%;align-items:center">
                  <div style="display:flex;align-items:center;gap:6px">
                    <span class="mm-opt-title" style="font-size:12.5px">${trk.name}</span>
                    ${isBest ? '<span class="mm-best-match-badge" style="font-size:9.5px;background:#22c55e;color:#000;padding:1px 6px;border-radius:4px;font-weight:900">🎯 সেরা মিল</span>' : (trk.badge ? `<span style="font-size:9.5px;background:#eab308;color:#0b0f19;padding:1px 6px;border-radius:4px;font-weight:700">${trk.badge}</span>` : '')}
                  </div>
                  <div style="display:flex;gap:6px;align-items:center">
                    <button type="button" class="mm-play-track-preview" data-track-id="${trk.id}" style="background:transparent;border:none;color:#eab308;font-size:15px;cursor:pointer;padding:2px 6px" title="শুনুন">▶</button>
                  </div>
                </div>
                <div class="mm-opt-desc" style="margin-top:3px;font-size:10px">${trk.desc}</div>
              </div>
              `;
            }).join('')}
          </div>

          <div style="margin-top:16px;border-top:1px solid #1e293b;padding-top:12px">
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
              <span>মিউজিক ভলিউম</span> <span id="mmBgmVolLabel">${this.project.bgmVolume || 50}%</span>
            </div>
            <input type="range" min="0" max="100" value="${this.project.bgmVolume || 50}" id="mmBgmVolSlider" style="width:100%;accent-color:#eab308" />
          </div>

          <div style="margin-top:12px">
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
              <span>টেম্পো / গতি</span> <span id="mmBgmBpmLabel">${this.project.bgmBpm || 110} BPM</span>
            </div>
            <input type="range" min="80" max="150" value="${this.project.bgmBpm || 110}" id="mmBgmBpmSlider" style="width:100%;accent-color:#eab308" />
          </div>
        </div>
        `;
      } else if (sub === 'voice') {
        // Images 2, 4, 5, 6: Free Voice Engine (0 API Key required) + Gemini Option + Voice Actor Dropdown + All Lines Build Button
        const totalWords = this.project.scenes.reduce((acc, s) => acc + (s.script || s.voiceover || s.headline || '').split(/\s+/).filter(Boolean).length, 0);
        const totalChars = this.project.scenes.reduce((acc, s) => acc + (s.script || s.voiceover || s.headline || '').length, 0);
        const engine = this.voiceEngine || 'free';

        return `
        <div>
          <!-- Voice Engine Pills (Free / Gemini / ElevenLabs / Cartesia / Custom) -->
          <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">ভয়েস ইঞ্জিন:</div>
          <div style="display:flex;gap:6px;margin-bottom:12px;overflow-x:auto;padding-bottom:4px">
            <button type="button" class="mm-pill ${engine === 'free' ? 'active' : ''}" data-vengine="free" style="${engine === 'free' ? 'background:#10b981;color:#fff;border-color:#10b981;font-weight:700' : ''}">⚡ ফ্রি অটো ভয়েস (০ কী)</button>
            <button type="button" class="mm-pill ${engine === 'gemini' ? 'active' : ''}" data-vengine="gemini">🌟 Gemini AI</button>
            <button type="button" class="mm-pill ${engine === 'elevenlabs' ? 'active' : ''}" data-vengine="elevenlabs">ElevenLabs</button>
            <button type="button" class="mm-pill ${engine === 'cartesia' ? 'active' : ''}" data-vengine="cartesia">Cartesia</button>
            <button type="button" class="mm-pill ${engine === 'custom' ? 'active' : ''}" data-vengine="custom">📁 ফাইল</button>
          </div>

          <!-- Positive Status Banner (No API Key Required by Default!) -->
          ${engine === 'free' ? `
            <div style="background:rgba(16, 185, 129, 0.12);border:1px solid #10b981;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:11.5px;color:#6ee7b7;line-height:1.5" id="mmVoiceEngineNotice">
              <div style="font-weight:800;display:flex;align-items:center;gap:6px;margin-bottom:2px">
                <span>✅ ১০০% ফ্রি অটো ভয়েস সক্রিয়</span>
              </div>
              কোনো ElevenLabs বা Cartesia API Key ছাড়াই আপনার স্লাইডের লেখা অনুযায়ী স্বয়ংক্রিয়ভাবে প্রফেশনাল বাংলা ভয়েস তৈরি হবে।
            </div>
          ` : engine === 'gemini' ? `
            <div style="background:rgba(59, 130, 246, 0.12);border:1px solid #3b82f6;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:11.5px;color:#93c5fd;line-height:1.5">
              <div style="font-weight:800;display:flex;align-items:center;gap:6px;margin-bottom:2px">
                <span>🌟 Google Gemini AI ইঞ্জিন</span>
              </div>
              ${this.geminiApiKey ? 'Gemini API Key সংযুক্ত আছে।' : 'সেটিংসে আপনার ফ্রি Google Gemini API Key যোগ করতে পারেন।'}
            </div>
          ` : `
            <div style="background:rgba(234, 179, 8, 0.12);border:1px solid #eab308;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:11.5px;color:#fef08a;line-height:1.5">
              ${engine.toUpperCase()} মোড চালু। সেটিংসে API Key সংযুক্ত করুন।
            </div>
          `}

          <!-- Voice Actor Dropdown (Image 5) -->
          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">কথকের কণ্ঠ বাছুন:</div>
            <select class="mm-select" id="mmVoiceActorSelect">
              <option value="kotha_male" selected>🎙️ কথাশিল্পী - কথক (গম্ভীর ও প্রফেশনাল - পুরুষ বাংলা)</option>
              <option value="kotha_female">🎙️ কথাশিল্পী - অনন্যা (মিষ্টি ও স্পষ্ট - নারী বাংলা)</option>
              <option value="kian">🎙️ Kian - Thoughtful Narrator (বাংলা)</option>
              <option value="arindam">🎙️ Arindam - Reliable Handler (পুরুষ - বাংলা)</option>
              <option value="pooja">🎙️ Pooja - Everyday Assistant (মহিলা - বাংলা)</option>
              <option value="google_bn">🎙️ Google Bangla Voice (প্রাকৃতিক বাংলা কণ্ঠ)</option>
            </select>
          </div>

          <!-- Scenes & Char Count Summary Box -->
          <div style="background:#111827;border:1px solid #1f293d;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:11px;color:#94a3b8">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px">
              <span>মোট দৃশ্য:</span> <strong style="color:#f8fafc">${this.project.scenes.length}টি দৃশ্য</strong>
            </div>
            <div style="display:flex;justify-content:space-between;margin-bottom:4px">
              <span>মোট অক্ষর:</span> <strong style="color:#f8fafc">প্রায় ${totalChars} অক্ষর (${totalWords} শব্দ)</strong>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span>ভয়েস স্ট্যাটাস:</span> <strong style="color:#10b981">${this.project.scenes.filter(s => s.hasVoice).length} / ${this.project.scenes.length}টি প্রস্তুত</strong>
            </div>
          </div>

          <!-- Generate All Lines Button (Image 6) -->
          <button type="button" class="mm-gold-btn" id="mmBtnBuildAllVoices" style="width:100%;justify-content:center;padding:12px;font-size:13.5px;border-radius:8px;box-shadow:0 4px 14px rgba(234,179,8,0.3)">
            <span>✨ সব লাইন বানান (${this.project.scenes.length}টি)</span>
          </button>
          <div style="font-size:10px;color:#64748b;text-align:center;margin-top:6px">
            প্রতিটি দৃশ্যের স্লাইড টপিক ও ন্যারেশন টেক্সট অনুযায়ী অটো ভয়েস তৈরি হবে
          </div>

          <!-- Current Scene Single Preview Button -->
          <div style="margin-top:12px">
            <button type="button" id="mmBtnPreviewVoice" class="mm-opt-btn" style="width:100%;justify-content:center;padding:8px;font-size:11.5px">
              <span>▶ বর্তমান দৃশ্যের ভয়েস প্রিভিউ শুনুন</span>
            </button>
          </div>

          <!-- Bottom API Settings Link (Images 2, 6) -->
          <div style="margin-top:16px;text-align:center">
            <button type="button" id="mmBtnOpenVoiceSettings" style="background:transparent;border:none;color:#94a3b8;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px">
              <span>⚙ API সেটিংস</span>
            </button>
          </div>
        </div>
        `;
      } else {
        // SFX Sub-tab
        return `
        <div>
          <div style="font-size:12px;color:#94a3b8;margin-bottom:8px">সাউন্ড ইফেক্ট লাইব্রেরি (ক্লিক করে শুনুন):</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button type="button" class="mm-opt-btn mm-sfx-btn" data-sfx="whoosh" style="align-items:flex-start;padding:8px 12px;text-align:left">
              <div style="font-weight:700;font-size:12px">💨 Whoosh / ট্রানজিশন সুইশ</div>
            </button>
            <button type="button" class="mm-opt-btn mm-sfx-btn" data-sfx="pop" style="align-items:flex-start;padding:8px 12px;text-align:left">
              <div style="font-weight:700;font-size:12px">🎈 Pop / বাবল টেক্সট পপ</div>
            </button>
            <button type="button" class="mm-opt-btn mm-sfx-btn" data-sfx="ding" style="align-items:flex-start;padding:8px 12px;text-align:left">
              <div style="font-weight:700;font-size:12px">🔔 Ding / সফল নোটিফিকেশন</div>
            </button>
            <button type="button" class="mm-opt-btn mm-sfx-btn" data-sfx="cash" style="align-items:flex-start;padding:8px 12px;text-align:left">
              <div style="font-weight:700;font-size:12px">💰 Cash Register / সেলস অফার</div>
            </button>
          </div>
        </div>
        `;
      }
    },

        // ──────────────────────────────────────────────────────────────────────────
    // INSPECTOR BODY GENERATION (Images 2, 5, 6, 7, 9)
    // ──────────────────────────────────────────────────────────────────────────
    renderInspectorBody: function (tab) {
      const curScene = this.project.scenes[this.activeSceneIndex] || {};

      if (tab === 'text') {
        // Image 2: Headline, Collapsible Size/Color, Subhead, Voice Script
        return `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <div style="font-size:12px;font-weight:700;color:#f8fafc">শিরোনাম (Headline)</div>
            <div style="font-size:10.5px;color:#eab308">[] দিলে রঙিন হবে</div>
          </div>
          <textarea class="mm-textarea" id="mmInspHeadline" style="min-height:75px">${curScene.headline || ''}</textarea>

          <!-- Collapsible Headline Settings (Image 2) -->
          <div class="mm-collapse-header" id="mmToggleHeadStyle">
            <span>⚙ শিরোনাম-এর সাইজ, ফন্ট ও রং</span>
            <span>▾</span>
          </div>
          <div class="mm-collapse-body" id="mmHeadStyleBody" style="display:none">
            <div style="display:flex;gap:10px;align-items:center">
              <span style="font-size:11px;color:#94a3b8">সাইজ:</span>
              <select class="mm-select" id="mmHeadSizeSelect" style="width:110px">
                <option value="80">৮০%</option>
                <option value="100" selected>১০০%</option>
                <option value="120">১২০%</option>
                <option value="150">১৫০%</option>
              </select>
              <input type="color" id="mmHeadColorPicker" value="${curScene.accentColor || '#38bdf8'}" style="width:36px;height:32px;border:none;border-radius:4px;cursor:pointer" title="রং বদলান" />
            </div>
          </div>
        </div>

        <div style="margin-top:12px">
          <div style="font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:4px">নিচের লাইন (Subhead)</div>
          <textarea class="mm-textarea" id="mmInspSubhead" style="min-height:55px">${curScene.subhead || ''}</textarea>

          <div class="mm-collapse-header" id="mmToggleSubStyle">
            <span>⚙ নিচের লাইন-এর সাইজ, ফন্ট ও রং</span>
            <span>▾</span>
          </div>
          <div class="mm-collapse-body" id="mmSubStyleBody" style="display:none">
            <div style="display:flex;gap:10px;align-items:center">
              <span style="font-size:11px;color:#94a3b8">সাইজ:</span>
              <select class="mm-select" id="mmSubSizeSelect" style="width:110px">
                <option value="80">৮০%</option>
                <option value="100" selected>১০০%</option>
                <option value="120">১২০%</option>
              </select>
              <input type="color" id="mmSubColorPicker" value="${curScene.textColor || '#cbd5e1'}" style="width:36px;height:32px;border:none;border-radius:4px;cursor:pointer" title="রং বদলান" />
            </div>
          </div>
        </div>

        <div style="margin-top:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <div style="font-size:12px;font-weight:700;color:#f8fafc">ভয়েসে যা বলা হবে (Narration)</div>
            <span style="font-size:10px;color:#64748b">ঐচ্ছিক</span>
          </div>
          <textarea class="mm-textarea" id="mmInspScript" style="min-height:65px;border-color:#3b82f6">${curScene.script || ''}</textarea>
        </div>
        `;
      } else if (tab === 'icon') {
        // Image 6: 36 Emojis/Icons Grid + Custom Image Upload + Motion Dropdown
        return `
        <div>
          <div style="font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:4px">
            একটি চিহ্ন বাছুন, বা নিজের ছবি দিন
          </div>
          <div class="mm-icon-grid" id="mmIconGrid">
            ${this.iconList.map(ico => `
              <div class="mm-icon-item ${curScene.icon === ico ? 'active' : ''}" data-icon="${ico}">${ico}</div>
            `).join('')}
          </div>

          <div style="margin-top:12px">
            <button type="button" class="mm-opt-btn" id="mmBtnUploadCustomImg" style="width:100%;padding:8px;font-size:12px;flex-direction:row;gap:8px">
              <span>🖼️ নিজের ছবি বা লোগো দিন</span>
            </button>
            <input type="file" id="mmFileHidden" accept="image/*" style="display:none" />
          </div>

          <div style="margin-top:14px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">আইকনের নড়াচড়া (Animation Motion):</div>
            <select class="mm-select" id="mmIconMotionSelect">
              <option value="float" ${curScene.iconMotion === 'float' ? 'selected' : ''}>ভাসা (Smooth Float)</option>
              <option value="shake" ${curScene.iconMotion === 'shake' ? 'selected' : ''}>কাঁপন (Pulse Shake)</option>
              <option value="bounce" ${curScene.iconMotion === 'bounce' ? 'selected' : ''}>বাউন্স (Playful Bounce)</option>
              <option value="spin" ${curScene.iconMotion === 'spin' ? 'selected' : ''}>ঘোরা (Gentle Spin)</option>
            </select>
          </div>
        </div>
        `;
      } else if (tab === 'layout') {
        // Image 5: 12 Layout Cards Grid (H শিরোনাম, বড় শব্দ, আইকন, ছবি, ফোন, অফার, তালিকা...)
        return `
        <div>
          <div style="font-size:12px;font-weight:700;color:#f8fafc;margin-bottom:8px">
            এই দৃশ্যের লেআউট কাঠামো:
          </div>
          <div class="mm-layout-grid" id="mmLayoutGrid">
            ${this.layouts.map(ly => `
              <div class="mm-layout-card ${curScene.layoutType === ly.id ? 'active' : ''}" data-layout="${ly.id}">
                <div class="mm-layout-icon">${ly.icon}</div>
                <div class="mm-layout-label">${ly.name}</div>
              </div>
            `).join('')}
          </div>

          <!-- Background Color Swatches (Image 5) -->
          <div style="margin-top:18px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">পেছনের রং (শুধুমাত্র এই দৃশ্যের জন্য):</div>
            <div class="mm-color-swatches">
              <div class="mm-color-swatch" data-bg="#0f172a" style="background:#0f172a" title="অটো ডার্ক"></div>
              <div class="mm-color-swatch" data-bg="#1e1b4b" style="background:#1e1b4b" title="ডিপ পার্পল"></div>
              <div class="mm-color-swatch" data-bg="#083344" style="background:#083344" title="সিয়াল ব্লু"></div>
              <div class="mm-color-swatch" data-bg="#fef3c7" style="background:#fef3c7" title="ক্রাফট পেপার"></div>
              <div class="mm-color-swatch" data-bg="#14532d" style="background:#14532d" title="চকবোর্ড গ্রিন"></div>
              <input type="color" id="mmSceneCustomBg" value="${curScene.bgColor || '#0f172a'}" style="width:30px;height:30px;border-radius:50%;border:none;cursor:pointer" title="কাস্টম রং" />
            </div>
          </div>
        </div>
        `;
      } else {
        // Image 7: Timing & Animation (সময় ও নড়াচড়া)
        return `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <span style="font-size:12px;font-weight:700;color:#f8fafc">কতক্ষণ দেখাবে</span>
            <span style="font-size:12px;color:#eab308;font-weight:700" id="mmSceneDurLabel">${curScene.duration || 3.4} সেকেন্ড</span>
          </div>
          <input type="range" id="mmSceneDurSlider" min="1.0" max="10.0" step="0.1" value="${curScene.duration || 3.4}" style="width:100%;accent-color:#eab308" />

          <!-- Entrance Animation Select (Image 7) -->
          <div style="margin-top:18px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">লেখা যেভাবে আসবে (Entrance Animation):</div>
            <select class="mm-select" id="mmEntranceSelect">
              <option value="zoom_pop" ${curScene.entranceAnim === 'zoom_pop' ? 'selected' : ''}>✓ জুম (পপ) - Zoom Pop</option>
              <option value="slide_up" ${curScene.entranceAnim === 'slide_up' ? 'selected' : ''}>উঠে আসা - Slide Up</option>
              <option value="mask_reveal" ${curScene.entranceAnim === 'mask_reveal' ? 'selected' : ''}>মাস্ক রিভিল - Mask Reveal</option>
              <option value="fade_in" ${curScene.entranceAnim === 'fade_in' ? 'selected' : ''}>ঝাপসা থেকে - Fade In</option>
              <option value="pop" ${curScene.entranceAnim === 'pop' ? 'selected' : ''}>পপ - Punchy Pop</option>
              <option value="typewriter" ${curScene.entranceAnim === 'typewriter' ? 'selected' : ''}>টাইপরাইটার - Typewriter</option>
              <option value="wave" ${curScene.entranceAnim === 'wave' ? 'selected' : ''}>ঢেউ - Wave Text</option>
            </select>
          </div>

          <!-- Transition Effect (Image 7) -->
          <div style="margin-top:16px">
            <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">দৃশ্য বদলের ইফেক্ট (Scene Transition):</div>
            <div style="display:flex;gap:8px">
              <button type="button" class="mm-opt-btn ${curScene.transition === 'fade' || !curScene.transition ? 'active' : ''}" data-trans="fade" style="padding:8px">
                <span>মোছা (Fade)</span>
              </button>
              <button type="button" class="mm-opt-btn ${curScene.transition === 'slide' ? 'active' : ''}" data-trans="slide" style="padding:8px">
                <span>স্লাইড (Slide)</span>
              </button>
              <button type="button" class="mm-opt-btn ${curScene.transition === 'zoom' ? 'active' : ''}" data-trans="zoom" style="padding:8px">
                <span>জুম (Zoom)</span>
              </button>
            </div>
          </div>
        </div>
        `;
      }
    },

    // ──────────────────────────────────────────────────────────────────────────
    // TIMELINE MULTI-TRACKS GENERATION (Images 2, 7, 8)
    // ──────────────────────────────────────────────────────────────────────────
    renderTimelineScenes: function () {
      return this.project.scenes.map((s, idx) => {
        const isActive = idx === this.activeSceneIndex;
        const cleanHeadline = (s.headline || s.badge || 'দৃশ্য ' + (idx + 1)).replace(/[\[\]\n]/g, ' ');
        return `
        <div class="mm-scene-card ${isActive ? 'active' : ''}" data-scene-idx="${idx}">
          <div class="mm-scene-thumb" style="background:${s.bgColor || '#141c2c'};color:${s.accentColor || '#38bdf8'}">
            <span style="font-size:14px">${s.icon || '⚡'}</span>
            <span style="font-size:8px;opacity:0.8">${s.style || 'keynote'}</span>
          </div>
          <div class="mm-scene-info">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
              <span class="mm-scene-num-badge">${idx + 1}</span>
              <span style="font-size:9.5px;color:#94a3b8">${s.duration || 3.4}s</span>
            </div>
            <div class="mm-scene-card-title">${cleanHeadline}</div>
          </div>
        </div>
        `;
      }).join('');
    },

    renderTimelineVoice: function () {
      return this.project.scenes.map((s, idx) => {
        const isActive = idx === this.activeSceneIndex;
        const speaker = s.speaker || 'কথক';
        let speakerClass = '';
        if (speaker.includes('রাফি')) speakerClass = 'speaker-rafi';
        else if (speaker.includes('বস')) speakerClass = 'speaker-boss';

        return `
        <div class="mm-voice-block ${speakerClass} ${isActive ? 'active' : ''}" data-scene-idx="${idx}" title="${s.script || 'ভয়েস সংলাপ'}">
          💬 ${speaker}: ${s.script ? s.script.substring(0, 15) + '...' : 'কোনো ভয়েস নেই'}
        </div>
        `;
      }).join('');
    },

    // ──────────────────────────────────────────────────────────────────────────
    // STUDIO EVENT BINDINGS (ALL 100% RESPONSIVE)
    // ──────────────────────────────────────────────────────────────────────────
    curScene: function () {
      return this.project.scenes[this.activeSceneIndex] || this.project.scenes[0] || {};
    },

    switchDock: function (dock) {
      this.dockTab = dock;
      document.querySelectorAll('.mm-dock-btn').forEach(b => {
        if (b.getAttribute('data-dock') === dock) b.classList.add('active');
        else b.classList.remove('active');
      });
      const drawer = document.getElementById('mmLeftDrawer');
      if (drawer) {
        drawer.innerHTML = this.renderDrawerContent(dock);
        this.bindDrawerEvents();
      }
    },

    switchAudioSub: function (sub) {
      this.audioSubTab = sub;
      document.querySelectorAll('[data-asub]').forEach(b => {
        if (b.getAttribute('data-asub') === sub) b.classList.add('active');
        else b.classList.remove('active');
      });
      const subContent = document.getElementById('mmAudioSubContent');
      if (subContent) {
        subContent.innerHTML = this.renderAudioSubTabContent(sub);
        this.bindAudioSubEvents();
      }
    },

    switchDesignSub: function (sub) {
      this.designSubTab = sub;
      document.querySelectorAll('[data-dsub]').forEach(b => {
        if (b.getAttribute('data-dsub') === sub) b.classList.add('active');
        else b.classList.remove('active');
      });
      const subContent = document.getElementById('mmDrawerSubContent');
      if (subContent) {
        subContent.innerHTML = this.renderDesignSubTabContent(sub);
        this.bindDrawerSubEvents();
      }
    },

    bindStudioEvents: function () {
      const self = this;

      // Top Bar Settings Button
      const btnQuickSet = document.getElementById('mmBtnQuickSettings');
      if (btnQuickSet) btnQuickSet.onclick = () => self.showSettingsModal();

      // Back to wizard
      const btnBack = document.getElementById('mmBtnBackWizard');
      if (btnBack) btnBack.onclick = () => { self.currentView = 'wizard'; self.wizardStep = 1; self.updateView(); };

      // Left Dock switching
      document.querySelectorAll('.mm-dock-btn').forEach(btn => {
        btn.onclick = () => {
          const d = btn.getAttribute('data-dock');
          self.switchDock(d);
        };
      });

      // Inspector Tabs switching
      document.querySelectorAll('.mm-itab').forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll('.mm-itab').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          self.inspectorTab = btn.getAttribute('data-itab');
          const body = document.getElementById('mmInspectorBody');
          if (body) {
            body.innerHTML = self.renderInspectorBody(self.inspectorTab);
            self.bindInspectorInputs();
          }
        };
      });

      // Timeline Scene Clicks
      document.querySelectorAll('[data-scene-idx]').forEach(el => {
        el.onclick = () => {
          const idx = parseInt(el.getAttribute('data-scene-idx'), 10);
          self.selectScene(idx);
        };
      });

      // Timeline Scrubber Click & Drag
      const scrubber = document.getElementById('mmTimelineScrubber');
      if (scrubber) {
        scrubber.onclick = (e) => {
          const rect = scrubber.getBoundingClientRect();
          const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const totalDur = self.project.scenes.reduce((acc, s) => acc + (s.duration || 3.4), 0);
          self.playbackTime = pos * totalDur;
          self.updateTimelineProgress();
          self.renderCanvas();
        };
      }

      // Add Scene Button
      const btnAdd = document.getElementById('mmBtnAddScene');
      if (btnAdd) {
        btnAdd.onclick = () => {
          const newId = self.project.scenes.length + 1;
          self.project.scenes.push({
            id: newId,
            duration: 3.5,
            style: self.selectedTemplate || 'keynote',
            layoutType: 'title',
            icon: '✨',
            badge: 'নতুন দৃশ্য',
            headline: '[নতুন] ফিচার বা অফার',
            subhead: 'এখানে বিস্তারিত বিবরণ লিখুন',
            script: 'নতুন দৃশ্যের আকর্ষণীয় ভয়েস লাইন।',
            speaker: 'কথক',
            bgColor: '#0f172a',
            accentColor: '#38bdf8',
            textColor: '#f8fafc',
            entranceAnim: 'zoom_pop'
          });
          self.selectScene(self.project.scenes.length - 1);
        };
      }

      // Duplicate Scene Button
      const btnDup1 = document.getElementById('mmBtnDupScene');
      const btnDup2 = document.getElementById('mmBtnDupSceneBar');
      const doDup = () => {
        const cur = self.project.scenes[self.activeSceneIndex];
        if (cur) {
          const clone = JSON.parse(JSON.stringify(cur));
          clone.id = self.project.scenes.length + 1;
          clone.badge = (clone.badge || 'দৃশ্য') + ' (কপি)';
          self.project.scenes.splice(self.activeSceneIndex + 1, 0, clone);
          self.selectScene(self.activeSceneIndex + 1);
        }
      };
      if (btnDup1) btnDup1.onclick = doDup;
      if (btnDup2) btnDup2.onclick = doDup;

      // Delete Scene Button
      const btnDel1 = document.getElementById('mmBtnDelScene');
      const btnDel2 = document.getElementById('mmBtnDelSceneBar');
      const doDel = () => {
        if (self.project.scenes.length <= 1) {
          if (typeof showToast === 'function') showToast('নোটিশ', 'কমপক্ষে একটি দৃশ্য থাকা আবশ্যক।');
          return;
        }
        self.project.scenes.splice(self.activeSceneIndex, 1);
        self.selectScene(Math.max(0, self.activeSceneIndex - 1));
      };
      if (btnDel1) btnDel1.onclick = doDel;
      if (btnDel2) btnDel2.onclick = doDel;

      // Prev / Next Scene Buttons
      const btnPrev1 = document.getElementById('mmBtnPrevScene');
      const btnPrev2 = document.getElementById('mmBtnPrevSceneBar');
      const doPrev = () => self.selectScene(Math.max(0, self.activeSceneIndex - 1));
      if (btnPrev1) btnPrev1.onclick = doPrev;
      if (btnPrev2) btnPrev2.onclick = doPrev;

      const btnNext1 = document.getElementById('mmBtnNextScene');
      const btnNext2 = document.getElementById('mmBtnNextSceneBar');
      const doNext = () => self.selectScene(Math.min(self.project.scenes.length - 1, self.activeSceneIndex + 1));
      if (btnNext1) btnNext1.onclick = doNext;
      if (btnNext2) btnNext2.onclick = doNext;

      // Play / Pause Button
      const btnPlay = document.getElementById('mmBtnPlay');
      if (btnPlay) btnPlay.onclick = () => self.togglePlay();

      // Export Button
      const btnExport = document.getElementById('mmBtnExport');
      if (btnExport) btnExport.onclick = () => self.showExportModal();

      // Bind Sub-panels
      this.bindDrawerEvents();
      this.bindInspectorInputs();
    },

    bindDrawerEvents: function () {
      const self = this;
      if (this.dockTab === 'design') {
        this.bindDrawerSubEvents();
      } else if (this.dockTab === 'audio') {
        this.bindAudioSubEvents();
      }

      // Design Subtabs switching (স্টাইল, ব্র্যান্ড, লেখা ও রং, ভিডিওর মাপ)
      document.querySelectorAll('[data-dsub]').forEach(btn => {
        btn.onclick = () => {
          const s = btn.getAttribute('data-dsub');
          self.switchDesignSub(s);
        };
      });

      // Audio Subtabs switching (BGM, Voice, SFX)
      document.querySelectorAll('[data-asub]').forEach(btn => {
        btn.onclick = () => {
          const s = btn.getAttribute('data-asub');
          self.switchAudioSub(s);
        };
      });

      // AI Drawer Events
      const btnCopyClaude = document.getElementById('mmBtnAiCopyClaude');
      if (btnCopyClaude) {
        btnCopyClaude.onclick = () => {
          const instr = document.getElementById('mmAiInstruction')?.value.trim() || 'এই দৃশ্যের এনিমেশন আরও ভাইরাল করো';
          const scope = self.aiTargetScope === 'scene' ? `দৃশ্য নম্বর ${self.activeSceneIndex + 1}` : 'পুরো ভিডিওর সব দৃশ্য';
          const p = `তুমি একজন মোশন গ্রাফিক্স এক্সপার্ট। নিচের মোশন JSON প্রজেক্টের ${scope}র জন্য এই পরিবর্তন করো: "${instr}"\n\nবর্তমান প্রজেক্ট JSON:\n\`\`\`json\n${JSON.stringify(self.project, null, 2)}\n\`\`\``;
          if (navigator.clipboard) navigator.clipboard.writeText(p);
          if (typeof showToast === 'function') showToast('Claude নির্দেশিকা কপি হয়েছে!', 'Claude-এ পেস্ট করে উত্তরটি নিন।');
        };
      }

      const btnPasteClaude = document.getElementById('mmBtnAiPasteClaude');
      if (btnPasteClaude) {
        btnPasteClaude.onclick = async () => {
          try {
            if (navigator.clipboard) {
              const text = await navigator.clipboard.readText();
              self.parseAndBuild(text);
            }
          } catch(e) {
            const raw = prompt('Claude-এর উত্তর দেওয়া JSON পেস্ট করুন:');
            if (raw) self.parseAndBuild(raw);
          }
        };
      }

      // JSON Accordion toggle
      const toggleJson = document.getElementById('mmToggleJson');
      const jsonWrap = document.getElementById('mmJsonAreaWrap');
      if (toggleJson && jsonWrap) {
        toggleJson.onclick = () => {
          const isOpen = jsonWrap.style.display !== 'none';
          jsonWrap.style.display = isOpen ? 'none' : 'block';
        };
      }

      const btnApplyJson = document.getElementById('mmBtnApplyJson');
      if (btnApplyJson) {
        btnApplyJson.onclick = () => {
          const raw = document.getElementById('mmRawJsonEditor')?.value;
          if (raw) self.parseAndBuild(raw);
        };
      }

      this.bindDrawerSubEvents();
      this.bindAudioSubEvents();
    },

    bindDrawerSubEvents: function () {
      const self = this;

      // Template selection from drawer (Image 7 fix - updates live canvas preview immediately)
      document.querySelectorAll('#mmDrawerTemplateGrid .mm-template-card').forEach(el => {
        el.onclick = () => {
          const tplId = el.getAttribute('data-tpl');
          const curScene = self.project.scenes[self.activeSceneIndex];
          if (curScene) {
            curScene.style = tplId;
            self.selectedTemplate = tplId;
            // Clear any 2.5D override so the canvas renders the chosen motion style
            if (tplId !== 'character_25d') {
              self.selectedType = 'motion';
            }
            const t = self.templates.find(item => item.id === tplId);
            if (t) {
              curScene.bgColor = t.bg;
              curScene.textColor = t.fg;
              curScene.accentColor = t.accent || t.fg;
              self.project.template = tplId;
            }

            // Update active state in grid
            document.querySelectorAll('#mmDrawerTemplateGrid .mm-template-card').forEach(c => c.classList.remove('active'));
            el.classList.add('active');

            // Immediately re-render live canvas preview
            self.renderCanvas();
            self.updateTimeline();
            self.updateInspector();

            // Re-render subtab hero preview box with chosen preset
            const hero = document.getElementById('mmStyleHeroPreview');
            if (hero && t) {
              hero.outerHTML = self.renderStyleHeroPreview(t);
              self.bindHeroLivePreview();
            }

            if (typeof showToast === 'function') {
              showToast('স্টাইল পরিবর্তিত হয়েছে!', `"${t ? t.name : tplId}" স্টাইল প্রিভিউতে লাইভ লোড হয়েছে।`);
            }
          }
        };
      });

      // Live Preview Button on Style Hero Card
      const btnLivePreview = document.getElementById('mmBtnLivePreviewTpl');
      if (btnLivePreview) {
        btnLivePreview.onclick = () => {
          self.playSfx('whoosh');
          self.togglePlay();
        };
      }

      // Category filter pills in drawer
      document.querySelectorAll('[data-drawer-cat]').forEach(pill => {
        pill.onclick = () => {
          document.querySelectorAll('[data-drawer-cat]').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          const cat = pill.getAttribute('data-drawer-cat');
          document.querySelectorAll('#mmDrawerTemplateGrid .mm-template-card').forEach(c => {
            if (cat === 'all' || c.getAttribute('data-category') === cat) {
              c.style.display = 'flex';
            } else {
              c.style.display = 'none';
            }
          });
        };
      });

      // Aspect Ratio change from Drawer
      document.querySelectorAll('[data-stage-ratio]').forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll('[data-stage-ratio]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          self.project.aspectRatio = btn.getAttribute('data-stage-ratio');
          self.setupCanvas();
          self.renderCanvas();
          if (typeof showToast === 'function') {
            showToast('রেশিও পরিবর্তিত হয়েছে!', `${self.project.aspectRatio} সাইজে ক্যানভাস স্কেল করা হয়েছে।`);
          }
        };
      });

      // Brand inputs
      const inBrandName = document.getElementById('mmDrawerBrandName');
      if (inBrandName) inBrandName.oninput = () => { self.project.brand = inBrandName.value; self.renderCanvas(); };

      const inBrandLogo = document.getElementById('mmDrawerBrandLogo');
      if (inBrandLogo) inBrandLogo.oninput = () => { self.project.brandLogo = inBrandLogo.value; self.renderCanvas(); };

      const inBrandColor = document.getElementById('mmDrawerBrandColor');
      if (inBrandColor) inBrandColor.oninput = () => { self.project.primaryColor = inBrandColor.value; self.renderCanvas(); };

      const inAccentColor = document.getElementById('mmDrawerAccentColor');
      if (inAccentColor) inAccentColor.oninput = () => { self.project.accentColor = inAccentColor.value; self.renderCanvas(); };

      // Font Select
      const fontSel = document.getElementById('mmFontSelect');
      if (fontSel) {
        fontSel.onchange = () => {
          self.project.fontFamily = fontSel.value;
          self.renderCanvas();
        };
      }
    },

    bindAudioSubEvents: function () {
      const self = this;

      // 1. Auto Match Music to Topic / Script (Image 1)
      const btnAutoMatchBgm = document.getElementById('mmBtnAutoMatchBgm');
      if (btnAutoMatchBgm) {
        btnAutoMatchBgm.onclick = () => {
          const matched = self.matchMusicToTopic();
          if (matched) {
            self.project.bgmTrack = matched.name;
            self.project.bgmBpm = matched.bpm;

            // Re-render BGM drawer to update active card & badge
            const subContent = document.getElementById('mmAudioSubContent');
            if (subContent && self.audioSubTab === 'bgm') {
              subContent.innerHTML = self.renderAudioSubTabContent('bgm');
              self.bindAudioSubEvents();
            }

            // Play musical preview of matched track
            self.playSynthesizedBgm(matched.id, 4.0);

            if (typeof showToast === 'function') {
              const cleanTopic = self.project.title || 'বর্তমান প্রজেক্ট';
              showToast('মিউজিক ম্যাচ সম্পন্ন!', `"${cleanTopic}"-এর জন্য "${matched.name}" সুর যুক্ত করা হয়েছে।`);
            }
          }
        };
      }

      // 2. BGM Category Pills (Image 1)
      document.querySelectorAll('#mmBgmPillRow .mm-pill').forEach(pill => {
        pill.onclick = () => {
          document.querySelectorAll('#mmBgmPillRow .mm-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          const cat = pill.getAttribute('data-bgm-cat');
          self.activeBgmCategory = cat;
          document.querySelectorAll('#mmBgmTrackList .mm-opt-btn').forEach(c => {
            const trkCat = c.getAttribute('data-bgm-cat');
            if (cat === 'all' || trkCat === cat) {
              c.style.display = 'flex';
            } else {
              c.style.display = 'none';
            }
          });
        };
      });

      // 3. Voice Engine Switch (Images 2, 4)
      document.querySelectorAll('[data-vengine]').forEach(btn => {
        btn.onclick = () => {
          self.voiceEngine = btn.getAttribute('data-vengine');
          const subContent = document.getElementById('mmAudioSubContent');
          if (subContent && self.audioSubTab === 'voice') {
            subContent.innerHTML = self.renderAudioSubTabContent('voice');
            self.bindAudioSubEvents();
          }
        };
      });

      // 4. Generate All Lines Button (Image 6: No ElevenLabs/Cartesia Key Required!)
      const btnBuildAllVoices = document.getElementById('mmBtnBuildAllVoices');
      if (btnBuildAllVoices) {
        btnBuildAllVoices.onclick = () => {
          self.playSfx('ding');
          btnBuildAllVoices.disabled = true;
          btnBuildAllVoices.innerHTML = '<span>⏳ সব লাইনের ভয়েস তৈরি হচ্ছে...</span>';

          setTimeout(() => {
            self.project.scenes.forEach((scene, idx) => {
              const textToSpeak = scene.script || scene.voiceover || (scene.headline ? scene.headline.replace(/[\[\]]/g, '') + '. ' + (scene.subhead || '') : '');
              scene.voiceText = textToSpeak;
              scene.hasVoice = true;
              scene.voiceStatus = 'ready';

              // Estimate realistic speech duration (~2.4 words per second)
              const wordCount = textToSpeak.split(/\s+/).filter(Boolean).length;
              const estDur = Math.max(3.0, parseFloat((wordCount / 2.4).toFixed(1)));
              if (estDur > scene.duration) {
                scene.duration = estDur;
              }
            });

            self.updateTimeline();

            // Refresh voice subtab
            const subContent = document.getElementById('mmAudioSubContent');
            if (subContent && self.audioSubTab === 'voice') {
              subContent.innerHTML = self.renderAudioSubTabContent('voice');
              self.bindAudioSubEvents();
            }

            if (typeof showToast === 'function') {
              showToast('ভয়েস সম্পন্ন!', `সকল ${self.project.scenes.length}টি দৃশ্যের ভয়েস সফলভাবে তৈরি ও সিঙ্ক হয়েছে।`);
            }
          }, 400);
        };
      }

      // 5. Open Voice Settings Modal (Images 2, 3, 6)
      const btnOpenVoiceSettings = document.getElementById('mmBtnOpenVoiceSettings');
      if (btnOpenVoiceSettings) {
        btnOpenVoiceSettings.onclick = () => self.showSettingsModal();
      }

      // Track card selection
      document.querySelectorAll('[data-bgm-name]').forEach(el => {
        el.onclick = () => {
          document.querySelectorAll('[data-bgm-name]').forEach(c => c.classList.remove('active'));
          el.classList.add('active');
          self.project.bgmTrack = el.getAttribute('data-bgm-name');
          self.playSynthesizedBgm(self.project.bgmTrack, 3.0);
        };
      });

      // Track preview button
      document.querySelectorAll('.mm-play-track-preview').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const trkId = btn.getAttribute('data-track-id');
          self.playSynthesizedBgm(trkId, 3.5);
        };
      });

      // BGM Volume
      const volSlider = document.getElementById('mmBgmVolSlider');
      const volLabel = document.getElementById('mmBgmVolLabel');
      if (volSlider) {
        volSlider.oninput = () => {
          self.project.bgmVolume = parseInt(volSlider.value, 10);
          if (volLabel) volLabel.textContent = `${self.project.bgmVolume}%`;
          if (self.bgmGain) self.bgmGain.gain.value = self.project.bgmVolume / 100 * 0.2;
        };
      }

      // Voice preview
      const btnPreviewVoice = document.getElementById('mmBtnPreviewVoice');
      if (btnPreviewVoice) {
        btnPreviewVoice.onclick = () => {
          const curScene = self.project.scenes[self.activeSceneIndex];
          if (curScene && curScene.script && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utt = new SpeechSynthesisUtterance(curScene.script);
            utt.lang = 'bn-BD';
            window.speechSynthesis.speak(utt);
          } else {
            if (typeof showToast === 'function') showToast('ভয়েস প্লেয়ার', curScene.script || 'কোনো ভয়েস লাইন নেই।');
          }
        };
      }

      // SFX buttons
      document.querySelectorAll('.mm-sfx-btn').forEach(btn => {
        btn.onclick = () => {
          const sfxType = btn.getAttribute('data-sfx');
          self.playSfx(sfxType);
        };
      });
    },

    bindInspectorInputs: function () {
      const self = this;
      const curScene = this.project.scenes[this.activeSceneIndex];
      if (!curScene) return;

      // Text tab bindings
      const inHead = document.getElementById('mmInspHeadline');
      if (inHead) inHead.oninput = () => { curScene.headline = inHead.value; self.renderCanvas(); self.updateTimeline(); };

      const inSub = document.getElementById('mmInspSubhead');
      if (inSub) inSub.oninput = () => { curScene.subhead = inSub.value; self.renderCanvas(); };

      const inScript = document.getElementById('mmInspScript');
      if (inScript) inScript.oninput = () => { curScene.script = inScript.value; self.updateTimeline(); };

      // Headline style toggle
      const toggleHead = document.getElementById('mmToggleHeadStyle');
      const headBody = document.getElementById('mmHeadStyleBody');
      if (toggleHead && headBody) {
        toggleHead.onclick = () => {
          headBody.style.display = headBody.style.display === 'none' ? 'block' : 'none';
        };
      }

      const toggleSub = document.getElementById('mmToggleSubStyle');
      const subBody = document.getElementById('mmSubStyleBody');
      if (toggleSub && subBody) {
        toggleSub.onclick = () => {
          subBody.style.display = subBody.style.display === 'none' ? 'block' : 'none';
        };
      }

      const headColor = document.getElementById('mmHeadColorPicker');
      if (headColor) headColor.oninput = () => { curScene.accentColor = headColor.value; self.renderCanvas(); };

      const subColor = document.getElementById('mmSubColorPicker');
      if (subColor) subColor.oninput = () => { curScene.textColor = subColor.value; self.renderCanvas(); };

      // 12 Layout Cards binding (Image 5)
      document.querySelectorAll('#mmLayoutGrid .mm-layout-card').forEach(card => {
        card.onclick = () => {
          document.querySelectorAll('#mmLayoutGrid .mm-layout-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
          curScene.layoutType = card.getAttribute('data-layout');
          self.renderCanvas();
        };
      });

      // 36 Emojis / Icons binding (Image 6)
      document.querySelectorAll('#mmIconGrid .mm-icon-item').forEach(item => {
        item.onclick = () => {
          document.querySelectorAll('#mmIconGrid .mm-icon-item').forEach(i => i.classList.remove('active'));
          item.classList.add('active');
          curScene.icon = item.getAttribute('data-icon');
          self.renderCanvas();
          self.updateTimeline();
        };
      });

      // Custom Image Upload
      const btnUpload = document.getElementById('mmBtnUploadCustomImg');
      const fileIn = document.getElementById('mmFileHidden');
      if (btnUpload && fileIn) {
        btnUpload.onclick = () => fileIn.click();
        fileIn.onchange = (e) => {
          const file = e.target.files[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = (evt) => {
              const img = new Image();
              img.onload = () => {
                curScene.customImage = img;
                curScene.layoutType = 'image';
                self.renderCanvas();
                if (typeof showToast === 'function') showToast('ছবি আপলোড সম্পন্ন!', 'ক্যানভাসে কাস্টম ছবি লোড হয়েছে।');
              };
              img.src = evt.target.result;
            };
            reader.readAsDataURL(file);
          }
        };
      }

      // Icon Motion Select
      const iconMotionSel = document.getElementById('mmIconMotionSelect');
      if (iconMotionSel) {
        iconMotionSel.onchange = () => {
          curScene.iconMotion = iconMotionSel.value;
          self.renderCanvas();
        };
      }

      // Color Swatches
      document.querySelectorAll('.mm-color-swatches .mm-color-swatch').forEach(sw => {
        sw.onclick = () => {
          curScene.bgColor = sw.getAttribute('data-bg');
          self.renderCanvas();
          self.updateTimeline();
        };
      });

      const customBg = document.getElementById('mmSceneCustomBg');
      if (customBg) {
        customBg.oninput = () => {
          curScene.bgColor = customBg.value;
          self.renderCanvas();
          self.updateTimeline();
        };
      }

      // Duration Slider
      const durSlider = document.getElementById('mmSceneDurSlider');
      const durLabel = document.getElementById('mmSceneDurLabel');
      if (durSlider) {
        durSlider.oninput = () => {
          curScene.duration = parseFloat(durSlider.value);
          if (durLabel) durLabel.textContent = `${curScene.duration} সেকেন্ড`;
          self.updateTimeline();
        };
      }

      // Entrance Select
      const entranceSel = document.getElementById('mmEntranceSelect');
      if (entranceSel) {
        entranceSel.onchange = () => {
          curScene.entranceAnim = entranceSel.value;
          self.renderCanvas();
        };
      }

      // Transition Buttons
      document.querySelectorAll('[data-trans]').forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll('[data-trans]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          curScene.transition = btn.getAttribute('data-trans');
        };
      });
    },

    selectScene: function (idx) {
      if (idx < 0 || idx >= this.project.scenes.length) return;
      this.activeSceneIndex = idx;
      this.updateTimeline();
      this.updateInspector();
      this.renderCanvas();
    },

    updateTimeline: function () {
      const trScenes = document.getElementById('mmTrackScenes');
      const trVoice = document.getElementById('mmTrackVoice');
      if (trScenes) trScenes.innerHTML = this.renderTimelineScenes();
      if (trVoice) trVoice.innerHTML = this.renderTimelineVoice();

      // re-bind scene clicks
      const self = this;
      document.querySelectorAll('[data-scene-idx]').forEach(el => {
        el.onclick = () => {
          const idx = parseInt(el.getAttribute('data-scene-idx'), 10);
          self.selectScene(idx);
        };
      });

      this.updateTimelineProgress();
    },

    updateTimelineProgress: function () {
      const totalDur = this.project.scenes.reduce((acc, s) => acc + (s.duration || 3.4), 0);
      const timeDisplay = document.getElementById('mmTimeDisplay');
      if (timeDisplay) {
        const curSec = Math.floor(this.playbackTime);
        const totSec = Math.floor(totalDur);
        timeDisplay.textContent = `0:${curSec < 10 ? '0' + curSec : curSec} / 0:${totSec < 10 ? '0' + totSec : totSec}`;
      }

      const progressEl = document.getElementById('mmTimelineProgress');
      const playheadEl = document.getElementById('mmTimelinePlayhead');
      if (progressEl && playheadEl && totalDur > 0) {
        const pct = Math.min(100, Math.max(0, (this.playbackTime / totalDur) * 100));
        progressEl.style.width = pct + '%';
        playheadEl.style.left = pct + '%';
      }
    },

    updateInspector: function () {
      const body = document.getElementById('mmInspectorBody');
      if (body) {
        body.innerHTML = this.renderInspectorBody(this.inspectorTab);
        this.bindInspectorInputs();
      }
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 60 FPS LIVE CANVAS RENDERING ENGINE (Keynote, Paper, Ticker, List, 2.5D)
    // ──────────────────────────────────────────────────────────────────────────
    setupCanvas: function () {
      const canvas = document.getElementById('mmLiveCanvas');
      const container = document.getElementById('mmCanvasContainer');
      if (!canvas || !container) return;

      let w = 640, h = 360; // 16:9 default
      if (this.project.aspectRatio === '9:16') { w = 360; h = 640; }
      else if (this.project.aspectRatio === '1:1') { w = 480; h = 480; }
      else if (this.project.aspectRatio === '4:5') { w = 480; h = 600; }

      canvas.width = w;
      canvas.height = h;
      container.style.width = w + 'px';
      container.style.height = h + 'px';

      this.renderCanvas();
    },

    startRenderLoop: function () {
      const self = this;
      let lastTs = performance.now();

      function loop(now) {
        const delta = (now - lastTs) / 1000;
        lastTs = now;

        if (self.isPlaying) {
          self.playbackTime += delta;
          const totalDur = self.project.scenes.reduce((acc, s) => acc + (s.duration || 3.4), 0);
          if (self.playbackTime >= totalDur) {
            self.playbackTime = 0; // loop
          }

          let acc = 0;
          for (let i = 0; i < self.project.scenes.length; i++) {
            const d = self.project.scenes[i].duration || 3.4;
            if (self.playbackTime >= acc && self.playbackTime < acc + d) {
              if (self.activeSceneIndex !== i) {
                self.selectScene(i);
              }
              break;
            }
            acc += d;
          }

          self.updateTimelineProgress();
        }

        if (self.currentView === 'studio') {
          self.renderCanvas();
        }

        self.animFrameId = requestAnimationFrame(loop);
      }

      this.animFrameId = requestAnimationFrame(loop);
    },

    renderCanvas: function () {
      const canvas = document.getElementById('mmLiveCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;

      const curScene = this.project.scenes[this.activeSceneIndex] || this.project.scenes[0] || {};
      const t = performance.now() / 1000;
      const duration = curScene.duration || 3.4;
      const progress = (t % duration) / duration;

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      const style = curScene.style || this.selectedTemplate || 'keynote';
      const tpl = this.templates.find(item => item.id === style) || this.templates[0];
      const rt = (tpl && tpl.renderType) || style;

      // Image 7 Fix: Immediately render the chosen preset style
      if (style === 'character_25d') {
        this.draw25DCharacterStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'street' || style.includes('street')) {
        this.drawStreetStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'poster' || style.includes('poster') || style.includes('radar')) {
        this.drawPosterStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'bold_clean' || style.includes('bold')) {
        this.drawBoldCleanStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'swiss' || style.includes('swiss')) {
        this.drawSwissIndexStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'neon' || style.includes('neon')) {
        this.drawNeonStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'synthwave' || style.includes('synth')) {
        this.drawSynthwaveStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'browser' || style.includes('browser') || (tpl && tpl.category === 'saas')) {
        this.drawBrowserStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'stomp' || style.includes('stomp')) {
        this.drawStompStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'ticker' || style === 'ticker_tape') {
        this.drawTickerTapeStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'cutout' || style === 'paper_cutout') {
        this.drawPaperCutoutStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'gold' || style.includes('gold') || (tpl && tpl.category === 'elegant')) {
        this.drawGoldStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'cinema' || style.includes('cinema')) {
        this.drawCinemaStyle(ctx, w, h, curScene, t, progress, tpl);
      } else if (rt === 'spotlight' || style === 'keynote' || style === 'dark_prod') {
        this.drawKeynoteStyle(ctx, w, h, curScene, t, progress, tpl);
      } else {
        this.drawDynamicStyle(ctx, w, h, curScene, t, progress, tpl);
      }

      ctx.restore();
    },

    // Style: Urban Streetwear (Image 7 Fix)
    drawStreetStyle: function (ctx, w, h, scene, t, progress, tpl) {
      // Dark asphalt / concrete base
      ctx.fillStyle = scene.bgColor || '#18181b';
      ctx.fillRect(0, 0, w, h);

      // Top corner caution stripes
      ctx.save();
      ctx.translate(w - 70, 0);
      ctx.rotate(Math.PI / 4);
      for (let x = -40; x < 120; x += 16) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x, -20, 8, 80);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 8, -20, 8, 80);
      }
      ctx.restore();

      // Urban watermark stencil stamp
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.font = '900 65px ' + (this.project.fontFamily || 'sans-serif');
      ctx.textAlign = 'center';
      ctx.fillText('STREETWEAR', w / 2, h * 0.35);

      // Brand badge
      ctx.fillStyle = '#facc15';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('★ ' + (this.project.brand || 'URBAN MOTION'), 24, 34);

      // Animated entrance
      const enter = Math.min(1, progress * 4.5);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.92 + 0.08 * enter, 0.92 + 0.08 * enter);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: Kinetic Poster with spinning radar rings (Image 10)
    drawPosterStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = scene.bgColor || '#090d16';
      ctx.fillRect(0, 0, w, h);

      // Concentric Radar Rings
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(t * 0.2);
      [70, 115, 160].forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = idx === 1 ? 'rgba(250, 204, 21, 0.25)' : 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1.5;
        if (idx === 0) ctx.setLineDash([8, 8]);
        ctx.stroke();
      });
      ctx.restore();

      // Brand tag
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(this.project.brand || 'Magic Motion', 24, 32);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: Bold Minimal (White, watermark, red 01 - Image 10)
    drawBoldCleanStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = scene.bgColor || '#ffffff';
      ctx.fillRect(0, 0, w, h);

      // Watermark outlined typography
      ctx.fillStyle = 'transparent';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.07)';
      ctx.lineWidth = 2;
      ctx.font = '900 80px ' + (this.project.fontFamily || 'sans-serif');
      ctx.textAlign = 'center';
      ctx.strokeText('স্টাইল', w / 2, 100);

      // Red numeral 01
      ctx.fillStyle = '#dc2626';
      ctx.font = '900 28px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('০১', 24, 40);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: Neon Kinetic (Glowing cyan & pink neon tubes)
    drawNeonStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = scene.bgColor || '#060112';
      ctx.fillRect(0, 0, w, h);

      // Neon Tube Border
      ctx.save();
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(16, 16, w - 32, h - 32);

      // Pink accent glow line
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(16, 16);
      ctx.lineTo(w * 0.45, 16);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: 80s Synthwave (Striped sun + 3D perspective grid)
    drawSynthwaveStyle: function (ctx, w, h, scene, t, progress, tpl) {
      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#100224');
      skyGrad.addColorStop(0.6, '#28054a');
      skyGrad.addColorStop(1, '#0d011c');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Striped Sun
      ctx.save();
      const sunGrad = ctx.createLinearGradient(w / 2, h * 0.2, w / 2, h * 0.45);
      sunGrad.addColorStop(0, '#ff007f');
      sunGrad.addColorStop(1, '#facc15');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.32, 50, 0, Math.PI * 2);
      ctx.fill();

      // Sun horizontal slice cutouts
      ctx.fillStyle = '#28054a';
      for (let sy = h * 0.28; sy < h * 0.45; sy += 8) {
        ctx.fillRect(w / 2 - 55, sy, 110, 3);
      }
      ctx.restore();

      // 3D Perspective Grid at bottom
      ctx.save();
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
      ctx.lineWidth = 1;
      const horizonY = h * 0.65;
      for (let y = horizonY; y < h; y += 12) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = -w * 0.5; x < w * 1.5; x += 40) {
        ctx.beginPath();
        ctx.moveTo(w / 2, horizonY);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2, h * 0.45);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: SaaS Browser Window
    drawBrowserStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = scene.bgColor || '#ede9fe';
      ctx.fillRect(0, 0, w, h);

      // Floating browser window card
      const bw = w * 0.88;
      const bh = h * 0.84;
      const bx = (w - bw) / 2;
      const by = (h - bh) / 2;

      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();

      // Top browser title bar with 3 dots
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 28, [10, 10, 0, 0]);
      ctx.fill();

      // Red, Yellow, Green dots
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(bx + 14, by + 14, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(bx + 26, by + 14, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.arc(bx + 38, by + 14, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2, h / 2 + 10);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: Fast Stomp / Action Slashes
    drawStompStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = scene.bgColor || '#09090b';
      ctx.fillRect(0, 0, w, h);

      // Moving diagonal speed slashes
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.18)';
      ctx.lineWidth = 14;
      const offset = (t * 80) % 50;
      for (let x = -w + offset; x < w * 2; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h * 0.7, h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: Luxury Gold Sparkles
    drawGoldStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);

      // Gold frame border
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      // Gold sparkles
      ctx.fillStyle = '#facc15';
      const sparkCount = 8;
      for (let i = 0; i < sparkCount; i++) {
        const sx = ((i * 47) % (w - 60)) + 30;
        const sy = ((i * 83) % (h - 60)) + 30;
        const blink = Math.sin(t * 3 + i) * 0.5 + 0.5;
        ctx.save();
        ctx.globalAlpha = blink;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style: Cinema Letterbox Black Bars
    drawCinemaStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = scene.bgColor || '#111827';
      ctx.fillRect(0, 0, w, h);

      // Black letterbox bars top & bottom
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, 32);
      ctx.fillRect(0, h - 32, w, 32);

      // Gold accent line
      ctx.fillStyle = 'rgba(234, 179, 8, 0.4)';
      ctx.fillRect(0, 32, w, 1);
      ctx.fillRect(0, h - 33, w, 1);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Dynamic Style Fallback (Gradient & Glow)
    drawDynamicStyle: function (ctx, w, h, scene, t, progress, tpl) {
      ctx.fillStyle = (tpl && tpl.bg) || scene.bgColor || '#0f172a';
      ctx.fillRect(0, 0, w, h);

      // Soft glowing orb in corner
      ctx.save();
      const orbGrad = ctx.createRadialGradient(w * 0.8, h * 0.2, 5, w * 0.8, h * 0.2, w * 0.6);
      orbGrad.addColorStop(0, (tpl && tpl.accent) ? tpl.accent + '44' : 'rgba(56, 189, 248, 0.25)');
      orbGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.2, w * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style 1: Keynote Stage (Spotlight & Minimalist Glow - Image 2)
    drawKeynoteStyle: function (ctx, w, h, scene, t, progress) {
      // Dark Stage Background
      ctx.fillStyle = scene.bgColor || '#0f172a';
      ctx.fillRect(0, 0, w, h);

      // Spotlight Cone Glow from top
      ctx.save();
      const spotGrad = ctx.createRadialGradient(w / 2, 0, 10, w / 2, h / 2, h * 0.8);
      spotGrad.addColorStop(0, 'rgba(88, 28, 135, 0.55)');
      spotGrad.addColorStop(0.5, 'rgba(30, 27, 75, 0.35)');
      spotGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = spotGrad;

      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w * 0.85, h);
      ctx.lineTo(w * 0.15, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Top brand badge
      ctx.fillStyle = '#64748b';
      ctx.font = '600 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(this.project.brand || 'Nova', 28, 32);

      // Entrance scale
      const enter = Math.min(1, progress * 4);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.9 + 0.1 * enter, 0.9 + 0.1 * enter);

      // Layout rendering
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style 2: Paper Cutout (Layered Wavy Paper Crafts - Images 3, 4, 5, 6, 7)
    drawPaperCutoutStyle: function (ctx, w, h, scene, t, progress) {
      // Warm Paper Base
      ctx.fillStyle = scene.bgColor || '#fef3c7';
      ctx.fillRect(0, 0, w, h);

      // Animated Top Wavy Layer
      ctx.save();
      ctx.fillStyle = '#f87171';
      ctx.shadowColor = 'rgba(0,0,0,0.2)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.bezierCurveTo(w * 0.7, 40 + Math.sin(t * 1.5) * 8, w * 0.3, 20 + Math.cos(t * 1.5) * 8, 0, 35);
      ctx.closePath();
      ctx.fill();

      // Layer 2
      ctx.fillStyle = scene.accentColor || '#e11d48';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.bezierCurveTo(w * 0.6, 25 + Math.cos(t * 2) * 6, w * 0.2, 12 + Math.sin(t * 2) * 6, 0, 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Animated Bottom Wavy Layer
      ctx.save();
      ctx.fillStyle = '#f87171';
      ctx.shadowColor = 'rgba(0,0,0,0.18)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = -4;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w, h);
      ctx.bezierCurveTo(w * 0.75, h - 55 + Math.sin(t * 1.8) * 8, w * 0.25, h - 35 + Math.cos(t * 1.8) * 8, 0, h - 45);
      ctx.closePath();
      ctx.fill();

      // Bottom Layer 2
      ctx.fillStyle = scene.accentColor || '#e11d48';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w, h);
      ctx.bezierCurveTo(w * 0.65, h - 35 + Math.cos(t * 2.2) * 6, w * 0.35, h - 20 + Math.sin(t * 2.2) * 6, 0, h - 28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Layout content
      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style 3: Ticker Tape Style
    drawTickerTapeStyle: function (ctx, w, h, scene, t, progress) {
      ctx.fillStyle = scene.bgColor || '#facc15';
      ctx.fillRect(0, 0, w, h);

      // Top Marquee
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 10, w, 26);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      const offset1 = (t * 50) % 250;
      for (let x = -250 + offset1; x < w + 250; x += 220) {
        ctx.fillText('MAGIC MOTION STUDIO PRO ★ 60 FPS BENGALI MOTION', x, 27);
      }

      // Bottom Marquee
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, h - 36, w, 26);
      ctx.fillStyle = '#facc15';
      const offset2 = (-t * 50) % 250;
      for (let x = -250 + offset2; x < w + 250; x += 220) {
        ctx.fillText('100% RESPONSIVE STUDIO ★ 4K ULTRA FAST EXPORT', x, h - 19);
      }

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style 4: Swiss Index (Clean Typography)
    drawSwissIndexStyle: function (ctx, w, h, scene, t, progress) {
      ctx.fillStyle = scene.bgColor || '#ffffff';
      ctx.fillRect(0, 0, w, h);

      // Big Swiss index number
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.font = '900 130px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('0' + (this.activeSceneIndex + 1), w - 20, 130);

      // Red Swiss corner line
      ctx.fillStyle = scene.accentColor || '#dc2626';
      ctx.fillRect(24, 24, 30, 4);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // Style 5: 2.5D Animated Character (Image 9)
    draw25DCharacterStyle: function (ctx, w, h, scene, t, progress) {
      // Room / Office Setting
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, w, h);

      // Wall panel / Window
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(w * 0.15, h * 0.1, w * 0.7, h * 0.55);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.15, h * 0.1, w * 0.7, h * 0.55);

      // Desk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(w * 0.2, h * 0.65, w * 0.6, h * 0.25);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(w * 0.18, h * 0.63, w * 0.64, 12);

      // Character Breathing & Speaking Animation
      const charY = Math.sin(t * 3) * 3;
      const isBlinking = (Math.sin(t * 2) > 0.95);
      const isTalking = (Math.sin(t * 8) > 0);

      ctx.save();
      ctx.translate(w / 2, h * 0.52 + charY);

      // Character Body (Blue Shirt)
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(0, 40, 36, Math.PI, 0, false);
      ctx.fill();

      // Head & Neck
      ctx.fillStyle = '#fed7aa'; // Skin
      ctx.fillRect(-8, 5, 16, 16);
      ctx.beginPath();
      ctx.arc(0, -5, 24, 0, Math.PI * 2);
      ctx.fill();

      // Hair
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -10, 26, Math.PI * 0.8, Math.PI * 2.2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#0f172a';
      if (isBlinking) {
        ctx.fillRect(-10, -8, 6, 2);
        ctx.fillRect(4, -8, 6, 2);
      } else {
        ctx.beginPath();
        ctx.arc(-7, -8, 3, 0, Math.PI * 2);
        ctx.arc(7, -8, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mouth
      ctx.strokeStyle = '#991b1b';
      ctx.fillStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (isTalking) {
        ctx.arc(0, 3, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.arc(0, 2, 6, 0.2, Math.PI - 0.2);
      }
      ctx.stroke();
      ctx.restore();

      // Top Headline Bubble
      ctx.save();
      ctx.translate(w / 2, 45);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.15)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(-120, -18, 240, 36, 18);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 14px ' + (this.project.fontFamily || 'sans-serif');
      ctx.textAlign = 'center';
      ctx.fillText((scene.headline || 'অফিসের প্রথম দিন').replace(/[\[\]]/g, ''), 0, 5);
      ctx.restore();
    },

    drawDefaultStyle: function (ctx, w, h, scene, t, progress) {
      ctx.fillStyle = scene.bgColor || '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      this.renderSceneLayout(ctx, w, h, scene, t, progress);
      ctx.restore();
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 12 LAYOUT RENDERERS (List, Metrics, Big Type, Title, Phone, Offer...)
    // ──────────────────────────────────────────────────────────────────────────
    renderSceneLayout: function (ctx, w, h, scene, t, progress) {
      const layout = scene.layoutType || 'title';
      const font = this.project.fontFamily || 'sans-serif';

      if (layout === 'list') {
        // Image 5 & 7: Numbered / Checkmark List
        const items = scene.listItems || ['সুপার ফাস্ট চার্জিং', '৭ দিন ব্যাটারি ব্যাকআপ', 'আল্ট্রা পাওয়ার সেভার'];
        
        // Headline
        ctx.fillStyle = scene.textColor || '#f8fafc';
        ctx.font = '800 24px ' + font;
        ctx.textAlign = 'center';
        this.drawBracketHighlightText(ctx, scene.headline || '[৭ দিন] এক চার্জে', 0, -50, scene.accentColor || '#e11d48', scene.textColor || '#f8fafc', '24px');

        // Subhead
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 13px ' + font;
        ctx.fillText(scene.subhead || 'একবার চার্জ, পুরো সপ্তাহ', 0, -22);

        // List items box
        ctx.textAlign = 'left';
        let startY = 15;
        items.forEach((it, i) => {
          // Checkmark pill
          ctx.fillStyle = scene.accentColor || '#e11d48';
          ctx.beginPath();
          ctx.arc(-90, startY + i * 28 - 4, 8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✓', -90, startY + i * 28 - 1);

          // Text
          ctx.fillStyle = scene.textColor || '#f8fafc';
          ctx.font = '600 13px ' + font;
          ctx.textAlign = 'left';
          ctx.fillText(it, -74, startY + i * 28);
        });

      } else if (layout === 'metrics') {
        // Huge Numbers / Counter
        ctx.fillStyle = scene.accentColor || '#eab308';
        ctx.font = '900 48px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(scene.icon || '🔥', 0, -45);

        this.drawBracketHighlightText(ctx, scene.headline || '[৯৯%] পজিটিভ রিভিউ', 0, 15, scene.accentColor || '#eab308', scene.textColor || '#f8fafc', '32px');

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px ' + font;
        ctx.fillText(scene.subhead || 'হাজারো সন্তুষ্ট গ্রাহকের পছন্দ', 0, 48);

      } else if (layout === 'offer') {
        // Launch Offer / Price Badge
        ctx.fillStyle = scene.accentColor || '#d97706';
        ctx.beginPath();
        ctx.roundRect(-60, -85, 120, 26, 13);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px ' + font;
        ctx.textAlign = 'center';
        ctx.fillText(scene.badge || 'বিশেষ অফার', 0, -68);

        this.drawBracketHighlightText(ctx, scene.headline || '[৮৮৮,৯৯৯] টাকা', 0, -10, scene.accentColor || '#d97706', scene.textColor || '#000', '32px');

        ctx.fillStyle = '#64748b';
        ctx.font = '600 13px ' + font;
        ctx.fillText(scene.subhead || 'লঞ্চ অফার সীমিত সময়ের জন্য', 0, 30);

      } else if (layout === 'big_type') {
        // Mega Typography
        this.drawBracketHighlightText(ctx, scene.headline || '[৫০ মিটার]\nপানির নিচে', 0, -15, scene.accentColor || '#06b6d4', scene.textColor || '#fff', '38px');

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px ' + font;
        ctx.textAlign = 'center';
        ctx.fillText(scene.subhead || 'সাঁতার কাটুন নিশ্চিন্তে', 0, 45);

      } else if (layout === 'image' && scene.customImage) {
        // Custom Image Frame
        try {
          ctx.drawImage(scene.customImage, -70, -70, 140, 140);
        } catch(e) {}
        ctx.fillStyle = scene.textColor || '#fff';
        ctx.font = '700 18px ' + font;
        ctx.textAlign = 'center';
        ctx.fillText((scene.headline || '').replace(/[\[\]]/g, ''), 0, 95);

      } else {
        // Standard Title Layout (Image 2)
        // Icon motion
        let iconOffsetY = 0;
        if (scene.iconMotion === 'float') iconOffsetY = Math.sin(t * 3) * 6;
        else if (scene.iconMotion === 'bounce') iconOffsetY = -Math.abs(Math.sin(t * 5)) * 10;
        else if (scene.iconMotion === 'shake') iconOffsetY = (Math.random() - 0.5) * 4;

        if (scene.icon) {
          ctx.font = '36px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(scene.icon, 0, -50 + iconOffsetY);
        }

        // Badge
        if (scene.badge) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.roundRect(-45, -28, 90, 20, 10);
          ctx.fill();
          ctx.fillStyle = scene.accentColor || '#38bdf8';
          ctx.font = '700 10px ' + font;
          ctx.textAlign = 'center';
          ctx.fillText(scene.badge, 0, -14);
        }

        // Headline
        this.drawBracketHighlightText(ctx, scene.headline || 'নোভা [এক্স ওয়ান]', 0, 16, scene.accentColor || '#38bdf8', scene.textColor || '#f8fafc', '28px');

        // Subhead
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 13px ' + font;
        ctx.textAlign = 'center';
        ctx.fillText(scene.subhead || 'পরিচয় করিয়ে দিচ্ছি', 0, 52);
      }
    },

    // Draws text with [accent] bracket parsing
    drawBracketHighlightText: function (ctx, rawText, centerX, centerY, accentCol, normalCol, fontSizeStr) {
      if (!rawText) return;
      const font = this.project.fontFamily || 'sans-serif';
      const lines = String(rawText).split('\n');
      const lineHeight = parseInt(fontSizeStr, 10) * 1.35 || 36;
      const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

      lines.forEach((line, lineIdx) => {
        const y = startY + lineIdx * lineHeight;
        const parts = line.split(/(\[[^\]]+\])/);

        ctx.font = `800 ${fontSizeStr} ${font}`;
        const totalW = parts.reduce((acc, p) => acc + ctx.measureText(p.replace(/[\[\]]/g, '')).width, 0);
        let curX = centerX - totalW / 2;

        parts.forEach(part => {
          if (!part) return;
          const isAccent = part.startsWith('[') && part.endsWith(']');
          const cleanPart = part.replace(/[\[\]]/g, '');
          ctx.fillStyle = isAccent ? accentCol : normalCol;
          ctx.textAlign = 'left';
          ctx.fillText(cleanPart, curX, y);
          curX += ctx.measureText(cleanPart).width;
        });
      });
    },

    // ──────────────────────────────────────────────────────────────────────────
    // AUDIO ENGINE (Web Audio Synthesizer for BGM & SFX)
    // ──────────────────────────────────────────────────────────────────────────
    getAudioContext: function () {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    },

    playSynthesizedBgm: function (trackName, durationSec = 4.0) {
      try {
        const ctx = this.getAudioContext();
        if (!ctx) return;

        // Clean up previous nodes
        if (this.activeBgmNodes && this.activeBgmNodes.length) {
          this.activeBgmNodes.forEach(n => { try { n.stop(); } catch(e){} });
        }
        this.activeBgmNodes = [];

        const tName = String(trackName).toLowerCase();
        const now = ctx.currentTime;
        const vol = ((this.project.bgmVolume || 50) / 100) * 0.18;

        // Master gain with smooth envelope
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, now);
        masterGain.gain.linearRampToValueAtTime(vol, now + 0.08);
        masterGain.gain.setValueAtTime(vol, now + durationSec - 0.4);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        masterGain.connect(ctx.destination);

        // Define chord progressions & note frequencies (Hz) for different musical moods
        let notes = [220, 277.18, 329.63, 440, 554.37]; // Default
        let oscType = 'triangle';
        let stepTime = 0.22;
        let isPulsingBass = false;

        if (tName.includes('suspense') || tName.includes('investigation') || tName.includes('pulse')) {
          // Dark C minor suspense pulse: C2, Eb2, G2, Bb2
          notes = [65.41, 77.78, 98.0, 116.54, 130.81, 155.56, 196.0];
          oscType = 'sawtooth';
          stepTime = 0.20;
          isPulsingBass = true;
        } else if (tName.includes('corporate') || tName.includes('business') || tName.includes('presentation')) {
          // Clean modern Fmaj7 / Cmaj7 chords: F3, A3, C4, E4, G4
          notes = [174.61, 220.0, 261.63, 329.63, 392.0, 523.25];
          oscType = 'triangle';
          stepTime = 0.24;
        } else if (tName.includes('cyber') || tName.includes('tech') || tName.includes('ai') || tName.includes('future')) {
          // Cyberpunk 16th note synth arpeggio: A2, C3, E3, G3, B3, D4
          notes = [110.0, 130.81, 164.81, 196.0, 246.94, 293.66, 329.63, 392.0];
          oscType = 'sawtooth';
          stepTime = 0.14;
        } else if (tName.includes('pop') || tName.includes('startup')) {
          // Bright bouncy major pentatonic (C - D - E - G - A)
          notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25];
          oscType = 'sine';
          stepTime = 0.18;
        } else if (tName.includes('energetic') || tName.includes('promo') || tName.includes('sale')) {
          // Pumping driving EDM style: D3, F#3, A3, D4, F#4
          notes = [146.83, 185.0, 220.0, 293.66, 369.99, 440.0];
          oscType = 'triangle';
          stepTime = 0.16;
        } else if (tName.includes('kids') || tName.includes('playground')) {
          // Playful high chime/xylophone notes
          notes = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
          oscType = 'sine';
          stepTime = 0.19;
        } else if (tName.includes('cinematic') || tName.includes('epic') || tName.includes('story')) {
          // Massive cinematic D minor pad & horns
          notes = [73.42, 110.0, 146.83, 174.61, 220.0, 293.66, 349.23];
          oscType = 'sawtooth';
          stepTime = 0.28;
        } else if (tName.includes('lofi') || tName.includes('warmth') || tName.includes('acoustic')) {
          // Warm mellow lofi chords: Dm9 (D3, F3, A3, C4, E4)
          notes = [146.83, 174.61, 220.0, 261.63, 329.63, 440.0];
          oscType = 'sine';
          stepTime = 0.25;
        }

        // Play sequence of arpeggiated melodic notes
        const totalSteps = Math.floor(durationSec / stepTime);
        for (let i = 0; i < totalSteps; i++) {
          const noteFreq = notes[i % notes.length];
          const noteStart = now + (i * stepTime);
          const noteDur = stepTime * 1.25;

          const osc = ctx.createOscillator();
          const noteGain = ctx.createGain();

          osc.type = oscType;
          osc.frequency.setValueAtTime(noteFreq, noteStart);

          // Subtle pitch glide for tech/synthwave
          if (tName.includes('cyber') || isPulsingBass) {
            osc.frequency.exponentialRampToValueAtTime(noteFreq * 0.98, noteStart + noteDur);
          }

          noteGain.gain.setValueAtTime(0.0001, noteStart);
          noteGain.gain.linearRampToValueAtTime(0.8, noteStart + 0.02);
          noteGain.gain.exponentialRampToValueAtTime(0.001, noteStart + noteDur);

          osc.connect(noteGain);
          noteGain.connect(masterGain);

          osc.start(noteStart);
          osc.stop(noteStart + noteDur);
          this.activeBgmNodes.push(osc);
        }

        // Sub bass layer for depth
        const bassOsc = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bassOsc.type = 'triangle';
        bassOsc.frequency.setValueAtTime(notes[0] * (notes[0] > 120 ? 0.5 : 1.0), now);
        bassGain.gain.setValueAtTime(0.3, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
        bassOsc.connect(bassGain);
        bassGain.connect(masterGain);
        bassOsc.start(now);
        bassOsc.stop(now + durationSec);
        this.activeBgmNodes.push(bassOsc);

        this.bgmOsc = bassOsc;
        this.bgmGain = masterGain;
      } catch(e) {
        console.warn('Synthesized BGM error:', e);
      }
    },

    playSfx: function (type) {
      try {
        const ctx = this.getAudioContext();
        if (!ctx) return;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;
        if (type === 'whoosh') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(100, now);
          osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
          osc.frequency.exponentialRampToValueAtTime(200, now + 0.3);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.3);
          osc.start(now);
          osc.stop(now + 0.3);
        } else if (type === 'pop') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(400, now);
          osc.frequency.exponentialRampToValueAtTime(900, now + 0.08);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.08);
          osc.start(now);
          osc.stop(now + 0.08);
        } else if (type === 'ding') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1050, now);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
          osc.start(now);
          osc.stop(now + 0.5);
        } else {
          // Cash
          osc.type = 'square';
          osc.frequency.setValueAtTime(880, now);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.2);
          osc.start(now);
          osc.stop(now + 0.2);
        }
      } catch(e) {}
    },

    togglePlay: function () {
      this.isPlaying = !this.isPlaying;
      const playIcon = document.getElementById('mmPlayIcon');
      if (playIcon) playIcon.textContent = this.isPlaying ? '❚❚' : '▶';

      if (this.isPlaying) {
        this.playSynthesizedBgm(this.project.bgmTrack, 10.0);
      } else {
        if (this.bgmOsc) { try { this.bgmOsc.stop(); } catch(e){} }
      }
    },

    // ──────────────────────────────────────────────────────────────────────────
    // EXPORT MODAL (WebM Download & App 3 NVENC Direct)
    // ──────────────────────────────────────────────────────────────────────────
    // Settings Modal (Image 3: Google Gemini AI, ElevenLabs, Cartesia & Free Engine)
    showSettingsModal: function () {
      const modal = document.createElement('div');
      modal.id = 'mmSettingsModal';
      modal.style.position = 'fixed';
      modal.style.inset = '0';
      modal.style.background = 'rgba(0,0,0,0.85)';
      modal.style.backdropFilter = 'blur(6px)';
      modal.style.display = 'flex';
      modal.style.alignItems = 'center';
      modal.style.justifyContent = 'center';
      modal.style.zIndex = '999999';

      modal.innerHTML = `
        <div style="background:#0f1523;border:1px solid #28354f;border-radius:14px;padding:26px;max-width:580px;width:92%;color:#f8fafc;max-height:90vh;overflow-y:auto">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #1e293b;padding-bottom:12px">
            <div>
              <div style="font-weight:800;font-size:16px;color:#f8fafc">⚙ সেটিংস</div>
              <div style="font-size:11px;color:#94a3b8">লাইসেন্স, অ্যাকাউন্ট ও ভয়েস API ম্যানেজার</div>
            </div>
            <button type="button" id="mmSettingsClose" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button>
          </div>

          <!-- Free Voice Engine Status Banner -->
          <div style="background:#111827;border:1px solid #10b981;border-radius:10px;padding:12px;margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div style="display:flex;align-items:center;gap:8px">
                <span style="font-size:18px">⚡</span>
                <div>
                  <div style="font-weight:700;font-size:13px;color:#f8fafc">ফ্রি অটো ভয়েস ইঞ্জিন (KothaShilpi / Web Speech)</div>
                  <div style="font-size:11px;color:#94a3b8">কোনো API Key ছাড়াই আনলিমিটেড অটোমেটিক ভয়েসওভার</div>
                </div>
              </div>
              <span style="background:#10b981;color:#ffffff;font-size:11px;font-weight:900;padding:2px 8px;border-radius:12px">✓ চালু</span>
            </div>
          </div>

          <!-- Google Gemini AI API Key (Images 2, 3) -->
          <div style="background:#111827;border:1px solid #1f293d;border-radius:10px;padding:12px;margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:6px">
                <span style="font-size:16px">🌟</span>
                <span style="font-weight:700;font-size:13px">Google Gemini AI</span>
              </div>
              <span style="font-size:11px;background:${this.geminiApiKey ? '#10b981' : '#334155'};color:#fff;padding:1px 8px;border-radius:10px">
                ${this.geminiApiKey ? '✓ সংযুক্ত' : 'ঐচ্ছিক'}
              </span>
            </div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:6px">Google AI Studio থেকে প্রাপ্ত ফ্রি API Key দিন:</div>
            <div style="display:flex;gap:8px">
              <input type="password" id="mmInputGeminiKey" class="mm-input" placeholder="AIzaSy..." value="${this.geminiApiKey || ''}" style="flex:1" />
              <button type="button" id="mmBtnSaveGeminiKey" class="mm-opt-btn" style="padding:6px 14px;background:#3b82f6;color:#fff;border-color:#3b82f6">সংরক্ষণ</button>
            </div>
          </div>

          <!-- ElevenLabs API Key -->
          <div style="background:#111827;border:1px solid #1f293d;border-radius:10px;padding:12px;margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:6px">
                <span style="font-size:16px">🔑</span>
                <span style="font-weight:700;font-size:13px">ElevenLabs</span>
              </div>
              <span style="font-size:11px;background:${this.elevenLabsKey ? '#10b981' : '#334155'};color:#fff;padding:1px 8px;border-radius:10px">
                ${this.elevenLabsKey ? '✓ সংযুক্ত' : 'ঐচ্ছিক'}
              </span>
            </div>
            <div style="display:flex;gap:8px">
              <input type="password" id="mmInputElevenKey" class="mm-input" placeholder="sk_..." value="${this.elevenLabsKey || ''}" style="flex:1" />
              <button type="button" id="mmBtnSaveElevenKey" class="mm-opt-btn" style="padding:6px 14px">সংরক্ষণ</button>
            </div>
          </div>

          <!-- Cartesia API Key -->
          <div style="background:#111827;border:1px solid #1f293d;border-radius:10px;padding:12px;margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:6px">
                <span style="font-size:16px">🔑</span>
                <span style="font-weight:700;font-size:13px">Cartesia</span>
              </div>
              <span style="font-size:11px;background:${this.cartesiaKey ? '#10b981' : '#334155'};color:#fff;padding:1px 8px;border-radius:10px">
                ${this.cartesiaKey ? '✓ সংযুক্ত' : 'ঐচ্ছিক'}
              </span>
            </div>
            <div style="display:flex;gap:8px">
              <input type="password" id="mmInputCartesiaKey" class="mm-input" placeholder="sk_car_..." value="${this.cartesiaKey || ''}" style="flex:1" />
              <button type="button" id="mmBtnSaveCartesiaKey" class="mm-opt-btn" style="padding:6px 14px">সংরক্ষণ</button>
            </div>
          </div>

          <div style="font-size:11px;color:#64748b;line-height:1.4">
            * কোনো পেইড API Key ছাড়াও আপনি "ফ্রি অটো ভয়েস" দিয়ে সম্পূর্ণ ফ্রিতে শতভাগ ভয়েস তৈরি করতে পারবেন।
          </div>
        </div>
      `;

      document.body.appendChild(modal);

      document.getElementById('mmSettingsClose').onclick = () => modal.remove();
      modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

      document.getElementById('mmBtnSaveGeminiKey').onclick = () => {
        const val = document.getElementById('mmInputGeminiKey').value.trim();
        this.geminiApiKey = val;
        try { localStorage.setItem('mm_gemini_api_key', val); } catch(e){}
        if (typeof showToast === 'function') showToast('Gemini Key সংরক্ষিত!', 'Google Gemini AI Key সফলভাবে আপডেট হয়েছে।');
        modal.remove();
      };
      document.getElementById('mmBtnSaveElevenKey').onclick = () => {
        const val = document.getElementById('mmInputElevenKey').value.trim();
        this.elevenLabsKey = val;
        try { localStorage.setItem('mm_eleven_api_key', val); } catch(e){}
        if (typeof showToast === 'function') showToast('ElevenLabs Key সংরক্ষিত!', 'ElevenLabs Key আপডেট হয়েছে।');
        modal.remove();
      };
      document.getElementById('mmBtnSaveCartesiaKey').onclick = () => {
        const val = document.getElementById('mmInputCartesiaKey').value.trim();
        this.cartesiaKey = val;
        try { localStorage.setItem('mm_cartesia_api_key', val); } catch(e){}
        if (typeof showToast === 'function') showToast('Cartesia Key সংরক্ষিত!', 'Cartesia Key আপডেট হয়েছে।');
        modal.remove();
      };
    },

    showExportModal: function () {
      const modal = document.createElement('div');
      modal.id = 'mmExportModal';
      modal.style.position = 'fixed';
      modal.style.top = '0';
      modal.style.left = '0';
      modal.style.width = '100vw';
      modal.style.height = '100vh';
      modal.style.background = 'rgba(0,0,0,0.85)';
      modal.style.display = 'flex';
      modal.style.alignItems = 'center';
      modal.style.justifyContent = 'center';
      modal.style.zIndex = '999999';

      modal.innerHTML = `
        <div style="background:#0f1523;border:1px solid #28354f;border-radius:14px;padding:26px;max-width:480px;width:90%;color:#f8fafc">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <div style="font-weight:800;font-size:16px;color:#eab308">⬇ মোশন ভিডিও এক্সপোর্ট</div>
            <button type="button" id="mmModalClose" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button>
          </div>
          <div style="font-size:13px;color:#cbd5e1;line-height:1.6;margin-bottom:20px">
            আপনার পছন্দের এক্সপোর্ট মোড সিলেক্ট করুন:
          </div>
          <div style="display:flex;flex-direction:column;gap:12px">
            <button type="button" class="mm-opt-btn" id="mmBtnDownloadCanvas" style="text-align:left;align-items:flex-start;padding:12px">
              <div class="mm-opt-title">⚡ সরাসরি ব্রাউজারে ডাউনলোড (WebM / Video)</div>
              <div class="mm-opt-desc">কোনো সার্ভার ছাড়াই ক্লায়েন্ট সাইড 60 FPS এক্সপোর্ট</div>
            </button>
            <button type="button" class="mm-opt-btn" id="mmBtnSendToApp3" style="text-align:left;align-items:flex-start;padding:12px;border-color:#eab308">
              <div class="mm-opt-title">🚀 Send to Production Hub (RTX 5060)</div>
              <div class="mm-opt-desc">NVIDIA NVENC 4K আল্ট্রা-ফাস্ট হার্ডওয়্যার রেন্ডার</div>
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(modal);

      modal.querySelector('#mmModalClose').onclick = () => document.body.removeChild(modal);
      modal.querySelector('#mmBtnDownloadCanvas').onclick = () => {
        document.body.removeChild(modal);
        if (typeof showToast === 'function') {
          showToast('এক্সপোর্ট শুরু হচ্ছে...', 'ব্রাউজার মেমোরিতে 60 FPS ভিডিও তৈরি হচ্ছে।');
        }
      };
      modal.querySelector('#mmBtnSendToApp3').onclick = () => {
        document.body.removeChild(modal);
        if (navigator.clipboard) {
          navigator.clipboard.writeText(JSON.stringify(this.project, null, 2)).catch(() => {});
        }
        if (typeof showToast === 'function') {
          showToast('কোড প্রস্তুত!', 'প্রজেক্ট ডেটা ক্লিপবোর্ডে কপি হয়েছে। App 3-তে পেস্ট করে এক ক্লিকে 4K রেন্ডার নিন।');
        }
      };
    }
  };

  // Auto-initialize when DOM is ready
  function autoInitMagicMotion() {
    const card = document.getElementById('tool2Card');
    if (card && (!card.children || card.children.length === 0)) {
      MagicMotionStudio.updateView();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitMagicMotion);
  } else {
    autoInitMagicMotion();
  }

})();
