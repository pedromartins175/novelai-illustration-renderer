// Story Tools – NovelAI User Script (part of the Story Illustrator suite)
// --------------------------------------------------------------
// 📜 A running summary of the story, kept in Memory, and 📖 New chapter:
// ends this story and sets the next one up with the summary, Memory,
// Author's Note, Lorebook and the other scripts' data carried over.
//
// Install: NovelAI → User Scripts (Alt+X) → New script → paste this.
// Make it an *Account script* if you want it in every story.
// --------------------------------------------------------------

const MARKER_RE = /^\s*\[\[illustration:[a-z0-9]+\]\]/;

// Every setting: storage key -> default value
const DEFAULTS: { [k: string]: any } = {
  'il-engine': 'glm',               // 'glm' or 'none'
  'il-glmModel': 'glm-4-6',
  'il-temperature': 0.7,
  'il-paragraphs': 3,
  'il-readSince': true,
  'il-sumAuto': true,              // 📜 running story summary
  'il-sumMemory': true,
  'il-sumEvery': 3000,
  'il-sumWords': 300,
  'il-fixTurn': true,
  'il-aiThink': false,
  'il-oneCall': true, // detect the scene and plan the picture in ONE AI call
  'il-framing': 'auto', // 🎥 how close the camera is: 'auto' (the AI picks, varied) or one fixed framing
  'il-autoLockRun': 0,
  'il-outfitFollow': true,
  'il-autoLock': true, // 🔒 skip the who-and-where reading when the new text shows no change of place or people
  'il-sameLight': false, // 🪶 (off: every automatic picture gets the full plan, like 🤖 Rewrite) when place and people are unchanged, the short plan is enough (about half the AI tokens)
  'il-placeMemory': true, // 📍 the background of a place is written once and reused on every later picture there
  'il-taMark': true, // 🎮 turns sent from the viewer / map are added like your own Text Adventure inputs
  'il-autoChange': false, // ⏭ automatic pictures only when the scene changes (at most 3 turns without one)
  'il-skipRun': 0,
  'il-promptStyle': 'mixed', // ✍️ tags, mixed or natural
  'il-promptLength': 'medium', // ✍️ short, medium or detailed
  'il-setting': '', // the place in plain words (natural style)
  'il-plan': 'studio', // scene plan: 'standard' (beats, director's shot) or 'light' (about half the AI tokens)
  'il-noExtras': true,
  'il-maxChars': 1500,
  'il-imageModel': 'nai-diffusion-4-5-full',
  'il-customModel': '',
  'il-size': 'portrait',
  'il-steps': 28,
  'il-scale': 5,
  'il-cfgRescale': 0,
  'il-sampler': 'k_euler_ancestral',
  'il-seed': '',
  'il-qualityToggle': true, // 🎨 the model's own quality tags (e.g. V5: very aesthetic, masterpiece, no text), written in by the renderer
  'il-ucPreset': 'heavy', // 🎨 the model's own negative preset: heavy, light or none – your negative prompt is added on top
  'il-prefix': '',
  'il-suffix': '',
  'il-negative': '',
  'il-skipReview': false,
  'il-display': 'panel',
  'il-autoIllustrate': false,
  'il-vnLayers': false,
  'il-autoEvery': 1,
  'il-holdCut': true, // ✂️ automatic pictures wait one generation when the text stops mid-sentence
  'il-charPrompts': true,
  'il-maxCharacters': 6,
  'il-slotCount': 0,
  'il-autoCast': true,
  'il-location': '',
  'il-autoLocation': true,
  'il-scene': '',
  'il-loreCategory': '',
  'il-lastPrompt': '',
  'il-turnHint': '',
};

async function setting(key: string): Promise<any> {
  return await api.v1.storage.getOrDefault(key, DEFAULTS[key]);
}


// ---------------------------------------------------------------
// Story reading
// ---------------------------------------------------------------
// ---------------------------------------------------------------
// Reading the story
// ---------------------------------------------------------------
// By default the AI reads EVERYTHING written since the last image was made.
// (First image, or nothing new yet → the last few paragraphs instead.)
async function storyLines(): Promise<string[]> {
  const all = await api.v1.document.scan();
  return all
    .map((s: any) => String((s.section && s.section.text) || '').trim())
    .filter((t: string) => t && !MARKER_RE.test(t));
}

