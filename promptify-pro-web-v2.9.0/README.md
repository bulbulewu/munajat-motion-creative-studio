# Promptify Pro — Web App v2.9.0

Converted from the Chrome extension `PromptifyPro_v2.7.1.zip` — same engine, no install needed. Open in any modern browser (Chrome / Edge / Firefox / Brave).

## চালানো (How to run)

**সবচেয়ে সহজ — ডাবল ক্লিক:**
`index.html` ফাইলে ডাবল ক্লিক করুন। ছবি/ভিডিও ড্র্যাগ, Ctrl+V, Browse, Generate — সব চলবে।

**আরও ভালো — লোকাল সার্ভার (clipboard / paste পুরোপুরি কাজের জন্য):**
```bash
cd promptify-pro-web
python3 -m http.server 8000
```
তারপর ব্রাউজারে যান: `http://localhost:8000`

**অনলাইনে রাখতে চাইলে:** এই ফোল্ডারটাই GitHub Pages / Netlify / Render Static Site-এ আপলোড করুন — কোনো build step নেই, কোনো সার্ভার লাগে না।

## ব্যবহার (How to use)

1. নিচে **🔑 Gemini API Key** প্যানেল খুলে আপনার ফ্রি key দিন → **TEST KEY** → **SAVE KEY**। Key শুধু আপনার এই ব্রাউজারে থাকে (localStorage), আর কোথাও পাঠানো হয় না — শুধু Google Gemini API-তে যায়, আগের extension-এর মতোই।
   ফ্রি key: https://aistudio.google.com/app/apikey
2. **IMAGE PROMPT** বা **VIDEO PROMPT** বেছে নিন।
3. ছবি/ভিডিও দিন — ড্র্যাগ করুন, Ctrl+V চাপুন, **BROWSE** করুন, **PASTE MEDIA** চাপুন, অথবা লিংক বক্সে ছবি/ভিডিওর লিংক দিয়ে **LOAD LINK** চাপুন।
4. **GENERATE** চাপার আগে **Output format** বেছে নিন — **TEXT** (আগের মতো), **HTML** বা **JSON**।
5. **GENERATE** চাপুন → prompt আসবে → **COPY** করুন, বা **DOWNLOAD** চাপুন (`.txt` / `.html` / `.json` ফাইল নামবে)।

## Output format — TEXT / HTML / JSON (v2.9.0, নতুন)

একই ছবি/ভিডিও থেকে, আপনার বেছে নেওয়া ফরম্যাটে prompt পাবেন — prompt-টা একই, শুধু সাজানো আলাদা, আর format বদলালে Gemini-কে আবার ডাকা হয় না:

- **TEXT** — আগের মতোই plain prompt, যেমন ছিল ঠিক তেমন।
- **HTML** — পুরো HTML document: সুন্দর করে সাজানো prompt + Parameters + Details (model, source file, aspect ratio, duration, camera, motion) — DOWNLOAD করলে ব্রাউজারে খুলে দেখা যায়।
- **JSON** — structured JSON: `type` (`motion_video_prompt` / `image_prompt`), `prompt`, `full_prompt`, `parameters` (`aspect_ratio`, `motion`, `fps`, `negative_prompt`), `model`, `source_file`, `duration_seconds`, `camera_motion`, `generated_at` — অন্য টুল / স্ক্রিপ্টে ব্যবহারের জন্য।

Motion video prompt-এর ক্ষেত্রেও একই — VIDEO PROMPT মোডে ভিডিও দিলে HTML/JSON-এ motion, camera আর duration-সহ আসবে।

লিংক দিয়ে খোলা যায়: `index.html?media=https://example.com/pic.jpg&mode=image`

## Extension থেকে কী বদলেছে (What changed)

| Extension-এ ছিল | Web App-এ |
|---|---|
| `chrome.storage.local` | `localStorage` (এই ব্রাউজারে key থাকে) |
| Background service worker (`background.js`) দিয়ে লিংক আনা | সরাসরি পেজ থেকেই আনা (`fetchMediaDirect`) — এক ধাপ কম, তাই একটু দ্রুত |
| Right-click → “Open with Promptify Pro” | লিংক বক্স + **LOAD LINK** বোতাম, অথবা `?media=` লিংক |
| Side panel (সরু) | পুরো ব্রাউজার পেজ — বড় preview, বড় prompt বক্স |

## Performance — কিছু কমেনি (Nothing lost)

- **Gemini logic হুবহু একই:** model খোঁজা (v1beta → v1), flash/pro অগ্রাধিকার, `generateContent` কল, forensic image/video prompt, watermark/grid শব্দ ছাঁটা, `--ar / --motion / --no watermark` ফরম্যাট — সব আগের মতো।
- **Video analysis হুবহু একই:** ৪টি ফ্রেম (12%, 38%, 65%, 88%), সর্বোচ্চ 1280px, JPEG 0.90, pixel-diff দিয়ে camera motion বোঝা, 10 সেকেন্ড timeout।
- **সব কাজ আপনার ব্রাউজারেই হয়**, কোনো মাঝখানের সার্ভার নেই — extension-এর মতোই।

## Blocked লিংকও চলে — Proxy (v2.9.0)

Extension-এর `<all_urls>` permission থাকায় সেটা প্রায় যেকোনো সাইটের ছবি/ভিডিও সরাসরি আনতে পারত। **Web page সরাসরি পারে না** — ব্রাউজারের CORS নিয়ম আটকায়। কিন্তু সার্ভারের fetch-এ CORS নেই, তাই অ্যাপ এখন এভাবে চলে:

**Direct → আপনার নিজের `/proxy` → আপনার বেছে নেওয়া proxy**

Direct fail করলেই শুধু পরের ধাপ চেষ্টা করে। `server.js` দিয়ে চালালে (PC-তে `node server.js`, বা Render ফ্রি deploy-তে `render.yaml` সহ) `/proxy` এমনিতেই কাজ করে — অ্যাপে কিছু সেট করতে হয় না। Static hosting (GitHub Pages) হলে `proxy-worker.js` দিয়ে ফ্রি Cloudflare Worker বানান, আর শুধু টেস্টের জন্য অ্যাপের Proxy settings-এ Free public proxy (AllOrigins) আছে। পুরো ধাপ: **`DEPLOY-PROXY.md`** দেখুন।

সতর্কতা: public proxy আপনার লিংকটা দেখে আর বড় ভিডিওতে fail করতে পারে — নিয়মিত কাজে নিজের proxy (A বা B) ব্যবহার করুন।

## ফাইল

- `index.html` — অ্যাপের পেজ (আগের `popup.html`)
- `app.js` — পুরো লজিক (আগের `popup.js` + `background.js`-এর fetch অংশ)
- `styles.css` — ডিজাইন (আগের `popup.css`, বড় স্ক্রিনের জন্য)
- `server.js` + `package.json` + `render.yaml` — নিজের সার্ভার + `/proxy` (Node, কোনো dependency নেই; Render ফ্রি deploy)
- `proxy-worker.js` — Cloudflare Worker proxy (static hosting-এর জন্য, ফ্রি)
- `DEPLOY-PROXY.md` — proxy সেটআপের ধাপ (বাংলা)
- `avatar.png`, `icon*.png` — লোগো/আইকন, আগের মতোই

Tested (v2.9.0): JS syntax OK, 40/40 logic tests passed (আগের 26 + output format 14: TEXT unchanged, HTML escape + full document, JSON parse + fields, format tabs save/activate, download guard), local server (`server.js`)-এ সব ফাইল 200 OK। Live Gemini generation এখনো Bulbul-এর নিজের key দিয়ে টেস্ট বাকি।
