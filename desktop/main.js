// Story Illustrator – desktop app.
// A window that opens the real NovelAI page (so every NovelAI feature is there) and loads the
// "NovelAI Illustration Renderer" picture tools into it, the way Violentmonkey does in a browser.
// For personal use. Not made by or affiliated with NovelAI / Anlatan.
'use strict';

const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, net, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const HOME_URL = 'https://novelai.net/stories';
const REPO = 'https://github.com/pedromartins175/novelai-illustration-renderer';
const RAW = 'https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/';
const RENDERER_FILE = 'novelai-illustration-renderer.user.js';
const WORLD = 999; // the preload's own JavaScript world (separate from the page's)

// Only while developing (never in the installed app): point the app at a local test page / fake API.
const DEV = !app.isPackaged;
const START_URL = (DEV && process.env.SI_START_URL) || HOME_URL;
const DEV_ORIGIN = DEV && process.env.SI_START_URL ? new URL(process.env.SI_START_URL).origin : null;
const DEV_API = (DEV && process.env.SI_FAKE_API) || null;
if (DEV && process.env.SI_USER_DATA) app.setPath('userData', process.env.SI_USER_DATA);

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // 🔊 voices start by themselves

const isNovelAiHost = (h) => h === 'novelai.net' || h.endsWith('.novelai.net');
function isNovelAi(url) {
  try {
    const u = new URL(url);
    if (DEV_ORIGIN && u.origin === DEV_ORIGIN) return true;
    return u.protocol === 'https:' && isNovelAiHost(u.hostname);
  } catch (e) { return false; }
}
const isWeb = (url) => /^https?:\/\//i.test(String(url || ''));

let win = null;
let menuCommands = []; // labels of the picture tools' own menu commands

// ---------------------------------------------------------------
// Saved data of the picture tools (settings, scenes, accounts) – one JSON file in the app's data folder.
// ---------------------------------------------------------------
const storeFile = () => path.join(app.getPath('userData'), 'story-illustrator-data.json');
let store = {};
let storeTimer = null;
function loadStore() {
  for (const f of [storeFile(), storeFile() + '.bak']) {
    try { store = JSON.parse(fs.readFileSync(f, 'utf8')) || {}; return; } catch (e) { /* try the backup */ }
  }
  store = {};
}
function saveStoreNow() {
  if (storeTimer) { clearTimeout(storeTimer); storeTimer = null; }
  try {
    const f = storeFile();
    const tmp = f + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(store));
    try { if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); } catch (e) { /* no backup this time */ }
    fs.renameSync(tmp, f);
  } catch (e) { console.error('Could not save the data file:', e.message); }
}
function saveStoreSoon() {
  if (!storeTimer) storeTimer = setTimeout(saveStoreNow, 800);
}

// ---------------------------------------------------------------
// The picture tools script: the copy that came with the app, or a newer one downloaded from GitHub.
// ---------------------------------------------------------------
const bundledDir = () => (app.isPackaged ? path.join(process.resourcesPath, 'scripts') : path.join(__dirname, '..'));
const cachedRenderer = () => path.join(app.getPath('userData'), 'renderer-latest.user.js');
const versionOf = (src) => ((/^\/\/\s*@version\s+([\d.]+)/m.exec(String(src || '')) || [])[1] || '0');
function newer(a, b) { // is version a newer than b?
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
function rendererSource() {
  let src = '';
  try { src = fs.readFileSync(path.join(bundledDir(), RENDERER_FILE), 'utf8'); } catch (e) { /* missing */ }
  try {
    const cached = fs.readFileSync(cachedRenderer(), 'utf8');
    if (newer(versionOf(cached), versionOf(src))) src = cached;
  } catch (e) { /* nothing downloaded yet */ }
  return src;
}
let runningVersion = '0';
async function checkRendererUpdate(manual) {
  try {
    const res = await net.fetch(RAW + RENDERER_FILE, { cache: 'no-store' });
    if (!res.ok) throw new Error('GitHub answered ' + res.status);
    const src = await res.text();
    const v = versionOf(src);
    if (!/==UserScript==/.test(src) || v === '0') throw new Error('The downloaded file is not the picture tools script.');
    if (!newer(v, runningVersion)) {
      if (manual) dialog.showMessageBox(win, { type: 'info', message: 'The picture tools are up to date (version ' + runningVersion + ').' });
      return;
    }
    fs.writeFileSync(cachedRenderer(), src);
    const r = await dialog.showMessageBox(win, {
      type: 'info', buttons: ['Reload now', 'Later'], defaultId: 0, cancelId: 1,
      message: 'Picture tools ' + v + ' downloaded (you have ' + runningVersion + ').',
      detail: 'Reload the page to use the new version. Text that NovelAI has not saved yet could be lost, so wait for its "saved" mark first.',
    });
    if (r.response === 0 && win) win.webContents.reload();
  } catch (e) {
    if (manual) dialog.showMessageBox(win, { type: 'warning', message: 'Could not check for updates.', detail: e.message });
  }
}

// Runs the picture tools in the page (in the preload's world, which has the GM_* functions).
async function inject(wc) {
  if (!isNovelAi(wc.getURL())) return;
  const src = rendererSource();
  if (!src) return;
  runningVersion = versionOf(src);
  const code = 'if (!window.__storyIllustratorLoaded && window.GM_getValue) { window.__storyIllustratorLoaded = true;\n' + src + '\n}';
  try { await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]); } catch (e) { console.error('Picture tools failed to start:', e.message); }
}

