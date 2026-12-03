// Promptify Pro v2.9.0 — Web App (converted from the Chrome extension, same engine)
// Web replacements: chrome.storage.local -> localStorage, background fetchMedia -> in-page fetchMediaDirect,
// context-menu pending URLs -> URL box + ?media= link param. v2.8.0 adds a server-side proxy fallback
// (direct -> own /proxy -> configured proxy) so CORS-blocked links load like the extension did.
// Gemini calls, video frame extraction,
// model discovery/prioritisation, prompt sanitiser and formatters are UNCHANGED from the extension.
const $ = id => document.getElementById(id);

// Web storage shim — same async shape as chrome.storage.local, backed by localStorage.
// Key stays only in this browser; it is sent only to Google's Gemini API, as before.
const store = {
  async get(keys){
    const out = {};
    for(const k of keys){ const v = localStorage.getItem('promptify:' + k); if(v !== null) out[k] = v; }
    return out;
  },
  async set(obj){
    for(const [k, v] of Object.entries(obj)) localStorage.setItem('promptify:' + k, v);
  },
  async remove(keys){
    for(const k of keys) localStorage.removeItem('promptify:' + k);
  }
};

// ----------------------------------------------------
// Proxy settings (v2.8.0) — how a web page gets the extension's <all_urls> power.
// CORS is enforced by the BROWSER only. A server fetching the same URL has no CORS
// limit, so when a direct fetch is blocked the app retries through a server:
//   1) direct fetch (fastest, private — nothing in between)
//   2) same-origin /proxy — automatic, only when you run server.js / Render deploy.
//      That proxy is YOUR server, so it is private. Static hosting (GitHub Pages)
//      has no /proxy, so this step just 404s and the app moves on.
//   3) configured proxy below — ONLY if you turn it on:
//      'public' = free AllOrigins proxy (quick test, but it sees the link, is slower,
//      and can fail on big videos); 'custom' = your own Cloudflare Worker URL
//      (proxy-worker.js, free) or any ?url= proxy you run yourself.
// Nothing is ever sent through a proxy unless the direct fetch already failed.
// ----------------------------------------------------
const PUBLIC_PROXY_BASE = 'https://api.allorigins.win/raw?url=';
let proxyMode = 'off'; // 'off' | 'public' | 'custom'
let customProxyUrl = '';
try {
  proxyMode = localStorage.getItem('promptify:proxyMode') || 'off';
  customProxyUrl = localStorage.getItem('promptify:proxyUrl') || '';
} catch(e) {}

function normalizeProxyBase(raw){
  const u = (raw || '').trim();
  if(!u) return null;
  if(u.includes('url=')) return u; // already a ?url= / &url= prefix
  if(u.endsWith('?') || u.endsWith('&')) return u;
  return u.includes('?') ? u + '&url=' : u + '?url=';
}

function getConfiguredProxyBase(){
  if(proxyMode === 'public') return PUBLIC_PROXY_BASE;
  if(proxyMode === 'custom') return normalizeProxyBase(customProxyUrl);
  return null;
}

function saveProxySettings(){
  try {
    localStorage.setItem('promptify:proxyMode', proxyMode);
    localStorage.setItem('promptify:proxyUrl', customProxyUrl);
  } catch(e) {}
  const badge = $('proxyBadge');
  if(badge) badge.textContent = proxyMode === 'off' ? 'Off' : (proxyMode === 'public' ? 'Public proxy' : 'My proxy');
  const input = $('proxyUrl');
  if(input) input.classList.toggle('hidden', proxyMode !== 'custom');
}

let selectedFile = null;
let currentMode = 'image'; // 'image' | 'video'
let previewUrl = null;
let cachedVideoInsights = null;
let workingModel = null;

function setAppMessage(text, ok=false){
  const el = $('appMessage');
  if(!el) return;
  el.textContent = text || '';
  el.style.color = ok ? '#69ed8b' : (text ? '#ffd36a' : '#b2c0b6');
}

function setApiStatus(text, state=null){
  const el = $('apiKeyStatus');
  if(!el) return;
  el.textContent = text || '';
  if(state === true){
    el.style.color = '#69ed8b';
  } else if(state === false){
    el.style.color = '#ff6b6b';
  } else {
    el.style.color = '#ffd36a';
  }
}

// ----------------------------------------------------
// Collapsible / Minimizable API Key Panel (at Bottom)
// ----------------------------------------------------
function toggleApiKeyPanel(forceOpen=null){
  const panel = $('apiKeyPanel');
  if(!panel) return;
  if(forceOpen === true){
    panel.classList.remove('collapsed');
  } else if(forceOpen === false){
    panel.classList.add('collapsed');
  } else {
    panel.classList.toggle('collapsed');
  }
}

$('apiKeyToggleHeader').addEventListener('click', (e) => {
  toggleApiKeyPanel();
});

$('apiKeyToggleHeader').addEventListener('keydown', (e) => {
  if(e.key === 'Enter' || e.key === ' '){
    e.preventDefault();
    toggleApiKeyPanel();
  }
});

$('apiKeyToggleBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  toggleApiKeyPanel();
});

// ----------------------------------------------------
// Multimodal Vision Model Filtering & Discovery
// ----------------------------------------------------
function isMultimodalVisionModel(modelName){
  if(!modelName) return false;
  const name = modelName.toLowerCase();
  const excluded = ['tts', 'audio', 'embed', 'imagen', 'realtime', 'speech', 'whisper', 'music', 'live'];
  for(const ex of excluded){
    if(name.includes(ex)) return false;
  }
  return true;
}

function prioritizeModels(models){
  const visionModels = (models || []).filter(m => isMultimodalVisionModel(m));

  const preferredExact = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-2.5-pro',
    'gemini-1.5-pro-latest',
    'gemini-1.5-pro',
    'gemini-1.5-flash-latest',
    'gemini-1.5-flash',
    'gemini-2.0-flash-exp',
    'gemini-1.5-flash-8b',
    'gemini-flash-lite-latest'
  ];

  const sorted = [];

  for(const pref of preferredExact){
    const match = visionModels.find(m => m.toLowerCase() === pref.toLowerCase());
    if(match && !sorted.includes(match)) sorted.push(match);
  }

  for(const m of visionModels){
    if(m.toLowerCase().includes('flash') && !m.toLowerCase().includes('lite') && !sorted.includes(m)) sorted.push(m);
  }

  for(const m of visionModels){
    if(m.toLowerCase().includes('pro') && !sorted.includes(m)) sorted.push(m);
  }

  for(const m of visionModels){
    if(!sorted.includes(m)) sorted.push(m);
  }

  if(sorted.length === 0){
    return [
      'gemini-2.0-flash',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-1.5-pro',
      'gemini-1.5-flash'
    ];
  }

  return sorted;
}

