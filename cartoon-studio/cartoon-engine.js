/* ============================================================================
   Munajat Cartoon Studio — original parametric canvas cartoon engine (Phase 26)
   ----------------------------------------------------------------------------
   100% original code written for this app: every character, set and prop is
   drawn from simple shapes by the functions below. No third-party artwork,
   characters, code or copy is used anywhere in this file.

   Public API (window.MunajatCartoon):
     SETS            — list of {id, label, cat} background sets (Phase 45:
                       150 base sets; BG_CATEGORIES/BG_TIMES (6)/BG_WEATHER
                       (6), bgCatalog() = base x 6 times, BG_TOTAL,
                       drawBackgroundThumb(canvas,set,time,weather))
     OUTFITS         — list of {id, label} outfits (hijab / panjabi+topi first)
     EXPRESSIONS     — happy / sad / angry / surprised / neutral
     POSES           — stand / sit / walk / wave / point (legacy)
     ACTIONS         — talk / walk / run / wave / laugh / sit / point / idle
                       (Phase 35; mouth animates while talking — approximate)
     normalizeScene(raw, index) -> clean scene object (tolerant, with defaults)
     drawFrame(ctx, W, H, scenes, timeSec, opts)
                     — draws the frame at timeSec; scenes carry .duration;
                       opts: { watermark, subtitles (bool), title,
                               visualStyle, look }
     VISUAL_STYLES   — style presets {id,label}; first is Phase 43
                       'clean-cartoon' (পরিষ্কার কার্টুন, flat outlined
                       renderer) then Phase 40 presets (scene.visualStyle
                       or opts.visualStyle); option catalogues FACE_SHAPES,
                       EYE_STYLES, NOSE_STYLES, MOUTH_STYLES, BROW_STYLES,
                       BEARD_STYLES, HEADWEAR_STYLES, HAIR_STYLE_OPTIONS,
                       HAIR_COLORS, SKIN_TONE_OPTIONS, PATTERNS,
                       GLASSES_STYLES, ACCESSORY_OPTIONS, BUILDS, HEIGHTS,
                       PROPORTIONS — all character fields optional and
                       backward compatible (faceShape, eyeStyle, noseStyle,
                       mouthStyle, browStyle, hairStyle/hair, hairColor,
                       beardStyle, headwear(+Color), outfit,
                       outfitColors{top,bottom,accent}, pattern,
                       glassesStyle, accessories[] or legacy object, build,
                       height/heightScale, skin/skinTone, age/ageStage 0..7,
                       proportion, ageGroup baby..old — Phase 41).
     totalDuration(scenes)
     drawThumbnail(canvas, scene, title, watermark)

   Scene shape (the documented shot-list format):
     { duration, set, timeOfDay: dawn|morning|noon|afternoon|evening|night
                       (legacy day = morning), weather: sunny|cloudy|rain|
                       fog|winter|spring (default sunny),
       camera: static|zoom-in|zoom-out|pan-left|pan-right,
       characters: [{ name, outfit, skin, hair, beard, glasses, age,
                      expression, pose, x (0..1), scale, flip, color }],
       dialogue: [{ speaker, text }]  (or a plain string),
       narration: "…", subtitle: true|false }
   Drawing is a pure function of (scene, local time) so preview, scrubbing
   and the recorded export agree frame for frame.
   ========================================================================== */
(function (global) {
  'use strict';

  var SETS = [
    { id: 'village-home-interior', label: 'গ্রামের ঘরের ভেতর' },
    { id: 'village-home-exterior', label: 'গ্রামের বাড়ির উঠান' },
    { id: 'tea-stall', label: 'চায়ের দোকান' },
    { id: 'school', label: 'স্কুল' },
    { id: 'field', label: 'মাঠ / ধানক্ষেত' },
    { id: 'mosque-exterior', label: 'মসজিদের সামনে' },
    { id: 'city-street', label: 'শহরের রাস্তা' },
    { id: 'night', label: 'রাতের গ্রাম' },
    { id: 'hospital', label: 'হাসপাতাল' },
    { id: 'market', label: 'বাজার / দোকানপাট' },
    { id: 'river', label: 'নদীর পাড়' },
    { id: 'forest', label: 'বন / জঙ্গল' },
    { id: 'palace', label: 'রাজপ্রাসাদ (রূপকথা)' },
    { id: 'lab', label: 'বিজ্ঞান ল্যাব' },
    /* Phase 36: wedding / hospital / landmarks / village sets (original) */
    { id: 'wedding-pandal', label: 'বিয়ের প্যান্ডেল' },
    { id: 'bor-kone-stage', label: 'বর-কনের স্টেজ' },
    { id: 'gaye-holud', label: 'গায়ে হলুদ' },
    { id: 'basor-ghar', label: 'বাসর ঘর (ফুলের বিছানা)' },
    { id: 'decorated-car', label: 'সাজানো বরের গাড়ি' },
    { id: 'dawat-table', label: 'দাওয়াতের খাবার টেবিল' },
    { id: 'waz-mahfil', label: 'ওয়াজ মাহফিল' },
    { id: 'rooftop', label: 'বাড়ির ছাদ' },
    { id: 'hospital-gate', label: 'হাসপাতালের গেট (অ্যাম্বুলেন্স)' },
    { id: 'hospital-ward', label: 'হাসপাতালের ওয়ার্ড' },
    { id: 'hospital-icu', label: 'আইসিইউ (ICU)' },
    { id: 'hospital-ot', label: 'অপারেশন থিয়েটার (OT)' },
    { id: 'hospital-emergency', label: 'জরুরি বিভাগ' },
    { id: 'hospital-cabin', label: 'হাসপাতালের কেবিন' },
    { id: 'hospital-ticket', label: 'হাসপাতালের টিকিট কাউন্টার' },
    { id: 'hospital-corridor', label: 'হাসপাতালের বারান্দা' },
    { id: 'doctor-chamber', label: 'ডাক্তারের চেম্বার' },
    { id: 'pharmacy', label: 'ফার্মেসি / ওষুধের দোকান' },
    { id: 'newborn-icu', label: 'নবজাতকের আইসিইউ' },
    { id: 'pathology-lab', label: 'প্যাথলজি ল্যাব' },
    { id: 'graveyard', label: 'কবরস্থান' },
    { id: 'crematorium', label: 'শ্মশান' },
    { id: 'jamuna-bridge', label: 'যমুনা সেতু' },
    { id: 'shaheed-minar', label: 'শহীদ মিনার' },
    { id: 'smriti-soudha', label: 'জাতীয় স্মৃতিসৌধ' },
    { id: 'ahsan-manzil', label: 'আহসান মঞ্জিল' },
    { id: 'sundarbans', label: 'সুন্দরবন' },
    { id: 'metro-rail', label: 'মেট্রোরেল' },
    { id: 'padma-bridge', label: 'পদ্মা সেতু' },
    { id: 'parliament', label: 'জাতীয় সংসদ ভবন' },
    { id: 'sadarghat', label: 'সদরঘাট' },
    { id: 'sea-beach', label: 'সমুদ্র সৈকত' },
    { id: 'tea-garden', label: 'চা বাগান' },
    { id: 'church', label: 'গির্জা' },
    { id: 'buddhist-monastery', label: 'বৌদ্ধ মন্দির' },
    { id: 'lau-macha', label: 'লাউয়ের মাচা' },
    { id: 'pigeon-house', label: 'কবুতরের খোপ' },
    { id: 'duck-coop', label: 'হাঁসের খাঁচা' },
    { id: 'shallow-machine', label: 'শ্যালো মেশিন' },
    { id: 'tong-ghar', label: 'টং ঘর' },
    { id: 'patkhet', label: 'পাটক্ষেত' },
    { id: 'tal-gach', label: 'তালগাছ (বাবুইয়ের বাসা)' },
    { id: 'kashbon', label: 'কাশবন' },
    { id: 'shimul-tree', label: 'শিমুল গাছ' },
    { id: 'pukurghat', label: 'পুকুরঘাট' },
    { id: 'fishing-pond', label: 'মাছ ধরার পুকুর' },
    /* Phase 43 sets */
    { id: 'news-studio', label: 'নিউজ স্টুডিও (সংবাদ)' },
    { id: 'mela-crowd', label: 'মেলা / ভিড়' },
    { id: 'winter-village', label: 'শীতের গ্রাম' },
    { id: 'prayer-room', label: 'নামাজের ঘর' },
    /* Phase 44 sets (original): hospital/school/wedding/sports/market/
       mosque/folklore/office/police/farm + companions */
    { id: 'hospital-reception', label: 'হাসপাতালের রিসেপশন' },
    { id: 'vaccination-center', label: 'টিকাদান কেন্দ্র' },
    { id: 'school-classroom', label: 'স্কুলের ক্লাসরুম' },
    { id: 'school-library', label: 'স্কুল লাইব্রেরি' },
    { id: 'wedding-hall', label: 'বিয়ের হল (কমিউনিটি সেন্টার)' },
    { id: 'mehndi-stage', label: 'মেহেদি সন্ধ্যার স্টেজ' },
    { id: 'sports-field', label: 'খেলার মাঠ (স্টেডিয়াম)' },
    { id: 'playground', label: 'শিশুদের খেলার পার্ক' },
    { id: 'vegetable-market', label: 'সবজি বাজার' },
    { id: 'mosque-courtyard', label: 'মসজিদের আঙিনা' },
    { id: 'madrasa-classroom', label: 'মাদ্রাসার ক্লাসরুম' },
    { id: 'folklore-village-night', label: 'রূপকথার গ্রাম (রাত)' },
    { id: 'office-room', label: 'অফিস কক্ষ' },
    { id: 'police-station', label: 'থানা' },
    { id: 'farm-yard', label: 'খামার বাড়ি' },
    { id: 'train-station', label: 'রেলস্টেশন' }
  ];

  /* ======================================================================
     Phase 45 — background library 700+: every base set now carries a
     category (cat); 70 NEW original Bangladeshi base sets (data-driven
     procedural renderer, each with its own composition / sign / colours)
     join the 80 existing sets = 150 base sets. Each base set renders in
     6 times of day (dawn/morning/noon/afternoon/evening/night; legacy
     'day' = morning) = 900 catalogued backgrounds (bgCatalog/BG_TOTAL),
     plus 6 weather modifiers (sunny/cloudy/rain/fog/winter/spring) that
     are extra and NOT counted in the total. Time grading + weather are
     applied inside drawSet (background layer, before characters) so
     preview and MP4 export agree and characters stay readable.
     ====================================================================== */
  var BG_CATEGORIES = [
    { id: 'village', label: 'গ্রাম' },
    { id: 'city', label: 'শহর' },
    { id: 'home', label: 'বাড়ি ও ঘর' },
    { id: 'school', label: 'স্কুল ও শিক্ষা' },
    { id: 'hospital', label: 'হাসপাতাল ও স্বাস্থ্য' },
    { id: 'market', label: 'বাজার ও দোকান' },
    { id: 'mosque', label: 'মসজিদ ও ধর্মীয়' },
    { id: 'transport', label: 'যাতায়াত' },
    { id: 'nature', label: 'প্রকৃতি' },
    { id: 'festival', label: 'উৎসব ও অনুষ্ঠান' },
    { id: 'office', label: 'অফিস ও কাজ' },
    { id: 'landmark', label: 'দর্শনীয় স্থান' },
    { id: 'sports', label: 'খেলা ও পার্ক' },
    { id: 'folklore', label: 'রূপকথা' }
  ];
  var BG_TIMES = [
    { id: 'dawn', label: 'ভোর' },
    { id: 'morning', label: 'সকাল' },
    { id: 'noon', label: 'দুপুর' },
    { id: 'afternoon', label: 'বিকাল' },
    { id: 'evening', label: 'সন্ধ্যা' },
    { id: 'night', label: 'রাত' }
  ];
  var BG_WEATHER = [
    { id: 'sunny', label: 'রোদ' },
    { id: 'cloudy', label: 'মেঘলা' },
    { id: 'rain', label: 'বৃষ্টি' },
    { id: 'fog', label: 'কুয়াশা' },
    { id: 'winter', label: 'শীত' },
    { id: 'spring', label: 'বসন্ত' }
  ];
  var BG_TIME_ALIASES45 = {
    day: 'morning', daytime: 'morning', 'দিন': 'morning', 'সকাল': 'morning',
    'ভোর': 'dawn', sunrise: 'dawn', 'দুপুর': 'noon', midday: 'noon',
    'বিকাল': 'afternoon', 'বিকেল': 'afternoon', 'সন্ধ্যা': 'evening',
    dusk: 'evening', sunset: 'evening', 'রাত': 'night', midnight: 'night'
  };
  var BG_WEATHER_ALIASES45 = {
    'রোদ': 'sunny', clear: 'sunny', 'মেঘলা': 'cloudy', overcast: 'cloudy',
    'বৃষ্টি': 'rain', rainy: 'rain', monsoon: 'rain', 'বর্ষা': 'rain',
    'কুয়াশা': 'fog', foggy: 'fog', mist: 'fog', 'শীত': 'winter',
    'বসন্ত': 'spring'
  };
  function normalizeTime45(value, fallback) {
    var v = String(value == null ? '' : value).trim().toLowerCase();
    v = BG_TIME_ALIASES45[v] || v;
    for (var i = 0; i < BG_TIMES.length; i++)
      if (BG_TIMES[i].id === v) return v;
    return fallback || 'morning';
  }
  function normalizeWeather45(value) {
    var v = String(value == null ? '' : value).trim().toLowerCase();
    v = BG_WEATHER_ALIASES45[v] || v;
    for (var i = 0; i < BG_WEATHER.length; i++)
      if (BG_WEATHER[i].id === v) return v;
    return 'sunny';
  }
  /* category for the 80 pre-Phase-45 sets */
  var SET_CAT45 = {
    'village-home-interior': 'home', 'village-home-exterior': 'village',
    'tea-stall': 'market', 'school': 'school', 'field': 'village',
    'mosque-exterior': 'mosque', 'city-street': 'city', 'night': 'village',
    'hospital': 'hospital', 'market': 'market', 'river': 'nature',
    'forest': 'nature', 'palace': 'folklore', 'lab': 'school',
    'wedding-pandal': 'festival', 'bor-kone-stage': 'festival',
    'gaye-holud': 'festival', 'basor-ghar': 'home',
    'decorated-car': 'transport', 'dawat-table': 'home',
    'waz-mahfil': 'mosque', 'rooftop': 'home',
    'hospital-gate': 'hospital', 'hospital-ward': 'hospital',
    'hospital-icu': 'hospital', 'hospital-ot': 'hospital',
    'hospital-emergency': 'hospital', 'hospital-cabin': 'hospital',
    'hospital-ticket': 'hospital', 'hospital-corridor': 'hospital',
    'doctor-chamber': 'hospital', 'pharmacy': 'hospital',
    'newborn-icu': 'hospital', 'pathology-lab': 'hospital',
    'graveyard': 'mosque', 'crematorium': 'mosque',
    'jamuna-bridge': 'transport', 'shaheed-minar': 'landmark',
    'smriti-soudha': 'landmark', 'ahsan-manzil': 'landmark',
    'sundarbans': 'nature', 'metro-rail': 'transport',
    'padma-bridge': 'transport', 'parliament': 'landmark',
    'sadarghat': 'transport', 'sea-beach': 'nature',
    'tea-garden': 'nature', 'church': 'mosque',
    'buddhist-monastery': 'mosque', 'lau-macha': 'village',
    'pigeon-house': 'village', 'duck-coop': 'village',
    'shallow-machine': 'village', 'tong-ghar': 'village',
    'patkhet': 'nature', 'tal-gach': 'nature', 'kashbon': 'nature',
    'shimul-tree': 'nature', 'pukurghat': 'village',
    'fishing-pond': 'village', 'news-studio': 'office',
    'mela-crowd': 'festival', 'winter-village': 'village',
    'prayer-room': 'mosque', 'hospital-reception': 'hospital',
    'vaccination-center': 'hospital', 'school-classroom': 'school',
    'school-library': 'school', 'wedding-hall': 'festival',
    'mehndi-stage': 'festival', 'sports-field': 'sports',
    'playground': 'sports', 'vegetable-market': 'market',
    'mosque-courtyard': 'mosque', 'madrasa-classroom': 'mosque',
    'folklore-village-night': 'folklore', 'office-room': 'office',
    'police-station': 'office', 'farm-yard': 'village',
    'train-station': 'transport'
  };
  /* 70 new base sets. Tuple: [id, label, cat, kind(out|in), sign, accent,
     ground(out)|wall(in), backdrop(out)|floor(in), elements]
     Elements are painter codes with a slot: LL L ML C MR R RR. */
  var SETS45_DEFS = [
    ['village-road', 'গ্রামের মেঠোপথ', 'village', 'out', 'গ্রামের পথ', '#16a34a', 'dirt', 'trees', 'tree@L tinhouse@R haystack@ML cow@MR birds@C'],
    ['tin-house-yard', 'টিনের ঘরের উঠান', 'village', 'out', 'টিনের ঘর', '#0d9488', 'dirt', 'trees', 'tinhouse@C tree@L tubewell@R ducks@ML flowerbed@MR'],
    ['bamboo-grove', 'বাঁশঝাড়', 'village', 'out', 'বাঁশঝাড়', '#15803d', 'grass', 'trees', 'bamboo@L bamboo@R bamboo@ML tree@MR pond@C'],
    ['mango-orchard', 'আমবাগান', 'village', 'out', 'আমবাগান', '#65a30d', 'grass', 'trees', 'mango@L mango@R mango@C baskets@ML baskets@MR'],
    ['haystack-yard', 'খড়ের গাদার উঠান', 'village', 'out', 'খড়ের গাদা', '#d97706', 'dirt', 'fields', 'haystack@L haystack@R tinhouse@C cow@ML tubewell@MR'],
    ['tubewell-yard', 'টিউবওয়েলের পাড়', 'village', 'out', 'টিউবওয়েল', '#0284c7', 'dirt', 'trees', 'tubewell@C tree@L tinhouse@R pots@ML flowerbed@MR'],
    ['city-flyover', 'শহরের ফ্লাইওভার', 'city', 'out', 'ফ্লাইওভার', '#475569', 'road', 'buildings', 'flyover@C bus@ML car@MR lamp@L lamp@R'],
    ['traffic-jam', 'যানজটের মোড়', 'city', 'out', 'যানজট', '#dc2626', 'road', 'buildings', 'trafficlight@L bus@ML cng@C rickshaw@MR billboard@R'],
    ['apartment-row', 'অ্যাপার্টমেন্ট সারি', 'city', 'out', 'আবাসিক এলাকা', '#7c3aed', 'road', 'buildings', 'apartment@L apartment@C apartment@R tree@ML lamp@MR'],
    ['shopping-mall', 'শপিং মল', 'city', 'out', 'শপিং মল', '#db2777', 'road', 'cityfar', 'mall@C car@L rickshaw@R lamp@ML lamp@MR'],
    ['footbridge', 'ফুটওভার ব্রিজ', 'city', 'out', 'ফুটওভার ব্রিজ', '#0369a1', 'road', 'buildings', 'footbridge@C bus@ML cng@MR lamp@L tree@R'],
    ['old-dhaka-lane', 'পুরান ঢাকার গলি', 'city', 'out', 'পুরান ঢাকা', '#b45309', 'road', 'buildings', 'shoprow@L shoprow@R rickshaw@C bunting@C lanterns@ML'],
    ['living-room', 'বসার ঘর', 'home', 'in', 'বসার ঘর', '#0d9488', '#fef3c7', 'wood', 'sofa@L tv@R window@ML clock@MR plants@RR rug@C'],
    ['kitchen-room', 'রান্নাঘর', 'home', 'in', 'রান্নাঘর', '#ea580c', '#ecfdf5', 'tile', 'kitchen@C fridge@R window@L clock@ML pots@MR'],
    ['bedroom-room', 'শোবার ঘর', 'home', 'in', 'শোবার ঘর', '#db2777', '#fce7f3', 'wood', 'bed@L wardrobe@R window@C clock@ML plants@MR'],
    ['dining-room', 'খাবার ঘর', 'home', 'in', 'খাবার ঘর', '#b45309', '#fff7ed', 'wood', 'dining@C window@L shelves@R clock@ML fan@C'],
    ['balcony-view', 'বারান্দা', 'home', 'out', 'বারান্দা', '#0891b2', 'platform', 'buildings', 'railing@C plants@L plants@R birds@C chairs@ML lamp@MR'],
    ['study-room', 'পড়ার ঘর', 'home', 'in', 'পড়ার ঘর', '#2563eb', '#eff6ff', 'wood', 'study@L bookshelf@R window@C clock@ML plants@MR'],
    ['school-gate', 'স্কুলের গেট', 'school', 'out', 'আমাদের স্কুল', '#16a34a', 'grass', 'trees', 'schoolbld@C gate@C flagpole@L tree@R flowerbed@MR'],
    ['college-building', 'কলেজ ভবন', 'school', 'out', 'কলেজ', '#1d4ed8', 'grass', 'buildings', 'collegebld@C tree@L tree@R flagpole@ML flowerbed@MR'],
    ['computer-lab', 'কম্পিউটার ল্যাব', 'school', 'in', 'কম্পিউটার ল্যাব', '#0284c7', '#e0f2fe', 'tile', 'computer@L computer@C computer@R whiteboard@ML clock@MR'],
    ['exam-hall', 'পরীক্ষার হল', 'school', 'in', 'পরীক্ষার হল', '#ca8a04', '#fef9c3', 'tile', 'examdesks@C blackboard@C clock@R window@L fan@C'],
    ['kindergarten', 'কিন্ডারগার্টেন', 'school', 'out', 'শিশু বিদ্যালয়', '#f59e0b', 'grass', 'trees', 'schoolbld@C slide@L swing@R flowerbed@ML flagpole@MR'],
    ['dentist-chamber', 'দাঁতের চিকিৎসা কক্ষ', 'hospital', 'in', 'দাঁতের চিকিৎসা', '#0891b2', '#ecfeff', 'tile', 'dentistchair@C poster@L shelves@R window@ML clock@MR'],
    ['eye-hospital', 'চোখের হাসপাতাল', 'hospital', 'in', 'চোখের হাসপাতাল', '#2563eb', '#eff6ff', 'tile', 'eyechart@L clinicbed@C counter@R clock@ML window@MR'],
    ['blood-bank', 'রক্তদান কেন্দ্র', 'hospital', 'in', 'রক্তদান কেন্দ্র', '#dc2626', '#fef2f2', 'tile', 'bloodfridge@L counter@C poster@R chairs@MR clock@ML'],
    ['community-clinic', 'কমিউনিটি ক্লিনিক', 'hospital', 'out', 'কমিউনিটি ক্লিনিক', '#0f766e', 'grass', 'trees', 'brickhouse@C ambulance@R tree@L chairs@ML flowerbed@MR'],
    ['village-haat', 'গ্রামের হাট', 'market', 'out', 'গ্রামের হাট', '#b45309', 'dirt', 'trees', 'umbrellas@L umbrellas@R stall@C baskets@ML crates@MR'],
    ['fish-market', 'মাছ বাজার', 'market', 'out', 'মাছ বাজার', '#0284c7', 'platform', 'buildings', 'stall@L stall@R fishbaskets@C umbrellas@ML crates@MR'],
    ['fruit-market', 'ফলের বাজার', 'market', 'out', 'ফলের বাজার', '#ea580c', 'platform', 'buildings', 'stall@L stall@C stall@R crates@ML crates@MR'],
    ['grocery-shop', 'মুদি দোকান', 'market', 'in', 'মুদি দোকান', '#65a30d', '#fffbeb', 'tile', 'shelves@L shelves@R counter@C fan@C clock@ML'],
    ['clothing-shop', 'কাপড়ের দোকান', 'market', 'in', 'কাপড়ের দোকান', '#c026d3', '#fdf2f8', 'marble', 'clothesrack@L clothesrack@R counter@C mirror@ML poster@MR'],
    ['electronics-shop', 'ইলেকট্রনিক্স দোকান', 'market', 'in', 'ইলেকট্রনিক্স', '#1d4ed8', '#eff6ff', 'marble', 'tvwall@L tvwall@R counter@C shelves@ML clock@MR'],
    ['book-shop', 'বইয়ের দোকান', 'market', 'in', 'বইয়ের দোকান', '#92400e', '#fff7ed', 'wood', 'bookshelf@L bookshelf@R bookstall@C clock@ML plants@MR'],
    ['sweet-shop', 'মিষ্টির দোকান', 'market', 'in', 'মিষ্টির দোকান', '#db2777', '#fef3c7', 'marble', 'sweetcase@C shelves@L shelves@R fan@C clock@MR'],
    ['mosque-interior', 'মসজিদের ভেতর', 'mosque', 'in', 'মসজিদ', '#047857', '#ecfdf5', 'carpet', 'arches@C prayermats@C minbar@R window@L lanterns@C clock@MR'],
    ['wudu-khana', 'অজুখানা', 'mosque', 'out', 'অজুখানা', '#0d9488', 'platform', 'trees', 'tree@LL mosque@ML wudutaps@MR shoerack@R plants@C'],
    ['eidgah-field', 'ঈদগাহ মাঠ', 'mosque', 'out', 'ঈদগাহ', '#059669', 'grass', 'trees', 'gate@C prayermats@ML prayermats@MR tree@L minaret@R'],
    ['ancient-mosque', 'প্রাচীন মসজিদ', 'mosque', 'out', 'প্রাচীন মসজিদ', '#b45309', 'grass', 'trees', 'mosque@C minaret@L minaret@R pond@ML tree@MR'],
    ['bus-terminal', 'বাস টার্মিনাল', 'transport', 'out', 'বাস টার্মিনাল', '#0369a1', 'platform', 'buildings', 'terminal@C bus@L bus@R lamp@ML lamp@MR'],
    ['launch-terminal', 'লঞ্চঘাট', 'transport', 'out', 'লঞ্চঘাট', '#075985', 'platform', 'water', 'terminal@L launch@C boat@R lamp@ML crates@MR'],
    ['ferry-ghat', 'ফেরিঘাট', 'transport', 'out', 'ফেরিঘাট', '#0e7490', 'water', 'water', 'ferry@C boat@L stall@R lamp@ML birds@C'],
    ['airport-terminal', 'বিমানবন্দর', 'transport', 'out', 'বিমানবন্দর', '#1e40af', 'platform', 'cityfar', 'terminal@L plane@R lamp@ML car@MR flagpole@C'],
    ['railway-crossing', 'রেল ক্রসিং', 'transport', 'out', 'রেল ক্রসিং', '#b91c1c', 'road', 'trees', 'train@C crossing@L tree@R lamp@ML birds@C'],
    ['inside-bus', 'বাসের ভেতর', 'transport', 'in', 'বাসের ভেতর', '#0369a1', '#dbeafe', 'tile', 'insidebus@C window@L window@R'],
    ['inside-train', 'ট্রেনের ভেতর', 'transport', 'in', 'ট্রেনের ভেতর', '#15803d', '#dcfce7', 'tile', 'insidetrain@C window@L window@R'],
    ['rickshaw-stand', 'রিকশা স্ট্যান্ড', 'transport', 'out', 'রিকশা স্ট্যান্ড', '#c2410c', 'road', 'buildings', 'rickshaw@L rickshaw@C cng@R stall@ML lamp@MR'],
    ['haor-wetland', 'হাওর', 'nature', 'out', 'হাওর', '#0891b2', 'water', 'hills', 'boat@C birds@C reeds@L reeds@R ducks@ML'],
    ['waterfall-hill', 'ঝরনা ও পাহাড়', 'nature', 'out', 'ঝরনা', '#0284c7', 'grass', 'mountains', 'waterfall@C hill@L tree@R pond@ML birds@C'],
    ['hill-tract', 'পাহাড়ি এলাকা', 'nature', 'out', 'পাহাড়ি এলাকা', '#15803d', 'grass', 'mountains', 'hill@L hill@R tinhouse@C tree@ML crop@MR'],
    ['char-island', 'চরাঞ্চল', 'nature', 'out', 'চরাঞ্চল', '#ca8a04', 'sand', 'water', 'tinhouse@L boat@R crop@C cow@ML tree@MR'],
    ['mustard-field', 'সরিষা ক্ষেত', 'nature', 'out', 'সরিষা ক্ষেত', '#eab308', 'grass', 'fields', 'mustard@C tree@L scarecrow@R birds@C tinhouse@MR'],
    ['flower-garden', 'ফুলের বাগান', 'nature', 'out', 'ফুলের বাগান', '#db2777', 'grass', 'trees', 'flowerbed@L flowerbed@R flowerbed@C tree@ML lamp@MR gate@C'],
    ['banyan-tree', 'বটতলা', 'nature', 'out', 'বটতলা', '#166534', 'grass', 'fields', 'banyan@C chairs@ML tubewell@R birds@C cow@MR'],
    ['eid-mela', 'ঈদের মেলা', 'festival', 'out', 'ঈদের মেলা', '#7c3aed', 'grass', 'trees', 'ferris@R stall@L stall@C bunting@C lanterns@ML'],
    ['pohela-boishakh', 'পহেলা বৈশাখ', 'festival', 'out', 'পহেলা বৈশাখ', '#dc2626', 'grass', 'trees', 'stage@C bunting@C stall@L stall@R flagpole@ML'],
    ['book-fair', 'বইমেলা', 'festival', 'out', 'বইমেলা', '#92400e', 'grass', 'buildings', 'stall@L stall@R bookstall@C bunting@C lamp@ML'],
    ['pitha-utsab', 'পিঠা উৎসব', 'festival', 'out', 'পিঠা উৎসব', '#ea580c', 'dirt', 'trees', 'stall@L stall@R umbrellas@C lanterns@C baskets@ML'],
    ['birthday-party', 'জন্মদিনের অনুষ্ঠান', 'festival', 'in', 'শুভ জন্মদিন', '#db2777', '#fdf2f8', 'wood', 'caketable@C balloons@L balloons@R bunting@C chairs@ML'],
    ['kite-festival', 'ঘুড়ি উৎসব', 'festival', 'out', 'ঘুড়ি উৎসব', '#0284c7', 'grass', 'fields', 'kites@C tree@L tinhouse@R flowerbed@ML birds@MR'],
    ['bank-branch', 'ব্যাংক', 'office', 'in', 'ব্যাংক', '#1e40af', '#eff6ff', 'marble', 'bankcounter@C chairs@L poster@R clock@ML plants@MR'],
    ['post-office', 'ডাকঘর', 'office', 'in', 'ডাকঘর', '#b91c1c', '#fff7ed', 'tile', 'counter@C shelves@L poster@R clock@ML crates@MR'],
    ['court-room', 'আদালত কক্ষ', 'office', 'in', 'আদালত', '#92400e', '#fef3c7', 'wood', 'benchrow@C desk@ML flagpole@R window@L clock@MR'],
    ['garment-factory', 'গার্মেন্টস কারখানা', 'office', 'in', 'গার্মেন্টস', '#0f766e', '#f0fdfa', 'tile', 'sewing@L sewing@C sewing@R window@ML clock@MR'],
    ['fire-station', 'ফায়ার স্টেশন', 'office', 'out', 'ফায়ার সার্ভিস', '#dc2626', 'platform', 'buildings', 'brickhouse@C firetruck@R lamp@L tree@ML flagpole@MR'],
    ['union-parishad', 'ইউনিয়ন পরিষদ', 'office', 'out', 'ইউনিয়ন পরিষদ', '#047857', 'grass', 'trees', 'brickhouse@C flagpole@L tree@R chairs@ML flowerbed@MR'],
    ['lalbagh-fort', 'লালবাগ কেল্লা', 'landmark', 'out', 'লালবাগ কেল্লা', '#b45309', 'grass', 'trees', 'fort@C tree@L tree@R pond@ML lamp@MR'],
    ['saint-martin', 'সেন্টমার্টিন দ্বীপ', 'landmark', 'out', 'সেন্টমার্টিন', '#0891b2', 'sand', 'water', 'boat@L boat@R beachumbrella@C palm@ML palm@MR'],
    ['cricket-ground', 'ক্রিকেট মাঠ', 'sports', 'out', 'ক্রিকেট মাঠ', '#15803d', 'court', 'trees', 'cricketpitch@C stadiumlights@L stadiumlights@R tree@ML flagpole@MR'],
    ['swimming-pool', 'সুইমিং পুল', 'sports', 'out', 'সুইমিং পুল', '#0284c7', 'platform', 'trees', 'pool@C beachumbrella@L lamp@R plants@ML chairs@MR']
  ];
  var SET45_BY_ID = {};
  SETS45_DEFS.forEach(function (d) {
    var def = { id: d[0], label: d[1], cat: d[2], kind: d[3], sign: d[4],
      accent: d[5], ground: d[6], back: d[7], elements: d[8].split(' ') };
    SET45_BY_ID[def.id] = def;
    SETS.push({ id: def.id, label: def.label, cat: def.cat });
  });
  SETS.forEach(function (s) { if (!s.cat) s.cat = SET_CAT45[s.id] || 'village'; });
  var BG_TOTAL = SETS.length * BG_TIMES.length;
  function bgCatalog() {
    var out = [];
    SETS.forEach(function (s) {
      BG_TIMES.forEach(function (tm) {
        out.push({ id: s.id + '@' + tm.id, set: s.id, timeOfDay: tm.id,
          label: s.label + ' — ' + tm.label, cat: s.cat });
      });
    });
    return out;
  }
  function isIndoor45(setId) {
    var def = SET45_BY_ID[setId];
    if (def) return def.kind === 'in';
    if (typeof INDOOR_SETS !== 'undefined' && INDOOR_SETS.indexOf(setId) >= 0)
      return true;
    return ['news-studio', 'prayer-room', 'palace'].indexOf(setId) >= 0;
  }
  function setIdByLabel45(label) {
    var v = String(label == null ? '' : label).trim();
    for (var i = 0; i < SETS.length; i++)
      if (SETS[i].label === v) return SETS[i].id;
    return null;
  }

  /* ----- Phase 45 procedural renderer for the 70 new sets ----- */
  function drawSet45(ctx, W, H, scene, t) {
    var def = SET45_BY_ID[scene.set];
    var u = Math.min(W, H) / 720;
    var groundY = H * 0.84;
    var canon = scene._time45 || normalizeTime45(scene.timeOfDay);
    var dark = canon === 'night', dusk = canon === 'evening';
    var accent = def.accent;
    var seed = 0;
    for (var si = 0; si < def.id.length; si++) seed = (seed * 31 + def.id.charCodeAt(si)) % 997;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function B(x, y, w, h, c, r) { ctx.fillStyle = c; rr(ctx, x, y, w, h, r == null ? 6 * u : r); ctx.fill(); }
    function L(x1, y1, x2, y2, c, w) {
      ctx.strokeStyle = c; ctx.lineWidth = w || 4 * u;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    function C(x, y, r, c) { circle(ctx, x, y, r, c); }
    function E(x, y, rx, ry, c) { ellipse(ctx, x, y, rx, ry, c); }
    function winGrid(x, y, w, h, cols, rows) {
      for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++)
        B(x + w * (i + 0.18) / cols, y + h * (j + 0.2) / rows,
          w * 0.6 / cols, h * 0.55 / rows,
          (dark || dusk) && ((i + j + seed) % 3) ? '#fde68a' : (dark ? '#334155' : '#bae6fd'), 3 * u);
    }
    function treeAt(cx, s, leaf) {
      B(cx - 6 * u * s, groundY - 86 * u * s, 12 * u * s, 86 * u * s, '#6b4423', 5 * u);
      var lc = dark ? '#14532d' : (leaf || '#2e9e4f');
      var lc2 = dark ? '#166534' : shade(leaf || '#2e9e4f', 1.18);
      C(cx, groundY - 142 * u * s, 56 * u * s, lc);
      C(cx - 44 * u * s, groundY - 106 * u * s, 38 * u * s, lc2);
      C(cx + 44 * u * s, groundY - 106 * u * s, 38 * u * s, lc2);
      C(cx, groundY - 184 * u * s, 36 * u * s, lc2);
    }
    function bld(cx, w, h, wall, roof) {
      B(cx - w / 2, groundY - h, w, h, dark ? shade(wall, 0.5) : wall, 8 * u);
      if (roof === 'tin') poly(ctx, [[cx - w * 0.58, groundY - h], [cx, groundY - h - H * 0.09],
        [cx + w * 0.58, groundY - h]], dark ? '#475569' : '#94a3b8');
      else if (roof === 'flat') B(cx - w * 0.54, groundY - h - H * 0.025, w * 1.08, H * 0.03, accent, 4 * u);
      else if (roof === 'dome') {
        ctx.beginPath(); ctx.arc(cx, groundY - h, w * 0.3, Math.PI, 0);
        ctx.fillStyle = dark ? shade(accent, 0.6) : accent; ctx.fill();
        L(cx, groundY - h - w * 0.3, cx, groundY - h - w * 0.3 - 26 * u, '#facc15', 4 * u);
        C(cx, groundY - h - w * 0.3 - 30 * u, 6 * u, '#facc15');
      }
      winGrid(cx - w * 0.42, groundY - h * 0.88, w * 0.84, h * 0.5,
        Math.max(2, Math.round(w / (W * 0.09))), Math.max(1, Math.round(h / (H * 0.16))));
      B(cx - w * 0.09, groundY - h * 0.42, w * 0.18, h * 0.42, '#5b3a1e', 5 * u);
      C(cx + w * 0.05, groundY - h * 0.21, 4 * u, '#facc15');
    }
    function stallAt(cx, awn, goods) {
      var w = W * 0.24, top = groundY - H * 0.3;
      L(cx - w / 2, groundY, cx - w / 2, top, '#7a4a21', 6 * u);
      L(cx + w / 2, groundY, cx + w / 2, top, '#7a4a21', 6 * u);
      for (var i = 0; i < 6; i++)
        poly(ctx, [[cx - w * 0.62 + i * w * 0.207, top], [cx - w * 0.62 + (i + 1) * w * 0.207, top],
          [cx - w * 0.56 + (i + 1) * w * 0.187, top - H * 0.07],
          [cx - w * 0.56 + i * w * 0.187, top - H * 0.07]], i % 2 ? '#ffffff' : awn);
      B(cx - w / 2, groundY - H * 0.13, w, H * 0.13, '#92600f', 6 * u);
      var r = rng(seed + Math.round(cx));
      for (var g = 0; g < 14; g++)
        C(cx - w * 0.42 + (g % 7) * w * 0.14, groundY - H * 0.145 - Math.floor(g / 7) * H * 0.035,
          11 * u, goods[g % goods.length]);
      void r;
    }
    function shelfAt(cx, w, h, cols) {
      var x = cx - w / 2, y = groundY - h;
      B(x, y, w, h, '#92600f', 6 * u);
      for (var row = 0; row < 3; row++) {
        B(x + 6 * u, y + h * (row + 0.82) / 3, w - 12 * u, 6 * u, '#6b4423', 3 * u);
        for (var i = 0; i < 6; i++)
          B(x + w * (0.06 + i * 0.155), y + h * (row + 0.28) / 3, w * 0.11, h * 0.2,
            cols[(i + row * 2 + seed) % cols.length], 3 * u);
      }
    }
    function chairsAt(cx, n, c) {
      for (var i = 0; i < n; i++) {
        var x = cx + (i - (n - 1) / 2) * W * 0.085 - W * 0.032;
        B(x, groundY - H * 0.17, W * 0.064, H * 0.09, c, 8 * u);
        B(x, groundY - H * 0.085, W * 0.064, H * 0.025, shade(c, 0.78), 5 * u);
        B(x + 6 * u, groundY - H * 0.06, 5 * u, H * 0.06, '#64748b', 2 * u);
        B(x + W * 0.064 - 11 * u, groundY - H * 0.06, 5 * u, H * 0.06, '#64748b', 2 * u);
      }
    }
    function tableAt(cx, w, c, topY) {
      var y = topY || groundY - H * 0.16;
      B(cx - w / 2, y, w, H * 0.03, c, 6 * u);
      B(cx - w / 2 + 8 * u, y + H * 0.03, 10 * u, groundY - y - H * 0.03, shade(c, 0.75), 3 * u);
      B(cx + w / 2 - 18 * u, y + H * 0.03, 10 * u, groundY - y - H * 0.03, shade(c, 0.75), 3 * u);
      return y;
    }
    function vehicle(cx, w, body, kind) {
      var y = groundY - H * 0.2;
      if (kind === 'rickshaw') {
        ctx.beginPath(); ctx.arc(cx - w * 0.1, y - H * 0.02, w * 0.34, Math.PI * 0.95, Math.PI * 1.95);
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 10 * u; ctx.stroke();
        B(cx - w * 0.42, y + H * 0.02, w * 0.55, H * 0.05, '#16a34a', 8 * u);
        B(cx + w * 0.16, y + H * 0.05, w * 0.3, H * 0.035, '#7a4a21', 5 * u);
        L(cx + w * 0.3, y + H * 0.08, cx + w * 0.42, groundY - 16 * u, '#334155', 5 * u);
        L(cx + w * 0.42, y - H * 0.06, cx + w * 0.42, y + H * 0.02, '#334155', 5 * u);
        [[-0.32], [0.05], [0.42]].forEach(function (p) {
          C(cx + w * p[0], groundY - 18 * u, 18 * u, '#1e293b');
          C(cx + w * p[0], groundY - 18 * u, 7 * u, '#cbd5e1');
        });
        return;
      }
      var bh = kind === 'bus' || kind === 'truck' || kind === 'fire' || kind === 'ambulance'
        ? H * 0.24 : H * 0.15;
      B(cx - w / 2, groundY - bh - H * 0.045, w, bh, dark ? shade(body, 0.62) : body, 14 * u);
      if (kind === 'car' || kind === 'cng')
        B(cx - w * 0.32, groundY - bh - H * 0.13, w * 0.6, H * 0.1, dark ? shade(body, 0.7) : shade(body, 1.12), 12 * u);
      var wy = groundY - bh - H * 0.045 + bh * 0.14;
      for (var i = 0; i < (kind === 'bus' ? 5 : 3); i++)
        B(cx - w * 0.44 + i * w * 0.19, wy, w * 0.15, bh * 0.34,
          (dark || dusk) ? '#fde68a' : '#bae6fd', 5 * u);
      if (kind === 'ambulance') {
        B(cx - w * 0.05, groundY - H * 0.19, w * 0.1, H * 0.1, '#dc2626', 3 * u);
        B(cx - w * 0.11, groundY - H * 0.16, w * 0.22, H * 0.04, '#dc2626', 3 * u);
        C(cx, groundY - bh - H * 0.06, 9 * u, '#ef4444');
      }
      if (kind === 'fire') {
        L(cx - w * 0.4, groundY - bh - H * 0.07, cx + w * 0.42, groundY - bh - H * 0.16, '#e2e8f0', 9 * u);
        B(cx - w * 0.44, groundY - H * 0.14, w * 0.88, H * 0.035, '#facc15', 4 * u);
      }
      if (kind === 'cng') B(cx - w * 0.5, groundY - H * 0.09, w, H * 0.03, '#14532d', 4 * u);
      [-0.33, 0.33].forEach(function (p) {
        C(cx + w * p, groundY - 20 * u, 21 * u, '#1e293b');
        C(cx + w * p, groundY - 20 * u, 9 * u, '#cbd5e1');
      });
      C(cx + w * 0.47, groundY - H * 0.1, 8 * u, (dark || dusk) ? '#fef08a' : '#fde68a');
    }
    function boatAt(cx, w, hull, cabin) {
      var y = groundY - H * 0.03;
      poly(ctx, [[cx - w / 2, y - H * 0.09], [cx + w / 2, y - H * 0.09],
        [cx + w * 0.36, y + H * 0.02], [cx - w * 0.36, y + H * 0.02]], hull);
      B(cx - w / 2, y - H * 0.115, w, H * 0.03, shade(hull, 1.25), 5 * u);
      if (cabin) {
        B(cx - w * 0.3, y - H * 0.26, w * 0.6, H * 0.15, '#f8fafc', 8 * u);
        B(cx - w * 0.34, y - H * 0.29, w * 0.68, H * 0.035, accent, 6 * u);
        winGrid(cx - w * 0.26, y - H * 0.24, w * 0.52, H * 0.09, 4, 1);
      } else {
        ctx.beginPath(); ctx.arc(cx, y - H * 0.1, w * 0.22, Math.PI, 0);
        ctx.fillStyle = '#d6a94f'; ctx.fill();
        L(cx + w * 0.3, y - H * 0.1, cx + w * 0.48, y + H * 0.05, '#7a4a21', 6 * u);
      }
    }
    function sign45() {
      var text = def.sign;
      var w = Math.min(W * 0.62, Math.max(W * 0.3, W * (0.14 + text.length * 0.024)));
      var h = H * 0.092, x = (W - w) / 2, y = H * 0.032;
      B(x, y, w, h, accent, 10 * u);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.5 * u;
      rr(ctx, x + 4 * u, y + 4 * u, w - 8 * u, h - 8 * u, 7 * u); ctx.stroke();
      var fs = h * 0.58;
      ctx.font = '700 ' + Math.round(fs) + 'px "Hind Siliguri", system-ui, sans-serif';
      var tw = ctx.measureText(text).width;
      if (tw > w * 0.88) {
        fs = fs * w * 0.88 / tw;
        ctx.font = '700 ' + Math.round(fs) + 'px "Hind Siliguri", system-ui, sans-serif';
      }
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, W / 2, y + h / 2 + 1);
    }

    /* ----- backdrop + ground / wall + floor ----- */
    if (def.kind === 'out') {
      var skyStops = {
        dawn: ['#7c5aa8', '#f2a0a0', '#ffd9a0'], morning: ['#7ec8f7', '#bfe6fb', '#e8f7ff'],
        noon: ['#a5e3f7', '#d9f4fd', '#ffffff'], afternoon: ['#6fb7e8', '#bfe0f2', '#ffe3b3'],
        evening: ['#7c4a8c', '#e07a4f', '#f7c873'], night: ['#0b1026', '#1b2450', '#2b3a6b']
      }[canon];
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, skyStops[0]); g.addColorStop(0.6, skyStops[1]); g.addColorStop(1, skyStops[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (!dark) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        [[0.16, 0.13, 1], [0.56, 0.08, 0.7], [0.36, 0.21, 0.55]].forEach(function (c) {
          E(W * c[0], H * c[1], 56 * c[2] * u, 19 * c[2] * u, 'rgba(255,255,255,0.9)');
          E(W * c[0] - 34 * c[2] * u, H * c[1] + 6 * u, 36 * c[2] * u, 14 * c[2] * u, 'rgba(255,255,255,0.9)');
          E(W * c[0] + 36 * c[2] * u, H * c[1] + 6 * u, 40 * c[2] * u, 15 * c[2] * u, 'rgba(255,255,255,0.9)');
        });
      }
      var backC = dark ? '#1e2a44' : dusk ? '#8a5a6b' : '#9fc7a8';
      if (def.back === 'hills' || def.back === 'mountains') {
        var mh = def.back === 'mountains' ? 0.52 : 0.3;
        poly(ctx, [[0, groundY], [W * 0.22, groundY - H * mh], [W * 0.45, groundY]], shade(backC, 0.92));
        poly(ctx, [[W * 0.38, groundY], [W * 0.66, groundY - H * mh * 1.15], [W * 0.92, groundY]], backC);
        poly(ctx, [[W * 0.72, groundY], [W * 0.95, groundY - H * mh * 0.8], [W, groundY]], shade(backC, 1.08));
        if (def.back === 'mountains') {
          poly(ctx, [[W * 0.6, groundY - H * mh * 0.92], [W * 0.66, groundY - H * mh * 1.15],
            [W * 0.72, groundY - H * mh * 0.92]], '#ffffff');
        }
      } else if (def.back === 'buildings' || def.back === 'cityfar') {
        var rB = rng(seed + 3);
        for (var bi = 0; bi < 7; bi++) {
          var bw = W * (0.11 + rB() * 0.06), bh2 = H * (0.3 + rB() * 0.34);
          var bx = bi * W / 7 + rB() * W * 0.02;
          B(bx, groundY - bh2, bw, bh2, dark ? '#232f4d' : ['#cbd5e1', '#fde68a', '#fbcfe8', '#bfdbfe'][bi % 4], 4 * u);
          winGrid(bx + bw * 0.1, groundY - bh2 + H * 0.03, bw * 0.8, bh2 * 0.8, 2, 4);
        }
      } else if (def.back === 'trees') {
        for (var ti2 = 0; ti2 < 6; ti2++) {
          var tx = W * (0.06 + ti2 * 0.18), ts = 0.75 + ((seed + ti2 * 7) % 3) * 0.14;
          C(tx, groundY - H * 0.24 * ts, 52 * u * ts, dark ? '#12351f' : shade('#57b96a', 0.9 + (ti2 % 3) * 0.1));
          B(tx - 5 * u, groundY - H * 0.16 * ts, 10 * u, H * 0.16 * ts, '#5b3a1e', 4 * u);
        }
      } else if (def.back === 'fields') {
        for (var fi = 0; fi < 5; fi++)
          B(0, groundY - H * (0.3 - fi * 0.06), W, H * 0.06,
            dark ? shade('#3f7a3a', 0.5 + fi * 0.08) : ['#86c860', '#a3d97a', '#7ab648', '#b7e28c', '#8fce5e'][fi], 0);
      } else if (def.back === 'water') {
        B(0, groundY - H * 0.3, W, H * 0.3, dark ? '#173a5e' : '#7dd3fc', 0);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3 * u;
        for (var wi = 0; wi < 4; wi++) {
          ctx.beginPath();
          for (var wx2 = 0; wx2 <= W; wx2 += W / 24)
            ctx.lineTo(wx2, groundY - H * (0.06 + wi * 0.07) + Math.sin(wx2 / W * 9 + t * 1.6 + wi) * 3 * u);
          ctx.stroke();
        }
        E(W * 0.12, groundY - H * 0.31, W * 0.16, H * 0.035, dark ? '#14532d' : '#57b96a');
        E(W * 0.9, groundY - H * 0.31, W * 0.14, H * 0.03, dark ? '#14532d' : '#57b96a');
      }
      var groundCols = { grass: '#5cb85c', dirt: '#c99a5b', road: '#64748b',
        water: '#38bdf8', sand: '#f2d492', court: '#4da653', platform: '#b6bec9', mud: '#a97c50' };
      var gc = groundCols[def.ground] || '#5cb85c';
      B(0, groundY, W, H - groundY, dark ? shade(gc, 0.45) : dusk ? shade(gc, 0.82) : gc, 0);
      if (def.ground === 'road') {
        B(0, groundY, W, H * 0.018, '#e2e8f0', 0);
        for (var di = 0; di < 8; di++)
          B(W * (0.03 + di * 0.125), groundY + (H - groundY) * 0.48, W * 0.07, H * 0.014, '#fde047', 3 * u);
      } else if (def.ground === 'dirt') {
        poly(ctx, [[W * 0.38, groundY], [W * 0.62, groundY], [W * 0.78, H], [W * 0.22, H]],
          dark ? '#6b4a2a' : '#e0b878');
      } else if (def.ground === 'grass' || def.ground === 'court') {
        var rG = rng(seed + 11);
        ctx.strokeStyle = dark ? '#1d4d2b' : '#3d9e4d'; ctx.lineWidth = 3 * u;
        for (var gi = 0; gi < 42; gi++) {
          var gx = rG() * W, gy = groundY + rG() * (H - groundY);
          L(gx, gy, gx - 4 * u, gy - 11 * u, ctx.strokeStyle, 3 * u);
          L(gx, gy, gx + 4 * u, gy - 13 * u, ctx.strokeStyle, 3 * u);
        }
        if (def.ground === 'court') {
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4 * u;
          ctx.beginPath(); ctx.ellipse(W / 2, groundY + (H - groundY) * 0.55, W * 0.3, (H - groundY) * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (def.ground === 'water') {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3 * u;
        for (var wj = 0; wj < 3; wj++) {
          ctx.beginPath();
          for (var wx3 = 0; wx3 <= W; wx3 += W / 24)
            ctx.lineTo(wx3, groundY + (H - groundY) * (0.3 + wj * 0.28) + Math.sin(wx3 / W * 8 + t * 2 + wj) * 3 * u);
          ctx.stroke();
        }
      } else if (def.ground === 'platform') {
        B(0, groundY, W, H * 0.02, '#facc15', 0);
        ctx.strokeStyle = 'rgba(71,85,105,0.4)'; ctx.lineWidth = 2 * u;
        for (var pi2 = 1; pi2 < 8; pi2++) L(W * pi2 / 8, groundY, W * pi2 / 8 - W * 0.02, H, 'rgba(71,85,105,0.4)', 2 * u);
      } else if (def.ground === 'sand') {
        var rS = rng(seed + 5);
        for (var sdi = 0; sdi < 36; sdi++)
          C(rS() * W, groundY + rS() * (H - groundY), 2.6 * u, 'rgba(180,130,60,0.5)');
      }
    } else {
      var wallTop = dark ? shade(def.ground, 0.42) : dusk ? shade(def.ground, 0.86) : def.ground;
      var wallBot = dark ? shade(def.ground, 0.32) : shade(def.ground, 0.92);
      var wg = ctx.createLinearGradient(0, 0, 0, H);
      wg.addColorStop(0, wallTop); wg.addColorStop(1, wallBot);
      ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 2 * u;
      for (var px2 = W * 0.125; px2 < W; px2 += W * 0.125) L(px2, 0, px2, groundY, 'rgba(0,0,0,0.06)', 2 * u);
      B(0, groundY - H * 0.018, W, H * 0.018, accent, 0);
      var floorCols = { wood: '#b07a45', tile: '#cbd5e1', carpet: '#0f766e', marble: '#e7e5e4' };
      var fc = floorCols[def.back] || '#b07a45';
      B(0, groundY, W, H - groundY, dark ? shade(fc, 0.5) : fc, 0);
      ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = 2 * u;
      for (var fj = 1; fj < 4; fj++)
        L(0, groundY + (H - groundY) * fj / 4, W, groundY + (H - groundY) * fj / 4, 'rgba(0,0,0,0.14)', 2 * u);
      if (def.back === 'tile' || def.back === 'marble')
        for (var fk = 1; fk < 8; fk++) L(W * fk / 8, groundY, W * fk / 8 - W * 0.03, H, 'rgba(0,0,0,0.12)', 2 * u);
      if (def.back === 'carpet') {
        for (var fm = 0; fm < 6; fm++)
          B(W * (0.04 + fm * 0.16), groundY + (H - groundY) * 0.22, W * 0.12, (H - groundY) * 0.55,
            fm % 2 ? '#115e59' : '#0d9488', 6 * u);
      }
    }

    /* ----- element painters ----- */
    var EL = {
      tree: function (cx) { treeAt(cx, 1); },
      mango: function (cx) {
        treeAt(cx, 1.08, '#2f8f3e');
        var r = rng(seed + Math.round(cx));
        for (var i = 0; i < 9; i++)
          C(cx + (r() - 0.5) * 150 * u, groundY - (120 + r() * 80) * u, 9 * u, '#f59e0b');
      },
      banyan: function (cx) {
        B(cx - 16 * u, groundY - H * 0.34, 32 * u, H * 0.34, '#6b4423', 10 * u);
        [-0.16, 0.16].forEach(function (p) {
          L(cx + W * p, groundY - H * 0.3, cx + W * p * 1.15, groundY, '#8a5a33', 7 * u);
        });
        var lc = dark ? '#14532d' : '#2e9e4f', lc2 = dark ? '#166534' : '#3cb75e';
        C(cx, groundY - H * 0.46, W * 0.17, lc);
        C(cx - W * 0.15, groundY - H * 0.38, W * 0.11, lc2);
        C(cx + W * 0.15, groundY - H * 0.38, W * 0.11, lc2);
        C(cx, groundY - H * 0.58, W * 0.1, lc2);
      },
      palm: function (cx) {
        ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 11 * u;
        ctx.beginPath(); ctx.moveTo(cx, groundY);
        ctx.quadraticCurveTo(cx + 14 * u, groundY - H * 0.26, cx + 34 * u, groundY - H * 0.42); ctx.stroke();
        for (var i = 0; i < 7; i++) {
          var a = Math.PI * (0.08 + i * 0.15);
          ctx.strokeStyle = dark ? '#166534' : '#22a355'; ctx.lineWidth = 7 * u;
          ctx.beginPath(); ctx.moveTo(cx + 34 * u, groundY - H * 0.42);
          ctx.quadraticCurveTo(cx + 34 * u + Math.cos(a) * 80 * u, groundY - H * 0.42 - Math.sin(a) * 62 * u,
            cx + 34 * u + Math.cos(a) * 118 * u, groundY - H * 0.42 - Math.sin(a) * 30 * u + 26 * u);
          ctx.stroke();
        }
        C(cx + 26 * u, groundY - H * 0.405, 10 * u, '#65a30d');
        C(cx + 44 * u, groundY - H * 0.4, 10 * u, '#65a30d');
      },
      bamboo: function (cx) {
        for (var i = -2; i <= 2; i++) {
          var x = cx + i * 22 * u, h = H * (0.52 + ((seed + i * 3) % 3) * 0.06);
          B(x - 6 * u, groundY - h, 12 * u, h, dark ? '#166534' : '#4caf50', 6 * u);
          for (var j = 1; j < 6; j++) B(x - 7 * u, groundY - h * j / 6, 14 * u, 4 * u, '#2e7d32', 2 * u);
          for (var k = 0; k < 4; k++)
            E(x + (k % 2 ? 26 : -26) * u, groundY - h + (18 + k * 26) * u, 30 * u, 9 * u,
              dark ? '#14532d' : '#66bb6a');
        }
      },
      tinhouse: function (cx) { bld(cx, W * 0.3, H * 0.34, '#fde8c8', 'tin'); },
      brickhouse: function (cx) {
        bld(cx, W * 0.34, H * 0.4, '#f5d7b0', 'flat');
        ctx.strokeStyle = 'rgba(180,90,40,0.35)'; ctx.lineWidth = 2 * u;
        for (var i = 1; i < 6; i++)
          L(cx - W * 0.17, groundY - H * 0.4 * i / 6, cx + W * 0.17, groundY - H * 0.4 * i / 6,
            'rgba(180,90,40,0.35)', 2 * u);
      },
      apartment: function (cx) {
        var cols = ['#fde68a', '#fbcfe8', '#bfdbfe', '#bbf7d0'];
        bld(cx, W * 0.27, H * 0.62, cols[Math.abs(Math.round(cx / W * 10) + seed) % 4], 'flat');
        for (var i = 0; i < 4; i++)
          B(cx - W * 0.1, groundY - H * (0.16 + i * 0.14), W * 0.2, H * 0.018, 'rgba(71,85,105,0.55)', 3 * u);
      },
      shoprow: function (cx) {
        bld(cx, W * 0.3, H * 0.52, ['#fde8c8', '#dbeafe', '#fce7f3'][seed % 3], 'flat');
        stallAt(cx, accent, ['#f59e0b', '#db2777', '#22c55e', '#38bdf8']);
      },
      mall: function (cx) {
        bld(cx, W * 0.52, H * 0.5, '#e0e7ff', 'flat');
        B(cx - W * 0.2, groundY - H * 0.46, W * 0.4, H * 0.16, dark ? '#fde68a' : '#7dd3fc', 10 * u);
        for (var i = 0; i < 5; i++) L(cx - W * 0.2 + i * W * 0.1, groundY - H * 0.46,
          cx - W * 0.2 + i * W * 0.1, groundY - H * 0.3, 'rgba(255,255,255,0.8)', 4 * u);
      },
      schoolbld: function (cx) {
        bld(cx, W * 0.44, H * 0.42, def.id === 'kindergarten' ? '#fef08a' : '#fef3c7', 'flat');
        B(cx - W * 0.22, groundY - H * 0.42, W * 0.44, H * 0.045, accent, 4 * u);
      },
      collegebld: function (cx) {
        bld(cx, W * 0.5, H * 0.52, '#e7e5e4', 'flat');
        for (var i = -2; i <= 2; i++)
          B(cx + i * W * 0.09 - 7 * u, groundY - H * 0.4, 14 * u, H * 0.4, '#f8fafc', 5 * u);
        poly(ctx, [[cx - W * 0.27, groundY - H * 0.52], [cx, groundY - H * 0.63],
          [cx + W * 0.27, groundY - H * 0.52]], accent);
      },
      mosque: function (cx) { bld(cx, W * 0.4, H * 0.38, '#f8fafc', 'dome'); },
      minaret: function (cx) {
        B(cx - W * 0.028, groundY - H * 0.58, W * 0.056, H * 0.58, dark ? '#94a3b8' : '#f1f5f9', 8 * u);
        B(cx - W * 0.045, groundY - H * 0.44, W * 0.09, H * 0.03, accent, 5 * u);
        poly(ctx, [[cx - W * 0.04, groundY - H * 0.58], [cx, groundY - H * 0.7],
          [cx + W * 0.04, groundY - H * 0.58]], accent);
        C(cx, groundY - H * 0.715, 6 * u, '#facc15');
        winGrid(cx - W * 0.018, groundY - H * 0.4, W * 0.036, H * 0.3, 1, 3);
      },
      fort: function (cx) {
        B(cx - W * 0.3, groundY - H * 0.34, W * 0.6, H * 0.34, dark ? '#7c4a2d' : '#c98a5a', 8 * u);
        for (var i = 0; i < 9; i++)
          B(cx - W * 0.3 + i * W * 0.072, groundY - H * 0.385, W * 0.045, H * 0.05, dark ? '#7c4a2d' : '#c98a5a', 3 * u);
        [-0.3, 0.3].forEach(function (p) {
          B(cx + W * p - W * 0.045, groundY - H * 0.48, W * 0.09, H * 0.48, dark ? '#8a5a33' : '#d9a066', 10 * u);
          ctx.beginPath(); ctx.arc(cx + W * p, groundY - H * 0.48, W * 0.05, Math.PI, 0);
          ctx.fillStyle = dark ? '#5b3a1e' : '#92600f'; ctx.fill();
        });
        ctx.beginPath(); ctx.arc(cx, groundY - H * 0.16, W * 0.075, Math.PI, 0);
        ctx.fillStyle = '#3f2a18'; ctx.fill();
        B(cx - W * 0.075, groundY - H * 0.16, W * 0.15, H * 0.16, '#3f2a18', 0);
        winGrid(cx - W * 0.24, groundY - H * 0.3, W * 0.48, H * 0.12, 5, 1);
      },
      gate: function (cx) {
        [-0.17, 0.17].forEach(function (p) {
          B(cx + W * p - W * 0.028, groundY - H * 0.44, W * 0.056, H * 0.44, accent, 8 * u);
          C(cx + W * p, groundY - H * 0.47, 13 * u, '#facc15');
        });
        ctx.strokeStyle = accent; ctx.lineWidth = 13 * u;
        ctx.beginPath(); ctx.arc(cx, groundY - H * 0.44, W * 0.17, Math.PI, 0); ctx.stroke();
        B(cx - W * 0.13, groundY - H * 0.63, W * 0.26, H * 0.055, '#ffffff', 8 * u);
        C(cx, groundY - H * 0.602, 10 * u, accent);
      },
      flyover: function (cx) {
        B(0, groundY - H * 0.42, W, H * 0.07, '#94a3b8', 0);
        B(0, groundY - H * 0.46, W, H * 0.025, '#cbd5e1', 0);
        for (var i = 0; i < 10; i++) L(W * i / 10, groundY - H * 0.46, W * i / 10, groundY - H * 0.42, '#64748b', 5 * u);
        [-0.32, 0, 0.32].forEach(function (p) {
          B(cx + W * p - W * 0.03, groundY - H * 0.35, W * 0.06, H * 0.35, '#a8b3c2', 6 * u);
        });
        vehicle(cx - W * 0.24, W * 0.17, '#f59e0b', 'car');
        ctx.save(); ctx.translate(0, -H * 0.442); vehicle(cx + W * 0.2, W * 0.16, '#38bdf8', 'car'); ctx.restore();
      },
      footbridge: function (cx) {
        ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 12 * u;
        ctx.beginPath(); ctx.moveTo(0, groundY - H * 0.3);
        ctx.quadraticCurveTo(cx, groundY - H * 0.52, W, groundY - H * 0.3); ctx.stroke();
        ctx.lineWidth = 5 * u;
        ctx.beginPath(); ctx.moveTo(0, groundY - H * 0.38);
        ctx.quadraticCurveTo(cx, groundY - H * 0.6, W, groundY - H * 0.38); ctx.stroke();
        for (var i = 0; i <= 10; i++) {
          var fx = i / 10, fy = groundY - H * (0.3 + Math.sin(fx * Math.PI) * 0.11);
          L(W * fx, fy, W * fx, fy - H * 0.08, '#0369a1', 4 * u);
        }
        [-0.42, 0.42].forEach(function (p) {
          for (var s2 = 0; s2 < 5; s2++)
            B(cx + W * p + (p < 0 ? -s2 : s2) * W * 0.018, groundY - H * (0.06 + s2 * 0.055),
              W * 0.07, H * 0.02, '#94a3b8', 3 * u);
        });
      },
      terminal: function (cx) {
        bld(cx, W * 0.42, H * 0.36, '#e0f2fe', 'flat');
        poly(ctx, [[cx - W * 0.3, groundY - H * 0.36], [cx + W * 0.3, groundY - H * 0.36],
          [cx + W * 0.24, groundY - H * 0.46], [cx - W * 0.24, groundY - H * 0.46]], accent);
        for (var i = -2; i <= 2; i++) L(cx + i * W * 0.11, groundY - H * 0.36, cx + i * W * 0.11, groundY, '#64748b', 6 * u);
      },
      stage: function (cx) {
        B(cx - W * 0.26, groundY - H * 0.5, W * 0.52, H * 0.42, '#fff7ed', 10 * u);
        B(cx - W * 0.26, groundY - H * 0.5, W * 0.52, H * 0.09, accent, 8 * u);
        [-0.26, 0.26].forEach(function (p) {
          B(cx + W * p - (p < 0 ? 0 : W * 0.05), groundY - H * 0.5, W * 0.05, H * 0.42, accent, 6 * u);
        });
        B(cx - W * 0.3, groundY - H * 0.1, W * 0.6, H * 0.1, '#92600f', 8 * u);
        C(cx, groundY - H * 0.3, 30 * u, '#facc15');
        C(cx, groundY - H * 0.3, 19 * u, '#ffffff');
      },
      ferris: function (cx) {
        var cy = groundY - H * 0.42, r = H * 0.34;
        L(cx - r * 0.55, groundY, cx, cy, '#7c3aed', 8 * u);
        L(cx + r * 0.55, groundY, cx, cy, '#7c3aed', 8 * u);
        ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 7 * u;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        var cols = ['#f472b6', '#facc15', '#38bdf8', '#4ade80'];
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2 + t * 0.25;
          var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
          L(cx, cy, px, py, 'rgba(124,58,237,0.6)', 4 * u);
          B(px - 17 * u, py - 6 * u, 34 * u, 28 * u, cols[i % 4], 8 * u);
        }
        C(cx, cy, 13 * u, '#facc15');
      },
      stall: function (cx) {
        stallAt(cx, accent, ['#f59e0b', '#ef4444', '#22c55e', '#facc15', '#db2777']);
      },
      umbrellas: function (cx) {
        [-0.07, 0.07].forEach(function (p, idx) {
          var x = cx + W * p;
          L(x, groundY, x, groundY - H * 0.3, '#7a4a21', 6 * u);
          ctx.beginPath(); ctx.arc(x, groundY - H * 0.3, W * 0.085, Math.PI, 0);
          ctx.fillStyle = idx ? '#f59e0b' : accent; ctx.fill();
          B(x - W * 0.07, groundY - H * 0.11, W * 0.14, H * 0.11, '#92600f', 6 * u);
          for (var i = 0; i < 5; i++)
            C(x - W * 0.05 + i * W * 0.025, groundY - H * 0.125, 10 * u,
              ['#ef4444', '#facc15', '#22c55e'][i % 3]);
        });
      },
      beachumbrella: function (cx) {
        L(cx, groundY, cx + 12 * u, groundY - H * 0.3, '#7a4a21', 6 * u);
        ctx.beginPath(); ctx.arc(cx + 12 * u, groundY - H * 0.3, W * 0.09, Math.PI, 0);
        ctx.fillStyle = '#f472b6'; ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 12 * u, groundY - H * 0.3, W * 0.045, Math.PI, 0);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        E(cx, groundY - H * 0.015, W * 0.09, H * 0.02, '#38bdf8');
      },
      bus: function (cx) { vehicle(cx, W * 0.3, '#f59e0b', 'bus'); },
      car: function (cx) { vehicle(cx, W * 0.2, '#38bdf8', 'car'); },
      cng: function (cx) { vehicle(cx, W * 0.17, '#22c55e', 'cng'); },
      rickshaw: function (cx) { vehicle(cx, W * 0.22, '#16a34a', 'rickshaw'); },
      ambulance: function (cx) { vehicle(cx, W * 0.26, '#f8fafc', 'ambulance'); },
      firetruck: function (cx) { vehicle(cx, W * 0.3, '#dc2626', 'fire'); },
      train: function (cx) {
        B(0, groundY - H * 0.015, W, H * 0.015, '#475569', 0);
        for (var i = 0; i < 16; i++) B(W * i / 16, groundY - H * 0.008, W * 0.03, H * 0.012, '#7a4a21', 2 * u);
        vehicle(cx, W * 0.62, '#15803d', 'bus');
        B(cx - W * 0.31, groundY - H * 0.31, W * 0.62, H * 0.035, '#facc15', 4 * u);
      },
      crossing: function (cx) {
        B(cx - 6 * u, groundY - H * 0.34, 12 * u, H * 0.34, '#475569', 5 * u);
        B(cx - W * 0.02, groundY - H * 0.4, W * 0.04, H * 0.09, '#1e293b', 6 * u);
        C(cx, groundY - H * 0.375, 9 * u, Math.sin(t * 5) > 0 ? '#ef4444' : '#7f1d1d');
        C(cx, groundY - H * 0.335, 9 * u, Math.sin(t * 5) > 0 ? '#7f1d1d' : '#ef4444');
        ctx.save(); ctx.translate(cx, groundY - H * 0.14); ctx.rotate(-0.1);
        for (var i = 0; i < 6; i++) B(i * W * 0.045, -7 * u, W * 0.045, 14 * u, i % 2 ? '#ffffff' : '#dc2626', 3 * u);
        ctx.restore();
      },
      trafficlight: function (cx) {
        B(cx - 6 * u, groundY - H * 0.42, 12 * u, H * 0.42, '#334155', 5 * u);
        B(cx - W * 0.028, groundY - H * 0.58, W * 0.056, H * 0.18, '#1e293b', 10 * u);
        C(cx, groundY - H * 0.535, 13 * u, '#ef4444');
        C(cx, groundY - H * 0.475, 13 * u, '#facc15');
        C(cx, groundY - H * 0.415, 13 * u, '#22c55e');
      },
      lamp: function (cx) {
        B(cx - 5 * u, groundY - H * 0.4, 10 * u, H * 0.4, '#475569', 4 * u);
        L(cx, groundY - H * 0.4, cx + W * 0.035, groundY - H * 0.43, '#475569', 6 * u);
        C(cx + W * 0.04, groundY - H * 0.425, 11 * u, (dark || dusk) ? '#fef08a' : '#e2e8f0');
        if (dark || dusk) C(cx + W * 0.04, groundY - H * 0.425, 30 * u, 'rgba(253,224,71,0.25)');
      },
      billboard: function (cx) {
        B(cx - 7 * u, groundY - H * 0.34, 14 * u, H * 0.34, '#475569', 5 * u);
        B(cx - W * 0.11, groundY - H * 0.62, W * 0.22, H * 0.3, '#ffffff', 10 * u);
        B(cx - W * 0.11, groundY - H * 0.62, W * 0.22, H * 0.09, accent, 8 * u);
        C(cx - W * 0.05, groundY - H * 0.42, 24 * u, '#facc15');
        B(cx + W * 0.005, groundY - H * 0.47, W * 0.085, H * 0.025, '#94a3b8', 6 * u);
        B(cx + W * 0.005, groundY - H * 0.42, W * 0.065, H * 0.025, '#cbd5e1', 6 * u);
      },
      flagpole: function (cx) {
        B(cx - 4 * u, groundY - H * 0.52, 8 * u, H * 0.52, '#94a3b8', 3 * u);
        var wave = Math.sin(t * 3 + cx) * 5 * u;
        poly(ctx, [[cx, groundY - H * 0.52], [cx + W * 0.1, groundY - H * 0.5 + wave],
          [cx + W * 0.1, groundY - H * 0.43 + wave], [cx, groundY - H * 0.42]], '#006a4e');
        C(cx + W * 0.045, groundY - H * 0.47 + wave * 0.6, 15 * u, '#f42a41');
      },
      boat: function (cx) { boatAt(cx, W * 0.3, '#92600f', false); },
      launch: function (cx) { boatAt(cx, W * 0.44, '#075985', true); },
      ferry: function (cx) {
        boatAt(cx, W * 0.5, '#334155', true);
        vehicle(cx - W * 0.12, W * 0.16, '#f59e0b', 'car');
      },
      plane: function (cx) {
        var y = groundY - H * 0.3;
        E(cx, y, W * 0.19, H * 0.055, '#f8fafc');
        poly(ctx, [[cx - W * 0.17, y - H * 0.02], [cx - W * 0.22, y - H * 0.16],
          [cx - W * 0.13, y - H * 0.16], [cx - W * 0.09, y - H * 0.03]], accent);
        poly(ctx, [[cx - W * 0.02, y + H * 0.03], [cx + W * 0.05, y + H * 0.16],
          [cx + W * 0.11, y + H * 0.16], [cx + W * 0.07, y + H * 0.02]], '#cbd5e1');
        for (var i = 0; i < 7; i++) C(cx - W * 0.1 + i * W * 0.032, y - H * 0.015, 6 * u, '#38bdf8');
        B(cx - W * 0.19, y + H * 0.012, W * 0.38, H * 0.018, accent, 4 * u);
        C(cx - W * 0.08, groundY - 16 * u, 16 * u, '#1e293b');
        C(cx + W * 0.1, groundY - 16 * u, 16 * u, '#1e293b');
        L(cx - W * 0.08, y + H * 0.05, cx - W * 0.08, groundY - 16 * u, '#64748b', 6 * u);
        L(cx + W * 0.1, y + H * 0.05, cx + W * 0.1, groundY - 16 * u, '#64748b', 6 * u);
      },
      haystack: function (cx) {
        poly(ctx, [[cx - W * 0.09, groundY], [cx, groundY - H * 0.34], [cx + W * 0.09, groundY]],
          dark ? '#92600f' : '#e3b341');
        ctx.strokeStyle = 'rgba(146,96,15,0.6)'; ctx.lineWidth = 3 * u;
        for (var i = 1; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(cx - W * 0.09 * (1 - i / 6), groundY - H * 0.34 * i / 6);
          ctx.lineTo(cx + W * 0.09 * (1 - i / 6), groundY - H * 0.34 * i / 6);
          ctx.stroke();
        }
        L(cx, groundY - H * 0.34, cx, groundY - H * 0.4, '#7a4a21', 6 * u);
      },
      scarecrow: function (cx) {
        L(cx, groundY, cx, groundY - H * 0.36, '#7a4a21', 8 * u);
        L(cx - W * 0.07, groundY - H * 0.27, cx + W * 0.07, groundY - H * 0.3, '#7a4a21', 7 * u);
        B(cx - W * 0.045, groundY - H * 0.32, W * 0.09, H * 0.18, '#dc2626', 8 * u);
        C(cx, groundY - H * 0.385, 24 * u, '#f2d492');
        E(cx, groundY - H * 0.425, 40 * u, 10 * u, '#e3b341');
        C(cx - 8 * u, groundY - H * 0.39, 3.5 * u, '#1e293b');
        C(cx + 8 * u, groundY - H * 0.39, 3.5 * u, '#1e293b');
      },
      tubewell: function (cx) {
        B(cx - W * 0.09, groundY - H * 0.02, W * 0.18, H * 0.025, '#b6bec9', 5 * u);
        B(cx - 10 * u, groundY - H * 0.24, 20 * u, H * 0.22, '#0e7490', 7 * u);
        B(cx - 26 * u, groundY - H * 0.27, 52 * u, H * 0.045, '#155e75', 8 * u);
        L(cx + 20 * u, groundY - H * 0.25, cx + W * 0.09, groundY - H * 0.17, '#155e75', 9 * u);
        L(cx - 16 * u, groundY - H * 0.2, cx - W * 0.055, groundY - H * 0.2, '#155e75', 10 * u);
        ctx.strokeStyle = 'rgba(56,189,248,0.85)'; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.moveTo(cx - W * 0.055, groundY - H * 0.2);
        ctx.quadraticCurveTo(cx - W * 0.075, groundY - H * 0.1, cx - W * 0.07, groundY - H * 0.02);
        ctx.stroke();
        B(cx - W * 0.105, groundY - H * 0.085, W * 0.07, H * 0.07, '#f59e0b', 6 * u);
      },
      cow: function (cx) {
        E(cx, groundY - H * 0.17, W * 0.085, H * 0.075, '#f8fafc');
        E(cx - W * 0.03, groundY - H * 0.19, W * 0.035, H * 0.045, '#92400e');
        E(cx + W * 0.035, groundY - H * 0.145, W * 0.028, H * 0.038, '#92400e');
        E(cx + W * 0.1, groundY - H * 0.21, W * 0.038, H * 0.055, '#f8fafc');
        E(cx + W * 0.125, groundY - H * 0.185, W * 0.028, H * 0.032, '#f9a8d4');
        C(cx + W * 0.095, groundY - H * 0.235, 5 * u, '#1e293b');
        L(cx + W * 0.08, groundY - H * 0.26, cx + W * 0.065, groundY - H * 0.3, '#e7e5e4', 6 * u);
        L(cx + W * 0.11, groundY - H * 0.26, cx + W * 0.125, groundY - H * 0.3, '#e7e5e4', 6 * u);
        [-0.055, -0.02, 0.035, 0.065].forEach(function (p) {
          B(cx + W * p - 6 * u, groundY - H * 0.11, 12 * u, H * 0.11, '#f1f5f9', 5 * u);
        });
        L(cx - W * 0.085, groundY - H * 0.2, cx - W * 0.105, groundY - H * 0.05, '#cbd5e1', 6 * u);
      },
      ducks: function (cx) {
        for (var i = 0; i < 3; i++) {
          var x = cx + (i - 1) * W * 0.07, y = groundY - H * (0.03 + (i % 2) * 0.025);
          E(x, y, 30 * u, 17 * u, '#ffffff');
          C(x + 26 * u, y - 18 * u, 13 * u, '#ffffff');
          poly(ctx, [[x + 36 * u, y - 20 * u], [x + 54 * u, y - 15 * u], [x + 36 * u, y - 10 * u]], '#f59e0b');
          C(x + 29 * u, y - 21 * u, 3 * u, '#1e293b');
        }
      },
      pond: function (cx) {
        E(cx, groundY - H * 0.01, W * 0.17, H * 0.045, dark ? '#173a5e' : '#7dd3fc');
        E(cx, groundY - H * 0.018, W * 0.12, H * 0.03, dark ? '#1d4d7a' : '#bae6fd');
        for (var i = 0; i < 4; i++)
          E(cx - W * 0.1 + i * W * 0.065, groundY - H * 0.02, 20 * u, 7 * u, '#22a355');
        C(cx + W * 0.03, groundY - H * 0.035, 9 * u, '#f472b6');
      },
      waterfall: function (cx) {
        poly(ctx, [[cx - W * 0.16, groundY], [cx - W * 0.05, groundY - H * 0.62],
          [cx + W * 0.16, groundY]], dark ? '#334155' : '#8a9a7b');
        B(cx - W * 0.045, groundY - H * 0.6, W * 0.09, H * 0.56, dark ? '#2b6cb0' : '#bae6fd', 8 * u);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4 * u;
        for (var i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + i * W * 0.025, groundY - H * 0.58);
          ctx.lineTo(cx + i * W * 0.03, groundY - H * 0.06);
          ctx.stroke();
        }
        E(cx, groundY - H * 0.02, W * 0.14, H * 0.04, '#7dd3fc');
        for (var j = 0; j < 6; j++) C(cx + (j - 2.5) * W * 0.03, groundY - H * 0.055, 9 * u, 'rgba(255,255,255,0.8)');
      },
      hill: function (cx) {
        poly(ctx, [[cx - W * 0.2, groundY], [cx, groundY - H * 0.48], [cx + W * 0.2, groundY]],
          dark ? '#1d4d2b' : '#57b96a');
        poly(ctx, [[cx - W * 0.07, groundY - H * 0.3], [cx, groundY - H * 0.48],
          [cx + W * 0.07, groundY - H * 0.3]], dark ? '#166534' : '#7ed492');
        treeAt(cx - W * 0.09, 0.62); treeAt(cx + W * 0.1, 0.55);
      },
      crop: function (cx) {
        for (var row = 0; row < 3; row++)
          for (var i = 0; i < 7; i++) {
            var x = cx - W * 0.13 + i * W * 0.043, y = groundY - row * H * 0.035;
            L(x, y, x - 7 * u, y - H * 0.09, dark ? '#166534' : '#22a355', 5 * u);
            L(x, y, x + 7 * u, y - H * 0.1, dark ? '#14532d' : '#2e9e4f', 5 * u);
            C(x, y - H * 0.1, 7 * u, '#facc15');
          }
      },
      mustard: function (cx) {
        B(0, groundY - H * 0.16, W, H * 0.16, dark ? '#8a6d1f' : '#f7d117', 0);
        var r = rng(seed + 21);
        for (var i = 0; i < 90; i++)
          C(r() * W, groundY - r() * H * 0.15, 6 * u, i % 3 ? '#facc15' : '#fef08a');
        void cx;
      },
      flowerbed: function (cx) {
        E(cx, groundY - H * 0.02, W * 0.11, H * 0.04, dark ? '#14532d' : '#3cb75e');
        var cols = ['#f472b6', '#facc15', '#ef4444', '#ffffff', '#a78bfa'];
        var r = rng(seed + Math.round(cx));
        for (var i = 0; i < 16; i++) {
          var x = cx + (r() - 0.5) * W * 0.19, y = groundY - H * (0.03 + r() * 0.07);
          L(x, groundY - H * 0.015, x, y, '#22a355', 4 * u);
          C(x, y, 9 * u, cols[i % cols.length]);
          C(x, y, 4 * u, '#fef08a');
        }
      },
      reeds: function (cx) {
        for (var i = -3; i <= 3; i++) {
          var x = cx + i * 18 * u;
          ctx.strokeStyle = dark ? '#166534' : '#22a355'; ctx.lineWidth = 6 * u;
          ctx.beginPath(); ctx.moveTo(x, groundY);
          ctx.quadraticCurveTo(x + Math.sin(t + i) * 8 * u, groundY - H * 0.18,
            x + Math.sin(t * 1.3 + i) * 14 * u, groundY - H * 0.3);
          ctx.stroke();
          E(x + Math.sin(t * 1.3 + i) * 14 * u, groundY - H * 0.31, 7 * u, 18 * u, '#92600f');
        }
      },
      birds: function (cx) {
        ctx.strokeStyle = dark ? '#cbd5e1' : '#334155'; ctx.lineWidth = 4 * u;
        for (var i = 0; i < 5; i++) {
          var x = cx + (i - 2) * W * 0.09 + Math.sin(t * 0.7 + i) * 10 * u;
          var y = H * (0.16 + (i % 3) * 0.05), flap = Math.sin(t * 6 + i * 2) * 7 * u;
          ctx.beginPath();
          ctx.moveTo(x - 18 * u, y + flap); ctx.quadraticCurveTo(x - 6 * u, y - 9 * u, x, y);
          ctx.quadraticCurveTo(x + 6 * u, y - 9 * u, x + 18 * u, y + flap);
          ctx.stroke();
        }
      },
      kites: function (cx) {
        var cols = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#4ade80'];
        for (var i = 0; i < 5; i++) {
          var x = cx + (i - 2) * W * 0.16 + Math.sin(t + i * 2) * 14 * u;
          var y = H * (0.14 + (i % 3) * 0.09) + Math.cos(t * 1.2 + i) * 8 * u;
          poly(ctx, [[x, y - 34 * u], [x + 26 * u, y], [x, y + 40 * u], [x - 26 * u, y]], cols[i]);
          ctx.strokeStyle = 'rgba(51,65,85,0.6)'; ctx.lineWidth = 2.5 * u;
          ctx.beginPath(); ctx.moveTo(x, y + 40 * u);
          ctx.quadraticCurveTo(x - 20 * u, y + 90 * u, x + 6 * u, y + 140 * u); ctx.stroke();
          for (var j = 0; j < 3; j++) C(x - 8 * u + j * 7 * u, y + (66 + j * 30) * u, 6 * u, cols[(i + j) % 5]);
        }
      },
      baskets: function (cx) {
        [-0.055, 0.055].forEach(function (p, idx) {
          var x = cx + W * p;
          poly(ctx, [[x - W * 0.05, groundY - H * 0.09], [x + W * 0.05, groundY - H * 0.09],
            [x + W * 0.038, groundY], [x - W * 0.038, groundY]], '#b45309');
          for (var i = 0; i < 6; i++)
            C(x - W * 0.035 + i * W * 0.014, groundY - H * 0.1, 11 * u,
              idx ? '#f59e0b' : ['#ef4444', '#facc15', '#22c55e'][i % 3]);
        });
      },
      crates: function (cx) {
        [-0.06, 0.02].forEach(function (p, idx) {
          var x = cx + W * p;
          B(x - W * 0.05, groundY - H * 0.1, W * 0.1, H * 0.1, idx ? '#0d9488' : '#b45309', 6 * u);
          L(x - W * 0.05, groundY - H * 0.05, x + W * 0.05, groundY - H * 0.05, 'rgba(0,0,0,0.25)', 4 * u);
          for (var i = 0; i < 5; i++)
            C(x - W * 0.035 + i * W * 0.018, groundY - H * 0.115, 11 * u,
              ['#f97316', '#facc15', '#84cc16', '#ef4444'][i % 4]);
        });
        B(cx - W * 0.03, groundY - H * 0.19, W * 0.09, H * 0.09, '#92600f', 6 * u);
      },
      fishbaskets: function (cx) {
        [-0.08, 0, 0.08].forEach(function (p) {
          var x = cx + W * p;
          E(x, groundY - H * 0.045, W * 0.055, H * 0.045, '#94a3b8');
          E(x, groundY - H * 0.075, W * 0.05, H * 0.025, '#e2e8f0');
          for (var i = 0; i < 3; i++) {
            var fx = x - W * 0.03 + i * W * 0.03;
            E(fx, groundY - H * 0.085, 20 * u, 8 * u, '#7dd3fc');
            poly(ctx, [[fx + 18 * u, groundY - H * 0.085], [fx + 32 * u, groundY - H * 0.105],
              [fx + 32 * u, groundY - H * 0.065]], '#38bdf8');
            C(fx - 12 * u, groundY - H * 0.088, 3 * u, '#1e293b');
          }
        });
      },
      pots: function (cx) {
        [-0.05, 0.01, 0.07].forEach(function (p, i) {
          var x = cx + W * p, h = H * (0.1 + i * 0.02);
          E(x, groundY - h / 2, W * 0.032, h / 2, ['#b45309', '#92400e', '#c2410c'][i]);
          E(x, groundY - h, W * 0.02, H * 0.014, '#7c2d12');
        });
      },
      plants: function (cx) {
        poly(ctx, [[cx - 24 * u, groundY - H * 0.07], [cx + 24 * u, groundY - H * 0.07],
          [cx + 17 * u, groundY], [cx - 17 * u, groundY]], '#b45309');
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 6 * u;
        [-0.7, -0.3, 0, 0.3, 0.7].forEach(function (a) {
          ctx.beginPath(); ctx.moveTo(cx, groundY - H * 0.07);
          ctx.quadraticCurveTo(cx + Math.sin(a) * 36 * u, groundY - H * 0.07 - 38 * u,
            cx + Math.sin(a) * 56 * u, groundY - H * 0.07 - (56 - Math.abs(a) * 24) * u);
          ctx.stroke();
        });
      },
      railing: function (cx) {
        B(0, groundY - H * 0.02, W, H * 0.02, '#94a3b8', 0);
        L(0, groundY - H * 0.22, W, groundY - H * 0.22, '#475569', 9 * u);
        L(0, groundY - H * 0.12, W, groundY - H * 0.12, '#64748b', 6 * u);
        for (var i = 0; i <= 14; i++)
          L(W * i / 14, groundY - H * 0.22, W * i / 14, groundY - H * 0.02, '#64748b', 5 * u);
        void cx;
      },
      slide: function (cx) {
        L(cx - W * 0.05, groundY, cx - W * 0.05, groundY - H * 0.3, '#64748b', 8 * u);
        for (var i = 0; i < 4; i++)
          B(cx - W * 0.085, groundY - H * (0.07 + i * 0.07), W * 0.07, H * 0.018, '#94a3b8', 4 * u);
        poly(ctx, [[cx - W * 0.05, groundY - H * 0.3], [cx + W * 0.11, groundY - H * 0.04],
          [cx + W * 0.11, groundY], [cx - W * 0.05, groundY - H * 0.24]], '#ef4444');
      },
      swing: function (cx) {
        L(cx - W * 0.08, groundY, cx - W * 0.03, groundY - H * 0.36, '#0369a1', 8 * u);
        L(cx + W * 0.08, groundY, cx + W * 0.03, groundY - H * 0.36, '#0369a1', 8 * u);
        L(cx - W * 0.06, groundY - H * 0.36, cx + W * 0.06, groundY - H * 0.36, '#0369a1', 8 * u);
        var sway = Math.sin(t * 1.6) * W * 0.02;
        L(cx - W * 0.03, groundY - H * 0.36, cx - W * 0.03 + sway, groundY - H * 0.13, '#475569', 4 * u);
        L(cx + W * 0.03, groundY - H * 0.36, cx + W * 0.03 + sway, groundY - H * 0.13, '#475569', 4 * u);
        B(cx - W * 0.045 + sway, groundY - H * 0.13, W * 0.09, H * 0.025, '#f59e0b', 5 * u);
      },
      cricketpitch: function (cx) {
        B(cx - W * 0.045, groundY - H * 0.02, W * 0.09, H * 0.14, '#e8d8a8', 6 * u);
        [-0.008, 0, 0.008].forEach(function (p) {
          B(cx + W * p - 3 * u, groundY - H * 0.1, 6 * u, H * 0.08, '#facc15', 3 * u);
        });
        C(cx + W * 0.09, groundY - H * 0.03, 12 * u, '#dc2626');
        L(cx - W * 0.11, groundY - H * 0.02, cx - W * 0.08, groundY - H * 0.14, '#b45309', 11 * u);
      },
      stadiumlights: function (cx) {
        B(cx - 6 * u, groundY - H * 0.52, 12 * u, H * 0.52, '#475569', 5 * u);
        B(cx - W * 0.045, groundY - H * 0.62, W * 0.09, H * 0.11, '#1e293b', 8 * u);
        for (var i = 0; i < 6; i++)
          C(cx - W * 0.03 + (i % 3) * W * 0.03, groundY - H * (0.585 - Math.floor(i / 3) * 0.045),
            9 * u, (dark || dusk) ? '#fef08a' : '#e2e8f0');
        if (dark || dusk) C(cx, groundY - H * 0.565, 52 * u, 'rgba(253,224,71,0.2)');
      },
      pool: function (cx) {
        B(cx - W * 0.3, groundY - H * 0.13, W * 0.6, H * 0.13, '#e0f2fe', 14 * u);
        B(cx - W * 0.27, groundY - H * 0.11, W * 0.54, H * 0.09, '#38bdf8', 10 * u);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4 * u;
        for (var i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx - W * 0.24, groundY - H * (0.045 + i * 0.03));
          ctx.lineTo(cx + W * 0.24, groundY - H * (0.045 + i * 0.03));
          ctx.stroke();
        }
        L(cx + W * 0.22, groundY - H * 0.13, cx + W * 0.22, groundY - H * 0.34, '#94a3b8', 8 * u);
        B(cx + W * 0.16, groundY - H * 0.35, W * 0.12, H * 0.025, '#f8fafc', 5 * u);
      },
      /* indoor elements */
      sofa: function (cx) {
        B(cx - W * 0.15, groundY - H * 0.24, W * 0.3, H * 0.13, accent, 16 * u);
        B(cx - W * 0.15, groundY - H * 0.15, W * 0.3, H * 0.15, shade(accent, 1.15), 14 * u);
        B(cx - W * 0.13, groundY - H * 0.13, W * 0.11, H * 0.07, '#f59e0b', 10 * u);
        B(cx + W * 0.02, groundY - H * 0.13, W * 0.11, H * 0.07, '#f472b6', 10 * u);
      },
      rug: function (cx) {
        E(cx, groundY + (H - groundY) * 0.45, W * 0.26, (H - groundY) * 0.34, accent);
        E(cx, groundY + (H - groundY) * 0.45, W * 0.19, (H - groundY) * 0.24, shade(accent, 1.3));
      },
      tv: function (cx) {
        B(cx - W * 0.13, groundY - H * 0.42, W * 0.26, H * 0.24, '#1e293b', 10 * u);
        B(cx - W * 0.115, groundY - H * 0.4, W * 0.23, H * 0.2, dark ? '#155e75' : '#7dd3fc', 6 * u);
        C(cx + W * 0.06, groundY - H * 0.34, 17 * u, '#ffd93c');
        poly(ctx, [[cx - W * 0.115, groundY - H * 0.2], [cx - W * 0.03, groundY - H * 0.31],
          [cx + W * 0.04, groundY - H * 0.2]], '#57b96a');
        tableAt(cx, W * 0.3, '#7a4a21', groundY - H * 0.14);
      },
      tvwall: function (cx) {
        for (var r2 = 0; r2 < 2; r2++) for (var i = 0; i < 2; i++) {
          var x = cx - W * 0.11 + i * W * 0.115, y = groundY - H * (0.52 - r2 * 0.24);
          B(x, y, W * 0.105, H * 0.19, '#1e293b', 8 * u);
          B(x + 6 * u, y + 6 * u, W * 0.105 - 12 * u, H * 0.19 - 12 * u,
            ['#7dd3fc', '#f9a8d4', '#86efac', '#fde68a'][(r2 * 2 + i + seed) % 4], 5 * u);
          C(x + W * 0.07, y + H * 0.05, 11 * u, '#ffffff');
        }
      },
      window: function (cx) {
        var w = W * 0.17, h = H * 0.3, x = cx - w / 2, y = H * 0.2;
        B(x, y, w, h, dark ? '#141c3d' : dusk ? '#f6a15c' : '#a8dcf7', 10 * u);
        if (dark) C(x + w * 0.72, y + h * 0.28, 15 * u, '#f5eeda');
        else C(x + w * 0.72, y + h * 0.28, 17 * u, '#ffd93c');
        B(x, y + h * 0.78, w, h * 0.22, dark ? '#1d4d2b' : '#57b96a', 0);
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7 * u;
        rr(ctx, x, y, w, h, 10 * u); ctx.stroke();
        L(cx, y, cx, y + h, '#7a4a21', 5 * u);
        L(x, y + h / 2, x + w, y + h / 2, '#7a4a21', 5 * u);
        poly(ctx, [[x - 6 * u, y - 8 * u], [x + w * 0.24, y - 8 * u], [x + w * 0.1, y + h * 0.8], [x - 6 * u, y + h * 0.8]], accent);
        poly(ctx, [[x + w + 6 * u, y - 8 * u], [x + w * 0.76, y - 8 * u], [x + w * 0.9, y + h * 0.8], [x + w + 6 * u, y + h * 0.8]], accent);
      },
      clock: function (cx) {
        var cy = H * 0.24;
        C(cx, cy, 34 * u, '#ffffff');
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.arc(cx, cy, 34 * u, 0, Math.PI * 2); ctx.stroke();
        var hourA = { dawn: 5.5, morning: 8, noon: 12, afternoon: 16, evening: 18.5, night: 21 }[canon];
        var ha = (hourA % 12) / 12 * Math.PI * 2 - Math.PI / 2;
        L(cx, cy, cx + Math.cos(ha) * 19 * u, cy + Math.sin(ha) * 19 * u, '#334155', 5 * u);
        L(cx, cy, cx + 13 * u, cy - 17 * u, '#334155', 4 * u);
        C(cx, cy, 5 * u, '#dc2626');
      },
      fan: function (cx) {
        L(cx, 0, cx, H * 0.09, '#64748b', 7 * u);
        for (var i = 0; i < 3; i++) {
          var a = t * 7 + i * Math.PI * 2 / 3;
          E(cx + Math.cos(a) * W * 0.07, H * 0.1 + Math.sin(a) * H * 0.012,
            W * 0.065, H * 0.016, 'rgba(100,116,139,0.75)');
        }
        C(cx, H * 0.1, 14 * u, '#475569');
      },
      kitchen: function (cx) {
        B(cx - W * 0.24, groundY - H * 0.22, W * 0.48, H * 0.22, '#e7e5e4', 8 * u);
        B(cx - W * 0.24, groundY - H * 0.25, W * 0.48, H * 0.035, '#78716c', 6 * u);
        B(cx - W * 0.2, groundY - H * 0.52, W * 0.4, H * 0.16, '#f5f5f4', 8 * u);
        for (var i = 0; i < 5; i++)
          B(cx - W * 0.17 + i * W * 0.075, groundY - H * 0.47, W * 0.045, H * 0.09,
            ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#a78bfa'][i], 5 * u);
        [-0.13, 0.02].forEach(function (p) {
          E(cx + W * p, groundY - H * 0.265, W * 0.045, H * 0.016, '#334155');
          B(cx + W * p - W * 0.04, groundY - H * 0.34, W * 0.08, H * 0.075, '#cbd5e1', 8 * u);
          E(cx + W * p, groundY - H * 0.345, W * 0.04, H * 0.014, '#94a3b8');
        });
        C(cx + W * 0.16, groundY - H * 0.3, 20 * u, '#f59e0b');
        for (var s3 = 0; s3 < 3; s3++) {
          ctx.strokeStyle = 'rgba(148,163,184,0.8)'; ctx.lineWidth = 4 * u;
          ctx.beginPath();
          ctx.moveTo(cx - W * 0.13 + s3 * W * 0.07, groundY - H * 0.37);
          ctx.quadraticCurveTo(cx - W * 0.12 + s3 * W * 0.07 + Math.sin(t * 3 + s3) * 6 * u,
            groundY - H * 0.42, cx - W * 0.13 + s3 * W * 0.07, groundY - H * 0.47);
          ctx.stroke();
        }
      },
      fridge: function (cx) {
        B(cx - W * 0.07, groundY - H * 0.52, W * 0.14, H * 0.52, '#e2e8f0', 12 * u);
        L(cx - W * 0.07, groundY - H * 0.34, cx + W * 0.07, groundY - H * 0.34, '#94a3b8', 5 * u);
        B(cx + W * 0.045, groundY - H * 0.46, 7 * u, H * 0.09, '#64748b', 3 * u);
        B(cx + W * 0.045, groundY - H * 0.3, 7 * u, H * 0.12, '#64748b', 3 * u);
        C(cx - W * 0.03, groundY - H * 0.44, 9 * u, '#f472b6');
        C(cx + W * 0.005, groundY - H * 0.41, 7 * u, '#38bdf8');
      },
      bed: function (cx) {
        B(cx - W * 0.19, groundY - H * 0.34, W * 0.05, H * 0.34, '#7a4a21', 8 * u);
        B(cx - W * 0.19, groundY - H * 0.16, W * 0.38, H * 0.13, '#f8fafc', 10 * u);
        B(cx - W * 0.02, groundY - H * 0.16, W * 0.21, H * 0.13, accent, 10 * u);
        B(cx - W * 0.16, groundY - H * 0.21, W * 0.13, H * 0.07, '#ffffff', 12 * u);
        B(cx - W * 0.17, groundY - H * 0.03, 12 * u, H * 0.03, '#5b3a1e', 3 * u);
        B(cx + W * 0.15, groundY - H * 0.03, 12 * u, H * 0.03, '#5b3a1e', 3 * u);
      },
      wardrobe: function (cx) {
        B(cx - W * 0.11, groundY - H * 0.56, W * 0.22, H * 0.56, '#92600f', 10 * u);
        L(cx, groundY - H * 0.56, cx, groundY, '#6b4423', 5 * u);
        B(cx - W * 0.09, groundY - H * 0.52, W * 0.07, H * 0.2, 'rgba(255,255,255,0.35)', 6 * u);
        C(cx - 12 * u, groundY - H * 0.28, 6 * u, '#facc15');
        C(cx + 12 * u, groundY - H * 0.28, 6 * u, '#facc15');
      },
      dining: function (cx) {
        chairsAt(cx - W * 0.14, 1, accent); chairsAt(cx + W * 0.14, 1, accent);
        var y = tableAt(cx, W * 0.42, '#92600f', groundY - H * 0.19);
        B(cx - W * 0.21, y - H * 0.015, W * 0.42, H * 0.02, '#ffffff', 5 * u);
        [-0.13, 0, 0.13].forEach(function (p, i) {
          E(cx + W * p, y - H * 0.03, W * 0.045, H * 0.018, '#f8fafc');
          C(cx + W * p, y - H * 0.04, 13 * u, ['#f59e0b', '#22c55e', '#ef4444'][i]);
        });
        C(cx, y - H * 0.075, 16 * u, '#cbd5e1');
      },
      study: function (cx) {
        var y = tableAt(cx, W * 0.3, '#92600f', groundY - H * 0.2);
        B(cx - W * 0.09, y - H * 0.13, W * 0.13, H * 0.1, '#1e293b', 6 * u);
        B(cx - W * 0.08, y - H * 0.12, W * 0.11, H * 0.08, '#7dd3fc', 4 * u);
        B(cx + W * 0.06, y - H * 0.035, W * 0.09, H * 0.03, '#ffffff', 3 * u);
        L(cx + W * 0.07, y - H * 0.025, cx + W * 0.14, y - H * 0.025, '#94a3b8', 3 * u);
        chairsAt(cx + W * 0.02, 1, accent);
        L(cx - W * 0.14, y, cx - W * 0.11, y - H * 0.14, '#475569', 6 * u);
        C(cx - W * 0.105, y - H * 0.15, 13 * u, (dark || dusk) ? '#fef08a' : '#fde68a');
      },
      bookshelf: function (cx) {
        shelfAt(cx, W * 0.24, H * 0.54,
          ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#a78bfa', '#db2777']);
      },
      shelves: function (cx) {
        shelfAt(cx, W * 0.26, H * 0.5,
          ['#f59e0b', '#22c55e', '#ef4444', '#38bdf8', '#facc15', '#a78bfa']);
      },
      counter: function (cx) {
        B(cx - W * 0.19, groundY - H * 0.22, W * 0.38, H * 0.22, accent, 10 * u);
        B(cx - W * 0.21, groundY - H * 0.255, W * 0.42, H * 0.04, '#f8fafc', 8 * u);
        B(cx - W * 0.13, groundY - H * 0.17, W * 0.26, H * 0.07, 'rgba(255,255,255,0.35)', 8 * u);
        B(cx + W * 0.08, groundY - H * 0.36, W * 0.09, H * 0.09, '#1e293b', 6 * u);
        B(cx + W * 0.09, groundY - H * 0.35, W * 0.07, H * 0.07, '#7dd3fc', 4 * u);
      },
      bankcounter: function (cx) {
        B(cx - W * 0.26, groundY - H * 0.24, W * 0.52, H * 0.24, '#1e3a5f', 10 * u);
        B(cx - W * 0.28, groundY - H * 0.275, W * 0.56, H * 0.04, '#facc15', 8 * u);
        for (var i = 0; i < 3; i++) {
          B(cx - W * 0.22 + i * W * 0.17, groundY - H * 0.52, W * 0.13, H * 0.24, 'rgba(186,230,253,0.75)', 8 * u);
          ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = 5 * u;
          rr(ctx, cx - W * 0.22 + i * W * 0.17, groundY - H * 0.52, W * 0.13, H * 0.24, 8 * u); ctx.stroke();
          C(cx - W * 0.155 + i * W * 0.17, groundY - H * 0.34, 16 * u, '#f2c094');
        }
      },
      clothesrack: function (cx) {
        L(cx - W * 0.13, groundY, cx - W * 0.13, groundY - H * 0.5, '#64748b', 7 * u);
        L(cx + W * 0.13, groundY, cx + W * 0.13, groundY - H * 0.5, '#64748b', 7 * u);
        L(cx - W * 0.14, groundY - H * 0.5, cx + W * 0.14, groundY - H * 0.5, '#64748b', 7 * u);
        var cols = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#a78bfa', '#f472b6'];
        for (var i = 0; i < 6; i++) {
          var x = cx - W * 0.115 + i * W * 0.046;
          poly(ctx, [[x, groundY - H * 0.5], [x + W * 0.038, groundY - H * 0.5],
            [x + W * 0.042, groundY - H * 0.18], [x - W * 0.004, groundY - H * 0.18]],
            cols[(i + seed) % 6]);
        }
      },
      mirror: function (cx) {
        B(cx - W * 0.06, groundY - H * 0.56, W * 0.12, H * 0.5, '#bae6fd', 40 * u);
        ctx.strokeStyle = '#92600f'; ctx.lineWidth = 7 * u;
        rr(ctx, cx - W * 0.06, groundY - H * 0.56, W * 0.12, H * 0.5, 40 * u); ctx.stroke();
        L(cx - W * 0.03, groundY - H * 0.48, cx + W * 0.02, groundY - H * 0.3, 'rgba(255,255,255,0.85)', 8 * u);
      },
      poster: function (cx) {
        B(cx - W * 0.075, H * 0.18, W * 0.15, H * 0.34, '#ffffff', 10 * u);
        ctx.strokeStyle = accent; ctx.lineWidth = 5 * u;
        rr(ctx, cx - W * 0.075, H * 0.18, W * 0.15, H * 0.34, 10 * u); ctx.stroke();
        if (def.id === 'blood-bank') {
          ctx.beginPath();
          ctx.moveTo(cx, H * 0.26);
          ctx.quadraticCurveTo(cx + W * 0.045, H * 0.36, cx, H * 0.42);
          ctx.quadraticCurveTo(cx - W * 0.045, H * 0.36, cx, H * 0.26);
          ctx.fillStyle = '#dc2626'; ctx.fill();
        } else if (def.id === 'dentist-chamber') {
          E(cx, H * 0.34, W * 0.04, H * 0.07, '#f8fafc');
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4 * u;
          ctx.beginPath(); ctx.ellipse(cx, H * 0.34, W * 0.04, H * 0.07, 0, 0, Math.PI * 2); ctx.stroke();
          L(cx - W * 0.02, H * 0.4, cx - W * 0.025, H * 0.47, '#e2e8f0', 9 * u);
          L(cx + W * 0.02, H * 0.4, cx + W * 0.025, H * 0.47, '#e2e8f0', 9 * u);
        } else {
          C(cx, H * 0.31, 26 * u, accent);
          C(cx, H * 0.31, 15 * u, '#ffffff');
        }
        for (var i = 0; i < 3; i++)
          B(cx - W * 0.05, H * (0.45 + i * 0.035), W * 0.1, H * 0.016, '#cbd5e1', 5 * u);
      },
      eyechart: function (cx) {
        B(cx - W * 0.08, H * 0.16, W * 0.16, H * 0.42, '#ffffff', 10 * u);
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 5 * u;
        rr(ctx, cx - W * 0.08, H * 0.16, W * 0.16, H * 0.42, 10 * u); ctx.stroke();
        ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var rows = [['E', 44], ['F P', 34], ['T O Z', 26], ['L P E D', 20], ['P E C F D', 15]];
        rows.forEach(function (r2, i) {
          ctx.font = '700 ' + Math.round(r2[1] * u) + 'px system-ui, sans-serif';
          ctx.fillText(r2[0], cx, H * (0.23 + i * 0.075));
        });
      },
      blackboard: function (cx) {
        B(cx - W * 0.24, H * 0.16, W * 0.48, H * 0.3, '#14532d', 10 * u);
        ctx.strokeStyle = '#92600f'; ctx.lineWidth = 8 * u;
        rr(ctx, cx - W * 0.24, H * 0.16, W * 0.48, H * 0.3, 10 * u); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4 * u;
        for (var i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx - W * 0.19, H * (0.24 + i * 0.07));
          ctx.lineTo(cx + W * (0.05 - i * 0.04), H * (0.24 + i * 0.07));
          ctx.stroke();
        }
        C(cx + W * 0.15, H * 0.3, 26 * u, 'rgba(255,255,255,0.15)');
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(cx + W * 0.15, H * 0.3, 26 * u, 0, Math.PI * 2); ctx.stroke();
      },
      whiteboard: function (cx) {
        B(cx - W * 0.2, H * 0.15, W * 0.4, H * 0.28, '#ffffff', 10 * u);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6 * u;
        rr(ctx, cx - W * 0.2, H * 0.15, W * 0.4, H * 0.28, 10 * u); ctx.stroke();
        ['#2563eb', '#dc2626', '#16a34a'].forEach(function (c, i) {
          ctx.strokeStyle = c; ctx.lineWidth = 4 * u;
          ctx.beginPath();
          ctx.moveTo(cx - W * 0.15, H * (0.22 + i * 0.06));
          ctx.lineTo(cx + W * (0.1 - i * 0.05), H * (0.22 + i * 0.06));
          ctx.stroke();
        });
        B(cx + W * 0.08, H * 0.35, W * 0.07, H * 0.05, '#dbeafe', 5 * u);
      },
      computer: function (cx) {
        var y = tableAt(cx, W * 0.24, '#64748b', groundY - H * 0.2);
        B(cx - W * 0.085, y - H * 0.19, W * 0.17, H * 0.15, '#1e293b', 8 * u);
        B(cx - W * 0.075, y - H * 0.18, W * 0.15, H * 0.13, '#0ea5e9', 5 * u);
        for (var i = 0; i < 3; i++)
          B(cx - W * 0.06, y - H * (0.155 - i * 0.04), W * (0.1 - i * 0.025), H * 0.018, 'rgba(255,255,255,0.85)', 4 * u);
        B(cx - W * 0.07, y - H * 0.03, W * 0.14, H * 0.022, '#334155', 5 * u);
        chairsAt(cx, 1, accent);
      },
      examdesks: function (cx) {
        for (var row = 0; row < 2; row++)
          for (var i = 0; i < 3; i++) {
            var x = cx + (i - 1) * W * 0.24, y = groundY - H * (0.13 + row * 0.17);
            B(x - W * 0.09, y, W * 0.18, H * 0.03, '#b45309', 5 * u);
            B(x - W * 0.08, y + H * 0.03, 9 * u, groundY - y - H * 0.03, '#92600f', 3 * u);
            B(x + W * 0.08 - 9 * u, y + H * 0.03, 9 * u, groundY - y - H * 0.03, '#92600f', 3 * u);
            B(x - W * 0.045, y - H * 0.022, W * 0.09, H * 0.02, '#ffffff', 3 * u);
          }
      },
      benchrow: function (cx) {
        for (var row = 0; row < 2; row++) {
          var y = groundY - H * (0.1 + row * 0.15);
          B(cx - W * 0.3, y, W * 0.6, H * 0.035, '#92600f', 6 * u);
          B(cx - W * 0.3, y + H * 0.035, W * 0.6, H * 0.07, '#7a4a21', 5 * u);
        }
      },
      desk: function (cx) {
        var y = tableAt(cx, W * 0.34, '#7a4a21', groundY - H * 0.26);
        B(cx - W * 0.17, y, W * 0.34, H * 0.16, '#92600f', 7 * u);
        B(cx - W * 0.05, y - H * 0.045, W * 0.1, H * 0.04, '#ffffff', 4 * u);
        C(cx + W * 0.11, y - H * 0.03, 11 * u, '#b45309');
      },
      chairs: function (cx) { chairsAt(cx, 3, accent); },
      dentistchair: function (cx) {
        B(cx - W * 0.16, groundY - H * 0.13, W * 0.34, H * 0.07, '#38bdf8', 14 * u);
        ctx.save(); ctx.translate(cx - W * 0.15, groundY - H * 0.13); ctx.rotate(-0.62);
        B(0, -H * 0.06, W * 0.2, H * 0.06, '#38bdf8', 12 * u); ctx.restore();
        B(cx - W * 0.04, groundY - H * 0.06, W * 0.08, H * 0.06, '#64748b', 6 * u);
        L(cx + W * 0.14, groundY - H * 0.1, cx + W * 0.1, groundY - H * 0.42, '#64748b', 8 * u);
        E(cx + W * 0.08, groundY - H * 0.45, W * 0.055, H * 0.03, (dark || dusk) ? '#fef08a' : '#fde68a');
        tableAt(cx + W * 0.2, W * 0.14, '#94a3b8', groundY - H * 0.2);
      },
      clinicbed: function (cx) {
        B(cx - W * 0.17, groundY - H * 0.15, W * 0.34, H * 0.07, '#f8fafc', 10 * u);
        B(cx - W * 0.17, groundY - H * 0.15, W * 0.34, H * 0.035, '#38bdf8', 8 * u);
        B(cx - W * 0.15, groundY - H * 0.2, W * 0.1, H * 0.055, '#ffffff', 10 * u);
        B(cx - W * 0.15, groundY - H * 0.08, 9 * u, H * 0.08, '#94a3b8', 3 * u);
        B(cx + W * 0.14, groundY - H * 0.08, 9 * u, H * 0.08, '#94a3b8', 3 * u);
        L(cx + W * 0.2, groundY, cx + W * 0.2, groundY - H * 0.4, '#64748b', 6 * u);
        B(cx + W * 0.175, groundY - H * 0.42, W * 0.05, H * 0.11, 'rgba(186,230,253,0.95)', 8 * u);
      },
      bloodfridge: function (cx) {
        B(cx - W * 0.1, groundY - H * 0.54, W * 0.2, H * 0.54, '#f8fafc', 12 * u);
        B(cx - W * 0.085, groundY - H * 0.5, W * 0.17, H * 0.4, '#fee2e2', 8 * u);
        for (var r2 = 0; r2 < 3; r2++) for (var i = 0; i < 3; i++)
          B(cx - W * 0.07 + i * W * 0.052, groundY - H * (0.47 - r2 * 0.13), W * 0.04, H * 0.09, '#dc2626', 8 * u);
        B(cx - W * 0.035, groundY - H * 0.085, W * 0.07, H * 0.055, '#dc2626', 6 * u);
        ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(20 * u) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('A+', cx, groundY - H * 0.057);
      },
      sweetcase: function (cx) {
        B(cx - W * 0.24, groundY - H * 0.2, W * 0.48, H * 0.2, '#92600f', 10 * u);
        B(cx - W * 0.24, groundY - H * 0.42, W * 0.48, H * 0.22, 'rgba(186,230,253,0.55)', 10 * u);
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 6 * u;
        rr(ctx, cx - W * 0.24, groundY - H * 0.42, W * 0.48, H * 0.22, 10 * u); ctx.stroke();
        var cols = ['#f59e0b', '#ffffff', '#f472b6', '#facc15'];
        for (var r2 = 0; r2 < 2; r2++) {
          B(cx - W * 0.22, groundY - H * (0.24 + r2 * 0.1), W * 0.44, H * 0.015, '#cbd5e1', 3 * u);
          for (var i = 0; i < 7; i++)
            C(cx - W * 0.19 + i * W * 0.062, groundY - H * (0.265 + r2 * 0.1), 15 * u, cols[(i + r2) % 4]);
        }
      },
      bookstall: function (cx) {
        var y = tableAt(cx, W * 0.34, '#92600f', groundY - H * 0.16);
        var cols = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#a78bfa'];
        for (var i = 0; i < 5; i++) {
          B(cx - W * 0.15 + i * W * 0.062, y - H * 0.13, W * 0.05, H * 0.13, cols[i], 4 * u);
          B(cx - W * 0.15 + i * W * 0.062, y - H * 0.11, W * 0.05, H * 0.025, '#ffffff', 3 * u);
        }
      },
      arches: function (cx) {
        for (var i = -1; i <= 1; i++) {
          var x = cx + i * W * 0.17;
          ctx.beginPath();
          ctx.moveTo(x - W * 0.06, groundY - H * 0.06);
          ctx.lineTo(x - W * 0.06, H * 0.34);
          ctx.arc(x, H * 0.34, W * 0.06, Math.PI, 0);
          ctx.lineTo(x + W * 0.06, groundY - H * 0.06);
          ctx.closePath();
          ctx.fillStyle = dark ? 'rgba(20,60,45,0.65)' : 'rgba(167,243,208,0.55)';
          ctx.fill();
          ctx.strokeStyle = accent; ctx.lineWidth = 6 * u; ctx.stroke();
        }
      },
      prayermats: function (cx) {
        for (var i = 0; i < 3; i++) {
          var x = cx + (i - 1) * W * 0.13;
          B(x - W * 0.055, groundY - H * 0.015, W * 0.11, H * 0.1, ['#047857', '#b45309', '#1d4ed8'][i], 8 * u);
          poly(ctx, [[x - W * 0.035, groundY + H * 0.055], [x, groundY + H * 0.005],
            [x + W * 0.035, groundY + H * 0.055]], 'rgba(255,255,255,0.5)');
        }
      },
      minbar: function (cx) {
        for (var i = 0; i < 4; i++)
          B(cx - W * 0.02 + i * W * 0.035, groundY - H * (0.08 + i * 0.07),
            W * 0.16 - i * W * 0.035, H * 0.07, '#92600f', 5 * u);
        B(cx + W * 0.1, groundY - H * 0.52, W * 0.035, H * 0.24, '#7a4a21', 6 * u);
        ctx.beginPath(); ctx.arc(cx + W * 0.117, groundY - H * 0.52, W * 0.045, Math.PI, 0);
        ctx.fillStyle = accent; ctx.fill();
      },
      wudutaps: function (cx) {
        B(cx - W * 0.24, groundY - H * 0.2, W * 0.48, H * 0.2, '#d6e4ea', 10 * u);
        B(cx - W * 0.24, groundY - H * 0.23, W * 0.48, H * 0.035, '#94a3b8', 6 * u);
        for (var i = 0; i < 5; i++) {
          var x = cx - W * 0.18 + i * W * 0.09;
          B(x - 7 * u, groundY - H * 0.34, 14 * u, H * 0.11, '#64748b', 5 * u);
          L(x, groundY - H * 0.34, x + W * 0.025, groundY - H * 0.34, '#64748b', 8 * u);
          ctx.strokeStyle = 'rgba(56,189,248,0.8)'; ctx.lineWidth = 5 * u;
          ctx.beginPath(); ctx.moveTo(x + W * 0.025, groundY - H * 0.33);
          ctx.lineTo(x + W * 0.025, groundY - H * 0.24); ctx.stroke();
          B(x - W * 0.032, groundY - H * 0.06, W * 0.064, H * 0.03, '#b6bec9', 5 * u);
        }
      },
      shoerack: function (cx) {
        shelfAt(cx, W * 0.2, H * 0.34, ['#334155', '#b45309', '#f8fafc', '#dc2626']);
      },
      lanterns: function (cx) {
        for (var i = 0; i < 5; i++) {
          var x = cx + (i - 2) * W * 0.17;
          var y = H * (0.17 + Math.abs(i - 2) * 0.02) + Math.sin(t * 1.4 + i) * 4 * u;
          L(x, H * 0.1, x, y, 'rgba(71,85,105,0.7)', 3 * u);
          E(x, y + 24 * u, 19 * u, 27 * u, ['#f59e0b', '#ef4444', '#facc15', '#38bdf8', '#f472b6'][i]);
          E(x, y + 24 * u, 10 * u, 18 * u, 'rgba(255,255,255,0.45)');
          if (dark || dusk) C(x, y + 24 * u, 42 * u, 'rgba(253,224,71,0.2)');
        }
      },
      bunting: function (cx) {
        var cols = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#f472b6'];
        for (var row = 0; row < 2; row++) {
          var y0 = H * (0.13 + row * 0.09);
          ctx.strokeStyle = 'rgba(71,85,105,0.7)'; ctx.lineWidth = 3 * u;
          ctx.beginPath(); ctx.moveTo(0, y0);
          ctx.quadraticCurveTo(cx, y0 + H * 0.09, W, y0); ctx.stroke();
          for (var i = 0; i < 14; i++) {
            var f = (i + 0.5) / 14, x = f * W;
            var y = y0 + Math.sin(f * Math.PI) * H * 0.045;
            poly(ctx, [[x - 17 * u, y], [x + 17 * u, y], [x, y + 34 * u]], cols[(i + row) % 5]);
          }
        }
      },
      balloons: function (cx) {
        var cols = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#4ade80'];
        for (var i = 0; i < 5; i++) {
          var x = cx + (i - 2) * 30 * u, y = H * (0.24 + (i % 2) * 0.06) + Math.sin(t * 1.8 + i) * 6 * u;
          ctx.strokeStyle = 'rgba(71,85,105,0.6)'; ctx.lineWidth = 2.5 * u;
          ctx.beginPath(); ctx.moveTo(x, y + 30 * u);
          ctx.quadraticCurveTo(x + 8 * u, y + 70 * u, cx, groundY - H * 0.2); ctx.stroke();
          E(x, y, 25 * u, 31 * u, cols[i]);
          E(x - 8 * u, y - 10 * u, 8 * u, 12 * u, 'rgba(255,255,255,0.55)');
        }
      },
      caketable: function (cx) {
        var y = tableAt(cx, W * 0.36, '#f472b6', groundY - H * 0.18);
        B(cx - W * 0.09, y - H * 0.09, W * 0.18, H * 0.09, '#ffffff', 10 * u);
        B(cx - W * 0.07, y - H * 0.16, W * 0.14, H * 0.075, '#fbcfe8', 10 * u);
        B(cx - W * 0.09, y - H * 0.095, W * 0.18, H * 0.025, '#f472b6', 6 * u);
        for (var i = 0; i < 5; i++) {
          var x = cx - W * 0.05 + i * W * 0.025;
          L(x, y - H * 0.16, x, y - H * 0.21, '#38bdf8', 5 * u);
          E(x, y - H * 0.225, 6 * u, 11 * u, '#f59e0b');
        }
        [-0.14, 0.14].forEach(function (p) {
          E(cx + W * p, y - H * 0.025, W * 0.04, H * 0.016, '#f8fafc');
          C(cx + W * p, y - H * 0.04, 12 * u, '#f59e0b');
        });
      },
      sewing: function (cx) {
        var y = tableAt(cx, W * 0.26, '#94a3b8', groundY - H * 0.18);
        B(cx - W * 0.09, y - H * 0.13, W * 0.18, H * 0.05, '#e2e8f0', 8 * u);
        B(cx - W * 0.09, y - H * 0.13, W * 0.045, H * 0.13, '#cbd5e1', 7 * u);
        B(cx + W * 0.045, y - H * 0.13, W * 0.045, H * 0.1, '#cbd5e1', 7 * u);
        C(cx + W * 0.11, y - H * 0.1, 15 * u, '#64748b');
        B(cx - W * 0.05, y - H * 0.025, W * 0.13, H * 0.022, accent, 4 * u);
        chairsAt(cx, 1, '#0f766e');
      },
      insidebus: function (cx) {
        B(cx - W * 0.42, H * 0.14, W * 0.84, H * 0.3, dark ? '#1e2a52' : '#bae6fd', 18 * u);
        for (var i = 0; i < 4; i++) {
          L(cx - W * 0.42 + i * W * 0.21, H * 0.14, cx - W * 0.42 + i * W * 0.21, H * 0.44, '#64748b', 8 * u);
          E(cx - W * 0.32 + i * W * 0.21, H * 0.38, W * 0.07, H * 0.035, dark ? '#14532d' : '#57b96a');
        }
        L(cx - W * 0.42, H * 0.14, cx + W * 0.42, H * 0.14, '#64748b', 8 * u);
        L(0, H * 0.5, W, H * 0.5, '#94a3b8', 7 * u);
        for (var j = 0; j < 6; j++) {
          ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 6 * u;
          ctx.beginPath(); ctx.arc(W * (0.1 + j * 0.16), H * 0.56, 13 * u, 0, Math.PI * 2); ctx.stroke();
        }
        chairsAt(cx - W * 0.22, 2, '#0369a1'); chairsAt(cx + W * 0.22, 2, '#0369a1');
      },
      insidetrain: function (cx) {
        B(cx - W * 0.42, H * 0.14, W * 0.84, H * 0.3, dark ? '#1e2a52' : '#bae6fd', 18 * u);
        for (var i = 0; i < 4; i++) {
          L(cx - W * 0.42 + i * W * 0.21, H * 0.14, cx - W * 0.42 + i * W * 0.21, H * 0.44, '#475569', 8 * u);
          E(cx - W * 0.32 + i * W * 0.21, H * 0.38, W * 0.07, H * 0.035, dark ? '#14532d' : '#57b96a');
          B(cx - W * 0.4 + i * W * 0.21, H * 0.14, W * 0.035, H * 0.3, '#15803d', 6 * u);
        }
        B(cx - W * 0.3, H * 0.48, W * 0.6, H * 0.025, '#94a3b8', 5 * u);
        [-0.18, 0.02, 0.2].forEach(function (p, i2) {
          B(cx + W * p, H * 0.4, W * 0.09, H * 0.08, ['#ef4444', '#38bdf8', '#f59e0b'][i2], 7 * u);
        });
        chairsAt(cx - W * 0.22, 2, '#15803d'); chairsAt(cx + W * 0.22, 2, '#15803d');
      }
    };
    var POS45 = { LL: 0.08, L: 0.17, ML: 0.34, C: 0.5, MR: 0.66, R: 0.83, RR: 0.92 };
    def.elements.forEach(function (code) {
      var parts = code.split('@');
      var fn = EL[parts[0]];
      if (fn) fn(W * (POS45[parts[1]] || 0.5));
    });
    sign45();
    return groundY;
  }

  /* ----- Phase 45 time grading + weather (background layer) ----- */
  function applyTimeGrade45(ctx, W, H, scene, t) {
    var canon = scene._time45 || normalizeTime45(scene.timeOfDay);
    var indoor = isIndoor45(scene.set);
    var isNew = !!SET45_BY_ID[scene.set];
    var u = Math.min(W, H) / 720;
    function wash(rgba) { ctx.fillStyle = rgba; ctx.fillRect(0, 0, W, H); }
    function glow(x, y, r, rgba) {
      var g = ctx.createRadialGradient(x, y, 4 * u, x, y, r);
      g.addColorStop(0, rgba); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    function lampGlow(x, y) {
      glow(x, y, W * 0.24, 'rgba(253,224,71,0.4)');
      circle(ctx, x, y, 10 * u, '#fef08a');
    }
    function streetLamps() {
      [0.07, 0.93].forEach(function (p) {
        var x = W * p;
        ctx.fillStyle = 'rgba(30,41,59,0.85)';
        ctx.fillRect(x - 4 * u, H * 0.52, 8 * u, H * 0.32);
        lampGlow(x, H * 0.5);
      });
    }
    function sunDisc(x, y, r, core, halo) {
      circle(ctx, x, y, r * 1.7, halo);
      circle(ctx, x, y, r, core);
    }
    if (canon === 'dawn') {
      wash('rgba(244,140,160,0.2)');
      var dg = ctx.createLinearGradient(0, H * 0.35, 0, H * 0.86);
      dg.addColorStop(0, 'rgba(255,170,120,0)');
      dg.addColorStop(1, 'rgba(255,150,110,0.3)');
      ctx.fillStyle = dg; ctx.fillRect(0, H * 0.35, W, H * 0.51);
      if (!indoor) {
        glow(W * 0.14, H * 0.58, W * 0.42, 'rgba(255,170,110,0.55)');
        if (isNew) sunDisc(W * 0.14, H * 0.58, 30 * u, '#ffb26b', 'rgba(255,150,110,0.35)');
        streetLamps();
      } else {
        glow(W * 0.16, H * 0.3, W * 0.5, 'rgba(255,170,140,0.4)');
        lampGlow(W * 0.5, H * 0.12);
      }
      /* low mist band */
      ctx.fillStyle = 'rgba(255,240,240,0.22)';
      ellipse(ctx, W * 0.3, H * 0.8, W * 0.42, H * 0.045, 'rgba(255,240,240,0.22)');
      ellipse(ctx, W * 0.75, H * 0.85, W * 0.4, H * 0.04, 'rgba(255,240,240,0.18)');
    } else if (canon === 'morning') {
      wash('rgba(255,240,200,0.07)');
      if (!indoor) {
        glow(W * 0.84, H * 0.14, W * 0.4, 'rgba(255,230,150,0.4)');
        if (isNew) sunDisc(W * 0.84, H * 0.14, 32 * u, '#ffd93c', 'rgba(255,220,90,0.4)');
      } else glow(W * 0.2, H * 0.22, W * 0.55, 'rgba(255,240,200,0.35)');
    } else if (canon === 'noon') {
      wash('rgba(255,255,255,0.15)');
      if (!indoor) {
        glow(W * 0.84, H * 0.1, W * 0.46, 'rgba(255,255,230,0.55)');
        if (isNew) sunDisc(W * 0.84, H * 0.1, 36 * u, '#fff3b0', 'rgba(255,250,200,0.55)');
        ctx.strokeStyle = 'rgba(255,240,180,0.75)'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2 + 0.3;
          ctx.beginPath();
          ctx.moveTo(W * 0.84 + Math.cos(a) * 52 * u, H * 0.1 + Math.sin(a) * 52 * u);
          ctx.lineTo(W * 0.84 + Math.cos(a) * 74 * u, H * 0.1 + Math.sin(a) * 74 * u);
          ctx.stroke();
        }
        /* heat haze near the ground */
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ellipse(ctx, W * 0.5, H * 0.82, W * 0.46, H * 0.035, 'rgba(255,255,255,0.14)');
      } else glow(W * 0.5, H * 0.1, W * 0.6, 'rgba(255,255,240,0.4)');
    } else if (canon === 'afternoon') {
      wash('rgba(255,180,90,0.14)');
      if (!indoor) {
        glow(W * 0.8, H * 0.34, W * 0.44, 'rgba(255,180,90,0.45)');
        if (isNew) sunDisc(W * 0.8, H * 0.34, 33 * u, '#ffbe55', 'rgba(255,180,90,0.4)');
        /* long shadows raking from the right */
        ctx.fillStyle = 'rgba(90,50,20,0.13)';
        for (var s2 = 0; s2 < 4; s2++) {
          ctx.beginPath();
          var sx = W * (0.12 + s2 * 0.24);
          ctx.moveTo(sx, H * 0.84); ctx.lineTo(sx + W * 0.1, H * 0.84);
          ctx.lineTo(sx - W * 0.06, H); ctx.lineTo(sx - W * 0.16, H);
          ctx.closePath(); ctx.fill();
        }
      } else glow(W * 0.82, H * 0.3, W * 0.52, 'rgba(255,180,90,0.38)');
    } else if (canon === 'evening') {
      wash('rgba(234,110,50,0.13)');
      var eg = ctx.createLinearGradient(0, 0, 0, H);
      eg.addColorStop(0, 'rgba(90,50,140,0.16)');
      eg.addColorStop(0.6, 'rgba(234,110,50,0.05)');
      eg.addColorStop(1, 'rgba(60,30,80,0.18)');
      ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
      if (!indoor) {
        glow(W * 0.5, H * 0.46, W * 0.44, 'rgba(255,140,60,0.4)');
        if (isNew) sunDisc(W * 0.5, H * 0.46, 34 * u, '#ff9a3c', 'rgba(255,140,60,0.4)');
        streetLamps();
      } else {
        glow(W * 0.5, H * 0.14, W * 0.55, 'rgba(255,170,80,0.42)');
        lampGlow(W * 0.5, H * 0.12);
      }
    } else { /* night */
      wash('rgba(16,24,70,0.3)');
      if (!indoor) {
        var r = rng((scene.index || 0) * 17 + 45);
        for (var i2 = 0; i2 < 80; i2++) {
          ctx.globalAlpha = 0.35 + r() * 0.65;
          circle(ctx, r() * W, r() * H * 0.5, (0.8 + r() * 1.7) * u, '#ffffff');
        }
        ctx.globalAlpha = 1;
        glow(W * 0.84, H * 0.14, W * 0.3, 'rgba(200,215,255,0.35)');
        if (isNew) {
          circle(ctx, W * 0.84, H * 0.14, 32 * u, '#f5eeda');
          circle(ctx, W * 0.84 - 14 * u, H * 0.14 - 8 * u, 28 * u, '#232c56');
        }
        streetLamps();
      } else {
        glow(W * 0.5, H * 0.14, W * 0.58, 'rgba(253,210,100,0.45)');
        lampGlow(W * 0.5, H * 0.12);
        glow(W * 0.88, H * 0.2, W * 0.3, 'rgba(165,195,255,0.25)');
      }
    }
    void t;
  }
  function applyWeather45(ctx, W, H, scene, t) {
    var weather = scene._weather45 || normalizeWeather45(scene.weather);
    if (weather === 'sunny') return;
    var indoor = isIndoor45(scene.set);
    var u = Math.min(W, H) / 720;
    var k = indoor ? 0.45 : 1; /* gentler inside, still clearly visible */
    function wash(rgba) { ctx.fillStyle = rgba; ctx.fillRect(0, 0, W, H); }
    if (weather === 'cloudy') {
      wash('rgba(100,116,139,' + (0.2 * k + 0.05) + ')');
      var drift = (t * 14 * u) % (W * 0.3);
      for (var i = 0; i < 5; i++) {
        var cx = ((i * 0.23 + 0.06) * W + drift) % (W * 1.2) - W * 0.1;
        var cy = indoor ? H * 0.005 : H * (0.07 + (i % 3) * 0.06);
        var col = 'rgba(120,135,155,' + (0.75 * k + 0.15) + ')';
        ellipse(ctx, cx, cy, 74 * u, 25 * u, col);
        ellipse(ctx, cx - 44 * u, cy + 8 * u, 48 * u, 19 * u, col);
        ellipse(ctx, cx + 46 * u, cy + 8 * u, 52 * u, 20 * u, col);
      }
    } else if (weather === 'rain') {
      wash('rgba(70,100,140,' + (0.22 * k + 0.05) + ')');
      var cloudCol = 'rgba(90,105,130,' + (0.8 * k + 0.1) + ')';
      for (var ci = 0; ci < 4; ci++) {
        var ccx = W * (0.14 + ci * 0.25), ccy = indoor ? H * 0.0 : H * 0.06;
        ellipse(ctx, ccx, ccy, 88 * u, 28 * u, cloudCol);
        ellipse(ctx, ccx - 52 * u, ccy + 10 * u, 54 * u, 20 * u, cloudCol);
        ellipse(ctx, ccx + 54 * u, ccy + 10 * u, 58 * u, 21 * u, cloudCol);
      }
      ctx.strokeStyle = 'rgba(190,225,255,' + (0.75 * k + 0.15) + ')';
      ctx.lineWidth = 3 * u; ctx.lineCap = 'round';
      var r = rng(1234);
      ctx.beginPath();
      for (var i2 = 0; i2 < 110; i2++) {
        var rx = r() * W, speed = 0.55 + r() * 0.5;
        var ry = ((r() + t * speed) % 1) * H;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 9 * u, ry + 30 * u);
      }
      ctx.stroke();
      if (!indoor) {
        for (var pi = 0; pi < 5; pi++) {
          var px = W * (0.12 + pi * 0.19);
          ellipse(ctx, px, H * (0.9 + (pi % 2) * 0.045), W * 0.07, H * 0.016,
            'rgba(150,200,240,0.55)');
          ctx.strokeStyle = 'rgba(220,240,255,0.7)'; ctx.lineWidth = 2.5 * u;
          var rr2 = ((t * 0.9 + pi * 0.37) % 1);
          ctx.beginPath();
          ctx.ellipse(px, H * (0.9 + (pi % 2) * 0.045), W * 0.07 * rr2, H * 0.016 * rr2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (weather === 'fog') {
      wash('rgba(235,242,248,' + (0.24 * k + 0.06) + ')');
      for (var fi = 0; fi < 5; fi++) {
        var fy = H * (0.2 + fi * 0.16);
        var fx = W * (0.3 + (fi % 2) * 0.4) + Math.sin(t * 0.35 + fi * 1.7) * W * 0.05;
        ellipse(ctx, fx, fy, W * 0.46, H * 0.055, 'rgba(245,250,252,' + (0.42 * k + 0.12) + ')');
        ellipse(ctx, W - fx, fy + H * 0.07, W * 0.4, H * 0.045, 'rgba(240,247,250,' + (0.34 * k + 0.1) + ')');
      }
    } else if (weather === 'winter') {
      wash('rgba(205,225,245,' + (0.24 * k + 0.06) + ')');
      for (var wi = 0; wi < 3; wi++) {
        var wy = H * (0.55 + wi * 0.16);
        var wx = W * (0.35 + (wi % 2) * 0.3) + Math.sin(t * 0.3 + wi * 2.1) * W * 0.04;
        ellipse(ctx, wx, wy, W * 0.48, H * 0.06, 'rgba(240,248,255,' + (0.4 * k + 0.12) + ')');
      }
      /* frosty pale strip + dew sparkles */
      ctx.fillStyle = 'rgba(240,248,255,' + (0.35 * k + 0.1) + ')';
      ctx.fillRect(0, H * 0.93, W, H * 0.07);
      var rw = rng(777);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var si = 0; si < 40; si++)
        circle(ctx, rw() * W, H * (0.82 + rw() * 0.16), 2.2 * u, 'rgba(255,255,255,0.9)');
      if (!indoor) {
        /* bare winter branch top-left */
        ctx.strokeStyle = 'rgba(70,50,35,0.85)'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, H * 0.04);
        ctx.quadraticCurveTo(W * 0.12, H * 0.1, W * 0.24, H * 0.09); ctx.stroke();
        ctx.lineWidth = 4.5 * u;
        [[0.08, 0.075, 0.13, 0.02], [0.15, 0.09, 0.2, 0.03], [0.2, 0.09, 0.27, 0.05]].forEach(function (b) {
          ctx.beginPath(); ctx.moveTo(W * b[0], H * b[1]);
          ctx.quadraticCurveTo(W * (b[0] + b[2]) / 2, H * (b[1] + b[3]) / 2 - H * 0.02, W * b[2], H * b[3]);
          ctx.stroke();
        });
      }
    } else if (weather === 'spring') {
      wash('rgba(255,190,215,' + (0.1 * k + 0.03) + ')');
      var cols = ['#f9a8d4', '#f472b6', '#fbcfe8', '#fde68a'];
      var rp = rng(4242);
      for (var i3 = 0; i3 < 46; i3++) {
        var baseX = rp(), baseY = rp(), sp = 0.05 + rp() * 0.06, ph = rp() * 6.28;
        var py2 = ((baseY + t * sp) % 1) * H;
        var px2 = baseX * W + Math.sin(t * 1.6 + ph) * 26 * u;
        ctx.save();
        ctx.translate(px2, py2);
        ctx.rotate(Math.sin(t * 2 + ph) * 0.9);
        ellipse(ctx, 0, 0, 10 * u, 6 * u, cols[i3 % 4]);
        ctx.restore();
      }
      if (!indoor) {
        for (var gi = 0; gi < 26; gi++) {
          var gx = (gi / 26 + 0.02) * W;
          circle(ctx, gx, H * 0.965, 8 * u, cols[gi % 4]);
          circle(ctx, gx, H * 0.965, 3.5 * u, '#fef08a');
        }
      }
    }
  }
  /* drawSet wrapper: base sets keep their legacy day/evening/night
     drawing; the 6 canonical times + weather grade over the background
     for EVERY set (old, new, indoor, outdoor) before characters draw. */
  function drawSet(ctx, W, H, scene, localT) {
    var canon = normalizeTime45(scene && scene.timeOfDay,
      scene && scene.set === 'night' ? 'night' : 'morning');
    var weather = normalizeWeather45(scene && scene.weather);
    var legacy = canon === 'evening' ? 'evening' : canon === 'night' ? 'night' : 'day';
    var eff = Object.assign({}, scene, { timeOfDay: legacy,
      _time45: canon, _weather45: weather });
    var groundY = SET45_BY_ID[eff.set]
      ? drawSet45(ctx, W, H, eff, localT || 0)
      : drawSetBase45(ctx, W, H, eff, localT);
    applyTimeGrade45(ctx, W, H, eff, localT || 0);
    applyWeather45(ctx, W, H, eff, localT || 0);
    return groundY;
  }
  /* Background-only thumbnail for pickers: no characters, no captions. */
  function drawBackgroundThumb(canvas, setId, timeOfDay, weather, opts) {
    opts = opts || {};
    var set = oneOf(SETS.map(function (s) { return s.id; }), setId, null)
      || pick(SET_ALIASES, setId, null) || setIdByLabel45(setId)
      || 'village-home-interior';
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    var prevStyle = CURRENT_STYLE;
    if (opts.visualStyle) CURRENT_STYLE = visualStyleById(opts.visualStyle);
    drawSet(ctx, W, H, { set: set, index: 0, duration: 4, characters: [],
      timeOfDay: normalizeTime45(timeOfDay, set === 'night' ? 'night' : 'morning'),
      weather: normalizeWeather45(weather) },
      typeof opts.t === 'number' ? opts.t : 0.9);
    CURRENT_STYLE = prevStyle;
    return canvas;
  }

  var OUTFITS = [
    { id: 'hijab', label: 'হিজাব + সালোয়ার কামিজ' },
    { id: 'burqa', label: 'বোরকা + হিজাব' },
    { id: 'panjabi-topi', label: 'পাঞ্জাবি + টুপি' },
    { id: 'panjabi', label: 'পাঞ্জাবি' },
    { id: 'sari', label: 'শাড়ি' },
    { id: 'shirt-pants', label: 'শার্ট + প্যান্ট' },
    { id: 'school-uniform', label: 'স্কুল ইউনিফর্ম' },
    { id: 'frock', label: 'ফ্রক (শিশু মেয়ে)' },
    { id: 'tshirt-pants', label: 'টি-শার্ট + প্যান্ট (শিশু)' },
    { id: 'salwar-kameez', label: 'সালোয়ার কামিজ + ওড়না' },
    { id: 'doctor-coat', label: 'ডাক্তারের কোট' },
    { id: 'farmer', label: 'কৃষক (লুঙ্গি + গামছা)' },
    /* Phase 36 outfits */
    { id: 'burqa-niqab', label: 'বোরকা + নিকাব (চোখ খোলা)' },
    { id: 'surgeon', label: 'সার্জন (স্ক্রাব + ক্যাপ)' },
    { id: 'nurse', label: 'নার্স' },
    { id: 'patient', label: 'রোগী (হাসপাতালের পোশাক)' },
    { id: 'king', label: 'রাজা (মুকুট + আলখাল্লা)' },
    { id: 'queen', label: 'রানী (মুকুট + শাড়ি)' },
    { id: 'princess', label: 'রাজকন্যা' },
    { id: 'fairy', label: 'পরী (ডানা)' },
    { id: 'detective', label: 'গোয়েন্দা (কোট + টুপি)' },
    { id: 'freedom-fighter', label: 'মুক্তিযোদ্ধা' },
    { id: 'pilot', label: 'পাইলট' },
    { id: 'firefighter', label: 'ফায়ার সার্ভিস কর্মী' },
    { id: 'player', label: 'খেলোয়াড় (জার্সি)' },
    { id: 'muazzin', label: 'মুয়াজ্জিন (পাঞ্জাবি + টুপি)' },
    { id: 'hafez', label: 'হাফেজ (পাঞ্জাবি + টুপি)' },
    { id: 'bor-pagri', label: 'বর (পাগড়ি + শেরওয়ানি)' },
    { id: 'kone-lal-shari', label: 'কনে (লাল শাড়ি)' },
    { id: 'rakhal', label: 'রাখাল' },
    { id: 'gachi', label: 'গাছি (খেজুর রস)' },
    { id: 'traffic-police', label: 'ট্রাফিক পুলিশ' },
    { id: 'police', label: 'পুলিশ' },
    { id: 'postman', label: 'ডাকপিয়ন' },
    { id: 'wizard', label: 'জাদুকর' },
    /* Phase 40 outfits (original; modest options first) */
    { id: 'abaya', label: 'আবায়া (লম্বা ঢিলা পোশাক)' },
    { id: 'kurti', label: 'কুর্তি + লেগিংস' },
    { id: 'blazer-pants', label: 'ব্লেজার + প্যান্ট' },
    { id: 'hoodie-pants', label: 'হুডি + প্যান্ট' },
    { id: 'sweater-pants', label: 'সোয়েটার + প্যান্ট' },
    { id: 'chef', label: 'রাঁধুনি (শেফ)' },
    { id: 'shopkeeper', label: 'দোকানদার (অ্যাপ্রন)' },
    { id: 'raincoat', label: 'রেইনকোট' },
    /* Phase 41 outfits (original; modern + village Bangladeshi) */
    { id: 'tshirt-jeans', label: 'টি-শার্ট + জিন্স' },
    { id: 'polo-pants', label: 'পোলো শার্ট + প্যান্ট' },
    { id: 'shirt-jeans', label: 'শার্ট + জিন্স' },
    { id: 'suit-tie', label: 'স্যুট + টাই' },
    { id: 'jacket-pants', label: 'জ্যাকেট + প্যান্ট' },
    { id: 'shorts-tshirt', label: 'হাফপ্যান্ট + টি-শার্ট' },
    { id: 'office-formal', label: 'অফিস ফরমাল (শার্ট + টাই)' },
    { id: 'salwar-modern', label: 'আধুনিক সালোয়ার কামিজ' },
    { id: 'sari-modern', label: 'আধুনিক শাড়ি' },
    { id: 'gown', label: 'লম্বা গাউন' },
    { id: 'skirt-top', label: 'লম্বা স্কার্ট + টপ' },
    { id: 'jeans-top', label: 'জিন্স + টপ' },
    { id: 'office-woman', label: 'অফিস পোশাক (মহিলা)' },
    { id: 'party-dress', label: 'পার্টি ড্রেস (লম্বা)' },
    { id: 'baby-romper', label: 'বেবি রম্পার' },
    { id: 'halfpant-tshirt', label: 'হাফপ্যান্ট + টি-শার্ট (শিশু)' },
    { id: 'school-modern', label: 'আধুনিক স্কুল ড্রেস' },
    { id: 'lungi-shirt', label: 'লুঙ্গি + শার্ট' },
    { id: 'lungi-genji', label: 'লুঙ্গি + গেঞ্জি' },
    { id: 'fisherman', label: 'জেলে (লুঙ্গি + গামছা)' },
    { id: 'rickshaw-puller', label: 'রিকশাওয়ালা' },
    { id: 'boatman', label: 'মাঝি (নৌকার)' },
    { id: 'tea-stall', label: 'চা-দোকানদার' },
    { id: 'imam', label: 'ইমাম (সাদা পাঞ্জাবি + টুপি)' },
    { id: 'madrasa-boy', label: 'মাদ্রাসার ছাত্র' },
    { id: 'madrasa-girl', label: 'মাদ্রাসার ছাত্রী (হিজাব)' },
    { id: 'village-sari', label: 'গ্রামের শাড়ি' },
    { id: 'village-salwar', label: 'গ্রামের সালোয়ার কামিজ' },
    { id: 'village-burqa', label: 'গ্রামের বোরকা' },
    { id: 'village-old-man', label: 'গ্রামের বৃদ্ধ' },
    { id: 'village-old-woman', label: 'গ্রামের বৃদ্ধা' },
    { id: 'genji-halfpant', label: 'গেঞ্জি + হাফপ্যান্ট' },
    /* Phase 43 outfit */
    { id: 'panjabi-lungi', label: 'পাঞ্জাবি + চেক লুঙ্গি' }
  ];
  /* Phase 44: 55 named expressions. Each def = eyes + brows + mouth +
     optional extra overlay, drawn by drawExpr44 in BOTH the default and
     the clean-cartoon renderer. The first five are the legacy ids and
     keep their exact legacy drawing (backward compatible). */
  var EXPRESSION_DEFS44 = {
    happy:      { label: 'হাসি', eyes: 'open', brows: 'normal', mouth: 'big-smile' },
    sad:        { label: 'দুঃখী', eyes: 'open', brows: 'sad', mouth: 'sad' },
    angry:      { label: 'রাগী', eyes: 'open', brows: 'angry', mouth: 'frown' },
    surprised:  { label: 'অবাক', eyes: 'wide', brows: 'raised', mouth: 'o' },
    neutral:    { label: 'স্বাভাবিক', eyes: 'open', brows: 'normal', mouth: 'smile' },
    joyful:     { label: 'আনন্দিত', eyes: 'happy-arc', brows: 'raised', mouth: 'big-smile', extra: 'sparkle' },
    laughing:   { label: 'হাসতে হাসতে', eyes: 'happy-arc', brows: 'normal', mouth: 'laugh-open' },
    giggling:   { label: 'খিলখিল হাসি', eyes: 'happy-arc', brows: 'normal', mouth: 'grin', extra: 'blush' },
    gentle:     { label: 'মিষ্টি হাসি', eyes: 'half', brows: 'normal', mouth: 'smile', extra: 'blush' },
    proud:      { label: 'গর্বিত', eyes: 'half', brows: 'raised', mouth: 'smirk', extra: 'sparkle' },
    confident:  { label: 'আত্মবিশ্বাসী', eyes: 'open', brows: 'flat', mouth: 'smirk' },
    shy:        { label: 'লজ্জা পাওয়া', eyes: 'look-down', brows: 'sad', mouth: 'small-smile', extra: 'blush' },
    blushing:   { label: 'লাল হয়ে যাওয়া', eyes: 'half', brows: 'raised', mouth: 'small-o', extra: 'blush' },
    'in-love':  { label: 'প্রেমে পড়া', eyes: 'heart', brows: 'raised', mouth: 'big-smile', extra: 'hearts' },
    dreamy:     { label: 'স্বপ্নময়', eyes: 'half', brows: 'normal', mouth: 'small-smile', extra: 'stars' },
    excited:    { label: 'উত্তেজিত', eyes: 'star', brows: 'raised', mouth: 'laugh-open', extra: 'sparkle' },
    amazed:     { label: 'বিস্মিত', eyes: 'wide', brows: 'raised', mouth: 'small-o', extra: 'sparkle' },
    shocked:    { label: 'হতবাক', eyes: 'wide', brows: 'raised', mouth: 'o', extra: 'sweat' },
    scared:     { label: 'ভয় পাওয়া', eyes: 'wide', brows: 'sad', mouth: 'wavy', extra: 'sweat' },
    nervous:    { label: 'ঘাবড়ে যাওয়া', eyes: 'look-side', brows: 'worried', mouth: 'wavy', extra: 'sweat' },
    worried:    { label: 'চিন্তিত', eyes: 'open', brows: 'worried', mouth: 'flat' },
    confused:   { label: 'বিভ্রান্ত', eyes: 'look-side', brows: 'one-up', mouth: 'wavy', extra: 'question' },
    thinking:   { label: 'ভাবছে', eyes: 'look-up', brows: 'one-up', mouth: 'flat' },
    curious:    { label: 'কৌতূহলী', eyes: 'wide', brows: 'one-up', mouth: 'small-o', extra: 'question' },
    suspicious: { label: 'সন্দেহভাজন', eyes: 'squint', brows: 'angry', mouth: 'flat' },
    annoyed:    { label: 'বিরক্ত', eyes: 'half', brows: 'angry', mouth: 'flat', extra: 'vein' },
    furious:    { label: 'প্রচণ্ড রাগ', eyes: 'squint', brows: 'angry', mouth: 'grimace', extra: 'vein' },
    grumpy:     { label: 'খিটখিটে', eyes: 'half', brows: 'angry', mouth: 'frown' },
    crying:     { label: 'কাঁদছে', eyes: 'closed', brows: 'sad', mouth: 'sad', extra: 'tears' },
    sobbing:    { label: 'ফুঁপিয়ে কাঁদছে', eyes: 'closed', brows: 'sad', mouth: 'wavy', extra: 'tears' },
    teary:      { label: 'চোখে পানি', eyes: 'teary', brows: 'sad', mouth: 'small-smile' },
    sleepy:     { label: 'ঘুমঘুম', eyes: 'sleepy', brows: 'normal', mouth: 'small-o', extra: 'zzz' },
    yawning:    { label: 'হাই তুলছে', eyes: 'closed', brows: 'normal', mouth: 'yawn', extra: 'zzz' },
    dizzy:      { label: 'মাথা ঘুরছে', eyes: 'spiral', brows: 'worried', mouth: 'wavy', extra: 'stars' },
    sick:       { label: 'অসুস্থ', eyes: 'half', brows: 'sad', mouth: 'wavy', extra: 'sweat' },
    pained:     { label: 'ব্যথা পাওয়া', eyes: 'closed', brows: 'angry', mouth: 'grimace', extra: 'sweat' },
    embarrassed:{ label: 'অপ্রস্তুত', eyes: 'look-side', brows: 'worried', mouth: 'wavy', extra: 'blush' },
    awkward:    { label: 'অস্বস্তি', eyes: 'look-side', brows: 'one-up', mouth: 'grimace', extra: 'sweat' },
    smirking:   { label: 'মুচকি হাসি', eyes: 'half', brows: 'one-up', mouth: 'smirk' },
    playful:    { label: 'দুষ্টুমি', eyes: 'wink', brows: 'raised', mouth: 'grin' },
    winking:    { label: 'চোখ টিপ', eyes: 'wink', brows: 'normal', mouth: 'smile' },
    'tongue-out':{ label: 'জিভ বের করা', eyes: 'happy-arc', brows: 'raised', mouth: 'tongue' },
    determined: { label: 'দৃঢ়প্রতিজ্ঞ', eyes: 'open', brows: 'angry', mouth: 'flat', extra: 'sparkle' },
    focused:    { label: 'মনোযোগী', eyes: 'squint', brows: 'flat', mouth: 'flat' },
    calm:       { label: 'শান্ত', eyes: 'closed', brows: 'normal', mouth: 'small-smile' },
    peaceful:   { label: 'প্রশান্ত', eyes: 'closed', brows: 'normal', mouth: 'smile', extra: 'sparkle' },
    grateful:   { label: 'কৃতজ্ঞ', eyes: 'happy-arc', brows: 'sad', mouth: 'smile', extra: 'hearts' },
    hopeful:    { label: 'আশাবাদী', eyes: 'teary', brows: 'raised', mouth: 'smile', extra: 'sparkle' },
    disappointed:{ label: 'হতাশ', eyes: 'look-down', brows: 'sad', mouth: 'frown' },
    bored:      { label: 'একঘেয়ে', eyes: 'half', brows: 'flat', mouth: 'flat' },
    disgusted:  { label: 'ঘেন্না', eyes: 'squint', brows: 'angry', mouth: 'tongue' },
    jealous:    { label: 'হিংসা', eyes: 'look-side', brows: 'angry', mouth: 'pout', extra: 'vein' },
    pleading:   { label: 'অনুনয়', eyes: 'teary', brows: 'sad', mouth: 'small-o' },
    singing:    { label: 'গান গাইছে', eyes: 'closed', brows: 'raised', mouth: 'o', extra: 'notes' },
    shouting:   { label: 'চিৎকার', eyes: 'squint', brows: 'angry', mouth: 'laugh-open', extra: 'exclaim' },
    sneezing:   { label: 'হাঁচি দিচ্ছে', eyes: 'closed', brows: 'worried', mouth: 'yawn', extra: 'sweat' },
    whistling:  { label: 'শিস দিচ্ছে', eyes: 'half', brows: 'raised', mouth: 'whistle', extra: 'notes' }
  };
  var EXPRESSIONS = Object.keys(EXPRESSION_DEFS44);
  var EXPRESSION_OPTIONS = EXPRESSIONS.map(function (id) {
    return { id: id, label: EXPRESSION_DEFS44[id].label };
  });
  var LEGACY_EXPRESSIONS44 = ['happy', 'sad', 'angry', 'surprised', 'neutral'];
  var POSES = ['stand', 'sit', 'walk', 'wave', 'point'];
  /* Phase 35: character actions. pose stays as the legacy field
     (talk/laugh/idle -> stand, run -> walk) so old scenes/projects and
     older app versions keep rendering the same characters. */
  var ACTIONS = ['talk', 'walk', 'run', 'wave', 'laugh', 'sit', 'point', 'idle',
    /* Phase 36 */ 'lie', 'dua', 'pranam', 'namaskar', 'phone', 'give', 'take', 'fishing',
    /* Phase 43 */ 'arms-up'];
  var ACTION_TO_POSE = { talk: 'stand', laugh: 'stand', idle: 'stand', run: 'walk',
    walk: 'walk', wave: 'wave', sit: 'sit', point: 'point',
    lie: 'sit', dua: 'stand', pranam: 'stand', namaskar: 'stand', phone: 'stand',
    give: 'point', take: 'point', fishing: 'sit', 'arms-up': 'stand' };
  /* Phase 36: age stages 0..7 — same face/skin/outfit, scale + hair/beard
     greying + stoop + wrinkles progress. Legacy child/adult/elder map in. */
  var AGE_STAGES = [
    { id: 0, label: 'শিশু', scale: 0.48 }, { id: 1, label: 'ছোট', scale: 0.64 },
    { id: 2, label: 'কিশোর', scale: 0.8 }, { id: 3, label: 'তরুণ', scale: 0.94 },
    { id: 4, label: 'প্রাপ্তবয়স্ক', scale: 1 }, { id: 5, label: 'মধ্যবয়সী', scale: 1 },
    { id: 6, label: 'বয়স্ক', scale: 0.96 }, { id: 7, label: 'অনেক বয়স্ক', scale: 0.9 }
  ];
  /* Phase 41: ageGroup baby..old — wins over ageStage when present.
     stage = legacy ageStage it maps to (greying/wrinkles/stoop rules);
     scale/headMul/cheek/eyeMul/armMul/legMul/widthMul drive proportions
     and face automatically for both genders. Legacy ageStage unchanged. */
  var AGE_GROUPS = [
    { id: 'baby', label: 'শিশু (বেবি)' }, { id: 'toddler', label: 'ছোট্ট শিশু' },
    { id: 'child', label: 'শিশু' }, { id: 'preteen', label: 'কিশোর-কিশোরী (ছোট)' },
    { id: 'teen', label: 'কিশোর-কিশোরী' }, { id: 'young', label: 'তরুণ-তরুণী' },
    { id: 'adult', label: 'প্রাপ্তবয়স্ক' }, { id: 'middle', label: 'মধ্যবয়সী' },
    { id: 'old', label: 'বৃদ্ধ-বৃদ্ধা' }
  ];
  var AGE_GROUP_DEF = {
    baby:    { stage: 0, scale: 0.38, headMul: 1.52, cheek: 1,    eyeMul: 1.28, armMul: 0.72, legMul: 0.6,  widthMul: 1.14, stoop: 0 },
    toddler: { stage: 0, scale: 0.5,  headMul: 1.38, cheek: 0.85, eyeMul: 1.2,  armMul: 0.8,  legMul: 0.72, widthMul: 1.1,  stoop: 0 },
    child:   { stage: 1, scale: 0.64, headMul: 1.22, cheek: 0.65, eyeMul: 1.12, armMul: 0.88, legMul: 0.84, widthMul: 1.02, stoop: 0 },
    preteen: { stage: 2, scale: 0.76, headMul: 1.12, cheek: 0.4,  eyeMul: 1.06, armMul: 0.94, legMul: 0.92, widthMul: 0.97, stoop: 0 },
    teen:    { stage: 3, scale: 0.88, headMul: 1.04, cheek: 0.2,  eyeMul: 1.02, armMul: 0.98, legMul: 0.98, widthMul: 0.95, stoop: 0 },
    young:   { stage: 3, scale: 0.97, headMul: 0.99, cheek: 0.1,  eyeMul: 1,    armMul: 1,    legMul: 1,    widthMul: 0.98, stoop: 0 },
    adult:   { stage: 4, scale: 1,    headMul: 1,    cheek: 0,    eyeMul: 1,    armMul: 1,    legMul: 1,    widthMul: 1,    stoop: 0 },
    middle:  { stage: 5, scale: 1,    headMul: 1,    cheek: 0,    eyeMul: 0.98, armMul: 1,    legMul: 1,    widthMul: 1.05, stoop: 0.012 },
    old:     { stage: 7, scale: 0.94, headMul: 1.03, cheek: 0,    eyeMul: 0.94, armMul: 0.96, legMul: 0.97, widthMul: 0.98, stoop: 0.05 }
  };
  var KINDS = ['human', 'cat', 'dog', 'bird', 'cow', 'goat', 'fish', 'hen',
    /* Phase 36 ghosts (speakable) */
    'petni', 'mecho-ghost', 'pukur-ghost', 'gecho-ghost', 'bari-ghost',
    'bachcha-ghost', 'shoshan-ghost', 'kankal', 'brahmaditya',
    /* Phase 36 animals (face-to-face, mouth animates) */
    'shiyal', 'singho', 'khorgosh', 'banr', 'kochchop', 'kumir', 'valluk',
    'idur', 'bagh', 'kak', 'hati',
    /* Phase 37 species (original parametric, face-to-face, talk/walk) */
    'panda', 'pig', 'owl', 'duck', 'frog', 'robot', 'alien', 'monster',
    'dragon', 'ghost'];
  /* Phase 37: species catalogue (label + engine kind). Existing kinds are
     reused where they already draw that animal; the rest are new kinds. */
  var SPECIES37 = [
    { id: 'human', kind: 'human', label: 'মানুষ' },
    { id: 'cat', kind: 'cat', label: 'বিড়াল' },
    { id: 'dog', kind: 'dog', label: 'কুকুর' },
    { id: 'tiger', kind: 'bagh', label: 'বাঘ' },
    { id: 'lion', kind: 'singho', label: 'সিংহ' },
    { id: 'rabbit', kind: 'khorgosh', label: 'খরগোশ' },
    { id: 'bear', kind: 'valluk', label: 'ভালুক' },
    { id: 'panda', kind: 'panda', label: 'পান্ডা' },
    { id: 'fox', kind: 'shiyal', label: 'শিয়াল' },
    { id: 'monkey', kind: 'banr', label: 'বানর' },
    { id: 'mouse', kind: 'idur', label: 'ইঁদুর' },
    { id: 'pig', kind: 'pig', label: 'শূকর ছানা' },
    { id: 'cow', kind: 'cow', label: 'গরু' },
    { id: 'goat', kind: 'goat', label: 'ছাগল' },
    { id: 'elephant', kind: 'hati', label: 'হাতি' },
    { id: 'bird', kind: 'bird', label: 'পাখি' },
    { id: 'owl', kind: 'owl', label: 'প্যাঁচা' },
    { id: 'duck', kind: 'duck', label: 'হাঁস' },
    { id: 'frog', kind: 'frog', label: 'ব্যাঙ' },
    { id: 'robot', kind: 'robot', label: 'রোবট' },
    { id: 'ghost', kind: 'ghost', label: 'ভূত (মিষ্টি)' },
    { id: 'alien', kind: 'alien', label: 'এলিয়েন' },
    { id: 'monster', kind: 'monster', label: 'দৈত্য (মজার)' },
    { id: 'dragon', kind: 'dragon', label: 'ড্রাগন' },
    { id: 'hen', kind: 'hen', label: 'মুরগি' }
  ];
  var WALK_STYLES37 = [
    { id: 'normal', label: 'স্বাভাবিক হাঁটা' },
    { id: 'hurried', label: 'তাড়াহুড়ো' },
    { id: 'hopping', label: 'লাফিয়ে লাফিয়ে' },
    { id: 'proud', label: 'গর্বিত ভঙ্গি' },
    { id: 'slow', label: 'ধীরে ধীরে' },
    { id: 'sneaky', label: 'চুপিচুপি (টিপটিপ)' },
    { id: 'with-stick', label: 'লাঠি নিয়ে' }
  ];
  var HEADWEAR37 = [
    { id: 'none', label: 'কিছু না' },
    { id: 'hijab', label: 'হিজাব' },
    { id: 'burqa', label: 'বোরকা + হিজাব' },
    { id: 'tupi', label: 'টুপি' },
    { id: 'pagri', label: 'পাগড়ি' },
    { id: 'cap', label: 'ক্যাপ' },
    { id: 'crown', label: 'মুকুট' },
    { id: 'flower', label: 'ফুলের মালা' }
  ];
  var HELD_ITEMS37 = [
    { id: 'none', label: 'খালি হাত' },
    { id: 'bag', label: 'ব্যাগ' },
    { id: 'camera', label: 'ক্যামেরা' },
    { id: 'stick', label: 'লাঠি' },
    { id: 'phone', label: 'মোবাইল ফোন' },
    { id: 'book', label: 'বই' },
    { id: 'umbrella', label: 'ছাতা' },
    { id: 'basket', label: 'ঝুড়ি' }
  ];
  var BUILDS37 = [
    { id: 'thin', label: 'চিকন' }, { id: 'medium', label: 'মাঝারি' },
    { id: 'chubby', label: 'মোটাসোটা' }
  ];
  var EYE_STYLES37 = [
    { id: 'round', label: 'গোল চোখ' }, { id: 'sleepy', label: 'ঘুমঘুম চোখ' },
    { id: 'big', label: 'বড় চোখ' }
  ];
  var BEARD_STYLES37 = [
    { id: 'none', label: 'দাড়ি নেই' }, { id: 'short', label: 'ছোট দাড়ি' },
    { id: 'full', label: 'ভরাট দাড়ি' }, { id: 'long', label: 'লম্বা দাড়ি' },
    { id: 'goatee', label: 'থুতনির দাড়ি' }, { id: 'mustache', label: 'শুধু গোঁফ' }
  ];
  var POSITIONS = ['stand', 'sit-bed', 'lie-bed', 'sit-chair', 'sit-floor', 'desk'];
  var CAMERAS = ['static', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right',
    'aerial', 'low-angle', 'high-angle', 'push-slow', 'pull-slow'];
  var PROP_IDS = ['note-1000', 'note-500', 'note-200', 'note-100', 'note-50',
    'note-20', 'note-10', 'note-5', 'note-2', 'coins', 'money-bundle',
    'money-stack', 'wallet', 'sinduk', 'matir-bank', 'matir-bank-aam',
    'matir-bank-murgi', 'matir-bank-hati', 'matir-bank-mach', 'broken-bank',
    'coin-drop', 'water-glass', 'gift', 'clothes', 'chocolate', 'doll',
    'bangles', 'letter', 'radio', 'tv', 'mic', 'phone', 'fishing-rod',
    /* Phase 44 hand props */
    'football', 'cricket-bat', 'trophy', 'bouquet', 'book-open',
    'medicine-bottle', 'prayer-mat', 'flower-garland'];
  var PROPS = PROP_IDS.map(function (id) {
    var labels = { 'note-1000': '১০০০ টাকার নোট', 'note-500': '৫০০ টাকার নোট',
      'note-200': '২০০ টাকার নোট', 'note-100': '১০০ টাকার নোট', 'note-50': '৫০ টাকার নোট',
      'note-20': '২০ টাকার নোট', 'note-10': '১০ টাকার নোট', 'note-5': '৫ টাকার নোট',
      'note-2': '২ টাকার নোট', 'coins': 'খুচরা পয়সা', 'money-bundle': 'টাকার বান্ডিল',
      'money-stack': 'টাকার স্তূপ', 'wallet': 'মানিব্যাগ', 'sinduk': 'সিন্দুক',
      'matir-bank': 'মাটির ব্যাংক (গোল)', 'matir-bank-aam': 'মাটির ব্যাংক (আম)',
      'matir-bank-murgi': 'মাটির ব্যাংক (মুরগি)', 'matir-bank-hati': 'মাটির ব্যাংক (হাতি)',
      'matir-bank-mach': 'মাটির ব্যাংক (মাছ)', 'broken-bank': 'ভাঙা মাটির ব্যাংক',
      'coin-drop': 'ব্যাংকে পয়সা ফেলা', 'water-glass': 'পানির গ্লাস', 'gift': 'উপহারের বাক্স',
      'clothes': 'কাপড়', 'chocolate': 'চকলেট', 'doll': 'পুতুল', 'bangles': 'চুড়ি',
      'letter': 'চিঠি', 'radio': 'রেডিও', 'tv': 'টিভি', 'mic': 'মাইক',
      'phone': 'মোবাইল ফোন', 'fishing-rod': 'বঁড়শি / ছিপ',
      'football': 'ফুটবল', 'cricket-bat': 'ক্রিকেট ব্যাট', 'trophy': 'ট্রফি',
      'bouquet': 'ফুলের তোড়া', 'book-open': 'খোলা বই',
      'medicine-bottle': 'ওষুধের শিশি', 'prayer-mat': 'জায়নামাজ (গোটানো)',
      'flower-garland': 'ফুলের মালা' };
    return { id: id, label: labels[id] || id };
  });
  /* Phase 40: 24 hairstyles (first 10 are the legacy ids, unchanged). */
  var HAIRSTYLES = ['short', 'side-part', 'curly', 'spiky', 'bun', 'ponytail', 'braid', 'long', 'bald', 'grey',
    'buzz', 'mohawk', 'undercut', 'wavy', 'bob', 'pixie', 'twin-buns', 'pigtails',
    'afro', 'dreadlocks', 'topknot', 'side-braid', 'curtain', 'fringe'];
  var HAIR_STYLE_OPTIONS = HAIRSTYLES.map(function (id) {
    var labels = { short: 'ছোট চুল', 'side-part': 'সিঁথি করা', curly: 'কোঁকড়া', spiky: 'খাড়া চুল',
      bun: 'খোঁপা', ponytail: 'ঝুঁটি (পোনিটেইল)', braid: 'বেণী', long: 'লম্বা চুল', bald: 'টাক', grey: 'পাকা চুল',
      buzz: 'খুব ছোট (বাজ)', mohawk: 'মোহক', undercut: 'আন্ডারকাট', wavy: 'ঢেউ খেলানো', bob: 'বব কাট',
      pixie: 'পিক্সি কাট', 'twin-buns': 'দুই খোঁপা', pigtails: 'দুই ঝুঁটি', afro: 'আফ্রো', dreadlocks: 'জটা চুল',
      topknot: 'মাথার উপর খোঁপা', 'side-braid': 'পাশের বেণী', curtain: 'মাঝে সিঁথি', fringe: 'কপালে ঝালর' };
    return { id: id, label: labels[id] || id };
  });
  /* Phase 40: 10 skin tones (legacy 6 keys keep their exact hex). */
  var SKIN_TONES = { porcelain: '#ffe3c2', fair: '#f7d7b5', light: '#f2c79b', medium: '#d99e63',
    golden: '#c98d4e', warm: '#c07f45', tan: '#a96a38', deep: '#8a5a33', rich: '#6b4423', espresso: '#4e2f1a' };
  var SKIN_TONE_OPTIONS = Object.keys(SKIN_TONES).map(function (id) {
    var labels = { porcelain: 'খুব ফর্সা', fair: 'ফর্সা', light: 'হালকা', medium: 'মাঝারি', golden: 'সোনালি',
      warm: 'উষ্ণ বাদামি', tan: 'ট্যান', deep: 'গাঢ়', rich: 'গাঢ় বাদামি', espresso: 'খুব গাঢ়' };
    return { id: id, label: labels[id] || id, hex: SKIN_TONES[id] };
  });

  /* ===== Phase 40 character option catalogues (all optional fields) =====
     Every list is {id,label} so builder UIs can render pickers directly.
     Legacy ids (round/big/sleepy eyes, short/full/... beards, tupi, ...)
     are kept so old saved characters/projects render unchanged. */
  var FACE_SHAPES = [
    { id: 'round', label: 'গোল মুখ' }, { id: 'oval', label: 'ডিম্বাকার মুখ' },
    { id: 'square', label: 'চৌকো মুখ' }, { id: 'long', label: 'লম্বা মুখ' },
    { id: 'heart', label: 'হৃদয় আকৃতির মুখ' }
  ];
  var EYE_STYLES = [
    { id: 'round', label: 'গোল চোখ' }, { id: 'big', label: 'বড় চোখ (পাপড়ি)' },
    { id: 'sleepy', label: 'ঘুমঘুম চোখ' }, { id: 'almond', label: 'বাদামি (আলমন্ড) চোখ' },
    { id: 'dot', label: 'ছোট বিন্দু চোখ' }, { id: 'starry', label: 'ঝলমলে চোখ' },
    { id: 'half', label: 'আধবোজা চোখ' }, { id: 'wide', label: 'চওড়া চোখ' }
  ];
  var NOSE_STYLES = [
    { id: 'small', label: 'ছোট নাক' }, { id: 'button', label: 'বোতাম নাক' },
    { id: 'pointed', label: 'সরু নাক' }, { id: 'wide', label: 'চওড়া নাক' },
    { id: 'round', label: 'গোল নাক' }, { id: 'sharp', label: 'তীক্ষ্ণ নাক' }
  ];
  var MOUTH_STYLES = [
    { id: 'smile', label: 'হাসিমুখ' }, { id: 'small', label: 'ছোট মুখ' },
    { id: 'wide', label: 'চওড়া হাসি' }, { id: 'lips', label: 'রঙিন ঠোঁট' },
    { id: 'flat', label: 'সোজা মুখ' }, { id: 'grin', label: 'দাঁত দেখানো হাসি' }
  ];
  var BROW_STYLES = [
    { id: 'natural', label: 'স্বাভাবিক ভ্রু' }, { id: 'arched', label: 'বাঁকানো ভ্রু' },
    { id: 'thick', label: 'মোটা ভ্রু' }, { id: 'thin', label: 'সরু ভ্রু' },
    { id: 'straight', label: 'সোজা ভ্রু' }, { id: 'raised', label: 'উঁচু ভ্রু' }
  ];
  var BEARD_STYLES = [
    { id: 'none', label: 'দাড়ি নেই' }, { id: 'short', label: 'ছোট দাড়ি' },
    { id: 'full', label: 'ভরাট দাড়ি' }, { id: 'long', label: 'লম্বা দাড়ি' },
    { id: 'goatee', label: 'থুতনির দাড়ি' }, { id: 'mustache', label: 'শুধু গোঁফ' },
    { id: 'stubble', label: 'হালকা খোঁচা দাড়ি' }, { id: 'chinstrap', label: 'চোয়ালের দাড়ি' },
    { id: 'pointed', label: 'সরু লম্বা দাড়ি' }, { id: 'rounded', label: 'গোল দাড়ি' },
    { id: 'sideburns', label: 'জুলফি' }, { id: 'imperial', label: 'গোঁফ + ছোট থুতনি দাড়ি' }
  ];
  var HEADWEAR_STYLES = [
    { id: 'none', label: 'কিছু না' }, { id: 'hijab', label: 'হিজাব' },
    { id: 'hijab-drape', label: 'হিজাব (লম্বা ঢাকা)' }, { id: 'hijab-pin', label: 'হিজাব (পিনসহ)' },
    { id: 'burqa', label: 'বোরকা + হিজাব' }, { id: 'niqab', label: 'নিকাব (চোখ খোলা)' },
    { id: 'tupi', label: 'টুপি' }, { id: 'topi-embroidered', label: 'নকশা করা টুপি' },
    { id: 'topi-knit', label: 'বোনা টুপি' }, { id: 'topi-flat', label: 'চ্যাপ্টা টুপি' },
    { id: 'pagri', label: 'পাগড়ি' }, { id: 'pagri-simple', label: 'সাদামাটা পাগড়ি' },
    { id: 'cap', label: 'ক্যাপ' }, { id: 'cap-back', label: 'উল্টো ক্যাপ' },
    { id: 'hat', label: 'টুপি (হ্যাট)' }, { id: 'hat-wide', label: 'চওড়া হ্যাট' },
    { id: 'crown', label: 'মুকুট' }, { id: 'flower', label: 'ফুলের মালা' },
    { id: 'gamcha', label: 'গামছা' }, { id: 'scarf', label: 'ওড়না / স্কার্ফ' }
  ];
  var PATTERNS = [
    { id: 'plain', label: 'সাদামাটা' }, { id: 'stripe', label: 'ডোরাকাটা' },
    { id: 'check', label: 'চেক' }, { id: 'dots', label: 'বিন্দু নকশা' },
    { id: 'border', label: 'পাড় নকশা' }
  ];
  var GLASSES_STYLES = [
    { id: 'none', label: 'চশমা নেই' }, { id: 'round', label: 'গোল চশমা' },
    { id: 'square', label: 'চৌকো চশমা' }, { id: 'half', label: 'আধা ফ্রেম চশমা' },
    { id: 'sunglasses', label: 'রোদচশমা' }, { id: 'star', label: 'তারকা চশমা' }
  ];
  var ACCESSORY_OPTIONS = [
    { id: 'watch', label: 'হাতঘড়ি' }, { id: 'tasbih', label: 'তসবিহ' },
    { id: 'bag', label: 'কাঁধের ব্যাগ' }, { id: 'bag-school', label: 'স্কুল ব্যাগ' },
    { id: 'bag-college', label: 'কলেজ ব্যাগ' }, { id: 'bag-office', label: 'অফিস ব্যাগ' },
    { id: 'bag-hand', label: 'হাতব্যাগ' }, { id: 'bag-doctor', label: 'ডাক্তারের ব্যাগ' },
    { id: 'bag-postman', label: 'ডাকপিয়নের ব্যাগ' }, { id: 'bag-bazar', label: 'বাজারের ব্যাগ' },
    { id: 'jewelry-necklace', label: 'গলার হার' }, { id: 'jewelry-earrings', label: 'কানের দুল' },
    { id: 'bangles', label: 'চুড়ি' }, { id: 'bracelet', label: 'ব্রেসলেট' },
    { id: 'scarf', label: 'গলায় ওড়না' }, { id: 'flower-clip', label: 'ফুলের ক্লিপ' },
    /* Phase 41 village props */
    { id: 'hasua', label: 'হাসুয়া (কাস্তে)' }, { id: 'jaal', label: 'জাল (মাছ ধরার)' },
    { id: 'ketli', label: 'কেটলি' }, { id: 'kodal', label: 'কোদাল' },
    { id: 'boi', label: 'বই' }, { id: 'walking-stick', label: 'লাঠি (হাঁটার)' },
    { id: 'gamchha-shoulder', label: 'কাঁধে গামছা' },
    /* Phase 44 props worn / held (drawn in clean + default renderer) */
    { id: 'stethoscope', label: 'স্টেথোস্কোপ (গলায়)' },
    { id: 'cricket-bat', label: 'ক্রিকেট ব্যাট (হাতে)' },
    { id: 'football', label: 'ফুটবল (হাতে/পায়ে)' },
    { id: 'trophy', label: 'ট্রফি (হাতে)' },
    { id: 'bouquet', label: 'ফুলের তোড়া (হাতে)' },
    { id: 'flower-garland', label: 'ফুলের মালা (গলায়)' },
    { id: 'prayer-mat', label: 'জায়নামাজ (কাঁধে গোটানো)' },
    { id: 'rehal-book', label: 'রেহালে বই (হাতে)' },
    { id: 'medicine-bottle', label: 'ওষুধের শিশি (হাতে)' },
    { id: 'tiffin-box', label: 'টিফিন বাক্স (হাতে)' }
  ];
  var BUILDS = [
    { id: 'thin', label: 'চিকন' }, { id: 'slim', label: 'হালকা চিকন' },
    { id: 'medium', label: 'মাঝারি' }, { id: 'athletic', label: 'খেলোয়াড়ি গড়ন' },
    { id: 'chubby', label: 'মোটাসোটা' }, { id: 'heavy', label: 'ভারী গড়ন' }
  ];
  var HEIGHTS = [
    { id: 'short', label: 'খাটো', scale: 0.86 }, { id: 'medium', label: 'মাঝারি', scale: 1 },
    { id: 'tall', label: 'লম্বা', scale: 1.12 }, { id: 'very-tall', label: 'অনেক লম্বা', scale: 1.24 }
  ];
  var PROPORTIONS = [
    { id: 'balanced', label: 'স্বাভাবিক অনুপাত' }, { id: 'chibi', label: 'ছোট্ট (চিবি)' },
    { id: 'big-head', label: 'বড় মাথা' }, { id: 'realistic', label: 'বাস্তব অনুপাত' },
    { id: 'slim-tall', label: 'লম্বা-সরু অনুপাত' }
  ];
  var HAIR_COLORS = [
    { id: 'black', label: 'কালো', hex: '#2b2118' }, { id: 'dark-brown', label: 'গাঢ় বাদামি', hex: '#4a2c17' },
    { id: 'brown', label: 'বাদামি', hex: '#7a4a21' }, { id: 'henna', label: 'মেহেদি', hex: '#9a3412' },
    { id: 'blond', label: 'সোনালি', hex: '#d9a441' }, { id: 'red', label: 'লালচে', hex: '#b91c1c' },
    { id: 'grey', label: 'পাকা (ধূসর)', hex: '#9ca3af' }, { id: 'white', label: 'সাদা', hex: '#e5e7eb' },
    { id: 'blue', label: 'নীল', hex: '#2563eb' }, { id: 'pink', label: 'গোলাপি', hex: '#ec4899' }
  ];
  function idsOf(list) { return list.map(function (o) { return o.id; }); }
  var PALETTE = ['#0d9488', '#7c3aed', '#d97706', '#2563eb', '#db2777', '#059669', '#b45309', '#4f46e5'];

  /* Phase 27: visual style ("look") presets — palette grade / vignette /
     grain / frame variations applied over the same parametric drawing.
     Honest scope: these are colour-grade looks, not different art engines. */
  var LOOKS = [
    { id: 'gram-bangla-2d', label: 'গ্রামবাংলা 2D', tint: null, vignette: 0.12, grain: 0, frame: null },
    { id: 'rupkotha', label: 'রূপকথা', tint: 'rgba(219,39,119,0.10)', vignette: 0.3, grain: 0, frame: '#db2777' },
    { id: 'deshi-family', label: 'দেশি পরিবার', tint: 'rgba(245,158,11,0.10)', vignette: 0.15, grain: 0, frame: null },
    { id: 'hand-drawn', label: 'হাতে আঁকা', tint: 'rgba(254,243,199,0.22)', vignette: 0.2, grain: 0.5, frame: '#92400e' },
    { id: 'flat-explainer', label: 'ফ্ল্যাট explainer', tint: 'rgba(56,189,248,0.08)', vignette: 0, grain: 0, frame: null },
    { id: 'horror', label: 'ভৌতিক', tint: 'rgba(15,23,42,0.38)', vignette: 0.62, grain: 0.35, frame: '#0f172a' },
    { id: 'old-days', label: 'পুরনো দিনের', tint: 'rgba(180,120,40,0.30)', vignette: 0.45, grain: 0.7, frame: '#78350f' },
    { id: 'gram-bangla-3d', label: 'গ্রামবাংলা 3D-look', tint: 'rgba(20,184,166,0.10)', vignette: 0.22, grain: 0, frame: null },
    { id: 'kids', label: 'বাচ্চাদের', tint: 'rgba(253,224,71,0.12)', vignette: 0.05, grain: 0, frame: '#f59e0b' },
    { id: 'cinematic', label: 'সিনেমাটিক', tint: 'rgba(30,58,138,0.16)', vignette: 0.5, grain: 0.25, frame: '#020617' }
  ];
  function lookById(id) {
    for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i];
    return LOOKS[0];
  }
  function applyLook(ctx, W, H, lookId) {
    var look = lookById(lookId);
    if (look.tint) { ctx.fillStyle = look.tint; ctx.fillRect(0, 0, W, H); }
    if (look.vignette > 0) {
      var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,' + look.vignette + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (look.grain > 0) {
      var r = rng(99);
      ctx.fillStyle = 'rgba(60,40,20,' + (0.10 * look.grain) + ')';
      var n = Math.round(500 * look.grain);
      for (var i = 0; i < n; i++) ctx.fillRect(r() * W, r() * H, 2, 2);
    }
    if (look.frame) {
      ctx.strokeStyle = look.frame;
      ctx.lineWidth = Math.max(6, Math.min(W, H) * 0.016);
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);
    }
  }

  /* ===== Phase 40 visual style presets (original looks) =====
     Each preset changes palette grade, outline/shading strength,
     background treatment and the default caption style. Accepted via
     scene.visualStyle and/or drawFrame/drawScene/drawCharacterAt
     opts.visualStyle. Legacy LOOKS ids still work via opts.look and are
     also accepted as visualStyle aliases. */
  var VISUAL_STYLES = [
    /* Phase 43: clean flat-vector character renderer (see drawCleanCharacter43) */
    { id: 'clean-cartoon', label: 'পরিষ্কার কার্টুন', captionBgStyle: 'dark', captionColor: '#ffffff' },
    { id: 'storybook', label: 'গল্পের বই', captionBgStyle: 'dark', captionColor: '#fff7ed' },
    { id: 'kids-pastel', label: 'বাচ্চাদের প্যাস্টেল', captionBgStyle: 'light', captionColor: '#7c2d12' },
    { id: 'flat-explainer', label: 'ফ্ল্যাট এক্সপ্লেইনার', captionBgStyle: 'dark', captionColor: '#ffffff' },
    { id: 'paper-cut', label: 'কাগজ কাটা', captionBgStyle: 'brand', captionColor: '#ffffff' },
    { id: 'whiteboard', label: 'হোয়াইটবোর্ড', captionBgStyle: 'light', captionColor: '#1e293b' },
    { id: 'mini-doc', label: 'মিনি ডকুমেন্টারি', captionBgStyle: 'dark', captionColor: '#f8fafc' },
    { id: 'tech-explainer', label: 'টেক এক্সপ্লেইনার', captionBgStyle: 'dark', captionColor: '#e0f2fe' },
    { id: 'cinematic', label: 'সিনেমাটিক', captionBgStyle: 'none', captionColor: '#ffffff' },
    { id: 'watercolor', label: 'জলরঙ', captionBgStyle: 'light', captionColor: '#334155' },
    { id: 'comic', label: 'কমিক', captionBgStyle: 'brand', captionColor: '#ffffff' },
    { id: 'soft-3d', label: 'নরম 3D-ভাব', captionBgStyle: 'dark', captionColor: '#ffffff' },
    { id: 'retro', label: 'রেট্রো (পুরনো দিন)', captionBgStyle: 'dark', captionColor: '#fef3c7' },
    /* Phase 41 visual styles (original grades/treatments) */
    { id: 'anime', label: 'অ্যানিমে', captionBgStyle: 'brand', captionColor: '#ffffff' },
    { id: 'pixel', label: 'পিক্সেল আর্ট', captionBgStyle: 'dark', captionColor: '#a5f3fc' },
    { id: 'neon', label: 'নিয়ন রাত', captionBgStyle: 'dark', captionColor: '#f0abfc' },
    { id: 'vintage-poster', label: 'ভিন্টেজ পোস্টার', captionBgStyle: 'light', captionColor: '#7c2d12' },
    { id: 'clay', label: 'মাটির পুতুল (ক্লে)', captionBgStyle: 'light', captionColor: '#713f12' },
    { id: 'stained-glass', label: 'রঙিন কাচ', captionBgStyle: 'dark', captionColor: '#fef9c3' },
    { id: 'sketch', label: 'পেন্সিল স্কেচ', captionBgStyle: 'light', captionColor: '#374151' }
  ];
  var VISUAL_STYLE_ALIASES = { clean: 'clean-cartoon', 'পরিষ্কার কার্টুন': 'clean-cartoon',
    kids: 'kids-pastel', 'gram-bangla-3d': 'soft-3d',
    'hand-drawn': 'watercolor', 'old-days': 'retro', rupkotha: 'storybook',
    'deshi-family': 'storybook', 'gram-bangla-2d': 'storybook', horror: 'cinematic' };
  function visualStyleById(id) {
    var v = String(id == null ? '' : id).trim().toLowerCase();
    v = VISUAL_STYLE_ALIASES[v] || v;
    for (var i = 0; i < VISUAL_STYLES.length; i++)
      if (VISUAL_STYLES[i].id === v) return VISUAL_STYLES[i];
    return null;
  }
  /* Active style for the frame being drawn (set by drawScene /
     drawCharacterAt, restored afterwards). shadeMul scales the
     gradient/AO polish; outline is the soft limb/head outline alpha. */
  var CURRENT_STYLE = null;
  function styleShadeMul() {
    if (!CURRENT_STYLE) return 1;
    if (CURRENT_STYLE.id === 'clean-cartoon') return 0.12;
    if (CURRENT_STYLE.id === 'flat-explainer' || CURRENT_STYLE.id === 'whiteboard') return 0.35;
    if (CURRENT_STYLE.id === 'soft-3d') return 1.45;
    if (CURRENT_STYLE.id === 'kids-pastel' || CURRENT_STYLE.id === 'watercolor') return 0.7;
    if (CURRENT_STYLE.id === 'comic' || CURRENT_STYLE.id === 'paper-cut') return 0.55;
    if (CURRENT_STYLE.id === 'anime') return 0.5;
    if (CURRENT_STYLE.id === 'pixel' || CURRENT_STYLE.id === 'sketch') return 0.3;
    if (CURRENT_STYLE.id === 'neon') return 1.25;
    if (CURRENT_STYLE.id === 'vintage-poster' || CURRENT_STYLE.id === 'stained-glass') return 0.65;
    if (CURRENT_STYLE.id === 'clay') return 1.55;
    return 1;
  }

  /* Bangla / loose aliases an AI shot list might use -> canonical ids. */
  var SET_ALIASES = {
    'home': 'village-home-interior', 'interior': 'village-home-interior', 'room': 'village-home-interior',
    'ঘর': 'village-home-interior', 'ঘরের ভেতর': 'village-home-interior', 'বাড়ির ভেতর': 'village-home-interior',
    'courtyard': 'village-home-exterior', 'yard': 'village-home-exterior', 'house': 'village-home-exterior',
    'উঠান': 'village-home-exterior', 'বাড়ি': 'village-home-exterior', 'গ্রাম': 'village-home-exterior',
    'tea': 'tea-stall', 'stall': 'tea-stall', 'shop': 'tea-stall', 'চায়ের দোকান': 'tea-stall', 'দোকান': 'tea-stall',
    'স্কুল': 'school', 'classroom': 'school',
    'মাঠ': 'field', 'ক্ষেত': 'field', 'ধানক্ষেত': 'field', 'farm': 'field',
    'mosque': 'mosque-exterior', 'মসজিদ': 'mosque-exterior',
    'city': 'city-street', 'street': 'city-street', 'শহর': 'city-street', 'রাস্তা': 'city-street',
    'রাত': 'night',
    'hospital': 'hospital', 'হাসপাতাল': 'hospital',
    'market': 'market', 'বাজার': 'market',
    'river': 'river', 'নদী': 'river', 'নদীর পাড়': 'river',
    'forest': 'forest', 'বন': 'forest', 'জঙ্গল': 'forest',
    'palace': 'palace', 'প্রাসাদ': 'palace', 'রাজপ্রাসাদ': 'palace',
    'lab': 'lab', 'ল্যাব': 'lab', 'গবেষণাগার': 'lab',
    /* Phase 36 aliases */
    'বিয়ের প্যান্ডেল': 'wedding-pandal', 'প্যান্ডেল': 'wedding-pandal', 'বিয়ে বাড়ি': 'wedding-pandal', 'wedding': 'wedding-pandal',
    'বর কনের স্টেজ': 'bor-kone-stage', 'স্টেজ': 'bor-kone-stage', 'বিয়ের স্টেজ': 'bor-kone-stage',
    'গায়ে হলুদ': 'gaye-holud', 'হলুদ': 'gaye-holud',
    'বাসর ঘর': 'basor-ghar', 'বাসর': 'basor-ghar',
    'সাজানো গাড়ি': 'decorated-car', 'বরের গাড়ি': 'decorated-car',
    'দাওয়াত': 'dawat-table', 'খাবার টেবিল': 'dawat-table', 'ডাইনিং টেবিল': 'dawat-table',
    'ওয়াজ': 'waz-mahfil', 'মাহফিল': 'waz-mahfil', 'ওয়াজ মাহফিল': 'waz-mahfil',
    'ছাদ': 'rooftop', 'বাড়ির ছাদ': 'rooftop',
    'হাসপাতালের গেট': 'hospital-gate', 'অ্যাম্বুলেন্স': 'hospital-gate',
    'ওয়ার্ড': 'hospital-ward', 'হাসপাতালের ওয়ার্ড': 'hospital-ward',
    'আইসিইউ': 'hospital-icu', 'icu': 'hospital-icu',
    'অপারেশন থিয়েটার': 'hospital-ot', 'অপারেশন': 'hospital-ot', 'ot': 'hospital-ot',
    'জরুরি বিভাগ': 'hospital-emergency', 'ইমার্জেন্সি': 'hospital-emergency',
    'কেবিন': 'hospital-cabin', 'হাসপাতালের কেবিন': 'hospital-cabin',
    'টিকিট কাউন্টার': 'hospital-ticket',
    'হাসপাতালের বারান্দা': 'hospital-corridor', 'করিডর': 'hospital-corridor',
    'ডাক্তারের চেম্বার': 'doctor-chamber', 'চেম্বার': 'doctor-chamber',
    'ফার্মেসি': 'pharmacy', 'ওষুধের দোকান': 'pharmacy',
    'নবজাতক': 'newborn-icu', 'নবজাতকের আইসিইউ': 'newborn-icu',
    'প্যাথলজি': 'pathology-lab', 'প্যাথলজি ল্যাব': 'pathology-lab',
    'কবরস্থান': 'graveyard', 'কবর': 'graveyard',
    'শ্মশান': 'crematorium',
    'যমুনা সেতু': 'jamuna-bridge', 'যমুনা ব্রিজ': 'jamuna-bridge',
    'শহীদ মিনার': 'shaheed-minar',
    'স্মৃতিসৌধ': 'smriti-soudha', 'জাতীয় স্মৃতিসৌধ': 'smriti-soudha',
    'আহসান মঞ্জিল': 'ahsan-manzil',
    'সুন্দরবন': 'sundarbans',
    'মেট্রোরেল': 'metro-rail', 'মেট্রো': 'metro-rail',
    'পদ্মা সেতু': 'padma-bridge', 'পদ্মা ব্রিজ': 'padma-bridge',
    'সংসদ ভবন': 'parliament', 'জাতীয় সংসদ': 'parliament',
    'সদরঘাট': 'sadarghat',
    'সমুদ্র সৈকত': 'sea-beach', 'সৈকত': 'sea-beach', 'কক্সবাজার': 'sea-beach', 'সমুদ্র': 'sea-beach',
    'চা বাগান': 'tea-garden',
    'গির্জা': 'church',
    'বৌদ্ধ মন্দির': 'buddhist-monastery', 'বৌদ্ধ বিহার': 'buddhist-monastery',
    'লাউয়ের মাচা': 'lau-macha', 'মাচা': 'lau-macha',
    'কবুতরের খোপ': 'pigeon-house', 'কবুতর': 'pigeon-house',
    'হাঁসের খাঁচা': 'duck-coop',
    'শ্যালো মেশিন': 'shallow-machine', 'শ্যালো': 'shallow-machine',
    'টং ঘর': 'tong-ghar',
    'পাটক্ষেত': 'patkhet', 'পাট': 'patkhet',
    'তালগাছ': 'tal-gach', 'বাবুইয়ের বাসা': 'tal-gach',
    'কাশবন': 'kashbon', 'কাশফুল': 'kashbon',
    'শিমুল গাছ': 'shimul-tree', 'শিমুল': 'shimul-tree',
    'পুকুরঘাট': 'pukurghat', 'ঘাট': 'pukurghat',
    'মাছ ধরা': 'fishing-pond', 'পুকুর': 'fishing-pond',
    /* Phase 43 aliases */
    'news': 'news-studio', 'নিউজ': 'news-studio', 'সংবাদ': 'news-studio',
    'নিউজ স্টুডিও': 'news-studio', 'studio': 'news-studio',
    'mela': 'mela-crowd', 'মেলা': 'mela-crowd', 'ভিড়': 'mela-crowd', 'crowd': 'mela-crowd',
    'শীতের গ্রাম': 'winter-village', 'শীত': 'winter-village', 'winter': 'winter-village',
    'নামাজের ঘর': 'prayer-room', 'নামাজ': 'prayer-room', 'prayer': 'prayer-room',
    /* Phase 44 aliases */
    'রিসেপশন': 'hospital-reception', 'hospital reception': 'hospital-reception',
    'টিকাদান': 'vaccination-center', 'টিকা কেন্দ্র': 'vaccination-center',
    'ক্লাসরুম': 'school-classroom', 'classroom 44': 'school-classroom',
    'লাইব্রেরি': 'school-library', 'library': 'school-library',
    'বিয়ের হল': 'wedding-hall', 'কমিউনিটি সেন্টার': 'wedding-hall', 'wedding hall': 'wedding-hall',
    'মেহেদি': 'mehndi-stage', 'মেহেদি সন্ধ্যা': 'mehndi-stage', 'mehndi': 'mehndi-stage',
    'স্টেডিয়াম': 'sports-field', 'stadium': 'sports-field', 'খেলার মাঠ': 'sports-field',
    'পার্ক': 'playground', 'খেলার পার্ক': 'playground', 'playground': 'playground',
    'সবজি বাজার': 'vegetable-market', 'vegetable market': 'vegetable-market',
    'মসজিদের আঙিনা': 'mosque-courtyard', 'mosque courtyard': 'mosque-courtyard',
    'মাদ্রাসা': 'madrasa-classroom', 'মাদ্রাসার ক্লাস': 'madrasa-classroom',
    'রূপকথার গ্রাম': 'folklore-village-night', 'রূপকথা রাত': 'folklore-village-night',
    'অফিস': 'office-room', 'office': 'office-room', 'অফিস কক্ষ': 'office-room',
    'থানা': 'police-station', 'police station': 'police-station',
    'খামার': 'farm-yard', 'খামার বাড়ি': 'farm-yard', 'farm yard': 'farm-yard',
    'রেলস্টেশন': 'train-station', 'স্টেশন': 'train-station', 'train station': 'train-station'
  };
  var OUTFIT_ALIASES = {
    'হিজাব': 'hijab', 'burqa': 'burqa',
    'পাঞ্জাবি': 'panjabi', 'panjabi+topi': 'panjabi-topi', 'পাঞ্জাবি+টুপি': 'panjabi-topi', 'topi': 'panjabi-topi',
    'শাড়ি': 'sari', 'saree': 'sari',
    'shirt': 'shirt-pants', 'শার্ট': 'shirt-pants',
    'uniform': 'school-uniform', 'ইউনিফর্ম': 'school-uniform',
    'ফ্রক': 'frock', 'dress': 'frock',
    'tshirt': 'tshirt-pants', 'টি-শার্ট': 'tshirt-pants',
    'salwar': 'salwar-kameez', 'সালোয়ার কামিজ': 'salwar-kameez', 'কামিজ': 'salwar-kameez',
    'doctor': 'doctor-coat', 'ডাক্তার': 'doctor-coat',
    'farmer': 'farmer', 'কৃষক': 'farmer', 'লুঙ্গি': 'farmer',
    'বোরকা': 'burqa',
    'নিকাব': 'burqa-niqab', 'বোরকা নিকাব': 'burqa-niqab', 'niqab': 'burqa-niqab',
    'সার্জন': 'surgeon', 'নার্স': 'nurse', 'রোগী': 'patient',
    'রাজা': 'king', 'রানী': 'queen', 'রাজকন্যা': 'princess', 'পরী': 'fairy',
    'গোয়েন্দা': 'detective', 'মুক্তিযোদ্ধা': 'freedom-fighter',
    'পাইলট': 'pilot', 'ফায়ার সার্ভিস': 'firefighter', 'খেলোয়াড়': 'player', 'জার্সি': 'player',
    'মুয়াজ্জিন': 'muazzin', 'হাফেজ': 'hafez',
    'বর': 'bor-pagri', 'পাগড়ি': 'bor-pagri', 'কনে': 'kone-lal-shari', 'লাল শাড়ি': 'kone-lal-shari',
    'রাখাল': 'rakhal', 'গাছি': 'gachi', 'ট্রাফিক পুলিশ': 'traffic-police',
    'পুলিশ': 'police', 'ডাকপিয়ন': 'postman', 'জাদুকর': 'wizard',
    'আবায়া': 'abaya', 'কুর্তি': 'kurti', 'ব্লেজার': 'blazer-pants', 'হুডি': 'hoodie-pants',
    'সোয়েটার': 'sweater-pants', 'রাঁধুনি': 'chef', 'শেফ': 'chef', 'দোকানদার': 'shopkeeper',
    'রেইনকোট': 'raincoat',
    /* Phase 41 aliases */
    'জিন্স': 'tshirt-jeans', 'স্যুট': 'suit-tie', 'জ্যাকেট': 'jacket-pants',
    'গাউন': 'gown', 'স্কার্ট': 'skirt-top', 'রম্পার': 'baby-romper',
    'লুঙ্গি শার্ট': 'lungi-shirt', 'গেঞ্জি': 'lungi-genji', 'জেলে': 'fisherman',
    'রিকশাওয়ালা': 'rickshaw-puller', 'মাঝি': 'boatman', 'চা দোকানদার': 'tea-stall',
    'ইমাম': 'imam', 'মাদ্রাসা ছাত্র': 'madrasa-boy', 'মাদ্রাসা ছাত্রী': 'madrasa-girl',
    'গ্রামের শাড়ি': 'village-sari', 'গ্রামের বোরকা': 'village-burqa',
    'বৃদ্ধ': 'village-old-man', 'বৃদ্ধা': 'village-old-woman', 'হাফপ্যান্ট': 'genji-halfpant',
    'পাঞ্জাবি লুঙ্গি': 'panjabi-lungi'
  };
  var EXPR_ALIASES = {
    'হাসি': 'happy', 'খুশি': 'happy', 'smile': 'happy', 'joy': 'happy',
    'দুঃখী': 'sad', 'কান্না': 'sad', 'cry': 'sad',
    'রাগী': 'angry', 'রাগ': 'angry',
    'অবাক': 'surprised', 'shock': 'surprised', 'wow': 'surprised',
    'স্বাভাবিক': 'neutral', 'শান্ত': 'calm',
    /* Phase 44 Bangla / loose aliases */
    'আনন্দিত': 'joyful', 'হাসতে হাসতে': 'laughing', 'খিলখিল': 'giggling',
    'মিষ্টি হাসি': 'gentle', 'গর্বিত': 'proud', 'আত্মবিশ্বাসী': 'confident',
    'লজ্জা': 'shy', 'লাল হয়ে': 'blushing', 'প্রেমে': 'in-love', 'স্বপ্নময়': 'dreamy',
    'উত্তেজিত': 'excited', 'বিস্মিত': 'amazed', 'হতবাক': 'shocked',
    'ভয়': 'scared', 'ভয় পাওয়া': 'scared', 'ঘাবড়ে': 'nervous', 'চিন্তিত': 'worried',
    'বিভ্রান্ত': 'confused', 'ভাবছে': 'thinking', 'কৌতূহলী': 'curious',
    'সন্দেহ': 'suspicious', 'বিরক্ত': 'annoyed', 'প্রচণ্ড রাগ': 'furious',
    'খিটখিটে': 'grumpy', 'কাঁদছে': 'crying', 'ফুঁপিয়ে': 'sobbing',
    'চোখে পানি': 'teary', 'ঘুমঘুম': 'sleepy', 'হাই': 'yawning',
    'মাথা ঘুরছে': 'dizzy', 'অসুস্থ': 'sick', 'ব্যথা': 'pained',
    'অপ্রস্তুত': 'embarrassed', 'অস্বস্তি': 'awkward', 'মুচকি হাসি': 'smirking',
    'দুষ্টুমি': 'playful', 'চোখ টিপ': 'winking', 'জিভ বের': 'tongue-out',
    'দৃঢ়প্রতিজ্ঞ': 'determined', 'মনোযোগী': 'focused', 'প্রশান্ত': 'peaceful',
    'কৃতজ্ঞ': 'grateful', 'আশাবাদী': 'hopeful', 'হতাশ': 'disappointed',
    'একঘেয়ে': 'bored', 'ঘেন্না': 'disgusted', 'হিংসা': 'jealous',
    'অনুনয়': 'pleading', 'গান গাইছে': 'singing', 'চিৎকার': 'shouting',
    'হাঁচি': 'sneezing', 'শিস': 'whistling',
    'joyful': 'joyful', 'laughing': 'laughing', 'proud': 'proud', 'shy': 'shy',
    'excited': 'excited', 'scared': 'scared', 'worried': 'worried',
    'confused': 'confused', 'thinking': 'thinking', 'crying': 'crying',
    'sleepy': 'sleepy', 'dizzy': 'dizzy', 'sick': 'sick', 'bored': 'bored'
  };
  var POSE_ALIASES = {
    'দাঁড়ানো': 'stand', 'standing': 'stand',
    'বসা': 'sit', 'sitting': 'sit', 'seated': 'sit',
    'হাঁটা': 'walk', 'walking': 'walk', 'run': 'run', 'দৌড়': 'run', 'running': 'run',
    'কথা': 'talk', 'talking': 'talk', 'speak': 'talk',
    'হাসা': 'laugh', 'laughing': 'laugh', 'শান্ত': 'idle',
    'হাত নাড়া': 'wave', 'waving': 'wave', 'hello': 'wave',
    'ইশারা': 'point', 'pointing': 'point', 'show': 'point',
    /* Phase 36 actions */
    'শোয়া': 'lie', 'শুয়ে': 'lie', 'lying': 'lie',
    'দোয়া': 'dua', 'মোনাজাত': 'dua', 'praying': 'dua',
    'প্রণাম': 'pranam', 'নমস্কার': 'namaskar',
    'ফোনে কথা': 'phone', 'ফোন': 'phone',
    'দেওয়া': 'give', 'দিচ্ছে': 'give', 'giving': 'give',
    'নেওয়া': 'take', 'নিচ্ছে': 'take', 'taking': 'take',
    'মাছ ধরা': 'fishing', 'বঁড়শি': 'fishing',
    'হাত উপরে': 'arms-up', 'দুই হাত উপরে': 'arms-up', 'cheer': 'arms-up', 'arms up': 'arms-up'
  };

  function pick(map, value, fallback) {
    var v = String(value == null ? '' : value).trim().toLowerCase();
    if (!v) return fallback;
    if (map[v]) return map[v];
    return fallback;
  }
  function oneOf(list, value, fallback) {
    var v = String(value == null ? '' : value).trim().toLowerCase();
    return list.indexOf(v) >= 0 ? v : fallback;
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function num(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }

  function normalizeCharacter(raw, i, count) {
    raw = (raw && typeof raw === 'object') ? raw : { name: String(raw || '') };
    var outfit = oneOf(OUTFITS.map(function (o) { return o.id; }), raw.outfit, null)
      || pick(OUTFIT_ALIASES, raw.outfit, null) || 'panjabi-topi';
    var age = oneOf(['adult', 'child', 'elder'], raw.age, null)
      || (['frock', 'tshirt-pants', 'school-uniform', 'baby-romper',
        'halfpant-tshirt', 'school-modern', 'madrasa-boy', 'madrasa-girl']
        .indexOf(outfit) >= 0 ? 'child'
        : (outfit === 'village-old-man' || outfit === 'village-old-woman') ? 'elder'
        : 'adult');
    /* Phase 41: ageGroup (baby..old) wins over ageStage/age when present;
       it maps onto the legacy stage so greying/wrinkle/stoop rules and
       older app versions still read a sane character. */
    var ageGroup41 = oneOf(idsOf(AGE_GROUPS), raw.ageGroup, '');
    /* Phase 36: ageStage 0..7 (explicit) else mapped from legacy age.
       Explicit stage carries its own scale in drawCharacter, so the
       default scale stays 1 to avoid double-shrinking children. */
    var ageStageExplicit = (raw.ageStage != null && isFinite(parseFloat(raw.ageStage)))
      || typeof raw.age === 'number' || !!ageGroup41;
    var ageStage = ageGroup41 ? AGE_GROUP_DEF[ageGroup41].stage
      : ageStageExplicit
      ? clamp(Math.round(parseFloat(raw.ageStage != null ? raw.ageStage : raw.age)), 0, 7)
      : (age === 'child' ? 1 : age === 'elder' ? 6 : 4);
    if (ageStageExplicit) age = ageStage <= 2 ? 'child' : ageStage >= 6 ? 'elder' : 'adult';
    var position = oneOf(POSITIONS, raw.position, null)
      || (raw.action === 'lie' || raw.pose === 'lie' ? 'lie-bed' : 'stand');
    var skinKey = oneOf(Object.keys(SKIN_TONES), raw.skinKey || raw.skinTone || raw.skin, 'medium');
    var skinHex = /^#[0-9a-fA-F]{6}$/.test(raw.skin || '') ? raw.skin : SKIN_TONES[skinKey];
    var defaultX = count <= 1 ? 0.5 : 0.22 + (0.56 * i) / Math.max(1, count - 1);
    /* Phase 40: accessories may arrive as an array of ids (new contract)
       or the legacy object; both normalize to the legacy object plus
       accessoriesList. outfitColors{top,bottom,accent} likewise. */
    var accList40 = [];
    /* Phase 41 (Worker C integration fix): library/builder characters carry
       accessoriesList[] — honour it as an input, not only as output. */
    if (Array.isArray(raw.accessoriesList)) {
      raw.accessoriesList.forEach(function (a) {
        var id = oneOf(idsOf(ACCESSORY_OPTIONS), a, null);
        if (id && accList40.indexOf(id) < 0) accList40.push(id);
      });
    }
    if (Array.isArray(raw.accessories)) {
      raw.accessories.forEach(function (a) {
        var id = oneOf(idsOf(ACCESSORY_OPTIONS), a, null);
        if (id && accList40.indexOf(id) < 0) accList40.push(id);
      });
    } else if (raw.accessories && typeof raw.accessories === 'object') {
      var ao = raw.accessories;
      if (ao.watch) accList40.push('watch');
      if (ao.tasbih) accList40.push('tasbih');
      if (ao.bag) accList40.push('bag');
      if (ao.bagType) accList40.push('bag-' + ao.bagType);
      if (ao.bangles) accList40.push('bangles');
      if (ao.necklace) accList40.push('jewelry-necklace');
      if (ao.earrings) accList40.push('jewelry-earrings');
      if (ao.bracelet) accList40.push('bracelet');
      if (ao.scarf) accList40.push('scarf');
      if (ao.flowerClip) accList40.push('flower-clip');
    }
    var bagType40 = null;
    accList40.forEach(function (id) {
      if (id.indexOf('bag-') === 0) bagType40 = id.slice(4);
    });
    function hexOr(v) { return /^#[0-9a-fA-F]{6}$/.test(v || '') ? v : ''; }
    var oc40 = (raw.outfitColors && typeof raw.outfitColors === 'object') ? raw.outfitColors : {};
    var outfitColors40 = { top: hexOr(oc40.top), bottom: hexOr(oc40.bottom),
      accent: hexOr(oc40.accent) };
    var glassesStyle40 = oneOf(idsOf(GLASSES_STYLES), raw.glassesStyle, null)
      || ((raw.accessories && !Array.isArray(raw.accessories) && raw.accessories.glasses)
        || raw.glasses ? 'round' : 'none');
    var height40 = oneOf(idsOf(HEIGHTS), raw.height, null)
      || (typeof raw.height === 'number' ? null : 'medium');
    var heightScale40 = raw.heightScale != null
      ? clamp(num(raw.heightScale, 1), 0.7, 1.3)
      : (typeof raw.height === 'number' ? clamp(raw.height, 0.7, 1.3)
        : (HEIGHTS.filter(function (h) { return h.id === height40; })[0] || {}).scale || 1);
    var hairColor40 = hexOr(raw.hairColor)
      || (HAIR_COLORS.filter(function (h) { return h.id === raw.hairColor; })[0] || {}).hex || '';
    return {
      name: String(raw.name || ('চরিত্র ' + (i + 1))).slice(0, 40),
      outfit: outfit,
      age: age,
      skin: skinHex,
      hair: oneOf(HAIRSTYLES, raw.hairStyle || raw.hair,
        (outfit === 'sari' || outfit === 'sari-modern' || outfit === 'village-sari'
          || outfit === 'village-old-woman') ? 'bun'
        : (['salwar-modern', 'gown', 'skirt-top', 'jeans-top', 'office-woman',
            'party-dress', 'village-salwar'].indexOf(outfit) >= 0) ? 'long'
        : (age === 'elder' ? 'grey' : 'short')),
      hairStyle: oneOf(HAIRSTYLES, raw.hairStyle || raw.hair,
        (outfit === 'sari' || outfit === 'sari-modern' || outfit === 'village-sari'
          || outfit === 'village-old-woman') ? 'bun'
        : (['salwar-modern', 'gown', 'skirt-top', 'jeans-top', 'office-woman',
            'party-dress', 'village-salwar'].indexOf(outfit) >= 0) ? 'long'
        : (age === 'elder' ? 'grey' : 'short')),
      hairColor: hairColor40,
      color2: /^#[0-9a-fA-F]{6}$/.test(raw.color2 || '') ? raw.color2 : '',
      beard: !!raw.beard,
      glasses: glassesStyle40 !== 'none',
      glassesStyle: glassesStyle40,
      cap: !!raw.cap,
      accessories: (function () {
        var a = (raw.accessories && typeof raw.accessories === 'object'
          && !Array.isArray(raw.accessories)) ? raw.accessories : {};
        function has(id) { return accList40.indexOf(id) >= 0; }
        return { topi: !!a.topi, tasbih: !!(a.tasbih || has('tasbih')),
          glasses: glassesStyle40 !== 'none',
          watch: !!(a.watch || has('watch')), bag: !!(a.bag || has('bag')),
          /* Phase 36: role bag + bangles (drawn only when set) */
          bagType: oneOf(['school', 'college', 'office', 'hand', 'doctor', 'postman', 'bazar'],
            bagType40 || a.bagType || raw.bagType, null),
          bangles: !!(a.bangles || raw.bangles || has('bangles')),
          /* Phase 40 accessories */
          necklace: has('jewelry-necklace'), earrings: has('jewelry-earrings'),
          bracelet: has('bracelet'), scarf: has('scarf'),
          flowerClip: has('flower-clip'),
          /* Phase 41 village props */
          hasua: has('hasua'), jaal: has('jaal'), ketli: has('ketli'),
          kodal: has('kodal'), boi: has('boi'),
          walkingStick: has('walking-stick'),
          gamchhaShoulder: has('gamchha-shoulder'),
          /* Phase 44 props */
          stethoscope: has('stethoscope'), cricketBat: has('cricket-bat'),
          football: has('football'), trophy: has('trophy'),
          bouquet: has('bouquet'), flowerGarland: has('flower-garland'),
          prayerMat: has('prayer-mat'), rehalBook: has('rehal-book'),
          medicineBottle: has('medicine-bottle'), tiffinBox: has('tiffin-box') };
      })(),
      accessoriesList: accList40,
      outfitColors: outfitColors40,
      kind: oneOf(KINDS, raw.kind, 'human'),
      ageGroup: ageGroup41,
      ageStage: ageStage,
      ageStageExplicit: ageStageExplicit,
      position: position,
      handItem: oneOf(PROP_IDS, raw.handItem, null),
      skinKey: skinKey,
      expression: oneOf(EXPRESSIONS, raw.expression || raw.face || raw.mood, null)
        || pick(EXPR_ALIASES, raw.expression || raw.face || raw.mood, 'neutral'),
      action: (function () {
        var a = oneOf(ACTIONS, raw.action, null) || pick(POSE_ALIASES, raw.action, null);
        if (a) return a;
        var legacy = oneOf(POSES, raw.pose, null) || pick(POSE_ALIASES, raw.pose, null);
        return legacy === 'stand' || !legacy ? 'idle' : legacy;
      })(),
      pose: ACTION_TO_POSE[(function () {
        var a = oneOf(ACTIONS, raw.action, null) || pick(POSE_ALIASES, raw.action, null);
        if (a) return a;
        var legacy = oneOf(POSES, raw.pose, null) || pick(POSE_ALIASES, raw.pose, null);
        return legacy === 'stand' || !legacy ? 'idle' : legacy;
      })()] || 'stand',
      /* Phase 36: keep every character in frame — tighter margin when
         the stage is crowded (4-5 characters). */
      x: clamp(num(raw.x, defaultX), count >= 4 ? 0.12 : 0.06, count >= 4 ? 0.88 : 0.94),
      scale: clamp(num(raw.scale, ageStageExplicit ? 1 : (age === 'child' ? 0.68 : 1)), 0.4, 1.4),
      flip: !!raw.flip,
      color: /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : PALETTE[i % PALETTE.length],
      /* Phase 37 series character extras (all optional; old chars unchanged) */
      species: String(raw.species || '').slice(0, 24),
      build: oneOf(idsOf(BUILDS), raw.build, 'medium'),
      height: height40 || 'medium',
      heightScale: heightScale40,
      eyeStyle: oneOf(idsOf(EYE_STYLES), raw.eyeStyle, 'round'),
      /* Phase 40 face fields (all optional; defaults = legacy look) */
      faceShape: oneOf(idsOf(FACE_SHAPES), raw.faceShape, 'round'),
      noseStyle: oneOf(idsOf(NOSE_STYLES), raw.noseStyle, 'small'),
      mouthStyle: oneOf(idsOf(MOUTH_STYLES), raw.mouthStyle, 'smile'),
      browStyle: oneOf(idsOf(BROW_STYLES), raw.browStyle, 'natural'),
      pattern: oneOf(idsOf(PATTERNS), raw.pattern, 'plain'),
      proportion: oneOf(idsOf(PROPORTIONS), raw.proportion, 'balanced'),
      headwearColor: hexOr(raw.headwearColor),
      /* '' = unset (legacy beard/elder rule); 'none' = explicitly no beard */
      beardStyle: oneOf(idsOf(BEARD_STYLES), raw.beardStyle, ''),
      blush: raw.blush === true ? true : (raw.blush === false ? false : null),
      headwear: oneOf(idsOf(HEADWEAR_STYLES),
        raw.headwear === 'topi' ? 'tupi' : raw.headwear, 'none'),
      heldItem: oneOf(['none', 'bag', 'camera', 'stick', 'phone', 'book', 'umbrella', 'basket'],
        raw.heldItem, 'none'),
      color3: /^#[0-9a-fA-F]{6}$/.test(raw.color3 || '') ? raw.color3 : '',
      walkStyle: oneOf(['normal', 'hurried', 'hopping', 'proud', 'slow', 'sneaky', 'with-stick'],
        raw.walkStyle, 'normal'),
      personality: String(raw.personality || '').slice(0, 300),
      dialect: String(raw.dialect || '').slice(0, 40),
      voiceDesc: String(raw.voiceDesc || '').slice(0, 200)
    };
  }

  function normalizeScene(raw, index) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    /* Phase 45: a bgCatalog id 'set@time' may arrive as the set value */
    var rawSet45 = raw.set || raw.location || raw.background || raw.backgroundId;
    var catalogTime45 = null;
    if (typeof rawSet45 === 'string' && rawSet45.indexOf('@') > 0) {
      var parts45 = rawSet45.split('@');
      rawSet45 = parts45[0];
      catalogTime45 = parts45[1];
    }
    var set = oneOf(SETS.map(function (s) { return s.id; }), rawSet45, null)
      || pick(SET_ALIASES, rawSet45, null)
      || setIdByLabel45(rawSet45)
      || 'village-home-interior';
    /* Phase 45: 6 canonical times; legacy 'day' = 'morning' */
    var tod = normalizeTime45(raw.timeOfDay || raw.time || catalogTime45,
      set === 'night' ? 'night' : 'morning');
    var weather45 = normalizeWeather45(raw.weather);
    /* Phase 43: up to 6 (e.g. village family of five + a hen) */
    var charsRaw = Array.isArray(raw.characters) ? raw.characters.slice(0, 6) : [];
    var dialogue = [];
    var dlg = raw.dialogue != null ? raw.dialogue : raw.line;
    if (typeof dlg === 'string' && dlg.trim()) {
      dialogue = [{ speaker: String(raw.speaker || ''), text: dlg.trim() }];
    } else if (Array.isArray(dlg)) {
      dialogue = dlg.filter(function (d) { return d && (d.text || d.line); }).map(function (d) {
        return { speaker: String(d.speaker || d.name || ''), text: String(d.text || d.line).trim() };
      }).slice(0, 4);
    }
    return {
      index: index || 0,
      duration: clamp(num(raw.duration != null ? raw.duration : raw.dur, 4), 1, 30),
      set: set,
      timeOfDay: tod,
      weather: weather45,
      camera: oneOf(CAMERAS, raw.camera, 'zoom-in'),
      /* Phase 36 scene fields (all optional; old scenes unaffected) */
      lighting: oneOf(['auto', 'bulb', 'tube', 'hurricane', 'candle', 'none'], raw.lighting, 'auto'),
      furniture: oneOf(['auto', 'bed', 'dining', 'office-desk', 'none'], raw.furniture, 'auto'),
      room: oneOf(['bedroom', 'living'], raw.room, null),
      wallDecor: oneOf(['calendar', 'photo', 'clock', 'mirror', 'shelf', 'empty', 'auto'],
        raw.wallDecor, 'auto'),
      mode: oneOf(['normal', 'phone-split', 'memory-cloud', 'device-voice'], raw.mode, 'normal'),
      set2: oneOf(SETS.map(function (x) { return x.id; }), raw.set2, null)
        || pick(SET_ALIASES, raw.set2, null),
      device: oneOf(['radio', 'tv', 'mic', 'phone'], raw.device, 'radio'),
      props: (Array.isArray(raw.props) ? raw.props : []).slice(0, 8).map(function (pr, pi) {
        pr = (pr && typeof pr === 'object') ? pr : { id: String(pr || '') };
        return {
          id: oneOf(PROP_IDS, pr.id, null),
          x: clamp(num(pr.x, 0.2 + pi * 0.15), 0.03, 0.97),
          y: pr.y != null ? clamp(num(pr.y, 0.8), 0.05, 0.98) : null,
          scale: clamp(num(pr.scale, 1), 0.3, 2.5),
          motion: oneOf(['none', 'walk', 'fly', 'rotate', 'sway'], pr.motion, 'none'),
          flip: !!pr.flip
        };
      }).filter(function (pr) { return !!pr.id; }),
      characters: charsRaw.map(function (c, i) {
        var nc = normalizeCharacter(c, i, charsRaw.length);
        /* Phase 43: news presenter stands left of the big screen
           unless the scene explicitly placed them */
        if (set === 'news-studio' && i === 0 && !(c && typeof c.x === 'number')) nc.x = 0.27;
        return nc;
      }),
      /* Phase 43 news-studio text (optional) */
      headline: String(raw.headline || '').slice(0, 80),
      ticker: String(raw.ticker || '').slice(0, 300),
      dialogue: dialogue,
      narration: String(raw.narration || raw.voiceover || '').trim(),
      subtitle: raw.subtitle === true,
      captionText: String(raw.captionText || '').trim(),
      captionColor: /^#[0-9a-fA-F]{6}$/.test(raw.captionColor || '') ? raw.captionColor : '#ffffff',
      captionSize: clamp(num(raw.captionSize, 1), 0.6, 1.8),
      captionBg: raw.captionBg !== false,
      captionPosition: oneOf(['bottom', 'top', 'center'], raw.captionPosition, 'bottom'),
      captionBgStyle: oneOf(['dark', 'light', 'brand', 'none'], raw.captionBgStyle,
        raw.captionBg === false ? 'none' : 'dark'),
      sfx: String(raw.sfx || ''),
      /* Phase 40: visual style preset + background depth softening */
      visualStyle: (visualStyleById(raw.visualStyle) || {}).id || '',
      depthSoft: raw.depthSoft === true || raw.depth === 'soft',
      captionExplicit: raw.captionBgStyle != null || raw.captionColor != null
        || raw.captionBg === false,
      /* Phase 37: saved custom set (base set + wall/floor/accent tints) */
      customSetName: String(raw.customSetName || '').slice(0, 60),
      setColors: (function () {
        var sc = (raw.setColors && typeof raw.setColors === 'object') ? raw.setColors : null;
        if (!sc) return null;
        function hex(v) { return /^#[0-9a-fA-F]{6}$/.test(v || '') ? v : ''; }
        var out = { wall: hex(sc.wall), floor: hex(sc.floor), accent: hex(sc.accent) };
        return (out.wall || out.floor || out.accent) ? out : null;
      })()
    };
  }

  function totalDuration(scenes) {
    return scenes.reduce(function (s, sc) { return s + sc.duration; }, 0);
  }

  /* ---------- small drawing helpers ---------- */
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
  function circle(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function shade(hex, f) {
    var r, g, b;
    var m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(String(hex || ''));
    if (m) { r = +m[1]; g = +m[2]; b = +m[3]; }
    else {
      var n = parseInt(String(hex || '#888888').slice(1), 16);
      if (!isFinite(n)) n = 0x888888;
      r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
    }
    return 'rgb(' + clamp(Math.round(r * f), 0, 255) + ','
      + clamp(Math.round(g * f), 0, 255) + ','
      + clamp(Math.round(b * f), 0, 255) + ')';
  }
  /* Deterministic pseudo-random from a seed (stars, leaves) so preview and
     export frames match. */
  function rng(seed) {
    var s = (seed * 2654435761) >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* ===== Phase 40 polish helpers ===== */
  function rgba40(hex, a) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return 'rgba(0,0,0,' + a + ')';
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  /* Layered ground contact shadow: wide soft pool + darker core. */
  function contactShadow(ctx, cx, groundY, H, bodyH, wide) {
    var w = wide || 1;
    ellipse(ctx, cx, groundY + H * 0.064, bodyH * 0.27 * w, bodyH * 0.042,
      'rgba(30,20,10,' + (0.17 * styleShadeMul()) + ')');
    ellipse(ctx, cx, groundY + H * 0.062, bodyH * 0.19 * w, bodyH * 0.03,
      'rgba(30,20,10,' + (0.3 * styleShadeMul()) + ')');
    ellipse(ctx, cx, groundY + H * 0.06, bodyH * 0.11 * w, bodyH * 0.018,
      'rgba(30,20,10,' + (0.3 * styleShadeMul()) + ')');
  }
  /* Head outline path per faceShape; r is the nominal head radius.
     Returns {w,h} half-extents used for ears/hair placement. */
  function headPath40(ctx, cx, cy, r, shape) {
    var w = r, h = r, chin = 1;
    if (shape === 'round') { w = r * 1.05; h = r * 0.95; chin = 0.94; }
    else if (shape === 'oval') { w = r * 0.85; h = r * 1.1; chin = 0.78; }
    else if (shape === 'square') { w = r * 1.03; h = r * 1.0; chin = 1.04; }
    else if (shape === 'long') { w = r * 0.78; h = r * 1.22; chin = 0.7; }
    else if (shape === 'heart') { w = r * 1.07; h = r * 1.03; chin = 0.54; }
    ctx.beginPath();
    ctx.moveTo(cx, cy - h);
    ctx.bezierCurveTo(cx + w * 0.72, cy - h, cx + w, cy - h * 0.45, cx + w, cy + h * 0.08);
    ctx.bezierCurveTo(cx + w, cy + h * 0.55, cx + w * chin * 0.72, cy + h * 0.92, cx, cy + h);
    ctx.bezierCurveTo(cx - w * chin * 0.72, cy + h * 0.92, cx - w, cy + h * 0.55, cx - w, cy + h * 0.08);
    ctx.bezierCurveTo(cx - w, cy - h * 0.45, cx - w * 0.72, cy - h, cx, cy - h);
    ctx.closePath();
    return { w: w, h: h };
  }
  function skinFill40(ctx, cx, cy, r, skin) {
    /* Phase 41: softer skin — gentler highlight falloff + warm mid-tone */
    var g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.42, r * 0.12, cx, cy, r * 1.3);
    g.addColorStop(0, shade(skin, 1.1));
    g.addColorStop(0.45, shade(skin, 1.03));
    g.addColorStop(0.78, skin);
    g.addColorStop(1, shade(skin, 0.9));
    return g;
  }
  /* Phase 41: tiny 4-point sparkle for jewellery / pins */
  function sparkle41(ctx, x, y, r, col) {
    ctx.fillStyle = col || 'rgba(255,255,255,0.95)';
    poly(ctx, [[x, y - r], [x + r * 0.22, y - r * 0.22], [x + r, y],
      [x + r * 0.22, y + r * 0.22], [x, y + r], [x - r * 0.22, y + r * 0.22],
      [x - r, y], [x - r * 0.22, y - r * 0.22]], col || 'rgba(255,255,255,0.95)');
  }
  /* Cached texture tiles (grain / halftone / paper) so style overlays
     stay cheap every frame instead of plotting hundreds of dots. */
  var TILE_CACHE40 = {};
  function textureTile40(kind) {
    if (TILE_CACHE40[kind]) return TILE_CACHE40[kind];
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var x = c.getContext('2d'); var r = rng(kind.length * 131 + 17);
    if (kind === 'halftone') {
      x.fillStyle = 'rgba(15,23,42,0.16)';
      for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) {
        x.beginPath();
        x.arc(i * 16 + (j % 2) * 8, j * 16, 2.6, 0, Math.PI * 2); x.fill();
      }
    } else if (kind === 'paper') {
      for (var k = 0; k < 700; k++) {
        x.fillStyle = r() > 0.5 ? 'rgba(120,90,50,0.10)' : 'rgba(255,255,255,0.12)';
        x.fillRect(r() * 128, r() * 128, 2, 1);
      }
    } else { /* grain */
      for (var m = 0; m < 900; m++) {
        x.fillStyle = r() > 0.5 ? 'rgba(60,40,20,0.13)' : 'rgba(255,255,255,0.10)';
        x.fillRect(r() * 128, r() * 128, 1.6, 1.6);
      }
    }
    TILE_CACHE40[kind] = c;
    return c;
  }
  function fillTexture40(ctx, W, H, kind, alpha) {
    var tile = textureTile40(kind);
    if (!tile) return;
    ctx.save(); ctx.globalAlpha = alpha;
    var pat = ctx.createPattern(tile, 'repeat');
    if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }

  /* ---------- sky / time of day ---------- */
  function drawSky(ctx, W, H, tod, seed) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (tod === 'night') { g.addColorStop(0, '#0b1026'); g.addColorStop(0.6, '#1b2450'); g.addColorStop(1, '#2b3a6b'); }
    else if (tod === 'evening') { g.addColorStop(0, '#7c4a8c'); g.addColorStop(0.55, '#e07a4f'); g.addColorStop(1, '#f7c873'); }
    else { g.addColorStop(0, '#7ec8f7'); g.addColorStop(0.6, '#bfe6fb'); g.addColorStop(1, '#e8f7ff'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var u = Math.min(W, H) / 720;
    if (tod === 'night') {
      var r = rng(seed + 7);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var i = 0; i < 90; i++) {
        var sx = r() * W, sy = r() * H * 0.55, sr = (0.8 + r() * 1.6) * u;
        ctx.globalAlpha = 0.35 + r() * 0.65;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      circle(ctx, W * 0.82, H * 0.14, 34 * u, '#f5eeda');
      circle(ctx, W * 0.82 - 14 * u, H * 0.14 - 8 * u, 30 * u, '#1b2450');
    } else {
      var sunY = tod === 'evening' ? H * 0.42 : H * 0.14;
      var sunX = tod === 'evening' ? W * 0.5 : W * 0.84;
      circle(ctx, sunX, sunY, 52 * u, tod === 'evening' ? 'rgba(255,150,60,0.35)' : 'rgba(255,220,90,0.4)');
      circle(ctx, sunX, sunY, 34 * u, tod === 'evening' ? '#ff9a3c' : '#ffd93c');
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      [[0.18, 0.12, 1], [0.55, 0.08, 0.7], [0.38, 0.2, 0.55]].forEach(function (c) {
        var cx = W * c[0], cy = H * c[1], s = c[2] * u;
        ellipse(ctx, cx, cy, 58 * s, 20 * s, 'rgba(255,255,255,0.92)');
        ellipse(ctx, cx - 34 * s, cy + 6 * s, 38 * s, 15 * s, 'rgba(255,255,255,0.92)');
        ellipse(ctx, cx + 36 * s, cy + 6 * s, 42 * s, 16 * s, 'rgba(255,255,255,0.92)');
      });
    }
  }

  function drawTree(ctx, x, groundY, s, dark) {
    ctx.fillStyle = dark ? '#3a2a1c' : '#6b4423';
    rr(ctx, x - 7 * s, groundY - 90 * s, 14 * s, 90 * s, 6 * s); ctx.fill();
    var leaf = dark ? '#14532d' : '#2e9e4f';
    var leaf2 = dark ? '#166534' : '#3cb75e';
    circle(ctx, x, groundY - 150 * s, 62 * s, leaf);
    circle(ctx, x - 48 * s, groundY - 112 * s, 42 * s, leaf2);
    circle(ctx, x + 48 * s, groundY - 112 * s, 42 * s, leaf2);
    circle(ctx, x, groundY - 196 * s, 40 * s, leaf2);
  }

  function drawHouse(ctx, x, groundY, w, h, wall, roof) {
    ctx.fillStyle = wall;
    rr(ctx, x, groundY - h, w, h, 6); ctx.fill();
    poly(ctx, [[x - w * 0.08, groundY - h], [x + w / 2, groundY - h - h * 0.42], [x + w * 1.08, groundY - h]], roof);
    ctx.fillStyle = '#5b3a1e';
    rr(ctx, x + w * 0.4, groundY - h * 0.62, w * 0.2, h * 0.62, 4); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    rr(ctx, x + w * 0.12, groundY - h * 0.72, w * 0.18, h * 0.3, 4); ctx.fill();
    rr(ctx, x + w * 0.7, groundY - h * 0.72, w * 0.18, h * 0.3, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(91,58,30,0.8)'; ctx.lineWidth = Math.max(2, w * 0.012);
    [0.12, 0.7].forEach(function (fx) {
      ctx.strokeRect(x + w * fx, groundY - h * 0.72, w * 0.18, h * 0.3);
      ctx.beginPath();
      ctx.moveTo(x + w * (fx + 0.09), groundY - h * 0.72);
      ctx.lineTo(x + w * (fx + 0.09), groundY - h * 0.42);
      ctx.stroke();
    });
  }

  /* ======================================================================
     Phase 36 — expanded sets, hospital props, lighting, furniture/props,
     ghost + animal kinds. 100% original simple-shape drawing, pure
     function of (scene, localT) so preview/scrub/render agree.
     ====================================================================== */
  var INDOOR_SETS = ['village-home-interior', 'hospital', 'lab', 'basor-ghar',
    'dawat-table', 'hospital-ward', 'hospital-icu', 'hospital-ot',
    'hospital-emergency', 'hospital-cabin', 'hospital-ticket',
    'hospital-corridor', 'doctor-chamber', 'pharmacy', 'newborn-icu',
    'pathology-lab', 'bor-kone-stage', 'gaye-holud', 'wedding-pandal',
    /* Phase 44 indoor */ 'hospital-reception', 'vaccination-center',
    'school-classroom', 'school-library', 'wedding-hall', 'mehndi-stage',
    'madrasa-classroom', 'office-room', 'police-station'];
  var TUBE_SETS = ['hospital', 'lab', 'school', 'hospital-ward', 'hospital-icu',
    'hospital-ot', 'hospital-emergency', 'hospital-cabin', 'hospital-ticket',
    'hospital-corridor', 'doctor-chamber', 'pharmacy', 'newborn-icu',
    'pathology-lab', 'dawat-table',
    /* Phase 44 tube */ 'hospital-reception', 'vaccination-center',
    'school-classroom', 'school-library', 'office-room', 'police-station'];
  var NEW_SETS36 = ['wedding-pandal', 'bor-kone-stage', 'gaye-holud',
    'basor-ghar', 'decorated-car', 'dawat-table', 'waz-mahfil', 'rooftop',
    'hospital-gate', 'hospital-ward', 'hospital-icu', 'hospital-ot',
    'hospital-emergency', 'hospital-cabin', 'hospital-ticket',
    'hospital-corridor', 'doctor-chamber', 'pharmacy', 'newborn-icu',
    'pathology-lab', 'graveyard', 'crematorium', 'jamuna-bridge',
    'shaheed-minar', 'smriti-soudha', 'ahsan-manzil', 'sundarbans',
    'metro-rail', 'padma-bridge', 'parliament', 'sadarghat', 'sea-beach',
    'tea-garden', 'church', 'buddhist-monastery', 'lau-macha',
    'pigeon-house', 'duck-coop', 'shallow-machine', 'tong-ghar', 'patkhet',
    'tal-gach', 'kashbon', 'shimul-tree', 'pukurghat', 'fishing-pond'];

  /* Lighting: hurricane/candle only when explicitly chosen; tube light in
     hospital/office/school-type sets; hanging bulb in other indoor sets.
     Glow shows at evening/night. Exported for worker 2 / UI honesty. */
  function lightingFor(scene) {
    if (!scene) return 'none';
    if (scene.lighting === 'hurricane' || scene.lighting === 'candle') return scene.lighting;
    if (scene.lighting === 'none') return 'none';
    if (scene.lighting === 'bulb' || scene.lighting === 'tube') return scene.lighting;
    if (TUBE_SETS.indexOf(scene.set) >= 0) return 'tube';
    /* Phase 45: new indoor sets light like rooms (tube in clinic/school/office) */
    var def45 = SET45_BY_ID[scene.set];
    if (def45 && def45.kind === 'in')
      return ['hospital', 'school', 'office', 'market'].indexOf(def45.cat) >= 0
        ? 'tube' : 'bulb';
    if (INDOOR_SETS.indexOf(scene.set) >= 0 || scene.room) return 'bulb';
    return 'none';
  }
  function drawLighting(ctx, W, H, scene, t) {
    var kind = lightingFor(scene);
    if (kind === 'none') return;
    var u = Math.min(W, H) / 720;
    var dark = scene.timeOfDay === 'night' || scene.timeOfDay === 'evening'
      || scene.timeOfDay === 'dawn'; /* Phase 45 */
    var cx = W * 0.5;
    if (kind === 'tube') {
      ctx.fillStyle = '#94a3b8';
      rr(ctx, cx - W * 0.16, H * 0.025, W * 0.32, H * 0.016, 6 * u); ctx.fill();
      ctx.fillStyle = dark ? '#fef9c3' : '#f1f5f9';
      rr(ctx, cx - W * 0.145, H * 0.03, W * 0.29, H * 0.011, 5 * u); ctx.fill();
      if (dark) {
        var g = ctx.createRadialGradient(cx, H * 0.05, 10 * u, cx, H * 0.05, W * 0.75);
        g.addColorStop(0, 'rgba(224,242,254,0.34)');
        g.addColorStop(1, 'rgba(224,242,254,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
    } else if (kind === 'bulb') {
      var sway = Math.sin(t * 0.9) * 6 * u;
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3.5 * u;
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx + sway, H * 0.085); ctx.stroke();
      circle(ctx, cx + sway, H * 0.105, 17 * u, dark ? '#fde68a' : '#e2e8f0');
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx + sway - 7 * u, H * 0.078, 14 * u, 9 * u);
      if (dark) {
        var g2 = ctx.createRadialGradient(cx + sway, H * 0.11, 8 * u, cx + sway, H * 0.11, W * 0.68);
        g2.addColorStop(0, 'rgba(253,224,71,0.38)');
        g2.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      }
    } else { /* hurricane / candle on a side table spot */
      var lx = W * 0.88, ly = H * 0.84;
      ctx.fillStyle = '#7a4a21';
      rr(ctx, lx - 34 * u, ly - 6 * u, 68 * u, 10 * u, 4 * u); ctx.fill();
      ctx.fillRect(lx - 28 * u, ly + 4 * u, 8 * u, H * 0.07);
      ctx.fillRect(lx + 20 * u, ly + 4 * u, 8 * u, H * 0.07);
      var flick = 1 + Math.sin(t * 11) * 0.12 + Math.sin(t * 23) * 0.06;
      if (kind === 'hurricane') {
        ctx.fillStyle = '#b91c1c';
        rr(ctx, lx - 16 * u, ly - 16 * u, 32 * u, 12 * u, 4 * u); ctx.fill();
        ctx.fillStyle = 'rgba(254,243,199,0.85)';
        rr(ctx, lx - 13 * u, ly - 58 * u, 26 * u, 44 * u, 9 * u); ctx.fill();
        ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 4 * u;
        rr(ctx, lx - 13 * u, ly - 58 * u, 26 * u, 44 * u, 9 * u); ctx.stroke();
        ctx.beginPath(); ctx.arc(lx, ly - 58 * u, 15 * u, Math.PI, 0); ctx.stroke();
      } else {
        ctx.fillStyle = '#f8fafc';
        rr(ctx, lx - 10 * u, ly - 42 * u, 20 * u, 38 * u, 4 * u); ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(lx - 10 * u, ly - 42 * u, 20 * u, 8 * u);
      }
      ellipse(ctx, lx, ly - (kind === 'hurricane' ? 36 : 54) * u,
        8 * u * flick, 15 * u * flick, '#f59e0b');
      ellipse(ctx, lx, ly - (kind === 'hurricane' ? 33 : 51) * u,
        4 * u, 8 * u * flick, '#fef08a');
      var g3 = ctx.createRadialGradient(lx, ly - 40 * u, 6 * u, lx, ly - 40 * u, W * 0.55);
      g3.addColorStop(0, 'rgba(251,191,36,' + (dark ? 0.42 : 0.2) + ')');
      g3.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = g3; ctx.fillRect(0, 0, W, H);
    }
  }

  /* ----- small shared pieces for the new sets ----- */
  function signBoard(ctx, x, y, w, h, text, bg, fg, u) {
    ctx.fillStyle = bg || '#14532d';
    rr(ctx, x, y, w, h, 8 * u); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.5 * u;
    rr(ctx, x + 4 * u, y + 4 * u, w - 8 * u, h - 8 * u, 6 * u); ctx.stroke();
    ctx.fillStyle = fg || '#ffffff';
    ctx.font = '700 ' + Math.round(h * 0.52) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 1);
  }
  function indoorBase(ctx, W, H, dark, wallTop, wallBot, floorC) {
    var groundY = H * 0.84;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, dark ? shade(wallTop, 0.45) : wallTop);
    g.addColorStop(1, dark ? shade(wallBot, 0.45) : wallBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = dark ? shade(floorC, 0.55) : floorC;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = 2;
    for (var i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(0, groundY + (H - groundY) * i / 5);
      ctx.lineTo(W, groundY + (H - groundY) * i / 5); ctx.stroke();
    }
    return groundY;
  }
  function outdoorBase(ctx, W, H, scene, groundC) {
    drawSky(ctx, W, H, scene.timeOfDay, scene.index + 5);
    var groundY = H * 0.84;
    ctx.fillStyle = scene.timeOfDay === 'night' ? shade(groundC, 0.45) : groundC;
    ctx.fillRect(0, groundY, W, H - groundY);
    return groundY;
  }
  function garland(ctx, x1, y1, x2, y2, sag, u, seed) {
    var cols = ['#f59e0b', '#db2777', '#facc15', '#ffffff', '#fb923c'];
    var n = 16;
    ctx.strokeStyle = 'rgba(22,101,52,0.8)'; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2); ctx.stroke();
    for (var i = 0; i <= n; i++) {
      var f = i / n;
      var px = (1 - f) * (1 - f) * x1 + 2 * (1 - f) * f * (x1 + x2) / 2 + f * f * x2;
      var py = (1 - f) * (1 - f) * y1 + 2 * (1 - f) * f * (Math.max(y1, y2) + sag) + f * f * y2;
      circle(ctx, px, py + 5 * u, 7 * u, cols[(i + (seed || 0)) % cols.length]);
      circle(ctx, px, py + 5 * u, 3 * u, '#fef08a');
    }
  }
  function fairyLights(ctx, W, y, u, t) {
    var cols = ['#facc15', '#f472b6', '#38bdf8', '#4ade80'];
    for (var row = 0; row < 2; row++) {
      var yy = y + row * 34 * u;
      ctx.strokeStyle = 'rgba(51,65,85,0.7)'; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.moveTo(0, yy);
      ctx.quadraticCurveTo(W / 2, yy + 44 * u, W, yy); ctx.stroke();
      for (var i = 0; i <= 14; i++) {
        var f = i / 14;
        var px = f * W;
        var py = (1 - f) * (1 - f) * yy + 2 * (1 - f) * f * (yy + 44 * u) + f * f * yy;
        var tw = 0.65 + 0.35 * Math.sin(t * 4 + i * 1.7 + row * 2);
        ctx.globalAlpha = tw;
        circle(ctx, px, py + 8 * u, 6 * u, cols[i % 4]);
        ctx.globalAlpha = 1;
      }
    }
  }

  /* ----- hospital props (drawn inside the relevant sets) ----- */
  function drawMonitor(ctx, x, y, w, u, t) {
    ctx.fillStyle = '#1e293b';
    rr(ctx, x, y, w, w * 0.72, 8 * u); ctx.fill();
    ctx.fillStyle = '#052e16';
    rr(ctx, x + 6 * u, y + 6 * u, w - 12 * u, w * 0.72 - 12 * u, 5 * u); ctx.fill();
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3.5 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    var baseY = y + w * 0.42, amp = w * 0.2;
    for (var i = 0; i <= 40; i++) {
      var f = i / 40;
      var ph = (f * 3 + t * 0.9) % 1;
      var v = ph < 0.12 ? Math.sin(ph / 0.12 * Math.PI) * 0.25
        : ph < 0.2 ? -0.35 : ph < 0.3 ? 1 : ph < 0.42 ? -0.25
        : ph < 0.62 ? Math.sin((ph - 0.42) / 0.2 * Math.PI) * 0.3 : 0;
      var px = x + 10 * u + f * (w - 20 * u);
      var py = baseY - v * amp;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 ' + Math.round(17 * u) + 'px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('♥ 72', x + 12 * u, y + w * 0.62);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + w * 0.42, y + w * 0.72, w * 0.16, 12 * u);
  }
  function drawSaline(ctx, x, groundY, hgt, u, t) {
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, groundY - hgt); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 18 * u, groundY); ctx.lineTo(x + 18 * u, groundY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 16 * u, groundY - hgt); ctx.lineTo(x + 16 * u, groundY - hgt); ctx.stroke();
    ctx.fillStyle = 'rgba(186,230,253,0.95)';
    rr(ctx, x + 4 * u, groundY - hgt + 4 * u, 24 * u, 52 * u, 9 * u); ctx.fill();
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.5 * u;
    rr(ctx, x + 4 * u, groundY - hgt + 4 * u, 24 * u, 52 * u, 9 * u); ctx.stroke();
    ctx.strokeStyle = 'rgba(100,116,139,0.8)'; ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.moveTo(x + 16 * u, groundY - hgt + 56 * u);
    ctx.quadraticCurveTo(x + 30 * u, groundY - hgt * 0.55, x + 52 * u, groundY - hgt * 0.38);
    ctx.stroke();
    var dropF = (t * 0.7) % 1;
    circle(ctx, x + 16 * u, groundY - hgt + 62 * u + dropF * 26 * u, 3.5 * u, '#38bdf8');
  }
  function drawOxygen(ctx, x, groundY, u) {
    ctx.fillStyle = '#0e7490';
    rr(ctx, x, groundY - 120 * u, 34 * u, 120 * u, 14 * u); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x, groundY - 96 * u, 34 * u, 16 * u);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 12 * u, groundY - 134 * u, 10 * u, 16 * u);
    circle(ctx, x + 17 * u, groundY - 140 * u, 10 * u, '#94a3b8');
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + Math.round(15 * u) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('O₂', x + 17 * u, groundY - 58 * u);
  }
  function drawVentilator(ctx, x, groundY, u, t) {
    ctx.fillStyle = '#e2e8f0';
    rr(ctx, x, groundY - 128 * u, 76 * u, 104 * u, 10 * u); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3 * u;
    rr(ctx, x, groundY - 128 * u, 76 * u, 104 * u, 10 * u); ctx.stroke();
    drawMonitor(ctx, x + 8 * u, groundY - 122 * u, 60 * u, u * 0.8, t);
    var bellows = 10 * u + Math.sin(t * 2.2) * 6 * u;
    ctx.fillStyle = '#bae6fd';
    rr(ctx, x + 14 * u, groundY - 52 * u, 48 * u, bellows + 14 * u, 6 * u); ctx.fill();
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 76 * u, groundY - 96 * u);
    ctx.quadraticCurveTo(x + 118 * u, groundY - 110 * u, x + 132 * u, groundY - 74 * u);
    ctx.stroke();
    circle(ctx, x + 16 * u, groundY - 10 * u, 9 * u, '#334155');
    circle(ctx, x + 60 * u, groundY - 10 * u, 9 * u, '#334155');
  }
  function drawWheelchair(ctx, x, groundY, u) {
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, groundY - 42 * u, 40 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3 * u;
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * 38 * u, groundY - 42 * u - Math.sin(a) * 38 * u);
      ctx.lineTo(x + Math.cos(a) * 38 * u, groundY - 42 * u + Math.sin(a) * 38 * u);
      ctx.stroke();
    }
    circle(ctx, x + 62 * u, groundY - 14 * u, 13 * u, '#334155');
    ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 9 * u;
    ctx.beginPath(); ctx.moveTo(x - 6 * u, groundY - 96 * u); ctx.lineTo(x + 52 * u, groundY - 96 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 14 * u, groundY - 96 * u); ctx.lineTo(x - 20 * u, groundY - 168 * u); ctx.stroke();
    ctx.fillStyle = '#0f766e';
    rr(ctx, x - 30 * u, groundY - 172 * u, 16 * u, 78 * u, 7 * u); ctx.fill();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(x + 52 * u, groundY - 96 * u); ctx.lineTo(x + 66 * u, groundY - 34 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 58 * u, groundY - 34 * u); ctx.lineTo(x + 84 * u, groundY - 34 * u); ctx.stroke();
  }
  function drawStretcher(ctx, x, groundY, w, u) {
    ctx.fillStyle = '#f8fafc';
    rr(ctx, x, groundY - 92 * u, w, 22 * u, 9 * u); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    rr(ctx, x, groundY - 92 * u, w, 11 * u, 6 * u); ctx.fill();
    ctx.fillStyle = '#ffffff';
    rr(ctx, x + 8 * u, groundY - 108 * u, 44 * u, 18 * u, 8 * u); ctx.fill();
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 18 * u, groundY - 70 * u); ctx.lineTo(x + w - 30 * u, groundY - 18 * u);
    ctx.moveTo(x + w - 18 * u, groundY - 70 * u); ctx.lineTo(x + 30 * u, groundY - 18 * u);
    ctx.stroke();
    circle(ctx, x + 34 * u, groundY - 12 * u, 11 * u, '#334155');
    circle(ctx, x + w - 34 * u, groundY - 12 * u, 11 * u, '#334155');
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(x + w, groundY - 88 * u); ctx.lineTo(x + w + 26 * u, groundY - 88 * u); ctx.stroke();
  }
  function drawBedCurtain(ctx, x, y, w, h, u) {
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
    for (var i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#99f6e4' : '#5eead4';
      var fx = x + w * i / 7;
      poly(ctx, [[fx, y], [fx + w / 7, y], [fx + w / 7 - 4 * u, y + h], [fx + 4 * u, y + h]], ctx.fillStyle);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x, y + h - 14 * u, w, 8 * u);
  }
  function drawOTLight(ctx, cx, y, u, t) {
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx - 56 * u, y + 34 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 56 * u, y + 34 * u); ctx.stroke();
    [-56, 56].forEach(function (dx) {
      ellipse(ctx, cx + dx * u, y + 44 * u, 44 * u, 17 * u, '#e2e8f0');
      ellipse(ctx, cx + dx * u, y + 48 * u, 36 * u, 12 * u, '#fef9c3');
      [-22, 0, 22].forEach(function (ox) {
        circle(ctx, cx + (dx + ox) * u, y + 48 * u, 7 * u, '#fde047');
      });
    });
    var g = ctx.createRadialGradient(cx, y + 50 * u, 10 * u, cx, y + 50 * u, 340 * u);
    g.addColorStop(0, 'rgba(254,249,195,0.4)');
    g.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 340 * u, y, 680 * u, 420 * u);
  }
  function drawMedShelf(ctx, x, y, w, u, rows) {
    var cols = ['#f59e0b', '#db2777', '#0d9488', '#7c3aed', '#dc2626', '#2563eb', '#16a34a'];
    for (var r2 = 0; r2 < (rows || 3); r2++) {
      var sy = y + r2 * 62 * u;
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(x, sy + 44 * u, w, 7 * u);
      var n = Math.max(4, Math.floor(w / (34 * u)));
      for (var i = 0; i < n; i++) {
        var bx = x + 6 * u + i * (w - 12 * u) / n;
        ctx.fillStyle = cols[(i + r2 * 3) % cols.length];
        rr(ctx, bx, sy + 6 * u, 22 * u, 38 * u, 5 * u); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(bx + 3 * u, sy + 18 * u, 16 * u, 13 * u);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx + 6 * u, sy, 10 * u, 8 * u);
      }
    }
  }
  function drawHospBed(ctx, x, groundY, w, u, sheet) {
    ctx.fillStyle = '#94a3b8';
    rr(ctx, x, groundY - 118 * u, 12 * u, 118 * u, 5 * u); ctx.fill();
    rr(ctx, x + w - 12 * u, groundY - 96 * u, 12 * u, 96 * u, 5 * u); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    rr(ctx, x, groundY - 84 * u, w, 30 * u, 9 * u); ctx.fill();
    ctx.fillStyle = sheet || '#7dd3fc';
    rr(ctx, x + w * 0.3, groundY - 84 * u, w * 0.7, 30 * u, 9 * u); ctx.fill();
    ctx.fillStyle = '#ffffff';
    rr(ctx, x + 14 * u, groundY - 100 * u, w * 0.24, 22 * u, 9 * u); ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 16 * u, groundY - 54 * u, 9 * u, 44 * u);
    ctx.fillRect(x + w - 25 * u, groundY - 54 * u, 9 * u, 44 * u);
    circle(ctx, x + 20 * u, groundY - 8 * u, 9 * u, '#334155');
    circle(ctx, x + w - 20 * u, groundY - 8 * u, 9 * u, '#334155');
  }

  /* ----- Phase 36 sets ----- */
  function drawSet36(ctx, W, H, scene, t) {
    var set = scene.set, dark = scene.timeOfDay === 'night';
    var u = Math.min(W, H) / 720;
    var groundY = H * 0.84;

    /* ---------- wedding family ---------- */
    if (set === 'wedding-pandal' || set === 'bor-kone-stage' || set === 'gaye-holud') {
      var holud = set === 'gaye-holud';
      groundY = indoorBase(ctx, W, H, dark,
        holud ? '#fef9c3' : '#fdf2f8', holud ? '#fde68a' : '#fbcfe8',
        holud ? '#d97706' : '#9d174d');
      /* draped backdrop curtains */
      var drapeCols = holud ? ['#f59e0b', '#16a34a', '#facc15'] : ['#db2777', '#f59e0b', '#7c3aed'];
      for (var di = 0; di < 9; di++) {
        ctx.fillStyle = drapeCols[di % 3];
        ctx.globalAlpha = dark ? 0.55 : 0.85;
        poly(ctx, [[W * di / 9, 0], [W * (di + 1) / 9, 0],
          [W * (di + 0.5) / 9, H * 0.3]], ctx.fillStyle);
      }
      ctx.globalAlpha = 1;
      garland(ctx, W * 0.04, H * 0.16, W * 0.5, H * 0.1, 60 * u, u, 0);
      garland(ctx, W * 0.5, H * 0.1, W * 0.96, H * 0.16, 60 * u, u, 2);
      fairyLights(ctx, W, H * 0.05, u, t);
      if (set === 'bor-kone-stage') {
        /* raised stage + two ornate chairs + arch */
        ctx.fillStyle = '#7c2d12';
        rr(ctx, W * 0.14, groundY - H * 0.07, W * 0.72, H * 0.07, 8 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        rr(ctx, W * 0.14, groundY - H * 0.085, W * 0.72, H * 0.02, 6 * u); ctx.fill();
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 9 * u;
        ctx.beginPath();
        ctx.arc(W * 0.5, groundY - H * 0.085, W * 0.3, Math.PI, 0); ctx.stroke();
        for (var ai = 0; ai <= 12; ai++) {
          var aa = Math.PI + ai / 12 * Math.PI;
          circle(ctx, W * 0.5 + Math.cos(aa) * W * 0.3,
            groundY - H * 0.085 + Math.sin(aa) * W * 0.3, 11 * u,
            ['#f472b6', '#facc15', '#ffffff'][ai % 3]);
        }
        [0.36, 0.64].forEach(function (fx) {
          var chx = W * fx, chy = groundY - H * 0.085;
          ctx.fillStyle = '#b45309';
          rr(ctx, chx - 52 * u, chy - 150 * u, 104 * u, 150 * u, 26 * u); ctx.fill();
          ctx.fillStyle = '#dc2626';
          rr(ctx, chx - 40 * u, chy - 136 * u, 80 * u, 96 * u, 20 * u); ctx.fill();
          circle(ctx, chx, chy - 158 * u, 15 * u, '#facc15');
          ctx.fillStyle = '#991b1b';
          rr(ctx, chx - 56 * u, chy - 44 * u, 112 * u, 26 * u, 10 * u); ctx.fill();
        });
        signBoard(ctx, W * 0.36, H * 0.2, W * 0.28, H * 0.055, 'শুভ বিবাহ', '#9d174d', '#fef08a', u);
      } else if (holud) {
        /* low platform, holud bowls, banana leaves, dhol */
        ctx.fillStyle = '#fef3c7';
        rr(ctx, W * 0.2, groundY - H * 0.055, W * 0.6, H * 0.055, 8 * u); ctx.fill();
        ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 6 * u;
        for (var bi = 0; bi < 5; bi++) {
          var bx = W * (0.08 + bi * 0.21);
          ctx.beginPath(); ctx.moveTo(bx, groundY);
          ctx.quadraticCurveTo(bx + 30 * u, groundY - H * 0.3, bx + 78 * u, groundY - H * 0.34);
          ctx.stroke();
          ctx.save();
          ctx.translate(bx + 84 * u, groundY - H * 0.35);
          ctx.rotate(-0.5);
          ellipse(ctx, 0, 0, 52 * u, 15 * u, '#22c55e');
          ctx.restore();
        }
        [0.3, 0.5, 0.7].forEach(function (fx, i) {
          ellipse(ctx, W * fx, groundY - H * 0.075, 34 * u, 13 * u, '#b45309');
          ellipse(ctx, W * fx, groundY - H * 0.085, 27 * u, 10 * u,
            ['#facc15', '#db2777', '#16a34a'][i]);
        });
        ellipse(ctx, W * 0.88, groundY - 44 * u, 34 * u, 44 * u, '#92400e');
        ellipse(ctx, W * 0.88, groundY - 44 * u, 34 * u, 44 * u, 'rgba(0,0,0,0)');
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.ellipse(W * 0.88, groundY - 44 * u, 26 * u, 36 * u, 0, 0, Math.PI * 2); ctx.stroke();
        signBoard(ctx, W * 0.37, H * 0.2, W * 0.26, H * 0.055, 'গায়ে হলুদ', '#b45309', '#ffffff', u);
      } else {
        /* pandal: pillars, guest chairs rows, gate arch */
        [0.06, 0.94].forEach(function (fx) {
          ctx.fillStyle = '#db2777';
          ctx.fillRect(W * fx - 13 * u, H * 0.12, 26 * u, groundY - H * 0.12);
          ctx.fillStyle = '#facc15';
          for (var pi = 0; pi < 6; pi++)
            ctx.fillRect(W * fx - 13 * u, H * (0.16 + pi * 0.11), 26 * u, 9 * u);
        });
        for (var ri = 0; ri < 2; ri++) {
          for (var ci = 0; ci < 4; ci++) {
            var gx = W * (0.1 + ci * 0.09 + ri * 0.52), gy = groundY - ri * 6 * u;
            ctx.fillStyle = '#f8fafc';
            rr(ctx, gx, gy - 74 * u, 42 * u, 52 * u, 8 * u); ctx.fill();
            ctx.fillStyle = '#db2777';
            ctx.fillRect(gx + 14 * u, gy - 74 * u, 14 * u, 52 * u);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(gx + 4 * u, gy - 22 * u, 7 * u, 22 * u);
            ctx.fillRect(gx + 31 * u, gy - 22 * u, 7 * u, 22 * u);
          }
        }
        signBoard(ctx, W * 0.35, H * 0.19, W * 0.3, H * 0.055, 'বিয়ের অনুষ্ঠান', '#9d174d', '#fef08a', u);
      }
      return groundY;
    }
    if (set === 'basor-ghar') {
      groundY = indoorBase(ctx, W, H, dark, '#fdf2f8', '#fbcfe8', '#9d174d');
      ctx.fillStyle = dark ? '#581c87' : '#f9a8d4';
      rr(ctx, W * 0.06, H * 0.08, W * 0.24, H * 0.3, 10 * u); ctx.fill();
      ctx.strokeStyle = '#9d174d'; ctx.lineWidth = 6 * u;
      rr(ctx, W * 0.06, H * 0.08, W * 0.24, H * 0.3, 10 * u); ctx.stroke();
      circle(ctx, W * 0.23, H * 0.17, 17 * u, '#f5eeda');
      garland(ctx, W * 0.03, H * 0.14, W * 0.5, H * 0.07, 54 * u, u, 1);
      garland(ctx, W * 0.5, H * 0.07, W * 0.97, H * 0.14, 54 * u, u, 3);
      fairyLights(ctx, W, H * 0.04, u, t);
      /* flower bed */
      var bedX = W * 0.16, bedW = W * 0.68;
      ctx.fillStyle = '#7c2d12';
      rr(ctx, bedX - 14 * u, groundY - H * 0.3, 22 * u, H * 0.3, 8 * u); ctx.fill();
      rr(ctx, bedX + bedW - 8 * u, groundY - H * 0.24, 22 * u, H * 0.24, 8 * u); ctx.fill();
      ctx.fillStyle = '#fff1f2';
      rr(ctx, bedX, groundY - H * 0.13, bedW, H * 0.13, 12 * u); ctx.fill();
      ctx.fillStyle = '#fda4af';
      rr(ctx, bedX + bedW * 0.32, groundY - H * 0.13, bedW * 0.68, H * 0.13, 12 * u); ctx.fill();
      ctx.fillStyle = '#ffffff';
      rr(ctx, bedX + 18 * u, groundY - H * 0.17, bedW * 0.22, H * 0.055, 14 * u); ctx.fill();
      rr(ctx, bedX + bedW * 0.28, groundY - H * 0.17, bedW * 0.22, H * 0.055, 14 * u); ctx.fill();
      var pr = rng(77);
      for (var fi = 0; fi < 46; fi++) {
        circle(ctx, bedX + pr() * bedW, groundY - H * 0.125 + pr() * H * 0.1,
          6 * u, ['#e11d48', '#f472b6', '#facc15', '#ffffff'][fi % 4]);
      }
      /* hanging flower strings */
      for (var si = 0; si < 7; si++) {
        var sx2 = W * (0.2 + si * 0.1);
        ctx.strokeStyle = 'rgba(22,101,52,0.7)'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath(); ctx.moveTo(sx2, H * 0.1); ctx.lineTo(sx2, H * 0.34); ctx.stroke();
        for (var sj = 0; sj < 5; sj++)
          circle(ctx, sx2, H * (0.14 + sj * 0.05), 7 * u, sj % 2 ? '#f472b6' : '#facc15');
      }
      return groundY;
    }
    if (set === 'decorated-car') {
      groundY = outdoorBase(ctx, W, H, scene, '#94a3b8');
      ctx.fillStyle = dark ? '#1e293b' : '#334155';
      ctx.fillRect(0, groundY + H * 0.03, W, H - groundY);
      ctx.fillStyle = '#facc15';
      for (var dx = 0; dx < W; dx += W * 0.13) ctx.fillRect(dx, H * 0.95, W * 0.065, 6 * u);
      drawHouse(ctx, W * 0.04, groundY + H * 0.01, W * 0.26, H * 0.26,
        dark ? '#8a6d4f' : '#fdf3d8', '#c2410c');
      drawTree(ctx, W * 0.93, groundY + H * 0.02, u, dark);
      /* decorated car */
      var carX = W * 0.3, carW = W * 0.52, carY = groundY + H * 0.045;
      ctx.fillStyle = '#f8fafc';
      rr(ctx, carX, carY - 92 * u, carW, 74 * u, 26 * u); ctx.fill();
      poly(ctx, [[carX + carW * 0.18, carY - 88 * u], [carX + carW * 0.3, carY - 152 * u],
        [carX + carW * 0.68, carY - 152 * u], [carX + carW * 0.82, carY - 88 * u]], '#f1f5f9');
      ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
      rr(ctx, carX + carW * 0.33, carY - 144 * u, carW * 0.15, 48 * u, 8 * u); ctx.fill();
      rr(ctx, carX + carW * 0.52, carY - 144 * u, carW * 0.15, 48 * u, 8 * u); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3 * u;
      rr(ctx, carX + carW * 0.3, carY - 84 * u, carW * 0.2, 62 * u, 8 * u); ctx.stroke();
      rr(ctx, carX + carW * 0.52, carY - 84 * u, carW * 0.2, 62 * u, 8 * u); ctx.stroke();
      circle(ctx, carX + carW * 0.95, carY - 62 * u, 13 * u, '#fde047');
      circle(ctx, carX + carW * 0.05, carY - 62 * u, 11 * u, '#ef4444');
      [0.2, 0.8].forEach(function (fx) {
        circle(ctx, carX + carW * fx, carY - 16 * u, 34 * u, '#1e293b');
        circle(ctx, carX + carW * fx, carY - 16 * u, 16 * u, '#cbd5e1');
      });
      garland(ctx, carX + 8 * u, carY - 96 * u, carX + carW - 8 * u, carY - 96 * u, 44 * u, u, 0);
      garland(ctx, carX + carW * 0.3, carY - 154 * u, carX + carW * 0.7, carY - 154 * u, 26 * u, u, 2);
      circle(ctx, carX + carW * 0.5, carY - 168 * u, 20 * u, '#e11d48');
      circle(ctx, carX + carW * 0.5, carY - 168 * u, 10 * u, '#fda4af');
      signBoard(ctx, carX + carW * 0.36, carY - 58 * u, carW * 0.28, 30 * u, 'শুভ বিবাহ', '#9d174d', '#ffffff', u);
      return groundY + H * 0.03;
    }
    if (set === 'dawat-table') {
      groundY = indoorBase(ctx, W, H, dark, '#fff7ed', '#ffedd5', '#b07a45');
      signBoard(ctx, W * 0.38, H * 0.09, W * 0.24, H * 0.055, 'দাওয়াত', '#9a3412', '#ffffff', u);
      garland(ctx, W * 0.05, H * 0.2, W * 0.95, H * 0.2, 46 * u, u, 1);
      /* side serving table with big pots */
      ctx.fillStyle = '#7a4a21';
      rr(ctx, W * 0.03, groundY - H * 0.16, W * 0.2, H * 0.16, 6 * u); ctx.fill();
      [0.075, 0.155].forEach(function (fx) {
        ellipse(ctx, W * fx, groundY - H * 0.185, 34 * u, 24 * u, '#94a3b8');
        ellipse(ctx, W * fx, groundY - H * 0.2, 30 * u, 10 * u, '#cbd5e1');
        circle(ctx, W * fx, groundY - H * 0.215, 7 * u, '#475569');
      });
      /* main dining table drawn by furniture layer too; base table here */
      ctx.fillStyle = '#ffffff';
      rr(ctx, W * 0.26, groundY - H * 0.14, W * 0.52, H * 0.14, 8 * u); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(W * 0.26, groundY - H * 0.14, W * 0.52, H * 0.025);
      return groundY;
    }
    if (set === 'waz-mahfil') {
      groundY = outdoorBase(ctx, W, H, scene.timeOfDay === 'day' ? scene
        : Object.assign({}, scene, { timeOfDay: 'night' }), '#14532d');
      /* stage with backdrop banner */
      ctx.fillStyle = '#065f46';
      rr(ctx, W * 0.16, H * 0.1, W * 0.68, H * 0.34, 10 * u); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5 * u;
      rr(ctx, W * 0.16, H * 0.1, W * 0.68, H * 0.34, 10 * u); ctx.stroke();
      signBoard(ctx, W * 0.3, H * 0.15, W * 0.4, H * 0.075, 'ওয়াজ মাহফিল', '#022c22', '#fde68a', u);
      ctx.fillStyle = '#fef08a';
      ctx.font = '600 ' + Math.round(24 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('সকলকে আমন্ত্রণ', W * 0.5, H * 0.27);
      /* minaret silhouettes on banner */
      [0.24, 0.76].forEach(function (fx) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(W * fx - 9 * u, H * 0.2, 18 * u, H * 0.2);
        poly(ctx, [[W * fx - 14 * u, H * 0.2], [W * fx, H * 0.13], [W * fx + 14 * u, H * 0.2]], '#0d9488');
      });
      ctx.fillStyle = '#7c2d12';
      rr(ctx, W * 0.12, groundY - H * 0.06, W * 0.76, H * 0.06, 6 * u); ctx.fill();
      /* speaker stacks + mic stand + hanging bulbs */
      [0.05, 0.9].forEach(function (fx) {
        ctx.fillStyle = '#1e293b';
        rr(ctx, W * fx, groundY - H * 0.34, W * 0.055, H * 0.34, 6 * u); ctx.fill();
        for (var spi = 0; spi < 3; spi++) {
          circle(ctx, W * (fx + 0.0275), groundY - H * (0.09 + spi * 0.11), 17 * u, '#334155');
          circle(ctx, W * (fx + 0.0275), groundY - H * (0.09 + spi * 0.11), 8 * u, '#64748b');
        }
      });
      fairyLights(ctx, W, H * 0.04, u, t);
      /* audience mat rows hint */
      ctx.fillStyle = '#0f766e';
      rr(ctx, W * 0.06, H * 0.92, W * 0.88, H * 0.05, 8 * u); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3 * u;
      for (var mi = 1; mi < 8; mi++) {
        ctx.beginPath(); ctx.moveTo(W * (0.06 + mi * 0.11), H * 0.92);
        ctx.lineTo(W * (0.06 + mi * 0.11), H * 0.97); ctx.stroke();
      }
      return groundY;
    }
    if (set === 'rooftop') {
      groundY = outdoorBase(ctx, W, H, scene, '#b45309');
      /* distant skyline */
      var cols = ['#cbd5e1', '#fca5a5', '#fcd34d', '#93c5fd'];
      var r = rng(19), bx = 0;
      for (var bi = 0; bx < W; bi++) {
        var bw = W * (0.12 + r() * 0.1), bh = H * (0.18 + r() * 0.2);
        ctx.fillStyle = dark ? '#1e293b' : cols[bi % 4];
        ctx.fillRect(bx, groundY - bh, bw, bh);
        ctx.fillStyle = dark ? '#fde68a' : 'rgba(255,255,255,0.8)';
        for (var wy = groundY - bh + 14 * u; wy < groundY - 20 * u; wy += 30 * u)
          for (var wx = bx + 10 * u; wx < bx + bw - 16 * u; wx += 26 * u)
            if (!dark || r() > 0.5) ctx.fillRect(wx, wy, 13 * u, 16 * u);
        bx += bw + W * 0.01;
      }
      /* roof floor + railing */
      ctx.fillStyle = dark ? '#7c4a2d' : '#d97706';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(0, groundY - H * 0.09); ctx.lineTo(W, groundY - H * 0.09); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, groundY - H * 0.045); ctx.lineTo(W, groundY - H * 0.045); ctx.stroke();
      for (var rpi = 0; rpi <= 16; rpi++) {
        ctx.beginPath(); ctx.moveTo(W * rpi / 16, groundY - H * 0.09);
        ctx.lineTo(W * rpi / 16, groundY); ctx.stroke();
      }
      /* water tank + stair room + plant pots + clothes line */
      ctx.fillStyle = '#1e293b';
      rr(ctx, W * 0.04, groundY - H * 0.3, W * 0.13, H * 0.21, 12 * u); ctx.fill();
      ellipse(ctx, W * 0.105, groundY - H * 0.3, W * 0.065, 14 * u, '#334155');
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.06, groundY - H * 0.09); ctx.lineTo(W * 0.06, groundY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.15, groundY - H * 0.09); ctx.lineTo(W * 0.15, groundY); ctx.stroke();
      ctx.fillStyle = dark ? '#8a6d4f' : '#fdf3d8';
      rr(ctx, W * 0.82, groundY - H * 0.26, W * 0.15, H * 0.26, 6 * u); ctx.fill();
      poly(ctx, [[W * 0.81, groundY - H * 0.26], [W * 0.895, groundY - H * 0.33], [W * 0.98, groundY - H * 0.26]], '#c2410c');
      ctx.fillStyle = '#5b3a1e';
      rr(ctx, W * 0.87, groundY - H * 0.17, W * 0.05, H * 0.17, 4 * u); ctx.fill();
      [0.3, 0.42, 0.66].forEach(function (fx, i) {
        poly(ctx, [[W * fx - 20 * u, groundY], [W * fx + 20 * u, groundY],
          [W * fx + 14 * u, groundY - 34 * u], [W * fx - 14 * u, groundY - 34 * u]], '#b45309');
        circle(ctx, W * fx, groundY - 56 * u, 24 * u, '#22c55e');
        circle(ctx, W * fx - 16 * u, groundY - 44 * u, 15 * u, '#16a34a');
        circle(ctx, W * fx + 8 * u, groundY - 66 * u, 6 * u, ['#f472b6', '#facc15', '#fb923c'][i]);
      });
      ctx.strokeStyle = 'rgba(51,65,85,0.8)'; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.2, H * 0.3); ctx.lineTo(W * 0.8, H * 0.26); ctx.stroke();
      [['#38bdf8', 0.3], ['#f472b6', 0.46], ['#facc15', 0.62]].forEach(function (c) {
        var sway = Math.sin(t * 1.8 + c[1] * 9) * 5 * u;
        ctx.fillStyle = c[0];
        poly(ctx, [[W * c[1], H * 0.29], [W * c[1] + 52 * u, H * 0.285],
          [W * c[1] + 52 * u + sway, H * 0.39], [W * c[1] + sway, H * 0.395]], c[0]);
      });
      return groundY;
    }

    /* ---------- hospital family ---------- */
    if (set.indexOf('hospital-') === 0 || set === 'doctor-chamber' ||
        set === 'pharmacy' || set === 'newborn-icu' || set === 'pathology-lab') {
      if (set === 'hospital-gate') {
        groundY = outdoorBase(ctx, W, H, scene, '#94a3b8');
        ctx.fillStyle = dark ? '#334155' : '#e2e8f0';
        rr(ctx, W * 0.18, groundY - H * 0.52, W * 0.64, H * 0.52, 8 * u); ctx.fill();
        ctx.fillStyle = '#0d9488';
        ctx.fillRect(W * 0.18, groundY - H * 0.52, W * 0.64, H * 0.07);
        signBoard(ctx, W * 0.3, groundY - H * 0.62, W * 0.4, H * 0.075, 'হাসপাতাল', '#b91c1c', '#ffffff', u);
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.455, groundY - H * 0.505, W * 0.09, H * 0.075, 8 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(W * 0.488, groundY - H * 0.495, W * 0.024, H * 0.055);
        ctx.fillRect(W * 0.472, groundY - H * 0.478, W * 0.056, H * 0.022);
        ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
        [0.24, 0.34, 0.6, 0.7].forEach(function (fx) {
          rr(ctx, W * fx, groundY - H * 0.4, W * 0.07, H * 0.12, 6 * u); ctx.fill();
          rr(ctx, W * fx, groundY - H * 0.24, W * 0.07, H * 0.12, 6 * u); ctx.fill();
        });
        ctx.fillStyle = '#0f766e';
        rr(ctx, W * 0.44, groundY - H * 0.22, W * 0.12, H * 0.22, 8 * u); ctx.fill();
        /* gate pillars + fence */
        [0.08, 0.88].forEach(function (fx) {
          ctx.fillStyle = '#b91c1c';
          rr(ctx, W * fx, groundY - H * 0.3, W * 0.04, H * 0.3, 6 * u); ctx.fill();
          circle(ctx, W * (fx + 0.02), groundY - H * 0.315, 13 * u, '#facc15');
        });
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.12, groundY - H * 0.2); ctx.lineTo(W * 0.42, groundY - H * 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.58, groundY - H * 0.2); ctx.lineTo(W * 0.88, groundY - H * 0.2); ctx.stroke();
        /* ambulance */
        var ax = W * 0.58, ay = groundY + H * 0.05, aw = W * 0.36;
        ctx.fillStyle = '#f8fafc';
        rr(ctx, ax, ay - 118 * u, aw, 92 * u, 14 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(ax, ay - 66 * u, aw, 18 * u);
        ctx.fillRect(ax + aw * 0.4, ay - 108 * u, 14 * u, 42 * u);
        ctx.fillRect(ax + aw * 0.4 - 14 * u, ay - 94 * u, 42 * u, 14 * u);
        ctx.fillStyle = '#1e293b';
        ctx.font = '700 ' + Math.round(21 * u) + 'px system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('AMBULANCE', ax + 12 * u, ay - 40 * u);
        ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
        rr(ctx, ax + aw * 0.78, ay - 106 * u, aw * 0.17, 40 * u, 7 * u); ctx.fill();
        var blink = Math.sin(t * 7) > 0;
        circle(ctx, ax + aw * 0.5, ay - 128 * u, 12 * u, blink ? '#ef4444' : '#7f1d1d');
        if (blink) circle(ctx, ax + aw * 0.5, ay - 128 * u, 24 * u, 'rgba(239,68,68,0.3)');
        [0.18, 0.82].forEach(function (fx) {
          circle(ctx, ax + aw * fx, ay - 24 * u, 27 * u, '#1e293b');
          circle(ctx, ax + aw * fx, ay - 24 * u, 12 * u, '#cbd5e1');
        });
        drawWheelchair(ctx, W * 0.16, groundY + H * 0.045, u * 0.9);
        return groundY + H * 0.03;
      }
      groundY = indoorBase(ctx, W, H, dark, '#ecfdf5', '#d1fae5', '#cbd5e1');
      ctx.strokeStyle = 'rgba(100,116,139,0.4)'; ctx.lineWidth = 2;
      for (var ti = 1; ti < 8; ti++) {
        ctx.beginPath(); ctx.moveTo(W * ti / 8, groundY); ctx.lineTo(W * ti / 8, H); ctx.stroke();
      }
      var titles = { 'hospital-ward': 'ওয়ার্ড', 'hospital-icu': 'আইসিইউ',
        'hospital-ot': 'অপারেশন থিয়েটার', 'hospital-emergency': 'জরুরি বিভাগ',
        'hospital-cabin': 'কেবিন', 'hospital-ticket': 'টিকিট কাউন্টার',
        'hospital-corridor': 'হাসপাতাল', 'doctor-chamber': 'ডাক্তারের চেম্বার',
        'pharmacy': 'ফার্মেসি', 'newborn-icu': 'নবজাতক আইসিইউ',
        'pathology-lab': 'প্যাথলজি ল্যাব' };
      signBoard(ctx, W * 0.36, H * 0.07, W * 0.28, H * 0.055, titles[set] || 'হাসপাতাল',
        set === 'hospital-emergency' ? '#b91c1c' : '#0f766e', '#ffffff', u);
      if (set === 'hospital-ward') {
        drawHospBed(ctx, W * 0.03, groundY, W * 0.3, u);
        drawHospBed(ctx, W * 0.67, groundY, W * 0.3, u, '#a7f3d0');
        drawBedCurtain(ctx, W * 0.36, H * 0.2, W * 0.28, H * 0.34, u);
        drawSaline(ctx, W * 0.36, groundY, H * 0.36, u, t);
        drawMonitor(ctx, W * 0.05, H * 0.24, W * 0.13, u, t);
        drawOxygen(ctx, W * 0.6, groundY, u * 0.9);
        drawWheelchair(ctx, W * 0.88, groundY + H * 0.02, u * 0.8);
      } else if (set === 'hospital-icu') {
        drawBedCurtain(ctx, W * 0.04, H * 0.16, W * 0.2, H * 0.3, u);
        drawHospBed(ctx, W * 0.3, groundY, W * 0.42, u, '#bae6fd');
        drawMonitor(ctx, W * 0.07, H * 0.3, W * 0.15, u, t);
        drawVentilator(ctx, W * 0.76, groundY, u, t);
        drawSaline(ctx, W * 0.27, groundY, H * 0.38, u, t);
        drawOxygen(ctx, W * 0.9, groundY, u);
      } else if (set === 'hospital-ot') {
        drawOTLight(ctx, W * 0.5, H * 0.13, u, t);
        drawStretcher(ctx, W * 0.3, groundY, W * 0.4, u * 1.15);
        drawMonitor(ctx, W * 0.05, H * 0.3, W * 0.15, u, t);
        drawVentilator(ctx, W * 0.8, groundY, u * 0.95, t);
        drawSaline(ctx, W * 0.24, groundY, H * 0.4, u, t);
        /* instrument tray */
        ctx.fillStyle = '#94a3b8';
        rr(ctx, W * 0.66, groundY - H * 0.17, W * 0.12, 10 * u, 4 * u); ctx.fill();
        ctx.fillRect(W * 0.71, groundY - H * 0.16, 8 * u, H * 0.16);
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4 * u;
        for (var ii = 0; ii < 4; ii++) {
          ctx.beginPath();
          ctx.moveTo(W * (0.68 + ii * 0.028), groundY - H * 0.175);
          ctx.lineTo(W * (0.7 + ii * 0.028), groundY - H * 0.2);
          ctx.stroke();
        }
      } else if (set === 'hospital-emergency') {
        drawStretcher(ctx, W * 0.08, groundY, W * 0.34, u * 1.1);
        drawStretcher(ctx, W * 0.58, groundY, W * 0.34, u * 1.1);
        drawMonitor(ctx, W * 0.42, H * 0.26, W * 0.15, u, t);
        drawSaline(ctx, W * 0.5, groundY, H * 0.38, u, t);
        drawOxygen(ctx, W * 0.03, groundY, u * 0.9);
        drawWheelchair(ctx, W * 0.92, groundY + H * 0.02, u * 0.8);
        ctx.fillStyle = '#dc2626';
        rr(ctx, W * 0.44, H * 0.16, W * 0.12, H * 0.05, 8 * u); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(24 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('জরুরি', W * 0.5, H * 0.187);
      } else if (set === 'hospital-cabin') {
        drawHospBed(ctx, W * 0.08, groundY, W * 0.44, u, '#fbcfe8');
        drawSaline(ctx, W * 0.56, groundY, H * 0.36, u, t);
        drawMonitor(ctx, W * 0.1, H * 0.24, W * 0.13, u, t);
        /* sofa + tv + window */
        ctx.fillStyle = '#7c3aed';
        rr(ctx, W * 0.68, groundY - H * 0.15, W * 0.28, H * 0.15, 14 * u); ctx.fill();
        rr(ctx, W * 0.68, groundY - H * 0.22, W * 0.28, H * 0.09, 14 * u); ctx.fill();
        ctx.fillStyle = '#1e293b';
        rr(ctx, W * 0.72, H * 0.2, W * 0.2, H * 0.14, 8 * u); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        rr(ctx, W * 0.73, H * 0.21, W * 0.18, H * 0.12, 6 * u); ctx.fill();
        circle(ctx, W * 0.87, H * 0.245, 14 * u, '#fde047');
        poly(ctx, [[W * 0.74, H * 0.325], [W * 0.79, H * 0.26], [W * 0.84, H * 0.325]], '#22c55e');
        ctx.fillStyle = dark ? '#141c3d' : '#a8dcf7';
        rr(ctx, W * 0.42, H * 0.18, W * 0.16, H * 0.24, 8 * u); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u;
        rr(ctx, W * 0.42, H * 0.18, W * 0.16, H * 0.24, 8 * u); ctx.stroke();
      } else if (set === 'hospital-ticket') {
        /* counter with glass + queue rope */
        ctx.fillStyle = '#0f766e';
        rr(ctx, W * 0.14, groundY - H * 0.24, W * 0.72, H * 0.24, 8 * u); ctx.fill();
        ctx.fillStyle = 'rgba(186,230,253,0.55)';
        rr(ctx, W * 0.16, groundY - H * 0.52, W * 0.68, H * 0.27, 8 * u); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u;
        rr(ctx, W * 0.16, groundY - H * 0.52, W * 0.68, H * 0.27, 8 * u); ctx.stroke();
        [0.33, 0.5, 0.67].forEach(function (fx) {
          ctx.beginPath(); ctx.moveTo(W * fx, groundY - H * 0.52);
          ctx.lineTo(W * fx, groundY - H * 0.25); ctx.stroke();
          ctx.fillStyle = '#1e293b';
          rr(ctx, W * fx - W * 0.055, groundY - H * 0.34, W * 0.11, H * 0.07, 6 * u); ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.font = '700 ' + Math.round(22 * u) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.round(fx * 100)), W * fx, groundY - H * 0.305);
        });
        signBoard(ctx, W * 0.2, groundY - H * 0.2, W * 0.24, H * 0.05, 'টিকিট ১০ টাকা', '#ffffff', '#0f766e', u);
        ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.08, groundY - H * 0.14);
        ctx.quadraticCurveTo(W * 0.5, groundY - H * 0.06, W * 0.92, groundY - H * 0.14); ctx.stroke();
        [0.08, 0.92].forEach(function (fx) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(W * fx - 5 * u, groundY - H * 0.16, 10 * u, H * 0.16);
          circle(ctx, W * fx, groundY - H * 0.165, 10 * u, '#facc15');
        });
      } else if (set === 'hospital-corridor') {
        /* perspective corridor: doors both sides + vanishing end */
        poly(ctx, [[W * 0.36, H * 0.2], [W * 0.64, H * 0.2], [W * 0.64, groundY], [W * 0.36, groundY]],
          dark ? '#334155' : '#f0fdf4');
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4 * u;
        [[0, H * 0.08, W * 0.36, H * 0.2], [W, H * 0.08, W * 0.64, H * 0.2],
         [0, groundY, W * 0.36, groundY], [W, groundY, W * 0.64, groundY]].forEach(function (l) {
          ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
        });
        ctx.fillStyle = '#0f766e';
        rr(ctx, W * 0.45, H * 0.32, W * 0.1, groundY - H * 0.32, 6 * u); ctx.fill();
        [0.06, 0.2].forEach(function (fx, i) {
          ctx.fillStyle = '#99f6e4';
          poly(ctx, [[W * fx, groundY], [W * fx, groundY - H * (0.42 - i * 0.08)],
            [W * (fx + 0.1), groundY - H * (0.38 - i * 0.07)], [W * (fx + 0.1), groundY]], ctx.fillStyle);
          poly(ctx, [[W * (1 - fx), groundY], [W * (1 - fx), groundY - H * (0.42 - i * 0.08)],
            [W * (0.9 - fx), groundY - H * (0.38 - i * 0.07)], [W * (0.9 - fx), groundY]], ctx.fillStyle);
        });
        drawStretcher(ctx, W * 0.04, groundY + H * 0.03, W * 0.26, u * 0.9);
        drawWheelchair(ctx, W * 0.88, groundY + H * 0.03, u * 0.85);
        signBoard(ctx, W * 0.06, H * 0.14, W * 0.2, H * 0.05, 'ওয়ার্ড →', '#0f766e', '#ffffff', u);
        signBoard(ctx, W * 0.74, H * 0.14, W * 0.2, H * 0.05, '← জরুরি', '#b91c1c', '#ffffff', u);
      } else if (set === 'doctor-chamber') {
        /* desk, chair, x-ray lightbox, eye chart, med shelf */
        ctx.fillStyle = '#1e293b';
        rr(ctx, W * 0.06, H * 0.18, W * 0.2, H * 0.26, 8 * u); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        rr(ctx, W * 0.075, H * 0.195, W * 0.17, H * 0.23, 6 * u); ctx.fill();
        ctx.strokeStyle = 'rgba(71,85,105,0.8)'; ctx.lineWidth = 4 * u;
        for (var xi = 0; xi < 4; xi++) {
          ctx.beginPath();
          ctx.arc(W * 0.16, H * (0.26 + xi * 0.045), W * (0.045 - xi * 0.006), Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(W * 0.16, H * 0.21); ctx.lineTo(W * 0.16, H * 0.41); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.78, H * 0.16, W * 0.16, H * 0.3, 6 * u); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ['E', 'F P', 'T O Z', 'L P E D'].forEach(function (row, i) {
          ctx.font = '700 ' + Math.round((34 - i * 6) * u) + 'px system-ui, sans-serif';
          ctx.fillText(row, W * 0.86, H * (0.21 + i * 0.065));
        });
        drawMedShelf(ctx, W * 0.34, H * 0.17, W * 0.3, u, 2);
        ctx.fillStyle = '#7a4a21';
        rr(ctx, W * 0.3, groundY - H * 0.15, W * 0.44, H * 0.15, 8 * u); ctx.fill();
        ctx.fillStyle = '#92600f';
        ctx.fillRect(W * 0.29, groundY - H * 0.165, W * 0.46, H * 0.02);
        ctx.fillStyle = '#f8fafc';
        rr(ctx, W * 0.56, groundY - H * 0.2, W * 0.12, H * 0.035, 4 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(W * 0.605, groundY - H * 0.197, W * 0.014, H * 0.03);
        ctx.fillRect(W * 0.592, groundY - H * 0.19, W * 0.04, H * 0.014);
        drawHospBed(ctx, W * 0.03, groundY, W * 0.24, u * 0.85, '#e0e7ff');
      } else if (set === 'pharmacy') {
        drawMedShelf(ctx, W * 0.04, H * 0.16, W * 0.42, u, 4);
        drawMedShelf(ctx, W * 0.54, H * 0.16, W * 0.42, u, 4);
        ctx.fillStyle = '#16a34a';
        rr(ctx, W * 0.44, H * 0.15, W * 0.12, H * 0.11, 10 * u); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(W * 0.485, H * 0.165, W * 0.03, H * 0.08);
        ctx.fillRect(W * 0.465, H * 0.19, W * 0.07, H * 0.03);
        ctx.fillStyle = '#14532d';
        rr(ctx, W * 0.2, groundY - H * 0.16, W * 0.6, H * 0.16, 8 * u); ctx.fill();
        ctx.fillStyle = 'rgba(186,230,253,0.6)';
        rr(ctx, W * 0.22, groundY - H * 0.3, W * 0.56, H * 0.13, 8 * u); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 4 * u;
        rr(ctx, W * 0.22, groundY - H * 0.3, W * 0.56, H * 0.13, 8 * u); ctx.stroke();
        for (var mi2 = 0; mi2 < 6; mi2++) {
          ctx.fillStyle = ['#f59e0b', '#db2777', '#0d9488'][mi2 % 3];
          rr(ctx, W * (0.26 + mi2 * 0.085), groundY - H * 0.26, W * 0.05, H * 0.07, 5 * u); ctx.fill();
        }
      } else if (set === 'newborn-icu') {
        [0.08, 0.4, 0.72].forEach(function (fx, i) {
          var ix = W * fx, iy = groundY - H * 0.3;
          ctx.fillStyle = '#e2e8f0';
          rr(ctx, ix, iy + H * 0.16, W * 0.2, H * 0.14, 8 * u); ctx.fill();
          ctx.fillStyle = 'rgba(186,230,253,0.55)';
          rr(ctx, ix + 6 * u, iy, W * 0.2 - 12 * u, H * 0.17, 26 * u); ctx.fill();
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 4 * u;
          rr(ctx, ix + 6 * u, iy, W * 0.2 - 12 * u, H * 0.17, 26 * u); ctx.stroke();
          /* baby inside */
          ellipse(ctx, ix + W * 0.1, iy + H * 0.125, W * 0.055, H * 0.032, '#fbcfe8');
          circle(ctx, ix + W * 0.055, iy + H * 0.105, 17 * u, '#f2c79b');
          ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 4 * u;
          ctx.beginPath(); ctx.arc(ix + W * 0.055, iy + H * 0.095, 15 * u, Math.PI, 0); ctx.stroke();
          circle(ctx, ix + W * 0.05, iy + H * 0.105, 3 * u, '#26221f');
          ctx.fillStyle = '#334155';
          ctx.fillRect(ix + W * 0.03, iy + H * 0.2, W * 0.05, H * 0.045);
          ctx.fillStyle = '#4ade80';
          ctx.font = '700 ' + Math.round(17 * u) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('36.5°', ix + W * 0.055, iy + H * 0.223);
          circle(ctx, ix + W * 0.04, groundY - 8 * u, 9 * u, '#334155');
          circle(ctx, ix + W * 0.16, groundY - 8 * u, 9 * u, '#334155');
          if (i === 1) drawMonitor(ctx, ix + W * 0.05, H * 0.17, W * 0.11, u * 0.85, t);
        });
      } else if (set === 'pathology-lab') {
        /* bench, microscope, test tubes, centrifuge, report board */
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.62, H * 0.16, W * 0.32, H * 0.3, 8 * u); ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4 * u;
        rr(ctx, W * 0.62, H * 0.16, W * 0.32, H * 0.3, 8 * u); ctx.stroke();
        ctx.fillStyle = '#0f766e';
        ctx.font = '700 ' + Math.round(23 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('রক্ত পরীক্ষা', W * 0.65, H * 0.21);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 5 * u;
        for (var li = 0; li < 4; li++) {
          ctx.beginPath();
          ctx.moveTo(W * 0.65, H * (0.27 + li * 0.05));
          ctx.lineTo(W * (0.78 + (li % 2) * 0.08), H * (0.27 + li * 0.05));
          ctx.stroke();
        }
        ctx.fillStyle = '#475569';
        rr(ctx, W * 0.05, groundY - H * 0.18, W * 0.6, H * 0.18, 8 * u); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * 0.04, groundY - H * 0.2, W * 0.62, H * 0.025);
        /* microscope */
        var mx2 = W * 0.16, my2 = groundY - H * 0.2;
        ctx.fillStyle = '#1e293b';
        rr(ctx, mx2 - 36 * u, my2 - 12 * u, 84 * u, 12 * u, 5 * u); ctx.fill();
        ctx.save();
        ctx.translate(mx2, my2 - 70 * u); ctx.rotate(0.5);
        ctx.fillStyle = '#334155';
        rr(ctx, -13 * u, -62 * u, 26 * u, 92 * u, 9 * u); ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-13 * u, 18 * u, 26 * u, 12 * u);
        ctx.restore();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 10 * u;
        ctx.beginPath(); ctx.moveTo(mx2 + 26 * u, my2 - 8 * u);
        ctx.quadraticCurveTo(mx2 + 44 * u, my2 - 70 * u, mx2 + 14 * u, my2 - 104 * u); ctx.stroke();
        /* test tube rack */
        ctx.fillStyle = '#7a4a21';
        rr(ctx, W * 0.32, my2 - 34 * u, W * 0.2, 34 * u, 5 * u); ctx.fill();
        ['#dc2626', '#f59e0b', '#22c55e', '#38bdf8', '#e879f9'].forEach(function (c, i) {
          var tx = W * (0.345 + i * 0.038);
          ctx.fillStyle = 'rgba(226,232,240,0.9)';
          rr(ctx, tx, my2 - 92 * u, 17 * u, 74 * u, 8 * u); ctx.fill();
          ctx.fillStyle = c;
          rr(ctx, tx + 2 * u, my2 - 58 * u, 13 * u, 38 * u, 6 * u); ctx.fill();
        });
        /* centrifuge */
        ctx.fillStyle = '#e2e8f0';
        rr(ctx, W * 0.56, my2 - 66 * u, W * 0.09, 66 * u, 12 * u); ctx.fill();
        ellipse(ctx, W * 0.605, my2 - 66 * u, W * 0.045, 13 * u, '#94a3b8');
        circle(ctx, W * 0.605, my2 - 30 * u, 11 * u, '#0d9488');
        drawMedShelf(ctx, W * 0.06, H * 0.17, W * 0.34, u, 2);
      }
      return groundY;
    }

    /* ---------- graveyard / crematorium ---------- */
    if (set === 'graveyard' || set === 'crematorium') {
      groundY = outdoorBase(ctx, W, H, Object.assign({}, scene,
        { timeOfDay: dark ? 'night' : scene.timeOfDay }),
        set === 'graveyard' ? '#3f6212' : '#78716c');
      if (set === 'graveyard') {
        ctx.fillStyle = dark ? '#1c1917' : '#57534e';
        rr(ctx, W * 0.38, H * 0.1, W * 0.24, H * 0.09, 10 * u); ctx.fill();
        ctx.fillStyle = '#f5f5f4';
        ctx.font = '700 ' + Math.round(30 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('কবরস্থান', W * 0.5, H * 0.147);
        /* arched gate */
        ctx.strokeStyle = dark ? '#44403c' : '#78716c'; ctx.lineWidth = 12 * u;
        ctx.beginPath(); ctx.arc(W * 0.5, groundY - H * 0.24, W * 0.17, Math.PI, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.33, groundY - H * 0.24); ctx.lineTo(W * 0.33, groundY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.67, groundY - H * 0.24); ctx.lineTo(W * 0.67, groundY); ctx.stroke();
        /* graves: mounds + headstones */
        var gr = rng(41);
        for (var gi = 0; gi < 7; gi++) {
          var gx = W * (0.06 + gi * 0.135), gy = groundY + (gi % 2) * H * 0.035;
          ellipse(ctx, gx + 34 * u, gy, 52 * u, 17 * u, dark ? '#365314' : '#65a30d');
          ctx.fillStyle = dark ? '#a8a29e' : '#e7e5e4';
          rr(ctx, gx - 8 * u, gy - 58 * u, 30 * u, 58 * u, 13 * u); ctx.fill();
          ctx.strokeStyle = 'rgba(87,83,78,0.7)'; ctx.lineWidth = 3 * u;
          ctx.beginPath(); ctx.moveTo(gx - 1 * u, gy - 42 * u); ctx.lineTo(gx + 15 * u, gy - 42 * u); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(gx - 1 * u, gy - 30 * u); ctx.lineTo(gx + 15 * u, gy - 30 * u); ctx.stroke();
          if (gi % 3 === 0) circle(ctx, gx + 52 * u, gy - 12 * u, 6 * u, '#f472b6');
          void gr;
        }
        drawTree(ctx, W * 0.07, groundY, u * 1.25, true);
        drawTree(ctx, W * 0.94, groundY, u * 1.1, true);
        poly(ctx, [[W * 0.46, groundY], [W * 0.54, groundY], [W * 0.64, H], [W * 0.36, H]],
          dark ? '#44403c' : '#d6d3d1');
      } else {
        signBoard(ctx, W * 0.4, H * 0.1, W * 0.2, H * 0.065, 'শ্মশান', '#44403c', '#fde68a', u);
        /* pyre platform with logs + gentle flame */
        var px2 = W * 0.5, py2 = groundY;
        ctx.fillStyle = '#a8a29e';
        rr(ctx, px2 - W * 0.2, py2 - 16 * u, W * 0.4, 16 * u, 5 * u); ctx.fill();
        for (var li2 = 0; li2 < 4; li2++) {
          ctx.fillStyle = li2 % 2 ? '#92400e' : '#78350f';
          rr(ctx, px2 - W * (0.15 - li2 * 0.018), py2 - 34 * u - li2 * 20 * u,
            W * (0.3 - li2 * 0.036), 18 * u, 8 * u); ctx.fill();
        }
        var fl = 1 + Math.sin(t * 9) * 0.15;
        poly(ctx, [[px2 - 30 * u, py2 - 108 * u], [px2, py2 - 108 * u - 86 * u * fl],
          [px2 + 30 * u, py2 - 108 * u]], 'rgba(249,115,22,0.9)');
        poly(ctx, [[px2 - 16 * u, py2 - 108 * u], [px2, py2 - 108 * u - 52 * u * fl],
          [px2 + 16 * u, py2 - 108 * u]], '#facc15');
        ctx.fillStyle = 'rgba(168,162,158,0.55)';
        for (var smi = 0; smi < 4; smi++) {
          var sf = ((t * 0.16 + smi * 0.27) % 1);
          circle(ctx, px2 + Math.sin(sf * 9 + smi) * 22 * u,
            py2 - 190 * u - sf * 150 * u, (14 + sf * 26) * u, 'rgba(168,162,158,0.4)');
        }
        /* small temple + river edge */
        ctx.fillStyle = dark ? '#cbd5e1' : '#fff7e0';
        rr(ctx, W * 0.06, groundY - H * 0.3, W * 0.17, H * 0.3, 8 * u); ctx.fill();
        poly(ctx, [[W * 0.05, groundY - H * 0.3], [W * 0.145, groundY - H * 0.47], [W * 0.24, groundY - H * 0.3]], '#b45309');
        ctx.fillStyle = '#5b3a1e';
        rr(ctx, W * 0.115, groundY - H * 0.17, W * 0.06, H * 0.17, 16 * u); ctx.fill();
        circle(ctx, W * 0.145, groundY - H * 0.49, 9 * u, '#facc15');
        ctx.fillStyle = dark ? '#1e3a5f' : '#38bdf8';
        ctx.fillRect(0, H * 0.93, W, H * 0.07);
        drawTree(ctx, W * 0.92, groundY, u * 1.15, dark);
      }
      return groundY;
    }

    /* ---------- landmarks ---------- */
    if (set === 'jamuna-bridge' || set === 'padma-bridge') {
      groundY = outdoorBase(ctx, W, H, scene, '#38bdf8');
      ctx.fillStyle = dark ? '#1e3a5f' : '#0ea5e9';
      ctx.fillRect(0, H * 0.68, W, H * 0.32);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      var wr = rng(53);
      for (var wi = 0; wi < 20; wi++) {
        var wx3 = wr() * W, wy3 = H * 0.72 + wr() * H * 0.24;
        ctx.beginPath(); ctx.moveTo(wx3, wy3);
        ctx.quadraticCurveTo(wx3 + 18 * u, wy3 - 7 * u, wx3 + 36 * u, wy3); ctx.stroke();
      }
      var deckY = H * 0.58;
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, deckY, W, H * 0.045);
      ctx.fillStyle = '#facc15';
      for (var dx2 = 0; dx2 < W; dx2 += W * 0.09) ctx.fillRect(dx2, deckY + H * 0.02, W * 0.045, 5 * u);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(0, deckY - H * 0.045); ctx.lineTo(W, deckY - H * 0.045); ctx.stroke();
      for (var rpi2 = 0; rpi2 <= 20; rpi2++) {
        ctx.beginPath(); ctx.moveTo(W * rpi2 / 20, deckY - H * 0.045);
        ctx.lineTo(W * rpi2 / 20, deckY); ctx.stroke();
      }
      /* truss spans (jamuna) / cable stays (padma) */
      if (set === 'jamuna-bridge') {
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 8 * u;
        for (var spi = 0; spi < 3; spi++) {
          var sx3 = W * (0.04 + spi * 0.32), sw3 = W * 0.3;
          ctx.beginPath();
          ctx.moveTo(sx3, deckY); ctx.lineTo(sx3 + sw3 / 2, deckY - H * 0.2);
          ctx.lineTo(sx3 + sw3, deckY); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(sx3 + sw3 * 0.25, deckY - H * 0.1); ctx.lineTo(sx3 + sw3 * 0.25, deckY);
          ctx.moveTo(sx3 + sw3 * 0.75, deckY - H * 0.1); ctx.lineTo(sx3 + sw3 * 0.75, deckY);
          ctx.stroke();
        }
      } else {
        [0.28, 0.72].forEach(function (fx) {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(W * fx - 9 * u, H * 0.16, 18 * u, deckY - H * 0.16);
          ctx.strokeStyle = 'rgba(226,232,240,0.95)'; ctx.lineWidth = 3.5 * u;
          for (var ci2 = 1; ci2 <= 5; ci2++) {
            ctx.beginPath();
            ctx.moveTo(W * fx, H * (0.18 + ci2 * 0.035));
            ctx.lineTo(W * fx - ci2 * W * 0.045, deckY); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(W * fx, H * (0.18 + ci2 * 0.035));
            ctx.lineTo(W * fx + ci2 * W * 0.045, deckY); ctx.stroke();
          }
        });
      }
      [0.14, 0.5, 0.86].forEach(function (fx) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * fx - 16 * u, deckY + H * 0.045, 32 * u, H * 0.24);
        ellipse(ctx, W * fx, H * 0.9, 44 * u, 10 * u, 'rgba(255,255,255,0.5)');
      });
      /* small vehicles */
      [[0.2, '#dc2626'], [0.62, '#2563eb']].forEach(function (v) {
        var vx = W * v[0], vy = deckY - 6 * u;
        ctx.fillStyle = v[1];
        rr(ctx, vx, vy - 34 * u, 86 * u, 30 * u, 10 * u); ctx.fill();
        rr(ctx, vx + 16 * u, vy - 56 * u, 48 * u, 26 * u, 9 * u); ctx.fill();
        circle(ctx, vx + 18 * u, vy - 4 * u, 11 * u, '#1e293b');
        circle(ctx, vx + 68 * u, vy - 4 * u, 11 * u, '#1e293b');
      });
      signBoard(ctx, W * 0.36, H * 0.08, W * 0.28, H * 0.06,
        set === 'jamuna-bridge' ? 'যমুনা সেতু' : 'পদ্মা সেতু', '#0f766e', '#ffffff', u);
      return H * 0.525; /* feet land on the deck */
    }
    if (set === 'shaheed-minar') {
      groundY = outdoorBase(ctx, W, H, scene, '#86efac');
      ctx.fillStyle = dark ? '#475569' : '#e7e5e4';
      rr(ctx, W * 0.14, groundY - H * 0.05, W * 0.72, H * 0.05, 6 * u); ctx.fill();
      /* central + side pillars (original simplified silhouette) */
      var pillars = [[0.5, 0.52, 0.075], [0.36, 0.4, 0.055], [0.64, 0.4, 0.055],
        [0.25, 0.29, 0.045], [0.75, 0.29, 0.045]];
      pillars.forEach(function (pl) {
        ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
        var pw = W * pl[2], ph = H * pl[1];
        poly(ctx, [[W * pl[0] - pw / 2, groundY - H * 0.05],
          [W * pl[0] - pw * 0.32, groundY - H * 0.05 - ph],
          [W * pl[0] + pw * 0.32, groundY - H * 0.05 - ph],
          [W * pl[0] + pw / 2, groundY - H * 0.05]], ctx.fillStyle);
      });
      circle(ctx, W * 0.5, groundY - H * 0.62, 30 * u, '#dc2626');
      /* wreaths */
      [0.32, 0.5, 0.68].forEach(function (fx) {
        ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 9 * u;
        ctx.beginPath(); ctx.arc(W * fx, groundY - H * 0.02, 22 * u, 0, Math.PI * 2); ctx.stroke();
        for (var wi2 = 0; wi2 < 8; wi2++) {
          var wa = wi2 / 8 * Math.PI * 2;
          circle(ctx, W * fx + Math.cos(wa) * 22 * u, groundY - H * 0.02 + Math.sin(wa) * 22 * u,
            6 * u, wi2 % 2 ? '#facc15' : '#f472b6');
        }
      });
      drawTree(ctx, W * 0.07, groundY, u, dark);
      drawTree(ctx, W * 0.93, groundY, u, dark);
      return groundY;
    }
    if (set === 'smriti-soudha') {
      groundY = outdoorBase(ctx, W, H, scene, '#86efac');
      ctx.fillStyle = '#38bdf8';
      ellipse(ctx, W * 0.5, H * 0.93, W * 0.42, H * 0.05, dark ? '#1e3a5f' : '#38bdf8');
      /* folded triangular walls rising to centre */
      var heights = [0.16, 0.26, 0.38, 0.52];
      heights.forEach(function (hh, i) {
        var fx = 0.5 - (3 - i) * 0.11;
        ctx.fillStyle = i % 2 ? '#d6d3d1' : '#e7e5e4';
        poly(ctx, [[W * (fx - 0.045), groundY], [W * fx, groundY - H * hh],
          [W * (fx + 0.045), groundY]], ctx.fillStyle);
        var fx2 = 0.5 + (3 - i) * 0.11;
        poly(ctx, [[W * (fx2 - 0.045), groundY], [W * fx2, groundY - H * hh],
          [W * (fx2 + 0.045), groundY]], ctx.fillStyle);
      });
      ctx.fillStyle = '#f5f5f4';
      poly(ctx, [[W * 0.455, groundY], [W * 0.5, groundY - H * 0.62], [W * 0.545, groundY]], '#f5f5f4');
      ctx.fillStyle = '#a8a29e';
      rr(ctx, W * 0.2, groundY - H * 0.035, W * 0.6, H * 0.035, 5 * u); ctx.fill();
      drawTree(ctx, W * 0.08, groundY, u * 0.9, dark);
      drawTree(ctx, W * 0.92, groundY, u * 0.9, dark);
      return groundY;
    }
    if (set === 'ahsan-manzil') {
      groundY = outdoorBase(ctx, W, H, scene, '#a8a29e');
      ctx.fillStyle = dark ? '#9f1239' : '#f43f5e';
      rr(ctx, W * 0.14, groundY - H * 0.36, W * 0.72, H * 0.36, 8 * u); ctx.fill();
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(W * 0.14, groundY - H * 0.36, W * 0.72, H * 0.035);
      ctx.fillRect(W * 0.14, groundY - H * 0.19, W * 0.72, H * 0.025);
      /* central dome + stairs */
      ctx.beginPath();
      ctx.arc(W * 0.5, groundY - H * 0.36, W * 0.13, Math.PI, 0);
      ctx.fillStyle = '#e11d48'; ctx.fill();
      poly(ctx, [[W * 0.5 - 5 * u, groundY - H * 0.36 - W * 0.13],
        [W * 0.5 + 5 * u, groundY - H * 0.36 - W * 0.13],
        [W * 0.5, groundY - H * 0.36 - W * 0.13 - 36 * u]], '#9f1239');
      circle(ctx, W * 0.5, groundY - H * 0.36 - W * 0.13 - 42 * u, 8 * u, '#facc15');
      [0.22, 0.78].forEach(function (fx) {
        ctx.fillStyle = dark ? '#be123c' : '#fb7185';
        rr(ctx, W * fx - W * 0.035, groundY - H * 0.44, W * 0.07, H * 0.44, 8 * u); ctx.fill();
        ctx.beginPath();
        ctx.arc(W * fx, groundY - H * 0.44, W * 0.04, Math.PI, 0);
        ctx.fillStyle = '#e11d48'; ctx.fill();
      });
      ctx.fillStyle = dark ? '#fde68a' : '#fff7ed';
      [0.3, 0.42, 0.58, 0.7].forEach(function (fx) {
        rr(ctx, W * fx - W * 0.025, groundY - H * 0.3, W * 0.05, H * 0.1, 14 * u); ctx.fill();
        rr(ctx, W * fx - W * 0.025, groundY - H * 0.15, W * 0.05, H * 0.1, 14 * u); ctx.fill();
      });
      ctx.fillStyle = '#5b3a1e';
      rr(ctx, W * 0.465, groundY - H * 0.16, W * 0.07, H * 0.16, 18 * u); ctx.fill();
      ctx.fillStyle = '#d6d3d1';
      for (var sti = 0; sti < 4; sti++)
        ctx.fillRect(W * (0.42 - sti * 0.02), groundY - (4 - sti) * 9 * u, W * (0.16 + sti * 0.04), 9 * u);
      signBoard(ctx, W * 0.38, H * 0.07, W * 0.24, H * 0.055, 'আহসান মঞ্জিল', '#9f1239', '#ffffff', u);
      drawTree(ctx, W * 0.06, groundY, u * 0.9, dark);
      drawTree(ctx, W * 0.94, groundY, u * 0.9, dark);
      return groundY;
    }
    if (set === 'sundarbans') {
      groundY = outdoorBase(ctx, W, H, scene, '#166534');
      ctx.fillStyle = dark ? '#134e4a' : '#0d9488';
      ctx.fillRect(0, H * 0.8, W, H * 0.2);
      /* mangrove trees with stilt roots */
      [0.1, 0.3, 0.52, 0.74, 0.92].forEach(function (fx, i) {
        var tx = W * fx, ty = H * 0.82;
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
        for (var ri2 = -2; ri2 <= 2; ri2++) {
          ctx.beginPath();
          ctx.moveTo(tx, ty - H * 0.16);
          ctx.quadraticCurveTo(tx + ri2 * 22 * u, ty - H * 0.07, tx + ri2 * 34 * u, ty + H * 0.03);
          ctx.stroke();
        }
        ctx.lineWidth = 13 * u;
        ctx.beginPath(); ctx.moveTo(tx, ty - H * 0.14); ctx.lineTo(tx, ty - H * 0.34); ctx.stroke();
        circle(ctx, tx, ty - H * 0.42, 58 * u, dark ? '#14532d' : '#15803d');
        circle(ctx, tx - 44 * u, ty - H * 0.36, 38 * u, dark ? '#166534' : '#22c55e');
        circle(ctx, tx + 44 * u, ty - H * 0.36, 38 * u, dark ? '#166534' : '#16a34a');
        if (i === 2) { /* deer hint between trees */
          ellipse(ctx, tx + W * 0.1, H * 0.76, 34 * u, 20 * u, '#b45309');
          circle(ctx, tx + W * 0.1 + 36 * u, H * 0.72, 13 * u, '#b45309');
          ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4 * u;
          ctx.beginPath(); ctx.moveTo(tx + W * 0.1 + 36 * u, H * 0.705);
          ctx.lineTo(tx + W * 0.1 + 28 * u, H * 0.66); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(tx + W * 0.1 + 40 * u, H * 0.705);
          ctx.lineTo(tx + W * 0.1 + 48 * u, H * 0.66); ctx.stroke();
        }
      });
      /* boat */
      var bx4 = W * 0.68, by4 = H * 0.9;
      poly(ctx, [[bx4 - 80 * u, by4], [bx4 + 80 * u, by4], [bx4 + 52 * u, by4 + 28 * u],
        [bx4 - 52 * u, by4 + 28 * u]], '#92600f');
      ctx.fillStyle = '#f8fafc';
      poly(ctx, [[bx4, by4 - 4 * u], [bx4, by4 - 88 * u], [bx4 + 52 * u, by4 - 4 * u]], '#f8fafc');
      signBoard(ctx, W * 0.4, H * 0.07, W * 0.2, H * 0.055, 'সুন্দরবন', '#14532d', '#ffffff', u);
      return H * 0.84;
    }
    if (set === 'metro-rail') {
      groundY = outdoorBase(ctx, W, H, scene, '#94a3b8');
      /* elevated track */
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, H * 0.52, W, H * 0.035);
      [0.12, 0.5, 0.88].forEach(function (fx) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * fx - 18 * u, H * 0.555, 36 * u, groundY - H * 0.555);
      });
      /* train */
      var trX = W * 0.14, trW = W * 0.72, trY = H * 0.52;
      ctx.fillStyle = '#f8fafc';
      rr(ctx, trX, trY - H * 0.17, trW, H * 0.16, 26 * u); ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(trX, trY - H * 0.055, trW, H * 0.04);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(trX, trY - H * 0.17, trW, H * 0.025);
      ctx.fillStyle = dark ? '#fde68a' : '#1e3a5f';
      for (var wi3 = 0; wi3 < 7; wi3++)
        rr(ctx, trX + trW * (0.05 + wi3 * 0.135), trY - H * 0.135, trW * 0.1, H * 0.065, 8 * u), ctx.fill();
      ctx.fillStyle = '#334155';
      [0.16, 0.5, 0.84].forEach(function (fx) {
        rr(ctx, trX + trW * fx - 30 * u, trY - 16 * u, 60 * u, 18 * u, 6 * u); ctx.fill();
      });
      /* station sign + stairs + road below */
      signBoard(ctx, W * 0.38, H * 0.12, W * 0.24, H * 0.06, 'মেট্রোরেল', '#14532d', '#ffffff', u);
      ctx.fillStyle = dark ? '#1e293b' : '#334155';
      ctx.fillRect(0, groundY + H * 0.04, W, H - groundY);
      ctx.fillStyle = '#facc15';
      for (var dx3 = 0; dx3 < W; dx3 += W * 0.12) ctx.fillRect(dx3, H * 0.95, W * 0.06, 6 * u);
      drawTree(ctx, W * 0.06, groundY, u * 0.8, dark);
      drawTree(ctx, W * 0.94, groundY, u * 0.8, dark);
      return groundY;
    }
    if (set === 'parliament') {
      groundY = outdoorBase(ctx, W, H, scene, '#86efac');
      ctx.fillStyle = dark ? '#1e3a5f' : '#38bdf8';
      ellipse(ctx, W * 0.5, H * 0.94, W * 0.46, H * 0.05, ctx.fillStyle);
      /* geometric concrete blocks with round/triangle openings (simplified) */
      ctx.fillStyle = dark ? '#94a3b8' : '#d6d3d1';
      rr(ctx, W * 0.22, groundY - H * 0.42, W * 0.56, H * 0.42, 6 * u); ctx.fill();
      ctx.fillStyle = dark ? '#a8a29e' : '#e7e5e4';
      rr(ctx, W * 0.38, groundY - H * 0.54, W * 0.24, H * 0.54, 6 * u); ctx.fill();
      ctx.fillStyle = dark ? '#334155' : '#78716c';
      circle(ctx, W * 0.5, groundY - H * 0.4, 34 * u, ctx.fillStyle);
      poly(ctx, [[W * 0.3, groundY - H * 0.14], [W * 0.36, groundY - H * 0.3], [W * 0.42, groundY - H * 0.14]], ctx.fillStyle);
      poly(ctx, [[W * 0.58, groundY - H * 0.14], [W * 0.64, groundY - H * 0.3], [W * 0.7, groundY - H * 0.14]], ctx.fillStyle);
      rr(ctx, W * 0.27, groundY - H * 0.36, W * 0.07, H * 0.1, 4 * u); ctx.fill();
      rr(ctx, W * 0.66, groundY - H * 0.36, W * 0.07, H * 0.1, 4 * u); ctx.fill();
      ctx.fillStyle = '#44403c';
      rr(ctx, W * 0.465, groundY - H * 0.14, W * 0.07, H * 0.14, 6 * u); ctx.fill();
      /* flag */
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(W * 0.08, groundY - H * 0.5, 6 * u, H * 0.5);
      ctx.fillStyle = '#006a4e';
      ctx.fillRect(W * 0.08 + 6 * u, groundY - H * 0.5, W * 0.11, H * 0.065);
      circle(ctx, W * 0.08 + 6 * u + W * 0.05, groundY - H * 0.5 + H * 0.0325, H * 0.021, '#f42a41');
      drawTree(ctx, W * 0.93, groundY, u, dark);
      return groundY;
    }
    if (set === 'sadarghat') {
      groundY = outdoorBase(ctx, W, H, scene, '#78716c');
      ctx.fillStyle = dark ? '#1e3a5f' : '#0284c7';
      ctx.fillRect(0, H * 0.66, W, H * 0.34);
      /* big launch */
      var lx2 = W * 0.16, ly2 = H * 0.78, lw = W * 0.68;
      ctx.fillStyle = '#b91c1c';
      poly(ctx, [[lx2, ly2], [lx2 + lw, ly2], [lx2 + lw * 0.94, ly2 + H * 0.09],
        [lx2 + lw * 0.06, ly2 + H * 0.09]], '#b91c1c');
      ctx.fillStyle = '#f8fafc';
      rr(ctx, lx2 + lw * 0.06, ly2 - H * 0.13, lw * 0.88, H * 0.13, 8 * u); ctx.fill();
      rr(ctx, lx2 + lw * 0.14, ly2 - H * 0.24, lw * 0.72, H * 0.11, 8 * u); ctx.fill();
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(lx2 + lw * 0.06, ly2 - H * 0.045, lw * 0.88, H * 0.02);
      ctx.fillStyle = dark ? '#fde68a' : '#1e3a5f';
      for (var wi4 = 0; wi4 < 9; wi4++) {
        rr(ctx, lx2 + lw * (0.1 + wi4 * 0.095), ly2 - H * 0.11, lw * 0.06, H * 0.055, 5 * u); ctx.fill();
        if (wi4 < 7) { rr(ctx, lx2 + lw * (0.18 + wi4 * 0.095), ly2 - H * 0.215, lw * 0.06, H * 0.05, 5 * u); ctx.fill(); }
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(lx2 + lw * 0.46, ly2 - H * 0.33, 16 * u, H * 0.09);
      circle(ctx, lx2 + lw * 0.46 + 8 * u, ly2 - H * 0.345, 11 * u, '#facc15');
      /* gangway + terminal building */
      ctx.fillStyle = dark ? '#475569' : '#e2e8f0';
      rr(ctx, W * 0.02, H * 0.3, W * 0.2, H * 0.36, 8 * u); ctx.fill();
      signBoard(ctx, W * 0.03, H * 0.34, W * 0.18, H * 0.055, 'সদরঘাট', '#0f766e', '#ffffff', u);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 10 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.2, H * 0.66); ctx.lineTo(lx2 + lw * 0.3, ly2 - H * 0.02); ctx.stroke();
      /* small boats */
      [[0.08, 0.9], [0.86, 0.88]].forEach(function (b) {
        poly(ctx, [[W * b[0] - 52 * u, H * b[1]], [W * b[0] + 52 * u, H * b[1]],
          [W * b[0] + 34 * u, H * b[1] + 24 * u], [W * b[0] - 34 * u, H * b[1] + 24 * u]], '#92600f');
      });
      /* foreground dock so characters stand on the ghat, not water */
      ctx.fillStyle = dark ? '#57534e' : '#a8a29e';
      ctx.fillRect(0, H * 0.9, W, H * 0.1);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(0, H * 0.9, W, H * 0.018);
      return H * 0.845;
    }
    if (set === 'sea-beach') {
      groundY = outdoorBase(ctx, W, H, scene, '#fde68a');
      ctx.fillStyle = dark ? '#0c2d4d' : '#0284c7';
      ctx.fillRect(0, H * 0.44, W, H * 0.3);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      for (var wvi = 0; wvi < 4; wvi++) {
        ctx.beginPath();
        for (var wvx = 0; wvx <= 20; wvx++) {
          var px3 = W * wvx / 20;
          var py3 = H * (0.5 + wvi * 0.065) + Math.sin(wvx * 1.4 + t * 2.4 + wvi) * 5 * u;
          if (wvx === 0) ctx.moveTo(px3, py3); else ctx.lineTo(px3, py3);
        }
        ctx.stroke();
      }
      ctx.fillStyle = dark ? '#b45309' : '#fef3c7';
      ctx.fillRect(0, H * 0.74, W, H * 0.26);
      ellipse(ctx, W * 0.5, H * 0.75, W * 0.55, H * 0.035, 'rgba(255,255,255,0.85)');
      /* umbrella + boat + palm */
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.78, groundY + H * 0.04); ctx.lineTo(W * 0.78, groundY - H * 0.2); ctx.stroke();
      for (var ui = 0; ui < 6; ui++) {
        ctx.fillStyle = ui % 2 ? '#ffffff' : '#dc2626';
        poly(ctx, [[W * 0.78, groundY - H * 0.27],
          [W * 0.78 + (ui - 3) * 44 * u, groundY - H * 0.17],
          [W * 0.78 + (ui - 2) * 44 * u, groundY - H * 0.17]], ctx.fillStyle);
      }
      var bx5 = W * 0.24, by5 = H * 0.62;
      poly(ctx, [[bx5 - 70 * u, by5], [bx5 + 70 * u, by5], [bx5 + 46 * u, by5 + 26 * u],
        [bx5 - 46 * u, by5 + 26 * u]], '#92600f');
      ctx.fillStyle = '#f8fafc';
      poly(ctx, [[bx5, by5 - 4 * u], [bx5, by5 - 84 * u], [bx5 + 50 * u, by5 - 4 * u]], '#f8fafc');
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 12 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.07, groundY + H * 0.05);
      ctx.quadraticCurveTo(W * 0.1, groundY - H * 0.24, W * 0.16, groundY - H * 0.36); ctx.stroke();
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 8 * u;
      for (var pfi = 0; pfi < 6; pfi++) {
        var pa = Math.PI * (0.05 + pfi * 0.18);
        ctx.beginPath(); ctx.moveTo(W * 0.16, groundY - H * 0.36);
        ctx.quadraticCurveTo(W * 0.16 + Math.cos(pa) * 70 * u, groundY - H * 0.36 - Math.sin(pa) * 46 * u,
          W * 0.16 + Math.cos(pa) * 118 * u, groundY - H * 0.36 - Math.sin(pa) * 30 * u + 34 * u);
        ctx.stroke();
      }
      circle(ctx, W * 0.16 - 12 * u, groundY - H * 0.345, 11 * u, '#65a30d');
      circle(ctx, W * 0.16 + 12 * u, groundY - H * 0.345, 11 * u, '#65a30d');
      return groundY;
    }
    if (set === 'tea-garden') {
      groundY = outdoorBase(ctx, W, H, scene, '#4ade80');
      /* rolling hills with tea bush rows */
      ctx.fillStyle = dark ? '#14532d' : '#86efac';
      ellipse(ctx, W * 0.15, groundY + 6, W * 0.55, H * 0.22, ctx.fillStyle);
      ellipse(ctx, W * 0.88, groundY + 6, W * 0.5, H * 0.26, dark ? '#166534' : '#6ee7a0');
      ctx.fillStyle = dark ? '#15803d' : '#4ade80';
      ctx.fillRect(0, groundY + H * 0.02, W, H - groundY);
      for (var rowi = 0; rowi < 4; rowi++) {
        var ry = groundY - H * (0.16 - rowi * 0.055);
        for (var bui = 0; bui < 9; bui++) {
          var bux = W * (0.05 + bui * 0.11 + (rowi % 2) * 0.04);
          var buy = ry + Math.abs(bui - 4) * 5 * u;
          ellipse(ctx, bux, buy, (34 + rowi * 7) * u, (19 + rowi * 4) * u,
            rowi % 2 ? '#16a34a' : '#15803d');
          ellipse(ctx, bux - 10 * u, buy - 8 * u, 16 * u, 9 * u, '#4ade80');
        }
      }
      /* shade trees */
      [0.18, 0.82].forEach(function (fx) {
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(W * fx - 6 * u, groundY - H * 0.34, 12 * u, H * 0.3);
        ellipse(ctx, W * fx, groundY - H * 0.4, 74 * u, 34 * u, dark ? '#14532d' : '#22c55e');
      });
      poly(ctx, [[W * 0.47, groundY], [W * 0.53, groundY], [W * 0.62, H], [W * 0.38, H]],
        dark ? '#5b4632' : '#d9b380');
      return groundY;
    }
    if (set === 'church' || set === 'buddhist-monastery') {
      groundY = outdoorBase(ctx, W, H, scene, '#86efac');
      if (set === 'church') {
        ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
        rr(ctx, W * 0.26, groundY - H * 0.34, W * 0.48, H * 0.34, 8 * u); ctx.fill();
        poly(ctx, [[W * 0.23, groundY - H * 0.34], [W * 0.5, groundY - H * 0.5], [W * 0.77, groundY - H * 0.34]], '#7c2d12');
        /* bell tower + cross */
        ctx.fillStyle = dark ? '#e2e8f0' : '#ffffff';
        rr(ctx, W * 0.44, groundY - H * 0.62, W * 0.12, H * 0.3, 8 * u); ctx.fill();
        poly(ctx, [[W * 0.425, groundY - H * 0.62], [W * 0.5, groundY - H * 0.76], [W * 0.575, groundY - H * 0.62]], '#991b1b');
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(W * 0.5, groundY - H * 0.83); ctx.lineTo(W * 0.5, groundY - H * 0.75); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.5 - 16 * u, groundY - H * 0.805);
        ctx.lineTo(W * 0.5 + 16 * u, groundY - H * 0.805); ctx.stroke();
        ctx.fillStyle = '#5b3a1e';
        rr(ctx, W * 0.475, groundY - H * 0.56, W * 0.05, H * 0.09, 16 * u); ctx.fill();
        circle(ctx, W * 0.5, groundY - H * 0.5, 13 * u, '#f59e0b');
        /* stained glass windows */
        [0.34, 0.66].forEach(function (fx) {
          ctx.fillStyle = '#38bdf8';
          rr(ctx, W * fx - W * 0.035, groundY - H * 0.27, W * 0.07, H * 0.17, 22 * u); ctx.fill();
          ctx.fillStyle = '#f472b6';
          rr(ctx, W * fx - W * 0.035, groundY - H * 0.27, W * 0.07, H * 0.06, 22 * u); ctx.fill();
          ctx.strokeStyle = '#475569'; ctx.lineWidth = 4 * u;
          rr(ctx, W * fx - W * 0.035, groundY - H * 0.27, W * 0.07, H * 0.17, 22 * u); ctx.stroke();
        });
        ctx.fillStyle = '#5b3a1e';
        rr(ctx, W * 0.46, groundY - H * 0.19, W * 0.08, H * 0.19, 20 * u); ctx.fill();
      } else {
        /* tiered pagoda roof monastery */
        ctx.fillStyle = dark ? '#cbd5e1' : '#fff7e0';
        rr(ctx, W * 0.3, groundY - H * 0.3, W * 0.4, H * 0.3, 8 * u); ctx.fill();
        var tiers = [[0.24, 0.3, 0.52], [0.3, 0.42, 0.4], [0.36, 0.53, 0.28]];
        tiers.forEach(function (tr) {
          poly(ctx, [[W * tr[0], groundY - H * tr[1]],
            [W * 0.5, groundY - H * (tr[1] + 0.13)],
            [W * (1 - tr[0]), groundY - H * tr[1]],
            [W * (1 - tr[0] - 0.04), groundY - H * (tr[1] - 0.035)],
            [W * (tr[0] + 0.04), groundY - H * (tr[1] - 0.035)]], '#b45309');
        });
        poly(ctx, [[W * 0.485, groundY - H * 0.66], [W * 0.515, groundY - H * 0.66],
          [W * 0.5, groundY - H * 0.78]], '#f59e0b');
        circle(ctx, W * 0.5, groundY - H * 0.79, 8 * u, '#facc15');
        ctx.fillStyle = '#92400e';
        rr(ctx, W * 0.46, groundY - H * 0.18, W * 0.08, H * 0.18, 8 * u); ctx.fill();
        ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
        [0.37, 0.63].forEach(function (fx) {
          rr(ctx, W * fx - W * 0.03, groundY - H * 0.22, W * 0.06, H * 0.1, 6 * u); ctx.fill();
        });
        /* prayer flags */
        var flagCols = ['#2563eb', '#ffffff', '#dc2626', '#16a34a', '#facc15'];
        ctx.strokeStyle = 'rgba(71,85,105,0.8)'; ctx.lineWidth = 3 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.5, groundY - H * 0.72); ctx.lineTo(W * 0.06, groundY - H * 0.34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.5, groundY - H * 0.72); ctx.lineTo(W * 0.94, groundY - H * 0.34); ctx.stroke();
        for (var fli = 1; fli < 7; fli++) {
          var ff = fli / 7;
          ctx.fillStyle = flagCols[fli % 5];
          ctx.fillRect(W * (0.5 - ff * 0.44), groundY - H * (0.72 - ff * 0.38), 20 * u, 15 * u);
          ctx.fillStyle = flagCols[(fli + 2) % 5];
          ctx.fillRect(W * (0.5 + ff * 0.44) - 20 * u, groundY - H * (0.72 - ff * 0.38), 20 * u, 15 * u);
        }
        /* golden stupa side */
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(W * 0.14, groundY, W * 0.07, Math.PI, 0); ctx.fill();
        poly(ctx, [[W * 0.125, groundY - W * 0.07], [W * 0.155, groundY - W * 0.07],
          [W * 0.14, groundY - W * 0.07 - 52 * u]], '#d97706');
      }
      drawTree(ctx, W * 0.07, groundY, u * 0.9, dark);
      drawTree(ctx, W * 0.93, groundY, u * 0.9, dark);
      poly(ctx, [[W * 0.46, groundY], [W * 0.54, groundY], [W * 0.64, H], [W * 0.36, H]],
        dark ? '#64748b' : '#e7e5e4');
      return groundY;
    }

    /* ---------- village prop sets ---------- */
    groundY = outdoorBase(ctx, W, H, scene, '#5cb85c');
    if (set === 'lau-macha') {
      drawHouse(ctx, W * 0.66, groundY + H * 0.01, W * 0.3, H * 0.28,
        dark ? '#8a6d4f' : '#fdf3d8', '#c2410c');
      /* bamboo macha frame + vines + hanging lau */
      ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 8 * u; ctx.lineCap = 'round';
      [0.08, 0.3, 0.52].forEach(function (fx) {
        ctx.beginPath(); ctx.moveTo(W * fx, groundY); ctx.lineTo(W * fx, groundY - H * 0.34); ctx.stroke();
      });
      ctx.lineWidth = 6 * u;
      for (var mri = 0; mri < 4; mri++) {
        ctx.beginPath();
        ctx.moveTo(W * 0.05, groundY - H * (0.34 - mri * 0.045));
        ctx.lineTo(W * 0.56, groundY - H * (0.34 - mri * 0.045));
        ctx.stroke();
      }
      for (var mci = 0; mci < 7; mci++) {
        ctx.beginPath();
        ctx.moveTo(W * (0.07 + mci * 0.075), groundY - H * 0.36);
        ctx.lineTo(W * (0.07 + mci * 0.075), groundY - H * 0.19);
        ctx.stroke();
      }
      var lr = rng(61);
      for (var lfi = 0; lfi < 26; lfi++) {
        ellipse(ctx, W * (0.06 + lr() * 0.48), groundY - H * (0.24 + lr() * 0.14),
          26 * u, 16 * u, lfi % 2 ? '#22c55e' : '#16a34a');
      }
      [0.14, 0.26, 0.4, 0.5].forEach(function (fx, i) {
        var sway = Math.sin(t * 1.6 + i * 2) * 5 * u;
        ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.moveTo(W * fx, groundY - H * 0.3);
        ctx.lineTo(W * fx + sway, groundY - H * 0.21); ctx.stroke();
        ellipse(ctx, W * fx + sway, groundY - H * 0.155, 21 * u, 40 * u, '#a3e635');
        ellipse(ctx, W * fx + sway - 7 * u, groundY - H * 0.17, 8 * u, 24 * u, '#d9f99d');
      });
      circle(ctx, W * 0.2, groundY - H * 0.33, 13 * u, '#fef9c3');
      circle(ctx, W * 0.44, groundY - H * 0.31, 13 * u, '#fef9c3');
    } else if (set === 'pigeon-house') {
      drawHouse(ctx, W * 0.6, groundY + H * 0.01, W * 0.34, H * 0.3,
        dark ? '#8a6d4f' : '#fdf3d8', '#c2410c');
      /* tall pole + pigeon boxes */
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(W * 0.3 - 8 * u, groundY - H * 0.52, 16 * u, H * 0.52);
      poly(ctx, [[W * 0.13, groundY - H * 0.52], [W * 0.3, groundY - H * 0.64],
        [W * 0.47, groundY - H * 0.52]], '#b45309');
      ctx.fillStyle = '#fde9c8';
      rr(ctx, W * 0.16, groundY - H * 0.52, W * 0.28, H * 0.24, 8 * u); ctx.fill();
      for (var pri = 0; pri < 3; pri++) {
        for (var pci = 0; pci < 4; pci++) {
          var px4 = W * (0.185 + pci * 0.068), py4 = groundY - H * (0.49 - pri * 0.075);
          ctx.fillStyle = '#7a4a21';
          rr(ctx, px4, py4, W * 0.052, H * 0.058, 6 * u); ctx.fill();
          ctx.fillStyle = '#1c1917';
          ellipse(ctx, px4 + W * 0.026, py4 + H * 0.03, 13 * u, 16 * u, '#1c1917');
          if ((pri + pci) % 3 === 0) {
            circle(ctx, px4 + W * 0.026, py4 + H * 0.026, 10 * u, '#e2e8f0');
            circle(ctx, px4 + W * 0.026 + 8 * u, py4 + H * 0.012, 6 * u, '#cbd5e1');
          }
        }
      }
      ctx.fillStyle = '#92600f';
      ctx.fillRect(W * 0.15, groundY - H * 0.27, W * 0.3, 10 * u);
      /* flying pigeons */
      for (var fpi = 0; fpi < 4; fpi++) {
        var fpx = W * (0.12 + fpi * 0.2) + Math.sin(t * 1.3 + fpi * 2.1) * 26 * u;
        var fpy = H * (0.14 + (fpi % 2) * 0.07) + Math.cos(t * 1.7 + fpi) * 12 * u;
        var flap = Math.sin(t * 10 + fpi * 2) * 12 * u;
        ellipse(ctx, fpx, fpy, 20 * u, 11 * u, '#e2e8f0');
        circle(ctx, fpx + 18 * u, fpy - 6 * u, 8 * u, '#cbd5e1');
        poly(ctx, [[fpx - 4 * u, fpy - 4 * u], [fpx - 26 * u, fpy - 22 * u - flap],
          [fpx + 8 * u, fpy - 10 * u]], '#94a3b8');
        poly(ctx, [[fpx - 18 * u, fpy], [fpx - 38 * u, fpy - 8 * u], [fpx - 36 * u, fpy + 8 * u]], '#64748b');
      }
      drawTree(ctx, W * 0.06, groundY, u * 0.9, dark);
    } else if (set === 'duck-coop') {
      ctx.fillStyle = dark ? '#134e4a' : '#2dd4bf';
      ellipse(ctx, W * 0.72, H * 0.92, W * 0.34, H * 0.07, ctx.fillStyle);
      /* coop on stilts + ramp */
      ctx.fillStyle = '#92600f';
      rr(ctx, W * 0.12, groundY - H * 0.34, W * 0.36, H * 0.22, 8 * u); ctx.fill();
      poly(ctx, [[W * 0.09, groundY - H * 0.34], [W * 0.3, groundY - H * 0.47],
        [W * 0.51, groundY - H * 0.34]], '#b45309');
      ctx.strokeStyle = 'rgba(69,26,3,0.55)'; ctx.lineWidth = 4 * u;
      for (var dci = 1; dci < 6; dci++) {
        ctx.beginPath();
        ctx.moveTo(W * (0.12 + dci * 0.06), groundY - H * 0.34);
        ctx.lineTo(W * (0.12 + dci * 0.06), groundY - H * 0.12);
        ctx.stroke();
      }
      ctx.fillStyle = '#451a03';
      rr(ctx, W * 0.25, groundY - H * 0.28, W * 0.1, H * 0.16, 20 * u); ctx.fill();
      [0.15, 0.45].forEach(function (fx) {
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(W * fx, groundY - H * 0.12, 11 * u, H * 0.12);
      });
      poly(ctx, [[W * 0.35, groundY - H * 0.12], [W * 0.56, groundY + H * 0.02],
        [W * 0.5, groundY + H * 0.03], [W * 0.3, groundY - H * 0.1]], '#b07a45');
      /* ducks */
      [[0.62, 0.88, 1], [0.8, 0.9, -1], [0.56, 0.93, 1]].forEach(function (d, i) {
        var dxx = W * d[0] + Math.sin(t * 1.2 + i * 2.4) * 14 * u, dyy = H * d[1];
        ellipse(ctx, dxx, dyy, 34 * u, 20 * u, '#f8fafc');
        circle(ctx, dxx + d[2] * 30 * u, dyy - 22 * u, 14 * u, i === 0 ? '#16a34a' : '#f8fafc');
        poly(ctx, [[dxx + d[2] * 40 * u, dyy - 24 * u], [dxx + d[2] * 58 * u, dyy - 19 * u],
          [dxx + d[2] * 40 * u, dyy - 14 * u]], '#f59e0b');
        circle(ctx, dxx + d[2] * 34 * u, dyy - 26 * u, 3.5 * u, '#26221f');
        ellipse(ctx, dxx - d[2] * 6 * u, dyy - 4 * u, 20 * u, 11 * u, '#e2e8f0');
        if (i === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(dxx + 16 * u, dyy - 16 * u, 12 * u, 7 * u);
        }
      });
      drawTree(ctx, W * 0.94, groundY, u * 0.9, dark);
    } else if (set === 'shallow-machine') {
      /* paddy + shallow pump spraying water into channel */
      ctx.fillStyle = dark ? '#166534' : '#7ed957';
      ctx.fillRect(0, groundY - H * 0.06, W, H * 0.22);
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      var sr = rng(29);
      for (var sgi = 0; sgi < 90; sgi++) {
        var sgx = sr() * W, sgy = groundY - H * 0.03 + sr() * H * 0.16;
        ctx.beginPath(); ctx.moveTo(sgx, sgy);
        ctx.quadraticCurveTo(sgx - 5 * u, sgy - 16 * u, sgx - 10 * u, sgy - 26 * u);
        ctx.moveTo(sgx, sgy);
        ctx.quadraticCurveTo(sgx + 4 * u, sgy - 18 * u, sgx + 9 * u, sgy - 28 * u);
        ctx.stroke();
      }
      var mx3 = W * 0.3, my3 = groundY - H * 0.02;
      ctx.fillStyle = '#dc2626';
      rr(ctx, mx3 - 58 * u, my3 - 76 * u, 116 * u, 76 * u, 12 * u); ctx.fill();
      ctx.fillStyle = '#991b1b';
      rr(ctx, mx3 - 58 * u, my3 - 76 * u, 116 * u, 22 * u, 10 * u); ctx.fill();
      circle(ctx, mx3 + 34 * u, my3 - 38 * u, 24 * u, '#facc15');
      circle(ctx, mx3 + 34 * u, my3 - 38 * u, 10 * u, '#92400e');
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 13 * u;
      ctx.beginPath(); ctx.moveTo(mx3 - 20 * u, my3 - 76 * u);
      ctx.lineTo(mx3 - 34 * u, my3 - 128 * u); ctx.stroke();
      /* smoke puffs */
      for (var smi2 = 0; smi2 < 3; smi2++) {
        var sf2 = ((t * 0.5 + smi2 * 0.34) % 1);
        circle(ctx, mx3 - 36 * u - sf2 * 30 * u, my3 - 138 * u - sf2 * 66 * u,
          (10 + sf2 * 16) * u, 'rgba(100,116,139,0.45)');
      }
      /* pipe + water jet + channel */
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 16 * u;
      ctx.beginPath(); ctx.moveTo(mx3 + 58 * u, my3 - 44 * u);
      ctx.lineTo(mx3 + 128 * u, my3 - 44 * u); ctx.stroke();
      ctx.strokeStyle = 'rgba(56,189,248,0.9)'; ctx.lineWidth = 13 * u;
      ctx.beginPath(); ctx.moveTo(mx3 + 132 * u, my3 - 44 * u);
      ctx.quadraticCurveTo(mx3 + 196 * u, my3 - 66 * u, mx3 + 238 * u, my3 + 22 * u); ctx.stroke();
      ctx.strokeStyle = 'rgba(186,230,253,0.95)'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.moveTo(mx3 + 132 * u, my3 - 50 * u);
      ctx.quadraticCurveTo(mx3 + 192 * u, my3 - 74 * u, mx3 + 230 * u, my3 + 20 * u); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ellipse(ctx, mx3 + 270 * u, my3 + 34 * u, 120 * u, 20 * u, '#38bdf8');
      ellipse(ctx, mx3 + 270 * u, my3 + 30 * u, 84 * u, 13 * u, '#7dd3fc');
      /* diesel drum */
      ctx.fillStyle = '#2563eb';
      rr(ctx, W * 0.08, groundY - 66 * u, 48 * u, 66 * u, 8 * u); ctx.fill();
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(W * 0.08, groundY - 48 * u, 48 * u, 9 * u);
      ctx.fillRect(W * 0.08, groundY - 24 * u, 48 * u, 9 * u);
      drawTree(ctx, W * 0.93, groundY - H * 0.04, u * 0.9, dark);
    } else if (set === 'tong-ghar') {
      /* small raised tong hut on stilts + ladder */
      [0.34, 0.62].forEach(function (fx) {
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(W * fx, groundY - H * 0.2, 14 * u, H * 0.2);
      });
      ctx.fillStyle = '#b07a45';
      rr(ctx, W * 0.28, groundY - H * 0.52, W * 0.44, H * 0.32, 8 * u); ctx.fill();
      ctx.strokeStyle = 'rgba(69,26,3,0.5)'; ctx.lineWidth = 4 * u;
      for (var tgi = 1; tgi < 7; tgi++) {
        ctx.beginPath();
        ctx.moveTo(W * (0.28 + tgi * 0.063), groundY - H * 0.52);
        ctx.lineTo(W * (0.28 + tgi * 0.063), groundY - H * 0.2);
        ctx.stroke();
      }
      poly(ctx, [[W * 0.24, groundY - H * 0.52], [W * 0.5, groundY - H * 0.68],
        [W * 0.76, groundY - H * 0.52]], '#92400e');
      ctx.strokeStyle = 'rgba(69,26,3,0.6)'; ctx.lineWidth = 3.5 * u;
      for (var tri = 0; tri < 5; tri++) {
        ctx.beginPath();
        ctx.moveTo(W * (0.3 + tri * 0.1), groundY - H * (0.555 + tri * 0.012));
        ctx.lineTo(W * (0.36 + tri * 0.1), groundY - H * 0.53);
        ctx.stroke();
      }
      ctx.fillStyle = '#451a03';
      rr(ctx, W * 0.44, groundY - H * 0.44, W * 0.12, H * 0.24, 6 * u); ctx.fill();
      ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
      rr(ctx, W * 0.33, groundY - H * 0.45, W * 0.08, H * 0.12, 6 * u); ctx.fill();
      rr(ctx, W * 0.6, groundY - H * 0.45, W * 0.08, H * 0.12, 6 * u); ctx.fill();
      /* veranda + ladder */
      ctx.fillStyle = '#92600f';
      ctx.fillRect(W * 0.26, groundY - H * 0.21, W * 0.48, 12 * u);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.47, groundY - H * 0.2); ctx.lineTo(W * 0.43, groundY + H * 0.03); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.55, groundY - H * 0.2); ctx.lineTo(W * 0.51, groundY + H * 0.03); ctx.stroke();
      for (var ldi = 0; ldi < 4; ldi++) {
        var lf = ldi / 4;
        ctx.beginPath();
        ctx.moveTo(W * (0.462 - lf * 0.032), groundY - H * (0.16 - lf * 0.17));
        ctx.lineTo(W * (0.542 - lf * 0.032), groundY - H * (0.16 - lf * 0.17));
        ctx.stroke();
      }
      drawTree(ctx, W * 0.1, groundY, u * 1.1, dark);
      drawTree(ctx, W * 0.9, groundY, u, dark);
    } else if (set === 'patkhet') {
      /* tall jute plants rows + retting pond edge */
      ctx.fillStyle = dark ? '#134e4a' : '#2dd4bf';
      ctx.fillRect(0, H * 0.92, W, H * 0.08);
      var jr = rng(37);
      for (var jpi = 0; jpi < 46; jpi++) {
        var jx = jr() * W;
        var jbase = groundY + H * 0.06 + jr() * H * 0.05;
        var jh = H * (0.34 + jr() * 0.22);
        var sway2 = Math.sin(t * 1.4 + jx * 0.02) * 7 * u;
        ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(jx, jbase);
        ctx.quadraticCurveTo(jx + sway2 * 0.4, jbase - jh * 0.6, jx + sway2, jbase - jh);
        ctx.stroke();
        for (var jli = 0; jli < 5; jli++) {
          var jly = jbase - jh * (0.45 + jli * 0.13);
          var jlx = jx + sway2 * (0.45 + jli * 0.13);
          ellipse(ctx, jlx - 17 * u, jly, 19 * u, 7 * u, '#22c55e');
          ellipse(ctx, jlx + 17 * u, jly - 8 * u, 19 * u, 7 * u, '#16a34a');
        }
        circle(ctx, jx + sway2, jbase - jh - 6 * u, 7 * u, '#facc15');
      }
      /* jute bundles drying */
      [0.16, 0.84].forEach(function (fx) {
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 5 * u;
        for (var jbi = -3; jbi <= 3; jbi++) {
          ctx.beginPath();
          ctx.moveTo(W * fx + jbi * 9 * u, groundY + H * 0.05);
          ctx.lineTo(W * fx + jbi * 15 * u, groundY - H * 0.16);
          ctx.stroke();
        }
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.moveTo(W * fx - 34 * u, groundY - H * 0.03);
        ctx.lineTo(W * fx + 34 * u, groundY - H * 0.03); ctx.stroke();
      });
    } else if (set === 'tal-gach') {
      /* tall palm + babui nests hanging */
      drawHouse(ctx, W * 0.68, groundY + H * 0.01, W * 0.28, H * 0.26,
        dark ? '#8a6d4f' : '#fdf3d8', '#c2410c');
      var tx2 = W * 0.34;
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 20 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx2, groundY + H * 0.03);
      ctx.quadraticCurveTo(tx2 + 26 * u, groundY - H * 0.36, tx2 + 52 * u, groundY - H * 0.62);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(69,26,3,0.55)'; ctx.lineWidth = 4 * u;
      for (var tci = 0; tci < 7; tci++) {
        var tf = tci / 7;
        ctx.beginPath();
        ctx.moveTo(tx2 + tf * 44 * u - 11 * u, groundY - H * (0.02 + tf * 0.56));
        ctx.lineTo(tx2 + tf * 44 * u + 13 * u, groundY - H * (0.045 + tf * 0.56));
        ctx.stroke();
      }
      var topX = tx2 + 52 * u, topY = groundY - H * 0.62;
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 9 * u;
      for (var pfi2 = 0; pfi2 < 8; pfi2++) {
        var pa2 = Math.PI * (0.02 + pfi2 * 0.135);
        var sway3 = Math.sin(t * 1.5 + pfi2) * 6 * u;
        ctx.beginPath(); ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(topX + Math.cos(pa2) * 96 * u, topY - Math.sin(pa2) * 66 * u,
          topX + Math.cos(pa2) * 158 * u + sway3, topY - Math.sin(pa2) * 40 * u + 52 * u);
        ctx.stroke();
      }
      /* tal fruits cluster */
      [[-26, 26], [0, 36], [26, 26], [-12, 52], [14, 52]].forEach(function (o) {
        circle(ctx, topX + o[0] * u, topY + o[1] * u, 19 * u, '#7c2d12');
        circle(ctx, topX + o[0] * u - 6 * u, topY + o[1] * u - 6 * u, 7 * u, '#b45309');
      });
      /* babui nests */
      [[-128, 66], [118, 58], [-84, 96], [76, 100]].forEach(function (o, i) {
        var nx = topX + o[0] * u + Math.sin(t * 1.8 + i * 2) * 6 * u;
        var ny = topY + o[1] * u;
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.moveTo(topX + o[0] * 0.7 * u, topY + 26 * u);
        ctx.lineTo(nx, ny - 30 * u); ctx.stroke();
        ellipse(ctx, nx, ny, 24 * u, 34 * u, '#ca8a04');
        ellipse(ctx, nx, ny + 6 * u, 17 * u, 26 * u, '#eab308');
        circle(ctx, nx, ny + 16 * u, 9 * u, '#713f12');
        ctx.strokeStyle = 'rgba(113,63,18,0.7)'; ctx.lineWidth = 2.5 * u;
        for (var nli = 0; nli < 3; nli++) {
          ctx.beginPath();
          ctx.arc(nx, ny - 12 * u + nli * 14 * u, 19 * u, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
      });
      drawTree(ctx, W * 0.07, groundY, u * 0.9, dark);
    } else if (set === 'kashbon') {
      ctx.fillStyle = dark ? '#1e3a5f' : '#7dd3fc';
      ellipse(ctx, W * 0.5, H * 0.95, W * 0.52, H * 0.06, ctx.fillStyle);
      var kr = rng(43);
      for (var kpi = 0; kpi < 60; kpi++) {
        var kx = kr() * W;
        var kbase = groundY + H * 0.07 + kr() * H * 0.04;
        var kh = H * (0.3 + kr() * 0.24);
        var ksway = Math.sin(t * 1.7 + kx * 0.015) * 12 * u;
        ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(kx, kbase);
        ctx.quadraticCurveTo(kx + ksway * 0.4, kbase - kh * 0.6, kx + ksway, kbase - kh);
        ctx.stroke();
        /* white feathery plume */
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4.5 * u;
        for (var kfi = -2; kfi <= 2; kfi++) {
          ctx.beginPath();
          ctx.moveTo(kx + ksway, kbase - kh);
          ctx.quadraticCurveTo(kx + ksway + kfi * 11 * u, kbase - kh - 42 * u,
            kx + ksway + kfi * 17 * u, kbase - kh - 78 * u);
          ctx.stroke();
        }
        ellipse(ctx, kx + ksway, kbase - kh - 44 * u, 15 * u, 40 * u, 'rgba(255,255,255,0.75)');
      }
    } else if (set === 'shimul-tree') {
      drawHouse(ctx, W * 0.72, groundY + H * 0.01, W * 0.24, H * 0.24,
        dark ? '#8a6d4f' : '#fdf3d8', '#c2410c');
      var sx4 = W * 0.38;
      ctx.fillStyle = '#78716c';
      poly(ctx, [[sx4 - 30 * u, groundY + H * 0.03], [sx4 - 15 * u, groundY - H * 0.4],
        [sx4 + 15 * u, groundY - H * 0.4], [sx4 + 30 * u, groundY + H * 0.03]], '#78716c');
      ctx.strokeStyle = '#57534e'; ctx.lineWidth = 13 * u; ctx.lineCap = 'round';
      [[-150, -0.56], [-70, -0.62], [60, -0.64], [150, -0.55], [0, -0.68]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(sx4, groundY - H * 0.38);
        ctx.quadraticCurveTo(sx4 + b[0] * 0.55 * u, groundY + H * (b[1] + 0.12),
          sx4 + b[0] * u, groundY + H * b[1]);
        ctx.stroke();
      });
      /* red shimul flowers + cotton pods */
      var sfr = rng(59);
      for (var sfi = 0; sfi < 64; sfi++) {
        var sfx = sx4 + (sfr() - 0.5) * W * 0.52;
        var sfy = groundY - H * (0.5 + sfr() * 0.24);
        for (var pet = 0; pet < 5; pet++) {
          var peta = pet / 5 * Math.PI * 2;
          ellipse(ctx, sfx + Math.cos(peta) * 9 * u, sfy + Math.sin(peta) * 9 * u,
            8 * u, 5 * u, '#dc2626');
        }
        circle(ctx, sfx, sfy, 5 * u, '#facc15');
      }
      for (var cpi = 0; cpi < 12; cpi++) {
        var cpx = sx4 + (sfr() - 0.5) * W * 0.46;
        var cpy = groundY - H * (0.44 + sfr() * 0.18);
        ellipse(ctx, cpx, cpy, 13 * u, 19 * u, '#92400e');
        ellipse(ctx, cpx, cpy - 8 * u, 10 * u, 12 * u, '#ffffff');
      }
      /* fallen petals */
      for (var fpi2 = 0; fpi2 < 26; fpi2++)
        ellipse(ctx, sfr() * W, groundY + H * 0.04 + sfr() * H * 0.1, 9 * u, 5 * u, '#ef4444');
    } else if (set === 'pukurghat' || set === 'fishing-pond') {
      /* pond with steps (ghat) + water */
      ctx.fillStyle = dark ? '#134e4a' : '#14b8a6';
      ctx.fillRect(0, H * 0.66, W, H * 0.34);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      var pwr = rng(67);
      for (var pwi = 0; pwi < 16; pwi++) {
        var pwx = pwr() * W, pwy = H * 0.7 + pwr() * H * 0.26;
        ctx.beginPath(); ctx.moveTo(pwx, pwy);
        ctx.quadraticCurveTo(pwx + 16 * u, pwy - 6 * u, pwx + 32 * u, pwy); ctx.stroke();
      }
      /* concrete ghat steps centre */
      for (var gsi = 0; gsi < 5; gsi++) {
        ctx.fillStyle = gsi % 2 ? '#a8a29e' : '#d6d3d1';
        ctx.fillRect(W * (0.38 - gsi * 0.012), H * (0.6 + gsi * 0.055),
          W * (0.24 + gsi * 0.024), H * 0.055);
      }
      ctx.fillStyle = '#78716c';
      ctx.fillRect(W * 0.35, H * 0.52, W * 0.03, H * 0.14);
      ctx.fillRect(W * 0.62, H * 0.52, W * 0.03, H * 0.14);
      circle(ctx, W * 0.365, H * 0.51, 11 * u, '#57534e');
      circle(ctx, W * 0.635, H * 0.51, 11 * u, '#57534e');
      /* lily pads + flowers */
      [[0.14, 0.8], [0.24, 0.88], [0.82, 0.82], [0.9, 0.9]].forEach(function (lp, i) {
        ellipse(ctx, W * lp[0], H * lp[1], 36 * u, 13 * u, '#16a34a');
        if (i % 2 === 0) {
          circle(ctx, W * lp[0] + 10 * u, H * lp[1] - 12 * u, 10 * u, '#f472b6');
          circle(ctx, W * lp[0] + 10 * u, H * lp[1] - 12 * u, 5 * u, '#fde047');
        }
      });
      drawTree(ctx, W * 0.08, H * 0.68, u * 1.05, dark);
      drawTree(ctx, W * 0.93, H * 0.68, u * 0.95, dark);
      if (set === 'fishing-pond') {
        /* rod + float ripples (character fishing action adds its own rod) */
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.3, H * 0.6);
        ctx.quadraticCurveTo(W * 0.44, H * 0.42, W * 0.6, H * 0.44); ctx.stroke();
        ctx.strokeStyle = 'rgba(51,65,85,0.8)'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.6, H * 0.44); ctx.lineTo(W * 0.6, H * 0.78); ctx.stroke();
        var bobY = H * 0.78 + Math.sin(t * 3.2) * 4 * u;
        circle(ctx, W * 0.6, bobY, 9 * u, '#dc2626');
        circle(ctx, W * 0.6, bobY - 5 * u, 6 * u, '#ffffff');
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3 * u;
        for (var rri = 0; rri < 3; rri++) {
          var rf = ((t * 0.45 + rri * 0.34) % 1);
          ctx.globalAlpha = 1 - rf;
          ctx.beginPath();
          ctx.ellipse(W * 0.6, H * 0.79, (14 + rf * 52) * u, (5 + rf * 16) * u, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        /* fish basket */
        poly(ctx, [[W * 0.2, H * 0.66], [W * 0.28, H * 0.66], [W * 0.265, H * 0.74],
          [W * 0.215, H * 0.74]], '#b45309');
        ellipse(ctx, W * 0.24, H * 0.655, 20 * u, 8 * u, '#94a3b8');
      }
      return H * 0.66;
    }
    return groundY;
  }

  /* ----- Phase 36 furniture / furnished rooms / wall decor ----- */
  function furnitureKind(scene) {
    if (scene.furniture && scene.furniture !== 'auto') return scene.furniture;
    var has = function (pos) {
      return scene.characters.some(function (c) { return c.position === pos; });
    };
    if (has('lie-bed') || has('sit-bed')) return 'bed';
    if (has('desk'))
      return (scene.set === 'dawat-table' || scene.set === 'wedding-pandal' ||
        scene.set === 'bor-kone-stage') ? 'dining' : 'office-desk';
    if (has('sit-chair') && scene.set === 'dawat-table') return 'dining';
    return 'none';
  }
  function drawBedUnit(ctx, cx, groundY, w, u, hospital) {
    var x = cx - w / 2;
    ctx.fillStyle = hospital ? '#94a3b8' : '#7c2d12';
    rr(ctx, x, groundY - H0(u) * 0.0 - 150 * u, 20 * u, 150 * u, 8 * u); ctx.fill();
    rr(ctx, x + w - 20 * u, groundY - 112 * u, 20 * u, 112 * u, 8 * u); ctx.fill();
    if (!hospital) {
      circle(ctx, x + 10 * u, groundY - 158 * u, 13 * u, '#92400e');
      circle(ctx, x + w - 10 * u, groundY - 120 * u, 13 * u, '#92400e');
    }
    ctx.fillStyle = '#f8fafc';
    rr(ctx, x, groundY - 92 * u, w, 34 * u, 10 * u); ctx.fill();
    ctx.fillStyle = hospital ? '#e0f2fe' : '#fda4af';
    rr(ctx, x + w * 0.34, groundY - 92 * u, w * 0.66, 34 * u, 10 * u); ctx.fill();
    if (!hospital) {
      ctx.strokeStyle = 'rgba(190,24,93,0.55)'; ctx.lineWidth = 3 * u;
      for (var qi = 0; qi < 4; qi++) {
        ctx.beginPath();
        ctx.moveTo(x + w * (0.42 + qi * 0.15), groundY - 92 * u);
        ctx.lineTo(x + w * (0.42 + qi * 0.15), groundY - 58 * u);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#ffffff';
    rr(ctx, x + 24 * u, groundY - 112 * u, w * 0.26, 26 * u, 12 * u); ctx.fill();
    ctx.fillStyle = hospital ? '#64748b' : '#5b3a1e';
    ctx.fillRect(x + 18 * u, groundY - 58 * u, 11 * u, 58 * u);
    ctx.fillRect(x + w - 29 * u, groundY - 58 * u, 11 * u, 58 * u);
  }
  function H0(u) { return 720 * u; }
  function bedSlots(scene, W) {
    var lying = scene.characters.filter(function (c) {
      return c.position === 'lie-bed' || c.action === 'lie';
    });
    var sitting = scene.characters.filter(function (c) { return c.position === 'sit-bed'; });
    var slots = [];
    lying.forEach(function (c, i) {
      slots.push({ ch: c, cx: lying.length >= 2 ? W * (0.28 + i * 0.44) : c.x * W });
    });
    sitting.forEach(function (c) {
      if (!slots.length) slots.push({ ch: c, cx: c.x * W });
    });
    return slots;
  }
  function drawFurnitureBack(ctx, W, H, scene, groundY, t) {
    var u = Math.min(W, H) / 720;
    var kind = furnitureKind(scene);
    var hospital = scene.set.indexOf('hospital') === 0 || scene.set === 'doctor-chamber';
    if (kind === 'bed') {
      bedSlots(scene, W).forEach(function (slot) {
        slot.ch._bedCx = slot.cx;
        drawBedUnit(ctx, slot.cx, groundY + H * 0.055, Math.min(W * 0.52, 430 * u), u, hospital);
      });
    } else if (kind === 'dining') {
      /* chairs behind table */
      scene.characters.forEach(function (c) {
        if (c.position === 'desk' || c.position === 'sit-chair') {
          var cx = c.x * W;
          ctx.fillStyle = '#7a4a21';
          rr(ctx, cx - 44 * u, groundY - H * 0.24, 88 * u, H * 0.2, 12 * u); ctx.fill();
          ctx.fillStyle = '#b45309';
          rr(ctx, cx - 34 * u, groundY - H * 0.22, 68 * u, H * 0.14, 10 * u); ctx.fill();
        }
      });
    } else if (kind === 'office-desk') {
      scene.characters.forEach(function (c) {
        if (c.position === 'desk') {
          var cx = c.x * W;
          ctx.fillStyle = '#334155';
          rr(ctx, cx - 50 * u, groundY - H * 0.26, 100 * u, H * 0.22, 16 * u); ctx.fill();
          ctx.fillStyle = '#475569';
          rr(ctx, cx - 40 * u, groundY - H * 0.24, 80 * u, H * 0.15, 12 * u); ctx.fill();
        }
      });
    }
    /* sit-chair chairs (non-dining) */
    if (kind !== 'dining') {
      scene.characters.forEach(function (c) {
        if (c.position === 'sit-chair') {
          var cx = c.x * W;
          ctx.fillStyle = '#7a4a21';
          rr(ctx, cx - 42 * u, groundY - H * 0.23, 84 * u, H * 0.19, 10 * u); ctx.fill();
          ctx.fillStyle = '#92600f';
          rr(ctx, cx - 48 * u, groundY - H * 0.075, 96 * u, 16 * u, 6 * u); ctx.fill();
          ctx.fillRect(cx - 42 * u, groundY - H * 0.06, 10 * u, H * 0.06 + H * 0.04);
          ctx.fillRect(cx + 32 * u, groundY - H * 0.06, 10 * u, H * 0.06 + H * 0.04);
        }
      });
    }
  }
  function drawFurnitureFront(ctx, W, H, scene, groundY, t) {
    drawSetFront43(ctx, W, H, scene, groundY, t); /* Phase 43 news desk/ticker */
    var u = Math.min(W, H) / 720;
    var kind = furnitureKind(scene);
    if (kind === 'dining') {
      var tx = W * 0.2, tw = W * 0.6, ty = groundY - H * 0.115;
      ctx.fillStyle = '#ffffff';
      rr(ctx, tx, ty, tw, H * 0.115, 8 * u); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(tx, ty, tw, H * 0.022);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(tx, ty + H * 0.09, tw, H * 0.025);
      /* plates + glasses + serving bowls in front of each seated character */
      var seated = scene.characters.filter(function (c) {
        return c.position === 'desk' || c.position === 'sit-chair';
      });
      if (!seated.length) seated = [{ x: 0.38 }, { x: 0.62 }];
      seated.forEach(function (c) {
        var px = clamp(c.x * W, tx + 50 * u, tx + tw - 50 * u);
        ellipse(ctx, px, ty + 16 * u, 40 * u, 13 * u, '#f8fafc');
        ellipse(ctx, px, ty + 14 * u, 30 * u, 10 * u, '#fde68a');
        circle(ctx, px - 8 * u, ty + 12 * u, 8 * u, '#b45309');
        ctx.fillStyle = 'rgba(186,230,253,0.9)';
        rr(ctx, px + 48 * u, ty - 22 * u, 17 * u, 34 * u, 4 * u); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px + 50 * u, ty - 12 * u, 13 * u, 22 * u);
      });
      [0.42, 0.58].forEach(function (fx) {
        ellipse(ctx, W * fx, ty + 8 * u, 34 * u, 14 * u, '#94a3b8');
        ellipse(ctx, W * fx, ty + 4 * u, 28 * u, 10 * u, '#f59e0b');
      });
    } else if (kind === 'office-desk') {
      scene.characters.forEach(function (c) {
        if (c.position !== 'desk') return;
        var cx = c.x * W, ty2 = groundY - H * 0.1;
        ctx.fillStyle = '#7a4a21';
        rr(ctx, cx - W * 0.17, ty2, W * 0.34, H * 0.1, 8 * u); ctx.fill();
        ctx.fillStyle = '#92600f';
        ctx.fillRect(cx - W * 0.18, ty2 - 10 * u, W * 0.36, 14 * u);
        /* computer */
        ctx.fillStyle = '#1e293b';
        rr(ctx, cx - 58 * u, ty2 - 104 * u, 116 * u, 82 * u, 8 * u); ctx.fill();
        ctx.fillStyle = '#0ea5e9';
        rr(ctx, cx - 50 * u, ty2 - 96 * u, 100 * u, 66 * u, 6 * u); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        for (var li = 0; li < 4; li++)
          ctx.fillRect(cx - 40 * u, ty2 - 84 * u + li * 15 * u, (58 - li * 9) * u, 7 * u);
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - 8 * u, ty2 - 22 * u, 16 * u, 14 * u);
        rr(ctx, cx - 52 * u, ty2 - 8 * u, 104 * u, 12 * u, 5 * u); ctx.fill();
        /* papers + pen holder */
        ctx.fillStyle = '#ffffff';
        rr(ctx, cx + 74 * u, ty2 - 16 * u, 52 * u, 12 * u, 3 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        rr(ctx, cx - 104 * u, ty2 - 34 * u, 24 * u, 30 * u, 5 * u); ctx.fill();
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.moveTo(cx - 96 * u, ty2 - 34 * u); ctx.lineTo(cx - 104 * u, ty2 - 58 * u); ctx.stroke();
        ctx.strokeStyle = '#16a34a';
        ctx.beginPath(); ctx.moveTo(cx - 88 * u, ty2 - 34 * u); ctx.lineTo(cx - 82 * u, ty2 - 56 * u); ctx.stroke();
      });
    } else if (kind === 'bed') {
      /* blanket front over lying bodies (drawn after characters) */
      var hospital = scene.set.indexOf('hospital') === 0;
      bedSlots(scene, W).forEach(function (slot) {
        if (!(slot.ch.position === 'lie-bed' || slot.ch.action === 'lie')) return;
        var w = Math.min(W * 0.52, 430 * u);
        var x = slot.cx - w / 2;
        var gy = groundY + H * 0.055;
        ctx.fillStyle = hospital ? '#bae6fd' : '#f472b6';
        rr(ctx, x + w * 0.3, gy - 96 * u, w * 0.7, 42 * u, 12 * u); ctx.fill();
        ctx.fillStyle = hospital ? '#7dd3fc' : '#db2777';
        ctx.fillRect(x + w * 0.3, gy - 96 * u, w * 0.7, 10 * u);
      });
    }
  }
  function drawRoom(ctx, W, H, scene, groundY, t) {
    if (!scene.room) return;
    var u = Math.min(W, H) / 720;
    var dark = scene.timeOfDay === 'night';
    if (scene.room === 'bedroom') {
      /* khat + moshari + almari + dressing table + alna */
      drawBedUnit(ctx, W * 0.24, groundY + H * 0.055, Math.min(W * 0.44, 380 * u), u, false);
      ctx.strokeStyle = 'rgba(148,163,184,0.9)'; ctx.lineWidth = 5 * u;
      ctx.strokeRect(W * 0.04, groundY - H * 0.42, W * 0.4, H * 0.36);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(W * 0.04, groundY - H * 0.42, W * 0.4, H * 0.36);
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 2 * u;
      for (var mi = 1; mi < 8; mi++) {
        ctx.beginPath();
        ctx.moveTo(W * (0.04 + mi * 0.05), groundY - H * 0.42);
        ctx.lineTo(W * (0.04 + mi * 0.05), groundY - H * 0.06);
        ctx.stroke();
      }
      /* almari */
      ctx.fillStyle = '#7c2d12';
      rr(ctx, W * 0.56, groundY - H * 0.46, W * 0.17, H * 0.46, 8 * u); ctx.fill();
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 4 * u;
      ctx.strokeRect(W * 0.575, groundY - H * 0.44, W * 0.065, H * 0.42);
      ctx.strokeRect(W * 0.655, groundY - H * 0.44, W * 0.065, H * 0.42);
      circle(ctx, W * 0.645, groundY - H * 0.24, 6 * u, '#facc15');
      circle(ctx, W * 0.66, groundY - H * 0.24, 6 * u, '#facc15');
      /* dressing table with mirror */
      ctx.fillStyle = '#92400e';
      rr(ctx, W * 0.78, groundY - H * 0.17, W * 0.18, H * 0.17, 8 * u); ctx.fill();
      ellipse(ctx, W * 0.87, groundY - H * 0.32, W * 0.055, H * 0.13, '#bae6fd');
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 7 * u;
      ctx.beginPath();
      ctx.ellipse(W * 0.87, groundY - H * 0.32, W * 0.055, H * 0.13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5 * u;
      ctx.beginPath();
      ctx.moveTo(W * 0.845, groundY - H * 0.4); ctx.lineTo(W * 0.875, groundY - H * 0.26);
      ctx.stroke();
      ['#db2777', '#f59e0b', '#0d9488'].forEach(function (c, i) {
        ctx.fillStyle = c;
        rr(ctx, W * (0.8 + i * 0.045), groundY - H * 0.21, 16 * u, 26 * u, 5 * u); ctx.fill();
      });
      /* alna with hanging clothes */
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.48, groundY); ctx.lineTo(W * 0.48, groundY - H * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.43, groundY - H * 0.33); ctx.lineTo(W * 0.53, groundY - H * 0.33); ctx.stroke();
      [['#2563eb', 0.445], ['#db2777', 0.485], ['#16a34a', 0.52]].forEach(function (c) {
        ctx.fillStyle = c[0];
        poly(ctx, [[W * c[1], groundY - H * 0.33], [W * c[1] + 34 * u, groundY - H * 0.33],
          [W * c[1] + 40 * u, groundY - H * 0.14], [W * c[1] - 6 * u, groundY - H * 0.14]], c[0]);
      });
    } else { /* living */
      /* sofa + tv + showcase + fridge + ac + spinning fan + suitcase */
      ctx.fillStyle = dark ? '#4c1d95' : '#7c3aed';
      rr(ctx, W * 0.03, groundY - H * 0.17, W * 0.34, H * 0.17, 16 * u); ctx.fill();
      ctx.fillStyle = dark ? '#5b21b6' : '#8b5cf6';
      rr(ctx, W * 0.03, groundY - H * 0.26, W * 0.34, H * 0.11, 16 * u); ctx.fill();
      rr(ctx, W * 0.06, groundY - H * 0.155, W * 0.13, H * 0.075, 10 * u);
      ctx.fillStyle = '#f59e0b'; ctx.fill();
      rr(ctx, W * 0.21, groundY - H * 0.155, W * 0.13, H * 0.075, 10 * u);
      ctx.fillStyle = '#14b8a6'; ctx.fill();
      /* tv on stand */
      ctx.fillStyle = '#7a4a21';
      rr(ctx, W * 0.44, groundY - H * 0.1, W * 0.26, H * 0.1, 6 * u); ctx.fill();
      ctx.fillStyle = '#1e293b';
      rr(ctx, W * 0.45, groundY - H * 0.3, W * 0.24, H * 0.19, 8 * u); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      rr(ctx, W * 0.46, groundY - H * 0.29, W * 0.22, H * 0.17, 6 * u); ctx.fill();
      circle(ctx, W * 0.63, groundY - H * 0.255, 17 * u, '#fde047');
      poly(ctx, [[W * 0.47, groundY - H * 0.125], [W * 0.54, groundY - H * 0.2],
        [W * 0.6, groundY - H * 0.125]], '#22c55e');
      poly(ctx, [[W * 0.56, groundY - H * 0.125], [W * 0.62, groundY - H * 0.19],
        [W * 0.675, groundY - H * 0.125]], '#16a34a');
      /* showcase */
      ctx.fillStyle = '#7c2d12';
      rr(ctx, W * 0.76, groundY - H * 0.42, W * 0.14, H * 0.42, 8 * u); ctx.fill();
      ctx.fillStyle = 'rgba(186,230,253,0.5)';
      rr(ctx, W * 0.775, groundY - H * 0.4, W * 0.11, H * 0.38, 6 * u); ctx.fill();
      for (var shi = 0; shi < 3; shi++) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(W * 0.775, groundY - H * (0.28 - shi * 0.12), W * 0.11, 6 * u);
        circle(ctx, W * 0.81, groundY - H * (0.315 - shi * 0.12), 13 * u,
          ['#f59e0b', '#db2777', '#0d9488'][shi]);
        ctx.fillStyle = ['#2563eb', '#dc2626', '#7c3aed'][shi];
        rr(ctx, W * 0.845, groundY - H * (0.345 - shi * 0.12), 18 * u, 34 * u, 5 * u); ctx.fill();
      }
      /* fridge */
      ctx.fillStyle = '#e2e8f0';
      rr(ctx, W * 0.915, groundY - H * 0.4, W * 0.075, H * 0.4, 10 * u); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.915, groundY - H * 0.27);
      ctx.lineTo(W * 0.99, groundY - H * 0.27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.928, groundY - H * 0.32);
      ctx.lineTo(W * 0.928, groundY - H * 0.29); ctx.stroke();
      circle(ctx, W * 0.955, groundY - H * 0.35, 8 * u, '#f472b6');
      /* ac */
      ctx.fillStyle = '#f8fafc';
      rr(ctx, W * 0.4, H * 0.06, W * 0.24, H * 0.07, 12 * u); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4 * u;
      rr(ctx, W * 0.4, H * 0.06, W * 0.24, H * 0.07, 12 * u); ctx.stroke();
      ctx.strokeStyle = 'rgba(56,189,248,0.75)'; ctx.lineWidth = 4 * u;
      for (var aci = 0; aci < 4; aci++) {
        var acx = W * (0.44 + aci * 0.055);
        ctx.beginPath(); ctx.moveTo(acx, H * 0.145);
        ctx.quadraticCurveTo(acx + 8 * u, H * 0.19, acx, H * 0.23);
        ctx.stroke();
      }
      circle(ctx, W * 0.615, H * 0.095, 6 * u, '#22c55e');
      /* ceiling fan (spinning, pure function of t) */
      var fanX = W * 0.18, fanY = H * 0.09;
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.moveTo(fanX, 0); ctx.lineTo(fanX, fanY); ctx.stroke();
      for (var fbi = 0; fbi < 3; fbi++) {
        var fa = t * 7 + fbi * Math.PI * 2 / 3;
        ellipse(ctx, fanX + Math.cos(fa) * 62 * u, fanY + Math.sin(fa) * 13 * u,
          58 * u, 13 * u, 'rgba(100,116,139,0.75)');
      }
      circle(ctx, fanX, fanY, 15 * u, '#334155');
      /* suitcase */
      ctx.fillStyle = '#b45309';
      rr(ctx, W * 0.38, groundY - 62 * u, 92 * u, 62 * u, 12 * u); ctx.fill();
      ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.arc(W * 0.38 + 46 * u, groundY - 62 * u, 24 * u, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(W * 0.38 + 12 * u, groundY - 62 * u, 10 * u, 62 * u);
      ctx.fillRect(W * 0.38 + 70 * u, groundY - 62 * u, 10 * u, 62 * u);
    }
  }
  function drawWallDecor(ctx, W, H, scene, groundY) {
    var decor = scene.wallDecor || 'auto';
    if (decor === 'empty') return;
    if (decor === 'auto') {
      if (!scene.room) return; /* auto decor only in furnished rooms */
      decor = ['calendar', 'photo', 'clock', 'mirror', 'shelf'][scene.index % 5];
    }
    var u = Math.min(W, H) / 720;
    var x = W * 0.82, y = H * 0.1, w = W * 0.13, h = H * 0.17;
    if (scene.room === 'living' && decor !== 'clock') x = W * 0.06;
    if (decor === 'calendar') {
      ctx.fillStyle = '#ffffff';
      rr(ctx, x, y, w, h, 6 * u); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y, w, h * 0.24);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 ' + Math.round(19 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('২০২৬', x + w / 2, y + h * 0.125);
      ctx.fillStyle = '#334155';
      for (var ri = 0; ri < 4; ri++)
        for (var ci = 0; ci < 5; ci++)
          circle(ctx, x + w * (0.16 + ci * 0.17), y + h * (0.4 + ri * 0.15), 4.5 * u,
            (ri === 1 && ci === 2) ? '#dc2626' : '#94a3b8');
    } else if (decor === 'photo') {
      ctx.fillStyle = '#7a4a21';
      rr(ctx, x, y, w, h * 0.82, 6 * u); ctx.fill();
      ctx.fillStyle = '#bae6fd';
      rr(ctx, x + 7 * u, y + 7 * u, w - 14 * u, h * 0.82 - 14 * u, 4 * u); ctx.fill();
      circle(ctx, x + w * 0.72, y + h * 0.24, 13 * u, '#fde047');
      poly(ctx, [[x + 8 * u, y + h * 0.78], [x + w * 0.42, y + h * 0.4],
        [x + w * 0.66, y + h * 0.78]], '#22c55e');
      poly(ctx, [[x + w * 0.5, y + h * 0.78], [x + w * 0.76, y + h * 0.48],
        [x + w - 8 * u, y + h * 0.78]], '#16a34a');
    } else if (decor === 'clock') {
      var cx = x + w / 2, cy = y + h * 0.42, r = Math.min(w, h) * 0.42;
      circle(ctx, cx, cy, r, '#ffffff');
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#334155';
      for (var ti2 = 0; ti2 < 12; ti2++) {
        var ta = ti2 / 12 * Math.PI * 2;
        circle(ctx, cx + Math.cos(ta) * r * 0.82, cy + Math.sin(ta) * r * 0.82, 3.5 * u, '#334155');
      }
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - r * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.42, cy + r * 0.2); ctx.stroke();
    } else if (decor === 'mirror') {
      ellipse(ctx, x + w / 2, y + h * 0.45, w * 0.42, h * 0.45, '#bae6fd');
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 7 * u;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h * 0.45, w * 0.42, h * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6 * u;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.34, y + h * 0.18); ctx.lineTo(x + w * 0.56, y + h * 0.62);
      ctx.stroke();
    } else if (decor === 'shelf') {
      drawMedShelf(ctx, x - W * 0.02, y, W * 0.17, u * 0.85, 2);
    }
    void groundY;
  }

  /* ----- Phase 36 props ----- */
  var NOTE_STYLE = {
    'note-1000': ['#7c3aed', '১০০০'], 'note-500': ['#0f766e', '৫০০'],
    'note-200': ['#db2777', '২০০'], 'note-100': ['#2563eb', '১০০'],
    'note-50': ['#d97706', '৫০'], 'note-20': ['#16a34a', '২০'],
    'note-10': ['#b45309', '১০'], 'note-5': ['#64748b', '৫'],
    'note-2': ['#92400e', '২']
  };
  function drawNote(ctx, x, y, s, id, rot) {
    var st = NOTE_STYLE[id] || NOTE_STYLE['note-100'];
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.fillStyle = st[0];
    rr(ctx, -52 * s, -28 * s, 104 * s, 56 * s, 7 * s); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    rr(ctx, -46 * s, -22 * s, 92 * s, 44 * s, 5 * s); ctx.fill();
    ctx.strokeStyle = st[0]; ctx.lineWidth = 2.5 * s;
    rr(ctx, -46 * s, -22 * s, 92 * s, 44 * s, 5 * s); ctx.stroke();
    circle(ctx, -28 * s, 0, 15 * s, st[0]);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + Math.round(13 * s) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('৳', -28 * s, 1);
    ctx.fillStyle = st[0];
    ctx.font = '800 ' + Math.round(24 * s) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText(st[1], 16 * s, -4 * s);
    ctx.font = '600 ' + Math.round(11 * s) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('টাকা', 16 * s, 15 * s);
    ctx.restore();
  }
  function drawCoin(ctx, x, y, r, label) {
    circle(ctx, x, y, r, '#f59e0b');
    circle(ctx, x, y, r * 0.78, '#fbbf24');
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.font = '800 ' + Math.round(r * 0.95) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label || '৫', x, y + 1);
  }
  function drawMatirBank(ctx, x, y, s, shape, broken) {
    var clay = '#b45309', clayD = '#92400e', clayL = '#d97706';
    if (shape === 'aam') {
      ellipse(ctx, x, y - 34 * s, 42 * s, 48 * s, clay);
      ellipse(ctx, x - 14 * s, y - 52 * s, 16 * s, 24 * s, clayL);
      ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 6 * s, y - 80 * s);
      ctx.quadraticCurveTo(x + 26 * s, y - 96 * s, x + 44 * s, y - 88 * s); ctx.stroke();
      ellipse(ctx, x + 42 * s, y - 90 * s, 18 * s, 9 * s, '#22c55e');
    } else if (shape === 'murgi') {
      ellipse(ctx, x, y - 36 * s, 46 * s, 38 * s, clay);
      circle(ctx, x + 40 * s, y - 72 * s, 20 * s, clay);
      poly(ctx, [[x + 56 * s, y - 76 * s], [x + 76 * s, y - 68 * s], [x + 56 * s, y - 60 * s]], '#f59e0b');
      circle(ctx, x + 36 * s, y - 92 * s, 9 * s, '#dc2626');
      circle(ctx, x + 48 * s, y - 90 * s, 8 * s, '#dc2626');
      circle(ctx, x + 44 * s, y - 74 * s, 4 * s, '#26221f');
      poly(ctx, [[x - 42 * s, y - 52 * s], [x - 74 * s, y - 86 * s], [x - 62 * s, y - 34 * s]], clayD);
      ellipse(ctx, x - 4 * s, y - 38 * s, 26 * s, 18 * s, clayL);
    } else if (shape === 'hati') {
      ellipse(ctx, x, y - 40 * s, 52 * s, 40 * s, clay);
      circle(ctx, x + 46 * s, y - 58 * s, 28 * s, clay);
      ellipse(ctx, x + 34 * s, y - 58 * s, 16 * s, 22 * s, clayD);
      ctx.strokeStyle = clay; ctx.lineWidth = 15 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 68 * s, y - 48 * s);
      ctx.quadraticCurveTo(x + 88 * s, y - 30 * s, x + 80 * s, y - 4 * s); ctx.stroke();
      circle(ctx, x + 52 * s, y - 64 * s, 4.5 * s, '#26221f');
      ctx.fillStyle = clayD;
      ctx.fillRect(x - 38 * s, y - 18 * s, 16 * s, 18 * s);
      ctx.fillRect(x + 24 * s, y - 18 * s, 16 * s, 18 * s);
    } else if (shape === 'mach') {
      ellipse(ctx, x, y - 38 * s, 56 * s, 34 * s, clay);
      poly(ctx, [[x - 50 * s, y - 38 * s], [x - 86 * s, y - 66 * s], [x - 86 * s, y - 10 * s]], clayD);
      poly(ctx, [[x - 8 * s, y - 68 * s], [x + 18 * s, y - 68 * s], [x + 4 * s, y - 92 * s]], clayD);
      circle(ctx, x + 34 * s, y - 46 * s, 6 * s, '#26221f');
      ctx.strokeStyle = clayD; ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.arc(x + 18 * s, y - 38 * s, 20 * s, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke();
      ellipse(ctx, x - 6 * s, y - 30 * s, 20 * s, 12 * s, clayL);
    } else { /* gol */
      ellipse(ctx, x, y - 38 * s, 48 * s, 42 * s, clay);
      ellipse(ctx, x - 16 * s, y - 56 * s, 18 * s, 22 * s, clayL);
      ellipse(ctx, x, y - 76 * s, 24 * s, 10 * s, clayD);
    }
    /* coin slot */
    ctx.fillStyle = '#451a03';
    rr(ctx, x - 17 * s, y - (shape === 'gol' ? 84 : 88) * s, 34 * s, 7 * s, 3 * s); ctx.fill();
    if (broken) {
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 30 * s, y - 70 * s);
      ctx.lineTo(x - 8 * s, y - 44 * s); ctx.lineTo(x - 24 * s, y - 22 * s);
      ctx.moveTo(x + 26 * s, y - 64 * s);
      ctx.lineTo(x + 8 * s, y - 40 * s); ctx.lineTo(x + 28 * s, y - 16 * s);
      ctx.stroke();
      poly(ctx, [[x - 62 * s, y], [x - 34 * s, y - 22 * s], [x - 18 * s, y]], clayD);
      poly(ctx, [[x + 30 * s, y], [x + 52 * s, y - 18 * s], [x + 68 * s, y]], clay);
      drawCoin(ctx, x - 44 * s, y - 8 * s, 13 * s, '৫');
      drawCoin(ctx, x + 6 * s, y - 7 * s, 12 * s, '২');
      drawCoin(ctx, x + 48 * s, y - 8 * s, 13 * s, '১');
    }
  }
  /* Phase 44 worn/held props, shared by clean + default renderer.
     Coordinates are the body landmarks both renderers already compute. */
  function drawAccessories44(ctx, ch, cx, shoulderY, hipY, bodyH, handR, dir, feetY) {
    var acc = ch.accessories || {};
    var s = bodyH / 330;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (acc.stethoscope) {
      var neckY = shoulderY + bodyH * 0.015;
      ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = bodyH * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.085, neckY - bodyH * 0.05);
      ctx.quadraticCurveTo(cx - bodyH * 0.13, neckY + bodyH * 0.17, cx - bodyH * 0.02, neckY + bodyH * 0.2);
      ctx.quadraticCurveTo(cx + bodyH * 0.09, neckY + bodyH * 0.23, cx + bodyH * 0.11, neckY + bodyH * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + bodyH * 0.085, neckY - bodyH * 0.05);
      ctx.quadraticCurveTo(cx + bodyH * 0.12, neckY + bodyH * 0.05, cx + bodyH * 0.11, neckY + bodyH * 0.1);
      ctx.stroke();
      circle(ctx, cx - bodyH * 0.085, neckY - bodyH * 0.055, bodyH * 0.02, '#94a3b8');
      circle(ctx, cx + bodyH * 0.085, neckY - bodyH * 0.055, bodyH * 0.02, '#94a3b8');
      circle(ctx, cx + bodyH * 0.115, neckY + bodyH * 0.135, bodyH * 0.042, '#cbd5e1');
      circle(ctx, cx + bodyH * 0.115, neckY + bodyH * 0.135, bodyH * 0.026, '#64748b');
      circle(ctx, cx + bodyH * 0.115, neckY + bodyH * 0.135, bodyH * 0.012, '#e2e8f0');
    }
    if (acc.flowerGarland) {
      for (var gi = 0; gi <= 12; gi++) {
        var ga = Math.PI * (0.1 + gi / 12 * 0.8);
        var gx = cx + Math.cos(ga) * bodyH * 0.15;
        var gy = shoulderY + bodyH * 0.02 + Math.sin(ga) * bodyH * 0.2;
        circle(ctx, gx, gy, bodyH * 0.032, ['#f97316', '#facc15', '#ffffff', '#f472b6'][gi % 4]);
        circle(ctx, gx, gy, bodyH * 0.015, '#fff7ed');
      }
    }
    if (acc.prayerMat) {
      drawProp(ctx, 'prayer-mat', cx - dir * bodyH * 0.24, shoulderY + bodyH * 0.3, s * 0.9, 0, dir < 0);
    }
    if (handR && acc.cricketBat) drawProp(ctx, 'cricket-bat', handR.x, handR.y + bodyH * 0.05, s, 0, dir < 0);
    if (handR && acc.trophy) drawProp(ctx, 'trophy', handR.x, handR.y + bodyH * 0.02, s, 0, dir < 0);
    if (handR && acc.bouquet) drawProp(ctx, 'bouquet', handR.x, handR.y + bodyH * 0.04, s, 0, dir < 0);
    if (handR && acc.medicineBottle) drawProp(ctx, 'medicine-bottle', handR.x + dir * bodyH * 0.03, handR.y + bodyH * 0.03, s * 0.9, 0, dir < 0);
    if (acc.football) {
      /* ball at the feet reads in every pose */
      drawProp(ctx, 'football', cx + dir * bodyH * 0.16, feetY + bodyH * 0.02, s * 0.95, 0, dir < 0);
    }
    if (handR && acc.rehalBook) {
      var rx = handR.x + dir * bodyH * 0.04, ry = handR.y + bodyH * 0.1;
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.02;
      ctx.beginPath();
      ctx.moveTo(rx - bodyH * 0.09, ry); ctx.lineTo(rx, ry - bodyH * 0.13);
      ctx.lineTo(rx + bodyH * 0.09, ry); ctx.stroke();
      drawProp(ctx, 'book-open', rx, ry - bodyH * 0.015, s * 0.92, 0, dir < 0);
    }
    if (handR && acc.tiffinBox) {
      var tx = handR.x + dir * bodyH * 0.05, ty = handR.y + bodyH * 0.06;
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath(); ctx.arc(tx, ty - bodyH * 0.015, bodyH * 0.055, Math.PI, Math.PI * 2); ctx.stroke();
      ['#dc2626', '#f59e0b', '#16a34a'].forEach(function (c, i) {
        ctx.fillStyle = c;
        rr(ctx, tx - bodyH * 0.075, ty + i * bodyH * 0.055, bodyH * 0.15, bodyH * 0.052, bodyH * 0.018);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = bodyH * 0.008; ctx.stroke();
      });
    }
  }

  function drawProp(ctx, id, x, y, s, t, flip) {
    var dir = flip ? -1 : 1;
    if (NOTE_STYLE[id]) { drawNote(ctx, x, y - 30 * s, s, id, Math.sin(t * 1.6 + x) * 0.04); return; }
    switch (id) {
      case 'coins':
        drawCoin(ctx, x - 30 * s, y - 14 * s, 17 * s, '৫');
        drawCoin(ctx, x + 2 * s, y - 10 * s, 19 * s, '২');
        drawCoin(ctx, x + 34 * s, y - 14 * s, 16 * s, '১');
        drawCoin(ctx, x - 12 * s, y - 34 * s, 15 * s, '৫');
        drawCoin(ctx, x + 20 * s, y - 36 * s, 14 * s, '২');
        break;
      case 'money-bundle':
        for (var bi = 0; bi < 5; bi++)
          drawNote(ctx, x, y - 26 * s - bi * 7 * s, s, 'note-1000', (bi - 2) * 0.03);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x - 13 * s, y - 92 * s, 26 * s, 72 * s);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(13 * s) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('১ লাখ', x, y - 56 * s);
        break;
      case 'money-stack':
        for (var si = 0; si < 4; si++) {
          drawNote(ctx, x - 34 * s, y - 24 * s - si * 16 * s, s * 0.92,
            ['note-500', 'note-1000', 'note-200', 'note-100'][si], -0.05);
          drawNote(ctx, x + 40 * s, y - 24 * s - si * 16 * s, s * 0.92,
            ['note-1000', 'note-500', 'note-100', 'note-200'][si], 0.05);
        }
        drawCoin(ctx, x + 4 * s, y - 92 * s, 16 * s, '৫');
        break;
      case 'wallet':
        ctx.fillStyle = '#7c2d12';
        rr(ctx, x - 52 * s, y - 66 * s, 104 * s, 66 * s, 12 * s); ctx.fill();
        ctx.fillStyle = '#92400e';
        rr(ctx, x - 52 * s, y - 66 * s, 104 * s, 24 * s, 12 * s); ctx.fill();
        drawNote(ctx, x + 6 * s, y - 78 * s, s * 0.8, 'note-500', 0.1);
        ctx.fillStyle = '#facc15';
        rr(ctx, x + 22 * s, y - 40 * s, 26 * s, 20 * s, 5 * s); ctx.fill();
        circle(ctx, x + 35 * s, y - 30 * s, 5 * s, '#92400e');
        break;
      case 'sinduk':
        ctx.fillStyle = '#7c2d12';
        rr(ctx, x - 72 * s, y - 84 * s, 144 * s, 84 * s, 10 * s); ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y - 84 * s, 72 * s, Math.PI, 0);
        ctx.fillStyle = '#92400e'; ctx.fill();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 6 * s;
        [-44, 0, 44].forEach(function (ox) {
          ctx.beginPath(); ctx.moveTo(x + ox * s, y - 148 * s + Math.abs(ox) * 0.5 * s);
          ctx.lineTo(x + ox * s, y); ctx.stroke();
        });
        ctx.fillStyle = '#facc15';
        rr(ctx, x - 17 * s, y - 92 * s, 34 * s, 40 * s, 7 * s); ctx.fill();
        circle(ctx, x, y - 76 * s, 8 * s, '#92400e');
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x - 4 * s, y - 76 * s, 8 * s, 16 * s);
        break;
      case 'matir-bank': drawMatirBank(ctx, x, y, s, 'gol', false); break;
      case 'matir-bank-aam': drawMatirBank(ctx, x, y, s, 'aam', false); break;
      case 'matir-bank-murgi': drawMatirBank(ctx, x, y, s, 'murgi', false); break;
      case 'matir-bank-hati': drawMatirBank(ctx, x, y, s, 'hati', false); break;
      case 'matir-bank-mach': drawMatirBank(ctx, x, y, s, 'mach', false); break;
      case 'broken-bank': drawMatirBank(ctx, x, y, s, 'gol', true); break;
      case 'coin-drop': {
        drawMatirBank(ctx, x, y, s, 'gol', false);
        var f = (t * 0.55) % 1;
        var cy = y - 190 * s + f * 100 * s;
        ctx.save();
        ctx.translate(x, cy);
        ctx.scale(Math.max(0.18, Math.abs(Math.cos(t * 6))), 1);
        drawCoin(ctx, 0, 0, 17 * s, '৫');
        ctx.restore();
        if (f > 0.92) {
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5 * s;
          for (var spi = 0; spi < 6; spi++) {
            var sa = spi / 6 * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(x + Math.cos(sa) * 24 * s, y - 88 * s + Math.sin(sa) * 10 * s);
            ctx.lineTo(x + Math.cos(sa) * 38 * s, y - 88 * s + Math.sin(sa) * 16 * s);
            ctx.stroke();
          }
        }
        break;
      }
      case 'water-glass':
        ctx.fillStyle = 'rgba(186,230,253,0.75)';
        poly(ctx, [[x - 26 * s, y - 78 * s], [x + 26 * s, y - 78 * s],
          [x + 20 * s, y], [x - 20 * s, y]], 'rgba(186,230,253,0.75)');
        ctx.fillStyle = '#38bdf8';
        poly(ctx, [[x - 23 * s, y - 58 * s], [x + 23 * s, y - 58 * s],
          [x + 20 * s, y - 4 * s], [x - 20 * s, y - 4 * s]], '#38bdf8');
        ellipse(ctx, x, y - 58 * s, 23 * s, 6 * s, '#7dd3fc');
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 4 * s;
        ctx.beginPath(); ctx.moveTo(x - 26 * s, y - 78 * s); ctx.lineTo(x + 26 * s, y - 78 * s); ctx.stroke();
        break;
      case 'gift':
        ctx.fillStyle = '#db2777';
        rr(ctx, x - 48 * s, y - 72 * s, 96 * s, 72 * s, 8 * s); ctx.fill();
        ctx.fillStyle = '#be185d';
        rr(ctx, x - 56 * s, y - 92 * s, 112 * s, 26 * s, 8 * s); ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x - 9 * s, y - 92 * s, 18 * s, 92 * s);
        ellipse(ctx, x - 22 * s, y - 104 * s, 24 * s, 13 * s, '#facc15');
        ellipse(ctx, x + 22 * s, y - 104 * s, 24 * s, 13 * s, '#f59e0b');
        circle(ctx, x, y - 100 * s, 9 * s, '#eab308');
        break;
      case 'clothes':
        [['#2563eb', 0], ['#db2777', 1], ['#16a34a', 2]].forEach(function (c) {
          ctx.fillStyle = c[0];
          rr(ctx, x - 52 * s, y - 30 * s - c[1] * 28 * s, 104 * s, 30 * s, 9 * s); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(x - 52 * s, y - 18 * s - c[1] * 28 * s, 104 * s, 6 * s);
        });
        break;
      case 'chocolate':
        ctx.save(); ctx.translate(x, y - 40 * s); ctx.rotate(-0.18);
        ctx.fillStyle = '#7c2d12';
        rr(ctx, -34 * s, -52 * s, 68 * s, 104 * s, 8 * s); ctx.fill();
        ctx.fillStyle = '#92400e';
        for (var cri = 0; cri < 4; cri++)
          for (var cci = 0; cci < 2; cci++)
            rr(ctx, -28 * s + cci * 30 * s, -46 * s + cri * 25 * s, 26 * s, 21 * s, 5 * s), ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-34 * s, 18 * s, 68 * s, 34 * s);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(15 * s) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('চকলেট', 0, 36 * s);
        ctx.restore();
        break;
      case 'doll':
        poly(ctx, [[x - 16 * s, y - 78 * s], [x + 16 * s, y - 78 * s],
          [x + 44 * s, y], [x - 44 * s, y]], '#ec4899');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 44 * s, y - 12 * s, 88 * s, 9 * s);
        circle(ctx, x, y - 98 * s, 24 * s, '#f2c79b');
        ctx.fillStyle = '#2b2118';
        ctx.beginPath(); ctx.arc(x, y - 104 * s, 25 * s, Math.PI, 0); ctx.fill();
        circle(ctx, x - 26 * s, y - 112 * s, 11 * s, '#2b2118');
        circle(ctx, x + 26 * s, y - 112 * s, 11 * s, '#2b2118');
        circle(ctx, x - 26 * s, y - 112 * s, 5 * s, '#f472b6');
        circle(ctx, x + 26 * s, y - 112 * s, 5 * s, '#f472b6');
        circle(ctx, x - 8 * s, y - 98 * s, 3.5 * s, '#26221f');
        circle(ctx, x + 8 * s, y - 98 * s, 3.5 * s, '#26221f');
        ctx.strokeStyle = '#be185d'; ctx.lineWidth = 3.5 * s;
        ctx.beginPath(); ctx.arc(x, y - 90 * s, 9 * s, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        ctx.strokeStyle = '#f2c79b'; ctx.lineWidth = 10 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 14 * s, y - 70 * s); ctx.lineTo(x - 40 * s, y - 44 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 14 * s, y - 70 * s); ctx.lineTo(x + 40 * s, y - 44 * s); ctx.stroke();
        break;
      case 'bangles':
        ['#dc2626', '#f59e0b', '#16a34a', '#2563eb', '#db2777'].forEach(function (c, i) {
          ctx.strokeStyle = c; ctx.lineWidth = 8 * s;
          ctx.beginPath();
          ctx.arc(x + (i - 2) * 13 * s, y - 38 * s, 34 * s, 0, Math.PI * 2);
          ctx.stroke();
        });
        break;
      case 'letter':
        ctx.fillStyle = '#ffffff';
        rr(ctx, x - 58 * s, y - 76 * s, 116 * s, 76 * s, 7 * s); ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3.5 * s;
        rr(ctx, x - 58 * s, y - 76 * s, 116 * s, 76 * s, 7 * s); ctx.stroke();
        poly(ctx, [[x - 58 * s, y - 76 * s], [x + 58 * s, y - 76 * s], [x, y - 30 * s]], '#e2e8f0');
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath(); ctx.moveTo(x - 58 * s, y - 76 * s); ctx.lineTo(x, y - 30 * s);
        ctx.lineTo(x + 58 * s, y - 76 * s); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        rr(ctx, x + 34 * s, y - 70 * s, 19 * s, 23 * s, 3 * s); ctx.fill();
        circle(ctx, x, y - 32 * s, 11 * s, '#dc2626');
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(13 * s) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('♥', x, y - 31 * s);
        break;
      case 'radio':
        ctx.fillStyle = '#b45309';
        rr(ctx, x - 62 * s, y - 84 * s, 124 * s, 84 * s, 12 * s); ctx.fill();
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 44 * s, y - 84 * s);
        ctx.lineTo(x + 96 * s, y - 168 * s); ctx.stroke();
        circle(ctx, x + 96 * s, y - 168 * s, 6 * s, '#dc2626');
        circle(ctx, x - 30 * s, y - 42 * s, 27 * s, '#7c2d12');
        circle(ctx, x - 30 * s, y - 42 * s, 18 * s, '#92400e');
        circle(ctx, x - 30 * s, y - 42 * s, 8 * s, '#451a03');
        ctx.fillStyle = '#fef3c7';
        rr(ctx, x + 8 * s, y - 72 * s, 46 * s, 24 * s, 5 * s); ctx.fill();
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3.5 * s;
        var needle = x + 31 * s + Math.sin(t * 1.4) * 14 * s;
        ctx.beginPath(); ctx.moveTo(needle, y - 70 * s); ctx.lineTo(needle, y - 50 * s); ctx.stroke();
        circle(ctx, x + 18 * s, y - 26 * s, 11 * s, '#451a03');
        circle(ctx, x + 44 * s, y - 26 * s, 11 * s, '#451a03');
        /* sound waves */
        ctx.strokeStyle = 'rgba(13,148,136,0.8)'; ctx.lineWidth = 4 * s;
        for (var swi = 0; swi < 3; swi++) {
          var swf = ((t * 0.8 + swi * 0.34) % 1);
          ctx.globalAlpha = 1 - swf;
          ctx.beginPath();
          ctx.arc(x - 30 * s, y - 42 * s, (36 + swf * 44) * s, Math.PI * 0.7, Math.PI * 1.3);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        break;
      case 'tv':
        ctx.fillStyle = '#1e293b';
        rr(ctx, x - 78 * s, y - 118 * s, 156 * s, 104 * s, 10 * s); ctx.fill();
        ctx.fillStyle = '#0ea5e9';
        rr(ctx, x - 68 * s, y - 108 * s, 136 * s, 84 * s, 7 * s); ctx.fill();
        circle(ctx, x + 38 * s, y - 86 * s, 17 * s, '#fde047');
        poly(ctx, [[x - 66 * s, y - 26 * s], [x - 18 * s, y - 72 * s], [x + 22 * s, y - 26 * s]], '#22c55e');
        poly(ctx, [[x + 4 * s, y - 26 * s], [x + 42 * s, y - 64 * s], [x + 66 * s, y - 26 * s]], '#16a34a');
        ctx.fillStyle = '#334155';
        ctx.fillRect(x - 10 * s, y - 14 * s, 20 * s, 10 * s);
        rr(ctx, x - 44 * s, y - 5 * s, 88 * s, 8 * s, 4 * s); ctx.fill();
        break;
      case 'mic':
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 78 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 30 * s, y); ctx.lineTo(x + 30 * s, y); ctx.stroke();
        ctx.save(); ctx.translate(x, y - 78 * s); ctx.rotate(dir * 0.16);
        ctx.fillStyle = '#1e293b';
        rr(ctx, -13 * s, -66 * s, 26 * s, 66 * s, 11 * s); ctx.fill();
        circle(ctx, 0, -76 * s, 27 * s, '#475569');
        ctx.strokeStyle = 'rgba(226,232,240,0.8)'; ctx.lineWidth = 3 * s;
        for (var mli = -2; mli <= 2; mli++) {
          ctx.beginPath(); ctx.moveTo(mli * 11 * s, -98 * s); ctx.lineTo(mli * 11 * s, -54 * s); ctx.stroke();
        }
        ctx.fillStyle = '#dc2626';
        rr(ctx, -24 * s, -52 * s, 48 * s, 20 * s, 5 * s); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(12 * s) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('খবর', 0, -41 * s);
        ctx.restore();
        break;
      case 'phone':
        ctx.save(); ctx.translate(x, y - 52 * s); ctx.rotate(dir * 0.08);
        ctx.fillStyle = '#1e293b';
        rr(ctx, -30 * s, -58 * s, 60 * s, 116 * s, 11 * s); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        rr(ctx, -24 * s, -48 * s, 48 * s, 88 * s, 7 * s); ctx.fill();
        circle(ctx, 0, -22 * s, 15 * s, '#f2c79b');
        ctx.fillStyle = '#0d9488';
        poly(ctx, [[-17 * s, 28 * s], [-12 * s, -4 * s], [12 * s, -4 * s], [17 * s, 28 * s]], '#0d9488');
        ctx.fillStyle = '#ffffff';
        rr(ctx, -18 * s, 30 * s, 36 * s, 7 * s, 3 * s); ctx.fill();
        circle(ctx, 0, 50 * s, 5 * s, '#475569');
        ctx.restore();
        break;
      case 'fishing-rod': {
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - dir * 52 * s, y);
        ctx.quadraticCurveTo(x + dir * 30 * s, y - 128 * s, x + dir * 118 * s, y - 138 * s);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(51,65,85,0.85)'; ctx.lineWidth = 2.5 * s;
        ctx.beginPath(); ctx.moveTo(x + dir * 118 * s, y - 138 * s);
        ctx.lineTo(x + dir * 118 * s, y - 34 * s); ctx.stroke();
        var bob = Math.sin(t * 3.2) * 4 * s;
        circle(ctx, x + dir * 118 * s, y - 30 * s + bob, 9 * s, '#dc2626');
        circle(ctx, x + dir * 118 * s, y - 36 * s + bob, 6 * s, '#ffffff');
        circle(ctx, x - dir * 30 * s, y - 34 * s, 13 * s, '#475569');
        circle(ctx, x - dir * 30 * s, y - 34 * s, 6 * s, '#cbd5e1');
        break;
      }
      /* Phase 44 hand props */
      case 'football': {
        circle(ctx, x + dir * 34 * s, y - 34 * s, 36 * s, '#ffffff');
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3.5 * s;
        ctx.beginPath(); ctx.arc(x + dir * 34 * s, y - 34 * s, 36 * s, 0, Math.PI * 2); ctx.stroke();
        poly(ctx, [[x + dir * 34 * s, y - 48 * s], [x + dir * 48 * s, y - 38 * s],
          [x + dir * 42 * s, y - 22 * s], [x + dir * 26 * s, y - 22 * s],
          [x + dir * 20 * s, y - 38 * s]], '#1e293b');
        ctx.beginPath();
        ctx.moveTo(x + dir * 34 * s, y - 48 * s); ctx.lineTo(x + dir * 34 * s, y - 68 * s);
        ctx.moveTo(x + dir * 48 * s, y - 38 * s); ctx.lineTo(x + dir * 66 * s, y - 44 * s);
        ctx.moveTo(x + dir * 20 * s, y - 38 * s); ctx.lineTo(x + dir * 4 * s, y - 44 * s);
        ctx.stroke();
        break;
      }
      case 'cricket-bat': {
        ctx.save(); ctx.translate(x, y); ctx.rotate(dir * 0.5);
        ctx.fillStyle = '#334155'; rr(ctx, -6 * s, -104 * s, 12 * s, 44 * s, 6 * s); ctx.fill();
        ctx.fillStyle = '#e8c98a'; rr(ctx, -17 * s, -62 * s, 34 * s, 104 * s, 10 * s); ctx.fill();
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 3 * s;
        rr(ctx, -17 * s, -62 * s, 34 * s, 104 * s, 10 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -58 * s); ctx.lineTo(0, 36 * s); ctx.stroke();
        ctx.fillStyle = '#dc2626'; rr(ctx, -17 * s, -20 * s, 34 * s, 14 * s, 4 * s); ctx.fill();
        ctx.restore();
        break;
      }
      case 'trophy': {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(x - 34 * s, y - 104 * s); ctx.lineTo(x + 34 * s, y - 104 * s);
        ctx.quadraticCurveTo(x + 30 * s, y - 52 * s, x, y - 46 * s);
        ctx.quadraticCurveTo(x - 30 * s, y - 52 * s, x - 34 * s, y - 104 * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 4 * s; ctx.stroke();
        ctx.beginPath(); ctx.arc(x - 40 * s, y - 88 * s, 15 * s, Math.PI * 0.5, Math.PI * 1.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 40 * s, y - 88 * s, 15 * s, Math.PI * -0.6, Math.PI * 0.5); ctx.stroke();
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(x - 8 * s, y - 48 * s, 16 * s, 24 * s);
        ctx.fillStyle = '#92400e'; rr(ctx, x - 30 * s, y - 26 * s, 60 * s, 18 * s, 5 * s); ctx.fill();
        star44(ctx, x, y - 82 * s, 15 * s, '#fef08a');
        break;
      }
      case 'bouquet': {
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
        [-0.5, -0.2, 0.1, 0.4].forEach(function (a) {
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.lineTo(x + Math.sin(a) * 62 * s, y - 74 * s); ctx.stroke();
        });
        poly(ctx, [[x - 30 * s, y - 26 * s], [x + 30 * s, y - 26 * s], [x + 8 * s, y + 8 * s],
          [x - 8 * s, y + 8 * s]], '#f9a8d4');
        [[-34, -84, '#ec4899'], [-12, -100, '#dc2626'], [14, -102, '#f59e0b'],
         [36, -82, '#a855f7'], [0, -78, '#ffffff']].forEach(function (f) {
          for (var pi = 0; pi < 5; pi++) {
            var pa = pi / 5 * Math.PI * 2;
            circle(ctx, x + f[0] * s + Math.cos(pa) * 11 * s, y + f[1] * s + Math.sin(pa) * 11 * s, 10 * s, f[2]);
          }
          circle(ctx, x + f[0] * s, y + f[1] * s, 7 * s, '#fde047');
        });
        break;
      }
      case 'book-open': {
        ctx.fillStyle = '#7c2d12';
        poly(ctx, [[x - 56 * s, y - 66 * s], [x, y - 80 * s], [x, y - 8 * s], [x - 56 * s, y + 4 * s]], '#7c2d12');
        poly(ctx, [[x + 56 * s, y - 66 * s], [x, y - 80 * s], [x, y - 8 * s], [x + 56 * s, y + 4 * s]], '#92400e');
        poly(ctx, [[x - 48 * s, y - 62 * s], [x, y - 74 * s], [x, y - 14 * s], [x - 48 * s, y - 2 * s]], '#ffffff');
        poly(ctx, [[x + 48 * s, y - 62 * s], [x, y - 74 * s], [x, y - 14 * s], [x + 48 * s, y - 2 * s]], '#fef9c3');
        ctx.strokeStyle = 'rgba(100,116,139,0.8)'; ctx.lineWidth = 3 * s;
        [-52, -38, -24].forEach(function (off) {
          ctx.beginPath(); ctx.moveTo(x - 40 * s, y + off * s); ctx.lineTo(x - 8 * s, y + (off - 8) * s); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 8 * s, y + (off - 8) * s); ctx.lineTo(x + 40 * s, y + off * s); ctx.stroke();
        });
        break;
      }
      case 'medicine-bottle': {
        ctx.fillStyle = '#f59e0b'; rr(ctx, x - 24 * s, y - 72 * s, 48 * s, 72 * s, 10 * s); ctx.fill();
        ctx.fillStyle = '#ffffff'; rr(ctx, x - 24 * s, y - 52 * s, 48 * s, 34 * s, 4 * s); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x - 4 * s, y - 48 * s, 8 * s, 26 * s);
        ctx.fillRect(x - 13 * s, y - 39 * s, 26 * s, 8 * s);
        ctx.fillStyle = '#f8fafc'; rr(ctx, x - 18 * s, y - 92 * s, 36 * s, 22 * s, 6 * s); ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3 * s;
        rr(ctx, x - 18 * s, y - 92 * s, 36 * s, 22 * s, 6 * s); ctx.stroke();
        break;
      }
      case 'prayer-mat': {
        ctx.save(); ctx.translate(x, y - 40 * s); ctx.rotate(dir * 0.45);
        ctx.fillStyle = '#0d9488'; rr(ctx, -22 * s, -78 * s, 44 * s, 156 * s, 20 * s); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.fillRect(-22 * s, -30 * s, 44 * s, 10 * s);
        ctx.fillRect(-22 * s, 22 * s, 44 * s, 10 * s);
        ellipse(ctx, 0, -78 * s, 22 * s, 10 * s, '#99f6e4');
        ellipse(ctx, 0, -78 * s, 12 * s, 6 * s, '#0f766e');
        ctx.restore();
        break;
      }
      case 'flower-garland': {
        for (var gi = 0; gi <= 12; gi++) {
          var ga = Math.PI * (0.08 + gi / 12 * 0.84);
          var gx = x + Math.cos(ga) * 52 * s, gy = y - 96 * s + Math.sin(ga) * 76 * s;
          circle(ctx, gx, gy, 13 * s, ['#f97316', '#facc15', '#ffffff', '#f472b6'][gi % 4]);
          circle(ctx, gx, gy, 6 * s, '#fff7ed');
        }
        break;
      }
      default: break;
    }
  }
  function drawProps(ctx, W, H, scene, groundY, t) {
    if (!scene.props || !scene.props.length) return;
    var u = Math.min(W, H) / 720;
    scene.props.forEach(function (pr, i) {
      var x = pr.x * W;
      var y = pr.y != null ? pr.y * H : groundY + H * 0.055;
      var s = u * pr.scale;
      if (pr.motion === 'walk') x += Math.sin(t * 0.9 + i * 2) * W * 0.07;
      else if (pr.motion === 'fly') {
        x += Math.sin(t * 0.7 + i * 2) * W * 0.09;
        y -= (0.16 + 0.05 * Math.sin(t * 2.2 + i)) * H;
      } else if (pr.motion === 'sway') {
        x += Math.sin(t * 2 + i) * 12 * u;
        y += Math.cos(t * 2.6 + i) * 5 * u;
      }
      ellipse(ctx, x, groundY + H * 0.062, 52 * s, 9 * s, 'rgba(0,0,0,0.18)');
      if (pr.motion === 'rotate') {
        ctx.save();
        ctx.translate(x, y - 44 * s);
        ctx.rotate(Math.sin(t * 1.8 + i) * 0.35);
        ctx.translate(-x, -(y - 44 * s));
        drawProp(ctx, pr.id, x, y, s, t, pr.flip);
        ctx.restore();
      } else {
        drawProp(ctx, pr.id, x, y, s, t, pr.flip);
      }
    });
  }

  /* ----- Phase 36 ghosts + face-to-face animals (speakable) ----- */
  var GHOST_KINDS = ['petni', 'mecho-ghost', 'pukur-ghost', 'gecho-ghost',
    'bari-ghost', 'bachcha-ghost', 'shoshan-ghost', 'kankal', 'brahmaditya'];
  function ghostMouth(ctx, x, y, r, ch, t) {
    var open = ch._mouth ? ch._mouth.open : 0.25 + 0.1 * Math.sin(t * 2);
    ellipse(ctx, x, y, r * 0.42, r * (0.18 + 0.5 * open), '#1e293b');
    if (open > 0.4) ellipse(ctx, x, y + r * 0.16, r * 0.2, r * 0.12, '#f472b6');
  }
  function drawGhost(ctx, W, H, groundY, ch, t) {
    var bodyH = H * 0.42 * ch.scale * (ch.kind === 'bachcha-ghost' ? 0.62 : 1);
    var cx = ch.x * W;
    var dir = ch.flip ? -1 : 1;
    var floatY = Math.sin(t * 1.9 + cx * 0.01) * bodyH * 0.03;
    var feetY = groundY + H * 0.05 + floatY;
    var headR = bodyH * 0.17;
    var headCY = feetY - bodyH * 0.78;
    var main = ch.color && ch.kind !== 'kankal' ? ch.color : '#e0f2fe';
    contactShadow(ctx, cx, groundY, H, bodyH, 0.9);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (ch.kind === 'petni') {
      /* branch perch under her */
      ctx.strokeStyle = '#4a3626'; ctx.lineWidth = bodyH * 0.055;
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.55, feetY - bodyH * 0.06);
      ctx.quadraticCurveTo(cx, feetY + bodyH * 0.03, cx + bodyH * 0.55, feetY - bodyH * 0.1);
      ctx.stroke();
      circle(ctx, cx - bodyH * 0.5, feetY - bodyH * 0.16, bodyH * 0.11, '#14532d');
      circle(ctx, cx + bodyH * 0.52, feetY - bodyH * 0.2, bodyH * 0.1, '#166534');
    }
    if (ch.kind === 'bari-ghost') {
      ctx.globalAlpha = 0.5;
      drawHouse(ctx, cx - bodyH * 0.52, groundY + H * 0.05, bodyH * 1.04, bodyH * 0.72,
        '#94a3b8', '#475569');
      ctx.globalAlpha = 1;
    }
    if (ch.kind === 'shoshan-ghost') {
      var fl2 = 1 + Math.sin(t * 9) * 0.14;
      poly(ctx, [[cx - bodyH * 0.3, feetY], [cx, feetY - bodyH * 0.34 * fl2],
        [cx + bodyH * 0.3, feetY]], 'rgba(249,115,22,0.75)');
      poly(ctx, [[cx - bodyH * 0.16, feetY], [cx, feetY - bodyH * 0.2 * fl2],
        [cx + bodyH * 0.16, feetY]], 'rgba(250,204,21,0.85)');
    }

    if (ch.kind === 'kankal') {
      /* skeleton: skull + ribs + limb bones */
      var bone = '#f5f5f4';
      ctx.strokeStyle = bone; ctx.lineWidth = bodyH * 0.035;
      ctx.beginPath(); ctx.moveTo(cx, headCY + headR); ctx.lineTo(cx, feetY - bodyH * 0.34); ctx.stroke();
      for (var rib = 0; rib < 4; rib++) {
        var ry = headCY + headR * 1.35 + rib * bodyH * 0.075;
        ctx.beginPath();
        ctx.arc(cx, ry, bodyH * (0.16 - rib * 0.014), Math.PI * 0.08, Math.PI * 0.92);
        ctx.stroke();
      }
      var wave = Math.sin(t * 3.4) * 0.3;
      [[-1, 0.5], [1, 2.4 + wave]].forEach(function (armDef) {
        var sd = armDef[0], ang = armDef[1];
        var sx = cx + sd * bodyH * 0.13, sy = headCY + headR * 1.3;
        var ex = sx + Math.sin(sd * ang) * bodyH * 0.2, ey = sy + Math.cos(ang) * bodyH * 0.2;
        var hx = ex + Math.sin(sd * (ang + 0.4)) * bodyH * 0.18;
        var hy = ey + Math.cos(ang + 0.4) * bodyH * 0.18;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
        circle(ctx, ex, ey, bodyH * 0.028, bone);
        for (var fi = -1; fi <= 1; fi++) {
          ctx.lineWidth = bodyH * 0.016;
          ctx.beginPath(); ctx.moveTo(hx, hy);
          ctx.lineTo(hx + fi * bodyH * 0.035, hy + bodyH * 0.07); ctx.stroke();
        }
        ctx.lineWidth = bodyH * 0.035;
      });
      [-1, 1].forEach(function (sd) {
        var hipX = cx + sd * bodyH * 0.07, hipY = feetY - bodyH * 0.34;
        var kneeX = cx + sd * bodyH * 0.13, kneeY = feetY - bodyH * 0.17;
        ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(cx + sd * bodyH * 0.11, feetY); ctx.stroke();
        circle(ctx, kneeX, kneeY, bodyH * 0.03, bone);
        ellipse(ctx, cx + sd * bodyH * 0.13, feetY, bodyH * 0.055, bodyH * 0.02, bone);
      });
      ellipse(ctx, cx, feetY - bodyH * 0.35, bodyH * 0.13, bodyH * 0.055, bone);
      /* skull */
      circle(ctx, cx, headCY, headR, bone);
      rr(ctx, cx - headR * 0.55, headCY + headR * 0.45, headR * 1.1, headR * 0.62, headR * 0.2);
      ctx.fillStyle = bone; ctx.fill();
      circle(ctx, cx - headR * 0.38, headCY - headR * 0.05, headR * 0.27, '#1c1917');
      circle(ctx, cx + headR * 0.38, headCY - headR * 0.05, headR * 0.27, '#1c1917');
      circle(ctx, cx - headR * 0.38, headCY - headR * 0.05, headR * 0.09, '#facc15');
      circle(ctx, cx + headR * 0.38, headCY - headR * 0.05, headR * 0.09, '#facc15');
      poly(ctx, [[cx - headR * 0.14, headCY + headR * 0.42], [cx + headR * 0.14, headCY + headR * 0.42],
        [cx, headCY + headR * 0.14]], '#1c1917');
      var jawOpen = ch._mouth ? ch._mouth.open * headR * 0.3 : headR * 0.06;
      ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = headR * 0.07;
      for (var ti3 = -2; ti3 <= 2; ti3++) {
        ctx.beginPath();
        ctx.moveTo(cx + ti3 * headR * 0.2, headCY + headR * 0.55);
        ctx.lineTo(cx + ti3 * headR * 0.2, headCY + headR * 0.55 + headR * 0.34 + jawOpen);
        ctx.stroke();
      }
      return { cx: cx, headTopY: headCY - headR * 1.3, headR: headR, bodyH: bodyH };
    }

    /* sheet body with wavy hem */
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(cx - bodyH * 0.2, feetY - bodyH * 0.1);
    ctx.quadraticCurveTo(cx - bodyH * 0.24, headCY + headR * 0.4, cx - headR * 0.9, headCY - headR * 0.55);
    ctx.arc(cx, headCY - headR * 0.1, headR * 1.02, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(cx + bodyH * 0.24, headCY + headR * 0.4, cx + bodyH * 0.2, feetY - bodyH * 0.1);
    for (var wi5 = 0; wi5 < 5; wi5++) {
      var wx5 = cx + bodyH * 0.2 - (wi5 + 0.5) * bodyH * 0.08;
      ctx.quadraticCurveTo(wx5, feetY + bodyH * 0.035 + Math.sin(t * 5 + wi5 * 1.6) * bodyH * 0.018,
        cx + bodyH * 0.2 - (wi5 + 1) * bodyH * 0.08, feetY - bodyH * 0.1);
    }
    ctx.closePath();
    ctx.fillStyle = main; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(100,116,139,0.45)'; ctx.lineWidth = bodyH * 0.012;
    ctx.stroke();
    /* arms */
    ctx.strokeStyle = main; ctx.lineWidth = bodyH * 0.075;
    var armWave = Math.sin(t * 3 + cx) * 0.16;
    [-1, 1].forEach(function (sd) {
      ctx.beginPath();
      ctx.moveTo(cx + sd * bodyH * 0.17, headCY + headR * 1.25);
      ctx.quadraticCurveTo(cx + sd * bodyH * 0.32, headCY + headR * 1.9,
        cx + sd * bodyH * (0.3 + armWave * sd), headCY + headR * 2.6);
      ctx.stroke();
      circle(ctx, cx + sd * bodyH * (0.3 + armWave * sd), headCY + headR * 2.62,
        bodyH * 0.038, '#e0f2fe');
    });

    /* variant details */
    if (ch.kind === 'petni') {
      /* long black hair over shoulders + white sari hint */
      ctx.fillStyle = '#111827';
      rr(ctx, cx - headR * 1.25, headCY - headR * 0.9, headR * 0.55, bodyH * 0.52, headR * 0.4); ctx.fill();
      rr(ctx, cx + headR * 0.7, headCY - headR * 0.9, headR * 0.55, bodyH * 0.52, headR * 0.4); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.25, headR * 1.08, Math.PI, 0);
      ctx.fillStyle = '#111827'; ctx.fill();
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = bodyH * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.14, headCY + headR * 1.3);
      ctx.lineTo(cx + bodyH * 0.1, feetY - bodyH * 0.16);
      ctx.stroke();
    } else if (ch.kind === 'mecho-ghost') {
      /* fish in hand */
      var fx2 = cx + dir * bodyH * 0.34, fy3 = headCY + headR * 2.75;
      ellipse(ctx, fx2, fy3, bodyH * 0.11, bodyH * 0.055, '#38bdf8');
      poly(ctx, [[fx2 - dir * bodyH * 0.1, fy3], [fx2 - dir * bodyH * 0.19, fy3 - bodyH * 0.06],
        [fx2 - dir * bodyH * 0.19, fy3 + bodyH * 0.06]], '#0284c7');
      circle(ctx, fx2 + dir * bodyH * 0.06, fy3 - bodyH * 0.015, bodyH * 0.014, '#26221f');
      ctx.strokeStyle = '#0369a1'; ctx.lineWidth = bodyH * 0.012;
      ctx.beginPath(); ctx.arc(fx2 + dir * bodyH * 0.02, fy3, bodyH * 0.035, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke();
    } else if (ch.kind === 'pukur-ghost') {
      ctx.fillStyle = 'rgba(56,189,248,0.8)';
      for (var dri = 0; dri < 6; dri++) {
        var drf = ((t * 0.7 + dri * 0.19) % 1);
        ellipse(ctx, cx + (dri - 2.5) * bodyH * 0.07,
          headCY + headR + drf * bodyH * 0.5, bodyH * 0.018, bodyH * 0.032, 'rgba(56,189,248,0.8)');
      }
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = bodyH * 0.02;
      [-0.3, 0.3].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * bodyH, feetY + bodyH * 0.04);
        ctx.quadraticCurveTo(cx + off * bodyH * 1.1, feetY - bodyH * 0.22,
          cx + off * bodyH * 0.92, feetY - bodyH * 0.4);
        ctx.stroke();
        ellipse(ctx, cx + off * bodyH * 0.92, feetY - bodyH * 0.42, bodyH * 0.03, bodyH * 0.07, '#92400e');
      });
      ellipse(ctx, cx, feetY + bodyH * 0.05, bodyH * 0.34, bodyH * 0.045, 'rgba(56,189,248,0.55)');
    } else if (ch.kind === 'gecho-ghost') {
      for (var lvi = 0; lvi < 9; lvi++) {
        var la = lvi / 9 * Math.PI * 2;
        ellipse(ctx, cx + Math.cos(la) * headR * 1.15,
          headCY - headR * 0.35 + Math.sin(la) * headR * 0.7,
          bodyH * 0.045, bodyH * 0.026, lvi % 2 ? '#22c55e' : '#15803d');
      }
      ctx.strokeStyle = '#65a30d'; ctx.lineWidth = bodyH * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.16, headCY + headR * 1.2);
      ctx.quadraticCurveTo(cx, headCY + headR * 2.1, cx + bodyH * 0.15, feetY - bodyH * 0.18);
      ctx.stroke();
    } else if (ch.kind === 'bachcha-ghost') {
      circle(ctx, cx - headR * 0.95, headCY - headR * 0.75, headR * 0.34, '#111827');
      circle(ctx, cx + headR * 0.95, headCY - headR * 0.75, headR * 0.34, '#111827');
      circle(ctx, cx - headR * 0.95, headCY - headR * 0.75, headR * 0.15, '#f472b6');
      circle(ctx, cx + headR * 0.95, headCY - headR * 0.75, headR * 0.15, '#f472b6');
      /* small doll in hand */
      circle(ctx, cx + bodyH * 0.3, headCY + headR * 2.85, bodyH * 0.045, '#f2c79b');
      poly(ctx, [[cx + bodyH * 0.27, headCY + headR * 3.05], [cx + bodyH * 0.33, headCY + headR * 3.05],
        [cx + bodyH * 0.37, headCY + headR * 3.55], [cx + bodyH * 0.23, headCY + headR * 3.55]], '#ec4899');
    } else if (ch.kind === 'brahmaditya') {
      /* sacred thread + dhuti hint + tuft */
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = bodyH * 0.028;
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.13, headCY + headR * 1.15);
      ctx.lineTo(cx + bodyH * 0.14, feetY - bodyH * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      poly(ctx, [[cx - bodyH * 0.17, feetY - bodyH * 0.34], [cx + bodyH * 0.17, feetY - bodyH * 0.34],
        [cx + bodyH * 0.19, feetY - bodyH * 0.1], [cx - bodyH * 0.19, feetY - bodyH * 0.1]], '#fef3c7');
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = bodyH * 0.016;
      ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.19, feetY - bodyH * 0.13);
      ctx.lineTo(cx + bodyH * 0.19, feetY - bodyH * 0.13); ctx.stroke();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = bodyH * 0.03;
      ctx.beginPath(); ctx.moveTo(cx, headCY - headR * 1.05);
      ctx.quadraticCurveTo(cx + bodyH * 0.06, headCY - headR * 1.5, cx + bodyH * 0.12, headCY - headR * 1.35);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - headR * 0.07, headCY - headR * 0.62, headR * 0.14, headR * 0.4);
    } else if (ch.kind === 'shoshan-ghost') {
      ctx.fillStyle = '#292524';
      rr(ctx, cx - bodyH * 0.42, feetY - bodyH * 0.05, bodyH * 0.2, bodyH * 0.05, 4); ctx.fill();
      rr(ctx, cx + bodyH * 0.22, feetY - bodyH * 0.05, bodyH * 0.2, bodyH * 0.05, 4); ctx.fill();
    }

    /* face: glowing eyes + speaking mouth */
    var eyeY = headCY - headR * 0.05;
    [-1, 1].forEach(function (sd) {
      circle(ctx, cx + sd * headR * 0.38, eyeY, headR * 0.21, '#1e293b');
      circle(ctx, cx + sd * headR * 0.38, eyeY, headR * 0.1,
        ch.kind === 'shoshan-ghost' || ch.kind === 'petni' ? '#ef4444' : '#facc15');
    });
    ctx.strokeStyle = '#334155'; ctx.lineWidth = headR * 0.08; ctx.lineCap = 'round';
    [-1, 1].forEach(function (sd) {
      ctx.beginPath();
      ctx.moveTo(cx + sd * headR * 0.18, eyeY - headR * 0.42);
      ctx.lineTo(cx + sd * headR * 0.58, eyeY - headR * 0.28);
      ctx.stroke();
    });
    ghostMouth(ctx, cx, headCY + headR * 0.48, headR * 0.62, ch, t);
    ctx.globalAlpha = 0.4;
    ellipse(ctx, cx - headR * 0.62, headCY + headR * 0.34, headR * 0.18, headR * 0.11, '#93c5fd');
    ellipse(ctx, cx + headR * 0.62, headCY + headR * 0.34, headR * 0.18, headR * 0.11, '#93c5fd');
    ctx.globalAlpha = 1;
    return { cx: cx, headTopY: headCY - headR * 1.45, headR: headR, bodyH: bodyH };
  }

  function drawAnimal36(ctx, W, H, groundY, ch, t) {
    var bodyH = H * 0.42 * ch.scale;
    var cx = ch.x * W;
    var dir = ch.flip ? -1 : 1;
    /* Phase 37: walk/run crossing + gait bob (legacy idle bob unchanged) */
    var a37walk = ch.action === 'walk' || ch.action === 'run';
    if (a37walk && typeof ch._progress === 'number') {
      cx += dir * (clamp(ch._progress, 0, 1) - 0.5) * W * (ch.action === 'run' ? 0.58 : 0.38);
      cx = clamp(cx, W * 0.07, W * 0.93);
    }
    var a37freq = ch.walkStyle === 'hurried' ? 11.5 : ch.walkStyle === 'hopping' ? 6.4
      : ch.walkStyle === 'slow' ? 3.6 : ch.walkStyle === 'sneaky' ? 8.6 : 7;
    var feetY = groundY + H * 0.055
      - (a37walk ? Math.abs(Math.sin(t * a37freq)) * bodyH
          * (ch.walkStyle === 'hopping' ? 0.085 : ch.walkStyle === 'sneaky' ? 0.008 : 0.024) : 0);
    var main = ch.color, darkC = shade(main, 0.68), lightC = shade(main, 1.32);
    var bob = Math.sin(t * 3 + cx) * bodyH * 0.012;
    contactShadow(ctx, cx, groundY, H, bodyH, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var kind = ch.kind;
    var headR = bodyH * (kind === 'hati' ? 0.24 : kind === 'singho' ? 0.21 : 0.185);
    var headCY = feetY - bodyH * (kind === 'kochchop' ? 0.34 : 0.72) + bob;
    var bodyCY = feetY - bodyH * 0.3 + bob;

    /* tail */
    if (kind !== 'kochchop' && kind !== 'kak') {
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.045;
      ctx.beginPath();
      ctx.moveTo(cx + dir * bodyH * 0.2, bodyCY);
      ctx.quadraticCurveTo(cx + dir * bodyH * 0.42, bodyCY - bodyH * 0.12,
        cx + dir * bodyH * 0.4, bodyCY - bodyH * 0.3 + Math.sin(t * 5) * bodyH * 0.03);
      ctx.stroke();
      if (kind === 'shiyal' || kind === 'singho')
        circle(ctx, cx + dir * bodyH * 0.4, bodyCY - bodyH * 0.32, bodyH * 0.055,
          kind === 'shiyal' ? '#f8fafc' : darkC);
    }
    /* legs / feet */
    if (kind === 'kak') {
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = bodyH * 0.025;
      [-0.07, 0.07].forEach(function (off) {
        ctx.beginPath(); ctx.moveTo(cx + bodyH * off, feetY - bodyH * 0.14);
        ctx.lineTo(cx + bodyH * off, feetY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + bodyH * off - bodyH * 0.04, feetY);
        ctx.lineTo(cx + bodyH * off + bodyH * 0.05, feetY); ctx.stroke();
      });
    } else if (kind === 'kochchop') {
      [-0.17, 0.17].forEach(function (off) {
        ellipse(ctx, cx + bodyH * off, feetY - bodyH * 0.035, bodyH * 0.075, bodyH * 0.04, '#65a30d');
      });
    } else {
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.07;
      [-0.13, 0.13].forEach(function (off) {
        ctx.beginPath(); ctx.moveTo(cx + bodyH * off, bodyCY + bodyH * 0.1);
        ctx.lineTo(cx + bodyH * off, feetY - bodyH * 0.02); ctx.stroke();
        ellipse(ctx, cx + bodyH * off, feetY, bodyH * 0.06, bodyH * 0.026, darkC);
      });
    }
    /* body */
    if (kind === 'kochchop') {
      ctx.beginPath();
      ctx.arc(cx, feetY - bodyH * 0.06, bodyH * 0.3, Math.PI, 0);
      ctx.closePath(); ctx.fillStyle = '#4d7c0f'; ctx.fill();
      ctx.strokeStyle = '#365314'; ctx.lineWidth = bodyH * 0.018;
      for (var shi = -2; shi <= 2; shi++) {
        ctx.beginPath();
        ctx.arc(cx + shi * bodyH * 0.11, feetY - bodyH * 0.2, bodyH * 0.075, 0, Math.PI * 2);
        ctx.stroke();
      }
      ellipse(ctx, cx, feetY - bodyH * 0.2, bodyH * 0.1, bodyH * 0.09, '#65a30d');
    } else if (kind === 'kumir') {
      ellipse(ctx, cx, bodyCY + bodyH * 0.06, bodyH * 0.3, bodyH * 0.19, main);
      ellipse(ctx, cx, bodyCY + bodyH * 0.14, bodyH * 0.2, bodyH * 0.11, lightC);
      ctx.fillStyle = darkC;
      for (var kri = -3; kri <= 3; kri++)
        poly(ctx, [[cx + kri * bodyH * 0.07 - bodyH * 0.03, bodyCY - bodyH * 0.1],
          [cx + kri * bodyH * 0.07 + bodyH * 0.03, bodyCY - bodyH * 0.1],
          [cx + kri * bodyH * 0.07, bodyCY - bodyH * 0.19]], darkC);
    } else {
      ellipse(ctx, cx, bodyCY, bodyH * 0.23, bodyH * 0.24, main);
      ellipse(ctx, cx - bodyH * 0.07, bodyCY - bodyH * 0.1, bodyH * 0.13, bodyH * 0.1,
        'rgba(255,255,255,' + (0.22 * styleShadeMul()) + ')');
      ellipse(ctx, cx + bodyH * 0.13, bodyCY + bodyH * 0.08, bodyH * 0.1, bodyH * 0.15,
        'rgba(20,12,6,' + (0.14 * styleShadeMul()) + ')');
      ellipse(ctx, cx, bodyCY + bodyH * 0.07, bodyH * 0.15, bodyH * 0.16, lightC);
      if (kind === 'bagh') {
        ctx.strokeStyle = '#1c1917'; ctx.lineWidth = bodyH * 0.028;
        [-0.14, -0.05, 0.05, 0.14].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + bodyH * off, bodyCY - bodyH * 0.18);
          ctx.lineTo(cx + bodyH * off * 0.8, bodyCY + bodyH * 0.08);
          ctx.stroke();
        });
      }
      if (kind === 'kak') {
        var flap = Math.sin(t * 6) * bodyH * 0.03;
        ellipse(ctx, cx - bodyH * 0.2, bodyCY - bodyH * 0.04 + flap, bodyH * 0.13, bodyH * 0.2, darkC);
        ellipse(ctx, cx + bodyH * 0.2, bodyCY - bodyH * 0.04 - flap, bodyH * 0.13, bodyH * 0.2, darkC);
      } else {
        /* front paws/arms */
        ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.06;
        var pawWave = Math.sin(t * 3.4 + cx) * 0.14;
        [-1, 1].forEach(function (sd) {
          ctx.beginPath();
          ctx.moveTo(cx + sd * bodyH * 0.19, bodyCY - bodyH * 0.08);
          ctx.quadraticCurveTo(cx + sd * bodyH * 0.3, bodyCY + bodyH * 0.06,
            cx + sd * bodyH * (0.27 + pawWave * sd), bodyCY + bodyH * 0.18);
          ctx.stroke();
          circle(ctx, cx + sd * bodyH * (0.27 + pawWave * sd), bodyCY + bodyH * 0.19,
            bodyH * 0.042, lightC);
        });
      }
    }

    /* head extras behind face */
    if (kind === 'singho') {
      for (var mni = 0; mni < 14; mni++) {
        var ma = mni / 14 * Math.PI * 2;
        circle(ctx, cx + Math.cos(ma) * headR * 1.12, headCY + Math.sin(ma) * headR * 1.12,
          headR * 0.42, mni % 2 ? '#b45309' : '#92400e');
      }
    }
    if (kind === 'khorgosh') {
      [-1, 1].forEach(function (sd) {
        ellipse(ctx, cx + sd * headR * 0.45, headCY - headR * 1.55, headR * 0.3, headR * 0.95, main);
        ellipse(ctx, cx + sd * headR * 0.45, headCY - headR * 1.55, headR * 0.16, headR * 0.72, '#f9a8d4');
      });
    }
    if (kind === 'hati') {
      ellipse(ctx, cx - headR * 1.05, headCY + headR * 0.1, headR * 0.52, headR * 0.78, darkC);
      ellipse(ctx, cx + headR * 1.05, headCY + headR * 0.1, headR * 0.52, headR * 0.78, darkC);
      ellipse(ctx, cx - headR * 1.05, headCY + headR * 0.1, headR * 0.34, headR * 0.58, lightC);
      ellipse(ctx, cx + headR * 1.05, headCY + headR * 0.1, headR * 0.34, headR * 0.58, lightC);
    }
    if (kind === 'valluk' || kind === 'bagh' || kind === 'shiyal' || kind === 'idur' || kind === 'banr') {
      [-1, 1].forEach(function (sd) {
        if (kind === 'shiyal') {
          poly(ctx, [[cx + sd * headR * 0.85, headCY - headR * 0.55],
            [cx + sd * headR * 0.55, headCY - headR * 1.5],
            [cx + sd * headR * 0.1, headCY - headR * 0.85]], main);
          poly(ctx, [[cx + sd * headR * 0.62, headCY - headR * 0.78],
            [cx + sd * headR * 0.52, headCY - headR * 1.24],
            [cx + sd * headR * 0.28, headCY - headR * 0.86]], '#1c1917');
        } else {
          circle(ctx, cx + sd * headR * 0.82, headCY - headR * 0.72,
            headR * (kind === 'idur' ? 0.46 : 0.36), main);
          circle(ctx, cx + sd * headR * 0.82, headCY - headR * 0.72,
            headR * (kind === 'idur' ? 0.28 : 0.2), '#f9a8d4');
        }
      });
    }

    /* face */
    circle(ctx, cx, headCY, headR, kind === 'banr' || kind === 'kochchop' ? lightC : main);
    if (kind === 'bagh') {
      ctx.strokeStyle = '#1c1917'; ctx.lineWidth = headR * 0.09;
      [-0.5, 0, 0.5].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * headR, headCY - headR * 0.95);
        ctx.lineTo(cx + off * headR * 0.8, headCY - headR * 0.55);
        ctx.stroke();
      });
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.95, headCY + headR * 0.05);
        ctx.lineTo(cx + sd * headR * 0.62, headCY + headR * 0.18);
        ctx.stroke();
      });
    }
    if (kind === 'banr') {
      ellipse(ctx, cx, headCY + headR * 0.42, headR * 0.62, headR * 0.45, '#fde68a');
      circle(ctx, cx - headR * 1.02, headCY, headR * 0.3, lightC);
      circle(ctx, cx + headR * 1.02, headCY, headR * 0.3, lightC);
      ctx.fillStyle = darkC;
      ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.42, headR * 0.92, Math.PI, 0); ctx.fill();
    }
    if (kind === 'valluk') {
      ellipse(ctx, cx, headCY + headR * 0.45, headR * 0.55, headR * 0.42, lightC);
    }
    var eyeY = headCY - headR * 0.16, eyeDX = headR * 0.38;
    [-1, 1].forEach(function (sd) {
      circle(ctx, cx + sd * eyeDX, eyeY, headR * 0.13, '#26221f');
      circle(ctx, cx + sd * eyeDX + headR * 0.045, eyeY - headR * 0.045, headR * 0.045, '#ffffff');
    });
    /* muzzle / beak / trunk + speaking mouth */
    var mouthY = headCY + headR * 0.48;
    var mOpen = ch._mouth ? ch._mouth.open : 0.12;
    if (kind === 'kak') {
      poly(ctx, [[cx - headR * 0.34, headCY + headR * 0.08],
        [cx + headR * 0.34, headCY + headR * 0.08],
        [cx, headCY + headR * (0.62 + mOpen * 0.34)]], '#1c1917');
      poly(ctx, [[cx - headR * 0.26, headCY + headR * 0.34],
        [cx + headR * 0.26, headCY + headR * 0.34],
        [cx, headCY + headR * (0.72 + mOpen * 0.4)]], '#44403c');
    } else if (kind === 'hati') {
      ctx.strokeStyle = main; ctx.lineWidth = headR * 0.42; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, headCY + headR * 0.3);
      ctx.quadraticCurveTo(cx + Math.sin(t * 2.2) * headR * 0.2, headCY + headR * 1.05,
        cx + Math.sin(t * 2.2 + 0.7) * headR * 0.34, headCY + headR * 1.5);
      ctx.stroke();
      ctx.strokeStyle = darkC; ctx.lineWidth = headR * 0.06;
      [0.62, 0.92, 1.22].forEach(function (off) {
        ctx.beginPath();
        ctx.arc(cx + Math.sin(t * 2.2) * headR * 0.14, headCY + headR * off,
          headR * 0.2, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      });
      poly(ctx, [[cx - headR * 0.52, headCY + headR * 0.62], [cx - headR * 0.34, headCY + headR * 0.62],
        [cx - headR * 0.46, headCY + headR * 1.06]], '#ffffff');
      poly(ctx, [[cx + headR * 0.34, headCY + headR * 0.62], [cx + headR * 0.52, headCY + headR * 0.62],
        [cx + headR * 0.46, headCY + headR * 1.06]], '#ffffff');
      if (ch._mouth) ellipse(ctx, cx, headCY + headR * 0.72, headR * 0.2,
        headR * (0.05 + 0.16 * mOpen), '#7f1d1d');
    } else if (kind === 'kumir') {
      ellipse(ctx, cx, headCY + headR * 0.42, headR * 0.92, headR * 0.5, main);
      ellipse(ctx, cx, headCY + headR * 0.58, headR * 0.8, headR * 0.34, lightC);
      circle(ctx, cx - headR * 0.3, headCY + headR * 0.2, headR * 0.09, darkC);
      circle(ctx, cx + headR * 0.3, headCY + headR * 0.2, headR * 0.09, darkC);
      ctx.fillStyle = '#ffffff';
      for (var tti = -3; tti <= 3; tti++) {
        poly(ctx, [[cx + tti * headR * 0.22 - headR * 0.08, headCY + headR * 0.52],
          [cx + tti * headR * 0.22 + headR * 0.08, headCY + headR * 0.52],
          [cx + tti * headR * 0.22, headCY + headR * (0.72 + mOpen * 0.18)]], '#ffffff');
      }
      if (ch._mouth) ellipse(ctx, cx, headCY + headR * 0.66, headR * 0.42,
        headR * (0.04 + 0.14 * mOpen), '#7f1d1d');
    } else if (kind === 'khorgosh' || kind === 'idur') {
      ellipse(ctx, cx, mouthY, headR * 0.44, headR * 0.34, '#ffffff');
      poly(ctx, [[cx - headR * 0.13, headCY + headR * 0.3], [cx + headR * 0.13, headCY + headR * 0.3],
        [cx, headCY + headR * 0.46]], '#ec4899');
      ctx.fillStyle = '#ffffff';
      rr(ctx, cx - headR * 0.14, mouthY + headR * 0.08, headR * 0.28, headR * 0.3, 3); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx, mouthY + headR * 0.08);
      ctx.lineTo(cx, mouthY + headR * 0.38); ctx.stroke();
      if (ch._mouth && mOpen > 0.25)
        ellipse(ctx, cx, mouthY + headR * 0.42, headR * 0.16, headR * 0.12 * mOpen, '#7f1d1d');
      if (kind === 'idur') {
        ctx.strokeStyle = 'rgba(38,34,31,0.65)'; ctx.lineWidth = headR * 0.035;
        [-1, 1].forEach(function (sd) {
          for (var wi6 = 0; wi6 < 3; wi6++) {
            ctx.beginPath();
            ctx.moveTo(cx + sd * headR * 0.3, mouthY - headR * 0.08 + wi6 * headR * 0.13);
            ctx.lineTo(cx + sd * headR * 1.3, mouthY - headR * 0.22 + wi6 * headR * 0.2);
            ctx.stroke();
          }
        });
        ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = bodyH * 0.028;
        ctx.beginPath();
        ctx.moveTo(cx + dir * bodyH * 0.2, bodyCY + bodyH * 0.14);
        ctx.quadraticCurveTo(cx + dir * bodyH * 0.48, bodyCY + bodyH * 0.24,
          cx + dir * bodyH * 0.56, bodyCY - bodyH * 0.08);
        ctx.stroke();
      }
    } else {
      /* shiyal / singho / bagh / valluk / banr / kochchop muzzle */
      ellipse(ctx, cx, mouthY, headR * 0.52, headR * 0.4,
        kind === 'shiyal' ? '#f8fafc' : lightC);
      ellipse(ctx, cx, headCY + headR * 0.3, headR * 0.17, headR * 0.12, '#26221f');
      if (ch._mouth) {
        ellipse(ctx, cx, mouthY + headR * 0.2, headR * 0.24,
          headR * (0.05 + 0.2 * mOpen), '#7f1d1d');
        if (mOpen > 0.45)
          ellipse(ctx, cx, mouthY + headR * 0.3, headR * 0.13, headR * 0.07, '#f28b82');
      } else {
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = headR * 0.06;
        ctx.beginPath(); ctx.arc(cx, mouthY + headR * 0.02, headR * 0.24,
          Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
      if (kind === 'singho' || kind === 'bagh') {
        ctx.fillStyle = '#ffffff';
        poly(ctx, [[cx - headR * 0.3, mouthY + headR * 0.12], [cx - headR * 0.16, mouthY + headR * 0.12],
          [cx - headR * 0.23, mouthY + headR * 0.36]], '#ffffff');
        poly(ctx, [[cx + headR * 0.16, mouthY + headR * 0.12], [cx + headR * 0.3, mouthY + headR * 0.12],
          [cx + headR * 0.23, mouthY + headR * 0.36]], '#ffffff');
      }
    }
    ctx.globalAlpha = 0.35;
    ellipse(ctx, cx - headR * 0.62, headCY + headR * 0.34, headR * 0.17, headR * 0.11, '#f28b82');
    ellipse(ctx, cx + headR * 0.62, headCY + headR * 0.34, headR * 0.17, headR * 0.11, '#f28b82');
    ctx.globalAlpha = 1;
    return { cx: cx, headTopY: headCY - headR * (kind === 'khorgosh' ? 2.7 : 1.5),
      headR: headR, bodyH: bodyH };
  }

  /* ----- lying character (head on pillow, body under blanket) ----- */
  function drawLying(ctx, W, H, groundY, ch, t) {
    var u = Math.min(W, H) / 720;
    var bedW = Math.min(W * 0.52, 430 * u);
    var cx = (typeof ch._bedCx === 'number') ? ch._bedCx : ch.x * W;
    var gy = groundY + H * 0.055;
    var headR = H * 0.42 * ch.scale * 0.155 *
      (ch.ageStageExplicit ? AGE_STAGES[ch.ageStage].scale : 1);
    var headX = cx - bedW * 0.36;
    var headY = gy - 104 * u;
    /* body hint under blanket (blanket front drawn later covers most) */
    ellipse(ctx, cx, gy + 8 * u, bedW * 0.52, 14 * u, 'rgba(30,20,10,0.16)');
    ellipse(ctx, cx + bedW * 0.08, gy - 88 * u, bedW * 0.3, 26 * u,
      (ch.outfitColors && ch.outfitColors.top) || ch.color);
    ctx.strokeStyle = 'rgba(20,12,6,' + (0.16 * styleShadeMul()) + ')';
    ctx.lineWidth = 3 * u; ctx.lineCap = 'round';
    [-0.12, 0.05, 0.22].forEach(function (off) {
      ctx.beginPath();
      ctx.moveTo(cx + bedW * off, gy - 108 * u);
      ctx.quadraticCurveTo(cx + bedW * (off + 0.04), gy - 88 * u, cx + bedW * off, gy - 68 * u);
      ctx.stroke();
    });
    /* neck + head on pillow */
    headPath40(ctx, headX, headY, headR, ch.faceShape || 'round');
    ctx.fillStyle = skinFill40(ctx, headX, headY, headR, ch.skin); ctx.fill();
    var hairColor = ch.hairColor || (ch.ageStage >= 5 || ch.age === 'elder' ? '#cbd5e1' : '#2b2118');
    if (ch.outfit === 'hijab' || ch.outfit === 'burqa' || ch.outfit === 'burqa-niqab' ||
        ch.outfit === 'nurse') {
      ctx.beginPath();
      ctx.arc(headX, headY - headR * 0.1, headR * 1.14, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(headX + headR * 1.25, headY + headR * 1.15);
      ctx.quadraticCurveTo(headX, headY + headR * 1.35, headX - headR * 1.25, headY + headR * 1.15);
      ctx.closePath();
      ctx.fillStyle = shade(ch.color, 1.15); ctx.fill();
      circle(ctx, headX, headY + headR * 0.05, headR * 0.92, ch.skin);
      if (ch.outfit === 'burqa-niqab') {
        ctx.fillStyle = shade(ch.color, 0.75);
        rr(ctx, headX - headR * 0.95, headY + headR * 0.28, headR * 1.9, headR * 1.05, headR * 0.3);
        ctx.fill();
      }
    } else if (ch.outfit === 'panjabi-topi' || ch.outfit === 'muazzin' || ch.outfit === 'hafez') {
      ctx.beginPath();
      ctx.arc(headX, headY - headR * 0.3, headR * 0.92, Math.PI, 0);
      ctx.closePath(); ctx.fillStyle = '#f8fafc'; ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(headX - headR * 0.92, headY - headR * 0.36, headR * 1.84, headR * 0.13);
    } else if (ch.hair !== 'bald' && ch.ageStage < 7) {
      ctx.beginPath();
      ctx.arc(headX, headY - headR * 0.18, headR * 1.0, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(headX, headY - headR * 0.7, headX - headR, headY - headR * 0.18);
      ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
      if (ch.hair === 'bun' || ch.hair === 'long')
        circle(ctx, headX - headR * 0.95, headY - headR * 0.3, headR * 0.36, hairColor);
    }
    if (ch.beard || ch.ageStage >= 6) {
      ctx.beginPath();
      ctx.arc(headX, headY + headR * 0.36, headR * 0.76, Math.PI * 0.1, Math.PI * 0.9);
      ctx.quadraticCurveTo(headX, headY + headR * 1.45, headX - headR * 0.72, headY + headR * 0.44);
      ctx.closePath();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = ch.ageStage >= 5 ? '#e2e8f0' : '#2b2118';
      ctx.fill(); ctx.globalAlpha = 1;
      ellipse(ctx, headX, headY + headR * 0.52, headR * 0.3, headR * 0.2, ch.skin);
    }
    drawFace(ctx, headX, headY + headR * 0.06, headR * 0.92, ch, t);
    if (ch.outfit === 'burqa-niqab') {
      /* eyes-only veil over lower face */
      ctx.fillStyle = shade(ch.color, 0.75);
      rr(ctx, headX - headR * 0.92, headY + headR * 0.3, headR * 1.84, headR * 0.95, headR * 0.28);
      ctx.fill();
    }
    /* arm resting on blanket */
    ctx.strokeStyle = ch.color; ctx.lineWidth = headR * 0.42; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - bedW * 0.18, gy - 92 * u);
    ctx.quadraticCurveTo(cx - bedW * 0.02, gy - 78 * u, cx + bedW * 0.12, gy - 84 * u);
    ctx.stroke();
    circle(ctx, cx + bedW * 0.14, gy - 84 * u, headR * 0.26, ch.skin);
    return { cx: headX, headTopY: headY - headR * 1.35, headR: headR, bodyH: headR / 0.155 };
  }

  /* ---------- sets ---------- */
  function drawSetBase45(ctx, W, H, scene, localT) { /* pre-Phase-45 sets; drawSet wrapper grades time+weather */
    if (SETS44.indexOf(scene.set) >= 0) return drawSet44(ctx, W, H, scene, localT || 0); /* Phase 44 */
    if (SETS43.indexOf(scene.set) >= 0) return drawSet43(ctx, W, H, scene, localT || 0); /* Phase 43 */
    if (NEW_SETS36.indexOf(scene.set) >= 0)
      return drawSet36(ctx, W, H, scene, localT || 0);
    var tod = scene.timeOfDay;
    var dark = tod === 'night';
    var groundY = H * 0.84;
    var u = Math.min(W, H) / 720;

    if (scene.set === 'village-home-interior') {
      var wall = ctx.createLinearGradient(0, 0, 0, H);
      wall.addColorStop(0, dark ? '#3d3358' : '#f7e3c3');
      wall.addColorStop(1, dark ? '#2c2444' : '#eed3ab');
      ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
      /* floor */
      ctx.fillStyle = dark ? '#4a3626' : '#b07a45';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
      for (var i = 1; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, groundY + (H - groundY) * i / 6);
        ctx.lineTo(W, groundY + (H - groundY) * i / 6); ctx.stroke();
      }
      /* window with sky */
      var wx = W * 0.06, wy = H * 0.1, ww = W * 0.3, wh = H * 0.34;
      ctx.fillStyle = dark ? '#141c3d' : '#a8dcf7';
      rr(ctx, wx, wy, ww, wh, 10 * u); ctx.fill();
      if (dark) { circle(ctx, wx + ww * 0.72, wy + wh * 0.3, 16 * u, '#f5eeda'); }
      else { circle(ctx, wx + ww * 0.72, wy + wh * 0.3, 18 * u, '#ffd93c'); }
      ctx.fillStyle = dark ? '#1d4d2b' : '#57b96a';
      ctx.fillRect(wx, wy + wh * 0.78, ww, wh * 0.22);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7 * u;
      rr(ctx, wx, wy, ww, wh, 10 * u); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
      ctx.stroke();
      /* curtains */
      ctx.fillStyle = '#0d9488';
      poly(ctx, [[wx - 6 * u, wy - 8 * u], [wx + ww * 0.24, wy - 8 * u], [wx + ww * 0.1, wy + wh * 0.8], [wx - 6 * u, wy + wh * 0.8]], '#0d9488');
      poly(ctx, [[wx + ww + 6 * u, wy - 8 * u], [wx + ww * 0.76, wy - 8 * u], [wx + ww * 0.9, wy + wh * 0.8], [wx + ww + 6 * u, wy + wh * 0.8]], '#0d9488');
      /* wall clock + framed picture */
      circle(ctx, W * 0.86, H * 0.16, 34 * u, '#ffffff');
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.arc(W * 0.86, H * 0.16, 34 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.86, H * 0.16); ctx.lineTo(W * 0.86, H * 0.16 - 20 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.86, H * 0.16); ctx.lineTo(W * 0.86 + 15 * u, H * 0.16 + 6 * u); ctx.stroke();
      ctx.fillStyle = '#fff7e0';
      rr(ctx, W * 0.6, H * 0.08, W * 0.16, H * 0.16, 6 * u); ctx.fill();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      rr(ctx, W * 0.6, H * 0.08, W * 0.16, H * 0.16, 6 * u); ctx.stroke();
      poly(ctx, [[W * 0.615, H * 0.225], [W * 0.66, H * 0.14], [W * 0.7, H * 0.225]], '#57b96a');
      circle(ctx, W * 0.725, H * 0.125, 11 * u, '#ffd93c');
      /* sofa / bed + table */
      ctx.fillStyle = dark ? '#4c1d95' : '#7c3aed';
      rr(ctx, W * 0.04, groundY - H * 0.16, W * 0.34, H * 0.16, 16 * u); ctx.fill();
      ctx.fillStyle = dark ? '#5b21b6' : '#8b5cf6';
      rr(ctx, W * 0.04, groundY - H * 0.24, W * 0.34, H * 0.1, 16 * u); ctx.fill();
      rr(ctx, W * 0.07, groundY - H * 0.145, W * 0.13, H * 0.07, 10 * u); ctx.fillStyle = '#f59e0b'; ctx.fill();
      rr(ctx, W * 0.22, groundY - H * 0.145, W * 0.13, H * 0.07, 10 * u); ctx.fillStyle = '#14b8a6'; ctx.fill();
      ctx.fillStyle = '#7a4a21';
      rr(ctx, W * 0.68, groundY - H * 0.13, W * 0.26, H * 0.025, 4 * u); ctx.fill();
      ctx.fillRect(W * 0.7, groundY - H * 0.105, 8 * u, H * 0.105);
      ctx.fillRect(W * 0.9, groundY - H * 0.105, 8 * u, H * 0.105);
      /* teapot + cups on table */
      ellipse(ctx, W * 0.78, groundY - H * 0.155, 22 * u, 16 * u, '#e2e8f0');
      circle(ctx, W * 0.78, groundY - H * 0.175, 6 * u, '#94a3b8');
      rr(ctx, W * 0.85, groundY - H * 0.152, 20 * u, 14 * u, 4 * u); ctx.fillStyle = '#f8fafc'; ctx.fill();
      /* rug */
      ellipse(ctx, W * 0.5, H * 0.93, W * 0.34, H * 0.045, dark ? '#5b21b6' : '#db2777');
      ellipse(ctx, W * 0.5, H * 0.93, W * 0.26, H * 0.032, dark ? '#7c3aed' : '#f472b6');
      return groundY;
    }

    if (scene.set === 'hospital' || scene.set === 'lab') {
      var isLab = scene.set === 'lab';
      var wall2 = ctx.createLinearGradient(0, 0, 0, H);
      wall2.addColorStop(0, dark ? '#26314d' : (isLab ? '#e0f2fe' : '#ecfdf5'));
      wall2.addColorStop(1, dark ? '#1a2238' : (isLab ? '#bae6fd' : '#d1fae5'));
      ctx.fillStyle = wall2; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = dark ? '#334155' : '#cbd5e1';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = 'rgba(100,116,139,0.5)'; ctx.lineWidth = 2;
      for (var ti = 1; ti < 8; ti++) {
        ctx.beginPath(); ctx.moveTo(W * ti / 8, groundY); ctx.lineTo(W * ti / 8, H); ctx.stroke();
      }
      if (!isLab) {
        /* red cross sign + bed + curtain */
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.42, H * 0.06, W * 0.16, H * 0.11, 12 * u); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(W * 0.485, H * 0.075, W * 0.03, H * 0.08);
        ctx.fillRect(W * 0.455, H * 0.1, W * 0.09, H * 0.03);
        ctx.fillStyle = '#f8fafc';
        rr(ctx, W * 0.05, groundY - H * 0.13, W * 0.4, H * 0.07, 10 * u); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        rr(ctx, W * 0.05, groundY - H * 0.13, W * 0.4, H * 0.035, 10 * u); ctx.fill();
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * 0.07, groundY - H * 0.165, W * 0.11, H * 0.04, 10 * u); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * 0.07, groundY - H * 0.06, 8 * u, H * 0.06);
        ctx.fillRect(W * 0.41, groundY - H * 0.06, 8 * u, H * 0.06);
        /* IV stand */
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u;
        ctx.beginPath(); ctx.moveTo(W * 0.52, groundY); ctx.lineTo(W * 0.52, groundY - H * 0.34); ctx.stroke();
        ctx.fillStyle = 'rgba(186,230,253,0.9)';
        rr(ctx, W * 0.495, groundY - H * 0.34, W * 0.05, H * 0.09, 8 * u); ctx.fill();
        /* window */
        ctx.fillStyle = dark ? '#141c3d' : '#a8dcf7';
        rr(ctx, W * 0.74, H * 0.09, W * 0.2, H * 0.26, 10 * u); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 6 * u;
        rr(ctx, W * 0.74, H * 0.09, W * 0.2, H * 0.26, 10 * u); ctx.stroke();
      } else {
        /* lab bench, flasks, board with formula-ish scribbles */
        ctx.fillStyle = '#14532d';
        rr(ctx, W * 0.08, H * 0.07, W * 0.5, H * 0.3, 10 * u); ctx.fill();
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
        rr(ctx, W * 0.08, H * 0.07, W * 0.5, H * 0.3, 10 * u); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '700 ' + Math.round(34 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('H₂O + CO₂', W * 0.13, H * 0.15);
        ctx.fillText('E = mc²', W * 0.13, H * 0.24);
        circle(ctx, W * 0.45, H * 0.26, 26 * u, 'rgba(255,255,255,0.25)');
        ctx.fillStyle = '#475569';
        rr(ctx, W * 0.06, groundY - H * 0.16, W * 0.55, H * 0.16, 8 * u); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * 0.05, groundY - H * 0.18, W * 0.57, H * 0.025);
        /* flasks */
        [[0.16, '#22c55e'], [0.3, '#e879f9'], [0.44, '#38bdf8']].forEach(function (f) {
          var fx = W * f[0], fy = groundY - H * 0.18;
          poly(ctx, [[fx - 22 * u, fy], [fx - 7 * u, fy - 52 * u], [fx + 7 * u, fy - 52 * u], [fx + 22 * u, fy]], 'rgba(226,232,240,0.85)');
          poly(ctx, [[fx - 16 * u, fy - 2 * u], [fx - 9 * u, fy - 26 * u], [fx + 9 * u, fy - 26 * u], [fx + 16 * u, fy - 2 * u]], f[1]);
          circle(ctx, fx - 4 * u, fy - 34 * u, 4 * u, f[1]);
          circle(ctx, fx + 5 * u, fy - 44 * u, 3 * u, f[1]);
        });
        /* shelf with bottles */
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(W * 0.7, H * 0.3, W * 0.24, 7 * u);
        ['#f59e0b', '#db2777', '#0d9488', '#7c3aed'].forEach(function (c, i) {
          ctx.fillStyle = c;
          rr(ctx, W * (0.72 + i * 0.055), H * 0.3 - H * 0.075, W * 0.04, H * 0.075, 6 * u); ctx.fill();
        });
      }
      return groundY;
    }

    /* outdoor sets share sky + ground */
    drawSky(ctx, W, H, tod, scene.index + 3);
    var grass = dark ? '#14532d' : (tod === 'evening' ? '#4d8f3a' : '#5cb85c');
    var grassDark = dark ? '#0f3d21' : (tod === 'evening' ? '#3f7a2f' : '#46a046');

    if (scene.set === 'city-street') {
      /* buildings */
      var cols = ['#cbd5e1', '#fca5a5', '#fcd34d', '#93c5fd', '#c4b5fd', '#fda4af'];
      var bx = -W * 0.02;
      var r = rng(11);
      for (var bi = 0; bx < W; bi++) {
        var bw = W * (0.16 + r() * 0.1), bh = H * (0.34 + r() * 0.3);
        ctx.fillStyle = dark ? shade('#334155', 0.8 + r() * 0.5) : cols[bi % cols.length];
        ctx.fillRect(bx, groundY - bh, bw, bh);
        ctx.fillStyle = dark ? '#fde68a' : 'rgba(255,255,255,0.75)';
        for (var wy2 = groundY - bh + 16 * u; wy2 < groundY - 30 * u; wy2 += 34 * u) {
          for (var wx2 = bx + 12 * u; wx2 < bx + bw - 18 * u; wx2 += 30 * u) {
            if (!dark || r() > 0.45) ctx.fillRect(wx2, wy2, 16 * u, 20 * u);
          }
        }
        bx += bw + W * 0.012;
      }
      /* road + footpath */
      ctx.fillStyle = dark ? '#475569' : '#94a3b8';
      ctx.fillRect(0, groundY, W, H * 0.05);
      ctx.fillStyle = dark ? '#1e293b' : '#334155';
      ctx.fillRect(0, groundY + H * 0.05, W, H - groundY - H * 0.05);
      ctx.fillStyle = '#facc15';
      for (var dx = 0; dx < W; dx += W * 0.12) ctx.fillRect(dx, H * 0.945, W * 0.06, 6 * u);
      /* rickshaw-ish cart silhouette at side */
      var rx = W * 0.06, ry = groundY + H * 0.02;
      ctx.strokeStyle = dark ? '#0f172a' : '#1e293b'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(rx + 30 * u, ry, 26 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx + 110 * u, ry, 26 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#0d9488';
      rr(ctx, rx + 18 * u, ry - 62 * u, 105 * u, 40 * u, 10 * u); ctx.fill();
      poly(ctx, [[rx + 14 * u, ry - 60 * u], [rx + 70 * u, ry - 108 * u], [rx + 128 * u, ry - 60 * u]], '#f59e0b');
      return groundY + H * 0.02;
    }

    /* grass ground */
    ctx.fillStyle = grass;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = grassDark;
    ellipse(ctx, W * 0.2, H * 0.97, W * 0.4, H * 0.06, grassDark);
    ellipse(ctx, W * 0.85, H * 0.92, W * 0.35, H * 0.05, grassDark);
    /* distant hills */
    ctx.fillStyle = dark ? '#134e2a' : '#8fd694';
    ellipse(ctx, W * 0.08, groundY + 4, W * 0.42, H * 0.09, ctx.fillStyle);
    ellipse(ctx, W * 0.95, groundY + 4, W * 0.45, H * 0.11, ctx.fillStyle);
    ctx.fillStyle = grass;
    ctx.fillRect(0, groundY + H * 0.012, W, H - groundY);

    if (scene.set === 'village-home-exterior' || scene.set === 'night') {
      drawHouse(ctx, W * 0.3, groundY + H * 0.01, W * 0.42, H * 0.34,
        dark ? '#8a6d4f' : '#fdf3d8', dark ? '#7f1d1d' : '#c2410c');
      if (dark) { /* warm window glow */
        ctx.fillStyle = 'rgba(255,190,80,0.35)';
        circle(ctx, W * 0.375, groundY - H * 0.19, 44 * u, 'rgba(255,190,80,0.3)');
        circle(ctx, W * 0.62, groundY - H * 0.19, 44 * u, 'rgba(255,190,80,0.3)');
      }
      drawTree(ctx, W * 0.1, groundY + H * 0.02, u * 1.15, dark);
      drawTree(ctx, W * 0.92, groundY + H * 0.02, u * 0.95, dark);
      /* dirt path */
      poly(ctx, [[W * 0.46, groundY + H * 0.01], [W * 0.56, groundY + H * 0.01], [W * 0.66, H], [W * 0.36, H]],
        dark ? '#5b4632' : '#d9b380');
      /* fence */
      ctx.fillStyle = dark ? '#4a3626' : '#92600f';
      for (var fx = 0; fx < 5; fx++) ctx.fillRect(W * (0.02 + fx * 0.045), groundY - H * 0.055, 7 * u, H * 0.07);
      ctx.fillRect(W * 0.015, groundY - H * 0.045, W * 0.22, 6 * u);
      if (scene.set === 'night') {
        /* Phase 45: 'night village' is its own composition at every time
           (pond, hurricane lamp, fireflies) — not a copy of the yard set */
        ellipse(ctx, W * 0.86, H * 0.93, W * 0.13, H * 0.035, dark ? '#173a5e' : '#7dd3fc');
        ellipse(ctx, W * 0.86, H * 0.925, W * 0.09, H * 0.022, dark ? '#1d4d7a' : '#bae6fd');
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(W * 0.185, groundY - H * 0.16, 8 * u, H * 0.16);
        ctx.fillStyle = 'rgba(254,243,199,0.92)';
        rr(ctx, W * 0.165, groundY - H * 0.24, W * 0.045, H * 0.085, 9 * u); ctx.fill();
        ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 4 * u;
        rr(ctx, W * 0.165, groundY - H * 0.24, W * 0.045, H * 0.085, 9 * u); ctx.stroke();
        ellipse(ctx, W * 0.1875, groundY - H * 0.2, 8 * u, 15 * u, '#f59e0b');
        circle(ctx, W * 0.1875, groundY - H * 0.2, 44 * u, 'rgba(251,191,36,0.22)');
        var fr45 = rng(4517);
        for (var ffi = 0; ffi < 26; ffi++) {
          var ffx = fr45() * W, ffy = H * (0.35 + fr45() * 0.45);
          var tw45 = 0.35 + 0.65 * Math.abs(Math.sin((localT || 0) * 1.7 + ffi * 1.9));
          ctx.globalAlpha = dark || tod === 'evening' ? tw45 : tw45 * 0.45;
          circle(ctx, ffx, ffy, 4.5 * u, '#fef08a');
        }
        ctx.globalAlpha = 1;
      }
    } else if (scene.set === 'tea-stall') {
      drawTree(ctx, W * 0.93, groundY + H * 0.02, u, dark);
      /* stall: posts + tin roof + counter */
      var sx = W * 0.08, sw = W * 0.62, stop = groundY - H * 0.4;
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(sx, stop, 10 * u, H * 0.4);
      ctx.fillRect(sx + sw - 10 * u, stop, 10 * u, H * 0.4);
      poly(ctx, [[sx - W * 0.03, stop], [sx + sw / 2, stop - H * 0.1], [sx + sw + W * 0.03, stop]],
        dark ? '#155e75' : '#0e7490');
      ctx.fillStyle = dark ? '#8a6d4f' : '#fde9c8';
      ctx.fillRect(sx + 6 * u, stop + H * 0.02, sw - 12 * u, H * 0.2);
      /* shelf jars */
      var jarCols = ['#f59e0b', '#db2777', '#0d9488', '#7c3aed', '#dc2626'];
      for (var ji = 0; ji < 5; ji++) {
        ctx.fillStyle = jarCols[ji];
        rr(ctx, sx + sw * (0.08 + ji * 0.18), stop + H * 0.07, sw * 0.11, H * 0.09, 8 * u); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(sx + sw * (0.08 + ji * 0.18) + 4 * u, stop + H * 0.075, 6 * u, H * 0.08);
      }
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(sx + 4 * u, stop + H * 0.175, sw - 8 * u, 6 * u);
      /* counter */
      ctx.fillStyle = dark ? '#6b4423' : '#92600f';
      rr(ctx, sx - W * 0.01, groundY - H * 0.17, sw + W * 0.02, H * 0.17, 6 * u); ctx.fill();
      ctx.fillStyle = '#b07a45';
      ctx.fillRect(sx - W * 0.015, groundY - H * 0.185, sw + W * 0.03, H * 0.022);
      /* kettle + cups + steam */
      ellipse(ctx, sx + sw * 0.3, groundY - H * 0.215, 30 * u, 22 * u, '#cbd5e1');
      poly(ctx, [[sx + sw * 0.3 + 24 * u, groundY - H * 0.23], [sx + sw * 0.3 + 48 * u, groundY - H * 0.265], [sx + sw * 0.3 + 26 * u, groundY - H * 0.2]], '#94a3b8');
      circle(ctx, sx + sw * 0.3, groundY - H * 0.245, 7 * u, '#64748b');
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.3 + 46 * u, groundY - H * 0.28);
      ctx.quadraticCurveTo(sx + sw * 0.3 + 58 * u, groundY - H * 0.31, sx + sw * 0.3 + 46 * u, groundY - H * 0.34);
      ctx.stroke();
      for (var ci = 0; ci < 3; ci++) {
        rr(ctx, sx + sw * (0.55 + ci * 0.14), groundY - H * 0.21, 24 * u, 18 * u, 5 * u);
        ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx + sw * (0.55 + ci * 0.14) + 3 * u, groundY - H * 0.21 + 3 * u, 18 * u, 5 * u);
      }
      /* bench */
      ctx.fillStyle = '#7a4a21';
      rr(ctx, W * 0.74, groundY - H * 0.09, W * 0.22, H * 0.025, 5 * u); ctx.fill();
      ctx.fillRect(W * 0.76, groundY - H * 0.065, 8 * u, H * 0.065);
      ctx.fillRect(W * 0.92, groundY - H * 0.065, 8 * u, H * 0.065);
    } else if (scene.set === 'school') {
      var bx2 = W * 0.12, bw2 = W * 0.76, bh2 = H * 0.38;
      ctx.fillStyle = dark ? '#7c5a3a' : '#fde68a';
      rr(ctx, bx2, groundY - bh2, bw2, bh2, 8 * u); ctx.fill();
      poly(ctx, [[bx2 - W * 0.03, groundY - bh2], [bx2 + bw2 / 2, groundY - bh2 - H * 0.13], [bx2 + bw2 + W * 0.03, groundY - bh2]],
        dark ? '#7f1d1d' : '#b91c1c');
      /* sign board */
      ctx.fillStyle = '#14532d';
      rr(ctx, W * 0.36, groundY - bh2 - H * 0.055, W * 0.28, H * 0.05, 8 * u); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 ' + Math.round(30 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('স্কুল', W * 0.5, groundY - bh2 - H * 0.028);
      /* windows + door */
      ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
      [0.2, 0.36, 0.64, 0.8].forEach(function (fx) {
        rr(ctx, W * fx - W * 0.045, groundY - bh2 * 0.78, W * 0.09, bh2 * 0.42, 6 * u); ctx.fill();
      });
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4 * u;
      [0.2, 0.36, 0.64, 0.8].forEach(function (fx) {
        rr(ctx, W * fx - W * 0.045, groundY - bh2 * 0.78, W * 0.09, bh2 * 0.42, 6 * u); ctx.stroke();
      });
      ctx.fillStyle = '#5b3a1e';
      rr(ctx, W * 0.455, groundY - bh2 * 0.62, W * 0.09, bh2 * 0.62, 6 * u); ctx.fill();
      /* flag pole */
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(W * 0.055, groundY - H * 0.52, 6 * u, H * 0.52);
      ctx.fillStyle = '#006a4e';
      ctx.fillRect(W * 0.055 + 6 * u, groundY - H * 0.52, W * 0.11, H * 0.065);
      circle(ctx, W * 0.055 + 6 * u + W * 0.05, groundY - H * 0.52 + H * 0.0325, H * 0.021, '#f42a41');
      drawTree(ctx, W * 0.95, groundY + H * 0.02, u * 0.9, dark);
    } else if (scene.set === 'field') {
      /* rice paddy rows */
      ctx.strokeStyle = dark ? '#166534' : '#7ed957';
      ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      var r2 = rng(23);
      for (var fi = 0; fi < 130; fi++) {
        var gx = r2() * W, gy = groundY + H * 0.02 + r2() * (H - groundY - H * 0.03);
        var gh = (14 + r2() * 22) * u * (0.6 + (gy - groundY) / (H - groundY));
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx - 5 * u, gy - gh * 0.6, gx - 9 * u, gy - gh);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 2 * u, gy - gh * 0.7, gx + 3 * u, gy - gh * 1.1);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 6 * u, gy - gh * 0.6, gx + 11 * u, gy - gh * 0.9);
        ctx.stroke();
      }
      /* golden grain dots */
      ctx.fillStyle = '#facc15';
      for (var gi = 0; gi < 60; gi++) {
        var px = r2() * W, py = groundY + H * 0.03 + r2() * (H - groundY - H * 0.04);
        circle(ctx, px, py, 3.2 * u, '#facc15');
      }
      drawTree(ctx, W * 0.08, groundY + H * 0.015, u * 1.2, dark);
      /* haystack */
      poly(ctx, [[W * 0.8, groundY + H * 0.02], [W * 0.88, groundY - H * 0.16], [W * 0.96, groundY + H * 0.02]],
        dark ? '#92600f' : '#eab308');
      /* birds */
      if (!dark) {
        ctx.strokeStyle = 'rgba(51,65,85,0.8)'; ctx.lineWidth = 3.5 * u;
        [[0.3, 0.16], [0.42, 0.12], [0.62, 0.18]].forEach(function (b) {
          var bxx = W * b[0], byy = H * b[1];
          ctx.beginPath();
          ctx.moveTo(bxx - 16 * u, byy);
          ctx.quadraticCurveTo(bxx - 6 * u, byy - 10 * u, bxx, byy);
          ctx.quadraticCurveTo(bxx + 6 * u, byy - 10 * u, bxx + 16 * u, byy);
          ctx.stroke();
        });
      }
    } else if (scene.set === 'mosque-exterior') {
      var mx = W * 0.22, mw = W * 0.56, mh = H * 0.3;
      /* minaret */
      ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
      rr(ctx, W * 0.83, groundY - H * 0.58, W * 0.055, H * 0.58, 8 * u); ctx.fill();
      ctx.fillStyle = '#0d9488';
      rr(ctx, W * 0.818, groundY - H * 0.46, W * 0.08, H * 0.03, 6 * u); ctx.fill();
      poly(ctx, [[W * 0.822, groundY - H * 0.58], [W * 0.8575, groundY - H * 0.7], [W * 0.893, groundY - H * 0.58]], '#0d9488');
      circle(ctx, W * 0.8575, groundY - H * 0.715, 7 * u, '#facc15');
      /* main hall */
      ctx.fillStyle = dark ? '#e2e8f0' : '#ffffff';
      rr(ctx, mx, groundY - mh, mw, mh, 8 * u); ctx.fill();
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(mx - W * 0.01, groundY - mh - H * 0.018, mw + W * 0.02, H * 0.018);
      /* dome */
      ctx.beginPath();
      ctx.arc(W * 0.5, groundY - mh - H * 0.018, W * 0.17, Math.PI, 0);
      ctx.fillStyle = '#14b8a6'; ctx.fill();
      poly(ctx, [[W * 0.5 - 4 * u, groundY - mh - H * 0.018 - W * 0.17], [W * 0.5 + 4 * u, groundY - mh - H * 0.018 - W * 0.17], [W * 0.5, groundY - mh - H * 0.018 - W * 0.17 - 34 * u]], '#0d9488');
      circle(ctx, W * 0.5, groundY - mh - H * 0.018 - W * 0.17 - 40 * u, 8 * u, '#facc15');
      /* arched windows + door */
      function arch(cx, w2, h2, fill) {
        ctx.beginPath();
        ctx.moveTo(cx - w2 / 2, groundY);
        ctx.lineTo(cx - w2 / 2, groundY - h2 + w2 / 2);
        ctx.arc(cx, groundY - h2 + w2 / 2, w2 / 2, Math.PI, 0);
        ctx.lineTo(cx + w2 / 2, groundY);
        ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
      }
      arch(W * 0.5, W * 0.13, mh * 0.78, '#5b3a1e');
      [0.32, 0.68].forEach(function (fx) {
        arch(W * fx, W * 0.085, mh * 0.62, dark ? '#fde68a' : '#bae6fd');
      });
      drawTree(ctx, W * 0.09, groundY + H * 0.02, u, dark);
      /* path */
      poly(ctx, [[W * 0.455, groundY + H * 0.005], [W * 0.545, groundY + H * 0.005], [W * 0.64, H], [W * 0.36, H]],
        dark ? '#64748b' : '#e7e5e4');
    } else if (scene.set === 'market') {
      /* row of small shops with awnings + crates */
      var shopCols = ['#f59e0b', '#db2777', '#0d9488', '#7c3aed'];
      for (var si = 0; si < 4; si++) {
        var shx = W * (0.02 + si * 0.245), shw = W * 0.23, shh = H * 0.34;
        ctx.fillStyle = dark ? shade('#475569', 0.9) : '#fef3c7';
        rr(ctx, shx, groundY - shh, shw, shh, 6 * u); ctx.fill();
        poly(ctx, [[shx - 6 * u, groundY - shh + H * 0.045], [shx + shw + 6 * u, groundY - shh + H * 0.045],
          [shx + shw - 4 * u, groundY - shh - H * 0.02], [shx + 4 * u, groundY - shh - H * 0.02]], shopCols[si]);
        ctx.fillStyle = dark ? '#1e293b' : '#fff7e0';
        rr(ctx, shx + shw * 0.12, groundY - shh * 0.68, shw * 0.76, shh * 0.5, 6 * u); ctx.fill();
        /* goods dots */
        var gr = rng(si + 5);
        for (var gd = 0; gd < 14; gd++) {
          circle(ctx, shx + shw * (0.18 + gr() * 0.64), groundY - shh * (0.24 + gr() * 0.38),
            7 * u, shopCols[(si + gd) % 4]);
        }
        ctx.fillStyle = '#92600f';
        rr(ctx, shx + shw * 0.08, groundY - H * 0.075, shw * 0.84, H * 0.075, 5 * u); ctx.fill();
      }
      poly(ctx, [[W * 0.3, groundY + H * 0.01], [W * 0.7, groundY + H * 0.01], [W * 0.85, H], [W * 0.15, H]],
        dark ? '#5b4632' : '#d9b380');
    } else if (scene.set === 'river') {
      /* wide river band + boat + far bank trees */
      ctx.fillStyle = dark ? '#1e3a5f' : '#38bdf8';
      ctx.fillRect(0, groundY - H * 0.16, W, H * 0.17);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      var rr2 = rng(31);
      for (var wi = 0; wi < 22; wi++) {
        var wx3 = rr2() * W, wy3 = groundY - H * 0.14 + rr2() * H * 0.13;
        ctx.beginPath(); ctx.moveTo(wx3, wy3);
        ctx.quadraticCurveTo(wx3 + 18 * u, wy3 - 7 * u, wx3 + 36 * u, wy3); ctx.stroke();
      }
      drawTree(ctx, W * 0.08, groundY - H * 0.15, u * 0.8, dark);
      drawTree(ctx, W * 0.9, groundY - H * 0.15, u * 0.7, dark);
      /* boat */
      var bx3 = W * 0.62, by3 = groundY - H * 0.045;
      poly(ctx, [[bx3 - 90 * u, by3], [bx3 + 90 * u, by3], [bx3 + 58 * u, by3 + 34 * u], [bx3 - 58 * u, by3 + 34 * u]], '#92600f');
      ctx.fillStyle = '#f8fafc';
      poly(ctx, [[bx3, by3 - 6 * u], [bx3, by3 - 105 * u], [bx3 + 62 * u, by3 - 6 * u]], '#f8fafc');
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(bx3, by3); ctx.lineTo(bx3, by3 - 112 * u); ctx.stroke();
      /* sandy near bank */
      ctx.fillStyle = dark ? '#8a6d4f' : '#fde68a';
      ctx.fillRect(0, groundY + H * 0.01, W, H - groundY);
    } else if (scene.set === 'forest') {
      var fr = rng(47);
      for (var fi2 = 0; fi2 < 9; fi2++) {
        drawTree(ctx, W * (0.04 + fi2 * 0.115 + fr() * 0.03), groundY + H * 0.015,
          u * (0.85 + fr() * 0.7), dark);
      }
      /* bushes + flowers */
      for (var bu = 0; bu < 7; bu++) {
        ellipse(ctx, W * (0.06 + bu * 0.14), groundY + H * 0.045, 44 * u, 24 * u, dark ? '#14532d' : '#2e9e4f');
      }
      var fl = ['#f472b6', '#facc15', '#ffffff', '#fb923c'];
      for (var fw = 0; fw < 26; fw++) {
        circle(ctx, fr() * W, groundY + H * 0.03 + fr() * (H - groundY - H * 0.05), 4.5 * u, fl[fw % 4]);
      }
      poly(ctx, [[W * 0.44, groundY + H * 0.01], [W * 0.56, groundY + H * 0.01], [W * 0.68, H], [W * 0.32, H]],
        dark ? '#5b4632' : '#d9b380');
    } else if (scene.set === 'palace') {
      var px = W * 0.18, pw = W * 0.64, ph = H * 0.36;
      ctx.fillStyle = dark ? '#cbd5e1' : '#fff7e0';
      rr(ctx, px, groundY - ph, pw, ph, 8 * u); ctx.fill();
      /* side towers */
      [0.1, 0.84].forEach(function (fx) {
        ctx.fillStyle = dark ? '#e2e8f0' : '#ffedb8';
        rr(ctx, W * fx, groundY - ph * 1.25, W * 0.09, ph * 1.25, 8 * u); ctx.fill();
        poly(ctx, [[W * fx - 6 * u, groundY - ph * 1.25], [W * (fx + 0.045), groundY - ph * 1.25 - H * 0.11],
          [W * (fx + 0.09) + 6 * u, groundY - ph * 1.25]], '#b91c1c');
        circle(ctx, W * (fx + 0.045), groundY - ph * 1.25 - H * 0.115, 7 * u, '#facc15');
      });
      /* central dome */
      ctx.beginPath();
      ctx.arc(W * 0.5, groundY - ph, W * 0.16, Math.PI, 0);
      ctx.fillStyle = '#db2777'; ctx.fill();
      circle(ctx, W * 0.5, groundY - ph - W * 0.16 - 14 * u, 9 * u, '#facc15');
      /* arched door + windows */
      function arch2(cx, w2, h2, fill) {
        ctx.beginPath();
        ctx.moveTo(cx - w2 / 2, groundY);
        ctx.lineTo(cx - w2 / 2, groundY - h2 + w2 / 2);
        ctx.arc(cx, groundY - h2 + w2 / 2, w2 / 2, Math.PI, 0);
        ctx.lineTo(cx + w2 / 2, groundY);
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      }
      arch2(W * 0.5, W * 0.13, ph * 0.8, '#5b3a1e');
      [0.3, 0.7].forEach(function (fx) { arch2(W * fx, W * 0.08, ph * 0.6, dark ? '#fde68a' : '#bae6fd'); });
      drawTree(ctx, W * 0.05, groundY + H * 0.02, u * 0.9, dark);
      drawTree(ctx, W * 0.96, groundY + H * 0.02, u * 0.9, dark);
      poly(ctx, [[W * 0.45, groundY + H * 0.005], [W * 0.55, groundY + H * 0.005], [W * 0.66, H], [W * 0.34, H]],
        dark ? '#64748b' : '#fecdd3');
    }
    return groundY;
  }

  /* ---------- character ---------- */
  /* Phase 35: approximate lip-sync mouth for a speaking character.
     Deterministic in t (preview = scrub = render): cycles
     open -> wide -> close -> round with a speech-like envelope.
     Honest scope: timed to the scene/line, not to real phonemes. */
  function mouthAt(t, seed) {
    var shapes = ['open', 'wide', 'close', 'open', 'round', 'close', 'wide', 'open'];
    var step = Math.floor(t / 0.14 + (seed || 0) * 3);
    var shape = shapes[((step % shapes.length) + shapes.length) % shapes.length];
    var env = 0.45 + 0.55 * Math.abs(Math.sin(t * 6.3 + (seed || 0) * 1.7));
    var open = shape === 'close' ? 0.08 : shape === 'round' ? 0.55 * env : env;
    return { open: open, shape: shape };
  }

  /* ======================================================================
     Phase 44 — named-expression drawing (original). One shared painter
     for the default face and the clean-cartoon face: eyes / brows /
     mouth / extra overlay combos from EXPRESSION_DEFS44. Legacy five
     expressions never reach here (their drawing is untouched).
     ====================================================================== */
  function isNewExpr44(ch) {
    return !!ch && LEGACY_EXPRESSIONS44.indexOf(ch.expression) < 0 &&
      !!EXPRESSION_DEFS44[ch.expression];
  }
  function heart44(ctx, x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.85);
    ctx.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.62, y - s * 1.05, x, y - s * 0.38);
    ctx.bezierCurveTo(x + s * 0.62, y - s * 1.05, x + s * 1.25, y - s * 0.05, x, y + s * 0.85);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = 'rgba(90,20,40,0.55)'; ctx.lineWidth = Math.max(1.5, s * 0.14); ctx.stroke();
  }
  function star44(ctx, x, y, s, fill) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? s * 0.45 : s;
      pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
    }
    poly(ctx, pts, fill);
    ctx.strokeStyle = 'rgba(120,70,0,0.6)'; ctx.lineWidth = Math.max(1.5, s * 0.12);
    ctx.beginPath();
    pts.forEach(function (pt, i2) { if (i2) ctx.lineTo(pt[0], pt[1]); else ctx.moveTo(pt[0], pt[1]); });
    ctx.closePath(); ctx.stroke();
  }
  function drawExprEyes44(ctx, cx, eyeY, r, eyeDX, eyeRx, eyeRy, def, ch, t, gaze) {
    var kind = def.eyes;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [-1, 1].forEach(function (sd) {
      var ex = cx + sd * eyeDX;
      if (kind === 'happy-arc' || kind === 'closed' ||
          (kind === 'wink' && sd < 0)) {
        ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.075;
        ctx.beginPath();
        if (kind === 'closed') ctx.arc(ex, eyeY - r * 0.05, eyeRx * 0.95, Math.PI * 0.15, Math.PI * 0.85);
        else ctx.arc(ex, eyeY + r * 0.07, eyeRx * 0.95, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        return;
      }
      if (kind === 'heart') { heart44(ctx, ex, eyeY, eyeRx * 0.95, '#ec4899'); return; }
      if (kind === 'star') { star44(ctx, ex, eyeY, eyeRx * 1.05, '#facc15'); return; }
      if (kind === 'spiral') {
        ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.05;
        ctx.beginPath();
        for (var a = 0; a <= Math.PI * 5; a += 0.35) {
          var rad = eyeRx * 0.92 * (a / (Math.PI * 5));
          var px = ex + Math.cos(a + t * 2) * rad, py = eyeY + Math.sin(a + t * 2) * rad * 0.9;
          if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        return;
      }
      /* open-eye family */
      var rx = eyeRx * (kind === 'wide' ? 1.18 : 1);
      var ry = eyeRy * (kind === 'wide' ? 1.18 : kind === 'half' ? 0.62 :
        kind === 'sleepy' ? 0.42 : kind === 'squint' ? 0.45 : 1);
      ellipse(ctx, ex, eyeY, rx, Math.max(ry, r * 0.03), '#ffffff');
      ctx.strokeStyle = 'rgba(38,34,31,0.9)'; ctx.lineWidth = r * 0.045;
      ctx.beginPath(); ctx.ellipse(ex, eyeY, rx, Math.max(ry, r * 0.03), 0, 0, Math.PI * 2); ctx.stroke();
      var ox = (gaze || 0) + (kind === 'look-side' ? r * 0.09 : 0);
      var oy = kind === 'look-down' ? r * 0.07 : kind === 'look-up' ? -r * 0.07 :
        kind === 'teary' ? r * 0.02 : 0;
      var pr = Math.min(rx, eyeRy) * (kind === 'wide' ? 0.42 : 0.55);
      circle(ctx, ex + ox, eyeY + oy, pr, '#26222e');
      circle(ctx, ex + ox + pr * 0.38, eyeY + oy - pr * 0.42, pr * 0.34, '#ffffff');
      if (kind === 'teary') {
        circle(ctx, ex - sd * rx * 0.45, eyeY + ry * 0.45, r * 0.045, 'rgba(125,211,252,0.95)');
        ctx.strokeStyle = 'rgba(56,150,220,0.8)'; ctx.lineWidth = r * 0.04;
        ctx.beginPath(); ctx.ellipse(ex, eyeY + ry * 0.55, rx * 0.85, ry * 0.4, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
      if (kind === 'half' || kind === 'sleepy' || kind === 'squint') {
        ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.06;
        ctx.beginPath();
        ctx.moveTo(ex - rx, eyeY - ry * 0.55);
        ctx.quadraticCurveTo(ex, eyeY - ry * 1.25, ex + rx, eyeY - ry * 0.55);
        ctx.stroke();
      }
      if (ch.eyeStyle === 'big' || ch.eyeStyle === 'almond') {
        ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.04;
        for (var l = -1; l <= 1; l++) {
          ctx.beginPath();
          ctx.moveTo(ex + (l * 0.55 + sd * 0.25) * rx, eyeY - ry * 0.85);
          ctx.lineTo(ex + (l * 0.75 + sd * 0.55) * rx, eyeY - ry * 1.3);
          ctx.stroke();
        }
      }
    });
  }
  function drawExprBrows44(ctx, cx, eyeY, r, eyeDX, def, ch) {
    var kind = def.brows;
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = r * (ch.browStyle === 'thick' ? 0.11 : ch.browStyle === 'thin' ? 0.045 : 0.075);
    ctx.lineCap = 'round';
    [-1, 1].forEach(function (sd) {
      var bx = cx + sd * eyeDX, bw = r * 0.17;
      var by = eyeY - r * (kind === 'raised' ? 0.5 : 0.4);
      ctx.beginPath();
      if (kind === 'angry') { ctx.moveTo(bx - sd * bw, by + r * 0.11); ctx.lineTo(bx + sd * bw, by - r * 0.1); }
      else if (kind === 'sad' || kind === 'worried') {
        ctx.moveTo(bx - sd * bw, by - r * 0.15);
        ctx.quadraticCurveTo(bx, by - r * 0.12, bx + sd * bw, by + r * 0.07);
      } else if (kind === 'one-up' && sd > 0) {
        ctx.moveTo(bx - bw, by - r * 0.14);
        ctx.quadraticCurveTo(bx, by - r * 0.3, bx + bw, by - r * 0.14);
      } else if (kind === 'flat') { ctx.moveTo(bx - bw, by + r * 0.04); ctx.lineTo(bx + bw, by + r * 0.04); }
      else if (kind === 'raised') {
        ctx.moveTo(bx - bw, by);
        ctx.quadraticCurveTo(bx, by - r * 0.2, bx + bw, by);
      } else {
        ctx.moveTo(bx - bw, by);
        ctx.quadraticCurveTo(bx, by - r * 0.11, bx + bw, by);
      }
      ctx.stroke();
    });
  }
  function drawExprMouth44(ctx, cx, my, r, def, ch) {
    var kind = def.mouth;
    var lip = ch.mouthStyle === 'lips' ? '#c93a5e' : '#8c2b2b';
    var ink = ch.mouthStyle === 'lips' ? '#c93a5e' : '#5b3a1e';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function openMouth(w, h, teeth) {
      ctx.beginPath();
      ctx.moveTo(cx - w, my - r * 0.03);
      ctx.quadraticCurveTo(cx, my + h * 2, cx + w, my - r * 0.03);
      ctx.quadraticCurveTo(cx, my + r * 0.05, cx - w, my - r * 0.03);
      ctx.closePath(); ctx.fillStyle = lip; ctx.fill();
      ctx.strokeStyle = 'rgba(90,30,20,0.6)'; ctx.lineWidth = r * 0.04; ctx.stroke();
      if (teeth) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - w * 0.55, my - r * 0.025, w * 1.1, r * 0.055); }
      ellipse(ctx, cx, my + h * 0.95, w * 0.45, r * 0.055, '#f28b82');
    }
    if (kind === 'big-smile') openMouth(r * 0.26, r * 0.2, true);
    else if (kind === 'laugh-open') openMouth(r * 0.3, r * 0.3, true);
    else if (kind === 'grin') {
      ctx.beginPath();
      ctx.arc(cx, my - r * 0.06, r * 0.3, Math.PI * 0.12, Math.PI * 0.88);
      ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.05; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.27, my + r * 0.05); ctx.lineTo(cx + r * 0.27, my + r * 0.05); ctx.stroke();
      [-0.13, 0, 0.13].forEach(function (off) {
        ctx.beginPath(); ctx.moveTo(cx + off * r, my - r * 0.02); ctx.lineTo(cx + off * r, my + r * 0.15); ctx.stroke();
      });
    } else if (kind === 'o') {
      ellipse(ctx, cx, my + r * 0.05, r * 0.14, r * 0.19, lip);
      ellipse(ctx, cx, my + r * 0.13, r * 0.07, r * 0.05, '#f28b82');
    } else if (kind === 'small-o' || kind === 'whistle') {
      ellipse(ctx, cx, my + r * 0.03, r * 0.085, r * 0.1, lip);
      if (kind === 'whistle') {
        ctx.strokeStyle = ink; ctx.lineWidth = r * 0.045;
        ctx.beginPath(); ctx.arc(cx, my + r * 0.03, r * 0.13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      }
    } else if (kind === 'yawn') {
      ellipse(ctx, cx, my + r * 0.07, r * 0.17, r * 0.22, lip);
      ellipse(ctx, cx, my + r * 0.16, r * 0.1, r * 0.07, '#f28b82');
    } else if (kind === 'tongue') {
      openMouth(r * 0.24, r * 0.14, true);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.09, my + r * 0.12);
      ctx.quadraticCurveTo(cx - r * 0.1, my + r * 0.38, cx, my + r * 0.4);
      ctx.quadraticCurveTo(cx + r * 0.1, my + r * 0.38, cx + r * 0.09, my + r * 0.12);
      ctx.closePath(); ctx.fillStyle = '#f472b6'; ctx.fill();
      ctx.strokeStyle = 'rgba(150,40,80,0.6)'; ctx.lineWidth = r * 0.04; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, my + r * 0.16); ctx.lineTo(cx, my + r * 0.34); ctx.stroke();
    } else if (kind === 'grimace') {
      ctx.beginPath(); rr(ctx, cx - r * 0.24, my - r * 0.04, r * 0.48, r * 0.17, r * 0.06);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.05; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.24, my + r * 0.045); ctx.lineTo(cx + r * 0.24, my + r * 0.045); ctx.stroke();
      [-0.12, 0, 0.12].forEach(function (off) {
        ctx.beginPath(); ctx.moveTo(cx + off * r, my - r * 0.04); ctx.lineTo(cx + off * r, my + r * 0.13); ctx.stroke();
      });
    } else {
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.075;
      ctx.beginPath();
      if (kind === 'smile') {
        ctx.moveTo(cx - r * 0.2, my - r * 0.02);
        ctx.quadraticCurveTo(cx, my + r * 0.18, cx + r * 0.2, my - r * 0.02);
      } else if (kind === 'small-smile') {
        ctx.moveTo(cx - r * 0.12, my);
        ctx.quadraticCurveTo(cx, my + r * 0.11, cx + r * 0.12, my);
      } else if (kind === 'sad' || kind === 'frown') {
        ctx.arc(cx, my + r * (kind === 'sad' ? 0.32 : 0.26), r * 0.21, Math.PI * 1.18, Math.PI * 1.82);
      } else if (kind === 'flat') {
        ctx.moveTo(cx - r * 0.17, my + r * 0.03); ctx.lineTo(cx + r * 0.17, my + r * 0.03);
      } else if (kind === 'wavy') {
        ctx.moveTo(cx - r * 0.2, my + r * 0.04);
        ctx.quadraticCurveTo(cx - r * 0.1, my - r * 0.07, cx, my + r * 0.04);
        ctx.quadraticCurveTo(cx + r * 0.1, my + r * 0.15, cx + r * 0.2, my + r * 0.04);
      } else if (kind === 'smirk') {
        ctx.moveTo(cx - r * 0.16, my + r * 0.06);
        ctx.quadraticCurveTo(cx + r * 0.05, my + r * 0.14, cx + r * 0.22, my - r * 0.06);
      } else if (kind === 'pout') {
        ctx.arc(cx, my + r * 0.16, r * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      }
      ctx.stroke();
      if (kind === 'pout') {
        ctx.beginPath(); ctx.arc(cx, my + r * 0.2, r * 0.09, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
    }
  }
  function drawExprExtra44(ctx, cx, cy, r, eyeDX, eyeY, def, t) {
    var kind = def.extra;
    if (!kind) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (kind === 'blush') {
      [-1, 1].forEach(function (sd) {
        ellipse(ctx, cx + sd * r * 0.58, cy + r * 0.34, r * 0.24, r * 0.15, 'rgba(244,110,130,0.65)');
        ctx.strokeStyle = 'rgba(220,80,100,0.8)'; ctx.lineWidth = r * 0.04;
        [-0.08, 0, 0.08].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + sd * r * 0.5 + off * r, cy + r * 0.28);
          ctx.lineTo(cx + sd * r * 0.62 + off * r, cy + r * 0.4);
          ctx.stroke();
        });
      });
    } else if (kind === 'tears') {
      [-1, 1].forEach(function (sd) {
        for (var i = 0; i < 3; i++) {
          var fy = ((t * 0.9 + i * 0.33 + (sd > 0 ? 0.16 : 0)) % 1);
          var tx = cx + sd * (eyeDX + r * 0.16), ty = eyeY + r * 0.18 + fy * r * 0.55;
          ctx.beginPath();
          ctx.moveTo(tx, ty - r * 0.11);
          ctx.quadraticCurveTo(tx - r * 0.09, ty + r * 0.06, tx, ty + r * 0.1);
          ctx.quadraticCurveTo(tx + r * 0.09, ty + r * 0.06, tx, ty - r * 0.11);
          ctx.closePath();
          ctx.fillStyle = 'rgba(96,190,250,' + (0.95 - fy * 0.5) + ')'; ctx.fill();
        }
      });
    } else if (kind === 'sweat') {
      [-1, 1].forEach(function (sd) {
        var fy2 = ((t * 0.7 + (sd > 0 ? 0.4 : 0)) % 1);
        var sx = cx + sd * r * 0.92, sy = cy - r * 0.55 + fy2 * r * 0.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 0.13);
        ctx.quadraticCurveTo(sx - r * 0.1, sy + r * 0.07, sx, sy + r * 0.12);
        ctx.quadraticCurveTo(sx + r * 0.1, sy + r * 0.07, sx, sy - r * 0.13);
        ctx.closePath(); ctx.fillStyle = 'rgba(125,211,252,0.95)'; ctx.fill();
        ctx.strokeStyle = 'rgba(2,100,170,0.6)'; ctx.lineWidth = r * 0.035; ctx.stroke();
      });
    } else if (kind === 'hearts' || kind === 'stars' || kind === 'sparkle') {
      for (var hi = 0; hi < 4; hi++) {
        var ha = hi * 1.7 + Math.sin(t * 2 + hi) * 0.15;
        var hx = cx + Math.cos(ha) * r * 1.12, hy = cy - r * 0.55 + Math.sin(ha) * r * 0.5 -
          ((t * 0.35 + hi * 0.25) % 1) * r * 0.3;
        if (kind === 'hearts') heart44(ctx, hx, hy, r * 0.13, '#f472b6');
        else star44(ctx, hx, hy, r * (kind === 'sparkle' ? 0.11 : 0.15), '#fde047');
      }
    } else if (kind === 'vein') {
      var vx = cx + r * 0.72, vy = cy - r * 0.72;
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = r * 0.07;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        ctx.beginPath();
        ctx.moveTo(vx + q[0] * r * 0.05, vy + q[1] * r * 0.05);
        ctx.quadraticCurveTo(vx + q[0] * r * 0.2, vy + q[1] * r * 0.02,
          vx + q[0] * r * 0.22, vy + q[1] * r * 0.18);
        ctx.stroke();
      });
    } else if (kind === 'zzz' || kind === 'question' || kind === 'exclaim' || kind === 'notes') {
      var glyph = kind === 'zzz' ? 'Z' : kind === 'question' ? '?' :
        kind === 'exclaim' ? '!' : '♪';
      ctx.fillStyle = kind === 'exclaim' ? '#dc2626' : kind === 'notes' ? '#7c3aed' : '#2563eb';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (var gi = 0; gi < (kind === 'zzz' || kind === 'notes' ? 3 : 1); gi++) {
        var gs2 = r * (0.42 + gi * 0.16);
        ctx.font = '800 ' + Math.round(gs2) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.fillText(glyph, cx + r * (0.95 + gi * 0.34),
          cy - r * (0.85 + gi * 0.34) + Math.sin(t * 3 + gi) * r * 0.04);
      }
    }
  }

  /* Phase 40: detailed face — iris/highlight/lashes, brow/nose/mouth
     styles, gradient blush, glasses styles. Lip-sync mouth (ch._mouth)
     and expression behaviour are preserved from Phase 35/37. */
  function drawFace(ctx, cx, cy, r, ch, t) {
    var expr = ch.expression;
    /* Phase 41 ageGroup face: babies get bigger eyes, chubbier cheeks,
       fainter brows and a smaller mouth; elders slightly smaller eyes */
    var ag41 = AGE_GROUP_DEF[ch.ageGroup] || null;
    var blink = (Math.sin(t * 1.7 + cx * 0.01) > 0.985) ? 0.12 : 1;
    var eyeY = cy - r * (ag41 && ag41.cheek > 0.75 ? 0.02 : 0.08),
      eyeDX = r * 0.345, eyeR = r * 0.13 * (ag41 ? ag41.eyeMul : 1); /* Phase 43: bigger eyes */
    var es = ch.eyeStyle || 'round';
    if (es === 'big') eyeR = r * 0.185;
    if (es === 'wide') eyeR = r * 0.15;
    if (es === 'sleepy') blink = Math.min(blink, 0.32);
    if (es === 'half') blink = Math.min(blink, 0.55);
    var irisCol = ch.eyeColor && /^#[0-9a-fA-F]{6}$/.test(ch.eyeColor) ? ch.eyeColor : '#4a2c17';
    var def44 = isNewExpr44(ch) ? EXPRESSION_DEFS44[ch.expression] : null; /* Phase 44 */
    function lashes(s, ex, er) {
      /* Phase 41: lashes fan outward from the lid edge (no crossing) */
      ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.038; ctx.lineCap = 'round';
      for (var l = -1; l <= 1; l++) {
        var bx = ex + (l * 0.62 + s * 0.18) * er;
        ctx.beginPath();
        ctx.moveTo(bx, eyeY - er * 0.78);
        ctx.quadraticCurveTo(bx + (l * 0.22 + s * 0.3) * er, eyeY - er * 1.08,
          bx + (l * 0.34 + s * 0.42) * er, eyeY - er * 1.22);
        ctx.stroke();
      }
    }
    if (def44) {
      drawExprEyes44(ctx, cx, eyeY, r, eyeDX, eyeR * (es === 'almond' ? 1.25 : 1.05),
        eyeR * 1.05, def44, ch, t, (ch._gaze || 0) * eyeR * 0.22);
    } else if (expr === 'happy' || ch.action === 'laugh') {
      ctx.strokeStyle = '#26221f'; ctx.lineWidth = r * 0.068; ctx.lineCap = 'round';
      [-1, 1].forEach(function (s) {
        ctx.beginPath();
        ctx.arc(cx + s * eyeDX, eyeY + r * 0.06, eyeR * 1.12, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        if (es === 'big' || es === 'almond') {
          /* single outer-corner flick on a happy closed eye */
          ctx.lineWidth = r * 0.045;
          ctx.beginPath();
          ctx.moveTo(cx + s * (eyeDX + eyeR * 1.02), eyeY - r * 0.015);
          ctx.quadraticCurveTo(cx + s * (eyeDX + eyeR * 1.35), eyeY - eyeR * 0.55,
            cx + s * (eyeDX + eyeR * 1.5), eyeY - eyeR * 0.95);
          ctx.stroke();
        }
      });
    } else {
      [-1, 1].forEach(function (s) {
        var ex = cx + s * eyeDX;
        if (es === 'dot') {
          circle(ctx, ex, eyeY, eyeR * 0.55, '#26221f');
          circle(ctx, ex + eyeR * 0.18, eyeY - eyeR * 0.2, eyeR * 0.16, '#ffffff');
          return;
        }
        /* eye white (almond/wide/big get a fuller white) */
        var whiteRx = eyeR * (es === 'almond' ? 1.25 : es === 'wide' ? 1.2 : 0.95);
        var whiteRy = eyeR * (es === 'almond' ? 0.78 : 1.05) * blink;
        ellipse(ctx, ex, eyeY, whiteRx, Math.max(whiteRy, eyeR * 0.1), '#ffffff');
        if (blink > 0.25) {
          /* iris + pupil + highlights, clipped to the white */
          ctx.save();
          ctx.beginPath(); ctx.ellipse(ex, eyeY, whiteRx, Math.max(whiteRy, eyeR * 0.1), 0, 0, Math.PI * 2); ctx.clip();
          var irisR = eyeR * (es === 'big' ? 0.72 : 0.62);
          var irisG = ctx.createRadialGradient(ex - irisR * 0.3, eyeY - irisR * 0.4,
            irisR * 0.15, ex, eyeY, irisR * 1.05);
          irisG.addColorStop(0, shade(irisCol, 1.65));
          irisG.addColorStop(0.6, irisCol);
          irisG.addColorStop(1, shade(irisCol, 0.62));
          var gaze43 = (ch._gaze || 0) * eyeR * 0.22; /* Phase 43 staging */
          circle(ctx, ex + gaze43, eyeY, irisR, irisG);
          circle(ctx, ex + gaze43, eyeY, irisR * 0.55, '#1c1410');
          circle(ctx, ex + irisR * 0.35, eyeY - irisR * 0.4, irisR * 0.3, '#ffffff');
          circle(ctx, ex - irisR * 0.3, eyeY + irisR * 0.35, irisR * 0.16, 'rgba(255,255,255,0.85)');
          if (es === 'starry') {
            ctx.fillStyle = '#fde047';
            poly(ctx, [[ex, eyeY - irisR * 0.85], [ex + irisR * 0.24, eyeY - irisR * 0.2],
              [ex + irisR * 0.85, eyeY], [ex + irisR * 0.24, eyeY + irisR * 0.2],
              [ex, eyeY + irisR * 0.85], [ex - irisR * 0.24, eyeY + irisR * 0.2],
              [ex - irisR * 0.85, eyeY], [ex - irisR * 0.24, eyeY - irisR * 0.2]], '#fde047');
            circle(ctx, ex + s * irisR * 1.15, eyeY - irisR * 0.9, irisR * 0.22, '#f59e0b');
            circle(ctx, ex - s * irisR * 1.05, eyeY + irisR * 0.75, irisR * 0.16, '#f59e0b');
          }
          ctx.restore();
        }
        /* upper lid line + faint lower lid (Phase 41) */
        ctx.strokeStyle = 'rgba(38,34,31,0.88)'; ctx.lineWidth = r * 0.048; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, whiteRx, Math.max(whiteRy, eyeR * 0.1), 0, Math.PI * 1.04, Math.PI * 1.96);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(120,75,45,0.35)'; ctx.lineWidth = r * 0.028;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, whiteRx * 0.92, Math.max(whiteRy, eyeR * 0.1) * 0.94, 0,
          Math.PI * 0.18, Math.PI * 0.82);
        ctx.stroke();
        /* soft eye socket shading */
        ctx.strokeStyle = 'rgba(120,75,45,0.16)'; ctx.lineWidth = r * 0.05;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - eyeR * 0.22, whiteRx * 1.08, eyeR * 0.95, 0,
          Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        if (es === 'big' || es === 'almond') lashes(s, ex, eyeR);
        if (es === 'sleepy' || es === 'half') {
          ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = r * 0.06;
          ctx.beginPath();
          ctx.arc(ex, eyeY - eyeR * 0.25, eyeR * 1.05, Math.PI * 1.08, Math.PI * 1.92);
          ctx.stroke();
        }
      });
    }
    /* brows (style + expression) */
    var brow = ch.browStyle || 'natural';
    var browFaint41 = ag41 && ag41.cheek > 0.75;
    ctx.strokeStyle = browFaint41 ? 'rgba(90,64,40,0.55)'
      : brow === 'thin' ? 'rgba(58,42,28,0.8)' : '#3a2a1c';
    ctx.lineWidth = r * (browFaint41 ? 0.04
      : brow === 'thick' ? 0.12 : brow === 'thin' ? 0.04 : 0.07);
    ctx.lineCap = 'round';
    if (def44) drawExprBrows44(ctx, cx, eyeY, r, eyeDX, def44, ch);
    else [-1, 1].forEach(function (s) {
      var bx = cx + s * eyeDX;
      var by = eyeY - r * (brow === 'raised' ? 0.42 : 0.3);
      var bw = r * (brow === 'thick' ? 0.19 : 0.15);
      var arch = brow === 'arched' ? 0.18 : brow === 'straight' ? 0.01 : 0.09;
      ctx.beginPath();
      if (expr === 'angry') { ctx.moveTo(bx - s * bw, by - r * 0.1); ctx.lineTo(bx + s * bw, by + r * 0.08); }
      else if (expr === 'sad') { ctx.moveTo(bx - s * bw, by + r * 0.06); ctx.lineTo(bx + s * bw, by - r * 0.12); }
      else if (expr === 'surprised') { ctx.moveTo(bx - bw, by - r * 0.12); ctx.quadraticCurveTo(bx, by - r * 0.26, bx + bw, by - r * 0.12); }
      else { ctx.moveTo(bx - bw, by); ctx.quadraticCurveTo(bx, by - r * arch, bx + bw, by); }
      ctx.stroke();
    });
    /* nose (styles) */
    var nose = ch.noseStyle || 'small';
    ctx.strokeStyle = 'rgba(90,50,20,0.55)'; ctx.lineWidth = r * 0.05; ctx.lineCap = 'round';
    ctx.beginPath();
    if (nose === 'button') {
      ctx.arc(cx, cy + r * 0.22, r * 0.09, Math.PI * 0.15, Math.PI * 0.85);
    } else if (nose === 'pointed' || nose === 'sharp') {
      ctx.moveTo(cx - r * 0.02, cy + r * 0.02);
      ctx.lineTo(cx + r * (nose === 'sharp' ? 0.16 : 0.12), cy + r * 0.26);
      ctx.lineTo(cx - r * 0.06, cy + r * 0.3);
    } else if (nose === 'wide') {
      ctx.moveTo(cx - r * 0.14, cy + r * 0.28);
      ctx.quadraticCurveTo(cx, cy + r * 0.14, cx + r * 0.14, cy + r * 0.28);
    } else if (nose === 'round') {
      ctx.arc(cx, cy + r * 0.2, r * 0.13, Math.PI * 0.1, Math.PI * 0.9);
    } else { /* small (legacy) */
      ctx.moveTo(cx + r * 0.03, cy + r * 0.08);
      ctx.quadraticCurveTo(cx + r * 0.12, cy + r * 0.24, cx, cy + r * 0.3);
    }
    ctx.stroke();
    if (nose === 'wide' || nose === 'round') {
      circle(ctx, cx - r * 0.09, cy + r * 0.28, r * 0.028, 'rgba(90,50,20,0.6)');
      circle(ctx, cx + r * 0.09, cy + r * 0.28, r * 0.028, 'rgba(90,50,20,0.6)');
    }
    /* cheeks: soft radial blush (Phase 37 blush flag preserved);
       Phase 41: babies/toddlers get chubby cheek volume + stronger blush */
    if (ag41 && ag41.cheek > 0) {
      [-1, 1].forEach(function (s) {
        var chx = cx + s * r * 0.52, chy = cy + r * 0.34;
        var cg = ctx.createRadialGradient(chx - r * 0.08, chy - r * 0.1, 0,
          chx, chy, r * 0.42);
        cg.addColorStop(0, 'rgba(255,240,220,' + (0.34 * ag41.cheek) + ')');
        cg.addColorStop(1, 'rgba(255,240,220,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(chx, chy, r * (0.3 + 0.14 * ag41.cheek), r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    if (ch.blush !== false) {
      var blA = ch.blush === true ? 0.55 : 0.32 + (ag41 ? ag41.cheek * 0.22 : 0); /* Phase 43 */
      var blR = r * (ch.blush === true ? 0.3 : 0.26 + (ag41 ? ag41.cheek * 0.08 : 0));
      [-1, 1].forEach(function (s) {
        var bx2 = cx + s * r * 0.54, by2 = cy + r * 0.32;
        var g = ctx.createRadialGradient(bx2, by2, 0, bx2, by2, blR);
        g.addColorStop(0, 'rgba(244,150,138,' + blA + ')');
        g.addColorStop(0.65, 'rgba(244,150,138,' + (blA * 0.45) + ')');
        g.addColorStop(1, 'rgba(244,150,138,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(bx2, by2, blR, blR * 0.66, 0, 0, Math.PI * 2); ctx.fill();
      });
    }
    /* mouth — lip-sync (ch._mouth) first, then expression x mouthStyle */
    var ms = ch.mouthStyle || 'smile';
    var mScale = (ms === 'small' ? 0.68 : ms === 'wide' || ms === 'grin' ? 1.25 : 1)
      * (ag41 && ag41.cheek > 0.75 ? 0.72 : 1);
    var lipCol = ms === 'lips' ? '#be3455' : '#7f1d1d';
    var my = cy + r * 0.48;
    if (ch._mouth && ch._mouth.open > 0.03) {
      var mo = Math.min(1, ch._mouth.open), shape = ch._mouth.shape;
      if (shape === 'round') {
        ellipse(ctx, cx, my + r * 0.06, r * (0.1 + 0.08 * mo) * mScale, r * (0.12 + 0.16 * mo), lipCol);
        ellipse(ctx, cx, my + r * 0.12, r * 0.07 * mScale, r * 0.05, '#f28b82');
      } else if (shape === 'wide') {
        ctx.beginPath();
        ctx.arc(cx, my - r * 0.1, r * (0.24 + 0.1 * mo) * mScale, Math.PI * 0.1, Math.PI * 0.9);
        ctx.closePath(); ctx.fillStyle = lipCol; ctx.fill();
        /* teeth */
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - r * 0.16 * mScale, my - r * 0.02, r * 0.32 * mScale, r * 0.07);
        ctx.beginPath();
        ctx.arc(cx, my + r * 0.08, r * 0.15 * mScale, 0, Math.PI);
        ctx.fillStyle = '#f28b82'; ctx.fill();
      } else {
        ellipse(ctx, cx, my + r * 0.05, r * 0.2 * mScale, r * (0.04 + 0.2 * mo), lipCol);
        if (mo > 0.45) ellipse(ctx, cx, my + r * 0.13, r * 0.11 * mScale, r * 0.06, '#f28b82');
      }
      if (ms === 'lips') {
        ctx.strokeStyle = '#be3455'; ctx.lineWidth = r * 0.05;
        ctx.beginPath(); ctx.ellipse(cx, my + r * 0.05, r * 0.22 * mScale, r * (0.07 + 0.2 * mo), 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (def44) {
      drawExprMouth44(ctx, cx, my, r, def44, ch);
    } else if (expr === 'happy') {
      if (ms === 'grin') {
        ctx.beginPath();
        ctx.arc(cx, my - r * 0.08, r * 0.32, Math.PI * 0.1, Math.PI * 0.9);
        ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = r * 0.045; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - r * 0.28, my + r * 0.05); ctx.lineTo(cx + r * 0.28, my + r * 0.05); ctx.stroke();
        [-0.14, 0, 0.14].forEach(function (off) {
          ctx.beginPath(); ctx.moveTo(cx + off * r, my - r * 0.03); ctx.lineTo(cx + off * r, my + r * 0.16); ctx.stroke();
        });
      } else {
        ctx.beginPath();
        ctx.arc(cx, my - r * 0.08, r * 0.3 * mScale, Math.PI * 0.12, Math.PI * 0.88);
        ctx.closePath(); ctx.fillStyle = lipCol; ctx.fill();
        ctx.fillStyle = '#ffffff';
        if (ag41 && ag41.cheek > 0.75) {
          /* baby: just two little front teeth */
          ctx.fillRect(cx - r * 0.075 * mScale, my - r * 0.005, r * 0.065 * mScale, r * 0.055);
          ctx.fillRect(cx + r * 0.012 * mScale, my - r * 0.005, r * 0.065 * mScale, r * 0.055);
        } else {
          ctx.fillRect(cx - r * 0.13 * mScale, my - r * 0.005, r * 0.26 * mScale, r * 0.045);
        }
        ctx.beginPath();
        ctx.arc(cx, my + r * 0.1, r * 0.17 * mScale, 0, Math.PI);
        ctx.fillStyle = '#f28b82'; ctx.fill();
        /* lower-lip highlight */
        ellipse(ctx, cx - r * 0.05 * mScale, my + r * 0.16, r * 0.07 * mScale, r * 0.025,
          'rgba(255,255,255,0.4)');
        if (ms === 'lips') {
          ctx.strokeStyle = '#be3455'; ctx.lineWidth = r * 0.06; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(cx, my - r * 0.06, r * 0.3 * mScale, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        }
      }
    } else if (expr === 'sad') {
      ctx.strokeStyle = ms === 'lips' ? '#be3455' : '#5b3a1e'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, my + r * 0.3, r * 0.26 * mScale, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    } else if (expr === 'angry') {
      ctx.strokeStyle = ms === 'lips' ? '#be3455' : '#5b3a1e'; ctx.lineWidth = r * 0.075; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.22 * mScale, my + r * 0.06);
      ctx.quadraticCurveTo(cx, my - r * 0.06, cx + r * 0.22 * mScale, my + r * 0.06);
      ctx.stroke();
    } else if (expr === 'surprised') {
      ellipse(ctx, cx, my + r * 0.05, r * 0.14 * mScale, r * 0.19, lipCol);
      ellipse(ctx, cx, my + r * 0.13, r * 0.08 * mScale, r * 0.06, '#f28b82');
    } else if (ms === 'grin') {
      ctx.beginPath();
      ctx.arc(cx, my - r * 0.06, r * 0.3, Math.PI * 0.12, Math.PI * 0.88);
      ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = r * 0.045; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.26, my + r * 0.06); ctx.lineTo(cx + r * 0.26, my + r * 0.06); ctx.stroke();
    } else if (ms === 'flat') {
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = r * 0.06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - r * 0.18, my + r * 0.02); ctx.lineTo(cx + r * 0.18, my + r * 0.02); ctx.stroke();
    } else {
      ctx.strokeStyle = ms === 'lips' ? '#be3455' : '#5b3a1e';
      ctx.lineWidth = r * (ms === 'lips' ? 0.09 : 0.065); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2 * mScale, my);
      ctx.quadraticCurveTo(cx, my + r * 0.13, cx + r * 0.2 * mScale, my);
      ctx.stroke();
      if (ms === 'lips') {
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.16, my - r * 0.03);
        ctx.quadraticCurveTo(cx, my + r * 0.05, cx + r * 0.16, my - r * 0.03);
        ctx.stroke();
      }
    }
    if (def44) drawExprExtra44(ctx, cx, cy, r, eyeDX, eyeY, def44, t); /* Phase 44 */
    /* glasses (styles; legacy ch.glasses -> round) */
    var gs = ch.glassesStyle || (ch.glasses ? 'round' : 'none');
    if (gs !== 'none') {
      ctx.lineWidth = r * 0.055; ctx.lineCap = 'round';
      if (gs === 'sunglasses') {
        [-1, 1].forEach(function (s) {
          ctx.fillStyle = 'rgba(15,23,42,0.92)';
          rr(ctx, cx + s * eyeDX - r * 0.26, eyeY - r * 0.17, r * 0.52, r * 0.34, r * 0.12); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = r * 0.04;
          ctx.beginPath();
          ctx.moveTo(cx + s * eyeDX - r * 0.16, eyeY + r * 0.1);
          ctx.lineTo(cx + s * eyeDX + r * 0.05, eyeY - r * 0.12);
          ctx.stroke();
        });
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = r * 0.06;
        ctx.beginPath(); ctx.moveTo(cx - eyeDX + r * 0.26, eyeY - r * 0.05);
        ctx.lineTo(cx + eyeDX - r * 0.26, eyeY - r * 0.05); ctx.stroke();
      } else if (gs === 'square' || gs === 'half') {
        ctx.strokeStyle = '#334155';
        [-1, 1].forEach(function (s) {
          if (gs === 'square') {
            rr(ctx, cx + s * eyeDX - r * 0.25, eyeY - r * 0.22, r * 0.5, r * 0.44, r * 0.08); ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(cx + s * eyeDX, eyeY - r * 0.04, r * 0.25, Math.PI * 0.05, Math.PI * 0.95);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + s * eyeDX - r * 0.25, eyeY - r * 0.04);
            ctx.lineTo(cx + s * eyeDX + r * 0.25, eyeY - r * 0.04);
            ctx.stroke();
          }
          /* temple arm */
          ctx.beginPath();
          ctx.moveTo(cx + s * (eyeDX + r * 0.25), eyeY - r * 0.08);
          ctx.lineTo(cx + s * r * 0.92, eyeY - r * 0.16);
          ctx.stroke();
        });
        ctx.beginPath(); ctx.moveTo(cx - eyeDX + r * 0.25, eyeY - r * 0.08);
        ctx.lineTo(cx + eyeDX - r * 0.25, eyeY - r * 0.08); ctx.stroke();
      } else if (gs === 'star') {
        ctx.strokeStyle = '#d97706'; ctx.fillStyle = 'rgba(253,224,71,0.35)';
        [-1, 1].forEach(function (s) {
          var gx = cx + s * eyeDX, gr = r * 0.3;
          ctx.beginPath();
          for (var k = 0; k < 10; k++) {
            var ga = -Math.PI / 2 + k * Math.PI / 5;
            var grad = k % 2 === 0 ? gr : gr * 0.48;
            var px = gx + Math.cos(ga) * grad, py = eyeY + Math.sin(ga) * grad;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
        ctx.beginPath(); ctx.moveTo(cx - eyeDX + r * 0.24, eyeY);
        ctx.lineTo(cx + eyeDX - r * 0.24, eyeY); ctx.stroke();
      } else { /* round */
        ctx.strokeStyle = '#334155';
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.arc(cx + s * eyeDX, eyeY, r * 0.24, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx + s * (eyeDX + r * 0.24), eyeY - r * 0.05);
          ctx.lineTo(cx + s * r * 0.92, eyeY - r * 0.14);
          ctx.stroke();
        });
        ctx.beginPath(); ctx.moveTo(cx - eyeDX + r * 0.24, eyeY);
        ctx.lineTo(cx + eyeDX - r * 0.24, eyeY); ctx.stroke();
      }
    }
  }

  /* Phase 40: new hairstyles (original silhouettes). cx/headCY/headR are
     the head centre/radius; the face itself is already drawn underneath
     only at the top arc, so styles cover the crown/sides, not the face. */
  var NEW_HAIR40 = ['buzz', 'mohawk', 'undercut', 'wavy', 'bob', 'pixie',
    'twin-buns', 'pigtails', 'afro', 'dreadlocks', 'topknot', 'side-braid',
    'curtain', 'fringe'];
  function drawHair40(ctx, cx, headCY, headR, style, hairColor, skin, faceShape) {
    var dark = shade(hairColor, 0.72), light = shade(hairColor, 1.35);
    function crown(drop, lift) {
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.16, headR * 1.02, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(cx, headCY - headR * (lift || 0.72), cx - headR * 1.02, headCY - headR * 0.16);
      ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
      void drop;
    }
    function strands(n, alpha) {
      ctx.strokeStyle = 'rgba(255,255,255,' + alpha + ')';
      ctx.lineWidth = headR * 0.045; ctx.lineCap = 'round';
      for (var i = 0; i < n; i++) {
        var off = (i - (n - 1) / 2) * 0.34;
        ctx.beginPath();
        ctx.moveTo(cx + off * headR - headR * 0.18, headCY - headR * 0.98);
        ctx.quadraticCurveTo(cx + off * headR, headCY - headR * 0.78,
          cx + off * headR + headR * 0.22, headCY - headR * 0.6);
        ctx.stroke();
      }
    }
    if (style === 'buzz') {
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.1, headR * 1.0, Math.PI * 1.02, Math.PI * 1.98);
      ctx.quadraticCurveTo(cx, headCY - headR * 0.62, cx - headR, headCY - headR * 0.1);
      ctx.closePath(); ctx.globalAlpha = 0.88; ctx.fillStyle = hairColor; ctx.fill();
      ctx.globalAlpha = 1;
    } else if (style === 'mohawk') {
      for (var mi = -3; mi <= 3; mi++) {
        poly(ctx, [[cx + mi * headR * 0.13 - headR * 0.09, headCY - headR * 0.72],
          [cx + mi * headR * 0.13 + headR * 0.09, headCY - headR * 0.72],
          [cx + mi * headR * 0.16, headCY - headR * (1.55 - Math.abs(mi) * 0.13)]],
          mi % 2 ? dark : hairColor);
      }
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.42, headR * 0.98, Math.PI, 0);
      ctx.closePath(); ctx.globalAlpha = 0.35; ctx.fillStyle = hairColor; ctx.fill();
      ctx.globalAlpha = 1;
    } else if (style === 'undercut') {
      crown(); strands(3, 0.3);
      ctx.fillStyle = dark;
      ctx.fillRect(cx - headR * 1.0, headCY - headR * 0.42, headR * 0.2, headR * 0.55);
      ctx.fillRect(cx + headR * 0.8, headCY - headR * 0.42, headR * 0.2, headR * 0.55);
      poly(ctx, [[cx - headR * 0.7, headCY - headR * 0.95], [cx + headR * 0.75, headCY - headR * 0.8],
        [cx + headR * 0.9, headCY - headR * 0.45], [cx - headR * 0.4, headCY - headR * 0.58]], light);
    } else if (style === 'wavy') {
      crown();
      [-1, 1].forEach(function (sd) {
        for (var wi = 0; wi < 4; wi++)
          circle(ctx, cx + sd * headR * (0.98 - wi * 0.04),
            headCY + headR * (0.05 + wi * 0.42), headR * 0.3, wi % 2 ? dark : hairColor);
      });
      strands(4, 0.28);
    } else if (style === 'bob') {
      ctx.fillStyle = hairColor;
      rr(ctx, cx - headR * 1.14, headCY - headR * 0.95, headR * 2.28, headR * 1.95, headR * 0.85); ctx.fill();
      headPath40(ctx, cx, headCY + headR * 0.08, headR * 0.9, faceShape);
      ctx.fillStyle = skinFill40(ctx, cx, headCY, headR, skin); ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.22, headR * 0.98, Math.PI, 0);
      ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
      strands(3, 0.3);
    } else if (style === 'pixie') {
      crown(0, 0.55);
      poly(ctx, [[cx - headR * 0.95, headCY - headR * 0.35], [cx + headR * 0.4, headCY - headR * 0.62],
        [cx + headR * 0.95, headCY - headR * 0.3], [cx + headR * 0.2, headCY - headR * 0.28],
        [cx - headR * 0.5, headCY - headR * 0.18]], dark);
      strands(2, 0.35);
    } else if (style === 'twin-buns') {
      crown();
      [-1, 1].forEach(function (sd) {
        circle(ctx, cx + sd * headR * 0.82, headCY - headR * 0.88, headR * 0.38, hairColor);
        circle(ctx, cx + sd * headR * 0.7, headCY - headR * 1.0, headR * 0.16, light);
        circle(ctx, cx + sd * headR * 0.82, headCY - headR * 0.88, headR * 0.13, '#f472b6');
      });
    } else if (style === 'pigtails') {
      crown();
      [-1, 1].forEach(function (sd) {
        ctx.strokeStyle = hairColor; ctx.lineWidth = headR * 0.4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.9, headCY - headR * 0.45);
        ctx.quadraticCurveTo(cx + sd * headR * 1.35, headCY + headR * 0.35,
          cx + sd * headR * 1.12, headCY + headR * 1.25);
        ctx.stroke();
        circle(ctx, cx + sd * headR * 0.92, headCY - headR * 0.48, headR * 0.17, '#f472b6');
      });
    } else if (style === 'afro') {
      for (var ai = 0; ai < 14; ai++) {
        var aa = Math.PI * (0.85 + ai * 0.1);
        circle(ctx, cx + Math.cos(aa) * headR * 0.95,
          headCY - headR * 0.25 + Math.sin(aa) * headR * 0.95,
          headR * (0.36 + (ai % 3) * 0.05), ai % 2 ? dark : hairColor);
      }
      circle(ctx, cx, headCY - headR * 0.95, headR * 0.52, hairColor);
      circle(ctx, cx - headR * 0.3, headCY - headR * 1.05, headR * 0.2, light);
    } else if (style === 'dreadlocks') {
      crown();
      for (var di = -3; di <= 3; di++) {
        if (di === 0) continue;
        ctx.strokeStyle = di % 2 ? dark : hairColor;
        ctx.lineWidth = headR * 0.17; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + di * headR * 0.28, headCY - headR * 0.82);
        ctx.quadraticCurveTo(cx + di * headR * 0.38, headCY + headR * 0.3,
          cx + di * headR * 0.33, headCY + headR * (1.15 + Math.abs(di) * 0.12));
        ctx.stroke();
        circle(ctx, cx + di * headR * 0.33, headCY + headR * (1.2 + Math.abs(di) * 0.12),
          headR * 0.09, '#facc15');
      }
    } else if (style === 'topknot') {
      crown(0, 0.6);
      circle(ctx, cx, headCY - headR * 1.22, headR * 0.34, hairColor);
      circle(ctx, cx - headR * 0.12, headCY - headR * 1.34, headR * 0.14, light);
      ctx.strokeStyle = dark; ctx.lineWidth = headR * 0.09;
      ctx.beginPath(); ctx.arc(cx, headCY - headR * 1.0, headR * 0.3, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    } else if (style === 'side-braid') {
      crown(); strands(3, 0.28);
      for (var bi = 0; bi < 6; bi++)
        circle(ctx, cx - headR * (1.0 - bi * 0.045), headCY + headR * (0.02 + bi * 0.32),
          headR * (0.27 - bi * 0.024), bi % 2 ? dark : hairColor);
      circle(ctx, cx - headR * 0.76, headCY + headR * 1.98, headR * 0.12, '#f472b6');
    } else if (style === 'curtain') {
      crown(0, 0.5);
      [-1, 1].forEach(function (sd) {
        poly(ctx, [[cx, headCY - headR * 1.02], [cx + sd * headR * 1.0, headCY - headR * 0.55],
          [cx + sd * headR * 0.92, headCY + headR * 0.05], [cx + sd * headR * 0.28, headCY - headR * 0.42]],
          sd < 0 ? hairColor : dark);
      });
      strands(2, 0.3);
    } else if (style === 'fringe') {
      crown(0, 0.45);
      ctx.fillStyle = dark;
      for (var fi = -3; fi <= 3; fi++)
        poly(ctx, [[cx + fi * headR * 0.26 - headR * 0.13, headCY - headR * 0.62],
          [cx + fi * headR * 0.26 + headR * 0.13, headCY - headR * 0.62],
          [cx + fi * headR * 0.26, headCY - headR * 0.3]], dark);
    }
  }

  /* ======================================================================
     Phase 43: "পরিষ্কার কার্টুন" (clean cartoon) style — ORIGINAL flat-vector
     renderer. Thick smooth dark outline, round head, big expressive white
     eyes with dark pupils + highlight, tiny nose, blush cheeks, capsule
     arms with round hands, simple rounded clothing shapes, flat bright
     colours, oval ground shadow. Same normalized character data as every
     other style (outfit / ageGroup / ageStage / expression / action /
     headwear / beard / glasses / colours), so saved projects render in
     this style with no data change. Selected via visualStyle
     'clean-cartoon'; dispatch happens in drawCharacter / drawAnimal.
     ====================================================================== */
  var CLEAN_OUTLINE43 = '#26222e';
  function isClean43() { return !!(CURRENT_STYLE && CURRENT_STYLE.id === 'clean-cartoon'); }

  /* outfit id -> clean garment plan (every catalogue outfit maps somewhere
     sensible; unknown ids fall back to shirt+pants) */
  function cleanOutfit43(ch) {
    var o = ch.outfit;
    function has(list) { return list.indexOf(o) >= 0; }
    var plan = { type: 'shirt', sleeve: 'long', bottom: 'pants',
      bottomColor: '#2e3a5c', cover: '', detail: '' };
    if (has(['hijab', 'madrasa-girl'])) { plan.type = 'dress'; plan.cover = 'hijab'; plan.bottom = 'none'; }
    else if (has(['burqa', 'village-burqa', 'abaya'])) { plan.type = 'dress'; plan.cover = 'hijab'; plan.bottom = 'none'; plan.detail = 'burqa'; }
    else if (o === 'burqa-niqab') { plan.type = 'dress'; plan.cover = 'niqab'; plan.bottom = 'none'; plan.detail = 'burqa'; }
    else if (has(['sari', 'sari-modern', 'village-sari', 'kone-lal-shari', 'queen', 'village-old-woman'])) {
      plan.type = 'sari'; plan.sleeve = 'short'; plan.bottom = 'none';
      if (o === 'queen') { plan.cover = 'crown'; plan.detail = 'royal'; }
      if (o === 'village-old-woman') plan.cover = 'scarf'; /* sari over head */
    }
    else if (has(['frock', 'princess', 'fairy', 'gown', 'party-dress'])) {
      plan.type = 'dress'; plan.sleeve = 'short'; plan.bottom = 'none';
      if (o === 'princess') plan.cover = 'crown';
      if (o === 'fairy') { plan.detail = 'wings'; plan.cover = 'flower'; }
      if (o === 'gown' || o === 'party-dress') plan.sleeve = 'long';
    }
    else if (o === 'skirt-top') { plan.type = 'kameez'; plan.sleeve = 'short'; plan.bottom = 'skirt'; }
    else if (has(['salwar-kameez', 'salwar-modern', 'village-salwar', 'kurti'])) {
      plan.type = 'kameez'; plan.bottom = 'salwar'; plan.bottomColor = '#f4f1ea';
    }
    else if (has(['panjabi-topi', 'muazzin', 'hafez', 'imam', 'madrasa-boy'])) {
      plan.type = 'panjabi'; plan.bottom = 'pajama'; plan.bottomColor = '#f4f1ea'; plan.cover = 'topi';
    }
    else if (o === 'panjabi') { plan.type = 'panjabi'; plan.bottom = 'pajama'; plan.bottomColor = '#f4f1ea'; }
    else if (o === 'panjabi-lungi') { plan.type = 'panjabi'; plan.bottom = 'lungi'; plan.detail = 'check-lungi'; }
    else if (has(['farmer', 'rakhal', 'gachi', 'freedom-fighter', 'fisherman', 'boatman'])) {
      plan.type = 'shirt'; plan.sleeve = 'short'; plan.bottom = 'lungi'; plan.detail = 'gamcha';
      if (o === 'fisherman') plan.sleeve = 'none';
    }
    else if (has(['lungi-shirt', 'rickshaw-puller', 'tea-stall', 'village-old-man'])) {
      plan.type = 'shirt'; plan.sleeve = 'short'; plan.bottom = 'lungi';
      if (o === 'tea-stall') plan.detail = 'apron';
    }
    else if (o === 'lungi-genji') { plan.type = 'tshirt'; plan.sleeve = 'none'; plan.bottom = 'lungi'; }
    else if (o === 'genji-halfpant') { plan.type = 'tshirt'; plan.sleeve = 'none'; plan.bottom = 'shorts'; plan.bottomColor = '#31517d'; }
    else if (o === 'baby-romper') { plan.type = 'romper'; plan.sleeve = 'short'; plan.bottom = 'none'; }
    else if (has(['halfpant-tshirt', 'shorts-tshirt'])) {
      plan.type = 'tshirt'; plan.sleeve = 'short'; plan.bottom = 'shorts'; plan.bottomColor = '#31517d';
    }
    else if (has(['tshirt-pants', 'tshirt-jeans'])) {
      plan.type = 'tshirt'; plan.sleeve = 'short';
      plan.bottomColor = o === 'tshirt-jeans' ? '#31517d' : '#475569';
    }
    else if (has(['polo-pants'])) { plan.type = 'tshirt'; plan.sleeve = 'short'; plan.detail = 'collar'; }
    else if (has(['jeans-top'])) { plan.type = 'tshirt'; plan.sleeve = 'short'; plan.bottomColor = '#31517d'; }
    else if (has(['shirt-pants', 'shirt-jeans'])) {
      plan.type = 'shirt'; plan.bottomColor = o === 'shirt-jeans' ? '#31517d' : '#3c4a63';
    }
    else if (has(['school-uniform', 'school-modern'])) {
      plan.type = 'shirt'; plan.sleeve = 'short'; plan.detail = 'tie'; plan.bottomColor = '#274268';
    }
    else if (has(['suit-tie', 'office-formal'])) { plan.type = 'suit'; plan.detail = 'tie'; plan.bottomColor = '#232936'; }
    else if (has(['blazer-pants', 'office-woman', 'jacket-pants'])) { plan.type = 'suit'; plan.bottomColor = '#2c3444'; }
    else if (o === 'hoodie-pants') { plan.type = 'hoodie'; plan.bottomColor = '#3c4a63'; }
    else if (o === 'sweater-pants') { plan.type = 'hoodie'; plan.detail = 'sweater'; plan.bottomColor = '#3c4a63'; }
    else if (o === 'doctor-coat') { plan.type = 'coat'; plan.detail = 'doctor'; }
    else if (o === 'chef') { plan.type = 'coat'; plan.detail = 'chef'; plan.cover = 'chefhat'; }
    else if (o === 'shopkeeper') { plan.type = 'shirt'; plan.sleeve = 'short'; plan.detail = 'apron'; }
    else if (o === 'nurse') { plan.type = 'dress'; plan.sleeve = 'short'; plan.bottom = 'none'; plan.cover = 'nurse'; }
    else if (o === 'surgeon') { plan.type = 'tshirt'; plan.sleeve = 'short'; plan.detail = 'scrubs'; plan.cover = 'surgcap'; plan.bottomColor = '#0f766e'; }
    else if (o === 'patient') { plan.type = 'panjabi'; plan.bottom = 'pajama'; plan.bottomColor = '#bae6fd'; }
    else if (o === 'king') { plan.type = 'dress'; plan.bottom = 'none'; plan.cover = 'crown'; plan.detail = 'royal'; }
    else if (o === 'bor-pagri') { plan.type = 'panjabi'; plan.bottom = 'pajama'; plan.bottomColor = '#f4f1ea'; plan.cover = 'pagri'; }
    else if (o === 'wizard') { plan.type = 'dress'; plan.bottom = 'none'; plan.cover = 'wizard'; }
    else if (o === 'detective') { plan.type = 'coat'; plan.cover = 'hat'; }
    else if (o === 'raincoat') { plan.type = 'dress'; plan.bottom = 'none'; plan.cover = 'hood'; }
    else if (o === 'player') { plan.type = 'tshirt'; plan.sleeve = 'short'; plan.bottom = 'shorts'; plan.bottomColor = '#f8fafc'; plan.detail = 'jersey'; }
    else if (has(['police', 'traffic-police', 'pilot', 'firefighter', 'postman'])) {
      plan.type = 'shirt'; plan.detail = 'uniform'; plan.bottomColor = '#274268';
      plan.cover = o === 'firefighter' ? 'helmet' : 'cap';
    }
    return plan;
  }

  function drawCleanCharacter43(ctx, W, H, groundY, ch, t) {
    var ag = AGE_GROUP_DEF[ch.ageGroup] || null;
    var ageScale = ag ? ag.scale
      : ch.ageStageExplicit ? AGE_STAGES[clamp(ch.ageStage == null ? 4 : ch.ageStage, 0, 7)].scale : 1;
    var action = ch.action || 'idle';
    var sitting = action === 'sit' || action === 'fishing' ||
      ch.position === 'sit-bed' || ch.position === 'sit-chair' ||
      ch.position === 'sit-floor' || ch.position === 'desk';
    var walking = action === 'walk' || action === 'run';
    var bodyH = H * 0.46 * ch.scale * ageScale * (ch.heightScale || 1);
    var cx = ch.x * W;
    var dir = ch.flip ? -1 : 1;
    if (walking && typeof ch._progress === 'number') {
      cx += dir * (clamp(ch._progress, 0, 1) - 0.5) * W * (action === 'run' ? 0.58 : 0.38);
      cx = clamp(cx, W * 0.07, W * 0.93);
    }
    if (action === 'talk' && !ch._mouth && !ch._quiet) ch._mouth = mouthAt(t, cx * 0.001);
    if (action === 'laugh') ch._mouth = { open: 0.7 + 0.3 * Math.abs(Math.sin(t * 9)), shape: 'wide' };
    var swing = walking ? Math.sin(t * (action === 'run' ? 11 : 7)) : 0;
    var bob = walking ? Math.abs(Math.sin(t * (action === 'run' ? 11 : 7))) * bodyH * 0.03
      : action === 'laugh' ? Math.abs(Math.sin(t * 9)) * bodyH * 0.025
      : action === 'arms-up' ? Math.abs(Math.sin(t * 5)) * bodyH * 0.02
      : Math.sin(t * 1.7 + cx * 0.01) * bodyH * 0.007;
    var feetY = groundY + H * 0.055 - bob;
    if (sitting) feetY = groundY + H * 0.055;
    var legMul = ag ? ag.legMul : 1;
    var hipY = sitting ? feetY - bodyH * 0.17 : feetY - bodyH * 0.40 * legMul;
    if (ch.position === 'sit-bed') hipY = groundY + H * 0.055 - bodyH * 0.24;
    else if (ch.position === 'desk' || ch.position === 'sit-chair') hipY = groundY - H * 0.055;
    var shoulderY = hipY - bodyH * 0.34;
    var stoop = ag ? bodyH * ag.stoop
      : ch.ageStage >= 7 ? bodyH * 0.05 : ch.ageStage === 6 ? bodyH * 0.028 : 0;
    if (action === 'pranam') stoop += bodyH * 0.07;
    else if (action === 'namaskar') stoop += bodyH * 0.03;
    shoulderY += stoop;
    var headMul = ag ? 1 + (ag.headMul - 1) * 0.72
      : ch.ageStage <= 1 ? 1.14 : ch.ageStage === 2 ? 1.06 : 1;
    if (ch.proportion === 'chibi') headMul *= 1.25;
    else if (ch.proportion === 'big-head') headMul *= 1.14;
    else if (ch.proportion === 'realistic') headMul *= 0.84;
    var headR = bodyH * 0.185 * headMul;
    var headCX = cx + dir * stoop * 0.7;
    var headCY = shoulderY - headR * 1.04 + stoop * 0.5;
    var widthMul = ch.build === 'thin' ? 0.8 : ch.build === 'slim' ? 0.9
      : ch.build === 'athletic' ? 1.12 : ch.build === 'chubby' ? 1.28
      : ch.build === 'heavy' ? 1.42 : 1;
    if (ag) widthMul *= ag.widthMul;
    var halfW = bodyH * 0.168 * widthMul;
    var oc = ch.outfitColors || {};
    var main = oc.top || ch.color;
    var accent = oc.accent || ch.color2 || shade(main, 1.25);
    var skin = ch.skin;
    var plan = cleanOutfit43(ch);
    var bottomColor = oc.bottom || plan.bottomColor;
    /* white garments keep a visible edge via the dark outline */
    var ol = Math.max(2, bodyH * 0.0155);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    function shape(fill, pathFn) {
      ctx.beginPath(); pathFn();
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol; ctx.stroke();
    }
    function capsule(x1, y1, x2, y2, w, fill) {
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = w + ol * 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = fill; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    function trapPath(topY, topHalf, botY, botHalf, r) {
      ctx.moveTo(cx - topHalf + r, topY);
      ctx.lineTo(cx + topHalf - r, topY);
      ctx.quadraticCurveTo(cx + topHalf, topY, cx + topHalf + (botHalf - topHalf) * 0.25, topY + r * 1.6);
      ctx.lineTo(cx + botHalf, botY - r);
      ctx.quadraticCurveTo(cx + botHalf, botY, cx + botHalf - r, botY);
      ctx.lineTo(cx - botHalf + r, botY);
      ctx.quadraticCurveTo(cx - botHalf, botY, cx - botHalf, botY - r);
      ctx.lineTo(cx - topHalf - (botHalf - topHalf) * 0.25, topY + r * 1.6);
      ctx.quadraticCurveTo(cx - topHalf, topY, cx - topHalf + r, topY);
      ctx.closePath();
    }
    function shoe(x, y) {
      shape('#33303e', function () {
        ctx.ellipse(x + dir * bodyH * 0.018, y - bodyH * 0.02,
          bodyH * 0.082, bodyH * 0.034, 0, 0, Math.PI * 2);
      });
    }
    /* oval ground shadow */
    ellipse(ctx, cx, groundY + H * 0.062, bodyH * 0.26 * (sitting ? 1.2 : 1),
      bodyH * 0.04, 'rgba(35,30,45,0.20)');

    var hairColor = ch.hairColor || (ch.ageGroup === 'old' ? '#f1f5f9'
      : ch.hair === 'grey' || ch.age === 'elder' || ch.ageStage >= 6 ? '#d7dde8'
      : ch.ageStage === 5 || ch.ageGroup === 'middle' ? '#57463a' : '#2e2119');
    var cover = plan.cover;
    var hw = ch.headwear && ch.headwear !== 'none' ? ch.headwear : '';
    if (hw) {
      cover = hw.indexOf('hijab') === 0 ? 'hijab'
        : hw === 'burqa' ? 'hijab' : hw === 'niqab' ? 'niqab'
        : hw.indexOf('topi') === 0 || hw === 'tupi' ? 'topi'
        : hw.indexOf('pagri') === 0 ? 'pagri'
        : hw.indexOf('cap') === 0 ? 'cap'
        : hw.indexOf('hat') === 0 ? 'hat'
        : hw === 'crown' ? 'crown' : hw === 'flower' ? 'flower'
        : hw === 'gamcha' ? 'gamcha' : hw === 'scarf' ? 'scarf' : cover;
    }
    if (ch.cap && !cover) cover = 'cap';
    var coverColor = ch.headwearColor || (cover === 'hijab' || cover === 'niqab' || cover === 'scarf'
      ? (plan.detail === 'burqa' ? shade(main, 0.72) : accent) : main);
    if (ch.outfit === 'madrasa-girl' && !ch.headwearColor) coverColor = '#f8fafc';

    /* fairy wings behind everything */
    if (plan.detail === 'wings') {
      [-1, 1].forEach(function (sd) {
        ctx.save(); ctx.globalAlpha = 0.75;
        shape('#bae6fd', function () {
          ctx.ellipse(cx + sd * halfW * 1.25, shoulderY + bodyH * 0.1,
            bodyH * 0.16, bodyH * 0.24, sd * 0.6, 0, Math.PI * 2);
        });
        ctx.restore();
      });
    }
    /* long hair mass behind body */
    var hair = ch.hairStyle || ch.hair || 'short';
    var longHair = !cover && ['long', 'bob', 'wavy', 'dreadlocks', 'side-braid', 'braid'].indexOf(hair) >= 0;
    if (longHair) {
      shape(hairColor, function () {
        ctx.moveTo(headCX - headR * 1.08, headCY - headR * 0.3);
        ctx.quadraticCurveTo(headCX - headR * 1.16, headCY - headR * 1.2, headCX, headCY - headR * 1.22);
        ctx.quadraticCurveTo(headCX + headR * 1.16, headCY - headR * 1.2, headCX + headR * 1.08, headCY - headR * 0.3);
        ctx.lineTo(headCX + headR * 1.02, shoulderY + bodyH * 0.26);
        ctx.quadraticCurveTo(headCX, shoulderY + bodyH * 0.36, headCX - headR * 1.02, shoulderY + bodyH * 0.26);
        ctx.closePath();
      });
    }

    /* ---------- legs / lower garment ---------- */
    var hipDX = bodyH * 0.078;
    var legW = bodyH * 0.108;
    function legPair(color, fromY) {
      [-1, 1].forEach(function (sd) {
        var ax = cx + sd * hipDX, ay = feetY - bodyH * 0.03;
        if (walking) {
          ax += (sd > 0 ? swing : -swing) * bodyH * 0.13;
          ay -= Math.max(0, sd > 0 ? -swing : swing) * bodyH * 0.045;
        }
        if (sitting && ch.position !== 'sit-floor') {
          var kx = cx + sd * hipDX * 1.5, ky = hipY + bodyH * 0.03;
          capsule(cx + sd * hipDX, hipY, kx, ky, legW, color);
          capsule(kx, ky, kx, feetY - bodyH * 0.03, legW * 0.88, color);
          shoe(kx, feetY);
        } else if (sitting) {
          capsule(cx + sd * hipDX, hipY, cx + sd * bodyH * 0.19, feetY - bodyH * 0.05, legW, color);
          shoe(cx + sd * bodyH * 0.19, feetY - bodyH * 0.01);
        } else {
          capsule(cx + sd * hipDX, fromY == null ? hipY : fromY, ax, ay, legW, color);
          shoe(ax, ay + bodyH * 0.03);
        }
      });
    }
    var hemY = null; /* long garment hem */
    if (plan.type === 'dress' || plan.type === 'sari') {
      hemY = plan.type === 'sari' || plan.detail === 'burqa' || ch.outfit === 'gown' ||
        ch.outfit === 'party-dress' || ch.outfit === 'abaya' || ch.outfit === 'hijab' ||
        ch.outfit === 'madrasa-girl' || ch.outfit === 'nurse' || ch.outfit === 'raincoat' ||
        ch.outfit === 'king' || ch.outfit === 'wizard'
        ? feetY - bodyH * 0.055 : hipY + bodyH * 0.3;
      var step = walking ? swing * bodyH * 0.07 : bodyH * 0.075;
      shoe(cx - step, feetY);
      shoe(cx + step, feetY - (walking ? Math.abs(swing) * bodyH * 0.02 : 0));
    } else if (plan.bottom === 'lungi') {
      legPair(skin, hipY + bodyH * 0.2);
    } else if (plan.bottom === 'shorts') {
      legPair(skin, hipY + bodyH * 0.1);
    } else if (plan.bottom === 'skirt') {
      legPair(skin, hipY + bodyH * 0.18);
    } else if (plan.type === 'romper') {
      legPair(skin, hipY + bodyH * 0.02);
    } else {
      legPair(bottomColor);
    }

    /* ---------- torso garment ---------- */
    var torsoBot = hipY + bodyH * 0.05;
    if (plan.type === 'dress' || plan.type === 'sari') {
      shape(main, function () { trapPath(shoulderY, halfW, hemY, bodyH * 0.235 * widthMul, bodyH * 0.05); });
      /* hem band */
      ctx.fillStyle = plan.type === 'sari' ? '#f2c14e' : shade(main, 0.8);
      ctx.fillRect(cx - bodyH * 0.235 * widthMul + ol, hemY - bodyH * 0.035,
        bodyH * 0.47 * widthMul - ol * 2, bodyH * 0.028);
      if (plan.type === 'sari') {
        /* diagonal drape with gold edge */
        shape(accent, function () {
          ctx.moveTo(cx - halfW, shoulderY + bodyH * 0.01);
          ctx.lineTo(cx - halfW * 0.15, shoulderY - bodyH * 0.01);
          ctx.lineTo(cx + bodyH * 0.17 * widthMul, hipY + bodyH * 0.16);
          ctx.lineTo(cx + bodyH * 0.02, hipY + bodyH * 0.2);
          ctx.closePath();
        });
        ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = ol * 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - halfW, shoulderY + bodyH * 0.01);
        ctx.lineTo(cx + bodyH * 0.02, hipY + bodyH * 0.2);
        ctx.stroke();
      }
      if (plan.detail === 'royal') {
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(cx - halfW, shoulderY + bodyH * 0.16, halfW * 2, bodyH * 0.03);
        circle(ctx, cx, shoulderY + bodyH * 0.1, bodyH * 0.03, '#e11d48');
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.8;
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.1, bodyH * 0.03, 0, Math.PI * 2); ctx.stroke();
      }
      if (ch.outfit === 'frock' || ch.outfit === 'princess' || ch.outfit === 'fairy') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - halfW, shoulderY + bodyH * 0.17, halfW * 2, bodyH * 0.032);
        circle(ctx, cx, shoulderY + bodyH * 0.09, bodyH * 0.026, '#ffffff');
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.8;
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.09, bodyH * 0.026, 0, Math.PI * 2); ctx.stroke();
      }
    } else {
      if (plan.type === 'panjabi' || plan.type === 'kameez') torsoBot = hipY + bodyH * 0.23;
      if (plan.type === 'coat') torsoBot = hipY + bodyH * 0.2;
      if (plan.type === 'romper') torsoBot = hipY + bodyH * 0.06;
      var torsoFill = plan.detail === 'doctor' || plan.detail === 'chef' ? '#f8fafc'
        : ch.outfit === 'imam' || ch.outfit === 'madrasa-boy' ? '#f8fafc' : main;
      shape(torsoFill, function () {
        trapPath(shoulderY, halfW, torsoBot, halfW * 1.08, bodyH * 0.055);
      });
      if (plan.bottom === 'lungi') {
        var lungiCol = plan.detail === 'check-lungi' ? '#4a7fa5' : '#1d7a8c';
        shape(lungiCol, function () {
          trapPath(hipY - bodyH * 0.01, halfW * 1.02, hipY + bodyH * 0.25, halfW * 1.14, bodyH * 0.03);
        });
        ctx.save();
        ctx.beginPath(); trapPath(hipY - bodyH * 0.01, halfW * 1.02, hipY + bodyH * 0.25, halfW * 1.14, bodyH * 0.03);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = ol * 0.9;
        for (var li = -3; li <= 3; li++) {
          ctx.beginPath();
          ctx.moveTo(cx + li * bodyH * 0.055, hipY - bodyH * 0.02);
          ctx.lineTo(cx + li * bodyH * 0.06, hipY + bodyH * 0.26);
          ctx.stroke();
        }
        for (var lj = 0; lj < 3; lj++) {
          ctx.beginPath();
          ctx.moveTo(cx - halfW * 1.2, hipY + bodyH * (0.05 + lj * 0.08));
          ctx.lineTo(cx + halfW * 1.2, hipY + bodyH * (0.05 + lj * 0.08));
          ctx.stroke();
        }
        ctx.restore();
      }
      if (plan.bottom === 'shorts') {
        shape(bottomColor, function () {
          trapPath(hipY - bodyH * 0.02, halfW * 1.0, hipY + bodyH * 0.13, halfW * 1.06, bodyH * 0.03);
        });
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol;
        ctx.beginPath(); ctx.moveTo(cx, hipY + bodyH * 0.02); ctx.lineTo(cx, hipY + bodyH * 0.13); ctx.stroke();
      }
      if (plan.bottom === 'skirt') {
        shape(accent, function () {
          trapPath(hipY - bodyH * 0.02, halfW * 0.95, hipY + bodyH * 0.22, bodyH * 0.21 * widthMul, bodyH * 0.04);
        });
      }
      /* torso details */
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.85;
      if (plan.type === 'panjabi') {
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.02);
        ctx.lineTo(cx, shoulderY + bodyH * 0.2); ctx.stroke();
        for (var bi = 0; bi < 3; bi++)
          circle(ctx, cx, shoulderY + bodyH * (0.06 + bi * 0.055), bodyH * 0.013, '#ffffff');
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.015, bodyH * 0.055, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      } else if (plan.type === 'shirt') {
        shape('#ffffff', function () {
          ctx.moveTo(cx - bodyH * 0.055, shoulderY);
          ctx.lineTo(cx + bodyH * 0.055, shoulderY);
          ctx.lineTo(cx, shoulderY + bodyH * 0.09);
          ctx.closePath();
        });
        ctx.strokeStyle = 'rgba(38,34,46,0.55)'; ctx.lineWidth = ol * 0.8;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.09);
        ctx.lineTo(cx, torsoBot - bodyH * 0.02); ctx.stroke();
        for (var bj = 0; bj < 3; bj++)
          circle(ctx, cx, shoulderY + bodyH * (0.15 + bj * 0.07), bodyH * 0.012, '#ffffff');
        if (plan.detail === 'uniform') {
          ctx.fillStyle = '#f2c14e';
          ctx.fillRect(cx - halfW, hipY - bodyH * 0.015, halfW * 2, bodyH * 0.03);
        }
      } else if (plan.type === 'tshirt') {
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.01, bodyH * 0.06, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
        if (plan.detail === 'jersey') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx - halfW, shoulderY + bodyH * 0.13, halfW * 2, bodyH * 0.045);
          circle(ctx, cx, shoulderY + bodyH * 0.23, bodyH * 0.032, '#ffffff');
        }
        if (plan.detail === 'scrubs') {
          shape(skin, function () {
            ctx.moveTo(cx - bodyH * 0.05, shoulderY);
            ctx.lineTo(cx + bodyH * 0.05, shoulderY);
            ctx.lineTo(cx, shoulderY + bodyH * 0.1);
            ctx.closePath();
          });
        }
      } else if (plan.type === 'suit') {
        shape('#f8fafc', function () {
          ctx.moveTo(cx - bodyH * 0.07, shoulderY);
          ctx.lineTo(cx + bodyH * 0.07, shoulderY);
          ctx.lineTo(cx, hipY + bodyH * 0.02);
          ctx.closePath();
        });
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - bodyH * 0.07, shoulderY); ctx.lineTo(cx - bodyH * 0.13, shoulderY + bodyH * 0.13);
        ctx.lineTo(cx - bodyH * 0.045, shoulderY + bodyH * 0.16);
        ctx.moveTo(cx + bodyH * 0.07, shoulderY); ctx.lineTo(cx + bodyH * 0.13, shoulderY + bodyH * 0.13);
        ctx.lineTo(cx + bodyH * 0.045, shoulderY + bodyH * 0.16);
        ctx.stroke();
      } else if (plan.type === 'hoodie') {
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.02, bodyH * 0.075, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
        if (plan.detail !== 'sweater') {
          shape(shade(main, 0.88), function () {
            rr(ctx, cx - halfW * 0.55, hipY - bodyH * 0.09, halfW * 1.1, bodyH * 0.09, bodyH * 0.03);
          });
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = ol;
          [-1, 1].forEach(function (sd) {
            ctx.beginPath();
            ctx.moveTo(cx + sd * bodyH * 0.035, shoulderY + bodyH * 0.07);
            ctx.lineTo(cx + sd * bodyH * 0.045, shoulderY + bodyH * 0.15);
            ctx.stroke();
          });
        }
      } else if (plan.type === 'coat') {
        shape(main, function () {
          ctx.moveTo(cx - bodyH * 0.065, shoulderY);
          ctx.lineTo(cx + bodyH * 0.065, shoulderY);
          ctx.lineTo(cx, hipY + bodyH * 0.06);
          ctx.closePath();
        });
        if (plan.detail === 'doctor') {
          ctx.strokeStyle = '#334155'; ctx.lineWidth = ol * 1.1;
          ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.06, bodyH * 0.085, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
          circle(ctx, cx + bodyH * 0.085, shoulderY + bodyH * 0.13, bodyH * 0.026, '#94a3b8');
          ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.8;
          ctx.beginPath(); ctx.arc(cx + bodyH * 0.085, shoulderY + bodyH * 0.13, bodyH * 0.026, 0, Math.PI * 2); ctx.stroke();
        }
        if (plan.detail === 'chef') {
          [-1, 1].forEach(function (sd) {
            for (var ci2 = 0; ci2 < 3; ci2++)
              circle(ctx, cx + sd * bodyH * 0.045, shoulderY + bodyH * (0.12 + ci2 * 0.08), bodyH * 0.014, '#334155');
          });
        }
      } else if (plan.type === 'kameez') {
        shape(accent, function () {
          ctx.moveTo(cx - halfW, shoulderY + bodyH * 0.02);
          ctx.lineTo(cx - halfW * 0.2, shoulderY - bodyH * 0.01);
          ctx.lineTo(cx + halfW * 0.85, hipY + bodyH * 0.18);
          ctx.lineTo(cx + halfW * 0.3, torsoBot);
          ctx.closePath();
        });
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(cx - halfW * 1.05, torsoBot - bodyH * 0.032, halfW * 2.1, bodyH * 0.026);
      } else if (plan.type === 'romper') {
        circle(ctx, cx - bodyH * 0.05, shoulderY + bodyH * 0.12, bodyH * 0.02, '#ffffff');
        circle(ctx, cx + bodyH * 0.05, shoulderY + bodyH * 0.12, bodyH * 0.02, '#ffffff');
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.8;
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.02, bodyH * 0.055, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      }
      if (plan.detail === 'tie') {
        shape('#c62828', function () {
          ctx.moveTo(cx - bodyH * 0.026, shoulderY + bodyH * 0.03);
          ctx.lineTo(cx + bodyH * 0.026, shoulderY + bodyH * 0.03);
          ctx.lineTo(cx + bodyH * 0.038, shoulderY + bodyH * 0.19);
          ctx.lineTo(cx, shoulderY + bodyH * 0.24);
          ctx.lineTo(cx - bodyH * 0.038, shoulderY + bodyH * 0.19);
          ctx.closePath();
        });
      }
      if (plan.detail === 'apron') {
        shape('#f4f1ea', function () {
          trapPath(shoulderY + bodyH * 0.1, halfW * 0.62, hipY + bodyH * 0.14, halfW * 0.78, bodyH * 0.03);
        });
      }
      if (plan.detail === 'gamcha' || (ch.accessories && ch.accessories.gamchhaShoulder)) {
        shape('#d63a2f', function () {
          ctx.moveTo(cx - halfW, shoulderY);
          ctx.lineTo(cx - halfW * 0.35, shoulderY - bodyH * 0.01);
          ctx.lineTo(cx - bodyH * 0.02, hipY + bodyH * 0.02);
          ctx.lineTo(cx - halfW * 0.72, hipY + bodyH * 0.06);
          ctx.closePath();
        });
      }
    }

    /* ---------- arms (capsule + round hand) ---------- */
    var sleeveCol = plan.detail === 'doctor' || plan.detail === 'chef' ? '#f8fafc'
      : ch.outfit === 'imam' || ch.outfit === 'madrasa-boy' ? '#f8fafc' : main;
    var armW = bodyH * 0.088;
    var armMul = ag ? ag.armMul : 1;
    function arm(side, angle, bend) {
      var sx = cx + side * halfW * 0.94, sy = shoulderY + bodyH * 0.045;
      var upper = bodyH * 0.175 * armMul, fore = bodyH * 0.165 * armMul;
      var ex = sx + Math.sin(angle) * upper, ey = sy + Math.cos(angle) * upper;
      var hx = ex + Math.sin(angle + bend) * fore, hy = ey + Math.cos(angle + bend) * fore;
      if (plan.sleeve === 'none') {
        capsule(sx, sy, ex, ey, armW * 0.92, skin);
      } else if (plan.sleeve === 'short') {
        capsule(sx, sy, ex, ey, armW * 0.92, skin);
        capsule(sx, sy, sx + (ex - sx) * 0.58, sy + (ey - sy) * 0.58, armW * 1.12, sleeveCol);
      } else {
        capsule(sx, sy, ex, ey, armW, sleeveCol);
      }
      capsule(ex, ey, hx, hy, armW * 0.86, plan.sleeve === 'long' ? sleeveCol : skin);
      shape(skin, function () { ctx.arc(hx, hy, bodyH * 0.054, 0, Math.PI * 2); });
      return { x: hx, y: hy };
    }
    var idle = Math.sin(t * 1.7 + cx * 0.01) * 0.04;
    var handL, handR;
    if (action === 'arms-up' || action === 'laugh') {
      var up = action === 'laugh' ? 2.42 : 2.5;
      var osc = Math.sin(t * 5.2) * 0.09;
      handL = arm(-1, -up + osc, 0.12);
      handR = arm(1, up - osc, -0.12);
    } else if (action === 'wave') {
      handL = arm(-dir, -0.24 + idle, 0.1);
      handR = arm(dir, dir * (2.42 + Math.sin(t * 6.2) * 0.3), dir * 0.3);
      if (dir < 0) { var tw = handL; handL = handR; handR = tw; }
    } else if (action === 'point' || action === 'give') {
      handL = arm(-dir, -0.24 + idle, 0.1);
      handR = arm(dir, dir * 1.52, 0);
      if (dir < 0) { var tp = handL; handL = handR; handR = tp; }
    } else if (action === 'take') {
      handL = arm(-1, -0.62, 1.3);
      handR = arm(1, 0.62, -1.3);
    } else if (action === 'talk') {
      var gest = Math.sin(t * 3.6 + cx * 0.01);
      handL = arm(-1, -0.52 + gest * 0.12, 1.85 + gest * 0.3);
      handR = arm(1, 0.52 - gest * 0.12, -1.85 - gest * 0.3);
    } else if (walking) {
      handL = arm(-1, -0.26 + swing * 0.55, 0.32);
      handR = arm(1, 0.26 + swing * 0.55, -0.32);
    } else if (action === 'dua') {
      var duaB = Math.sin(t * 1.8) * 0.05;
      handL = arm(-1, -0.44 + duaB, 2.45);
      handR = arm(1, 0.44 - duaB, -2.45);
    } else if (action === 'pranam' || action === 'namaskar') {
      handL = arm(-1, -0.34, 2.6);
      handR = arm(1, 0.34, -2.6);
    } else if (action === 'phone') {
      handL = arm(-dir, -0.24 + idle, 0.1);
      handR = arm(dir, dir * 2.5, dir * 0.62);
      if (dir < 0) { var tph = handL; handL = handR; handR = tph; }
      ctx.save();
      ctx.translate(headCX + dir * headR * 1.04, headCY + headR * 0.16);
      ctx.rotate(dir * 0.18);
      shape('#26303f', function () { rr(ctx, -bodyH * 0.034, -bodyH * 0.088, bodyH * 0.068, bodyH * 0.176, bodyH * 0.018); });
      ctx.fillStyle = '#7dd3fc';
      rr(ctx, -bodyH * 0.025, -bodyH * 0.072, bodyH * 0.05, bodyH * 0.13, bodyH * 0.01); ctx.fill();
      ctx.restore();
    } else if (action === 'fishing') {
      handL = arm(-1, -0.8, 0.5);
      handR = arm(1, 0.95, -0.3);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.018; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + dir * bodyH * 0.1, shoulderY + bodyH * 0.32);
      ctx.quadraticCurveTo(cx + dir * bodyH * 0.6, shoulderY - bodyH * 0.2,
        cx + dir * bodyH * 1.0, shoulderY - bodyH * 0.36);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(51,65,85,0.85)'; ctx.lineWidth = bodyH * 0.007;
      ctx.beginPath();
      ctx.moveTo(cx + dir * bodyH * 1.0, shoulderY - bodyH * 0.36);
      ctx.lineTo(cx + dir * bodyH * 1.0, groundY + H * 0.09);
      ctx.stroke();
      circle(ctx, cx + dir * bodyH * 1.0, groundY + H * 0.095, bodyH * 0.03, '#dc2626');
    } else if (sitting) {
      handL = arm(-1, -0.48 + idle, 1.05);
      handR = arm(1, 0.48 - idle, -1.05);
    } else {
      handL = arm(-1, -0.24 + idle, 0.1);
      handR = arm(1, 0.24 - idle, -0.1);
    }
    /* held item / hand prop */
    var heldId = ch.handItem || (ch.heldItem && ch.heldItem !== 'none' ? ch.heldItem : null);
    if (heldId && handR) drawProp(ctx, heldId, handR.x, handR.y, bodyH / 330, t, ch.flip);
    if (ch.accessories && ch.accessories.watch && handL) {
      shape('#334155', function () { ctx.arc(handL.x, handL.y - bodyH * 0.04, bodyH * 0.038, 0, Math.PI * 2); });
      circle(ctx, handL.x, handL.y - bodyH * 0.04, bodyH * 0.026, '#f8fafc');
    }
    if (ch.accessories && ch.accessories.tasbih && handR) {
      for (var tbi = 0; tbi < 12; tbi++) {
        var ta = tbi / 12 * Math.PI * 2;
        circle(ctx, handR.x + Math.sin(ta) * bodyH * 0.04,
          handR.y + bodyH * 0.085 + Math.cos(ta) * bodyH * 0.062, bodyH * 0.013, '#7c2d12');
      }
    }
    if (ch.accessories && ch.accessories.bangles && handR) {
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath(); ctx.arc(handR.x, handR.y - bodyH * 0.045, bodyH * 0.042, 0, Math.PI * 2); ctx.stroke();
    }
    if (ch.accessories && ch.accessories.walkingStick && handR) {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.02; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(handR.x, handR.y - bodyH * 0.02);
      ctx.lineTo(handR.x + dir * bodyH * 0.1, feetY + bodyH * 0.01);
      ctx.stroke();
    }
    if (ch.accessories && (ch.accessories.bag || ch.accessories.bagType)) {
      ctx.strokeStyle = shade(main, 0.55); ctx.lineWidth = bodyH * 0.028;
      ctx.beginPath();
      ctx.moveTo(cx - dir * halfW * 0.8, shoulderY + bodyH * 0.02);
      ctx.lineTo(cx + dir * bodyH * 0.19, hipY + bodyH * 0.08);
      ctx.stroke();
      shape(ch.color2 || '#a16207', function () {
        rr(ctx, cx + dir * bodyH * 0.13 - bodyH * 0.085, hipY + bodyH * 0.05,
          bodyH * 0.17, bodyH * 0.15, bodyH * 0.03);
      });
    }

    /* ---------- neck + head ---------- */
    shape(skin, function () {
      rr(ctx, headCX - headR * 0.26, shoulderY - headR * 0.5, headR * 0.52, headR * 0.62, headR * 0.18);
    });
    if (cover === 'hijab' || cover === 'niqab' || cover === 'scarf' || cover === 'hood') {
      /* drape: rounded mass around head falling to chest */
      shape(cover === 'hood' ? main : coverColor, function () {
        ctx.moveTo(headCX - headR * 1.22, shoulderY + bodyH * 0.2);
        ctx.quadraticCurveTo(headCX - headR * 1.34, headCY - headR * 0.4, headCX - headR * 0.72, headCY - headR * 1.08);
        ctx.quadraticCurveTo(headCX, headCY - headR * 1.38, headCX + headR * 0.72, headCY - headR * 1.08);
        ctx.quadraticCurveTo(headCX + headR * 1.34, headCY - headR * 0.4, headCX + headR * 1.22, shoulderY + bodyH * 0.2);
        ctx.quadraticCurveTo(headCX, shoulderY + bodyH * 0.34, headCX - headR * 1.22, shoulderY + bodyH * 0.2);
        ctx.closePath();
      });
      if (cover === 'scarf') {
        ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = ol;
        ctx.beginPath();
        ctx.arc(headCX, headCY - headR * 0.06, headR * 1.1, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
    }
    var earsHidden = cover === 'hijab' || cover === 'niqab' || cover === 'scarf' || cover === 'hood';
    if (!earsHidden) [-1, 1].forEach(function (sd) {
      shape(skin, function () {
        ctx.ellipse(headCX + sd * headR * 0.99, headCY + headR * 0.12,
          headR * 0.17, headR * 0.23, 0, 0, Math.PI * 2);
      });
    });
    shape(skin, function () { ctx.arc(headCX, headCY, headR, 0, Math.PI * 2); });

    /* hair / head covering over the crown */
    function hairCap(fringeY) {
      shape(hairColor, function () {
        ctx.moveTo(headCX - headR, headCY - headR * 0.12);
        ctx.quadraticCurveTo(headCX - headR * 1.02, headCY - headR * 1.05, headCX, headCY - headR * 1.08);
        ctx.quadraticCurveTo(headCX + headR * 1.02, headCY - headR * 1.05, headCX + headR, headCY - headR * 0.12);
        ctx.quadraticCurveTo(headCX + headR * 0.45, headCY - headR * fringeY, headCX, headCY - headR * (fringeY - 0.1));
        ctx.quadraticCurveTo(headCX - headR * 0.5, headCY - headR * (fringeY + 0.06), headCX - headR, headCY - headR * 0.12);
        ctx.closePath();
      });
    }
    if (cover === 'topi') {
      shape('#fbfaf6', function () {
        ctx.moveTo(headCX - headR * 0.94, headCY - headR * 0.42);
        ctx.quadraticCurveTo(headCX - headR * 0.9, headCY - headR * 1.12, headCX, headCY - headR * 1.14);
        ctx.quadraticCurveTo(headCX + headR * 0.9, headCY - headR * 1.12, headCX + headR * 0.94, headCY - headR * 0.42);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.28, headCX - headR * 0.94, headCY - headR * 0.42);
        ctx.closePath();
      });
      ctx.strokeStyle = 'rgba(120,130,150,0.65)'; ctx.lineWidth = ol * 0.75;
      [-0.5, -0.25, 0, 0.25, 0.5].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(headCX + off * headR * 1.5, headCY - headR * 0.4);
        ctx.quadraticCurveTo(headCX + off * headR, headCY - headR * 0.95, headCX + off * headR * 0.45, headCY - headR * 1.1);
        ctx.stroke();
      });
    } else if (cover === 'pagri' || cover === 'gamcha') {
      var pagCol = cover === 'gamcha' ? '#d63a2f' : (ch.headwearColor || '#f2c14e');
      shape(pagCol, function () {
        ctx.ellipse(headCX, headCY - headR * 0.72, headR * 1.02, headR * 0.52, 0, 0, Math.PI * 2);
      });
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = ol;
      ctx.beginPath();
      ctx.ellipse(headCX, headCY - headR * 0.72, headR * 0.8, headR * 0.36, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      circle(ctx, headCX + headR * 0.82, headCY - headR * 0.95, headR * 0.2, shade(pagCol, 0.8));
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.85;
      ctx.beginPath(); ctx.arc(headCX + headR * 0.82, headCY - headR * 0.95, headR * 0.2, 0, Math.PI * 2); ctx.stroke();
    } else if (cover === 'cap') {
      shape(main, function () {
        ctx.moveTo(headCX - headR * 0.98, headCY - headR * 0.34);
        ctx.quadraticCurveTo(headCX, headCY - headR * 1.3, headCX + headR * 0.98, headCY - headR * 0.34);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.18, headCX - headR * 0.98, headCY - headR * 0.34);
        ctx.closePath();
      });
      shape(shade(main, 0.78), function () {
        ctx.ellipse(headCX + dir * headR * 1.02, headCY - headR * 0.3, headR * 0.52, headR * 0.13, 0, 0, Math.PI * 2);
      });
    } else if (cover === 'hat') {
      shape('#8a5a33', function () {
        ctx.ellipse(headCX, headCY - headR * 0.52, headR * 1.28, headR * 0.24, 0, 0, Math.PI * 2);
      });
      shape('#a06a3a', function () {
        ctx.moveTo(headCX - headR * 0.78, headCY - headR * 0.55);
        ctx.quadraticCurveTo(headCX, headCY - headR * 1.35, headCX + headR * 0.78, headCY - headR * 0.55);
        ctx.closePath();
      });
    } else if (cover === 'crown') {
      shape('#f2c14e', function () {
        ctx.moveTo(headCX - headR * 0.72, headCY - headR * 0.72);
        ctx.lineTo(headCX - headR * 0.72, headCY - headR * 1.28);
        ctx.lineTo(headCX - headR * 0.36, headCY - headR * 0.95);
        ctx.lineTo(headCX, headCY - headR * 1.38);
        ctx.lineTo(headCX + headR * 0.36, headCY - headR * 0.95);
        ctx.lineTo(headCX + headR * 0.72, headCY - headR * 1.28);
        ctx.lineTo(headCX + headR * 0.72, headCY - headR * 0.72);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.58, headCX - headR * 0.72, headCY - headR * 0.72);
        ctx.closePath();
      });
      circle(ctx, headCX, headCY - headR * 0.88, headR * 0.11, '#e11d48');
      circle(ctx, headCX - headR * 0.42, headCY - headR * 0.82, headR * 0.08, '#2563eb');
      circle(ctx, headCX + headR * 0.42, headCY - headR * 0.82, headR * 0.08, '#059669');
      hairCap(0.78);
    } else if (cover === 'chefhat') {
      shape('#fbfaf6', function () {
        ctx.moveTo(headCX - headR * 0.8, headCY - headR * 0.55);
        ctx.lineTo(headCX - headR * 0.8, headCY - headR * 1.05);
        ctx.quadraticCurveTo(headCX - headR * 1.05, headCY - headR * 1.55, headCX - headR * 0.4, headCY - headR * 1.5);
        ctx.quadraticCurveTo(headCX, headCY - headR * 1.75, headCX + headR * 0.4, headCY - headR * 1.5);
        ctx.quadraticCurveTo(headCX + headR * 1.05, headCY - headR * 1.55, headCX + headR * 0.8, headCY - headR * 1.05);
        ctx.lineTo(headCX + headR * 0.8, headCY - headR * 0.55);
        ctx.closePath();
      });
    } else if (cover === 'wizard') {
      shape(main, function () {
        ctx.moveTo(headCX - headR * 1.15, headCY - headR * 0.55);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.78, headCX + headR * 1.15, headCY - headR * 0.55);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.36, headCX - headR * 1.15, headCY - headR * 0.55);
        ctx.closePath();
      });
      shape(shade(main, 0.85), function () {
        ctx.moveTo(headCX - headR * 0.72, headCY - headR * 0.62);
        ctx.quadraticCurveTo(headCX - headR * 0.1, headCY - headR * 1.9, headCX + headR * 0.55, headCY - headR * 2.05);
        ctx.quadraticCurveTo(headCX + headR * 0.35, headCY - headR * 1.3, headCX + headR * 0.72, headCY - headR * 0.62);
        ctx.closePath();
      });
      circle(ctx, headCX + headR * 0.55, headCY - headR * 2.05, headR * 0.12, '#fde047');
    } else if (cover === 'helmet') {
      shape('#f2c14e', function () {
        ctx.moveTo(headCX - headR * 1.05, headCY - headR * 0.4);
        ctx.quadraticCurveTo(headCX, headCY - headR * 1.45, headCX + headR * 1.05, headCY - headR * 0.4);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.2, headCX - headR * 1.05, headCY - headR * 0.4);
        ctx.closePath();
      });
      ctx.fillStyle = '#d63a2f';
      ctx.fillRect(headCX - headR * 0.14, headCY - headR * 1.28, headR * 0.28, headR * 0.8);
    } else if (cover === 'nurse' || cover === 'surgcap') {
      hairCap(0.72);
      shape(cover === 'nurse' ? '#fbfaf6' : '#0f766e', function () {
        ctx.moveTo(headCX - headR * 0.62, headCY - headR * 0.78);
        ctx.quadraticCurveTo(headCX, headCY - headR * 1.3, headCX + headR * 0.62, headCY - headR * 0.78);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.64, headCX - headR * 0.62, headCY - headR * 0.78);
        ctx.closePath();
      });
      if (cover === 'nurse') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(headCX - headR * 0.045, headCY - headR * 1.08, headR * 0.09, headR * 0.26);
        ctx.fillRect(headCX - headR * 0.13, headCY - headR * 1.0, headR * 0.26, headR * 0.09);
      }
    } else if (cover === 'flower') {
      hairCap(0.7);
      for (var fi = 0; fi < 7; fi++) {
        var fa = Math.PI * (1.08 + fi * 0.14);
        var fx = headCX + Math.cos(fa) * headR * 0.92, fy = headCY + Math.sin(fa) * headR * 0.92;
        circle(ctx, fx, fy, headR * 0.13, fi % 2 ? '#f9a8d4' : '#fde047');
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.7;
        ctx.beginPath(); ctx.arc(fx, fy, headR * 0.13, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (!cover) {
      var babyHair = ag && ag.cheek > 0.75 && ['long', 'bun', 'ponytail', 'pigtails', 'twin-buns', 'braid'].indexOf(hair) < 0;
      if (hair === 'bald' || (ch.ageStage >= 7 && hair === 'short')) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = ol;
        ctx.beginPath();
        ctx.arc(headCX - headR * 0.15, headCY - headR * 0.2, headR * 0.72, Math.PI * 1.15, Math.PI * 1.55);
        ctx.stroke();
        [-1, 1].forEach(function (sd) {
          shape(hairColor, function () {
            ctx.ellipse(headCX + sd * headR * 0.94, headCY - headR * 0.3, headR * 0.1, headR * 0.22, 0, 0, Math.PI * 2);
          });
        });
      } else if (babyHair) {
        ctx.strokeStyle = hairColor; ctx.lineWidth = ol * 1.5; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headCX, headCY - headR * 0.98);
        ctx.quadraticCurveTo(headCX + headR * 0.3, headCY - headR * 1.35, headCX + headR * 0.52, headCY - headR * 1.05);
        ctx.stroke();
      } else if (hair === 'curly' || hair === 'afro') {
        var cr = hair === 'afro' ? 0.42 : 0.3;
        for (var cui = 0; cui < 9; cui++) {
          var cua = Math.PI * (0.92 + cui * 0.145);
          shape(hairColor, function () {
            ctx.arc(headCX + Math.cos(cua) * headR * 0.85,
              headCY - headR * 0.12 + Math.sin(cua) * headR * 0.85, headR * cr, 0, Math.PI * 2);
          });
        }
      } else if (hair === 'spiky' || hair === 'mohawk') {
        if (hair === 'mohawk') {
          shape(hairColor, function () {
            ctx.moveTo(headCX - headR * 0.2, headCY - headR * 0.85);
            ctx.quadraticCurveTo(headCX, headCY - headR * 1.75, headCX + headR * 0.2, headCY - headR * 0.85);
            ctx.quadraticCurveTo(headCX, headCY - headR * 0.68, headCX - headR * 0.2, headCY - headR * 0.85);
            ctx.closePath();
          });
        } else {
          for (var spi = -3; spi <= 3; spi++) {
            (function (s2) {
              shape(hairColor, function () {
                ctx.moveTo(headCX + s2 * headR * 0.27 - headR * 0.17, headCY - headR * 0.6);
                ctx.lineTo(headCX + s2 * headR * 0.27 + headR * 0.17, headCY - headR * 0.6);
                ctx.lineTo(headCX + s2 * headR * 0.31, headCY - headR * (1.32 - Math.abs(s2) * 0.1));
                ctx.closePath();
              });
            })(spi);
          }
          hairCap(0.66);
        }
      } else if (hair === 'twin-buns' || hair === 'pigtails') {
        [-1, 1].forEach(function (sd) {
          shape(hairColor, function () {
            ctx.arc(headCX + sd * headR * 0.98, headCY - headR * (hair === 'twin-buns' ? 0.78 : 0.35),
              headR * (hair === 'twin-buns' ? 0.36 : 0.3), 0, Math.PI * 2);
          });
          circle(ctx, headCX + sd * headR * 0.98, headCY - headR * (hair === 'twin-buns' ? 0.78 : 0.35),
            headR * 0.13, '#f472b6');
        });
        hairCap(0.62);
      } else if (hair === 'bun' || hair === 'topknot') {
        shape(hairColor, function () {
          ctx.arc(headCX + (hair === 'bun' ? headR * 0.62 : 0),
            headCY - headR * (hair === 'bun' ? 0.88 : 1.12), headR * 0.34, 0, Math.PI * 2);
        });
        hairCap(0.66);
      } else if (hair === 'ponytail') {
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = headR * 0.46; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headCX + headR * 0.72, headCY - headR * 0.72);
        ctx.quadraticCurveTo(headCX + headR * 1.3, headCY + headR * 0.2, headCX + headR * 1.08, headCY + headR * 1.25);
        ctx.stroke();
        ctx.strokeStyle = hairColor; ctx.lineWidth = headR * 0.38;
        ctx.beginPath();
        ctx.moveTo(headCX + headR * 0.72, headCY - headR * 0.72);
        ctx.quadraticCurveTo(headCX + headR * 1.3, headCY + headR * 0.2, headCX + headR * 1.08, headCY + headR * 1.25);
        ctx.stroke();
        circle(ctx, headCX + headR * 0.74, headCY - headR * 0.74, headR * 0.17, '#f472b6');
        hairCap(0.62);
      } else if (hair === 'buzz') {
        ctx.save();
        ctx.beginPath(); ctx.arc(headCX, headCY, headR * 0.99, Math.PI * 0.98, Math.PI * 2.02);
        ctx.quadraticCurveTo(headCX, headCY - headR * 0.52, headCX - headR * 0.99, headCY - headR * 0.06);
        ctx.closePath(); ctx.clip();
        ctx.fillStyle = hairColor; ctx.globalAlpha = 0.85;
        ctx.fillRect(headCX - headR, headCY - headR * 1.1, headR * 2, headR * 0.62);
        ctx.restore();
      } else {
        hairCap(hair === 'fringe' || hair === 'pixie' ? 0.42 : 0.64);
        if (hair === 'side-part' || hair === 'curtain') {
          ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = ol * 0.9;
          ctx.beginPath();
          ctx.moveTo(headCX - headR * 0.35, headCY - headR * 1.0);
          ctx.quadraticCurveTo(headCX, headCY - headR * 0.72, headCX + headR * 0.42, headCY - headR * 0.68);
          ctx.stroke();
        }
      }
      if (ch.accessories && ch.accessories.flowerClip) {
        circle(ctx, headCX - headR * 0.72, headCY - headR * 0.72, headR * 0.16, '#f472b6');
        circle(ctx, headCX - headR * 0.72, headCY - headR * 0.72, headR * 0.07, '#fde047');
      }
    }
    if (ch.accessories && ch.accessories.earrings && !earsHidden) {
      [-1, 1].forEach(function (sd) {
        circle(ctx, headCX + sd * headR * 1.02, headCY + headR * 0.42, headR * 0.07, '#f2c14e');
      });
    }
    if (ch.accessories && ch.accessories.necklace) {
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = ol;
      ctx.beginPath();
      ctx.arc(cx, shoulderY + bodyH * 0.01, bodyH * 0.08, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      circle(ctx, cx, shoulderY + bodyH * 0.095, bodyH * 0.024, '#f2c14e');
    }

    /* ---------- beard (jaw crescent) ---------- */
    var beardStyle = ch.beardStyle || (ch.beard ? 'full' : '');
    if (beardStyle && beardStyle !== 'none' && cover !== 'niqab') {
      var beardCol = ch.ageGroup === 'old' || ch.ageStage >= 6 ? '#eef2f7' : hairColor;
      if (beardStyle === 'mustache' || beardStyle === 'imperial') {
        [-1, 1].forEach(function (sd) {
          shape(beardCol, function () {
            ctx.ellipse(headCX + sd * headR * 0.15, headCY + headR * 0.33,
              headR * 0.16, headR * 0.06, sd * 0.3, 0, Math.PI * 2);
          });
        });
      }
      if (beardStyle !== 'mustache') {
        var beardDepth = beardStyle === 'long' || beardStyle === 'pointed' ? 1.5
          : beardStyle === 'stubble' ? 0.55 : beardStyle === 'goatee' || beardStyle === 'imperial' ? 0.8 : 1.05;
        ctx.save();
        if (beardStyle === 'stubble') ctx.globalAlpha = 0.4;
        shape(beardCol, function () {
          ctx.moveTo(headCX - headR * 0.88, headCY + headR * 0.05);
          ctx.quadraticCurveTo(headCX - headR * 0.92, headCY + headR * beardDepth,
            headCX, headCY + headR * (beardDepth + 0.18));
          ctx.quadraticCurveTo(headCX + headR * 0.92, headCY + headR * beardDepth,
            headCX + headR * 0.88, headCY + headR * 0.05);
          ctx.quadraticCurveTo(headCX + headR * 0.55, headCY + headR * 0.52, headCX, headCY + headR * 0.5);
          ctx.quadraticCurveTo(headCX - headR * 0.55, headCY + headR * 0.52,
            headCX - headR * 0.88, headCY + headR * 0.05);
          ctx.closePath();
        });
        ctx.restore();
      }
    }

    /* ---------- face: big eyes, blush, tiny nose, mouth ---------- */
    var expr = ch.expression || 'neutral';
    var blinkPhase = (t * 0.45 + cx * 0.013) % 1;
    var blink = blinkPhase > 0.965 ? 0.12 : 1;
    if (ch.eyeStyle === 'sleepy') blink = Math.min(blink, 0.35);
    if (ch.eyeStyle === 'half') blink = Math.min(blink, 0.55);
    var eyeY = headCY - headR * 0.04;
    var eyeDX = headR * 0.37;
    var eyeRx = headR * (ch.eyeStyle === 'dot' ? 0.09 : 0.205);
    var eyeRy = headR * 0.26 * blink;
    var gaze = (ch._gaze || 0) * headR * 0.05;
    var def44c = isNewExpr44(ch) ? EXPRESSION_DEFS44[ch.expression] : null; /* Phase 44 */
    /* blush cheeks */
    if (ch.blush !== false && cover !== 'niqab' &&
        ['full', 'long', 'rounded', 'pointed'].indexOf(beardStyle) < 0) {
      [-1, 1].forEach(function (sd) {
        ellipse(ctx, headCX + sd * headR * 0.58, headCY + headR * 0.34,
          headR * 0.2, headR * 0.13, 'rgba(244,130,130,0.5)');
      });
    }
    if (def44c) {
      drawExprEyes44(ctx, headCX, eyeY, headR, eyeDX, Math.max(eyeRx, headR * 0.16),
        headR * 0.26, def44c, ch, t, gaze);
    } else if ((expr === 'happy' && action === 'laugh') || (expr === 'happy' && ch.eyeStyle === 'dot')) {
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 1.35; ctx.lineCap = 'round';
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.arc(headCX + sd * eyeDX, eyeY + headR * 0.1, headR * 0.17, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      });
    } else {
      [-1, 1].forEach(function (sd) {
        var ex = headCX + sd * eyeDX;
        if (ch.eyeStyle === 'dot') {
          circle(ctx, ex, eyeY, headR * 0.085, '#26222e');
          circle(ctx, ex + headR * 0.03, eyeY - headR * 0.03, headR * 0.028, '#ffffff');
          return;
        }
        shape('#ffffff', function () {
          ctx.ellipse(ex, eyeY, eyeRx, Math.max(eyeRy, headR * 0.03), 0, 0, Math.PI * 2);
        });
        if (blink > 0.3) {
          var pr = headR * 0.105;
          var px = ex + gaze + (expr === 'surprised' ? 0 : sd * headR * 0.012);
          var py = eyeY + (expr === 'sad' ? headR * 0.035 : 0);
          circle(ctx, px, py, pr, '#26222e');
          circle(ctx, px + pr * 0.38, py - pr * 0.42, pr * 0.34, '#ffffff');
          circle(ctx, px - pr * 0.34, py + pr * 0.4, pr * 0.16, 'rgba(255,255,255,0.85)');
        }
        if (ch.eyeStyle === 'big' || ch.eyeStyle === 'almond') {
          ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol * 0.95; ctx.lineCap = 'round';
          for (var lsh = -1; lsh <= 1; lsh++) {
            ctx.beginPath();
            ctx.moveTo(ex + (lsh * 0.55 + sd * 0.25) * eyeRx, eyeY - eyeRy * 0.82);
            ctx.lineTo(ex + (lsh * 0.75 + sd * 0.55) * eyeRx, eyeY - eyeRy * 1.28);
            ctx.stroke();
          }
        }
      });
    }
    /* brows */
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = ol * (ch.browStyle === 'thick' ? 1.7 : ch.browStyle === 'thin' ? 0.7 : 1.15);
    ctx.lineCap = 'round';
    if (def44c) drawExprBrows44(ctx, headCX, eyeY, headR, eyeDX, def44c, ch);
    else [-1, 1].forEach(function (sd) {
      var bx = headCX + sd * eyeDX, by = eyeY - headR * 0.4, bw = headR * 0.17;
      ctx.beginPath();
      if (expr === 'angry') { ctx.moveTo(bx - sd * bw, by - headR * 0.09); ctx.lineTo(bx + sd * bw, by + headR * 0.1); }
      else if (expr === 'sad') { ctx.moveTo(bx - sd * bw, by + headR * 0.07); ctx.lineTo(bx + sd * bw, by - headR * 0.13); }
      else if (expr === 'surprised') {
        ctx.moveTo(bx - bw, by - headR * 0.1);
        ctx.quadraticCurveTo(bx, by - headR * 0.27, bx + bw, by - headR * 0.1);
      } else {
        ctx.moveTo(bx - bw, by);
        ctx.quadraticCurveTo(bx, by - headR * 0.11, bx + bw, by);
      }
      ctx.stroke();
    });
    /* elderly forehead lines */
    if (ch.ageGroup === 'old' || ch.ageStage >= 7) {
      ctx.strokeStyle = 'rgba(120,80,50,0.4)'; ctx.lineWidth = ol * 0.7;
      [-0.52, -0.42].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(headCX - headR * 0.34, headCY + headR * off);
        ctx.quadraticCurveTo(headCX, headCY + headR * (off - 0.05), headCX + headR * 0.34, headCY + headR * off);
        ctx.stroke();
      });
    }
    if (cover === 'niqab') {
      /* veil band under the eyes */
      shape(coverColor, function () {
        ctx.moveTo(headCX - headR * 0.94, headCY + headR * 0.22);
        ctx.quadraticCurveTo(headCX, headCY + headR * 0.42, headCX + headR * 0.94, headCY + headR * 0.22);
        ctx.quadraticCurveTo(headCX + headR * 0.8, headCY + headR * 1.05, headCX, headCY + headR * 1.12);
        ctx.quadraticCurveTo(headCX - headR * 0.8, headCY + headR * 1.05, headCX - headR * 0.94, headCY + headR * 0.22);
        ctx.closePath();
      });
    } else {
      /* tiny nose */
      ctx.strokeStyle = 'rgba(120,70,35,0.75)'; ctx.lineWidth = ol * 0.95; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headCX + headR * 0.02, headCY + headR * 0.14);
      ctx.quadraticCurveTo(headCX + headR * 0.11, headCY + headR * 0.27, headCX, headCY + headR * 0.32);
      ctx.stroke();
      /* mouth */
      var my = headCY + headR * 0.52;
      var lip = ch.mouthStyle === 'lips' ? '#c93a5e' : '#8c2b2b';
      if (ch._mouth && ch._mouth.open > 0.04) {
        var mo = Math.min(1, ch._mouth.open);
        if (ch._mouth.shape === 'round') {
          shape(lip, function () {
            ctx.ellipse(headCX, my + headR * 0.05, headR * (0.09 + 0.07 * mo),
              headR * (0.11 + 0.15 * mo), 0, 0, Math.PI * 2);
          });
          ellipse(ctx, headCX, my + headR * 0.13, headR * 0.06, headR * 0.045, '#f28b82');
        } else {
          shape(lip, function () {
            ctx.ellipse(headCX, my + headR * 0.04, headR * (ch._mouth.shape === 'wide' ? 0.23 : 0.18),
              headR * (0.04 + 0.19 * mo), 0, 0, Math.PI * 2);
          });
          if (mo > 0.4) ellipse(ctx, headCX, my + headR * 0.12, headR * 0.1, headR * 0.055, '#f28b82');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(headCX - headR * 0.11, my - headR * 0.045, headR * 0.22, headR * 0.045);
        }
      } else if (def44c) {
        drawExprMouth44(ctx, headCX, my, headR, def44c, ch);
      } else if (expr === 'happy') {
        shape(lip, function () {
          ctx.moveTo(headCX - headR * 0.24, my - headR * 0.04);
          ctx.quadraticCurveTo(headCX, my + headR * 0.34, headCX + headR * 0.24, my - headR * 0.04);
          ctx.quadraticCurveTo(headCX, my + headR * 0.08, headCX - headR * 0.24, my - headR * 0.04);
          ctx.closePath();
        });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(headCX - headR * 0.13, my - headR * 0.035, headR * 0.26, headR * 0.055);
        ellipse(ctx, headCX, my + headR * 0.13, headR * 0.11, headR * 0.055, '#f28b82');
      } else if (expr === 'sad') {
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = ol * 1.2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(headCX, my + headR * 0.3, headR * 0.2, Math.PI * 1.2, Math.PI * 1.8);
        ctx.stroke();
        /* tear */
        if (Math.sin(t * 2.2 + cx) > 0.2) {
          shape('#7dd3fc', function () {
            ctx.moveTo(headCX - eyeDX - headR * 0.14, eyeY + headR * 0.22);
            ctx.quadraticCurveTo(headCX - eyeDX - headR * 0.24, eyeY + headR * 0.44,
              headCX - eyeDX - headR * 0.14, eyeY + headR * 0.52);
            ctx.quadraticCurveTo(headCX - eyeDX - headR * 0.04, eyeY + headR * 0.44,
              headCX - eyeDX - headR * 0.14, eyeY + headR * 0.22);
            ctx.closePath();
          });
        }
      } else if (expr === 'angry') {
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = ol * 1.25; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headCX - headR * 0.18, my + headR * 0.05);
        ctx.quadraticCurveTo(headCX, my - headR * 0.07, headCX + headR * 0.18, my + headR * 0.05);
        ctx.stroke();
        /* steam puffs */
        ctx.strokeStyle = 'rgba(100,116,139,0.7)'; ctx.lineWidth = ol;
        [-1, 1].forEach(function (sd) {
          ctx.beginPath();
          ctx.arc(headCX + sd * headR * 1.12, headCY - headR * 0.55 - Math.sin(t * 6 + sd) * headR * 0.05,
            headR * 0.14, Math.PI * 0.2, Math.PI * 1.5);
          ctx.stroke();
        });
      } else if (expr === 'surprised') {
        shape(lip, function () {
          ctx.ellipse(headCX, my + headR * 0.04, headR * 0.13, headR * 0.18, 0, 0, Math.PI * 2);
        });
        ellipse(ctx, headCX, my + headR * 0.12, headR * 0.07, headR * 0.05, '#f28b82');
      } else {
        ctx.strokeStyle = ch.mouthStyle === 'lips' ? '#c93a5e' : '#5b3a1e';
        ctx.lineWidth = ol * (ch.mouthStyle === 'lips' ? 1.6 : 1.15); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headCX - headR * 0.17, my);
        ctx.quadraticCurveTo(headCX, my + headR * 0.13, headCX + headR * 0.17, my);
        ctx.stroke();
      }
    }
    if (def44c) drawExprExtra44(ctx, headCX, headCY, headR, eyeDX, eyeY, def44c, t); /* Phase 44 */
    /* glasses */
    var gs = ch.glassesStyle || (ch.glasses ? 'round' : 'none');
    if (gs !== 'none') {
      ctx.strokeStyle = '#33303e'; ctx.lineWidth = ol * 1.15; ctx.lineCap = 'round';
      if (gs === 'sunglasses') {
        [-1, 1].forEach(function (sd) {
          shape('rgba(24,28,40,0.95)', function () {
            rr(ctx, headCX + sd * eyeDX - headR * 0.27, eyeY - headR * 0.19,
              headR * 0.54, headR * 0.38, headR * 0.13);
          });
        });
      } else {
        [-1, 1].forEach(function (sd) {
          ctx.beginPath();
          if (gs === 'square') rr(ctx, headCX + sd * eyeDX - headR * 0.27, eyeY - headR * 0.26, headR * 0.54, headR * 0.52, headR * 0.1);
          else ctx.arc(headCX + sd * eyeDX, eyeY, headR * 0.28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(headCX + sd * (eyeDX + headR * 0.27), eyeY - headR * 0.06);
          ctx.lineTo(headCX + sd * headR * 0.98, eyeY - headR * 0.14);
          ctx.stroke();
        });
      }
      ctx.beginPath();
      ctx.moveTo(headCX - eyeDX + headR * 0.27, eyeY - headR * 0.04);
      ctx.lineTo(headCX + eyeDX - headR * 0.27, eyeY - headR * 0.04);
      ctx.stroke();
    }
    /* Phase 44 props last: stethoscope/garland over hijab drape + beard */
    drawAccessories44(ctx, ch, cx, shoulderY, hipY, bodyH, handR, dir, feetY);
    return { cx: cx, headTopY: headCY - headR * 1.25 };
  }

  /* ---------- clean animals / species (cute, flat, outlined) ---------- */
  function drawCleanAnimal43(ctx, W, H, groundY, ch, t) {
    var bodyH = H * 0.42 * ch.scale;
    var cx = ch.x * W;
    var dir = ch.flip ? -1 : 1;
    var walking = ch.action === 'walk' || ch.action === 'run';
    if (walking && typeof ch._progress === 'number') {
      cx += dir * (clamp(ch._progress, 0, 1) - 0.5) * W * 0.38;
      cx = clamp(cx, W * 0.08, W * 0.92);
    }
    if (ch.action === 'talk' && !ch._mouth && !ch._quiet) ch._mouth = mouthAt(t, cx * 0.001);
    var feetY = groundY + H * 0.055;
    var bob = walking ? Math.abs(Math.sin(t * 8)) * bodyH * 0.035
      : Math.sin(t * 2.4 + cx * 0.01) * bodyH * 0.012;
    var main = ch.color, darkC = shade(main, 0.78), lightC = shade(main, 1.28);
    var ol = Math.max(2, bodyH * 0.016);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function shape(fill, pathFn) {
      ctx.beginPath(); pathFn();
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol; ctx.stroke();
    }
    function capsule(x1, y1, x2, y2, w, fill) {
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = w + ol * 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = fill; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    function bigEye(x, y, r) {
      shape('#ffffff', function () { ctx.ellipse(x, y, r * 0.88, r * 1.08, 0, 0, Math.PI * 2); });
      circle(ctx, x + (ch._gaze || 0) * r * 0.25, y, r * 0.5, '#26222e');
      circle(ctx, x + r * 0.18, y - r * 0.22, r * 0.17, '#ffffff');
    }
    function talkMouth(x, y, r) {
      if (ch._mouth && ch._mouth.open > 0.04) {
        shape('#8c2b2b', function () {
          ctx.ellipse(x, y, r * 0.55, r * (0.15 + 0.55 * Math.min(1, ch._mouth.open)), 0, 0, Math.PI * 2);
        });
      } else {
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = ol; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 0.55, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
    }
    ellipse(ctx, cx, groundY + H * 0.062, bodyH * 0.27, bodyH * 0.04, 'rgba(35,30,45,0.20)');
    var kind = ch.kind;
    var headTopY = feetY - bodyH * 0.62;

    if (kind === 'cat' || kind === 'dog') {
      var bw = bodyH * 0.52, bh = bodyH * 0.34;
      var by = feetY - bh - bodyH * 0.13 - bob;
      /* tail up */
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = bodyH * 0.075;
      ctx.beginPath();
      ctx.moveTo(cx - dir * bw * 0.46, by + bh * 0.55);
      ctx.quadraticCurveTo(cx - dir * bw * 0.78, by + bh * 0.1,
        cx - dir * bw * 0.7, by - bh * 0.75 + Math.sin(t * 4.5) * bodyH * 0.025);
      ctx.stroke();
      ctx.strokeStyle = main; ctx.lineWidth = bodyH * 0.055;
      ctx.beginPath();
      ctx.moveTo(cx - dir * bw * 0.46, by + bh * 0.55);
      ctx.quadraticCurveTo(cx - dir * bw * 0.78, by + bh * 0.1,
        cx - dir * bw * 0.7, by - bh * 0.75 + Math.sin(t * 4.5) * bodyH * 0.025);
      ctx.stroke();
      [-0.36, -0.16, 0.18, 0.38].forEach(function (f, i) {
        var lx = cx + dir * bw * f + (walking ? Math.sin(t * 8 + i * Math.PI) * bodyH * 0.03 : 0);
        capsule(cx + dir * bw * f, by + bh * 0.78, lx, feetY - bodyH * 0.015, bodyH * 0.075, main);
      });
      shape(main, function () { ctx.ellipse(cx, by + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2); });
      shape(lightC, function () {
        ctx.ellipse(cx + dir * bw * 0.08, by + bh * 0.66, bw * 0.3, bh * 0.3, 0, 0, Math.PI * 2);
      });
      var hx = cx + dir * bw * 0.52, hy = by + bh * 0.08, hr = bodyH * 0.165;
      if (kind === 'cat') {
        [-1, 1].forEach(function (sd) {
          shape(main, function () {
            ctx.moveTo(hx + sd * hr * 0.82, hy - hr * 0.45);
            ctx.lineTo(hx + sd * hr * 0.62, hy - hr * 1.32);
            ctx.lineTo(hx + sd * hr * 0.08, hy - hr * 0.82);
            ctx.closePath();
          });
          shape('#f9a8d4', function () {
            ctx.moveTo(hx + sd * hr * 0.64, hy - hr * 0.62);
            ctx.lineTo(hx + sd * hr * 0.55, hy - hr * 1.05);
            ctx.lineTo(hx + sd * hr * 0.24, hy - hr * 0.78);
            ctx.closePath();
          });
        });
      } else {
        [-1, 1].forEach(function (sd) {
          shape(darkC, function () {
            ctx.ellipse(hx + sd * hr * 0.92, hy + hr * 0.22, hr * 0.34, hr * 0.78, sd * 0.18, 0, Math.PI * 2);
          });
        });
      }
      shape(main, function () { ctx.arc(hx, hy, hr, 0, Math.PI * 2); });
      ellipse(ctx, hx - hr * 0.55, hy + hr * 0.38, hr * 0.24, hr * 0.15, 'rgba(244,130,130,0.55)');
      ellipse(ctx, hx + hr * 0.55, hy + hr * 0.38, hr * 0.24, hr * 0.15, 'rgba(244,130,130,0.55)');
      bigEye(hx - hr * 0.36, hy - hr * 0.14, hr * 0.24);
      bigEye(hx + hr * 0.36, hy - hr * 0.14, hr * 0.24);
      shape(kind === 'cat' ? '#ec4899' : '#33303e', function () {
        ctx.ellipse(hx, hy + hr * 0.3, hr * 0.14, hr * 0.1, 0, 0, Math.PI * 2);
      });
      talkMouth(hx, hy + hr * 0.58, hr * 0.34);
      if (kind === 'cat') {
        ctx.strokeStyle = 'rgba(38,34,46,0.65)'; ctx.lineWidth = ol * 0.8;
        [-1, 1].forEach(function (sd) {
          for (var wi = 0; wi < 3; wi++) {
            ctx.beginPath();
            ctx.moveTo(hx + sd * hr * 0.42, hy + hr * (0.24 + wi * 0.15));
            ctx.lineTo(hx + sd * hr * 1.3, hy + hr * (0.1 + wi * 0.22));
            ctx.stroke();
          }
        });
        /* stripes */
        ctx.strokeStyle = 'rgba(38,34,46,0.35)'; ctx.lineWidth = ol * 1.1;
        [-0.2, 0, 0.2].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + bw * off, by + bh * 0.14);
          ctx.quadraticCurveTo(cx + bw * (off + 0.03), by + bh * 0.34, cx + bw * off, by + bh * 0.52);
          ctx.stroke();
        });
      }
      headTopY = hy - hr * 1.45;
      return { cx: cx, headTopY: headTopY };
    }

    if (kind === 'hen') {
      var hbw = bodyH * 0.4, hbh = bodyH * 0.32;
      var hby = feetY - hbh - bodyH * 0.1 - bob;
      [-0.14, 0.16].forEach(function (f) {
        ctx.strokeStyle = '#e08a1e'; ctx.lineWidth = bodyH * 0.022; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx + hbw * f, hby + hbh * 0.85);
        ctx.lineTo(cx + hbw * f, feetY); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + hbw * f - bodyH * 0.035, feetY);
        ctx.lineTo(cx + hbw * f + bodyH * 0.045, feetY);
        ctx.stroke();
      });
      /* tail feathers */
      [-0.5, -0.15, 0.25].forEach(function (a) {
        shape(darkC, function () {
          ctx.ellipse(cx - dir * hbw * 0.52, hby + hbh * 0.18, hbw * 0.13, hbh * 0.42, dir * (0.7 + a), 0, Math.PI * 2);
        });
      });
      shape(main, function () { ctx.ellipse(cx, hby + hbh / 2, hbw / 2, hbh / 2, 0, 0, Math.PI * 2); });
      shape(lightC, function () {
        ctx.ellipse(cx - dir * hbw * 0.05, hby + hbh * 0.55, hbw * 0.3, hbh * 0.3, dir * -0.25, 0, Math.PI * 2);
      });
      var hhx = cx + dir * hbw * 0.48, hhy = hby - hbh * 0.08, hhr = bodyH * 0.115;
      shape(main, function () { ctx.arc(hhx, hhy, hhr, 0, Math.PI * 2); });
      [-0.45, 0, 0.45].forEach(function (off) {
        shape('#dc2626', function () {
          ctx.arc(hhx + off * hhr, hhy - hhr * 1.02, hhr * 0.34, 0, Math.PI * 2);
        });
      });
      shape('#f59e0b', function () {
        ctx.moveTo(hhx + dir * hhr * 0.75, hhy - hhr * 0.18);
        ctx.lineTo(hhx + dir * hhr * 1.55, hhy + hhr * 0.12);
        ctx.lineTo(hhx + dir * hhr * 0.75, hhy + hhr * 0.42);
        ctx.closePath();
      });
      shape('#dc2626', function () {
        ctx.ellipse(hhx + dir * hhr * 0.45, hhy + hhr * 0.85, hhr * 0.26, hhr * 0.42, 0, 0, Math.PI * 2);
      });
      bigEye(hhx - hhr * 0.1, hhy - hhr * 0.15, hhr * 0.3);
      ellipse(ctx, hhx - hhr * 0.55, hhy + hhr * 0.4, hhr * 0.26, hhr * 0.16, 'rgba(244,130,130,0.55)');
      headTopY = hhy - hhr * 1.5;
      return { cx: cx, headTopY: headTopY };
    }

    if (kind === 'bird' || kind === 'kak' || kind === 'duck' || kind === 'owl') {
      var bby = feetY - bodyH * 0.3 - bob;
      var flap = Math.sin(t * (walking ? 12 : 5)) * bodyH * 0.04;
      [-0.1, 0.12].forEach(function (f) {
        ctx.strokeStyle = '#e08a1e'; ctx.lineWidth = bodyH * 0.02; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx + bodyH * f, bby + bodyH * 0.2);
        ctx.lineTo(cx + bodyH * f, feetY); ctx.stroke();
      });
      shape(main, function () {
        ctx.ellipse(cx, bby, bodyH * 0.21, bodyH * 0.24, 0, 0, Math.PI * 2);
      });
      shape(lightC, function () {
        ctx.ellipse(cx, bby + bodyH * 0.09, bodyH * 0.13, bodyH * 0.15, 0, 0, Math.PI * 2);
      });
      [-1, 1].forEach(function (sd) {
        shape(darkC, function () {
          ctx.ellipse(cx + sd * bodyH * 0.21, bby + flap * sd, bodyH * 0.09, bodyH * 0.17, sd * 0.5, 0, Math.PI * 2);
        });
      });
      var bhx = cx, bhy = bby - bodyH * 0.27, bhr = bodyH * 0.15;
      if (kind === 'owl') [-1, 1].forEach(function (sd) {
        shape(main, function () {
          ctx.moveTo(bhx + sd * bhr * 0.75, bhy - bhr * 0.6);
          ctx.lineTo(bhx + sd * bhr * 0.95, bhy - bhr * 1.35);
          ctx.lineTo(bhx + sd * bhr * 0.2, bhy - bhr * 0.9);
          ctx.closePath();
        });
      });
      shape(main, function () { ctx.arc(bhx, bhy, bhr, 0, Math.PI * 2); });
      if (kind === 'duck') {
        shape('#f59e0b', function () {
          ctx.ellipse(bhx, bhy + bhr * 0.38, bhr * 0.55, bhr * 0.3, 0, 0, Math.PI * 2);
        });
      } else {
        shape('#f59e0b', function () {
          ctx.moveTo(bhx - bhr * 0.3, bhy + bhr * 0.22);
          ctx.lineTo(bhx + bhr * 0.3, bhy + bhr * 0.22);
          ctx.lineTo(bhx, bhy + bhr * 0.72);
          ctx.closePath();
        });
      }
      bigEye(bhx - bhr * 0.4, bhy - bhr * 0.18, bhr * (kind === 'owl' ? 0.42 : 0.3));
      bigEye(bhx + bhr * 0.4, bhy - bhr * 0.18, bhr * (kind === 'owl' ? 0.42 : 0.3));
      ellipse(ctx, bhx - bhr * 0.68, bhy + bhr * 0.35, bhr * 0.26, bhr * 0.16, 'rgba(244,130,130,0.55)');
      ellipse(ctx, bhx + bhr * 0.68, bhy + bhr * 0.35, bhr * 0.26, bhr * 0.16, 'rgba(244,130,130,0.55)');
      headTopY = bhy - bhr * 1.3;
      return { cx: cx, headTopY: headTopY };
    }

    if (kind === 'fish') {
      var fyy = feetY - bodyH * 0.3 + Math.sin(t * 3) * bodyH * 0.03;
      shape(darkC, function () {
        ctx.moveTo(cx - dir * bodyH * 0.24, fyy);
        ctx.lineTo(cx - dir * bodyH * 0.46, fyy - bodyH * 0.17);
        ctx.lineTo(cx - dir * bodyH * 0.46, fyy + bodyH * 0.17);
        ctx.closePath();
      });
      shape(main, function () {
        ctx.ellipse(cx, fyy, bodyH * 0.3, bodyH * 0.2, 0, 0, Math.PI * 2);
      });
      shape(lightC, function () {
        ctx.ellipse(cx + dir * bodyH * 0.05, fyy + bodyH * 0.07, bodyH * 0.18, bodyH * 0.1, 0, 0, Math.PI * 2);
      });
      bigEye(cx + dir * bodyH * 0.16, fyy - bodyH * 0.05, bodyH * 0.055);
      talkMouth(cx + dir * bodyH * 0.26, fyy + bodyH * 0.07, bodyH * 0.06);
      [0, 1, 2].forEach(function (i) {
        var bp = ((t * 0.35 + i * 0.33) % 1);
        ctx.strokeStyle = 'rgba(125,211,252,0.8)'; ctx.lineWidth = ol * 0.8;
        ctx.beginPath();
        ctx.arc(cx + dir * bodyH * (0.34 + bp * 0.1), fyy - bp * bodyH * 0.4,
          bodyH * (0.025 + bp * 0.03), 0, Math.PI * 2);
        ctx.stroke();
      });
      return { cx: cx, headTopY: fyy - bodyH * 0.25 };
    }

    /* generic cute species: round body + big head, ear/snout variants.
       Covers cow/goat and every Phase 37/36 species kind + ghosts. */
    var ghosty = GHOST_KINDS.indexOf(kind) >= 0 || kind === 'ghost';
    var bodyCol = ghosty ? '#f4f7fb' : main;
    var gby = feetY - bodyH * 0.2 - bob;
    if (!ghosty) [-0.13, 0.13].forEach(function (f) {
      capsule(cx + bodyH * f, gby + bodyH * 0.12, cx + bodyH * f, feetY - bodyH * 0.015,
        bodyH * 0.085, darkC);
    });
    if (ghosty) {
      shape(bodyCol, function () {
        ctx.moveTo(cx - bodyH * 0.24, feetY - bodyH * 0.06);
        ctx.lineTo(cx - bodyH * 0.24, gby - bodyH * 0.18);
        ctx.quadraticCurveTo(cx - bodyH * 0.24, gby - bodyH * 0.52, cx, gby - bodyH * 0.52);
        ctx.quadraticCurveTo(cx + bodyH * 0.24, gby - bodyH * 0.52, cx + bodyH * 0.24, gby - bodyH * 0.18);
        ctx.lineTo(cx + bodyH * 0.24, feetY - bodyH * 0.06);
        for (var wi = 0; wi < 4; wi++) {
          ctx.quadraticCurveTo(cx + bodyH * (0.18 - wi * 0.12), feetY + bodyH * 0.015,
            cx + bodyH * (0.12 - wi * 0.12), feetY - bodyH * 0.06);
        }
        ctx.closePath();
      });
      bigEye(cx - bodyH * 0.09, gby - bodyH * 0.28, bodyH * 0.055);
      bigEye(cx + bodyH * 0.09, gby - bodyH * 0.28, bodyH * 0.055);
      ellipse(ctx, cx - bodyH * 0.16, gby - bodyH * 0.16, bodyH * 0.05, bodyH * 0.03, 'rgba(244,130,130,0.55)');
      ellipse(ctx, cx + bodyH * 0.16, gby - bodyH * 0.16, bodyH * 0.05, bodyH * 0.03, 'rgba(244,130,130,0.55)');
      talkMouth(cx, gby - bodyH * 0.12, bodyH * 0.07);
      return { cx: cx, headTopY: gby - bodyH * 0.58 };
    }
    shape(bodyCol, function () {
      ctx.ellipse(cx, gby, bodyH * 0.23, bodyH * 0.21, 0, 0, Math.PI * 2);
    });
    shape(lightC, function () {
      ctx.ellipse(cx, gby + bodyH * 0.07, bodyH * 0.14, bodyH * 0.13, 0, 0, Math.PI * 2);
    });
    var ghx = cx, ghy = gby - bodyH * 0.34, ghr = bodyH * 0.19;
    /* ears / horns / mane by kind */
    if (kind === 'khorgosh') [-1, 1].forEach(function (sd) {
      shape(bodyCol, function () {
        ctx.ellipse(ghx + sd * ghr * 0.45, ghy - ghr * 1.35, ghr * 0.3, ghr * 0.95, sd * 0.18, 0, Math.PI * 2);
      });
      shape('#f9a8d4', function () {
        ctx.ellipse(ghx + sd * ghr * 0.45, ghy - ghr * 1.3, ghr * 0.15, ghr * 0.65, sd * 0.18, 0, Math.PI * 2);
      });
    });
    else if (kind === 'singho') {
      shape('#d97706', function () { ctx.arc(ghx, ghy, ghr * 1.38, 0, Math.PI * 2); });
    } else if (kind === 'hati') [-1, 1].forEach(function (sd) {
      shape(darkC, function () {
        ctx.ellipse(ghx + sd * ghr * 1.05, ghy + ghr * 0.1, ghr * 0.55, ghr * 0.85, sd * 0.25, 0, Math.PI * 2);
      });
    });
    else if (['cow', 'goat', 'dragon', 'monster', 'valluk', 'panda', 'banr', 'idur'].indexOf(kind) >= 0)
      [-1, 1].forEach(function (sd) {
        if (kind === 'cow' || kind === 'goat' || kind === 'dragon' || kind === 'monster') {
          shape('#f4ead2', function () {
            ctx.moveTo(ghx + sd * ghr * 0.55, ghy - ghr * 0.75);
            ctx.quadraticCurveTo(ghx + sd * ghr * 1.05, ghy - ghr * 1.25, ghx + sd * ghr * 1.15, ghy - ghr * 0.55);
            ctx.quadraticCurveTo(ghx + sd * ghr * 0.8, ghy - ghr * 0.62, ghx + sd * ghr * 0.42, ghy - ghr * 0.45);
            ctx.closePath();
          });
        } else {
          shape(kind === 'panda' ? '#33303e' : bodyCol, function () {
            ctx.arc(ghx + sd * ghr * 0.82, ghy - ghr * 0.72, ghr * (kind === 'idur' ? 0.52 : 0.4), 0, Math.PI * 2);
          });
          if (kind === 'idur') shape('#f9a8d4', function () {
            ctx.arc(ghx + sd * ghr * 0.82, ghy - ghr * 0.72, ghr * 0.3, 0, Math.PI * 2);
          });
        }
      });
    else if (['shiyal', 'bagh'].indexOf(kind) >= 0) [-1, 1].forEach(function (sd) {
      shape(bodyCol, function () {
        ctx.moveTo(ghx + sd * ghr * 0.85, ghy - ghr * 0.4);
        ctx.lineTo(ghx + sd * ghr * 0.68, ghy - ghr * 1.3);
        ctx.lineTo(ghx + sd * ghr * 0.1, ghy - ghr * 0.8);
        ctx.closePath();
      });
    });
    if (kind === 'robot') {
      shape('#cbd5e1', function () { rr(ctx, ghx - ghr, ghy - ghr, ghr * 2, ghr * 1.9, ghr * 0.35); });
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol;
      ctx.beginPath(); ctx.moveTo(ghx, ghy - ghr); ctx.lineTo(ghx, ghy - ghr * 1.45); ctx.stroke();
      circle(ctx, ghx, ghy - ghr * 1.52, ghr * 0.16, '#dc2626');
      shape('#0ea5e9', function () { rr(ctx, ghx - ghr * 0.72, ghy - ghr * 0.55, ghr * 1.44, ghr * 0.8, ghr * 0.2); });
      circle(ctx, ghx - ghr * 0.36, ghy - ghr * 0.15, ghr * 0.17, '#ffffff');
      circle(ctx, ghx + ghr * 0.36, ghy - ghr * 0.15, ghr * 0.17, '#ffffff');
      talkMouth(ghx, ghy + ghr * 0.55, ghr * 0.4);
      return { cx: cx, headTopY: ghy - ghr * 1.7 };
    }
    shape(bodyCol, function () { ctx.arc(ghx, ghy, ghr, 0, Math.PI * 2); });
    if (kind === 'panda') [-1, 1].forEach(function (sd) {
      shape('#33303e', function () {
        ctx.ellipse(ghx + sd * ghr * 0.4, ghy - ghr * 0.12, ghr * 0.3, ghr * 0.38, sd * 0.4, 0, Math.PI * 2);
      });
    });
    if (kind === 'bagh') {
      ctx.strokeStyle = 'rgba(38,34,46,0.55)'; ctx.lineWidth = ol * 1.1;
      [-0.35, 0, 0.35].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(ghx + off * ghr, ghy - ghr * 0.95);
        ctx.lineTo(ghx + off * ghr * 0.8, ghy - ghr * 0.55);
        ctx.stroke();
      });
    }
    if (kind === 'frog') [-1, 1].forEach(function (sd) {
      shape(bodyCol, function () { ctx.arc(ghx + sd * ghr * 0.55, ghy - ghr * 0.92, ghr * 0.34, 0, Math.PI * 2); });
      bigEye(ghx + sd * ghr * 0.55, ghy - ghr * 0.92, ghr * 0.26);
    });
    else {
      bigEye(ghx - ghr * 0.38, ghy - ghr * 0.14, ghr * 0.27);
      bigEye(ghx + ghr * 0.38, ghy - ghr * 0.14, ghr * 0.27);
    }
    ellipse(ctx, ghx - ghr * 0.62, ghy + ghr * 0.36, ghr * 0.24, ghr * 0.15, 'rgba(244,130,130,0.55)');
    ellipse(ctx, ghx + ghr * 0.62, ghy + ghr * 0.36, ghr * 0.24, ghr * 0.15, 'rgba(244,130,130,0.55)');
    if (kind === 'cow' || kind === 'pig') {
      shape('#f9c6d3', function () {
        ctx.ellipse(ghx, ghy + ghr * 0.45, ghr * 0.48, ghr * 0.34, 0, 0, Math.PI * 2);
      });
      circle(ctx, ghx - ghr * 0.18, ghy + ghr * 0.45, ghr * 0.08, '#b4536b');
      circle(ctx, ghx + ghr * 0.18, ghy + ghr * 0.45, ghr * 0.08, '#b4536b');
    } else if (kind === 'hati') {
      capsule(ghx, ghy + ghr * 0.35, ghx + dir * ghr * 0.25, ghy + ghr * 1.35, ghr * 0.42, bodyCol);
    } else if (kind === 'kochchop') {
      shape('#4d9b57', function () {
        ctx.ellipse(cx, gby - bodyH * 0.02, bodyH * 0.27, bodyH * 0.2, 0, Math.PI, Math.PI * 2);
      });
      talkMouth(ghx, ghy + ghr * 0.5, ghr * 0.36);
    } else if (kind === 'kumir') {
      shape(lightC, function () {
        rr(ctx, ghx - ghr * 0.55, ghy + ghr * 0.3, ghr * 1.1, ghr * 0.5, ghr * 0.22);
      });
      ctx.fillStyle = '#ffffff';
      for (var ti = 0; ti < 5; ti++)
        poly(ctx, [[ghx - ghr * 0.45 + ti * ghr * 0.22, ghy + ghr * 0.32],
          [ghx - ghr * 0.34 + ti * ghr * 0.22, ghy + ghr * 0.32],
          [ghx - ghr * 0.4 + ti * ghr * 0.22, ghy + ghr * 0.52]], '#ffffff');
    } else {
      shape(kind === 'banr' ? '#f2d5b8' : lightC, function () {
        ctx.ellipse(ghx, ghy + ghr * 0.48, ghr * 0.46, ghr * 0.34, 0, 0, Math.PI * 2);
      });
      shape('#33303e', function () {
        ctx.ellipse(ghx, ghy + ghr * 0.3, ghr * 0.15, ghr * 0.11, 0, 0, Math.PI * 2);
      });
      talkMouth(ghx, ghy + ghr * 0.62, ghr * 0.34);
    }
    headTopY = ghy - ghr * 1.35;
    return { cx: cx, headTopY: headTopY };
  }

  /* ======================================================================
     Phase 44 sets (original flat sets): hospital reception, vaccination,
     classroom, library, wedding hall, mehndi stage, sports field,
     playground, vegetable market, mosque courtyard (respectful, no
     sacred text), madrasa classroom, folklore village night, office,
     police station, farm yard, train station.
     ====================================================================== */
  var SETS44 = ['hospital-reception', 'vaccination-center', 'school-classroom',
    'school-library', 'wedding-hall', 'mehndi-stage', 'sports-field',
    'playground', 'vegetable-market', 'mosque-courtyard', 'madrasa-classroom',
    'folklore-village-night', 'office-room', 'police-station', 'farm-yard',
    'train-station'];
  function drawSet44(ctx, W, H, scene, t) {
    var u = Math.min(W, H) / 720;
    var groundY = H * 0.84;
    var dark = scene.timeOfDay === 'night';
    var dusk = scene.timeOfDay === 'evening';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function wall(c1, c2) {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    function floor(c, line) {
      ctx.fillStyle = c; ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = line; ctx.lineWidth = 2 * u;
      for (var i = 1; i < 7; i++) {
        ctx.beginPath(); ctx.moveTo(W * i / 7, groundY); ctx.lineTo(W * i / 7 - W * 0.03, H); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, groundY + (H - groundY) * 0.5); ctx.lineTo(W, groundY + (H - groundY) * 0.5); ctx.stroke();
    }
    function sky() {
      wall(dark ? '#141c3d' : dusk ? '#f6a15c' : '#8fd3f7',
        dark ? '#26305e' : dusk ? '#f9d976' : '#dff4ff');
      if (dark) {
        var r = rng(44);
        for (var i = 0; i < 70; i++) circle(ctx, r() * W, r() * H * 0.5, (1 + r() * 2) * u, 'rgba(255,255,255,0.9)');
        circle(ctx, W * 0.86, H * 0.14, 34 * u, '#f5eeda');
        circle(ctx, W * 0.845, H * 0.125, 30 * u, '#1a2450');
      } else circle(ctx, W * 0.88, H * 0.13, 36 * u, '#ffd93c');
    }
    function sign(x, y, w, h, text, bg) { signBoard(ctx, x, y, w, h, text, bg || '#14532d', '#ffffff', u); }
    function chairs(x, y, n, c) {
      for (var i = 0; i < n; i++) {
        var cx = x + i * W * 0.085;
        ctx.fillStyle = c; rr(ctx, cx, y, W * 0.065, H * 0.09, 8 * u); ctx.fill();
        ctx.fillStyle = shade(c, 0.75); rr(ctx, cx, y + H * 0.085, W * 0.065, H * 0.025, 5 * u); ctx.fill();
        ctx.fillStyle = '#64748b';
        ctx.fillRect(cx + 6 * u, y + H * 0.11, 5 * u, groundY - y - H * 0.11);
        ctx.fillRect(cx + W * 0.065 - 11 * u, y + H * 0.11, 5 * u, groundY - y - H * 0.11);
      }
    }
    function desk(x, y, w, c) {
      ctx.fillStyle = c; rr(ctx, x, y, w, H * 0.035, 6 * u); ctx.fill();
      ctx.fillStyle = shade(c, 0.8);
      ctx.fillRect(x + 8 * u, y + H * 0.035, 10 * u, groundY - y - H * 0.035);
      ctx.fillRect(x + w - 18 * u, y + H * 0.035, 10 * u, groundY - y - H * 0.035);
      ctx.fillRect(x + w * 0.06, y + H * 0.05, w * 0.3, groundY - y - H * 0.08);
    }
    function plant(x, y, s) {
      ctx.fillStyle = '#b45309';
      poly(ctx, [[x - 20 * u * s, y], [x + 20 * u * s, y], [x + 14 * u * s, y + 34 * u * s], [x - 14 * u * s, y + 34 * u * s]], '#b45309');
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 6 * u * s;
      [-0.7, -0.3, 0, 0.3, 0.7].forEach(function (a) {
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.sin(a) * 34 * u * s, y - 34 * u * s,
          x + Math.sin(a) * 52 * u * s, y - (52 - Math.abs(a) * 22) * u * s);
        ctx.stroke();
      });
    }
    function garland(x1, y1, x2, sag, cols) {
      var n = 16;
      for (var i = 0; i <= n; i++) {
        var f = i / n, x = x1 + (x2 - x1) * f;
        var y = y1 + Math.sin(f * Math.PI) * sag;
        circle(ctx, x, y, 9 * u, cols[i % cols.length]);
        circle(ctx, x, y, 4 * u, '#fff7ed');
      }
    }
    function stringLights(y, sag) {
      for (var row = 0; row < 2; row++) {
        var yy = y + row * H * 0.09;
        ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath(); ctx.moveTo(0, yy);
        ctx.quadraticCurveTo(W / 2, yy + sag * 2, W, yy); ctx.stroke();
        for (var i = 0; i <= 18; i++) {
          var f = i / 18, x = f * W;
          var ly = yy + Math.sin(f * Math.PI) * sag + 8 * u;
          var cols = ['#facc15', '#f472b6', '#38bdf8', '#4ade80'];
          var tw = 0.7 + 0.3 * Math.sin(t * 4 + i * 1.3 + row);
          circle(ctx, x, ly, 7 * u * tw, cols[i % 4]);
          circle(ctx, x, ly, 13 * u * tw, 'rgba(253,224,71,0.22)');
        }
      }
    }
    function clock(x, y, r) {
      circle(ctx, x, y, r, '#ffffff');
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - r * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.48, y + r * 0.2); ctx.stroke();
      circle(ctx, x, y, 4 * u, '#dc2626');
    }
    function windowBox(x, y, w, h) {
      ctx.fillStyle = dark ? '#1e2a52' : '#a8dcf7';
      rr(ctx, x, y, w, h, 10 * u); ctx.fill();
      if (!dark) { circle(ctx, x + w * 0.75, y + h * 0.28, 15 * u, '#ffd93c');
        ctx.fillStyle = '#57b96a'; ctx.fillRect(x, y + h * 0.78, w, h * 0.22); }
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
      rr(ctx, x, y, w, h, 10 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
      ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
    }

    if (scene.set === 'hospital-reception') {
      wall(dark ? '#26314d' : '#ecfdf5', dark ? '#1a2238' : '#d1fae5');
      floor(dark ? '#334155' : '#cbd5e1', 'rgba(100,116,139,0.45)');
      sign(W * 0.3, H * 0.05, W * 0.4, H * 0.085, 'হাসপাতাল রিসেপশন', '#0f766e');
      ctx.fillStyle = '#ffffff'; rr(ctx, W * 0.06, H * 0.06, W * 0.11, H * 0.13, 12 * u); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(W * 0.1, H * 0.08, W * 0.03, H * 0.09);
      ctx.fillRect(W * 0.075, H * 0.11, W * 0.08, H * 0.03);
      /* info board */
      ctx.fillStyle = '#ffffff'; rr(ctx, W * 0.8, H * 0.07, W * 0.16, H * 0.3, 10 * u); ctx.fill();
      ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 4 * u; rr(ctx, W * 0.8, H * 0.07, W * 0.16, H * 0.3, 10 * u); ctx.stroke();
      for (var ib = 0; ib < 5; ib++) {
        ctx.fillStyle = ib % 2 ? '#99f6e4' : '#0d9488';
        rr(ctx, W * 0.82, H * (0.1 + ib * 0.05), W * 0.12, H * 0.026, 6 * u); ctx.fill();
      }
      /* counter */
      ctx.fillStyle = '#0d9488'; rr(ctx, W * 0.3, groundY - H * 0.2, W * 0.42, H * 0.2, 12 * u); ctx.fill();
      ctx.fillStyle = '#f0fdfa'; rr(ctx, W * 0.28, groundY - H * 0.235, W * 0.46, H * 0.04, 8 * u); ctx.fill();
      sign(W * 0.4, groundY - H * 0.16, W * 0.22, H * 0.06, 'তথ্য ও টিকিট', '#115e59');
      /* monitor + phone on counter */
      ctx.fillStyle = '#1e293b'; rr(ctx, W * 0.36, groundY - H * 0.36, W * 0.11, H * 0.11, 6 * u); ctx.fill();
      ctx.fillStyle = '#7dd3fc'; rr(ctx, W * 0.37, groundY - H * 0.35, W * 0.09, H * 0.09, 4 * u); ctx.fill();
      ctx.fillStyle = '#334155'; ctx.fillRect(W * 0.405, groundY - H * 0.25, W * 0.02, H * 0.02);
      chairs(W * 0.05, groundY - H * 0.17, 3, '#38bdf8');
      chairs(W * 0.76, groundY - H * 0.17, 2, '#34d399');
      plant(W * 0.93, groundY - H * 0.07, 1);
      clock(W * 0.65, H * 0.16, 30 * u);
      return groundY;
    }
    if (scene.set === 'vaccination-center') {
      wall(dark ? '#2b3350' : '#fff7ed', dark ? '#1d2438' : '#ffedd5');
      floor(dark ? '#3f3a33' : '#e7e5e4', 'rgba(120,100,80,0.4)');
      sign(W * 0.26, H * 0.05, W * 0.48, H * 0.095, 'টিকাদান কেন্দ্র', '#ea580c');
      garland(W * 0.1, H * 0.19, W * 0.9, H * 0.05, ['#f97316', '#facc15', '#4ade80']);
      /* shield poster */
      ctx.fillStyle = '#ffffff'; rr(ctx, W * 0.06, H * 0.24, W * 0.15, H * 0.3, 10 * u); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W * 0.135, H * 0.28);
      ctx.quadraticCurveTo(W * 0.19, H * 0.31, W * 0.185, H * 0.4);
      ctx.quadraticCurveTo(W * 0.18, H * 0.48, W * 0.135, H * 0.52);
      ctx.quadraticCurveTo(W * 0.09, H * 0.48, W * 0.085, H * 0.4);
      ctx.quadraticCurveTo(W * 0.08, H * 0.31, W * 0.135, H * 0.28);
      ctx.closePath(); ctx.fillStyle = '#0ea5e9'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.105, H * 0.4); ctx.lineTo(W * 0.13, H * 0.44); ctx.lineTo(W * 0.17, H * 0.35); ctx.stroke();
      desk(W * 0.34, groundY - H * 0.17, W * 0.34, '#b45309');
      /* cold box + vials */
      ctx.fillStyle = '#f8fafc'; rr(ctx, W * 0.38, groundY - H * 0.3, W * 0.13, H * 0.13, 8 * u); ctx.fill();
      ctx.fillStyle = '#38bdf8'; rr(ctx, W * 0.38, groundY - H * 0.3, W * 0.13, H * 0.04, 8 * u); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.fillRect(W * 0.435, groundY - H * 0.265, W * 0.02, H * 0.05);
      ctx.fillRect(W * 0.42, groundY - H * 0.25, W * 0.05, H * 0.02);
      for (var vi = 0; vi < 4; vi++) {
        ctx.fillStyle = ['#f472b6', '#4ade80', '#facc15', '#38bdf8'][vi];
        rr(ctx, W * (0.55 + vi * 0.035), groundY - H * 0.24, W * 0.022, H * 0.07, 4 * u); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(W * (0.55 + vi * 0.035), groundY - H * 0.255, W * 0.022, H * 0.018);
      }
      chairs(W * 0.74, groundY - H * 0.17, 3, '#fb923c');
      plant(W * 0.08, groundY - H * 0.07, 0.9);
      return groundY;
    }
    if (scene.set === 'school-classroom') {
      wall(dark ? '#33304e' : '#fef9c3', dark ? '#242138' : '#fde68a');
      floor(dark ? '#4a3626' : '#b07a45', 'rgba(0,0,0,0.18)');
      /* blackboard */
      ctx.fillStyle = '#14532d'; rr(ctx, W * 0.14, H * 0.07, W * 0.56, H * 0.36, 10 * u); ctx.fill();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 8 * u; rr(ctx, W * 0.14, H * 0.07, W * 0.56, H * 0.36, 10 * u); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = '700 ' + Math.round(44 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('অ আ ক খ', W * 0.19, H * 0.16);
      ctx.font = '700 ' + Math.round(36 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.fillText('২ + ৩ = ৫', W * 0.19, H * 0.27);
      ctx.fillText('A B C D', W * 0.45, H * 0.16);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3.5 * u;
      ctx.beginPath(); ctx.arc(W * 0.56, H * 0.3, 26 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.56, H * 0.3); ctx.lineTo(W * 0.56 + 26 * u, H * 0.3); ctx.stroke();
      ctx.fillStyle = '#ffffff'; rr(ctx, W * 0.2, H * 0.45, W * 0.44, H * 0.018, 4 * u); ctx.fill();
      windowBox(W * 0.78, H * 0.09, W * 0.17, H * 0.3);
      clock(W * 0.08, H * 0.15, 28 * u);
      /* benches rows */
      [0.08, 0.38, 0.68].forEach(function (fx) {
        desk(W * fx, groundY - H * 0.13, W * 0.24, '#92400e');
        ctx.fillStyle = '#b45309'; rr(ctx, W * fx, groundY - H * 0.045, W * 0.24, H * 0.03, 5 * u); ctx.fill();
      });
      /* books on a bench */
      ['#dc2626', '#2563eb', '#16a34a'].forEach(function (c, i) {
        ctx.fillStyle = c; rr(ctx, W * (0.44 + i * 0.045), groundY - H * 0.165, W * 0.04, H * 0.035, 3 * u); ctx.fill();
      });
      return groundY;
    }
    if (scene.set === 'school-library') {
      wall(dark ? '#2e2a44' : '#f5f0e6', dark ? '#201d33' : '#e8dcc3');
      floor(dark ? '#3d2c1e' : '#92600f', 'rgba(0,0,0,0.2)');
      sign(W * 0.36, H * 0.04, W * 0.28, H * 0.075, 'লাইব্রেরি', '#7c2d12');
      var bookCols = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0d9488'];
      [0.04, 0.68].forEach(function (fx, si) {
        ctx.fillStyle = '#7a4a21'; rr(ctx, W * fx, H * 0.16, W * 0.28, H * 0.62, 8 * u); ctx.fill();
        for (var shelf = 0; shelf < 4; shelf++) {
          var sy = H * (0.2 + shelf * 0.15);
          for (var bi = 0; bi < 9; bi++) {
            var bh = H * (0.085 + ((bi + shelf + si) % 3) * 0.012);
            ctx.fillStyle = bookCols[(bi + shelf * 2 + si) % bookCols.length];
            rr(ctx, W * fx + W * 0.015 + bi * W * 0.028, sy + H * 0.1 - bh, W * 0.022, bh, 3 * u); ctx.fill();
          }
          ctx.fillStyle = '#5b3a1e'; ctx.fillRect(W * fx + 4 * u, sy + H * 0.1, W * 0.28 - 8 * u, 6 * u);
        }
      });
      desk(W * 0.36, groundY - H * 0.15, W * 0.28, '#92400e');
      /* open book + lamp */
      ctx.fillStyle = '#ffffff';
      poly(ctx, [[W * 0.44, groundY - H * 0.17], [W * 0.5, groundY - H * 0.19], [W * 0.5, groundY - H * 0.145], [W * 0.44, groundY - H * 0.13]], '#ffffff');
      poly(ctx, [[W * 0.56, groundY - H * 0.17], [W * 0.5, groundY - H * 0.19], [W * 0.5, groundY - H * 0.145], [W * 0.56, groundY - H * 0.13]], '#fef9c3');
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.6, groundY - H * 0.15); ctx.lineTo(W * 0.6, groundY - H * 0.3); ctx.stroke();
      poly(ctx, [[W * 0.565, groundY - H * 0.3], [W * 0.635, groundY - H * 0.3], [W * 0.62, groundY - H * 0.36], [W * 0.58, groundY - H * 0.36]], '#16a34a');
      circle(ctx, W * 0.6, groundY - H * 0.29, 26 * u, 'rgba(253,224,71,0.35)');
      chairs(W * 0.42, groundY - H * 0.1, 2, '#b45309');
      return groundY;
    }
    if (scene.set === 'wedding-hall') {
      wall(dark ? '#3b2340' : '#fdf2f8', dark ? '#2a1830' : '#fce7f3');
      floor(dark ? '#4a2c3a' : '#f9a8d4', 'rgba(150,40,90,0.25)');
      stringLights(H * 0.03, H * 0.05);
      /* stage backdrop */
      ctx.fillStyle = '#7e22ce'; rr(ctx, W * 0.16, H * 0.16, W * 0.68, H * 0.5, 16 * u); ctx.fill();
      ctx.fillStyle = '#a855f7'; rr(ctx, W * 0.2, H * 0.2, W * 0.6, H * 0.42, 14 * u); ctx.fill();
      for (var dr = 0; dr < 9; dr++) {
        ctx.fillStyle = dr % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(W * (0.2 + dr * 0.067), H * 0.2, W * 0.033, H * 0.42);
      }
      garland(W * 0.18, H * 0.2, W * 0.82, H * 0.09, ['#f472b6', '#ffffff', '#facc15']);
      garland(W * 0.24, H * 0.3, W * 0.76, H * 0.07, ['#ffffff', '#f9a8d4', '#fde047']);
      heart44(ctx, W * 0.5, H * 0.36, 34 * u, '#ec4899');
      /* stage platform + sofa */
      ctx.fillStyle = '#831843'; rr(ctx, W * 0.1, groundY - H * 0.09, W * 0.8, H * 0.09, 10 * u); ctx.fill();
      ctx.fillStyle = '#dc2626'; rr(ctx, W * 0.34, groundY - H * 0.24, W * 0.32, H * 0.15, 16 * u); ctx.fill();
      ctx.fillStyle = '#b91c1c'; rr(ctx, W * 0.31, groundY - H * 0.2, W * 0.06, H * 0.11, 12 * u); ctx.fill();
      rr(ctx, W * 0.63, groundY - H * 0.2, W * 0.06, H * 0.11, 12 * u); ctx.fill();
      ctx.fillStyle = '#facc15'; rr(ctx, W * 0.4, groundY - H * 0.19, W * 0.08, H * 0.07, 8 * u); ctx.fill();
      rr(ctx, W * 0.52, groundY - H * 0.19, W * 0.08, H * 0.07, 8 * u); ctx.fill();
      /* flower stands */
      [0.14, 0.86].forEach(function (fx) {
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 6 * u;
        ctx.beginPath(); ctx.moveTo(W * fx, groundY); ctx.lineTo(W * fx, groundY - H * 0.28); ctx.stroke();
        for (var fi = 0; fi < 7; fi++) {
          var fa = fi / 7 * Math.PI * 2;
          circle(ctx, W * fx + Math.cos(fa) * 26 * u, groundY - H * 0.32 + Math.sin(fa) * 22 * u,
            13 * u, ['#f472b6', '#ffffff', '#facc15'][fi % 3]);
        }
      });
      return groundY;
    }
    if (scene.set === 'mehndi-stage') {
      wall(dark ? '#40342a' : '#fef9c3', dark ? '#2e251d' : '#fde68a');
      floor(dark ? '#57452a' : '#f59e0b', 'rgba(146,64,14,0.35)');
      /* drapes */
      for (var di = 0; di < 10; di++) {
        ctx.fillStyle = di % 2 ? '#facc15' : '#f97316';
        poly(ctx, [[W * di * 0.1, 0], [W * (di + 1) * 0.1, 0],
          [W * (di + 0.85) * 0.1, H * 0.34], [W * (di + 0.15) * 0.1, H * 0.34]],
          di % 2 ? '#facc15' : '#f97316');
      }
      garland(W * 0.05, H * 0.3, W * 0.95, H * 0.08, ['#f97316', '#facc15', '#ffffff']);
      garland(W * 0.15, H * 0.42, W * 0.85, H * 0.06, ['#facc15', '#fb923c', '#f472b6']);
      sign(W * 0.38, H * 0.36, W * 0.24, H * 0.07, 'মেহেদি সন্ধ্যা', '#c2410c');
      /* low seat + cushions */
      ellipse(ctx, W * 0.5, groundY - H * 0.02, W * 0.3, H * 0.045, '#dc2626');
      ellipse(ctx, W * 0.5, groundY - H * 0.035, W * 0.24, H * 0.035, '#f472b6');
      ctx.fillStyle = '#16a34a'; rr(ctx, W * 0.3, groundY - H * 0.13, W * 0.11, H * 0.09, 14 * u); ctx.fill();
      ctx.fillStyle = '#7c3aed'; rr(ctx, W * 0.59, groundY - H * 0.13, W * 0.11, H * 0.09, 14 * u); ctx.fill();
      /* henna bowls + cones */
      [0.18, 0.82].forEach(function (fx) {
        ellipse(ctx, W * fx, groundY - H * 0.03, 44 * u, 16 * u, '#92400e');
        ellipse(ctx, W * fx, groundY - H * 0.045, 36 * u, 12 * u, '#365314');
        poly(ctx, [[W * fx - 8 * u, groundY - H * 0.05], [W * fx + 26 * u, groundY - H * 0.16],
          [W * fx + 34 * u, groundY - H * 0.05]], '#b45309');
      });
      stringLights(H * 0.52, H * 0.03);
      return groundY;
    }
    if (scene.set === 'sports-field') {
      sky();
      /* stands */
      ctx.fillStyle = dark ? '#334155' : '#64748b';
      ctx.fillRect(0, H * 0.2, W, H * 0.3);
      var r = rng(7);
      for (var ci = 0; ci < 260; ci++) {
        circle(ctx, r() * W, H * 0.22 + r() * H * 0.26, 5 * u,
          ['#f87171', '#fbbf24', '#38bdf8', '#4ade80', '#f9a8d4', '#ffffff'][ci % 6]);
      }
      ctx.fillStyle = dark ? '#1e293b' : '#475569'; ctx.fillRect(0, H * 0.18, W, H * 0.035);
      sign(W * 0.36, H * 0.1, W * 0.28, H * 0.07, 'খেলার মাঠ', '#15803d');
      /* floodlights */
      [0.06, 0.94].forEach(function (fx) {
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 7 * u;
        ctx.beginPath(); ctx.moveTo(W * fx, H * 0.5); ctx.lineTo(W * fx, H * 0.1); ctx.stroke();
        ctx.fillStyle = '#1e293b'; rr(ctx, W * fx - 34 * u, H * 0.045, 68 * u, 40 * u, 8 * u); ctx.fill();
        for (var li = 0; li < 4; li++)
          circle(ctx, W * fx - 24 * u + li * 16 * u, H * 0.045 + 20 * u, 6 * u, dark ? '#fef9c3' : '#e2e8f0');
        if (dark) circle(ctx, W * fx, H * 0.08, 60 * u, 'rgba(254,249,195,0.2)');
      });
      /* pitch */
      ctx.fillStyle = dark ? '#166534' : '#22c55e'; ctx.fillRect(0, H * 0.5, W, H * 0.5);
      for (var pi = 0; pi < 8; pi++) {
        ctx.fillStyle = pi % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(W * pi / 8, H * 0.5, W / 8, H * 0.5);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(W / 2, H * 0.5); ctx.lineTo(W / 2, H); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(W / 2, H * 0.78, W * 0.13, H * 0.11, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(W * 0.02, H * 0.6, W * 0.14, H * 0.3);
      ctx.strokeRect(W * 0.84, H * 0.6, W * 0.14, H * 0.3);
      /* goalposts */
      [0.045, 0.955].forEach(function (fx) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7 * u;
        ctx.beginPath();
        ctx.moveTo(W * fx, groundY + H * 0.06); ctx.lineTo(W * fx, groundY - H * 0.2);
        ctx.lineTo(W * fx + (fx < 0.5 ? 1 : -1) * W * 0.07, groundY - H * 0.2);
        ctx.stroke();
      });
      circle(ctx, W * 0.5, H * 0.9, 20 * u, '#ffffff');
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.arc(W * 0.5, H * 0.9, 20 * u, 0, Math.PI * 2); ctx.stroke();
      poly(ctx, [[W * 0.5, H * 0.9 - 8 * u], [W * 0.5 + 8 * u, H * 0.9 - 2 * u],
        [W * 0.5 + 5 * u, H * 0.9 + 7 * u], [W * 0.5 - 5 * u, H * 0.9 + 7 * u],
        [W * 0.5 - 8 * u, H * 0.9 - 2 * u]], '#1e293b');
      return groundY;
    }
    if (scene.set === 'playground') {
      sky();
      ctx.fillStyle = dark ? '#14532d' : '#4ade80'; ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = dark ? '#166534' : '#86efac';
      ellipse(ctx, W * 0.5, H * 0.93, W * 0.46, H * 0.05, dark ? '#166534' : '#86efac');
      drawTree(ctx, W * 0.08, groundY + H * 0.02, u * 1.15, dark);
      drawTree(ctx, W * 0.94, groundY + H * 0.02, u, dark);
      /* slide */
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 8 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.2, groundY); ctx.lineTo(W * 0.2, groundY - H * 0.34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.27, groundY); ctx.lineTo(W * 0.27, groundY - H * 0.34); ctx.stroke();
      for (var st = 0; st < 4; st++) {
        ctx.beginPath(); ctx.moveTo(W * 0.2, groundY - H * (0.07 + st * 0.08));
        ctx.lineTo(W * 0.27, groundY - H * (0.07 + st * 0.08)); ctx.stroke();
      }
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 20 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.235, groundY - H * 0.35);
      ctx.quadraticCurveTo(W * 0.36, groundY - H * 0.2, W * 0.46, groundY - H * 0.03); ctx.stroke();
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 8 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.235, groundY - H * 0.365);
      ctx.quadraticCurveTo(W * 0.36, groundY - H * 0.215, W * 0.46, groundY - H * 0.045); ctx.stroke();
      /* swing (animated) */
      ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 8 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.6, groundY); ctx.lineTo(W * 0.66, groundY - H * 0.42);
      ctx.lineTo(W * 0.86, groundY - H * 0.42); ctx.lineTo(W * 0.92, groundY); ctx.stroke();
      [0.7, 0.82].forEach(function (fx, i) {
        var sway = Math.sin(t * 1.8 + i * 2.1) * 0.16;
        var tx = W * fx, ty = groundY - H * 0.42;
        var bx = tx + Math.sin(sway) * H * 0.3, by = ty + Math.cos(sway) * H * 0.3;
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.5 * u;
        ctx.beginPath(); ctx.moveTo(tx - 16 * u, ty); ctx.lineTo(bx - 16 * u, by); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx + 16 * u, ty); ctx.lineTo(bx + 16 * u, by); ctx.stroke();
        ctx.fillStyle = i ? '#f59e0b' : '#db2777';
        rr(ctx, bx - 26 * u, by, 52 * u, 10 * u, 5 * u); ctx.fill();
      });
      /* seesaw */
      var tilt = Math.sin(t * 1.4) * 0.12;
      ctx.save(); ctx.translate(W * 0.5, groundY - H * 0.07); ctx.rotate(tilt);
      ctx.fillStyle = '#7c3aed'; rr(ctx, -W * 0.13, -6 * u, W * 0.26, 12 * u, 6 * u); ctx.fill();
      ctx.restore();
      poly(ctx, [[W * 0.47, groundY], [W * 0.53, groundY], [W * 0.5, groundY - H * 0.07]], '#92400e');
      return groundY;
    }
    if (scene.set === 'vegetable-market') {
      sky();
      ctx.fillStyle = dark ? '#3f3a33' : '#d6c7a8'; ctx.fillRect(0, groundY, W, H - groundY);
      sign(W * 0.36, H * 0.06, W * 0.28, H * 0.075, 'সবজি বাজার', '#15803d');
      var stalls = [
        { x: 0.03, awn: '#dc2626', veg: ['#f97316', '#fb923c', '#ea580c'] },
        { x: 0.36, awn: '#16a34a', veg: ['#22c55e', '#4ade80', '#15803d'] },
        { x: 0.69, awn: '#2563eb', veg: ['#a855f7', '#facc15', '#dc2626'] }
      ];
      stalls.forEach(function (st, si) {
        var x = W * st.x, w = W * 0.28;
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 8 * u;
        ctx.beginPath(); ctx.moveTo(x + 10 * u, groundY); ctx.lineTo(x + 10 * u, H * 0.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + w - 10 * u, groundY); ctx.lineTo(x + w - 10 * u, H * 0.3); ctx.stroke();
        for (var ai = 0; ai < 6; ai++) {
          ctx.fillStyle = ai % 2 ? '#ffffff' : st.awn;
          poly(ctx, [[x - 8 * u + ai * w / 6, H * 0.32], [x - 8 * u + (ai + 1) * w / 6, H * 0.32],
            [x + w / 2 + (ai - 2.5) * w / 9, H * 0.2]], ai % 2 ? '#ffffff' : st.awn);
        }
        ctx.fillStyle = '#92400e'; rr(ctx, x, groundY - H * 0.16, w, H * 0.16, 8 * u); ctx.fill();
        for (var crate = 0; crate < 3; crate++) {
          var cx = x + w * (0.06 + crate * 0.32);
          ctx.fillStyle = '#b45309'; rr(ctx, cx, groundY - H * 0.24, w * 0.28, H * 0.09, 6 * u); ctx.fill();
          for (var vi = 0; vi < 6; vi++) {
            circle(ctx, cx + w * 0.05 + (vi % 3) * w * 0.09,
              groundY - H * 0.245 - Math.floor(vi / 3) * H * 0.035, 15 * u, st.veg[(vi + si) % 3]);
          }
        }
      });
      /* hanging scale */
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.5, H * 0.32); ctx.lineTo(W * 0.5, H * 0.44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.44, H * 0.44); ctx.lineTo(W * 0.56, H * 0.44); ctx.stroke();
      ellipse(ctx, W * 0.44, H * 0.5, 34 * u, 10 * u, '#94a3b8');
      ellipse(ctx, W * 0.56, H * 0.5, 34 * u, 10 * u, '#94a3b8');
      circle(ctx, W * 0.44, H * 0.485, 12 * u, '#f97316');
      circle(ctx, W * 0.465, H * 0.49, 10 * u, '#22c55e');
      return groundY;
    }
    if (scene.set === 'mosque-courtyard') {
      sky();
      /* mosque building (abstract, respectful: dome + minaret, no text) */
      ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
      rr(ctx, W * 0.22, H * 0.34, W * 0.56, groundY - H * 0.34, 10 * u); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4 * u;
      rr(ctx, W * 0.22, H * 0.34, W * 0.56, groundY - H * 0.34, 10 * u); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(W * 0.3, H * 0.34);
      ctx.quadraticCurveTo(W * 0.32, H * 0.12, W * 0.5, H * 0.1);
      ctx.quadraticCurveTo(W * 0.68, H * 0.12, W * 0.7, H * 0.34);
      ctx.closePath(); ctx.fillStyle = '#0d9488'; ctx.fill();
      ctx.strokeStyle = '#0f766e'; ctx.stroke();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.5, H * 0.1); ctx.lineTo(W * 0.5, H * 0.045); ctx.stroke();
      circle(ctx, W * 0.5, H * 0.04, 8 * u, '#facc15');
      /* minaret */
      ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
      rr(ctx, W * 0.845, H * 0.2, W * 0.055, groundY - H * 0.2, 8 * u); ctx.fill();
      ctx.fillStyle = '#0d9488'; rr(ctx, W * 0.83, H * 0.3, W * 0.085, H * 0.035, 6 * u); ctx.fill();
      poly(ctx, [[W * 0.835, H * 0.2], [W * 0.872, H * 0.08], [W * 0.91, H * 0.2]], '#0d9488');
      circle(ctx, W * 0.872, H * 0.07, 7 * u, '#facc15');
      /* arched windows + door */
      [0.3, 0.42, 0.58, 0.7].forEach(function (fx) {
        ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(W * fx - W * 0.03, H * 0.62);
        ctx.lineTo(W * fx - W * 0.03, H * 0.48);
        ctx.quadraticCurveTo(W * fx, H * 0.4, W * fx + W * 0.03, H * 0.48);
        ctx.lineTo(W * fx + W * 0.03, H * 0.62);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 4 * u; ctx.stroke();
      });
      ctx.fillStyle = '#115e59';
      ctx.beginPath();
      ctx.moveTo(W * 0.465, groundY); ctx.lineTo(W * 0.465, H * 0.58);
      ctx.quadraticCurveTo(W * 0.5, H * 0.5, W * 0.535, H * 0.58);
      ctx.lineTo(W * 0.535, groundY); ctx.closePath(); ctx.fill();
      /* courtyard tiles */
      ctx.fillStyle = dark ? '#475569' : '#e2e8f0'; ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = 'rgba(100,116,139,0.5)'; ctx.lineWidth = 2.5 * u;
      for (var ti = 1; ti < 9; ti++) {
        ctx.beginPath(); ctx.moveTo(W * ti / 9, groundY); ctx.lineTo(W * ti / 9 - W * 0.02, H); ctx.stroke();
      }
      /* ablution taps row (left) */
      ctx.fillStyle = '#cbd5e1'; rr(ctx, W * 0.03, groundY - H * 0.16, W * 0.15, H * 0.16, 8 * u); ctx.fill();
      for (var wi = 0; wi < 3; wi++) {
        var wx = W * (0.055 + wi * 0.045);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u;
        ctx.beginPath(); ctx.moveTo(wx, groundY - H * 0.12); ctx.lineTo(wx + 14 * u, groundY - H * 0.12);
        ctx.lineTo(wx + 14 * u, groundY - H * 0.1); ctx.stroke();
        ctx.strokeStyle = 'rgba(56,189,248,0.85)'; ctx.lineWidth = 3.5 * u;
        ctx.beginPath(); ctx.moveTo(wx + 14 * u, groundY - H * 0.1);
        ctx.lineTo(wx + 14 * u, groundY - H * 0.03 + Math.sin(t * 6 + wi) * 3 * u); ctx.stroke();
      }
      plant(W * 0.93, groundY - H * 0.07, 1.1);
      drawTree(ctx, W * 0.1, groundY + H * 0.01, u * 0.9, dark);
      return groundY;
    }
    if (scene.set === 'madrasa-classroom') {
      wall(dark ? '#2c3644' : '#ecfdf5', dark ? '#1f2733' : '#d1fae5');
      floor(dark ? '#3d4a3a' : '#a7c4a0', 'rgba(40,80,50,0.35)');
      /* board with geometric border (no sacred text) */
      ctx.fillStyle = '#134e4a'; rr(ctx, W * 0.2, H * 0.07, W * 0.6, H * 0.34, 12 * u); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4 * u;
      rr(ctx, W * 0.225, H * 0.095, W * 0.55, H * 0.29, 10 * u); ctx.stroke();
      for (var gi = 0; gi < 12; gi++) {
        var gx = W * (0.25 + gi * 0.045);
        poly(ctx, [[gx, H * 0.13], [gx + 12 * u, H * 0.165], [gx, H * 0.2], [gx - 12 * u, H * 0.165]], '#fde68a');
      }
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = '700 ' + Math.round(40 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('পড়াশোনা', W * 0.5, H * 0.29);
      windowBox(W * 0.04, H * 0.1, W * 0.13, H * 0.28);
      windowBox(W * 0.84, H * 0.1, W * 0.13, H * 0.28);
      /* low desks with rehal + book shapes */
      [0.14, 0.42, 0.7].forEach(function (fx) {
        ctx.fillStyle = '#92400e'; rr(ctx, W * fx, groundY - H * 0.09, W * 0.18, H * 0.09, 8 * u); ctx.fill();
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6 * u;
        ctx.beginPath();
        ctx.moveTo(W * (fx + 0.05), groundY - H * 0.09); ctx.lineTo(W * (fx + 0.09), groundY - H * 0.17);
        ctx.lineTo(W * (fx + 0.13), groundY - H * 0.09); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        poly(ctx, [[W * (fx + 0.035), groundY - H * 0.155], [W * (fx + 0.09), groundY - H * 0.185],
          [W * (fx + 0.09), groundY - H * 0.12], [W * (fx + 0.035), groundY - H * 0.1]], '#ffffff');
        poly(ctx, [[W * (fx + 0.145), groundY - H * 0.155], [W * (fx + 0.09), groundY - H * 0.185],
          [W * (fx + 0.09), groundY - H * 0.12], [W * (fx + 0.145), groundY - H * 0.1]], '#fef9c3');
      });
      /* prayer mats rolled in corner */
      [0, 1, 2].forEach(function (i) {
        ctx.fillStyle = ['#0d9488', '#b91c1c', '#1e40af'][i];
        rr(ctx, W * 0.9 + i * W * 0.028, groundY - H * 0.3, W * 0.024, H * 0.3, 8 * u); ctx.fill();
      });
      return groundY;
    }
    if (scene.set === 'folklore-village-night') {
      wall('#101736', '#1d2a52');
      var r = rng(99);
      for (var si = 0; si < 110; si++) circle(ctx, r() * W, r() * H * 0.55, (1 + r() * 2.2) * u, 'rgba(255,255,255,0.95)');
      circle(ctx, W * 0.82, H * 0.15, 42 * u, '#f5eeda');
      circle(ctx, W * 0.8, H * 0.135, 9 * u, '#e3d5b8');
      circle(ctx, W * 0.845, H * 0.175, 7 * u, '#e3d5b8');
      /* distant hills + mist */
      ctx.fillStyle = '#1c2f4a';
      ctx.beginPath(); ctx.moveTo(0, groundY - H * 0.18);
      ctx.quadraticCurveTo(W * 0.25, groundY - H * 0.34, W * 0.5, groundY - H * 0.2);
      ctx.quadraticCurveTo(W * 0.75, groundY - H * 0.32, W, groundY - H * 0.16);
      ctx.lineTo(W, groundY); ctx.lineTo(0, groundY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(203,225,255,0.16)';
      ellipse(ctx, W * 0.3, groundY - H * 0.12, W * 0.34, H * 0.045, 'rgba(203,225,255,0.16)');
      ellipse(ctx, W * 0.75, groundY - H * 0.06, W * 0.3, H * 0.04, 'rgba(203,225,255,0.13)');
      /* hut with warm window */
      ctx.fillStyle = '#4a3626'; rr(ctx, W * 0.58, groundY - H * 0.26, W * 0.26, H * 0.26, 8 * u); ctx.fill();
      poly(ctx, [[W * 0.55, groundY - H * 0.26], [W * 0.71, groundY - H * 0.44], [W * 0.87, groundY - H * 0.26]], '#6b4a2a');
      ctx.fillStyle = '#fde68a'; rr(ctx, W * 0.63, groundY - H * 0.2, W * 0.07, H * 0.1, 6 * u); ctx.fill();
      circle(ctx, W * 0.665, groundY - H * 0.15, 34 * u, 'rgba(253,224,71,0.3)');
      ctx.fillStyle = '#2c1d12'; rr(ctx, W * 0.75, groundY - H * 0.18, W * 0.06, H * 0.18, 6 * u); ctx.fill();
      /* banyan tree + owl */
      ctx.strokeStyle = '#241a12'; ctx.lineWidth = 26 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.16, groundY);
      ctx.quadraticCurveTo(W * 0.15, groundY - H * 0.3, W * 0.2, groundY - H * 0.44); ctx.stroke();
      ctx.lineWidth = 13 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.19, groundY - H * 0.4);
      ctx.quadraticCurveTo(W * 0.3, groundY - H * 0.52, W * 0.42, groundY - H * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.18, groundY - H * 0.42);
      ctx.quadraticCurveTo(W * 0.08, groundY - H * 0.54, W * 0.02, groundY - H * 0.5); ctx.stroke();
      ctx.fillStyle = '#173d26';
      [[0.08, 0.52, 0.13], [0.2, 0.58, 0.16], [0.34, 0.54, 0.13], [0.16, 0.46, 0.12]].forEach(function (b) {
        ellipse(ctx, W * b[0], groundY - H * b[1], W * b[2], H * 0.09, '#173d26');
      });
      /* hanging roots */
      ctx.strokeStyle = 'rgba(60,45,30,0.9)'; ctx.lineWidth = 4 * u;
      [0.3, 0.36, 0.05].forEach(function (fx) {
        ctx.beginPath(); ctx.moveTo(W * fx, groundY - H * 0.48);
        ctx.quadraticCurveTo(W * fx + 8 * u, groundY - H * 0.3, W * fx, groundY - H * 0.16); ctx.stroke();
      });
      /* owl on branch */
      ellipse(ctx, W * 0.38, groundY - H * 0.55, 17 * u, 22 * u, '#8a6a45');
      circle(ctx, W * 0.372, groundY - H * 0.575, 6 * u, '#fde047');
      circle(ctx, W * 0.39, groundY - H * 0.575, 6 * u, '#fde047');
      circle(ctx, W * 0.372, groundY - H * 0.575, 2.6 * u, '#111827');
      circle(ctx, W * 0.39, groundY - H * 0.575, 2.6 * u, '#111827');
      /* pond + moon reflection + fireflies */
      ctx.fillStyle = '#12294d'; ctx.fillRect(0, groundY, W, H - groundY);
      ellipse(ctx, W * 0.82, H * 0.92, W * 0.09, H * 0.02, 'rgba(245,238,218,0.55)');
      for (var fi = 0; fi < 26; fi++) {
        var fx2 = (Math.sin(fi * 12.9898) * 43758.5453) % 1;
        var fy2 = (Math.sin(fi * 78.233) * 12543.21) % 1;
        var px = Math.abs(fx2) * W + Math.sin(t * 1.3 + fi) * 14 * u;
        var py = groundY - H * 0.05 - Math.abs(fy2) * H * 0.4 + Math.cos(t * 1.7 + fi * 2) * 10 * u;
        var tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + fi * 1.7));
        circle(ctx, px, py, 4.5 * u * tw, 'rgba(253,224,71,' + (0.35 + tw * 0.6) + ')');
        circle(ctx, px, py, 11 * u * tw, 'rgba(253,224,71,0.18)');
      }
      return groundY;
    }
    if (scene.set === 'office-room') {
      wall(dark ? '#2b3247' : '#e0f2fe', dark ? '#1e2436' : '#bae6fd');
      floor(dark ? '#374151' : '#94a3b8', 'rgba(71,85,105,0.45)');
      sign(W * 0.38, H * 0.045, W * 0.24, H * 0.07, 'অফিস', '#1e40af');
      windowBox(W * 0.04, H * 0.08, W * 0.2, H * 0.34);
      /* chart board */
      ctx.fillStyle = '#ffffff'; rr(ctx, W * 0.72, H * 0.08, W * 0.24, H * 0.32, 10 * u); ctx.fill();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 4 * u; rr(ctx, W * 0.72, H * 0.08, W * 0.24, H * 0.32, 10 * u); ctx.stroke();
      [0.35, 0.55, 0.45, 0.8].forEach(function (bh, i) {
        ctx.fillStyle = ['#38bdf8', '#4ade80', '#facc15', '#f472b6'][i];
        ctx.fillRect(W * (0.75 + i * 0.05), H * 0.36 - H * 0.22 * bh, W * 0.032, H * 0.22 * bh);
      });
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.75, H * 0.3); ctx.lineTo(W * 0.82, H * 0.24);
      ctx.lineTo(W * 0.88, H * 0.27); ctx.lineTo(W * 0.94, H * 0.16); ctx.stroke();
      clock(W * 0.5, H * 0.17, 30 * u);
      /* desks with monitors */
      [0.08, 0.4, 0.7].forEach(function (fx, i) {
        desk(W * fx, groundY - H * 0.15, W * 0.24, '#475569');
        ctx.fillStyle = '#1e293b'; rr(ctx, W * (fx + 0.05), groundY - H * 0.31, W * 0.13, H * 0.13, 6 * u); ctx.fill();
        ctx.fillStyle = ['#7dd3fc', '#a7f3d0', '#fde68a'][i];
        rr(ctx, W * (fx + 0.06), groundY - H * 0.3, W * 0.11, H * 0.11, 4 * u); ctx.fill();
        ctx.fillStyle = '#334155'; ctx.fillRect(W * (fx + 0.1), groundY - H * 0.18, W * 0.03, H * 0.03);
        ctx.fillStyle = '#e2e8f0'; rr(ctx, W * (fx + 0.045), groundY - H * 0.17, W * 0.14, H * 0.018, 4 * u); ctx.fill();
        chairs(W * (fx + 0.07), groundY - H * 0.09, 1, '#2563eb');
      });
      plant(W * 0.96, groundY - H * 0.07, 1);
      return groundY;
    }
    if (scene.set === 'police-station') {
      wall(dark ? '#2e3448' : '#e2e8f0', dark ? '#21263a' : '#cbd5e1');
      floor(dark ? '#3a4157' : '#94a3b8', 'rgba(71,85,105,0.5)');
      sign(W * 0.34, H * 0.05, W * 0.32, H * 0.09, 'থানা', '#1e3a5f');
      /* flag */
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.08, groundY); ctx.lineTo(W * 0.08, H * 0.12); ctx.stroke();
      ctx.fillStyle = '#006a4e'; ctx.fillRect(W * 0.08, H * 0.12, W * 0.11, H * 0.07);
      circle(ctx, W * 0.135, H * 0.155, H * 0.023, '#f42a41');
      /* notice board */
      ctx.fillStyle = '#fef9c3'; rr(ctx, W * 0.76, H * 0.08, W * 0.2, H * 0.3, 10 * u); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 5 * u; rr(ctx, W * 0.76, H * 0.08, W * 0.2, H * 0.3, 10 * u); ctx.stroke();
      for (var ni = 0; ni < 6; ni++) {
        ctx.fillStyle = '#ffffff';
        rr(ctx, W * (0.78 + (ni % 2) * 0.09), H * (0.11 + Math.floor(ni / 2) * 0.09), W * 0.075, H * 0.07, 4 * u); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(W * (0.79 + (ni % 2) * 0.09), H * (0.13 + Math.floor(ni / 2) * 0.09), W * 0.055, 4 * u);
        ctx.fillRect(W * (0.79 + (ni % 2) * 0.09), H * (0.15 + Math.floor(ni / 2) * 0.09), W * 0.04, 4 * u);
      }
      /* barred window */
      ctx.fillStyle = dark ? '#fde68a' : '#bae6fd'; rr(ctx, W * 0.14, H * 0.22, W * 0.16, H * 0.3, 8 * u); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 6 * u; rr(ctx, W * 0.14, H * 0.22, W * 0.16, H * 0.3, 8 * u); ctx.stroke();
      ctx.lineWidth = 5 * u;
      for (var bi = 1; bi < 5; bi++) {
        ctx.beginPath(); ctx.moveTo(W * (0.14 + bi * 0.032), H * 0.22);
        ctx.lineTo(W * (0.14 + bi * 0.032), H * 0.52); ctx.stroke();
      }
      desk(W * 0.38, groundY - H * 0.16, W * 0.3, '#5b3a1e');
      /* files + phone + cap on desk */
      ['#dc2626', '#2563eb', '#f59e0b'].forEach(function (c, i) {
        ctx.fillStyle = c; rr(ctx, W * (0.42 + i * 0.012), groundY - H * (0.19 + i * 0.022), W * 0.09, H * 0.02, 3 * u); ctx.fill();
      });
      ctx.fillStyle = '#1e293b'; rr(ctx, W * 0.58, groundY - H * 0.2, W * 0.07, H * 0.04, 6 * u); ctx.fill();
      ctx.beginPath(); ctx.arc(W * 0.615, groundY - H * 0.2, W * 0.035, Math.PI, Math.PI * 2);
      ctx.fillStyle = '#1e3a5f'; ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(W * 0.58, groundY - H * 0.205, W * 0.07, H * 0.012);
      chairs(W * 0.72, groundY - H * 0.16, 2, '#334155');
      clock(W * 0.5, H * 0.2, 28 * u);
      return groundY;
    }
    if (scene.set === 'farm-yard') {
      sky();
      ctx.fillStyle = dark ? '#14532d' : '#4ade80'; ctx.fillRect(0, groundY, W, H - groundY);
      /* barn */
      ctx.fillStyle = '#b91c1c'; rr(ctx, W * 0.34, H * 0.34, W * 0.34, groundY - H * 0.34, 8 * u); ctx.fill();
      poly(ctx, [[W * 0.31, H * 0.34], [W * 0.51, H * 0.16], [W * 0.71, H * 0.34]], '#7f1d1d');
      ctx.fillStyle = '#991b1b'; rr(ctx, W * 0.45, groundY - H * 0.26, W * 0.12, H * 0.26, 6 * u); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * u;
      ctx.strokeRect(W * 0.45, groundY - H * 0.26, W * 0.12, H * 0.26);
      ctx.beginPath(); ctx.moveTo(W * 0.45, groundY - H * 0.26); ctx.lineTo(W * 0.57, groundY);
      ctx.moveTo(W * 0.57, groundY - H * 0.26); ctx.lineTo(W * 0.45, groundY); ctx.stroke();
      ctx.fillStyle = '#fef9c3'; rr(ctx, W * 0.475, H * 0.38, W * 0.07, H * 0.09, 6 * u); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.strokeRect(W * 0.475, H * 0.38, W * 0.07, H * 0.09);
      /* silo */
      ctx.fillStyle = '#cbd5e1'; rr(ctx, W * 0.76, H * 0.26, W * 0.09, groundY - H * 0.26, 10 * u); ctx.fill();
      ctx.beginPath(); ctx.arc(W * 0.805, H * 0.26, W * 0.045, Math.PI, Math.PI * 2);
      ctx.fillStyle = '#94a3b8'; ctx.fill();
      ctx.strokeStyle = 'rgba(100,116,139,0.7)'; ctx.lineWidth = 3 * u;
      [0.38, 0.52, 0.66].forEach(function (fy) {
        ctx.beginPath(); ctx.moveTo(W * 0.76, H * fy); ctx.lineTo(W * 0.85, H * fy); ctx.stroke();
      });
      /* fence */
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 7 * u;
      [0.06, 0.12].forEach(function (off) {
        ctx.beginPath(); ctx.moveTo(0, groundY - H * off); ctx.lineTo(W * 0.3, groundY - H * off); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.7, groundY - H * off); ctx.lineTo(W, groundY - H * off); ctx.stroke();
      });
      for (var fi = 0; fi < 5; fi++) {
        ctx.beginPath(); ctx.moveTo(W * (0.03 + fi * 0.065), groundY);
        ctx.lineTo(W * (0.03 + fi * 0.065), groundY - H * 0.16); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * (0.73 + fi * 0.065), groundY);
        ctx.lineTo(W * (0.73 + fi * 0.065), groundY - H * 0.16); ctx.stroke();
      }
      /* hay bales + veg rows */
      [0.14, 0.9].forEach(function (fx) {
        circle(ctx, W * fx, groundY - H * 0.05, 34 * u, '#eab308');
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.arc(W * fx, groundY - H * 0.05, 22 * u, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(W * fx, groundY - H * 0.05, 11 * u, 0, Math.PI * 2); ctx.stroke();
      });
      for (var vi = 0; vi < 12; vi++) {
        var vx = W * (0.06 + vi * 0.078);
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 5 * u;
        ctx.beginPath(); ctx.moveTo(vx, H * 0.94);
        ctx.quadraticCurveTo(vx - 10 * u, H * 0.9, vx - 16 * u, H * 0.885); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(vx, H * 0.94);
        ctx.quadraticCurveTo(vx + 10 * u, H * 0.9, vx + 16 * u, H * 0.885); ctx.stroke();
        circle(ctx, vx, H * 0.915, 7 * u, vi % 3 ? '#22c55e' : '#f97316');
      }
      drawTree(ctx, W * 0.07, groundY + H * 0.01, u, dark);
      return groundY;
    }
    if (scene.set === 'train-station') {
      sky();
      /* station roof + sign */
      ctx.fillStyle = '#475569'; ctx.fillRect(0, H * 0.14, W, H * 0.045);
      for (var pi = 0; pi < 6; pi++) {
        ctx.fillStyle = '#64748b'; ctx.fillRect(W * (0.05 + pi * 0.18), H * 0.185, 10 * u, H * 0.3);
      }
      sign(W * 0.34, H * 0.05, W * 0.32, H * 0.08, 'রেলস্টেশন', '#1e40af');
      clock(W * 0.5, H * 0.26, 30 * u);
      /* train */
      var bob = Math.sin(t * 2.2) * 2 * u;
      ctx.fillStyle = '#0d9488'; rr(ctx, W * 0.04, H * 0.42 + bob, W * 0.92, H * 0.3, 18 * u); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(W * 0.04, H * 0.62 + bob, W * 0.92, H * 0.045);
      ctx.fillStyle = '#115e59'; rr(ctx, W * 0.04, H * 0.42 + bob, W * 0.92, H * 0.06, 18 * u); ctx.fill();
      for (var wi = 0; wi < 7; wi++) {
        var wx = W * (0.08 + wi * 0.125);
        ctx.fillStyle = dark ? '#fde68a' : '#bae6fd';
        rr(ctx, wx, H * 0.5 + bob, W * 0.085, H * 0.11, 10 * u); ctx.fill();
        ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 4 * u;
        rr(ctx, wx, H * 0.5 + bob, W * 0.085, H * 0.11, 10 * u); ctx.stroke();
        if (wi % 2 === 0) { /* passenger silhouette */
          circle(ctx, wx + W * 0.042, H * 0.555 + bob, 13 * u, '#7c4a2d');
          ctx.fillStyle = ['#dc2626', '#2563eb', '#db2777', '#f59e0b'][wi % 4];
          rr(ctx, wx + W * 0.02, H * 0.58 + bob, W * 0.045, H * 0.03, 8 * u); ctx.fill();
        }
      }
      [0.14, 0.34, 0.62, 0.84].forEach(function (fx) {
        circle(ctx, W * fx, groundY + H * 0.045, 24 * u, '#1e293b');
        circle(ctx, W * fx, groundY + H * 0.045, 10 * u, '#94a3b8');
      });
      /* platform + tracks */
      ctx.fillStyle = dark ? '#475569' : '#cbd5e1'; ctx.fillRect(0, groundY + H * 0.075, W, H * 0.085);
      ctx.fillStyle = '#facc15'; ctx.fillRect(0, groundY + H * 0.075, W, 6 * u);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.moveTo(0, groundY + H * 0.055); ctx.lineTo(W, groundY + H * 0.055); ctx.stroke();
      for (var ti = 0; ti < 14; ti++) {
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(W * (0.02 + ti * 0.072), groundY + H * 0.045, W * 0.04, 8 * u);
      }
      return groundY;
    }
    return groundY;
  }

  /* ======================================================================
     Phase 43 sets: news studio / mela crowd / winter village / prayer room
     (original flat sets; desk + ticker drawn in front of the presenter)
     ====================================================================== */
  var SETS43 = ['news-studio', 'mela-crowd', 'winter-village', 'prayer-room'];
  function drawSet43(ctx, W, H, scene, t) {
    var u = Math.min(W, H) / 720;
    var ol = Math.max(2, 3.2 * u);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function shape(fill, pathFn) {
      ctx.beginPath(); pathFn();
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol; ctx.stroke();
    }
    if (scene.set === 'news-studio') {
      var groundY = H * 0.86;
      var wallG = ctx.createLinearGradient(0, 0, 0, H);
      wallG.addColorStop(0, '#16305e'); wallG.addColorStop(1, '#0d1f42');
      ctx.fillStyle = wallG; ctx.fillRect(0, 0, W, H);
      /* wall panels */
      ctx.strokeStyle = 'rgba(125,180,255,0.16)'; ctx.lineWidth = 2.5 * u;
      for (var pi = 1; pi < 7; pi++) {
        ctx.beginPath(); ctx.moveTo(W * pi / 7, 0); ctx.lineTo(W * pi / 7, groundY); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(56,140,255,0.14)';
      ctx.fillRect(0, H * 0.62, W, H * 0.045);
      /* floor */
      ctx.fillStyle = '#0a1730'; ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = 'rgba(125,180,255,0.22)';
      for (var fi = 1; fi < 4; fi++) {
        ctx.beginPath(); ctx.moveTo(0, groundY + (H - groundY) * fi / 4);
        ctx.lineTo(W, groundY + (H - groundY) * fi / 4); ctx.stroke();
      }
      /* big screen (right) with red burst + headline */
      var sx = W * 0.44, sy = H * 0.09, sw = W * 0.52, sh = H * 0.52;
      shape('#101828', function () { rr(ctx, sx - 8 * u, sy - 8 * u, sw + 16 * u, sh + 16 * u, 14 * u); });
      ctx.save();
      rr(ctx, sx, sy, sw, sh, 8 * u); ctx.clip();
      ctx.fillStyle = '#c81e2b'; ctx.fillRect(sx, sy, sw, sh);
      var bcx = sx + sw / 2, bcy = sy + sh / 2;
      for (var ri = 0; ri < 24; ri++) {
        if (ri % 2) continue;
        var ra = ri / 24 * Math.PI * 2 + t * 0.05;
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        ctx.beginPath();
        ctx.moveTo(bcx, bcy);
        ctx.lineTo(bcx + Math.cos(ra) * sw, bcy + Math.sin(ra) * sw);
        ctx.lineTo(bcx + Math.cos(ra + 0.13) * sw, bcy + Math.sin(ra + 0.13) * sw);
        ctx.closePath(); ctx.fill();
      }
      /* simple globe mark */
      circle(ctx, bcx, bcy - sh * 0.18, Math.min(sw, sh) * 0.17, '#ffffff');
      ctx.strokeStyle = '#c81e2b'; ctx.lineWidth = 3.5 * u;
      ctx.beginPath(); ctx.arc(bcx, bcy - sh * 0.18, Math.min(sw, sh) * 0.17, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(bcx, bcy - sh * 0.18, Math.min(sw, sh) * 0.075, Math.min(sw, sh) * 0.17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bcx - Math.min(sw, sh) * 0.17, bcy - sh * 0.18);
      ctx.lineTo(bcx + Math.min(sw, sh) * 0.17, bcy - sh * 0.18);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var headline = scene.headline || 'আজকের খবর';
      var hSize = Math.min(54 * u, sw * 0.11);
      ctx.font = '800 ' + Math.round(hSize) + 'px "Hind Siliguri", system-ui, sans-serif';
      var hLines = wrapText(ctx, headline, sw * 0.88).slice(0, 2);
      hLines.forEach(function (ln, i2) {
        ctx.fillText(ln, bcx, bcy + sh * 0.16 + i2 * hSize * 1.2);
      });
      ctx.restore();
      /* channel bug (top-left, original name) */
      shape('#0b1c3a', function () { rr(ctx, W * 0.03, H * 0.035, W * 0.3, H * 0.085, H * 0.042); });
      circle(ctx, W * 0.075, H * 0.077, H * 0.026, '#dc2626');
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.round(30 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('মুনাজাত নিউজ', W * 0.115, H * 0.08);
      /* LIVE badge (top-right, pulsing dot) */
      var liveW = W * 0.13;
      shape('#dc2626', function () { rr(ctx, W - liveW - W * 0.025, H * 0.035, liveW, H * 0.062, H * 0.031); });
      var pulse = 0.55 + 0.45 * Math.abs(Math.sin(t * 3.2));
      ctx.save(); ctx.globalAlpha = pulse;
      circle(ctx, W - liveW + W * 0.012, H * 0.066, H * 0.013, '#ffffff');
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + Math.round(28 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('লাইভ', W - liveW / 2 + W * 0.008, H * 0.068);
      return groundY;
    }
    if (scene.set === 'mela-crowd') {
      var mGround = H * 0.86;
      var sky = ctx.createLinearGradient(0, 0, 0, mGround);
      sky.addColorStop(0, scene.timeOfDay === 'night' ? '#1e2a52' : '#aee3ff');
      sky.addColorStop(1, scene.timeOfDay === 'night' ? '#3b3a6b' : '#e8f7ff');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, mGround);
      if (scene.timeOfDay !== 'night') circle(ctx, W * 0.88, H * 0.1, 34 * u, '#ffd93c');
      /* ferris wheel silhouette (slow turn) */
      var fcx = W * 0.5, fcy = H * 0.34, fr = H * 0.27;
      ctx.strokeStyle = 'rgba(70,80,120,0.75)'; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.arc(fcx, fcy, fr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(fcx, fcy, fr * 0.72, 0, Math.PI * 2); ctx.stroke();
      var cabCols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6'];
      for (var ci3 = 0; ci3 < 8; ci3++) {
        var ca = t * 0.12 + ci3 / 8 * Math.PI * 2;
        var px = fcx + Math.cos(ca) * fr, py = fcy + Math.sin(ca) * fr;
        ctx.strokeStyle = 'rgba(70,80,120,0.6)'; ctx.lineWidth = 3.5 * u;
        ctx.beginPath(); ctx.moveTo(fcx, fcy); ctx.lineTo(px, py); ctx.stroke();
        shape(cabCols[ci3 % cabCols.length], function () {
          rr(ctx, px - 17 * u, py - 4 * u, 34 * u, 30 * u, 8 * u);
        });
      }
      ctx.strokeStyle = 'rgba(70,80,120,0.85)'; ctx.lineWidth = 7 * u;
      ctx.beginPath(); ctx.moveTo(fcx, fcy); ctx.lineTo(fcx - fr * 0.55, mGround); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fcx, fcy); ctx.lineTo(fcx + fr * 0.55, mGround); ctx.stroke();
      circle(ctx, fcx, fcy, 13 * u, '#f59e0b');
      /* ground */
      ctx.fillStyle = scene.timeOfDay === 'night' ? '#3f5a3a' : '#8fd07a';
      ctx.fillRect(0, mGround, W, H - mGround);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(0, mGround, W, 5 * u);
      /* stalls left + right with striped awnings */
      [[0.015, '#dc2626'], [0.845, '#2563eb']].forEach(function (st) {
        var stx = W * st[0], stw = W * 0.14, sty = mGround - H * 0.3;
        shape('#fff7e6', function () { rr(ctx, stx, sty + H * 0.07, stw, H * 0.23, 6 * u); });
        ctx.save();
        ctx.beginPath(); rr(ctx, stx - 6 * u, sty, stw + 12 * u, H * 0.075, 8 * u); ctx.clip();
        for (var aw = 0; aw < 6; aw++) {
          ctx.fillStyle = aw % 2 ? '#ffffff' : st[1];
          ctx.fillRect(stx - 6 * u + aw * (stw + 12 * u) / 6, sty, (stw + 12 * u) / 6, H * 0.075);
        }
        ctx.restore();
        ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol;
        rr(ctx, stx - 6 * u, sty, stw + 12 * u, H * 0.075, 8 * u); ctx.stroke();
        /* goods dots */
        var gr = rng(st[0] * 1000 + 7);
        for (var gi = 0; gi < 10; gi++)
          circle(ctx, stx + stw * (0.14 + gr() * 0.72), sty + H * (0.13 + gr() * 0.12),
            (7 + gr() * 6) * u, cabCols[gi % cabCols.length]);
      });
      /* bunting strings */
      var flagCols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ec4899'];
      [[0.04, 0.96], [0.1, 0.9]].forEach(function (pair, row) {
        var y0 = H * (0.05 + row * 0.075), sag = H * 0.055;
        ctx.strokeStyle = 'rgba(51,65,85,0.7)'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath();
        ctx.moveTo(W * pair[0], y0);
        ctx.quadraticCurveTo(W * 0.5, y0 + sag * 2, W * pair[1], y0);
        ctx.stroke();
        for (var fli = 0; fli < 13; fli++) {
          var fp = (fli + 0.5) / 13;
          var fx = W * (pair[0] + (pair[1] - pair[0]) * fp);
          var fy = y0 + sag * 2 * 2 * fp * (1 - fp) + Math.sin(t * 2.5 + fli) * 2.5 * u;
          poly(ctx, [[fx - 13 * u, fy], [fx + 13 * u, fy], [fx, fy + 30 * u]],
            flagCols[(fli + row * 2) % flagCols.length]);
        }
      });
      /* crowd: two rows of simple varied people behind the main characters */
      var skinCols = ['#f2c79b', '#d99e63', '#c07f45', '#8a5a33', '#f7d7b5'];
      var clothCols = ['#0d9488', '#db2777', '#2563eb', '#d97706', '#7c3aed', '#059669', '#dc2626', '#f59e0b'];
      var cr2 = rng(43);
      var crowd = [];
      for (var cci = 0; cci < 22; cci++) {
        crowd.push({ x: 0.04 + cr2() * 0.92, row: cci % 2,
          skin: skinCols[Math.floor(cr2() * skinCols.length)],
          cloth: clothCols[Math.floor(cr2() * clothCols.length)],
          cover: cr2(), phase: cr2() * 6.28, kid: cr2() > 0.82 });
      }
      crowd.sort(function (a, b) { return a.row - b.row; });
      crowd.forEach(function (p) {
        var scale = (p.row === 0 ? 0.62 : 0.8) * (p.kid ? 0.68 : 1);
        var ph = H * 0.3 * scale;
        var baseY = mGround + H * (p.row === 0 ? 0.005 : 0.045)
          + Math.abs(Math.sin(t * 2.2 + p.phase)) * H * 0.006;
        var px2 = p.x * W, hr2 = ph * 0.2;
        shape(p.cloth, function () {
          rr(ctx, px2 - ph * 0.21, baseY - ph * 0.62, ph * 0.42, ph * 0.62, ph * 0.12);
        });
        if (p.cover > 0.72) {
          /* hijab */
          shape(p.cloth, function () { ctx.arc(px2, baseY - ph * 0.78, hr2 * 1.3, 0, Math.PI * 2); });
          shape(p.skin, function () { ctx.arc(px2, baseY - ph * 0.76, hr2 * 0.92, 0, Math.PI * 2); });
        } else {
          shape(p.skin, function () { ctx.arc(px2, baseY - ph * 0.78, hr2, 0, Math.PI * 2); });
          if (p.cover > 0.45) {
            /* topi */
            shape('#fbfaf6', function () {
              ctx.moveTo(px2 - hr2 * 0.92, baseY - ph * 0.78 - hr2 * 0.35);
              ctx.quadraticCurveTo(px2, baseY - ph * 0.78 - hr2 * 1.35,
                px2 + hr2 * 0.92, baseY - ph * 0.78 - hr2 * 0.35);
              ctx.closePath();
            });
          } else {
            shape('#2e2119', function () {
              ctx.moveTo(px2 - hr2, baseY - ph * 0.78 - hr2 * 0.1);
              ctx.quadraticCurveTo(px2, baseY - ph * 0.78 - hr2 * 1.25,
                px2 + hr2, baseY - ph * 0.78 - hr2 * 0.1);
              ctx.quadraticCurveTo(px2, baseY - ph * 0.78 - hr2 * 0.55,
                px2 - hr2, baseY - ph * 0.78 - hr2 * 0.1);
              ctx.closePath();
            });
          }
        }
        circle(ctx, px2 - hr2 * 0.34, baseY - ph * 0.78, hr2 * 0.11, '#26222e');
        circle(ctx, px2 + hr2 * 0.34, baseY - ph * 0.78, hr2 * 0.11, '#26222e');
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = Math.max(1.6, 2.4 * u);
        ctx.beginPath();
        ctx.arc(px2, baseY - ph * 0.78 + hr2 * 0.32, hr2 * 0.34, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      });
      return mGround;
    }
    if (scene.set === 'winter-village') {
      var wGround = H * 0.84;
      var wSky = ctx.createLinearGradient(0, 0, 0, wGround);
      wSky.addColorStop(0, '#cfe4f2'); wSky.addColorStop(1, '#eef3ec');
      ctx.fillStyle = wSky; ctx.fillRect(0, 0, W, wGround);
      circle(ctx, W * 0.14, H * 0.13, 36 * u, 'rgba(255,214,120,0.9)');
      /* fog bands */
      [0.3, 0.48, 0.66].forEach(function (fy, i3) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.34 - i3 * 0.07) + ')';
        ctx.fillRect(0, H * fy, W, H * 0.07);
      });
      /* village house with tin roof */
      var hx2 = W * 0.56, hy2 = wGround - H * 0.42, hw2 = W * 0.36, hh2 = H * 0.42;
      shape('#e8d9b8', function () { rr(ctx, hx2, hy2 + H * 0.1, hw2, hh2 - H * 0.1, 6 * u); });
      shape('#7d8a99', function () {
        ctx.moveTo(hx2 - W * 0.03, hy2 + H * 0.12);
        ctx.lineTo(hx2 + hw2 / 2, hy2 - H * 0.05);
        ctx.lineTo(hx2 + hw2 + W * 0.03, hy2 + H * 0.12);
        ctx.closePath();
      });
      shape('#6b4423', function () { rr(ctx, hx2 + hw2 * 0.4, hy2 + H * 0.2, hw2 * 0.2, hh2 - H * 0.2, 5 * u); });
      shape('#bfe3f7', function () { rr(ctx, hx2 + hw2 * 0.1, hy2 + H * 0.18, hw2 * 0.18, H * 0.13, 4 * u); });
      shape('#bfe3f7', function () { rr(ctx, hx2 + hw2 * 0.72, hy2 + H * 0.18, hw2 * 0.18, H * 0.13, 4 * u); });
      /* haystack */
      shape('#e3b959', function () {
        ctx.moveTo(W * 0.06, wGround);
        ctx.quadraticCurveTo(W * 0.1, wGround - H * 0.34, W * 0.19, wGround - H * 0.36);
        ctx.quadraticCurveTo(W * 0.28, wGround - H * 0.34, W * 0.32, wGround);
        ctx.closePath();
      });
      ctx.strokeStyle = 'rgba(150,105,30,0.55)'; ctx.lineWidth = 2.5 * u;
      for (var hi3 = 0; hi3 < 5; hi3++) {
        ctx.beginPath();
        ctx.moveTo(W * (0.09 + hi3 * 0.045), wGround - H * 0.02);
        ctx.quadraticCurveTo(W * (0.12 + hi3 * 0.04), wGround - H * 0.2, W * 0.19, wGround - H * 0.34);
        ctx.stroke();
      }
      /* bare winter tree */
      ctx.strokeStyle = '#5b4632'; ctx.lineCap = 'round';
      ctx.lineWidth = 13 * u;
      ctx.beginPath(); ctx.moveTo(W * 0.375, wGround); ctx.lineTo(W * 0.385, wGround - H * 0.3); ctx.stroke();
      ctx.lineWidth = 7 * u;
      [[-0.09, -0.44], [0.08, -0.47], [-0.05, -0.54], [0.06, -0.58]].forEach(function (br) {
        ctx.beginPath();
        ctx.moveTo(W * 0.385, wGround - H * 0.28);
        ctx.quadraticCurveTo(W * (0.385 + br[0] * 0.6), wGround + H * (br[1] + 0.08),
          W * (0.385 + br[0]), wGround + H * br[1]);
        ctx.stroke();
      });
      /* ground: pale dry grass + path */
      ctx.fillStyle = '#cfd8b8'; ctx.fillRect(0, wGround, W, H - wGround);
      ctx.fillStyle = '#e6ddc4';
      poly(ctx, [[W * 0.42, H], [W * 0.58, H], [W * 0.53, wGround], [W * 0.47, wGround]], '#e6ddc4');
      /* date-palm sap pot hint */
      shape('#a16207', function () {
        ctx.ellipse(W * 0.335, wGround - H * 0.05, 20 * u, 26 * u, 0, 0, Math.PI * 2);
      });
      return wGround;
    }
    /* prayer-room */
    var pGround = H * 0.86;
    var pWall = ctx.createLinearGradient(0, 0, 0, pGround);
    pWall.addColorStop(0, '#fdf6e3'); pWall.addColorStop(1, '#f3e5c3');
    ctx.fillStyle = pWall; ctx.fillRect(0, 0, W, pGround);
    ctx.fillStyle = '#e7dcc0'; ctx.fillRect(0, pGround, W, H - pGround);
    /* mihrab arch centre */
    var mx = W * 0.5, mw = W * 0.24, myTop = H * 0.1;
    shape('#0f766e', function () {
      ctx.moveTo(mx - mw / 2, pGround);
      ctx.lineTo(mx - mw / 2, myTop + H * 0.16);
      ctx.quadraticCurveTo(mx - mw / 2, myTop, mx, myTop - H * 0.015);
      ctx.quadraticCurveTo(mx + mw / 2, myTop, mx + mw / 2, myTop + H * 0.16);
      ctx.lineTo(mx + mw / 2, pGround);
      ctx.closePath();
    });
    shape('#fdf6e3', function () {
      var iw = mw * 0.78;
      ctx.moveTo(mx - iw / 2, pGround);
      ctx.lineTo(mx - iw / 2, myTop + H * 0.17);
      ctx.quadraticCurveTo(mx - iw / 2, myTop + H * 0.045, mx, myTop + H * 0.03);
      ctx.quadraticCurveTo(mx + iw / 2, myTop + H * 0.045, mx + iw / 2, myTop + H * 0.17);
      ctx.lineTo(mx + iw / 2, pGround);
      ctx.closePath();
    });
    /* crescent in mihrab */
    circle(ctx, mx, myTop + H * 0.14, 26 * u, '#d97706');
    circle(ctx, mx + 11 * u, myTop + H * 0.125, 22 * u, '#fdf6e3');
    /* arched windows */
    [0.14, 0.86].forEach(function (fx2) {
      var wx = W * fx2, ww = W * 0.11;
      shape('#bfe3f7', function () {
        ctx.moveTo(wx - ww / 2, H * 0.52);
        ctx.lineTo(wx - ww / 2, H * 0.26);
        ctx.quadraticCurveTo(wx, H * 0.13, wx + ww / 2, H * 0.26);
        ctx.lineTo(wx + ww / 2, H * 0.52);
        ctx.closePath();
      });
      ctx.strokeStyle = 'rgba(15,118,110,0.6)'; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.moveTo(wx, H * 0.18); ctx.lineTo(wx, H * 0.52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx - ww / 2, H * 0.36); ctx.lineTo(wx + ww / 2, H * 0.36); ctx.stroke();
    });
    /* calligraphy-style wall band (abstract strokes, no sacred text) */
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, H * 0.045, W, H * 0.035);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3 * u;
    for (var bi3 = 0; bi3 < 16; bi3++) {
      var bx3 = W * (0.03 + bi3 * 0.06);
      ctx.beginPath();
      ctx.moveTo(bx3, H * 0.07);
      ctx.quadraticCurveTo(bx3 + W * 0.015, H * 0.048, bx3 + W * 0.03, H * 0.07);
      ctx.stroke();
    }
    /* prayer mat rows */
    var matCols = ['#b91c1c', '#0f766e', '#1d4ed8', '#b45309'];
    for (var row2 = 0; row2 < 2; row2++) {
      for (var mi = 0; mi < 4; mi++) {
        var matX = W * (0.08 + mi * 0.23), matY = pGround + H * (0.015 + row2 * 0.062);
        var matW = W * 0.17, matH = H * 0.058;
        shape(matCols[(mi + row2) % matCols.length], function () {
          rr(ctx, matX, matY, matW, matH, 6 * u);
        });
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.5 * u;
        rr(ctx, matX + 7 * u, matY + 5 * u, matW - 14 * u, matH - 10 * u, 5 * u); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(matX + matW * 0.32, matY + matH - 8 * u);
        ctx.lineTo(matX + matW * 0.32, matY + matH * 0.42);
        ctx.quadraticCurveTo(matX + matW / 2, matY + matH * 0.08, matX + matW * 0.68, matY + matH * 0.42);
        ctx.lineTo(matX + matW * 0.68, matY + matH - 8 * u);
        ctx.stroke();
      }
    }
    /* hanging lamp */
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3.5 * u;
    ctx.beginPath(); ctx.moveTo(mx, H * 0.08); ctx.lineTo(mx, H * 0.2); ctx.stroke();
    shape('#f2c14e', function () {
      ctx.moveTo(mx - 30 * u, H * 0.27);
      ctx.quadraticCurveTo(mx, H * 0.17, mx + 30 * u, H * 0.27);
      ctx.quadraticCurveTo(mx, H * 0.31, mx - 30 * u, H * 0.27);
      ctx.closePath();
    });
    circle(ctx, mx, H * 0.285, 9 * u, '#fff3c4');
    return pGround;
  }

  /* front layer for Phase 43 sets (news desk + scrolling ticker) */
  function drawSetFront43(ctx, W, H, scene, groundY, t) {
    if (scene.set !== 'news-studio') return;
    var u = Math.min(W, H) / 720;
    var ol = Math.max(2, 3.2 * u);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function shape(fill, pathFn) {
      ctx.beginPath(); pathFn();
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol; ctx.stroke();
    }
    /* desk in front of presenter (left/centre) */
    var dx = W * 0.02, dw = W * 0.52, dTop = H * 0.7, dBot = H * 0.925;
    shape('#f4f6fa', function () {
      ctx.moveTo(dx, dTop);
      ctx.lineTo(dx + dw, dTop);
      ctx.lineTo(dx + dw * 0.94, dBot);
      ctx.lineTo(dx + dw * 0.06, dBot);
      ctx.closePath();
    });
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(dx - 4 * u, dTop - H * 0.018, dw + 8 * u, H * 0.02);
    ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol;
    ctx.strokeRect(dx - 4 * u, dTop - H * 0.018, dw + 8 * u, H * 0.02);
    /* desk logo */
    circle(ctx, dx + dw / 2, (dTop + dBot) / 2, H * 0.052, '#16305e');
    ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol;
    ctx.beginPath(); ctx.arc(dx + dw / 2, (dTop + dBot) / 2, H * 0.052, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, dx + dw / 2, (dTop + dBot) / 2, H * 0.032, '#ffffff');
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.ellipse(dx + dw / 2, (dTop + dBot) / 2, H * 0.015, H * 0.032, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx + dw / 2 - H * 0.032, (dTop + dBot) / 2);
    ctx.lineTo(dx + dw / 2 + H * 0.032, (dTop + dBot) / 2);
    ctx.stroke();
    /* ticker bar */
    var tY = H * 0.925, tH = H * 0.075;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, tY, W, tH);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(0, tY, W * 0.17, tH);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + Math.round(27 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('শিরোনাম', W * 0.085, tY + tH / 2 + 1);
    var ticker = scene.ticker ||
      'আজকের প্রধান খবর • গ্রামে নতুন স্কুল উদ্বোধন • বাজারে সবজির দাম কমেছে • আগামীকাল বৃষ্টির সম্ভাবনা • ';
    ctx.font = '600 ' + Math.round(27 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
    var tw = ctx.measureText(ticker).width || W;
    var off = (t * W * 0.09) % tw;
    ctx.save();
    ctx.beginPath(); ctx.rect(W * 0.17, tY, W * 0.83, tH); ctx.clip();
    ctx.fillStyle = '#1e293b'; ctx.textAlign = 'left';
    for (var rep = 0; rep < 3; rep++)
      ctx.fillText(ticker, W * 0.185 - off + rep * tw, tY + tH / 2 + 1);
    ctx.restore();
    ctx.strokeStyle = CLEAN_OUTLINE43; ctx.lineWidth = ol;
    ctx.beginPath(); ctx.moveTo(0, tY); ctx.lineTo(W, tY); ctx.stroke();
  }

  function drawCharacter(ctx, W, H, groundY, ch, t) {
    /* Phase 43: clean-cartoon style renderer (lie keeps legacy bed pose) */
    if (isClean43() && ch.position !== 'lie-bed' && ch.action !== 'lie')
      return drawCleanCharacter43(ctx, W, H, groundY, ch, t);
    var unit = Math.min(W, H) / 720;
    /* Phase 36: lying on a bed (head on pillow, body under blanket) */
    if (ch.position === 'lie-bed' || ch.action === 'lie')
      return drawLying(ctx, W, H, groundY, ch, t);
    /* Phase 41 ageGroup proportions (win over ageStage) */
    var ag41 = AGE_GROUP_DEF[ch.ageGroup] || null;
    var ageScale = ag41 ? ag41.scale
      : ch.ageStageExplicit ? AGE_STAGES[clamp(ch.ageStage == null ? 4 : ch.ageStage, 0, 7)].scale : 1;
    var bodyH = H * 0.42 * ch.scale * ageScale;
    var action = ch.action || 'idle';
    var sitting = action === 'sit' || action === 'fishing' ||
      ch.position === 'sit-bed' || ch.position === 'sit-chair' ||
      ch.position === 'sit-floor' || ch.position === 'desk';
    var walking = action === 'walk';
    var running = action === 'run';
    var laughing = action === 'laugh';
    var cx = ch.x * W;
    /* walk/run cross the stage over the scene (progress set by drawScene;
       standalone previews stay centred with swinging limbs) */
    if ((walking || running) && typeof ch._progress === 'number') {
      var dir0 = ch.flip ? -1 : 1;
      cx += dir0 * (clamp(ch._progress, 0, 1) - 0.5) * W * (running ? 0.58 : 0.38);
      cx = clamp(cx, W * 0.07, W * 0.93);
    }
    if (action === 'talk' && !ch._mouth && !ch._quiet) ch._mouth = mouthAt(t, cx * 0.001);
    if (laughing) ch._mouth = { open: 0.65 + 0.35 * Math.abs(Math.sin(t * 9)), shape: 'wide' };
    /* Phase 37 walk styles — visibly different gait per style */
    var ws = ch.walkStyle || 'normal';
    var walkFreq = ws === 'hurried' ? 11.5 : ws === 'hopping' ? 6.4
      : ws === 'proud' ? 5.2 : ws === 'slow' ? 3.6
      : ws === 'sneaky' ? 8.6 : ws === 'with-stick' ? 5.6 : 7;
    var walkAmp = ws === 'hurried' ? 1.35 : ws === 'hopping' ? 0.25
      : ws === 'proud' ? 1.25 : ws === 'slow' ? 0.55
      : ws === 'sneaky' ? 0.45 : ws === 'with-stick' ? 0.7 : 1;
    var bob = running ? Math.abs(Math.sin(t * 11)) * bodyH * 0.045
      : walking ? (ws === 'hopping'
          ? Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.085
          : ws === 'proud' ? Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.034
          : ws === 'sneaky' ? Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.008
          : ws === 'with-stick'
            ? (Math.sin(t * walkFreq) > 0 ? 0.03 : 0.012) * bodyH * Math.abs(Math.sin(t * walkFreq))
            : Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.022)
      : laughing ? Math.abs(Math.sin(t * 9)) * bodyH * 0.02
      : Math.sin(t * 1.6 + cx) * bodyH * 0.006;
    var feetY = groundY + H * 0.055 - bob;
    if (sitting) feetY = groundY + H * 0.045;
    /* Phase 40 proportion: head/body ratio options (+ children read
       younger with a slightly larger head). */
    var propMul40 = ch.proportion === 'chibi' ? 1.38 : ch.proportion === 'big-head' ? 1.2
      : ch.proportion === 'realistic' ? 0.8 : ch.proportion === 'slim-tall' ? 0.9 : 1;
    if (ag41) propMul40 *= ag41.headMul;
    else if (ch.ageStage <= 1) propMul40 *= 1.16;
    else if (ch.ageStage === 2) propMul40 *= 1.07;
    var headR = bodyH * 0.155 * propMul40;
    /* baby/toddler: short legs, longer torso — sitting/crawl friendly */
    var legMul41 = ag41 ? ag41.legMul : 1;
    var hipY = sitting ? feetY - bodyH * 0.3 * legMul41 - Math.sin(t * 1.6 + cx) * bodyH * 0.008
      : feetY - bodyH * 0.46 * legMul41;
    /* Phase 36: seat height follows the furniture */
    if (ch.position === 'sit-bed') hipY = groundY + H * 0.055 - 84 * unit;
    else if (ch.position === 'desk' || ch.position === 'sit-chair')
      hipY = groundY - H * 0.055;
    var shoulderY = hipY - bodyH * 0.3;
    /* Phase 36: elderly stoop */
    var stoop = ag41 ? bodyH * ag41.stoop
      : (ch.ageStage >= 7) ? bodyH * 0.055 : (ch.ageStage === 6) ? bodyH * 0.03 : 0;
    /* Phase 37 posture per walk style */
    if (walking && ws === 'sneaky') stoop += bodyH * 0.075;
    if (walking && ws === 'hurried') stoop += bodyH * 0.045;
    if (walking && ws === 'with-stick') stoop += bodyH * 0.04;
    if (walking && ws === 'proud') stoop -= bodyH * 0.03;
    if (action === 'pranam') stoop += bodyH * 0.075;
    else if (action === 'namaskar') stoop += bodyH * 0.035;
    shoulderY += stoop;
    var headCY = shoulderY - headR * 1.12 + stoop * 0.7;
    var dir = ch.flip ? -1 : 1;
    var oc40 = ch.outfitColors || {};
    var main = oc40.top || ch.color, darkC = shade(main, 0.72),
      lightC = oc40.accent || ch.color2 || shade(main, 1.22);
    var skin = ch.skin;
    var walkSwing = running ? Math.sin(t * 11)
      : walking ? Math.sin(t * walkFreq) * walkAmp : 0;

    /* Phase 37 build + height: scale the whole figure around its feet.
       Default (medium, 1) skips the transform — legacy frames identical. */
    var widthMul37 = ch.build === 'thin' ? 0.78 : ch.build === 'slim' ? 0.88
      : ch.build === 'athletic' ? 1.12 : ch.build === 'chubby' ? 1.3
      : ch.build === 'heavy' ? 1.45 : 1;
    if (ch.proportion === 'slim-tall') widthMul37 *= 0.88;
    if (ch.proportion === 'chibi') widthMul37 *= 1.06;
    if (ag41) widthMul37 *= ag41.widthMul; /* chubby baby, slimmer teen */
    var heightMul37 = (typeof ch.heightScale === 'number' && ch.heightScale > 0)
      ? ch.heightScale : 1;
    var scaled37 = widthMul37 !== 1 || heightMul37 !== 1;
    if (scaled37) {
      ctx.save();
      ctx.translate(cx, feetY);
      ctx.scale(widthMul37, heightMul37);
      ctx.translate(-cx, -feetY);
    }
    /* Phase 40 layered contact shadow */
    contactShadow(ctx, cx, groundY, H, bodyH, sitting ? 1.25 : 1);

    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    function limb(x1, y1, x2, y2, w, color) {
      /* Phase 40: soft outline under-stroke + top highlight = volume */
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(40,26,16,' + (0.24 * styleShadeMul()) + ')'; /* Phase 43 */
      ctx.lineWidth = w * 1.2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      var dxl = x2 - x1, dyl = y2 - y1, lenl = Math.hypot(dxl, dyl) || 1;
      /* Phase 41: soft shadow along the underside of the limb */
      ctx.strokeStyle = 'rgba(40,26,16,' + (0.13 * styleShadeMul()) + ')';
      ctx.lineWidth = Math.max(1.2, w * 0.3);
      ctx.beginPath();
      ctx.moveTo(x1 + dyl / lenl * w * 0.3, y1 - dxl / lenl * w * 0.3);
      ctx.lineTo(x2 + dyl / lenl * w * 0.3, y2 - dxl / lenl * w * 0.3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.11 * styleShadeMul()) + ')';
      ctx.lineWidth = Math.max(1.2, w * 0.18);
      ctx.beginPath();
      ctx.moveTo(x1 - dyl / lenl * w * 0.24, y1 + dxl / lenl * w * 0.24);
      ctx.lineTo(x2 - dyl / lenl * w * 0.24, y2 + dxl / lenl * w * 0.24);
      ctx.stroke();
    }
    function shoe(x, y) {
      /* Phase 41 footwear by outfit: sandals (village), sneakers (modern
         kids/casual), formal black, flats/heels, baby booties */
      var sx = x + dir * bodyH * 0.02;
      var o41 = ch.outfit;
      if (['lungi-shirt', 'lungi-genji', 'fisherman', 'rickshaw-puller', 'boatman',
          'tea-stall', 'village-old-man', 'village-old-woman', 'farmer', 'rakhal',
          'gachi', 'genji-halfpant'].indexOf(o41) >= 0) {
        /* sandal: flat sole + toe strap, toes peek out */
        ctx.fillStyle = '#5b3a1e';
        rr(ctx, sx - bodyH * 0.06, y - bodyH * 0.014, bodyH * 0.14, bodyH * 0.02, bodyH * 0.01); ctx.fill();
        ellipse(ctx, sx + dir * bodyH * 0.045, y - bodyH * 0.02, bodyH * 0.035, bodyH * 0.016, skin);
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.016; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - bodyH * 0.03, y - bodyH * 0.014);
        ctx.quadraticCurveTo(sx + dir * bodyH * 0.02, y - bodyH * 0.055, sx + dir * bodyH * 0.055, y - bodyH * 0.016);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx + dir * bodyH * 0.055, y - bodyH * 0.016);
        ctx.lineTo(sx + dir * bodyH * 0.02, y - bodyH * 0.045);
        ctx.stroke();
        return;
      }
      if (o41 === 'baby-romper' || ch.ageGroup === 'baby') {
        /* soft booties */
        ctx.fillStyle = '#f9a8d4';
        rr(ctx, sx - bodyH * 0.055, y - bodyH * 0.045, bodyH * 0.12, bodyH * 0.045, bodyH * 0.022); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - bodyH * 0.055, y - bodyH * 0.014, bodyH * 0.12, bodyH * 0.014);
        circle(ctx, sx + dir * bodyH * 0.03, y - bodyH * 0.05, bodyH * 0.018, '#ffffff');
        return;
      }
      if (['tshirt-jeans', 'shorts-tshirt', 'halfpant-tshirt', 'school-modern',
          'jeans-top', 'player'].indexOf(o41) >= 0) {
        /* sneaker: white sole, coloured upper, lace lines */
        ctx.fillStyle = '#f8fafc';
        rr(ctx, sx - bodyH * 0.062, y - bodyH * 0.02, bodyH * 0.14, bodyH * 0.024, bodyH * 0.01); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sx - bodyH * 0.058, y - bodyH * 0.018);
        ctx.quadraticCurveTo(sx - bodyH * 0.045, y - bodyH * 0.062, sx + dir * bodyH * 0.005, y - bodyH * 0.058);
        ctx.quadraticCurveTo(sx + dir * bodyH * 0.075, y - bodyH * 0.05, sx + dir * bodyH * 0.072, y - bodyH * 0.018);
        ctx.closePath(); ctx.fillStyle = darkC; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = bodyH * 0.009; ctx.lineCap = 'round';
        for (var sni = 0; sni < 3; sni++) {
          ctx.beginPath();
          ctx.moveTo(sx - bodyH * 0.02 + sni * bodyH * 0.022, y - bodyH * 0.052 + sni * bodyH * 0.006);
          ctx.lineTo(sx - bodyH * 0.005 + sni * bodyH * 0.022, y - bodyH * 0.04 + sni * bodyH * 0.006);
          ctx.stroke();
        }
        return;
      }
      if (['gown', 'party-dress', 'sari-modern', 'skirt-top', 'office-woman'].indexOf(o41) >= 0) {
        /* elegant flat with small heel + strap */
        ctx.fillStyle = '#3b2314';
        ctx.fillRect(sx - bodyH * 0.045, y - bodyH * 0.032, bodyH * 0.02, bodyH * 0.032);
        ctx.beginPath();
        ctx.moveTo(sx - bodyH * 0.055, y - bodyH * 0.03);
        ctx.quadraticCurveTo(sx, y - bodyH * 0.055, sx + dir * bodyH * 0.07, y - bodyH * 0.012);
        ctx.lineTo(sx - bodyH * 0.055, y - bodyH * 0.012);
        ctx.closePath(); ctx.fillStyle = shade(main, 0.55); ctx.fill();
        circle(ctx, sx + dir * bodyH * 0.045, y - bodyH * 0.038, bodyH * 0.012, '#facc15');
        return;
      }
      /* Phase 40 footwear: sole + upper + toe highlight */
      ctx.fillStyle = '#241a12';
      rr(ctx, sx - bodyH * 0.062, y - bodyH * 0.012, bodyH * 0.135, bodyH * 0.026, bodyH * 0.012); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx - bodyH * 0.058, y - bodyH * 0.008);
      ctx.quadraticCurveTo(sx - bodyH * 0.05, y - bodyH * 0.055, sx + dir * bodyH * 0.01, y - bodyH * 0.052);
      ctx.quadraticCurveTo(sx + dir * bodyH * 0.075, y - bodyH * 0.045, sx + dir * bodyH * 0.07, y - bodyH * 0.008);
      ctx.closePath(); ctx.fillStyle = '#4a3423'; ctx.fill();
      ellipse(ctx, sx + dir * bodyH * 0.035, y - bodyH * 0.04, bodyH * 0.026, bodyH * 0.011,
        'rgba(255,255,255,0.35)');
    }

    var longGarment = ['panjabi-topi', 'panjabi', 'hijab', 'sari', 'frock', 'burqa',
      'burqa-niqab', 'nurse', 'queen', 'kone-lal-shari', 'princess', 'fairy',
      'king', 'bor-pagri', 'muazzin', 'hafez', 'wizard', 'detective',
      'abaya', 'raincoat',
      /* Phase 41 */
      'imam', 'madrasa-boy', 'madrasa-girl', 'gown', 'party-dress', 'skirt-top',
      'sari-modern', 'village-sari', 'village-burqa', 'village-old-woman']
      .indexOf(ch.outfit) >= 0;
    var legColor = ch.outfit === 'school-uniform' ? '#1e3a5f'
      : ch.outfit === 'shirt-pants' ? '#334155'
      : ch.outfit === 'tshirt-pants' ? '#475569'
      : ch.outfit === 'salwar-kameez' ? '#f8fafc'
      : ch.outfit === 'doctor-coat' ? '#334155'
      : ch.outfit === 'farmer' || ch.outfit === 'rakhal' || ch.outfit === 'gachi' ||
        ch.outfit === 'freedom-fighter' ? skin
      : ch.outfit === 'player' ? skin
      : ch.outfit === 'patient' ? '#bae6fd'
      : ch.outfit === 'surgeon' ? '#0f766e'
      : ch.outfit === 'pilot' || ch.outfit === 'police' || ch.outfit === 'traffic-police' ? '#1e3a5f'
      : ch.outfit === 'firefighter' ? '#292524'
      /* Phase 41 leg colours */
      : ['tshirt-jeans', 'shirt-jeans', 'jeans-top'].indexOf(ch.outfit) >= 0 ? '#2f4a73'
      : ['polo-pants', 'jacket-pants'].indexOf(ch.outfit) >= 0 ? '#475569'
      : ['suit-tie', 'office-formal', 'office-woman'].indexOf(ch.outfit) >= 0 ? '#1f2937'
      : ['shorts-tshirt', 'halfpant-tshirt', 'genji-halfpant', 'baby-romper'].indexOf(ch.outfit) >= 0 ? skin
      : ch.outfit === 'school-modern' ? '#1e3a5f'
      : ['salwar-modern', 'village-salwar'].indexOf(ch.outfit) >= 0 ? '#f8fafc'
      : ['lungi-shirt', 'lungi-genji', 'fisherman', 'rickshaw-puller', 'boatman',
         'tea-stall', 'village-old-man', 'panjabi-lungi'].indexOf(ch.outfit) >= 0 ? skin
      : '#f1f5f9'; /* pajama under panjabi */
    if (oc40.bottom) legColor = oc40.bottom; /* Phase 40 outfitColors.bottom */

    /* legs */
    if (sitting && (ch.position === 'sit-chair' || ch.position === 'desk' ||
        ch.position === 'sit-bed')) {
      /* Phase 36: seated on chair/bed edge — legs hang down in front */
      [-1, 1].forEach(function (sd) {
        var fx = cx + sd * bodyH * 0.1;
        limb(cx + sd * bodyH * 0.08, hipY, fx, (hipY + feetY) / 2, bodyH * 0.085,
          longGarment ? darkC : legColor);
        limb(fx, (hipY + feetY) / 2, fx, feetY - bodyH * 0.02, bodyH * 0.07,
          longGarment ? darkC : legColor);
        shoe(fx, feetY);
      });
    } else if (sitting) {
      /* crossed / folded legs hint */
      ellipse(ctx, cx, feetY - bodyH * 0.035, bodyH * 0.2, bodyH * 0.052,
        longGarment ? shade(main, 0.86) : legColor);
      ctx.strokeStyle = 'rgba(20,12,6,0.18)'; ctx.lineWidth = bodyH * 0.012; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.15, feetY - bodyH * 0.055);
      ctx.quadraticCurveTo(cx, feetY - bodyH * 0.005, cx + bodyH * 0.15, feetY - bodyH * 0.055);
      ctx.stroke();
      shoe(cx - bodyH * 0.16, feetY - bodyH * 0.01);
      shoe(cx + bodyH * 0.16, feetY - bodyH * 0.01);
    } else if (['sari', 'frock', 'hijab', 'burqa', 'burqa-niqab', 'nurse', 'queen',
        'kone-lal-shari', 'princess', 'fairy', 'abaya',
        /* Phase 41 ankle-length garments: feet peek out */
        'gown', 'party-dress', 'skirt-top', 'sari-modern', 'village-sari',
        'village-burqa', 'village-old-woman', 'madrasa-girl'].indexOf(ch.outfit) >= 0) {
      /* garment covers legs; only feet peek out */
      var step = (walking || running) ? walkSwing * bodyH * (running ? 0.08 : 0.05) : bodyH * 0.045;
      shoe(cx - step, feetY);
      shoe(cx + step, feetY - ((walking || running) ? Math.abs(walkSwing) * bodyH * 0.02 : 0));
    } else {
      var hipDX = bodyH * 0.075;
      var swing = (walking || running) ? walkSwing * bodyH * (running ? 0.17 : 0.11) : 0;
      [-1, 1].forEach(function (s) {
        var fx = cx + s * hipDX + (s > 0 ? swing : -swing);
        var fy = feetY - ((walking || running) ? Math.max(0, s > 0 ? -walkSwing : walkSwing) * bodyH * (running ? 0.06 : 0.035) : 0);
        var kneeX = (cx + s * hipDX + fx) / 2 + dir * bodyH * 0.015;
        var kneeY = (hipY + fy) / 2;
        limb(cx + s * hipDX, hipY, kneeX, kneeY, bodyH * 0.085, legColor);
        limb(kneeX, kneeY, fx, fy - bodyH * 0.02, bodyH * 0.07, legColor);
        shoe(fx, fy);
      });
    }

    /* torso / garment */
    var shoulderW = bodyH * 0.17;
    if (['hijab', 'burqa', 'burqa-niqab', 'nurse', 'abaya'].indexOf(ch.outfit) >= 0) {
      /* long modest dress */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.21, feetY - bodyH * 0.03], [cx - bodyH * 0.21, feetY - bodyH * 0.03]
      ], main);
      ctx.fillStyle = darkC;
      ctx.fillRect(cx - bodyH * 0.21, feetY - bodyH * 0.065, bodyH * 0.42, bodyH * 0.035);
      /* chest panel */
      poly(ctx, [[cx - shoulderW * 0.7, shoulderY], [cx + shoulderW * 0.7, shoulderY],
        [cx + bodyH * 0.1, hipY + bodyH * 0.05], [cx - bodyH * 0.1, hipY + bodyH * 0.05]], lightC);
    } else if (['sari', 'kone-lal-shari', 'queen'].indexOf(ch.outfit) >= 0) {
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.2, feetY - bodyH * 0.02], [cx - bodyH * 0.2, feetY - bodyH * 0.02]
      ], main);
      /* drape across chest */
      poly(ctx, [
        [cx - shoulderW, shoulderY + bodyH * 0.02], [cx + shoulderW * 0.4, shoulderY - bodyH * 0.01],
        [cx + bodyH * 0.16, hipY + bodyH * 0.12], [cx - bodyH * 0.05, hipY + bodyH * 0.16]
      ], lightC);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = bodyH * 0.016;
      ctx.beginPath();
      ctx.moveTo(cx - shoulderW, shoulderY + bodyH * 0.02);
      ctx.lineTo(cx - bodyH * 0.05, hipY + bodyH * 0.16);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - bodyH * 0.2, feetY - bodyH * 0.055, bodyH * 0.4, bodyH * 0.028);
    } else if (['frock', 'princess', 'fairy'].indexOf(ch.outfit) >= 0) {
      poly(ctx, [
        [cx - shoulderW * 0.85, shoulderY], [cx + shoulderW * 0.85, shoulderY],
        [cx + bodyH * 0.22, hipY + bodyH * 0.16], [cx - bodyH * 0.22, hipY + bodyH * 0.16]
      ], main);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - bodyH * 0.22, hipY + bodyH * 0.135, bodyH * 0.44, bodyH * 0.03);
      circle(ctx, cx, shoulderY + bodyH * 0.1, bodyH * 0.028, '#ffffff');
    } else if (ch.outfit === 'surgeon') {
      /* scrubs top + V-neck */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.16, hipY + bodyH * 0.06], [cx - bodyH * 0.16, hipY + bodyH * 0.06]
      ], main);
      poly(ctx, [[cx - bodyH * 0.06, shoulderY], [cx + bodyH * 0.06, shoulderY],
        [cx, shoulderY + bodyH * 0.11]], skin);
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath();
      ctx.moveTo(cx - bodyH * 0.06, shoulderY); ctx.lineTo(cx, shoulderY + bodyH * 0.11);
      ctx.lineTo(cx + bodyH * 0.06, shoulderY); ctx.stroke();
      rr(ctx, cx + bodyH * 0.06, hipY - bodyH * 0.06, bodyH * 0.08, bodyH * 0.08, bodyH * 0.012);
      ctx.strokeStyle = darkC; ctx.stroke();
      /* mask hanging at neck */
      ctx.fillStyle = '#bae6fd';
      rr(ctx, cx - bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.14, bodyH * 0.07, bodyH * 0.02);
      ctx.fill();
    } else if (ch.outfit === 'salwar-kameez' || ch.outfit === 'kurti') {
      /* kameez to the knees + orna drape */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.19, hipY + bodyH * 0.24], [cx - bodyH * 0.19, hipY + bodyH * 0.24]
      ], main);
      poly(ctx, [
        [cx - shoulderW, shoulderY + bodyH * 0.03], [cx - shoulderW * 0.25, shoulderY - bodyH * 0.01],
        [cx + bodyH * 0.15, hipY + bodyH * 0.2], [cx + bodyH * 0.02, hipY + bodyH * 0.24]
      ], lightC);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - bodyH * 0.19, hipY + bodyH * 0.21, bodyH * 0.38, bodyH * 0.025);
      circle(ctx, cx, shoulderY + bodyH * 0.09, bodyH * 0.024, '#ffffff');
    } else if (ch.outfit === 'doctor-coat' || ch.outfit === 'detective' || ch.outfit === 'wizard') {
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.17, hipY + bodyH * 0.22], [cx - bodyH * 0.17, hipY + bodyH * 0.22]
      ], ch.outfit === 'doctor-coat' && !oc40.top ? '#f8fafc' : main);
      poly(ctx, [[cx - bodyH * 0.07, shoulderY], [cx + bodyH * 0.07, shoulderY],
        [cx, hipY + bodyH * 0.1]], main);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = bodyH * 0.012;
      ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.07, shoulderY); ctx.lineTo(cx, hipY + bodyH * 0.1);
      ctx.lineTo(cx + bodyH * 0.07, shoulderY); ctx.stroke();
      /* stethoscope */
      ctx.strokeStyle = '#334155'; ctx.lineWidth = bodyH * 0.016;
      ctx.beginPath();
      ctx.arc(cx, shoulderY + bodyH * 0.07, bodyH * 0.085, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      circle(ctx, cx + bodyH * 0.085, shoulderY + bodyH * 0.13, bodyH * 0.028, '#94a3b8');
      rr(ctx, cx - bodyH * 0.14, hipY + bodyH * 0.08, bodyH * 0.09, bodyH * 0.08, bodyH * 0.012);
      ctx.strokeStyle = '#cbd5e1'; ctx.stroke();
    } else if (['farmer', 'rakhal', 'gachi', 'freedom-fighter', 'panjabi-lungi'].indexOf(ch.outfit) >= 0) {
      /* shirt/panjabi + checked lungi to the knees + gamcha on shoulder */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.155, hipY + bodyH * 0.02], [cx - bodyH * 0.155, hipY + bodyH * 0.02]
      ], main);
      poly(ctx, [
        [cx - bodyH * 0.16, hipY], [cx + bodyH * 0.16, hipY],
        [cx + bodyH * 0.18, hipY + bodyH * 0.26], [cx - bodyH * 0.18, hipY + bodyH * 0.26]
      ], '#0e7490');
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = bodyH * 0.01;
      for (var li = -2; li <= 2; li++) {
        ctx.beginPath();
        ctx.moveTo(cx + li * bodyH * 0.07, hipY);
        ctx.lineTo(cx + li * bodyH * 0.08, hipY + bodyH * 0.26);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.17, hipY + bodyH * 0.13);
      ctx.lineTo(cx + bodyH * 0.17, hipY + bodyH * 0.13); ctx.stroke();
      poly(ctx, [[cx - shoulderW, shoulderY], [cx - shoulderW * 0.45, shoulderY - bodyH * 0.01],
        [cx - bodyH * 0.05, hipY - bodyH * 0.02], [cx - bodyH * 0.13, hipY + bodyH * 0.03]], '#dc2626');
    } else if (longGarment && ['imam', 'madrasa-boy', 'madrasa-girl', 'gown',
        'party-dress', 'skirt-top', 'sari-modern', 'village-sari',
        'village-burqa', 'village-old-woman'].indexOf(ch.outfit) < 0) { /* panjabi */
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.185, hipY + bodyH * 0.2], [cx - bodyH * 0.185, hipY + bodyH * 0.2]
      ], main);
      /* placket + buttons */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.015); ctx.lineTo(cx, hipY + bodyH * 0.05); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      for (var bi = 0; bi < 3; bi++) circle(ctx, cx, shoulderY + bodyH * (0.05 + bi * 0.055), bodyH * 0.013, '#f8fafc');
      /* collar */
      poly(ctx, [[cx - bodyH * 0.055, shoulderY - bodyH * 0.005], [cx + bodyH * 0.055, shoulderY - bodyH * 0.005],
        [cx, shoulderY + bodyH * 0.045]], darkC);
      /* pocket */
      rr(ctx, cx + bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.07, bodyH * 0.07, bodyH * 0.012);
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.01; ctx.stroke();
    } else if (['tshirt-jeans', 'polo-pants', 'shirt-jeans', 'suit-tie',
        'jacket-pants', 'shorts-tshirt', 'office-formal', 'salwar-modern',
        'sari-modern', 'gown', 'skirt-top', 'jeans-top', 'office-woman',
        'party-dress', 'baby-romper', 'halfpant-tshirt', 'school-modern',
        'lungi-shirt', 'lungi-genji', 'fisherman', 'rickshaw-puller',
        'boatman', 'tea-stall', 'imam', 'madrasa-boy', 'madrasa-girl',
        'village-sari', 'village-salwar', 'village-burqa', 'village-old-man',
        'village-old-woman', 'genji-halfpant'].indexOf(ch.outfit) >= 0) {
      /* ===== Phase 41 outfits (100% original parametric) =====
         outfitColors: top=main, bottom=leg/lungi/skirt zone, accent=trim.
         Modest cuts throughout (long sleeves / ankle lengths where the
         garment calls for it). */
      var o41 = ch.outfit;
      var bot41 = oc40.bottom || legColor;
      function top41(len, col, wMul) {
        var bw = bodyH * 0.155 * (wMul || 1);
        poly(ctx, [[cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
          [cx + bw, hipY + bodyH * len], [cx - bw, hipY + bodyH * len]], col);
      }
      function lungi41(col) {
        /* checked lungi wrap with waist knot + front fold */
        poly(ctx, [[cx - bodyH * 0.16, hipY - bodyH * 0.01],
          [cx + bodyH * 0.16, hipY - bodyH * 0.01],
          [cx + bodyH * 0.185, hipY + bodyH * 0.27],
          [cx - bodyH * 0.185, hipY + bodyH * 0.27]], col);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = bodyH * 0.009;
        for (var lxi = -2; lxi <= 2; lxi++) {
          ctx.beginPath();
          ctx.moveTo(cx + lxi * bodyH * 0.07, hipY);
          ctx.lineTo(cx + lxi * bodyH * 0.082, hipY + bodyH * 0.27);
          ctx.stroke();
        }
        [0.09, 0.18].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx - bodyH * 0.175, hipY + bodyH * off);
          ctx.lineTo(cx + bodyH * 0.175, hipY + bodyH * off);
          ctx.stroke();
        });
        ctx.fillStyle = shade(col, 0.78);
        ctx.fillRect(cx - bodyH * 0.16, hipY - bodyH * 0.025, bodyH * 0.32, bodyH * 0.04);
        circle(ctx, cx + dir * bodyH * 0.13, hipY + bodyH * 0.005, bodyH * 0.032, shade(col, 0.7));
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = bodyH * 0.011;
        ctx.beginPath();
        ctx.moveTo(cx + dir * bodyH * 0.05, hipY + bodyH * 0.02);
        ctx.lineTo(cx + dir * bodyH * 0.07, hipY + bodyH * 0.26);
        ctx.stroke();
      }
      function shorts41(col, len) {
        poly(ctx, [[cx - bodyH * 0.16, hipY - bodyH * 0.01],
          [cx + bodyH * 0.16, hipY - bodyH * 0.01],
          [cx + bodyH * 0.17, hipY + bodyH * len], [cx + bodyH * 0.03, hipY + bodyH * len],
          [cx, hipY + bodyH * 0.06], [cx - bodyH * 0.03, hipY + bodyH * len],
          [cx - bodyH * 0.17, hipY + bodyH * len]], col);
        ctx.fillStyle = shade(col, 0.8);
        ctx.fillRect(cx - bodyH * 0.16, hipY - bodyH * 0.015, bodyH * 0.32, bodyH * 0.032);
      }
      function dress41(hemY, flareW, col) {
        ctx.beginPath();
        ctx.moveTo(cx - shoulderW * 0.92, shoulderY);
        ctx.lineTo(cx + shoulderW * 0.92, shoulderY);
        ctx.quadraticCurveTo(cx + bodyH * 0.13, hipY - bodyH * 0.02,
          cx + bodyH * flareW, hemY);
        ctx.quadraticCurveTo(cx, hemY + bodyH * 0.03, cx - bodyH * flareW, hemY);
        ctx.quadraticCurveTo(cx - bodyH * 0.13, hipY - bodyH * 0.02,
          cx - shoulderW * 0.92, shoulderY);
        ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      }
      function buttons41(col, n, y0, dy) {
        for (var bqi = 0; bqi < n; bqi++)
          circle(ctx, cx, shoulderY + bodyH * (y0 + bqi * dy), bodyH * 0.012, col);
      }
      function collar41(col) {
        poly(ctx, [[cx - bodyH * 0.075, shoulderY - bodyH * 0.005],
          [cx, shoulderY + bodyH * 0.07], [cx - bodyH * 0.02, shoulderY - bodyH * 0.01]], col);
        poly(ctx, [[cx + bodyH * 0.075, shoulderY - bodyH * 0.005],
          [cx, shoulderY + bodyH * 0.07], [cx + bodyH * 0.02, shoulderY - bodyH * 0.01]], col);
      }
      function tie41(col) {
        poly(ctx, [[cx - bodyH * 0.026, shoulderY + bodyH * 0.015],
          [cx + bodyH * 0.026, shoulderY + bodyH * 0.015],
          [cx + bodyH * 0.034, hipY - bodyH * 0.04], [cx, hipY + bodyH * 0.015],
          [cx - bodyH * 0.034, hipY - bodyH * 0.04]], col);
        poly(ctx, [[cx - bodyH * 0.032, shoulderY], [cx + bodyH * 0.032, shoulderY],
          [cx + bodyH * 0.024, shoulderY + bodyH * 0.045],
          [cx - bodyH * 0.024, shoulderY + bodyH * 0.045]], shade(col, 0.8));
      }
      function belt41(col) {
        ctx.fillStyle = col;
        ctx.fillRect(cx - bodyH * 0.155, hipY - bodyH * 0.02, bodyH * 0.31, bodyH * 0.038);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - bodyH * 0.028, hipY - bodyH * 0.016, bodyH * 0.056, bodyH * 0.03);
      }
      function gamchhaDrape41() {
        /* red-white checked gamchha over one shoulder */
        poly(ctx, [[cx - shoulderW, shoulderY], [cx - shoulderW * 0.42, shoulderY - bodyH * 0.012],
          [cx - bodyH * 0.04, hipY + bodyH * 0.06], [cx - bodyH * 0.14, hipY + bodyH * 0.1]], '#dc2626');
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = bodyH * 0.01;
        [0.04, 0.11, 0.18].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx - shoulderW + bodyH * off * 0.4, shoulderY + bodyH * off);
          ctx.lineTo(cx - bodyH * 0.13 + bodyH * off * 0.3, hipY + bodyH * (0.02 + off * 0.4));
          ctx.stroke();
        });
      }
      if (o41 === 'tshirt-jeans' || o41 === 'jeans-top') {
        top41(0.04, main);
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.01, bodyH * 0.062, 0, Math.PI);
        ctx.fillStyle = darkC; ctx.fill();
        /* chest print: simple sun + hills motif */
        circle(ctx, cx, shoulderY + bodyH * 0.13, bodyH * 0.045, '#fde047');
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath();
        ctx.moveTo(cx - bodyH * 0.09, shoulderY + bodyH * 0.22);
        ctx.quadraticCurveTo(cx - bodyH * 0.03, shoulderY + bodyH * 0.16, cx + bodyH * 0.02, shoulderY + bodyH * 0.22);
        ctx.quadraticCurveTo(cx + bodyH * 0.06, shoulderY + bodyH * 0.17, cx + bodyH * 0.1, shoulderY + bodyH * 0.22);
        ctx.stroke();
        belt41('#5b3a1e');
      } else if (o41 === 'polo-pants') {
        top41(0.04, main);
        collar41(darkC);
        ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.013;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.06);
        ctx.lineTo(cx, shoulderY + bodyH * 0.17); ctx.stroke();
        buttons41('#f8fafc', 2, 0.09, 0.055);
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * 0.155, shoulderY + bodyH * 0.2, bodyH * 0.31, bodyH * 0.028);
        belt41('#334155');
      } else if (o41 === 'shirt-jeans') {
        top41(0.05, main);
        collar41(darkC);
        ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.05);
        ctx.lineTo(cx, hipY + bodyH * 0.04); ctx.stroke();
        buttons41('#f8fafc', 4, 0.1, 0.065);
        rr(ctx, cx - bodyH * 0.13, shoulderY + bodyH * 0.12, bodyH * 0.07, bodyH * 0.07, bodyH * 0.01);
        ctx.strokeStyle = darkC; ctx.stroke();
        belt41('#5b3a1e');
      } else if (o41 === 'suit-tie' || o41 === 'office-woman') {
        top41(0.06, main, 1.04);
        poly(ctx, [[cx - bodyH * 0.07, shoulderY], [cx + bodyH * 0.07, shoulderY],
          [cx, hipY - bodyH * 0.02]], '#f8fafc');
        poly(ctx, [[cx - bodyH * 0.1, shoulderY], [cx, shoulderY + bodyH * 0.17],
          [cx - bodyH * 0.15, shoulderY + bodyH * 0.03]], darkC);
        poly(ctx, [[cx + bodyH * 0.1, shoulderY], [cx, shoulderY + bodyH * 0.17],
          [cx + bodyH * 0.15, shoulderY + bodyH * 0.03]], darkC);
        if (o41 === 'suit-tie') tie41(oc40.accent || '#b91c1c');
        else {
          circle(ctx, cx, shoulderY + bodyH * 0.09, bodyH * 0.024, '#facc15');
          sparkle41(ctx, cx + bodyH * 0.02, shoulderY + bodyH * 0.07, bodyH * 0.02);
        }
        buttons41(darkC, 1, 0.24, 0.05);
        rr(ctx, cx + bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.055, bodyH * 0.02, 2);
        ctx.fillStyle = '#f8fafc'; ctx.fill();
      } else if (o41 === 'jacket-pants') {
        top41(0.07, main, 1.06);
        poly(ctx, [[cx - bodyH * 0.055, shoulderY], [cx + bodyH * 0.055, shoulderY],
          [cx + bodyH * 0.045, hipY + bodyH * 0.05], [cx - bodyH * 0.045, hipY + bodyH * 0.05]],
          oc40.accent || '#f8fafc');
        ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.016;
        ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.055, shoulderY);
        ctx.lineTo(cx - bodyH * 0.045, hipY + bodyH * 0.06);
        ctx.moveTo(cx + bodyH * 0.055, shoulderY);
        ctx.lineTo(cx + bodyH * 0.045, hipY + bodyH * 0.06); ctx.stroke();
        [-1, 1].forEach(function (sd) {
          rr(ctx, cx + sd * bodyH * 0.105 - bodyH * 0.04, hipY - bodyH * 0.09,
            bodyH * 0.08, bodyH * 0.07, bodyH * 0.012);
          ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.011; ctx.stroke();
        });
        ctx.fillStyle = darkC;
        ctx.fillRect(cx - bodyH * 0.165, hipY + bodyH * 0.035, bodyH * 0.33, bodyH * 0.035);
      } else if (o41 === 'office-formal') {
        top41(0.04, oc40.top || '#e0f2fe');
        collar41('#bae6fd');
        tie41(oc40.accent || '#1e3a8a');
        rr(ctx, cx - bodyH * 0.13, shoulderY + bodyH * 0.12, bodyH * 0.065, bodyH * 0.065, bodyH * 0.01);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = bodyH * 0.01; ctx.stroke();
        /* ID card on a lanyard */
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = bodyH * 0.011;
        ctx.beginPath();
        ctx.moveTo(cx - bodyH * 0.05, shoulderY + bodyH * 0.01);
        ctx.lineTo(cx + bodyH * 0.09, hipY - bodyH * 0.1);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        rr(ctx, cx + bodyH * 0.055, hipY - bodyH * 0.11, bodyH * 0.07, bodyH * 0.09, 3); ctx.fill();
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(cx + bodyH * 0.055, hipY - bodyH * 0.11, bodyH * 0.07, bodyH * 0.025);
        belt41('#1f2937');
      } else if (o41 === 'shorts-tshirt' || o41 === 'halfpant-tshirt') {
        top41(0.03, main);
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.01, bodyH * 0.06, 0, Math.PI);
        ctx.fillStyle = darkC; ctx.fill();
        if (o41 === 'halfpant-tshirt') {
          /* striped tee + cargo halfpant (kids) */
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          [0.1, 0.18].forEach(function (off) {
            ctx.fillRect(cx - bodyH * 0.155, shoulderY + bodyH * off, bodyH * 0.31, bodyH * 0.03);
          });
          shorts41(oc40.bottom || '#0e7490', 0.21);
          [-1, 1].forEach(function (sd) {
            rr(ctx, cx + sd * bodyH * 0.1 - bodyH * 0.04, hipY + bodyH * 0.08,
              bodyH * 0.08, bodyH * 0.08, bodyH * 0.012);
            ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = bodyH * 0.01; ctx.stroke();
          });
        } else {
          circle(ctx, cx, shoulderY + bodyH * 0.14, bodyH * 0.05, 'rgba(255,255,255,0.9)');
          circle(ctx, cx, shoulderY + bodyH * 0.14, bodyH * 0.028, lightC);
          shorts41(oc40.bottom || '#2563eb', 0.19);
        }
      } else if (o41 === 'genji-halfpant') {
        /* sleeveless genji vest + halfpant */
        poly(ctx, [[cx - shoulderW * 0.82, shoulderY], [cx + shoulderW * 0.82, shoulderY],
          [cx + bodyH * 0.15, hipY + bodyH * 0.02], [cx - bodyH * 0.15, hipY + bodyH * 0.02]],
          oc40.top || '#f8fafc');
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.015, bodyH * 0.07, 0, Math.PI);
        ctx.fillStyle = skin; ctx.fill();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.01, bodyH * 0.075, Math.PI * 0.05, Math.PI * 0.95);
        ctx.stroke();
        shorts41(oc40.bottom || '#0e7490', 0.2);
      } else if (o41 === 'baby-romper') {
        /* one-piece romper: rounded torso, snap buttons, leg bands */
        ctx.beginPath();
        ctx.moveTo(cx - shoulderW * 0.95, shoulderY);
        ctx.lineTo(cx + shoulderW * 0.95, shoulderY);
        ctx.quadraticCurveTo(cx + bodyH * 0.19, hipY + bodyH * 0.05,
          cx + bodyH * 0.16, hipY + bodyH * 0.17);
        ctx.lineTo(cx + bodyH * 0.03, hipY + bodyH * 0.17);
        ctx.quadraticCurveTo(cx, hipY + bodyH * 0.1, cx - bodyH * 0.03, hipY + bodyH * 0.17);
        ctx.lineTo(cx - bodyH * 0.16, hipY + bodyH * 0.17);
        ctx.quadraticCurveTo(cx - bodyH * 0.19, hipY + bodyH * 0.05,
          cx - shoulderW * 0.95, shoulderY);
        ctx.closePath(); ctx.fillStyle = main; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.01, bodyH * 0.07, 0, Math.PI);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        /* cute duck motif + snaps */
        ellipse(ctx, cx, shoulderY + bodyH * 0.16, bodyH * 0.055, bodyH * 0.045, '#fde047');
        circle(ctx, cx + bodyH * 0.045, shoulderY + bodyH * 0.115, bodyH * 0.032, '#fde047');
        poly(ctx, [[cx + bodyH * 0.07, shoulderY + bodyH * 0.115],
          [cx + bodyH * 0.105, shoulderY + bodyH * 0.13],
          [cx + bodyH * 0.07, shoulderY + bodyH * 0.14]], '#f97316');
        circle(ctx, cx + bodyH * 0.05, shoulderY + bodyH * 0.108, bodyH * 0.009, '#1c1410');
        buttons41('#ffffff', 3, 0.26, 0.001);
        [-0.05, 0, 0.05].forEach(function (off) {
          circle(ctx, cx + off * bodyH, hipY + bodyH * 0.13, bodyH * 0.013, '#ffffff');
        });
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * 0.16, hipY + bodyH * 0.145, bodyH * 0.13, bodyH * 0.028);
        ctx.fillRect(cx + bodyH * 0.03, hipY + bodyH * 0.145, bodyH * 0.13, bodyH * 0.028);
      } else if (o41 === 'school-modern') {
        top41(0.04, oc40.top || '#f8fafc');
        collar41('#1e3a5f');
        tie41(oc40.accent || '#b91c1c');
        circle(ctx, cx - bodyH * 0.1, shoulderY + bodyH * 0.13, bodyH * 0.026, '#facc15');
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(cx - bodyH * 0.155, hipY - bodyH * 0.015, bodyH * 0.31, bodyH * 0.035);
      } else if (o41 === 'salwar-modern' || o41 === 'village-salwar') {
        /* kameez to knees; modern = slim + side slit trim, village = orna */
        poly(ctx, [[cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
          [cx + bodyH * 0.185, hipY + bodyH * 0.24], [cx - bodyH * 0.185, hipY + bodyH * 0.24]], main);
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.01, bodyH * 0.065, 0, Math.PI);
        ctx.fillStyle = darkC; ctx.fill();
        if (o41 === 'salwar-modern') {
          ctx.strokeStyle = lightC; ctx.lineWidth = bodyH * 0.014;
          ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.02, bodyH * 0.09,
            Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
          for (var smi = 0; smi < 4; smi++)
            circle(ctx, cx, shoulderY + bodyH * (0.09 + smi * 0.07), bodyH * 0.013, '#facc15');
          poly(ctx, [[cx - shoulderW, shoulderY + bodyH * 0.02],
            [cx - shoulderW * 0.3, shoulderY - bodyH * 0.01],
            [cx + bodyH * 0.14, hipY + bodyH * 0.18], [cx + bodyH * 0.03, hipY + bodyH * 0.23]],
            lightC);
        } else {
          /* village orna draped across + border dots */
          poly(ctx, [[cx - shoulderW, shoulderY + bodyH * 0.03],
            [cx - shoulderW * 0.2, shoulderY - bodyH * 0.01],
            [cx + bodyH * 0.16, hipY + bodyH * 0.2], [cx + bodyH * 0.04, hipY + bodyH * 0.24]],
            oc40.accent || '#facc15');
          ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = bodyH * 0.01;
          ctx.beginPath();
          ctx.moveTo(cx - shoulderW * 0.85, shoulderY + bodyH * 0.08);
          ctx.lineTo(cx + bodyH * 0.08, hipY + bodyH * 0.22);
          ctx.stroke();
        }
        ctx.fillStyle = o41 === 'salwar-modern' ? lightC : '#facc15';
        ctx.fillRect(cx - bodyH * 0.185, hipY + bodyH * 0.212, bodyH * 0.37, bodyH * 0.026);
      } else if (o41 === 'sari-modern' || o41 === 'village-sari' || o41 === 'village-old-woman') {
        var sariCol = o41 === 'village-old-woman' && !oc40.top ? '#f1ead8' : main;
        var sariDark = shade(sariCol, 0.75);
        poly(ctx, [[cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
          [cx + bodyH * 0.2, feetY - bodyH * 0.02], [cx - bodyH * 0.2, feetY - bodyH * 0.02]], sariCol);
        /* anchal drape across chest */
        poly(ctx, [[cx - shoulderW, shoulderY + bodyH * 0.02],
          [cx + shoulderW * 0.35, shoulderY - bodyH * 0.01],
          [cx + bodyH * 0.16, hipY + bodyH * 0.14], [cx - bodyH * 0.05, hipY + bodyH * 0.18]],
          o41 === 'sari-modern' ? lightC : sariDark);
        ctx.strokeStyle = o41 === 'village-old-woman' ? '#b45309' : '#facc15';
        ctx.lineWidth = bodyH * 0.016;
        ctx.beginPath();
        ctx.moveTo(cx - shoulderW, shoulderY + bodyH * 0.02);
        ctx.lineTo(cx - bodyH * 0.05, hipY + bodyH * 0.18);
        ctx.stroke();
        /* pleats */
        ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = bodyH * 0.011;
        [-0.08, -0.03, 0.03, 0.08].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * bodyH, hipY + bodyH * 0.16);
          ctx.lineTo(cx + off * bodyH * 1.5, feetY - bodyH * 0.06);
          ctx.stroke();
        });
        ctx.fillStyle = o41 === 'village-old-woman' ? '#b45309' : '#facc15';
        ctx.fillRect(cx - bodyH * 0.2, feetY - bodyH * 0.055, bodyH * 0.4, bodyH * 0.028);
        if (o41 === 'village-sari') {
          /* simple border dots (nakshi paar feel, original) */
          for (var vsi = -3; vsi <= 3; vsi++)
            circle(ctx, cx + vsi * bodyH * 0.055, feetY - bodyH * 0.085, bodyH * 0.013, '#ffffff');
        }
        if (o41 === 'sari-modern') sparkle41(ctx, cx + bodyH * 0.12, shoulderY + bodyH * 0.1, bodyH * 0.025);
      } else if (o41 === 'gown' || o41 === 'party-dress') {
        dress41(feetY - bodyH * 0.025, o41 === 'gown' ? 0.24 : 0.22, main);
        /* waist sash + bow */
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * 0.135, hipY - bodyH * 0.045, bodyH * 0.27, bodyH * 0.045);
        poly(ctx, [[cx, hipY - bodyH * 0.022], [cx - bodyH * 0.07, hipY - bodyH * 0.06],
          [cx - bodyH * 0.07, hipY + bodyH * 0.015]], shade(lightC, 0.9));
        poly(ctx, [[cx, hipY - bodyH * 0.022], [cx + bodyH * 0.07, hipY - bodyH * 0.06],
          [cx + bodyH * 0.07, hipY + bodyH * 0.015]], shade(lightC, 0.9));
        circle(ctx, cx, hipY - bodyH * 0.022, bodyH * 0.02, '#facc15');
        /* neckline trim + sparkles */
        ctx.strokeStyle = lightC; ctx.lineWidth = bodyH * 0.016;
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.01, bodyH * 0.085,
          Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
        var sparkRng = rng(o41 === 'gown' ? 61 : 67);
        for (var gsi = 0; gsi < 14; gsi++) {
          var gsx = cx + (sparkRng() - 0.5) * bodyH * 0.34;
          var gsy = shoulderY + bodyH * 0.08 + sparkRng() * (feetY - shoulderY - bodyH * 0.16);
          sparkle41(ctx, gsx, gsy, bodyH * (0.012 + sparkRng() * 0.014),
            'rgba(255,244,190,0.9)');
        }
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * (o41 === 'gown' ? 0.24 : 0.22), feetY - bodyH * 0.055,
          bodyH * (o41 === 'gown' ? 0.48 : 0.44), bodyH * 0.026);
      } else if (o41 === 'skirt-top') {
        top41(0.0, main, 0.96);
        ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.01, bodyH * 0.062, 0, Math.PI);
        ctx.fillStyle = darkC; ctx.fill();
        circle(ctx, cx, shoulderY + bodyH * 0.12, bodyH * 0.032, '#ffffff');
        circle(ctx, cx, shoulderY + bodyH * 0.12, bodyH * 0.018, lightC);
        /* long skirt */
        ctx.beginPath();
        ctx.moveTo(cx - bodyH * 0.145, hipY - bodyH * 0.02);
        ctx.lineTo(cx + bodyH * 0.145, hipY - bodyH * 0.02);
        ctx.quadraticCurveTo(cx + bodyH * 0.2, (hipY + feetY) / 2, cx + bodyH * 0.21, feetY - bodyH * 0.03);
        ctx.quadraticCurveTo(cx, feetY, cx - bodyH * 0.21, feetY - bodyH * 0.03);
        ctx.quadraticCurveTo(cx - bodyH * 0.2, (hipY + feetY) / 2, cx - bodyH * 0.145, hipY - bodyH * 0.02);
        ctx.closePath(); ctx.fillStyle = oc40.bottom || '#7c3aed'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = bodyH * 0.011;
        [-0.09, -0.04, 0.04, 0.09].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * bodyH, hipY + bodyH * 0.02);
          ctx.lineTo(cx + off * bodyH * 1.7, feetY - bodyH * 0.06);
          ctx.stroke();
        });
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * 0.21, feetY - bodyH * 0.058, bodyH * 0.42, bodyH * 0.026);
      } else if (o41 === 'madrasa-girl' || o41 === 'village-burqa') {
        /* long modest dress (hijab drawn in head section) */
        poly(ctx, [[cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
          [cx + bodyH * 0.21, feetY - bodyH * 0.03], [cx - bodyH * 0.21, feetY - bodyH * 0.03]],
          o41 === 'madrasa-girl' && !oc40.top ? '#0d9488' : main);
        poly(ctx, [[cx - shoulderW * 0.68, shoulderY], [cx + shoulderW * 0.68, shoulderY],
          [cx + bodyH * 0.1, hipY + bodyH * 0.06], [cx - bodyH * 0.1, hipY + bodyH * 0.06]],
          o41 === 'madrasa-girl' ? '#f8fafc' : lightC);
        ctx.fillStyle = darkC;
        ctx.fillRect(cx - bodyH * 0.21, feetY - bodyH * 0.068, bodyH * 0.42, bodyH * 0.036);
        if (o41 === 'madrasa-girl') {
          /* book tucked at chest */
          ctx.save();
          ctx.translate(cx + dir * bodyH * 0.02, shoulderY + bodyH * 0.17);
          ctx.rotate(dir * -0.08);
          rr(ctx, -bodyH * 0.065, -bodyH * 0.085, bodyH * 0.13, bodyH * 0.17, bodyH * 0.012);
          ctx.fillStyle = '#166534'; ctx.fill();
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(-bodyH * 0.05, -bodyH * 0.07, bodyH * 0.1, bodyH * 0.14);
          ctx.strokeStyle = '#a16207'; ctx.lineWidth = bodyH * 0.009;
          for (var mbi = 0; mbi < 3; mbi++) {
            ctx.beginPath();
            ctx.moveTo(-bodyH * 0.036, -bodyH * 0.04 + mbi * bodyH * 0.04);
            ctx.lineTo(bodyH * 0.036, -bodyH * 0.04 + mbi * bodyH * 0.04);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (o41 === 'imam' || o41 === 'madrasa-boy') {
        /* long panjabi (topi drawn in head section) */
        var panCol = o41 === 'imam' && !oc40.top ? '#f8fafc' : main;
        poly(ctx, [[cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
          [cx + bodyH * 0.185, hipY + bodyH * 0.22], [cx - bodyH * 0.185, hipY + bodyH * 0.22]], panCol);
        ctx.strokeStyle = shade(panCol, 0.78); ctx.lineWidth = bodyH * 0.013;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.015);
        ctx.lineTo(cx, hipY + bodyH * 0.06); ctx.stroke();
        buttons41(o41 === 'imam' ? '#d6c9a8' : '#f8fafc', 3, 0.05, 0.055);
        poly(ctx, [[cx - bodyH * 0.055, shoulderY - bodyH * 0.005],
          [cx + bodyH * 0.055, shoulderY - bodyH * 0.005], [cx, shoulderY + bodyH * 0.045]],
          shade(panCol, 0.85));
        if (o41 === 'imam') {
          /* tasbih loop at chest */
          ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = bodyH * 0.011;
          ctx.beginPath();
          ctx.ellipse(cx, shoulderY + bodyH * 0.14, bodyH * 0.055, bodyH * 0.09, 0, 0, Math.PI * 2);
          ctx.stroke();
          for (var tsi = 0; tsi < 10; tsi++) {
            var tsa = tsi / 10 * Math.PI * 2;
            circle(ctx, cx + Math.cos(tsa) * bodyH * 0.055,
              shoulderY + bodyH * 0.14 + Math.sin(tsa) * bodyH * 0.09, bodyH * 0.011, '#92400e');
          }
        } else {
          rr(ctx, cx + bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.07, bodyH * 0.07, bodyH * 0.012);
          ctx.strokeStyle = shade(panCol, 0.78); ctx.lineWidth = bodyH * 0.01; ctx.stroke();
        }
      } else if (o41 === 'village-old-man') {
        /* loose faded panjabi over lungi */
        poly(ctx, [[cx - shoulderW * 1.02, shoulderY], [cx + shoulderW * 1.02, shoulderY],
          [cx + bodyH * 0.19, hipY + bodyH * 0.16], [cx - bodyH * 0.19, hipY + bodyH * 0.16]],
          oc40.top || '#e8dcc3');
        ctx.strokeStyle = 'rgba(120,90,50,0.55)'; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.02);
        ctx.lineTo(cx, hipY + bodyH * 0.05); ctx.stroke();
        buttons41('#a68a5b', 2, 0.06, 0.06);
        rr(ctx, cx - bodyH * 0.14, shoulderY + bodyH * 0.14, bodyH * 0.07, bodyH * 0.07, bodyH * 0.01);
        ctx.stroke();
        lungi41(oc40.bottom || '#5b7a5e');
      } else {
        /* village working outfits: top + lungi */
        var lungiCol = oc40.bottom || (o41 === 'fisherman' ? '#7c3aed'
          : o41 === 'boatman' ? '#0e7490' : o41 === 'rickshaw-puller' ? '#b45309'
          : o41 === 'tea-stall' ? '#166534' : '#0e7490');
        if (o41 === 'lungi-genji' || o41 === 'fisherman') {
          poly(ctx, [[cx - shoulderW * 0.82, shoulderY], [cx + shoulderW * 0.82, shoulderY],
            [cx + bodyH * 0.15, hipY + bodyH * 0.02], [cx - bodyH * 0.15, hipY + bodyH * 0.02]],
            oc40.top || '#f8fafc');
          ctx.beginPath(); ctx.arc(cx, shoulderY - bodyH * 0.015, bodyH * 0.07, 0, Math.PI);
          ctx.fillStyle = skin; ctx.fill();
        } else {
          top41(0.03, main);
          collar41(darkC);
          buttons41('#f8fafc', 3, 0.1, 0.07);
          if (o41 === 'boatman') {
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            [0.09, 0.17, 0.25].forEach(function (off) {
              ctx.fillRect(cx - bodyH * 0.16, shoulderY + bodyH * off, bodyH * 0.32, bodyH * 0.026);
            });
          }
          if (o41 === 'rickshaw-puller') {
            ctx.fillStyle = lightC;
            ctx.fillRect(cx - bodyH * 0.155, shoulderY + bodyH * 0.2, bodyH * 0.31, bodyH * 0.03);
          }
        }
        lungi41(lungiCol);
        if (o41 === 'fisherman' || o41 === 'rickshaw-puller') gamchhaDrape41();
        if (o41 === 'tea-stall') {
          /* apron + towel on shoulder + cup in apron pocket */
          poly(ctx, [[cx - bodyH * 0.12, shoulderY + bodyH * 0.1],
            [cx + bodyH * 0.12, shoulderY + bodyH * 0.1],
            [cx + bodyH * 0.14, hipY + bodyH * 0.14], [cx - bodyH * 0.14, hipY + bodyH * 0.14]],
            '#fef3c7');
          ctx.strokeStyle = '#d97706'; ctx.lineWidth = bodyH * 0.011;
          ctx.beginPath();
          ctx.moveTo(cx - bodyH * 0.12, shoulderY + bodyH * 0.1);
          ctx.lineTo(cx - bodyH * 0.05, shoulderY);
          ctx.moveTo(cx + bodyH * 0.12, shoulderY + bodyH * 0.1);
          ctx.lineTo(cx + bodyH * 0.05, shoulderY);
          ctx.stroke();
          rr(ctx, cx - bodyH * 0.06, hipY + bodyH * 0.02, bodyH * 0.12, bodyH * 0.09, 3);
          ctx.stroke();
          poly(ctx, [[cx + shoulderW * 0.55, shoulderY - bodyH * 0.01],
            [cx + shoulderW, shoulderY + bodyH * 0.01],
            [cx + bodyH * 0.17, hipY - bodyH * 0.02], [cx + bodyH * 0.1, hipY - bodyH * 0.04]],
            '#38bdf8');
        }
        if (o41 === 'lungi-shirt') {
          rr(ctx, cx - bodyH * 0.13, shoulderY + bodyH * 0.12, bodyH * 0.065, bodyH * 0.065, bodyH * 0.01);
          ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.01; ctx.stroke();
        }
      }
    } else { /* shirt / uniform / tshirt */
      var shirt = ch.outfit === 'school-uniform' && !oc40.top ? '#f8fafc'
        : ch.outfit === 'chef' && !oc40.top ? '#f8fafc' : main;
      poly(ctx, [
        [cx - shoulderW, shoulderY], [cx + shoulderW, shoulderY],
        [cx + bodyH * 0.15, hipY + bodyH * 0.03], [cx - bodyH * 0.15, hipY + bodyH * 0.03]
      ], shirt);
      if (ch.outfit === 'school-uniform') {
        poly(ctx, [[cx - bodyH * 0.04, shoulderY], [cx + bodyH * 0.04, shoulderY],
          [cx + bodyH * 0.025, hipY], [cx, hipY + bodyH * 0.05], [cx - bodyH * 0.025, hipY]], '#b91c1c');
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(cx - bodyH * 0.15, hipY - bodyH * 0.01, bodyH * 0.3, bodyH * 0.035);
      } else {
        ctx.fillStyle = lightC;
        ctx.fillRect(cx - bodyH * 0.15, hipY - bodyH * 0.015, bodyH * 0.3, bodyH * 0.03);
        circle(ctx, cx, shoulderY + bodyH * 0.14, bodyH * 0.045, 'rgba(255,255,255,0.85)');
      }
    }

    /* Phase 36 outfit decorations (badges, stripes, garlands, wings) */
    (function () {
      var o = ch.outfit;
      if (o === 'fairy') {
        var flapW = Math.sin(t * 9) * bodyH * 0.03;
        ctx.globalAlpha = 0.65;
        ellipse(ctx, cx - bodyH * 0.3, shoulderY + bodyH * 0.08 - flapW, bodyH * 0.19, bodyH * 0.09, '#bae6fd');
        ellipse(ctx, cx + bodyH * 0.3, shoulderY + bodyH * 0.08 + flapW, bodyH * 0.19, bodyH * 0.09, '#bae6fd');
        ellipse(ctx, cx - bodyH * 0.26, shoulderY + bodyH * 0.22, bodyH * 0.14, bodyH * 0.07, '#fbcfe8');
        ellipse(ctx, cx + bodyH * 0.26, shoulderY + bodyH * 0.22, bodyH * 0.14, bodyH * 0.07, '#fbcfe8');
        ctx.globalAlpha = 1;
        /* magic wand sparkle in right hand area drawn with arms below */
      } else if (o === 'king') {
        poly(ctx, [[cx - shoulderW, shoulderY], [cx - bodyH * 0.27, hipY + bodyH * 0.3],
          [cx - bodyH * 0.13, hipY + bodyH * 0.3], [cx - shoulderW * 0.6, shoulderY]], '#7f1d1d');
        poly(ctx, [[cx + shoulderW, shoulderY], [cx + bodyH * 0.27, hipY + bodyH * 0.3],
          [cx + bodyH * 0.13, hipY + bodyH * 0.3], [cx + shoulderW * 0.6, shoulderY]], '#7f1d1d');
        circle(ctx, cx, shoulderY + bodyH * 0.16, bodyH * 0.045, '#facc15');
        circle(ctx, cx, shoulderY + bodyH * 0.16, bodyH * 0.026, '#dc2626');
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = bodyH * 0.02;
        ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.05, shoulderY + bodyH * 0.02);
        ctx.lineTo(cx, shoulderY + bodyH * 0.12); ctx.lineTo(cx + bodyH * 0.05, shoulderY + bodyH * 0.02);
        ctx.stroke();
      } else if (o === 'bor-pagri' || o === 'kone-lal-shari') {
        /* flower garland */
        for (var gi2 = 0; gi2 <= 8; gi2++) {
          var ga = Math.PI * (0.15 + gi2 * 0.0875);
          circle(ctx, cx + Math.cos(ga) * bodyH * 0.13,
            shoulderY + bodyH * 0.04 + Math.sin(ga) * bodyH * 0.2,
            bodyH * 0.026, ['#f472b6', '#facc15', '#ffffff'][gi2 % 3]);
        }
        if (o === 'kone-lal-shari') {
          circle(ctx, cx, shoulderY + bodyH * 0.1, bodyH * 0.03, '#facc15');
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = bodyH * 0.014;
          ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.02, bodyH * 0.075,
            Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
        }
      } else if (o === 'chef') {
        ctx.fillStyle = '#ffffff';
        rr(ctx, cx - headR * 0.82, headCY - headR * 0.78, headR * 1.64, headR * 0.34, headR * 0.1); ctx.fill();
        circle(ctx, cx - headR * 0.45, headCY - headR * 1.05, headR * 0.42, '#ffffff');
        circle(ctx, cx + headR * 0.45, headCY - headR * 1.05, headR * 0.42, '#ffffff');
        circle(ctx, cx, headCY - headR * 1.28, headR * 0.5, '#ffffff');
        ctx.strokeStyle = 'rgba(148,163,184,0.6)'; ctx.lineWidth = headR * 0.04;
        ctx.beginPath(); ctx.moveTo(cx - headR * 0.82, headCY - headR * 0.52);
        ctx.lineTo(cx + headR * 0.82, headCY - headR * 0.52); ctx.stroke();
      } else if (o === 'player') {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 ' + Math.round(bodyH * 0.17) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('10', cx, shoulderY + bodyH * 0.15);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(cx - shoulderW, shoulderY + bodyH * 0.02, shoulderW * 2, bodyH * 0.028);
        /* shorts */
        ctx.fillStyle = '#1e293b';
        poly(ctx, [[cx - bodyH * 0.16, hipY - bodyH * 0.01], [cx + bodyH * 0.16, hipY - bodyH * 0.01],
          [cx + bodyH * 0.17, hipY + bodyH * 0.17], [cx + bodyH * 0.03, hipY + bodyH * 0.17],
          [cx, hipY + bodyH * 0.06], [cx - bodyH * 0.03, hipY + bodyH * 0.17],
          [cx - bodyH * 0.17, hipY + bodyH * 0.17]], '#1e293b');
      } else if (o === 'patient') {
        ctx.strokeStyle = 'rgba(37,99,235,0.55)'; ctx.lineWidth = bodyH * 0.016;
        for (var psi = -2; psi <= 2; psi++) {
          ctx.beginPath();
          ctx.moveTo(cx + psi * bodyH * 0.06, shoulderY + bodyH * 0.02);
          ctx.lineTo(cx + psi * bodyH * 0.065, hipY + bodyH * 0.02);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        rr(ctx, cx + bodyH * 0.05, shoulderY + bodyH * 0.08, bodyH * 0.09, bodyH * 0.055, 3);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx + bodyH * 0.088, shoulderY + bodyH * 0.088, bodyH * 0.014, bodyH * 0.04);
        ctx.fillRect(cx + bodyH * 0.068, shoulderY + bodyH * 0.1, bodyH * 0.055, bodyH * 0.014);
      } else if (o === 'nurse') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - bodyH * 0.016, shoulderY + bodyH * 0.07, bodyH * 0.032, bodyH * 0.1);
        ctx.fillRect(cx - bodyH * 0.05, shoulderY + bodyH * 0.104, bodyH * 0.1, bodyH * 0.032);
      } else if (o === 'pilot') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - shoulderW - bodyH * 0.01, shoulderY - bodyH * 0.012, bodyH * 0.09, bodyH * 0.032);
        ctx.fillRect(cx + shoulderW - bodyH * 0.08, shoulderY - bodyH * 0.012, bodyH * 0.09, bodyH * 0.032);
        ellipse(ctx, cx - bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.055, bodyH * 0.02, '#facc15');
        ellipse(ctx, cx + bodyH * 0.07, shoulderY + bodyH * 0.13, bodyH * 0.055, bodyH * 0.02, '#facc15');
        circle(ctx, cx, shoulderY + bodyH * 0.13, bodyH * 0.026, '#b45309');
        ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = bodyH * 0.018;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.03);
        ctx.lineTo(cx, hipY + bodyH * 0.02); ctx.stroke();
      } else if (o === 'firefighter') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - shoulderW, shoulderY + bodyH * 0.13, shoulderW * 2, bodyH * 0.04);
        ctx.fillRect(cx - shoulderW, hipY - bodyH * 0.04, shoulderW * 2, bodyH * 0.04);
        ctx.fillStyle = '#c0c0c0';
        ctx.fillRect(cx - shoulderW, shoulderY + bodyH * 0.145, shoulderW * 2, bodyH * 0.012);
        ctx.fillRect(cx - shoulderW, hipY - bodyH * 0.025, shoulderW * 2, bodyH * 0.012);
      } else if (o === 'traffic-police' || o === 'police') {
        if (o === 'traffic-police') {
          ctx.fillStyle = 'rgba(163,230,53,0.92)';
          poly(ctx, [[cx - shoulderW * 0.85, shoulderY + bodyH * 0.02],
            [cx + shoulderW * 0.85, shoulderY + bodyH * 0.02],
            [cx + bodyH * 0.15, hipY + bodyH * 0.02], [cx - bodyH * 0.15, hipY + bodyH * 0.02]],
            'rgba(163,230,53,0.92)');
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(cx - bodyH * 0.15, shoulderY + bodyH * 0.14, bodyH * 0.3, bodyH * 0.035);
        }
        circle(ctx, cx + bodyH * 0.09, shoulderY + bodyH * 0.09, bodyH * 0.032, '#facc15');
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - bodyH * 0.15, hipY - bodyH * 0.015, bodyH * 0.3, bodyH * 0.04);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - bodyH * 0.03, hipY - bodyH * 0.012, bodyH * 0.06, bodyH * 0.034);
      } else if (o === 'freedom-fighter') {
        /* small flag badge on chest */
        ctx.fillStyle = '#006a4e';
        rr(ctx, cx + bodyH * 0.05, shoulderY + bodyH * 0.07, bodyH * 0.1, bodyH * 0.065, 3);
        ctx.fill();
        circle(ctx, cx + bodyH * 0.098, shoulderY + bodyH * 0.102, bodyH * 0.021, '#f42a41');
      } else if (o === 'wizard') {
        ctx.fillStyle = '#fde047';
        [[-0.09, 0.1], [0.08, 0.18], [-0.04, 0.26], [0.1, 0.05]].forEach(function (st) {
          var sx5 = cx + st[0] * bodyH, sy5 = shoulderY + st[1] * bodyH;
          poly(ctx, [[sx5, sy5 - bodyH * 0.03], [sx5 + bodyH * 0.012, sy5 - bodyH * 0.008],
            [sx5 + bodyH * 0.034, sy5], [sx5 + bodyH * 0.012, sy5 + bodyH * 0.008],
            [sx5, sy5 + bodyH * 0.03], [sx5 - bodyH * 0.012, sy5 + bodyH * 0.008],
            [sx5 - bodyH * 0.034, sy5], [sx5 - bodyH * 0.012, sy5 - bodyH * 0.008]], '#fde047');
        });
      } else if (o === 'detective') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - bodyH * 0.16, hipY + bodyH * 0.08, bodyH * 0.32, bodyH * 0.04);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - bodyH * 0.03, hipY + bodyH * 0.083, bodyH * 0.06, bodyH * 0.034);
      } else if (o === 'abaya') {
        /* embroidered front trim + cuffs line */
        ctx.strokeStyle = lightC; ctx.lineWidth = bodyH * 0.016;
        ctx.beginPath(); ctx.moveTo(cx, shoulderY + bodyH * 0.02);
        ctx.lineTo(cx, feetY - bodyH * 0.09); ctx.stroke();
        ctx.fillStyle = lightC;
        for (var abi = 0; abi < 5; abi++)
          circle(ctx, cx, shoulderY + bodyH * (0.08 + abi * 0.11), bodyH * 0.014, lightC);
      } else if (o === 'kurti') {
        ctx.strokeStyle = lightC; ctx.lineWidth = bodyH * 0.018;
        ctx.beginPath(); ctx.arc(cx, shoulderY + bodyH * 0.02, bodyH * 0.07,
          Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
        for (var kui = -2; kui <= 2; kui++)
          circle(ctx, cx + kui * bodyH * 0.055, hipY + bodyH * 0.17, bodyH * 0.016, lightC);
      } else if (o === 'blazer-pants') {
        poly(ctx, [[cx - bodyH * 0.09, shoulderY], [cx, shoulderY + bodyH * 0.16],
          [cx - bodyH * 0.14, shoulderY + bodyH * 0.02]], darkC);
        poly(ctx, [[cx + bodyH * 0.09, shoulderY], [cx, shoulderY + bodyH * 0.16],
          [cx + bodyH * 0.14, shoulderY + bodyH * 0.02]], darkC);
        poly(ctx, [[cx - bodyH * 0.045, shoulderY + bodyH * 0.01], [cx + bodyH * 0.045, shoulderY + bodyH * 0.01],
          [cx, shoulderY + bodyH * 0.15]], '#f8fafc');
        poly(ctx, [[cx - bodyH * 0.02, shoulderY + bodyH * 0.02], [cx + bodyH * 0.02, shoulderY + bodyH * 0.02],
          [cx + bodyH * 0.028, hipY - bodyH * 0.03], [cx, hipY + bodyH * 0.02],
          [cx - bodyH * 0.028, hipY - bodyH * 0.03]], lightC);
        circle(ctx, cx + bodyH * 0.1, shoulderY + bodyH * 0.2, bodyH * 0.016, '#facc15');
      } else if (o === 'hoodie-pants') {
        /* hood behind neck + kangaroo pocket + drawstrings */
        ctx.beginPath();
        ctx.arc(cx, shoulderY + bodyH * 0.01, bodyH * 0.13, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = darkC; ctx.fill();
        poly(ctx, [[cx - bodyH * 0.11, hipY - bodyH * 0.1], [cx + bodyH * 0.11, hipY - bodyH * 0.1],
          [cx + bodyH * 0.085, hipY + bodyH * 0.02], [cx - bodyH * 0.085, hipY + bodyH * 0.02]], darkC);
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = bodyH * 0.014; ctx.lineCap = 'round';
        [-1, 1].forEach(function (sd) {
          ctx.beginPath(); ctx.moveTo(cx + sd * bodyH * 0.035, shoulderY + bodyH * 0.05);
          ctx.lineTo(cx + sd * bodyH * 0.05, shoulderY + bodyH * 0.16); ctx.stroke();
          circle(ctx, cx + sd * bodyH * 0.05, shoulderY + bodyH * 0.17, bodyH * 0.013, '#f8fafc');
        });
      } else if (o === 'sweater-pants') {
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = bodyH * 0.012;
        for (var swi = 0; swi < 4; swi++) {
          ctx.beginPath();
          ctx.moveTo(cx - shoulderW * 0.92, shoulderY + bodyH * (0.07 + swi * 0.07));
          ctx.lineTo(cx + shoulderW * 0.92, shoulderY + bodyH * (0.07 + swi * 0.07));
          ctx.stroke();
        }
        ctx.fillStyle = darkC;
        ctx.fillRect(cx - bodyH * 0.15, hipY - bodyH * 0.015, bodyH * 0.3, bodyH * 0.04);
        ctx.beginPath(); ctx.arc(cx, shoulderY, bodyH * 0.075, 0, Math.PI);
        ctx.fillStyle = darkC; ctx.fill();
      } else if (o === 'chef') {
        /* apron + double-breasted buttons + neckerchief */
        poly(ctx, [[cx - bodyH * 0.12, hipY - bodyH * 0.16], [cx + bodyH * 0.12, hipY - bodyH * 0.16],
          [cx + bodyH * 0.14, hipY + bodyH * 0.05], [cx - bodyH * 0.14, hipY + bodyH * 0.05]], '#e2e8f0');
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = bodyH * 0.01;
        rr(ctx, cx - bodyH * 0.06, hipY - bodyH * 0.08, bodyH * 0.12, bodyH * 0.09, 3); ctx.stroke();
        [-1, 1].forEach(function (sd) {
          for (var cbi = 0; cbi < 3; cbi++)
            circle(ctx, cx + sd * bodyH * 0.055, shoulderY + bodyH * (0.07 + cbi * 0.07),
              bodyH * 0.014, '#334155');
        });
        poly(ctx, [[cx - bodyH * 0.07, shoulderY], [cx + bodyH * 0.07, shoulderY],
          [cx, shoulderY + bodyH * 0.09]], '#dc2626');
      } else if (o === 'shopkeeper') {
        poly(ctx, [[cx - bodyH * 0.13, shoulderY + bodyH * 0.06], [cx + bodyH * 0.13, shoulderY + bodyH * 0.06],
          [cx + bodyH * 0.15, hipY + bodyH * 0.04], [cx - bodyH * 0.15, hipY + bodyH * 0.04]], '#fef3c7');
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.13, shoulderY + bodyH * 0.06);
        ctx.lineTo(cx - bodyH * 0.05, shoulderY - bodyH * 0.01);
        ctx.moveTo(cx + bodyH * 0.13, shoulderY + bodyH * 0.06);
        ctx.lineTo(cx + bodyH * 0.05, shoulderY - bodyH * 0.01); ctx.stroke();
        rr(ctx, cx - bodyH * 0.07, hipY - bodyH * 0.1, bodyH * 0.14, bodyH * 0.1, 3);
        ctx.strokeStyle = '#d97706'; ctx.stroke();
        circle(ctx, cx, hipY - bodyH * 0.05, bodyH * 0.022, '#f59e0b');
      } else if (o === 'raincoat') {
        ctx.fillStyle = darkC;
        ctx.fillRect(cx - bodyH * 0.185, hipY - bodyH * 0.02, bodyH * 0.37, bodyH * 0.045);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - bodyH * 0.03, hipY - bodyH * 0.015, bodyH * 0.06, bodyH * 0.035);
        ctx.beginPath(); ctx.arc(cx, shoulderY, bodyH * 0.12, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = darkC; ctx.fill();
        for (var rbi = 0; rbi < 3; rbi++)
          circle(ctx, cx, shoulderY + bodyH * (0.06 + rbi * 0.08), bodyH * 0.015, '#f8fafc');
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.1, shoulderY + bodyH * 0.04);
        ctx.lineTo(cx - bodyH * 0.13, hipY + bodyH * 0.16); ctx.stroke();
      } else if (o === 'gachi') {
        /* earthen pot of date juice at waist */
        ellipse(ctx, cx + bodyH * 0.2, hipY + bodyH * 0.1, bodyH * 0.07, bodyH * 0.085, '#92400e');
        ellipse(ctx, cx + bodyH * 0.2, hipY + bodyH * 0.03, bodyH * 0.045, bodyH * 0.02, '#fef3c7');
      }
    })();

    /* ===== Phase 40 torso polish: gradient shading, AO under chin,
       clothing folds, hem stitching and pattern (plain/stripe/check/
       dots/border) clipped to the garment silhouette. ===== */
    (function () {
      var botY = ['hijab', 'burqa', 'burqa-niqab', 'sari', 'kone-lal-shari',
        'queen', 'nurse', 'abaya', 'gown', 'party-dress', 'skirt-top',
        'sari-modern', 'village-sari', 'village-burqa', 'village-old-woman',
        'madrasa-girl'].indexOf(ch.outfit) >= 0 ? feetY - bodyH * 0.03
        : ['lungi-shirt', 'lungi-genji', 'fisherman', 'rickshaw-puller',
           'boatman', 'tea-stall', 'village-old-man', 'farmer', 'rakhal',
           'gachi'].indexOf(ch.outfit) >= 0 ? hipY + bodyH * 0.27
        : longGarment ? hipY + bodyH * 0.2
        : ['frock', 'princess', 'fairy'].indexOf(ch.outfit) >= 0 ? hipY + bodyH * 0.16
        : ['salwar-kameez', 'kurti', 'salwar-modern', 'village-salwar']
            .indexOf(ch.outfit) >= 0 ? hipY + bodyH * 0.24
        : ch.outfit === 'baby-romper' ? hipY + bodyH * 0.17
        : hipY + bodyH * 0.05;
      var botW = bodyH * (['hijab', 'burqa', 'burqa-niqab', 'nurse', 'abaya',
          'madrasa-girl', 'village-burqa', 'skirt-top']
          .indexOf(ch.outfit) >= 0 ? 0.21
        : ['sari', 'kone-lal-shari', 'queen', 'sari-modern', 'village-sari',
           'village-old-woman'].indexOf(ch.outfit) >= 0 ? 0.2
        : ['frock', 'princess', 'fairy', 'gown', 'party-dress'].indexOf(ch.outfit) >= 0 ? 0.23
        : ['salwar-kameez', 'kurti', 'salwar-modern', 'village-salwar']
            .indexOf(ch.outfit) >= 0 ? 0.19
        : ['doctor-coat', 'detective', 'wizard'].indexOf(ch.outfit) >= 0 ? 0.17
        : longGarment ? 0.185 : 0.16);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - shoulderW, shoulderY - bodyH * 0.01);
      ctx.lineTo(cx + shoulderW, shoulderY - bodyH * 0.01);
      ctx.lineTo(cx + botW, botY);
      ctx.lineTo(cx - botW, botY);
      ctx.closePath(); ctx.clip();
      var sm = styleShadeMul();
      var grad = ctx.createLinearGradient(cx - botW, 0, cx + botW, 0);
      grad.addColorStop(0, 'rgba(255,255,255,' + (0.14 * sm) + ')');
      grad.addColorStop(0.38, 'rgba(255,255,255,0)');
      grad.addColorStop(0.72, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(20,12,6,' + (0.18 * sm) + ')');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - botW, shoulderY - bodyH * 0.02, botW * 2, botY - shoulderY + bodyH * 0.04);
      /* Phase 41 fabric sheen: soft diagonal light band */
      var sheen41 = ctx.createLinearGradient(cx - botW, shoulderY, cx + botW * 0.4, botY);
      sheen41.addColorStop(0, 'rgba(255,255,255,' + (0.1 * sm) + ')');
      sheen41.addColorStop(0.45, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen41;
      ctx.fillRect(cx - botW, shoulderY - bodyH * 0.02, botW * 2, botY - shoulderY + bodyH * 0.04);
      /* hem shadow */
      var hem41 = ctx.createLinearGradient(0, botY - bodyH * 0.07, 0, botY);
      hem41.addColorStop(0, 'rgba(20,12,6,0)');
      hem41.addColorStop(1, 'rgba(20,12,6,' + (0.14 * sm) + ')');
      ctx.fillStyle = hem41;
      ctx.fillRect(cx - botW, botY - bodyH * 0.07, botW * 2, bodyH * 0.07);
      /* ambient occlusion under the chin / collar */
      var ao = ctx.createLinearGradient(0, shoulderY, 0, shoulderY + bodyH * 0.14);
      ao.addColorStop(0, 'rgba(20,12,6,' + (0.22 * sm) + ')');
      ao.addColorStop(1, 'rgba(20,12,6,0)');
      ctx.fillStyle = ao;
      ctx.fillRect(cx - botW, shoulderY, botW * 2, bodyH * 0.14);
      /* pattern */
      var pat = ch.pattern || 'plain';
      if (pat !== 'plain') {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = lightC; ctx.strokeStyle = lightC;
        if (pat === 'stripe' || pat === 'check') {
          for (var py = shoulderY + bodyH * 0.05; py < botY; py += bodyH * 0.075)
            ctx.fillRect(cx - botW, py, botW * 2, bodyH * 0.026);
        }
        if (pat === 'check') {
          for (var px = cx - botW + bodyH * 0.04; px < cx + botW; px += bodyH * 0.075)
            ctx.fillRect(px, shoulderY, bodyH * 0.026, botY - shoulderY);
        }
        if (pat === 'dots') {
          for (var dy = 0; dy < 7; dy++) for (var dx = -2; dx <= 2; dx++)
            circle(ctx, cx + dx * bodyH * 0.085 + (dy % 2) * bodyH * 0.04,
              shoulderY + bodyH * (0.07 + dy * 0.085), bodyH * 0.018, lightC);
        }
        if (pat === 'border') {
          ctx.fillRect(cx - botW, botY - bodyH * 0.055, botW * 2, bodyH * 0.04);
          ctx.fillRect(cx - botW, shoulderY + bodyH * 0.015, botW * 2, bodyH * 0.028);
          for (var bx3 = -3; bx3 <= 3; bx3++)
            circle(ctx, cx + bx3 * bodyH * 0.055, botY - bodyH * 0.035, bodyH * 0.013, '#facc15');
        }
        ctx.globalAlpha = 1;
      }
      /* folds: soft curved shade + neighbouring highlight */
      ctx.lineCap = 'round';
      [-0.11, -0.04, 0.045, 0.115].forEach(function (off, fi) {
        var sway = Math.sin(t * 1.6 + cx + fi) * bodyH * 0.004;
        ctx.strokeStyle = 'rgba(20,12,6,' + (0.055 * sm) + ')';
        ctx.lineWidth = bodyH * 0.02;
        ctx.beginPath();
        ctx.moveTo(cx + off * bodyH, shoulderY + bodyH * 0.1);
        ctx.quadraticCurveTo(cx + off * bodyH * 1.25 + sway, (shoulderY + botY) / 2,
          cx + off * bodyH * 1.45, botY - bodyH * 0.03);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.07 * sm) + ')';
        ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath();
        ctx.moveTo(cx + off * bodyH + bodyH * 0.018, shoulderY + bodyH * 0.1);
        ctx.quadraticCurveTo(cx + off * bodyH * 1.25 + bodyH * 0.02 + sway,
          (shoulderY + botY) / 2, cx + off * bodyH * 1.45 + bodyH * 0.02, botY - bodyH * 0.03);
        ctx.stroke();
      });
      /* hem stitching */
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 * sm) + ')';
      ctx.lineWidth = Math.max(1.2, bodyH * 0.007);
      ctx.setLineDash([bodyH * 0.02, bodyH * 0.016]);
      ctx.beginPath();
      ctx.moveTo(cx - botW * 0.94, botY - bodyH * 0.022);
      ctx.lineTo(cx + botW * 0.94, botY - bodyH * 0.022);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    })();

    /* Phase 35 accessory: shoulder bag (strap over torso, bag at hip) */
    if (ch.accessories && ch.accessories.bag) {
      ctx.strokeStyle = shade(main, 0.55); ctx.lineWidth = bodyH * 0.03;
      ctx.beginPath();
      ctx.moveTo(cx - dir * shoulderW * 0.8, shoulderY + bodyH * 0.02);
      ctx.lineTo(cx + dir * bodyH * 0.2, hipY + bodyH * 0.1);
      ctx.stroke();
      rr(ctx, cx + dir * bodyH * 0.14 - bodyH * 0.085, hipY + bodyH * 0.08,
        bodyH * 0.17, bodyH * 0.15, bodyH * 0.03);
      ctx.fillStyle = ch.color2 || '#92400e'; ctx.fill();
      ctx.fillStyle = shade(ch.color2 || '#92400e', 0.75);
      ctx.fillRect(cx + dir * bodyH * 0.14 - bodyH * 0.085, hipY + bodyH * 0.08,
        bodyH * 0.17, bodyH * 0.05);
      circle(ctx, cx + dir * bodyH * 0.14, hipY + bodyH * 0.15, bodyH * 0.018, '#facc15');
    }

    /* arms (sleeves + hands) — action driven (Phase 35) */
    var sleeve = ch.outfit === 'school-uniform' && !oc40.top ? '#f8fafc'
      : (ch.outfit === 'doctor-coat' || ch.outfit === 'chef') && !oc40.top ? '#f8fafc'
      : ch.outfit === 'burqa' || ch.outfit === 'burqa-niqab' || ch.outfit === 'village-burqa' ? shade(main, 0.6)
      : ['sari', 'kone-lal-shari', 'queen', 'sari-modern', 'village-sari',
         'village-old-woman'].indexOf(ch.outfit) >= 0 ? darkC
      : ['lungi-genji', 'fisherman', 'genji-halfpant'].indexOf(ch.outfit) >= 0 ? skin
      : ch.outfit === 'imam' && !oc40.top ? '#f8fafc'
      : (ch.outfit === 'office-formal' || ch.outfit === 'school-modern') && !oc40.top ? '#e0f2fe'
      : ch.outfit === 'village-old-man' && !oc40.top ? '#e8dcc3'
      : ch.outfit === 'madrasa-girl' ? shade(main, 0.85)
      : main;
    var armW = bodyH * 0.068;
    function arm(side, angle, bend) {
      var sx = cx + side * shoulderW * 0.92, sy = shoulderY + bodyH * 0.03;
      var armMul41 = ag41 ? ag41.armMul : 1;
      var upper = bodyH * 0.17 * armMul41, fore = bodyH * 0.155 * armMul41;
      var ex = sx + Math.sin(angle) * upper, ey = sy + Math.cos(angle) * upper;
      var hx = ex + Math.sin(angle + bend) * fore, hy = ey + Math.cos(angle + bend) * fore;
      limb(sx, sy, ex, ey, armW, sleeve);
      limb(ex, ey, hx, hy, armW * 0.82, (['hijab', 'burqa', 'burqa-niqab', 'salwar-kameez',
        'doctor-coat', 'panjabi-topi', 'panjabi', 'nurse', 'surgeon', 'king', 'queen',
        'bor-pagri', 'kone-lal-shari', 'muazzin', 'hafez', 'detective', 'wizard',
        'pilot', 'firefighter', 'traffic-police', 'police', 'patient',
        'abaya', 'kurti', 'blazer-pants', 'hoodie-pants', 'sweater-pants',
        'raincoat', 'shopkeeper',
        /* Phase 41 long sleeves */
        'shirt-jeans', 'suit-tie', 'jacket-pants', 'office-formal',
        'salwar-modern', 'sari-modern', 'gown', 'office-woman', 'party-dress',
        'lungi-shirt', 'rickshaw-puller', 'boatman', 'tea-stall', 'imam',
        'madrasa-boy', 'madrasa-girl', 'village-sari', 'village-salwar',
        'village-burqa', 'village-old-man', 'village-old-woman', 'school-modern']
        .indexOf(ch.outfit) >= 0) ? sleeve : skin);
      /* Phase 40 hand: cuff, palm and finger-ish capsules along the
         forearm direction (thumb on the inner side). */
      var fa = angle + bend;
      var fdx = Math.sin(fa), fdy = Math.cos(fa);
      ctx.strokeStyle = shade(sleeve === skin ? main : sleeve, 0.78);
      ctx.lineWidth = armW * 0.92; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - fdx * bodyH * 0.045, hy - fdy * bodyH * 0.045);
      ctx.lineTo(hx - fdx * bodyH * 0.012, hy - fdy * bodyH * 0.012);
      ctx.stroke();
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(Math.atan2(fdy, fdx));
      ellipse(ctx, bodyH * 0.012, 0, bodyH * 0.042, bodyH * 0.034, skin);
      ellipse(ctx, bodyH * 0.004, -bodyH * 0.012, bodyH * 0.03, bodyH * 0.02, shade(skin, 1.1));
      ctx.strokeStyle = skin; ctx.lineCap = 'round';
      [-0.024, -0.008, 0.008, 0.024].forEach(function (off, fi) {
        ctx.lineWidth = bodyH * 0.0135;
        ctx.beginPath();
        ctx.moveTo(bodyH * 0.038, off * bodyH);
        ctx.lineTo(bodyH * (0.072 - Math.abs(fi - 1.5) * 0.006), off * bodyH * 1.25);
        ctx.stroke();
      });
      /* thumb */
      ctx.lineWidth = bodyH * 0.015;
      ctx.beginPath();
      ctx.moveTo(bodyH * 0.01, side * bodyH * 0.03);
      ctx.lineTo(bodyH * 0.045, side * bodyH * 0.052);
      ctx.stroke();
      ctx.restore();
      return { x: hx, y: hy };
    }
    var idle = Math.sin(t * 1.6 + cx) * 0.05;
    var handL, handR;
    if (action === 'arms-up') { /* Phase 43 */
      var upOsc43 = Math.sin(t * 5.2) * 0.09;
      handL = arm(-1, -2.5 + upOsc43, 0.12);
      handR = arm(1, 2.5 - upOsc43, -0.12);
    } else if (action === 'wave') {
      handL = arm(-dir, -0.28 + idle, -0.15);
      var waveA = dir * (2.55 + Math.sin(t * 6) * 0.35);
      handR = arm(dir, waveA, dir * 0.25);
      if (dir < 0) { var tmpH = handL; handL = handR; handR = tmpH; }
    } else if (action === 'point') {
      handL = arm(-dir, -0.3 + idle, -0.2);
      handR = arm(dir, dir * 1.5, 0);
      if (dir < 0) { var tmpH2 = handL; handL = handR; handR = tmpH2; }
    } else if (action === 'talk') {
      /* alternating hand gestures while speaking */
      var gest = Math.sin(t * 3.4 + cx * 0.01);
      handL = arm(-1, -0.35 + gest * 0.18, 2.85 + gest * 0.35);
      handR = arm(1, 0.35 - gest * 0.18, -2.85 - gest * 0.35);
    } else if (laughing) {
      var shake = Math.sin(t * 14) * 0.13;
      handL = arm(-1, -2.3 + shake, -0.55);
      handR = arm(1, 2.3 - shake, 0.55);
    } else if (running) {
      handL = arm(-1, -0.45 - walkSwing * 0.85, -1.15);
      handR = arm(1, 0.45 + walkSwing * 0.85, 1.15);
      /* speed lines behind the runner */
      ctx.strokeStyle = 'rgba(100,116,139,0.55)'; ctx.lineWidth = bodyH * 0.014;
      for (var sli = 0; sli < 3; sli++) {
        var sly = shoulderY + bodyH * (0.05 + sli * 0.14);
        ctx.beginPath();
        ctx.moveTo(cx - dir * bodyH * (0.3 + 0.06 * Math.sin(t * 11 + sli)), sly);
        ctx.lineTo(cx - dir * bodyH * 0.52, sly);
        ctx.stroke();
      }
    } else if (walking) {
      if (ws === 'hopping') {
        var hopFlap = Math.sin(t * walkFreq) * 0.5;
        handL = arm(-1, -0.95 + hopFlap, -0.3);
        handR = arm(1, 0.95 - hopFlap, 0.3);
      } else if (ws === 'sneaky') {
        /* tiptoe arms tucked, fingers wiggle */
        var snk = Math.sin(t * walkFreq * 2) * 0.16;
        handL = arm(-1, -0.55 + snk, -1.7);
        handR = arm(1, 0.55 - snk, 1.7);
      } else if (ws === 'proud') {
        handL = arm(-1, -0.5 - walkSwing * 0.75, -0.15);
        handR = arm(1, 0.5 + walkSwing * 0.75, 0.15);
      } else if (ws === 'with-stick') {
        handL = arm(-1, -0.25 - walkSwing * 0.5, -0.35);
        handR = arm(1, 0.42, 0.18);
      } else {
        handL = arm(-1, -0.25 - walkSwing * 0.6, -0.35);
        handR = arm(1, 0.25 + walkSwing * 0.6, 0.35);
      }
    } else if (action === 'dua') {
      /* both palms raised together in front of chest */
      var duaBob = Math.sin(t * 1.8) * 0.05;
      handL = arm(-1, -0.42 + duaBob, 2.95);
      handR = arm(1, 0.42 - duaBob, -2.95);
      ellipse(ctx, cx, shoulderY + bodyH * 0.24, bodyH * 0.055, bodyH * 0.075, skin);
    } else if (action === 'pranam' || action === 'namaskar') {
      /* palms together; pranam bows deeper (head handled by stoop offset) */
      handL = arm(-1, -0.3, 3.05);
      handR = arm(1, 0.3, -3.05);
      ellipse(ctx, cx, shoulderY + bodyH * 0.17, bodyH * 0.035, bodyH * 0.085, skin);
    } else if (action === 'phone') {
      handL = arm(-dir, -0.28 + idle, -0.2);
      handR = arm(dir, dir * 2.5, dir * 0.55);
      if (dir < 0) { var tmpP = handL; handL = handR; handR = tmpP; }
      /* phone at ear */
      ctx.save();
      ctx.translate(cx + dir * headR * 1.02, headCY + headR * 0.18);
      ctx.rotate(dir * 0.22);
      ctx.fillStyle = '#1e293b';
      rr(ctx, -bodyH * 0.032, -bodyH * 0.085, bodyH * 0.064, bodyH * 0.17, bodyH * 0.016);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      rr(ctx, -bodyH * 0.024, -bodyH * 0.07, bodyH * 0.048, bodyH * 0.125, bodyH * 0.01);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(13,148,136,0.75)'; ctx.lineWidth = bodyH * 0.012;
      for (var pwi2 = 0; pwi2 < 2; pwi2++) {
        var pwf = ((t * 0.9 + pwi2 * 0.5) % 1);
        ctx.globalAlpha = 1 - pwf;
        ctx.beginPath();
        ctx.arc(cx + dir * headR * 1.1, headCY, headR * (0.5 + pwf * 0.7),
          dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (action === 'give' || action === 'take') {
      handL = arm(-dir, -0.3 + idle, -0.25);
      var reach = action === 'give' ? 1.45 : 1.25;
      handR = arm(dir, dir * reach, dir * (action === 'give' ? 0.05 : -0.3));
      if (dir < 0) { var tmpG = handL; handL = handR; handR = tmpG; }
    } else if (action === 'fishing') {
      handL = arm(-1, -0.85, -0.55);
      handR = arm(1, 0.95, 0.35);
      /* rod held forward, line + float ahead */
      var rodBaseX = cx + dir * bodyH * 0.12, rodBaseY = shoulderY + bodyH * 0.34;
      var rodTipX = cx + dir * bodyH * 1.05, rodTipY = shoulderY - bodyH * 0.34;
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.02; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(rodBaseX, rodBaseY);
      ctx.quadraticCurveTo(cx + dir * bodyH * 0.62, shoulderY - bodyH * 0.22, rodTipX, rodTipY);
      ctx.stroke();
      circle(ctx, rodBaseX + dir * bodyH * 0.06, rodBaseY + bodyH * 0.045, bodyH * 0.038, '#475569');
      ctx.strokeStyle = 'rgba(51,65,85,0.85)'; ctx.lineWidth = bodyH * 0.008;
      ctx.beginPath(); ctx.moveTo(rodTipX, rodTipY);
      ctx.lineTo(rodTipX, groundY + H * 0.09); ctx.stroke();
      var fBob = Math.sin(t * 3.2 + cx) * bodyH * 0.012;
      circle(ctx, rodTipX, groundY + H * 0.095 + fBob, bodyH * 0.032, '#dc2626');
      circle(ctx, rodTipX, groundY + H * 0.095 - bodyH * 0.02 + fBob, bodyH * 0.021, '#ffffff');
      ctx.strokeStyle = 'rgba(56,189,248,0.85)'; ctx.lineWidth = bodyH * 0.01;
      for (var fri = 0; fri < 2; fri++) {
        var frf = ((t * 0.5 + fri * 0.5) % 1);
        ctx.globalAlpha = 1 - frf;
        ctx.beginPath();
        ctx.ellipse(rodTipX, groundY + H * 0.105, bodyH * (0.06 + frf * 0.16),
          bodyH * (0.018 + frf * 0.04), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (sitting) {
      handL = arm(-1, -0.5 + idle, 1.15);
      handR = arm(1, 0.5 - idle, -1.15);
    } else {
      handL = arm(-1, -0.26 + idle, -0.18);
      handR = arm(1, 0.26 - idle, 0.18);
    }
    /* Phase 35 accessories on the hands: watch (left wrist), tasbih (right) */
    if (ch.accessories && ch.accessories.watch && handL) {
      circle(ctx, handL.x, handL.y - bodyH * 0.045, bodyH * 0.04, '#334155');
      circle(ctx, handL.x, handL.y - bodyH * 0.045, bodyH * 0.028, '#f8fafc');
      ctx.strokeStyle = '#334155'; ctx.lineWidth = bodyH * 0.008;
      ctx.beginPath();
      ctx.moveTo(handL.x, handL.y - bodyH * 0.045);
      ctx.lineTo(handL.x, handL.y - bodyH * 0.065);
      ctx.moveTo(handL.x, handL.y - bodyH * 0.045);
      ctx.lineTo(handL.x + bodyH * 0.016, handL.y - bodyH * 0.04);
      ctx.stroke();
    }
    if (ch.accessories && ch.accessories.tasbih && handR) {
      var tbX = handR.x, tbY = handR.y + bodyH * 0.085;
      for (var tbi = 0; tbi < 14; tbi++) {
        var ta = (tbi / 14) * Math.PI * 2;
        circle(ctx, tbX + Math.sin(ta) * bodyH * 0.045,
          tbY + Math.cos(ta) * bodyH * 0.07, bodyH * 0.014, '#7c2d12');
      }
      ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = bodyH * 0.01;
      ctx.beginPath();
      ctx.moveTo(tbX, tbY + bodyH * 0.07);
      ctx.lineTo(tbX, tbY + bodyH * 0.13);
      ctx.stroke();
      circle(ctx, tbX, tbY + bodyH * 0.145, bodyH * 0.02, '#b45309');
    }

    /* Phase 40 accessories: necklace, bracelet, scarf */
    if (ch.accessories && ch.accessories.necklace) {
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = bodyH * 0.013; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, shoulderY + bodyH * 0.015, bodyH * 0.085, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
      circle(ctx, cx, shoulderY + bodyH * 0.105, bodyH * 0.026, '#facc15');
      circle(ctx, cx, shoulderY + bodyH * 0.105, bodyH * 0.014, '#dc2626');
      sparkle41(ctx, cx + bodyH * 0.024, shoulderY + bodyH * 0.082, bodyH * 0.022);
    }
    if (ch.accessories && ch.accessories.bracelet && handR) {
      ['#facc15', '#f59e0b'].forEach(function (c, i) {
        ctx.strokeStyle = c; ctx.lineWidth = bodyH * 0.014;
        ctx.beginPath();
        ctx.arc(handR.x, handR.y - bodyH * (0.04 + i * 0.026), bodyH * 0.04, 0, Math.PI * 2);
        ctx.stroke();
      });
    }
    if (ch.accessories && ch.accessories.scarf) {
      var scarfCol = oc40.accent || ch.color2 || '#db2777';
      ctx.fillStyle = scarfCol;
      rr(ctx, cx - bodyH * 0.11, shoulderY - bodyH * 0.015, bodyH * 0.22, bodyH * 0.055,
        bodyH * 0.026); ctx.fill();
      poly(ctx, [[cx + dir * bodyH * 0.04, shoulderY + bodyH * 0.03],
        [cx + dir * bodyH * 0.13, shoulderY + bodyH * 0.03],
        [cx + dir * bodyH * 0.15, shoulderY + bodyH * 0.24],
        [cx + dir * bodyH * 0.05, shoulderY + bodyH * 0.22]], shade(scarfCol, 0.85));
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx + dir * bodyH * 0.05, shoulderY + bodyH * 0.2, bodyH * 0.1, bodyH * 0.02);
    }

    /* Phase 36: role bags (only when bagType set), bangles, hand item */
    (function () {
      var bagType = ch.accessories && ch.accessories.bagType;
      if (bagType === 'school') {
        ctx.fillStyle = '#2563eb';
        rr(ctx, cx - bodyH * 0.27, shoulderY + bodyH * 0.02, bodyH * 0.1, bodyH * 0.3, bodyH * 0.04); ctx.fill();
        rr(ctx, cx + bodyH * 0.17, shoulderY + bodyH * 0.02, bodyH * 0.1, bodyH * 0.3, bodyH * 0.04); ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx - bodyH * 0.27, shoulderY + bodyH * 0.14, bodyH * 0.1, bodyH * 0.05);
        ctx.fillRect(cx + bodyH * 0.17, shoulderY + bodyH * 0.14, bodyH * 0.1, bodyH * 0.05);
        ctx.strokeStyle = '#1e40af'; ctx.lineWidth = bodyH * 0.035;
        ctx.beginPath(); ctx.moveTo(cx - bodyH * 0.14, shoulderY + bodyH * 0.01);
        ctx.lineTo(cx - bodyH * 0.1, hipY + bodyH * 0.04); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + bodyH * 0.14, shoulderY + bodyH * 0.01);
        ctx.lineTo(cx + bodyH * 0.1, hipY + bodyH * 0.04); ctx.stroke();
      } else if (bagType === 'college') {
        ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = bodyH * 0.03;
        ctx.beginPath();
        ctx.moveTo(cx - dir * shoulderW * 0.8, shoulderY + bodyH * 0.02);
        ctx.lineTo(cx + dir * bodyH * 0.21, hipY + bodyH * 0.12);
        ctx.stroke();
        rr(ctx, cx + dir * bodyH * 0.15 - bodyH * 0.1, hipY + bodyH * 0.1,
          bodyH * 0.2, bodyH * 0.17, bodyH * 0.035);
        ctx.fillStyle = '#0d9488'; ctx.fill();
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(cx + dir * bodyH * 0.15 - bodyH * 0.1, hipY + bodyH * 0.1, bodyH * 0.2, bodyH * 0.055);
        circle(ctx, cx + dir * bodyH * 0.15, hipY + bodyH * 0.18, bodyH * 0.02, '#facc15');
      } else if (bagType === 'office' && handR) {
        rr(ctx, handR.x - bodyH * 0.13, handR.y + bodyH * 0.03, bodyH * 0.26, bodyH * 0.19, bodyH * 0.03);
        ctx.fillStyle = '#7c2d12'; ctx.fill();
        ctx.strokeStyle = '#451a03'; ctx.lineWidth = bodyH * 0.022;
        ctx.beginPath();
        ctx.arc(handR.x, handR.y + bodyH * 0.035, bodyH * 0.055, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        rr(ctx, handR.x - bodyH * 0.035, handR.y + bodyH * 0.1, bodyH * 0.07, bodyH * 0.045, 3);
        ctx.fill();
      } else if (bagType === 'hand') {
        var hbX = cx + dir * bodyH * 0.26, hbY = hipY + bodyH * 0.06;
        ctx.strokeStyle = '#9d174d'; ctx.lineWidth = bodyH * 0.024;
        ctx.beginPath(); ctx.arc(hbX, hbY, bodyH * 0.07, Math.PI, 0); ctx.stroke();
        poly(ctx, [[hbX - bodyH * 0.1, hbY], [hbX + bodyH * 0.1, hbY],
          [hbX + bodyH * 0.085, hbY + bodyH * 0.17], [hbX - bodyH * 0.085, hbY + bodyH * 0.17]], '#db2777');
        circle(ctx, hbX, hbY + bodyH * 0.02, bodyH * 0.022, '#facc15');
      } else if (bagType === 'doctor' && handR) {
        rr(ctx, handR.x - bodyH * 0.14, handR.y + bodyH * 0.04, bodyH * 0.28, bodyH * 0.18, bodyH * 0.05);
        ctx.fillStyle = '#7c2d12'; ctx.fill();
        ctx.strokeStyle = '#451a03'; ctx.lineWidth = bodyH * 0.022;
        ctx.beginPath(); ctx.arc(handR.x, handR.y + bodyH * 0.045, bodyH * 0.06, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(handR.x - bodyH * 0.014, handR.y + bodyH * 0.09, bodyH * 0.028, bodyH * 0.09);
        ctx.fillRect(handR.x - bodyH * 0.045, handR.y + bodyH * 0.121, bodyH * 0.09, bodyH * 0.028);
      } else if (bagType === 'postman') {
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = bodyH * 0.032;
        ctx.beginPath();
        ctx.moveTo(cx - dir * shoulderW * 0.85, shoulderY + bodyH * 0.01);
        ctx.lineTo(cx + dir * bodyH * 0.22, hipY + bodyH * 0.1);
        ctx.stroke();
        rr(ctx, cx + dir * bodyH * 0.16 - bodyH * 0.12, hipY + bodyH * 0.08,
          bodyH * 0.24, bodyH * 0.2, bodyH * 0.03);
        ctx.fillStyle = '#b45309'; ctx.fill();
        ctx.fillStyle = '#ffffff';
        rr(ctx, cx + dir * bodyH * 0.16 - bodyH * 0.07, hipY + bodyH * 0.04,
          bodyH * 0.13, bodyH * 0.08, 3); ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.font = '700 ' + Math.round(bodyH * 0.055) + 'px "Hind Siliguri", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('ডাক', cx + dir * bodyH * 0.16, hipY + bodyH * 0.19);
      } else if (bagType === 'bazar' && handR) {
        poly(ctx, [[handR.x - bodyH * 0.11, handR.y + bodyH * 0.05],
          [handR.x + bodyH * 0.11, handR.y + bodyH * 0.05],
          [handR.x + bodyH * 0.09, handR.y + bodyH * 0.26],
          [handR.x - bodyH * 0.09, handR.y + bodyH * 0.26]], '#f59e0b');
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = bodyH * 0.02;
        ctx.beginPath(); ctx.arc(handR.x, handR.y + bodyH * 0.05, bodyH * 0.06, Math.PI, 0); ctx.stroke();
        circle(ctx, handR.x - bodyH * 0.05, handR.y + bodyH * 0.04, bodyH * 0.045, '#22c55e');
        circle(ctx, handR.x + bodyH * 0.04, handR.y + bodyH * 0.03, bodyH * 0.04, '#dc2626');
        ellipse(ctx, handR.x + bodyH * 0.01, handR.y - bodyH * 0.01, bodyH * 0.055, bodyH * 0.03, '#16a34a');
      }
      if (ch.accessories && ch.accessories.bangles) {
        [handL, handR].forEach(function (hand) {
          if (!hand) return;
          ['#dc2626', '#f59e0b', '#16a34a', '#facc15'].forEach(function (c, i) {
            ctx.strokeStyle = c; ctx.lineWidth = bodyH * 0.011;
            ctx.beginPath();
            ctx.arc(hand.x, hand.y - bodyH * (0.032 + i * 0.02), bodyH * 0.034, 0, Math.PI * 2);
            ctx.stroke();
          });
          sparkle41(ctx, hand.x + bodyH * 0.036, hand.y - bodyH * 0.07, bodyH * 0.02);
        });
      }
      if (ch.handItem && handR) {
        drawProp(ctx, ch.handItem, handR.x + dir * bodyH * 0.05,
          handR.y + bodyH * 0.1, unit * 0.85, t, ch.flip);
      }
      /* Phase 37: third outfit colour zone — waist sash + knot */
      if (ch.color3) {
        ctx.fillStyle = ch.color3;
        ctx.fillRect(cx - bodyH * 0.185, hipY - bodyH * 0.045, bodyH * 0.37, bodyH * 0.055);
        circle(ctx, cx + dir * bodyH * 0.16, hipY - bodyH * 0.018, bodyH * 0.035, ch.color3);
        poly(ctx, [[cx + dir * bodyH * 0.14, hipY], [cx + dir * bodyH * 0.19, hipY],
          [cx + dir * bodyH * 0.2, hipY + bodyH * 0.14], [cx + dir * bodyH * 0.13, hipY + bodyH * 0.12]],
          shade(ch.color3, 0.8));
      }
      /* Phase 37 held items (own simple shapes, in the right hand) */
      var held37 = ch.heldItem && ch.heldItem !== 'none' ? ch.heldItem
        : (walking && ws === 'with-stick' ? 'stick' : 'none');
      if (held37 !== 'none' && handR) {
        var hx37 = handR.x, hy37 = handR.y, u37 = bodyH;
        var acc37 = ch.color3 || '#b45309';
        if (held37 === 'stick') {
          ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = u37 * 0.024; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hx37 - dir * u37 * 0.02, hy37 - u37 * 0.16);
          ctx.lineTo(hx37 + dir * u37 * 0.1, feetY);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(hx37 - dir * u37 * 0.055, hy37 - u37 * 0.16, u37 * 0.04,
            Math.PI * 0.9, Math.PI * 2.1);
          ctx.stroke();
        } else if (held37 === 'bag') {
          ctx.strokeStyle = shade(acc37, 0.7); ctx.lineWidth = u37 * 0.02;
          ctx.beginPath();
          ctx.arc(hx37 + dir * u37 * 0.04, hy37 + u37 * 0.03, u37 * 0.055, Math.PI, 0);
          ctx.stroke();
          rr(ctx, hx37 + dir * u37 * 0.04 - u37 * 0.085, hy37 + u37 * 0.03,
            u37 * 0.17, u37 * 0.16, u37 * 0.025);
          ctx.fillStyle = acc37; ctx.fill();
          ctx.fillStyle = shade(acc37, 0.75);
          ctx.fillRect(hx37 + dir * u37 * 0.04 - u37 * 0.085, hy37 + u37 * 0.03,
            u37 * 0.17, u37 * 0.05);
          circle(ctx, hx37 + dir * u37 * 0.04, hy37 + u37 * 0.1, u37 * 0.02, '#facc15');
        } else if (held37 === 'camera') {
          rr(ctx, hx37 - u37 * 0.02, hy37 - u37 * 0.055, u37 * 0.17, u37 * 0.12, u37 * 0.02);
          ctx.fillStyle = '#1e293b'; ctx.fill();
          ctx.fillStyle = acc37;
          ctx.fillRect(hx37 - u37 * 0.02, hy37 - u37 * 0.055, u37 * 0.17, u37 * 0.032);
          circle(ctx, hx37 + u37 * 0.065, hy37 + u37 * 0.012, u37 * 0.042, '#0f172a');
          circle(ctx, hx37 + u37 * 0.065, hy37 + u37 * 0.012, u37 * 0.026, '#38bdf8');
          circle(ctx, hx37 + u37 * 0.052, hy37 - u37 * 0.002, u37 * 0.01, '#e0f2fe');
          circle(ctx, hx37 + u37 * 0.125, hy37 - u37 * 0.038, u37 * 0.012, '#f8fafc');
        } else if (held37 === 'phone') {
          ctx.save();
          ctx.translate(hx37 + dir * u37 * 0.03, hy37);
          ctx.rotate(dir * 0.18);
          rr(ctx, -u37 * 0.035, -u37 * 0.085, u37 * 0.07, u37 * 0.17, u37 * 0.016);
          ctx.fillStyle = '#1e293b'; ctx.fill();
          rr(ctx, -u37 * 0.026, -u37 * 0.07, u37 * 0.052, u37 * 0.13, u37 * 0.01);
          ctx.fillStyle = '#7dd3fc'; ctx.fill();
          circle(ctx, 0, u37 * 0.072, u37 * 0.008, '#94a3b8');
          ctx.restore();
        } else if (held37 === 'book') {
          ctx.save();
          ctx.translate(hx37 + dir * u37 * 0.05, hy37 + u37 * 0.02);
          ctx.rotate(dir * -0.12);
          rr(ctx, -u37 * 0.075, -u37 * 0.1, u37 * 0.15, u37 * 0.2, u37 * 0.014);
          ctx.fillStyle = acc37; ctx.fill();
          ctx.fillStyle = '#fffbeb';
          ctx.fillRect(-u37 * 0.058, -u37 * 0.085, u37 * 0.116, u37 * 0.17);
          ctx.strokeStyle = 'rgba(100,116,139,0.8)'; ctx.lineWidth = u37 * 0.009;
          for (var bkl = 0; bkl < 4; bkl++) {
            ctx.beginPath();
            ctx.moveTo(-u37 * 0.042, -u37 * 0.05 + bkl * u37 * 0.038);
            ctx.lineTo(u37 * 0.042, -u37 * 0.05 + bkl * u37 * 0.038);
            ctx.stroke();
          }
          ctx.fillStyle = acc37;
          ctx.fillRect(-u37 * 0.075, -u37 * 0.1, u37 * 0.022, u37 * 0.2);
          ctx.restore();
        } else if (held37 === 'umbrella') {
          var ux = hx37 + dir * u37 * 0.02, uy = hy37 - u37 * 0.34;
          ctx.strokeStyle = '#475569'; ctx.lineWidth = u37 * 0.018; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hx37, hy37 + u37 * 0.06); ctx.lineTo(ux, uy); ctx.stroke();
          ctx.beginPath();
          ctx.arc(hx37 - dir * u37 * 0.045, hy37 + u37 * 0.06, u37 * 0.045, 0, Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ux, uy, u37 * 0.3, Math.PI, 0);
          ctx.closePath(); ctx.fillStyle = acc37; ctx.fill();
          ctx.fillStyle = shade(acc37, 1.25);
          ctx.beginPath();
          ctx.moveTo(ux, uy - u37 * 0.3);
          ctx.quadraticCurveTo(ux + u37 * 0.13, uy - u37 * 0.12, ux + u37 * 0.15, uy);
          ctx.lineTo(ux - u37 * 0.15, uy);
          ctx.quadraticCurveTo(ux - u37 * 0.13, uy - u37 * 0.12, ux, uy - u37 * 0.3);
          ctx.fill();
          ctx.strokeStyle = '#475569'; ctx.lineWidth = u37 * 0.014;
          ctx.beginPath(); ctx.moveTo(ux, uy - u37 * 0.3); ctx.lineTo(ux, uy - u37 * 0.38); ctx.stroke();
        } else if (held37 === 'basket') {
          var bx37 = hx37 + dir * u37 * 0.05, by37 = hy37 + u37 * 0.05;
          ctx.strokeStyle = '#92600f'; ctx.lineWidth = u37 * 0.018;
          ctx.beginPath(); ctx.arc(bx37, by37, u37 * 0.09, Math.PI, 0); ctx.stroke();
          poly(ctx, [[bx37 - u37 * 0.11, by37], [bx37 + u37 * 0.11, by37],
            [bx37 + u37 * 0.085, by37 + u37 * 0.15], [bx37 - u37 * 0.085, by37 + u37 * 0.15]],
            '#b45309');
          ctx.strokeStyle = 'rgba(120,53,15,0.85)'; ctx.lineWidth = u37 * 0.011;
          [-0.07, -0.035, 0, 0.035, 0.07].forEach(function (off) {
            ctx.beginPath();
            ctx.moveTo(bx37 + u37 * off * 1.4, by37 + u37 * 0.01);
            ctx.lineTo(bx37 + u37 * off * 1.1, by37 + u37 * 0.145);
            ctx.stroke();
          });
          ctx.beginPath();
          ctx.moveTo(bx37 - u37 * 0.1, by37 + u37 * 0.075);
          ctx.lineTo(bx37 + u37 * 0.1, by37 + u37 * 0.075);
          ctx.stroke();
          circle(ctx, bx37 - u37 * 0.045, by37 - u37 * 0.015, u37 * 0.032, '#dc2626');
          circle(ctx, bx37 + u37 * 0.04, by37 - u37 * 0.02, u37 * 0.034, '#f59e0b');
          circle(ctx, bx37, by37 - u37 * 0.045, u37 * 0.03, '#65a30d');
        }
      }
      if (ch.outfit === 'rakhal') {
        /* herding stick */
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.022; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + dir * bodyH * 0.24, feetY);
        ctx.lineTo(cx + dir * bodyH * 0.34, shoulderY - bodyH * 0.06);
        ctx.stroke();
      }
      if (ch.outfit === 'fairy') {
        /* wand with star + sparkles */
        var wandX = handR ? handR.x : cx + bodyH * 0.3;
        var wandY = handR ? handR.y : shoulderY + bodyH * 0.3;
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = bodyH * 0.018; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(wandX, wandY);
        ctx.lineTo(wandX + dir * bodyH * 0.14, wandY - bodyH * 0.2); ctx.stroke();
        var starX = wandX + dir * bodyH * 0.16, starY = wandY - bodyH * 0.24;
        poly(ctx, [[starX, starY - bodyH * 0.06], [starX + bodyH * 0.02, starY - bodyH * 0.015],
          [starX + bodyH * 0.065, starY], [starX + bodyH * 0.02, starY + bodyH * 0.015],
          [starX, starY + bodyH * 0.06], [starX - bodyH * 0.02, starY + bodyH * 0.015],
          [starX - bodyH * 0.065, starY], [starX - bodyH * 0.02, starY - bodyH * 0.015]], '#fde047');
        for (var spi3 = 0; spi3 < 5; spi3++) {
          var spf = ((t * 0.8 + spi3 * 0.23) % 1);
          ctx.globalAlpha = 1 - spf;
          circle(ctx, starX + Math.sin(spi3 * 2.4) * bodyH * 0.12,
            starY + spf * bodyH * 0.22, bodyH * 0.014, '#fde047');
        }
        ctx.globalAlpha = 1;
      }
    })();

    /* ===== Phase 41 village props (accessories, in hand / on shoulder) ===== */
    (function () {
      var acc41 = ch.accessories || {};
      if (acc41.gamchhaShoulder) {
        /* checked gamchha over the left shoulder, hanging front */
        poly(ctx, [[cx - shoulderW * 1.02, shoulderY - bodyH * 0.015],
          [cx - shoulderW * 0.35, shoulderY - bodyH * 0.03],
          [cx - bodyH * 0.05, hipY + bodyH * 0.16],
          [cx - bodyH * 0.16, hipY + bodyH * 0.19]], '#dc2626');
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = bodyH * 0.011;
        [0.05, 0.13, 0.21].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx - shoulderW + bodyH * off * 0.35, shoulderY + bodyH * off);
          ctx.lineTo(cx - bodyH * 0.15 + bodyH * off * 0.3, hipY + bodyH * (0.03 + off * 0.55));
          ctx.stroke();
        });
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = bodyH * 0.012;
        ctx.beginPath();
        ctx.moveTo(cx - bodyH * 0.16, hipY + bodyH * 0.17);
        ctx.lineTo(cx - bodyH * 0.05, hipY + bodyH * 0.145);
        ctx.stroke();
      }
      if (acc41.jaal) {
        /* fishing net draped over the left arm/shoulder: knotted mesh */
        var jx = cx - bodyH * 0.3, jy = shoulderY + bodyH * 0.06;
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.moveTo(jx + bodyH * 0.1, jy - bodyH * 0.05);
        ctx.quadraticCurveTo(jx - bodyH * 0.16, jy + bodyH * 0.22, jx - bodyH * 0.1, jy + bodyH * 0.52);
        ctx.quadraticCurveTo(jx + bodyH * 0.05, jy + bodyH * 0.62, jx + bodyH * 0.16, jy + bodyH * 0.5);
        ctx.quadraticCurveTo(jx + bodyH * 0.2, jy + bodyH * 0.2, jx + bodyH * 0.1, jy - bodyH * 0.05);
        ctx.closePath();
        ctx.fillStyle = 'rgba(186,230,253,0.35)'; ctx.fill();
        ctx.clip();
        ctx.strokeStyle = 'rgba(71,85,105,0.75)'; ctx.lineWidth = bodyH * 0.008;
        for (var jni = -4; jni <= 4; jni++) {
          ctx.beginPath();
          ctx.moveTo(jx + jni * bodyH * 0.055 - bodyH * 0.12, jy - bodyH * 0.08);
          ctx.lineTo(jx + jni * bodyH * 0.055 + bodyH * 0.12, jy + bodyH * 0.64);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(jx + jni * bodyH * 0.055 + bodyH * 0.12, jy - bodyH * 0.08);
          ctx.lineTo(jx + jni * bodyH * 0.055 - bodyH * 0.12, jy + bodyH * 0.64);
          ctx.stroke();
        }
        ctx.restore();
        /* cork floats along the top edge */
        for (var jfi = 0; jfi < 4; jfi++)
          circle(ctx, jx - bodyH * 0.06 + jfi * bodyH * 0.075,
            jy + bodyH * (0.02 + Math.sin(jfi * 1.4) * 0.02), bodyH * 0.02, '#f59e0b');
        ctx.globalAlpha = 1;
      }
      if (acc41.boi && handL) {
        /* book held in the left hand, cover out */
        ctx.save();
        ctx.translate(handL.x - bodyH * 0.02, handL.y + bodyH * 0.02);
        ctx.rotate(0.14);
        rr(ctx, -bodyH * 0.085, -bodyH * 0.11, bodyH * 0.17, bodyH * 0.22, bodyH * 0.016);
        ctx.fillStyle = '#166534'; ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(-bodyH * 0.068, -bodyH * 0.092, bodyH * 0.136, bodyH * 0.184);
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = bodyH * 0.009;
        for (var boi = 0; boi < 4; boi++) {
          ctx.beginPath();
          ctx.moveTo(-bodyH * 0.05, -bodyH * 0.055 + boi * bodyH * 0.042);
          ctx.lineTo(bodyH * 0.05, -bodyH * 0.055 + boi * bodyH * 0.042);
          ctx.stroke();
        }
        ctx.fillStyle = '#166534';
        ctx.fillRect(-bodyH * 0.085, -bodyH * 0.11, bodyH * 0.026, bodyH * 0.22);
        ctx.restore();
      }
      if (acc41.hasua && handR) {
        /* hasua sickle: wooden grip + curved steel blade */
        var hx41 = handR.x, hy41 = handR.y;
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.026; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hx41 - dir * bodyH * 0.02, hy41 + bodyH * 0.05);
        ctx.lineTo(hx41 + dir * bodyH * 0.05, hy41 - bodyH * 0.07);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hx41 + dir * bodyH * 0.11, hy41 - bodyH * 0.13, bodyH * 0.12,
          dir > 0 ? Math.PI * 0.55 : Math.PI * 0.45,
          dir > 0 ? Math.PI * 1.75 : Math.PI * -0.75, dir < 0);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = bodyH * 0.034; ctx.stroke();
        ctx.beginPath();
        ctx.arc(hx41 + dir * bodyH * 0.11, hy41 - bodyH * 0.13, bodyH * 0.145,
          dir > 0 ? Math.PI * 0.7 : Math.PI * 0.3,
          dir > 0 ? Math.PI * 1.6 : Math.PI * -0.6, dir < 0);
        ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = bodyH * 0.012; ctx.stroke();
        sparkle41(ctx, hx41 + dir * bodyH * 0.2, hy41 - bodyH * 0.23, bodyH * 0.028);
      }
      if (acc41.ketli && handR) {
        /* tea kettle hanging from the right hand, steam curls */
        var kx = handR.x + dir * bodyH * 0.04, ky = handR.y + bodyH * 0.16;
        ctx.strokeStyle = '#475569'; ctx.lineWidth = bodyH * 0.016; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(kx, ky - bodyH * 0.07, bodyH * 0.075, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(kx - bodyH * 0.085, ky + bodyH * 0.075);
        ctx.quadraticCurveTo(kx - bodyH * 0.1, ky - bodyH * 0.05, kx - bodyH * 0.04, ky - bodyH * 0.075);
        ctx.lineTo(kx + bodyH * 0.04, ky - bodyH * 0.075);
        ctx.quadraticCurveTo(kx + bodyH * 0.1, ky - bodyH * 0.05, kx + bodyH * 0.085, ky + bodyH * 0.075);
        ctx.closePath();
        var ketG = ctx.createLinearGradient(kx - bodyH * 0.1, 0, kx + bodyH * 0.1, 0);
        ketG.addColorStop(0, '#e2e8f0'); ketG.addColorStop(0.5, '#94a3b8');
        ketG.addColorStop(1, '#64748b');
        ctx.fillStyle = ketG; ctx.fill();
        /* spout + lid knob */
        poly(ctx, [[kx + dir * bodyH * 0.07, ky - bodyH * 0.03],
          [kx + dir * bodyH * 0.17, ky - bodyH * 0.11],
          [kx + dir * bodyH * 0.19, ky - bodyH * 0.07],
          [kx + dir * bodyH * 0.09, ky + bodyH * 0.03]], '#94a3b8');
        circle(ctx, kx, ky - bodyH * 0.085, bodyH * 0.022, '#334155');
        ctx.strokeStyle = 'rgba(148,163,184,0.85)'; ctx.lineWidth = bodyH * 0.013;
        for (var ksi = 0; ksi < 2; ksi++) {
          var ksw = Math.sin(t * 2.4 + ksi * 2.1) * bodyH * 0.02;
          ctx.beginPath();
          ctx.moveTo(kx + dir * bodyH * 0.185, ky - bodyH * 0.1);
          ctx.quadraticCurveTo(kx + dir * bodyH * 0.19 + ksw, ky - bodyH * 0.17,
            kx + dir * bodyH * 0.17 - ksw, ky - bodyH * 0.24);
          ctx.stroke();
        }
      }
      if (acc41.kodal && handR) {
        /* spade: long handle to the ground, steel blade at the foot */
        var kdx = handR.x, kdy = handR.y;
        var bladeX = cx + dir * bodyH * 0.34;
        ctx.strokeStyle = '#92600f'; ctx.lineWidth = bodyH * 0.028; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(kdx - dir * bodyH * 0.06, kdy - bodyH * 0.14);
        ctx.lineTo(bladeX, feetY - bodyH * 0.1);
        ctx.stroke();
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.02;
        ctx.beginPath();
        ctx.arc(kdx - dir * bodyH * 0.075, kdy - bodyH * 0.16, bodyH * 0.04, Math.PI, 0);
        ctx.stroke();
        poly(ctx, [[bladeX - bodyH * 0.055, feetY - bodyH * 0.12],
          [bladeX + bodyH * 0.055, feetY - bodyH * 0.12],
          [bladeX + bodyH * 0.04, feetY + bodyH * 0.005],
          [bladeX, feetY + bodyH * 0.03], [bladeX - bodyH * 0.04, feetY + bodyH * 0.005]],
          '#94a3b8');
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = bodyH * 0.01;
        ctx.beginPath();
        ctx.moveTo(bladeX - bodyH * 0.03, feetY - bodyH * 0.1);
        ctx.lineTo(bladeX - bodyH * 0.015, feetY - bodyH * 0.01);
        ctx.stroke();
        ellipse(ctx, bladeX, feetY + bodyH * 0.025, bodyH * 0.09, bodyH * 0.02,
          'rgba(90,60,30,0.5)');
      }
      if (acc41.walkingStick && handR) {
        /* walking stick with crook handle, planted at the ground */
        var wsx = handR.x, wsy = handR.y;
        var tipX = cx + dir * bodyH * 0.36;
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = bodyH * 0.024; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wsx, wsy - bodyH * 0.03);
        ctx.lineTo(tipX, feetY + bodyH * 0.01);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(wsx - dir * bodyH * 0.045, wsy - bodyH * 0.05, bodyH * 0.045,
          dir > 0 ? Math.PI * 0.1 : Math.PI * 0.9,
          dir > 0 ? Math.PI * 1.35 : Math.PI * -0.35, dir < 0);
        ctx.stroke();
        circle(ctx, tipX, feetY + bodyH * 0.012, bodyH * 0.016, '#334155');
      }
      drawAccessories44(ctx, ch, cx, shoulderY, hipY, bodyH, handR, dir, feetY); /* Phase 44 */
    })();

    /* neck + head (Phase 40: face shapes, skin gradient, detailed ears,
       neck AO under the jaw) */
    var neckGrad = ctx.createLinearGradient(cx - headR * 0.32, 0, cx + headR * 0.32, 0);
    neckGrad.addColorStop(0, shade(skin, 0.98));
    neckGrad.addColorStop(1, shade(skin, 0.8));
    ctx.fillStyle = neckGrad;
    rr(ctx, cx - headR * 0.3, shoulderY - headR * 0.46, headR * 0.6, headR * 0.54, headR * 0.16);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,35,15,' + (0.28 * styleShadeMul()) + ')';
    ellipse(ctx, cx, shoulderY - headR * 0.34, headR * 0.3, headR * 0.13,
      'rgba(60,35,15,' + (0.28 * styleShadeMul()) + ')');
    var faceExt = { w: headR, h: headR };
    var earsHidden40 = ['hijab', 'burqa', 'burqa-niqab', 'madrasa-girl', 'village-burqa'].indexOf(ch.outfit) >= 0
      || ['hijab', 'hijab-drape', 'hijab-pin', 'burqa', 'niqab', 'scarf']
        .indexOf(ch.headwear) >= 0;
    if (!earsHidden40) [-1, 1].forEach(function (sd) {
      var earW40 = { round: 1.02, oval: 0.83, square: 1.0, long: 0.76, heart: 1.04 }[ch.faceShape || 'round'] || 0.97;
      var earX = cx + sd * headR * earW40;
      ellipse(ctx, earX, headCY + headR * 0.1, headR * 0.19, headR * 0.26, shade(skin, 0.94));
      ellipse(ctx, earX + sd * headR * 0.03, headCY + headR * 0.1, headR * 0.1, headR * 0.16,
        shade(skin, 0.8));
      ctx.strokeStyle = 'rgba(90,50,20,0.45)'; ctx.lineWidth = headR * 0.04; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(earX, headCY + headR * 0.08, headR * 0.09, Math.PI * 0.2, Math.PI * 1.1);
      ctx.stroke();
    });
    faceExt = headPath40(ctx, cx, headCY, headR, ch.faceShape || 'round');
    ctx.fillStyle = skinFill40(ctx, cx, headCY, headR, skin); ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,25,' + (0.34 * styleShadeMul()) + ')'; /* Phase 43 */
    ctx.lineWidth = Math.max(1.6, headR * 0.045); ctx.stroke();
    void faceExt;

    /* hair / head covering */
    var hairColor = ch.hairColor || (ch.ageGroup === 'old' ? '#eef2f7'
      : ch.ageGroup === 'middle' ? '#3a2c20'
      : ch.hair === 'grey' || ch.age === 'elder' ||
      ch.ageStage >= 6 ? '#cbd5e1' : ch.ageStage === 5 ? '#6b5d4f' : '#2b2118');
    if (['hijab', 'burqa', 'burqa-niqab', 'madrasa-girl', 'village-burqa'].indexOf(ch.outfit) >= 0) {
      /* wrap around head + drape over shoulders, face left open */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.05, headR * 1.14, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(cx + headR * 1.3, shoulderY + bodyH * 0.1);
      ctx.quadraticCurveTo(cx, shoulderY + bodyH * 0.2, cx - headR * 1.3, shoulderY + bodyH * 0.1);
      ctx.closePath();
      ctx.fillStyle = (ch.outfit === 'burqa' || ch.outfit === 'village-burqa')
        ? shade(main, 0.6) : ch.outfit === 'madrasa-girl' ? '#f8fafc' : lightC; ctx.fill();
      /* re-draw face opening */
      headPath40(ctx, cx, headCY + headR * 0.04, headR * 0.94, ch.faceShape || 'round');
      ctx.fillStyle = skinFill40(ctx, cx, headCY, headR, skin); ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.12, headR * 1.02, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineWidth = headR * 0.3;
      ctx.strokeStyle = (ch.outfit === 'burqa' || ch.outfit === 'village-burqa')
        ? shade(main, 0.6) : ch.outfit === 'madrasa-girl' ? '#e2e8f0' : lightC; ctx.stroke();
      /* drape folds + soft edge light */
      ctx.strokeStyle = 'rgba(0,0,0,' + (0.16 * styleShadeMul()) + ')';
      ctx.lineWidth = headR * 0.06; ctx.lineCap = 'round';
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 1.02, headCY - headR * 0.35);
        ctx.quadraticCurveTo(cx + sd * headR * 1.22, headCY + headR * 0.7,
          cx + sd * headR * 1.18, shoulderY + bodyH * 0.08);
        ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.3 * styleShadeMul()) + ')';
      ctx.lineWidth = headR * 0.05;
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.12, headR * 1.1, Math.PI * 1.18, Math.PI * 1.62);
      ctx.stroke();
      if (ch.outfit === 'burqa' || ch.outfit === 'burqa-niqab' || ch.outfit === 'village-burqa') {
        /* hood sides fall shoulder-to-feet with the dress */
        ctx.fillStyle = shade(main, 0.78);
        rr(ctx, cx - headR * 1.14, headCY - headR * 0.5, headR * 0.2, headR * 1.6, headR * 0.09); ctx.fill();
        rr(ctx, cx + headR * 0.94, headCY - headR * 0.5, headR * 0.2, headR * 1.6, headR * 0.09); ctx.fill();
      }
    } else if (['panjabi-topi', 'muazzin', 'hafez', 'imam', 'madrasa-boy'].indexOf(ch.outfit) >= 0) {
      /* topi (cap) */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.28, headR * 0.92, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc'; ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = headR * 0.06; ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.34, headR * 1.84, headR * 0.13);
      /* stitched arcs on the topi */
      ctx.strokeStyle = 'rgba(148,163,184,0.75)'; ctx.lineWidth = headR * 0.035;
      [-0.55, -0.28, 0, 0.28, 0.55].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * headR * 1.4, headCY - headR * 0.24);
        ctx.quadraticCurveTo(cx + off * headR, headCY - headR * 0.95,
          cx + off * headR * 0.4, headCY - headR * 1.16);
        ctx.stroke();
      });
      circle(ctx, cx, headCY - headR * 1.18, headR * 0.07, '#cbd5e1');
      /* hair sides (rounded) */
      ellipse(ctx, cx - headR * 0.88, headCY - headR * 0.12, headR * 0.055, headR * 0.16, hairColor);
      ellipse(ctx, cx + headR * 0.88, headCY - headR * 0.12, headR * 0.055, headR * 0.16, hairColor);
    } else if (ag41 && ag41.cheek > 0.75 && ch.hair !== 'bald'
        && (ch.ageGroup === 'baby'
          || ['long', 'bun', 'ponytail', 'pigtails', 'twin-buns', 'braid']
            .indexOf(ch.hair) < 0)) {
      /* Phase 41 baby/toddler: sparse hair tuft on a soft crown */
      ctx.strokeStyle = hairColor; ctx.lineCap = 'round';
      var tuftN = ch.ageGroup === 'baby' ? 3 : 5;
      for (var tfi = 0; tfi < tuftN; tfi++) {
        var tfOff = (tfi - (tuftN - 1) / 2) * 0.22;
        ctx.lineWidth = headR * 0.07;
        ctx.beginPath();
        ctx.moveTo(cx + tfOff * headR, headCY - headR * 0.94);
        ctx.quadraticCurveTo(cx + tfOff * headR * 1.5, headCY - headR * 1.22,
          cx + (tfOff * 1.9 + 0.12) * headR, headCY - headR * 1.08);
        ctx.stroke();
      }
    } else if (NEW_HAIR40.indexOf(ch.hair) >= 0) {
      drawHair40(ctx, cx, headCY, headR, ch.hair, hairColor, skin, ch.faceShape || 'round');
    } else if (ch.hair === 'curly') {
      ctx.fillStyle = hairColor;
      for (var cui = 0; cui < 9; cui++) {
        var cua = Math.PI * (0.95 + cui * 0.14);
        circle(ctx, cx + Math.cos(cua) * headR * 0.82,
          headCY - headR * 0.18 + Math.sin(cua) * headR * 0.82, headR * 0.34, hairColor);
      }
      circle(ctx, cx, headCY - headR * 0.78, headR * 0.42, hairColor);
    } else if (ch.hair === 'spiky') {
      ctx.fillStyle = hairColor;
      for (var spi = -3; spi <= 3; spi++) {
        poly(ctx, [[cx + spi * headR * 0.27 - headR * 0.16, headCY - headR * 0.62],
          [cx + spi * headR * 0.27 + headR * 0.16, headCY - headR * 0.62],
          [cx + spi * headR * 0.3, headCY - headR * (1.25 - Math.abs(spi) * 0.09)]], hairColor);
      }
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
      ctx.closePath(); ctx.fill();
    } else if (ch.hair === 'side-part' || ch.hair === 'ponytail' || ch.hair === 'braid') {
      if (ch.hair === 'ponytail') {
        ctx.strokeStyle = hairColor; ctx.lineWidth = headR * 0.42; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + headR * 0.72, headCY - headR * 0.72);
        ctx.quadraticCurveTo(cx + headR * 1.25, headCY + headR * 0.2, cx + headR * 1.05, headCY + headR * 1.15);
        ctx.stroke();
        circle(ctx, cx + headR * 0.74, headCY - headR * 0.74, headR * 0.2, '#f472b6');
      }
      if (ch.hair === 'braid') {
        for (var bri = 0; bri < 5; bri++) {
          circle(ctx, cx + headR * (1.02 - bri * 0.05), headCY + headR * (0.05 + bri * 0.34),
            headR * (0.26 - bri * 0.025), hairColor);
        }
        circle(ctx, cx + headR * 0.82, headCY + headR * 1.78, headR * 0.13, '#f472b6');
      }
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.16, headR * 1.0, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(cx + headR * 0.55, headCY - headR * 0.95, cx - headR * 0.15, headCY - headR * 0.6);
      ctx.quadraticCurveTo(cx - headR * 0.7, headCY - headR * 0.72, cx - headR, headCY - headR * 0.16);
      ctx.closePath();
      ctx.fillStyle = hairColor; ctx.fill();
      if (ch.hair === 'side-part') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = headR * 0.06;
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.42, headCY - headR * 1.02);
        ctx.quadraticCurveTo(cx - headR * 0.1, headCY - headR * 0.72, cx + headR * 0.3, headCY - headR * 0.66);
        ctx.stroke();
      }
    } else if (ch.hair === 'bun' || ch.outfit === 'sari') {
      circle(ctx, cx + headR * 0.72, headCY - headR * 0.78, headR * 0.34, hairColor);
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.16, headR * 1.0, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(cx, headCY - headR * 0.72, cx - headR, headCY - headR * 0.16);
      ctx.closePath();
      ctx.fillStyle = hairColor; ctx.fill();
    } else if (ch.hair === 'long') {
      /* Phase 41 long hair: tapered mass, scalloped hem, front locks */
      var hairDark41 = shade(hairColor, 0.72), hairLight41 = shade(hairColor, 1.4);
      ctx.beginPath();
      ctx.moveTo(cx - headR * 1.08, headCY - headR * 0.35);
      ctx.quadraticCurveTo(cx - headR * 1.12, headCY - headR * 1.15, cx, headCY - headR * 1.18);
      ctx.quadraticCurveTo(cx + headR * 1.12, headCY - headR * 1.15, cx + headR * 1.08, headCY - headR * 0.35);
      ctx.quadraticCurveTo(cx + headR * 1.14, headCY + headR * 0.9, cx + headR * 0.96, headCY + headR * 1.72);
      ctx.quadraticCurveTo(cx + headR * 0.72, headCY + headR * 1.5, cx + headR * 0.5, headCY + headR * 1.78);
      ctx.quadraticCurveTo(cx + headR * 0.25, headCY + headR * 1.52, cx, headCY + headR * 1.8);
      ctx.quadraticCurveTo(cx - headR * 0.25, headCY + headR * 1.52, cx - headR * 0.5, headCY + headR * 1.78);
      ctx.quadraticCurveTo(cx - headR * 0.72, headCY + headR * 1.5, cx - headR * 0.96, headCY + headR * 1.72);
      ctx.quadraticCurveTo(cx - headR * 1.14, headCY + headR * 0.9, cx - headR * 1.08, headCY - headR * 0.35);
      ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
      /* strand shading down both sides */
      ctx.strokeStyle = hairDark41; ctx.lineWidth = headR * 0.05; ctx.lineCap = 'round';
      [-0.92, -0.74, 0.74, 0.92].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * headR, headCY - headR * 0.5);
        ctx.quadraticCurveTo(cx + off * headR * 1.08, headCY + headR * 0.7,
          cx + off * headR * 0.88, headCY + headR * 1.6);
        ctx.stroke();
      });
      headPath40(ctx, cx, headCY + headR * 0.06, headR * 0.92, ch.faceShape || 'round');
      ctx.fillStyle = skinFill40(ctx, cx, headCY, headR, skin); ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.2, headR * 0.98, Math.PI, 0);
      ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
      /* centre parting + shine band + front locks over shoulders */
      ctx.strokeStyle = hairDark41; ctx.lineWidth = headR * 0.045;
      ctx.beginPath(); ctx.moveTo(cx, headCY - headR * 1.14);
      ctx.quadraticCurveTo(cx, headCY - headR * 0.85, cx, headCY - headR * 0.6); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = headR * 0.09;
      ctx.beginPath();
      ctx.arc(cx - headR * 0.1, headCY - headR * 0.32, headR * 0.8, Math.PI * 1.18, Math.PI * 1.58);
      ctx.stroke();
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.94, headCY - headR * 0.25);
        ctx.quadraticCurveTo(cx + sd * headR * 1.02, headCY + headR * 0.75,
          cx + sd * headR * 0.82, headCY + headR * 1.45);
        ctx.quadraticCurveTo(cx + sd * headR * 0.66, headCY + headR * 0.7,
          cx + sd * headR * 0.72, headCY - headR * 0.1);
        ctx.closePath(); ctx.fillStyle = hairColor; ctx.fill();
        ctx.strokeStyle = hairLight41; ctx.lineWidth = headR * 0.04;
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.88, headCY + headR * 0.1);
        ctx.quadraticCurveTo(cx + sd * headR * 0.92, headCY + headR * 0.8,
          cx + sd * headR * 0.8, headCY + headR * 1.3);
        ctx.stroke();
      });
    } else if (ch.hair !== 'bald' && !(ch.ageStage >= 7 &&
        ['short', 'side-part', 'spiky'].indexOf(ch.hair) >= 0)) {
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.18, headR * 1.0, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(cx + headR * 0.4, headCY - headR * 0.78, cx, headCY - headR * 0.66);
      ctx.quadraticCurveTo(cx - headR * 0.55, headCY - headR * 0.8, cx - headR, headCY - headR * 0.18);
      ctx.closePath();
      ctx.fillStyle = hairColor; ctx.fill();
      if (ch.age === 'child' && ch.outfit === 'frock') {
        circle(ctx, cx - headR * 0.95, headCY - headR * 0.55, headR * 0.3, hairColor);
        circle(ctx, cx + headR * 0.95, headCY - headR * 0.55, headR * 0.3, hairColor);
        circle(ctx, cx - headR * 0.95, headCY - headR * 0.55, headR * 0.13, '#f472b6');
        circle(ctx, cx + headR * 0.95, headCY - headR * 0.55, headR * 0.13, '#f472b6');
      }
    }

    /* Phase 40 hair volume: strand shine on uncovered hair */
    if (['hijab', 'burqa', 'burqa-niqab', 'panjabi-topi', 'muazzin', 'hafez',
        'imam', 'madrasa-boy', 'madrasa-girl', 'village-burqa']
        .indexOf(ch.outfit) < 0 && ch.hair !== 'bald' && !(ag41 && ag41.cheek > 0.75)
        && ['hijab', 'hijab-drape', 'hijab-pin', 'burqa', 'niqab'].indexOf(ch.headwear) < 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 * styleShadeMul()) + ')';
      ctx.lineWidth = headR * 0.07; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx - headR * 0.12, headCY - headR * 0.3, headR * 0.78, Math.PI * 1.15, Math.PI * 1.6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,' + (0.14 * styleShadeMul()) + ')';
      ctx.lineWidth = headR * 0.045;
      [-0.45, -0.15, 0.2, 0.5].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * headR - headR * 0.14, headCY - headR * 0.96);
        ctx.quadraticCurveTo(cx + off * headR, headCY - headR * 0.76,
          cx + off * headR + headR * 0.18, headCY - headR * 0.58);
        ctx.stroke();
      });
    }

    /* Phase 41 middle age: greying temples over the hair sides */
    if (ch.ageGroup === 'middle' && ch.hair !== 'bald'
        && ['hijab', 'burqa', 'burqa-niqab', 'madrasa-girl', 'village-burqa',
            'panjabi-topi', 'imam', 'madrasa-boy'].indexOf(ch.outfit) < 0
        && ['hijab', 'hijab-drape', 'hijab-pin', 'burqa', 'niqab']
            .indexOf(ch.headwear) < 0) {
      [-1, 1].forEach(function (sd) {
        ctx.globalAlpha = 0.6;
        ellipse(ctx, cx + sd * headR * 0.9, headCY - headR * 0.52,
          headR * 0.11, headR * 0.24, '#cbd5e1');
        ctx.globalAlpha = 0.35;
        ellipse(ctx, cx + sd * headR * 0.82, headCY - headR * 0.7,
          headR * 0.1, headR * 0.16, '#e2e8f0');
        ctx.globalAlpha = 1;
      });
    }

    if (['farmer', 'rakhal', 'gachi', 'freedom-fighter'].indexOf(ch.outfit) >= 0) {
      /* gamcha wrapped on the head */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = headR * 0.07;
      ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.3, headR * 0.8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      circle(ctx, cx + headR * 0.85, headCY - headR * 0.62, headR * 0.22, '#b91c1c');
    } else if (ch.cap && ['panjabi-topi', 'hijab', 'burqa', 'burqa-niqab', 'muazzin',
        'hafez', 'bor-pagri', 'king', 'queen', 'princess', 'fairy', 'detective',
        'pilot', 'firefighter', 'traffic-police', 'police', 'surgeon', 'nurse',
        'wizard', 'kone-lal-shari'].indexOf(ch.outfit) < 0) {
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.32, headR * 0.95, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = darkC; ctx.fill();
      ellipse(ctx, cx + dir * headR * 0.95, headCY - headR * 0.34, headR * 0.55, headR * 0.14, darkC);
      circle(ctx, cx, headCY - headR * 1.22, headR * 0.13, lightC);
    }

    /* Phase 36 headwear */
    (function () {
      var o = ch.outfit;
      if (o === 'bor-pagri') {
        /* wrapped turban with jewel + feather */
        ctx.fillStyle = '#f8fafc';
        ellipse(ctx, cx, headCY - headR * 0.72, headR * 1.08, headR * 0.72, '#f8fafc');
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = headR * 0.14;
        [-0.35, -0.05, 0.25].forEach(function (off) {
          ctx.beginPath();
          ctx.arc(cx, headCY - headR * (0.55 + off), headR * 1.02, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        });
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - headR * 1.05, headCY - headR * 0.52, headR * 2.1, headR * 0.2);
        circle(ctx, cx, headCY - headR * 0.78, headR * 0.2, '#facc15');
        circle(ctx, cx, headCY - headR * 0.78, headR * 0.11, '#dc2626');
        ctx.strokeStyle = '#0d9488'; ctx.lineWidth = headR * 0.13; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx + headR * 0.14, headCY - headR * 0.9);
        ctx.quadraticCurveTo(cx + headR * 0.55, headCY - headR * 1.55,
          cx + headR * 0.85, headCY - headR * 1.5); ctx.stroke();
        ellipse(ctx, cx + headR * 0.88, headCY - headR * 1.5, headR * 0.2, headR * 0.13, '#14b8a6');
        circle(ctx, cx + headR * 0.88, headCY - headR * 1.5, headR * 0.07, '#1e3a5f');
      } else if (o === 'king' || o === 'queen' || o === 'princess' || o === 'fairy') {
        var cw = headR * (o === 'king' ? 0.95 : 0.78), chh = headR * (o === 'king' ? 0.62 : 0.48);
        var cy0 = headCY - headR * 0.78;
        ctx.fillStyle = '#facc15';
        poly(ctx, [[cx - cw, cy0], [cx - cw, cy0 - chh], [cx - cw * 0.5, cy0 - chh * 0.45],
          [cx, cy0 - chh * 1.15], [cx + cw * 0.5, cy0 - chh * 0.45],
          [cx + cw, cy0 - chh], [cx + cw, cy0]], '#facc15');
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx - cw, cy0 - headR * 0.14, cw * 2, headR * 0.14);
        circle(ctx, cx, cy0 - headR * 0.07, headR * 0.11, '#dc2626');
        circle(ctx, cx - cw * 0.62, cy0 - headR * 0.07, headR * 0.085, '#2563eb');
        circle(ctx, cx + cw * 0.62, cy0 - headR * 0.07, headR * 0.085, '#16a34a');
        circle(ctx, cx, cy0 - chh * 1.22, headR * 0.09, '#fde047');
      } else if (o === 'detective') {
        ellipse(ctx, cx, headCY - headR * 0.52, headR * 1.35, headR * 0.24, shade(main, 0.7));
        ctx.fillStyle = shade(main, 0.85);
        rr(ctx, cx - headR * 0.92, headCY - headR * 1.28, headR * 1.84, headR * 0.85, headR * 0.3);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.68, headR * 1.84, headR * 0.2);
      } else if (o === 'pilot' || o === 'police' || o === 'traffic-police') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.34, headR * 0.98, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = o === 'traffic-police' ? '#f8fafc' : '#1e3a5f'; ctx.fill();
        ctx.fillStyle = o === 'traffic-police' ? '#1e3a5f' : '#0f172a';
        ellipse(ctx, cx, headCY - headR * 0.34, headR * 1.08, headR * 0.2, ctx.fillStyle);
        circle(ctx, cx, headCY - headR * 0.72, headR * 0.17, '#facc15');
        ctx.fillStyle = '#92400e';
        ctx.font = '700 ' + Math.round(headR * 0.24) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', cx, headCY - headR * 0.7);
      } else if (o === 'firefighter') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.3, headR * 1.05, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = '#facc15'; ctx.fill();
        ellipse(ctx, cx, headCY - headR * 0.28, headR * 1.42, headR * 0.24, '#eab308');
        ctx.fillStyle = '#dc2626';
        rr(ctx, cx - headR * 0.34, headCY - headR * 1.18, headR * 0.68, headR * 0.52, headR * 0.14);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(headR * 0.3) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('999', cx, headCY - headR * 0.92);
      } else if (o === 'surgeon') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.34, headR * 0.98, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = '#0d9488'; ctx.fill();
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(cx - headR * 0.98, headCY - headR * 0.44, headR * 1.96, headR * 0.16);
      } else if (o === 'nurse') {
        ctx.fillStyle = '#ffffff';
        poly(ctx, [[cx - headR * 0.72, headCY - headR * 0.62],
          [cx + headR * 0.72, headCY - headR * 0.62],
          [cx + headR * 0.5, headCY - headR * 1.18],
          [cx - headR * 0.5, headCY - headR * 1.18]], '#ffffff');
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = headR * 0.05;
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.72, headCY - headR * 0.62);
        ctx.lineTo(cx + headR * 0.72, headCY - headR * 0.62);
        ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - headR * 0.07, headCY - headR * 1.06, headR * 0.14, headR * 0.36);
        ctx.fillRect(cx - headR * 0.18, headCY - headR * 0.95, headR * 0.36, headR * 0.14);
      } else if (o === 'wizard') {
        ellipse(ctx, cx, headCY - headR * 0.55, headR * 1.4, headR * 0.26, shade(main, 0.75));
        poly(ctx, [[cx - headR * 0.85, headCY - headR * 0.6],
          [cx + headR * 0.85, headCY - headR * 0.6],
          [cx + headR * 0.28, headCY - headR * 2.15]], main);
        ctx.fillStyle = '#fde047';
        circle(ctx, cx - headR * 0.2, headCY - headR * 1.1, headR * 0.09, '#fde047');
        circle(ctx, cx + headR * 0.24, headCY - headR * 1.45, headR * 0.07, '#fde047');
      } else if (o === 'kone-lal-shari') {
        /* red veil over hair + forehead jewellery */
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.12, headR * 1.16, Math.PI * 0.92, Math.PI * 2.08);
        ctx.lineTo(cx + headR * 1.3, shoulderY + bodyH * 0.12);
        ctx.quadraticCurveTo(cx, shoulderY + bodyH * 0.2, cx - headR * 1.3, shoulderY + bodyH * 0.12);
        ctx.closePath();
        ctx.fillStyle = '#dc2626'; ctx.fill();
        ctx.globalAlpha = 1;
        circle(ctx, cx, headCY + headR * 0.05, headR * 0.92, skin);
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.14, headR * 1.04, Math.PI * 1.04, Math.PI * 1.96);
        ctx.lineWidth = headR * 0.3; ctx.strokeStyle = '#dc2626'; ctx.stroke();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = headR * 0.07;
        ctx.beginPath(); ctx.moveTo(cx, headCY - headR * 0.92);
        ctx.lineTo(cx, headCY - headR * 0.42); ctx.stroke();
        circle(ctx, cx, headCY - headR * 0.36, headR * 0.13, '#facc15');
        circle(ctx, cx, headCY - headR * 0.36, headR * 0.07, '#dc2626');
      } else if (o === 'player') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - headR * 0.98, headCY - headR * 0.62, headR * 1.96, headR * 0.24);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - headR * 0.98, headCY - headR * 0.52, headR * 1.96, headR * 0.07);
      }
    })();

    if (ch.accessories && ch.accessories.topi && ch.outfit !== 'panjabi-topi'
        && ch.outfit !== 'hijab' && ch.outfit !== 'burqa') {
      /* টুপি accessory on any outfit */
      ctx.beginPath();
      ctx.arc(cx, headCY - headR * 0.28, headR * 0.92, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc'; ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = headR * 0.06; ctx.stroke();
      ctx.fillStyle = ch.color2 || '#e2e8f0';
      ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.34, headR * 1.84, headR * 0.13);
    }

    /* Phase 37 beard styles; legacy beard/elder behaviour preserved when
       beardStyle is unset (normalize maps beard->full, none otherwise, and
       elders still grow the legacy beard unless style is explicitly none
       with beard=false... elders keep it: see condition). */
    var femaleOutfit41 = ['hijab', 'burqa', 'burqa-niqab', 'sari', 'kone-lal-shari',
      'queen', 'princess', 'fairy', 'frock', 'nurse', 'abaya', 'salwar-kameez',
      'kurti', 'salwar-modern', 'sari-modern', 'gown', 'skirt-top', 'jeans-top',
      'office-woman', 'party-dress', 'village-sari', 'village-salwar',
      'village-burqa', 'village-old-woman', 'madrasa-girl'].indexOf(ch.outfit) >= 0;
    var beard37 = (ag41 && ['baby', 'toddler', 'child'].indexOf(ch.ageGroup) >= 0)
      ? 'none'
      : ch.beardStyle ? ch.beardStyle
      : femaleOutfit41 ? 'none'
      : ((ch.beard || ch.age === 'elder' || ch.ageStage >= 6) ? 'full' : 'none');
    if (beard37 !== 'none' &&
        ['hijab', 'burqa', 'burqa-niqab', 'sari', 'kone-lal-shari', 'queen',
         'princess', 'fairy', 'frock', 'nurse', 'abaya'].indexOf(ch.outfit) < 0 &&
        ['hijab', 'hijab-drape', 'hijab-pin', 'burqa', 'niqab'].indexOf(ch.headwear) < 0) {
      var beardCol = ch.ageGroup === 'old' ? '#f1f5f9'
        : ch.ageGroup === 'middle' ? '#5b4a3a'
        : (ch.age === 'elder' || ch.ageStage >= 5) ? '#e2e8f0' : '#2b2118';
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = beardCol;
      if (beard37 === 'mustache') {
        ellipse(ctx, cx - headR * 0.2, headCY + headR * 0.44, headR * 0.24, headR * 0.1, beardCol);
        ellipse(ctx, cx + headR * 0.2, headCY + headR * 0.44, headR * 0.24, headR * 0.1, beardCol);
      } else if (beard37 === 'goatee') {
        ctx.beginPath();
        ctx.arc(cx, headCY + headR * 0.52, headR * 0.34, Math.PI * 0.05, Math.PI * 0.95);
        ctx.quadraticCurveTo(cx, headCY + headR * 1.25, cx - headR * 0.32, headCY + headR * 0.56);
        ctx.closePath(); ctx.fill();
        ellipse(ctx, cx, headCY + headR * 0.5, headR * 0.26, headR * 0.17, skin);
      } else if (beard37 === 'stubble') {
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.arc(cx, headCY + headR * 0.3, headR * 0.82, Math.PI * 0.06, Math.PI * 0.94);
        ctx.quadraticCurveTo(cx, headCY + headR * 0.66, cx - headR * 0.78, headCY + headR * 0.38);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.5;
        var srng = rng(41);
        for (var sdi = 0; sdi < 46; sdi++) {
          var sda = Math.PI * (0.12 + srng() * 0.76);
          circle(ctx, cx + Math.cos(sda) * headR * (0.55 + srng() * 0.3),
            headCY + headR * 0.3 + Math.sin(sda) * headR * (0.55 + srng() * 0.3),
            headR * 0.02, beardCol);
        }
        ctx.globalAlpha = 0.92;
        ellipse(ctx, cx, headCY + headR * 0.5, headR * 0.3, headR * 0.2, skin);
      } else if (beard37 === 'chinstrap') {
        ctx.strokeStyle = beardCol; ctx.lineWidth = headR * 0.1; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, headCY + headR * 0.16, headR * 0.88, Math.PI * 0.08, Math.PI * 0.92);
        ctx.stroke();
        ellipse(ctx, cx - headR * 0.2, headCY + headR * 0.44, headR * 0.22, headR * 0.09, beardCol);
        ellipse(ctx, cx + headR * 0.2, headCY + headR * 0.44, headR * 0.22, headR * 0.09, beardCol);
      } else if (beard37 === 'sideburns') {
        [-1, 1].forEach(function (sd) {
          poly(ctx, [[cx + sd * headR * 0.98, headCY - headR * 0.35],
            [cx + sd * headR * 0.72, headCY - headR * 0.3],
            [cx + sd * headR * 0.78, headCY + headR * 0.62],
            [cx + sd * headR * 0.95, headCY + headR * 0.4]], beardCol);
        });
      } else if (beard37 === 'imperial') {
        ellipse(ctx, cx - headR * 0.24, headCY + headR * 0.42, headR * 0.3, headR * 0.1, beardCol);
        ellipse(ctx, cx + headR * 0.24, headCY + headR * 0.42, headR * 0.3, headR * 0.1, beardCol);
        poly(ctx, [[cx - headR * 0.2, headCY + headR * 0.62], [cx + headR * 0.2, headCY + headR * 0.62],
          [cx, headCY + headR * 1.18]], beardCol);
        ellipse(ctx, cx, headCY + headR * 0.52, headR * 0.26, headR * 0.16, skin);
      } else {
        var beardLen = (beard37 === 'long' || (ch.ageGroup === 'old' && beard37 === 'full')) ? 2.05
          : beard37 === 'pointed' ? 1.95
          : beard37 === 'short' ? 1.12 : beard37 === 'rounded' ? 1.44 : 1.38;
        var beardW = beard37 === 'short' ? 0.72 : beard37 === 'pointed' ? 0.66
          : beard37 === 'rounded' ? 0.86 : 0.78;
        /* curved cheek line (Phase 40: no flat chord across the face) */
        ctx.beginPath();
        ctx.moveTo(cx + headR * beardW, headCY + headR * 0.3);
        ctx.bezierCurveTo(cx + headR * beardW, headCY + headR * 0.85,
          cx + headR * beardW * 0.88, headCY + headR * (beardLen - 0.34),
          cx, headCY + headR * beardLen);
        ctx.bezierCurveTo(cx - headR * beardW * 0.88, headCY + headR * (beardLen - 0.34),
          cx - headR * beardW, headCY + headR * 0.85,
          cx - headR * beardW, headCY + headR * 0.3);
        ctx.quadraticCurveTo(cx, headCY + headR * 0.68, cx + headR * beardW, headCY + headR * 0.3);
        ctx.closePath(); ctx.fill();
        /* strand texture */
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = headR * 0.04;
        ctx.lineCap = 'round';
        [-0.42, -0.2, 0, 0.2, 0.42].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * headR, headCY + headR * 0.72);
          ctx.quadraticCurveTo(cx + off * headR * 0.8, headCY + headR * (beardLen - 0.35),
            cx + off * headR * 0.45, headCY + headR * (beardLen - 0.14));
          ctx.stroke();
        });
        ellipse(ctx, cx, headCY + headR * 0.5, headR * 0.3, headR * 0.2, skin);
      }
      ctx.globalAlpha = 1;
    }

    /* Phase 37 headwear (independent of outfit; modest options first-class).
       Drawn before the face so hijab/burqa frame it without covering it. */
    if (ch.headwear && ch.headwear !== 'none') {
      var hw = ch.headwear;
      var hwCol = ch.headwearColor || ch.color3 || main;
      if (hw === 'hijab' || hw === 'hijab-drape' || hw === 'hijab-pin'
          || hw === 'burqa' || hw === 'niqab') {
        var drapeLen = hw === 'burqa' || hw === 'niqab' ? 0.3
          : hw === 'hijab-drape' ? 0.26 : 0.12;
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.05, headR * 1.16, Math.PI * 0.92, Math.PI * 2.08);
        ctx.lineTo(cx + headR * 1.34, shoulderY + bodyH * drapeLen);
        ctx.quadraticCurveTo(cx, shoulderY + bodyH * (drapeLen + 0.12),
          cx - headR * 1.34, shoulderY + bodyH * drapeLen);
        ctx.closePath();
        ctx.fillStyle = (hw === 'burqa' || hw === 'niqab') ? shade(hwCol, 0.72) : hwCol;
        ctx.fill();
        /* drape folds */
        ctx.strokeStyle = 'rgba(0,0,0,' + (0.16 * styleShadeMul()) + ')';
        ctx.lineWidth = headR * 0.06; ctx.lineCap = 'round';
        [-1, 1].forEach(function (sd) {
          ctx.beginPath();
          ctx.moveTo(cx + sd * headR * 1.05, headCY - headR * 0.3);
          ctx.quadraticCurveTo(cx + sd * headR * 1.24, headCY + headR * 0.8,
            cx + sd * headR * 1.16, shoulderY + bodyH * (drapeLen - 0.02));
          ctx.stroke();
        });
        headPath40(ctx, cx, headCY + headR * 0.04, headR * 0.95, ch.faceShape || 'round');
        ctx.fillStyle = skinFill40(ctx, cx, headCY, headR, skin); ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.1, headR * 1.03, Math.PI * 1.04, Math.PI * 1.96);
        ctx.lineWidth = headR * 0.3;
        ctx.strokeStyle = (hw === 'burqa' || hw === 'niqab') ? shade(hwCol, 0.55) : lightC;
        ctx.stroke();
        if (hw === 'hijab-pin') {
          circle(ctx, cx + headR * 0.78, headCY - headR * 0.55, headR * 0.14, '#facc15');
          circle(ctx, cx + headR * 0.78, headCY - headR * 0.55, headR * 0.07, '#db2777');
          ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = headR * 0.045;
          ctx.beginPath();
          ctx.arc(cx, headCY - headR * 0.1, headR * 1.14, Math.PI * 1.12, Math.PI * 1.5);
          ctx.stroke();
        }
        if (hw === 'burqa' || hw === 'niqab') {
          ctx.fillStyle = shade(hwCol, 0.78);
          rr(ctx, cx - headR * 1.16, headCY - headR * 0.42, headR * 0.2, headR * 1.7, headR * 0.09); ctx.fill();
          rr(ctx, cx + headR * 0.96, headCY - headR * 0.42, headR * 0.2, headR * 1.7, headR * 0.09); ctx.fill();
        }
      } else if (hw === 'tupi') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.26, headR * 0.94, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = headR * 0.06; ctx.stroke();
        ctx.fillStyle = ch.color3 || '#e2e8f0';
        ctx.fillRect(cx - headR * 0.94, headCY - headR * 0.34, headR * 1.88, headR * 0.14);
        ctx.strokeStyle = 'rgba(148,163,184,0.7)'; ctx.lineWidth = headR * 0.035;
        [-0.5, 0, 0.5].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * headR, headCY - headR * 0.2);
          ctx.quadraticCurveTo(cx + off * headR * 0.7, headCY - headR * 0.95,
            cx + off * headR * 0.3, headCY - headR * 1.14);
          ctx.stroke();
        });
      } else if (hw === 'pagri') {
        /* wrapped turban: stacked bands + knot + hanging tail */
        var pagCol = ch.color3 || '#b45309';
        ellipse(ctx, cx, headCY - headR * 0.62, headR * 1.08, headR * 0.72, pagCol);
        ctx.strokeStyle = shade(pagCol, 0.72); ctx.lineWidth = headR * 0.09;
        [-0.95, -0.68, -0.42].forEach(function (off) {
          ctx.beginPath();
          ctx.ellipse(cx, headCY + off * headR, headR * 1.02, headR * 0.34,
            0, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
        });
        circle(ctx, cx + headR * 0.55, headCY - headR * 1.18, headR * 0.3, shade(pagCol, 1.15));
        poly(ctx, [[cx - headR * 1.02, headCY - headR * 0.5], [cx - headR * 0.72, headCY - headR * 0.42],
          [cx - headR * 0.78, headCY + headR * 0.75], [cx - headR * 1.08, headCY + headR * 0.6]],
          shade(pagCol, 0.85));
        circle(ctx, cx, headCY - headR * 0.78, headR * 0.14, '#facc15');
      } else if (hw === 'topi-embroidered' || hw === 'topi-knit' || hw === 'topi-flat') {
        var topiCol = ch.headwearColor || (hw === 'topi-knit' ? '#0d9488' : '#f8fafc');
        ctx.beginPath();
        if (hw === 'topi-flat') {
          rr(ctx, cx - headR * 0.9, headCY - headR * 1.08, headR * 1.8, headR * 0.74, headR * 0.18);
        } else {
          ctx.arc(cx, headCY - headR * 0.26, headR * 0.94, Math.PI, 0);
          ctx.closePath();
        }
        ctx.fillStyle = topiCol; ctx.fill();
        ctx.strokeStyle = shade(topiCol, 0.8); ctx.lineWidth = headR * 0.05; ctx.stroke();
        ctx.fillStyle = shade(topiCol, 0.88);
        ctx.fillRect(cx - headR * 0.94, headCY - headR * 0.36, headR * 1.88, headR * 0.15);
        if (hw === 'topi-embroidered') {
          ctx.fillStyle = '#b45309';
          for (var tei = -3; tei <= 3; tei++) {
            poly(ctx, [[cx + tei * headR * 0.24, headCY - headR * 0.62],
              [cx + tei * headR * 0.24 + headR * 0.09, headCY - headR * 0.48],
              [cx + tei * headR * 0.24, headCY - headR * 0.34],
              [cx + tei * headR * 0.24 - headR * 0.09, headCY - headR * 0.48]], '#b45309');
          }
          ctx.strokeStyle = '#0d9488'; ctx.lineWidth = headR * 0.05;
          ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.3, headR * 0.8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        } else if (hw === 'topi-knit') {
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = headR * 0.05;
          [-0.6, -0.3, 0, 0.3, 0.6].forEach(function (off) {
            ctx.beginPath();
            ctx.moveTo(cx + off * headR * 1.35, headCY - headR * 0.24);
            ctx.quadraticCurveTo(cx + off * headR, headCY - headR * 0.9,
              cx + off * headR * 0.4, headCY - headR * 1.14);
            ctx.stroke();
          });
          circle(ctx, cx, headCY - headR * 1.22, headR * 0.14, '#facc15');
        }
      } else if (hw === 'pagri-simple') {
        var psCol = ch.headwearColor || '#e8d5ae';
        ellipse(ctx, cx, headCY - headR * 0.6, headR * 1.04, headR * 0.66, psCol);
        ctx.strokeStyle = shade(psCol, 0.82); ctx.lineWidth = headR * 0.08;
        [-0.88, -0.62, -0.38].forEach(function (off) {
          ctx.beginPath();
          ctx.ellipse(cx, headCY + off * headR, headR * 0.98, headR * 0.3,
            0, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
        });
        poly(ctx, [[cx + headR * 0.85, headCY - headR * 0.45], [cx + headR * 1.08, headCY - headR * 0.38],
          [cx + headR * 1.02, headCY + headR * 0.55], [cx + headR * 0.8, headCY + headR * 0.42]],
          shade(psCol, 0.9));
      } else if (hw === 'cap-back') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = hwCol; ctx.fill();
        ellipse(ctx, cx - dir * headR * 0.95, headCY - headR * 0.3,
          headR * 0.55, headR * 0.14, shade(hwCol, 0.75));
        ctx.strokeStyle = shade(hwCol, 0.7); ctx.lineWidth = headR * 0.05;
        [-0.4, 0, 0.4].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + off * headR * 1.6, headCY - headR * 0.32);
          ctx.quadraticCurveTo(cx + off * headR, headCY - headR * 1.0, cx, headCY - headR * 1.24);
          ctx.stroke();
        });
        circle(ctx, cx, headCY - headR * 1.26, headR * 0.11, shade(hwCol, 0.7));
      } else if (hw === 'hat' || hw === 'hat-wide') {
        var hatCol = ch.headwearColor || '#b45309';
        ellipse(ctx, cx, headCY - headR * 0.48, headR * (hw === 'hat-wide' ? 1.65 : 1.3),
          headR * 0.22, shade(hatCol, 0.85));
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.48, headR * 0.92, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = hatCol; ctx.fill();
        ctx.fillStyle = shade(hatCol, 0.65);
        ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.66, headR * 1.84, headR * 0.18);
        circle(ctx, cx + headR * 0.55, headCY - headR * 0.57, headR * 0.1, '#f472b6');
      } else if (hw === 'gamcha') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = ch.headwearColor || '#dc2626'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = headR * 0.07;
        ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.3, headR * 0.8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.3, headR * 0.58, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        circle(ctx, cx + headR * 0.85, headCY - headR * 0.62, headR * 0.22,
          shade(ch.headwearColor || '#dc2626', 0.8));
        poly(ctx, [[cx + headR * 0.8, headCY - headR * 0.5], [cx + headR * 1.05, headCY - headR * 0.42],
          [cx + headR * 1.0, headCY + headR * 0.5], [cx + headR * 0.78, headCY + headR * 0.4]],
          shade(ch.headwearColor || '#dc2626', 0.88));
      } else if (hw === 'scarf') {
        var scCol = ch.headwearColor || lightC;
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.14, headR * 1.08, Math.PI * 0.95, Math.PI * 2.05);
        ctx.lineTo(cx + headR * 1.18, shoulderY + bodyH * 0.1);
        ctx.quadraticCurveTo(cx, shoulderY + bodyH * 0.2, cx - headR * 1.18, shoulderY + bodyH * 0.1);
        ctx.closePath(); ctx.globalAlpha = 0.92; ctx.fillStyle = scCol; ctx.fill();
        ctx.globalAlpha = 1;
        headPath40(ctx, cx, headCY + headR * 0.04, headR * 0.93, ch.faceShape || 'round');
        ctx.fillStyle = skinFill40(ctx, cx, headCY, headR, skin); ctx.fill();
        ctx.strokeStyle = shade(scCol, 0.75); ctx.lineWidth = headR * 0.07;
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.14, headR * 1.0, Math.PI * 1.06, Math.PI * 1.94);
        ctx.stroke();
      } else if (hw === 'cap') {
        ctx.beginPath();
        ctx.arc(cx, headCY - headR * 0.3, headR * 0.98, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = hwCol; ctx.fill();
        ellipse(ctx, cx + dir * headR * 0.95, headCY - headR * 0.3,
          headR * 0.55, headR * 0.14, shade(hwCol, 0.75));
        circle(ctx, cx, headCY - headR * 1.26, headR * 0.11, shade(hwCol, 0.7));
      } else if (hw === 'crown') {
        poly(ctx, [
          [cx - headR * 0.78, headCY - headR * 0.62], [cx - headR * 0.78, headCY - headR * 1.35],
          [cx - headR * 0.4, headCY - headR * 0.92], [cx, headCY - headR * 1.5],
          [cx + headR * 0.4, headCY - headR * 0.92], [cx + headR * 0.78, headCY - headR * 1.35],
          [cx + headR * 0.78, headCY - headR * 0.62]
        ], '#facc15');
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx - headR * 0.78, headCY - headR * 0.72, headR * 1.56, headR * 0.16);
        circle(ctx, cx, headCY - headR * 0.92, headR * 0.13, '#dc2626');
        circle(ctx, cx - headR * 0.45, headCY - headR * 0.82, headR * 0.1, '#2563eb');
        circle(ctx, cx + headR * 0.45, headCY - headR * 0.82, headR * 0.1, '#059669');
      } else if (hw === 'flower') {
        for (var fli = 0; fli <= 8; fli++) {
          var fla = Math.PI * (1.08 + fli * 0.105);
          var flx = cx + Math.cos(fla) * headR * 0.98;
          var fly = headCY - headR * 0.18 + Math.sin(fla) * headR * 0.98;
          circle(ctx, flx, fly, headR * 0.17,
            ['#f472b6', '#facc15', '#ffffff', '#fb923c'][fli % 4]);
          circle(ctx, flx, fly, headR * 0.07, '#fef08a');
        }
      }
    }

    drawFace(ctx, cx, headCY + headR * 0.06, headR * 0.92, ch, t);

    /* Phase 40 earrings + flower clip (hidden under hijab/burqa/niqab) */
    var earsCovered40 = ['hijab', 'burqa', 'burqa-niqab', 'madrasa-girl', 'village-burqa'].indexOf(ch.outfit) >= 0
      || ['hijab', 'hijab-drape', 'hijab-pin', 'burqa', 'niqab', 'scarf'].indexOf(ch.headwear) >= 0;
    if (ch.accessories && ch.accessories.earrings && !earsCovered40) {
      [-1, 1].forEach(function (sd) {
        var exx = cx + sd * headR * 0.99;
        circle(ctx, exx, headCY + headR * 0.34, headR * 0.07, '#facc15');
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = headR * 0.035;
        ctx.beginPath(); ctx.arc(exx, headCY + headR * 0.5, headR * 0.11, 0, Math.PI * 2); ctx.stroke();
        circle(ctx, exx, headCY + headR * 0.63, headR * 0.055, '#db2777');
        sparkle41(ctx, exx + sd * headR * 0.07, headCY + headR * 0.3, headR * 0.09);
      });
    }
    if (ch.accessories && ch.accessories.flowerClip && !earsCovered40) {
      var fcx = cx + headR * 0.72, fcy = headCY - headR * 0.78;
      for (var fpi = 0; fpi < 5; fpi++) {
        var fpa = fpi / 5 * Math.PI * 2;
        circle(ctx, fcx + Math.cos(fpa) * headR * 0.13, fcy + Math.sin(fpa) * headR * 0.13,
          headR * 0.11, '#f472b6');
      }
      circle(ctx, fcx, fcy, headR * 0.09, '#fde047');
    }

    /* Phase 36: age wrinkles (stages 5-7) */
    if (ch.ageStage >= 5 && ch.outfit !== 'burqa-niqab') {
      ctx.strokeStyle = 'rgba(90,50,20,0.5)'; ctx.lineWidth = headR * 0.04;
      ctx.lineCap = 'round';
      var wrN = ch.ageStage - 4;
      for (var wri = 0; wri < wrN; wri++) {
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.42, headCY - headR * (0.52 - wri * 0.13));
        ctx.quadraticCurveTo(cx, headCY - headR * (0.6 - wri * 0.13),
          cx + headR * 0.42, headCY - headR * (0.52 - wri * 0.13));
        ctx.stroke();
      }
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.34, headCY + headR * 0.34);
        ctx.quadraticCurveTo(cx + sd * headR * 0.52, headCY + headR * 0.52,
          cx + sd * headR * 0.44, headCY + headR * 0.68);
        ctx.stroke();
        if (ch.ageStage >= 6) {
          /* crow's feet */
          for (var cfi = 0; cfi < 2; cfi++) {
            ctx.beginPath();
            ctx.moveTo(cx + sd * headR * 0.58, headCY + headR * (0.02 + cfi * 0.09));
            ctx.lineTo(cx + sd * headR * 0.78, headCY + headR * (-0.04 + cfi * 0.13));
            ctx.stroke();
          }
        }
      });
    }
    /* Phase 36/40: niqab — veil covers all but the eyes (outfit or headwear) */
    if (ch.outfit === 'burqa-niqab' || ch.headwear === 'niqab') {
      var veilCol = ch.headwear === 'niqab' && ch.headwearColor
        ? shade(ch.headwearColor, 0.85) : shade(main, 0.8);
      ctx.beginPath();
      ctx.moveTo(cx - headR * 0.96, headCY + headR * 0.22);
      ctx.lineTo(cx + headR * 0.96, headCY + headR * 0.22);
      ctx.bezierCurveTo(cx + headR * 1.0, headCY + headR * 0.95,
        cx + headR * 0.62, headCY + headR * 1.42, cx, headCY + headR * 1.46);
      ctx.bezierCurveTo(cx - headR * 0.62, headCY + headR * 1.42,
        cx - headR * 1.0, headCY + headR * 0.95, cx - headR * 0.96, headCY + headR * 0.22);
      ctx.closePath(); ctx.fillStyle = veilCol; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,' + (0.18 * styleShadeMul()) + ')';
      ctx.lineWidth = headR * 0.05; ctx.lineCap = 'round';
      [-0.45, 0, 0.45].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * headR, headCY + headR * 0.42);
        ctx.quadraticCurveTo(cx + off * headR * 1.15, headCY + headR * 0.95,
          cx + off * headR * 0.7, headCY + headR * 1.34);
        ctx.stroke();
      });
      ctx.fillStyle = shade(veilCol, 0.82);
      rr(ctx, cx - headR * 0.96, headCY + headR * 0.2, headR * 1.92, headR * 0.13, headR * 0.06);
      ctx.fill();
      /* redraw eyes in the opening */
      var nEyeY = headCY - headR * 0.02;
      ctx.fillStyle = skin;
      rr(ctx, cx - headR * 0.72, nEyeY - headR * 0.24, headR * 1.44, headR * 0.44, headR * 0.2);
      ctx.fill();
      [-1, 1].forEach(function (sd) {
        ellipse(ctx, cx + sd * headR * 0.34, nEyeY, headR * 0.1, headR * 0.12, '#26221f');
        circle(ctx, cx + sd * headR * 0.37, nEyeY - headR * 0.04, headR * 0.035, '#ffffff');
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = headR * 0.06; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.34 - headR * 0.15, nEyeY - headR * 0.24);
        ctx.quadraticCurveTo(cx + sd * headR * 0.34, nEyeY - headR * 0.33,
          cx + sd * headR * 0.34 + headR * 0.15, nEyeY - headR * 0.24);
        ctx.stroke();
      });
      if (ch.glasses) {
        ctx.strokeStyle = '#334155'; ctx.lineWidth = headR * 0.05;
        [-1, 1].forEach(function (sd) {
          ctx.beginPath(); ctx.arc(cx + sd * headR * 0.34, nEyeY, headR * 0.23, 0, Math.PI * 2); ctx.stroke();
        });
      }
    }

    if (scaled37) ctx.restore();
    return { cx: cx, headTopY: headCY - headR * 1.25, headR: headR, bodyH: bodyH };
  }

  /* ---------- animals (Phase 27, original simple shapes) ---------- */
  /* ---------- Phase 37 species (original parametric, face-to-face) ----------
     Panda, pig, owl, duck, frog, robot, alien, monster, dragon, ghost.
     Same stage contract as drawAnimal36: biped, speaking mouth from
     ch._mouth, walk/run crossing via ch._progress, wave/happy/talk arms,
     walk styles change gait. Build/height/headwear/held-item/blush/eyes
     honoured like humans where they make sense. */
  var SPECIES37_KINDS = ['panda', 'pig', 'owl', 'duck', 'frog', 'robot',
    'alien', 'monster', 'dragon', 'ghost'];
  function drawSpecies37(ctx, W, H, groundY, ch, t) {
    var kind = ch.kind;
    var ageScale = ch.ageStageExplicit
      ? AGE_STAGES[clamp(ch.ageStage == null ? 4 : ch.ageStage, 0, 7)].scale : 1;
    var bodyH = H * 0.42 * ch.scale * ageScale;
    var cx = ch.x * W;
    var dir = ch.flip ? -1 : 1;
    var action = ch.action || 'idle';
    var walking = action === 'walk', running = action === 'run';
    var ws = ch.walkStyle || 'normal';
    var walkFreq = ws === 'hurried' ? 11.5 : ws === 'hopping' ? 6.4
      : ws === 'proud' ? 5.2 : ws === 'slow' ? 3.6
      : ws === 'sneaky' ? 8.6 : ws === 'with-stick' ? 5.6 : 7;
    if ((walking || running) && typeof ch._progress === 'number') {
      cx += dir * (clamp(ch._progress, 0, 1) - 0.5) * W * (running ? 0.58 : 0.38);
      cx = clamp(cx, W * 0.07, W * 0.93);
    }
    var swing = running ? Math.sin(t * 11)
      : walking ? Math.sin(t * walkFreq) : 0;
    var bob = running ? Math.abs(Math.sin(t * 11)) * bodyH * 0.04
      : walking ? (ws === 'hopping' ? Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.085
        : ws === 'sneaky' ? Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.008
        : Math.abs(Math.sin(t * walkFreq)) * bodyH * 0.024)
      : kind === 'ghost' ? Math.sin(t * 2.1 + cx) * bodyH * 0.03 + bodyH * 0.03
      : action === 'laugh' ? Math.abs(Math.sin(t * 9)) * bodyH * 0.02
      : Math.sin(t * 2.4 + cx) * bodyH * 0.01;
    var feetY = groundY + H * 0.055 - bob;
    var main = ch.color, darkC = shade(main, 0.68), lightC = shade(main, 1.3);
    var widthMul = ch.build === 'thin' ? 0.8 : ch.build === 'slim' ? 0.9
      : ch.build === 'athletic' ? 1.1 : ch.build === 'chubby' ? 1.28
      : ch.build === 'heavy' ? 1.42 : 1;
    var heightMul = (typeof ch.heightScale === 'number' && ch.heightScale > 0)
      ? ch.heightScale : 1;
    var scaled = widthMul !== 1 || heightMul !== 1;
    if (scaled) {
      ctx.save();
      ctx.translate(cx, feetY); ctx.scale(widthMul, heightMul);
      ctx.translate(-cx, -feetY);
    }
    contactShadow(ctx, cx, groundY, H, bodyH, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    var headR = bodyH * (kind === 'alien' ? 0.23 : kind === 'owl' ? 0.21
      : kind === 'frog' ? 0.2 : 0.19);
    var headCY = feetY - bodyH * 0.74;
    var bodyCY = feetY - bodyH * 0.32;
    var mOpen = ch._mouth ? ch._mouth.open : 0;
    var speaking = !!ch._mouth || action === 'talk';
    if (speaking && !ch._mouth) mOpen = mouthAt(t, cx * 0.001).open;

    function eye(x, y, r, col) {
      var rr2 = ch.eyeStyle === 'big' ? r * 1.55 : ch.eyeStyle === 'wide' ? r * 1.25 : r;
      var lid = ch.eyeStyle === 'sleepy' ? 0.35 : ch.eyeStyle === 'half' ? 0.55 : 1;
      if (ch.eyeStyle === 'dot') { circle(ctx, x, y, rr2 * 0.55, col || '#26221f'); return; }
      ellipse(ctx, x, y, rr2 * 0.92, Math.max(rr2 * lid, rr2 * 0.12), '#ffffff');
      if (lid > 0.25) {
        circle(ctx, x, y, rr2 * 0.58, col || '#4a2c17');
        circle(ctx, x, y, rr2 * 0.32, '#1c1410');
        circle(ctx, x + rr2 * 0.22, y - rr2 * 0.26, rr2 * 0.2, '#ffffff');
        if (ch.eyeStyle === 'starry') circle(ctx, x - rr2 * 0.2, y + rr2 * 0.2, rr2 * 0.14, '#fde047');
      }
      ctx.strokeStyle = 'rgba(38,34,31,0.8)'; ctx.lineWidth = Math.max(1.2, rr2 * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(x, y, rr2 * 0.92, Math.max(rr2 * lid, rr2 * 0.12), 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    function mouth(x, y, w) {
      if (speaking && mOpen > 0.05) {
        ellipse(ctx, x, y, w, w * (0.25 + 0.75 * mOpen), '#7f1d1d');
        if (mOpen > 0.45) ellipse(ctx, x, y + w * 0.35, w * 0.55, w * 0.3, '#f28b82');
      } else if (action === 'laugh' || ch.expression === 'happy') {
        ctx.beginPath(); ctx.arc(x, y - w * 0.4, w * 1.15, Math.PI * 0.12, Math.PI * 0.88);
        ctx.closePath(); ctx.fillStyle = '#7f1d1d'; ctx.fill();
      } else {
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = Math.max(2, w * 0.28);
        ctx.beginPath(); ctx.arc(x, y - w * 0.3, w, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
      }
    }
    function cheeks(y) {
      if (ch.blush === false) return;
      ctx.globalAlpha = ch.blush === true ? 0.8 : 0.35;
      ellipse(ctx, cx - headR * 0.62, y, headR * 0.18, headR * 0.11, '#f28b82');
      ellipse(ctx, cx + headR * 0.62, y, headR * 0.18, headR * 0.11, '#f28b82');
      ctx.globalAlpha = 1;
    }
    /* arms/wings with action poses; returns right-hand point for held item */
    function arms(armCol, pawCol, wing) {
      var shY = bodyCY - bodyH * 0.1;
      var waveA = Math.sin(t * 6) * 0.4;
      var gest = Math.sin(t * 3.4 + cx * 0.01) * 0.3;
      var handR = null;
      [-1, 1].forEach(function (sd) {
        var sx = cx + sd * bodyH * 0.19, sy = shY;
        var hx, hy;
        if (action === 'wave' && sd === dir) {
          hx = sx + sd * bodyH * 0.16; hy = sy - bodyH * 0.3 + waveA * bodyH * 0.05;
        } else if (action === 'laugh') {
          hx = sx + sd * bodyH * 0.2; hy = sy - bodyH * 0.22;
        } else if (walking || running) {
          var sw = swing * (ws === 'sneaky' ? 0.4 : ws === 'proud' ? 1.3 : 1);
          hx = sx + sd * bodyH * 0.08 + (sd > 0 ? sw : -sw) * bodyH * 0.09;
          hy = sy + bodyH * (ws === 'hopping' ? 0.02 : 0.24);
          if (ws === 'hopping') hx = sx + sd * bodyH * 0.24;
        } else if (speaking) {
          hx = sx + sd * bodyH * 0.14;
          hy = sy + bodyH * 0.16 + (sd > 0 ? gest : -gest) * bodyH * 0.09;
        } else {
          hx = sx + sd * bodyH * 0.1;
          hy = sy + bodyH * 0.24 + Math.sin(t * 2.4 + sd) * bodyH * 0.012;
        }
        if (wing) {
          var flap = (walking || action === 'laugh') ? Math.sin(t * 9) * bodyH * 0.05 : 0;
          ellipse(ctx, (sx + hx) / 2, (sy + hy) / 2 + flap * sd,
            bodyH * 0.085, bodyH * 0.17, armCol);
        } else {
          ctx.strokeStyle = armCol; ctx.lineWidth = bodyH * 0.062;
          ctx.beginPath(); ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + sd * bodyH * 0.07, (sy + hy) / 2, hx, hy);
          ctx.stroke();
          circle(ctx, hx, hy, bodyH * 0.042, pawCol);
        }
        if (sd === 1) handR = { x: hx, y: hy };
      });
      return handR;
    }
    function legs(legCol, footCol) {
      if (kind === 'ghost') return;
      var amp = ws === 'hopping' ? 0.3 : ws === 'sneaky' ? 0.45
        : ws === 'proud' ? 1.3 : ws === 'slow' ? 0.55 : 1;
      [-1, 1].forEach(function (sd) {
        var fx = cx + sd * bodyH * 0.11
          + ((walking || running) ? (sd > 0 ? swing : -swing) * bodyH * 0.09 * amp : 0);
        var fy = feetY - ((walking || running)
          ? Math.max(0, sd > 0 ? -swing : swing) * bodyH * 0.035 * amp : 0);
        ctx.strokeStyle = legCol; ctx.lineWidth = bodyH * 0.07;
        ctx.beginPath();
        ctx.moveTo(cx + sd * bodyH * 0.1, bodyCY + bodyH * 0.12);
        ctx.lineTo(fx, fy - bodyH * 0.02);
        ctx.stroke();
        ellipse(ctx, fx + dir * bodyH * 0.02, fy, bodyH * 0.062, bodyH * 0.027, footCol);
      });
    }
    function held(handR) {
      var item = ch.heldItem && ch.heldItem !== 'none' ? ch.heldItem
        : (walking && ws === 'with-stick' ? 'stick' : 'none');
      if (item === 'none' || !handR) return;
      var hx = handR.x, hy = handR.y, u = bodyH;
      var acc = ch.color3 || '#b45309';
      if (item === 'stick') {
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = u * 0.024;
        ctx.beginPath(); ctx.moveTo(hx, hy - u * 0.14);
        ctx.lineTo(hx + dir * u * 0.09, feetY); ctx.stroke();
      } else if (item === 'bag') {
        rr(ctx, hx - u * 0.02, hy + u * 0.02, u * 0.17, u * 0.16, u * 0.025);
        ctx.fillStyle = acc; ctx.fill();
        circle(ctx, hx + u * 0.065, hy + u * 0.09, u * 0.02, '#facc15');
      } else if (item === 'camera') {
        rr(ctx, hx - u * 0.02, hy - u * 0.05, u * 0.17, u * 0.12, u * 0.02);
        ctx.fillStyle = '#1e293b'; ctx.fill();
        circle(ctx, hx + u * 0.065, hy + u * 0.01, u * 0.04, '#38bdf8');
      } else if (item === 'phone') {
        rr(ctx, hx - u * 0.035, hy - u * 0.085, u * 0.07, u * 0.17, u * 0.016);
        ctx.fillStyle = '#1e293b'; ctx.fill();
        rr(ctx, hx - u * 0.026, hy - u * 0.07, u * 0.052, u * 0.13, u * 0.01);
        ctx.fillStyle = '#7dd3fc'; ctx.fill();
      } else if (item === 'book') {
        rr(ctx, hx - u * 0.02, hy - u * 0.09, u * 0.15, u * 0.19, u * 0.014);
        ctx.fillStyle = acc; ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(hx, hy - u * 0.075, u * 0.11, u * 0.16);
      } else if (item === 'umbrella') {
        var uy = hy - u * 0.34;
        ctx.strokeStyle = '#475569'; ctx.lineWidth = u * 0.018;
        ctx.beginPath(); ctx.moveTo(hx, hy + u * 0.05); ctx.lineTo(hx, uy); ctx.stroke();
        ctx.beginPath(); ctx.arc(hx, uy, u * 0.3, Math.PI, 0); ctx.closePath();
        ctx.fillStyle = acc; ctx.fill();
      } else if (item === 'basket') {
        poly(ctx, [[hx - u * 0.06, hy + u * 0.03], [hx + u * 0.16, hy + u * 0.03],
          [hx + u * 0.135, hy + u * 0.18], [hx - u * 0.035, hy + u * 0.18]], '#b45309');
        circle(ctx, hx + u * 0.02, hy + u * 0.015, u * 0.032, '#dc2626');
        circle(ctx, hx + u * 0.09, hy + u * 0.01, u * 0.034, '#f59e0b');
      }
    }
    function sash() {
      if (!ch.color3 || kind === 'ghost') return;
      ctx.fillStyle = ch.color3;
      ctx.fillRect(cx - bodyH * 0.2, bodyCY + bodyH * 0.1, bodyH * 0.4, bodyH * 0.05);
    }
    function headwearTop() {
      /* tupi/pagri/cap/crown/flower sit on any species head; hijab/burqa
         frame the face (drawn as a ring + drape behind the head is skipped
         here — ring only, face stays fully visible). */
      var hw = ch.headwear;
      if (!hw || hw === 'none') return;
      var col = ch.color3 || main;
      if (hw === 'hijab' || hw === 'burqa') {
        ctx.beginPath();
        ctx.arc(cx, headCY, headR * 1.18, 0, Math.PI * 2);
        ctx.arc(cx, headCY + headR * 0.05, headR * 0.98, 0, Math.PI * 2, true);
        ctx.fillStyle = hw === 'burqa' ? shade(col, 0.72) : col;
        ctx.fill();
        poly(ctx, [[cx - headR * 1.18, headCY + headR * 0.4],
          [cx + headR * 1.18, headCY + headR * 0.4],
          [cx + headR * 1.35, bodyCY + bodyH * 0.05],
          [cx - headR * 1.35, bodyCY + bodyH * 0.05]],
          hw === 'burqa' ? shade(col, 0.72) : col);
        /* re-open the face area below the chin line is body; face untouched */
      } else if (hw === 'tupi') {
        ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.3, headR * 0.92, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.fillStyle = ch.color3 || '#e2e8f0';
        ctx.fillRect(cx - headR * 0.92, headCY - headR * 0.38, headR * 1.84, headR * 0.14);
      } else if (hw === 'pagri') {
        var pc = ch.color3 || '#b45309';
        ellipse(ctx, cx, headCY - headR * 0.66, headR * 1.06, headR * 0.7, pc);
        circle(ctx, cx + headR * 0.52, headCY - headR * 1.2, headR * 0.29, shade(pc, 1.15));
        circle(ctx, cx, headCY - headR * 0.8, headR * 0.13, '#facc15');
      } else if (hw === 'cap') {
        ctx.beginPath(); ctx.arc(cx, headCY - headR * 0.32, headR * 0.96, Math.PI, 0);
        ctx.closePath(); ctx.fillStyle = col; ctx.fill();
        ellipse(ctx, cx + dir * headR * 0.92, headCY - headR * 0.32,
          headR * 0.54, headR * 0.13, shade(col, 0.75));
      } else if (hw === 'crown') {
        poly(ctx, [[cx - headR * 0.76, headCY - headR * 0.66],
          [cx - headR * 0.76, headCY - headR * 1.36], [cx - headR * 0.38, headCY - headR * 0.94],
          [cx, headCY - headR * 1.52], [cx + headR * 0.38, headCY - headR * 0.94],
          [cx + headR * 0.76, headCY - headR * 1.36], [cx + headR * 0.76, headCY - headR * 0.66]],
          '#facc15');
        circle(ctx, cx, headCY - headR * 0.94, headR * 0.12, '#dc2626');
      } else if (hw === 'flower') {
        for (var fi = 0; fi <= 8; fi++) {
          var fa = Math.PI * (1.08 + fi * 0.105);
          circle(ctx, cx + Math.cos(fa) * headR * 0.98,
            headCY - headR * 0.16 + Math.sin(fa) * headR * 0.98, headR * 0.16,
            ['#f472b6', '#facc15', '#ffffff', '#fb923c'][fi % 4]);
        }
      }
    }

    var handR = null;
    if (kind === 'panda') {
      legs('#1f2937', '#111827');
      ellipse(ctx, cx, bodyCY, bodyH * 0.24, bodyH * 0.25, '#f8fafc');
      ellipse(ctx, cx, bodyCY + bodyH * 0.06, bodyH * 0.15, bodyH * 0.17, '#ffffff');
      handR = arms('#1f2937', '#111827', false);
      sash();
      circle(ctx, cx - headR * 0.82, headCY - headR * 0.78, headR * 0.42, '#1f2937');
      circle(ctx, cx + headR * 0.82, headCY - headR * 0.78, headR * 0.42, '#1f2937');
      circle(ctx, cx, headCY, headR, '#ffffff');
      ellipse(ctx, cx - headR * 0.4, headCY - headR * 0.14, headR * 0.3, headR * 0.42, '#1f2937');
      ellipse(ctx, cx + headR * 0.4, headCY - headR * 0.14, headR * 0.3, headR * 0.42, '#1f2937');
      eye(cx - headR * 0.4, headCY - headR * 0.16, headR * 0.11, '#ffffff');
      eye(cx + headR * 0.4, headCY - headR * 0.16, headR * 0.11, '#ffffff');
      ellipse(ctx, cx, headCY + headR * 0.3, headR * 0.16, headR * 0.11, '#1f2937');
      mouth(cx, headCY + headR * 0.56, headR * 0.2);
      cheeks(headCY + headR * 0.38);
    } else if (kind === 'pig') {
      /* curly tail */
      ctx.strokeStyle = '#f472b6'; ctx.lineWidth = bodyH * 0.026;
      ctx.beginPath();
      ctx.arc(cx - dir * bodyH * 0.27, bodyCY - bodyH * 0.02, bodyH * 0.055,
        Math.PI * 0.2, Math.PI * 2.3);
      ctx.stroke();
      legs('#f9a8d4', '#ec4899');
      ellipse(ctx, cx, bodyCY, bodyH * 0.25, bodyH * 0.24, '#fbcfe8');
      ellipse(ctx, cx, bodyCY + bodyH * 0.07, bodyH * 0.16, bodyH * 0.16, '#fdf2f8');
      handR = arms('#f9a8d4', '#ec4899', false);
      sash();
      [-1, 1].forEach(function (sd) {
        poly(ctx, [[cx + sd * headR * 0.55, headCY - headR * 0.72],
          [cx + sd * headR * 1.05, headCY - headR * 1.05],
          [cx + sd * headR * 1.0, headCY - headR * 0.35]], '#f9a8d4');
        poly(ctx, [[cx + sd * headR * 0.68, headCY - headR * 0.66],
          [cx + sd * headR * 0.95, headCY - headR * 0.9],
          [cx + sd * headR * 0.9, headCY - headR * 0.46]], '#f472b6');
      });
      circle(ctx, cx, headCY, headR, '#fbcfe8');
      eye(cx - headR * 0.38, headCY - headR * 0.24, headR * 0.12);
      eye(cx + headR * 0.38, headCY - headR * 0.24, headR * 0.12);
      ellipse(ctx, cx, headCY + headR * 0.3, headR * 0.42, headR * 0.32, '#f9a8d4');
      ellipse(ctx, cx - headR * 0.16, headCY + headR * 0.3, headR * 0.09, headR * 0.14, '#be185d');
      ellipse(ctx, cx + headR * 0.16, headCY + headR * 0.3, headR * 0.09, headR * 0.14, '#be185d');
      if (speaking) mouth(cx, headCY + headR * 0.72, headR * 0.18);
      cheeks(headCY + headR * 0.34);
    } else if (kind === 'owl') {
      legs('#b45309', '#92400e');
      ellipse(ctx, cx, bodyCY, bodyH * 0.23, bodyH * 0.26, main);
      ellipse(ctx, cx, bodyCY + bodyH * 0.07, bodyH * 0.15, bodyH * 0.17, lightC);
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.014;
      for (var ow = 0; ow < 3; ow++) {
        ctx.beginPath();
        ctx.arc(cx, bodyCY - bodyH * 0.02 + ow * bodyH * 0.09, bodyH * 0.09,
          Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
      handR = arms(darkC, darkC, true);
      sash();
      [-1, 1].forEach(function (sd) {
        poly(ctx, [[cx + sd * headR * 0.95, headCY - headR * 0.45],
          [cx + sd * headR * 0.72, headCY - headR * 1.3],
          [cx + sd * headR * 0.3, headCY - headR * 0.85]], darkC);
      });
      circle(ctx, cx, headCY, headR, main);
      circle(ctx, cx - headR * 0.42, headCY - headR * 0.12, headR * 0.44, '#fffbeb');
      circle(ctx, cx + headR * 0.42, headCY - headR * 0.12, headR * 0.44, '#fffbeb');
      eye(cx - headR * 0.42, headCY - headR * 0.12, headR * 0.17);
      eye(cx + headR * 0.42, headCY - headR * 0.12, headR * 0.17);
      poly(ctx, [[cx - headR * 0.2, headCY + headR * 0.28],
        [cx + headR * 0.2, headCY + headR * 0.28],
        [cx, headCY + headR * (0.58 + (speaking ? mOpen * 0.3 : 0))]], '#f59e0b');
      cheeks(headCY + headR * 0.42);
    } else if (kind === 'duck') {
      legs('#f59e0b', '#d97706');
      ellipse(ctx, cx, bodyCY, bodyH * 0.24, bodyH * 0.24, main);
      ellipse(ctx, cx, bodyCY + bodyH * 0.07, bodyH * 0.15, bodyH * 0.16, lightC);
      handR = arms(darkC, darkC, true);
      sash();
      circle(ctx, cx, headCY, headR, main);
      /* head tuft */
      ctx.strokeStyle = darkC; ctx.lineWidth = headR * 0.09;
      [-0.25, 0, 0.25].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(cx + off * headR, headCY - headR * 0.92);
        ctx.quadraticCurveTo(cx + off * headR * 1.6, headCY - headR * 1.3,
          cx + off * headR * 2.1, headCY - headR * 1.18);
        ctx.stroke();
      });
      eye(cx - headR * 0.38, headCY - headR * 0.26, headR * 0.13);
      eye(cx + headR * 0.38, headCY - headR * 0.26, headR * 0.13);
      /* flat bill, opens while speaking */
      ellipse(ctx, cx, headCY + headR * 0.3, headR * 0.62, headR * 0.3, '#f59e0b');
      ellipse(ctx, cx, headCY + headR * (0.48 + (speaking ? mOpen * 0.22 : 0)),
        headR * 0.5, headR * 0.2, '#d97706');
      circle(ctx, cx - headR * 0.2, headCY + headR * 0.24, headR * 0.06, '#92400e');
      circle(ctx, cx + headR * 0.2, headCY + headR * 0.24, headR * 0.06, '#92400e');
      cheeks(headCY + headR * 0.3);
    } else if (kind === 'frog') {
      legs('#16a34a', '#15803d');
      ellipse(ctx, cx, bodyCY, bodyH * 0.25, bodyH * 0.23, '#22c55e');
      ellipse(ctx, cx, bodyCY + bodyH * 0.07, bodyH * 0.16, bodyH * 0.16, '#dcfce7');
      handR = arms('#16a34a', '#22c55e', false);
      sash();
      ellipse(ctx, cx, headCY + headR * 0.12, headR * 1.12, headR * 0.88, '#22c55e');
      [-1, 1].forEach(function (sd) {
        circle(ctx, cx + sd * headR * 0.52, headCY - headR * 0.72, headR * 0.34, '#22c55e');
        circle(ctx, cx + sd * headR * 0.52, headCY - headR * 0.72, headR * 0.26, '#ffffff');
        eye(cx + sd * headR * 0.52, headCY - headR * 0.72, headR * 0.15);
      });
      circle(ctx, cx - headR * 0.18, headCY + headR * 0.05, headR * 0.05, '#15803d');
      circle(ctx, cx + headR * 0.18, headCY + headR * 0.05, headR * 0.05, '#15803d');
      if (speaking && mOpen > 0.05) {
        ellipse(ctx, cx, headCY + headR * 0.5, headR * 0.5,
          headR * (0.1 + 0.3 * mOpen), '#7f1d1d');
      } else {
        ctx.strokeStyle = '#14532d'; ctx.lineWidth = headR * 0.07;
        ctx.beginPath();
        ctx.arc(cx, headCY + headR * 0.08, headR * 0.72, Math.PI * 0.18, Math.PI * 0.82);
        ctx.stroke();
      }
      cheeks(headCY + headR * 0.42);
    } else if (kind === 'robot') {
      legs('#64748b', '#334155');
      rr(ctx, cx - bodyH * 0.21, bodyCY - bodyH * 0.24, bodyH * 0.42, bodyH * 0.46, bodyH * 0.05);
      ctx.fillStyle = main; ctx.fill();
      rr(ctx, cx - bodyH * 0.14, bodyCY - bodyH * 0.16, bodyH * 0.28, bodyH * 0.2, bodyH * 0.03);
      ctx.fillStyle = '#0f172a'; ctx.fill();
      /* chest lights blink with time */
      ['#22c55e', '#facc15', '#38bdf8'].forEach(function (c, i) {
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 3 + i * 2.1));
        circle(ctx, cx - bodyH * 0.08 + i * bodyH * 0.08, bodyCY - bodyH * 0.06,
          bodyH * 0.026, c);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = darkC;
      ctx.fillRect(cx - bodyH * 0.14, bodyCY + bodyH * 0.1, bodyH * 0.28, bodyH * 0.035);
      handR = arms('#64748b', '#94a3b8', false);
      sash();
      /* neck + box head + antenna + ear dials */
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - bodyH * 0.05, headCY + headR * 0.85, bodyH * 0.1, bodyH * 0.09);
      rr(ctx, cx - headR * 1.02, headCY - headR * 0.95, headR * 2.04, headR * 1.85, headR * 0.32);
      ctx.fillStyle = lightC; ctx.fill();
      ctx.strokeStyle = darkC; ctx.lineWidth = headR * 0.06; ctx.stroke();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = headR * 0.09;
      ctx.beginPath(); ctx.moveTo(cx, headCY - headR * 0.95);
      ctx.lineTo(cx, headCY - headR * 1.45); ctx.stroke();
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 4));
      circle(ctx, cx, headCY - headR * 1.55, headR * 0.16, '#ef4444');
      ctx.globalAlpha = 1;
      circle(ctx, cx - headR * 1.08, headCY, headR * 0.2, darkC);
      circle(ctx, cx + headR * 1.08, headCY, headR * 0.2, darkC);
      /* LED eyes + speaker-grille mouth */
      [-1, 1].forEach(function (sd) {
        circle(ctx, cx + sd * headR * 0.42, headCY - headR * 0.22, headR * 0.21, '#0f172a');
        circle(ctx, cx + sd * headR * 0.42, headCY - headR * 0.22,
          headR * (ch.eyeStyle === 'sleepy' ? 0.07 : 0.13), '#22d3ee');
      });
      var grilleH = headR * (0.3 + (speaking ? mOpen * 0.35 : 0));
      rr(ctx, cx - headR * 0.42, headCY + headR * 0.32, headR * 0.84, grilleH, headR * 0.1);
      ctx.fillStyle = '#0f172a'; ctx.fill();
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = headR * 0.045;
      for (var gi = 1; gi <= 3; gi++) {
        ctx.beginPath();
        ctx.moveTo(cx - headR * 0.42 + gi * headR * 0.21, headCY + headR * 0.36);
        ctx.lineTo(cx - headR * 0.42 + gi * headR * 0.21, headCY + headR * 0.32 + grilleH - headR * 0.04);
        ctx.stroke();
      }
    } else if (kind === 'alien') {
      legs('#16a34a', '#15803d');
      ellipse(ctx, cx, bodyCY, bodyH * 0.2, bodyH * 0.24, '#4ade80');
      ellipse(ctx, cx, bodyCY + bodyH * 0.06, bodyH * 0.12, bodyH * 0.16, '#bbf7d0');
      handR = arms('#22c55e', '#4ade80', false);
      sash();
      /* antennae */
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = headR * 0.08;
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(cx + sd * headR * 0.4, headCY - headR * 0.95);
        ctx.quadraticCurveTo(cx + sd * headR * 0.75, headCY - headR * 1.45,
          cx + sd * headR * 0.95, headCY - headR * 1.35 + Math.sin(t * 3 + sd) * headR * 0.06);
        ctx.stroke();
        circle(ctx, cx + sd * headR * 0.95,
          headCY - headR * 1.35 + Math.sin(t * 3 + sd) * headR * 0.06, headR * 0.14, '#a3e635');
      });
      ellipse(ctx, cx, headCY, headR * 1.05, headR * 1.12, '#4ade80');
      ellipse(ctx, cx, headCY + headR * 0.62, headR * 0.55, headR * 0.5, '#4ade80');
      /* huge almond eyes */
      [-1, 1].forEach(function (sd) {
        ctx.save();
        ctx.translate(cx + sd * headR * 0.44, headCY - headR * 0.08);
        ctx.rotate(sd * -0.42);
        ellipse(ctx, 0, 0, headR * 0.34, headR * (ch.eyeStyle === 'sleepy' ? 0.16 : 0.46), '#052e16');
        circle(ctx, headR * 0.1, -headR * 0.16, headR * 0.09, '#ecfccb');
        ctx.restore();
      });
      circle(ctx, cx - headR * 0.1, headCY + headR * 0.42, headR * 0.045, '#15803d');
      circle(ctx, cx + headR * 0.1, headCY + headR * 0.42, headR * 0.045, '#15803d');
      mouth(cx, headCY + headR * 0.72, headR * 0.16);
      cheeks(headCY + headR * 0.5);
    } else if (kind === 'monster') {
      legs(darkC, shade(main, 0.5));
      ellipse(ctx, cx, bodyCY, bodyH * 0.26, bodyH * 0.26, main);
      ellipse(ctx, cx, bodyCY + bodyH * 0.08, bodyH * 0.16, bodyH * 0.17, lightC);
      /* spots */
      [[-0.14, -0.12], [0.16, -0.05], [-0.08, 0.14], [0.12, 0.16]].forEach(function (sp) {
        circle(ctx, cx + sp[0] * bodyH, bodyCY + sp[1] * bodyH, bodyH * 0.035, darkC);
      });
      handR = arms(darkC, lightC, false);
      sash();
      /* horns */
      [-1, 1].forEach(function (sd) {
        poly(ctx, [[cx + sd * headR * 0.62, headCY - headR * 0.78],
          [cx + sd * headR * 1.05, headCY - headR * 1.45],
          [cx + sd * headR * 1.12, headCY - headR * 0.6]], '#fef3c7');
      });
      circle(ctx, cx, headCY, headR * 1.06, main);
      /* one big friendly eye + small side eye */
      circle(ctx, cx - headR * 0.18, headCY - headR * 0.28, headR * 0.46, '#ffffff');
      eye(cx - headR * 0.18, headCY - headR * 0.28, headR * 0.2);
      circle(ctx, cx + headR * 0.62, headCY - headR * 0.42, headR * 0.24, '#ffffff');
      eye(cx + headR * 0.62, headCY - headR * 0.42, headR * 0.11);
      /* wide mouth with two soft fangs */
      var mw = headR * 0.62, mh = headR * (speaking ? 0.16 + mOpen * 0.4 : 0.3);
      ctx.beginPath();
      ctx.ellipse(cx, headCY + headR * 0.42, mw, mh, 0, 0, Math.PI);
      ctx.closePath(); ctx.fillStyle = '#581c87'; ctx.fill();
      poly(ctx, [[cx - mw * 0.62, headCY + headR * 0.42],
        [cx - mw * 0.34, headCY + headR * 0.42],
        [cx - mw * 0.48, headCY + headR * 0.42 + mh * 0.95]], '#ffffff');
      poly(ctx, [[cx + mw * 0.34, headCY + headR * 0.42],
        [cx + mw * 0.62, headCY + headR * 0.42],
        [cx + mw * 0.48, headCY + headR * 0.42 + mh * 0.95]], '#ffffff');
      cheeks(headCY + headR * 0.34);
    } else if (kind === 'dragon') {
      /* tail with arrow tip */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.055;
      ctx.beginPath();
      ctx.moveTo(cx - dir * bodyH * 0.18, bodyCY + bodyH * 0.1);
      ctx.quadraticCurveTo(cx - dir * bodyH * 0.46, bodyCY + bodyH * 0.2,
        cx - dir * bodyH * 0.5, bodyCY - bodyH * 0.08 + Math.sin(t * 3.4) * bodyH * 0.03);
      ctx.stroke();
      poly(ctx, [[cx - dir * bodyH * 0.5, bodyCY - bodyH * 0.2],
        [cx - dir * bodyH * 0.4, bodyCY - bodyH * 0.02],
        [cx - dir * bodyH * 0.6, bodyCY - bodyH * 0.02]], '#f59e0b');
      /* wings behind body */
      var flapD = Math.sin(t * (walking ? 10 : 4.5)) * bodyH * 0.06;
      [-1, 1].forEach(function (sd) {
        poly(ctx, [[cx + sd * bodyH * 0.12, bodyCY - bodyH * 0.18],
          [cx + sd * bodyH * 0.52, bodyCY - bodyH * 0.42 - flapD],
          [cx + sd * bodyH * 0.44, bodyCY - bodyH * 0.12 - flapD * 0.5],
          [cx + sd * bodyH * 0.3, bodyCY + bodyH * 0.02]], shade(main, 0.78));
        poly(ctx, [[cx + sd * bodyH * 0.14, bodyCY - bodyH * 0.14],
          [cx + sd * bodyH * 0.44, bodyCY - bodyH * 0.34 - flapD],
          [cx + sd * bodyH * 0.36, bodyCY - bodyH * 0.1 - flapD * 0.5]], lightC);
      });
      legs(darkC, shade(main, 0.5));
      ellipse(ctx, cx, bodyCY, bodyH * 0.24, bodyH * 0.25, main);
      ellipse(ctx, cx, bodyCY + bodyH * 0.06, bodyH * 0.14, bodyH * 0.18, '#fef9c3');
      ctx.strokeStyle = 'rgba(180,83,9,0.55)'; ctx.lineWidth = bodyH * 0.013;
      for (var ds = 0; ds < 3; ds++) {
        ctx.beginPath();
        ctx.arc(cx, bodyCY - bodyH * 0.04 + ds * bodyH * 0.1, bodyH * 0.1,
          Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
      handR = arms(darkC, lightC, false);
      sash();
      /* horns + ear fins */
      [-1, 1].forEach(function (sd) {
        poly(ctx, [[cx + sd * headR * 0.5, headCY - headR * 0.85],
          [cx + sd * headR * 0.82, headCY - headR * 1.5],
          [cx + sd * headR * 0.95, headCY - headR * 0.7]], '#fef3c7');
        poly(ctx, [[cx + sd * headR * 0.92, headCY - headR * 0.3],
          [cx + sd * headR * 1.4, headCY - headR * 0.55],
          [cx + sd * headR * 1.3, headCY + headR * 0.15]], shade(main, 0.78));
      });
      circle(ctx, cx, headCY, headR, main);
      eye(cx - headR * 0.38, headCY - headR * 0.28, headR * 0.14);
      eye(cx + headR * 0.38, headCY - headR * 0.28, headR * 0.14);
      ellipse(ctx, cx, headCY + headR * 0.42, headR * 0.58, headR * 0.42, lightC);
      circle(ctx, cx - headR * 0.24, headCY + headR * 0.3, headR * 0.07, darkC);
      circle(ctx, cx + headR * 0.24, headCY + headR * 0.3, headR * 0.07, darkC);
      /* tiny smoke puffs from nostrils */
      ctx.globalAlpha = 0.4;
      circle(ctx, cx - headR * 0.3, headCY + headR * 0.12 - (t % 1) * headR * 0.3,
        headR * 0.1, '#e2e8f0');
      circle(ctx, cx + headR * 0.3, headCY + headR * 0.12 - ((t + 0.5) % 1) * headR * 0.3,
        headR * 0.09, '#e2e8f0');
      ctx.globalAlpha = 1;
      mouth(cx, headCY + headR * 0.58, headR * 0.24);
      poly(ctx, [[cx - headR * 0.34, headCY + headR * 0.52],
        [cx - headR * 0.18, headCY + headR * 0.52],
        [cx - headR * 0.26, headCY + headR * 0.78]], '#ffffff');
      poly(ctx, [[cx + headR * 0.18, headCY + headR * 0.52],
        [cx + headR * 0.34, headCY + headR * 0.52],
        [cx + headR * 0.26, headCY + headR * 0.78]], '#ffffff');
      cheeks(headCY + headR * 0.36);
    } else { /* ghost — sweet sheet ghost */
      var gTop = headCY - headR * 1.05, gBot = feetY - bodyH * 0.04;
      ctx.beginPath();
      ctx.arc(cx, headCY, headR * 1.12, Math.PI, 0);
      ctx.lineTo(cx + headR * 1.12, gBot - bodyH * 0.05);
      var waves = 4;
      for (var wi = 0; wi < waves; wi++) {
        var wx1 = cx + headR * 1.12 - (wi + 0.5) * (headR * 2.24 / waves);
        var wx2 = cx + headR * 1.12 - (wi + 1) * (headR * 2.24 / waves);
        ctx.quadraticCurveTo(wx1, gBot + bodyH * 0.045
          + Math.sin(t * 5 + wi * 1.7) * bodyH * 0.014, wx2, gBot - bodyH * 0.05);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = ch.color && ch.color !== '#0d9488' ? lightC : '#f0f9ff';
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(125,211,252,0.8)'; ctx.lineWidth = headR * 0.05;
      ctx.stroke();
      handR = arms('rgba(224,242,254,0.95)', '#e0f2fe', false);
      eye(cx - headR * 0.38, headCY - headR * 0.12, headR * 0.15, '#1e3a5f');
      eye(cx + headR * 0.38, headCY - headR * 0.12, headR * 0.15, '#1e3a5f');
      if (speaking && mOpen > 0.05) {
        ellipse(ctx, cx, headCY + headR * 0.42, headR * 0.2,
          headR * (0.12 + 0.3 * mOpen), '#1e3a5f');
      } else {
        ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = headR * 0.06;
        ctx.beginPath();
        ctx.arc(cx, headCY + headR * 0.3, headR * 0.26, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
      cheeks(headCY + headR * 0.3);
      void gTop;
    }
    headwearTop();
    held(handR);
    if (scaled) ctx.restore();
    return { cx: cx, headTopY: headCY - headR * 1.6, headR: headR, bodyH: bodyH };
  }

  function drawAnimal(ctx, W, H, groundY, ch, t) {
    if (isClean43()) return drawCleanAnimal43(ctx, W, H, groundY, ch, t); /* Phase 43 */
    if (SPECIES37_KINDS.indexOf(ch.kind) >= 0) return drawSpecies37(ctx, W, H, groundY, ch, t);
    if (GHOST_KINDS.indexOf(ch.kind) >= 0) return drawGhost(ctx, W, H, groundY, ch, t);
    if (['shiyal', 'singho', 'khorgosh', 'banr', 'kochchop', 'kumir', 'valluk',
      'idur', 'bagh', 'kak', 'hati'].indexOf(ch.kind) >= 0)
      return drawAnimal36(ctx, W, H, groundY, ch, t);
    var bodyH = H * 0.42 * ch.scale;
    var cx = ch.x * W;
    var feetY = groundY + H * 0.055;
    var dir = ch.flip ? -1 : 1;
    var main = ch.color, darkC = shade(main, 0.7), lightC = shade(main, 1.3);
    /* Phase 37: legacy quadrupeds also cross the stage + bob by walk style */
    var walking37 = (ch.action === 'walk' || ch.action === 'run');
    if (walking37 && ch._progress != null) {
      var pr37 = Math.max(0, Math.min(1, ch._progress));
      cx = W * (dir > 0 ? 0.1 + 0.8 * pr37 : 0.9 - 0.8 * pr37);
    }
    var f37 = ch.walkStyle === 'hurried' ? 11.5 : ch.walkStyle === 'hopping' ? 6.4
      : ch.walkStyle === 'slow' ? 3.6 : ch.walkStyle === 'sneaky' ? 8.6 : 7;
    var bob = walking37
      ? -Math.abs(Math.sin(t * f37)) * bodyH
        * (ch.walkStyle === 'hopping' ? 0.085 : ch.walkStyle === 'sneaky' ? 0.008 : 0.03)
      : Math.sin(t * 3 + cx) * bodyH * 0.012;
    var mouth37 = null;
    contactShadow(ctx, cx, groundY, H, bodyH, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function eye(x, y, r) {
      ellipse(ctx, x, y, r * 1.05, r * 1.15, '#ffffff');
      circle(ctx, x, y, r * 0.68, '#4a2c17');
      circle(ctx, x, y, r * 0.38, '#1c1410');
      circle(ctx, x + r * 0.28, y - r * 0.32, r * 0.26, '#ffffff');
    }
    var headTopY = feetY - bodyH * 0.55;
    if (ch.kind === 'cat' || ch.kind === 'dog') {
      var bw = bodyH * 0.42, bh = bodyH * 0.26;
      var by = feetY - bh - bodyH * 0.1 + bob;
      /* tail */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.05;
      ctx.beginPath();
      ctx.moveTo(cx - dir * bw * 0.48, by + bh * 0.3);
      ctx.quadraticCurveTo(cx - dir * bw * 0.75, by - bh * 0.3,
        cx - dir * bw * 0.62, by - bh * (ch.kind === 'cat' ? 0.95 : 0.55) + Math.sin(t * 5) * bodyH * 0.02);
      ctx.stroke();
      /* legs */
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.055;
      [-0.34, -0.18, 0.2, 0.36].forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(cx + dir * bw * f, by + bh * 0.8);
        ctx.lineTo(cx + dir * bw * f, feetY); ctx.stroke();
      });
      ellipse(ctx, cx, by + bh / 2, bw / 2, bh / 2, main);
      ellipse(ctx, cx - bw * 0.14, by + bh * 0.3, bw * 0.26, bh * 0.2,
        'rgba(255,255,255,' + (0.2 * styleShadeMul()) + ')');
      ellipse(ctx, cx + bw * 0.3, by + bh * 0.68, bw * 0.18, bh * 0.26,
        'rgba(20,12,6,' + (0.13 * styleShadeMul()) + ')');
      if (ch.kind === 'cat') {
        ctx.strokeStyle = 'rgba(20,12,6,0.25)'; ctx.lineWidth = bodyH * 0.018; ctx.lineCap = 'round';
        [-0.22, -0.05, 0.12].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(cx + bw * off, by + bh * 0.12);
          ctx.quadraticCurveTo(cx + bw * (off + 0.04), by + bh * 0.4, cx + bw * off, by + bh * 0.62);
          ctx.stroke();
        });
      }
      ellipse(ctx, cx + dir * bw * 0.1, by + bh * 0.62, bw * 0.3, bh * 0.32, lightC);
      var hx = cx + dir * bw * 0.52, hy = by + bh * 0.12, hr = bodyH * 0.13;
      if (ch.kind === 'cat') {
        poly(ctx, [[hx - hr * 0.8, hy - hr * 0.55], [hx - hr * 0.55, hy - hr * 1.35], [hx - hr * 0.05, hy - hr * 0.8]], main);
        poly(ctx, [[hx + hr * 0.05, hy - hr * 0.8], [hx + hr * 0.55, hy - hr * 1.35], [hx + hr * 0.8, hy - hr * 0.55]], main);
        poly(ctx, [[hx - hr * 0.62, hy - hr * 0.72], [hx - hr * 0.52, hy - hr * 1.12], [hx - hr * 0.22, hy - hr * 0.78]], '#f9a8d4');
        poly(ctx, [[hx + hr * 0.22, hy - hr * 0.78], [hx + hr * 0.52, hy - hr * 1.12], [hx + hr * 0.62, hy - hr * 0.72]], '#f9a8d4');
      } else {
        ellipse(ctx, hx - hr * 0.85, hy + hr * 0.15, hr * 0.34, hr * 0.72, darkC);
        ellipse(ctx, hx + hr * 0.85, hy + hr * 0.15, hr * 0.34, hr * 0.72, darkC);
      }
      circle(ctx, hx, hy, hr, main);
      ellipse(ctx, hx + dir * hr * 0.35, hy + hr * 0.42, hr * 0.5, hr * 0.36, lightC);
      eye(hx - hr * 0.34, hy - hr * 0.18, hr * 0.13);
      eye(hx + hr * 0.34, hy - hr * 0.18, hr * 0.13);
      poly(ctx, [[hx + dir * hr * 0.55, hy + hr * 0.28], [hx + dir * hr * 0.85, hy + hr * 0.28],
        [hx + dir * hr * 0.7, hy + hr * 0.52]], ch.kind === 'cat' ? '#ec4899' : '#26221f');
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = hr * 0.07;
      ctx.beginPath(); ctx.arc(hx + dir * hr * 0.45, hy + hr * 0.5, hr * 0.28, Math.PI * 0.1, Math.PI * 0.8); ctx.stroke();
      if (ch.kind === 'cat') {
        ctx.strokeStyle = 'rgba(38,34,31,0.6)'; ctx.lineWidth = hr * 0.045;
        [-1, 1].forEach(function (sd) {
          for (var wi = 0; wi < 3; wi++) {
            ctx.beginPath();
            ctx.moveTo(hx + sd * hr * 0.45, hy + hr * (0.3 + wi * 0.14));
            ctx.lineTo(hx + sd * hr * 1.25, hy + hr * (0.18 + wi * 0.2));
            ctx.stroke();
          }
        });
      }
      headTopY = hy - hr * 1.5;
      mouth37 = [hx + dir * hr * 0.55, hy + hr * 0.62, hr * 0.3];
    } else if (ch.kind === 'bird') {
      var flap = Math.sin(t * 9) * bodyH * 0.05;
      var bby = feetY - bodyH * 0.3 + bob;
      poly(ctx, [[cx - dir * bodyH * 0.14, bby], [cx - dir * bodyH * 0.34, bby - bodyH * 0.1],
        [cx - dir * bodyH * 0.3, bby + bodyH * 0.06]], darkC);
      ellipse(ctx, cx, bby, bodyH * 0.17, bodyH * 0.13, main);
      ellipse(ctx, cx + dir * bodyH * 0.04, bby + bodyH * 0.05, bodyH * 0.11, bodyH * 0.08, lightC);
      ellipse(ctx, cx - dir * bodyH * 0.02, bby - bodyH * 0.03 + flap * 0.4, bodyH * 0.11, bodyH * 0.06, darkC);
      var bhx = cx + dir * bodyH * 0.16, bhy = bby - bodyH * 0.13;
      circle(ctx, bhx, bhy, bodyH * 0.085, main);
      poly(ctx, [[bhx + dir * bodyH * 0.06, bhy - bodyH * 0.02], [bhx + dir * bodyH * 0.17, bhy + bodyH * 0.015],
        [bhx + dir * bodyH * 0.06, bhy + bodyH * 0.045]], '#f59e0b');
      eye(bhx + dir * bodyH * 0.02, bhy - bodyH * 0.02, bodyH * 0.016);
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = bodyH * 0.018;
      [-0.04, 0.05].forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(cx + bodyH * f, bby + bodyH * 0.12);
        ctx.lineTo(cx + bodyH * f, feetY); ctx.stroke();
      });
      headTopY = bhy - bodyH * 0.12;
      mouth37 = [bhx + dir * bodyH * 0.13, bhy + bodyH * 0.03, bodyH * 0.035];
    } else if (ch.kind === 'cow' || ch.kind === 'goat') {
      var cbw = bodyH * (ch.kind === 'cow' ? 0.62 : 0.46), cbh = bodyH * (ch.kind === 'cow' ? 0.34 : 0.27);
      var cby = feetY - cbh - bodyH * 0.16 + bob;
      ctx.strokeStyle = darkC; ctx.lineWidth = bodyH * 0.045;
      ctx.beginPath();
      ctx.moveTo(cx - dir * cbw * 0.48, cby + cbh * 0.2);
      ctx.quadraticCurveTo(cx - dir * cbw * 0.58, cby + cbh * 0.8,
        cx - dir * cbw * 0.52 + Math.sin(t * 4) * bodyH * 0.03, feetY - bodyH * 0.08);
      ctx.stroke();
      circle(ctx, cx - dir * cbw * 0.52, feetY - bodyH * 0.07, bodyH * 0.035, darkC);
      ctx.strokeStyle = shade(main, 0.85); ctx.lineWidth = bodyH * 0.06;
      [-0.36, -0.2, 0.22, 0.38].forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(cx + dir * cbw * f, cby + cbh * 0.75);
        ctx.lineTo(cx + dir * cbw * f, feetY); ctx.stroke();
        ellipse(ctx, cx + dir * cbw * f, feetY, bodyH * 0.04, bodyH * 0.02, '#3a2a1c');
      });
      rr(ctx, cx - cbw / 2, cby, cbw, cbh, cbh * 0.42);
      ctx.fillStyle = main; ctx.fill();
      if (ch.kind === 'cow') {
        ellipse(ctx, cx - cbw * 0.18, cby + cbh * 0.4, cbw * 0.16, cbh * 0.3, darkC);
        ellipse(ctx, cx + cbw * 0.22, cby + cbh * 0.62, cbw * 0.13, cbh * 0.26, darkC);
        ellipse(ctx, cx + cbw * 0.05, cby + cbh * 0.95, cbw * 0.14, cbh * 0.16, '#f9a8d4');
      }
      var chx = cx + dir * cbw * 0.56, chy = cby + cbh * 0.18, chr = bodyH * (ch.kind === 'cow' ? 0.13 : 0.105);
      /* horns + ears */
      ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = bodyH * 0.03;
      [-1, 1].forEach(function (sd) {
        ctx.beginPath();
        ctx.moveTo(chx + sd * chr * 0.55, chy - chr * 0.75);
        ctx.quadraticCurveTo(chx + sd * chr * 1.15, chy - chr * 1.25, chx + sd * chr * 1.05, chy - chr * 0.55);
        ctx.stroke();
        ellipse(ctx, chx + sd * chr * 1.05, chy - chr * 0.25, chr * 0.42, chr * 0.2, darkC);
      });
      ellipse(ctx, chx, chy, chr * 0.92, chr * 1.05, main);
      ellipse(ctx, chx + dir * chr * 0.25, chy + chr * 0.62, chr * 0.62, chr * 0.45,
        ch.kind === 'cow' ? '#fbcfe8' : lightC);
      eye(chx - chr * 0.36, chy - chr * 0.25, chr * 0.13);
      eye(chx + chr * 0.36, chy - chr * 0.25, chr * 0.13);
      circle(ctx, chx + dir * chr * 0.05, chy + chr * 0.62, chr * 0.09, '#9d4a63');
      circle(ctx, chx + dir * chr * 0.48, chy + chr * 0.62, chr * 0.09, '#9d4a63');
      if (ch.kind === 'goat') {
        poly(ctx, [[chx - chr * 0.25, chy + chr * 0.95], [chx + chr * 0.35, chy + chr * 0.95],
          [chx + chr * 0.05, chy + chr * 1.55]], '#e7e5e4');
      }
      headTopY = chy - chr * 1.5;
      mouth37 = [chx + dir * chr * 0.3, chy + chr * 0.85, chr * 0.26];
    } else if (ch.kind === 'fish') {
      var fy2 = feetY - bodyH * 0.28 + Math.sin(t * 2.4) * bodyH * 0.03;
      var wag = Math.sin(t * 7) * bodyH * 0.04;
      poly(ctx, [[cx - dir * bodyH * 0.16, fy2], [cx - dir * bodyH * 0.34, fy2 - bodyH * 0.13 + wag],
        [cx - dir * bodyH * 0.34, fy2 + bodyH * 0.13 + wag]], darkC);
      ellipse(ctx, cx, fy2, bodyH * 0.2, bodyH * 0.125, main);
      ellipse(ctx, cx + dir * bodyH * 0.03, fy2 + bodyH * 0.05, bodyH * 0.13, bodyH * 0.07, lightC);
      poly(ctx, [[cx - bodyH * 0.05, fy2 - bodyH * 0.11], [cx + bodyH * 0.05, fy2 - bodyH * 0.11],
        [cx, fy2 - bodyH * 0.2]], darkC);
      eye(cx + dir * bodyH * 0.11, fy2 - bodyH * 0.03, bodyH * 0.022);
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = bodyH * 0.014;
      ctx.beginPath(); ctx.arc(cx + dir * bodyH * 0.15, fy2 + bodyH * 0.03, bodyH * 0.035, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      ctx.strokeStyle = 'rgba(56,189,248,0.8)'; ctx.lineWidth = bodyH * 0.012;
      for (var bi2 = 0; bi2 < 3; bi2++) {
        ctx.beginPath();
        ctx.arc(cx + dir * bodyH * (0.22 + bi2 * 0.07), fy2 - bodyH * (0.1 + bi2 * 0.09),
          bodyH * (0.02 + bi2 * 0.012), 0, Math.PI * 2);
        ctx.stroke();
      }
      headTopY = fy2 - bodyH * 0.24;
    }
    /* Phase 37: talking mouth for legacy animals */
    var mOpen = ch._mouth != null ? ch._mouth
      : (ch.action === 'talk' || ch.action === 'laugh')
        ? 0.35 + 0.3 * Math.abs(Math.sin(t * 9)) : 0;
    if (mouth37 && mOpen > 0.08)
      ellipse(ctx, mouth37[0], mouth37[1], mouth37[2] * 0.8,
        mouth37[2] * (0.25 + mOpen * 0.75), '#7f1d1d');
    return { cx: cx, headTopY: headTopY, headR: bodyH * 0.13, bodyH: bodyH };
  }

  /* ---------- speech bubble / subtitle / watermark ---------- */
  function wrapText(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }

  function drawBubble(ctx, W, H, anchor, text) {
    var u = Math.min(W, H) / 720;
    var fontSize = Math.max(20, 30 * u * (W < H ? 1.15 : 1));
    ctx.font = '600 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var maxW = W * 0.62;
    var lines = wrapText(ctx, text, maxW - 36 * u);
    var textW = 0;
    lines.forEach(function (l) { textW = Math.max(textW, ctx.measureText(l).width); });
    var bw = textW + 40 * u, bh = lines.length * fontSize * 1.32 + 30 * u;
    var bx = clamp(anchor.cx - bw / 2, 12 * u, W - bw - 12 * u);
    var by = Math.max(14 * u, anchor.headTopY - bh - 26 * u);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 14 * u; ctx.shadowOffsetY = 5 * u;
    rr(ctx, bx, by, bw, bh, 20 * u);
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill();
    ctx.restore();
    /* tail */
    var tailX = clamp(anchor.cx, bx + 26 * u, bx + bw - 26 * u);
    poly(ctx, [[tailX - 13 * u, by + bh - 3 * u], [tailX + 13 * u, by + bh - 3 * u],
      [anchor.cx, anchor.headTopY - 4 * u]], 'rgba(255,255,255,0.97)');
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      ctx.fillText(l, bx + bw / 2, by + 16 * u + fontSize * 0.66 + i * fontSize * 1.32);
    });
  }

  function drawSubtitle(ctx, W, H, text, style) {
    style = style || {};
    var u = Math.min(W, H) / 720;
    var fontSize = Math.max(16, 32 * u * (W < H ? 1.1 : 1) * (style.size || 1));
    ctx.font = '700 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var lines = wrapText(ctx, text, W * 0.88);
    var bh = lines.length * fontSize * 1.35 + 26 * u;
    /* Phase 34: caption position (bottom/top/center) + background presets.
       style.bg === false or bgStyle 'none' = no box (legacy behaviour). */
    var by = style.position === 'top' ? H * 0.035
      : style.position === 'center' ? (H - bh) / 2
      : H - bh - H * 0.035;
    var bgStyle = style.bg === false ? 'none' : (style.bgStyle || 'dark');
    if (bgStyle !== 'none') {
      rr(ctx, W * 0.04, by, W * 0.92, bh, 16 * u);
      ctx.fillStyle = bgStyle === 'light' ? 'rgba(255,255,255,0.90)'
        : bgStyle === 'brand' ? 'rgba(13,148,136,0.88)'
        : 'rgba(2,6,23,0.72)';
      ctx.fill();
    }
    ctx.fillStyle = style.color || '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = bgStyle === 'none' ? 8 * u : 0;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      ctx.fillText(l, W / 2, by + 14 * u + fontSize * 0.68 + i * fontSize * 1.35);
    });
    ctx.shadowBlur = 0;
  }

  function drawWatermark(ctx, W, H, text) {
    if (!text) return;
    var u = Math.min(W, H) / 720;
    ctx.font = '700 ' + Math.max(16, 26 * u) + 'px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6 * u;
    ctx.fillText(text, W - 18 * u, H - 14 * u);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  /* ---------- one scene + full frame ---------- */
  /* Phase 37: custom-set colour tints over the base set (wall = upper
     part, floor = lower part, accent = horizon stripe). Alpha tints keep
     the original set drawing visible underneath. */
  function applySetColors37(ctx, W, H, scene) {
    var sc = scene && scene.setColors;
    if (!sc) return;
    function rgba(hex, a) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ','
        + (n & 255) + ',' + a + ')';
    }
    if (sc.wall) { ctx.fillStyle = rgba(sc.wall, 0.34); ctx.fillRect(0, 0, W, H * 0.66); }
    if (sc.floor) { ctx.fillStyle = rgba(sc.floor, 0.4); ctx.fillRect(0, H * 0.66, W, H * 0.34); }
    if (sc.accent) {
      ctx.fillStyle = rgba(sc.accent, 0.85);
      ctx.fillRect(0, H * 0.655, W, Math.max(3, H * 0.012));
    }
  }

  /* ===== Phase 40 scene polish + visual styles =====
     Background polish (wall/floor texture, window light, wall-base
     shadow, depth softening) is rendered once into a cached offscreen
     layer per (size,set,time,style) and blitted each frame, so the
     preview stays smooth; animated set elements are untouched. */
  var BG_CACHE40 = { key: '', canvas: null };
  function bgPolishCanvas40(W, H, scene, groundY, style) {
    var key = [W, H, scene.set, scene.timeOfDay, scene.index,
      style ? style.id : '', scene.depthSoft ? 1 : 0, Math.round(groundY)].join('|');
    if (BG_CACHE40.key === key && BG_CACHE40.canvas) return BG_CACHE40.canvas;
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var u = Math.min(W, H) / 720;
    var tod = scene.timeOfDay;
    /* wall texture: deterministic speckles + faint vertical panels */
    var r = rng(scene.index * 31 + scene.set.length * 7 + 5);
    for (var i = 0; i < 260; i++) {
      x.fillStyle = r() > 0.5 ? 'rgba(120,90,50,0.05)' : 'rgba(255,255,255,0.06)';
      x.fillRect(r() * W, r() * groundY, 2.2 * u, 2.2 * u);
    }
    x.strokeStyle = 'rgba(90,60,30,0.06)'; x.lineWidth = 2 * u;
    for (var px = W * 0.12; px < W; px += W * 0.12) {
      x.beginPath(); x.moveTo(px, 0); x.lineTo(px, groundY); x.stroke();
    }
    /* floor: plank lines with slight perspective + sheen */
    x.strokeStyle = 'rgba(60,35,15,0.16)'; x.lineWidth = 2.4 * u;
    for (var fi = 1; fi < 6; fi++) {
      var fy = groundY + (H - groundY) * fi / 6;
      x.beginPath(); x.moveTo(0, fy); x.lineTo(W, fy); x.stroke();
    }
    x.strokeStyle = 'rgba(60,35,15,0.10)';
    for (var fj = -4; fj <= 4; fj++) {
      x.beginPath();
      x.moveTo(W / 2 + fj * W * 0.09, groundY);
      x.lineTo(W / 2 + fj * W * 0.17, H);
      x.stroke();
    }
    var sheen = x.createLinearGradient(0, groundY, 0, H);
    sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
    sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
    x.fillStyle = sheen; x.fillRect(0, groundY, W, H - groundY);
    /* wall-base ambient occlusion strip */
    var aoG = x.createLinearGradient(0, groundY - H * 0.07, 0, groundY + H * 0.015);
    aoG.addColorStop(0, 'rgba(40,25,10,0)');
    aoG.addColorStop(1, 'rgba(40,25,10,0.20)');
    x.fillStyle = aoG; x.fillRect(0, groundY - H * 0.07, W, H * 0.085);
    /* window light: soft diagonal beam + floor pool (day/evening),
       faint moonlight at night */
    if (tod !== 'night') { /* Phase 45: dawn..evening window beam */
      var beamCol = tod === 'evening' ? '255,180,110'
        : tod === 'dawn' ? '255,190,170'
        : tod === 'afternoon' ? '255,210,150'
        : tod === 'noon' ? '255,252,230' : '255,244,200';
      var beam = x.createLinearGradient(W * 0.08, 0, W * 0.62, groundY);
      beam.addColorStop(0, 'rgba(' + beamCol + ',0.30)');
      beam.addColorStop(1, 'rgba(' + beamCol + ',0)');
      x.fillStyle = beam;
      x.beginPath();
      x.moveTo(W * 0.05, 0); x.lineTo(W * 0.34, 0);
      x.lineTo(W * 0.66, groundY); x.lineTo(W * 0.3, groundY);
      x.closePath(); x.fill();
      ellipse(x, W * 0.48, groundY + H * 0.045, W * 0.2, H * 0.032,
        'rgba(' + beamCol + ',0.20)');
    } else {
      var moon = x.createLinearGradient(W * 0.7, 0, W * 0.35, groundY);
      moon.addColorStop(0, 'rgba(165,195,255,0.16)');
      moon.addColorStop(1, 'rgba(165,195,255,0)');
      x.fillStyle = moon;
      x.beginPath();
      x.moveTo(W * 0.68, 0); x.lineTo(W * 0.92, 0);
      x.lineTo(W * 0.62, groundY); x.lineTo(W * 0.36, groundY);
      x.closePath(); x.fill();
    }
    /* style background treatments */
    var sid = style ? style.id : '';
    if (sid === 'whiteboard') {
      x.fillStyle = 'rgba(248,250,252,0.55)'; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(100,116,139,0.18)'; x.lineWidth = 1.6 * u;
      for (var gy = H * 0.1; gy < H; gy += H * 0.1) {
        x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke();
      }
    } else if (sid === 'tech-explainer') {
      x.fillStyle = 'rgba(8,47,73,0.20)'; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(56,189,248,0.20)'; x.lineWidth = 1.4 * u;
      for (var gx = 0; gx < W; gx += W * 0.0625) {
        x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke();
      }
      for (var gy2 = 0; gy2 < H; gy2 += H * 0.083) {
        x.beginPath(); x.moveTo(0, gy2); x.lineTo(W, gy2); x.stroke();
      }
    } else if (sid === 'watercolor' || sid === 'kids-pastel') {
      var cols = sid === 'watercolor'
        ? ['rgba(125,211,252,0.16)', 'rgba(249,168,212,0.14)', 'rgba(253,224,71,0.12)']
        : ['rgba(249,168,212,0.18)', 'rgba(165,243,252,0.18)', 'rgba(254,240,138,0.18)'];
      var r2 = rng(97);
      for (var bi = 0; bi < 9; bi++)
        ellipse(x, r2() * W, r2() * H * 0.8, W * (0.1 + r2() * 0.16),
          H * (0.07 + r2() * 0.1), cols[bi % 3]);
    } else if (sid === 'flat-explainer') {
      x.fillStyle = 'rgba(224,242,254,0.22)'; x.fillRect(0, 0, W, groundY);
      x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(0, groundY, W, H - groundY);
    } else if (sid === 'paper-cut') {
      x.fillStyle = 'rgba(254,243,199,0.20)'; x.fillRect(0, 0, W, H);
    } else if (sid === 'anime') {
      /* pastel sky blobs + soft speed arcs (Phase 41) */
      var acols = ['rgba(249,168,212,0.22)', 'rgba(147,197,253,0.22)',
        'rgba(196,181,253,0.2)', 'rgba(254,240,138,0.2)'];
      var ra = rng(71);
      for (var abi2 = 0; abi2 < 10; abi2++)
        ellipse(x, ra() * W, ra() * H * 0.75, W * (0.09 + ra() * 0.15),
          H * (0.06 + ra() * 0.09), acols[abi2 % 4]);
      x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2.4 * u;
      for (var asi = 0; asi < 7; asi++) {
        x.beginPath();
        x.moveTo(W * (0.05 + asi * 0.05), H * (0.1 + asi * 0.09));
        x.lineTo(W * (0.3 + asi * 0.05), H * (0.1 + asi * 0.09));
        x.stroke();
      }
    } else if (sid === 'neon') {
      x.fillStyle = 'rgba(12,4,36,0.42)'; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(217,70,239,0.16)'; x.lineWidth = 1.6 * u;
      for (var ngx = 0; ngx < W; ngx += W * 0.08) {
        x.beginPath(); x.moveTo(ngx, groundY); x.lineTo(W / 2 + (ngx - W / 2) * 1.8, H); x.stroke();
      }
      for (var ngy = 0; ngy < 5; ngy++) {
        var nfy = groundY + (H - groundY) * (ngy + 1) / 5;
        x.beginPath(); x.moveTo(0, nfy); x.lineTo(W, nfy); x.stroke();
      }
    } else if (sid === 'vintage-poster') {
      /* sunburst rays from top centre */
      x.fillStyle = 'rgba(254,215,170,0.24)'; x.fillRect(0, 0, W, H);
      for (var vri = 0; vri < 12; vri++) {
        var va = Math.PI * (0.08 + vri * 0.077);
        x.fillStyle = vri % 2 ? 'rgba(217,119,6,0.1)' : 'rgba(255,237,213,0.12)';
        x.beginPath();
        x.moveTo(W / 2, -H * 0.05);
        x.lineTo(W / 2 + Math.cos(va) * W * 1.1, Math.sin(va) * H * 1.1);
        x.lineTo(W / 2 + Math.cos(va + 0.07) * W * 1.1, Math.sin(va + 0.07) * H * 1.1);
        x.closePath(); x.fill();
      }
    } else if (sid === 'clay') {
      x.fillStyle = 'rgba(255,214,170,0.2)'; x.fillRect(0, 0, W, H);
      var rc = rng(83);
      for (var cbi2 = 0; cbi2 < 8; cbi2++)
        ellipse(x, rc() * W, rc() * H * 0.8, W * (0.1 + rc() * 0.14),
          H * (0.07 + rc() * 0.09), 'rgba(251,191,36,0.13)');
    } else if (sid === 'stained-glass') {
      var sgcols = ['rgba(220,38,38,0.13)', 'rgba(37,99,235,0.13)',
        'rgba(245,158,11,0.15)', 'rgba(5,150,105,0.13)', 'rgba(147,51,234,0.12)'];
      var rsg = rng(89);
      for (var sgi = 0; sgi < 5; sgi++) for (var sgj = 0; sgj < 4; sgj++) {
        x.fillStyle = sgcols[(sgi + sgj * 2) % 5];
        x.fillRect(sgi * W / 5 + (rsg() - 0.5) * W * 0.02, sgj * H / 4,
          W / 5, H / 4);
      }
    } else if (sid === 'sketch') {
      x.fillStyle = 'rgba(250,250,247,0.5)'; x.fillRect(0, 0, W, H);
    } else if (sid === 'pixel') {
      x.fillStyle = 'rgba(165,243,252,0.1)'; x.fillRect(0, 0, W, H);
    }
    /* depth softening: wash the background toward the horizon so
       characters (drawn after) pop forward */
    if (scene.depthSoft || sid === 'cinematic' || sid === 'soft-3d' || sid === 'storybook') {
      var depth = x.createLinearGradient(0, 0, 0, groundY);
      depth.addColorStop(0, 'rgba(226,232,240,0.20)');
      depth.addColorStop(0.75, 'rgba(226,232,240,0.05)');
      depth.addColorStop(1, 'rgba(226,232,240,0)');
      x.fillStyle = depth; x.fillRect(0, 0, W, groundY);
      var vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4,
        W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(15,23,42,0.16)');
      x.fillStyle = vg; x.fillRect(0, 0, W, H);
    }
    BG_CACHE40 = { key: key, canvas: c };
    return c;
  }
  function applyScenePolish40(ctx, W, H, scene, groundY, style) {
    if (style && style.id === 'clean-cartoon') return; /* Phase 43: clean sets stay clean */
    var layer = bgPolishCanvas40(W, H, scene, groundY, style);
    if (layer) ctx.drawImage(layer, 0, 0);
    if (style && style.id === 'paper-cut') fillTexture40(ctx, W, H, 'paper', 0.5);
    if (style && style.id === 'watercolor') fillTexture40(ctx, W, H, 'paper', 0.35);
    if (style && style.id === 'vintage-poster') fillTexture40(ctx, W, H, 'paper', 0.5);
    if (style && style.id === 'sketch') fillTexture40(ctx, W, H, 'paper', 0.45);
  }
  /* Final grade per visual style (over scene, under bubble/caption). */
  function applyVisualStyleFinal40(ctx, W, H, style) {
    if (!style) return;
    var u = Math.min(W, H) / 720;
    function tint(rgba) { ctx.fillStyle = rgba; ctx.fillRect(0, 0, W, H); }
    function vignette(a) {
      var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4,
        W / 2, H / 2, Math.max(W, H) * 0.74);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    function frame(col, wMul) {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(5, Math.min(W, H) * 0.014 * (wMul || 1));
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);
    }
    switch (style.id) {
      case 'clean-cartoon': /* Phase 43: flat colours speak for themselves */
        vignette(0.05); break;
      case 'storybook':
        tint('rgba(245,190,110,0.10)'); vignette(0.22);
        fillTexture40(ctx, W, H, 'paper', 0.4); frame('rgba(146,64,14,0.75)'); break;
      case 'kids-pastel':
        tint('rgba(253,224,71,0.08)'); vignette(0.05); frame('rgba(244,114,182,0.8)'); break;
      case 'flat-explainer':
        tint('rgba(56,189,248,0.05)'); break;
      case 'paper-cut':
        tint('rgba(251,191,36,0.08)'); vignette(0.12);
        fillTexture40(ctx, W, H, 'paper', 0.55); frame('rgba(180,83,9,0.8)'); break;
      case 'whiteboard':
        tint('rgba(248,250,252,0.16)'); frame('rgba(71,85,105,0.9)', 1.3); break;
      case 'mini-doc':
        tint('rgba(100,116,139,0.13)'); vignette(0.3);
        fillTexture40(ctx, W, H, 'grain', 0.35); break;
      case 'tech-explainer':
        tint('rgba(14,116,233,0.10)'); vignette(0.14); frame('rgba(56,189,248,0.85)'); break;
      case 'cinematic': {
        tint('rgba(20,60,80,0.14)'); vignette(0.42);
        fillTexture40(ctx, W, H, 'grain', 0.3);
        var bar = H * 0.07;
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
        break;
      }
      case 'watercolor':
        tint('rgba(186,230,253,0.10)'); vignette(0.1);
        fillTexture40(ctx, W, H, 'paper', 0.5); frame('rgba(125,160,190,0.7)'); break;
      case 'comic':
        tint('rgba(250,204,21,0.06)');
        fillTexture40(ctx, W, H, 'halftone', 0.5);
        frame('rgba(15,23,42,0.95)', 1.6); break;
      case 'soft-3d': {
        tint('rgba(20,184,166,0.06)'); vignette(0.18);
        /* foreground soft band (depth) */
        var fg = ctx.createLinearGradient(0, H * 0.86, 0, H);
        fg.addColorStop(0, 'rgba(226,232,240,0)');
        fg.addColorStop(1, 'rgba(226,232,240,0.16)');
        ctx.fillStyle = fg; ctx.fillRect(0, H * 0.86, W, H * 0.14);
        break;
      }
      case 'retro':
        tint('rgba(180,120,40,0.26)'); vignette(0.42);
        fillTexture40(ctx, W, H, 'grain', 0.6); frame('rgba(120,53,15,0.85)'); break;
      /* ===== Phase 41 styles ===== */
      case 'anime': {
        tint('rgba(255,150,210,0.07)');
        tint('rgba(120,200,255,0.06)');
        var rAn = rng(101);
        for (var ani = 0; ani < 16; ani++)
          sparkle41(ctx, rAn() * W, rAn() * H * 0.85, (5 + rAn() * 9) * u,
            ani % 3 ? 'rgba(255,255,255,0.85)' : 'rgba(253,224,71,0.9)');
        frame('rgba(219,39,119,0.85)', 1.1);
        break;
      }
      case 'pixel': {
        /* real pixelation: shrink the frame and blow it back up chunky */
        if (typeof document !== 'undefined' && document.createElement && ctx.canvas) {
          var pxW = Math.max(48, Math.round(W / 9)), pxH = Math.max(36, Math.round(H / 9));
          var pc = document.createElement('canvas'); pc.width = pxW; pc.height = pxH;
          var pctx = pc.getContext('2d');
          pctx.drawImage(ctx.canvas, 0, 0, pxW, pxH);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(pc, 0, 0, pxW, pxH, 0, 0, W, H);
          ctx.restore();
        }
        tint('rgba(56,189,248,0.05)');
        frame('rgba(8,47,73,0.95)', 1.4);
        break;
      }
      case 'neon': {
        tint('rgba(16,4,48,0.3)'); vignette(0.45);
        ctx.strokeStyle = 'rgba(217,70,239,0.9)';
        ctx.lineWidth = Math.max(4, Math.min(W, H) * 0.012);
        ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, W - ctx.lineWidth * 2, H - ctx.lineWidth * 2);
        ctx.strokeStyle = 'rgba(34,211,238,0.85)';
        ctx.lineWidth = Math.max(2, Math.min(W, H) * 0.006);
        var nOff = Math.min(W, H) * 0.028;
        ctx.strokeRect(nOff, nOff, W - nOff * 2, H - nOff * 2);
        break;
      }
      case 'vintage-poster':
        tint('rgba(194,120,40,0.2)'); vignette(0.34);
        fillTexture40(ctx, W, H, 'paper', 0.55);
        frame('rgba(124,45,18,0.9)', 1.5);
        ctx.strokeStyle = 'rgba(124,45,18,0.55)';
        ctx.lineWidth = Math.max(2, Math.min(W, H) * 0.006);
        var vOff = Math.min(W, H) * 0.04;
        ctx.strokeRect(vOff, vOff, W - vOff * 2, H - vOff * 2);
        break;
      case 'clay': {
        tint('rgba(255,190,130,0.12)'); vignette(0.2);
        fillTexture40(ctx, W, H, 'grain', 0.22);
        /* soft fingerprint arcs in the corners */
        ctx.strokeStyle = 'rgba(146,90,40,0.16)'; ctx.lineWidth = 2.2 * u;
        for (var cli = 0; cli < 5; cli++) {
          ctx.beginPath();
          ctx.arc(W * 0.06, H * 0.94, (18 + cli * 15) * u, Math.PI * 1.5, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(W * 0.94, H * 0.06, (18 + cli * 15) * u, Math.PI * 0.5, Math.PI);
          ctx.stroke();
        }
        frame('rgba(217,164,110,0.9)', 1.6);
        break;
      }
      case 'stained-glass': {
        /* jewel panes + dark lead lines over the whole frame */
        var sgF = ['rgba(220,38,38,0.1)', 'rgba(37,99,235,0.1)',
          'rgba(245,158,11,0.12)', 'rgba(5,150,105,0.1)', 'rgba(147,51,234,0.1)'];
        var cols41 = 5, rows41 = 4;
        for (var sfi = 0; sfi < cols41; sfi++) for (var sfj = 0; sfj < rows41; sfj++) {
          ctx.fillStyle = sgF[(sfi + sfj * 2) % 5];
          ctx.fillRect(sfi * W / cols41, sfj * H / rows41, W / cols41, H / rows41);
        }
        ctx.strokeStyle = 'rgba(30,25,20,0.55)';
        ctx.lineWidth = Math.max(2.5, Math.min(W, H) * 0.007);
        for (var sli = 1; sli < cols41; sli++) {
          ctx.beginPath();
          ctx.moveTo(sli * W / cols41, 0);
          ctx.quadraticCurveTo(sli * W / cols41 + (sli % 2 ? 14 : -14) * u, H / 2,
            sli * W / cols41, H);
          ctx.stroke();
        }
        for (var slj = 1; slj < rows41; slj++) {
          ctx.beginPath();
          ctx.moveTo(0, slj * H / rows41);
          ctx.quadraticCurveTo(W / 2, slj * H / rows41 + (slj % 2 ? 12 : -12) * u,
            W, slj * H / rows41);
          ctx.stroke();
        }
        /* rose-window circle top centre */
        ctx.beginPath(); ctx.arc(W / 2, H * 0.14, Math.min(W, H) * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245,158,11,0.2)'; ctx.fill(); ctx.stroke();
        for (var rwi = 0; rwi < 6; rwi++) {
          var rwa = rwi / 6 * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(W / 2, H * 0.14);
          ctx.lineTo(W / 2 + Math.cos(rwa) * Math.min(W, H) * 0.09,
            H * 0.14 + Math.sin(rwa) * Math.min(W, H) * 0.09);
          ctx.stroke();
        }
        frame('rgba(30,25,20,0.9)', 1.5);
        break;
      }
      case 'sketch': {
        /* pencil on paper: pale wash + diagonal hatching */
        tint('rgba(250,250,246,0.52)');
        ctx.strokeStyle = 'rgba(90,90,100,0.13)';
        ctx.lineWidth = Math.max(1, u * 1.4);
        var hatchGap = Math.max(9, Math.min(W, H) * 0.028);
        for (var hxi = -H; hxi < W; hxi += hatchGap) {
          ctx.beginPath();
          ctx.moveTo(hxi, H);
          ctx.lineTo(hxi + H * 0.55, 0);
          ctx.stroke();
        }
        fillTexture40(ctx, W, H, 'paper', 0.5);
        frame('rgba(90,90,100,0.8)', 1.1);
        break;
      }
    }
    void u;
  }
  /* Evening/night tint over characters too, so they sit in the scene
     light instead of glowing against a dark background. */
  function applyTimeTint40(ctx, W, H, scene) {
    var tints45 = { dawn: 'rgba(244,140,160,0.08)', morning: null,
      noon: 'rgba(255,255,255,0.05)', afternoon: 'rgba(255,180,90,0.07)',
      evening: 'rgba(234,120,60,0.10)', night: 'rgba(30,45,110,0.16)',
      day: null };
    var tint = tints45[scene.timeOfDay];
    if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }
  }

  function drawScene(ctx, W, H, scene, localT, opts) {
    opts = opts || {};
    /* Phase 40: opts.visualStyle wins over scene.visualStyle */
    var style40 = visualStyleById(opts.visualStyle || scene.visualStyle);
    var prevStyle40 = CURRENT_STYLE;
    CURRENT_STYLE = style40;
    var p = clamp(localT / scene.duration, 0, 1);
    /* Phase 35/36: who is speaking right now (dialogue lines share scene
       time in order) — that character's mouth animates; a 'talk' action
       character always animates. Timing is approximate by design. */
    var speaker = '';
    if (scene.dialogue.length) {
      var perLine = scene.duration / scene.dialogue.length;
      var lineIdx = Math.min(scene.dialogue.length - 1, Math.floor(localT / perLine));
      speaker = scene.dialogue[lineIdx].speaker || '';
    }
    function prepChar(ch, ci) {
      ch._progress = p;
      /* Phase 43 staging: when a dialogue speaker is known, ONLY the
         speaker's mouth moves (even if others have action 'talk');
         listeners stay quiet, blink idly and gaze toward the speaker.
         Posture/position are untouched, so they continue across lines. */
      var speakerChar = speaker
        ? scene.characters.filter(function (c) { return c.name === speaker; })[0] : null;
      if (speakerChar) {
        ch._quiet = ch !== speakerChar;
        ch._mouth = ch === speakerChar ? mouthAt(localT, ci + 1) : null;
        ch._gaze = ch === speakerChar ? 0
          : (speakerChar.x > ch.x ? 1 : speakerChar.x < ch.x ? -1 : 0);
      } else {
        ch._quiet = false;
        ch._gaze = 0;
        ch._mouth = ch.action === 'talk' ? mouthAt(localT, ci + 1) : null;
      }
    }
    function drawOne(ch, ci, w2, groundY, xOverride) {
      prepChar(ch, ci);
      var savedX = ch.x;
      if (typeof xOverride === 'number') ch.x = xOverride;
      var anchor = (ch.kind && ch.kind !== 'human')
        ? drawAnimal(ctx, w2, H, groundY, ch, localT + scene.index * 3.7)
        : drawCharacter(ctx, w2, H, groundY, ch, localT + scene.index * 3.7);
      ch.x = savedX;
      return anchor;
    }

    ctx.save();
    /* Phase 36 calm camera: gentler zoom (0.09 -> 0.05) + aerial /
       low-angle / high-angle / push-slow / pull-slow. */
    var scale = 1, tx = 0, ty = 0;
    if (scene.camera === 'zoom-in') scale = 1 + p * 0.05;
    else if (scene.camera === 'zoom-out') scale = 1.05 - p * 0.05;
    else if (scene.camera === 'pan-left') { scale = 1.04; tx = (0.5 - p) * W * 0.04; }
    else if (scene.camera === 'pan-right') { scale = 1.04; tx = (p - 0.5) * W * 0.04; }
    else if (scene.camera === 'aerial') { scale = 0.84; ty = H * 0.03; }
    else if (scene.camera === 'low-angle') { scale = 1.09; ty = H * 0.07; }
    else if (scene.camera === 'high-angle') { scale = 0.93; ty = -H * 0.04; }
    else if (scene.camera === 'push-slow') scale = 1 + p * 0.035;
    else if (scene.camera === 'pull-slow') scale = 1.035 - p * 0.035;
    if (scale < 1) {
      /* aerial/high-angle reveal edges — paint a backdrop first */
      ctx.fillStyle = scene.timeOfDay === 'night' ? '#141c3d'
        : scene.timeOfDay === 'evening' ? '#7c4a8c'
        : scene.timeOfDay === 'dawn' ? '#e8a0a8' : '#a8dcf7';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.translate(W / 2 + tx, H / 2 + ty);
    ctx.scale(scale, scale);
    ctx.translate(-W / 2, -H / 2);

    var anchors = {};
    var u = Math.min(W, H) / 720;

    if (scene.mode === 'phone-split') {
      /* two halves, each character on their own side/background */
      var halfW = W / 2;
      for (var side = 0; side < 2; side++) {
        ctx.save();
        ctx.beginPath(); ctx.rect(side * halfW, 0, halfW, H); ctx.clip();
        ctx.translate(side * halfW, 0);
        var sideScene = Object.assign({}, scene, {
          set: side === 1 && scene.set2 ? scene.set2 : scene.set,
          mode: 'normal'
        });
        var sGround = drawSet(ctx, halfW, H, sideScene, localT);
        applySetColors37(ctx, halfW, H, sideScene);
        drawWallDecor(ctx, halfW, H, sideScene, sGround);
        applyScenePolish40(ctx, halfW, H, sideScene, sGround, style40);
        var chSide = scene.characters[side] || scene.characters[0];
        if (chSide) {
          var aSide = drawOne(chSide, side, halfW, sGround, 0.5);
          anchors[chSide.name] = { cx: aSide.cx + side * halfW, headTopY: aSide.headTopY };
        }
        applyTimeTint40(ctx, halfW, H, sideScene);
        drawLighting(ctx, halfW, H, sideScene, localT);
        ctx.restore();
        /* phone frame hint */
        ctx.strokeStyle = 'rgba(30,41,59,0.85)'; ctx.lineWidth = 7 * u;
        rr(ctx, side * halfW + 7 * u, 7 * u, halfW - 14 * u, H - 14 * u, 30 * u);
        ctx.stroke();
        ctx.fillStyle = 'rgba(30,41,59,0.85)';
        rr(ctx, side * halfW + halfW / 2 - 44 * u, 12 * u, 88 * u, 17 * u, 8 * u);
        ctx.fill();
      }
      /* divider */
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(halfW - 4 * u, 0, 8 * u, H);
      circle(ctx, halfW, H * 0.5, 30 * u, '#0d9488');
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 ' + Math.round(30 * u) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('📞', halfW, H * 0.5 + 2);
    } else if (scene.mode === 'memory-cloud') {
      var mGround = drawSet(ctx, W, H, scene, localT);
      ctx.fillStyle = 'rgba(224,242,254,0.4)';
      ctx.fillRect(0, 0, W, H);
      /* soft cloud bubble centre */
      var cloudCX = W * 0.5, cloudCY = H * 0.44;
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      var puffs = [[0, 0, 0.3], [-0.24, 0.05, 0.2], [0.24, 0.05, 0.2],
        [-0.13, -0.13, 0.21], [0.13, -0.13, 0.21], [0, 0.13, 0.24]];
      puffs.forEach(function (pf) {
        ellipse(ctx, cloudCX + pf[0] * W, cloudCY + pf[1] * H,
          pf[2] * W * 0.72, pf[2] * H * 0.72, 'rgba(255,255,255,0.96)');
      });
      /* thought dots trailing down */
      circle(ctx, W * 0.36, H * 0.78, 17 * u, 'rgba(255,255,255,0.95)');
      circle(ctx, W * 0.3, H * 0.85, 11 * u, 'rgba(255,255,255,0.95)');
      circle(ctx, W * 0.255, H * 0.9, 7 * u, 'rgba(255,255,255,0.95)');
      scene.characters.forEach(function (ch, ci) {
        var savedScale = ch.scale;
        ch.scale = savedScale * 0.82;
        var aMem = drawOne(ch, ci, W, H * 0.66,
          scene.characters.length <= 1 ? 0.5 : 0.36 + ci * 0.28);
        ch.scale = savedScale;
        anchors[ch.name] = aMem;
      });
      /* front cloud puffs soften the bottom */
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      [[-0.26, 0.16], [-0.08, 0.2], [0.1, 0.2], [0.27, 0.16]].forEach(function (pf) {
        ellipse(ctx, cloudCX + pf[0] * W, cloudCY + pf[1] * H, W * 0.13, H * 0.055,
          'rgba(255,255,255,0.92)');
      });
      void mGround;
    } else if (scene.mode === 'device-voice') {
      var dGround = drawSet(ctx, W, H, scene, localT);
      drawRoom(ctx, W, H, scene, dGround, localT);
      drawWallDecor(ctx, W, H, scene, dGround);
      applyScenePolish40(ctx, W, H, scene, dGround, style40);
      /* device on a small table, listener(s) only — no speaker body */
      var devX = W * 0.34, devY = dGround + H * 0.055;
      ctx.fillStyle = '#7a4a21';
      rr(ctx, devX - W * 0.15, devY - H * 0.13, W * 0.3, H * 0.13, 8 * u); ctx.fill();
      ctx.fillStyle = '#92600f';
      ctx.fillRect(devX - W * 0.16, devY - H * 0.145, W * 0.32, H * 0.02);
      drawProp(ctx, scene.device || 'radio', devX, devY - H * 0.145,
        u * (scene.device === 'tv' ? 1.25 : 1.05), localT, false);
      anchors[speaker || '__device'] = { cx: devX, headTopY: devY - H * 0.34 };
      scene.characters.forEach(function (ch, ci) {
        if (speaker && ch.name === speaker) return; /* voice only */
        var aLis = drawOne(ch, ci, W, dGround,
          scene.characters.length <= 2 ? 0.72 : ch.x);
        anchors[ch.name] = aLis;
      });
      drawProps(ctx, W, H, scene, dGround, localT);
      applyTimeTint40(ctx, W, H, scene);
      drawLighting(ctx, W, H, scene, localT);
    } else {
      var groundY = drawSet(ctx, W, H, scene, localT);
      applySetColors37(ctx, W, H, scene);
      drawRoom(ctx, W, H, scene, groundY, localT);
      drawWallDecor(ctx, W, H, scene, groundY);
      drawFurnitureBack(ctx, W, H, scene, groundY, localT);
      applyScenePolish40(ctx, W, H, scene, groundY, style40);
      scene.characters.forEach(function (ch, ci) {
        anchors[ch.name] = drawOne(ch, ci, W, groundY);
      });
      drawFurnitureFront(ctx, W, H, scene, groundY, localT);
      drawProps(ctx, W, H, scene, groundY, localT);
      /* Phase 41 scene-light consistency: the same warm window light that
         falls on the set also falls across the characters */
      if (!isClean43() && scene.timeOfDay !== 'night') { /* Phase 45 times */
        var beam41 = ctx.createLinearGradient(W * 0.05, 0, W * 0.7, groundY);
        var beamCol41 = scene.timeOfDay === 'evening' ? '255,190,120'
          : scene.timeOfDay === 'dawn' ? '255,200,180'
          : scene.timeOfDay === 'afternoon' ? '255,220,160' : '255,246,210';
        beam41.addColorStop(0, 'rgba(' + beamCol41 + ',0.13)');
        beam41.addColorStop(0.55, 'rgba(' + beamCol41 + ',0.04)');
        beam41.addColorStop(1, 'rgba(' + beamCol41 + ',0)');
        ctx.fillStyle = beam41;
        ctx.beginPath();
        ctx.moveTo(W * 0.02, 0); ctx.lineTo(W * 0.36, 0);
        ctx.lineTo(W * 0.72, groundY + H * 0.06); ctx.lineTo(W * 0.28, groundY + H * 0.06);
        ctx.closePath(); ctx.fill();
      }
      applyTimeTint40(ctx, W, H, scene);
      drawLighting(ctx, W, H, scene, localT);
    }
    ctx.restore();
    /* Phase 40 visual style final grade (under bubble/caption) */
    applyVisualStyleFinal40(ctx, W, H, style40);
    CURRENT_STYLE = prevStyle40;

    /* dialogue bubbles: lines share the scene time in order */
    if (scene.dialogue.length) {
      var per = scene.duration / scene.dialogue.length;
      var idx = Math.min(scene.dialogue.length - 1, Math.floor(localT / per));
      var line = scene.dialogue[idx];
      var anchor = anchors[line.speaker] || anchors[Object.keys(anchors)[0]]
        || { cx: W / 2, headTopY: H * 0.42 };
      /* anchors were drawn under camera transform; approximate is fine
         because the move is slow/small — recompute under same transform */
      var ax = (anchor.cx - W / 2) * scale + W / 2 + tx;
      var ay = (anchor.headTopY - H / 2) * scale + H / 2 + ty;
      drawBubble(ctx, W, H, { cx: ax, headTopY: ay }, line.text);
    }
    var capStyle = { color: scene.captionColor, size: scene.captionSize, bg: scene.captionBg,
      position: scene.captionPosition, bgStyle: scene.captionBgStyle };
    /* Phase 40: style caption defaults unless the scene set its own */
    if (style40 && !scene.captionExplicit) {
      capStyle.bgStyle = style40.captionBgStyle;
      capStyle.color = style40.captionColor;
      capStyle.bg = style40.captionBgStyle !== 'none';
    }
    /* opts.caption === false lets the caller draw its own caption overlay
       (Magic Studio's global caption style) without double-drawing. */
    if (opts && opts.caption === false) {
      /* caller draws caption */
    } else if (scene.captionText) {
      drawSubtitle(ctx, W, H, scene.captionText, capStyle);
    } else if ((scene.subtitle || (opts && opts.subtitles)) && scene.narration) {
      drawSubtitle(ctx, W, H, scene.narration, capStyle);
    }
  }

  function drawFrame(ctx, W, H, scenes, timeSec, opts) {
    opts = opts || {};
    if (!scenes.length) {
      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 ' + Math.round(Math.min(W, H) / 24) + 'px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('আগে শট লিস্ট বানান', W / 2, H / 2);
      return;
    }
    var total = totalDuration(scenes);
    var t = clamp(timeSec, 0, Math.max(0, total - 0.001));
    var acc = 0, idx = 0;
    while (idx < scenes.length - 1 && t >= acc + scenes[idx].duration) {
      acc += scenes[idx].duration; idx++;
    }
    var scene = scenes[idx];
    var localT = t - acc;
    drawScene(ctx, W, H, scene, localT, opts);
    /* cross-dissolve into the next scene over the last 0.45 s */
    var fade = 0.45;
    if (idx < scenes.length - 1 && localT > scene.duration - fade) {
      var a = (localT - (scene.duration - fade)) / fade;
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      drawScene(ctx, W, H, scenes[idx + 1], 0, opts);
      ctx.restore();
    }
    if (opts.look) applyLook(ctx, W, H, opts.look);
    drawWatermark(ctx, W, H, opts.watermark || '');
  }

  /* Phase 27: draw one character (human or animal) standing at groundY —
     used for library previews and the thumbnail maker. chRaw is a raw
     character object; it is normalized here. */
  function drawCharacterAt(ctx, W, H, groundY, chRaw, t, opts) {
    var ch = normalizeCharacter(chRaw, 0, 1);
    if (chRaw && typeof chRaw.x === 'number') ch.x = clamp(chRaw.x, 0.02, 0.98);
    if (chRaw && typeof chRaw.scale === 'number') ch.scale = clamp(chRaw.scale, 0.2, 2.2);
    /* Phase 35: scene progress (walk/run crossing) + speaking mouth */
    if (opts && typeof opts.progress === 'number') ch._progress = clamp(opts.progress, 0, 1);
    else if (chRaw && typeof chRaw._progress === 'number') ch._progress = chRaw._progress;
    if (opts && opts.speaking) ch._mouth = mouthAt(t || 0, 1);
    else if (chRaw && chRaw._mouth) ch._mouth = chRaw._mouth;
    var prevStyle = CURRENT_STYLE;
    if (opts && opts.visualStyle) CURRENT_STYLE = visualStyleById(opts.visualStyle);
    var anchor40 = (ch.kind !== 'human')
      ? drawAnimal(ctx, W, H, groundY, ch, t || 0)
      : drawCharacter(ctx, W, H, groundY, ch, t || 0);
    CURRENT_STYLE = prevStyle;
    if (opts && opts.visualStyle)
      applyVisualStyleFinal40(ctx, W, H, visualStyleById(opts.visualStyle));
    return anchor40;
  }
  function drawCharacterStandalone(canvas, chRaw, opts) {
    opts = opts || {};
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, W, H); }
    var ch = Object.assign({}, chRaw, { x: 0.5 });
    /* standalone previews fill the canvas: body height is H*0.42*scale;
       baby/toddler previews get a gentle boost (scene scale stays true) */
    var boost41 = ch.ageGroup === 'baby' ? 1.45 : ch.ageGroup === 'toddler' ? 1.22 : 1;
    ch.scale = (typeof ch.scale === 'number' ? ch.scale : 1) * 1.66 * boost41;
    drawCharacterAt(ctx, W, H, H * 0.86, ch, opts.t || 0.6,
      { visualStyle: opts.visualStyle, speaking: opts.speaking });
  }

  function drawThumbnail(canvas, scene, title, watermark) {
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d');
    drawScene(ctx, W, H, scene, Math.min(1.2, scene.duration / 2), { subtitles: false });
    /* title band */
    var u = Math.min(W, H) / 720;
    var grad = ctx.createLinearGradient(0, H * 0.66, 0, H);
    grad.addColorStop(0, 'rgba(2,6,23,0)');
    grad.addColorStop(1, 'rgba(2,6,23,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    var fontSize = Math.max(30, 64 * u);
    ctx.font = '800 ' + fontSize + 'px "Hind Siliguri", system-ui, sans-serif';
    var lines = wrapText(ctx, title || 'কার্টুন গল্প', W * 0.9).slice(0, 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      var y = H - (lines.length - i) * fontSize * 1.25 - H * 0.035;
      ctx.lineWidth = fontSize * 0.14;
      ctx.strokeStyle = 'rgba(2,6,23,0.9)';
      ctx.strokeText(l, W / 2, y);
      ctx.fillStyle = '#fde047';
      ctx.fillText(l, W / 2, y);
    });
    drawWatermark(ctx, W, H, watermark || '');
  }

  global.MunajatCartoon = {
    SETS: SETS, OUTFITS: OUTFITS, EXPRESSIONS: EXPRESSIONS, POSES: POSES,
    /* Phase 44 exports */
    EXPRESSION_OPTIONS: EXPRESSION_OPTIONS, EXPRESSION_DEFS44: EXPRESSION_DEFS44,
    ACTIONS: ACTIONS, HAIRSTYLES: HAIRSTYLES, mouthAt: mouthAt,
    /* Phase 36 exports */
    AGE_STAGES: AGE_STAGES, AGE_GROUPS: AGE_GROUPS, KINDS: KINDS, POSITIONS: POSITIONS,
    CAMERAS: CAMERAS, PROPS: PROPS, PROP_IDS: PROP_IDS,
    GHOST_KINDS: GHOST_KINDS, lightingFor: lightingFor,
    drawProp: drawProp,
    /* Phase 37 exports */
    SPECIES37: SPECIES37, WALK_STYLES37: WALK_STYLES37,
    HEADWEAR37: HEADWEAR37, HELD_ITEMS37: HELD_ITEMS37,
    BUILDS37: BUILDS37, EYE_STYLES37: EYE_STYLES37,
    BEARD_STYLES37: BEARD_STYLES37, applySetColors37: applySetColors37,
    SKIN_TONES: SKIN_TONES, PALETTE: PALETTE, LOOKS: LOOKS,
    /* Phase 40 exports: option catalogues + visual styles for pickers */
    VISUAL_STYLES: VISUAL_STYLES, visualStyleById: visualStyleById,
    FACE_SHAPES: FACE_SHAPES, EYE_STYLES: EYE_STYLES, NOSE_STYLES: NOSE_STYLES,
    MOUTH_STYLES: MOUTH_STYLES, BROW_STYLES: BROW_STYLES,
    BEARD_STYLES: BEARD_STYLES, HEADWEAR_STYLES: HEADWEAR_STYLES,
    HAIR_STYLE_OPTIONS: HAIR_STYLE_OPTIONS, HAIR_COLORS: HAIR_COLORS,
    SKIN_TONE_OPTIONS: SKIN_TONE_OPTIONS, PATTERNS: PATTERNS,
    GLASSES_STYLES: GLASSES_STYLES, ACCESSORY_OPTIONS: ACCESSORY_OPTIONS,
    BUILDS: BUILDS, HEIGHTS: HEIGHTS, PROPORTIONS: PROPORTIONS,
    applyVisualStyle: applyVisualStyleFinal40,
    /* Phase 45 background library: categories, 6 times, 6 weathers,
       catalog (base x 6 times), background-only thumbnails */
    BG_CATEGORIES: BG_CATEGORIES, BG_TIMES: BG_TIMES, BG_WEATHER: BG_WEATHER,
    BG_TOTAL: BG_TOTAL, bgCatalog: bgCatalog,
    drawBackgroundThumb: drawBackgroundThumb,
    normalizeTime: normalizeTime45, normalizeWeather: normalizeWeather45,
    normalizeScene: normalizeScene,
    normalizeCharacter: normalizeCharacter,
    totalDuration: totalDuration,
    drawFrame: drawFrame,
    drawScene: drawScene,
    drawThumbnail: drawThumbnail,
    drawCharacterAt: drawCharacterAt,
    drawCharacterStandalone: drawCharacterStandalone,
    drawSubtitle: drawSubtitle,
    applyLook: applyLook
  };
})(window);
