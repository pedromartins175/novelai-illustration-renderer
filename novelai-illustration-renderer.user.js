// ==UserScript==
// @name         NovelAI Illustration Renderer
// @namespace    https://novelai.net/
// @version      5.8.0
// @homepageURL  https://github.com/pedromartins175/novelai-illustration-renderer
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/novelai-illustration-renderer.user.js
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/novelai-illustration-renderer.user.js
// @description  Part 2 of Story Illustrator. Generates the images requested by the NovelAI "Story Illustrator" script and shows them in its "🎨 Illustration" window – never inside the story.
// @match        https://novelai.net/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_registerMenuCommand
// @connect      image.novelai.net
// @connect      api.novelai.net
// @connect      text.novelai.net
// @connect      127.0.0.1
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // Lines written by the NovelAI script into its window:
  //   [[illustration-request:ID]] {…settings…}   -> generate and show this image
  //   [[illustration-viewer]]                    -> just show the image history
  const LINE_RE = /^\s*\[\[illustration-(request:([a-z0-9]+)|viewer)\]\]\s*(\{[\s\S]*\})?\s*$/;
  const HISTORY_LIMIT = 200;

  // ---------------------------------------------------------------
  // Settings (Violentmonkey menu)
  // ---------------------------------------------------------------
  GM_registerMenuCommand('Visual novel text on/off', () => {
    GM_setValue('vnText', !(GM_getValue('vnText', false) === true));
    alert('Visual novel text is now ' + (GM_getValue('vnText', false) ? 'ON' : 'OFF') + '.');
    try { renderAll(); } catch (e) { /* not ready yet */ }
  });
  GM_registerMenuCommand('🗺 Map of the story (click a place to go there)', () => {
    try { openMap(); } catch (e) { alert('Open a story first.'); }
  });
  GM_registerMenuCommand('💾 Save the scenes on this computer', () => {
    try { if (!lb) { const v = liveViewer(); openLightbox(null, v ? v.dataset.current : null, null, v); } openSaveCard(); } catch (e) { alert('Open a story first.'); }
  });
  GM_registerMenuCommand('📱 Picture bar (picture + characters only) on/off', () => {
    try { if (lb && lb.mini) closeMini(); else openMini(); } catch (e) { alert('Open a story with the 🎨 Illustration panel first.'); }
  });
  GM_registerMenuCommand('Visual novel: paragraphs to show', () => {
    const v = prompt('How many of the last story paragraphs should the visual novel text show? (1–30)',
      String(GM_getValue('vnParagraphs', 3)));
    if (v === null) return;
    const n = parseInt(v, 10);
    if (!n || n < 1) { alert('Please type a number from 1 to 30.'); return; }
    try { setVnParagraphs(n); } catch (e) { GM_setValue('vnParagraphs', Math.min(30, n)); }
  });
  GM_registerMenuCommand('Visual novel: your turn (off / text adventure / storyteller)', () => {
    const order = ['off', 'adventure', 'storyteller'];
    const cur = GM_getValue('vnInput', 'off');
    const next = order[(Math.max(0, order.indexOf(cur)) + 1) % order.length];
    GM_setValue('vnInput', next);
    alert('Your turn is now: ' + { off: 'off', adventure: 'Text adventure', storyteller: 'Storyteller' }[next]);
    try { renderAll(); } catch (e) { /* not ready yet */ }
  });
  GM_registerMenuCommand('Visual novel: keys to advance the text', () => {
    const v = prompt(
      'Keys that advance the visual-novel text, separated by commas.\n' +
      'Examples: Enter, ArrowRight, Space, ArrowDown, z\n(Leave empty to restore: ' + DEFAULT_VN_KEYS + ')',
      String(GM_getValue('vnKeys', DEFAULT_VN_KEYS))
    );
    if (v === null) return;
    GM_setValue('vnKeys', v.trim() || DEFAULT_VN_KEYS);
    alert('Keys to advance the text: ' + (v.trim() || DEFAULT_VN_KEYS));
  });
  // ---------------------------------------------------------------
  // Which NovelAI account to use
  // ---------------------------------------------------------------
  // Normally the account you are logged in with on novelai.net is used automatically.
  // A pasted Persistent API Token (optional) takes priority.
  const looksLikeToken = (v) => typeof v === 'string' &&
    (/^pst-[A-Za-z0-9_-]{20,}$/.test(v) || /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v));

  function findTokenIn(value, depth) {
    if (depth > 4 || value == null) return null;
    if (typeof value === 'string') {
      if (looksLikeToken(value)) return value;
      if (value.length < 200000 && /^[\[{]/.test(value.trim())) {
        try { return findTokenIn(JSON.parse(value), depth + 1); } catch (e) { return null; }
      }
      return null;
    }
    if (typeof value === 'object') {
      // the usual field names first
      for (const k of ['auth_token', 'authToken', 'accessToken', 'access_token', 'token']) {
        if (looksLikeToken(value[k])) return value[k];
      }
      for (const k of Object.keys(value)) {
        const found = findTokenIn(value[k], depth + 1);
        if (found) return found;
      }
    }
    return null;
  }

  // Looks for the login NovelAI keeps in this browser (the "session" entry first).
  function sessionToken() {
    for (const store of [window.localStorage, window.sessionStorage]) {
      try {
        const keys = Object.keys(store).sort((a, b) => (/session/i.test(b) ? 1 : 0) - (/session/i.test(a) ? 1 : 0));
        for (const k of keys) {
          const found = findTokenIn(store.getItem(k), 0);
          if (found) return found;
        }
      } catch (e) { /* storage not readable */ }
    }
    return '';
  }

  // 🔑 Accounts: pictures can be made with any saved NovelAI account (a Persistent API Token),
  // or with the account logged in on novelai.net. Pick one in the 🔑 drop-down menu.
  const getAccounts = () => { const a = GM_getValue('accounts', null); return Array.isArray(a) ? a.filter((x) => x && x.id && x.token) : []; };
  (function moveOldToken() { // the single pasted token of older versions becomes a saved account
    const t = String(GM_getValue('token', '') || '').trim();
    if (!t) return;
    const a = getAccounts();
    let acc = a.find((x) => x.token === t);
    if (!acc) { acc = { id: 'a' + Date.now().toString(36), name: 'Pasted token', token: t }; a.push(acc); GM_setValue('accounts', a); }
    GM_setValue('account', acc.id);
    GM_setValue('token', '');
  })();
  const currentAccount = () => { const id = GM_getValue('account', ''); return id ? getAccounts().find((x) => x.id === id) || null : null; };
  const savedToken = () => { const a = currentAccount(); return a ? a.token : ''; };
  const authToken = () => savedToken() || sessionToken();
  const accountName = () => { const a = currentAccount(); return a ? a.name : 'the logged-in account'; };

  // Anlas and plan of an account, for the menu (best effort, cached for a minute).
  const anlasCache = new Map(); // token -> { at, text }
  function fetchAnlas(token) {
    return new Promise((resolve) => {
      if (!token) { resolve(''); return; }
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://api.novelai.net/user/subscription',
        headers: { Authorization: 'Bearer ' + token },
        timeout: 15000,
        onload: (r) => {
          if (r.status === 401 || r.status === 403) { resolve('⚠️ login not accepted'); return; }
          try {
            const j = JSON.parse(r.responseText);
            const t = j.trainingStepsLeft || {};
            const n = (Number(t.fixedTrainingStepsLeft) || 0) + (Number(t.purchasedTrainingSteps) || 0);
            const tier = ['Paper', 'Tablet', 'Scroll', 'Opus'][j.tier] || '';
            resolve(r.status === 200 ? n.toLocaleString('en-US') + ' Anlas' + (tier ? ' · ' + tier : '') : '');
          } catch (e) { resolve(''); }
        },
        onerror: () => resolve(''),
        ontimeout: () => resolve(''),
      });
    });
  }
  async function anlasFor(token, fresh) {
    const c = anlasCache.get(token);
    if (c && !fresh && Date.now() - c.at < 60000) return c.text;
    const text = await fetchAnlas(token);
    anlasCache.set(token, { at: Date.now(), text });
    return text;
  }

  // In the desktop app prompt() comes from the app (browser windows have their own).
  const askText = (w, message, value) => (typeof window.__storyIllustratorPrompt === 'function'
    ? window.__storyIllustratorPrompt(message, value) : w.prompt(message, value));
  const accountSelects = new Set();
  function fillAccountSelect(sel, fresh) {
    const accs = getAccounts();
    const cur = currentAccount();
    const d = sel.ownerDocument;
    sel.textContent = '';
    const add = (v, t, tok) => {
      const op = d.createElement('option');
      op.value = v;
      op.textContent = t;
      sel.appendChild(op);
      if (tok) anlasFor(tok, fresh).then((x) => { if (x && op.isConnected) op.textContent = t + ' – ' + x; });
    };
    add('', '👤 Logged-in account', sessionToken());
    for (const a of accs) add(a.id, '🔑 ' + a.name, a.token);
    add('+add', '➕ Add an account…');
    if (cur) { add('+rename', '✏️ Rename "' + cur.name + '"…'); add('+remove', '🗑 Remove "' + cur.name + '"'); }
    sel.value = cur ? cur.id : '';
    sel.title = 'NovelAI account used to make pictures: ' + (cur ? cur.name : 'the account logged in here');
  }
  function refreshAccountSelects() {
    for (const s of [...accountSelects]) { if (s.isConnected) fillAccountSelect(s); else accountSelects.delete(s); }
  }
  function addAccountFlow(win) {
    const w = win || window;
    const token = (askText(w, 'Paste the Persistent API Token of the other NovelAI account.\n' +
      '(Log in to that account on novelai.net → User Settings → Account → Get Persistent API Token.)\n' +
      'It stays in this browser only.', '') || '').trim();
    if (!token) return null;
    if (!/^pst-/.test(token) && !looksLikeToken(token)) { w.alert('That does not look like a NovelAI token (it usually starts with "pst-").'); return null; }
    const accs = getAccounts();
    const same = accs.find((x) => x.token === token);
    if (same) { GM_setValue('account', same.id); return same; }
    const name = (askText(w, 'A name for this account (e.g. Main, Second):', 'Account ' + (accs.length + 1)) || '').trim() || 'Account ' + (accs.length + 1);
    const acc = { id: 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), name: name.slice(0, 40), token };
    accs.push(acc);
    GM_setValue('accounts', accs);
    GM_setValue('account', acc.id);
    return acc;
  }
  // The 🔑 drop-down menu (in the picture bar and the visual novel tools).
  function accountSelect() {
    const sel = document.createElement('select');
    sel.className = 'nai-il-acct';
    sel.addEventListener('click', (e) => e.stopPropagation());
    sel.addEventListener('focus', () => { if (!sel._busy) { sel._busy = true; fillAccountSelect(sel, true); setTimeout(() => { sel._busy = false; }, 1500); } });
    sel.addEventListener('change', () => {
      const w = sel.ownerDocument.defaultView || window;
      const cur = currentAccount();
      const v = sel.value;
      if (v === '+add') addAccountFlow(w);
      else if (v === '+rename' && cur) {
        const n = (askText(w, 'New name for "' + cur.name + '":', cur.name) || '').trim();
        if (n) GM_setValue('accounts', getAccounts().map((x) => (x.id === cur.id ? { ...x, name: n.slice(0, 40) } : x)));
      } else if (v === '+remove' && cur) {
        if (w.confirm('Remove the account "' + cur.name + '" from this list? (The account itself is not touched.)')) {
          GM_setValue('accounts', getAccounts().filter((x) => x.id !== cur.id));
          GM_setValue('account', '');
        }
      } else if (!v.startsWith('+')) GM_setValue('account', v);
      refreshAccountSelects();
    });
    accountSelects.add(sel);
    fillAccountSelect(sel);
    return sel;
  }

  GM_registerMenuCommand('Account: check which login is used', () => {
    const a = currentAccount();
    if (a) alert('Pictures use the saved account "' + a.name + '".\n(Change it in the 🔑 menu next to the picture.)');
    else if (sessionToken()) alert('Using the NovelAI account you are logged in with in this browser. No token needed.');
    else alert('No NovelAI login found. Log in to novelai.net in this browser, or add an account in the 🔑 menu next to the picture.');
  });
  GM_registerMenuCommand('Account: use my logged-in account', () => {
    GM_setValue('account', '');
    refreshAccountSelects();
    alert(sessionToken() ? 'OK – your logged-in NovelAI account will be used.' : 'No NovelAI login was found in this browser. Log in to novelai.net first.');
  });
  GM_registerMenuCommand('Visual novel: letter-by-letter text on/off', () => {
    GM_setValue('vnTypewriter', GM_getValue('vnTypewriter', false) !== true);
    alert('Letter-by-letter text is now ' + (GM_getValue('vnTypewriter', false) ? 'ON' : 'OFF (text appears instantly)') + '.');
  });
  GM_registerMenuCommand('🎭 Layered VN: automatic backgrounds on/off', () => {
    GM_setValue('vnAutoBg', !vnAutoBg());
    alert('Automatic backgrounds: ' + (vnAutoBg() ? 'on' : 'off'));
  });
  GM_registerMenuCommand('🎭 Layered VN: automatic character sprites on/off', () => {
    GM_setValue('vnAutoSprites', !vnAutoSprites());
    alert('Automatic character sprites: ' + (vnAutoSprites() ? 'on' : 'off'));
  });
  GM_registerMenuCommand('🎭 Layered VN: prepare emotions in advance on/off', () => {
    GM_setValue('vnPrefetch', !vnPrefetch());
    alert('Prepare the emotions a scene needs before they appear: ' + (vnPrefetch() ? 'on' : 'off') +
      '\n(Off = an emotion is only made when it is on screen – fewer Anlas, more waiting.)');
  });
  GM_registerMenuCommand('🎭 Layered VN: delete all saved backgrounds and sprites', () => {
    if (!confirm('Delete every saved background and character sprite in this browser? They will be made again when needed (this costs Anlas). Your full pictures are not touched.')) return;
    clearAssets().then(() => alert('Deleted. New ones will be made as the story needs them.'));
  });
  GM_registerMenuCommand('Open the visual novel window', () => {
    try { openVnWindow(null); } catch (e) { alert('Open NovelAI with an illustration first.'); }
  });
  GM_registerMenuCommand('Account: add another NovelAI account (API token)', () => {
    const acc = addAccountFlow(window);
    refreshAccountSelects();
    if (acc) alert('Saved – "' + acc.name + '" is now used for pictures. Switch accounts in the 🔑 menu next to the picture.');
  });

  // ---------------------------------------------------------------
  // Image storage (IndexedDB on novelai.net, this browser only)
  // ---------------------------------------------------------------
  const dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open('story-illustrator-images', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('images');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  function dbDo(mode, fn) {
    return dbPromise.then((db) => new Promise((res, rej) => {
      const tx = db.transaction('images', mode);
      const r = fn(tx.objectStore('images'));
      tx.oncomplete = () => res(r && r.result);
      tx.onerror = () => rej(tx.error);
    }));
  }
  const dbGet = (id) => dbDo('readonly', (s) => s.get(id)).then((v) => v || null);
  const dbPut = (id, blob) => dbDo('readwrite', (s) => s.put(blob, id));
  const dbDel = (id) => dbDo('readwrite', (s) => s.delete(id));

  // History: [{ id, data, t }] oldest first
  // Kept in memory (re-read from storage every few seconds, in case another NovelAI tab changed it).
  let historyCache = null;
  let historyAt = 0;
  const getHistory = () => {
    if (!historyCache || Date.now() - historyAt > 3000) { historyCache = GM_getValue('history', []); historyAt = Date.now(); }
    return historyCache.slice();
  };
  // The newest picture of the story's current moment (redrawn older 📚 scenes don't count).
  // 📖 Each story has its own pictures: a picture carries the story it was made for, and only those count as "the latest".
  // (Pictures from before this was added are given to the story that is open the first time.)
  let histStamped = false;
  function stampHistory() {
    if (histStamped) return;
    const k = storySure();
    if (!k) return;
    histStamped = true;
    if (GM_getValue('histPerStory', false)) return;
    GM_setValue('histPerStory', true);
    const h = getHistory();
    let dirty = false;
    for (const e of h) if (e && e.k === undefined) { e.k = k; dirty = true; }
    if (dirty) setHistory(h);
  }
  // (only when the story can be told for sure – see storyKey; with an older NovelAI script pictures are not sorted by story)
  const storySure = () => { const k = storyKey(); return storyKeySolid ? k : ''; };
  const latestEntry = (h) => {
    stampHistory();
    const k = storySure();
    for (let i = h.length - 1; i >= 0; i--) { const e = h[i]; if (e.data && e.data.redraw) continue; if (k && e.k && e.k !== k) continue; return e; }
    return null;
  };
  // the text of the latest generation, likewise
  const vnGenGet = () => { const g = GM_getValue('vnGen', null); const k = storySure(); return g && g.k && k && g.k !== k ? null : g; };
  const vnGenSet = (g) => GM_setValue('vnGen', g ? { ...g, k: storyKey() || '' } : g);
  function setHistory(h) {
    while (h.length > HISTORY_LIMIT) dbDel(h.shift().id).catch(() => {});
    GM_setValue('history', h);
    historyCache = h.slice();
    historyAt = Date.now();
  }
  function addToHistory(id, data, asked) {
    const h = getHistory().filter((e) => e.id !== id);
    const e = { id, data, t: Date.now(), k: storyKey() || '' };
    if (asked) e.q = asked; // when the picture was asked for (it arrives much later)
    h.push(e);
    setHistory(h);
  }
  // From when a text counts as newer than a picture: a little after the picture was asked for – not from when it arrived,
  // because a slow picture can arrive after the next turn was already written.
  const pictureSince = (e) => (e.q ? Math.min(e.t, e.q + 4000) : e.t);

  // ---------------------------------------------------------------
  // NovelAI image API
  // ---------------------------------------------------------------
  // 🎨 NovelAI's own quality tags and negative presets per model – written into the prompt the way the NovelAI site
  // (and NAI Studio) do it. q: false = no quality tags; uc: 'heavy' (default), 'light' or 'none'.
  const IMG_HEAVY5 = 'nsfw, lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page';
  const IMG_PRESETS = [
    [/^nai-diffusion-5/, { group: 'v5', q: 'very aesthetic, masterpiece, no text', heavy: IMG_HEAVY5,
      light: 'nsfw, lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts, 0::ai-generated::' }],
    [/^nai-diffusion-4-5-curated/, { group: 'v4.5', q: 'location, masterpiece, no text, -0.8::feet::, rating:general',
      heavy: 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, negative space, blank page',
      light: 'blurry, lowres, upscaled, artistic error, scan artifacts, jpeg artifacts, logo, too many watermarks, negative space, blank page' }],
    [/^nai-diffusion-4-5/, { group: 'v4.5', q: 'location, very aesthetic, masterpiece, no text',
      heavy: 'nsfw, lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page',
      light: 'nsfw, lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, multiple views, very displeasing, too many watermarks, negative space, blank page' }],
    [/^nai-diffusion-4-curated/, { group: 'v4', legacyUc: true, q: 'rating:general, amazing quality, very aesthetic, absurdres',
      heavy: 'blurry, lowres, error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, logo, dated, signature, multiple views, gigantic breasts',
      light: 'blurry, lowres, error, worst quality, bad quality, jpeg artifacts, very displeasing, logo, dated, signature' }],
    [/^nai-diffusion-4/, { group: 'v4', legacyUc: true, q: 'no text, best quality, very aesthetic, absurdres',
      heavy: 'nsfw, blurry, lowres, error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, multiple views, logo, too many watermarks, white blank page, blank page',
      light: 'nsfw, blurry, lowres, error, worst quality, bad quality, jpeg artifacts, very displeasing, white blank page, blank page' }],
    [/^nai-diffusion-(furry-3|3-furry)/, { group: 'v3', q: '{best quality}, {amazing quality}',
      heavy: 'nsfw, {{worst quality}}, [displeasing], {unusual pupils}, guide lines, {{unfinished}}, {bad}, url, artist name, {{tall image}}, mosaic, {sketch page}, comic panel, impact (font), [dated], {logo}, ych, {what}, {where is your god now}, {distorted text}, repeated text, {floating head}, {1994}, {widescreen}, absolutely everyone, sequence, {compression artifacts}, hard translated, {cropped}, {commissioner name}, unknown text, high contrast',
      light: 'nsfw, {worst quality}, guide lines, unfinished, bad, url, tall image, widescreen, compression artifacts, unknown text' }],
    [/^nai-diffusion-3/, { group: 'v3', q: 'best quality, amazing quality, very aesthetic, absurdres',
      heavy: 'nsfw, lowres, {bad}, error, fewer, extra, missing, worst quality, jpeg artifacts, bad quality, watermark, unfinished, displeasing, chromatic aberration, signature, extra digits, artistic error, username, scan, [abstract]',
      light: 'nsfw, lowres, jpeg artifacts, worst quality, watermark, blurry, very displeasing' }],
  ];
  function imgPreset(model) {
    const f = IMG_PRESETS.find(([re]) => re.test(model));
    return f ? f[1] : null;
  }
  // the quality tags go at the end of the prompt, once (NAI Studio's addQuality)
  function imgAddQuality(prompt, q) {
    if (!q) return prompt;
    const base = String(prompt || '').replace(/[\s,.]+$/, '');
    if (base.endsWith(q)) return base;
    return base ? base + ', ' + q : q;
  }
  // the preset first, then your own negative prompt; "nsfw" leaves the negative when the prompt asks for it (NAI Studio's mergeUc)
  function imgMergeUc(preset, user, prompt) {
    user = String(user || '').trim();
    const have = new Set(splitTagsLower(user));
    const pre = String(preset || '').split(',').map((t) => t.trim()).filter((t) => t && !have.has(t.toLowerCase()));
    let uc = [pre.join(', '), user].filter(Boolean).join(', ');
    if (/(?<![\w-])nsfw(?![\w-])/.test(prompt)) uc = uc.split(',').map((t) => t.trim()).filter((t) => t && t !== 'nsfw').join(', ');
    return uc;
  }
  function splitTagsLower(s) { return String(s || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean); }

  function callImageApi(m) {
    const model = m.m || 'nai-diffusion-4-5-full';
    const pre = imgPreset(model);
    const ucKey = ['heavy', 'light', 'none'].includes(m.uc) ? m.uc : 'heavy';
    const qualityOn = m.q !== false;
    // ✏️ the script sends the preset texts as you edited them (qt / ut); without them NovelAI's own are used
    const qText = typeof m.qt === 'string' ? m.qt : pre ? pre.q : '';
    const ucText = typeof m.ut === 'string' ? m.ut : pre && ucKey !== 'none' ? pre[ucKey] : '';
    const prompt = qualityOn && qText ? imgAddQuality(m.p || '', qText) : (m.p || '');
    const neg = ucText ? imgMergeUc(ucText, m.n || '', prompt) : (m.n || '');
    const seed = Number.isFinite(m.s) && m.s !== null ? m.s : Math.floor(Math.random() * 4294967295);
    const sampler = m.sa || 'k_euler_ancestral';
    const parameters = {
      params_version: 4,
      width: m.w || 832,
      height: m.h || 1216,
      scale: m.sc ?? 5,
      sampler,
      steps: m.st || 28,
      n_samples: 1,
      seed,
      ucPresetId: pre ? ucKey : 'none',
      qualityPresetId: qualityOn ? 'standard' : 'none',
      autoSmea: false,
      cfg_rescale: m.cr || 0,
      skip_cfg_above_sigma: null,
      dynamic_thresholding: false,
      legacy: false, legacy_v3_extend: false, add_original_image: true,
      controlnet_strength: 1,
      negative_prompt: neg,
      image_format: 'png',
    };
    // the website's sampler settings: Karras, and for Euler Ancestral the fixed (non-legacy) noise
    if (!['k_dpm_fast', 'ddim_v3'].includes(sampler)) parameters.noise_schedule = sampler === 'k_dpm_2' ? 'exponential' : 'karras';
    if (sampler === 'k_euler_ancestral') { parameters.deliberate_euler_ancestral_bug = false; parameters.prefer_brownian = true; }
    if (pre && pre.group === 'v5') Object.assign(parameters, { straight_alpha: true, tag_hint_qt: 1, tag_hint_uc_preset: 2 });
    else if (pre && pre.group === 'v4.5') Object.assign(parameters, { tag_hint_qt: 1, tag_hint_uc_preset: 2 });
    if (model.startsWith('nai-diffusion-3') || model.startsWith('nai-diffusion-furry')) { parameters.sm = false; parameters.sm_dyn = false; }
    const chars = Array.isArray(m.c) ? m.c.filter((c) => c && c.p) : [];
    let input = prompt;
    if (model.startsWith('nai-diffusion-3') || model.startsWith('nai-diffusion-furry')) {
      if (chars.length) input = imgAddQuality([m.p || '', ...chars.map((c) => c.p)].filter(Boolean).join(', '), qualityOn ? qText : '');
    } else {
      // 🎬 positions from the director step (left … right); without them NovelAI places the characters itself
      const coords = chars.length > 0 && chars.every((c) => typeof c.x === 'number');
      const at = (c) => (coords ? { x: Math.min(0.9, Math.max(0.1, c.x)), y: typeof c.y === 'number' ? c.y : 0.5 } : { x: 0.5, y: 0.5 });
      const legacyUc = !!(pre && pre.legacyUc);
      Object.assign(parameters, {
        use_coords: coords,
        legacy_uc: legacyUc,
        characterPrompts: chars.map((c) => ({ prompt: c.p, uc: c.u || '', center: at(c), enabled: true })),
        v4_prompt: {
          caption: { base_caption: prompt, char_captions: chars.map((c) => ({ char_caption: c.p, centers: [at(c)] })) },
          use_coords: coords,
          use_order: true,
        },
        v4_negative_prompt: {
          caption: { base_caption: neg, char_captions: chars.map((c) => ({ char_caption: c.u || '', centers: [at(c)] })) },
          legacy_uc: legacyUc,
        },
      });
    }
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'POST',
        url: 'https://image.novelai.net/ai/generate-image',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken() },
        data: JSON.stringify({ input, model, action: 'generate', parameters }),
        responseType: 'arraybuffer',
        timeout: 180000,
        onload: (res) => {
          if (res.status >= 200 && res.status < 300) return resolve(res.response);
          let msg = '';
          try { msg = new TextDecoder().decode(res.response); } catch (e) { /* ignore */ }
          if (res.status === 401 || res.status === 403) {
            reject(new Error(savedToken()
              ? 'NovelAI did not accept the account "' + accountName() + '" – its token may be old: remove it in the 🔑 menu and add it again, or pick another account.'
              : 'NovelAI did not accept your login – reload novelai.net (log in again if needed) and press Regenerate.'));
            return;
          }
          if (res.status === 402) {
            reject(new Error('Not enough Anlas on ' + (savedToken() ? 'the account "' + accountName() + '"' : 'your account') +
              ' for this picture – pick another account in the 🔑 menu, or use settings that are free on Opus (normal size, 28 steps or less). (' + msg.slice(0, 160) + ')'));
            return;
          }
          if (res.status === 429) {
            reject(new Error('NovelAI is busy or this account is making pictures too fast – wait a moment and press 🔄 Try again. (' + msg.slice(0, 160) + ')'));
            return;
          }
          reject(new Error('HTTP ' + res.status + ' ' + msg.slice(0, 200)));
        },
        onerror: () => reject(new Error('Network error')),
        ontimeout: () => reject(new Error('Timed out')),
      });
    });
  }

  async function firstFileFromZip(buffer) {
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== 0x04034b50) return new Blob([buffer], { type: 'image/png' });
    const method = view.getUint16(8, true);
    let compSize = view.getUint32(18, true);
    const start = 30 + view.getUint16(26, true) + view.getUint16(28, true);
    if (compSize === 0) {
      for (let i = buffer.byteLength - 22; i >= 0; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
          compSize = view.getUint32(view.getUint32(i + 16, true) + 20, true);
          break;
        }
      }
    }
    const data = new Uint8Array(buffer, start, compSize);
    if (method === 0) return new Blob([data], { type: 'image/png' });
    if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Blob([await new Response(stream).arrayBuffer()], { type: 'image/png' });
    }
    throw new Error('Unsupported zip compression ' + method);
  }

  // id -> { state: 'loading' | 'error', msg }
  const RENDERER_VERSION = (typeof GM_info !== 'undefined' && GM_info && GM_info.script && GM_info.script.version) || '4.86.0';
  const jobs = new Map();

  // ---------------------------------------------------------------
  // ❗ When a picture could not be made, the last picture stays and a red "!" shows in its corner.
  // Image errors come from here (e.g. no Anlas); errors of the NovelAI script's steps (e.g. the AI ran out
  // of tokens) come from its hidden "[[illustration-error]]" line.
  // ---------------------------------------------------------------
  const ERROR_MARK = '[[illustration-error]]';
  let errorEl = null;
  function readScriptError() {
    if (errorEl && !errorEl.isConnected) errorEl = null; // found by the page scan (scan())
    if (!errorEl) return null;
    errorEl.style.display = 'none';
    if (!errorEl.textContent.trim().startsWith(ERROR_MARK)) { errorEl = null; return null; } // cleared
    try { return JSON.parse(errorEl.textContent.trim().slice(ERROR_MARK.length)); } catch (e) { return null; }
  }
  // The error to show for a viewer right now: its failed picture, else the script's newest error.
  function currentError(v) {
    const id = v && v.dataset.current;
    const job = id ? jobs.get(id) : null;
    if (job && job.state === 'error') return { kind: 'image', id, msg: job.msg, data: job.data, sceneId: job.sceneId };
    const se = readScriptError();
    if (!se || !se.at || se.at <= GM_getValue('errDismissedAt', 0)) return null;
    const last = latestEntry(getHistory());
    if (last && last.t > se.at) return null; // a picture was made after it
    return { kind: 'script', msg: se.m || 'The NovelAI script could not make the picture.', at: se.at };
  }
  // Adds (or removes) the "!" on a picture frame.
  function setErrorMark(frame, v) {
    if (!frame) return;
    const err = currentError(v);
    let mark = frame.querySelector(':scope > .nai-il-errmark');
    const sig = err ? err.kind + '|' + err.msg : '';
    if (!err) { if (mark) mark.remove(); const pop = frame.querySelector(':scope > .nai-il-errpop'); if (pop) pop.remove(); return; }
    if (mark && mark._sig === sig) return;
    if (mark) mark.remove();
    const d = frame.ownerDocument;
    mark = d.createElement('button');
    mark.type = 'button';
    mark.className = 'nai-il-errmark';
    mark.textContent = '!';
    mark.title = 'The new picture could not be made – click for details';
    mark._sig = sig;
    mark.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const old = frame.querySelector(':scope > .nai-il-errpop');
      if (old) { old.remove(); return; }
      const pop = d.createElement('div');
      pop.className = 'nai-il-errpop';
      ['click', 'mousedown', 'keydown'].forEach((ev) => pop.addEventListener(ev, (x) => x.stopPropagation()));
      const t = d.createElement('div');
      t.textContent = '❗ ' + (err.kind === 'image' ? 'The picture could not be made: ' : '') + err.msg;
      pop.appendChild(t);
      const row = d.createElement('div');
      row.className = 'nai-il-errpop-row';
      const mk = (text, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', (x) => { x.preventDefault(); x.stopPropagation(); fn(); }); row.appendChild(b); };
      if (err.kind === 'image' && err.data) mk('🔄 Try again', () => { pop.remove(); jobs.delete(err.id); generate(err.id, err.data, err.sceneId); });
      mk('✕ Dismiss', () => {
        pop.remove();
        if (err.kind === 'image') {
          jobs.delete(err.id);
          const last = latestEntry(getHistory());
          if (v) v.dataset.current = last ? last.id : '';
        } else GM_setValue('errDismissedAt', err.at);
        renderAll();
      });
      pop.appendChild(row);
      frame.appendChild(pop);
    });
    frame.appendChild(mark);
  }
  function refreshErrorMarks() {
    document.querySelectorAll('.nai-il-viewer').forEach((v) => setErrorMark(v.querySelector('.nai-il-stage > .nai-il-frame'), v));
    if (lb && lb.frame && lb.sceneIdx === null && !lb.vnStage && lb.frame.querySelector('img')) setErrorMark(lb.frame, lb.viewer);
  }
  setInterval(refreshErrorMarks, 1500); // the script's errors arrive on their own

  async function generate(id, data, sceneId) {
    if (jobs.get(id) && jobs.get(id).state === 'loading') return;
    const asked = Date.now();
    if (!authToken()) {
      jobs.set(id, { state: 'error', data, sceneId, msg: 'No NovelAI login found – log in to novelai.net in this browser (or add an account in the 🔑 menu), then press 🔄 Try again.' });
      renderAll();
      return;
    }
    jobs.set(id, { state: 'loading' });
    renderAll();
    try {
      const blob = await firstFileFromZip(await callImageApi(data));
      await dbPut(id, blob);
      addToHistory(id, data, asked);
      try { attachImage(id, data, sceneId); } catch (e) { /* scenes are optional */ }
      jobs.delete(id);
    } catch (e) {
      jobs.set(id, { state: 'error', data, sceneId, msg: e.message });
    }
    renderAll();
  }

  // ---------------------------------------------------------------
  // Viewer inside the NovelAI "🎨 Illustration" window
  // ---------------------------------------------------------------
  // Where a page's security policy refuses <style> elements (the desktop app), the same rules are added another way.
  function ensureCss(el) {
    try {
      if (el.sheet) return;
      const d = el.ownerDocument;
      const sh = new d.defaultView.CSSStyleSheet();
      sh.replaceSync(el.textContent);
      d.adoptedStyleSheets = [...d.adoptedStyleSheets, sh];
    } catch (e) { /* keep the element */ }
  }
  const css = document.createElement('style');
  css.textContent = `
    .nai-il-viewer{display:flex;flex-direction:column;gap:8px;font:13px sans-serif;color:inherit;width:100%}
    .nai-il-viewer .nai-il-stage{display:flex;align-items:center;justify-content:center;min-height:200px;
      border-radius:8px;background:rgba(0,0,0,.25);overflow:hidden}
    .nai-il-viewer img{max-width:100%;max-height:55vh;object-fit:contain;display:block;cursor:zoom-in}
    .nai-il-viewer .nai-il-msg{padding:24px;text-align:center;opacity:.8;white-space:pre-wrap}
    .nai-il-viewer .nai-il-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
    select.nai-il-acct{max-width:260px;padding:5px 6px;border-radius:6px;border:1px solid rgba(255,255,255,.2);
      background:#24243a;color:#eee;font:12px sans-serif;cursor:pointer}
    .nai-il-tools select.nai-il-acct{width:100%;max-width:none;padding:7px 8px;font-size:13px}
    .nai-il-viewer .nai-il-bar button{padding:5px 9px;border-radius:6px;border:1px solid rgba(255,255,255,.2);
      background:rgba(255,255,255,.08);color:inherit;cursor:pointer;font:12px sans-serif}
    .nai-il-viewer .nai-il-bar button:disabled{opacity:.35;cursor:default}
    .nai-il-viewer .nai-il-count{opacity:.7;margin:0 4px}
    .nai-il-viewer details{opacity:.75;font-size:11px}
    .nai-il-viewer details p{margin:4px 0;word-break:break-word}
    .nai-il-frame{position:relative;display:inline-block;max-width:100%;line-height:0}
    /* ❗ a new picture could not be made */
    .nai-il-errmark{position:absolute;right:8px;bottom:8px;z-index:120;width:30px;height:30px;padding:0;border-radius:50%;
      border:2px solid #fff;background:#d62828;color:#fff;font:900 18px/26px sans-serif;text-align:center;cursor:pointer;
      box-shadow:0 2px 8px rgba(0,0,0,.6);animation:nai-il-errpulse 1.6s ease-in-out 3}
    .nai-il-errmark:hover{background:#ef3b3b}
    @keyframes nai-il-errpulse{50%{transform:scale(1.18)}}
    .nai-il-errpop{position:absolute;right:8px;bottom:46px;z-index:121;width:min(340px,calc(100% - 16px));box-sizing:border-box;
      padding:10px 12px;border-radius:10px;background:rgba(30,10,14,.96);border:1px solid #d62828;color:#fff;
      font:13px/1.45 sans-serif;text-align:left;box-shadow:0 6px 20px rgba(0,0,0,.6);user-select:text;white-space:normal}
    .nai-il-errpop-row{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}
    .nai-il-errpop-row button{font:600 12px sans-serif;padding:5px 10px;border-radius:6px;border:1px solid rgba(255,255,255,.3);
      background:rgba(255,255,255,.1);color:#fff;cursor:pointer}
    .nai-il-vn{position:absolute;left:3%;right:3%;bottom:3%;max-height:42%;box-sizing:border-box;
      padding:.7em 1em 1.3em;border-radius:.6em;background:rgba(10,10,25,.78);border:1px solid rgba(255,255,255,.25);
      box-shadow:0 2px 12px rgba(0,0,0,.5);color:#f4f4f8;font-family:Georgia,'Times New Roman',serif;line-height:1.45;
      font-size:12px;overflow:hidden;cursor:pointer;user-select:none;text-shadow:0 1px 2px #000;white-space:pre-wrap}
    .nai-il-vn .nai-il-vn-tag{position:absolute;right:.8em;bottom:.3em;font:10px sans-serif;opacity:.7;text-shadow:none}
    .nai-il-vn .nai-il-vn-tag b{display:inline-block;animation:nai-il-blink 1s infinite}
    @keyframes nai-il-blink{50%{opacity:0}}
    .nai-il-lightbox .nai-il-frame{line-height:0}
    .nai-il-lightbox{position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.85);display:flex;
      align-items:center;justify-content:center;cursor:zoom-out}
    .nai-il-lightbox .nai-il-vn{font-size:18px}
    .nai-il-vn.nai-il-vn-turn{max-height:78%;cursor:default;overflow:auto}
    .nai-il-vn .nai-il-vn-editbtn{position:absolute;top:.35em;right:.5em;font:12px sans-serif;line-height:1;padding:.25em .45em;
      border-radius:.4em;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;cursor:pointer;
      opacity:.55;text-shadow:none}
    .nai-il-vn .nai-il-vn-editbtn:hover{opacity:1}
    .nai-il-vn.nai-il-vn-editing{max-height:85%;cursor:default;overflow:auto}
    .nai-il-vn-editing .nai-il-vn-editbtn,.nai-il-vn-turn .nai-il-vn-editbtn{display:none}
    .nai-il-vn-editor{display:flex;flex-direction:column;gap:.45em;user-select:text;white-space:normal}
    .nai-il-vn-editor textarea{width:100%;box-sizing:border-box;font:inherit;line-height:1.4;background:rgba(0,0,0,.45);color:#fff;
      border:1px solid rgba(255,255,255,.35);border-radius:.4em;padding:.45em .55em;resize:vertical;min-height:7em}
    .nai-il-vn-editor .nai-il-turn-row{display:flex;gap:.4em;flex-wrap:wrap;align-items:center}
    .nai-il-vn-editor button{font:600 .85em sans-serif;padding:.35em .8em;border-radius:.4em;border:1px solid rgba(255,255,255,.35);
      background:rgba(255,255,255,.14);color:#fff;cursor:pointer}
    .nai-il-vn-editor button.primary{background:rgba(245,243,194,.9);color:#1a1a2e;border-color:transparent}
    .nai-il-vn-editor .nai-il-vn-edit-hint{font:.8em sans-serif;opacity:.7}
    .nai-il-turn{display:flex;flex-direction:column;gap:.45em;user-select:text;white-space:normal}
    .nai-il-turn .nai-il-turn-title{font:600 .95em sans-serif;opacity:.85}
    .nai-il-turn textarea{width:100%;box-sizing:border-box;font:inherit;line-height:1.35;background:rgba(0,0,0,.45);color:#fff;
      border:1px solid rgba(255,255,255,.3);border-radius:.4em;padding:.4em .5em;resize:vertical;min-height:3.2em}
    .nai-il-turn .nai-il-turn-row{display:flex;gap:.4em;flex-wrap:wrap}
    .nai-il-turn button{font:600 .85em sans-serif;padding:.35em .8em;border-radius:.4em;border:1px solid rgba(255,255,255,.35);
      background:rgba(255,255,255,.14);color:#fff;cursor:pointer}
    .nai-il-turn button.primary{background:rgba(245,243,194,.9);color:#1a1a2e;border-color:transparent}
    .nai-il-turn .nai-il-turn-err{font:.85em sans-serif;color:#ffb0b0}
    .nai-il-turn .nai-il-turn-aim{align-items:center;font:.85em sans-serif}
    .nai-il-turn .nai-il-turn-voice button.on{background:#c0392b;border-color:#ff7b6b;animation:nai-il-rec 1.2s ease-in-out infinite}
    @keyframes nai-il-rec{50%{opacity:.6}}
    .nai-il-turn .nai-il-turn-voice button:disabled{opacity:.45;cursor:default}
    .nai-il-turn .nai-il-turn-aim button{padding:.25em .7em;font-weight:500;opacity:.8}
    .nai-il-turn .nai-il-turn-aim button:disabled{opacity:.25;cursor:default}
    .nai-il-turn .nai-il-turn-aim > span{min-width:5.6em}
    .nai-il-turn .nai-il-turn-aim button.on{background:#f5f3c2;color:#1a1a2e;border-color:transparent;opacity:1;font-weight:700}
    /* Full screen: configuration | image | characters (side by side when the image leaves room, else stacked) */
    .nai-il-lightbox{padding:12px;gap:12px;box-sizing:border-box}
    .nai-il-lightbox.nai-il-lb-h{flex-direction:row}
    .nai-il-lightbox.nai-il-lb-v{flex-direction:column}
    .nai-il-lightbox img{display:block;object-fit:contain;box-shadow:0 0 30px #000}
    .nai-il-lb-center{flex:1 1 0;min-width:0;min-height:0;align-self:stretch;display:flex;align-items:center;
      justify-content:center;position:relative;overflow:hidden}
    .nai-il-lb-side{flex:0 0 auto;display:flex;gap:8px;box-sizing:border-box;padding:10px;border-radius:12px;
      background:rgba(20,20,40,.6);border:1px solid rgba(255,255,255,.15);cursor:default;overflow:auto;
      scrollbar-width:thin}
    .nai-il-lb-h .nai-il-lb-side{flex-direction:column;width:var(--nai-il-side,180px);max-height:100%;align-self:center}
    .nai-il-lb-v .nai-il-lb-side{flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center;max-height:34%}
    .nai-il-lightbox .nai-il-tools button,.nai-il-lightbox .nai-il-tools a{font:600 13px sans-serif;padding:7px 10px;
      border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,.3);background:rgba(20,20,40,.85);color:#fff;
      line-height:1.2;text-decoration:none;display:flex;align-items:center;gap:6px;text-align:left;box-sizing:border-box}
    .nai-il-lightbox .nai-il-lb-tools{display:flex;gap:8px}
    .nai-il-lb-h .nai-il-lb-tools{flex-direction:column;align-items:stretch}
    .nai-il-lb-v .nai-il-lb-tools{flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center}
    .nai-il-lb-h .nai-il-tools button,.nai-il-lb-h .nai-il-tools a{width:100%}
    .nai-il-lightbox .nai-il-tools button:hover,.nai-il-lightbox .nai-il-tools a:hover{background:rgba(60,60,100,.95)}
    .nai-il-lightbox .nai-il-tools .nai-il-tool-msg{font:12px sans-serif;color:#ffd38a;line-height:1.25}
    .nai-il-lightbox .nai-il-tools .nai-il-tool-msg:empty{display:none}
    .nai-il-lb-h .nai-il-tools .nai-il-tool-msg{width:100%}
    .nai-il-lightbox.nai-il-compact .nai-il-tools button,.nai-il-lightbox.nai-il-compact .nai-il-tools a{justify-content:center;
      padding:8px 4px;font-size:18px}
    .nai-il-lightbox.nai-il-compact .nai-il-btn-label{display:none}
    .nai-il-lightbox.nai-il-compact .nai-il-tools .nai-il-tool-msg{font-size:10px}
    /* 🎭 layered visual novel */
    .nai-il-vnframe,.nai-il-lightbox .nai-il-vnframe{display:block;line-height:normal}
    .nai-il-vnstage{position:relative;isolation:isolate;overflow:hidden;border-radius:8px;background:linear-gradient(#1b1b33,#0b0b16);
      box-shadow:0 0 30px #000;cursor:default}
    .nai-il-vnstage img{box-shadow:none}
    .nai-il-vnbg,.nai-il-vncg{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:none!important;
      max-height:none!important;object-fit:cover;opacity:0;transition:opacity .6s}
    .nai-il-vnbg.on{opacity:1}
    .nai-il-vncg{object-fit:contain;background:#000;z-index:30;pointer-events:none}
    .nai-il-vncg.on{opacity:1}
    .nai-il-vnactors{position:absolute;inset:0;pointer-events:none}
    .nai-il-vnactor{position:absolute;bottom:0;height:92%;aspect-ratio:832/1216;transform:translateX(-50%);
      transition:filter .3s,transform .3s}
    .nai-il-vnactor img{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:none!important;
      max-height:none!important;object-fit:contain;object-position:bottom;opacity:0;transition:opacity .35s}
    .nai-il-vnactor img.on{opacity:1}
    .nai-il-vnactor.dim{filter:brightness(.6) saturate(.85)}
    .nai-il-vnactor.speaking{transform:translateX(-50%) scale(1.03);z-index:25!important}
    .nai-il-vnph{position:absolute;left:50%;bottom:30%;transform:translateX(-50%);width:3.2em;height:3.2em;border-radius:50%;
      display:flex;align-items:center;justify-content:center;font:700 1.4em sans-serif;color:#fff;opacity:.55;
      border:2px dashed rgba(255,255,255,.7);animation:nai-il-pulse 1.4s infinite}
    @keyframes nai-il-pulse{50%{opacity:.25}}
    .nai-il-vnchip{position:absolute;top:.6em;left:.6em;z-index:40;font:12px sans-serif;color:#fff;background:rgba(0,0,0,.6);
      padding:.35em .7em;border-radius:.5em;display:none;max-width:70%;line-height:1.3}
    .nai-il-vnchip.err{color:#ffb4a8}
    .nai-il-vnname{position:absolute;left:5%;z-index:41;font:700 1em sans-serif;color:#fff;padding:.25em .9em;border-radius:.45em .45em 0 0;
      text-shadow:0 1px 2px rgba(0,0,0,.6);display:none;line-height:1.3}
    .nai-il-vnstage .nai-il-vn{z-index:40;font-size:1em}
    /* 📚 scenes */
    .nai-il-scenebar{position:absolute;top:6px;left:50%;transform:translateX(-50%);z-index:150;display:flex;gap:4px;
      align-items:center;flex-wrap:wrap;justify-content:center;max-width:96%;box-sizing:border-box;padding:4px 6px;border-radius:10px;
      background:rgba(10,10,25,.75);border:1px solid rgba(255,255,255,.2);font:12px sans-serif;color:#fff;opacity:.5;
      transition:opacity .2s;cursor:default;line-height:1.2}
    .nai-il-scenebar:hover,.nai-il-scenebar.past{opacity:1}
    .nai-il-scenebar button{font:600 12px sans-serif;padding:4px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.25);
      background:rgba(255,255,255,.1);color:#fff;cursor:pointer;line-height:1.2}
    .nai-il-scenebar button:hover:not(:disabled){background:rgba(255,255,255,.22)}
    .nai-il-scenebar button:disabled{opacity:.35;cursor:default}
    .nai-il-scenebar .nai-il-sb-label{padding:0 4px;white-space:nowrap}
    .nai-il-scenebar .nai-il-sb-msg{color:#ffd38a;white-space:normal}
    .nai-il-scenebar .nai-il-sb-msg:empty{display:none}
    .nai-il-scene-empty{width:min(560px,80vw);aspect-ratio:832/1216;max-height:80vh;box-sizing:border-box;padding:24px;
      background:linear-gradient(#1b1b33,#0b0b16);border-radius:8px;color:#ccc;font:15px sans-serif;line-height:1.5;text-align:center}
    .nai-il-cedit.nai-il-scenes-card{width:min(560px,94%)}
    .nai-il-scenes{display:flex;flex-direction:column;gap:5px;max-height:55vh;overflow:auto;scrollbar-width:thin}
    .nai-il-cedit .nai-il-scenes button.nai-il-scene-row{display:flex;gap:8px;align-items:center;text-align:left;padding:5px;
      font:12px sans-serif;width:100%;background:rgba(255,255,255,.06);border-radius:8px}
    .nai-il-cedit .nai-il-scenes button.nai-il-scene-row:hover{background:rgba(255,255,255,.14)}
    .nai-il-cedit .nai-il-scenes button.nai-il-scene-row.on{outline:2px solid #f5f3c2}
    .nai-il-scene-row .th{flex:0 0 36px;height:52px;border-radius:4px;background:#333 center/cover no-repeat;display:flex;
      align-items:center;justify-content:center;font-size:16px}
    .nai-il-scene-row .tx{flex:1;min-width:0;line-height:1.3;opacity:.92;overflow:hidden;display:-webkit-box;
      -webkit-line-clamp:3;-webkit-box-orient:vertical}
    /* the 6 character buttons */
    .nai-il-cast{align-items:center}
    .nai-il-lb-h .nai-il-cast{justify-content:center}
    .nai-il-cast-title{font:600 12px sans-serif;color:#f5f3c2;opacity:.85;text-align:center}
    .nai-il-lb-v .nai-il-cast-title{width:100%}
    .nai-il-cast button{display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:0;padding:2px;
      color:#fff;cursor:pointer;font:11px sans-serif;max-width:100%;min-width:56px}
    .nai-il-cast .nai-il-chip{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;
      font:700 20px sans-serif;color:#fff;border:2px solid rgba(255,255,255,.75);box-shadow:0 2px 8px rgba(0,0,0,.5);
      text-shadow:0 1px 2px rgba(0,0,0,.6)}
    .nai-il-cast button:hover .nai-il-chip{transform:scale(1.08);border-color:#fff}
    .nai-il-cast button.nai-il-on .nai-il-chip{outline:3px solid #f5f3c2;outline-offset:2px}
    .nai-il-cast .nai-il-chip-name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.9}
    .nai-il-cast button:disabled{cursor:default;opacity:.35}
    .nai-il-cast button:disabled .nai-il-chip{background:#555!important;border-color:#777;box-shadow:none;transform:none}
    .nai-il-lightbox.nai-il-compact .nai-il-cast .nai-il-chip-name{display:none}
    .nai-il-lightbox.nai-il-compact .nai-il-cast button{min-width:0}
    .nai-il-lightbox.nai-il-compact .nai-il-cast .nai-il-chip{width:38px;height:38px;font-size:17px}
    .nai-il-cast-note{font:11px sans-serif;color:#ffd38a;text-align:center}
    .nai-il-older{position:absolute;left:8px;top:8px;z-index:3;font:11px/1.3 sans-serif;color:#fff;background:rgba(12,14,24,.72);border-radius:9px;padding:3px 8px;pointer-events:none}
    /* 🗺 Map: a top view with the places of the story as squares – drag to arrange, click to go there */
    .nai-il-map{position:fixed;inset:0;z-index:2147483646;background:rgba(6,8,14,.92);display:flex;flex-direction:column;align-items:center;
      padding:8px;box-sizing:border-box;gap:6px;font:13px sans-serif;color:#eee}
    .nai-il-map.nai-il-map-win{background:#0b0d14;z-index:1}
    .nai-il-map.nai-il-map-one{background:#0b0d14}
    .nai-il-lb-map{position:absolute;right:10px;top:10px;z-index:6;font:600 14px sans-serif;padding:8px 16px;border-radius:999px;
      border:1px solid rgba(255,227,110,.75);background:rgba(28,32,58,.92);color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.55)}
    .nai-il-lb-map:hover{background:rgba(60,70,120,.96)}
    .nai-il-savebar{position:fixed;left:12px;bottom:12px;z-index:2147483647;font:600 13px sans-serif;padding:9px 14px;border-radius:10px;
      border:1px solid rgba(255,227,110,.8);background:rgba(28,32,58,.96);color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.55)}
    .nai-il-nopic{margin:18px auto 0;max-width:46em;max-height:62vh;overflow:auto;font:17px/1.6 Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere;
      text-align:left;color:#f1f1f1;cursor:text}
    .nai-il-mapbtn{position:fixed;z-index:2147483000;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.35);
      background:rgba(30,34,60,.92);color:#fff;font:22px sans-serif;line-height:1;padding:0;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.55);
      touch-action:none;user-select:none}
    .nai-il-mapbtn:hover{background:rgba(60,70,120,.96)}
    .nai-il-mapbtn.on{border-color:#ffe36e;box-shadow:0 0 0 2px rgba(255,227,110,.5),0 4px 14px rgba(0,0,0,.55)}
    .nai-il-map-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;width:100%;max-width:1320px}
    .nai-il-map-main{flex:1 1 auto;min-height:0;width:100%;display:flex;gap:8px;align-items:stretch;justify-content:center}
    .nai-il-map-main .nai-il-map-stage{flex:1 1 0;min-width:0;width:auto}
    .nai-il-map-story{flex:0 0 min(400px,38%);display:flex;flex-direction:column;gap:6px;min-height:0;background:#0e111b;border:1px solid rgba(255,255,255,.18);
      border-radius:12px;padding:8px;box-sizing:border-box;color:#e9ecf5}
    .nai-il-map-story .pic{position:relative;flex:0 0 auto;display:flex;justify-content:center;background:#05070c;border-radius:8px;overflow:hidden}
    .nai-il-map-story .pic img{display:block;max-width:100%;max-height:34vh;object-fit:contain;cursor:zoom-in}
    .nai-il-map-story .pic.big img{max-height:68vh;cursor:zoom-out}
    .nai-il-map-story .pic .chip{position:absolute;left:6px;top:6px;font:11px sans-serif;background:rgba(12,14,24,.8);border-radius:9px;padding:2px 8px;color:#fff}
    .nai-il-map-story .pic .chip:empty{display:none}
    .nai-il-map-story .log{flex:1 1 auto;min-height:48px;overflow-y:auto;padding:2px 4px;font:14px/1.55 Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere}
    .nai-il-map-story .log div{margin:0 0 .8em}
    .nai-il-map-story .log .old{opacity:.48}
    .nai-il-map-story .log .live{color:#bfe3ff}
    .nai-il-map-story .log .none{opacity:.6;font:13px sans-serif;text-align:center;padding:14px 6px}
    .nai-il-map-story textarea{flex:0 0 auto;font:14px sans-serif;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0a0c14;color:#fff;
      resize:none;height:54px;box-sizing:border-box;width:100%}
    .nai-il-map-story .row{display:flex;flex-wrap:wrap;gap:5px;flex:0 0 auto}
    .nai-il-map-story .row button{padding:6px 9px}
    .nai-il-map-story .row .primary{background:#3d5bd9;border-color:#9fb2ff}
    @media (max-width:760px){.nai-il-map-main{flex-direction:column}.nai-il-map-story{flex:0 0 48%}.nai-il-map-story .pic img{max-height:20vh}}
    .nai-il-map-head b{font-size:15px;color:#f5f3c2;margin-right:auto}
    .nai-il-map-menuwrap{position:relative;width:100%;max-width:1320px;height:0;z-index:40;display:none}
    .nai-il-map-menuwrap.open{display:block}
    .nai-il-map-menuwrap.pinned{display:none}
    .nai-il-map-menu{position:absolute;left:0;right:0;top:2px;display:flex;flex-direction:column;gap:6px;align-items:center;padding:8px;box-sizing:border-box;
      background:rgba(14,17,30,.97);border:1px solid rgba(255,255,255,.25);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.6);max-height:70vh;overflow-y:auto}
    .nai-il-map-menu .pin{font-size:12px;opacity:.85}
    .nai-il-map button{font:600 13px sans-serif;padding:7px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.28);
      background:rgba(40,40,70,.92);color:#fff;cursor:pointer}
    .nai-il-map button.on{background:#3d5bd9;border-color:#9fb2ff}
    .nai-il-map input[type=text]{font:13px sans-serif;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.28);
      background:#0e111b;color:#fff;min-width:0}
    .nai-il-map-hint{opacity:.75;font-size:12px;text-align:center;min-height:16px}
    .nai-il-map-hint.warn{opacity:1;color:#ffb4a8;font-weight:700;font-size:13px}
    .nai-il-map-stage{flex:1 1 auto;min-height:0;width:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}
    .nai-il-map-board{position:relative;flex:0 0 auto;border-radius:12px;overflow:hidden;
      border:2px solid #2f4a2c;touch-action:none;user-select:none;
      background-color:#3f6b3a;
      background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px),
        radial-gradient(circle at 20% 30%,rgba(255,255,255,.07),transparent 40%),radial-gradient(circle at 80% 75%,rgba(0,0,0,.18),transparent 45%);
      background-size:40px 40px,40px 40px,100% 100%,100% 100%}
    .nai-il-map-cv{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;image-rendering:crisp-edges;display:none}
    .nai-il-map-board.look-tiles{background:#5aa63c;border-color:#2c6e27}
    .nai-il-map-board.look-tiles .nai-il-map-cv{display:block}
    .nai-il-map-board.look-picture{background-color:#10141c;background-size:cover;background-position:center;border-color:#3a3a55}
    .look-tiles .nai-il-map-tile{background:none;border-color:transparent;box-shadow:none;justify-content:flex-end;overflow:visible;padding:0}
    .look-tiles .nai-il-map-tile .ic{display:none}
    .look-tiles .nai-il-map-tile .nm,.look-picture .nai-il-map-tile .nm{background:rgba(12,14,24,.78);border-radius:6px;padding:1px 6px;margin-bottom:-4px;
      -webkit-line-clamp:1;white-space:nowrap;text-overflow:ellipsis;max-width:130%}
    .look-tiles .nai-il-map-tile:hover{filter:none;outline:2px dashed rgba(255,255,255,.85);outline-offset:1px}
    .look-tiles .nai-il-map-tile.here{border-color:transparent;box-shadow:none;outline:3px solid #ffe36e;outline-offset:1px}
    .look-tiles .nai-il-map-tile.drag{box-shadow:none;outline:2px dashed #fff}
    .look-tiles .nai-il-map-tile .pin{top:-6px;right:-4px;font-size:16px}
    .look-picture .nai-il-map-tile{background:rgba(12,14,24,.3);border:2px solid rgba(255,255,255,.75);box-shadow:0 2px 8px rgba(0,0,0,.5);justify-content:flex-end;overflow:visible;padding:0}
    .look-picture .nai-il-map-tile .ic{display:none}
    .nai-il-map-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px 40px;
      text-shadow:0 1px 3px rgba(0,0,0,.85);color:#fff;font-size:14px;line-height:1.5;pointer-events:none;flex-direction:column}
    .nai-il-map-empty .row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px;pointer-events:auto}
    .nai-il-map-tile{position:absolute;aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
      padding:4px;box-sizing:border-box;border-radius:8px;cursor:pointer;text-align:center;color:#fff;overflow:hidden;
      border:2px solid rgba(0,0,0,.45);box-shadow:inset 0 0 0 3px rgba(255,255,255,.16),0 4px 10px rgba(0,0,0,.45);
      background:linear-gradient(135deg,rgba(255,255,255,.16),rgba(0,0,0,.12)),var(--c,#8a5a3c);touch-action:none}
    .nai-il-map-tile:hover{filter:brightness(1.12)}
    .nai-il-map-tile.drag{cursor:grabbing;z-index:5;box-shadow:inset 0 0 0 3px rgba(255,255,255,.3),0 10px 22px rgba(0,0,0,.6)}
    .nai-il-map-tile.here{border-color:#ffe36e;box-shadow:inset 0 0 0 3px rgba(255,227,110,.55),0 0 0 3px rgba(255,227,110,.45),0 4px 10px rgba(0,0,0,.45)}
    .nai-il-map-tile .ic{font-size:clamp(16px,4.2vmin,34px);line-height:1}
    .nai-il-map-tile .nm{font:600 clamp(9px,1.9vmin,13px) sans-serif;line-height:1.15;max-width:100%;overflow:hidden;
      text-shadow:0 1px 2px rgba(0,0,0,.8);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .nai-il-map-tile .pin{position:absolute;top:1px;right:3px;font-size:12px}
    .nai-il-map-board.deleting .nai-il-map-tile{cursor:not-allowed;outline:2px dashed rgba(255,107,107,.85)}
    .nai-il-map-board.deleting .nai-il-map-tile:hover{background:rgba(255,80,80,.25)}
    .nai-il-map-tile .biz{position:absolute;top:-7px;left:-5px;font-size:15px;filter:drop-shadow(0 1px 2px #000)}
    .nai-il-biz{max-height:88%;overflow:auto}
    .nai-il-biz .members{display:flex;flex-direction:column;gap:4px;margin:6px 0;text-align:left}
    .nai-il-biz .gear.risk{outline:1px solid #ffa94d}
    .nai-il-biz .gear.ask{outline:1px solid #74c0fc;text-align:left}
    .nai-il-biz .gear.event{outline:2px solid #ffd43b;flex-wrap:wrap;text-align:left}
    .nai-il-biz .gear.event>button{flex:1 1 100%;text-align:left;margin-top:3px}
    .nai-il-biz .gear.promo{outline-color:#b197fc}
    .nai-il-biz .gear.staff{outline:1px dashed rgba(255,255,255,.35)}
    .nai-il-bizlore{z-index:11}
    .nai-il-biz .moodbar{display:block;height:5px;border-radius:3px;margin:2px 0;background:linear-gradient(90deg,var(--c) var(--m),rgba(255,255,255,.15) var(--m))}
    .nai-il-biz .bizlog{white-space:pre-line;text-align:left;font-size:12px;opacity:.85;margin-top:6px}
    .nai-il-biz>button{display:block;width:100%;margin:3px 0;text-align:left}
    .nai-il-map-player,.nai-il-map-npc{position:absolute;width:4.4%;aspect-ratio:16/20;transform:translate(-50%,-90%);box-sizing:border-box}
    .nai-il-map-player canvas,.nai-il-map-npc canvas,.nai-il-map-card canvas{display:block;width:100%;height:100%;image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none}
    .nai-il-map-player{z-index:6;pointer-events:none}
    .nai-il-map-player::after{content:attr(data-name);position:absolute;left:50%;top:100%;transform:translateX(-50%);font:600 10px sans-serif;color:#fff;
      background:rgba(30,60,150,.85);border-radius:5px;padding:0 4px;white-space:nowrap}
    .nai-il-map-player[data-name=""]::after{display:none}
    .nai-il-map-npc{z-index:5;cursor:pointer;touch-action:none;user-select:none}
    .nai-il-map-npc.beast canvas{visibility:hidden}
    .nai-il-map-npc .emo{position:absolute;left:50%;bottom:0;transform:translateX(-50%);font-size:clamp(14px,2.6vw,30px);line-height:1;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5));pointer-events:none}
    .nai-il-map-card .face .emo{font-size:34px;line-height:1}
    .nai-il-map-npc::after{content:attr(data-name);position:absolute;left:50%;top:100%;transform:translateX(-50%);font:600 10px/1.3 sans-serif;color:#ffe9a8;
      background:rgba(12,14,24,.75);border-radius:5px;padding:0 4px;white-space:nowrap}
    .nai-il-map-npc.stroll{transition:left 1.5s linear,top 1.5s linear}
    .nai-il-map-npc.drag{transition:none}
    .nai-il-map-sky{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none}
    .nai-il-map-mood{position:absolute;right:6px;top:6px;z-index:7;font:600 11px sans-serif!important;padding:3px 8px!important;border-radius:10px!important;
      background:rgba(12,14,24,.72)!important;border:1px solid rgba(255,255,255,.3)!important;color:#fff!important;cursor:pointer}
    .nai-il-map-mood:empty{display:none}
    .nai-il-map-say{position:absolute;z-index:7;transform:translate(-50%,-150%);margin-top:-12px;background:#fff;color:#1b1d28;font:600 11px/1.3 sans-serif;
      padding:3px 8px;border-radius:10px;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,.5);pointer-events:none}
    .nai-il-map-say::after{content:'';position:absolute;left:50%;top:100%;margin-left:-5px;border:5px solid transparent;border-top-color:#fff}
    .nai-il-map-chest{position:absolute;z-index:4;width:3.6%;aspect-ratio:16/13;transform:translate(-50%,-70%);padding:0;border:0;background:none;cursor:pointer;
      filter:drop-shadow(0 0 5px rgba(255,227,110,.95));animation:nai-il-glint 1.8s ease-in-out infinite}
    .nai-il-map-chest canvas{width:100%;height:100%;image-rendering:pixelated;display:block}
    .nai-il-map-coins{position:absolute;z-index:8;transform:translate(-50%,-100%);font:700 15px sans-serif;color:#ffe36e;text-shadow:0 1px 4px #000;pointer-events:none;animation:nai-il-rise 1.6s ease-out forwards}
    @keyframes nai-il-glint{0%,100%{filter:drop-shadow(0 0 3px rgba(255,227,110,.7))}50%{filter:drop-shadow(0 0 9px rgba(255,240,170,1)) brightness(1.2)}}
    @keyframes nai-il-rise{0%{opacity:0;margin-top:0}15%{opacity:1}100%{opacity:0;margin-top:-46px}}
    .nai-il-map-npc.goal::after{color:#ffe36e;content:'❗ ' attr(data-name)}
    .nai-il-map-npc.goal{filter:drop-shadow(0 0 5px rgba(255,227,110,.9))}
    .nai-il-map-npc.foe::after{color:#ff8f8f;content:'⚔ ' attr(data-name)}
    .nai-il-map-quests{position:absolute;left:6px;top:38px;z-index:7;display:flex;flex-direction:column;gap:3px;font:600 12px sans-serif;color:#fff;max-width:46%}
    .nai-il-map-quests>div{display:flex;align-items:center;gap:6px;background:rgba(14,17,27,.86);border:1px solid rgba(255,227,110,.45);border-radius:9px;padding:3px 5px 3px 9px;width:fit-content;max-width:100%}
    .nai-il-map-quests>div:last-child{background:transparent;border:0;padding:0}
    .nai-il-map-quests span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nai-il-map-quests button{font:600 11px sans-serif!important;padding:2px 7px!important;border-radius:8px!important}
    .nai-il-map-npc.lore::after{color:#8fe3ff}
    .nai-il-map-npc.met::after{color:#fff}
    .nai-il-map-npc.with::after{color:#b9ffcf}
    .nai-il-map-portal{position:absolute;width:5%;aspect-ratio:1;transform:translate(-50%,-92%);z-index:5;cursor:pointer}
    .nai-il-map-portal canvas{display:block;width:100%;height:100%;image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none}
    .nai-il-map-portal::after{content:attr(data-name);position:absolute;left:112%;top:38%;font:600 10px/1.3 sans-serif;color:#d9ccff;
      background:rgba(12,14,24,.8);border-radius:5px;padding:0 5px;white-space:nowrap}
    .nai-il-map-portal.near canvas,.nai-il-map-portal:hover canvas{filter:drop-shadow(0 0 3px #b79ae8) drop-shadow(0 0 4px #7fd0ff)}
    .nai-il-map-npc.near canvas{filter:drop-shadow(0 0 2px #7fd0ff) drop-shadow(0 0 3px #7fd0ff)}
    .nai-il-map-card .face{float:left;width:40px;height:50px;margin:-2px 8px 0 -2px}
    .nai-il-map-card{position:absolute;z-index:8;background:rgba(14,17,27,.96);border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:7px 9px;
      font:13px sans-serif;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.6);max-width:min(330px,92%)}
    .nai-il-map-card span{color:#b9c0d4;font-size:12px}
    .nai-il-map-card .row{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
    .nai-il-map-stats{position:absolute;left:6px;top:6px;z-index:7;display:flex;align-items:center;gap:8px;font:600 13px sans-serif;color:#fff;background:rgba(14,17,27,.86);
      border:1px solid rgba(255,255,255,.28);border-radius:10px;padding:4px 6px 4px 10px;white-space:pre}
    .nai-il-map-lore{position:absolute;right:6px;top:34px;z-index:7;font:600 12px sans-serif!important;padding:5px 9px!important;border-radius:10px!important}
    .nai-il-loreback{left:auto;right:12px}
    .nai-il-hint-in{width:100%;box-sizing:border-box;font:13px sans-serif;padding:6px 9px;border-radius:8px;border:1px dashed rgba(255,227,110,.55);
      background:rgba(0,0,0,.4);color:#fff}
    .nai-il-hint-in::placeholder{color:rgba(255,255,255,.55)}
    .nai-il-map-hintrow{display:flex;align-items:center;gap:10px;width:100%;max-width:1320px;margin:0 auto}
    .nai-il-map-hintrow .nai-il-map-hint{flex:1 1 0;min-width:0;margin:0}
    .nai-il-map-hintin{flex:0 0 36%;min-width:200px;padding:4px 9px;font-size:12px}
    @media (max-width:700px){.nai-il-map-hintrow{flex-direction:column;align-items:stretch;gap:3px}.nai-il-map-hintin{flex:0 0 auto}}
    .nai-il-moodmenu{position:fixed;z-index:2147483647;display:flex;flex-direction:column;gap:3px;width:190px;padding:6px;border-radius:10px;
      background:rgba(14,17,27,.98);border:1px solid rgba(255,227,110,.6);box-shadow:0 8px 26px rgba(0,0,0,.7)}
    .nai-il-moodmenu button{font:600 13px sans-serif;text-align:left;padding:6px 9px;border-radius:7px;border:1px solid transparent;background:transparent;color:#fff;cursor:pointer}
    .nai-il-moodmenu button:hover{background:rgba(255,255,255,.12)}
    .nai-il-moodmenu button.on{border-color:rgba(255,227,110,.8);background:rgba(255,227,110,.14)}
    .nai-il-map-stats button{font:600 11px sans-serif!important;padding:3px 8px!important;border-radius:8px!important}
    .nai-il-map-stats{max-width:calc(100% - 12px);box-sizing:border-box}
    .nai-il-map-stats>span{overflow:hidden;text-overflow:ellipsis;min-width:0}
    .nai-il-map-stats.open{z-index:10}
    .nai-il-map-statmenu{display:none;position:absolute;left:0;top:calc(100% + 4px);flex-direction:column;align-items:stretch;gap:4px;padding:6px;
      background:rgba(14,17,27,.97);border:1px solid rgba(255,255,255,.28);border-radius:10px;box-shadow:0 8px 22px rgba(0,0,0,.6)}
    .nai-il-map-stats.open .nai-il-map-statmenu{display:flex}
    .nai-il-map-fight .turnlog{white-space:pre-line;line-height:1.35}
    .nai-il-map-fight .spells .next{opacity:.7;align-self:center}
    .nai-il-gear .kinds{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
    .nai-il-gear .kinds button{font-size:11px!important;padding:2px 7px!important}
    .nai-il-gear .kinds button.on{background:#3b5bdb!important;color:#fff!important}
    .nai-il-classes .gear.on{outline:1px solid #ffd54a}
    .nai-il-classes .gear.pick{outline:2px solid #8ce99a}
    .nai-il-map-statmenu button{text-align:left;font:600 13px sans-serif!important;padding:6px 10px!important}
    .nai-il-map-fight{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;width:min(420px,92%);background:rgba(14,17,27,.97);color:#fff;
      border:1px solid rgba(255,227,110,.7);border-radius:14px;padding:14px 16px;font:14px sans-serif;box-shadow:0 10px 34px rgba(0,0,0,.7);text-align:center}
    .nai-il-map-fight b{display:block;font-size:17px;margin-bottom:8px}
    .nai-il-map-fight .arena{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;height:86px;margin:0 0 8px;padding:6px 18px 9px;border-radius:10px;
      background:linear-gradient(#2a3358 0,#1c2238 66%,#4a4630 66%,#35321f 100%);overflow:hidden}
    .nai-il-map-fight .arena .side{display:flex;align-items:flex-end;gap:2px}
    .nai-il-map-fight .arena canvas{width:52px;height:65px;image-rendering:pixelated;transform-origin:50% 100%;animation:nai-il-bob 1.6s ease-in-out infinite}
    .nai-il-map-fight .arena canvas.ally{width:34px;height:42px;opacity:.95;animation-delay:.4s}
    .nai-il-map-fight .arena canvas.hit{animation:nai-il-hit .5s ease-out 1}
    .nai-il-map-fight .arena canvas.win{animation:nai-il-win .6s ease-in-out infinite}
    .nai-il-map-fight .arena canvas.down{animation:none;transform:rotate(86deg) translateX(-8px);opacity:.5;filter:grayscale(.7)}
    .nai-il-map-fight .arena{position:relative}
    .nai-il-map-fight .arena .lane{position:absolute;inset:0;pointer-events:none}
    .nai-il-map-fight .arena .lane .mark{position:absolute;left:17%;top:22%;bottom:12%;border-left:2px dashed rgba(255,255,255,.3)}
    .nai-il-map-fight .arena .lane .shot{position:absolute;left:86%;font-size:22px;line-height:1;transform:translate(-50%,-50%);filter:drop-shadow(0 0 3px #000) drop-shadow(0 0 6px rgba(255,120,90,.8))}
    .nai-il-map-fight .arena .lane .shot.fierce{font-size:30px;filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 7px #ff2a2a) drop-shadow(0 0 12px #ff2a2a)}
    .nai-il-map-fight .arena .lane .shot.fierce::after{content:'💥';position:absolute;left:62%;top:-38%;font-size:15px}
    .nai-il-map-fight .arena .lane .pop{position:absolute;left:7%;top:4px;font:700 13px sans-serif;color:#9fe0ff;white-space:nowrap;animation:nai-il-pop .35s ease-out 1}
    .nai-il-map-fight .arena canvas.me.shield{filter:drop-shadow(0 0 3px #7fd0ff) drop-shadow(0 0 7px #7fd0ff)}
    .nai-il-map-fight button.cdb{position:relative;overflow:hidden}
    .nai-il-map-fight button.cdb .cd{position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(0,0,0,.6);pointer-events:none}
    .nai-il-map-fight button.rps.guard{background:#2a6f8f!important;border-color:#9fdcff!important}
    .nai-il-map-fight .arena .thing{font-size:44px;line-height:1;align-self:center;filter:drop-shadow(0 0 6px rgba(255,227,110,.5))}
    .nai-il-map-fight .arena .thing.hit{animation:nai-il-hit .5s ease-out 1}
    .nai-il-map-fight .arena .thing.down{opacity:.35;filter:grayscale(1)}
    .nai-il-map-fight.nai-il-wb{left:auto;right:10px;top:10px;transform:none;width:min(380px,92%);max-height:calc(100% - 20px);display:flex;flex-direction:column;gap:7px}
    .nai-il-wb .wb-log{overflow:auto;display:flex;flex-direction:column;gap:7px;min-height:60px;max-height:min(360px,55vh);padding-right:2px}
    .nai-il-wb .wb-bot,.nai-il-wb .wb-me{white-space:pre-line;text-align:left;padding:8px 10px;border-radius:12px;font-size:13px;line-height:1.4;max-width:92%}
    .nai-il-wb .wb-bot{background:#262b4d;align-self:flex-start;border-bottom-left-radius:3px}
    .nai-il-wb .wb-me{background:#3d5bd9;align-self:flex-end;border-bottom-right-radius:3px}
    .nai-il-wb .wb-wait{opacity:.75;font-style:italic}
    .nai-il-wb .wb-acts{flex-wrap:wrap;gap:6px}
    .nai-il-wb .wb-acts button.ok{background:#3d8f5a;border-color:#8fe0a8}
    .nai-il-wb input{width:100%;box-sizing:border-box}
    .nai-il-find .find-row{display:flex;gap:9px;align-items:flex-start;text-align:left;padding:7px 8px;margin:4px 0;border-radius:8px;background:rgba(255,255,255,.06);cursor:pointer}
    .nai-il-find .find-row{opacity:.55}
    .nai-il-find .find-row.on{opacity:1;background:rgba(61,143,90,.22)}
    .nai-il-find .find-row .tick{flex:0 0 20px;width:20px;height:20px;box-sizing:border-box;border:2px solid #8fe0a8;border-radius:5px;display:flex;align-items:center;justify-content:center;font:700 13px sans-serif;color:transparent;margin-top:1px}
    .nai-il-find .find-row.on .tick{background:#3d8f5a;color:#fff}
    .nai-il-find .find-row .what{flex:1 1 auto;min-width:0}
    .nai-il-find .find-row strong{display:block}
    .nai-il-find .find-row small{display:block;opacity:.75;font-size:11.5px;margin-top:2px}
    .nai-il-find button.ok{background:#3d8f5a;border-color:#8fe0a8}
    .nai-il-inv .inv-item{align-items:center}
    .nai-il-inv .inv-item small{display:block;opacity:.75;font-size:11.5px;margin-top:2px}
    .nai-il-inv .inv-btns{display:flex;gap:5px;flex:none}
    .nai-il-inv .inv-how{flex-wrap:nowrap;margin:-2px 0 6px}
    .nai-il-inv .inv-how input{flex:1 1 auto;min-width:0}
    .nai-il-ideas button.idea{display:block;width:100%;text-align:left;margin:5px 0;padding:9px 11px;background:#2b2f55;border-color:#7f8cff;font-weight:600}
    .nai-il-ideas button.idea:hover{background:#3d5bd9}
    .nai-il-map-fight .row.try{margin-top:6px;padding-top:7px;border-top:1px solid rgba(255,255,255,.12);flex-wrap:nowrap}
    .nai-il-map-fight .row.try input{flex:1 1 auto;min-width:0}
    .nai-il-map-fight button.stat{padding:6px 7px;opacity:.6}
    .nai-il-map-fight button.stat.on{opacity:1;background:#3d5bd9;border-color:#9fb2ff}
    .nai-il-statcard .gear small{display:block;opacity:.75;font-size:11px}
    .nai-il-map-fight .arena.many canvas.foe{width:40px;height:50px;cursor:pointer}
    .nai-il-map-fight .arena canvas.foe.aim{filter:drop-shadow(0 0 4px #ffe36e) drop-shadow(0 0 2px #ffe36e)}
    .nai-il-map-fight .hp.pick{cursor:pointer;border-radius:6px}
    .nai-il-map-fight .hp.pick:hover{background:rgba(255,255,255,.08)}
    .nai-il-map-fight .hp.aim{background:rgba(255,227,110,.14);color:#ffe36e}
    .nai-il-map-fight .arena canvas.foe.down{transform:rotate(-86deg) translateX(8px)}
    .nai-il-map-fight .arena .mid{align-self:center;font:700 20px sans-serif;color:#ffe36e;display:flex;align-items:center;gap:8px;white-space:nowrap}
    .nai-il-map-fight .arena .mid span{font-size:30px;display:inline-block;animation:nai-il-pop .35s ease-out 1;opacity:.75}
    .nai-il-map-fight .arena .mid span.won{opacity:1;transform:scale(1.25);filter:drop-shadow(0 0 6px rgba(255,227,110,.9))}
    .nai-il-map-fight .arena .mid i{font-style:normal;font-size:15px;color:#fff;opacity:.8}
    @keyframes nai-il-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
    @keyframes nai-il-hit{0%{transform:translateX(0);filter:brightness(3) saturate(0)}20%{transform:translateX(-7px)}40%{transform:translateX(6px);filter:none}60%{transform:translateX(-4px)}80%{transform:translateX(2px)}100%{transform:translateX(0)}}
    @keyframes nai-il-win{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
    @keyframes nai-il-pop{0%{transform:scale(.2);opacity:0}70%{transform:scale(1.35)}100%{transform:scale(1)}}
    @media (prefers-reduced-motion: reduce){.nai-il-map-fight .arena canvas,.nai-il-map-fight .arena .mid span{animation:none!important}}
    .nai-il-map-fight button{font:600 13px sans-serif;padding:6px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(40,44,74,.9);color:#fff;cursor:pointer}
    .nai-il-map-fight button:disabled{opacity:.4;cursor:default}
    .nai-il-map-fight input{flex:1 1 150px;min-width:0;font:13px sans-serif;padding:6px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.45);color:#fff}
    .nai-il-map-fight .hp{display:flex;justify-content:space-between;gap:10px;padding:3px 4px;text-align:left}
    .nai-il-map-fight .gear{display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;padding:7px 4px;border-top:1px solid rgba(255,255,255,.12)}
    .nai-il-map-fight .gear strong{display:block;font-size:14px}
    .nai-il-map-fight .gear .pips{color:#ffe36e;letter-spacing:1px;margin-right:8px}
    .nai-il-map-fight .gear small{color:#bfc6dc}
    .nai-il-map-fight .hp.ally{color:#bfe3ff;font-size:13px}
    .nai-il-map-fight .hp{align-items:center}
    .nai-il-map-fight .hp>span:first-child{flex:0 0 42%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nai-il-map-fight .bar{position:relative;flex:1 1 auto;height:15px;border-radius:8px;background:rgba(255,255,255,.14);overflow:hidden;text-decoration:none}
    .nai-il-map-fight .bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#5fd27a,#35a852);transition:width .35s}
    .nai-il-map-fight .hp.foe .bar i{background:linear-gradient(#ff8f8f,#d9534f)}
    .nai-il-map-fight .bar i.low{background:linear-gradient(#ffc36b,#e8912d)}
    .nai-il-map-fight .bar em{position:absolute;inset:0;font:600 10px/15px sans-serif;font-style:normal;color:#fff;text-align:center;text-shadow:0 1px 2px #000}
    .nai-il-map-fight .hp.mana{font-size:12px;color:#bcd2ff}
    .nai-il-map-fight .hp.mana .bar{height:11px}
    .nai-il-map-fight .hp.mana .bar i{background:linear-gradient(#6fa8ff,#3d6fe0)}
    .nai-il-map-fight .hp.mana .bar em{font-size:9px;line-height:11px}
    .nai-il-map-fight .row.spells{margin-top:6px;padding-top:7px;border-top:1px solid rgba(255,255,255,.12)}
    .nai-il-map-fight button.spell{background:#3a2f6e;border-color:#b3a2ff}
    .nai-il-map-fight button.spell.strong{background:#2f8f4e;border-color:#9fe8b5}
    .nai-il-map-fight button.spell.weak{background:#8a4a2a;border-color:#e8b59f}
    .nai-il-map-fight button.rps.strong{background:#2f8f4e!important;border-color:#9fe8b5!important}
    .nai-il-map-fight button.rps.weak{background:#8a4a2a!important;border-color:#e8b59f!important}
    .nai-il-map-fight .hp.out{opacity:.45;text-decoration:line-through}
    .nai-il-map-fight .hearts{color:#ff6b7d;letter-spacing:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:70%}
    .nai-il-map-fight .log{margin:10px 0 4px;min-height:2.6em;color:#dfe4f5;line-height:1.35}
    .nai-il-map-fight .row{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px}
    .nai-il-map-fight button.rps{font-size:15px!important;padding:9px 12px!important;background:#3d5bd9!important;border-color:#9fb2ff!important}
    .nai-il-map-tile.near{outline:3px solid #7fd0ff!important;outline-offset:2px}
    .nai-il-map-enter{position:absolute;left:50%;top:8px;transform:translate(-50%,-100%);z-index:7;padding:3px 8px!important;font-size:11px!important;background:#3d5bd9!important;border-color:#cfd8ff!important;
      box-shadow:0 4px 12px rgba(0,0,0,.6);white-space:nowrap}
    .nai-il-map-tile .zoom{position:absolute;top:-5px;left:-5px;width:20px;height:20px;border-radius:50%;font-size:11px;line-height:20px;text-align:center;
      background:rgba(20,22,36,.82);border:1px solid rgba(255,255,255,.45);cursor:zoom-in;opacity:.55;z-index:2}
    .nai-il-map-tile:hover .zoom,.nai-il-map-tile .zoom.has{opacity:1}
    .nai-il-map-tile .zoom.has{background:#3d5bd9;border-color:#cfd8ff}
    .nai-il-map-edit{width:100%;max-width:980px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;
      background:rgba(18,18,36,.97);border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:8px;box-sizing:border-box}
    .nai-il-map-edit label{opacity:.8;font-size:12px}
    .nai-il-map-sw{width:24px;height:24px;border-radius:50%;padding:0!important;border:2px solid rgba(255,255,255,.35)!important}
    .nai-il-map-sw.on{border-color:#fff!important;box-shadow:0 0 0 2px #3d5bd9}
    /* 📱 Picture bar: only the picture and the character buttons, docked to the top or bottom of the page */
    .nai-il-lightbox.nai-il-mini{inset:auto;left:0;right:0;top:0;height:var(--nai-il-mini-size,40vh);padding:4px 6px;gap:2px;
      background:#0b0b12;cursor:default;flex-direction:column;z-index:2147483000;border-bottom:1px solid #3a3a55;box-shadow:0 2px 12px rgba(0,0,0,.6)}
    .nai-il-lightbox.nai-il-mini.nai-il-mini-bottom{top:auto;bottom:0;border-bottom:0;border-top:1px solid #3a3a55}
    .nai-il-mini .nai-il-tools-side,.nai-il-mini .nai-il-scenebar,.nai-il-mini .nai-il-vn,.nai-il-mini .nai-il-cast-title,
    .nai-il-mini .nai-il-cast-note,.nai-il-mini .nai-il-cast button:disabled{display:none!important}
    .nai-il-mini .nai-il-lb-center{cursor:pointer}
    .nai-il-mini img{box-shadow:none}
    .nai-il-mini .nai-il-lb-side.nai-il-cast{flex-direction:row;flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;align-items:center;
      align-self:stretch;width:auto;max-height:none;padding:2px 134px 2px 2px;gap:8px;background:none;border:0;border-radius:0;min-height:36px}
    .nai-il-mini .nai-il-cast button{flex-direction:row;gap:5px;min-width:0;flex:0 0 auto}
    .nai-il-mini .nai-il-cast .nai-il-chip{width:30px;height:30px;font-size:14px}
    .nai-il-mini .nai-il-cast .nai-il-chip-name{font-size:12px;max-width:84px}
    .nai-il-mini .nai-il-frame[data-empty]{padding:8px!important;font-size:13px!important}
    .nai-il-mini-ctl{position:absolute;right:4px;bottom:4px;display:flex;gap:4px;z-index:5}
    .nai-il-mini .nai-il-lb-center{position:relative;touch-action:none}
    .nai-il-mini img{-webkit-user-drag:none;user-select:none}
    .nai-il-mini.nai-il-mini-kb:not(.nai-il-mini-side){height:auto}
    .nai-il-mini.nai-il-mini-kb:not(.nai-il-mini-side) .nai-il-frame,.nai-il-mini-min .nai-il-mini-act,.nai-il-mini-min .nai-il-mini-pos,
    .nai-il-mini.nai-il-mini-kb:not(.nai-il-mini-side) .nai-il-mini-act,.nai-il-mini.nai-il-mini-kb:not(.nai-il-mini-side) .nai-il-mini-pos{display:none}
    /* quick actions on the picture */
    .nai-il-mini-act{position:absolute;left:4px;bottom:4px;display:flex;gap:6px;z-index:4}
    .nai-il-mini-act button{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(20,20,40,.78);
      color:#fff;font:17px sans-serif;padding:0;cursor:pointer;line-height:1}
    .nai-il-mini-pos{position:absolute;right:4px;top:4px;z-index:4;font:600 12px sans-serif;color:#fff;background:rgba(20,20,40,.82);
      border:1px solid rgba(255,255,255,.35);border-radius:12px;padding:4px 9px;cursor:pointer}
    .nai-il-mini-msg{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:6;font:12px sans-serif;color:#fff;
      background:rgba(20,20,40,.9);border-radius:10px;padding:4px 10px;max-width:86%;text-align:center;pointer-events:none}
    .nai-il-mini-msg:empty{display:none}
    /* phone turned sideways: the picture stands at the left, the story keeps the rest */
    .nai-il-lightbox.nai-il-mini.nai-il-mini-side{top:0;bottom:0;left:0;right:auto;width:var(--nai-il-mini-w,42vw);height:auto;
      border-bottom:0;border-top:0;border-right:1px solid #3a3a55}
    .nai-il-mini-side .nai-il-lb-side.nai-il-cast{flex-wrap:wrap;padding:2px 2px 36px;overflow:visible}
    /* hold a character: quick actions */
    .nai-il-chipmenu{position:fixed;z-index:2147483647;min-width:190px;max-width:min(300px,92vw);max-height:70vh;overflow:auto;
      background:rgba(18,18,36,.98);border:1px solid rgba(255,255,255,.3);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.7);
      padding:6px;display:flex;flex-direction:column;gap:4px;font:13px sans-serif;color:#eee}
    .nai-il-chipmenu b{padding:4px 6px;color:#f5f3c2}
    .nai-il-chipmenu button{text-align:left;padding:8px 10px;border-radius:7px;border:0;background:rgba(255,255,255,.08);color:#fff;
      font:13px sans-serif;cursor:pointer}
    .nai-il-chipmenu button:hover{background:rgba(255,255,255,.18)}
    .nai-il-chipmenu small{padding:2px 6px;opacity:.7}
    .nai-il-mini-ctl .nai-il-mini-more{display:none}
    .nai-il-mini-ctl.nai-il-open .nai-il-mini-more{display:inline-block}
    /* the 🎨 Illustration controls keep working, but out of sight, while the picture bar is on */
    .nai-il-tucked{position:fixed!important;left:-10000px!important;top:0!important;width:420px!important;height:420px!important;
      max-height:420px!important;overflow:hidden!important;opacity:0!important;pointer-events:none!important;margin:0!important}
    .nai-il-tucked-win{opacity:0!important;pointer-events:none!important}
    .nai-il-mini-ctl button{width:28px;height:28px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(30,30,55,.92);
      color:#fff;font:14px sans-serif;padding:0;cursor:pointer;line-height:1}
    .nai-il-mini.nai-il-mini-min{height:auto}
    .nai-il-mini.nai-il-mini-min .nai-il-frame{display:none}
    .nai-il-mini .nai-il-cedit{position:fixed;max-height:92vh;width:min(400px,94vw)}
    /* optional: shrink NovelAI's page so the bar does not cover it */
    html.nai-il-mini-push body > #__next{position:fixed!important;left:var(--nai-il-mini-left,0px)!important;right:0!important;width:auto!important;top:var(--nai-il-mini-top,0px)!important;
      bottom:var(--nai-il-mini-bottom,0px)!important;height:auto!important;min-height:0!important;overflow:hidden!important}
    html.nai-il-mini-push body > #__next > *{height:100%!important;min-height:0!important;max-height:100%!important}
    /* character editor card (over the image) */
    .nai-il-cedit{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(400px,94%);max-height:92%;
      overflow:auto;box-sizing:border-box;padding:14px 16px;border-radius:12px;background:rgba(18,18,36,.97);
      border:1px solid rgba(255,255,255,.25);box-shadow:0 8px 32px rgba(0,0,0,.7);color:#eee;font:13px sans-serif;
      cursor:default;display:flex;flex-direction:column;gap:6px;z-index:200}
    .nai-il-cedit h3{margin:0 0 4px;font:700 15px sans-serif;color:#f5f3c2;display:flex;align-items:center;gap:8px}
    .nai-il-cedit h3 .nai-il-chip{width:28px;height:28px;font-size:14px;border-radius:50%;display:inline-flex;
      align-items:center;justify-content:center;color:#fff;border:2px solid rgba(255,255,255,.7)}
    .nai-il-cedit label{font:600 11px sans-serif;opacity:.75;margin-top:4px}
    .nai-il-cedit input,.nai-il-cedit textarea{width:100%;box-sizing:border-box;font:13px sans-serif;line-height:1.35;
      background:rgba(0,0,0,.45);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:6px 8px}
    .nai-il-cedit textarea{resize:vertical;min-height:4.2em}
    .nai-il-cedit .nai-il-cedit-row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px;align-items:center}
    .nai-il-cedit .nai-il-cedit-msg{flex:1;font-size:12px;color:#ffd38a}
    .nai-il-cedit button{font:600 13px sans-serif;padding:7px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.3);
      background:rgba(255,255,255,.1);color:#fff;cursor:pointer}
    .nai-il-cedit .nai-il-cedit-check{display:flex;align-items:center;gap:6px;font:12px sans-serif;opacity:.9;margin:2px 0 0;cursor:pointer}
    .nai-il-cedit .nai-il-cedit-check input{width:auto;margin:0}
    .nai-il-cedit .nai-il-wardrobe{display:flex;flex-direction:column;gap:5px;margin-top:4px}
    .nai-il-cedit select{width:100%;box-sizing:border-box;font:13px sans-serif;background:rgba(0,0,0,.45);color:#fff;
      border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:6px 8px}
    .nai-il-cedit select option,.nai-il-cedit select optgroup{background:#1a1a2e;color:#fff}
    .nai-il-cedit .nai-il-wardrobe-row{display:flex;gap:6px}
    .nai-il-cedit .nai-il-wardrobe-row input{flex:1;min-width:0}
    .nai-il-cedit .nai-il-wardrobe-row button{padding:5px 10px;font-size:12px;white-space:nowrap}
    .nai-il-cedit .nai-il-cedit-row{flex-wrap:wrap}
    .nai-il-cedit input.nai-il-range{padding:0;accent-color:#f5f3c2}
    .nai-il-cedit .nai-il-cedit-hint{font:11px sans-serif;opacity:.7;line-height:1.35}
    .nai-il-cedit .nai-il-cedit-row .nai-il-cedit-msg{flex:1 1 100%;order:-1}
    .nai-il-cedit .nai-il-cedit-row .nai-il-cedit-msg:empty{display:none}
    .nai-il-cedit .nai-il-lore-row{justify-content:stretch;margin-top:6px}
    .nai-il-cedit .nai-il-lore-row button{flex:1;background:rgba(120,170,255,.18);border-color:rgba(150,190,255,.45)}
    .nai-il-cedit .nai-il-lore-row button:disabled{opacity:.75;cursor:default;background:rgba(120,200,140,.18);border-color:rgba(140,220,160,.45)}
    .nai-il-cedit button.danger{background:rgba(190,60,60,.25);border-color:rgba(255,120,120,.5);margin-right:auto}
    .nai-il-cedit button.primary{background:rgba(245,243,194,.92);color:#1a1a2e;border-color:transparent}
    /* NovelAI's own Illustration controls, shown as a side panel over full screen */
    .nai-il-drawer{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:auto!important;
      width:min(480px,94vw)!important;height:100vh!important;max-height:none!important;min-height:0!important;
      overflow-y:auto!important;overflow-x:hidden!important;z-index:2147483647!important;margin:0!important;
      padding:56px 16px 28px!important;box-sizing:border-box!important;background:#15152b!important;color:#eee!important;
      box-shadow:-8px 0 28px rgba(0,0,0,.65)!important;transform:none!important;display:block!important;
      visibility:visible!important;opacity:1!important}
    .nai-il-drawer .nai-il-viewer{display:none!important}
    .nai-il-lightbox.nai-il-has-drawer{padding-right:calc(min(480px,94vw) + 12px)}
    /* the boxes around NovelAI's controls: lifted above full screen but invisible, so only the controls show */
    .nai-il-drawer-host{transform:none!important;filter:none!important;perspective:none!important;contain:none!important;
      will-change:auto!important;backdrop-filter:none!important;z-index:2147483647!important;visibility:hidden!important;
      opacity:1!important;clip-path:none!important;mask:none!important}
    .nai-il-drawer-bar{position:fixed;top:0;right:0;width:min(480px,94vw);z-index:2147483647;box-sizing:border-box;
      display:flex;align-items:center;justify-content:space-between;padding:10px 16px;background:#1d1d3a;
      border-bottom:1px solid rgba(255,255,255,.12);font:600 14px sans-serif;color:#f5f3c2}
    .nai-il-drawer-bar button{font:600 13px sans-serif;padding:6px 12px;border-radius:8px;cursor:pointer;
      border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff}
  `;
  document.head.appendChild(css);
  ensureCss(css);

  const viewers = new Set(); // viewer elements currently on the page
  const blobUrls = new Map(); // id -> object URL

  async function urlFor(id) {
    if (blobUrls.has(id)) return blobUrls.get(id);
    const blob = await dbGet(id).catch(() => null);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    blobUrls.set(id, url);
    return url;
  }

  // 🎭 Open the layered view straight away: choose it, switch the NovelAI script's layered mode on, open full screen.
  function openLayered(v, id) {
    GM_setValue('vnView', 'layered');
    const toggle = [...document.querySelectorAll('button')]
      .find((b) => !isOurs(b) && /^🎭 Layered VN: (ON|OFF)$/.test(b.textContent.trim()));
    if (toggle && /: OFF$/.test(toggle.textContent.trim())) toggle.click();
    openLightbox(null, id, null, v);
    if (!toggle && lb) lb.tools.querySelector('.nai-il-tool-msg').textContent =
      'Open the 🎨 Illustration panel of the NovelAI script (and update it) to use the layered view.';
  }

  function button(text, title, onClick, disabled) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    b.disabled = !!disabled;
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onClick(); });
    return b;
  }

  async function renderViewer(v) {
    const history = getHistory();
    let id = v.dataset.current;
    let job = jobs.get(id);
    if (job && job.state === 'error') { // ❗ keep showing the last picture; the "!" tells what went wrong
      const last = latestEntry(history.filter((e) => e.id !== id));
      if (last) { id = last.id; job = jobs.get(id); }
    }
    const index = history.findIndex((e) => e.id === id);
    const entry = index >= 0 ? history[index] : null;
    const data = entry ? entry.data : (v._requestData || null);

    const stage = document.createElement('div');
    stage.className = 'nai-il-stage';
    const url = job ? null : await urlFor(id);
    if (job && job.state === 'loading') {
      stage.innerHTML = '<div class="nai-il-msg">🎨 Generating illustration…</div>';
    } else if (job && job.state === 'error') {
      const m = document.createElement('div');
      m.className = 'nai-il-msg';
      m.textContent = '⚠️ ' + job.msg;
      stage.appendChild(m);
    } else if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.title = 'Click to open full size';
      img.title = 'Click to view large';
      img.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openLightbox(url, id, vnTextFor(entry), v); });
      img.addEventListener('load', () => fitImage(v));
      const frame = document.createElement('div');
      frame.className = 'nai-il-frame';
      frame.appendChild(img);
      const turn = vnInputMode() !== 'off' ? { mode: vnInputMode(), viewer: v, send: (t, kind) => sendTurn(v, t, kind) } : null;
      const vt = entry ? vnTextFor(entry) : data && data.t;
      if (vt && vnEnabled()) {
        const old = v.querySelector('.nai-il-vn');
        const live = !!entry && vnIsLive(entry); // still being written: no "continue", no edit yet
        const want = vnSig(vt) + (live ? '~live' : '');
        let box = old && old._sig === want ? old : null;
        if (!box) {
          box = live ? makeVnBox(vt, VN_PAGE_CHARS, null, null, null)
            : makeVnBox(vt, VN_PAGE_CHARS, vnContinue() ? continueStory : null, turn, (newText) => editStoryText(v, id, vt, newText));
          box._sig = want;
        }
        frame.appendChild(box);
      }
      if (entry && vnEnabled() && vnPictureOlder(entry)) { const chip = document.createElement('div'); chip.className = 'nai-il-older'; chip.textContent = '🖼 picture of the scene before'; chip.title = 'The text is newer than this picture – the picture for it has not arrived (yet)'; frame.appendChild(chip); }
      stage.appendChild(frame);
      setErrorMark(frame, v);
    } else {
      stage.innerHTML = '<div class="nai-il-msg">No illustrations yet – click 🎨 Illustrate.</div>';
    }

    const bar = document.createElement('div');
    bar.className = 'nai-il-bar';
    const show = (newId) => { v.dataset.current = newId || ''; renderViewer(v); };
    bar.appendChild(button('◀', 'Older image', () => show(history[index - 1].id), !(index > 0)));
    const count = document.createElement('span');
    count.className = 'nai-il-count';
    count.textContent = index >= 0 ? (index + 1) + ' / ' + history.length : (history.length ? '– / ' + history.length : '');
    bar.appendChild(count);
    bar.appendChild(button('▶', 'Newer image', () => show(history[index + 1].id), !(index >= 0 && index < history.length - 1)));
    bar.appendChild(button(lb && lb.mini ? '📱 Picture bar: on' : '📱 Picture bar', 'Only the picture and the character buttons, docked to the top of the page – read the story itself below it (good on phones)', () => {
      if (lb && lb.mini) closeMini(); else openMini(v);
      renderAll();
    }));
    bar.appendChild(button(vnEnabled() ? '💬 Visual novel: on' : '💬 Visual novel: off', 'Optional: show the story text over the image like a visual novel', () => {
      GM_setValue('vnText', !vnEnabled());
      renderAll();
    }));
    if (vnEnabled()) {
      bar.appendChild(button(vnSource() === 'since' ? '📖 Text: latest generation' : '📖 Text: last paragraphs',
        'Which story text the visual novel shows: the text of the latest story generation, or the last few paragraphs', () => {
          GM_setValue('vnSource', vnSource() === 'since' ? 'last' : 'since');
          renderAll();
        }));
    }
    if (vnEnabled() && vnSource() === 'last') {
      const n = vnParagraphs();
      bar.appendChild(button('−', 'Show fewer paragraphs', () => setVnParagraphs(n - 1), n <= 1));
      const lbl = document.createElement('span');
      lbl.className = 'nai-il-count';
      lbl.textContent = n + (n === 1 ? ' paragraph' : ' paragraphs');
      lbl.title = 'How many of the last story paragraphs the visual novel text shows';
      bar.appendChild(lbl);
      bar.appendChild(button('+', 'Show more paragraphs', () => setVnParagraphs(n + 1), n >= 30));
    }
    if (vnEnabled()) {
      bar.appendChild(button(vnContinue() ? '▶ Continue at end: on' : '▶ Continue at end: off',
        'When the text is finished, clicking it generates the next part of the story', () => {
          GM_setValue('vnContinue', !vnContinue());
          renderAll();
        }));
      bar.appendChild(button('✍️ Your turn: ' + INPUT_MODE_NAMES[vnInputMode()],
        'When the text is finished, type what happens next (Text adventure: Do / Say / Story · Storyteller: plain text)',
        () => cycleInputMode()));
    }
    bar.appendChild(button('🎭 Layered view', 'Open the layered visual novel (backgrounds + character sprites) – no picture needed',
      () => openLayered(v, id)));
    bar.appendChild(button('🪟 Visual novel window', 'Open the images and story text in their own window – full screen or on a second monitor',
      () => openVnWindow(v)));
    bar.appendChild(accountSelect());
    bar.appendChild(button('🔄 Regenerate', 'Make a new version with the same prompt', () => {
      if (!data) return;
      const newId = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
      v.dataset.current = newId;
      v._requestData = data;
      generate(newId, data);
    }, !data || (job && job.state === 'loading')));
    bar.appendChild(button('🗑 Delete', 'Delete this image', async () => {
      if (!confirm('Delete this image? This cannot be undone.')) return;
      await dbDel(id).catch(() => {});
      if (blobUrls.has(id)) { URL.revokeObjectURL(blobUrls.get(id)); blobUrls.delete(id); }
      const h = getHistory().filter((e) => e.id !== id);
      setHistory(h);
      const next = h[Math.min(index, h.length - 1)];
      show(next ? next.id : '');
    }, !url));

    const details = document.createElement('details');
    if (data) {
      const sum = document.createElement('summary');
      sum.textContent = 'Prompt';
      details.appendChild(sum);
      const add = (label, text) => {
        if (!text) return;
        const p = document.createElement('p');
        p.textContent = label + ': ' + text;
        details.appendChild(p);
      };
      add('Base Prompt', data.p);
      (data.c || []).forEach((c, i) => { add('Character ' + (i + 1), c.p); add('Character ' + (i + 1) + ' UC', c.u); });
      add('Model', data.m + ' · ' + data.w + '×' + data.h);
    }

    const extra = [];
    if (vnEnabled() && url && !(data && data.t)) {
      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:11px;opacity:.7';
      hint.textContent = 'Visual novel is on, but this image was made without story text – new images will show it.';
      extra.push(hint);
    }
    v.replaceChildren(stage, bar, ...extra, ...(data ? [details] : []));
    fitImage(v);
  }

  // ---------------------------------------------------------------
  // Visual-novel text box (story text over the bottom of the image)
  // ---------------------------------------------------------------
  const vnEnabled = () => GM_getValue('vnText', false) === true; // optional extra, off by default
  const VN_PAGE_CHARS = 100; // characters per text page
  const vnParagraphs = () => Math.max(1, Math.min(30, Math.floor(Number(GM_getValue('vnParagraphs', 3)) || 3)));

  // Changes how many paragraphs are shown; the newest image is updated right away.
  function setVnParagraphs(n) {
    GM_setValue('vnParagraphs', Math.max(1, Math.min(30, Math.floor(n) || 1)));
    const h = getHistory();
    const newest = latestEntry(h);
    if (newest) {
      const text = readEditorText();
      if (text) { newest.data = { ...newest.data, t: text }; setHistory(h); }
    }
    markShownText();
    renderAll();
  }

  function vnPages(text, maxLen) {
    const pages = [];
    let page = '';
    for (const para of String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
      const sentences = para.match(/[^.!?…]+[.!?…]+["'”’»)\]]*\s*|[^.!?…]+$/g) || [para];
      for (const sentence of sentences) {
        // a sentence longer than one page is cut at word boundaries
        // into even parts (so no page is left with a single word)
        const pieces = [];
        const parts = Math.ceil(sentence.trim().length / maxLen);
        const target = Math.ceil(sentence.trim().length / parts);
        let piece = '';
        for (const word of sentence.split(/(\s+)/)) {
          if (piece.trim() && ((piece + word).trim().length > maxLen ||
              (pieces.length < parts - 1 && piece.trim().length >= target))) { pieces.push(piece); piece = ''; }
          piece += word;
        }
        if (piece) pieces.push(piece);
        for (const part of pieces) {
          if (page.trim() && (page + part).trim().length > maxLen) { pages.push(page.trim()); page = ''; }
          page += part;
        }
      }
      if (page.length > maxLen * 0.45) { pages.push(page.trim()); page = ''; } else page += ' ';
    }
    if (page.trim()) pages.push(page.trim());
    return pages.length ? pages : [''];
  }

  // ---- Continue the story when the visual-novel text is finished ----
  const vnContinue = () => GM_getValue('vnContinue', true) !== false;
  const CONTINUE_LABEL = '▶ Continue story';

  function findContinueButton() {
    return [...document.querySelectorAll('button')]
      .find((b) => b.textContent.trim() === CONTINUE_LABEL && !b.closest('.nai-il-viewer, .nai-il-lightbox') && !b.disabled) || null;
  }

  // Waits for the new story text to stop changing, then shows it in the text box
  // (if "illustrate automatically" is on, a new image with that text follows anyway).
  // ---- 📖 Text per story generation ----
  // Watches the story: when it grows and then stays still for a moment, the new part is one generation.
  // The visual novel shows that text (not everything since the last picture).
  let genMark = null;      // where the story ended when the last generation was taken
  let genBaseMark = null;  // where that last generation began (to follow edits of it, and to join its parts)
  let genLastText = null;
  let genChangedAt = 0;
  let genPrevText = null;  // the story when it last stood still
  let genKey = null;
  let genCont = false;     // the text now arriving continues the scene just taken (NovelAI paused in the middle)
  let lastCommit = null;   // { text, at, final }
  let liveText = '';       // 👀 the text of the generation being written right now
  let liveShownAt = 0;
  let genTickAt = 0;
  // how long the story must stand still to count as finished: short after a full sentence, longer in the middle of one
  const genSettle = (t) => (ENDS_SENTENCE.test(t.slice(-12)) ? 1500 : 3500);
  const ENDS_SENTENCE = /[.!?…"”’'\])*»—–-]\s*$/;
  const liveAllowed = () => true;
  let liveShownText = '';
  // Puts the right text box on a picture that is already shown, without touching the picture itself.
  function swapVnBox(frame, entry, v, id) {
    const vt = vnTextFor(entry);
    if (!vt || !vnEnabled()) return '';
    const live = vnIsLive(entry);
    const older = vnPictureOlder(entry);
    const want = vnSig(vt) + (live ? '~live' : '');
    const old = [...frame.children].find((c) => c.classList.contains('nai-il-vn'));
    if (!old || old._sig !== want) {
      const turn = vnInputMode() !== 'off' ? { mode: vnInputMode(), viewer: v, send: (t, kind) => sendTurn(v, t, kind) } : null;
      const box = live ? makeVnBox(vt, VN_PAGE_CHARS, null, null, null)
        : makeVnBox(vt, VN_PAGE_CHARS, vnContinue() ? continueStory : null, turn, (newText) => editStoryText(v, id, vt, newText));
      box._sig = want;
      if (old) old.replaceWith(box); else frame.appendChild(box);
    }
    const chip = [...frame.children].find((c) => c.classList.contains('nai-il-older'));
    if (older && !chip) { const c = document.createElement('div'); c.className = 'nai-il-older'; c.textContent = '🖼 picture of the scene before'; c.title = 'The text is newer than this picture – the picture for it has not arrived (yet)'; frame.appendChild(c); }
    if (!older && chip) chip.remove();
    return want + (older ? '~old' : '');
  }
  // 👀 Shows the text being written on the newest picture, wherever that picture is on screen.
  function showLive(force) {
    if (!force && Date.now() - liveShownAt < 300) return;
    liveShownAt = Date.now();
    liveShownText = liveText;
    const newest = latestEntry(getHistory());
    if (!newest) return;
    for (const v of [...viewers]) {
      if (!v.isConnected || v.dataset.current !== newest.id || jobs.get(newest.id)) continue;
      const frame = v.querySelector('.nai-il-stage .nai-il-frame');
      if (frame && [...frame.children].some((c) => c.tagName === 'IMG')) swapVnBox(frame, newest, v, newest.id);
    }
    if (lb && !lb.mini && (lb.sceneIdx === null || lb.sceneIdx === undefined) && lb.id === newest.id && lb.frame && lb.frame.isConnected
      && [...lb.frame.children].some((c) => c.tagName === 'IMG') && !activeVn()) {
      const sig = swapVnBox(lb.frame, newest, lb.viewer, newest.id);
      if (sig) lb.sig = sig;
    }
  }
  function updateLastScene(text) {
    const k = storyKey();
    if (!k || !text) return false;
    const list = getScenes(k);
    const last = list[list.length - 1];
    if (!last) return false;
    if (squash(last.t) === squash(text)) return true;
    last.t = text;
    setScenes(list, k);
    return true;
  }
  // The story stood still (or a picture was asked for): the text since the last time is one generation = one scene.
  function genCommit() {
    const now = storyText();
    if (!now) return;
    genChangedAt = 0;
    const hadLive = !!liveText;
    liveText = '';
    const k = storyKey();
    if (k !== genKey) { // another story was opened
      genKey = k; seedScenes(); genMark = makeMark(); genBaseMark = null; genPrevText = now; genCont = false; lastCommit = null;
      renderAll(); if (lb) renderLightbox();
      return;
    }
    let fresh = textSince(genCont && genBaseMark ? genBaseMark : genMark);
    const lost = fresh === null; // the old ending is gone
    if (lost && genPrevText) fresh = appendedSince(genPrevText, now); // a retry replaced the last text
    if (fresh) {
      if (genCont && genBaseMark && updateLastScene(fresh)) { /* the second half of the same scene */ }
      else { pruneScenes(); if (!lost || !genBaseMark || textSince(genBaseMark) === null) genBaseMark = genMark; addScene(fresh); }
      vnGenSet({ t: fresh, at: Date.now() });
      lastCommit = { text: fresh, at: Date.now(), final: false };
    } else {
      // ✏️ an edit, an undo or a retry without new text at the end: the newest scene says what the story says now
      const list = getScenes();
      const last = list[list.length - 1];
      const mine = genBaseMark ? textSince(genBaseMark) : null;
      if (mine && last && !inStory(last.t, squash(now))) {
        updateLastScene(mine);
        vnGenSet({ t: mine, at: Date.now() });
        lastCommit = { text: mine, at: Date.now(), final: true };
      } else if (mine && last && squash(mine) !== squash(last.t) && squash(mine).length < squash(last.t).length * 3 + 200) {
        updateLastScene(mine); // a small change inside it
        vnGenSet({ t: mine, at: Date.now() });
      } else {
        pruneScenes(); // an undo took the scene away: show the one before
        const left = getScenes();
        const prev = left[left.length - 1];
        const gen = vnGenGet();
        if (left.length < list.length && prev && gen && squash(gen.t) !== squash(prev.t)) vnGenSet({ t: prev.t, at: Date.now() });
      }
    }
    genMark = makeMark();
    genPrevText = now;
    genCont = false;
    if (fresh || hadLive) markShownText();
    renderAll();
    if (lb) { updateSceneBar(); renderLightbox(); }
  }
  // Called whenever the story may have changed (by the page itself, so a covered or background tab keeps up) and by a slow clock.
  function genTick() {
    genTickAt = Date.now();
    const now = storyText();
    if (!now) return;
    if (genLastText === null) { genLastText = now; genPrevText = now; genMark = makeMark(); genKey = storyKey(); seedScenes(); return; }
    if (now !== genLastText) {
      const starting = !genChangedAt;
      genLastText = now;
      genChangedAt = Date.now();
      if (storyKey() !== genKey) return; // sorted out when it stands still
      if (starting) genCont = !!(lastCommit && !lastCommit.final && Date.now() - lastCommit.at < 6000 && !ENDS_SENTENCE.test(lastCommit.text));
      const fresh = textSince(genCont && genBaseMark ? genBaseMark : genMark);
      if (fresh && liveAllowed()) { if (fresh !== liveText) { liveText = fresh; showLive(); } }
      else if (liveText && fresh === '') { liveText = ''; showLive(); }
      return;
    }
    if (liveText && liveShownText !== liveText) showLive(true); // the last words of a burst
    if (!genChangedAt || Date.now() - genChangedAt < genSettle(now)) return;
    genCommit();
  }
  // A picture was asked for: the generation is over, whatever the clock says.
  function genFinishNow() {
    if (genLastText === null) return;
    storyDirty = true;
    const now = storyText();
    if (now && (now !== genLastText || genChangedAt || liveText)) { genLastText = now; genCommit(); }
    if (lastCommit) lastCommit.final = true;
  }
  function startGenWatcher() {
    setInterval(genTick, 700);
  }
  // Text for a picture's visual-novel box: the generation being written, or the latest one if it came after the picture.
  function vnTextFor(entry) {
    const own = entry && entry.data ? entry.data.t || '' : '';
    if (vnSource() !== 'since') return own;
    const h = getHistory();
    const newest = latestEntry(h);
    if (entry && newest && entry.id !== newest.id) return own; // older picture: its own text
    if (liveText) return liveText;
    const gen = vnGenGet();
    return gen && gen.t && (!entry || gen.at > pictureSince(entry)) ? gen.t : own;
  }
  // Is the text shown with this picture still being written?
  const vnIsLive = (entry) => { if (!liveText || vnSource() !== 'since') return false; const newest = latestEntry(getHistory()); return !entry || !newest || entry.id === newest.id; };
  // Is the text newer than the picture (its own picture has not arrived yet)?
  function vnPictureOlder(entry) {
    if (!entry || vnSource() !== 'since') return false;
    const newest = latestEntry(getHistory());
    if (newest && entry.id !== newest.id) return false;
    if (liveText) return true;
    const gen = vnGenGet();
    return !!(gen && gen.t && gen.at > pictureSince(entry) && squash(gen.t) !== squash((entry.data && entry.data.t) || ''));
  }
  function watchForNewStory() { /* the generation watcher picks the new text up by itself */ }

  // Returns true when the story generation was started.
  function continueStory() {
    const btn = findContinueButton();
    if (!btn) return false;
    watchForNewStory();
    btn.click();
    return true;
  }

  // ---- ✍️ Your turn: type what happens next (Text Adventure or Storyteller) ----
  const vnInputMode = () => { const m = GM_getValue('vnInput', 'off'); return m === 'adventure' || m === 'storyteller' ? m : 'off'; };
  const INPUT_MODE_NAMES = { off: 'off', adventure: 'Text adventure', storyteller: 'Storyteller' };
  const TURN_LABEL = '✍️ Your turn';
  const TURN_BUTTONS = { do: '▶ Do', say: '▶ Say', story: '▶ Story', write: '▶ Write' };

  function cycleInputMode() {
    const order = ['off', 'adventure', 'storyteller'];
    GM_setValue('vnInput', order[(order.indexOf(vnInputMode()) + 1) % order.length]);
    renderAll();
  }

  // Finds the NovelAI script's "✍️ Your turn" box and buttons closest to the given element.
  function findTurnControls(fromEl) {
    const isLabel = (e) => e.children.length === 0 && e.textContent.trim() === TURN_LABEL && !e.closest('.nai-il-viewer, .nai-il-lightbox');
    const findLabel = (scope) => [...scope.querySelectorAll('*')].find(isLabel) || null;
    let scope = fromEl ? fromEl.parentElement : null;
    while (scope && scope !== document.documentElement && !findLabel(scope)) scope = scope.parentElement;
    if (!scope || scope === document.documentElement) scope = document.body;
    const label = findLabel(scope);
    if (!label) return null;
    const input = [...scope.querySelectorAll('textarea, input:not([type]), input[type="text"]')]
      .find((el) => !el.closest('.nai-il-viewer, .nai-il-lightbox') && (label.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
    const buttons = {};
    const all = [...scope.querySelectorAll('button')].filter((b) => !b.closest('.nai-il-viewer, .nai-il-lightbox'));
    for (const [kind, text] of Object.entries(TURN_BUTTONS)) buttons[kind] = all.find((b) => b.textContent.trim() === text) || null;
    const cont = all.find((b) => b.textContent.trim() === CONTINUE_LABEL) || null;
    return input ? { input, buttons, cont } : null;
  }

  // Sets a value on a React-controlled input so the page notices the change.
  function setNativeValue(el, value) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Returns true when the text was handed to the NovelAI script.
  // 💡 Hint for the next turn: where the scene should go ("the innkeeper recognises her"). Typed beside the turn box or on the
  // map; it travels with the next turn you send (any kind, from anywhere) and is used once. Needs Story Illustrator 3.28+.
  const HINT_MARK = '⟫';
  const hintBoxes = new Set();
  function scriptAtLeast(major, minor) {
    const cd = readCastData() || (lb && lb.castData) || null;
    const v = cd && cd.sv ? String(cd.sv).split('.').map(Number) : null;
    return !!v && (v[0] > major || (v[0] === major && v[1] >= minor));
  }
  function hintBox(d) {
    const inp = d.createElement('input');
    inp.type = 'text';
    inp.className = 'nai-il-hint-in';
    inp.placeholder = '💡 Hint (optional): where should the scene go? e.g. the innkeeper recognises her';
    inp.title = 'Sent together with your next turn, as a sentence after it, so the AI takes the story that way. Used once.';
    inp.value = String(GM_getValue('sceneHint', '') || '');
    inp.maxLength = 240;
    for (const ev of ['keydown', 'keyup', 'keypress', 'click', 'pointerdown', 'pointerup']) inp.addEventListener(ev, (e) => e.stopPropagation());
    inp.addEventListener('input', () => { GM_setValue('sceneHint', inp.value); for (const o of hintBoxes) if (o !== inp && o.isConnected) o.value = inp.value; });
    hintBoxes.add(inp);
    return inp;
  }
  function takeHint() { // the hint, once
    const h = String(GM_getValue('sceneHint', '') || '').replace(/⟫/g, ' ').trim();
    if (!h || !scriptAtLeast(3, 28)) return '';
    GM_setValue('sceneHint', '');
    for (const o of [...hintBoxes]) { if (o.isConnected) o.value = ''; else hintBoxes.delete(o); }
    return h;
  }

  // 🌗 Mood: one plain sentence in the story's Author's Note that says how to write. The NovelAI script puts it there (and
  // replaces only its own sentence), so it colours everything the AI writes until you change it.
  const MOODS = [
    ['tense', '😰 Tense', 'Write in a tense, suspenseful manner, with short sentences and a sense of danger close by.'],
    ['action', '⚡ Action', 'Write in a fast, vivid manner full of movement and impact.'],
    ['mystery', '🕯 Mysterious', 'Write in a mysterious, atmospheric manner, hinting at secrets and leaving things half-seen.'],
    ['cosy', '☕ Cosy', 'Write in a warm, cosy manner, lingering on comfort, small gestures and gentle humour.'],
    ['comic', '😄 Comic', 'Write in a light, comedic manner with playful banter and funny mishaps.'],
    ['romance', '💞 Romantic', 'Write in a tender, romantic manner, attentive to glances, touch and unspoken feelings.'],
    ['dark', '🌑 Dark', 'Write in a dark, grim manner with a heavy atmosphere and moral weight.'],
  ];
  const moodNow = () => { const cd = readCastData() || (lb && lb.castData) || null; return cd && cd.md ? String(cd.md) : ''; };
  const moodLabel = () => { const m = MOODS.find((x) => x[0] === moodNow()); return '🌗 Mood' + (m ? ': ' + m[1].replace(/^\S+\s/, '') : moodNow() === 'own' ? ': your own' : ''); };
  function openMoodMenu(anchor, tell) {
    const d = anchor.ownerDocument;
    const old = d.querySelector('.nai-il-moodmenu');
    if (old) { old.remove(); return; }
    const say = (m) => { if (tell) tell(m); };
    const menu = d.createElement('div');
    menu.className = 'nai-il-moodmenu';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) menu.addEventListener(ev, (e) => e.stopPropagation());
    const pick = (id, text, label) => {
      menu.remove();
      if (!scriptAtLeast(3, 28)) { say('🌗 The mood needs Story Illustrator 3.28 or newer – import the newest script.'); return; }
      if (!sendCastRequest({ mood: { id, text } })) { say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
      say(id ? '🌗 Mood: ' + label + ' – written into the Author\'s Note.' : '🌗 Mood removed from the Author\'s Note.');
    };
    const cur = moodNow();
    const item = (label, tip, fn, on) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = label; b.title = tip; if (on) b.className = 'on'; b.addEventListener('click', (e) => { e.preventDefault(); fn(); }); menu.appendChild(b); };
    for (const [id, label, text] of MOODS) item(label, text, () => pick(id, text, label), cur === id);
    item('✏️ Your own…', 'Write the sentence yourself, e.g. "Write in a noir fashion with lush details and vivid characters."', () => {
      const t = (d.defaultView || window).prompt('How should the story be written? One plain sentence, no brackets:', 'Write in a ');
      if (t && t.trim().length > 12) pick('own', t.trim(), 'your own'); else menu.remove();
    }, cur === 'own');
    item('✖ No mood', 'Remove the mood sentence from the Author\'s Note (your own text there stays)', () => pick('', '', ''), false);
    const r = anchor.getBoundingClientRect();
    const vw = (d.defaultView || window).innerWidth, vh = (d.defaultView || window).innerHeight;
    menu.style.left = Math.max(6, Math.min(vw - 196, r.left)) + 'px';
    if (r.top > vh / 2) menu.style.bottom = Math.max(6, vh - r.top + 4) + 'px'; else menu.style.top = (r.bottom + 4) + 'px';
    d.body.appendChild(menu);
    const away = (e) => { if (!menu.contains(e.target) && e.target !== anchor) { menu.remove(); d.removeEventListener('pointerdown', away, true); } };
    d.addEventListener('pointerdown', away, true);
  }

  function sendTurn(fromEl, text, kind) {
    const ctl = findTurnControls(fromEl);
    if (!ctl) return false;
    if (ctl.buttons[kind]) { const h = takeHint(); if (h) text = (text.trim() ? text.trim() + ' ' : '') + HINT_MARK + ' ' + h; } // 💡 the hint rides along
    if (!text.trim()) {
      if (!ctl.cont) return false;
      watchForNewStory();
      ctl.cont.click();
      return true;
    }
    const btn = ctl.buttons[kind];
    if (!btn) return false;
    setNativeValue(ctl.input, text);
    setTimeout(() => { watchForNewStory(); btn.click(); }, 450); // let NovelAI save the text first
    return true;
  }

  // ---- ✏️ Edit the visual-novel text → the NovelAI script changes the story to match ----
  const EDIT_LABEL = '✏️ Text edit';
  const EDIT_BUTTON = '✏️ Apply text edit';

  function findEditControls(fromEl) {
    const isLabel = (e) => e.children.length === 0 && e.textContent.trim() === EDIT_LABEL && !e.closest('.nai-il-viewer, .nai-il-lightbox');
    const findLabel = (scope) => [...scope.querySelectorAll('*')].find(isLabel) || null;
    let scope = fromEl ? fromEl.parentElement : null;
    while (scope && scope !== document.documentElement && !findLabel(scope)) scope = scope.parentElement;
    if (!scope || scope === document.documentElement) scope = document.body;
    const label = findLabel(scope);
    if (!label) return null;
    const input = [...scope.querySelectorAll('textarea, input:not([type]), input[type="text"]')]
      .find((el) => !el.closest('.nai-il-viewer, .nai-il-lightbox') && (label.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
    const button = [...scope.querySelectorAll('button')].find((b) => !b.closest('.nai-il-viewer, .nai-il-lightbox') && b.textContent.trim() === EDIT_BUTTON);
    return input && button ? { input, button } : null;
  }

  const squash = (t) => String(t || '').replace(/\s+/g, ' ').trim();

  // Sends the edit to the NovelAI script; returns false if its controls can't be found.
  function editStoryText(fromEl, id, oldText, newText) {
    const ctl = findEditControls(fromEl);
    if (!ctl) return false;
    setNativeValue(ctl.input, JSON.stringify({ old: oldText, new: newText }));
    setTimeout(() => ctl.button.click(), 450); // let NovelAI save the request first
    // Show the edited text right away.
    const h = getHistory();
    const entry = h.find((e) => e.id === id);
    if (entry) { entry.data = { ...entry.data, t: newText }; setHistory(h); }
    renderAll();
    // Check the story afterwards; keep the "where the text ended" mark in step with the edit.
    setTimeout(() => {
      const ok = squash(storyText()).includes(squash(newText).slice(-2000));
      if (!ok) {
        const h2 = getHistory();
        const e2 = h2.find((e) => e.id === id);
        if (e2) { e2.data = { ...e2.data, t: oldText }; setHistory(h2); }
        renderAll();
        alert('The story could not be updated with your edit (the text may have changed in the story meanwhile). The text box shows the story text again.');
        return;
      }
      const hist = getHistory();
      if (hist.length && hist[hist.length - 1].id === id) markShownText();
    }, 2500);
    return true;
  }

  function showEditForm(box, body, tag, text, onEdit) {
    box.classList.add('nai-il-vn-editing');
    tag.innerHTML = '';
    body.textContent = '';
    const form = document.createElement('div');
    form.className = 'nai-il-vn-editor';
    const ta = document.createElement('textarea');
    ta.value = text;
    const row = document.createElement('div');
    row.className = 'nai-il-turn-row';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'primary';
    save.textContent = '💾 Save to story';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    const hint = document.createElement('span');
    hint.className = 'nai-il-vn-edit-hint';
    hint.textContent = 'Ctrl+Enter saves · Esc cancels';
    const err = document.createElement('div');
    err.className = 'nai-il-vn-edit-hint';
    err.style.color = '#ffb0b0';
    const close = () => { form.remove(); box.classList.remove('nai-il-vn-editing'); box._restart(); };
    const doSave = () => {
      const newText = ta.value.trim();
      if (!newText || newText === text.trim()) { close(); return; }
      if (onEdit(newText)) { form.remove(); box.classList.remove('nai-il-vn-editing'); body.textContent = '💾 Saving your edit to the story…'; }
      else err.textContent = 'Could not reach the NovelAI script – update it and keep the 🎨 Illustration panel open.';
    };
    save.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); doSave(); });
    cancel.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); close(); });
    ta.addEventListener('keydown', (e) => {
      e.stopPropagation(); // keep NovelAI shortcuts and the full-screen Esc out of the box
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); doSave(); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    ['click', 'mousedown', 'keyup', 'keypress'].forEach((ev) => form.addEventListener(ev, (e) => e.stopPropagation()));
    row.append(save, cancel, hint);
    form.append(ta, row, err);
    box.appendChild(form);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
  }

  function showTurnForm(box, body, tag, turn) {
    box.classList.add('nai-il-vn-turn');
    tag.innerHTML = '';
    const form = document.createElement('div');
    form.className = 'nai-il-turn';
    const title = document.createElement('div');
    title.className = 'nai-il-turn-title';
    title.textContent = turn.mode === 'adventure' ? '✍️ Your turn – what do you do?' : '✍️ Your turn – write what happens next';
    const ta = document.createElement('textarea');
    ta.placeholder = turn.mode === 'adventure' ? 'e.g. open the door  /  Hello, who are you?' : 'e.g. Selka smiled and took his hand.';
    const row = document.createElement('div');
    row.className = 'nai-il-turn-row';
    const err = document.createElement('div');
    err.className = 'nai-il-turn-err';
    // 🎯 Who you are, and who the action or words are aimed at: the characters in the scene.
    const castNow = turn.mode === 'adventure' ? (readCastData() || {}) : {};
    const names = [...new Set(((castNow.c) || []).map((m) => m && String(m.n || '').trim()).filter(Boolean))];
    const heroNow = String(castNow.hero || '').trim();
    let me = names.includes(heroNow) ? heroNow : names.includes(GM_getValue('turnYou', '')) ? GM_getValue('turnYou', '') : '';
    let target = names.includes(GM_getValue('turnTarget', '')) ? GM_getValue('turnTarget', '') : '';
    const chipRow = (labelText, tip, opts, onPick) => {
      const r = document.createElement('div');
      r.className = 'nai-il-turn-row nai-il-turn-aim';
      const lbl = document.createElement('span');
      lbl.textContent = labelText;
      lbl.title = tip;
      r.appendChild(lbl);
      const chips = opts.map(([v, text, title]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.title = title;
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onPick(v); ta.focus(); });
        r.appendChild(b);
        return [b, v];
      });
      return { r, chips };
    };
    const youRow = chipRow('🙋 You are:', 'The character "you" means in the story – your action starts from them in the picture',
      names.map((n) => [n, n, '"You" in the story is ' + n]), (v) => pickMe(v));
    const aimRow = chipRow('🎯 To:', 'Who your action (Do) or words (Say) are aimed at',
      [['', 'Nobody', 'Not aimed at anyone'], ...names.map((n) => [n, n, 'Aim it at ' + n + ' – Do "punch" → You punch ' + n + '. · Say → You say to ' + n + ', "…"'])],
      (v) => pickTarget(v));
    function pickTarget(v) {
      target = v === me ? '' : v;
      GM_setValue('turnTarget', target);
      aimRow.chips.forEach(([b, n]) => { b.classList.toggle('on', n === target); b.disabled = !!n && n === me; });
    }
    function pickMe(v) {
      me = v;
      GM_setValue('turnYou', v);
      youRow.chips.forEach(([b, n]) => b.classList.toggle('on', n === me));
      pickTarget(target);
    }
    if (names.length) pickMe(me);
    const go = (kind) => {
      const said = ta.value.trim();
      const to = target && said && (kind === 'do' || kind === 'say') ? target : '';
      const meta = [to ? 'to=' + to : '', me && said ? 'me=' + me : ''].filter(Boolean).join(';');
      const aimed = meta ? '@[' + meta + '] ' + said : ta.value;
      if (turn.send(aimed, kind)) {
        form.remove();
        box.classList.remove('nai-il-vn-turn');
        body.textContent = '⏳ The story continues…';
      } else {
        err.textContent = 'Could not reach the NovelAI script – update it and keep the 🎨 Illustration panel open.';
      }
    };
    const kinds = turn.mode === 'adventure'
      ? [['do', 'Do', true], ['say', 'Say', false], ['story', 'Story', false]]
      : [['write', 'Write', true]];
    let chosenKind = kinds[0][0]; // Enter sends with this one
    const kindButtons = {};
    for (const [kind, label, primary] of kinds) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (primary) b.className = 'primary';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(kind); });
      kindButtons[kind] = b;
      row.appendChild(b);
    }
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = '▶ Just continue';
    skip.title = 'Continue the story without adding text';
    skip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); ta.value = ''; go(kinds[0][0]); });
    row.appendChild(skip);
    ta.addEventListener('keydown', (e) => {
      e.stopPropagation(); // keep NovelAI shortcuts out of the box
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(chosenKind); }
    });
    ['click', 'mousedown', 'keyup', 'keypress'].forEach((ev) => form.addEventListener(ev, (e) => e.stopPropagation()));


    body.textContent = '';
    form.append(title, ta, hintBox(document));
    if (names.length) form.append(youRow.r, aimRow.r);
    const moodBtn = document.createElement('button');
    moodBtn.type = 'button';
    moodBtn.textContent = moodLabel();
    moodBtn.title = 'How the story is written from now on – one plain sentence in the Author\'s Note (tense, cosy, comic…)';
    moodBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openMoodMenu(moodBtn, (m) => { err.textContent = m; setTimeout(() => { if (moodBtn.isConnected) moodBtn.textContent = moodLabel(); }, 2500); }); });
    row.appendChild(moodBtn);
    form.append(voiceRow(ta, turn.mode, (m) => { err.textContent = m; }), row, err);
    box.appendChild(form);
    setTimeout(() => ta.focus(), 0);
  }

  // ---- 🎤 Speak in your language → the AI of the NovelAI script writes it in English ----
  // The browser's own speech recognition (Chrome, Edge, Android Chrome; asks once for the microphone) turns what you say into
  // text while you speak; when you stop, the NovelAI script translates it into English for the story (a few AI tokens).
  // You read it in the box and send it with Do / Say / Write as usual. 🌐 translates text you typed in your language.
  const VOICE_LANGS = [['pt-BR', '🇧🇷 PT'], ['pt-PT', '🇵🇹 PT'], ['es-ES', '🇪🇸 ES'], ['en-US', '🇺🇸 EN']];
  const voiceLang = () => { const l = GM_getValue('voiceLang', 'pt-BR'); return VOICE_LANGS.some(([k]) => k === l) ? l : 'pt-BR'; };
  function translateTurn(text, mode, done) {
    const id = 'tr' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    if (!scriptAtLeast(3, 64)) { done(null, 'update the NovelAI script (3.64 or newer) to translate'); return; }
    if (!sendCastRequest({ translate: { id, text: String(text).slice(0, 2000), mode, lang: voiceLang() } })) { done(null, 'keep the script\'s 🎨 Illustration panel open'); return; }
    let n = 0;
    const wait = () => {
      const ans = readMapAnswer(id);
      if (ans && typeof ans.t === 'string' && ans.t.trim()) { done(ans.t.trim(), ''); return; }
      if ((ans && ans.err) || ++n > 60) { done(null, (ans && ans.err) || 'the AI did not answer'); return; }
      setTimeout(wait, 700);
    };
    setTimeout(wait, 1200);
  }
  function voiceRow(ta, mode, say) {
    const d = ta.ownerDocument;
    const win = d.defaultView || window;
    const r = d.createElement('div');
    r.className = 'nai-il-turn-row nai-il-turn-voice';
    const mic = d.createElement('button');
    mic.type = 'button';
    const lang = d.createElement('button');
    lang.type = 'button';
    const tr = d.createElement('button');
    tr.type = 'button';
    tr.textContent = '🌐 To English';
    tr.title = 'Translate what is in the box into English (the AI of the NovelAI script)';
    const showLang = () => { lang.textContent = (VOICE_LANGS.find(([k]) => k === voiceLang()) || VOICE_LANGS[0])[1]; lang.title = 'The language you speak – click to change' + (voiceLang() === 'en-US' ? ' (English: no translation)' : ''); };
    let rec = null, base = '', heard = '', busy = false;
    const idle = () => { mic.textContent = '🎤 Speak'; mic.classList.remove('on'); mic.title = 'Speak in your language – it is written in English for the story'; };
    idle();
    showLang();
    const translate = (text) => {
      if (!text.trim() || busy) return;
      if (voiceLang() === 'en-US' && text === heard) { say(''); return; }
      busy = true;
      tr.disabled = true; mic.disabled = true;
      say('🌐 Writing it in English…');
      translateTurn(text, mode, (t, e) => {
        busy = false; tr.disabled = false; mic.disabled = false;
        if (!t) { say('🌐 Not translated: ' + e + '. Your words stay in the box.'); return; }
        setNativeValue(ta, t);
        say('🌐 In English – check it, then send.');
        ta.focus();
      });
    };
    mic.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Rec) { say('🎤 This browser has no speech recognition – use Chrome or Edge (or your keyboard\'s microphone).'); return; }
      if (rec) { rec.stop(); return; }
      rec = new Rec();
      rec.lang = voiceLang();
      rec.continuous = true;
      rec.interimResults = true;
      base = ta.value.trim() ? ta.value.trim() + ' ' : '';
      heard = '';
      rec.onresult = (ev) => {
        let fin = '', mid = '';
        for (let k = 0; k < ev.results.length; k++) { const t = ev.results[k][0].transcript; if (ev.results[k].isFinal) fin += t; else mid += t; }
        heard = (fin + mid).replace(/\s+/g, ' ').trim();
        ta.value = base + heard;
      };
      rec.onerror = (ev) => {
        const why = ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'the microphone is blocked – allow it for novelai.net in the browser (🔒 next to the address)'
          : ev.error === 'no-speech' ? 'nothing was heard' : ev.error === 'network' ? 'speech recognition needs the internet' : String(ev.error || 'error');
        say('🎤 ' + why);
      };
      rec.onend = () => {
        rec = null;
        idle();
        const all = (base + heard).trim();
        if (heard && voiceLang() !== 'en-US') translate(all);
        else if (heard) say('');
      };
      try { rec.start(); } catch (err) { rec = null; say('🎤 Could not start: ' + (err && err.message ? err.message : err)); return; }
      mic.textContent = '⏹ Stop';
      mic.classList.add('on');
      mic.title = 'Stop listening – then it is written in English';
      say('🎤 Listening… speak, then press ⏹ Stop.');
    });
    lang.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const i = VOICE_LANGS.findIndex(([k]) => k === voiceLang());
      GM_setValue('voiceLang', VOICE_LANGS[(i + 1) % VOICE_LANGS.length][0]);
      showLang();
    });
    tr.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); translate(ta.value.trim()); });
    r.append(mic, lang, tr);
    return r;
  }

  // Same text + same options = keep the running text box instead of restarting it.
  const vnSig = (text) => String(text) + '|' + vnInputMode() + '|' + vnContinue();

  let vnLast = { text: '', page: 0 };
  function makeVnBox(text, maxLen, onFinished, turn, onEdit, onPage) {
    const prepared = text && typeof text === 'object' && Array.isArray(text.pages) ? text : null; // 🎭 layered: pages + speakers
    const box = document.createElement('div');
    box.className = 'nai-il-vn';
    box._sig = vnSig(prepared ? prepared.sig : text);
    box._text = text;
    if (prepared) text = prepared.full;
    box.title = 'Click or press ' + vnKeys().join(' / ') + ' to continue';
    const body = document.createElement('span');
    const tag = document.createElement('span');
    tag.className = 'nai-il-vn-tag';
    box.append(body, tag);
    if (onEdit) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'nai-il-vn-editbtn';
      editBtn.textContent = '✏️';
      editBtn.title = 'Edit this text – the story is changed to match';
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearInterval(timer);
        showEditForm(box, body, tag, text, onEdit);
      });
      box.appendChild(editBtn);
    }
    const pages = prepared ? (prepared.pages.length ? prepared.pages : ['']) : vnPages(text, maxLen);
    let page = 0;
    let shown = 0;
    let timer = null;
    // the same text, grown or simply shown again: stay on the page the reader is on
    let resume = false;
    if (!prepared && vnLast.text && text.length >= vnLast.text.length - 2 && text.startsWith(vnLast.text.slice(0, Math.max(1, vnLast.text.length - 2)))) {
      page = Math.min(vnLast.page, pages.length - 1);
      resume = true;
    }
    const done = () => shown >= pages[page].length;
    const paint = () => {
      body.textContent = pages[page].slice(0, shown);
      const last = page === pages.length - 1;
      tag.innerHTML = !done() ? ''
        : (last && turn ? (page + 1) + ' / ' + pages.length + ' · click for your turn <b>✍️</b>'
        : last && onFinished ? (page + 1) + ' / ' + pages.length + ' · ' + (onFinished.label || 'click to continue the story') + ' <b>▶</b>'
          : (page + 1) + ' / ' + pages.length + ' <b>▼</b>');
    };
    const type = () => {
      clearInterval(timer);
      if (onPage) onPage(page);
      if (!prepared) vnLast = { text, page };
      if (resume) { resume = false; shown = pages[page].length; paint(); return; } // no typing effect or reading aloud again
      if (GM_getValue('vnTypewriter', false) !== true) { shown = pages[page].length; paint(); return; } // instant (default)
      shown = 0;
      timer = setInterval(() => {
        if (!box.isConnected) { clearInterval(timer); return; }
        shown = Math.min(pages[page].length, shown + 2);
        paint();
        if (done()) clearInterval(timer);
      }, 22);
    };
    box._restart = () => { page = 0; type(); };
    box.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('.nai-il-turn, .nai-il-vn-editor')) return;
      e.preventDefault();
      e.stopPropagation();
      if (box.classList.contains('nai-il-vn-turn') || box.classList.contains('nai-il-vn-editing')) return;
      if (!done()) { clearInterval(timer); shown = pages[page].length; paint(); return; }
      if (page === pages.length - 1 && turn) { showTurnForm(box, body, tag, turn); return; }
      if (page === pages.length - 1 && onFinished) {
        if (onFinished()) {
          body.textContent = '⏳ The story continues…';
          tag.innerHTML = '';
        } else {
          tag.innerHTML = 'Update the NovelAI script to continue the story from here';
        }
        return;
      }
      page = (page + 1) % pages.length;
      type();
    });
    type();
    return box;
  }

  // ---------------------------------------------------------------
  // Fit the image inside whatever box NovelAI gives the panel/window
  // ---------------------------------------------------------------
  function clippingBox(el) {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const st = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(st.overflowY) && a.clientHeight > 0 && a.clientHeight < window.innerHeight - 4) return a;
    }
    return null;
  }

  function fitImage(v) {
    const img = v.querySelector('.nai-il-stage img');
    if (!img) return;
    const box = clippingBox(v);
    const bar = v.querySelector('.nai-il-bar');
    const reserve = (bar ? bar.offsetHeight : 34) + 28; // buttons + spacing stay visible
    let available = window.innerHeight * 0.55;
    if (box) {
      // Space from the top of the image area to the bottom of the panel (content above it included).
      const stageEl = v.querySelector('.nai-il-stage') || v;
      const offset = stageEl.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      const below = box.clientHeight - offset - reserve;
      // If a lot of content sits above the image, fit it to the whole panel instead (it can be scrolled to).
      available = Math.min(available, below >= 140 ? below : box.clientHeight - reserve);
    }
    available = Math.max(140, Math.floor(available));
    img.style.maxHeight = available + 'px';
    img.style.maxWidth = '100%';
    img.style.width = 'auto';
    img.style.height = 'auto';
    const stage = v.querySelector('.nai-il-stage');
    if (stage) stage.style.minHeight = '0';
    const vn = v.querySelector('.nai-il-vn');
    if (vn) {
      const w = img.getBoundingClientRect().width || 300;
      vn.style.fontSize = Math.max(10, Math.min(15, w / 30)).toFixed(1) + 'px';
    }
    if (box && !v._observed) {
      v._observed = true;
      try { new ResizeObserver(() => fitImage(v)).observe(box); } catch (e) { /* older browsers */ }
    }
  }

  window.addEventListener('resize', () => {
    for (const v of viewers) if (v.isConnected) fitImage(v);
    if (lb && !lb.win) layoutLightbox();
  });

  // ---------------------------------------------------------------
  // Settings in full screen: NovelAI's own Illustration controls slide in as a side panel
  // ---------------------------------------------------------------
  const SCRIPT_BUTTONS = { generate: '🎨 Generate image', rewrite: '🤖 Rewrite scene & actions with AI' };
  let drawer = null; // { root, hosts, bar }

  const isOurs = (el) => !!el.closest('.nai-il-viewer, .nai-il-lightbox, .nai-il-drawer-bar');
  function scriptButton(scope, text) {
    return [...(scope || document).querySelectorAll('button')].find((b) => !isOurs(b) && b.textContent.trim() === text) || null;
  }

  // The NovelAI script's review controls around a viewer (the smallest box that also holds "🎨 Generate image").
  function configRoot(v) {
    for (let a = v && v.parentElement; a && a !== document.body; a = a.parentElement) {
      if (scriptButton(a, SCRIPT_BUTTONS.generate)) return a;
    }
    return null;
  }

  function liveViewer() {
    if (lb && lb.viewer && lb.viewer.isConnected) return lb.viewer;
    for (const v of viewers) if (v.isConnected) return v;
    return null;
  }

  function applyDrawer() {
    if (!drawer) return true;
    const root = configRoot(liveViewer());
    if (!root) return false;
    if (drawer.root !== root) {
      if (drawer.root) drawer.root.classList.remove('nai-il-drawer');
      drawer.hosts.forEach((h) => h.classList.remove('nai-il-drawer-host'));
      drawer.root = root;
      // Every box around the controls (up to the page body) is lifted above full screen and made
      // invisible while the side panel is open, so nothing traps or covers the controls.
      drawer.hosts = [];
      for (let a = root.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
        a.classList.add('nai-il-drawer-host');
        drawer.hosts.push(a);
      }
    }
    if (!root.classList.contains('nai-il-drawer')) root.classList.add('nai-il-drawer');
    return true;
  }

  function closeDrawer() {
    if (!drawer) return;
    if (drawer.root) drawer.root.classList.remove('nai-il-drawer');
    drawer.hosts.forEach((h) => h.classList.remove('nai-il-drawer-host'));
    if (drawer.bar) drawer.bar.remove();
    drawer = null;
    if (lb) { lb.el.classList.remove('nai-il-has-drawer'); layoutLightbox(); }
    if (lb) lb.tools.querySelector('.nai-il-tool-msg').textContent = '';
  }

  function lightboxTools(inWindow, win) {
    const tools = document.createElement('div');
    tools.className = 'nai-il-tools';
    const msg = document.createElement('span');
    msg.className = 'nai-il-tool-msg';
    const notFound = () => { msg.textContent = 'Can\'t find the 🎨 Illustration controls – update the NovelAI script and keep its panel open.'; };
    const add = (text, title, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      setBtnText(b, text);
      b.title = title;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); msg.textContent = ''; fn(); });
      tools.appendChild(b);
    };
    add('📚 Scenes', 'Every story generation so far, with its text and picture – go back, replay, edit the text or redraw', () => openScenesCard());
    add('📤 NAI Studio', 'Send this scene to the NAI Studio app: its picture prompt (scene, characters, settings) and/or its story text for the Scene Creator', () => openStudioCard());
    add('⚔️ Fight', 'Fight someone in the scene with melee, ranged and magic skills – 💪 Strength gives your HP and damage, you win 💰 money', () => openFightPicker());
    tools.appendChild(accountSelect());
    if (inWindow) {
      add('⛶ Full screen', 'Fill the whole screen (Esc leaves full screen)', () => {
        const d = win.document;
        if (d.fullscreenElement) d.exitFullscreen().catch(() => {});
        else d.documentElement.requestFullscreen().catch(() => { msg.textContent = 'Full screen was blocked – try F11.'; });
      });
    } else {
      // (Scene & characters, New window, Map and Layered view left this side panel at the user's wish: the map has its own
      // 🗺 button on the picture, the window and the layered view are still under the picture in the script's panel.)
      add('📱 Picture bar', 'Only the picture and the character buttons, docked to the page – read the story itself (good on phones)', () => {
        openMini(lb && lb.viewer);
      });
    }
    // 🔒 Lock / unlock the scene (clicks the NovelAI script's button and shows its new state).
    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    const findLock = () => [...document.querySelectorAll('button')]
      .find((b) => !isOurs(b) && /^(🔒 Lock scene|🔓 Unlock scene)$/.test(b.textContent.trim())) || null;
    const showLock = () => {
      const b = findLock();
      setBtnText(lockBtn, b ? b.textContent.trim() : '🔒 Lock scene');
      lockBtn.title = b && b.textContent.includes('Unlock')
        ? 'The location and characters are locked – click to detect them from the story again'
        : 'Keep the same location and characters for the next pictures';
    };
    lockBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const b = findLock();
      if (!b) { notFound(); return; }
      b.click();
      setTimeout(showLock, 700);
      setTimeout(showLock, 1600);
    });
    showLock();
    tools.appendChild(lockBtn);
    // View switch: 🖼 scene view (full pictures – the standard) ⇄ 🎭 layered view (optional).
    // Switching also turns the NovelAI script's layered mode on/off, so the scene view works exactly as before.
    const vnBtn = document.createElement('button');
    vnBtn.type = 'button';
    const findVnToggle = () => [...document.querySelectorAll('button')]
      .find((b) => !isOurs(b) && /^🎭 Layered VN: (ON|OFF)$/.test(b.textContent.trim())) || null;
    const showVn = () => {
      const layered = layeredView();
      setBtnText(vnBtn, layered ? '🖼 Scene view' : '🎭 Layered view');
      vnBtn.title = layered
        ? 'Back to the standard view: one full picture per moment'
        : 'Optional: backgrounds + character sprites made automatically, with speaker names and emotions';
      refreshBtn.style.display = layered ? '' : 'none';
      if (costBtn) costBtn.style.display = layered ? '' : 'none';
      if (fixBtn) fixBtn.style.display = layered ? 'none' : '';
    };
    vnBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      msg.textContent = '';
      const want = !layeredView();
      const b = findVnToggle();
      if (want && !b) { notFound(); return; }
      GM_setValue('vnView', want ? 'layered' : 'scene');
      if (b && /: ON$/.test(b.textContent.trim()) !== want) b.click(); // script follows the view
      if (want) msg.textContent = 'Reading the story for the layered view…';
      showVn();
      renderLightbox();
      setTimeout(() => { if (msg.textContent.startsWith('Reading the story')) msg.textContent = ''; }, 10000);
    });
    if (layeredView()) tools.appendChild(vnBtn); // only as the way back while the layered view is on
    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    setBtnText(refreshBtn, '🎭 Refresh scene');
    refreshBtn.title = 'Read the newest story text again: location, characters, speakers and emotions';
    refreshBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const b = [...document.querySelectorAll('button')].find((x) => !isOurs(x) && x.textContent.trim() === '🎭 Update VN scene');
      if (b) { b.click(); msg.textContent = 'Reading the story…'; setTimeout(() => { if (msg.textContent === 'Reading the story…') msg.textContent = ''; }, 8000); }
      else notFound();
    });
    tools.appendChild(refreshBtn);
    var costBtn = document.createElement('button');
    costBtn.type = 'button';
    setBtnText(costBtn, '💰 Picture settings');
    costBtn.title = 'Size, steps, framing and emotions of the automatic backgrounds and sprites – to save Anlas';
    costBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openAssetSettings(); });
    tools.appendChild(costBtn);
    var fixBtn = document.createElement('button');
    fixBtn.type = 'button';
    setBtnText(fixBtn, '👎 Wrong');
    fixBtn.title = 'The picture missed the scene? Say what is wrong and it is redrawn with your correction';
    fixBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openFixCard(); });
    tools.appendChild(fixBtn);
    showVn();
    add('🤖 Rewrite with AI', 'Let the AI rewrite the scene and actions from the story', () => {
      const b = scriptButton(configRoot(liveViewer()), SCRIPT_BUTTONS.rewrite);
      if (b) { b.click(); msg.textContent = 'Rewriting…'; setTimeout(() => { if (msg.textContent === 'Rewriting…') msg.textContent = ''; }, 8000); } else notFound();
    });
    add('🎨 Generate image', 'Make a new image from the current settings', () => {
      const b = scriptButton(configRoot(liveViewer()), SCRIPT_BUTTONS.generate);
      if (b) b.click(); else notFound();
    });
    tools.appendChild(msg);
    return tools;
  }

  // "🎨 Generate image" → icon + label, so narrow columns can show just the icon.
  function setBtnText(b, text) {
    const sp = String(text).indexOf(' ');
    const icon = sp > 0 ? text.slice(0, sp) : text;
    const rest = sp > 0 ? text.slice(sp + 1) : '';
    b.textContent = '';
    const i = document.createElement('span');
    i.className = 'nai-il-btn-icon';
    i.textContent = icon;
    b.appendChild(i);
    if (rest) {
      const l = document.createElement('span');
      l.className = 'nai-il-btn-label';
      l.textContent = rest;
      b.appendChild(l);
    }
    if (!b.title) b.title = text;
  }

  // ---------------------------------------------------------------
  // 👥 Characters in full screen: read from the NovelAI script's [[illustration-cast]] line,
  // edited through its "🧩 Cast edit" box.
  // ---------------------------------------------------------------
  const CAST_MARK = '[[illustration-cast]]';
  const CAST_LABEL = '🧩 Cast edit';
  const CAST_BUTTON = '🧩 Apply cast edit';
  const CAST_SLOTS = 6;
  const CAST_COLORS = ['#c0504d', '#3f7fbf', '#4f9a52', '#d08a2e', '#8a5bb0', '#2f9ea8'];
  let castEl = null;

  let castElWalkAt = 0;
  function readCastData() {
    if (!castEl || !castEl.isConnected || !castEl.textContent.trim().startsWith(CAST_MARK)) {
      castEl = null;
      if (Date.now() - castElWalkAt < 4000) return null; // the page scan finds it; search by hand only now and then
      castElWalkAt = Date.now();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeValue && n.nodeValue.includes(CAST_MARK) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest('.ProseMirror, [contenteditable="true"], textarea, input, .nai-il-lightbox')) continue;
        if (el.textContent.trim().startsWith(CAST_MARK)) { castEl = el; break; }
      }
    }
    if (!castEl) return null;
    castEl.style.display = 'none';
    try {
      const data = JSON.parse(castEl.textContent.trim().slice(CAST_MARK.length));
      if (Array.isArray(data)) return { c: data };
      return data && Array.isArray(data.c) ? data : null;
    } catch (e) { return null; }
  }

  function findCastControls() {
    const isLabel = (e) => e.children.length === 0 && e.textContent.trim() === CAST_LABEL && !isOurs(e);
    const label = [...document.querySelectorAll('*')].find(isLabel);
    if (!label) return null;
    let scope = label.parentElement;
    const btnIn = (sc) => [...sc.querySelectorAll('button')].find((b) => !isOurs(b) && b.textContent.trim() === CAST_BUTTON);
    while (scope && scope !== document.body && !btnIn(scope)) scope = scope.parentElement;
    if (!scope) return null;
    const input = [...scope.querySelectorAll('textarea, input:not([type]), input[type="text"]')]
      .find((el) => !isOurs(el) && (label.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
    const button = btnIn(scope);
    return input && button ? { input, button } : null;
  }

  // Hands a request to the NovelAI script's "🧩 Cast edit" box; false if it can't be found. Requests go one after
  // another: two sent close together used to share the box, so the first was lost and the second sent twice.
  const castQueue = [];
  let castBusy = false;
  function sendCastRequest(req) {
    const ctl = findCastControls();
    if (!ctl) return false;
    castQueue.push(JSON.stringify(req));
    if (!castBusy) pumpCast();
    setTimeout(() => renderCast(true), 1500);
    setTimeout(() => renderCast(true), 3000);
    return true;
  }
  function pumpCast() {
    const next = castQueue.shift();
    if (next === undefined) { castBusy = false; return; }
    castBusy = true;
    const ctl = findCastControls();
    if (!ctl) { castQueue.length = 0; castBusy = false; return; }
    setNativeValue(ctl.input, next);
    setTimeout(() => { // let NovelAI save the request first
      const c = findCastControls() || ctl;
      if (c.input.value !== next) setNativeValue(c.input, next);
      c.button.click();
      setTimeout(pumpCast, 300);
    }, 450);
  }
  const CAST_MISSING = 'Can\'t find the 🧩 Cast edit box – update the NovelAI script and keep its 🎨 Illustration panel open.';

  // A card over the image (character editor or ⚙️ Scene); only one at a time.
  function showCard(card, editing) {
    if (lb.editor) lb.editor.remove();
    card.addEventListener('click', (e) => e.stopPropagation());
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeCastEditor(); }
      e.stopPropagation(); // typing never advances the visual novel
    });
    lb.center.appendChild(card);
    lb.editor = card;
    lb.editing = editing;
    renderCast(true);
  }

  // ---------------------------------------------------------------
  // 📤 NAI Studio: hand the scene on screen to the NAI Studio app (desktop or Android) – its picture prompt
  // (scene, characters, settings) and/or its story text, which opens there in the Scene Creator.
  // Desktop: a local connection to the app on this computer. Phone: a naistudio:// link. Or copy and paste.
  // Nothing is generated by this; the app only fills its boxes.
  // ---------------------------------------------------------------
  const STUDIO_PREFIX = 'NAISTUDIO1:';
  const STUDIO_PORT = 47800;
  function studioScenePackage(data) {
    const chars = (Array.isArray(data.c) ? data.c : []).filter((c) => c && c.p);
    const coords = chars.length > 0 && chars.every((c) => typeof c.x === 'number');
    const scene = {
      prompt: data.p || '', uc: data.n || '', model: data.m || 'nai-diffusion-4-5-full',
      width: data.w || 832, height: data.h || 1216, steps: data.st || 28, scale: data.sc ?? 5,
      sampler: data.sa || 'k_euler_ancestral', seed: Number.isFinite(data.s) && data.s !== null ? data.s : null,
      cfg_rescale: data.cr || 0, quality: data.q !== false, use_coords: coords,
      characters: chars.map((c) => {
        const o = { prompt: c.p, uc: c.u || '' };
        if (coords) { o.x = Math.min(0.9, Math.max(0.1, c.x)); o.y = typeof c.y === 'number' ? c.y : 0.5; }
        return o;
      }),
    };
    return scene;
  }
  function studioEncode(pkg) {
    const bytes = new TextEncoder().encode(JSON.stringify(pkg));
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function studioStoryText(list, i, count, limit) {
    const from = Math.max(0, i - count + 1);
    let t = list.slice(from, i + 1).map((sc) => String(sc.t || '').trim()).filter(Boolean).join('\n\n');
    if (t.length > limit) t = t.slice(-limit).replace(/^\S*\s/, ''); // keep the end: that is where the story is now
    return t;
  }
  function openStudioCard() {
    if (!lb) return;
    if (lb.editing && lb.editing.studio) { closeCastEditor(); return; }
    const d = lb.doc;
    const list = getScenes();
    const i = list.length ? (lb.sceneIdx !== null && lb.sceneIdx !== undefined ? Math.min(lb.sceneIdx, list.length - 1) : list.length - 1) : -1;
    const src = i >= 0 ? sceneImageData(list, i) : (() => { const h = getHistory(); const e = h[h.length - 1]; return e && e.data ? { data: e.data, own: true } : null; })();
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h3 = d.createElement('h3');
    h3.textContent = '📤 Send to NAI Studio';
    card.appendChild(h3);
    const hint = d.createElement('div');
    hint.className = 'nai-il-cedit-hint';
    hint.textContent = i >= 0 ? 'Scene ' + (i + 1) + ' of ' + list.length + ' – the one on screen. NAI Studio only fills its boxes; you press Generate there.'
      : 'No scene yet – the newest picture prompt is used.';
    card.appendChild(hint);
    const checkRow = (text, on, disabled) => {
      const l = d.createElement('label');
      l.className = 'nai-il-cedit-check';
      const cb = d.createElement('input');
      cb.type = 'checkbox'; cb.checked = on && !disabled; cb.disabled = !!disabled;
      l.append(cb, d.createTextNode(' ' + text));
      card.appendChild(l);
      return cb;
    };
    const wantScene = checkRow(src ? 'Picture prompt: scene, characters and settings' + (src.own ? '' : ' (copied from an earlier picture)') : 'Picture prompt (no picture prompt found yet)', true, !src);
    const wantStory = checkRow('Story text, for the Scene Creator', i >= 0, i < 0);
    const sel = d.createElement('select');
    [[1, 'This scene only'], [2, 'This and the scene before'], [3, 'Last 3 scenes'], [5, 'Last 5 scenes'], [10, 'Last 10 scenes']]
      .forEach(([n, t]) => { const o = d.createElement('option'); o.value = String(n); o.textContent = t; sel.appendChild(o); });
    sel.value = String(GM_getValue('studioScenes', 1));
    sel.style.cssText = 'width:100%;padding:6px;border-radius:6px;background:#24243a;color:#eee;border:1px solid rgba(255,255,255,.2)';
    sel.disabled = i < 0;
    card.appendChild(sel);
    const msg = d.createElement('div');
    msg.className = 'nai-il-cedit-hint';
    const build = (limit) => {
      const pkg = { v: 1, app: 'story-illustrator' };
      if (wantScene.checked && src) pkg.scene = studioScenePackage(src.data);
      if (wantStory.checked && i >= 0) {
        GM_setValue('studioScenes', Number(sel.value) || 1);
        const t = studioStoryText(list, i, Number(sel.value) || 1, limit);
        if (t) pkg.story = { text: t };
      }
      if (!pkg.scene && !pkg.story) { msg.textContent = 'Tick what to send first.'; return null; }
      return pkg;
    };
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    row.style.flexWrap = 'wrap';
    const mk = (text, title, fn, primary) => {
      const b = d.createElement('button');
      b.type = 'button'; b.textContent = text; b.title = title;
      if (primary) b.className = 'primary';
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      row.appendChild(b);
      return b;
    };
    mk('Close', 'Close this card', () => closeCastEditor());
    mk('📋 Copy', 'Copy it as text; in NAI Studio open “Story Illustrator” and paste it', async () => {
      const pkg = build(12000);
      if (!pkg) return;
      const text = STUDIO_PREFIX + studioEncode(pkg);
      try {
        // some browsers never answer when the page is not allowed to copy: give up after a moment and show the text
        await Promise.race([(d.defaultView || window).navigator.clipboard.writeText(text),
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 1500))]);
        msg.textContent = 'Copied. In NAI Studio open “Story Illustrator” and paste it.';
      } catch (e) {
        const ta = d.createElement('textarea');
        ta.value = text; ta.readOnly = true; ta.style.minHeight = '5em';
        card.insertBefore(ta, row); ta.focus(); ta.select();
        msg.textContent = 'Copy this text, then paste it in NAI Studio under “Story Illustrator”.';
      }
    });
    mk('📱 Phone app', 'Open it in the NAI Studio app on this phone', () => {
      const pkg = build(4000);
      if (!pkg) return;
      const a = d.createElement('a');
      a.href = 'naistudio://link?d=' + studioEncode(pkg);
      a.target = '_blank'; a.rel = 'noopener';
      a.style.display = 'none';
      d.body.appendChild(a); a.click(); a.remove();
      msg.textContent = 'Opening NAI Studio… If nothing happens, the app is not installed on this device – use 📋 Copy instead.';
    });
    mk('🖥 Desktop app', 'Send it to NAI Studio running on this computer', () => {
      const pkg = build(12000);
      if (!pkg) return;
      const port = Number(GM_getValue('studioPort', STUDIO_PORT)) || STUDIO_PORT;
      msg.textContent = 'Sending…';
      const failed = () => { msg.textContent = 'NAI Studio did not answer on this computer. Open the desktop app (its “Story Illustrator” button shows whether the link is on), or use 📋 Copy.'; };
      GM_xmlhttpRequest({
        method: 'POST', url: 'http://127.0.0.1:' + port + '/link',
        headers: { 'Content-Type': 'application/json', 'X-NAI-Studio': '1' },
        data: JSON.stringify(pkg), timeout: 5000,
        onload: (res) => {
          if (res.status >= 200 && res.status < 300) msg.textContent = 'Sent: ' + [pkg.scene ? 'picture prompt' : '', pkg.story ? 'story text' : ''].filter(Boolean).join(' and ') + '. Look at NAI Studio.';
          else failed();
        },
        onerror: failed, ontimeout: failed,
      });
    }, true);
    card.append(msg, row);
    showCard(card, { studio: true });
  }

  // 👎 The picture is wrong: say what, the NovelAI script rewrites the scene with that correction and redraws.
  function openFixCard() {
    if (!lb) return;
    if (lb.editing && lb.editing.fix) { closeCastEditor(); return; }
    const d = lb.doc;
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    h.textContent = '👎 What is wrong with this picture?';
    card.appendChild(h);
    const ta = d.createElement('textarea');
    ta.placeholder = 'e.g. she should be sitting on the bed · it is night · Bram is missing · they are fighting, not hugging';
    card.appendChild(ta);
    const rem = d.createElement('label');
    rem.className = 'nai-il-cedit-check';
    const rb = d.createElement('input');
    rb.type = 'checkbox';
    const rt = d.createElement('span');
    rt.textContent = 'Remember this for later pictures (adds it to the world guidelines)';
    rem.append(rb, rt);
    card.appendChild(rem);
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const msg = d.createElement('span');
    msg.className = 'nai-il-cedit-msg';
    const cancel = d.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', (e) => { e.stopPropagation(); closeCastEditor(); });
    const go = d.createElement('button');
    go.type = 'button';
    go.className = 'primary';
    go.textContent = '👎 Fix & redraw';
    const send = () => {
      const note = ta.value.trim();
      if (!note) { msg.textContent = 'Write what is wrong first.'; return; }
      if (!sendCastRequest({ fix: note, remember: rb.checked })) { msg.textContent = CAST_MISSING; return; }
      msg.textContent = '👎 Fixing and redrawing – the new picture appears here when it is ready.';
      go.disabled = true;
      setTimeout(() => { if (lb && lb.editor === card) closeCastEditor(); }, 1800);
    };
    go.addEventListener('click', (e) => { e.stopPropagation(); send(); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
    row.append(msg, cancel, go);
    card.appendChild(row);
    showCard(card, { fix: true });
    ta.focus();
  }

  // 💰 Picture settings for the layered view.
  function openAssetSettings() {
    if (!lb) return;
    if (lb.editing && lb.editing.assets) { closeCastEditor(); return; }
    const d = lb.doc;
    const o = vnOpt();
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    h.textContent = '💰 Picture settings (layered view)';
    card.appendChild(h);
    const pick = (label, value, options, hint) => {
      const l = d.createElement('label');
      l.textContent = label;
      const sel = d.createElement('select');
      for (const [v, t] of options) {
        const op = d.createElement('option');
        op.value = v; op.textContent = t;
        sel.appendChild(op);
      }
      sel.value = value;
      card.append(l, sel);
      if (hint) { const n = d.createElement('div'); n.className = 'nai-il-cedit-hint'; n.textContent = hint; card.appendChild(n); }
      return sel;
    };
    const sz = (k) => VN_SIZES[k];
    const fBg = pick('Background size', o.bgSize, [
      ['normal', 'Normal – ' + sz('bg').normal.join('×')],
      ['small', 'Small – ' + sz('bg').small.join('×') + ' (fewer Anlas, a bit softer)'],
      ['tiny', 'Tiny – ' + sz('bg').tiny.join('×') + ' (cheapest, blurry when big)'],
    ]);
    const fSp = pick('Character sprite size', o.spSize, [
      ['normal', 'Normal – ' + sz('sprite').normal.join('×')],
      ['small', 'Small – ' + sz('sprite').small.join('×') + ' (fewer Anlas)'],
      ['tiny', 'Tiny – ' + sz('sprite').tiny.join('×') + ' (cheapest, less detail)'],
    ]);
    const fFrame = pick('Sprite framing', o.frame, Object.entries(VN_FRAMES).map(([k, f]) => [k, f.label]),
      'Changing the framing makes new sprites (the old ones stay saved).');
    const fSteps = pick('Steps', String(o.steps), [
      ['same', 'Same as the NovelAI script settings'],
      ['28', '28 – best quality that is still free on Opus'],
      ['23', '23'],
      ['18', '18 – cheaper, a little rougher'],
      ['12', '12 – cheapest, rough'],
    ]);
    const fEmo = pick('Emotions to make per character', o.emotions, [
      ['all', 'All six – neutral, happy, sad, angry, surprised, embarrassed'],
      ['basic', 'Four – neutral, happy, sad, angry'],
      ['neutral', 'Neutral only – one sprite per character and outfit'],
    ], 'Emotions that are not made use the closest one that is.');
    const lab = (t) => { const l = d.createElement('label'); l.textContent = t; card.appendChild(l); };
    lab('Automatic');
    const check = (text, on) => {
      const w = d.createElement('label');
      w.className = 'nai-il-cedit-check';
      const c = d.createElement('input');
      c.type = 'checkbox'; c.checked = on;
      const t = d.createElement('span'); t.textContent = text;
      w.append(c, t);
      card.appendChild(w);
      return c;
    };
    const cBg = check('Make missing backgrounds', vnAutoBg());
    const cSp = check('Make missing character sprites', vnAutoSprites());
    const cPre = check('Prepare the emotions a scene needs in advance', vnPrefetch());
    const info = d.createElement('div');
    info.className = 'nai-il-cedit-hint';
    info.textContent = 'Opus: pictures are free when made one at a time at Normal size or smaller with 28 steps or less ' +
      '(models newer than V4.5 can cost Anlas after the usage limit). Other plans: smaller pictures and fewer steps cost less. ' +
      'Saved pictures are always reused for free. Made so far in this browser: ' + (GM_getValue('vnMade', 0) || 0) + '.';
    card.appendChild(info);
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const msg = d.createElement('span');
    msg.className = 'nai-il-cedit-msg';
    const cancel = d.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', (e) => { e.stopPropagation(); closeCastEditor(); });
    const save = d.createElement('button');
    save.type = 'button';
    save.className = 'primary';
    save.textContent = '💾 Save';
    save.addEventListener('click', (e) => {
      e.stopPropagation();
      GM_setValue('vnOpts', { bgSize: fBg.value, spSize: fSp.value, frame: fFrame.value, steps: fSteps.value, emotions: fEmo.value });
      GM_setValue('vnAutoBg', cBg.checked);
      GM_setValue('vnAutoSprites', cSp.checked);
      GM_setValue('vnPrefetch', cPre.checked);
      vnQueue.length = 0; // drop what was planned with the old settings
      msg.textContent = 'Saved ✓';
      setTimeout(() => {
        if (!lb) return;
        if (lb.editor === card) closeCastEditor();
        lb.vnId = null; lb.sig = null; // redraw the stage with the new settings
        renderLightbox();
      }, 400);
    });
    row.append(msg, cancel, save);
    card.appendChild(row);
    showCard(card, { assets: true });
  }

  const firstLetter = (name) => (Array.from(String(name || '').trim())[0] || '?').toUpperCase();

  function renderCast(force) {
    if (!lb || !lb.cast) return;
    const data = readCastData();
    const list = data ? data.c : null;
    const sig = JSON.stringify(data);
    if (!force && lb.castSig === sig) return;
    lb.castSig = sig;
    lb.castData = data;
    lb.castList = list || [];
    const d = lb.doc;
    const box = lb.cast;
    box.textContent = '';
    const title = d.createElement('div');
    title.className = 'nai-il-cast-title';
    title.textContent = '👥 Characters';
    box.appendChild(title);
    for (let k = 0; k < CAST_SLOTS; k++) {
      const c = lb.castList[k];
      const b = d.createElement('button');
      b.type = 'button';
      const chip = d.createElement('span');
      chip.className = 'nai-il-chip';
      const name = d.createElement('span');
      name.className = 'nai-il-chip-name';
      if (c) {
        chip.textContent = firstLetter(c.n);
        chip.style.background = CAST_COLORS[k % CAST_COLORS.length];
        name.textContent = c.n || 'Character ' + (k + 1);
        b.title = (c.n || 'Character ' + (k + 1)) + (c.o ? '\nOutfit: ' + c.o : '') + (c.a ? '\nAction: ' + c.a : '') +
          '\n(click to edit)';
        if (lb.editing && lb.editing.i === c.i) b.classList.add('nai-il-on');
        // 👆 hold (or right-click) a character: quick actions without opening the card
        let hold = null;
        let held = 0;
        const stopHold = () => { clearTimeout(hold); hold = null; };
        b.addEventListener('pointerdown', (e) => {
          if (e.button) return;
          const at = { x: e.clientX, y: e.clientY };
          stopHold();
          hold = setTimeout(() => { hold = null; held = Date.now(); openChipMenu(k, b); }, 520);
          const move = (m) => { if (Math.abs(m.clientX - at.x) + Math.abs(m.clientY - at.y) > 12) { stopHold(); b.removeEventListener('pointermove', move); } };
          b.addEventListener('pointermove', move);
        });
        for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stopHold);
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); stopHold(); held = Date.now(); openChipMenu(k, b); });
        b.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          if (Date.now() - held < 700) return; // that was a hold, not a tap
          closeChipMenu();
          openCastEditor(k);
        });
      } else {
        chip.textContent = '';
        name.textContent = '—';
        b.disabled = true;
        b.title = 'Empty slot';
      }
      b.append(chip, name);
      box.appendChild(b);
    }
    if (!list) {
      const n = d.createElement('div');
      n.className = 'nai-il-cast-note';
      n.textContent = 'Update the NovelAI script and keep its 🎨 Illustration panel open to edit characters here.';
      box.appendChild(n);
    }
  }

  function closeCastEditor() {
    if (!lb || !lb.editor) return;
    lb.editor.remove();
    lb.editor = null;
    lb.editing = null;
    renderCast(true);
  }


  // 👆 Quick actions for one character: lock / unlock the outfit, put on a saved outfit, open the card.
  let chipMenu = null;
  function closeChipMenu() {
    if (!chipMenu) return;
    chipMenu.el.remove();
    chipMenu.doc.removeEventListener('pointerdown', chipMenu.away, true);
    chipMenu = null;
  }
  function openChipMenu(k, anchor) {
    closeChipMenu();
    if (!lb) return;
    const c = lb.castList[k];
    if (!c) return;
    const d = lb.doc;
    const el = d.createElement('div');
    el.className = 'nai-il-chipmenu';
    const say = (t) => { if (lb && lb.mini) miniSay(t, 3200); else if (lb) { const m = lb.tools.querySelector('.nai-il-tool-msg'); if (m) m.textContent = t; } };
    const title = d.createElement('b');
    title.textContent = c.n || 'Character ' + (k + 1);
    el.appendChild(title);
    const item = (text, fn) => {
      const b = d.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeChipMenu(); fn(); });
      el.appendChild(b);
    };
    const note = (text) => { const n = d.createElement('small'); n.textContent = text; el.appendChild(n); };
    if (c.o) note('Wearing: ' + c.o);
    if (typeof c.ol === 'boolean') {
      item(c.ol ? '🔓 Unlock the outfit (follow the story again)' : '🔒 Lock this outfit', () => {
        if (!c.n) { say('Give this character a name first.'); return; }
        if (!sendCastRequest({ olock: { who: c.n, lock: !c.ol } })) { say(CAST_MISSING); return; }
        c.ol = !c.ol;
        say(c.ol ? '🔒 ' + c.n + '’s outfit is locked.' : '🔓 ' + c.n + '’s outfit follows the story again.');
      });
    } else note('🔒 Outfit lock: update the NovelAI script to 3.11.0');
    const who = String(c.n || '').trim().toLowerCase();
    const own = ((lb.castData && lb.castData.w) || []).filter((w) => who && String(w.who || '').trim().toLowerCase() === who && w.o !== c.o).slice(0, 6);
    for (const w of own) {
      item('👗 ' + (w.def ? '⭐ ' : '') + w.n, () => {
        if (!sendCastRequest({ i: c.i, o: w.o })) { say(CAST_MISSING); return; }
        c.o = w.o;
        say('👗 ' + (c.n || 'Character') + ' now wears: ' + w.n + '. Press 🔄 to draw it.');
      });
    }
    item('✏️ Open the card…', () => openCastEditor(k));
    d.body.appendChild(el);
    const view = lb.win || window;
    const r = anchor.getBoundingClientRect();
    const mw = el.offsetWidth, mh = el.offsetHeight;
    const left = Math.max(6, Math.min(view.innerWidth - mw - 6, r.left));
    const below = r.bottom + 6 + mh <= view.innerHeight - 6;
    el.style.left = left + 'px';
    el.style.top = Math.max(6, below ? r.bottom + 6 : r.top - mh - 6) + 'px';
    const away = (e) => { if (!el.contains(e.target)) closeChipMenu(); };
    chipMenu = { el, doc: d, away };
    setTimeout(() => { if (chipMenu && chipMenu.el === el) d.addEventListener('pointerdown', away, true); }, 0);
  }

  function openCastEditor(k) {
    if (!lb) return;
    const c = lb.castList[k];
    if (!c) return;
    if (lb.editing && lb.editing.i === c.i) { closeCastEditor(); return; } // click again closes
    const d = lb.doc;
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    const chip = d.createElement('span');
    chip.className = 'nai-il-chip';
    chip.textContent = firstLetter(c.n);
    chip.style.background = CAST_COLORS[k % CAST_COLORS.length];
    const ht = d.createElement('span');
    ht.textContent = c.n || 'Character ' + (k + 1);
    h.append(chip, ht);
    card.appendChild(h);
    const field = (label, value, multi, hint) => {
      const l = d.createElement('label');
      l.textContent = label;
      const f = d.createElement(multi ? 'textarea' : 'input');
      if (!multi) f.type = 'text';
      f.value = value || '';
      if (hint) f.placeholder = hint;
      card.append(l, f);
      return f;
    };
    const fName = field('Name', c.n, false);
    const fLook = field('Appearance (body, hair, eyes…)', c.l, true, 'e.g. tall woman, long blue hair, cat ears, green eyes');
    const fOutfit = field('Outfit', c.o, true, 'e.g. black leather armor, red cape');
    const fAction = field('Action (pose, expression)', c.a, false, 'e.g. sitting, smiling');
    const fInter = field('Interaction (done to someone – optional)', c.x, false, 'e.g. hug, holding hands');
    fOutfit.style.minHeight = '2.8em';
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const msg = d.createElement('span');
    msg.className = 'nai-il-cedit-msg';

    // 💾 remember the appearance (Look + UC) – saved apart from the outfit
    const remember = d.createElement('label');
    remember.className = 'nai-il-cedit-check';
    const rememberBox = d.createElement('input');
    rememberBox.type = 'checkbox';
    const rememberText = d.createElement('span');
    const savedNames = (lb.castData && lb.castData.saved) || [];
    const isSaved = () => savedNames.some((n) => String(n).trim().toLowerCase() === fName.value.trim().toLowerCase());
    const updRemember = () => {
      rememberText.textContent = isSaved() ? 'Update the saved appearance of ' + (fName.value.trim() || 'this character')
        : 'Remember this appearance (saved without the outfit)';
    };
    updRemember();
    fName.addEventListener('input', updRemember);
    remember.append(rememberBox, rememberText);
    fLook.after(remember);

    // 👗 wardrobe: pick a saved outfit, or save the one typed above
    const wardrobe = (lb.castData && lb.castData.w) || [];
    const wbox = d.createElement('div');
    wbox.className = 'nai-il-wardrobe';
    const pick = d.createElement('select');
    const fillPick = () => {
      pick.textContent = '';
      const first = d.createElement('option');
      first.value = '';
      first.textContent = wardrobe.length ? '👗 Wardrobe – choose an outfit… (' + wardrobe.length + ')' : '👗 Wardrobe is empty';
      pick.appendChild(first);
      const who = fName.value.trim().toLowerCase();
      const own = wardrobe.map((w, k) => ({ w, k })).filter((x) => who && String(x.w.who || '').trim().toLowerCase() === who);
      const other = wardrobe.map((w, k) => ({ w, k })).filter((x) => !(who && String(x.w.who || '').trim().toLowerCase() === who));
      const group = (title, items) => {
        if (!items.length) return;
        const g = d.createElement('optgroup');
        g.label = title;
        for (const { w, k } of items) {
          const o = d.createElement('option');
          o.value = String(k);
          o.textContent = (w.def ? '⭐ ' : '') + w.n + (title === 'Other outfits' && w.who ? ' (' + w.who + ')' : '') + ' – ' + w.o;
          g.appendChild(o);
        }
        pick.appendChild(g);
      };
      group((fName.value.trim() || 'This character') + '’s outfits', own);
      group(own.length ? 'Other outfits' : 'All outfits', other);
    };
    fillPick();
    fName.addEventListener('change', fillPick);
    pick.addEventListener('change', () => {
      const w = wardrobe[Number(pick.value)];
      if (w) { fOutfit.value = w.o; msg.textContent = '👗 ' + w.n + ' – press 💾 Save to wear it.'; }
      pick.value = '';
    });
    const wrow = d.createElement('div');
    wrow.className = 'nai-il-wardrobe-row';
    const wname = d.createElement('input');
    wname.type = 'text';
    wname.placeholder = 'Outfit name (e.g. Summer dress)';
    const wsave = d.createElement('button');
    wsave.type = 'button';
    wsave.textContent = '💾 Save to wardrobe';
    wsave.title = 'Save the outfit above to the wardrobe of this character';
    wsave.addEventListener('click', (e) => {
      e.stopPropagation();
      const o = fOutfit.value.trim();
      if (!o) { msg.textContent = 'Type an outfit first.'; return; }
      const item = { n: wname.value.trim() || (o.length > 40 ? o.slice(0, 37) + '…' : o), o, who: fName.value.trim(), def: false };
      if (!sendCastRequest({ wsave: item })) { msg.textContent = CAST_MISSING; return; }
      wardrobe.push(item);
      fillPick();
      wname.value = '';
      msg.textContent = '👗 Saved to the wardrobe ✓';
    });
    wrow.append(wname, wsave);

    // 🧹 Clear saved outfits: this character's (their ⭐ default stays) or the whole wardrobe
    const crow = d.createElement('div');
    crow.className = 'nai-il-wardrobe-row';
    const clearBtn = (label, title, all) => {
      const b = d.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const who = fName.value.trim();
        const mine = (w) => String(w.who || '').trim().toLowerCase() === who.toLowerCase();
        const going = wardrobe.filter((w) => (all ? true : mine(w) && !w.def));
        if (!all && !who) { msg.textContent = 'Give this character a name first.'; return; }
        if (!going.length) { msg.textContent = all ? 'The wardrobe is already empty.' : 'No saved outfits to clear for ' + who + (wardrobe.some((w) => mine(w)) ? ' (only the ⭐ default, which is kept).' : '.'); return; }
        const ask = all
          ? 'Remove ALL ' + going.length + ' saved outfits of every character, including ⭐ defaults?'
          : 'Remove the ' + going.length + ' saved outfit' + (going.length === 1 ? '' : 's') + ' of ' + who + '? Their ⭐ default outfit is kept.';
        if (!(d.defaultView || window).confirm(ask + '\n\nThis cannot be undone.')) return;
        if (!sendCastRequest({ wclear: all ? { all: true } : { who } })) { msg.textContent = CAST_MISSING; return; }
        for (let k = wardrobe.length - 1; k >= 0; k--) if (going.includes(wardrobe[k])) wardrobe.splice(k, 1);
        fillPick();
        msg.textContent = '🧹 Removed ' + going.length + ' saved outfit' + (going.length === 1 ? '' : 's') + ' ✓';
      });
      return b;
    };
    crow.append(
      clearBtn('🧹 Clear this character’s outfits', 'Remove the saved outfits of this character (their ⭐ default stays)', false),
      clearBtn('🧹 Clear all', 'Empty the whole wardrobe, for every character', true)
    );

    // ✨ Generate outfit: the AI makes one from the newest story text, personality (lorebook) and body
    const grow = d.createElement('div');
    grow.className = 'nai-il-wardrobe-row';
    const ghint = d.createElement('input');
    ghint.type = 'text';
    ghint.placeholder = 'Outfit idea (optional – e.g. winter ball, casual)';
    const gen = d.createElement('button');
    gen.type = 'button';
    gen.textContent = '✨ Generate outfit';
    gen.title = 'Let the AI design an outfit from the latest story text, the character’s personality and body';
    gen.addEventListener('click', (e) => {
      e.stopPropagation();
      const before = fOutfit.value.trim();
      const req = { gen: c.i, hint: ghint.value.trim(), n: fName.value.trim(), l: fLook.value.trim() };
      if (!sendCastRequest(req)) { msg.textContent = CAST_MISSING; return; }
      gen.disabled = true;
      gen.textContent = '✨ Designing…';
      msg.textContent = '';
      const started = Date.now();
      const poll = setInterval(() => {
        if (!lb || lb.editor !== card) { clearInterval(poll); return; }
        const data = readCastData();
        const now = data && data.c.find((x) => x.i === c.i);
        const done = now && now.o && now.o !== before;
        if (done || Date.now() - started > 60000) {
          clearInterval(poll);
          gen.disabled = false;
          gen.textContent = '✨ Generate outfit';
          if (done) {
            fOutfit.value = now.o;
            c.o = now.o;
            msg.textContent = '✨ New outfit on – 💾 Save to wardrobe to keep it.';
          } else msg.textContent = 'No outfit came back – check the status line in the NovelAI panel.';
        }
      }, 800);
    });
    grow.append(ghint, gen);
    wbox.append(pick, wrow, grow, crow);
    fOutfit.after(wbox);
    const cancel = d.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', (e) => { e.stopPropagation(); closeCastEditor(); });
    const save = d.createElement('button');
    save.type = 'button';
    save.className = 'primary';
    save.textContent = '💾 Save';
    save.addEventListener('click', (e) => {
      e.stopPropagation();
      const edit = { i: c.i, n: fName.value.trim(), l: fLook.value.trim(), o: fOutfit.value.trim(), a: fAction.value.trim(), x: fInter.value.trim() };
      if (rememberBox.checked) edit.remember = true;
      if (!sendCastRequest(edit)) { msg.textContent = CAST_MISSING; return; }
      Object.assign(c, edit); // show it right away
      msg.textContent = 'Saved ✓';
      setTimeout(() => { if (lb && lb.editor === card) closeCastEditor(); }, 600);
    });
    // 🗑 Delete: first click asks, second click removes the character from the scene.
    const del = d.createElement('button');
    del.type = 'button';
    del.className = 'danger';
    del.textContent = '🗑 Delete';
    del.title = 'Remove this character from the scene';
    let armed = false;
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!armed) {
        armed = true;
        del.textContent = '🗑 Click again to delete';
        setTimeout(() => { if (armed) { armed = false; del.textContent = '🗑 Delete'; } }, 4000);
        return;
      }
      armed = false;
      if (!sendCastRequest({ del: c.i })) { msg.textContent = CAST_MISSING; return; }
      closeCastEditor();
    });
    // 📖 Add to the lorebook (Lorebook Builder format, through the NovelAI script)
    const lrow = d.createElement('div');
    lrow.className = 'nai-il-cedit-row nai-il-lore-row';
    const lore = d.createElement('button');
    lore.type = 'button';
    const showLore = (inBook) => {
      lore.textContent = inBook ? '📖 In the lorebook ✓' : '📖 Add to lorebook';
      lore.disabled = !!inBook;
      lore.title = inBook ? (c.n || 'This character') + ' already has a lorebook entry'
        : 'Create a lorebook entry (Character, Personality, Physical appearance, Image tags, Outfit) in the Characters category';
    };
    showLore(c.lb);
    lore.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = fName.value.trim();
      if (!name) { msg.textContent = 'Give the character a name first.'; return; }
      if (!fLook.value.trim()) { msg.textContent = 'Give the character an appearance first.'; return; }
      if (!sendCastRequest({ lore: c.i, n: name, l: fLook.value.trim(), o: fOutfit.value.trim() })) { msg.textContent = CAST_MISSING; return; }
      lore.disabled = true;
      lore.textContent = '📖 Writing the entry…';
      msg.textContent = 'The AI writes the personality and appearance – this takes a few seconds.';
      const started = Date.now();
      const poll = setInterval(() => {
        if (!lb || lb.editor !== card) { clearInterval(poll); return; }
        const data = readCastData();
        const now = data && data.c.find((x) => x.i === c.i);
        if (now && now.lb) {
          clearInterval(poll);
          c.lb = true;
          showLore(true);
          msg.textContent = '📖 ' + name + ' was added to the lorebook.';
        } else if (Date.now() - started > 90000) {
          clearInterval(poll);
          showLore(false);
          msg.textContent = 'No lorebook entry yet – check the status line in the NovelAI panel (it may ask for permission).';
        }
      }, 1000);
    });
    lrow.appendChild(lore);
    row.append(del, msg, cancel, save);
    card.append(lrow, row);
    showCard(card, { i: c.i });
    fLook.focus();
  }

  // ---------------------------------------------------------------
  // 🎭 Layered visual novel: background per location + sprite per character/outfit/emotion.
  // The NovelAI script sends the scene as an [[illustration-vn]] line; anything missing is
  // generated automatically (one at a time), cut out, cached in this browser and reused.
  // ---------------------------------------------------------------
  const VN_MARK = '[[illustration-vn]]';
  const VN_BG = { w: 1216, h: 832 }; // shape of the stage
  // 💰 Picture settings for backgrounds and sprites (smaller / fewer steps / fewer emotions = fewer Anlas)
  const VN_SIZES = {
    bg: { normal: [1216, 832], small: [1024, 640], tiny: [768, 512] },
    sprite: { normal: [832, 1216], small: [640, 960], tiny: [512, 768] },
  };
  const VN_FRAMES = {
    cowboy: { tag: 'cowboy shot', h: 92, label: 'Cowboy shot (thighs up)' },
    full: { tag: 'full body', h: 97, label: 'Full body' },
    upper: { tag: 'upper body', h: 78, label: 'Upper body (waist up)' },
    portrait: { tag: 'portrait', h: 62, label: 'Portrait (head and shoulders)' },
  };
  const VN_EMO_SETS = {
    all: ['neutral', 'happy', 'sad', 'angry', 'surprised', 'embarrassed'],
    basic: ['neutral', 'happy', 'sad', 'angry'],
    neutral: ['neutral'],
  };
  const VN_OPT_DEFAULTS = { bgSize: 'normal', spSize: 'normal', frame: 'cowboy', steps: 'same', emotions: 'all' };
  const vnOpt = () => ({ ...VN_OPT_DEFAULTS, ...(GM_getValue('vnOpts', null) || {}) });
  function vnSteps(gp) {
    const o = vnOpt().steps;
    return o === 'same' ? gp.st : Number(o) || gp.st;
  }
  // An emotion outside the chosen set falls back to the closest one that is made.
  function vnEmotion(e) {
    const set = VN_EMO_SETS[vnOpt().emotions] || VN_EMO_SETS.all;
    if (set.includes(e)) return e;
    const near = { surprised: 'happy', embarrassed: 'happy', angry: 'sad', sad: 'neutral', happy: 'neutral' };
    let x = e;
    for (let k = 0; k < 4 && x && !set.includes(x); k++) x = near[x];
    return x && set.includes(x) ? x : 'neutral';
  }
  function framedPrompt(p) {
    const f = VN_FRAMES[vnOpt().frame] || VN_FRAMES.cowboy;
    return /\bcowboy shot\b/i.test(p) ? p.replace(/\bcowboy shot\b/i, f.tag) : p + ', ' + f.tag;
  }
  const vnAutoBg = () => GM_getValue('vnAutoBg', true) !== false;
  const vnAutoSprites = () => GM_getValue('vnAutoSprites', true) !== false;
  const vnPrefetch = () => GM_getValue('vnPrefetch', true) !== false;
  let vnEl = null;
  let vnLastOn = null;

  let vnElWalkAt = 0;
  function readVnData() {
    if (!vnEl || !vnEl.isConnected || !vnEl.textContent.trim().startsWith(VN_MARK)) {
      vnEl = null;
      if (Date.now() - vnElWalkAt < 4000) return null; // the page scan finds it; search by hand only now and then
      vnElWalkAt = Date.now();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeValue && n.nodeValue.includes(VN_MARK) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest('.ProseMirror, [contenteditable="true"], textarea, input, .nai-il-lightbox')) continue;
        if (el.textContent.trim().startsWith(VN_MARK)) { vnEl = el; break; }
      }
    }
    if (!vnEl) return null;
    vnEl.style.display = 'none';
    let d = null;
    try { d = JSON.parse(vnEl.textContent.trim().slice(VN_MARK.length)); } catch (e) { return null; }
    // switched on/off in the NovelAI panel → the view follows (the scene view stays the standard)
    if (d && typeof d.on === 'boolean') {
      if (vnLastOn !== null && d.on !== vnLastOn) GM_setValue('vnView', d.on ? 'layered' : 'scene');
      vnLastOn = d.on;
    }
    if (d && d.on) { try { attachVn(d); } catch (e) { /* scenes are optional */ } }
    return d;
  }
  // The scene to show: layered mode on and a scene with lines received.
  // The scene view (full pictures) is the standard; the layered view is shown only when chosen.
  const layeredView = () => GM_getValue('vnView', 'scene') === 'layered';
  function activeVn() {
    if (!layeredView()) return null;
    const d = readVnData();
    return d && d.on && d.id && Array.isArray(d.lines) && d.lines.length ? d : null;
  }

  // ---- asset cache (separate database from the full pictures) ----
  const assetDb = new Promise((resolve, reject) => {
    const req = indexedDB.open('story-illustrator-assets', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('assets');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  function assetDo(mode, fn) {
    return assetDb.then((db) => new Promise((res, rej) => {
      const tx = db.transaction('assets', mode);
      const r = fn(tx.objectStore('assets'));
      tx.oncomplete = () => res(r && r.result);
      tx.onerror = () => rej(tx.error);
    }));
  }
  const assetUrls = new Map(); // key -> object URL (null = known missing)
  const CUT_VERSION = 2; // sprites saved by an older cut-out are cut again (free – no new generation)
  const recutting = new Map();
  async function assetUrl(key) {
    if (assetUrls.has(key) && assetUrls.get(key)) return assetUrls.get(key);
    let blob = await assetDo('readonly', (s) => s.get(key)).catch(() => null);
    if (!blob) return null;
    if (key.startsWith('sp|')) {
      const ver = await assetDo('readonly', (s) => s.get('cutv|' + key)).catch(() => null);
      if (ver !== CUT_VERSION) {
        if (!recutting.has(key)) {
          recutting.set(key, (async () => {
            const cut = await finishSprite(blob);
            await assetPut(key, cut);
            await assetPut('cutv|' + key, CUT_VERSION);
            return cut;
          })().catch(() => blob));
        }
        blob = await recutting.get(key);
        recutting.delete(key);
        if (assetUrls.get(key)) return assetUrls.get(key);
      }
    }
    const url = URL.createObjectURL(blob);
    assetUrls.set(key, url);
    return url;
  }
  const assetPut = (key, blob) => assetDo('readwrite', (s) => s.put(blob, key));
  function clearAssets() {
    return assetDo('readwrite', (s) => s.clear()).then(() => { assetUrls.clear(); });
  }

  function hashStr(s) {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }
  const seedFor = (s) => parseInt(hashStr('seed|' + s).slice(0, 8), 16) % 4294967295;
  function bgJob(vn) {
    const [w, h] = VN_SIZES.bg[vnOpt().bgSize] || VN_SIZES.bg.normal;
    const req = { ...vn.gp, st: vnSteps(vn.gp), p: vn.bg, c: [], n: vn.bgNeg || '', w, h, s: seedFor('bg|' + vn.loc) };
    return { key: 'bg|' + hashStr(JSON.stringify([req.m, req.p, req.n])), kind: 'bg', req, label: 'background: ' + vn.loc };
  }
  function spriteJob(vn, ch, emotionIn) {
    const emotion = vnEmotion(emotionIn);
    const emo = (vn.emo && vn.emo[emotion]) || '';
    const [w, h] = VN_SIZES.sprite[vnOpt().spSize] || VN_SIZES.sprite.normal;
    const req = { ...vn.gp, st: vnSteps(vn.gp), p: [framedPrompt(ch.p), emo].filter(Boolean).join(', '), c: [], n: vn.spriteNeg || '', w, h,
      s: seedFor('sprite|' + ch.n.toLowerCase() + '|' + ch.p) }; // same seed for every emotion → same person
    return { key: 'sp|' + hashStr(JSON.stringify([req.m, req.p, req.n])), kind: 'sprite', req, label: ch.n + ' (' + emotion + ')' };
  }

  // ---- generation queue: one image at a time; what is on screen goes first ----
  const vnQueue = [];
  const vnFailed = new Map(); // key -> time of the failure (not retried for 5 minutes)
  let vnRunning = null;
  let vnLastError = '';
  function enqueue(job, priority) {
    if (!job) return;
    if (vnRunning && vnRunning.key === job.key) return;
    if (assetUrls.get(job.key)) return;
    const f = vnFailed.get(job.key);
    if (f && Date.now() - f < 300000) return;
    const have = vnQueue.find((j) => j.key === job.key);
    if (have) { have.priority = Math.min(have.priority, priority); return; }
    vnQueue.push({ ...job, priority, added: Date.now() });
    runVnQueue();
  }
  async function runVnQueue() {
    if (vnRunning || !vnQueue.length) return;
    vnQueue.sort((a, b) => a.priority - b.priority || a.added - b.added);
    const job = vnQueue.shift();
    vnRunning = job; // claim the queue before anything async – only one image at a time
    if (await assetUrl(job.key)) { vnRunning = null; setTimeout(runVnQueue, 0); return; } // made earlier
    if (!authToken()) { vnRunning = null; vnLastError = 'No NovelAI login found – log in to novelai.net to make backgrounds and sprites.'; vnQueue.length = 0; refreshStage(); return; }
    refreshStage();
    try {
      let blob = await firstFileFromZip(await callImageApi(job.req));
      if (job.kind === 'sprite') blob = await finishSprite(blob);
      await assetPut(job.key, blob);
      if (job.kind === 'sprite') await assetPut('cutv|' + job.key, CUT_VERSION);
      GM_setValue('vnMade', (GM_getValue('vnMade', 0) || 0) + 1);
      assetUrls.delete(job.key);
      vnLastError = '';
    } catch (e) {
      vnFailed.set(job.key, Date.now());
      vnLastError = 'Could not make ' + job.label + ': ' + e.message;
    }
    vnRunning = null;
    refreshStage();
    setTimeout(runVnQueue, 150);
  }

  // ---- sprites: V5 draws real transparency; anything else gets its plain background cut out ----
  async function hasTransparency(blob) {
    const bmp = await createImageBitmap(blob);
    const w = 104, h = Math.max(1, Math.round(104 * bmp.height / bmp.width));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    const d = ctx.getImageData(0, 0, w, h).data;
    let clear = 0;
    for (let k = 3; k < d.length; k += 4) if (d[k] < 20) clear++;
    return clear / (w * h) > 0.08; // a real cut-out has lots of see-through pixels
  }
  async function finishSprite(blob) {
    try { if (await hasTransparency(blob)) return blob; } catch (e) { /* not decodable here – try the cut-out */ }
    return cutOut(blob);
  }

  // ---- sprite cut-out: remove the plain background around the character ----
  async function cutOut(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const w = img.naturalWidth, h = img.naturalHeight;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const im = ctx.getImageData(0, 0, w, h);
      const d = im.data;
      const N = w * h;
      // 1) A smoothed copy (5×5 box blur) so grain and noise don't count as edges.
      const sm = new Float32Array(N * 3);
      const tmp = new Float32Array(N * 3);
      const RAD = 2;
      for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) {
        let acc = 0, n = 0;
        for (let x = -RAD; x <= RAD; x++) if (x >= 0 && x < w) { acc += d[(y * w + x) * 4 + c]; n++; }
        for (let x = 0; x < w; x++) {
          tmp[(y * w + x) * 3 + c] = acc / n;
          const out = x - RAD, inn = x + RAD + 1;
          if (out >= 0) { acc -= d[(y * w + out) * 4 + c]; n--; }
          if (inn < w) { acc += d[(y * w + inn) * 4 + c]; n++; }
        }
      }
      for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
        let acc = 0, n = 0;
        for (let y = -RAD; y <= RAD; y++) if (y >= 0 && y < h) { acc += tmp[(y * w + x) * 3 + c]; n++; }
        for (let y = 0; y < h; y++) {
          sm[(y * w + x) * 3 + c] = acc / n;
          const out = y - RAD, inn = y + RAD + 1;
          if (out >= 0) { acc -= tmp[(out * w + x) * 3 + c]; n--; }
          if (inn < h) { acc += tmp[(inn * w + x) * 3 + c]; n++; }
        }
      }
      // 2) Edge strength: how fast the colour changes at each pixel. Shading and vignettes change slowly,
      //    outlines, hard edges and even blurry edges change fast.
      const edge = new Float32Array(N);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const l = (y * w + Math.max(0, x - 1)) * 3, r = (y * w + Math.min(w - 1, x + 1)) * 3;
        const u = (Math.max(0, y - 1) * w + x) * 3, dn = (Math.min(h - 1, y + 1) * w + x) * 3;
        let e = 0;
        for (let c = 0; c < 3; c++) e += Math.abs(sm[r + c] - sm[l + c]) + Math.abs(sm[dn + c] - sm[u + c]);
        edge[p] = e;
      }
      // 3) Background colour = median of the top edge and the upper sides (the bottom is mostly character).
      const rs = [], gs = [], bs = [];
      const take = (x, y) => { const k = (y * w + x) * 4; if (d[k + 3] < 20) return; rs.push(d[k]); gs.push(d[k + 1]); bs.push(d[k + 2]); };
      for (let x = 0; x < w; x += 2) { take(x, 0); take(x, 1); }
      for (let y = 0; y < h * 0.45; y += 2) { take(0, y); take(1, y); take(w - 1, y); take(w - 2, y); }
      const med = (a) => { a.sort((p, q) => p - q); return a.length ? a[a.length >> 1] : 255; };
      const R = med(rs), G = med(gs), B = med(bs);
      // 4) Flood the background from the top and the sides, never across an edge.
      const SEED = 80, EDGE = 10, FAR = 230;
      const bg = new Uint8Array(N);
      const stack = new Int32Array(N);
      let sp = 0;
      const farFromBg = (p) => Math.abs(sm[p * 3] - R) + Math.abs(sm[p * 3 + 1] - G) + Math.abs(sm[p * 3 + 2] - B);
      const seed = (p) => {
        if (bg[p]) return;
        if (d[p * 4 + 3] >= 20 && (farFromBg(p) >= SEED || edge[p] >= EDGE)) return;
        bg[p] = 1; stack[sp++] = p;
      };
      for (let x = 0; x < w; x++) seed(x); // top
      for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); } // sides (not the bottom: the body is cut off there)
      while (sp) {
        const p = stack[--sp];
        const x = p % w, y = (p / w) | 0;
        const tryN = (q) => {
          if (bg[q]) return;
          if (d[q * 4 + 3] >= 20 && (edge[q] >= EDGE || farFromBg(q) >= FAR)) return;
          bg[q] = 1; stack[sp++] = q;
        };
        if (x > 0) tryN(p - 1);
        if (x < w - 1) tryN(p + 1);
        if (y > 0) tryN(p - w);
        if (y < h - 1) tryN(p + w);
      }
      // 5) The fringe (up to 3 px in from the background): fade out what is still close to the background
      //    colour next to it and take that colour out of it (no white halo).
      let cleared = 0;
      for (let p = 0; p < N; p++) if (bg[p]) { d[p * 4 + 3] = 0; cleared++; }
      const near = new Int32Array(N).fill(-1); // nearest background pixel
      let ring = [];
      for (let p = 0; p < N; p++) if (bg[p]) near[p] = p;
      for (let p = 0; p < N; p++) {
        if (bg[p]) continue;
        const x = p % w, y = (p / w) | 0;
        const nb = x > 0 && bg[p - 1] ? p - 1 : x < w - 1 && bg[p + 1] ? p + 1 : y > 0 && bg[p - w] ? p - w : y < h - 1 && bg[p + w] ? p + w : -1;
        if (nb >= 0) { near[p] = nb; ring.push(p); }
      }
      for (let depth = 0; depth < 3 && ring.length; depth++) {
        const next = [];
        for (const p of ring) {
          const k = p * 4, nb = near[p];
          const r0 = sm[nb * 3], g0 = sm[nb * 3 + 1], b0 = sm[nb * 3 + 2];
          const t = Math.abs(d[k] - r0) + Math.abs(d[k + 1] - g0) + Math.abs(d[k + 2] - b0);
          if (t >= 160) continue; // real character colour – the fringe ends here
          const a = Math.max(0.12, Math.min(1, (t - 15) / 145));
          d[k] = Math.max(0, Math.min(255, Math.round((d[k] - r0 * (1 - a)) / a)));
          d[k + 1] = Math.max(0, Math.min(255, Math.round((d[k + 1] - g0 * (1 - a)) / a)));
          d[k + 2] = Math.max(0, Math.min(255, Math.round((d[k + 2] - b0 * (1 - a)) / a)));
          d[k + 3] = Math.min(d[k + 3], Math.round(a * 255));
          if (a > 0.85) continue; // nearly solid: stop going deeper here
          const x = p % w, y = (p / w) | 0;
          for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
            if (q >= 0 && near[q] < 0) { near[q] = nb; next.push(q); }
          }
        }
        ring = next;
      }
      ctx.putImageData(im, 0, 0);
      cutOut.last = { cleared: cleared / N };
      return await new Promise((res) => cv.toBlob((bl) => res(bl || blob), 'image/png'));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // ---- what each page of text means for the stage ----
  const squashLine = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  function vnScript(vn, override) {
    const pages = [], meta = [];
    if (override) {
      // edited text: find which tagged line each page came from
      let last = { s: '', f: '', e: 'neutral' };
      for (const p of vnPages(override, VN_PAGE_CHARS)) {
        const q = squashLine(p).slice(0, 25);
        const hit = vn.lines.find((l) => q && squashLine(l.t).includes(q));
        if (hit) last = hit;
        pages.push(p); meta.push(last);
      }
    } else {
      for (const l of vn.lines) for (const p of vnPages(l.t, VN_PAGE_CHARS)) { pages.push(p); meta.push(l); }
    }
    return { pages, meta, full: override || vn.lines.map((l) => l.t).join('\n'), sig: vn.id + '|' + (override || '') };
  }

  // Make sure everything this scene needs is (being) made.
  function prepareVn(vn) {
    if (vnAutoBg()) enqueue(bgJob(vn), 0);
    if (!vnAutoSprites()) return;
    for (const ch of vn.chars || []) enqueue(spriteJob(vn, ch, 'neutral'), 0);
    if (!vnPrefetch()) return;
    for (const l of vn.lines) {
      const ch = (vn.chars || []).find((c) => c.n === l.f);
      if (ch && l.e && l.e !== 'neutral') enqueue(spriteJob(vn, ch, l.e), 1);
    }
  }

  // ---- the stage ----
  function buildStage(vn) {
    const d = lb.doc;
    const stage = d.createElement('div');
    stage.className = 'nai-il-vnstage';
    const bg = d.createElement('img');
    bg.className = 'nai-il-vnbg';
    bg.alt = '';
    const cg = d.createElement('img');
    cg.className = 'nai-il-vncg';
    cg.alt = '';
    const actors = d.createElement('div');
    actors.className = 'nai-il-vnactors';
    const chip = d.createElement('div');
    chip.className = 'nai-il-vnchip';
    const name = d.createElement('div');
    name.className = 'nai-il-vnname';
    stage.append(bg, actors, cg, chip, name);
    bg.addEventListener('load', () => bg.classList.add('on'));
    // clicking the picture advances the text, like any visual novel
    stage.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest && e.target.closest('.nai-il-vn')) return;
      const vb = stage.querySelector('.nai-il-vn');
      if (vb) vb.click();
    });
    const list = (vn.chars || []).slice(0, 6);
    const sprites = list.map((ch, k) => {
      const box = d.createElement('div');
      box.className = 'nai-il-vnactor';
      box.style.height = (VN_FRAMES[vnOpt().frame] || VN_FRAMES.cowboy).h + '%';
      box.style.left = ((k + 1) / (list.length + 1) * 100) + '%';
      box.style.zIndex = String(10 + k);
      const im = d.createElement('img');
      im.alt = ch.n;
      im.addEventListener('load', () => im.classList.add('on'));
      const ph = d.createElement('div');
      ph.className = 'nai-il-vnph';
      ph.textContent = firstLetter(ch.n);
      ph.style.background = CAST_COLORS[k % CAST_COLORS.length];
      box.append(ph, im);
      actors.appendChild(box);
      return { ch, box, im, ph, k, emotion: 'neutral', shownKey: null };
    });
    return { vn, stage, bg, cg, chip, name, sprites, cur: null };
  }

  async function paintStage() {
    const st = lb && lb.vnStage;
    if (!st || !st.stage.isConnected) return;
    const vn = st.vn;
    const line = st.cur || { s: '', f: '', e: 'neutral' };
    // CG: a full picture made after this scene was received covers the stage until the next scene
    const nw = latestEntry(getHistory()); // redrawn old scenes are not this moment's picture
    const cgOn = !st.past && nw && st.since && nw.t > st.since && !jobs.size;
    if (cgOn) {
      const u = await urlFor(nw.id);
      if (u && st.cg.getAttribute('src') !== u) st.cg.src = u;
      lb.link.href = u || lb.link.href;
      lb.link.download = 'illustration-' + nw.id + '.png';
    }
    st.cg.classList.toggle('on', !!cgOn);
    // background
    const bj = bgJob(vn);
    const bu = await assetUrl(bj.key);
    if (bu) { if (st.bg.getAttribute('src') !== bu) { st.bg.classList.remove('on'); st.bg.src = bu; } }
    else if (lb.vnLastBg && !st.bg.getAttribute('src')) st.bg.src = lb.vnLastBg; // keep the old place until the new one is ready
    if (bu) lb.vnLastBg = bu;
    // focus character's emotion follows the line; the others keep theirs
    if (line.f) for (const s of st.sprites) if (s.ch.n === line.f) s.emotion = line.e || 'neutral';
    const someoneSpeaks = !!line.s && st.sprites.some((s) => s.ch.n === line.s);
    for (const s of st.sprites) {
      let url = null;
      for (const emo of [s.emotion, 'neutral']) {
        const job = spriteJob(vn, s.ch, emo);
        url = await assetUrl(job.key);
        if (url) break;
        if (vnAutoSprites() && !st.past) enqueue(job, 0); // needed right now (older scenes use what is saved)
      }
      if (!url) url = lb.vnSpriteFallback && lb.vnSpriteFallback[s.ch.n]; // their last face from an earlier scene
      if (url) {
        if (s.im.getAttribute('src') !== url) { s.im.classList.remove('on'); s.im.src = url; }
        lb.vnSpriteFallback = lb.vnSpriteFallback || {};
        lb.vnSpriteFallback[s.ch.n] = url;
      }
      s.ph.style.display = url ? 'none' : 'flex';
      s.box.classList.toggle('speaking', s.ch.n === line.s);
      s.box.classList.toggle('dim', someoneSpeaks && s.ch.n !== line.s);
    }
    // speaker name tag
    const k = st.sprites.findIndex((s) => s.ch.n === line.s);
    const vb = st.stage.querySelector('.nai-il-vn');
    if (vb) st.name.style.bottom = (st.stage.clientHeight - vb.offsetTop) + 'px';
    st.name.textContent = line.s || '';
    st.name.style.display = line.s && !cgOn ? 'block' : 'none';
    st.name.style.background = k >= 0 ? CAST_COLORS[k % CAST_COLORS.length] : '#555';
    // what is being made
    const waiting = vnQueue.length + (vnRunning ? 1 : 0);
    const making = vnRunning || vnQueue[0];
    st.chip.textContent = making ? '🎨 Making ' + making.label + (waiting > 1 ? ' (+' + (waiting - 1) + ' more)' : '') + '…'
      : (vnLastError || '');
    st.chip.classList.toggle('err', !making && !!vnLastError);
    st.chip.style.display = st.chip.textContent ? 'block' : 'none';
  }
  let paintTimer = null;
  function refreshStage() {
    clearTimeout(paintTimer);
    paintTimer = setTimeout(() => { paintStage().catch(() => {}); }, 30);
  }

  // Called from renderLightbox when layered mode is on. Returns true when it drew the scene.
  function renderVnLightbox(vn) {
    const v = lb.viewer;
    const gen = vnGenGet();
    const edited = lb.vnEdit && lb.vnEdit.id === vn.id && (!gen || gen.at <= lb.vnEdit.at) ? lb.vnEdit.text : null;
    const latest = gen && gen.t && squashLine(vn.t || '') !== squashLine(gen.t) ? gen.t : null;
    const override = edited || latest; // the newest generation, even before the script has tagged it
    const script = vnScript(vn, override);
    if (lb.vnId === vn.id && lb.sig === script.sig && lb.frame && lb.frame.isConnected) { refreshStage(); return true; }
    const newScene = lb.vnId !== vn.id;
    const frame = document.createElement('div');
    frame.className = 'nai-il-frame nai-il-vnframe';
    const st = buildStage(vn);
    st.since = newScene ? Date.now() : (lb.vnStage && lb.vnStage.since) || Date.now();
    if (!newScene && lb.vnStage) st.sprites.forEach((s, i) => { const o = lb.vnStage.sprites[i]; if (o && o.ch.n === s.ch.n) s.emotion = o.emotion; });
    frame.appendChild(st.stage);
    const turn = vnInputMode() !== 'off' ? { mode: vnInputMode(), viewer: v, send: (t, kind) => sendTurn(v, t, kind) } : null;
    const box = makeVnBox(script, VN_PAGE_CHARS, vnContinue() ? continueStory : null, turn, (newText) => {
      lb.vnEdit = { id: vn.id, text: newText, at: Date.now() };
      return editStoryText(v, null, script.full, newText);
    }, (page) => { st.cur = script.meta[page] || null; refreshStage(); });
    st.stage.appendChild(box);
    if (lb.frame) lb.frame.replaceWith(frame); else lb.center.insertBefore(frame, lb.center.firstChild);
    lb.frame = frame;
    lb.vnStage = st;
    lb.vnId = vn.id;
    lb.id = null;
    lb.sig = script.sig;
    if (newScene) prepareVn(vn);
    layoutLightbox();
    refreshStage();
    return true;
  }

  // Side by side when the image leaves room on its left and right, otherwise stacked.
  function layoutLightbox() {
    if (!lb || !lb.el.isConnected) return;
    const el = lb.el;
    const view = lb.win || window;
    const cs = view.getComputedStyle(el);
    const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const stageEl = lb.frame && lb.frame.querySelector('.nai-il-vnstage');
    const img = stageEl ? null : lb.frame && lb.frame.querySelector('img');
    const aspect = stageEl ? VN_BG.w / VN_BG.h : img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 832 / 1216;
    const GAP = 12;
    const imgW = Math.min(aspect * H, W);
    const side = Math.floor((W - imgW - 2 * GAP) / 2);
    const horizontal = !lb.mini && side >= 64;
    el.classList.toggle('nai-il-lb-h', horizontal);
    el.classList.toggle('nai-il-lb-v', !horizontal);
    if (horizontal) {
      const sw = Math.min(210, side);
      el.style.setProperty('--nai-il-side', sw + 'px');
      el.classList.toggle('nai-il-compact', sw < 150);
    } else el.classList.remove('nai-il-compact');
    if (stageEl) {
      const cw = Math.max(80, lb.center.clientWidth), chh = Math.max(80, lb.center.clientHeight);
      const sw = Math.min(cw, chh * aspect);
      stageEl.style.width = Math.floor(sw) + 'px';
      stageEl.style.height = Math.floor(sw / aspect) + 'px';
      stageEl.style.fontSize = Math.max(11, Math.min(20, sw / 55)) + 'px';
      refreshStage();
    }
    if (img) {
      img.style.maxWidth = Math.max(80, lb.center.clientWidth) + 'px';
      img.style.maxHeight = Math.max(80, lb.center.clientHeight) + 'px';
      img.style.width = 'auto';
      img.style.height = 'auto';
    }
  }

  // ---------------------------------------------------------------
  // 📚 Scenes: every story generation is kept with its text and picture(s), per story.
  // Go back, replay, edit the text, redraw or pick another version of the picture.
  // ---------------------------------------------------------------
  const SCENES_LIMIT = 200;
  // Which story is open. The address of the page says so when it carries the story's id. Otherwise the story is
  // recognised by its text – not by its first lines alone (NovelAI does not always keep the top of a long story on the
  // page, and then every new paragraph looked like "another story": the new text was dropped and maps went missing),
  // but by a few passages taken from all over it, which are refreshed as the story grows and kept between visits.
  const keyMem = { key: null, text: null, anchors: [], savedAt: 0 };
  function storyAnchors(sq) {
    if (sq.length < 90) return sq ? [sq] : [];
    const out = [];
    for (const f of [0.08, 0.3, 0.52, 0.74, 0.93]) { const i = Math.max(0, Math.min(sq.length - 64, Math.floor(sq.length * f))); out.push(sq.slice(i, i + 64)); }
    return out;
  }
  // 📖 Which story is this? In order: the id in the page address; else the story's own tag, which the NovelAI script keeps
  // inside the story and shows in its panel (3.26 and newer) – it never changes, also not for an empty or very young story;
  // else, with an older script, passages of the text itself (which can drift while a story is young).
  let storyKeySolid = false; // the key came from the address or from the script's tag
  const sidSeen = { sid: '', at: 0 };
  function scriptStoryId() {
    const cd = readCastData();
    if (cd && cd.sid) { sidSeen.sid = String(cd.sid); sidSeen.at = Date.now(); return sidSeen.sid; }
    // the panel is redrawn now and then: keep the last tag for a moment instead of jumping to another key
    return sidSeen.sid && Date.now() - sidSeen.at < 20000 ? sidSeen.sid : '';
  }
  let sidTab = null;
  function sidKey(sid, sq) {
    if (!sidTab) { const v = GM_getValue('storySids', null); sidTab = v && typeof v === 'object' ? v : {}; }
    if (sidTab[sid]) return sidTab[sid];
    // first time this story's tag is seen: it keeps the key its pictures, scenes and maps were saved under – if that key is
    // really this story's (found by its text) and no other story has it; otherwise it gets a key of its own
    let key = '';
    if (sq) {
      const same = (list) => list.some((a) => a && sq.includes(a));
      if (keyMem.key && same(keyMem.anchors)) key = keyMem.key;
      else { const saved = GM_getValue('storyKeys', []); const hit = (Array.isArray(saved) ? saved : []).find((x) => x && Array.isArray(x.a) && same(x.a)); if (hit) key = hit.k; }
    }
    if (!key || Object.keys(sidTab).some((s) => sidTab[s] === key)) key = 'sid:' + sid;
    sidTab[sid] = key;
    const ids = Object.keys(sidTab);
    if (ids.length > 80) delete sidTab[ids[0]];
    GM_setValue('storySids', sidTab);
    return key;
  }
  function storyKey() {
    try { const id = new URLSearchParams(location.search).get('id'); if (id) { storyKeySolid = true; return 'id:' + id; } } catch (e) { /* ignore */ }
    const t = storyText();
    const sid = scriptStoryId();
    if (sid) {
      storyKeySolid = true;
      const sq = t ? squash(t) : '';
      const key = sidKey(sid, sq);
      if (t && (key !== keyMem.key || t !== keyMem.text)) { // remembered like any story, so a moment without the panel keeps the same key
        const fresh = key !== keyMem.key;
        keyMem.key = key; keyMem.text = t; keyMem.anchors = storyAnchors(sq);
        if (fresh || Date.now() - keyMem.savedAt > 30000) {
          keyMem.savedAt = Date.now();
          const list = (GM_getValue('storyKeys', []) || []).filter((x) => x && x.k !== key);
          list.unshift({ k: key, a: keyMem.anchors });
          GM_setValue('storyKeys', list.slice(0, 15));
        }
      } else if (!t) keyMem.key = key;
      return key;
    }
    storyKeySolid = false;
    if (!t) return keyMem.key;
    if (t === keyMem.text && keyMem.key) return keyMem.key;
    const sq = squash(t);
    const same = (list) => list.some((a) => a && sq.includes(a));
    let key = keyMem.key && same(keyMem.anchors) ? keyMem.key : null;
    let saved = null;
    if (!key) { // not the story of a moment ago: one we have seen before, or a new one
      saved = GM_getValue('storyKeys', []);
      if (!Array.isArray(saved)) saved = [];
      const hit = saved.find((x) => x && Array.isArray(x.a) && same(x.a));
      key = hit ? hit.k : 'st:' + hashStr(sq.slice(0, 200));
    }
    const fresh = key !== keyMem.key;
    keyMem.key = key;
    keyMem.text = t;
    keyMem.anchors = storyAnchors(sq);
    if (fresh || Date.now() - keyMem.savedAt > 30000) { // remember the story for the next visit
      keyMem.savedAt = Date.now();
      const list = (saved || GM_getValue('storyKeys', []) || []).filter((x) => x && x.k !== key);
      list.unshift({ k: key, a: keyMem.anchors });
      GM_setValue('storyKeys', list.slice(0, 15));
    }
    return key;
  }
  const scenesSlot = (k) => 'scenes:' + k;
  const scenesCache = { k: null, list: null, at: 0 }; // in memory, like the history
  // ---------------------------------------------------------------
  // 💾 Save on this computer: every scene of the story is also written into a folder you choose – its picture as
  // 001.png and its text as 001.txt, in a subfolder per story. It happens by itself as the story goes on.
  // (Chrome / Edge: the browser lets a page write into a folder you picked. Other browsers: a zip to download.)
  // ---------------------------------------------------------------
  const saveOn = () => GM_getValue('saveOn', false) === true;
  const canPickFolder = () => typeof window.showDirectoryPicker === 'function';
  const saveDb = () => new Promise((resolve, reject) => {
    const req = indexedDB.open('story-illustrator-files', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const saveDbDo = (mode, fn) => saveDb().then((db) => new Promise((res, rej) => {
    const tx = db.transaction('kv', mode);
    const r = fn(tx.objectStore('kv'));
    tx.oncomplete = () => { res(r && r.result); db.close(); };
    tx.onerror = () => { rej(tx.error); db.close(); };
  }));
  const save = { root: null, loaded: false, ok: false, busy: false, again: false, timer: null, note: '', banner: null, last: 0, err: '' };
  async function saveRoot() { // the chosen folder, or null (none chosen, or the browser wants your OK again)
    if (!save.loaded) { save.loaded = true; try { save.root = (await saveDbDo('readonly', (s) => s.get('root'))) || null; } catch (e) { save.root = null; } }
    if (!save.root) { save.ok = false; return null; }
    try { save.ok = !save.root.queryPermission || (await save.root.queryPermission({ mode: 'readwrite' })) === 'granted'; } catch (e) { save.ok = false; }
    return save.ok ? save.root : null;
  }
  const cleanName = (t) => String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 60);
  // The subfolder of a story: its title when the page shows one, else "Story" and a number. Kept, so it never changes by itself.
  function saveFolderName(k, wanted) {
    const names = GM_getValue('saveNames', {}) || {};
    if (wanted === undefined && names[k]) return names[k];
    let base = cleanName(wanted !== undefined ? wanted : String(document.title || '').replace(/\s*[-–|·]\s*NovelAI.*$/i, '').replace(/^NovelAI$/i, ''));
    // A story found again under another key (after a reload, say) goes on in the folder of its title, and so does a name you
    // typed yourself: numbering continues after what is there, so nothing is overwritten. Only untitled stories are kept apart.
    let name = base || 'Story';
    if (!base) {
      const taken = new Set(Object.keys(names).filter((x) => x !== k).map((x) => String(names[x]).toLowerCase()));
      for (let n = 2; taken.has(name.toLowerCase()); n++) name = 'Story ' + n;
    }
    names[k] = name;
    GM_setValue('saveNames', names);
    return name;
  }
  const sceneImg = (sc) => { const imgs = sc.imgs || []; return imgs.length ? imgs[Math.min(sc.pick || 0, imgs.length - 1)] : ''; };
  const sceneSig = (sc) => sceneImg(sc) + '|' + String(sc.t || '').length + '|' + crc32(new TextEncoder().encode(String(sc.t || ''))).toString(36);
  const pad3 = (n) => String(n).padStart(3, '0');
  // Writes what is new or changed. Each scene keeps its number; a scene taken back (undo, retry) gives its number to the next one.
  async function saveSync(force) {
    if (!saveOn()) return 0;
    if (save.busy) { save.again = true; return 0; }
    save.busy = true;
    let wrote = 0;
    try {
      const root = await saveRoot();
      saveBanner();
      const k = storyKey();
      if (!root || !k) return 0;
      const list = getScenes(k);
      const slot = 'saveState:' + k;
      const st = GM_getValue(slot, null) || { ids: {} };
      if (force) for (const id of Object.keys(st.ids)) { st.ids[id].sig = ''; st.ids[id].img = ''; }
      const here = new Set(list.map((s) => s.id));
      let top = 0;
      for (const s of list) if (st.ids[s.id]) top = Math.max(top, st.ids[s.id].n);
      let dir = null;
      const folder = async () => dir || (dir = await root.getDirectoryHandle(saveFolderName(k), { create: true }));
      // scenes that left the end of the story (undo / retry): their files go, their numbers are free again
      // (never more than three at a time, and never when the list is empty: a hiccup must not empty your folder)
      const gone = Object.keys(st.ids).filter((id) => !here.has(id));
      const cut = gone.filter((id) => st.ids[id].n > top);
      if (list.length && cut.length <= 3) {
        for (const id of cut) {
          const n = pad3(st.ids[id].n);
          for (const f of [n + '.png', n + '.txt']) { try { await (await folder()).removeEntry(f); } catch (e) { /* was not there */ } }
        }
      }
      if (list.length) for (const id of gone) delete st.ids[id]; // older scenes that left the list keep their files
      // What is already in the folder (from before a reload, or an earlier session): a scene whose text is there keeps that
      // number, and new scenes are numbered after the highest one – the numbering goes on where it stopped.
      let seen = null;
      const inFolder = async () => {
        if (seen) return seen;
        seen = { max: 0, byText: new Map() };
        const d = await folder();
        for await (const [name, h] of d.entries()) {
          const m = /^(\d{1,6})\.(png|txt)$/i.exec(name);
          if (!m || h.kind !== 'file') continue;
          const n = parseInt(m[1], 10);
          seen.max = Math.max(seen.max, n);
          if (/txt$/i.test(m[2])) { try { const q = squash(await (await h.getFile()).text()); if (q && !seen.byText.has(q)) seen.byText.set(q, n); } catch (e) { /* unreadable: just a number */ } }
        }
        return seen;
      };
      const used = new Set(Object.keys(st.ids).map((id) => st.ids[id].n));
      for (const s of list) {
        const sig = sceneSig(s);
        let rec = st.ids[s.id];
        if (rec && rec.sig === sig) continue;
        if (!rec) {
          const f = await inFolder();
          const old = f.byText.get(squash(s.t || ''));
          const n = old && !used.has(old) ? old : (top = Math.max(top, f.max) + 1);
          used.add(n);
          rec = st.ids[s.id] = { n, sig: '' };
        }
        const n = pad3(rec.n);
        const d = await folder();
        await fsWrite(d, n + '.txt', String(s.t || ''));
        const img = sceneImg(s);
        if (img && img !== rec.img) { const blob = await dbGet(img); if (blob) { await fsWrite(d, n + '.png', blob); rec.img = img; } }
        rec.sig = sig;
        wrote++;
        GM_setValue(slot, st);
      }
      GM_setValue(slot, st);
      save.err = '';
      if (wrote) save.last = Date.now();
    } catch (e) {
      save.err = String((e && e.message) || e);
      if (e && /NotAllowed|Security|NotFound/.test(String(e.name))) { save.ok = false; saveBanner(); } // the folder is gone or needs your OK again
    } finally {
      save.busy = false;
      if (save.again) { save.again = false; saveSoon(); }
    }
    return wrote;
  }
  function saveSoon() {
    if (!saveOn()) return;
    clearTimeout(save.timer);
    save.timer = setTimeout(() => { saveSync(false); }, 1500);
  }
  // After a reload the browser may want your OK again before the page writes into the folder: a small bar asks for one click.
  function saveBanner() {
    const need = saveOn() && save.loaded && !save.ok;
    if (!need) { if (save.banner) { save.banner.remove(); save.banner = null; } return; }
    if (save.banner && save.banner.isConnected) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nai-il-savebar';
    b.textContent = save.root ? '💾 Click to keep saving the scenes into "' + save.root.name + '"' : '💾 Scenes are not being saved – click to choose the folder again';
    b.title = 'The browser asks for your OK again after the page was reloaded. In its question, "Allow on every visit" stops it asking.';
    for (const ev of ['keydown', 'keyup', 'keypress']) b.addEventListener(ev, (e) => e.stopPropagation());
    b.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation();
      try {
        if (save.root && save.root.requestPermission) { if ((await save.root.requestPermission({ mode: 'readwrite' })) !== 'granted') return; }
        else if (!(await savePickFolder())) return;
        save.ok = true;
        saveBanner();
        saveSync(false);
      } catch (err) { /* closed without an answer: the bar stays */ }
    });
    document.body.appendChild(b);
    save.banner = b;
  }
  async function savePickFolder() {
    const root = await window.showDirectoryPicker({ mode: 'readwrite', id: 'story-scenes' });
    save.root = root; save.loaded = true; save.ok = true;
    await saveDbDo('readwrite', (s) => s.put(root, 'root'));
    return root;
  }
  async function saveZip() {
    const list = getScenes();
    const files = [];
    for (let i = 0; i < list.length; i++) {
      const n = pad3(i + 1);
      files.push({ path: n + '.txt', text: String(list[i].t || '') });
      const img = sceneImg(list[i]);
      const blob = img ? await dbGet(img) : null;
      if (blob) files.push({ path: n + '.png', blob });
    }
    return makeZip(files);
  }
  function openSaveCard() {
    if (!lb) return;
    const d = lb.doc;
    const k = storyKey();
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    h.textContent = '💾 Save the scenes on this computer';
    const hint = d.createElement('div');
    hint.className = 'nai-il-cedit-hint';
    hint.textContent = 'Every scene is written into a folder of yours as it is made: the picture as 001.png and the text as 001.txt, numbered in story order, ' +
      'in a subfolder for each story. An edited text or a redrawn picture replaces its file.';
    const state = d.createElement('div');
    state.className = 'nai-il-cedit-hint';
    state.style.fontWeight = '600';
    const lab = d.createElement('label');
    lab.textContent = 'Subfolder for this story';
    const fName = d.createElement('input');
    fName.type = 'text';
    fName.value = k ? saveFolderName(k) : '';
    fName.disabled = !k;
    const msg = d.createElement('div');
    msg.className = 'nai-il-cedit-hint';
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const mk = (text, cls, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); row.appendChild(b); return b; };
    const total = () => getScenes().length;
    const show = async () => {
      await saveRoot();
      if (!lb || !card.isConnected) return;
      state.textContent = !saveOn() ? 'Off – the scenes are only kept inside this browser.'
        : !save.root ? 'On, but no folder is chosen yet.'
          : !save.ok ? 'On – waiting for your OK: the browser asks again after a reload. Press "Choose folder" or the 💾 bar at the bottom of the page.'
            : 'On – saving into "' + save.root.name + (k ? '/' + saveFolderName(k) : '') + '".' + (save.err ? ' Last problem: ' + save.err : '');
      bOff.style.display = saveOn() ? '' : 'none';
      bAll.disabled = !saveOn() || !save.ok || !total();
    };
    const rename = () => { const want = cleanName(fName.value); if (k && want && want !== saveFolderName(k)) { fName.value = saveFolderName(k, want); GM_deleteValue('saveState:' + k); return true; } return false; };
    const bPick = mk('📁 Choose folder…', 'primary', async () => {
      try {
        rename();
        const root = await savePickFolder();
        GM_setValue('saveOn', true);
        saveBanner();
        msg.textContent = 'Saving ' + total() + ' scene' + (total() === 1 ? '' : 's') + ' into "' + root.name + '"…';
        const n = await saveSync(true);
        msg.textContent = save.err ? '⚠️ ' + save.err : '✅ ' + n + ' scene' + (n === 1 ? '' : 's') + ' saved. New scenes are saved by themselves from now on.';
      } catch (e) { if (!e || e.name !== 'AbortError') msg.textContent = '⚠️ ' + ((e && e.message) || e); }
      show();
    });
    if (!canPickFolder()) { bPick.disabled = true; bPick.title = 'Needs Chrome or Edge on a computer'; }
    const bAll = mk('💾 Save all scenes again', '', async () => {
      const moved = rename();
      msg.textContent = 'Saving…';
      const n = await saveSync(true);
      msg.textContent = save.err ? '⚠️ ' + save.err : '✅ ' + n + ' scene' + (n === 1 ? '' : 's') + ' saved' + (moved ? ' into the new subfolder (the old one stays where it was).' : '.');
      show();
    });
    const bOff = mk('Switch off', '', () => { GM_setValue('saveOn', false); saveBanner(); msg.textContent = 'Switched off. The files already saved stay in your folder.'; show(); });
    mk('⬇ Download all as a zip', '', async () => {
      if (!total()) { msg.textContent = 'This story has no scenes yet.'; return; }
      msg.textContent = 'Packing ' + total() + ' scenes…';
      const zip = await saveZip();
      const a = d.createElement('a');
      a.href = URL.createObjectURL(zip);
      a.download = (cleanName(fName.value) || 'story').replace(/ /g, '-') + '-scenes.zip';
      d.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      msg.textContent = '✅ The zip is in your downloads: ' + total() + ' scenes, pictures and texts.';
    });
    mk('Close', '', () => closeCastEditor());
    if (!canPickFolder()) msg.textContent = 'This browser cannot write into a folder by itself (that needs Chrome or Edge on a computer). "Download all as a zip" works everywhere.';
    card.append(h, hint, state, lab, fName, msg, row);
    showCard(card, { save: true });
    show();
  }

  function getScenes(k) {
    k = k === undefined ? storyKey() : k;
    if (!k) return [];
    if (scenesCache.k !== k || !scenesCache.list || Date.now() - scenesCache.at > 3000) {
      scenesCache.k = k; scenesCache.list = GM_getValue(scenesSlot(k), []); scenesCache.at = Date.now();
    }
    return scenesCache.list.slice();
  }
  function setScenes(list, k) {
    k = k === undefined ? storyKey() : k;
    if (!k) return;
    while (list.length > SCENES_LIMIT) list.shift();
    GM_setValue(scenesSlot(k), list);
    scenesCache.k = k; scenesCache.list = list.slice(); scenesCache.at = Date.now();
    const idx = GM_getValue('sceneStories', {});
    idx[k] = Date.now();
    const keys = Object.keys(idx).sort((a, b) => idx[b] - idx[a]);
    for (const old of keys.slice(40)) { GM_deleteValue(scenesSlot(old)); delete idx[old]; } // keep the 40 latest stories
    GM_setValue('sceneStories', idx);
    if (k === storyKey()) saveSoon(); // 💾 also into the folder on this computer, when that is switched on
  }
  function updateScene(id, patch) {
    const list = getScenes();
    const s = list.find((x) => x.id === id);
    if (!s) return null;
    Object.assign(s, patch);
    setScenes(list);
    return s;
  }
  const newSceneId = () => 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

  // Is (most of) this text still in the story? Small edits keep it; undone or retried text is gone.
  function inStory(t, story) {
    const q = squash(t);
    if (!q) return false;
    if (q.length < 40) return story.includes(q);
    const n = q.length;
    return [q.slice(0, 40), q.slice((n >> 1) - 20, (n >> 1) + 20), q.slice(-40)].some((p) => story.includes(p));
  }
  // Undo / retry in NovelAI: the last scenes whose text left the story are dropped.
  function pruneScenes() {
    const k = storyKey();
    if (!k) return;
    const list = getScenes(k);
    const story = squash(storyText());
    let changed = false;
    for (let i = 0; i < 3 && list.length; i++) {
      if (inStory(list[list.length - 1].t, story)) break;
      list.pop();
      changed = true;
    }
    if (changed) setScenes(list, k);
  }
  function addScene(text) {
    const k = storyKey();
    if (!k || !text) return;
    const list = getScenes(k);
    const last = list[list.length - 1];
    if (last && squash(last.t) === squash(text)) return;
    list.push({ id: newSceneId(), at: Date.now(), t: text, imgs: [], pick: 0 });
    try { questScan(text, false); } catch (e) { /* quests are an extra */ } // 📜 does this text give you enemies to defeat?
    try { invScan(text, false); } catch (e) { /* the inventory is an extra */ } // 👜 …or something to carry?
    setScenes(list, k);
  }
  // New text at the end after a retry (the old "where the text ended" mark is gone).
  function appendedSince(prev, now) {
    const n = Math.min(prev.length, now.length);
    let p = 0;
    while (p < n && prev[p] === now[p]) p++;
    if (p >= now.trimEnd().length) return ''; // text was only taken away (an undo): nothing new
    // the replaced generation started where the newest scene started
    const list = getScenes();
    const last = list[list.length - 1];
    const at = last ? prev.lastIndexOf(String(last.t).slice(0, 80)) : -1;
    if (p < prev.length * 0.5) return ''; // the story changed a lot (another story, a big edit)
    let s = 0;
    while (s < n - p && prev[prev.length - 1 - s] === now[now.length - 1 - s]) s++;
    if (s > 30) return ''; // a change in the middle, not new text at the end
    if (at >= 0 && at <= p && p - at < 400) p = at;
    else while (p > 0 && !/\s/.test(now[p - 1])) p--;
    const rest = now.slice(p).trim();
    return rest.length > 6000 ? rest.slice(-6000) : rest;
  }
  // First time a story is seen: earlier pictures whose text is still in the story become its first scenes.
  function seedScenes() {
    const k = storyKey();
    if (!k) return;
    const seeded = GM_getValue('scenesSeeded', {});
    if (seeded[k]) return;
    seeded[k] = Date.now();
    const keys = Object.keys(seeded).sort((a, b) => seeded[b] - seeded[a]);
    for (const old of keys.slice(100)) delete seeded[old];
    GM_setValue('scenesSeeded', seeded);
    if (getScenes(k).length) return;
    const story = squash(storyText());
    const list = [];
    for (const e of getHistory()) {
      const t = e.data && e.data.t;
      if (!t || e.data.redraw || !inStory(t, story)) continue;
      const last = list[list.length - 1];
      if (last && squash(last.t) === squash(t)) { last.imgs.push(e.id); last.pick = last.imgs.length - 1; continue; }
      list.push({ id: newSceneId() + list.length, at: e.t, t, imgs: [e.id], pick: 0 });
    }
    if (list.length) setScenes(list, k);
  }
  // A finished picture joins its scene (the one with the same text, else the newest scene).
  function attachImage(imgId, data, sceneId) {
    const k = storyKey();
    if (!k) return;
    const list = getScenes(k);
    let s = sceneId ? list.find((x) => x.id === sceneId) : null;
    if (sceneId && !s) return; // that scene was removed meanwhile
    if (!s && data && data.t) {
      const q = squash(data.t);
      for (let i = list.length - 1; i >= 0 && !s; i--) if (squash(list[i].t) === q) s = list[i];
    }
    if (!s && list.length) s = list[list.length - 1]; // a picture made now belongs to the newest scene
    if (!s) {
      if (!data || !data.t) return;
      s = { id: newSceneId(), at: Date.now(), t: data.t, imgs: [], pick: 0 };
      list.push(s);
    }
    s.imgs = (s.imgs || []).filter((x) => x !== imgId).concat(imgId);
    s.pick = s.imgs.length - 1;
    setScenes(list, k);
  }
  // 🎭 The layered scene (background, characters, speakers) is kept with its scene too.
  let vnSnapId = null;
  function attachVn(d) {
    if (!d || !d.id || d.id === vnSnapId || !Array.isArray(d.lines) || !d.lines.length) return;
    vnSnapId = d.id;
    const k = storyKey();
    if (!k) return;
    const list = getScenes(k);
    const q = squash(d.t || d.lines.map((l) => l.t).join(' ')).slice(0, 60);
    let s = null;
    for (let i = list.length - 1; i >= Math.max(0, list.length - 4) && !s; i--) {
      const st = squash(list[i].t);
      if (q && (st.includes(q) || q.includes(st.slice(0, 60)))) s = list[i];
    }
    if (!s && list.length && !list[list.length - 1].vn) s = list[list.length - 1];
    if (!s) return;
    const snap = { ...d };
    delete snap.on;
    s.vn = snap;
    setScenes(list, k);
  }

  // ---- browsing the scenes in full screen ----
  const sceneDrawing = new Map(); // scene id -> image id being drawn
  function goScene(i) {
    if (!lb) return;
    const n = getScenes().length;
    lb.sceneIdx = i === null || i >= n || !n ? null : Math.max(0, i);
    lb.sig = null; lb.id = null; lb.vnId = null; lb.vnStage = null;
    closeCastEditor();
    renderLightbox();
  }
  // ◀ from the live view goes to the scene before the one on screen.
  function sceneStep(dir) {
    if (!lb) return;
    const list = getScenes();
    if (!list.length) return;
    if (lb.sceneIdx === null) {
      if (dir > 0) return;
      const gen = vnGenGet();
      const liveIsLast = gen && squash(gen.t) === squash(list[list.length - 1].t);
      goScene(Math.max(0, list.length - (liveIsLast ? 2 : 1)));
      return;
    }
    const next = lb.sceneIdx + dir;
    goScene(next >= list.length ? null : Math.max(0, next));
  }
  function sceneImageData(list, i) {
    const h = getHistory();
    const find = (id) => { const e = h.find((x) => x.id === id); return e && e.data ? e.data : null; };
    const s = list[i];
    const imgs = (s && s.imgs) || [];
    const own = imgs.length ? find(imgs[Math.min(s.pick || 0, imgs.length - 1)]) || imgs.map(find).find(Boolean) : null;
    if (own) return { data: own, own: true };
    for (let j = i - 1; j >= 0; j--) for (const id of [...(list[j].imgs || [])].reverse()) { const d = find(id); if (d) return { data: d, own: false }; }
    for (let j = h.length - 1; j >= 0; j--) if (h[j].data && h[j].data.p) return { data: h[j].data, own: false };
    return null;
  }
  function redrawScene(sc, data) {
    const newId = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
    sceneDrawing.set(sc.id, newId);
    generate(newId, { ...data, s: null, t: sc.t, redraw: true }, sc.id);
    updateSceneBar(true);
  }
  function sceneMsg(text) {
    if (!lb || !lb.sceneBar) return;
    const m = lb.sceneBar.querySelector('.nai-il-sb-msg');
    if (m) m.textContent = text || '';
  }

  // The bar at the top of the picture: ◀ Scene 3 / 9 ▶ and, on an older scene, its tools.
  function updateSceneBar(force) {
    if (!lb || !lb.sceneBar) return;
    const list = getScenes();
    const i = lb.sceneIdx;
    const sc = i === null ? null : list[i];
    const imgs = sc ? (sc.imgs || []) : [];
    const drawingId = sc ? sceneDrawing.get(sc.id) : null;
    const job = drawingId ? jobs.get(drawingId) : null;
    if (drawingId && !job) sceneDrawing.delete(sc.id);
    const sig = [list.length, i, sc && sc.id, imgs.length, sc && sc.pick, job && job.state, layeredView()].join('|');
    if (!force && lb.sceneBarSig === sig) return;
    lb.sceneBarSig = sig;
    const bar = lb.sceneBar;
    const d = lb.doc;
    bar.textContent = '';
    bar.classList.toggle('past', i !== null);
    bar.style.display = list.length ? 'flex' : 'none';
    const btn = (text, title, fn, disabled) => {
      const b = d.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.title = title;
      b.disabled = !!disabled;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      bar.appendChild(b);
      return b;
    };
    const label = d.createElement('span');
    label.className = 'nai-il-sb-label';
    btn('◀', 'Previous scene (← key)', () => sceneStep(-1), i === 0);
    label.textContent = i === null ? '📚 Scene ' + list.length + ' / ' + list.length + ' · live' : '📚 Scene ' + (i + 1) + ' / ' + list.length;
    label.title = 'All scenes of this story';
    label.style.cursor = 'pointer';
    label.addEventListener('click', (e) => { e.stopPropagation(); openScenesCard(); });
    bar.appendChild(label);
    btn('▶', i !== null && i === list.length - 1 ? 'Back to the live story' : 'Next scene', () => sceneStep(1), i === null);
    btn('🔁', 'Replay this scene from the start', () => {
      const box = lb.frame && lb.frame.querySelector('.nai-il-vn');
      if (box && box._restart) box._restart();
    });
    if (sc) {
      if (imgs.length > 1) {
        const pick = Math.min(sc.pick || 0, imgs.length - 1);
        btn('‹', 'Previous version of the picture', () => { updateScene(sc.id, { pick: pick - 1 }); renderLightbox(); }, pick <= 0);
        const v = d.createElement('span');
        v.className = 'nai-il-sb-label';
        v.textContent = '🖼 ' + (pick + 1) + '/' + imgs.length;
        v.title = 'Versions of this scene\'s picture';
        bar.appendChild(v);
        btn('›', 'Next version of the picture', () => { updateScene(sc.id, { pick: pick + 1 }); renderLightbox(); }, pick >= imgs.length - 1);
      }
      const busy = job && job.state === 'loading';
      btn(busy ? '⏳ Drawing…' : imgs.length ? '🔄 Redraw' : '🎨 Draw', 'Draw a new version of this scene\'s picture (same prompt, new seed) – the old ones are kept', () => {
        const src = sceneImageData(list, i);
        if (!src) { sceneMsg('Make a picture first (🎨 Generate image).'); return; }
        if (!src.own) { openScenePromptCard(sc, src.data, true); return; }
        redrawScene(sc, src.data);
      }, busy);
      btn('✏️ Prompt', 'Change the picture\'s prompt, then draw it', () => {
        const src = sceneImageData(list, i);
        if (!src) { sceneMsg('Make a picture first (🎨 Generate image).'); return; }
        openScenePromptCard(sc, src.data, !src.own);
      }, busy);
      btn('⏭ Live', 'Back to the live story', () => goScene(null));
    }
    const m = d.createElement('span');
    m.className = 'nai-il-sb-label nai-il-sb-msg';
    if (job && job.state === 'error') m.textContent = '⚠️ ' + job.msg;
    bar.appendChild(m);
  }

  // Draws an older scene (returns false when there is nothing to show → live view).
  async function renderPastScene() {
    const list = getScenes();
    if (!list.length) { lb.sceneIdx = null; return false; }
    if (lb.sceneIdx >= list.length) lb.sceneIdx = list.length - 1;
    const i = lb.sceneIdx;
    const sc = list[i];
    const imgs = sc.imgs || [];
    const imgId = imgs.length ? imgs[Math.min(sc.pick || 0, imgs.length - 1)] : null;
    const layered = !lb.mini && layeredView() && sc.vn && Array.isArray(sc.vn.lines) && sc.vn.lines.length;
    const url = imgId && !layered ? await urlFor(imgId) : null;
    if (!lb || lb.sceneIdx !== i) return true;
    const sig = ['past', sc.id, sc.t, imgId, !!url, !!layered, vnInputMode()].join('|');
    updateSceneBar();
    if (lb.sig === sig && lb.frame && lb.frame.isConnected) { if (layered) refreshStage(); return true; }
    const d = lb.doc;
    const next = () => {
      const n = getScenes().length;
      goScene(lb.sceneIdx + 1 >= n - 1 ? null : lb.sceneIdx + 1); // the newest scene plays live, where the story continues
      return true;
    };
    next.label = i + 1 >= list.length - 1 ? 'click for the live story' : 'click for the next scene';
    const onEdit = (newText) => {
      const old = sc.t;
      if (!editStoryText(lb.viewer, imgId, old, newText)) return false;
      updateScene(sc.id, { t: newText });
      const gen = vnGenGet();
      const wasGen = gen && squash(gen.t) === squash(old);
      if (wasGen) vnGenSet({ ...gen, t: newText });
      setTimeout(() => {
        if (squash(storyText()).includes(squash(newText).slice(-2000))) return;
        updateScene(sc.id, { t: old }); // the story did not take the edit
        if (wasGen) vnGenSet(gen);
        if (lb) { lb.sig = null; renderLightbox(); }
      }, 2600);
      renderLightbox();
      return true;
    };
    const frame = d.createElement('div');
    if (layered) {
      frame.className = 'nai-il-frame nai-il-vnframe';
      const st = buildStage(sc.vn);
      st.past = true;
      st.since = Date.now();
      const script = vnScript(sc.vn, squashLine(sc.vn.t || '') !== squashLine(sc.t) ? sc.t : null);
      const box = makeVnBox(script, VN_PAGE_CHARS, next, null, onEdit, (page) => { st.cur = script.meta[page] || null; refreshStage(); });
      st.stage.appendChild(box);
      frame.appendChild(st.stage);
      lb.vnStage = st;
    } else {
      frame.className = 'nai-il-frame';
      if (url) {
        const img = d.createElement('img');
        img.src = url;
        img.addEventListener('load', layoutLightbox);
        frame.appendChild(img);
        lb.link.href = url;
        lb.link.download = 'illustration-' + imgId + '.png';
      } else {
        const ph = d.createElement('div');
        ph.className = 'nai-il-scene-empty';
        ph.textContent = '📚 No picture for this scene – press 🎨 Draw above to make one.';
        frame.appendChild(ph);
      }
      if (!lb.mini) frame.appendChild(makeVnBox(sc.t, VN_PAGE_CHARS, next, null, onEdit)); // the picture bar shows no text
      lb.vnStage = null;
    }
    if (lb.frame) lb.frame.replaceWith(frame); else lb.center.insertBefore(frame, lb.center.firstChild);
    lb.frame = frame;
    lb.sig = sig;
    lb.id = null;
    lb.vnId = null;
    layoutLightbox();
    if (layered) refreshStage();
    return true;
  }

  // ✏️ Change the prompt of a scene's picture, then draw it.
  function openScenePromptCard(sc, data, borrowed) {
    if (!lb) return;
    const d = lb.doc;
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    h.textContent = '✏️ Picture prompt for this scene';
    card.appendChild(h);
    const hint = d.createElement('div');
    hint.className = 'nai-il-cedit-hint';
    hint.textContent = borrowed
      ? 'This scene has no picture yet – this prompt is copied from an earlier picture. Change it to fit the scene text.'
      : 'The old picture is kept – the new one is added as another version (switch with ‹ ›).';
    card.appendChild(hint);
    const field = (labelText, value) => {
      const l = d.createElement('label');
      l.textContent = labelText;
      const ta = d.createElement('textarea');
      ta.value = value || '';
      card.append(l, ta);
      return ta;
    };
    const base = field('Scene (base prompt)', data.p);
    const chars = (Array.isArray(data.c) ? data.c : []).map((c, k) => field('Character ' + (k + 1), c.p));
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const msg = d.createElement('span');
    msg.className = 'nai-il-cedit-msg';
    const cancel = d.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', (e) => { e.stopPropagation(); closeCastEditor(); });
    const go = d.createElement('button');
    go.type = 'button';
    go.className = 'primary';
    go.textContent = '🎨 Draw';
    go.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!base.value.trim()) { msg.textContent = 'Write the scene prompt first.'; return; }
      const c = (Array.isArray(data.c) ? data.c : []).map((ch, k) => ({ ...ch, p: chars[k].value.trim() })).filter((ch) => ch.p);
      redrawScene(sc, { ...data, p: base.value.trim(), c });
      closeCastEditor();
    });
    row.append(msg, cancel, go);
    card.appendChild(row);
    showCard(card, { scenePrompt: sc.id });
    base.focus();
  }

  // ---------------------------------------------------------------
  // 🎮 Export the scenes to RPG Maker (MZ, also MV): each scene's picture goes into img/pictures and the
  // scenes become a common event made of normal commands (Show Picture, Show Text…), editable in the editor.
  // Written straight into the project folder (Chrome / Edge), or as a zip to unpack into it.
  // ---------------------------------------------------------------
  const RPG_TAG = '[Story Illustrator]'; // first comment of every exported event; re-exports replace those events
  function rpgWrap(text, perLine) {
    // → windows of up to 4 lines; a new paragraph starts a new window
    const windows = [];
    for (const para of String(text || '').replace(/\r/g, '').split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean)) {
      const lines = [];
      let line = '';
      for (const word of para.split(/\s+/)) {
        if (line && (line + ' ' + word).length > perLine) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
      }
      if (line) lines.push(line);
      for (let i = 0; i < lines.length; i += 4) windows.push(lines.slice(i, i + 4));
    }
    return windows;
  }
  const rpgEsc = (t) => String(t).replace(/\\/g, '\\\\'); // "\" starts a control code in RPG Maker
  const rpgCmd = (code, parameters) => ({ code, indent: 0, parameters });
  // The commands of one scene. pic = { name, w, h } or null (the picture on screen stays).
  function rpgSceneCommands(sc, n, pic, o) {
    const out = [rpgCmd(108, ['Scene ' + n])];
    if (pic) {
      const fit = o.fill ? Math.max(o.W / pic.w, o.H / pic.h) : Math.min(o.W / pic.w, o.H / pic.h);
      const scale = Math.round(fit * 100);
      // picture 1, centre origin, in the middle of the screen
      out.push(rpgCmd(231, [o.pictureId, pic.name, 1, 0, Math.round(o.W / 2), Math.round(o.H / 2), scale, scale, 255, 0]));
    }
    for (const lines of rpgWrap(sc.t, o.perLine)) {
      out.push(rpgCmd(101, o.mz ? ['', 0, o.background, 2, ''] : ['', 0, o.background, 2]));
      for (const l of lines) out.push(rpgCmd(401, [rpgEsc(l)]));
    }
    return out;
  }
  // Builds the new CommonEvents array and the list of picture files. scenes: [{ sc, n, blob, w, h }]
  function rpgBuild(common, system, scenes, o) {
    const adv = (system && system.advanced) || {};
    const mz = !!(system && system.advanced);
    const W = Number(adv.screenWidth) || 816, H = Number(adv.screenHeight) || 624;
    const fontSize = Number(adv.fontSize) || (mz ? 26 : 28);
    const opt = { ...o, mz, W, H, perLine: Math.max(20, Math.floor((W - 60) / (fontSize * 0.54))), pictureId: 1, background: o.dim ? 1 : 0 };
    const base = String(o.name || 'Story').trim() || 'Story';
    const slug = base.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'Story';
    const files = [];
    const events = []; // { name, list }
    let all = [rpgCmd(108, [RPG_TAG + ' ' + base])];
    for (const s of scenes) {
      let pic = null;
      if (s.blob) {
        pic = { name: 'SI_' + slug + '_' + String(s.n).padStart(3, '0'), w: s.w, h: s.h };
        files.push({ path: 'img/pictures/' + pic.name + '.png', blob: s.blob });
      }
      const cmds = rpgSceneCommands(s.sc, s.n, pic, opt);
      if (o.perScene) {
        events.push({ name: base + ' ' + String(s.n).padStart(3, '0'), list: [rpgCmd(108, [RPG_TAG + ' ' + base]), ...cmds, rpgCmd(0, [])] });
      } else all = all.concat(cmds);
    }
    if (!o.perScene) {
      if (o.eraseAtEnd) all.push(rpgCmd(235, [opt.pictureId]));
      all.push(rpgCmd(0, []));
      events.push({ name: base, list: all });
    }
    // Events exported before under the same name are replaced (they keep their number); new ones go to the end.
    const list = Array.isArray(common) ? common.slice() : [null];
    if (list[0] !== null) list.unshift(null);
    const ours = (e) => e && e.list && e.list[0] && e.list[0].code === 108 && String(e.list[0].parameters[0]).startsWith(RPG_TAG);
    const ids = [];
    for (const ev of events) {
      let id = list.findIndex((e, i) => i > 0 && ours(e) && e.name === ev.name);
      if (id < 0) { id = list.length; list.push(null); }
      list[id] = { id, list: ev.list, name: ev.name, switchId: 1, trigger: 0 };
      ids.push(id);
    }
    return { common: list, files, ids, W, H, mz };
  }
  // RPG Maker's own layout: one event per line.
  const rpgJson = (list) => '[\n' + list.map((e) => JSON.stringify(e)).join(',\n') + '\n]';
  async function rpgScenes(from, to) {
    const out = [];
    const list = getScenes();
    for (let i = from - 1; i < Math.min(to, list.length); i++) {
      const sc = list[i];
      const imgs = sc.imgs || [];
      const id = imgs.length ? imgs[Math.min(sc.pick || 0, imgs.length - 1)] : null;
      let blob = id ? await dbGet(id).catch(() => null) : null;
      let w = 0, h = 0;
      if (blob) {
        try { const bmp = await createImageBitmap(blob); w = bmp.width; h = bmp.height; if (bmp.close) bmp.close(); } catch (e) { blob = null; }
        if (blob && blob.type !== 'image/png') blob = null; // RPG Maker pictures are PNG files
      }
      out.push({ sc, n: i + 1, blob, w, h });
    }
    return out;
  }
  // ---- a small zip writer (no compression; PNG files are compressed already) ----
  let crcTable = null;
  function crc32(bytes) {
    if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  async function makeZip(files) { // [{ path, blob | text }]
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    for (const f of files) {
      const data = f.blob ? new Uint8Array(await f.blob.arrayBuffer()) : enc.encode(f.text);
      const name = enc.encode(f.path);
      const crc = crc32(data);
      const head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true); head.setUint16(8, 0, true);
      head.setUint32(14, crc, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, name.length, true);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, name.length, true);
      cen.setUint32(42, offset, true);
      parts.push(head.buffer, name, data);
      central.push(cen.buffer, name);
      offset += 30 + name.length + data.length;
    }
    const size = central.reduce((n, p) => n + (p.byteLength || p.length), 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }
  async function fsRead(dir, name) { const f = await (await dir.getFileHandle(name)).getFile(); return f.text(); }
  async function fsWrite(dir, name, data) { const w = await (await dir.getFileHandle(name, { create: true })).createWritable(); await w.write(data); await w.close(); }

  function openRpgExport() {
    if (!lb) return;
    const d = lb.doc;
    const win = d.defaultView || window;
    const total = getScenes().length;
    const saved = GM_getValue('rpgOpts', null) || {};
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    h.textContent = '🎮 Export scenes to RPG Maker';
    card.appendChild(h);
    const hint = d.createElement('div');
    hint.className = 'nai-il-cedit-hint';
    hint.textContent = 'Makes a common event with normal commands (Show Picture, Show Text) that you can edit in RPG Maker, and saves each ' +
      'scene\'s picture in img/pictures. Close the project in RPG Maker first – if it is open, saving there overwrites the export.';
    card.appendChild(hint);
    const field = (labelText, el) => { const l = d.createElement('label'); l.textContent = labelText; card.append(l, el); return el; };
    const input = (type, value) => { const i = d.createElement('input'); i.type = type; i.value = value; return i; };
    const fName = field('Event name', input('text', saved.name || 'Story'));
    const range = d.createElement('div');
    range.className = 'nai-il-wardrobe-row';
    const fFrom = input('number', 1), fTo = input('number', total);
    for (const f of [fFrom, fTo]) { f.min = 1; f.max = total; }
    const dash = d.createElement('span');
    dash.textContent = 'to';
    range.append(fFrom, dash, fTo);
    field('Scenes (of ' + total + ')', range);
    const select = (value, options) => { const s = d.createElement('select'); for (const [v, t] of options) { const o = d.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); } s.value = value; return s; };
    const fMode = field('Events', select(saved.perScene ? 'each' : 'one', [['one', 'One common event with all the scenes'], ['each', 'One common event per scene']]));
    const fFit = field('Picture on the game screen', select(saved.fill ? 'fill' : 'fit', [['fit', 'Whole picture visible (bars at the sides for tall pictures)'], ['fill', 'Fill the screen (the picture is cropped)']]));
    const fBg = field('Text window', select(saved.dim ? 'dim' : 'window', [['window', 'Normal window'], ['dim', 'Dimmed background (the picture shows through)']]));
    const msg = d.createElement('div');
    msg.className = 'nai-il-cedit-hint';
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const mk = (text, cls, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); row.appendChild(b); return b; };
    const options = () => {
      const o = { name: fName.value.trim() || 'Story', perScene: fMode.value === 'each', fill: fFit.value === 'fill', dim: fBg.value === 'dim', eraseAtEnd: true };
      GM_setValue('rpgOpts', o);
      const from = Math.max(1, Math.min(total, Math.floor(Number(fFrom.value)) || 1));
      const to = Math.max(from, Math.min(total, Math.floor(Number(fTo.value)) || total));
      return { o, from, to };
    };
    const summary = (r, n, pics) => 'Done: ' + (r.ids.length === 1 ? 'common event ' + String(r.ids[0]).padStart(4, '0') : r.ids.length + ' common events (' +
      String(r.ids[0]).padStart(4, '0') + '–' + String(r.ids[r.ids.length - 1]).padStart(4, '0') + ')') + ', ' + n + ' scene' + (n > 1 ? 's' : '') + ', ' + pics + ' picture' + (pics === 1 ? '' : 's') + '.';
    let busy = false;
    const run = async (fn) => {
      if (busy) return;
      busy = true;
      try { await fn(); } catch (e) { msg.textContent = e && e.name === 'AbortError' ? 'Cancelled.' : '⚠️ ' + (e && e.message ? e.message : e); }
      busy = false;
    };
    const fFile = input('file', '');
    fFile.accept = '.json,application/json';
    fFile.multiple = true;
    fFile.style.display = 'none';
    card.appendChild(fFile);
    mk('Cancel', '', () => closeCastEditor());
    // B) works in every browser: pick CommonEvents.json, get a zip to unpack into the project folder
    mk('⬇ Download as zip…', '', () => {
      msg.textContent = 'Choose CommonEvents.json from your project\'s data folder (and System.json too, for the screen size).';
      fFile.click();
    });
    fFile.addEventListener('change', () => run(async () => {
      const picked = [...(fFile.files || [])];
      fFile.value = '';
      const ce = picked.find((f) => /^CommonEvents\.json$/i.test(f.name));
      if (!ce) throw new Error('Choose the file CommonEvents.json from the project\'s data folder.');
      const sys = picked.find((f) => /^System\.json$/i.test(f.name));
      const common = JSON.parse(await ce.text());
      if (!Array.isArray(common)) throw new Error('That CommonEvents.json could not be read.');
      const { o, from, to } = options();
      msg.textContent = 'Collecting the scenes…';
      const scenes = await rpgScenes(from, to);
      const r = rpgBuild(common, sys ? JSON.parse(await sys.text()) : null, scenes, o);
      const zip = await makeZip([{ path: 'data/CommonEvents.json', text: rpgJson(r.common) }, ...r.files]);
      const a = d.createElement('a');
      a.href = URL.createObjectURL(zip);
      a.download = 'rpgmaker-export-' + o.name.replace(/[^\p{L}\p{N}]+/gu, '_') + '.zip';
      d.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      msg.textContent = summary(r, scenes.length, r.files.length) + ' Unpack the zip into your project folder (it replaces data/CommonEvents.json – keep a copy of the old one), then open the project.' +
        (sys ? '' : ' System.json was not chosen, so the default 816×624 screen was assumed.');
    }));
    // A) Chrome / Edge: write straight into the project folder
    const direct = mk('📁 Write into my project folder…', 'primary', () => run(async () => {
      if (typeof win.showDirectoryPicker !== 'function') throw new Error('This browser cannot write into folders – use "Download as zip" instead.');
      const root = await win.showDirectoryPicker({ mode: 'readwrite' });
      let data;
      try { data = await root.getDirectoryHandle('data'); await data.getFileHandle('CommonEvents.json'); }
      catch (e) { throw new Error('That is not an RPG Maker project folder – choose the folder that holds the "data" and "img" folders (where game.rmmzproject is).'); }
      const oldText = await fsRead(data, 'CommonEvents.json');
      const common = JSON.parse(oldText);
      if (!Array.isArray(common)) throw new Error('data/CommonEvents.json could not be read.');
      let system = null;
      try { system = JSON.parse(await fsRead(data, 'System.json')); } catch (e) { /* default screen size */ }
      const { o, from, to } = options();
      msg.textContent = 'Collecting the scenes…';
      const scenes = await rpgScenes(from, to);
      const r = rpgBuild(common, system, scenes, o);
      await fsWrite(data, 'CommonEvents.backup-before-story-export.json', oldText); // the file as it was
      const pics = await (await root.getDirectoryHandle('img', { create: true })).getDirectoryHandle('pictures', { create: true });
      let k = 0;
      for (const f of r.files) { msg.textContent = 'Saving pictures… ' + (++k) + ' / ' + r.files.length; await fsWrite(pics, f.path.split('/').pop(), f.blob); }
      await fsWrite(data, 'CommonEvents.json', rpgJson(r.common));
      msg.textContent = summary(r, scenes.length, r.files.length) + ' Open the project in RPG Maker → Database → Common Events → "' + o.name + '". ' +
        'To play it, add a "Common Event" command to any event. The old file was kept as data/CommonEvents.backup-before-story-export.json.';
    }));
    if (typeof win.showDirectoryPicker !== 'function') { direct.disabled = true; direct.title = 'Needs Chrome or Edge'; }
    card.append(msg, row);
    showCard(card, { rpg: true });
    fName.focus();
  }

  // 📚 All scenes of this story: jump to one, replay from the start, remove one.
  function openScenesCard() {
    if (!lb) return;
    if (lb.editing && lb.editing.scenes) { closeCastEditor(); return; }
    const d = lb.doc;
    const list = getScenes();
    const card = d.createElement('div');
    card.className = 'nai-il-cedit nai-il-scenes-card';
    const h = d.createElement('h3');
    h.textContent = '📚 Scenes of this story – ' + list.length;
    card.appendChild(h);
    if (!list.length) {
      const p = d.createElement('div');
      p.className = 'nai-il-cedit-hint';
      p.textContent = 'Every new story generation becomes a scene here, with its text and picture.';
      card.appendChild(p);
    }
    const box = d.createElement('div');
    box.className = 'nai-il-scenes';
    list.forEach((sc, i) => {
      const b = d.createElement('button');
      b.type = 'button';
      b.className = 'nai-il-scene-row' + (lb.sceneIdx === i || (lb.sceneIdx === null && i === list.length - 1) ? ' on' : '');
      const th = d.createElement('span');
      th.className = 'th';
      const imgs = sc.imgs || [];
      const imgId = imgs.length ? imgs[Math.min(sc.pick || 0, imgs.length - 1)] : null;
      th.textContent = imgId ? '' : (sc.vn ? '🎭' : '📄');
      if (imgId) urlFor(imgId).then((u) => { if (u) th.style.backgroundImage = 'url("' + u + '")'; else th.textContent = '📄'; });
      const tx = d.createElement('span');
      tx.className = 'tx';
      const n = d.createElement('b');
      n.textContent = (i + 1) + (i === list.length - 1 ? ' · newest' : '') + (imgs.length > 1 ? ' · 🖼 ' + imgs.length : '') + ' — ';
      tx.append(n, d.createTextNode(squash(sc.t).slice(0, 160)));
      b.append(th, tx);
      b.addEventListener('click', (e) => { e.stopPropagation(); closeCastEditor(); goScene(i); });
      box.appendChild(b);
    });
    card.appendChild(box);
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    const mk = (text, cls, fn, disabled) => {
      const b = d.createElement('button');
      b.type = 'button';
      b.textContent = text;
      if (cls) b.className = cls;
      b.disabled = !!disabled;
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      row.appendChild(b);
      return b;
    };
    mk('🗑 Remove this scene', 'danger', () => {
      const cur = getScenes();
      const sc = cur[lb.sceneIdx];
      if (!sc || !confirm('Remove scene ' + (lb.sceneIdx + 1) + ' from the list? The story text and pictures stay.')) return;
      setScenes(cur.filter((x) => x.id !== sc.id));
      closeCastEditor();
      goScene(Math.min(lb.sceneIdx, getScenes().length - 1));
    }, lb.sceneIdx === null);
    mk(saveOn() ? '💾 Saving on this computer: on' : '💾 Save on this computer', '', () => openSaveCard());
    mk('🎮 Export to RPG Maker', '', () => openRpgExport(), !list.length);
    mk('⏮ Replay from the start', '', () => { closeCastEditor(); goScene(0); }, !list.length);
    mk('⏭ Live', '', () => { closeCastEditor(); goScene(null); });
    mk('Close', 'primary', () => closeCastEditor());
    card.appendChild(row);
    showCard(card, { scenes: true });
    const on = box.querySelector('.on');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }

  // Full-screen view. It stays open while the story continues and follows the
  // viewer: new text and new images appear in it without closing.
  let lb = null; // { el, viewer, id, sig, frame, link, badge }

  function closeLightbox() {
    if (!lb) return;
    closeDrawer();
    clearInterval(lb.castTimer);
    lb.el.remove();
    lb.doc.removeEventListener('keydown', lb.onKey, true);
    if (lb.win) { clearInterval(lb.watch); try { if (!lb.win.closed) lb.win.close(); } catch (e) { /* already gone */ } }
    const wasMini = lb.mini;
    closeChipMenu();
    lb = null;
    if (wasMini) applyMini();
  }

  // ---------------------------------------------------------------
  // 🗺 Map: a top view of the story's places. Each place is a square you can drag where you like; a click on it
  // sends your move to the story through the NovelAI script's "Your turn" ("> You go to Selka's house.").
  // One map per story, kept in this browser.
  // ---------------------------------------------------------------
  // 👥 People on the map: random passers-by with a name of their own, to talk to.
  const MAP_NAMES = {
    fantasy: {
      f: ['Mira', 'Elowen', 'Tamsin', 'Brisa', 'Odette', 'Linnea', 'Maren', 'Ysolde', 'Petra', 'Corliss', 'Fenna', 'Hilde', 'Isaura', 'Jessamy', 'Kestrel', 'Liora', 'Nerys', 'Orla', 'Rosalind', 'Sabine', 'Thea', 'Wilhelmina', 'Zinnia', 'Greta', 'Annika', 'Dalia', 'Edda', 'Runa', 'Sunniva', 'Vesna'],
      m: ['Bram', 'Aldric', 'Corwin', 'Dunstan', 'Edric', 'Fintan', 'Garrick', 'Halvard', 'Ivo', 'Jorah', 'Kellan', 'Leofric', 'Merrick', 'Niall', 'Osric', 'Perrin', 'Quillon', 'Roderic', 'Soren', 'Tobias', 'Ulric', 'Wystan', 'Anselm', 'Benedikt', 'Cedric', 'Emeric', 'Lothar', 'Magnus', 'Rurik', 'Torsten'] },
    modern: {
      f: ['Alice', 'Bianca', 'Camila', 'Daphne', 'Elena', 'Fiona', 'Gabriela', 'Hannah', 'Ingrid', 'Julia', 'Karen', 'Larissa', 'Monica', 'Nicole', 'Olivia', 'Paula', 'Rachel', 'Sophie', 'Tessa', 'Valerie', 'Wendy', 'Yasmin', 'Zoe', 'Amanda', 'Clara', 'Diana', 'Helena', 'Irene', 'Lucia', 'Nadia'],
      m: ['Adam', 'Bruno', 'Caleb', 'Daniel', 'Ethan', 'Felix', 'Gustavo', 'Henry', 'Isaac', 'Jonas', 'Kevin', 'Lucas', 'Marcus', 'Nathan', 'Oscar', 'Patrick', 'Rafael', 'Samuel', 'Thomas', 'Victor', 'Walter', 'Xavier', 'Andre', 'Diego', 'Edgar', 'Hugo', 'Leon', 'Martin', 'Owen', 'Simon'] },
    japan: {
      f: ['Akane', 'Chiyo', 'Emi', 'Fumiko', 'Hana', 'Izumi', 'Kaede', 'Mai', 'Natsuki', 'Rin', 'Sayuri', 'Tomoe', 'Umeko', 'Yui', 'Ayame', 'Kiku', 'Mitsu', 'Nao', 'Suzu', 'Yae'],
      m: ['Daichi', 'Eiji', 'Goro', 'Haruto', 'Isamu', 'Jiro', 'Kenta', 'Masaru', 'Noboru', 'Ryota', 'Shinji', 'Takumi', 'Yasuo', 'Kazuo', 'Tetsuya', 'Hiroshi', 'Makoto', 'Renji', 'Sota', 'Genta'] },
  };
  const MAP_JOBS = {
    village: ['farmer', 'baker', 'blacksmith\'s apprentice', 'town guard', 'traveling merchant', 'herbalist', 'hunter', 'bard', 'carpenter', 'innkeeper\'s helper', 'shepherd', 'old storyteller', 'stable hand', 'weaver'],
    city: ['office worker', 'college student', 'barista', 'police officer', 'courier', 'street musician', 'photographer', 'taxi driver', 'journalist', 'nurse on a break', 'jogger', 'food truck cook', 'tourist', 'programmer'],
    shopping: ['shop clerk', 'shopper with too many bags', 'security guard', 'florist', 'street performer', 'fashion student', 'cafe waiter', 'bookseller', 'delivery worker', 'jeweler', 'tourist', 'toy shop owner'],
    beach: ['lifeguard', 'surfer', 'fisher', 'ice cream seller', 'tourist', 'boat mechanic', 'diver', 'beach bar bartender', 'shell collector', 'volleyball player', 'sailor', 'painter'],
    japan: ['shrine attendant', 'tea house owner', 'carpenter', 'wandering swordsman', 'monk', 'rice farmer', 'merchant', 'potter', 'fisher', 'calligrapher', 'festival drummer', 'innkeeper'],
    castle: ['town guard', 'knight', 'squire', 'court scribe', 'cloth merchant', 'stable master', 'herald', 'stonemason', 'baker', 'tax collector', 'minstrel', 'armorer'],
    snow: ['trapper', 'ice fisher', 'woodcutter', 'fur trader', 'hunter', 'innkeeper', 'sled driver', 'old storyteller', 'baker', 'mountain guide'],
    desert: ['caravan trader', 'water seller', 'spice merchant', 'camel driver', 'carpet weaver', 'town guard', 'fortune teller', 'potter', 'date farmer', 'storyteller'],
    harbor: ['sailor', 'dock worker', 'fishmonger', 'ship captain', 'net mender', 'harbour guard', 'shipwright', 'tavern cook', 'lighthouse keeper', 'smuggler in a nice coat'],
    camp: ['scout', 'camp cook', 'hunter', 'lookout guard', 'quartermaster', 'healer', 'fletcher', 'messenger', 'tracker', 'old veteran'],
    ruins: ['treasure hunter', 'wandering scholar', 'grave keeper', 'mapmaker', 'pilgrim', 'relic trader', 'hermit', 'ranger', 'stone carver'],
    farm: ['farmer', 'shepherd', 'miller', 'dairy farmer', 'beekeeper', 'farmhand', 'cart driver', 'orchard keeper', 'cook', 'horse breeder'],
    school: ['teacher', 'librarian', 'janitor', 'sports coach', 'school nurse', 'cafeteria cook', 'art teacher', 'security guard', 'music teacher', 'gardener'],
    scifi: ['engineer', 'shuttle pilot', 'android technician', 'security guard', 'trader', 'medic', 'hydroponics farmer', 'cargo loader', 'bartender', 'scientist'],
    region: ['traveling merchant', 'ranger', 'pilgrim', 'hunter', 'courier', 'wandering knight', 'mapmaker', 'herb gatherer', 'caravan guard', 'traveling bard', 'prospector', 'shepherd'],
    inside: ['cook', 'housekeeper', 'guest', 'caretaker', 'visitor', 'guard', 'servant', 'old friend of the house', 'repair worker', 'messenger'],
  };
  // 🧍 Little pixel people: everyone on the map (and you) is drawn as a small sprite. Hair, ears, skin and so on come from
  // what is known about the character (Lorebook entry or the scene's appearance tags); the rest is made up from the name, always the same.
  const MAP_HAIR_WORDS = [['dark brown', '#4a3020'], ['light brown', '#a8703a'], ['light blue', '#7fc4f0'], ['dark blue', '#2c4a9a'], ['black', '#2b2b33'], ['brown', '#7a4a2a'],
    ['brunette', '#6a4028'], ['blonde', '#e8c95a'], ['blond', '#e8c95a'], ['golden', '#e8c95a'], ['yellow', '#e8c95a'], ['auburn', '#8b3a1a'], ['ginger', '#d2691e'], ['orange', '#e07b28'],
    ['copper', '#b5612a'], ['red', '#c0392b'], ['crimson', '#b02a2a'], ['white', '#f2f2f2'], ['silver', '#c4c8d2'], ['grey', '#a9adb6'], ['gray', '#a9adb6'], ['blue', '#3f7fe0'],
    ['cyan', '#5cc8d8'], ['aqua', '#5cc8d8'], ['teal', '#3aa6a0'], ['turquoise', '#3fc0b8'], ['pink', '#f08ab8'], ['purple', '#9a6bd6'], ['violet', '#9a6bd6'], ['lavender', '#b79ae8'], ['green', '#4caf50']];
  const MAP_HAIR_RE = MAP_HAIR_WORDS.map((w) => w[0]).join('|');
  function mapLookFromText(text) {
    const t = ' ' + String(text || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
    const out = { hair: '', style: '', ears: '', skin: '', beard: false, old: false, g: '' };
    const m = new RegExp('\\b(' + MAP_HAIR_RE + ')(?:[ -](?!eyes?\\b)[a-z]+){0,2}[ -]hair(?:ed)?\\b').exec(t)
      || new RegExp('\\bhair (?:is|was|are|were|of|:|colou?r:?)\\s*(?:[a-z]+ ){0,2}?(' + MAP_HAIR_RE + ')\\b').exec(t)
      || /\b(blonde|brunette)\b/.exec(t) || (/\bredhead\b/.test(t) ? [0, 'red'] : null);
    if (m) out.hair = (MAP_HAIR_WORDS.find((w) => w[0] === m[1]) || [0, ''])[1];
    if (/\b(bald|shaved head)\b/.test(t)) out.style = 'bald';
    else if (/\b(twintails?|twin tails?|pigtails?)\b/.test(t)) out.style = 'twin';
    else if (/\b(ponytail|braid|braided)\b/.test(t)) out.style = 'pony';
    else if (/\b(bob cut|bobbed hair|bob hair)\b/.test(t)) out.style = 'bob';
    else if (/\blong(?:[ -][a-z]+){0,2}[ -]hair\b/.test(t)) out.style = 'long';
    else if (/\b(short(?:[ -][a-z]+){0,2}[ -]hair|cropped hair|buzz cut)\b/.test(t)) out.style = 'short';
    if (/\b(cat[ -]?(?:girl|boy|ears|woman|man|folk)|catgirl|nekomimi|feline)\b/.test(t)) out.ears = 'cat';
    else if (/\b(fox[ -]?(?:girl|boy|ears|woman|man)|kitsune)\b/.test(t)) out.ears = 'fox';
    else if (/\b((?:wolf|dog)[ -]?(?:girl|boy|ears|woman|man)|werewolf)\b/.test(t)) out.ears = 'wolf';
    else if (/\b(?:rabbit|bunny)[ -]?(?:girl|boy|ears)\b/.test(t)) out.ears = 'rabbit';
    else if (/\b(elf|elven|pointy ears|pointed ears)\b/.test(t)) out.ears = 'elf';
    if (/\b(dark[ -]skin(?:ned)?|brown skin|ebony skin)\b/.test(t)) out.skin = 'dark';
    else if (/\b(tan(?:ned)?[ -]skin(?:ned)?|tanned|olive skin)\b/.test(t)) out.skin = 'tan';
    else if (/\b(?:pale|fair)[ -]skin(?:ned)?\b/.test(t)) out.skin = 'pale';
    out.beard = /\bbeard(?:ed)?\b/.test(t);
    out.old = /\b(old (?:man|woman)|elderly|wrinkled|grandmother|grandfather)\b/.test(t);
    out.g = /\b(1girl|girl|woman|female)\b/.test(t) ? 'f' : /\b(1boy|boy|man|male)\b/.test(t) ? 'm' : '';
    return out;
  }
  function mapSpriteLook(name, g, job, hint, color, hero) {
    let h = 2166136261;
    for (const ch of String(name || 'someone')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const t = mapLookFromText(hint);
    const j = String(job || '').toLowerCase();
    const sex = g || t.g || (rnd() < 0.5 ? 'f' : 'm');
    const r = { skin: pick(['#f6d3b3', '#f6d3b3', '#eec39a', '#eec39a', '#d9a577', '#b97f55']), hair: pick(['#2b2b33', '#4a3020', '#7a4a2a', '#7a4a2a', '#e8c95a', '#c0392b', '#d2691e', '#a8703a']),
      style: sex === 'f' ? pick(['long', 'long', 'pony', 'bob', 'twin']) : pick(['short', 'short', 'short', 'bob']), pants: pick(['#3b4a6b', '#4a3b2a', '#2f3a2f', '#5a5a66', '#6b2f3a']),
      dress: sex === 'f' && rnd() < 0.55, beard: sex === 'm' && rnd() < 0.18, shirt: color || pick(MAP_COLORS), ears: t.ears, hat: '', hero: !!hero };
    if (/\bold\b/.test(j) || t.old) { r.hair = '#c4c8d2'; if (sex === 'm') r.beard = true; }
    if (t.skin) r.skin = { dark: '#8a5a3a', tan: '#d2a074', pale: '#fbe3cf' }[t.skin];
    if (t.hair) r.hair = t.hair;
    if (t.style) r.style = t.style;
    if (hint) r.beard = t.beard; // known people only have a beard when it is said
    if (/guard|knight/.test(j)) { r.hat = 'helmet'; r.dress = false; }
    else if (/police/.test(j)) { r.hat = 'cap'; r.shirt = '#26335c'; r.pants = '#1f2847'; r.dress = false; }
    else if (/farmer|shepherd|fisher|herb gatherer/.test(j)) r.hat = 'straw';
    else if (/baker|cook\b/.test(j)) { r.hat = 'chef'; r.shirt = '#f4f1ea'; }
    else if (/monk/.test(j)) { r.style = 'bald'; r.shirt = '#d9822b'; r.dress = true; r.beard = false; }
    else if (/shrine/.test(j)) { r.shirt = '#f4f1ea'; r.pants = '#c0392b'; r.dress = false; }
    else if (/lifeguard/.test(j)) r.shirt = '#d0352b';
    return r;
  }
  // dir: down (facing you) · up (seen from behind) · left · right — frame: 0 standing, 1 and 2 walking
  function mapSpriteDraw(cv, L, dir, frame) {
    const g = cv.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, 16, 20);
    const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w || 1, h || 1); };
    const back = dir === 'up', sx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const hair = L.hair, hairL = shadeHex(hair, 0.28), shirtD = shadeHex(L.shirt, -0.28);
    const furry = L.ears === 'cat' || L.ears === 'fox' || L.ears === 'wolf';
    if (furry) { const tx = sx < 0 ? 3 : 12, o = sx < 0 ? -1 : 1; px(hair, tx, 15); px(hair, tx + o, 13, 1, 2); px(L.ears === 'fox' ? '#ffffff' : hair, tx + o, 12); }
    const lf = frame === 1 ? 1 : 0, rf = frame === 2 ? 1 : 0; // the lifted foot
    const leg = L.dress ? L.skin : L.pants;
    px(leg, 5, 16, 2, 2 - lf); px(leg, 9, 16, 2, 2 - rf);
    px('#3a2a20', 5, 18 - lf, 2, 1); px('#3a2a20', 9, 18 - rf, 2, 1);
    px(L.shirt, 5, 11, 6, 5);
    if (L.dress) { px(L.shirt, 4, 14, 8, 3); px(shirtD, 4, 16, 8, 1); } else px(shirtD, 5, 15, 6, 1);
    px(L.shirt, 4, 11, 1, 3 - rf); px(L.skin, 4, 14 - rf, 1, 1); px(L.shirt, 11, 11, 1, 3 - lf); px(L.skin, 11, 14 - lf, 1, 1); // arms swing with the steps
    px(L.skin, 4, 5, 8, 6);
    g.clearRect(4, 10, 1, 1); g.clearRect(11, 10, 1, 1);
    if (!back) {
      px('#22222a', 6 + sx, 7, 1, 2); px('#22222a', 9 + sx, 7, 1, 2);
      if (L.beard) px(hair, 5, 9, 6, 2);
    }
    if (L.style !== 'bald') {
      px(hair, 5, 2, 6, 1); px(hair, 4, 3, 8, 2); px(hairL, 6, 3, 3, 1);
      if (back) px(hair, 4, 5, 8, L.style === 'short' ? 4 : 5);
      else { px(hair, 4, 5, 8, 1); px(hair, 4, 6, 1, 1); px(hair, 11, 6, 1, 1); if (sx) px(hair, sx < 0 ? 10 : 4, 6, 2, 2); }
      if (L.style === 'long') { px(hair, 3, 4, 1, 9); px(hair, 12, 4, 1, 9); if (back) px(hair, 4, 9, 8, 4); else { px(hair, 4, 6, 1, 4); px(hair, 11, 6, 1, 4); } }
      else if (L.style === 'bob') { px(hair, 3, 4, 1, 6); px(hair, 12, 4, 1, 6); if (back) px(hair, 4, 9, 8, 2); }
      else if (L.style === 'twin') { px(hair, 2, 5, 2, 7); px(hair, 12, 5, 2, 7); }
      else if (L.style === 'pony') { if (back) px(hair, 7, 9, 2, 5); else { const o = sx < 0 ? -1 : 1, bx = sx < 0 ? 2 : 12; px(hair, bx, 4, 2, 2); px(hair, bx + (o > 0 ? 1 : 0), 6, 1, 4); } }
    }
    if (L.ears === 'cat') { px(hair, 4, 1, 1, 2); px(hair, 5, 2); px(hair, 11, 1, 1, 2); px(hair, 10, 2); if (!back) { px('#f7a8b8', 4, 2); px('#f7a8b8', 11, 2); } }
    else if (L.ears === 'fox' || L.ears === 'wolf') { px(hair, 4, 0, 1, 3); px(hair, 5, 1, 1, 2); px(hair, 3, 1, 1, 2); px(hair, 11, 0, 1, 3); px(hair, 10, 1, 1, 2); px(hair, 12, 1, 1, 2); if (L.ears === 'fox') { px('#ffffff', 4, 0); px('#ffffff', 11, 0); } }
    else if (L.ears === 'rabbit') { px(hair, 5, 0, 1, 3); px(hair, 10, 0, 1, 3); if (!back) { px('#f7a8b8', 5, 1); px('#f7a8b8', 10, 1); } }
    else if (L.ears === 'elf') { px(L.skin, 3, 7); px(L.skin, 2, 6); px(L.skin, 12, 7); px(L.skin, 13, 6); }
    if (L.hat === 'straw') { px('#d9b55a', 2, 4, 12, 1); px('#e6c877', 5, 2, 6, 2); px('#b8923a', 5, 3, 6, 1); }
    else if (L.hat === 'helmet') { px('#9aa3ad', 4, 2, 8, 3); px('#c9d0d8', 5, 2, 3, 1); px('#6f7780', 4, 5, 8, 1); }
    else if (L.hat === 'cap') { px('#26335c', 4, 2, 8, 3); if (!back) { px('#1a2342', 4, 5, 8, 1); px('#e8c860', 7, 3, 2, 1); } }
    else if (L.hat === 'chef') { px('#fafafa', 5, 0, 6, 3); px('#fafafa', 4, 3, 8, 2); px('#d4d4d4', 4, 4, 8, 1); }
    // a dark line around the figure, so it reads on grass, stone and sand alike
    const im = g.getImageData(0, 0, 16, 20), a = im.data, edge = [];
    const solid = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 20 && a[(y * 16 + x) * 4 + 3] > 0;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push(x, y);
    for (let k = 0; k < edge.length; k += 2) px('#1c1a22', edge[k], edge[k + 1]);
    g.globalCompositeOperation = 'destination-over';
    px(L.hero ? 'rgba(61,123,255,.95)' : 'rgba(0,0,0,.38)', 3, 18, 10, 2); // the ground under the feet: blue is you
    g.globalCompositeOperation = 'source-over';
  }
  // what was last read from the Lorebook (names and looks of its characters) – kept per story
  function loreMem() {
    const all = GM_getValue('mapLore', null);
    const m = all && typeof all === 'object' ? all[storyKey() || ''] : null;
    return { names: m && Array.isArray(m.names) ? m.names : [], looks: m && m.looks && typeof m.looks === 'object' ? m.looks : {} };
  }
  function loreMemSet(names, looks) {
    let all = GM_getValue('mapLore', null);
    if (!all || typeof all !== 'object') all = {};
    all[storyKey() || ''] = { names, looks, at: Date.now() };
    const keys = Object.keys(all);
    if (keys.length > 30) for (const dead of keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0)).slice(0, keys.length - 30)) delete all[dead];
    GM_setValue('mapLore', all);
  }
  const mapLooksKnown = () => loreMem().looks;
  // What is known about how a named character looks: the Lorebook (read by 📚 Cast), else the appearance tags of the current scene.
  function mapHintFor(name) {
    const key = String(name || '').trim().toLowerCase();
    if (!key) return { a: '', g: '' };
    const known = mapLooksKnown()[key];
    if (known && known.a) return { a: String(known.a), g: known.g || '' };
    const cd = readCastData() || (lb && lb.castData) || null;
    const c = cd && (cd.c || []).find((x) => x && String(x.n || '').trim().toLowerCase() === key);
    return { a: c && c.l ? String(c.l) : '', g: (known && known.g) || '' };
  }
  const MAP_PEOPLE_MAX = 12;
  // ✨ The living map reads the hour and the weather from the latest text of the story.
  const MAP_TIME_WORDS = {
    night: /\b(night|tonight|midnight|moonlight|moonlit|the moon|starry|starlight|after dark|pitch[- ]dark)\b/g,
    dusk: /\b(dusk|sunset|twilight|evening|nightfall|sun (?:was |is )?setting)\b/g,
    dawn: /\b(dawn|sunrise|daybreak|first light|early morning)\b/g,
    day: /\b(noon|midday|morning|afternoon|sunlight|sunny|daylight|broad day|the sun (?:was |is )?(?:high|shining|bright))\b/g,
  };
  const MAP_SKY_WORDS = {
    rain: /\b(rain|rains|raining|rained|rainy|drizzle|drizzling|downpour|pouring)\b/g,
    storm: /\b(storm|thunder|thunderstorm|lightning)\b/g,
    snow: /\b(snow|snowing|snowed|snowy|snowfall|snowflakes?|blizzard)\b/g,
    fog: /\b(fog|foggy|mist|misty)\b/g,
    clear: /\b(clear sk(?:y|ies)|cloudless|sunshine|sunny|stopped raining|stopped snowing|the (?:rain|snow|storm|fog|mist) (?:had |has |finally |just |slowly )*(?:stopped|passed|ended|let up|lifted|cleared))\b/g,
  };
  function mapMoodFromStory() {
    const t = String(storyText() || '').slice(-2500).toLowerCase();
    const latest = (words, fallback) => {
      let best = fallback, bestAt = -1;
      for (const k of Object.keys(words)) {
        const re = words[k];
        re.lastIndex = 0;
        let m, at = -1;
        while ((m = re.exec(t))) at = m.index + m[0].length; // where the mention ends, so "the rain stopped" comes after "rain"
        if (at >= 0 && at >= bestAt) { bestAt = at; best = k; } // the one mentioned last counts ("clear" is checked last and wins a tie)
      }
      return best;
    };
    return { time: latest(MAP_TIME_WORDS, 'day'), sky: latest(MAP_SKY_WORDS, 'clear') };
  }
  const MAP_MOOD_LABEL = { night: '🌙 Night', dusk: '🌇 Evening', dawn: '🌅 Dawn', day: '☀️ Day', rain: '🌧 Rain', storm: '⛈ Storm', snow: '🌨 Snow', fog: '🌫 Fog', clear: '' };
  const MAP_HELLO = {
    met: ['Good to see you again!', 'Back already?', 'Oh, it\'s you!', 'Hello again!'],
    lore: ['There you are.', 'Hey!', 'I was hoping to see you.', '…'],
    fresh: ['Hello there!', 'Oh! A new face.', 'Need something?', 'Good day to you.', 'Hm? Yes?'],
    night: ['Out so late?', 'Careful in the dark.', 'Can\'t sleep either?'],
    dusk: ['Getting late, isn\'t it?', 'Lovely evening.'],
    dawn: ['Up early, I see.', 'Morning!'],
    rain: ['Awful weather…', 'You\'re soaked!'], storm: ['We should get inside!', 'Did you hear that thunder?'],
    snow: ['Cold enough for you?', 'Watch the ice.'], fog: ['Can barely see a thing…'],
  };
  const mapNameSet = (theme) => (/japan/.test(theme) ? 'japan' : /^(city|shopping|beach|in_modern|school|in_school|scifi|in_scifi)$/.test(theme) ? 'modern' : 'fantasy');
  const mapJobSet = (theme, level) => (level === 'region' ? 'region' : level === 'inside' ? (theme === 'in_school' ? 'school' : theme === 'in_scifi' ? 'scifi' : theme === 'in_cave' ? 'ruins' : 'inside') : MAP_JOBS[theme] ? theme : 'village');
  const mapPeople = () => { const rec = mapRec(mapStore()); return rec && Array.isArray(rec.people) ? rec.people : []; };
  // Every name in use: the story's characters and the people of every map.
  function mapNamesTaken() {
    const taken = new Set();
    const add = (n) => { const w = String(n || '').trim().toLowerCase().split(/\s+/)[0]; if (w) taken.add(w); };
    const cd = readCastData() || (lb && lb.castData) || null;
    if (cd) { add(cd.hero); for (const c of cd.c || []) add(c && c.n); }
    { const st = mapStore(); for (const rec of mapMine(st)) for (const q of rec.people || []) add(q.n); }
    for (const n of loreMem().names) add(n); // the Lorebook's characters, as last seen
    return taken;
  }
  // A random person nobody else is called like.
  function mapNewPerson(theme, level, taken) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const g = Math.random() < 0.5 ? 'f' : 'm';
    const sets = [MAP_NAMES[mapNameSet(theme)], MAP_NAMES.fantasy, MAP_NAMES.modern, MAP_NAMES.japan];
    let name = '';
    for (const set of sets) { const free = set[g].filter((n) => !taken.has(n.toLowerCase())); if (free.length) { name = pick(free); break; } }
    if (!name) return null;
    taken.add(name.toLowerCase());
    return { id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: name, g, job: pick(MAP_JOBS[mapJobSet(theme, level)]), c: pick(MAP_COLORS) };
  }
  const MAP_COLORS = ['#8a5a3c', '#a8443c', '#3f6fb0', '#5c8a3a', '#7a55a6', '#b08a2e', '#4a8f8f', '#6b6f7a'];
  const MAP_SIZES = { s: 11, m: 15, l: 21 }; // side of the square, in % of the board's width
  const MAP_ICONS = [[/house|home|cottage|hut|cabin/i, '🏠'], [/smith|forge/i, '⚒️'], [/tavern|inn|bar|pub/i, '🍺'], [/shop|store|market|merchant/i, '🛒'],
    [/castle|palace|keep|fort/i, '🏰'], [/temple|church|shrine|chapel/i, '⛪'], [/forest|wood|grove/i, '🌲'], [/cave|mine|dungeon/i, '🕳️'],
    [/lake|river|sea|beach|port|dock|harbor/i, '🌊'], [/mountain|hill|peak/i, '⛰️'], [/farm|field|barn/i, '🌾'], [/school|academy|library/i, '📚'],
    [/guild|hall|town|square|plaza/i, '🏛️'], [/camp|hideout|tent/i, '⛺'], [/tower/i, '🗼'], [/gate|bridge|road/i, '🚪'], [/hospital|healer|clinic/i, '⚕️']];
  MAP_ICONS.unshift([/lighthouse/i, '🗼'], [/bed|sleep|dorm/i, '🛏'], [/kitchen|pantry/i, '🍳'], [/bath|toilet|wash/i, '🛁'], [/stairs|upstairs|ladder/i, '🪜'], [/throne/i, '👑'], [/cell|prison|jail/i, '⛓'],
    [/living|lounge|sitting/i, '🛋'], [/study|library|office/i, '📚'], [/storage|cellar|attic|vault/i, '📦'], [/village|town\b|city|capital/i, '🏘']);
  const mapIconFor = (name) => (MAP_ICONS.find(([re]) => re.test(name)) || [null, '📍'])[1];
  // Maps are kept in one list, each with a name and the story it belongs to. A story sees its own maps only and
  // remembers which of them it is on; a story without a map starts with an empty one (and can copy another story's).
  function mapStore() {
    let st = GM_getValue('maps', null);
    if (st && Array.isArray(st.list)) { if (st.perStory !== 2) mapOwners(st); return st; }
    st = { list: [], link: {}, last: '' };
    // maps saved by 4.32–4.34 were kept one per story key – collect them
    try {
      const keys = typeof GM_listValues === 'function' ? GM_listValues() : ['map:default', 'map:' + (storyKey() || 'default')];
      for (const k of keys) {
        if (String(k).indexOf('map:') !== 0) continue;
        const m = GM_getValue(k, null);
        if (!m || !Array.isArray(m.tiles) || !m.tiles.length) continue;
        const id = 'm' + Date.now().toString(36) + st.list.length;
        st.list.push({ id, name: 'Map ' + (st.list.length + 1), tiles: m.tiles, here: m.here || '' });
        st.link[String(k).slice(4)] = id;
        st.last = id;
      }
    } catch (e) { /* start empty */ }
    GM_setValue('maps', st);
    return st;
  }
  // 📖 Every map belongs to the story it was made in; a story sees only its own maps (another story's can be copied in).
  // The maps made before this was added go, once, to the story that last used them.
  function mapOwners(st) {
    const k = storySure();
    if (!k) return; // not before the story can be told for sure (address id, or the tag of NovelAI script 3.26+)
    const rootOf = (rec) => { let r = rec; for (let n = 0; r && r.parent && n < 8; n++) { const up = st.list.find((x) => x.id === r.parent); if (!up) break; r = up; } return r; };
    const users = {}; // root map → the stories that used it, in the order they first did
    for (const sk of Object.keys(st.link || {})) {
      const rec = st.list.find((x) => x.id === st.link[sk]);
      if (rec) (users[rootOf(rec).id] = users[rootOf(rec).id] || []).push(sk);
    }
    // a map several stories used belongs to the story that is really built on it: the open one if it is a grown story,
    // otherwise (a story just being set up) the other story that used it most recently
    const grown = String(storyText() || '').length >= 1200;
    const pick = (list) => { if (!list || !list.length) return ''; if (list.length === 1) return list[0]; if (list.includes(k) && grown) return k; const rest = list.filter((x) => x !== k); return rest[rest.length - 1] || k; };
    for (const rec of st.list) {
      const list = users[rootOf(rec).id];
      if (rec.story === undefined) rec.story = pick(list);
      else if (st.perStory === 1 && list && list.length > 1) rec.story = pick(list); // 4.54 gave a shared map to whichever story was open
    }
    st.perStory = 2;
    GM_setValue('maps', st);
  }
  const mapMine = (st) => { const k = storyKey() || ''; return st.list.filter((x) => (x.story || '') === k); };
  // the top maps of other stories (with what is inside them), to copy from
  const mapOthers = (st) => { const k = storyKey() || ''; return st.list.filter((x) => (x.story || '') !== k && !(x.parent && st.list.some((y) => y.id === x.parent)) && ((x.tiles || []).length || st.list.some((y) => y.parent === x.id))); };
  function mapCopyTree(st, rootId) {
    const ids = [rootId];
    for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && ids.includes(r.parent) && !ids.includes(r.id)) { ids.push(r.id); grew = true; } }
    const fresh = {};
    ids.forEach((id, i) => { fresh[id] = 'm' + Date.now().toString(36) + 'k' + i; });
    let top = null;
    for (const id of ids) {
      const src = st.list.find((x) => x.id === id);
      if (!src) continue;
      const c = JSON.parse(JSON.stringify(src));
      c.id = fresh[id];
      c.story = storyKey() || '';
      if (id === rootId) { c.parent = ''; c.ptile = ''; } else c.parent = fresh[c.parent] || '';
      for (const t of c.tiles || []) { if (t.sub && fresh[t.sub]) t.sub = fresh[t.sub]; else delete t.sub; }
      st.list.push(c);
      if (id === rootId) top = c;
    }
    return top;
  }
  function mapRec(st) {
    const k = storyKey() || '';
    const mine = st.list.filter((x) => (x.story || '') === k);
    const rec = mine.find((x) => x.id === st.link[k]) || mine.find((x) => !x.parent) || mine[0] || null;
    if (rec || storyKeySolid) return rec;
    // an older NovelAI script: the story cannot be told for sure (its key can drift), so the map used last is shown, as before
    return st.list.find((x) => x.id === st.link[k]) || st.list.find((x) => x.id === st.last) || st.list[0] || null;
  }
  const mapNow = () => { const r = mapRec(mapStore()); return r ? r.id : ''; };
  function getMap() {
    const rec = mapRec(mapStore());
    return rec ? { tiles: rec.tiles || [], here: rec.here || '' } : { tiles: [], here: '' };
  }
  function setMap(m) {
    const st = mapStore();
    let rec = mapRec(st);
    if (!rec) { rec = { id: 'm' + Date.now().toString(36), name: 'Map ' + (mapMine(st).length + 1), tiles: [], here: '', story: storyKey() || '' }; st.list.push(rec); }
    rec.tiles = m.tiles || [];
    rec.here = m.here || '';
    useMap(st, rec.id);
  }
  // Things kept with the map besides its places: how it is drawn, the town's description, a painted background.
  function mapMeta() {
    const rec = mapRec(mapStore());
    const level = rec && MAP_LEVELS[rec.level] ? rec.level : 'town';
    return { id: rec ? rec.id : 'new', look: (rec && rec.look) || 'tiles', desc: (rec && rec.desc) || '', bg: (rec && rec.bg) || '', level,
      name: rec ? rec.name : '', parent: (rec && rec.parent) || '',
      auto: rec ? rec.themeAuto === true || (rec.themeAuto === undefined && !rec.theme) : true, // ✨ the AI picks the look from the description
      theme: rec && MAP_THEMES[rec.theme] && MAP_THEMES[rec.theme].level === level ? rec.theme : MAP_LEVEL_THEME[level] };
  }
  function setMapMeta(change) {
    const st = mapStore();
    let rec = mapRec(st);
    if (!rec) { rec = { id: 'm' + Date.now().toString(36), name: 'Map ' + (mapMine(st).length + 1), tiles: [], here: '', story: storyKey() || '' }; st.list.push(rec); }
    Object.assign(rec, change);
    useMap(st, rec.id);
  }
  // 🔍 Zoom: a place can hold a map of its own (a town in a region, the rooms of a building).
  const MAP_DEEPER = { region: 'town', town: 'inside' };
  const MAP_WIDER = { inside: 'town', town: 'region' };
  // From the outermost map down to the current one.
  function mapPath() {
    const st = mapStore();
    const out = [];
    for (let rec = mapRec(st), n = 0; rec && n < 6; rec = st.list.find((x) => x.id === rec.parent) || null, n++) out.unshift({ id: rec.id, name: rec.name, level: MAP_LEVELS[rec.level] ? rec.level : 'town' });
    return out;
  }
  // Opens the map inside a place, making it the first time. Returns a message when it cannot.
  function mapZoomIn(tileId) {
    const st = mapStore();
    const cur = mapRec(st);
    const t = cur && (cur.tiles || []).find((x) => x.id === tileId);
    if (!t) return 'That place is gone.';
    const level = MAP_LEVELS[cur.level] ? cur.level : 'town';
    let child = t.sub ? st.list.find((x) => x.id === t.sub) : null;
    if (!child) {
      const deeper = MAP_DEEPER[level];
      if (!deeper) return 'A room is the innermost level.';
      const kind = mapKindOf(t, level);
      const ct = MAP_THEMES[cur.theme] || MAP_THEMES.village;
      const theme = deeper === 'town' ? (mapThemeGuess(t.n + ' ' + (t.d || ''), 'town') || { r_desert: 'desert', r_snow: 'snow', r_dark: 'ruins', r_isles: 'harbor' }[cur.theme]
          || (kind === 'r_castle' ? 'castle' : kind === 'r_ruins' ? 'ruins' : kind === 'camp' ? 'camp' : kind === 'farm' ? 'farm' : 'village'))
        : ct.build === 'scifi' ? 'in_scifi' : ct.school ? 'in_school' : kind === 'cave' || ct.build === 'ruin' ? 'in_cave'
        : ct.build === 'japanese' ? 'in_japan' : ct.build === 'modern' || ct.build === 'store' ? 'in_modern' : kind === 'hall' || kind === 'tower' || ct.build === 'stone' ? 'in_stone' : 'in_wood';
      child = { id: 'm' + Date.now().toString(36) + 'c', story: cur.story || '', name: t.n, tiles: [], here: '', level: deeper, parent: cur.id, ptile: t.id, theme, themeAuto: true, desc: t.d || '' };
      st.list.push(child);
      t.sub = child.id;
    }
    useMap(st, child.id);
    return '';
  }
  // Goes to the map this one lies in, making it the first time (the current map becomes one place on it).
  function mapZoomOut() {
    const st = mapStore();
    let cur = mapRec(st);
    if (!cur) { cur = { id: 'm' + Date.now().toString(36), name: 'Map 1', tiles: [], here: '', story: storyKey() || '' }; st.list.push(cur); }
    let parent = cur.parent ? st.list.find((x) => x.id === cur.parent) : null;
    if (!parent) {
      const wider = MAP_WIDER[MAP_LEVELS[cur.level] ? cur.level : 'town'];
      if (!wider) return 'The region is the outermost level.';
      const tid = 't' + Date.now().toString(36) + 'p';
      const ct = MAP_THEMES[cur.theme] || MAP_THEMES.village;
      parent = { id: 'm' + Date.now().toString(36) + 'p', story: cur.story || '', name: wider === 'region' ? 'Region' : 'Town', here: tid, level: wider, themeAuto: true,
        theme: wider === 'region' ? (ct.port ? 'r_isles' : ct.sea || ct.build === 'adobe' ? 'r_desert' : ct.snowy ? 'r_snow' : 'r_green')
          : cur.theme === 'in_school' ? 'school' : ct.floor === 'metal' ? 'scifi' : ct.floor === 'rock' ? 'ruins' : ct.floor === 'tatami' ? 'japan' : ct.floor === 'tile' ? 'city' : ct.floor === 'stone' ? 'castle' : 'village',
        tiles: [{ id: tid, n: cur.name, ic: mapIconFor(cur.name), c: MAP_COLORS[0], s: 'm', msg: '', d: cur.desc || '', x: 42, y: 40, sub: cur.id,
          k: wider === 'region' ? 'r_town' : '' }] };
      st.list.push(parent);
      cur.parent = parent.id;
      cur.ptile = tid;
    }
    useMap(st, parent.id);
    return '';
  }
  // This story uses this map from now on.
  function useMap(st, id) {
    const k = storyKey();
    if (k) st.link[k] = id;
    st.last = id;
    GM_setValue('maps', st);
  }
  const mapSay = (name, text) => String(text || '').trim().replace(/\{name\}/gi, name) || '';
  // ---------------------------------------------------------------
  // 🗺 The map drawn as a little top-view town: grass, trees, stone roads, and each place as a building, a market,
  // a yard, a plaza… Everything is painted with plain shapes on a small canvas that is shown enlarged with hard
  // pixels, so it reads like a tile map. What a place looks like comes from its name, its kind and its description.
  // ---------------------------------------------------------------
  const MAP_LW = 480; // the drawing is this many pixels wide, whatever the size on screen
  const MAP_KINDS = [
    ['plaza', /plaza|square|well\b|fountain|cent(er|re)\b|courtyard|bonfire/i], ['market', /market|bazaar|stalls?\b/i],
    ['yard', /training|yard|arena|barracks|practice|dojo|court\b|volleyball|playground|stadium|parking/i], ['forest', /forest|\bwoods\b|grove|jungle|thicket|\bpark\b|bamboo/i],
    ['water', /lake|pond|river|\bsea\b|beach|ocean|swamp|dock|harbou?r|\bport\b|spring/i], ['farm', /farm|field|orchard|ranch|garden|vineyard/i],
    ['cave', /cave|\bmine\b|dungeon|cavern|lair|crypt|ruins?\b/i], ['camp', /camp|hideout|tents?\b/i], ['tower', /tower|lighthouse|spire|pagoda|skyscraper|high-?rise/i],
    ['hall', /castle|palace|temple|church|shrine|cathedral|guild|hall\b|academy|school|library|manor|mansion|\bkeep\b|fort|hospital|office|station|department|mall|museum|theat(er|re)|cinema|hotel|onsen|bathhouse/i],
    ['smith', /smith|forge|garage|workshop|mechanic/i], ['tavern', /tavern|\binn\b|\bbar\b|\bpub\b|caf[eé]|restaurant|tea ?house|izakaya|ramen|diner/i],
    ['shop', /shop|store|merchant|apothecary|bakery|butcher|tailor|boutique|pharmacy|arcade|kiosk|salon/i],
    ['house', /house|home|cottage|hut|cabin|residence/i],
  ];
  const MAP_KIND_NAMES = { house: 'House', hall: 'Hall / temple / castle', smith: 'Blacksmith', tavern: 'Tavern / inn', shop: 'Shop', market: 'Market',
    yard: 'Training yard', plaza: 'Plaza with a well', forest: 'Forest', water: 'Lake / water', farm: 'Farm', cave: 'Cave / mine', camp: 'Camp', tower: 'Tower' };
  const mapKindOf = (t, level) => {
    if (t.k && mapKindNames(level)[t.k]) return t.k;
    const hit = mapKindTable(level).find(([, re]) => re.test(t.n || ''));
    return hit ? hit[0] : mapKindDefault(level);
  };
  const MAP_WORD_COLORS = [[/\bred\b|crimson|scarlet/i, '#b0403a'], [/\bblue\b|azure|navy/i, '#3f5fb0'], [/purple|violet|indigo/i, '#5a3f9a'],
    [/\bgreen\b|emerald|moss/i, '#4f8a3a'], [/orange|terracotta|clay/i, '#cf6b2e'], [/yellow|gold(en)?\b|straw|thatch/i, '#c9a53a'],
    [/white|marble|pale/i, '#d9d9d9'], [/\bgr[ae]y\b|slate|silver/i, '#8d9299'], [/black|dark|charred/i, '#3b3b44'], [/brown|wooden|timber/i, '#8a5a3c'], [/pink|rose\b/i, '#c9708f']];
  // Looks taken from the words of the name and the description.
  function mapStyleOf(t, th) {
    const text = (t.n || '') + ' ' + (t.d || '');
    const kind = mapKindOf(t, th ? th.level : 'town');
    const word = MAP_WORD_COLORS.find(([re]) => re.test(t.d || ''));
    const build = th ? th.build : 'cottage';
    // each preset has its own usual roof; a colour word in the description always wins
    const usual = build === 'stone' ? (kind === 'hall' ? '#b0403a' : kind === 'tower' ? '#3f5fb0' : '#566070') : build === 'barn' ? (kind === 'hall' ? '#5a4a40' : '#8a5a3c')
      : build === 'scifi' ? (t.c && t.c !== MAP_COLORS[0] ? t.c : '#49c6d8') : build === 'ruin' ? '#8d9299'
      : build === 'japanese' ? (kind === 'hall' ? '#2f3f4f' : '#3d4656') : build === 'hut' ? '#c9a53a'
      : build === 'cottage' && kind === 'hall' ? '#d9d9d9' : t.c || '#cf6b2e';
    const roof = word ? word[1] : usual;
    const wall = /stone|marble|granite|rock/i.test(text) || kind === 'hall' || kind === 'tower' ? 'stone'
      : /brick/i.test(text) || kind === 'tavern' ? 'brick' : /wood|timber|log|plank/i.test(text) || kind === 'smith' ? 'wood' : 'plaster';
    return { kind, roof, wall, text };
  }
  function shadeHex(hex, f) {
    const n = parseInt(String(hex).replace('#', ''), 16) || 0;
    const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
    return 'rgb(' + ch((n >> 16) & 255) + ',' + ch((n >> 8) & 255) + ',' + ch(n & 255) + ')';
  }
  function seeded(seed) {
    let a = 0;
    for (const c of String(seed)) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const MAP_WALLS = { stone: ['#b9bcc2', '#9a9da4'], brick: ['#a8573f', '#8a4432'], wood: ['#a9713c', '#8a5a2e'], plaster: ['#e2c9a4', '#c9ad86'] };

  // ---- 🔍 three levels of map: a REGION holds places (towns, forests…), a PLACE holds buildings, a building holds ROOMS ----
  const MAP_LEVELS = { region: { icon: '🌍', name: 'Region', verb: 'travel to ' }, town: { icon: '🏘', name: 'Place', verb: 'go to ' }, inside: { icon: '🏠', name: 'Inside', verb: 'go to ' } };
  const MAP_REGION_KINDS = [
    ['r_castle', /castle|capital|city|citadel|fortress|kingdom|palace|stronghold/i], ['r_town', /town|port|harbou?r|market|borough/i],
    ['r_ruins', /ruin|arena|battlefield|graveyard|cemetery|temple|shrine|monument/i], ['forest', /forest|\bwoods?\b|grove|jungle|thicket/i],
    ['water', /lake|pond|\bsea\b|bay|ocean|swamp|marsh|river|spring|oasis/i], ['farm', /farm|field|orchard|ranch|vineyard|plantation/i],
    ['r_mount', /mountain|peak|hill|cave|\bmine\b|cavern|volcano|cliff|canyon|pass\b/i], ['camp', /camp|hideout|tents?\b|outpost/i], ['tower', /tower|lighthouse|spire/i],
    ['r_village', /village|hamlet|settlement|home/i],
  ];
  const MAP_REGION_NAMES = { r_village: 'Village', r_town: 'Town', r_castle: 'Castle / city', r_ruins: 'Ruins / shrine', forest: 'Forest', water: 'Lake / sea', farm: 'Farmland',
    r_mount: 'Mountains / cave', camp: 'Camp', tower: 'Tower' };
  const MAP_ROOM_KINDS = [
    ['bed', /bed|sleep|dorm|quarters|guest room|nursery/i], ['kitchen', /kitchen|pantry|galley|cook/i], ['bath', /bath|toilet|wash|lavatory|onsen|shower/i],
    ['class', /class|lecture|homeroom/i], ['tech', /bridge|control|reactor|engine|\blab\b|laborator|server|cockpit|med ?bay|cryo|console|hangar/i],
    ['store', /storage|store ?room|cellar|basement|attic|closet|vault|armou?ry|warehouse|stock/i], ['study', /study|library|office|lab|archive|classroom/i],
    ['forge', /forge|smithy|workshop|furnace/i], ['bar', /\bbar\b|tavern|taproom|dining|mess hall|canteen|common room|restaurant|caf[eé]/i],
    ['counter', /counter|shop|sales|front desk|reception/i], ['stairs', /stairs|upstairs|downstairs|ladder|staircase/i],
    ['throne', /throne|altar|shrine|chapel|sanctum|audience/i], ['cell', /\bcell\b|prison|jail|dungeon|cage/i], ['garden', /garden|courtyard|balcony|terrace|yard|greenhouse/i],
    ['entry', /entrance|entry|foyer|hall|lobby|porch|corridor|genkan/i], ['living', /living|lounge|sitting|parlou?r|den\b|family room|tea room/i],
  ];
  const MAP_ROOM_NAMES = { room: 'Room', bed: 'Bedroom', kitchen: 'Kitchen', living: 'Living room', bath: 'Bathroom', store: 'Storage / cellar', study: 'Study / library', forge: 'Forge / workshop',
    bar: 'Bar / dining room', class: 'Classroom', tech: 'Control room / lab', counter: 'Shop counter', entry: 'Entrance / hall', stairs: 'Stairs', throne: 'Throne / altar', cell: 'Cell', garden: 'Garden / courtyard' };
  const mapKindTable = (level) => (level === 'region' ? MAP_REGION_KINDS : level === 'inside' ? MAP_ROOM_KINDS : MAP_KINDS);
  const mapKindNames = (level) => (level === 'region' ? MAP_REGION_NAMES : level === 'inside' ? MAP_ROOM_NAMES : MAP_KIND_NAMES);
  const mapKindDefault = (level) => (level === 'region' ? 'r_village' : level === 'inside' ? 'room' : 'house');

  // A tiny house for the region map.
  function mapTinyHouse(g, x, y, roof, s) {
    s = s || 1; const w = Math.round(8 * s), h = Math.round(7 * s);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 1, y + h, w, 1);
    g.fillStyle = '#ead9b8'; g.fillRect(x, y + Math.round(h * 0.45), w, Math.round(h * 0.55));
    g.fillStyle = roof; g.beginPath(); g.moveTo(x - 1, y + Math.round(h * 0.5)); g.lineTo(x + w / 2, y); g.lineTo(x + w + 1, y + Math.round(h * 0.5)); g.closePath(); g.fill();
    g.fillStyle = '#5a3418'; g.fillRect(x + Math.round(w / 2) - 1, y + h - 3, 2, 3);
  }
  // 🌍 a place on the region map: a cluster of houses, a castle, mountains…
  function mapDrawRegionPlace(g, r, st, rnd, th) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const cx = x + Math.round(w / 2), cy = y + Math.round(h / 2);
    const roofs = [st.roof, shadeHex(st.roof, -0.2), '#b0403a', '#8a5a3c', '#3f5fb0'];
    const cluster = (n, spread) => {
      const pts = [];
      for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + rnd() * 0.6, d = spread * (0.45 + rnd() * 0.55); pts.push([cx + Math.cos(a) * d * 1.2, cy + Math.sin(a) * d * 0.8]); }
      pts.sort((a, b) => a[1] - b[1]).forEach(([px, py], k) => mapTinyHouse(g, Math.round(px - 4), Math.round(py - 4), roofs[k % roofs.length], 1));
    };
    const patch = (c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy + 2, w * 0.42, h * 0.34, 0, 0, 7); g.fill(); };
    switch (st.kind) {
      case 'r_town': patch('rgba(190,170,120,.75)'); cluster(7, w * 0.26); mapTinyHouse(g, cx - 5, cy - 6, st.roof, 1.4); return { x: cx, y: Math.round(cy + h * 0.36) };
      case 'r_castle': {
        patch('rgba(190,170,120,.6)');
        const s = Math.round(Math.min(w, h) * 0.5), wx = cx - Math.round(s / 2), wy = cy - Math.round(s / 2) + 2;
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx + 2, wy + s, s, 3);
        g.fillStyle = '#9a9da4'; g.fillRect(wx, wy, s, s); g.fillStyle = '#c3c6cc'; g.fillRect(wx + 3, wy + 3, s - 6, s - 6);
        g.fillStyle = '#7d8088'; for (const [tx, ty] of [[wx - 2, wy - 2], [wx + s - 4, wy - 2], [wx - 2, wy + s - 4], [wx + s - 4, wy + s - 4]]) { g.fillRect(tx, ty, 6, 6); g.fillStyle = st.roof; g.fillRect(tx + 1, ty - 2, 4, 3); g.fillStyle = '#7d8088'; }
        g.fillStyle = '#b9bcc2'; g.fillRect(cx - 5, cy - 7, 10, 12); g.fillStyle = st.roof; g.beginPath(); g.moveTo(cx - 7, cy - 7); g.lineTo(cx, cy - 15); g.lineTo(cx + 7, cy - 7); g.closePath(); g.fill();
        g.fillStyle = '#3a2a1a'; g.fillRect(cx - 2, wy + s - 5, 4, 5);
        mapTinyHouse(g, wx + 5, wy + s - 12, '#b0403a', 0.8); mapTinyHouse(g, wx + s - 12, wy + s - 12, '#8a5a3c', 0.8);
        return { x: cx, y: wy + s + 1 };
      }
      case 'r_ruins': {
        patch('rgba(150,150,140,.5)');
        for (let k = 0; k < 6; k++) { const px = cx - Math.round(w * 0.28) + Math.floor(rnd() * w * 0.56), py = cy - Math.round(h * 0.2) + Math.floor(rnd() * h * 0.4), ph = 4 + Math.floor(rnd() * 8);
          g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px + 1, py + 1, 4, 2); g.fillStyle = '#b9bcc2'; g.fillRect(px, py - ph, 3, ph + 1); g.fillStyle = '#d9dce2'; g.fillRect(px - 1, py - ph - 1, 5, 2); }
        g.fillStyle = '#8d9299'; g.fillRect(cx - 8, cy + 6, 16, 3);
        return { x: cx, y: Math.round(cy + h * 0.3) };
      }
      case 'forest': {
        const n = Math.max(8, Math.round((w * h) / 300)); const pts = [];
        for (let k = 0; k < n; k++) pts.push([x + 6 + rnd() * (w - 12), y + 14 + rnd() * (h - 18)]);
        pts.sort((a, b) => a[1] - b[1]).forEach(([px, py]) => mapDrawTree(g, Math.round(px), Math.round(py), 0.55 + rnd() * 0.25, th.trees[Math.floor(rnd() * th.trees.length)]));
        return null;
      }
      case 'water': {
        g.fillStyle = th.ground[2]; g.beginPath(); g.ellipse(cx, cy, w / 2 - 2, h / 2 - 5, 0, 0, 7); g.fill();
        g.fillStyle = '#3f8fd8'; g.beginPath(); g.ellipse(cx, cy, w / 2 - 4, h / 2 - 7, 0, 0, 7); g.fill();
        g.fillStyle = '#5aa8ea'; g.beginPath(); g.ellipse(cx - 3, cy - 2, w / 2 - 12, h / 2 - 14, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 7; k++) g.fillRect(x + 12 + Math.floor(rnd() * (w - 26)), y + 14 + Math.floor(rnd() * (h - 28)), 5, 1);
        return null;
      }
      case 'farm': {
        const cols = ['#d9c04a', '#7ab04a', '#b98a4a', '#9ac25a'];
        for (let k = 0; k < 4; k++) { const fx = x + 4 + (k % 2) * Math.round((w - 8) / 2), fy = y + 8 + Math.floor(k / 2) * Math.round((h - 16) / 2), fw = Math.round((w - 12) / 2), fh = Math.round((h - 20) / 2);
          g.fillStyle = cols[k]; g.fillRect(fx, fy, fw, fh); g.fillStyle = 'rgba(0,0,0,.12)'; for (let j = fy + 2; j < fy + fh; j += 3) g.fillRect(fx, j, fw, 1); }
        mapTinyHouse(g, cx - 5, cy - 5, '#b0403a', 1.2);
        return { x: cx, y: y + h - 6 };
      }
      case 'r_mount': {
        const snow = th.snow;
        for (const [dx, s] of [[-0.24, 0.8], [0.22, 0.9], [0, 1.15]]) { const px = cx + Math.round(w * dx), base = cy + Math.round(h * 0.28), ph = Math.round(h * 0.5 * s), pw = Math.round(w * 0.24 * s);
          g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(px + 3, base + 1, pw, 3, 0, 0, 7); g.fill();
          g.fillStyle = '#7f8086'; g.beginPath(); g.moveTo(px - pw, base); g.lineTo(px, base - ph); g.lineTo(px + pw, base); g.closePath(); g.fill();
          g.fillStyle = '#9fa0a6'; g.beginPath(); g.moveTo(px - pw, base); g.lineTo(px, base - ph); g.lineTo(px - pw * 0.1, base); g.closePath(); g.fill();
          g.fillStyle = snow ? '#ffffff' : '#f1f3f6'; g.beginPath(); g.moveTo(px - pw * 0.32, base - ph * 0.68); g.lineTo(px, base - ph); g.lineTo(px + pw * 0.32, base - ph * 0.68); g.lineTo(px + pw * 0.1, base - ph * 0.6); g.lineTo(px - pw * 0.12, base - ph * 0.72); g.closePath(); g.fill(); }
        if (/cave|mine|cavern|dungeon|lair/i.test(st.text || '')) { g.fillStyle = '#15151a'; g.beginPath(); g.ellipse(cx, cy + Math.round(h * 0.28), 5, 7, 0, Math.PI, 0); g.fill(); }
        return { x: cx, y: cy + Math.round(h * 0.3) };
      }
      case 'camp': case 'tower': return null; // drawn by the shared code
      default: patch('rgba(190,170,120,.55)'); cluster(4, w * 0.2); return { x: cx, y: Math.round(cy + h * 0.3) };
    }
  }
  // 🏠 a room of a building, seen from above: floor, walls with a door, furniture
  function mapDrawRoom(g, r, st, rnd, th) {
    const x = Math.round(r.x) + 2, y = Math.round(r.y) + 2, w = Math.round(r.w) - 4, h = Math.round(r.h) - 4;
    const cx = x + Math.round(w / 2), k = st.kind;
    const box = (bx, by, bw, bh, c) => { g.fillStyle = c; g.fillRect(Math.round(bx), Math.round(by), Math.round(bw), Math.round(bh)); };
    const disc = (dx, dy, rr, c) => { g.fillStyle = c; g.beginPath(); g.arc(dx, dy, rr, 0, 7); g.fill(); };
    // floor
    const tiled = k === 'kitchen' || k === 'bath', stone = k === 'store' || k === 'cell' || k === 'forge' || k === 'throne';
    box(x, y, w, h, k === 'garden' ? '#6ab44c' : tiled ? '#e8ecef' : stone ? '#9aa0a8' : shadeHex(th.ground[1], 0.16));
    if (tiled) { g.fillStyle = '#c9d3da'; for (let j = 0; j * 6 < h; j++) for (let i = j % 2; i * 6 < w; i += 2) g.fillRect(x + i * 6, y + j * 6, Math.min(6, w - i * 6), Math.min(6, h - j * 6)); }
    else if (stone) { g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = x; i < x + w; i += 9) g.fillRect(i, y, 1, h); for (let j = y; j < y + h; j += 9) g.fillRect(x, j, w, 1); }
    else if (k === 'garden') { for (let i = 0; i < 14; i++) { g.fillStyle = ['#f2f2f2', '#ffd24a', '#e87aa8'][i % 3]; g.fillRect(x + 4 + Math.floor(rnd() * (w - 8)), y + 4 + Math.floor(rnd() * (h - 8)), 2, 2); } }
    else { g.fillStyle = 'rgba(0,0,0,.1)'; for (let j = y + 5; j < y + h; j += 6) g.fillRect(x, j, w, 1); }
    const sx = w / 66, sy = h / 66; // furniture is laid out for a 66-pixel room and stretched
    const F = (fx, fy, fw, fh, c) => box(x + fx * sx, y + fy * sy, Math.max(2, fw * sx), Math.max(2, fh * sy), c);
    const rug = (c) => { F(16, 22, 34, 24, c); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(Math.round(x + 18 * sx), Math.round(y + 24 * sy), Math.round(30 * sx), 1); g.fillRect(Math.round(x + 18 * sx), Math.round(y + 44 * sy), Math.round(30 * sx), 1); };
    const table = (fx, fy) => { disc(x + fx * sx, y + fy * sy, 6 * Math.min(sx, sy), '#8a5a2e'); disc(x + fx * sx, y + fy * sy, 4.5 * Math.min(sx, sy), '#b98450'); for (const [ax, ay] of [[-9, 0], [9, 0], [0, -9]]) disc(x + (fx + ax) * sx, y + (fy + ay) * sy, 2.2 * Math.min(sx, sy), '#6b4423'); };
    switch (k) {
      case 'bed': rug(shadeHex(st.roof, 0.35)); F(6, 6, 22, 34, '#6b4423'); F(8, 8, 18, 30, '#f4f1ea'); F(8, 18, 18, 20, st.roof); F(10, 9, 14, 7, '#ffffff'); F(31, 6, 9, 9, '#8a5a2e'); F(33, 8, 5, 3, '#ffe9a0'); F(46, 5, 16, 8, '#7a4a22'); break;
      case 'kitchen': F(4, 4, 58, 12, '#b9bcc2'); F(4, 14, 58, 2, '#8d9299'); F(8, 6, 12, 8, '#3c3c44'); disc(x + 11 * sx, y + 10 * sy, 2, '#e0564a'); disc(x + 17 * sx, y + 10 * sy, 2, '#e0564a'); F(28, 6, 12, 8, '#7fb6d9'); F(46, 5, 14, 10, '#eef0f3'); table(34, 40); break;
      case 'living': rug(shadeHex(st.roof, 0.3)); F(12, 6, 42, 12, shadeHex(st.roof, -0.2)); F(14, 8, 38, 8, st.roof); F(12, 6, 5, 12, shadeHex(st.roof, -0.35)); F(49, 6, 5, 12, shadeHex(st.roof, -0.35)); F(24, 30, 18, 9, '#8a5a2e'); F(4, 46, 8, 14, '#3c3c44'); F(6, 50, 4, 6, '#f08a2e'); disc(x + 58 * sx, y + 54 * sy, 4, '#3d8f33'); break;
      case 'bath': F(6, 6, 30, 18, '#ffffff'); F(9, 9, 24, 12, '#7fc4ea'); F(46, 6, 14, 10, '#ffffff'); disc(x + 53 * sx, y + 11 * sy, 3, '#7fc4ea'); F(48, 30, 10, 14, '#ffffff'); F(8, 40, 16, 10, st.roof); break;
      case 'store': for (let i = 0; i < 9; i++) { const fx = 5 + Math.floor(rnd() * 46), fy = 5 + Math.floor(rnd() * 40); if (i % 3 === 2) { disc(x + (fx + 5) * sx, y + (fy + 5) * sy, 5 * Math.min(sx, sy), '#7a4a22'); disc(x + (fx + 5) * sx, y + (fy + 5) * sy, 3 * Math.min(sx, sy), '#9a6a3a'); } else { F(fx, fy, 11, 11, '#8a5a2e'); F(fx + 1, fy + 1, 9, 9, '#b98450'); F(fx + 1, fy + 5, 9, 1, '#8a5a2e'); } } break;
      case 'study': F(4, 4, 58, 9, '#6b4423'); for (let i = 0; i < 13; i++) F(6 + i * 4.2, 5, 3, 7, ['#b0403a', '#3f5fb0', '#4f8a3a', '#c9a53a', '#7a55a6'][i % 5]); rug(shadeHex(st.roof, 0.3)); F(20, 26, 26, 12, '#8a5a2e'); F(22, 28, 10, 7, '#f4f1ea'); F(38, 28, 5, 5, '#ffe9a0'); F(29, 40, 8, 8, '#6b4423'); break;
      case 'forge': F(6, 5, 22, 16, '#3c3c44'); F(10, 9, 14, 9, '#f08a2e'); F(13, 11, 8, 5, '#ffd24a'); F(40, 26, 14, 7, '#55585f'); F(44, 33, 6, 5, '#3c3c44'); disc(x + 14 * sx, y + 44 * sy, 6 * Math.min(sx, sy), '#7a4a22'); disc(x + 14 * sx, y + 44 * sy, 4 * Math.min(sx, sy), '#3f8fd8'); F(46, 5, 14, 8, '#8a5a2e'); F(48, 6, 2, 6, '#c8c8d0'); F(53, 6, 2, 6, '#c8c8d0'); break;
      case 'bar': F(4, 4, 58, 6, '#6b4423'); for (let i = 0; i < 9; i++) F(7 + i * 6, 5, 3, 4, ['#7ac06a', '#e0564a', '#f0b23e'][i % 3]); F(4, 14, 58, 8, '#8a5a2e'); F(4, 14, 58, 2, '#b98450'); for (let i = 0; i < 4; i++) disc(x + (12 + i * 14) * sx, y + 26 * sy, 2.4, '#6b4423'); table(20, 44); table(48, 46); break;
      case 'counter': F(4, 4, 58, 9, '#6b4423'); for (let i = 0; i < 9; i++) F(7 + i * 6, 5, 4, 7, ['#e0564a', '#f0b23e', '#5aa0e0', '#7ac06a'][i % 4]); F(8, 24, 50, 9, '#8a5a2e'); F(8, 24, 50, 2, '#b98450'); F(14, 26, 6, 5, '#c9a53a'); F(40, 26, 10, 5, '#f4f1ea'); disc(x + 33 * sx, y + 18 * sy, 3, st.roof); break;
      case 'entry': F(24, 6, 18, 54, shadeHex(st.roof, -0.1)); F(26, 6, 14, 54, st.roof); disc(x + 9 * sx, y + 10 * sy, 4, '#3d8f33'); disc(x + 9 * sx, y + 12 * sy, 2.5, '#b0744a'); F(52, 6, 3, 14, '#6b4423'); F(49, 6, 9, 3, '#6b4423'); break;
      case 'stairs': for (let i = 0; i < 9; i++) F(18, 6 + i * 6, 30, 5, i % 2 ? '#b98450' : '#8a5a2e'); F(16, 5, 2, 56, '#5a3418'); F(48, 5, 2, 56, '#5a3418'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, y + 8 * sy); g.lineTo(cx - 5, y + 16 * sy); g.lineTo(cx + 5, y + 16 * sy); g.closePath(); g.fill(); break;
      case 'throne': F(26, 14, 14, 48, '#a8443c'); F(26, 14, 1, 48, '#e8c860'); F(39, 14, 1, 48, '#e8c860'); F(22, 4, 22, 5, '#8d9299'); F(27, 3, 12, 12, '#c9a53a'); F(29, 6, 8, 8, st.roof); for (const fx of [10, 52]) for (const fy of [20, 42]) { disc(x + fx * sx, y + fy * sy, 4, '#c3c6cc'); disc(x + fx * sx, y + fy * sy, 2.5, '#e4e6ea'); } break;
      case 'cell': F(6, 6, 20, 10, '#6b4423'); F(7, 7, 18, 8, '#b9b09a'); disc(x + 52 * sx, y + 12 * sy, 4, '#7a4a22'); g.fillStyle = '#3c3c44'; for (let i = x + 3; i < x + w - 2; i += 5) g.fillRect(i, Math.round(y + h * 0.72), 2, Math.round(h * 0.28)); g.fillRect(x, Math.round(y + h * 0.72), w, 2); break;
      case 'garden': mapDrawTree(g, Math.round(x + 16 * sx), Math.round(y + 26 * sy), 0.8, th.floor === 'tatami' ? 'sakura' : 'oak'); disc(x + 46 * sx, y + 22 * sy, 7 * Math.min(sx, sy), '#3f8fd8'); disc(x + 45 * sx, y + 21 * sy, 4 * Math.min(sx, sy), '#5aa8ea'); F(20, 46, 22, 5, '#8a5a2e'); break;
      case 'class': F(8, 4, 50, 4, '#2f4a3a'); F(10, 5, 46, 2, '#3f6a52'); F(27, 11, 12, 5, '#7a4a22'); for (let rr = 0; rr < 3; rr++) for (let cc = 0; cc < 4; cc++) { F(9 + cc * 13, 22 + rr * 13, 9, 5, '#c99a5a'); F(11 + cc * 13, 28 + rr * 13, 5, 3, '#5a6a8a'); } break;
      case 'tech': F(4, 4, 58, 8, '#2a3040'); for (let i = 0; i < 6; i++) F(7 + i * 9, 5, 6, 4, ['#49e0ff', '#7dffb0', '#ffb84a'][i % 3]); F(22, 28, 22, 14, '#3a4254'); F(24, 30, 18, 10, '#49e0ff'); F(26, 32, 14, 6, '#bff4ff');
        disc(x + 12 * sx, y + 50 * sy, 5 * Math.min(sx, sy), '#5a6478'); disc(x + 54 * sx, y + 50 * sy, 5 * Math.min(sx, sy), '#5a6478'); F(4, 22, 5, 30, '#2a3040'); F(5, 24, 3, 3, '#ff5a5a'); F(5, 30, 3, 3, '#7dffb0'); break;
      default: rug(shadeHex(st.roof, 0.25)); table(33, 34); F(6, 5, 16, 8, '#7a4a22'); disc(x + 56 * sx, y + 10 * sy, 4, '#3d8f33');
    }
    // walls, with the door at the bottom
    g.fillStyle = th.wallc || '#4a3422';
    g.fillRect(x - 2, y - 2, w + 4, 3); g.fillRect(x - 2, y - 2, 3, h + 4); g.fillRect(x + w - 1, y - 2, 3, h + 4); g.fillRect(x - 2, y + h - 1, w + 4, 3);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x - 2, y - 2, w + 4, 1);
    g.fillStyle = shadeHex(th.ground[1], 0.16); g.fillRect(cx - 5, y + h - 1, 10, 3); // doorway
    g.fillStyle = '#7a4a22'; g.fillRect(cx - 5, y + h + 1, 2, 1); g.fillRect(cx + 3, y + h + 1, 2, 1);
    return { x: cx, y: y + h + 2 };
  }

  // ---- 🎨 presets: the same places, another world. A preset sets the ground, the roads, the plants and how buildings look. ----
  const MAP_THEMES = {
    village: { name: '🌳 Grassy village', ground: ['#5aa63c', '#63b244', '#4f9835'], level: 'town', edge: 'ring', road: 'cobble', rw: 12, build: 'cottage', trees: ['oak'],
      eg: 'a small town with a town hall in the north, a plaza with a well in the middle, a market to the west, a blacksmith to the east, a training yard in the south',
      paint: 'fantasy village, green grass, cobblestone paths, cottage rooftops, trees' },
    city: { name: '🏙 Modern city', ground: ['#a9adb3', '#b3b7bd', '#9ea2a8'], level: 'town', edge: 'street', road: 'asphalt', rw: 16, build: 'modern', trees: ['street'],
      eg: 'a city block with an office tower in the north, a park in the middle, apartments to the west, a cafe and a garage to the east, a sports court in the south',
      paint: 'modern city, asphalt roads, crosswalks, flat rooftops, office buildings, parked cars, street trees' },
    shopping: { name: '🛍 Shopping district', ground: ['#dccfb6', '#e5d9c2', '#d0c3a8'], level: 'town', edge: 'street', road: 'paving', rw: 14, build: 'store', trees: ['planter'],
      eg: 'a shopping street with a department store in the north, a fountain plaza in the middle, a bakery and a clothes shop to the west, a cafe and a bookstore to the east',
      paint: 'shopping district, pedestrian street, storefronts with awnings, paved plaza, fountain, benches, planters' },
    beach: { name: '🏖 Beach', ground: ['#ecd9a0', '#f4e4b4', '#e0cb8c'], level: 'town', edge: 'sea', sea: true, road: 'boardwalk', rw: 12, build: 'hut', trees: ['palm'],
      eg: 'a beach with a surf shop in the north, a beach bar to the west, a lifeguard tower to the east, a volleyball yard and a bonfire plaza near the water',
      paint: 'tropical beach, sand, turquoise ocean, waves, palm trees, wooden huts, boardwalk, parasols' },
    japan: { name: '⛩ Japanese village', ground: ['#6aa64c', '#74b056', '#5f9842'], level: 'town', edge: 'ring', road: 'gravel', rw: 12, build: 'japanese', trees: ['sakura', 'pine', 'sakura'],
      eg: 'a japanese village with a shrine in the north, a courtyard with a well in the middle, a tea house to the west, a dojo yard to the east, a koi pond in the south',
      paint: 'traditional japanese village, tiled curved roofs, torii gate, cherry blossom trees, stone paths, koi pond, lanterns' },
  };
  Object.assign(MAP_THEMES, {
    r_green: { name: '🌍 Green lands', level: 'region', edge: 'none', ground: ['#62a844', '#6cb44e', '#58993c'], road: 'dirt', rw: 6, build: 'region', trees: ['oak', 'pine', 'oak'],
      eg: 'a green valley with a castle city in the north, a village in the middle, a dark forest to the west, mountains with a mine to the east and a lake in the south',
      paint: 'fantasy world map, green plains, forests, mountains, small towns, dirt roads, lake' },
    r_desert: { name: '🏜 Desert', level: 'region', edge: 'none', ground: ['#e3c98a', '#ecd59a', '#d6ba78'], road: 'dirt', rw: 6, build: 'region', trees: ['palm'],
      eg: 'a desert with a walled city in the north, an oasis town in the middle, ruins to the west, a mountain pass to the east and a nomad camp in the south',
      paint: 'fantasy world map, desert, sand dunes, oasis, walled city, ruins, caravan roads' },
    r_snow: { name: '❄ Snowlands', level: 'region', edge: 'none', snow: true, ground: ['#e6edf2', '#f5f9fb', '#d5e0e8'], road: 'dirt', rw: 6, build: 'region', trees: ['pine'],
      eg: 'a frozen land with a fortress in the north, a fishing village in the middle, a pine forest to the west, high mountains to the east and a frozen lake in the south',
      paint: 'fantasy world map, snow, frozen lake, pine forests, mountains, small villages' },
    in_wood: { name: '🏠 Wooden house', level: 'inside', edge: 'walls', floor: 'planks', wallc: '#4a3422', ground: ['#b98a55', '#c39661', '#a87a48'], road: 'carpet', rw: 8, build: 'inside', trees: ['oak'],
      eg: 'a house with an entrance hall in the south, a living room in the middle, a kitchen to the west, a bedroom to the east and a storage room in the north',
      paint: 'top-down house interior floor plan, wooden floors, rooms with furniture, walls' },
    in_stone: { name: '🏰 Stone hall', level: 'inside', edge: 'walls', floor: 'stone', wallc: '#33373f', ground: ['#868c94', '#929aa2', '#787e86'], road: 'carpet', rw: 8, build: 'inside', trees: ['oak'],
      eg: 'a castle with a throne room in the north, a great hall in the middle, an armory to the west, a library to the east and cells in the south',
      paint: 'top-down castle interior floor plan, stone floors, throne room, pillars, red carpets' },
    in_modern: { name: '🏢 Modern flat', level: 'inside', edge: 'walls', floor: 'tile', wallc: '#5a5f68', ground: ['#e4ded2', '#eee9de', '#d8d1c3'], road: 'carpet', rw: 8, build: 'inside', trees: ['street'],
      eg: 'an apartment with an entrance in the south, a living room in the middle, a kitchen to the west, a bedroom and a bathroom to the east',
      paint: 'top-down modern apartment floor plan, light floors, furniture, rooms' },
    in_japan: { name: '🎎 Tatami house', level: 'inside', edge: 'walls', floor: 'tatami', wallc: '#3f2c1e', ground: ['#c8bf88', '#d4cb96', '#b9b07a'], road: 'carpet', rw: 8, build: 'inside', trees: ['sakura'],
      eg: 'a japanese house with a genkan entrance in the south, a tea room in the middle, a kitchen to the west, a bedroom to the east and a garden in the north',
      paint: 'top-down traditional japanese house floor plan, tatami mats, sliding doors, garden' },
  });
  Object.assign(MAP_THEMES, {
    castle: { name: '🏰 Castle town', level: 'town', ground: ['#93a07a', '#9dab84', '#88956f'], edge: 'rampart', road: 'cobble', rw: 13, build: 'stone', deco: 'castle', trees: ['oak'],
      eg: 'a walled town with the castle keep in the north, a market square with a well in the middle, the barracks to the west, a cathedral to the east and the gatehouse inn in the south',
      paint: 'medieval walled city, stone houses, slate roofs, castle keep, town walls, towers, banners' },
    snow: { name: '❄ Snowy village', level: 'town', snowy: true, ground: ['#eef3f7', '#fafcfd', '#dde7ee'], edge: 'ring', road: 'snow', rw: 12, build: 'cottage', deco: 'snow', trees: ['snowpine'],
      eg: 'a snowed-in village with a longhouse in the north, a frozen pond in the middle, a trapper hut to the west, a smithy to the east and a tavern in the south',
      paint: 'snowy mountain village, snow-covered roofs, pine trees, frozen pond, icicles' },
    desert: { name: '🏜 Desert town', level: 'town', ground: ['#e6cf96', '#efdaa6', '#d9c084'], edge: 'sparse', road: 'sand', rw: 12, build: 'adobe', deco: 'desert', trees: ['palm', 'cactus', 'palm'],
      eg: 'an oasis town with a domed palace in the north, a bazaar in the middle, a caravanserai to the west, a temple to the east and a well with palms in the south',
      paint: 'desert oasis town, sandstone houses, flat roofs, domes, bazaar awnings, palm trees, sand' },
    harbor: { name: '⚓ Harbour town', level: 'town', sea: true, port: true, ground: ['#a8a394', '#b3ae9f', '#9b9687'], edge: 'sea', road: 'cobble', rw: 12, build: 'cottage', deco: 'harbor', trees: ['oak'],
      eg: 'a port with the harbour master in the north, a fish market in the middle, a shipwright to the west, a sailors tavern to the east and a lighthouse by the water',
      paint: 'harbour town, docks, piers, sailing ships, warehouses, crates and barrels, lighthouse, sea' },
    camp: { name: '🏕 Forest camp', level: 'town', dense: true, ground: ['#4f8a3a', '#599544', '#457c32'], edge: 'ring', road: 'dirt', rw: 9, build: 'tent', deco: 'camp', trees: ['pine', 'pine', 'oak'],
      eg: 'a hidden camp with the leader tent in the north, a camp fire in the middle, a training yard to the west, a supply tent to the east and a lookout tower in the south',
      paint: 'hidden forest camp, tents, camp fire, log piles, tall pine trees, dirt paths' },
    ruins: { name: '🏛 Ruins', level: 'town', ground: ['#7f9a5c', '#8aa567', '#738d52'], edge: 'sparse', road: 'rubble', rw: 11, build: 'ruin', deco: 'ruins', trees: ['dead', 'oak', 'dead'],
      eg: 'old ruins with a fallen temple in the north, a broken plaza in the middle, a collapsed tower to the west, a crypt to the east and a dried-up pond in the south',
      paint: 'ancient overgrown ruins, broken columns, crumbling walls, moss, rubble, dead trees' },
    farm: { name: '🌾 Farmland', level: 'town', ground: ['#8fc25a', '#9acd65', '#84b650'], edge: 'fence', road: 'dirt', rw: 10, build: 'barn', deco: 'farm', trees: ['oak'],
      eg: 'a farm with the big barn in the north, the farmhouse in the middle, wheat fields to the west, an orchard to the east and a pond with a mill in the south',
      paint: 'countryside farm, red barn, silo, crop fields, hay bales, wooden fences, scarecrow' },
    school: { name: '🏫 School', level: 'town', school: true, ground: ['#c5cbb6', '#cfd5c0', '#bac0ab'], edge: 'street', road: 'paving', rw: 13, build: 'modern', trees: ['street'],
      eg: 'a school campus with the main building in the north, a courtyard with a fountain in the middle, the gym to the west, the library to the east and the sports field in the south',
      paint: 'school campus, main building, courtyard, sports field, gym, paved paths, trees' },
    scifi: { name: '🚀 Sci-fi colony', level: 'town', ground: ['#3a4152', '#434b5e', '#323848'], edge: 'street', road: 'neon', rw: 13, build: 'scifi', deco: 'scifi', trees: ['street'],
      eg: 'a colony with the command dome in the north, a plaza with a fountain in the middle, the hangar to the west, the med bay to the east and a neon bar in the south',
      paint: 'futuristic sci-fi colony, metal habitat modules, glass domes, neon lights, antennas, dark metal ground' },
    r_dark: { name: '🌋 Dark lands', level: 'region', lava: true, edge: 'none', ground: ['#4a3f4a', '#554958', '#3f353f'], road: 'ash', rw: 6, build: 'region', trees: ['dead'],
      eg: 'cursed lands with the dark fortress in the north, a ruined town in the middle, a dead forest to the west, a volcano to the east and a bone camp in the south',
      paint: 'dark fantasy world map, volcanic wasteland, lava pools, dead trees, black rocks, dark fortress' },
    r_isles: { name: '🏝 Islands', level: 'region', isles: true, edge: 'none', ground: ['#2f8fc4', '#3a9bd0', '#2783b6'], road: 'sail', rw: 6, build: 'region', trees: ['palm'],
      eg: 'an island sea with the port capital in the north, a fishing village in the middle, a jungle island to the west, a volcano island to the east and a pirate camp in the south',
      paint: 'fantasy sea chart, blue ocean, tropical islands, sandy shores, ship routes, palm trees' },
    in_cave: { name: '🕳 Cave / dungeon', level: 'inside', dark: true, edge: 'walls', floor: 'rock', wallc: '#231d1a', ground: ['#5f5a55', '#6a655f', '#544f4a'], road: 'dirt', rw: 8, build: 'inside', trees: ['oak'],
      eg: 'a dungeon with the boss chamber in the north, a crossroads hall in the middle, a treasure vault to the west, prison cells to the east and the entrance in the south',
      paint: 'top-down dungeon map, dark cave rock, torches, chambers and corridors, treasure' },
    in_school: { name: '🏫 School building', level: 'inside', edge: 'walls', floor: 'tile', wallc: '#5f5648', ground: ['#d9c9a3', '#e3d4b0', '#cdbd96'], road: 'carpet', rw: 8, build: 'inside', trees: ['street'],
      eg: 'a school with the entrance hall in the south, a corridor in the middle, classrooms to the west and east, the library in the north and the cafeteria beside it',
      paint: 'top-down school floor plan, classrooms with desks, corridors, library, cafeteria' },
    in_scifi: { name: '🛸 Starship / station', level: 'inside', edge: 'walls', floor: 'metal', wallc: '#1d2230', ground: ['#4a5266', '#535c72', '#414859'], road: 'neon', rw: 8, build: 'inside', trees: ['street'],
      eg: 'a starship with the bridge in the north, a central corridor in the middle, the engine room to the west, the med bay to the east and the airlock in the south',
      paint: 'top-down spaceship deck plan, metal floors, control consoles, glowing screens, corridors' },
  });
  const MAP_LEVEL_THEME = { town: 'village', region: 'r_green', inside: 'in_wood' };
  const mapThemeOf = (key) => MAP_THEMES[key] || MAP_THEMES.village;
  // A quick guess at the look from the words of a description – used until (or when) the AI does not say which look fits.
  function mapThemeGuess(desc, level) {
    const t = String(desc || '').toLowerCase();
    const pick = (list) => { const hit = list.find(([, re]) => re.test(t)); return hit ? hit[0] : ''; };
    if (level === 'region') return pick([['r_isles', /island|archipelago|\bisles?\b|pirate|\bsea\b|ocean|atoll/], ['r_dark', /volcan|lava|cursed|dark lands?|wasteland|demon|undead|hell|blight|ash\b/],
      ['r_desert', /desert|dunes?\b|\bsand|oasis|savanna/], ['r_snow', /snow|\bice\b|frozen|tundra|glacier|winter|arctic/]]);
    if (level === 'inside') return pick([['in_scifi', /starship|spaceship|space station|\bship'?s? bridge|airlock|reactor|sci-?fi|cyber|android|colony|\blab\b|laboratory/],
      ['in_school', /school|classroom|academy|campus|dormitor|college|university/], ['in_cave', /\bcave|cavern|dungeon|\bmine\b|crypt|catacomb|lair|sewer|tomb/],
      ['in_japan', /japan|ninja|dojo|shrine|tatami|samurai|shinobi|ryokan/], ['in_modern', /modern|office|apartment|hospital|mall|\bshop|station|hotel/],
      ['in_stone', /castle|temple|tower|stone|fortress|cathedral|palace|keep\b/]]);
    return pick([['scifi', /sci-?fi|space|colony|cyber|futuristic|android|starport|neon|mech\b/], ['school', /school|campus|academy|college|university/],
      ['japan', /japan|ninja|samurai|shinobi|kunoichi|shrine|dojo|pagoda|torii|sakura|\bedo\b|hidden village|onsen/],
      ['snow', /snow|frozen|\bice\b|icy|winter|frost|glacier|tundra/], ['desert', /desert|oasis|dunes?\b|bazaar|sandstone|caravan/],
      ['harbor', /harbou?r|\bport\b|docks?\b|shipyard|wharf|pier\b|fishing (town|village)|pirate/], ['beach', /beach|island|seaside|tropical|\bsurf|lagoon|resort/],
      ['castle', /castle|fortress|citadel|walled|capital|kingdom|stronghold|\bkeep\b|royal|medieval city/], ['ruins', /ruin|abandoned|ancient|forgotten|graveyard|cemetery|overgrown/],
      ['camp', /\bcamp\b|hideout|bandit|encampment|tents?\b|outpost|nomad/], ['farm', /farm|ranch|countryside|orchard|vineyard|pasture|fields\b/],
      ['shopping', /\bmall\b|shopping|boutique|storefront|market street|arcade/], ['city', /\bcity\b|modern|skyscraper|office|apartment|subway|downtown|metropolis|suburb/]]);
  }
  // What the AI is offered to choose from: the looks of one level, each with a few words on what it shows.
  const mapLookChoices = (level) => Object.keys(MAP_THEMES).filter((k) => MAP_THEMES[k].level === level)
    .map((k) => k + ' = ' + MAP_THEMES[k].name.replace(/^\S+\s/, '') + ' (' + String(MAP_THEMES[k].paint || '').slice(0, 52).replace(/,[^,]*$/, '') + ')');

  function mapDrawTree(g, x, y, s, type) {
    s = s || 1;
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 1, y + 1, 7 * s, 3 * s, 0, 0, 7); g.fill();
    if (type === 'palm') {
      g.strokeStyle = '#8a6a3a'; g.lineWidth = Math.max(2, 2.4 * s); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3 * s, y - 8 * s, x + 1 * s, y - 15 * s); g.stroke();
      const tx = x + 1 * s, ty = y - 15 * s;
      for (const [dx, dy, c] of [[-9, 2, '#2f8a3a'], [9, 2, '#2f8a3a'], [-7, -5, '#3da548'], [7, -5, '#3da548'], [0, -8, '#55bf55'], [-3, 5, '#2a7a33'], [4, 5, '#2a7a33']]) {
        g.strokeStyle = c; g.lineWidth = Math.max(2, 2.6 * s); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 0.5 * s, ty + (dy - 4) * 0.6 * s, tx + dx * s, ty + dy * s); g.stroke();
      }
      g.fillStyle = '#6b4a22'; g.beginPath(); g.arc(tx, ty + 1, 1.6 * s, 0, 7); g.fill();
      return;
    }
    if (type === 'pine') {
      g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(x - 1 * s), Math.round(y - 4 * s), Math.round(2 * s), Math.round(5 * s));
      for (const [k, c] of [[0, '#1f5a2c'], [1, '#27703a'], [2, '#318646']]) { const yy = y - (4 + k * 5) * s, w = (8 - k * 2) * s;
        g.fillStyle = c; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - 8 * s); g.lineTo(x + w, yy); g.closePath(); g.fill(); }
      return;
    }
    if (type === 'snowpine') {
      g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(x - 1 * s), Math.round(y - 4 * s), Math.round(2 * s), Math.round(5 * s));
      for (const [k, c] of [[0, '#1f5a3c'], [1, '#27704a'], [2, '#318656']]) { const yy = y - (4 + k * 5) * s, w = (8 - k * 2) * s;
        g.fillStyle = c; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - 8 * s); g.lineTo(x + w, yy); g.closePath(); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x - w * 0.55, yy - 3.2 * s); g.lineTo(x, yy - 8 * s); g.lineTo(x + w * 0.55, yy - 3.2 * s); g.closePath(); g.fill(); }
      return;
    }
    if (type === 'dead') {
      g.strokeStyle = '#4a3a30'; g.lineWidth = Math.max(1.5, 2 * s); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 12 * s); g.stroke();
      g.lineWidth = 1; for (const [dx, dy, by] of [[-6, -5, -7], [6, -6, -9], [-4, -4, -11], [5, -3, -12]]) { g.beginPath(); g.moveTo(x, y + by * s); g.lineTo(x + dx * s, y + (by + dy) * s); g.stroke(); }
      return;
    }
    if (type === 'cactus') {
      g.fillStyle = '#3f8a4a'; g.fillRect(Math.round(x - 1.5 * s), Math.round(y - 12 * s), Math.round(3 * s), Math.round(13 * s));
      g.fillRect(Math.round(x - 5 * s), Math.round(y - 8 * s), Math.round(4 * s), Math.round(2 * s)); g.fillRect(Math.round(x - 5 * s), Math.round(y - 11 * s), Math.round(2 * s), Math.round(4 * s));
      g.fillRect(Math.round(x + 1 * s), Math.round(y - 6 * s), Math.round(4 * s), Math.round(2 * s)); g.fillRect(Math.round(x + 3.5 * s), Math.round(y - 10 * s), Math.round(2 * s), Math.round(5 * s));
      g.fillStyle = '#5fb46a'; g.fillRect(Math.round(x - 1.5 * s), Math.round(y - 12 * s), 1, Math.round(13 * s));
      return;
    }
    if (type === 'street' || type === 'planter') {
      g.fillStyle = type === 'planter' ? '#b0744a' : '#6f757c'; g.fillRect(Math.round(x - 4 * s), Math.round(y - 3 * s), Math.round(8 * s), Math.round(5 * s));
      g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(x - 1), Math.round(y - 8 * s), 2, Math.round(6 * s));
      g.fillStyle = '#2f7a34'; g.beginPath(); g.arc(x, y - 11 * s, 6 * s, 0, 7); g.fill();
      g.fillStyle = '#49a04a'; g.beginPath(); g.arc(x - 1 * s, y - 12 * s, 4 * s, 0, 7); g.fill();
      return;
    }
    const sak = type === 'sakura';
    g.fillStyle = sak ? '#5a3a2a' : '#6b4423'; g.fillRect(Math.round(x - 1.5 * s), Math.round(y - 5 * s), Math.round(3 * s), Math.round(6 * s));
    g.fillStyle = sak ? '#d9789c' : '#2c6e27'; g.beginPath(); g.arc(x, y - 11 * s, 8 * s, 0, 7); g.fill();
    g.fillStyle = sak ? '#f0a3bf' : '#3d8f33'; g.beginPath(); g.arc(x - 1 * s, y - 12.5 * s, 6 * s, 0, 7); g.fill();
    g.fillStyle = sak ? '#ffd3e2' : '#5ab446'; g.beginPath(); g.arc(x - 2.5 * s, y - 14 * s, 3 * s, 0, 7); g.fill();
  }
  function mapDrawBush(g, x, y) {
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y + 2, 5, 2, 0, 0, 7); g.fill();
    g.fillStyle = '#2f7a2a'; g.beginPath(); g.arc(x, y - 2, 5, 0, 7); g.fill();
    g.fillStyle = '#4da53e'; g.beginPath(); g.arc(x - 1, y - 3, 3, 0, 7); g.fill();
  }
  function mapCobble(g, x, y, w, h, rnd, light) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    g.fillStyle = light ? '#b8b8b8' : '#9c9c9c'; g.fillRect(x, y, w, h);
    const n = Math.round((w * h) / 22);
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.5 ? (light ? '#a6a6a6' : '#8a8a8a') : (light ? '#c9c9c9' : '#adadad');
      g.fillRect(x + Math.floor(rnd() * Math.max(1, w - 2)), y + Math.floor(rnd() * Math.max(1, h - 1)), 3, 2);
    }
  }
  // A stretch of road in the preset's material.
  function mapRoad(g, r, rnd, kind) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const along = w >= h; // runs left-right
    if (kind === 'asphalt') {
      g.fillStyle = '#4b4e56'; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 60; i++) { g.fillStyle = rnd() < 0.5 ? '#555962' : '#42454c'; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1); }
      g.fillStyle = '#e9e4c8';
      if (along) for (let i = x + 4; i < x + w - 6; i += 12) g.fillRect(i, y + Math.floor(h / 2), 6, 1);
      else for (let j = y + 4; j < y + h - 6; j += 12) g.fillRect(x + Math.floor(w / 2), j, 1, 6);
    } else if (kind === 'paving') {
      g.fillStyle = '#c98a66'; g.fillRect(x, y, w, h);
      g.fillStyle = '#b3744f';
      for (let j = y; j < y + h; j += 4) g.fillRect(x, j, w, 1);
      for (let j = y, k = 0; j < y + h; j += 4, k++) for (let i = x + (k % 2 ? 4 : 0); i < x + w; i += 8) g.fillRect(i, j, 1, 4);
    } else if (kind === 'boardwalk') {
      g.fillStyle = '#c29a62'; g.fillRect(x, y, w, h);
      g.fillStyle = '#9c7743';
      if (along) for (let i = x + 3; i < x + w; i += 4) g.fillRect(i, y, 1, h); else for (let j = y + 3; j < y + h; j += 4) g.fillRect(x, j, w, 1);
      g.fillStyle = '#dcb984'; if (along) g.fillRect(x, y, w, 1); else g.fillRect(x, y, 1, h);
    } else if (kind === 'gravel') {
      g.fillStyle = '#d3ccba'; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 16; i++) { g.fillStyle = rnd() < 0.5 ? '#bfb8a4' : '#e3dccb'; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 1, 1); }
      g.fillStyle = '#9a9488';
      if (along) for (let i = x + 5; i < x + w - 5; i += 11) g.fillRect(i, y + Math.floor(h / 2) - 2, 6, 4);
      else for (let j = y + 5; j < y + h - 5; j += 11) g.fillRect(x + Math.floor(w / 2) - 2, j, 4, 6);
    } else if (kind === 'dirt') {
      g.fillStyle = '#c9a66b'; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = rnd() < 0.5 ? '#b8935a' : '#d9b87e'; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1); }
    } else if (kind === 'snow' || kind === 'sand' || kind === 'ash') {
      const c = kind === 'snow' ? ['#d3e0ea', '#c0d0dc', '#e8f0f6'] : kind === 'sand' ? ['#d9bd84', '#c9aa6e', '#e8d09c'] : ['#6b5f5e', '#5c5150', '#7c706e'];
      g.fillStyle = c[0]; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = rnd() < 0.5 ? c[1] : c[2]; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1); }
    } else if (kind === 'rubble') {
      mapCobble(g, x, y, w, h, rnd, false);
      for (let i = 0; i < (w * h) / 55; i++) { g.fillStyle = rnd() < 0.6 ? '#7f9a5c' : '#738d52'; g.fillRect(x + Math.floor(rnd() * Math.max(1, w - 3)), y + Math.floor(rnd() * Math.max(1, h - 2)), 3 + Math.floor(rnd() * 3), 2); } // grass through the stones
    } else if (kind === 'neon') {
      g.fillStyle = '#262b38'; g.fillRect(x, y, w, h);
      g.fillStyle = '#313849'; if (along) for (let i = x + 5; i < x + w; i += 10) g.fillRect(i, y, 1, h); else for (let j = y + 5; j < y + h; j += 10) g.fillRect(x, j, w, 1);
      g.fillStyle = '#49e0ff'; if (along) for (let i = x + 3; i < x + w - 5; i += 11) g.fillRect(i, y + Math.floor(h / 2), 6, 1); else for (let j = y + 3; j < y + h - 5; j += 11) g.fillRect(x + Math.floor(w / 2), j, 1, 6);
    } else if (kind === 'sail') { // a ship route: a dotted line over the water
      g.fillStyle = 'rgba(255,255,255,.8)'; if (along) for (let i = x + 2; i < x + w - 3; i += 8) g.fillRect(i, y + Math.floor(h / 2), 4, 1); else for (let j = y + 2; j < y + h - 3; j += 8) g.fillRect(x + Math.floor(w / 2), j, 1, 4);
    } else if (kind === 'carpet') {
      g.fillStyle = '#a8443c'; g.fillRect(x, y, w, h);
      g.fillStyle = '#e8c860'; if (along) { g.fillRect(x, y + 1, w, 1); g.fillRect(x, y + h - 2, w, 1); } else { g.fillRect(x + 1, y, 1, h); g.fillRect(x + w - 2, y, 1, h); }
    } else mapCobble(g, x, y, w, h, rnd, false);
  }
  const MAP_ROAD_EDGE = { snow: '#b3c5d3', sand: '#b89a62', ash: '#463c3c', rubble: '#6f7a5c', neon: '#49c6d8', sail: 'rgba(0,0,0,0)', cobble: '#6f7a5c', asphalt: '#d9dbdf', paving: '#8f5f42', boardwalk: '#8a6a3c', gravel: '#8f8a78', dirt: '#a8854f', carpet: '#6b2a24' };
  function mapSand(g, x, y, w, h, rnd) {
    g.fillStyle = '#c9b46a'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = '#e8d690'; g.fillRect(x, y, w, h);
    for (let i = 0; i < (w * h) / 40; i++) { g.fillStyle = rnd() < 0.5 ? '#dcc77c' : '#f2e3a6'; g.fillRect(x + Math.floor(rnd() * (w - 1)), y + Math.floor(rnd() * (h - 1)), 2, 1); }
  }
  function mapFence(g, x, y, w, h, gapX) {
    g.fillStyle = '#8a5a2e';
    for (let i = x; i <= x + w; i += 5) { if (gapX !== undefined && Math.abs(i - gapX) < 8) continue; g.fillRect(i, y - 3, 2, 5); g.fillRect(i, y + h - 2, 2, 5); }
    for (let j = y; j <= y + h; j += 5) { g.fillRect(x - 1, j - 2, 2, 5); g.fillRect(x + w, j - 2, 2, 5); }
    g.fillStyle = '#a9713c';
    g.fillRect(x, y - 1, w, 1); g.fillRect(x, y + h, w, 1); g.fillRect(x, y - 1, 1, h + 1); g.fillRect(x + w, y - 1, 1, h + 1);
    if (gapX !== undefined) { g.fillStyle = '#e8d690'; g.fillRect(gapX - 7, y + h - 2, 14, 5); }
  }
  // A building seen a little from the front, as tile maps show them: roof above, wall with windows and a door below.
  function mapDrawBuilding(g, r, st, rnd) {
    const kind = st.kind;
    const big = kind === 'hall';
    const bw = Math.round(r.w - 4), bh = Math.round(r.h * (big ? 0.82 : 0.7));
    const bx = Math.round(r.x + 2), by = Math.round(r.y + r.h - bh - r.h * 0.08);
    const roofH = Math.round(bh * (big ? 0.5 : 0.56)), wallH = bh - roofH;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    // roof
    g.fillStyle = st.roof; g.fillRect(bx, by, bw, roofH);
    g.fillStyle = shadeHex(st.roof, -0.22);
    for (let yy = by + 3; yy < by + roofH; yy += 4) g.fillRect(bx, yy, bw, 1);
    for (let yy = by, k = 0; yy < by + roofH; yy += 4, k++) for (let xx = bx + (k % 2 ? 3 : 0); xx < bx + bw; xx += 6) g.fillRect(xx, yy, 1, 3);
    g.fillStyle = shadeHex(st.roof, 0.3); g.fillRect(bx, by, bw, 1);
    g.fillStyle = shadeHex(st.roof, -0.45); g.fillRect(bx, by + roofH - 1, bw, 1);
    // wall
    const [wc, wd] = MAP_WALLS[st.wall] || MAP_WALLS.plaster;
    const wy = by + roofH;
    g.fillStyle = wc; g.fillRect(bx, wy, bw, wallH);
    g.fillStyle = wd;
    if (st.wall === 'wood') for (let xx = bx + 4; xx < bx + bw; xx += 5) g.fillRect(xx, wy, 1, wallH);
    else if (st.wall !== 'plaster') {
      for (let yy = wy + 3; yy < wy + wallH; yy += 4) g.fillRect(bx, yy, bw, 1);
      for (let yy = wy, k = 0; yy < wy + wallH; yy += 4, k++) for (let xx = bx + (k % 2 ? 4 : 0); xx < bx + bw; xx += 8) g.fillRect(xx, yy, 1, 3);
    } else g.fillRect(bx, wy + wallH - 2, bw, 2);
    // door and windows
    const cx = Math.round(bx + bw / 2);
    const dh = Math.min(12, wallH - 2), dw = big ? 10 : 8;
    g.fillStyle = '#5a3418'; g.fillRect(cx - dw / 2, wy + wallH - dh, dw, dh);
    g.fillStyle = '#7a4a22'; g.fillRect(cx - dw / 2 + 1, wy + wallH - dh + 1, dw - 2, dh - 1);
    g.fillStyle = '#e8c860'; g.fillRect(cx + dw / 2 - 3, wy + wallH - Math.round(dh / 2), 1, 1);
    const win = (wx) => {
      const s = Math.min(8, wallH - 6), y0 = wy + Math.max(2, Math.round((wallH - s) / 2) - 1);
      g.fillStyle = '#5a3418'; g.fillRect(wx - s / 2 - 1, y0 - 1, s + 2, s + 2);
      g.fillStyle = '#f3d98a'; g.fillRect(wx - s / 2, y0, s, s);
      g.fillStyle = '#5a3418'; g.fillRect(wx - 0.5, y0, 1, s); g.fillRect(wx - s / 2, y0 + s / 2 - 0.5, s, 1);
      if (big) { g.fillStyle = '#5a3418'; g.fillRect(wx - s / 2 - 1, y0 - 2, s + 2, 1); }
    };
    if (bw > 44) { win(Math.round(bx + bw * 0.22)); win(Math.round(bx + bw * 0.78)); } else if (bw > 30) win(Math.round(bx + bw * 0.24));
    if (big && bw > 70) { win(Math.round(bx + bw * 0.38)); win(Math.round(bx + bw * 0.62)); }
    // what kind of house it is
    if (kind === 'smith') { g.fillStyle = '#3c3c44'; g.fillRect(cx + dw / 2 + 4, wy + 2, 10, 6); g.fillStyle = '#c8c8d0'; g.fillRect(cx + dw / 2 + 6, wy + 4, 6, 1); g.fillRect(cx + dw / 2 + 8, wy + 5, 2, 2);
      g.fillStyle = '#4a4a4a'; g.fillRect(bx + bw - 9, by - 5, 6, 7); g.fillStyle = 'rgba(230,230,230,.7)'; g.fillRect(bx + bw - 8, by - 9, 3, 3); g.fillRect(bx + bw - 6, by - 13, 3, 3); }
    if (kind === 'tavern') { g.fillStyle = '#5a3418'; g.fillRect(cx - dw / 2 - 12, wy + 1, 9, 8); g.fillStyle = '#f0c040'; g.fillRect(cx - dw / 2 - 10, wy + 3, 5, 4); g.fillStyle = '#fff'; g.fillRect(cx - dw / 2 - 10, wy + 3, 5, 1); }
    if (kind === 'shop') { for (let xx = cx - 10, k = 0; xx < cx + 10; xx += 4, k++) { g.fillStyle = k % 2 ? '#ffffff' : '#d04a4a'; g.fillRect(xx, wy + wallH - dh - 4, 4, 4); } }
    if (big) { g.fillStyle = '#8d9299'; for (let xx = bx; xx < bx + bw; xx += 6) g.fillRect(xx, by - 3, 3, 3);
      g.fillStyle = '#5a3418'; g.fillRect(cx, by - 12, 1, 10); g.fillStyle = '#d04a4a'; g.fillRect(cx + 1, by - 12, 6, 4); }
    g.strokeStyle = 'rgba(30,20,10,.75)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // 🏙 flat roof, rows of glass
  function mapDrawModern(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 6), bh = Math.round(r.h * (big ? 0.88 : 0.74));
    const bx = Math.round(r.x + 3), by = Math.round(r.y + r.h - bh - r.h * 0.06);
    const roofH = Math.round(bh * (big ? 0.3 : 0.4)), wy = by + roofH, wallH = bh - roofH;
    const cx = Math.round(bx + bw / 2);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(bx + 4, by + bh - 1, bw, 5);
    g.fillStyle = '#c9ccd2'; g.fillRect(bx, by, bw, roofH); // roof slab
    g.fillStyle = '#e4e6ea'; g.fillRect(bx + 2, by + 2, bw - 4, roofH - 4);
    g.fillStyle = '#9da1a8'; g.fillRect(bx + 5, by + 4, 8, 6); g.fillRect(bx + bw - 14, by + roofH - 10, 9, 5); // roof units
    g.fillStyle = '#7fb6d9'; g.fillRect(cx - 5, by + 4, 10, Math.max(3, roofH - 10)); // skylight
    g.fillStyle = st.roof; g.fillRect(bx, wy - 2, bw, 3); // coloured band
    g.fillStyle = st.wall === 'brick' ? '#a8573f' : '#eef0f3'; g.fillRect(bx, wy + 1, bw, wallH - 1);
    const rows = Math.max(1, Math.floor((wallH - 12) / 9));
    for (let k = 0; k < rows; k++) for (let xx = bx + 4; xx + 7 <= bx + bw - 3; xx += 10) {
      g.fillStyle = rnd() < 0.25 ? '#ffe9a0' : '#6aa7d6'; g.fillRect(xx, wy + 4 + k * 9, 7, 6); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(xx, wy + 4 + k * 9, 7, 1);
    }
    const dw = big ? 14 : 10, dh = 10;
    g.fillStyle = '#2f3a4a'; g.fillRect(cx - dw / 2 - 1, wy + wallH - dh - 1, dw + 2, dh + 1);
    g.fillStyle = '#9fd0ee'; g.fillRect(cx - dw / 2, wy + wallH - dh, dw / 2 - 1, dh); g.fillRect(cx + 1, wy + wallH - dh, dw / 2 - 1, dh);
    if (st.kind === 'smith') { g.fillStyle = '#6f757c'; g.fillRect(bx + 4, wy + wallH - 12, 16, 12); g.fillStyle = '#8d939a'; for (let j = wy + wallH - 11; j < wy + wallH; j += 3) g.fillRect(bx + 4, j, 16, 1); }
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#1d2230'; g.fillRect(cx - 14, wy + 2, 28, 7); g.fillStyle = st.kind === 'tavern' ? '#ff6ad5' : '#ffe36e'; g.fillRect(cx - 12, wy + 4, 24, 3); }
    g.strokeStyle = 'rgba(20,24,34,.8)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // 🛍 a shop front: big window, striped awning, sign on the roof edge
  function mapDrawStore(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 4), bh = Math.round(r.h * (big ? 0.84 : 0.72));
    const bx = Math.round(r.x + 2), by = Math.round(r.y + r.h - bh - r.h * 0.07);
    const roofH = Math.round(bh * 0.38), wy = by + roofH, wallH = bh - roofH;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    g.fillStyle = '#d8d2c6'; g.fillRect(bx, by, bw, roofH); g.fillStyle = '#ebe6dc'; g.fillRect(bx + 2, by + 2, bw - 4, roofH - 5);
    g.fillStyle = shadeHex(st.roof, -0.35); g.fillRect(bx + 3, by + roofH - 9, bw - 6, 8); // sign board
    g.fillStyle = '#fff6d8'; g.fillRect(bx + 7, by + roofH - 6, Math.max(6, bw - 14), 2);
    g.fillStyle = st.wall === 'brick' ? '#b5654a' : '#f3ead9'; g.fillRect(bx, wy, bw, wallH);
    const aw = 6; // awning
    for (let xx = bx - 1, k = 0; xx < bx + bw + 1; xx += 4, k++) { g.fillStyle = k % 2 ? '#ffffff' : st.roof; g.fillRect(xx, wy, Math.min(4, bx + bw + 1 - xx), aw); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx, wy + aw, bw, 1);
    const dh = Math.max(8, wallH - aw - 2), top = wy + wallH - dh;
    g.fillStyle = '#4a3a2a'; g.fillRect(bx + 3, top, bw - 6, dh);
    g.fillStyle = '#a8d8f0'; g.fillRect(bx + 4, top + 1, Math.round((bw - 8) * 0.55), dh - 3); // display window
    const goods = ['#e0564a', '#f0b23e', '#5aa0e0', '#7ac06a'];
    for (let k = 0; k < 4; k++) { g.fillStyle = goods[Math.floor(rnd() * 4)]; g.fillRect(bx + 6 + k * 6, top + dh - 7, 4, 4); }
    const dx = bx + 5 + Math.round((bw - 8) * 0.55) + 2, dw = Math.max(6, bx + bw - 4 - dx);
    g.fillStyle = '#7a5232'; g.fillRect(dx, top + 1, dw, dh - 1); g.fillStyle = '#c8e6f5'; g.fillRect(dx + 1, top + 2, dw - 2, Math.round(dh / 2));
    if (big) { g.fillStyle = '#d8d2c6'; g.fillRect(bx + 6, by - 8, bw - 12, 8); for (let xx = bx + 9; xx + 5 < bx + bw - 8; xx += 9) { g.fillStyle = '#6aa7d6'; g.fillRect(xx, by - 6, 6, 4); } }
    g.strokeStyle = 'rgba(40,30,20,.75)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: Math.round(dx + dw / 2), y: by + bh };
  }
  // 🏖 a hut on short stilts with a thatched roof
  function mapDrawHut(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w * (big ? 0.92 : 0.8)), bh = Math.round(r.h * 0.66);
    const bx = Math.round(r.x + (r.w - bw) / 2), by = Math.round(r.y + r.h - bh - r.h * 0.1);
    const roofH = Math.round(bh * 0.55), wy = by + roofH, wallH = bh - roofH;
    const cx = Math.round(bx + bw / 2);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(bx + 3, by + bh + 2, bw, 3);
    g.fillStyle = '#7a5a34'; for (const px of [bx + 3, bx + bw - 5, cx - 1]) g.fillRect(px, wy + wallH - 1, 2, 5); // stilts
    g.fillStyle = st.wall === 'plaster' ? '#f4efe2' : '#c79a62'; g.fillRect(bx + 3, wy, bw - 6, wallH);
    g.fillStyle = 'rgba(120,90,50,.45)'; for (let xx = bx + 7; xx < bx + bw - 4; xx += 5) g.fillRect(xx, wy, 1, wallH);
    g.fillStyle = '#3a2a1a'; g.fillRect(cx - 4, wy + wallH - Math.min(11, wallH - 1), 8, Math.min(11, wallH - 1));
    g.fillStyle = '#6fc3e6'; if (bw > 40) { g.fillRect(bx + 8, wy + 3, 7, 6); g.fillRect(bx + bw - 15, wy + 3, 7, 6); }
    g.fillStyle = st.roof; g.beginPath(); g.moveTo(bx - 3, wy + 2); g.lineTo(bx + bw * 0.22, by); g.lineTo(bx + bw * 0.78, by); g.lineTo(bx + bw + 3, wy + 2); g.closePath(); g.fill();
    g.strokeStyle = shadeHex(st.roof, -0.3); g.lineWidth = 1;
    for (let xx = bx; xx < bx + bw; xx += 4) { g.beginPath(); g.moveTo(xx + 0.5, wy + 2); g.lineTo(cx + (xx - cx) * 0.56, by + 1); g.stroke(); }
    g.fillStyle = shadeHex(st.roof, -0.45); g.fillRect(bx - 3, wy + 1, bw + 6, 2);
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#e0564a'; g.fillRect(bx + bw - 12, wy + 2, 9, 6); g.fillStyle = '#fff'; g.fillRect(bx + bw - 10, wy + 4, 5, 2); }
    if (st.kind === 'smith' || st.kind === 'shop') { g.fillStyle = '#4aa3d8'; g.fillRect(bx - 4, wy + wallH - 12, 3, 13); g.fillStyle = '#f0b23e'; g.fillRect(bx - 8, wy + wallH - 14, 3, 15); } // surf boards
    return { x: cx, y: by + bh + 3 };
  }
  // ⛩ wide tiled roof with turned-up corners, white walls in a dark timber frame
  function mapDrawJapanese(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 12), bh = Math.round(r.h * (big ? 0.8 : 0.68));
    const bx = Math.round(r.x + 6), by = Math.round(r.y + r.h - bh - r.h * 0.09);
    const roofH = Math.round(bh * 0.52), wy = by + roofH, wallH = bh - roofH;
    const cx = Math.round(bx + bw / 2);
    const roof = (x0, y0, w, h, over) => {
      g.fillStyle = st.roof; g.beginPath(); g.moveTo(x0 - over, y0 + h); g.quadraticCurveTo(x0 + w * 0.12, y0 + h * 0.55, x0 + w * 0.26, y0);
      g.lineTo(x0 + w * 0.74, y0); g.quadraticCurveTo(x0 + w * 0.88, y0 + h * 0.55, x0 + w + over, y0 + h); g.closePath(); g.fill();
      g.fillStyle = shadeHex(st.roof, -0.3); for (let yy = y0 + 3; yy < y0 + h; yy += 3) { const k = (yy - y0) / h; g.fillRect(Math.round(x0 + w * 0.26 * (1 - k) - over * k), yy, Math.round(w * (0.48 + 0.52 * k) + 2 * over * k), 1); }
      g.fillStyle = shadeHex(st.roof, 0.35); g.fillRect(Math.round(x0 + w * 0.24), y0 - 1, Math.round(w * 0.52), 2); // ridge
      g.fillStyle = shadeHex(st.roof, -0.5); g.fillRect(x0 - over, y0 + h - 1, w + 2 * over, 2);
      g.fillStyle = st.roof; g.fillRect(x0 - over - 2, y0 + h - 3, 3, 2); g.fillRect(x0 + w + over - 1, y0 + h - 3, 3, 2); // turned-up tips
    };
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    g.fillStyle = '#6a5a48'; g.fillRect(bx - 2, wy + wallH - 3, bw + 4, 3); // stone base
    g.fillStyle = big ? '#b83a2e' : '#f1ebdd'; g.fillRect(bx, wy, bw, wallH - 3);
    g.fillStyle = big ? '#7d241c' : '#3f2c1e'; g.fillRect(bx, wy, bw, 1);
    for (let xx = bx; xx <= bx + bw - 1; xx += Math.max(8, Math.round(bw / 5))) g.fillRect(xx, wy, 2, wallH - 3);
    g.fillRect(bx + bw - 2, wy, 2, wallH - 3);
    const dh = Math.max(6, wallH - 5);
    g.fillStyle = '#fbf6ea'; g.fillRect(cx - 7, wy + wallH - 3 - dh, 14, dh); // sliding paper door
    g.fillStyle = '#3f2c1e'; g.fillRect(cx - 0.5, wy + wallH - 3 - dh, 1, dh); g.fillRect(cx - 7, wy + wallH - 3 - Math.round(dh / 2), 14, 1); g.fillRect(cx - 4, wy + wallH - 3 - dh, 1, dh); g.fillRect(cx + 3, wy + wallH - 3 - dh, 1, dh);
    if (big) { roof(bx + Math.round(bw * 0.16), by - Math.round(roofH * 0.55), Math.round(bw * 0.68), Math.round(roofH * 0.6), 4); g.fillStyle = '#b83a2e'; g.fillRect(bx + Math.round(bw * 0.24), by - 2, Math.round(bw * 0.52), 4); }
    roof(bx, by, bw, roofH, 6);
    if (big && /shrine|temple|torii|jinja/i.test(st.text || '')) { // a red gate before a shrine
      const ty = by + bh + 2; g.fillStyle = '#c8362a'; g.fillRect(cx - 10, ty - 12, 2, 13); g.fillRect(cx + 8, ty - 12, 2, 13); g.fillRect(cx - 13, ty - 14, 26, 2); g.fillRect(cx - 10, ty - 9, 20, 2);
    }
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#2f4a7a'; g.fillRect(cx - 9, wy + 1, 18, 5); g.fillStyle = '#fff'; g.fillRect(cx - 6, wy + 3, 3, 1); g.fillRect(cx - 1, wy + 3, 3, 1); g.fillRect(cx + 4, wy + 3, 3, 1);
      g.fillStyle = '#d8442e'; g.beginPath(); g.arc(bx + bw - 3, wy + 6, 3, 0, 7); g.fill(); }
    return { x: cx, y: by + bh };
  }
  // Draws one place inside its square and returns where its road starts (null = no road goes there).
  const mapUrban = (th) => th.build === 'modern' || th.build === 'store' || th.build === 'scifi';
  // 🏰 stone houses with slate roofs; the hall is a keep with two towers and a gate
  function mapDrawStone(g, r, st, rnd) {
    if (st.kind !== 'hall') return mapDrawBuilding(g, r, Object.assign({}, st, { wall: st.wall === 'wood' || st.wall === 'brick' ? st.wall : 'stone' }), rnd);
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h), cx = x + Math.round(w / 2);
    const top = y + Math.round(h * 0.26), bot = y + Math.round(h * 0.92), kw = Math.round(w * 0.6), kx = cx - Math.round(kw / 2), lift = Math.round(h * 0.13);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 6, bot - 1, w - 8, 5);
    const block = (bx, by, bw, bh) => {
      g.fillStyle = '#b9bcc2'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = '#9a9da4'; for (let yy = by + 3; yy < by + bh; yy += 4) g.fillRect(bx, yy, bw, 1);
      for (let yy = by, k = 0; yy < by + bh; yy += 4, k++) for (let xx = bx + (k % 2 ? 4 : 0); xx < bx + bw; xx += 8) g.fillRect(xx, yy, 1, 3);
      g.fillStyle = '#c9ccd2'; for (let xx = bx; xx < bx + bw - 2; xx += 6) g.fillRect(xx, by - 3, 3, 3); // battlements
      g.strokeStyle = 'rgba(30,30,40,.7)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    };
    block(kx, top, kw, bot - top);
    const tw = Math.max(10, Math.round(w * 0.2));
    for (const tx of [x + 3, x + w - 3 - tw]) {
      block(tx, top - lift, tw, bot - top + lift);
      g.fillStyle = st.roof; g.beginPath(); g.moveTo(tx - 2, top - lift - 3); g.lineTo(tx + tw / 2, y + 1); g.lineTo(tx + tw + 2, top - lift - 3); g.closePath(); g.fill();
      g.fillStyle = '#2a2f3a'; g.fillRect(tx + Math.round(tw / 2) - 1, top + 4, 2, 6);
    }
    g.fillStyle = '#3a2a1a'; g.fillRect(cx - 6, bot - 13, 12, 13); g.beginPath(); g.arc(cx, bot - 13, 6, Math.PI, 0); g.fill();
    g.fillStyle = '#6b4423'; g.fillRect(cx - 5, bot - 13, 4, 13); g.fillRect(cx + 1, bot - 13, 4, 13);
    g.fillStyle = '#f3d98a'; for (const dx of [-0.2, 0.2]) g.fillRect(cx + Math.round(kw * dx) - 2, top + 7, 4, 7);
    g.fillStyle = '#6f7780'; g.fillRect(cx, top - 15, 1, 13); g.fillStyle = st.roof; g.fillRect(cx + 1, top - 15, 8, 5);
    return { x: cx, y: bot };
  }
  // ❄ snow lying on a roof drawn by mapDrawBuilding (same measures), with icicles on the eave
  function mapSnowCap(g, r, st) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 4), bh = Math.round(r.h * (big ? 0.82 : 0.7)), bx = Math.round(r.x + 2), by = Math.round(r.y + r.h - bh - r.h * 0.08), roofH = Math.round(bh * (big ? 0.5 : 0.56));
    const sh = Math.round(roofH * 0.45);
    g.fillStyle = '#ffffff'; g.fillRect(bx - 1, by - 2, bw + 2, sh);
    for (let xx = bx - 1; xx < bx + bw; xx += 5) g.fillRect(xx, by - 2 + sh, 3, 1 + ((xx * 7) % 3));
    g.fillStyle = '#d5e2ec'; g.fillRect(bx + 2, by - 2 + sh - 2, bw - 6, 1);
    g.fillStyle = '#eef6fb'; for (let xx = bx + 2; xx < bx + bw - 2; xx += 7) g.fillRect(xx, by + roofH, 1, 2 + ((xx * 3) % 3));
  }
  // 🏜 sandstone houses with flat roofs; the hall has a dome
  function mapDrawAdobe(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 6), bh = Math.round(r.h * (big ? 0.6 : 0.5)), bx = Math.round(r.x + 3), by = Math.round(r.y + r.h - bh - r.h * 0.08), cx = Math.round(bx + bw / 2);
    const wall = '#e2c08a', dark = '#c9a56e', light = '#f2dbac';
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(bx + 4, by + bh - 1, bw, 4);
    if (big) { const dr = Math.round(bw * 0.24); g.fillStyle = st.roof; g.beginPath(); g.arc(cx, by + 1, dr, Math.PI, 0); g.fill(); g.fillStyle = shadeHex(st.roof, 0.35); g.beginPath(); g.arc(cx - 3, by - 1, Math.round(dr * 0.45), Math.PI, 0); g.fill(); g.fillStyle = '#c9a53a'; g.fillRect(cx, by - dr - 5, 1, 6); }
    else if (bw > 40) { const sw = Math.round(bw * 0.46), sh = Math.round(bh * 0.5); g.fillStyle = wall; g.fillRect(bx, by - sh, sw, sh + 1); g.fillStyle = light; g.fillRect(bx, by - sh, sw, 2); g.fillStyle = '#5a3a22'; g.fillRect(bx + Math.round(sw / 2) - 2, by - sh + 5, 4, 6); g.strokeStyle = 'rgba(90,60,30,.7)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by - sh + 0.5, sw - 1, sh); }
    g.fillStyle = wall; g.fillRect(bx, by, bw, bh);
    g.fillStyle = light; g.fillRect(bx, by, bw, 2);
    g.fillStyle = dark; g.fillRect(bx, by + 5, bw, 1); for (let xx = bx + 3; xx < bx + bw - 2; xx += 7) g.fillRect(xx, by + 6, 2, 2);
    for (let i = 0; i < (bw * bh) / 90; i++) { g.fillStyle = rnd() < 0.5 ? dark : light; g.fillRect(bx + 1 + Math.floor(rnd() * (bw - 3)), by + 9 + Math.floor(rnd() * Math.max(1, bh - 11)), 2, 1); }
    const dh = Math.max(6, Math.min(12, bh - 13)), dw = big ? 10 : 8;
    g.fillStyle = '#5a3a22'; g.fillRect(cx - dw / 2, by + bh - dh, dw, dh); g.beginPath(); g.arc(cx, by + bh - dh, dw / 2, Math.PI, 0); g.fill();
    g.fillStyle = '#3a2a1a'; for (const wx of [bx + 6, bx + bw - 11]) if (Math.abs(wx + 2 - cx) > dw) g.fillRect(wx, by + bh - dh - 1, 5, 6);
    g.fillStyle = st.roof; g.fillRect(cx - dw / 2 - 4, by + bh - dh - 8, dw + 8, 3); g.fillStyle = shadeHex(st.roof, 0.45); for (let xx = cx - dw / 2 - 4; xx < cx + dw / 2 + 4; xx += 4) g.fillRect(xx, by + bh - dh - 8, 2, 3); // awning
    g.strokeStyle = 'rgba(90,60,30,.75)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // 🏕 a tent; the hall is the big one with a flag
  function mapDrawTent(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h), cx = x + Math.round(w / 2);
    const base = y + Math.round(h * 0.86), top = y + Math.round(h * (big ? 0.2 : 0.34)), half = Math.round(w * (big ? 0.44 : 0.36));
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(cx + 2, base + 1, half, 4, 0, 0, 7); g.fill();
    g.fillStyle = st.roof; g.beginPath(); g.moveTo(cx - half, base); g.lineTo(cx, top); g.lineTo(cx + half, base); g.closePath(); g.fill();
    g.fillStyle = shadeHex(st.roof, -0.25); g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + half, base); g.lineTo(cx + Math.round(half * 0.35), base); g.closePath(); g.fill();
    g.fillStyle = shadeHex(st.roof, 0.3); g.beginPath(); g.moveTo(cx, top); g.lineTo(cx - Math.round(half * 0.55), base); g.lineTo(cx - half, base); g.closePath(); g.fill();
    g.fillStyle = '#2a1c10'; g.beginPath(); g.moveTo(cx - 5, base); g.lineTo(cx, base - Math.round((base - top) * 0.5)); g.lineTo(cx + 5, base); g.closePath(); g.fill();
    g.fillStyle = '#6b4a22'; g.fillRect(cx, top - 6, 1, 7); if (big) { g.fillStyle = '#e0564a'; g.fillRect(cx + 1, top - 6, 6, 3); }
    g.strokeStyle = '#8a6a3c'; g.lineWidth = 1; for (const sgn of [-1, 1]) { g.beginPath(); g.moveTo(cx + sgn * half * 0.7, base - (base - top) * 0.3); g.lineTo(cx + sgn * (half + 6), base + 2); g.stroke(); }
    if (st.kind === 'tavern' || st.kind === 'shop' || st.kind === 'smith') { g.fillStyle = '#7a4a22'; g.fillRect(cx + half - 3, base - 7, 7, 7); g.fillStyle = '#a9713c'; g.fillRect(cx + half - 3, base - 5, 7, 1); g.fillStyle = '#6f757c'; g.beginPath(); g.arc(cx - half + 2, base - 3, 3, 0, 7); g.fill(); }
    return { x: cx, y: base + 1 };
  }
  // 🏛 what is left of a building: a cracked floor, broken walls and columns, moss
  function mapDrawRuin(g, r, st, rnd) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h), cx = x + Math.round(w / 2);
    const bw = w - 10, bh = Math.round(h * 0.62), bx = x + 5, by = y + h - bh - Math.round(h * 0.1), fy = by + Math.round(bh * 0.4);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    g.fillStyle = '#a9a79c'; g.fillRect(bx, fy, bw, by + bh - fy);
    g.fillStyle = '#8f8d82'; for (let i = bx; i < bx + bw; i += 9) g.fillRect(i, fy, 1, by + bh - fy); for (let j = fy; j < by + bh; j += 7) g.fillRect(bx, j, bw, 1);
    const n = Math.max(4, Math.floor(bw / 9)), big = st.kind === 'hall' || st.kind === 'tower';
    for (let k = 0; k < n; k++) {
      if (k > 0 && k < n - 1 && rnd() < 0.22) continue; // a gap where the wall fell
      const ch = Math.round((fy - y - 2) * (0.25 + rnd() * (big ? 0.75 : 0.55))), px = bx + Math.round((k * (bw - 6)) / (n - 1));
      g.fillStyle = '#bdbbb0'; g.fillRect(px, fy - ch, 6, ch + 2);
      g.fillStyle = '#93917f'; for (let yy = fy - ch + 3; yy < fy; yy += 4) g.fillRect(px, yy, 6, 1);
      g.fillStyle = '#d6d4c8'; g.fillRect(px, fy - ch, 4, 1); g.fillStyle = '#bdbbb0'; g.fillRect(px + 4, fy - ch + 1, 2, 1);
      if (rnd() < 0.5) { g.fillStyle = '#5f9a44'; g.fillRect(px, fy - Math.round(ch * rnd()), 2, 3); }
    }
    if (big) { g.strokeStyle = '#bdbbb0'; g.lineWidth = 3; g.beginPath(); g.arc(cx, fy - 2, Math.round(bw * 0.2), Math.PI, 0); g.stroke(); g.fillStyle = st.roof; g.fillRect(cx - 3, fy + 4, 6, 8); g.fillStyle = shadeHex(st.roof, 0.4); g.fillRect(cx - 2, fy + 5, 4, 2); } // an arch and an altar stone
    for (let i = 0; i < 9; i++) { g.fillStyle = rnd() < 0.5 ? '#bdbbb0' : '#8f8d82'; g.fillRect(bx + Math.floor(rnd() * (bw - 3)), fy + 3 + Math.floor(rnd() * Math.max(1, by + bh - fy - 5)), 3, 2); }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#5f9a44'; g.fillRect(bx + Math.floor(rnd() * bw), fy + Math.floor(rnd() * (by + bh - fy)), 2, 1); }
    return { x: cx, y: by + bh };
  }
  // 🌾 farmhouses in wood; the hall is the big red barn with a silo
  function mapDrawBarn(g, r, st, rnd) {
    if (st.kind !== 'hall') return mapDrawBuilding(g, r, Object.assign({}, st, { wall: 'wood' }), rnd);
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const bw = Math.round(w * 0.68), bx = x + 4, bot = y + Math.round(h * 0.92), top = y + Math.round(h * 0.16), wallY = y + Math.round(h * 0.5), cx = bx + Math.round(bw / 2);
    g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(bx + 4, bot - 1, w - 10, 5);
    g.fillStyle = '#c9ccd2'; g.fillRect(x + w - 16, y + Math.round(h * 0.3), 12, bot - y - Math.round(h * 0.3)); g.fillStyle = '#9da1a8'; for (let yy = y + Math.round(h * 0.3) + 5; yy < bot; yy += 6) g.fillRect(x + w - 16, yy, 12, 1);
    g.fillStyle = '#8d9299'; g.beginPath(); g.arc(x + w - 10, y + Math.round(h * 0.3), 6, Math.PI, 0); g.fill(); // silo
    g.fillStyle = '#a8322c'; g.fillRect(bx, wallY, bw, bot - wallY);
    g.fillStyle = '#8a2420'; for (let xx = bx + 4; xx < bx + bw; xx += 5) g.fillRect(xx, wallY, 1, bot - wallY);
    g.fillStyle = st.roof === '#b0403a' ? '#5a4a40' : st.roof; g.beginPath(); g.moveTo(bx - 3, wallY + 2); g.lineTo(bx + Math.round(bw * 0.16), top + Math.round((wallY - top) * 0.42)); g.lineTo(cx, top); g.lineTo(bx + Math.round(bw * 0.84), top + Math.round((wallY - top) * 0.42)); g.lineTo(bx + bw + 3, wallY + 2); g.closePath(); g.fill();
    g.fillStyle = '#a8322c'; g.beginPath(); g.moveTo(bx + 3, wallY + 2); g.lineTo(bx + Math.round(bw * 0.2), top + Math.round((wallY - top) * 0.5)); g.lineTo(cx, top + 5); g.lineTo(bx + Math.round(bw * 0.8), top + Math.round((wallY - top) * 0.5)); g.lineTo(bx + bw - 3, wallY + 2); g.closePath(); g.fill();
    g.fillStyle = '#f4f1ea'; g.fillRect(cx - 4, top + Math.round((wallY - top) * 0.55), 8, 7); g.fillStyle = '#3a2a1a'; g.fillRect(cx - 3, top + Math.round((wallY - top) * 0.55) + 1, 6, 5);
    const dw = Math.min(20, Math.round(bw * 0.4)), dh = Math.min(bot - wallY - 2, 16);
    g.fillStyle = '#f4f1ea'; g.fillRect(cx - dw / 2 - 1, bot - dh - 1, dw + 2, dh + 1); g.fillStyle = '#8a2420'; g.fillRect(cx - dw / 2, bot - dh, dw, dh);
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - dw / 2, bot - dh); g.lineTo(cx + dw / 2, bot); g.moveTo(cx + dw / 2, bot - dh); g.lineTo(cx - dw / 2, bot); g.moveTo(cx + 0.5, bot - dh); g.lineTo(cx + 0.5, bot); g.stroke();
    return { x: cx, y: bot };
  }
  // 🚀 a habitat module: pale metal, a glass dome or a slanted roof, light strips in the place's colour
  function mapDrawScifi(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 8), bh = Math.round(r.h * (big ? 0.6 : 0.5)), bx = Math.round(r.x + 4), by = Math.round(r.y + r.h - bh - r.h * 0.08), cx = Math.round(bx + bw / 2);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(bx + 4, by + bh - 1, bw, 5);
    if (big) { const dr = Math.round(bw * 0.3); g.fillStyle = '#7fd6ee'; g.beginPath(); g.arc(cx, by + 2, dr, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(cx - dr * 0.3, by - dr * 0.25, dr * 0.3, Math.PI, 0); g.fill(); g.strokeStyle = '#3a4254'; g.lineWidth = 1; g.beginPath(); g.arc(cx, by + 2, dr, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(cx + 0.5, by - dr + 2); g.lineTo(cx + 0.5, by + 2); g.stroke(); }
    else { g.fillStyle = '#8d96a6'; g.beginPath(); g.moveTo(bx + 3, by + 1); g.lineTo(bx + Math.round(bw * 0.3), by - Math.round(r.h * 0.16)); g.lineTo(bx + bw - 3, by - Math.round(r.h * 0.1)); g.lineTo(bx + bw - 3, by + 1); g.closePath(); g.fill(); g.fillStyle = '#3f8fd8'; for (let xx = bx + Math.round(bw * 0.34); xx < bx + bw - 8; xx += 7) g.fillRect(xx, by - Math.round(r.h * 0.1) + 1, 5, Math.round(r.h * 0.08)); } // solar panels
    g.fillStyle = '#cfd5de'; g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#e8ecf2'; g.fillRect(bx, by, bw, 2);
    g.fillStyle = '#aab2bf'; for (let xx = bx + 9; xx < bx + bw - 2; xx += 10) g.fillRect(xx, by + 2, 1, bh - 2);
    g.fillStyle = st.roof; g.fillRect(bx, by + 4, bw, 2); g.fillRect(bx, by + bh - 3, bw, 2);
    g.fillStyle = '#1d2230'; g.fillRect(bx + 4, by + 9, bw - 8, 5); g.fillStyle = '#7fe6ff'; for (let xx = bx + 5; xx < bx + bw - 6; xx += 6) if (rnd() < 0.8) g.fillRect(xx, by + 10, 4, 3);
    const dw = big ? 12 : 9, dh = Math.max(6, Math.min(11, bh - 16));
    g.fillStyle = st.roof; g.fillRect(cx - dw / 2 - 1, by + bh - dh - 1, dw + 2, dh + 1); g.fillStyle = '#2a3040'; g.fillRect(cx - dw / 2, by + bh - dh, dw, dh); g.fillStyle = '#49e0ff'; g.fillRect(cx, by + bh - dh, 1, dh);
    g.fillStyle = '#6f7780'; g.fillRect(bx + bw - 6, by - Math.round(r.h * 0.2), 1, Math.round(r.h * 0.2)); g.fillStyle = '#ff5a5a'; g.fillRect(bx + bw - 7, by - Math.round(r.h * 0.2) - 2, 3, 2);
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#1d2230'; g.fillRect(bx + 3, by + bh - dh - 1, 14, 6); g.fillStyle = st.kind === 'tavern' ? '#ff6ad5' : '#ffe36e'; g.fillRect(bx + 5, by + bh - dh + 1, 10, 2); }
    g.strokeStyle = 'rgba(20,24,34,.85)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // The small things scattered on open ground, for the presets that have a "deco" of their own.
  function mapDeco(g, x, y, k, rnd, th) {
    const px = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(a, b, w || 1, h || 1); };
    const barrel = () => { px('rgba(0,0,0,.2)', x - 3, y + 3, 8, 2); px('#7a4a22', x - 3, y - 4, 6, 8); px('#a9713c', x - 2, y - 4, 2, 8); px('#3c3c44', x - 3, y - 2, 6, 1); px('#3c3c44', x - 3, y + 1, 6, 1); };
    const crate = () => { px('rgba(0,0,0,.2)', x - 3, y + 3, 9, 2); px('#a9713c', x - 4, y - 4, 8, 8); px('#7a4a22', x - 4, y - 4, 8, 1); px('#7a4a22', x - 4, y + 3, 8, 1); px('#7a4a22', x - 4, y - 4, 1, 8); px('#7a4a22', x + 3, y - 4, 1, 8); px('#7a4a22', x - 1, y - 3, 1, 6); };
    const rock = (c) => { g.fillStyle = c || '#8a8a8a'; g.beginPath(); g.ellipse(x, y, 4, 3, 0, 0, 7); g.fill(); px('rgba(255,255,255,.3)', x - 2, y - 2, 3, 1); };
    switch (th.deco) {
      case 'castle':
        if (k < 0.28) barrel(); else if (k < 0.52) crate();
        else if (k < 0.74) { px('#6f7780', x, y - 13, 1, 14); px(['#b0403a', '#3f5fb0', '#c9a53a'][Math.floor(rnd() * 3)], x + 1, y - 13, 6, 8); px('rgba(255,255,255,.35)', x + 1, y - 13, 6, 1); px('#6f7780', x - 1, y, 3, 1); } // banner
        else if (k < 0.88) mapDrawBush(g, x, y); else { px('#8d9299', x - 4, y - 2, 9, 4); px('#b9bcc2', x - 4, y - 2, 9, 1); px('#3f8fd8', x - 3, y - 1, 7, 2); } // trough
        return;
      case 'snow':
        if (k < 0.35) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 7, 3, 0, 0, 7); g.fill(); px('#c9d6df', x - 5, y + 2, 10, 1); }
        else if (k < 0.5) { px('rgba(0,0,0,.15)', x - 3, y + 4, 8, 2); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.beginPath(); g.arc(x, y - 6, 3, 0, 7); g.fill(); px('#22222a', x - 1, y - 7); px('#22222a', x + 1, y - 7); px('#e07b28', x, y - 6, 2, 1); px('#b0403a', x - 3, y - 4, 6, 1); } // snowman
        else if (k < 0.75) mapDrawTree(g, x, y, 0.6, 'snowpine');
        else { for (let i = 0; i < 4; i++) px('#c3d2de', x + i * 4, y + (i % 2) * 2, 2, 1); } // footprints
        return;
      case 'desert':
        if (k < 0.3) mapDrawTree(g, x, y, 0.8, 'cactus');
        else if (k < 0.52) rock('#b89a6a');
        else if (k < 0.72) { px('rgba(0,0,0,.18)', x - 3, y + 3, 8, 2); px('#b5612a', x - 3, y - 3, 6, 7); px('#d98a4a', x - 2, y - 3, 2, 7); px('#8a4420', x - 2, y - 5, 4, 2); } // clay jar
        else if (k < 0.88) { px('#8f7a4a', x - 3, y, 7, 1); px('#8f7a4a', x - 1, y - 3, 1, 4); px('#8f7a4a', x + 2, y - 2, 1, 3); px('#8f7a4a', x - 3, y - 2, 1, 2); } // dry bush
        else { g.strokeStyle = '#c9a868'; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 6, 9, 3.6, 5.8); g.stroke(); } // dune
        return;
      case 'harbor':
        if (k < 0.3) crate(); else if (k < 0.55) barrel();
        else if (k < 0.72) { g.strokeStyle = '#c9a86a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 3, 0, 7); g.stroke(); px('#c9a86a', x + 3, y + 1, 3, 1); } // coiled rope
        else if (k < 0.86) { px('#6b4a22', x - 5, y - 7, 1, 9); px('#6b4a22', x + 5, y - 7, 1, 9); px('#6b4a22', x - 5, y - 7, 11, 1); for (let i = -3; i <= 3; i += 3) px('#9fb6c4', x + i, y - 6, 2, 4); } // fish rack
        else { px('#3c3c44', x, y - 6, 1, 8); px('#3c3c44', x - 2, y - 4, 5, 1); g.strokeStyle = '#3c3c44'; g.lineWidth = 1; g.beginPath(); g.arc(x + 0.5, y, 3.5, 0.2, 2.94); g.stroke(); } // anchor
        return;
      case 'camp':
        if (k < 0.22) { px('#5a3418', x - 4, y + 1, 8, 2); px('#5a3418', x - 1, y - 1, 2, 5); px('#f08a2e', x - 2, y - 4, 4, 4); px('#ffd24a', x - 1, y - 3, 2, 3); for (const [dx, dy] of [[-5, 0], [4, 0], [-3, 4], [3, 4]]) px('#8a8a8a', x + dx, y + dy, 2, 2); } // camp fire
        else if (k < 0.45) { px('rgba(0,0,0,.2)', x - 5, y + 3, 11, 2); px('#8a5a2e', x - 5, y - 1, 10, 4); px('#6b4423', x - 5, y + 1, 10, 1); px('#c99a5a', x - 5, y - 1, 2, 4); px('#8a5a2e', x - 3, y - 4, 8, 3); px('#c99a5a', x - 3, y - 4, 2, 3); } // log pile
        else if (k < 0.65) { px('#6b4423', x - 2, y - 2, 5, 4); px('#c99a5a', x - 2, y - 3, 5, 2); px('#a9713c', x - 1, y - 3, 2, 1); } // stump
        else if (k < 0.82) { px('#f4f1ea', x, y - 1, 1, 3); px('#d0352b', x - 2, y - 3, 5, 2); px('#ffffff', x - 1, y - 3); px('#ffffff', x + 1, y - 2); } // mushroom
        else mapDrawBush(g, x, y);
        return;
      case 'ruins':
        if (k < 0.3) { px('#a9a79c', x - 3, y - 1, 4, 3); px('#bdbbb0', x, y - 3, 4, 3); px('#8f8d82', x + 2, y, 3, 2); px('#5f9a44', x - 1, y - 2, 2, 1); } // rubble
        else if (k < 0.52) { const hgt = 6 + Math.floor(rnd() * 8); px('rgba(0,0,0,.18)', x - 3, y + 1, 8, 2); px('#bdbbb0', x - 2, y - hgt, 5, hgt + 1); px('#93917f', x + 2, y - hgt, 1, hgt + 1); px('#d6d4c8', x - 3, y - hgt - 1, 6, 1); px('#a9a79c', x - 3, y, 7, 2); } // broken column
        else if (k < 0.7) { px('#a9a79c', x - 5, y - 2, 10, 5); px('#8f8d82', x - 2, y - 2, 1, 5); px('#8f8d82', x - 5, y, 10, 1); px('#5f9a44', x + 2, y - 2, 3, 1); } // cracked slab
        else if (k < 0.85) mapDrawTree(g, x, y, 0.7, 'dead'); else mapDrawBush(g, x, y);
        return;
      case 'farm':
        if (k < 0.38) { px('#7a5230', x - 8, y - 5, 16, 10); for (let j = 0; j < 3; j++) { px('#5f3f24', x - 8, y - 3 + j * 4, 16, 1); for (let i = 0; i < 5; i++) px((i + j) % 3 ? '#5ab446' : '#e8c040', x - 7 + i * 3, y - 5 + j * 4, 2, 2); } } // a crop patch
        else if (k < 0.58) { px('rgba(0,0,0,.18)', x - 4, y + 3, 10, 2); px('#e0b84a', x - 5, y - 3, 10, 7); px('#c99a2e', x - 5, y - 1, 10, 1); px('#c99a2e', x - 5, y + 2, 10, 1); px('#f2d478', x - 4, y - 3, 3, 1); } // hay bale
        else if (k < 0.7) { px('#6b4423', x, y - 9, 1, 11); px('#6b4423', x - 4, y - 6, 9, 1); px('#c9a53a', x - 2, y - 11, 5, 3); px('#b0744a', x - 1, y - 8, 3, 4); px('#3f5fb0', x - 3, y - 6, 2, 2); px('#3f5fb0', x + 2, y - 6, 2, 2); } // scarecrow
        else if (k < 0.82) { g.fillStyle = '#e07b28'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); px('#3d8f33', x, y - 4, 1, 2); } // pumpkin
        else { const c = ['#f2f2f2', '#ffd24a', '#e87aa8'][Math.floor(rnd() * 3)]; px('#3d8f33', x, y, 1, 2); px(c, x - 1, y - 1, 3, 1); px(c, x, y - 2, 1, 3); }
        return;
      case 'scifi':
        if (k < 0.3) { px('#5a6478', x, y - 11, 1, 12); px('#5a6478', x - 1, y, 3, 1); px('#49e0ff', x - 1, y - 13, 3, 2); px('rgba(73,224,255,.25)', x - 3, y - 15, 7, 6); } // light post
        else if (k < 0.5) { px('#6f7780', x, y - 12, 1, 13); px('#aab2bf', x - 3, y - 12, 7, 1); px('#aab2bf', x - 2, y - 9, 5, 1); px('#ff5a5a', x, y - 14, 1, 2); px('#5a6478', x - 2, y, 5, 2); } // antenna
        else if (k < 0.72) { px('rgba(0,0,0,.3)', x - 3, y + 3, 9, 2); px('#5a6478', x - 4, y - 4, 8, 8); px('#7c879c', x - 4, y - 4, 8, 1); px('#7dffb0', x - 2, y - 1, 4, 2); } // cargo box
        else if (k < 0.88) { px('#2a3040', x - 4, y - 2, 9, 5); px('#49e0ff', x - 3, y - 1, 7, 1); px('#49e0ff', x - 3, y + 1, 7, 1); } // floor vent
        else mapDrawTree(g, x, y, 0.75, 'street');
        return;
      default:
    }
  }
  function mapDrawPlace(g, r, st, rnd, th) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const cx = x + Math.round(w / 2);
    const tree = () => th.trees[Math.floor(rnd() * th.trees.length)];
    if (th.isles) { // every place of an island region lies on its own island
      const iy = y + Math.round(h * 0.56);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(cx, iy + 2, w * 0.56, h * 0.44, 0, 0, 7); g.fill();
      g.fillStyle = '#ecd9a0'; g.beginPath(); g.ellipse(cx, iy, w * 0.54, h * 0.42, 0, 0, 7); g.fill();
      g.fillStyle = '#6ab44c'; g.beginPath(); g.ellipse(cx, iy - 1, w * 0.45, h * 0.33, 0, 0, 7); g.fill();
      g.fillStyle = '#5aa63c'; for (let i = 0; i < 10; i++) g.fillRect(cx - Math.round(w * 0.35) + Math.floor(rnd() * w * 0.7), iy - Math.round(h * 0.2) + Math.floor(rnd() * h * 0.4), 2, 1);
    }
    if (th.build === 'inside') return mapDrawRoom(g, r, st, rnd, th);
    if (th.build === 'region' && st.kind !== 'camp' && st.kind !== 'tower') return mapDrawRegionPlace(g, r, st, rnd, th);
    switch (st.kind) {
      case 'market': {
        if (mapUrban(th)) { g.fillStyle = '#cfc6b4'; g.fillRect(x + 2, y + 6, w - 4, h - 12); } else mapSand(g, x + 2, y + 6, w - 4, h - 12, rnd);
        const tx = x + Math.round(w * 0.28), ty = y + Math.round(h * 0.5), tr = Math.round(Math.min(w, h) * 0.2);
        g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(tx + 2, ty + tr * 0.7, tr, tr * 0.4, 0, 0, 7); g.fill();
        g.fillStyle = '#f1ece0'; g.beginPath(); g.moveTo(tx - tr, ty + tr * 0.6); g.lineTo(tx, ty - tr); g.lineTo(tx + tr, ty + tr * 0.6); g.closePath(); g.fill();
        g.fillStyle = st.roof; g.beginPath(); g.moveTo(tx - tr * 0.45, ty - tr * 0.3); g.lineTo(tx, ty - tr); g.lineTo(tx + tr * 0.45, ty - tr * 0.3); g.closePath(); g.fill();
        g.fillStyle = '#4a2f1a'; g.fillRect(tx - 3, ty + Math.round(tr * 0.6) - 8, 6, 8);
        const goods = ['#d0463c', '#e8922e', '#3f7fc8', '#6ab04c'];
        for (let k = 0; k < 4; k++) { const sx = x + Math.round(w * 0.56) + (k % 2) * 13, sy = y + Math.round(h * 0.36) + Math.floor(k / 2) * 13;
          g.fillStyle = '#8a5a2e'; g.fillRect(sx, sy, 12, 11); g.fillStyle = '#c99a5a'; g.fillRect(sx + 1, sy + 1, 10, 4); g.fillStyle = goods[k]; g.fillRect(sx + 2, sy + 2, 8, 2); }
        g.fillStyle = '#7a4a22'; g.beginPath(); g.arc(x + 9, y + h - 12, 4, 0, 7); g.fill(); g.beginPath(); g.arc(x + w - 9, y + h - 12, 4, 0, 7); g.fill();
        return { x: cx, y: y + h - 5 };
      }
      case 'yard': {
        if (mapUrban(th)) { // a sports court
          g.fillStyle = '#2f7a55'; g.fillRect(x + 4, y + 8, w - 8, h - 16); g.strokeStyle = '#f4f4f4'; g.lineWidth = 1;
          g.strokeRect(x + 6.5, y + 10.5, w - 13, h - 21); g.beginPath(); g.moveTo(cx + 0.5, y + 10); g.lineTo(cx + 0.5, y + h - 10); g.stroke(); g.beginPath(); g.arc(cx, y + h / 2, 6, 0, 7); g.stroke();
          g.fillStyle = '#e07a2e'; g.beginPath(); g.arc(cx + 9, y + h / 2 + 5, 2, 0, 7); g.fill();
          return { x: cx, y: y + h - 6 };
        }
        if (th.build === 'hut') { // beach volleyball
          g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x + 6.5, y + 12.5, w - 13, h - 25);
          g.fillStyle = '#6b4a22'; g.fillRect(cx - 1, y + 8, 2, h - 16); g.fillStyle = 'rgba(255,255,255,.75)'; for (let j = y + 12; j < y + h - 12; j += 3) g.fillRect(cx - 2, j, 4, 1);
          g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + 10, y + h / 2, 3, 0, 7); g.fill(); g.strokeStyle = '#e0564a'; g.beginPath(); g.arc(cx + 10, y + h / 2, 3, 0, 3); g.stroke();
          return null;
        }
        mapSand(g, x + 4, y + 8, w - 8, h - 16, rnd);
        mapFence(g, x + 4, y + 8, w - 8, h - 16, cx);
        for (const dx of [0.33, 0.67]) { const px = x + Math.round(w * dx), py = y + Math.round(h * 0.45);
          g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px - 3, py + 7, 7, 2); g.fillStyle = '#8d9299'; g.fillRect(px - 1, py - 4, 2, 11); g.fillRect(px - 5, py - 1, 10, 2);
          g.fillStyle = '#c8c8d0'; g.beginPath(); g.arc(px, py - 6, 3, 0, 7); g.fill(); }
        g.fillStyle = '#7a4a22'; g.fillRect(x + Math.round(w * 0.2), y + Math.round(h * 0.7), 10, 4);
        return { x: cx, y: y + h - 5 };
      }
      case 'plaza': {
        const wy = y + Math.round(h * 0.55);
        if (th.build === 'hut') { // a deck with a bonfire
          mapRoad(g, { x: x + 3, y: y + 3, w: w - 6, h: h - 6 }, rnd, 'boardwalk');
          g.fillStyle = '#6a6a70'; g.beginPath(); g.arc(cx, wy, 8, 0, 7); g.fill(); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(cx, wy, 6, 0, 7); g.fill();
          g.fillStyle = '#f08a2e'; g.beginPath(); g.moveTo(cx - 4, wy + 3); g.lineTo(cx, wy - 8); g.lineTo(cx + 4, wy + 3); g.closePath(); g.fill(); g.fillStyle = '#ffd24a'; g.fillRect(cx - 1, wy - 3, 2, 5);
          return null;
        }
        if (th.build === 'japanese') { g.fillStyle = '#d3ccba'; g.fillRect(x + 2, y + 2, w - 4, h - 4); for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = rnd() < 0.5 ? '#bfb8a4' : '#e3dccb'; g.fillRect(x + 2 + Math.floor(rnd() * (w - 5)), y + 2 + Math.floor(rnd() * (h - 5)), 1, 1); } }
        else if (th.road === 'snow' || th.road === 'sand' || th.road === 'dirt') { mapRoad(g, { x: x + 2, y: y + 2, w: w - 4, h: h - 4 }, rnd, th.road); }
        else if (!mapUrban(th)) { mapCobble(g, x + 2, y + 2, w - 4, h - 4, rnd, true); }
        else { g.fillStyle = th.build === 'store' ? '#e9dfcb' : '#c3c7cd'; g.fillRect(x + 2, y + 2, w - 4, h - 4); }
        g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = x + 2; i < x + w - 2; i += 8) g.fillRect(i, y + 2, 1, h - 4); for (let j = y + 2; j < y + h - 2; j += 8) g.fillRect(x + 2, j, w - 4, 1);
        g.strokeStyle = 'rgba(60,60,60,.55)'; g.lineWidth = 1; g.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx + 1, wy + 2, 9, 6, 0, 0, 7); g.fill();
        if (mapUrban(th)) { // a fountain
          g.fillStyle = '#d9dce2'; g.beginPath(); g.arc(cx, wy, 10, 0, 7); g.fill(); g.fillStyle = '#4aa3e0'; g.beginPath(); g.arc(cx, wy, 8, 0, 7); g.fill();
          g.fillStyle = '#bfe6ff'; g.beginPath(); g.arc(cx, wy, 3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 0.5, wy - 6, 1, 5);
        } else { g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(cx, wy, 7, 0, 7); g.fill(); g.fillStyle = '#2a4a6a'; g.beginPath(); g.arc(cx, wy, 4, 0, 7); g.fill(); }
        for (const [lx, ly] of [[x + 7, y + 9], [x + w - 8, y + 9], [x + 7, y + h - 8], [x + w - 8, y + h - 8]]) {
          if (th.build === 'japanese') { g.fillStyle = '#8f8a80'; g.fillRect(lx - 1, ly - 5, 2, 6); g.fillRect(lx - 3, ly - 8, 6, 3); g.fillRect(lx - 2, ly, 4, 2); g.fillStyle = '#ffe9a0'; g.fillRect(lx - 1, ly - 7, 2, 1); }
          else { g.fillStyle = '#2f3a4a'; g.fillRect(lx - 1, ly - 9, 2, 10); g.fillRect(lx - 3, ly, 6, 2); g.fillStyle = '#ffe9a0'; g.fillRect(lx - 2, ly - 12, 4, 4); } }
        return null; // roads run up to its edge anyway
      }
      case 'forest': {
        const n = Math.max(5, Math.round((w * h) / 520));
        const pts = [];
        for (let k = 0; k < n; k++) pts.push([x + 8 + rnd() * (w - 16), y + 18 + rnd() * (h - 22)]);
        if (mapUrban(th)) { g.fillStyle = '#6ab44c'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.strokeStyle = '#4f9a3a'; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); } // a park lawn
        pts.sort((a, b) => a[1] - b[1]).forEach(([px, py]) => mapDrawTree(g, Math.round(px), Math.round(py), 0.9 + rnd() * 0.5, mapUrban(th) ? 'oak' : tree()));
        return null;
      }
      case 'water': {
        g.fillStyle = mapUrban(th) ? '#d9dce2' : '#e8d690'; g.beginPath(); g.ellipse(cx, y + h / 2, w / 2 - 2, h / 2 - 6, 0, 0, 7); g.fill();
        g.fillStyle = th.snowy ? '#a9d6ec' : '#3f8fd8'; g.beginPath(); g.ellipse(cx, y + h / 2, w / 2 - 5, h / 2 - 9, 0, 0, 7); g.fill();
        g.fillStyle = th.snowy ? '#c9e8f6' : '#5aa8ea'; g.beginPath(); g.ellipse(cx - 3, y + h / 2 - 3, w / 2 - 13, h / 2 - 16, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 6; k++) g.fillRect(x + 14 + Math.floor(rnd() * (w - 30)), y + 16 + Math.floor(rnd() * (h - 32)), 5, 1);
        if (th.build === 'japanese') for (const [dx, dy, c] of [[-6, -2, '#f08a2e'], [7, 3, '#f4f4f4'], [0, 6, '#e0564a']]) { g.fillStyle = c; g.fillRect(cx + dx, y + Math.round(h / 2) + dy, 4, 2); g.fillRect(cx + dx + 4, y + Math.round(h / 2) + dy, 1, 1); } // koi
        return null;
      }
      case 'farm': {
        g.fillStyle = '#7a5230'; g.fillRect(x + 4, y + 8, w - 8, h - 16);
        for (let j = y + 10; j < y + h - 10; j += 6) { g.fillStyle = '#5f3f24'; g.fillRect(x + 4, j + 3, w - 8, 1); for (let i = x + 7; i < x + w - 7; i += 6) { g.fillStyle = (i + j) % 4 ? '#5ab446' : '#e8c040'; g.fillRect(i, j, 2, 2); } }
        mapFence(g, x + 4, y + 8, w - 8, h - 16, cx);
        return { x: cx, y: y + h - 5 };
      }
      case 'cave': {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(cx + 2, y + h * 0.8, w * 0.42, h * 0.12, 0, 0, 7); g.fill();
        g.fillStyle = '#7f8086'; g.beginPath(); g.moveTo(x + 4, y + h * 0.82); g.lineTo(x + w * 0.2, y + h * 0.38); g.lineTo(x + w * 0.42, y + h * 0.18); g.lineTo(x + w * 0.66, y + h * 0.3); g.lineTo(x + w - 4, y + h * 0.82); g.closePath(); g.fill();
        g.fillStyle = '#a3a4aa'; g.beginPath(); g.moveTo(x + w * 0.24, y + h * 0.42); g.lineTo(x + w * 0.42, y + h * 0.2); g.lineTo(x + w * 0.5, y + h * 0.42); g.closePath(); g.fill();
        g.fillStyle = '#15151a'; g.beginPath(); g.ellipse(cx, y + h * 0.8, w * 0.15, h * 0.26, 0, Math.PI, 0); g.fill();
        return { x: cx, y: Math.round(y + h * 0.84) };
      }
      case 'camp': {
        for (const [dx, col] of [[0.3, st.roof], [0.7, '#d9d2bd']]) { const px = x + Math.round(w * dx), py = y + Math.round(h * 0.55), s = Math.round(Math.min(w, h) * 0.17);
          g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(px + 2, py + s * 0.7, s, s * 0.35, 0, 0, 7); g.fill();
          g.fillStyle = col; g.beginPath(); g.moveTo(px - s, py + s * 0.6); g.lineTo(px, py - s); g.lineTo(px + s, py + s * 0.6); g.closePath(); g.fill();
          g.fillStyle = '#2a1c10'; g.beginPath(); g.moveTo(px - 3, py + s * 0.6); g.lineTo(px, py - s * 0.1); g.lineTo(px + 3, py + s * 0.6); g.closePath(); g.fill(); }
        g.fillStyle = '#5a3418'; g.fillRect(cx - 4, y + Math.round(h * 0.8), 8, 2); g.fillStyle = '#f08a2e'; g.fillRect(cx - 2, y + Math.round(h * 0.8) - 4, 4, 4); g.fillStyle = '#ffd24a'; g.fillRect(cx - 1, y + Math.round(h * 0.8) - 3, 2, 2);
        return { x: cx, y: y + h - 4 };
      }
      case 'tower': {
        const tw = Math.round(Math.min(w * 0.44, 40)), bx = cx - Math.round(tw / 2), top = y + Math.round(h * 0.1), bot = y + Math.round(h * 0.9);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 3, bot - 1, tw, 4);
        if (mapUrban(th)) { // a glass high-rise
          g.fillStyle = '#dfe3e8'; g.fillRect(bx, top, tw, bot - top); g.fillStyle = st.roof; g.fillRect(bx, top, tw, 3);
          for (let j = top + 6; j < bot - 12; j += 7) for (let i = bx + 3; i + 5 <= bx + tw - 2; i += 8) { g.fillStyle = rnd() < 0.2 ? '#ffe9a0' : '#6aa7d6'; g.fillRect(i, j, 5, 4); }
          g.fillStyle = '#2f3a4a'; g.fillRect(cx - 4, bot - 9, 8, 9); g.fillStyle = '#9da1a8'; g.fillRect(cx - 1, top - 8, 1, 8);
        } else if (th.build === 'hut') { // a lighthouse
          for (let j = top + 10, k = 0; j < bot; j += 8, k++) { g.fillStyle = k % 2 ? '#e0564a' : '#f4f4f4'; g.fillRect(bx + 4, j, tw - 8, Math.min(8, bot - j)); }
          g.fillStyle = '#2f3a4a'; g.fillRect(bx + 2, top + 6, tw - 4, 4); g.fillStyle = '#ffe9a0'; g.fillRect(bx + 6, top, tw - 12, 6); g.fillStyle = '#e0564a'; g.fillRect(bx + 4, top - 3, tw - 8, 3);
          g.fillStyle = '#3a2a1a'; g.fillRect(cx - 3, bot - 8, 6, 8);
        } else if (th.build === 'japanese') { // a pagoda
          const tiers = 3, th2 = (bot - top) / tiers;
          for (let k = tiers - 1; k >= 0; k--) { const ty = top + k * th2, wv = Math.round(tw * (0.6 + k * 0.2));
            g.fillStyle = '#f1ebdd'; g.fillRect(cx - Math.round(wv / 2) + 3, ty + th2 * 0.45, wv - 6, th2 * 0.55 + 1); g.fillStyle = '#b83a2e'; g.fillRect(cx - Math.round(wv / 2) + 3, ty + th2 * 0.45, 2, th2 * 0.55); g.fillRect(cx + Math.round(wv / 2) - 5, ty + th2 * 0.45, 2, th2 * 0.55);
            g.fillStyle = st.roof; g.beginPath(); g.moveTo(cx - wv / 2 - 4, ty + th2 * 0.5); g.quadraticCurveTo(cx - wv * 0.3, ty + th2 * 0.3, cx - wv * 0.18, ty + 2); g.lineTo(cx + wv * 0.18, ty + 2); g.quadraticCurveTo(cx + wv * 0.3, ty + th2 * 0.3, cx + wv / 2 + 4, ty + th2 * 0.5); g.closePath(); g.fill(); }
          g.fillStyle = '#c9a53a'; g.fillRect(cx - 0.5, top - 6, 1, 8); g.fillStyle = '#3f2c1e'; g.fillRect(cx - 3, bot - 7, 6, 7);
        } else {
          g.fillStyle = '#b9bcc2'; g.fillRect(bx, top + 12, tw, bot - top - 12);
          g.fillStyle = '#9a9da4'; for (let yy = top + 15; yy < bot; yy += 4) g.fillRect(bx, yy, tw, 1);
          g.fillStyle = st.roof; g.beginPath(); g.moveTo(bx - 3, top + 14); g.lineTo(cx, top - 4); g.lineTo(bx + tw + 3, top + 14); g.closePath(); g.fill();
          g.fillStyle = '#f3d98a'; g.fillRect(cx - 2, top + 22, 4, 6); g.fillStyle = '#5a3418'; g.fillRect(cx - 3, bot - 10, 6, 10);
          g.strokeStyle = 'rgba(30,20,10,.7)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, top + 12.5, tw - 1, bot - top - 13);
        }
        return { x: cx, y: bot };
      }
      default:
        if (th.build === 'stone') return mapDrawStone(g, r, st, rnd);
        if (th.build === 'adobe') return mapDrawAdobe(g, r, st, rnd);
        if (th.build === 'tent') return mapDrawTent(g, r, st, rnd);
        if (th.build === 'ruin') return mapDrawRuin(g, r, st, rnd);
        if (th.build === 'barn') return mapDrawBarn(g, r, st, rnd);
        if (th.build === 'scifi') return mapDrawScifi(g, r, st, rnd);
        if (th.snowy) { const door = mapDrawBuilding(g, r, st, rnd); mapSnowCap(g, r, st); return door; }
        return th.build === 'modern' ? mapDrawModern(g, r, st, rnd) : th.build === 'store' ? (st.kind === 'house' ? mapDrawModern(g, r, st, rnd) : mapDrawStore(g, r, st, rnd))
          : th.build === 'hut' ? mapDrawHut(g, r, st, rnd) : th.build === 'japanese' ? mapDrawJapanese(g, r, st, rnd) : mapDrawBuilding(g, r, st, rnd);
    }
  }
  // The whole place. tiles: [{…, px, py, ps}] with the squares already in drawing pixels.
  function mapPaintTown(cv, W, H, tiles, seed, themeKey) {
    const th = mapThemeOf(themeKey);
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rnd = seeded(seed || 'map');
    g.fillStyle = th.ground[0]; g.fillRect(0, 0, W, H);
    for (let i = 0; i < (W * H) / 26; i++) { g.fillStyle = rnd() < 0.5 ? th.ground[1] : th.ground[2]; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 2, 1); }
    if (mapUrban(th)) { g.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < W; i += 16) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 16) g.fillRect(0, j, W, 1); } // paving slabs
    if (th.floor === 'planks') { g.fillStyle = 'rgba(60,35,10,.22)'; for (let j = 5; j < H; j += 6) g.fillRect(0, j, W, 1); for (let j = 0, k = 0; j < H; j += 6, k++) for (let i = (k % 3) * 11; i < W; i += 34) g.fillRect(i, j, 1, 6); }
    if (th.floor === 'stone') { g.fillStyle = 'rgba(0,0,0,.16)'; for (let j = 11; j < H; j += 12) g.fillRect(0, j, W, 1); for (let j = 0, k = 0; j < H; j += 12, k++) for (let i = k % 2 ? 9 : 0; i < W; i += 18) g.fillRect(i, j, 1, 12); }
    if (th.floor === 'tile') { g.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < W; i += 10) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 10) g.fillRect(0, j, W, 1); }
    if (th.floor === 'rock') { for (let i = 0; i < (W * H) / 240; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.07)'; g.beginPath(); g.ellipse(Math.floor(rnd() * W), Math.floor(rnd() * H), 4 + rnd() * 9, 2 + rnd() * 5, 0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let i = 0; i < 14; i++) { const cx0 = Math.floor(rnd() * W), cy0 = Math.floor(rnd() * H); g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0 + 6 + rnd() * 10, cy0 + 3 - rnd() * 8); g.lineTo(cx0 + 12 + rnd() * 12, cy0 + 6 - rnd() * 6); g.stroke(); } }
    if (th.floor === 'metal') { g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < W; i += 20) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 20) g.fillRect(0, j, W, 1);
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 3; i < W; i += 20) for (let j = 3; j < H; j += 20) g.fillRect(i, j, 1, 1);
      g.fillStyle = 'rgba(73,224,255,.18)'; for (let j = 40; j < H; j += 80) g.fillRect(0, j, W, 1); }
    if (th.build === 'scifi') { g.fillStyle = 'rgba(73,224,255,.10)'; for (let i = 0; i < W; i += 32) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 32) g.fillRect(0, j, W, 1); }
    if (th.floor === 'tatami') { g.fillStyle = '#5f6b3a'; for (let j = 0, k = 0; j < H; j += 14, k++) { g.fillRect(0, j, W, 1); for (let i = k % 2 ? 14 : 0; i < W; i += 28) g.fillRect(i, j, 1, 14); } }
    const seaY = th.sea ? H - Math.round(H * 0.15) : H;
    if (th.sea) {
      g.fillStyle = '#d9c68a'; g.fillRect(0, seaY - 5, W, 5); // wet sand
      g.fillStyle = '#35b2c9'; g.fillRect(0, seaY, W, H - seaY); g.fillStyle = '#2493b8'; g.fillRect(0, seaY + Math.round((H - seaY) * 0.5), W, H);
      g.fillStyle = '#f4fbff'; for (let i = 0; i < W; i += 3) g.fillRect(i, seaY - 1 + Math.round(Math.sin(i / 9) * 1.6), 3, 2);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 26; k++) g.fillRect(Math.floor(rnd() * W), seaY + 5 + Math.floor(rnd() * (H - seaY - 6)), 6, 1);
    }
    const squares = tiles.map((t) => ({ t, st: mapStyleOf(t, th), r: { x: t.px, y: t.py, w: t.ps, h: t.ps } }));
    // roads: from every door to a main street that leaves the place at the bottom
    const plaza = squares.find((s) => ['plaza', 'entry', 'r_castle', 'r_town'].includes(s.st.kind));
    const noDoor = th.build === 'inside' ? [plaza && plaza.st.kind === 'entry' ? 'entry' : ''] : ['forest', 'water', 'plaza'].concat(plaza ? [plaza.st.kind] : []);
    const doors = squares.filter((s) => !noDoor.includes(s.st.kind) && !(s.st.kind === 'yard' && th.build === 'hut')).map((s) => ({ s, x: Math.round(s.r.x + s.r.w / 2), y: Math.round(s.r.y + s.r.h) }));
    const hubX = plaza ? Math.round(plaza.r.x + plaza.r.w / 2) : doors.length ? Math.round(doors.reduce((a, d) => a + d.x, 0) / doors.length) : Math.round(W / 2);
    const hubY = plaza ? Math.round(plaza.r.y + plaza.r.h - (plaza.st.kind === 'plaza' ? 4 : 0)) : doors.length ? Math.min(...doors.map((d) => d.y)) : Math.round(H / 2);
    const RW = th.rw;
    const roads = [];
    const seg = (x1, y1, x2, y2) => roads.push({ x: Math.min(x1, x2) - RW / 2, y: Math.min(y1, y2) - RW / 2, w: Math.abs(x2 - x1) + RW, h: Math.abs(y2 - y1) + RW });
    if (squares.length) {
      seg(hubX, hubY, hubX, th.sea ? seaY + Math.round((H - seaY) * 0.55) : H + RW); // on a beach the main walk ends as a pier
      for (const d of doors) {
        const lane = Math.min(seaY - 12, Math.round((d.y + 12) / 26) * 26 + 6); // neighbours share a street
        seg(d.x, d.y - 2, d.x, lane);
        seg(d.x, lane, hubX, lane);
      }
    }
    if (th.port) {
      const ship = (sx, sy, big) => { const L = big ? 34 : 16;
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(sx - 2, sy + 5, L + 4, 1);
        g.fillStyle = '#6b4423'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + L, sy); g.lineTo(sx + L - 4, sy + 5); g.lineTo(sx + 4, sy + 5); g.closePath(); g.fill();
        g.fillStyle = '#a9713c'; g.fillRect(sx + 1, sy, L - 2, 1);
        if (big) { g.fillStyle = '#4a3422'; g.fillRect(sx + 11, sy - 16, 1, 16); g.fillRect(sx + 23, sy - 13, 1, 13); g.fillStyle = '#f4f1ea'; g.fillRect(sx + 5, sy - 14, 13, 9); g.fillRect(sx + 19, sy - 11, 10, 7); g.fillStyle = '#d9d2bd'; g.fillRect(sx + 5, sy - 10, 13, 1); g.fillStyle = '#b0403a'; g.fillRect(sx + 12, sy - 18, 5, 2); }
        else { g.fillStyle = '#c99a5a'; g.fillRect(sx + 5, sy + 1, 6, 2); } };
      for (const fx of [0.2, 0.8]) { const pxr = Math.round(W * fx); if (Math.abs(pxr - hubX) < 34) continue;
        const pier = { x: pxr - 5, y: seaY - 6, w: 10, h: Math.round((H - seaY) * 0.62) + 6 }; g.fillStyle = '#8a6a3c'; g.fillRect(pier.x - 1, pier.y, pier.w + 2, pier.h + 1); mapRoad(g, pier, rnd, 'boardwalk');
        g.fillStyle = '#5a3a1e'; for (let j = pier.y + 6; j < pier.y + pier.h; j += 9) { g.fillRect(pier.x - 2, j, 2, 3); g.fillRect(pier.x + pier.w, j, 2, 3); }
        ship(fx < 0.5 ? pxr + 12 : pxr - 46, seaY + Math.round((H - seaY) * 0.3), true); }
      for (const fx of [0.38, 0.62, 0.94]) { const bxr = Math.round(W * fx); if (Math.abs(bxr - hubX) > 22) ship(bxr, seaY + Math.round((H - seaY) * (0.55 + rnd() * 0.25)), false); }
    }
    g.fillStyle = MAP_ROAD_EDGE[th.road] || '#6f7a5c'; for (const r of roads) g.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    for (const r of roads) mapRoad(g, r, rnd, th.road);
    const onRoad = (x, y, pad) => roads.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad + 8);
    const busy = (x, y, pad) => y > seaY - 10 || squares.some((s) => x > s.r.x - pad && x < s.r.x + s.r.w + pad && y > s.r.y - pad && y < s.r.y + s.r.h + pad + 6) || onRoad(x, y, pad);
    if (th.road === 'asphalt') { // a few parked cars
      for (const r of roads.filter((q) => q.w > 60).slice(0, 5)) { const cxr = Math.round(r.x + 14 + rnd() * (r.w - 34)), cyr = Math.round(r.y + 2);
        g.fillStyle = ['#d0463c', '#3f7fc8', '#f0b23e', '#f4f4f4', '#3a3f4a'][Math.floor(rnd() * 5)]; g.fillRect(cxr, cyr, 12, 6); g.fillStyle = '#bfe0f2'; g.fillRect(cxr + 3, cyr + 1, 6, 4); g.fillStyle = '#1d2230'; g.fillRect(cxr + 1, cyr + 6, 3, 1); g.fillRect(cxr + 8, cyr + 6, 3, 1); }
    }
    // small things where nothing else is
    for (let i = 0; i < 30; i++) {
      const x = 14 + Math.floor(rnd() * (W - 28)), y = 22 + Math.floor(rnd() * (H - 34));
      if (busy(x, y, 8)) continue;
      const k = rnd();
      if (th.build === 'inside') continue; // floors stay clear
      if (th.deco) { mapDeco(g, x, y, k, rnd, th); continue; }
      if (th.isles) {
        if (k < 0.55) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y, 6, 1); g.fillRect(x + 4, y + 3, 5, 1); }
        else if (k < 0.75) { g.fillStyle = '#ecd9a0'; g.beginPath(); g.ellipse(x, y, 8, 4, 0, 0, 7); g.fill(); g.fillStyle = '#6ab44c'; g.beginPath(); g.ellipse(x, y - 1, 5, 2, 0, 0, 7); g.fill(); mapDrawTree(g, x, y, 0.45, 'palm'); }
        else { g.fillStyle = '#6f7780'; g.beginPath(); g.moveTo(x - 4, y + 2); g.lineTo(x - 1, y - 5); g.lineTo(x + 2, y - 1); g.lineTo(x + 5, y + 2); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 5, y + 2, 11, 1); }
        continue;
      }
      if (th.lava) {
        if (k < 0.28) { g.fillStyle = 'rgba(255,120,40,.3)'; g.beginPath(); g.ellipse(x, y, 11, 6, 0, 0, 7); g.fill(); g.fillStyle = '#e0541e'; g.beginPath(); g.ellipse(x, y, 8, 4, 0, 0, 7); g.fill(); g.fillStyle = '#ffb43a'; g.beginPath(); g.ellipse(x - 1, y, 4, 2, 0, 0, 7); g.fill(); }
        else if (k < 0.55) mapDrawTree(g, x, y, 0.6, 'dead');
        else if (k < 0.82) { g.fillStyle = '#2a2430'; g.beginPath(); g.moveTo(x - 4, y + 2); g.lineTo(x - 1, y - 9); g.lineTo(x + 1, y - 3); g.lineTo(x + 3, y - 7); g.lineTo(x + 5, y + 2); g.closePath(); g.fill(); g.fillStyle = '#4f4658'; g.fillRect(x - 1, y - 8, 1, 6); }
        else { g.fillStyle = '#d9d2c4'; g.fillRect(x - 2, y - 2, 4, 3); g.fillRect(x - 1, y + 1, 2, 1); g.fillStyle = '#2a2430'; g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x + 1, y - 1, 1, 1); }
        continue;
      }
      if (th.build === 'region') {
        if (th.snow) { if (k < 0.5) mapDrawTree(g, x, y, 0.55, 'pine'); else { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 7, 2.5, 0, 0, 7); g.fill(); g.fillStyle = '#c9d6df'; g.fillRect(x - 5, y + 2, 10, 1); } }
        else if (th.trees[0] === 'palm') { if (k < 0.2) mapDrawTree(g, x, y, 0.6, 'palm'); else if (k < 0.6) { g.strokeStyle = '#c9a868'; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 6, 9, 3.6, 5.8); g.stroke(); } else { g.fillStyle = '#4f9a3a'; g.fillRect(x, y - 6, 2, 7); g.fillRect(x - 3, y - 3, 2, 3); g.fillRect(x - 3, y - 1, 3, 1); g.fillRect(x + 3, y - 5, 2, 3); g.fillRect(x + 2, y - 3, 3, 1); } }
        else if (k < 0.5) mapDrawTree(g, x, y, 0.5 + rnd() * 0.2, th.trees[Math.floor(rnd() * th.trees.length)]);
        else if (k < 0.8) { g.fillStyle = th.ground[2]; g.beginPath(); g.ellipse(x, y, 8, 4, 0, Math.PI, 0); g.fill(); g.fillStyle = th.ground[1]; g.beginPath(); g.ellipse(x - 1, y, 5, 2.5, 0, Math.PI, 0); g.fill(); }
        else { g.fillStyle = '#8a8a8a'; g.beginPath(); g.ellipse(x, y, 3, 2, 0, 0, 7); g.fill(); }
        continue;
      }
      if (th.build === 'cottage') {
        if (k < 0.4) mapDrawBush(g, x, y);
        else { const c = ['#f2f2f2', '#ffd24a', '#e87aa8', '#7ab0ff'][Math.floor(rnd() * 4)]; g.fillStyle = '#3d8f33'; g.fillRect(x, y, 1, 2); g.fillStyle = c; g.fillRect(x - 1, y - 1, 3, 1); g.fillRect(x, y - 2, 1, 3); }
      } else if (th.build === 'modern') {
        if (k < 0.35) mapDrawTree(g, x, y, 0.8, 'street');
        else if (k < 0.7) { g.fillStyle = '#2f3a4a'; g.fillRect(x, y - 10, 1, 11); g.fillRect(x - 1, y, 3, 1); g.fillStyle = '#ffe9a0'; g.fillRect(x - 1, y - 12, 3, 2); } // street lamp
        else { g.fillStyle = '#7a5232'; g.fillRect(x - 5, y, 10, 2); g.fillStyle = '#3a3f4a'; g.fillRect(x - 4, y + 2, 1, 2); g.fillRect(x + 3, y + 2, 1, 2); } // bench
      } else if (th.build === 'store') {
        if (k < 0.35) mapDrawTree(g, x, y, 0.8, 'planter');
        else if (k < 0.65) { g.fillStyle = '#7a5232'; g.fillRect(x - 5, y, 10, 2); g.fillStyle = '#3a3f4a'; g.fillRect(x - 4, y + 2, 1, 2); g.fillRect(x + 3, y + 2, 1, 2); }
        else { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + 2, 6, 2, 0, 0, 7); g.fill(); g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(x, y - 3, 5, 0, 7); g.fill(); g.fillStyle = '#3a3f4a'; g.fillRect(x, y - 3, 1, 6); } // cafe table
      } else if (th.build === 'hut') {
        if (k < 0.4) { const c = ['#e0564a', '#3f9fd8', '#f0b23e', '#7ac06a'][Math.floor(rnd() * 4)]; g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 2, y + 3, 8, 3, 0, 0, 7); g.fill();
          g.fillStyle = c; g.beginPath(); g.arc(x, y - 2, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 2); g.arc(x, y - 2, 7, 0, 0.8); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, y - 2); g.arc(x, y - 2, 7, 2.1, 2.9); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, y - 2); g.arc(x, y - 2, 7, 4.2, 5); g.closePath(); g.fill(); } // parasol
        else if (k < 0.65) { g.fillStyle = ['#e0564a', '#3f9fd8', '#f4f4f4'][Math.floor(rnd() * 3)]; g.fillRect(x - 3, y - 5, 6, 10); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 3, y - 2, 6, 1); g.fillRect(x - 3, y + 2, 6, 1); } // towel
        else { g.fillStyle = k < 0.85 ? '#f6b6a0' : '#fff'; g.fillRect(x, y, 2, 2); g.fillRect(x - 1, y + 1, 4, 1); } // shell
      } else {
        if (k < 0.3) { g.fillStyle = '#8f8a80'; g.fillRect(x - 1, y - 5, 2, 6); g.fillRect(x - 3, y - 8, 6, 3); g.fillRect(x - 2, y, 4, 2); g.fillStyle = '#ffe9a0'; g.fillRect(x - 1, y - 7, 2, 1); } // stone lantern
        else if (k < 0.55) { for (const dx of [-3, 0, 3]) { g.fillStyle = '#4f9a3a'; g.fillRect(x + dx, y - 12 - (dx ? 0 : 3), 1, 13 + (dx ? 0 : 3)); g.fillStyle = '#7ac06a'; g.fillRect(x + dx - 1, y - 9, 3, 1); g.fillRect(x + dx - 1, y - 5, 3, 1); } } // bamboo
        else if (k < 0.8) { g.fillStyle = '#8a8a8a'; g.beginPath(); g.ellipse(x, y, 4, 3, 0, 0, 7); g.fill(); g.fillStyle = '#a8a8a8'; g.fillRect(x - 2, y - 2, 3, 1); } // rock
        else { g.fillStyle = '#ffd3e2'; g.fillRect(x, y, 1, 1); g.fillRect(x + 3, y + 2, 1, 1); g.fillRect(x - 2, y + 3, 1, 1); } // fallen petals
      }
    }
    // the places, back to front
    squares.slice().sort((a, b) => a.r.y + a.r.h - (b.r.y + b.r.h)).forEach((s) => mapDrawPlace(g, s.r, s.st, seeded(s.t.id || s.t.n), th));
    for (const s of squares) if (th.level === 'town' && !['forest', 'water', 'plaza', 'farm', 'yard', 'market', 'cave', 'camp'].includes(s.st.kind) && rnd() < 0.7) {
      const side = rnd() < 0.5 ? s.r.x - 7 : s.r.x + s.r.w + 7, ty = s.r.y + s.r.h - 6;
      if (!busy(side, ty - 8, 2) && side > 12 && side < W - 12) mapDrawTree(g, Math.round(side), Math.round(ty), 0.85, th.trees[Math.floor(rnd() * th.trees.length)]);
    }
    // the edge of the map
    const edge = [];
    if (th.edge === 'none') { /* open country */ }
    else if (th.edge === 'walls') { // the outer walls of the building, with windows and the front door
      const T = 7;
      g.fillStyle = th.wallc; g.fillRect(0, 0, W, T); g.fillRect(0, H - T, W, T); g.fillRect(0, 0, T, H); g.fillRect(W - T, 0, T, H);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, 1); g.fillRect(0, 0, 1, H);
      if (th.dark) { g.fillStyle = '#f08a2e'; for (let i = 50; i < W - 40; i += 90) { g.fillRect(i, T, 2, 3); g.fillRect(i - 1, T + 3, 4, 1); } } // torches instead of windows
      else { g.fillStyle = th.floor === 'metal' ? '#49e0ff' : '#9fd0ee'; for (let i = 40; i < W - 50; i += 70) { g.fillRect(i, 2, 22, 3); if (Math.abs(i + 11 - hubX) > 40) g.fillRect(i, H - 5, 22, 3); }
        for (let j = 50; j < H - 50; j += 70) { g.fillRect(2, j, 3, 22); g.fillRect(W - 5, j, 3, 22); } }
      g.fillStyle = th.dark ? '#0f0d10' : th.floor === 'metal' ? '#2a3040' : '#a8443c'; g.fillRect(hubX - 9, H - T, 18, T); g.fillStyle = '#e8c860'; g.fillRect(hubX - 9, H - T, 1, T); g.fillRect(hubX + 8, H - T, 1, T); // front door
    }
    else if (th.edge === 'rampart') { // the town wall: battlements, corner towers and the gate where the main street leaves
      const T = 9, gx = squares.length ? hubX : Math.round(W / 2);
      const wallSeg = (x0, y0, w0, h0) => { g.fillStyle = '#2f333c'; g.fillRect(x0 - 1, y0 - 1, w0 + 2, h0 + 2); g.fillStyle = '#aeb1b8'; g.fillRect(x0, y0, w0, h0);
        g.fillStyle = '#8f939b'; if (w0 >= h0) { for (let i = x0 + 4; i < x0 + w0; i += 8) g.fillRect(i, y0, 1, h0); g.fillRect(x0, y0 + Math.floor(h0 / 2), w0, 1); g.fillStyle = '#cfd2d8'; for (let i = x0; i < x0 + w0 - 2; i += 6) g.fillRect(i, y0, 3, 2); }
        else { for (let j = y0 + 4; j < y0 + h0; j += 8) g.fillRect(x0, j, w0, 1); g.fillRect(x0 + Math.floor(w0 / 2), y0, 1, h0); g.fillStyle = '#cfd2d8'; for (let j = y0; j < y0 + h0 - 2; j += 6) g.fillRect(x0, j, 2, 3); } };
      wallSeg(0, 0, W, T); wallSeg(0, 0, T, H); wallSeg(W - T, 0, T, H); wallSeg(0, H - T, gx - 12, T); wallSeg(gx + 12, H - T, W - gx - 12, T);
      const tower = (tx, ty, rr) => { g.fillStyle = '#2f333c'; g.beginPath(); g.arc(tx, ty, rr + 1, 0, 7); g.fill(); g.fillStyle = '#b9bcc2'; g.beginPath(); g.arc(tx, ty, rr, 0, 7); g.fill(); g.fillStyle = '#8f939b'; g.beginPath(); g.arc(tx, ty, rr - 3, 0, 7); g.fill(); g.fillStyle = '#cfd2d8'; for (let a = 0; a < 6.2; a += 0.8) g.fillRect(Math.round(tx + Math.cos(a) * (rr - 1)) - 1, Math.round(ty + Math.sin(a) * (rr - 1)) - 1, 2, 2); };
      for (const [tx, ty] of [[8, 8], [W - 8, 8], [8, H - 8], [W - 8, H - 8]]) tower(tx, ty, 9);
      for (const [tx, ty] of [[Math.round(W / 2), 6], [6, Math.round(H / 2)], [W - 6, Math.round(H / 2)]]) tower(tx, ty, 6);
      for (const sgn of [-1, 1]) { g.fillStyle = '#2f333c'; g.fillRect(gx + sgn * 16 - 6, H - T - 6, 12, T + 6); g.fillStyle = '#b9bcc2'; g.fillRect(gx + sgn * 16 - 5, H - T - 5, 10, T + 5); g.fillStyle = '#cfd2d8'; for (let i = -5; i < 4; i += 4) g.fillRect(gx + sgn * 16 + i, H - T - 7, 2, 2); g.fillStyle = '#b0403a'; g.fillRect(gx + sgn * 16 - 1, H - T - 13, 1, 7); g.fillRect(gx + sgn * 16, H - T - 13, 5, 3); }
    }
    else if (th.edge === 'fence') { // a wooden fence around the land, open at the road
      const gx = squares.length ? hubX : Math.round(W / 2);
      g.fillStyle = '#8a5a2e'; for (let i = 6; i <= W - 6; i += 6) { g.fillRect(i, 5, 2, 6); if (Math.abs(i - gx) > 12) g.fillRect(i, H - 9, 2, 6); } for (let j = 8; j <= H - 8; j += 6) { g.fillRect(5, j, 2, 5); g.fillRect(W - 7, j, 2, 5); }
      g.fillStyle = '#a9713c'; g.fillRect(6, 7, W - 12, 1); g.fillRect(6, H - 7, gx - 18, 1); g.fillRect(gx + 12, H - 7, W - gx - 18, 1); g.fillRect(5, 8, 1, H - 16); g.fillRect(W - 6, 8, 1, H - 16);
      for (let x = 30; x < W - 20; x += 70 + Math.floor(rnd() * 40)) edge.push([x, 22 + rnd() * 3]);
    }
    else if (th.edge === 'sparse') { // open land: a tree here and there along the edge
      for (let x = 14; x < W; x += 34 + Math.floor(rnd() * 26)) { edge.push([x, 17 + rnd() * 5]); if (rnd() < 0.5 && (Math.abs(x - hubX) > 22 || !squares.length)) edge.push([x + 9, H - 3 - rnd() * 3]); }
      for (let y = 44; y < H - 14; y += 36 + Math.floor(rnd() * 26)) { edge.push([9 + rnd() * 4, y]); edge.push([W - 9 - rnd() * 4, y + 8]); }
    }
    else if (th.edge === 'ring') { // a ring of trees, open where the main street leaves
      for (let x = 8; x < W; x += 15) { edge.push([x + rnd() * 3, 16 + rnd() * 2]); if (Math.abs(x - hubX) > 16 || !squares.length) edge.push([x + rnd() * 3, H - 2 - rnd() * 2]); }
      for (let y = 30; y < H - 8; y += 15) { edge.push([8 + rnd() * 2, y + rnd() * 3]); edge.push([W - 8 - rnd() * 2, y + rnd() * 3]); }
      if (th.dense) { // deep forest: a second row behind the first
        for (let x = 15; x < W; x += 15) { edge.push([x + rnd() * 3, 30 + rnd() * 3]); if (Math.abs(x - hubX) > 26 || !squares.length) edge.push([x + rnd() * 3, H - 15 - rnd() * 2]); }
        for (let y = 38; y < H - 20; y += 15) { edge.push([21 + rnd() * 3, y + rnd() * 3]); edge.push([W - 21 - rnd() * 3, y + rnd() * 3]); }
      }
    } else if (th.sea) { // palms along the land side
      for (let x = 10; x < W; x += 26) edge.push([x + rnd() * 8, 17 + rnd() * 3]);
      for (let y = 40; y < seaY - 20; y += 30) { edge.push([9 + rnd() * 3, y + rnd() * 6]); edge.push([W - 9 - rnd() * 3, y + rnd() * 6]); }
    } else { // a street around the block
      const ring = [{ x: 0, y: 0, w: W, h: 9 }, { x: 0, y: H - 9, w: W, h: 9 }, { x: 0, y: 0, w: 9, h: H }, { x: W - 9, y: 0, w: 9, h: H }];
      g.fillStyle = MAP_ROAD_EDGE[th.road]; for (const r of ring) g.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      for (const r of ring) mapRoad(g, r, rnd, th.road);
    }
    edge.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => mapDrawTree(g, Math.round(x), Math.round(y), 1, th.trees[Math.floor(rnd() * th.trees.length)]));
  }

  // ---- ✨ a town from one description ----
  const MAP_MARK = '[[illustration-map';
  const mapEls = new Set(); // lines the NovelAI script wrote for the map (found by the page scan)
  function readMapAnswer(id) {
    const parts = [];
    let total = 0;
    const look = (el) => {
      const m = /^\[\[illustration-map:([\w-]+):(\d+)\/(\d+)\]\]\s?([\s\S]*)$/.exec(el.textContent.trim());
      if (m && m[1] === id) { parts[Number(m[2]) - 1] = m[4]; total = Number(m[3]); }
    };
    for (const el of [...mapEls]) { if (!el.isConnected) { mapEls.delete(el); continue; } look(el); }
    if (!total) return null;
    for (let k = 0; k < total; k++) if (typeof parts[k] !== 'string') return null;
    try { return JSON.parse(parts.join('')); } catch (e) { return null; }
  }
  // Without the AI: the places are picked out of the description by their words ("a market to the west").
  function mapPlacesFromWords(text, level) {
    const TABLE = mapKindTable(level);
    const out = [];
    const used = new Set();
    for (const raw of String(text || '').split(/[,.;\n]|\band\b|\bwith\b/i)) {
      const part = raw.trim();
      if (!part) continue;
      const hit = TABLE.map(([k, re]) => ({ k, m: re.exec(part) })).filter((x) => x.m).sort((a, b) => a.m.index - b.m.index)[0];
      if (!hit) continue;
      const before = part.slice(0, hit.m.index).replace(/\b(a|an|the|there|is|are|has|have|its|some|one|two|small|big|large|little|town|village|city|of|in|at|on|to|near|by|beside|next)\b/gi, ' ')
        .replace(/\b(north|south|east|west|cent(er|re)|middle|left|right|top|bottom)(ern)?\b/gi, ' ').trim().split(/\s+/).filter(Boolean).slice(-2).join(' ');
      let name = (before + ' ' + hit.m[0]).trim().replace(/\s+/g, ' ');
      name = name.charAt(0).toUpperCase() + name.slice(1);
      if (used.has(name.toLowerCase())) continue;
      used.add(name.toLowerCase());
      const w = /\bwest|left\b/i.test(part), e = /\beast|right\b/i.test(part), n = /\bnorth|top\b/i.test(part), s = /\bsouth|bottom\b/i.test(part), c = /cent(er|re)|middle/i.test(part);
      out.push([name, hit.k, w ? 1 : e ? 5 : c ? 3 : 0, n ? 1 : s ? 4 : c ? 2 : 0, /\b(big|large|huge|great|grand)\b/i.test(part) ? 'L' : /\b(small|tiny|little)\b/i.test(part) ? 'S' : 'M', part.slice(0, 80)]);
    }
    return out.slice(0, 12);
  }

  // ---------------------------------------------------------------
  // 📜 Quests: when the story gives you enemies to defeat ("defeat the thugs around here"), the NovelAI script reads it
  // into a quest and the enemies come onto the map. Beating them in fights counts the quest down. Kept per story.
  //   quest = { id, title, enemy, count, left, str, giver, at, done }
  // ---------------------------------------------------------------
  const QUEST = { max: 3, bonus: (q) => 20 * q.count, wait: 45000 };
  const QUEST_WORDS = /\b(defeat|beat up|fight off|fight them|drive (?:them |it )?(?:off|out|away)|get rid of|deal with|take care of|take (?:them |him |her )?(?:down|out)|kill|slay|hunt(?: down)?|clear out|wipe out|chase (?:off|away)|bounty|ambush(?:ed)?|attack(?:s|ed|ing)?|surround(?:s|ed)?|block(?:s|ed)? (?:the|your|her|his) (?:way|path|road))\b/i;
  // …and words that sound like an errand: someone to go and talk to, something to bring to someone (needs script 3.30+)
  const ERRAND_WORDS = /\b((?:talk|speak) (?:to|with)|go (?:and )?(?:see|find|talk|ask)|deliver|(?:bring|take|carry|give|hand) (?:it|this|that|the|these|those|him|her|them)\b[^.!?]{0,60}\bto\b|look(?:ing)? for\b|report (?:back )?to|(?:letter|package|parcel|message|note) for\b|needs? to (?:see|meet|find|talk)|wants? to (?:see|meet|talk)|(?:is|are) (?:looking|waiting|asking) for you|should (?:see|meet|find|visit))/i;
  const ERRAND = { talk: { money: 15, exp: 10 }, deliver: { money: 30, exp: 20 } };
  const questIsErrand = (q) => q.kind === 'talk' || q.kind === 'deliver';
  const questProper = (q) => /^\p{Lu}/u.test(q.who || '') && !/^(The|A|An)\s/.test(q.who || ''); // "Tom", not "the blacksmith"
  // 🗺 Stats, inventory and quests belong to the map (its top map), not only to the story key: the map is found even when
  // the story key is not (the script panel closed, the story text off the page), and a saved game carries them with it.
  const ownCache = { at: 0, root: '', story: '' };
  function gameRoot() {
    if (Date.now() - ownCache.at < 1500) return ownCache.root;
    let root = '', story = '';
    try {
      const st = mapStore();
      let r = mapRec(st);
      for (let n = 0; r && r.parent && n < 20; n++) { const up = st.list.find((x) => x.id === r.parent); if (!up) break; r = up; }
      if (r) { root = r.id; story = r.story || ''; }
    } catch (e) { root = ''; }
    ownCache.at = Date.now(); ownCache.root = root; ownCache.story = story;
    return root;
  }
  // the story this map belongs to: the open story's key, or else the one written on the map
  const ownStory = () => (gameRoot() ? ownCache.story : '') || storyKey() || '';
  function ownSlot(kind) {
    const root = gameRoot();
    const k = storyKey() || ownCache.story || '';
    if (!root) return kind + ':' + (k || 'none');
    const slot = kind + ':map:' + root;
    if (GM_getValue(slot, undefined) === undefined) { // first time: what this story had so far moves along with its map
      for (const from of [ownCache.story, k, 'none']) { // the map's own story first: the open story's key can be a passing one
        const old = from ? GM_getValue(kind + ':' + from, undefined) : undefined;
        if (old !== undefined && old !== null) { GM_setValue(slot, old); break; }
      }
    }
    return slot;
  }
  const ownDrop = () => { ownCache.at = 0; };
  // written to the map's slot, and a copy under the story, so a new top map in this story starts from where you are
  const ownSet = (kind, v) => { GM_setValue(ownSlot(kind), v); const k = ownStory(); if (k && gameRoot()) GM_setValue(kind + ':' + k, v); };
  const questSlot = () => ownSlot('quests');
  const getQuests = () => { const v = GM_getValue(questSlot(), null); return Array.isArray(v) ? v : []; };
  const questWatch = new Set();
  const questBeaten = new Set(); // the map people who were beaten: they are the ones to leave
  const setQuests = (list) => { ownSet('quests', list.slice(-12)); for (const fn of [...questWatch]) { try { fn(); } catch (e) { questWatch.delete(fn); } } };
  const questsOpen = () => getQuests().filter((q) => !q.done && q.left > 0);
  const questPlural = (q) => (q.count > 1 ? (/(s|x|ch|sh)$/.test(q.enemy) ? q.enemy + (/(ves|ies|men)$/.test(q.enemy) || /s$/.test(q.enemy) ? '' : 'es') : q.enemy + 's') : q.enemy);
  function questTell(msg) { tellViewer(msg); if (mapUi && mapUi.say) mapUi.say(msg); }
  function questAdd(a) {
    if (a.kind === 'talk' || a.kind === 'deliver') { // 💬 📦 go to someone
      const who = String(a.who || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!who) return null;
      const all = getQuests();
      if (all.some((q) => !q.done && questIsErrand(q) && String(q.who).toLowerCase() === who.toLowerCase())) return null;
      if (all.filter((q) => !q.done).length >= QUEST.max) return null;
      const item = a.kind === 'deliver' ? String(a.item || '').trim().slice(0, 40) : '';
      const q = { id: 'q' + Date.now().toString(36), kind: a.kind, who, item, title: String(a.title || (a.kind === 'deliver' ? 'Bring ' + (item || 'it') + ' to ' + who : 'Talk to ' + who)).slice(0, 50),
        count: 1, left: 1, str: 0, giver: String(a.giver || '').slice(0, 40), at: Date.now(), done: 0 };
      all.push(q);
      setQuests(all);
      questTell('📜 New quest: ' + q.title + ' – ' + who + ' is marked ❗ on the map. ' + (a.kind === 'deliver' ? 'Bring it' : 'Talk') + ' to them for +' + ERRAND[a.kind].money + ' 💰 and +' + ERRAND[a.kind].exp + ' exp.');
      return q;
    }
    const enemy = String(a.enemy || '').toLowerCase().replace(/[^a-z' -]/g, '').trim().slice(0, 30);
    if (!enemy) return null;
    const list = getQuests();
    if (list.some((q) => !q.done && q.enemy === enemy)) return null; // that one is running already
    if (list.filter((q) => !q.done).length >= QUEST.max) return null;
    const count = Math.max(1, Math.min(5, Math.round(a.count) || 3));
    const q = { id: 'q' + Date.now().toString(36), title: String(a.title || 'Defeat the ' + enemy).slice(0, 50), enemy, count, left: count,
      str: Math.max(1, Math.min(5, Math.round(a.str) || 2)), giver: String(a.giver || '').slice(0, 40), at: Date.now(), done: 0 };
    list.push(q);
    setQuests(list);
    questTell('📜 New quest: ' + q.title + ' – ' + q.count + ' ' + questPlural(q) + ' (💪 ' + q.str + ' each) are on the map. Beat them all for +' + QUEST.bonus(q) + ' 💰.');
    return q;
  }
  function questHit(id) { // one of its enemies was beaten
    const list = getQuests();
    const q = list.find((x) => x.id === id);
    if (!q || q.done) return null;
    q.left = Math.max(0, q.left - 1);
    if (!q.left) q.done = Date.now();
    setQuests(list);
    return { quest: q, done: !!q.done };
  }
  function questDrop(id) { setQuests(getQuests().filter((q) => q.id !== id)); }
  // The errand quest a person is the goal of (by the mark the map gave them, or by their name).
  function questFor(p) {
    const n = String((p && p.n) || '').trim().toLowerCase();
    return questsOpen().find((q) => questIsErrand(q) && ((p && p.goal === q.id) || (questProper(q) && n && n === String(q.who).trim().toLowerCase()))) || null;
  }
  function questDeliver(id) { // you reached the person: the quest is done, with its reward
    const list = getQuests();
    const q = list.find((x) => x.id === id);
    if (!q || q.done || !questIsErrand(q)) return null;
    q.left = 0; q.done = Date.now();
    const r = ERRAND[q.kind];
    const v = rpgGet();
    const up = rpgAddExp(v, r.exp);
    rpgSet({ ...v, money: v.money + r.money, lvl: up.lvl, exp: up.exp });
    setQuests(list);
    return { quest: q, money: r.money, exp: r.exp, lvlUp: up.lvl > v.lvl ? up.lvl : 0, learned: up.learned };
  }
  // Asks the script whether a piece of the story holds a quest. force: asked by hand (no keyword needed).
  let questAskedAt = 0, questAsking = false;
  const questSeen = new Set();
  function questScan(text, force) {
    const t = String(text || '').trim();
    if (questAsking || t.length < 30) return false;
    if (!scriptAtLeast(3, 29)) { if (force) questTell('📜 Quests need Story Illustrator 3.29 or newer – import the newest script.'); return false; }
    const key = squash(t).slice(-200);
    if (!force) {
      if (!(QUEST_WORDS.test(t) || (scriptAtLeast(3, 30) && ERRAND_WORDS.test(t))) || questSeen.has(key) || Date.now() - questAskedAt < QUEST.wait) return false;
      if (getQuests().filter((q) => !q.done).length >= QUEST.max) return false;
    }
    questSeen.add(key);
    questAskedAt = Date.now();
    questAsking = true;
    const id = 'q' + Date.now().toString(36);
    // (a moment later, so the script is done planning the picture of this text)
    setTimeout(() => {
      if (!sendCastRequest({ quest: { id, text: t.slice(-1200) } })) { questAsking = false; if (force) questTell('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = readMapAnswer(id);
        if (!ans && n < 80) return;
        clearInterval(timer);
        questAsking = false;
        if (ans && ans.quest) { if (!questAdd(ans) && force) questTell('📜 That quest is already running, or three quests are open already.'); }
        else if (force) questTell(ans && ans.err ? '📜 No quest read: ' + ans.err + '.' : ans ? '📜 The AI found no task in the latest text.' : '📜 The NovelAI script did not answer.');
      }, 500);
    }, force ? 50 : 6000);
    return true;
  }
  const questLatestText = () => { const sc = getScenes(); return sc.length ? String(sc[sc.length - 1].t || '') : String(storyText() || '').slice(-1200); };
  function questAddByHand(win) {
    const t = (win || window).prompt('Who must be defeated, and how many? For example: 3 thugs', '3 ');
    const m = /^\s*(\d+)?\s*(.+?)\s*$/.exec(t || '');
    if (!m || m[2].length < 2) return;
    const count = Math.max(1, Math.min(5, parseInt(m[1] || '3', 10)));
    let enemy = m[2].toLowerCase().replace(/^(the|some|a|an)\s+/, '');
    if (count > 1 && /[^s]s$/.test(enemy) && !/(ss|us)$/.test(enemy)) enemy = enemy.replace(/ies$/, 'y').replace(/ves$/, 'f').replace(/(ch|sh|x)es$/, '$1').replace(/s$/, '');
    if (!questAdd({ enemy, count, title: 'Defeat the ' + m[2].toLowerCase().replace(/^(the|some|a|an)\s+/, '') })) questTell('📜 That quest is already running, or three quests are open already.');
  }

  // ---------------------------------------------------------------
  // ⚔️ Fights, on the map and in the scene view: melee, ranged and magic skills in a triangle. Kept per story:
  //   💪 Strength – your life points and damage in a fight (HP is full again in every fight)
  //   💰 Money    – won in fights, spent on training (+1 Strength)
  //   your skill's type – melee, ranged or magic
  // ---------------------------------------------------------------
  // The numbers of a fight. Strength is the one thing you train: it gives life points and damage.
  //   you:      100 HP at Strength 3 (±8 per point), damage 14 + 2 × Strength
  //   opponent: 76 + 8 × strength HP, damage 15 + 2 × strength
  //   a party member: 60 HP, damage 12
  // Every hit varies by ±40 %. Types: a strong type deals double, a weak one half, the same type normal.
  // Balanced by simulation (even types): an opponent of your own strength is beaten about 6 times in 10, one point
  // stronger about 1 in 4, one point weaker about 9 in 10. A weak type against an equal opponent is as good as lost.
  const RPG = { str: 3, money: 20, train: (s) => 20 * s, reward: (foe) => 10 * foe, party: 0, swing: 0.4, retype: 20,
    hp: (s) => Math.max(60, 100 + 8 * (s - 3)), dmg: (s) => 14 + 2 * s, foeHp: (s) => 76 + 8 * s, foeDmg: (s) => 15 + 2 * s, allyHp: 60, allyDmg: 12,
    gang: [1, 0.8, 0.7], gangPay: [1, 1.5, 2],
    atkCd: 1500, defCd: 1100, shield: 400, fire: 1700, flyMin: 450, flyMax: 1500,
    fierce: 0.22, fiercePow: 1.6,
    // 🎲 Dice (the default; ⏱ timed fights can be switched back on in 📊 Stats): one roll of d20 + your bonus against a
    // target. A fight's target is 3 + 3 × the opponent's strength (+2 for every extra enemy), an attempt's 6 + 3 × its
    // difficulty. A 1 always fails, a 20 always works. Your bonus: the stat + weapon tier + 1 per two levels, ±3 for a strong
    // or weak type, −2 for each wound on that stat, −2 when badly hurt (❤️ at 30 % or less).
    dice: { fight: (s) => 3 + 3 * s, task: (d) => 6 + 3 * d, crowd: 2, edge: 3, wound: 2, hurt: 2, low: 0.3 },
    // ❤️ HP stays between fights: a clear win (by 5 or more) costs 0.4 × the enemies' damage, a close one 1 ×, a loss 2 ×.
    // 🛏 An inn bed (10 💰) gives it all back and heals every wound; resting a while gives half of what is missing.
    inn: 10, rob: 0.25, potion: 40 }; // ⏱ in ms: cooldown of Attack and of Defend, how long the guard stays up, how often an enemy shoots, how long a shot flies (each shot at a random speed between the two). 💥 fierce: the chance that a shot cannot be blocked, and how much harder it hits – luck, so a fight can be lost // 👥 2 or 3 enemies at once: each has that share of their HP and damage, and the win pays that much more
  // ⚔️ Melee beats 🏹 Ranged, 🏹 Ranged beats ✨ Magic, ✨ Magic beats ⚔️ Melee.
  const TYPES = [['melee', '⚔️', 'Melee'], ['ranged', '🏹', 'Ranged'], ['magic', '✨', 'Magic'],
    ['strength', '💪', 'Strength'], ['intelligence', '🧠', 'Intelligence'], ['charisma', '💬', 'Charisma'], ['dexterity', '🤸', 'Dexterity']]; // 3–6: the stat of an attempt (no strong or weak)
  const typeMult = (a, b) => (a > 2 || b > 2 || a === b ? 1 : (a + 1) % 3 === b ? 2 : 0.5); // attacker a against defender b
  // 📊 Four stats. Each grows by being used (its own experience) or by training for money.
  //   💪 Strength: your HP and melee damage · feats of force      🧠 Intelligence: magic damage · puzzles and knowledge
  //   💬 Charisma: persuading, charming, bargaining               🤸 Dexterity: ranged damage · sneaking, stealing, climbing
  // 🎯 An attempt ("persuade Tom to let you in") is played as the same timing game as a fight, with the stat that fits.
  const STATS = [
    { k: 'str', icon: '💪', n: 'Strength', verb: 'Push', does: 'your HP and melee damage; forcing, lifting, breaking' },
    { k: 'int', icon: '🧠', n: 'Intelligence', verb: 'Think', does: 'magic damage; solving, studying, noticing' },
    { k: 'cha', icon: '💬', n: 'Charisma', verb: 'Talk', does: 'persuading, charming, bargaining, bluffing' },
    { k: 'dex', icon: '🤸', n: 'Dexterity', verb: 'Move', does: 'ranged damage; sneaking, stealing, climbing, dodging' },
  ];
  const STAT = { need: (v) => 30 * v, exp: (d) => 15 * d, ofType: ['str', 'dex', 'int'] }; // exp for one more point; exp for a win; the stat behind melee / ranged / magic
  const STAT_WORDS = [
    /\b(push|pull|lift|carry|break|smash|force|pry|wrestl|overpower|shove|drag|kick (?:down|in|open)|hold (?:back|down)|bend|tear|arm.?wrestl|intimidat|threaten)/i,
    /\b(solve|decipher|decode|read|study|research|investigat|examin|inspect|analy[sz]e|figure out|work out|recall|remember|identif|recogni[sz]e|translate|repair|fix|craft|brew|hack|deduce|notice|search|find (?:out|a clue)|puzzle|riddle)/i,
    /\b(persuad|convinc|charm|flirt|seduc|bargain|haggl|negotiat|bluff|lie to|deceiv|trick|calm|comfort|reassur|beg|plead|ask|talk (?:\w+ )?into|sweet.?talk|flatter|impress|befriend|inspire|rally|bribe|distract)/i,
    /\b(sneak|steal|pickpocket|pick (?:the|a|his|her|their)? ?(?:lock|pocket)|lockpick|climb|dodge|jump|leap|hide|slip|balance|catch|grab|snatch|tiptoe|creep|vault|swing|juggle|disarm|untie|escape|squeeze|run|chase|outrun)/i,
  ];
  const statGuess = (text) => { for (const i of [2, 3, 1, 0]) if (STAT_WORDS[i].test(String(text || ''))) return i; return -1; };
  function statAdd(v, k, gain) { // v with `gain` experience added to stat k: { v, up } – up = the new value when it rose
    let val = v[k], exp = ((v.sx && v.sx[k]) || 0) + gain;
    while (exp >= STAT.need(val)) { exp -= STAT.need(val); val++; }
    return { v: { ...v, [k]: val, sx: { ...(v.sx || {}), [k]: exp } }, up: val > v[k] ? val : 0 };
  }
  const typeWord = (m) => (m > 1 ? 'strong ×2' : m < 1 ? 'weak ×½' : 'even');
  const TYPE_WORDS = [
    /\b(knight|warrior|sword|blade|guard|soldier|smith|fighter|thug|bandit|brute|axe|spear|barbarian|monk|brawler|pirate|samurai|wolf|wolves|bear|boar|orc|goblin|ogre|troll|zombie|skeleton|rat)/i,
    /\b(archer|bow|hunter|ranger|gun|rifle|pistol|sniper|crossbow|sling|thrower|scout|marksman|ninja|shinobi|kunai|shuriken|dart|spider|harpy|bat)/i,
    /\b(mage|wizard|witch|sorcer|warlock|priest|cleric|healer|shaman|druid|staff|wand|spell|magic|alchem|necromanc|scholar|sage|medic|ghost|spirit|demon|slime|fairy|elemental)/i,
  ];
  // The damage type of someone's skill: from what is known about them (job, Lorebook look), else settled by their name.
  function fighterType(name, text) {
    const t = String(text || '') + ' ' + String(name || '');
    for (let i = 2; i >= 0; i--) if (TYPE_WORDS[i].test(t)) return i;
    let h = 0;
    for (const ch of String(name || 'x').toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h % 3;
  }
  const castLook = (name) => { const cd = readCastData() || (lb && lb.castData) || null; const c = cd && (cd.c || []).find((x) => String(x.n || '').trim().toLowerCase() === String(name || '').trim().toLowerCase()); return c ? String(c.l || '') + ' ' + String(c.o || '') : ''; };
  const foeType = (q) => (q.beast && BEAST_BY[q.beast] ? BEAST_BY[q.beast].type : fighterType(q.n, (q.job || '') + ' ' + (q.lore ? mapHintFor(q.n).a : '') + ' ' + castLook(q.n)));
  // 🛡 Your party: the characters who are in the scene with you (the story's cast, as the script reads it). Each fights
  // with a skill of their own type.
  function partyNow(foe) {
    if (!RPG.party) return []; // you fight alone: the scene's cast is not a party (the AI sometimes lists an enemy there)
    const cd = readCastData() || (lb && lb.castData) || null;
    if (!cd) return [];
    const hero = String(cd.hero || '').trim().toLowerCase();
    const out = [];
    for (const c of cd.c || []) {
      const n = String((c && c.n) || '').trim();
      const key = n.toLowerCase();
      if (!n || key === hero || key === String(foe.n).trim().toLowerCase() || out.some((a) => a.n.toLowerCase() === key)) continue;
      out.push({ n, hp: RPG.allyHp, max: RPG.allyHp, dmg: RPG.allyDmg, type: fighterType(n, String(c.l || '') + ' ' + String(c.o || '') + ' ' + mapHintFor(n).a) });
      if (out.length >= RPG.party) break;
    }
    return out;
  }
  const rpgSlot = () => ownSlot('rpg');
  const heroTypeGuess = () => { const cd = readCastData() || (lb && lb.castData) || null; const n = (cd && cd.hero) || ''; return fighterType(n || 'you', castLook(n) + ' ' + mapHintFor(n).a); };
  const rpgGet = () => { const v = GM_getValue(rpgSlot(), null) || {}; const o = { str: Math.max(1, v.str || RPG.str), money: Math.max(0, v.money === undefined ? RPG.money : v.money), foes: v.foes || {},
    type: v.type === 0 || v.type === 1 || v.type === 2 ? v.type : heroTypeGuess(),
    w: Math.max(0, Math.min(5, v.w | 0)), a: Math.max(0, Math.min(5, v.a | 0)), // 🎒 weapon and armor tier
    lvl: Math.max(1, v.lvl | 0), exp: Math.max(0, v.exp | 0), // ⭐ level and experience
    int: Math.max(1, v.int || RPG.str), cha: Math.max(1, v.cha || RPG.str), dex: Math.max(1, v.dex || RPG.str), sx: v.sx || {} }; // 📊 the other stats, and each stat's experience
    o.cls = v.cls || ''; o.wk = v.wk || ''; o.ak = v.ak || ''; o.wn = v.wn || ''; o.an = v.an || '';
    { const cl = classOf(o); if (cl) { if (!cl.w.includes(o.wk)) { o.wk = cl.w[0]; o.wn = ''; } if (!cl.a.includes(o.ak)) { o.ak = cl.a[cl.a.length - 1]; o.an = ''; } o.type = WEAPONS[o.wk].t; } else { o.cls = ''; } }
    o.cond = Array.isArray(v.cond) ? v.cond.filter((c) => c && STATS.some((x) => x.k === c.k)).slice(0, 6) : []; // 🩹 wounds: −2 on that stat's rolls until you rest
    const max = heroHp(o);
    o.hp = typeof v.hp === 'number' ? Math.max(1, Math.min(max, Math.round(v.hp))) : max; // ❤️ stays between fights
    return o; };
  const rpgWatch = new Set(); // whoever shows the numbers
  const rpgSet = (v) => { ownSet('rpg', v); for (const fn of [...rpgWatch]) { try { fn(); } catch (e) { rpgWatch.delete(fn); } } };
  const foeStr = (q) => { if ((q.foe || q.gang || q.beast) && q.s) return q.s; const f = rpgGet().foes[String(q.n).toLowerCase()]; return f || (q.lore ? 2 : 1) + (parseInt(hashStr(String(q.n)), 36) || String(q.n).length) % 3; };
  const foeLine = (q) => { const s = foeStr(q), t = foeType(q), m = typeMult(rpgGet().type, t); return { s, t, m, short: '💪 ' + s + ' · ' + TYPES[t][1], long: RPG.foeHp(s) + ' HP, ' + TYPES[t][2] + ' ' + TYPES[t][1] + ' – your ' + TYPES[rpgGet().type][2] + ' is ' + typeWord(m) + ' against it' }; };
  // 🎒 Gear: a weapon (more damage) and an armor (more HP), five tiers each, bought one tier after the other.
  // The weapon follows your skill: the same tier is a sword for Melee, a bow for Ranged, a staff for Magic.
  const GEAR = {
    weapon: { icon: '🗡', plus: [0, 3, 6, 10, 14, 19], price: [0, 40, 90, 160, 250, 360], unit: 'damage',
      names: [['Fists', 'Wooden club', 'Iron sword', 'Steel sword', 'Knight\'s blade', 'Dragon blade'],
        ['Thrown stones', 'Sling', 'Short bow', 'Longbow', 'Crossbow', 'Elven bow'],
        ['Sparks', 'Apprentice wand', 'Oak staff', 'Crystal staff', 'Arcane staff', 'Archmage staff']] },
    armor: { icon: '🛡', plus: [0, 12, 26, 42, 60, 80], price: [0, 30, 70, 130, 210, 310], unit: 'HP',
      names: ['Plain clothes', 'Padded cloth', 'Leather armor', 'Chain mail', 'Plate armor', 'Dragon scale'] },
  };
  // 🎭 Classes (RPG Maker style). A class decides which weapons and armor you can use and gives +2 on every roll of its
  // skill stat. The weapon decides the attack: its type (melee / ranged / magic) and the stat it rolls (a dagger rolls
  // Dexterity, an axe Strength, a staff Intelligence, a lute Charisma). Tiers (★ 1–5) and prices stay as in GEAR – a
  // class only gives them names. Armor weight: robe 0.6 × the armor's HP, light 0.8 ×, medium 1 ×, heavy 1.3 × but −2 on
  // Dexterity rolls. Without a class everything works as before (the skill's type and the old gear names).
  const WEAPONS = {
    sword: { n: 'Sword', t: 0, k: 'str', names: ['Bare hands', 'Rusty sword', 'Iron sword', 'Steel sword', 'Knight\'s blade', 'Dragon blade'] },
    axe: { n: 'Axe', t: 0, k: 'str', names: ['Bare hands', 'Hatchet', 'Iron axe', 'Steel battleaxe', 'Runed axe', 'Dragon cleaver'] },
    spear: { n: 'Spear', t: 0, k: 'str', names: ['Bare hands', 'Wooden spear', 'Iron spear', 'Steel halberd', 'Runed lance', 'Dragon lance'] },
    mace: { n: 'Mace', t: 0, k: 'str', names: ['Bare hands', 'Wooden club', 'Iron mace', 'Steel flail', 'Blessed mace', 'Holy hammer'] },
    dagger: { n: 'Dagger', t: 0, k: 'dex', names: ['Bare hands', 'Rusty knife', 'Iron dagger', 'Steel stiletto', 'Shadow dagger', 'Assassin\'s fang'] },
    rapier: { n: 'Rapier', t: 0, k: 'dex', names: ['Bare hands', 'Practice foil', 'Iron rapier', 'Steel rapier', 'Duelist\'s rapier', 'Starlight rapier'] },
    fists: { n: 'Fist weapon', t: 0, k: 'str', names: ['Bare hands', 'Hand wraps', 'Iron knuckles', 'Steel claws', 'Tiger claws', 'Dragon fists'] },
    bow: { n: 'Bow', t: 1, k: 'dex', names: ['Thrown stones', 'Sling', 'Short bow', 'Longbow', 'Elven bow', 'Wind bow'] },
    crossbow: { n: 'Crossbow', t: 1, k: 'dex', names: ['Thrown stones', 'Hand crossbow', 'Light crossbow', 'Heavy crossbow', 'Repeating crossbow', 'Siege crossbow'] },
    staff: { n: 'Staff', t: 2, k: 'int', names: ['Sparks', 'Walking staff', 'Oak staff', 'Crystal staff', 'Arcane staff', 'Archmage staff'] },
    wand: { n: 'Wand', t: 2, k: 'int', names: ['Sparks', 'Apprentice wand', 'Ash wand', 'Crystal wand', 'Runed wand', 'Wand of stars'] },
    instrument: { n: 'Instrument', t: 2, k: 'cha', names: ['Humming', 'Old lute', 'Fine lute', 'Silver harp', 'Enchanted lyre', 'Harp of ages'] },
  };
  const ARMORS = {
    robe: { n: 'Robe', hp: 0.6, names: ['Plain clothes', 'Linen robe', 'Wool robe', 'Silk robe', 'Runed robe', 'Archmage robe'] },
    light: { n: 'Light armor', hp: 0.8, names: ['Plain clothes', 'Padded vest', 'Leather armor', 'Studded leather', 'Shadow leather', 'Night silk armor'] },
    medium: { n: 'Medium armor', hp: 1, names: ['Plain clothes', 'Hide armor', 'Chain shirt', 'Scale mail', 'Enchanted mail', 'Dragon scale'] },
    heavy: { n: 'Heavy armor', hp: 1.3, dex: -2, names: ['Plain clothes', 'Ring mail', 'Chain mail', 'Plate armor', 'Enchanted plate', 'Dragon plate'] },
  };
  const CLASSES = [
    { id: 'warrior', n: 'Warrior', icon: '⚔️', w: ['sword', 'axe', 'spear', 'mace'], a: ['light', 'medium', 'heavy'], skill: 'str', about: 'front-line fighter; any blade, axe, spear or mace, any armor' },
    { id: 'paladin', n: 'Paladin', icon: '🛡️', w: ['sword', 'mace'], a: ['medium', 'heavy'], skill: 'cha', about: 'holy knight; sword or mace, heavy armor, a commanding presence' },
    { id: 'assassin', n: 'Assassin', icon: '🗡️', w: ['dagger'], a: ['light'], skill: 'dex', about: 'silent killer from the shadows; daggers and light armor only' },
    { id: 'ranger', n: 'Ranger', icon: '🏹', w: ['bow', 'crossbow', 'dagger'], a: ['light', 'medium'], skill: 'dex', about: 'hunter and scout; bows, crossbows and a knife' },
    { id: 'mage', n: 'Mage', icon: '🔮', w: ['staff', 'wand'], a: ['robe'], skill: 'int', about: 'spellcaster and scholar; staffs and wands, robes only' },
    { id: 'cleric', n: 'Cleric', icon: '🕯️', w: ['mace', 'staff'], a: ['robe', 'light', 'medium'], skill: 'int', about: 'priest and healer; mace or staff, up to medium armor' },
    { id: 'monk', n: 'Monk', icon: '👊', w: ['fists', 'spear'], a: ['robe', 'light'], skill: 'str', about: 'martial artist; fists or a spear, robes or light armor' },
    { id: 'bard', n: 'Bard', icon: '🎻', w: ['instrument', 'rapier', 'dagger'], a: ['light'], skill: 'cha', about: 'performer and charmer; songs as magic, rapier or dagger, light armor' },
  ];
  const CLASS_SKILL = 2; // +2 on every roll of the class's skill stat
  const classOf = (v) => (v && v.cls ? CLASSES.find((c) => c.id === v.cls) || null : null);
  // the stat behind your attack: the weapon's (with a class), else the skill's
  const heroStat = (v) => (classOf(v) ? WEAPONS[v.wk].k : STAT.ofType[v.type]);
  // a gear name: with a class by weapon kind / armor weight (or the name of the thing you equipped from your bag)
  const gearName = (kind, tier, vt) => {
    const v = vt && typeof vt === 'object' ? vt : null;
    if (v && classOf(v)) {
      if (kind === 'weapon') return v.wn && tier === v.w ? v.wn : WEAPONS[v.wk].names[tier];
      return v.an && tier === v.a ? v.an : ARMORS[v.ak].names[tier];
    }
    const type = v ? v.type : vt;
    return kind === 'weapon' ? GEAR.weapon.names[type][tier] : GEAR.armor.names[tier];
  };
  // things found in the story that can be worn or wielded: their kind and a tier from the words
  const GEAR_WORDS = [[/cross\s*bow/i, 'crossbow'], [/\bbow\b|longbow|shortbow/i, 'bow'], [/dagger|knife|stiletto|dirk|kunai|tanto/i, 'dagger'], [/rapier|\bfoil\b|epee|épée/i, 'rapier'],
    [/sword|blade|sabre|saber|katana|scimitar|cutlass/i, 'sword'], [/\baxe|hatchet|cleaver/i, 'axe'], [/spear|lance|halberd|pike|trident|glaive/i, 'spear'], [/mace|hammer|club|flail|morning\s*star/i, 'mace'],
    [/knuckle|claws?\b|cestus/i, 'fists'], [/staff|stave/i, 'staff'], [/wand/i, 'wand'], [/lute|harp|lyre|flute|violin|fiddle|mandolin|ocarina/i, 'instrument']];
  const ARMOR_WORDS = [[/robe|vestment/i, 'robe'], [/plate|cuirass|breastplate|full armou?r/i, 'heavy'], [/chain|scale|mail|hide armou?r|brigandine/i, 'medium'], [/leather (armou?r|jerkin|vest|tunic|coat|cuirass|bracers)|padded (armou?r|vest|jacket)|jerkin|gambeson|light armou?r/i, 'light']];
  const gearTier = (t) => (/legendary|dragon|ancient|divine|god/i.test(t) ? 5 : /enchant|rune|magic|shadow|elven|silver|mithril|blessed|holy/i.test(t) ? 4 : /steel|fine|master|sharp/i.test(t) ? 3 : /iron|bronze|sturdy/i.test(t) ? 2 : 1);
  const gearFromItem = (it) => {
    const t = it.n + ' ' + (it.d || '');
    const wk = (GEAR_WORDS.find(([re]) => re.test(it.n)) || [])[1];
    if (wk) return { kind: 'weapon', wk, tier: gearTier(t) };
    const ak = /book|tome|bag|pouch|map|scroll|letter|boots?|gloves?|hat|cap|strap|belt/i.test(it.n) ? '' : (ARMOR_WORDS.find(([re]) => re.test(it.n)) || [])[1];
    if (ak) return { kind: 'armor', ak, tier: gearTier(t) };
    return null;
  };
  // equip a thing from the bag: it becomes your weapon or armor (its tier from its words, at least the one you had)
  function gearEquip(it, say) {
    const g = gearFromItem(it);
    const v = rpgGet();
    const cl = classOf(v);
    if (!g) return false;
    if (cl && g.kind === 'weapon' && !cl.w.includes(g.wk)) { say('🎭 A ' + cl.n + ' cannot use a ' + WEAPONS[g.wk].n.toLowerCase() + ' – only ' + cl.w.map((w) => WEAPONS[w].n.toLowerCase()).join(', ') + '.'); return false; }
    if (cl && g.kind === 'armor' && !cl.a.includes(g.ak)) { say('🎭 A ' + cl.n + ' cannot wear ' + ARMORS[g.ak].n.toLowerCase() + ' – only ' + cl.a.map((a) => ARMORS[a].n.toLowerCase()).join(', ') + '.'); return false; }
    const name = it.n.charAt(0).toUpperCase() + it.n.slice(1);
    if (g.kind === 'weapon') {
      const tier = Math.max(v.w, g.tier);
      rpgSet({ ...v, w: tier, wk: g.wk, wn: name, ...(cl ? {} : { type: WEAPONS[g.wk].t }) });
      say('🗡 You equip the ' + it.n + ' (' + WEAPONS[g.wk].n.toLowerCase() + ', ★' + tier + ': +' + GEAR.weapon.plus[tier] + ' damage, rolls ' + statOf(WEAPONS[g.wk].k).n + ').');
    } else {
      const tier = Math.max(v.a, g.tier);
      rpgSet({ ...v, a: tier, ak: g.ak, an: name });
      say('🛡 You put on the ' + it.n + ' (' + ARMORS[g.ak].n.toLowerCase() + ', ★' + tier + ').');
    }
    invLose(it.n);
    return true;
  }
  // set a class: weapon and armor keep their tier and become this class's kinds
  function classSet(id, wk, say) {
    const cl = CLASSES.find((c) => c.id === id);
    const v = rpgGet();
    if (!cl) { rpgSet({ ...v, cls: '', wn: '', an: '' }); if (say) say('🎭 No class: your skill is ' + TYPES[v.type][2] + ' again.'); return; }
    const w = cl.w.includes(wk) ? wk : cl.w.includes(v.wk) ? v.wk : cl.w[0];
    const a = cl.a.includes(v.ak) ? v.ak : cl.a[cl.a.length - 1];
    const keepW = cl.w.includes(v.wk) && w === v.wk, keepA = cl.a.includes(v.ak);
    rpgSet({ ...v, cls: cl.id, wk: w, ak: a, type: WEAPONS[w].t, wn: keepW ? v.wn : '', an: keepA ? v.an : '' });
    const n = rpgGet();
    if (say) say(cl.icon + ' ' + cl.n + ': ' + gearName('weapon', n.w, n) + ' and ' + gearName('armor', n.a, n) + '. +' + CLASS_SKILL + ' on every ' + statOf(cl.skill).n + ' roll.');
  }
  // ⭐ Levels: winning a fight gives experience (15 × the opponent's strength); a level needs 40 × the level you have.
  // Each level: +4 HP, +1 damage, +4 mana, and a new spell at levels 2, 3 and 4.
  // up to level 100: a level needs 30 + 12 × the level you have; a win gives 10 + 5 × the enemy's level. An enemy's level
  // follows yours by its strength (💪 1: 3 below you, 2: yours, 3: 3 above, 4: 6 above…) and so do its HP and damage
  // (× 1 + (level − 1) / 15, a little faster than you, as your gear and stats grow too) – about three fights a level.
  const LEVEL = { exp: (lv) => 10 + 5 * lv, need: (lvl) => 30 + 12 * lvl, max: 100, hp: 4, dmg: 1, mana: 4 };
  const foeLevel = (lvl, s) => Math.max(1, Math.min(LEVEL.max, lvl + 3 * (s - 2)));
  const foeScale = (lv) => 1 + (lv - 1) / 15;
  // 🔮 Spells cost mana (full again in every fight) and hit with a type of their own – whatever your skill is. The opponent
  // still hits back against your skill's type. Heal gives HP back instead of attacking.
  const SPELLS = [
    { id: 'fire', n: 'Fireball', icon: '🔥', type: 2, cost: 12, pow: 1.3, lvl: 1, key: 'q' },
    { id: 'blade', n: 'Spirit blade', icon: '🗡', type: 0, cost: 12, pow: 1.3, lvl: 2, key: 'w' },
    { id: 'arrow', n: 'Arcane arrow', icon: '🎯', type: 1, cost: 12, pow: 1.3, lvl: 3, key: 'e' },
    { id: 'heal', n: 'Heal', icon: '💚', heal: 35, cost: 15, lvl: 4, key: 'r' },
  ];
  const heroHp = (v) => RPG.hp(v.str) + Math.round(GEAR.armor.plus[v.a] * (classOf(v) ? ARMORS[v.ak].hp : 1)) + LEVEL.hp * (v.lvl - 1);
  const heroDmg = (v, type) => RPG.dmg(v[type === undefined ? heroStat(v) : STAT.ofType[type]]) + GEAR.weapon.plus[v.w] + LEVEL.dmg * (v.lvl - 1); // melee ← Strength, ranged ← Dexterity, magic ← Intelligence
  const heroMana = (v) => 30 + LEVEL.mana * (v.lvl - 1);
  const spellsOf = (v) => SPELLS.filter((sp) => v.lvl >= sp.lvl);
  // ⚔️ Turn-based fights (RPG Maker style; the default – 🎲 dice and ⏱ timed can be chosen in 📊 Stats). Each turn you
  // pick ⚔️ Attack, a ✨ skill (costs MP), 🛡 Guard (half damage, some MP back), 🧪 an item that heals, or 🏃 Flee; then
  // every enemy does what it showed: 🗡 attack, 💢 wind up (next turn a 💥 smash, ×2.2 – guard or stun it), or 🛡 guard
  // (takes half). Damage = your attack × the skill × strong/weak (⚔️ > 🏹 > ✨ > ⚔️) × 0.85–1.15, a critical hit ×1.5
  // (5 % + 1 % per Dexterity). ❤️ HP is kept after the fight, MP is full at the start of each.
  const TURN = { foeHit: 0.7, smash: 2.2, guard: 0.5, crit: 1.5, mpTurn: 2, mpGuard: 0.1, flee: 0.45, potion: 0.3,
    intents: [['attack', 0.6], ['charge', 0.2], ['guard', 0.2]] };
  // 🧪 a healing thing: 30 % of your HP (at least RPG.potion)
  const potionHeal = (max) => Math.max(RPG.potion, Math.round(max * TURN.potion));
  // ✨ Skills. type: 0 melee, 1 ranged, 2 magic, 'w' = your weapon's. pow: × your attack; all: every enemy; hits: several
  // blows; heal: share of your HP; buff: { k: atk | shield | evade | regen, t: turns }; state on the enemy: { k: poison |
  // stun | sleep | mark, t: turns, p: chance }; crit: extra critical chance; exec: × pow when the enemy is below that share.
  const SK = (id, n, icon, lvl, mp, o) => ({ id, n, icon, lvl, mp, ...o });
  const SKILLS = {
    warrior: [SK('power', 'Power Strike', '💪', 1, 6, { type: 'w', pow: 1.8 }), SK('cleave', 'Cleave', '🌀', 8, 10, { type: 'w', pow: 1.0, all: 1 }),
      SK('warcry', 'War Cry', '📯', 20, 12, { buff: { k: 'atk', t: 3 } }), SK('wind', 'Second Wind', '💨', 40, 15, { heal: 0.35 }), SK('berserk', 'Berserk', '😤', 70, 20, { type: 'w', pow: 3.0, cost: 0.1 })],
    paladin: [SK('holy', 'Holy Strike', '✝️', 1, 6, { type: 2, pow: 1.6 }), SK('heal', 'Heal', '💚', 8, 12, { heal: 0.4 }),
      SK('wall', 'Shield Wall', '🛡️', 20, 12, { buff: { k: 'shield', t: 3 } }), SK('smite', 'Smite', '⚡', 40, 18, { type: 2, pow: 2.6 }), SK('grace', 'Divine Grace', '🌟', 70, 35, { heal: 1, cure: 1 })],
    assassin: [SK('backstab', 'Backstab', '🔪', 1, 6, { type: 'w', pow: 2.0, crit: 0.3 }), SK('poison', 'Poison Blade', '🧪', 8, 10, { type: 'w', pow: 0.8, state: { k: 'poison', t: 3 } }),
      SK('smoke', 'Smoke Bomb', '💨', 20, 12, { buff: { k: 'evade', t: 2 } }), SK('shadow', 'Shadow Strike', '🌑', 40, 18, { type: 'w', pow: 2.0, crit: 1 }), SK('mark', 'Death Mark', '💀', 70, 25, { type: 'w', pow: 1.5, exec: [0.35, 5] })],
    ranger: [SK('aimed', 'Aimed Shot', '🎯', 1, 6, { type: 1, pow: 2.0 }), SK('multi', 'Multishot', '🏹', 8, 10, { type: 1, pow: 0.9, all: 1 }),
      SK('snare', 'Snare', '🪤', 20, 12, { type: 1, pow: 0.6, state: { k: 'stun', t: 1 } }), SK('hunt', 'Hunter\'s Mark', '🔻', 40, 12, { type: 1, pow: 0.5, state: { k: 'mark', t: 3 } }), SK('rain', 'Arrow Rain', '🌧️', 70, 24, { type: 1, pow: 1.7, all: 1 })],
    mage: [SK('fire', 'Fireball', '🔥', 1, 7, { type: 2, pow: 2.0 }), SK('frost', 'Frost Nova', '❄️', 8, 12, { type: 2, pow: 0.9, all: 1, state: { k: 'stun', t: 1, p: 0.3 } }),
      SK('barrier', 'Barrier', '🔷', 20, 12, { buff: { k: 'shield', t: 3 } }), SK('chain', 'Chain Lightning', '⚡', 40, 20, { type: 2, pow: 1.5, all: 1 }), SK('meteor', 'Meteor', '☄️', 70, 32, { type: 2, pow: 4.0 })],
    cleric: [SK('heal', 'Heal', '💚', 1, 10, { heal: 0.4 }), SK('light', 'Holy Light', '🌞', 8, 8, { type: 2, pow: 1.7 }),
      SK('bless', 'Blessing', '🙏', 20, 12, { buff: { k: 'atk', t: 3 } }), SK('sanct', 'Sanctuary', '⛪', 40, 15, { buff: { k: 'regen', t: 4 }, cure: 1 }), SK('judge', 'Judgment', '⚖️', 70, 26, { type: 2, pow: 3.2 })],
    monk: [SK('flurry', 'Flurry', '👊', 1, 6, { type: 'w', pow: 0.7, hits: 3 }), SK('focus', 'Inner Focus', '🧘', 8, 0, { buff: { k: 'atk', t: 2 }, mpGain: 0.3 }),
      SK('palm', 'Stunning Palm', '🖐️', 20, 12, { type: 'w', pow: 1.2, state: { k: 'stun', t: 1 } }), SK('iron', 'Iron Body', '🪨', 40, 12, { buff: { k: 'shield', t: 3 } }), SK('hundred', 'Hundred Fists', '💥', 70, 26, { type: 'w', pow: 0.6, hits: 6 })],
    bard: [SK('inspire', 'Inspire', '🎺', 1, 6, { buff: { k: 'atk', t: 3 } }), SK('lullaby', 'Lullaby', '💤', 8, 10, { state: { k: 'sleep', t: 2 } }),
      SK('discord', 'Discord', '🎶', 20, 12, { type: 2, pow: 1.2, all: 1 }), SK('mend', 'Song of Healing', '🎵', 40, 14, { buff: { k: 'regen', t: 4 } }), SK('finale', 'Grand Finale', '🎼', 70, 28, { type: 2, pow: 2.2, all: 1 })],
    none: [SK('fire', 'Fireball', '🔥', 1, 12, { type: 2, pow: 1.3 }), SK('blade', 'Spirit blade', '🗡', 2, 12, { type: 0, pow: 1.3 }),
      SK('arrow', 'Arcane arrow', '🎯', 3, 12, { type: 1, pow: 1.3 }), SK('heal', 'Heal', '💚', 4, 15, { heal: 0.35 })],
  };
  const skillList = (v) => SKILLS[(classOf(v) || { id: 'none' }).id];
  const skillsOf = (v) => skillList(v).filter((s) => v.lvl >= s.lvl);
  const STATES = { poison: ['☠️', 'poisoned'], stun: ['💫', 'stunned'], sleep: ['💤', 'asleep'], mark: ['🔻', 'marked'] };
  const BUFFS = { atk: ['💪', 'attack up ×1.5'], shield: ['🛡️', 'damage taken ×0.5'], evade: ['💨', 'enemies miss'], regen: ['💚', '+8 % HP each turn'] };
  const fightMode = () => { const m = GM_getValue('fightMode', ''); return m === 'dice' || m === 'timed' || m === 'turns' ? m : GM_getValue('fightTimed', false) ? 'timed' : 'turns'; };
  const FIGHT_MODES = { turns: '⚔️ Turn-based', dice: '🎲 One dice roll', timed: '⏱ Timed' };
  const pickIntent = (e) => {
    if (e.charged) return 'smash';
    if (e.skills && e.skills.length && !e.justSkill && Math.random() < 0.3) { // 🐾 a creature uses its class's skills
      const fit = e.skills.filter((s) => !(s.heal && !s.pow && e.hp >= e.max * 0.7) && !(s.buff && e.buff[s.buff.k]));
      if (fit.length) { e.next = fit[Math.floor(Math.random() * fit.length)]; e.justSkill = true; return 'skill'; }
    }
    e.justSkill = false;
    let r = Math.random();
    for (const [k, p] of TURN.intents) { if ((r -= p) < 0) return k; }
    return 'attack';
  };
  const intentOf = (e) => (e.intent === 'skill' && e.next ? [e.next.icon, 'uses ' + e.next.n] : INTENT[e.intent]);
  const INTENT = { skill: ['✨', 'uses a skill'], attack: ['🗡', 'attacks'], charge: ['💢', 'winds up a heavy blow'], smash: ['💥', 'SMASH ×' + TURN.smash], guard: ['🛡', 'guards (takes half)'] };
  function turnStart(f, v) { // the fight becomes turn-based
    const me = f.side[0];
    me.hp = v.hp; me.max = heroHp(v); me.mp = me.mpMax = heroMana(v);
    me.buff = {}; me.dex = v.dex;
    me.dmgBy = [0, 1, 2].map((t) => (t === v.type ? heroDmg(v) : heroDmg(v, t))); // your weapon's attack, and the others' for skills of another type
    f.side = [me];
    f.spells = [];
    me.st = {};
    for (const e of f.foes) {
      e.dmg = Math.round(e.dmg * TURN.foeHit); e.st = {}; e.buff = {};
      const b = e.q.beast && BEAST_BY[e.q.beast];
      if (b) { e.cls = b.cls; e.icon = b.icon; e.skills = SKILLS[b.cls].filter((s, i) => !i || s.lvl <= e.lv); }
      e.intent = pickIntent(e);
    }
    f.turn = { n: 1, log: ['⚔️ ' + fightFoeNames(f) + (f.foes.length > 1 ? ' face you.' : ' faces you.') + ' Choose what to do.'], skills: skillsOf(v), start: v.hp, busy: false };
  }
  const tlog = (f, line) => { f.turn.log.push(line); if (f.turn.log.length > 6) f.turn.log.shift(); };
  function turnHit(f, e, skill) { // your blow on one enemy: the damage done
    const me = f.side[0];
    const type = !skill || skill.type === 'w' ? me.type : skill.type;
    let pow = skill ? skill.pow || 0 : 1;
    if (skill && skill.exec && e.hp / e.max < skill.exec[0]) pow *= skill.exec[1];
    let n = me.dmgBy[type] * pow * typeMult(type, e.type) * (0.85 + Math.random() * 0.3);
    const critP = 0.05 + 0.01 * (me.dex || 0) + (skill && skill.crit || 0);
    const crit = Math.random() < critP;
    if (crit) n *= TURN.crit;
    if (me.buff.atk) n *= 1.5;
    if (e.st.mark) n *= 1.5;
    if (e.intent === 'guard') n *= TURN.guard;
    if (e.buff && e.buff.shield) n *= 0.5;
    if (e.buff && e.buff.evade && Math.random() < 0.75) return { n: 0, crit: false, m: 1, miss: true };
    n = Math.max(1, Math.round(n));
    e.hp = Math.max(0, e.hp - n);
    if (e.st.sleep) delete e.st.sleep; // a blow wakes it
    return { n, crit, m: typeMult(type, e.type) };
  }
  function turnAct(kind, skill, item) { // your turn, then theirs
    const f = fight;
    if (!f || f.over || !f.turn || f.turn.busy) return;
    const me = f.side[0];
    const live = () => f.foes.filter((e) => e.hp > 0);
    let tg = f.foes[f.target] && f.foes[f.target].hp > 0 ? f.foes[f.target] : live()[0];
    const word = (r) => (r.miss ? ' – it dodges!' : (r.m > 1 ? ' – strong!' : r.m < 1 ? ' – weak…' : '') + (r.crit ? ' Critical!' : ''));
    const held = me.st.stun || me.st.sleep; // 💫 💤 a creature's skill can cost you a turn
    me.guard = false;
    if (held) tlog(f, (me.st.stun ? '💫 You are stunned' : '💤 You are asleep') + ' and lose your turn.');
    else if (kind === 'flee') {
      if (Math.random() < TURN.flee + 0.03 * (me.dex || 0)) { f.fled = true; tlog(f, '🏃 You get away.'); turnFinish(f, null); return; }
      tlog(f, '🏃 You try to run – they cut you off.');
    } else if (kind === 'guard') {
      me.guard = true;
      const g = Math.round(me.mpMax * TURN.mpGuard);
      me.mp = Math.min(me.mpMax, me.mp + g);
      tlog(f, '🛡 You guard (+' + g + ' MP).');
    } else if (kind === 'item') {
      const h = Math.min(me.max - me.hp, potionHeal(me.max));
      me.hp += h;
      invLose(item.n);
      tlog(f, invIcon(item) + ' You use the ' + item.n + ': +' + h + ' ❤️.');
    } else if (kind === 'attack') {
      const r = turnHit(f, tg);
      tlog(f, '⚔️ You hit ' + tg.n + ': ' + r.n + word(r));
    } else if (skill) {
      if (me.mp < skill.mp) return;
      me.mp -= skill.mp;
      const parts = [];
      if (skill.cost) { const c = Math.round(me.max * skill.cost); me.hp = Math.max(1, me.hp - c); parts.push('−' + c + ' ❤️'); }
      if (skill.pow) {
        for (const e of skill.all ? live() : [tg]) {
          let sum = 0, crit = false, m = 1;
          for (let k = 0; k < (skill.hits || 1) && e.hp > 0; k++) { const r = turnHit(f, e, skill); sum += r.n; crit = crit || r.crit; m = r.m; }
          parts.push(e.n + ' ' + sum + word({ m, crit }));
        }
      }
      if (skill.state) for (const e of skill.all ? live() : [tg]) if (e.hp > 0 && Math.random() < (skill.state.p || 1)) { e.st[skill.state.k] = skill.state.t; parts.push(e.n + ' ' + STATES[skill.state.k][0] + ' ' + STATES[skill.state.k][1]); }
      if (skill.heal) { const h = Math.min(me.max - me.hp, Math.round(me.max * skill.heal)); me.hp += h; parts.push('+' + h + ' ❤️'); }
      if (skill.cure) { me.st = {}; const w = rpgGet(); if (w.cond.length) { rpgSet({ ...w, cond: w.cond.slice(1) }); parts.push('🩹 ' + w.cond[0].n + ' healed'); } }
      if (skill.buff) { me.buff[skill.buff.k] = skill.buff.t + 1; parts.push(BUFFS[skill.buff.k][0] + ' ' + BUFFS[skill.buff.k][1]); }
      if (skill.mpGain) { const g = Math.round(me.mpMax * skill.mpGain); me.mp = Math.min(me.mpMax, me.mp + g); parts.push('+' + g + ' MP'); }
      tlog(f, skill.icon + ' ' + skill.n + ': ' + parts.join(', ') + '.');
    }
    if (!live().length) { turnFinish(f, true); return; }
    // their turn
    for (const e of live()) {
      if (e.st.stun || e.st.sleep) { tlog(f, (e.st.stun ? '💫 ' : '💤 ') + e.n + ' cannot act.'); if (e.intent === 'smash') e.charged = true; continue; }
      if (e.intent === 'charge') { e.charged = true; continue; }
      if (e.intent === 'guard') continue;
      const smash = e.intent === 'smash';
      const sk = e.intent === 'skill' ? e.next : null;
      e.charged = false;
      if (sk) { // ✨ its skill
        const parts = [];
        if (sk.heal) { const h = Math.min(e.max - e.hp, Math.round(e.max * sk.heal)); e.hp += h; parts.push('+' + h + ' HP'); }
        if (sk.buff) { e.buff[sk.buff.k] = sk.buff.t + 1; parts.push(BUFFS[sk.buff.k][0] + ' ' + BUFFS[sk.buff.k][1]); }
        if (sk.cost) e.hp = Math.max(1, e.hp - Math.round(e.max * sk.cost));
        if (!sk.pow && !sk.state) { tlog(f, sk.icon + ' ' + e.n + ' uses ' + sk.n + ': ' + parts.join(', ') + '.'); continue; }
      }
      if (me.buff.evade) { tlog(f, '💨 ' + e.n + (sk ? '\'s ' + sk.n : '') + ' misses you.'); continue; }
      let n = 0;
      if (!sk || sk.pow) {
        n = e.dmg * (smash ? TURN.smash : sk ? sk.pow * (sk.hits || 1) : 1) * (0.85 + Math.random() * 0.3) * typeMult(sk && sk.type !== 'w' ? sk.type : e.type, me.type);
        if (sk && sk.exec && me.hp / me.max < sk.exec[0]) n *= sk.exec[1] / 2;
        if (sk && sk.crit && Math.random() < sk.crit) n *= TURN.crit;
        if (e.buff.atk) n *= 1.5;
        if (me.st.mark) n *= 1.5;
        if (me.guard) n *= TURN.guard;
        if (me.buff.shield) n *= 0.5;
        n = Math.max(1, Math.round(n));
        me.hp = Math.max(0, me.hp - n);
        delete me.st.sleep; // a blow wakes you
      }
      if (sk && sk.state && me.hp > 0 && Math.random() < (sk.state.p || 0.7)) me.st[sk.state.k] = sk.state.t + (sk.state.k === 'poison' || sk.state.k === 'mark' ? 0 : 1);
      tlog(f, (sk ? sk.icon + ' ' + e.n + ' – ' + sk.n + (n ? ': ' + n : '') + (me.st[sk.state && sk.state.k] ? ', you are ' + STATES[sk.state.k][1] : '')
        : smash ? '💥 ' + e.n + ' smashes you: ' + n : '🗡 ' + e.n + ' hits you: ' + n) + (me.guard && n ? ' (guarded)' : ''));
      if (me.hp <= 0) break;
    }
    // the end of the round
    for (const e of live()) {
      if (e.st.poison) { const p = Math.max(1, Math.round(e.max * 0.08)); e.hp = Math.max(0, e.hp - p); tlog(f, '☠️ ' + e.n + ' takes ' + p + ' poison.'); }
      for (const k of Object.keys(e.st)) if (--e.st[k] <= 0) delete e.st[k];
    }
    for (const e of live()) {
      if (e.buff.regen) { const h = Math.min(e.max - e.hp, Math.round(e.max * 0.08)); e.hp += h; }
      for (const k of Object.keys(e.buff)) if (--e.buff[k] <= 0) delete e.buff[k];
    }
    if (me.st.poison && me.hp > 0) { const p = Math.max(1, Math.round(me.max * 0.06)); me.hp = Math.max(0, me.hp - p); tlog(f, '☠️ Poison: −' + p + ' ❤️'); }
    for (const k of Object.keys(me.st)) if (--me.st[k] <= 0) delete me.st[k];
    if (me.buff.regen && me.hp > 0) { const h = Math.min(me.max - me.hp, Math.round(me.max * 0.08)); me.hp += h; if (h) tlog(f, '💚 +' + h + ' ❤️'); }
    for (const k of Object.keys(me.buff)) if (--me.buff[k] <= 0) delete me.buff[k];
    me.mp = Math.min(me.mpMax, me.mp + TURN.mpTurn);
    if (me.hp <= 0) { turnFinish(f, false); return; }
    if (!live().length) { turnFinish(f, true); return; }
    for (const e of live()) e.intent = pickIntent(e);
    if (!f.foes[f.target] || f.foes[f.target].hp <= 0) f.target = f.foes.indexOf(live()[0]);
    f.turn.n++;
    drawFight();
  }
  function turnFinish(f, won) {
    const me = f.side[0];
    const v = rpgGet();
    rpgSet({ ...v, hp: Math.max(1, me.hp) }); // ❤️ kept after the fight
    f.hpLoss = Math.max(0, f.turn.start - Math.max(1, me.hp));
    f.log = '⚔️ ' + f.turn.n + ' turn' + (f.turn.n > 1 ? 's' : '');
    if (f.fled) { // no reward, no cost
      f.over = true; f.won = false; f.gain = 0; f.loss = 0; f.hit = null; f.bonus = 0; f.expGain = 0; f.lvlUp = 0; f.learned = []; f.statGain = 0; f.paid = true;
      drawFight();
      return;
    }
    fightEnd(!!won);
  }
  function drawTurn() { // the turn-based fight, while it lasts
    const f = fight;
    const d = f.host.d;
    const box = f.el;
    box.textContent = '';
    const me = f.side[0];
    const many = f.foes.length > 1;
    const tg = fightAim(f);
    const h = d.createElement('b');
    h.textContent = '⚔️ You vs ' + fightFoeNames(f) + '  ·  turn ' + f.turn.n;
    const bar = (label, n, max, cls, tail) => {
      const r = d.createElement('div'); r.className = 'hp' + (cls ? ' ' + cls : '') + (n <= 0 && cls !== 'mana' ? ' out' : '');
      const a = d.createElement('span'); a.textContent = label;
      const b = d.createElement('span'); b.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, Math.min(100, n / max * 100)) + '%'; if (cls !== 'mana' && n / max <= 0.3) fill.className = 'low';
      const num = d.createElement('em'); num.textContent = n + ' / ' + max + (tail ? '  ' + tail : '');
      b.append(fill, num); r.append(a, b);
      return r;
    };
    const buffs = Object.keys(me.buff).map((k) => BUFFS[k][0] + me.buff[k]).concat(Object.keys(me.st).map((k) => STATES[k][0] + me.st[k])).join(' ');
    const rows = [bar('You ' + TYPES[me.type][1], me.hp, me.max, '', buffs), bar('MP', me.mp, me.mpMax, 'mana')];
    const foeRows = f.foes.map((e, j) => {
      const aimed = many && j === f.target && e.hp > 0;
      const states = Object.keys(e.st).map((k) => STATES[k][0]).join('') + Object.keys(e.buff).map((k) => BUFFS[k][0]).join('');
      const intent = e.hp > 0 ? (e.st.stun || e.st.sleep ? (e.st.stun ? '💫' : '💤') : intentOf(e)[0]) : '';
      const r = bar((aimed ? '🎯 ' : '') + (e.icon ? e.icon + ' ' : '') + e.n + ' Lv ' + e.lv + ' ' + TYPES[e.type][1] + (e.cls ? ' · ' + CLASSES.find((c) => c.id === e.cls).n : ''), e.hp, e.max, 'foe' + (aimed ? ' aim' : '') + (many && e.hp > 0 ? ' pick' : ''), states + ' ' + intent);
      r.title = e.hp > 0 ? e.n + ' ' + (e.st.stun ? 'is stunned' : e.st.sleep ? 'is asleep' : intentOf(e)[1]) + (states ? ' · ' + Object.keys(e.st).map((k) => STATES[k][1] + ' ' + e.st[k]).join(', ') : '') : 'down';
      if (many && e.hp > 0) r.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); });
      return r;
    });
    const next = f.foes.filter((e) => e.hp > 0 && !e.st.stun && !e.st.sleep).map((e) => intentOf(e)[0] + ' ' + e.n + ' ' + intentOf(e)[1]).join(' · ');
    const log = d.createElement('div');
    log.className = 'log turnlog';
    log.textContent = f.turn.log.slice(-4).join('\n') + (next ? '\nNext: ' + next + '.' : '');
    const btns = d.createElement('div');
    btns.className = 'row';
    const m = typeMult(me.type, tg.type);
    const atk = fightBtn(d, TYPES[me.type][1] + ' Attack · ' + typeWord(m), 'Hit ' + tg.n + ' with ' + TYPES[me.type][2] + ': about ' + Math.round(me.dmgBy[me.type] * m * (me.buff.atk ? 1.5 : 1)) + ' damage (key 1)', () => turnAct('attack'));
    atk.className = 'rps' + (m > 1 ? ' strong' : m < 1 ? ' weak' : '');
    const guard = fightBtn(d, '🛡 Guard', 'Take half damage this turn – a 💥 smash too – and get ' + Math.round(me.mpMax * TURN.mpGuard) + ' MP back (key 2)', () => turnAct('guard'));
    guard.className = 'rps guard';
    btns.append(atk, guard);
    const items = invGet().filter((it) => HEAL_WORDS.test(it.n + ' ' + (it.d || '')));
    if (items.length) { const it = items[0]; const b = fightBtn(d, '🧪 ' + it.n + (items.length > 1 ? ' (' + items.length + ')' : ''), 'Drink or use it: +' + potionHeal(me.max) + ' ❤️, used up', () => turnAct('item', null, it)); b.disabled = me.hp >= me.max; btns.appendChild(b); }
    btns.appendChild(fightBtn(d, '🏃 Flee', 'Try to get away (' + Math.round(Math.min(1, TURN.flee + 0.03 * (me.dex || 0)) * 100) + '%): no reward and no cost; if it fails, they get a free turn', () => turnAct('flee')));
    const sk = d.createElement('div');
    sk.className = 'row spells';
    f.turn.skills.forEach((s, i) => {
      const sm = s.pow ? typeMult(s.type === 'w' ? me.type : s.type, tg.type) : 1;
      const what = [s.pow ? (s.hits ? s.hits + ' × ' : '') + Math.round(s.pow * 100) + '% ' + TYPES[s.type === 'w' ? me.type : s.type][2] + (s.all ? ' on all' : '') : '', s.heal ? '+' + Math.round(s.heal * 100) + '% ❤️' : '',
        s.buff ? BUFFS[s.buff.k][1] + ' for ' + s.buff.t + ' turns' : '', s.state ? STATES[s.state.k][1] + (s.state.p ? ' (' + Math.round(s.state.p * 100) + '%)' : '') + ' ' + s.state.t + ' turn' + (s.state.t > 1 ? 's' : '') : '',
        s.crit ? (s.crit >= 1 ? 'always critical' : '+' + Math.round(s.crit * 100) + '% critical') : '', s.exec ? '×' + s.exec[1] + ' below ' + Math.round(s.exec[0] * 100) + '% HP' : '', s.cost ? 'costs ' + Math.round(s.cost * 100) + '% ❤️' : '', s.mpGain ? '+' + Math.round(s.mpGain * 100) + '% MP' : ''].filter(Boolean).join(', ');
      const b = fightBtn(d, s.icon + ' ' + s.n + ' · ' + s.mp + ' MP', what + ' (key ' + (i + 3) + ')', () => turnAct('skill', s));
      b.className = 'spell' + (sm > 1 ? ' strong' : sm < 1 ? ' weak' : '');
      b.disabled = me.mp < s.mp || (s.heal && !s.pow && !s.buff && me.hp >= me.max);
      sk.appendChild(b);
    });
    const nx = skillList(rpgGet()).find((s) => s.lvl > rpgGet().lvl);
    if (nx) { const l = d.createElement('small'); l.className = 'next'; l.textContent = '🔒 ' + nx.icon + ' ' + nx.n + ' at Lv ' + nx.lvl; sk.appendChild(l); }
    box.append(h, ...rows, ...foeRows, log, btns, sk);
  }
  // 🐾 Creatures of the wild. A map whose name, description or look says forest, cave, swamp, mountain, plains, beach,
  // desert, snow, ruins or dark lands gets some (once, and again when you come back later and few are left). Each is one
  // of the classes – what fits the beast: a bear is a Warrior, a wolf an Assassin, a goblin a Ranger, a ghost a Mage, a
  // slime a Cleric that heals itself – and in a turn-based fight it uses that class's skills (as many as its level has).
  // Each gets a name of its own ("Fang the wolf"). Base strength 💪: how dangerous it is (a fox 1 … a young dragon 5).
  const BEASTS = [
    ['wolf', '🐺', 'assassin', 2, 'forest snow mountain plains'], ['bear', '🐻', 'warrior', 3, 'forest mountain snow'], ['boar', '🐗', 'warrior', 2, 'forest plains'],
    ['giant spider', '🕷️', 'assassin', 2, 'forest cave ruins'], ['fox', '🦊', 'bard', 1, 'forest plains snow'], ['stag', '🦌', 'monk', 1, 'forest plains'],
    ['pixie', '🧚', 'cleric', 1, 'forest swamp'], ['owl', '🦉', 'mage', 1, 'forest ruins'], ['treant', '🌳', 'paladin', 4, 'forest'],
    ['bee swarm', '🐝', 'ranger', 1, 'plains forest'], ['bat swarm', '🦇', 'ranger', 1, 'cave ruins dark'], ['goblin', '👺', 'ranger', 2, 'cave forest ruins mountain'],
    ['troll', '🧌', 'warrior', 4, 'cave mountain swamp'], ['slime', '🦠', 'cleric', 1, 'cave swamp'], ['golem', '🗿', 'paladin', 4, 'cave ruins mountain'],
    ['beetle', '🪲', 'paladin', 1, 'desert cave forest'], ['snake', '🐍', 'assassin', 2, 'swamp desert forest'], ['crocodile', '🐊', 'warrior', 3, 'swamp beach'],
    ['toad', '🐸', 'bard', 1, 'swamp'], ['eagle', '🦅', 'ranger', 2, 'mountain plains desert'], ['scorpion', '🦂', 'assassin', 2, 'desert cave'],
    ['crab', '🦀', 'paladin', 1, 'beach'], ['shark', '🦈', 'assassin', 3, 'beach'], ['yeti', '🦍', 'warrior', 3, 'snow mountain'],
    ['ice wisp', '❄️', 'mage', 2, 'snow'], ['skeleton', '💀', 'warrior', 2, 'ruins cave dark'], ['ghost', '👻', 'mage', 2, 'ruins dark swamp'],
    ['zombie', '🧟', 'monk', 2, 'ruins dark swamp'], ['imp', '😈', 'bard', 2, 'dark ruins'], ['young dragon', '🐉', 'mage', 5, 'mountain dark'],
  ].map(([k, icon, cls, s, where]) => ({ k, icon, cls, s, where: where.split(' '), type: { warrior: 0, paladin: 0, assassin: 0, monk: 0, ranger: 1, mage: 2, cleric: 2, bard: 2 }[cls] }));
  const BEAST_BY = Object.fromEntries(BEASTS.map((b) => [b.k, b]));
  const BEAST_NAMES = ['Fang', 'Ash', 'Bramble', 'Thorn', 'Moss', 'Ember', 'Grim', 'Shade', 'Rook', 'Flint', 'Briar', 'Cinder', 'Gloom', 'Hollow', 'Fern', 'Sable', 'Bristle', 'Talon', 'Murk', 'Rime',
    'Pebble', 'Nettle', 'Soot', 'Quill', 'Rust', 'Tusk', 'Gnarl', 'Dusk', 'Hush', 'Scar', 'Snag', 'Burr', 'Clove', 'Gale', 'Husk', 'Smudge', 'Mire', 'Crag', 'Wort', 'Spindle', 'Knot', 'Ruckus', 'Blot', 'Cobble', 'Drizzle'];
  const BIOMES = [['forest', /forest|wood|grove|jungle|thicket|glade|wilds?\b|camp/i], ['cave', /cave|cavern|mine\b|dungeon|tunnel|lair|grotto|in_cave/i], ['swamp', /swamp|marsh|bog|fen\b|mire/i],
    ['mountain', /mountain|peak|cliff|crag|\bpass\b|highland|hills?\b|volcano/i], ['plains', /field|meadow|plain|grassland|prairie|steppe|r_green|farm/i], ['beach', /beach|coast|shore|\bsea\b|island|isle|reef|r_isles/i],
    ['desert', /desert|dune|sand|oasis|wasteland|r_desert/i], ['snow', /snow|\bice\b|frost|glacier|tundra|frozen|r_snow/i], ['ruins', /ruin|grave|cemetery|crypt|tomb|haunted|ruins/i], ['dark', /dark|cursed|abyss|shadow|hell|r_dark/i]];
  const BEAST_MAX = 4;
  // the wild kinds of place a map is (none for a town, a city or a house)
  function mapBiomes(rec) {
    if (!rec) return [];
    const theme = String(rec.theme || '');
    const words = [rec.name, rec.desc, theme].join(' ');
    if (rec.level === 'inside' && theme !== 'in_cave' && !/cave|cavern|dungeon|crypt|tomb|lair|mine\b/i.test(words)) return [];
    if (/^(city|shopping|school|scifi|in_modern|in_school|in_scifi|in_wood|in_japan)$/.test(theme) && !/forest|wood|cave|swamp|ruin/i.test(rec.name + ' ' + rec.desc)) return [];
    return BIOMES.filter(([, re]) => re.test(words)).map(([k]) => k);
  }
  const beastLabel = (q) => { const b = BEAST_BY[q.beast]; return b ? b.icon + ' ' + b.k : ''; };
  // a new creature for these kinds of place: { n, beast, job, s, … } (no position)
  function newBeast(biomes, taken) {
    const kinds = BEASTS.filter((b) => b.where.some((w) => biomes.includes(w)));
    if (!kinds.length) return null;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const b = pick(kinds);
    const free = BEAST_NAMES.filter((n) => !taken.has(n.toLowerCase()));
    if (!free.length) return null;
    const nm = pick(free);
    taken.add(nm.toLowerCase());
    return { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: nm + ' the ' + b.k, beast: b.k, job: b.k, s: b.s, c: '#6b6f7a' };
  }
  // 🐾 a beaten creature leaves the map
  function beastGone(ids) {
    const st = mapStore();
    let changed = false;
    for (const rec of st.list) if (Array.isArray(rec.people) && rec.people.some((q) => ids.includes(q.id))) { rec.people = rec.people.filter((q) => !ids.includes(q.id)); changed = true; }
    if (changed) GM_setValue('maps', st);
  }
  // 🎲 Dice, ❤️ lasting HP and 🩹 wounds (see RPG.dice)
  const diceOn = () => fightMode() !== 'timed'; // 🎯 attempts are dice rolls unless the timed game is chosen
  const WOUND_NAMES = { str: 'Bruised ribs', int: 'Dazed', cha: 'Shaken', dex: 'Twisted ankle' };
  const statOf = (k) => STATS.find((x) => x.k === k);
  const woundsOn = (v, k) => v.cond.filter((c) => c.k === k).length;
  const hurtBad = (v) => v.hp <= heroHp(v) * RPG.dice.low;
  const woundLine = (v) => v.cond.map((c) => '🩹 ' + c.n + ' (−' + RPG.dice.wound + ' ' + statOf(c.k).icon + ')').join(', ');
  const hpLine = (v) => '❤️ ' + v.hp + '/' + heroHp(v) + (hurtBad(v) ? ' (badly hurt: −' + RPG.dice.hurt + ' on rolls)' : '') + (v.cond.length ? '  ' + woundLine(v) : '');
  function diceBonus(v, k, extra) { // { total, text } – what is added to the d20
    const st = statOf(k);
    const parts = [[st.icon + ' ' + st.n, v[k]]];
    const lv = Math.floor((v.lvl - 1) / 2);
    if (lv) parts.push(['⭐ level', lv]);
    for (const e of extra || []) if (e[1]) parts.push(e);
    const cl = classOf(v);
    if (cl && cl.skill === k) parts.push([cl.icon + ' ' + cl.n, CLASS_SKILL]);
    if (cl && k === 'dex' && ARMORS[v.ak].dex) parts.push(['🛡 heavy armor', ARMORS[v.ak].dex]);
    const w = woundsOn(v, k);
    if (w) parts.push(['🩹 wound' + (w > 1 ? 's' : ''), -RPG.dice.wound * w]);
    if (hurtBad(v)) parts.push(['❤️ badly hurt', -RPG.dice.hurt]);
    const total = parts.reduce((a, x) => a + x[1], 0);
    return { total, text: parts.map((x, i) => x[0] + ' ' + (i && x[1] > 0 ? '+' : '') + String(x[1]).replace('-', '−')).join(', ') };
  }
  const diceChance = (b, dc) => Math.max(1, Math.min(19, 21 - (dc - b))) / 20; // a 1 always fails, a 20 always works
  // 🛏 Rest: 'inn' (RPG.inn money: all HP back, every wound healed) or 'short' (free: half of the missing HP). Told by the AI.
  function rpgRest(kind, say) {
    const v = rpgGet();
    const max = heroHp(v);
    if (kind === 'inn' && v.money < RPG.inn) { say('🛏 A bed at an inn costs ' + RPG.inn + ' 💰 – you have ' + v.money + '.'); return false; }
    if (v.hp >= max && (kind !== 'inn' || !v.cond.length)) { say('❤️ You are already fit' + (v.cond.length ? ' – only a night at an inn heals ' + woundLine(v) : '') + '.'); return false; }
    const hp = kind === 'inn' ? max : Math.min(max, v.hp + Math.ceil((max - v.hp) / 2));
    rpgSet({ ...v, hp, cond: kind === 'inn' ? [] : v.cond, money: v.money - (kind === 'inn' ? RPG.inn : 0) });
    const story = vnInputMode() === 'storyteller';
    const ctl = findTurnControls(liveViewer());
    const what = kind === 'inn' ? 'take a room at an inn and sleep the night through' : 'stop and rest a while to recover';
    sendLively(story ? 'You ' + what + '.' : what, story && ctl.buttons.write ? 'write' : 'do', { event: what, about: kind === 'inn' ? 'paying ' + RPG.inn + ' gold for the bed; waking up rested and healed' : 'catching breath, tending small hurts' });
    say(kind === 'inn' ? '🛏 A night at the inn (−' + RPG.inn + ' 💰): ❤️ ' + hp + '/' + max + ', all wounds healed.' : '🏕 You rest a while: ❤️ ' + v.hp + ' → ' + hp + '/' + max + '.');
    return true;
  }
  const HEAL_WORDS = /\b(potion|elixir|tonic|draught|salve|bandage|balm|remedy|medicine|herb|ointment|poultice)/i;
  function rpgAddExp(v, gain) { // the level and experience after gaining some, and the spells learned on the way
    let lvl = v.lvl, exp = v.exp + gain;
    const learned = [];
    while (lvl < LEVEL.max && exp >= LEVEL.need(lvl)) { exp -= LEVEL.need(lvl); lvl++; for (const sp of skillList(v)) if (sp.lvl === lvl) learned.push(sp.icon + ' ' + sp.n); }
    if (lvl >= LEVEL.max) exp = 0;
    return { lvl, exp, learned };
  }
  const levelLine = (v) => '⭐ Lv ' + v.lvl + (v.lvl >= LEVEL.max ? ' (the highest)' : ' (' + v.exp + '/' + LEVEL.need(v.lvl) + ' exp)');
  function rpgBuy(kind, say) { // the next tier of the weapon or the armor
    const now = rpgGet();
    const key = kind === 'weapon' ? 'w' : 'a';
    const tier = now[key] + 1;
    if (tier > 5) { say('That is the best ' + kind + ' there is.'); return false; }
    const cost = GEAR[kind].price[tier];
    if (now.money < cost) { say('💰 ' + gearName(kind, tier, now) + ' costs ' + cost + ' – you have ' + now.money + '.'); return false; }
    rpgSet({ ...now, [key]: tier, money: now.money - cost, ...(kind === 'weapon' ? { wn: '' } : { an: '' }) });
    say(GEAR[kind].icon + ' You bought ' + gearName(kind, tier, now) + ' (tier ' + tier + '): +' + GEAR[kind].plus[tier] + ' ' + GEAR[kind].unit + ' in fights.');
    return true;
  }
  // 🎭 The class card: the eight classes, ✨ the AI's pick from the protagonist's Lorebook entry, and no class. host = { d, parent, say }
  function openClassCard(host) {
    const d = host.d;
    if (gearBox) { const same = gearBox.parent === host.parent && gearBox.kind === 'class'; gearBox.el.remove(); gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-classes';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    let pick = null, asking = false, err = '';
    const paint = () => {
      box.textContent = '';
      const v = rpgGet();
      const cur = classOf(v);
      const h = d.createElement('b');
      h.textContent = '🎭 Class' + (cur ? ': ' + cur.icon + ' ' + cur.n : '');
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = 'A class decides the weapons and armor you can use, and gives +' + CLASS_SKILL + ' on every roll of its skill. Your weapon decides the attack: a dagger rolls 🤸 Dexterity, an axe 💪 Strength, a staff 🧠 Intelligence. Weapon and armor keep their ★ tier when you change.' +
        (asking ? '  ✨ The AI is reading the Lorebook and the story…' : err ? '  ⚠️ ' + err : pick ? '  ✨ The AI suggests ' + (CLASSES.find((c) => c.id === pick.cls) || {}).n + (pick.why ? ': ' + pick.why : '') + '.' : '');
      box.append(h, st);
      if (!asking && scriptAtLeast(3, 47)) {
        const ai = fightBtn(d, '✨ Let the AI pick from the story', 'One short AI call: it reads your protagonist\'s Lorebook entry and the story, and picks the class and weapon that fit', () => {
          asking = true; err = ''; pick = null; paint();
          const id = 'hc' + Date.now().toString(36);
          const c = readCastData();
          if (!sendCastRequest({ heroclass: { id, hero: (c && c.hero) || '', classes: CLASSES.map((x) => ({ id: x.id, n: x.n, w: x.w, about: x.about })) } })) { asking = false; err = 'keep the script\'s 🎨 Illustration panel open'; paint(); return; }
          let n = 0;
          const wait = () => {
            if (!box.isConnected) return;
            const got = readMapAnswer(id);
            if (got && got.ok) { asking = false; pick = got; paint(); return; }
            if (got && got.err) { asking = false; err = got.err; paint(); return; }
            if (++n > 60) { asking = false; err = 'the AI did not answer'; paint(); return; }
            (d.defaultView || window).setTimeout(wait, 1000);
          };
          (d.defaultView || window).setTimeout(wait, 1500);
        });
        const row = d.createElement('div');
        row.className = 'row';
        row.appendChild(ai);
        box.appendChild(row);
      }
      for (const cl of CLASSES) {
        const r = d.createElement('div');
        r.className = 'gear' + (cur && cur.id === cl.id ? ' on' : '') + (pick && pick.cls === cl.id ? ' pick' : '');
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = cl.icon + ' ' + cl.n + (pick && pick.cls === cl.id ? '  ✨' : '');
        const fx = d.createElement('small');
        fx.textContent = cl.w.map((w) => WEAPONS[w].n + ' (' + statOf(WEAPONS[w].k).icon + ')').join(', ') + ' · ' + cl.a.map((x) => ARMORS[x].n.toLowerCase()).join(', ') + ' · +' + CLASS_SKILL + ' ' + statOf(cl.skill).icon + ' ' + statOf(cl.skill).n;
        a.append(nm, fx);
        r.appendChild(a);
        if (!cur || cur.id !== cl.id) {
          const b = fightBtn(d, 'Choose', cl.about, () => { classSet(cl.id, pick && pick.cls === cl.id ? pick.wk : '', host.say); paint(); });
          if (pick && pick.cls === cl.id) b.className = 'rps';
          r.appendChild(b);
        } else { const on = d.createElement('small'); on.textContent = 'your class'; r.appendChild(on); }
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      if (cur) foot.appendChild(fightBtn(d, 'No class', 'Play without a class: the old skills (melee / ranged / magic) and gear names', () => { classSet('', '', host.say); paint(); }));
      else foot.appendChild(fightBtn(d, 'Your skill: ' + TYPES[v.type][1] + ' ' + TYPES[v.type][2], 'Without a class: click to learn the next skill (melee → ranged → magic) for ' + RPG.retype + ' money', () => { rpgNextType(host.say); paint(); }));
      foot.appendChild(fightBtn(d, '🎒 Gear', 'Your weapon and armor', () => { box.remove(); gearBox = null; openGearCard(host); }));
      foot.appendChild(fightBtn(d, 'Close', '', () => { box.remove(); gearBox = null; }));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    gearBox = { el: box, parent: host.parent, kind: 'class' };
  }
  const classLabel = (v) => { const cl = classOf(v); return cl ? cl.icon + ' ' + cl.n : '🎭 Class'; };
  const classTip = (v) => { const cl = classOf(v); return cl ? cl.n + ' with ' + gearName('weapon', v.w, v) + ' (' + TYPES[v.type][2] + ', rolls ' + statOf(heroStat(v)).n + ') and ' + gearName('armor', v.a, v) + ' – click to see or change the class' : 'Pick a class (Warrior, Assassin, Mage…) – or let the AI pick one from the story. Now: ' + TYPES[v.type][2] + ' without a class'; };
  // The gear card: what you carry and what the next tier costs. host = { d, parent, say }
  let gearBox = null; // the open gear card: { el, parent }
  function openGearCard(host) {
    const d = host.d;
    if (gearBox) { const same = gearBox.parent === host.parent; gearBox.el.remove(); gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const paint = () => {
      box.textContent = '';
      const v = rpgGet();
      const h = d.createElement('b');
      h.textContent = '🎒 Gear';
      const st = d.createElement('div');
      st.className = 'log';
      const cl = classOf(v);
      st.textContent = (cl ? cl.icon + ' ' + cl.n + ': ' + cl.w.map((w) => WEAPONS[w].n.toLowerCase()).join(', ') + ' · ' + cl.a.map((x) => ARMORS[x].n.toLowerCase()).join(', ') + '. Your weapon rolls ' + statOf(heroStat(v)).n + '. ' : '') +
        'In a fight you have ' + heroHp(v) + ' HP and deal about ' + heroDmg(v) + ' damage.  💰 ' + v.money + (cl ? '' : '  · 🎭 Pick a class for weapons and armor of your own.');
      box.append(h, st);
      for (const kind of ['weapon', 'armor']) {
        const g = GEAR[kind];
        const tier = v[kind === 'weapon' ? 'w' : 'a'];
        const r = d.createElement('div');
        r.className = 'gear';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = g.icon + ' ' + gearName(kind, tier, v);
        const pips = d.createElement('span');
        pips.className = 'pips';
        pips.textContent = '★'.repeat(tier) + '☆'.repeat(5 - tier);
        pips.title = 'Tier ' + tier + ' of 5';
        const fx = d.createElement('small');
        fx.textContent = tier ? '+' + g.plus[tier] + ' ' + g.unit : 'no bonus';
        a.append(nm, pips, fx);
        if (cl && (kind === 'weapon' ? cl.w : cl.a).length > 1) { // switch the kind: same ★ tier, free
          const sw = d.createElement('div');
          sw.className = 'kinds';
          for (const x of kind === 'weapon' ? cl.w : cl.a) {
            const on = (kind === 'weapon' ? v.wk : v.ak) === x;
            const b = fightBtn(d, kind === 'weapon' ? WEAPONS[x].n : ARMORS[x].n, kind === 'weapon' ? 'Fight with a ' + WEAPONS[x].n.toLowerCase() + ': ' + TYPES[WEAPONS[x].t][2] + ', rolls ' + statOf(WEAPONS[x].k).n + ' (same ★ tier, free)' : ARMORS[x].n + ': ' + Math.round(ARMORS[x].hp * 100) + '% of the armor\'s HP' + (ARMORS[x].dex ? ', ' + ARMORS[x].dex + ' on Dexterity rolls' : '') + ' (same ★ tier, free)', () => {
              const n = rpgGet();
              rpgSet(kind === 'weapon' ? { ...n, wk: x, wn: '', type: WEAPONS[x].t } : { ...n, ak: x, an: '' });
              paint();
            });
            if (on) b.className = 'on';
            sw.appendChild(b);
          }
          a.appendChild(sw);
        }
        r.appendChild(a);
        if (tier < 5) {
          const cost = g.price[tier + 1];
          const b = fightBtn(d, 'Buy ' + gearName(kind, tier + 1, v) + ' · ' + cost + ' 💰', 'Tier ' + (tier + 1) + ': +' + g.plus[tier + 1] + ' ' + g.unit + ' (now +' + g.plus[tier] + ')' + (v.money < cost ? ' – you have ' + v.money + ' money' : ''), () => { rpgBuy(kind, host.say); paint(); });
          b.disabled = v.money < cost;
          if (v.money >= cost) b.className = 'rps';
          r.appendChild(b);
        } else { const top = d.createElement('small'); top.textContent = 'the best there is'; r.appendChild(top); }
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      foot.appendChild(fightBtn(d, classLabel(v), classTip(v), () => { box.remove(); gearBox = null; openClassCard(host); }));
      foot.appendChild(fightBtn(d, 'Close', '', () => { box.remove(); gearBox = null; }));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    gearBox = { el: box, parent: host.parent };
  }
  // ─────────────────────────────── 🏯 Business ───────────────────────────────
  // The protagonist owns a business – a dojo, a shop, a tavern… Each member (student, regular, client…) pays a little
  // every day; the place costs its upkeep every day. Time is not a clock on the wall: the NovelAI script (3.51+) reads
  // the story as it grows and tells how much time passed in it ("the next morning", "three days later"), and whether the
  // story itself had someone join, quit, or money come in or go out. Recruiting is played with the stats (🎲 d20 + the
  // stat you pick, against how hard that person is to win over) and told by the AI. Members who grow unhappy (fees, empty
  // till) get a 💬 quest: talk to them in time or they leave. Kept per map, like the stats, bag and quests.
  const BIZ_KINDS = {
    dojo: { n: 'Dojo', icon: '🥋', who: 'student', whos: 'students', fee: 3, upkeep: 4, stat: 'str', show: 'with a display of your skill' },
    shop: { n: 'Shop', icon: '🏪', who: 'regular customer', whos: 'regular customers', fee: 4, upkeep: 5, stat: 'int', show: 'with your best wares' },
    tavern: { n: 'Tavern', icon: '🍺', who: 'regular', whos: 'regulars', fee: 3, upkeep: 5, stat: 'cha', show: 'with a round on the house' },
    smithy: { n: 'Smithy', icon: '⚒️', who: 'client', whos: 'clients', fee: 5, upkeep: 6, stat: 'str', show: 'with a piece of your finest work' },
    inn: { n: 'Inn', icon: '🛏', who: 'guest', whos: 'guests', fee: 5, upkeep: 6, stat: 'cha', show: 'with the best room in the house' },
    guild: { n: 'Guild', icon: '🛡', who: 'member', whos: 'members', fee: 4, upkeep: 5, stat: 'cha', show: 'with the guild\'s name' },
    other: { n: 'Business', icon: '🏠', who: 'member', whos: 'members', fee: 4, upkeep: 5, stat: 'cha', show: 'with what you offer' },
  };
  const BIZ = {
    size: [0, 6, 12, 20], grow: [0, 0, 150, 400], // how many members fit; what growing to that size costs
    fees: [{ n: 'Cheap', x: 0.6, d: -1, risk: 0.01 }, { n: 'Fair', x: 1, d: 0, risk: 0.03 }, { n: 'Pricey', x: 1.6, d: 1, risk: 0.08 }], // per member per day: risk of growing unhappy
    talkDays: 3, // an unhappy member waits this long for you to talk to them
    maxDays: 60, // one passage of time counts at most this much
  };
  const BIZ_APPROACH = {
    str: (n, b, k) => 'impress ' + n + ' with a show of strength so they join ' + b.name + ' as a ' + k.who,
    int: (n, b, k) => 'convince ' + n + ' with clear reasons to join ' + b.name + ' as a ' + k.who,
    cha: (n, b, k) => 'persuade ' + n + ' to join ' + b.name + ' as a ' + k.who,
    dex: (n, b, k) => 'win ' + n + ' over with a display of speed and skill, so they join ' + b.name + ' as a ' + k.who,
  };
  // 🏗 Facilities: what the place has. Each one bought shows up as a room or a corner on the map inside the business.
  // fx: cap = room for more members · fee = % more income · rec = + on recruiting rolls · calm = members grow unhappy less
  // (× this) · train = + stat experience on 🥋 A day at work · upkeep = 💰 a day.
  const BIZ_BASE_ROOM = { dojo: ['Training hall', '🥋'], shop: ['Shop floor', '🏪'], tavern: ['Taproom', '🍺'], smithy: ['Forge', '⚒️'], inn: ['Common room', '🛏'], guild: ['Guild hall', '🛡'], other: ['Main room', '🏠'] };
  const BIZ_HOUSE_KIND = { dojo: 'hall', shop: 'shop', tavern: 'tavern', smithy: 'smith', inn: 'tavern', guild: 'hall', other: 'house' };
  const BIZ_FAC = {
    dojo: [['Punching bags', '🥊', 60, { fee: 10, train: 2 }], ['Extra training room', '🏋️', 150, { cap: 6 }], ['Sparring ring', '🤼', 200, { rec: 2 }],
      ['Bathhouse', '♨️', 120, { calm: 0.5 }], ['Weapon rack', '🗡', 90, { fee: 15 }], ['Dormitory', '🛏', 250, { cap: 4, calm: 0.7 }]],
    shop: [['Shelves', '🧺', 60, { fee: 10 }], ['Storage room', '📦', 150, { cap: 6 }], ['Shop window', '🪟', 120, { rec: 2 }], ['Tea corner', '🍵', 100, { calm: 0.5 }], ['Painted sign', '🪧', 40, { rec: 1 }]],
    tavern: [['Kitchen', '🍲', 120, { fee: 20 }], ['Stage', '🎻', 150, { rec: 2 }], ['Back room', '🚪', 150, { cap: 6 }], ['Wine cellar', '🍷', 100, { fee: 10 }], ['Fireplace', '🔥', 80, { calm: 0.5 }]],
    smithy: [['Second anvil', '⚒', 150, { cap: 6 }], ['Bellows', '🌬', 80, { fee: 15 }], ['Display rack', '🗡', 100, { rec: 2 }], ['Quench trough', '💧', 60, { fee: 5, train: 2 }], ['Rest corner', '🪑', 80, { calm: 0.5 }]],
    inn: [['Guest rooms', '🛏', 200, { cap: 6 }], ['Kitchen', '🍲', 120, { fee: 20 }], ['Stable', '🐎', 120, { rec: 2 }], ['Bath', '♨️', 120, { calm: 0.5 }], ['Painted sign', '🪧', 40, { rec: 1 }]],
    guild: [['Meeting hall', '🏛', 200, { cap: 6 }], ['Notice board', '📋', 50, { rec: 2 }], ['Archives', '📚', 120, { fee: 10 }], ['Training yard', '🎯', 150, { train: 3 }], ['Lounge', '🛋', 100, { calm: 0.5 }]],
    other: [['Extra room', '🚪', 150, { cap: 6 }], ['Painted sign', '🪧', 40, { rec: 1 }], ['Storage room', '📦', 100, { fee: 10 }], ['Lounge', '🛋', 100, { calm: 0.5 }], ['Display', '🪟', 120, { rec: 2 }]],
  };
  // 💰 The price of your own idea, from what it does: each effect has its price, and the sum is rounded to 5.
  //   room 25 a place · income 6 a % · recruiting 60 a point · happier members 240 × how much calmer (0.5 → 120) · training 30 a point
  const BIZ_PRICE = { cap: 25, fee: 6, rec: 60, calm: 240, train: 30, min: 30 };
  const BIZ_LIMIT = { cap: 8, fee: 25, rec: 3, calm: 0.5, train: 4 }; // the most one facility can do
  const facPrice = (fx) => Math.max(BIZ_PRICE.min, Math.round(((fx.cap || 0) * BIZ_PRICE.cap + (fx.fee || 0) * BIZ_PRICE.fee + (fx.rec || 0) * BIZ_PRICE.rec +
    (fx.calm ? (1 - fx.calm) * BIZ_PRICE.calm : 0) + (fx.train || 0) * BIZ_PRICE.train) / 5) * 5);
  const facClamp = (fx) => {
    const o = {};
    const n = (v, hi) => Math.max(0, Math.min(hi, Math.round(Number(v) || 0)));
    if (n(fx.cap, BIZ_LIMIT.cap)) o.cap = n(fx.cap, BIZ_LIMIT.cap);
    if (n(fx.fee, BIZ_LIMIT.fee)) o.fee = n(fx.fee, BIZ_LIMIT.fee);
    if (n(fx.rec, BIZ_LIMIT.rec)) o.rec = n(fx.rec, BIZ_LIMIT.rec);
    if (n(fx.train, BIZ_LIMIT.train)) o.train = n(fx.train, BIZ_LIMIT.train);
    const c = Number(fx.calm);
    if (c && c < 1) o.calm = Math.round(Math.max(BIZ_LIMIT.calm, Math.min(0.95, c)) * 100) / 100;
    return o;
  };
  // without the AI: what the words say (a bigger room, things to sell, something people see, somewhere to rest, gear to train with)
  function facGuess(text) {
    const t = String(text || '').toLowerCase();
    const big = /\b(big|large|huge|grand|spacious|two[- ]stor|second floor|wing)\b/.test(t) ? 1.5 : /\b(small|tiny|little|corner)\b/.test(t) ? 0.6 : 1;
    const fx = {};
    if (/\b(room|hall|dorm|bunk|bed|floor|wing|space|loft|annex|quarters)/.test(t)) fx.cap = Math.round(4 * big);
    if (/\b(sell|shop|stall|counter|wares|goods|lesson|class|menu|kitchen|bar|service|premium|luxur|fine|exclusive)/.test(t)) fx.fee = Math.round(10 * big);
    if (/\b(sign|banner|window|display|statue|gate|poster|stage|show|famous|advert|visible|street)/.test(t)) fx.rec = big > 1 ? 2 : 1;
    if (/\b(garden|bath|onsen|spring|lounge|tea|rest|calm|quiet|meditat|pond|shrine|fireplace|music|comfort)/.test(t)) fx.calm = big > 1 ? 0.5 : 0.7;
    if (/\b(train|bag|dummy|dummies|weight|target|ring|mat|equipment|gear|rack|tool|anvil|forge|practice)/.test(t)) fx.train = Math.round(2 * big);
    if (!Object.keys(fx).length) fx.calm = 0.8;
    return facClamp(fx);
  }
  const facPriceText = (fx) => [fx.cap ? fx.cap + ' room × ' + BIZ_PRICE.cap : '', fx.fee ? fx.fee + '% × ' + BIZ_PRICE.fee : '', fx.rec ? fx.rec + ' recruiting × ' + BIZ_PRICE.rec : '',
    fx.calm ? 'calmer ' + Math.round((1 - fx.calm) * 100) + '% × ' + (BIZ_PRICE.calm / 100) : '', fx.train ? fx.train + ' training × ' + BIZ_PRICE.train : ''].filter(Boolean).join(' + ') + ' (at least ' + BIZ_PRICE.min + ')';
  const facUpkeep = (cost) => Math.max(1, Math.round(cost / 60)); // 💰 a day for what it costs to run
  const fxText = (fx) => [fx.cap ? '+' + fx.cap + ' room' : '', fx.fee ? '+' + fx.fee + '% income' : '', fx.rec ? '+' + fx.rec + ' recruiting' : '', fx.calm ? (fx.calm <= 0.55 ? 'much happier members' : fx.calm <= 0.75 ? 'happier members' : 'slightly happier members') : '', fx.train ? '+' + fx.train + ' training' : ''].filter(Boolean).join(', ');
  function bizFx(b) {
    const o = { cap: 0, fee: 0, rec: 0, calm: 1, train: 0, upkeep: 0 };
    for (const f of b.fac || []) { const x = f.fx || {}; o.cap += x.cap || 0; o.fee += x.fee || 0; o.rec += x.rec || 0; o.train += x.train || 0; if (x.calm) o.calm *= x.calm; o.upkeep += facUpkeep(f.cost || 60); }
    return o;
  }
  const bizCap = (b) => BIZ.size[b.size || 1] + bizFx(b).cap;
  // a new place on a map record, at a free spot near the middle
  function bizPlaceTile(rec, name, ic, d, size) {
    rec.tiles = rec.tiles || [];
    const ratio = 480 / 336, w = MAP_SIZES[size] || MAP_SIZES.m, h = w * ratio;
    const taken = rec.tiles.map((t) => ({ x: t.x, y: t.y, w: MAP_SIZES[t.s] || MAP_SIZES.m, h: (MAP_SIZES[t.s] || MAP_SIZES.m) * ratio }));
    const free = (x, y) => !taken.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y);
    const order = [];
    for (let r = 0; r <= 1; r += 0.125) for (let c = 0; c <= 1; c += 0.125) order.push([c, r]);
    order.sort((a, b2) => Math.hypot(a[0] - 0.5, (a[1] - 0.5) * 0.8) - Math.hypot(b2[0] - 0.5, (b2[1] - 0.5) * 0.8));
    let at = null;
    for (const [c, r] of order) { const x = 4 + c * (92 - w), y = 8 + r * (84 - h); if (free(x, y)) { at = { x, y }; break; } }
    if (!at) at = { x: 4 + Math.random() * (92 - w), y: 8 + Math.random() * (84 - h) };
    const tile = { id: 't' + Date.now().toString(36) + rec.tiles.length, n: name, ic, c: MAP_COLORS[rec.tiles.length % MAP_COLORS.length], s: size || 'm', msg: '', d: d || '', x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
    rec.tiles.push(tile);
    return tile;
  }
  // 🏯 the business as a building on the map you are looking at (a town map); → '' or why not
  // The town map the business belongs on: the one shown, or the town it lies in, or the story's first town.
  function bizTownMap(st) {
    const cur = mapRec(st);
    const lv = (r) => (MAP_LEVELS[r.level] ? r.level : 'town');
    for (let r = cur, n = 0; r && n < 8; r = r.parent ? st.list.find((x) => x.id === r.parent) : null, n++) if (lv(r) === 'town') return r;
    return mapMine(st).find((r) => lv(r) === 'town') || cur || null;
  }
  const bizPlaceOk = (b) => { if (!b || !b.at) return false; const rec = mapStore().list.find((r) => r.id === b.at.map); return !!(rec && (rec.tiles || []).some((t) => t.id === b.at.tile)); };
  // 🏯 The business gets its place on the town map – its own building (or the place of that name, if the map has one),
  // with a map inside and its main room. → '' or why not
  function bizBuild(b) {
    const st = mapStore();
    let rec = bizTownMap(st);
    if (!rec) { rec = { id: 'm' + Date.now().toString(36), name: 'Map 1', tiles: [], here: '', story: storyKey() || '' }; st.list.push(rec); useMap(st, rec.id); }
    const k = bizKind(b);
    let t = (rec.tiles || []).find((x) => x.n.toLowerCase() === b.name.toLowerCase());
    if (!t) { t = bizPlaceTile(rec, b.name, k.icon, 'your ' + k.n.toLowerCase(), 'l'); t.k = BIZ_HOUSE_KIND[b.kind] || 'house'; }
    GM_setValue('maps', st);
    b.at = { map: rec.id, tile: t.id, n: t.n };
    bizInside(b);
    bizPeople(b);
    return '';
  }
  // 👥 The members are there: people on the map inside the business (the ones who left go).
  function bizPeople(b) {
    if (!b || !b.at) return;
    const inside = bizInside(b);
    if (!inside) return;
    const st = mapStore();
    const rec = st.list.find((r) => r.id === inside);
    if (!rec) return;
    const all = [...(b.members || []).map((m) => ({ n: m.n, job: bizKind(b).who })), ...(b.staff || []).map((x) => ({ n: x.n, job: staffName(b, x.role).toLowerCase() }))];
    const names = new Set(all.map((m) => m.n));
    const was = Array.isArray(rec.people) ? rec.people : [];
    const list = was.filter((p) => !p.biz || names.has(p.n));
    for (const m of all) {
      if (list.some((p) => p.n === m.n)) continue;
      list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: m.n, g: Math.random() < 0.5 ? 'f' : 'm', job: m.job,
        c: MAP_COLORS[list.length % MAP_COLORS.length], x: Math.round((12 + Math.random() * 72) * 10) / 10, y: Math.round((22 + Math.random() * 58) * 10) / 10, biz: 1, met: 1 });
    }
    if (list.length !== was.length || list.some((p, i) => p !== was[i])) { rec.people = list; GM_setValue('maps', st); }
  }
  // 🚪 the map inside the business (made the first time, with its main room); → its id or ''
  function bizInside(b) {
    if (!b.at) return '';
    let st = mapStore();
    const home = st.list.find((r) => r.id === b.at.map);
    const t = home && (home.tiles || []).find((x) => x.id === b.at.tile);
    if (!t) return '';
    let child = t.sub ? st.list.find((r) => r.id === t.sub) : null;
    if (!child) {
      const back = (mapRec(st) || {}).id;
      useMap(st, home.id);
      if (mapZoomIn(t.id)) return '';
      st = mapStore();
      child = mapRec(st);
      if (back && back !== child.id) useMap(st, back);
      st = mapStore();
      child = st.list.find((r) => r.id === child.id);
    }
    if (!(child.tiles || []).length) {
      const base = BIZ_BASE_ROOM[b.kind] || BIZ_BASE_ROOM.other;
      bizPlaceTile(child, base[0], base[1], 'the heart of ' + b.name, 'l');
      for (const f of b.fac || []) bizPlaceTile(child, f.n, f.ic, f.d || fxText(f.fx || {}), f.fx && f.fx.cap ? 'l' : 'm');
      GM_setValue('maps', st);
    }
    return child.id;
  }
  // 🏗 buy a facility: → '' or why not
  function bizBuy(b, f, say) {
    const v = rpgGet();
    if (v.money < f.cost) return f.n + ' costs ' + f.cost + ' 💰 – you have ' + v.money + '.';
    if ((b.fac || []).some((x) => x.n.toLowerCase() === f.n.toLowerCase())) return b.name + ' already has ' + f.n.toLowerCase() + '.';
    rpgSet({ ...v, money: v.money - f.cost });
    b.fac = (b.fac || []).concat({ n: f.n, ic: f.ic, cost: f.cost, fx: f.fx, d: f.d || '', day: bizDay(b) });
    bizLog(b, '🏗 ' + f.ic + ' ' + f.n + ' added (−' + f.cost + ' 💰): ' + fxText(f.fx));
    const inside = bizInside(b);
    if (inside) { const st = mapStore(); const rec = st.list.find((r) => r.id === inside); if (rec && !(rec.tiles || []).some((t) => t.n.toLowerCase() === f.n.toLowerCase())) { bizPlaceTile(rec, f.n, f.ic, f.d || fxText(f.fx), f.fx && f.fx.cap ? 'l' : 'm'); GM_setValue('maps', st); } }
    bizSet(b);
    const told = bizTell('You have ' + f.n.toLowerCase() + ' added to ' + b.name + '.', { event: 'have ' + f.n.toLowerCase() + ' added to ' + b.name + ' (' + bizKind(b).n.toLowerCase() + ')', about: (f.d ? f.d + '; ' : '') + 'paying ' + f.cost + ' gold; the work being done, and how the ' + bizKind(b).whos + ' react to it' }, () => {});
    if (say) say('🏗 ' + f.ic + ' ' + f.n + ' – ' + fxText(f.fx) + '. ' + (inside ? 'It is on the map inside ' + b.name + '.' : ''));
    if (told === false && say) say('🏗 ' + f.n + ' is built – but it was not written into the story: keep the script\'s 🎨 Illustration panel open.');
    return '';
  }
  const bizWatch = new Set();
  const bizGet = () => { const v = GM_getValue(ownSlot('biz'), null); return v && v.name ? v : null; };
  const bizKind = (b) => { const k = BIZ_KINDS[b.kind] || BIZ_KINDS.other; return { ...k, icon: b.icon || k.icon, who: b.who || k.who, whos: b.whos || k.whos, n: b.kindName || k.n }; };
  const bizDaily = (b) => {
    const fee = BIZ.fees[b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1];
    const fx = bizFx(b);
    const gross = Math.round((b.members || []).reduce((a, m) => a + memberFee(b, m) * moodPay(moodOf(m)), 0) * fee.x * (1 + fx.fee / 100) * 10) / 10; // 😊 happy ones pay more
    const boss = staffOf(b, 'boss');
    const run = boss ? 1 + STAFF.boss * staffWork(boss) : bizAway(b) ? STAFF.away : 1; // 🧑‍🏫 run well, or nobody runs it
    const upkeep = bizKind(b).upkeep * (b.size || 1) + fx.upkeep + bizWages(b);
    const g = Math.round(gross * run * 10) / 10;
    return { gross: g, upkeep, net: Math.round((g - upkeep) * 10) / 10 };
  };
  const bizDay = (b) => Math.floor(b.day || 0) + 1;
  // 😊 Mood: every member has one, 0–100. Each day it moves toward what the place gives them: the fee, the facilities that
  // make them happier, a till that cannot pay the upkeep, a crowded place – and a temper of their own. Bad days come now
  // and then; the story itself can lift or sink someone; 💬 talking to them and 🥋 a day of work with them lift it.
  // Happy members pay a little more (tips, extra lessons) and now and then bring a friend; unhappy ones pay less, and
  // below 35 they want a talk (a 💬 quest) – missed, they leave.
  const MOOD = { start: 70, base: 60, fee: [12, 0, -18], calm: 40, unpaid: -25, crowd: -8, pace: 0.2, dip: 0.04, dipBy: 15, story: 15,
    talk: 20, quest: 25, work: 6, unhappy: 35, happy: 75, glad: 85, friend: 0.06 };
  const MOOD_DIPS = ['something at home weighs on them', 'they feel overlooked', 'a rival place tempts them', 'they had a quarrel with another member', 'they feel they are not getting better'];
  const moodOf = (m) => (typeof m.mood === 'number' ? m.mood : m.risk ? 30 : MOOD.start);
  const moodFace = (v) => (v >= MOOD.glad ? '😄' : v >= MOOD.happy ? '🙂' : v >= 50 ? '😐' : v >= MOOD.unhappy ? '😕' : v >= 20 ? '😟' : '😠');
  const moodWord = (v) => (v >= MOOD.glad ? 'delighted' : v >= MOOD.happy ? 'happy' : v >= 50 ? 'content' : v >= MOOD.unhappy ? 'unsure' : v >= 20 ? 'unhappy' : 'angry');
  const moodPay = (v) => (v >= MOOD.happy ? 1.2 : v < MOOD.unhappy ? 0.7 : 1);
  // ⭐ A member's status: how hard they were to win over. Easy ones pay less, hard ones more.
  const BIZ_TIER = [null, { n: 'Common', st: '★', pay: 0.7 }, { n: 'Respected', st: '★★', pay: 1 }, { n: 'Distinguished', st: '★★★', pay: 1.5 }];
  const tierOf = (m) => Math.max(1, Math.min(3, m.tier || 2));
  // 📈 Seniority: the longer they stay, the higher their level – they pay more, and expect more (their mood drifts lower
  // and bad days come more often).
  const SENIOR = { every: 7, max: 10, pay: 0.08, dip: 0.15, mood: 2 };
  const lvlOf = (b, m) => Math.min(SENIOR.max, 1 + Math.floor(Math.max(0, bizDay(b) - (m.since || 1)) / SENIOR.every));
  const memberFee = (b, m) => Math.round((m.fee || 0) * BIZ_TIER[tierOf(m)].pay * (1 + SENIOR.pay * (lvlOf(b, m) - 1)) * 10) / 10;
  // 💬 Members come up to you now and then: what they want depends on their mood.
  // 👔 Staff: people you pay a wage every day. The 🧑‍🏫 boss (instructor, shopkeeper, barkeep…) runs the place while you are
  // away – without one, after a few days nobody runs it: half the income, and the members feel it. The 🧹 caretaker
  // keeps the members happier. The 📣 crier brings in new people now and then. Skill ★ to ★★★ (and a higher wage);
  // a trait: steady, loyal (content more easily), lazy (does a bit less), ambitious (wants a raise now and then).
  // Staff have moods too; an unhappy one comes up to you, and one left too unhappy quits.
  const BIZ_STAFF = {
    boss: { icon: '🧑‍🏫', does: 'runs the place while you are away', names: { dojo: 'Instructor', shop: 'Shopkeeper', tavern: 'Barkeep', smithy: 'Journeyman smith', inn: 'Innkeeper', guild: 'Steward', other: 'Manager' }, wage: [0, 4, 6, 9] },
    care: { icon: '🧹', does: 'keeps the members happy', names: { other: 'Caretaker' }, wage: [0, 2, 3, 5] },
    crier: { icon: '📣', does: 'brings in new people', names: { other: 'Crier' }, wage: [0, 2, 3, 5] },
  };
  const STAFF_TRAIT = { steady: 'steady', loyal: 'loyal – content more easily', lazy: 'lazy – does a bit less', ambitious: 'ambitious – wants a raise now and then' };
  const STAFF = { neglect: 3, away: 0.5, boss: 0.05, care: 6, crier: 0.05, quit: 15, low: 30, raiseEvery: 21 };
  const aAn = (w) => (/^[aeiou]/i.test(String(w)) ? 'an ' : 'a ') + w;
  const staffName = (b, r) => BIZ_STAFF[r].names[b.kind] || BIZ_STAFF[r].names.other;
  const staffOf = (b, r) => (b.staff || []).find((s) => s.role === r) || null;
  const staffWork = (s) => (s ? Math.max(0.5, s.skill - (s.trait === 'lazy' ? 0.5 : 0)) : 0);
  const bizAway = (b) => !staffOf(b, 'boss') && bizDay(b) - (b.workDay || 1) > STAFF.neglect; // nobody has run it for days
  const bizWages = (b) => (b.staff || []).reduce((a, s) => a + (s.wage || 0), 0);
  function staffTarget(b, s) {
    let t = 60 + (s.trait === 'loyal' ? 12 : 0) + (b.unpaid ? MOOD.unpaid : 0);
    if (s.trait === 'ambitious' && bizDay(b) - (s.raised || s.since || 1) > STAFF.raiseEvery) t -= 35; // overdue a raise
    t += Math.max(-10, Math.min(10, ((s.wage || 0) - BIZ_STAFF[s.role].wage[s.skill]) * 4)); // paid above or below the going wage
    return Math.max(5, Math.min(95, t));
  }
  // ⚡ Events: something happens at the business now and then (about one in eight days), grown out of the story by the AI
  // (script 3.55+) – or one of these when the AI cannot. 2–3 ways to answer; left alone for 3 days, it answers itself.
  const BIZ_EVENT = { chance: 0.12, wait: 3 };
  function bizEventLocal(b) {
    const k = bizKind(b);
    const m = (b.members || [])[Math.floor(Math.random() * Math.max(1, (b.members || []).length))];
    const list = [
      { title: 'A rival comes calling', what: 'Someone from a rival place turns up at ' + b.name + ' and mocks it in front of the ' + k.whos + '.', choices: [
        { label: 'challenge them to prove it', kind: 'try', stat: 'Strength', d: 2, win: { gold: 30, mood: 12 }, lose: { gold: 0, mood: -12 } },
        { label: 'talk them down with a smile', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: 8 }, lose: { gold: 0, mood: -6 } },
        { label: 'ignore them', kind: 'ignore', win: { gold: 0, mood: -8 } }] },
      { title: 'The roof leaks', what: 'Rain finds its way through the roof of ' + b.name + ' and the ' + k.whos + ' grumble.', choices: [
        { label: 'pay a roofer to fix it', kind: 'pay', gold: 40, win: { gold: -40, mood: 6 } },
        { label: 'climb up and patch it yourself', kind: 'try', stat: 'Dexterity', d: 2, win: { gold: 0, mood: 8 }, lose: { gold: -20, mood: -6 } },
        { label: 'let it drip for now', kind: 'ignore', win: { gold: 0, mood: -10 } }] },
      { title: 'A wealthy visitor', what: 'A rich visitor offers good money for private time at ' + b.name + ' – the regulars would have to wait.', choices: [
        { label: 'take the money', kind: 'gain', gold: 60, win: { gold: 60, mood: -10 } },
        { label: 'win them over as a ' + k.who + ' instead', kind: 'try', stat: 'Charisma', d: 3, win: { gold: 40, mood: 5 }, lose: { gold: 0, mood: -4 } },
        { label: 'politely refuse', kind: 'ignore', win: { gold: 0, mood: 4 } }] },
      { title: 'Trouble between ' + k.whos, what: (m ? m.n + ' and another ' + k.who : 'Two ' + k.whos) + ' have fallen out, and the mood at ' + b.name + ' sours.', choices: [
        { label: 'settle it between them', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: 10 }, lose: { gold: 0, mood: -10 } },
        { label: 'treat everyone to a meal', kind: 'pay', gold: 30, win: { gold: -30, mood: 8 } },
        { label: 'let them sort it out', kind: 'ignore', win: { gold: 0, mood: -8 } }] },
    ];
    return list[Math.floor(Math.random() * list.length)];
  }
  let bizEventBusy = false;
  function bizEventAsk() {
    const b = bizGet();
    if (!b || b.event || bizEventBusy) return;
    bizEventBusy = true;
    const put = (e, ai) => {
      bizEventBusy = false;
      const nb = bizGet();
      if (!nb || nb.event || !e) return;
      nb.event = { ...e, id: 'e' + Date.now().toString(36), until: bizDay(nb) + BIZ_EVENT.wait, ai: !!ai };
      bizLog(nb, '⚡ ' + e.title + ' – ' + e.what);
      bizSet(nb);
      bizSay('⚡ ' + bizKind(nb).icon + ' ' + nb.name + ': ' + e.title + ' – open the business card to answer it.');
    };
    const k = bizKind(b);
    const id = 'be' + Date.now().toString(36);
    if (!scriptAtLeast(3, 55) || !sendCastRequest({ bizevent: { id, name: b.name, kind: k.n, who: k.who, whos: k.whos, members: (b.members || []).map((m) => m.n),
      staff: (b.staff || []).map((s) => s.n + ' (' + staffName(b, s.role).toLowerCase() + ')'), fac: (b.fac || []).map((f) => f.n), mood: moodWord(moodAvg(b)), money: rpgGet().money } })) { put(bizEventLocal(b)); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = readMapAnswer(id);
      if (!a && ++n < 90) return;
      clearInterval(timer);
      if (a && a.ok && Array.isArray(a.choices) && a.choices.length >= 2) put({ title: a.title, what: a.what, choices: a.choices.slice(0, 3) }, true);
      else put(bizEventLocal(b));
    }, 1000);
  }
  // the effect of an answer: gold for you, mood for every member; → a short line
  function bizEventApply(b, eff, title, label) {
    const gold = Math.round(Number(eff && eff.gold) || 0), mood = Math.round(Number(eff && eff.mood) || 0);
    if (gold) { const v = rpgGet(); const pay = Math.max(-v.money, gold); rpgSet({ ...v, money: v.money + pay }); b.earned = (b.earned || 0) + pay; }
    if (mood) for (const m of b.members || []) moodSet(m, moodOf(m) + mood, mood < 0 ? title.toLowerCase() : '');
    const t = (gold ? (gold > 0 ? '+' : '−') + Math.abs(gold) + ' 💰' : '') + (gold && mood ? ', ' : '') + (mood ? (mood > 0 ? '😊 +' : '😞 −') + Math.abs(mood) + ' mood' : '');
    bizLog(b, '⚡ ' + title + ': ' + label + (t ? ' → ' + t : ''));
    return t;
  }
  // 🎉 Promotions: events you hold to bring new people in – played like a quest in steps (attempts with your stats,
  // a real fight quest on the map), told in the story. Each step won makes the result better: more newcomers, of a
  // higher status, and a happier place. Unfinished within its days, it fizzles.
  const BIZ_PROMO = {
    publicity: { n: 'Publicity day', icon: '📣', cost: 30, days: 5, about: 'flyers around town and an open day', steps: [
      { n: 'hand out flyers all over town', kind: 'try', stat: 'cha', d: 1 },
      { n: 'show what the place can do to the crowd on the open day', kind: 'try', stat: 'own', d: 2 }],
      reward: { base: 1, per: 1, tiers: [1, 2], mood: 6 } },
    championship: { n: 'Championship', icon: '🏆', cost: 80, days: 7, for: ['dojo', 'guild'], members: 2, about: 'a tournament at the place, with prizes – your students fight, you train and coach them', steps: [
      { n: 'announce the championship and draw fighters from all around', kind: 'try', stat: 'cha', d: 2 },
      { n: 'train the students hard for the tournament', kind: 'try', stat: 'own', d: 2, train: 1 },
      { n: 'the bouts: your best students fight the challengers', kind: 'bouts' },
      { n: 'the final: coach your best student to victory', kind: 'final', stat: 'cha', d: 3 }],
      reward: { base: 1, per: 1.2, tiers: [2, 3], mood: 15, gold: 60 } },
    contest: { n: 'Contest', icon: '🏆', cost: 60, days: 7, for: ['smithy', 'shop', 'tavern', 'inn', 'other'], about: 'a contest everyone in town talks about', steps: [
      { n: 'spread the word about the contest', kind: 'try', stat: 'cha', d: 2 },
      { n: 'run the contest day without a hitch', kind: 'try', stat: 'int', d: 2 },
      { n: 'outshine the best entrant in the end', kind: 'try', stat: 'own', d: 3 }],
      reward: { base: 1, per: 1.5, tiers: [2, 3], mood: 12, gold: 40 } },
  };
  const CONTEST_NAME = { smithy: 'Forging contest', shop: 'Grand sale', tavern: 'Music night', inn: 'Harvest feast', other: 'Grand contest' };
  const promoName = (b, id) => (id === 'contest' ? CONTEST_NAME[b.kind] || CONTEST_NAME.other : BIZ_PROMO[id].n);
  const promoFor = (b) => Object.keys(BIZ_PROMO).filter((id) => !BIZ_PROMO[id].for || BIZ_PROMO[id].for.includes(b.kind));
  const promoStat = (b, s) => (s === 'own' ? bizKind(b).stat : s);
  // 🥋 how strong a student is in a bout: their level and status, how they feel, the training, the facilities
  function fighterPower(b, m, p) {
    const trained = p && (p.steps || []).some((s) => s.train && s.won);
    return lvlOf(b, m) + tierOf(m) * 1.5 + (moodOf(m) - 50) / 20 + (trained ? 2 : 0) + bizFx(b).train * 0.5 + (m.champ ? 1 : 0);
  }
  const fighters = (b, p) => [...(b.members || [])].sort((x, y) => fighterPower(b, y, p) - fighterPower(b, x, p));
  // ⚔️ the bouts: up to three of your best against challengers; the step goes well when at least half win
  function promoBouts(b) {
    const p = b.promo;
    const s = p.steps[p.at];
    const res = [];
    const taken = bizTaken(b, p.foes || []);
    for (const m of fighters(b, p).slice(0, 3)) {
      const foe = bizNewName(b, taken) || 'a challenger';
      p.foes = [...(p.foes || []), foe];
      const pow = fighterPower(b, m, p), foePow = 3 + Math.random() * 5;
      const won = Math.random() < Math.max(0.1, Math.min(0.9, 0.5 + (pow - foePow) / 8));
      res.push({ n: m.n, foe, won: won ? 1 : 0 });
      moodSet(m, moodOf(m) + (won ? 8 : -4));
    }
    const wins = res.filter((r) => r.won).length;
    s.res = res; s.done = 1; s.won = res.length && wins * 2 >= res.length ? 1 : 0;
    bizLog(b, p.icon + ' The bouts: ' + res.map((r) => r.n + (r.won ? ' beat ' : ' lost to ') + r.foe).join(', ') + (s.won ? ' ✅' : ' ❌'));
    p.at++;
    return res;
  }
  // the end: newcomers (walk-ins in 🤝 Recruit), mood, prize money
  function promoFinish(b, why) {
    const p = b.promo;
    if (!p) return '';
    const def = BIZ_PROMO[p.id];
    const won = (p.steps || []).filter((s) => s.won).length, all = (p.steps || []).length;
    const rw = def.reward;
    const n = Math.max(0, Math.round(rw.base + rw.per * won));
    const top = won === all ? rw.tiers[1] : rw.tiers[0];
    const names = [];
    for (let i = 0; i < n && (b.friends || []).length < 8; i++) {
      const fn = bizNewName(b);
      if (!fn) break;
      const tier = i === 0 ? top : Math.max(1, top - (i % 2));
      b.friends = (b.friends || []).concat({ n: fn, d: 'came after the ' + p.name.toLowerCase(), by: p.name, tier });
      names.push(fn + ' ' + BIZ_TIER[tier].st);
    }
    const mood = Math.round(rw.mood * (all ? won / all : 0)) - (won ? 0 : 5);
    for (const m of b.members || []) moodSet(m, moodOf(m) + mood);
    let gold = 0;
    if (rw.gold && won === all) { gold = rw.gold; const v = rpgGet(); rpgSet({ ...v, money: v.money + gold }); b.earned = (b.earned || 0) + gold; }
    const line = p.icon + ' ' + p.name + (why ? ' ' + why : ' is over') + ': ' + won + ' of ' + all + ' steps went well' + (names.length ? ' – ' + names.length + ' newcomer' + (names.length > 1 ? 's' : '') + ' want to join (' + names.join(', ') + ')' : ' – nobody new came') +
      (mood ? ', mood ' + (mood > 0 ? '+' : '−') + Math.abs(mood) : '') + (gold ? ', +' + gold + ' 💰 from sponsors' : '');
    bizLog(b, line);
    b.promoDone = (b.promoDone || 0) + 1;
    b.promo = null;
    return line;
  }
  // a fight step: its quest on the map
  function promoQuest(b) {
    const p = b.promo;
    const s = p && p.steps[p.at];
    if (!s || s.kind !== 'quest' || s.q) return '';
    const q = questAdd({ enemy: s.enemy, count: s.count, str: s.str, title: p.name + ': beat the ' + s.enemy + 's', giver: b.name });
    if (!q) return '📜 Three quests are open already – finish one, then come back.';
    s.q = q.id;
    return '';
  }
  // has the fight quest been won (or given up)? → moves on
  function promoCheck(b) {
    const p = b.promo;
    const s = p && p.steps[p.at];
    if (!s || s.kind !== 'quest' || !s.q) return false;
    const q = getQuests().find((x) => x.id === s.q);
    if (q && !q.done) return false;
    s.done = 1; s.won = q ? 1 : 0;
    bizLog(b, p.icon + ' ' + p.name + ': ' + (q ? 'the ' + s.enemy + 's are beaten' : 'the fights were given up'));
    p.at++;
    return true;
  }
  const BIZ_ASK = { chance: 0.07, wait: 2, listen: 15, ignore: -8, max: 3,
    glad: ['wants to learn something new from you', 'has an idea for the place', 'wants to thank you', 'brought you a small gift', 'asks about your past'],
    fine: ['has a question about training', 'wants advice about something personal', 'brings some news from town', 'asks if they could bring a friend along one day'],
    low: ['complains about the fee', 'has trouble with another member', 'wonders if this place is right for them', 'feels nobody notices how hard they try'] };
  function moodTarget(b, m) { // where their mood is heading, and the biggest reason against it
    const fx = bizFx(b);
    const lv = b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1;
    const parts = [[MOOD.fee[lv], lv === 2 ? 'the fee feels too high' : lv === 0 ? 'the fee is cheap' : ''], [(1 - fx.calm) * MOOD.calm, 'the facilities'],
      [b.unpaid ? MOOD.unpaid : 0, 'the place looks short of money'], [(b.members || []).length > bizCap(b) * 0.85 ? MOOD.crowd : 0, 'it is crowded'], [m.bias || 0, m.bias < 0 ? 'it is their nature to grumble' : ''], [-(lvlOf(b, m) - 1) * SENIOR.mood, 'after so long they expect more'],
      [staffOf(b, 'care') ? STAFF.care * staffWork(staffOf(b, 'care')) : 0, 'the caretaker'], [bizAway(b) ? -10 : 0, 'nobody runs the place while you are away']];
    const t = Math.max(5, Math.min(95, MOOD.base + parts.reduce((a, p) => a + p[0], 0)));
    const worst = parts.filter((p) => p[0] < 0 && p[1]).sort((a, c) => a[0] - c[0])[0];
    return { t: Math.round(t), why: worst ? worst[1] : '' };
  }
  const moodAvg = (b) => ((b.members || []).length ? Math.round(b.members.reduce((a, m) => a + moodOf(m), 0) / b.members.length) : 0);
  const moodRec = (b) => { const a = moodAvg(b); return !(b.members || []).length ? 0 : a >= MOOD.happy ? 1 : a < 40 ? -1 : 0; }; // word of mouth
  function moodSet(m, v, why) { m.mood = Math.max(0, Math.min(100, Math.round(v))); if (why) m.why = String(why).slice(0, 60); }
  function bizLog(b, t) { b.log = (b.log || []).concat({ day: bizDay(b), t: String(t).slice(0, 140) }).slice(-30); }
  let bizSyncT = 0;
  function bizSync(b) { // the script needs the name, the kind and who the members are, to read the story for them
    if (!scriptAtLeast(3, 51)) return;
    clearTimeout(bizSyncT);
    bizSyncT = setTimeout(() => {
      const k = b ? bizKind(b) : null;
      sendCastRequest({ biz: b ? { name: b.name, kind: k.n, who: k.who, whos: k.whos, members: (b.members || []).map((m) => m.n).slice(0, 30), cap: bizCap(b) } : null });
    }, 600);
  }
  function bizSet(b) {
    if (b && b.at) { try { bizPeople(b); } catch (e) { /* the map is busy: next time */ } }
    ownSet('biz', b);
    bizSync(b);
    for (const fn of [...bizWatch]) { try { fn(); } catch (e) { bizWatch.delete(fn); } }
  }
  // 📖 into the story, told by the AI; false (with a word to you) when the ✍️ Your turn box cannot be reached
  function bizTell(plain, ev, say) {
    if (sendLively(plain, 'do', ev)) return true;
    (say || bizSay)('📖 Not written into the story: can\'t find the ✍️ Your turn box – keep the script\'s 🎨 Illustration panel open (the change itself is done).');
    return false;
  }
  function bizSay(msg) { tellViewer(msg); if (mapUi && mapUi.say) mapUi.say(msg); }
  // 🪪 Everyone at the business has a name of their own: no two members, staff or newcomers share a first name, nor
  // with the story's characters, the people on the maps, or anyone who was there before. When the first names run out,
  // a family name makes the difference.
  const BIZ_SURNAMES = {
    fantasy: ['Ashdown', 'Brightwater', 'Calloway', 'Dunmore', 'Everhart', 'Fairweather', 'Greaves', 'Holloway', 'Ironwood', 'Kestrel', 'Larkin', 'Marsh', 'Northcott', 'Oakes', 'Pennick', 'Quill', 'Rook', 'Stroud', 'Thorne', 'Underhill', 'Vane', 'Wick', 'Yarrow'],
    modern: ['Alvarez', 'Bennett', 'Carter', 'Dalton', 'Ellis', 'Foster', 'Grant', 'Hayes', 'Irving', 'Jensen', 'Keller', 'Lowe', 'Mercer', 'Novak', 'Ortiz', 'Price', 'Quinn', 'Reyes', 'Sutton', 'Tate', 'Vaughn', 'Wells'],
    japan: ['Arai', 'Fujita', 'Hayashi', 'Ikeda', 'Kaneko', 'Kimura', 'Matsuda', 'Mori', 'Nakano', 'Ogawa', 'Sato', 'Takeda', 'Ueda', 'Watanabe', 'Yamada'],
  };
  const firstName = (n) => String(n || '').trim().toLowerCase().replace(/^(old|young|little|big|lady|lord|sir|dame|master|mistress|mother|father|brother|sister|granny|grandpa|grandma|uncle|aunt|mister|miss|mrs|mr|ms|dr|doctor|captain|elder)\s+/, '').split(/\s+/)[0]; // "Old Haru" is a Haru
  const bizPeopleAll = (b) => [...(b.members || []), ...(b.friends || []), ...(b.staff || [])];
  function bizTaken(b, extra) { // first names in use
    let t;
    try { t = mapNamesTaken(); } catch (e) { t = new Set(); }
    for (const y of bizPeopleAll(b)) t.add(firstName(y.n));
    for (const n of [...(b.past || []), ...(extra || [])]) t.add(firstName(n));
    return t;
  }
  function bizNewName(b, taken) {
    taken = taken || bizTaken(b);
    const set = mapNameSet(mapMeta().theme);
    { // a first name of the story's own kind (fantasy, modern, Japanese) nobody has yet
      const pool = MAP_NAMES[set] || MAP_NAMES.fantasy;
      const free = [...pool.f, ...pool.m].filter((n) => !taken.has(n.toLowerCase()));
      if (free.length) { const n = free[Math.floor(Math.random() * free.length)]; taken.add(n.toLowerCase()); return n; }
    }
    const firsts = [...(MAP_NAMES[set] || MAP_NAMES.fantasy).f, ...(MAP_NAMES[set] || MAP_NAMES.fantasy).m];
    const sur = BIZ_SURNAMES[set] || BIZ_SURNAMES.fantasy;
    const full = new Set([...bizPeopleAll(b).map((y) => y.n), ...(b.past || [])].map((x) => String(x).toLowerCase()));
    const here = new Set(bizPeopleAll(b).map((y) => firstName(y.n))); // a first name nobody at the business has right now
    for (let i = 0; i < 300; i++) {
      const f = firsts[Math.floor(Math.random() * firsts.length)];
      if (i < 200 && here.has(f.toLowerCase())) continue;
      const n = f + ' ' + sur[Math.floor(Math.random() * sur.length)];
      if (!full.has(n.toLowerCase()) && !taken.has(n.toLowerCase())) { taken.add(n.toLowerCase()); here.add(f.toLowerCase()); return n; }
    }
    return '';
  }
  // is that first name someone at the business already (or a newcomer waiting)?
  function bizJoin(b, n, about, how, tier) { // → the new member, or null (already in, or no room)
    const name = String(n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name || [...(b.members || []), ...(b.staff || [])].some((m) => firstName(m.n) === firstName(name))) return null; // already there (same name, same person)
    if ((b.members || []).length >= bizCap(b)) { bizLog(b, '🚪 ' + name + ' wanted to join, but there is no room – 🔨 grow the place'); return null; }
    const k = bizKind(b);
    const m = { n: name, d: String(about || '').slice(0, 80), fee: Math.max(1, k.fee + Math.round(Math.random() * 2 - 1)), since: bizDay(b), risk: 0, mood: MOOD.start, bias: Math.round(Math.random() * 20 - 10), tier: Math.max(1, Math.min(3, tier || 2)), lvl: 1 };
    b.friends = (b.friends || []).filter((f) => f.n.toLowerCase() !== name.toLowerCase());
    b.members = (b.members || []).concat(m);
    bizLog(b, '🤝 ' + name + ' (' + BIZ_TIER[m.tier].st + ' ' + BIZ_TIER[m.tier].n.toLowerCase() + ') joined as a ' + k.who + (how ? ' (' + how + ')' : '') + ': +' + memberFee(b, m) + ' 💰 a day');
    return m;
  }
  function bizLeave(b, n, why) {
    let i = (b.members || []).findIndex((m) => m.n.toLowerCase() === String(n).toLowerCase());
    if (i < 0) { const same = (b.members || []).filter((m) => firstName(m.n) === firstName(n)); if (same.length === 1) i = b.members.indexOf(same[0]); }
    if (i < 0) return null;
    const m = b.members[i];
    b.members = b.members.filter((_, j) => j !== i);
    b.past = [...(b.past || []), m.n].slice(-60); // their name stays theirs
    bizLog(b, '👋 ' + m.n + ' left' + (why ? ' – ' + why : ''));
    const qs = getQuests();
    if (qs.some((q) => q.biz && !q.done && q.who === m.n)) setQuests(qs.filter((q) => !(q.biz && !q.done && q.who === m.n)));
    return m;
  }
  // ⏳ Time passed in the story: the day's income for every whole day, unhappy members, and what the story itself said.
  function bizTime(days, from, ev) {
    const b = bizGet();
    if (!b) return '';
    const parts = [];
    days = Math.max(0, Math.min(BIZ.maxDays, Number(days) || 0));
    // 💬 the members whose talk you missed leave; those you talked to are content again
    const qs = getQuests();
    for (const m of [...(b.members || [])]) {
      if (!m.risk) continue;
      const q = qs.filter((x) => x.biz && x.who === m.n && (!x.done || x.done >= (m.riskAt || 0))).sort((x, y) => y.at - x.at)[0]; // their talk quest (an open one, or one done since they grew unhappy)
      if (q && q.done) { m.risk = 0; moodSet(m, moodOf(m) + MOOD.quest); bizLog(b, '💬 You talked with ' + m.n + ' – ' + moodFace(m.mood) + ' they stay'); continue; }
      if (moodOf(m) >= MOOD.unhappy) { m.risk = 0; continue; } // they got over it
      if (bizDay(b) + days > m.risk) { bizLeave(b, m.n, 'nobody talked with them in time'); parts.push('👋 ' + m.n + ' left'); }
    }
    if (days > 0) {
      const dl = bizDaily(b);
      const money0 = (b.carry || 0) + dl.net * days;
      const whole = money0 >= 0 ? Math.floor(money0) : Math.ceil(money0);
      b.carry = Math.round((money0 - whole) * 100) / 100;
      const v = rpgGet();
      let pay = whole;
      if (v.money + pay < 0) { // the till cannot pay the upkeep
        pay = -v.money;
        b.unpaid = (b.unpaid || 0) + 1;
        bizLog(b, '⚠️ Not enough money for the upkeep – the members notice');
      } else b.unpaid = 0;
      if (pay) rpgSet({ ...v, money: v.money + pay });
      b.day = (b.day || 0) + days;
      b.earned = (b.earned || 0) + pay;
      const span = days >= 1 ? (Math.round(days * 10) / 10) + ' day' + (days >= 2 ? 's' : '') : Math.round(days * 24) + ' hour' + (Math.round(days * 24) === 1 ? '' : 's');
      bizLog(b, '⏳ ' + span + (from ? ' (' + from + ')' : '') + ': ' + (pay >= 0 ? '+' : '−') + Math.abs(pay) + ' 💰');
      parts.push('⏳ ' + span + ' passed: ' + (pay >= 0 ? '+' : '−') + Math.abs(pay) + ' 💰');
      // 😊 every mood moves toward what the place gives them; now and then a bad day
      for (const m of b.members || []) {
        const tg = moodTarget(b, m);
        const was = moodOf(m);
        let mood = was + (tg.t - was) * (1 - Math.pow(1 - MOOD.pace, days));
        let why = tg.t < was ? tg.why : '';
        if (Math.random() < 1 - Math.pow(1 - MOOD.dip * (1 + SENIOR.dip * (lvlOf(b, m) - 1)), days)) { mood -= MOOD.dipBy; why = MOOD_DIPS[Math.floor(Math.random() * MOOD_DIPS.length)]; }
        moodSet(m, mood, why || m.why);
        if (m.mood >= MOOD.happy) m.why = '';
        const L = lvlOf(b, m); // 📈 seniority
        if (L > (m.lvl || 1)) { m.lvl = L; bizLog(b, '📈 ' + m.n + ' is level ' + L + ' – pays more (+' + Math.round(SENIOR.pay * 100 * (L - 1)) + '%), expects more'); parts.push('📈 ' + m.n + ' Lv ' + L); }
      }
      // 👔 the staff: moods, quitting, the crier's new people
      for (const st of [...(b.staff || [])]) {
        const was = typeof st.mood === 'number' ? st.mood : 70;
        let md = was + (staffTarget(b, st) - was) * (1 - Math.pow(1 - MOOD.pace, days));
        if (Math.random() < 1 - Math.pow(1 - 0.03, days)) md -= 12;
        st.mood = Math.max(0, Math.min(100, Math.round(md)));
        if (st.mood < STAFF.quit) {
          b.staff = b.staff.filter((x) => x !== st);
          b.past = [...(b.past || []), st.n].slice(-60);
          b.asks = (b.asks || []).filter((a) => a.n !== st.n);
          bizLog(b, '👋 ' + st.n + ', the ' + staffName(b, st.role).toLowerCase() + ', quit'); parts.push('👋 ' + st.n + ' quit');
        } else if (st.mood < STAFF.low && !(b.asks || []).some((a) => a.n === st.n) && (b.asks || []).length < BIZ_ASK.max) {
          const topic = st.trait === 'ambitious' ? 'asks for a raise' : 'is thinking of leaving';
          b.asks = (b.asks || []).concat({ n: st.n, topic, until: bizDay(b) + BIZ_ASK.wait, low: 1, staff: 1 });
          bizLog(b, '💬 ' + st.n + ', the ' + staffName(b, st.role).toLowerCase() + ', ' + topic); parts.push('💬 ' + st.n + ' ' + topic);
        }
      }
      { const cr = staffOf(b, 'crier');
        if (cr && (b.friends || []).length < 3 && Math.random() < 1 - Math.pow(1 - STAFF.crier * staffWork(cr), days)) {
          const fn = bizNewName(b);
          if (fn) { const tr = Math.random() < 0.6 ? 1 : 2; b.friends = (b.friends || []).concat({ n: fn, d: 'heard ' + cr.n + ' the crier', by: cr.n, tier: tr }); bizLog(b, '📣 ' + cr.n + '\'s calling brought ' + fn + ' – 🤝 Recruit'); parts.push('📣 ' + fn + ' came by'); }
        } }
      if (bizAway(b) && !b.awayTold) { b.awayTold = 1; bizLog(b, '⚠️ Nobody has run ' + b.name + ' for days – half the income; the ' + bizKind(b).whos + ' feel it. 🥋 A day at work, or hire ' + aAn(staffName(b, 'boss').toLowerCase())); parts.push('⚠️ nobody runs it'); }
      // 🎉 a promotion: its fight step, and its last day
      if (b.promo) {
        promoCheck(b);
        if (b.promo && b.promo.at >= b.promo.steps.length) parts.push(promoFinish(b));
        else if (b.promo && bizDay(b) > b.promo.until) { const qid = (b.promo.steps[b.promo.at] || {}).q; if (qid) setQuests(getQuests().filter((q) => q.id !== qid)); parts.push(promoFinish(b, 'ran out of time')); }
      }
      // ⚡ an event: left alone too long, it answers itself; now and then a new one
      if (b.event && bizDay(b) > b.event.until) {
        const ig = (b.event.choices || []).find((c) => c.kind === 'ignore');
        const t = bizEventApply(b, ig ? ig.win : { mood: -6 }, b.event.title, 'nobody answered');
        parts.push('⚡ ' + b.event.title + ': left alone' + (t ? ' (' + t + ')' : ''));
        b.event = null;
      }
      if (!b.event && !bizEventBusy && Math.random() < 1 - Math.pow(1 - BIZ_EVENT.chance, days)) setTimeout(bizEventAsk, 300);
      // 💬 who comes up to you: an approach waits a couple of days – ignored, it stings
      b.asks = (b.asks || []).filter((a) => {
        const m = (b.members || []).find((y) => y.n === a.n) || (b.staff || []).find((y) => y.n === a.n);
        if (!m) return false;
        if (bizDay(b) <= a.until) return true;
        moodSet(m, moodOf(m) + BIZ_ASK.ignore); bizLog(b, '😞 ' + m.n + ' gave up waiting to talk with you'); return false;
      });
      for (const m of b.members || []) {
        if (b.asks.length >= BIZ_ASK.max || b.asks.some((a) => a.n === m.n)) continue;
        if (Math.random() >= 1 - Math.pow(1 - BIZ_ASK.chance, days)) continue;
        const md = moodOf(m);
        const pool = md >= MOOD.happy ? BIZ_ASK.glad : md < 50 ? BIZ_ASK.low : BIZ_ASK.fine;
        const topic = pool[Math.floor(Math.random() * pool.length)].replace('the place', b.name);
        b.asks.push({ n: m.n, topic, until: bizDay(b) + BIZ_ASK.wait, low: md < 50 ? 1 : 0 });
        bizLog(b, '💬 ' + m.n + ' comes up to you – ' + topic);
        parts.push('💬 ' + m.n + ' wants to talk');
      }
    }
    // 📖 what the story itself told
    if (ev) for (const x of ev.mood || []) {
      const m = (b.members || []).find((y) => y.n.toLowerCase() === String(x.n).toLowerCase() || y.n.toLowerCase().split(' ')[0] === String(x.n).toLowerCase().split(' ')[0]);
      if (!m) continue;
      moodSet(m, moodOf(m) + (x.v > 0 ? 1 : -1) * MOOD.story, x.v < 0 ? x.why : '');
      bizLog(b, (x.v > 0 ? '😊 ' : '😞 ') + m.n + (x.v > 0 ? ' is pleased' : ' is upset') + (x.why ? ' – ' + x.why : '') + ' (in the story)');
      parts.push(moodFace(m.mood) + ' ' + m.n + (x.v > 0 ? ' pleased' : ' upset'));
    }
    if (days > 0 || (ev && (ev.mood || []).length)) {
      // 😟 unhappy: they want a talk – a 💬 quest; 😄 delighted: now and then they bring a friend (one at a time)
      let friended = false;
      for (const m of b.members || []) {
        if (moodOf(m) < MOOD.unhappy && !m.risk) {
          m.risk = bizDay(b) + BIZ.talkDays; m.riskAt = Date.now();
          const why = m.why || moodTarget(b, m).why || 'they feel overlooked';
          bizLog(b, '😟 ' + m.n + ' is unhappy – ' + why + '. Talk to them within ' + BIZ.talkDays + ' days');
          const q = questAdd({ kind: 'talk', who: m.n, title: 'Talk to ' + m.n + ' (' + why + ')', giver: b.name });
          if (q) { const all = getQuests(); const mine = all.find((x) => x.id === q.id); if (mine) { mine.biz = 1; setQuests(all); } }
          parts.push('😟 ' + m.n + ' is unhappy');
        }
        if (days > 0 && moodOf(m) >= MOOD.glad && (b.friends || []).length < 3 && Math.random() < 1 - Math.pow(1 - MOOD.friend, days)) {
          const fn = friended ? '' : bizNewName(b);
          if (fn && !friended) {
            friended = true;
            b.friends = (b.friends || []).concat({ n: fn, d: 'a friend of ' + m.n, by: m.n });
            bizLog(b, '👋 ' + m.n + ' told a friend about ' + b.name + ': ' + fn + ' wants to come by – 🤝 Recruit');
            parts.push('👋 ' + m.n + ' brought a friend');
          }
        }
      }
    }
    if (ev) {
      for (const j of ev.join || []) { const m = bizJoin(b, j.n, j.d, 'in the story'); if (m) { parts.push('🤝 ' + m.n + ' joined'); b.lorePend = (b.lorePend || []).filter((x) => x.n !== m.n).concat({ n: m.n, d: (j.d ? j.d + '; ' : '') + 'a ' + bizKind(b).who + ' at ' + b.name }).slice(-6); } }
      for (const n of ev.leave || []) { const m = bizLeave(b, n, 'in the story'); if (m) parts.push('👋 ' + m.n + ' left'); }
      for (const x of ev.money || []) {
        const val = Math.max(-200, Math.min(200, Math.round(Number(x.v) || 0)));
        if (!val) continue;
        const v = rpgGet();
        const pay = Math.max(-v.money, val);
        rpgSet({ ...v, money: v.money + pay });
        b.earned = (b.earned || 0) + pay;
        bizLog(b, (pay >= 0 ? '💰 +' : '💸 −') + Math.abs(pay) + (x.why ? ' – ' + x.why : '') + ' (in the story)');
        parts.push((pay >= 0 ? '💰 +' : '💸 −') + Math.abs(pay) + (x.why ? ' (' + x.why + ')' : ''));
      }
    }
    bizSet(b);
    return parts.length ? bizKind(b).icon + ' ' + b.name + ': ' + parts.join(' · ') : '';
  }
  // 📖 the script's clock: what it read from the story, once each
  function bizClockWatch(cd) {
    const q = Array.isArray(cd.bq) ? cd.bq : [];
    if (!q.length) return;
    const b = bizGet();
    const seen = new Set((b && b.seen) || []);
    const done = [];
    for (const e of q) {
      if (!e || !e.id) continue;
      done.push(e.id);
      if (seen.has(e.id) || !b) continue;
      const msg = bizTime(e.days, 'read from the story', e);
      const now = bizGet();
      if (now) { now.seen = [...(now.seen || []), e.id].slice(-40); ownSet('biz', now); }
      if (msg) bizSay(msg);
    }
    if (done.length) sendCastRequest({ bizack: { ids: done } });
  }
  setInterval(() => {
    try { const cd = readCastData(); if (cd) bizClockWatch(cd); } catch (e) { /* next time */ }
    try { // 🎉 the promotion's fight quest won on the map → on to the next step
      const b = bizGet();
      if (b && b.promo && promoCheck(b)) {
        const msg = b.promo.at >= b.promo.steps.length ? promoFinish(b) : b.promo.icon + ' ' + b.promo.name + ': next – ' + b.promo.steps[b.promo.at].n + ' (🏯 business card).';
        bizSet(b); bizSay(msg);
      }
    } catch (e) { /* next time */ }
  }, 2500);

  // 📚 A new member: offer to add them to the Lorebook (the Lorebook Builder writes the entry from a few words).
  // Asks the script first whether they have an entry already; then a small card on the map.
  function bizLoreOffer(host, name, desc) {
    if (!scriptAtLeast(3, 54)) return;
    const id = 'c' + Date.now().toString(36);
    const show = () => {
      const d = host.d;
      const old = host.parent.querySelector('.nai-il-bizlore');
      if (old) old.remove();
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-gear nai-il-bizlore';
      for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
      const h = d.createElement('b');
      h.textContent = '📚 Add ' + name + ' to the Lorebook?';
      const t = d.createElement('div');
      t.className = 'log';
      t.textContent = 'A few words about them – the Lorebook Builder writes the entry (personality, appearance) from it, so the story keeps them in mind.';
      const inp = d.createElement('textarea');
      inp.rows = 3;
      inp.value = desc || '';
      inp.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#0b0d14;color:#fff;font:13px sans-serif';
      const drop = (keep) => { const b = bizGet(); if (b) { b.lorePend = (b.lorePend || []).filter((x) => x.n !== name); if (keep) b.lorePend.push({ n: name, d: inp.value.trim() || desc || '' }); ownSet('biz', b); for (const fn of [...bizWatch]) { try { fn(); } catch (e) { bizWatch.delete(fn); } } } box.remove(); };
      const go = fightBtn(d, '📚 Create entry', 'The Lorebook Builder writes the entry from these words', () => {
        if (!sendCastRequest({ lore: { type: 'character', name, desc: inp.value.trim().slice(0, 400), update: false } })) { host.say('📚 Not sent: ' + CAST_MISSING); return; }
        drop(false);
        host.say('📚 Sent – the Lorebook Builder is writing the entry for ' + name + '.');
      });
      go.className = 'rps';
      const row = d.createElement('div');
      row.className = 'row';
      row.append(go, fightBtn(d, 'Later', 'Keep it for later – it waits in the business card', () => drop(true)), fightBtn(d, 'No', 'No entry for ' + name, () => drop(false)));
      box.append(h, t, inp, row);
      host.parent.appendChild(box);
      setTimeout(() => inp.focus(), 50);
    };
    if (!sendCastRequest({ lorecheck: { id, name } })) { show(); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = readMapAnswer(id);
      if (!a && ++n < 16) return;
      clearInterval(timer);
      if (a && a.has) { const b = bizGet(); if (b && (b.lorePend || []).some((x) => x.n === name)) { b.lorePend = b.lorePend.filter((x) => x.n !== name); ownSet('biz', b); } host.say('📚 ' + name + ' is already in the Lorebook.'); return; }
      show();
    }, 250);
  }
  // The 🏯 card. host = { d, parent, say, tryHost(q), people() }
  function openBizCard(host) {
    const d = host.d;
    if (gearBox) { const same = gearBox.parent === host.parent && gearBox.kind === 'biz'; gearBox.el.remove(); gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-biz';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const win = d.defaultView || window;
    let view = 'main', cands = null, asking = '', err = '', pickKind = 'dojo', idea = null, who = null, ownIdea = { n: '', d: '', fx: null }, hireRole = '', hireCands = null;
    const close = () => { box.remove(); gearBox = null; bizWatch.delete(onBiz); };
    const ask = (req, id, got) => { // one request to the script, the answer to got(ans)
      if (!sendCastRequest(req)) { asking = ''; err = 'keep the script\'s 🎨 Illustration panel open'; paint(); return; }
      let n = 0;
      const wait = () => {
        if (!box.isConnected) return;
        const ans = readMapAnswer(id);
        if (ans && ans.ok) { asking = ''; got(ans); paint(); return; }
        if ((ans && ans.err) || ++n > 60) { asking = ''; err = (ans && ans.err) || 'the AI did not answer'; paint(); return; }
        win.setTimeout(wait, 1000);
      };
      win.setTimeout(wait, 1500);
    };
    const row = (...els) => { const r = d.createElement('div'); r.className = 'row'; r.append(...els); return r; };
    const line = (text, cls) => { const s = d.createElement('div'); s.className = cls || 'log'; s.textContent = text; return s; };
    const placeName = (b) => { if (!b.at) return ''; const rec = mapStore().list.find((r) => r.id === b.at.map); const t = rec && (rec.tiles || []).find((x) => x.id === b.at.tile); return t ? t.n : b.at.n || ''; };
    const paint = () => {
      box.textContent = '';
      const b = bizGet();
      const h = d.createElement('b');
      // ── no business yet: open one
      if (!b) {
        h.textContent = '🏯 Open a business';
        box.append(h, line('Own a dojo, a shop, a tavern… Each member pays a little every day; the place costs its upkeep. Time passes as the story tells it – the script reads "the next morning", "three days later" – and the day\'s money comes in. Recruit with your stats; the AI tells how it goes.' +
          (asking ? '  ✨ The AI is reading the story…' : err ? '  ⚠️ ' + err : '')));
        const kinds = d.createElement('div');
        kinds.className = 'kinds';
        for (const id of Object.keys(BIZ_KINDS)) {
          const k = BIZ_KINDS[id];
          const kb = fightBtn(d, k.icon + ' ' + k.n, k.whos + ' pay about ' + k.fee + ' 💰 a day each; upkeep ' + k.upkeep + ' 💰 a day', () => { pickKind = id; if (idea) idea.kind = id; paint(); });
          if (pickKind === id) kb.className = 'on';
          kinds.appendChild(kb);
        }
        box.appendChild(kinds);
        const nm = d.createElement('input');
        nm.placeholder = 'Its name, e.g. Blue Lotus Dojo';
        nm.value = idea ? idea.name : '';
        nm.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#0b0d14;color:#fff';
        box.appendChild(nm);
        if (idea && idea.why) box.appendChild(line('✨ ' + idea.why));
        const open = (tell) => {
          const name = nm.value.trim().slice(0, 40);
          if (name.length < 2) { err = 'give it a name'; paint(); return; }
          const nb = { name, kind: pickKind, size: 1, feeLv: 1, day: 0, members: [], log: [], fac: [], carry: 0, earned: 0, at: null };
          bizBuild(nb); // 🏯 its own place on the town map, with a map inside
          if (idea && idea.kind === pickKind) { if (idea.who) nb.who = idea.who; if (idea.whos) nb.whos = idea.whos; }
          if (pickKind === 'other' && idea && idea.kindName) nb.kindName = idea.kindName;
          bizLog(nb, '🏯 ' + name + ' opens' + (nb.at ? ' at ' + nb.at.n : ''));
          for (const m of (idea && idea.members) || []) bizJoin(nb, m.n, m.d, 'already in the story');
          bizSet(nb);
          host.say('🏯 ' + name + ' is yours – its building is on the map (drag it where it belongs; 🚪 Go inside for its rooms). Recruit ' + bizKind(nb).whos + ' – each pays every day the story lets pass.');
          if (tell) bizTell('You open ' + name + '.', { event: 'open ' + name + ', a ' + bizKind(nb).n.toLowerCase() + ' of their own, a building of its own in town', about: 'the first day: getting the place ready, hoping for the first ' + bizKind(nb).whos }, host.say);
          paint();
        };
        box.appendChild(row(
          ...(scriptAtLeast(3, 51) && !asking ? [fightBtn(d, '✨ From the story', 'The AI reads the story and the Lorebook: if the protagonist already has a business, its name, kind and the members the story names', () => {
            asking = 'idea'; err = ''; paint();
            const id = 'bi' + Date.now().toString(36);
            ask({ bizidea: { id, kinds: Object.keys(BIZ_KINDS) } }, id, (a) => { idea = a; if (BIZ_KINDS[a.kind]) pickKind = a.kind; });
          })] : []),
          fightBtn(d, '🏯 Open it', 'Start it now: its building appears on the map (nothing is written in the story)', () => open(false)),
          fightBtn(d, '📖 Open it in the story', 'Start it, and the AI tells the opening day as the next lines of the story', () => open(true)),
          fightBtn(d, 'Close', '', close)));
        return;
      }
      if (!bizPlaceOk(b)) { bizBuild(b); ownSet('biz', b); bizSync(b); host.say('🏯 ' + b.name + ' has its building on the map now.'); win.setTimeout(() => { const nb = bizGet(); if (nb) bizSet(nb); }, 0); } // an older business, or its place was deleted
      const k = bizKind(b);
      const dl = bizDaily(b);
      const cap = bizCap(b);
      const fx = bizFx(b);
      // ── 🤝 recruiting: who, then how
      if (view === 'recruit') {
        h.textContent = '🤝 Recruit ' + k.whos;
        box.append(h);
        const v = rpgGet();
        const feeLv = BIZ.fees[b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1];
        if (who) {
          box.appendChild(line('Win over ' + who.n + (who.d ? ' (' + who.d + ')' : '') + ' – ' + BIZ_TIER[who.tier || 2].st + ' ' + BIZ_TIER[who.tier || 2].n.toLowerCase() + ', would pay about ' + Math.round(k.fee * BIZ_TIER[who.tier || 2].pay * 10) / 10 + ' 💰 a day. Pick how – 🎲 d20 + that stat against ' + ['an easy', 'a medium', 'a hard'][who.diff - 1] + ' ' + RPG.dice.task(who.diff) + (feeLv.d ? ' (' + feeLv.n.toLowerCase() + ' fees: ' + (feeLv.d > 0 ? 'harder' : 'easier') + ')' : '') + '. Win or lose, the story tells it.'));
          const extra = fx.rec ? [['🏗 ' + (b.fac || []).filter((f) => f.fx && f.fx.rec).map((f) => f.n).join(', '), fx.rec]] : [];
          if (moodRec(b)) extra.push([moodFace(moodAvg(b)) + ' word of mouth', moodRec(b)]);
          for (const s of STATS) {
            const bonus = diceBonus(v, s.k, extra).total;
            const ch = Math.round(diceChance(bonus, RPG.dice.task(who.diff)) * 100);
            const act = s.k === k.stat ? 'win ' + who.n + ' over ' + k.show + ', so they join ' + b.name + ' as a ' + k.who : BIZ_APPROACH[s.k](who.n, b, k);
            const sb = fightBtn(d, s.icon + ' ' + act.charAt(0).toUpperCase() + act.slice(1) + '  ·  ' + ch + '%', s.n + ' ' + v[s.k] + ' (bonus ' + bonus + ')', () => {
              const target = { ...who };
              close();
              const th = host.tryHost(target.q || null);
              const done0 = th.done, closed0 = th.closed;
              let counted = false;
              const result = (f) => { // the result counts whether it is told in the story or not
                if (counted || !f || !f.over) return;
                counted = true;
                const nb = bizGet();
                if (!nb) return;
                if (f.won) { const m = bizJoin(nb, target.n, target.d, s.icon + ' ' + s.n, target.tier); bizSet(nb); if (m) { host.say('🤝 ' + m.n + ' joins ' + nb.name + ' (' + BIZ_TIER[m.tier].st + '): +' + memberFee(nb, m) + ' 💰 a day.'); bizLoreOffer(host, m.n, (target.d ? target.d + '; ' : '') + 'a ' + bizKind(nb).who + ' at ' + nb.name); } }
                else { bizLog(nb, '🚪 ' + target.n + ' said no'); bizSet(nb); }
              };
              th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
              th.closed = (f) => { result(f); if (closed0) closed0(f); };
              startTry(act, STATS.indexOf(s), th, target.q || { n: target.n, id: 'biz-' + target.n }, host.people(), target.diff, extra);
            });
            if (s.k === k.stat || s.k === who.stat) sb.className = 'rps';
            box.appendChild(sb);
          }
          box.appendChild(row(fightBtn(d, '← Someone else', '', () => { who = null; paint(); }), fightBtn(d, 'Close', '', close)));
          return;
        }
        box.appendChild(line((b.members || []).length >= cap ? '🚪 ' + b.name + ' is full (' + cap + ') – 🔨 grow it first.' : 'Who could join? People on this map, or ✨ the AI finds some in the story.' + (asking ? '  ✨ Reading the story…' : err ? '  ⚠️ ' + err : '')));
        if ((b.members || []).length < cap) {
          const mine = { has: (n) => [...(b.members || []), ...(b.staff || [])].some((m) => firstName(m.n) === firstName(n)) }; // already there
          const diffOf = (q) => { const base = q && q.foe ? 3 : 2; return Math.max(1, Math.min(3, base + feeLv.d)); };
          for (const p of host.people().filter((x) => x && x.n && !x.foe && !x.beast && !mine.has(x.n.toLowerCase())).slice(0, 6)) {
            const tp = p.foe ? 3 : 2;
            box.appendChild(fightBtn(d, '👤 ' + p.n + (p.job ? ' – ' + String(p.job).slice(0, 50) : '') + '  ·  ' + BIZ_TIER[tp].st, 'Someone on this map · ' + BIZ_TIER[tp].n + ': pays ×' + BIZ_TIER[tp].pay, () => { who = { n: p.n, d: p.job || '', diff: diffOf(p), stat: k.stat, q: p, tier: tp }; paint(); }));
          }
          for (const f of b.friends || []) { // 👋 brought by a happy member: easy to win over
            if (mine.has(f.n.toLowerCase())) continue;
            box.appendChild(fightBtn(d, '👋 ' + f.n + ' – ' + f.d + '  ·  ' + ['easy', 'medium', 'hard'][(f.tier || 1) - 1] + '  ·  ' + BIZ_TIER[f.tier || 1].st, (/crier/.test(f.d) ? f.by + ' the crier brought them' : f.by + ' is happy at ' + b.name + ' and told them about it') + ' · ' + BIZ_TIER[f.tier || 1].n + ': pays ×' + BIZ_TIER[f.tier || 1].pay, () => { who = { n: f.n, d: f.d, diff: f.tier || 1, stat: 'cha', tier: f.tier || 1 }; paint(); }));
          }
          for (const c of cands || []) {
            if (mine.has(String(c.n).toLowerCase()) || (b.friends || []).some((f) => firstName(f.n) === firstName(c.n))) continue;
            const s = STATS.find((x) => x.n.toLowerCase() === String(c.stat || '').toLowerCase());
            const tc = Math.max(1, Math.min(3, c.d | 0 || 2)); // ⭐ how hard they are to win over is their status
            const diff = Math.max(1, Math.min(3, tc + feeLv.d));
            box.appendChild(fightBtn(d, '✨ ' + c.n + (c.about ? ' – ' + c.about : '') + '  ·  ' + ['easy', 'medium', 'hard'][diff - 1] + '  ·  ' + BIZ_TIER[tc].st, (c.why || 'Found in the story') + (s ? ' · best with ' + s.n : '') + ' · ' + BIZ_TIER[tc].n + ': pays ×' + BIZ_TIER[tc].pay, () => { who = { n: c.n, d: c.about || '', diff, stat: s ? s.k : k.stat, tier: tc }; paint(); }));
          }
          if (scriptAtLeast(3, 51) && !asking) box.appendChild(row(fightBtn(d, cands ? '✨ Others from the story' : '✨ Find people in the story', 'The AI reads the story and the Lorebook for people who could become ' + k.whos + ' – and why (one short AI call)', () => {
            asking = 'find'; err = ''; paint();
            const id = 'bf' + Date.now().toString(36);
            ask({ bizfind: { id, name: b.name, kind: k.n, who: k.who, members: bizPeopleAll(b).map((m) => m.n).concat(b.past || []).slice(-60), skip: (cands || []).map((c) => c.n) } }, id, (a) => { cands = Array.isArray(a.c) ? a.c.slice(0, 3) : []; });
          })));
        }
        box.appendChild(row(fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🎉 promotions to choose from
      if (view === 'promo') {
        h.textContent = '🎉 Promotions for ' + b.name;
        const v = rpgGet();
        box.append(h, line('Hold an event to bring new people in – played in steps like a quest, told in the story. Every step that goes well brings more newcomers, of a higher status. 💰 ' + v.money));
        for (const id of promoFor(b)) {
          const def = BIZ_PROMO[id];
          const r = d.createElement('div'); r.className = 'gear';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: def.icon + ' ' + promoName(b, id) }),
            Object.assign(d.createElement('small'), { textContent: def.about + ' · ' + def.steps.length + ' steps in ' + def.days + ' days: ' + def.steps.map((s) => s.n).join(' → ') +
              ' · up to ' + Math.round(def.reward.base + def.reward.per * def.steps.length) + ' newcomers (' + BIZ_TIER[def.reward.tiers[1]].st + ' if all goes well)' + (def.reward.gold ? ', +' + def.reward.gold + ' 💰 from sponsors' : '') }));
          const sb = fightBtn(d, 'Hold it · ' + def.cost + ' 💰', '', () => {
            const nb = bizGet();
            if (nb.promo || (def.members && (nb.members || []).length < def.members)) return;
            const nv = rpgGet(); if (nv.money < def.cost) return;
            rpgSet({ ...nv, money: nv.money - def.cost });
            const name = promoName(nb, id);
            nb.promo = { id, name, icon: def.icon, at: 0, until: bizDay(nb) + def.days, steps: def.steps.map((s) => ({ ...s })) };
            bizLog(nb, def.icon + ' ' + name + ' planned (−' + def.cost + ' 💰): ' + def.steps.map((s) => s.n).join(' → '));
            bizSet(nb);
            bizTell('You plan a ' + name.toLowerCase() + ' at ' + nb.name + '.', { event: 'plan a ' + name.toLowerCase() + ' at ' + nb.name + ' – ' + def.about, about: 'spending ' + def.cost + ' gold; what comes next: ' + def.steps.map((s) => s.n).join(', then ') }, host.say);
            view = 'main'; paint();
          });
          const few = def.members && (b.members || []).length < def.members;
          if (few) sb.title = 'You need at least ' + def.members + ' ' + bizKind(b).whos + ' to fight in it';
          sb.disabled = v.money < def.cost || !!b.promo || few;
          if (!sb.disabled) sb.className = 'rps';
          r.append(a, sb);
          box.appendChild(r);
        }
        if (b.promo) box.appendChild(line('One at a time: finish the ' + b.promo.name.toLowerCase() + ' first.'));
        box.appendChild(row(fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 👔 hiring
      if (view === 'hire') {
        h.textContent = '👔 Staff for ' + b.name;
        box.append(h, line('Staff are paid every day. ' + (asking ? '✨ The AI is reading the story…' : err ? '⚠️ ' + err : '')));
        if (!hireRole) {
          for (const r of Object.keys(BIZ_STAFF)) {
            const has = staffOf(b, r);
            const row2 = d.createElement('div'); row2.className = 'gear';
            const a = d.createElement('div');
            a.append(Object.assign(d.createElement('strong'), { textContent: BIZ_STAFF[r].icon + ' ' + staffName(b, r) + (has ? ' – ' + has.n : '') }),
              Object.assign(d.createElement('small'), { textContent: BIZ_STAFF[r].does + ' · wage ' + BIZ_STAFF[r].wage[1] + '–' + BIZ_STAFF[r].wage[3] + ' 💰/day by skill' }));
            row2.appendChild(a);
            if (!has) row2.appendChild(fightBtn(d, 'Hire…', 'Find someone for this job', () => { hireRole = r; hireCands = null; err = ''; paint(); }));
            else row2.appendChild(Object.assign(d.createElement('small'), { textContent: '✓' }));
            box.appendChild(row2);
          }
          box.appendChild(row(fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), fightBtn(d, 'Close', '', close)));
          return;
        }
        const role = hireRole, rn = staffName(b, role);
        box.appendChild(line('Who could be the ' + rn.toLowerCase() + '? People on this map, or ✨ the AI finds some in the story.'));
        const busyNames = { has: (n) => [...(b.members || []), ...(b.staff || [])].some((x) => firstName(x.n) === firstName(n)) };
        const hire = (c) => {
          const nb = bizGet();
          if (staffOf(nb, role)) return;
          const skill = Math.max(1, Math.min(3, c.skill || 1));
          const st = { n: c.n, role, skill, trait: STAFF_TRAIT[c.trait] ? c.trait : 'steady', wage: BIZ_STAFF[role].wage[skill], since: bizDay(nb), raised: bizDay(nb), mood: 70, d: c.about || '' };
          nb.staff = (nb.staff || []).concat(st);
          if (role === 'boss') nb.awayTold = 0;
          bizLog(nb, '👔 ' + st.n + ' hired as ' + rn.toLowerCase() + ' (' + '★'.repeat(skill) + ', ' + st.trait + '): ' + st.wage + ' 💰 a day');
          bizSet(nb);
          bizTell('You hire ' + st.n + '.', { event: 'hire ' + st.n + ' as the ' + rn.toLowerCase() + ' of ' + nb.name, about: (c.about ? c.about + '; ' : '') + BIZ_STAFF[role].does + '; ' + st.wage + ' gold a day' }, host.say);
          host.say('👔 ' + st.n + ' is the ' + rn.toLowerCase() + ' of ' + nb.name + ' now (' + st.wage + ' 💰 a day).');
          hireRole = ''; view = 'main'; paint();
          bizLoreOffer(host, st.n, (c.about ? c.about + '; ' : '') + 'the ' + rn.toLowerCase() + ' of ' + nb.name);
        };
        for (const p of host.people().filter((x) => x && x.n && !x.foe && !x.beast && !busyNames.has(x.n.toLowerCase())).slice(0, 5)) {
          box.appendChild(fightBtn(d, '👤 ' + p.n + (p.job ? ' – ' + p.job : '') + '  ·  ★ · ' + BIZ_STAFF[role].wage[1] + ' 💰/day', 'Someone on this map: fair skill, steady', () => hire({ n: p.n, about: p.job || '', skill: 1, trait: 'steady' })));
        }
        for (const c of hireCands || []) {
          if (busyNames.has(String(c.n).toLowerCase())) continue;
          box.appendChild(fightBtn(d, '✨ ' + c.n + (c.about ? ' – ' + c.about : '') + '  ·  ' + '★'.repeat(c.skill) + ' ' + c.trait + ' · ' + BIZ_STAFF[role].wage[c.skill] + ' 💰/day', (c.why || '') + ' · ' + STAFF_TRAIT[c.trait], () => hire(c)));
        }
        if (scriptAtLeast(3, 55) && !asking) box.appendChild(row(fightBtn(d, hireCands ? '✨ Others from the story' : '✨ Find people in the story', 'The AI reads the story for people who could take the job (one short AI call)', () => {
          asking = 'hire'; err = ''; paint();
          const id = 'bh' + Date.now().toString(36);
          ask({ bizhire: { id, name: b.name, kind: k.n, role: rn, does: BIZ_STAFF[role].does, staff: (b.staff || []).map((x) => x.n), members: bizPeopleAll(b).map((x) => x.n).concat(b.past || []).slice(-60), skip: (hireCands || []).map((x) => x.n) } }, id, (a2) => { hireCands = Array.isArray(a2.c) ? a2.c.slice(0, 3) : []; });
        })));
        box.appendChild(row(fightBtn(d, '← Back', '', () => { hireRole = ''; paint(); }), fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🏗 facilities
      if (view === 'fac') {
        h.textContent = '🏗 Facilities of ' + b.name;
        const v = rpgGet();
        box.append(h, line('Each one shows up on the map inside ' + b.name + ' and costs a little upkeep every day. 💰 ' + v.money + (err ? '  ⚠️ ' + err : '')));
        const have = new Set((b.fac || []).map((f) => f.n.toLowerCase()));
        const listF = d.createElement('div');
        listF.className = 'members';
        for (const f of b.fac || []) {
          const r = d.createElement('div'); r.className = 'gear on';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: f.ic + ' ' + f.n + ' ✓' }), Object.assign(d.createElement('small'), { textContent: fxText(f.fx || {}) + ' · upkeep ' + facUpkeep(f.cost) + ' 💰/day' }));
          r.appendChild(a); listF.appendChild(r);
        }
        for (const [n, ic, cost, fxx] of BIZ_FAC[b.kind] || BIZ_FAC.other) {
          if (have.has(n.toLowerCase())) continue;
          const r = d.createElement('div'); r.className = 'gear';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: ic + ' ' + n }), Object.assign(d.createElement('small'), { textContent: fxText(fxx) + ' · upkeep ' + facUpkeep(cost) + ' 💰/day' }));
          const bb = fightBtn(d, 'Buy · ' + cost + ' 💰', '', () => { const nb = bizGet(); err = bizBuy(nb, { n, ic, cost, fx: fxx }, host.say); paint(); });
          bb.disabled = v.money < cost; if (v.money >= cost) bb.className = 'rps';
          r.append(a, bb); listF.appendChild(r);
        }
        box.appendChild(listF);
        // ✏️ your own idea: a name and a few words about it → what it does (✨ read by the AI, or from the words) → its price by the formula
        const field = (ph, val, tall) => { const e = d.createElement(tall ? 'textarea' : 'input'); e.placeholder = ph; e.value = val || ''; if (tall) e.rows = 2;
          e.style.cssText = 'width:100%;box-sizing:border-box;margin:4px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#0b0d14;color:#fff;font:13px sans-serif;resize:vertical'; return e; };
        box.appendChild(Object.assign(d.createElement('div'), { className: 'log', textContent: '✏️ Your own idea – name it and say in a few words what it is. What it does comes from your words, and its price from what it does.' }));
        const own = field('Name, e.g. Meditation garden', ownIdea.n);
        const ownD = field('What it is, e.g. a quiet moss garden with a pond where students calm their minds after training', ownIdea.d, true);
        own.addEventListener('input', () => { ownIdea.n = own.value; ownIdea.fx = null; });
        ownD.addEventListener('input', () => { ownIdea.d = ownD.value; ownIdea.fx = null; });
        box.append(own, ownD);
        if (ownIdea.fx) {
          const price = facPrice(ownIdea.fx);
          const r = d.createElement('div'); r.className = 'gear pick';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: (ownIdea.ic || '✨') + ' ' + ownIdea.n }),
            Object.assign(d.createElement('small'), { textContent: fxText(ownIdea.fx) + ' · upkeep ' + facUpkeep(price) + ' 💰/day' + (ownIdea.why ? ' · ' + ownIdea.why : '') }));
          const bb = fightBtn(d, 'Build · ' + price + ' 💰', 'The price from what it does: ' + facPriceText(ownIdea.fx), () => {
            const nb = bizGet();
            err = bizBuy(nb, { n: ownIdea.n.charAt(0).toUpperCase() + ownIdea.n.slice(1), ic: ownIdea.ic || '✨', cost: price, fx: ownIdea.fx, d: ownIdea.d.trim().slice(0, 160) }, host.say);
            if (!err) ownIdea = { n: '', d: '', fx: null };
            paint();
          });
          bb.disabled = v.money < price; if (v.money >= price) bb.className = 'rps';
          r.append(a, bb);
          box.appendChild(r);
        }
        const work = () => {
          const n = own.value.replace(/\s+/g, ' ').trim().slice(0, 30), dd = ownD.value.replace(/\s+/g, ' ').trim().slice(0, 240);
          if (n.length < 3) { err = 'type a name for it first'; paint(); return; }
          ownIdea = { n, d: dd, fx: null };
          if (!scriptAtLeast(3, 52)) { ownIdea.fx = facGuess(n + ' ' + dd); ownIdea.ic = mapIconFor(n) === '📍' ? '✨' : mapIconFor(n); ownIdea.why = 'from the words (import Story Illustrator 3.52 for the AI)'; err = ''; paint(); return; }
          asking = 'fac'; err = ''; paint();
          const id = 'bx' + Date.now().toString(36);
          ask({ bizfac: { id, name: n, desc: dd, biz: b.name, kind: k.n, whos: k.whos, limit: BIZ_LIMIT } }, id, (a) => {
            ownIdea.fx = facClamp(a.fx || {});
            if (!Object.keys(ownIdea.fx).length) ownIdea.fx = facGuess(n + ' ' + dd);
            ownIdea.ic = String(a.ic || '').slice(0, 4) || (mapIconFor(n) === '📍' ? '✨' : mapIconFor(n));
            ownIdea.why = String(a.why || '').slice(0, 120);
          });
        };
        box.appendChild(row(asking === 'fac' ? Object.assign(d.createElement('small'), { textContent: '✨ The AI is reading your idea…' })
          : fightBtn(d, ownIdea.fx ? '✨ Work it out again' : '✨ What would it do?', 'One short AI call: it reads the name and the words and decides what it does – the price follows from that', work)));
        box.appendChild(row(fightBtn(d, '← Back', '', () => { view = 'main'; err = ''; paint(); }), fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── the business
      h.textContent = k.icon + ' ' + b.name;
      const pl = placeName(b);
      box.append(h, line(k.n + (pl ? ' at ' + pl : ' (not on the map)') + ' · day ' + bizDay(b) + ' · ' + (b.members || []).length + '/' + cap + ' ' + k.whos +
        (bizAway(b) ? ' · ⚠️ nobody runs it while you are away (half the income) – work a day there or hire ' + aAn(staffName(b, 'boss').toLowerCase()) : '') +
        ((b.members || []).length ? ' ' + moodFace(moodAvg(b)) + ' ' + moodWord(moodAvg(b)) + (moodRec(b) ? ' (word of mouth ' + (moodRec(b) > 0 ? '+1' : '−1') + ' on recruiting)' : '') : '') +
        ' · a day: +' + dl.gross + ' − ' + dl.upkeep + ' upkeep = ' + (dl.net >= 0 ? '+' : '−') + Math.abs(dl.net) + ' 💰 · earned so far ' + (b.earned || 0) + ' 💰' +
        (scriptAtLeast(3, 51) ? '' : '  ⚠️ Import Story Illustrator 3.51+ so time is read from the story.')));
      // 🎉 a promotion under way: its steps, and the next one to play
      if (b.promo) {
        if (promoCheck(b)) { if (b.promo.at >= b.promo.steps.length) host.say(promoFinish(b)); ownSet('biz', b); bizSync(b); }
      }
      if (b.promo) {
        const p = b.promo;
        const r = d.createElement('div'); r.className = 'gear event promo';
        const tx = d.createElement('div');
        tx.append(Object.assign(d.createElement('strong'), { textContent: p.icon + ' ' + p.name + ' – finish by day ' + p.until }),
          Object.assign(d.createElement('small'), { textContent: p.steps.map((s, i) => (s.done ? (s.won ? '✅ ' : '❌ ') : i === p.at ? '▶ ' : '◻ ') + s.n).join(' · ') }));
        r.appendChild(tx);
        const s = p.steps[p.at];
        if (s && s.kind === 'try') {
          const sk = promoStat(b, s.stat);
          const si = STATS.findIndex((x) => x.k === sk);
          const vv = rpgGet();
          const ch = Math.round(diceChance(diceBonus(vv, sk, []).total, RPG.dice.task(s.d)) * 100);
          const go = fightBtn(d, STATS[si].icon + ' ' + s.n.charAt(0).toUpperCase() + s.n.slice(1) + '  ·  ' + ch + '%', STATS[si].n + ', ' + ['easy', 'medium', 'hard'][s.d - 1] + ' – win or lose, the story tells it; a step won makes the ' + p.name.toLowerCase() + ' better', () => {
            close();
            const th = host.tryHost(null);
            const done0 = th.done, closed0 = th.closed;
            let counted = false;
            const result = (f) => {
              if (counted || !f || !f.over) return; counted = true;
              const nb = bizGet(); if (!nb || !nb.promo || nb.promo.id !== p.id || nb.promo.at !== p.at) return;
              const st2 = nb.promo.steps[nb.promo.at]; st2.done = 1; st2.won = f.won ? 1 : 0;
              bizLog(nb, p.icon + ' ' + p.name + ': ' + s.n + (f.won ? ' ✅' : ' ❌'));
              nb.promo.at++;
              let msg = '';
              if (nb.promo.at >= nb.promo.steps.length) msg = promoFinish(nb);
              else if (nb.promo.steps[nb.promo.at].kind === 'quest') msg = promoQuest(nb) || '⚔️ Next: ' + nb.promo.steps[nb.promo.at].n + ' – they are on the map (📜 quest).';
              bizSet(nb);
              if (msg) setTimeout(() => host.say(msg), 400);
            };
            th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
            th.closed = (f) => { result(f); if (closed0) closed0(f); };
            startTry(s.n + ' (the ' + p.name.toLowerCase() + ' of ' + b.name + ')', si, th, null, host.people(), s.d);
          });
          go.className = 'rps';
          r.appendChild(go);
        } else if (s && s.kind === 'bouts') {
          const fs = fighters(b, p).slice(0, 3);
          const go = fightBtn(d, '⚔️ Watch the bouts: ' + (fs.map((m) => m.n).join(', ') || 'nobody') + ' fight', 'Your best students fight the challengers – how strong each is: level, status, mood, the training' + (p.steps.some((x) => x.train && x.won) ? ' (trained ✅)' : '') + ', the facilities. The story tells it', () => {
            const nb = bizGet(); if (!nb || !nb.promo || nb.promo.at !== p.at) return;
            const res = promoBouts(nb);
            const msg = nb.promo.at >= nb.promo.steps.length ? promoFinish(nb) : '';
            bizSet(nb);
            bizTell('You watch the bouts.', { event: 'watch from the side as the students of ' + nb.name + ' fight the championship bouts', about: res.map((r) => r.n + (r.won ? ' beats ' : ' loses to ') + r.foe).join('; ') + ' – the protagonist only watches and cheers; the students fight' }, host.say);
            host.say(p.icon + ' ' + res.map((r) => (r.won ? '✅ ' : '❌ ') + r.n + ' vs ' + r.foe).join(' · ') + (msg ? ' – ' + msg : ''));
            paint();
          });
          go.className = 'rps';
          go.disabled = !fs.length;
          r.appendChild(go);
        } else if (s && s.kind === 'final') {
          const champ = fighters(b, p)[0];
          if (champ) {
            const pow = fighterPower(b, champ, p);
            const extra = [['🥋 ' + champ.n + ' (Lv ' + lvlOf(b, champ) + ' ' + BIZ_TIER[tierOf(champ)].st + ')', Math.max(0, Math.min(6, Math.round(pow / 2)))]];
            const si = STATS.findIndex((x) => x.k === s.stat);
            const vv = rpgGet();
            const ch = Math.round(diceChance(diceBonus(vv, s.stat, extra).total, RPG.dice.task(s.d)) * 100);
            const go = fightBtn(d, '📣 Coach ' + champ.n + ' in the final from the corner  ·  ' + ch + '%', champ.n + ' fights; you coach – 🎲 your ' + STATS[si].n + ' + how strong ' + champ.n + ' is (+' + extra[0][1] + '), hard. The story tells it', () => {
              close();
              const th = host.tryHost(null);
              const done0 = th.done, closed0 = th.closed;
              let counted = false;
              const result = (f) => {
                if (counted || !f || !f.over) return; counted = true;
                const nb = bizGet(); if (!nb || !nb.promo || nb.promo.at !== p.at) return;
                const st2 = nb.promo.steps[nb.promo.at]; st2.done = 1; st2.won = f.won ? 1 : 0;
                const cm = (nb.members || []).find((y) => y.n === champ.n);
                if (cm) { moodSet(cm, moodOf(cm) + (f.won ? 20 : -5)); if (f.won) cm.champ = (cm.champ || 0) + 1; }
                bizLog(nb, p.icon + ' The final: ' + champ.n + (f.won ? ' won – the champion of ' + nb.name + '! ✅' : ' lost ❌'));
                nb.promo.at++;
                const msg = nb.promo.at >= nb.promo.steps.length ? promoFinish(nb) : '';
                bizSet(nb);
                setTimeout(() => host.say((f.won ? '🏆 ' + champ.n + ' is the champion! ' : '🥈 ' + champ.n + ' lost the final. ') + msg), 400);
              };
              th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
              th.closed = (f) => { result(f); if (closed0) closed0(f); };
              startTry('coach ' + champ.n + ' from the corner as ' + champ.n + ' fights the championship final of ' + b.name + ' (' + champ.n + ' fights, not you)', si, th, null, host.people(), s.d, extra);
            });
            go.className = 'rps';
            r.appendChild(go);
          }
        } else if (s && s.kind === 'quest') {
          if (!s.q) r.appendChild(fightBtn(d, '⚔️ Start: ' + s.n, 'The ' + s.enemy + 's come to fight – a 📜 quest on the map', () => { const nb = bizGet(); const why = promoQuest(nb); bizSet(nb); host.say(why || '⚔️ The ' + s.enemy + 's are on the map – beat them all (📜 Quests).'); paint(); }));
          else r.appendChild(Object.assign(d.createElement('small'), { textContent: '⚔️ ' + s.n + ': beat them on the map – 📜 Quests shows how many are left.' }));
        }
        r.appendChild(fightBtn(d, 'Call it off', 'Stop the ' + p.name.toLowerCase() + ' now – what went well still counts a little', () => { const nb = bizGet(); const msg = promoFinish(nb, 'was called off'); bizSet(nb); host.say(msg); paint(); }));
        box.appendChild(r);
      }
      // ⚡ the event waiting for an answer
      if (b.event) {
        const e = b.event;
        const r = d.createElement('div'); r.className = 'gear event';
        const tx = d.createElement('div');
        tx.append(Object.assign(d.createElement('strong'), { textContent: '⚡ ' + e.title }), Object.assign(d.createElement('small'), { textContent: e.what + ' · answer by day ' + e.until }));
        r.appendChild(tx);
        const vv = rpgGet();
        const effTxt = (x) => { if (!x) return ''; const g = x.gold | 0, m = x.mood | 0; return [g ? (g > 0 ? '+' : '−') + Math.abs(g) + ' 💰' : '', m ? (m > 0 ? '😊+' : '😞−') + Math.abs(m) : ''].filter(Boolean).join(' '); };
        const done = (c, msg) => { const nb = bizGet(); if (!nb || !nb.event || nb.event.id !== e.id) return ''; const t = bizEventApply(nb, msg === 'won' ? c.win : msg === 'lost' ? c.lose : c.win, e.title, c.label + (msg === 'lost' ? ' – and it went wrong' : '')); nb.event = null; bizSet(nb); return t; };
        for (const c of e.choices || []) {
          let label = c.label.charAt(0).toUpperCase() + c.label.slice(1), tip = '';
          const si = STATS.findIndex((x) => x.n.toLowerCase() === String(c.stat || '').toLowerCase());
          if (c.kind === 'try' && si >= 0) {
            const ch = Math.round(diceChance(diceBonus(vv, STATS[si].k, []).total, RPG.dice.task(c.d || 2)) * 100);
            label = STATS[si].icon + ' ' + label + '  ·  ' + ch + '%';
            tip = STATS[si].n + ', ' + ['easy', 'medium', 'hard'][(c.d || 2) - 1] + ' – works: ' + (effTxt(c.win) || 'nothing more') + ' · fails: ' + (effTxt(c.lose) || 'nothing more');
          } else tip = effTxt(c.win) || 'nothing more';
          if (c.kind === 'pay') label = '💰 ' + label + '  ·  −' + c.gold;
          if (c.kind === 'gain') label = '🪙 ' + label + '  ·  +' + c.gold;
          if (c.kind === 'ignore') label = '🤷 ' + label;
          const cb = fightBtn(d, label, tip, () => {
            if (c.kind === 'pay' && rpgGet().money < c.gold) { host.say('💰 That costs ' + c.gold + ' – you have ' + rpgGet().money + '.'); return; }
            if (c.kind === 'try' && si >= 0) {
              close();
              const th = host.tryHost(null);
              const done0 = th.done, closed0 = th.closed;
              let counted = false;
              const result = (f) => { if (counted || !f || !f.over) return; counted = true; const t = done(c, f.won ? 'won' : 'lost'); if (t) host.say('⚡ ' + e.title + ': ' + t); };
              th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
              th.closed = (f) => { result(f); if (closed0) closed0(f); };
              startTry(c.label + ' (' + e.title.toLowerCase() + ' at ' + b.name + ')', si, th, null, host.people(), c.d || 2);
              return;
            }
            const t = done(c, 'chosen');
            bizTell(label, { event: c.label + ' – ' + e.title.toLowerCase() + ' at ' + b.name, about: e.what + (c.kind === 'pay' ? '; paying ' + c.gold + ' gold' : c.kind === 'gain' ? '; taking ' + c.gold + ' gold' : '') }, host.say);
            host.say('⚡ ' + e.title + ': ' + c.label + (t ? ' – ' + t : '') + '.');
            paint();
          });
          if (c.kind === 'pay') cb.disabled = vv.money < c.gold;
          r.appendChild(cb);
        }
        box.appendChild(r);
      }
      // 💬 who wants to talk, 📚 who still has no Lorebook entry
      for (const a of b.asks || []) {
        const r = d.createElement('div'); r.className = 'gear ask';
        const tx = d.createElement('div');
        tx.append(Object.assign(d.createElement('strong'), { textContent: '💬 ' + a.n + ' comes up to you' }), Object.assign(d.createElement('small'), { textContent: a.topic + ' · waits until day ' + a.until }));
        const listen = fightBtn(d, '💬 Listen', 'Hear them out – the story tells it; their mood goes up (+' + BIZ_ASK.listen + ')', () => {
          const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === a.n) || (nb.staff || []).find((y) => y.n === a.n);
          nb.asks = (nb.asks || []).filter((x) => x !== a && !(x.n === a.n && x.topic === a.topic));
          if (mm) {
            moodSet(mm, moodOf(mm) + BIZ_ASK.listen); mm.talked = bizDay(nb);
            if (mm.risk && moodOf(mm) >= MOOD.unhappy) { mm.risk = 0; const qs = getQuests(); for (const q of qs) if (q.biz && !q.done && q.who === mm.n) { q.done = Date.now(); q.left = 0; } setQuests(qs); }
            bizLog(nb, '💬 You listened to ' + mm.n + ' – ' + moodFace(mm.mood) + ' ' + moodWord(mm.mood));
          }
          bizSet(nb);
          bizTell('You listen to ' + a.n + '.', { event: 'listen to ' + a.n + ', ' + (a.staff && mm ? 'the ' + staffName(nb, mm.role).toLowerCase() : 'one of the ' + k.whos) + ' of ' + nb.name + ', who comes up to them and ' + a.topic, about: mm ? a.n + ' is ' + moodWord(moodOf(mm)) + (mm.d ? '; ' + mm.d : '') : '' }, host.say);
          paint();
        });
        listen.className = 'rps';
        r.append(tx, listen, fightBtn(d, 'Not now', 'Send them away – it stings (' + BIZ_ASK.ignore + ' mood)', () => {
          const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === a.n) || (nb.staff || []).find((y) => y.n === a.n);
          nb.asks = (nb.asks || []).filter((x) => !(x.n === a.n && x.topic === a.topic));
          if (mm) { moodSet(mm, moodOf(mm) + BIZ_ASK.ignore); bizLog(nb, '🙅 Not now, ' + mm.n + ' – ' + moodFace(mm.mood)); }
          bizSet(nb); paint();
        }));
        box.appendChild(r);
      }
      for (const lp of b.lorePend || []) {
        const r = d.createElement('div'); r.className = 'gear';
        r.append(Object.assign(d.createElement('small'), { textContent: '📚 ' + lp.n + ' has no Lorebook entry yet' }),
          fightBtn(d, '📚 Add', 'Write a few words – the Lorebook Builder makes the entry', () => bizLoreOffer(host, lp.n, lp.d)));
        box.appendChild(r);
      }
      const list = d.createElement('div');
      list.className = 'members';
      if (!(b.members || []).length) list.appendChild(line('No ' + k.whos + ' yet – 🤝 recruit some.', 'empty'));
      for (const m of b.members || []) {
        const r = d.createElement('div');
        const md = moodOf(m);
        r.className = 'gear' + (m.risk ? ' risk' : '');
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = moodFace(md) + ' ' + m.n + '  ' + BIZ_TIER[tierOf(m)].st + ' · Lv ' + lvlOf(b, m) + (m.champ ? ' · 🏆' + (m.champ > 1 ? '×' + m.champ : '') : '');
        nm.title = BIZ_TIER[tierOf(m)].n + ' (pays ×' + BIZ_TIER[tierOf(m)].pay + ') · level ' + lvlOf(b, m) + ' after ' + Math.max(0, bizDay(b) - (m.since || 1)) + ' days: +' + Math.round(SENIOR.pay * 100 * (lvlOf(b, m) - 1)) + '% fee, and they expect more';
        const bar = d.createElement('span');
        bar.className = 'moodbar';
        bar.title = moodWord(md) + ' (' + md + '/100)';
        bar.style.setProperty('--m', md + '%');
        bar.style.setProperty('--c', md >= MOOD.happy ? '#69db7c' : md >= 50 ? '#ffd43b' : md >= MOOD.unhappy ? '#ffa94d' : '#ff6b6b');
        const fx = d.createElement('small');
        fx.textContent = moodWord(md) + (md < 50 && m.why ? ' – ' + m.why : '') + ' · +' + Math.round(memberFee(b, m) * moodPay(md) * 10) / 10 + ' 💰/day' + (moodPay(md) > 1 ? ' (tips)' : moodPay(md) < 1 ? ' (pays less)' : '') +
          ' · since day ' + m.since + (m.d ? ' · ' + m.d : '') + (m.risk ? ' · talk to them by day ' + m.risk : '');
        a.append(nm, bar, fx);
        const talked = m.talked === bizDay(b);
        const tb = fightBtn(d, '💬', talked ? 'You already talked with ' + m.n + ' today (in the story\'s time)' : 'Talk with ' + m.n + ' – the story tells it; their mood goes up (+' + MOOD.talk + ')', () => {
          const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === m.n); if (!mm) return;
          const how = moodWord(moodOf(mm)) + (mm.why ? ', because ' + mm.why : '');
          moodSet(mm, moodOf(mm) + MOOD.talk); mm.talked = bizDay(nb);
          if (mm.risk) { mm.risk = 0; const qs = getQuests(); for (const q of qs) if (q.biz && !q.done && q.who === mm.n) { q.done = Date.now(); q.left = 0; } setQuests(qs); }
          bizLog(nb, '💬 You talked with ' + mm.n + ' – ' + moodFace(mm.mood) + ' ' + moodWord(mm.mood));
          bizSet(nb);
          bizTell('You talk with ' + mm.n + '.', { event: 'take ' + mm.n + ' aside at ' + nb.name + ' and talk with them about how they are doing', about: mm.n + ' is ' + how + (mm.d ? '; ' + mm.d : '') }, host.say);
          paint();
        });
        tb.disabled = talked;
        r.append(a, tb, fightBtn(d, '✖', 'Let ' + m.n + ' go', () => { const nb = bizGet(); bizLeave(nb, m.n, 'you let them go'); bizSet(nb); paint(); }));
        list.appendChild(r);
      }
      box.appendChild(list);
      // 👔 the staff
      if ((b.staff || []).length) {
        const sl = d.createElement('div');
        sl.className = 'members';
        for (const st of b.staff) {
          const r = d.createElement('div'); r.className = 'gear staff';
          const a = d.createElement('div');
          const md = typeof st.mood === 'number' ? st.mood : 70;
          a.append(Object.assign(d.createElement('strong'), { textContent: moodFace(md) + ' ' + BIZ_STAFF[st.role].icon + ' ' + st.n + ' – ' + staffName(b, st.role) + '  ' + '★'.repeat(st.skill) }),
            Object.assign(d.createElement('small'), { textContent: moodWord(md) + ' · ' + STAFF_TRAIT[st.trait || 'steady'] + ' · wage ' + st.wage + ' 💰/day · ' + BIZ_STAFF[st.role].does }));
          const up = fightBtn(d, '💰 +1', 'Raise ' + st.n + '\'s wage to ' + (st.wage + 1) + ' a day – happier (+20)', () => { const nb = bizGet(); const s2 = (nb.staff || []).find((x) => x.n === st.n); if (!s2) return; s2.wage += 1; s2.raised = bizDay(nb); s2.mood = Math.min(100, (s2.mood || 70) + 20); bizLog(nb, '💰 ' + s2.n + '\'s wage is now ' + s2.wage + ' a day'); nb.asks = (nb.asks || []).filter((x) => !(x.n === s2.n && /raise/.test(x.topic))); bizSet(nb); paint(); });
          r.append(a, up, fightBtn(d, '✖', 'Let ' + st.n + ' go', () => { const nb = bizGet(); nb.staff = (nb.staff || []).filter((x) => x.n !== st.n); nb.past = [...(nb.past || []), st.n].slice(-60); bizLog(nb, '👋 You let ' + st.n + ' go'); bizSet(nb); paint(); }));
          sl.appendChild(r);
        }
        box.appendChild(sl);
      }

      // the fee
      const fees = d.createElement('div');
      fees.className = 'kinds';
      fees.appendChild(Object.assign(d.createElement('small'), { textContent: 'Fees: ' }));
      BIZ.fees.forEach((f, i) => {
        const fb = fightBtn(d, f.n, '×' + f.x + ' income; recruiting ' + (f.d > 0 ? 'harder' : f.d < 0 ? 'easier' : 'as it is') + '; members grow unhappy ' + (i === 2 ? 'often' : i === 0 ? 'rarely' : 'now and then'), () => { const nb = bizGet(); nb.feeLv = i; bizLog(nb, '🏷 Fees set to ' + f.n.toLowerCase()); bizSet(nb); paint(); });
        if ((b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1) === i) fb.className = 'on';
        fees.appendChild(fb);
      });
      box.appendChild(fees);
      const acts = row(
        fightBtn(d, '🤝 Recruit', 'Win someone over as a ' + k.who + ' – with your stats, told by the AI', () => { view = 'recruit'; who = null; err = ''; paint(); }),
        fightBtn(d, k.icon + ' A day at work', 'The story tells a day at ' + b.name + ' – the script reads the day passing and the money comes in (' + (dl.net >= 0 ? '+' : '−') + Math.abs(dl.net) + ' 💰)', () => {
          close();
          const names = (b.members || []).map((m) => m.n);
          const happen = ['an ordinary busy day', 'a visitor asks questions about the place', 'one of the ' + k.whos + ' shows real promise', 'something breaks and has to be mended', 'a rival comes by to look', 'more people than usual show up'][Math.floor(Math.random() * 6)];
          if (!scriptAtLeast(3, 51)) { const msg = bizTime(1, 'a day at work'); if (msg) host.say(msg); }
          { const nb = bizGet(); nb.awayTold = 0; if (nb.workDay !== bizDay(nb)) { nb.workDay = bizDay(nb); for (const m of nb.members || []) moodSet(m, moodOf(m) + MOOD.work); bizSet(nb); } } // 😊 a day with you lifts them – once a day
          const toldDay = bizTell('You spend the day running ' + b.name + '.', { event: 'spend a whole day, from morning to evening, running ' + b.name + ' (a ' + k.n.toLowerCase() + ')', about: (names.length ? 'with ' + names.slice(0, 6).join(', ') : 'no ' + k.whos + ' yet') + '; ' + happen }, host.say);
          { const nv = rpgGet(); rpgSet(statAdd(nv, k.stat, 3 + bizFx(b).train).v); }
          if (toldDay) host.say(k.icon + ' A day at ' + b.name + ' – the story tells it; the money comes in when the day has passed in the story.');
        }),
        fightBtn(d, '🏗 Facilities (' + (b.fac || []).length + ')', 'Buy rooms and equipment – each one appears on the map inside ' + b.name, () => { view = 'fac'; err = ''; paint(); }),
        fightBtn(d, '🎉 Promotions', 'Hold a publicity day or a ' + promoName(b, promoFor(b).includes('championship') ? 'championship' : 'contest').toLowerCase() + ' to bring new people in – a quest in steps', () => { view = 'promo'; err = ''; paint(); }),
        fightBtn(d, '👔 Staff (' + (b.staff || []).length + ')', 'Hire ' + aAn(staffName(b, 'boss').toLowerCase()) + ' to run it while you are away, a caretaker, a crier', () => { view = 'hire'; hireRole = ''; err = ''; paint(); }));
      box.appendChild(acts);
      const log = d.createElement('div');
      log.className = 'log bizlog';
      log.textContent = (b.log || []).slice(-6).reverse().map((x) => 'Day ' + x.day + ': ' + x.t).join('\n');
      box.appendChild(log);
      box.appendChild(row(
        ...(pl && host.enter ? [fightBtn(d, '🚪 Go inside', 'Open the map inside ' + b.name + ' – its rooms and facilities', () => { const nb = bizGet(); const id = bizInside(nb); bizSet(nb); if (!id) { host.say('Can\'t find ' + b.name + ' on the map.'); return; } close(); host.enter(id); host.say('🚪 Inside ' + b.name + '. 🔎 Zoom out goes back to town.'); })] : []),
        fightBtn(d, '🗑 Close it down', 'Give up the business (press twice)', (e) => {
          const t = e.currentTarget;
          if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = '🗑 Sure? Press again'; return; }
          ownSet('biz', null); bizSync(null); bizSay('🏯 ' + b.name + ' is closed.'); paint();
        }),
        fightBtn(d, 'Close', '', close)));
    };
    const onBiz = () => { if (box.isConnected && view === 'main') paint(); else if (!box.isConnected) bizWatch.delete(onBiz); };
    bizWatch.add(onBiz);
    paint();
    host.parent.appendChild(box);
    gearBox = { el: box, parent: host.parent, kind: 'biz' };
  }

  function rpgTrain(say, k) { // spend money on +1 of a stat
    const st = STATS.find((x) => x.k === (k || 'str'));
    const now = rpgGet();
    const c = RPG.train(now[st.k]);
    if (now.money < c) { say('💰 Training ' + st.n + ' costs ' + c + ' – you have ' + now.money + '. Win fights to earn more.'); return false; }
    rpgSet({ ...now, [st.k]: now[st.k] + 1, money: now.money - c });
    say(st.icon + ' You trained: ' + st.n + ' ' + (now[st.k] + 1) + '. The next training costs ' + RPG.train(now[st.k] + 1) + '.');
    return true;
  }
  // The stats card: the four stats, their experience, and training. host = { d, parent, say }
  // 👜 Inventory: what the protagonist carries, kept per story. Things come in by themselves from the story (the AI
  // reads each new piece of text for things picked up, received or lost) and from shops, paid with gold. Using one
  // lets the AI write the next lines of the story with it, from where the story stands.
  const invSlot = () => ownSlot('inv');
  const invGet = () => { const l = GM_getValue(invSlot(), []); return Array.isArray(l) ? l : []; };
  const invSet = (l) => ownSet('inv', l.slice(-40));
  const INV_ICONS = [[/book|tome|journal|diary|grimoire/i, '📖'], [/scroll|letter|note|map|parchment/i, '📜'], [/key/i, '🗝️'], [/potion|elixir|vial|flask|tonic|draught/i, '🧪'],
    [/sword|dagger|knife|blade|axe/i, '🗡️'], [/armou?r\b|chain ?mail|plate armou?r|robe|jerkin|gambeson|cuirass/i, '🛡️'], [/ring|necklace|amulet|pendant|jewel|gem/i, '💍'], [/coin|purse|gold/i, '💰'], [/bread|apple|food|meat|cheese|ration/i, '🍞'],
    [/herb|flower|leaf|root/i, '🌿'], [/rope/i, '🪢'], [/lantern|torch|candle|lamp/i, '🏮'], [/bottle|wine|ale|sake/i, '🍶']];
  const invIcon = (it) => it.icon || (INV_ICONS.find(([re]) => re.test(it.n + ' ' + (it.d || ''))) || [0, '📦'])[1];
  // the same thing under a shorter or longer name ("old book" = "Old leather book"): every word of one is in the other
  const invWords = (t) => String(t).toLowerCase().match(/\p{L}+/gu)?.filter((w) => !/^(the|a|an|her|his|your|my|their|of)$/.test(w)) || [];
  const invSame = (a, b) => { const x = invWords(a), y = invWords(b); if (!x.length || !y.length) return false; const [s1, s2] = x.length <= y.length ? [x, y] : [y, x]; return s1.every((w) => s2.includes(w)); };
  function invAdd(it, from) {
    const l = invGet();
    if (!it || !it.n || l.some((x) => invSame(x.n, it.n))) return false;
    l.push({ id: 'i' + Date.now().toString(36) + l.length, n: String(it.n).slice(0, 40), icon: it.icon || '', d: String(it.d || '').slice(0, 80), from: from || '', at: Date.now() });
    invSet(l);
    return true;
  }
  function invLose(name) {
    const l = invGet();
    const k = l.findIndex((x) => invSame(x.n, name));
    if (k < 0) return null;
    const [gone] = l.splice(k, 1);
    invSet(l);
    return gone;
  }
  const ITEM_WORDS = /\b(pick(s|ed)? up|picks?|took|takes?|grab(s|bed)?|pocket(s|ed)?|finds?|found|receive[sd]?|hand(s|ed)? (her|him|you|them|over)|gives? (her|him|you|them)|gave (her|him|you|them)|bought|buys?|purchase[sd]?|steals?|stole|loot(s|ed)?|tuck(s|ed)?|stash(es|ed)?|lose[s]?|lost|drop(s|ped)?|sold|sells?|gave away|used up|slip(s|ped)? (it|the))\b/i;
  let invAsking = false, invAskedAt = 0;
  const invSeen = new Set();
  function invScan(text, force) {
    const t = String(text || '').trim();
    if (invAsking || t.length < 20) return false;
    if (!scriptAtLeast(3, 44)) { if (force) questTell('👜 The inventory needs Story Illustrator 3.44 or newer – import the newest script.'); return false; }
    const key = squash(t).slice(-200);
    if (!force && (!ITEM_WORDS.test(t) || invSeen.has(key) || Date.now() - invAskedAt < 15000)) return false;
    invSeen.add(key);
    invAskedAt = Date.now();
    invAsking = true;
    const id = 'v' + Date.now().toString(36);
    setTimeout(() => {
      if (!sendCastRequest({ items: { id, text: t.slice(-1400), have: invGet().map((x) => x.n) } })) { invAsking = false; return; }
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = readMapAnswer(id);
        if (!ans && n < 80) return;
        clearInterval(timer);
        invAsking = false;
        const got = [], gone = [];
        if (ans && Array.isArray(ans.add)) for (const it of ans.add) if (invAdd(it, 'from the story')) got.push(it.n);
        if (ans && Array.isArray(ans.lose)) for (const nm of ans.lose) { const x = invLose(nm); if (x) gone.push(x.n); }
        if (got.length || gone.length) questTell('👜 ' + [got.length ? 'Into your bag: ' + got.join(', ') : '', gone.length ? 'No longer carried: ' + gone.join(', ') : ''].filter(Boolean).join('. ') + '.');
        else if (force) questTell(ans && ans.err ? '👜 Could not look: ' + ans.err + '.' : '👜 Nothing picked up or lost in the latest text.');
        if (gearBox && gearBox.kind === 'inv' && gearBox.paint) gearBox.paint();
      }, 500);
    }, force ? 50 : 3000);
    return true;
  }
  // ✨ Using a thing: the AI writes it into the story from where the story stands (with "how", when you say).
  function invUse(it, how, host) {
    const story = vnInputMode() === 'storyteller';
    const ctl = findTurnControls(liveViewer());
    const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
    const what = 'use the ' + it.n + (how ? ' – ' + how : '');
    const plain = story ? 'You ' + what + '.' : what;
    let healed = '';
    if (HEAL_WORDS.test(it.n + ' ' + (it.d || ''))) { // 🧪 something that heals is used up: ❤️ back, and one wound gone
      const v = rpgGet();
      const hp = Math.min(heroHp(v), v.hp + RPG.potion);
      const gone = v.cond[0];
      rpgSet({ ...v, hp, cond: v.cond.slice(1) });
      invLose(it.n);
      healed = ' ❤️ ' + v.hp + ' → ' + hp + (gone ? ', 🩹 ' + gone.n + ' healed' : '') + '.';
    }
    if (!sendLively(plain, kind, { event: what, about: it.n + (it.d ? ': ' + it.d : '') })) { host.say('Can\'t find the ✍️ Your turn box – keep the script\'s 🎨 Illustration panel open.'); return; }
    const msg = invIcon(it) + ' Using the ' + it.n + '…' + healed;
    if (host.after) host.after(msg); else host.say(msg);
  }
  // The inventory card. host = { d, parent, say, after? }
  function openInvCard(host) {
    const d = host.d;
    if (gearBox) { const same = gearBox.parent === host.parent && gearBox.kind === 'inv'; gearBox.el.remove(); gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-inv';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const close = () => { box.remove(); gearBox = null; };
    const paint = () => {
      box.textContent = '';
      const l = invGet();
      const h = d.createElement('b');
      h.textContent = '👜 Inventory  ·  💰 ' + rpgGet().money;
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = l.length ? 'What you carry. ✨ Use one and the story goes on with it.' : 'Nothing yet. Things picked up in the story land here by themselves – or buy something at a 🛒 Shop.';
      box.append(h, st);
      for (const it of l.slice().reverse()) {
        const r = d.createElement('div');
        r.className = 'gear inv-item';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = invIcon(it) + ' ' + it.n;
        const ds = d.createElement('small');
        ds.textContent = [it.d, it.from].filter(Boolean).join(' · ');
        a.append(nm, ds);
        const use = fightBtn(d, '✨ Use', 'The AI writes how you use it, from where the story stands', () => {
          if (r.nextSibling && r.nextSibling.classList && r.nextSibling.classList.contains('inv-how')) { r.nextSibling.remove(); return; }
          const row = d.createElement('div');
          row.className = 'row inv-how';
          const inp = d.createElement('input');
          inp.type = 'text';
          inp.maxLength = 120;
          inp.placeholder = 'How? (optional) e.g. read it to find the spell';
          const go = () => { close(); invUse(it, inp.value.trim(), host); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
          const b = fightBtn(d, '✨ Use it', '', go);
          b.className = 'rps';
          row.append(inp, b);
          r.after(row);
          setTimeout(() => inp.focus(), 0);
        });
        use.className = 'rps';
        const drop = fightBtn(d, '🗑', 'Take it out of the inventory (the story is not told)', () => { invLose(it.n); paint(); });
        const btns = d.createElement('div');
        btns.className = 'inv-btns';
        btns.append(use);
        const g = gearFromItem(it);
        if (g) { // 🗡 / 🛡 something to wield or wear
          const cl = classOf(rpgGet());
          const fits = !cl || (g.kind === 'weapon' ? cl.w.includes(g.wk) : cl.a.includes(g.ak));
          const eq = fightBtn(d, g.kind === 'weapon' ? '🗡 Equip' : '🛡 Wear', (g.kind === 'weapon' ? WEAPONS[g.wk].n + ', rolls ' + statOf(WEAPONS[g.wk].k).n : ARMORS[g.ak].n) + ', ★' + g.tier + (fits ? ' – it becomes your ' + g.kind : ' – a ' + cl.n + ' cannot use it'), () => { if (gearEquip(it, host.say)) paint(); });
          eq.disabled = !fits;
          btns.appendChild(eq);
        }
        btns.appendChild(drop);
        r.append(a, btns);
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      foot.append(fightBtn(d, '🛒 Shop', 'Someone nearby sells a few things that fit where the story is – the AI picks them and their prices', () => { close(); openShopCard(host, []); }),
        fightBtn(d, '🔍 Look in the story', 'Ask the AI whether the latest text gave you something or took something away', () => { if (!invScan(storyText().slice(-1400), true)) host.say('👜 Already looking…'); else host.say('👜 Reading the latest text for things picked up or lost…'); }),
        fightBtn(d, 'Close', '', close));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    gearBox = { el: box, parent: host.parent, kind: 'inv', paint };
  }
  // 🛒 A shop where the story is: the AI picks the seller and four wares with prices; buying is told in the story.
  function openShopCard(host, avoid) {
    const d = host.d;
    if (!scriptAtLeast(3, 44)) { host.say('🛒 Shops need Story Illustrator 3.44 or newer – import the newest script.'); return; }
    if (gearBox) { gearBox.el.remove(); gearBox = null; }
    const id = 'h' + Date.now().toString(36);
    if (!sendCastRequest({ shop: { id, money: rpgGet().money, have: invGet().map((x) => x.n), avoid } })) { host.say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
    host.say('🛒 Looking for someone who sells things here…');
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (!ans || ans.err || !Array.isArray(ans.items) || !ans.items.length) { host.say('🛒 No shop this time' + (ans && ans.err ? ': ' + ans.err : ' – the script did not answer') + '.'); return; }
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-gear nai-il-inv';
      for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
      const close = () => { box.remove(); gearBox = null; };
      const bought = [];
      const paint = () => {
        box.textContent = '';
        const v = rpgGet();
        const h = d.createElement('b');
        h.textContent = '🛒 ' + ans.shop + '  ·  💰 ' + v.money;
        const st = d.createElement('div');
        st.className = 'log';
        st.textContent = bought.length ? 'Bought: ' + bought.join(', ') + '. The story tells it.' : 'Buy what you like – it goes into your 👜 inventory, and the story tells it.';
        box.append(h, st);
        for (const it of ans.items) {
          const r = d.createElement('div');
          r.className = 'gear inv-item';
          const a = d.createElement('div');
          const nm = d.createElement('strong');
          nm.textContent = invIcon(it) + ' ' + it.n;
          const ds = d.createElement('small');
          ds.textContent = it.d || '';
          a.append(nm, ds);
          const have = bought.includes(it.n) || invGet().some((x) => invSame(x.n, it.n));
          const b = fightBtn(d, have ? '✓ Yours' : 'Buy · ' + it.price + ' 💰', have ? 'Already in your inventory' : v.money < it.price ? 'You have ' + v.money + ' gold' : 'Buy it for ' + it.price + ' gold', () => {
            const now = rpgGet();
            if (now.money < it.price) { host.say('💰 Not enough gold: ' + it.n + ' costs ' + it.price + ', you have ' + now.money + '.'); return; }
            rpgSet({ ...now, money: now.money - it.price });
            invAdd(it, 'bought from ' + ans.shop);
            bought.push(it.n);
            const story = vnInputMode() === 'storyteller';
            const ctl = findTurnControls(liveViewer());
            const what = 'buy the ' + it.n + ' from ' + ans.shop + ' for ' + it.price + ' gold';
            sendLively(story ? 'You ' + what + '.' : what, story && ctl && ctl.buttons.write ? 'write' : 'do', { event: what, about: it.n + (it.d ? ': ' + it.d : '') });
            paint();
          });
          b.disabled = have || v.money < it.price;
          if (!b.disabled) b.className = 'rps';
          r.append(a, b);
          box.appendChild(r);
        }
        const foot = d.createElement('div');
        foot.className = 'row';
        foot.append(fightBtn(d, '🔄 Other wares', 'Ask for other things (one more short AI call)', () => { close(); openShopCard(host, avoid.concat(ans.items.map((x) => x.n))); }),
          fightBtn(d, '👜 Inventory', '', () => { close(); openInvCard(host); }),
          fightBtn(d, 'Close', '', () => { close(); if (bought.length && host.after) host.after('🛒 Bought: ' + bought.join(', ') + '.'); }));
        box.appendChild(foot);
      };
      paint();
      host.parent.appendChild(box);
      gearBox = { el: box, parent: host.parent, kind: 'shop', paint };
      host.say('🛒 ' + ans.shop + ' has ' + ans.items.length + ' things for sale.');
    }, 500);
  }
  // 💾 Save game / 📂 Load game: this story's maps (with their people and chests), stats, inventory and quests are
  // kept in this browser only. Saved INTO the story (through the NovelAI script), they travel with the story to other
  // devices. Sent and read back in pieces, because the script's request box and answers hold only so much.
  const GAME_PIECE = 3500;
  const gameAtSlot = () => 'gameAt:' + (storyKey() || 'none');
  function gameBundle() {
    const st = mapStore();
    const k = storyKey() || '';
    ownDrop();
    const ids = mapMine(st).map((r) => r.id);
    if (!ids.length && gameRoot()) ids.push(gameRoot()); // the story key is a passing one: the map on screen
    for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && ids.includes(r.parent) && !ids.includes(r.id)) { ids.push(r.id); grew = true; } }
    // every top map's own stats, bag and quests; the open one also at the top (read by 4.86)
    const own = {};
    for (const r of st.list) if (ids.includes(r.id) && !r.parent) {
      const g = (kind) => GM_getValue(kind + ':map:' + r.id, null);
      if (g('rpg') || g('inv') || g('quests') || g('biz')) own[r.id] = { rpg: g('rpg'), inv: g('inv') || [], quests: g('quests') || [], biz: g('biz') };
    }
    return { v: 2, at: Date.now(), cur: st.link[k] || '', maps: st.list.filter((r) => ids.includes(r.id)), own, rpg: GM_getValue(rpgSlot(), null), inv: invGet(), quests: getQuests(), biz: GM_getValue(ownSlot('biz'), null) };
  }
  function gameApply(b) {
    const st = mapStore();
    const k = storyKey() || '';
    const mine = mapMine(st).map((r) => r.id);
    for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && mine.includes(r.parent) && !mine.includes(r.id)) { mine.push(r.id); grew = true; } }
    st.list = st.list.filter((r) => !mine.includes(r.id)).concat((b.maps || []).filter((r) => r && r.id).map((r) => ({ ...r, story: k })));
    if (b.cur && st.list.some((r) => r.id === b.cur)) { st.link[k] = b.cur; st.last = b.cur; }
    GM_setValue('maps', st);
    ownDrop();
    for (const id of Object.keys(b.own || {})) { const o = b.own[id] || {}; GM_setValue('rpg:map:' + id, o.rpg || null); GM_setValue('inv:map:' + id, Array.isArray(o.inv) ? o.inv : []); GM_setValue('quests:map:' + id, Array.isArray(o.quests) ? o.quests : []); GM_setValue('biz:map:' + id, o.biz || null); }
    if (b.rpg) rpgSet(b.rpg);
    invSet(Array.isArray(b.inv) ? b.inv : []);
    setQuests(Array.isArray(b.quests) ? b.quests : []);
    if ('biz' in b) bizSet(b.biz || null);
    GM_setValue(gameAtSlot(), b.at || Date.now());
  }
  const gameWhen = (at) => { try { return new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return String(at); } };
  // done(err) – err is '' when saved
  function gameSaveNow(say, done) {
    if (!scriptAtLeast(3, 45)) { say('💾 Saving into the story needs Story Illustrator 3.45 or newer – import the newest script.'); return; }
    const b = gameBundle();
    const json = JSON.stringify(b);
    const id = 'g' + Date.now().toString(36);
    const n = Math.max(1, Math.ceil(json.length / GAME_PIECE));
    for (let k = 0; k < n; k++) if (!sendCastRequest({ gamesave: { id, part: k, of: n, data: json.slice(k * GAME_PIECE, (k + 1) * GAME_PIECE) } })) { say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
    say('💾 Saving the game into the story (' + Math.round(json.length / 1024) + ' KB' + (n > 1 ? ', ' + n + ' pieces' : '') + ')…');
    let t = 0;
    const timer = setInterval(() => {
      t++;
      const ans = readMapAnswer(id);
      if (!ans && t < 20 + n * 2) return;
      clearInterval(timer);
      if (ans && ans.ok) { GM_setValue(gameAtSlot(), b.at); say('💾 Saved into the story: ' + mapMine(mapStore()).length + ' map(s), level ' + ((b.rpg && b.rpg.lvl) || 1) + ' with 💰 ' + ((b.rpg && b.rpg.money) || 0) + ', ' + b.inv.length + ' thing(s) in the bag and ' + b.quests.filter((q) => !q.done).length + ' open quest(s). Open this story on another device and press 📂 Load.'); if (done) done(''); }
      else { const err = ans && ans.err ? ans.err : 'the NovelAI script did not answer'; say('💾 Not saved: ' + err + '.'); if (done) done(err); }
    }, 1000);
  }
  // Reads the save of this story; got(bundle or null, err)
  function gameRead(got) {
    if (!scriptAtLeast(3, 45)) { got(null, 'it needs Story Illustrator 3.45 or newer'); return; }
    const base = 'l' + Date.now().toString(36);
    const pieces = [];
    const ask = (part) => {
      const id = base + 'p' + part;
      if (!sendCastRequest({ gameload: { id, part } })) { got(null, 'the NovelAI script is not reachable'); return; }
      let t = 0;
      const timer = setInterval(() => {
        t++;
        const ans = readMapAnswer(id);
        if (!ans && t < 30) return;
        clearInterval(timer);
        if (!ans) { got(null, 'the NovelAI script did not answer'); return; }
        if (ans.none) { got(null, ''); return; }
        pieces[part] = String(ans.data || '');
        if (part + 1 < ans.of) { ask(part + 1); return; }
        try { const b = JSON.parse(pieces.join('')); b.at = b.at || ans.at; got(b, ''); } catch (_) { got(null, 'the save could not be read'); }
      }, 250);
    };
    ask(0);
  }
  // The card that asks before a save replaces what this browser has. host = { d, parent, say, done? }
  function gameOffer(host, b, why) {
    const d = host.d;
    if (gearBox) { gearBox.el.remove(); gearBox = null; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const h = d.createElement('b');
    h.textContent = '📂 Saved game in this story';
    const roots = (b.maps || []).filter((r) => !r.parent);
    const st = d.createElement('div');
    st.className = 'log';
    st.textContent = (why ? why + ' ' : '') + 'Saved ' + gameWhen(b.at) + ': ' + roots.length + ' map(s)' + (roots.length ? ' (' + roots.map((r) => r.name).slice(0, 4).join(', ') + ')' : '') +
      ', level ' + ((b.rpg && b.rpg.lvl) || 1) + ', 💰 ' + ((b.rpg && b.rpg.money) || 0) + ', ' + (b.inv || []).length + ' thing(s) in the bag. Loading it replaces the maps, stats, inventory and quests of this story in this browser.';
    const row = d.createElement('div');
    row.className = 'row';
    const close = () => { box.remove(); gearBox = null; };
    const bLoad = fightBtn(d, '📂 Load it', '', () => { close(); gameApply(b); host.say('📂 Loaded the game saved ' + gameWhen(b.at) + '.'); if (host.done) host.done(); });
    bLoad.className = 'rps';
    row.append(bLoad, fightBtn(d, 'Not now', '', close));
    box.append(h, st, row);
    host.parent.appendChild(box);
    gearBox = { el: box, parent: host.parent, kind: 'game' };
  }
  function gameLoadNow(host) {
    host.say('📂 Reading the saved game from the story…');
    gameRead((b, err) => {
      if (!b) { host.say(err ? '📂 Could not load: ' + err + '.' : '📂 This story has no saved game yet – press 💾 Save on the device where you played.'); return; }
      gameOffer(host, b, '');
    });
  }
  // Opening the map: is there a save in the story that is newer than what this browser last saved or loaded?
  const gameChecked = new Set();
  function gameCheck(host) {
    const k = storyKey() || '';
    if (!k || gameChecked.has(k) || !scriptAtLeast(3, 45)) return;
    gameChecked.add(k);
    gameRead((b) => {
      if (!b || !(b.at > (GM_getValue(gameAtSlot(), 0) || 0) + 1000)) return;
      if ((storyKey() || '') !== k) return;
      gameOffer(host, b, 'This story has a newer saved game – probably from another device.');
    });
  }
  function openStatsCard(host) {
    const d = host.d;
    if (gearBox) { const same = gearBox.parent === host.parent && gearBox.kind === 'stats'; gearBox.el.remove(); gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-statcard';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const paint = () => {
      box.textContent = '';
      const v = rpgGet();
      const h = d.createElement('b');
      h.textContent = '📊 Stats';
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = 'A stat grows when you use it – fights and 🎯 attempts give it experience – or by training.  💰 ' + v.money;
      box.append(h, st);
      { // ❤️ health, wounds and rest
        const r = d.createElement('div');
        r.className = 'gear';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = '❤️ ' + v.hp + ' / ' + heroHp(v) + ' HP' + (hurtBad(v) ? ' – badly hurt (−' + RPG.dice.hurt + ' on every roll)' : '');
        const fx = d.createElement('small');
        fx.textContent = v.cond.length ? woundLine(v) + ' – a night at an inn heals wounds.' : 'No wounds. HP stays down after a fight until you rest or drink something that heals.';
        a.append(nm, fx);
        const bInn = fightBtn(d, '🛏 Inn · ' + RPG.inn + ' 💰', 'A night at an inn: all HP back and every wound healed. The story tells it', () => { if (rpgRest('inn', host.say)) paint(); });
        const bRest = fightBtn(d, '🏕 Rest a while', 'Free: half of the missing HP back (wounds stay). The story tells it', () => { if (rpgRest('short', host.say)) paint(); });
        bInn.disabled = v.money < RPG.inn || (v.hp >= heroHp(v) && !v.cond.length);
        bRest.disabled = v.hp >= heroHp(v);
        const col = d.createElement('div');
        col.style.cssText = 'display:flex;flex-direction:column;gap:4px';
        col.append(bInn, bRest);
        r.append(a, col);
        box.appendChild(r);
      }
      for (const s of STATS) {
        const val = v[s.k], exp = (v.sx && v.sx[s.k]) || 0, cost = RPG.train(val);
        const r = d.createElement('div');
        r.className = 'gear';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = s.icon + ' ' + s.n + ' ' + val;
        const xp = d.createElement('span');
        xp.className = 'pips';
        xp.textContent = exp + '/' + STAT.need(val) + ' exp';
        const fx = d.createElement('small');
        fx.textContent = s.does;
        a.append(nm, xp, fx);
        const b = fightBtn(d, 'Train +1 · ' + cost + ' 💰', s.n + ' ' + val + ' → ' + (val + 1) + (v.money < cost ? ' – you have ' + v.money + ' money' : ''), () => { rpgTrain(host.say, s.k); paint(); });
        b.disabled = v.money < cost;
        if (v.money >= cost) b.className = 'rps';
        r.append(a, b);
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      const modes = Object.keys(FIGHT_MODES);
      const bMode = fightBtn(d, 'Fights: ' + FIGHT_MODES[fightMode()], '⚔️ Turn-based: attack, skills, guard, items, turn by turn · 🎲 One dice roll with the odds shown · ⏱ Timed: the Attack / Defend game. Click for the next', () => { GM_setValue('fightMode', modes[(modes.indexOf(fightMode()) + 1) % modes.length]); paint(); });
      foot.append(bMode, fightBtn(d, 'Close', '', () => { box.remove(); gearBox = null; }));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    gearBox = { el: box, parent: host.parent, kind: 'stats' };
  }
  // 🎯 Try something that is not a fight: "persuade Tom to let you into the prison". The stat comes from your words (or
  // the one you chose); the one you try it on – if any – is found by name. Played as the timing game; no money at stake.
  const tryClean = (text) => { const cd = readCastData() || (lb && lb.castData) || {}; const hero = String(cd.hero || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return String(text || '').replace(/\s+/g, ' ').trim().replace(new RegExp('^(?:(?:i|you|she|he|they' + (hero ? '|' + hero : '') + ')\\s+)?(?:(?:tr(?:y|ies|ied)|attempt(?:s|ed)?|want(?:s|ed)?)\\s+to\\s+)?', 'i'), '').replace(/[.!]+$/, '').slice(0, 120); };
  function tryTarget(text, people) { // someone named in the text: from the scene's cast, or from the map
    const t = ' ' + String(text || '').toLowerCase() + ' ';
    const cd = readCastData() || (lb && lb.castData) || {};
    const hero = String(cd.hero || '').trim().toLowerCase();
    const list = [...(cd.c || []).map((c) => ({ n: String((c && c.n) || '').trim(), lore: !!(c && c.lb) })), ...(people || [])];
    return list.find((p) => p.n && p.n.toLowerCase() !== hero && new RegExp('[^\\p{L}]' + p.n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\p{L}]', 'u').test(t)) || null;
  }
  function startTry(text, stat, host, person, people, diff, extra) {
    const act = tryClean(text);
    if (act.length < 3) return false;
    const who = person || tryTarget(act, people);
    const q = who ? { ...who, chal: 1 } : { n: 'The challenge', thing: 1, chal: 1 };
    const d = diff || (who ? foeStr(q) : 1 + (parseInt(hashStr(act), 36) || act.length) % 3); // 🎲 an idea from the AI brings its own difficulty
    startFight(q, host, [], { stat, act, d, extra: extra || [] });
    return true;
  }
  // 🎲 Ideas: the AI reads the scene and offers three things to try, each with its stat and difficulty; picking one
  // starts the attempt. host = { d, parent, say, done, closed } as for a fight.
  let ideasBox = null;
  function openIdeas(host, people) {
    if (ideasBox) { ideasBox.remove(); ideasBox = null; }
    if (!scriptAtLeast(3, 35)) { host.say('🎲 Ideas need Story Illustrator 3.35 or newer – import the latest script.'); return; }
    const id = 'o' + Date.now().toString(36);
    if (!sendCastRequest({ options: { id } })) { host.say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
    host.say('🎲 Reading the scene for things you could try…');
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (!ans || !ans.ok || !Array.isArray(ans.opts) || !ans.opts.length) { host.say('🎲 No ideas this time' + (ans && ans.err ? ': ' + ans.err : ' – the script did not answer') + '.'); return; }
      const d = host.d;
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-ideas';
      for (const ev of ['click', 'pointerdown', 'pointerup']) box.addEventListener(ev, (e) => e.stopPropagation());
      const h = d.createElement('b');
      h.textContent = '🎲 What could you try?';
      const st = d.createElement('div');
      st.className = 'log';
      const v = rpgGet();
      st.textContent = 'Read from where the story stands. Pick one to play it out – win or lose, the story tells what comes of it.';
      box.append(h, st);
      for (const o of ans.opts.slice(0, 3)) {
        const i = STATS.findIndex((x) => x.n.toLowerCase() === String(o.stat).toLowerCase());
        if (i < 0 || !o.act) continue;
        const diff = Math.max(1, Math.min(3, o.d | 0 || 2));
        const b = fightBtn(d, STATS[i].icon + ' ' + String(o.act).charAt(0).toUpperCase() + String(o.act).slice(1) + '  ·  ' + ['easy', 'medium', 'hard'][diff - 1],
          STATS[i].n + ' ' + v[STATS[i].k] + ' against difficulty ' + diff + '. Winning gives +' + STAT.exp(diff) + ' ' + STATS[i].n + ' experience; a failure costs something – the story decides what',
          () => { box.remove(); ideasBox = null; startTry(o.act, i, host, null, people, diff); });
        b.className = 'idea';
        box.appendChild(b);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      foot.append(fightBtn(d, '🎲 Other ideas', 'Ask again: three new ideas (one more short AI call)', () => { box.remove(); ideasBox = null; openIdeas(host, people); }),
        fightBtn(d, 'Close', '', () => { box.remove(); ideasBox = null; }));
      box.appendChild(foot);
      box._parent = host.parent;
      host.parent.appendChild(box);
      ideasBox = box;
      host.say('🎲 Three ideas from the scene.');
    }, 500);
  }
  const askStat = (win, act) => { // no telling word in the text: which stat is it?
    const a = (win || window).prompt('Which stat does "' + act + '" take?\n1 Strength   2 Intelligence   3 Charisma   4 Dexterity', '3');
    const i = parseInt(a, 10);
    return i >= 1 && i <= 4 ? i - 1 : -1;
  };
  function rpgNextType(say) { // learn another skill: melee → ranged → magic, for a little money
    const now = rpgGet();
    if (now.money < RPG.retype) { if (say) say('💰 Learning another skill costs ' + RPG.retype + ' – you have ' + now.money + '.'); return false; }
    const t = (now.type + 1) % 3;
    rpgSet({ ...now, type: t, money: now.money - RPG.retype });
    if (say) say('Your skill is ' + TYPES[t][1] + ' ' + TYPES[t][2] + ' now (−' + RPG.retype + ' 💰) – strong against ' + TYPES[(t + 1) % 3][2] + ', weak against ' + TYPES[(t + 2) % 3][2] + '.');
    return true;
  }
  // One fight at a time. host = { d, parent, say(msg), done(fight, msg), closed() } – the map or the scene view.
  //   fight.side = you and your party: { n, me, hp, max, dmg, type }; fight.foes = the enemies: { q, n, hp, max, dmg, type, s }; fight.target = who you aim at
  let fight = null;
  const fightBtn = (d, text, tip, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; b.title = tip || ''; b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }); return b; };
  function closeFight() { if (fight) { fight.el.remove(); fight = null; } }
  // The fighters as pixel people (the same sprites as on the map): you and your party on the left, the opponent on the right.
  function fightLooks(q) {
    const cd = readCastData() || (lb && lb.castData) || null;
    const heroName = (cd && cd.hero) || '';
    const hh = mapHintFor(heroName);
    const hero = mapSpriteLook(heroName || 'you', hh.g, '', hh.a, '#f1ead8', true);
    hero.pants = '#2f4a8a';
    const foeOf = (p) => { const ph = p.lore ? mapHintFor(p.n) : { a: '', g: '' }; return mapSpriteLook(p.n, p.g || ph.g, p.lore ? '' : p.job || '', ph.a, p.c || '#a8443c', false); };
    const foe = foeOf(q);
    const ally = (n) => { const h = mapHintFor(n); return mapSpriteLook(n, h.g, '', h.a, '#5c8a3a', false); };
    return { hero, foe, foeOf, ally };
  }
  function fightArena(f) {
    const d = f.host.d;
    const looks = f.looks || (f.looks = fightLooks(f.q));
    const arena = d.createElement('div');
    arena.className = 'arena' + (f.foes.length > 1 ? ' many' : '');
    const spr = (look, dir, cls) => { const c = d.createElement('canvas'); c.width = 16; c.height = 20; mapSpriteDraw(c, look, dir, 0); c.className = cls; return c; };
    const last = f.last; // { tg, out, m1, type, healed } of your last attack
    const struck = (a) => !!(a.me && f.flash.hero);
    const left = d.createElement('div');
    left.className = 'side';
    const me = f.side[0];
    for (const a of f.side.slice(1)) left.appendChild(spr(looks.ally(a.n), 'right', 'ally' + (a.hp <= 0 ? ' down' : struck(a) ? ' hit' : '')));
    const heroEl = spr(looks.hero, 'right', 'me' + (f.over ? (f.won ? ' win' : ' down') : me.hp <= 0 ? ' down' : struck(me) ? ' hit' : ''));
    left.appendChild(heroEl);
    if (f.ui) f.ui.hero = heroEl;
    const mid = d.createElement('div');
    mid.className = 'mid';
    if (last) {
      const a = d.createElement('span'); a.textContent = last.healed ? '💚' : TYPES[last.type][1]; a.className = last.m1 > 1 ? 'won' : '';
      const b = d.createElement('span'); b.textContent = TYPES[last.tg.type][1]; b.className = last.m1 < 1 ? 'won' : '';
      const x = d.createElement('i'); x.textContent = last.m1 > 1 ? '×2 ▶' : last.m1 < 1 ? '×½ ▶' : '▶';
      mid.append(a, x, b);
    } else mid.textContent = 'VS';
    const right = d.createElement('div');
    right.className = 'side';
    f.foes.forEach((e, j) => {
      const c = e.q.thing ? Object.assign(d.createElement('span'), { textContent: '🎯' }) : spr(e.look || (e.look = looks.foeOf(e.q)), 'left', 'foe' + (e.hp <= 0 ? ' down' : f.over && !f.won ? ' win' : f.flash.foe === e ? ' hit' : '') + (!f.over && f.foes.length > 1 && j === f.target && e.hp > 0 ? ' aim' : ''));
      if (e.q.thing) c.className = 'thing' + (e.hp <= 0 ? ' down' : f.flash.foe === e ? ' hit' : '');
      c.title = e.n;
      if (!f.over && e.hp > 0 && f.foes.length > 1) c.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); });
      right.appendChild(c);
    });
    arena.append(left, mid, right);
    if (!f.over) arena.appendChild(f.lane); // the shots in flight keep flying through a redraw
    return arena;
  }
  const fightStanding = (f) => f.foes.filter((e) => e.hp > 0);
  const fightAim = (f) => { if (!f.foes[f.target] || f.foes[f.target].hp <= 0) f.target = Math.max(0, f.foes.findIndex((e) => e.hp > 0)); return f.foes[f.target]; };
  function fightNextTarget() { // T: aim at the next enemy who still stands
    const f = fight;
    if (!f || f.over) return;
    for (let k = 1; k <= f.foes.length; k++) { const j = (f.target + k) % f.foes.length; if (f.foes[j].hp > 0) { f.target = j; break; } }
    drawFight();
  }
  // ⏱ The fight runs in real time. Every enemy still standing shoots at you again and again; each shot flies across the
  // arena as the sign of its damage type. 🛡 Defend raises your guard for a moment: a shot that lands while it is up is
  // blocked. ⚔️ Attack (or a spell) hits the enemy you aim at. Both have a cooldown, so you have to time them.
  function fightAttack(spell) {
    const f = fight;
    if (!f || f.over) return;
    const att = f.side[0];
    if (f.clock < f.atkReady) return; // still cooling down
    if (spell && att.mp < spell.cost) return;
    if (spell && spell.heal && att.hp >= att.max) return;
    const roll = () => 1 + (Math.random() * 2 - 1) * RPG.swing;
    const tg = fightAim(f);
    const type = spell && spell.type !== undefined ? spell.type : att.type; // the type of this attack
    let out = 0, m1 = 1, healed = 0, head;
    if (spell) att.mp -= spell.cost;
    if (spell && spell.heal) {
      healed = Math.min(att.max - att.hp, spell.heal);
      att.hp += healed;
      head = 'You cast ' + spell.icon + ' ' + spell.n + ': +' + healed + ' HP';
    } else {
      m1 = typeMult(type, tg.type);
      out = Math.max(1, Math.round((spell ? att.dmgBy[type] * spell.pow : att.dmg) * m1 * roll()));
      tg.hp = Math.max(0, tg.hp - out);
      head = (spell ? 'You cast ' + spell.icon + ' ' + spell.n + ' ' + TYPES[type][1] + ': ' + out + ' to ' + tg.n : (f.mode ? 'You ' + TYPES[type][1] + ' press ' + (tg.q.thing ? 'on' : tg.n) + ': ' + out : 'You ' + TYPES[type][1] + ' hit ' + tg.n + ' for ' + out)) + (m1 === 1 ? '' : ' (' + typeWord(m1) + ')') + (tg.hp <= 0 ? (f.mode ? '' : '. ' + tg.n + ' is down') : '');
      f.flash.foe = tg;
    }
    f.atkReady = f.clock + RPG.atkCd;
    f.rounds++;
    f.last = { tg, out, m1, type, healed };
    f.log = head;
    fightAim(f);
    if (!fightStanding(f).length) fightEnd(true);
    else drawFight();
  }
  function fightDefend() {
    const f = fight;
    if (!f || f.over || f.clock < f.defReady) return;
    f.shieldUntil = f.clock + RPG.shield;
    f.defReady = f.clock + RPG.defCd;
    fightPaint(f);
  }
  // what changes between two redraws: the cooldowns on the buttons and your raised guard
  function fightPaint(f) {
    const ui = f.ui;
    if (!ui) return;
    const cd = (ready, len) => Math.max(0, Math.min(100, (ready - f.clock) / len * 100)) + '%';
    for (const el of ui.atk) el.style.width = cd(f.atkReady, RPG.atkCd);
    if (ui.def) ui.def.style.width = cd(f.defReady, RPG.defCd);
    if (ui.hero) ui.hero.classList.toggle('shield', f.clock < f.shieldUntil);
  }
  function fightTick(f, now) {
    if (fight !== f || f.over) return;
    const win = f.host.d.defaultView || window;
    f.clock += Math.max(0, Math.min(100, now - (f.prev || now))); // a hidden tab pauses the fight instead of piling shots up
    f.prev = now;
    const c = f.clock;
    const me = f.side[0];
    const d = f.host.d;
    f.foes.forEach((e, j) => { // 🏹 each one shoots in their own rhythm
      if (e.hp <= 0 || c < e.next) return;
      const fierce = Math.random() < RPG.fierce; // 💥 now and then one that no guard stops
      const el = d.createElement('span');
      el.className = 'shot' + (fierce ? ' fierce' : '');
      el.textContent = TYPES[e.type][1];
      el.style.top = (38 + j * 16) + '%';
      f.lane.appendChild(el);
      f.shots.push({ foe: e, t0: c, t1: c + RPG.flyMin + Math.random() * (RPG.flyMax - RPG.flyMin), el, fierce });
      e.next = c + RPG.fire * (0.8 + Math.random() * 0.4);
    });
    let redraw = false;
    for (const s of [...f.shots]) {
      const p = (c - s.t0) / (s.t1 - s.t0);
      if (p < 1 && s.foe.hp > 0) { s.el.style.left = (86 - 73 * p) + '%'; continue; }
      s.el.remove();
      f.shots.splice(f.shots.indexOf(s), 1);
      if (s.foe.hp <= 0) continue; // the shot of someone you just brought down fizzles
      const icon = TYPES[s.foe.type][1];
      if (c < f.shieldUntil && !s.fierce) { // 🛡 blocked
        f.blocked++;
        const pop = d.createElement('span');
        pop.className = 'pop';
        pop.textContent = '🛡 Blocked!';
        f.lane.appendChild(pop);
        win.setTimeout(() => pop.remove(), 600);
        f.log = f.mode ? '🛡 You hold your ground ' + icon : '🛡 You block ' + s.foe.n + '\'s ' + icon;
        if (f.ui && f.ui.log) f.ui.log.textContent = f.log + '.';
        continue;
      }
      const m = typeMult(s.foe.type, me.type);
      const back = Math.max(1, Math.round(s.foe.dmg * m * (s.fierce ? RPG.fiercePow : 1) * (1 + (Math.random() * 2 - 1) * RPG.swing)));
      me.hp = Math.max(0, me.hp - back);
      f.taken++;
      if (s.fierce) f.fierce++;
      f.flash.hero = true;
      f.log = f.mode ? (s.foe.q.thing ? 'It' : s.foe.n) + ' ' + icon + ' ' + (s.fierce ? '💥 ' + (s.foe.q.thing ? 'goes badly wrong' : 'catches you off guard') : s.foe.q.thing ? 'goes against you' : 'pushes against you') + ': −' + back + (me.hp <= 0 ? ' – you cannot go on' : '')
        : s.fierce ? s.foe.n + ' ' + icon + ' 💥 ' + (c < f.shieldUntil ? 'breaks through your guard' : 'lands a fierce hit') + ': ' + back + (m === 1 ? '' : ' (' + typeWord(m) + ')') + (me.hp <= 0 ? ' – you are knocked out' : '')
        : s.foe.n + ' ' + icon + ' hits you for ' + back + (m === 1 ? '' : ' (' + typeWord(m) + ')') + (me.hp <= 0 ? ' – you are knocked out' : '');
      redraw = true;
      if (me.hp <= 0) { fightEnd(false); return; }
    }
    if (redraw) drawFight();
    fightPaint(f);
    win.requestAnimationFrame((t) => fightTick(f, t));
  }
  function fightEnd(won) {
    const f = fight;
    const v = rpgGet();
    if (f.mode) { // 🎯 an attempt: experience for its stat, nothing else at stake
      const st = STATS[f.mode.stat];
      const g = won ? STAT.exp(f.foes[0].s) : 0;
      const r = statAdd(v, st.k, g);
      if (g) rpgSet(r.v);
      f.statGain = g; f.statUp = r.up; f.statOf = st;
      f.over = true; f.won = won; f.gain = 0; f.loss = 0; f.hit = null; f.bonus = 0; f.expGain = 0; f.lvlUp = 0; f.learned = [];
      f.shots = []; f.lane.textContent = '';
      drawFight();
      return;
    }
    const pay = RPG.gangPay[Math.min(f.foes.length, RPG.gangPay.length) - 1];
    const gain = won ? Math.round(f.foes.reduce((a, e) => a + RPG.reward(e.s), 0) * pay) : 0;
    const expGain = won ? Math.round(f.foes.reduce((a, e) => a + LEVEL.exp(e.lv || foeLevel(v.lvl, e.s)), 0) * pay) : 0;
    const loss = won || f.dice || f.turn ? 0 : Math.floor(v.money / 2); // 🎲 with dice a loss costs a setback instead
    const foes = { ...v.foes };
    const gone = [];
    let hit = null, bonus = 0; // 📜 quest enemies: the quest counts down, and its last one pays the bonus
    if (won) for (const e of f.foes) {
      if (e.q.foe) { if (e.q.id) questBeaten.add(e.q.id); const h = questHit(e.q.foe); if (h) { hit = h; if (h.done) bonus += QUEST.bonus(h.quest); } }
      else if (e.q.beast) gone.push(e.q.id); // 🐾 a beaten creature leaves the map
      else if (!e.q.gang) foes[String(e.n).toLowerCase()] = e.s + 1; // a beaten opponent comes back stronger
    }
    f.hit = hit; f.bonus = bonus;
    if (gone.length) beastGone(gone);
    // ⭐ experience for a win, and the levels it brings
    const { lvl, exp, learned } = rpgAddExp(v, expGain);
    f.expGain = expGain; f.lvlUp = lvl > v.lvl ? lvl : 0; f.learned = learned;
    // 📊 …and for the stat behind your skill (melee ← Strength, ranged ← Dexterity, magic ← Intelligence)
    const st = STATS.find((x) => x.k === heroStat(v));
    const sg = won ? Math.round(f.foes.reduce((a, e) => a + STAT.exp(e.s), 0) * pay) : 0;
    const r = statAdd({ ...v, money: v.money + gain + bonus - loss, foes, lvl, exp }, st.k, sg);
    f.statGain = sg; f.statUp = r.up; f.statOf = st;
    rpgSet(r.v);
    f.over = true; f.won = won; f.gain = gain; f.loss = loss;
    f.shots = []; f.lane.textContent = '';
    drawFight();
  }
  const listAnd = (names) => (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || '');
  const fightFoeNames = (f) => listAnd(f.foes.map((e) => e.n));
  function fightTell() { // the result becomes your turn, so the story tells the fight
    const f = fight;
    const q = f.q;
    const story = vnInputMode() === 'storyteller';
    const names = f.side.slice(1).map((a) => a.n);
    const withWho = names.length ? ' together with ' + listAnd(names) : '';
    const job = f.foes.every((e) => e.q.job && e.q.job === q.job && (e.q.foe || e.q.gang)) ? q.job : '';
    const whom = f.foes.length === 1 ? (q.foe && q.job ? q.n + ' the ' + q.job : q.n)
      : job ? 'the ' + f.foes.length + ' ' + questPlural({ count: 2, enemy: job }) + ' ' + fightFoeNames(f) : fightFoeNames(f);
    let text = f.mode ? 'try to ' + f.mode.act + ', and ' + (f.won ? 'succeed' : f.gaveUp ? 'give up' : 'fail') : 'fight ' + whom + withWho + ' and ' + (f.won ? 'win' : 'lose') + (f.gaveUp ? ', giving up' : '');
    if (f.hit) text += f.hit.done ? '. That was the last one: the task is done' : '. ' + f.hit.quest.left + ' more ' + (f.hit.quest.left > 1 ? questPlural(f.hit.quest) : f.hit.quest.enemy) + ' to go';
    if (story) text = 'You ' + text + '.';
    const ctl = findTurnControls(liveViewer());
    const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
    closeFight();
    const msg = f.mode ? '🎯 ' + (f.won ? 'It worked' : 'It did not work') + '…' : '⚔️ ' + (f.won ? 'You beat ' + fightFoeNames(f) + ' (+' + f.gain + ' 💰)' : fightFoeNames(f) + ' beat you' + (f.loss ? ' (−' + f.loss + ' 💰)' : '')) + '…';
    const lost = (f.dice || f.turn) && !f.won && !f.fled;
    if (f.fled) f.gaveUp = true;
    if (lost) f.costs = setbackOptions(f);
    const plain = () => { // the short turn ("fight Bram and win"): the story's AI tells the rest
      const cost = payCost(f);
      if (!sendTurn(liveViewer(), text + (cost && /🩹/.test(cost) && f.costs ? (story ? ' You are hurt.' : ', and get hurt') : ''), kind)) { f.host.say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.' + cost); return; }
      f.host.done(f, msg + cost);
    };
    // ✍️ With script 3.31+ the AI reads the story and writes how the fight ended, as story text in the story's own voice
    if (!scriptAtLeast(3, f.mode ? 33 : 31)) { plain(); return; }
    const me = f.side[0];
    const v = rpgGet();
    const left = f.foes.reduce((a, e) => a + e.hp, 0) / f.foes.reduce((a, e) => a + e.max, 0);
    const how = f.gaveUp ? '' : f.won ? (me.hp / me.max > 0.6 ? 'without much trouble' : me.hp / me.max < 0.3 ? 'only barely, badly hurt' : 'after a hard fight')
      : left < 0.3 ? 'after very nearly winning' : left > 0.75 ? 'without landing much' : 'after a hard fight';
    const foeTypes = [...new Set(f.foes.map((e) => TYPES[e.type][0] + (e.type === 2 ? '' : ' attacks')))].join(' and ');
    const note = f.hit ? (f.hit.done ? 'That was the last of the ' + questPlural({ count: 2, enemy: f.hit.quest.enemy }) + ': the task is done.' : f.hit.quest.left + ' more ' + (f.hit.quest.left > 1 ? questPlural(f.hit.quest) : f.hit.quest.enemy) + ' ' + (f.hit.quest.left > 1 ? 'are' : 'is') + ' still out there.') : '';
    const id = 'f' + Date.now().toString(36);
    const costs = lost && scriptAtLeast(3, 46) ? f.costs.map((o) => o.text) : undefined;
    if (f.mode ? !sendCastRequest({ fightline: { id, won: !!f.won, gaveUp: !!f.gaveUp, act: f.mode.act, stat: STATS[f.mode.stat].n.toLowerCase(), foes: q.thing ? '' : q.n, setbacks: costs,
      how: f.gaveUp ? '' : f.won ? (me.hp / me.max > 0.6 ? 'easily' : me.hp / me.max < 0.3 ? 'only just' : 'with some effort') : left < 0.3 ? 'after very nearly managing it' : left > 0.75 ? 'getting nowhere at all' : 'despite a good try' } })
      : !sendCastRequest({ fightline: { id, won: !!f.won, gaveUp: !!f.gaveUp, foes: fightFoeNames(f), foeKind: f.foes.length > 1 && job ? f.foes.length + ' ' + questPlural({ count: 2, enemy: job }) : f.foes.length === 1 && q.job && (q.foe || q.gang) ? 'a ' + q.job : '',
      setbacks: costs, how, hero: (classOf(v) ? 'a ' + classOf(v).n.toLowerCase() + ', ' : '') + (v.w ? 'a ' + gearName('weapon', v.w, v).toLowerCase() + ' (' + TYPES[v.type][0] + ')' : TYPES[v.type][0] + (v.type === 2 ? '' : ' attacks')), foe: foeTypes, note } })) { plain(); return; }
    f.host.say(f.mode ? '✍️ Writing how it turned out…' : '✍️ Writing how the fight ended…');
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (ans && ans.ok) f.host.done(f, msg + payCost(f, ans.pick, ans.name));
      else plain(); // no usable text from the AI: the short turn, as before
    }, 500);
  }
  function drawFight() {
    const f = fight;
    if (f.turn && !f.over) { drawTurn(); return; }
    const d = f.host.d;
    const box = f.el;
    box.textContent = '';
    const many = f.foes.length > 1;
    const tg = fightAim(f);
    f.ui = { atk: [], def: null, log: null, hero: null };
    const cool = (b, key) => { const i = d.createElement('i'); i.className = 'cd'; b.classList.add('cdb'); b.appendChild(i); if (key === 'def') f.ui.def = i; else f.ui.atk.push(i); return b; };
    const h = d.createElement('b');
    h.textContent = f.mode ? STATS[f.mode.stat].icon + ' ' + f.mode.act.charAt(0).toUpperCase() + f.mode.act.slice(1) : '⚔️ You vs ' + fightFoeNames(f);
    const row = (name, type, n, max, cls) => {
      const r = d.createElement('div'); r.className = 'hp' + (cls ? ' ' + cls : '') + (n <= 0 ? ' out' : '');
      const a = d.createElement('span'); a.textContent = name + ' ' + TYPES[type][1]; a.title = TYPES[type][2];
      const bar = d.createElement('span'); bar.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, Math.min(100, n / max * 100)) + '%'; if (n / max <= 0.3) fill.className = 'low';
      const num = d.createElement('em'); num.textContent = n + ' / ' + max;
      bar.append(fill, num);
      r.append(a, bar);
      return r;
    };
    const log = d.createElement('div');
    log.className = 'log';
    const btns = d.createElement('div');
    btns.className = 'row';
    const spells = d.createElement('div');
    spells.className = 'row spells';
    if (!f.over && f.dice) { // 🎲 before the roll: the odds and what is at stake
      const v = rpgGet();
      const dc = f.dice.dc, b = f.dice.bonus.total, pct = Math.round(diceChance(b, dc) * 100);
      const base = f.foes.reduce((a, e) => a + e.dmg, 0);
      log.textContent = '🎲 d20 ' + (b >= 0 ? '+ ' + b : '− ' + -b) + ' (' + f.dice.bonus.text + ')' + (f.mode ? '' : (f.foes.length > 1 ? ' against ' + f.foes.length + ' at once' : '')) + ' – you need ' + dc + ': ' + pct + '% chance. ' +
        (f.mode ? 'Success: +' + STAT.exp(f.foes[0].s) + ' ' + STATS[f.mode.stat].n + ' exp. A failure costs something – the story decides what.'
          : 'You have ' + hpLine(v) + '. A clear win costs about ' + Math.round(base * 0.4) + ' ❤️, a close one ' + Math.round(base) + ', a loss ' + Math.round(base * 2) + ' – and something more: gold, a thing you carry, or a wound.');
      const go = fightBtn(d, '🎲 Roll', 'Roll the d20 (key 1 or Enter)', () => diceRoll());
      go.className = 'rps';
      btns.append(go, fightBtn(d, '✖ Not now', 'Leave it – nothing happens', () => { const host = f.host; closeFight(); host.closed(); }));
    } else if (!f.over) {
      log.textContent = f.log ? f.log + '.' : f.mode ? 'A test of ' + STATS[f.mode.stat].icon + ' ' + STATS[f.mode.stat].n + ' (' + rpgGet()[STATS[f.mode.stat].k] + ') against difficulty ' + f.foes[0].s + '. Press ' + STATS[f.mode.stat].icon + ' ' + STATS[f.mode.stat].verb + ' whenever it is ready to wear the resistance down, and 🛡 Defend just before something lands on you – a red 💥 one cannot be stopped. Win: +' + STAT.exp(f.foes[0].s) + ' ' + STATS[f.mode.stat].n + ' experience. Nothing is lost if it fails.'
        : (many ? 'They shoot' : f.q.n + ' shoots') + ' at you: press 🛡 Defend just before a shot lands to block it – a red, glowing 💥 shot cannot be blocked. ⚔️ Attack whenever it is ready' + (many ? ' – click an enemy (or press T) to choose who you hit 🎯' : '') + '. ⚔️ beats 🏹, 🏹 beats ✨, ✨ beats ⚔️: strong deals double and takes half.';
      {
        const a = f.side[0];
        const m = typeMult(a.type, tg.type);
        const b = cool(fightBtn(d, f.mode ? STATS[f.mode.stat].icon + ' ' + STATS[f.mode.stat].verb : TYPES[a.type][1] + ' Attack · ' + typeWord(m), 'Hit ' + tg.n + ' with ' + TYPES[a.type][2] + ': about ' + Math.round(a.dmg * m) + ' damage. Ready again after ' + RPG.atkCd / 1000 + ' s (key 1)', () => fightAttack()));
        b.className += ' rps' + (m > 1 ? ' strong' : m < 1 ? ' weak' : '');
        const g = cool(fightBtn(d, '🛡 Defend', 'Raise your guard for a moment: a shot that lands while it is up does nothing. Ready again after ' + RPG.defCd / 1000 + ' s (key 2 or Space)', () => fightDefend()), 'def');
        g.className += ' rps guard';
        btns.append(b, g);
      }
      btns.appendChild(fightBtn(d, '🏳 Give up', 'Ends the fight as lost', () => { f.gaveUp = true; fightEnd(false); }));
      // 🔮 your spells
      const me = f.side[0];
      for (const sp of f.spells) {
        const m = sp.heal ? 1 : typeMult(sp.type, tg.type);
        const b = fightBtn(d, sp.icon + ' ' + sp.n + ' · ' + sp.cost + ' MP' + (sp.heal ? '' : ' · ' + TYPES[sp.type][1] + ' ' + typeWord(m)),
          (sp.heal ? 'Gives you ' + sp.heal + ' HP back' : TYPES[sp.type][2] + ' damage, about ' + Math.round(me.dmgBy[sp.type] * sp.pow * m)) + ' for ' + sp.cost + ' mana; uses the Attack cooldown (key ' + sp.key.toUpperCase() + ')', () => fightAttack(sp));
        cool(b);
        b.className += ' spell' + (m > 1 ? ' strong' : m < 1 ? ' weak' : '');
        b.disabled = me.hp <= 0 || me.mp < sp.cost || (sp.heal && me.hp >= me.max);
        spells.appendChild(b);
      }
    } else {
      const statLine = f.statGain ? ' ' + f.statOf.icon + ' +' + f.statGain + ' ' + f.statOf.n + ' exp.' + (f.statUp ? ' ⬆ ' + f.statOf.n + ' ' + f.statUp + '!' : '') : '';
      const grow = f.mode ? '' : f.won ? ' ⭐ +' + f.expGain + ' exp.' + (f.lvlUp ? ' ⬆ Level ' + f.lvlUp + '! +' + LEVEL.hp + ' HP, +' + LEVEL.dmg + ' damage, +' + LEVEL.mana + ' MP' + (f.learned.length ? ', new skill: ' + f.learned.join(', ') : '') + '.' : '') : '';
      const group = f.won && many ? ' (' + f.foes.length + ' at once: ×' + RPG.gangPay[Math.min(f.foes.length, RPG.gangPay.length) - 1] + ')' : '';
      log.textContent = (f.log ? f.log + '.  ' : '') + (f.mode ? (f.won ? '✅ It works!' : f.gaveUp ? '🏳 You give it up.' : '❌ It does not work. Train ' + f.statOf.n + ', or hold your ground more often.') : f.won && f.hit ? '🏆 You win! +' + f.gain + ' 💰' + group + '. ' + (f.hit.done ? '📜 Quest done: ' + f.hit.quest.title + '! +' + f.bonus + ' 💰 bonus.' : '📜 ' + f.hit.quest.title + ': ' + f.hit.quest.left + ' left.')
          : f.won ? '🏆 You win! +' + f.gain + ' 💰' + group + '. ' + (f.q.gang ? '' : f.q.n + ' will be stronger next time (💪 ' + (f.foes[0].s + 1) + ').')
        : '💀 You lose.' + (f.loss ? ' −' + f.loss + ' 💰 (half your money).' : '') + ' Block more shots, train, buy gear, or use a skill or spell that is strong against ' + TYPES[f.foes[0].type][2] + (many ? ' – or take on fewer at once' : '') + '.') + grow + statLine + (f.blocked + f.taken ? '  🛡 Blocked ' + f.blocked + ' of ' + (f.blocked + f.taken) + ' shots' + (f.fierce ? ' (' + f.fierce + ' 💥 could not be blocked)' : '') + '.' : '');
      if (f.dice || f.turn) {
        const hpTxt = f.mode ? '' : ' −' + (f.hpLoss || 0) + ' ❤️ (now ' + rpgGet().hp + '/' + heroHp(rpgGet()) + ').';
        log.textContent = f.log + (/!$/.test(f.log) ? '  ' : '.  ') + (f.mode ? (f.won ? '✅ It works!' : '❌ It does not work.') : f.won ? '🏆 You win! +' + f.gain + ' 💰' + group + '.' + (f.hit ? ' ' + (f.hit.done ? '📜 Quest done: ' + f.hit.quest.title + '! +' + f.bonus + ' 💰 bonus.' : '📜 ' + f.hit.quest.title + ': ' + f.hit.quest.left + ' left.') : '') : '💀 You lose.') +
          hpTxt + grow + statLine + (f.won ? '' : ' It costs you something more – 📖 the story tells what: gold, a thing you carry, or a wound.');
        if (f.fled) log.textContent = f.log + '.  🏃 You got away – no reward, no cost.' + hpTxt;
      }
      const go = fightBtn(d, '📖 Continue the story', 'Sends the result as your turn, so the story tells the fight (Enter)', () => fightTell());
      go.className = 'rps';
      btns.append(go, fightBtn(d, 'Close', 'Keep the result, but do not put the fight into the story' + ((f.dice || f.turn) && !f.won && !f.fled ? ' (a loss then costs a wound)' : ''), () => { const host = f.host; const m = payCost(f); closeFight(); if (m) host.say(m.trim()); host.closed(f); }));
    }
    const rows = f.side.map((a) => row(a.me ? 'You' : '🛡 ' + a.n, a.type, a.hp, a.max, a.me ? '' : 'ally'));
    if (!f.mode && !f.dice && !f.turn) { // 🔷 your mana, under your HP
      const me = f.side[0];
      const r = d.createElement('div'); r.className = 'hp mana';
      const a = d.createElement('span'); a.textContent = 'Mana';
      const bar = d.createElement('span'); bar.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, me.mp / me.mpMax * 100) + '%';
      const num = d.createElement('em'); num.textContent = me.mp + ' / ' + me.mpMax;
      bar.append(fill, num); r.append(a, bar);
      rows.splice(1, 0, r);
    }
    const foeRows = f.foes.map((e, j) => {
      const aimed = many && !f.over && j === f.target && e.hp > 0;
      const r = row((aimed ? '🎯 ' : '') + (f.mode ? (e.q.thing ? 'Difficulty ' + e.s : e.n + ' resists') : e.n), e.type, e.hp, e.max, 'foe' + (aimed ? ' aim' : '') + (many && !f.over && e.hp > 0 ? ' pick' : ''));
      if (many && !f.over && e.hp > 0) { r.title = 'Aim at ' + e.n + ' (T: the next one)'; r.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); }); }
      return r;
    });
    f.ui.log = log;
    if (f.dice || f.turn) box.append(h, ...(f.mode ? [] : rows), ...foeRows, log, btns);
    else box.append(h, fightArena(f), ...rows, ...foeRows, log, btns);
    if (spells.children.length) box.appendChild(spells);
    f.flash = { hero: false, foe: null };
    fightPaint(f);
  }
  // q = who you fight; more = others who fight at their side (up to RPG.gang.length in all). In a group each one is a
  // little weaker (RPG.gang), and beating a group pays more (RPG.gangPay).
  function startFight(q, host, more, mode) {
    closeFight();
    const v = rpgGet();
    const all = [q, ...(more || [])].slice(0, RPG.gang.length);
    const g = RPG.gang[all.length - 1];
    const box = host.d.createElement('div');
    box.className = 'nai-il-map-fight';
    for (const ev of ['click', 'pointerdown', 'pointerup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const sv = mode ? v[STATS[mode.stat].k] : 0; // 🎯 an attempt is fought with its stat alone: no gear, no spells
    const me = mode ? { n: 'You', me: true, hp: RPG.hp(sv) + LEVEL.hp * (v.lvl - 1), max: RPG.hp(sv) + LEVEL.hp * (v.lvl - 1), dmg: RPG.dmg(sv) + LEVEL.dmg * (v.lvl - 1), dmgBy: [], type: 3 + mode.stat, mp: 0, mpMax: 0 }
      : { n: 'You', me: true, hp: heroHp(v), max: heroHp(v), dmg: heroDmg(v), dmgBy: [0, 1, 2].map((t) => heroDmg(v, t)), type: v.type, mp: heroMana(v), mpMax: heroMana(v) };
    const timed = fightMode() === 'timed'; // ⏱ the timed game keeps its own numbers
    const foes = all.map((p, j) => { const s = mode ? mode.d : foeStr(p), lv = mode ? 1 : foeLevel(v.lvl, s), sc = mode || timed ? 1 : foeScale(lv), hp = Math.round(RPG.foeHp(s) * g * sc); return { q: p, n: p.n, hp, max: hp, dmg: RPG.foeDmg(s) * g * sc, type: mode ? 3 + mode.stat : foeType(p), s, lv, next: 1300 + j * Math.round(RPG.fire / all.length) }; });
    const lane = host.d.createElement('div');
    lane.className = 'lane';
    lane.appendChild(Object.assign(host.d.createElement('i'), { className: 'mark' }));
    fight = { q, host, mode: mode || null, spells: mode ? [] : spellsOf(v), side: [me, ...partyNow(q).filter((a) => !all.some((p) => String(p.n).trim().toLowerCase() === a.n.toLowerCase()))], foes, target: 0, rounds: 0, log: '', over: false, el: box,
      lane, shots: [], clock: 0, prev: 0, atkReady: 0, defReady: 0, shieldUntil: 0, blocked: 0, taken: 0, fierce: 0, flash: { hero: false, foe: null }, ui: null };
    host.parent.appendChild(box);
    if (!mode && fightMode() === 'turns') { turnStart(fight, v); drawFight(); return; }
    if (diceOn()) { // 🎲 one roll instead of the timed fight
      const f = fight;
      f.spells = [];
      if (mode) {
        f.dice = { k: STATS[mode.stat].k, dc: RPG.dice.task(mode.d), bonus: diceBonus(v, STATS[mode.stat].k, mode.extra || []) };
      } else {
        const m = typeMult(v.type, foes[0].type);
        f.dice = { k: heroStat(v), dc: RPG.dice.fight(Math.max(...foes.map((e) => e.s))) + RPG.dice.crowd * (foes.length - 1),
          bonus: diceBonus(v, heroStat(v), [['🗡 ' + gearName('weapon', v.w, v), v.w], [TYPES[v.type][1] + ' ' + (m > 1 ? 'strong' : 'weak'), m > 1 ? RPG.dice.edge : m < 1 ? -RPG.dice.edge : 0]]) };
        me.hp = v.hp; me.max = heroHp(v);
        f.side = [me];
      }
      drawFight();
      return;
    }
    drawFight();
    { const f = fight; (host.d.defaultView || window).requestAnimationFrame((t) => fightTick(f, t)); }
  }
  // 🎲 The roll
  function diceRoll() {
    const f = fight;
    if (!f || f.over || !f.dice) return;
    const r = 1 + Math.floor(Math.random() * 20);
    const b = f.dice.bonus.total, dc = f.dice.dc, total = r + b;
    const won = r === 20 || (r !== 1 && total >= dc);
    const margin = total - dc;
    f.dice.roll = r;
    f.log = '🎲 ' + r + (b >= 0 ? ' + ' + b : ' − ' + -b) + ' = ' + total + ' against ' + dc + (r === 20 ? ' – a natural 20!' : r === 1 ? ' – a natural 1!' : '');
    const me = f.side[0];
    if (f.mode) me.hp = Math.round(me.max * (won ? (margin >= 5 ? 1 : margin >= 2 ? 0.5 : 0.2) : 1));
    else { // ❤️ what the fight costs, kept after it
      const base = f.foes.reduce((a, e) => a + e.dmg, 0);
      const loss = Math.round(base * (won ? (r === 20 ? 0 : margin >= 5 ? 0.4 : 1) : 2));
      const v = rpgGet();
      const hp = Math.max(1, v.hp - loss);
      rpgSet({ ...v, hp });
      f.hpLoss = v.hp - hp; me.hp = hp;
    }
    for (const e of f.foes) e.hp = won ? 0 : Math.round(e.max * Math.max(0.1, Math.min(0.9, -margin / 12)));
    fightEnd(won);
  }
  // 💀 What a loss costs: the AI picks the one that fits the story (script 3.46+); else a wound. Each: { text, pay(name) → message }
  function setbackOptions(f) {
    const v = rpgGet();
    const k = f.mode ? STATS[f.mode.stat].k : heroStat(v);
    const st = statOf(k);
    const out = [];
    const amt = Math.max(2, Math.round(v.money * RPG.rob));
    const money = (why) => ({ text: why + ': loses ' + amt + ' gold', pay: () => { const w = rpgGet(); rpgSet({ ...w, money: Math.max(0, w.money - amt) }); return '💰 −' + amt; } });
    if (!f.mode) {
      if (v.money >= 4) out.push(money('robbed, or made to pay'));
      const l = invGet();
      if (l.length) { const it = l[Math.floor(Math.random() * l.length)]; out.push({ text: 'loses the ' + it.n + ' (taken, dropped or broken)', pay: () => (invLose(it.n) ? invIcon(it) + ' the ' + it.n + ' is gone' : '') }); }
    }
    out.push({ wound: 1, text: 'hurt: an injury that weakens ' + (k === 'cha' ? 'nerve and composure' : st.n.toLowerCase()) + ' until rested',
      pay: (name) => {
        const w = rpgGet();
        const n = String(name || '').replace(/[^\p{L}' -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || WOUND_NAMES[k];
        const nm = n.charAt(0).toUpperCase() + n.slice(1);
        if (woundsOn(w, k) < 2) rpgSet({ ...w, cond: w.cond.concat([{ k, n: nm }]) });
        return '🩹 ' + nm + ' (−' + RPG.dice.wound + ' ' + st.icon + ' until you rest)';
      } });
    if (f.mode && v.money >= 4) out.push(money('it costs money (a fine, a bribe, damage to pay for)'));
    out.push({ text: f.mode ? 'it makes things worse: someone is alerted or angered, or a way is closed' : 'captured, chased off or humiliated – things get worse', pay: () => '📖 things got worse' });
    return out;
  }
  function payCost(f, pick, name) { // once per lost roll
    if (!(f.dice || f.turn) || f.won || f.paid || f.fled) return '';
    f.paid = true;
    const opts = f.costs || setbackOptions(f);
    const o = opts[(pick | 0) - 1] || opts.find((x) => x.wound);
    const m = o.pay(name);
    return m ? ' 💀 ' + m + '.' : '';
  }
  // A group that is not on the map: n enemies of one kind, each with a name of their own.
  function fightGang(job, n, extra) {
    const taken = mapNamesTaken();
    const out = [];
    for (let k = 0; k < n; k++) {
      const p = mapNewPerson('grass', 'town', taken) || { n: job.charAt(0).toUpperCase() + job.slice(1) + ' ' + (k + 1) };
      taken.add(String(p.n).toLowerCase());
      out.push({ ...extra, n: p.n, g: p.g, job, lore: false, gang: 1 });
    }
    return out;
  }
  function fightKey(e) { // 1 attacks, 2 or Space defends, Q W E R cast, T aims, Enter continues; true when the key was the fight's
    if (!fight) return false;
    if (!fight.over && fight.turn) { const i = '1234567'.indexOf(e.key); if (i === 0) { turnAct('attack'); return true; } if (i === 1) { turnAct('guard'); return true; } if (i >= 2 && fight.turn.skills[i - 2]) { turnAct('skill', fight.turn.skills[i - 2]); return true; } return false; }
    if (!fight.over && fight.dice) { if (e.key === '1' || e.key === 'Enter') { diceRoll(); return true; } return false; }
    if (!fight.over && e.key === '1') { fightAttack(); return true; }
    if (!fight.over && (e.key === '2' || e.key === ' ')) { fightDefend(); return true; }
    const sp = !fight.over && fight.spells.find((x) => x.key === String(e.key).toLowerCase());
    if (sp) { fightAttack(sp); return true; }
    if (!fight.over && fight.foes.length > 1 && String(e.key).toLowerCase() === 't') { fightNextTarget(); return true; }
    if (fight.over && e.key === 'Enter') { fightTell(); return true; }
    return false;
  }
  // ⚔️ In the scene view: choose who to fight – someone in the scene, or a name from the story – and train.
  function openFightPicker() {
    if (!lb || lb.mini) return;
    const d = lb.doc;
    const old = lb.center.querySelector('.nai-il-fightpick');
    if (old) { old.remove(); return; }
    closeFight();
    const tell = (m) => { const mg = lb && lb.tools.querySelector('.nai-il-tool-msg'); if (mg) mg.textContent = m; };
    const host = { d, parent: lb.center, say: tell, done: (f, msg) => tell(msg), closed: () => {} };
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-fightpick';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress']) box.addEventListener(ev, (e) => e.stopPropagation());
    const paint = () => {
      box.textContent = '';
      const v = rpgGet();
      const h = d.createElement('b');
      h.textContent = '⚔️ Fight – or 🎯 try something';
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = 'You: ' + levelLine(v) + '  ·  ' + STATS.map((x) => x.icon + ' ' + v[x.k]).join(' ') + ' (' + heroHp(v) + ' HP, damage ' + heroDmg(v) + ', ' + heroMana(v) + ' mana)  ·  💰 ' + v.money + '.  ⚔️ Melee beats 🏹 Ranged, 🏹 beats ✨ Magic, ✨ beats ⚔️: strong deals double, weak half.';
      const who = d.createElement('div');
      who.className = 'row';
      const cd = readCastData() || lb.castData || {};
      const hero = String(cd.hero || '').trim().toLowerCase();
      const seen = new Set();
      for (const c of cd.c || []) {
        const n = String((c && c.n) || '').trim();
        if (!n || n.toLowerCase() === hero || seen.has(n.toLowerCase())) continue;
        seen.add(n.toLowerCase());
        const q = { n, lore: !!c.lb };
        const b = fightBtn(d, n + ' (' + foeLine(q).short + ')', 'Fight ' + n + ': ' + foeLine(q).long + '. Win: +' + RPG.reward(foeStr(q)) + ' money', () => { box.remove(); startFight(q, host); });
        b.className = 'rps';
        who.appendChild(b);
      }
      const open = questsOpen().filter((q) => !questIsErrand(q));
      for (const quest of open) { // 📜 the enemies of your quests
        const b = fightBtn(d, '📜 A ' + quest.enemy + ' (💪 ' + quest.str + ' · ' + TYPES[fighterType('', quest.enemy)][1] + ') · ' + quest.left + ' left', quest.title + ' – beat them all for +' + QUEST.bonus(quest) + ' money', () => {
          const p = mapNewPerson('grass', 'town', mapNamesTaken()) || { n: 'A ' + quest.enemy };
          box.remove();
          startFight({ n: p.n, job: quest.enemy, foe: quest.id, s: quest.str, lore: false }, host);
        });
        b.className = 'rps';
        who.appendChild(b);
        for (let n = 2; n <= Math.min(quest.left, RPG.gang.length); n++) { // 👥 several of them at once
          who.appendChild(fightBtn(d, '👥 ×' + n, 'Fight ' + n + ' ' + questPlural({ count: 2, enemy: quest.enemy }) + ' at once: each has ' + Math.round(RPG.gang[n - 1] * 100) + '% of their HP and damage, they all hit every round – and the win pays ×' + RPG.gangPay[n - 1], () => {
            const g = fightGang(quest.enemy, n, { foe: quest.id, s: quest.str });
            for (const e of g) delete e.gang;
            box.remove();
            startFight(g[0], host, g.slice(1));
          }));
        }
      }
      const other = d.createElement('div');
      other.className = 'row';
      const inp = d.createElement('input');
      inp.type = 'text';
      inp.placeholder = seen.size ? 'Someone else: a name – or a group, e.g. 2 bandits' : 'Who? A name from the story – or a group, e.g. 2 bandits';
      inp.maxLength = 50;
      const goOther = () => {
        const n = inp.value.replace(/\s+/g, ' ').trim();
        if (n.length < 2) { inp.focus(); return; }
        box.remove();
        const m = /^(\d+|two|three)\s+(.{2,})$/i.exec(n); // 👥 "2 bandits": a group
        const cnt = m ? Math.min(RPG.gang.length, { two: 2, three: 3 }[m[1].toLowerCase()] || parseInt(m[1], 10)) : 1;
        if (cnt < 2) { startFight({ n: m ? m[2] : n, lore: false }, host); return; }
        let job = m[2].toLowerCase().replace(/^(the|some)\s+/, '');
        if (/[^s]s$/.test(job) && !/(ss|us)$/.test(job)) job = job.replace(/ies$/, 'y').replace(/ves$/, 'f').replace(/(ch|sh|x)es$/, '$1').replace(/s$/, '');
        const g = fightGang(job, cnt, { s: foeStr({ n: job }) });
        startFight(g[0], host, g.slice(1));
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goOther(); } });
      other.append(inp, fightBtn(d, '⚔️ Fight', 'Fight the one you named', goOther));
      const foot = d.createElement('div');
      foot.className = 'row';
      const tr = fightBtn(d, '📊 Stats', 'Strength, Intelligence, Charisma and Dexterity: their experience, and training for money', () => { box.remove(); openStatsCard({ d, parent: lb.center, say: tell }); });
      // 🎯 try something that is not a fight
      const tryRow = d.createElement('div');
      tryRow.className = 'row try';
      const tin = d.createElement('input');
      tin.type = 'text';
      tin.placeholder = '🎯 Try something, e.g. persuade Tom to let you into the prison';
      tin.maxLength = 120;
      let chosen = -1, byHand = false;
      const sb = STATS.map((x, i) => { const b = fightBtn(d, x.icon, x.n + ' ' + v[x.k] + ': ' + x.does, () => { chosen = i; byHand = true; mark(); }); b.className = 'stat'; return b; });
      const mark = () => sb.forEach((b, i) => b.classList.toggle('on', i === chosen));
      tin.addEventListener('input', () => { if (!byHand) { chosen = statGuess(tin.value); mark(); } });
      const goTry = () => {
        if (tryClean(tin.value).length < 3) { tin.focus(); return; }
        if (chosen < 0) { tell('🎯 Choose the stat it takes: 💪 Strength, 🧠 Intelligence, 💬 Charisma or 🤸 Dexterity.'); return; }
        box.remove();
        startTry(tin.value, chosen, host);
      };
      tin.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goTry(); } });
      tryRow.append(tin, ...sb, fightBtn(d, '🎯 Try', 'Play it out: the stat you chose against the difficulty. Winning gives that stat experience, and the story tells how it went', goTry),
        fightBtn(d, '🎲 Ideas', 'Not sure what to do? The AI reads the scene and offers three things you could try (one short AI call)', () => { box.remove(); openIdeas(host); }));
      foot.append(fightBtn(d, '👜 Inventory', 'What you carry – things from the story and from shops; ✨ use one and the story goes on with it', () => { box.remove(); openInvCard({ d, parent: lb.center, say: tell }); }),
        fightBtn(d, '🎒 Gear', 'Your weapon and armor – buy better ones', () => { box.remove(); openGearCard({ d, parent: lb.center, say: tell }); }),
        fightBtn(d, '💾 Save', 'Save this story\'s maps, stats, inventory and quests into the story, for your other devices', () => { box.remove(); gameSaveNow(tell); }),
        fightBtn(d, '📂 Load', 'Load the game saved in this story', () => { box.remove(); gameLoadNow({ d, parent: lb.center, say: tell }); }), fightBtn(d, classLabel(v), classTip(v), () => { box.remove(); openClassCard({ d, parent: lb.center, say: tell }); }), tr, fightBtn(d, '📜 Look for a quest', 'Ask the AI whether the latest story text gives you enemies to defeat', () => { tell('📜 Reading the latest text for a quest…'); questScan(questLatestText(), true); }),
        fightBtn(d, 'Close', '', () => box.remove()));
      box.append(h, st);
      const errands = questsOpen().filter(questIsErrand); // 💬 📦 the people your quests send you to
      if (errands.length) {
        const er = d.createElement('div');
        er.className = 'row';
        for (const quest of errands) {
          er.appendChild(fightBtn(d, (quest.kind === 'deliver' ? '📦 ' : '💬 ') + quest.title, 'Go to ' + quest.who + ' now: sends the turn and finishes the quest (+' + ERRAND[quest.kind].money + ' money, +' + ERRAND[quest.kind].exp + ' exp)', () => {
            const story = vnInputMode() === 'storyteller';
            let text = quest.kind === 'deliver' ? 'find ' + quest.who + ' and give them ' + (quest.item || 'what you were asked to bring') : 'find ' + quest.who + ' and talk to them';
            if (story) text = 'You ' + text + '.';
            const ctl = findTurnControls(liveViewer());
            if (!sendTurn(liveViewer(), text, story && ctl && ctl.buttons.write ? 'write' : 'do')) { tell('Can\'t find the ✍️ Your turn box – keep the script\'s 🎨 Illustration panel open.'); return; }
            const got = questDeliver(quest.id);
            box.remove();
            if (got) tell('📜 Quest done: ' + got.quest.title + '! +' + got.money + ' 💰, +' + got.exp + ' exp' + (got.lvlUp ? ' – ⬆ Level ' + got.lvlUp + '!' : '') + '.');
          }));
        }
        box.append(er);
      }
      if (seen.size || open.length) box.append(who);
      box.append(other, tryRow, foot);
    };
    paint();
    lb.center.appendChild(box);
  }

  let mapUi = null;
  // 🖥 One screen: the map opens inside the illustrator instead of in a window of its own. After you act on the map the
  // illustrator (picture + story text) is shown, and its 🗺 Map button (or the M key) brings the map back.
  const mapOneScreen = () => GM_getValue('mapOne', false) === true;
  let mapHello = ''; // a line for the map to say when it opens next
  function tellViewer(msg) {
    if (!msg || !lb) return;
    if (lb.mini) miniSay(msg, 3500);
    else { const mg = lb.tools.querySelector('.nai-il-tool-msg'); if (mg) mg.textContent = msg; }
  }
  function showIllustrator(msg) {
    if (!lb) { const v = liveViewer(); openLightbox(null, v ? v.dataset.current : null, null, v); } // the picture bar, when it is on, counts as the illustrator
    tellViewer(msg);
  }
  // 📖 NovelAI's own Lorebook window, opened from the map: the renderer presses NovelAI's "Lorebook" button on the page and
  // steps aside (the map and the viewer lie over the page); a "Back to the map" button brings them back.
  function naiLorebookButton() {
    const mine = (el) => !!el.closest('[class*="nai-il-"]');
    const seen = (el) => !!(el.offsetParent || el.getClientRects().length);
    let best = null, bestSize = Infinity;
    for (const el of document.querySelectorAll('button, [role="button"], a, div, span')) {
      if (mine(el) || !seen(el)) continue;
      const label = String(el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      const text = String(el.textContent || '').trim();
      if (!/^lorebook$/i.test(text) && !/^(open )?lorebook$/i.test(label)) continue;
      const size = el.querySelectorAll('*').length; // the innermost match is the button itself
      if (size < bestSize) { best = el; bestSize = size; }
    }
    return best ? best.closest('button, [role="button"], a') || best : null;
  }
  let loreBack = null;
  function openNaiLorebook() {
    const b = naiLorebookButton();
    if (!b) return false;
    const hadMap = !!mapUi && !mapUi.win;
    const inPage = !!lb && !lb.win && !lb.mini;
    if (hadMap) closeMap();
    if (inPage) lb.el.style.display = 'none';
    b.click();
    if (loreBack) loreBack.remove();
    if (hadMap || inPage) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'nai-il-savebar nai-il-loreback';
      back.textContent = hadMap ? '🗺 Back to the map' : '🖼 Back to the picture';
      back.title = 'Close the Lorebook first if you like – this brings the ' + (hadMap ? 'map' : 'viewer') + ' back';
      back.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        back.remove(); loreBack = null;
        if (lb && inPage) lb.el.style.display = '';
        if (hadMap && !mapUi) openMap();
      });
      document.body.appendChild(back);
      loreBack = back;
    }
    return true;
  }
  function closeMap() {
    if (!mapUi) return;
    const ui = mapUi;
    mapUi = null;
    clearInterval(ui.watch);
    try { ui.el.remove(); ui.doc.removeEventListener('keydown', ui.onKey, true); if (ui.stop) ui.stop(); } catch (e) { /* its window is gone */ }
    if (ui.win) { try { if (!ui.win.closed) ui.win.close(); } catch (e) { /* already gone */ } }
    updateMapButton();
  }
  // 🗺 A round button at the bottom right of the page opens the map. Drag it if it is in the way; its place is remembered.
  let mapBtn = null;
  function updateMapButton() {
    const story = !!document.querySelector('.ProseMirror');
    if (!story) { if (mapBtn) { mapBtn.remove(); mapBtn = null; } return; }
    if (!mapBtn || !mapBtn.isConnected) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nai-il-mapbtn';
      b.textContent = '🗺';
      b.title = 'Map of the story – click a place to go there (drag this button to move it)';
      const place = () => {
        const p = Object.assign({ r: 14, b: 130 }, GM_getValue('mapBtnPos', {}) || {});
        b.style.right = Math.max(4, Math.min(window.innerWidth - 50, p.r)) + 'px';
        b.style.bottom = Math.max(4, Math.min(window.innerHeight - 50, p.b)) + 'px';
      };
      place();
      window.addEventListener('resize', place);
      let from = null;
      let moved = false;
      for (const ev of ['keydown', 'keyup', 'keypress']) b.addEventListener(ev, (e) => e.stopPropagation());
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        const r = b.getBoundingClientRect();
        from = { x: e.clientX, y: e.clientY, r: window.innerWidth - r.right, b: window.innerHeight - r.bottom };
        moved = false;
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
      });
      b.addEventListener('pointermove', (e) => {
        if (!from) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 7) return;
        moved = true;
        b.style.right = Math.max(4, Math.min(window.innerWidth - 50, from.r - dx)) + 'px';
        b.style.bottom = Math.max(4, Math.min(window.innerHeight - 50, from.b - dy)) + 'px';
      });
      const end = () => {
        if (!from) return;
        from = null;
        if (moved) GM_setValue('mapBtnPos', { r: parseFloat(b.style.right) || 14, b: parseFloat(b.style.bottom) || 130 });
      };
      b.addEventListener('pointerup', end);
      b.addEventListener('pointercancel', end);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (moved) { moved = false; return; } openMap(); });
      document.body.appendChild(b);
      mapBtn = b;
    }
    mapBtn.classList.toggle('on', !!mapUi);
  }
  setInterval(updateMapButton, 2000);
  // 📖 New chapter (Story Illustrator 3.50+): the script asks, through its panel, for the game to be saved into the story
  // before it packs the chapter up ("chs"); in the new chapter ("chap") the saved game is taken over by itself – as a copy
  // with maps of its own, so playing on in the new chapter never changes the old one.
  const chapter = { saving: '', loading: '' };
  function chapterSay(msg) { tellViewer(msg); if (mapUi && mapUi.say) mapUi.say(msg); }
  function chapterCopy(b0) {
    let b = b0;
    const fresh = {};
    (b.maps || []).forEach((r, i) => { if (r && r.id) fresh[r.id] = 'm' + Date.now().toString(36) + 'c' + i; });
    const maps = (b.maps || []).filter((r) => r && r.id).map((r) => {
      const c = JSON.parse(JSON.stringify(r));
      c.id = fresh[r.id];
      c.parent = r.parent && fresh[r.parent] ? fresh[r.parent] : '';
      for (const t of c.tiles || []) { if (t.sub && fresh[t.sub]) t.sub = fresh[t.sub]; else delete t.sub; }
      return c;
    });
    const own = {};
    const bizAt = (z) => (z && z.at && fresh[z.at.map] ? { ...z, at: { ...z.at, map: fresh[z.at.map] }, seen: [] } : z ? { ...z, seen: [] } : z);
    for (const id of Object.keys(b.own || {})) if (fresh[id]) own[fresh[id]] = { ...b.own[id], biz: bizAt(b.own[id] && b.own[id].biz) };
    if (b.biz) b = { ...b, biz: bizAt(b.biz) };
    return { ...b, maps, own, cur: fresh[b.cur] || (maps.find((r) => !r.parent) || {}).id || '', at: Date.now() };
  }
  function chapterWatch() {
    const cd = readCastData();
    if (!cd) return;
    // ① the old chapter: save now
    if (cd.chs && cd.chs !== chapter.saving && GM_getValue('chSaved', '') !== cd.chs) {
      chapter.saving = cd.chs;
      const n = cd.chs;
      gameSaveNow(chapterSay, (err) => { GM_setValue('chSaved', n); sendCastRequest({ chaptersaved: { n, err: err || '' } }); });
    }
    // ② the new chapter: take the game over, once, while this story has no maps of its own
    const k = storyKey() || '';
    if (cd.chap && k && storyKeySolid && chapter.loading !== k && !GM_getValue('chapLoaded:' + k, false)) {
      if (mapMine(mapStore()).length) { GM_setValue('chapLoaded:' + k, true); return; }
      chapter.loading = k;
      gameRead((b, err) => {
        if (err) { chapter.loading = ''; return; } // the script is not reachable yet: try again later
        if ((storyKey() || '') !== k) { chapter.loading = ''; return; }
        GM_setValue('chapLoaded:' + k, true);
        if (!b) return;
        gameApply(chapterCopy(b));
        const roots = (b.maps || []).filter((r) => !r.parent).length;
        chapterSay('📖 Chapter ' + (cd.chap.n || '') + ': ' + roots + ' map(s), level ' + ((b.rpg && b.rpg.lvl) || 1) + ', 💰 ' + ((b.rpg && b.rpg.money) || 0) + ', ' +
          (b.inv || []).length + ' thing(s) in the bag and the open quests carried over from the last chapter.');
      });
    }
  }
  setInterval(() => { try { chapterWatch(); } catch (e) { /* next time */ } }, 3000);
  window.addEventListener('beforeunload', () => { if (mapUi && mapUi.win) { try { mapUi.win.close(); } catch (e) { /* ignore */ } } });
  // ✍️ A turn told by the AI: with script 3.34+ the script reads the end of the story and writes what you do ("go to the
  // Casino") as one or two sentences of story that grow out of what was just happening, then continues. If the script is
  // older, or the AI gives nothing usable, the plain turn is sent as before. ev = { event, about }. True when it was handed over.
  function sendLively(plain, kind, ev) {
    if (!ev || !ev.event || !scriptAtLeast(3, 34) || !findTurnControls(liveViewer())) return sendTurn(liveViewer(), plain, kind);
    const hint = takeHint(); // 💡 the hint rides along
    const id = 't' + Date.now().toString(36);
    const back = () => { if (hint) GM_setValue('sceneHint', hint); sendTurn(liveViewer(), plain, kind); };
    if (!sendCastRequest({ fightline: { id, event: String(ev.event).slice(0, 160), about: String(ev.about || '').slice(0, 200), hint } })) { if (hint) GM_setValue('sceneHint', hint); return sendTurn(liveViewer(), plain, kind); }
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (!(ans && ans.ok)) back();
    }, 500);
    return true;
  }
  // Sends the move to the story; returns a message for the user.
  function travelTo(tile) {
    const story = vnInputMode() === 'storyteller';
    const meta = mapMeta();
    const verb = MAP_LEVELS[meta.level].verb;
    const own = mapSay(tile.n, tile.msg); // your own words for this place are sent as they are
    const text = own || (story ? 'You ' + verb + tile.n + '.' : verb + tile.n);
    const ctl = findTurnControls(liveViewer());
    const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
    if (!(own ? sendTurn(liveViewer(), text, kind) : sendLively(text, kind, { event: verb + tile.n + (meta.level === 'inside' && meta.name ? ' (a part of ' + meta.name + ')' : ''), about: tile.d || '' }))) return 'Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.';
    const m = getMap();
    m.here = tile.id;
    setMap(m);
    if (tile.sub && mapStore().list.some((x) => x.id === tile.sub)) mapZoomIn(tile.id); // you are inside it now
    return '';
  }
  function openMap() {
    if (mapUi) {
      if (mapUi.win && !mapUi.win.closed) { try { mapUi.win.focus(); } catch (e) { /* ignore */ } return; }
      closeMap();
      return;
    }
    // On a computer the map gets its own window, to keep beside the story. Phones, the visual-novel window and
    // 🖥 One screen show it in place.
    let win = null;
    const inVnWindow = !!(lb && lb.win && !lb.win.closed);
    const flips = mapOneScreen(); // one screen: after you act, the illustrator takes the map's place
    if (!inVnWindow && !flips && window.innerWidth >= 760) {
      try { win = window.open('', 'nai-il-map', 'popup=yes,width=1360,height=820'); } catch (e) { win = null; }
      if (win) {
        const wd = win.document;
        wd.open();
        wd.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Map – NovelAI · renderer ' + RENDERER_VERSION + '</title></head><body style="margin:0;background:#0b0d14;overflow:hidden"></body></html>');
        wd.close();
        const st = wd.createElement('style');
        st.textContent = css.textContent;
        wd.head.appendChild(st);
        ensureCss(st);
      }
    }
    const d = win ? win.document : inVnWindow ? lb.win.document : document;
    const el = d.createElement('div');
    el.className = 'nai-il-map' + (win ? ' nai-il-map-win' : '') + (flips ? ' nai-il-map-one' : '');
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress']) el.addEventListener(ev, (e) => e.stopPropagation());
    const head = d.createElement('div');
    head.className = 'nai-il-map-head';
    const title = d.createElement('b'); // where you are: 🌍 Region › 🏘 Town › 🏠 House
    title.style.cssText = 'display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center';
    const fName = d.createElement('input');
    fName.type = 'text';
    fName.placeholder = 'New place, e.g. Selka\'s house';
    fName.style.flex = '1 1 110px';
    const fDesc = d.createElement('input');
    fDesc.type = 'text';
    fDesc.placeholder = 'Short description (optional) → makes or updates its 📚 Lorebook entry';
    fDesc.title = 'With a description, the place is also sent to the Lorebook: the Lorebook Builder writes the entry from it, or updates the entry the place already has';
    fDesc.style.flex = '2 1 150px';
    const mk = (text, tip, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; b.title = tip; b.addEventListener('click', fn); return b; };
    const hint = d.createElement('div');
    hint.className = 'nai-il-map-hint';
    const board = d.createElement('div');
    board.className = 'nai-il-map-board';
    const cv = d.createElement('canvas');
    cv.className = 'nai-il-map-cv';
    // second row: the whole town from one description, and how the map is drawn
    const head2 = d.createElement('div');
    head2.className = 'nai-il-map-head';
    const fTown = d.createElement('input');
    fTown.type = 'text';
    fTown.placeholder = 'Describe the whole town, e.g. a small town with a plaza in the middle, a market to the west, a training yard in the south…';
    fTown.title = 'The AI makes the places from this description and puts them where it says. It is also what NovelAI paints for the picture look';
    fTown.style.flex = '3 1 260px';
    fTown.value = mapMeta().desc;
    const look = d.createElement('select');
    look.title = 'How the map is drawn';
    look.style.cssText = 'font:13px sans-serif;padding:7px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0e111b;color:#fff;max-width:190px';
    const preset = d.createElement('select');
    preset.title = 'Preset: the ground, the roads, the plants and how the buildings look';
    preset.style.cssText = look.style.cssText;
    const usePreset = () => {
      const meta = mapMeta();
      const th = mapThemeOf(meta.theme);
      preset.textContent = '';
      { const o = d.createElement('option'); o.value = 'auto'; o.textContent = meta.auto ? '✨ AI picks: ' + th.name.replace(/^\S+\s/, '') : '✨ Let the AI pick'; preset.appendChild(o); }
      for (const k of Object.keys(MAP_THEMES)) if (MAP_THEMES[k].level === meta.level) { const o = d.createElement('option'); o.value = k; o.textContent = MAP_THEMES[k].name; preset.appendChild(o); }
      preset.value = meta.auto ? 'auto' : meta.theme;
      preset.title = meta.auto ? 'The AI reads your description and picks the ground, roads, plants and buildings that fit it (press ✨ Build). Choose a look here to fix it yourself'
        : 'You fixed this look. Choose "✨ Let the AI pick" to have the AI choose it from your description';
      fTown.placeholder = 'Describe the whole ' + (meta.level === 'region' ? 'region' : meta.level === 'inside' ? 'building' : 'place') + ', e.g. ' + th.eg + '…';
      fName.placeholder = meta.level === 'region' ? 'New place, e.g. Riverwood' : meta.level === 'inside' ? 'New room, e.g. Kitchen' : 'New place, e.g. Selka\'s house';
      bTown.textContent = meta.level === 'region' ? '✨ Build region' : meta.level === 'inside' ? '✨ Build rooms' : '✨ Build town';
      fDesc.placeholder = meta.level === 'inside' ? 'Short description (optional) – how the room looks' : 'Short description (optional) → makes or updates its 📚 Lorebook entry';
    };
    preset.addEventListener('change', () => {
      const m0 = mapMeta();
      if (preset.value === 'auto') { // ✨ the AI decides: a quick guess from the words now, the AI's own choice with the next ✨ Build
        const guess = mapThemeGuess(fTown.value || m0.desc, m0.level);
        setMapMeta(guess ? { themeAuto: true, theme: guess } : { themeAuto: true });
        draw();
        if (fTown.value.trim()) buildTown();
        else say('✨ The AI will pick the look. Describe the place in the box (e.g. "a hidden ninja village in the mountains") and press ✨ Build.');
        return;
      }
      setMapMeta({ theme: preset.value, themeAuto: false, look: m0.look === 'squares' ? 'tiles' : m0.look });
      say(mapThemeOf(preset.value).name + ': same places, new look. ' + (getMap().tiles.length ? '' : 'Describe the place in the box and press ✨ Build town.'));
      draw();
    });
    const editor = d.createElement('div');
    editor.className = 'nai-il-map-edit';
    editor.style.display = 'none';
    let editing = false;
    let selected = '';
    const HINT_GO = 'Click a place or a person – or walk with the arrow keys and press E next to them · the 🌀 portal at the bottom leads out to the map around this one · drag things to move them' +
      (flips ? ' · 🖥 after you act, the picture and the story are shown – 🗺 Map there (or the M key) brings you back' : '');
    const HINT_EDIT = 'Editing: click a place to change or delete it · drag to move it';
    const say = (t) => { hint.textContent = t; hint.classList.toggle('warn', /^(⚠️|Can't|The NovelAI script|Your NovelAI script)/.test(String(t))); };
    // 📍 Tells the NovelAI script which place of the map you are at now: it remembers each place's background and reuses it
    // (fewer AI tokens). Older scripts do not know this request, so it is only sent to 3.24 and newer.
    const tellPlace = (name, desc) => {
      const cd = readCastData() || (lb && lb.castData) || null;
      const v = cd && cd.sv ? String(cd.sv).split('.').map(Number) : [0, 0];
      if (!(v[0] > 3 || (v[0] === 3 && v[1] >= 24)) || !name || /^(map \d+|town|region)$/i.test(String(name).trim())) return;
      view0.setTimeout(() => { if ((!mapUi || mapUi.el === el) && !busyAsking) sendCastRequest({ place: { name: String(name).slice(0, 70), d: String(desc || '').slice(0, 160) } }); }, 900); // after the turn itself went out (the map may have closed by then)
    };
    // After a turn was handed to NovelAI: if the story has not moved a few seconds later, say so instead of leaving you guessing.
    let reactCheck = 0;
    const expectReaction = () => {
      const before = storyText();
      const mine = ++reactCheck;
      view0.setTimeout(() => {
        const gone = !mapUi; // 🖥 one screen: the illustrator is shown now
        if (mine !== reactCheck || (gone ? !flips : mapUi.el !== el)) return;
        storyDirty = true;
        if (storyText() !== before || liveText) return;
        const warn = '⚠️ NovelAI did not react to that. Look at the NovelAI tab: the story must be open there, the script\'s 🎨 Illustration panel loaded, and no other generation running.';
        if (gone) tellViewer(warn); else say(warn);
      }, 9000);
    };
    // What follows a turn sent from the map: the map stays (own window, or the story beside it), or it makes way –
    // for the illustrator in 🖥 one screen, for the page otherwise.
    const afterAct = (msg) => {
      const open = !!mapUi && mapUi.el === el;
      if (open && !flips && (mapUi.win || storyOn)) { say(msg); draw(); return; }
      if (open) closeMap();
      if (flips) showIllustrator(msg); else tellViewer(msg);
    };
    const save = (m) => { setMap(m); draw(); };
    const view0 = win || (inVnWindow ? lb.win : window);

    // 🎨 the town picture under the places
    let paintQueued = false;
    let shown = [];
    const paint = () => {
      paintQueued = false;
      const meta = mapMeta();
      board.classList.toggle('look-tiles', meta.look === 'tiles');
      board.classList.toggle('look-picture', meta.look === 'picture');
      if (meta.look !== 'picture') board.style.backgroundImage = '';
      if (meta.look !== 'tiles') return;
      const bw = board.clientWidth, bh = board.clientHeight;
      if (!bw || !bh) return;
      const W = MAP_LW, H = Math.max(120, Math.round((MAP_LW * bh) / bw));
      mapPaintTown(cv, W, H, shown.map((t) => { const side = MAP_SIZES[t.s] || MAP_SIZES.m; return Object.assign({}, t, { px: (t.x / 100) * W, py: (t.y / 100) * H, ps: (side / 100) * W }); }), meta.id, meta.theme);
    };
    const queuePaint = () => { if (!paintQueued) { paintQueued = true; view0.requestAnimationFrame(paint); } };
    try { new view0.ResizeObserver(queuePaint).observe(board); } catch (e) { view0.addEventListener('resize', queuePaint); }
    const showPicture = async () => {
      const meta = mapMeta();
      if (meta.look !== 'picture' || !meta.bg) return;
      const url = await urlFor(meta.bg);
      if (url && mapUi && mapMeta().bg === meta.bg) board.style.backgroundImage = 'url("' + url + '")';
    };
    const fillLook = () => {
      const meta = mapMeta();
      look.textContent = '';
      const opt = (v, t) => { const o = d.createElement('option'); o.value = v; o.textContent = t; look.appendChild(o); };
      opt('tiles', '🏘 Look: drawn town');
      opt('squares', '⬜ Look: plain squares');
      if (meta.bg) opt('picture', '🖼 Look: painted picture');
      opt('+paint', meta.bg ? '🖌 Paint a new picture (NovelAI)…' : '🖌 Paint a picture with NovelAI…');
      look.value = meta.look === 'picture' && !meta.bg ? 'tiles' : meta.look;
    };
    // 🖌 NovelAI paints one top-view picture of the town; the places lie over it
    let painting = false;
    const paintPicture = async () => {
      if (painting) return;
      let desc = fTown.value.trim();
      if (!desc) desc = String(view0.prompt('Describe the town for the picture:', getMap().tiles.map((t) => t.n).join(', ')) || '').trim();
      if (!desc) { say('Type a description of the town first.'); return; }
      fTown.value = desc;
      setMapMeta({ desc });
      painting = true;
      say('🖌 NovelAI is painting the map… (about half a minute)');
      try {
        const buf = await callImageApi({
          p: 'top-down view, from above, bird\'s-eye view, rpg game map, 16-bit pixel art, tileset, town map, ' + mapThemeOf(mapMeta().theme).paint + ', ' + desc +
            ', scenery, no humans',
          n: 'people, person, 1girl, 1boy, text, watermark, signature, isometric, perspective, horizon, sky, side view, blurry, lowres, worst quality, jpeg artifacts',
          w: 1216, h: 832, st: 28, sc: 6,
        });
        const blob = await firstFileFromZip(buf);
        const id = 'mapbg-' + mapMeta().id + '-' + Date.now().toString(36);
        await dbPut(id, blob);
        const old = mapMeta().bg;
        setMapMeta({ bg: id, look: 'picture' });
        if (old) dbDel(old).catch(() => {});
        say('🖌 Painted. The places lie on top – drag them onto their buildings. The look menu switches back to the drawn town.');
      } catch (e) {
        say('🖌 The picture could not be made: ' + (e && e.message ? e.message : e));
      }
      painting = false;
      if (mapUi) draw();
    };
    look.addEventListener('change', () => {
      const v = look.value;
      if (v === '+paint') { fillLook(); paintPicture(); return; }
      setMapMeta({ look: v });
      say(v === 'tiles' ? 'Drawn town: each place is drawn from its name, kind and description; roads lead to every door.' : v === 'squares' ? 'Plain squares.' : 'Painted picture: drag the places onto their buildings.');
      draw();
    });

    // ✨ the whole town from one description
    const sideOf = (sz) => MAP_SIZES[sz === 'S' || sz === 's' ? 's' : sz === 'L' || sz === 'l' ? 'l' : 'm'];
    const applyPlaces = (list) => {
      const m = getMap();
      const ratio = (board.clientWidth || 4) / (board.clientHeight || 3);
      const taken = m.tiles.map((t) => ({ x: t.x, y: t.y, w: MAP_SIZES[t.s] || MAP_SIZES.m, h: (MAP_SIZES[t.s] || MAP_SIZES.m) * ratio }));
      const free = (x, y, w, h) => !taken.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y);
      let added = 0;
      let auto = 0;
      for (const p of list) {
        const name = String(p[0] || '').trim();
        if (!name || m.tiles.some((t) => t.n.toLowerCase() === name.toLowerCase())) continue;
        const kind = mapKindNames(mapMeta().level)[String(p[1] || '').toLowerCase()] ? String(p[1]).toLowerCase() : '';
        const size = String(p[4] || 'M').toUpperCase().charAt(0);
        const w = sideOf(size), h = w * ratio;
        const low = mapThemeOf(mapMeta().theme).sea ? 16 : 0; // on a beach the bottom strip is water
        const spot = (col, row) => ({ x: Math.max(4, Math.min(96 - w, 6 + ((col - 1) / 4) * (88 - w))), y: Math.max(6, Math.min(92 - low - h, 8 + ((row - 1) / 3) * (82 - low - h))) });
        const col = Number(p[2]) || 0, row = Number(p[3]) || 0;
        let at = null;
        // the wanted spot first, then the free spot nearest to it (half steps count too)
        const order = [];
        for (let r = 1; r <= 4; r += 0.5) for (let c = 1; c <= 5; c += 0.5) order.push([c, r]);
        const wantC = col || 3, wantR = row || 2.5;
        const far = ([c, r]) => (col ? Math.abs(c - wantC) : Math.abs(c - wantC) * 0.2) + (row ? Math.abs(r - wantR) * 1.2 : Math.abs(r - wantR) * 0.2);
        order.sort((a, b) => far(a) - far(b));
        for (const [c, r] of order) { const s2 = spot(c, r); if (free(s2.x, s2.y, w, h)) { at = s2; break; } }
        if (!at) at = spot(1 + (auto % 5), 1 + (Math.floor(auto / 5) % 4));
        auto++;
        const k = m.tiles.length;
        const tile = { id: 't' + Date.now().toString(36) + k, n: name, ic: mapIconFor(name), c: MAP_COLORS[k % MAP_COLORS.length], s: size === 'S' ? 's' : size === 'L' ? 'l' : 'm', msg: '',
          d: String(p[5] || '').trim(), x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
        if (kind) tile.k = kind;
        m.tiles.push(tile);
        taken.push({ x: tile.x, y: tile.y, w, h });
        added++;
      }
      if (added) save(m);
      return added;
    };
    let building = null;
    let busyAsking = false;
    const buildTown = () => {
      const desc = fTown.value.trim();
      if (!desc) { fTown.focus(); say('Describe the place first, e.g. "' + mapThemeOf(mapMeta().theme).eg + '".'); return; }
      if (building) return;
      setMapMeta({ desc });
      const byWords = (why) => {
        const n = applyPlaces(mapPlacesFromWords(desc, mapMeta().level));
        say(n ? '✨ ' + why + ' Made ' + n + ' place' + (n === 1 ? '' : 's') + ' from the words of your description. Drag them to adjust.'
          : why + ' I found no place words (house, market, tavern, forest…) in the description.');
      };
      const id = 'g' + Date.now().toString(36);
      const meta = mapMeta();
      const setting = mapThemeOf(meta.theme).name.replace(/^\S+\s/, '');
      const looks = meta.auto ? mapLookChoices(meta.level) : []; // ✨ the AI also picks the look
      const lead = (meta.auto ? '' : 'Setting: ' + setting + '. ') + (meta.level === 'inside' ? 'This is the inside of ' + meta.name + '. ' : '');
      const pickLook = (aiLook) => { // returns the name of the look now used, when it changed
        const now = mapMeta();
        if (!now.auto) return '';
        const key = aiLook && MAP_THEMES[aiLook] && MAP_THEMES[aiLook].level === now.level ? aiLook : mapThemeGuess(desc, now.level);
        if (!key || key === now.theme) { if (key) setMapMeta({ themeAuto: true, theme: key }); return ''; }
        setMapMeta({ themeAuto: true, theme: key, look: now.look === 'squares' ? 'tiles' : now.look });
        return MAP_THEMES[key].name;
      };
      const names = mapKindNames(meta.level);
      const what = meta.level === 'region' ? 'region: its towns, villages and landmarks' : meta.level === 'inside' ? 'building: its rooms' : 'place: its buildings and spots';
      const kinds = Object.keys(names).map((k) => k + ' = ' + names[k]);
      if (!sendCastRequest({ mapgen: { id, desc: lead + desc, have: getMap().tiles.map((t) => t.n), what, kinds, looks } })) { const picked = pickLook(''); if (picked) draw(); byWords('The NovelAI script is not reachable, so the AI was not used.'); return; }
      say('✨ The AI is laying out the town…');
      let n = 0;
      building = setInterval(() => {
        n++;
        if (!mapUi) { clearInterval(building); building = null; return; }
        const ans = readMapAnswer(id);
        if (!ans && n < 60) { if (n === 12) say('✨ The AI is laying out the town… (if nothing comes, update the NovelAI script to 3.15.0)'); return; }
        clearInterval(building);
        building = null;
        const picked = pickLook(ans && ans.look ? String(ans.look) : '');
        const lookNote = picked ? '🎨 Look chosen from your description: ' + picked + '. ' : '';
        if (ans && Array.isArray(ans.places) && ans.places.length) {
          const made = applyPlaces(ans.places);
          if (picked && !made) draw();
          say(lookNote + (made ? '✨ The AI placed ' + made + ' place' + (made === 1 ? '' : 's') + '. Drag them to adjust; ✏️ Edit changes a single one.' : 'Every place of that description is already on the map.'));
        } else if (ans && ans.look && !ans.err) { draw(); say(lookNote + 'Every place of that description is already on the map.'); }
        else { byWords(ans && ans.err ? 'The AI could not do it (' + ans.err + ').' : 'The AI did not answer.'); if (picked) { draw(); say(lookNote + hint.textContent); } }
      }, 1000);
    };
    // ✨ The first map of a story: nothing is typed – the AI reads the Lorebook and the story and lays the map out.
    const startMap = () => {
      if (building) return;
      const cd = readCastData() || (lb && lb.castData) || null;
      const v = cd && cd.sv ? String(cd.sv).split('.').map(Number) : null;
      if (v && !(v[0] > 3 || (v[0] === 3 && v[1] >= 25))) { say('Your NovelAI script is version ' + cd.sv + ' – import Story Illustrator 3.25.0 so the AI can build the map from the Lorebook.'); return; }
      const id = 's' + Date.now().toString(36);
      const kinds = (level) => { const names = mapKindNames(level); return Object.keys(names).map((k) => k + ' = ' + names[k]); };
      if (!sendCastRequest({ mapstart: { id, looksPlace: mapLookChoices('town'), looksRegion: mapLookChoices('region'), kindsPlace: kinds('town'), kindsRegion: kinds('region') } })) {
        say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open on the NovelAI page.'); return;
      }
      say('✨ The AI is reading the Lorebook and the story to build the map…');
      let n = 0;
      building = setInterval(() => {
        n++;
        if (!mapUi) { clearInterval(building); building = null; return; }
        const ans = readMapAnswer(id);
        if (!ans && n < 75) { if (n === 15) say('✨ The AI is reading the Lorebook and the story… (if nothing comes, import Story Illustrator 3.25.0)'); return; }
        clearInterval(building);
        building = null;
        if (!ans || ans.err || !Array.isArray(ans.places) || !ans.places.length) { say('⚠️ The map could not be built' + (ans && ans.err ? ' (' + ans.err + ')' : ': the NovelAI script did not answer') + '. Describe the place in the box and press ✨ Build instead.'); return; }
        const level = ans.level === 'region' ? 'region' : 'town';
        const theme = ans.look && MAP_THEMES[ans.look] && MAP_THEMES[ans.look].level === level ? ans.look
          : mapThemeGuess(String(ans.about || '') + ' ' + String(ans.name || ''), level) || MAP_LEVEL_THEME[level];
        setMapMeta({ level, theme, themeAuto: true, name: String(ans.name || '').trim() || mapMeta().name || 'Map', desc: String(ans.about || '').trim(), look: 'tiles' });
        fTown.value = String(ans.about || '').trim();
        const made = applyPlaces(ans.places);
        const m = getMap();
        const lower = (x) => String(x || '').trim().toLowerCase();
        const known = new Set((Array.isArray(ans.known) ? ans.known : []).map(lower));
        for (const t of m.tiles) if (known.has(lower(t.n))) t.lore = 1; // these have a Lorebook entry already
        const first = m.tiles.find((t) => lower(t.n) === lower(ans.start)) || null;
        if (first) m.here = first.id;
        setMap(m);
        if (first) { movePlayerTo(first); tellPlace(first.n, first.d); }
        selected = ''; editor.style.display = 'none';
        draw();
        say('✨ Built from your Lorebook and the story: ' + (level === 'region' ? 'the region' : 'the place') + ' "' + mapMeta().name + '" as ' + mapThemeOf(theme).name + ', ' + made + ' place' + (made === 1 ? '' : 's') +
          (first ? '. The story is at ' + first.n : '') + '. Drag places to adjust; ✏️ Edit changes one.');
      }, 1000);
    };
    fTown.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buildTown(); } });
    const bTown = mk('✨ Build town', 'The AI reads the description and makes the places, each at the spot the description gives it', buildTown);
    head2.append(preset, fTown, bTown, look);
    // 🔍 Places the story talks about that are not on the map yet: the AI reads the story, you tick the ones to add.
    let findBox = null;
    const findPlaces = () => {
      if (findBox) { findBox.remove(); findBox = null; }
      if (!scriptAtLeast(3, 43)) { say('🔍 Finding places needs Story Illustrator 3.43 or newer – import the latest script.'); return; }
      const meta = mapMeta();
      const st = mapStore();
      const have = [...new Set(mapMine(st).flatMap((r) => [r.name, ...(r.tiles || []).map((t) => t.n)]).filter(Boolean))];
      const names = mapKindNames(meta.level);
      const what = meta.level === 'region' ? 'region: its towns, villages and landmarks' : meta.level === 'inside' ? 'building: its rooms' : 'place: its buildings and spots';
      const id = 'f' + Date.now().toString(36);
      if (!sendCastRequest({ mapfind: { id, what, name: meta.name, desc: meta.desc, have, kinds: Object.keys(names).map((k) => k + ' = ' + names[k]) } })) { say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open on the NovelAI page.'); return; }
      bFind.disabled = true;
      say('🔍 Reading the story for places that are not on the map yet…');
      const mapId = meta.id;
      let n = 0;
      const t = setInterval(() => {
        n++;
        if (!mapUi) { clearInterval(t); return; }
        const ans = readMapAnswer(id);
        if (!ans && n < 75) return;
        clearInterval(t);
        bFind.disabled = false;
        if (!ans || ans.err) { say('🔍 Could not look' + (ans && ans.err ? ': ' + ans.err : ': the NovelAI script did not answer') + '.'); return; }
        const list = (Array.isArray(ans.places) ? ans.places : []).filter((p) => p && p[0] && !getMap().tiles.some((x) => x.n.toLowerCase() === String(p[0]).toLowerCase()));
        if (!list.length) { say('🔍 No new places in the story for this map – everything it talks about is already here.'); return; }
        if (mapNow() !== mapId) { const s2 = mapStore(); useMap(s2, mapId); draw(); }
        const box = d.createElement('div');
        box.className = 'nai-il-map-fight nai-il-find';
        for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
        const h = d.createElement('b');
        h.textContent = '🔍 New places in the story';
        const note = d.createElement('div');
        note.className = 'log';
        note.textContent = 'Not on ' + (meta.name ? '"' + meta.name + '"' : 'this map') + ' yet. Tick the ones to add – they land on free spots, drag them where they belong.';
        box.append(h, note);
        const ticks = list.map((p) => {
          // our own tick, not a checkbox: NovelAI's page styles its checkboxes, which stretched them across the card
          const r = d.createElement('div');
          r.className = 'find-row on';
          r.setAttribute('role', 'checkbox');
          const c = { checked: true };
          const mark = d.createElement('span');
          mark.className = 'tick';
          mark.textContent = '✓';
          r.addEventListener('click', () => { c.checked = !c.checked; r.classList.toggle('on', c.checked); r.setAttribute('aria-checked', String(c.checked)); });
          r.setAttribute('aria-checked', 'true');
          const tx = d.createElement('span');
          tx.className = 'what';
          const nm = d.createElement('strong');
          nm.textContent = mapIconFor(String(p[0]) + ' ' + String(p[1] || '')) + ' ' + p[0];
          const ds = d.createElement('small');
          ds.textContent = [p[5], p[6] ? '📖 ' + p[6] : ''].filter(Boolean).join(' · ');
          tx.append(nm, ds);
          r.append(mark, tx);
          box.appendChild(r);
          return { c, p };
        });
        const row = d.createElement('div');
        row.className = 'row';
        const close = () => { box.remove(); findBox = null; };
        row.append(mk('＋ Add the ticked ones', 'Put them on this map', () => {
          const pick = ticks.filter((x) => x.c.checked).map((x) => x.p.slice(0, 6));
          close();
          if (!pick.length) { say('Nothing ticked – nothing added.'); return; }
          const made = applyPlaces(pick);
          say('🔍 Added ' + made + ' place' + (made === 1 ? '' : 's') + ' from the story: ' + pick.map((x) => x[0]).join(', ') + '. Drag them where they belong; ✏️ Edit changes one.');
        }), mk('Close', '', close));
        row.firstChild.classList.add('ok');
        box.appendChild(row);
        box._parent = board;
        board.appendChild(box);
        findBox = box;
        say('🔍 Found ' + list.length + ' place' + (list.length === 1 ? '' : 's') + ' in the story that ' + (list.length === 1 ? 'is' : 'are') + ' not on the map.');
      }, 1000);
    };
    const bFind = mk('🔍 Find in story', 'The AI reads the story and lists the places it talks about that are not on this map yet – you choose which to add', findPlaces);
    head2.insertBefore(bFind, look);

    const addPlace = () => {
      const name = fName.value.trim();
      if (!name) { fName.focus(); say('Type the name of the place first.'); return; }
      const m = getMap();
      if (m.tiles.some((t) => t.n.toLowerCase() === name.toLowerCase())) { say('"' + name + '" is already on the map.'); return; }
      const desc = fDesc.value.trim();
      applyPlaces([[name, '', 0, 0, 'M', desc]]); // lands on the free spot nearest the middle
      fName.value = '';
      fDesc.value = '';
      say('Added "' + name + '". Drag it where it belongs.' + (desc ? ' ' + sendLore(name, desc) : ''));
    };
    // 📚 hands the place to the NovelAI scripts, which make the Lorebook entry
    // Sets a note on one place of one map (the map shown may have changed in between).
    const noteTile = (mapId, tileId, change) => {
      const st = mapStore();
      const rec = st.list.find((x) => x.id === mapId);
      const tt = rec && (rec.tiles || []).find((x) => x.id === tileId);
      if (tt) { Object.assign(tt, change); GM_setValue('maps', st); }
    };
    const sendLore = (name, desc) => {
      if (mapMeta().level === 'inside') return ''; // rooms get no Lorebook entry – the description only shapes the drawing
      if (!sendCastRequest({ lore: { type: 'location', name, desc, update: true } })) return '📚 Not sent to the Lorebook: ' + CAST_MISSING;
      const meta = mapMeta();
      const tt = getMap().tiles.find((x) => x.n.toLowerCase() === name.toLowerCase());
      if (tt) noteTile(meta.id, tt.id, { lore: 1 });
      return '📚 Sent to the Lorebook – the entry is being written, or updated if the place already has one (see the script\'s status line).';
    };
    // 📚 Does this place have a Lorebook entry? Asks the NovelAI script; null = it did not say (older script).
    const loreKnown = (name) => new Promise((resolve) => {
      const id = 'c' + Date.now().toString(36);
      if (!sendCastRequest({ lorecheck: { id, name } })) { resolve(true); return; } // script not reachable: nothing to ask
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = readMapAnswer(id);
        if (!ans && n < 12) return;
        clearInterval(timer);
        resolve(ans ? !!ans.has : null);
      }, 250);
    });
    const LORE_WAIT = { first: 4000, every: 3000, tries: 20 }; // ms – about a minute at most before going anyway
    // The box that asks for a few words about a place that has no Lorebook entry yet.
    let askInp = null; // the text box of a Lorebook question, while one is on screen
    const asking = () => !!askInp && askInp.isConnected && editor.style.display !== 'none';
    const askLore = (mapId, t, done) => {
      selected = '';
      editor.textContent = '';
      editor.style.display = 'flex';
      const text = d.createElement('label');
      text.style.cssText = 'flex:1 1 100%;text-align:center;opacity:1;font-size:13px';
      text.textContent = '📚 "' + t.n + '" has no Lorebook entry yet. Describe it in a few words – the Lorebook Builder writes the entry from your idea, and you go there as soon as it is written:';
      const inp = d.createElement('input');
      inp.type = 'text';
      inp.placeholder = 'e.g. small wooden cottage at the edge of town, always smells of fish';
      inp.value = t.d || '';
      inp.style.flex = '3 1 260px';
      askInp = inp;
      const finish = (msg, made) => { askInp = null; editor.style.display = 'none'; editor.textContent = ''; if (msg) say(msg); if (done) done(!!made); };
      const create = () => {
        const desc = inp.value.trim();
        if (!desc) { inp.focus(); say('Type a few words first – or press Skip.'); return; }
        if (!sendCastRequest({ lore: { type: 'location', name: t.n, desc, update: true } })) { say('📚 Not sent to the Lorebook: ' + CAST_MISSING); return; }
        noteTile(mapId, t.id, { d: desc, lore: 1 });
        finish('📚 Sent – the Lorebook Builder is writing the entry for "' + t.n + '".', true);
        if (mapUi) draw();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(''); } });
      const bGo = mk('📚 Create entry', 'The Lorebook Builder writes the entry from these words', create);
      bGo.classList.add('on');
      const bSkip = mk('Skip', 'Go without an entry – it asks again the next time you go there', () => finish(''));
      const bNever = mk('Not for this place', 'Never ask again for this place', () => { noteTile(mapId, t.id, { lore: 'no' }); finish('"' + t.n + '" will not be asked about again.'); });
      editor.append(text, inp, bGo, bSkip, bNever);
      setTimeout(() => inp.focus(), 50);
    };
    for (const f of [fName, fDesc]) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addPlace(); } });
    const bAdd = mk('＋ Add', 'Add this place to the map', addPlace);
    const bHere = mk('📍 Add where I am', 'Add the current location of the scene', () => {
      const cd = readCastData() || (lb && lb.castData) || null;
      const loc = String((cd && cd.loc) || '').split(',')[0].trim();
      if (!loc) { say('The script has not found a location yet – type the name instead.'); return; }
      fName.value = loc.charAt(0).toUpperCase() + loc.slice(1);
      addPlace();
    });
    const bEdit = mk('✏️ Edit', 'Change names, icons, colors, sizes, what a click sends – or delete places', () => {
      editing = !editing;
      if (editing && deleting) { deleting = false; bDelete.classList.remove('on'); board.classList.remove('deleting'); }
      selected = '';
      bEdit.classList.toggle('on', editing);
      editor.style.display = 'none';
      say(editing ? HINT_EDIT : HINT_GO);
      draw();
    });
    // 🗑 Delete buildings: a mode – each click on a place asks, then removes it with the maps inside it
    let deleting = false;
    const removeTile = (id) => { // → the removed place, or null
      const st = mapStore();
      const rec = mapRec(st);
      const t = rec && (rec.tiles || []).find((x) => x.id === id);
      if (!t) return null;
      const gone = t.sub ? [t.sub] : [];
      for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && gone.includes(r.parent) && !gone.includes(r.id)) { gone.push(r.id); grew = true; } }
      rec.tiles = rec.tiles.filter((x) => x.id !== id);
      if (rec.here === id) rec.here = '';
      st.list = st.list.filter((x) => !gone.includes(x.id));
      for (const k of Object.keys(st.link)) if (gone.includes(st.link[k])) st.link[k] = rec.id;
      GM_setValue('maps', st);
      return t;
    };
    const askRemove = (t) => {
      const bz = bizGet();
      const mine = bz && bz.at && bz.at.tile === t.id;
      const inside = t.sub && mapStore().list.some((r) => r.id === t.sub);
      if (!view0.confirm('Delete "' + t.n + '" from the map' + (inside ? ', with the map inside it' : '') + '?' + (mine ? '\n\nIt is your ' + bizKind(bz).n.toLowerCase() + ' – the business stays open and gets a new building when you open its card. To close it, use 🗑 Close it down there.' : '') + '\n\nThis cannot be undone.')) return false;
      removeTile(t.id);
      if (mine) { bz.at = null; ownSet('biz', bz); }
      say('🗑 Removed "' + t.n + '" from the map.' + (deleting ? ' Click another place to delete it, or 🗑 Delete again to stop.' : ''));
      draw();
      return true;
    };
    const bDelete = mk('🗑 Delete', 'Delete buildings: click this, then click a place on the map to remove it (it asks first)', () => {
      deleting = !deleting;
      if (deleting && editing) { editing = false; bEdit.classList.remove('on'); }
      selected = ''; editor.style.display = 'none';
      bDelete.classList.toggle('on', deleting);
      board.classList.toggle('deleting', deleting);
      say(deleting ? '🗑 Click a place to delete it – it asks first. Press 🗑 Delete again to stop.' : HINT_GO);
      draw();
    });
    const bClose = mk('✕', 'Close the map', () => closeMap());
    const bOut = mk('🔎 Zoom out', 'Go to the wider map this one lies in – the place for a building, the region for a place. It is made the first time', () => {
      const problem = mapZoomOut();
      selected = ''; editor.style.display = 'none';
      say(problem || 'Zoomed out. This map is now one place here – add the others around it. 🔍 on a place opens its own map.');
      draw();
    });
    const fillCrumbs = () => {
      title.textContent = '';
      const path = mapPath();
      if (!path.length) { title.textContent = '🗺 Map'; return; }
      path.forEach((p, k) => {
        if (k) { const sep = d.createElement('span'); sep.textContent = '›'; sep.style.opacity = '.6'; title.appendChild(sep); }
        const last = k === path.length - 1;
        const b = d.createElement(last ? 'span' : 'button');
        b.textContent = MAP_LEVELS[p.level].icon + ' ' + p.name;
        if (!last) { b.type = 'button'; b.title = 'Back to ' + p.name; b.style.cssText = 'padding:4px 8px;font-size:12px'; b.addEventListener('click', () => { const st = mapStore(); useMap(st, p.id); selected = ''; editor.style.display = 'none'; say(HINT_GO); draw(); }); }
        title.appendChild(b);
      });
      bOut.style.display = MAP_WIDER[mapMeta().level] || mapMeta().parent ? '' : 'none';
    };
    // which map: pick another, start a new one, rename or delete
    const pick = d.createElement('select');
    pick.title = 'Which map this story uses';
    pick.style.cssText = 'font:13px sans-serif;padding:7px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0e111b;color:#fff;max-width:170px';
    const view = win || (inVnWindow ? lb.win : window);
    const fillPick = () => {
      const st = mapStore();
      const cur = mapRec(st);
      pick.textContent = '';
      const opt = (v, t) => { const o = d.createElement('option'); o.value = v; o.textContent = t; pick.appendChild(o); return o; };
      const mine = mapMine(st);
      if (!mine.length) opt('', 'Map 1 (new)');
      // maps inside other maps are listed under them
      const walk = (parent, depth) => {
        for (const r of mine) {
          const p = r.parent && mine.some((x) => x.id === r.parent) ? r.parent : '';
          if (p !== parent || depth > 5) continue;
          opt(r.id, '\u00a0\u00a0'.repeat(depth) + (depth ? '└ ' : '') + MAP_LEVELS[MAP_LEVELS[r.level] ? r.level : 'town'].icon + ' ' + r.name + ' (' + (r.tiles || []).length + ')');
          walk(r.id, depth + 1);
        }
      };
      walk('', 0);
      opt('+new', '＋ New empty map');
      for (const r of mapOthers(st).slice(-8)) opt('copy:' + r.id, '📥 Copy "' + r.name + '" (' + (r.tiles || []).length + ') from another story');
      if (cur) { opt('+rename', '✏️ Rename this map…'); opt('+delete', '🗑 Delete this map…'); }
      pick.value = cur ? cur.id : '';
    };
    pick.addEventListener('change', () => {
      const st = mapStore();
      const cur = mapRec(st);
      const v = pick.value;
      if (v === '+new') {
        const rec = { id: 'm' + Date.now().toString(36), name: 'Map ' + (mapMine(st).length + 1), tiles: [], here: '', story: storyKey() || '' };
        st.list.push(rec);
        useMap(st, rec.id);
        say('New empty map "' + rec.name + '" for this story. The other maps are kept in the list.');
      } else if (v.indexOf('copy:') === 0) {
        const top = mapCopyTree(st, v.slice(5));
        if (top) { useMap(st, top.id); say('📥 "' + top.name + '" was copied into this story. Changes here do not touch the other story\'s map.'); }
      } else if (v === '+rename' && cur) {
        const name = String(view.prompt('Name of this map:', cur.name) || '').trim();
        if (name) { cur.name = name; GM_setValue('maps', st); }
      } else if (v === '+delete' && cur) {
        const gone = [cur.id]; // with every map inside it
        for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && gone.includes(r.parent) && !gone.includes(r.id)) { gone.push(r.id); grew = true; } }
        if (view.confirm('Delete the map "' + cur.name + '" with its ' + (cur.tiles || []).length + ' places' + (gone.length > 1 ? ' and the ' + (gone.length - 1) + ' map' + (gone.length > 2 ? 's' : '') + ' inside it' : '') + '? This cannot be undone.')) {
          const up = cur.parent && st.list.find((x) => x.id === cur.parent);
          if (up) for (const t of up.tiles || []) if (t.sub === cur.id) delete t.sub;
          st.list = st.list.filter((x) => !gone.includes(x.id));
          for (const k of Object.keys(st.link)) if (gone.includes(st.link[k])) delete st.link[k];
          st.last = up ? up.id : st.list.length ? st.list[st.list.length - 1].id : '';
          GM_setValue('maps', st);
          say('Deleted "' + cur.name + '".');
        }
      } else if (v && st.list.some((x) => x.id === v)) {
        useMap(st, v);
        say('This story now uses "' + st.list.find((x) => x.id === v).name + '".');
      }
      selected = '';
      editor.style.display = 'none';
      draw();
    });
    const bPeople = mk('👥 People', 'Puts a few random people on this map, each with a name nobody else has. Click one to talk – it is sent as your turn', () => addPeople());
    const bBeasts = mk('🐾 Creatures', 'Puts a few creatures of the wild on this map – what lives in a forest, a cave, a swamp…, each with the class that fits it (a bear is a Warrior, a wolf an Assassin)', () => addBeasts());
    const bCast = mk('📚 Cast', 'Puts the characters of your Lorebook on this map: pick who stands here, then click one to talk', () => pickCast());
    head.append(title, bOut, pick, fName, fDesc, bAdd, bHere, bPeople, bBeasts, bCast, bEdit, bDelete, bClose);

    const openEditor = (id) => {
      const m = getMap();
      const t = m.tiles.find((x) => x.id === id);
      if (!t) { editor.style.display = 'none'; return; }
      selected = id;
      editor.textContent = '';
      editor.style.display = 'flex';
      const lab = (text) => { const l = d.createElement('label'); l.textContent = text; return l; };
      const inp = (value, ph, flex) => { const i = d.createElement('input'); i.type = 'text'; i.value = value; i.placeholder = ph; i.style.flex = flex; return i; };
      const iName = inp(t.n, 'Name', '1 1 130px');
      const iIcon = inp(t.ic || '', '🏠', '0 0 48px');
      iIcon.maxLength = 4;
      const iMsg = inp(t.msg || '', 'What a click sends – empty = "go to ' + t.n + '"  ({name} = the name)', '2 1 220px');
      const iDesc = inp(t.d || '', 'Short description – e.g. small stone house with a blue roof (drawn that way, and used for the Lorebook)', '2 1 220px');
      const iKind = d.createElement('select');
      iKind.title = 'What is drawn for this place in the "drawn town" look';
      iKind.style.cssText = 'font:13px sans-serif;padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0e111b;color:#fff';
      const lvl = mapMeta().level;
      const kn = mapKindNames(lvl);
      { const o = d.createElement('option'); o.value = ''; o.textContent = 'Automatic (' + kn[mapKindOf({ n: t.n }, lvl)] + ')'; iKind.appendChild(o); }
      for (const k of Object.keys(kn)) { const o = d.createElement('option'); o.value = k; o.textContent = kn[k]; iKind.appendChild(o); }
      iKind.value = kn[t.k] ? t.k : '';
      const sw = d.createElement('span');
      sw.style.cssText = 'display:inline-flex;gap:4px;align-items:center';
      let color = t.c;
      for (const c of MAP_COLORS) {
        const b = mk('', 'Color', () => { color = c; [...sw.children].forEach((x) => x.classList.toggle('on', x === b)); });
        b.className = 'nai-il-map-sw' + (c === color ? ' on' : '');
        b.style.background = c;
        sw.appendChild(b);
      }
      let size = t.s || 'm';
      const sizes = d.createElement('span');
      sizes.style.cssText = 'display:inline-flex;gap:4px';
      for (const k of ['s', 'm', 'l']) {
        const b = mk(k.toUpperCase(), 'Size', () => { size = k; [...sizes.children].forEach((x) => x.classList.toggle('on', x === b)); });
        if (k === size) b.classList.add('on');
        sizes.appendChild(b);
      }
      const apply = () => {
        const mm = getMap();
        const tt = mm.tiles.find((x) => x.id === id);
        if (!tt) return;
        const name = iName.value.trim();
        if (!name) { say('The place needs a name.'); return; }
        Object.assign(tt, { n: name, ic: iIcon.value.trim() || mapIconFor(name), msg: iMsg.value.trim(), d: iDesc.value.trim(), c: color, s: size, k: iKind.value });
        selected = '';
        editor.style.display = 'none';
        save(mm);
        say('Saved "' + name + '".');
      };
      for (const i of [iName, iIcon, iMsg, iDesc]) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
      let sure = false;
      const bDel = mk('🗑 Delete', 'Remove this place from the map', () => {
        if (!sure) { sure = true; bDel.textContent = 'Delete – sure?'; return; }
        const bz = bizGet();
        removeTile(id);
        if (bz && bz.at && bz.at.tile === id) { bz.at = null; ownSet('biz', bz); }
        selected = '';
        editor.style.display = 'none';
        draw();
        say('Removed "' + t.n + '" from the map.');
      });
      const bSave = mk('💾 Save', 'Save the changes', apply);
      bSave.classList.add('on');
      const bLore = mk('📚 Update Lorebook', 'Send this place and its description to the Lorebook: a new entry is made, or the existing entry of this place is updated with the description', () => {
        const name = iName.value.trim();
        if (!name) { say('The place needs a name.'); return; }
        const desc = iDesc.value.trim();
        const mm = getMap();
        const tt = mm.tiles.find((x) => x.id === id);
        if (tt && tt.d !== desc) { tt.d = desc; setMap(mm); } // keep what was typed
        say(sendLore(name, desc));
      });
      editor.append(lab('Name'), iName, lab('Drawn as'), iKind, lab('Icon'), iIcon, sw, sizes, lab('About'), iDesc, lab('Sends'), iMsg);
      if (lvl !== 'inside') editor.append(bLore); // rooms have no Lorebook entry
      editor.append(bSave, bDel);
      draw();
    };

    // Going to a place: by a click on it, or by walking the dot next to it and pressing E.
    const visit = (t) => {
      movePlayerTo(t);
    const meta0 = mapMeta();
    const travel = () => {
      const problem = travelTo(t);
      if (problem) { say(problem); return; }
      expectReaction();
      tellPlace((meta0.level === 'inside' && meta0.name ? meta0.name + ' – ' : '') + t.n, t.d);
      afterAct('🚶 Going to ' + t.n + '…'); // its own window – or the map with the story beside it – stays open
    };
    const go = (ask) => {
      if (!ask) { travel(); return; }
      // 📚 a place without a Lorebook entry: ask for a few words first, and go there only once the entry is written,
      // so the story already knows the place when Selka arrives (Skip goes at once, without an entry)
      draw();
      askLore(meta0.id, t, (made) => {
        if (!mapUi || mapUi.el !== el) return;
        if (!made) { travel(); return; }
        say('📚 Writing the Lorebook entry for "' + t.n + '" – you go there as soon as it is ready…');
        let n = 0;
        const wait = () => {
          if (!mapUi || mapUi.el !== el) return;
          loreKnown(t.n).then((has) => {
            n++;
            if (has === true || has === null) { travel(); return; } // written (or an older script that cannot tell)
            if (n >= LORE_WAIT.tries) { say('📚 The entry for "' + t.n + '" is taking long – going there now.'); travel(); return; }
            (el.ownerDocument.defaultView || window).setTimeout(wait, LORE_WAIT.every);
          });
        };
        (el.ownerDocument.defaultView || window).setTimeout(wait, LORE_WAIT.first);
      });
    };
    // rooms never get a Lorebook entry; places already sent or switched off are not asked about
    if (meta0.level === 'inside' || t.lore || busyAsking) { go(false); return; }
    busyAsking = true;
    say('📚 Looking up "' + t.n + '" in the Lorebook…');
    loreKnown(t.n).then((has) => {
      busyAsking = false;
      if (!mapUi) return;
      if (has === true) noteTile(meta0.id, t.id, { lore: 1 });
      go(has !== true);
    });
    };

    // 👥 People: random passers-by on the map. Click one (or walk up and press E) to talk; drag to move.
    let nearNpc = null;
    let card = null;
    const closeCard = () => { if (card) { card.remove(); card = null; } };
    const savePeople = (list) => setMapMeta({ people: list });
    const placeFor = (q) => { // the place this person stands next to, for the first mention in the story
      let best = null, bestD = 26;
      for (const t of getMap().tiles) { const at = doorOf(t); const dist = Math.hypot(at.x - q.x, (at.y - q.y) / 1.2); if (dist < bestD) { bestD = dist; best = t; } }
      if (!best) return '';
      const lv = mapMeta().level;
      const the = lv === 'region' || /'s\b|^the /i.test(best.n) ? '' : 'the ';
      return (lv === 'inside' ? ' in ' : lv === 'region' ? ' on the road near ' : ' near ') + the + best.n;
    };
    const personSend = (q, what) => {
      const story = vnInputMode() === 'storyteller';
      const an = /^[aeiou]/i.test(q.job) ? 'an ' : 'a ';
      const who = q.met ? q.n : q.lore ? q.n + placeFor(q) : q.n + ', ' + an + q.job + placeFor(q) + ',';
      const pron = q.g === 'f' ? 'her' : q.g === 'm' ? 'him' : 'them';
      let text = what === 'look' ? 'take a good look at ' + who.replace(/,$/, '') : q.met ? 'talk to ' + q.n : 'walk up to ' + who + ' and talk to ' + pron;
      const errand = what === 'talk' ? questFor(q) : null; // 💬 📦 this is who a quest sent you to
      if (errand && errand.kind === 'deliver') text = 'walk up to ' + q.n + ' and give ' + pron + ' ' + (errand.item || 'what you were asked to bring');
      else if (errand) text = 'walk up to ' + q.n + ' and talk to ' + pron + ', as you were asked to';
      if (story) text = 'You ' + text + '.';
      const ctl = findTurnControls(liveViewer());
      const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
      closeCard();
      if (!sendTurn(liveViewer(), text, kind)) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.'); return; }
      expectReaction();
      const list = mapPeople();
      const mine = list.find((x) => x.id === q.id);
      if (mine) { mine.met = 1; savePeople(list); }
      { const at = wander.get(q.id) || q; pos.x = Math.max(1.5, Math.min(98.5, at.x + 2.6)); pos.y = at.y; pos.map = mapMeta().id; walkTo = null; savePlayer(); }
      const got = errand ? questDeliver(errand.id) : null;
      afterAct(got ? '📜 Quest done: ' + got.quest.title + '! +' + got.money + ' 💰, +' + got.exp + ' exp' + (got.lvlUp ? ' – ⬆ Level ' + got.lvlUp + '!' + (got.learned.length ? ' New spell: ' + got.learned.join(', ') + '.' : '') : '.')
        : (what === 'look' ? '👀 Looking at ' : '💬 Talking to ') + q.n + '…');
    };
    const openCard = (q, dot) => {
      closeCard();
      card = d.createElement('div');
      card.className = 'nai-il-map-card';
      const at = wander.get(q.id) || q;
      card.style.left = Math.max(2, Math.min(60, at.x - 14)) + '%';
      if (at.y > 55) card.style.bottom = (100 - at.y + 4) + '%'; else card.style.top = (at.y + 5) + '%';
      for (const ev of ['click', 'pointerdown', 'pointerup']) card.addEventListener(ev, (e) => e.stopPropagation());
      const nm = d.createElement('div');
      const face = d.createElement('div');
      face.className = 'face';
      face.appendChild(spriteCanvas());
      if (q.beast) { face.firstChild.style.display = 'none'; face.appendChild(Object.assign(d.createElement('span'), { className: 'emo', textContent: (BEAST_BY[q.beast] || {}).icon || '🐾' })); } else mapSpriteDraw(face.firstChild, lookOf(q), 'down', 0);
      card.appendChild(face);
      nm.innerHTML = '<b></b> <span></span>';
      nm.firstChild.textContent = q.n;
      nm.lastChild.textContent = '· ' + (q.beast ? beastLabel(q) + ' · ' + CLASSES.find((c) => c.id === BEAST_BY[q.beast].cls).icon + ' ' + CLASSES.find((c) => c.id === BEAST_BY[q.beast].cls).n + ' – a creature of the wild' : questFor(q) ? '❗ ' + questFor(q).title : q.foe ? '⚔ ' + q.job + ' – quest enemy' : q.temp ? '👣 with you in this scene' : (q.lore ? '📚 from the Lorebook' : q.job) + (q.met ? ' · met' : ''));
      const row = d.createElement('div');
      row.className = 'row';
      row.append(
        questFor(q) ? mk(questFor(q).kind === 'deliver' ? '📦 Hand over ' + (questFor(q).item || 'the delivery') : '💬 Talk (quest)', 'Finishes the quest "' + questFor(q).title + '": +' + ERRAND[questFor(q).kind].money + ' money, +' + ERRAND[questFor(q).kind].exp + ' exp', () => personSend(q, 'talk'))
          : mk('💬 Talk', 'Sends "talk to ' + q.n + '" as your turn', () => personSend(q, 'talk')),
        mk('👀 Look', 'Sends "take a good look at ' + q.n + '" as your turn', () => personSend(q, 'look')),
        q.foe ? '' : mk('🎯 Try…', 'Try something with ' + q.n + ' that is not a fight – persuade (💬 Charisma), steal from (🤸 Dexterity), outwit (🧠 Intelligence), overpower (💪 Strength). Played as the timing game; winning gives that stat experience', () => tryHere(q)),
        q.temp ? '' : mk('⚔️ Fight (' + foeLine(q).short + ')', q.n + ': ' + foeLine(q).long + (partyNow(q).length ? '. With you: ' + partyNow(q).map((x) => x.n + ' ' + TYPES[x.type][1]).join(', ') : '') + '. Win: +' + RPG.reward(foeStr(q)) + ' money. Lose: half your money', () => startFightHere(q)),
        ...(q.temp ? [] : gangOf(q).slice(0, RPG.gang.length - 1).map((x, k) => mk('👥 Fight ' + (k + 2) + ' at once', 'Take on ' + q.n + ' and ' + (k + 1) + ' more ' + (k ? questPlural({ count: 2, enemy: q.job }) : q.job) + ' together. In a group each has ' + Math.round(RPG.gang[k + 1] * 100) + '% of their HP and damage, they all hit every round – and the win pays ×' + RPG.gangPay[k + 1], () => startFightHere(q, k + 2)))),
        q.temp ? mk('📌 Lives here', 'Keep ' + q.n + ' on this map, also when the story moves on', () => { pinPerson(q, wander.get(q.id) || q); closeCard(); draw(); say('📌 ' + q.n + ' stays on this map now. Drag to move.'); }) : '',
        q.lore ? '' : mk('🎲 Other', q.beast ? 'Another creature of this place instead' : 'Another random person here: new name and occupation', () => {
          const list = mapPeople();
          const mine = list.find((x) => x.id === q.id);
          if (mine && q.beast) {
            const nb = newBeast(mapBiomes(mapRec(mapStore())), mapNamesTaken());
            if (!nb) { say('No other creature fits here.'); return; }
            Object.assign(mine, { n: nb.n, beast: nb.beast, job: nb.job, s: nb.s, met: 0 });
            savePeople(list);
            closeCard(); draw();
            say('🎲 Now it is ' + beastLabel(mine).split(' ')[0] + ' ' + mine.n + '.');
            return;
          }
          const meta = mapMeta();
          const fresh = mapNewPerson(meta.theme, meta.level, mapNamesTaken());
          if (!mine || !fresh) { say('No free names left.'); return; }
          Object.assign(mine, { n: fresh.n, g: fresh.g, job: fresh.job, c: fresh.c, met: 0 });
          savePeople(list);
          closeCard(); draw();
          say('🎲 Now it is ' + mine.n + ', ' + mine.job + '.');
        }),
        q.temp ? '' : mk('🗑', 'Remove ' + q.n + ' from the map', () => { savePeople(mapPeople().filter((x) => x.id !== q.id)); closeCard(); draw(); say(q.n + ' left the map.'); }),
        q.temp ? '' : mk('🧹 All', 'Remove everyone from this map', () => { savePeople([]); closeCard(); draw(); say('Everyone left this map. 👥 People brings new ones.'); }));
      card.append(nm, row);
      board.appendChild(card);
    };
    // ⚔️ Fights on the map (the fight itself is shared with the scene view): the numbers, and a fight against a person.
    // 📜 Quests on the map: the list under the numbers, and the enemies as people of this map.
    const questBox = d.createElement('div');
    questBox.className = 'nai-il-map-quests';
    for (const ev of ['click', 'pointerdown', 'pointerup']) questBox.addEventListener(ev, (e) => e.stopPropagation());
    const showQuests = () => {
      questBox.textContent = '';
      for (const q of questsOpen()) {
        const r = d.createElement('div');
        const a = d.createElement('span');
        if (questIsErrand(q)) {
          a.textContent = (q.kind === 'deliver' ? '📦 ' : '💬 ') + q.title;
          a.title = (q.giver ? 'From ' + q.giver + '. ' : '') + q.who + ' is marked ❗ on the map – walk up and ' + (q.kind === 'deliver' ? 'hand over ' + (q.item || 'the delivery') : 'talk') + '. Reward: +' + ERRAND[q.kind].money + ' money, +' + ERRAND[q.kind].exp + ' exp';
        } else {
          a.textContent = '📜 ' + q.title + ' · ' + (q.count - q.left) + '/' + q.count;
          a.title = (q.giver ? 'From ' + q.giver + '. ' : '') + q.left + ' ' + (q.left > 1 ? questPlural(q) : q.enemy) + ' (💪 ' + q.str + ') left on the map – click one and fight. All beaten: +' + QUEST.bonus(q) + ' money';
        }
        r.append(a, mk('✖', 'Give this quest up – what it put on the map leaves', (e) => { e.stopPropagation(); questDrop(q.id); }));
        questBox.appendChild(r);
      }
      const row = d.createElement('div');
      row.append(mk('📜 Look for a quest', 'Ask the AI whether the latest story text gives you enemies to defeat. It also happens by itself when the text sounds like it', (e) => { e.stopPropagation(); say('📜 Reading the latest text for a quest…'); questScan(questLatestText(), true); }),
        mk('＋', 'Add a quest by hand, e.g. "3 thugs"', (e) => { e.stopPropagation(); questAddByHand(view0); }));
      questBox.appendChild(row);
    };
    // the enemies of the open quests stand on whichever map you are on: as many as are left
    const syncFoes = () => {
      const open = questsOpen().filter((q) => !questIsErrand(q));
      const errands = questsOpen().filter(questIsErrand);
      const every = getQuests();
      const list = mapPeople();
      const keep = [], n = {};
      let changed = false;
      for (const p of list) {
        if (p.goal) { // 💬 📦 someone a quest sent you to: stays as a neighbour once it is done, leaves when it was given up
          const q = every.find((x) => x.id === p.goal);
          if (!q) { changed = true; continue; }
          if (q.done) { delete p.goal; changed = true; }
          keep.push(p); continue;
        }
        if (!p.foe) { keep.push(p); continue; }
        if (questBeaten.has(p.id)) { changed = true; continue; }
        const q = open.find((x) => x.id === p.foe);
        if (q && (n[q.id] || 0) < q.left) { n[q.id] = (n[q.id] || 0) + 1; keep.push(p); } else changed = true;
      }
      if (open.length) {
        const meta = mapMeta();
        const taken = mapNamesTaken();
        const tiles = getMap().tiles;
        const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
          && !keep.some((o) => Math.hypot(o.x - x, o.y - y) < 8) && Math.hypot(pos.x - x, pos.y - y) > 7;
        for (const q of open) {
          for (let k = n[q.id] || 0; k < q.left; k++) {
            const p = mapNewPerson(meta.theme, meta.level, taken);
            if (!p) break;
            p.job = q.enemy; p.foe = q.id; p.s = q.str; p.c = '#a8443c';
            let ok = false; // around you: near first, anywhere free after a few tries
            for (let tries = 0; tries < 80 && !ok; tries++) {
              const near = tries < 40;
              p.x = Math.round(Math.max(6, Math.min(94, near ? pos.x + (Math.random() * 2 - 1) * 28 : 6 + Math.random() * 88)) * 10) / 10;
              p.y = Math.round(Math.max(10, Math.min(92, near ? pos.y + (Math.random() * 2 - 1) * 24 : 10 + Math.random() * 82)) * 10) / 10;
              ok = free(p.x, p.y);
            }
            keep.push(p); changed = true;
          }
        }
      }
      if (errands.length) { // the person each errand leads to stands on this map (unless they already do, or are with you)
        const meta = mapMeta();
        const taken = mapNamesTaken();
        const tiles = getMap().tiles;
        const cd = readCastData() || (lb && lb.castData) || {};
        const withYou = new Set((cd.c || []).map((c) => String(c.n || '').trim().toLowerCase()));
        const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
          && !keep.some((o) => Math.hypot(o.x - x, o.y - y) < 8) && Math.hypot(pos.x - x, pos.y - y) > 16;
        for (const q of errands) {
          const name = String(q.who).trim().toLowerCase();
          if (keep.some((p) => p.goal === q.id || (questProper(q) && String(p.n).trim().toLowerCase() === name))) continue;
          if (questProper(q) && withYou.has(name)) continue;
          const p = mapNewPerson(meta.theme, meta.level, taken);
          if (!p) continue;
          if (questProper(q)) { p.n = q.who; p.g = ''; } else p.job = String(q.who).replace(/^(the|a|an)\s+/i, '');
          p.goal = q.id; p.c = '#d9a441';
          let ok = false;
          for (let tries = 0; tries < 80 && !ok; tries++) {
            p.x = Math.round((8 + Math.random() * 84) * 10) / 10; p.y = Math.round((12 + Math.random() * 78) * 10) / 10;
            ok = free(p.x, p.y);
          }
          keep.push(p); changed = true;
        }
      }
      if (changed) savePeople(keep);
      return changed;
    };
    // 🎁 Now and then a chest lies somewhere on the map: walk to it and press E (or click it) for a little money.
    const CHEST = { every: 6 * 60000, near: 9, min: 10, step: 5, steps: 5 };
    const chestEl = d.createElement('button');
    chestEl.type = 'button';
    chestEl.className = 'nai-il-map-chest';
    chestEl.title = 'A chest! Walk to it and press E, or click it when you stand next to it';
    { const c = d.createElement('canvas'); c.width = 16; c.height = 13; const g = c.getContext('2d'); const px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      px('#3b2414', 1, 2, 14, 11); px('#8a5a2c', 2, 3, 12, 9); px('#a8713a', 2, 3, 12, 3); px('#3b2414', 1, 6, 14, 1); px('#e6c04a', 1, 2, 14, 1); px('#e6c04a', 3, 3, 1, 9); px('#e6c04a', 12, 3, 1, 9); px('#ffe36e', 7, 6, 2, 3); px('#3b2414', 7, 7, 2, 1);
      chestEl.appendChild(c); }
    for (const ev of ['pointerdown', 'pointerup']) chestEl.addEventListener(ev, (e) => e.stopPropagation());
    const chestHere = () => { const c = (mapRec(mapStore()) || {}).chest; return c && typeof c.x === 'number' ? c : null; };
    const chestNear = () => { const c = chestHere(); return !!c && Math.hypot(pos.x - c.x, (pos.y - c.y) / 1.2) <= CHEST.near; };
    const spawnChest = () => {
      const rec = mapRec(mapStore()) || {};
      const tiles = getMap().tiles;
      if (rec.chest || !tiles.length || mapMeta().level === 'inside') return false;
      if (rec.chestAt && (Date.now() - rec.chestAt < CHEST.every || Math.random() < 0.4)) return false; // the first one always comes
      const people = mapPeople();
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !people.some((o) => Math.hypot(o.x - x, o.y - y) < 7) && Math.hypot(pos.x - x, pos.y - y) > 22;
      for (let tries = 0; tries < 80; tries++) {
        const x = Math.round((8 + Math.random() * 84) * 10) / 10, y = Math.round((14 + Math.random() * 70) * 10) / 10;
        if (free(x, y)) { setMapMeta({ chest: { x, y } }); return true; }
      }
      return false;
    };
    const openChest = () => {
      const c = chestHere();
      if (!c) return;
      const coins = CHEST.min + CHEST.step * Math.floor(Math.random() * CHEST.steps);
      setMapMeta({ chest: null, chestAt: Date.now() });
      const v = rpgGet();
      rpgSet({ ...v, money: v.money + coins });
      const pop = d.createElement('div');
      pop.className = 'nai-il-map-coins';
      pop.textContent = '+' + coins + ' 💰';
      pop.style.left = c.x + '%'; pop.style.top = c.y + '%';
      chestEl.remove();
      board.appendChild(pop);
      view0.setTimeout(() => pop.remove(), 1600);
      say('🎁 You open the chest: ' + coins + ' money! Chests turn up on the map now and then.');
    };
    chestEl.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (chestNear()) openChest(); else say('🎁 Something glints over there… Walk to it with the arrow keys and press E.'); });
    const showChest = () => { const c = chestHere(); if (!c) { chestEl.remove(); return; } chestEl.style.left = c.x + '%'; chestEl.style.top = c.y + '%'; board.appendChild(chestEl); };
    const onQuest = () => { if (!questBox.isConnected) { questWatch.delete(onQuest); return; } showQuests(); syncFoes(); draw(); };
    questWatch.add(onQuest);
    const onBizMap = () => { if (!questBox.isConnected) { bizWatch.delete(onBizMap); return; } draw(); }; // 🥋 its place on the map
    bizWatch.add(onBizMap);
    const stats = d.createElement('div');
    stats.className = 'nai-il-map-stats';
    for (const ev of ['click', 'pointerdown', 'pointerup']) stats.addEventListener(ev, (e) => e.stopPropagation());
    const showStats = () => {
      const v = rpgGet();
      stats.textContent = '';
      const a = d.createElement('span');
      a.textContent = '⭐ ' + v.lvl + '  ·  ❤️ ' + v.hp + (v.cond.length ? ' 🩹' + (v.cond.length > 1 ? v.cond.length : '') : '') + '  ·  ' + STATS.map((x) => x.icon + ' ' + v[x.k]).join(' ') + '  ·  💰 ' + v.money;
      a.title = levelLine(v) + ' – winning fights gives experience. Strength ' + v.str + ', your level and your gear: ' + heroHp(v) + ' HP, about ' + heroDmg(v) + ' damage and ' + heroMana(v) + ' mana in a fight. Spells: ' + spellsOf(v).map((sp) => sp.icon + ' ' + sp.n).join(', ') + '. Money is won in fights and found in chests.';
      const gearB = mk('🎒 Gear', 'Your weapon (' + gearName('weapon', v.w, v) + ') and armor (' + gearName('armor', v.a, v) + ') – buy better ones', (e) => { e.stopPropagation(); openGearCard({ d, parent: board, say }); });
      const ty = mk(classLabel(v), classTip(v), (e) => { e.stopPropagation(); openClassCard({ d, parent: board, say }); });
      const b = mk('📊 Stats', STATS.map((x) => x.icon + ' ' + x.n + ' ' + v[x.k] + ' (' + ((v.sx && v.sx[x.k]) || 0) + '/' + STAT.need(v[x.k]) + ' exp)').join(' · ') + ' – click for what each does, and to train', (e) => { e.stopPropagation(); openStatsCard({ d, parent: board, say }); });
      const tryB = mk('🎯 Try', 'Try something that is not a fight – sneak past the guard, pick the lock, solve the riddle. Played with the stat that fits; winning gives that stat experience', (e) => { e.stopPropagation(); tryHere(null); });
      const ideaB = mk('🎲 Ideas', 'The AI reads where the story stands and offers three things you could try, each with its stat and difficulty (one short AI call)', (e) => { e.stopPropagation(); openIdeas(tryHost(null), mapPeople().map((x) => ({ ...x }))); });
      const invB = mk('👜 Inventory', 'What you carry (' + invGet().length + ') – things picked up in the story and bought at shops; ✨ use one and the story goes on with it', (e) => { e.stopPropagation(); openInvCard({ d, parent: board, say, after: (msg) => { expectReaction(); afterAct(msg); } }); });
      const bz = bizGet();
      const bizB = mk(bz ? bizKind(bz).icon + ' ' + (bz.name.length > 16 ? bz.name.slice(0, 15) + '…' : bz.name) : '🏯 Business', bz ? (bz.members || []).length + ' ' + bizKind(bz).whos + ', ' + (bizDaily(bz).net >= 0 ? '+' : '−') + Math.abs(bizDaily(bz).net) + ' 💰 a day – recruit, set the fees, grow the place' : 'Own a business – a dojo, a shop, a tavern…: members pay every day the story lets pass', (e) => { e.stopPropagation(); openBizCard({ d, parent: board, say, tryHost, people: () => mapPeople().map((x) => ({ ...x })), enter: (id) => { useMap(mapStore(), id); selected = ''; editor.style.display = 'none'; draw(); } }); });
      stats.append(a, ty, b, gearB, invB, bizB, tryB, ideaB);
      // 📱 too narrow for the whole bar (a phone): the buttons go into a ☰ list under it
      const fold = () => {
        if (!stats.isConnected || board.clientWidth < 80 || stats.scrollWidth <= board.clientWidth - 10) return;
        const btns = [ty, b, gearB, invB, bizB, tryB, ideaB];
        const list = d.createElement('div');
        list.className = 'nai-il-map-statmenu';
        list.append(...btns);
        const more = mk('☰', 'Skill, 📊 Stats, 🎒 Gear, 👜 Inventory, 🏯 Business, 🎯 Try and 🎲 Ideas', (e) => { e.stopPropagation(); stats.classList.toggle('open'); });
        more.className = 'more';
        list.addEventListener('click', () => stats.classList.remove('open'));
        stats.append(more, list);
      };
      stats.classList.remove('open');
      if (stats.isConnected) fold(); else (d.defaultView || window).setTimeout(fold, 0);
    };
    const loreBtn = mk('📖 Lorebook', 'Open NovelAI\'s own Lorebook window, to read and edit the entries by hand', (e) => {
      e.stopPropagation();
      const inWindow = !!(mapUi && mapUi.win);
      if (!openNaiLorebook()) { say('Can\'t find NovelAI\'s Lorebook button on the page – open the story\'s right-hand panel in the NovelAI tab (where the Lorebook button is) and press this again.'); return; }
      if (inWindow) { say('📖 The Lorebook is open in the NovelAI tab – switch to that tab.'); try { window.focus(); } catch (err) { /* the browser decides */ } }
    });
    loreBtn.className = 'nai-il-map-lore';
    for (const ev of ['pointerdown', 'pointerup']) loreBtn.addEventListener(ev, (e) => e.stopPropagation());
    const onRpg = () => { if (stats.isConnected) showStats(); else rpgWatch.delete(onRpg); };
    { let wasW = 0; try { new (d.defaultView || window).ResizeObserver(() => { const w = board.clientWidth; if (Math.abs(w - wasW) > 20 && stats.isConnected) { wasW = w; showStats(); } }).observe(board); } catch (e) { /* no observer: the bar is laid out when the map is drawn */ } }
    rpgWatch.add(onRpg);
    bizWatch.add(onRpg);
    // 👥 the other enemies of the same quest on this map, the nearest first
    const gangOf = (q) => (q.foe || q.beast ? mapPeople().filter((x) => (q.foe ? x.foe === q.foe : x.beast && x.beast === q.beast) && x.id !== q.id).map((x) => ({ x, at: wander.get(x.id) || x })).sort((a, b) => Math.hypot(a.at.x - q.x, a.at.y - q.y) - Math.hypot(b.at.x - q.x, b.at.y - q.y)).map((o) => o.x) : []);
    // 🎯 an attempt on the map: on someone (from their card) or on nothing in particular (the 🎯 Try button)
    const tryHost = (q) => ({ d, parent: board, say, closed: () => draw(), done: (f, msg) => {
      expectReaction();
      if (q) { const list = mapPeople(); const mine = list.find((x) => x.id === q.id); if (mine && !mine.met) { mine.met = 1; savePeople(list); } }
      afterAct(msg);
    } });
    const tryHere = (q) => {
      const win = d.defaultView || window;
      const t = win.prompt(q ? 'What do you try with ' + q.n + '?\ne.g. persuade ' + q.n + ' to let you in · steal ' + q.n + '\'s key · arm-wrestle ' + q.n : 'What do you try?\ne.g. sneak past the guard · pick the lock · solve the riddle on the door', q ? 'persuade ' + q.n + ' to ' : '');
      const act = tryClean(t);
      if (act.length < 3) return;
      let stat = statGuess(act);
      if (stat < 0) stat = askStat(win, act);
      if (stat < 0) return;
      closeCard();
      startTry(act, stat, tryHost(q), q || null, mapPeople().map((x) => ({ ...x })));
    };
    const startFightHere = (q, n) => {
      closeCard();
      startFight(q, { d, parent: board, say, closed: () => draw(), done: (f, msg) => {
        expectReaction();
        const list = mapPeople();
        const mine = list.find((x) => x.id === q.id);
        if (mine && !mine.met) { mine.met = 1; savePeople(list); }
        afterAct(msg);
      } }, n > 1 ? gangOf(q).slice(0, n - 1) : []);
    };
    const pinPerson = (q, at) => { const list = mapPeople().slice(); list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: q.n, g: q.g || '', job: '', lore: 1, met: 1, c: q.c, x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 }); savePeople(list); };
    // Puts a few new random people on this map and returns who they are (nothing is redrawn here).
    const makePeople = () => {
      const meta = mapMeta();
      const list = mapPeople().slice();
      const want = Math.min(MAP_PEOPLE_MAX - list.filter((q) => !q.lore).length, meta.level === 'inside' ? 2 : meta.level === 'region' ? 3 : 4);
      const taken = mapNamesTaken();
      const tiles = getMap().tiles;
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !list.some((q) => Math.hypot(q.x - x, q.y - y) < 9) && Math.hypot(pos.x - x, pos.y - y) > 6;
      const added = [];
      for (let k = 0; k < want; k++) {
        const q = mapNewPerson(meta.theme, meta.level, taken);
        if (!q) break;
        let ok = false;
        for (let tries = 0; tries < 60 && !ok; tries++) { q.x = Math.round((6 + Math.random() * 88) * 10) / 10; q.y = Math.round((10 + Math.random() * 82) * 10) / 10; ok = free(q.x, q.y); }
        list.push(q); added.push(q.n + ' (' + q.job + ')');
      }
      if (added.length) savePeople(list);
      return added;
    };
    const addPeople = () => {
      const n = mapPeople().filter((q) => !q.lore).length;
      if (n >= MAP_PEOPLE_MAX) { say('This map already has ' + n + ' people. Click one and use 🗑 or 🧹 All to make room.'); return; }
      const added = makePeople();
      if (!added.length) { say('No free names left.'); return; }
      draw();
      say('👥 New here: ' + added.join(', ') + '. Click one – or walk up and press E – to talk.');
    };
    // 👥 Every map with places gets its people by itself, once (taking them off afterwards stays that way).
    // 🐾 a few creatures of the wild on this map (they fit its kind of place); returns who came
    const makeBeasts = (want) => {
      const rec = mapRec(mapStore());
      const biomes = mapBiomes(rec);
      if (!biomes.length) return null;
      const list = mapPeople().slice();
      const n0 = list.filter((q) => q.beast).length;
      want = Math.min(BEAST_MAX - n0, want || 3);
      const taken = mapNamesTaken();
      const tiles = getMap().tiles;
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !list.some((q) => Math.hypot(q.x - x, q.y - y) < 8) && Math.hypot(pos.x - x, pos.y - y) > 12;
      const added = [];
      let packOf = null;
      for (let k = 0; k < want; k++) {
        // wolves, goblins and the like come in packs: the second one is often of the same kind
        const q = packOf && Math.random() < 0.5 ? (() => { const t = mapNamesTaken(); const free2 = BEAST_NAMES.filter((x) => !t.has(x.toLowerCase())); if (!free2.length) return null; const nm = free2[Math.floor(Math.random() * free2.length)]; return { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36) + k, n: nm + ' the ' + packOf.k, beast: packOf.k, job: packOf.k, s: packOf.s, c: '#6b6f7a' }; })() : newBeast(biomes, taken);
        if (!q) break;
        taken.add(q.n.split(' ')[0].toLowerCase());
        packOf = BEAST_BY[q.beast];
        let ok = false;
        for (let tries = 0; tries < 60 && !ok; tries++) { q.x = Math.round((6 + Math.random() * 88) * 10) / 10; q.y = Math.round((10 + Math.random() * 82) * 10) / 10; ok = free(q.x, q.y); }
        list.push(q); added.push(beastLabel(q).split(' ')[0] + ' ' + q.n);
      }
      if (added.length) { savePeople(list); setMapMeta({ beastAt: Date.now() }); }
      return added;
    };
    // the first visit to a wild place, and later visits when few are left (after 10 minutes)
    const autoBeasts = () => {
      const rec = mapRec(mapStore());
      if (!rec || !(rec.tiles || []).length || !mapBiomes(rec).length) return;
      const have = (rec.people || []).filter((q) => q.beast).length;
      if (!rec.beastAt) makeBeasts(3);
      else if (have < 2 && Date.now() - rec.beastAt > 10 * 60 * 1000) makeBeasts(2);
    };
    const addBeasts = () => {
      const rec = mapRec(mapStore());
      if (!mapBiomes(rec).length) { say('🐾 Creatures live in the wild: forests, caves, swamps, mountains, plains, beaches, deserts, snow, ruins and dark lands. Name or describe this map like one (e.g. "Whisperwood Forest").'); return; }
      if (mapPeople().filter((q) => q.beast).length >= BEAST_MAX) { say('🐾 This map already has ' + BEAST_MAX + ' creatures. Click one and use 🗑 to make room.'); return; }
      const added = makeBeasts(2);
      draw();
      say(added && added.length ? '🐾 In the ' + mapBiomes(rec).join(' and ') + ': ' + added.join(', ') + '. Click one to fight, look or try something.' : 'No free names left.');
    };
    const autoPeople = () => {
      const st = mapStore();
      const rec = mapRec(st);
      if (!rec || rec.auto || !(rec.tiles || []).length) return;
      rec.auto = 1;
      GM_setValue('maps', st);
      if ((rec.people || []).some((q) => !q.lore)) return;
      if (rec.level === 'inside' && /house|home|cottage|hut|cabin|apartment|bedroom|\broom\b|flat\b/i.test(rec.name || '')) return; // nobody strange in a private home
      makePeople();
    };
    // 📚 The Lorebook's characters come onto the map by themselves the first time (each one once, on the map that is open).
    const rememberLore = (ans) => {
      const before = JSON.stringify(mapLooksKnown());
      const looks = {};
      for (const x of ans.people) if (x && x.n) looks[x.n.trim().toLowerCase()] = { a: String(x.a || ''), g: x.g || '' };
      loreMemSet(ans.people.map((x) => x.n), looks);
      return JSON.stringify(looks) !== before;
    };
    const scriptTooOld = () => { // '' when fine, else the version found
      const cd = readCastData() || (lb && lb.castData) || null;
      const v = cd && cd.sv ? String(cd.sv) : '';
      if (!v) return '';
      const [a, b] = v.split('.').map(Number);
      return a < 3 || (a === 3 && b < 19) ? v : '';
    };
    let castAsked = 0;
    let oldTold = false;
    const autoCast = () => {
      if (!mapUi || mapUi.el !== el || busyAsking || editing || Date.now() - castAsked < 90000) return;
      if (!getMap().tiles.length) return; // nothing to stand next to yet: asked as soon as the map has places
      castAsked = Date.now();
      const old = scriptTooOld();
      if (old && oldTold) return;
      if (old) { oldTold = true; say('Your NovelAI script is version ' + old + ' – import Story Illustrator 3.20.0 to get your Lorebook characters on the map.'); return; }
      askLorePeople().then((ans) => {
        if (!ans || !mapUi || mapUi.el !== el) return;
        const changed = rememberLore(ans);
        const st = mapStore();
        const rec = mapRec(st);
        const cd = readCastData() || (lb && lb.castData) || null;
        const hero = String((cd && cd.hero) || '').trim().toLowerCase();
        const sk0 = storyKey() || '';
        const done = new Set((((st.castAutoBy || {})[sk0]) || []).map((n) => String(n).toLowerCase()));
        for (const r of mapMine(st)) for (const q of r.people || []) if (q.lore) done.add(String(q.n).trim().toLowerCase());
        const added = [];
        if (rec && (rec.tiles || []).length) {
          const list = (rec.people || []).slice();
          for (const x of ans.people) {
            const key = String((x && x.n) || '').trim().toLowerCase();
            if (!key || key === hero || done.has(key)) continue;
            if (added.length >= 10) break;
            const home = rec.tiles.find((t) => String(t.n).toLowerCase().includes(key)); // "Bram's forge" → Bram stands at its door
            const at = home ? { x: Math.max(3, Math.min(97, doorOf(home).x + 4)), y: Math.max(4, Math.min(96, doorOf(home).y + 1)) } : spotFor(list);
            list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: x.n, g: x.g || '', job: '', lore: 1, c: MAP_COLORS[list.length % MAP_COLORS.length], x: at.x, y: at.y });
            added.push(x.n);
            done.add(key);
          }
          if (added.length) { rec.people = list; st.castAutoBy = st.castAutoBy || {}; st.castAutoBy[sk0] = [...done]; GM_setValue('maps', st); }
        }
        if (added.length || changed) draw();
        if (added.length) say('📚 From your Lorebook: ' + added.join(', ') + (added.length === 1 ? ' is' : ' are') + ' on this map now. Drag them where they belong – 📚 Cast picks who is on which map.');
      });
    };
    // 📚 The Lorebook's characters: pick who stands on this map.
    const spotFor = (list) => {
      const tiles = getMap().tiles;
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !list.some((q) => Math.hypot(q.x - x, q.y - y) < 9) && Math.hypot(pos.x - x, pos.y - y) > 6;
      let x = 50, y = 50;
      for (let tries = 0; tries < 60; tries++) { x = Math.round((6 + Math.random() * 88) * 10) / 10; y = Math.round((10 + Math.random() * 82) * 10) / 10; if (free(x, y)) break; }
      return { x, y };
    };
    const askLorePeople = () => new Promise((resolve) => {
      const id = 'p' + Date.now().toString(36);
      if (!sendCastRequest({ lorepeople: { id } })) { resolve(null); return; }
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = readMapAnswer(id);
        if (!ans && n < 16) return;
        clearInterval(timer);
        resolve(ans && Array.isArray(ans.people) ? ans : null);
      }, 250);
    });
    const pickCast = () => {
      closeCard();
      say('📚 Reading the characters of the Lorebook…');
      askLorePeople().then((ans) => {
        if (!mapUi || mapUi.el !== el) return;
        if (!ans) { say('The NovelAI script did not answer – import Story Illustrator 3.20.0 and keep its 🎨 Illustration panel open on the NovelAI page.'); return; }
        rememberLore(ans);
        draw(); // everyone already on the map (and you) now looks like their entry says
        const cd = readCastData() || (lb && lb.castData) || null;
        const hero = String((cd && cd.hero) || '').trim().toLowerCase();
        const all = ans.people.filter((x) => x && x.n && x.n.trim().toLowerCase() !== hero); // the protagonist is the blue dot
        if (!all.length) { say('The Lorebook has no character entries' + (hero ? ' besides ' + cd.hero : '') + ' yet.'); return; }
        selected = '';
        editor.textContent = '';
        editor.style.display = 'flex';
        const text = d.createElement('label');
        text.style.cssText = 'flex:1 1 100%;text-align:center;opacity:1;font-size:13px';
        text.textContent = '📚 Who of the Lorebook is on this map? Click a name to put it on the map or take it off.' + (ans.more ? ' (' + ans.more + ' more did not fit in the list.)' : '');
        editor.appendChild(text);
        const same = (q, x) => q.lore && q.n.trim().toLowerCase() === x.n.trim().toLowerCase();
        const chips = [];
        const paintChips = () => { const list = mapPeople(); for (const c of chips) c.b.classList.toggle('on', list.some((q) => same(q, c.x))); };
        const put = (x, list) => { const at = spotFor(list); list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: x.n, g: x.g || '', job: '', lore: 1, c: MAP_COLORS[list.length % MAP_COLORS.length], x: at.x, y: at.y }); };
        for (const x of all) {
          const b = mk(x.n, 'Put ' + x.n + ' on this map, or take ' + (x.g === 'f' ? 'her' : x.g === 'm' ? 'him' : 'them') + ' off', () => {
            let list = mapPeople().slice();
            if (list.some((q) => same(q, x))) list = list.filter((q) => !same(q, x)); else put(x, list);
            savePeople(list); draw(); editor.style.display = 'flex'; paintChips();
          });
          chips.push({ b, x });
          editor.appendChild(b);
        }
        editor.append(
          mk('＋ Everyone', 'Put all of them on this map', () => { const list = mapPeople().slice(); for (const x of all) if (!list.some((q) => same(q, x))) put(x, list); savePeople(list); draw(); editor.style.display = 'flex'; paintChips(); }),
          mk('✓ Done', 'Close this list', () => { editor.style.display = 'none'; say(HINT_GO); }));
        paintChips();
        say('📚 ' + all.length + ' character' + (all.length === 1 ? '' : 's') + ' in the Lorebook. Drag them where they belong; click one on the map to talk.');
      });
    };
    // ✨ The living map: the hour and the weather of the story show on the map, people stroll about and greet you.
    let alive = GM_getValue('mapAlive', true) !== false;
    let mood = mapMoodFromStory();
    const wander = new Map(); // where each person stands right now (they stroll around their spot)
    const sky = d.createElement('canvas');
    sky.className = 'nai-il-map-sky';
    sky.width = 240; sky.height = 200;
    const sctx = sky.getContext('2d');
    const badge = d.createElement('button');
    badge.type = 'button';
    badge.className = 'nai-il-map-mood';
    for (const ev of ['pointerdown', 'pointerup']) badge.addEventListener(ev, (e) => e.stopPropagation());
    const drops = [];
    let skyTimer = null;
    let flash = 0;
    const falling = () => alive && mapMeta().level !== 'inside' && /^(rain|storm|snow)$/.test(mood.sky);
    const paintSky = () => {
      sctx.globalCompositeOperation = 'source-over';
      sctx.clearRect(0, 0, 240, 200);
      if (!alive) return;
      const inside = mapMeta().level === 'inside';
      const fill = (c) => { if (c) { sctx.fillStyle = c; sctx.fillRect(0, 0, 240, 200); } };
      fill({ night: 'rgba(8,12,48,.64)', dusk: 'rgba(120,50,20,.30)', dawn: 'rgba(255,150,120,.16)', day: '' }[mood.time]);
      if (!inside) fill({ rain: 'rgba(40,50,70,.26)', storm: 'rgba(25,30,50,.40)', fog: 'rgba(214,219,228,.42)', snow: 'rgba(220,230,245,.16)', clear: '' }[mood.sky]);
      if (mood.time === 'night' || mood.time === 'dusk') { // 🏮 lantern light at every door and around you
        sctx.globalCompositeOperation = 'destination-out';
        const light = (x, y, r, a) => { const g = sctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); sctx.fillStyle = g; sctx.beginPath(); sctx.arc(x, y, r, 0, 7); sctx.fill(); };
        for (const t of shown || []) { const at = doorOf(t); light(at.x * 2.4, at.y * 2 - 4, 24, 0.7); }
        light(pos.x * 2.4, pos.y * 2, 30, 0.85);
        sctx.globalCompositeOperation = 'source-over';
      }
      if (falling()) {
        const snow = mood.sky === 'snow';
        const want = snow ? 60 : mood.sky === 'storm' ? 110 : 80;
        while (drops.length < want) drops.push({ x: Math.random() * 260 - 10, y: Math.random() * 200, v: snow ? 0.5 + Math.random() * 0.8 : 5 + Math.random() * 3, w: Math.random() * 6 });
        drops.length = want;
        sctx.strokeStyle = 'rgba(200,218,255,.6)'; sctx.fillStyle = 'rgba(255,255,255,.85)'; sctx.lineWidth = 1;
        sctx.beginPath();
        for (const p of drops) {
          if (snow) { p.y += p.v; p.w += 0.05; p.x += Math.sin(p.w) * 0.35; sctx.fillRect(p.x, p.y, 1.6, 1.6); }
          else { p.y += p.v; p.x -= p.v * 0.22; sctx.moveTo(p.x, p.y); sctx.lineTo(p.x + 1.2, p.y - 5); }
          if (p.y > 204 || p.x < -12) { p.y = -6; p.x = Math.random() * 270 - 10; }
        }
        if (!snow) sctx.stroke();
        if (mood.sky === 'storm') { if (flash > 0) { flash--; sctx.fillStyle = 'rgba(255,255,255,' + (0.12 * flash) + ')'; sctx.fillRect(0, 0, 240, 200); } else if (Math.random() < 0.006) flash = 3; }
      }
    };
    const showMood = () => {
      const inside = mapMeta().level === 'inside';
      badge.textContent = alive ? [MAP_MOOD_LABEL[mood.time], inside ? '' : MAP_MOOD_LABEL[mood.sky]].filter(Boolean).join(' · ') : '✨ off';
      badge.title = alive ? 'The hour and the weather are read from the latest text of the story. Click to switch the living map off (no light, weather, strolling or greetings)' : 'Click to switch the living map on: the hour and weather of the story, people strolling and greeting you';
      if (falling() && !skyTimer) skyTimer = view0.setInterval(paintSky, 50);
      if (!falling() && skyTimer) { view0.clearInterval(skyTimer); skyTimer = null; drops.length = 0; }
      paintSky();
    };
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      alive = !alive;
      GM_setValue('mapAlive', alive);
      if (!alive) { wander.clear(); draw(); } else showMood();
      say(alive ? '✨ The living map is on: ' + (badge.textContent || 'day') + ' – read from the story.' : 'The living map is off.');
    });
    const moodTick = () => { const now = mapMoodFromStory(); if (now.time !== mood.time || now.sky !== mood.sky) { mood = now; showMood(); } };
    // people stroll a few steps around their spot (not while you stand next to them, drag them or have their card open)
    const stroll = () => {
      if (!alive || !mapUi || mapUi.el !== el) return;
      const tiles = getMap().tiles;
      for (const q of peopleNow) {
        if (card && card.dataset.id === q.id) continue;
        const b = [...board.querySelectorAll('.nai-il-map-npc')].find((x) => x.dataset.id === q.id);
        if (!b || b.classList.contains('drag')) continue;
        let x, y;
        if (q.temp) { // with you: comes along when you walk away
          const cur = wander.get(q.id) || q;
          x = Math.max(3, Math.min(97, pos.x + q.ox)); y = Math.max(4, Math.min(96, pos.y + q.oy));
          if (Math.hypot(cur.x - x, cur.y - y) < 2.5) continue;
        } else {
          if (Math.random() > 0.3 || (nearNpc && nearNpc.id === q.id)) continue;
          x = Math.max(3, Math.min(97, q.x + (Math.random() * 2 - 1) * 4.5)); y = Math.max(4, Math.min(96, q.y + (Math.random() * 2 - 1) * 4.5));
        }
        if (!q.temp && tiles.some((t) => { const r = rectOf(t); return x > r.x - 1 && x < r.x + r.w + 1 && y > r.y - 1 && y < r.y + r.h + 2; })) continue;
        const from = wander.get(q.id) || q;
        b._dir = facing(x - from.x, y - from.y);
        b._walkUntil = Date.now() + 1500;
        wander.set(q.id, { x, y });
        b.classList.add('stroll');
        b.style.left = x + '%';
        b.style.top = y + '%';
      }
      findNear();
    };
    const strollTimer = view0.setInterval(stroll, 1700);
    let bubble = null;
    const greet = (q) => {
      if (!alive || editing) return;
      if (bubble) bubble.remove();
      const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
      const special = mapMeta().level !== 'inside' && MAP_HELLO[mood.sky] ? MAP_HELLO[mood.sky] : MAP_HELLO[mood.time];
      const line = special && Math.random() < 0.5 ? pickOf(special) : pickOf(q.met ? MAP_HELLO.met : q.lore ? MAP_HELLO.lore : MAP_HELLO.fresh);
      const at = wander.get(q.id) || q;
      const mine = bubble = d.createElement('div');
      mine.className = 'nai-il-map-say';
      mine.textContent = line;
      mine.style.left = Math.max(8, Math.min(92, at.x)) + '%';
      mine.style.top = at.y + '%';
      board.appendChild(mine);
      view0.setTimeout(() => { mine.remove(); if (bubble === mine) bubble = null; }, 2600);
    };
    // 🧍 sprites
    const spriteCanvas = () => { const c = d.createElement('canvas'); c.width = 16; c.height = 20; return c; };
    const lookOf = (q) => { const hint = q.lore ? mapHintFor(q.n) : { a: '', g: '' }; return mapSpriteLook(q.n, q.g || hint.g, q.lore ? '' : q.job, hint.a, q.c, false); };
    const heroLook = () => {
      const cd = readCastData() || (lb && lb.castData) || null;
      const name = (cd && cd.hero) || '';
      const hint = mapHintFor(name);
      const look = mapSpriteLook(name || 'you', hint.g, '', hint.a, '#f1ead8', true);
      look.pants = '#2f4a8a';
      return look;
    };
    const facing = (dx, dy) => (Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    const spriteTick = () => {
      if (!mapUi || mapUi.el !== el) return;
      const now = Date.now(), ph = 1 + (Math.floor(now / 170) % 2);
      for (const b of board.querySelectorAll('.nai-il-map-npc')) {
        const going = b._walkUntil > now;
        let dir = going ? b._dir : 'down';
        if (!going && nearNpc && nearNpc.id === b.dataset.id) dir = facing(pos.x - parseFloat(b.style.left), pos.y - parseFloat(b.style.top)); // turns to you
        const key = dir + (going ? ph : 0);
        if (b._drawn !== key && b._look && b.firstChild) { b._drawn = key; mapSpriteDraw(b.firstChild, b._look, dir, going ? ph : 0); }
      }
      if (portal && portal.firstChild) { const pp = Math.floor(now / 420) % 2; if (portal._ph !== pp) { portal._ph = pp; portalPaint(portal.firstChild, pp); } }
      const going = now - (player._walkAt || 0) < 150;
      const key = (player._dir || 'down') + (going ? ph : 0);
      if (player._drawn !== key && player._look) { player._drawn = key; mapSpriteDraw(player.firstChild, player._look, player._dir || 'down', going ? ph : 0); }
    };
    const spriteTimer = view0.setInterval(spriteTick, 85);
    // 🌀 The way out: every place and every building has a portal that leads to the map around it.
    let portal = null;
    let nearPortal = false;
    const portalAt = () => ({ x: 50, y: mapThemeOf(mapMeta().theme).sea ? 76 : 94.5 });
    const portalPaint = (cv, ph) => {
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 16, 16);
      const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w || 1, h || 1); };
      px('#1c1a22', 2, 1, 12, 15); px('#1c1a22', 3, 0, 10, 1);
      px('#8d9299', 3, 1, 10, 14); px('#b9bcc2', 4, 1, 8, 1); px('#6f7780', 3, 14, 10, 1);
      px('#1b1440', 5, 3, 6, 12);
      const swirl = ph ? ['#7fd0ff', '#b79ae8', '#5c7cff'] : ['#b79ae8', '#5c7cff', '#7fd0ff'];
      px(swirl[0], 5, 3, 6, 4); px(swirl[1], 5, 7, 6, 4); px(swirl[2], 5, 11, 6, 4);
      px('#ffffff', ph ? 6 : 9, ph ? 5 : 8); px('#ffffff', ph ? 9 : 6, ph ? 12 : 13);
    };
    const leaveText = () => {
      const meta = mapMeta();
      const named = !!meta.parent && meta.name;
      return meta.level === 'inside' ? (named ? 'Leave ' + meta.name : 'Go outside') : (named ? 'Leave ' + meta.name : 'Leave this place');
    };
    const leave = () => {
      if (editing) return;
      const meta = mapMeta();
      const named = !!meta.parent && meta.name;
      const the = named && !/'s\b|^the /i.test(meta.name) && meta.level === 'inside' ? 'the ' : '';
      let text = meta.level === 'inside' ? (named ? 'leave ' + the + meta.name + ' and step outside' : 'step outside') : (named ? 'leave ' + meta.name + ' and head out into the lands around it' : 'leave this place and head out into the lands around it');
      const story = vnInputMode() === 'storyteller';
      if (story) text = 'You ' + text + '.';
      const ctl = findTurnControls(liveViewer());
      const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
      closeCard();
      if (!sendLively(text, kind, { event: text.replace(/^You /, '').replace(/\.$/, '') })) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open on the NovelAI page.'); return; }
      expectReaction();
      const problem = mapZoomOut(); // the map around it (made the first time)
      if (problem) { say(problem); return; }
      const m = getMap();
      const door = m.tiles.find((t) => t.sub === meta.id);
      if (door) { m.here = ''; setMap(m); movePlayerTo(door); } // you stand in front of where you came out
      { const out = mapMeta(); tellPlace(out.name, out.desc); } // outside again: the place around it
      selected = ''; editor.style.display = 'none';
      draw();
      say('🌀 ' + (named ? 'You leave ' + meta.name + '.' : 'You step outside.') + ' The story continues…');
      if (flips) afterAct('🌀 ' + (named ? 'You leave ' + meta.name + '.' : 'You step outside.'));
    };
    const drawPortal = () => {
      portal = null;
      nearPortal = false;
      if (!MAP_WIDER[mapMeta().level]) return; // a region is the outermost map
      const at = portalAt();
      const b = d.createElement('div');
      b.className = 'nai-il-map-portal';
      b.style.left = at.x + '%';
      b.style.top = at.y + '%';
      b.dataset.name = '🌀 ' + leaveText();
      b.title = 'The way out: ' + leaveText() + ' – it is sent as your turn and the map around this one opens.\nClick it, or walk up and press E';
      const cv2 = d.createElement('canvas');
      cv2.width = 16; cv2.height = 16;
      b.appendChild(cv2);
      portalPaint(cv2, 0);
      for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
      b.addEventListener('click', (e) => { e.stopPropagation(); leave(); });
      board.appendChild(b);
      portal = b;
    };
    // Who the story says is with you right now also stands on the map, next to you – on whatever map you are.
    let peopleNow = [];
    const presentNames = () => { const cd = readCastData() || (lb && lb.castData) || null; return cd ? (cd.c || []).map((c) => String((c && c.n) || '').trim()).filter(Boolean).join('|') + '~' + (cd.hero || '') : ''; };
    let presentSig = presentNames();
    const presentPeople = (residents) => {
      const cd = readCastData() || (lb && lb.castData) || null;
      if (!cd) return [];
      const hero = String(cd.hero || '').trim().toLowerCase();
      const out = [];
      for (const c of cd.c || []) {
        const n = String((c && c.n) || '').trim();
        const key = n.toLowerCase();
        if (!n || key === hero || residents.some((q) => String(q.n).trim().toLowerCase() === key) || out.some((q) => q.n.toLowerCase() === key)) continue;
        const k = out.length, row = Math.floor(k / 2);
        const ox = (k % 2 ? 1 : -1) * (4.5 + row * 3.5), oy = 1.5 - row * 3.5;
        out.push({ id: 'here:' + key, n, g: mapHintFor(n).g || mapLookFromText(c.l).g, job: '', lore: 1, temp: 1, met: 1, ox, oy, c: MAP_COLORS[(k + 2) % MAP_COLORS.length],
          x: Math.max(3, Math.min(97, pos.x + ox)), y: Math.max(4, Math.min(96, pos.y + oy)) });
        if (out.length >= 6) break;
      }
      return out;
    };
    const drawPeople = () => {
      nearNpc = null;
      closeCard();
      const residents = mapPeople();
      peopleNow = residents.concat(presentPeople(residents));
      presentSig = presentNames();
      for (const q of peopleNow) {
        const b = d.createElement('div');
        b.className = 'nai-il-map-npc' + (q.met ? ' met' : '') + (q.lore ? ' lore' : '') + (q.temp ? ' with' : '') + (q.foe ? ' foe' : '') + (q.beast ? ' beast' : '') + (questFor(q) ? ' goal' : '');
        b.dataset.id = q.id;
        b.dataset.name = q.n;
        b.style.left = q.x + '%';
        b.style.top = q.y + '%';
        b.appendChild(spriteCanvas());
        if (q.beast) b.appendChild(Object.assign(d.createElement('span'), { className: 'emo', textContent: (BEAST_BY[q.beast] || {}).icon || '🐾' }));
        b._look = lookOf(q);
        b._walkUntil = 0;
        b._dir = 'down';
        b.title = q.n + ' – ' + (q.beast ? beastLabel(q) + ' · ' + CLASSES.find((c) => c.id === BEAST_BY[q.beast].cls).n + ' (💪 ' + q.s + ')' : q.foe ? '⚔ ' + q.job + ' (quest enemy, 💪 ' + (q.s || 1) + ')' : q.temp ? 'with you in this scene' : q.lore ? 'from the Lorebook' : q.job) + '\nClick to ' + (q.foe ? 'fight, talk or look' : 'talk or look') + ' · drag to ' + (q.temp ? 'leave them here' : 'move');
        let start = null;
        b.addEventListener('click', (e) => e.stopPropagation());
        b.addEventListener('pointerdown', (e) => {
          if (e.button) return;
          e.preventDefault(); e.stopPropagation();
          const r = board.getBoundingClientRect();
          const at0 = wander.get(q.id) || q; // where they stand right now
          start = { px: e.clientX, py: e.clientY, x: at0.x, y: at0.y, w: r.width, h: r.height, moved: false };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        });
        b.addEventListener('pointermove', (e) => {
          if (!start) return;
          const dx = e.clientX - start.px, dy = e.clientY - start.py;
          if (!start.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
          start.moved = true;
          closeCard();
          b.classList.add('drag');
          q.x = Math.max(2, Math.min(98, start.x + (dx / start.w) * 100));
          q.y = Math.max(3, Math.min(97, start.y + (dy / start.h) * 100));
          b.style.left = q.x + '%';
          b.style.top = q.y + '%';
        });
        const end = (e) => {
          if (!start) return;
          const moved = start.moved;
          start = null;
          e.stopPropagation();
          b.classList.remove('drag');
          if (moved && q.temp) { pinPerson(q, q); draw(); say('📌 ' + q.n + ' stays on this map now.'); return; } // dropped somewhere: lives here
          if (moved) {
            wander.delete(q.id);
            const list = mapPeople();
            const mine = list.find((x) => x.id === q.id);
            if (mine) { mine.x = Math.round(q.x * 10) / 10; mine.y = Math.round(q.y * 10) / 10; savePeople(list); }
            findNear();
            return;
          }
          if (e.type === 'pointercancel') return;
          if (card && card.dataset.id === q.id) { closeCard(); return; }
          openCard(q, b);
          card.dataset.id = q.id;
        };
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', end);
        board.appendChild(b);
      }
    };

    function draw() {
      const m = getMap();
      fillPick();
      fillLook();
      fillCrumbs();
      usePreset();
      if (mapUi && mapUi.shownMap !== mapMeta().id) { mapUi.shownMap = mapMeta().id; fTown.value = mapMeta().desc; } // another map: its own description
      board.textContent = '';
      board.appendChild(cv);
      shown = m.tiles;
      nearTile = null;
      enter.style.display = 'none';
      paint();
      showPicture();
      if (!m.tiles.length) {
        const e = d.createElement('div');
        e.className = 'nai-il-map-empty';
        const st0 = mapStore(), meta0 = mapMeta();
        if (!meta0.parent && meta0.level !== 'inside') { // a story's first map
          const txt = d.createElement('div');
          txt.textContent = 'This story has no map yet.';
          const row = d.createElement('div');
          row.className = 'row';
          const bAi = mk('✨ Let the AI build it from the Lorebook and the story', 'The AI reads the places and the world of your Lorebook and the story text, decides whether this is a region or one place, picks the look and lays out the places', () => startMap());
          bAi.classList.add('on');
          row.appendChild(bAi);
          for (const r of mapOthers(st0).slice(-4)) row.appendChild(mk('📥 Copy "' + r.name + '" (' + (r.tiles || []).length + ' places) from another story', 'Puts a copy of that map into this story; the other story keeps its own', () => {
            const st1 = mapStore();
            const top = mapCopyTree(st1, r.id);
            if (top) { st1.list = st1.list.filter((x) => !(mapMine(st1).includes(x) && x.id !== top.id && !x.parent && !(x.tiles || []).length && !st1.list.some((y) => y.parent === x.id))); useMap(st1, top.id); }
            draw();
            say('📥 "' + r.name + '" was copied into this story.');
          }));
          const more = d.createElement('div');
          more.style.cssText = 'margin-top:12px;font-size:12px;opacity:.85';
          more.textContent = 'Or describe the place in the second box and press ✨ Build – or add places one by one with ＋ Add.';
          e.append(txt, row, more);
          board.appendChild(e);
        } else {
        e.textContent = 'No places yet. Describe the whole town in the second box and press ✨ Build town – or add places one by one: type a name (Selka\'s house, Blacksmith, Tavern…), optionally a short description, and press ＋ Add. Drag a place to move it; a click on it sends "go to …" to your story.';
        board.appendChild(e);
        }
      }
      for (const t of m.tiles) {
        const side = MAP_SIZES[t.s] || MAP_SIZES.m;
        const b = d.createElement('div');
        b.className = 'nai-il-map-tile' + (m.here === t.id ? ' here' : '');
        b.dataset.id = t.id;
        b.style.setProperty('--c', t.c || MAP_COLORS[0]);
        b.style.width = side + '%';
        b.style.left = t.x + '%';
        b.style.top = t.y + '%';
        if (editing && selected === t.id) b.style.outline = '3px dashed #fff';
        b.title = (editing ? 'Click to edit · drag to move' : 'Click to go to ' + t.n + ' · drag to move') + (t.d ? '\n' + t.d : '');
        const ic = d.createElement('span'); ic.className = 'ic'; ic.textContent = t.ic || '📍';
        const nm = d.createElement('span'); nm.className = 'nm'; nm.textContent = t.n;
        b.append(ic, nm);
        if (m.here === t.id) { const p = d.createElement('span'); p.className = 'pin'; p.textContent = '📍'; p.title = 'You are here'; b.appendChild(p); }
        { const bz = bizGet(); if (bz && bz.at && bz.at.tile === t.id && bz.at.map === mapMeta().id) { const p = d.createElement('span'); p.className = 'biz'; p.textContent = bizKind(bz).icon; p.title = bz.name + ' – your ' + bizKind(bz).n.toLowerCase(); b.appendChild(p); } }
        if (MAP_DEEPER[mapMeta().level]) { // 🔍 the map inside this place
          const z = d.createElement('span');
          z.className = 'zoom' + (t.sub ? ' has' : '');
          z.textContent = '🔍';
          z.title = t.sub ? 'Open the map inside ' + t.n : 'Make a map of the inside of ' + t.n;
          for (const ev of ['pointerdown', 'pointerup', 'pointermove']) z.addEventListener(ev, (e) => e.stopPropagation());
          z.addEventListener('click', (e) => {
            e.stopPropagation();
            const fresh = !t.sub;
            const problem = mapZoomIn(t.id);
            selected = ''; editor.style.display = 'none';
            const lv = mapMeta().level;
            say(problem || (fresh ? 'A new map for the inside of ' + t.n + '. Add ' + (lv === 'inside' ? 'its rooms' : 'its places') + ' – or describe it and press ✨. 🔎 Zoom out goes back.' : 'Inside ' + t.n + '. 🔎 Zoom out goes back.'));
            draw();
          });
          b.appendChild(z);
        }
        // drag to move, click to go (or to edit)
        let start = null;
        b.addEventListener('pointerdown', (e) => {
          if (e.button) return;
          e.preventDefault();
          const r = board.getBoundingClientRect();
          start = { px: e.clientX, py: e.clientY, x: t.x, y: t.y, w: r.width, h: r.height, moved: false, bw: b.offsetWidth, bh: b.offsetHeight };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        });
        b.addEventListener('pointermove', (e) => {
          if (!start) return;
          const dx = e.clientX - start.px, dy = e.clientY - start.py;
          if (!start.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
          start.moved = true;
          b.classList.add('drag');
          t.x = Math.max(0, Math.min(100 - (start.bw / start.w) * 100, start.x + (dx / start.w) * 100));
          t.y = Math.max(0, Math.min(100 - (start.bh / start.h) * 100, start.y + (dy / start.h) * 100));
          b.style.left = t.x + '%';
          b.style.top = t.y + '%';
          queuePaint(); // the building and its road follow
        });
        const end = (e) => {
          if (!start) return;
          const moved = start.moved;
          start = null;
          b.classList.remove('drag');
          if (moved) {
            const mm = getMap();
            const tt = mm.tiles.find((x) => x.id === t.id);
            if (tt) { tt.x = Math.round(t.x * 10) / 10; tt.y = Math.round(t.y * 10) / 10; setMap(mm); }
            queuePaint();
            return;
          }
          if (e.type === 'pointercancel') return;
          if (deleting) { askRemove(t); return; }
          if (editing) { openEditor(t.id); return; }
          visit(t);
        };
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', end);
        board.appendChild(b);
      }
      wander.clear();
      placePlayer(); // where you stand decides where the people with you stand
      if (!editing) { autoPeople(); autoBeasts(); }
      drawPeople();
      drawPortal();
      board.append(sky, player, enter, badge, stats, questBox, loreBtn);
      showQuests();
      showChest();
      if (fight && fight.host.parent === board) board.appendChild(fight.el); // a fight in progress stays on the redrawn board
      if (gearBox && gearBox.parent === board) board.appendChild(gearBox.el); // and so does the open gear card
      if (ideasBox && ideasBox._parent === board) board.appendChild(ideasBox); // …and the 🎲 ideas
      if (wb && !wb.el.isConnected) board.appendChild(wb.el); // …and the 🌍 world builder
      if (findBox && !findBox.isConnected) board.appendChild(findBox); // …and the 🔍 places found in the story
      showStats();
      placePlayer();
      showMood();
      findNear();
    }
    // 🔵 The player: a dot for the protagonist. Arrow keys (or W A S D) walk it, a click on open ground sends it there;
    // next to a place, E goes to that place – the same as clicking the place.
    const player = d.createElement('div');
    player.className = 'nai-il-map-player';
    player.appendChild(spriteCanvas());
    const enter = d.createElement('button');
    enter.type = 'button';
    enter.className = 'nai-il-map-enter';
    enter.style.display = 'none';
    const pos = { x: 50, y: 86, map: '' };
    let nearTile = null;
    let walkTo = null;
    const held = new Set();
    let walking = null;
    const rectOf = (t) => { const w = MAP_SIZES[t.s] || MAP_SIZES.m; return { x: t.x, y: t.y, w, h: w * 1.2 }; };
    const doorOf = (t) => { const r = rectOf(t); return { x: Math.max(2, Math.min(98, r.x + r.w / 2)), y: Math.max(3, Math.min(97, r.y + r.h + 2.5)) }; };
    const placePlayer = () => {
      const meta = mapMeta();
      if (pos.map !== meta.id) { // another map: stand where this map remembers, or at the place you are in, or at the entrance
        const rec = mapRec(mapStore());
        const m = getMap();
        const here = m.tiles.find((t) => t.id === m.here);
        const at = rec && typeof rec.px === 'number' ? { x: rec.px, y: rec.py } : here ? doorOf(here) : { x: 50, y: mapThemeOf(meta.theme).sea ? 68 : 85 };
        pos.x = at.x; pos.y = at.y; pos.map = meta.id; walkTo = null;
      }
      player.style.left = pos.x + '%';
      player.style.top = pos.y + '%';
      const cd = readCastData() || (lb && lb.castData) || null;
      player.title = ((cd && cd.hero) || 'You') + ' – arrow keys walk, E goes to the place next to you';
      player.dataset.name = (cd && cd.hero) || '';
      player._look = heroLook();
      player._drawn = '';
      spriteTick();
    };
    const findNear = () => {
      let best = null, bestD = 4.2; // how close counts as "next to it"
      for (const t of shown) {
        const r = rectOf(t);
        const dx = Math.max(r.x - pos.x, 0, pos.x - (r.x + r.w)), dy = Math.max(r.y - pos.y, 0, pos.y - (r.y + r.h)) / 1.2;
        const dist = Math.hypot(dx, dy);
        if (dist < bestD) { bestD = dist; best = t; }
      }
      // a person right next to you comes before the place
      let who = null, whoD = 4.6;
      for (const q of peopleNow) { if (q.temp) continue; /* someone walking with you is always close: click them instead */ const at = wander.get(q.id) || q; const dist = Math.hypot(at.x - pos.x, (at.y - pos.y) / 1.2); if (dist < whoD) { whoD = dist; who = q; } }
      if (who) best = null;
      const pa = portal ? portalAt() : null;
      const atPortal = !!pa && !who && Math.hypot(pa.x - pos.x, (pa.y - 2 - pos.y) / 1.2) < 4.2;
      if (atPortal) best = null;
      if ((best && best.id) !== (nearTile && nearTile.id) || (who && who.id) !== (nearNpc && nearNpc.id) || atPortal !== nearPortal) {
        nearPortal = atPortal;
        if (portal) portal.classList.toggle('near', atPortal);
        if (who && (!nearNpc || nearNpc.id !== who.id)) greet(who);
        nearTile = best;
        nearNpc = who;
        for (const el2 of board.querySelectorAll('.nai-il-map-tile')) el2.classList.toggle('near', !!best && el2.dataset.id === best.id);
        for (const el2 of board.querySelectorAll('.nai-il-map-npc')) el2.classList.toggle('near', !!who && el2.dataset.id === who.id);
        if (who && !editing) { enter.textContent = 'E · Talk to ' + who.n; enter.style.display = ''; }
        else if (atPortal && !editing) { enter.textContent = 'E · ' + leaveText(); enter.style.display = ''; }
        else if (best && !editing) { enter.textContent = 'E · ' + (mapMeta().level === 'region' ? 'Travel to ' : 'Go to ') + best.n; enter.style.display = ''; } else enter.style.display = 'none';
      }
      placeEnter();
    };
    // the "E · …" prompt floats above your head (below it near the top edge), so it never hides a place or the portal
    const placeEnter = () => { enter.style.left = Math.max(9, Math.min(91, pos.x)) + '%'; enter.style.top = (pos.y < 16 ? pos.y + 9 : pos.y - 7) + '%'; };
    const savePlayer = () => { if (pos.map === mapMeta().id) { const st = mapStore(); const rec = mapRec(st); const x = Math.round(pos.x * 10) / 10, y = Math.round(pos.y * 10) / 10; if (rec && (rec.px !== x || rec.py !== y)) { rec.px = x; rec.py = y; GM_setValue('maps', st); } } };
    const movePlayerTo = (t) => { const at = doorOf(t); pos.x = at.x; pos.y = at.y; pos.map = mapMeta().id; walkTo = null; placePlayer(); savePlayer(); };
    const step = () => {
      const sp = 0.72; // % of the width per tick
      let dx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), dy = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      if (dx || dy) walkTo = null;
      else if (walkTo) { const tx = walkTo.x - pos.x, ty = (walkTo.y - pos.y) / 1.2, dist = Math.hypot(tx, ty); if (dist < sp) { pos.x = walkTo.x; pos.y = walkTo.y; walkTo = null; } else { dx = tx / dist; dy = ty / dist; } }
      if (!dx && !dy) { view0.clearInterval(walking); walking = null; savePlayer(); return; } // (the timer lives in the map's own window)
      const len = Math.hypot(dx, dy) || 1;
      pos.x = Math.max(1.5, Math.min(98.5, pos.x + (dx / len) * sp));
      pos.y = Math.max(2, Math.min(98, pos.y + (dy / len) * sp * 1.2));
      player._dir = facing(dx, dy);
      player._walkAt = Date.now();
      player.style.left = pos.x + '%';
      player.style.top = pos.y + '%';
      if (alive && !skyTimer && (mood.time === 'night' || mood.time === 'dusk')) paintSky(); // your lantern comes along
      findNear();
    };
    const startWalking = () => { if (!walking) walking = view0.setInterval(step, 30); };
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    const typing = (e) => { const t = e.target; return !!(t && t.closest && el.contains(t) && t.closest('input, textarea, select, [contenteditable="true"]')); };
    const onWalkKey = (e) => {
      if (!mapUi || mapUi.el !== el || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      if (fight && fight.host.d === d && board.contains(fight.el)) { // ⚔️ a fight takes the keys: 1 2 3 choose, Enter continues
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat) fightKey(e);
        return;
      }
      const dir = KEYS[e.key] || KEYS[String(e.key).toLowerCase()];
      if (dir) {
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown') { held.add(dir); startWalking(); } else held.delete(dir);
        return;
      }
      if (String(e.key).toLowerCase() === 'e') {
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat && !editing) { if (chestNear()) openChest(); else if (nearNpc) personSend(nearNpc, 'talk'); else if (nearPortal) leave(); else if (nearTile) visit(nearTile); }
      }
      if (flips && String(e.key).toLowerCase() === 'm') { // 🖥 one screen: M flips between the map and the scene
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat) afterAct('');
      }
    };
    d.addEventListener('keydown', onWalkKey, true);
    d.addEventListener('keyup', onWalkKey, true);
    view0.addEventListener('blur', () => held.clear());
    enter.addEventListener('click', (e) => { e.stopPropagation(); if (editing) return; if (nearNpc) personSend(nearNpc, 'talk'); else if (nearPortal) leave(); else if (nearTile) visit(nearTile); });
    for (const ev of ['pointerdown', 'pointerup']) enter.addEventListener(ev, (e) => e.stopPropagation());
    board.addEventListener('click', (e) => { // a click on open ground: walk there
      if (e.target !== board && e.target !== cv) return;
      if (card) { closeCard(); return; }
      const r = board.getBoundingClientRect();
      walkTo = { x: Math.max(1.5, Math.min(98.5, ((e.clientX - r.left) / r.width) * 100)), y: Math.max(2, Math.min(98, ((e.clientY - r.top) / r.height) * 100)) };
      startWalking();
    });
    // the board keeps one shape (6 wide, 5 high) on every screen, so places stay where they were put
    const stage = d.createElement('div');
    stage.className = 'nai-il-map-stage';
    stage.appendChild(board);
    const fit = () => {
      const aw = stage.clientWidth, ah = stage.clientHeight;
      if (!aw || !ah) return;
      const w = Math.floor(Math.min(aw, ah * 1.2, 1200));
      board.style.width = w + 'px';
      board.style.height = Math.floor(w / 1.2) + 'px';
      queuePaint();
    };
    try { new view0.ResizeObserver(fit).observe(stage); } catch (e) { view0.addEventListener('resize', fit); }
    // 📖 Story: the picture, the story text and your turn right beside the map – no need to go back to the NovelAI page.
    let storyOn = GM_getValue('mapStory', null);
    if (storyOn === null) storyOn = !!win || view0.innerWidth >= 760;
    const main = d.createElement('div');
    main.className = 'nai-il-map-main';
    const side = d.createElement('div');
    side.className = 'nai-il-map-story';
    for (const ev of ['keydown', 'keyup', 'keypress']) side.addEventListener(ev, (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    const picBox = d.createElement('div');
    picBox.className = 'pic';
    const picImg = d.createElement('img');
    picImg.alt = '';
    picImg.title = 'Click to make the picture larger or smaller';
    picImg.style.display = 'none';
    picImg.addEventListener('click', () => picBox.classList.toggle('big'));
    const picChip = d.createElement('div');
    picChip.className = 'chip';
    picBox.append(picImg, picChip);
    const logBox = d.createElement('div');
    logBox.className = 'log';
    const turnBox = d.createElement('textarea');
    turnBox.placeholder = 'What do you do? Enter sends · Shift+Enter makes a new line';
    const turnRow = d.createElement('div');
    turnRow.className = 'row';
    const quickRow = d.createElement('div');
    quickRow.className = 'row';
    const storyMode = () => vnInputMode() === 'storyteller';
    const sendStory = (text, kind) => {
      const ctl = findTurnControls(liveViewer());
      if (!ctl) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open on the NovelAI page.'); return false; }
      if (!ctl.buttons[kind]) kind = ctl.buttons.do ? 'do' : ctl.buttons.write ? 'write' : kind;
      if (!sendTurn(liveViewer(), text, kind)) { say(text.trim() ? 'The NovelAI script has no "' + kind + '" button – update it.' : 'Can\'t find NovelAI\'s Send button.'); return false; }
      say(text.trim() ? '✍️ Sent – the story continues…' : '▶ Continuing the story…');
      expectReaction();
      return true;
    };
    const sendBox = (kind) => { const t = turnBox.value.trim(); if (!t) { turnBox.focus(); return; } if (sendStory(t, kind)) turnBox.value = ''; };
    const kindBtns = {};
    for (const [kind, label, tip] of [['do', 'Do', 'Something you do: "open the door"'], ['say', 'Say', 'Something you say: "Hello, who are you?"'], ['story', 'Story', 'Something that happens in the story'], ['write', 'Write', 'Write what happens next']]) {
      kindBtns[kind] = mk(label, tip, () => sendBox(kind));
      turnRow.appendChild(kindBtns[kind]);
    }
    kindBtns.do.classList.add('primary'); kindBtns.write.classList.add('primary');
    turnRow.append(
      mk('▶ Continue', 'Let the story go on without a turn of yours', () => sendStory('', 'do')),
      mk('🔄 Picture', 'Draw the picture of this scene again', () => {
        const b = scriptButton(configRoot(liveViewer()), SCRIPT_BUTTONS.generate);
        if (b) { b.click(); say('🔄 Drawing it again…'); } else say('Can\'t find the 🎨 Illustration controls on the NovelAI page – open that panel once.');
      }));
    for (const [label, doText, tellText] of [['👀 Look around', 'look around', 'You look around.'], ['👂 Listen', 'stop and listen', 'You stop and listen.'], ['⏳ Wait', 'wait a moment', 'You wait a moment.']])
      quickRow.appendChild(mk(label, 'Sends "' + doText + '" as your turn', () => sendStory(storyMode() ? tellText : doText, storyMode() ? 'write' : 'do')));
    turnBox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendBox(storyMode() ? 'write' : 'do'); }
    });
    side.append(picBox, logBox, quickRow, turnBox, turnRow);
    let shownPic = '', shownLog = '', shownBlocks = -1;
    const storyRefresh = () => {
      if (!storyOn || flips || !mapUi || mapUi.el !== el) return;
      const story = storyMode();
      kindBtns.do.style.display = kindBtns.say.style.display = kindBtns.story.style.display = story ? 'none' : '';
      kindBtns.write.style.display = story ? '' : 'none';
      turnBox.placeholder = (story ? 'What happens next?' : 'What do you do?') + ' Enter sends · Shift+Enter makes a new line';
      // the picture: the newest one that is finished
      const h = getHistory();
      const newest = latestEntry(h);
      let have = null;
      const sk1 = storySure();
      for (let i = h.length - 1; i >= 0 && !have; i--) if (!jobs.get(h[i].id) && !(h[i].data && h[i].data.redraw) && !(sk1 && h[i].k && h[i].k !== sk1)) have = h[i]; // this story's pictures only
      const drawing = [...jobs.values()].some((j) => j && j.state === 'loading');
      picChip.textContent = drawing ? '🎨 Drawing the new picture…' : have && newest && have.id === newest.id && vnPictureOlder(newest) ? '🖼 picture of the scene before' : '';
      const pid = have ? have.id : '';
      if (pid !== shownPic) {
        shownPic = pid;
        if (!pid) picImg.style.display = 'none';
        else urlFor(pid).then((url) => { if (shownPic !== pid || !url) return; picImg.src = url; picImg.style.display = ''; });
      }
      // the text: the last scenes, the newest one bright, and what is being written right now
      let scenes = getScenes().slice(-8).map((x) => String(x.t || ''));
      const live = liveText;
      if (live && scenes.length && squash(live).startsWith(squash(scenes[scenes.length - 1]).slice(0, 40))) scenes = scenes.slice(0, -1); // the same scene, still growing
      if (!scenes.length && !live && newest) { const t = vnTextFor(newest); if (t) scenes = [t]; }
      const sig = scenes.length + '|' + scenes.map((t) => t.length + t.slice(-12)).join('|') + '~' + live.length + live.slice(-12);
      if (sig === shownLog) return;
      shownLog = sig;
      const atEnd = logBox.scrollTop + logBox.clientHeight >= logBox.scrollHeight - 30;
      logBox.textContent = '';
      scenes.forEach((t, i) => { const b = d.createElement('div'); b.className = i < scenes.length - 1 || live ? 'old' : 'now'; b.textContent = t; logBox.appendChild(b); });
      if (live) { const b = d.createElement('div'); b.className = 'live'; b.textContent = live + ' ▌'; logBox.appendChild(b); }
      if (!logBox.firstChild) { const b = d.createElement('div'); b.className = 'none'; b.textContent = 'The story appears here as it is written. Click a place or a person on the map, or type what you do in the box below.'; logBox.appendChild(b); }
      const blocks = scenes.length + (live ? 1 : 0);
      if (blocks !== shownBlocks) { shownBlocks = blocks; const last = logBox.lastChild; logBox.scrollTop = last ? Math.max(0, last.offsetTop - logBox.offsetTop - 6) : 0; } // a new scene: show where it begins
      else if (atEnd) logBox.scrollTop = logBox.scrollHeight; // reading along at the end: stay there
    };
    const storyTimer = view0.setInterval(storyRefresh, 350);
    const showStory = () => { side.style.display = storyOn && !flips ? '' : 'none'; bStory.classList.toggle('on', storyOn); bStory.style.display = flips ? 'none' : ''; shownLog = ''; storyRefresh(); };
    const bStory = mk('📖 Story', 'Shows the picture, the story text and your turn beside the map, so you can play from here', () => {
      storyOn = !storyOn;
      GM_setValue('mapStory', storyOn);
      showStory();
      say(storyOn ? '📖 The story is beside the map: read, type your turn, click places and people – all from here.' : 'The story panel is hidden. The map closes again after a click, as before.');
    });
    head.insertBefore(bStory, bClose);
    // 🖥 One screen: the map and the illustrator take turns on the same screen
    const bOne = mk('🖥 One screen', flips
      ? 'On: the map and the illustrator share one screen. After you act, the picture and the story are shown; 🗺 Map there (or the M key) brings you back. Click to give the map its own window again'
      : 'For one screen: the map opens inside the illustrator instead of in its own window. After you act, the picture and the story are shown; the 🗺 Map button there (or the M key) brings you back to the map', () => {
      const on = !flips;
      GM_setValue('mapOne', on);
      if (on) GM_setValue('vnText', true); // the illustrator is where the story is read now
      mapHello = on ? '🖥 One screen is on: act on the map and the picture and the story are shown. 🗺 Map there (or the M key) brings you back.'
        : 'One screen is off: the map stays open' + (window.innerWidth >= 760 ? ' in its own window' : '') + ', with the 📖 Story beside it.';
      closeMap();
      openMap();
    });
    bOne.classList.toggle('on', flips);
    head.insertBefore(bOne, bClose);
    const bMood = mk(moodLabel(), 'How the story is written from now on – one plain sentence in the Author\'s Note (tense, cosy, comic…)', () => openMoodMenu(bMood, (m) => { say(m); view0.setTimeout(() => { if (bMood.isConnected) bMood.textContent = moodLabel(); }, 2500); }));
    head.insertBefore(bMood, bClose);
    // 🌍 World builder: a conversation that builds a whole map tree, one level at a time – the world (the outermost
    // map), its cities, then what is inside each city. Each step appears on the map as it is made, and can be kept or
    // asked again. A new world is a new map of this story; the maps it had stay in the map list.
    let wb = null;
    const closeWorldBuilder = () => { if (wb) { wb.el.remove(); wb = null; bWorld.classList.remove('on'); } };
    const dropTree = (st, id) => { // a map and everything inside it
      const ids = [id];
      for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && ids.includes(r.parent) && !ids.includes(r.id)) { ids.push(r.id); grew = true; } }
      st.list = st.list.filter((r) => !ids.includes(r.id));
    };
    const clearTiles = (mapId) => { // empties a map, and drops the maps inside its places
      const st = mapStore();
      const rec = st.list.find((x) => x.id === mapId);
      if (!rec) return;
      for (const t of rec.tiles || []) if (t.sub) dropTree(st, t.sub);
      rec.tiles = []; rec.here = '';
      useMap(st, mapId);
    };
    const showMapId = (mapId) => { const st = mapStore(); useMap(st, mapId); selected = ''; editor.style.display = 'none'; try { fillPick(); } catch (_) { /* no list */ } draw(); };
    const openWorldBuilder = () => {
      if (wb) { closeWorldBuilder(); return; }
      if (!scriptAtLeast(3, 42)) { say('🌍 The world builder needs Story Illustrator 3.42 or newer – import the latest script.'); return; }
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-wb';
      for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
      const h = d.createElement('b');
      h.textContent = '🌍 World builder';
      const log = d.createElement('div');
      log.className = 'wb-log';
      const inp = d.createElement('input');
      inp.type = 'text';
      inp.maxLength = 300;
      const row = d.createElement('div');
      row.className = 'row wb-acts';
      box.append(h, log, inp, row);
      board.appendChild(box);
      bWorld.classList.add('on');
      const W = wb = { el: box, world: null, rootId: '', cities: [], ci: 0, enter: null };
      const bubble = (cls, text) => { const p = d.createElement('div'); p.className = cls; p.textContent = text; log.appendChild(p); log.scrollTop = log.scrollHeight; return p; };
      const bot = (text) => bubble('wb-bot', text);
      const me = (text) => bubble('wb-me', text);
      const acts = (list, ph, enter) => {
        row.textContent = '';
        for (const [label, tip, fn, cls] of list) { const b = mk(label, tip, fn); if (cls) b.classList.add(cls); row.appendChild(b); }
        inp.style.display = ph ? '' : 'none';
        inp.placeholder = ph || '';
        inp.value = '';
        W.enter = enter || null;
        if (ph) setTimeout(() => { try { inp.focus(); } catch (_) { /* gone */ } }, 0);
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && W.enter && !e.repeat) { e.preventDefault(); const go = W.enter; W.enter = null; go(); } });
      const ask = (kind, body, wait, done) => { // a question to the NovelAI script, and its answer (one at a time)
        if (W.waiting) return false;
        const id = 'w' + Date.now().toString(36);
        if (!sendCastRequest({ [kind]: { ...body, id } })) { bot('⚠️ I can\'t reach the NovelAI script – keep its 🎨 Illustration panel open on the NovelAI page.'); return false; }
        W.waiting = true;
        acts([], '');
        const waitP = bubble('wb-bot wb-wait', wait);
        let n = 0;
        const t = setInterval(() => {
          n++;
          if (wb !== W) { clearInterval(t); return; }
          const ans = readMapAnswer(id);
          if (!ans && n < 75) return;
          clearInterval(t);
          W.waiting = false;
          waitP.remove();
          done(ans);
        }, 1000);
        return true;
      };
      const failed = (ans, again) => { bot('⚠️ That didn\'t work' + (ans && ans.err ? ': ' + ans.err : ' – the NovelAI script did not answer') + '.'); acts([['🔄 Try again', '', again, 'ok'], ['Close', '', closeWorldBuilder]], ''); };
      const listOf = (tiles) => tiles.map((t, i) => (i + 1) + '. ' + t.n + (t.d ? ' – ' + t.d : '')).join('\n');

      // 1 – the world
      const stepWorld = (again) => {
        bot(again ? 'Tell me the new idea – or let me read your story.'
          : 'Hi! Let\'s build your world together, one level at a time: first the world itself, then its cities, then what is inside each city. You\'ll see everything appear on the map as we go.\n\nWhat is your world like? Type an idea – e.g. "a cold northern land of fjords and witches" – or let me read your Lorebook and story.');
        const go = () => makeWorld(inp.value.trim(), '');
        acts([['✨ Make it', 'The AI builds the world from your idea', go, 'ok'], ['📖 From my story', 'The AI reads your Lorebook and the story', () => makeWorld('', '')], ['Close', '', closeWorldBuilder]],
          'Your idea for the world…', go);
      };
      const makeWorld = (idea, avoid) => {
        me(idea || '📖 Read my story and Lorebook');
        ask('worldgen', { idea, avoid, looks: mapLookChoices('region') }, avoid ? '🌍 Imagining a different world…' : '🌍 Imagining your world…', (ans) => {
          if (!ans || ans.err || !ans.name) { failed(ans, () => makeWorld(idea, avoid)); return; }
          const st = mapStore();
          const theme = ans.look && MAP_THEMES[ans.look] && MAP_THEMES[ans.look].level === 'region' ? ans.look : mapThemeGuess(ans.name + ' ' + ans.about, 'region') || MAP_LEVEL_THEME.region;
          let rec = W.rootId ? st.list.find((x) => x.id === W.rootId) : null;
          if (!rec) { rec = { id: 'm' + Date.now().toString(36) + 'w', story: storyKey() || '', tiles: [], here: '', level: 'region', look: 'tiles' }; st.list.push(rec); W.rootId = rec.id; }
          Object.assign(rec, { name: ans.name, desc: ans.about, theme, themeAuto: true });
          GM_setValue('maps', st);
          W.world = { name: ans.name, about: ans.about, idea };
          showMapId(rec.id);
          bot('🌍 ' + ans.name + '\n' + ans.about);
          acts([['👍 Keep it', 'Go on to the cities', stepCities, 'ok'],
            ['🔄 Another world', 'Same idea, a different world', () => makeWorld(idea, [avoid, ans.name].filter(Boolean).join(', '))],
            ['✏️ New idea', '', () => stepWorld(true)]], '');
        });
      };
      // 2 – the cities
      const stepCities = () => {
        bot('How many cities should ' + W.world.name + ' have? You can add wishes first – e.g. "a port in the south and a fortress in the mountains".');
        const go = (n) => () => makeCities(n, inp.value.trim(), []);
        acts([1, 2, 3, 4, 5, 6].map((n) => [String(n), n + (n === 1 ? ' city' : ' cities'), go(n)]), 'Wishes for the cities (optional)…', go(3));
      };
      const makeCities = (n, wish, avoid) => {
        me(n + (n === 1 ? ' city' : ' cities') + (wish ? ' – ' + wish : ''));
        clearTiles(W.rootId);
        showMapId(W.rootId);
        const names = mapKindNames('region');
        const kinds = ['r_village', 'r_town', 'r_castle', 'camp'].filter((k) => names[k]).map((k) => k + ' = ' + names[k]);
        ask('mapgen', { desc: W.world.name + ': ' + W.world.about + (wish ? ' Wishes: ' + wish : ''), have: [], what: 'region: its towns, villages and landmarks', kinds, looks: [], count: n,
          only: 'all of them settlements – cities, towns, villages, ports or castles, no forests or lakes', avoid }, '🏘 Founding ' + n + (n === 1 ? ' city…' : ' cities…'), (ans) => {
          if (!ans || ans.err || !Array.isArray(ans.places) || !ans.places.length) { failed(ans, () => makeCities(n, wish, avoid)); return; }
          showMapId(W.rootId);
          applyPlaces(ans.places);
          const tiles = getMap().tiles;
          W.cities = tiles.map((t) => t.id);
          bot('The ' + (tiles.length === 1 ? 'city' : 'cities') + ' of ' + W.world.name + ':\n' + listOf(tiles));
          acts([['👍 Keep ' + (tiles.length === 1 ? 'it' : 'them'), 'Go inside each city, one by one', () => { W.ci = 0; stepInside(); }, 'ok'],
            ['🔄 Other cities', 'The same number, new ideas', () => makeCities(n, wish, avoid.concat(tiles.map((t) => t.n)))],
            ['🔢 Change the number', '', stepCities]], '');
        });
      };
      // 3 – inside each city
      const cityTile = () => { const st = mapStore(); const root = st.list.find((x) => x.id === W.rootId); return root && (root.tiles || []).find((t) => t.id === W.cities[W.ci]); };
      const stepInside = () => {
        const t = cityTile();
        if (!t) { if (W.ci < W.cities.length) { W.ci++; stepInside(); } else finish(); return; }
        showMapId(W.rootId);
        bot('City ' + (W.ci + 1) + ' of ' + W.cities.length + ': let\'s go inside ' + t.n + (t.d ? ' (' + t.d + ')' : '') + '. How many places should it have? Wishes are welcome – e.g. "a shady tavern and a temple".');
        const go = (n) => () => makeInside(n, inp.value.trim(), []);
        acts([...[3, 4, 5, 6, 8].map((n) => [String(n), n + ' places', go(n)]), ['⏭ Skip', 'Leave this city empty for now', () => { me('⏭ Skip ' + t.n); W.ci++; stepInside(); }]],
          'Wishes for ' + t.n + ' (optional)…', go(5));
      };
      const makeInside = (n, wish, avoid) => {
        const t = cityTile();
        if (!t) { finish(); return; }
        me(n + ' places' + (wish ? ' – ' + wish : ''));
        showMapId(W.rootId);
        const problem = mapZoomIn(t.id); // the city's own map, made the first time
        if (problem) { bot('⚠️ ' + problem); W.ci++; stepInside(); return; }
        const cityId = mapNow();
        clearTiles(cityId);
        setMapMeta({ desc: t.d || '', name: t.n });
        showMapId(cityId);
        const names = mapKindNames('town');
        ask('mapgen', { desc: t.n + ', a city of ' + W.world.name + '. ' + (t.d ? t.d + '. ' : '') + 'The land: ' + W.world.about + (wish ? ' Wishes: ' + wish : ''), have: [],
          what: 'place: its buildings and spots', kinds: Object.keys(names).map((k) => k + ' = ' + names[k]), looks: mapLookChoices('town'), count: n, avoid },
        '🏠 Building ' + t.n + '…', (ans) => {
          if (!ans || ans.err || !Array.isArray(ans.places) || !ans.places.length) { failed(ans, () => makeInside(n, wish, avoid)); return; }
          showMapId(cityId);
          if (ans.look && MAP_THEMES[ans.look] && MAP_THEMES[ans.look].level === 'town') setMapMeta({ theme: ans.look, themeAuto: true });
          applyPlaces(ans.places);
          const tiles = getMap().tiles;
          bot('Inside ' + t.n + ':\n' + listOf(tiles));
          const last = W.ci >= W.cities.length - 1;
          acts([[last ? '👍 Keep, finish' : '👍 Keep, next city', '', () => { W.ci++; stepInside(); }, 'ok'],
            ['🔄 Other places', 'The same number, new ideas', () => makeInside(n, wish, avoid.concat(tiles.map((x) => x.n)))],
            ['🏁 Stop here', 'Keep what is built and finish', finish]], '');
        });
      };
      const finish = () => {
        const st = mapStore();
        const root = st.list.find((x) => x.id === W.rootId);
        const cities = root ? (root.tiles || []) : [];
        let places = 0;
        for (const c of cities) { const sub = c.sub && st.list.find((x) => x.id === c.sub); if (sub) places += (sub.tiles || []).length; }
        if (root) showMapId(root.id);
        bot('🎉 ' + (W.world ? W.world.name : 'Your world') + ' is ready: ' + cities.length + (cities.length === 1 ? ' city' : ' cities') + ' and ' + places + ' places inside them.\n\n' +
          'Click a city and 🔍 to go in, 🔎 Zoom out to come back up. Your earlier maps are still in the map list. Places get their Lorebook entries the usual way, when you go there.');
        acts([['Close', '', closeWorldBuilder, 'ok']], '');
      };
      stepWorld(false);
    };
    const bWorld = mk('🌍 World builder', 'Build a whole world step by step with the AI: the world, then its cities, then what is inside each city. It talks you through it and shows each step on the map', openWorldBuilder);
    head.insertBefore(bWorld, bClose);
    const gameHost = () => ({ d, parent: board, say, done: () => { selected = ''; editor.style.display = 'none'; try { fillPick(); } catch (_) { /* no list */ } draw(); } });
    const bSaveGame = mk('💾 Save', 'Save this story\'s maps, stats, inventory and quests INTO the story, so you can go on with them on another device (📂 Load there)', () => gameSaveNow(say));
    const bLoadGame = mk('📂 Load', 'Load the game saved in this story – from another device, or an earlier save', () => gameLoadNow(gameHost()));
    head.insertBefore(bSaveGame, bClose);
    head.insertBefore(bLoadGame, bClose);
    setTimeout(() => { if (mapUi) gameCheck(gameHost()); }, 2500); // a newer save from another device? offer it
    if (flips) head.insertBefore(mk('🎬 Scene', 'Show the picture and the story (key M) – the map is one click away there', () => afterAct('')), bClose);
    // 📍 The map follows the story: when the scene moves to a place that is on this map, you are put there.
    let lastLoc = null;
    const followStory = () => {
      const cd = readCastData();
      const loc = cd ? String(cd.loc || '').trim().toLowerCase() : '';
      if (!loc || loc === lastLoc) return;
      const first = lastLoc === null;
      lastLoc = loc;
      if (first || editing) return;
      const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(the|a|an|of|at|in|inside|outside)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const L = norm(loc);
      const m = getMap();
      const hit = m.tiles.find((t) => { const n = norm(t.n); return n.length >= 4 && L.length >= 4 && (L.includes(n) || n.includes(L)); });
      if (!hit || hit.id === m.here) return;
      m.here = hit.id;
      setMap(m);
      movePlayerTo(hit);
      draw();
      say('📍 The story moved to ' + hit.n + '.');
    };
    main.append(stage, side);
    // the line of advice and the 💡 hint box share one row, so the board keeps its height
    const mapHint = hintBox(d);
    mapHint.classList.add('nai-il-map-hintin');
    const hintRow = d.createElement('div');
    hintRow.className = 'nai-il-map-hintrow';
    hintRow.append(hint, mapHint);
    el.append(head, head2, hintRow, main, editor);
    // ☰ Menu: everything but where you are, 🔎 Zoom out, 🎬 Scene and ✕ goes into a drop-down over the map, so the map keeps the room
    {
      const keep = new Set([title, bOut, bClose]);
      for (const c of [...head.children]) if (/🎬 Scene/.test(c.textContent || '') && c.tagName === 'BUTTON') keep.add(c);
      const wrap = d.createElement('div');
      wrap.className = 'nai-il-map-menuwrap';
      const menu = d.createElement('div');
      menu.className = 'nai-il-map-menu';
      const rowA = d.createElement('div');
      rowA.className = 'nai-il-map-head';
      const moved = [...head.children].filter((c) => !keep.has(c));
      menu.append(rowA);
      wrap.appendChild(menu);
      const bMenu = mk('☰ Menu', 'All the map\'s tools: add places, people, World builder, 💾 Save / 📂 Load, the town builder and the look. Choose "📌 Keep open" in it to show them all the time', () => setOpen(!wrap.classList.contains('open')));
      bMenu.className = 'nai-il-map-menubtn';
      const bPin = mk('📌 Keep open', 'Show the tools all the time above the map, as before, instead of in the ☰ drop-down', () => { const v = !GM_getValue('mapMenuPinned', false); GM_setValue('mapMenuPinned', v); pinned(v); });
      bPin.className = 'pin';
      moved.push(bPin);
      const setOpen = (on) => { wrap.classList.toggle('open', on); bMenu.classList.toggle('on', on); };
      // pinned: the tools go back where they were, so they take no more room than before; else into the drop-down
      const pinned = (v) => {
        if (v) { for (const c of moved) head.insertBefore(c, bMenu); wrap.after(head2); }
        else { for (const c of moved) rowA.appendChild(c); menu.appendChild(head2); }
        wrap.classList.toggle('pinned', v); bPin.textContent = v ? '📌' : '📌 Keep open'; bPin.title = v ? 'Put the tools back into the ☰ drop-down' : 'Show the tools all the time above the map, as before, instead of in the ☰ drop-down'; bPin.classList.toggle('on', v); bMenu.style.display = v ? 'none' : ''; setOpen(v); };
      head.insertBefore(bMenu, bClose);
      head.after(wrap);
      // a button in the drop-down does its thing and closes it (not the ones that only change what you are typing)
      menu.addEventListener('click', (e) => {
        const btn = e.target.closest && e.target.closest('button');
        if (!btn || btn === bPin || wrap.classList.contains('pinned')) return;
        setTimeout(() => setOpen(false), 0);
      });
      board.addEventListener('pointerdown', () => { if (!wrap.classList.contains('pinned')) setOpen(false); });
      pinned(!!GM_getValue('mapMenuPinned', false));
    }
    d.body.appendChild(el);
    const onKey = (e) => { if (e.key === 'Escape' && mapUi && !mapUi.win) { e.stopPropagation(); e.preventDefault(); closeMap(); } };
    d.addEventListener('keydown', onKey, true);
    mapUi = { el, doc: d, onKey, win, say, watch: null, slot: mapNow(), shownMap: mapMeta().id,
      stop: () => { d.removeEventListener('keydown', onWalkKey, true); d.removeEventListener('keyup', onWalkKey, true); if (walking) view0.clearInterval(walking); view0.clearInterval(strollTimer); view0.clearInterval(spriteTimer); view0.clearInterval(storyTimer); if (skyTimer) view0.clearInterval(skyTimer); } };
    // the window was closed by hand, or another story was opened
    mapUi.watch = setInterval(() => {
      if (!mapUi) return;
      if (mapUi.win && mapUi.win.closed) { closeMap(); return; }
      moodTick();
      followStory();
      if (!editing && !card && !board.querySelector('.drag') && presentNames() !== presentSig) draw(); // someone joined or left the scene
      autoCast();
      const slot = mapNow();
      if (slot !== mapUi.slot) { mapUi.slot = slot; selected = ''; if (!asking()) editor.style.display = 'none'; draw(); } // (going into a place opens its own map: a Lorebook question about it stays)
    }, 1200);
    say(mapHello || HINT_GO);
    mapHello = '';
    showStory();
    fit();
    draw();
    view0.setTimeout(autoCast, 700);
    view0.setTimeout(() => { if (mapUi && mapUi.el === el && spawnChest()) draw(); }, 900); // 🎁
    view0.setTimeout(() => { if (mapUi && mapUi.el === el && syncFoes()) draw(); }, 400); // 📜 the enemies of open quests are here too
    updateMapButton();
    if (win) { try { win.focus(); } catch (e) { /* ignore */ } }
  }

  // ---------------------------------------------------------------
  // 📱 Picture bar: the picture and the character buttons only, docked to the top (or bottom) of the page.
  // No story text, no tools – the story is read in NovelAI itself. It stays on until it is closed.
  // ---------------------------------------------------------------
  const MINI_SIZES = { s: '28vh', m: '40vh', l: '55vh' };
  const MINI_WIDTHS = { s: '32vw', m: '42vw', l: '52vw' };
  // ⌨️ The on-screen keyboard is open when the visible page is much lower than the tallest it has been in this orientation.
  const tallest = {};
  function keyboardOpen() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    const key = window.innerWidth > window.innerHeight ? 'l' : 'p';
    const w = Math.round(vv ? vv.width : window.innerWidth);
    if (!tallest[key] || tallest[key].w !== w || h > tallest[key].h) tallest[key] = { w, h: Math.max(h, tallest[key] && tallest[key].w === w ? tallest[key].h : 0) };
    return h < tallest[key].h * 0.78;
  }
  let miniResize = null;
  const onMiniResize = () => {
    clearTimeout(miniResize);
    miniResize = setTimeout(() => { if (lb && lb.mini) { applyMini(); layoutLightbox(); setTimeout(applyMini, 80); } else keyboardOpen(); }, 60);
  };
  window.addEventListener('resize', onMiniResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onMiniResize);
  function miniSay(text, ms) {
    if (!lb || !lb.miniMsg) return;
    lb.miniMsg.textContent = text;
    clearTimeout(lb.miniMsgTimer);
    lb.miniMsgTimer = setTimeout(() => { if (lb && lb.miniMsg) lb.miniMsg.textContent = ''; }, ms || 2600);
  }
  // "3 / 12" on the picture while an earlier scene is shown; tap it for the newest.
  function updateMiniPos() {
    if (!lb || !lb.miniPos) return;
    const past = lb.sceneIdx !== null && lb.sceneIdx !== undefined;
    lb.miniPos.style.display = past ? '' : 'none';
    if (past) lb.miniPos.textContent = (lb.sceneIdx + 1) + ' / ' + getScenes().length + '  ⏭';
  }
  const miniOpts = () => Object.assign({ pos: 'top', size: 'm', min: false, push: false }, GM_getValue('miniOpts', {}) || {});
  const miniWanted = () => GM_getValue('miniOn', false) === true;
  // While the picture bar is on, the NovelAI script's 🎨 Illustration controls are moved out of sight (they must stay
  // open for pictures to be made, but would cover the story). A floating window that only holds them is hidden too.
  const tucked = { root: null, win: null };
  function tuckPanel() {
    const want = !!(lb && lb.mini && lb.el.isConnected && miniOpts().tuck !== false);
    const root = want ? configRoot(liveViewer()) : null;
    if (tucked.root && tucked.root !== root) { tucked.root.classList.remove('nai-il-tucked'); tucked.root = null; }
    if (tucked.win && (!root || !tucked.win.contains(root))) { tucked.win.classList.remove('nai-il-tucked-win'); tucked.win = null; }
    if (!root) return;
    if (!root.classList.contains('nai-il-tucked')) root.classList.add('nai-il-tucked');
    tucked.root = root;
    if (tucked.win) return;
    // a floating window around the controls: a fixed / absolute box with nothing else of the page in it
    let win = null;
    for (let a = root.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      if (a.querySelector('.ProseMirror')) break;
      const pos = getComputedStyle(a).position;
      if (pos !== 'fixed' && pos !== 'absolute') continue;
      const others = [...a.querySelectorAll('button, textarea, input, [contenteditable="true"]')].filter((x) => !root.contains(x));
      if (others.some((x) => x.tagName !== 'BUTTON') || others.length > 5) break;
      win = a;
    }
    if (win) { win.classList.add('nai-il-tucked-win'); tucked.win = win; }
  }
  function applyMini() {
    tuckPanel();
    const root = document.documentElement;
    if (!lb || !lb.mini || !lb.el.isConnected) {
      root.classList.remove('nai-il-mini-push');
      root.style.removeProperty('--nai-il-mini-left');
      root.style.removeProperty('--nai-il-mini-top');
      root.style.removeProperty('--nai-il-mini-bottom');
      return;
    }
    const o = miniOpts();
    // 📱 a phone turned sideways: the bar stands at the left and the page is shrunk to the right of it
    const side = window.innerWidth > window.innerHeight && window.innerHeight <= 560 && o.land !== false;
    lb.miniSide = side;
    lb.el.classList.toggle('nai-il-mini-side', side);
    lb.el.classList.toggle('nai-il-mini-bottom', !side && o.pos === 'bottom');
    lb.el.classList.toggle('nai-il-mini-min', !side && !!o.min);
    lb.el.classList.toggle('nai-il-mini-kb', !side && keyboardOpen());
    lb.el.style.setProperty('--nai-il-mini-size', MINI_SIZES[o.size] || MINI_SIZES.m);
    lb.el.style.setProperty('--nai-il-mini-w', MINI_WIDTHS[o.size] || MINI_WIDTHS.m);
    const h = lb.el.offsetHeight + 'px';
    root.classList.toggle('nai-il-mini-push', side || !!o.push);
    root.style.setProperty('--nai-il-mini-left', side ? lb.el.offsetWidth + 'px' : '0px');
    root.style.setProperty('--nai-il-mini-top', side || o.pos === 'bottom' ? '0px' : h);
    root.style.setProperty('--nai-il-mini-bottom', !side && o.pos === 'bottom' ? h : '0px');
    if (lb.miniCtl) {
      const [bMin, bTuck, , bSize, bPos, bPush] = lb.miniCtl.querySelectorAll('button');
      bTuck.style.opacity = o.tuck !== false ? '.5' : '1';
      bMin.textContent = o.min ? '▸' : '▾';
      bMin.title = o.min ? 'Show the picture again' : 'Hide the picture (keep the character buttons)';
      bSize.textContent = { s: 'S', m: 'M', l: 'L' }[o.size] || 'M';
      bPos.textContent = o.pos === 'bottom' ? '⤒' : '⤓';
      bPos.title = o.pos === 'bottom' ? 'Move the bar to the top' : 'Move the bar to the bottom';
      bPush.style.opacity = (side ? o.land !== false : o.push) ? '1' : '.5';
      bPush.title = side
        ? 'Sideways layout: the picture at the left and the NovelAI page shrunk beside it (turn it off if the page looks wrong)'
        : 'Make room: shrink the NovelAI page so the bar does not cover it (experimental – turn it off if the page looks wrong)';
    }
  }
  function setMini(change) {
    GM_setValue('miniOpts', Object.assign(miniOpts(), change));
    applyMini();
    layoutLightbox();
    setTimeout(applyMini, 60);
  }
  function openMini(viewer) {
    GM_setValue('miniOn', true);
    const v = viewer && viewer.isConnected ? viewer : liveViewer();
    openLightbox(null, v ? v.dataset.current : null, null, v, null, true);
  }
  function closeMini() {
    GM_setValue('miniOn', false);
    if (lb && lb.mini) closeLightbox();
    applyMini();
    try { renderAll(); } catch (e) { /* not ready */ }
  }
  // Leaving the full screen goes back to the picture bar when it is switched on.
  function leaveLightbox() {
    const v = lb && lb.viewer;
    closeLightbox();
    if (miniWanted()) openMini(v);
  }

  function openLightbox(url, id, text, viewer, win, mini) {
    closeLightbox();
    const doc = win ? win.document : document;
    const el = document.createElement('div');
    el.className = 'nai-il-lightbox';
    const link = document.createElement('a');
    setBtnText(link, '⬇ Download');
    link.title = 'Download this image';
    link.addEventListener('click', (e) => e.stopPropagation());
    const badge = document.createElement('div');
    badge.style.cssText = 'position:fixed;top:14px;left:18px;color:#fff;font:13px sans-serif;background:rgba(0,0,0,.55);' +
      'padding:6px 10px;border-radius:6px;display:none';
    const onKey = (e) => {
      if (fight && fight.host.d === doc && lb && lb.center.contains(fight.el) && !(mapUi && mapUi.doc === doc) && !e.ctrlKey && !e.metaKey && !e.altKey) { // ⚔️ a fight in the scene view
        const t1 = e.target;
        if (!(t1 && t1.closest && t1.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) && !e.repeat && fightKey(e)) { e.preventDefault(); e.stopPropagation(); return; }
      }
      if ((e.key === 'm' || e.key === 'M') && !mini && !mapUi && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && mapOneScreen()) { // 🖥 one screen: M brings the map back
        const t0 = e.target;
        if (!(t0 && t0.closest && t0.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'))) { e.preventDefault(); e.stopPropagation(); openMap(); }
        return;
      }
      if (e.key !== 'Escape') return;
      if (mapUi && !mapUi.win && mapUi.doc === doc) return; // the map lies over this viewer: Esc closes the map only
      if (mini && !(lb && lb.editor)) return; // the picture bar never takes keys from the story
      e.stopPropagation();
      if (lb && lb.editor) { closeCastEditor(); return; }
      if (win || mini) return; // in its own window Esc only leaves full screen; the picture bar stays
      if (drawer) closeDrawer(); else leaveLightbox();
    };
    if (mini) {
      el.classList.add('nai-il-mini', 'nai-il-lb-v');
      badge.style.cssText += ';position:absolute;top:6px;left:8px;font-size:12px;padding:4px 8px;z-index:4';
    }
    else if (!win) el.addEventListener('click', leaveLightbox); // a separate window is closed like any window
    doc.addEventListener('keydown', onKey, true);
    if (win) doc.addEventListener('keydown', onHotkey, true); // Enter / → work in the window too
    const tools = lightboxTools(!!win, win);
    // configuration | image | characters
    const config = document.createElement('div');
    config.className = 'nai-il-lb-side nai-il-tools-side';
    config.appendChild(tools);
    tools.classList.add('nai-il-lb-tools');
    const center = document.createElement('div');
    center.className = 'nai-il-lb-center';
    const cast = document.createElement('div');
    cast.className = 'nai-il-lb-side nai-il-cast';
    for (const side of [config, cast]) side.addEventListener('click', (e) => e.stopPropagation());
    center.appendChild(badge);
    const sceneBar = doc.createElement('div');
    sceneBar.className = 'nai-il-scenebar';
    sceneBar.style.display = 'none';
    sceneBar.addEventListener('click', (e) => e.stopPropagation());
    center.appendChild(sceneBar);
    if (!mini) el.classList.add('nai-il-lb-h');
    el.append(config, center, cast);
    let miniCtl = null;
    if (mini) {
      miniCtl = document.createElement('div');
      miniCtl.className = 'nai-il-mini-ctl';
      const ctl = (title, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = title;
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
        miniCtl.appendChild(b);
        return b;
      };
      ctl('', () => setMini({ min: !miniOpts().min }));
      ctl('Show / hide the 🎨 Illustration controls of the NovelAI script. Hidden, they keep working and pictures are still made',
        () => setMini({ tuck: miniOpts().tuck === false })).textContent = '🎛';
      ctl('More: size, position, make room', () => miniCtl.classList.toggle('nai-il-open')).textContent = '⋯';
      ctl('Size of the picture: small / medium / large', () => setMini({ size: { s: 'm', m: 'l', l: 's' }[miniOpts().size] || 'm', min: false }));
      ctl('', () => setMini({ pos: miniOpts().pos === 'bottom' ? 'top' : 'bottom' }));
      ctl('Make room: shrink the NovelAI page so the bar does not cover it (experimental – turn it off if the page looks wrong)',
        () => setMini(lb && lb.miniSide !== undefined && window.innerWidth > window.innerHeight && window.innerHeight <= 560
          ? { land: miniOpts().land === false } : { push: !miniOpts().push })).textContent = '⇳';
      ctl('Close the picture bar', () => closeMini()).textContent = '✕';
      [...miniCtl.querySelectorAll('button')].slice(3, 6).forEach((b) => b.classList.add('nai-il-mini-more'));
      el.appendChild(miniCtl);
      // ▶ 🔄 👎 on the picture
      const act = document.createElement('div');
      act.className = 'nai-il-mini-act';
      const actBtn = (text, title, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.title = title;
        for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
        act.appendChild(b);
      };
      const NO_PANEL = 'Can\'t find the 🎨 Illustration controls – open that panel once (it is hidden again by the bar).';
      actBtn('▶', 'Continue the story', () => { if (lb.sceneIdx !== null) goScene(null); miniSay(continueStory() ? '▶ Continuing the story…' : 'Can\'t find NovelAI\'s Send button.'); });
      actBtn('🔄', 'Draw this scene again', () => {
        const b = scriptButton(configRoot(liveViewer()), SCRIPT_BUTTONS.generate);
        if (b) { if (lb.sceneIdx !== null) goScene(null); b.click(); miniSay('🔄 Drawing it again…'); } else miniSay(NO_PANEL, 5000);
      });
      actBtn('🗺', 'Map: click a place to go there', () => openMap());
      actBtn('👎', 'The picture is wrong – say what, and it is redrawn', () => { if (lb.sceneIdx !== null) goScene(null); openFixCard(); });
      const pos = document.createElement('div');
      pos.className = 'nai-il-mini-pos';
      pos.title = 'An earlier scene – tap for the newest';
      pos.style.display = 'none';
      for (const ev of ['pointerdown', 'pointerup']) pos.addEventListener(ev, (e) => e.stopPropagation());
      pos.addEventListener('click', (e) => { e.stopPropagation(); goScene(null); });
      const say = document.createElement('div');
      say.className = 'nai-il-mini-msg';
      center.append(act, pos, say);
      // 👆 swipe: sideways = earlier / later scenes, up or down = hide the picture
      let from = null;
      let swiped = 0;
      center.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.nai-il-cedit, .nai-il-errmark, .nai-il-errpop')) { from = null; return; }
        from = { x: e.clientX, y: e.clientY, t: Date.now() };
      });
      const endSwipe = (e) => {
        if (!from || !lb) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        const quick = Date.now() - from.t < 900;
        from = null;
        if (!quick) return;
        if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          swiped = Date.now();
          const before = lb.sceneIdx;
          sceneStep(dx > 0 ? -1 : 1); // like a photo album: swipe right for the one before
          if (lb.sceneIdx === before) miniSay(dx > 0 ? 'This is the first scene.' : before === null ? 'This is the newest scene.' : '');
          updateMiniPos();
        } else if (Math.abs(dy) >= 45 && Math.abs(dy) > Math.abs(dx) * 1.4 && !lb.miniSide) {
          swiped = Date.now();
          setMini({ min: true });
        }
      };
      center.addEventListener('dragstart', (e) => e.preventDefault()); // a picture must not be dragged away mid-swipe
      center.addEventListener('pointerup', endSwipe);
      center.addEventListener('pointercancel', () => { from = null; });
      center.addEventListener('click', (e) => { // tap the picture: full screen with everything
        if (Date.now() - swiped < 500) return;
        if (e.target.closest('.nai-il-cedit, .nai-il-errmark, .nai-il-errpop')) return;
        const v = lb && lb.viewer;
        const cur = lb && lb.id;
        closeLightbox();
        applyMini();
        openLightbox(null, cur, null, v);
      });
    }
    // 🖥 One screen: a clear way back to the map, on the picture
    let mapBack = null;
    if (!mini) {
      mapBack = doc.createElement('button');
      mapBack.type = 'button';
      mapBack.className = 'nai-il-lb-map';
      mapBack.textContent = '🗺 Map';
      mapBack.title = 'Back to the map (key M)';
      mapBack.style.display = '';
      for (const ev of ['pointerdown', 'pointerup']) mapBack.addEventListener(ev, (e) => e.stopPropagation());
      mapBack.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openMap(); });
      center.appendChild(mapBack);
    }
    doc.body.appendChild(el);
    lb = { el, viewer, id: null, sig: null, frame: null, link, badge, onKey, tools, doc, win: win || null, watch: null, mini: !!mini, miniCtl,
      center, cast, castSig: null, castList: [], editor: null, editing: null, castTimer: null,
      miniPos: mini ? center.querySelector('.nai-il-mini-pos') : null, miniMsg: mini ? center.querySelector('.nai-il-mini-msg') : null,
      sceneBar, sceneBarSig: null, sceneIdx: null };
    lb.castTimer = setInterval(() => {
      renderCast(false);
      if (lb.mini) { tuckPanel(); updateMiniPos(); renderLightbox(); return; }
      updateSceneBar();
      if (lb.sceneIdx !== null) { renderLightbox(); return; }
      const vn = activeVn();
      if ((vn ? vn.id : null) !== (lb && lb.vnId)) renderLightbox();
      else if (vn) refreshStage();
    }, 1500);
    renderCast(true);
    if (win) {
      win.addEventListener('resize', layoutLightbox);
      // When the window is closed, forget it.
      lb.watch = setInterval(() => {
        if (!lb || lb.win !== win) return;
        if (win.closed) { clearInterval(lb.watch); clearInterval(lb.castTimer); lb = null; }
      }, 1000);
    }
    if (mini) applyMini();
    layoutLightbox();
    renderLightbox();
  }

  // ---------------------------------------------------------------
  // 🪟 The visual novel in its own browser window
  // ---------------------------------------------------------------
  function openVnWindow(viewer) {
    const v = viewer && viewer.isConnected ? viewer : liveViewer();
    if (!v) { alert('Make an image first – the visual novel window shows the 🎨 Illustration images.'); return; }
    const id = v.dataset.current;
    if (lb && lb.win && !lb.win.closed) { try { lb.win.focus(); } catch (e) { /* ignore */ } return; }
    GM_setValue('vnText', true); // the window is a visual novel – show the story text
    const win = window.open('', 'nai-il-visual-novel', 'popup=yes,width=1280,height=800');
    if (!win) { alert('The browser blocked the new window. Allow pop-ups for novelai.net and try again.'); return; }
    const d = win.document;
    d.open();
    d.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Visual novel – NovelAI</title></head>' +
      '<body style="margin:0;background:#000;overflow:hidden"></body></html>');
    d.close();
    const st = d.createElement('style');
    st.textContent = css.textContent + `
      .nai-il-lightbox{background:#000;cursor:default}`;
    d.head.appendChild(st);
    ensureCss(st);
    entryCloseOverlay();
    openLightbox(null, id, null, v, win);
    try { win.focus(); } catch (e) { /* ignore */ }
  }

  // The in-page full screen is replaced by the window.
  function entryCloseOverlay() {
    if (lb && !lb.win) closeLightbox();
  }

  // Close the visual novel window together with NovelAI.
  window.addEventListener('beforeunload', () => { if (lb && lb.win) { try { lb.win.close(); } catch (e) { /* ignore */ } } });

  async function renderLightbox() {
    if (!lb || !lb.el.isConnected) { lb = null; return; }
    if (!lb.viewer || !lb.viewer.isConnected) lb.viewer = liveViewer() || lb.viewer; // the panel was redrawn
    const v = lb.viewer;
    let id = v && v.dataset.current;
    if (lb.mini && !id) { const last = latestEntry(getHistory()); if (last) id = last.id; } // the panel is closed: the last picture
    let job = id ? jobs.get(id) : null;
    if (job && job.state === 'error') { // ❗ keep showing the last picture; the "!" tells what went wrong
      const last = latestEntry(getHistory().filter((e) => e.id !== id));
      if (last) { id = last.id; job = jobs.get(id); }
    }
    lb.badge.style.display = job && job.state === 'loading' ? 'block' : 'none';
    lb.badge.textContent = '🎨 Generating the new image…';
    if (lb.sceneIdx !== null && lb.sceneIdx !== undefined) { // 📚 an older scene
      lb.badge.style.display = 'none';
      if (await renderPastScene()) return;
      if (!lb) return;
    }
    if (!lb.mini) updateSceneBar();
    const vn = lb.mini ? null : activeVn();
    if (vn) { renderVnLightbox(vn); return; } // 🎭 layered visual novel (optional)
    if (lb.vnId) { lb.vnId = null; lb.vnStage = null; lb.id = null; } // layered mode was turned off
    // keep showing the current picture until the new one is ready
    if (job && ((lb.frame && !lb.frame.dataset.empty) || layeredView())) return;
    if (job && !lb.mini) { // just opened while a picture is being drawn: the picture before, meanwhile (none yet: say that it is being drawn)
      const last = latestEntry(getHistory().filter((e) => e.id !== id));
      if (last && !jobs.get(last.id)) { id = last.id; job = null; }
    }
    const url = id && !job ? await urlFor(id) : null;
    if (!lb) return;
    if (!url) {
      const wantLayered = layeredView();
      const kind = wantLayered ? 'layered' : job ? 'drawing' : 'scene';
      if (!lb.frame || lb.frame.dataset.empty !== kind) { // no full picture yet
        const m = document.createElement('div');
        m.className = 'nai-il-frame';
        m.style.cssText = 'color:#ddd;font:15px sans-serif;line-height:1.5;padding:24px;text-align:center';
        const note = document.createElement('div');
        note.textContent = wantLayered
          ? '🎭 Reading the story for the layered view… (the NovelAI script needs a moment – keep its 🎨 Illustration panel open)'
          : job ? '🎨 The picture is being drawn – it appears here when it is ready.'
            : '🖼 Scene view – no picture yet. Make one with 🎨 Generate image, or switch to 🎭 Layered view.';
        m.appendChild(note);
        m.dataset.empty = kind;
        if (!lb.frame) lb.center.insertBefore(m, lb.center.firstChild); else lb.frame.replaceWith(m);
        lb.frame = m;
        lb.id = null; lb.sig = null; // the picture shown before is gone: draw it afresh when it is wanted again
      }
      // no picture to show, but the story goes on: its newest text, so it can be read here meanwhile
      if (!wantLayered && !lb.mini && vnEnabled()) {
        const sc = getScenes();
        const t = liveText || (sc.length ? String(sc[sc.length - 1].t || '') : '');
        let tx = lb.frame.querySelector('.nai-il-nopic');
        if (t && !tx) { tx = document.createElement('div'); tx.className = 'nai-il-nopic'; tx.addEventListener('click', (e) => e.stopPropagation()); lb.frame.appendChild(tx); }
        if (tx && tx.textContent !== t) tx.textContent = t;
      }
      return;
    }
    const entry = getHistory().find((e) => e.id === id);
    const text = vnTextFor(entry);
    const live = vnIsLive(entry);
    const older = !lb.mini && vnEnabled() && vnPictureOlder(entry);
    const sig = !lb.mini && vnEnabled() && text ? vnSig(text) + (live ? '~live' : '') + (older ? '~old' : '') : ''; // the picture bar never shows the story text
    if (lb.id === id && lb.sig === sig) { refreshErrorMarks(); return; } // nothing changed
    const frame = document.createElement('div');
    frame.className = 'nai-il-frame';
    const img = document.createElement('img');
    img.src = url;
    frame.appendChild(img);
    if (sig) {
      const old = lb.frame && lb.frame.querySelector('.nai-il-vn');
      const turn = vnInputMode() !== 'off' ? { mode: vnInputMode(), viewer: v, send: (t, kind) => sendTurn(v, t, kind) } : null;
      let box = old && old._sig === sig ? old : null;
      if (!box) {
        box = live ? makeVnBox(text, VN_PAGE_CHARS, null, null, null)
          : makeVnBox(text, VN_PAGE_CHARS, vnContinue() ? continueStory : null, turn, (newText) => editStoryText(v, id, text, newText));
        box._sig = sig;
      }
      frame.appendChild(box);
      if (older) { const chip = document.createElement('div'); chip.className = 'nai-il-older'; chip.textContent = '🖼 picture of the scene before'; chip.title = 'The text is newer than this picture – the picture for it has not arrived (yet)'; frame.appendChild(chip); }
    }
    if (lb.frame) lb.frame.replaceWith(frame); else lb.center.insertBefore(frame, lb.center.firstChild);
    lb.frame = frame;
    img.addEventListener('load', layoutLightbox);
    layoutLightbox();
    lb.id = id;
    lb.sig = sig;
    lb.link.href = url;
    lb.link.download = 'illustration-' + id + '.png';
    refreshErrorMarks();
  }

  // ---------------------------------------------------------------
  // Hotkeys: advance the visual-novel text (default Enter or →)
  // ---------------------------------------------------------------
  const DEFAULT_VN_KEYS = 'Enter, ArrowRight';
  function vnKeys() {
    return String(GM_getValue('vnKeys', DEFAULT_VN_KEYS)).split(',').map((k) => k.trim()).filter(Boolean);
  }
  const keyName = (e) => (e.key === ' ' ? 'Space' : e.key);

  // The text box to advance: the full-screen one if open, otherwise the most visible one on screen.
  function activeVnBox() {
    const big = lb && lb.el ? lb.el.querySelector('.nai-il-vn') : null;
    if (big) return big;
    let best = null;
    let bestArea = 0;
    for (const box of document.querySelectorAll('.nai-il-viewer .nai-il-vn')) {
      const r = box.getBoundingClientRect();
      const w = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
      const h = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
      const area = w > 0 && h > 0 ? w * h : 0;
      if (area > bestArea) { best = box; bestArea = area; }
    }
    return best;
  }

  function onHotkey(e) {
    if (lb && e.key === 'ArrowLeft' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) { // ← previous scene
      const t0 = e.target;
      if (!(t0 && t0.closest && t0.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .nai-il-drawer, .nai-il-cedit'))) {
        e.preventDefault(); e.stopPropagation(); sceneStep(-1); return;
      }
    }
    if (!vnEnabled() || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (!vnKeys().some((k) => k.toLowerCase() === keyName(e).toLowerCase())) return;
    // Never steal keys while typing (story editor, NovelAI fields, the "Your turn" box…)
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .nai-il-drawer, .nai-il-drawer-bar')) return;
    const box = activeVnBox();
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    if (box.classList.contains('nai-il-vn-editing')) return;
    const ta = box.querySelector('.nai-il-turn textarea');
    if (ta) { ta.focus(); return; } // "Your turn" is open – start typing
    box.click();
  }
  document.addEventListener('keydown', onHotkey, true);

  function renderAll() {
    for (const v of [...viewers]) {
      if (!v.isConnected) { viewers.delete(v); continue; }
      renderViewer(v);
    }
    renderLightbox();
  }

  // ---------------------------------------------------------------
  // Find request lines in NovelAI windows (never inside the story editor)
  // ---------------------------------------------------------------
  // Latest story paragraphs straight from the editor (used when a request has no story text).
  // Whole story text from the editor (illustration markers left out).
  // The story is read again only after it changed (reading it makes the browser lay the page out).
  let storyDirty = true;
  let storyCache = '';
  let storyCacheAt = 0;
  function storyText() {
    if (!storyDirty && Date.now() - storyCacheAt < 5000) return storyCache;
    storyDirty = false;
    storyCacheAt = Date.now();
    return (storyCache = readStoryText());
  }
  function readStoryText() {
    let editor = null;
    document.querySelectorAll('.ProseMirror').forEach((el) => {
      if (!editor || el.childElementCount > editor.childElementCount) editor = el;
    });
    if (!editor) return '';
    return (editor.innerText || '').split(/\n+/).map((t) => t.trim())
      .filter((t) => t && !t.startsWith('[[illustration')).join('\n');
  }

  // A "mark" remembers where the story was at some moment (its last 300 characters).
  // Whitespace-insensitive copy of the text plus a map back to the original positions,
  // so small spacing differences in the editor don't break the matching.
  function normalizeWithMap(t) {
    let out = '';
    const map = [];
    let space = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (/\s/.test(ch)) { space = true; continue; }
      if (space && out) { out += ' '; map.push(i); }
      space = false;
      out += ch;
      map.push(i);
    }
    return { out, map };
  }

  // A "mark" remembers where the visual-novel text ended (the story's last 300 characters at that moment).
  function makeMark() {
    const t = storyText();
    return t ? { tail: normalizeWithMap(t).out.slice(-300) } : null;
  }

  // Story text written after a mark ('' if nothing new, null if the mark can't be found).
  function textSince(mark) {
    if (!mark || !mark.tail) return null;
    const t = storyText();
    const { out, map } = normalizeWithMap(t);
    // try the whole remembered ending first, then shorter pieces of it
    for (const len of [300, 150, 70, 35]) {
      const tail = mark.tail.slice(-len);
      if (tail.length < Math.min(len, 20)) continue;
      const at = out.lastIndexOf(tail);
      if (at < 0) continue;
      const endNorm = at + tail.length;
      const endOrig = endNorm >= map.length ? t.length : map[endNorm];
      let rest = t.slice(endOrig).trim();
      if (rest.length > 6000) rest = rest.slice(rest.length - 6000);
      return rest;
    }
    return null;
  }

  // Remember: the visual-novel text shown so far ends here.
  const markShownText = () => GM_setValue('vnImageMark', makeMark());

  // 'since' = text written after the last text shown (default) · 'last' = last N paragraphs
  const vnSource = () => (GM_getValue('vnSource', 'since') === 'last' ? 'last' : 'since');

  // Text for a NEW image: the latest story generation (or what was written after the text you saw last).
  function textForNewImage() {
    genFinishNow();
    let text = '';
    if (vnSource() === 'since') {
      const gen = vnGenGet();
      if (gen && gen.t) { markShownText(); return gen.t; }
      const since = textSince(GM_getValue('vnImageMark', null));
      if (since) text = since;
      else if (since === '') {
        // nothing new was written – show the same text as the previous image
        const h = getHistory();
        const last = latestEntry(h);
        text = (last && last.data && last.data.t) || '';
      }
    }
    if (!text) text = readEditorText(); // first image, or the story was changed → last N paragraphs
    markShownText();
    return text;
  }

  function readEditorText() {
    let editor = null;
    document.querySelectorAll('.ProseMirror').forEach((el) => {
      if (!editor || el.childElementCount > editor.childElementCount) editor = el;
    });
    if (!editor) return '';
    const paras = (editor.innerText || '').split(/\n+/).map((t) => t.trim())
      .filter((t) => t && !t.startsWith('[[illustration'));
    let text = paras.slice(-vnParagraphs()).join('\n');
    if (text.length > 6000) text = text.slice(text.length - 6000);
    return text;
  }

  function attach(el, match) {
    const key = match[2] || 'viewer';
    el.style.display = 'none';
    let v = el.nextElementSibling;
    if (!v || !v.classList.contains('nai-il-viewer')) {
      v = document.createElement('div');
      v.className = 'nai-il-viewer';
      el.after(v);
      // 📱 the picture bar was left on: bring it back
      if (miniWanted() && !lb) setTimeout(() => { if (!lb && miniWanted()) { try { openMini(); } catch (e) { /* later */ } } }, 400);
    }
    viewers.add(v);
    if (v.dataset.key === key) return; // already handled
    v.dataset.key = key;

    if (match[2]) {
      let data = null;
      try { data = JSON.parse(match[3]); } catch (e) { /* ignore */ }
      v._requestData = data;
      v.dataset.current = match[2];
      const known = getHistory().some((e) => e.id === match[2]);
      if (!known && data && !jobs.has(match[2])) {
        data.t = textForNewImage() || data.t || '';
        generate(match[2], data);
      }
      else renderViewer(v);
    } else {
      const h = getHistory();
      const last = latestEntry(h) || h[h.length - 1];
      v.dataset.current = last ? last.id : '';
      renderViewer(v);
    }
  }

  const SKIP_SCAN = '.ProseMirror, [contenteditable="true"], .nai-il-viewer, .nai-il-lightbox, textarea, script, style';
  function scan() {
    if (drawer && !applyDrawer() && !liveViewer()) closeDrawer();
    // the story editor and our own views are skipped whole – they never hold the script's lines
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (n.nodeType === 1) return n.matches(SKIP_SCAN) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        return n.nodeValue && n.nodeValue.includes('[[illustration-') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    const found = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) found.push(n);
    for (const n of found) {
      const el = n.parentElement;
      if (!el || el.closest('.ProseMirror, [contenteditable="true"], .nai-il-viewer, textarea, input')) continue;
      if (el.textContent.trim().startsWith(ERROR_MARK)) { el.style.display = 'none'; errorEl = el; continue; }
      if (el.textContent.trim().startsWith(MAP_MARK)) { el.style.display = 'none'; mapEls.add(el); continue; }
      if (el.textContent.trim().startsWith(CAST_MARK)) { el.style.display = 'none'; castEl = el; continue; }
      if (el.textContent.trim().startsWith(VN_MARK)) { el.style.display = 'none'; vnEl = el; continue; }
      const match = LINE_RE.exec(el.textContent || '');
      if (match) attach(el, match);
    }
  }

  let timer = null;
  let scannedAt = 0;
  new MutationObserver((records) => {
    let other = false;
    let story = false;
    for (const r of records) {
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (el && el.closest('.ProseMirror')) { storyDirty = true; story = true; } // typing / generating: no page scan needed
      else if (!(el && el.closest('.nai-il-viewer, .nai-il-lightbox, .nai-il-map'))) other = true;
    }
    // the story changed: follow it right here – timers are slowed down in a covered or background tab, this is not
    if (story && Date.now() - genTickAt > 250) { try { genTick(); } catch (e) { console.warn('[NovelAI Illustration Renderer]', e); } }
    if (!other) return;
    storyDirty = true; // the editor itself may have been replaced (another story)
    // at most one scan every 120 ms – measured by the clock, so it also runs when the tab's timers are slowed down
    if (Date.now() - scannedAt >= 120) { scannedAt = Date.now(); scan(); return; }
    if (!timer) timer = setTimeout(() => { timer = null; scannedAt = Date.now(); scan(); }, 120);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();
  startGenWatcher();
  setTimeout(() => { if (saveOn()) saveSync(false); }, 4000); // 💾 catch up on what was not saved yet (or ask for the folder's OK again)
})();