async function getAvailableModels(apiKey){
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    if(res.ok){
      const data = await res.json();
      const raw = (data.models || [])
        .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace(/^models\//, ''));
      const vision = raw.filter(m => isMultimodalVisionModel(m));
      if(vision.length > 0) return { models: vision, apiVer: 'v1beta' };
    }
  } catch(e) {}

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`);
    if(res.ok){
      const data = await res.json();
      const raw = (data.models || [])
        .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace(/^models\//, ''));
      const vision = raw.filter(m => isMultimodalVisionModel(m));
      if(vision.length > 0) return { models: vision, apiVer: 'v1' };
    }
  } catch(e) {}

  return {
    models: [
      'gemini-2.0-flash',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-1.5-pro',
      'gemini-1.5-flash'
    ],
    apiVer: 'v1beta'
  };
}

$('toggleKeyVisibility').addEventListener('click', () => {
  const input = $('geminiApiKey');
  input.type = input.type === 'password' ? 'text' : 'password';
});

$('saveApiKey').addEventListener('click', async () => {
  const key = $('geminiApiKey').value.trim();
  if(!key){
    setApiStatus('Please enter an API key to save.', false);
    return;
  }
  await store.set({geminiApiKey: key});
  setApiStatus('✓ Key saved successfully!', true);

  // Update badge and automatically minimize the panel as requested
  $('apiKeyBadge').textContent = '✓ Saved';
  $('apiKeyBadge').classList.add('saved');
  setTimeout(() => {
    toggleApiKeyPanel(false);
  }, 400);
});

$('testApiKey').addEventListener('click', async () => {
  const key = $('geminiApiKey').value.trim();
  if(!key){
    setApiStatus('Please paste your Gemini API key first.', false);
    return;
  }
  const btn = $('testApiKey');
  btn.disabled = true;
  btn.textContent = 'TESTING…';
  setApiStatus('Connecting to Google Gemini API…', null);

  try {
    const { models } = await getAvailableModels(key);
    const sorted = prioritizeModels(models);
    if(sorted.length === 0){
      throw new Error('Key is valid, but no vision models were found for this account.');
    }
    const model = sorted[0];
    await store.set({geminiApiKey: key});
    setApiStatus(`✓ Valid API Key! Vision Model: ${model}`, true);
    $('apiKeyBadge').textContent = '✓ Active';
    $('apiKeyBadge').classList.add('saved');
  } catch(err) {
    setApiStatus(`✗ ${err.message}`, false);
    $('apiKeyBadge').textContent = 'Error';
    $('apiKeyBadge').classList.remove('saved');
  } finally {
    btn.disabled = false;
    btn.textContent = 'TEST KEY';
  }
});

// Load saved key on launch & initialize minimized state
(async () => {
  const saved = await store.get(['geminiApiKey']);
  if(saved.geminiApiKey){
    $('geminiApiKey').value = saved.geminiApiKey;
    $('apiKeyBadge').textContent = '✓ Connected';
    $('apiKeyBadge').classList.add('saved');
    toggleApiKeyPanel(false); // start minimized when already saved
  } else {
    $('apiKeyBadge').textContent = 'Not configured';
    $('apiKeyBadge').classList.remove('saved');
    toggleApiKeyPanel(true); // start open if user hasn't added key yet
  }
})();

// ----------------------------------------------------
// Mode Switcher (Image / Video)
// ----------------------------------------------------
function setMode(mode){
  currentMode = mode;
  if(mode === 'image'){
    $('modeImage').classList.add('active');
    $('modeVideo').classList.remove('active');
    $('sectionTitle').textContent = 'Image to Professional Prompt';
    $('dropPrompt').textContent = 'Drop image here';
    $('dropSubhint').textContent = 'You can also browse a file below';
    $('browseLabel').textContent = 'BROWSE IMAGE';
    $('file').accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml';
    $('resultTitle').textContent = 'Professional Prompt';
    $('generate').textContent = 'GENERATE IMAGE PROMPT';
  } else {
    $('modeVideo').classList.add('active');
    $('modeImage').classList.remove('active');
    $('sectionTitle').textContent = 'Video to Professional Prompt';
    $('dropPrompt').textContent = 'Drop video here';
    $('dropSubhint').textContent = 'Supports any format (MP4, WebM, MOV, MKV, AVI, etc.)';
    $('browseLabel').textContent = 'BROWSE VIDEO';
    $('file').accept = 'video/*,.mp4,.webm,.mov,.mkv,.avi,.wmv,.flv,.m4v,.3gp,.ts';
    $('resultTitle').textContent = 'Professional Video Prompt';
    $('generate').textContent = 'GENERATE VIDEO PROMPT';
  }
  // FIX 13: the status line (#appMessage) was never updated here, so it kept
  // the previous mode's "... ready." text after a mode switch (e.g. "Image
  // ready. Click Generate Image Prompt." while in VIDEO mode). Refresh it for
  // the new mode. useImageFile/useVideoFile set the same text right after
  // calling setMode(), so this is overwritten with the identical string there.
  setAppMessage(mode === 'video'
    ? 'Video ready. Click Generate Video Prompt.'
    : 'Image ready. Click Generate Image Prompt.', true);
}

$('modeImage').addEventListener('click', () => setMode('image'));
$('modeVideo').addEventListener('click', () => setMode('video'));

function isVideoFile(file){
  if(!file) return false;
  if(file.type && file.type.startsWith('video/')) return true;
  return /\.(mp4|webm|mov|mkv|avi|wmv|flv|m4v|3gp|ts)$/i.test(file.name || '');
}

function isImageFile(file){
  if(!file) return false;
  if(file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name || '');
}

function clearMedia(){
  selectedFile = null;
  cachedVideoInsights = null;
  $('file').value = '';
  $('previewWrap').classList.add('hidden');
  $('preview').classList.add('hidden');
  $('videoPreview').classList.add('hidden');
  $('videoPreview').pause();
  $('videoPreview').src = '';
  $('videoMeta').classList.add('hidden');
  $('videoMeta').textContent = '';
  $('generate').disabled = true;
  $('generate').textContent = currentMode === 'video' ? 'GENERATE VIDEO PROMPT' : 'GENERATE IMAGE PROMPT';
  if(previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}

$('removeMedia').addEventListener('click', () => {
  clearMedia();
  setAppMessage(`${currentMode === 'video' ? 'Video' : 'Image'} removed.`);
});

// ----------------------------------------------------
// Media Ingestion (Image & Video)
// ----------------------------------------------------
function useImageFile(file){
  if(!file || !isImageFile(file)){
    setAppMessage('Choose a PNG, JPG, WEBP, GIF or BMP image.');
    return;
  }
  if(file.size > 25 * 1024 * 1024){
    setAppMessage('Image must be smaller than 25 MB.');
    return;
  }
  clearMedia();
  setMode('image');
  selectedFile = file;
  previewUrl = URL.createObjectURL(file);
  $('preview').src = previewUrl;
  $('preview').classList.remove('hidden');
  $('videoPreview').classList.add('hidden');
  $('videoMeta').classList.add('hidden');
  $('previewWrap').classList.remove('hidden');
  $('generate').disabled = false;
  $('generate').textContent = 'GENERATE IMAGE PROMPT';
  setAppMessage('Image ready. Click Generate Image Prompt.', true);
}

function useVideoFile(file){
  if(!file || !isVideoFile(file)){
    setAppMessage('Please choose a video file (MP4, WebM, MOV, MKV, AVI, etc.).');
    return;
  }
  clearMedia();
  setMode('video');
  selectedFile = file;
  cachedVideoInsights = null;

  previewUrl = URL.createObjectURL(file);
  const video = $('videoPreview');
  video.src = previewUrl;
  video.classList.remove('hidden');
  $('preview').classList.add('hidden');
  $('previewWrap').classList.remove('hidden');
  $('videoMeta').classList.remove('hidden');

  const ext = (file.name.split('.').pop() || 'VIDEO').toUpperCase();
  const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
  $('videoMeta').textContent = `${ext} · ${sizeMB} MB · Analyzing video…`;

  video.onloadedmetadata = () => {
    const dur = Math.round(video.duration);
    const mins = Math.floor(dur / 60);
    const secs = String(dur % 60).padStart(2, '0');
    const w = video.videoWidth;
    const h = video.videoHeight;
    const ratio = w && h ? `${w}x${h}` : 'HD';
    $('videoMeta').textContent = `${ext} · ${ratio} · ${mins}:${secs} · ${sizeMB} MB`;
  };

  $('generate').disabled = false;
  $('generate').textContent = 'GENERATE VIDEO PROMPT';
  setAppMessage('Video ready. Click Generate Video Prompt.', true);

  extractVideoInsights(file).then(res => {
    cachedVideoInsights = res;
    if(res && res.duration && res.aspectRatio){
      $('videoMeta').textContent = `${ext} · ${res.width}x${res.height} (${res.aspectRatio}) · ${res.duration}s · ${sizeMB} MB`;
    }
  }).catch(() => {});
}

function useFile(file){
  if(!file) return;
  if(isVideoFile(file)){
    useVideoFile(file);
  } else if(isImageFile(file)){
    useImageFile(file);
  } else if(currentMode === 'video'){
    useVideoFile(file);
  } else {
    useImageFile(file);
  }
}

// Web media fetcher — same logic as the extension's background.js fetchMedia,
// now running directly in the page (no service-worker round-trip).
// NOTE: a web page cannot bypass CORS the way an extension with <all_urls> could.
// If a site blocks the fetch, useMediaUrl's fallback below tries a direct fetch,
// and if that also fails the user is told to save the file and drag it in.
async function fetchMediaOnce(url, preferredType, buildUrl){
  let targetUrl = url;
  if(targetUrl.startsWith('//')) targetUrl = 'https:' + targetUrl;
  const fetchUrl = buildUrl(targetUrl);
  let res = await fetch(fetchUrl, { credentials: 'omit', headers: {'Accept': 'video/*,image/*,text/html,*/*'} });
  if(!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  let contentType = res.headers.get('content-type') || '';
  if(contentType.toLowerCase().includes('text/html')){
    const htmlText = await res.text();
    let mediaUrl = null;
    if(preferredType === 'video'){
      const ogVid = htmlText.match(/<meta\s+[^>]*property=["']og:video(?::secure_url|:url)?["'][^>]*content=["']([^"']+)["']/i) ||
                    htmlText.match(/<meta\s+[^>]*content=["']([^"']+)["'][^>]*property=["']og:video(?::secure_url|:url)?["']/i);
      if(ogVid && ogVid[1]) mediaUrl = ogVid[1];
      if(!mediaUrl){
        const vidSrc = htmlText.match(/<(?:video|source)\s+[^>]*src=["']([^"']+\.(?:mp4|webm|mov|mkv|avi|m4v)[^"']*)["']/i);
        if(vidSrc && vidSrc[1]) mediaUrl = vidSrc[1];
      }
    }
    if(!mediaUrl){
      const ogImg = htmlText.match(/<meta\s+[^>]*property=["']og:image(?::secure_url|:url)?["'][^>]*content=["']([^"']+)["']/i) ||
                    htmlText.match(/<meta\s+[^>]*content=["']([^"']+)["'][^>]*property=["']og:image(?::secure_url|:url)?["']/i) ||
                    htmlText.match(/<meta\s+[^>]*name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i);
      if(ogImg && ogImg[1]) mediaUrl = ogImg[1];
    }
    if(!mediaUrl){
      const imgSrc = htmlText.match(/<img\s+[^>]*src=["']([^"']+\.(?:jpg|jpeg|png|webp|gif)[^"']*)["']/i);
      if(imgSrc && imgSrc[1]) mediaUrl = imgSrc[1];
    }
    if(mediaUrl){
      if(mediaUrl.startsWith('//')) mediaUrl = 'https:' + mediaUrl;
      else if(mediaUrl.startsWith('/')){ try { mediaUrl = new URL(targetUrl).origin + mediaUrl; } catch(e) {} }
      res = await fetch(buildUrl(mediaUrl), { credentials: 'omit', headers: {'Accept': 'video/*,image/*,*/*'} });
      if(!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      contentType = res.headers.get('content-type') || '';
    } else {
      throw new Error("This web link did not provide direct media. Tip: Save the video to your PC and drag it here, or click BROWSE VIDEO.");
    }
  }
  const buf = await res.arrayBuffer();
  let binary = '';
  const bytes = new Uint8Array(buf);
  const chunkSize = 32768;
  for(let i = 0; i < bytes.byteLength; i += chunkSize){
    binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength)));
  }
  return { success: true, base64: btoa(binary), contentType };
}

// Web media fetcher — same og:media parsing + chunked base64 as the extension's
// background.js fetchMedia, now with a proxy fallback chain (see proxy block above).
// Direct first so normal links stay fast and private; a proxy is only tried after
// the direct fetch fails (typically CORS / hotlink protection).
async function fetchMediaDirect(url, preferredType='auto'){
  let lastErr = null;
  try {
    return await fetchMediaOnce(url, preferredType, u => u);
  } catch(e) { lastErr = e; }
  // 2) Own server proxy — automatic when running server.js (locally or on Render).
  //    Static hosts return 404 here, which just falls through to step 3.
  if(typeof location !== 'undefined' && location.protocol && location.protocol.startsWith('http')){
    try {
      return await fetchMediaOnce(url, preferredType, u => '/proxy?url=' + encodeURIComponent(u));
    } catch(e) { lastErr = e; }
  }
  // 3) Configured proxy (public AllOrigins or your own Worker) — only if turned on.
  const base = getConfiguredProxyBase();
  if(base){
    try {
      return await fetchMediaOnce(url, preferredType, u => base + encodeURIComponent(u));
    } catch(e) { lastErr = e; }
  }
  throw lastErr || new Error('Could not load this media link. Tip: save the file to your PC and drag it here.');
}

async function fetchMediaCorsFree(url, preferredType='auto'){
  return fetchMediaDirect(url, preferredType);
}

async function useMediaUrl(url, preferredType='auto'){
  if(!url || !/^https?:\/\//i.test(url)){
    throw new Error('Invalid media link. Please drag an image, video, or browse a file.');
  }
  setAppMessage('Loading media from web…');

  let base64 = null;
  let contentType = '';

  try {
    const res = await fetchMediaCorsFree(url, preferredType);
    base64 = res.base64;
    contentType = res.contentType || '';
  } catch(corsErr) {
    try {
      const direct = await fetch(url);
      if(!direct.ok) throw new Error(`HTTP ${direct.status}`);
      contentType = direct.headers.get('content-type') || '';
      const blob = await direct.blob();
      const isVid = (blob.type.startsWith('video/') || preferredType === 'video') && !blob.type.startsWith('image/');
      const ext = (blob.type.split('/')[1] || (isVid ? 'mp4' : 'png')).split(';')[0];
      if(isVid){
        useVideoFile(new File([blob], `web-video.${ext}`, {type: blob.type || 'video/mp4'}));
      } else {
        useImageFile(new File([blob], `web-image.${ext}`, {type: blob.type || 'image/png'}));
      }
      return;
    } catch(directErr) {
      throw new Error("Could not access this media link directly. Tip: Save the video to your PC and drag it here, or click BROWSE VIDEO.");
    }
  }

  const byteChars = atob(base64);
  const byteNums = new Array(byteChars.length);
  for(let i = 0; i < byteChars.length; i++){
    byteNums[i] = byteChars.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNums);

  const isVideo = (contentType.startsWith('video/') ||
                  (/\.(mp4|webm|mov|mkv|avi|wmv|flv|m4v|3gp|ts)(\?.*)?$/i.test(url) && !contentType.startsWith('image/')) ||
                  (preferredType === 'video' && !contentType.startsWith('image/')));

  const ext = (contentType.split('/')[1] || (isVideo ? 'mp4' : 'png')).split(';')[0];
  const blob = new Blob([byteArray], { type: contentType || (isVideo ? 'video/mp4' : 'image/png') });

  if(isVideo){
    useVideoFile(new File([blob], `web-video.${ext}`, { type: blob.type }));
  } else {
    useImageFile(new File([blob], `web-image.${ext}`, { type: blob.type }));
  }
}

function extractBestMediaUrl(data){
  const html = data.getData('text/html');
  if(html){
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');

      if(currentMode === 'video'){
        const vids = doc.querySelectorAll('video, source');
        for(const vid of vids){
          let vSrc = vid.getAttribute('src') || vid.getAttribute('data-src') || vid.getAttribute('data-video-src');
          if(vSrc){
            if(vSrc.startsWith('//')) vSrc = 'https:' + vSrc;
            if(/^https?:\/\//i.test(vSrc)) return vSrc;
          }
        }
      }

      const imgs = doc.querySelectorAll('img, video[poster]');
      for(const img of imgs){
        let iSrc = img.getAttribute('src') || img.getAttribute('poster') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('srcset')?.split(' ')?.[0];
        if(iSrc){
          if(iSrc.startsWith('//')) iSrc = 'https:' + iSrc;
          if(/^https?:\/\//i.test(iSrc)) return iSrc;
        }
      }

      const links = doc.querySelectorAll('a[href]');
      for(const link of links){
        let href = link.getAttribute('href');
        if(href){
          if(href.startsWith('//')) href = 'https:' + href;
          if(/\.(mp4|webm|mov|mkv|avi|wmv|flv|m4v|3gp|ts|png|jpe?g|webp|gif)(\?.*)?$/i.test(href)){
            return href;
          }
        }
      }

      for(const link of links){
        let href = link.getAttribute('href');
        if(href){
          if(href.startsWith('//')) href = 'https:' + href;
          if(/^https?:\/\//i.test(href)) return href;
        }
      }
    } catch(e) {}
  }

  const uri = data.getData('text/uri-list');
  if(uri){
    const u = uri.split('\n').map(x => x.trim()).find(x => x && !x.startsWith('#'));
    if(u && /^https?:\/\//i.test(u)) return u;
  }

  const plain = data.getData('text/plain');
  if(plain && /^https?:\/\//i.test(plain.trim())){
    return plain.trim();
  }

  return null;
}

async function handleTransfer(data){
  if(!data) return;

  const files = Array.from(data.files || []);
  if(files.length > 0){
    const vidFile = files.find(f => isVideoFile(f));
    if(vidFile){
      useVideoFile(vidFile);
      return;
    }
    const imgFile = files.find(f => isImageFile(f));
    if(imgFile){
      useImageFile(imgFile);
      return;
    }
    if(currentMode === 'video') useVideoFile(files[0]);
    else useImageFile(files[0]);
    return;
  }

  const items = Array.from(data.items || []);
  for(const item of items){
    if(item.kind === 'file'){
      const f = item.getAsFile();
      if(f && isVideoFile(f)){ useVideoFile(f); return; }
      if(f && isImageFile(f)){ useImageFile(f); return; }
    }
  }
  for(const item of items){
    if(item.kind === 'file'){
      const f = item.getAsFile();
      if(f){
        if(currentMode === 'video') useVideoFile(f);
        else useImageFile(f);
        return;
      }
    }
  }

  const url = extractBestMediaUrl(data);
  if(url){
    await useMediaUrl(url, currentMode);
    return;
  }

  throw new Error(`No ${currentMode === 'video' ? 'video' : 'image'} found in drop. Please drag a video file from your computer or click BROWSE VIDEO.`);
}

document.addEventListener('paste', async e => {
  if($('app').classList.contains('hidden')) return;
  try {
    await handleTransfer(e.clipboardData);
  } catch(err) {
    setAppMessage(err.message);
  }
});

$('paste').addEventListener('click', async () => {
  try {
    if(!navigator.clipboard?.read){
      throw new Error('Clipboard media read is not supported here. Use Ctrl + V instead.');
    }
    const items = await navigator.clipboard.read();
    for(const item of items){
      const vidType = item.types.find(t => t.startsWith('video/'));
      if(vidType){
        const blob = await item.getType(vidType);
        useVideoFile(new File([blob], `clipboard-video.${vidType.split('/')[1]||'mp4'}`, {type: vidType}));
        return;
      }
      const imgType = item.types.find(t => t.startsWith('image/'));
      if(imgType){
        const blob = await item.getType(imgType);
        useImageFile(new File([blob], `clipboard-image.${imgType.split('/')[1]||'png'}`, {type: imgType}));
        return;
      }
    }
    throw new Error('No image or video in clipboard. Copy media first or use Ctrl + V.');
  } catch(e) {
    setAppMessage(e.message || 'Could not read clipboard. Try Ctrl + V.');
  }
});

// Dropzone & Window-level Drag & Drop
const drop = $('dropzone');
['dragenter', 'dragover'].forEach(type => {
  window.addEventListener(type, e => {
    e.preventDefault();
    document.body.classList.add('drag-active');
    drop.classList.add('dragover');
  });
});
['dragleave', 'drop'].forEach(type => {
  window.addEventListener(type, e => {
    e.preventDefault();
    document.body.classList.remove('drag-active');
    drop.classList.remove('dragover');
  });
});
window.addEventListener('drop', async e => {
  e.preventDefault();
  document.body.classList.remove('drag-active');
  drop.classList.remove('dragover');
  try {
    await handleTransfer(e.dataTransfer);
  } catch(err) {
    setAppMessage(err.message);
  }
});

drop.addEventListener('click', () => $('file').click());
drop.addEventListener('keydown', e => {
  if(e.key === 'Enter' || e.key === ' '){
    e.preventDefault();
    $('file').click();
  }
});

$('file').addEventListener('change', e => {
  if(e.target.files?.[0]) useFile(e.target.files[0]);
});

// ----------------------------------------------------
// Deep Video Analysis (Sequential Clean Full-Frames, No Grid Lines)
// ----------------------------------------------------
async function extractVideoInsights(file){
  if(cachedVideoInsights) return cachedVideoInsights;
  return new Promise(resolve => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    const url = URL.createObjectURL(file);
    video.src = url;

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.remove();
    };

    const timer = setTimeout(() => {
      cleanup();
      resolve(null);
    }, 10000);

    video.onloadedmetadata = async () => {
      try {
        const duration = video.duration && !Number.isNaN(video.duration) ? video.duration : 5;
        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        const ratioVal = width / height;
        const arName = Math.abs(ratioVal - 1.777) < 0.15 ? '16:9 widescreen' :
                       Math.abs(ratioVal - 0.562) < 0.15 ? '9:16 vertical / reel' :
                       Math.abs(ratioVal - 1) < 0.1 ? '1:1 square' :
                       Math.abs(ratioVal - 2.39) < 0.2 ? '2.39:1 cinematic anamorphic' : `${width}:${height}`;

        const canvas = document.createElement('canvas');
        const maxDim = 1280;
        let dw = width, dh = height;
        if(dw > maxDim || dh > maxDim){
          if(dw > dh){
            dh = Math.round((dh * maxDim) / dw);
            dw = maxDim;
          } else {
            dw = Math.round((dw * maxDim) / dh);
            dh = maxDim;
          }
        }
        canvas.width = dw;
        canvas.height = dh;
        const ctx = canvas.getContext('2d', {willReadFrequently: true});

        const timePoints = [
          Math.max(0.1, duration * 0.12),
          Math.max(0.2, duration * 0.38),
          Math.max(0.3, duration * 0.65),
          Math.min(Math.max(0.4, duration - 0.2), duration * 0.88)
        ];

        const frames = [];
        const samplePixels = [];

        for(const t of timePoints){
          await new Promise(r => {
            video.currentTime = t;
            video.onseeked = () => {
              ctx.drawImage(video, 0, 0, dw, dh);
              try {
                frames.push(canvas.toDataURL('image/jpeg', 0.90));
                samplePixels.push(ctx.getImageData(0, 0, Math.min(dw, 120), Math.min(dh, 70)));
              } catch(e) {}
              r();
            };
          });
        }

        let cameraMotion = 'locked-off stationary shot with static framing';
        let motionEnergy = 'gentle, tranquil ambient movement';

        if(samplePixels.length >= 2){
          const p1 = samplePixels[0].data;
          const p2 = samplePixels[samplePixels.length - 1].data;
          let diff = 0, count = 0;
          for(let i = 0; i < p1.length; i += 12){
            diff += Math.abs(p1[i] - p2[i]) + Math.abs(p1[i+1] - p2[i+1]) + Math.abs(p1[i+2] - p2[i+2]);
            count++;
          }
          const avg = diff / (count * 3);
          if(avg > 42){
            cameraMotion = 'dynamic motion with kinetic subject movement';
            motionEnergy = 'high-energy movement';
          } else if(avg > 20){
            cameraMotion = 'smooth subtle camera drift with steady framing';
            motionEnergy = 'steady continuous motion';
          } else if(avg > 8){
            cameraMotion = 'locked-off stationary tripod shot with subtle internal particle drift';
            motionEnergy = 'slow-motion, calm, tranquil pacing';
          } else {
            cameraMotion = 'completely static locked tripod shot';
            motionEnergy = 'gentle, meditative floating motion';
          }
        }

        clearTimeout(timer);
        cleanup();

        resolve({
          duration: duration.toFixed(1),
          width,
          height,
          aspectRatio: arName,
          cameraMotion,
          motionEnergy,
          frames
        });
      } catch(e) {
        clearTimeout(timer);
        cleanup();
        resolve(null);
      }
    };

    video.onerror = () => {
      clearTimeout(timer);
      cleanup();
      resolve(null);
    };
  });
}

// ----------------------------------------------------
// Prompt Sanitizer & Stripper
// ----------------------------------------------------
function cleanGeneratedPrompt(text){
  if(!text) return '';
  let str = text.trim();

  // Strip markdown code fences (```json ... ``` or ``` ...)
  str = str.replace(/^```(?:json|markdown|text)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // Extract inner string if formatted as JSON
  if(str.startsWith('{') && str.endsWith('}')){
    try {
      const parsed = JSON.parse(str);
      const val = parsed.prompt || parsed.video_prompt || parsed.image_prompt || parsed.description || Object.values(parsed).find(v => typeof v === 'string');
      if(val) str = String(val).trim();
    } catch(e) {}
  }

  // Strip residual JSON prefixes
  str = str.replace(/^{\s*"prompt"\s*:\s*"/i, '').replace(/"\s*}$/i, '').trim();

  // Strip accidental mentions of watermarks or grid lines
  str = str
    .replace(/(adobe stock|shutterstock|getty images|istock|watermark|watermarked|stock watermark|logo stamp|copyright stamp)/gi, '')
    .replace(/(2x2 grid|four quadrants|split screen|vertical line|horizontal line|grid divider|dividing line|neon line|quadrant)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return str;
}

function formatVideoPrompt(rawPrompt, insights, fileName){
  const clean = cleanGeneratedPrompt(rawPrompt);
  const ar = insights?.aspectRatio || '16:9 cinematic widescreen';
  const cam = insights?.cameraMotion || 'locked-off stationary shot with static framing';
  const motion = insights?.motionEnergy || 'gentle, tranquil ambient movement';
  const dur = insights?.duration ? `${insights.duration}s` : '10s';

  // Direct, flowing master prompt paragraph ready for Google Flow, Runway, Kling, Sora
  const promptBody = `${clean}. Camera: ${cam}, motion: ${motion}, temporal continuity: seamless photorealistic motion across ${dur}, zero motion jitter, natural physics. Visual aesthetics: pristine 4K cinematic quality, volumetric illumination, zero noise, completely clean and free of watermarks, logos, text overlays, or grid lines.`;
  const params = `--ar ${ar.includes('9:16') ? '9:16' : (ar.includes('1:1') ? '1:1' : '16:9')} --motion ${insights?.motionEnergy?.includes('high') ? '7' : '4'} --fps 24 --no watermark, text, logo, signature, copyright, split screen, grid lines, dividers, frame borders, spirals, vortex streams`;

  return `${promptBody}\n\n${params}`;
}

function formatImagePrompt(rawPrompt){
  const clean = cleanGeneratedPrompt(rawPrompt);
  const params = `--no watermark, text, logo, signature, copyright, typography, banner, button, split screen, grid lines, frame borders, blur, deformed, lowres`;
  return `${clean}, 8k resolution, photorealistic, highly detailed, cinematic lighting, 35mm photograph\n\n${params}`;
}

// ----------------------------------------------------
// Output Formats (v2.9.0) — NEW, everything above is unchanged.
// The plain prompt built by formatVideoPrompt / formatImagePrompt stays the
// canonical result. TEXT shows it exactly as before. HTML and JSON are only
// different PRESENTATIONS of that same prompt, built from it — no second
// Gemini call, no change to the prompt itself.
// ----------------------------------------------------
let outputFormat = 'text'; // 'text' | 'html' | 'json'
try { const f = localStorage.getItem('promptify:outputFormat'); if(f === 'html' || f === 'json' || f === 'text') outputFormat = f; } catch(e) {}
let lastResult = null; // { plain, isVideo, modelUsed, fileName, insights, generatedAt }

function escapeHtml(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function splitPromptParts(plain){
  const parts = String(plain || '').split(/\n\s*\n/);
  return { body: (parts[0] || '').trim(), params: parts.slice(1).join('\n\n').trim() };
}

function parsePromptParams(params){
  const p = params || '';
  const ar = p.match(/--ar\s+(\S+)/);
  const motion = p.match(/--motion\s+(\S+)/);
  const fps = p.match(/--fps\s+(\S+)/);
  const no = p.match(/--no\s+([\s\S]*)$/);
  return {
    aspect_ratio: ar ? ar[1] : null,
    motion: motion ? motion[1] : null,
    fps: fps ? fps[1] : null,
    negative_prompt: no ? no[1].trim() : null
  };
}

function buildHtmlPrompt(data){
  const { body, params } = splitPromptParts(data.plain);
  const p = parsePromptParams(params);
  const title = data.isVideo ? 'Motion Video Prompt' : 'Image Prompt';
  const ins = data.insights || {};
  const rows = [
    ['Type', data.isVideo ? 'Motion video prompt' : 'Image prompt'],
    ['Model', data.modelUsed || ''],
    ['Source file', data.fileName || ''],
    ['Aspect ratio', ins.aspectRatio || p.aspect_ratio || ''],
    ['Duration', ins.duration ? ins.duration + 's' : ''],
    ['Camera', ins.cameraMotion || ''],
    ['Motion', ins.motionEnergy || (p.motion ? 'motion ' + p.motion : '')],
    ['FPS', p.fps || ''],
    ['Negative prompt', p.negative_prompt || '']
  ].filter(r => r[1]);
  const rowsHtml = rows.map(r => `      <li><strong>${escapeHtml(r[0])}:</strong> ${escapeHtml(r[1])}</li>`).join('\n');
  const bodyHtml = escapeHtml(body).replace(/\n/g, '<br>');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)} — Promptify Pro</title>
<style>body{font-family:Arial,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}h1{font-size:22px}.prompt{background:#f4f8f5;border:1px solid #294232;border-left:4px solid #13d94b;border-radius:8px;padding:16px}ul{padding-left:20px;color:#333}.meta{color:#666;font-size:13px}</style>
</head>
<body>
<article class="promptify-prompt">
<h1>${escapeHtml(title)}</h1>
<div class="prompt"><p>${bodyHtml}</p></div>
${params ? `<h2>Parameters</h2>
<pre>${escapeHtml(params)}</pre>` : ''}
<h2>Details</h2>
<ul>
${rowsHtml}
</ul>
<p class="meta">Generated by Promptify Pro v2.9.0${data.generatedAt ? ' on ' + escapeHtml(data.generatedAt) : ''}</p>
</article>
</body>
</html>`;
}

