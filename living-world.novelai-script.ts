// Living World – NovelAI User Script (part of the Story Illustrator suite)
// --------------------------------------------------------------
// The AI side of the 🗺 map, the ⚔️ fights and the 🏯 business: the
// Violentmonkey add-ons "NovelAI Living Map", "NovelAI Battle" and
// "NovelAI Business" ask through the Story Illustrator's panel, and this
// script reads the story and the Lorebook for them (with its own AI
// allowance) and keeps the saved game in the story.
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

// ---------------------------------------------------------------
type LoreCharacter = { name: string; text: string; appearance: string; outfit: string };

function keyMatches(key: string, text: string): boolean {
  key = String(key || '').trim();
  if (!key) return false;
  // NovelAI regex keys look like /pattern/flags
  const rx = /^\/(.+)\/([a-z]*)$/.exec(key);
  if (rx) {
    try { return new RegExp(rx[1], rx[2].includes('i') ? rx[2] : rx[2] + 'i').test(text); } catch (_) { return false; }
  }
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^\\p{L}\\p{N}])' + escaped + '($|[^\\p{L}\\p{N}])', 'iu').test(text);
}

// A line such as "Appearance: blue hair, cat ears" inside the entry is used as-is.
function appearanceLine(text: string): string {
  const m = /^\s*(image tags|appearance tags|appearance|looks|tags)\s*:\s*(.+)$/im.exec(text);
  return m ? m[2].trim() : '';
}

// A line such as "Outfit: school uniform, red scarf" inside the entry is used as the usual outfit.
function outfitLine(text: string): string {
  const m = /^\s*(outfit|clothes|clothing|usually wears|wears)\s*:\s*(.+)$/im.exec(text);
  return m ? m[2].trim() : '';
}

type LoreEntry = LoreCharacter & { keys: string[]; prose?: string };

// ---------------------------------------------------------------
// Lorebook reading – also understands entries made by the
// "Lorebook Builder" script:
//   Characters category:  Character: Name / Personality: … / Physical appearance: … (prose)
//   Locations  category:  Location: Name + description
//   World      category:  World: Name + description
// ---------------------------------------------------------------
type LoreKind = 'character' | 'location' | 'world';

// "Physical appearance: …" prose from a Lorebook Builder character entry.
function builderAppearance(text: string): string {
  const m = /^\s*physical appearance\s*:\s*([\s\S]*?)(?=^\s*[A-Z][A-Za-z ]{1,30}:|$(?![\s\S]))/im.exec(text);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}

function loreKind(text: string, categoryName: string): LoreKind {
  const cat = categoryName.trim().toLowerCase();
  if (/^\s*world\s*:/i.test(text) || cat === 'world') return 'world';
  if (/^\s*location\s*:/i.test(text) || cat === 'locations' || cat === 'location' || cat === 'places') return 'location';
  return 'character';
}

type LoreAny = { name: string; keys: string[]; text: string; kind: LoreKind; category: string; categoryName: string };

async function readLorebook(): Promise<LoreAny[]> {
  let entries: any[] = [];
  let categories: any[] = [];
  try {
    await bondIdsRead();
    entries = (await api.v1.lorebook.entries()) || [];
    categories = (await api.v1.lorebook.categories()) || [];
  } catch (e) {
    logError('reading the lorebook', e);
    return [];
  }
  const catName = new Map<string, string>();
  for (const c of categories) catName.set(c.id, String(c.name || ''));
  const out: LoreAny[] = [];
  for (const e of entries) {
    if (!e || e.enabled === false || !String(e.text || '').trim() || isBondEntry(e)) continue; // (🤝 the bonds are neither people nor places)
    const text = String(e.text).trim();
    const cname = catName.get(e.category) || '';
    const name = String(e.displayName || (e.keys && e.keys[0]) || 'Unnamed').trim();
    out.push({ name, keys: [...(e.keys || []), name], text, kind: loreKind(text, cname), category: e.category, categoryName: cname });
  }
  return out;
}
const loreBody = (e: LoreAny) => e.text.replace(/^\s*(world|location)\s*:[^\n]*\n?/i, '').replace(/\s+/g, ' ').trim();