// Whitespace-insensitive copy of a text plus a map back to the original positions.
function normalizeWithMap(t: string): { out: string; map: number[] } {
  let out = '';
  const map: number[] = [];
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

const PER_CHARACTER_SYSTEM =
  "You turn story passages into prompts for NovelAI's image generator. It has a Base Prompt for the scene " +
  'and a separate prompt box for every character. Characters must never appear in the Base Prompt. ' +
  'Write only comma-separated tags, never sentences.';

// Every AI call of this script goes through here. GLM normally "thinks" before answering; that thinking
// costs the script's AI budget (2048 output tokens per 4 minutes) and can cut answers short, so – like
// NovelAI's own story generations – /nothink is added to the request unless thinking is switched on.
async function glmGenerate(messages: any[], params: any, callback?: any, behaviour?: any): Promise<any> {
  let msgs = messages;
  if ((await api.v1.storage.getOrDefault('il-aiThink', false)) !== true) {
    msgs = messages.map((m) => ({ ...m }));
    let last = -1;
    for (let k = msgs.length - 1; k >= 0; k--) if (msgs[k].role === 'user') { last = k; break; }
    if (last >= 0 && !/\/nothink\s*$/.test(String(msgs[last].content))) msgs[last].content = String(msgs[last].content) + '\n/nothink';
  }
  const step = stepName(String((messages[0] && messages[0].content) || ''));
  const before = await allowedOutput();
  if (before !== null && before < Math.min(Number(params && params.max_tokens) || 100, 100)) {
    await showTokens();
    throw new Error('Out of AI tokens for now (' + before + ' left of ' + TOKEN_LIMIT + '). They come back about 4 minutes after they were used.');
  }
  const response = await api.v1.generate(msgs as any, params, callback, behaviour);
  try {
    const text = String((response && response.choices && response.choices[0] && response.choices[0].text) || '');
    const visible = Math.ceil(text.replace(/<think>[\s\S]*?<\/think>/gi, '').length / 3.6); // rough size of the answer itself
    const after = await allowedOutput();
    const exact = before !== null && after !== null && before - after >= 0;
    const used = exact ? before! - after! : Math.ceil(text.length / 3.6);
    tokenLog.unshift({ step: /plan$/.test(step) ? step + ' (' + String(await setting('il-plan')) + ')' : step, used, exact,
      thinking: /<think>/i.test(text) || (exact && used > visible * 1.8 + 80) });
    tokenLog.length = Math.min(tokenLog.length, 4);
    await showTokens();
  } catch (_) { /* the meter is optional */ }
  return response;
}

// 🪙 Token meter: what is left of the script's AI allowance and what the last steps used.
const TOKEN_LIMIT = 2048;
const tokenLog: { step: string; used: number; exact: boolean; thinking: boolean }[] = [];
async function allowedOutput(): Promise<number | null> {
  try {
    const v = await (api.v1 as any).script.getAllowedOutput();
    return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.floor(v)) : null;
  } catch (_) { return null; }
}
function stepName(system: string): string {
  if (system === PER_CHARACTER_SYSTEM) return 'Scene plan';
  if (system.startsWith(PER_CHARACTER_SYSTEM)) return 'Detection + plan';
  if (/^You are a proofreader/.test(system)) return 'Spelling check';
  if (/which characters are physically present/.test(system)) return 'Scene detection';
  if (/^You identify where/.test(system)) return 'Location';
  if (/^You label the lines/.test(system)) return 'Line tags';
  if (/^Convert the character/.test(system)) return 'Appearance tags';
  if (/costume designer/.test(system)) return 'Outfit';
  if (/Lorebook/.test(system)) return 'Lorebook entry';
  if (/running summary/.test(system)) return 'Story summary';
  return 'AI step';
}
async function tokenLine(): Promise<string> {
  const left = await allowedOutput();
  const n = (x: number) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const steps = tokenLog.map((t) => t.step + ' ' + (t.exact ? '' : '≈') + n(t.used) + (t.thinking ? ' 🧠' : '')).join(' · ');
  return '🪙 AI tokens: ' + (left === null ? 'unknown' : n(left) + ' of ' + n(TOKEN_LIMIT) + ' left') +
    (steps ? ' · last: ' + steps : '') +
    (tokenLog.some((t) => t.thinking) ? ' · 🧠 = the AI wrote hidden thinking (costs extra)' : '');
}
async function showTokens() {
  const text = await tokenLine();
  try { await api.v1.ui.updateParts([{ id: 'il-tokens', text } as any]); } catch (_) { /* sidebar closed */ }
  try { await api.v1.ui.updateParts([{ id: 'il-win-tokens', text } as any]); } catch (_) { /* panel closed */ }
}
const SCRIPT_VERSION = '1.0.0';
// 💾 The game state of the map (maps, stats, inventory, quests) saved INTO the story, so it travels with the story to
// other devices. The viewer sends it in pieces ({gamesave: {id, part, of, data}}) – a request box holds only so much –
// and reads it back in pieces ({gameload: {id, part}}), because one answer holds only a few thousand characters.
const GAME_KEY = 'il-game';
const waitMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---------------------------------------------------------------
// Main actions
// ---------------------------------------------------------------
let busy = false;


// ---------------------------------------------------------------
// 📜 Story summary – a running summary of the story so far
// ---------------------------------------------------------------
// The AI summarizes the story once and then, every few generations, folds only the NEW part into the summary, so a long
// story is never sent whole. It is kept per story, shown in the 📜 Story summary section, and (when switched on) written into
// the story's Memory inside one block "[ Story so far: … ]" – only that block is ever changed, the rest of Memory stays yours.
// You can edit it here or right in the Memory box: your edit is kept and the next update builds on it.
// Undo: the last few summaries are kept with the place in the story they reach; if the story is undone or edited to before
// that place, the summary goes back to the newest one that still fits.
const SUM_CHUNK = 6000;          // characters of story read per AI call
const SUM_KEEP = 8;              // checkpoints kept for undo
const SUM_RESERVE = 900;         // AI tokens an automatic summary leaves for the next picture's plan
const SUM_BLOCK_RE = /\[ ?Story so far:\s*([\s\S]*?)\s*\]/;
type SumPoint = { tail: string; text: string; at: number };
let sumRunning = false;
let sumBeat = 0; // when the summary last showed progress (a run that stops showing any for 5 minutes no longer blocks the buttons)

// 📜 What the summary is doing, right in its own section (the main status line is far up the panel) – and in the status line too.
async function sumStatus(text: string, quiet = false) {
  sumBeat = Date.now();
  const time = new Date().toTimeString().slice(0, 5);
  try { await api.v1.ui.updateParts([{ id: 'il-sum-status', text: text + '  (' + time + ')' } as any]); } catch (_) { /* sidebar closed */ }
  if (!quiet) await status(text);
}