function buildJsonPrompt(data){
  const { body, params } = splitPromptParts(data.plain);
  const p = parsePromptParams(params);
  const ins = data.insights || {};
  const obj = {
    app: 'Promptify Pro',
    version: '2.9.0',
    type: data.isVideo ? 'motion_video_prompt' : 'image_prompt',
    title: data.isVideo ? 'Motion Video Prompt' : 'Image Prompt',
    prompt: body,
    full_prompt: data.plain,
    parameters: {
      aspect_ratio: p.aspect_ratio || ins.aspectRatio || null,
      motion: p.motion || null,
      fps: p.fps ? Number(p.fps) : null,
      negative_prompt: p.negative_prompt || null
    },
    model: data.modelUsed || null,
    source_file: data.fileName || null,
    duration_seconds: ins.duration ? Number(ins.duration) : null,
    camera_motion: ins.cameraMotion || null,
    motion_energy: ins.motionEnergy || null,
    generated_at: data.generatedAt || null
  };
  return JSON.stringify(obj, null, 2);
}

function renderResult(){
  if(!lastResult) return;
  const baseTitle = lastResult.isVideo ? 'Professional Video Prompt' : 'Professional Prompt';
  if(outputFormat === 'html'){
    $('result').value = buildHtmlPrompt(lastResult);
    $('resultTitle').textContent = `${baseTitle} — HTML (${lastResult.modelUsed})`;
  } else if(outputFormat === 'json'){
    $('result').value = buildJsonPrompt(lastResult);
    $('resultTitle').textContent = `${baseTitle} — JSON (${lastResult.modelUsed})`;
  } else {
    $('result').value = lastResult.plain;
    $('resultTitle').textContent = `${baseTitle} (${lastResult.modelUsed})`;
  }
}