// ---------------------------------------------------------------
// Messages from the page's preload. Only the main window on a NovelAI page may use them.
// ---------------------------------------------------------------
function trusted(event) {
  return !!win && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame && isNovelAi(event.senderFrame.url);
}
ipcMain.on('si-store-load', (e) => { e.returnValue = trusted(e) ? store : {}; });
ipcMain.on('si-store-set', (e, key, value) => { if (trusted(e) && typeof key === 'string') { store[key] = value; saveStoreSoon(); } });
ipcMain.on('si-store-del', (e, key) => { if (trusted(e) && typeof key === 'string') { delete store[key]; saveStoreSoon(); } });
ipcMain.on('si-menu', (e, labels) => {
  if (!trusted(e) || !Array.isArray(labels)) return;
  menuCommands = labels.map((l) => String(l).slice(0, 120)).slice(0, 40);
  buildMenu();
});

// Network requests of the picture tools (pictures, voices, Anlas) – NovelAI's own servers only.
ipcMain.handle('si-xhr', async (e, o) => {
  if (!trusted(e) || !o) return { error: 'not allowed' };
  let url;
  try { url = new URL(String(o.url)); } catch (err) { return { error: 'bad address' }; }
  if (url.protocol !== 'https:' || !isNovelAiHost(url.hostname)) return { error: 'This address is not a NovelAI server: ' + url.hostname };
  if (DEV_API) url = new URL(url.pathname + url.search, DEV_API);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), Math.min(Number(o.timeout) || 120000, 600000));
  try {
    const res = await net.fetch(url.toString(), {
      method: o.method === 'POST' ? 'POST' : 'GET',
      headers: o.headers && typeof o.headers === 'object' ? o.headers : {},
      body: o.method === 'POST' && typeof o.data === 'string' ? o.data : undefined,
      signal: ctl.signal,
      credentials: 'omit',
    });
    const buf = await res.arrayBuffer();
    let headers = '';
    res.headers.forEach((v, k) => { headers += k + ': ' + v + '\r\n'; });
    return { status: res.status, headers, body: buf };
  } catch (err) {
    return { error: ctl.signal.aborted ? 'timeout' : String(err && err.message ? err.message : err) };
  } finally {
    clearTimeout(timer);
  }
});

// prompt() does not exist in Electron – a small window asks instead. The page waits for the answer.
ipcMain.on('si-prompt', (e, message, value) => {
  if (!trusted(e)) { e.returnValue = null; return; }
  let done = false;
  const finish = (v) => { if (done) return; done = true; ipcMain.removeListener('si-prompt-answer', onAnswer); e.returnValue = v; };
  const box = new BrowserWindow({
    parent: BrowserWindow.fromWebContents(e.sender) || win, modal: true, width: 520, height: 300, resizable: false,
    minimizable: false, maximizable: false, show: false, autoHideMenuBar: true, title: 'Story Illustrator',
    webPreferences: { preload: path.join(__dirname, 'prompt-preload.js'), contextIsolation: true, sandbox: true },
  });
  box.setMenu(null);
  const onAnswer = (ev, v) => {
    if (ev.sender !== box.webContents) return;
    finish(typeof v === 'string' ? v : null);
    if (!box.isDestroyed()) box.close();
  };
  ipcMain.on('si-prompt-answer', onAnswer);
  ipcMain.once('si-prompt-ask', (ev) => { ev.returnValue = { message: String(message == null ? '' : message), value: String(value == null ? '' : value) }; });
  box.on('closed', () => finish(null));
  box.loadFile(path.join(__dirname, 'prompt.html'));
  box.once('ready-to-show', () => box.show());
});