async function sumPoints(): Promise<SumPoint[]> {
  try { const v = await api.v1.storyStorage.get('il-sum'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
async function sumSave(points: SumPoint[]) {
  await api.v1.storyStorage.set('il-sum', points.slice(-SUM_KEEP));
}
function tailPos(full: string, tail: string): number {
  if (!tail) return 0;
  const { out, map } = normalizeWithMap(full);
  for (const len of [300, 150, 70, 35]) {
    const t = String(tail).slice(-len);
    if (t.length < Math.min(len, 20)) continue;
    const at = out.lastIndexOf(t);
    if (at < 0) continue;
    const end = at + t.length;
    return end >= map.length ? full.length : map[end];
  }
  return -1;
}
// The newest summary whose place is still in the story (undo / edits), and where it reaches.
async function sumBase(full: string): Promise<{ text: string; pos: number; points: SumPoint[] }> {
  const points = await sumPoints();
  while (points.length) {
    const p = points[points.length - 1];
    const pos = tailPos(full, p.tail);
    if (pos >= 0) return { text: String(p.text || ''), pos, points };
    points.pop(); // that part of the story is gone
  }
  return { text: '', pos: 0, points };
}
const sumClean = (t: string) => String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*(updated\s+)?(story\s+)?summary\s*:\s*/i, '')
  .replace(/[\[\]]/g, '').replace(/\n{3,}/g, '\n\n').trim();

async function memoryBlock(): Promise<string | null> {
  try { const m = SUM_BLOCK_RE.exec(String((await (api.v1 as any).memory.get()) || '')); return m ? m[1].trim() : null; } catch (e) { return null; }
}
// Put the summary in Memory (or take it out): only the "[ Story so far: … ]" block is touched.
async function writeMemory(text: string, quiet = false): Promise<boolean> {
  const on = (await setting('il-sumMemory')) !== false;
  try {
    const mem = (api.v1 as any).memory;
    const old = String((await mem.get()) || '');
    if (!on && !SUM_BLOCK_RE.test(old)) return true;
    if (!(await api.v1.permissions.request('storyEdit' as any, 'Story Illustrator writes the story summary into Memory.'))) {
      if (!quiet) await sumStatus('⚠️ Permission to change Memory was not granted – the summary is only kept here in the 📜 section.');
      return false;
    }
    const block = on && text ? '[ Story so far: ' + text + ' ]' : '';
    let next: string;
    if (SUM_BLOCK_RE.test(old)) next = old.replace(SUM_BLOCK_RE, () => block).replace(/\n{3,}/g, '\n\n').trim();
    else next = (old.replace(/\s+$/, '') + (old.trim() ? '\n\n' : '') + block).trim();
    if (next !== old) await mem.set(next);
    return true;
  } catch (e) {
    logError('writing the summary into Memory', e);
    return false;
  }
}

async function showSummary() {
  try { await stShareSum(); } catch (_) { /* next time */ }
  const points = await sumPoints();
  const p = points[points.length - 1];
  let info = '📜 No summary yet – it starts after the next generation, or press 📜 Update summary now.';
  if (p && p.text) {
    let left = 0;
    try { const full = (await storyLines()).join('\n'); const pos = tailPos(full, p.tail); left = pos >= 0 ? full.length - pos : full.length; } catch (_) { /* ignore */ }
    const words = p.text.split(/\s+/).filter(Boolean).length;
    info = '📜 ' + words + ' words · ' + (left > 40 ? 'about ' + left.toLocaleString('en-US') + ' characters of new story not in it yet' : 'up to date') + '\n\n' + p.text;
  }
  try { await api.v1.ui.updateParts([{ id: 'il-sum-text', text: info } as any]); } catch (_) { /* sidebar closed */ }
  try { await api.v1.storage.set('il-sumEdit', p ? p.text : ''); } catch (_) { /* ignore */ }
}

// One AI call: the summary so far + the next piece of story → the new summary.
async function sumStep(prev: string, piece: string, first: boolean): Promise<string> {
  const words = Math.max(80, Math.min(1500, Math.floor(Number(await setting('il-sumWords')) || 300)));
  const response = await glmGenerate(
    [
      { role: 'system', content: 'You keep a running summary of a story. You write plain prose: past tense, third person, no title, no lists, no comments.' },
      { role: 'user', content:
        (prev ? 'SUMMARY OF THE STORY SO FAR:\n"""\n' + prev + '\n"""\n\n' : '') +
        (first ? 'THE STORY (from the start):\n' : 'WHAT HAPPENED NEXT IN THE STORY:\n') + '"""\n' + piece + '\n"""\n\n' +
        'Write the ' + (prev ? 'updated ' : '') + 'summary of the whole story so far, at most ' + words + ' words. Keep: the names of the people and ' +
        'places, the important events in order, how the characters feel about each other, promises, secrets and goals still open, and items or ' +
        'wounds that matter. Tell older events more briefly than recent ones. End with where the story stands now: where the main characters are, ' +
        'who is with them and what they are doing. Use only what the story says. Answer with the summary only.' },
    ] as any,
    { model: String(await setting('il-glmModel')), temperature: 0.3, max_tokens: Math.round(words * 1.7) + 80 } as any,
    undefined,
    'background'
  );
  const out = sumClean(String((response && response.choices && response.choices[0] && response.choices[0].text) || ''));
  if (!out || out.length < 30) throw new Error('The summary came back empty.');
  return out;
}

// Bring the summary up to date. auto: one piece at most and only with enough tokens left (pictures come first);
// manual: every piece, waiting for the AI tokens to come back between pieces; rebuild: start over from the first line.
async function updateSummary(mode: 'auto' | 'manual' | 'rebuild') {
  if (sumRunning && Date.now() - sumBeat < 300000) {
    if (mode !== 'auto') await sumStatus('📜 Already working on the summary – see the line above for how far it is.');
    return;
  }
  sumRunning = true;
  sumBeat = Date.now();
  const quiet = mode === 'auto';
  await sumStatus(mode === 'auto' ? '📜 Checking if the summary needs an update…' : mode === 'rebuild' ? '📜 Starting over – reading the whole story…' : '📜 Reading the story…', quiet);
  try {
    const full = (await storyLines()).join('\n');
    if (!full.trim()) { await sumStatus('📜 The story is empty – nothing to summarize yet.', quiet); return; }
    let { text, pos, points } = mode === 'rebuild' ? { text: '', pos: 0, points: [] as SumPoint[] } : await sumBase(full);
    // an edit you made in Memory counts as the summary
    if (mode !== 'rebuild' && text && (await setting('il-sumMemory')) !== false) {
      const inMem = await memoryBlock();
      if (inMem && inMem.replace(/\s+/g, ' ') !== text.replace(/\s+/g, ' ')) {
        text = inMem;
        if (points.length) points[points.length - 1].text = inMem;
      }
    }
    const every = Math.max(500, Number(await setting('il-sumEvery')) || 3000);
    if (mode === 'auto' && full.length - pos < every) { await sumStatus('📜 Up to date enough – the next update comes after about ' + (every - (full.length - pos)).toLocaleString('en-US') + ' more characters of story.', true); return; }
    if (full.length - pos < 40) { await sumSave(points); await writeMemory(text, mode === 'auto'); await showSummary(); await sumStatus('📜 The summary is already up to date.', quiet); return; }
    const words = Math.max(80, Math.floor(Number(await setting('il-sumWords')) || 300));
    const need = Math.round(words * 1.7) + 80;
    let done = 0;
    const total = Math.max(1, Math.ceil((full.length - pos) / SUM_CHUNK));
    while (full.length - pos >= 40) {
      // the AI allowance: auto leaves room for the next picture; by hand it waits for the tokens to come back
      for (let waited = 0; ; waited += 15) {
        const left = await allowedOutput();
        if (left === null || left >= need + (mode === 'auto' ? SUM_RESERVE : 0)) break;
        if (mode === 'auto') { await showSummary(); await sumStatus('📜 AI tokens are low (' + left + ') – kept for the pictures; the summary catches up after a later generation (or press 📜 Update summary now).', true); return; }
        if (waited > 600) throw new Error('Out of AI tokens for too long – press the button again later; what was done is kept.');
        await sumStatus('⏳ Waiting for AI tokens (' + left + ' left, about ' + need + ' needed) – they come back about 4 minutes after use. Next: part ' + (done + 1) + ' of ' + total + (done ? ' (' + done + ' done and saved)' : '') + '…');
        await waitMs(15000);
      }
      if (mode === 'auto') for (let k = 0; busy && k < 60; k++) { if (k % 10 === 0) await sumStatus('📜 Waiting for the picture to finish first…', true); await waitMs(1000); } // a picture is being made: let it go first
      let end = Math.min(full.length, pos + SUM_CHUNK);
      if (end < full.length) { const nl = full.lastIndexOf('\n', end); if (nl > pos + SUM_CHUNK / 2) end = nl; }
      const piece = full.slice(pos, end).trim();
      await sumStatus('🤖 The AI is summarizing part ' + (done + 1) + ' of ' + total + ' (about 20–60 seconds)…', quiet);
      text = await sumStep(text, piece, pos === 0 && !text);
      pos = end;
      points.push({ tail: normalizeWithMap(full.slice(0, pos)).out.slice(-300), text, at: Date.now() });
      await sumSave(points);
      done++;
      await showSummary();
      if (mode === 'auto') break; // one piece per generation; the rest follows on the next ones
    }
    await writeMemory(text, mode === 'auto');
    await showSummary();
    await sumStatus('✅ Summary ' + (mode === 'rebuild' ? 'rebuilt' : 'updated') + ((await setting('il-sumMemory')) !== false ? ' and written into Memory.' : '.') +
      (full.length - pos >= 40 ? ' (More of the story follows after the next generations.)' : ''), false);
  } catch (e: any) {
    logError('updating the story summary', e);
    await sumStatus('❌ Summary failed: ' + (e && e.message ? e.message : String(e)), false);
  } finally {
    sumRunning = false;
  }
}

// Your own edit, typed in the 📜 section.
async function saveSummaryEdit() {
  const t = sumClean(String((await api.v1.storage.get('il-sumEdit')) || ''));
  const points = await sumPoints();
  if (!points.length) {
    if (!t) return;
    const full = (await storyLines()).join('\n');
    points.push({ tail: normalizeWithMap(full).out.slice(-300), text: t, at: Date.now() });
  } else points[points.length - 1].text = t;
  await sumSave(points);
  await writeMemory(t);
  await showSummary();
  await sumStatus('💾 Your summary is saved' + ((await setting('il-sumMemory')) !== false ? ' and in Memory.' : '.') + ' The next update builds on it.');
}
async function clearSummary() {
  await sumSave([]);
  await writeMemory('');
  await showSummary();
  await sumStatus('🗑 Summary cleared and taken out of Memory.');
}
function summaryParts(): any[] {
  return [
    heading('📜 Story summary'),
    note('A running summary of the story so far. The AI updates it every few generations with only the new part, so it costs few AI tokens ' +
         '(and waits when a picture needs them). With "write into Memory" on, NovelAI\'s story AI remembers it too: it goes in one block ' +
         '`[ Story so far: … ]` in Memory – the rest of your Memory is never changed. You can also edit it right in the Memory box.'),
    ...check('Update the summary automatically after generations', 'il-sumAuto'),
    ...check('Write the summary into the story\'s Memory', 'il-sumMemory'),
    ...num('Update after this many new characters of story (3000 ≈ a few generations)', 'il-sumEvery'),
    ...num('Summary length in words (at most)', 'il-sumWords'),
    { type: 'text', id: 'il-sum-status', text: '📜 Press a button below – what it is doing shows here.', noTemplate: true },
    { type: 'button', text: '📜 Update summary now', callback: () => { updateSummary('manual'); } },
    { type: 'button', text: '🔁 Rebuild the summary from the start', callback: () => { updateSummary('rebuild'); } },
    { type: 'text', id: 'il-sum-text', text: '📜 …', noTemplate: true },
    ...area('Edit the summary (then press Save)', 'il-sumEdit'),
    { type: 'button', text: '💾 Save my edit', callback: () => { saveSummaryEdit(); } },
    { type: 'button', text: '🗑 Clear the summary', callback: () => { clearSummary(); } },
  ];
}


// ---------------------------------------------------------------
// 📖 New chapter – the story goes on in a fresh, empty story that keeps everything
// ---------------------------------------------------------------
// A script cannot make a new story by itself, so it happens in two steps:
// ① In the story that ends: 📖 New chapter brings the 📜 summary up to the end, asks the map (renderer) to save its maps,
//   stats, bag and quests into the story, and packs up Memory (with the summary), the Author's Note, the Lorebook and this
//   story's own Illustrator data (characters' looks, outfits, wardrobe, places, names, mood, the saved game…).
// ② In the new story (made with NovelAI's Duplicate, or a New Story): the same button sets it up as "<title> - Chapter N":
//   empty text, everything above copied in, and the map takes over the saved game by itself.
// The old story is never changed, except its summary and saved game being brought up to date.
const CH_PACKET = 'il-chapterPacket'; // kept per story, not copied
let chRunning = false;
let chConfirmUntil = 0;

async function chStatus(text: string) {
  const time = new Date().toTimeString().slice(0, 5);
  try { await api.v1.ui.updateParts([{ id: 'il-ch-status', text: text + '  (' + time + ')' } as any]); } catch (_) { /* sidebar closed */ }
  await status(text);
}
const chBase = (title: string) => String(title || '').replace(/\s*[-–—:]\s*Chapter\s+\d+\s*$/i, '').trim() || 'Story';
const chHead = (full: string) => normalizeWithMap(full).out.slice(0, 300);
async function chStoryId(): Promise<string> { try { return String((await (api.v1 as any).story.id()) || ''); } catch (_) { return ''; } }
async function chTitle(): Promise<string> { try { return String((await (api.v1 as any).story.title.get()) || ''); } catch (_) { return ''; } }
async function chPacket(): Promise<any> { try { const p = await api.v1.storage.get(CH_PACKET); return p && typeof p === 'object' && p.n ? p : null; } catch (_) { return null; } }

// Can this story take the waiting chapter? Not the story it came from, and no text of its own: empty, or a copy of that story.
async function chCanReceive(p: any): Promise<{ ok: boolean; why: string; clear: boolean }> {
  if (!p) return { ok: false, why: '', clear: false };
  const id = await chStoryId();
  if (id && id === p.from) return { ok: false, why: 'this is the story the chapter was made from', clear: false };
  const of: any = await api.v1.storyStorage.get('il-chapterOf');
  if (of && (!of.id || of.id === id)) return { ok: false, why: 'this story is already a chapter', clear: false }; // (a Duplicate of a chapter carries its mark: that one is not this story)
  const full = (await storyLines()).join('\n').trim();
  if (!full) return { ok: true, why: '', clear: false };
  // the text of a copy is removed only when the stories can be told apart for sure – never the original's
  if (id && p.from && p.head && chHead(full).slice(0, 200) === String(p.head).slice(0, 200)) return { ok: true, why: '', clear: true };
  return { ok: false, why: 'this story already has its own text', clear: false };
}

// What the 📖 button says here.
async function showChapter() {
  let text = '📖 New chapter', line = '📖 Ends this chapter: the next one starts empty, with the summary, Memory, Lorebook, looks, maps, stats and bag carried over.';
  try {
    const p = await chPacket();
    const n = Math.max(1, Number(await api.v1.storyStorage.get('il-chapter')) || 1);
    const can = await chCanReceive(p);
    if (can.ok) {
      text = '📖 Make this story Chapter ' + p.n + ' of "' + p.base + '"';
      line = '📖 Chapter ' + p.n + ' of "' + p.base + '" is waiting. Press the button to set it up here' + (can.clear ? ' – this copy\'s text is removed (the original story stays as it is).' : '.');
    } else if (p && p.from === (await chStoryId())) {
      line = '📖 Chapter ' + p.n + ' is ready. Now: ① in NovelAI\'s story list, Duplicate this story (or start a New Story) ② open it ③ press 📖 there.';
    } else if (n > 1) line = '📖 This is Chapter ' + n + '. 📖 New chapter ends it and gets Chapter ' + (n + 1) + ' ready.';
  } catch (_) { /* keep the plain button */ }
  try { await api.v1.ui.updateParts([{ id: 'il-ch-btn', text } as any, { id: 'il-ch-status', text: line } as any]); } catch (_) { /* sidebar closed */ }
}

async function chapterButton() {
  if (chRunning) { await chStatus('📖 Already working – see the line above.'); return; }
  chRunning = true;
  try {
    const p = await chPacket();
    const can = await chCanReceive(p);
    if (can.ok) await chapterReceive(p, can.clear);
    else if (p && p.from !== (await chStoryId()) && Date.now() > chConfirmUntil) {
      // a chapter of another story is still waiting: don't replace it by accident
      chConfirmUntil = Date.now() + 8000;
      await chStatus('📖 Chapter ' + p.n + ' of "' + p.base + '" is still waiting for its new story' + (can.why ? ' (' + can.why + ')' : '') +
        '. Press 📖 again within 8 seconds to end THIS story\'s chapter instead.');
    } else { chConfirmUntil = 0; await chapterPrepare(); }
  } catch (e: any) {
    logError('the new chapter', e);
    await chStatus('❌ New chapter: ' + (e && e.message ? e.message : String(e)));
  } finally {
    chRunning = false;
  }
}

// ① The story that ends.
async function chapterPrepare() {
  const full = (await storyLines()).join('\n').trim();
  if (!full) { await chStatus('📖 This story is empty – write a chapter first.'); return; }
  const title = await chTitle();
  const n = Math.max(1, Number(await api.v1.storyStorage.get('il-chapter')) || 1) + 1;
  // the summary, up to the last line (it waits for AI tokens when it must)
  await chStatus('📖 Step 1 of 3: bringing the 📜 summary up to the end of the story…');
  await updateSummary('manual');
  const pts = await sumPoints();
  const sum = pts.length ? String(pts[pts.length - 1].text || '') : '';
  // the map saves its maps, stats, bag and quests into this story
  await chStatus('📖 Step 2 of 3: asking the map to save the maps, stats, bag and quests into the story…');
  const nonce = 'c' + Date.now().toString(36);
  await api.v1.storyStorage.set('il-chSave', nonce);
  await pushCastData();
  let saved = '';
  for (let k = 0; k < 45; k++) {
    await waitMs(1000);
    const v: any = await api.v1.storyStorage.get('il-chSaved');
    if (v && v.n === nonce) { saved = v.err ? 'err:' + v.err : 'ok'; break; }
    if (k % 10 === 9) await pushCastData();
  }
  await api.v1.storyStorage.set('il-chSave', '');
  await pushCastData();
  // everything else
  await chStatus('📖 Step 3 of 3: packing Memory, Author\'s Note, Lorebook and the Illustrator data…');
  let memory = '', an = '';
  try { memory = String((await (api.v1 as any).memory.get()) || ''); } catch (_) { memory = ''; }
  try { an = String((await (api.v1 as any).an.get()) || ''); } catch (_) { an = ''; }
  if (sum && (await setting('il-sumMemory')) !== false) {
    const block = '[ Story so far: ' + sum + ' ]';
    memory = SUM_BLOCK_RE.test(memory) ? memory.replace(SUM_BLOCK_RE, () => block) : (memory.trim() ? memory.replace(/\s+$/, '') + '\n\n' : '') + block;
  }
  let cats: any[] = [], entries: any[] = [];
  try { cats = (await api.v1.lorebook.categories()) || []; } catch (_) { cats = []; }
  try { entries = (await api.v1.lorebook.entries()) || []; } catch (_) { entries = []; }
  await chStatus('📖 Step 3 of 3: packing Memory, Author\'s Note, Lorebook and the other scripts\' data…');
  const store = await chCollect(nonce);
  const packet = { n, base: chBase(title), title, from: await chStoryId(), at: Date.now(), head: chHead(full), memory, an, sum,
    lore: { cats: JSON.parse(JSON.stringify(cats)), entries: JSON.parse(JSON.stringify(entries)) }, store, game: !!(store.lw && store.lw[GAME_KEY]) };
  await api.v1.storage.set(CH_PACKET, packet);
  await showChapter();
  const items = Object.keys(store.il || {}).length + Object.keys(store.lw || {}).length;
  await chStatus('✅ Chapter ' + n + ' is ready (' + entries.length + ' Lorebook entries, ' + items + ' script items' + (store.il ? '' : ' – the Story Illustrator did not answer, its looks and settings stay behind') +
    (saved === 'ok' ? ', maps and stats saved' : saved ? ', but the map could not save: ' + saved.slice(4) : store.lw && store.lw[GAME_KEY] ? ', the map did not answer – its last saved game goes along' : ', no map saved – keep the map open next time') +
    '). Now: ① in NovelAI\'s story list, Duplicate this story (or start a New Story) ② open it ③ press 📖 in this panel there.');
}

// ② The new story.
async function chapterReceive(p: any, clear: boolean) {
  for (const [perm, why] of [['storyEdit', 'Story Tools sets the title, Memory and Author\'s Note of the new chapter.'],
    ['documentEdit', 'Story Tools empties this copy of the story for the new chapter.'], ['lorebookEdit', 'Story Tools copies the Lorebook into the new chapter.']] as [string, string][]) {
    if (perm === 'documentEdit' && !clear) continue;
    if (!(await api.v1.permissions.request(perm as any, why))) { await chStatus('📖 Permission was not granted (' + perm + ') – nothing was changed.'); return; }
  }
  const title = p.base + ' - Chapter ' + p.n;
  await chStatus('📖 Setting up "' + title + '"…');
  if (clear) {
    const all: any[] = await api.v1.document.scan();
    const ids = all.map((s: any) => s.sectionId).filter(Boolean);
    if (ids.length) await api.v1.document.removeParagraphs(ids);
  }
  try { await (api.v1 as any).story.title.set(title); } catch (e) { logError('setting the chapter title', e); }
  await (api.v1 as any).memory.set(String(p.memory || ''));
  await (api.v1 as any).an.set(String(p.an || ''));
  // the Lorebook: copied unless this story has one already (a Duplicate keeps it)
  let lore = 0;
  const have: any[] = (await api.v1.lorebook.entries()) || [];
  if (!have.length && p.lore) {
    const catId: Record<string, string> = {};
    const haveCats: any[] = (await api.v1.lorebook.categories()) || [];
    for (const c of p.lore.cats || []) {
      const same = haveCats.find((x: any) => String(x.name || '').toLowerCase() === String(c.name || '').toLowerCase());
      if (same) { catId[c.id] = same.id; continue; }
      const copy = { ...c }; delete copy.id;
      try { const made: any = await api.v1.lorebook.createCategory(copy); catId[c.id] = made && (made.id || made); } catch (e) { logError('copying a lorebook category', e); }
    }
    for (const e of p.lore.entries || []) {
      const copy = { ...e }; delete copy.id;
      if (copy.category) { if (catId[copy.category]) copy.category = catId[copy.category]; else delete copy.category; }
      try { await api.v1.lorebook.createEntry(copy); lore++; } catch (err) { logError('copying a lorebook entry', err); }
    }
  }
  // this story's own Illustrator data, then what makes it a chapter of its own
  const missed = await chDistribute(p); // the Story Illustrator's looks and settings, the Living World's saved game
  await api.v1.storyStorage.set('il-chapter', p.n);
  await api.v1.storyStorage.set('il-chapterOf', { n: p.n, base: p.base, at: Date.now(), game: !!p.game, id: await chStoryId() });
  await api.v1.storyStorage.set('il-sum', p.sum ? [{ tail: '', text: String(p.sum), at: Date.now() }] : []);
  await api.v1.storage.set(CH_PACKET, null); // used
  await pushCastData();
  await showSummary();
  await showChapter();
  await chStatus('✅ This is now "' + title + '": empty, with the summary in Memory' + (lore ? ', ' + lore + ' Lorebook entries copied' : have.length ? ', its Lorebook kept' : '') +
    (missed.length ? ' – not answered by: ' + missed.map((w) => (w === 'il' ? 'Story Illustrator' : 'Living World')).join(', ') + ' (turn it on and make the chapter again)' : '') + ', the characters\' looks and outfits' + (p.game ? ', and the map takes over the maps, stats, bag and quests when it opens' : '') + '. Write the first lines – or press ▶ Continue story.');
}

// ---------------------------------------------------------------
// UI  (registered FIRST, so the button appears even if something later fails)
// ---------------------------------------------------------------
function logError(where: string, e: any) {
  try { api.v1.log('[Illustrator] ' + where + ' failed: ' + (e && e.message ? e.message : String(e))); } catch (_) { /* ignore */ }
}

// 2) The sidebar panel with all settings – labels are plain text parts,
//    inputs use only the documented fields (type + storageKey).
const label = (t: string) => ({ type: 'text', text: t, noTemplate: true } as any);
const note = (t: string) => ({ type: 'text', text: t, markdown: true, noTemplate: true } as any);
const heading = (t: string) => ({ type: 'text', text: '### ' + t, markdown: true, noTemplate: true } as any);
const num = (l: string, key: string) => [label(l), { type: 'numberInput', storageKey: key } as any];
const area = (l: string, key: string) => [label(l), { type: 'multilineTextInput', storageKey: key } as any];
const check = (l: string, key: string) => [label(l), { type: 'checkboxInput', storageKey: key } as any];

// ---------------------------------------------------------------
// 🧩 The story suite: Story Illustrator, Living World and Story Tools are three NovelAI scripts that talk to each
// other through NovelAI's script messages (each one has its own AI allowance and its own story data).
// ---------------------------------------------------------------
type BusHandler = (d: any) => void | Promise<void>;
const busHandlers: BusHandler[] = [];
let busListening = false;
function busListen(h: BusHandler) {
  busHandlers.push(h);
  if (busListening) return;
  try {
    (api.v1 as any).messaging.onMessage(async (message: any) => {
      const d = message && message.data;
      if (!d || typeof d !== 'object') return;
      for (const f of busHandlers.slice()) {
        try { await f(d); } catch (_) { /* the next one */ }
      }
    });
    busListening = true;
  } catch (_) { /* no script messages in this NovelAI version */ }
}
async function busSend(d: any) { try { await (api.v1 as any).messaging.broadcast(d); } catch (_) { /* no script messages */ } }
// Story data that belongs to each script (it moved out of the Story Illustrator in 3.65 – asked for once per story)
const ST_ACCT = ['il-sumAuto', 'il-sumMemory', 'il-sumEvery', 'il-sumWords', 'il-chapterPacket'];
const LW_STORY = ['il-game', 'il-gameAt', 'il-biz', 'il-bizQ', 'il-bizMark'];
const ST_STORY = ['il-sum', 'il-chapter', 'il-chapterOf'];

// ---------------------------------------------------------------
// 📚 Story Tools: the 📜 running summary (kept in Memory) and the 📖 new chapter.
// ---------------------------------------------------------------
async function status(text: string) {
  try { api.v1.log('[Story Tools] ' + text); } catch (_) { /* ignore */ }
  try { await api.v1.ui.updateParts([{ id: 'st-status', text } as any]); } catch (_) { /* sidebar closed */ }
  await busSend({ type: 'suite:status', text }); // also on the Story Illustrator's status line
}
// 📖 "save the game now" (chs) and "this story is a new chapter" (chap) go to the map through the Story Illustrator's panel
async function pushCastData() {
  let chs = '', chap: any;
  try { chs = String((await api.v1.storyStorage.getOrDefault('il-chSave', '')) || ''); } catch (_) { chs = ''; }
  try { chap = (await api.v1.storyStorage.getOrDefault('il-chapterOf', null)) || undefined; } catch (_) { chap = undefined; }
  await busSend({ type: 'suite:cast', from: 'st', data: { chs, chap } });
}
// The other scripts' story data for the chapter: { il: {...}, lw: {...} } – from those that answer
const chPacks: Record<string, Record<string, any>> = {};
const suiteSeen: Record<string, string> = {};
async function chCollect(nonce: string): Promise<Record<string, any>> {
  for (const k of Object.keys(chPacks)) delete chPacks[k];
  await busSend({ type: 'suite:ping' });
  await waitMs(600);
  await busSend({ type: 'suite:ch-pack', nonce });
  const want = ['il', ...(suiteSeen.lw ? ['lw'] : [])];
  for (let k = 0; k < 40 && want.some((w) => !chPacks[nonce + ':' + w]); k++) await waitMs(250);
  const out: Record<string, any> = {};
  for (const w of ['il', 'lw']) if (chPacks[nonce + ':' + w]) out[w] = chPacks[nonce + ':' + w];
  return out;
}
const chUnpacked: Record<string, boolean> = {};
async function chDistribute(p: any): Promise<string[]> {
  const nonce = 'u' + Date.now().toString(36);
  const store = chSplitStore(p.store);
  await busSend({ type: 'suite:ch-unpack', nonce, n: p.n, store });
  const want = Object.keys(store).filter((w) => Object.keys(store[w] || {}).length || w === 'il');
  for (let k = 0; k < 40 && want.some((w) => !chUnpacked[nonce + ':' + w]); k++) await waitMs(250);
  return want.filter((w) => !chUnpacked[nonce + ':' + w]);
}
// a chapter made before the split (3.64 and older) kept everything in one list
function chSplitStore(s: any): Record<string, any> {
  if (!s) return { il: {} };
  if (s.il || s.lw) return s;
  const il: Record<string, any> = {}, lw: Record<string, any> = {};
  for (const k of Object.keys(s)) (LW_STORY.includes(k) ? lw : il)[k] = s[k];
  return { il, lw };
}

// the latest summary, for the Living World's ideas (it reads where the story stands)
let stSumSent = '';
async function stShareSum(force = false) {
  const pts = await sumPoints();
  const text = pts.length ? String(pts[pts.length - 1].text || '') : '';
  if (!force && text === stSumSent) return;
  stSumSent = text;
  await busSend({ type: 'suite:sum', text });
}

let stMigTries = 0;
async function stMigrate() {
  if ((await api.v1.storyStorage.getOrDefault('suite-mig', false)) === true) return;
  await busSend({ type: 'suite:mig-ask', who: 'st', story: ST_STORY, acct: ST_ACCT, acctDone: (await api.v1.storage.getOrDefault('suite-migAcct', false)) === true });
  if (++stMigTries < 8) setTimeout(() => { stMigrate(); }, 4000);
}
async function stMigData(d: any) {
  if ((await api.v1.storyStorage.getOrDefault('suite-mig', false)) === true) return;
  for (const k of ST_STORY) {
    const v = d.story && d.story[k];
    if (v === undefined || v === null) continue;
    const have = await api.v1.storyStorage.getOrDefault(k, null);
    if (have === null || have === undefined || (Array.isArray(have) && !have.length)) await api.v1.storyStorage.set(k, v);
  }
  if (d.acct && (await api.v1.storage.getOrDefault('suite-migAcct', false)) !== true) {
    for (const k of ST_ACCT) if (d.acct[k] !== undefined && d.acct[k] !== null) await api.v1.storage.set(k, d.acct[k]);
    await api.v1.storage.set('suite-migAcct', true);
  }
  await api.v1.storyStorage.set('suite-mig', true);
  await showSummary();
  await showChapter();
  await pushCastData();
}

// The Story Illustrator's context: who "you" are, where the story is, and the AI settings (chosen there)
async function suiteTakeCtx(c: any) {
  if (!c || typeof c !== 'object') return;
  try {
    if (typeof c.hero === 'string') await api.v1.storyStorage.set('il-protagonist', c.hero);
    if (typeof c.loc === 'string') await api.v1.storage.set('il-location', c.loc);
    if (typeof c.cat === 'string') await api.v1.storage.set('il-loreCategory', c.cat);
    if (typeof c.glm === 'string' && c.glm) await api.v1.storage.set('il-glmModel', c.glm);
    if (typeof c.think === 'boolean') await api.v1.storage.set('il-aiThink', c.think);
    if (typeof c.engine === 'string' && c.engine) await api.v1.storage.set('il-engine', c.engine);
  } catch (_) { /* next time */ }
}

// 🎨 After a generation the Story Illustrator plans the picture first; this script waits for it (up to 90 s) before it
// uses the AI, so the picture is never held up.
let picBusy = 0;
async function afterPicture() {
  await waitMs(400);
  for (let k = 0; k < 180 && picBusy && Date.now() - picBusy < 90000; k++) await waitMs(500);
}

(async () => {
  try {
    for (const k of Object.keys(DEFAULTS)) await api.v1.storage.setIfAbsent(k, DEFAULTS[k]);
  } catch (e) { logError('saving default settings', e); }
  try {
    await api.v1.ui.register([{ type: 'sidebarPanel', id: 'st-sidebar', name: 'Story Tools', content: [
      { type: 'text', text: '📚 **Story Tools** ' + SCRIPT_VERSION, markdown: true, noTemplate: true },
      { type: 'text', id: 'st-status', text: 'Ready.', noTemplate: true },
      heading('📖 Chapters'),
      { type: 'button', id: 'il-ch-btn', text: '📖 New chapter', callback: () => { chapterButton(); } },
      { type: 'text', id: 'il-ch-status', text: '📖 …', noTemplate: true },
      ...summaryParts(),
    ] } as any]);
  } catch (e) { logError('the Story Tools panel', e); }
  busListen(async (d: any) => {
    if (d.type === 'suite:ctx') { await suiteTakeCtx(d.ctx); return; }
    if (d.type === 'suite:pic') { picBusy = d.state === 'start' ? Date.now() : 0; return; }
    if (d.type === 'suite:hello' && d.who) suiteSeen[String(d.who)] = String(d.v || '?');
    else if (d.type === 'suite:ping') { await busSend({ type: 'suite:hello', who: 'st', v: SCRIPT_VERSION }); await pushCastData(); await stShareSum(true); }
    else if (d.type === 'suite:st-req' && d.req && d.req.chaptersaved) {
      await api.v1.storyStorage.set('il-chSaved', { n: String(d.req.chaptersaved.n || ''), err: String(d.req.chaptersaved.err || '').slice(0, 80) });
    } else if (d.type === 'suite:ch-packed' && d.nonce && d.from) chPacks[d.nonce + ':' + d.from] = d.store || {};
    else if (d.type === 'suite:ch-unpacked' && d.nonce && d.from) chUnpacked[d.nonce + ':' + d.from] = true;
    else if (d.type === 'suite:mig-data' && d.to === 'st') await stMigData(d);
  });
  await busSend({ type: 'suite:hello', who: 'st', v: SCRIPT_VERSION });
  await busSend({ type: 'suite:ping' });
  await showSummary();
  await showChapter();
  await stMigrate();
  await pushCastData();
})();

try {
  api.v1.hooks.register('onGenerationEnd', () => {
    (async () => { try { if ((await setting('il-sumAuto')) !== false) { await afterPicture(); await updateSummary('auto'); } } catch (e) { logError('the summary after a generation', e); } })();
  });
} catch (e) {
  logError('the summary hook', e);
}