function setOutputFormat(fmt){
  if(fmt !== 'text' && fmt !== 'html' && fmt !== 'json') return;
  outputFormat = fmt;
  try { localStorage.setItem('promptify:outputFormat', fmt); } catch(e) {}
  const map = { text: 'fmtText', html: 'fmtHtml', json: 'fmtJson' };
  for(const [key, id] of Object.entries(map)){
    const el = $(id);
    if(el) el.classList.toggle('active', key === fmt);
  }
  if(lastResult) renderResult(); // re-render the SAME prompt, no new Gemini call
}

// ----------------------------------------------------
// Forensic Reverse-Engineering Prompter for Exact Replication
// ----------------------------------------------------
async function generatePromptWithGemini(payload, apiKey){
  const isVideo = payload.isVideo;

  const defaultPrompt = isVideo
    ? `You are an expert AI Video Reverse-Engineer. Your ONLY job is to write a prompt that reproduces this EXACT video identically when pasted into Google Flow, Runway, Kling, or Sora.

Analyze the video frames with forensic visual accuracy. Output a single, continuous, highly detailed prompt describing:
1. BACKGROUND: Exact color tone (e.g., deep dark burgundy wine-red vignette background, completely solid with no patterns).
2. PARTICLES / OBJECTS:
   - Exact particle types: small glittering golden, white, and pink dust specks, sharp twinkling sparks, and soft round out-of-focus circular bokeh orbs of varying sizes (from pinpoint dots to large translucent blurred bokeh circles).
   - Exact spatial arrangement: UNIFORMLY SCATTERED RANDOM DISTRIBUTION filling the entire three-dimensional depth of the screen.
   - CRITICAL SHAPE RULE: Do NOT mention spirals, vortexes, ribbons, or streams unless they literally exist in the video! If particles are uniformly scattered like dust or embers, explicitly state: 'uniformly scattered random distribution across the entire frame, no spiral formations, no vortex lines'.
   - Exact motion: slowly and gently floating upward in a continuous, straight, natural vertical drift with zero turbulence, hovering gracefully like embers or magical dust in calm air.
3. CAMERA & LIGHTING:
   - Locked-off stationary camera with deep optical depth of field (sharp foreground, softly blurred midground, deeply blurred background bokeh discs).
   - Internal warm golden and rose-pink luminescence, subtle twinkling glow, volumetric atmosphere.
4. ABSOLUTE EXCLUSIONS:
   - NEVER mention or replicate watermarks, logos ('Adobe Stock'), text, copyright stamps, or UI overlays.
   - NEVER describe grid lines, split-screens, or borders.
5. FORMAT:
   - Output ONLY one continuous master descriptive prompt paragraph.
   - DO NOT output JSON. DO NOT use markdown code fences (\`\`\` or \`\`\`json).
   - DO NOT write preamble, labels, or conversational chat.`
    : `You are an expert AI Image Reverse-Engineer. Your ONLY job is to write a prompt that reproduces this EXACT image identically when pasted into Google Flow, Midjourney, or Flux.

Analyze the image with forensic visual accuracy:
1. SUBJECT: Exact person, object, or scene. If a person, describe exact ethnicity, age, facial features, expression, gaze, hair color, style, pose, clothing, and accessories.
2. COMPOSITION & FRAMING: Exact camera distance (extreme close-up, medium shot, wide shot), camera angle (eye-level, low angle), rule of thirds, depth of field.
3. LIGHTING & COLORS: Exact lighting direction (soft diffused daylight, golden hour side-light, rim light, studio strobe), shadow softness, exact color palette and saturation.
4. BACKGROUND & DETAILS: Exact background elements, textures, blur/bokeh level.
5. ABSOLUTE EXCLUSIONS:
   - Completely ignore and omit all website banners, promotional cards, stock text ('Adobe Stock', 'Can't find it? Generate it'), buttons, watermarks, or logos. Recreate ONLY the underlying creative photograph or artwork.
6. FORMAT:
   - Output ONLY one continuous master descriptive prompt paragraph.
   - DO NOT output JSON. DO NOT use markdown code fences (\`\`\` or \`\`\`json).
   - DO NOT write preamble, labels, or conversational chat.`;

  const parts = [];

  if(isVideo && payload.frames && payload.frames.length > 0){
    for(const f of payload.frames){
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: f.split(',')[1] || f
        }
      });
    }
  } else {
    parts.push({
      inlineData: {
        mimeType: payload.mimeType || 'image/jpeg',
        data: payload.imageBase64
      }
    });
  }

  parts.push({ text: payload.prompt || defaultPrompt });

  const body = { contents: [{ parts }] };

  const { models, apiVer } = await getAvailableModels(apiKey);
  const candidateModels = prioritizeModels(models);

  let lastError = null;

  for(const model of candidateModels){
    const versionsToTry = [apiVer, apiVer === 'v1beta' ? 'v1' : 'v1beta'];
    for(const ver of versionsToTry){
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/${ver}/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });

        const data = await res.json();
        if(res.ok){
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if(text){
            workingModel = model;
            return { prompt: text, modelUsed: model };
          }
        }

        const errMsg = data.error?.message || `HTTP ${res.status}`;
        lastError = new Error(errMsg);

        if(errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid')){
          throw lastError;
        }

        continue;
      } catch(err) {
        if(err.message.includes('API_KEY_INVALID') || err.message.includes('API key not valid')){
          throw err;
        }
        continue;
      }
    }
  }

  throw lastError || new Error('Could not find an active Gemini vision model for your API key.');
}