// ---------------------------------------------------------------
// Menu
// ---------------------------------------------------------------
async function saveBundled(name) {
  const from = path.join(bundledDir(), name);
  if (!fs.existsSync(from)) { dialog.showMessageBox(win, { type: 'warning', message: 'This file did not come with the app: ' + name }); return; }
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), name) });
  if (!r.canceled && r.filePath) fs.copyFileSync(from, r.filePath);
}
function buildMenu() {
  const go = (url) => () => { if (win) win.loadURL(url); };
  const template = [
    { label: 'NovelAI', submenu: [
      { label: 'Stories', accelerator: 'Alt+Home', click: go(START_URL) },
      { label: 'Image generation', click: go('https://novelai.net/image') },
      { type: 'separator' },
      { label: 'Back', accelerator: 'Alt+Left', click: () => win && win.webContents.navigationHistory.canGoBack() && win.webContents.navigationHistory.goBack() },
      { label: 'Forward', accelerator: 'Alt+Right', click: () => win && win.webContents.navigationHistory.canGoForward() && win.webContents.navigationHistory.goForward() },
      { role: 'reload' },
      { type: 'separator' },
      { role: 'quit' },
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [
      { role: 'togglefullscreen' }, { type: 'separator' },
      { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' },
      { role: 'toggleDevTools' },
    ] },
    { label: 'Story Illustrator', submenu: [
      ...menuCommands.map((label, i) => ({ label, click: () => win && win.webContents.send('si-menu-click', i) })),
      ...(menuCommands.length ? [{ type: 'separator' }] : []),
      { label: 'Save the NovelAI script (.naiscript) to import…', click: () => saveBundled('Story Illustrator.naiscript') },
      { label: 'Save the NovelAI script as text…', click: () => saveBundled('Story Illustrator script.txt') },
      { type: 'separator' },
      { label: 'Check for picture tools updates', click: () => checkRendererUpdate(true) },
      { label: 'Get the newest app (opens GitHub)', click: () => shell.openExternal(REPO + '/releases') },
      { label: 'Open the data folder', click: () => shell.openPath(app.getPath('userData')) },
      { label: 'About', click: () => dialog.showMessageBox(win, {
        type: 'info', message: 'Story Illustrator ' + app.getVersion(),
        detail: 'Picture tools ' + runningVersion + '.\n\nThis window shows the real novelai.net page with the Story Illustrator picture tools added. ' +
          'A personal tool – not made by or affiliated with NovelAI.',
      }) },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Right-click menu: spelling suggestions, copy / paste, pictures.
function contextMenu(wc, p) {
  const items = [];
  for (const s of (p.dictionarySuggestions || []).slice(0, 6)) items.push({ label: s, click: () => wc.replaceMisspelling(s) });
  if (p.misspelledWord) items.push({ label: 'Add "' + p.misspelledWord + '" to the dictionary', click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
  if (p.isEditable) items.push({ role: 'cut', enabled: p.editFlags.canCut }, { role: 'copy', enabled: p.editFlags.canCopy }, { role: 'paste', enabled: p.editFlags.canPaste }, { role: 'selectAll' });
  else if (p.selectionText) items.push({ role: 'copy' });
  if (p.mediaType === 'image') items.push({ type: 'separator' }, { label: 'Copy picture', click: () => wc.copyImageAt(p.x, p.y) }, { label: 'Save picture as…', click: () => wc.downloadURL(p.srcURL) });
  if (p.linkURL && isWeb(p.linkURL)) items.push({ type: 'separator' }, { label: 'Copy link', click: () => clipboard.writeText(p.linkURL) });
  if (items.length) Menu.buildFromTemplate(items).popup();
}

// ---------------------------------------------------------------
// Window
// ---------------------------------------------------------------
function guard(wc) {
  // Links to other sites open in the normal browser; NovelAI stays in the app.
  wc.setWindowOpenHandler(({ url }) => {
    if (!url || url === 'about:blank') { // the 🪟 separate visual-novel window
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1280, height: 800, autoHideMenuBar: true, backgroundColor: '#000000', icon: path.join(__dirname, 'icon.png') } };
    }
    if (isNovelAi(url)) { if (win) win.loadURL(url); } else if (isWeb(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    if (isNovelAi(url) || url === 'about:blank') return;
    e.preventDefault();
    if (isWeb(url)) shell.openExternal(url);
  });
  wc.on('context-menu', (e, p) => contextMenu(wc, p));
}

function createWindow() {
  const b = store.__window || {};
  win = new BrowserWindow({
    width: Math.max(800, b.width || 1400), height: Math.max(600, b.height || 900), x: b.x, y: b.y,
    backgroundColor: '#0e0f21', title: 'Story Illustrator', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: true },
  });
  if (b.maximized) win.maximize();
  guard(win.webContents);
  win.webContents.on('did-create-window', (child) => { child.setMenu(null); guard(child.webContents); });
  win.webContents.on('did-finish-load', () => inject(win.webContents));
  win.on('page-title-updated', (e, title) => { e.preventDefault(); win.setTitle(title ? title + ' – Story Illustrator' : 'Story Illustrator'); });
  win.on('close', () => {
    store.__window = { ...win.getNormalBounds(), maximized: win.isMaximized() };
    saveStoreNow();
  });
  win.on('closed', () => { win = null; app.quit(); });
  win.loadURL(START_URL);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  // Look like the normal Chrome this app is built on (some sites refuse unknown browsers).
  app.userAgentFallback = app.userAgentFallback.replace(/\s(Electron|story-illustrator-desktop|StoryIllustrator)\/\S+/gi, '');
  app.whenReady().then(() => {
    loadStore();
    // Pages get only what the tools need: full screen, clipboard, notifications.
    const allowed = new Set(['fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'pointerLock', 'speaker-selection']);
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(allowed.has(permission) && isNovelAi(wc.getURL())));
    buildMenu();
    createWindow();
    if (!DEV_ORIGIN) {
      setTimeout(() => checkRendererUpdate(false), 15000);
      setInterval(() => checkRendererUpdate(false), 6 * 3600 * 1000);
    }
  });
  app.on('before-quit', saveStoreNow);
  app.on('window-all-closed', () => app.quit());
}
