# Munajat Motion Creative Studio — ওয়েব ভার্সন ডেপ্লয় গাইড

এই ফোল্ডারটি **শুধু ব্রাউজারে চলা Creative Studio ওয়েব অ্যাপ**। এটি পুরো ডেস্কটপ অ্যাপ নয় — নিচে কী চলবে আর কী চলবে না, সেটা পরিষ্কার করে দেওয়া আছে।

## এই ফোল্ডারে যা আছে

- `index.html` + `motion_creator_2.js` / `motion_creator_2.css` — Motion Creator (ব্রাউজার মোশন স্টুডিও)
- `promptify-pro-web-v2.9.0/` — Promptify Pro ওয়েব অ্যাপ
- `vercel.json`, `netlify.toml`, `package.json` — ফ্রি হোস্টিং সেটিংস
- `web_launcher.py`, `run_web_desktop.bat` — নিজের PC-তে (Windows) লোকালভাবে চালানোর জন্য, ডেপ্লয়ের জন্য দরকার নেই

## Vercel-এ ডেপ্লয় (ফ্রি, ড্র্যাগ-ড্রপ)

1. [vercel.com](https://vercel.com)-এ গিয়ে লগইন করুন (GitHub/Google দিয়ে ফ্রি অ্যাকাউন্ট)।
2. Dashboard → **Add New → Project** → **Deploy** ট্যাব/অপশন থেকে এই `web-deploy` ফোল্ডারটি ড্র্যাগ করে ছাড়ুন (অথবা "Import" না করে সরাসরি ফোল্ডারটি আপলোড করুন)।
3. Root Directory হিসেবে এই ফোল্ডারটিই থাকবে — কিছু বদলাতে হবে না। Build Command / Output Directory ফাঁকা রাখুন (এটি স্ট্যাটিক সাইট)।
4. **Deploy** চাপুন। ১ মিনিটের মধ্যে একটি লিংক পাবেন, যেমন `https://munajat-motion-creative-studio.vercel.app` — এই লিংকটি বন্ধুকে পাঠালেই হবে।

## Netlify Drop-এ ডেপ্লয় (ফ্রি, সবচেয়ে সহজ)

1. [app.netlify.com/drop](https://app.netlify.com/drop)-এ যান (লগইন লাগতে পারে, ফ্রি)।
2. এই `web-deploy` ফোল্ডারটি পেজের ওপর ড্র্যাগ করে ছাড়ুন।
3. কয়েক সেকেন্ডের মধ্যে একটি লিংক পাবেন, যেমন `https://random-name.netlify.app` — এটাই শেয়ার করার লিংক।

## ওয়েব লিংকে যা চলবে ✅

- **Motion Creator** — ব্রাউজারে মোশন/অ্যানিমেশন তৈরি (Canvas রেন্ডার)
- **Promptify Pro** — প্রম্পট তৈরি ও সাজানো
- **Master Prompt Hub** — মাস্টার প্রম্পট লাইব্রেরি

## ওয়েব লিংকে যা চলবে না ❌ (এগুলোর জন্য Windows PC অ্যাপ লাগবে)

- **NVENC রেন্ডার** (RTX GPU দিয়ে দ্রুত ভিডিও এক্সপোর্ট) — PC অ্যাপ ছাড়া হবে না
- **4K আপস্কেলার** — PC-তে চলে (পোর্ট 8765)
- **স্টক ইঞ্জিন** (স্টক ফুটেজ/অ্যাসেট সার্ভার) — PC অ্যাপের অংশ
- **KothaShilpi ভয়েস সার্ভার** (ভয়েসওভার) — PC-তে চলে (পোর্ট 3000)
- Promptify-র AI প্রক্সি (proxy-worker/server) — স্ট্যাটিক হোস্টিংয়ে চলবে না; আলাদা সার্ভার ডেপ্লয় লাগবে (বিস্তারিত: `promptify-pro-web-v2.9.0/DEPLOY-PROXY.md`)
- **AI Video Maker / Scheduler / Drive সেটআপ** — এগুলোর লিংক ডেস্কটপ সার্ভারের দিকে যায় (`localhost:8030`); ওয়েব লিংক থেকে খুলতে PC-তে অ্যাপ চালু থাকতে হবে, নাহলে খুলবে না

## সত্যি কথা

এই লিংকটি **ব্রাউজার-অনলি Creative Studio** — বন্ধু এতে মোশন বানাতে ও প্রম্পট সাজাতে পারবে, কিন্তু ফুল ভিডিও রেন্ডার, 4K আপস্কেল বা ভয়েসওভারের জন্য পুরো ডেস্কটপ অ্যাপ (Windows) লাগবে। কোনো লগইন, পেমেন্ট বা API Key ছাড়াই লিংকটি খুলবে।

## প্রতি ফেজে ডেস্কটপ সিঙ্ক চেকলিস্ট (Phase 22 থেকে)

ওয়েব রিপো (`munajat-web-v2`) থেকে ডেস্কটপ ট্রি (`~/workspace/munajat-final-v1/app/web/`) — প্রতি ফেজে এই ৩ ফাইল byte-identical কপি করতে হয়:

- `ai-video-maker/ai-video-maker.html`
- `js/tts.js`
- `version.json` ← **প্রতি ফেজে কপি করতে হয়** — Phase 17-এ ডেস্কটপ কপি আটকে গিয়েছিল, ওয়েব তখন Phase 21-এ ছিল। `sync-from-web.sh` শুধু Android-এর জন্য, `version.json` সেখানে নেই — ডেস্কটপ কপি হাতে কপি করুন।

তারপর: একই file ID-তে Drive update in place + মোবাইল `sync-from-web.sh` + `cap sync` (APK নয়)।