// ----------------------------------------------------
// Prompt Generation Trigger
// ----------------------------------------------------
$('generate').addEventListener('click', async () => {
  if(!selectedFile) return;

  const key = $('geminiApiKey').value.trim();
  if(!key){
    setApiStatus('Please expand Gemini API Key at the bottom and enter your key.', false);
    toggleApiKeyPanel(true);
    $('geminiApiKey').focus();
    return;
  }

  const isVideo = isVideoFile(selectedFile);
  const btn = $('generate');
  btn.disabled = true;
  btn.textContent = isVideo ? 'ANALYZING VIDEO…' : 'ANALYZING…';
  setAppMessage(isVideo ? 'Extracting visual DNA & generating exact video prompt…' : 'Analyzing visual DNA & generating exact image prompt…');

  try {
    let base64 = '';
    let mimeType = selectedFile.type || 'image/jpeg';
    let videoInsights = null;
    let frames = [];

    if(isVideo){
      videoInsights = cachedVideoInsights || await extractVideoInsights(selectedFile);
      if(videoInsights?.frames && videoInsights.frames.length > 0){
        frames = videoInsights.frames;
      } else {
        base64 = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result).split(',')[1] || '');
          r.onerror = () => reject(new Error('Could not read video file.'));
          r.readAsDataURL(selectedFile);
        });
      }
    } else {
      base64 = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1] || '');
        r.onerror = () => reject(new Error('Could not read image.'));
        r.readAsDataURL(selectedFile);
      });
    }

    const payload = {
      imageBase64: base64,
      frames: frames,
      mimeType,
      isVideo: isVideo
    };

    const result = await generatePromptWithGemini(payload, key);
    if(!result?.prompt) throw new Error('Gemini AI returned an empty response.');

    if(isVideo){
      lastResult = { plain: formatVideoPrompt(result.prompt, videoInsights, selectedFile.name), isVideo: true, modelUsed: result.modelUsed, fileName: selectedFile.name, insights: videoInsights, generatedAt: new Date().toISOString() };
    } else {
      lastResult = { plain: formatImagePrompt(result.prompt), isVideo: false, modelUsed: result.modelUsed, fileName: selectedFile.name, insights: null, generatedAt: new Date().toISOString() };
    }
    renderResult();

    $('resultWrap').classList.remove('hidden');
    setAppMessage(isVideo ? 'Exact video prompt generated successfully.' : 'Exact image prompt generated successfully.', true);
  } catch(e) {
    setAppMessage(e.message);
  } finally {
    btn.disabled = !selectedFile;
    btn.textContent = isVideo ? 'GENERATE VIDEO PROMPT' : 'GENERATE IMAGE PROMPT';
  }
});

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('result').value);
    $('copy').textContent = 'COPIED';
    setTimeout(() => $('copy').textContent = 'COPY', 1200);
  } catch(e) {
    setAppMessage('Could not copy prompt. Select the text and copy manually.');
  }
});