// All enabled CHARACTER entries (optionally only one category) – used by the
// automatic detection and by the "Who is in it" character picker.
async function listLoreCharacters(): Promise<LoreEntry[]> {
  const wanted = String(await setting('il-loreCategory')).trim().toLowerCase();
  const list: LoreEntry[] = [];
  for (const e of await readLorebook()) {
    if (e.kind !== 'character') continue;
    if (wanted && e.categoryName.trim().toLowerCase() !== wanted) continue;
    list.push({
      name: e.name,
      keys: e.keys,
      text: e.text,
      appearance: appearanceLine(e.text),
      outfit: outfitLine(e.text),
      prose: builderAppearance(e.text),
    });
  }
  return list.sort((x, y) => x.name.localeCompare(y.name));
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
  if (/how two adults stand|one of its men keeps|mind of one man|handwritten note/.test(system)) return 'Bonds';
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

function findLore(lore: LoreEntry[], name: string): LoreEntry | null {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  return lore.find((c) => c.name.toLowerCase() === n) ||
         lore.find((c) => c.keys.some((k) => String(k).trim().toLowerCase() === n)) ||
         lore.find((c) => keyMatches(c.name, name)) || null;
}

async function protagonist(): Promise<string> {
  return String((await presetGetValue('il-protagonist', '')) || '').trim();
}
const SCRIPT_VERSION = '1.17.0';
async function presetGetValue(key: string, fallback: any): Promise<any> {
  try { return await api.v1.storyStorage.getOrDefault(key, fallback); }
  catch (e) { return await api.v1.storage.getOrDefault('story-' + key, fallback); }
}

// The lorebook category new characters go into (the "Only use this category" setting), if any.
async function characterCategoryId(): Promise<string | null> {
  // Same category the Lorebook Builder uses for characters, unless you chose another one.
  const wanted = String((await setting('il-loreCategory')) || '').trim() || 'Characters';
  try {
    const cats = (await api.v1.lorebook.categories()) || [];
    const found = cats.find((c: any) => String(c.name || '').trim().toLowerCase() === wanted.toLowerCase());
    if (found) return found.id;
    const created: any = await api.v1.lorebook.createCategory({ id: newEntryId(), name: wanted, enabled: true } as any);
    return created && (created.id || created);
  } catch (e) {
    logError('finding the lorebook category', e);
    return null;
  }
}
const MAP_KIND_LIST = ['house', 'hall', 'smith', 'tavern', 'shop', 'market', 'yard', 'plaza', 'forest', 'water', 'farm', 'cave', 'camp', 'tower'];
// 🧍 The few words of a character entry that the map needs to draw a small figure: hair, ears, skin, beard, age.
const SPRITE_HAIR = 'dark brown|light brown|light blue|dark blue|black|brown|brunette|blonde|blond|golden|yellow|auburn|ginger|orange|copper|red|crimson|white|silver|grey|gray|blue|cyan|aqua|teal|turquoise|pink|purple|violet|lavender|green';
function spriteHints(text: string): string {
  const t = ' ' + String(text || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
  const out: string[] = [];
  const m = new RegExp('\\b(' + SPRITE_HAIR + ')(?:[ -](?!eyes?\\b)[a-z]+){0,2}[ -]hair(?:ed)?\\b').exec(t)
    || new RegExp('\\bhair (?:is|was|are|were|of|:|colou?r:?)\\s*(?:[a-z]+ ){0,2}?(' + SPRITE_HAIR + ')\\b').exec(t)
    || /\b(blonde|brunette)\b/.exec(t);
  if (m) out.push(m[1] + ' hair'); else if (/\bredhead\b/.test(t)) out.push('red hair');
  if (/\b(bald|shaved head)\b/.test(t)) out.push('bald');
  else if (/\b(twintails?|twin tails?|pigtails?)\b/.test(t)) out.push('twintails');
  else if (/\b(ponytail|braid|braided)\b/.test(t)) out.push('ponytail');
  else if (/\b(bob cut|bobbed hair|bob hair)\b/.test(t)) out.push('bob cut');
  else if (/\blong(?:[ -][a-z]+){0,2}[ -]hair\b/.test(t)) out.push('long hair');
  else if (/\b(short(?:[ -][a-z]+){0,2}[ -]hair|cropped hair|buzz cut)\b/.test(t)) out.push('short hair');
  if (/\b(cat[ -]?(?:girl|boy|ears|woman|man|folk)|catgirl|nekomimi|feline)\b/.test(t)) out.push('cat ears');
  else if (/\b(fox[ -]?(?:girl|boy|ears|woman|man)|kitsune)\b/.test(t)) out.push('fox ears');
  else if (/\b((?:wolf|dog)[ -]?(?:girl|boy|ears|woman|man)|werewolf)\b/.test(t)) out.push('wolf ears');
  else if (/\b(?:rabbit|bunny)[ -]?(?:girl|boy|ears)\b/.test(t)) out.push('rabbit ears');
  else if (/\b(elf|elven|pointy ears|pointed ears)\b/.test(t)) out.push('elf');
  if (/\b(dark[ -]skin(?:ned)?|brown skin|ebony skin)\b/.test(t)) out.push('dark skin');
  else if (/\b(tan(?:ned)?[ -]skin(?:ned)?|tanned|olive skin)\b/.test(t)) out.push('tan skin');
  else if (/\b(?:pale|fair)[ -]skin(?:ned)?\b/.test(t)) out.push('pale skin');
  if (/\bbeard(?:ed)?\b/.test(t)) out.push('beard');
  if (/\b(old (?:man|woman)|elderly|wrinkled|grandmother|grandfather)\b/.test(t)) out.push('elderly');
  return out.join(', ');
}
// 💾 The game state of the map (maps, stats, inventory, quests) saved INTO the story, so it travels with the story to
// other devices. The viewer sends it in pieces ({gamesave: {id, part, of, data}}) – a request box holds only so much –
// and reads it back in pieces ({gameload: {id, part}}), because one answer holds only a few thousand characters.
const GAME_KEY = 'il-game';
const GAME_PIECE = 2200; // characters of the saved state per answer (escaped inside the answer's JSON)
const gameParts: Record<string, string[]> = {};
async function gameSave(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const part = Math.floor(Number(raw && raw.part)), of = Math.floor(Number(raw && raw.of));
  if (!id || !(of >= 1 && of <= 400) || !(part >= 0 && part < of)) return;
  const got = gameParts[id] || (gameParts[id] = []);
  got[part] = String((raw && raw.data) || '');
  if (part < of - 1) return; // the last piece answers for all
  for (const k of Object.keys(gameParts)) if (k !== id) delete gameParts[k];
  const missing = [...Array(of).keys()].filter((k) => typeof got[k] !== 'string');
  if (missing.length) { delete gameParts[id]; await showMapAnswer(id, { err: missing.length + ' of ' + of + ' pieces did not arrive – try again' }); return; }
  const text = got.join('');
  delete gameParts[id];
  try { JSON.parse(text); } catch (_) { await showMapAnswer(id, { err: 'the saved game arrived damaged – try again' }); return; }
  try {
    await api.v1.storyStorage.set(GAME_KEY, text);
    await api.v1.storyStorage.set(GAME_KEY + 'At', Date.now());
    await showMapAnswer(id, { ok: true, size: text.length });
    await status('💾 Game saved into this story (' + Math.round(text.length / 1024) + ' KB).');
  } catch (e: any) {
    await showMapAnswer(id, { err: 'the story would not keep it: ' + String(e && e.message ? e.message : e).slice(0, 60) });
  }
}
async function gameLoad(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const part = Math.max(0, Math.floor(Number(raw && raw.part) || 0));
  if (!id) return;
  let text = '';
  try { text = String((await api.v1.storyStorage.get(GAME_KEY)) || ''); } catch (_) { text = ''; }
  if (!text) { await showMapAnswer(id, { none: true }); return; }
  let at = 0;
  try { at = Number(await api.v1.storyStorage.get(GAME_KEY + 'At')) || 0; } catch (_) { at = 0; }
  const of = Math.ceil(text.length / GAME_PIECE);
  await showMapAnswer(id, { part, of, at, size: text.length, data: text.slice(part * GAME_PIECE, (part + 1) * GAME_PIECE) });
}

// 🌍 World builder, step 1: the world itself – the outermost map. From the player's idea, or (with none) from the
// Lorebook and the story. Answers { name, about, look }. One short AI call.
async function worldFromIdea(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const idea = String((raw && raw.idea) || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  const avoid = String((raw && raw.avoid) || '').replace(/[^\p{L}\p{N} ,'-]/gu, '').slice(0, 200);
  const looks: string[] = Array.isArray(raw && raw.looks) ? raw.looks.map((x: any) => String(x).replace(/[^\w =\/,()'-]/g, '').slice(0, 110)).filter(Boolean).slice(0, 12) : [];
  const lookKeys = looks.map((k) => k.split('=')[0].trim().toLowerCase()).filter(Boolean);
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  await status('🌍 Imagining the world…');
  try {
    let worldText = '', placeNames: string[] = [];
    try {
      const all = await readLorebook();
      worldText = all.filter((e) => e.kind === 'world').map((w) => w.name + ': ' + loreBody(w)).join(' ').slice(0, 700);
      placeNames = all.filter((e) => e.kind === 'location').map((e) => e.name).slice(0, 12);
    } catch (_) { /* no lorebook */ }
    const opening = (await storyLines()).join('\n').slice(0, 1000);
    if (!idea && !worldText && opening.trim().length < 60) { await showMapAnswer(id, { err: 'there is nothing to read yet – type an idea for the world' }); return; }
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are a world builder for a role-playing story. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          (idea ? 'The player\'s idea for the world:\n"""\n' + idea + '\n"""\n\n' : '') +
          (worldText ? 'The world as the Lorebook describes it:\n' + worldText + '\n\n' : '') +
          (placeNames.length ? 'Places of the Lorebook: ' + placeNames.join(', ') + '\n\n' : '') +
          (opening.trim().length >= 60 ? 'How the story begins:\n"""\n' + opening + '\n"""\n\n' : '') +
          'Create the WORLD MAP of this story: the most zoomed-out land where its cities lie' + (idea ? ', following the player\'s idea' : ', fitting the Lorebook and the story') + '.' +
          (avoid ? ' Make it clearly different from: ' + avoid + '.' : '') + '\n\n' +
          'Answer in EXACTLY this format, nothing else:\n' +
          'Name: <the name of the land, max 4 words, a proper name>\n' +
          'About: <two sentences: its landscape and climate, its people and mood, max 40 words>\n' +
          (looks.length ? 'Look: <ONE word before the = sign, the look that fits: ' + looks.join('; ') + '>\n' : '') },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 160 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const one = (label: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + label + '\\**\\s*:\\s*\\**\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*/g, '').trim().replace(/^["']|["']$/g, '') : ''; };
    const name = one('name').replace(/[.]$/, '').slice(0, 40), about = one('about').slice(0, 300);
    const lookWord = (one('look').match(/[a-z_0-9]+/i) || [''])[0].toLowerCase();
    if (!name || !about) { await showMapAnswer(id, { err: 'its answer could not be read' }); return; }
    await showMapAnswer(id, { name, about, look: lookKeys.includes(lookWord) ? lookWord : '' });
    await status('🌍 World: ' + name + '.');
  } catch (e: any) {
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

// 🔍 Places the story has gone to or talks about that are not on the map yet. The map says what it shows (a region,
// a town, the inside of a building) and which places the story's maps already have; the AI reads the story (and the
// Lorebook's places) and lists the missing ones that belong on THIS map. One AI call.
async function mapFind(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const clean = (v: any, n: number) => String(v || '').replace(/[\[\]{}<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const what = clean(raw.what, 80) || 'place: its buildings and spots';
  const name = clean(raw.name, 60), desc = clean(raw.desc, 300);
  const have: string[] = Array.isArray(raw && raw.have) ? raw.have.map((x: any) => clean(x, 40)).filter(Boolean).slice(0, 80) : [];
  const kindLines: string[] = Array.isArray(raw && raw.kinds) ? raw.kinds.map((x: any) => String(x).replace(/[^\w =\/,-]/g, '').slice(0, 50)).filter(Boolean).slice(0, 20) : [];
  const kindKeys = kindLines.map((k) => k.split('=')[0].trim().toLowerCase()).filter(Boolean);
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  await status('🔍 Looking for places in the story…');
  try {
    const full = (await storyLines()).join('\n');
    if (full.trim().length < 80) { await showMapAnswer(id, { err: 'there is hardly any story to read yet' }); return; }
    const text = full.length > 7000 ? full.slice(0, 1200) + '\n[…]\n' + full.slice(-5800) : full;
    let lorePlaces: string[] = [];
    try { lorePlaces = (await readLorebook()).filter((e) => e.kind === 'location').map((e) => e.name + ': ' + loreBody(e).slice(0, 100)).slice(0, 16); } catch (_) { /* no lorebook */ }
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You keep the top-view map of a role-playing story up to date. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          'This map shows a ' + what + (name ? ' – "' + name + '"' : '') + (desc ? ' (' + desc + ')' : '') + '.\n' +
          (have.length ? 'Already on the story\'s maps (do NOT list these, nor other names for them): ' + have.join(', ') + '\n' : '') +
          (lorePlaces.length ? 'Places of the Lorebook:\n' + lorePlaces.map((p) => '- ' + p).join('\n') + '\n' : '') +
          '\nThe story:\n"""\n' + text + '\n"""\n\n' +
          'List the places the story goes to or clearly talks about that are NOT on the map yet and belong on THIS map – ' +
          (/region/i.test(what) ? 'towns, cities, villages and landmarks of the land' : /building|rooms/i.test(what) ? 'rooms and parts of this building' : 'buildings and spots of this place') +
          '. Places of a different scale do not belong here (a room is not a town). Only real places of the story, nothing made up. At most 8; none is a fine answer.\n\n' +
          'Answer in EXACTLY this format, one line each, nothing else (or the single word none):\n' +
          'Place: <name as the story calls it, or a short fitting name> | <kind> | <size S, M or L> | <what it looks like, max 10 words> | <why: where the story mentions it, max 10 words>\n' +
          (kindLines.length ? 'kind: ONE of these words (the word before the = sign): ' + kindLines.join('; ') + '.\n' : '') },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.3, max_tokens: 420 } as any,
      undefined,
      'background'
    );
    const out = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const places: any[] = [];
    const known = new Set(have.map((h) => h.toLowerCase()));
    for (const line of out.split(/\r?\n/)) {
      const m = /^\s*[-*]?\s*\d*[.)]?\s*\**place\**\s*:\s*(.+)$/i.exec(line);
      if (!m) continue;
      const c = m[1].split('|').map((x) => x.replace(/\*/g, '').trim());
      const nm = (c[0] || '').replace(/^["']|["'.]$/g, '').slice(0, 40);
      if (!nm || known.has(nm.toLowerCase()) || places.some((p) => p[0].toLowerCase() === nm.toLowerCase())) continue;
      const kind = kindKeys.includes((c[1] || '').toLowerCase()) ? c[1].toLowerCase() : '';
      const size = /^l/i.test(c[2] || '') ? 'L' : /^s/i.test(c[2] || '') ? 'S' : 'M';
      places.push([nm, kind, 0, 0, size, (c[3] || '').replace(/\.$/, '').slice(0, 70), (c[4] || '').replace(/\.$/, '').slice(0, 80)]);
      if (places.length >= 8) break;
    }
    await showMapAnswer(id, { places });
    await status('🔍 ' + (places.length ? 'Found in the story: ' + places.map((p) => p[0]).join(', ') + '.' : 'No new places found in the story.'));
  } catch (e: any) {
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

// 👜 Inventory. (1) What did the protagonist gain or lose in this piece of the story? ("Selka picks up the old book")
// (2) A shop where the story is: a few things to buy, with prices. Both one short AI call; the viewer keeps the bag.
const ICON_OK = /^\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*$/u;
async function itemsFromText(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const passage = String((raw && raw.text) || '').slice(-1400);
  const have: string[] = Array.isArray(raw && raw.have) ? raw.have.map((x: any) => String(x).slice(0, 40)).slice(0, 40) : [];
  if (!id) return;
  if ((await setting('il-engine')) === 'none' || passage.trim().length < 20) { await showMapAnswer(id, { add: [], lose: [] }); return; }
  try {
    const hero = await protagonist();
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You keep the inventory of the protagonist of an adventure story. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          'Passage:\n"""\n' + passage + '\n"""\n\n' +
          (hero ? 'The protagonist ("you") is ' + hero + '.\n' : '') +
          (have.length ? 'Already carried: ' + have.join(', ') + '\n' : 'Carried: nothing yet.\n') +
          'Which OBJECTS does the protagonist pick up, take, receive, buy, find and keep in this passage – and which does the protagonist lose, give away, sell or use up? ' +
          'Only things the protagonist really ends up carrying (a book, a key, a potion, a letter, a weapon, money as an item does not count). Not things only looked at, put back or worn as clothes. Usually there are none.\n\n' +
          'Answer in EXACTLY this format, one line each, or the single word none:\n' +
          'Gain: <short name, e.g. Old leather book> | <ONE emoji> | <what it is, max 10 words>\n' +
          'Lose: <the name as it is in the carried list>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.2, max_tokens: 140 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const add: any[] = [], lose: string[] = [];
    for (const line of text.split(/\r?\n/)) {
      const g = /^\s*[-*]?\s*\**gain\**\s*:\s*(.+)$/i.exec(line);
      if (g) {
        const c = g[1].split('|').map((x) => x.replace(/[*"“”]/g, '').trim());
        const n = (c[0] || '').replace(/[.]$/, '').slice(0, 40);
        if (n && !/^none$/i.test(n) && !add.some((a) => a.n.toLowerCase() === n.toLowerCase())) add.push({ n, icon: ICON_OK.test(c[1] || '') ? c[1] : '', d: (c[2] || '').replace(/[.]$/, '').slice(0, 80) });
        continue;
      }
      const l = /^\s*[-*]?\s*\**lose\**\s*:\s*(.+)$/i.exec(line);
      if (l) { const n = l[1].replace(/[*"“”]/g, '').trim().replace(/[.]$/, '').slice(0, 40); if (n && !/^none$/i.test(n)) lose.push(n); }
    }
    await showMapAnswer(id, { add: add.slice(0, 4), lose: lose.slice(0, 4) });
  } catch (e: any) {
    await showMapAnswer(id, { err: String(e && e.message ? e.message : e).slice(0, 80) });
  }
}
async function shopOffer(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const money = Math.max(0, Math.floor(Number(raw && raw.money) || 0));
  const have: string[] = Array.isArray(raw && raw.have) ? raw.have.map((x: any) => String(x).slice(0, 40)).slice(0, 40) : [];
  const avoid: string[] = Array.isArray(raw && raw.avoid) ? raw.avoid.map((x: any) => String(x).slice(0, 40)).slice(0, 20) : [];
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const hero = await protagonist();
    const tail = (await storyLines()).join('\n').slice(-1500);
    const where = String((await setting('il-location')) || '').trim();
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You run the shops of an adventure story. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          (tail ? 'The end of the story so far:\n"""\n' + tail + '\n"""\n\n' : '') +
          (where ? 'Where the protagonist is: ' + where + '.\n' : '') +
          (hero ? 'The protagonist is ' + hero + ', with ' + money + ' gold.\n' : 'The protagonist has ' + money + ' gold.\n') +
          (have.length ? 'Already carried: ' + have.join(', ') + '\n' : '') +
          'Someone nearby sells things: a shop, a stall or a travelling trader that fits this place and this world. Offer 4 different things the protagonist could buy, ' +
          'each useful or interesting for the story right now (a tool, a potion, a book, a map, food, a trinket…), with a fair price from 5 to 80 gold – some cheap, one dearer.' +
          (avoid.length ? ' Not these again: ' + avoid.join(', ') + '.' : '') + '\n\n' +
          'Answer in EXACTLY this format, nothing else:\n' +
          'Shop: <who sells, max 6 words, e.g. Old Marta\'s herb stall>\n' +
          'Item: <short name> | <ONE emoji> | <price in gold, a number> | <what it is, max 10 words>\n(4 Item lines)' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 170 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const shop = ((/^\s*[-*]?\s*\**shop\**\s*:\s*(.+)$/im.exec(text) || [])[1] || '').replace(/[*"“”]/g, '').trim().replace(/[.]$/, '').slice(0, 50);
    const items: any[] = [];
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*[-*]?\s*\d*[.)]?\s*\**item\**\s*:\s*(.+)$/i.exec(line);
      if (!m) continue;
      const c = m[1].split('|').map((x) => x.replace(/[*"“”]/g, '').trim());
      const n = (c[0] || '').replace(/[.]$/, '').slice(0, 40);
      const price = Math.max(1, Math.min(500, Math.round(Number((/\d+/.exec(c[2] || '') || ['0'])[0])) || 0));
      if (!n || !price || items.some((x) => x.n.toLowerCase() === n.toLowerCase())) continue;
      items.push({ n, icon: ICON_OK.test(c[1] || '') ? c[1] : '', price, d: (c[3] || '').replace(/[.]$/, '').slice(0, 80) });
      if (items.length >= 4) break;
    }
    if (!items.length) { await showMapAnswer(id, { err: 'its answer could not be read' }); return; }
    await showMapAnswer(id, { shop: shop || 'A trader', items });
  } catch (e: any) {
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

async function mapFromDescription(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const desc = String((raw && raw.desc) || '').trim().slice(0, 1200);
  const have: string[] = Array.isArray(raw && raw.have) ? raw.have.map((x: any) => String(x)).slice(0, 30) : [];
  if (!id || !desc) return;
  // the map can be a region, a place or the inside of a building – it says which, and which kinds it can draw
  const what = String((raw && raw.what) || 'place: its buildings and spots').replace(/[^\w ,:'-]/g, '').slice(0, 80);
  const kindLines: string[] = Array.isArray(raw && raw.kinds) ? raw.kinds.map((x: any) => String(x).replace(/[^\w =\/,-]/g, '').slice(0, 50)).filter(Boolean).slice(0, 20) : [];
  const kindKeys = kindLines.length ? kindLines.map((k) => k.split('=')[0].trim().toLowerCase()).filter(Boolean) : MAP_KIND_LIST;
  // 🎨 the map can also ask which of its looks fits the description (a "ninja village" → the Japanese village look)
  const lookLines: string[] = Array.isArray(raw && raw.looks) ? raw.looks.map((x: any) => String(x).replace(/[^\w =\/,()'-]/g, '').slice(0, 110)).filter(Boolean).slice(0, 24) : [];
  const lookKeys = lookLines.map((k) => k.split('=')[0].trim().toLowerCase()).filter(Boolean);
  // 🌍 the world builder asks for an exact number, sometimes of one sort only, and for different ideas on a retry
  const count = Math.max(0, Math.min(8, Math.floor(Number(raw && raw.count) || 0)));
  const only = String((raw && raw.only) || '').replace(/[^\w ,:;()'-]/g, '').slice(0, 160);
  const avoid: string[] = Array.isArray(raw && raw.avoid) ? raw.avoid.map((x: any) => String(x).slice(0, 40)).slice(0, 20) : [];
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  await status('🗺 Laying out the town from your description…');
  try {
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You lay out a place for the top-view map of a role-playing game (a region, a town or the rooms of a building). You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          'Description of the place:\n"""\n' + desc + '\n"""\n\n' +
          (have.length ? 'Already on the map (do NOT list these again): ' + have.join(', ') + '\n\n' : '') +
          (lookLines.length ? 'First read what kind of place this is (its culture, era and landscape) and write ONE line:\nLook: <word>\n' +
            'word: the ONE word before the = sign whose look fits the description best: ' + lookLines.join('; ') + '.\n\nThen the places. ' : '') +
          'This is the map of a ' + what + '. ' +
          (count ? 'List EXACTLY ' + count + (only ? ' – ' + only : '') + '. Each needs its own proper name and character, so they feel different from each other. ' +
              (avoid.length ? 'Do NOT reuse these names or ideas: ' + avoid.join(', ') + '. ' : '')
            : 'List them – every one the description names, and a few fitting ones if it names fewer than 4. At most 10. ') +
          'One line each, in EXACTLY this format:\n' +
          'Place: <name> | <kind> | <column 1-5> | <row 1-4> | <size S, M or L> | <what it looks like, max 10 words>\n\n' +
          'name: the name the description uses, or a short fitting one (e.g. Blacksmith, The Rusty Mug).\n' +
          (kindLines.length ? 'kind: ONE of these words (the word before the = sign): ' + kindLines.join('; ') + '.\n'
            : 'kind: ONE of ' + MAP_KIND_LIST.join(', ') + ' (hall = a big building such as a temple, castle, guild; plaza = an open square with a well; ' +
              'yard = training ground; water = lake, pond or river).\n') +
          'column: 1 = far west, 3 = middle, 5 = far east. row: 1 = north, 4 = south. Follow where the description puts things ' +
          '(west, north, centre, next to…); spread the rest out. Never two places in the same column and row.\n' +
          'size: L for the biggest one or two, S for small ones, M otherwise.' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: count ? 0.8 : 0.4, max_tokens: 420 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const places: any[] = [];
    let look = '';
    for (const line of text.split(/\r?\n/)) {
      const lk = /^\s*[-*]?\s*\**look\**\s*:\s*\**\s*([a-z_0-9]+)/i.exec(line);
      if (lk) { if (!look && lookKeys.includes(lk[1].toLowerCase())) look = lk[1].toLowerCase(); continue; }
      const m = /^\s*[-*]?\s*\**place\**\s*:\s*(.+)$/i.exec(line);
      if (!m) continue;
      const c = m[1].split('|').map((x) => x.replace(/\*/g, '').trim());
      const name = (c[0] || '').replace(/^["']|["'.]$/g, '').slice(0, 40);
      if (!name || places.some((p) => p[0].toLowerCase() === name.toLowerCase()) || have.some((h) => h.toLowerCase() === name.toLowerCase())) continue;
      if (count && places.length >= count) break;
      const kind = kindKeys.includes((c[1] || '').toLowerCase()) ? c[1].toLowerCase() : '';
      const col = Math.max(1, Math.min(5, Math.round(Number((/\d/.exec(c[2] || '') || ['3'])[0])) || 3));
      const row = Math.max(1, Math.min(4, Math.round(Number((/\d/.exec(c[3] || '') || ['2'])[0])) || 2));
      const size = /^l/i.test(c[4] || '') ? 'L' : /^s/i.test(c[4] || '') ? 'S' : 'M';
      places.push([name, kind, col, row, size, (c[5] || '').replace(/\.$/, '').slice(0, 70)]);
      if (places.length >= 10) break;
    }
    if (!places.length && !look) { await showMapAnswer(id, { err: 'its answer could not be read' }); await status('🗺 The AI\'s answer for the map could not be read.'); return; }
    await showMapAnswer(id, look ? { places, look } : { places });
    await status('🗺 ' + (look ? 'Look: ' + look + '. ' : '') + (places.length ? 'Laid out: ' + places.map((p) => p[0]).join(', ') + '.' : 'No new places.'));
  } catch (e: any) {
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
    await status('🗺 The town could not be laid out: ' + msg);
  }
}

// 🗺 ✨ The first map of a story. No description is typed: the AI reads the places and the world of the Lorebook and
// the story itself, decides whether the setting is a region (several towns and landmarks) or one place (a town and
// its buildings), picks the look, lays out the places and says where the story begins.
// ⚔️ How a fight ended, told as story: the viewer says who fought whom and how it went; the AI reads the end of the
// story and writes one or two sentences in the same voice. They are added as plain story text (not as an action), and
// the story continues from there. One short AI call. If anything goes wrong the viewer is told and sends its plain turn.
// ⚔️ A fight begins: the AI reads the scene – how each enemy fights, its class, its weak spot, what it wants, three lines
// of its own; what the place offers to use once; and what unknown items do in a fight.
// raw = { id, foes: [{ n, job, beast }], items: [names] } → { ok, foes: [{ n, style, cls, weak, wants, start, hurt, fall }], place: [{ n, k }], items: { name: kind } }
// What a dungeon holds, read from the AI's lines (Threat, Creatures, Hostiles, Boss, Area…) – shared by ☠ and 📯
function zoneRead(text: string, beasts: string[], kindKeys: string[], skip: string[]): { lv: number; kinds: string[]; hostiles: string[]; boss: any; areas: any[] } {
  const line = (k: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*+/g, '').trim() : ''; };
  const none = (x: string) => !x || /^(none|no|n\/a|-+)\b/i.test(x.trim());
  const words = (x: string) => (none(x) ? [] : x.split(/[,;\/]/).map((y) => bizClean(y, 24).toLowerCase().replace(/^(an?|the)\s+/, '').replace(/[.]$/, '')).filter((y) => y && !none(y)));
  const kinds = words(line('creatures')).map((k) => (beasts.includes(k) ? k : beasts.includes(k.replace(/s$/, '')) ? k.replace(/s$/, '') : '')).filter(Boolean).slice(0, 3);
  const hostiles = words(line('hostiles')).map((k) => k.replace(/[^\p{L} '-]/gu, '').trim().replace(/ves$/, 'f').replace(/([^s])s$/, '$1')).filter((k) => k.length > 1).slice(0, 2); // (one of them: bandits → bandit)
  const bp = line('boss').split('|').map((x) => bizClean(x, 60));
  const taken = new Set(skip.map((x: string) => x.toLowerCase()));
  const boss = !none(bp[0] || '') && bp[0].length > 1 && !taken.has(bp[0].toLowerCase()) ? { n: bp[0].replace(/^["']|["'.]$/g, '').slice(0, 30), job: (bp[1] || 'leader').replace(/[.]$/, '').slice(0, 40) } : null;
  const areas: any[] = [];
  for (const l of text.split(/\r?\n/)) {
    const m = /^\s*[-*]?\s*\**area\**\s*:\s*(.+)$/i.exec(l);
    if (!m) continue;
    const c = m[1].split('|').map((x) => x.replace(/\*/g, '').trim());
    const nm = (c[0] || '').replace(/^["']|["'.]$/g, '').slice(0, 40);
    if (!nm || areas.some((a) => a[0].toLowerCase() === nm.toLowerCase())) continue;
    areas.push([nm, kindKeys.includes((c[1] || '').toLowerCase()) ? c[1].toLowerCase() : '',
      Math.max(1, Math.min(5, Math.round(Number((/\d/.exec(c[2] || '') || ['3'])[0])) || 3)), Math.max(1, Math.min(4, Math.round(Number((/\d/.exec(c[3] || '') || ['2'])[0])) || 2)),
      /^l/i.test(c[4] || '') ? 'L' : /^s/i.test(c[4] || '') ? 'S' : 'M', (c[5] || '').replace(/\.$/, '').slice(0, 70)]);
    if (areas.length >= 5) break;
  }
  const lv = Math.max(1, Math.min(5, parseInt((/\d/.exec(line('threat')) || ['2'])[0], 10) || 2));
  return { lv, kinds, hostiles, boss, areas };
}

// 📯 News of the world: a surprise. The map asks every few minutes; nothing is generated until the story has gone far
// enough since the last news (a mark kept with the story). Then the AI reads what was told and makes one thing go wrong
// near the protagonist that grows out of it: a place of the town (or a new one just outside) is taken over, overrun or
// cursed, someone brings the news, and something is asked – clear it, free someone, bring something back.
// raw = { id, town, places: [{ n, d }], beasts, kinds, skip, past: [titles], force }
// → { ok, wait } or { ok, title, news, place: { n, d }, giver: { n, job }, goal: { k, what }, lv, kinds, hostiles, boss, areas }
const NEWS_GROW = 2500; // characters of new story between two pieces of news
let newsRunning = false;
async function fightNews(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if (newsRunning) { await showMapAnswer(id, { ok: true, wait: 1 }); return; }
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  newsRunning = true;
  try {
    const force = !!raw.force;
    const full = (await storyLines()).join('\n');
    const tail0 = String((await api.v1.storyStorage.get('il-newsMark')) || '');
    const pos = tail0 ? tailPos(full, tail0) : -1;
    const markEnd = async () => { await api.v1.storyStorage.set('il-newsMark', normalizeWithMap(full).out.slice(-300)); };
    if (pos < 0 && !force) { await markEnd(); await showMapAnswer(id, { ok: true, wait: 1 }); return; } // first time: count from here on
    const piece = pos < 0 ? full : full.slice(pos);
    if (!force && piece.trim().length < NEWS_GROW) { await showMapAnswer(id, { ok: true, wait: 1 }); return; }
    const left = await allowedOutput();
    if (left !== null && left < 420) { await showMapAnswer(id, force ? { err: 'no AI tokens left for now' } : { ok: true, wait: 1 }); return; }
    const list = (k: string, n: number, len: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => String(x).replace(/[^\p{L}\p{N} =\/,'-]/gu, '').trim().slice(0, len)).filter(Boolean).slice(0, n);
    const beasts = list('beasts', 40, 20).map((x: string) => x.toLowerCase());
    const kindLines = list('kinds', 20, 50), kindKeys = kindLines.map((k: string) => k.split('=')[0].trim().toLowerCase()).filter(Boolean);
    const skip = list('skip', 40, 30), past = list('past', 6, 50);
    const places: any[] = (Array.isArray(raw.places) ? raw.places : []).map((p: any) => ({ n: bizClean(p && p.n, 40), d: bizClean(p && p.d, 60) })).filter((p: any) => p.n).slice(0, 14);
    const hero = (await protagonist()) || 'the protagonist';
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1200) : '';
    let people = '';
    try { people = (await readLorebook()).filter((e) => e.kind === 'character').map((e) => e.name.trim()).filter((n) => n && n.toLowerCase() !== hero.toLowerCase()).slice(0, 14).join(', '); } catch (_) { /* no lorebook */ }
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a living world. While the protagonist was busy, the world moved on. You invent one piece of news that grows out of the story. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The newest part of the story:\n' + q + '\n' + piece.slice(-5000) + '\n' + q + '\n\n' +
          hero + ' is in ' + (bizClean(raw.town, 40) || 'town') + '. Its places: ' + places.map((p: any) => p.n + (p.d ? ' (' + p.d + ')' : '')).join('; ') + '.\n' +
          (people ? 'People of the Lorebook: ' + people + '.\n' : '') +
          (past.length ? 'News there has been already (make something different): ' + past.join('; ') + '.\n' : '') +
          '\nWhile the story went on, something has gone wrong nearby: ONE place has turned dangerous – taken over, overrun, cursed or occupied by creatures or hostile people. ' +
          'It must grow out of what the story told – its enemies, its troubles, what its people fear or want – and only if the story gives nothing, out of the kind of world this is. ' +
          'It reaches ' + hero + ' as news: someone tells them or asks for help. Do not say what ' + hero + ' does about it.\n' +
          'The place is one from the list (write its name exactly as listed) or a NEW place just outside (give it a name of its own).\n\n' +
          'Answer with:\nTitle: <the task, 2 to 5 words>\nNews: <what happened, and who tells ' + hero + ' – one or two sentences>\n' +
          'Place: <name> | <what it looks like now, max 8 words>\n' +
          'Giver: <the name of who brings the news or asks for help> | <who they are, a few words>\n' +
          'Goal: clear   – or –   rescue | <the name of someone held there>   – or –   retrieve | <the thing that was taken there>\n' +
          'Threat: <1 to 5; 1 = pests, 3 = dangerous, 5 = deadly>\n' +
          (beasts.length ? 'Creatures: <up to 3 of these that are there, with commas, or none: ' + beasts.join(', ') + '>\n' : '') +
          'Hostiles: <up to 2 kinds of hostile people there, singular, one or two words each, or none>\n' +
          'Boss: <a unique proper name> | <what they are, a few words>   (who leads them; or none' + (skip.length ? '; not one of: ' + skip.join(', ') : '') + ')\n' +
          'Area: <name> | <kind> | <column 1-5> | <row 1-4> | <size S, M or L> | <what it looks like, max 8 words>\n' +
          '(3 to 5 Area lines: the parts of the place one walks through, the deepest one last' + (kindLines.length ? '; kind is ONE word before the = sign: ' + kindLines.join('; ') : '') + '; never two in the same column and row)' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 380 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const line = (k: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*+/g, '').trim() : ''; };
    const title = bizClean(line('title'), 50).replace(/[.]$/, ''), news = bizClean(line('news'), 220);
    const pp = line('place').split('|').map((x) => bizClean(x, 60));
    const place = (pp[0] || '').replace(/^["']|["'.]$/g, '').slice(0, 40);
    if (!title || !news || !place || /^(none|no)\b/i.test(title)) { await showMapAnswer(id, { err: 'its answer could not be read' }); return; }
    const gp = line('giver').split('|').map((x) => bizClean(x, 60));
    const go = line('goal').split('|').map((x) => bizClean(x, 60));
    const gk = /rescue|free|save/i.test(go[0] || '') ? 'rescue' : /retriev|bring|recover|fetch/i.test(go[0] || '') ? 'retrieve' : 'clear';
    const what = gk === 'clear' ? '' : (go[1] || go[0].replace(/^\s*(rescue|free|save|retrieve|bring back|recover|fetch)\s*:?\s*/i, '')).replace(/[.]$/, '').slice(0, 50);
    const z = zoneRead(text, beasts, kindKeys, skip);
    await markEnd();
    await showMapAnswer(id, { ok: true, title, news, place: { n: place, d: (pp[1] || '').replace(/[.]$/, '') }, giver: { n: /^(none|no one|nobody)\b/i.test(gp[0] || '') ? '' : (gp[0] || '').replace(/^["']|["'.]$/g, '').slice(0, 30), job: (gp[1] || '').replace(/[.]$/, '').slice(0, 40) },
      goal: { k: gk === 'clear' || !what ? 'clear' : gk, what: gk === 'clear' ? '' : what }, ...z });
    await status('📯 News: ' + title + ' – ' + place + '.');
  } catch (e: any) {
    logError('making news of the world', e);
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  } finally {
    newsRunning = false;
  }
}

// 🌪 A twist in the middle of a fight. The AI reads the story and makes ONE thing happen that grows out of it; the game
// knows what each kind does and lets the player choose how to answer.
// raw = { id, turn, hero (% life), party: [names], foes: [{ n, job, hp, boss, beast }], kinds: [...], skip: [names] }
// → { ok, kind, text, who: { n, job } | null, offer }
async function fightTwist(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = (await protagonist()) || 'the protagonist';
    const KINDS: Record<string, string> = {
      reinforce: 'reinforce = someone else arrives to fight on the ENEMY\'s side (give them a unique proper name and say what they are)',
      hazard: 'hazard = the place itself turns dangerous for everyone (fire spreads, the roof gives way, the ice cracks, a cart breaks loose…)',
      offer: 'offer = the enemy stops for a moment and offers a deal to end the fight (say what they want, in their own words)',
      ally: 'ally = someone who already exists in the story or the Lorebook, and could really be nearby, comes to help ' + hero + ' (name them)',
      opening: 'opening = the enemy makes a mistake, hesitates or is distracted, and ' + hero + ' gets an opening',
    };
    const kinds = (Array.isArray(raw.kinds) ? raw.kinds : Object.keys(KINDS)).map((k: any) => String(k)).filter((k: string) => KINDS[k]);
    if (!kinds.length) { await showMapAnswer(id, { err: 'no kinds' }); return; }
    const foes: any[] = (Array.isArray(raw.foes) ? raw.foes : []).slice(0, 4);
    const beastsOnly = foes.length > 0 && foes.every((f: any) => f && f.beast);
    const use = kinds.filter((k: string) => !(beastsOnly && k === 'offer')); // (an animal offers no deal)
    const skip = (Array.isArray(raw.skip) ? raw.skip : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 12);
    const party = (Array.isArray(raw.party) ? raw.party : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 4);
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 900) : '';
    const tail = (await storyLines()).join('\n').slice(-2000);
    let people = '';
    try { people = (await readLorebook()).filter((e) => e.kind === 'character').map((e) => e.name.trim()).filter((n) => n && n.toLowerCase() !== hero.toLowerCase()).slice(0, 14).join(', '); } catch (_) { /* no lorebook */ }
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game. In the middle of a fight you make one unexpected thing happen that grows out of the story. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          hero + ' (at ' + (Number(raw.hero) || 100) + '% of their strength' + (party.length ? ', with ' + party.join(' and ') + ' at their side' : '') + ') is fighting ' +
          foes.map((f: any) => bizClean(f && f.n, 40) + (f && f.job ? ' (' + bizClean(f.job, 30) + ')' : '') + ' at ' + (Number(f && f.hp) || 100) + '%').join(', ') + '. It is turn ' + (Number(raw.turn) || 2) + '.\n' +
          (people ? 'People of the Lorebook: ' + people + '.\n' : '') +
          '\nMake ONE thing happen now, of the kind that grows most naturally out of this story and this place:\n' + use.map((k: string) => '- ' + KINDS[k]).join('\n') + '\n' +
          'Do not decide how it ends and do not say what ' + hero + ' does about it.\n\n' +
          'Answer with:\nKind: ' + use.join(', ').replace(/, ([^,]+)$/, ' or $1') + '\nTwist: <what happens, one or two short sentences, present tense>\n' +
          'Who: <name> | <what they are, a few words>   (only for reinforce and ally' + (skip.length ? '; for reinforce a NEW name, not one of: ' + skip.join(', ') : '') + ')\n' +
          'Offer: <the deal, in the enemy\'s own words, one sentence>   (only for offer)' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 150 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const line = (k: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*+/g, '').trim() : ''; };
    const kw = (line('kind').toLowerCase().match(/[a-z]+/) || [''])[0];
    const kind = use.find((k: string) => kw.startsWith(k.slice(0, 5))) || '';
    const twist = bizClean(line('twist'), 220);
    if (!kind || !twist) { await showMapAnswer(id, { err: 'its answer could not be read' }); return; }
    const wp = line('who').split('|').map((x) => bizClean(x, 60));
    const taken = new Set(skip.map((x: string) => x.toLowerCase()));
    let who: any = wp[0] && !/^(none|no|n\/a|-+)\b/i.test(wp[0]) ? { n: wp[0].replace(/^["']|["'.]$/g, '').slice(0, 30), job: (wp[1] || '').replace(/[.]$/, '').slice(0, 40) } : null;
    if (who && taken.has(who.n.toLowerCase())) who = null; // (already in the fight)
    if ((kind === 'reinforce' || kind === 'ally') && !who) { await showMapAnswer(id, { err: 'it named no one' }); return; }
    await showMapAnswer(id, { ok: true, kind, text: twist, who: kind === 'reinforce' || kind === 'ally' ? who : null, offer: kind === 'offer' ? bizClean(line('offer'), 160).replace(/^["'“”]+|["'“”]+$/g, '') : '' });
  } catch (e: any) {
    logError('making a twist in a fight', e);
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

// 🤝 The protagonist asks a Lorebook character to come along (the map's party). The AI reads who they are and how the
// story stands and has them answer in their own words – yes or no – and says which class they would fight as.
// raw = { id, name, party: [names], classes: [{ id, n, about }] } → { ok, join, says, cls }
async function fightAlly(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const name = bizClean(raw && raw.name, 40);
  if (!id || !name) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = (await protagonist()) || 'the protagonist';
    const classes: any[] = (Array.isArray(raw.classes) ? raw.classes : []).map((c: any) => ({ id: String((c && c.id) || '').replace(/[^\w]/g, '').slice(0, 16).toLowerCase(), n: bizClean(c && c.n, 20), about: bizClean(c && c.about, 80) })).filter((c: any) => c.id).slice(0, 12);
    const party = (Array.isArray(raw.party) ? raw.party : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 3);
    let entry = '';
    try {
      const all = await readLorebook();
      const low = name.toLowerCase();
      const hit = all.find((e) => e.name.trim().toLowerCase() === low) || all.find((e) => e.kind === 'character' && e.keys.some((k) => keyMatches(k, name)));
      if (hit) entry = hit.text.replace(/\s+/g, ' ').trim().slice(0, 800);
    } catch (_) { /* no lorebook */ }
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 900) : '';
    const tail = (await storyLines()).join('\n').slice(-2000);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game. You speak for one character of the story, true to who they are. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (entry ? name + ' (from the Lorebook):\n' + q + '\n' + entry + '\n' + q + '\n\n' : '') +
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          hero + ' asks ' + name + ' to come along: to travel together and fight at ' + hero + '\'s side' + (party.length ? ' (already with ' + hero + ': ' + party.join(', ') + ')' : '') + '.\n' +
          'Would ' + name + ' say yes right now – given who they are, what they want, their duties, and how things stand between the two in the story? Friends, allies and people with a reason to come say yes; ' +
          'enemies, strangers with no reason, and people who cannot leave what they are doing say no.\n\n' +
          'Answer with:\nJoin: yes or no\nSays: <what ' + name + ' answers, one short sentence in their own voice, without quotation marks>\n' +
          (classes.length ? 'Class: <the ONE word that fits how ' + name + ' fights: ' + classes.map((c: any) => c.id + ' = ' + c.n + (c.about ? ' (' + c.about + ')' : '')).join('; ') + '>' : '') },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.7, max_tokens: 110 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const line = (k: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*+/g, '').trim() : ''; };
    const j = line('join').toLowerCase();
    if (!/^(yes|no)\b/.test(j)) { await showMapAnswer(id, { err: 'its answer could not be read' }); return; }
    const cw = (line('class').toLowerCase().match(/[a-z_]+/) || [''])[0];
    const says = line('says').replace(/^["'“”]+|["'“”]+$/g, '').replace(/"/g, '\'').trim().slice(0, 160);
    await showMapAnswer(id, { ok: true, join: /^yes/.test(j), says, cls: classes.some((c: any) => c.id === cw) ? cw : '' });
    await status('🤝 ' + name + (/^yes/.test(j) ? ' joins ' : ' does not join ') + hero + '.');
  } catch (e: any) {
    logError('asking a character to follow', e);
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

// ☠ Is a place of the map a DUNGEON – hostile ground, full of creatures and hostile people – or a safe place? The AI
// reads the place's Lorebook entry and the story (not the name alone): a cave can be a hermit's home, a manor a den of
// cultists. For a dungeon it also says how dangerous it is, what lives there, who rules it, and lays out its areas.
// raw = { id, name, desc, level, inside, beasts: [kinds], kinds: [area kinds], skip: [names], force }
// → { ok, on, lv, why, kinds: [beast], hostiles: [job], boss: { n, job } | null, areas: [[name, kind, col, row, size, look]], lore }
async function fightZone(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const name = bizClean(raw && raw.name, 50);
  if (!id || !name) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const list = (k: string, n: number, len: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => String(x).replace(/[^\p{L}\p{N} =\/,'-]/gu, '').trim().slice(0, len)).filter(Boolean).slice(0, n);
    const beasts = list('beasts', 40, 20).map((x: string) => x.toLowerCase());
    const kindLines = list('kinds', 20, 50), kindKeys = kindLines.map((k: string) => k.split('=')[0].trim().toLowerCase()).filter(Boolean);
    const skip = list('skip', 40, 30);
    // the place's own Lorebook entry: by its name, or by a key of the entry
    let entry = '';
    try {
      const all = await readLorebook();
      const low = name.toLowerCase();
      const hit = all.find((e) => e.name.trim().toLowerCase() === low) // (an entry of that very name counts whatever its category)
        || all.find((e) => e.kind !== 'character' && e.name.trim().length > 3 && (e.name.toLowerCase().includes(low) || low.includes(e.name.trim().toLowerCase())))
        || all.find((e) => e.kind !== 'character' && e.keys.some((k) => keyMatches(k, name)));
      if (hit) entry = (loreBody(hit) || hit.text.replace(/\s+/g, ' ').trim()).slice(0, 700);
    } catch (_) { /* no lorebook */ }
    const tail = (await storyLines()).join('\n').slice(-1600);
    const q = '"""';
    const inside = bizClean(raw.inside, 50), desc = bizClean(raw.desc, 240);
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a role-playing game played on a map. You decide whether a place is hostile ground. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          'The place: ' + name + (desc ? ' – ' + desc : '') + (inside ? ' (in ' + inside + ')' : '') + '.\n' +
          (entry ? 'Its Lorebook entry:\n' + q + '\n' + entry + '\n' + q + '\n' : 'It has no Lorebook entry.\n') +
          (tail.trim() ? '\nThe end of the story:\n' + q + '\n' + tail + '\n' + q + '\n' : '') +
          '\nIn this game a DUNGEON is hostile ground: whoever walks in is set upon by the creatures or the hostile people who hold it – a monster-ridden cave, a bandit hideout, a haunted ruin, ' +
          'an enemy stronghold, a cursed wood, sewers full of vermin, a house taken over by a cult. It does not have to be a cave. A SAFE place is everything else: towns, shops, homes, schools, temples, friendly camps, ' +
          'ordinary nature – also when a fight once happened there.\n' +
          (raw.force ? 'The player says this place IS a dungeon – answer Kind: dungeon and fill in the rest.\n' : 'Decide from the Lorebook entry and the story, not from the name alone.\n') +
          '\nAnswer with:\nKind: dungeon or safe\nWhy: <one short sentence>\n' +
          'and for a dungeon also:\n' +
          'Threat: <1 to 5; 1 = pests, 3 = dangerous, 5 = deadly>\n' +
          (beasts.length ? 'Creatures: <up to 3 of these that live there, with commas, or none: ' + beasts.join(', ') + '>\n' : '') +
          'Hostiles: <up to 2 kinds of hostile people found there, singular, one or two words each (bandit, cultist, deserter…), or none>\n' +
          'Boss: <a unique proper name> | <what they are, a few words>   (who rules the place; or none' + (skip.length ? '; not one of: ' + skip.join(', ') : '') + ')\n' +
          'Area: <name> | <kind> | <column 1-5> | <row 1-4> | <size S, M or L> | <what it looks like, max 8 words>\n' +
          '(3 to 5 Area lines: the parts of the place one walks through, the deepest one last' + (kindLines.length ? '; kind is ONE word before the = sign: ' + kindLines.join('; ') : '') + '; never two in the same column and row)' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.4, max_tokens: 300 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const line = (k: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*+/g, '').trim() : ''; };
    const kind = line('kind').toLowerCase();
    const on = raw.force ? true : /dungeon|hostile/.test(kind) && !/^\s*(safe|not)\b/.test(kind);
    if (!on && !/safe/.test(kind)) { await showMapAnswer(id, { err: 'its answer could not be read' }); return; }
    const why = bizClean(line('why'), 160);
    if (!on) { await showMapAnswer(id, { ok: true, on: false, why, lore: !!entry }); await status('☠ ' + name + ': safe.'); return; }
    const { lv, kinds, hostiles, boss, areas } = zoneRead(text, beasts, kindKeys, skip);
    await showMapAnswer(id, { ok: true, on: true, lv, why, kinds, hostiles, boss, areas, lore: !!entry });
    await status('☠ ' + name + ': a dungeon (threat ' + lv + ')' + (why ? ' – ' + why : '') + '.');
  } catch (e: any) {
    logError('reading whether a place is hostile', e);
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

// 🧱 The rooms of a building, for the map that draws it as one plan with walls and furniture. The AI reads the place's Lorebook
// entry and the story and says which rooms there are, what stands in them and which room each one opens on; the map draws the
// walls and puts the furniture in by itself. (The name of the request begins with "fight" so that older Story Illustrators pass it on.)
// raw = { id, name, desc, have: [rooms already there], kinds: ['bed = Bedroom'…], looks: ['in_wood = Wooden house'…] }
// → { ok, look, rooms: [[name, kind, size, what it looks like, what stands in it, opens on]] }
async function roomPlan(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const name = bizClean(raw && raw.name, 50);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const list = (k: string, n: number, len: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => String(x).replace(/[^\p{L}\p{N} =_\/,'-]/gu, '').trim().slice(0, len)).filter(Boolean).slice(0, n);
    const kindLines = list('kinds', 24, 50), kindKeys = kindLines.map((k: string) => k.split('=')[0].trim().toLowerCase());
    const lookLines = list('looks', 10, 50), lookKeys = lookLines.map((k: string) => k.split('=')[0].trim().toLowerCase());
    const have = list('have', 20, 40), desc = bizClean(raw.desc, 600);
    let entry = '';
    try {
      const all = (await readLorebook()).filter((e) => e.kind !== 'character');
      const low = name.toLowerCase();
      const hit = all.find((e) => e.name.trim().toLowerCase() === low) || all.find((e) => e.name.trim().length > 3 && low.length > 3 && (e.name.toLowerCase().includes(low) || low.includes(e.name.trim().toLowerCase())))
        || all.find((e) => e.keys.some((k) => keyMatches(k, name)));
      if (hit) entry = (loreBody(hit) || hit.text.replace(/\s+/g, ' ').trim()).slice(0, 800);
    } catch (_) { /* no lorebook */ }
    const tail = (await storyLines()).join('\n').slice(-2400);
    const q = '"""';
    await status('🧱 Drawing up the rooms of ' + (name || 'the building') + '…');
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You draw up the rooms of a building for the map of a story. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          'The building: ' + (name || 'a building') + '.\n' +
          (desc ? 'What the player says about it:\n' + q + '\n' + desc + '\n' + q + '\n' : '') +
          (entry ? 'Its Lorebook entry:\n' + q + '\n' + entry + '\n' + q + '\n' : '') +
          (tail.trim() ? '\nThe end of the story (use it only for what it says about this building):\n' + q + '\n' + tail + '\n' + q + '\n' : '') +
          (have.length ? '\nRooms already there (do NOT list these again): ' + have.join(', ') + '.\n' : '') +
          '\nList its rooms: first every room the texts name, then the ones such a building needs to be used. A home has 4 to 6, a small shop 2 or 3, a big building up to 9. Nothing the texts contradict.\n' +
          (lookLines.length ? 'First ONE line:\nLook: <the word before the = sign that fits this building and its world: ' + lookLines.join('; ') + '>\nThen one' : 'One') +
          ' line for each room, in EXACTLY this format:\n' +
          'Room: <name> | <kind> | <size S, M or L> | <what it looks like, max 8 words> | <what stands in it, 2 to 5 things, with commas> | <the room its door opens on, or -> | <floor: 0, 1 or -1>\n\n' +
          'name: short, as the story would say it (Bathroom, Mira\'s room, Shop floor).\n' +
          'kind: ONE word before the = sign: ' + kindLines.join('; ') + '.\n' +
          'size: L for the main room, S for small ones.\n' +
          'what stands in it: plain furniture, for example bed, desk, piano, fireplace, sofa, bookshelf, shower, bathtub, hot spring, drinks fridge, magazines, display case, weapons, training dummy, mats, altar, candles, barrels, plants.\n' +
          'floor: 0 is the ground floor. 1 (upstairs) or -1 (a basement) ONLY when the texts speak of another floor or such a building always has one; otherwise every room is on 0.\n' +
          'A bathroom or a storeroom never leads to other rooms. The room with the front door is an entrance, or the main public room.' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.5, max_tokens: 420 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const rooms: any[] = [];
    let look = '';
    for (const line of text.split(/\r?\n/)) {
      const lk = /^\s*[-*]?\s*\**look\**\s*:\s*\**\s*([a-z_0-9]+)/i.exec(line);
      if (lk) { if (!look && lookKeys.includes(lk[1].toLowerCase())) look = lk[1].toLowerCase(); continue; }
      const m = /^\s*[-*]?\s*\**room\s*\d*\**\s*:\s*(.+)$/i.exec(line);
      if (!m) continue;
      const c = m[1].split('|').map((x) => x.replace(/[*<>\[\]{}"]/g, '').trim());
      const nm = (c[0] || '').replace(/[.]$/, '').slice(0, 40), low = nm.toLowerCase();
      if (!nm || rooms.some((p) => p[0].toLowerCase() === low) || have.some((h: string) => h.toLowerCase() === low)) continue;
      const kind = (c[1] || '').toLowerCase().split(/[ =]/)[0];
      rooms.push([nm, kindKeys.includes(kind) ? kind : '', /^l/i.test(c[2] || '') ? 'L' : /^s/i.test(c[2] || '') ? 'S' : 'M', (c[3] || '').replace(/[.]$/, '').slice(0, 80), (c[4] || '').slice(0, 120), /^(-|none|outside|street)?$/i.test(c[5] || '') ? '' : (c[5] || '').slice(0, 40), /^\+?[12]\b/.test(c[6] || '') ? 1 : /^[-–−]\s?\d/.test(c[6] || '') ? -1 : 0]);
      if (rooms.length >= 10) break;
    }
    if (!rooms.length) { await showMapAnswer(id, { err: 'its answer could not be read' }); await status('🧱 The AI\'s rooms could not be read.'); return; }
    await showMapAnswer(id, { ok: true, look, rooms });
    await status('🧱 ' + (name || 'The building') + ': ' + rooms.map((x) => x[0]).join(', ') + '.');
  } catch (e: any) {
    logError('drawing up the rooms', e);
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
  }
}

async function fightPrep(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  const clean = (v: any, n: number) => String(v || '').replace(/[\[\]{}<>"*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const foes = (Array.isArray(raw.foes) ? raw.foes : []).slice(0, 4).map((x: any) => ({ n: clean(x && x.n, 40), job: clean(x && x.job, 40), beast: !!(x && x.beast), big: !!(x && x.big), fate: clean(x && x.fate, 60) })).filter((x: any) => x.n);
  const items = (Array.isArray(raw.items) ? raw.items : []).map((x: any) => clean(x, 40)).filter(Boolean).slice(0, 8);
  if (!foes.length) { await showMapAnswer(id, { err: 'no enemy given' }); return; }
  try {
    const hero = await protagonist();
    const tail = (await storyLines()).join('\n').slice(-1800);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game. A fight is about to start; you decide how each enemy fights, true to who they are in the story. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (hero || 'The protagonist') + ' is about to fight: ' + foes.map((x: any) => x.n + (x.job ? ' (' + x.job + ')' : '') + (x.beast ? ' – a creature' : '') + (x.big ? ' – an important enemy' : '') + (x.fate ? ' – before: ' + x.fate : '')).join(', ') + '.\n\n' +
          'For each enemy write one line:\nFoe: <name> | <style: aggressive, cautious, treacherous, proud, cowardly or wild> | <class: warrior, paladin, assassin, ranger, mage, cleric, monk or bard> | <weak spot: melee, ranged, magic, poison, stun or mark> | <what they want from this fight, a few words> | <a short line they say as it starts> | <a short line when hurt> | <a short line as they fall> | <a short line when they get serious – important enemies only>\n' +
          'Then one or two things of the place to use once in the fight:\nPlace: <what the protagonist does, a few words> | <cover, hazard, blind or trap>\n' +
          (items.length ? 'Then, for each of these items, what it does in a fight: ' + items.join(', ') + '\nItem: <item> | <heal, cure, attack, escape, buff or none>\n' : '') +
          'Only if the scene clearly calls for more than winning (someone to protect, a getaway, holding out until help comes, something to grab):\nGoal: <protect, escape, hold or grab> | <who or what, a few words> | <turns, 2 to 6>\n' +
          'Fit the story: the place as the story describes it, and the people as the story shows them. Lines in the voice of each enemy, under 12 words.' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.8, max_tokens: 380 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const out: any = { ok: true, foes: [], place: [], items: {}, goal: null };
    for (const l of raw0.split('\n')) {
      const m = /^\s*\**(foe|place|item|goal)\**\s*:\s*(.+)$/i.exec(l);
      if (!m) continue;
      const p = m[2].split('|').map((x) => clean(x, 90));
      const k = m[1].toLowerCase();
      if (k === 'foe' && p[0]) out.foes.push({ n: p[0], style: (p[1] || '').toLowerCase(), cls: (p[2] || '').toLowerCase(), weak: (p[3] || '').toLowerCase(), wants: p[4] || '', start: p[5] || '', hurt: p[6] || '', fall: p[7] || '', phase: p[8] || '' });
      else if (k === 'goal' && p[0]) { const gk = (/protect/i.test(p[0]) ? 'protect' : /escape|get ?away|flee/i.test(p[0]) ? 'escape' : /hold|surviv|last/i.test(p[0]) ? 'hold' : /grab|steal|take|seize/i.test(p[0]) ? 'grab' : ''); if (gk && !/^(none|no|-)$/i.test(p[1] || '')) out.goal = { k: gk, what: (p[1] || '').slice(0, 60), turns: parseInt(p[2] || '0', 10) || 0 }; }
      else if (k === 'place' && p[0]) out.place.push({ n: p[0].slice(0, 50), k: /hazard/i.test(p[1] || '') ? 'hazard' : /blind/i.test(p[1] || '') ? 'blind' : /trap/i.test(p[1] || '') ? 'trap' : 'cover' });
      else if (k === 'item' && p[0]) { const kind = /heal/i.test(p[1] || '') ? 'heal' : /cure/i.test(p[1] || '') ? 'cure' : /attack/i.test(p[1] || '') ? 'attack' : /escape/i.test(p[1] || '') ? 'escape' : /buff/i.test(p[1] || '') ? 'buff' : 'none'; out.items[p[0]] = kind; }
    }
    if (!out.foes.length) { await showMapAnswer(id, { err: 'the AI gave no enemies' }); return; }
    out.foes = out.foes.slice(0, 4); out.place = out.place.slice(0, 2);
    await showMapAnswer(id, out);
  } catch (e: any) {
    logError('preparing the fight', e);
    await showMapAnswer(id, { err: e && e.message ? e.message : String(e) });
  }
}

// Who tells the story: "you", or she/he? NovelAI's own lines and ours have to agree, and a story that has mixed the two already
// must not flip with every line: what was found is kept, and changes only when the text has clearly changed.
async function narration(hero: string): Promise<string> {
  let was = '';
  try { was = String((await api.v1.storyStorage.getOrDefault('lw-person', '')) || ''); } catch (_) { /* none yet */ }
  try {
    const told = (await storyLines()).filter((t) => !/^>/.test(t)).join('\n').slice(-12000).replace(/["“][^"“”\n]*["”]/g, ' '); // (what people say to each other does not count)
    const you = (told.match(/\b(you|your|yours|yourself)\b/gi) || []).length;
    const name = hero ? hero.split(/\s+/)[0].replace(/[^\p{L}\p{N}]/gu, '') : '';
    const other = (told.match(/\b(she|her|hers|herself)\b/gi) || []).length + (name ? told.split(name).length - 1 : 0);
    const k = was ? 3 : 1;
    if (you >= 3 && you > other * (was === 'third' ? k : 1)) was = 'you';
    else if (other >= 3 && other > you * (was === 'you' ? k : 1)) was = 'third';
    if (was) await api.v1.storyStorage.set('lw-person', was);
  } catch (_) { /* as it was */ }
  return was;
}

// The sentences that are complete, at most so many; a spoken line that was cut off in the middle goes.
function wholeSentences(text: string, most: number): string[] | null {
  const all = (text.match(/[^.!?…]+[.!?…]+["”']?/g) || []).map((s) => s.trim()).slice(0, most);
  while (all.length && (all.join(' ').match(/["“”]/g) || []).length % 2) all.pop();
  return all.length ? all : null;
}

async function fightLine(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const clean = (v: any, n: number) => String(v || '').replace(/[\[\]{}<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const foes = clean(raw.foes, 120);
  const act = clean(raw.act, 140); // 🎯 an attempt that is not a fight: "persuade Tom to let her into the prison"
  const event = clean(raw.event, 260); // 🗺 something the protagonist simply does: "go to the Casino"
  if (!foes && !act && !event) { await showMapAnswer(id, { err: 'no opponent given' }); return; }
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const hero = await protagonist();
    const tail = (await storyLines()).join('\n').slice(-1500);
    const who = hero || 'the protagonist';
    const person = await narration(hero);
    const facts = event ? [
      'The protagonist now does this: ' + event + '.',
      clean(raw.about, 900) ? 'About it: ' + clean(raw.about, 900) : '', // (the game window hands over who is met, what has passed between them, the day and the weather)
      clean(raw.hint, 200) ? 'Where the scene should go: ' + clean(raw.hint, 200) : '',
    ].filter(Boolean).join('\n') : act ? [
      who + ' tried to ' + act + ' and ' + (raw.won ? 'SUCCEEDED' : raw.gaveUp ? 'GAVE UP' : 'FAILED') + (clean(raw.how, 80) ? ', ' + clean(raw.how, 80) : '') + '.',
      clean(raw.stat, 30) ? 'It was a matter of ' + clean(raw.stat, 30) + '.' : '',
      foes ? 'The one it was tried on: ' + foes + '.' : '',
    ].filter(Boolean).join('\n') : [
      who + ' fought ' + foes + (clean(raw.foeKind, 60) ? ' (' + clean(raw.foeKind, 60) + ')' : '') + ' and ' + (raw.won ? 'WON' : raw.gaveUp ? 'LOST by giving up and backing off' : 'LOST') + (clean(raw.how, 80) ? ', ' + clean(raw.how, 80) : '') + '.',
      clean(raw.hero, 80) ? who + ' fights with ' + clean(raw.hero, 80) + '.' : '',
      clean(raw.party, 120) ? 'Fighting at ' + who + '\'s side: ' + clean(raw.party, 120) + '.' : '', // 🛡 the party
      clean(raw.foe, 80) ? 'The opponent fights with ' + clean(raw.foe, 80) + '.' : '',
      clean(raw.note, 360), // (what happened in the middle of it, how it ended, a quest's count)
    ].filter(Boolean).join('\n');
    // 💀 a loss or a failure costs something: the viewer offers what it could be, the AI picks the one that fits the story
    const costs = !event && !raw.won && Array.isArray(raw.setbacks) ? raw.setbacks.map((x: any) => clean(x, 110)).filter(Boolean).slice(0, 5) : [];
    const turning = !!event && /turning point between them/.test(String(raw.about || '')); // 🤝
    const costPart = costs.length ? '\n\nBecause of this, something goes wrong for ' + who + '. Pick the ONE of these that fits the story best:\n' +
      costs.map((c: string, i: number) => (i + 1) + ') ' + c).join('\n') + '\nShow it happening in the passage.' : '';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You write the next lines of an adventure story: a short passage that tells how ' + (event ? 'the protagonist does something, growing out of what was just happening' : act ? 'something the protagonist tried turned out' : 'a fight ended') + '. You write only the passage itself – no preface, no notes, no quotation marks around it.' },
        { role: 'user', content:
          (tail ? 'The end of the story so far:\n"""\n' + tail + '\n"""\n\n' : '') +
          (hero ? 'The protagonist is ' + hero + '.\n' : '') +
          (event ? 'What happens next:\n' : act ? 'What happened:\n' : 'What happened in the fight:\n') + facts + costPart + '\n\n' +
          (costs.length ? 'First write one line: Setback: <its number> | <2 to 4 words naming it, e.g. Bruised ribs, Lost purse, Locked out>\nThen, on the next line, the passage.\n' : '') +
          'Write 1 or 2 ' + (event ? 'short ' : '') + 'sentences (at most ' + (costs.length ? 55 : turning ? 50 : event ? 30 : 45) + ' words) that tell this ' + (event ? '' : 'outcome ') + 'as the next lines of the story.\n' +
          '- Keep the person and tense of the story so far: ' + (person === 'you' ? 'the protagonist is always "you", never "she" or "he" or a name' : person === 'third' ? 'the protagonist is always ' + (hero ? hero + ' or ' : '') + '"she" (or "he"), never "you"' : 'the same person ("you" or "she/he")') + ', the same tense' + (event ? '' : ', the same tone') + '.\n' +
          // (the player sees the street, the rain and the faces in the game window: the text gives what a picture cannot – and whoever writes on takes its tone from this line)
          (event ? '- Plain and direct, even if the story above is not: open with what the protagonist does. The reader SEES the scene in a picture: no light, weather, smells, sounds or mood of the place, no comparisons, nothing about anybody\'s voice or looks. Day and weather above are only for you to know. Not like this: "The drenched streetlights blurred into halos as you turned onto the street."\n' +
            '- If there is room for a second sentence, give it to the other person: what he does on seeing the protagonist, something that says how things stand between them' + (turning ? '' : ', or a first short line he says, in quotation marks') + '. Nobody there: why the protagonist does it now, out of what was just happening.\n' +
            '- Never put words in the mouth of the protagonist. No new named characters, and stop at the moment it is done – do not tell what happens next.\n'
          : act ? '- Be concrete: what the protagonist did and what came of it. If it succeeded, the thing is achieved – e.g. the guard is persuaded, steps aside, and she walks into the prison. If it failed, show how it was refused or went wrong.\n' +
            '- Keep to the place and the characters of the story. No new characters, no spoken lines in quotation marks, and stop right at the result.\n'
          : '- Be concrete and physical: who struck whom, and who went down or gave way – e.g. the opponent\'s blow lands and the protagonist falls to the ground.\n' +
            '- Keep to the place and the characters of the story. No new characters, no dialogue, nothing that happens after the fight.\n') +
          (turning ? '- This talk is a turning point: here you may go one step past the arriving. Whoever writes on sees only your passage, so let its last sentence show, in HIM, that something is on his mind – a look, a hand, a thing he has out or puts away' +
            (/ready to let out/.test(String(raw.about)) ? '; take that thing from what he is ready to let out, without explaining it or saying what it means' : '') + '.\n' : '') +
          (event ? '- The protagonist must really do exactly what is given above.' : '- The outcome must be exactly the one given above.') },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.8, max_tokens: costs.length || turning ? 150 : event ? 90 : 110 } as any,
      undefined,
      'background'
    );
    let raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    let pick = 0, name = '';
    if (costs.length) {
      const m = raw0.match(/setback\s*[:#-]?\s*(\d)\s*(?:[|:,–-]\s*([^\n|]{2,40}))?/i);
      if (m) { pick = Math.min(costs.length, Math.max(1, parseInt(m[1], 10))); name = String(m[2] || '').replace(/[^\p{L}' -]/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' '); }
      raw0 = raw0.replace(/setback\s*[:#-]?\s*\d[^\n]*/gi, ' ');
    }
    let line = raw0.replace(/\[\[[^\]]*\]\]/g, ' ').replace(/^\s*(passage|here[^:\n]*)\s*:\s*/i, '').replace(/[*_#>]/g, '').replace(/\s+/g, ' ').trim();
    if ((line.match(/["“”]/g) || []).length < 3 && /^["“]/.test(line) && /["”]$/.test(line)) line = line.slice(1, -1).trim(); // (the whole passage in quotation marks – but a line somebody says keeps his)
    const sentences = event ? wholeSentences(line, turning ? 3 : 4) : line.match(/[^.!?…]+[.!?…]+["”']?/g);
    if (sentences) line = sentences.slice(0, event ? 4 : 2).join(' ').replace(/\s+/g, ' ').trim(); // whole sentences only, two at most
    else line = '';
    if (line.length < 15 || line.length > 420) { await showMapAnswer(id, { err: 'the AI gave no usable text' }); return; }
    if (Number(raw.until) > 0 && Date.now() > Number(raw.until)) { await showMapAnswer(id, { err: 'too late' }); return; } // (whoever asked has sent it another way by now)
    if (!(await api.v1.permissions.request('documentEdit', 'Story Illustrator adds what happens to the story.'))) { await showMapAnswer(id, { err: 'permission to edit the story was not granted' }); return; }
    await api.v1.document.appendParagraph({ text: line } as any);
    await api.v1.storage.set('il-turnHint', '');
    // NovelAI lets a script go on with the story three times, then no more until the player has used a button of that same script –
    // and nobody ever touches this one's. Who asks with "cont" presses the Story Illustrator's ▶ Continue story instead.
    if (raw.cont) { await showMapAnswer(id, { ok: true, line, cont: true }); return; }
    await showMapAnswer(id, pick ? { ok: true, line, pick, name } : { ok: true, line });
    await continueStory();
  } catch (e: any) {
    logError('telling how the fight ended', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}

// 🎲 What could the protagonist try right now? The AI reads the end of the story and suggests three attempts that grow
// out of the scene, each with the stat it takes and how hard it is. The viewer shows them as buttons; picking one is
// played as the timing game. One short AI call.
// 🎭 A class for the protagonist (RPG Maker style), picked by the AI from their Lorebook entry and the story.
// raw = { id, hero, classes: [{ id, n, w: [weapon kinds], about }] } → { ok, cls, wk, why }
async function heroClass(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const list: any[] = (Array.isArray(raw.classes) ? raw.classes : []).filter((c: any) => c && c.id).slice(0, 12).map((c: any) => ({
      id: String(c.id).replace(/[^\w-]/g, '').slice(0, 20), n: String(c.n || c.id).slice(0, 24),
      w: (Array.isArray(c.w) ? c.w : []).map((x: any) => String(x).replace(/[^\w ]/g, '').slice(0, 16)).filter(Boolean).slice(0, 5),
      about: String(c.about || '').replace(/\s+/g, ' ').slice(0, 120) }));
    if (!list.length) { await showMapAnswer(id, { err: 'no classes to choose from' }); return; }
    const hero = String((raw && raw.hero) || '').trim().slice(0, 40) || await protagonist();
    let who = '';
    try { const e = hero ? findLore(await listLoreCharacters(), hero) : null; if (e) who = String(e.prose || e.text || '').slice(0, 1500); } catch (_) { /* no lorebook */ }
    const tail = (await storyLines()).join('\n').slice(-1200);
    if (!who && tail.trim().length < 40) { await showMapAnswer(id, { err: 'there is no Lorebook entry for ' + (hero || 'the protagonist') + ' and not enough story yet' }); return; }
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a role-playing game made from a story. You give the protagonist the character class that fits them best. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (who ? 'The protagonist' + (hero ? ', ' + hero : '') + ', as the Lorebook describes them:\n' + q + '\n' + who + '\n' + q + '\n\n' : 'The protagonist is ' + (hero || 'the main character') + '.\n\n') +
          (tail.trim() ? 'The end of the story so far:\n' + q + '\n' + tail + '\n' + q + '\n\n' : '') +
          'The classes (id: name – weapons – what they are):\n' + list.map((c) => c.id + ': ' + c.n + ' – ' + c.w.join(', ') + ' – ' + c.about).join('\n') + '\n\n' +
          'Pick the ONE class that fits this character best – their job, skills, fighting style and personality – and the one weapon of that class they would carry.\n' +
          'Answer in EXACTLY this format, one line:\nClass: <id> | Weapon: <one weapon of that class> | <why, 8 to 16 words>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.4, max_tokens: 70 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const m = /class\s*:?\s*\**\s*([\w-]+)\s*\**\s*\|\s*weapon\s*:?\s*\**\s*([\w ]+?)\s*\**\s*(?:\|\s*(.+))?$/im.exec(text);
    let c = m ? list.find((x) => x.id.toLowerCase() === m[1].toLowerCase() || x.n.toLowerCase() === m[1].toLowerCase()) : null;
    if (!c) c = list.find((x) => new RegExp('\\b(' + x.id + '|' + x.n + ')\\b', 'i').test(text)) || null;
    if (!c) { await showMapAnswer(id, { err: 'the AI gave no usable class' }); return; }
    const wq = m ? m[2].trim().toLowerCase() : '';
    const wk = c.w.find((w: string) => wq && (wq === w.toLowerCase() || wq.includes(w.toLowerCase()) || w.toLowerCase().includes(wq))) || c.w[0] || '';
    const why = (m && m[3] ? m[3] : '').replace(/[*_"“”\[\]{}<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
    await showMapAnswer(id, { ok: true, cls: c.id, wk, why });
  } catch (e: any) {
    await showMapAnswer(id, { err: 'the AI could not pick a class: ' + String((e && e.message) || e).slice(0, 80) });
  }
}

async function tryIdeas(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const hero = await protagonist();
    const tail = (await storyLines()).join('\n').slice(-1800);
    if (tail.trim().length < 40) { await showMapAnswer(id, { err: 'there is not enough story yet' }); return; }
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of an adventure story. You read where the story stands and offer the player things to try. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          'The end of the story so far:\n"""\n' + tail + '\n"""\n\n' +
          (hero ? 'The protagonist is ' + hero + '.\n' : '') +
          'Suggest 3 DIFFERENT things the protagonist could try right now. Each must grow out of this exact moment – the people present, the place, what is at stake – could plausibly FAIL, and would move the story somewhere interesting. Make them different in kind, with a different stat each:\n' +
          '- strength: forcing, lifting, breaking, overpowering\n' +
          '- intelligence: solving, noticing, working something out, knowing\n' +
          '- charisma: persuading, charming, bluffing, bargaining, calming\n' +
          '- dexterity: sneaking, stealing, climbing, dodging, sleight of hand\n' +
          'One of the three may be bold or risky. Name the person it is tried on, if there is one.\n\n' +
          'Answer in EXACTLY this format, three lines, nothing else:\n' +
          '1. <strength, intelligence, charisma or dexterity> | <easy, medium or hard> | <the attempt as a short command, 4 to 10 words, e.g. persuade Tom to open the cell>\n' +
          '2. …\n3. …' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 130 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const opts: { stat: string; d: number; act: string }[] = [];
    for (const line of text.split('\n')) {
      const m = /^\s*[-*]?\s*\d?[.)]?\s*\**\s*(strength|intelligence|charisma|dexterity)\s*\**\s*\|\s*\**\s*(easy|medium|hard)\s*\**\s*\|\s*(.+)$/i.exec(line);
      if (!m) continue;
      const act = m[3].replace(/[*_"“”\[\]{}<>]/g, '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '').slice(0, 90);
      if (act.length < 6 || opts.some((o) => o.act.toLowerCase() === act.toLowerCase())) continue;
      opts.push({ stat: m[1].toLowerCase(), d: m[2].toLowerCase() === 'easy' ? 1 : m[2].toLowerCase() === 'hard' ? 3 : 2, act: act.charAt(0).toLowerCase() + act.slice(1) });
      if (opts.length >= 3) break;
    }
    if (!opts.length) { await showMapAnswer(id, { err: 'the AI gave no usable ideas' }); return; }
    await showMapAnswer(id, { ok: true, opts });
  } catch (e: any) {
    logError('looking for things to try', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}

// 📜 Quests: does this piece of the story give the protagonist a task – enemies to defeat, someone to go and talk to,
// something to deliver? Asked by the viewer when the newest text sounds like it; the map then puts the enemies or the
// person on the board. One short AI call.
async function questFromText(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  const passage = String((raw && raw.text) || '').replace(/\[\[[^\]]*\]\]/g, ' ').trim().slice(-1200);
  if (!id) return;
  if (passage.length < 20) { await showMapAnswer(id, { quest: false }); return; }
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const hero = await protagonist();
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You read a passage of an adventure story and say whether it gives the protagonist a task. You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          'Passage:\n"""\n' + passage + '\n"""\n\n' +
          (hero ? 'The protagonist ("you") is ' + hero + '.\n' : '') +
          'Does the passage give the protagonist a task of one of these kinds?\n' +
          '- fight: someone asks, orders, hires or begs the protagonist to fight, defeat, drive away or get rid of enemies – or enemies appear that must be dealt with.\n' +
          '- talk: the protagonist is told to go and talk to, find, meet or see a certain person who is not here right now.\n' +
          '- deliver: the protagonist is given something (a letter, a package, a message, an item) to bring or give to a certain person.\n' +
          'A fight that is already over, a memory, a conversation that is happening right now, or a vague wish is NOT a task.\n\n' +
          'Answer in EXACTLY this format, nothing else:\n' +
          'Quest: <yes or no>\n' +
          'Kind: <fight, talk or deliver>\n' +
          'Title: <the task in at most 6 words, e.g. Defeat the thugs / Talk to Tom / Bring the letter to Tom>\n' +
          'Enemy: <fight only: ONE enemy, singular, 1 to 3 words, lower case, e.g. thug; otherwise none>\n' +
          'Person: <talk or deliver only: who to go to – their name, or what they are if no name is given, e.g. Tom / the blacksmith; otherwise none>\n' +
          'Item: <deliver only: what to bring, e.g. the letter; otherwise none>\n' +
          'Count: <fight only: how many must be beaten, 1 to 5; "some" or "a few" = 3; one named enemy = 1>\n' +
          'Strength: <fight only: 1 weak, 2 ordinary, 3 tough, 4 dangerous, 5 deadly>\n' +
          'Giver: <who gave the task, or none>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.2, max_tokens: 120 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const one = (label: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + label + '\\**\\s*:\\s*\\**\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*/g, '').trim().replace(/^["']|["'.]$/g, '') : ''; };
    const num = (label: string, lo: number, hi: number, dflt: number) => { const m = /\d+/.exec(one(label)); return m ? Math.max(lo, Math.min(hi, parseInt(m[0], 10))) : dflt; };
    const none = (t: string) => !t || /^(none|n\/a|-|no one|nobody|nothing)$/i.test(t);
    const giverRaw = one('giver');
    const giver = none(giverRaw) || /^none\b/i.test(giverRaw) ? '' : giverRaw.slice(0, 40);
    const kindRaw = one('kind').toLowerCase();
    const kind = /deliver|bring/.test(kindRaw) ? 'deliver' : /talk|find|meet/.test(kindRaw) ? 'talk' : 'fight';
    if (!/^y/i.test(one('quest'))) { await showMapAnswer(id, { quest: false }); return; }
    if (kind !== 'fight') { // 📦 💬 go to someone
      const who = one('person').replace(/[^\p{L}\p{N}' .-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
      const itemRaw = one('item');
      const item = none(itemRaw) ? '' : itemRaw.replace(/[^\p{L}\p{N}' -]/gu, '').trim().slice(0, 40);
      if (none(who) || (hero && who.toLowerCase() === hero.toLowerCase())) { await showMapAnswer(id, { quest: false }); return; }
      await showMapAnswer(id, {
        quest: true, kind, who, item: kind === 'deliver' ? item : '',
        title: (one('title') || (kind === 'deliver' ? 'Bring ' + (item || 'it') + ' to ' + who : 'Talk to ' + who)).slice(0, 50),
        giver,
      });
      await status('📜 New quest read from the story.');
      return;
    }
    const enemy = one('enemy').toLowerCase().replace(/[^a-z' -]/g, '').replace(/^(an?|the|some)\s+/, '').trim().slice(0, 30);
    if (!enemy || /^none$/.test(enemy)) { await showMapAnswer(id, { quest: false }); return; }
    await showMapAnswer(id, {
      quest: true,
      kind: 'fight',
      title: (one('title') || 'Defeat the ' + enemy).slice(0, 50),
      enemy,
      count: num('count', 1, 5, 3),
      str: num('strength', 1, 5, 2),
      giver,
    });
    await status('📜 New quest read from the story.');
  } catch (e) {
    logError('reading the story for a quest', e);
    await showMapAnswer(id, { err: 'the AI could not be asked just now' });
  }
}

async function mapFromStory(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const lines = (v: any, n: number) => (Array.isArray(v) ? v.map((x: any) => String(x).replace(/[^\w =\/,()'-]/g, '').slice(0, 110)).filter(Boolean).slice(0, n) : []);
  const looksP = lines(raw.looksPlace, 24), looksR = lines(raw.looksRegion, 12), kindsP = lines(raw.kindsPlace, 20), kindsR = lines(raw.kindsRegion, 20);
  const keys = (list: string[]) => list.map((k) => k.split('=')[0].trim().toLowerCase()).filter(Boolean);
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  await status('🗺 Reading the Lorebook and the story to lay out the map…');
  try {
    let places: LoreAny[] = [], world: LoreAny[] = [], people: string[] = [];
    try { const all = await readLorebook(); places = all.filter((e) => e.kind === 'location'); world = all.filter((e) => e.kind === 'world'); people = all.filter((e) => e.kind === 'character').map((e) => e.name); }
    catch (_) { /* no lorebook */ }
    const full = (await storyLines()).join('\n');
    const opening = full.slice(0, 1400), latest = full.length > 2600 ? full.slice(-800) : '';
    const worldNote = String((await presetGetValue('il-world', '')) || '').trim();
    if (!places.length && !world.length && full.trim().length < 80) {
      await showMapAnswer(id, { err: 'there is no Lorebook place and hardly any story text to read yet' });
      await status('🗺 Nothing to build the map from yet: no Lorebook places and no story text.');
      return;
    }
    let worldText = world.map((w) => w.name + ': ' + loreBody(w)).join(' ').slice(0, 700);
    if (worldNote) worldText = (worldText + ' ' + worldNote).trim().slice(0, 900);
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You lay out a place for the top-view map of a role-playing game (a region, a town or the rooms of a building). You answer with short lines in the exact format asked, nothing else.' },
        { role: 'user', content:
          (worldText ? 'The world (from the lorebook):\n' + worldText + '\n\n' : '') +
          (places.length ? 'Places of the lorebook:\n' + places.slice(0, 14).map((pl) => '- ' + pl.name + ': ' + loreBody(pl).slice(0, 180)).join('\n') + '\n\n' : '') +
          (people.length ? 'Characters of the lorebook (a home or workplace of one of them can be a place): ' + people.slice(0, 14).join(', ') + '\n\n' : '') +
          'How the story begins:\n"""\n' + opening + '\n"""\n\n' +
          (latest ? 'Where the story is now:\n"""\n' + latest + '\n"""\n\n' : '') +
          'Make the STARTING MAP of this story.\n' +
          '1. Decide what the map shows: "region" when the places above are towns, cities and landmarks spread over a land; ' +
          '"place" when they are the buildings and spots of ONE town, village, camp or city district.\n' +
          '2. Read what kind of world this is (culture, era, landscape) and pick the look that fits it.\n' +
          '3. List the places: every lorebook place first, with its EXACT name, then the places the story text names, then a few fitting ones if there are fewer than 5. At most 10.\n\n' +
          'Answer in EXACTLY this format, nothing else:\n' +
          'Level: <region or place>\n' +
          'Look: <ONE word before the = sign. For a place: ' + looksP.join('; ') + '. For a region: ' + looksR.join('; ') + '>\n' +
          'Name: <the name of this town or region, max 4 words>\n' +
          'About: <one sentence describing it, max 25 words>\n' +
          'Start: <the name of the place from your list where the story is right now>\n' +
          'Place: <name> | <kind> | <column 1-5> | <row 1-4> | <size S, M or L> | <what it looks like, max 10 words>\n(one Place line per place)\n\n' +
          'kind: ONE word before the = sign. For a place: ' + kindsP.join('; ') + '. For a region: ' + kindsR.join('; ') + '.\n' +
          'column: 1 = far west, 3 = middle, 5 = far east. row: 1 = north, 4 = south. Follow what the texts say about where things are; spread the rest out. ' +
          'Never two places in the same column and row.\nsize: L for the biggest one or two, S for small ones, M otherwise.' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.4, max_tokens: 560 } as any,
      undefined,
      'background'
    );
    const text = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const one = (label: string) => { const m = new RegExp('^\\s*[-*]?\\s*\\**' + label + '\\**\\s*:\\s*\\**\\s*(.+)$', 'im').exec(text); return m ? m[1].replace(/\*/g, '').trim().replace(/^["']|["'.]$/g, '') : ''; };
    const level = /^region/i.test(one('level')) ? 'region' : 'town';
    const lookKeys = keys(level === 'region' ? looksR : looksP), kindKeys = keys(level === 'region' ? kindsR : kindsP);
    const lookWord = (one('look').match(/[a-z_0-9]+/i) || [''])[0].toLowerCase();
    const out: any[] = [];
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*[-*]?\s*\**place\**\s*:\s*(.+)$/i.exec(line);
      if (!m) continue;
      const c = m[1].split('|').map((x) => x.replace(/\*/g, '').trim());
      const name = (c[0] || '').replace(/^["']|["'.]$/g, '').slice(0, 40);
      if (!name || out.some((p) => p[0].toLowerCase() === name.toLowerCase())) continue;
      const kind = kindKeys.includes((c[1] || '').toLowerCase()) ? c[1].toLowerCase() : '';
      const col = Math.max(1, Math.min(5, Math.round(Number((/\d/.exec(c[2] || '') || ['3'])[0])) || 3));
      const row = Math.max(1, Math.min(4, Math.round(Number((/\d/.exec(c[3] || '') || ['2'])[0])) || 2));
      const size = /^l/i.test(c[4] || '') ? 'L' : /^s/i.test(c[4] || '') ? 'S' : 'M';
      out.push([name, kind, col, row, size, (c[5] || '').replace(/\.$/, '').slice(0, 70)]);
      if (out.length >= 10) break;
    }
    if (!out.length) { await showMapAnswer(id, { err: 'its answer could not be read' }); await status('🗺 The AI\'s answer for the map could not be read.'); return; }
    const loreNames = places.map((pl) => pl.name.trim().toLowerCase());
    const start = one('start').toLowerCase();
    const startHit = out.find((p) => p[0].toLowerCase() === start) || out.find((p) => start && (p[0].toLowerCase().includes(start) || start.includes(p[0].toLowerCase())));
    await showMapAnswer(id, { level, look: lookKeys.includes(lookWord) ? lookWord : '', name: one('name').slice(0, 40), about: one('about').slice(0, 200),
      start: startHit ? startHit[0] : '', places: out, known: out.map((p) => p[0]).filter((n) => loreNames.includes(n.toLowerCase())) });
    await status('🗺 Map laid out from the Lorebook and the story: ' + out.map((p) => p[0]).join(', ') + '.');
  } catch (e: any) {
    const msg = String(e && e.message ? e.message : e);
    await showMapAnswer(id, { err: /Out of AI tokens/i.test(msg) ? 'no AI tokens left for now' : msg.slice(0, 80) });
    await status('🗺 The map could not be laid out: ' + msg);
  }
}

// ---------------------------------------------------------------
// 🗺 → 📚 A place added on the map, with a short description, becomes a Lorebook entry.
// The request is handed to the Lorebook Builder script, which writes the entry with its own AI allowance.
// If that script does not answer (not installed, or an older version), the entry is made here with the
// description as typed, so a place is never lost.
// ---------------------------------------------------------------
const LB_MSG = { create: 'lorebook-builder:create', ack: 'lorebook-builder:ack', done: 'lorebook-builder:done' };
const loreWaiting: { [id: string]: { ack: boolean; done: any | null } } = {};
let loreListening = false;
function listenForLorebookBuilder() {
  if (loreListening) return;
  busListen((d: any) => {
    if (!d || !d.id || !loreWaiting[d.id]) return;
    if (d.type === LB_MSG.ack) loreWaiting[d.id].ack = true;
    if (d.type === LB_MSG.done) { loreWaiting[d.id].ack = true; loreWaiting[d.id].done = d; }
  });
  loreListening = true;
}
const waitMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function categoryIdByName(wanted: string): Promise<string | null> {
  try {
    const cats = (await api.v1.lorebook.categories()) || [];
    const found = cats.find((c: any) => String(c.name || '').trim().toLowerCase() === wanted.toLowerCase());
    if (found) return found.id;
    const created: any = await api.v1.lorebook.createCategory({ id: newEntryId(), name: wanted, enabled: true } as any);
    return created && (created.id || created);
  } catch (e) {
    logError('finding the lorebook category', e);
    return null;
  }
}
async function loreFromMap(raw: any) {
  const name = String((raw && raw.name) || '').trim();
  const desc = String((raw && raw.desc) || '').trim();
  if (!name) { await status('🗺 The entry needs a name.'); return; }
  const update = !!(raw && raw.update);
  const isChar = /^char/i.test(String((raw && raw.type) || '')); // 👤 a person (a new member of your business) – else a place
  let existing: any = null;
  try {
    const entries: any[] = (await api.v1.lorebook.entries()) || [];
    existing = entries.find((e) => String(e.displayName || '').trim().toLowerCase() === name.toLowerCase()) || null;
    if (existing && !update) {
      await status('📚 "' + name + '" is already in the Lorebook – nothing was added.');
      return;
    }
    if (existing && !desc) { await status('📚 "' + name + '" already has a Lorebook entry – type a description to update it.'); return; }
  } catch (_) { /* the builder checks again */ }
  // 1) ask the Lorebook Builder
  listenForLorebookBuilder();
  const id = newId();
  let handed = false;
  if (loreListening) {
    loreWaiting[id] = { ack: false, done: null };
    try {
      await (api.v1 as any).messaging.broadcast({ type: LB_MSG.create, id, entry: { type: isChar ? 'character' : 'location', name, desc, update } });
      for (let k = 0; k < 16 && !loreWaiting[id].ack; k++) await waitMs(250); // it answers at once when it is there
      handed = loreWaiting[id].ack;
    } catch (e) {
      logError('asking the Lorebook Builder', e);
    }
  }
  if (handed) {
    await status('📚 Lorebook Builder is ' + (existing ? 'rewriting' : 'writing') + ' the entry for "' + name + '" from your idea…');
    for (let k = 0; k < 180 && !loreWaiting[id].done; k++) await waitMs(500);
    const d = loreWaiting[id].done;
    delete loreWaiting[id];
    await status(d ? String(d.note || (d.ok ? '📚 Added "' + name + '" to the Lorebook.' : 'The Lorebook Builder could not add "' + name + '".'))
      : '📚 The Lorebook Builder is still working on "' + name + '" – check the Lorebook in a moment.');
    return;
  }
  delete loreWaiting[id];
  // 2) no answer: make the entry here, with the description as typed
  try {
    if (!(await api.v1.permissions.request('lorebookEdit', 'Story Illustrator adds the places of your map to the lorebook.'))) {
      await status('Permission denied – no Lorebook entry was made for "' + name + '".');
      return;
    }
    if (existing) { // the place has an entry: add the description as a new line
      const old = String(existing.text || '');
      if (old.toLowerCase().replace(/\s+/g, ' ').includes(desc.toLowerCase().replace(/\s+/g, ' '))) {
        await status('📚 The Lorebook entry of "' + name + '" already says that – nothing changed.');
        return;
      }
      await api.v1.lorebook.updateEntry(existing.id, { text: old.replace(/\s+$/, '') + '\n' + desc } as any);
      await status('📚 Added your description to the Lorebook entry of "' + name + '" as typed – the Lorebook Builder did not answer, so the AI could not write it out (install or update it to 1.8.0).');
      return;
    }
    const entry: any = { id: newEntryId(), displayName: name, text: (isChar ? 'Character: ' : 'Location: ') + name + (desc ? '\n' + desc : ''), keys: [name], enabled: true };
    const cat = isChar ? await characterCategoryId() : await categoryIdByName('Locations');
    if (cat) entry.category = cat;
    await api.v1.lorebook.createEntry(entry);
    await status('📚 Added "' + name + '" to the Lorebook with your description as typed – the Lorebook Builder did not answer, so the AI could not write it out (install or update it to 1.8.0).');
  } catch (e: any) {
    logError('adding the place to the lorebook', e);
    await status('Could not add "' + name + '" to the Lorebook: ' + (e && e.message ? e.message : String(e)));
  }
}

function newEntryId(): string {
  try { if (api.v1.uuid) return api.v1.uuid(); } catch (_) { /* older API */ }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}


function newId(): string {
  return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
}

// ---------------------------------------------------------------
// Main actions
// ---------------------------------------------------------------
let busy = false;

// ▶ Continue story: generate the next part of the story (same as pressing Send).
// The Violentmonkey renderer presses this button when the visual-novel text is finished.
async function continueStory() {
  try {
    await status('Continuing the story…');
    await api.v1.editor.generate();
  } catch (e: any) {
    await status('Could not continue the story: ' + (e && e.message ? e.message : String(e)));
  }
}
type SumPoint = { tail: string; text: string; at: number };
let sumRunning = false;

async function sumPoints(): Promise<SumPoint[]> {
  try { const v = await api.v1.storyStorage.get('lw-sum'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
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


// ---------------------------------------------------------------
// 🏯 The protagonist's business (renderer 4.95+): the map keeps the members, fees and money; the script reads the story
// for it. ⏳ The clock: after generations, the new text is read for how much time passed in it ("the next morning",
// "three days later") and whether the story itself had someone join or quit, or money come in or go out – queued in the
// story and shown to the map in the panel's hidden line, which applies each entry once and acknowledges it.
// ---------------------------------------------------------------
let bizClockRunning = false;
const bizClean = (t: any, n: number) => String(t || '').replace(/[\[\]{}<>"|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

async function bizClock(force = false) {
  const b: any = await api.v1.storyStorage.get('il-biz');
  if (!b || !b.name || bizClockRunning) return;
  bizClockRunning = true;
  try {
    const full = (await storyLines()).join('\n');
    const tail0 = String((await api.v1.storyStorage.get('il-bizMark')) || '');
    const pos = tail0 ? tailPos(full, tail0) : -1;
    const markEnd = async () => { await api.v1.storyStorage.set('il-bizMark', normalizeWithMap(full).out.slice(-300)); };
    if (pos < 0) { await markEnd(); return; } // first time (or the story was cut before the mark): count from here on
    const piece = full.slice(pos).trim();
    if (piece.length < (force ? 40 : 400)) return;
    const left = await allowedOutput();
    if (left !== null && left < 120 + (force ? 0 : 350)) return; // pictures come first; next generation
    for (let k = 0; (busy || sumRunning) && k < 60; k++) await waitMs(1000);
    const members: string[] = (Array.isArray(b.members) ? b.members : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 30);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You keep the calendar and the books of a business in a story. You read a part of the story and answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          'The protagonist owns ' + bizClean(b.name, 40) + ', a ' + bizClean(b.kind, 30).toLowerCase() + '. Its ' + bizClean(b.whos || 'members', 30) + ': ' + (members.length ? members.join(', ') : 'none yet') + '.\n\n' +
          'The newest part of the story:\n' + q + '\n' + piece.slice(-6000) + '\n' + q + '\n\n' +
          'How much time passes in this part? Count only time the text shows passing: a night\'s sleep or "the next morning" is about 12 hours, "that evening" a few hours, "three days later" 3 days, "a week went by" 1 week. A talk, a fight or a walk across town is minutes.\n' +
          'Answer with this line:\nTime: <number> <minutes|hours|days|weeks|months>\n' +
          'Then add these lines ONLY when the text clearly shows it happening:\n' +
          'Join: <name> | <who they are, a few words>   (someone becomes one of the ' + bizClean(b.whos || 'members', 30) + ' of ' + bizClean(b.name, 40) + ')\n' +
          'Leave: <name>   (one of the ' + bizClean(b.whos || 'members', 30) + ' quits or is sent away)\n' +
          'Money: <+ or - amount in gold> | <why, a few words>   (the business earns or loses money beyond its everyday income: a big order, a prize, a broken wall, a theft)\n' +
          'Mood: <name> | better or worse | <why, a few words>   (one of the ' + bizClean(b.whos || 'members', 30) + ' is clearly pleased or upset by something in the text)\n' +
          (b.goal ? 'Goal: done   (only if the text clearly shows this happening: ' + bizClean(b.goal, 160) + ')\n' : '') +
          'No other lines.' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.2, max_tokens: 120 } as any,
      undefined,
      'background'
    );
    const raw = String((response && response.choices && response.choices[0] && response.choices[0].text) || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    let days = 0;
    const join: any[] = [], leave: string[] = [], money: any[] = [], mood: any[] = [];
    let goal = 0;
    for (const l of raw.split('\n').map((x) => x.replace(/^[\s*•-]+/, '').trim())) {
      let m: RegExpExecArray | null;
      if (b.goal && /^goal\s*:\s*(done|yes|reached|achieved|met|happened)\b/i.test(l)) { goal = 1; continue; }
      if ((m = /^time\s*:\s*(?:about\s+)?(\d+(?:[.,]\d+)?|an?|one|half(?:\s+an?)?)\s*(minute|hour|day|night|week|month)/i.exec(l))) {
        const nw = m[1].toLowerCase();
        const n = /^half/.test(nw) ? 0.5 : /^(a|an|one)$/.test(nw) ? 1 : parseFloat(nw.replace(',', '.')) || 0;
        const u = m[2].toLowerCase();
        days = n * (u === 'minute' ? 1 / 1440 : u === 'hour' ? 1 / 24 : u === 'night' ? 0.5 : u === 'week' ? 7 : u === 'month' ? 30 : 1);
      } else if ((m = /^join\s*:\s*([^|]+?)\s*(?:\|\s*(.+))?$/i.exec(l))) {
        const n = bizClean(m[1], 40);
        if (n && !/^(none|no one|nobody|-)$/i.test(n)) join.push({ n, d: bizClean(m[2], 80) });
      } else if ((m = /^leave\s*:\s*(.+)$/i.exec(l))) {
        const n = bizClean(m[1].split('|')[0], 40);
        if (n && !/^(none|no one|nobody|-)$/i.test(n)) leave.push(n);
      } else if ((m = /^mood\s*:\s*([^|]+?)\s*\|\s*(better|worse|up|down|happier|unhappier|pleased|upset)[^|]*(?:\|\s*(.+))?$/i.exec(l))) {
        const n = bizClean(m[1], 40);
        if (n && members.some((x) => x.toLowerCase().split(' ')[0] === n.toLowerCase().split(' ')[0])) mood.push({ n, v: /better|up|happier|pleased/i.test(m[2]) ? 1 : -1, why: bizClean(m[3], 60) });
      } else if ((m = /^money\s*:\s*([+-−]?)\s*(\d+)[^|]*(?:\|\s*(.+))?$/i.exec(l))) {
        const v = (m[1] === '-' || m[1] === '−' ? -1 : 1) * Math.min(200, parseInt(m[2], 10) || 0);
        if (v) money.push({ v, why: bizClean(m[3], 60) });
      }
    }
    days = Math.max(0, Math.min(60, Math.round(days * 1000) / 1000));
    if (days < 1 / 48) days = 0; // under half an hour: nothing to pay
    await markEnd();
    if (!days && !join.length && !leave.length && !money.length && !mood.length && !goal) return;
    const qu: any[] = (await api.v1.storyStorage.get('il-bizQ')) || [];
    qu.push({ id: 'k' + Date.now().toString(36), days, join: join.slice(0, 3), leave: leave.slice(0, 3), money: money.slice(0, 2), mood: mood.slice(0, 3), ...(goal ? { goal: 1 } : {}) });
    await api.v1.storyStorage.set('il-bizQ', qu.slice(-12));
    await pushCastData();
  } catch (e) {
    logError('reading the time that passed in the story', e);
  } finally {
    bizClockRunning = false;
  }
}


// 🏗 Your own facility for the business: from its name and your words, what it does – within the limits the map gives.
// raw = { id, name, desc, biz, kind, whos, limit: { cap, fee, rec, calm, train } } → { ok, fx, ic, why }
async function bizFac(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const lim = raw.limit || {};
    const L = { cap: Math.min(12, Number(lim.cap) || 8), fee: Math.min(40, Number(lim.fee) || 25), rec: Math.min(4, Number(lim.rec) || 3), train: Math.min(6, Number(lim.train) || 4) };
    const whos = bizClean(raw.whos || 'members', 30);
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game with a business to manage. You judge what a new facility does, fairly: most facilities do one or two things, and modestly. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          'The business: ' + bizClean(raw.biz, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + '. Its ' + whos + ' pay a small fee every day.\n' +
          'The new facility: ' + bizClean(raw.name, 40) + (raw.desc ? ' – ' + bizClean(raw.desc, 240) : '') + '\n\n' +
          'What does it do for the business? Give each effect a number; 0 when it does not do that. Only what really follows from the description – a small, simple thing does little, a big or special one more.\n' +
          'Room: <0 to ' + L.cap + '>   (places for more ' + whos + ')\n' +
          'Income: <0 to ' + L.fee + '>   (% more money from each of the ' + whos + ', because they get more or better)\n' +
          'Recruiting: <0 to ' + L.rec + '>   (it makes people want to join: it is seen, impressive, known)\n' +
          'Calm: <0 to 50>   (% less often the ' + whos + ' grow unhappy: rest, comfort, care)\n' +
          'Training: <0 to ' + L.train + '>   (it helps the protagonist practise their skill)\n' +
          'Icon: <one emoji>\n' +
          'Why: <one short sentence>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.3, max_tokens: 110 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const num = (k: string) => { const m = new RegExp('^\\s*' + k + '\\s*:\\s*[+]?(\\d+(?:\\.\\d+)?)', 'im').exec(raw0); return m ? parseFloat(m[1]) : 0; };
    const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, Math.round(v)));
    const fx: any = {};
    const cap = clamp(num('Room'), L.cap), fee = clamp(num('Income'), L.fee), rec = clamp(num('Recruiting'), L.rec), calm = clamp(num('Calm'), 50), train = clamp(num('Training'), L.train);
    if (cap) fx.cap = cap; if (fee) fx.fee = fee; if (rec) fx.rec = rec; if (train) fx.train = train;
    if (calm) fx.calm = Math.round((1 - calm / 100) * 100) / 100;
    const icm = /^\s*icon\s*:\s*(\S+)/im.exec(raw0);
    const ic = icm && /\p{Extended_Pictographic}/u.test(icm[1]) ? icm[1].slice(0, 4) : '';
    const why = bizClean((/^\s*why\s*:\s*(.+)$/im.exec(raw0) || [])[1], 120);
    await showMapAnswer(id, { ok: true, fx, ic, why });
  } catch (e: any) {
    logError('working out what the facility does', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}


// 🪪 A name the AI offers for someone new must be their own: the same name as a story character means that character;
// a different person who shares a first name with someone already there is left out.
const NAME_TITLE = /^(old|young|little|big|lady|lord|sir|dame|master|mistress|mother|father|brother|sister|granny|grandpa|grandma|uncle|aunt|mister|miss|mrs|mr|ms|dr|doctor|captain|elder)\s+/i;
const nameFirst = (n: string) => String(n || '').toLowerCase().replace(NAME_TITLE, '').trim().split(/\s+/)[0];
function nameClash(n: string, taken: Set<string>, story: string[]): boolean {
  const low = n.toLowerCase(), first = nameFirst(n);
  if (taken.has(low) || [...taken].some((t) => nameFirst(t) === first)) return true;
  const same = story.find((x) => nameFirst(x) === first);
  return !!same && same.toLowerCase() !== low;
}

// 👔 Someone to hire for the business. raw = { id, name, kind, role, does, staff: [names], members: [names], skip } → { ok, c: [{ n, about, skill, trait, why }] }
async function bizHire(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const hero = await protagonist();
    const known: string[] = [...(Array.isArray(raw.staff) ? raw.staff : []), ...(Array.isArray(raw.members) ? raw.members : []), ...(Array.isArray(raw.skip) ? raw.skip : [])].map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 40);
    let lore = '';
    try { lore = (await listLoreCharacters()).filter((e) => e.name && e.name !== hero).slice(0, 25).map((e) => e.name + ': ' + String(e.prose || e.text || '').replace(/\s+/g, ' ').slice(0, 120)).join('\n'); } catch (_) { /* no lorebook */ }
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1200) : '';
    const tail = (await storyLines()).join('\n').slice(-2000);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (lore ? 'Characters in the Lorebook:\n' + lore + '\n\n' : '') +
          (hero || 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + ', and wants to hire a ' + bizClean(raw.role, 30).toLowerCase() + ' (' + bizClean(raw.does, 80) + ').\n' +
          (known.length ? 'Not these (already there or already offered): ' + known.join(', ') + '.\n' : '') +
          'Name 3 people who could take the job: people from the story or the Lorebook who would fit first, then believable new people (each with a unique proper name, never a job as a name).\n' +
          'One line each:\n<name> | <who they are, a few words> | <skill: 1 fair, 2 good, 3 excellent> | <one trait: steady, loyal, lazy or ambitious> | <why they want the job, a few words>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.8, max_tokens: 200 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const out: any[] = [];
    const taken = new Set([...known, hero].map((x) => String(x || '').toLowerCase()).filter(Boolean));
    let storyNames: string[] = [];
    try { storyNames = (await listLoreCharacters()).map((e) => e.name).filter(Boolean); } catch (_) { /* no lorebook */ }
    for (const l of raw0.split('\n')) {
      const p = l.replace(/^[\s*•\d.)-]+/, '').split('|').map((x) => x.trim());
      if (p.length < 3) continue;
      const n = bizClean(p[0], 40);
      if (!n || /^(name|the )/i.test(n) || nameClash(n, taken, storyNames)) continue;
      taken.add(n.toLowerCase());
      const trait = (/(steady|loyal|lazy|ambitious)/i.exec(p[3] || '') || [])[1] || 'steady';
      out.push({ n, about: bizClean(p[1], 60), skill: Math.max(1, Math.min(3, parseInt(p[2], 10) || 2)), trait: trait.toLowerCase(), why: bizClean(p[4], 80) });
      if (out.length >= 3) break;
    }
    if (!out.length) { await showMapAnswer(id, { err: 'the AI named no one' }); return; }
    await showMapAnswer(id, { ok: true, c: out });
  } catch (e: any) {
    logError('looking for someone to hire', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}

// ⚡ Something happens at the business, grown out of the story: what, and 2–3 ways to answer it.
// raw = { id, name, kind, whos, members, staff, fac, mood, money } →
// { ok, title, what, choices: [{ label, kind: 'try'|'pay'|'gain'|'ignore', stat, d, gold, win: { gold, mood }, lose: { gold, mood } }] }
// ⭐ The story goal for the business's next level: something that should happen in the story, grown out of it – not a
// number to reach. raw = { id, name, kind, who, whos, lv, now, next, members, staff, skip } → { ok, t, why }
async function bizGoal(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = await protagonist();
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1500) : '';
    const tail = (await storyLines()).join('\n').slice(-2500);
    const list = (k: string, n: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => bizClean(x, 140)).filter(Boolean).slice(0, n);
    const q = '"""';
    const whos = bizClean(raw.whos || 'members', 30);
    const skip = list('skip', 6);
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game where the protagonist runs a business. You set one goal that grows out of the story. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (hero || 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + ' – now "' + bizClean(raw.now, 40) + '". ' +
          'To become "' + bizClean(raw.next, 40) + '" (level ' + (Number(raw.lv) || 2) + ' of 10) it needs one goal from the story.\n' +
          'Its ' + whos + ': ' + (list('members', 20).join(', ') || 'none yet') + '. Staff: ' + (list('staff', 6).join(', ') || 'none') + '.\n' +
          (skip.length ? 'Not one of these again: ' + skip.join('; ') + '.\n' : '') + '\n' +
          'Set ONE goal that grows out of the story now: something the protagonist can make happen in the story within a few days of story time, tied to the business and its people – win the trust of a certain person, settle a quarrel between two ' + whos + ', get a well-known visitor to praise the place, prepare something special for an event… Not a number to reach. Use people from the story where it fits; a new person gets a unique proper name. A bigger level asks for a bigger goal.\n' +
          'Answer with:\nGoal: <one short sentence, starting with a verb>\nWhy: <one short sentence: why it matters for the place>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 100 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const get = (k: string) => { const m = new RegExp('^\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(raw0); return m ? bizClean(m[1].replace(/\*+/g, ''), 140) : ''; };
    const t = get('goal');
    if (!t) { await showMapAnswer(id, { err: 'the AI gave no goal' }); return; }
    await showMapAnswer(id, { ok: true, t, why: get('why') });
  } catch (e: any) {
    logError('finding a goal for the business', e);
    await showMapAnswer(id, { err: e && e.message ? e.message : String(e) });
  }
}

// 🥊 The business's rival: one already in the story or the Lorebook, or a new one that fits the world.
// raw = { id, name, kind, whos, skip } → { ok, place, owner, about, from: 'story' | 'new' }
async function bizRival(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = await protagonist();
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1500) : '';
    const tail = (await storyLines()).join('\n').slice(-2000);
    let lore = '';
    try { lore = (await readLorebook()).slice(0, 30).map((e) => '- ' + e.name + ': ' + loreBody(e).slice(0, 110)).join('\n'); } catch (_) { /* no lorebook */ }
    const skip = (Array.isArray(raw.skip) ? raw.skip : []).map((x: any) => bizClean(x, 30)).filter(Boolean).slice(0, 40);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game where the protagonist runs a business. You pick its rival. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (lore ? 'The Lorebook:\n' + lore + '\n\n' : '') +
          (hero || 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + '.\n' +
          'Its rival is another place of the same kind in town, run by someone who wants to be the best. If the story or the Lorebook already has such a rival place or person, use them. If not, invent one that fits this world – the owner gets a unique proper name' + (skip.length ? ', not one of: ' + skip.join(', ') : '') + '.\n' +
          'Answer with:\nPlace: <the name of the rival place>\nOwner: <the owner\'s name>\nAbout: <one sentence: who the owner is and why they are rivals>\nFrom: story or new' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.85, max_tokens: 120 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const get = (k: string) => { const m = new RegExp('^\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(raw0); return m ? bizClean(m[1].replace(/\*+/g, ''), 160) : ''; };
    const place = get('place').slice(0, 40), owner = get('owner').slice(0, 30);
    if (!place || !owner) { await showMapAnswer(id, { err: 'the AI gave no rival' }); return; }
    await showMapAnswer(id, { ok: true, place, owner, about: get('about'), from: /story/i.test(get('from')) ? 'story' : 'new' });
  } catch (e: any) {
    logError('finding the business\'s rival', e);
    await showMapAnswer(id, { err: e && e.message ? e.message : String(e) });
  }
}

// 🔥 A comeback for a business in crisis: a plan in three steps, grown out of the story.
// raw = { id, name, kind, whos, why, members, staff } → { ok, title, what, steps: [{ n, stat }] }
async function bizComeback(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = await protagonist();
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1500) : '';
    const tail = (await storyLines()).join('\n').slice(-2000);
    const list = (k: string, n: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, n);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game where the protagonist runs a business. It is in trouble, and you give the protagonist a way to turn it around – hopeful, never hopeless. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (hero || 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + ', and it is in crisis: ' + bizClean(raw.why, 120) + '.\n' +
          'Its ' + bizClean(raw.whos || 'members', 30) + ': ' + (list('members', 20).join(', ') || 'none') + '. Staff: ' + (list('staff', 6).join(', ') || 'none') + '.\n\n' +
          'Give a plan to turn it around that grows out of the story: three steps the protagonist does, each with the stat it needs (Strength, Intelligence, Charisma or Dexterity). Use people from the story or the members where it fits.\n' +
          'Answer with:\nTitle: <a few words>\nWhat: <one sentence: the plan>\nStep: <what the protagonist does, a few words> | <stat>\nStep: <…> | <stat>\nStep: <…> | <stat>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.85, max_tokens: 160 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const get = (k: string) => { const m = new RegExp('^\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(raw0); return m ? bizClean(m[1].replace(/\*+/g, ''), 160) : ''; };
    const steps: any[] = [];
    for (const l of raw0.split('\n')) {
      const m = /^\s*\**step\**\s*:\s*(.+)$/i.exec(l);
      if (!m) continue;
      const [n, st] = m[1].split('|').map((x) => x.trim());
      const stat = (/str/i.test(st || '') ? 'str' : /int/i.test(st || '') ? 'int' : /dex/i.test(st || '') ? 'dex' : 'cha');
      if (n) steps.push({ n: bizClean(n.replace(/\*+/g, ''), 90), stat });
    }
    if (steps.length < 2) { await showMapAnswer(id, { err: 'the AI gave no plan' }); return; }
    await showMapAnswer(id, { ok: true, title: get('title').slice(0, 60), what: get('what'), steps: steps.slice(0, 3) });
  } catch (e: any) {
    logError('planning the business\'s comeback', e);
    await showMapAnswer(id, { err: e && e.message ? e.message : String(e) });
  }
}

// 🗺 An event the player plays on the map, grown out of the story: visitors to show around (they may join), trouble to
// drive off (a quest of enemies), or someone who needs the protagonist (a talk or delivery errand).
// raw = { id, name, kind, who, whos, members, lv, rival, skip } →
// { ok, title, what, kind: 'visitors' | 'trouble' | 'errand', people: [{ n, d, diff, tier }], enemy, count, str, act, who, item }
async function bizQuest(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = await protagonist();
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1500) : '';
    const tail = (await storyLines()).join('\n').slice(-2200);
    const list = (k: string, n: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, n);
    const q = '"""';
    const whos = bizClean(raw.whos || 'members', 30), who = bizClean(raw.who || 'member', 30);
    const skip = list('skip', 40);
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game where the protagonist runs a business. You make something happen that the player plays out on the map. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (hero || 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + ' (level ' + (Number(raw.lv) || 1) + ' of 10). Its ' + whos + ': ' + (list('members', 20).join(', ') || 'none yet') + '.\n' +
          (raw.rival ? 'The rival: ' + bizClean(raw.rival, 160) + '.\n' : '') +
          '\nMake ONE thing happen that grows out of the story, of one of these kinds:\n' +
          '- visitors: 2 or 3 people who are not ' + whos + ' come to see the place (an open day, a promotion, word of mouth…); the protagonist shows them around to win them over\n' +
          '- trouble: a few troublemakers to drive off (rowdies, thugs, a rival\'s goons…)\n' +
          '- errand: someone the protagonist should go and talk to, or bring something to, for the good of the place\n' +
          'New people get unique proper names' + (skip.length ? ', not one of: ' + skip.join(', ') : '') + '.\n' +
          'Answer with:\nTitle: <a few words>\nWhat: <one sentence>\nKind: visitors, trouble or errand\n' +
          'Then for visitors, 2 or 3 lines: Visitor: <name> | <who they are, a few words> | <easy, medium or hard to win over>\n' +
          'or for trouble: Enemy: <what they are, one or two words> | <how many, 1 to 4> | <how tough, 1 to 5>\n' +
          'or for an errand: Errand: <talk or deliver> | <the person\'s name> | <the thing to bring, for deliver>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 200 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const line = (k: string) => { const m = new RegExp('^\\s*\\**' + k + '\\**\\s*:\\s*(.+)$', 'im').exec(raw0); return m ? m[1].replace(/\*+/g, '') : ''; };
    const get = (k: string) => bizClean(line(k), 200);
    const cut = (k: string) => line(k).split('|').map((x) => bizClean(x, 60));
    const kind = /visit/i.test(get('kind')) ? 'visitors' : /trouble/i.test(get('kind')) ? 'trouble' : /errand/i.test(get('kind')) ? 'errand' : '';
    const out: any = { ok: true, title: get('title').slice(0, 60), what: get('what'), kind };
    const lines = raw0.split('\n');
    if (kind === 'visitors') {
      out.people = [];
      for (const l of lines) { const m = /^\s*\**visitor\**\s*:\s*(.+)$/i.exec(l); if (!m) continue; const p = m[1].split('|').map((x) => bizClean(x.replace(/\*+/g, ''), 60)); if (p[0]) out.people.push({ n: p[0].slice(0, 30), d: p[1] || '', diff: /hard/i.test(p[2] || '') ? 3 : /easy/i.test(p[2] || '') ? 1 : 2 }); }
      out.people = out.people.slice(0, 3);
      if (!out.people.length) { await showMapAnswer(id, { err: 'the AI gave no visitors' }); return; }
    } else if (kind === 'trouble') {
      const p = cut('enemy');
      out.enemy = (p[0] || 'rowdy').replace(/s$/i, '').slice(0, 30); out.count = Math.max(1, Math.min(4, parseInt(p[1] || '2', 10) || 2)); out.str = Math.max(1, Math.min(5, parseInt(p[2] || '2', 10) || 2));
    } else if (kind === 'errand') {
      const p = cut('errand');
      out.act = /deliver|bring/i.test(p[0] || '') ? 'deliver' : 'talk'; out.who = (p[1] || '').slice(0, 30); out.item = (p[2] || '').slice(0, 40);
      if (!out.who) { await showMapAnswer(id, { err: 'the AI gave no one to go to' }); return; }
    } else { await showMapAnswer(id, { err: 'the AI gave no kind' }); return; }
    await showMapAnswer(id, out);
  } catch (e: any) {
    logError('making a map event for the business', e);
    await showMapAnswer(id, { err: e && e.message ? e.message : String(e) });
  }
}

async function bizEvent(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off' }); return; }
  try {
    const hero = await protagonist();
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1500) : '';
    const tail = (await storyLines()).join('\n').slice(-2000);
    const list = (k: string, n: number) => (Array.isArray(raw[k]) ? raw[k] : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, n);
    const q = '"""';
    const whos = bizClean(raw.whos || 'members', 30);
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game where the protagonist runs a business. You invent one event for it that grows out of the story, with ways to answer it. Losing can make a better story. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') + 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (hero || 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + '.\n' +
          'Its ' + whos + ': ' + (list('members', 20).join(', ') || 'none yet') + '. Staff: ' + (list('staff', 6).join(', ') || 'none') + '. It has: ' + (list('fac', 10).join(', ') || 'nothing special') + '.\n' +
          'Mood of the ' + whos + ': ' + bizClean(raw.mood, 20) + '. Money: ' + (Number(raw.money) || 0) + ' gold.\n' +
          (raw.rival ? 'The rival: ' + bizClean(raw.rival, 160) + (raw.rivalHard ? ' – the rivalry is fierce now: make this event come from the rival, with more at stake.' : ' – now and then the event comes from them.') + '\n' : '') + '\n' +
          'Invent ONE event at the business that fits the story now – a rival, a visitor, an offer, trouble with a ' + bizClean(raw.who || 'member', 20) + ', an accident, a festival, a thief… Use people from the story or the members where it fits; a new person gets a unique proper name.\n' +
          'Then 2 or 3 ways to answer it. Each is one of:\n' +
          '- try: the protagonist attempts something with a stat (Strength, Intelligence, Charisma or Dexterity), difficulty 1 easy to 3 hard\n' +
          '- pay: spend gold to settle it\n' +
          '- gain: take money that comes with a downside for the ' + whos + '\' mood\n' +
          '- ignore: do nothing (it costs a little)\n' +
          'Answer with:\n' +
          'Title: <a few words>\n' +
          'What: <one or two sentences, what happens>\n' +
          'Choice: <what the protagonist does, a few words> | try | <stat> | <difficulty> | <gold if it works, -150 to 150> | <mood if it works, -20 to 20> | <gold if it fails> | <mood if it fails>\n' +
          'Choice: <…> | pay | <gold it costs, 10 to 150> | 0 | 0 | <mood after, -20 to 20> | 0 | 0\n' +
          'Choice: <…> | gain | <gold gained, 10 to 150> | 0 | 0 | <mood after, -20 to 0> | 0 | 0\n' +
          'Choice: <…> | ignore | 0 | 0 | 0 | <mood after, -15 to 0> | 0 | 0\n' +
          '(use 2 or 3 Choice lines, of the kinds that fit)' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.9, max_tokens: 300 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const get = (k: string) => { const m = new RegExp('^\\s*' + k + '\\s*:\\s*(.+)$', 'im').exec(raw0); return m ? m[1].trim() : ''; };
    const num = (x: any, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(parseFloat(String(x || '0').replace(/[^\d.-]/g, '')) || 0)));
    const choices: any[] = [];
    for (const l of raw0.split('\n')) {
      const m = /^\s*choice\s*:\s*(.+)$/i.exec(l);
      if (!m) continue;
      const p = m[1].split('|').map((x) => x.trim());
      const kind = (p[1] || '').toLowerCase().replace(/[^a-z]/g, '');
      if (!['try', 'pay', 'gain', 'ignore'].includes(kind) || !p[0]) continue;
      const c: any = { label: bizClean(p[0], 70), kind };
      if (kind === 'try') {
        const st = (/(strength|intelligence|charisma|dexterity)/i.exec(p[2] || '') || [])[1] || 'Charisma';
        c.stat = st.charAt(0).toUpperCase() + st.slice(1).toLowerCase();
        c.d = num(p[3], 1, 3) || 2;
        c.win = { gold: num(p[4], -150, 150), mood: num(p[5], -20, 20) };
        c.lose = { gold: num(p[6], -150, 150), mood: num(p[7], -20, 20) };
      } else if (kind === 'pay') { c.gold = num(p[2], 10, 150); c.win = { gold: -c.gold, mood: num(p[5], -20, 20) }; }
      else if (kind === 'gain') { c.gold = num(p[2], 10, 150); c.win = { gold: c.gold, mood: Math.min(0, num(p[5], -20, 0)) }; }
      else c.win = { gold: 0, mood: Math.min(0, num(p[5], -15, 0)) || -5 };
      choices.push(c);
      if (choices.length >= 3) break;
    }
    const title = bizClean(get('Title'), 60), what = bizClean(get('What'), 300);
    if (!title || !what || choices.length < 2) { await showMapAnswer(id, { err: 'the AI gave no usable event' }); return; }
    await showMapAnswer(id, { ok: true, title, what, choices });
  } catch (e: any) {
    logError('making a business event', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}

async function bizIdea(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const kinds: string[] = (Array.isArray(raw.kinds) ? raw.kinds : []).map((x: any) => String(x).replace(/[^\w]/g, '').slice(0, 12)).filter(Boolean).slice(0, 10);
    const hero = await protagonist();
    let who = '';
    try { const e = hero ? findLore(await listLoreCharacters(), hero) : null; if (e) who = String(e.prose || e.text || '').slice(0, 1200); } catch (_) { /* no lorebook */ }
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1500) : '';
    const tail = (await storyLines()).join('\n').slice(-2500);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You read a story and answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (who ? 'The protagonist' + (hero ? ', ' + hero : '') + ':\n' + q + '\n' + who + '\n' + q + '\n\n' : '') +
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') +
          'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          'The protagonist runs (or is about to run) a business. Name it from the story if it has one; otherwise make up a fitting one for this character and world.\n' +
          'Answer with these lines:\n' +
          'Name: <the business\'s name>\n' +
          'Kind: <one of: ' + kinds.join(', ') + '>\n' +
          'Called: <what one member is called, e.g. student> | <many, e.g. students>\n' +
          'Members: <names the story already gives as its members, separated by commas – or none>\n' +
          'Why: <one short sentence>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.5, max_tokens: 140 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const get = (k: string) => { const m = new RegExp('^\\s*' + k + '\\s*:\\s*(.+)$', 'im').exec(raw0); return m ? m[1].trim() : ''; };
    const name = bizClean(get('Name'), 40);
    if (!name) { await showMapAnswer(id, { err: 'the AI gave no name' }); return; }
    let kind = get('Kind').toLowerCase().replace(/[^a-z]/g, '');
    const kindName = kinds.includes(kind) ? '' : bizClean(get('Kind'), 20);
    if (!kinds.includes(kind)) kind = 'other';
    const called = get('Called').split('|').map((x) => bizClean(x, 24).toLowerCase());
    const members = get('Members').split(',').map((x) => bizClean(x, 40)).filter((x) => x && !/^(none|no one|nobody|-)$/i.test(x) && x !== hero).slice(0, 6).map((n) => ({ n, d: '' }));
    await showMapAnswer(id, { ok: true, name, kind, kindName, who: called[0] || '', whos: called[1] || '', members, why: bizClean(get('Why'), 140) });
  } catch (e: any) {
    logError('reading the story for a business', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}

// ✨ People in the story who could join. raw = { id, name, kind, who, members, skip } → { ok, c: [{ n, about, d, stat, why }] }
async function bizFind(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const hero = await protagonist();
    const members: string[] = (Array.isArray(raw.members) ? raw.members : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 30);
    const skip: string[] = (Array.isArray(raw.skip) ? raw.skip : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 12);
    let lore = '';
    try { lore = (await listLoreCharacters()).filter((e) => e.name && e.name !== hero).slice(0, 25).map((e) => e.name + ': ' + String(e.prose || e.text || '').replace(/\s+/g, ' ').slice(0, 140)).join('\n'); } catch (_) { /* no lorebook */ }
    const pts = await sumPoints();
    const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1200) : '';
    const tail = (await storyLines()).join('\n').slice(-2500);
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You are the game master of a story game. You answer in the exact format asked, nothing else.' },
        { role: 'user', content:
          (sum ? 'The story so far, in short:\n' + q + '\n' + sum + '\n' + q + '\n\n' : '') +
          'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' +
          (lore ? 'Characters in the Lorebook:\n' + lore + '\n\n' : '') +
          (hero ? hero : 'The protagonist') + ' runs ' + bizClean(raw.name, 40) + ', a ' + bizClean(raw.kind, 30).toLowerCase() + ', and is looking for a new ' + bizClean(raw.who, 30) + '.\n' +
          (members.length ? 'Already in it: ' + members.join(', ') + '.\n' : '') + (skip.length ? 'Not these: ' + skip.join(', ') + '.\n' : '') +
          'Name 3 people who could join: first people from the story or the Lorebook who would fit, then, if needed, new people who would believably be around (give each new person a unique proper name, never a job as a name).\n' +
          'One line each:\n<name> | <who they are, a few words> | <how hard to win over: 1 easy, 2 medium, 3 hard> | <the best way: Strength, Intelligence, Charisma or Dexterity> | <why they might join, a few words>' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.8, max_tokens: 200 } as any,
      undefined,
      'background'
    );
    const raw0 = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const out: any[] = [];
    const taken = new Set([...members, ...skip, hero].map((x) => String(x || '').toLowerCase()).filter(Boolean));
    let storyNames: string[] = [];
    try { storyNames = (await listLoreCharacters()).map((e) => e.name).filter(Boolean); } catch (_) { /* no lorebook */ }
    for (const l of raw0.split('\n')) {
      const p = l.replace(/^[\s*•\d.)-]+/, '').split('|').map((x) => x.trim());
      if (p.length < 3) continue;
      const n = bizClean(p[0], 40);
      if (!n || /^(name|the )/i.test(n) || nameClash(n, taken, storyNames)) continue;
      taken.add(n.toLowerCase());
      const stat = (/(strength|intelligence|charisma|dexterity)/i.exec(p[3] || '') || [])[1] || 'Charisma';
      out.push({ n, about: bizClean(p[1], 60), d: Math.max(1, Math.min(3, parseInt(p[2], 10) || 2)), stat: stat.charAt(0).toUpperCase() + stat.slice(1).toLowerCase(), why: bizClean(p[4], 80) });
      if (out.length >= 3) break;
    }
    if (!out.length) { await showMapAnswer(id, { err: 'the AI named no one' }); return; }
    await showMapAnswer(id, { ok: true, c: out });
  } catch (e: any) {
    logError('looking for people to recruit', e);
    await showMapAnswer(id, { err: (e && e.message ? e.message : String(e)).slice(0, 120) });
  }
}

// ---------------------------------------------------------------
// 🤝 Bonds (the Living Map 3D game window): what grows between the protagonist and the people of the street. The game keeps
// the facts and asks here, through the Godot bridge, what only the story can say: how a talk went, what a man keeps to
// himself, whether he says yes. raw = { id, what, … } – see tools/dev/bonds.md. Two Lorebook entries per person, in a
// category of their own: "<Name> – secret" (switched OFF, so the story does not read it) and "<Name> – bond" (ON).
// ---------------------------------------------------------------
const BOND_CAT = 'Bonds';
const BOND_LIMIT = 62000;      // the bridge waits 75 s for an answer
const BOND_NO_AI = 'no AI tokens left just now';
const BOND_SECRET_RE = /^\s*Bond secret of\b/i;               // the first words of our entries – nothing without them is ever changed
const BOND_BOND_RE = /^\s*World\s*:\s*the bond between\b/i;   // ("World:" and all on ONE line keeps it out of the pictures: the Story Illustrator would take it for a character otherwise)
const BOND_KNOWN_RE = /^\s*World\s*:\s*what .{1,60} is known for\b/i; // ("<Her name> – known for": what the street says of the protagonist)
let bondIds: string[] | null = null;   // … or without having been made here (the player may have rewritten the first line)
const isBondEntry = (e: any): boolean => {
  const n = String((e && e.displayName) || '').trim(), t = String((e && e.text) || ''), made = !!bondIds && bondIds.includes(String(e && e.id));
  return (/ – secret$/i.test(n) && (made || BOND_SECRET_RE.test(t))) || (/ – bond$/i.test(n) && (made || BOND_BOND_RE.test(t))) || (/ – known for$/i.test(n) && (made || BOND_KNOWN_RE.test(t)));
};
async function bondIdsRead() { if (!bondIds) { const v: any = await api.v1.storyStorage.getOrDefault('lw-bondIds', null); if (!bondIds) bondIds = Array.isArray(v) ? v.map(String) : []; } }
const bondText = (t: any, n: number) => bondCut(String(t || '').replace(/[*_`#]+/g, '').replace(/[“”„«»「」『』]/g, ' ').replace(/[\[\]{}<>"|]/g, ' ').replace(/\s+/g, ' ').trim(), n);
// Not longer than n characters: whole sentences if that keeps most of it, else whole words.
function bondCut(t: string, n: number): string {
  if (t.length <= n) return t;
  const s = t.slice(0, n);
  const end = Math.max(...['. ', '! ', '? ', '… '].map((x) => s.lastIndexOf(x)), /[.!?…。]$/.test(s) ? n - 1 : -1, s.lastIndexOf('。'));
  return end > n * 0.5 ? s.slice(0, end + 1) : s.replace(/\s+\S*$/, '');
}
const bondWords = (t: string, n: number) => { const w = t.split(' '); return w.length <= n ? t : w.slice(0, n).join(' ').replace(/[,;:–-]+$/, '') + '…'; };
const bondNone = (t: string) => !t || /^\W*(none|nothing|no one|nobody|n\/?a|unknown|not shown|nada|nenhum[a]?|ninguna?)\b\W*/i.test(t) || !/[\p{L}\p{N}]/u.test(t);

// "Label: value" lines, however they are dressed up: bold, bullets, JSON, two on one line.
function bondLine(raw: string, label: string): string {
  const all = 'trust|heart|why|like|dislike|grave|turned|shown|answer|taste|note';
  const t = raw.replace(new RegExp('[|;,]\\s*(?=["*_]*(?:' + all + ')["*_]*\\s*[:=：])', 'gi'), '\n');
  for (const l of t.split('\n')) {
    const m = new RegExp('^[^\\p{L}\\p{N}]*(?:' + label + ')\\b["*_`\\s]*(?:\\([^)]*\\)\\s*)?(?:[:=：]|\\s[–—-]\\s|(?=[+−-]?\\d))\\s*(.*)$', 'iu').exec(l);
    if (m) return m[1].replace(/^["'*_`\s]+|["'*_`,}\s]+$/g, '').trim();
  }
  return '';
}
function bondNum(t: string): number { // -2 … 2, or NaN
  const w = /^\W*(?:zero|none|unchanged|no change|same|nothing)\b/i.test(t) ? 0 : NaN;
  const m = /([+−–-]?)\s*(\d+)/.exec(t) || /(minus|plus)?\s*\b(one|two)\b/i.exec(t);
  if (!m) return w;
  const v = /one/i.test(m[2]) ? 1 : /two/i.test(m[2]) ? 2 : parseInt(m[2], 10);
  if (v > 2) return NaN; // (some other scale: it is asked again)
  return v && /^([−–-]|minus)$/i.test(m[1] || '') ? -v : v;
}
const bondYes = (t: string): boolean | null => (/^\W*(?:he (?:says|would say) )?(?:yes|true|sim|s[íi]|oui|ja|はい)(?![\p{L}])/iu.test(t) ? true : /^\W*(?:he (?:says|would say) )?(?:no|not|false|n[ãa]o|non|nein|いいえ)(?![\p{L}])/iu.test(t) ? false : null);

// The secret entry, read line by line and forgiving: the player may have rewritten it.
type BondSecret = { head: string; likes: string; dislikes: string; steps: string[]; notes: string };
function bondParse(text: string): BondSecret {
  const out: BondSecret = { head: '', likes: '', dislikes: '', steps: [], notes: '' };
  const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };
  let at = 'head';
  for (const line of String(text || '').replace(/\r/g, '').split('\n')) {
    const l = line.replace(/^[\s*_•#>`"-]+/, '');
    let m: RegExpExecArray | null, rest = line.trim();
    if ((m = /^(?:he\s+)?(?:dis-?likes?|does\s?n.?t like|does not like)\b[*_"\s]*[:：–-]\s*(.*)$/i.exec(l))) { at = 'dislikes'; rest = m[1]; }
    else if ((m = /^(?:he\s+)?likes?\b[*_"\s]*[:：–-]\s*(.*)$/i.exec(l))) { at = 'likes'; rest = m[1]; }
    else if ((m = /^(?:step|part|stage|passo|etapa)\s*[#(]?\s*([1-4]|one|two|three|four)\b[)*_"\s]*[:：.)–—-]*\s*(.*)$/i.exec(l)) || (m = /^([1-4])\s*[.):]\s+(.*)$/.exec(l))) { at = 'step' + (NUM[m[1].toLowerCase()] || Number(m[1])); rest = m[2]; }
    else if ((m = /^notes?\b[*_"\s]*[:：]\s*(.*)$/i.exec(l))) { at = 'notes'; rest = m[1]; }
    if (at === 'head' || at === 'notes') { (out as any)[at] += (out as any)[at] ? '\n' + rest : rest; continue; }
    if (rest === line.trim()) rest = l; // (a line that goes on, maybe with a bullet)
    rest = rest.replace(/[*_]+/g, '').trim();
    if (!rest) continue;
    if (at === 'likes' || at === 'dislikes') out[at] += (out[at] ? ', ' : '') + rest;
    else { const k = Number(at.slice(4)) - 1; out.steps[k] = (out.steps[k] ? out.steps[k] + ' ' : '') + rest; }
  }
  for (let k = 0; k < 4; k++) out.steps[k] = bondText(out.steps[k], 400);
  out.head = out.head.trim(); out.notes = out.notes.trim();
  return out;
}
const bondList = (t: string, n = 6) => String(t || '').split(/[,;、]|\s\/\s/).map((x) => bondText(x, 50).replace(/^(?:and|e|y)\s+|[.\s]+$/gi, '')).filter((x) => !bondNone(x)).slice(0, n);
const bondHead = (name: string) => 'Bond secret of ' + name + ' – made by Living World for the game window. Keep this entry switched OFF: the story must not read it ahead of time. ' +
  'You can rewrite everything below; only leave the words Likes, Dislikes and Step 1 to Step 4 at the start of their lines. Remarks of your own go under Notes.';
const bondWrite = (s: BondSecret) => [s.head, 'Likes: ' + s.likes, 'Dislikes: ' + s.dislikes, ...[0, 1, 2, 3].map((k) => 'Step ' + (k + 1) + ': ' + (s.steps[k] || '')), s.notes ? 'Notes: ' + s.notes : ''].filter(Boolean).join('\n');
const bondCount = (s: BondSecret) => s.steps.filter(Boolean).length;

async function bondEntry(name: string, kind: 'secret' | 'bond' | 'known for'): Promise<any> {
  const want = (name + ' – ' + kind).toLowerCase();
  const all: any[] = (await api.v1.lorebook.entries()) || [];
  return all.find((e) => isBondEntry(e) && String(e.displayName || '').trim().toLowerCase() === want) || null;
}
async function bondSecretOf(name: string): Promise<BondSecret | null> {
  try { const e = await bondEntry(name, 'secret'); return e ? bondParse(e.text) : null; } catch (_) { return null; }
}
let bondPerm: Promise<any> | null = null; // (the player may be in the game window and not see the question: it is put once, whoever waits for it)
async function bondAllowed(): Promise<boolean> {
  if (!bondPerm) bondPerm = api.v1.permissions.request('lorebookEdit', 'Living World keeps what grows between the protagonist and the people of the street in the Lorebook (category "' + BOND_CAT + '").');
  try { return !!(await bondPerm); } finally { bondPerm = null; }
}
let bondLast: Promise<any> = Promise.resolve(); // looking for an entry and making it: one after another, or two that waited for the permission make it twice
function bondOne<T>(f: () => Promise<T>): Promise<T> { const p = bondLast.then(f, f); bondLast = p.catch(() => null); return p; }
async function bondCreate(name: string, kind: 'secret' | 'bond' | 'known for', text: string, keys: string[]) {
  const entry: any = { id: newEntryId(), displayName: name + ' – ' + kind, text, keys, enabled: kind !== 'secret' };
  const cat = await categoryIdByName(BOND_CAT);
  if (cat) entry.category = cat;
  const made: any = await api.v1.lorebook.createEntry(entry);
  bondIds = [...(bondIds || []), typeof made === 'string' && made ? made : entry.id];
  await api.v1.storyStorage.set('lw-bondIds', bondIds);
}

// Where the talk began (text before it), and whether NovelAI is writing right now.
const BOND_MARK = 'lw-bondMark';
let bondMarks = 0, storyGenAt = 0;
const bondTail = (t: string) => normalizeWithMap(t).out.slice(-300);
const bondStory = async () => (await storyLines()).join('\n').slice(-60000); // (a talk is never longer; the whole of a long story, letter by letter, twice a second, is too much)

// One AI call, inside the time the bridge waits: after the picture, the business clock and a turn that is being told, and when there is allowance for it.
async function bondAsk(system: string, user: string, max: number, temperature: number, until: number, reserve = 0): Promise<string> {
  await waitMs(300);
  while ((picBusy && Date.now() - picBusy < 90000 || bizClockRunning || (lwTelling && Date.now() - lwTelling < 60000)) && Date.now() < until - 22000) await waitMs(400);
  for (;;) {
    const left = await allowedOutput();
    if (left === null || left >= max + reserve) break;
    if (Date.now() > until - 15000) { if (left >= max) break; throw new Error(BOND_NO_AI); }
    await waitMs(1500);
  }
  const response = await glmGenerate([{ role: 'system', content: system }, { role: 'user', content: user + '\n/nothink' }] as any, // (never with hidden thinking: it would eat the few tokens)
    { model: String(await setting('il-glmModel')), temperature, max_tokens: max } as any, undefined, 'background');
  return String((response && response.choices && response.choices[0] && response.choices[0].text) || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').trim();
}
const BOND_AGAIN = '\n\nYour last answer could not be read. Answer again, with nothing but the lines asked for, each beginning with its English label and a colon.';
const BOND_LANG = 'in the language the story is written in';

type BondReq = { id: string; what: string; name: string; role: string; bond: string; kind: string; facts: string; hero: string; until: number; raw: any };

// What the Lorebook says of him, short.
async function bondPerson(name: string, n: number): Promise<string> {
  try {
    const e = findLore(await listLoreCharacters(), name);
    if (!e) return '';
    const p = /^\s*personality\s*:\s*(.+)$/im.exec(e.text);
    return bondText(p ? p[1] : e.text.replace(/^\s*character\s*:[^\n]*\n?/i, ''), n);
  } catch (_) { return ''; }
}
const bondWho = (r: BondReq, about: string) => r.name + ', a grown man' + (r.role ? ', ' + r.role : '') + (about ? '. ' + about.replace(/[.\s]+$/, '') : '') + '.';

// ⚖️ How a scene went for him.
const BOND_KIND: Record<string, string> = {
  talk: 'a talk between the two', work: 'she served him, or dealt with him, at her work', date: 'the two went out together', gift: 'she gave him something',
  'turn-trust': 'a talk in which he might let her closer than before', 'turn-heart': 'a moment in which what is between them might become more than it was',
  confess: 'one of them tells the other what he or she feels', breakup: 'they speak about ending what they had together',
};
const BOND_TURNED: Record<string, string> = {
  'turn-trust': 'yes if by the end he has really let her closer: he opened himself a little and she met it with care. no if it was cut short, brushed aside, met with hurt, or simply never came up',
  'turn-heart': 'yes if by the end the text itself shows more between them than before, and neither turned it away. no if it was turned away, passed over, or never came up',
  confess: 'yes only if by the end BOTH have said or plainly shown that they want to be together. no if one refused, asked for time, or left it unanswered',
};
const BOND_JUDGE_SYSTEM = 'You read a scene of a story and keep track of how two adults stand with each other. You are fair and sober: you go only by what the text shows, never by what might be hoped for, and most scenes change little. You answer in the exact format asked, nothing else.';
function bondJudgePrompt(r: BondReq, piece: string, about: string, step: string, s: BondSecret | null, sure: boolean): string {
  const her = r.hero || 'the protagonist', he = r.name, q = '"""';
  const likes = s ? bondList(s.likes) : [], dislikes = s ? bondList(s.dislikes) : [];
  return 'The two: ' + her + ', a woman, the protagonist of the story ("you", "I" or "she" in the text); and ' + bondWho(r, about) + '\n' +
    'How they stood before this scene: ' + (r.bond || 'they hardly know each other') + '.\n' +
    'What kind of scene it was: ' + (BOND_KIND[r.kind] || BOND_KIND.talk) + '.\n' +
    (r.facts ? 'Facts: ' + r.facts + '\n' : '') +
    (step ? 'Something about himself that he might let her see in this scene: ' + step + '\n' : '') +
    (likes.length || dislikes.length ? 'His tastes, which she does not know from here: ' + (likes.length ? 'he likes ' + likes.join(', ') : '') + (likes.length && dislikes.length ? '; ' : '') + (dislikes.length ? 'he dislikes ' + dislikes.join(', ') : '') + '.\n' : '') +
    '\n' + (sure ? 'The scene:' : 'The end of the story (judge only the last scene between the two):') + '\n' + q + '\n' + piece + '\n' + q + '\n\n' +
    'How did this scene change how ' + he + ' feels about ' + her + '? Judge HIS side, from what is said and done in it.\n' +
    'Trust, how far he relies on her and lets her in:\n' +
    '0 = pleasant or ordinary: small talk, politeness, business, or little passed between them. This is the usual answer.\n' +
    '+1 = she gave him a reason in this very scene: she truly listened, helped, kept her word, was honest, shared something of her own, made him laugh when he needed it; or he told her what he does not tell just anyone, and she took it well.\n' +
    '-1 = she gave him a reason to step back: she was cold, careless with him, broke her word, pried, mocked him.\n' +
    '+2 or -2 = rare, a scene he will not forget: she stood by him at a cost to herself; or she betrayed or humiliated him.\n' +
    'Heart, whether he is drawn to her as a man to a woman:\n' +
    '0 = whenever the text shows no such thing. Kindness, thanks, a warm or deep talk and worry for each other are trust, not heart.\n' +
    '+1 = the text itself shows it: a look, a touch, a word or a silence that is clearly meant that way, and it was not unwelcome.\n' +
    '-1 = he was turned away, or something cooled what he felt. +2 or -2 = rare: a declaration, a first kiss, a heart broken.\n' +
    'If he is not in the scene or hardly speaks, both are 0. A long scene is not a better one.\n\n' +
    'Answer with these lines:\n' +
    'Trust: <-2, -1, 0, +1 or +2>\n' +
    'Heart: <-2, -1, 0, +1 or +2>\n' +
    'Why: <what decided it, a plain fact from the scene, at most 12 words, ' + BOND_LANG + '>\n' +
    'Like: <a thing, place or pastime that the scene shows he enjoys, 1 to 4 words' + (likes.length ? ' – in the words above if it is one of his tastes' : '') + '; otherwise none>\n' +
    'Dislike: <the same for one he cannot stand; otherwise none>\n' +
    'Grave: <yes only if she did him a wrong that could end a friendship or a love: betrayal, cruelty, violence; otherwise no>' +
    (BOND_TURNED[r.kind] ? '\nTurned: <' + BOND_TURNED[r.kind] + '>' : '') +
    (step ? '\nShown: <yes if what he might let her see came out in the text, at least its core, by his words or before her eyes; no if it did not, or was only hinted at>' : '');
}
async function bondJudge(r: BondReq) {
  const nothing: any = { ok: true, trust: 0, heart: 0, why: '', little: true }; // (little: there was no scene to judge)
  const mark: any = await api.v1.storyStorage.getOrDefault(BOND_MARK, null), marks = bondMarks;
  let full = '', piece = '', from = -1, seen = '', still = Date.now();
  const cut = async () => {
    full = await bondStory();
    let end = full.length;
    if (r.raw.end) { const p = tailPos(full, String(r.raw.end)); if (p >= 0) end = p; } // (the next talk has begun already)
    else if (marks !== bondMarks) { const m: any = await api.v1.storyStorage.getOrDefault(BOND_MARK, null); const p = m && m.t ? tailPos(full, String(m.t)) : -1; if (p >= 0) end = p; }
    from = mark ? tailPos(full, String(mark.t || '')) : -1;
    piece = (from >= 0 ? full.slice(Math.min(from, end), end) : full.slice(Math.max(0, end - 1500), end)).trim();
    full = full.slice(0, end);
  };
  const t0 = Date.now();
  for (;;) { // the last words may still be on their way
    await cut();
    if (piece !== seen) { seen = piece; still = Date.now(); }
    const calm = Date.now() - still, writing = storyGenAt > 0 && Date.now() - storyGenAt < 45000;
    if (!writing && calm >= (piece.length < 80 ? 7000 : 2200)) break;
    if (Date.now() - t0 > 30000) break;
    await waitMs(600);
  }
  if (piece.length < 80) { await bondAnswer(r.id, nothing); return; }
  const step = bondText(r.raw.step, 400), s = await bondSecretOf(r.name);
  if (piece.length > 5000) piece = piece.slice(-5000).replace(/^\S*\s/, '');
  const ask = bondJudgePrompt(r, piece, await bondPerson(r.name, 320), step, s, from >= 0);
  for (let k = 0; k < 2; k++) {
    const raw = await bondAsk(BOND_JUDGE_SYSTEM, ask + (k ? BOND_AGAIN : ''), 110, k ? 0.1 : 0.25, r.until);
    const trust = bondNum(bondLine(raw, 'trust')), heart0 = bondNum(bondLine(raw, 'heart|romance'));
    const turned = BOND_TURNED[r.kind] ? bondYes(bondLine(raw, 'turned')) : null;
    if (isNaN(trust) || (BOND_TURNED[r.kind] && turned === null && k === 0)) continue;
    const heart = isNaN(heart0) ? 0 : heart0;
    const word = (l: string) => { const v = bondText(bondLine(raw, l), 50).replace(/[.\s]+$/, ''); return bondNone(v) ? '' : v.split(' ').slice(0, 6).join(' '); };
    const out: any = { ok: true, trust, heart, why: bondWords(bondText(bondLine(raw, 'why|reason'), 140), 12), like: word('likes?'), dislike: word('dislikes?'),
      grave: bondYes(bondLine(raw, 'grave')) === true && (trust < 0 || heart < 0) }; // (a grave wrong that hurt nothing is a misreading)
    if (turned !== null) out.turned = turned; // (not said even when asked again: left out, and the game leaves the matter open)
    if (step) out.shown = bondYes(bondLine(raw, 'shown')) === true;
    if (marks === bondMarks) await api.v1.storyStorage.set(BOND_MARK, { t: bondTail(full), at: Date.now() }); // never judged twice
    await bondAnswer(r.id, out);
    return;
  }
  throw new Error('the AI gave no usable answer');
}

// 🔒 What he keeps to himself, in four steps.
const BOND_SECRET_SYSTEM = 'You are the author of an interactive story about grown-up people. You prepare what one of its men keeps to himself, so that it can come out bit by bit. You write plainly and concretely, like someone who knows him. You answer in the exact format asked, nothing else.';
function bondSecretPrompt(c: { r: BondReq; about: string; lore: string; hero: string; world: string; people: string; sum: string; tail: string; others: string[]; kept: string[]; old: string[]; tastes: boolean }): string {
  const { r } = c, her = r.hero || 'the protagonist', q = '"""', first = c.kept.length + 1;
  return (c.world ? 'The world and the premise of the story:\n' + c.world + '\n\n' : '') +
    'The protagonist: ' + her + (c.hero ? '. ' + c.hero : '') + '\n' +
    'The man: ' + bondWho(r, c.lore) + (c.about ? ' ' + c.about : '') + '\n' +
    (r.bond ? 'How the two stand now: ' + r.bond + '\n' : '') +
    (c.people ? 'Others of the story: ' + c.people + '\n' : '') +
    (c.sum ? '\nThe story so far, in short:\n' + q + '\n' + c.sum + '\n' + q + '\n' : '') +
    (c.tail ? '\nThe end of the story:\n' + q + '\n' + c.tail + '\n' + q + '\n' : '') +
    (c.others.length ? '\nWhat other men of the street keep to themselves – his must differ from these in subject, in feeling and in how it comes out:\n' + c.others.map((x) => '- ' + x).join('\n') + '\n' : '') +
    (c.kept.length ? '\nOf his own secret this is out already and stays true:\n' + c.kept.map((x, k) => 'Step ' + (k + 1) + ': ' + x).join('\n') + '\n' : '') +
    (c.old.length ? '\nThis was planned to follow, but the story has gone another way. Keep of it only what still fits:\n' + c.old.map((x) => '- ' + x).join('\n') + '\n' : '') +
    '\n' + (c.kept.length ? 'Write how it goes on, step ' + first + (first < 4 ? ' to step 4' : '') + ' of 4.' : 'Write what ' + r.name + ' keeps to himself: ONE matter of his life, coming out in four steps, each when he trusts ' + her + ' a little more.') + '\n' +
    (first <= 1 ? 'Step 1: something small she can notice or he lets slip – a habit, a thing he keeps, a place he avoids – that leaves a question open.\n' : '') +
    (first <= 2 ? 'Step 2: he explains a part of it, less than all, and it costs him something to say.\n' : '') +
    (first <= 3 ? 'Step 3: his own part in it: what he did, or did not do, and who was hurt or left waiting.\n' : '') +
    'Step 4: the heart of it: what he still wants or fears today, and something about it that is open right now, that he could do or leave.\n' +
    'Rules:\n' +
    '- It grows out of his work and his everyday life, fits his age, and touches the premise of this story where that comes naturally. At most one other person of the story may have a part in it, called by the exact name given above.\n' +
    '- Concrete: a thing one can hold, a name, a place, a date, a sum. No hints such as "his past" or "a dark secret" – say what it is.\n' +
    '- The size of an ordinary life: something he is ashamed of, owes, misses, hides out of kindness, or has not dared. No crimes out of a thriller, no hidden identity, nothing sexual, no cruelty told in detail.\n' +
    '- Leave out the first ideas anyone would have: a dead wife, gambling debts, a prison past, the dream of music given up.\n' +
    '- Every step must fit in one scene on or near this street: something he can say, show her, or let her see. The steps are one story, each says more than the one before, and none repeats.\n' +
    '- Write each as facts for the storyteller, 1 or 2 sentences, at most 35 words, about him, in the present tense: no spoken lines, and nothing about how ' + her + ' reacts.\n' +
    '- Nothing may contradict what is given above.\n' +
    (c.tastes ? 'Likes and dislikes: things two people can do or bring here and now: singing at the karaoke, the bathhouse and its cold milk, the arcade and its crane game, the bar, the oden stall at night, a bowl of ramen, the park, the shrine, the roof of Kaze Mansion with its view, a small thing from the convenience store (say which one). They must suit him, one of them should surprise, and no dislike is his own place of work.\n' : '') +
    '\nAnswer with these lines. The labels stay in English, the rest is written ' + BOND_LANG + ':\n' +
    (c.tastes ? 'Likes: <3 things, 1 to 5 words each, separated by commas>\nDislikes: <2 things, 1 to 5 words each, separated by commas>\n' : '') +
    [1, 2, 3, 4].filter((n) => n >= first).map((n) => 'Step ' + n + ': <…>').join('\n');
}
async function bondSecret(r: BondReq) {
  const entry = await bondEntry(r.name, 'secret');
  const was = entry ? bondParse(entry.text) : null, remake = r.raw.remake === true && !!was;
  if (was && !remake) { await bondAnswer(r.id, { ok: true, steps: bondCount(was), likes: bondList(was.likes).length, had: true }); return; }
  if (!(await bondAiOn(r.id))) return;
  if (!(await bondAllowed())) { await bondAnswer(r.id, { err: 'permission to edit the Lorebook was not granted' }); return; }
  const have = Math.max(0, Math.min(4, Math.floor(Number(r.raw.have) || 0)));
  if (remake && have >= 4) { await bondAnswer(r.id, { ok: true, steps: bondCount(was!), likes: bondList(was!.likes).length }); return; }
  // what there is to go by
  let world = '', people = '', hero = '';
  const others: string[] = [];
  try {
    const all = await readLorebook();
    for (const w of all.filter((e) => e.kind === 'world').slice(0, 4)) {
      const OWN = /^\s*(?:premise|protagonist)[^:\n]*:.*$/gim, own = (w.text.match(OWN) || []).join(' ').trim(); // (the Lantern Street Builder's lines: what the author said comes first)
      world += (world ? '\n' : '') + (own ? own.slice(0, 700) + ' ' : '') + loreBody({ ...w, text: w.text.replace(OWN, '') }).slice(0, own ? 600 : 800);
    }
    const chars = await listLoreCharacters(), me = findLore(chars, r.name), h = r.hero ? findLore(chars, r.hero) : null;
    people = chars.filter((c) => c !== me && c !== h).slice(0, 20).map((c) => { const j = /^\s*role\s*:\s*(.+)$/im.exec(c.text); return c.name + (j ? ' (' + bondText(j[1], 70) + ')' : ''); }).join('; ');
    if (h) hero = bondText(h.text.replace(/^\s*character\s*:[^\n]*\n?/i, '').replace(/^\s*(physical appearance|image tags|outfit[^:]*|usually found)\s*:.*$/gim, ''), 400);
    for (const e of ((await api.v1.lorebook.entries()) || []) as any[]) {
      if (!isBondEntry(e) || !/ – secret$/i.test(e.displayName) || (entry && e.id === entry.id)) continue;
      const s = bondParse(e.text);
      others.push(String(e.displayName).replace(/ – secret$/i, '') + ': ' + [bondText(s.steps[0], 90), bondText(s.steps[3], 130)].filter(Boolean).join(' … '));
    }
  } catch (_) { /* no lorebook to read */ }
  const pts = await sumPoints();
  const sum = pts.length ? String(pts[pts.length - 1].text || '').slice(0, 1200) : '';
  const tail = (await bondStory()).slice(-(sum ? 1500 : 2500)), lore = await bondPerson(r.name, 500);
  const got: BondSecret = was && remake ? { ...was, steps: was.steps.map((x, k) => (k < have ? x : '')) } : { head: bondHead(r.name), likes: '', dislikes: '', steps: ['', '', '', ''], notes: '' };
  const old = remake ? was!.steps.slice(have).filter(Boolean) : [];
  for (let k = 0; k < 2; k++) {
    let kept = 0; while (kept < 4 && got.steps[kept]) kept++;
    const tastes = !got.likes || !got.dislikes;
    const raw = await bondAsk(BOND_SECRET_SYSTEM, bondSecretPrompt({ r, about: bondText(r.raw.about, 500), lore, hero, world, people, sum, tail, others: others.slice(-9), kept: got.steps.slice(0, kept), old, tastes }) + (k && !kept ? BOND_AGAIN : ''),
      130 + 85 * (4 - kept), 0.9, r.until, k ? 0 : 130); // (some allowance is left for the turns, which matter more)
    const a = bondParse(raw);
    if (!got.likes) got.likes = bondList(a.likes, 4).join(', ');
    if (!got.dislikes) got.dislikes = bondList(a.dislikes, 3).join(', ');
    for (let n = kept; n < 4; n++) { const t = bondText(a.steps[n], 300); if (t.length < 20 || (t.length < 40 && bondNone(t))) break; got.steps[n] = t; } // (whole up to where it broke off; the second call goes on from there)
    if (bondCount(got) === 4) break;
  }
  if (bondCount(got) < 4) throw new Error('the AI gave no usable answer');
  const there = await bondOne(async () => {
    const now = await bondEntry(r.name, 'secret'); // (it may have been made, or changed, while the AI was writing)
    if (now && !remake) return bondParse(now.text);
    if (now) await api.v1.lorebook.updateEntry(now.id, { text: bondWrite(got) } as any);
    else await bondCreate(r.name, 'secret', bondWrite(got), []);
    return null;
  });
  if (there) { await bondAnswer(r.id, { ok: true, steps: bondCount(there), likes: bondList(there.likes).length, had: true }); return; }
  await bondAnswer(r.id, { ok: true, steps: 4, likes: bondList(got.likes).length });
}

// 📖 The entry the story reads: how the two stand, in the game's words, and what he has let her see so far.
async function bondKeep(r: BondReq) {
  const text = bondText(r.raw.text, 600), shown = Math.max(0, Math.min(4, Math.floor(Number(r.raw.shown) || 0)));
  if (!text) { await bondAnswer(r.id, { err: 'nothing to write' }); return; }
  const entry = await bondEntry(r.name, 'bond'), s = await bondSecretOf(r.name);
  const MARK = ' has let her see: ', first = String((entry && entry.text) || '').split('\n')[0];
  let steps = s ? s.steps.slice(0, shown).filter(Boolean).map((x) => bondText(x, 280)) : [];
  if (!s && entry && shown && first.includes(MARK)) steps = first.slice(first.lastIndexOf(MARK) + MARK.length).split(/\s*\(\d\)\s+/).filter(Boolean).slice(0, shown); // (the secret entry was deleted: what came out stays)
  const line = 'World: the bond between ' + r.name + ' and ' + (r.hero || 'the protagonist') + '. ' + text.replace(/([^.!?…])$/, '$1.') +
    (s && shown < 4 && bondCount(s) > shown ? ' There is something he keeps from her' + (shown ? ' still' : '') + '; it stays untold for now.' : '') +
    (steps.length ? ' ' + nameShort(r.name) + MARK + steps.map((x, k) => '(' + (k + 1) + ') ' + x).join(' ') : '');
  const keys = [...new Set([...(Array.isArray(r.raw.keys) ? r.raw.keys : []), r.name, nameBare(r.name), nameShort(r.name)].map((k: any) => String(k || '').replace(/[,\n]/g, ' ').replace(/\s+/g, ' ').trim()).filter((k) => k.length > 1).map((k) => k.slice(0, 40)))].slice(0, 6);
  await bondPut(r, 'bond', line, keys);
}
// 🌟 What the street says of the protagonist: an entry of the same kind, one line, the game's words.
async function bondKnown(r: BondReq) {
  const text = bondText(r.raw.text, 500);
  if (!text) { await bondAnswer(r.id, { err: 'nothing to write' }); return; }
  await bondPut(r, 'known for', 'World: what ' + r.name + ' is known for. ' + text.replace(/([^.!?…])$/, '$1.'), [...new Set([r.name, nameShort(r.name)])].filter((k) => k.length > 1).map((k) => k.slice(0, 40)));
}
// …of a protagonist who has another name now: there is one such entry in a story, not one for every name.
async function bondOther(): Promise<any> {
  return (((await api.v1.lorebook.entries()) || []) as any[]).find((e) => isBondEntry(e) && / – known for$/i.test(String(e.displayName || '').trim())) || null;
}
// The player may write in it too: lines he added below stay, and his changes to the first line stay until something is really new.
async function bondPut(r: BondReq, kind: 'bond' | 'known for', line: string, keys: string[]) {
  const entry = await bondEntry(r.name, kind), first = String((entry && entry.text) || '').split('\n')[0];
  const sigs: any = (await api.v1.storyStorage.getOrDefault('lw-bondSigs', null)) || {}, slot = r.name.toLowerCase() + (kind === 'bond' ? '' : ' – ' + kind);
  if (entry && (sigs[slot] === line || first === line)) { await bondAnswer(r.id, { ok: true, same: true }); return; }
  if (!(await bondAllowed())) { await bondAnswer(r.id, { err: 'permission to edit the Lorebook was not granted' }); return; }
  if (Date.now() > r.until + 15000) { await bondAnswer(r.id, { err: 'timeout' }); return; } // (the permission came late: the game has given this up and asks again with what is true by then)
  await bondOne(async () => {
    const now = await bondEntry(r.name, kind), other = !now && kind === 'known for' ? await bondOther() : null;
    if (other) await api.v1.lorebook.updateEntry(other.id, { displayName: r.name + ' – ' + kind, keys, text: [line, ...String(other.text || '').split('\n').slice(1)].join('\n') } as any);
    else if (now) await api.v1.lorebook.updateEntry(now.id, { text: [line, ...String(now.text || '').split('\n').slice(1)].join('\n') } as any);
    else await bondCreate(r.name, kind, line, keys);
    const all: any = (await api.v1.storyStorage.getOrDefault('lw-bondSigs', null)) || {};
    all[slot] = line;
    await api.v1.storyStorage.set('lw-bondSigs', all);
  });
  await bondAnswer(r.id, { ok: true });
}
const nameBare = (n: string) => n.replace(/^(?:dr|mr|mrs|ms|officer|doctor|captain|old|father|uncle)\.?\s+/i, '');
const nameShort = (n: string) => nameBare(n).split(' ')[0];

// 💬 What he says to something she asks or gives.
const BOND_DECIDE: Record<string, { ask: string; answer: string }> = {
  invite: { ask: 'She asks him to spend some time with her. Does he say yes?\nWeigh what his day is like: his work, how tired he is, his mood after what just happened, whether the thing she proposes is to his taste. Between friends a yes is the normal answer when nothing speaks against it, and a no has a real reason of his own; with someone he hardly knows, or after a hurt, he thinks twice.', answer: 'yes if he comes, no if not' },
  confess: { ask: 'It is about being together as a couple. Does he want that with her, now?\nWeigh how far his feelings have really come, what stands in his way, and what the story has shown of the two. A yes must have grown from the story; when in doubt he asks for time, and that is a no.', answer: 'yes if he wants to be together with her, no if not or not yet' },
  gift: { ask: 'She gives him this. How does he take it?\nWeigh what kind of man he is, what it says that she of all people gives it, and what he likes and dislikes. Most gifts are simply kind; only something that is really his gladdens him more than that, and only something that goes against him bothers him.', answer: 'yes if he accepts it, no if he hands it back' },
  stand: { ask: 'He, or he and his companions, have a man cornered. She has come alone and asks him to let the man go. Does he?\nWeigh what such a man wants of the other, what he has to lose, whether her words give him a way to go without losing face, what people say of her, and what was between them before. Men like him seldom give up what they came for because someone asks; it happens when they are no longer sure of it, or know better than to try her.', answer: 'yes if he lets the man go and leaves, no if not' },
  makeup: { ask: 'After what stands between them, she comes to put it right. Does he let it be good again?\nWeigh how badly he was hurt, whether she has shown that she understands it, how long he holds on to things, and what they were to each other before. He owes her nothing, and he is no stone either.', answer: 'yes if he makes peace with her, no if not yet' },
};
const BOND_DECIDE_SYSTEM = 'You are the mind of one man in a story. You decide as he would, from his character, his day and what has happened, not to please anyone; he is free to refuse. You answer in the exact format asked, nothing else.';
function bondDecidePrompt(r: BondReq, about: string, tail: string, s: BondSecret | null): string {
  const her = r.hero || 'the protagonist', q = '"""', d = BOND_DECIDE[r.kind] || BOND_DECIDE.invite;
  const likes = s ? bondList(s.likes) : [], dislikes = s ? bondList(s.dislikes) : [];
  return 'The man: ' + bondWho(r, about) + '\n' +
    (likes.length ? 'He likes: ' + likes.join(', ') + '.\n' : '') + (dislikes.length ? 'He dislikes: ' + dislikes.join(', ') + '.\n' : '') +
    'She: ' + her + ', a grown woman, the protagonist of the story ("you", "I" or "she" in the text).\n' +
    'How the two stand: ' + (r.bond || 'they hardly know each other') + '.\n\n' +
    (tail ? 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' : '') +
    'Now: ' + (r.facts || 'she turns to him') + '\n' + d.ask + '\n\n' +
    'Answer with these lines:\n' +
    'Why: <what decides it for him, a plain fact about him, at most 14 words, ' + BOND_LANG + '; no spoken words>\n' +
    'Answer: <' + d.answer + '>' +
    (r.kind === 'gift' ? '\nTaste: <1 if it is really something for him, 0 if it is simply kind, -1 if it goes against his taste>' : '');
}
async function bondDecide(r: BondReq) {
  const ask = bondDecidePrompt(r, await bondPerson(r.name, 420), (await bondStory()).slice(-2200), await bondSecretOf(r.name));
  for (let k = 0; k < 2; k++) {
    const raw = await bondAsk(BOND_DECIDE_SYSTEM, ask + (k ? BOND_AGAIN : ''), 80, k ? 0.3 : 0.7, r.until);
    const t = bondLine(raw, 'taste'), n = bondNum(t);
    const taste = /^\W*(?:dis-?likes?|hates?)\b/i.test(t) ? -1 : /^\W*(?:likes?|loves?)\b/i.test(t) ? 1 : isNaN(n) ? NaN : Math.sign(n);
    let yes = bondYes(bondLine(raw, 'answer|decision'));
    if (yes === null) yes = raw.split('\n').map((l) => bondYes(l)).find((x) => x !== null) ?? null; // (only the word)
    if (yes === null && r.kind === 'gift' && !isNaN(taste)) yes = true;
    if (yes === null) continue;
    const out: any = { ok: true, yes, why: bondWords(bondText(bondLine(raw, 'why|reason'), 160), 14) };
    if (r.kind === 'gift') out.taste = isNaN(taste) ? 0 : taste;
    await bondAnswer(r.id, out);
    return;
  }
  throw new Error('the AI gave no usable answer');
}

// ✉️ A few lines in his own hand.
const BOND_NOTE: Record<string, string> = {
  invite: 'He asks her to spend some time with him. The note must make plain what for, and when and where if the facts say so.',
  sorry: 'He is sorry for what the facts tell, and says so without making excuses. He asks for nothing she would have to give at once.',
  end: 'He ends what was between them as a couple. The note leaves no doubt about it and gives his reason, without cruelty.',
};
const BOND_NOTE_SYSTEM = 'You write a short handwritten note as one man of a story would write it. You answer with the note alone.';
function bondNotePrompt(r: BondReq, about: string, tail: string): string {
  const her = r.hero || 'the protagonist', q = '"""';
  return 'The man who writes: ' + bondWho(r, about) + '\nHe writes to ' + her + ', a grown woman, the protagonist of the story.\n' +
    'How the two stand: ' + (r.bond || 'they hardly know each other') + '.\n\n' +
    (tail ? 'The end of the story:\n' + q + '\n' + tail + '\n' + q + '\n\n' : '') +
    (r.facts ? 'Facts: ' + r.facts + '\n' : '') + (BOND_NOTE[r.kind] || BOND_NOTE.invite) + '\n\n' +
    'Write the note he leaves at her door, ' + BOND_LANG + ', at most 40 words.\n' +
    '- In his own voice: a man of his age and trade, writing by hand and in passing. Plain words, as he talks; no poetry, no fine phrases about hearts, stars or fate.\n' +
    '- One small thing in it that only he would mention, from his work or from what has happened between them. Nothing that has not happened, no plans or names beyond the facts.\n' +
    '- As close as the two really are, not closer.\n' +
    '- Signed the way he would sign to her. No title, no quotation marks, nothing before or after the note.';
}
async function bondNote(r: BondReq) {
  const ask = bondNotePrompt(r, await bondPerson(r.name, 420), (await bondStory()).slice(-1800));
  for (let k = 0; k < 2; k++) {
    const raw = await bondAsk(BOND_NOTE_SYSTEM, ask + (k ? '\n\nYour last answer was no such note. Write only the note.' : ''), 100, 0.85, r.until);
    const t = bondText(raw.replace(/^\W*(?:here(?:'s| is)[^\n]*:\s*\n|(?:the\s+)?note\b[^\n:]{0,20}:\s*)/i, ''), 420);
    if (t.length < 12 || t.split(' ').length > 75) continue; // (a letter, not a note)
    await bondAnswer(r.id, { ok: true, text: t.split(' ').length > 50 ? bondCut(t, t.split(' ').slice(0, 50).join(' ').length) : t });
    return;
  }
  throw new Error('the AI gave no usable answer');
}

// The panel shows one answer at a time and the page looks twice a second: ours never pushes away one just given to the map.
async function bondAnswer(id: string, data: any) {
  while (Date.now() - lwAnswerAt < 1300) await waitMs(200);
  bondAnswerAt = Date.now();
  await busSend({ type: 'suite:answer', id, data });
}
async function bondAiOn(id: string): Promise<boolean> {
  if ((await setting('il-engine')) !== 'none') return true;
  await bondAnswer(id, { err: 'the AI is switched off in the Illustrator settings' });
  return false;
}
// The story these bonds began in: a new chapter (Story Tools) is a story of its own for NovelAI, but the same one for the
// people in it. { root, at: the story it was last seen in } – 'at' is empty right after a chapter was taken over. A copy of
// the story made by hand brings the key along too; there 'at' is another story, and it begins its own.
const BOND_ROOT = 'lw-bondRoot';
async function bondRoot(story: string): Promise<string> {
  const v: any = await api.v1.storyStorage.getOrDefault(BOND_ROOT, null);
  const sure = (x: string) => !!x && !x.includes(':'); // (NovelAI's own id, not one the renderer made up for lack of it)
  const have = v && v.root ? { root: String(v.root), at: String(v.at || '') } : null;
  if (!story) return have ? have.root : '';
  if (have && (have.at === story || (have.at && !(sure(have.at) && sure(story))))) return have.root;
  const of: Record<string, string> = (v && v.of) || {}; // (asked in the moment another story is being opened, this may note that one's id here: back in this story its own root is still known)
  if (have && have.at) of[have.at] = have.root;
  const now = { root: have && !have.at ? have.root : of[story] || story, at: story, of };
  await api.v1.storyStorage.set(BOND_ROOT, now);
  return now.root;
}
async function bizBond(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const what = String(raw.what || ''), story = String(raw.story || '').replace(/[^\w:.-]/g, '').slice(0, 80);
  try {
    await bondIdsRead();
    if (what === 'hello') { await bondAnswer(id, { ok: true, v: SCRIPT_VERSION, root: await bondRoot(story), ai: (await setting('il-engine')) !== 'none' }); return; }
    if (what === 'mark') { // (tail: the end of the story when the talk began, seen by the bridge – the turn may be in the story already)
      const full = await bondStory(), p = raw.tail ? tailPos(full, String(raw.tail)) : -1;
      bondMarks++;
      await api.v1.storyStorage.set(BOND_MARK, { t: bondTail(p >= 0 ? full.slice(0, p) : full), at: Date.now() });
      await bondAnswer(id, { ok: true, root: await bondRoot(story) });
      return;
    }
    const r: BondReq = { id, what, name: bondText(raw.name, 60), role: bondText(raw.role, 120), bond: bondText(raw.bond, 300).replace(/[.\s]+$/, ''), kind: String(raw.kind || '').toLowerCase().replace(/[^a-z-]/g, ''),
      facts: bondText(raw.facts, what === 'judge' ? 300 : 400), hero: await protagonist(), until: Date.now() + BOND_LIMIT, raw };
    if (!r.name) { await bondAnswer(id, { err: 'no name given' }); return; }
    if (what === 'step') {
      const s = await bondSecretOf(r.name), n = Math.floor(Number(raw.n));
      const text = s && n >= 1 && n <= 4 ? s.steps[n - 1] : '';
      await bondAnswer(id, text ? { ok: true, text } : { err: s ? 'there is no step ' + n + ' in the entry' : 'there is no secret entry' });
      return;
    }
    if (what === 'secret') { await bondSecret(r); return; }
    if (what === 'bond') { await bondKeep(r); return; }
    if (what === 'known') { await bondKnown(r); return; }
    const f = what === 'judge' ? bondJudge : what === 'decide' ? bondDecide : what === 'note' ? bondNote : null;
    if (!f) { await bondAnswer(id, { err: 'unknown request' }); return; }
    if (await bondAiOn(id)) await f(r);
  } catch (e: any) {
    const m = String(e && e.message ? e.message : e);
    logError('bonds, ' + what, e);
    await bondAnswer(id, { err: /^Out of AI tokens/i.test(m) ? BOND_NO_AI : m.slice(0, 120) });
  }
}

// ---------------------------------------------------------------
// UI  (registered FIRST, so the button appears even if something later fails)
// ---------------------------------------------------------------
function logError(where: string, e: any) {
  try { api.v1.log('[Illustrator] ' + where + ' failed: ' + (e && e.message ? e.message : String(e))); } catch (_) { /* ignore */ }
}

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
const LW_ACCT: string[] = [];
const LW_STORY = ['il-game', 'il-gameAt', 'il-biz', 'il-bizQ', 'il-bizMark'];

// ---------------------------------------------------------------
// 🗺 Living World: the AI side of the map, the fights and the business (the 🗺 Living Map, ⚔️ Battle and 🏯 Business
// Violentmonkey add-ons). The map's requests come through the Story Illustrator's panel, and the answers go back there.
// ---------------------------------------------------------------
async function status(text: string) {
  try { api.v1.log('[Living World] ' + text); } catch (_) { /* ignore */ }
  try { await api.v1.ui.updateParts([{ id: 'lw-status', text } as any]); } catch (_) { /* sidebar closed */ }
  await busSend({ type: 'suite:status', text });
}
let lwAnswerAt = 0;
let lwTelling = 0; // a turn is being written into the story (since when)
let bondAnswerAt = 0; // (… and the other way round: the page must have seen the answer about the bonds first)
async function showMapAnswer(id: string, data: any) { while (Date.now() - bondAnswerAt < 1300) await waitMs(150); lwAnswerAt = Date.now(); await busSend({ type: 'suite:answer', id, data }); }
async function pushCastData() {
  let bq: any[] = [];
  try { bq = ((await api.v1.storyStorage.getOrDefault('il-bizQ', null)) || []).slice(-6); } catch (_) { bq = []; }
  await busSend({ type: 'suite:cast', from: 'lw', data: { bq } });
}

async function lwHandle(req: any) {
  try {
    // 🗺 📚 Does a place of the map have a Lorebook entry? (the map asks before it offers to make one)
    if (req.lorecheck) {
      const id = String(req.lorecheck.id || '').replace(/[^\w-]/g, '').slice(0, 24);
      const name = String(req.lorecheck.name || '').trim().toLowerCase();
      if (!id || !name) return;
      let has = false;
      try {
        const entries: any[] = (await api.v1.lorebook.entries()) || [];
        has = entries.some((e) => String(e.displayName || '').trim().toLowerCase() === name);
      } catch (_) { /* no lorebook */ }
      await showMapAnswer(id, { has });
      return;
    }
    // 🗺 👥 The map asks who is in the Lorebook, to put those characters on the map
    if (req.lorepeople) {
      const id = String(req.lorepeople.id || '').replace(/[^\w-]/g, '').slice(0, 24);
      if (!id) return;
      const people: { n: string; g: string; a?: string }[] = [];
      let more = 0;
      let size = 0;
      try {
        for (const c of await listLoreCharacters()) {
          const n = String(c.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
          if (!n) continue;
          if (people.length >= 60 || size + n.length > 3000) { more++; continue; } // what fits in the hidden answer lines
          // she or he? – counted from the entry's own words; '' when it does not say
          const t = ' ' + c.text.toLowerCase() + ' ';
          const f = (t.match(/\b(she|her|hers|herself|woman|girl|female|1girl)\b/g) || []).length;
          const m = (t.match(/\b(he|him|his|himself|man|boy|male|1boy)\b/g) || []).length;
          const a = spriteHints((c.appearance || '') + ' ' + (c.prose || '') + ' ' + c.text); // 🧍 for the little figure on the map
          people.push(a ? { n, g: f > m ? 'f' : m > f ? 'm' : '', a } : { n, g: f > m ? 'f' : m > f ? 'm' : '' } as any);
          size += n.length + 18 + (a ? a.length + 7 : 0);
        }
      } catch (_) { /* no lorebook */ }
      await showMapAnswer(id, { people, more });
      return;
    }
    // 🗺 ✨ The first map of a story: the AI reads the Lorebook and the story and lays it out
    if (req.quest && typeof req.quest === 'object') {
      await questFromText(req.quest);
      return;
    }
    if (req.options && typeof req.options === 'object') {
      await tryIdeas(req.options);
      return;
    }
    if (req.heroclass && typeof req.heroclass === 'object') {
      await heroClass(req.heroclass);
      return;
    }
    if (req.fightprep && typeof req.fightprep === 'object') { await fightPrep(req.fightprep); return; }
    if (req.fightline && typeof req.fightline === 'object') {
      lwTelling = Date.now();
      try { await fightLine(req.fightline); } finally { lwTelling = 0; }
      return;
    }
    if (req.mapstart) {
      await mapFromStory(req.mapstart);
      return;
    }
    // 🗺 ✨ A whole town from one description: the AI lists the places and where they stand
    if (req.gamesave) {
      await gameSave(req.gamesave);
      return;
    }
    if (req.gameload) {
      await gameLoad(req.gameload);
      return;
    }
    if (req.biz !== undefined) { // 🏯 the business the map keeps: the clock reads the story for it
      const was: any = await api.v1.storyStorage.get('il-biz');
      const b = req.biz && req.biz.name ? { name: bizClean(req.biz.name, 40), kind: bizClean(req.biz.kind, 30), who: bizClean(req.biz.who, 30), whos: bizClean(req.biz.whos, 30),
        members: (Array.isArray(req.biz.members) ? req.biz.members : []).map((x: any) => bizClean(x, 40)).filter(Boolean).slice(0, 30), goal: bizClean(req.biz.goal, 160) } : null;
      await api.v1.storyStorage.set('il-biz', b);
      if (b && !(was && was.name)) { const full = (await storyLines()).join('\n'); await api.v1.storyStorage.set('il-bizMark', normalizeWithMap(full).out.slice(-300)); } // counts from now on
      return;
    }
    if (req.bizack) {
      const ids: string[] = Array.isArray(req.bizack.ids) ? req.bizack.ids.map(String) : [];
      const qu: any[] = (await api.v1.storyStorage.get('il-bizQ')) || [];
      const left = qu.filter((x: any) => !ids.includes(String(x.id)));
      if (left.length !== qu.length) { await api.v1.storyStorage.set('il-bizQ', left); await pushCastData(); }
      return;
    }
    if (req.bizbond) { bizBond(req.bizbond); return; } // 🤝 (not waited for: the picture's messages must get through meanwhile)
    if (req.bizidea) { await bizIdea(req.bizidea); return; }
    if (req.bizfind) { await bizFind(req.bizfind); return; }
    if (req.bizfac) { await bizFac(req.bizfac); return; }
    if (req.bizhire) { await bizHire(req.bizhire); return; }
    if (req.bizevent) { await bizEvent(req.bizevent); return; }
    if (req.bizgoal) { await bizGoal(req.bizgoal); return; }
    if (req.bizrival) { await bizRival(req.bizrival); return; }
    if (req.bizcomeback) { await bizComeback(req.bizcomeback); return; }
    if (req.bizquest) { await bizQuest(req.bizquest); return; }
    if (req.fightzone) { await fightZone(req.fightzone); return; }
    if (req.fightrooms) { await roomPlan(req.fightrooms); return; }
    if (req.fightally) { await fightAlly(req.fightally); return; }
    if (req.fighttwist) { await fightTwist(req.fighttwist); return; }
    if (req.fightnews) { await fightNews(req.fightnews); return; }
    if (req.items) {
      await itemsFromText(req.items);
      return;
    }
    if (req.shop) {
      await shopOffer(req.shop);
      return;
    }
    if (req.mapfind) {
      await mapFind(req.mapfind);
      return;
    }
    if (req.worldgen) {
      await worldFromIdea(req.worldgen);
      return;
    }
    if (req.mapgen) {
      await mapFromDescription(req.mapgen);
      return;
    }
    // 🗺 A place made on the map → a Lorebook entry (written by the Lorebook Builder when it is installed)
    if (req.lore && typeof req.lore === 'object') { // (a number here is the character card's "add to lorebook", handled further down)
      await loreFromMap(req.lore);
      return;
    }
  } catch (e: any) {
    await status('🗺 Living World: ' + (e && e.message ? e.message : String(e)));
  }
}

// What the Story Illustrator kept for this story before the split (3.65), asked for once.
let lwMigTries = 0;
async function lwMigrate() {
  if ((await api.v1.storyStorage.getOrDefault('suite-mig', false)) === true) return;
  await busSend({ type: 'suite:mig-ask', who: 'lw', story: LW_STORY, acct: LW_ACCT, acctDone: (await api.v1.storage.getOrDefault('suite-migAcct', false)) === true });
  if (++lwMigTries < 8) setTimeout(() => { lwMigrate(); }, 4000);
}
async function lwMigData(d: any) {
  if ((await api.v1.storyStorage.getOrDefault('suite-mig', false)) === true) return;
  for (const k of LW_STORY) {
    const v = d.story && d.story[k];
    if (v === undefined || v === null) continue;
    const have = await api.v1.storyStorage.getOrDefault(k, null);
    if (have === null || have === undefined || have === '') await api.v1.storyStorage.set(k, v);
  }
  if (d.acct && (await api.v1.storage.getOrDefault('suite-migAcct', false)) !== true) {
    for (const k of LW_ACCT) if (d.acct[k] !== undefined && d.acct[k] !== null) await api.v1.storage.set(k, d.acct[k]);
    await api.v1.storage.set('suite-migAcct', true);
  }
  await api.v1.storyStorage.set('suite-mig', true);
  await pushCastData();
}
// 📖 New chapter (Story Tools): this script's story data travels to the next chapter
async function lwChPack(d: any) {
  const store: Record<string, any> = {};
  for (const k of LW_STORY) { // the saved game and the business (not its clock's queue and marks: those are per story)
    if (/^il-bizQ$|Mark$/i.test(k)) continue;
    try { const v = await api.v1.storyStorage.get(k); if (v !== undefined && v !== null) store[k] = v; } catch (_) { /* none */ }
  }
  for (const k of [BOND_ROOT, 'lw-bondSigs']) { try { const v = await api.v1.storyStorage.get(k); if (v) store[k] = v; } catch (_) { /* none */ } } // 🤝 the bonds go on
  try { await bondIdsRead(); const n = (((await api.v1.lorebook.entries()) || []) as any[]).filter(isBondEntry).map((e) => String(e.displayName)); if (n.length) store['lw-bondNames'] = n; } catch (_) { /* no lorebook */ }
  await busSend({ type: 'suite:ch-packed', nonce: d.nonce, from: 'lw', store });
}
async function lwChUnpack(d: any) {
  const store = (d.store && d.store.lw) || {};
  if (store[BOND_ROOT]) store[BOND_ROOT] = { root: store[BOND_ROOT].root, at: '' };
  if (Array.isArray(store['lw-bondNames'])) { // (copied entries have new ids: ours are known again by name and category, also those whose first line the player rewrote)
    const names: string[] = store['lw-bondNames']; delete store['lw-bondNames'];
    try {
      const cats = (((await api.v1.lorebook.categories()) || []) as any[]).filter((c) => String(c.name || '').trim().toLowerCase() === BOND_CAT.toLowerCase()).map((c) => c.id);
      bondIds = (((await api.v1.lorebook.entries()) || []) as any[]).filter((e) => cats.includes(e.category) && names.includes(String(e.displayName))).map((e) => String(e.id));
      await api.v1.storyStorage.set('lw-bondIds', bondIds);
    } catch (_) { /* by their first words, then */ }
  }
  for (const k of Object.keys(store)) await api.v1.storyStorage.set(k, store[k]);
  await api.v1.storyStorage.set('suite-mig', true); // a new chapter: nothing old to ask for
  await busSend({ type: 'suite:ch-unpacked', nonce: d.nonce, from: 'lw' });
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
    await api.v1.ui.register([{ type: 'sidebarPanel', id: 'lw-sidebar', name: 'Living World', content: [
      { type: 'text', text: '🗺 **Living World** ' + SCRIPT_VERSION, markdown: true, noTemplate: true },
      { type: 'text', id: 'lw-status', text: 'Ready.', noTemplate: true },
      { type: 'text', markdown: true, noTemplate: true, text: 'The AI side of the 🗺 map, the ⚔️ fights, the 🏯 business and the 🤝 bonds of the game window (the **NovelAI Living Map**, **Battle** and **Business** ' +
        'Violentmonkey add-ons). It reads the story for them and has its own AI allowance. Nothing to do here – the map talks to it through the Story Illustrator.' },
    ] } as any]);
  } catch (e) { logError('the Living World panel', e); }
  busListen(async (d: any) => {
    if (d.type === 'suite:ctx') { await suiteTakeCtx(d.ctx); return; }
    if (d.type === 'suite:pic') { picBusy = d.state === 'start' ? Date.now() : 0; return; }
    if (d.type === 'suite:sum' && typeof d.text === 'string') { await api.v1.storyStorage.set('lw-sum', d.text ? [{ tail: '', text: d.text.slice(0, 6000), at: Date.now() }] : []); return; } // 📜 from Story Tools
    if (d.type === 'suite:lw-req' && d.req) await lwHandle(d.req);
    else if (d.type === 'suite:ping') { await busSend({ type: 'suite:hello', who: 'lw', v: SCRIPT_VERSION }); await pushCastData(); }
    else if (d.type === 'suite:mig-data' && d.to === 'lw') await lwMigData(d);
    else if (d.type === 'suite:ch-pack') await lwChPack(d);
    else if (d.type === 'suite:ch-unpack') await lwChUnpack(d);
  });
  await busSend({ type: 'suite:hello', who: 'lw', v: SCRIPT_VERSION });
  await busSend({ type: 'suite:ping' }); // the Story Illustrator answers with the story's context
  await lwMigrate();
  await pushCastData();
})();

try {
  api.v1.hooks.register('onGenerationEnd', () => {
    storyGenAt = 0;
    (async () => { try { await afterPicture(); await bizClock(); } catch (e) { logError('the business clock', e); } })();
  });
} catch (e) {
  logError('the business clock hook', e);
}
try {
  api.v1.hooks.register('onGenerationRequested', () => { storyGenAt = Date.now(); }); // 🤝 a scene is judged once it is written to its end
} catch (e) {
  logError('the bonds hook', e);
}
