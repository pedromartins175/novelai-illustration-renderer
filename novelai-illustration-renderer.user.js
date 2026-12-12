// ==UserScript==
// @name         NovelAI Illustration Renderer
// @namespace    https://novelai.net/
// @version      6.6.1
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
// @grant        unsafeWindow
// @connect      image.novelai.net
// @connect      api.novelai.net
// @connect      text.novelai.net
// @connect      127.0.0.1
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  // 🧩 Shared with the add-on scripts (🗺 Living Map, ⚔️ Battle, 🏯 Business): they plug in through this object
  // and keep their data in this script's storage, so nothing saved before the split is lost.
  const S = (W.__NAIIL = W.__NAIIL || {});
  S.parts = S.parts || {};
  Object.assign(S, { // (called through, so a missing grant only fails when used)
    GM_getValue: (...a) => GM_getValue(...a), GM_setValue: (...a) => GM_setValue(...a), GM_deleteValue: (...a) => GM_deleteValue(...a),
    GM_listValues: (...a) => GM_listValues(...a), GM_xmlhttpRequest: (...a) => GM_xmlhttpRequest(...a), GM_registerMenuCommand: (...a) => GM_registerMenuCommand(...a) });
  Object.assign(S, { callImageApi, firstFileFromZip, ensureCss, urlFor, vnTextFor, vnPictureOlder, findTurnControls, scriptAtLeast, hintBox, takeHint, openMoodMenu, sendTurn, scriptButton, configRoot, liveViewer, readCastData, sendCastRequest, hashStr, storyKey, getScenes, seeded, readMapAnswer, miniSay, openLightbox, storyText });


  // Lines written by the NovelAI script into its window:
  //   [[illustration-request:ID]] {…settings…}   -> generate and show this image
  //   [[illustration-viewer]]                    -> just show the image history
  const LINE_RE = /^\s*\[\[illustration-(request:([a-z0-9]+)|viewer)\]\]\s*(\{[\s\S]*\})?\s*$/;
  const HISTORY_LIMIT = 200;

  // 🔗 The bridge to the NovelAI script. Its picture requests carry "bv" (bridge version); when the two sides differ,
  // the picture panel says which one to update. The texts below are the script's own buttons and labels that this
  // renderer looks for – they must match the script's SCRIPT_UI word for word.
  const BRIDGE_VERSION = 2;
  const SCRIPT_UI = {
    continue: '▶ Continue story',
    turnLabel: '✍️ Your turn',
    turn: { do: '▶ Do', say: '▶ Say', story: '▶ Story', write: '▶ Write' },
    editLabel: '✏️ Text edit',
    editButton: '✏️ Apply text edit',
    castLabel: '🧩 Cast edit',
    castButton: '🧩 Apply cast edit',
    layeredToggle: /^🎭 Layered VN: (ON|OFF)$/,
    layeredUpdate: '🎭 Update VN scene',
  };
  function bridgeNote(data) {
    if (!data || typeof data !== 'object') return '';
    const bv = Number(data.bv) || 1;
    if (bv < BRIDGE_VERSION) return 'ℹ The NovelAI script "Story Illustrator" is older than this renderer. Import its newest version (Story Illustrator.naiscript) so everything works together.';
    if (bv > BRIDGE_VERSION) return 'ℹ This renderer is older than the NovelAI script. Open Violentmonkey and check for updates (or reinstall the renderer).';
    return '';
  }


  // 💬 Messages and questions inside the page instead of the browser's alert/confirm boxes, which stop the page and
  // look out of place on a phone. A message closes by itself after a few seconds, or with a tap.
  function msgLayer(d) {
    d = d || document;
    let box = d.getElementById('nai-il-msglayer');
    if (!box) {
      box = d.createElement('div');
      box.id = 'nai-il-msglayer';
      box.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;display:flex;' +
        'flex-direction:column;gap:8px;align-items:center;width:min(520px,calc(100vw - 24px));pointer-events:none';
      (d.body || d.documentElement).appendChild(box);
    }
    return box;
  }
  function msgCard(d, text) {
    const c = d.createElement('div');
    c.setAttribute('role', 'alert');
    c.style.cssText = 'pointer-events:auto;box-sizing:border-box;width:100%;padding:12px 14px;border-radius:10px;background:#1f1d2b;' +
      'color:#f2f0ff;border:1px solid rgba(255,255,255,.22);box-shadow:0 8px 28px rgba(0,0,0,.55);font:14px/1.45 sans-serif;white-space:pre-wrap';
    const t = d.createElement('div');
    t.textContent = text;
    c.appendChild(t);
    for (const ev of ['keydown', 'keyup', 'keypress', 'mousedown', 'click']) c.addEventListener(ev, (e) => e.stopPropagation());
    return c;
  }
  function notice(text, d) {
    d = d || document;
    try {
      const c = msgCard(d, String(text));
      c.style.cursor = 'pointer';
      c.addEventListener('click', () => c.remove());
      msgLayer(d).appendChild(c);
      setTimeout(() => c.remove(), Math.min(12000, 4000 + String(text).length * 40));
    } catch (e) { console.info('[NovelAI Illustration Renderer] ' + text); }
  }
  // Resolves true for the yes button, false for Cancel / Escape.
  function askYes(text, yesLabel, d) {
    d = d || document;
    return new Promise((resolve) => {
      let c;
      try { c = msgCard(d, String(text)); } catch (e) { resolve(false); return; }
      const row = d.createElement('div');
      row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap';
      const done = (v) => { c.remove(); d.removeEventListener('keydown', onKey, true); resolve(v); };
      const mk = (label, v, main) => {
        const b = d.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.style.cssText = 'font:600 14px sans-serif;padding:9px 16px;border-radius:8px;cursor:pointer;min-height:40px;' +
          (main ? 'background:#c8553d;color:#fff;border:1px solid #c8553d' : 'background:rgba(255,255,255,.08);color:inherit;border:1px solid rgba(255,255,255,.3)');
        b.addEventListener('click', (e) => { e.stopPropagation(); done(v); });
        row.appendChild(b);
        return b;
      };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
      mk('Cancel', false, false);
      const yes = mk(yesLabel || 'OK', true, true);
      c.appendChild(row);
      d.addEventListener('keydown', onKey, true);
      msgLayer(d).appendChild(c);
      try { yes.focus(); } catch (e) { /* ignore */ }
    });
  }

  // ---------------------------------------------------------------
  // Settings (Violentmonkey menu)
  // ---------------------------------------------------------------
  GM_registerMenuCommand('Visual novel text on/off', () => {
    GM_setValue('vnText', !(GM_getValue('vnText', false) === true));
    notice('Visual novel text is now ' + (GM_getValue('vnText', false) ? 'ON' : 'OFF') + '.');
    try { renderAll(); } catch (e) { /* not ready yet */ }
  });
  // 🗺 every map button goes through here: it says so when the Living Map add-on is missing or the map cannot open
  // (it never fails without a word)
  const goMap = () => {
    if (!S.openMap) { alert('🗺 The map is an add-on: install the "NovelAI Living Map" script in Violentmonkey (and "NovelAI Battle" and "NovelAI Business" for fights and the business) – the links are in the README of the repository.'); return; }
    try { S.openMap(); } catch (e) { alert('🗺 The map could not open: ' + (e && e.message ? e.message : e) + ' – open a story first.'); }
  };
  S.goMap = goMap;
  GM_registerMenuCommand('🗺 Map of the story (click a place to go there)', goMap);
  GM_registerMenuCommand('💾 Save the scenes on this computer', () => {
    try { if (!S.lb) { const v = liveViewer(); openLightbox(null, v ? v.dataset.current : null, null, v); } openSaveCard(); } catch (e) { alert('Open a story first.'); }
  });
  GM_registerMenuCommand('📱 Picture bar (picture + characters only) on/off', () => {
    try { if (S.lb && S.lb.mini) closeMini(); else openMini(); } catch (e) { alert('Open a story with the 🎨 Illustration panel first.'); }
  });
  GM_registerMenuCommand('Visual novel: paragraphs to show', () => {
    const v = prompt('How many of the last story paragraphs should the visual novel text show? (1–30)',
      String(GM_getValue('vnParagraphs', 3)));
    if (v === null) return;
    const n = parseInt(v, 10);
    if (!n || n < 1) { notice('Please type a number from 1 to 30.'); return; }
    try { setVnParagraphs(n); } catch (e) { GM_setValue('vnParagraphs', Math.min(30, n)); }
  });
  GM_registerMenuCommand('Visual novel: your turn (off / text adventure / storyteller)', () => {
    const order = ['off', 'adventure', 'storyteller'];
    const cur = GM_getValue('vnInput', 'off');
    const next = order[(Math.max(0, order.indexOf(cur)) + 1) % order.length];
    GM_setValue('vnInput', next);
    notice('Your turn is now: ' + { off: 'off', adventure: 'Text adventure', storyteller: 'Storyteller' }[next]);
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
    notice('Keys to advance the text: ' + (v.trim() || DEFAULT_VN_KEYS));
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
    if (!/^pst-/.test(token) && !looksLikeToken(token)) { notice('That does not look like a NovelAI token (it usually starts with "pst-").', w.document); return null; }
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
        askYes('Remove the account "' + cur.name + '" from this list? (The account itself is not touched.)', 'Remove', w.document).then((yes) => {
          if (yes) { GM_setValue('accounts', getAccounts().filter((x) => x.id !== cur.id)); GM_setValue('account', ''); }
          refreshAccountSelects();
        });
      } else if (!v.startsWith('+')) GM_setValue('account', v);
      refreshAccountSelects();
    });
    accountSelects.add(sel);
    fillAccountSelect(sel);
    return sel;
  }

  GM_registerMenuCommand('Account: check which login is used', () => {
    const a = currentAccount();
    if (a) notice('Pictures use the saved account "' + a.name + '".\n(Change it in the 🔑 menu next to the picture.)');
    else if (sessionToken()) notice('Using the NovelAI account you are logged in with in this browser. No token needed.');
    else notice('No NovelAI login found. Log in to novelai.net in this browser, or add an account in the 🔑 menu next to the picture.');
  });
  GM_registerMenuCommand('Account: use my logged-in account', () => {
    GM_setValue('account', '');
    refreshAccountSelects();
    notice(sessionToken() ? 'OK – your logged-in NovelAI account will be used.' : 'No NovelAI login was found in this browser. Log in to novelai.net first.');
  });
  GM_registerMenuCommand('Visual novel: letter-by-letter text on/off', () => {
    GM_setValue('vnTypewriter', GM_getValue('vnTypewriter', false) !== true);
    notice('Letter-by-letter text is now ' + (GM_getValue('vnTypewriter', false) ? 'ON' : 'OFF (text appears instantly)') + '.');
  });
  GM_registerMenuCommand('🎭 Layered VN: automatic backgrounds on/off', () => {
    GM_setValue('vnAutoBg', !vnAutoBg());
    notice('Automatic backgrounds: ' + (vnAutoBg() ? 'on' : 'off'));
  });
  GM_registerMenuCommand('🎭 Layered VN: automatic character sprites on/off', () => {
    GM_setValue('vnAutoSprites', !vnAutoSprites());
    notice('Automatic character sprites: ' + (vnAutoSprites() ? 'on' : 'off'));
  });
  GM_registerMenuCommand('🎭 Layered VN: prepare emotions in advance on/off', () => {
    GM_setValue('vnPrefetch', !vnPrefetch());
    notice('Prepare the emotions a scene needs before they appear: ' + (vnPrefetch() ? 'on' : 'off') +
      '\n(Off = an emotion is only made when it is on screen – fewer Anlas, more waiting.)');
  });
  GM_registerMenuCommand('🎭 Layered VN: delete all saved backgrounds and sprites', () => {
    askYes('Delete every saved background and character sprite in this browser? They will be made again when needed (this costs Anlas). Your full pictures are not touched.', 'Delete').then((yes) => {
      if (yes) clearAssets().then(() => notice('Deleted. New ones will be made as the story needs them.'));
    });
  });
  GM_registerMenuCommand('Open the visual novel window', () => {
    try { openVnWindow(null); } catch (e) { notice('Open NovelAI with an illustration first.'); }
  });
  GM_registerMenuCommand('Account: add another NovelAI account (API token)', () => {
    const acc = addAccountFlow(window);
    refreshAccountSelects();
    if (acc) notice('Saved – "' + acc.name + '" is now used for pictures. Switch accounts in the 🔑 menu next to the picture.');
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
  S.dbPut = dbPut;
  const dbDel = (id) => dbDo('readwrite', (s) => s.delete(id));
  S.dbDel = dbDel;

  // History: [{ id, data, t }] oldest first
  // Kept in memory (re-read from storage every few seconds, in case another NovelAI tab changed it).
  let historyCache = null;
  let historyAt = 0;
  const getHistory = () => {
    if (!historyCache || Date.now() - historyAt > 3000) { historyCache = GM_getValue('history', []); historyAt = Date.now(); }
    return historyCache.slice();
  };
  S.getHistory = getHistory;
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
  const storySure = () => { const k = storyKey(); return S.storyKeySolid ? k : ''; };
  S.storySure = storySure;
  const latestEntry = (h) => {
    stampHistory();
    const k = storySure();
    for (let i = h.length - 1; i >= 0; i--) { const e = h[i]; if (e.data && e.data.redraw) continue; if (k && e.k && e.k !== k) continue; return e; }
    return null;
  };
  S.latestEntry = latestEntry;
  // the text of the latest generation, likewise
  const vnGenGet = () => { const g = GM_getValue('vnGen', null); const k = storySure(); return g && g.k && k && g.k !== k ? null : g; };
  const vnGenSet = (g) => GM_setValue('vnGen', g ? { ...g, k: storyKey() || '' } : g);
  function setHistory(h) {
    const dropped = [];
    while (h.length > HISTORY_LIMIT) dropped.push(h.shift().id);
    GM_setValue('history', h);
    historyCache = h.slice();
    historyAt = Date.now();
    if (dropped.length) freeImages(dropped);
  }
  // 🖼 A picture is deleted only when nothing uses it any more: not the history, not a 📚 scene of any story, not a map.
  // (The history keeps the newest 200 pictures; older ones stay as long as a scene shows them.)
  function imagesInUse() {
    historyAt = 0; // read again: another tab may have changed it
    const used = new Set(getHistory().map((e) => e.id));
    const idx = GM_getValue('sceneStories', {}) || {};
    for (const k of Object.keys(idx)) {
      for (const s of GM_getValue('scenes:' + k, []) || []) for (const id of (s && s.imgs) || []) used.add(id);
    }
    for (const j of jobs.keys()) used.add(j);
    let maps = '';
    try { maps = JSON.stringify(GM_getValue('maps', null) || ''); } catch (e) { maps = ''; }
    return { has: (id) => used.has(id) || (!!id && maps.includes(JSON.stringify(String(id)))) };
  }
  function freeImages(ids) {
    const inUse = imagesInUse();
    for (const id of new Set(ids)) {
      if (!id || inUse.has(id)) continue;
      dbDel(id).catch(() => {});
      forgetUrl(id);
    }
  }
  // Once per version: pictures that nothing uses any more (left behind by older versions, which deleted only by the
  // history) are removed. Pictures of the add-ons (map, business) are never touched here.
  function sweepImages() {
    const SWEEP = 'images-v1';
    if (GM_getValue('imgSweep', '') === SWEEP) return;
    if ([...jobs.values()].some((j) => j && j.state === 'loading')) { setTimeout(sweepImages, 60000); return; }
    dbDo('readonly', (s) => s.getAllKeys()).then((keys) => {
      const inUse = imagesInUse();
      const gone = (keys || []).filter((k) => typeof k === 'string' && /^[a-z0-9]+$/.test(k) && !inUse.has(k)); // only the renderer's own picture ids: add-on pictures (🗺 mapbg-…, 🏯 bizart-…) are theirs
      for (const k of gone) dbDel(k).catch(() => {});
      GM_setValue('imgSweep', SWEEP);
      if (gone.length) console.info('[NovelAI Illustration Renderer] removed ' + gone.length + ' pictures that no scene, map or history used');
    }).catch(() => { /* try again next time */ });
  }
  setTimeout(sweepImages, 20000);
  // 📱 Ask the browser once to keep this site's storage (phones may clear it when space runs low).
  function keepStorage() {
    if (GM_getValue('persistAsked', false)) return;
    GM_setValue('persistAsked', true);
    try {
      const st = navigator.storage;
      if (st && st.persisted && st.persist) st.persisted().then((on) => (on ? on : st.persist())).catch(() => {});
    } catch (e) { /* not supported */ }
  }
  const mb = (n) => (n / 1048576 < 10 ? (n / 1048576).toFixed(1) : String(Math.round(n / 1048576))) + ' MB';
  // 💾 "Pictures of this story: 34 · 52 MB · all saved data of novelai.net in this browser: 310 MB"
  async function storySpace(list) {
    const ids = new Set();
    for (const s of list) for (const id of (s && s.imgs) || []) ids.add(id);
    let bytes = 0, found = 0;
    for (const id of ids) {
      const b = await dbGet(id).catch(() => null);
      if (b) { bytes += b.size || 0; found++; }
    }
    let total = '';
    try {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      if (est && est.usage) total = ' · everything novelai.net keeps in this browser: ' + mb(est.usage) + (est.quota ? ' of ' + mb(est.quota) : '');
    } catch (e) { /* not supported */ }
    return '💾 Pictures of this story: ' + found + ' · ' + mb(bytes) + total + (found < ids.size ? ' · ' + (ids.size - found) + ' missing' : '');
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

  // ---- one queue for every picture: NovelAI makes one image at a time per account ----
  // The scene picture, 🎭 backgrounds/sprites and the 🗺 map all wait their turn here. A busy answer (429), a server
  // error (5xx), a time-out or a lost connection is tried again a few times; a login (401/403), Anlas (402) or bad
  // request (400) error is not – trying again would not help.
  const IMG_RETRY_WAITS = [4000, 10000, 25000];
  const imgQueue = [];
  let imgRunning = null;
  // opt: { priority: 0 = the picture you are waiting for, 1 = 🎭 layered view, 2 = 🗺 map; onWait(text) }
  function callImageApi(m, opt) {
    const o = opt || {};
    return new Promise((resolve, reject) => {
      imgQueue.push({ m, priority: o.priority ?? 1, onWait: o.onWait || null, resolve, reject, added: Date.now() });
      if (o.onWait && imgRunning) { try { o.onWait('Waiting for the picture before it…'); } catch (e) { /* ignore */ } }
      runImgQueue();
    });
  }
  const imgQueueBusy = () => !!imgRunning || imgQueue.length > 0;
  async function runImgQueue() {
    if (imgRunning || !imgQueue.length) return;
    imgQueue.sort((a, b) => a.priority - b.priority || a.added - b.added);
    const job = imgQueue.shift();
    imgRunning = job;
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          job.resolve(await callImageApiOnce(job.m));
          break;
        } catch (e) {
          if (!e || !e.retry || attempt >= IMG_RETRY_WAITS.length) {
            if (e && e.retry && attempt) e.message += ' (tried ' + (attempt + 1) + ' times)';
            job.reject(e);
            break;
          }
          const wait = Math.min(60000, Math.max(IMG_RETRY_WAITS[attempt], e.after || 0));
          if (job.onWait) { try { job.onWait((e.status === 429 ? 'NovelAI is busy' : 'NovelAI did not answer') + ' – trying again in ' + Math.round(wait / 1000) + ' s (' + (attempt + 2) + ' of ' + (IMG_RETRY_WAITS.length + 1) + ')…'); } catch (x) { /* ignore */ } }
          console.info('[NovelAI Illustration Renderer] picture: ' + e.message + ' – trying again in ' + wait + ' ms');
          await new Promise((r) => setTimeout(r, wait));
          if (job.onWait) { try { job.onWait(''); } catch (x) { /* ignore */ } }
        }
      }
    } finally {
      imgRunning = null;
      setTimeout(runImgQueue, 400); // a short pause between pictures
    }
  }
  function apiError(message, status, retry, after) {
    const e = new Error(message);
    e.status = status;
    e.retry = !!retry;
    if (after) e.after = after;
    return e;
  }
  function retryAfterMs(res) {
    const m = /^retry-after:\s*(\d+)/im.exec(String((res && res.responseHeaders) || ''));
    return m ? Number(m[1]) * 1000 : 0;
  }

  function callImageApiOnce(m) {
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
            reject(apiError(savedToken()
              ? 'NovelAI did not accept the account "' + accountName() + '" – its token may be old: remove it in the 🔑 menu and add it again, or pick another account.'
              : 'NovelAI did not accept your login – reload novelai.net (log in again if needed) and press Regenerate.', res.status));
            return;
          }
          if (res.status === 402) {
            reject(apiError('Not enough Anlas on ' + (savedToken() ? 'the account "' + accountName() + '"' : 'your account') +
              ' for this picture – pick another account in the 🔑 menu, or use settings that are free on Opus (normal size, 28 steps or less). (' + msg.slice(0, 160) + ')', 402));
            return;
          }
          if (res.status === 429) {
            reject(apiError('NovelAI is busy or this account is making pictures too fast – wait a moment and press 🔄 Try again. (' + msg.slice(0, 160) + ')', 429, true, retryAfterMs(res)));
            return;
          }
          reject(apiError('HTTP ' + res.status + ' ' + msg.slice(0, 200), res.status, res.status >= 500 || res.status === 408));
        },
        onerror: () => reject(apiError('Network error', 0, true)),
        ontimeout: () => reject(apiError('Timed out', 0, true)),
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
  S.RENDERER_VERSION = RENDERER_VERSION;
  const jobs = new Map();
  S.jobs = jobs;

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
    if (S.lb && S.lb.frame && S.lb.sceneIdx === null && !S.lb.vnStage && S.lb.frame.querySelector('img')) setErrorMark(S.lb.frame, S.lb.viewer);
  }
  setInterval(() => { if (!document.hidden) refreshErrorMarks(); }, 1500); // the script's errors arrive on their own (📱 not while the tab is hidden)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { refreshErrorMarks(); } catch (e) { /* not ready */ } } });

  async function generate(id, data, sceneId) {
    if (jobs.get(id) && jobs.get(id).state === 'loading') return;
    const asked = Date.now();
    if (!authToken()) {
      jobs.set(id, { state: 'error', data, sceneId, msg: 'No NovelAI login found – log in to novelai.net in this browser (or add an account in the 🔑 menu), then press 🔄 Try again.' });
      renderAll();
      return;
    }
    // 📌 The story and the scene are noted now, at the request – not when the picture arrives (another story may be open by then).
    let story = null, scene = sceneId || null;
    try { story = storyKey(); if (!scene) scene = sceneForPicture(story, data); } catch (e) { /* scenes are optional */ }
    const job = { state: 'loading', wait: '' };
    jobs.set(id, job);
    renderAll();
    try {
      const onWait = (text) => { if (jobs.get(id) === job) { job.wait = text; renderAll(); } };
      const blob = await firstFileFromZip(await callImageApi(data, { priority: 0, onWait }));
      await dbPut(id, blob);
      addToHistory(id, data, asked);
      keepStorage();
      try { attachImage(id, data, scene, story); } catch (e) { /* scenes are optional */ }
      jobs.delete(id);
    } catch (e) {
      jobs.set(id, { state: 'error', data, sceneId: scene, msg: e.message });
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
  S.css = css;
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
    .nai-il-cedit .nai-il-lore-pick{margin:2px 0}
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
  const blobUrls = new Map(); // id -> object URL, the most recently used last
  const BLOB_URLS_KEEP = 40; // 📱 each URL holds a whole picture in memory: older ones are let go when nothing shows them

  async function urlFor(id) {
    if (blobUrls.has(id)) { const u = blobUrls.get(id); blobUrls.delete(id); blobUrls.set(id, u); return u; }
    const blob = await dbGet(id).catch(() => null);
    if (!blob) return null;
    if (blobUrls.has(id)) return blobUrls.get(id); // made meanwhile
    const url = URL.createObjectURL(blob);
    blobUrls.set(id, url);
    if (blobUrls.size > BLOB_URLS_KEEP) trimBlobUrls();
    return url;
  }
  function forgetUrl(id) {
    if (blobUrls.has(id)) { URL.revokeObjectURL(blobUrls.get(id)); blobUrls.delete(id); }
  }
  function trimBlobUrls() {
    const shown = new Set();
    const docs = [document];
    try { if (S.lb && S.lb.doc && S.lb.doc !== document) docs.push(S.lb.doc); } catch (e) { /* closed window */ }
    try { if (S.mapUi && S.mapUi.win && !S.mapUi.win.closed) docs.push(S.mapUi.win.document); } catch (e) { /* closed window */ }
    for (const d of docs) {
      try {
        d.querySelectorAll('img[src^="blob:"]').forEach((el) => shown.add(el.getAttribute('src')));
        d.querySelectorAll('[style*="blob:"]').forEach((el) => { for (const m of el.getAttribute('style').matchAll(/blob:[^"')\s]+/g)) shown.add(m[0]); });
      } catch (e) { /* not reachable */ }
    }
    for (const [id, url] of blobUrls) {
      if (blobUrls.size <= BLOB_URLS_KEEP) break;
      if (shown.has(url)) continue;
      URL.revokeObjectURL(url);
      blobUrls.delete(id);
    }
  }

  // 🎭 Open the layered view straight away: choose it, switch the NovelAI script's layered mode on, open full screen.
  function openLayered(v, id) {
    GM_setValue('vnView', 'layered');
    const toggle = [...document.querySelectorAll('button')]
      .find((b) => !isOurs(b) && SCRIPT_UI.layeredToggle.test(b.textContent.trim()));
    if (toggle && /: OFF$/.test(toggle.textContent.trim())) toggle.click();
    openLightbox(null, id, null, v);
    if (!toggle && S.lb) S.lb.tools.querySelector('.nai-il-tool-msg').textContent =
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
      const m = document.createElement('div');
      m.className = 'nai-il-msg';
      m.textContent = '🎨 Generating illustration…' + (job.wait ? '\n' + job.wait : '');
      stage.appendChild(m);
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
    bar.appendChild(button(S.lb && S.lb.mini ? '📱 Picture bar: on' : '📱 Picture bar', 'Only the picture and the character buttons, docked to the top of the page – read the story itself below it (good on phones)', () => {
      if (S.lb && S.lb.mini) closeMini(); else openMini(v);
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
      if (!(await askYes('Delete this image? This cannot be undone.', 'Delete'))) return;
      await dbDel(id).catch(() => {});
      forgetUrl(id);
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
    const bn = bridgeNote(v._requestData);
    if (bn) {
      const note = document.createElement('div');
      note.className = 'nai-il-bridge';
      note.style.cssText = 'font-size:12px;padding:6px 8px;border-radius:6px;background:rgba(255,200,80,.12);border:1px solid rgba(255,200,80,.35)';
      note.textContent = bn;
      extra.push(note);
    }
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
  const CONTINUE_LABEL = SCRIPT_UI.continue;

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
  S.liveText = '';       // 👀 the text of the generation being written right now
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
    liveShownText = S.liveText;
    const newest = latestEntry(getHistory());
    if (!newest) return;
    for (const v of [...viewers]) {
      if (!v.isConnected || v.dataset.current !== newest.id || jobs.get(newest.id)) continue;
      const frame = v.querySelector('.nai-il-stage .nai-il-frame');
      if (frame && [...frame.children].some((c) => c.tagName === 'IMG')) swapVnBox(frame, newest, v, newest.id);
    }
    if (S.lb && !S.lb.mini && (S.lb.sceneIdx === null || S.lb.sceneIdx === undefined) && S.lb.id === newest.id && S.lb.frame && S.lb.frame.isConnected
      && [...S.lb.frame.children].some((c) => c.tagName === 'IMG') && !activeVn()) {
      const sig = swapVnBox(S.lb.frame, newest, S.lb.viewer, newest.id);
      if (sig) S.lb.sig = sig;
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
    const hadLive = !!S.liveText;
    S.liveText = '';
    const k = storyKey();
    if (k !== genKey) { // another story was opened
      genKey = k; seedScenes(); genMark = makeMark(); genBaseMark = null; genPrevText = now; genCont = false; lastCommit = null;
      renderAll(); if (S.lb) renderLightbox();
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
    if (S.lb) { updateSceneBar(); renderLightbox(); }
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
      if (fresh && liveAllowed()) { if (fresh !== S.liveText) { S.liveText = fresh; showLive(); } }
      else if (S.liveText && fresh === '') { S.liveText = ''; showLive(); }
      return;
    }
    if (S.liveText && liveShownText !== S.liveText) showLive(true); // the last words of a burst
    if (!genChangedAt || Date.now() - genChangedAt < genSettle(now)) return;
    genCommit();
  }
  // A picture was asked for: the generation is over, whatever the clock says.
  function genFinishNow() {
    if (genLastText === null) return;
    S.storyDirty = true;
    const now = storyText();
    if (now && (now !== genLastText || genChangedAt || S.liveText)) { genLastText = now; genCommit(); }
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
    if (S.liveText) return S.liveText;
    const gen = vnGenGet();
    return gen && gen.t && (!entry || gen.at > pictureSince(entry)) ? gen.t : own;
  }
  // Is the text shown with this picture still being written?
  const vnIsLive = (entry) => { if (!S.liveText || vnSource() !== 'since') return false; const newest = latestEntry(getHistory()); return !entry || !newest || entry.id === newest.id; };
  // Is the text newer than the picture (its own picture has not arrived yet)?
  function vnPictureOlder(entry) {
    if (!entry || vnSource() !== 'since') return false;
    const newest = latestEntry(getHistory());
    if (newest && entry.id !== newest.id) return false;
    if (S.liveText) return true;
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
  S.vnInputMode = vnInputMode;
  const INPUT_MODE_NAMES = { off: 'off', adventure: 'Text adventure', storyteller: 'Storyteller' };
  const TURN_LABEL = SCRIPT_UI.turnLabel;
  const TURN_BUTTONS = SCRIPT_UI.turn;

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
    const cd = readCastData() || (S.lb && S.lb.castData) || null;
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
  const moodNow = () => { const cd = readCastData() || (S.lb && S.lb.castData) || null; return cd && cd.md ? String(cd.md) : ''; };
  const moodLabel = () => { const m = MOODS.find((x) => x[0] === moodNow()); return '🌗 Mood' + (m ? ': ' + m[1].replace(/^\S+\s/, '') : moodNow() === 'own' ? ': your own' : ''); };
  S.moodLabel = moodLabel;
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
  const EDIT_LABEL = SCRIPT_UI.editLabel;
  const EDIT_BUTTON = SCRIPT_UI.editButton;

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
  S.squash = squash;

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
        notice('The story could not be updated with your edit (the text may have changed in the story meanwhile). The text box shows the story text again.');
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
    if (S.lb && !S.lb.win) layoutLightbox();
  });

  // ---------------------------------------------------------------
  // Settings in full screen: NovelAI's own Illustration controls slide in as a side panel
  // ---------------------------------------------------------------
  const SCRIPT_BUTTONS = { generate: '🎨 Generate image', rewrite: '🤖 Rewrite scene & actions with AI' };
  S.SCRIPT_BUTTONS = SCRIPT_BUTTONS;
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
    if (S.lb && S.lb.viewer && S.lb.viewer.isConnected) return S.lb.viewer;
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
    if (S.lb) { S.lb.el.classList.remove('nai-il-has-drawer'); layoutLightbox(); }
    if (S.lb) S.lb.tools.querySelector('.nai-il-tool-msg').textContent = '';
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
    if (S.openFightPicker) add('⚔️ Fight', 'Fight someone in the scene with melee, ranged and magic skills – 💪 Strength gives your HP and damage, you win 💰 money', () => S.openFightPicker?.());
    tools.appendChild(accountSelect());
    if (inWindow) {
      add('⛶ Full screen', 'Fill the whole screen (Esc leaves full screen)', () => {
        const d = win.document;
        if (d.fullscreenElement) d.exitFullscreen().catch(() => {});
        else d.documentElement.requestFullscreen().catch(() => { msg.textContent = 'Full screen was blocked – try F11.'; });
      });
    } else {
      // (Scene & characters, New window and Map left this side panel at the user's wish: the map has its own 🗺 button on
      // the picture, the window is still under the picture in the script's panel. The 🎭 layered view switch is below.)
      add('📱 Picture bar', 'Only the picture and the character buttons, docked to the page – read the story itself (good on phones)', () => {
        openMini(S.lb && S.lb.viewer);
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
      .find((b) => !isOurs(b) && SCRIPT_UI.layeredToggle.test(b.textContent.trim())) || null;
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
    tools.appendChild(vnBtn); // 🖼 ⇄ 🎭 the two views (the layered view is back in the side panel since 6.2)
    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    setBtnText(refreshBtn, '🎭 Refresh scene');
    refreshBtn.title = 'Read the newest story text again: location, characters, speakers and emotions';
    refreshBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const b = [...document.querySelectorAll('button')].find((x) => !isOurs(x) && x.textContent.trim() === SCRIPT_UI.layeredUpdate);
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
  const CAST_LABEL = SCRIPT_UI.castLabel;
  const CAST_BUTTON = SCRIPT_UI.castButton;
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
  S.CAST_MISSING = CAST_MISSING;

  // A card over the image (character editor or ⚙️ Scene); only one at a time.
  function showCard(card, editing) {
    if (S.lb.editor) S.lb.editor.remove();
    card.addEventListener('click', (e) => e.stopPropagation());
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeCastEditor(); }
      e.stopPropagation(); // typing never advances the visual novel
    });
    S.lb.center.appendChild(card);
    S.lb.editor = card;
    S.lb.editing = editing;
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
    if (!S.lb) return;
    if (S.lb.editing && S.lb.editing.studio) { closeCastEditor(); return; }
    const d = S.lb.doc;
    const list = getScenes();
    const i = list.length ? (S.lb.sceneIdx !== null && S.lb.sceneIdx !== undefined ? Math.min(S.lb.sceneIdx, list.length - 1) : list.length - 1) : -1;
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
    if (!S.lb) return;
    if (S.lb.editing && S.lb.editing.fix) { closeCastEditor(); return; }
    const d = S.lb.doc;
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
      setTimeout(() => { if (S.lb && S.lb.editor === card) closeCastEditor(); }, 1800);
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
    if (!S.lb) return;
    if (S.lb.editing && S.lb.editing.assets) { closeCastEditor(); return; }
    const d = S.lb.doc;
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
    const fStd = pick('Characters not in the Lorebook', o.unlisted || 'standard', [
      ['standard', '🧍 A standard figure – a woman or a man (no pictures to make)'],
      ['generate', '🎨 A sprite of their own, like Lorebook characters'],
    ], 'Lorebook characters always get their own sprite. Needs the Story Illustrator script 3.69 or newer.');
    { // 🧍 your own standard figures
      const l = d.createElement('label'); l.textContent = 'Standard figures'; card.appendChild(l);
      const r = d.createElement('div'); r.className = 'nai-il-cedit-row std';
      const note = d.createElement('span'); note.className = 'nai-il-cedit-msg';
      for (const [sx, t] of [['f', '👩 Woman'], ['m', '👨 Man']]) {
        const prev = d.createElement('img'); prev.className = 'nai-il-stdprev'; prev.alt = t; prev.style.cssText = 'height:64px;background:#2a2f3e;border-radius:6px;padding:2px';
        assetUrl('std|' + sx).then((u) => { prev.src = u || stdBuiltIn(sx); });
        const inp = d.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
        inp.addEventListener('change', async () => {
          const file = inp.files && inp.files[0];
          if (!file) return;
          note.textContent = 'Cutting out the background…';
          try { const cut = await finishSprite(file); await assetPut('std|' + sx, cut); assetUrls.delete('std|' + sx); prev.src = await assetUrl('std|' + sx); note.textContent = t + ' figure saved ✓'; }
          catch (e) { note.textContent = 'Could not read that picture: ' + (e && e.message ? e.message : e); }
        });
        const b = d.createElement('button'); b.type = 'button'; b.textContent = t + '…'; b.title = 'Use your own picture (a plain or transparent background is cut out)';
        b.addEventListener('click', (e) => { e.stopPropagation(); inp.click(); });
        r.append(prev, b, inp);
      }
      const reset = d.createElement('button'); reset.type = 'button'; reset.textContent = '↺ Built-in';
      reset.title = 'Back to the built-in figures';
      reset.addEventListener('click', async (e) => { e.stopPropagation(); for (const sx of ['f', 'm']) { await assetDo('readwrite', (st) => st.delete('std|' + sx)).catch(() => {}); assetUrls.delete('std|' + sx); } for (const im of card.querySelectorAll('.nai-il-stdprev')) im.src = stdBuiltIn(im.alt.includes('Man') ? 'm' : 'f'); note.textContent = 'Built-in figures ✓'; });
      r.append(reset, note);
      card.appendChild(r);
    }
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
      GM_setValue('vnOpts', { bgSize: fBg.value, spSize: fSp.value, frame: fFrame.value, steps: fSteps.value, emotions: fEmo.value, unlisted: fStd.value });
      GM_setValue('vnAutoBg', cBg.checked);
      GM_setValue('vnAutoSprites', cSp.checked);
      GM_setValue('vnPrefetch', cPre.checked);
      vnQueue.length = 0; // drop what was planned with the old settings
      msg.textContent = 'Saved ✓';
      setTimeout(() => {
        if (!S.lb) return;
        if (S.lb.editor === card) closeCastEditor();
        S.lb.vnId = null; S.lb.sig = null; // redraw the stage with the new settings
        renderLightbox();
      }, 400);
    });
    row.append(msg, cancel, save);
    card.appendChild(row);
    showCard(card, { assets: true });
  }

  const firstLetter = (name) => (Array.from(String(name || '').trim())[0] || '?').toUpperCase();

  function renderCast(force) {
    if (!S.lb || !S.lb.cast) return;
    const data = readCastData();
    const list = data ? data.c : null;
    const sig = JSON.stringify(data);
    if (!force && S.lb.castSig === sig) return;
    S.lb.castSig = sig;
    S.lb.castData = data;
    S.lb.castList = list || [];
    const d = S.lb.doc;
    const box = S.lb.cast;
    box.textContent = '';
    const title = d.createElement('div');
    title.className = 'nai-il-cast-title';
    title.textContent = '👥 Characters';
    box.appendChild(title);
    for (let k = 0; k < CAST_SLOTS; k++) {
      const c = S.lb.castList[k];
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
        if (S.lb.editing && S.lb.editing.i === c.i) b.classList.add('nai-il-on');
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
    // 📂 saved appearances: also for characters who have not been in a scene yet
    if (list) {
      const sb = d.createElement('button');
      sb.type = 'button';
      const sc = d.createElement('span');
      sc.className = 'nai-il-chip';
      sc.textContent = '📂';
      sc.style.background = 'rgba(255,255,255,.14)';
      const sn = d.createElement('span');
      sn.className = 'nai-il-chip-name';
      sn.textContent = 'Saved' + ((data.saved || []).length ? ' (' + data.saved.length + ')' : '');
      sb.title = 'Saved appearances: set how a character looks before they appear in a scene';
      if (S.lb.editing && S.lb.editing.saved) sb.classList.add('nai-il-on');
      sb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeChipMenu(); openSavedEditor(); });
      sb.append(sc, sn);
      box.appendChild(sb);
    }
    if (!list) {
      const n = d.createElement('div');
      n.className = 'nai-il-cast-note';
      n.textContent = 'Update the NovelAI script and keep its 🎨 Illustration panel open to edit characters here.';
      box.appendChild(n);
    }
  }

  function closeCastEditor() {
    if (!S.lb || !S.lb.editor) return;
    S.lb.editor.remove();
    S.lb.editor = null;
    S.lb.editing = null;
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
    if (!S.lb) return;
    const c = S.lb.castList[k];
    if (!c) return;
    const d = S.lb.doc;
    const el = d.createElement('div');
    el.className = 'nai-il-chipmenu';
    const say = (t) => { if (S.lb && S.lb.mini) miniSay(t, 3200); else if (S.lb) { const m = S.lb.tools.querySelector('.nai-il-tool-msg'); if (m) m.textContent = t; } };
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
    const own = ((S.lb.castData && S.lb.castData.w) || []).filter((w) => who && String(w.who || '').trim().toLowerCase() === who && w.o !== c.o).slice(0, 6);
    for (const w of own) {
      item('👗 ' + (w.def ? '⭐ ' : '') + w.n, () => {
        if (!sendCastRequest({ i: c.i, o: w.o })) { say(CAST_MISSING); return; }
        c.o = w.o;
        say('👗 ' + (c.n || 'Character') + ' now wears: ' + w.n + '. Press 🔄 to draw it.');
      });
    }
    item('✏️ Open the card…', () => openCastEditor(k));
    d.body.appendChild(el);
    const view = S.lb.win || window;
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

  // 📂 Saved appearances: the same card as a character's, by name – for someone who is not in the scene (yet).
  // The NovelAI script keeps it with the story and uses it when the story brings the character in.
  function openSavedEditor(preName) {
    if (!S.lb) return;
    if (S.lb.editing && S.lb.editing.saved && preName === undefined) { closeCastEditor(); return; } // click again closes
    const d = S.lb.doc;
    const data = S.lb.castData || {};
    const looks = new Map((data.sl || []).map((x) => [String(x[0]).trim().toLowerCase(), String(x[1] || '')]));
    const names = () => ((S.lb && S.lb.castData && S.lb.castData.saved) || []).map(String);
    const card = d.createElement('div');
    card.className = 'nai-il-cedit';
    const h = d.createElement('h3');
    const chip = d.createElement('span');
    chip.className = 'nai-il-chip';
    chip.textContent = '📂';
    chip.style.background = 'rgba(255,255,255,.14)';
    const ht = d.createElement('span');
    ht.textContent = 'Saved appearances';
    h.append(chip, ht);
    const info = d.createElement('div');
    info.className = 'nai-il-cedit-msg';
    info.style.cssText = 'display:block;margin:0 0 8px;opacity:.8';
    info.textContent = 'How a character looks, set before they appear: when the story brings them into a scene, this appearance is used.';
    card.append(h, info);
    // 📖 everyone to choose from: the protagonist first, then the lorebook's characters, then others already saved
    const pick = d.createElement('select');
    pick.className = 'nai-il-saved-pick';
    pick.style.cssText = 'width:100%;margin:0 0 8px;padding:6px 8px;border-radius:8px;background:rgba(0,0,0,.35);color:inherit;border:1px solid rgba(255,255,255,.25);font:inherit';
    card.appendChild(pick);
    const low = (n) => String(n || '').trim().toLowerCase();
    const cd = () => (S.lb && S.lb.castData) || {};
    const everyone = () => { // [{ n, hero, lore, saved, scene, extra }]
      const data = cd(), hero = String(data.hero || '').trim(), out = [], seen = new Set();
      const sv = new Set((data.saved || []).map(low)), sc = new Set(((S.lb && S.lb.castList) || []).map((c) => low(c.n)));
      const ex = new Map((data.sx || []).map((x) => [low(x[0]), String(x[1] || '')]));
      const add = (n, lore) => { n = String(n || '').trim(); if (!n || seen.has(low(n))) return; seen.add(low(n));
        out.push({ n, hero: !!hero && low(n) === low(hero), lore, saved: sv.has(low(n)), scene: sc.has(low(n)), extra: ex.get(low(n)) || '' }); };
      if (hero) add(hero, (data.lc || []).some((x) => low(x) === low(hero)));
      for (const n of data.lc || []) add(n, true);
      for (const n of data.saved || []) add(n, false);
      for (const c of (S.lb && S.lb.castList) || []) add(c.n, false);
      return out;
    };
    const field = (label, multi, hint) => {
      const l = d.createElement('label');
      l.textContent = label;
      const f = d.createElement(multi ? 'textarea' : 'input');
      if (!multi) f.type = 'text';
      if (hint) f.placeholder = hint;
      card.append(l, f);
      return f;
    };
    const fName = field('Name', false, 'the name the story uses, e.g. Rangiku Matsumoto');
    const fLook = field('Appearance (body, hair, eyes…)', true, 'e.g. 1girl, tall woman, long blue hair, cat ears, green eyes');
    const fOutfit = field('Usual outfit (optional – becomes their ⭐ default in the 👗 wardrobe)', true, 'e.g. black kimono, white sash');
    fOutfit.style.minHeight = '2.8em';
    const msg = d.createElement('span');
    msg.className = 'nai-il-cedit-msg';
    const isSaved = () => names().some((n) => n.trim().toLowerCase() === fName.value.trim().toLowerCase());
    const save = d.createElement('button');
    save.type = 'button';
    save.className = 'primary';
    const del = d.createElement('button');
    del.type = 'button';
    del.className = 'danger';
    del.textContent = '🗑 Delete';
    const upd = () => {
      save.textContent = isSaved() ? '💾 Update' : '💾 Save';
      del.style.display = isSaved() ? '' : 'none';
      const known = looks.get(fName.value.trim().toLowerCase());
      fLook.placeholder = isSaved() && known === undefined ? 'already saved – type here to replace it' : 'e.g. 1girl, tall woman, long blue hair, cat ears, green eyes';
    };
    const load = (n) => { fName.value = n; fLook.value = looks.get(n.trim().toLowerCase()) || ''; fOutfit.value = ''; msg.textContent = ''; upd(); fLook.focus(); };
    const chosen = new Set(); // ➕ the names ticked in the list below
    let lastTick = -1;
    const fillPicks = () => {
      const all = everyone();
      pick.textContent = '';
      const first = d.createElement('option');
      first.value = '';
      first.textContent = all.length ? '📖 Choose a character… (' + all.length + ')' : '📖 No characters yet – type a name below';
      pick.appendChild(first);
      const group = (title, items) => {
        if (!items.length) return;
        const g = d.createElement('optgroup');
        g.label = title;
        for (const c of items) { const o = d.createElement('option'); o.value = c.n; o.textContent = c.n + (c.saved ? ' ✓ saved' : '') + (c.scene ? ' • in the scene' : ''); g.appendChild(o); }
        pick.appendChild(g);
      };
      group('⭐ Protagonist', all.filter((c) => c.hero));
      group('Lorebook characters', all.filter((c) => !c.hero && c.lore));
      group('Others', all.filter((c) => !c.hero && !c.lore));
      // the list for several at once
      listBox.textContent = '';
      all.forEach((c, k) => {
        const b = d.createElement('button');
        b.type = 'button';
        b.dataset.name = c.n;
        b.textContent = (c.hero ? '⭐ ' : '') + c.n + (c.saved ? ' ✓' : '') + (c.extra ? ' +' : '');
        b.title = c.n + (c.saved ? '\nHas a saved appearance' : '\nNo saved appearance yet: tags wait until the script makes one') + (c.extra ? '\nWaiting tags: ' + c.extra : '');
        const on = chosen.has(low(c.n));
        b.style.cssText = 'padding:3px 9px;border-radius:999px;cursor:pointer;font:inherit;font-size:12px;border:1px solid ' + (on ? '#f5f3c2' : 'rgba(255,255,255,.25)') + ';background:' + (on ? 'rgba(245,243,194,.22)' : 'rgba(255,255,255,.06)') + ';color:inherit';
        if (on) b.classList.add('nai-il-on');
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (e.shiftKey && lastTick >= 0) { const a = Math.min(lastTick, k), z = Math.max(lastTick, k); for (let i = a; i <= z; i++) chosen.add(low(all[i].n)); } // Shift: everyone in between
          else if (chosen.has(low(c.n))) chosen.delete(low(c.n)); else chosen.add(low(c.n));
          lastTick = k;
          fillPicks();
        });
        listBox.appendChild(b);
      });
      for (const n of [...chosen]) if (!all.some((c) => low(c.n) === n)) chosen.delete(n);
      addBtn.textContent = '➕ Add to ' + chosen.size + ' selected';
      remBtn.textContent = '➖ Remove';
      addBtn.disabled = remBtn.disabled = !chosen.size;
    };
    // ➕ several at once
    const bTitle = d.createElement('label');
    bTitle.textContent = 'Several at once – click names (Shift+click: everyone in between), then add tags to all of them';
    bTitle.style.marginTop = '12px';
    const listBox = d.createElement('div');
    listBox.className = 'nai-il-saved-list';
    listBox.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;max-height:132px;overflow:auto;margin:4px 0 6px';
    const bRow = d.createElement('div');
    bRow.className = 'nai-il-wardrobe-row';
    const bTags = d.createElement('input');
    bTags.type = 'text';
    bTags.placeholder = 'tags, e.g. muscular, fitness';
    const addBtn = d.createElement('button');
    addBtn.type = 'button';
    const remBtn = d.createElement('button');
    remBtn.type = 'button';
    remBtn.title = 'Take these tags off the selected characters again';
    const allBtn = d.createElement('button');
    allBtn.type = 'button';
    allBtn.textContent = 'All / none';
    allBtn.addEventListener('click', (e) => { e.stopPropagation(); const all = everyone(); if (chosen.size >= all.length) chosen.clear(); else for (const c of all) chosen.add(low(c.n)); fillPicks(); });
    const bMsg = d.createElement('div');
    bMsg.className = 'nai-il-cedit-msg';
    bMsg.style.cssText = 'display:block;margin:4px 0 0;min-height:1.2em';
    const batch = (mode) => (e) => {
      e.stopPropagation();
      const tags = bTags.value.split(',').map((x) => x.trim()).filter(Boolean).join(', ');
      const who = everyone().filter((c) => chosen.has(low(c.n)));
      if (!who.length) { bMsg.textContent = 'Click the names first.'; return; }
      if (!tags) { bMsg.textContent = 'Type the tags first, e.g. muscular, fitness.'; return; }
      const req = { batch: { names: who.map((c) => c.n) } };
      req.batch[mode] = tags;
      if (!sendCastRequest(req)) { bMsg.textContent = CAST_MISSING; return; }
      const withLook = who.filter((c) => c.saved).length, waiting = who.length - withLook;
      bMsg.textContent = (mode === 'add' ? '➕ "' + tags + '" added to ' : '➖ "' + tags + '" removed from ') + who.length + ' character' + (who.length === 1 ? '' : 's') + '.' +
        (mode === 'add' && waiting ? ' ' + waiting + ' ha' + (waiting === 1 ? 's' : 've') + ' no saved appearance yet: the tags are put on when the script makes it.' : '');
      const started = Date.now(), before = JSON.stringify([cd().sl, cd().sx]);
      const poll = setInterval(() => {
        if (!S.lb || S.lb.editor !== card) { clearInterval(poll); return; }
        const now = readCastData();
        if (now && JSON.stringify([now.sl, now.sx]) !== before || Date.now() - started > 8000) {
          clearInterval(poll);
          if (now) { S.lb.castData = now; for (const x of now.sl || []) looks.set(low(x[0]), String(x[1] || '')); }
          const cur = looks.get(low(fName.value)); if (cur !== undefined && low(fName.value) && who.some((c) => low(c.n) === low(fName.value))) fLook.value = cur;
          fillPicks();
        }
      }, 500);
    };
    addBtn.addEventListener('click', batch('add'));
    remBtn.addEventListener('click', batch('remove'));
    bTags.style.cssText = 'width:100%;box-sizing:border-box;margin:0 0 6px';
    bRow.append(addBtn, remBtn, allBtn);
    pick.addEventListener('change', () => { if (pick.value) load(pick.value); pick.value = ''; });
    fName.addEventListener('input', upd);
    fName.addEventListener('change', () => { const known = looks.get(fName.value.trim().toLowerCase()); if (known !== undefined && !fLook.value.trim()) fLook.value = known; });
    // after a request: wait until the script's list shows it, then say so
    const settle = (want, okText) => {
      const who = fName.value.trim().toLowerCase(), started = Date.now();
      const poll = setInterval(() => {
        if (!S.lb || S.lb.editor !== card) { clearInterval(poll); return; }
        const now = readCastData();
        if (now) { S.lb.castData = now; for (const x of now.sl || []) looks.set(String(x[0]).trim().toLowerCase(), String(x[1] || '')); }
        const has = !!now && (now.saved || []).some((n) => String(n).trim().toLowerCase() === who);
        const there = has === want && (!want || !fLook.value.trim() || looks.get(who) === fLook.value.trim() || !(now.sl || []).some((x) => String(x[0]).trim().toLowerCase() === who));
        if (there || Date.now() - started > 12000) {
          clearInterval(poll);
          if (!want) looks.delete(who);
          msg.textContent = there ? okText : 'No answer yet – check the status line in the NovelAI panel.';
          fillPicks(); upd(); renderCast(true);
        }
      }, 500);
    };
    save.addEventListener('click', (e) => {
      e.stopPropagation();
      const n = fName.value.trim(), l = fLook.value.trim(), o = fOutfit.value.trim();
      if (!n) { msg.textContent = 'Give the character a name first.'; return; }
      if (!l && !isSaved()) { msg.textContent = 'Type an appearance first.'; return; }
      if (!l && !o) { msg.textContent = 'Type an appearance (or an outfit) to save.'; return; }
      if (!sendCastRequest({ preset: { n, l, o } })) { msg.textContent = CAST_MISSING; return; }
      msg.textContent = 'Saving…';
      settle(true, 'Saved ✓ – ' + n + ' will look like this when the story brings them in.');
    });
    let armed = false;
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!armed) { armed = true; del.textContent = '🗑 Click again to delete'; setTimeout(() => { if (armed) { armed = false; del.textContent = '🗑 Delete'; } }, 4000); return; }
      armed = false; del.textContent = '🗑 Delete';
      if (!sendCastRequest({ preset: { n: fName.value.trim(), del: true } })) { msg.textContent = CAST_MISSING; return; }
      msg.textContent = 'Deleting…';
      settle(false, 'Deleted.');
    });
    const close = d.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.addEventListener('click', (e) => { e.stopPropagation(); closeCastEditor(); });
    const row = d.createElement('div');
    row.className = 'nai-il-cedit-row';
    row.append(del, msg, close, save);
    card.appendChild(row);
    card.append(bTitle, listBox, bTags, bRow, bMsg);
    fillPicks();
    showCard(card, { saved: true });
    if (preName) load(preName); else { upd(); fName.focus(); }
  }

  function openCastEditor(k) {
    if (!S.lb) return;
    const c = S.lb.castList[k];
    if (!c) return;
    if (S.lb.editing && S.lb.editing.i === c.i) { closeCastEditor(); return; } // click again closes
    const d = S.lb.doc;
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

    // 📖 somebody from the lorebook: the script reads the entry and the fields are filled; nothing changes before 💾 Save
    const lsel = d.createElement('select');
    lsel.className = 'nai-il-lore-pick';
    const lnote = d.createElement('span');
    lnote.className = 'nai-il-cedit-msg';
    lnote.style.flex = 'none';
    const fillLore = () => {
      const data = readCastData() || S.lb.castData || {}, names = data.lc || [], here = (data.c || []).filter((x) => x.i !== c.i).map((x) => String(x.n || '').trim().toLowerCase());
      lsel.textContent = '';
      const opt = (v, t, off) => { const o = d.createElement('option'); o.value = v; o.textContent = t; o.disabled = !!off; lsel.appendChild(o); };
      opt('', names.length ? '📖 Choose from the lorebook… (' + names.length + ')' : '📖 No characters in the lorebook yet');
      for (const n of names) { const taken = here.includes(String(n).trim().toLowerCase()); opt(n, n + (taken ? ' (already in the scene)' : ''), taken); }
      lsel.disabled = !names.length;
    };
    fillLore();
    lsel.addEventListener('change', () => {
      const n = lsel.value;
      if (!n) return;
      if (!scriptAtLeast(3, 74)) { lnote.textContent = 'This needs Story Illustrator 3.74 or newer – import the newest script.'; lsel.value = ''; return; }
      const id = 'p' + Date.now().toString(36), was = { n: fName.value, l: fLook.value, o: fOutfit.value }, started = Date.now();
      if (!sendCastRequest({ lorepick: { id, n } })) { lnote.textContent = CAST_MISSING; lsel.value = ''; return; }
      lsel.disabled = true;
      lnote.textContent = '📖 Reading ' + n + '…';
      const done = (t) => { clearInterval(poll); fillLore(); lnote.textContent = t; };
      const poll = setInterval(() => {
        if (!S.lb || S.lb.editor !== card) { clearInterval(poll); return; }
        const got = (readCastData() || {}).lp;
        if (got && got.id === id) {
          if (got.err) { done(got.err); return; }
          if (fName.value === was.n) fName.value = got.n; // (what you typed in the meantime stays)
          if (fLook.value === was.l && got.l) fLook.value = got.l;
          const same = was.n.trim().toLowerCase() === String(got.n).toLowerCase(); // the same person goes on wearing what they wear
          const dressed = fOutfit.value === was.o && got.o && (!same || !was.o.trim());
          if (dressed) fOutfit.value = got.o;
          updRemember(); fillPick();
          done('📖 ' + got.n + (got.s ? ' (your saved appearance)' : '') + (dressed ? ' with the usual outfit' : was.o.trim() ? ', the outfit stays as it was' : '') + '. Press 💾 Save to use it.');
        } else if (Date.now() - started > 60000) done('No answer came – check the status line in the NovelAI panel.');
      }, 500);
    });
    h.after(lsel, lnote);

    // 💾 remember the appearance (Look + UC) – saved apart from the outfit
    const remember = d.createElement('label');
    remember.className = 'nai-il-cedit-check';
    const rememberBox = d.createElement('input');
    rememberBox.type = 'checkbox';
    const rememberText = d.createElement('span');
    const savedNames = (S.lb.castData && S.lb.castData.saved) || [];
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
    const wardrobe = (S.lb.castData && S.lb.castData.w) || [];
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
        askYes(ask + '\n\nThis cannot be undone.', 'Remove', d).then((yes) => { if (yes) clearNow(); });
      });
      const clearNow = () => {
        const who = fName.value.trim();
        const mine = (w) => String(w.who || '').trim().toLowerCase() === who.toLowerCase();
        const going = wardrobe.filter((w) => (all ? true : mine(w) && !w.def));
        if (!going.length) return;
        if (!sendCastRequest({ wclear: all ? { all: true } : { who } })) { msg.textContent = CAST_MISSING; return; }
        for (let k = wardrobe.length - 1; k >= 0; k--) if (going.includes(wardrobe[k])) wardrobe.splice(k, 1);
        fillPick();
        msg.textContent = '🧹 Removed ' + going.length + ' saved outfit' + (going.length === 1 ? '' : 's') + ' ✓';
      };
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
        if (!S.lb || S.lb.editor !== card) { clearInterval(poll); return; }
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
      setTimeout(() => { if (S.lb && S.lb.editor === card) closeCastEditor(); }, 600);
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
        if (!S.lb || S.lb.editor !== card) { clearInterval(poll); return; }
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
  const VN_OPT_DEFAULTS = { bgSize: 'normal', spSize: 'normal', frame: 'cowboy', steps: 'same', emotions: 'all', unlisted: 'standard' };
  // 🧍 Characters who are not in the Lorebook stand on the stage as a standard figure – a woman's or a man's – instead of
  // a sprite of their own (no pictures to make, no Anlas). Your own figures can replace the built-in ones (💰 Picture
  // settings → Standard figures); they stay in this browser.
  const STD_SVG = { f: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 400 900\"><defs><linearGradient id=\"g\" x1=\"0\" x2=\"1\" y1=\"0\" y2=\"0\"><stop offset=\"0\" stop-color=\"#c7cbd3\"/><stop offset=\".35\" stop-color=\"#f4f5f8\"/><stop offset=\".7\" stop-color=\"#e6e8ee\"/><stop offset=\"1\" stop-color=\"#b9bec8\"/></linearGradient><radialGradient id=\"h\" cx=\".42\" cy=\".38\" r=\".7\"><stop offset=\"0\" stop-color=\"#fafbfc\"/><stop offset=\".7\" stop-color=\"#e2e5eb\"/><stop offset=\"1\" stop-color=\"#bfc4cd\"/></radialGradient></defs><g stroke=\"#9aa0ab\" stroke-width=\"2.2\" stroke-linejoin=\"round\">  <path fill=\"url(#g)\" d=\"M140 238 C120 248 114 288 112 336 C110 396 108 446 112 496 C114 536 118 570 124 596 C127 610 141 610 142 596 C144 566 142 532 142 496 C144 446 148 396 152 346 C154 306 156 268 154 246 Z\"/><path fill=\"url(#g)\" d=\"M260 238 C280 248 286 288 288 336 C290 396 292 446 288 496 C286 536 282 570 276 596 C273 610 259 610 258 596 C256 566 258 532 258 496 C256 446 252 396 248 346 C246 306 244 268 246 246 Z\"/>  <path fill=\"url(#g)\" d=\"M130 540 C126 620 132 710 148 800 L158 900 L198 900 L200 640 C200 600 198 560 196 540 Z\"/><path fill=\"url(#g)\" d=\"M270 540 C274 620 268 710 252 800 L242 900 L202 900 L200 640 C200 600 202 560 204 540 Z\"/>  <path fill=\"url(#g)\" d=\"M180 200 L220 200 C224 220 234 228 256 234 C272 240 276 254 272 282 C270 300 266 312 264 330 C262 360 248 392 242 420 C238 446 248 476 262 500 C274 520 276 536 272 552 C262 574 230 586 200 588 C170 586 138 574 128 552 C124 536 126 520 138 500 C152 476 162 446 158 420 C152 392 138 360 136 330 C134 312 130 300 128 282 C124 254 128 240 144 234 C166 228 176 220 180 200 Z\"/>  <path fill=\"none\" d=\"M142 322 C154 360 192 362 200 340 C208 362 246 360 258 322\" stroke-width=\"2\"/>  <path fill=\"url(#g)\" d=\"M178 160 L222 160 L226 214 C214 222 186 222 174 214 Z\"/>  <ellipse cx=\"200\" cy=\"108\" rx=\"54\" ry=\"66\" fill=\"url(#h)\"/><ellipse cx=\"146\" cy=\"118\" rx=\"9\" ry=\"16\" fill=\"url(#h)\"/><ellipse cx=\"254\" cy=\"118\" rx=\"9\" ry=\"16\" fill=\"url(#h)\"/></g><g fill=\"none\" stroke=\"#b6bbc5\" stroke-width=\"1.6\"><path d=\"M200 42 C196 90 196 140 200 174\"/><path d=\"M148 106 C170 116 230 116 252 106\"/><path d=\"M200 214 L200 584\"/><path d=\"M158 430 C180 440 220 440 242 430\"/><path d=\"M128 540 C160 552 240 552 272 540\"/><path d=\"M175 560 C172 680 178 780 178 900\"/><path d=\"M225 560 C228 680 222 780 222 900\"/></g></svg>",
    m: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 400 900\"><defs><linearGradient id=\"g\" x1=\"0\" x2=\"1\" y1=\"0\" y2=\"0\"><stop offset=\"0\" stop-color=\"#c7cbd3\"/><stop offset=\".35\" stop-color=\"#f4f5f8\"/><stop offset=\".7\" stop-color=\"#e6e8ee\"/><stop offset=\"1\" stop-color=\"#b9bec8\"/></linearGradient><radialGradient id=\"h\" cx=\".42\" cy=\".38\" r=\".7\"><stop offset=\"0\" stop-color=\"#fafbfc\"/><stop offset=\".7\" stop-color=\"#e2e5eb\"/><stop offset=\"1\" stop-color=\"#bfc4cd\"/></radialGradient></defs><g stroke=\"#9aa0ab\" stroke-width=\"2.2\" stroke-linejoin=\"round\">  <path fill=\"url(#g)\" d=\"M112 236 C84 250 78 292 76 344 C74 404 74 454 82 504 C86 544 94 579 102 604 C106 618 124 618 126 604 C128 574 122 539 122 504 C124 454 130 404 134 354 C136 314 136 274 134 246 Z\"/><path fill=\"url(#g)\" d=\"M288 236 C316 250 322 292 324 344 C326 404 326 454 318 504 C314 544 306 579 298 604 C294 618 276 618 274 604 C272 574 278 539 278 504 C276 454 270 404 266 354 C264 314 264 274 266 246 Z\"/>  <path fill=\"url(#g)\" d=\"M138 524 C132 600 130 700 146 800 L156 900 L198 900 L200 640 C200 600 198 560 196 540 Z\"/><path fill=\"url(#g)\" d=\"M262 524 C268 600 270 700 254 800 L244 900 L202 900 L200 640 C200 600 202 560 204 540 Z\"/>  <path fill=\"url(#g)\" d=\"M172 200 L228 200 C232 220 244 226 276 232 C300 238 308 252 306 280 C302 320 290 350 280 382 C270 414 262 440 262 470 C264 500 268 520 266 544 C258 570 230 584 200 588 C170 584 142 570 134 544 C132 520 136 500 138 470 C138 440 130 414 120 382 C110 350 98 320 94 280 C92 252 100 238 124 232 C156 226 168 220 172 200 Z\"/>  <path fill=\"none\" d=\"M140 330 C170 350 196 346 200 336 C204 346 230 350 260 330\" stroke-width=\"2\"/>  <path fill=\"url(#g)\" d=\"M174 160 L226 160 L230 214 C214 222 186 222 174 214 Z\"/>  <ellipse cx=\"200\" cy=\"106\" rx=\"56\" ry=\"68\" fill=\"url(#h)\"/><ellipse cx=\"146\" cy=\"118\" rx=\"9\" ry=\"16\" fill=\"url(#h)\"/><ellipse cx=\"254\" cy=\"118\" rx=\"9\" ry=\"16\" fill=\"url(#h)\"/></g><g fill=\"none\" stroke=\"#b6bbc5\" stroke-width=\"1.6\"><path d=\"M200 42 C196 90 196 140 200 174\"/><path d=\"M148 106 C170 116 230 116 252 106\"/><path d=\"M200 214 L200 584\"/><path d=\"M134 440 C170 452 230 452 266 440\"/><path d=\"M128 540 C160 552 240 552 272 540\"/><path d=\"M175 560 C172 680 178 780 178 900\"/><path d=\"M225 560 C228 680 222 780 222 900\"/></g></svg>" };
  const stdBuiltIn = (sx) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(STD_SVG[sx === 'm' ? 'm' : 'f']);
  const stdOn = (ch) => vnOpt().unlisted !== 'generate' && ch && ch.lb === 0; // (an older script sends no lb: sprites as before)
  async function stdSpriteUrl(ch) {
    const sx = ch.sx === 'm' ? 'm' : 'f';
    return (await assetUrl('std|' + sx)) || stdBuiltIn(sx);
  }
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
      let blob = await firstFileFromZip(await callImageApi(job.req, { priority: 1 }));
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
    for (const ch of vn.chars || []) if (!stdOn(ch)) enqueue(spriteJob(vn, ch, 'neutral'), 0);
    if (!vnPrefetch()) return;
    for (const l of vn.lines) {
      const ch = (vn.chars || []).find((c) => c.n === l.f);
      if (ch && !stdOn(ch) && l.e && l.e !== 'neutral') enqueue(spriteJob(vn, ch, l.e), 1);
    }
  }

  // ---- the stage ----
  function buildStage(vn) {
    const d = S.lb.doc;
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
      const tag = d.createElement('div'); // 🧍 a standard figure wears its name
      tag.className = 'nai-il-vnstdtag';
      tag.textContent = ch.n;
      tag.style.cssText = 'display:none;position:absolute;left:50%;top:2%;transform:translateX(-50%);padding:3px 10px;border-radius:999px;font:600 13px sans-serif;color:#fff;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.4);background:' + CAST_COLORS[k % CAST_COLORS.length];
      box.append(ph, im, tag);
      actors.appendChild(box);
      return { ch, box, im, ph, tag, k, emotion: 'neutral', shownKey: null };
    });
    return { vn, stage, bg, cg, chip, name, sprites, cur: null };
  }

  async function paintStage() {
    const st = S.lb && S.lb.vnStage;
    if (!st || !st.stage.isConnected) return;
    const vn = st.vn;
    const line = st.cur || { s: '', f: '', e: 'neutral' };
    // CG: a full picture made after this scene was received covers the stage until the next scene
    const nw = latestEntry(getHistory()); // redrawn old scenes are not this moment's picture
    const cgOn = !st.past && nw && st.since && nw.t > st.since && !jobs.size;
    if (cgOn) {
      const u = await urlFor(nw.id);
      if (u && st.cg.getAttribute('src') !== u) st.cg.src = u;
      S.lb.link.href = u || S.lb.link.href;
      S.lb.link.download = 'illustration-' + nw.id + '.png';
    }
    st.cg.classList.toggle('on', !!cgOn);
    // background
    const bj = bgJob(vn);
    const bu = await assetUrl(bj.key);
    if (bu) { if (st.bg.getAttribute('src') !== bu) { st.bg.classList.remove('on'); st.bg.src = bu; } }
    else if (S.lb.vnLastBg && !st.bg.getAttribute('src')) st.bg.src = S.lb.vnLastBg; // keep the old place until the new one is ready
    if (bu) S.lb.vnLastBg = bu;
    // focus character's emotion follows the line; the others keep theirs
    if (line.f) for (const s of st.sprites) if (s.ch.n === line.f) s.emotion = line.e || 'neutral';
    const someoneSpeaks = !!line.s && st.sprites.some((s) => s.ch.n === line.s);
    for (const s of st.sprites) {
      let url = null;
      const std = stdOn(s.ch);
      if (std) url = await stdSpriteUrl(s.ch); // 🧍 not in the Lorebook: the standard figure
      s.box.classList.toggle('std', std);
      if (s.tag) s.tag.style.display = std ? 'block' : 'none';
      if (!std) for (const emo of [s.emotion, 'neutral']) {
        const job = spriteJob(vn, s.ch, emo);
        url = await assetUrl(job.key);
        if (url) break;
        if (vnAutoSprites() && !st.past) enqueue(job, 0); // needed right now (older scenes use what is saved)
      }
      if (!url) url = S.lb.vnSpriteFallback && S.lb.vnSpriteFallback[s.ch.n]; // their last face from an earlier scene
      if (url) {
        if (s.im.getAttribute('src') !== url) { s.im.classList.remove('on'); s.im.src = url; }
        if (!std) { S.lb.vnSpriteFallback = S.lb.vnSpriteFallback || {}; S.lb.vnSpriteFallback[s.ch.n] = url; }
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
    const v = S.lb.viewer;
    const gen = vnGenGet();
    const edited = S.lb.vnEdit && S.lb.vnEdit.id === vn.id && (!gen || gen.at <= S.lb.vnEdit.at) ? S.lb.vnEdit.text : null;
    const latest = gen && gen.t && squashLine(vn.t || '') !== squashLine(gen.t) ? gen.t : null;
    const override = edited || latest; // the newest generation, even before the script has tagged it
    const script = vnScript(vn, override);
    if (S.lb.vnId === vn.id && S.lb.sig === script.sig && S.lb.frame && S.lb.frame.isConnected) { refreshStage(); return true; }
    const newScene = S.lb.vnId !== vn.id;
    const frame = document.createElement('div');
    frame.className = 'nai-il-frame nai-il-vnframe';
    const st = buildStage(vn);
    st.since = newScene ? Date.now() : (S.lb.vnStage && S.lb.vnStage.since) || Date.now();
    if (!newScene && S.lb.vnStage) st.sprites.forEach((s, i) => { const o = S.lb.vnStage.sprites[i]; if (o && o.ch.n === s.ch.n) s.emotion = o.emotion; });
    frame.appendChild(st.stage);
    const turn = vnInputMode() !== 'off' ? { mode: vnInputMode(), viewer: v, send: (t, kind) => sendTurn(v, t, kind) } : null;
    const box = makeVnBox(script, VN_PAGE_CHARS, vnContinue() ? continueStory : null, turn, (newText) => {
      S.lb.vnEdit = { id: vn.id, text: newText, at: Date.now() };
      return editStoryText(v, null, script.full, newText);
    }, (page) => { st.cur = script.meta[page] || null; refreshStage(); });
    st.stage.appendChild(box);
    if (S.lb.frame) S.lb.frame.replaceWith(frame); else S.lb.center.insertBefore(frame, S.lb.center.firstChild);
    S.lb.frame = frame;
    S.lb.vnStage = st;
    S.lb.vnId = vn.id;
    S.lb.id = null;
    S.lb.sig = script.sig;
    if (newScene) prepareVn(vn);
    layoutLightbox();
    refreshStage();
    return true;
  }

  // Side by side when the image leaves room on its left and right, otherwise stacked.
  function layoutLightbox() {
    if (!S.lb || !S.lb.el.isConnected) return;
    const el = S.lb.el;
    const view = S.lb.win || window;
    const cs = view.getComputedStyle(el);
    const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const stageEl = S.lb.frame && S.lb.frame.querySelector('.nai-il-vnstage');
    const img = stageEl ? null : S.lb.frame && S.lb.frame.querySelector('img');
    const aspect = stageEl ? VN_BG.w / VN_BG.h : img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 832 / 1216;
    const GAP = 12;
    const imgW = Math.min(aspect * H, W);
    const side = Math.floor((W - imgW - 2 * GAP) / 2);
    const horizontal = !S.lb.mini && side >= 64;
    el.classList.toggle('nai-il-lb-h', horizontal);
    el.classList.toggle('nai-il-lb-v', !horizontal);
    if (horizontal) {
      const sw = Math.min(210, side);
      el.style.setProperty('--nai-il-side', sw + 'px');
      el.classList.toggle('nai-il-compact', sw < 150);
    } else el.classList.remove('nai-il-compact');
    if (stageEl) {
      const cw = Math.max(80, S.lb.center.clientWidth), chh = Math.max(80, S.lb.center.clientHeight);
      const sw = Math.min(cw, chh * aspect);
      stageEl.style.width = Math.floor(sw) + 'px';
      stageEl.style.height = Math.floor(sw / aspect) + 'px';
      stageEl.style.fontSize = Math.max(11, Math.min(20, sw / 55)) + 'px';
      refreshStage();
    }
    if (img) {
      img.style.maxWidth = Math.max(80, S.lb.center.clientWidth) + 'px';
      img.style.maxHeight = Math.max(80, S.lb.center.clientHeight) + 'px';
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
  S.storyKeySolid = false; // the key came from the address or from the script's tag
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
    try { const id = new URLSearchParams(location.search).get('id'); if (id) { S.storyKeySolid = true; return 'id:' + id; } } catch (e) { /* ignore */ }
    const t = storyText();
    const sid = scriptStoryId();
    if (sid) {
      S.storyKeySolid = true;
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
    S.storyKeySolid = false;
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
    if (!S.lb) return;
    const d = S.lb.doc;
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
      if (!S.lb || !card.isConnected) return;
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
  // 🖼 the picture of where the story is now (the newest scene's chosen picture, or the newest picture made) → object URL or null
  async function sceneNowUrl() {
    const list = getScenes();
    for (let i = list.length - 1; i >= 0; i--) {
      const ids = list[i].imgs || [];
      for (const id of [ids[Math.min(list[i].pick || 0, ids.length - 1)], ...[...ids].reverse()]) { if (!id) continue; const u = await urlFor(id).catch(() => null); if (u) return u; }
    }
    const h = getHistory();
    for (let j = h.length - 1; j >= 0 && j >= h.length - 8; j--) { const u = await urlFor(h[j].id).catch(() => null); if (u) return u; }
    return null;
  }
  S.sceneNowUrl = sceneNowUrl;
  function setScenes(list, k) {
    k = k === undefined ? storyKey() : k;
    if (!k) return;
    const before = GM_getValue(scenesSlot(k), []) || [];
    while (list.length > SCENES_LIMIT) list.shift();
    GM_setValue(scenesSlot(k), list);
    scenesCache.k = k; scenesCache.list = list.slice(); scenesCache.at = Date.now();
    const idx = GM_getValue('sceneStories', {});
    idx[k] = Date.now();
    const keys = Object.keys(idx).sort((a, b) => idx[b] - idx[a]);
    const freed = [];
    for (const old of keys.slice(40)) { // keep the 40 latest stories
      for (const s of GM_getValue(scenesSlot(old), []) || []) freed.push(...((s && s.imgs) || []));
      GM_deleteValue(scenesSlot(old)); delete idx[old];
    }
    GM_setValue('sceneStories', idx);
    // pictures of scenes that left the list go too – unless the history or another scene still uses them
    const now = new Set();
    for (const s of list) for (const id of (s && s.imgs) || []) now.add(id);
    for (const s of before) for (const id of (s && s.imgs) || []) if (!now.has(id)) freed.push(id);
    if (freed.length) freeImages(freed);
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
    try { S.questScan?.(text, false); } catch (e) { /* quests are an extra */ } // 📜 does this text give you enemies to defeat?
    try { S.invScan?.(text, false); } catch (e) { /* the inventory is an extra */ } // 👜 …or something to carry?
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
  // The scene a new picture belongs to, decided when it is asked for: the one with the same text, else the newest.
  function sceneForPicture(k, data) {
    if (!k) return null;
    const list = getScenes(k);
    if (data && data.t) {
      const q = squash(data.t);
      for (let i = list.length - 1; i >= 0; i--) if (squash(list[i].t) === q) return list[i].id;
    }
    return list.length ? list[list.length - 1].id : null;
  }
  function attachImage(imgId, data, sceneId, storyK) {
    const k = storyK || storyKey();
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
    if (!S.lb) return;
    const n = getScenes().length;
    S.lb.sceneIdx = i === null || i >= n || !n ? null : Math.max(0, i);
    S.lb.sig = null; S.lb.id = null; S.lb.vnId = null; S.lb.vnStage = null;
    closeCastEditor();
    renderLightbox();
  }
  // ◀ from the live view goes to the scene before the one on screen.
  function sceneStep(dir) {
    if (!S.lb) return;
    const list = getScenes();
    if (!list.length) return;
    if (S.lb.sceneIdx === null) {
      if (dir > 0) return;
      const gen = vnGenGet();
      const liveIsLast = gen && squash(gen.t) === squash(list[list.length - 1].t);
      goScene(Math.max(0, list.length - (liveIsLast ? 2 : 1)));
      return;
    }
    const next = S.lb.sceneIdx + dir;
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
    if (!S.lb || !S.lb.sceneBar) return;
    const m = S.lb.sceneBar.querySelector('.nai-il-sb-msg');
    if (m) m.textContent = text || '';
  }

  // The bar at the top of the picture: ◀ Scene 3 / 9 ▶ and, on an older scene, its tools.
  function updateSceneBar(force) {
    if (!S.lb || !S.lb.sceneBar) return;
    const list = getScenes();
    const i = S.lb.sceneIdx;
    const sc = i === null ? null : list[i];
    const imgs = sc ? (sc.imgs || []) : [];
    const drawingId = sc ? sceneDrawing.get(sc.id) : null;
    const job = drawingId ? jobs.get(drawingId) : null;
    if (drawingId && !job) sceneDrawing.delete(sc.id);
    const sig = [list.length, i, sc && sc.id, imgs.length, sc && sc.pick, job && job.state, layeredView()].join('|');
    if (!force && S.lb.sceneBarSig === sig) return;
    S.lb.sceneBarSig = sig;
    const bar = S.lb.sceneBar;
    const d = S.lb.doc;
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
      const box = S.lb.frame && S.lb.frame.querySelector('.nai-il-vn');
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
    if (!list.length) { S.lb.sceneIdx = null; return false; }
    if (S.lb.sceneIdx >= list.length) S.lb.sceneIdx = list.length - 1;
    const i = S.lb.sceneIdx;
    const sc = list[i];
    const imgs = sc.imgs || [];
    const imgId = imgs.length ? imgs[Math.min(sc.pick || 0, imgs.length - 1)] : null;
    const layered = !S.lb.mini && layeredView() && sc.vn && Array.isArray(sc.vn.lines) && sc.vn.lines.length;
    const url = imgId && !layered ? await urlFor(imgId) : null;
    if (!S.lb || S.lb.sceneIdx !== i) return true;
    const sig = ['past', sc.id, sc.t, imgId, !!url, !!layered, vnInputMode()].join('|');
    updateSceneBar();
    if (S.lb.sig === sig && S.lb.frame && S.lb.frame.isConnected) { if (layered) refreshStage(); return true; }
    const d = S.lb.doc;
    const next = () => {
      const n = getScenes().length;
      goScene(S.lb.sceneIdx + 1 >= n - 1 ? null : S.lb.sceneIdx + 1); // the newest scene plays live, where the story continues
      return true;
    };
    next.label = i + 1 >= list.length - 1 ? 'click for the live story' : 'click for the next scene';
    const onEdit = (newText) => {
      const old = sc.t;
      if (!editStoryText(S.lb.viewer, imgId, old, newText)) return false;
      updateScene(sc.id, { t: newText });
      const gen = vnGenGet();
      const wasGen = gen && squash(gen.t) === squash(old);
      if (wasGen) vnGenSet({ ...gen, t: newText });
      setTimeout(() => {
        if (squash(storyText()).includes(squash(newText).slice(-2000))) return;
        updateScene(sc.id, { t: old }); // the story did not take the edit
        if (wasGen) vnGenSet(gen);
        if (S.lb) { S.lb.sig = null; renderLightbox(); }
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
      S.lb.vnStage = st;
    } else {
      frame.className = 'nai-il-frame';
      if (url) {
        const img = d.createElement('img');
        img.src = url;
        img.addEventListener('load', layoutLightbox);
        frame.appendChild(img);
        S.lb.link.href = url;
        S.lb.link.download = 'illustration-' + imgId + '.png';
      } else {
        const ph = d.createElement('div');
        ph.className = 'nai-il-scene-empty';
        ph.textContent = '📚 No picture for this scene – press 🎨 Draw above to make one.';
        frame.appendChild(ph);
      }
      if (!S.lb.mini) frame.appendChild(makeVnBox(sc.t, VN_PAGE_CHARS, next, null, onEdit)); // the picture bar shows no text
      S.lb.vnStage = null;
    }
    if (S.lb.frame) S.lb.frame.replaceWith(frame); else S.lb.center.insertBefore(frame, S.lb.center.firstChild);
    S.lb.frame = frame;
    S.lb.sig = sig;
    S.lb.id = null;
    S.lb.vnId = null;
    layoutLightbox();
    if (layered) refreshStage();
    return true;
  }

  // ✏️ Change the prompt of a scene's picture, then draw it.
  function openScenePromptCard(sc, data, borrowed) {
    if (!S.lb) return;
    const d = S.lb.doc;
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
    if (!S.lb) return;
    const d = S.lb.doc;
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
    if (!S.lb) return;
    if (S.lb.editing && S.lb.editing.scenes) { closeCastEditor(); return; }
    const d = S.lb.doc;
    const list = getScenes();
    const card = d.createElement('div');
    card.className = 'nai-il-cedit nai-il-scenes-card';
    const h = d.createElement('h3');
    h.textContent = '📚 Scenes of this story – ' + list.length;
    card.appendChild(h);
    if (list.length) {
      const space = d.createElement('div');
      space.className = 'nai-il-cedit-hint nai-il-space';
      space.textContent = '💾 Counting the space the pictures use…';
      card.appendChild(space);
      storySpace(list).then((t) => { space.textContent = t; }).catch(() => space.remove());
    }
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
      b.className = 'nai-il-scene-row' + (S.lb.sceneIdx === i || (S.lb.sceneIdx === null && i === list.length - 1) ? ' on' : '');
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
      const sc = cur[S.lb.sceneIdx];
      if (!sc) return;
      const at = S.lb.sceneIdx;
      askYes('Remove scene ' + (at + 1) + ' from the list? The story text stays. Its pictures stay in the picture history; a picture that only this scene still used is deleted.', 'Remove', d).then((yes) => {
        if (!yes || !S.lb) return;
        setScenes(getScenes().filter((x) => x.id !== sc.id));
        closeCastEditor();
        goScene(Math.min(at, getScenes().length - 1));
      });
    }, S.lb.sceneIdx === null);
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
  S.lb = null; // { el, viewer, id, sig, frame, link, badge }

  function closeLightbox() {
    if (!S.lb) return;
    closeDrawer();
    clearInterval(S.lb.castTimer);
    S.lb.el.remove();
    S.lb.doc.removeEventListener('keydown', S.lb.onKey, true);
    if (S.lb.win) { clearInterval(S.lb.watch); try { if (!S.lb.win.closed) S.lb.win.close(); } catch (e) { /* already gone */ } }
    const wasMini = S.lb.mini;
    closeChipMenu();
    S.lb = null;
    if (wasMini) applyMini();
  }
  function seeded(seed) {
    let a = 0;
    for (const c of String(seed)) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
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
    miniResize = setTimeout(() => { if (S.lb && S.lb.mini) { applyMini(); layoutLightbox(); setTimeout(applyMini, 80); } else keyboardOpen(); }, 60);
  };
  window.addEventListener('resize', onMiniResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onMiniResize);
  function miniSay(text, ms) {
    if (!S.lb || !S.lb.miniMsg) return;
    S.lb.miniMsg.textContent = text;
    clearTimeout(S.lb.miniMsgTimer);
    S.lb.miniMsgTimer = setTimeout(() => { if (S.lb && S.lb.miniMsg) S.lb.miniMsg.textContent = ''; }, ms || 2600);
  }
  // "3 / 12" on the picture while an earlier scene is shown; tap it for the newest.
  function updateMiniPos() {
    if (!S.lb || !S.lb.miniPos) return;
    const past = S.lb.sceneIdx !== null && S.lb.sceneIdx !== undefined;
    S.lb.miniPos.style.display = past ? '' : 'none';
    if (past) S.lb.miniPos.textContent = (S.lb.sceneIdx + 1) + ' / ' + getScenes().length + '  ⏭';
  }
  const miniOpts = () => Object.assign({ pos: 'top', size: 'm', min: false, push: false }, GM_getValue('miniOpts', {}) || {});
  const miniWanted = () => GM_getValue('miniOn', false) === true;
  // While the picture bar is on, the NovelAI script's 🎨 Illustration controls are moved out of sight (they must stay
  // open for pictures to be made, but would cover the story). A floating window that only holds them is hidden too.
  const tucked = { root: null, win: null };
  function tuckPanel() {
    const want = !!(S.lb && S.lb.mini && S.lb.el.isConnected && miniOpts().tuck !== false);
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
    if (!S.lb || !S.lb.mini || !S.lb.el.isConnected) {
      root.classList.remove('nai-il-mini-push');
      root.style.removeProperty('--nai-il-mini-left');
      root.style.removeProperty('--nai-il-mini-top');
      root.style.removeProperty('--nai-il-mini-bottom');
      return;
    }
    const o = miniOpts();
    // 📱 a phone turned sideways: the bar stands at the left and the page is shrunk to the right of it
    const side = window.innerWidth > window.innerHeight && window.innerHeight <= 560 && o.land !== false;
    S.lb.miniSide = side;
    S.lb.el.classList.toggle('nai-il-mini-side', side);
    S.lb.el.classList.toggle('nai-il-mini-bottom', !side && o.pos === 'bottom');
    S.lb.el.classList.toggle('nai-il-mini-min', !side && !!o.min);
    S.lb.el.classList.toggle('nai-il-mini-kb', !side && keyboardOpen());
    S.lb.el.style.setProperty('--nai-il-mini-size', MINI_SIZES[o.size] || MINI_SIZES.m);
    S.lb.el.style.setProperty('--nai-il-mini-w', MINI_WIDTHS[o.size] || MINI_WIDTHS.m);
    const h = S.lb.el.offsetHeight + 'px';
    root.classList.toggle('nai-il-mini-push', side || !!o.push);
    root.style.setProperty('--nai-il-mini-left', side ? S.lb.el.offsetWidth + 'px' : '0px');
    root.style.setProperty('--nai-il-mini-top', side || o.pos === 'bottom' ? '0px' : h);
    root.style.setProperty('--nai-il-mini-bottom', !side && o.pos === 'bottom' ? h : '0px');
    if (S.lb.miniCtl) {
      const [bMin, bTuck, , bSize, bPos, bPush] = S.lb.miniCtl.querySelectorAll('button');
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
    if (S.lb && S.lb.mini) closeLightbox();
    applyMini();
    try { renderAll(); } catch (e) { /* not ready */ }
  }
  // Leaving the full screen goes back to the picture bar when it is switched on.
  function leaveLightbox() {
    const v = S.lb && S.lb.viewer;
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
      if (S.fight && S.fight.host.d === doc && S.lb && S.lb.center.contains(S.fight.el) && !(S.mapUi && S.mapUi.doc === doc) && !e.ctrlKey && !e.metaKey && !e.altKey) { // ⚔️ a fight in the scene view
        const t1 = e.target;
        if (!(t1 && t1.closest && t1.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) && !e.repeat && S.fightKey?.(e)) { e.preventDefault(); e.stopPropagation(); return; }
      }
      if ((e.key === 'm' || e.key === 'M') && !mini && !S.mapUi && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && S.mapOneScreen?.()) { // 🖥 one screen: M brings the map back
        const t0 = e.target;
        if (!(t0 && t0.closest && t0.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'))) { e.preventDefault(); e.stopPropagation(); goMap(); }
        return;
      }
      if (e.key !== 'Escape') return;
      if (S.mapUi && !S.mapUi.win && S.mapUi.doc === doc) return; // the map lies over this viewer: Esc closes the map only
      if (mini && !(S.lb && S.lb.editor)) return; // the picture bar never takes keys from the story
      e.stopPropagation();
      if (S.lb && S.lb.editor) { closeCastEditor(); return; }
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
        () => setMini(S.lb && S.lb.miniSide !== undefined && window.innerWidth > window.innerHeight && window.innerHeight <= 560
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
      actBtn('▶', 'Continue the story', () => { if (S.lb.sceneIdx !== null) goScene(null); miniSay(continueStory() ? '▶ Continuing the story…' : 'Can\'t find NovelAI\'s Send button.'); });
      actBtn('🔄', 'Draw this scene again', () => {
        const b = scriptButton(configRoot(liveViewer()), SCRIPT_BUTTONS.generate);
        if (b) { if (S.lb.sceneIdx !== null) goScene(null); b.click(); miniSay('🔄 Drawing it again…'); } else miniSay(NO_PANEL, 5000);
      });
      if (S.openMap) actBtn('🗺', 'Map: click a place to go there', () => S.openMap());
      actBtn('👎', 'The picture is wrong – say what, and it is redrawn', () => { if (S.lb.sceneIdx !== null) goScene(null); openFixCard(); });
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
        if (!from || !S.lb) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        const quick = Date.now() - from.t < 900;
        from = null;
        if (!quick) return;
        if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          swiped = Date.now();
          const before = S.lb.sceneIdx;
          sceneStep(dx > 0 ? -1 : 1); // like a photo album: swipe right for the one before
          if (S.lb.sceneIdx === before) miniSay(dx > 0 ? 'This is the first scene.' : before === null ? 'This is the newest scene.' : '');
          updateMiniPos();
        } else if (Math.abs(dy) >= 45 && Math.abs(dy) > Math.abs(dx) * 1.4 && !S.lb.miniSide) {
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
        const v = S.lb && S.lb.viewer;
        const cur = S.lb && S.lb.id;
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
      mapBack.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); goMap(); });
      center.appendChild(mapBack);
    }
    doc.body.appendChild(el);
    S.lb = { el, viewer, id: null, sig: null, frame: null, link, badge, onKey, tools, doc, win: win || null, watch: null, mini: !!mini, miniCtl,
      center, cast, castSig: null, castList: [], editor: null, editing: null, castTimer: null,
      miniPos: mini ? center.querySelector('.nai-il-mini-pos') : null, miniMsg: mini ? center.querySelector('.nai-il-mini-msg') : null,
      sceneBar, sceneBarSig: null, sceneIdx: null };
    S.lb.castTimer = setInterval(() => {
      renderCast(false);
      if (S.lb.mini) { tuckPanel(); updateMiniPos(); renderLightbox(); return; }
      updateSceneBar();
      if (S.lb.sceneIdx !== null) { renderLightbox(); return; }
      const vn = activeVn();
      if ((vn ? vn.id : null) !== (S.lb && S.lb.vnId)) renderLightbox();
      else if (vn) refreshStage();
    }, 1500);
    renderCast(true);
    if (win) {
      win.addEventListener('resize', layoutLightbox);
      // When the window is closed, forget it.
      S.lb.watch = setInterval(() => {
        if (!S.lb || S.lb.win !== win) return;
        if (win.closed) { clearInterval(S.lb.watch); clearInterval(S.lb.castTimer); S.lb = null; }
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
    if (!v) { notice('Make an image first – the visual novel window shows the 🎨 Illustration images.'); return; }
    const id = v.dataset.current;
    if (S.lb && S.lb.win && !S.lb.win.closed) { try { S.lb.win.focus(); } catch (e) { /* ignore */ } return; }
    GM_setValue('vnText', true); // the window is a visual novel – show the story text
    const win = window.open('', 'nai-il-visual-novel', 'popup=yes,width=1280,height=800');
    if (!win) { notice('The browser blocked the new window. Allow pop-ups for novelai.net and try again.'); return; }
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
    if (S.lb && !S.lb.win) closeLightbox();
  }

  // Close the visual novel window together with NovelAI.
  window.addEventListener('beforeunload', () => { if (S.lb && S.lb.win) { try { S.lb.win.close(); } catch (e) { /* ignore */ } } });

  async function renderLightbox() {
    if (!S.lb || !S.lb.el.isConnected) { S.lb = null; return; }
    if (!S.lb.viewer || !S.lb.viewer.isConnected) S.lb.viewer = liveViewer() || S.lb.viewer; // the panel was redrawn
    const v = S.lb.viewer;
    let id = v && v.dataset.current;
    if (S.lb.mini && !id) { const last = latestEntry(getHistory()); if (last) id = last.id; } // the panel is closed: the last picture
    let job = id ? jobs.get(id) : null;
    if (job && job.state === 'error') { // ❗ keep showing the last picture; the "!" tells what went wrong
      const last = latestEntry(getHistory().filter((e) => e.id !== id));
      if (last) { id = last.id; job = jobs.get(id); }
    }
    S.lb.badge.style.display = job && job.state === 'loading' ? 'block' : 'none';
    S.lb.badge.textContent = '🎨 Generating the new image…';
    if (S.lb.sceneIdx !== null && S.lb.sceneIdx !== undefined) { // 📚 an older scene
      S.lb.badge.style.display = 'none';
      if (await renderPastScene()) return;
      if (!S.lb) return;
    }
    if (!S.lb.mini) updateSceneBar();
    const vn = S.lb.mini ? null : activeVn();
    if (vn) { renderVnLightbox(vn); return; } // 🎭 layered visual novel (optional)
    if (S.lb.vnId) { S.lb.vnId = null; S.lb.vnStage = null; S.lb.id = null; } // layered mode was turned off
    // keep showing the current picture until the new one is ready
    if (job && ((S.lb.frame && !S.lb.frame.dataset.empty) || layeredView())) return;
    if (job && !S.lb.mini) { // just opened while a picture is being drawn: the picture before, meanwhile (none yet: say that it is being drawn)
      const last = latestEntry(getHistory().filter((e) => e.id !== id));
      if (last && !jobs.get(last.id)) { id = last.id; job = null; }
    }
    const url = id && !job ? await urlFor(id) : null;
    if (!S.lb) return;
    if (!url) {
      const wantLayered = layeredView();
      const kind = wantLayered ? 'layered' : job ? 'drawing' : 'scene';
      if (!S.lb.frame || S.lb.frame.dataset.empty !== kind) { // no full picture yet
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
        if (!S.lb.frame) S.lb.center.insertBefore(m, S.lb.center.firstChild); else S.lb.frame.replaceWith(m);
        S.lb.frame = m;
        S.lb.id = null; S.lb.sig = null; // the picture shown before is gone: draw it afresh when it is wanted again
      }
      // no picture to show, but the story goes on: its newest text, so it can be read here meanwhile
      if (!wantLayered && !S.lb.mini && vnEnabled()) {
        const sc = getScenes();
        const t = S.liveText || (sc.length ? String(sc[sc.length - 1].t || '') : '');
        let tx = S.lb.frame.querySelector('.nai-il-nopic');
        if (t && !tx) { tx = document.createElement('div'); tx.className = 'nai-il-nopic'; tx.addEventListener('click', (e) => e.stopPropagation()); S.lb.frame.appendChild(tx); }
        if (tx && tx.textContent !== t) tx.textContent = t;
      }
      return;
    }
    const entry = getHistory().find((e) => e.id === id);
    const text = vnTextFor(entry);
    const live = vnIsLive(entry);
    const older = !S.lb.mini && vnEnabled() && vnPictureOlder(entry);
    const sig = !S.lb.mini && vnEnabled() && text ? vnSig(text) + (live ? '~live' : '') + (older ? '~old' : '') : ''; // the picture bar never shows the story text
    if (S.lb.id === id && S.lb.sig === sig) { refreshErrorMarks(); return; } // nothing changed
    const frame = document.createElement('div');
    frame.className = 'nai-il-frame';
    const img = document.createElement('img');
    img.src = url;
    frame.appendChild(img);
    if (sig) {
      const old = S.lb.frame && S.lb.frame.querySelector('.nai-il-vn');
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
    if (S.lb.frame) S.lb.frame.replaceWith(frame); else S.lb.center.insertBefore(frame, S.lb.center.firstChild);
    S.lb.frame = frame;
    img.addEventListener('load', layoutLightbox);
    layoutLightbox();
    S.lb.id = id;
    S.lb.sig = sig;
    S.lb.link.href = url;
    S.lb.link.download = 'illustration-' + id + '.png';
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
    const big = S.lb && S.lb.el ? S.lb.el.querySelector('.nai-il-vn') : null;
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
    if (S.lb && e.key === 'ArrowLeft' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) { // ← previous scene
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
  S.storyDirty = true;
  let storyCache = '';
  let storyCacheAt = 0;
  function storyText() {
    if (!S.storyDirty && Date.now() - storyCacheAt < 5000) return storyCache;
    S.storyDirty = false;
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
      if (miniWanted() && !S.lb) setTimeout(() => { if (!S.lb && miniWanted()) { try { openMini(); } catch (e) { /* later */ } } }, 400);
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
      if (el && el.closest('.ProseMirror')) { S.storyDirty = true; story = true; } // typing / generating: no page scan needed
      else if (!(el && el.closest('.nai-il-viewer, .nai-il-lightbox, .nai-il-map'))) other = true;
    }
    // the story changed: follow it right here – timers are slowed down in a covered or background tab, this is not
    if (story && Date.now() - genTickAt > 250) { try { genTick(); } catch (e) { console.warn('[NovelAI Illustration Renderer]', e); } }
    if (!other) return;
    S.storyDirty = true; // the editor itself may have been replaced (another story)
    // at most one scan every 120 ms – measured by the clock, so it also runs when the tab's timers are slowed down
    if (Date.now() - scannedAt >= 120) { scannedAt = Date.now(); scan(); return; }
    if (!timer) timer = setTimeout(() => { timer = null; scannedAt = Date.now(); scan(); }, 120);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();
  startGenWatcher();
  setTimeout(() => { if (saveOn()) saveSync(false); }, 4000);
  S.parts.base = '6.6.1';
})();
