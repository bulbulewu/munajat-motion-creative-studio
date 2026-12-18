/* ============================================================================
   Munajat Cartoon Studio 2 — data (Phase 27)
   100% original: character archetypes, ready stories, dialect/style lists and
   generated-music definitions written for this app. No third-party artwork,
   characters, stories or copy.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------- character archetypes (combinatorial library) ----------
     Each archetype is a base look; the customize panel multiplies it by
     skin tone x outfit x hair x glasses x beard x cap x colour. The UI
     counts the real product and shows it honestly. */
  /* Phase 41 ageGroup -> legacy age/ageStage sync (engine: ageGroup
     wins; explicit ageStage carries its own scale, so scale stays 1). */
  var AGE_GROUP_STAGE = { baby: 0, toddler: 0, child: 1, preteen: 2,
    teen: 3, young: 3, adult: 4, middle: 5, old: 7 };
  function C(name, cat, o) {
    o = o || {};
    var stage41 = o.ageGroup != null ? AGE_GROUP_STAGE[o.ageGroup] : null;
    var out = {
      name: name, cat: cat,
      outfit: o.outfit || 'panjabi-topi',
      age: o.age || (stage41 != null
        ? (stage41 <= 2 ? 'child' : stage41 >= 6 ? 'elder' : 'adult') : 'adult'),
      skinKey: o.skin || 'medium', hair: o.hair || 'short',
      beard: !!o.beard, glasses: !!o.glasses, cap: !!o.cap,
      kind: o.kind || 'human', color: o.color || '#0d9488',
      scale: o.scale != null ? o.scale
        : stage41 != null ? 1
        : o.age === 'child' ? 0.68 : (o.kind && o.kind !== 'human' ? 0.9 : 1)
    };
    /* Phase 41 fields (only present when set) */
    if (o.ageGroup) out.ageGroup = o.ageGroup;
    if (o.gender) out.gender = o.gender;
    if (o.tags) out.tags = o.tags;
    if (stage41 != null && o.ageStage == null) out.ageStage = stage41;
    /* Phase 36 optional fields (only present when set) */
    if (o.ageStage != null) out.ageStage = o.ageStage;
    if (o.accessories) out.accessories = o.accessories;
    if (o.position) out.position = o.position;
    if (o.handItem) out.handItem = o.handItem;
    if (o.color2) out.color2 = o.color2;
    if (o.hairColor) out.hairColor = o.hairColor;
    /* Phase 40 character-art fields (only present when set; engine
       defaults keep every older archetype rendering as before) */
    ['faceShape', 'eyeStyle', 'noseStyle', 'mouthStyle', 'browStyle',
      'hairStyle', 'beardStyle', 'headwear', 'headwearColor', 'outfitColors',
      'pattern', 'glassesStyle', 'accessoriesList', 'build', 'height',
      'heightScale', 'proportion', 'skinTone',
      /* Phase 44: named expression preset */ 'expression'].forEach(function (k) {
      if (o[k] != null) out[k] = o[k];
    });
    if (o.hairStyle && !o.hair) out.hair = o.hairStyle;
    if (o.beardStyle && o.beardStyle !== 'none') out.beard = true;
    if (o.glassesStyle && o.glassesStyle !== 'none') out.glasses = true;
    return out;
  }
  var CATEGORIES = ['পরিবার', 'বাচ্চা', 'বয়স্ক', 'গ্রামের মানুষ', 'পেশা', 'স্কুল',
    'হাসপাতাল', 'শহর', 'ইতিহাস', 'ধর্মীয়', 'রূপকথা', 'বিজ্ঞান', 'ভৌতিক', 'পশুপাখি', 'English',
    /* Phase 36 folders */
    'বোরকা ও নিকাব', 'রূপকথা ও ভূত', 'ইতিহাস ও মুক্তিযুদ্ধ', 'খেলোয়াড়', 'বিয়ে', 'পেশা-২',
    /* Phase 41 folders (বয়স্ক expanded in place) */
    'শিশু ও বেবি', 'আধুনিক শহর', 'গ্রামবাংলা'];
  var CHARACTERS = [
    /* পরিবার */
    C('বাবা রফিক', 'পরিবার', { outfit: 'panjabi-topi', color: '#0d9488' }),
    C('মা শিউলি', 'পরিবার', { outfit: 'hijab', color: '#db2777' }),
    C('দাদা', 'পরিবার', { outfit: 'panjabi-topi', age: 'elder', hair: 'grey', beard: true, color: '#f1f5f9' }),
    C('দাদি', 'পরিবার', { outfit: 'hijab', age: 'elder', hair: 'grey', color: '#7c3aed' }),
    C('বড় ভাই', 'পরিবার', { outfit: 'shirt-pants', color: '#2563eb' }),
    C('বড় বোন', 'পরিবার', { outfit: 'salwar-kameez', hair: 'long', color: '#d97706' }),
    C('চাচা', 'পরিবার', { outfit: 'panjabi', beard: true, color: '#059669' }),
    C('খালা', 'পরিবার', { outfit: 'sari', hair: 'bun', color: '#b45309' }),
    /* বাচ্চা */
    C('টুনটুন', 'বাচ্চা', { outfit: 'tshirt-pants', age: 'child', color: '#f59e0b' }),
    C('মিম', 'বাচ্চা', { outfit: 'frock', age: 'child', hair: 'long', color: '#ec4899' }),
    C('রাফি', 'বাচ্চা', { outfit: 'panjabi-topi', age: 'child', color: '#ffffff' }),
    C('নুসরাত', 'বাচ্চা', { outfit: 'hijab', age: 'child', color: '#14b8a6' }),
    C('বাবু', 'বাচ্চা', { outfit: 'tshirt-pants', age: 'child', skin: 'light', color: '#38bdf8' }),
    C('পাখি', 'বাচ্চা', { outfit: 'frock', age: 'child', skin: 'warm', color: '#a855f7' }),
    /* বয়স্ক */
    C('মুরব্বি হাজী সাহেব', 'বয়স্ক', { outfit: 'panjabi-topi', age: 'elder', beard: true, glasses: true, color: '#f8fafc' }),
    C('বুড়ি মা', 'বয়স্ক', { outfit: 'sari', age: 'elder', hair: 'grey', glasses: true, color: '#e2e8f0' }),
    C('অবসরপ্রাপ্ত শিক্ষক', 'বয়স্ক', { outfit: 'shirt-pants', age: 'elder', hair: 'grey', glasses: true, color: '#64748b' }),
    C('গ্রামের মাতব্বর', 'বয়স্ক', { outfit: 'panjabi', age: 'elder', beard: true, color: '#92400e' }),
    /* গ্রামের মানুষ */
    C('কৃষক কাকা', 'গ্রামের মানুষ', { outfit: 'farmer', skin: 'warm', color: '#f8fafc' }),
    C('কৃষাণী', 'গ্রামের মানুষ', { outfit: 'sari', hair: 'bun', skin: 'warm', color: '#16a34a' }),
    C('চা দোকানদার', 'গ্রামের মানুষ', { outfit: 'shirt-pants', skin: 'warm', color: '#ea580c' }),
    C('রিকশাওয়ালা', 'গ্রামের মানুষ', { outfit: 'shirt-pants', skin: 'deep', cap: true, color: '#eab308' }),
    C('জেলে ভাই', 'গ্রামের মানুষ', { outfit: 'farmer', skin: 'deep', color: '#0ea5e9' }),
    C('মাঝি', 'গ্রামের মানুষ', { outfit: 'farmer', skin: 'warm', beard: true, color: '#f1f5f9' }),
    /* পেশা */
    C('ডাক্তার সাহেব', 'পেশা', { outfit: 'doctor-coat', glasses: true, color: '#2563eb' }),
    C('নার্স আপা', 'পেশা', { outfit: 'hijab', color: '#f8fafc' }),
    C('শিক্ষক', 'পেশা', { outfit: 'shirt-pants', glasses: true, color: '#7c3aed' }),
    C('শিক্ষিকা', 'পেশা', { outfit: 'hijab', glasses: true, color: '#0f766e' }),
    C('দোকানদার', 'পেশা', { outfit: 'panjabi', color: '#d97706' }),
    C('ড্রাইভার', 'পেশা', { outfit: 'shirt-pants', cap: true, color: '#334155' }),
    C('মেকানিক', 'পেশা', { outfit: 'tshirt-pants', skin: 'warm', color: '#475569' }),
    C('পুলিশ অফিসার', 'পেশা', { outfit: 'shirt-pants', cap: true, color: '#1e3a5f' }),
    /* স্কুল */
    C('ছাত্র আরিফ', 'স্কুল', { outfit: 'school-uniform', age: 'child', color: '#f8fafc' }),
    C('ছাত্রী ফাতিমা', 'স্কুল', { outfit: 'hijab', age: 'child', color: '#1e3a5f' }),
    C('ছাত্রী রিয়া', 'স্কুল', { outfit: 'school-uniform', age: 'child', hair: 'long', color: '#f8fafc' }),
    C('প্রধান শিক্ষক', 'স্কুল', { outfit: 'panjabi-topi', age: 'elder', beard: true, glasses: true, color: '#f1f5f9' }),
    C('দপ্তরি চাচা', 'স্কুল', { outfit: 'shirt-pants', age: 'elder', hair: 'grey', color: '#78716c' }),
    /* হাসপাতাল */
    C('সার্জন', 'হাসপাতাল', { outfit: 'doctor-coat', cap: true, color: '#0d9488' }),
    C('মহিলা ডাক্তার', 'হাসপাতাল', { outfit: 'doctor-coat', hair: 'bun', color: '#db2777' }),
    C('রোগী', 'হাসপাতাল', { outfit: 'shirt-pants', skin: 'light', color: '#bae6fd' }),
    C('ওয়ার্ড বয়', 'হাসপাতাল', { outfit: 'shirt-pants', color: '#22c55e' }),
    /* শহর */
    C('অফিসার সাহেব', 'শহর', { outfit: 'shirt-pants', glasses: true, color: '#1e293b' }),
    C('কলেজ ছাত্র', 'শহর', { outfit: 'tshirt-pants', cap: true, color: '#dc2626' }),
    C('কলেজ ছাত্রী', 'শহর', { outfit: 'salwar-kameez', hair: 'long', color: '#7c3aed' }),
    C('ব্যবসায়ী', 'শহর', { outfit: 'panjabi', beard: true, color: '#0f766e' }),
    C('ডেলিভারি রাইডার', 'শহর', { outfit: 'tshirt-pants', cap: true, color: '#f97316' }),
    /* ইতিহাস */
    C('নবাব সাহেব', 'ইতিহাস', { outfit: 'panjabi', beard: true, color: '#b91c1c' }),
    C('জমিদার বাবু', 'ইতিহাস', { outfit: 'panjabi', glasses: true, color: '#fef3c7' }),
    C('সিপাহী', 'ইতিহাস', { outfit: 'shirt-pants', cap: true, skin: 'warm', color: '#365314' }),
    C('কবি', 'ইতিহাস', { outfit: 'panjabi', hair: 'long', beard: true, color: '#f8fafc' }),
    /* ধর্মীয় */
    C('ইমাম সাহেব', 'ধর্মীয়', { outfit: 'panjabi-topi', beard: true, color: '#f8fafc' }),
    C('মুয়াজ্জিন', 'ধর্মীয়', { outfit: 'panjabi-topi', color: '#ecfdf5' }),
    C('হাফেজ ছাত্র', 'ধর্মীয়', { outfit: 'panjabi-topi', age: 'child', color: '#ffffff' }),
    C('পর্দানশীল মহিলা', 'ধর্মীয়', { outfit: 'burqa', color: '#1e293b' }),
    C('হাজী সাহেবা', 'ধর্মীয়', { outfit: 'burqa', age: 'elder', color: '#334155' }),
    /* রূপকথা */
    C('রাজা', 'রূপকথা', { outfit: 'panjabi', beard: true, color: '#b91c1c' }),
    C('রানী', 'রূপকথা', { outfit: 'sari', hair: 'bun', color: '#db2777' }),
    C('রাজপুত্র', 'রূপকথা', { outfit: 'panjabi', color: '#2563eb' }),
    C('রাজকন্যা', 'রূপকথা', { outfit: 'frock', hair: 'long', color: '#f472b6' }),
    C('বুড়ো জাদুকর', 'রূপকথা', { outfit: 'panjabi', age: 'elder', beard: true, color: '#4c1d95' }),
    C('পরী', 'রূপকথা', { outfit: 'frock', hair: 'long', skin: 'light', color: '#bae6fd' }),
    /* বিজ্ঞান */
    C('বিজ্ঞানী', 'বিজ্ঞান', { outfit: 'doctor-coat', hair: 'grey', glasses: true, color: '#f8fafc' }),
    C('মহিলা বিজ্ঞানী', 'বিজ্ঞান', { outfit: 'doctor-coat', hair: 'bun', glasses: true, color: '#0ea5e9' }),
    C('নভোচারী', 'বিজ্ঞান', { outfit: 'shirt-pants', cap: true, color: '#f8fafc' }),
    C('রোবট বন্ধু', 'বিজ্ঞান', { outfit: 'shirt-pants', skin: 'light', hair: 'bald', glasses: true, color: '#94a3b8' }),
    /* ভৌতিক */
    C('ছায়া মানুষ', 'ভৌতিক', { outfit: 'panjabi', skin: 'deep', hair: 'bald', color: '#111827' }),
    C('বুড়ো পাহারাদার', 'ভৌতিক', { outfit: 'shirt-pants', age: 'elder', hair: 'grey', beard: true, color: '#374151' }),
    C('রাতের পথিক', 'ভৌতিক', { outfit: 'panjabi-topi', color: '#1f2937' }),
    /* পশুপাখি */
    C('বিড়াল মিনি', 'পশুপাখি', { kind: 'cat', color: '#f59e0b', scale: 0.8 }),
    C('কালো বিড়াল', 'পশুপাখি', { kind: 'cat', color: '#1f2937', scale: 0.8 }),
    C('কুকুর টমি', 'পশুপাখি', { kind: 'dog', color: '#b45309', scale: 0.9 }),
    C('পাখি টিয়া', 'পশুপাখি', { kind: 'bird', color: '#22c55e', scale: 0.8 }),
    C('দোয়েল', 'পশুপাখি', { kind: 'bird', color: '#1e293b', scale: 0.75 }),
    C('গরু লালি', 'পশুপাখি', { kind: 'cow', color: '#f8fafc', scale: 1.05 }),
    C('ছাগল', 'পশুপাখি', { kind: 'goat', color: '#e7e5e4', scale: 0.9 }),
    C('মাছ রুই', 'পশুপাখি', { kind: 'fish', color: '#38bdf8', scale: 0.9 }),
    /* English */
    C('Mr. Rahman', 'English', { outfit: 'shirt-pants', glasses: true, color: '#0f766e' }),
    C('Mrs. Rahman', 'English', { outfit: 'hijab', color: '#7c3aed' }),
    C('Teacher Emma', 'English', { outfit: 'salwar-kameez', hair: 'long', skin: 'light', color: '#2563eb' }),
    C('Student Sam', 'English', { outfit: 'school-uniform', age: 'child', color: '#f8fafc' }),
    C('Doctor John', 'English', { outfit: 'doctor-coat', skin: 'light', color: '#334155' }),
    /* ===== Phase 36 archetypes (all ids draw in the shared engine) ===== */
    /* হাসপাতাল (আরও) */
    C('সার্জন ডাক্তার', 'হাসপাতাল', { outfit: 'surgeon', color: '#0d9488' }),
    C('নার্স সিস্টার', 'হাসপাতাল', { outfit: 'nurse', hair: 'bun', color: '#f8fafc' }),
    C('হিজাবি নার্স', 'হাসপাতাল', { outfit: 'hijab', color: '#f8fafc', accessories: { bagType: 'doctor' } }),
    C('রোগী (বিছানায়)', 'হাসপাতাল', { outfit: 'patient', skin: 'light', color: '#dbeafe', position: 'lie-bed' }),
    C('রোগী (বসা)', 'হাসপাতাল', { outfit: 'patient', color: '#dbeafe', position: 'sit-bed' }),
    C('বয়স্ক রোগী', 'হাসপাতাল', { outfit: 'patient', age: 'elder', ageStage: 6, hair: 'grey', color: '#e0e7ff', position: 'lie-bed' }),
    C('শিশু রোগী', 'হাসপাতাল', { outfit: 'patient', age: 'child', ageStage: 1, color: '#fce7f3', position: 'lie-bed' }),
    C('অ্যাম্বুলেন্স ড্রাইভার', 'হাসপাতাল', { outfit: 'shirt-pants', cap: true, color: '#dc2626' }),
    C('ফার্মাসিস্ট', 'হাসপাতাল', { outfit: 'doctor-coat', glasses: true, color: '#16a34a' }),
    /* বোরকা ও নিকাব */
    C('নিকাব পরা মহিলা', 'বোরকা ও নিকাব', { outfit: 'burqa-niqab', color: '#1e293b' }),
    C('নিকাব পরা ছাত্রী', 'বোরকা ও নিকাব', { outfit: 'burqa-niqab', color: '#334155', accessories: { bagType: 'college' } }),
    C('কালো বোরকা', 'বোরকা ও নিকাব', { outfit: 'burqa', color: '#111827' }),
    C('নীল বোরকা', 'বোরকা ও নিকাব', { outfit: 'burqa', color: '#1e3a5f' }),
    C('বোরকা পরা মা', 'বোরকা ও নিকাব', { outfit: 'burqa', color: '#4c1d95', accessories: { bagType: 'hand', bangles: true } }),
    C('বয়স্কা নিকাবি', 'বোরকা ও নিকাব', { outfit: 'burqa-niqab', age: 'elder', ageStage: 6, color: '#374151' }),
    /* রূপকথা ও ভূত */
    C('রাজা মশাই', 'রূপকথা ও ভূত', { outfit: 'king', beard: true, color: '#b91c1c' }),
    C('রানী মা', 'রূপকথা ও ভূত', { outfit: 'queen', hair: 'bun', color: '#db2777' }),
    C('রাজকন্যা ফুল', 'রূপকথা ও ভূত', { outfit: 'princess', hair: 'long', color: '#f472b6' }),
    C('পরী রানী', 'রূপকথা ও ভূত', { outfit: 'fairy', hair: 'long', skin: 'light', color: '#bae6fd' }),
    C('জাদুকর দাদু', 'রূপকথা ও ভূত', { outfit: 'wizard', age: 'elder', ageStage: 6, beard: true, color: '#4c1d95' }),
    C('পেতনি', 'রূপকথা ও ভূত', { kind: 'petni', color: '#f8fafc', scale: 1 }),
    C('মেছো ভূত', 'রূপকথা ও ভূত', { kind: 'mecho-ghost', color: '#e0f2fe', scale: 1 }),
    C('পুকুরের ভূত', 'রূপকথা ও ভূত', { kind: 'pukur-ghost', color: '#cffafe', scale: 1 }),
    C('গেছো ভূত', 'রূপকথা ও ভূত', { kind: 'gecho-ghost', color: '#dcfce7', scale: 1 }),
    C('বাড়ির ভূত', 'রূপকথা ও ভূত', { kind: 'bari-ghost', color: '#e2e8f0', scale: 1 }),
    C('বাচ্চা ভূত', 'রূপকথা ও ভূত', { kind: 'bachcha-ghost', color: '#fdf2f8', scale: 1 }),
    C('শ্মশানের ভূত', 'রূপকথা ও ভূত', { kind: 'shoshan-ghost', color: '#e7e5e4', scale: 1 }),
    C('কঙ্কাল', 'রূপকথা ও ভূত', { kind: 'kankal', color: '#f5f5f4', scale: 1 }),
    C('ব্রহ্মদৈত্য', 'রূপকথা ও ভূত', { kind: 'brahmaditya', color: '#fef3c7', scale: 1.05 }),
    /* ইতিহাস ও মুক্তিযুদ্ধ */
    C('মুক্তিযোদ্ধা', 'ইতিহাস ও মুক্তিযুদ্ধ', { outfit: 'freedom-fighter', skin: 'warm', color: '#365314' }),
    C('তরুণ মুক্তিযোদ্ধা', 'ইতিহাস ও মুক্তিযুদ্ধ', { outfit: 'freedom-fighter', ageStage: 3, color: '#f8fafc' }),
    C('গোয়েন্দা', 'ইতিহাস ও মুক্তিযুদ্ধ', { outfit: 'detective', color: '#57534e' }),
    C('নবাবজাদা', 'ইতিহাস ও মুক্তিযুদ্ধ', { outfit: 'king', color: '#7c2d12' }),
    /* খেলোয়াড় */
    C('ক্রিকেটার', 'খেলোয়াড়', { outfit: 'player', color: '#16a34a' }),
    C('ফুটবলার', 'খেলোয়াড়', { outfit: 'player', color: '#dc2626' }),
    C('ছোট খেলোয়াড়', 'খেলোয়াড়', { outfit: 'player', age: 'child', ageStage: 2, color: '#2563eb' }),
    C('মহিলা খেলোয়াড়', 'খেলোয়াড়', { outfit: 'player', hair: 'ponytail', color: '#db2777' }),
    /* বিয়ে */
    C('বর', 'বিয়ে', { outfit: 'bor-pagri', color: '#fef3c7' }),
    C('কনে', 'বিয়ে', { outfit: 'kone-lal-shari', hair: 'bun', color: '#dc2626', accessories: { bangles: true } }),
    C('বরের বন্ধু', 'বিয়ে', { outfit: 'panjabi', color: '#2563eb' }),
    C('কনের বান্ধবী', 'বিয়ে', { outfit: 'sari', hair: 'long', color: '#f59e0b', accessories: { bangles: true } }),
    C('কাজী সাহেব', 'বিয়ে', { outfit: 'panjabi-topi', beard: true, glasses: true, color: '#f8fafc' }),
    C('ঘটক', 'বিয়ে', { outfit: 'panjabi', age: 'elder', ageStage: 5, glasses: true, color: '#92400e' }),
    /* পেশা-২ */
    C('পাইলট', 'পেশা-২', { outfit: 'pilot', color: '#f8fafc' }),
    C('ফায়ার সার্ভিস কর্মী', 'পেশা-২', { outfit: 'firefighter', color: '#292524' }),
    C('ট্রাফিক পুলিশ', 'পেশা-২', { outfit: 'traffic-police', color: '#f8fafc' }),
    C('পুলিশ কনস্টেবল', 'পেশা-২', { outfit: 'police', color: '#1e3a5f' }),
    C('ডাকপিয়ন', 'পেশা-২', { outfit: 'postman', color: '#0e7490', accessories: { bagType: 'postman' } }),
    C('রাখাল ছেলে', 'পেশা-২', { outfit: 'rakhal', age: 'child', ageStage: 2, skin: 'warm', color: '#f8fafc' }),
    C('গাছি', 'পেশা-২', { outfit: 'gachi', skin: 'warm', color: '#e7e5e4' }),
    C('মুয়াজ্জিন সাহেব', 'পেশা-২', { outfit: 'muazzin', beard: true, color: '#ecfdf5' }),
    C('হাফেজ সাহেব', 'পেশা-২', { outfit: 'hafez', color: '#ffffff' }),
    C('ছোট হাফেজ', 'পেশা-২', { outfit: 'hafez', age: 'child', ageStage: 2, color: '#ffffff' }),
    C('অফিস কর্মী', 'পেশা-২', { outfit: 'shirt-pants', color: '#334155', accessories: { bagType: 'office' }, position: 'desk' }),
    C('স্কুলের ছাত্র (ব্যাগসহ)', 'পেশা-২', { outfit: 'school-uniform', age: 'child', ageStage: 2, color: '#f8fafc', accessories: { bagType: 'school' } }),
    C('কলেজ ছাত্রী (ব্যাগসহ)', 'পেশা-২', { outfit: 'salwar-kameez', hair: 'long', color: '#7c3aed', accessories: { bagType: 'college' } }),
    C('বাজারের ক্রেতা', 'পেশা-২', { outfit: 'panjabi', color: '#0f766e', accessories: { bagType: 'bazar' } }),
    /* বয়সের ধাপ (একই মুখ, বয়স বদলায়) */
    C('শিশু (০ ধাপ)', 'বাচ্চা', { outfit: 'tshirt-pants', age: 'child', ageStage: 0, color: '#38bdf8' }),
    C('কিশোর (২ ধাপ)', 'বাচ্চা', { outfit: 'tshirt-pants', ageStage: 2, color: '#22c55e' }),
    C('তরুণ (৩ ধাপ)', 'শহর', { outfit: 'shirt-pants', ageStage: 3, color: '#2563eb' }),
    C('মধ্যবয়সী (৫ ধাপ)', 'পরিবার', { outfit: 'panjabi-topi', ageStage: 5, beard: true, color: '#0d9488' }),
    C('অনেক বয়স্ক (৭ ধাপ)', 'বয়স্ক', { outfit: 'panjabi-topi', age: 'elder', ageStage: 7, beard: true, glasses: true, color: '#f1f5f9' }),
    /* পশুপাখি (আরও) */
    C('শিয়াল', 'পশুপাখি', { kind: 'shiyal', color: '#ea580c', scale: 0.95 }),
    C('সিংহ', 'পশুপাখি', { kind: 'singho', color: '#f59e0b', scale: 1.05 }),
    C('খরগোশ', 'পশুপাখি', { kind: 'khorgosh', color: '#f8fafc', scale: 0.85 }),
    C('বানর', 'পশুপাখি', { kind: 'banr', color: '#92400e', scale: 0.95 }),
    C('কচ্ছপ', 'পশুপাখি', { kind: 'kochchop', color: '#65a30d', scale: 0.95 }),
    C('কুমির', 'পশুপাখি', { kind: 'kumir', color: '#16a34a', scale: 1 }),
    C('ভালুক', 'পশুপাখি', { kind: 'valluk', color: '#78350f', scale: 1.05 }),
    C('ইঁদুর', 'পশুপাখি', { kind: 'idur', color: '#94a3b8', scale: 0.75 }),
    C('বাঘ', 'পশুপাখি', { kind: 'bagh', color: '#f59e0b', scale: 1.05 }),
    C('কাক', 'পশুপাখি', { kind: 'kak', color: '#1f2937', scale: 0.85 }),
    C('হাতি', 'পশুপাখি', { kind: 'hati', color: '#94a3b8', scale: 1.15 }),
    /* ===== Phase 40 archetypes (original; new face/hair/beard/headwear/
       outfit-colour/pattern/accessory/proportion fields; appended last so
       keyword->character matching order for older names is unchanged) ===== */
    /* পরিবার (আরও) */
    C('মামা করিম', 'পরিবার', { outfit: 'panjabi', faceShape: 'square', eyeStyle: 'almond', noseStyle: 'wide', browStyle: 'thick', hairStyle: 'wavy', beardStyle: 'rounded', headwear: 'topi-knit', headwearColor: '#0d9488', pattern: 'border', build: 'chubby', height: 'short', skin: 'golden', color: '#059669', outfitColors: { top: '#059669', bottom: '#064e3b', accent: '#facc15' }, accessoriesList: ['watch'] }),
    C('ফুপু রেহানা', 'পরিবার', { outfit: 'hijab', faceShape: 'heart', eyeStyle: 'big', mouthStyle: 'lips', headwear: 'hijab-pin', headwearColor: '#7c3aed', pattern: 'dots', build: 'medium', skin: 'light', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#4c1d95', accent: '#fde68a' }, accessoriesList: ['bangles', 'bag-hand'] }),
    C('ছোট চাচা', 'পরিবার', { outfit: 'hoodie-pants', faceShape: 'long', eyeStyle: 'half', hairStyle: 'undercut', beardStyle: 'stubble', pattern: 'stripe', build: 'athletic', height: 'tall', skin: 'tan', color: '#2563eb', outfitColors: { top: '#2563eb', bottom: '#1e293b', accent: '#f8fafc' }, accessoriesList: ['watch'] }),
    C('নববধূ সুমি', 'পরিবার', { outfit: 'abaya', faceShape: 'oval', eyeStyle: 'almond', mouthStyle: 'small', headwear: 'hijab-drape', headwearColor: '#831843', pattern: 'border', build: 'slim', skin: 'fair', color: '#db2777', outfitColors: { top: '#831843', bottom: '#500724', accent: '#facc15' }, accessoriesList: ['jewelry-earrings', 'bangles'] }),
    C('যমজ ভাই রনি', 'পরিবার', { outfit: 'sweater-pants', ageStage: 3, faceShape: 'round', eyeStyle: 'wide', hairStyle: 'curtain', pattern: 'check', build: 'slim', height: 'tall', proportion: 'slim-tall', skin: 'medium', color: '#d97706', outfitColors: { top: '#d97706', bottom: '#78350f', accent: '#fef3c7' } }),
    /* বাচ্চা (আরও) */
    C('ছোট্ট আয়েশা', 'বাচ্চা', { outfit: 'hijab', age: 'child', ageStage: 1, faceShape: 'round', eyeStyle: 'big', mouthStyle: 'wide', headwear: 'hijab-pin', headwearColor: '#ec4899', pattern: 'dots', proportion: 'chibi', skin: 'light', color: '#ec4899', outfitColors: { top: '#ec4899', bottom: '#831843', accent: '#ffffff' }, accessoriesList: ['flower-clip'] }),
    C('দুষ্টু সাকিব', 'বাচ্চা', { outfit: 'tshirt-pants', age: 'child', ageStage: 2, faceShape: 'square', eyeStyle: 'starry', hairStyle: 'spiky', mouthStyle: 'grin', pattern: 'stripe', build: 'athletic', skin: 'warm', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#1e3a5f', accent: '#facc15' }, accessoriesList: ['watch'] }),
    C('মিষ্টি তানিয়া', 'বাচ্চা', { outfit: 'frock', age: 'child', ageStage: 2, faceShape: 'heart', eyeStyle: 'big', hairStyle: 'pigtails', hairColor: '#4a2c17', pattern: 'dots', proportion: 'big-head', skin: 'fair', color: '#a855f7', outfitColors: { top: '#a855f7', bottom: '#6b21a8', accent: '#fde68a' }, accessoriesList: ['flower-clip', 'bracelet'] }),
    C('ছোট হাফেজ রিয়াদ', 'বাচ্চা', { outfit: 'hafez', age: 'child', ageStage: 2, faceShape: 'oval', eyeStyle: 'round', headwear: 'topi-embroidered', headwearColor: '#f8fafc', pattern: 'border', build: 'slim', skin: 'golden', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#e2e8f0', accent: '#0d9488' }, accessoriesList: ['tasbih'] }),
    C('বৃষ্টির ছেলে নিলয়', 'বাচ্চা', { outfit: 'raincoat', age: 'child', ageStage: 2, faceShape: 'round', eyeStyle: 'wide', hairStyle: 'fringe', pattern: 'plain', build: 'medium', skin: 'medium', color: '#facc15', outfitColors: { top: '#facc15', bottom: '#2563eb', accent: '#dc2626' }, accessoriesList: ['bag-school'] }),
    /* বয়স্ক (আরও) */
    C('হাজী দাদা (লম্বা দাড়ি)', 'বয়স্ক', { outfit: 'panjabi-topi', age: 'elder', ageStage: 7, faceShape: 'long', eyeStyle: 'half', noseStyle: 'pointed', browStyle: 'raised', hairStyle: 'grey', beardStyle: 'pointed', headwear: 'topi-flat', headwearColor: '#f1f5f9', glassesStyle: 'half', build: 'thin', height: 'short', skin: 'warm', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#cbd5e1', accent: '#0d9488' }, accessoriesList: ['tasbih'] }),
    C('দাদি (চশমা পরা)', 'বয়স্ক', { outfit: 'hijab', age: 'elder', ageStage: 6, faceShape: 'round', eyeStyle: 'sleepy', mouthStyle: 'small', headwear: 'hijab-drape', headwearColor: '#475569', glassesStyle: 'round', build: 'chubby', height: 'short', skin: 'medium', color: '#64748b', outfitColors: { top: '#64748b', bottom: '#334155', accent: '#f8fafc' }, accessoriesList: ['tasbih'] }),
    C('অবসরপ্রাপ্ত পোস্টমাস্টার', 'বয়স্ক', { outfit: 'blazer-pants', age: 'elder', ageStage: 6, faceShape: 'square', eyeStyle: 'almond', hairStyle: 'side-part', hairColor: '#9ca3af', beardStyle: 'mustache', glassesStyle: 'square', pattern: 'check', build: 'medium', skin: 'tan', color: '#334155', outfitColors: { top: '#334155', bottom: '#0f172a', accent: '#facc15' }, accessoriesList: ['watch', 'bag-office'] }),
    C('গ্রামের বুড়ো মাঝি', 'বয়স্ক', { outfit: 'farmer', age: 'elder', ageStage: 6, faceShape: 'long', eyeStyle: 'half', hairStyle: 'bald', beardStyle: 'chinstrap', headwear: 'gamcha', headwearColor: '#dc2626', build: 'thin', skin: 'espresso', color: '#e7e5e4', outfitColors: { top: '#e7e5e4', bottom: '#365314', accent: '#dc2626' } }),
    /* গ্রামের মানুষ (আরও) */
    C('ধান কাটা কৃষক', 'গ্রামের মানুষ', { outfit: 'farmer', faceShape: 'square', eyeStyle: 'half', hairStyle: 'buzz', beardStyle: 'stubble', headwear: 'gamcha', headwearColor: '#16a34a', build: 'athletic', height: 'tall', skin: 'rich', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#365314', accent: '#16a34a' } }),
    C('সবজি বিক্রেতা আপা', 'গ্রামের মানুষ', { outfit: 'sari', faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'bun', pattern: 'border', build: 'medium', skin: 'warm', color: '#16a34a', outfitColors: { top: '#16a34a', bottom: '#14532d', accent: '#facc15' }, accessoriesList: ['bangles', 'bag-bazar'] }),
    C('চায়ের দোকানের ছেলে', 'গ্রামের মানুষ', { outfit: 'shopkeeper', ageStage: 3, faceShape: 'round', eyeStyle: 'wide', hairStyle: 'curly', mouthStyle: 'grin', pattern: 'check', build: 'slim', skin: 'golden', color: '#ea580c', outfitColors: { top: '#ea580c', bottom: '#7c2d12', accent: '#fef3c7' } }),
    C('নৌকার মাঝি (তরুণ)', 'গ্রামের মানুষ', { outfit: 'farmer', ageStage: 3, faceShape: 'long', eyeStyle: 'almond', hairStyle: 'wavy', beardStyle: 'short', headwear: 'hat-wide', headwearColor: '#d9a441', build: 'athletic', skin: 'deep', color: '#0ea5e9', outfitColors: { top: '#0ea5e9', bottom: '#075985', accent: '#f8fafc' } }),
    C('হাঁস পালনকারী খালা', 'গ্রামের মানুষ', { outfit: 'salwar-kameez', faceShape: 'heart', eyeStyle: 'round', hairStyle: 'side-braid', pattern: 'dots', build: 'chubby', skin: 'tan', color: '#0d9488', outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#fde68a' }, accessoriesList: ['scarf'] }),
    /* পেশা (আরও) */
    C('রাঁধুনি ওস্তাদ', 'পেশা', { outfit: 'chef', faceShape: 'round', eyeStyle: 'wide', hairStyle: 'buzz', beardStyle: 'imperial', pattern: 'plain', build: 'heavy', height: 'short', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#334155', accent: '#dc2626' }, accessoriesList: ['watch'] }),
    C('মহিলা রাঁধুনি', 'পেশা', { outfit: 'chef', faceShape: 'oval', eyeStyle: 'big', hairStyle: 'bun', mouthStyle: 'lips', pattern: 'plain', build: 'medium', skin: 'light', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#831843', accent: '#db2777' }, accessoriesList: ['bangles'] }),
    C('ব্যাংক কর্মকর্তা', 'পেশা', { outfit: 'blazer-pants', faceShape: 'square', eyeStyle: 'almond', hairStyle: 'side-part', glassesStyle: 'square', pattern: 'stripe', build: 'medium', height: 'tall', skin: 'medium', color: '#1e293b', outfitColors: { top: '#1e293b', bottom: '#0f172a', accent: '#38bdf8' }, accessoriesList: ['watch', 'bag-office'] }),
    C('মহিলা ব্যাংকার', 'পেশা', { outfit: 'hijab', faceShape: 'oval', eyeStyle: 'almond', headwear: 'hijab-pin', headwearColor: '#1e3a5f', glassesStyle: 'half', pattern: 'plain', build: 'slim', skin: 'fair', color: '#1e3a5f', outfitColors: { top: '#1e3a5f', bottom: '#0f172a', accent: '#facc15' }, accessoriesList: ['bag-hand', 'watch'] }),
    C('ইলেকট্রিক মিস্ত্রি', 'পেশা', { outfit: 'shirt-pants', faceShape: 'long', eyeStyle: 'half', hairStyle: 'spiky', beardStyle: 'goatee', headwear: 'cap', headwearColor: '#f59e0b', build: 'athletic', skin: 'warm', color: '#475569', outfitColors: { top: '#475569', bottom: '#1e293b', accent: '#f59e0b' }, accessoriesList: ['bag'] }),
    /* স্কুল (আরও) */
    C('ছাত্রী মরিয়ম (হিজাব)', 'স্কুল', { outfit: 'hijab', age: 'child', ageStage: 2, faceShape: 'heart', eyeStyle: 'big', headwear: 'hijab-pin', headwearColor: '#ffffff', pattern: 'plain', build: 'slim', skin: 'light', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#1e3a5f', accent: '#dc2626' }, accessoriesList: ['bag-school'] }),
    C('ছাত্র তামিম (চশমা)', 'স্কুল', { outfit: 'school-uniform', age: 'child', ageStage: 2, faceShape: 'oval', eyeStyle: 'round', hairStyle: 'fringe', glassesStyle: 'round', pattern: 'plain', build: 'thin', proportion: 'big-head', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#1e3a5f', accent: '#2563eb' }, accessoriesList: ['bag-school', 'watch'] }),
    C('ক্লাস ক্যাপ্টেন রিয়া', 'স্কুল', { outfit: 'school-uniform', ageStage: 3, faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'ponytail', mouthStyle: 'wide', build: 'athletic', height: 'tall', skin: 'golden', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#7c2d12', accent: '#f59e0b' }, accessoriesList: ['bag-school'] }),
    C('মাদ্রাসার ছাত্র', 'স্কুল', { outfit: 'hafez', age: 'child', ageStage: 2, faceShape: 'round', eyeStyle: 'round', headwear: 'topi-knit', headwearColor: '#ecfdf5', pattern: 'border', build: 'medium', skin: 'warm', color: '#ecfdf5', outfitColors: { top: '#ecfdf5', bottom: '#a7f3d0', accent: '#059669' }, accessoriesList: ['bag-school'] }),
    /* হাসপাতাল (আরও) */
    C('শিশু বিশেষজ্ঞ ডাক্তার', 'হাসপাতাল', { outfit: 'doctor-coat', faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'wavy', beardStyle: 'short', glassesStyle: 'round', build: 'medium', skin: 'medium', color: '#0ea5e9', outfitColors: { top: '#f8fafc', bottom: '#075985', accent: '#0ea5e9' }, accessoriesList: ['bag-doctor', 'watch'] }),
    C('হিজাবি মহিলা ডাক্তার', 'হাসপাতাল', { outfit: 'doctor-coat', faceShape: 'heart', eyeStyle: 'big', headwear: 'hijab', headwearColor: '#f8fafc', mouthStyle: 'small', build: 'slim', skin: 'fair', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#0d9488', accent: '#db2777' }, accessoriesList: ['bag-doctor'] }),
    C('ল্যাব টেকনিশিয়ান', 'হাসপাতাল', { outfit: 'doctor-coat', ageStage: 3, faceShape: 'square', eyeStyle: 'half', hairStyle: 'bob', glassesStyle: 'square', pattern: 'plain', build: 'slim', skin: 'tan', color: '#e0f2fe', outfitColors: { top: '#e0f2fe', bottom: '#334155', accent: '#0284c7' } }),
    C('বয়স্কা রোগী (বসা)', 'হাসপাতাল', { outfit: 'patient', age: 'elder', ageStage: 6, faceShape: 'round', eyeStyle: 'sleepy', hairStyle: 'grey', headwear: 'scarf', headwearColor: '#e2e8f0', glassesStyle: 'half', build: 'chubby', skin: 'medium', color: '#fce7f3', outfitColors: { top: '#fce7f3', bottom: '#f9a8d4', accent: '#db2777' }, position: 'sit-bed' }),
    /* শহর (আরও) */
    C('অফিসের আপা (কুর্তি)', 'শহর', { outfit: 'kurti', faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'bob', mouthStyle: 'lips', pattern: 'border', build: 'slim', height: 'tall', proportion: 'slim-tall', skin: 'light', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#1e293b', accent: '#facc15' }, accessoriesList: ['bag-hand', 'jewelry-earrings'] }),
    C('স্টার্টআপ তরুণ', 'শহর', { outfit: 'hoodie-pants', ageStage: 3, faceShape: 'long', eyeStyle: 'half', hairStyle: 'mohawk', beardStyle: 'stubble', glassesStyle: 'square', pattern: 'plain', build: 'slim', skin: 'medium', color: '#111827', outfitColors: { top: '#111827', bottom: '#374151', accent: '#22c55e' }, accessoriesList: ['bag-college', 'watch'] }),
    C('বাইকার যুবক', 'শহর', { outfit: 'raincoat', ageStage: 3, faceShape: 'square', eyeStyle: 'almond', hairStyle: 'buzz', beardStyle: 'short', glassesStyle: 'sunglasses', build: 'athletic', height: 'tall', skin: 'warm', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#111827', accent: '#f8fafc' }, accessoriesList: ['watch'] }),
    C('শপিং করা আন্টি', 'শহর', { outfit: 'abaya', faceShape: 'round', eyeStyle: 'big', headwear: 'hijab-drape', headwearColor: '#4c1d95', pattern: 'dots', build: 'chubby', skin: 'golden', color: '#4c1d95', outfitColors: { top: '#4c1d95', bottom: '#2e1065', accent: '#facc15' }, accessoriesList: ['bag-hand', 'bangles', 'jewelry-necklace'] }),
    C('রাইড শেয়ার চালক', 'শহর', { outfit: 'shirt-pants', faceShape: 'oval', eyeStyle: 'round', hairStyle: 'short', beardStyle: 'mustache', headwear: 'cap-back', headwearColor: '#16a34a', pattern: 'check', build: 'medium', skin: 'deep', color: '#16a34a', outfitColors: { top: '#16a34a', bottom: '#14532d', accent: '#f8fafc' } }),
    /* ইতিহাস (আরও) */
    C('নবাবের উজির', 'ইতিহাস', { outfit: 'panjabi', age: 'elder', ageStage: 5, faceShape: 'long', eyeStyle: 'half', noseStyle: 'sharp', browStyle: 'straight', hairStyle: 'grey', beardStyle: 'imperial', headwear: 'pagri', headwearColor: '#fef3c7', pattern: 'border', build: 'thin', height: 'tall', skin: 'medium', color: '#7c2d12', outfitColors: { top: '#7c2d12', bottom: '#431407', accent: '#facc15' } }),
    C('জমিদার গিন্নি', 'ইতিহাস', { outfit: 'sari', faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'bun', mouthStyle: 'lips', pattern: 'border', build: 'medium', skin: 'fair', color: '#b91c1c', outfitColors: { top: '#b91c1c', bottom: '#7f1d1d', accent: '#facc15' }, accessoriesList: ['jewelry-necklace', 'jewelry-earrings', 'bangles'] }),
    C('পুরনো দিনের কেরানি', 'ইতিহাস', { outfit: 'shirt-pants', ageStage: 5, faceShape: 'square', eyeStyle: 'sleepy', hairStyle: 'side-part', hairColor: '#9ca3af', beardStyle: 'mustache', glassesStyle: 'half', pattern: 'stripe', build: 'thin', skin: 'tan', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#57534e', accent: '#92400e' }, accessoriesList: ['bag-office'] }),
    /* ধর্মীয় (আরও) */
    C('খতিব সাহেব', 'ধর্মীয়', { outfit: 'panjabi-topi', ageStage: 5, faceShape: 'oval', eyeStyle: 'almond', browStyle: 'natural', beardStyle: 'full', headwear: 'topi-embroidered', headwearColor: '#f8fafc', pattern: 'border', build: 'medium', height: 'tall', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#e2e8f0', accent: '#b45309' }, accessoriesList: ['tasbih'] }),
    C('তরুণ হাফেজ', 'ধর্মীয়', { outfit: 'hafez', ageStage: 3, faceShape: 'round', eyeStyle: 'round', beardStyle: 'stubble', headwear: 'topi-knit', headwearColor: '#ffffff', build: 'slim', skin: 'golden', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#f1f5f9', accent: '#059669' }, accessoriesList: ['tasbih'] }),
    C('মহিলা আলেমা', 'ধর্মীয়', { outfit: 'abaya', faceShape: 'oval', eyeStyle: 'almond', mouthStyle: 'small', headwear: 'hijab-drape', headwearColor: '#134e4a', glassesStyle: 'round', pattern: 'plain', build: 'medium', skin: 'medium', color: '#134e4a', outfitColors: { top: '#134e4a', bottom: '#042f2e', accent: '#fde68a' }, accessoriesList: ['bag-hand'] }),
    C('ওয়াজের শ্রোতা দাদা', 'ধর্মীয়', { outfit: 'panjabi', age: 'elder', ageStage: 6, faceShape: 'long', eyeStyle: 'half', hairStyle: 'grey', beardStyle: 'long', headwear: 'pagri-simple', headwearColor: '#f1f5f9', build: 'thin', skin: 'warm', color: '#ecfdf5', outfitColors: { top: '#ecfdf5', bottom: '#a7f3d0', accent: '#047857' }, accessoriesList: ['tasbih'] }),
    /* রূপকথা (আরও) */
    C('ছোট রাজপুত্র (মুকুট)', 'রূপকথা', { outfit: 'king', ageStage: 3, faceShape: 'oval', eyeStyle: 'wide', hairStyle: 'wavy', headwear: 'crown', headwearColor: '#facc15', pattern: 'border', build: 'slim', height: 'tall', skin: 'fair', color: '#2563eb', outfitColors: { top: '#2563eb', bottom: '#1e3a5f', accent: '#facc15' } }),
    C('ফুলপরী ছোট্ট', 'রূপকথা', { outfit: 'fairy', age: 'child', ageStage: 2, faceShape: 'heart', eyeStyle: 'starry', hairStyle: 'twin-buns', hairColor: '#ec4899', headwear: 'flower', pattern: 'dots', proportion: 'chibi', skin: 'porcelain', color: '#f9a8d4', outfitColors: { top: '#f9a8d4', bottom: '#db2777', accent: '#fef3c7' }, accessoriesList: ['flower-clip'] }),
    C('দয়ালু রানী', 'রূপকথা', { outfit: 'queen', faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'bun', mouthStyle: 'lips', headwear: 'crown', headwearColor: '#f59e0b', pattern: 'border', build: 'medium', skin: 'fair', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#4c1d95', accent: '#facc15' }, accessoriesList: ['jewelry-necklace', 'jewelry-earrings'] }),
    /* বিজ্ঞান (আরও) */
    C('তরুণ গবেষক', 'বিজ্ঞান', { outfit: 'doctor-coat', ageStage: 3, faceShape: 'long', eyeStyle: 'half', hairStyle: 'curtain', glassesStyle: 'square', build: 'thin', height: 'very-tall', proportion: 'slim-tall', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#334155', accent: '#7c3aed' }, accessoriesList: ['watch'] }),
    C('মহাকাশচারী আপা', 'বিজ্ঞান', { outfit: 'shirt-pants', faceShape: 'oval', eyeStyle: 'wide', hairStyle: 'ponytail', headwear: 'hat', headwearColor: '#f8fafc', build: 'athletic', skin: 'light', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#1e3a5f', accent: '#dc2626' }, accessoriesList: ['bag'] }),
    C('ছোট্ট আবিষ্কারক', 'বিজ্ঞান', { outfit: 'hoodie-pants', age: 'child', ageStage: 2, faceShape: 'round', eyeStyle: 'starry', hairStyle: 'afro', glassesStyle: 'round', pattern: 'dots', proportion: 'big-head', skin: 'deep', color: '#f59e0b', outfitColors: { top: '#f59e0b', bottom: '#92400e', accent: '#2563eb' }, accessoriesList: ['bag-school'] }),
    /* ভৌতিক (আরও) */
    C('রাতের চৌকিদার', 'ভৌতিক', { outfit: 'shirt-pants', ageStage: 5, faceShape: 'square', eyeStyle: 'sleepy', hairStyle: 'buzz', beardStyle: 'sideburns', headwear: 'cap', headwearColor: '#1f2937', build: 'heavy', skin: 'deep', color: '#374151', outfitColors: { top: '#374151', bottom: '#111827', accent: '#facc15' } }),
    C('পুরনো বাড়ির বুড়ি', 'ভৌতিক', { outfit: 'sari', age: 'elder', ageStage: 7, faceShape: 'long', eyeStyle: 'half', noseStyle: 'sharp', hairStyle: 'grey', mouthStyle: 'flat', pattern: 'plain', build: 'thin', height: 'short', skin: 'porcelain', color: '#e2e8f0', outfitColors: { top: '#e2e8f0', bottom: '#94a3b8', accent: '#475569' } }),
    /* পশুপাখি (আরও — Phase 37 species kinds) */
    C('পান্ডা পুচকু', 'পশুপাখি', { kind: 'panda', color: '#f8fafc', scale: 0.95, build: 'chubby', proportion: 'chibi' }),
    C('প্যাঁচা জ্ঞানী', 'পশুপাখি', { kind: 'owl', color: '#92400e', scale: 0.85, eyeStyle: 'big', glassesStyle: 'round' }),
    C('হাঁস প্যাঁকপ্যাঁক', 'পশুপাখি', { kind: 'duck', color: '#facc15', scale: 0.85, build: 'chubby' }),
    C('ব্যাঙ লাফু', 'পশুপাখি', { kind: 'frog', color: '#22c55e', scale: 0.8, eyeStyle: 'wide' }),
    C('রোবট টিনটিন', 'পশুপাখি', { kind: 'robot', color: '#94a3b8', scale: 0.95, build: 'medium', eyeStyle: 'starry' }),
    C('মিষ্টি ভূত ভুতু', 'পশুপাখি', { kind: 'ghost', color: '#e0f2fe', scale: 0.9, eyeStyle: 'big', proportion: 'chibi' }),
    C('ড্রাগন ছানা', 'পশুপাখি', { kind: 'dragon', color: '#16a34a', scale: 0.95, build: 'athletic' }),
    C('এলিয়েন জিকু', 'পশুপাখি', { kind: 'alien', color: '#4ade80', scale: 0.9, eyeStyle: 'wide', proportion: 'big-head' }),
    /* English (আরও) */
    C('Miss Fatima', 'English', { outfit: 'hijab', faceShape: 'oval', eyeStyle: 'almond', headwear: 'hijab-pin', headwearColor: '#0f766e', glassesStyle: 'half', build: 'slim', skin: 'medium', color: '#0f766e', outfitColors: { top: '#0f766e', bottom: '#134e4a', accent: '#fde68a' }, accessoriesList: ['bag-hand'] }),
    C('Coach Arif', 'English', { outfit: 'player', faceShape: 'square', eyeStyle: 'almond', hairStyle: 'buzz', beardStyle: 'short', headwear: 'cap', headwearColor: '#dc2626', build: 'athletic', height: 'tall', skin: 'warm', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#7f1d1d', accent: '#ffffff' }, accessoriesList: ['watch'] }),
    C('Grandma Rose', 'English', { outfit: 'sari', age: 'elder', ageStage: 6, faceShape: 'round', eyeStyle: 'sleepy', hairStyle: 'bun', hairColor: '#e5e7eb', glassesStyle: 'round', pattern: 'dots', build: 'chubby', height: 'short', skin: 'porcelain', color: '#f472b6', outfitColors: { top: '#f472b6', bottom: '#831843', accent: '#ffffff' }, accessoriesList: ['jewelry-necklace'] }),
    /* বোরকা ও নিকাব (আরও) */
    C('আবায়া পরা ছাত্রী', 'বোরকা ও নিকাব', { outfit: 'abaya', ageStage: 3, faceShape: 'oval', eyeStyle: 'almond', headwear: 'hijab-drape', headwearColor: '#111827', pattern: 'border', build: 'slim', skin: 'medium', color: '#111827', outfitColors: { top: '#111827', bottom: '#000000', accent: '#d9a441' }, accessoriesList: ['bag-college'] }),
    C('গোলাপি হিজাবি আপা', 'বোরকা ও নিকাব', { outfit: 'hijab', faceShape: 'heart', eyeStyle: 'big', mouthStyle: 'lips', headwear: 'hijab-pin', headwearColor: '#f9a8d4', pattern: 'dots', build: 'medium', skin: 'fair', color: '#ec4899', outfitColors: { top: '#ec4899', bottom: '#831843', accent: '#ffffff' }, accessoriesList: ['bag-hand', 'bangles'] }),
    C('নিকাবি শিক্ষিকা', 'বোরকা ও নিকাব', { outfit: 'burqa-niqab', faceShape: 'oval', eyeStyle: 'almond', glassesStyle: 'half', pattern: 'plain', build: 'medium', height: 'tall', skin: 'medium', color: '#1e293b', outfitColors: { top: '#1e293b', bottom: '#0f172a', accent: '#38bdf8' }, accessoriesList: ['bag-office'] }),
    /* রূপকথা ও ভূত (আরও) */
    C('ছোট্ট পরী ফুলকি', 'রূপকথা ও ভূত', { outfit: 'fairy', age: 'child', ageStage: 1, faceShape: 'round', eyeStyle: 'starry', hairStyle: 'pigtails', hairColor: '#d9a441', headwear: 'flower', pattern: 'dots', proportion: 'chibi', skin: 'porcelain', color: '#bae6fd', outfitColors: { top: '#bae6fd', bottom: '#38bdf8', accent: '#fde68a' } }),
    C('বুড়ো জাদুকরী', 'রূপকথা ও ভূত', { outfit: 'wizard', age: 'elder', ageStage: 6, faceShape: 'long', eyeStyle: 'half', noseStyle: 'sharp', hairStyle: 'long', hairColor: '#e5e7eb', mouthStyle: 'flat', pattern: 'dots', build: 'thin', skin: 'porcelain', color: '#4c1d95', outfitColors: { top: '#4c1d95', bottom: '#2e1065', accent: '#facc15' } }),
    C('রাজকুমারী চাঁদনী', 'রূপকথা ও ভূত', { outfit: 'princess', ageStage: 3, faceShape: 'heart', eyeStyle: 'big', hairStyle: 'long', hairColor: '#2b2118', headwear: 'flower', mouthStyle: 'lips', pattern: 'border', build: 'slim', skin: 'fair', color: '#38bdf8', outfitColors: { top: '#38bdf8', bottom: '#075985', accent: '#fde68a' }, accessoriesList: ['jewelry-necklace', 'jewelry-earrings'] }),
    /* ইতিহাস ও মুক্তিযুদ্ধ (আরও) */
    C('তরুণী মুক্তিযোদ্ধা', 'ইতিহাস ও মুক্তিযুদ্ধ', { outfit: 'freedom-fighter', ageStage: 3, faceShape: 'oval', eyeStyle: 'almond', hairStyle: 'braid', browStyle: 'straight', build: 'athletic', height: 'tall', skin: 'warm', color: '#365314', outfitColors: { top: '#365314', bottom: '#1a2e05', accent: '#dc2626' } }),
    C('গ্রামের সংগঠক', 'ইতিহাস ও মুক্তিযুদ্ধ', { outfit: 'panjabi', ageStage: 4, faceShape: 'square', eyeStyle: 'round', hairStyle: 'side-part', beardStyle: 'short', headwear: 'gamcha', headwearColor: '#16a34a', build: 'medium', skin: 'tan', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['bag'] }),
    /* খেলোয়াড় (আরও) */
    C('ক্রিকেট অধিনায়ক', 'খেলোয়াড়', { outfit: 'player', faceShape: 'square', eyeStyle: 'almond', hairStyle: 'short', beardStyle: 'short', headwear: 'cap', headwearColor: '#16a34a', build: 'athletic', height: 'tall', skin: 'medium', color: '#16a34a', outfitColors: { top: '#16a34a', bottom: '#14532d', accent: '#facc15' }, accessoriesList: ['watch'] }),
    C('হিজাবি ফুটবলার', 'খেলোয়াড়', { outfit: 'player', ageStage: 3, faceShape: 'oval', eyeStyle: 'wide', headwear: 'hijab', headwearColor: '#dc2626', build: 'athletic', height: 'medium', skin: 'golden', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#7f1d1d', accent: '#ffffff' } }),
    C('ছোট ক্রিকেটার বাবু', 'খেলোয়াড়', { outfit: 'player', age: 'child', ageStage: 2, faceShape: 'round', eyeStyle: 'big', hairStyle: 'spiky', headwear: 'cap-back', headwearColor: '#2563eb', mouthStyle: 'grin', build: 'slim', proportion: 'big-head', skin: 'warm', color: '#2563eb', outfitColors: { top: '#2563eb', bottom: '#1e3a5f', accent: '#facc15' } }),
    /* বিয়ে (আরও) */
    C('বর (সাদা শেরওয়ানি)', 'বিয়ে', { outfit: 'bor-pagri', faceShape: 'oval', eyeStyle: 'almond', beardStyle: 'short', headwear: 'pagri', headwearColor: '#fef3c7', pattern: 'border', build: 'medium', height: 'tall', skin: 'medium', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#fde68a', accent: '#b45309' }, accessoriesList: ['watch'] }),
    C('কনে (হিজাবি)', 'বিয়ে', { outfit: 'abaya', faceShape: 'heart', eyeStyle: 'big', mouthStyle: 'lips', headwear: 'hijab-pin', headwearColor: '#fef3c7', pattern: 'border', build: 'slim', skin: 'fair', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#7f1d1d', accent: '#facc15' }, accessoriesList: ['jewelry-necklace', 'jewelry-earrings', 'bangles'] }),
    C('গায়ে হলুদের বান্ধবী', 'বিয়ে', { outfit: 'sari', ageStage: 3, faceShape: 'oval', eyeStyle: 'big', hairStyle: 'side-braid', headwear: 'flower', pattern: 'dots', build: 'slim', skin: 'golden', color: '#facc15', outfitColors: { top: '#facc15', bottom: '#d97706', accent: '#dc2626' }, accessoriesList: ['bangles', 'flower-clip'] }),
    C('বিয়ের ফটোগ্রাফার', 'বিয়ে', { outfit: 'shirt-pants', ageStage: 3, faceShape: 'long', eyeStyle: 'half', hairStyle: 'topknot', beardStyle: 'goatee', glassesStyle: 'square', pattern: 'check', build: 'slim', height: 'tall', skin: 'medium', color: '#334155', outfitColors: { top: '#334155', bottom: '#0f172a', accent: '#f59e0b' }, accessoriesList: ['bag', 'watch'] }),
    /* পেশা-২ (আরও) */
    C('ডেলিভারি আপা', 'পেশা-২', { outfit: 'hijab', ageStage: 3, faceShape: 'oval', eyeStyle: 'almond', headwear: 'hijab', headwearColor: '#f97316', build: 'athletic', skin: 'warm', color: '#f97316', outfitColors: { top: '#f97316', bottom: '#7c2d12', accent: '#ffffff' }, accessoriesList: ['bag'] }),
    C('সিকিউরিটি গার্ড', 'পেশা-২', { outfit: 'police', faceShape: 'square', eyeStyle: 'half', hairStyle: 'buzz', beardStyle: 'mustache', headwear: 'cap', headwearColor: '#1e3a5f', build: 'heavy', height: 'tall', skin: 'deep', color: '#1e3a5f', outfitColors: { top: '#1e3a5f', bottom: '#0f172a', accent: '#facc15' } }),
    C('বিউটি পার্লার আপা', 'পেশা-২', { outfit: 'kurti', faceShape: 'heart', eyeStyle: 'big', hairStyle: 'wavy', hairColor: '#9a3412', mouthStyle: 'lips', pattern: 'dots', build: 'medium', skin: 'fair', color: '#db2777', outfitColors: { top: '#db2777', bottom: '#831843', accent: '#fde68a' }, accessoriesList: ['jewelry-earrings', 'bracelet'] }),
    C('মোবাইল মিস্ত্রি', 'পেশা-২', { outfit: 'tshirt-pants', ageStage: 3, faceShape: 'oval', eyeStyle: 'half', hairStyle: 'dreadlocks', beardStyle: 'stubble', glassesStyle: 'round', pattern: 'stripe', build: 'slim', skin: 'tan', color: '#0ea5e9', outfitColors: { top: '#0ea5e9', bottom: '#1e293b', accent: '#facc15' }, accessoriesList: ['watch'] }),
    C('ফুল বিক্রেতা মেয়ে', 'পেশা-২', { outfit: 'salwar-kameez', ageStage: 3, faceShape: 'round', eyeStyle: 'big', hairStyle: 'braid', headwear: 'flower', pattern: 'dots', build: 'slim', skin: 'warm', color: '#ec4899', outfitColors: { top: '#ec4899', bottom: '#831843', accent: '#fde68a' }, accessoriesList: ['flower-clip', 'bangles'] })
    ,
    /* ===== Phase 41 archetypes (original; ageGroup baby..old x male/
       female x modern-city/village coverage; appended last so keyword->
       character matching order for older names is unchanged) ===== */
    /* শিশু ও বেবি — baby/toddler/child/preteen, modern + village */
    C('বেবি ছেলে আরিয়ান', 'শিশু ও বেবি', { outfit: 'baby-romper', ageGroup: 'baby', gender: 'male', hairStyle: 'fringe', faceShape: 'round', eyeStyle: 'big', proportion: 'chibi', skin: 'light', color: '#38bdf8', outfitColors: { top: '#38bdf8', bottom: '#2563eb', accent: '#ffffff' }, tags: 'বেবি শিশু baby আধুনিক' }),
    C('বেবি মেয়ে আয়রা', 'শিশু ও বেবি', { outfit: 'baby-romper', ageGroup: 'baby', gender: 'female', hairStyle: 'twin-buns', headwear: 'flower', faceShape: 'round', eyeStyle: 'big', proportion: 'chibi', skin: 'fair', color: '#f9a8d4', outfitColors: { top: '#f9a8d4', bottom: '#ec4899', accent: '#ffffff' }, accessoriesList: ['flower-clip'], tags: 'বেবি শিশু baby মেয়ে আধুনিক' }),
    C('গ্রামের বেবি ছেলে', 'শিশু ও বেবি', { outfit: 'baby-romper', ageGroup: 'baby', gender: 'male', hairStyle: 'curly', faceShape: 'round', eyeStyle: 'wide', proportion: 'big-head', skin: 'warm', color: '#facc15', outfitColors: { top: '#facc15', bottom: '#16a34a', accent: '#dc2626' }, tags: 'বেবি শিশু baby গ্রাম' }),
    C('গ্রামের বেবি মেয়ে', 'শিশু ও বেবি', { outfit: 'baby-romper', ageGroup: 'baby', gender: 'female', hairStyle: 'pigtails', faceShape: 'heart', eyeStyle: 'big', proportion: 'chibi', skin: 'golden', color: '#4ade80', outfitColors: { top: '#4ade80', bottom: '#15803d', accent: '#fef3c7' }, accessoriesList: ['flower-clip'], tags: 'বেবি শিশু baby মেয়ে গ্রাম' }),
    C('টডলার ছেলে রায়ান', 'শিশু ও বেবি', { outfit: 'halfpant-tshirt', ageGroup: 'toddler', gender: 'male', hairStyle: 'spiky', faceShape: 'round', eyeStyle: 'wide', proportion: 'big-head', skin: 'medium', color: '#22c55e', outfitColors: { top: '#22c55e', bottom: '#1e3a5f', accent: '#facc15' }, tags: 'টডলার শিশু ছোট ছেলে আধুনিক হাফপ্যান্ট' }),
    C('টডলার মেয়ে সারা', 'শিশু ও বেবি', { outfit: 'skirt-top', ageGroup: 'toddler', gender: 'female', hairStyle: 'pigtails', headwear: 'flower', faceShape: 'heart', eyeStyle: 'big', proportion: 'chibi', skin: 'light', color: '#a855f7', outfitColors: { top: '#a855f7', bottom: '#ec4899', accent: '#ffffff' }, accessoriesList: ['flower-clip'], tags: 'টডলার শিশু ছোট মেয়ে আধুনিক স্কার্ট চুল খোলা' }),
    C('গ্রামের টডলার ছেলে', 'শিশু ও বেবি', { outfit: 'genji-halfpant', ageGroup: 'toddler', gender: 'male', hairStyle: 'buzz', faceShape: 'round', eyeStyle: 'round', skin: 'warm', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['gamchha-shoulder'], tags: 'টডলার শিশু গ্রাম গেঞ্জি হাফপ্যান্ট গামছা' }),
    C('গ্রামের টডলার মেয়ে', 'শিশু ও বেবি', { outfit: 'village-salwar', ageGroup: 'toddler', gender: 'female', hairStyle: 'twin-buns', faceShape: 'round', eyeStyle: 'big', skin: 'tan', color: '#fb923c', outfitColors: { top: '#fb923c', bottom: '#9a3412', accent: '#fef3c7' }, accessoriesList: ['bangles'], tags: 'টডলার শিশু গ্রাম মেয়ে সালোয়ার' }),
    C('আধুনিক স্কুল ছেলে', 'শিশু ও বেবি', { outfit: 'school-modern', ageGroup: 'child', gender: 'male', hairStyle: 'side-part', faceShape: 'oval', eyeStyle: 'round', skin: 'medium', color: '#2563eb', outfitColors: { top: '#f8fafc', bottom: '#2563eb', accent: '#dc2626' }, accessoriesList: ['bag-school', 'boi'], tags: 'শিশু স্কুল ছেলে আধুনিক বই ব্যাগ' }),
    C('আধুনিক স্কুল মেয়ে (চুল খোলা)', 'শিশু ও বেবি', { outfit: 'school-modern', ageGroup: 'child', gender: 'female', hairStyle: 'ponytail', faceShape: 'oval', eyeStyle: 'almond', skin: 'light', color: '#db2777', outfitColors: { top: '#f8fafc', bottom: '#db2777', accent: '#2563eb' }, accessoriesList: ['bag-school', 'boi'], tags: 'শিশু স্কুল মেয়ে আধুনিক চুল খোলা বই' }),
    C('জিন্স পরা ছোট ছেলে', 'শিশু ও বেবি', { outfit: 'tshirt-jeans', ageGroup: 'child', gender: 'male', hairStyle: 'curtain', headwear: 'cap-back', headwearColor: '#dc2626', faceShape: 'square', eyeStyle: 'wide', skin: 'golden', color: '#f59e0b', outfitColors: { top: '#f59e0b', bottom: '#1e40af', accent: '#ffffff' }, accessoriesList: ['watch'], tags: 'শিশু ছেলে আধুনিক জিন্স টি-শার্ট ক্যাপ' }),
    C('জিন্স পরা ছোট মেয়ে', 'শিশু ও বেবি', { outfit: 'jeans-top', ageGroup: 'child', gender: 'female', hairStyle: 'bob', faceShape: 'heart', eyeStyle: 'big', skin: 'fair', color: '#0ea5e9', outfitColors: { top: '#0ea5e9', bottom: '#1e3a5f', accent: '#f9a8d4' }, accessoriesList: ['flower-clip'], tags: 'শিশু মেয়ে আধুনিক জিন্স চুল খোলা' }),
    C('গ্রামের ছোট ছেলে (গেঞ্জি)', 'শিশু ও বেবি', { outfit: 'genji-halfpant', ageGroup: 'child', gender: 'male', hairStyle: 'buzz', faceShape: 'square', eyeStyle: 'half', skin: 'deep', color: '#e7e5e4', outfitColors: { top: '#e7e5e4', bottom: '#57534e', accent: '#16a34a' }, accessoriesList: ['gamchha-shoulder'], tags: 'শিশু গ্রাম ছেলে গেঞ্জি হাফপ্যান্ট গামছা' }),
    C('মাদ্রাসার ছোট ছেলে', 'শিশু ও বেবি', { outfit: 'madrasa-boy', ageGroup: 'child', gender: 'male', headwear: 'tupi', headwearColor: '#f8fafc', faceShape: 'round', eyeStyle: 'round', skin: 'warm', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#a7f3d0', accent: '#059669' }, accessoriesList: ['boi'], tags: 'শিশু মাদ্রাসা ছেলে টুপি বই গ্রাম' }),
    C('মাদ্রাসার ছোট মেয়ে', 'শিশু ও বেবি', { outfit: 'madrasa-girl', ageGroup: 'child', gender: 'female', headwear: 'hijab-pin', headwearColor: '#f8fafc', faceShape: 'heart', eyeStyle: 'big', skin: 'light', color: '#ecfdf5', outfitColors: { top: '#ecfdf5', bottom: '#059669', accent: '#facc15' }, accessoriesList: ['boi'], tags: 'শিশু মাদ্রাসা মেয়ে হিজাব বই গ্রাম' }),
    C('গ্রামের ছোট মেয়ে (শাড়ি-ভাব)', 'শিশু ও বেবি', { outfit: 'village-salwar', ageGroup: 'child', gender: 'female', hairStyle: 'braid', headwear: 'flower', faceShape: 'oval', eyeStyle: 'almond', skin: 'tan', color: '#16a34a', outfitColors: { top: '#16a34a', bottom: '#14532d', accent: '#facc15' }, accessoriesList: ['bangles', 'flower-clip'], tags: 'শিশু গ্রাম মেয়ে সালোয়ার বেণি চুড়ি' }),
    C('প্রাক-কিশোর ছেলে (আধুনিক)', 'শিশু ও বেবি', { outfit: 'shorts-tshirt', ageGroup: 'preteen', gender: 'male', hairStyle: 'undercut', faceShape: 'long', eyeStyle: 'half', build: 'athletic', skin: 'medium', color: '#111827', outfitColors: { top: '#111827', bottom: '#374151', accent: '#22c55e' }, accessoriesList: ['watch'], tags: 'প্রাক-কিশোর ছেলে আধুনিক হাফপ্যান্ট' }),
    C('প্রাক-কিশোরী মেয়ে (আধুনিক)', 'শিশু ও বেবি', { outfit: 'jeans-top', ageGroup: 'preteen', gender: 'female', hairStyle: 'long', faceShape: 'oval', eyeStyle: 'almond', build: 'slim', skin: 'light', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#1e293b', accent: '#f9a8d4' }, accessoriesList: ['bag-college'], tags: 'প্রাক-কিশোরী মেয়ে আধুনিক জিন্স লম্বা চুল খোলা' }),
    C('প্রাক-কিশোর ছেলে (গ্রাম)', 'শিশু ও বেবি', { outfit: 'lungi-shirt', ageGroup: 'preteen', gender: 'male', hairStyle: 'short', headwear: 'gamcha', headwearColor: '#16a34a', faceShape: 'square', eyeStyle: 'round', skin: 'warm', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['gamchha-shoulder'], tags: 'প্রাক-কিশোর গ্রাম ছেলে লুঙ্গি গামছা' }),
    C('প্রাক-কিশোরী মেয়ে (গ্রাম)', 'শিশু ও বেবি', { outfit: 'village-salwar', ageGroup: 'preteen', gender: 'female', hairStyle: 'side-braid', faceShape: 'heart', eyeStyle: 'big', skin: 'golden', color: '#db2777', outfitColors: { top: '#db2777', bottom: '#831843', accent: '#fde68a' }, accessoriesList: ['bangles', 'boi'], tags: 'প্রাক-কিশোরী গ্রাম মেয়ে সালোয়ার বেণি বই' }),
    C('হিজাবি ছোট মেয়ে (আধুনিক সালোয়ার)', 'শিশু ও বেবি', { outfit: 'salwar-modern', ageGroup: 'preteen', gender: 'female', headwear: 'hijab-pin', headwearColor: '#0d9488', faceShape: 'oval', eyeStyle: 'almond', skin: 'medium', color: '#0d9488', outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#fde68a' }, accessoriesList: ['bag-school'], tags: 'প্রাক-কিশোরী হিজাব আধুনিক সালোয়ার' }),
    C('পাঞ্জাবি পরা প্রাক-কিশোর', 'শিশু ও বেবি', { outfit: 'madrasa-boy', ageGroup: 'preteen', gender: 'male', headwear: 'topi-embroidered', headwearColor: '#fef3c7', faceShape: 'oval', eyeStyle: 'round', skin: 'medium', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#fde68a', accent: '#b45309' }, accessoriesList: ['tasbih', 'boi'], tags: 'প্রাক-কিশোর মাদ্রাসা পাঞ্জাবি টুপি তসবিহ' }),
    /* আধুনিক শহর — teen/young/adult/middle/old, women hair visible */
    C('কিশোর ছেলে (জিন্স)', 'আধুনিক শহর', { outfit: 'tshirt-jeans', ageGroup: 'teen', gender: 'male', hairStyle: 'curtain', faceShape: 'long', eyeStyle: 'half', build: 'slim', height: 'tall', skin: 'medium', color: '#2563eb', outfitColors: { top: '#2563eb', bottom: '#1e3a5f', accent: '#ffffff' }, accessoriesList: ['watch', 'bag-college'], tags: 'কিশোর ছেলে আধুনিক শহর জিন্স টি-শার্ট' }),
    C('কিশোরী মেয়ে (জিন্স, চুল খোলা)', 'আধুনিক শহর', { outfit: 'jeans-top', ageGroup: 'teen', gender: 'female', hairStyle: 'long', faceShape: 'heart', eyeStyle: 'big', build: 'slim', height: 'tall', skin: 'light', color: '#ec4899', outfitColors: { top: '#ec4899', bottom: '#1e40af', accent: '#ffffff' }, accessoriesList: ['bag-college', 'jewelry-earrings'], tags: 'কিশোরী মেয়ে আধুনিক শহর জিন্স লম্বা চুল খোলা হিজাব ছাড়া' }),
    C('কিশোর ছেলে (পোলো)', 'আধুনিক শহর', { outfit: 'polo-pants', ageGroup: 'teen', gender: 'male', hairStyle: 'side-part', faceShape: 'oval', eyeStyle: 'almond', skin: 'golden', color: '#059669', outfitColors: { top: '#059669', bottom: '#334155', accent: '#f8fafc' }, tags: 'কিশোর ছেলে আধুনিক পোলো' }),
    C('কিশোরী মেয়ে (স্কার্ট)', 'আধুনিক শহর', { outfit: 'skirt-top', ageGroup: 'teen', gender: 'female', hairStyle: 'wavy', faceShape: 'oval', eyeStyle: 'almond', skin: 'fair', color: '#f59e0b', outfitColors: { top: '#ffffff', bottom: '#f59e0b', accent: '#db2777' }, accessoriesList: ['flower-clip'], tags: 'কিশোরী মেয়ে আধুনিক স্কার্ট চুল খোলা' }),
    C('তরুণ ছেলে (শার্ট-জিন্স)', 'আধুনিক শহর', { outfit: 'shirt-jeans', ageGroup: 'young', gender: 'male', hairStyle: 'wavy', beardStyle: 'stubble', faceShape: 'square', eyeStyle: 'almond', build: 'athletic', height: 'tall', skin: 'medium', color: '#0ea5e9', outfitColors: { top: '#0ea5e9', bottom: '#1e3a5f', accent: '#ffffff' }, accessoriesList: ['watch'], tags: 'তরুণ ছেলে আধুনিক শহর শার্ট জিন্স' }),
    C('তরুণী মেয়ে (আধুনিক সালোয়ার)', 'আধুনিক শহর', { outfit: 'salwar-modern', ageGroup: 'young', gender: 'female', hairStyle: 'long', faceShape: 'oval', eyeStyle: 'big', mouthStyle: 'lips', build: 'slim', height: 'tall', skin: 'light', color: '#db2777', outfitColors: { top: '#db2777', bottom: '#831843', accent: '#fde68a' }, accessoriesList: ['bag-hand', 'jewelry-earrings'], tags: 'তরুণী মেয়ে আধুনিক সালোয়ার লম্বা চুল খোলা হিজাব ছাড়া' }),
    C('তরুণ ছেলে (জ্যাকেট)', 'আধুনিক শহর', { outfit: 'jacket-pants', ageGroup: 'young', gender: 'male', hairStyle: 'undercut', beardStyle: 'short', glassesStyle: 'sunglasses', faceShape: 'long', eyeStyle: 'half', build: 'athletic', skin: 'warm', color: '#111827', outfitColors: { top: '#111827', bottom: '#374151', accent: '#dc2626' }, accessoriesList: ['watch'], tags: 'তরুণ ছেলে আধুনিক জ্যাকেট রোদচশমা' }),
    C('তরুণী মেয়ে (গাউন)', 'আধুনিক শহর', { outfit: 'gown', ageGroup: 'young', gender: 'female', hairStyle: 'wavy', hairColor: '#4a2c17', faceShape: 'heart', eyeStyle: 'big', mouthStyle: 'lips', build: 'slim', height: 'very-tall', proportion: 'slim-tall', skin: 'fair', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#4c1d95', accent: '#facc15' }, accessoriesList: ['jewelry-necklace', 'jewelry-earrings'], tags: 'তরুণী মেয়ে আধুনিক গাউন চুল খোলা পার্টি' }),
    C('তরুণী মেয়ে (অফিস)', 'আধুনিক শহর', { outfit: 'office-woman', ageGroup: 'young', gender: 'female', hairStyle: 'bob', glassesStyle: 'half', faceShape: 'oval', eyeStyle: 'almond', build: 'slim', skin: 'medium', color: '#1e293b', outfitColors: { top: '#1e293b', bottom: '#0f172a', accent: '#38bdf8' }, accessoriesList: ['bag-office', 'watch'], tags: 'তরুণী মেয়ে আধুনিক অফিস চুল খোলা বব' }),
    C('তরুণ ছেলে (স্যুট-টাই)', 'আধুনিক শহর', { outfit: 'suit-tie', ageGroup: 'young', gender: 'male', hairStyle: 'side-part', beardStyle: 'short', faceShape: 'square', eyeStyle: 'almond', build: 'medium', height: 'tall', skin: 'medium', color: '#1e3a5f', outfitColors: { top: '#1e3a5f', bottom: '#0f172a', accent: '#dc2626' }, accessoriesList: ['watch', 'bag-office'], tags: 'তরুণ ছেলে আধুনিক স্যুট টাই অফিস' }),
    C('আধুনিক পুরুষ (অফিস ফরমাল)', 'আধুনিক শহর', { outfit: 'office-formal', ageGroup: 'adult', gender: 'male', hairStyle: 'short', glassesStyle: 'square', faceShape: 'square', eyeStyle: 'almond', build: 'medium', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#334155', accent: '#2563eb' }, accessoriesList: ['watch', 'bag-office'], tags: 'প্রাপ্তবয়স্ক পুরুষ আধুনিক অফিস ফরমাল শার্ট' }),
    C('আধুনিক নারী (শাড়ি, চুল খোলা)', 'আধুনিক শহর', { outfit: 'sari-modern', ageGroup: 'adult', gender: 'female', hairStyle: 'long', faceShape: 'oval', eyeStyle: 'almond', mouthStyle: 'lips', pattern: 'border', build: 'medium', skin: 'golden', color: '#b91c1c', outfitColors: { top: '#b91c1c', bottom: '#7f1d1d', accent: '#facc15' }, accessoriesList: ['bangles', 'jewelry-earrings', 'bag-hand'], tags: 'প্রাপ্তবয়স্ক নারী আধুনিক শাড়ি লম্বা চুল খোলা হিজাব ছাড়া' }),
    C('আধুনিক নারী (পার্টি ড্রেস)', 'আধুনিক শহর', { outfit: 'party-dress', ageGroup: 'adult', gender: 'female', hairStyle: 'wavy', hairColor: '#7a4a21', faceShape: 'heart', eyeStyle: 'big', mouthStyle: 'lips', build: 'slim', height: 'tall', skin: 'fair', color: '#db2777', outfitColors: { top: '#db2777', bottom: '#831843', accent: '#fde68a' }, accessoriesList: ['jewelry-necklace', 'bracelet'], tags: 'প্রাপ্তবয়স্ক নারী আধুনিক পার্টি ড্রেস চুল খোলা' }),
    C('আধুনিক পুরুষ (পোলো)', 'আধুনিক শহর', { outfit: 'polo-pants', ageGroup: 'adult', gender: 'male', hairStyle: 'curly', beardStyle: 'rounded', faceShape: 'round', eyeStyle: 'round', build: 'chubby', skin: 'warm', color: '#0d9488', outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#ffffff' }, accessoriesList: ['watch'], tags: 'প্রাপ্তবয়স্ক পুরুষ আধুনিক পোলো' }),
    C('হিজাবি আধুনিক নারী', 'আধুনিক শহর', { outfit: 'salwar-modern', ageGroup: 'adult', gender: 'female', headwear: 'hijab-pin', headwearColor: '#7c3aed', faceShape: 'oval', eyeStyle: 'almond', build: 'medium', skin: 'light', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#4c1d95', accent: '#fde68a' }, accessoriesList: ['bag-hand', 'watch'], tags: 'প্রাপ্তবয়স্ক নারী হিজাব আধুনিক সালোয়ার শহর' }),
    C('পাঞ্জাবি পরা আধুনিক পুরুষ', 'আধুনিক শহর', { outfit: 'panjabi', ageGroup: 'adult', gender: 'male', hairStyle: 'side-part', beardStyle: 'short', headwear: 'topi-embroidered', headwearColor: '#0d9488', faceShape: 'oval', eyeStyle: 'almond', build: 'medium', height: 'tall', skin: 'medium', color: '#0d9488', outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#facc15' }, accessoriesList: ['watch'], tags: 'প্রাপ্তবয়স্ক পুরুষ পাঞ্জাবি টুপি শহর' }),
    C('মধ্যবয়সী পুরুষ (স্যুট)', 'আধুনিক শহর', { outfit: 'suit-tie', ageGroup: 'middle', gender: 'male', hairStyle: 'side-part', hairColor: '#9ca3af', beardStyle: 'mustache', glassesStyle: 'half', faceShape: 'square', eyeStyle: 'almond', build: 'medium', skin: 'medium', color: '#334155', outfitColors: { top: '#334155', bottom: '#0f172a', accent: '#b45309' }, accessoriesList: ['watch', 'bag-office'], tags: 'মধ্যবয়সী পুরুষ আধুনিক স্যুট টাই অফিস' }),
    C('মধ্যবয়সী নারী (আধুনিক শাড়ি)', 'আধুনিক শহর', { outfit: 'sari-modern', ageGroup: 'middle', gender: 'female', hairStyle: 'bun', faceShape: 'oval', eyeStyle: 'almond', pattern: 'border', build: 'medium', skin: 'golden', color: '#0f766e', outfitColors: { top: '#0f766e', bottom: '#134e4a', accent: '#facc15' }, accessoriesList: ['bangles', 'jewelry-necklace'], tags: 'মধ্যবয়সী নারী আধুনিক শাড়ি খোঁপা চুল খোলা' }),
    C('মধ্যবয়সী নারী (অফিস)', 'আধুনিক শহর', { outfit: 'office-woman', ageGroup: 'middle', gender: 'female', hairStyle: 'bob', glassesStyle: 'round', faceShape: 'round', eyeStyle: 'round', build: 'medium', skin: 'light', color: '#475569', outfitColors: { top: '#475569', bottom: '#1e293b', accent: '#f8fafc' }, accessoriesList: ['bag-office'], tags: 'মধ্যবয়সী নারী আধুনিক অফিস চুল খোলা' }),
    C('মধ্যবয়সী পুরুষ (জ্যাকেট)', 'আধুনিক শহর', { outfit: 'jacket-pants', ageGroup: 'middle', gender: 'male', hairStyle: 'short', beardStyle: 'stubble', faceShape: 'square', eyeStyle: 'half', build: 'heavy', skin: 'warm', color: '#78350f', outfitColors: { top: '#78350f', bottom: '#292524', accent: '#fde68a' }, accessoriesList: ['watch'], tags: 'মধ্যবয়সী পুরুষ আধুনিক জ্যাকেট' }),
    C('বয়স্ক পুরুষ (আধুনিক শহর)', 'আধুনিক শহর', { outfit: 'polo-pants', ageGroup: 'old', gender: 'male', hairStyle: 'grey', beardStyle: 'mustache', glassesStyle: 'round', faceShape: 'long', eyeStyle: 'half', build: 'thin', height: 'short', skin: 'medium', color: '#64748b', outfitColors: { top: '#64748b', bottom: '#334155', accent: '#f8fafc' }, accessoriesList: ['walking-stick', 'watch'], tags: 'বয়স্ক পুরুষ আধুনিক শহর পোলো লাঠি' }),
    C('বয়স্ক নারী (আধুনিক শাড়ি)', 'আধুনিক শহর', { outfit: 'sari-modern', ageGroup: 'old', gender: 'female', hairStyle: 'bun', hairColor: '#e5e7eb', glassesStyle: 'half', faceShape: 'round', eyeStyle: 'sleepy', build: 'chubby', height: 'short', skin: 'light', color: '#7c3aed', outfitColors: { top: '#7c3aed', bottom: '#4c1d95', accent: '#fde68a' }, accessoriesList: ['bangles', 'walking-stick'], tags: 'বয়স্ক নারী আধুনিক শাড়ি পাকা চুল লাঠি' }),
    C('তরুণ ছেলে (হাফপ্যান্ট)', 'আধুনিক শহর', { outfit: 'shorts-tshirt', ageGroup: 'young', gender: 'male', hairStyle: 'spiky', headwear: 'cap', headwearColor: '#2563eb', faceShape: 'round', eyeStyle: 'wide', build: 'athletic', skin: 'tan', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#1e293b', accent: '#ffffff' }, accessoriesList: ['watch'], tags: 'তরুণ ছেলে আধুনিক হাফপ্যান্ট ক্যাপ খেলা' }),
    C('কিশোরী মেয়ে (হিজাব, আধুনিক)', 'আধুনিক শহর', { outfit: 'salwar-modern', ageGroup: 'teen', gender: 'female', headwear: 'hijab-pin', headwearColor: '#db2777', faceShape: 'heart', eyeStyle: 'big', build: 'slim', skin: 'fair', color: '#db2777', outfitColors: { top: '#db2777', bottom: '#831843', accent: '#ffffff' }, accessoriesList: ['bag-college'], tags: 'কিশোরী মেয়ে হিজাব আধুনিক সালোয়ার শহর' }),
    /* গ্রামবাংলা — teen/young/adult/middle/old village dress + props */
    C('কিশোর ছেলে (লুঙ্গি)', 'গ্রামবাংলা', { outfit: 'lungi-shirt', ageGroup: 'teen', gender: 'male', hairStyle: 'short', headwear: 'gamcha', headwearColor: '#dc2626', faceShape: 'square', eyeStyle: 'round', build: 'slim', skin: 'warm', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['gamchha-shoulder'], tags: 'কিশোর গ্রাম ছেলে লুঙ্গি গামছা' }),
    C('কিশোরী মেয়ে (গ্রামের সালোয়ার)', 'গ্রামবাংলা', { outfit: 'village-salwar', ageGroup: 'teen', gender: 'female', hairStyle: 'braid', faceShape: 'heart', eyeStyle: 'big', build: 'slim', skin: 'golden', color: '#f59e0b', outfitColors: { top: '#f59e0b', bottom: '#92400e', accent: '#dc2626' }, accessoriesList: ['bangles', 'boi'], tags: 'কিশোরী গ্রাম মেয়ে সালোয়ার বেণি বই' }),
    C('মাদ্রাসার কিশোর ছেলে', 'গ্রামবাংলা', { outfit: 'madrasa-boy', ageGroup: 'teen', gender: 'male', headwear: 'tupi', headwearColor: '#ffffff', faceShape: 'oval', eyeStyle: 'round', build: 'slim', skin: 'medium', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#d1fae5', accent: '#047857' }, accessoriesList: ['boi', 'tasbih'], tags: 'কিশোর মাদ্রাসা ছেলে টুপি বই গ্রাম' }),
    C('মাদ্রাসার কিশোরী মেয়ে', 'গ্রামবাংলা', { outfit: 'madrasa-girl', ageGroup: 'teen', gender: 'female', headwear: 'hijab-drape', headwearColor: '#134e4a', faceShape: 'oval', eyeStyle: 'almond', build: 'slim', skin: 'light', color: '#134e4a', outfitColors: { top: '#134e4a', bottom: '#042f2e', accent: '#fde68a' }, accessoriesList: ['boi'], tags: 'কিশোরী মাদ্রাসা মেয়ে হিজাব বই গ্রাম' }),
    C('তরুণ কৃষক (লুঙ্গি-গেঞ্জি)', 'গ্রামবাংলা', { outfit: 'lungi-genji', ageGroup: 'young', gender: 'male', hairStyle: 'buzz', beardStyle: 'stubble', headwear: 'gamcha', headwearColor: '#16a34a', faceShape: 'square', eyeStyle: 'half', build: 'athletic', height: 'tall', skin: 'deep', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#365314', accent: '#16a34a' }, accessoriesList: ['hasua', 'gamchha-shoulder'], tags: 'তরুণ গ্রাম কৃষক লুঙ্গি গেঞ্জি গামছা হাসুয়া কাস্তে' }),
    C('তরুণী গ্রামের মেয়ে (শাড়ি)', 'গ্রামবাংলা', { outfit: 'village-sari', ageGroup: 'young', gender: 'female', hairStyle: 'bun', faceShape: 'oval', eyeStyle: 'almond', pattern: 'border', build: 'medium', skin: 'warm', color: '#16a34a', outfitColors: { top: '#16a34a', bottom: '#14532d', accent: '#facc15' }, accessoriesList: ['bangles'], tags: 'তরুণী গ্রাম মেয়ে শাড়ি খোঁপা চুড়ি' }),
    C('রিকশাচালক যুবক', 'গ্রামবাংলা', { outfit: 'rickshaw-puller', ageGroup: 'young', gender: 'male', hairStyle: 'short', beardStyle: 'stubble', headwear: 'gamcha', headwearColor: '#eab308', faceShape: 'square', eyeStyle: 'half', build: 'athletic', skin: 'deep', color: '#eab308', outfitColors: { top: '#eab308', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['gamchha-shoulder'], tags: 'তরুণ রিকশা রিকশাচালক রিকশাওয়ালা লুঙ্গি গামছা' }),
    C('জেলে যুবক (জালসহ)', 'গ্রামবাংলা', { outfit: 'fisherman', ageGroup: 'young', gender: 'male', hairStyle: 'wavy', beardStyle: 'short', headwear: 'hat-wide', headwearColor: '#d9a441', faceShape: 'long', eyeStyle: 'almond', build: 'athletic', skin: 'rich', color: '#0ea5e9', outfitColors: { top: '#0ea5e9', bottom: '#075985', accent: '#f8fafc' }, accessoriesList: ['jaal', 'gamchha-shoulder'], tags: 'তরুণ জেলে মাছ জাল নদী গ্রাম' }),
    C('মাঝি যুবক', 'গ্রামবাংলা', { outfit: 'boatman', ageGroup: 'young', gender: 'male', hairStyle: 'curly', beardStyle: 'short', headwear: 'gamcha', headwearColor: '#0d9488', faceShape: 'oval', eyeStyle: 'round', build: 'athletic', skin: 'warm', color: '#f1f5f9', outfitColors: { top: '#f1f5f9', bottom: '#0f766e', accent: '#dc2626' }, accessoriesList: ['gamchha-shoulder'], tags: 'তরুণ মাঝি নৌকা নদী লুঙ্গি গামছা গ্রাম' }),
    C('চা-স্টল মামা', 'গ্রামবাংলা', { outfit: 'tea-stall', ageGroup: 'adult', gender: 'male', hairStyle: 'short', beardStyle: 'mustache', faceShape: 'round', eyeStyle: 'wide', build: 'chubby', skin: 'golden', color: '#ea580c', outfitColors: { top: '#ea580c', bottom: '#7c2d12', accent: '#fef3c7' }, accessoriesList: ['ketli', 'gamchha-shoulder'], tags: 'প্রাপ্তবয়স্ক চা স্টল দোকান কেতলি মামা গ্রাম' }),
    C('গ্রামের ইমাম সাহেব', 'গ্রামবাংলা', { outfit: 'imam', ageGroup: 'adult', gender: 'male', beardStyle: 'full', headwear: 'topi-embroidered', headwearColor: '#f8fafc', faceShape: 'oval', eyeStyle: 'almond', build: 'medium', height: 'tall', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#e2e8f0', accent: '#b45309' }, accessoriesList: ['tasbih', 'boi'], tags: 'প্রাপ্তবয়স্ক ইমাম মসজিদ পাঞ্জাবি টুপি দাড়ি গ্রাম' }),
    C('গ্রামের পুরুষ (লুঙ্গি-শার্ট)', 'গ্রামবাংলা', { outfit: 'lungi-shirt', ageGroup: 'adult', gender: 'male', hairStyle: 'side-part', beardStyle: 'short', faceShape: 'square', eyeStyle: 'round', build: 'medium', skin: 'warm', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#1e40af', accent: '#dc2626' }, accessoriesList: ['gamchha-shoulder', 'bag-bazar'], tags: 'প্রাপ্তবয়স্ক গ্রাম পুরুষ লুঙ্গি শার্ট গামছা বাজার' }),
    C('গ্রামের নারী (শাড়ি)', 'গ্রামবাংলা', { outfit: 'village-sari', ageGroup: 'adult', gender: 'female', hairStyle: 'bun', faceShape: 'oval', eyeStyle: 'almond', pattern: 'border', build: 'medium', skin: 'tan', color: '#dc2626', outfitColors: { top: '#dc2626', bottom: '#7f1d1d', accent: '#facc15' }, accessoriesList: ['bangles', 'bag-bazar'], tags: 'প্রাপ্তবয়স্ক গ্রাম নারী শাড়ি খোঁপা বাজার' }),
    C('গ্রামের নারী (বোরকা)', 'গ্রামবাংলা', { outfit: 'village-burqa', ageGroup: 'adult', gender: 'female', faceShape: 'oval', eyeStyle: 'almond', build: 'medium', skin: 'medium', color: '#1e293b', outfitColors: { top: '#1e293b', bottom: '#0f172a', accent: '#38bdf8' }, accessoriesList: ['bag-hand', 'bangles'], tags: 'প্রাপ্তবয়স্ক গ্রাম নারী বোরকা হিজাব পর্দা' }),
    C('গ্রামের নারী (সালোয়ার, চুল খোলা)', 'গ্রামবাংলা', { outfit: 'village-salwar', ageGroup: 'adult', gender: 'female', hairStyle: 'long', faceShape: 'heart', eyeStyle: 'big', build: 'medium', skin: 'golden', color: '#0d9488', outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#fde68a' }, accessoriesList: ['bangles', 'scarf'], tags: 'প্রাপ্তবয়স্ক গ্রাম নারী সালোয়ার লম্বা চুল খোলা ওড়না' }),
    C('কৃষক (কোদালসহ)', 'গ্রামবাংলা', { outfit: 'lungi-genji', ageGroup: 'adult', gender: 'male', hairStyle: 'buzz', beardStyle: 'stubble', headwear: 'gamcha', headwearColor: '#dc2626', faceShape: 'square', eyeStyle: 'half', build: 'athletic', skin: 'espresso', color: '#e7e5e4', outfitColors: { top: '#e7e5e4', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['kodal', 'gamchha-shoulder'], tags: 'প্রাপ্তবয়স্ক গ্রাম কৃষক লুঙ্গি গেঞ্জি কোদাল গামছা ক্ষেত' }),
    C('মধ্যবয়সী রিকশাচালক', 'গ্রামবাংলা', { outfit: 'rickshaw-puller', ageGroup: 'middle', gender: 'male', hairStyle: 'short', hairColor: '#9ca3af', beardStyle: 'mustache', headwear: 'gamcha', headwearColor: '#f59e0b', faceShape: 'long', eyeStyle: 'half', build: 'thin', skin: 'deep', color: '#f59e0b', outfitColors: { top: '#f59e0b', bottom: '#57534e', accent: '#16a34a' }, accessoriesList: ['gamchha-shoulder'], tags: 'মধ্যবয়সী রিকশা রিকশাচালক লুঙ্গি গামছা' }),
    C('মধ্যবয়সী জেলে', 'গ্রামবাংলা', { outfit: 'fisherman', ageGroup: 'middle', gender: 'male', hairStyle: 'grey', beardStyle: 'short', headwear: 'hat-wide', headwearColor: '#a16207', faceShape: 'long', eyeStyle: 'half', build: 'medium', skin: 'rich', color: '#0369a1', outfitColors: { top: '#0369a1', bottom: '#0c4a6e', accent: '#f8fafc' }, accessoriesList: ['jaal'], tags: 'মধ্যবয়সী জেলে মাছ জাল নদী গ্রাম' }),
    C('মধ্যবয়সী গ্রামের নারী (শাড়ি)', 'গ্রামবাংলা', { outfit: 'village-sari', ageGroup: 'middle', gender: 'female', hairStyle: 'bun', hairColor: '#9ca3af', glassesStyle: 'half', faceShape: 'round', eyeStyle: 'round', build: 'chubby', skin: 'warm', color: '#92400e', outfitColors: { top: '#92400e', bottom: '#451a03', accent: '#facc15' }, accessoriesList: ['bangles'], tags: 'মধ্যবয়সী গ্রাম নারী শাড়ি খোঁপা' }),
    C('মধ্যবয়সী গ্রামের নারী (বোরকা)', 'গ্রামবাংলা', { outfit: 'village-burqa', ageGroup: 'middle', gender: 'female', glassesStyle: 'round', faceShape: 'oval', eyeStyle: 'almond', build: 'medium', skin: 'medium', color: '#334155', outfitColors: { top: '#334155', bottom: '#0f172a', accent: '#f8fafc' }, accessoriesList: ['bag-hand', 'tasbih'], tags: 'মধ্যবয়সী গ্রাম নারী বোরকা হিজাব' }),
    C('মধ্যবয়সী ইমাম সাহেব', 'গ্রামবাংলা', { outfit: 'imam', ageGroup: 'middle', gender: 'male', beardStyle: 'long', headwear: 'pagri-simple', headwearColor: '#f1f5f9', glassesStyle: 'half', faceShape: 'long', eyeStyle: 'half', build: 'thin', skin: 'medium', color: '#ecfdf5', outfitColors: { top: '#ecfdf5', bottom: '#a7f3d0', accent: '#047857' }, accessoriesList: ['tasbih', 'boi'], tags: 'মধ্যবয়সী ইমাম মসজিদ পাঞ্জাবি পাগড়ি দাড়ি গ্রাম' }),
    C('চা-স্টলের তরুণ ছেলে', 'গ্রামবাংলা', { outfit: 'tea-stall', ageGroup: 'young', gender: 'male', hairStyle: 'curly', faceShape: 'round', eyeStyle: 'wide', mouthStyle: 'grin', build: 'slim', skin: 'golden', color: '#16a34a', outfitColors: { top: '#16a34a', bottom: '#14532d', accent: '#fef3c7' }, accessoriesList: ['ketli'], tags: 'তরুণ চা স্টল দোকান কেতলি গ্রাম' }),
    C('তরুণী গ্রামের মেয়ে (বোরকা)', 'গ্রামবাংলা', { outfit: 'village-burqa', ageGroup: 'young', gender: 'female', faceShape: 'heart', eyeStyle: 'big', build: 'slim', height: 'tall', skin: 'light', color: '#111827', outfitColors: { top: '#111827', bottom: '#000000', accent: '#d9a441' }, accessoriesList: ['bag-college', 'boi'], tags: 'তরুণী গ্রাম মেয়ে বোরকা হিজাব বই' }),
    C('বয়স্ক গ্রামের পুরুষ (লাঠি)', 'গ্রামবাংলা', { outfit: 'village-old-man', ageGroup: 'old', gender: 'male', hairStyle: 'grey', beardStyle: 'long', headwear: 'topi-flat', headwearColor: '#f1f5f9', glassesStyle: 'half', faceShape: 'long', eyeStyle: 'half', build: 'thin', height: 'short', skin: 'warm', color: '#f1f5f9', outfitColors: { top: '#f1f5f9', bottom: '#365314', accent: '#92400e' }, accessoriesList: ['walking-stick', 'tasbih'], tags: 'বয়স্ক গ্রাম পুরুষ বুড়ো লাঠি লুঙ্গি দাড়ি' }),
    C('বয়স্ক গ্রামের নারী (শাড়ি)', 'গ্রামবাংলা', { outfit: 'village-old-woman', ageGroup: 'old', gender: 'female', hairStyle: 'bun', hairColor: '#e5e7eb', glassesStyle: 'round', faceShape: 'round', eyeStyle: 'sleepy', build: 'thin', height: 'short', skin: 'medium', color: '#e2e8f0', outfitColors: { top: '#e2e8f0', bottom: '#94a3b8', accent: '#475569' }, accessoriesList: ['walking-stick', 'bangles'], tags: 'বয়স্ক গ্রাম নারী বুড়ি শাড়ি লাঠি পাকা চুল' }),
    /* বয়স্ক (expanded) — old, modern + village + classic */
    C('বুড়ো দাদা (লাঠি, পাঞ্জাবি)', 'বয়স্ক', { outfit: 'panjabi-topi', ageGroup: 'old', gender: 'male', hairStyle: 'grey', beardStyle: 'long', headwear: 'tupi', headwearColor: '#f8fafc', glassesStyle: 'round', faceShape: 'long', eyeStyle: 'half', build: 'thin', height: 'short', skin: 'medium', color: '#f8fafc', outfitColors: { top: '#f8fafc', bottom: '#cbd5e1', accent: '#0d9488' }, accessoriesList: ['walking-stick', 'tasbih'], tags: 'বয়স্ক দাদা বুড়ো লাঠি পাঞ্জাবি টুপি দাড়ি' }),
    C('বুড়ি দাদি (হিজাব, লাঠি)', 'বয়স্ক', { outfit: 'hijab', ageGroup: 'old', gender: 'female', headwear: 'hijab-drape', headwearColor: '#475569', glassesStyle: 'half', faceShape: 'round', eyeStyle: 'sleepy', build: 'chubby', height: 'short', skin: 'light', color: '#64748b', outfitColors: { top: '#64748b', bottom: '#334155', accent: '#f8fafc' }, accessoriesList: ['walking-stick', 'tasbih'], tags: 'বয়স্ক দাদি বুড়ি হিজাব লাঠি' }),
    C('বয়স্ক পুরুষ (শার্ট-জিন্স)', 'বয়স্ক', { outfit: 'shirt-jeans', ageGroup: 'old', gender: 'male', hairStyle: 'grey', beardStyle: 'mustache', glassesStyle: 'square', faceShape: 'square', eyeStyle: 'almond', build: 'medium', skin: 'medium', color: '#38bdf8', outfitColors: { top: '#38bdf8', bottom: '#1e3a5f', accent: '#ffffff' }, accessoriesList: ['walking-stick'], tags: 'বয়স্ক পুরুষ আধুনিক শার্ট জিন্স লাঠি' }),
    C('বয়স্ক নারী (সালোয়ার, চুল খোলা)', 'বয়স্ক', { outfit: 'salwar-modern', ageGroup: 'old', gender: 'female', hairStyle: 'bun', hairColor: '#e5e7eb', glassesStyle: 'round', faceShape: 'oval', eyeStyle: 'round', build: 'medium', height: 'short', skin: 'fair', color: '#0d9488', outfitColors: { top: '#0d9488', bottom: '#134e4a', accent: '#fde68a' }, accessoriesList: ['bangles', 'walking-stick'], tags: 'বয়স্ক নারী আধুনিক সালোয়ার পাকা চুল লাঠি' }),
    C('গ্রামের বুড়ো মাঝি (লাঠি)', 'বয়স্ক', { outfit: 'boatman', ageGroup: 'old', gender: 'male', hairStyle: 'bald', beardStyle: 'chinstrap', headwear: 'gamcha', headwearColor: '#dc2626', faceShape: 'long', eyeStyle: 'half', build: 'thin', height: 'short', skin: 'espresso', color: '#e7e5e4', outfitColors: { top: '#e7e5e4', bottom: '#365314', accent: '#dc2626' }, accessoriesList: ['walking-stick', 'gamchha-shoulder'], tags: 'বয়স্ক গ্রাম মাঝি বুড়ো লাঠি নৌকা গামছা' }),
    C('গ্রামের বুড়ি (বোরকা)', 'বয়স্ক', { outfit: 'village-burqa', ageGroup: 'old', gender: 'female', glassesStyle: 'half', faceShape: 'round', eyeStyle: 'sleepy', build: 'thin', height: 'short', skin: 'medium', color: '#374151', outfitColors: { top: '#374151', bottom: '#111827', accent: '#f8fafc' }, accessoriesList: ['walking-stick', 'tasbih'], tags: 'বয়স্ক গ্রাম বুড়ি বোরকা লাঠি' }),
    C('অবসরপ্রাপ্ত অফিসার (স্যুট)', 'বয়স্ক', { outfit: 'suit-tie', ageGroup: 'old', gender: 'male', hairStyle: 'side-part', hairColor: '#e5e7eb', glassesStyle: 'half', faceShape: 'square', eyeStyle: 'almond', build: 'medium', skin: 'light', color: '#1e293b', outfitColors: { top: '#1e293b', bottom: '#0f172a', accent: '#b45309' }, accessoriesList: ['watch', 'walking-stick'], tags: 'বয়স্ক পুরুষ আধুনিক স্যুট অফিস লাঠি' }),
    C('বয়স্ক শিক্ষিকা (শাড়ি)', 'বয়স্ক', { outfit: 'sari-modern', ageGroup: 'old', gender: 'female', hairStyle: 'bun', hairColor: '#9ca3af', glassesStyle: 'round', faceShape: 'oval', eyeStyle: 'almond', pattern: 'border', build: 'medium', height: 'short', skin: 'golden', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#fde68a', accent: '#b45309' }, accessoriesList: ['boi', 'bangles'], tags: 'বয়স্ক নারী শিক্ষিকা আধুনিক শাড়ি বই' })
    ,
    /* Phase 41 (আরও) */
    C('গ্রামের বেবি ছেলে (গেঞ্জি)', 'শিশু ও বেবি', { outfit: 'genji-halfpant', ageGroup: 'baby', gender: 'male', hairStyle: 'fringe', faceShape: 'round', eyeStyle: 'big', proportion: 'chibi', skin: 'warm', color: '#ffffff', outfitColors: { top: '#ffffff', bottom: '#16a34a', accent: '#dc2626' }, tags: 'বেবি শিশু baby গ্রাম গেঞ্জি' }),
    C('গ্রামের বেবি মেয়ে (সালোয়ার)', 'শিশু ও বেবি', { outfit: 'village-salwar', ageGroup: 'baby', gender: 'female', hairStyle: 'twin-buns', headwear: 'flower', faceShape: 'round', eyeStyle: 'big', proportion: 'chibi', skin: 'golden', color: '#f472b6', outfitColors: { top: '#f472b6', bottom: '#831843', accent: '#fef3c7' }, accessoriesList: ['flower-clip'], tags: 'বেবি শিশু baby গ্রাম মেয়ে সালোয়ার' }),
    C('টডলার মেয়ে (আধুনিক সালোয়ার)', 'শিশু ও বেবি', { outfit: 'salwar-modern', ageGroup: 'toddler', gender: 'female', hairStyle: 'ponytail', faceShape: 'heart', eyeStyle: 'big', proportion: 'big-head', skin: 'light', color: '#14b8a6', outfitColors: { top: '#14b8a6', bottom: '#134e4a', accent: '#fde68a' }, tags: 'টডলার শিশু মেয়ে আধুনিক সালোয়ার চুল খোলা' }),
    C('গ্রামের ছোট ছেলে (লুঙ্গি)', 'শিশু ও বেবি', { outfit: 'lungi-shirt', ageGroup: 'child', gender: 'male', hairStyle: 'short', headwear: 'gamcha', headwearColor: '#f59e0b', faceShape: 'round', eyeStyle: 'wide', skin: 'tan', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#92400e', accent: '#16a34a' }, accessoriesList: ['gamchha-shoulder'], tags: 'শিশু গ্রাম ছেলে লুঙ্গি গামছা' }),
    C('প্রাক-কিশোর ছেলে (পোলো)', 'আধুনিক শহর', { outfit: 'polo-pants', ageGroup: 'preteen', gender: 'male', hairStyle: 'side-part', faceShape: 'oval', eyeStyle: 'round', skin: 'medium', color: '#2563eb', outfitColors: { top: '#2563eb', bottom: '#1e293b', accent: '#ffffff' }, accessoriesList: ['bag-school'], tags: 'প্রাক-কিশোর ছেলে আধুনিক পোলো স্কুল' }),
    C('কিশোরী মেয়ে (গ্রামের শাড়ি)', 'গ্রামবাংলা', { outfit: 'village-sari', ageGroup: 'teen', gender: 'female', hairStyle: 'side-braid', headwear: 'flower', faceShape: 'heart', eyeStyle: 'big', build: 'slim', skin: 'warm', color: '#db2777', outfitColors: { top: '#db2777', bottom: '#831843', accent: '#facc15' }, accessoriesList: ['bangles', 'flower-clip'], tags: 'কিশোরী গ্রাম মেয়ে শাড়ি বেণি' }),
    C('তরুণী মেয়ে (স্কার্ট, চুল খোলা)', 'আধুনিক শহর', { outfit: 'skirt-top', ageGroup: 'young', gender: 'female', hairStyle: 'bob', faceShape: 'oval', eyeStyle: 'almond', mouthStyle: 'lips', build: 'slim', height: 'tall', skin: 'fair', color: '#0ea5e9', outfitColors: { top: '#ffffff', bottom: '#0ea5e9', accent: '#db2777' }, accessoriesList: ['bag-hand'], tags: 'তরুণী মেয়ে আধুনিক স্কার্ট বব চুল খোলা' }),
    C('তরুণ গ্রামের ছেলে (লুঙ্গি-শার্ট)', 'গ্রামবাংলা', { outfit: 'lungi-shirt', ageGroup: 'young', gender: 'male', hairStyle: 'curly', beardStyle: 'stubble', faceShape: 'oval', eyeStyle: 'round', build: 'medium', skin: 'golden', color: '#a7f3d0', outfitColors: { top: '#a7f3d0', bottom: '#1e40af', accent: '#f8fafc' }, accessoriesList: ['gamchha-shoulder'], tags: 'তরুণ গ্রাম ছেলে লুঙ্গি শার্ট গামছা' }),
    C('আধুনিক নারী (জিন্স, চুল খোলা)', 'আধুনিক শহর', { outfit: 'jeans-top', ageGroup: 'adult', gender: 'female', hairStyle: 'ponytail', faceShape: 'oval', eyeStyle: 'almond', build: 'athletic', height: 'tall', skin: 'medium', color: '#f59e0b', outfitColors: { top: '#f59e0b', bottom: '#1e3a5f', accent: '#ffffff' }, accessoriesList: ['watch', 'bag-hand'], tags: 'প্রাপ্তবয়স্ক নারী আধুনিক জিন্স ঝুঁটি চুল খোলা' }),
    C('গ্রামের নারী (হিজাবি সালোয়ার)', 'গ্রামবাংলা', { outfit: 'village-salwar', ageGroup: 'adult', gender: 'female', headwear: 'hijab-pin', headwearColor: '#92400e', faceShape: 'oval', eyeStyle: 'almond', build: 'medium', skin: 'warm', color: '#92400e', outfitColors: { top: '#92400e', bottom: '#451a03', accent: '#fde68a' }, accessoriesList: ['bangles', 'bag-bazar'], tags: 'প্রাপ্তবয়স্ক গ্রাম নারী হিজাব সালোয়ার বাজার' }),
    C('মধ্যবয়সী পুরুষ (অফিস ফরমাল)', 'আধুনিক শহর', { outfit: 'office-formal', ageGroup: 'middle', gender: 'male', hairStyle: 'short', hairColor: '#9ca3af', glassesStyle: 'round', faceShape: 'round', eyeStyle: 'round', build: 'chubby', skin: 'medium', color: '#e0f2fe', outfitColors: { top: '#e0f2fe', bottom: '#334155', accent: '#1e40af' }, accessoriesList: ['watch', 'bag-office'], tags: 'মধ্যবয়সী পুরুষ আধুনিক অফিস ফরমাল' }),
    C('মধ্যবয়সী চা-স্টল মামা', 'গ্রামবাংলা', { outfit: 'tea-stall', ageGroup: 'middle', gender: 'male', hairStyle: 'bald', beardStyle: 'mustache', glassesStyle: 'half', faceShape: 'round', eyeStyle: 'half', build: 'heavy', skin: 'warm', color: '#fef3c7', outfitColors: { top: '#fef3c7', bottom: '#365314', accent: '#ea580c' }, accessoriesList: ['ketli', 'gamchha-shoulder'], tags: 'মধ্যবয়সী চা স্টল দোকান কেতলি গ্রাম' }),
    C('বয়স্ক নারী (অফিস পোশাক)', 'বয়স্ক', { outfit: 'office-woman', ageGroup: 'old', gender: 'female', hairStyle: 'bob', hairColor: '#e5e7eb', glassesStyle: 'half', faceShape: 'oval', eyeStyle: 'almond', build: 'slim', height: 'short', skin: 'light', color: '#334155', outfitColors: { top: '#334155', bottom: '#0f172a', accent: '#f8fafc' }, accessoriesList: ['bag-office', 'walking-stick'], tags: 'বয়স্ক নারী আধুনিক অফিস পাকা চুল লাঠি' }),
    C('বয়স্ক জেলে দাদা', 'বয়স্ক', { outfit: 'fisherman', ageGroup: 'old', gender: 'male', hairStyle: 'grey', beardStyle: 'short', headwear: 'hat-wide', headwearColor: '#d9a441', faceShape: 'long', eyeStyle: 'half', build: 'thin', height: 'short', skin: 'rich', color: '#0369a1', outfitColors: { top: '#0369a1', bottom: '#365314', accent: '#f8fafc' }, accessoriesList: ['jaal', 'walking-stick'], tags: 'বয়স্ক জেলে দাদা মাছ জাল লাঠি গ্রাম' }),
    /* ===== Phase 44 archetypes (original; +128 ready presets in clean
       style across hospital / professions / family / school / wedding /
       sports / faith / folklore; all ages + genders, modest + modern,
       hijab/panjabi/sari/lungi/modern; appended last so keyword->
       character matching order for older names is unchanged) ===== */
    C("শিশু ডাক্তার আপা (হিজাবি)", "হাসপাতাল", {"outfit": "doctor-coat", "ageGroup": "adult", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#d3d4d6", "faceShape": "round", "eyeStyle": "round", "skin": "medium", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["stethoscope"], "expression": "gentle", "tags": "হাসপাতাল ডাক্তার নার্স রোগী প্রাপ্তবয়স্ক মেয়ে নারী হিজাব"}),
    C("তরুণ সার্জন", "হাসপাতাল", {"outfit": "surgeon", "ageGroup": "young", "gender": "male", "hairStyle": "side-part", "faceShape": "oval", "eyeStyle": "big", "skin": "light", "color": "#0d9488", "outfitColors": {"top": "#0d9488", "bottom": "#07514b", "accent": "#facc15"}, "expression": "focused", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ ছেলে পুরুষ"}),
    C("মহিলা সার্জন", "হাসপাতাল", {"outfit": "surgeon", "ageGroup": "adult", "gender": "female", "hairStyle": "bun", "faceShape": "heart", "eyeStyle": "almond", "skin": "warm", "color": "#0d9488", "outfitColors": {"top": "#0d9488", "bottom": "#07514b", "accent": "#ffffff"}, "expression": "focused", "tags": "হাসপাতাল ডাক্তার নার্স রোগী প্রাপ্তবয়স্ক মেয়ে নারী"}),
    C("পুরুষ নার্স", "হাসপাতাল", {"outfit": "shirt-pants", "ageGroup": "adult", "gender": "male", "hairStyle": "wavy", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "golden", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "accessoriesList": ["stethoscope", "watch"], "expression": "gentle", "tags": "হাসপাতাল ডাক্তার নার্স রোগী প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("ধাত্রী আপা", "হাসপাতাল", {"outfit": "hijab", "ageGroup": "middle", "gender": "female", "headwear": "hijab-drape", "headwearColor": "#6931c9", "faceShape": "long", "eyeStyle": "round", "skin": "fair", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "accessoriesList": ["bag-doctor"], "expression": "grateful", "tags": "হাসপাতাল ডাক্তার নার্স রোগী মধ্যবয়সী মেয়ে নারী হিজাব"}),
    C("টিকাদান কর্মী আপা", "হাসপাতাল", {"outfit": "salwar-modern", "ageGroup": "young", "gender": "female", "hairStyle": "ponytail", "faceShape": "round", "eyeStyle": "big", "skin": "tan", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "accessoriesList": ["medicine-bottle", "bag"], "expression": "joyful", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ মেয়ে নারী আধুনিক"}),
    C("টিকাদান কর্মী ভাই", "হাসপাতাল", {"outfit": "shirt-pants", "ageGroup": "young", "gender": "male", "hairStyle": "undercut", "faceShape": "oval", "eyeStyle": "almond", "skin": "deep", "color": "#dc2626", "outfitColors": {"top": "#dc2626", "bottom": "#791515", "accent": "#ffffff"}, "accessoriesList": ["medicine-bottle"], "expression": "confident", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ ছেলে পুরুষ"}),
    C("অ্যাম্বুলেন্স চালক (তরুণ)", "হাসপাতাল", {"outfit": "shirt-pants", "ageGroup": "young", "gender": "male", "hairStyle": "short", "headwear": "cap", "headwearColor": "#c74b0a", "faceShape": "heart", "eyeStyle": "wide", "skin": "medium", "color": "#ea580c", "outfitColors": {"top": "#ea580c", "bottom": "#813007", "accent": "#facc15"}, "expression": "determined", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ ছেলে পুরুষ"}),
    C("প্যারামেডিক যুবক", "হাসপাতাল", {"outfit": "jacket-pants", "ageGroup": "young", "gender": "male", "hairStyle": "side-part", "faceShape": "square", "eyeStyle": "round", "pattern": "stripe", "skin": "medium", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["bag-doctor"], "expression": "determined", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ ছেলে পুরুষ আধুনিক"}),
    C("ফার্মেসি আপা", "হাসপাতাল", {"outfit": "hijab", "ageGroup": "young", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#138b3f", "faceShape": "long", "eyeStyle": "big", "skin": "light", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "accessoriesList": ["medicine-bottle"], "expression": "gentle", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ মেয়ে নারী হিজাব"}),
    C("ল্যাব সহকারী ছেলে", "হাসপাতাল", {"outfit": "doctor-coat", "ageGroup": "teen", "gender": "male", "hairStyle": "wavy", "glassesStyle": "round", "faceShape": "round", "eyeStyle": "almond", "skin": "warm", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "expression": "curious", "tags": "হাসপাতাল ডাক্তার নার্স রোগী কিশোর ছেলে পুরুষ"}),
    C("এক্স-রে টেকনিশিয়ান", "হাসপাতাল", {"outfit": "doctor-coat", "ageGroup": "adult", "gender": "male", "hairStyle": "buzz", "faceShape": "oval", "eyeStyle": "wide", "skin": "golden", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["watch"], "expression": "focused", "tags": "হাসপাতাল ডাক্তার নার্স রোগী প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("বয়স্ক রোগী দাদি (শোয়া)", "হাসপাতাল", {"outfit": "patient", "ageGroup": "old", "gender": "female", "hairStyle": "grey", "hairColor": "#e5e7eb", "glassesStyle": "half", "faceShape": "heart", "eyeStyle": "round", "skin": "fair", "color": "#bae6fd", "outfitColors": {"top": "#bae6fd", "bottom": "#667f8b", "accent": "#ffffff"}, "position": "lie-bed", "expression": "sleepy", "tags": "হাসপাতাল ডাক্তার নার্স রোগী বয়স্ক মেয়ে নারী"}),
    C("ছোট্ট রোগী মেয়ে (বসা)", "হাসপাতাল", {"outfit": "patient", "ageGroup": "child", "gender": "female", "hairStyle": "pigtails", "faceShape": "square", "eyeStyle": "big", "pattern": "check", "skin": "tan", "color": "#bae6fd", "outfitColors": {"top": "#bae6fd", "bottom": "#667f8b", "accent": "#facc15"}, "accessoriesList": ["tiffin-box"], "position": "sit-bed", "expression": "teary", "tags": "হাসপাতাল ডাক্তার নার্স রোগী শিশু মেয়ে নারী"}),
    C("রোগীর মা", "হাসপাতাল", {"outfit": "hijab", "ageGroup": "adult", "gender": "female", "headwear": "hijab-drape", "headwearColor": "#1f54c8", "faceShape": "long", "eyeStyle": "almond", "skin": "deep", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "accessoriesList": ["tiffin-box", "bag-hand"], "expression": "worried", "tags": "হাসপাতাল ডাক্তার নার্স রোগী প্রাপ্তবয়স্ক মেয়ে নারী হিজাব"}),
    C("রোগীর ছেলে", "হাসপাতাল", {"outfit": "tshirt-jeans", "ageGroup": "teen", "gender": "male", "hairStyle": "side-part", "faceShape": "round", "eyeStyle": "wide", "skin": "medium", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "accessoriesList": ["bag-bazar"], "expression": "worried", "tags": "হাসপাতাল ডাক্তার নার্স রোগী কিশোর ছেলে পুরুষ আধুনিক"}),
    C("হাসপাতালের দারোয়ান", "হাসপাতাল", {"outfit": "police", "ageGroup": "middle", "gender": "male", "hairStyle": "curly", "headwear": "cap", "headwearColor": "#1a3151", "beardStyle": "mustache", "faceShape": "oval", "eyeStyle": "round", "skin": "medium", "color": "#1e3a5f", "outfitColors": {"top": "#1e3a5f", "bottom": "#102034", "accent": "#ffffff"}, "expression": "focused", "tags": "হাসপাতাল ডাক্তার নার্স রোগী মধ্যবয়সী ছেলে পুরুষ"}),
    C("রিসেপশনিস্ট আপা", "হাসপাতাল", {"outfit": "office-woman", "ageGroup": "young", "gender": "female", "hairStyle": "bob", "faceShape": "heart", "eyeStyle": "big", "skin": "light", "color": "#1e293b", "outfitColors": {"top": "#1e293b", "bottom": "#101720", "accent": "#facc15"}, "accessoriesList": ["watch"], "expression": "gentle", "tags": "হাসপাতাল ডাক্তার নার্স রোগী তরুণ মেয়ে নারী আধুনিক"}),
    C("প্রাথমিক শিক্ষিকা (শাড়ি)", "পেশা", {"outfit": "sari-modern", "ageGroup": "adult", "gender": "female", "hairStyle": "bun", "faceShape": "square", "eyeStyle": "almond", "pattern": "dots", "skin": "warm", "color": "#dc2626", "outfitColors": {"top": "#dc2626", "bottom": "#791515", "accent": "#ffffff"}, "accessoriesList": ["boi"], "expression": "gentle", "tags": "পেশা কাজ প্রাপ্তবয়স্ক মেয়ে নারী শাড়ি আধুনিক"}),
    C("হাইস্কুল শিক্ষক", "পেশা", {"outfit": "shirt-pants", "ageGroup": "middle", "gender": "male", "hairStyle": "fringe", "glassesStyle": "square", "faceShape": "long", "eyeStyle": "wide", "skin": "golden", "color": "#ea580c", "outfitColors": {"top": "#ea580c", "bottom": "#813007", "accent": "#facc15"}, "accessoriesList": ["boi"], "expression": "confident", "tags": "পেশা কাজ মধ্যবয়সী ছেলে পুরুষ"}),
    C("ব্যাংক ক্যাশিয়ার", "পেশা", {"outfit": "office-formal", "ageGroup": "young", "gender": "male", "hairStyle": "undercut", "faceShape": "round", "eyeStyle": "round", "skin": "fair", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["watch"], "expression": "focused", "tags": "পেশা কাজ তরুণ ছেলে পুরুষ"}),
    C("সাংবাদিক আপা", "পেশা", {"outfit": "salwar-modern", "ageGroup": "young", "gender": "female", "hairStyle": "long", "faceShape": "oval", "eyeStyle": "big", "skin": "tan", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "accessoriesList": ["bag"], "expression": "curious", "tags": "পেশা কাজ তরুণ মেয়ে নারী আধুনিক"}),
    C("ক্যামেরাম্যান", "পেশা", {"outfit": "tshirt-jeans", "ageGroup": "young", "gender": "male", "hairStyle": "side-part", "headwear": "cap-back", "headwearColor": "#994708", "faceShape": "heart", "eyeStyle": "almond", "skin": "deep", "color": "#b45309", "outfitColors": {"top": "#b45309", "bottom": "#632e05", "accent": "#ffffff"}, "accessoriesList": ["bag"], "expression": "focused", "tags": "পেশা কাজ তরুণ ছেলে পুরুষ আধুনিক"}),
    C("কৃষি কর্মকর্তা", "পেশা", {"outfit": "polo-pants", "ageGroup": "adult", "gender": "male", "hairStyle": "curly", "headwear": "hat", "headwearColor": "#433cc3", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "medium", "color": "#4f46e5", "outfitColors": {"top": "#4f46e5", "bottom": "#2b267e", "accent": "#facc15"}, "accessoriesList": ["bag-office"], "expression": "confident", "tags": "পেশা কাজ প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("পশু চিকিৎসক", "পেশা", {"outfit": "doctor-coat", "ageGroup": "adult", "gender": "male", "hairStyle": "wavy", "faceShape": "long", "eyeStyle": "round", "skin": "medium", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["stethoscope", "bag-doctor"], "expression": "gentle", "tags": "পেশা কাজ প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("দর্জি মামা", "পেশা", {"outfit": "panjabi", "ageGroup": "middle", "gender": "male", "hairStyle": "buzz", "beardStyle": "short", "glassesStyle": "half", "faceShape": "round", "eyeStyle": "big", "skin": "light", "color": "#db2777", "outfitColors": {"top": "#db2777", "bottom": "#781541", "accent": "#facc15"}, "expression": "focused", "tags": "পেশা কাজ মধ্যবয়সী ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("মুদি দোকানদার", "পেশা", {"outfit": "shopkeeper", "ageGroup": "adult", "gender": "male", "hairStyle": "fringe", "beardStyle": "rounded", "faceShape": "oval", "eyeStyle": "almond", "build": "chubby", "skin": "warm", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "expression": "joyful", "tags": "পেশা কাজ প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("বাস চালক", "পেশা", {"outfit": "shirt-pants", "ageGroup": "middle", "gender": "male", "hairStyle": "undercut", "headwear": "cap", "headwearColor": "#b86505", "beardStyle": "mustache", "faceShape": "heart", "eyeStyle": "wide", "skin": "golden", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "expression": "focused", "tags": "পেশা কাজ মধ্যবয়সী ছেলে পুরুষ"}),
    C("মহিলা পুলিশ", "পেশা-২", {"outfit": "police", "ageGroup": "young", "gender": "female", "headwear": "hijab", "headwearColor": "#1a3151", "faceShape": "square", "eyeStyle": "round", "pattern": "stripe", "skin": "fair", "color": "#1e3a5f", "outfitColors": {"top": "#1e3a5f", "bottom": "#102034", "accent": "#ffffff"}, "expression": "determined", "tags": "পেশা কাজ তরুণ মেয়ে নারী হিজাব"}),
    C("ট্রাফিক আপা", "পেশা-২", {"outfit": "traffic-police", "ageGroup": "young", "gender": "female", "headwear": "hijab", "headwearColor": "#d3d4d6", "faceShape": "long", "eyeStyle": "big", "skin": "tan", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "expression": "focused", "tags": "পেশা কাজ তরুণ মেয়ে নারী হিজাব"}),
    C("ডাকপিয়ন আপা", "পেশা-২", {"outfit": "postman", "ageGroup": "young", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#0c637a", "faceShape": "round", "eyeStyle": "almond", "skin": "deep", "color": "#0e7490", "outfitColors": {"top": "#0e7490", "bottom": "#08404f", "accent": "#ffffff"}, "accessoriesList": ["bag-postman"], "expression": "joyful", "tags": "পেশা কাজ তরুণ মেয়ে নারী হিজাব"}),
    C("ফায়ার সার্ভিস আপা", "পেশা-২", {"outfit": "firefighter", "ageGroup": "young", "gender": "female", "hairStyle": "ponytail", "faceShape": "oval", "eyeStyle": "wide", "skin": "medium", "color": "#292524", "outfitColors": {"top": "#292524", "bottom": "#171414", "accent": "#facc15"}, "expression": "determined", "tags": "পেশা কাজ তরুণ মেয়ে নারী"}),
    C("বিদ্যুৎ মিস্ত্রি (বয়স্ক)", "পেশা-২", {"outfit": "shirt-pants", "ageGroup": "old", "gender": "male", "hairStyle": "grey", "glassesStyle": "half", "faceShape": "heart", "eyeStyle": "round", "skin": "medium", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["bag", "walking-stick"], "expression": "grumpy", "tags": "পেশা কাজ বয়স্ক ছেলে পুরুষ"}),
    C("রাজমিস্ত্রি", "পেশা-২", {"outfit": "lungi-shirt", "ageGroup": "adult", "gender": "male", "hairStyle": "fringe", "headwear": "gamcha", "headwearColor": "#138b3f", "faceShape": "square", "eyeStyle": "big", "pattern": "check", "skin": "light", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "accessoriesList": ["gamchha-shoulder"], "expression": "determined", "tags": "পেশা কাজ প্রাপ্তবয়স্ক ছেলে পুরুষ লুঙ্গি"}),
    C("কাঠমিস্ত্রি", "পেশা-২", {"outfit": "shirt-pants", "ageGroup": "middle", "gender": "male", "hairStyle": "undercut", "beardStyle": "stubble", "faceShape": "long", "eyeStyle": "almond", "skin": "warm", "color": "#b45309", "outfitColors": {"top": "#b45309", "bottom": "#632e05", "accent": "#ffffff"}, "expression": "focused", "tags": "পেশা কাজ মধ্যবয়সী ছেলে পুরুষ"}),
    C("নাপিত ভাই", "পেশা-২", {"outfit": "tshirt-pants", "ageGroup": "young", "gender": "male", "hairStyle": "undercut", "faceShape": "round", "eyeStyle": "wide", "skin": "golden", "color": "#4f46e5", "outfitColors": {"top": "#4f46e5", "bottom": "#2b267e", "accent": "#facc15"}, "expression": "playful", "tags": "পেশা কাজ তরুণ ছেলে পুরুষ"}),
    C("ধোপা কাকা", "পেশা-২", {"outfit": "lungi-genji", "ageGroup": "middle", "gender": "male", "hairStyle": "side-part", "headwear": "gamcha", "headwearColor": "#0b7e74", "faceShape": "oval", "eyeStyle": "round", "skin": "fair", "color": "#0d9488", "outfitColors": {"top": "#0d9488", "bottom": "#07514b", "accent": "#ffffff"}, "accessoriesList": ["gamchha-shoulder"], "expression": "calm", "tags": "পেশা কাজ মধ্যবয়সী ছেলে পুরুষ লুঙ্গি"}),
    C("ঝাড়ুদার আপা", "পেশা-২", {"outfit": "village-sari", "ageGroup": "middle", "gender": "female", "hairStyle": "bun", "faceShape": "heart", "eyeStyle": "big", "skin": "tan", "color": "#db2777", "outfitColors": {"top": "#db2777", "bottom": "#781541", "accent": "#facc15"}, "accessoriesList": ["bangles"], "expression": "calm", "tags": "পেশা কাজ মধ্যবয়সী মেয়ে নারী শাড়ি"}),
    C("নবজাতকের বাবা", "পরিবার", {"outfit": "panjabi", "ageGroup": "young", "gender": "male", "hairStyle": "wavy", "beardStyle": "short", "faceShape": "square", "eyeStyle": "almond", "pattern": "dots", "skin": "deep", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "expression": "joyful", "tags": "পরিবার তরুণ ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("নবজাতকের মা", "পরিবার", {"outfit": "hijab", "ageGroup": "young", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#b86505", "faceShape": "long", "eyeStyle": "wide", "skin": "medium", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "expression": "gentle", "tags": "পরিবার তরুণ মেয়ে নারী হিজাব"}),
    C("যমজ বোন মিমি", "পরিবার", {"outfit": "frock", "ageGroup": "child", "gender": "female", "hairStyle": "twin-buns", "faceShape": "round", "eyeStyle": "round", "skin": "medium", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "accessoriesList": ["flower-clip"], "expression": "giggling", "tags": "পরিবার শিশু মেয়ে নারী"}),
    C("যমজ ভাই মিন্টু", "পরিবার", {"outfit": "tshirt-pants", "ageGroup": "child", "gender": "male", "hairStyle": "spiky", "faceShape": "oval", "eyeStyle": "big", "skin": "light", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "expression": "playful", "tags": "পরিবার শিশু ছেলে পুরুষ"}),
    C("বড় মেয়ে (কলেজ)", "পরিবার", {"outfit": "salwar-modern", "ageGroup": "teen", "gender": "female", "hairStyle": "long", "faceShape": "heart", "eyeStyle": "almond", "skin": "warm", "color": "#dc2626", "outfitColors": {"top": "#dc2626", "bottom": "#791515", "accent": "#ffffff"}, "accessoriesList": ["boi", "bag-college"], "expression": "hopeful", "tags": "পরিবার কিশোর মেয়ে নারী আধুনিক"}),
    C("বড় ছেলে (বিশ্ববিদ্যালয়)", "পরিবার", {"outfit": "shirt-jeans", "ageGroup": "young", "gender": "male", "hairStyle": "side-part", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "golden", "color": "#ea580c", "outfitColors": {"top": "#ea580c", "bottom": "#813007", "accent": "#facc15"}, "accessoriesList": ["bag-college", "watch"], "expression": "confident", "tags": "পরিবার তরুণ ছেলে পুরুষ আধুনিক"}),
    C("দাদা (পাঞ্জাবি-লুঙ্গি)", "পরিবার", {"outfit": "panjabi-lungi", "ageGroup": "old", "gender": "male", "hairStyle": "grey", "beardStyle": "long", "glassesStyle": "round", "faceShape": "long", "eyeStyle": "round", "skin": "fair", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["walking-stick", "tasbih"], "expression": "peaceful", "tags": "পরিবার বয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি লুঙ্গি"}),
    C("দাদি (সাদা শাড়ি)", "পরিবার", {"outfit": "village-old-woman", "ageGroup": "old", "gender": "female", "hairStyle": "bun", "hairColor": "#e5e7eb", "glassesStyle": "round", "faceShape": "round", "eyeStyle": "big", "skin": "tan", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "accessoriesList": ["walking-stick"], "expression": "gentle", "tags": "পরিবার বয়স্ক মেয়ে নারী"}),
    C("নানা", "পরিবার", {"outfit": "panjabi-topi", "ageGroup": "old", "gender": "male", "hairStyle": "grey", "headwear": "topi-embroidered", "headwearColor": "#f8fafc", "beardStyle": "full", "faceShape": "oval", "eyeStyle": "almond", "skin": "deep", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["tasbih"], "expression": "calm", "tags": "পরিবার বয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("নানি", "পরিবার", {"outfit": "hijab", "ageGroup": "old", "gender": "female", "hairColor": "#e5e7eb", "headwear": "hijab-drape", "headwearColor": "#433cc3", "glassesStyle": "half", "faceShape": "heart", "eyeStyle": "wide", "skin": "medium", "color": "#4f46e5", "outfitColors": {"top": "#4f46e5", "bottom": "#2b267e", "accent": "#facc15"}, "accessoriesList": ["tasbih"], "expression": "peaceful", "tags": "পরিবার বয়স্ক মেয়ে নারী হিজাব"}),
    C("মেজো চাচি", "পরিবার", {"outfit": "sari", "ageGroup": "middle", "gender": "female", "hairStyle": "bun", "faceShape": "square", "eyeStyle": "round", "pattern": "stripe", "skin": "medium", "color": "#0d9488", "outfitColors": {"top": "#0d9488", "bottom": "#07514b", "accent": "#ffffff"}, "accessoriesList": ["bangles", "jewelry-earrings"], "expression": "joyful", "tags": "পরিবার মধ্যবয়সী মেয়ে নারী শাড়ি"}),
    C("ছোট মামি", "পরিবার", {"outfit": "salwar-kameez", "ageGroup": "adult", "gender": "female", "hairStyle": "wavy", "faceShape": "long", "eyeStyle": "big", "skin": "light", "color": "#db2777", "outfitColors": {"top": "#db2777", "bottom": "#781541", "accent": "#facc15"}, "accessoriesList": ["bag-hand"], "expression": "gentle", "tags": "পরিবার প্রাপ্তবয়স্ক মেয়ে নারী"}),
    C("ফুপা", "পরিবার", {"outfit": "panjabi", "ageGroup": "middle", "gender": "male", "hairStyle": "side-part", "beardStyle": "rounded", "faceShape": "round", "eyeStyle": "almond", "build": "chubby", "skin": "warm", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "expression": "laughing", "tags": "পরিবার মধ্যবয়সী ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("খালু", "পরিবার", {"outfit": "shirt-pants", "ageGroup": "middle", "gender": "male", "hairStyle": "curly", "glassesStyle": "square", "faceShape": "oval", "eyeStyle": "wide", "skin": "golden", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "expression": "confident", "tags": "পরিবার মধ্যবয়সী ছেলে পুরুষ"}),
    C("ভাগ্নে", "পরিবার", {"outfit": "tshirt-pants", "ageGroup": "preteen", "gender": "male", "hairStyle": "wavy", "headwear": "cap-back", "headwearColor": "#6931c9", "faceShape": "heart", "eyeStyle": "round", "skin": "fair", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "expression": "excited", "tags": "পরিবার প্রাক-কিশোর ছেলে পুরুষ"}),
    C("ভাগ্নি", "পরিবার", {"outfit": "frock", "ageGroup": "preteen", "gender": "female", "hairStyle": "pigtails", "faceShape": "square", "eyeStyle": "big", "pattern": "check", "skin": "tan", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "accessoriesList": ["flower-clip"], "expression": "giggling", "tags": "পরিবার প্রাক-কিশোর মেয়ে নারী"}),
    C("প্রথম শ্রেণির ছাত্র", "স্কুল", {"outfit": "school-uniform", "ageGroup": "child", "gender": "male", "hairStyle": "fringe", "faceShape": "long", "eyeStyle": "almond", "skin": "deep", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["bag-school", "tiffin-box"], "expression": "excited", "tags": "স্কুল ছাত্র শিক্ষক শিশু ছেলে পুরুষ"}),
    C("প্রথম শ্রেণির ছাত্রী", "স্কুল", {"outfit": "school-modern", "ageGroup": "child", "gender": "female", "hairStyle": "twin-buns", "faceShape": "round", "eyeStyle": "wide", "skin": "medium", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["bag-school", "tiffin-box"], "expression": "joyful", "tags": "স্কুল ছাত্র শিক্ষক শিশু মেয়ে নারী"}),
    C("হিজাবি স্কুলছাত্রী", "স্কুল", {"outfit": "hijab", "ageGroup": "preteen", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#0c8cc6", "faceShape": "oval", "eyeStyle": "round", "skin": "medium", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["bag-school", "boi"], "expression": "gentle", "tags": "স্কুল ছাত্র শিক্ষক প্রাক-কিশোর মেয়ে নারী হিজাব"}),
    C("স্কুলছাত্র (ক্রিকেট ব্যাট)", "স্কুল", {"outfit": "school-uniform", "ageGroup": "preteen", "gender": "male", "hairStyle": "side-part", "faceShape": "heart", "eyeStyle": "big", "skin": "light", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["cricket-bat", "bag-school"], "expression": "proud", "tags": "স্কুল ছাত্র শিক্ষক প্রাক-কিশোর ছেলে পুরুষ"}),
    C("স্কুলছাত্রী (ফুটবল)", "স্কুল", {"outfit": "school-modern", "ageGroup": "preteen", "gender": "female", "hairStyle": "ponytail", "faceShape": "square", "eyeStyle": "almond", "pattern": "dots", "skin": "warm", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["football"], "expression": "excited", "tags": "স্কুল ছাত্র শিক্ষক প্রাক-কিশোর মেয়ে নারী"}),
    C("ক্লাসের মনিটর", "স্কুল", {"outfit": "school-uniform", "ageGroup": "teen", "gender": "male", "hairStyle": "wavy", "faceShape": "long", "eyeStyle": "wide", "skin": "golden", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["boi"], "expression": "confident", "tags": "স্কুল ছাত্র শিক্ষক কিশোর ছেলে পুরুষ"}),
    C("বিতর্ক দলের মেয়ে", "স্কুল", {"outfit": "school-modern", "ageGroup": "teen", "gender": "female", "hairStyle": "braid", "faceShape": "round", "eyeStyle": "round", "skin": "fair", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["boi"], "expression": "confident", "tags": "স্কুল ছাত্র শিক্ষক কিশোর মেয়ে নারী"}),
    C("বিজ্ঞান ক্লাবের ছেলে", "স্কুল", {"outfit": "school-uniform", "ageGroup": "teen", "gender": "male", "hairStyle": "fringe", "glassesStyle": "round", "faceShape": "oval", "eyeStyle": "big", "skin": "tan", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "expression": "curious", "tags": "স্কুল ছাত্র শিক্ষক কিশোর ছেলে পুরুষ"}),
    C("গণিত শিক্ষিকা", "স্কুল", {"outfit": "hijab", "ageGroup": "adult", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#1f54c8", "glassesStyle": "half", "faceShape": "heart", "eyeStyle": "almond", "skin": "deep", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "accessoriesList": ["boi"], "expression": "focused", "tags": "স্কুল ছাত্র শিক্ষক প্রাপ্তবয়স্ক মেয়ে নারী হিজাব"}),
    C("ইংরেজি শিক্ষক", "স্কুল", {"outfit": "blazer-pants", "ageGroup": "adult", "gender": "male", "hairStyle": "short", "glassesStyle": "square", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "medium", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "accessoriesList": ["boi", "bag-office"], "expression": "confident", "tags": "স্কুল ছাত্র শিক্ষক প্রাপ্তবয়স্ক ছেলে পুরুষ আধুনিক"}),
    C("স্কুলের আয়া", "স্কুল", {"outfit": "village-sari", "ageGroup": "middle", "gender": "female", "hairStyle": "bun", "faceShape": "long", "eyeStyle": "round", "skin": "medium", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "accessoriesList": ["bangles"], "expression": "gentle", "tags": "স্কুল ছাত্র শিক্ষক মধ্যবয়সী মেয়ে নারী শাড়ি"}),
    C("স্কুল বাসের চালক", "স্কুল", {"outfit": "shirt-pants", "ageGroup": "middle", "gender": "male", "hairStyle": "curly", "headwear": "cap", "headwearColor": "#048059", "faceShape": "round", "eyeStyle": "big", "skin": "light", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "expression": "calm", "tags": "স্কুল ছাত্র শিক্ষক মধ্যবয়সী ছেলে পুরুষ"}),
    C("এসএসসি পরীক্ষার্থী ছেলে", "স্কুল", {"outfit": "school-uniform", "ageGroup": "teen", "gender": "male", "hairStyle": "wavy", "faceShape": "oval", "eyeStyle": "almond", "skin": "warm", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["boi", "bag-school"], "expression": "nervous", "tags": "স্কুল ছাত্র শিক্ষক কিশোর ছেলে পুরুষ"}),
    C("এসএসসি পরীক্ষার্থী মেয়ে", "স্কুল", {"outfit": "hijab", "ageGroup": "teen", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#c74b0a", "faceShape": "heart", "eyeStyle": "wide", "skin": "golden", "color": "#ea580c", "outfitColors": {"top": "#ea580c", "bottom": "#813007", "accent": "#facc15"}, "accessoriesList": ["boi", "bag-school"], "expression": "nervous", "tags": "স্কুল ছাত্র শিক্ষক কিশোর মেয়ে নারী হিজাব"}),
    C("ছোট্ট প্লে-গ্রুপ ছেলে", "স্কুল", {"outfit": "halfpant-tshirt", "ageGroup": "toddler", "gender": "male", "hairStyle": "curly", "faceShape": "square", "eyeStyle": "round", "pattern": "stripe", "skin": "fair", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["tiffin-box"], "expression": "joyful", "tags": "স্কুল ছাত্র শিক্ষক টডলার শিশু ছেলে পুরুষ"}),
    C("প্লে-গ্রুপ মেয়ে", "স্কুল", {"outfit": "frock", "ageGroup": "toddler", "gender": "female", "hairStyle": "pigtails", "faceShape": "long", "eyeStyle": "big", "skin": "tan", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "accessoriesList": ["flower-clip", "tiffin-box"], "expression": "giggling", "tags": "স্কুল ছাত্র শিক্ষক টডলার শিশু মেয়ে নারী"}),
    C("বর (পাঞ্জাবি-টুপি)", "বিয়ে", {"outfit": "panjabi-topi", "ageGroup": "young", "gender": "male", "hairStyle": "short", "headwear": "topi-embroidered", "headwearColor": "#f8fafc", "beardStyle": "short", "faceShape": "round", "eyeStyle": "almond", "skin": "deep", "color": "#fef3c7", "outfitColors": {"top": "#fef3c7", "bottom": "#8c866d", "accent": "#ffffff"}, "accessoriesList": ["flower-garland"], "expression": "joyful", "tags": "বিয়ে বর কনে তরুণ ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("কনে (লাল আবায়া)", "বিয়ে", {"outfit": "abaya", "ageGroup": "young", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#1a2332", "faceShape": "oval", "eyeStyle": "wide", "skin": "medium", "color": "#dc2626", "outfitColors": {"top": "#dc2626", "bottom": "#791515", "accent": "#facc15"}, "accessoriesList": ["bouquet", "bangles"], "expression": "shy", "tags": "বিয়ে বর কনে তরুণ মেয়ে নারী হিজাব"}),
    C("বর (স্যুট)", "বিয়ে", {"outfit": "suit-tie", "ageGroup": "young", "gender": "male", "hairStyle": "curly", "faceShape": "heart", "eyeStyle": "round", "skin": "medium", "color": "#1e3a5f", "outfitColors": {"top": "#1e3a5f", "bottom": "#102034", "accent": "#ffffff"}, "accessoriesList": ["flower-garland", "watch"], "expression": "proud", "tags": "বিয়ে বর কনে তরুণ ছেলে পুরুষ আধুনিক"}),
    C("কনে (গাউন)", "বিয়ে", {"outfit": "gown", "ageGroup": "young", "gender": "female", "hairStyle": "wavy", "faceShape": "square", "eyeStyle": "big", "pattern": "check", "skin": "light", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#facc15"}, "accessoriesList": ["bouquet", "jewelry-necklace"], "expression": "blushing", "tags": "বিয়ে বর কনে তরুণ মেয়ে নারী আধুনিক"}),
    C("মেহেদির কনে", "বিয়ে", {"outfit": "sari-modern", "ageGroup": "young", "gender": "female", "hairStyle": "side-braid", "headwear": "flower", "headwearColor": "#1f54c8", "faceShape": "long", "eyeStyle": "almond", "skin": "warm", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#ffffff"}, "accessoriesList": ["bangles"], "expression": "giggling", "tags": "বিয়ে বর কনে তরুণ মেয়ে নারী শাড়ি আধুনিক"}),
    C("গায়ে হলুদের বর", "বিয়ে", {"outfit": "panjabi", "ageGroup": "young", "gender": "male", "hairStyle": "fringe", "faceShape": "round", "eyeStyle": "wide", "skin": "golden", "color": "#facc15", "outfitColors": {"top": "#facc15", "bottom": "#8a700c", "accent": "#facc15"}, "accessoriesList": ["flower-garland"], "expression": "laughing", "tags": "বিয়ে বর কনে তরুণ ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("বরের মা", "বিয়ে", {"outfit": "sari", "ageGroup": "middle", "gender": "female", "hairStyle": "bun", "faceShape": "oval", "eyeStyle": "round", "skin": "fair", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "accessoriesList": ["bangles", "jewelry-necklace"], "expression": "grateful", "tags": "বিয়ে বর কনে মধ্যবয়সী মেয়ে নারী শাড়ি"}),
    C("বরের বাবা", "বিয়ে", {"outfit": "panjabi", "ageGroup": "middle", "gender": "male", "hairStyle": "short", "beardStyle": "full", "faceShape": "heart", "eyeStyle": "big", "skin": "tan", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "expression": "proud", "tags": "বিয়ে বর কনে মধ্যবয়সী ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("কনের মা", "বিয়ে", {"outfit": "hijab", "ageGroup": "middle", "gender": "female", "headwear": "hijab-drape", "headwearColor": "#bb2020", "faceShape": "square", "eyeStyle": "almond", "pattern": "dots", "skin": "deep", "color": "#dc2626", "outfitColors": {"top": "#dc2626", "bottom": "#791515", "accent": "#ffffff"}, "accessoriesList": ["bag-hand"], "expression": "teary", "tags": "বিয়ে বর কনে মধ্যবয়সী মেয়ে নারী হিজাব"}),
    C("কনের বাবা", "বিয়ে", {"outfit": "panjabi-topi", "ageGroup": "middle", "gender": "male", "hairStyle": "curly", "headwear": "topi-embroidered", "headwearColor": "#f8fafc", "beardStyle": "short", "glassesStyle": "half", "faceShape": "long", "eyeStyle": "wide", "skin": "medium", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "expression": "teary", "tags": "বিয়ে বর কনে মধ্যবয়সী ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("ফুলকন্যা", "বিয়ে", {"outfit": "frock", "ageGroup": "child", "gender": "female", "hairStyle": "twin-buns", "headwear": "flower", "headwearColor": "#0c8cc6", "faceShape": "round", "eyeStyle": "round", "skin": "medium", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "accessoriesList": ["bouquet"], "expression": "joyful", "tags": "বিয়ে বর কনে শিশু মেয়ে নারী"}),
    C("আংটি বহনকারী ছেলে", "বিয়ে", {"outfit": "panjabi", "ageGroup": "child", "gender": "male", "hairStyle": "buzz", "headwear": "tupi", "headwearColor": "#f8fafc", "faceShape": "oval", "eyeStyle": "big", "skin": "light", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "expression": "excited", "tags": "বিয়ে বর কনে শিশু ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("বিয়ের গায়িকা", "বিয়ে", {"outfit": "sari-modern", "ageGroup": "adult", "gender": "female", "hairStyle": "long", "faceShape": "heart", "eyeStyle": "almond", "skin": "warm", "color": "#b45309", "outfitColors": {"top": "#b45309", "bottom": "#632e05", "accent": "#ffffff"}, "accessoriesList": ["jewelry-earrings"], "expression": "singing", "tags": "বিয়ে বর কনে প্রাপ্তবয়স্ক মেয়ে নারী শাড়ি আধুনিক"}),
    C("কাজীর সহকারী", "বিয়ে", {"outfit": "panjabi-topi", "ageGroup": "adult", "gender": "male", "hairStyle": "undercut", "headwear": "topi-knit", "headwearColor": "#f8fafc", "beardStyle": "short", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "golden", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["boi"], "expression": "focused", "tags": "বিয়ে বর কনে প্রাপ্তবয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("ক্রিকেট ব্যাটসম্যান", "খেলোয়াড়", {"outfit": "player", "ageGroup": "young", "gender": "male", "hairStyle": "short", "headwear": "cap", "headwearColor": "#0b7e74", "faceShape": "long", "eyeStyle": "round", "skin": "fair", "color": "#0d9488", "outfitColors": {"top": "#0d9488", "bottom": "#07514b", "accent": "#ffffff"}, "accessoriesList": ["cricket-bat"], "expression": "determined", "tags": "খেলা খেলোয়াড় তরুণ ছেলে পুরুষ"}),
    C("ক্রিকেট বোলার", "খেলোয়াড়", {"outfit": "player", "ageGroup": "young", "gender": "male", "hairStyle": "side-part", "faceShape": "round", "eyeStyle": "big", "build": "athletic", "skin": "tan", "color": "#db2777", "outfitColors": {"top": "#db2777", "bottom": "#781541", "accent": "#facc15"}, "expression": "determined", "tags": "খেলা খেলোয়াড় তরুণ ছেলে পুরুষ"}),
    C("উইকেটরক্ষক", "খেলোয়াড়", {"outfit": "player", "ageGroup": "teen", "gender": "male", "hairStyle": "curly", "headwear": "cap-back", "headwearColor": "#1f54c8", "faceShape": "oval", "eyeStyle": "almond", "skin": "deep", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "expression": "focused", "tags": "খেলা খেলোয়াড় কিশোর ছেলে পুরুষ"}),
    C("মহিলা ক্রিকেটার", "খেলোয়াড়", {"outfit": "player", "ageGroup": "young", "gender": "female", "hairStyle": "ponytail", "faceShape": "heart", "eyeStyle": "wide", "skin": "medium", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "accessoriesList": ["cricket-bat"], "expression": "proud", "tags": "খেলা খেলোয়াড় তরুণ মেয়ে নারী"}),
    C("হিজাবি ক্রিকেটার", "খেলোয়াড়", {"outfit": "player", "ageGroup": "young", "gender": "female", "headwear": "hijab", "headwearColor": "#6931c9", "faceShape": "square", "eyeStyle": "round", "pattern": "stripe", "skin": "medium", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "accessoriesList": ["cricket-bat"], "expression": "determined", "tags": "খেলা খেলোয়াড় তরুণ মেয়ে নারী হিজাব"}),
    C("ফুটবল গোলরক্ষক", "খেলোয়াড়", {"outfit": "player", "ageGroup": "young", "gender": "male", "hairStyle": "fringe", "faceShape": "long", "eyeStyle": "big", "build": "athletic", "skin": "light", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "accessoriesList": ["football"], "expression": "focused", "tags": "খেলা খেলোয়াড় তরুণ ছেলে পুরুষ"}),
    C("ফুটবল স্ট্রাইকার", "খেলোয়াড়", {"outfit": "player", "ageGroup": "teen", "gender": "male", "hairStyle": "undercut", "faceShape": "round", "eyeStyle": "almond", "skin": "warm", "color": "#dc2626", "outfitColors": {"top": "#dc2626", "bottom": "#791515", "accent": "#ffffff"}, "accessoriesList": ["football"], "expression": "excited", "tags": "খেলা খেলোয়াড় কিশোর ছেলে পুরুষ"}),
    C("মহিলা ফুটবলার", "খেলোয়াড়", {"outfit": "player", "ageGroup": "young", "gender": "female", "hairStyle": "ponytail", "faceShape": "oval", "eyeStyle": "wide", "skin": "golden", "color": "#ea580c", "outfitColors": {"top": "#ea580c", "bottom": "#813007", "accent": "#facc15"}, "accessoriesList": ["football"], "expression": "joyful", "tags": "খেলা খেলোয়াড় তরুণ মেয়ে নারী"}),
    C("কাবাডি খেলোয়াড়", "খেলোয়াড়", {"outfit": "shorts-tshirt", "ageGroup": "young", "gender": "male", "hairStyle": "side-part", "faceShape": "heart", "eyeStyle": "round", "build": "athletic", "skin": "fair", "color": "#0ea5e9", "outfitColors": {"top": "#0ea5e9", "bottom": "#085b80", "accent": "#ffffff"}, "expression": "determined", "tags": "খেলা খেলোয়াড় তরুণ ছেলে পুরুষ"}),
    C("ব্যাডমিন্টন খেলোয়াড়া", "খেলোয়াড়", {"outfit": "player", "ageGroup": "teen", "gender": "female", "hairStyle": "bun", "faceShape": "square", "eyeStyle": "big", "pattern": "check", "skin": "tan", "color": "#16a34a", "outfitColors": {"top": "#16a34a", "bottom": "#0c5a29", "accent": "#facc15"}, "expression": "focused", "tags": "খেলা খেলোয়াড় কিশোর মেয়ে নারী"}),
    C("দৌড়বিদ ছেলে", "খেলোয়াড়", {"outfit": "player", "ageGroup": "teen", "gender": "male", "hairStyle": "wavy", "faceShape": "long", "eyeStyle": "almond", "build": "athletic", "skin": "deep", "color": "#b45309", "outfitColors": {"top": "#b45309", "bottom": "#632e05", "accent": "#ffffff"}, "expression": "determined", "tags": "খেলা খেলোয়াড় কিশোর ছেলে পুরুষ"}),
    C("দৌড়বিদ মেয়ে", "খেলোয়াড়", {"outfit": "player", "ageGroup": "teen", "gender": "female", "hairStyle": "ponytail", "faceShape": "round", "eyeStyle": "wide", "build": "athletic", "skin": "medium", "color": "#4f46e5", "outfitColors": {"top": "#4f46e5", "bottom": "#2b267e", "accent": "#facc15"}, "expression": "determined", "tags": "খেলা খেলোয়াড় কিশোর মেয়ে নারী"}),
    C("সাঁতারু ছেলে", "খেলোয়াড়", {"outfit": "shorts-tshirt", "ageGroup": "preteen", "gender": "male", "hairStyle": "fringe", "headwear": "cap", "headwearColor": "#0b7e74", "faceShape": "oval", "eyeStyle": "round", "skin": "medium", "color": "#0d9488", "outfitColors": {"top": "#0d9488", "bottom": "#07514b", "accent": "#ffffff"}, "expression": "joyful", "tags": "খেলা খেলোয়াড় প্রাক-কিশোর ছেলে পুরুষ"}),
    C("কুস্তিগির", "খেলোয়াড়", {"outfit": "genji-halfpant", "ageGroup": "adult", "gender": "male", "hairStyle": "undercut", "beardStyle": "mustache", "faceShape": "heart", "eyeStyle": "big", "build": "heavy", "skin": "light", "color": "#db2777", "outfitColors": {"top": "#db2777", "bottom": "#781541", "accent": "#facc15"}, "expression": "proud", "tags": "খেলা খেলোয়াড় প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("ট্রফি জয়ী অধিনায়ক", "খেলোয়াড়", {"outfit": "player", "ageGroup": "adult", "gender": "male", "hairStyle": "short", "headwear": "cap", "headwearColor": "#1f54c8", "faceShape": "square", "eyeStyle": "almond", "pattern": "dots", "skin": "warm", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "accessoriesList": ["trophy"], "expression": "proud", "tags": "খেলা খেলোয়াড় প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("ছোট্ট ফুটবলার", "খেলোয়াড়", {"outfit": "player", "ageGroup": "child", "gender": "male", "hairStyle": "side-part", "faceShape": "long", "eyeStyle": "wide", "skin": "golden", "color": "#d97706", "outfitColors": {"top": "#d97706", "bottom": "#774103", "accent": "#facc15"}, "accessoriesList": ["football"], "expression": "excited", "tags": "খেলা খেলোয়াড় শিশু ছেলে পুরুষ"}),
    C("মুয়াজ্জিন (তরুণ)", "ধর্মীয়", {"outfit": "muazzin", "ageGroup": "young", "gender": "male", "hairStyle": "curly", "headwear": "topi-embroidered", "headwearColor": "#f8fafc", "beardStyle": "short", "faceShape": "round", "eyeStyle": "round", "skin": "fair", "color": "#ecfdf5", "outfitColors": {"top": "#ecfdf5", "bottom": "#828b87", "accent": "#ffffff"}, "expression": "peaceful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা তরুণ ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("ইমাম (তরুণ)", "ধর্মীয়", {"outfit": "imam", "ageGroup": "young", "gender": "male", "hairStyle": "wavy", "headwear": "topi-knit", "headwearColor": "#f8fafc", "beardStyle": "full", "faceShape": "oval", "eyeStyle": "big", "skin": "tan", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["rehal-book"], "expression": "calm", "tags": "ধর্মীয় মসজিদ মাদ্রাসা তরুণ ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("খতিব (বয়স্ক)", "ধর্মীয়", {"outfit": "panjabi-topi", "ageGroup": "old", "gender": "male", "hairStyle": "grey", "headwear": "tupi", "headwearColor": "#f8fafc", "beardStyle": "long", "glassesStyle": "half", "faceShape": "heart", "eyeStyle": "almond", "skin": "deep", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#ffffff"}, "accessoriesList": ["walking-stick", "tasbih"], "expression": "peaceful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা বয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("হাফেজা আপা", "ধর্মীয়", {"outfit": "abaya", "ageGroup": "adult", "gender": "female", "headwear": "hijab-drape", "headwearColor": "#1a2332", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "medium", "color": "#1e293b", "outfitColors": {"top": "#1e293b", "bottom": "#101720", "accent": "#facc15"}, "accessoriesList": ["rehal-book"], "expression": "calm", "tags": "ধর্মীয় মসজিদ মাদ্রাসা প্রাপ্তবয়স্ক মেয়ে নারী হিজাব"}),
    C("মহিলা ওয়াজ বক্তা", "ধর্মীয়", {"outfit": "burqa", "ageGroup": "adult", "gender": "female", "faceShape": "long", "eyeStyle": "round", "skin": "medium", "color": "#1e293b", "outfitColors": {"top": "#1e293b", "bottom": "#101720", "accent": "#ffffff"}, "accessoriesList": ["boi"], "expression": "confident", "tags": "ধর্মীয় মসজিদ মাদ্রাসা প্রাপ্তবয়স্ক মেয়ে নারী হিজাব"}),
    C("মাদ্রাসা শিক্ষক", "ধর্মীয়", {"outfit": "panjabi-topi", "ageGroup": "middle", "gender": "male", "hairStyle": "short", "headwear": "tupi", "headwearColor": "#f8fafc", "beardStyle": "full", "glassesStyle": "round", "faceShape": "round", "eyeStyle": "big", "skin": "light", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["boi"], "expression": "gentle", "tags": "ধর্মীয় মসজিদ মাদ্রাসা মধ্যবয়সী ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("মাদ্রাসা শিক্ষিকা", "ধর্মীয়", {"outfit": "hijab", "ageGroup": "adult", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#994708", "faceShape": "oval", "eyeStyle": "almond", "skin": "warm", "color": "#b45309", "outfitColors": {"top": "#b45309", "bottom": "#632e05", "accent": "#ffffff"}, "accessoriesList": ["boi"], "expression": "gentle", "tags": "ধর্মীয় মসজিদ মাদ্রাসা প্রাপ্তবয়স্ক মেয়ে নারী হিজাব"}),
    C("ছোট মুসল্লি ছেলে", "ধর্মীয়", {"outfit": "madrasa-boy", "ageGroup": "child", "gender": "male", "hairStyle": "curly", "headwear": "tupi", "headwearColor": "#f8fafc", "faceShape": "heart", "eyeStyle": "wide", "skin": "golden", "color": "#ffffff", "outfitColors": {"top": "#ffffff", "bottom": "#8c8c8c", "accent": "#facc15"}, "accessoriesList": ["prayer-mat"], "expression": "peaceful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা শিশু ছেলে পুরুষ"}),
    C("ছোট মুসল্লি মেয়ে", "ধর্মীয়", {"outfit": "madrasa-girl", "ageGroup": "child", "gender": "female", "headwear": "hijab-pin", "headwearColor": "#c9d7d0", "faceShape": "square", "eyeStyle": "round", "pattern": "stripe", "skin": "fair", "color": "#ecfdf5", "outfitColors": {"top": "#ecfdf5", "bottom": "#828b87", "accent": "#ffffff"}, "accessoriesList": ["prayer-mat"], "expression": "peaceful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা শিশু মেয়ে নারী হিজাব"}),
    C("হাজী সাহেব (তসবিহ)", "ধর্মীয়", {"outfit": "panjabi-topi", "ageGroup": "middle", "gender": "male", "hairStyle": "buzz", "headwear": "topi-embroidered", "headwearColor": "#f8fafc", "beardStyle": "full", "faceShape": "long", "eyeStyle": "big", "skin": "tan", "color": "#f8fafc", "outfitColors": {"top": "#f8fafc", "bottom": "#888a8b", "accent": "#facc15"}, "accessoriesList": ["tasbih"], "expression": "grateful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা মধ্যবয়সী ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("হাজী সাহেবা (সাদা হিজাব)", "ধর্মীয়", {"outfit": "hijab", "ageGroup": "middle", "gender": "female", "headwear": "hijab-drape", "headwearColor": "#1f54c8", "faceShape": "round", "eyeStyle": "almond", "skin": "deep", "color": "#2563eb", "outfitColors": {"top": "#2563eb", "bottom": "#143681", "accent": "#ffffff"}, "accessoriesList": ["tasbih"], "expression": "grateful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা মধ্যবয়সী মেয়ে নারী হিজাব"}),
    C("তারাবির হাফেজ", "ধর্মীয়", {"outfit": "hafez", "ageGroup": "teen", "gender": "male", "hairStyle": "undercut", "headwear": "topi-knit", "headwearColor": "#f8fafc", "faceShape": "oval", "eyeStyle": "wide", "skin": "medium", "color": "#ffffff", "outfitColors": {"top": "#ffffff", "bottom": "#8c8c8c", "accent": "#facc15"}, "accessoriesList": ["rehal-book"], "expression": "focused", "tags": "ধর্মীয় মসজিদ মাদ্রাসা কিশোর ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("ইফতার বিতরণকারী যুবক", "ধর্মীয়", {"outfit": "panjabi", "ageGroup": "young", "gender": "male", "hairStyle": "short", "beardStyle": "stubble", "faceShape": "heart", "eyeStyle": "round", "skin": "medium", "color": "#7c3aed", "outfitColors": {"top": "#7c3aed", "bottom": "#442082", "accent": "#ffffff"}, "accessoriesList": ["bag-bazar", "tiffin-box"], "expression": "joyful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা তরুণ ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("যাকাত বিতরণকারী মুরব্বি", "ধর্মীয়", {"outfit": "panjabi", "ageGroup": "old", "gender": "male", "hairStyle": "grey", "beardStyle": "long", "glassesStyle": "round", "faceShape": "square", "eyeStyle": "big", "pattern": "check", "skin": "light", "color": "#059669", "outfitColors": {"top": "#059669", "bottom": "#03523a", "accent": "#facc15"}, "accessoriesList": ["bag", "walking-stick"], "expression": "grateful", "tags": "ধর্মীয় মসজিদ মাদ্রাসা বয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("সোনার হরিণ (রূপকথা)", "রূপকথা", {"outfit": "panjabi", "ageGroup": "adult", "gender": "male", "kind": "goat", "hairStyle": "curly", "beardStyle": "short", "faceShape": "long", "eyeStyle": "almond", "skin": "warm", "color": "#facc15", "outfitColors": {"top": "#facc15", "bottom": "#8a700c", "accent": "#ffffff"}, "expression": "amazed", "tags": "রূপকথা গল্প প্রাপ্তবয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("কথা বলা তোতা", "রূপকথা", {"outfit": "panjabi", "ageGroup": "adult", "gender": "female", "kind": "bird", "hairStyle": "wavy", "faceShape": "round", "eyeStyle": "wide", "skin": "golden", "color": "#22c55e", "outfitColors": {"top": "#22c55e", "bottom": "#136c34", "accent": "#facc15"}, "expression": "playful", "tags": "রূপকথা গল্প প্রাপ্তবয়স্ক মেয়ে নারী পাঞ্জাবি টুপি"}),
    C("জাদুর মাছ", "রূপকথা", {"outfit": "panjabi", "ageGroup": "adult", "gender": "female", "kind": "fish", "hairStyle": "braid", "faceShape": "oval", "eyeStyle": "round", "skin": "fair", "color": "#f472b6", "outfitColors": {"top": "#f472b6", "bottom": "#863f64", "accent": "#ffffff"}, "expression": "dreamy", "tags": "রূপকথা গল্প প্রাপ্তবয়স্ক মেয়ে নারী পাঞ্জাবি টুপি"}),
    C("বুড়ো বটগাছের পরী", "রূপকথা", {"outfit": "fairy", "ageGroup": "old", "gender": "female", "hairStyle": "long", "hairColor": "#e5e7eb", "glassesStyle": "round", "faceShape": "heart", "eyeStyle": "big", "skin": "tan", "color": "#bae6fd", "outfitColors": {"top": "#bae6fd", "bottom": "#667f8b", "accent": "#facc15"}, "expression": "gentle", "tags": "রূপকথা গল্প বয়স্ক মেয়ে নারী"}),
    C("রাজার সেনাপতি", "রূপকথা", {"outfit": "freedom-fighter", "ageGroup": "adult", "gender": "male", "hairStyle": "undercut", "beardStyle": "mustache", "faceShape": "square", "eyeStyle": "almond", "build": "athletic", "pattern": "dots", "skin": "deep", "color": "#b45309", "outfitColors": {"top": "#b45309", "bottom": "#632e05", "accent": "#ffffff"}, "expression": "determined", "tags": "রূপকথা গল্প প্রাপ্তবয়স্ক ছেলে পুরুষ"}),
    C("রানীর সখী", "রূপকথা", {"outfit": "princess", "ageGroup": "young", "gender": "female", "hairStyle": "long", "headwear": "flower", "headwearColor": "#cf619b", "faceShape": "long", "eyeStyle": "wide", "skin": "medium", "color": "#f472b6", "outfitColors": {"top": "#f472b6", "bottom": "#863f64", "accent": "#facc15"}, "accessoriesList": ["bouquet"], "expression": "gentle", "tags": "রূপকথা গল্প তরুণ মেয়ে নারী"}),
    C("ছোট্ট জাদুকর", "রূপকথা", {"outfit": "wizard", "ageGroup": "child", "gender": "male", "hairStyle": "side-part", "faceShape": "round", "eyeStyle": "round", "skin": "medium", "color": "#4c1d95", "outfitColors": {"top": "#4c1d95", "bottom": "#2a1052", "accent": "#ffffff"}, "expression": "excited", "tags": "রূপকথা গল্প শিশু ছেলে পুরুষ"}),
    C("মিষ্টি শাঁকচুন্নি", "রূপকথা ও ভূত", {"outfit": "sari", "ageGroup": "adult", "gender": "female", "kind": "petni", "hairStyle": "ponytail", "faceShape": "oval", "eyeStyle": "big", "skin": "light", "color": "#fdf2f8", "outfitColors": {"top": "#fdf2f8", "bottom": "#8b8588", "accent": "#facc15"}, "expression": "giggling", "tags": "রূপকথা ভূত গল্প প্রাপ্তবয়স্ক মেয়ে নারী শাড়ি"}),
    C("বাঁশবাগানের ভূত", "রূপকথা ও ভূত", {"outfit": "panjabi", "ageGroup": "adult", "gender": "male", "kind": "gecho-ghost", "hairStyle": "wavy", "beardStyle": "rounded", "faceShape": "heart", "eyeStyle": "almond", "skin": "warm", "color": "#dcfce7", "outfitColors": {"top": "#dcfce7", "bottom": "#798b7f", "accent": "#ffffff"}, "expression": "playful", "tags": "রূপকথা ভূত গল্প প্রাপ্তবয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("নদীর ভূত", "রূপকথা ও ভূত", {"outfit": "panjabi", "ageGroup": "adult", "gender": "male", "kind": "mecho-ghost", "hairStyle": "buzz", "faceShape": "square", "eyeStyle": "wide", "pattern": "border", "skin": "golden", "color": "#e0f2fe", "outfitColors": {"top": "#e0f2fe", "bottom": "#7b858c", "accent": "#facc15"}, "expression": "amazed", "tags": "রূপকথা ভূত গল্প প্রাপ্তবয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("পুরনো বাড়ির দাদু ভূত", "রূপকথা ও ভূত", {"outfit": "panjabi", "ageGroup": "old", "gender": "male", "kind": "bari-ghost", "hairStyle": "grey", "beardStyle": "full", "faceShape": "long", "eyeStyle": "round", "skin": "fair", "color": "#e2e8f0", "outfitColors": {"top": "#e2e8f0", "bottom": "#7c8084", "accent": "#ffffff"}, "expression": "sleepy", "tags": "রূপকথা ভূত গল্প বয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("ছোট্ট কঙ্কাল বন্ধু", "রূপকথা ও ভূত", {"outfit": "panjabi", "ageGroup": "child", "gender": "male", "kind": "kankal", "scale": 0.8, "hairStyle": "undercut", "faceShape": "round", "eyeStyle": "big", "skin": "tan", "color": "#f5f5f4", "outfitColors": {"top": "#f5f5f4", "bottom": "#878786", "accent": "#facc15"}, "expression": "playful", "tags": "রূপকথা ভূত গল্প শিশু ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("ব্রহ্মদৈত্য দাদা", "রূপকথা ও ভূত", {"outfit": "panjabi", "ageGroup": "old", "gender": "male", "kind": "brahmaditya", "hairStyle": "grey", "beardStyle": "short", "faceShape": "oval", "eyeStyle": "almond", "skin": "deep", "color": "#fef3c7", "outfitColors": {"top": "#fef3c7", "bottom": "#8c866d", "accent": "#ffffff"}, "expression": "proud", "tags": "রূপকথা ভূত গল্প বয়স্ক ছেলে পুরুষ পাঞ্জাবি টুপি"}),
    C("পুকুরপাড়ের পরী", "রূপকথা ও ভূত", {"outfit": "fairy", "ageGroup": "young", "gender": "female", "hairStyle": "long", "headwear": "flower", "headwearColor": "#9ec4d7", "faceShape": "heart", "eyeStyle": "wide", "skin": "medium", "color": "#bae6fd", "outfitColors": {"top": "#bae6fd", "bottom": "#667f8b", "accent": "#facc15"}, "expression": "dreamy", "tags": "রূপকথা ভূত গল্প তরুণ মেয়ে নারী"})
  ];

  /* ---------- script languages / dialects ---------- */
  var DIALECTS = [
    { id: 'sohoj-bangla', label: 'সহজ বাংলা' },
    { id: 'cholito', label: 'চলিত বাংলা' },
    { id: 'chattogram', label: 'চট্টগ্রামের ভাষা' },
    { id: 'noakhali', label: 'নোয়াখালীর ভাষা' },
    { id: 'barishal', label: 'বরিশালের ভাষা' },
    { id: 'sylhet', label: 'সিলেটের ভাষা' },
    { id: 'rangpur', label: 'রংপুরের ভাষা' },
    { id: 'mymensingh', label: 'ময়মনসিংহের ভাষা' },
    { id: 'khulna', label: 'খুলনার ভাষা' },
    { id: 'cumilla', label: 'কুমিল্লার ভাষা' },
    { id: 'tangail', label: 'টাঙ্গাইলের ভাষা' },
    { id: 'english', label: 'English (সাধারণ)' },
    { id: 'english-us', label: 'English US (American)' },
    { id: 'english-uk', label: 'English UK (British)' },
    { id: 'hindi', label: 'Hindi (हिन्दी)' },
    { id: 'urdu', label: 'Urdu (اردو)' }
  ];

  /* ---------- generated background music + SFX ----------
     Original procedural loops synthesized in the browser with WebAudio —
     no audio files, no third-party music. The UI says so honestly. */
  var BGM = [
    { id: 'none', label: '🎵 গান নেই' },
    { id: 'shanto-pad', label: 'শান্ত প্যাড (নিজস্ব তৈরি)', notes: [261.6, 329.6, 392, 523.3], tempo: 0.9, wave: 'sine', mood: 'pad' },
    { id: 'hasir-pluck', label: 'হাসির প্লাক (নিজস্ব তৈরি)', notes: [392, 440, 523.3, 587.3, 659.3, 587.3], tempo: 0.32, wave: 'triangle', mood: 'pluck' },
    { id: 'gramer-bashi', label: 'গ্রামের বাঁশি-ভাব (নিজস্ব তৈরি)', notes: [293.7, 349.2, 392, 440, 392, 349.2], tempo: 0.55, wave: 'sine', mood: 'flute' },
    { id: 'utsahi', label: 'উৎসাহী বিট (নিজস্ব তৈরি)', notes: [329.6, 392, 493.9, 659.3], tempo: 0.28, wave: 'square', mood: 'beat' },
    { id: 'rohosso', label: 'রহস্য (নিজস্ব তৈরি)', notes: [196, 233.1, 261.6, 233.1], tempo: 0.8, wave: 'sine', mood: 'dark' },
    { id: 'bachchader', label: 'বাচ্চাদের মজা (নিজস্ব তৈরি)', notes: [523.3, 587.3, 659.3, 784, 659.3, 587.3], tempo: 0.3, wave: 'triangle', mood: 'pluck' },
    { id: 'bhorer-alo', label: 'ভোরের আলো (নিজস্ব তৈরি)', notes: [349.2, 440, 523.3, 440], tempo: 0.7, wave: 'sine', mood: 'pad' }
  ];
  var SFX = [
    { id: '', label: 'শব্দ নেই' },
    { id: 'pop', label: 'পপ' },
    { id: 'ding', label: 'ডিং (সফল)' },
    { id: 'whoosh', label: 'হুশ (বাতাস)' },
    { id: 'boing', label: 'বয়িং (মজার লাফ)' },
    { id: 'bell', label: 'ঘণ্টা' },
    { id: 'drum', label: 'ঢোলের বাড়ি' }
  ];

  /* ---------- ready stories (original, written for this app) ----------
     Script format: [দৃশ্য: জায়গার বর্ণনা] starts a scene,
     [চরিত্র: নাম] সংলাপ is a dialogue line, plain lines are narration. */
  function cast() { return Array.prototype.slice.call(arguments); }
  var STORIES = [
    {
      id: 'story-cha-er-bil', title: 'চায়ের বিল কে দেবে?', cat: 'কমেডি', format: '9:16',
      style: 'deshi-family', dialect: 'cholito', length: 45,
      cast: cast(
        { name: 'রফিক', outfit: 'panjabi-topi', color: '#0d9488' },
        { name: 'করিম', outfit: 'shirt-pants', color: '#d97706' },
        { name: 'চা দোকানদার', outfit: 'shirt-pants', skinKey: 'warm', color: '#ea580c' }),
      script: [
        '[দৃশ্য: চায়ের দোকান, বিকেল]',
        'বিকেলের চায়ের আড্ডায় রফিক আর করিম দুই বন্ধু বসেছে।',
        '[চরিত্র: করিম] রফিক, আজ কিন্তু চায়ের বিল তুই দিবি। কাল আমি দিয়েছিলাম।',
        '[চরিত্র: রফিক] কাল? কাল তো তুই বললি পকেটে খুচরা নেই! বিল আমিই দিলাম।',
        '[দৃশ্য: চায়ের দোকান]',
        '[চরিত্র: করিম] তাহলে পরশু? পরশু নিশ্চয়ই আমি দিয়েছিলাম।',
        '[চরিত্র: রফিক] পরশু দোকানই বন্ধ ছিল, বৃষ্টি ছিল মনে নেই?',
        '[চরিত্র: চা দোকানদার] ভাইয়েরা, ঝগড়া থামান। হিসাবের খাতা আমার কাছেই আছে।',
        '[দৃশ্য: চায়ের দোকান, সন্ধ্যা]',
        '[চরিত্র: চা দোকানদার] গত সাত দিনে সাতবারই বিল দিয়েছেন... আমি নিজে! আপনারা দুজনেই ভুলে যান।',
        '[চরিত্র: রফিক] তাহলে আজ থেকে নিয়ম — যে আগে চা চাইবে, বিল তার!',
        '[চরিত্র: করিম] ঠিক আছে। মামা, দুই কাপ চা... ওরে, আমিই তো চাইলাম!',
        'হাসতে হাসতে দুই বন্ধু মিলে বিল ভাগ করে দিল। বন্ধুত্বে হিসাব নয়, মন বড়।'
      ].join('\n')
    },
    {
      id: 'story-tuntun-proshno', title: 'টুনটুনের এক প্রশ্ন', cat: 'পরিবার', format: '9:16',
      style: 'gram-bangla-2d', dialect: 'sohoj-bangla', length: 45,
      cast: cast(
        { name: 'টুনটুন', outfit: 'tshirt-pants', age: 'child', color: '#f59e0b' },
        { name: 'বাবা', outfit: 'panjabi-topi', color: '#0d9488' },
        { name: 'মা', outfit: 'hijab', color: '#db2777' }),
      script: [
        '[দৃশ্য: গ্রামের ঘরের ভেতর, সন্ধ্যা]',
        'সন্ধ্যায় পড়তে বসে টুনটুন হঠাৎ বাবাকে একটা প্রশ্ন করল।',
        '[চরিত্র: টুনটুন] বাবা, তুমি সারাদিন কাজ করো কেন?',
        '[চরিত্র: বাবা] তোমাদের খাবার, পড়াশোনা, সবকিছুর জন্য বাবা।',
        '[চরিত্র: টুনটুন] তাহলে মা সারাদিন কাজ করে কেন? মা তো বাইরে যায় না!',
        '[দৃশ্য: গ্রামের ঘরের ভেতর]',
        '[চরিত্র: বাবা] মায়ের কাজই সবচেয়ে বড়। রান্না, যত্ন, আমাদের সবার খেয়াল রাখা।',
        '[চরিত্র: মা] টুনটুন, বাবাও কিন্তু ঘরে এসে তোমাকে পড়ায়, বাজার করে।',
        '[চরিত্র: টুনটুন] বুঝেছি! দুজনেই কাজ করে, শুধু জায়গা আলাদা।',
        '[দৃশ্য: গ্রামের ঘরের ভেতর, রাত]',
        '[চরিত্র: টুনটুন] তাহলে আজ থেকে আমিও কাজ করব — নিজের বই নিজে গুছাব!',
        '[চরিত্র: মা] এই তো আমার সোনা ছেলে।',
        'সেদিন থেকে টুনটুন নিজের কাজ নিজেই করে। ছোট্ট প্রশ্ন, বড় শিক্ষা।'
      ].join('\n')
    },
    {
      id: 'story-lalu-goru', title: 'লালু গরু আর বুদ্ধিমান রাখাল', cat: 'গ্রাম', format: '16:9',
      style: 'gram-bangla-2d', dialect: 'sohoj-bangla', length: 60,
      cast: cast(
        { name: 'রাখাল সুমন', outfit: 'farmer', age: 'child', skinKey: 'warm', color: '#f8fafc' },
        { name: 'লালু', kind: 'cow', color: '#f8fafc', scale: 1.05 },
        { name: 'কৃষক কাকা', outfit: 'farmer', skinKey: 'warm', color: '#f1f5f9' }),
      script: [
        '[দৃশ্য: মাঠ, সকাল]',
        'সুমন প্রতিদিন লালু গরুকে মাঠে চরাতে নিয়ে যায়।',
        '[চরিত্র: রাখাল সুমন] লালু, আজ কিন্তু বেশি দূরে যাবি না। আকাশে মেঘ জমেছে।',
        '[দৃশ্য: মাঠ, বিকেল]',
        'বিকেলে হঠাৎ ঝড়ো হাওয়া উঠল। লালু ভয় পেয়ে দৌড় দিল নদীর দিকে!',
        '[চরিত্র: রাখাল সুমন] লালু, থাম! ওদিকে কাদা, পা আটকে যাবে!',
        '[দৃশ্য: নদীর পাড়]',
        'সুমন দৌড়ে গিয়ে লালুর দড়ি ধরল, কিন্তু কাদায় নিজেই পিছলে পড়ল।',
        '[চরিত্র: কৃষক কাকা] সুমন! দড়ি ছাড়িস না, আমি আসছি!',
        '[দৃশ্য: নদীর পাড়, সন্ধ্যা]',
        'দুজনে মিলে লালুকে টেনে তুলল। লালু কৃতজ্ঞ চোখে তাকিয়ে রইল।',
        '[চরিত্র: কৃষক কাকা] বিপদে মাথা ঠান্ডা রাখলেই উপায় মেলে, বুঝলি?',
        '[চরিত্র: রাখাল সুমন] বুঝেছি কাকা। ভয় পেলে চলবে না, বুদ্ধি খাটাতে হবে।'
      ].join('\n')
    },
    {
      id: 'story-mini-biral', title: 'মিনি বিড়ালের দুধের বাটি', cat: 'বাচ্চাদের', format: '9:16',
      style: 'kids', dialect: 'sohoj-bangla', length: 40,
      cast: cast(
        { name: 'মিম', outfit: 'frock', age: 'child', hair: 'long', color: '#ec4899' },
        { name: 'মিনি', kind: 'cat', color: '#f59e0b', scale: 0.8 },
        { name: 'মা', outfit: 'hijab', color: '#14b8a6' }),
      script: [
        '[দৃশ্য: বাড়ির উঠান, সকাল]',
        'মিম প্রতিদিন মিনি বিড়ালকে দুধের বাটি দেয়। আজ বাটি খালি!',
        '[চরিত্র: মিম] মিনি, তোর দুধ কে খেল? বাটি তো উল্টে পড়ে আছে!',
        '[দৃশ্য: বাড়ির উঠান]',
        'মিনি মিউ মিউ করে বেড়ার দিকে তাকাল। সেখানে লুকিয়ে আছে ছোট্ট একটা কুকুরছানা।',
        '[চরিত্র: মিম] ওমা! তুই নিজের দুধ ভাগ করে দিয়েছিস?',
        '[চরিত্র: মা] দেখলে মিম? পশুরাও ভাগ করে খেতে জানে।',
        '[দৃশ্য: বাড়ির উঠান, বিকেল]',
        '[চরিত্র: মিম] তাহলে আজ থেকে দুটো বাটি — একটা মিনির, একটা টমির!',
        'মিম দুটো বাটিতে দুধ দিল। মিনি আর টমি পাশাপাশি বসে খেল।',
        '[চরিত্র: মা] ভাগ করে খাওয়ার আনন্দই আলাদা।'
      ].join('\n')
    },
    {
      id: 'story-school-deri', title: 'স্কুলে দেরি কেন হলো?', cat: 'শিক্ষামূলক', format: '9:16',
      style: 'flat-explainer', dialect: 'sohoj-bangla', length: 45,
      cast: cast(
        { name: 'আরিফ', outfit: 'school-uniform', age: 'child', color: '#f8fafc' },
        { name: 'শিক্ষক', outfit: 'shirt-pants', glasses: true, color: '#7c3aed' },
        { name: 'বুড়ি মা', outfit: 'sari', age: 'elder', hair: 'grey', glasses: true, color: '#e2e8f0' }),
      script: [
        '[দৃশ্য: স্কুল, সকাল]',
        'আরিফ আজ স্কুলে দশ মিনিট দেরি করে এলো।',
        '[চরিত্র: শিক্ষক] আরিফ, আজ আবার দেরি? কারণটা বলো তো।',
        '[চরিত্র: আরিফ] স্যার, রাস্তায় এক বুড়ি মা ভারী বাজারের ব্যাগ নিয়ে দাঁড়িয়ে ছিলেন।',
        '[দৃশ্য: শহরের রাস্তা, সকাল]',
        '[চরিত্র: বুড়ি মা] বাবা, ব্যাগটা একটু বাড়ি পর্যন্ত এগিয়ে দেবে?',
        '[চরিত্র: আরিফ] অবশ্যই দাদি, দিন আমার হাতে।',
        '[দৃশ্য: স্কুল]',
        '[চরিত্র: শিক্ষক] খুব ভালো কাজ করেছ। তবে কাল থেকে একটু আগে বের হবে, যাতে দুটোই হয়।',
        '[চরিত্র: আরিফ] ঠিক আছে স্যার! সময়মতো বের হলে সাহায্যও করা যায়, দেরিও হয় না।',
        'সেদিন শিক্ষক সবার সামনে আরিফের প্রশংসা করলেন।'
      ].join('\n')
    },
    {
      id: 'story-raja-buddhi', title: 'রাজা আর বুড়ো কৃষকের বুদ্ধি', cat: 'রূপকথা', format: '16:9',
      style: 'rupkotha', dialect: 'cholito', length: 60,
      cast: cast(
        { name: 'রাজা', outfit: 'panjabi', beard: true, color: '#b91c1c' },
        { name: 'বুড়ো কৃষক', outfit: 'farmer', age: 'elder', hair: 'grey', beard: true, color: '#f1f5f9' },
        { name: 'মন্ত্রী', outfit: 'panjabi', glasses: true, color: '#7c3aed' }),
      script: [
        '[দৃশ্য: রাজপ্রাসাদ, দিন]',
        'এক রাজা ঘোষণা দিলেন — যে সবচেয়ে বড় সত্য কথা বলবে, সে পাবে সোনার মোহর।',
        '[চরিত্র: মন্ত্রী] মহারাজ, সারা রাজ্য থেকে লোক এসেছে।',
        '[চরিত্র: রাজা] বলো তো, সবচেয়ে বড় সত্য কী?',
        '[দৃশ্য: রাজপ্রাসাদ]',
        'একজন বলল ধনই সত্য, আরেকজন বলল ক্ষমতাই সত্য। রাজা খুশি হলেন না।',
        '[চরিত্র: বুড়ো কৃষক] মহারাজ, সবচেয়ে বড় সত্য হলো — পেটের ক্ষুধা রাজাকেও ছাড়ে না।',
        '[চরিত্র: রাজা] কীভাবে বুঝলে?',
        '[চরিত্র: বুড়ো কৃষক] কারণ সোনার মোহর খাওয়া যায় না, কিন্তু এক মুঠো চাল বাঁচায় প্রাণ।',
        '[দৃশ্য: রাজপ্রাসাদ, সন্ধ্যা]',
        '[চরিত্র: রাজা] তুমিই জিতলে। আজ থেকে রাজ্যের গোলা সবার জন্য খোলা থাকবে।',
        'সেদিন থেকে রাজ্যে কেউ না খেয়ে রইল না।'
      ].join('\n')
    },
    {
      id: 'story-mosjid-poth', title: 'মসজিদের পথে ছোট্ট রাফি', cat: 'অনুপ্রেরণা', format: '9:16',
      style: 'deshi-family', dialect: 'sohoj-bangla', length: 45,
      cast: cast(
        { name: 'রাফি', outfit: 'panjabi-topi', age: 'child', color: '#ffffff' },
        { name: 'দাদা', outfit: 'panjabi-topi', age: 'elder', hair: 'grey', beard: true, color: '#f1f5f9' },
        { name: 'ইমাম সাহেব', outfit: 'panjabi-topi', beard: true, color: '#f8fafc' }),
      script: [
        '[দৃশ্য: বাড়ির উঠান, ভোর]',
        'ভোরে দাদা মসজিদে যাওয়ার জন্য তৈরি হচ্ছেন। রাফিও উঠে পড়েছে।',
        '[চরিত্র: রাফি] দাদা, আমিও যাব তোমার সাথে!',
        '[চরিত্র: দাদা] চলো দাদুভাই, তবে পথে একটা কাজ আছে।',
        '[দৃশ্য: গ্রামের পথ, ভোর]',
        'পথে একটা বড় পাথর পড়ে ছিল। দাদা থামলেন।',
        '[চরিত্র: দাদা] এই পাথরে কেউ হোঁচট খেতে পারে। সরিয়ে দিই চলো।',
        '[চরিত্র: রাফি] আমি ধরছি দাদা, তুমি ঠেলো!',
        '[দৃশ্য: মসজিদের সামনে, সকাল]',
        '[চরিত্র: ইমাম সাহেব] রাফি, আজ তুমি শুধু নামাজেই আসোনি, পথও পরিষ্কার করেছ।',
        '[চরিত্র: রাফি] দাদা শিখিয়েছেন — ভালো কাজ ছোট হলেও বড়।',
        'রাফির মুখে হাসি। ভালো অভ্যাস ছোটবেলা থেকেই গড়ে ওঠে।'
      ].join('\n')
    },
    {
      id: 'story-english-bazar', title: 'At the Market — English শিখি', cat: 'English শেখা', format: '9:16',
      style: 'flat-explainer', dialect: 'english', length: 45,
      cast: cast(
        { name: 'Sam', outfit: 'school-uniform', age: 'child', color: '#f8fafc' },
        { name: 'Teacher Emma', outfit: 'salwar-kameez', hair: 'long', skinKey: 'light', color: '#2563eb' },
        { name: 'দোকানদার', outfit: 'panjabi', color: '#d97706' }),
      script: [
        '[দৃশ্য: বাজার, সকাল]',
        'Sam goes to the market with Teacher Emma to learn English words.',
        '[চরিত্র: Teacher Emma] Sam, look! This is a market. Say: market.',
        '[চরিত্র: Sam] Market! And those are mangoes, right?',
        '[দৃশ্য: বাজার]',
        '[চরিত্র: Teacher Emma] Yes! How much are the mangoes? Ask the shopkeeper.',
        '[চরিত্র: Sam] Excuse me, how much are the mangoes?',
        '[চরিত্র: দোকানদার] One hundred taka per kilo, young man!',
        '[দৃশ্য: বাজার, দুপুর]',
        '[চরিত্র: Sam] Thank you! I learned three words today: market, mango, thank you.',
        '[চরিত্র: Teacher Emma] Great job, Sam! Practice every day and English will be easy.'
      ].join('\n')
    },
    {
      id: 'story-brishti-chata', title: 'এক ছাতায় তিনজন', cat: 'কমেডি', format: '9:16',
      style: 'gram-bangla-2d', dialect: 'cholito', length: 40,
      cast: cast(
        { name: 'রফিক', outfit: 'panjabi-topi', color: '#0d9488' },
        { name: 'শিউলি', outfit: 'hijab', color: '#db2777' },
        { name: 'টুনটুন', outfit: 'tshirt-pants', age: 'child', color: '#f59e0b' }),
      script: [
        '[দৃশ্য: শহরের রাস্তা, বিকেল]',
        'বাজার থেকে ফেরার পথে হঠাৎ ঝুম বৃষ্টি নামল। ছাতা মাত্র একটা!',
        '[চরিত্র: রফিক] শিউলি, তুমি আর টুনটুন ছাতার নিচে থাকো, আমি ভিজি।',
        '[চরিত্র: শিউলি] না না, তিনজনেই ধরব। একটু চেপে দাঁড়াও।',
        '[দৃশ্য: শহরের রাস্তা]',
        '[চরিত্র: টুনটুন] বাবা, তোমার এক কাঁধ ভিজছে, মায়ের এক কাঁধ ভিজছে, আমি মাঝখানে শুকনো!',
        '[চরিত্র: রফিক] তাহলে ছাতাটা তোর দিকেই বেশি যাচ্ছে বুঝি?',
        '[চরিত্র: শিউলি] হাসি থামাও, সামনে কাদা! লাফ দাও সবাই একসাথে!',
        '[দৃশ্য: বাড়ির উঠান, সন্ধ্যা]',
        'তিনজন লাফ দিয়ে কাদা পার হলো, কিন্তু ছাতা উল্টে গেল হাওয়ায়!',
        '[চরিত্র: টুনটুন] আজকের বৃষ্টি সবচেয়ে মজার ছিল!',
        'ভিজে গেলেও পরিবারের হাসি শুকনোই রইল।'
      ].join('\n')
    },
    {
      id: 'story-nodi-mach', title: 'নদীর মাছ আর ধৈর্য', cat: 'অনুপ্রেরণা', format: '16:9',
      style: 'cinematic', dialect: 'sohoj-bangla', length: 55,
      cast: cast(
        { name: 'মাঝি', outfit: 'farmer', skinKey: 'warm', beard: true, color: '#f1f5f9' },
        { name: 'ছেলে নাঈম', outfit: 'tshirt-pants', age: 'child', color: '#0ea5e9' }),
      script: [
        '[দৃশ্য: নদীর পাড়, ভোর]',
        'নাঈম বাবার সাথে প্রথমবার মাছ ধরতে এসেছে।',
        '[চরিত্র: ছেলে নাঈম] বাবা, দশ মিনিট হয়ে গেল, মাছ আসছে না কেন?',
        '[চরিত্র: মাঝি] মাছ ধরায় ধৈর্যই আসল বাবা। নদী তাড়াহুড়ো পছন্দ করে না।',
        '[দৃশ্য: নদীর পাড়, সকাল]',
        '[চরিত্র: ছেলে নাঈম] আমি হাল ছেড়ে দিলাম! বাড়ি যাই।',
        '[চরিত্র: মাঝি] আর পাঁচ মিনিট বসো। দেখো কী হয়।',
        '[দৃশ্য: নদীর পাড়]',
        'হঠাৎ বঁড়শিতে টান! বড় একটা রুই মাছ উঠল।',
        '[চরিত্র: ছেলে নাঈম] বাবা! পেয়েছি! সত্যিই ধৈর্য ধরলে ফল মেলে!',
        '[চরিত্র: মাঝি] জীবনেও তাই বাবা। পড়াশোনা, কাজ — সবখানেই ধৈর্য লাগে।'
      ].join('\n')
    },
    {
      id: 'story-biggan-gach', title: 'বিজ্ঞানী আপা আর গাছের রহস্য', cat: 'শিক্ষামূলক', format: '16:9',
      style: 'flat-explainer', dialect: 'sohoj-bangla', length: 55,
      cast: cast(
        { name: 'বিজ্ঞানী আপা', outfit: 'doctor-coat', hair: 'bun', glasses: true, color: '#0ea5e9' },
        { name: 'ফাতিমা', outfit: 'hijab', age: 'child', color: '#1e3a5f' },
        { name: 'আরিফ', outfit: 'school-uniform', age: 'child', color: '#f8fafc' }),
      script: [
        '[দৃশ্য: বিজ্ঞান ল্যাব, দিন]',
        'স্কুলের বিজ্ঞান মেলায় ফাতিমা আর আরিফ এসেছে বিজ্ঞানী আপার কাছে।',
        '[চরিত্র: ফাতিমা] আপা, গাছ কীভাবে খাবার বানায়?',
        '[চরিত্র: বিজ্ঞানী আপা] গাছ সূর্যের আলো, পানি আর বাতাস দিয়ে নিজের খাবার বানায়। একে বলে সালোকসংশ্লেষণ।',
        '[দৃশ্য: মাঠ, দিন]',
        '[চরিত্র: আরিফ] তাহলে গাছ আমাদের অক্সিজেনও দেয়?',
        '[চরিত্র: বিজ্ঞানী আপা] ঠিক! তাই গাছ লাগানো মানে নিজেদের বাঁচানো।',
        '[চরিত্র: ফাতিমা] আমরা স্কুলে দশটা গাছ লাগাব!',
        '[দৃশ্য: স্কুল, বিকেল]',
        'সবাই মিলে স্কুলের মাঠে চারা লাগাল।',
        '[চরিত্র: আরিফ] এই গাছ বড় হলে আমরা ছায়ায় বসে পড়ব!',
        'বিজ্ঞান শুধু বইয়ে নয়, জীবনেও কাজে লাগে।'
      ].join('\n')
    },
    {
      id: 'story-rater-shobdo', title: 'রাতের অদ্ভুত শব্দ', cat: 'ভৌতিক-মজা', format: '9:16',
      style: 'horror', dialect: 'cholito', length: 45,
      cast: cast(
        { name: 'টুনটুন', outfit: 'tshirt-pants', age: 'child', color: '#f59e0b' },
        { name: 'বাবা', outfit: 'panjabi-topi', color: '#0d9488' },
        { name: 'মিনি', kind: 'cat', color: '#1f2937', scale: 0.8 }),
      script: [
        '[দৃশ্য: রাতের গ্রাম, রাত]',
        'রাতে টুনটুনের ঘুম ভাঙল অদ্ভুত শব্দে — খট খট খট!',
        '[চরিত্র: টুনটুন] বাবা! বাইরে কে যেন হাঁটছে! ভূত নাকি?',
        '[চরিত্র: বাবা] ভয় পেয়ো না, টর্চ নিয়ে দেখি চলো।',
        '[দৃশ্য: বাড়ির উঠান, রাত]',
        'উঠানে গিয়ে দেখা গেল — মিনি বিড়াল টিনের চালের ওপর দিয়ে হাঁটছে!',
        '[চরিত্র: টুনটুন] মিনি! তুই আমাকে ভয় পাইয়ে দিলি!',
        '[চরিত্র: বাবা] দেখলে? বেশিরভাগ ভয়ের পেছনে থাকে ছোট্ট একটা কারণ।',
        '[দৃশ্য: গ্রামের ঘরের ভেতর, রাত]',
        '[চরিত্র: টুনটুন] এবার থেকে শব্দ শুনলে আগে দেখব, তারপর ভয় পাব!',
        'টুনটুন হাসতে হাসতে ঘুমিয়ে পড়ল।'
      ].join('\n')
    },
    {
      id: 'story-dokan-hisab', title: 'দোকানদারের সততা', cat: 'অনুপ্রেরণা', format: '9:16',
      style: 'deshi-family', dialect: 'sohoj-bangla', length: 45,
      cast: cast(
        { name: 'দোকানদার', outfit: 'panjabi', beard: true, color: '#d97706' },
        { name: 'খালা', outfit: 'sari', hair: 'bun', color: '#b45309' },
        { name: 'টুনটুন', outfit: 'tshirt-pants', age: 'child', color: '#f59e0b' }),
      script: [
        '[দৃশ্য: বাজার, সকাল]',
        'খালা দোকান থেকে চাল কিনে বাড়ি গেলেন। কিছুক্ষণ পর দোকানদার ছুটে এলেন।',
        '[চরিত্র: দোকানদার] খালা! আপনি পাঁচশ টাকার নোট দিয়ে গেছেন, ফেরত নিতে ভুলে গেছেন!',
        '[চরিত্র: খালা] ওমা, সত্যিই তো! তুমি না এলে আমি টেরই পেতাম না।',
        '[দৃশ্য: বাড়ির উঠান]',
        '[চরিত্র: টুনটুন] চাচা, আপনি টাকাটা রেখে দিলেই পারতেন!',
        '[চরিত্র: দোকানদার] বাবা, অন্যের টাকা রাখলে মন শান্তি পায় না। সততাই আমার পুঁজি।',
        '[দৃশ্য: বাজার, বিকেল]',
        'সেদিন থেকে এলাকার সবাই ওই দোকানেই কেনাকাটা করে।',
        '[চরিত্র: খালা] সৎ মানুষের দোকানে ভিড় এমনিতেই বাড়ে।',
        'সততা কখনো লোকসান নয় — এটাই সবচেয়ে বড় লাভ।'
      ].join('\n')
    }
  ];

  /* Phase 36: honest counts computed from the real data */
  var COUNTS = (function () {
    var byCategory = {};
    CATEGORIES.forEach(function (c) { byCategory[c] = 0; });
    CHARACTERS.forEach(function (c) {
      byCategory[c.cat] = (byCategory[c.cat] || 0) + 1;
    });
    return {
      characters: CHARACTERS.length,
      categories: CATEGORIES.length,
      byCategory: byCategory,
      humans: CHARACTERS.filter(function (c) { return c.kind === 'human'; }).length,
      animals: CHARACTERS.filter(function (c) {
        return ['cat', 'dog', 'bird', 'cow', 'goat', 'fish', 'shiyal', 'singho',
          'khorgosh', 'banr', 'kochchop', 'kumir', 'valluk', 'idur', 'bagh',
          'kak', 'hati', 'panda', 'owl', 'duck', 'frog', 'dragon', 'alien']
          .indexOf(c.kind) >= 0;
      }).length,
      ghosts: CHARACTERS.filter(function (c) {
        return ['petni', 'mecho-ghost', 'pukur-ghost', 'gecho-ghost', 'bari-ghost',
          'bachcha-ghost', 'shoshan-ghost', 'kankal', 'brahmaditya', 'ghost']
          .indexOf(c.kind) >= 0;
      }).length,
      stories: STORIES.length
    };
  })();

  global.CS2Data = {
    CATEGORIES: CATEGORIES,
    CHARACTERS: CHARACTERS,
    COUNTS: COUNTS,
    DIALECTS: DIALECTS,
    BGM: BGM,
    SFX: SFX,
    STORIES: STORIES
  };
})(window);
