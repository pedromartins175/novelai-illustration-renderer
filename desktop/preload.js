// Runs before the NovelAI page, in its own JavaScript world (the page's scripts cannot see it).
// Gives the picture tools the functions Violentmonkey normally provides (GM_*), then main.js starts them here.
'use strict';
const { ipcRenderer, webFrame } = require('electron');

const isTop = (() => { try { return window.top === window; } catch (e) { return false; } })();
if (isTop && /^https?:$/.test(location.protocol)) {
  // The tools add pictures (blob:), styles and sounds to the page; this world may do so whatever the page's own policy says.
  try {
    webFrame.setIsolatedWorldInfo(999, {
      name: 'Story Illustrator',
      csp: "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'",
    });
  } catch (e) { /* not available – the page's policy applies */ }

  const cache = ipcRenderer.sendSync('si-store-load') || {};
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

  window.GM_getValue = (key, def) => (Object.prototype.hasOwnProperty.call(cache, key) ? clone(cache[key]) : def);
  window.GM_setValue = (key, value) => {
    const v = clone(value);
    if (v === undefined) { delete cache[key]; ipcRenderer.send('si-store-del', key); return; }
    cache[key] = v;
    ipcRenderer.send('si-store-set', key, v);
  };
  window.GM_deleteValue = (key) => { delete cache[key]; ipcRenderer.send('si-store-del', key); };

  // Menu commands of the tools appear in the app's "Story Illustrator" menu.
  const commands = [];
  let menuTimer = null;
  window.GM_registerMenuCommand = (label, fn) => {
    commands.push({ label: String(label), fn });
    clearTimeout(menuTimer);
    menuTimer = setTimeout(() => ipcRenderer.send('si-menu', commands.map((c) => c.label)), 50);
  };
  ipcRenderer.on('si-menu-click', (e, i) => {
    const c = commands[i];
    if (c) { try { c.fn(); } catch (err) { console.error(err); } }
  });

  // Requests to NovelAI's servers are made by the app itself (main.js checks the address).
  window.GM_xmlhttpRequest = (o) => {
    ipcRenderer.invoke('si-xhr', { method: o.method, url: o.url, headers: o.headers, data: o.data, timeout: o.timeout })
      .then((r) => {
        if (r.error === 'timeout') { if (o.ontimeout) o.ontimeout(); else if (o.onerror) o.onerror({ error: 'timeout' }); return; }
        if (r.error) { if (o.onerror) o.onerror({ error: r.error }); return; }
        const body = r.body instanceof ArrayBuffer ? r.body : new Uint8Array(r.body || []).buffer;
        let text = '';
        if (o.responseType !== 'arraybuffer' && o.responseType !== 'blob') { try { text = new TextDecoder().decode(body); } catch (err) { /* binary */ } }
        const res = { status: r.status, responseHeaders: r.headers, responseText: text, finalUrl: o.url };
        res.response = o.responseType === 'arraybuffer' ? body : o.responseType === 'blob' ? new Blob([body]) : text;
        if (o.onload) o.onload(res);
      })
      .catch((err) => { if (o.onerror) o.onerror({ error: String(err && err.message ? err.message : err) }); });
  };

  // prompt() is missing in Electron: a small window of the app asks instead.
  const ask = (message, value) => ipcRenderer.sendSync('si-prompt', String(message == null ? '' : message), String(value == null ? '' : value));
  window.prompt = ask;
  window.__storyIllustratorPrompt = ask; // also used from the 🪟 separate window
}