// Output format tabs + download (v2.9.0) — format switch re-renders the stored
// prompt only; it never calls Gemini again.
setOutputFormat(outputFormat);
['fmtText', 'fmtHtml', 'fmtJson'].forEach(id => {
  const el = $(id);
  if(el) el.addEventListener('click', () => setOutputFormat(id === 'fmtText' ? 'text' : id === 'fmtHtml' ? 'html' : 'json'));
});

$('downloadResult').addEventListener('click', () => {
  if(!lastResult){ setAppMessage('Generate a prompt first.'); return; }
  const ext = outputFormat === 'html' ? 'html' : outputFormat === 'json' ? 'json' : 'txt';
  const mime = outputFormat === 'html' ? 'text/html' : outputFormat === 'json' ? 'application/json' : 'text/plain';
  const blob = new Blob([$('result').value], { type: mime + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `promptify-${lastResult.isVideo ? 'video' : 'image'}-prompt.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ----------------------------------------------------
// Web replacements for the extension's context menu ("Open with Promptify Pro")
// A web page has no right-click menu, so instead:
//  1) paste an image/video link in the URL box above and press LOAD LINK, or
//  2) open the app with ?media=<link>&mode=video — e.g. a bookmark or shared link.
// ----------------------------------------------------
const loadUrlBtn = $('loadUrl');
if(loadUrlBtn){
  const doLoadUrl = async () => {
    const url = $('mediaUrl').value.trim();
    if(!url){ setAppMessage('Paste an image or video link first.'); return; }
    try { await useMediaUrl(url, currentMode); }
    catch(e){ setAppMessage(e.message); }
  };
  loadUrlBtn.addEventListener('click', doLoadUrl);
  $('mediaUrl').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); doLoadUrl(); } });
}

// Proxy settings UI wiring (v2.9.0)
(function initProxyUI(){
  const modeEl = $('proxyMode');
  const urlEl = $('proxyUrl');
  if(!modeEl) return;
  modeEl.value = ['off','public','custom'].includes(proxyMode) ? proxyMode : 'off';
  if(urlEl) urlEl.value = customProxyUrl;
  saveProxySettings();
  modeEl.addEventListener('change', () => {
    proxyMode = modeEl.value;
    saveProxySettings();
    setAppMessage(proxyMode === 'off' ? 'Proxy off — direct loading only.'
      : proxyMode === 'public' ? 'Public proxy on — blocked links will retry via AllOrigins.'
      : 'My proxy on — blocked links will retry via your proxy URL.', true);
  });
  if(urlEl) urlEl.addEventListener('change', () => { customProxyUrl = urlEl.value.trim(); saveProxySettings(); });
})();

// Deep-link support: ?media=<url>&mode=image|video
(async () => {
  const params = new URLSearchParams(location.search);
  const media = params.get('media');
  if(media){
    const mode = params.get('mode');
    if(mode === 'video' || mode === 'image') setMode(mode);
    try { await useMediaUrl(media, currentMode); }
    catch(e){ setAppMessage(e.message); }
  }
})();


  // Send generated prompt to Motion Creator
  const btnSend = $('btnSendToMotion');
  if (btnSend) {
    btnSend.addEventListener('click', () => {
      const text = ($('result') && $('result').value) || '';
      if (!text) {
        setAppMessage('No prompt generated yet to send.', true);
        return;
      }
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'PROMPTIFY_TO_MOTION', prompt: text }, '*');
        }
      } catch (e) {}
      setAppMessage('✓ Prompt sent directly to Motion Creator!', false);
    });
  }
