# Munajat Motion Video Studio — Web v2.0 (fresh rebuild)

Public web version of Munajat Motion Video Studio. Static site (Vercel Hobby, auto-deploys on push to `main`).
Live: https://munajat-motion-creative-studio.vercel.app

## What works on the web (v2.0)

| Module | Page | How it works in the browser |
|---|---|---|
| Motion Creator / Motion Creator 2 | `index.html` | Canvas animation, as before |
| Promptify Pro / Master Prompt Hub | `index.html` | As before |
| KothaShilpi Voice Studio | `kothashilpi/kothashilpi.html` | Edge TTS (free, no key, MP3 download) · Gemini TTS (BYOK, WAV) · browser voices (playback only). Saved voices are shared with AI Video Maker via IndexedDB. |
| AI Video Maker | `ai-video-maker/ai-video-maker.html` | Script → scenes → images (Pollinations free / Gemini BYOK / Google Flow guided import) → voice per scene → music → Canvas + MediaRecorder render, MP4 (Chrome) / WebM download. |
| Scheduler | `scheduler/scheduler.html` | Calendar + queue (localStorage), approval rule, schedule.json export, YouTube OAuth PKCE connect + Publish-now (resumable upload), Facebook Page token + Publish-now. |
| Drive Setup | `scheduler/drive-setup.html` | Method A Drive for Desktop + real queue folder link; Method B own OAuth client. |

Shared voice library: `js/tts.js` (Edge TTS WebSocket client, Gemini TTS, browser voices, IndexedDB voice store).

## Honest limits (also stated on the pages)

- **Timed auto-publish does NOT happen from the web alone** — it needs a server + stored
  tokens. Web Scheduler does plan / approve + manual Publish-now. For scheduled auto-publish,
  use the Windows desktop app + the Drive queue.
- **Render is real-time** (a 60 s video takes 60 s to render). No NVENC, no 4K upscale.
  Captions' word timing is estimated from voice duration.
- **Google Flow has no API** — images are made by the user in Flow and imported per scene.
- **BYOK where marked:** Gemini voices/images need the visitor's own Gemini API key
  (kept in their browser localStorage only, sent only to generativelanguage.googleapis.com);
  YouTube publishing needs the visitor's own Google OAuth client; Facebook needs their own
  Page access token.
- **Edge TTS** is Microsoft's free Read Aloud service — it may rate-limit or be unreachable
  from some networks; the pages fall back to Gemini / browser voices with a clear message.
  The Edge TTS client does not use the Sec-MS-GEC DRM token, so if Microsoft tightens
  access, Edge TTS may stop working from browsers (Gemini + browser voices keep working).

## Secrets

No API key, OAuth token, or secret is committed in this repo. The only token-like string
is the **public Edge TTS `TrustedClientToken` protocol constant** in `js/tts.js` — a fixed
public value from the open-source Edge TTS protocol, not an account credential.

## Files added in v2.0

- `js/tts.js`
- `kothashilpi/kothashilpi.html`
- `ai-video-maker/ai-video-maker.html`
- `scheduler/scheduler.html`
- `scheduler/drive-setup.html`
- `README-v2.md` (this file)
- `index.html` — sidebar links now point to the new pages (relative, WEB badges);
  the KothaShilpi card links to the web voice page; "Send to Bangla TTS" opens the
  web voice page with the script prefilled via sessionStorage.

## How to test (live, in a real browser)

1. KothaShilpi: open the page, type one short Bangla line, Generate with Edge TTS —
   an MP3 should play/download. No key needed.
2. AI Video Maker: one scene, Pollinations image, Edge voice, Render — a short video
   should preview + download (MP4 on Chrome, WebM elsewhere).
3. Scheduler: add an entry → approve → export schedule.json. YouTube/Facebook
   Publish-now needs the visitor's own OAuth client / Page token (see the page).
