// ==UserScript==
// @name         Living World bridge (NovelAI)
// @namespace    pedromartins175.living-world
// @version      1.0.0
// @description  Lets the Living World game page talk to NovelAI's API when the browser would block it. It only passes the game's own requests to text.novelai.net and image.novelai.net, with the token you typed into the game.
// @match        https://pedromartins175.github.io/novelai-illustration-renderer/game/*
// @match        https://raw.githack.com/pedromartins175/novelai-illustration-renderer/*
// @match        https://rawcdn.githack.com/pedromartins175/novelai-illustration-renderer/*
// @match        file:///*/game/index.html
// @grant        GM_xmlhttpRequest
// @connect      text.novelai.net
// @connect      image.novelai.net
// @run-at       document-start
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/game/novelai-game-bridge.user.js
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/game/novelai-game-bridge.user.js
// ==/UserScript==
(function () {
  'use strict';
  const ALLOWED = /^https:\/\/(text|image)\.novelai\.net\//;
  const hello = () => window.postMessage({ lwBridge: 1 }, '*');
  hello();
  window.addEventListener('load', hello);
  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const m = e.data || {};
    if (m.lwHello) { hello(); return; }
    const q = m.lwReq;
    if (!q || !q.id) return;
    const reply = (r) => window.postMessage({ lwRes: { id: q.id, ...r } }, '*');
    if (!ALLOWED.test(String(q.url))) { reply({ error: 'The bridge only talks to NovelAI.' }); return; }
    GM_xmlhttpRequest({
      method: 'POST',
      url: q.url,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (q.token || '') },
      data: JSON.stringify(q.body || {}),
      responseType: q.binary ? 'arraybuffer' : 'text',
      timeout: 180000,
      onload: (res) => {
        if (q.binary) {
          const bytes = new Uint8Array(res.response || new ArrayBuffer(0));
          let s = '';
          for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
          reply({ status: res.status, b64: btoa(s) });
        } else reply({ status: res.status, text: res.responseText });
      },
      onerror: () => reply({ error: 'Network error' }),
      ontimeout: () => reply({ error: 'Timed out' }),
    });
  });
})();
