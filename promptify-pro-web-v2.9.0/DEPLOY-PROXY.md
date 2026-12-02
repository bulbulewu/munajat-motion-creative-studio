# Blocked লিংক চালানো — Proxy সেটআপ (v2.9.0)

## কেন proxy লাগে

ব্রাউজারের CORS নিয়ম শুধু ব্রাউজারে চলে। Extension-এর `<all_urls>` permission থাকায় সেটা নিয়মটা এড়াতে পারত। Web page পারে না — তাই লিংকটা **সার্ভার দিয়ে আনতে হয়**, সার্ভারের fetch-এ CORS নেই। অ্যাপ এখন এভাবেই চলে:

**Direct → আপনার নিজের `/proxy` → আপনার বেছে নেওয়া proxy**

Direct fail করলেই শুধু পরের ধাপ চেষ্টা করে। স্বাভাবিক লিংক আগের মতোই direct, দ্রুত আর private থাকে।

## অপশন A — সবচেয়ে ভালো: নিজের সার্ভার (Render, ফ্রি)

অ্যাপটা `server.js` দিয়ে চালালে `/proxy` এমনিতেই কাজ করে, অ্যাপে কিছু সেট করতে হয় না।

**PC-তে টেস্ট:**
```bash
node server.js
```
তারপর http://localhost:8000 খুলুন। Blocked লিংক দিলেই চলবে।

**অনলাইনে (Render ফ্রি):**
1. এই ফোল্ডারটা GitHub-এ push করুন
2. Render → New Web Service → repo বেছে নিন (বা `render.yaml` দিয়ে Blueprint)
3. Start command: `node server.js` — এটাই `render.yaml`-এ দেওয়া আছে
4. Deploy শেষে যে লিংক দেবে, সেটাই আপনার অ্যাপ — proxy-সহ

## অপশন B — Static hosting (GitHub Pages / Netlify) হলে: Cloudflare Worker (ফ্রি)

1. workers.cloudflare.com → Sign up / Sign in (ফ্রি)
2. **Create Worker** → নাম দিন, যেমন `promptify-proxy`
3. `proxy-worker.js` ফাইলের পুরো কোড paste করুন → **Deploy**
4. Worker URL কপি করুন, যেমন `https://promptify-proxy.yourname.workers.dev`
5. অ্যাপে: **🌐 Blocked link? Proxy settings** → **My own proxy** → URL paste করুন

ফ্রি সীমা: দিনে ১,০০,০০০ request — এই অ্যাপের জন্য অনেক বেশি।

**নিরাপত্তা (ঐচ্ছিক):** Worker dashboard-এ `PROXY_SECRET` variable সেট করলে শুধু আপনার key দিয়ে চলবে। তখন অ্যাপের proxy বক্সে পুরো URL এভাবে দিন: `https://<worker>/?url=` এর বদলে `https://<worker>/?key=YOURSECRET&url=` — অ্যাপ `url=` যেখানে আছে সেখানেই লিংক বসায়।

## অপশন C — শুধু টেস্টের জন্য: ফ্রি public proxy

অ্যাপে: **Proxy settings → Free public proxy (AllOrigins)** বেছে নিন, deploy কিছু লাগে না।

তবে মনে রাখবেন: public proxy আপনার লোড করা লিংকটা দেখে, direct-এর চেয়ে ধীর, আর বড় ভিডিওতে মাঝে মাঝে fail করে। নিয়মিত কাজের জন্য A বা B ব্যবহার করুন।

## যা বদলায়নি

- Gemini key, prompt logic, video frame analysis — সব আগের মতো, ব্রাউজারেই হয়
- Proxy শুধু মিডিয়া ফাইলটা আনতে সাহায্য করে; আপনার key কখনো proxy দিয়ে যায় না, শুধু Google Gemini-তে যায়
- ফাইল ড্র্যাগ / Ctrl+V / Browse — proxy ছাড়াই সবসময় কাজ করে
