// Story Illustrator – NovelAI User Script (part 1 of 2)
// --------------------------------------------------------------
// Reads the latest paragraphs of the story, turns them into an image
// prompt (scene + one prompt per character) and opens a "🎨 Illustration"
// window with the request. The companion Violentmonkey script
// ("NovelAI Illustration Renderer") generates the image and shows it in
// that window. Nothing is ever written into the story.
//
// Install: NovelAI → User Scripts (Alt+X) → New script → paste this.
// Make it an *Account script* if you want it in every story.
// --------------------------------------------------------------

const MARKER_RE = /^\s*\[\[illustration:[a-z0-9]+\]\]/;

// Splits a paragraph into the marker itself and any story text that got attached after it
// (this happens when the AI continues writing in the marker's paragraph).
function splitMarker(text: string): { head: string; rest: string } | null {
  const m = /^\s*\[\[illustration:[a-z0-9]+\]\]\s*/i.exec(text || '');
  if (!m) return null;
  let i = m[0].length;
  if (text[i] !== '{') return { head: text.slice(0, i).trimEnd(), rest: text.slice(i) };
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) { i++; break; }
    }
  }
  return { head: text.slice(0, i), rest: text.slice(i) };
}

// Image models shown in the dropdown: [model id, name]
const IMAGE_MODELS: [string, string][] = [
  ['nai-diffusion-5-full', 'V5 Full'],
  ['nai-diffusion-5-curated', 'V5 Curated'],
  ['nai-diffusion-4-5-full', 'V4.5 Full'],
  ['nai-diffusion-4-5-curated', 'V4.5 Curated'],
  ['nai-diffusion-4-full', 'V4 Full'],
  ['nai-diffusion-4-curated', 'V4 Curated'],
  ['nai-diffusion-3', 'V3 Anime'],
  ['nai-diffusion-furry-3', 'V3 Furry'],
  ['custom', 'Custom (type the id below)'],
];

// Image sizes shown in the dropdown: [id, name, width, height]
// "Normal" sizes are the ones that stay free for Opus; bigger sizes cost Anlas.
const IMAGE_SIZES: [string, string, number, number][] = [
  ['portrait', 'Portrait (832×1216)', 832, 1216],
  ['landscape', 'Landscape (1216×832)', 1216, 832],
  ['square', 'Square (1024×1024)', 1024, 1024],
  ['portrait-large', 'Portrait Large (1024×1536)', 1024, 1536],
  ['landscape-large', 'Landscape Large (1536×1024)', 1536, 1024],
  ['square-large', 'Square Large (1472×1472)', 1472, 1472],
  ['portrait-small', 'Portrait Small (512×768)', 512, 768],
  ['landscape-small', 'Landscape Small (768×512)', 768, 512],
  ['square-small', 'Square Small (640×640)', 640, 640],
  ['wallpaper-portrait', 'Wallpaper Portrait (1088×1920)', 1088, 1920],
  ['wallpaper-landscape', 'Wallpaper Landscape (1920×1088)', 1920, 1088],
];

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

async function imageModelId(): Promise<string> {
  const m = String(await setting('il-imageModel')).trim();
  if (m !== 'custom') return m;
  const custom = String(await setting('il-customModel')).trim();
  if (!custom) throw new Error('Image model is set to Custom, but the custom model id is empty.');
  return custom;
}

async function imageSize(): Promise<{ w: number; h: number }> {
  const id = String(await setting('il-size'));
  const found = IMAGE_SIZES.find(([sid]) => sid === id) || IMAGE_SIZES[0];
  return { w: found[2], h: found[3] };
}

async function status(text: string) {
  try { api.v1.log('[Illustrator] ' + text); } catch (_) { /* ignore */ }
  lastStatus = text;
  try { await api.v1.ui.updateParts([{ id: 'il-status', text } as any]); } catch (_) { /* status line is optional */ }
  try { await api.v1.ui.updateParts([{ id: 'il-win-status', text } as any]); } catch (_) { /* window may be closed */ }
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

// Where in the story text the last image was made (-1 if unknown).
async function lastImagePosition(full: string, markKey = 'il-imageMark'): Promise<number> {
  const mark = await presetGetValue(markKey, null);
  if (!mark || !mark.tail) return -1;
  const { out, map } = normalizeWithMap(full);
  for (const len of [300, 150, 70, 35]) {
    const tail = String(mark.tail).slice(-len);
    if (tail.length < Math.min(len, 20)) continue;
    const at = out.lastIndexOf(tail);
    if (at < 0) continue;
    const endNorm = at + tail.length;
    return endNorm >= map.length ? full.length : map[endNorm];
  }
  return -1;
}

// Remember: an image was just made from the story up to here.
async function markImageMade(markKey = 'il-imageMark') {
  try {
    const full = (await storyLines()).join('\n');
    if (full) await presetSetValue(markKey, { tail: normalizeWithMap(full).out.slice(-300) });
  } catch (e) {
    logError('remembering where the last image was made', e);
  }
}

let lastNewText = ''; // only the new part (used for the visual-novel text)

async function readStory(markKey = 'il-imageMark'): Promise<string> {
  const lines = await storyLines();
  const full = lines.join('\n');
  const lastParagraphs = async () => {
    const n = Number(await setting('il-paragraphs')) || 3;
    let text = lines.slice(-n).join('\n');
    const max = Number(await setting('il-maxChars')) || 1500;
    if (text.length > max) text = text.slice(text.length - max);
    return text.trim();
  };
  lastNewText = '';
  if ((await setting('il-readSince')) === false) return lastParagraphs();

  const pos = await lastImagePosition(full, markKey);
  let fresh = pos >= 0 ? full.slice(pos).trim() : '';
  if (!fresh) return lastParagraphs(); // first image, story changed, or nothing new yet
  if (fresh.length > 8000) fresh = fresh.slice(fresh.length - 8000);
  lastNewText = fresh;

  // A little of what came before, so short new text still makes sense (who "he" is, where they are).
  let before = full.slice(0, pos).trim();
  const contextParas = before.split('\n').slice(-2).join('\n');
  before = contextParas.length > 700 ? contextParas.slice(contextParas.length - 700) : contextParas;
  return (before
    ? '[EARLIER – already illustrated, only for context]\n' + before + '\n\n[NEW SINCE THE LAST IMAGE – illustrate this]\n'
    : '') + fresh;
}

// ---------------------------------------------------------------
// Prompt building
// ---------------------------------------------------------------
function cleanTags(s: string): string {
  return String(s || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^\s*(tags|prompt)\s*:\s*/i, '')
    .replace(/[\r\n]+/g, ', ')
    .replace(/\s*,\s*(,\s*)+/g, ', ')
    .replace(/^[\s,"']+|[\s,"']+$/g, '')
    .trim();
}

// ---------------------------------------------------------------
// Lorebook: find the characters that appear in the passage
// 👗 An outfit is clothes and worn accessories only. The AI sometimes puts the character's looks in it too ("long blue
// hair, green eyes, cat ears, school uniform"), which the Look field already holds – those tags are taken out here.
// Accessories worn on the body stay ("hair ribbon", "eyepatch", "cat ear headband", "earrings").
const BODY_TAG = /\b(\d*(girl|boy|other)s?|solo|hair|haired|bangs|fringe|ponytail|twintails|pigtails|braids?|braided|ahoge|sidelocks|hair ?bun|eyes|eyed|pupils|eyelashes|eyebrows|heterochromia|skin|skinned|tanned|pale|freckles|ears?|tail|horns?|wings?|fangs?|muzzle|snout|fur|furry|scales|breasts?|cleavage|chest|abs|muscular|muscles|slim|slender|petite|curvy|plump|chubby|thin|skinny|thick thighs|wide hips|tall|short stature|body|figure|build|face|facial|lips|nose|beard|mustache|moustache|stubble|scars?|tattoos?|birthmark|mole|young|old|adult|teen(age)?|child|elderly|aged|mature|\d+s|years? old|cat ?girl|fox ?girl|wolf ?girl|dog ?girl|bunny ?girl|kemonomimi|elf|elven|dwarf|demon|vampire|human)\b/i;
const WORN_TAG = /(ribbon|bow|band|clip|pin|ornament|scrunchie|flower|hat|cap\b|hood|helmet|crown|tiara|veil|bonnet|headwear|headdress|headgear|earring|piercing|eyepatch|patch|glasses|eyewear|goggles|mask|monocle|blindfold|makeup|lipstick|eyeshadow|nail polish|choker|collar|necklace|pendant|scarf|cover|wrap|warmer|gloves?|jewel|accessor|sleeves?|strap|harness|armor|armour|shoes|boots|socks|stockings|pantyhose|tights|bandage|cloth|clothes|clothing|dress|shirt|robe|cloak|coat|jacket|uniform|outfit|costume|kimono|apron|vest|skirt|pants|shorts|bikini|swimsuit|leotard|bodysuit|corset|belt|bra\b|panties|underwear|lingerie|sweater|hoodie|tunic|gown|suit|tie\b|wear|worn)/i;
function outfitOnly(outfit: string, look?: string): string {
  const inLook = new Set(String(look || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean));
  return String(outfit || '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t && !inLook.has(t.toLowerCase()) && (WORN_TAG.test(t) || !BODY_TAG.test(t)))
    .join(', ');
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
    if (!e || e.enabled === false || !String(e.text || '').trim()) continue;
    const text = String(e.text).trim();
    const cname = catName.get(e.category) || '';
    const name = String(e.displayName || (e.keys && e.keys[0]) || 'Unnamed').trim();
    out.push({ name, keys: [...(e.keys || []), name], text, kind: loreKind(text, cname), category: e.category, categoryName: cname });
  }
  return out;
}

// Locations and world entries, for context (Lorebook Builder "Locations" / "World").
async function lorePlaces(): Promise<LoreAny[]> {
  return (await readLorebook()).filter((e) => e.kind === 'location');
}
async function loreWorld(): Promise<LoreAny[]> {
  return (await readLorebook()).filter((e) => e.kind === 'world');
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

// ---------------------------------------------------------------
// Prompt text format (what you see and edit in "Last prompt"):
//
//   Scene: 2girls, forest clearing, sunset, from side
//   Character: girl, cat girl, blue hair, yellow eyes, white dress, smiling
//   Character: girl, red hair, armor, holding sword
//   Undesired: helmet          <- optional, belongs to the character above it
//
// Without "Scene:" / "Character:" lines the whole text is one prompt.
// ---------------------------------------------------------------
type CharPrompt = { p: string; u: string; x?: number; y?: number };
type ParsedPrompt = { base: string; chars: CharPrompt[] };

function parsePromptText(text: string): ParsedPrompt {
  const lines = String(text || '').split(/\r?\n/);
  if (!lines.some((l) => /^\s*(scene|base[^:]*|character[^:]*)\s*:/i.test(l))) {
    return { base: text.trim(), chars: [] };
  }
  let base = '';
  const chars: CharPrompt[] = [];
  for (const line of lines) {
    const m = /^\s*([a-z][^:]{0,40}?)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const label = m[1].toLowerCase();
    const value = m[2].trim();
    const isUc = /(^|\s)(uc|undesired|negative)(\s|$)/.test(label) || label.startsWith('undesired');
    if (isUc) {
      if (chars.length) chars[chars.length - 1].u = value;
    } else if (label.startsWith('scene') || label.startsWith('base')) base = value;
    else if (label.startsWith('character') && value) chars.push({ p: value, u: '' });
  }
  return { base, chars };
}

function formatPromptText(base: string, chars: CharPrompt[]): string {
  if (!chars.length) return base;
  let out = 'Base Prompt: ' + base;
  chars.forEach((c, i) => {
    out += '\nCharacter ' + (i + 1) + ': ' + c.p;
    if (c.u) out += '\nCharacter ' + (i + 1) + ' UC: ' + c.u;
  });
  return out;
}

const stripEmphasis = (t: string) => t.replace(/[{}\[\]]/g, ''); // braces/brackets are NovelAI emphasis syntax

// What the Base Prompt may contain – like NovelAI's image page, characters live only in their own boxes.
const BASE_RULE =
  'tags for the Base Prompt: ONLY the environment of the Location (never a different place than the Location says), showing the same spot as the Composition ' +
  '(if they sit on a couch watching TV: couch, television – not a dining table) – background, objects, time of day, ' +
  'weather, lighting, mood, camera angle / framing. NO characters at all: no 1girl / 2boys / solo, no names, ' +
  'no appearance, no clothing, no poses, no actions, no expressions';

const PER_CHARACTER_SYSTEM =
  "You turn story passages into prompts for NovelAI's image generator. It has a Base Prompt for the scene " +
  'and a separate prompt box for every character. Characters must never appear in the Base Prompt. ' +
  'Write only comma-separated tags, never sentences.';

const COUNT_TAG = /^(\d+\+?\s*(girls?|boys?|others?|people|persons?)|solo( focus)?|multiple (girls|boys|others|people)|group|couple|duo|trio)$/i;

// Removes anything about characters that slipped into the Base Prompt.
function baseOnly(base: string, names: string[]): string {
  const nameRes = names.filter((n) => n && n.trim()).map((n) => n.trim().toLowerCase());
  return base
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t && !COUNT_TAG.test(t) && !nameRes.some((n) => keyMatches(n, t)))
    .join(', ');
}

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
  // ✂ Don't start an answer that will be cut off: ask for most of what the call may use (at least 100 tokens).
  const wantTokens = Number(params && params.max_tokens) || 100;
  // (The layered view's line tags keep the old rule – that view is left as it is.)
  const need = step === 'Line tags' ? Math.min(wantTokens, 100) : Math.min(wantTokens, Math.max(100, Math.ceil(wantTokens * 0.7)));
  if (before !== null && before < need) {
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
// 🪶 When the full plan no longer fits in the AI tokens left but the light one does, use the light plan this once.
async function planFits(light: boolean, fullMax: number, lightMax: number): Promise<boolean> {
  if (light) return true;
  const left = await allowedOutput();
  if (left !== null && left < Math.ceil(fullMax * 0.7) && left >= Math.ceil(lightMax * 0.7)) {
    await status('🪶 Only ' + left + ' AI tokens left – using the light plan this time.');
    return true;
  }
  return false;
}

// ✂ Was the answer cut off by the token limit? The last character's block ends with its Interaction line.
async function answerCutOff(response: any, raw: string): Promise<boolean> {
  const c = response && response.choices && response.choices[0];
  if (c && (c.finish_reason === 'length' || c.finishReason === 'length')) return true;
  let top = 0;
  for (const line of raw.split(/\r?\n/)) {
    const m = /^\s*\**(?:in\s*shot|position|doing|action|interaction|guide)\s*(\d+)\**\s*:/i.exec(line);
    if (m) top = Math.max(top, Number(m[1]));
  }
  if (!top || new RegExp('^\\s*\\**interaction\\s*' + top + '\\**\\s*:', 'im').test(raw)) return false;
  const left = await allowedOutput();
  return left !== null && left <= 10; // the block is unfinished AND the allowance ran dry
}
function cutOffError(): Error {
  return new Error('The AI ran out of tokens in the middle of its answer, so nothing was changed. ' +
    'Tokens come back about 4 minutes after they were used – try again then, or use the 🪶 light plan.');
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

async function buildPrompt(story: string): Promise<string> {
  await aiFillSceneAndActions(story);
  return composeFinalPrompt();
}

// Joins tag lists, dropping empty and repeated tags.
function mergeTags(parts: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    for (const t of String(part || '').split(',')) {
      const tag = t.trim();
      if (!tag || seen.has(tag.toLowerCase())) continue;
      seen.add(tag.toLowerCase());
      out.push(tag);
    }
  }
  return out.join(', ');
}

// ---------------------------------------------------------------
// 📍 Place memory. The background of a place (the Base tags without time of day, weather and light) is kept per story
// under the place's name – the map's place when you went there on the map, else the Location text. On later pictures
// there the AI is given that background and only writes what differs. Saves the Base line on most pictures.
// ---------------------------------------------------------------
type PlaceMem = { n: string; loc: string; base: string; now: string; at: number };
const NOW_TAG = new RegExp('\\b(night|midnight|evening|dusk|sunset|twilight|dawn|sunrise|morning|noon|midday|afternoon|day|daytime|daylight|sun|sunlight|sunny|sunbeams?|' +
  'moon|moonlight|moonlit|stars?|starry|starlight|dark|darkness|dim|dimly|bright|candlelight|firelight|torchlight|lamplight|lantern light|lighting|lit|backlighting|' +
  'shadows?|light|rain|raining|rainy|storm|stormy|thunder|lightning|snow|snowing|snowy|snowfall|fog|foggy|mist|misty|clouds?|cloudy|overcast|clear sky|' +
  'wind|windy|golden hour|blue hour|atmosphere|mood|tense|cozy|peaceful|eerie|ominous|romantic|chaotic|quiet|crowded|empty)\\b', 'i');
const placeKeyOf = (t: any) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 80);
async function placeMemAll(): Promise<{ [k: string]: PlaceMem }> {
  const v = await presetGetValue('il-places', {});
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
async function currentPlaceKey(): Promise<string> {
  return placeKeyOf(String((await presetGetValue('il-mapPlace', '')) || '') || String((await setting('il-location')) || ''));
}
async function placeKnown(): Promise<PlaceMem | null> {
  if ((await setting('il-placeMemory')) === false) return null;
  const k = await currentPlaceKey();
  if (!k) return null;
  const m = (await placeMemAll())[k];
  if (!m) return null;
  const base = dropFiller(m.base); // a "same" kept by an older version is not part of the place
  return base ? { ...m, base, now: dropFiller(m.now) } : null;
}
// Words the AI writes to say "nothing changed" ("same", "unchanged", "none") – answers to us, never image tags.
const FILLER_TAG = /^(same|the same|same place|same location|same as before|as before|unchanged|no change|no changes|none|nothing|n\/a|na|-|—|–|\.\.\.|…)$/i;
const tagList = (t: string) => String(t || '').split(',').map((x) => x.trim()).filter((x) => x && !FILLER_TAG.test(x.replace(/[.!]+$/, '')));
const dropFiller = (t: string) => tagList(t).join(', ');
// Rooms and areas: when the AI's "what differs" names one that the remembered background does not have, the scene has
// moved inside the place (from the dining table to the living room) – the old background must not be mixed in.
const ROOM_TAG = /\b(living room|bedroom|kitchen|dining room|bathroom|bath|hallway|corridor|entrance|office|study|library|basement|attic|cellar|balcony|garden|backyard|yard|porch|veranda|rooftop|roof|garage|lobby|hall|courtyard|staircase|stairs|classroom|infirmary|cell|dungeon|throne room|bar counter|stage|backstage|kitchen|pantry|storeroom|workshop|stable|street|alley|plaza|market|forest|beach|shore|cave|bridge|couch|sofa|bed|desk)\b/i;
function movedRoom(differs: string[], known: string): boolean {
  const k = String(known || '').toLowerCase();
  return differs.some((t) => { const m = ROOM_TAG.exec(t); return !!m && !k.includes(m[1].toLowerCase()); });
}
// After a picture was planned: keep what the place looks like. `full` is a whole Base; `now` only what differs today.
async function rememberPlace(full: string | null, now: string | null) {
  try {
    await presetSetValue('il-placeHint', null);
    await presetSetValue('il-mapPlaceFresh', false);
    if ((await setting('il-placeMemory')) === false) return;
    const k = await currentPlaceKey();
    if (!k) return;
    const all = await placeMemAll();
    const old = all[k];
    const loc = String((await setting('il-location')) || '').trim();
    const name = String((await presetGetValue('il-mapPlace', '')) || '') || loc;
    if (full !== null) {
      const tags = tagList(full);
      const stay = tags.filter((t) => !NOW_TAG.test(t)), pass = tags.filter((t) => NOW_TAG.test(t));
      if (!stay.length) return; // nothing lasting to remember
      all[k] = { n: name, loc, base: stay.join(', '), now: pass.join(', '), at: Date.now() };
    } else if (old) {
      all[k] = { ...old, loc: loc || old.loc, base: dropFiller(old.base), now: dropFiller(now !== null ? now : old.now), at: Date.now() };
    } else return;
    const keys = Object.keys(all);
    if (keys.length > 60) for (const dead of keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0)).slice(0, keys.length - 60)) delete all[dead];
    await presetSetValue('il-places', all);
  } catch (e) { logError('remembering the place', e); }
}
// 🗺 You went to a place on the map. A place seen before brings its location and background back at once;
// a new one is learned with the next picture.
async function arriveAt(raw: any) {
  const name = String((raw && raw.name) || '').replace(/\s+/g, ' ').trim().slice(0, 70);
  if (!name) return;
  const d = String((raw && raw.d) || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  await presetSetValue('il-mapPlace', name);
  await presetSetValue('il-mapPlaceFresh', true);
  const mem = (await setting('il-placeMemory')) === false ? null : (await placeMemAll())[placeKeyOf(name)];
  if (mem && mem.loc && dropFiller(mem.base)) {
    if ((await setting('il-autoLocation')) !== false) await api.v1.storage.set('il-location', dropFiller(mem.loc));
    await api.v1.storage.set('il-scene', dropFiller([mem.base, mem.now].filter(Boolean).join(', ')));
    await presetSetValue('il-placeHint', { name, d, known: true });
    await status('📍 ' + name + ' – its background is remembered from your last visit (fewer AI tokens).');
  } else {
    await presetSetValue('il-placeHint', { name, d, known: false });
    await status('📍 ' + name + ' – its background is learned with the next picture and remembered.');
  }
  await refreshReviewWindow();
}

async function locationHint(): Promise<string> {
  const loc = String((await setting('il-location')) || '').trim();
  return loc ? 'Location (already decided – do not repeat it in the Base Prompt): ' + loc + '\n\n' : '';
}

// ---------------------------------------------------------------
// "Who is in it" – a fixed cast chosen by you
// ---------------------------------------------------------------
const MAX_SLOTS = 6;
type CastMember = {
  name: string; prompt: string; outfit: string; action: string; interaction: string; target: string;
  append: boolean; uc: string; auto: boolean; extra: string;
  doing?: string; pos?: string; inshot?: boolean; // 🎬 from the director step
};
const emptySlot = (): CastMember => ({
  name: '', prompt: '', outfit: '', action: '', interaction: '', target: '', append: true, uc: '', auto: false, extra: '',
});
const sk = (i: number, field: string) => 'il-slot' + i + '-' + field;

async function slotCount(): Promise<number> {
  return Math.max(0, Math.min(MAX_SLOTS, Number(await api.v1.storage.getOrDefault('il-slotCount', 0)) || 0));
}

async function readSlot(i: number): Promise<CastMember> {
  const g = (f: string, d: any) => api.v1.storage.getOrDefault(sk(i, f), d);
  return {
    name: String((await g('name', '')) || '').trim(),
    prompt: String((await g('prompt', '')) || '').trim(),
    outfit: String((await g('outfit', '')) || '').trim(),
    action: String((await g('action', '')) || '').trim(),
    interaction: String((await g('interaction', '')) || '').trim(),
    target: String((await g('target', '')) || '').trim(),
    extra: String((await g('extra', '')) || '').trim(),
    append: (await g('append', true)) !== false,
    uc: String((await g('uc', '')) || '').trim(),
    auto: (await g('auto', false)) === true,
    doing: String((await g('doing', '')) || '').trim(),
    pos: String((await g('pos', '')) || '').trim(),
    inshot: (await g('inshot', true)) !== false,
  };
}

// 👗 Per character: a lock on the outfit and a short note that tells the AI what they wear when
// ("athletic – gym clothes outside"). Remembered by name, so they come back when the character does.
type OutfitRule = { n: string; l: boolean };
async function outfitRuleMap(): Promise<{ [name: string]: OutfitRule }> {
  const v = await api.v1.storage.getOrDefault('il-outfitRules', {});
  return v && typeof v === 'object' ? (v as any) : {};
}
async function outfitRuleOf(name: string): Promise<OutfitRule> {
  const r = (await outfitRuleMap())[String(name || '').trim().toLowerCase()];
  return { n: r ? String(r.n || '') : '', l: !!(r && r.l) };
}
// The note the AI gets: the one typed in the character card, or else the "Outfit note:" line of the lorebook entry
// (Lorebook Builder writes that line).
function loreOutfitNote(name: string): string {
  const c = findLore(loreChars, name);
  const m = c ? /^\s*outfit note\s*:\s*(.+)$/im.exec(c.text || '') : null;
  return m ? m[1].trim() : '';
}
async function outfitNoteFor(name: string): Promise<string> {
  return (await outfitRuleOf(name)).n || loreOutfitNote(name);
}
// Saves what was typed / ticked in the character cards; a card whose name changed gets that character's saved rule.
async function syncOutfitRules() {
  const map = await outfitRuleMap();
  let dirty = false;
  const n = await slotCount();
  for (let i = 0; i < n; i++) {
    const key = String((await api.v1.storage.getOrDefault(sk(i, 'name'), '')) || '').trim().toLowerCase();
    if (!key) continue;
    const note = String((await api.v1.storage.getOrDefault(sk(i, 'onote'), '')) || '').trim();
    const lock = (await api.v1.storage.getOrDefault(sk(i, 'olock'), false)) === true;
    const loadedFor = String((await api.v1.storage.getOrDefault(sk(i, 'orFor'), '')) || '');
    if (loadedFor !== key && map[key]) {
      await api.v1.storage.set(sk(i, 'onote'), map[key].n || '');
      await api.v1.storage.set(sk(i, 'olock'), !!map[key].l);
    } else {
      const old = map[key];
      if (!note && !lock) { if (old) { delete map[key]; dirty = true; } }
      else if (!old || old.n !== note || !!old.l !== lock) { map[key] = { n: note, l: lock }; dirty = true; }
    }
    if (loadedFor !== key) await api.v1.storage.set(sk(i, 'orFor'), key);
  }
  if (dirty) await api.v1.storage.set('il-outfitRules', map);
}

async function writeSlot(i: number, m: CastMember) {
  {
    const key = String(m.name || '').trim().toLowerCase();
    const r = await outfitRuleOf(key);
    await api.v1.storage.set(sk(i, 'onote'), key ? r.n : '');
    await api.v1.storage.set(sk(i, 'olock'), key ? r.l : false);
    await api.v1.storage.set(sk(i, 'orFor'), key);
  }
  await api.v1.storage.set(sk(i, 'name'), m.name);
  await api.v1.storage.set(sk(i, 'prompt'), m.prompt);
  await api.v1.storage.set(sk(i, 'outfit'), m.outfit || '');
  await api.v1.storage.set(sk(i, 'action'), m.action || '');
  await api.v1.storage.set(sk(i, 'interaction'), m.interaction || '');
  await api.v1.storage.set(sk(i, 'target'), m.target || '');
  await api.v1.storage.set(sk(i, 'extra'), m.extra || '');
  await api.v1.storage.set(sk(i, 'append'), m.append);
  await api.v1.storage.set(sk(i, 'uc'), m.uc);
  await api.v1.storage.set(sk(i, 'auto'), !!m.auto);
  await api.v1.storage.set(sk(i, 'doing'), m.doing || '');
  await api.v1.storage.set(sk(i, 'pos'), m.pos || '');
  await api.v1.storage.set(sk(i, 'inshot'), m.inshot !== false);
}

async function readCast(): Promise<CastMember[]> {
  const n = await slotCount();
  const out: CastMember[] = [];
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (m.prompt) out.push(m);
  }
  return out;
}

// ---------------------------------------------------------------
// Final prompt = Location + Scene (Base Prompt) + one prompt per character
// (look + outfit + action + interaction). Rebuilt whenever a field changes.
// ---------------------------------------------------------------
const cleanVerb = (v: string) =>
  cleanTags(stripEmphasis(String(v || ''))).replace(/^(source|target|mutual)#/i, '').trim();

// target field: "" | "to:<name>" | "mutual:<name>"
function parseTarget(t: string): { kind: string; name: string } | null {
  const m = /^(to|mutual):(.+)$/.exec(String(t || ''));
  return m ? { kind: m[1], name: m[2].trim() } : null;
}

function escapeMd(t: string): string {
  return t.replace(/([\\`*_\[\]<>|])/g, '\\$1');
}

function finalMarkdown(text: string): string {
  if (!text) return '_(empty – fill in the fields above)_';
  return text.split('\n').map((l) => {
    const m = /^([^:]{1,30}):\s*(.*)$/.exec(l);
    return m ? '**' + escapeMd(m[1]) + ':** ' + escapeMd(m[2]) : escapeMd(l);
  }).join('\n\n');
}

// 🎬 Where a character stands in the picture (NovelAI V4+ character positions, 0.1–0.9).
const POS_X: { [k: string]: number } = { 'far left': 0.1, left: 0.3, center: 0.5, right: 0.7, 'far right': 0.9 };

// ✍️ How the image prompt is written – both chosen in the settings:
//   style: 'tags' (comma-separated tags only), 'mixed' (tags plus one sentence for the picture and one per character)
//          or 'natural' (the picture, the place and each character's action in plain English sentences). Looks, outfits,
//          your prefix and suffix stay tags in every style.
//   length: how much the AI writes in the first place – 'short', 'medium' or 'detailed'. Nothing is cut afterwards.
//   The amounts follow NAI Studio's Scene Creator; V5 Full reads about three times as much prompt as the other models,
//   so it gets the full amounts and the others a little less (their prompts are cut off after ~512 tokens).
type PromptShape = { style: string; len: string; base: string; action: string; expr: string; words: string; setting: boolean };

// ✏️ Editable presets. Each model's quality tags and negative presets (NovelAI's own, the same as in the renderer and NAI Studio)
// and the three detail levels can be changed in ✏️ Edit presets; only what differs from the default is stored (account-wide).
type ModelPreset = { re: RegExp; name: string; q: string; heavy: string; light: string };
const MODEL_PRESETS: ModelPreset[] = [
  { re: /^nai-diffusion-5/, name: "V5", q: "very aesthetic, masterpiece, no text", heavy: "nsfw, lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page", light: "nsfw, lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts, 0::ai-generated::" },
  { re: /^nai-diffusion-4-5-curated/, name: "V4.5 Curated", q: "location, masterpiece, no text, -0.8::feet::, rating:general", heavy: "blurry, lowres, upscaled, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, negative space, blank page", light: "blurry, lowres, upscaled, artistic error, scan artifacts, jpeg artifacts, logo, too many watermarks, negative space, blank page" },
  { re: /^nai-diffusion-4-5/, name: "V4.5 Full", q: "location, very aesthetic, masterpiece, no text", heavy: "nsfw, lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page", light: "nsfw, lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, multiple views, very displeasing, too many watermarks, negative space, blank page" },
  { re: /^nai-diffusion-4-curated/, name: "V4 Curated", q: "rating:general, amazing quality, very aesthetic, absurdres", heavy: "blurry, lowres, error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, logo, dated, signature, multiple views, gigantic breasts", light: "blurry, lowres, error, worst quality, bad quality, jpeg artifacts, very displeasing, logo, dated, signature" },
  { re: /^nai-diffusion-4/, name: "V4 Full", q: "no text, best quality, very aesthetic, absurdres", heavy: "nsfw, blurry, lowres, error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, multiple views, logo, too many watermarks, white blank page, blank page", light: "nsfw, blurry, lowres, error, worst quality, bad quality, jpeg artifacts, very displeasing, white blank page, blank page" },
  { re: /^nai-diffusion-(furry-3|3-furry)/, name: "V3 Furry", q: "{best quality}, {amazing quality}", heavy: "nsfw, {{worst quality}}, [displeasing], {unusual pupils}, guide lines, {{unfinished}}, {bad}, url, artist name, {{tall image}}, mosaic, {sketch page}, comic panel, impact (font), [dated], {logo}, ych, {what}, {where is your god now}, {distorted text}, repeated text, {floating head}, {1994}, {widescreen}, absolutely everyone, sequence, {compression artifacts}, hard translated, {cropped}, {commissioner name}, unknown text, high contrast", light: "nsfw, {worst quality}, guide lines, unfinished, bad, url, tall image, widescreen, compression artifacts, unknown text" },
  { re: /^nai-diffusion-3/, name: "V3 Anime", q: "best quality, amazing quality, very aesthetic, absurdres", heavy: "nsfw, lowres, {bad}, error, fewer, extra, missing, worst quality, jpeg artifacts, bad quality, watermark, unfinished, displeasing, chromatic aberration, signature, extra digits, artistic error, username, scan, [abstract]", light: "nsfw, lowres, jpeg artifacts, worst quality, watermark, blurry, very displeasing" },
];
function presetOf(model: string): ModelPreset | null { return MODEL_PRESETS.find((p) => p.re.test(model)) || null; }
async function presetTexts(model: string): Promise<{ name: string; q: string; heavy: string; light: string } | null> {
  const p = presetOf(model);
  if (!p) return null;
  const own = ((await api.v1.storage.getOrDefault('il-presets', {})) || {})[p.name] || {};
  const pick = (k: 'q' | 'heavy' | 'light') => (typeof own[k] === 'string' ? own[k] : p[k]);
  return { name: p.name, q: pick('q'), heavy: pick('heavy'), light: pick('light') };
}
type DetailLevel = { big: string; small: string; act: string; expr: string; words: string };
const DETAIL_DEFAULTS: { [k: string]: DetailLevel } = {
  short: { big: '12-20', small: '10-15', act: '4-6', expr: '1-2', words: '6-12' },
  medium: { big: '25-40', small: '18-28', act: '5-9', expr: '1-4', words: '10-20' },
  detailed: { big: '45-70', small: '30-45', act: '8-12', expr: '1-4', words: '20-35' },
};
const STYLE_NAMES: [string, string][] = [['tags', 'Tags only'], ['mixed', 'Tags + short description'], ['natural', 'Natural language']];
const DETAIL_WHAT: { [k: string]: string } = { short: 'only what matters most', medium: '', detailed: 'the place, background objects, light, weather, composition and mood in detail' };
function rangeText(r: string): string {
  const [a, b] = String(r).split('-');
  return (b ? a + ' to ' + b : a) + (a === '1' && !b ? ' tag' : ' tags');
}
async function promptShape(): Promise<PromptShape> {
  const style = String(await setting('il-promptStyle')) || 'mixed';
  const len = String(await setting('il-promptLength')) || 'medium';
  let big = false;
  try { big = /^nai-diffusion-5-full/.test(await imageModelId()); } catch (_) { /* custom model without an id */ }
  const L = (['short', 'medium', 'detailed'].includes(len) ? len : 'medium') as 'short' | 'medium' | 'detailed';
  const d = DETAIL_DEFAULTS[L];
  const pic = big ? d.big : d.small;
  return {
    style: ['tags', 'mixed', 'natural'].includes(style) ? style : 'mixed',
    len: L,
    base: rangeText(pic) + (DETAIL_WHAT[L] ? ' – ' + DETAIL_WHAT[L] : ''),
    action: rangeText(d.act),
    expr: rangeText(d.expr),
    words: rangeText(d.words).replace(/tags?$/, d.words === '1' ? 'word' : 'words'),
    setting: style === 'natural',
  };
}

// 📏 Prompt length. NovelAI V4/V4.5 read about 512 T5 tokens for the base prompt and all character prompts together and
// cut off the rest. The length is shown under the final prompt (an estimate); nothing is ever left out.
function promptTokens(t: string): number {
  let n = 0;
  for (const w of String(t || '').match(/[A-Za-z]+|\d+|[^\sA-Za-z\d]/g) || []) n += /^[A-Za-z]+$/.test(w) ? Math.ceil(w.length / 6) : 1;
  return n;
}
async function promptBudget(model: string): Promise<{ max: number }> {
  return { max: /^nai-diffusion-5-full/.test(model) ? 1471 : /^nai-diffusion-5/.test(model) ? 703 : /^nai-diffusion-3/.test(model) ? 225 : 512 };
}
const splitTags = (s: string) => String(s || '').split(',').map((t) => t.trim()).filter(Boolean);

// 👥 The subject count goes first in the Base Prompt, as NovelAI's own prompts do: 1girl, solo / 2girls / 1boy, 1girl …
// (read from the first tag of each character's look: 1girl, 1boy or 1other)
function subjectCount(looks: string[]): string {
  if (!looks.length) return '';
  let g = 0, b = 0, o = 0;
  for (const l of looks) {
    const t = splitTags(l).map((x) => x.toLowerCase());
    if (t.some((x) => /^1?(girl|woman)$/.test(x))) g++;
    else if (t.some((x) => /^1?(boy|man)$/.test(x))) b++;
    else o++;
  }
  const one = (n: number, w: string) => (!n ? '' : n === 1 ? '1' + w : (n >= 6 ? '6+' : n) + w + 's');
  const tags = [one(g, 'girl'), one(b, 'boy'), one(o, 'other')].filter(Boolean);
  if (looks.length === 1) tags.push('solo');
  return tags.join(', ');
}

async function composeFinalPrompt(): Promise<string> {
  const perCharacter = !!(await setting('il-charPrompts'));
  const v4 = !/^nai-diffusion-3/.test(await imageModelId()); // V4 and newer read sentences and numeric emphasis
  const n = await slotCount();
  const cast: CastMember[] = [];
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (m.inshot === false) continue; // 🎬 not visible in the key moment
    if (m.prompt || m.outfit || m.action) cast.push(m);
  }
  const extra: string[][] = cast.map(() => []);
  const indexOf = (name: string) => cast.findIndex((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
  cast.forEach((c, i) => {
    const verb = cleanVerb(c.interaction);
    if (!verb) return;
    const t = parseTarget(c.target);
    const j = t ? indexOf(t.name) : -1;
    if (!perCharacter || !t || j < 0 || j === i) { extra[i].push(verb); return; }
    if (t.kind === 'mutual') { extra[i].push('mutual#' + verb); extra[j].push('mutual#' + verb); }
    else { extra[i].push('source#' + verb); extra[j].push('target#' + verb); }
  });
  // Action first and a little stronger, then the plain-words sentence, then looks – the pose must win over the description.
  const ps = await promptShape(); // ✍️ tags, mixed or natural (natural and mixed need V4 or newer)
  const style = v4 ? ps.style : 'tags';
  const studio = String(await setting('il-plan')) === 'studio'; // 🎬 like NAI Studio: look, outfit, then the action, no extra weight
  const parts = cast.map((c, i) => {
    const action = cleanTags(stripEmphasis(c.action));
    if (studio) return { strong: '', doing: '', verbs: extra[i], look: splitTags(c.prompt), outfit: splitTags(c.outfit), more: [...splitTags(cleanTags(stripEmphasis(c.extra))), ...splitTags(action)] };
    // natural: the character's sentence carries the action (its tags only when there is no sentence)
    const said = style === 'natural' && c.doing ? c.doing : '';
    return {
      strong: said ? '1.15::' + said + '::' : action ? (v4 ? '1.15::' + action + '::' : '{' + action + '}') : '',
      doing: style === 'mixed' && c.doing ? c.doing : '',
      verbs: extra[i],
      look: splitTags(c.prompt),
      outfit: splitTags(c.outfit),
      more: splitTags(cleanTags(stripEmphasis(c.extra))),
    };
  });
  // Positions: the director's choice; characters without one go to the free spots, spread across the picture.
  const xs: (number | null)[] = cast.map((c) => (c.pos && POS_X[c.pos] !== undefined ? POS_X[c.pos] : null));
  if (xs.some((x) => x !== null) && xs.some((x) => x === null)) {
    const free = [0.5, 0.3, 0.7, 0.1, 0.9].filter((x) => !xs.includes(x));
    for (let k = 0; k < xs.length; k++) if (xs[k] === null) xs[k] = free.length ? free.shift()! : 0.5;
  }
  await api.v1.storage.set('il-lastPositions', JSON.stringify(xs));

  const location = dropFiller(cleanTags(stripEmphasis(String((await setting('il-location')) || ''))));
  const sceneTags = tagList(baseOnly(cleanTags(stripEmphasis(String((await setting('il-scene')) || ''))), cast.map((c) => c.name)));
  const camera = dropFiller(cleanTags(stripEmphasis(String((await setting('il-camera')) || ''))));
  const composition = style !== 'tags' && cast.length ? String((await setting('il-composition')) || '').trim() : '';
  const settingLine = style === 'natural' ? String((await setting('il-setting')) || '').trim() : ''; // the place in plain words
  const prefix = String((await setting('il-prefix')) || '');
  const suffix = String((await setting('il-suffix')) || '');
  const noOne = !cast.length && (await setting('il-noExtras')) !== false;
  const assemble = (): string => {
    const chars: CharPrompt[] = cast.map((c, i) => {
      const p = parts[i];
      const rest = mergeTags([...p.verbs, p.look.join(', '), p.outfit.join(', '), p.more.join(', ')]);
      return { p: [p.strong, p.doing, rest].filter(Boolean).join(', '), u: c.uc };
    });
    // natural: the place in a sentence instead of its tags (the tags stay when the AI gave no sentence)
    let base = [composition, settingLine, mergeTags([camera, location, settingLine ? '' : sceneTags.join(', ')])].filter(Boolean).join(', ');
    let charPrompts = chars;
    if (!perCharacter) {
      base = mergeTags([base, ...chars.map((c) => c.p)]);
      charPrompts = [];
    }
    // Nobody in the scene → ask for pure scenery so the image model doesn't invent people.
    if (noOne) base = mergeTags([base, 'no humans']);
    base = mergeTags([perCharacter && v4 ? subjectCount(cast.map((c) => c.prompt)) : '', prefix, base, suffix]);
    return formatPromptText(base, charPrompts);
  };
  // 📏 the length is only shown: nothing is ever left out (NovelAI cuts the end of a prompt over its limit, so it warns)
  const budget = await promptBudget(await imageModelId());
  const quality = (await setting('il-qualityToggle')) ? 18 : 0; // NovelAI's own quality tags, added when the picture is made
  const size = () => promptTokens(assemble().replace(/^(Base Prompt|Character \d+( UC)?):/gm, '')) + quality;
  const text = assemble();
  const after = size();
  await api.v1.storage.set('il-lastPrompt', text);
  const lenLine = '\n\n📏 _~' + after + ' of ' + budget.max + ' tokens' + (after > budget.max ? ' ⚠️ NovelAI will cut the end off – your suffix first' : '') + '_';
  try { await api.v1.ui.updateParts([{ id: 'il-final', text: finalMarkdown(text) + lenLine } as any]); } catch (_) { /* window closed */ }
  try { await api.v1.ui.updateParts([{ id: 'il-cast-data', text: await castLine() } as any]); } catch (_) { /* window closed */ }
  return text;
}

// ---------------------------------------------------------------
// 🧩 Cast bridge for the Violentmonkey visual novel: it reads the characters from the
// [[illustration-cast]] line and sends edits back through "🧩 Cast edit".
// ---------------------------------------------------------------
// 📖 A tag that is made once and kept inside the story. It tells the renderer for sure which story is open – also when the
// story is empty or its text changes. (Not given when the story's own storage cannot be used: a shared tag would mix stories up.)
async function storyTag(): Promise<string> {
  try {
    let t = String((await api.v1.storyStorage.getOrDefault('il-storyTag', '')) || '');
    if (!t) {
      t = 's' + Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
      await api.v1.storyStorage.set('il-storyTag', t);
    }
    return t;
  } catch (_) { return ''; }
}
let loreAskedAt = 0;
let loreNames: string[] = []; // for the character card: read again now and then, so that a new entry turns up (loreChars stays as it is: the panel's picker counts on its order)
let loreNamesAt = 0;
let lorePicked: any = undefined; // 📖 the lorebook character last asked for from a character card: { id, n, l, o, s } or { id, err }
async function castLine(): Promise<string> {
  if (!loreChars.length && Date.now() - loreAskedAt > 15000) { loreAskedAt = Date.now(); try { loreChars = await listLoreCharacters(); } catch (_) { /* no lorebook */ } }
  if (Date.now() - loreNamesAt > 15000) { loreNamesAt = Date.now(); try { loreNames = (await listLoreCharacters()).map((c) => c.name); } catch (_) { /* keep */ } }
  const n = await slotCount();
  const list: any[] = [];
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (!m.name && !m.prompt) continue;
    list.push({ i, n: m.name, l: m.prompt, o: m.outfit, a: m.action, x: m.interaction, lb: inLorebook(m.name), ol: (await outfitRuleOf(m.name)).l });
  }
  return '[[illustration-cast]] ' + JSON.stringify({
    loc: String((await setting('il-location')) || ''),
    scene: String((await setting('il-scene')) || ''),
    locked: await sceneLocked(),
    c: list,
    w: (await getWardrobe()).map((w) => ({ n: w.name, o: w.outfit, who: w.owner, def: w.def })),
    saved: (await getCharacterPresets()).map((p) => p.name),
    lc: (loreNames.length ? loreNames : loreChars.map((c) => c.name)).slice(0, 80), // 📖 the lorebook's characters, for the 📂 Saved appearances card and the character card
    lp: lorePicked, // 📖 the one chosen in a character card
    sx: await lookExtrasForCast(), // ➕ tags waiting for characters without a saved appearance: [name, tags]
    sl: await savedLooksForCast(), // 📂 their saved appearances, for the 📂 Saved appearances card (as many as fit: this line must stay short)
    hero: await protagonist(), // 🎯 "You are" in the visual novel's Your turn box
    sv: SCRIPT_VERSION,
    md: String((await api.v1.storyStorage.getOrDefault('il-mood', '')) || ''), // 🌗 the mood set in the Author's Note
    sid: await storyTag(), // 📖 which story this is – the renderer keeps maps, scenes and pictures per story by it
    chs: String((castExtra.st && castExtra.st.chs) || ''), // 📖 "save the game now" – a new chapter is being made (Story Tools)
    chap: (castExtra.st && castExtra.st.chap) || undefined, // 📖 this story is a new chapter: take over the saved game (Story Tools)
    bq: ((castExtra.lw && castExtra.lw.bq) || []).slice(-6), // 🏯 ⏳ time read from the story, for the business (Living World)
  });
}

// 📂 [name, look] of the saved characters, whole looks only, as long as they fit in about 3,000 characters.
async function savedLooksForCast(): Promise<string[][]> {
  const out: string[][] = [];
  let room = 3000;
  for (const p of await getCharacterPresets()) {
    const look = String(p.look || '');
    if (look.length + p.name.length + 8 > room) continue;
    room -= look.length + p.name.length + 8;
    out.push([p.name, look]);
  }
  return out;
}
// ➕ Tags added to several characters at once (📂 Saved appearances → the list). For a character with a saved appearance
// they go straight into it. For one without, they wait here by name and are put behind whatever appearance the script
// makes for them later (from the lorebook entry or the story).
const plainTags = (t: any): string[] => String(t || '').split(',').map((x) => x.trim()).filter(Boolean);
function addTags(look: string, tags: string[]): string {
  const have = plainTags(look);
  const low = new Set(have.map((x) => x.toLowerCase()));
  for (const t of tags) if (!low.has(t.toLowerCase())) { have.push(t); low.add(t.toLowerCase()); }
  return have.join(', ');
}
function dropTags(look: string, tags: string[]): string {
  const gone = new Set(tags.map((x) => x.toLowerCase()));
  return plainTags(look).filter((x) => !gone.has(x.toLowerCase())).join(', ');
}
async function getLookExtras(): Promise<Record<string, { n: string; t: string }>> {
  const v = await presetGetValue('il-lookExtras', {});
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
async function withLookExtras(name: string, look: string): Promise<string> {
  const x = (await getLookExtras())[String(name || '').trim().toLowerCase()];
  return x && x.t ? addTags(look, plainTags(x.t)) : look;
}
async function lookExtrasForCast(): Promise<string[][]> {
  const out: string[][] = [];
  let room = 1200;
  for (const x of Object.values(await getLookExtras())) { if (!x || !x.t || x.n.length + x.t.length + 8 > room) continue; room -= x.n.length + x.t.length + 8; out.push([x.n, x.t]); }
  return out;
}
async function batchTags(r: any) {
  const names: string[] = (Array.isArray(r.names) ? r.names : []).map((n: any) => String(n || '').trim()).filter(Boolean).slice(0, 80);
  const add = plainTags(r.add), remove = plainTags(r.remove);
  if (!names.length) { await status('➕ Choose at least one character in the list first.'); return; }
  if (!add.length && !remove.length) { await status('➕ Type the tags first (for example: muscular, fitness).'); return; }
  const change = (look: string) => dropTags(addTags(look, add), remove);
  const list = await getCharacterPresets();
  const extras = await getLookExtras();
  const n = await slotCount();
  let saved = 0, waiting = 0, inScene = false;
  for (const name of names) {
    const key = name.toLowerCase();
    const at = list.findIndex((p) => sameName(p.name, name));
    if (at >= 0) { list[at] = { ...list[at], look: change(list[at].look) }; saved++; }
    else {
      const t = change(extras[key] ? extras[key].t : '');
      if (t) extras[key] = { n: name, t }; else delete extras[key];
      waiting++;
    }
    for (let i = 0; i < n; i++) {
      const m = await readSlot(i);
      if (!sameName(m.name, name) || !m.prompt) continue;
      await writeSlot(i, { ...m, prompt: change(m.prompt), auto: false });
      inScene = true;
    }
  }
  await presetSet('il-characterPresets', list);
  await presetSetValue('il-lookExtras', extras);
  const what = (add.length ? 'added "' + add.join(', ') + '"' : '') + (add.length && remove.length ? ', ' : '') + (remove.length ? 'removed "' + remove.join(', ') + '"' : '');
  await status('➕ ' + names.length + ' character' + (names.length === 1 ? '' : 's') + ': ' + what + '.' +
    (saved ? ' ' + saved + ' saved appearance' + (saved === 1 ? '' : 's') + ' changed.' : '') +
    (waiting ? ' ' + waiting + ' without a saved appearance: the tags are put on when the script makes their appearance.' : ''));
  if (inScene) await composeFinalPrompt();
  await refreshCast();
}

// 📂 Save (or delete) the appearance of a character by name – also one who has not been in a scene yet. When the story
// brings them in, this appearance is used; with an outfit, it becomes their ⭐ default outfit in the 👗 wardrobe.
async function savePresetByName(r: any) {
  const name = String(r.n || '').trim();
  if (!name) { await status('📂 Give the character a name first.'); return; }
  const list = await getCharacterPresets();
  const at = list.findIndex((p) => sameName(p.name, name));
  if (r.del) {
    if (at < 0) { await status('📂 No saved appearance of "' + name + '".'); return; }
    list.splice(at, 1);
    await presetSet('il-characterPresets', list);
    await status('📂 Deleted the saved appearance of "' + name + '".');
    await refreshCast();
    return;
  }
  let look = String(r.l || '').trim();
  const outfit = String(r.o || '').trim();
  if (look) look = await withLookExtras(name, look); // (tags waiting for this character go in too)
  if (!look && at < 0) { await status('📂 Type an appearance for "' + name + '" first.'); return; }
  if (look) {
    const preset: CharacterPreset = { name, look, outfit: '', uc: at >= 0 ? list[at].uc : '' };
    if (at >= 0) list[at] = preset; else list.push(preset);
    await presetSet('il-characterPresets', list);
  }
  if (outfit) await addToWardrobe(name, 'Usual outfit', outfit, true);
  // (if they are in the scene right now, the picture's prompt follows)
  const n = await slotCount();
  let inScene = false;
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (!sameName(m.name, name)) continue;
    await writeSlot(i, { ...m, prompt: look || m.prompt, outfit: outfit || m.outfit, auto: false });
    inScene = true;
  }
  await status('📂 ' + (at >= 0 ? 'Updated' : 'Saved') + ' the appearance of "' + name + '"' + (outfit ? ' with a ⭐ default outfit' : '') +
    (inScene ? '.' : ' – it is used as soon as the story brings them into a scene.'));
  if (inScene) await composeFinalPrompt();
  await refreshCast();
}

// 📖 A character card asks for somebody from the lorebook: their look and usual outfit go back to the card, which fills
// its fields. Nothing in the scene changes before 💾 Save there. A saved appearance wins over the entry, as everywhere.
async function lookFromLorebook(r: any) {
  const id = String(r.id || ''), name = String(r.n || '').trim();
  let out: any;
  try {
    const c = (await listLoreCharacters()).find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!c) out = { id, err: '"' + name + '" is not in the lorebook any more.' };
    else {
      const saved = (await getCharacterPresets()).find((p) => sameName(p.name, c.name) && p.look);
      const look = saved ? saved.look : await withLookExtras(c.name, await cachedAppearance(c));
      out = { id, n: c.name, l: look, o: (await defaultOutfitFor(c.name)) || usualOutfit(c), s: saved ? 1 : 0 };
      await status('📖 ' + c.name + ' was read from the lorebook – press 💾 Save in the character card to use it.');
    }
  } catch (e: any) { out = { id, err: 'The lorebook could not be read: ' + (e && e.message ? e.message : String(e)) }; }
  lorePicked = out;
  await refreshCast();
}

async function applyCastEdit() {
  try {
    const raw = String((await setting('il-castIn')) || '').trim();
    if (!raw) return;
    await api.v1.storage.set('il-castIn', '');
    let req: any;
    try { req = JSON.parse(raw); } catch (_) { await status('Character edit: the request could not be read.'); return; }
    // Location / scene from the visual novel's ⚙️ Scene card
    if (typeof req.loc === 'string' || typeof req.scene === 'string') {
      if (typeof req.loc === 'string') await api.v1.storage.set('il-location', req.loc.trim());
      if (typeof req.scene === 'string') await api.v1.storage.set('il-scene', req.scene.trim());
      await status('⚙️ Scene updated.');
      await composeFinalPrompt();
      await refreshReviewWindow();
      return;
    }
    // 👎 Fix & redraw from the full-screen view
    if (typeof req.fix === 'string') {
      await fixAndRedraw(req.fix, !!req.remember);
      return;
    }
    // 🗺 ⚔️ 🏯 The map's, the fights' and the business's requests → the Living World script (its own AI allowance and story data)
    if (isLwRequest(req)) { await forwardToLw(req); return; }
    // 🗺 📍 You went to a place on the map
    if (req.mood && typeof req.mood === 'object') await setMood(req.mood);
    if (req.place && typeof req.place === 'object') {
      await arriveAt(req.place);
      return;
    }
    if (req.translate) { await translateTurn(req.translate); return; }
    if (req.chaptersaved) { await busSend({ type: 'suite:st-req', req }); return; } // 📖 → Story Tools
    // 🔒 Lock / unlock one character's outfit (hold the character in the viewer)
    if (req.olock) {
      const who = String(req.olock.who || '').trim();
      if (!who) { await status('Give this character a name first.'); return; }
      await syncOutfitRules(); // keep what was typed in the cards
      const map = await outfitRuleMap();
      const key = who.toLowerCase();
      const note = map[key] ? String(map[key].n || '') : '';
      const lock = !!req.olock.lock;
      if (!note && !lock) delete map[key]; else map[key] = { n: note, l: lock };
      await api.v1.storage.set('il-outfitRules', map);
      const n = await slotCount();
      for (let i = 0; i < n; i++) {
        if (String((await api.v1.storage.getOrDefault(sk(i, 'name'), '')) || '').trim().toLowerCase() === key) await api.v1.storage.set(sk(i, 'olock'), lock);
      }
      await status(lock ? '🔒 The outfit of ' + who + ' is locked.' : '🔓 The outfit of ' + who + ' follows the story again.');
      await refreshCast();
      await refreshReviewWindow();
      return;
    }
    // 🧹 Clear saved outfits (one character's, or all)
    if (req.wclear) {
      const who = req.wclear.all ? '' : String(req.wclear.who || '').trim();
      if (!req.wclear.all && !who) { await status('Give this character a name first.'); return; }
      const n = await clearWardrobe(who);
      await status('🧹 Removed ' + n + ' saved outfit' + (n === 1 ? '' : 's') + (who ? ' of ' + who + ' (the ⭐ default is kept).' : ' – the wardrobe is empty.'));
      await refreshReviewWindow();
      return;
    }
    // 👗 Save an outfit to the wardrobe
    if (req.lorepick && typeof req.lorepick === 'object') { await lookFromLorebook(req.lorepick); return; }
    if (req.preset && typeof req.preset === 'object') { await savePresetByName(req.preset); return; }
    if (req.batch && typeof req.batch === 'object') { await batchTags(req.batch); return; }
    if (req.wsave) {
      const r = await addToWardrobe(String(req.wsave.who || ''), String(req.wsave.n || ''), String(req.wsave.o || ''), !!req.wsave.def);
      await status(r ? '👗 Outfit ' + r + ' in the wardrobe.' : 'Type an outfit first.');
      await refreshReviewWindow();
      return;
    }
    // ✨ Generate an outfit (the card's current fields are saved first)
    if (req.gen !== undefined) {
      const g = Number(req.gen);
      if (!(g >= 0 && g < (await slotCount()))) { await status('Character edit: that character is no longer in the scene.'); return; }
      const m = await readSlot(g);
      if (typeof req.n === 'string') m.name = req.n.trim();
      if (typeof req.l === 'string') m.prompt = req.l.trim();
      await writeSlot(g, m);
      await generateOutfit(g, typeof req.hint === 'string' ? req.hint : '');
      return;
    }
    // 📖 Add a character to the lorebook (the card's current fields are saved first)
    if (req.lore !== undefined) {
      const k = Number(req.lore);
      if (!(k >= 0 && k < (await slotCount()))) { await status('Character edit: that character is no longer in the scene.'); return; }
      const m = await readSlot(k);
      for (const [f, key] of [['n', 'name'], ['l', 'prompt'], ['o', 'outfit']] as [string, string][]) {
        if (typeof req[f] === 'string') (m as any)[key] = req[f].trim();
      }
      await writeSlot(k, m);
      try { loreChars = await listLoreCharacters(); } catch (_) { /* keep the old list */ }
      await addToLorebook(k);
      await composeFinalPrompt();
      await refreshReviewWindow();
      return;
    }
    // 💾 Save a character's appearance
    if (req.psave !== undefined) {
      const i = Number(req.psave);
      if (i >= 0 && i < (await slotCount())) await saveCharacterPreset(i);
      await refreshReviewWindow();
      return;
    }
    // 🗑 Remove a character from the scene
    if (req.del !== undefined) {
      const d = Number(req.del);
      if (!(d >= 0 && d < (await slotCount()))) { await status('Character edit: that character is no longer in the scene.'); return; }
      const gone = (await readSlot(d)).name || 'Character ' + (d + 1);
      await removeSlot(d);
      await status('🗑 ' + gone + ' removed from the scene.');
      await composeFinalPrompt();
      await refreshReviewWindow();
      return;
    }
    const i = Number(req.i);
    if (!(i >= 0 && i < (await slotCount()))) { await status('Character edit: that character is no longer in the scene.'); return; }
    const m = await readSlot(i);
    const str = (v: any, d: string) => (typeof v === 'string' ? v.trim() : d);
    m.name = str(req.n, m.name);
    m.prompt = str(req.l, m.prompt);
    m.outfit = str(req.o, m.outfit);
    m.action = str(req.a, m.action);
    m.interaction = str(req.x, m.interaction);
    m.auto = false; // edited by hand → keep this character
    await writeSlot(i, m);
    if (req.remember) await saveCharacterPreset(i); // 💾 also remember the appearance
    else await status('✏️ ' + (m.name || 'Character ' + (i + 1)) + ' updated.');
    await composeFinalPrompt();
    await refreshReviewWindow();
  } catch (e: any) {
    await status('Character edit failed: ' + (e && e.message ? e.message : String(e)));
  } finally {
    await saveSceneState();
  }
}

// Used by the character buttons of the visual novel – keep the labels as they are.
async function castBridgeParts(): Promise<any[]> {
  return [
    { type: 'text', id: 'il-cast-data', text: await castLine(), noTemplate: true },
    { type: 'text', text: SCRIPT_UI.castLabel, noTemplate: true },
    { type: 'multilineTextInput', storageKey: 'il-castIn' },
    { type: 'button', text: SCRIPT_UI.castButton, callback: () => { applyCastEdit(); } },
    note('Used by the character buttons of the full-screen visual novel – you don’t need to type here.'),
  ];
}

// AI step: fills the Scene field and each character's Action / Interaction from the story.
// Characters with "Let the AI fill…" unchecked are left alone.
// 🎯 The beats of the new text, how much each matters, and which one is drawn.
type Beat = { d: string; who: string; imp: number };
type BeatPick = { beats: Beat[]; key: number; why: string; forced: string };

// Normally the latest beat; a clearly bigger beat just before it wins over a small follow-up.
function weighBeats(beats: Beat[]): number {
  if (!beats.length) return -1;
  let key = beats.length - 1;
  for (let k = beats.length - 2; k >= 0; k--) if (beats[k].imp >= beats[key].imp + 3) key = k;
  return key;
}

// ---------------------------------------------------------------
// 🎬 NAI Studio Scene Creator plan: the same guidance text as the user's NAI Studio app ({style} and {detail} filled in),
// one scene = the key moment, answered as JSON (prompt, location, and outfit + action per character). Everything is editable
// in ✏️ Edit presets; only what differs from the app's text is stored.
// ---------------------------------------------------------------
const STUDIO_GUIDE = "You turn a story description into image prompts for the NovelAI Diffusion image generator. The user writes in any language; you answer in English.\nTarget model: {model}.\n{count_rule}\nFor each scene write three things, and keep them apart:\n1. \"prompt\": the base prompt. It holds the subject count tag first (1girl, solo / 2girls / 1boy, 1girl / no humans), then what belongs to this moment only: time of day, weather, lighting, camera angle and framing, and the mood. It must NOT name the place and must NOT describe any cast member's body, hair, eyes or clothes.\n2. \"location\": the place where the scene happens, as comma-separated tags: the kind of place first, then 3 to 6 things that are always there (office, desk, computer monitor, large window, city view). The location is what keeps the pictures consistent, so every scene that happens in the same place must carry EXACTLY the same \"location\" text, letter for letter. Write a different one only when the story moves somewhere else, and if it later comes back, reuse the earlier text.\n3. \"characters\": one entry per cast member who is in that scene, with \"id\" (the cast number) and \"name\" exactly as given, and:\n   - \"outfit\": what they are wearing, as 2 to 6 comma-separated tags (formal suit, white shirt, red necktie, black trousers). A character keeps EXACTLY the same \"outfit\" text, letter for letter, in every scene until the story gives them a reason to change (they go to the gym, to bed, to the beach, they get soaked). Then write the new outfit and keep that one from there on. Choose an outfit that fits the place and the person; if the cast text already fixes what they always wear and the story does not change it, leave \"outfit\" empty.\n   - \"action\": what they are doing there: pose, movement, expression, where they look, what they hold, and how they relate to the place. No clothing here.\nThe cast's appearance is fixed and is added by the application, so never repeat it in \"action\" or \"outfit\". Leave out cast members who are not in the scene. People who are not in the cast (a crowd, an innkeeper) are described in \"prompt\".\nStyle of \"prompt\": {style}\n{detail}\nWrite \"action\" as comma-separated tags, 5 to 12 of them.\nDo NOT add quality tags (masterpiece, best quality, very aesthetic) or a rating.\n{interaction_rule}\n{furry_rule}\n{cast}";
const STUDIO_STYLE: { [k: string]: string } = {"tags": "Write comma-separated Danbooru-style tags only, lowercase, no sentences. Order: subject count (1girl, 2boys, no humans), then appearance, clothing, pose and action, expression, camera and composition, setting, lighting, art style.", "mixed": "Start with comma-separated Danbooru-style tags (subject count first), then finish with one or two plain English sentences that describe the scene, the mood and how the subjects relate to each other.", "natural": "Write fluent, concrete English sentences describing the subject, pose, clothing, setting, lighting, camera angle and art style. Start with a short tag for the subject count (for example 1girl, solo)."};
const STUDIO_DETAIL: { [k: string]: string } = {"short": "Keep the base prompt compact: about 12 to 20 tags or two sentences.", "medium": "Aim for about 25 to 40 tags or three to four sentences in the base prompt.", "detailed": "Be rich and specific: about 45 to 70 tags or five to seven sentences in the base prompt, covering clothing details, background objects, lighting and composition."};
const STUDIO_FORMAT =
  'Answer with ONE JSON object and nothing else, no explanation and no code fence, in exactly this shape:\n' +
  '{"scenes": [{"title": "short name of the moment", "prompt": "...", "location": "...", "characters": [{"id": 1, "name": "...", "outfit": "...", "action": "..."}]}]}\n' +
  'Consistency: scenes in the same place repeat the same "location" text exactly, and a character repeats the same "outfit" text exactly until they change clothes.';
async function studioTexts(): Promise<{ guide: string; style: { [k: string]: string }; detail: { [k: string]: string } }> {
  const own = (await api.v1.storage.getOrDefault('il-studio', {})) || {};
  return {
    guide: typeof own.guide === 'string' && own.guide.trim() ? own.guide : STUDIO_GUIDE,
    style: { ...STUDIO_STYLE, ...(own.style || {}) },
    detail: { ...STUDIO_DETAIL, ...(own.detail || {}) },
  };
}
function studioJson(raw: string): any {
  const t = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{');
  if (a < 0) return null;
  for (let b = t.lastIndexOf('}'); b > a; b = t.lastIndexOf('}', b - 1)) {
    try { return JSON.parse(t.slice(a, b + 1)); } catch (_) { /* try a shorter piece */ }
  }
  return null;
}
// 🌙 Time of day and weather go on from picture to picture: a story that says "night" once stays at night until it says
// otherwise. Only these two are kept – light, camera and mood belong to each moment.
const TIME_TAG = /\b(late night|midnight|night|evening|dusk|sunset|twilight|dawn|sunrise|early morning|morning|noon|midday|afternoon|daytime|day)\b/i;
const WEATHER_TAG = /\b(heavy rain|light rain|rain|raining|rainy|thunderstorm|storm|stormy|snow|snowing|snowy|snowfall|blizzard|fog|foggy|mist|misty|overcast|cloudy|clear sky|sunny)\b/i;
type SceneNow = { t: string; w: string };
const nowOf = (text: string): SceneNow => {
  const t = TIME_TAG.exec(String(text || '')), w = WEATHER_TAG.exec(String(text || ''));
  return { t: t ? t[1].toLowerCase() : '', w: w ? w[1].toLowerCase() : '' };
};
async function sceneNow(): Promise<SceneNow> {
  const v: any = await api.v1.storyStorage.getOrDefault('il-sceneNow', null);
  return v && typeof v === 'object' ? { t: String(v.t || ''), w: String(v.w || '') } : nowOf(String((await setting('il-scene')) || ''));
}
// What the new picture says replaces the old. Another time of day without a word about the weather: the old weather is over.
const nextNow = (old: SceneNow, seen: SceneNow): SceneNow =>
  ({ t: seen.t || old.t, w: seen.w || (seen.t && seen.t !== old.t ? '' : old.w) });
// true = planned; false = the answer could not be read (the Standard plan takes over)
async function studioPlan(story: string, forcedMoment: string, correction: string): Promise<boolean> {
  const n = await slotCount();
  const cast: { m: CastMember; i: number }[] = [];
  for (let i = 0; i < n; i++) { const m = await readSlot(i); if (m.prompt) cast.push({ m, i }); }
  const names = cast.map((x, k) => x.m.name || 'Character ' + (k + 1));
  const followOn = (await setting('il-outfitFollow')) !== false;
  const locked: boolean[] = [];
  for (const x of cast) locked.push(!followOn || (await outfitRuleOf(x.m.name)).l);
  let model = '';
  try { model = await imageModelId(); } catch (_) { /* custom model without an id */ }
  const mname = (IMAGE_MODELS.find(([id]) => id === model) || [model, model])[1];
  const ps = await promptShape();
  const st = await studioTexts();
  const castText = cast.length
    ? ['CAST (fixed appearance, for your information only). The user may refer to them by name, nickname or role; work out who is meant:']
        .concat(cast.map((x, k) => '- id ' + (k + 1) + ', name ' + names[k] + ': ' + x.m.prompt +
          (x.m.outfit ? (locked[k] ? '. Always wears (fixed – leave "outfit" empty): ' : '. Wearing now: ') + x.m.outfit : ''))).join('\n')
    : 'There is no cast: describe everyone inside "prompt" and leave "characters" empty.';
  const values: { [k: string]: string } = {
    model: 'NovelAI Diffusion ' + mname,
    count_rule: forcedMoment
      ? 'Write exactly 1 SCENE: the moment the user chose (given below).'
      : 'Write exactly 1 SCENE: the key moment of the NEW part of the story. Normally that is the latest moment; if it is only a small follow-up to a bigger moment that is still happening, pick the bigger one.',
    style: st.style[ps.style] || STUDIO_STYLE.mixed,
    detail: st.detail[ps.len] || STUDIO_DETAIL.medium,
    interaction_rule: (await setting('il-charPrompts')) !== false && cast.length > 1
      ? 'When cast members interact, prefix the action tag with source# on the one doing it, target# on the one receiving it, or mutual# on both (source#hug / target#hug).' : '',
    furry_rule: '',
    cast: castText,
  };
  let guide = st.guide;
  if (!guide.includes('{cast}')) guide = guide.replace(/\s+$/, '') + '\n{cast}';
  const system = guide.replace(/\{(\w+)\}/g, (m0, k) => (k in values ? values[k] : m0)).replace(/\n{3,}/g, '\n\n').trim() + '\n\n' + STUDIO_FORMAT;
  const places: string[] = (await api.v1.storyStorage.getOrDefault('il-studioLocs', [])) || [];
  const curLoc = String((await setting('il-location')) || '').trim();
  const guideText = await guidelinesFor([story, names.join(', '), curLoc].join('\n'));
  const hero = await protagonist();
  const was = await sceneNow();
  const Q = '"""';
  const user =
    guideText +
    (hero ? '"You" / "I" in the story is ' + hero + '.\n\n' : '') +
    (places.length ? 'Locations already used in this story (reuse one letter for letter when the scene is there):\n' + places.map((p) => '- ' + p).join('\n') + '\n\n' : '') +
    (curLoc ? 'The story is now at: ' + curLoc + '\n\n' : '') +
    (was.t || was.w ? 'In the last picture it was: ' + [was.t, was.w].filter(Boolean).join(', ') + '. This goes on, also when the story does not repeat it: ' +
      'name the time of day in "prompt" and fit the light to it, until the story says or clearly shows that it changed. Weather is only named when it can be seen.\n\n' : '') +
    (cast.some((x, k) => x.m.outfit && !locked[k]) ? 'An empty "outfit" keeps what a character is wearing now.\n\n' : '') +
    'Story:\n' + Q + '\n' + story + '\n' + Q + '\n' +
    (forcedMoment ? '\nTHE MOMENT TO DRAW (chosen by the user):\n' + Q + '\n' + forcedMoment + '\n' + Q + '\n' : '') +
    (correction ? '\nTHE USER SAYS THE LAST PICTURE GOT THIS WRONG – fix it:\n' + Q + '\n' + correction + '\n' + Q + '\n' : '');
  await status('🎬 Planning the scene (NAI Studio guidance)…');
  const response = await glmGenerate(
    [{ role: 'system', content: system }, { role: 'user', content: user }] as any,
    { model: String(await setting('il-glmModel')), temperature: Math.min(0.6, Number(await setting('il-temperature')) || 0.5), max_tokens: 1000 } as any,
    undefined,
    'background'
  );
  const data = studioJson(String(response.choices[0].text || ''));
  const sc = data && Array.isArray(data.scenes) ? data.scenes[data.scenes.length - 1] : data && data.prompt !== undefined ? data : null;
  if (!sc || typeof sc !== 'object') {
    // ✂ cut off by the token limit: stop here – the Standard plan would need even more tokens
    const ch = response && response.choices && response.choices[0];
    const left = await allowedOutput();
    if ((ch && (ch.finish_reason === 'length' || ch.finishReason === 'length')) || (left !== null && left <= 10)) throw cutOffError();
    await status('🎬 The scene plan could not be read – using the Standard plan this time.');
    return false;
  }
  const prompt = dropFiller(baseOnly(cleanTags(stripEmphasis(String(sc.prompt || ''))), names));
  const location = cleanTags(stripEmphasis(String(sc.location || '')));
  await api.v1.storage.set('il-scene', prompt);
  if (!forcedMoment) await api.v1.storyStorage.set('il-sceneNow', nextNow(was, nowOf(prompt))); // an earlier moment picked by hand does not move the clock
  if (location && !(await sceneLocked())) {
    await api.v1.storage.set('il-location', location);
    const list = [location, ...places.filter((p) => p.toLowerCase() !== location.toLowerCase())].slice(0, 12);
    await api.v1.storyStorage.set('il-studioLocs', list);
  }
  for (const k of ['il-composition', 'il-camera', 'il-setting', 'il-shot']) await api.v1.storage.set(k, '');
  const got: any[] = Array.isArray(sc.characters) ? sc.characters : [];
  const lower = (v: any) => String(v || '').trim().toLowerCase();
  const changed: string[] = [];
  for (let k = 0; k < cast.length; k++) {
    const { m, i } = cast[k];
    if (!m.append) continue; // filled by hand
    const c = got.find((x) => x && lower(x.name) === names[k].toLowerCase()) ||
      got.find((x) => x && Number(x.id) === k + 1 && !names.some((nm, j) => j !== k && lower(x.name) === nm.toLowerCase()));
    await api.v1.storage.set(sk(i, 'inshot'), !!c);
    await api.v1.storage.set(sk(i, 'action'), c ? cleanTags(stripEmphasis(String(c.action || ''))) : '');
    for (const f of ['doing', 'pos', 'interaction', 'target', 'extra']) await api.v1.storage.set(sk(i, f), '');
    const of = c && !locked[k] ? outfitOnly(cleanTags(stripEmphasis(String(c.outfit || ''))), m.prompt) : '';
    if (of && of.toLowerCase() !== String(m.outfit || '').toLowerCase()) { await api.v1.storage.set(sk(i, 'outfit'), of); changed.push(names[k] + ' → ' + of); }
  }
  await status('🎬 ' + (String(sc.title || '').trim() || 'Scene planned') + (changed.length ? ' · 👗 ' + changed.join(' · ') : ''));
  return true;
}

async function aiFillSceneAndActions(story: string, forcedMoment = '', correction = '', rawOverride: string | null = null) {
  if ((await setting('il-engine')) === 'none') return;
  if (rawOverride === null && String(await setting('il-plan')) === 'studio' && (await studioPlan(story, forcedMoment, correction))) return;
  const n = await slotCount();
  const cast: { m: CastMember; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (m.prompt) cast.push({ m, i });
  }
  const names = cast.map((x, k) => x.m.name || 'Character ' + (k + 1));
  await syncOutfitRules();
  if (!loreChars.length) { try { loreChars = await listLoreCharacters(); } catch (_) { /* no lorebook */ } }
  const rules: OutfitRule[] = [];
  for (const x of cast) rules.push({ n: await outfitNoteFor(x.m.name), l: (await outfitRuleOf(x.m.name)).l });
  // 👗 outfits are checked for every picture – except those of characters whose outfit is locked
  const followOn = (await setting('il-outfitFollow')) !== false;
  const follows = cast.map((_, k) => followOn && !rules[k].l);
  const follow = follows.some(Boolean);
  const usual: string[] = [];
  for (const x of cast) {
    const lc = follow ? findLore(loreChars, x.m.name) : null;
    usual.push(follow ? (await defaultOutfitFor(x.m.name)) || (lc ? usualOutfit(lc) : '') : '');
  }
  const givenAll = await givenNames();
  const calledAs = (nm: string) => { const g = givenAll.find((x) => x.n.toLowerCase() === nm.toLowerCase()); return g ? ' (the story calls them "' + g.a + '")' : ''; };
  const castList = cast
    .map((x, k) => (k + 1) + '. ' + names[k] + calledAs(names[k]) + ' – looks: ' + x.m.prompt + (x.m.outfit ? ' – wearing: ' + x.m.outfit : '') +
      (followOn && rules[k].l ? ' (outfit FIXED)' : '') +
      (follows[k] && usual[k] && usual[k].toLowerCase() !== String(x.m.outfit || '').toLowerCase() ? ' – usual outfit: ' + usual[k] : '') +
      (follows[k] && rules[k].n ? ' – outfit habit: ' + rules[k].n : ''))
    .join('\n');
  if (rawOverride === null) await status('Writing the scene and what each character is doing…');
  const guide = await guidelinesFor([story, names.join(', '), String((await setting('il-location')) || '')].join('\n'));
  const hero = await protagonist();
  const heroIndex = hero ? names.findIndex((nm) => nm.toLowerCase() === hero.toLowerCase()) : -1;
  let light = String(await setting('il-plan')) === 'light' || (sameSceneNow && rawOverride === null && !forcedMoment && !correction); // 🪶 a shorter plan: about half the AI tokens
  if (rawOverride === null) light = await planFits(light, 1200, 500);
  const ps = await promptShape(); // ✍️ how the prompt is written
  const doingAsk = !light || ps.style === 'natural'; // the natural style needs each character's sentence even in a light plan
  // 📍 a place seen before: its background is given to the AI, which only writes what is different now
  const mem = correction ? null : await placeKnown();
  const baseAsk = mem
    ? 'Base: <EITHER the single word same, OR only what differs in the key moment from the known background as 2-5 tags (time of day, weather, lighting, mood, a changed object) – never both. ' +
      'If the known background no longer fits the key moment (they are in another room or another part of the place – e.g. on the couch, not at the dining table), write instead the FULL background of where they are now, ' + ps.base + '>\n'
    : 'Base: <' + BASE_RULE + ' – as it looks in the key moment, ' + ps.base + '>\n';
  const settingAsk = ps.setting ? 'Setting: <ONE plain sentence without commas and without characters: the place, the light and the mood in the key moment, ' + ps.words + '>\n' : '';
  const cam = await cameraAsk();
  // 🎯 The player's last turn was aimed at someone ("> You punch Bram.") – that is the interaction, if it is in this passage.
  let hint: TurnHint | null = null;
  try { hint = JSON.parse(String((await setting('il-turnHint')) || '') || 'null'); } catch (e) { hint = null; }
  const squashT = (t: string) => String(t || '').replace(/\s+/g, ' ').trim();
  const meIdx = hint ? names.findIndex((nm) => nm.toLowerCase() === hint!.me.toLowerCase()) : -1;
  const toIdx = hint ? names.findIndex((nm) => nm.toLowerCase() === hint!.to.toLowerCase()) : -1;
  if (hint && (meIdx < 0 || toIdx < 0 || meIdx === toIdx || !squashT(story).includes(squashT(hint.line)))) hint = null;
  const userMsg =
    guide +
    (heroIndex >= 0 ? '"You" / "I" in the passage is ' + hero + ' (character ' + (heroIndex + 1) + ').\n\n' : '') +
    (hint ? 'In the player\'s turn "' + hint.line + '", ' + names[meIdx] + ' (character ' + (meIdx + 1) + ') acts on ' + names[toIdx] +
      ' (character ' + (toIdx + 1) + '). Unless the passage after it clearly moves on, that is the key moment: write Interaction ' + (meIdx + 1) +
      ' as "<action tag> -> ' + names[toIdx] + '" (e.g. "punch -> ' + names[toIdx] + '").\n\n' : '') +
    (await locationHint()) +
    (mem ? 'Background of this place (already decided – do NOT describe it again): ' + mem.base + (mem.now ? '. Last seen: ' + mem.now : '') + '\n\n' : '') +
    (cast.length
      ? 'These characters are in the image (fixed, in this order). Their looks ' + (follow ? 'are' : 'and outfits are') +
        ' already decided – do NOT describe them again' + (follow ? ' in the Action lines' : '') + '.\n' + castList + '\n\n' +
        (follow ? 'OUTFITS FOLLOW THE STORY: "wearing" above is what each one wore in the last picture. If, by the key moment, the passage ' +
          'changes what a character wears (changed clothes, put something on, took something off, undressed, armor or a disguise, ' +
          'clothes torn, soaked or bloodied), give the FULL outfit as it is in the key moment in the Outfit line. If nothing about ' +
          'their clothes changes, write same.' +
          (follows.some((f, k) => f && rules[k].n) ? ' An "outfit habit" says what that character wears in which situation: when the situation of ' +
            'the key moment matches it (place, activity, weather, time of day), give the outfit the habit calls for, even if the passage ' +
            'does not mention their clothes; when it no longer matches, go back to their usual outfit.' : '') + '\n\n' : '')
      : 'There are no characters in this image.\n\n') +
    'Passage:\n"""\n' + story + '\n"""\n\n' +
    (correction ? 'THE USER SAYS THE LAST PICTURE GOT THIS WRONG – fix it in everything you write:\n"""\n' + correction + '\n"""\n\n' : '') +
    (forcedMoment
      ? 'THE KEY MOMENT TO ILLUSTRATE (chosen by the user):\n"""\n' + forcedMoment + '\n"""\n\n'
      : light
      ? 'Choose the KEY moment to draw: the most important visual moment of the NEW part of the passage. Normally the latest ' +
        'one – but if that is only a minor follow-up to a bigger moment that is still happening, choose the bigger one.\n\n'
      : 'STEP 1 – Find the beats: the 2 to 5 most visual moments of the NEW part of the passage, in story order.\n' +
        'Give each an importance from 1 to 10 = how much it matters for the scene AND how strong it is as a picture. ' +
        'The main event, a turning point, a dramatic or emotional peak, or a big physical action (a fight, a kiss, a fall, ' +
        'an entrance, a transformation) scores high. Small gestures, glances, sighs, filler, and lines of dialogue that ' +
        'change nothing score low.\n' +
        'STEP 2 – Choose the KEY moment to draw. Normally the LATEST beat. But if the latest beat is only a minor follow-up ' +
        '(3 or more points less important) to a bigger beat that is still happening or has just happened, choose the bigger ' +
        'beat. Never choose a beat that the story has clearly ended or undone (if they fought earlier but are calmly ' +
        'talking now, the fight is over).\n\n') +
    (light ? '' :
    'STEP ' + (forcedMoment ? '1' : '3') + ' – Be the film director: picture the key moment as one frame and describe the ' +
    'shot in plain words (camera, framing, who is where, what each one does, light, mood). THEN turn it into tags.\n') +
    cam.guide +
    'Every ' + (doingAsk ? 'Doing, ' : '') + 'Action and Interaction must show what each character is doing IN THE KEY MOMENT – not something they ' +
    'did before or after it. If a character does nothing special then, describe their pose and expression at that moment.\n\n' +
    'Answer in EXACTLY this format, nothing else:\n' +
    (forcedMoment || light ? '' :
      'Beat 1: <what happens, max 8 words> | <who> | <importance 1-10>\n(one Beat line per beat, in story order)\n' +
      'Key: <number of the chosen beat> – <why, max 10 words>\n') +
    (light ? '' :
    'Shot: <2-3 plain sentences like a film director: camera position and framing, where each character is ' +
    '(left / center / right, near / far), what each one is doing, the light and the mood>\n') +
    cam.line +
    'Composition: <ONE sentence without names and without commas describing the whole picture, ' +
    'e.g. a cat girl leaps onto a tavern table and slashes at a bandit – ' + ps.words + '>\n' +
    baseAsk + settingAsk +
    cast.map((_, k) =>
      'In shot ' + (k + 1) + ': <yes, or no if ' + names[k] + ' is not visible in the key moment>\n' +
      (follows[k] ? 'Outfit ' + (k + 1) + ': <same, or the full outfit of ' + names[k] + ' in the key moment as clothing tags, e.g. white nightgown, barefoot – clothes and worn accessories only, never hair, eyes, body or species features>\n' : '') +
      'Position ' + (k + 1) + ': <far left, left, center, right or far right>\n' +
      (doingAsk ? 'Doing ' + (k + 1) + ': <ONE sentence without the name and without commas: what ' + names[k] + ' is doing ' +
      'in the key moment, e.g. she leaps onto the table and slashes with her dagger – ' + ps.words + '>\n' : '') +
      'Action ' + (k + 1) + ': <' + ps.action + ' for what ' + names[k] + " is doing IN THE KEY MOMENT: pose, movement, where they look, what they hold, how they relate to the place – no clothing and no facial expression, e.g. sitting, leaning forward, elbows on table, holding mug, looking at another>\n" +
      'Expression ' + (k + 1) + ': <' + ps.expr + ' for ' + names[k] + "'s face in the key moment, following what happens and what they say, e.g. smile, blush / angry, clenched teeth / surprised, open mouth>\n" +
      'Interaction ' + (k + 1) + ': <ONE short action tag ' + names[k] + ' does TO another character, then -> and that ' +
      'character\'s name (e.g. "hug -> ' + (names[(k + 1) % names.length] || 'Name') + '"); use <-> if both do it to each ' +
      'other; write none if ' + names[k] + ' is not doing anything to anyone>' +
      (guide ? '\nGuide ' + (k + 1) + ': <extra appearance tags ' + names[k] + ' needs so the image follows the GUIDELINES ' +
        '(e.g. body type), or none>' : '')
    ).join('\n');
  const response = rawOverride !== null ? { choices: [{ text: rawOverride }] } : await glmGenerate(
    [
      { role: 'system', content: PER_CHARACTER_SYSTEM },
      { role: 'user', content: userMsg },
    ] as any,
    {
      model: String(await setting('il-glmModel')),
      temperature: Math.min(0.5, Number(await setting('il-temperature')) || 0.5), // stick close to the text
      max_tokens: (light ? 500 : 1200) + (ps.len === 'detailed' ? 400 : ps.len === 'medium' ? 200 : 0),
    } as any,
    undefined,
    'background'
  );
  const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (rawOverride === null && (await answerCutOff(response, raw))) throw cutOffError();
  // 🎯 beats and the chosen key moment
  const beats: Beat[] = [];
  let key = -1;
  let why = '';
  for (const line of raw.split(/\r?\n/)) {
    const bt = /^\s*\**beat\s*(\d+)\**\s*:\s*(.*)$/i.exec(line);
    if (bt) {
      const cells = bt[2].split('|').map((c) => c.trim());
      const imp = Number((/(\d+(?:\.\d+)?)/.exec(cells[2] || cells[cells.length - 1] || '') || [])[1]) || 5;
      beats[Number(bt[1]) - 1] = { d: cells[0] || bt[2].trim(), who: cells.length > 2 ? cells[1] : '', imp: Math.max(1, Math.min(10, imp)) };
      continue;
    }
    const kt = /^\s*\**key(?:\s*moment)?\**\s*:\s*(\d+)\s*[–—:.-]?\s*(.*)$/i.exec(line);
    if (kt) { key = Number(kt[1]) - 1; why = kt[2].trim(); }
  }
  const list = beats.filter(Boolean);
  if (!forcedMoment) {
    if (!(key >= 0 && key < list.length)) { key = weighBeats(list); why = why || 'weighed from the importance scores'; }
    await presetSetValue('il-beats', { beats: list, key, why, forced: '' } as BeatPick);
    if (list[key]) await status('🎯 Key moment: ' + list[key].d + (why ? ' – ' + why : ''));
  } else {
    const prev: BeatPick | null = await presetGetValue('il-beats', null);
    await presetSetValue('il-beats', { ...(prev || { beats: [], key: -1, why: '' }), forced: forcedMoment } as BeatPick);
  }
  let scene: string | null = null;
  let shot: string | null = null, camera: string | null = null, composition: string | null = null, settingLine = '';
  const doings: string[] = [], positions: string[] = [], inShot: boolean[] = [];
  const POS = ['far left', 'left', 'center', 'right', 'far right'];
  const sentence = (v: string) => stripEmphasis(v).replace(/["“”]/g, '').replace(/\s*,\s*/g, ' ').replace(/\s+/g, ' ').replace(/[.!]+$/, '').trim();
  const actions: string[] = [];
  const expressions: string[] = []; // 🙂 the face, asked apart from the pose (NAI Studio's Scene Creator) and added after it
  const interactions: { verb: string; target: string }[] = [];
  const guides: string[] = [];
  const outfits: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const of = /^\s*\**outfit\s*(\d+)\**\s*:\s*(.*)$/i.exec(line);
    if (of) {
      const v = of[2].replace(/\*/g, '').trim();
      outfits[Number(of[1]) - 1] = /^(same|unchanged|no change|none|nothing|-|n\/a)\b/i.test(v) ? '' : outfitOnly(cleanTags(stripEmphasis(v)));
      continue;
    }
    const bm = /^\s*(scene|base(\s*prompt)?)\s*:\s*(.*)$/i.exec(line);
    if (bm) { scene = cleanTags(stripEmphasis(bm[3])); continue; }
    const sh = /^\s*\**shot\**\s*:\s*(.*)$/i.exec(line);
    if (sh) { shot = sh[1].trim(); continue; }
    const cm = /^\s*\**camera\**\s*:\s*(.*)$/i.exec(line);
    if (cm) { camera = cleanTags(stripEmphasis(cm[1])); continue; }
    const co = /^\s*\**composition\**\s*:\s*(.*)$/i.exec(line);
    if (co) { composition = sentence(co[1]); continue; }
    const st = /^\s*\**setting\**\s*:\s*(.*)$/i.exec(line);
    if (st) { settingLine = FILLER_TAG.test(st[1].trim().replace(/[.!]+$/, '')) ? '' : sentence(st[1]); continue; }
    const ins = /^\s*in\s*shot\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (ins) { inShot[Number(ins[1]) - 1] = !/^\s*(no|false|not)\b/i.test(ins[2]); continue; }
    const ps = /^\s*position\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (ps) { const v = ps[2].toLowerCase().replace(/[^a-z ]/g, '').trim(); positions[Number(ps[1]) - 1] = POS.find((x) => v === x) || POS.find((x) => v.includes(x)) || ''; continue; }
    const dg = /^\s*doing\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (dg) { const v = dg[2].trim(); doings[Number(dg[1]) - 1] = /^(none|nothing|-|n\/a)\.?$/i.test(v) ? '' : sentence(v); continue; }
    const am = /^\s*action\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (am) { actions[Number(am[1]) - 1] = cleanTags(stripEmphasis(am[2])); continue; }
    const ex = /^\s*expression\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (ex) { const v = ex[2].trim(); expressions[Number(ex[1]) - 1] = /^(none|nothing|-|n\/a|same)\.?$/i.test(v) ? '' : cleanTags(stripEmphasis(v)); continue; }
    const gm = /^\s*guide\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (gm) {
      const v = gm[2].trim();
      guides[Number(gm[1]) - 1] = /^(none|nothing|-|n\/a)\.?$/i.test(v) ? '' : cleanTags(stripEmphasis(v));
      continue;
    }
    const im = /^\s*interaction\s*(\d+)\s*:\s*(.*)$/i.exec(line);
    if (im) {
      const k = Number(im[1]) - 1;
      const value = im[2].trim();
      if (!value || /^(none|nothing|-|n\/a)\.?$/i.test(value)) { interactions[k] = { verb: '', target: '' }; continue; }
      const parts = /^(.*?)\s*(<->|->|→|↔)\s*(.+)$/.exec(value);
      if (!parts) { interactions[k] = { verb: cleanVerb(value), target: '' }; continue; }
      const who = parts[3].replace(/^["']|["'.]$/g, '').trim().toLowerCase();
      let j = names.findIndex((nm) => nm.toLowerCase() === who);
      if (j < 0 && isYou(who)) j = heroIndex; // "hug -> you" means the protagonist
      const kind = parts[2] === '<->' || parts[2] === '↔' ? 'mutual' : 'to';
      interactions[k] = { verb: cleanVerb(parts[1]), target: j >= 0 && j !== k ? kind + ':' + names[j] : '' };
    }
  }
  // 🎯 make sure the aimed action is there: source# on you, target# on them
  if (hint) {
    const cur = interactions[meIdx];
    if (!cur || cur.target !== 'to:' + names[toIdx]) {
      const verb = (cur && cur.verb) || cleanVerb(hint.verb);
      if (verb) interactions[meIdx] = { verb, target: 'to:' + names[toIdx] };
    }
    if (interactions[toIdx] && interactions[toIdx].target === 'to:' + names[meIdx]) interactions[toIdx] = { verb: '', target: '' }; // not both ways
    await api.v1.storage.set('il-turnHint', ''); // used once
  }
  // 📍 at a remembered place the Base line holds only what differs (or "same"); a long one is a whole new background
  let nowOnly: string | null = null, fullBase: string | null = null;
  if (mem) {
    const v = scene === null ? '' : baseOnly(scene, names);
    const tags = tagList(v);
    if (scene === null || !tags.length) { scene = [mem.base, mem.now].filter(Boolean).join(', '); } // ("same" is already taken out by tagList)
    else if (tags.length <= 6 && !movedRoom(tags, mem.base)) { nowOnly = tags.join(', '); scene = mem.base + ', ' + nowOnly; }
    else fullBase = v;
  } else if (scene !== null) fullBase = dropFiller(baseOnly(scene, names));
  if (scene !== null) await api.v1.storage.set('il-scene', dropFiller(baseOnly(scene, names)));
  await rememberPlace(fullBase, nowOnly);
  // 🎬 the director's shot (shown in the panel) + camera tags + one-sentence composition for the Base Prompt
  await api.v1.storage.set('il-shot', shot || '');
  camera = await settleCamera(camera || '');
  await api.v1.storage.set('il-camera', camera);
  await api.v1.storage.set('il-composition', composition || '');
  await api.v1.storage.set('il-setting', settingLine);
  // 👗 what each one wears in this picture (only when the story changed it)
  if (follow) {
    const changed: string[] = [];
    for (let k = 0; k < cast.length; k++) {
      const was = String(cast[k].m.outfit || '');
      const tidy = outfitOnly(was, cast[k].m.prompt); // an older outfit that still holds looks is tidied too
      const now = (follows[k] ? outfitOnly(outfits[k], cast[k].m.prompt) : '') || (tidy !== was && !(await outfitRuleOf(names[k])).l ? tidy : '');
      if (!now || now.toLowerCase() === was.toLowerCase()) continue;
      await api.v1.storage.set(sk(cast[k].i, 'outfit'), now);
      changed.push(names[k] + ' → ' + now);
    }
    if (changed.length) await status('👗 Outfit updated: ' + changed.join(' · '));
  }
  for (let k = 0; k < cast.length; k++) {
    const { m, i } = cast[k];
    if (!m.append) continue; // the user fills this character's action by hand
    // Always replace (or clear) – an old action must never carry over into a new picture.
    await api.v1.storage.set(sk(i, 'action'), mergeTags([actions[k] || '', expressions[k] || '']));
    await api.v1.storage.set(sk(i, 'doing'), doings[k] || '');
    await api.v1.storage.set(sk(i, 'pos'), positions[k] || '');
    await api.v1.storage.set(sk(i, 'inshot'), inShot[k] !== false);
    if (interactions[k] === undefined) interactions[k] = { verb: '', target: '' };
    await api.v1.storage.set(sk(i, 'extra'), guide ? (guides[k] || '') : '');
    if (interactions[k] !== undefined) {
      await api.v1.storage.set(sk(i, 'interaction'), interactions[k].verb);
      await api.v1.storage.set(sk(i, 'target'), interactions[k].target);
    }
  }
}

// 👎 The picture was wrong: the user says what, the scene is rewritten with that correction and redrawn.
// "Remember" adds the correction to the world guidelines so later pictures follow it too.
async function fixAndRedraw(noteIn?: string, rememberIn?: boolean) {
  const note = String(noteIn !== undefined ? noteIn : (await setting('il-fixNote')) || '').trim();
  const remember = rememberIn !== undefined ? rememberIn : (await setting('il-fixRemember')) === true;
  if (!note) { await status('👎 Write what was wrong first (e.g. "she should be sitting", "it is night").'); return; }
  await runBusy(async () => {
    const story = lastStoryText || (await readStory());
    const pick: BeatPick | null = await presetGetValue('il-beats', null);
    const forced = pick && pick.forced ? pick.forced : pick && pick.beats && pick.beats[pick.key] ? pick.beats[pick.key].d : '';
    await status('👎 Fixing: ' + note + '…');
    await aiFillSceneAndActions(story, forced, note);
    if (remember) {
      const world = String((await api.v1.storage.getOrDefault('il-ui-world', '')) || '').trim();
      await api.v1.storage.set('il-ui-world', (world ? world + '\n' : '') + note);
      await saveGuidelines();
    }
    await api.v1.storage.set('il-fixNote', '');
    const prompt = (await composeFinalPrompt()).trim();
    if (!prompt) throw new Error('The prompt is empty.');
    currentLine = await requestLine(prompt);
    await clearError();
    await status('👎 Redrawing with your correction' + (remember ? ' (saved as a world guideline)' : '') + '…');
    await renderReviewWindow(true);
  });
}

function fixParts(): any[] {
  return [
    heading('👎 Picture wrong?'),
    label('What is wrong – e.g. "she should be sitting", "it is night", "Bram is missing"'),
    { type: 'textInput', storageKey: 'il-fixNote' },
    ...check('Remember this for later pictures (adds it to the world guidelines)', 'il-fixRemember'),
    { type: 'button', text: '👎 Fix & redraw', callback: () => { fixAndRedraw(); } },
  ];
}

// 🎬 What the AI director planned – edit Camera or Composition to change the picture.
async function shotParts(): Promise<any[]> {
  const shot = String((await setting('il-shot')) || '').trim();
  return [
    heading('🎬 Shot'),
    ...(shot ? [note('**Director’s plan:** ' + shot)] : []),
    ...liveTxt('Camera (framing and angle tags – e.g. cowboy shot, from side, dynamic angle)', 'il-camera'),
    ...liveTxt('Composition (one sentence, no names – used by V4 and newer)', 'il-composition'),
  ];
}

// 🎯 Draw a different beat: the actions are rewritten for it and the prompt rebuilt.
async function useBeat(k: number) {
  const pick: BeatPick | null = await presetGetValue('il-beats', null);
  if (!pick || !pick.beats[k]) return;
  await runBusy(async () => {
    const story = lastStoryText || (await readStory());
    await status('🎯 Rewriting the actions for: ' + pick.beats[k].d + '…');
    await aiFillSceneAndActions(story, pick.beats[k].d + (pick.beats[k].who ? ' (' + pick.beats[k].who + ')' : ''));
    await presetSetValue('il-beats', { ...pick, key: k, forced: pick.beats[k].d });
    await composeFinalPrompt();
    await status('🎯 Now drawing: ' + pick.beats[k].d);
    await refreshReviewWindow();
  });
}

async function beatParts(): Promise<any[]> {
  const pick: BeatPick | null = await presetGetValue('il-beats', null);
  if (!pick || !pick.beats || !pick.beats.length) return [];
  return [
    heading('🎯 Moment to draw'),
    note('The AI scored the moments of the new text (importance 1–10) and picked the ✓ one' + (pick.why ? ' – ' + pick.why : '') +
      '. Click another moment to redraw from it.'),
    ...pick.beats.map((b, k) => ({
      type: 'button',
      text: (k === pick.key ? '✓ ' : '') + b.d + (b.who ? ' (' + b.who + ')' : '') + ' – ' + b.imp + '/10',
      callback: () => { useBeat(k); },
    })),
  ];
}

// ---- "Who is in it" UI logic ----
let loreChars: LoreEntry[] = [];
const pickerOpen: boolean[] = [];

async function castMax(): Promise<number> {
  return Math.max(1, Math.min(MAX_SLOTS, Number(await setting('il-maxCharacters')) || 6));
}

async function refreshCast() {
  const n = await slotCount();
  const max = await castMax();
  const parts: any[] = [{ id: 'il-cast-header', text: '### Who is in it (' + n + ' of ' + max + ')' }];
  for (let i = 0; i < MAX_SLOTS; i++) {
    const m = await readSlot(i);
    parts.push({ id: 'il-slot-' + i, style: { display: i < n ? 'flex' : 'none', flexDirection: 'column', gap: '4px',
      borderLeft: '3px solid #555', paddingLeft: '8px', marginBottom: '10px' } });
    parts.push({ id: 'il-slot-' + i + '-pick', text: (m.name || 'Pick a character') + (m.auto ? ' (auto)' : '') + (pickerOpen[i] ? '  ▴' : '  ▾') });
    parts.push({ id: 'il-slot-' + i + '-keep', text: m.auto ? '📌 Keep' : '✓ Kept' });
    parts.push({ id: 'il-slot-' + i + '-list', style: { display: pickerOpen[i] ? 'flex' : 'none', flexDirection: 'column', gap: '4px' } });
  }
  parts.push({ id: 'il-cast-add', disabled: n >= max });
  try { await api.v1.ui.updateParts(parts); } catch (e) { logError('updating the cast', e); }
  await refreshReviewWindow();
}

async function addSlot() {
  const n = await slotCount();
  if (n >= (await castMax())) { await status('The cast is full.'); return; }
  await writeSlot(n, emptySlot());
  await api.v1.storage.set('il-slotCount', n + 1);
  pickerOpen[n] = true; // open the picker right away
  characterListOpen[n] = true;
  await refreshCast();
}

async function removeSlot(i: number) {
  const n = await slotCount();
  if (i >= n) return;
  for (let j = i; j < n - 1; j++) await writeSlot(j, await readSlot(j + 1));
  await writeSlot(n - 1, emptySlot());
  await api.v1.storage.set('il-slotCount', n - 1);
  pickerOpen.length = 0;
  characterListOpen.length = 0;
  wardrobeOpen.length = 0;
  await refreshCast();
}

async function togglePicker(i: number) {
  pickerOpen[i] = !pickerOpen[i];
  await refreshCast();
}

const outfitCache = new Map<string, string>(); // lorebook name + text -> outfit tags found in the description

// Turns a lorebook entry into appearance tags. An "Image tags:"/"Appearance:" line is used as-is;
// otherwise the AI converts the description – for Lorebook Builder entries, their
// "Physical appearance" prose – into Look tags (and Outfit tags, remembered for the Outfit field).
async function appearanceFor(c: LoreEntry): Promise<string> {
  return (await appearanceInfo(c)).tags;
}
// ok = false when the AI could not convert the description and the raw text is used as a stopgap.
async function appearanceInfo(c: LoreEntry): Promise<{ tags: string; ok: boolean }> {
  if (c.appearance) return { tags: c.appearance, ok: true };
  const source = c.prose || c.text;
  const stopgap = source.replace(/\s+/g, ' ').slice(0, 300);
  if ((await setting('il-engine')) === 'none') return { tags: stopgap, ok: true };
  const saved = await savedLook(c);
  if (saved) {
    if (saved.o) outfitCache.set(c.name + '\n' + c.text, saved.o);
    return { tags: saved.l, ok: true };
  }
  await status('Reading ' + c.name + '’s look from the lorebook…');
  try {
    const response = await glmGenerate(
      [
        { role: 'system', content:
          'Convert the character description into image-generator tags. Answer in EXACTLY two lines:\n' +
          'Look: <ONLY physical appearance: start with 1girl, 1boy or 1other, then body, species features, hair, eyes – NO clothing>\n' +
          'Outfit: <ONLY the clothing and accessories they wear, as tags – nothing from the Look line – or none>' },
        { role: 'user', content: (await guidelinesFor(c.name + '\n' + c.text)) + c.name + ':\n' + source.slice(0, 3000) },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.4, max_tokens: 250 } as any,
      undefined,
      'background'
    );
    const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const look = /^\s*look\s*:\s*(.*)$/im.exec(raw);
    const outfit = /^\s*outfit\s*:\s*(.*)$/im.exec(raw);
    const tags = cleanTags(stripEmphasis(look ? look[1] : raw.split('\n')[0]));
    if (outfit && !/^(none|nothing|-)\.?$/i.test(outfit[1].trim())) {
      outfitCache.set(c.name + '\n' + c.text, outfitOnly(cleanTags(stripEmphasis(outfit[1])), tags));
    }
    if (tags) {
      await saveLook(c, tags, outfitCache.get(c.name + '\n' + c.text) || '');
      return { tags, ok: true };
    }
  } catch (e) {
    logError('reading ' + c.name + '’s look', e);
  }
  return { tags: stopgap, ok: false };
}

// 💾 Looks read from the lorebook are kept with the story, so a reload doesn't spend AI tokens on them again.
// The key includes the entry's text: editing the description reads it again.
type SavedLook = { l: string; o: string; t: number };
const LOOKS_KEEP = 200;
function textKey(t: string): string {
  let h = 5381;
  for (let k = 0; k < t.length; k++) h = ((h * 33) ^ t.charCodeAt(k)) >>> 0;
  return h.toString(36) + '.' + t.length;
}
async function savedLooks(): Promise<{ [k: string]: SavedLook }> {
  try {
    const v: any = await api.v1.storyStorage.getOrDefault('il-lookCache', {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch (_) { return {}; }
}
async function savedLook(c: LoreEntry): Promise<SavedLook | null> {
  const v = (await savedLooks())[c.name + '\n' + textKey(c.text)];
  return v && typeof v.l === 'string' && v.l ? v : null;
}
async function saveLook(c: LoreEntry, look: string, outfit: string) {
  try {
    const all = await savedLooks();
    all[c.name + '\n' + textKey(c.text)] = { l: look, o: outfit, t: Date.now() };
    const keys = Object.keys(all);
    if (keys.length > LOOKS_KEEP) {
      keys.sort((a, b) => (all[a].t || 0) - (all[b].t || 0));
      for (const k of keys.slice(0, keys.length - LOOKS_KEEP)) delete all[k];
    }
    await api.v1.storyStorage.set('il-lookCache', all);
  } catch (_) { /* only a cache */ }
}

// The usual outfit of a lorebook character: an "Outfit:" line, or what the description says they wear.
function usualOutfit(c: LoreEntry): string {
  return c.outfit || outfitCache.get(c.name + '\n' + c.text) || '';
}

async function pickCharacter(i: number, j: number) {
  const c = loreChars[j];
  if (!c) return;
  pickerOpen[i] = false;
  const current = await readSlot(i);
  const look = await cachedAppearance(c);
  await writeSlot(i, { ...current, name: c.name, prompt: look, outfit: usualOutfit(c) || current.outfit, auto: false });
  await refreshCast();
  await status(c.name + ' added. Edit the base prompt if you like – changes are only used for illustrations.');
}

async function pickCustom(i: number) {
  pickerOpen[i] = false;
  const current = await readSlot(i);
  await writeSlot(i, { ...current, name: current.name || 'Custom character', auto: false });
  await refreshCast();
}

function castParts(): any[] {
  const parts: any[] = [
    { type: 'text', text: '### Location', markdown: true, noTemplate: true },
    { type: 'textInput', storageKey: 'il-location' },
    ...check('Detect the location automatically from the story', 'il-autoLocation'),
    ...check('📍 Remember the background of each place: it is written once and reused for every later picture there, so the AI ' +
             'only adds what is different (time of day, weather, light). Saves AI tokens. A 👎 correction rewrites it', 'il-placeMemory'),
    note('Goes first in the Base Prompt, e.g. `white modern convenience store`. Turn detection off to keep your own text.'),
    { type: 'text', id: 'il-cast-header', text: '### Who is in it', markdown: true, noTemplate: true },
    note('When **Detect automatically** is on, every Illustrate finds who is physically in the scene and fills these slots ' +
         '(marked "auto"). Characters you pick yourself, or pin with **Keep**, stay. Anything you change here is only used for ' +
         'illustrations and is never written back to the lorebook.'),
    ...check('Detect automatically who is in the scene when illustrating', 'il-autoCast'),
    ...check('🔒 Automatic lock: when the new text shows no change of place or people, keep them and only plan the picture ' +
             '(saves AI tokens). Untick to read the whole scene for every picture', 'il-autoLock'),
    ...check('🪶 Same scene, short plan: when place and people are unchanged, plan the picture the short way (key moment, actions, ' +
             'interactions) even if the Scene plan is set to Standard – about half the AI tokens on those turns', 'il-sameLight'),
    ...check('👗 Outfits follow the story: for every picture the AI checks what each character is wearing at that moment and ' +
             'updates the Outfit field (also for characters you keep). Untick to keep the outfits you set', 'il-outfitFollow'),
    {
      type: 'row',
      content: [
        { type: 'button', text: '🔍 Detect now (location + characters)', callback: () => { detectOnly(); } },
        { type: 'button', text: 'Clear auto characters', callback: () => { clearAutoCast(); } },
      ],
    },
  ];
  for (let i = 0; i < MAX_SLOTS; i++) {
    parts.push({
      type: 'container',
      id: 'il-slot-' + i,
      style: { display: 'none' },
      content: [
        {
          type: 'row',
          content: [
            { type: 'button', id: 'il-slot-' + i + '-pick', text: 'Pick a character  ▾', callback: () => { togglePicker(i); } },
            { type: 'button', id: 'il-slot-' + i + '-keep', text: '📌 Keep', callback: () => { keepSlot(i); } },
            { type: 'button', text: 'Remove', callback: () => { removeSlot(i); } },
          ],
        },
        {
          type: 'container',
          id: 'il-slot-' + i + '-list',
          style: { display: 'none' },
          content: [
            ...loreChars.map((c, j) => ({ type: 'button', text: c.name, callback: () => { pickCharacter(i, j); } })),
            { type: 'button', text: 'Custom (type the prompt yourself)', callback: () => { pickCustom(i); } },
          ],
        },
        label('Name'),
        { type: 'textInput', storageKey: sk(i, 'name') },
        label('Character Base Prompt (body, hair, eyes…)'),
        { type: 'multilineTextInput', storageKey: sk(i, 'prompt') },
        label('Outfit'),
        { type: 'textInput', storageKey: sk(i, 'outfit') },
        { type: 'row', content: [{ type: 'checkboxInput', storageKey: sk(i, 'olock') }, label('🔒 Lock this outfit (the AI never changes it)')] },
        label('Outfit note for the AI (optional) – e.g. athletic, wears gym clothes outside. Empty = the "Outfit note:" line of the lorebook entry'),
        { type: 'textInput', storageKey: sk(i, 'onote') },
        { type: 'row', content: [{ type: 'checkboxInput', storageKey: sk(i, 'append') }, label('Let the AI fill Action and Interaction from the story')] },
        label('Character UC (optional)'),
        { type: 'textInput', storageKey: sk(i, 'uc') },
      ],
    });
  }
  parts.push({ type: 'button', id: 'il-cast-add', text: '+ Add character', callback: () => { addSlot(); } });
  parts.push({ type: 'button', text: '↻ Reload characters from the lorebook', callback: () => { rebuildPanel(); } });
  return parts;
}

// ---------------------------------------------------------------
// Automatic "who is in the scene" detection
// ---------------------------------------------------------------
const lookCache = new Map<string, string>(); // lorebook name + text -> appearance tags

async function cachedAppearance(c: LoreEntry): Promise<string> {
  return (await cachedAppearanceInfo(c)).tags;
}
// Only a look the AI really read is kept: a failed reading (no tokens…) is tried again next time.
async function cachedAppearanceInfo(c: LoreEntry): Promise<{ tags: string; ok: boolean }> {
  const key = c.name + '\n' + c.text;
  const have = lookCache.get(key);
  if (have !== undefined) return { tags: have, ok: true };
  const got = await appearanceInfo(c);
  if (got.ok) lookCache.set(key, got.tags);
  return got;
}

type Detected = { name: string; prompt: string; outfit: string; lore: LoreEntry | null };

// 🪪 A new character always gets a proper, unique NAME ("Bob", not "bartender"), so the character buttons are
// easy to tell apart and the lorebook entry has a real name. How the story refers to them ("the bartender")
// is remembered per story: the same person gets the same name again, and it becomes a lorebook key.
type GivenName = { n: string; a: string };
async function givenNames(): Promise<GivenName[]> {
  try {
    const v: any = await api.v1.storyStorage.getOrDefault('il-givenNames', []);
    return Array.isArray(v) ? v.filter((g) => g && g.n && g.a) : [];
  } catch (_) { return []; }
}
const plainLabel = (t: string) => String(t || '').trim().toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/["'.]/g, '').trim();
async function rememberName(name: string, alias: string) {
  if (!name || !plainLabel(alias) || plainLabel(alias) === plainLabel(name)) return;
  const list = (await givenNames()).filter((g) => g.n.toLowerCase() !== name.toLowerCase() && plainLabel(g.a) !== plainLabel(alias));
  list.push({ n: name, a: alias.trim() });
  try { await api.v1.storyStorage.set('il-givenNames', list.slice(-60)); } catch (_) { /* not saved */ }
}
async function aliasOf(name: string): Promise<string> {
  const g = (await givenNames()).find((x) => x.n.toLowerCase() === String(name || '').toLowerCase());
  return g ? g.a : '';
}
const GENERIC_WORD = /^(man|woman|girl|boy|lady|guy|child|kid|stranger|figure|person|guard|soldier|knight|bartender|barkeep|barmaid|innkeeper|merchant|shopkeeper|waitress|waiter|maid|servant|butler|priest|priestess|nun|witch|wizard|mage|thief|bandit|pirate|captain|king|queen|prince|princess|doctor|nurse|teacher|student|clerk|cashier|receptionist|driver|officer|cop|villager|farmer|hunter|elf|dwarf|orc|goblin|demon|angel|monster|creature|narrator|customer|patron|owner|boss|leader|elder|mother|father|sister|brother|daughter|son|wife|husband|character)s?$/i;
function looksLikeRole(name: string): boolean {
  const t = String(name || '').trim();
  if (!t) return true;
  if (/^(the|a|an|some|another|unknown|unnamed|mysterious|strange|old|young|tall|short|hooded|masked)\b/i.test(t)) return true;
  if (!/^\p{Lu}/u.test(t)) return true; // "bartender"
  return t.split(/\s+/).every((w) => GENERIC_WORD.test(w) || /^\d+$/.test(w)); // "Guard 2", "Bartender"
}
const NAME_POOL = {
  f: ['Mira', 'Lena', 'Tessa', 'Nora', 'Ivy', 'Clara', 'Elsa', 'Rhea', 'Sana', 'Dalia', 'Wren', 'Maren', 'Liora', 'Hana'],
  m: ['Bob', 'Tomas', 'Garrick', 'Felix', 'Jonas', 'Milo', 'Rurik', 'Aldo', 'Corin', 'Hale', 'Osric', 'Dane', 'Viktor', 'Emil'],
  x: ['Ash', 'Quinn', 'Robin', 'Sage', 'Rowan', 'Kai', 'Remy', 'Juno'],
};
function inventName(look: string, used: Set<string>): string {
  const pool = /\b\d?girls?\b|\bwoman\b|\bfemale\b/i.test(look) ? NAME_POOL.f : /\b\d?boys?\b|\bman\b|\bmale\b/i.test(look) ? NAME_POOL.m : NAME_POOL.x;
  const free = pool.filter((n) => !used.has(n.toLowerCase()));
  if (free.length) return free[Math.floor(Math.random() * free.length)];
  for (let k = 2; ; k++) { const n = pool[0] + ' ' + k; if (!used.has(n.toLowerCase())) return n; }
}
type DetectResult = { chars: Detected[]; location: string };

function findLore(lore: LoreEntry[], name: string): LoreEntry | null {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  return lore.find((c) => c.name.toLowerCase() === n) ||
         lore.find((c) => c.keys.some((k) => String(k).trim().toLowerCase() === n)) ||
         lore.find((c) => keyMatches(c.name, name)) || null;
}

// ---------------------------------------------------------------
// 🧑 Protagonist: who "you" / "I" is in the story (saved with the story)
// ---------------------------------------------------------------
const YOU_WORDS = /^(you|yourself|i|me|myself|the player|player|protagonist|the protagonist|narrator|the narrator|main character|mc)$/i;
const isYou = (name: string) => YOU_WORDS.test(String(name || '').trim().replace(/^["']|["'.]$/g, ''));

async function protagonist(): Promise<string> {
  return String((await presetGetValue('il-protagonist', '')) || '').trim();
}

// Replaces "You" / "I" in a detection result with the protagonist (or drops it when none is set).
async function resolveYou(chars: Detected[], lore: LoreEntry[]): Promise<Detected[]> {
  const hero = await protagonist();
  const out: Detected[] = [];
  let droppedYou = false;
  for (const d of chars) {
    if (!isYou(d.name)) { out.push(d); continue; }
    if (!hero) { droppedYou = true; continue; }
    if (out.some((x) => x.name.toLowerCase() === hero.toLowerCase())) continue;
    out.push({ name: hero, prompt: '', outfit: d.outfit, lore: findLore(lore, hero) });
  }
  // The protagonist may also be listed under their own name – keep only one.
  const seen = new Set<string>();
  const unique = out.filter((d) => { const k = d.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  if (droppedYou) await status('"You" is in the scene – choose your 🧑 Protagonist (in Who is in it) so they can be drawn.');
  return unique;
}

let protagonistListOpen = false;

async function setProtagonist(name: string) {
  await presetSetValue('il-protagonist', name);
  protagonistListOpen = false;
  // Slots that were made up for "You" are replaced by the protagonist at the next detection.
  await status(name ? 'Protagonist: ' + name + ' – "you" / "I" in the story is ' + name + '.' : 'No protagonist – "you" is left out of the pictures.');
  await refreshReviewWindow();
}

async function protagonistParts(): Promise<any[]> {
  const hero = await protagonist();
  const names = new Set<string>();
  for (const c of loreChars) names.add(c.name);
  try { for (const p of await getCharacterPresets()) names.add(p.name); } catch (_) { /* no presets */ }
  const parts: any[] = [{
    type: 'row',
    content: [
      label('🧑 Protagonist ("you" / "I"):'),
      { type: 'button', text: (hero || 'not set') + (protagonistListOpen ? '  ▴' : '  ▾'),
        callback: () => { protagonistListOpen = !protagonistListOpen; refreshReviewWindow(); } },
    ],
  }];
  if (protagonistListOpen) {
    const list = [...names].filter((nm) => !isYou(nm)).sort((a, b) => a.localeCompare(b));
    if (!list.length) parts.push(note('No characters yet – add your protagonist to the lorebook or save them as a character first.'));
    for (const nm of list) parts.push({ type: 'button', text: (nm === hero ? '✓ ' : '') + nm, callback: () => { setProtagonist(nm); } });
    parts.push({ type: 'button', text: 'Nobody – leave "you" out of the pictures', callback: () => { setProtagonist(''); } });
  }
  return parts;
}

// Without GLM: lorebook characters whose name or keys are mentioned.
function detectByKeywords(story: string, lore: LoreEntry[], hero = ''): Detected[] {
  const found: Detected[] = lore
    .filter((c) => c.keys.some((k) => keyMatches(k, story)))
    .map((c) => ({ name: c.name, prompt: '', outfit: c.outfit, lore: c }));
  if (hero && /\b(you|your|I|my|me)\b/.test(story) && !found.some((d) => d.name.toLowerCase() === hero.toLowerCase())) {
    found.unshift({ name: hero, prompt: '', outfit: '', lore: findLore(lore, hero) });
  }
  return found;
}

const LOCATION_RULE =
  'a short description of WHERE the scene takes place right now, as an English image tag phrase that says what KIND of place ' +
  'it is (e.g. "white modern convenience store", "forest clearing at night", "castle throne room") – no characters. If the ' +
  'characters are in one room or part of a bigger place, name that room (e.g. "casino back office", not just "casino")';

// ---- Sticky location: only replaced when the scene really moves somewhere else ----
const LOCATION_STOP_WORDS = new Set(['the', 'and', 'with', 'from', 'into', 'inside', 'interior', 'exterior', 'outside',
  'night', 'day', 'daytime', 'evening', 'morning', 'indoors', 'outdoors', 'scene', 'background', 'room',
  // lighting / mood words describe the moment, not the place
  'lighting', 'light', 'lights', 'lit', 'fluorescent', 'neon', 'dim', 'bright', 'warm', 'cold', 'soft', 'sunlight',
  'moonlight', 'candlelight', 'sunset', 'sunrise', 'dusk', 'dawn', 'rain', 'rainy', 'snowy', 'foggy', 'cloudy', 'sunny',
  'quiet', 'empty', 'crowded', 'cozy', 'atmosphere', 'view', 'wide', 'shot', 'angle']);

function locationWords(t: string): Set<string> {
  return new Set(String(t || '').toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/)
    .filter((w) => w.length >= 3 && !LOCATION_STOP_WORDS.has(w)));
}

// Same place in other words? (most of the shorter description's key words appear in the other)
function samePlace(a: string, b: string): boolean {
  const A = locationWords(a);
  const B = locationWords(b);
  if (!A.size || !B.size) return false;
  let common = 0;
  A.forEach((w) => { if (B.has(w)) common++; });
  return common / Math.min(A.size, B.size) >= 0.6;
}

// Tells the AI the current location (and saved places) so it only reports a real change.
async function locationQuestion(): Promise<{ intro: string; line: string }> {
  const current = String((await setting('il-location')) || '').trim();
  let presets: LocationPreset[] = [];
  try { presets = await getLocationPresets(); } catch (_) { /* no presets */ }
  let intro = '';
  try {
    const ph: any = await presetGetValue('il-placeHint', null);
    if (ph && ph.name) intro += ph.known && current
      ? 'The player has just gone to "' + ph.name + '" – that IS the current location given below. Answer SAME unless the passage clearly ends somewhere else.\n'
      : 'The player has just gone to "' + ph.name + '"' + (ph.d ? ' (' + ph.d + ')' : '') + '. Unless the passage clearly ends somewhere else, the Location is that place: ' +
        'say in English image tags what kind of place it is (a name alone tells the image generator nothing), e.g. "casino hall, slot machines".\n';
  } catch (_) { /* no map */ }
  if (current) {
    intro += 'Current location: "' + current + '". Keep it unless the passage CLEARLY shows the scene is now somewhere else ' +
      '(the characters went into another room, building or area, travelled, or the story cut to a different place). ' +
      'Small details (time passing, weather, someone arriving) do NOT change the location.\n';
  }
  if (presets.length) {
    intro += 'Saved locations: ' + presets.map((p) => '"' + p.value + '"').join('; ') +
      '. If the scene moves to one of these places, write its exact text.\n';
  }
  try {
    const places = await lorePlaces();
    if (places.length) {
      intro += 'Places from the lorebook (if the scene is in one of these, start with its name and describe it ' +
        'consistently with its description):\n' +
        places.slice(0, 15).map((pl) => '- ' + pl.name + ': ' + loreBody(pl).slice(0, 250)).join('\n') + '\n';
    }
  } catch (_) { /* no places */ }
  const line = current
    ? 'Location: <SAME if it is still the same place; otherwise ' + LOCATION_RULE + '>'
    : 'Location: <' + LOCATION_RULE + '>';
  return { intro: intro ? intro + '\n' : '', line };
}

// The detection question in pieces, so it can be asked alone or together with the scene plan.
async function detectQuestion(story: string, lore: LoreEntry[], max: number): Promise<{ head: string; rules: string; format: string; guide: string }> {
  const lq = await locationQuestion();
  const known = lore.length
    ? lore.map((c) =>
        '- ' + c.name +
        (c.keys.length > 1 ? ' (also: ' + c.keys.filter((k) => k !== c.name).slice(0, 5).join(', ') + ')' : '') +
        (c.outfit ? ' – usually wears: ' + c.outfit : c.prose ? ' – described as: ' + c.prose.slice(0, 300) : '')
      ).join('\n')
    : '(none)';
  const guide = await guidelinesFor([story, lore.map((c) => c.name).join(', '), String((await setting('il-location')) || '')].join('\n'));
  const hero = await protagonist();
  const heroNote = hero
    ? 'The protagonist – "you" / "I" in the passage – is ' + hero + '. If the protagonist is in the scene, list them as "Present: ' + hero +
      ' | <outfit>", never as a new character.' + (findLore(lore, hero) ? '' : ' (' + hero + ' is a known character.)') + '\n\n'
    : 'The protagonist ("you" / "I") has no known look – do NOT list them, neither as Present nor as New.\n\n';
  const given = (await givenNames()).filter((g) => !findLore(lore, g.n)).slice(-20);
  // 👗 what the characters of the last picture wore, so a change of clothes made earlier is not lost
  let wearing = '';
  if ((await setting('il-outfitFollow')) !== false) {
    const worn: string[] = [];
    const slots = await slotCount();
    for (let i = 0; i < slots; i++) {
      const m = await readSlot(i);
      if (m.name && m.outfit) worn.push('- ' + m.name + ': ' + m.outfit + ((await outfitRuleOf(m.name)).l ? ' (FIXED – always give exactly this)' : ''));
    }
    if (worn.length) wearing = 'What they wore in the last picture:\n' + worn.join('\n') + '\n\n';
  }
  // 👗 notes that say what a character wears in which situation
  const habitMap = await outfitRuleMap();
  const habitNames = [...lore.map((c) => c.name), ...given.map((g) => g.n), hero || ''].filter(Boolean);
  const noteOf = (nm: string) => (habitMap[nm.toLowerCase()] && habitMap[nm.toLowerCase()].n) || loreOutfitNote(nm);
  const habits = habitNames.filter((nm, k) => habitNames.indexOf(nm) === k && noteOf(nm) && !(habitMap[nm.toLowerCase()] && habitMap[nm.toLowerCase()].l))
    .slice(0, 12).map((nm) => '- ' + nm + ': ' + noteOf(nm));
  if (habits.length) wearing += 'Outfit habits (what a character wears in which situation):\n' + habits.join('\n') + '\n\n';
  const habitRule = habits.length ? ' When the situation matches a character\'s outfit habit (place, activity, weather, time of day), give the outfit the habit calls for.' : '';
  const head =
    guide +
    lq.intro +
    heroNote +
    'Known characters from the lorebook:\n' + known + (hero && !findLore(lore, hero) ? '\n- ' + hero + ' (the protagonist, "you")' : '') + '\n\n' +
    (given.length ? 'Names already given to characters of this story who are not in the lorebook yet – when one of them is present, ' +
      'list them with a "New:" line using the SAME name:\n' + given.map((g) => '- ' + g.n + ' = ' + g.a).join('\n') + '\n\n' : '') +
    wearing +
    'Passage:\n"""\n' + story + '\n"""\n\n';
  const rules =
    'List everyone who is PHYSICALLY PRESENT at the END of the NEW text – in its last paragraphs, where the scene stands ' +
    'now. Someone who was there earlier in the new text but left, went elsewhere or was only there for a while does NOT ' +
    'count. Be strict – when unsure, leave them out:\n' +
    '- Do NOT count characters who are only mentioned, heard, remembered, thought of, talked about, or who already left.\n' +
    '- Do NOT count characters who appear only in the EARLIER part (context) and not in the new text.\n' +
    '- Do NOT add unnamed background people (crowd, guards, passers-by, customers…) unless they actively do something ' +
    'or are spoken to in the new text.\n' +
    'If the story is told in first or second person ("I" / "you"), the narrator counts only if they would be visible in the picture.\n' +
    'For each one, give the OUTFIT they are wearing right now as tags. If the passage does not say, use ' +
    (/last picture/.test(wearing) ? 'what they wore in the last picture (listed above), or else ' : '') + 'what they usually wear.' + habitRule + '\n' +
    'A "New:" character ALWAYS gets a proper personal NAME (like "Bob") – never a role or a description (not "bartender", not ' +
    '"old man"). Use the name the story gives them. If the story never names them, invent a fitting first name that nobody else ' +
    'in the story or in the lists above has.\n';
  const format =
    lq.line + '\n' +
    'Present: <name from the known list> | <outfit tags: clothes and worn accessories only – no hair, eyes, body or species features>\n' +
    '(one "Present:" line per known character in the scene)\n' +
    'New: <proper NAME> | <how the story refers to them, e.g. the bartender> | <appearance tags starting with 1girl / 1boy / 1other, then body, hair, eyes – NO clothing> | <outfit tags: clothes and worn accessories only>\n' +
    '(one "New:" line per present character who is NOT in the known list; at most ' + max + ' characters in total)';
  return { head, rules, format, guide };
}

async function detectWithGlm(story: string, lore: LoreEntry[], max: number): Promise<DetectResult> {
  const q = await detectQuestion(story, lore, max);
  const userMsg = q.head + q.rules + 'Answer in EXACTLY this format, nothing else:\n' + q.format;
  const response = await glmGenerate(
    [
      { role: 'system', content: 'You identify where a story scene takes place and which characters are physically present, and what they wear.' },
      { role: 'user', content: userMsg },
    ] as any,
    { model: String(await setting('il-glmModel')), temperature: 0.2, max_tokens: 450 } as any,
    undefined,
    'background'
  );
  return parseDetect(String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, ''), lore);
}

async function parseDetect(raw: string, lore: LoreEntry[]): Promise<DetectResult> {
  const hero = await protagonist();
  const out: Detected[] = [];
  let location = '';
  const addKnown = (c: LoreEntry, outfit: string) => {
    const existing = out.find((d) => d.lore === c);
    if (existing) { if (!existing.outfit && outfit) existing.outfit = outfit; return; }
    out.push({ name: c.name, prompt: '', outfit: outfit || c.outfit, lore: c });
  };
  for (const line of raw.split(/\r?\n/)) {
    const lm = /^\s*location\s*:\s*(.*)$/i.exec(line);
    if (lm) { location = cleanTags(stripEmphasis(lm[1].replace(/^["']|["']$/g, ''))); continue; }
    const pm = /^\s*present\s*:\s*(.*)$/i.exec(line);
    if (pm) {
      const [namePart, outfitPart] = pm[1].split('|');
      const outfit = outfitPart ? outfitOnly(cleanTags(stripEmphasis(outfitPart))) : '';
      // "Present: A, B" (no outfit) is accepted too
      const names = outfitPart ? [namePart] : namePart.split(',');
      for (const name of names) {
        const n = name.trim().replace(/^["']|["'.]$/g, '');
        if (!n || /^none$/i.test(n)) continue;
        const c = findLore(lore, n);
        if (c) addKnown(c, outfit);
        else if (isYou(n)) out.push({ name: n, prompt: '', outfit, lore: null });
      }
      continue;
    }
    const nm = /^\s*new\s*:\s*(.*)$/i.exec(line);
    if (nm) {
      const bits = nm[1].split('|').map((b) => b.trim());
      let name = bits[0].replace(/^["']|["']$/g, '').trim();
      if (!name || /^none$/i.test(name)) continue;
      // "name | how the story calls them | look | outfit" – the older "name | look | outfit" is read too
      let li = bits.findIndex((b, i) => i >= 1 && /\b1(girl|boy|other)\b/i.test(b));
      if (li < 0) li = bits.length >= 4 ? 2 : 1;
      let alias = li >= 2 ? bits[1].replace(/^["']|["']$/g, '').trim() : '';
      if (/^(none|-|n\/a|same)$/i.test(alias)) alias = '';
      const look = cleanTags(stripEmphasis(bits[li] || ''));
      const outfit = outfitOnly(cleanTags(stripEmphasis(bits[li + 1] || '')), look);
      const c = findLore(lore, name) || (alias ? findLore(lore, alias) : null); // GLM sometimes lists a known character as "new"
      if (c) { addKnown(c, outfit); continue; }
      if (!look) continue;
      // 🪪 a proper, unique name – the same one as before for the same person
      const given = await givenNames();
      const before = given.find((g) => [alias, name].some((t) => t && plainLabel(t) === plainLabel(g.a)));
      if (before) { if (looksLikeRole(name)) alias = alias || name; name = before.n; }
      else if (looksLikeRole(name)) {
        const used = new Set<string>([...lore.map((x) => x.name.toLowerCase()), ...given.map((g) => g.n.toLowerCase()), ...out.map((d) => d.name.toLowerCase()), hero.toLowerCase()]);
        alias = alias || name;
        name = inventName(look, used);
      }
      if (alias) await rememberName(name, alias);
      if (!out.some((d) => d.name.toLowerCase() === name.toLowerCase())) out.push({ name, prompt: look, outfit, lore: null });
    }
  }
  // "Present: Selka" may not match the lorebook if Selka only exists as a saved character.
  if (hero && /present\s*:\s*[^|\n]*\b/i.test(raw)) {
    const heroLine = new RegExp('^\\s*present\\s*:\\s*' + hero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(\\|\\s*(.*))?$', 'im').exec(raw);
    if (heroLine && !out.some((d) => d.name.toLowerCase() === hero.toLowerCase())) {
      out.push({ name: hero, prompt: '', outfit: cleanTags(stripEmphasis(heroLine[2] || '')), lore: null });
    }
  }
  return { chars: await resolveYou(out, lore), location };
}

async function detectLocation(story: string): Promise<string> {
  const lq = await locationQuestion();
  const response = await glmGenerate(
    [
      { role: 'system', content: 'You identify where a story scene takes place.' },
      { role: 'user', content: lq.intro + 'Passage:\n"""\n' + story + '\n"""\n\nAnswer with ONLY this line:\n' + lq.line },
    ] as any,
    { model: String(await setting('il-glmModel')), temperature: 0.2, max_tokens: 120 } as any,
    undefined,
    'background'
  );
  const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  return cleanTags(stripEmphasis(raw.replace(/^\s*location\s*:\s*/i, '').replace(/^["']|["']$/g, '')));
}

async function updateLocation(location: string) {
  if (!location || !(await setting('il-autoLocation'))) return;
  const current = String((await setting('il-location')) || '').trim();
  if (/^same\b/i.test(location.trim())) return; // the AI says the scene hasn't moved
  if (current && samePlace(current, location)) return; // same place in other words – keep your wording
  // Back to a saved place? Use its exact saved text.
  try {
    const preset = (await getLocationPresets()).find((p) => samePlace(p.value, location));
    if (preset) location = preset.value;
  } catch (_) { /* no presets */ }
  if (location === current) return;
  // the story moved on by itself: this is no longer the place you went to on the map (the move right after arriving IS that place)
  try {
    const ph: any = await presetGetValue('il-placeHint', null);
    const arriving = (await presetGetValue('il-mapPlaceFresh', false)) === true && !(ph && ph.known); // a remembered place has its location already
    if (!arriving) await presetSetValue('il-mapPlace', '');
  } catch (_) { /* no map */ }
  await api.v1.storage.set('il-location', location);
  // 📌 characters kept by hand stay only until the scene moves: in a new place the story decides who is there
  // (🔒 Lock scene still keeps everyone)
  if (current) {
    const n = await slotCount();
    for (let i = 0; i < n; i++) { const m = await readSlot(i); if (!m.auto && m.name) await writeSlot(i, { ...m, auto: true }); }
  }
  await status('The scene moved – new location: ' + location);
}

// Fills the "Who is in it" slots with the characters present in the scene (and the location).
// Characters you picked yourself or pinned with "Keep" stay; automatic ones are replaced.
async function detectCast(story: string, ready: DetectResult | null = null): Promise<CastMember[]> {
  await syncOutfitRules();
  const max = await castMax();
  const lore = await listLoreCharacters();
  loreChars = lore;
  if (!ready) await status('Identifying where the scene is and who is in it…');

  let result: DetectResult = ready || { chars: [], location: '' };
  if (ready) { /* already detected, together with the scene plan */ }
  else if ((await setting('il-engine')) === 'none') {
    result.chars = detectByKeywords(story, lore, await protagonist());
  } else {
    try {
      result = await detectWithGlm(story, lore, max);
    } catch (e: any) {
      if (/Out of AI tokens/i.test(String(e && e.message))) throw e; // stop here with the clear message
      logError('identifying characters with GLM (using name matching instead)', e);
      result.chars = detectByKeywords(story, lore, await protagonist());
    }
  }
  await updateLocation(result.location);

  const n = await slotCount();
  const kept: CastMember[] = [];
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (!m.auto && (m.name || m.prompt)) kept.push(m);
  }
  // Kept characters with an empty Outfit field get the outfit found in the story (always, when outfits follow the story).
  const follow = (await setting('il-outfitFollow')) !== false && (await setting('il-engine')) !== 'none';
  // 🔒 a locked outfit stays exactly as it was in the last picture
  const lockedOutfit: { [name: string]: string } = {};
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (m.name && m.outfit && (await outfitRuleOf(m.name)).l) lockedOutfit[m.name.toLowerCase()] = m.outfit;
  }
  for (const m of kept) {
    if (m.outfit && (!follow || lockedOutfit[m.name.toLowerCase()])) continue;
    const d = result.chars.find((x) => x.name.toLowerCase() === m.name.toLowerCase());
    if (d && d.outfit) m.outfit = d.outfit;
  }
  const keptNames = new Set(kept.map((m) => m.name.toLowerCase()));

  const added: CastMember[] = [];
  for (const d of result.chars) {
    if (kept.length + added.length >= max) break;
    if (keptNames.has(d.name.toLowerCase())) continue;
    const preset = await findCharacterPreset(d.name);
    const made = preset ? preset.look : (d.lore ? await cachedAppearance(d.lore) : d.prompt);
    if (!made) continue;
    const prompt = preset ? made : await withLookExtras(d.name, made); // ➕ tags given to this character beforehand
    added.push({
      name: d.name,
      prompt,
      // the story's outfit wins when it differs from the usual one; otherwise the ⭐ default from the wardrobe
      outfit: lockedOutfit[d.name.toLowerCase()] || (follow && d.outfit && d.outfit.toLowerCase() !== (d.lore ? usualOutfit(d.lore) : '').toLowerCase() ? d.outfit : '') ||
        (await defaultOutfitFor(d.name)) || d.outfit || (d.lore ? usualOutfit(d.lore) : '') || '',
      action: '',
      extra: '',
      interaction: '',
      target: '',
      append: true,
      uc: preset ? preset.uc : '',
      auto: true,
    });
  }

  const cast = [...kept, ...added];
  for (let i = 0; i < cast.length; i++) await writeSlot(i, cast[i]);
  for (let i = cast.length; i < n; i++) await writeSlot(i, emptySlot());
  await api.v1.storage.set('il-slotCount', cast.length);
  pickerOpen.length = 0;
  await refreshCast();
  const where = String((await setting('il-location')) || '').trim();
  await status(
    (where ? 'Location: ' + where + ' · ' : '') +
    (cast.length ? 'In the scene: ' + cast.map((c) => c.name || 'Character').join(', ') : 'Nobody identified in the scene.')
  );
  return cast.filter((m) => m.prompt);
}

// Location only (used when automatic character detection is off).
async function detectLocationOnly(story: string) {
  if (!(await setting('il-autoLocation')) || (await setting('il-engine')) === 'none') return;
  try {
    await status('Identifying where the scene is…');
    await updateLocation(await detectLocation(story));
  } catch (e) {
    logError('identifying the location', e);
  }
}

async function detectOnly() {
  if (busy) return;
  busy = true;
  try {
    const story = await readStory();
    if (!story) throw new Error('No story text found.');
    await detectCast(story);
    if (!(await setting('il-autoCast'))) await detectLocationOnly(story);
  } catch (e: any) {
    await status('Error: ' + (e && e.message ? e.message : String(e)));
  } finally {
    busy = false;
  }
}

async function keepSlot(i: number) {
  const m = await readSlot(i);
  await writeSlot(i, { ...m, auto: !m.auto });
  await refreshCast();
}

async function clearAutoCast() {
  const n = await slotCount();
  const kept: CastMember[] = [];
  for (let i = 0; i < n; i++) {
    const m = await readSlot(i);
    if (!m.auto) kept.push(m);
  }
  for (let i = 0; i < n; i++) await writeSlot(i, kept[i] || emptySlot());
  await api.v1.storage.set('il-slotCount', kept.length);
  pickerOpen.length = 0;
  await refreshCast();
}

// ---------------------------------------------------------------
// Illustration window: review & edit, then generate
// (nothing is written into the story)
// ---------------------------------------------------------------
// The request line at the bottom of the window is read by the
// "NovelAI Illustration Renderer" Violentmonkey script, which hides it
// and shows the image in its place.
const REQUEST_PREFIX = '[[illustration-request:';
// 🔌 Version of the hidden lines and buttons shared with the Violentmonkey renderer. Raise it together with the
// renderer's BRIDGE_VERSION when either side changes them, so an old copy on one side says so instead of failing quietly.
const BRIDGE_VERSION = 2;
// Labels the renderer looks for in this panel – the renderer has the same list (SCRIPT_UI). Keep both in step.
const SCRIPT_UI = {
  continue: '▶ Continue story',
  turnLabel: '✍️ Your turn',
  turn: { do: '▶ Do', say: '▶ Say', story: '▶ Story', write: '▶ Write' },
  editLabel: '✏️ Text edit',
  editButton: '✏️ Apply text edit',
  castLabel: '🧩 Cast edit',
  castButton: '🧩 Apply cast edit',
};
const VIEWER_LINE = '[[illustration-viewer]]';
let illustrationWindow: any = null;
const SCRIPT_VERSION = '3.74.1';
let currentLine = '';   // request / viewer line shown under the review controls
// ❗ The last error of the picture steps, for the renderer: it shows a red "!" on the picture.
// Cleared as soon as a new picture is requested.
const ERROR_MARK = '[[illustration-error]]';
let errorLine = '';
async function reportError(message: string) {
  const outOfTokens = /token|budget|allowed output|output limit|rate limit|too many|429/i.test(message);
  const m = outOfTokens
    ? 'The AI ran out of tokens for now (NovelAI gives scripts a limited amount every few minutes), so no picture was made. ' +
      'Wait a few minutes, then press 🎨 Generate image or 🤖 Rewrite. (' + message + ')'
    : message;
  errorLine = ERROR_MARK + ' ' + JSON.stringify({ m, at: Date.now() });
  try { await api.v1.ui.updateParts([{ id: 'il-error', text: errorLine } as any]); } catch (_) { /* panel may be closed */ }
}
async function clearError() {
  if (!errorLine) return;
  errorLine = '';
  try { await api.v1.ui.updateParts([{ id: 'il-error', text: ERROR_MARK } as any]); } catch (_) { /* panel may be closed */ }
}
let lastStatus = 'Ready.';

async function windowIsOpen(): Promise<boolean> {
  if (!illustrationWindow) return false;
  try {
    const closed = typeof illustrationWindow.isClosed === 'function'
      ? await illustrationWindow.isClosed()
      : illustrationWindow.isClosed;
    return !closed;
  } catch (_) {
    return false;
  }
}

// ---------------------------------------------------------------
// Presets saved in this story (locations and characters)
// ---------------------------------------------------------------
type LocationPreset = { name: string; value: string };
type CharacterPreset = { name: string; look: string; outfit: string; uc: string };

// Story storage keeps presets with the story; falls back to account storage if unavailable.
async function presetGet(key: string): Promise<any[]> {
  try {
    const v = await api.v1.storyStorage.getOrDefault(key, []);
    return Array.isArray(v) ? v : [];
  } catch (e) {
    const v = await api.v1.storage.getOrDefault('story-' + key, []);
    return Array.isArray(v) ? v : [];
  }
}
async function presetSet(key: string, value: any[]) {
  try {
    await api.v1.storyStorage.set(key, value);
  } catch (e) {
    await api.v1.storage.set('story-' + key, value);
  }
}
async function presetGetValue(key: string, fallback: any): Promise<any> {
  try { return await api.v1.storyStorage.getOrDefault(key, fallback); }
  catch (e) { return await api.v1.storage.getOrDefault('story-' + key, fallback); }
}
async function presetSetValue(key: string, value: any) {
  try { await api.v1.storyStorage.set(key, value); }
  catch (e) { await api.v1.storage.set('story-' + key, value); }
}
const getLocationPresets = (): Promise<LocationPreset[]> => presetGet('il-locationPresets');
// Saved characters keep only the appearance (Look + UC). Outfits live in the 👗 wardrobe.
// Older saves that still carry an outfit are moved into the wardrobe the first time they're read.
async function getCharacterPresets(): Promise<CharacterPreset[]> {
  const list: CharacterPreset[] = await presetGet('il-characterPresets');
  const withOutfit = list.filter((p) => p && String(p.outfit || '').trim());
  if (!withOutfit.length) return list;
  const wardrobe = await presetGet('il-wardrobe');
  for (const p of withOutfit) {
    const outfit = String(p.outfit).trim();
    if (!wardrobe.some((w: any) => sameName(w.owner, p.name) && w.outfit.toLowerCase() === outfit.toLowerCase())) {
      const first = !wardrobe.some((w: any) => sameName(w.owner, p.name));
      wardrobe.push({ name: 'Usual outfit', outfit, owner: p.name, def: first });
    }
    p.outfit = '';
  }
  await presetSet('il-wardrobe', wardrobe);
  await presetSet('il-characterPresets', list);
  return list;
}
const sameName = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

async function findCharacterPreset(name: string): Promise<CharacterPreset | null> {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  return (await getCharacterPresets()).find((p) => p.name.trim().toLowerCase() === n) || null;
}

// Dropdown state for the review window
let locationListOpen = false;
const characterListOpen: boolean[] = [];
let pendingDelete = ''; // "loc:<index>" or "char:<index>" waiting for a second click

async function saveLocationPreset() {
  const value = String((await setting('il-location')) || '').trim();
  if (!value) { await status('Type a location first, then press 💾 Save location.'); return; }
  const list = await getLocationPresets();
  const existing = list.find((p) => p.value.toLowerCase() === value.toLowerCase());
  if (!existing) list.push({ name: value.length > 60 ? value.slice(0, 57) + '…' : value, value });
  await presetSet('il-locationPresets', list);
  await status(existing ? 'That location is already saved.' : 'Location saved: ' + value);
  await refreshReviewWindow();
}

async function applyLocationPreset(index: number) {
  const p = (await getLocationPresets())[index];
  if (!p) return;
  await api.v1.storage.set('il-location', p.value);
  await api.v1.storage.set('il-autoLocation', false); // keep the chosen location
  locationListOpen = false;
  await status('Location set to "' + p.name + '" (automatic location detection turned off).');
  await refreshReviewWindow();
}

async function deleteLocationPreset(index: number) {
  const key = 'loc:' + index;
  if (pendingDelete !== key) { pendingDelete = key; await refreshReviewWindow(); return; }
  pendingDelete = '';
  const list = await getLocationPresets();
  const [removed] = list.splice(index, 1);
  await presetSet('il-locationPresets', list);
  await status(removed ? 'Deleted saved location "' + removed.name + '".' : '');
  await refreshReviewWindow();
}

async function saveCharacterPreset(i: number) {
  const m = await readSlot(i);
  if (!m.name || !m.prompt) { await status('Give the character a Name and a Look before saving.'); return; }
  const list = await getCharacterPresets();
  const preset: CharacterPreset = { name: m.name, look: m.prompt, outfit: '', uc: m.uc };
  const at = list.findIndex((p) => p.name.toLowerCase() === m.name.toLowerCase());
  if (at >= 0) list[at] = preset; else list.push(preset);
  await presetSet('il-characterPresets', list);
  await writeSlot(i, { ...m, auto: false });
  await status((at >= 0 ? 'Updated' : 'Saved') + ' the appearance of "' + m.name + '" (the outfit is not part of it – use 👗 Wardrobe for outfits).');
  await refreshCast();
}

async function applyCharacterPreset(i: number, index: number) {
  const p = (await getCharacterPresets())[index];
  if (!p) return;
  const m = await readSlot(i);
  const outfit = (await defaultOutfitFor(p.name)) || m.outfit;
  await writeSlot(i, { ...m, name: p.name, prompt: p.look, outfit, uc: p.uc, auto: false });
  characterListOpen[i] = false;
  await status('Loaded the appearance of "' + p.name + '"' + (outfit && outfit !== m.outfit ? ' with their ⭐ default outfit.' : '.'));
  await refreshCast();
}

// 📥 Turn every lorebook character into a saved character (presets you already have are kept as they are).
async function importLorebookPresets() {
  await runBusy(async () => {
    const lore = await listLoreCharacters();
    if (!lore.length) { await status('No characters found in the lorebook.'); return; }
    const list = await getCharacterPresets();
    const have = new Set(list.map((p) => p.name.trim().toLowerCase()));
    const todo = lore.filter((c) => !have.has(c.name.trim().toLowerCase()));
    if (!todo.length) { await status('All ' + lore.length + ' lorebook characters are already saved.'); return; }
    const added: string[] = [];
    const failed: string[] = [];
    for (let k = 0; k < todo.length; k++) {
      const c = todo[k];
      await status('Saving ' + c.name + ' (' + (k + 1) + ' of ' + todo.length + ')…');
      try {
        const got = await cachedAppearanceInfo(c); // also finds their outfit in the description
        if (!got.ok) { failed.push(c.name); continue; } // don't save the raw description as their look
        const look = got.tags;
        if (!look) continue;
        list.push({ name: c.name, look: await withLookExtras(c.name, look), outfit: '', uc: '' });
        added.push(c.name);
        await presetSet('il-characterPresets', list); // save as we go
        const usual = usualOutfit(c);
        if (usual) await addToWardrobe(c.name, 'Usual outfit', usual, true);
      } catch (e) {
        logError('saving ' + c.name + ' as a preset', e);
      }
    }
    const skipped = lore.length - todo.length;
    await status(
      (added.length ? 'Saved ' + added.length + ' lorebook character' + (added.length > 1 ? 's' : '') + ': ' + added.join(', ') + '.' : 'No new characters were saved.') +
      (skipped ? ' ' + skipped + (skipped === 1 ? ' was already saved and was' : ' were already saved and were') + ' kept as they are.' : '') +
      (failed.length ? ' Could not read the look of ' + failed.join(', ') + ' (AI tokens or an error), so ' +
        (failed.length > 1 ? 'they were' : 'it was') + ' not saved – click again later to try again.' : '')
    );
    await refreshReviewWindow();
  });
}

// 🗑 Delete every saved character of this story (second click within 6 seconds confirms).
let confirmClearPresetsUntil = 0;
async function clearCharacterPresets() {
  const list = await getCharacterPresets();
  if (!list.length) { await status('There are no saved characters.'); return; }
  if (Date.now() > confirmClearPresetsUntil) {
    confirmClearPresetsUntil = Date.now() + 6000;
    await status('This deletes all ' + list.length + ' saved characters of this story. Click "🗑 Clear saved characters" again within 6 seconds to confirm.');
    await refreshReviewWindow();
    return;
  }
  confirmClearPresetsUntil = 0;
  await presetSet('il-characterPresets', []);
  characterListOpen.length = 0;
  await status('Deleted ' + list.length + ' saved characters. Your lorebook and the characters in the scene were not changed.');
  await refreshReviewWindow();
}

async function deleteCharacterPreset(index: number) {
  const key = 'char:' + index;
  if (pendingDelete !== key) { pendingDelete = key; await refreshReviewWindow(); return; }
  pendingDelete = '';
  const list = await getCharacterPresets();
  const [removed] = list.splice(index, 1);
  await presetSet('il-characterPresets', list);
  await status(removed ? 'Deleted saved character "' + removed.name + '".' : '');
  await refreshReviewWindow();
}

// ---------------------------------------------------------------
// 👗 Wardrobe: saved outfits, separate from the character's appearance.
// Each outfit belongs to a character (or to nobody = anyone can wear it); one per character can be ⭐ default,
// which is put on automatically when the character is detected or loaded.
// ---------------------------------------------------------------
type WardrobeItem = { name: string; outfit: string; owner: string; def: boolean };
const wardrobeOpen: boolean[] = [];

async function getWardrobe(): Promise<WardrobeItem[]> {
  await getCharacterPresets(); // moves outfits of older saved characters in here
  return (await presetGet('il-wardrobe')).filter((w: any) => w && String(w.outfit || '').trim());
}

async function defaultOutfitFor(name: string): Promise<string> {
  if (!String(name || '').trim()) return '';
  const own = (await getWardrobe()).filter((w) => sameName(w.owner, name));
  const d = own.find((w) => w.def);
  return d ? d.outfit : '';
}

async function addToWardrobe(owner: string, name: string, outfit: string, makeDefault: boolean): Promise<string> {
  outfit = String(outfit || '').trim();
  if (!outfit) return '';
  const list = await getWardrobe();
  const firstForOwner = !!owner && !list.some((w) => sameName(w.owner, owner));
  const title = String(name || '').trim() || (outfit.length > 40 ? outfit.slice(0, 37) + '…' : outfit);
  const same = list.find((w) => sameName(w.owner, owner) && w.outfit.toLowerCase() === outfit.toLowerCase());
  if (same) { if (name) same.name = title; }
  else list.push({ name: title, outfit, owner: owner || '', def: false });
  const item = same || list[list.length - 1];
  if ((makeDefault || firstForOwner) && owner) for (const w of list) if (sameName(w.owner, owner)) w.def = w === item;
  await presetSet('il-wardrobe', list);
  return same ? 'updated' : 'added';
}

async function saveOutfit(i: number) {
  const m = await readSlot(i);
  if (!m.outfit) { await status('Type an outfit first, then press 💾 Save outfit.'); return; }
  const nameKey = sk(i, 'outfitName');
  const title = String((await api.v1.storage.getOrDefault(nameKey, '')) || '').trim();
  const result = await addToWardrobe(m.name, title, m.outfit, false);
  await api.v1.storage.set(nameKey, '');
  wardrobeOpen[i] = true;
  await status('👗 Outfit ' + result + ' in the wardrobe' + (m.name ? ' of ' + m.name : '') + '.');
  await refreshReviewWindow();
}

async function wearOutfit(i: number, k: number) {
  const w = (await getWardrobe())[k];
  if (!w) return;
  const m = await readSlot(i);
  await writeSlot(i, { ...m, outfit: w.outfit });
  wardrobeOpen[i] = false;
  await status('👗 ' + (m.name || 'Character ' + (i + 1)) + ' is now wearing "' + w.name + '".');
  await composeFinalPrompt();
  await refreshReviewWindow();
}

async function toggleDefaultOutfit(k: number) {
  const list = await getWardrobe();
  const w = list[k];
  if (!w || !w.owner) return;
  const on = !w.def;
  for (const x of list) if (sameName(x.owner, w.owner)) x.def = on && x === w;
  await presetSet('il-wardrobe', list);
  await status(on ? '⭐ "' + w.name + '" is now the default outfit of ' + w.owner + '.' : 'No default outfit for ' + w.owner + ' now.');
  await refreshReviewWindow();
}

// 🧹 Clears saved outfits. With a name: that character's outfits, except their ⭐ default. Without: the whole wardrobe.
async function clearWardrobe(owner: string): Promise<number> {
  const list = await getWardrobe();
  const keep = owner ? list.filter((w) => !sameName(w.owner, owner) || w.def) : [];
  await presetSet('il-wardrobe', keep);
  return list.length - keep.length;
}
async function clearOutfits(i: number, all: boolean) {
  const key = all ? 'wca' : 'wc:' + i;
  if (pendingDelete !== key) { pendingDelete = key; await refreshReviewWindow(); return; }
  pendingDelete = '';
  const m = await readSlot(i);
  if (!all && !m.name) { await status('Give this character a name first.'); return; }
  const n = await clearWardrobe(all ? '' : m.name);
  await status('🧹 Removed ' + n + ' saved outfit' + (n === 1 ? '' : 's') + (all ? ' – the wardrobe is empty.' : ' of ' + m.name + ' (the ⭐ default is kept).'));
  await refreshReviewWindow();
}

async function deleteOutfit(k: number) {
  const key = 'wd:' + k;
  if (pendingDelete !== key) { pendingDelete = key; await refreshReviewWindow(); return; }
  pendingDelete = '';
  const list = await getWardrobe();
  const [removed] = list.splice(k, 1);
  await presetSet('il-wardrobe', list);
  await status(removed ? 'Deleted outfit "' + removed.name + '" from the wardrobe.' : '');
  await refreshReviewWindow();
}

// ✨ Make up an outfit from the newest story text, the character's personality (lorebook) and body (Look).
function personalityOf(c: LoreEntry | null): string {
  if (!c) return '';
  const m = /^\s*personality\s*:\s*([\s\S]*?)(?=^\s*[A-Z][A-Za-z ]{1,30}:|$(?![\s\S]))/im.exec(c.text);
  const t = m ? m[1] : c.text.replace(/^\s*(character|physical appearance|image tags|outfit)\s*:.*$/gim, '');
  return t.replace(/\s+/g, ' ').trim().slice(0, 700);
}

async function generateOutfit(i: number, hintIn?: string) {
  await runBusy(async () => {
    if ((await setting('il-engine')) === 'none') { await status('✨ Generate outfit needs the AI – choose GLM as the prompt engine in the settings.'); return; }
    const m = await readSlot(i);
    const who = m.name || 'Character ' + (i + 1);
    const hint = String(hintIn !== undefined ? hintIn : (await api.v1.storage.getOrDefault(sk(i, 'outfitHint'), '')) || '').trim();
    await status('✨ Making an outfit for ' + who + '…');
    let story = '';
    try { story = await readStory(); } catch (_) { /* no story yet */ }
    const recent = (lastNewText || story).slice(-2500);
    let lore: LoreEntry | null = null;
    try { lore = m.name ? findLore(await listLoreCharacters(), m.name) : null; } catch (_) { /* no lorebook */ }
    const personality = personalityOf(lore);
    const location = String((await setting('il-location')) || '').trim();
    const guide = await guidelinesFor(recent + '\n' + who + '\n' + location);
    const response = await glmGenerate(
      [
        { role: 'system', content:
          'You are a costume designer for anime-style illustrations made with NovelAI image models. ' +
          'Design ONE outfit for the character that fits what is happening in the latest story text (place, weather, occasion, activity), ' +
          'their personality and their body. Answer with Danbooru-style clothing tags only: garments, colors, materials, accessories, footwear. ' +
          'No body features (hair, eyes, skin, body type), no poses, no background, no character names. 4 to 12 tags, comma separated. ' +
          'Answer with exactly two lines:\nName: <2-4 word name for the outfit>\nOutfit: <tags – clothes and worn accessories only, never hair, eyes or body>' + (guide ? '\n\n' + guide : '') },
        { role: 'user', content:
          (recent ? 'Latest story text:\n"""\n' + recent + '\n"""\n\n' : '') +
          'Character: ' + who +
          (personality ? '\nPersonality: ' + personality : '') +
          (m.prompt ? '\nBody / appearance tags: ' + m.prompt : '') +
          (location ? '\nLocation: ' + location : '') +
          (m.outfit ? '\nCurrently wearing: ' + m.outfit + ' (make something different unless the story says they still wear it)' : '') +
          (hint ? '\nThe user wants: ' + hint : '') },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.8, max_tokens: 250 } as any,
      undefined,
      'background'
    );
    const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const line = (label: string) => {
      const r = new RegExp('^\\s*\\**' + label + '\\**\\s*:\\s*(.+)$', 'im').exec(raw);
      return r ? r[1].trim() : '';
    };
    let outfit = line('Outfit') || raw.split('\n').map((x) => x.trim()).filter(Boolean).pop() || '';
    outfit = outfitOnly(outfit.replace(/^["'`]+|["'`.]+$/g, '').replace(/\s*,\s*/g, ', ').trim(), m.prompt);
    if (!outfit) { await status('✨ The AI did not return an outfit – try again.'); return; }
    const name = line('Name').replace(/^["'`]+|["'`.]+$/g, '').slice(0, 40);
    await writeSlot(i, { ...(await readSlot(i)), outfit, auto: false });
    if (name) await api.v1.storage.set(sk(i, 'outfitName'), name); // ready for 💾 Save outfit
    await status('✨ New outfit for ' + who + (name ? ' – "' + name + '"' : '') + ': ' + outfit + '. Press 💾 Save outfit to keep it in the wardrobe.');
    await composeFinalPrompt();
    await refreshReviewWindow();
  });
}

async function wardrobeParts(i: number, m: CastMember): Promise<any[]> {
  const list = await getWardrobe();
  const parts: any[] = [{
    type: 'row',
    content: [
      { type: 'button', text: '👗 Wardrobe (' + list.length + ') ' + (wardrobeOpen[i] ? '▴' : '▾'),
        callback: () => { wardrobeOpen[i] = !wardrobeOpen[i]; refreshReviewWindow(); } },
      { type: 'button', text: '💾 Save outfit', callback: () => { saveOutfit(i); } },
      { type: 'button', text: '✨ Generate outfit', callback: () => { generateOutfit(i); } },
    ],
  }];
  if (!wardrobeOpen[i]) return parts;
  parts.push(label('✨ Outfit idea (optional – e.g. something for a winter ball, casual, armor for battle)'), { type: 'textInput', storageKey: sk(i, 'outfitHint') });
  parts.push(label('Name for the next saved outfit (optional – e.g. Summer dress)'), { type: 'textInput', storageKey: sk(i, 'outfitName') });
  if (!list.length) { parts.push(note('The wardrobe is empty – type an outfit above and press 💾 Save outfit.')); return parts; }
  const row = (w: WardrobeItem, k: number) => ({
    type: 'row',
    content: [
      { type: 'button', text: (w.outfit === m.outfit ? '✓ ' : '') + w.name + ' – ' + w.outfit.slice(0, 40) + (w.outfit.length > 40 ? '…' : ''),
        callback: () => { wearOutfit(i, k); } },
      ...(w.owner ? [{ type: 'button', text: w.def ? '⭐' : '☆', callback: () => { toggleDefaultOutfit(k); } }] : []),
      { type: 'button', text: pendingDelete === 'wd:' + k ? 'Delete?' : '🗑', callback: () => { deleteOutfit(k); } },
    ],
  });
  const own = list.map((w, k) => ({ w, k })).filter((x) => m.name && sameName(x.w.owner, m.name));
  const other = list.map((w, k) => ({ w, k })).filter((x) => !(m.name && sameName(x.w.owner, m.name)));
  if (own.length) parts.push(label((m.name || 'This character') + '’s outfits (⭐ = put on automatically)'), ...own.map((x) => row(x.w, x.k)));
  if (other.length) parts.push(label(own.length ? 'Other outfits' : 'Outfits'), ...other.map((x) => row({ ...x.w, name: x.w.name + (x.w.owner ? ' (' + x.w.owner + ')' : '') }, x.k)));
  const extra = own.filter((x) => !x.w.def).length;
  parts.push({
    type: 'row',
    content: [
      ...(extra ? [{ type: 'button', text: pendingDelete === 'wc:' + i ? 'Remove ' + extra + ' – sure?' : '🧹 Clear ' + m.name + '’s outfits (keeps ⭐)', callback: () => { clearOutfits(i, false); } }] : []),
      { type: 'button', text: pendingDelete === 'wca' ? 'Remove all ' + list.length + ' – sure?' : '🧹 Clear the whole wardrobe', callback: () => { clearOutfits(i, true); } },
    ],
  });
  return parts;
}

// ---------------------------------------------------------------
// 🌍 World guidelines: the user's instructions for how the AI writes prompts.
// Saved with the story. "When this appears" guidelines only apply when their
// character / creature / place is in the scene.
// ---------------------------------------------------------------
const MAX_RULES = 12;
const rk = (i: number, field: string) => 'il-ui-rule' + i + '-' + field;

async function ruleCount(): Promise<number> {
  return Math.max(0, Math.min(MAX_RULES, Number(await api.v1.storage.getOrDefault('il-ui-ruleCount', 0)) || 0));
}

// The inputs are bound to account storage; the story keeps the real copy.
async function loadGuidelines() {
  try {
    const world = String((await presetGetValue('il-world', '')) || '');
    const rules = (await presetGet('il-guideRules')) as { when: string; text: string }[];
    await api.v1.storage.set('il-ui-world', world);
    for (let i = 0; i < MAX_RULES; i++) {
      await api.v1.storage.set(rk(i, 'when'), rules[i] ? rules[i].when : '');
      await api.v1.storage.set(rk(i, 'text'), rules[i] ? rules[i].text : '');
    }
    await api.v1.storage.set('il-ui-ruleCount', Math.min(MAX_RULES, rules.length));
  } catch (e) {
    logError('loading the guidelines', e);
  }
}

async function saveGuidelines() {
  try {
    await presetSetValue('il-world', String((await api.v1.storage.getOrDefault('il-ui-world', '')) || ''));
    const n = await ruleCount();
    const rules: { when: string; text: string }[] = [];
    for (let i = 0; i < n; i++) {
      rules.push({
        when: String((await api.v1.storage.getOrDefault(rk(i, 'when'), '')) || ''),
        text: String((await api.v1.storage.getOrDefault(rk(i, 'text'), '')) || ''),
      });
    }
    await presetSet('il-guideRules', rules);
  } catch (e) {
    logError('saving the guidelines', e);
  }
}

async function addRule() {
  const n = await ruleCount();
  if (n >= MAX_RULES) { await status('You can have up to ' + MAX_RULES + ' "when this appears" guidelines.'); return; }
  await api.v1.storage.set(rk(n, 'when'), '');
  await api.v1.storage.set(rk(n, 'text'), '');
  await api.v1.storage.set('il-ui-ruleCount', n + 1);
  await saveGuidelines();
  await refreshReviewWindow();
}

async function removeRule(i: number) {
  const n = await ruleCount();
  if (i >= n) return;
  for (let j = i; j < n - 1; j++) {
    await api.v1.storage.set(rk(j, 'when'), await api.v1.storage.getOrDefault(rk(j + 1, 'when'), ''));
    await api.v1.storage.set(rk(j, 'text'), await api.v1.storage.getOrDefault(rk(j + 1, 'text'), ''));
  }
  await api.v1.storage.set(rk(n - 1, 'when'), '');
  await api.v1.storage.set(rk(n - 1, 'text'), '');
  await api.v1.storage.set('il-ui-ruleCount', n - 1);
  await saveGuidelines();
  await refreshReviewWindow();
}

// The guideline text to give the AI for a scene. `context` = passage + names + location…
async function guidelinesFor(context: string): Promise<string> {
  const world = String((await api.v1.storage.getOrDefault('il-ui-world', '')) || '').trim();
  const n = await ruleCount();
  const matched: string[] = [];
  for (let i = 0; i < n; i++) {
    const when = String((await api.v1.storage.getOrDefault(rk(i, 'when'), '')) || '').trim();
    const text = String((await api.v1.storage.getOrDefault(rk(i, 'text'), '')) || '').trim();
    if (!when || !text) continue;
    if (when.split(',').some((w) => keyMatches(w.trim(), context))) matched.push('- When ' + when + ' is in the image: ' + text);
  }
  let background = '';
  try {
    const worlds = await loreWorld();
    if (worlds.length) {
      background = 'WORLD BACKGROUND from the lorebook – keep the images consistent with it:\n' +
        worlds.slice(0, 3).map((w) => '- ' + w.name + ': ' + loreBody(w).slice(0, 600)).join('\n') + '\n\n';
    }
  } catch (_) { /* no world entries */ }
  if (!world && !matched.length) return background;
  return background + 'GUIDELINES FROM THE USER – follow them in every tag you write (they override your usual choices):\n' +
    (world ? world + '\n' : '') + (matched.length ? matched.join('\n') + '\n' : '') + '\n';
}

// Inputs that save to the story as you type.
const liveGuide = (type: string, key: string) =>
  ({ type, storageKey: key, onChange: (v: any) => { (async () => { await api.v1.storage.set(key, v); await saveGuidelines(); })(); } } as any);

async function guidelineParts(): Promise<any[]> {
  const n = await ruleCount();
  const parts: any[] = [
    heading('🌍 World guidelines'),
    note('Tell the AI how to write prompts for this story, e.g. *People in this world are very muscular.* Saved with the story.'),
    liveGuide('multilineTextInput', 'il-ui-world'),
    label('When this appears… (character, creature or place – several separated by commas)'),
  ];
  for (let i = 0; i < n; i++) {
    parts.push({
      type: 'row',
      content: [
        label('When:'),
        liveGuide('textInput', rk(i, 'when')),
        { type: 'button', text: 'Remove', callback: () => { removeRule(i); } },
      ],
    });
    parts.push(liveGuide('multilineTextInput', rk(i, 'text')));
  }
  parts.push({ type: 'button', text: '+ Add "when this appears" guideline', callback: () => { addRule(); } });
  return parts;
}

async function locationPresetParts(): Promise<any[]> {
  const list = await getLocationPresets();
  const parts: any[] = [{
    type: 'row',
    content: [
      { type: 'button', text: '📂 Saved locations (' + list.length + ') ' + (locationListOpen ? '▴' : '▾'),
        callback: () => { locationListOpen = !locationListOpen; refreshReviewWindow(); } },
      { type: 'button', text: '💾 Save location', callback: () => { saveLocationPreset(); } },
    ],
  }];
  if (locationListOpen) {
    if (!list.length) parts.push(note('No saved locations in this story yet – type one above and press 💾 Save location.'));
    list.forEach((p, k) => parts.push({
      type: 'row',
      content: [
        { type: 'button', text: p.name, callback: () => { applyLocationPreset(k); } },
        { type: 'button', text: pendingDelete === 'loc:' + k ? 'Delete?' : '🗑', callback: () => { deleteLocationPreset(k); } },
      ],
    }));
  }
  return parts;
}

async function characterPresetParts(i: number): Promise<any[]> {
  const list = await getCharacterPresets();
  const parts: any[] = [{
    type: 'row',
    content: [
      { type: 'button', text: '📂 Saved characters (' + list.length + ') ' + (characterListOpen[i] ? '▴' : '▾'),
        callback: () => { characterListOpen[i] = !characterListOpen[i]; refreshReviewWindow(); } },
      { type: 'button', text: '💾 Save appearance', callback: () => { saveCharacterPreset(i); } },
    ],
  }];
  if (characterListOpen[i]) {
    if (!list.length) parts.push(note('No saved characters in this story yet – fill in a Name and Look and press 💾 Save appearance.'));
    list.forEach((p, k) => parts.push({
      type: 'row',
      content: [
        { type: 'button', text: p.name + ' – ' + p.look.slice(0, 40) + (p.look.length > 40 ? '…' : ''), callback: () => { applyCharacterPreset(i, k); } },
        { type: 'button', text: pendingDelete === 'char:' + k ? 'Delete?' : '🗑', callback: () => { deleteCharacterPreset(k); } },
      ],
    }));
  }
  return parts;
}

// Inputs in the review window rebuild the final prompt as you type.
async function liveChange(key: string, value: any) {
  try { await api.v1.storage.set(key, value); } catch (_) { /* the input also saves it */ }
  await composeFinalPrompt();
}
const live = (type: string, key: string) =>
  ({ type, storageKey: key, onChange: (v: any) => { liveChange(key, v); } } as any);
const liveTxt = (l: string, key: string) => [label(l), live('textInput', key)];
const liveArea = (l: string, key: string) => [label(l), live('multilineTextInput', key)];
const liveCheck = (l: string, key: string) => [label(l), live('checkboxInput', key)];

const targetListOpen: boolean[] = [];

async function setTarget(i: number, value: string) {
  await api.v1.storage.set(sk(i, 'target'), value);
  targetListOpen[i] = false;
  await composeFinalPrompt();
  await refreshReviewWindow();
}

function targetParts(i: number, m: CastMember, others: string[]): any[] {
  const t = parseTarget(m.target);
  const current = !t ? 'nobody' : (t.kind === 'mutual' ? '↔ together with ' : '→ to ') + t.name;
  const parts: any[] = [{
    type: 'row',
    content: [
      label('Interaction is done:'),
      { type: 'button', text: current + (targetListOpen[i] ? '  ▴' : '  ▾'),
        callback: () => { targetListOpen[i] = !targetListOpen[i]; refreshReviewWindow(); } },
    ],
  }];
  if (targetListOpen[i]) {
    parts.push({ type: 'button', text: 'nobody (just an action of this character)', callback: () => { setTarget(i, ''); } });
    for (const name of others) {
      parts.push({
        type: 'row',
        content: [
          { type: 'button', text: '→ to ' + name, callback: () => { setTarget(i, 'to:' + name); } },
          { type: 'button', text: '↔ together with ' + name, callback: () => { setTarget(i, 'mutual:' + name); } },
        ],
      });
    }
    if (!others.length) parts.push(note('Add another character to pick who receives the interaction.'));
  }
  return parts;
}

// ---------------------------------------------------------------
// 📖 Add characters who are not in the lorebook yet
// ---------------------------------------------------------------
function inLorebook(name: string): boolean {
  return !!(name && findLore(loreChars, name));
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

// ---------------------------------------------------------------
// 🗺 ✨ The renderer's map can be built from one description of the town. The AI answers with the places,
// their kind and where they stand on a 5 × 4 grid; the answer goes back in hidden lines (in pieces – long
// lines do not reach the page).
// ---------------------------------------------------------------
const MAP_IDLE = '[[illustration-map]]';
const MAP_PARTS = 4;
const mapLines: string[] = [];
async function showMapAnswer(id: string, data: any) {
  const json = JSON.stringify(data);
  const size = 900;
  const n = Math.min(MAP_PARTS, Math.max(1, Math.ceil(json.length / size)));
  for (let k = 0; k < MAP_PARTS; k++) mapLines[k] = k < n ? '[[illustration-map:' + id + ':' + (k + 1) + '/' + n + ']] ' + json.slice(k * size, k === n - 1 ? undefined : (k + 1) * size) : '';
  try { await api.v1.ui.updateParts(mapLines.map((t, k) => ({ id: 'il-map-' + k, text: t || MAP_IDLE })) as any); } catch (_) { /* panel may be closed */ }
  await refreshReviewWindow();
}
const waitMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Personality + physical appearance prose for the new entry, in the Lorebook Builder's style.
async function describeForLorebook(name: string, story: string, look: string, outfit: string): Promise<{ personality: string; appearance: string }> {
  const fallback = { personality: '', appearance: '' };
  if ((await setting('il-engine')) === 'none') return fallback;
  try {
    const response = await glmGenerate(
      [
        { role: 'system', content:
          'You write entries for a NovelAI Lorebook. Write concise, concrete prose in third person, present tense. ' +
          'No lists, no markdown. Use only what the passage and the tags say; do not invent backstory. ' +
          'Answer only with the two fields, each on its own line starting with its label and a colon.' },
        { role: 'user', content:
          (story ? 'Passage:\n"""\n' + story + '\n"""\n\n' : '') +
          'Character: ' + name + '\nImage tags for their look: ' + look + (outfit ? '\nWhat they wear: ' + outfit : '') + '\n\n' +
          'Personality: 1 to 3 sentences – temperament and how they act, as far as the passage shows\n' +
          'Physical appearance: 2 to 3 sentences describing their body, face, hair, eyes and clothing (from the tags)' },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.4, max_tokens: 300 } as any,
      undefined,
      'background'
    );
    const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const pick = (label: string) => {
      const m = new RegExp('^\\s*\\**' + label + '\\**\\s*:\\s*([\\s\\S]*?)(?=^\\s*\\**(?:Personality|(?:Physical )?appearance)\\**\\s*:|$(?![\\s\\S]))', 'im').exec(raw);
      return m ? m[1].replace(/\s+/g, ' ').trim() : '';
    };
    return { personality: pick('Personality'), appearance: pick('(?:Physical )?appearance') };
  } catch (e) {
    logError('describing ' + name + ' for the lorebook', e);
    return fallback;
  }
}

function newEntryId(): string {
  try { if (api.v1.uuid) return api.v1.uuid(); } catch (_) { /* older API */ }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Returns true when an entry was created.
async function addSlotToLorebook(i: number, story: string, categoryId: string | null): Promise<boolean> {
  const m = await readSlot(i);
  const name = m.name.trim();
  if (!name || /^character \d+$/i.test(name)) { await status('Give character ' + (i + 1) + ' a Name before adding it to the lorebook.'); return false; }
  if (!m.prompt) { await status('Give ' + name + ' a Look before adding them to the lorebook.'); return false; }
  if (inLorebook(name)) { await status(name + ' is already in the lorebook.'); return false; }
  await status('Adding ' + name + ' to the lorebook…');
  const about = await describeForLorebook(name, story, m.prompt, m.outfit);
  // Lorebook Builder format, plus tag lines so the character is drawn the same way every time.
  const text = [
    'Character: ' + name,
    about.personality ? 'Personality: ' + about.personality : '',
    about.appearance ? 'Physical appearance: ' + about.appearance : '',
    'Image tags: ' + m.prompt,
    m.outfit ? 'Outfit: ' + m.outfit : '',
  ].filter(Boolean).join('\n');
  const keys = [name];
  const first = name.split(/\s+/)[0];
  if (first && first !== name && first.length > 2 && !/^(the|a|an|old|young)$/i.test(first)) keys.push(first);
  const called = plainLabel(await aliasOf(name)); // 🪪 "the bartender" → key "bartender", so the entry triggers in the story
  if (called.length > 2 && !keys.some((k) => k.toLowerCase() === called)) keys.push(called);
  const entry: any = { id: newEntryId(), displayName: name, text, keys, enabled: true };
  if (categoryId) entry.category = categoryId;
  try {
    await api.v1.lorebook.createEntry(entry);
  } catch (e) {
    if (!categoryId) throw e;
    delete entry.category; // older API without categories on new entries
    await api.v1.lorebook.createEntry(entry);
  }
  await writeSlot(i, { ...m, auto: false }); // keep them in the scene
  return true;
}

async function addToLorebook(onlyIndex: number | null) {
  await runBusy(async () => {
    if (!(await api.v1.permissions.request('lorebookEdit', 'Story Illustrator adds new characters to your lorebook.'))) {
      await status('Permission to edit the lorebook was not granted.');
      return;
    }
    let story = '';
    try { story = lastStoryText || (await readStory()); } catch (_) { /* no story text */ }
    const categoryId = await characterCategoryId();
    const n = await slotCount();
    const added: string[] = [];
    for (let i = 0; i < n; i++) {
      if (onlyIndex !== null && i !== onlyIndex) continue;
      const m = await readSlot(i);
      if (onlyIndex === null && (!m.name || inLorebook(m.name) || !m.prompt)) continue;
      if (await addSlotToLorebook(i, story, categoryId)) added.push(m.name);
    }
    loreChars = await listLoreCharacters();
    await status(added.length ? 'Added to the lorebook: ' + added.join(', ') + '.' : (onlyIndex === null ? 'Everyone here is already in the lorebook.' : lastStatus));
    await refreshCast();
  });
}

async function reviewContent(): Promise<any[]> {
  const n = await slotCount();
  const finalText = await composeFinalPrompt();
  const slots: CastMember[] = [];
  for (let i = 0; i < n; i++) slots.push(await readSlot(i));
  const names = slots.map((m, i) => m.name || 'Character ' + (i + 1));

  const parts: any[] = [
    { type: 'text', id: 'il-win-status', text: lastStatus, noTemplate: true },
    { type: 'text', id: 'il-win-tokens', text: await tokenLine(), noTemplate: true },
    { type: 'button', text: '🪙 Refresh tokens', callback: () => { showTokens(); } },
    (await sceneLocked())
      ? { type: 'button', text: '🔓 Unlock scene', callback: () => { toggleSceneLock(); } }
      : { type: 'button', text: '🔒 Lock scene', callback: () => { toggleSceneLock(); } },
    ...((await sceneLocked())
      ? [note('🔒 **Scene locked:** the location and characters stay the same; only actions follow the story.')]
      : []),
    ...(await vnParts()),
    ...(await vnStyleParts()),
    { type: 'button', text: SCRIPT_UI.continue, callback: () => { continueStory(); } },
    ...turnParts(),
    ...editParts(),
    ...(await castBridgeParts()),
    ...(await guidelineParts()),
    heading('Location'),
    live('textInput', 'il-location'),
    ...(await locationPresetParts()),
    ...check('Detect the location automatically', 'il-autoLocation'),
    ...(await beatParts()),
    ...(await shotParts()),
    heading('Scene (Base Prompt details)'),
    live('multilineTextInput', 'il-scene'),
    note('Background, objects, lighting, camera angle – no characters.'),
    heading('Characters (' + n + ')'),
    ...(await protagonistParts()),
    {
      type: 'row',
      content: [
        { type: 'button', text: '📥 Save lorebook characters as presets', callback: () => { importLorebookPresets(); } },
        { type: 'button', text: Date.now() < confirmClearPresetsUntil ? '🗑 Clear saved characters – click again' : '🗑 Clear saved characters',
          callback: () => { clearCharacterPresets(); } },
      ],
    },
  ];
  for (let i = 0; i < n; i++) {
    const m = slots[i];
    parts.push({
      type: 'row',
      content: [
        { type: 'text', text: '**' + escapeMd(names[i]) + '**' + (m.auto ? ' (auto)' : ''), markdown: true, noTemplate: true },
        { type: 'button', text: m.auto ? '📌 Keep' : '✓ Kept', callback: () => { keepSlot(i); } },
        { type: 'button', text: 'Remove', callback: () => { removeSlot(i); } },
        inLorebook(m.name)
          ? { type: 'text', text: '📖 In lorebook ✓', noTemplate: true }
          : { type: 'button', text: '📖 Add to lorebook', callback: () => { addToLorebook(i); } },
      ],
    });
    parts.push(...(await characterPresetParts(i)));
    parts.push(
      ...liveTxt('Name', sk(i, 'name')),
      ...liveArea('Look (body, hair, eyes…)', sk(i, 'prompt')),
      ...liveTxt('Outfit', sk(i, 'outfit')),
      ...(await wardrobeParts(i, m)),
      ...liveTxt('From guidelines (added by the AI – edit or clear it)', sk(i, 'extra')),
      ...liveCheck('🎬 In the picture (the AI unticks it when this character is not visible in the moment)', sk(i, 'inshot')),
      ...liveTxt('Position – far left, left, center, right or far right', sk(i, 'pos')),
      ...liveTxt('Action (pose, expression – e.g. sitting, smiling)', sk(i, 'action')),
      ...liveTxt('Doing – in plain words, no name (V4 and newer read it)', sk(i, 'doing')),
      ...liveTxt('Interaction (an action done to someone – e.g. hug, kiss, punch, holding hands)', sk(i, 'interaction')),
      ...targetParts(i, m, names.filter((_, k) => k !== i)),
      ...liveTxt('UC (optional)', sk(i, 'uc')),
      ...liveCheck('Let the AI fill Action and Interaction from the story', sk(i, 'append')),
    );
  }
  parts.push({
    type: 'row',
    content: [
      { type: 'button', text: '+ Add character', callback: () => { addSlot(); } },
      { type: 'button', text: '📖 Add all new characters to the lorebook', callback: () => { addToLorebook(null); } },
      { type: 'button', text: '🔍 Re-detect from story', callback: () => { redetect(); } },
    ],
  });
  parts.push(
    heading('Final prompt (updates automatically)'),
    { type: 'text', id: 'il-final', text: finalMarkdown(finalText), markdown: true, noTemplate: true },
    {
      type: 'row',
      content: [
        { type: 'button', text: '🤖 Rewrite scene & actions with AI', callback: () => { regeneratePrompt(); } },
        { type: 'button', text: '🎨 Generate image', callback: () => { generateImage(); } },
      ],
    },
    ...fixParts(),
  );
  // The image goes right under the status line, so it is visible without scrolling.
  if (currentLine) parts.splice(1, 0, { type: 'text', text: currentLine, noTemplate: true });
  parts.splice(currentLine ? 2 : 1, 0, { type: 'text', id: 'il-error', text: errorLine || ERROR_MARK, noTemplate: true }); // ❗ for the renderer
  for (let k = 0; k < MAP_PARTS; k++) parts.push({ type: 'text', id: 'il-map-' + k, text: mapLines[k] || MAP_IDLE, noTemplate: true }); // 🗺 for the renderer's map
  return parts;
}

// Bottom-of-page panel (scriptPanel, between the story and the controls)
async function renderPanel() {
  const display = String(await setting('il-display'));
  const content = display === 'panel'
    ? await reviewContent()
    : [note('The illustration tools are in a floating window. To show them here instead, choose ' +
            '"Bottom of the page" under **Show illustrations in** in the Illustrator tab.')];
  await api.v1.ui.update([{ type: 'scriptPanel', id: 'il-panel', name: '🎨 Illustration', content } as any]);
}

async function renderReviewWindow(openIfClosed: boolean) {
  if (String(await setting('il-display')) === 'panel') {
    await renderPanel();
    if (openIfClosed) await status('Open the 🎨 Illustration panel under the story to review.');
    return;
  }
  const isOpen = await windowIsOpen();
  if (!isOpen && !openIfClosed) return;
  const content = await reviewContent();
  if (isOpen) {
    try {
      await illustrationWindow.update({ content });
      return;
    } catch (e) {
      logError('updating the illustration window', e);
      try { await illustrationWindow.close(); } catch (_) { /* ignore */ }
    }
  }
  illustrationWindow = await api.v1.ui.window.open({
    title: '🎨 Illustration',
    content,
    defaultWidth: 540,
    defaultHeight: 860,
  } as any);
}

async function refreshReviewWindow() {
  try { await renderReviewWindow(false); } catch (e) { logError('refreshing the illustration window', e); }
}

function newId(): string {
  return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
}

// Undesired Content for the image – with "keep extra people out" it also asks for no extra figures.
async function negativeForImage(characterCount: number): Promise<string> {
  const neg = String((await setting('il-negative')) || '');
  if ((await setting('il-noExtras')) === false) return neg;
  const extra = characterCount > 0
    ? 'extra people, extra person, crowd, background characters, multiple views'
    : '1girl, 1boy, person, people, crowd';
  return mergeTags([neg, extra]);
}

async function presetFields(): Promise<{ qt?: string; ut?: string }> {
  let model = '';
  try { model = await imageModelId(); } catch (_) { return {}; }
  const t = await presetTexts(model);
  if (!t) return {};
  const uc = String(await setting('il-ucPreset')) || 'heavy';
  return { qt: t.q, ut: uc === 'light' ? t.light : uc === 'none' ? '' : t.heavy };
}

async function requestLine(prompt: string): Promise<string> {
  const seedText = String(await setting('il-seed')).trim();
  const size = await imageSize();
  const parsed = parsePromptText(prompt);
  let xs: (number | null)[] = [];
  try { xs = JSON.parse(String((await setting('il-lastPositions')) || '[]')); } catch (_) { xs = []; }
  const chars = parsed.chars.map((c, k) => (xs.length === parsed.chars.length && typeof xs[k] === 'number' ? { ...c, x: xs[k], y: 0.5 } : c));
  const payload = {
    p: parsed.base,
    c: chars,
    n: await negativeForImage(parsed.chars.length),
    m: await imageModelId(),
    w: size.w,
    h: size.h,
    st: Number(await setting('il-steps')),
    sc: Number(await setting('il-scale')),
    cr: Number(await setting('il-cfgRescale')),
    sa: String(await setting('il-sampler')).trim(),
    q: !!(await setting('il-qualityToggle')),
    uc: String(await setting('il-ucPreset')) || 'heavy', // 🎨 the model's negative preset (renderer 5.6+)
    ...(await presetFields()), // ✏️ the preset texts as edited in ✏️ Edit presets (renderer 5.7+)
    s: seedText ? Number(seedText) : null,
    t: lastNewText || lastStoryText || (await readStory()), // story text for the visual-novel text box
    bv: BRIDGE_VERSION, // lets the renderer tell when this script and the renderer are out of step
  };
  return REQUEST_PREFIX + newId() + ']] ' + JSON.stringify(payload);
}

async function openGallery() {
  try {
    if (!currentLine) currentLine = VIEWER_LINE;
    await renderReviewWindow(true);
  } catch (e) {
    logError('opening the illustration window', e);
    await status('Could not open the illustration window – see the script log.');
  }
}

// ---------------------------------------------------------------
// Main actions
// ---------------------------------------------------------------
let busy = false;

// Resolves to true when the step finished, false when it failed or another step was still running.
async function runBusy(fn: () => Promise<void>): Promise<boolean> {
  if (busy) { await status('Still working on the last step…'); return false; }
  busy = true;
  try {
    await fn();
    return true;
  } catch (e: any) {
    await status('Error: ' + (e && e.message ? e.message : String(e)));
    await reportError(e && e.message ? e.message : String(e));
    return false;
  } finally {
    busy = false;
    await saveSceneState();
  }
}

// ---------------------------------------------------------------
// 📖 Every story keeps its own scene. The fields of the panel (location, who is in it, outfits, the last picture…)
// are bound to account storage, which all stories share – so the scene is saved with the story after every step
// and put back when that story is opened. A story that has none yet starts empty instead of showing another story's.
// ---------------------------------------------------------------
const SCENE_KEYS = ['il-location', 'il-scene', 'il-setting', 'il-slotCount', 'il-autoLockRun', 'il-skipRun', 'il-framingLog', 'il-shot', 'il-composition', 'il-camera',
  'il-lastPrompt', 'il-lastPositions', 'il-outfitRules', 'il-turnHint'];
const SCENE_EMPTY: { [k: string]: any } = { 'il-slotCount': 0, 'il-autoLockRun': 0, 'il-skipRun': 0, 'il-framingLog': [], 'il-outfitRules': {} };
const SLOT_FIELDS = ['name', 'prompt', 'outfit', 'action', 'interaction', 'target', 'extra', 'append', 'uc', 'auto', 'doing', 'pos', 'inshot', 'onote', 'olock', 'orFor'];
const SLOT_EMPTY: { [k: string]: any } = { append: true, auto: false, inshot: true, olock: false };
let sceneStateReady = false; // nothing is saved before this story's own scene was loaded
async function saveSceneState() {
  if (!sceneStateReady) return;
  try {
    const snap: any = { v: 1, at: Date.now(), k: {}, s: [], line: currentLine && currentLine !== VIEWER_LINE ? currentLine : '' };
    for (const key of SCENE_KEYS) snap.k[key] = await api.v1.storage.getOrDefault(key, key in SCENE_EMPTY ? SCENE_EMPTY[key] : '');
    const n = await slotCount();
    for (let i = 0; i < n; i++) {
      const one: any = {};
      for (const f of SLOT_FIELDS) { const v = await api.v1.storage.getOrDefault(sk(i, f), null); if (v !== null && v !== '') one[f] = v; }
      snap.s.push(one);
    }
    await presetSetValue('il-sceneState', snap);
  } catch (e) { logError('saving the scene with the story', e); }
}
async function loadSceneState() {
  try {
    const snap: any = await presetGetValue('il-sceneState', null);
    // the first start after this was added: what the panel shows belongs to the story that is open
    if ((await api.v1.storage.getOrDefault('il-perStory', false)) !== true) {
      await api.v1.storage.set('il-perStory', true);
      if (!snap) { sceneStateReady = true; await saveSceneState(); return; }
    }
    const has = !!(snap && snap.k);
    for (const key of SCENE_KEYS) {
      const empty = key in SCENE_EMPTY ? SCENE_EMPTY[key] : '';
      const v = has && snap.k[key] !== undefined && snap.k[key] !== null ? snap.k[key] : empty;
      await api.v1.storage.set(key, v);
    }
    const slots: any[] = has && Array.isArray(snap.s) ? snap.s : [];
    for (let i = 0; i < MAX_SLOTS; i++) {
      for (const f of SLOT_FIELDS) {
        const v = slots[i] && slots[i][f] !== undefined ? slots[i][f] : (f in SLOT_EMPTY ? SLOT_EMPTY[f] : '');
        await api.v1.storage.set(sk(i, f), v);
      }
    }
    currentLine = has && snap.line ? String(snap.line) : '';
  } catch (e) { logError('loading this story\'s scene', e); }
  sceneStateReady = true;
}

let lastStoryText = ''; // passage the current prompt was made from (shown as visual-novel text)

async function storyOrThrow(): Promise<string> {
  const story = await readStory();
  if (!story) throw new Error('No story text found.');
  lastStoryText = story;
  return story;
}

// 🔒 Scene lock: the location and the characters stay as they are (saved with the story).
async function sceneLocked(): Promise<boolean> {
  return (await presetGetValue('il-sceneLock', false)) === true;
}

async function toggleSceneLock() {
  const locked = !(await sceneLocked());
  await presetSetValue('il-sceneLock', locked);
  await status(locked
    ? '🔒 Scene locked – the location and characters stay the same. Actions still follow the story.'
    : '🔓 Scene unlocked – the location and characters are detected from the story again.');
  await refreshReviewWindow();
}

// 🎭 the scene view and the layered view share who is in the scene: the second one to read the same text keeps it
let castFor = '';
const storyKey = async () => { const t = (await storyLines()).join('\n'); return t.length + '|' + t.slice(-300); };
async function detectAndBuild(story: string) {
  await syncOutfitRules(); // 👗 keep what was typed / ticked in the character cards before they are refilled
  if (await sceneLocked()) {
    await status('🔒 Scene locked – keeping the same location and characters.');
  } else if ((await setting('il-autoCast')) && castFor && castFor === (await storyKey()) && !forceFullRead) {
    await status('🎭 Same place and people as the layered view – only the picture is planned.');
  } else if (await setting('il-autoCast')) {
    castFor = await storyKey();
    const why = forceFullRead ? 'turns skipped' : (await setting('il-autoLock')) !== false && (await setting('il-engine')) !== 'none' ? await sceneChange(story) : 'off';
    forceFullRead = false;
    if (!why) {
      // 🔒 nothing points to a change: keep the place and the characters, only plan the picture
      await api.v1.storage.set('il-autoLockRun', (Number(await setting('il-autoLockRun')) || 0) + 1);
      await status('🔒 Same place and people as before – only the picture is planned (automatic lock).');
      sameSceneNow = (await setting('il-sameLight')) !== false;
    } else {
      await api.v1.storage.set('il-autoLockRun', 0);
      if ((await setting('il-oneCall')) !== false && (await setting('il-engine')) !== 'none' && String(await setting('il-plan')) !== 'studio') { await detectAndPlan(story); return; }
      await detectCast(story);
    }
  } else await detectLocationOnly(story);
  try { await buildPrompt(story); } // actions and scene details still follow the story
  finally { sameSceneNow = false; }
}
let forceFullRead = false; // ⏭ the picture after 3 skipped turns reads the scene in full
let sameSceneNow = false; // 🪶 set for the one plan made right after the automatic lock found nothing changed

// 🔒 Automatic lock. Looks at the NEW text (no AI, no tokens) for signs that the place or the people changed.
// Returns '' when nothing points to a change, else the reason for a full reading.
const CLOTHES_WORDS = new RegExp('\\b(' + [
  'undress(es|ed|ing)?', 'strip(s|ped|ping)?', 'chang(e|es|ed|ing) (into|clothes|outfit|out of)', 'put(s|ting)? on', 'pull(s|ed)? on', 'take(s)? off',
  'took off', 'slip(s|ped)? (into|out of|off|on)', 'dress(es|ed)? in', 'naked', 'bare',
].join('|') + ')\\b', 'i');
const CHANGE_WORDS = new RegExp('\\b(' + [
  // coming and going
  'enter(s|ed|ing)?', 'arriv(e|es|ed|ing)', 'leav(e|es|ing)', 'left the', 'walk(s|ed|ing)? (in|into|out|away|off|over to|through)',
  'step(s|ped|ping)? (in|into|inside|out|outside|through)', 'c(o|a)me(s)? (in|inside|out|back|through)', 'go(es)? (to|into|inside|outside|out|back)',
  'went (to|into|inside|outside|out|back)', 'head(s|ed|ing)? (to|for|toward|towards|back|out|home|inside|outside)', 'return(s|ed|ing)?',
  'approach(es|ed|ing)?', 'appear(s|ed|ing)?', 'join(s|ed|ing)?', 'burst(s)? (in|into|through)', 'storm(s|ed)? (in|into|out)',
  'door (opens|opened|swings|swung|bursts|burst|creaks|creaked)', 'follow(s|ed|ing)? (him|her|them|you) (to|into|out)',
  // another place or time
  'made (his|her|their|my|our|your) way', '(his|her|their|my|our|your) way (to|into|back|through|out)', 'reach(es|ed|ing)? the', 'found (himself|herself|themselves|myself|ourselves|yourself) (in|at|on|inside|outside)',
  'arriv(al|ed at)', 'now (in|at|inside|outside)', 'inside (the|a|an)', 'set off', 'set out', 'took (him|her|them|you|me) to', 'led (him|her|them|you|me) (to|into|out|through)',
  'outside', 'upstairs', 'downstairs', 'meanwhile', 'elsewhere', 'later', 'next (morning|day|night|evening)', 'hours? (later|passed)', 'days? (later|passed)',
  'travel(s|ed|led|ing)?', 'rode', 'ride(s)? (to|into|out|off)', 'drove', 'drive(s)? (to|off|away)', 'flew', 'teleport(s|ed)?', 'wake(s)? up', 'woke',
  // someone new without a name
  'a (man|woman|girl|boy|stranger|figure|voice|guard|soldier|child)', 'an (old|unknown|elderly) (man|woman)', 'someone', 'somebody', 'two (men|women|guards|figures)',
  'another (man|woman|girl|boy|person)', 'stranger', 'newcomer',
].join('|') + ')\\b', 'i');
// 🚪 words that say someone left (the automatic lock then reads the scene again)
const EXIT_WORDS = /\b(left the|leaves the|walked out|walks out|went home|goes home|headed out|heads out|stormed (out|off)|storms (out|off)|walked away|walks away|ran off|runs off|disappeared|disappears|said goodbye|says goodbye|waved goodbye|waves goodbye|took (her|his|their) leave|takes (her|his|their) leave|excused (herself|himself|themselves)|excuses (herself|himself|themselves)|was gone|is gone|were gone|are gone|alone now|left alone|left (her|him|them|you|me) alone|departed|departs|closed the door behind)\b/i;
const EXIT_MIN_TEXT = 400; // with this much new text, someone in the picture who is never named is probably gone
async function sceneChange(story: string, clothesToo = false): Promise<string> { // clothesToo: the layered view has no picture plan that checks the outfits
  // a full reading at the start, and every 5th picture as a safety net
  const cast = (await readCast()).filter((m) => m.prompt);
  if (!cast.length) return 'no characters yet';
  if (!String((await setting('il-location')) || '').trim() && (await setting('il-autoLocation')) !== false) return 'no location yet';
  if ((Number(await setting('il-autoLockRun')) || 0) >= 4) return 'regular check';
  const marker = '[NEW SINCE THE LAST IMAGE – illustrate this]';
  if (!story.includes(marker)) return 'first picture';
  const fresh = story.slice(story.indexOf(marker) + marker.length);
  if (fresh.trim().length > 3500) return 'a lot of new text';
  const inCast = new Set(cast.map((m) => String(m.name || '').toLowerCase()));
  // a known character who is not in the picture is named
  const lore = await listLoreCharacters();
  loreChars = lore;
  for (const c of lore) {
    if (inCast.has(c.name.toLowerCase())) continue;
    const words = [c.name, ...(c.keys || [])].filter((k) => k && k.length >= 3 && !/[\\^$*+?()[\]{}|]/.test(k));
    if (words.some((k) => mentions(fresh, k))) return c.name + ' is mentioned';
  }
  for (const g of await givenNames()) {
    if (!inCast.has(g.n.toLowerCase()) && (mentions(fresh, g.n) || mentions(fresh, plainLabel(g.a)))) return g.n + ' is mentioned';
  }
  // another saved place is named
  const here = String((await setting('il-location')) || '').toLowerCase();
  try {
    for (const p of (await getLocationPresets()) || []) {
      const nm = String((p as any).name || '').trim();
      if (nm.length >= 3 && !here.includes(nm.toLowerCase()) && mentions(fresh, nm)) return 'the place "' + nm + '" is mentioned';
    }
  } catch (_) { /* no saved places */ }
  // the player's turn is aimed at someone outside the picture
  try {
    const hint: any = JSON.parse(String((await setting('il-turnHint')) || '') || 'null');
    if (hint && hint.to && !inCast.has(String(hint.to).toLowerCase())) return hint.to + ' is the target of your turn';
  } catch (_) { /* no turn */ }
  // a scene break (*** or ---)
  if (/^\s*(\*\s*\*\s*\*|-{3,}|#{3,}|~{3,})\s*$/m.test(fresh)) return 'a scene break';
  // 🚪 someone leaves – or someone in the picture is no longer in the story at all
  const ex = EXIT_WORDS.exec(fresh);
  if (ex) return '"' + ex[0] + '" in the new text';
  if (fresh.trim().length >= EXIT_MIN_TEXT) {
    const hero0 = (await protagonist()).toLowerCase();
    const given0 = await givenNames();
    for (const m of cast) {
      const nm = String(m.name || '');
      if (!nm || nm.toLowerCase() === hero0 || isYou(nm)) continue;
      const lc = findLore(lore, nm);
      const g = given0.find((x) => x.n.toLowerCase() === nm.toLowerCase());
      const words = [nm, nm.split(/\s+/)[0], ...(lc ? lc.keys || [] : []), ...(g ? [plainLabel(g.a)] : [])].filter((k) => k && k.length >= 3 && !/[\\^$*+?()[\]{}|]/.test(k));
      if (!words.some((k) => mentions(fresh, k))) return nm + ' is not in the new text';
    }
  }
  // a name nobody knows yet (a capitalised word inside a sentence that is no character, place or word of the story so far)
  try {
    const known = new Set<string>();
    const add = (x: any) => { for (const w of String(x || '').toLowerCase().split(/[^\p{L}]+/u)) if (w) known.add(w); };
    for (const m of cast) add(m.name);
    for (const c of lore) { add(c.name); for (const k of c.keys || []) add(k); }
    for (const g of await givenNames()) add(g.n);
    add(await protagonist()); add(here);
    try { for (const p of (await getLocationPresets()) || []) add((p as any).name); } catch (_) { /* none */ }
    const before = story.slice(0, story.indexOf(marker));
    const re = /(?<![\p{L}'’])(\p{Lu}\p{Ll}{2,})(?![\p{L}'’])/gu;
    const seenBefore = new Set((before.match(re) || []).map((w) => w.toLowerCase()));
    const lowerWords = new Set((story.match(/(?<![\p{L}])\p{Ll}{3,}(?![\p{L}])/gu) || [])); // "Then" at a sentence start is the word "then"
    const STARTS = /^(the|she|he|they|then|and|but|when|while|with|her|his|their|its|this|that|these|those|there|here|what|who|where|why|how|you|your|yours|our|we|after|before|now|still|yet|just|even|maybe|perhaps|for|from|into|onto|over|under|again|once|soon|suddenly|finally|meanwhile|later|nothing|something|everything|someone|everyone|nobody|yes|not|all|one|two|three|some|each|every|both|instead|because|though|although|until|unless|if|so|as|at|by|in|on|of|to|or|no|my|mine|me|him|them|it|is|was|are|were|had|has|have|did|does|do|can|could|would|should|will|shall|might|must|let|please|thank|thanks|hello|hey|well|oh|ah|hmm|okay|sure|good|great|fine|look|wait|come|stop|go|another|other|only|very|too|much|many|more|most|few|less|inside|outside|upstairs|downstairs|later|nearby|across|behind|beside|above|below)$/i;
    const COMMON = /^(god|gods|lord|lady|sir|madam|mister|miss|king|queen|prince|princess|captain|master|mistress|father|mother|sister|brother|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|english|christmas|okay|ok)$/i;
    for (const w of fresh.match(re) || []) {
      const lw = w.toLowerCase();
      if (known.has(lw) || seenBefore.has(lw) || COMMON.test(w) || STARTS.test(w) || lowerWords.has(lw)) continue;
      return 'a new name, "' + w + '"';
    }
  } catch (_) { /* no name check */ }
  // a change of clothes needs the full reading only when the plan does not check the outfits itself
  const m = CHANGE_WORDS.exec(fresh) || (clothesToo || (await setting('il-outfitFollow')) === false ? CLOTHES_WORDS.exec(fresh) : null);
  return m ? '"' + m[0] + '" in the new text' : '';
}

// 🎥 Framing: how close the camera is. Left alone, the AI settles on "cowboy shot" for nearly everything, so it gets
// rules for choosing by what the moment shows, is told what the last pictures used, and can be fixed by a setting.
const FRAMINGS = ['close-up', 'portrait', 'upper body', 'cowboy shot', 'full body', 'wide shot'];
const framingOf = (tags: string): string => {
  const t = ' ' + String(tags || '').toLowerCase().replace(/_/g, ' ') + ' ';
  return FRAMINGS.find((f) => t.includes(f)) || '';
};
async function cameraAsk(): Promise<{ line: string; guide: string }> {
  const angles = 'plus angle or effect tags if they help (from side, from above, from below, from behind, dutch angle, dynamic angle, motion lines, depth of field)';
  const fixed = String((await setting('il-framing')) || 'auto');
  if (FRAMINGS.includes(fixed)) {
    return { line: 'Camera: <tags: ' + fixed + ' (always this framing), ' + angles + '>\n', guide: '' };
  }
  let recent: string[] = [];
  try { const v: any = await api.v1.storage.getOrDefault('il-framingLog', []); if (Array.isArray(v)) recent = v.filter(Boolean); } catch (_) { /* none */ }
  const guide =
    'Choose the FRAMING by what the key moment shows – do not default to one framing:\n' +
    '- close-up or portrait: an emotion on a face, a whisper, a kiss, tears, a look, a small object in the hands.\n' +
    '- upper body: two people talking, a gesture, something handed over.\n' +
    '- cowboy shot: a standing pose where the hands or hips matter (drawing a weapon, hands on hips).\n' +
    '- full body: movement and action – a fight, a jump, running, falling, entering, a whole pose or outfit.\n' +
    '- wide shot: a new or impressive place, three or more characters, distance between characters, travel.\n' +
    (recent.length ? 'The last pictures used: ' + recent.join(', ') + '. ' +
      (recent.length >= 2 && recent[0] === recent[1] ? 'Pick a DIFFERENT framing than "' + recent[0] + '" this time, unless only that one can show the moment.\n'
        : 'Prefer a different framing than the last one when two would work.\n') : '');
  return { line: 'Camera: <tags: ONE framing (close-up, portrait, upper body, cowboy shot, full body or wide shot – chosen by the rules above) ' + angles + '>\n', guide };
}
// Applies a fixed framing and remembers what was used (newest first).
async function settleCamera(camera: string): Promise<string> {
  const fixed = String((await setting('il-framing')) || 'auto');
  let tags = camera;
  if (FRAMINGS.includes(fixed)) {
    const rest = tags.split(',').map((t) => t.trim()).filter((t) => t && !FRAMINGS.includes(t.toLowerCase().replace(/_/g, ' ')));
    tags = [fixed, ...rest].join(', ');
  }
  const used = framingOf(tags);
  if (used) {
    try {
      const v: any = await api.v1.storage.getOrDefault('il-framingLog', []);
      await api.v1.storage.set('il-framingLog', [used, ...(Array.isArray(v) ? v : [])].slice(0, 3));
    } catch (_) { /* not saved */ }
  }
  return tags;
}

// 🔗 One AI call instead of two: where the scene is, who is in it, and the plan of the picture.
// The answer's detection part fills the character slots; its plan part is then renumbered to those slots.
async function detectAndPlan(story: string) {
  const max = await castMax();
  const lore = await listLoreCharacters();
  loreChars = lore;
  const light = await planFits(String(await setting('il-plan')) === 'light', 1500, 800);
  const ps = await promptShape(); // ✍️ how the prompt is written
  const cam = await cameraAsk();
  const hero = await protagonist();
  const mem = await placeKnown(); // 📍 the background of the current place, if it was seen before
  await status('Reading the scene: where it is, who is in it and what they are doing…');
  const q = await detectQuestion(story, lore, max);
  // characters the user picked by hand stay in the picture
  const fixed: string[] = [];
  const slots = await slotCount();
  for (let i = 0; i < slots; i++) { const m = await readSlot(i); if (!m.auto && m.name && m.prompt) fixed.push(m.name); }
  let hint: TurnHint | null = null;
  try { hint = JSON.parse(String((await setting('il-turnHint')) || '') || 'null'); } catch (e) { hint = null; }
  const squashT = (t: string) => String(t || '').replace(/\s+/g, ' ').trim();
  if (hint && !squashT(story).includes(squashT(hint.line))) hint = null;
  const userMsg =
    q.head +
    (fixed.length ? 'Already in the picture, chosen by the user – list each of them (as Present, or as New if not in the known list) unless the scene has moved to another place: ' +
      fixed.join(', ') + '.\n\n' : '') +
    'PART A – WHO AND WHERE\n' + q.rules.replace(' (the next step picks which one)', '') + '\n' +
    'PART B – THE PICTURE\n' +
    (hint ? 'In the player\'s turn "' + hint.line + '", ' + hint.me + ' acts on ' + hint.to + '. Unless the passage after it clearly moves on, ' +
      'that is the key moment: write the Interaction of ' + hint.me + ' as "<action tag> -> ' + hint.to + '" (e.g. "punch -> ' + hint.to + '").\n' : '') +
    (light
      ? 'Choose the KEY moment to draw: the most important visual moment of the NEW part of the passage. Normally the latest ' +
        'one – but if that is only a minor follow-up to a bigger moment that is still happening, choose the bigger one.\n'
      : 'STEP 1 – Find the beats: the 2 to 5 most visual moments of the NEW part of the passage, in story order.\n' +
        'Give each an importance from 1 to 10 = how much it matters for the scene AND how strong it is as a picture. ' +
        'The main event, a turning point, a dramatic or emotional peak, or a big physical action (a fight, a kiss, a fall, ' +
        'an entrance, a transformation) scores high. Small gestures, glances, sighs, filler, and lines of dialogue that ' +
        'change nothing score low.\n' +
        'STEP 2 – Choose the KEY moment to draw. Normally the LATEST beat. But if the latest beat is only a minor follow-up ' +
        '(3 or more points less important) to a bigger beat that is still happening or has just happened, choose the bigger ' +
        'beat. Never choose a beat that the story has clearly ended or undone (if they fought earlier but are calmly ' +
        'talking now, the fight is over).\n' +
        'STEP 3 – Be the film director: picture the key moment as one frame and describe the ' +
        'shot in plain words (camera, framing, who is where, what each one does, light, mood). THEN turn it into tags.\n') +
    cam.guide +
    'Every ' + (light && ps.style !== 'natural' ? '' : 'Doing, ') + 'Action and Interaction must show what each character is doing IN THE KEY MOMENT – not something they ' +
    'did before or after it. If a character does nothing special then, describe their pose and expression at that moment.\n' +
    'Looks and outfits belong ONLY in the Present / New lines – never repeat them in the other lines.\n\n' +
    'Answer in EXACTLY this format, nothing else:\n' +
    q.format + '\n' +
    (light ? '' :
      'Beat 1: <what happens, max 8 words> | <who> | <importance 1-10>\n(one Beat line per beat, in story order)\n' +
      'Key: <number of the chosen beat> – <why, max 10 words>\n' +
      'Shot: <2-3 plain sentences like a film director: camera position and framing, where each character is ' +
      '(left / center / right, near / far), what each one is doing, the light and the mood>\n') +
    cam.line +
    'Composition: <ONE sentence without names and without commas describing the whole picture, ' +
    'e.g. a cat girl leaps onto a tavern table and slashes at a bandit – ' + ps.words + '>\n' +
    (mem
      ? 'Base: <if your Location is SAME: EITHER the single word same, OR only what differs in the key moment from the known background "' + mem.base + '" as 2-5 tags – never both ' +
        '(time of day, weather, lighting, mood, a changed object). If the Location changed, or the known background no longer fits the key moment (another room or part of the place – e.g. on the couch, not at the dining table): ' + BASE_RULE + ' – as it looks in the key moment, ' + ps.base + '>\n'
      : 'Base: <' + BASE_RULE + ' – as it looks in the key moment, ' + ps.base + '>\n') +
    (ps.setting ? 'Setting: <ONE plain sentence without commas and without characters: the place, the light and the mood in the key moment, ' + ps.words + '>\n' : '') +
    'Then, for EVERY character of your Present and New lines, numbered 1, 2, 3… in the order you listed them (N = that number):\n' +
    'Who N: <the character\'s name, exactly as in your Present / New line>\n' +
    'In shot N: <yes, or no if this character is not visible in the key moment>\n' +
    'Position N: <far left, left, center, right or far right>\n' +
    (light && ps.style !== 'natural' ? '' :
      'Doing N: <ONE sentence without the name and without commas: what this character is doing ' +
      'in the key moment, e.g. she leaps onto the table and slashes with her dagger – ' + ps.words + '>\n') +
    'Action N: <' + ps.action + ' for what this character is doing IN THE KEY MOMENT: pose, movement, where they look, what they hold, how they relate to the place – no clothing and no facial expression, e.g. sitting, leaning forward, holding mug, looking at another>\n' +
    'Expression N: <' + ps.expr + ' for this character\'s face in the key moment, following what happens and what they say, e.g. smile, blush / angry, clenched teeth>\n' +
    'Interaction N: <ONE short action tag this character does TO another character, then -> and that character\'s name ' +
    '(e.g. "hug -> Name"); use <-> if both do it to each other; write none if this character is not doing anything to anyone>' +
    (q.guide ? '\nGuide N: <extra appearance tags this character needs so the image follows the GUIDELINES (e.g. body type), or none>' : '');
  const response = await glmGenerate(
    [
      { role: 'system', content: PER_CHARACTER_SYSTEM + ' First you also work out where the scene is and who is physically present.' },
      { role: 'user', content: userMsg },
    ] as any,
    {
      model: String(await setting('il-glmModel')),
      temperature: Math.min(0.4, Number(await setting('il-temperature')) || 0.4),
      max_tokens: (light ? 800 : 1500) + (ps.len === 'detailed' ? 400 : ps.len === 'medium' ? 200 : 0),
    } as any,
    undefined,
    'background'
  );
  const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (await answerCutOff(response, raw)) throw cutOffError();
  if (!/^\s*(location|present|new|composition|camera|base)\s*:/im.test(raw)) {
    // the answer could not be read – do it in two steps this time
    await detectCast(story);
    await buildPrompt(story);
    return;
  }
  const cast = await detectCast(story, await parseDetect(raw, lore));
  const names = cast.map((m, k) => m.name || 'Character ' + (k + 1));
  await aiFillSceneAndActions(story, '', '', renumberPlan(raw, names, lore, hero, await givenNames()));
}

// The plan lines are numbered by the AI's own list; renumber them to the character slots (by name).
function renumberPlan(raw: string, castNames: string[], lore: LoreEntry[], hero: string, given: GivenName[]): string {
  const clean = (t: string) => String(t || '').replace(/\*/g, '').trim().replace(/^["']|["'.]$/g, '').trim();
  const who: { [n: number]: string } = {};
  const listed: string[] = [];
  const calledAs: { [name: string]: string } = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const w = /^\s*\**who\s*(\d+)\**\s*:\s*(.*)$/i.exec(line);
    if (w) { who[Number(w[1])] = clean(w[2]); continue; }
    const p = /^\s*(?:present|new)\s*:\s*(.*)$/i.exec(line);
    if (p) {
      const cells = p[1].split('|');
      for (const nm of (cells.length > 1 ? [cells[0]] : cells[0].split(','))) { const c = clean(nm); if (c && !/^none$/i.test(c)) listed.push(c); }
      // "New: Zara | the hooded woman | …": the name may have been replaced by the one given before
      if (cells.length >= 3 && !/\b1(girl|boy|other)\b/i.test(cells[1])) calledAs[clean(cells[0]).toLowerCase()] = clean(cells[1]);
    }
  }
  const lower = castNames.map((n) => n.toLowerCase());
  const slotOf = (n: number): number => {
    const a = who[n] || listed[n - 1] || '';
    if (!a) return -1;
    const c = findLore(lore, a);
    const g = given.find((x) => plainLabel(x.a) === plainLabel(a) || (calledAs[a.toLowerCase()] && plainLabel(x.a) === plainLabel(calledAs[a.toLowerCase()])));
    const cands = [a.toLowerCase(), c ? c.name.toLowerCase() : '', g ? g.n.toLowerCase() : '', hero && isYou(a) ? hero.toLowerCase() : ''].filter(Boolean);
    return lower.findIndex((x) => cands.includes(x));
  };
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*\**(who\s*\d+|present|new|location)\**\s*:/i.test(line)) continue;
    const m = /^(\s*)\**(in\s*shot|position|doing|action|expression|interaction|guide)\s*(\d+)\**(\s*:.*)$/i.exec(line);
    if (!m) { out.push(line); continue; }
    const k = slotOf(Number(m[3]));
    if (k >= 0) out.push(m[1] + m[2] + ' ' + (k + 1) + m[4]);
  }
  return out.join('\n');
}

// ---------------------------------------------------------------
// 🎭 Layered visual novel: instead of one picture per moment, the Violentmonkey script shows a
// background per location and a sprite per character + outfit + emotion, made automatically
// the first time they are needed and reused after that. This part tells it what is on stage
// and tags every line of new text with who speaks and how they feel.
// ---------------------------------------------------------------
const VN_EMOTIONS: { [k: string]: string } = {
  neutral: 'neutral expression, closed mouth',
  happy: 'smile, happy, open mouth',
  sad: 'sad, frown, teary eyes',
  angry: 'angry, frown, clenched teeth, furrowed brow',
  surprised: 'surprised, wide-eyed, open mouth',
  embarrassed: 'blush, embarrassed, looking away, nervous smile',
};
const VN_MARK = '[[illustration-vn]]';

async function vnLayersOn(): Promise<boolean> {
  return (await api.v1.storage.getOrDefault('il-vnLayers', false)) === true;
}

async function vnDataLine(): Promise<string> {
  const data = await presetGetValue('il-vnData', null);
  return VN_MARK + ' ' + JSON.stringify({ ...(data || {}), on: await vnLayersOn() });
}

// New text → short lines (a paragraph, or part of a long one, cut at sentence ends).
function splitVnLines(text: string): string[] {
  const out: string[] = [];
  for (const para of String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
    const sentences = para.match(/[^.!?…]+[.!?…]+["'”’»)\]]*\s*|[^.!?…]+$/g) || [para];
    let cur = '';
    for (const s of sentences) {
      const newQuote = /^\s*["“«]/.test(s) && /["”»]/.test(cur); // a new quote = maybe someone else speaking
      if (cur && ((cur + s).trim().length > 220 || newQuote)) { out.push(cur.trim()); cur = ''; }
      cur += s;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}

type VnLine = { t: string; s: string; f: string; e: string };

async function tagVnLines(text: string, names: string[]): Promise<VnLine[]> {
  const lines = splitVnLines(text);
  const plain = lines.map((t) => ({ t, s: '', f: '', e: 'neutral' }));
  if (!lines.length || (await setting('il-engine')) === 'none') return plain;
  const hero = await protagonist();
  const todo = lines.slice(0, 40);
  const EMO_CODE: { [k: string]: string } = { n: 'neutral', h: 'happy', s: 'sad', a: 'angry', u: 'surprised', e: 'embarrassed' };
  const findName = (raw: string): string => {
    const v = String(raw || '').trim().replace(/^["'*]+|["'*.]+$/g, '');
    if (!v || v === '-' || v === '0' || /^(none|narrat|nobody|n\/a)/i.test(v)) return '';
    if (/^\d+$/.test(v)) return names[Number(v) - 1] || ''; // character number
    if (isYou(v)) return hero && names.some((n) => sameName(n, hero)) ? names.find((n) => sameName(n, hero))! : '';
    return names.find((n) => sameName(n, v)) || names.find((n) => v.toLowerCase().includes(n.toLowerCase())) || '';
  };
  try {
    const response = await glmGenerate(
      [
        { role: 'system', content:
          'You label the lines of a story for a visual novel. Answer in short codes, one row per line, nothing else:\n' +
          'LINE SPEAKER FOCUS EMOTION – e.g. "3 1 1 A"\n' +
          'SPEAKER = number of the character who speaks aloud in that line (words in quotes), 0 for narration.\n' +
          'FOCUS = number of the character the line is mostly about (often the speaker), 0 if nobody.\n' +
          'EMOTION of the focus character: N neutral, H happy, S sad, A angry, U surprised, E embarrassed.\n' +
          'Characters: ' + (names.length ? names.map((n, k) => (k + 1) + ' ' + n).join(', ') : '(none – use 0)') + '.' +
          (hero && names.some((n) => sameName(n, hero)) ? ' "You" / "I" is ' + (names.findIndex((n) => sameName(n, hero)) + 1) + '.' : '') +
          ' Skip lines with SPEAKER 0, FOCUS 0 – they are plain narration.' },
        { role: 'user', content: todo.map((t, k) => (k + 1) + '. ' + t).join('\n') },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.2, max_tokens: Math.min(1000, 150 + todo.length * 14) } as any,
      undefined,
      'background'
    );
    const raw = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    for (const row of raw.split('\n')) {
      const m = /^\s*(\d+)\s*[.):|-]?\s*(.*)$/.exec(row);
      if (!m) continue;
      const k = Number(m[1]) - 1;
      if (!(k >= 0 && k < todo.length)) continue;
      const cells = (m[2].includes('|') ? m[2].split('|') : m[2].split(/\s+/)).map((c) => c.trim()).filter(Boolean);
      if (cells.length < 3) continue;
      const code = cells[2].toLowerCase().replace(/[^a-z]/g, '');
      const e = EMO_CODE[code] || (VN_EMOTIONS[code] ? code : EMO_CODE[code.charAt(0)] || 'neutral');
      plain[k].s = findName(cells[0]);
      plain[k].f = findName(cells[1]) || plain[k].s;
      plain[k].e = VN_EMOTIONS[e] ? e : 'neutral';
    }
  } catch (e) {
    logError('tagging the visual-novel lines', e);
  }
  return plain;
}

let lastVnStory = '';
let vnRetries = 0;

async function vnUpdate(manual: boolean) {
  if (!(await vnLayersOn())) return;
  if (busy) {
    if (!manual && vnRetries < 4) { vnRetries++; setTimeout(() => { vnUpdate(false); }, 4000); }
    else if (manual) await status('Still working on the last step…');
    return;
  }
  vnRetries = 0;
  // the newest text can reach the page a moment after the generation ends: wait until it stops changing (as 3.58 does
  // for the scene view's pictures)
  if (!manual) { let s0 = (await storyLines()).join('\n'); for (let k = 0; k < 6; k++) { await waitMs(700); const s1 = (await storyLines()).join('\n'); if (s1 === s0) break; s0 = s1; } }
  await runBusy(async () => {
    const story = await readStory('il-vnMark');
    if (!story) { if (manual) await status('No story text yet.'); return; }
    if (!manual && story === lastVnStory) return; // nothing new (e.g. a cancelled generation)
    lastVnStory = story;
    lastStoryText = story;
    const text = (lastNewText || story).trim();
    await status('🎭 Updating the visual-novel scene…');
    if (await sceneLocked()) { /* keep location and characters */ }
    else if (await setting('il-autoCast')) {
      const key = await storyKey();
      if (castFor && castFor === key) { /* 🖼 the picture read this same text: the same people */ }
      else {
        const why = (await setting('il-autoLock')) !== false && (await setting('il-engine')) !== 'none' ? await sceneChange(story, true) : 'off';
        if (why) { await api.v1.storage.set('il-autoLockRun', 0); await detectCast(story); }
        else await api.v1.storage.set('il-autoLockRun', (Number(await setting('il-autoLockRun')) || 0) + 1);
        castFor = key;
      }
    } else await detectLocationOnly(story);

    const prefix = String((await setting('il-prefix')) || '');
    const suffix = String((await setting('il-suffix')) || '');
    const neg = String((await setting('il-negative')) || '');
    const location = cleanTags(stripEmphasis(String((await setting('il-location')) || ''))) || 'simple background, indoors';
    const n = await slotCount();
    const chars: any[] = [];
    // V5 draws real transparency when asked ("transparent background"); older models get a plain white
    // background that the Violentmonkey script cuts out.
    const model = await imageModelId();
    const alpha = /^nai-diffusion-5/.test(model);
    const spriteBg = alpha ? '2.1::transparent background::, has alpha' : 'simple background, white background';
    let loreAll: LoreEntry[] = [];
    try { loreAll = await listLoreCharacters(); } catch (_) { /* no lorebook */ }
    for (let i = 0; i < n; i++) {
      const m = await readSlot(i);
      if (!m.name || !(m.prompt || m.outfit)) continue;
      const le = findLore(loreAll, m.name);
      // 🧍 who is in the Lorebook (their own sprite) and who is not (a standard figure), and woman or man
      const tagSx = (t: string) => (/\b(1girl|girl|woman|female|lady)\b/.test(t) ? 'f' : /\b(1boy|boy|man|male)\b/.test(t) ? 'm' : '');
      const words = (t: string, re: RegExp) => (t.match(re) || []).length;
      const lt = (le ? le.text : '').toLowerCase();
      const sx = tagSx(m.prompt.toLowerCase()) || tagSx(lt) || (words(lt, /\b(she|her|hers)\b/g) > words(lt, /\b(he|his|him)\b/g) ? 'f' : words(lt, /\b(he|his|him)\b/g) ? 'm' : '');
      chars.push({
        n: m.name,
        p: mergeTags([prefix, spriteBg + ', solo, cowboy shot, standing, facing viewer, looking at viewer',
          m.prompt, m.outfit, cleanTags(stripEmphasis(m.extra)), suffix]),
        u: m.uc,
        lb: le ? 1 : 0,
        sx,
      });
    }
    await status('🎭 Reading who speaks and how they feel…');
    const lines = await tagVnLines(text, chars.map((c) => c.n));
    const data = {
      id: newId(),
      loc: location,
      bg: mergeTags([prefix, location, 'scenery, no humans, wide shot, detailed background', suffix]),
      bgNeg: mergeTags([neg, '1girl, 1boy, person, people, character, crowd, text']),
      spriteNeg: mergeTags([neg, 'multiple views, extra people, 2girls, 2boys, scenery, detailed background, shadow, cropped head, out of frame' + (alpha ? ', white background, simple background' : ', background')]),
      alpha,
      emo: VN_EMOTIONS,
      gp: {
        m: model,
        st: Number(await setting('il-steps')),
        sc: Number(await setting('il-scale')),
        cr: Number(await setting('il-cfgRescale')),
        sa: String(await setting('il-sampler')).trim(),
        q: !!(await setting('il-qualityToggle')),
        uc: String(await setting('il-ucPreset')) || 'heavy', // 🎨 the model's negative preset, and the presets as edited in ✏️ Edit presets
        ...(await presetFields()),
      },
      chars,
      lines,
      t: text,
    };
    await presetSetValue('il-vnData', data);
    await markImageMade('il-vnMark');
    try { await api.v1.ui.updateParts([{ id: 'il-vn-data', text: await vnDataLine() } as any]); } catch (_) { /* window closed */ }
    const speaking = new Set(lines.map((l) => l.s).filter(Boolean));
    await status('🎭 Scene ready – ' + location + (chars.length ? ' with ' + chars.map((c) => c.n).join(', ') : '') +
      ' (' + lines.length + ' lines' + (speaking.size ? ', ' + speaking.size + ' speaking' : '') + ').');
    await refreshReviewWindow();
  });
}

async function toggleVnLayers() {
  const on = !(await vnLayersOn());
  await api.v1.storage.set('il-vnLayers', on);
  await status(on
    ? '🎭 Layered visual novel on – backgrounds and character sprites are made automatically as the story goes.'
    : '🎭 Layered visual novel off – one full picture per moment again.');
  await refreshReviewWindow();
  if (on) await vnUpdate(true);
}

async function vnParts(): Promise<any[]> {
  const on = await vnLayersOn();
  return [
    { type: 'text', id: 'il-vn-data', text: await vnDataLine(), noTemplate: true },
    { type: 'row', content: [
      { type: 'button', text: on ? '🎭 Layered VN: ON' : '🎭 Layered VN: OFF', callback: () => { toggleVnLayers(); } },
      ...(on ? [{ type: 'button', text: '🎭 Update VN scene', callback: () => { vnUpdate(true); } }] : []),
    ] },
    ...(on ? [note('🎭 **Layered view (optional):** after each story generation the location, characters and every line’s speaker and emotion are sent to the full-screen view, which makes missing backgrounds and sprites by itself. Automatic full pictures pause while it is on – turn it off (or press 🖼 Scene view in full screen) to go back to the standard scene view.')]
      : [note('Standard scene view: one full picture per moment. 🎭 Layered view is optional – backgrounds + character sprites with speakers and emotions.')]),
  ];
}

// 🎨 Illustrate: detect location + characters, write the prompt, open it for review.
async function illustrate() {
  await runBusy(async () => {
    const story = await storyOrThrow();
    await detectAndBuild(story);
    if (await setting('il-skipReview')) {
      busy = false;
      await generateImage();
      return;
    }
    await status('Review the location, characters and prompt, then press 🎨 Generate image.');
    await renderReviewWindow(true);
  });
}

// 🔍 Re-detect: same as Illustrate but keeps the window open for review.
async function redetect() {
  await runBusy(async () => {
    await detectAndBuild(await storyOrThrow());
    await status((await sceneLocked())
      ? '🔒 The scene is locked, so only the actions were updated. Unlock it to detect the location and characters again.'
      : 'Detected again – review and press 🎨 Generate image.');
    await refreshReviewWindow();
  });
}

// 🤖 Rewrite: the AI rewrites the Scene and each character's Action / Interaction from the story.
async function regeneratePrompt() {
  await runBusy(async () => {
    const story = await storyOrThrow();
    await buildPrompt(story);
    await status('Scene and actions rewritten – review them and press 🎨 Generate image.');
    await refreshReviewWindow();
  });
}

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

// ✍️ Your turn: add the player's text to the story, then continue it.
//   do    -> > You open the door.          (Text Adventure "Do")
//   say   -> > You say, "Hello!"           (Text Adventure "Say")
//   story -> plain narration               (Text Adventure "Story")
//   write -> plain paragraph               (Storyteller)
// 🎯 With a target (chosen in the visual novel): "> You say to Bram, …" and "> You hug Bram."
const mentions = (text: string, name: string) =>
  !!name && new RegExp('(^|[^\\p{L}])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'iu').test(text);
function formatTurn(text: string, mode: string, target = ''): string {
  let t = String(text || '').trim();
  if (!t) return '';
  const endPunct = /[.!?…"'”»)]$/;
  if (mode === 'do') {
    t = t.replace(/^>\s*/, '').replace(/^(you|i)\s+/i, '');
    t = t.replace(/\bI'm\b/g, "you're").replace(/\bI\b/g, 'you').replace(/\bmyself\b/gi, 'yourself')
      .replace(/\bmy\b/gi, 'your').replace(/\bme\b/gi, 'you').replace(/\bmine\b/gi, 'yours');
    t = t.charAt(0).toLowerCase() + t.slice(1);
    if (target && !mentions(t, target)) return '> You ' + t.replace(/[.!?…]+$/, '') + ' (toward ' + target + ').'; // the AI check could not place the name
    return '> You ' + t + (endPunct.test(t) ? '' : '.');
  }
  if (mode === 'say') {
    t = t.replace(/^>\s*/, '').replace(/^(you|i)\s+say,?\s*/i, '').replace(/^["“]|["”]$/g, '');
    return '> You say' + (target ? ' to ' + target : '') + ', "' + t + (/[.!?…]$/.test(t) ? '' : '.') + '"';
  }
  return t; // story / write
}
// The visual novel puts the target (and who "you" are) in front of the text: "@[to=Bram;me=Selka] punch him".
// The older "@[Bram] punch him" still works.
function splitTarget(raw: string): { text: string; target: string; me: string } {
  const m = /^@\[([^\]]{0,160})\]\s*/.exec(String(raw || ''));
  if (!m) return { text: String(raw || ''), target: '', me: '' };
  const rest = raw.slice(m[0].length);
  if (!/=/.test(m[1])) return { text: rest, target: m[1].trim(), me: '' };
  const kv: { [k: string]: string } = {};
  for (const part of m[1].split(';')) { const [k, ...v] = part.split('='); if (k) kv[k.trim().toLowerCase()] = v.join('=').trim(); }
  return { text: rest, target: kv.to || '', me: kv.me || '' };
}
// 🎯 "> You punch Bram." → the next picture: source#punch on you, target#punch on Bram.
type TurnHint = { line: string; me: string; to: string; verb: string };
function guessVerb(text: string, target: string): string {
  let t = ' ' + String(text || '').toLowerCase().replace(/[.!?…"“”]/g, ' ') + ' ';
  if (target) t = t.split(target.toLowerCase()).join(' ');
  const words = t.replace(/\b(you|i|then|quickly|slowly|gently|suddenly|try to|tries to|at|to|the|a|an|him|her|them|his|their|on|in|with|hard|again)\b/g, ' ')
    .split(/\s+/).filter(Boolean);
  return words.length ? words[0].replace(/(es|s)$/, (x, _y, off, w) => (w.length > 4 ? '' : x)) : '';
}

// ✏️ Fixes spelling, grammar, punctuation and capitals of the player's text – nothing else.
// Falls back to the original text if the AI is off, fails, or returns something that doesn't look like a correction.
async function fixTurnText(text: string, mode: string, target = ''): Promise<string> {
  if ((await setting('il-fixTurn')) === false || (await setting('il-engine')) === 'none') return text;
  if (text.length < 2) return text;
  const aim = mode === 'do' && target && !mentions(text, target) ? target : ''; // the action needs the name worked in
  try {
    await status('✏️ Checking spelling and grammar…');
    const response = await glmGenerate(
      [
        { role: 'system', content:
          'You are a proofreader. Correct ONLY spelling, grammar, punctuation and capitalization in the text. ' +
          'Keep the same language, meaning, words, person (I / you / he / she), tense, tone, names, slang and swearing. ' +
          'Do not add, remove, explain or rephrase anything else, and do not make it sound more formal. ' +
          (mode === 'do' ? 'It is an action the player takes; if it has no subject (e.g. "open the door"), keep it without one. ' : '') +
          (aim ? 'The action is aimed at ' + aim + ': add the name "' + aim + '" where it fits naturally, with a small word if needed ' +
            '(e.g. "hug" → "hug ' + aim + '", "smile" → "smile at ' + aim + '", "give the key" → "give the key to ' + aim + '"). ' +
            'Change "him", "her" or "them" to ' + aim + ' when they mean that person. This is the only thing you may add. ' : '') +
          (mode === 'say' ? 'It is something the player says aloud; return only the spoken words, without quotation marks. ' : '') +
          'If nothing needs fixing, return the text unchanged. Answer with the corrected text only – no quotes, no notes.' },
        { role: 'user', content: text },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.1, max_tokens: Math.min(700, 120 + Math.ceil(text.length / 2)) } as any,
      undefined,
      'background'
    );
    let fixed = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    fixed = fixed.replace(/^(corrected( text)?|here is[^:]*):\s*/i, '').trim();
    fixed = fixed.replace(/\s*\/nothink\b/gi, '').trim(); // never let the AI switch leak into the story
    if (/^["“].*["”]$/s.test(fixed) && !/^["“].*["”]$/s.test(text)) fixed = fixed.slice(1, -1).trim(); // quotes it added
    const ratio = fixed.length / (text.length + (aim ? aim.length + 4 : 0));
    if (!fixed || ratio < 0.6 || ratio > 1.6) return text; // doesn't look like a correction – keep the original
    if (fixed !== text) await status('✏️ Fixed: "' + fixed + '"');
    return fixed;
  } catch (e) {
    logError('checking spelling and grammar', e);
    return text;
  }
}

// 🎮 Text Adventure: NovelAI marks the actions you type in its own adventure box as a special kind of paragraph
// ("source"), and with Xialong those are sent to the AI as instructions. A line this script adds is plain text unless it
// carries the same mark – so the mark is learned from your own story: the newest paragraph that has one and starts like
// an action ("> …"). Stories without such a paragraph get plain lines, as before.
async function adventureSource(): Promise<string> {
  try {
    const all: any[] = await api.v1.document.scan();
    for (let i = all.length - 1; i >= 0 && i >= all.length - 400; i--) {
      const sec = all[i] && (all[i].section || all[i]);
      if (!sec || typeof sec.text !== 'string') continue;
      const src = typeof sec.source === 'string' ? sec.source : '';
      if (src && /^\s*>/.test(sec.text)) { await api.v1.storyStorage.set('il-taSource', src); return src; }
    }
  } catch (e) {
    logError('reading the adventure inputs of the story', e);
  }
  try { return String((await api.v1.storyStorage.get('il-taSource')) || ''); } catch (e) { return ''; }
}

// 💡 A hint that travels with a turn: where the scene should go ("the innkeeper recognises her"). The viewer and the map
// send it after this mark; it is written out as a sentence after the turn, in the same paragraph, so the AI reads both as one.
const HINT_MARK = '⟫';
function hintSentence(t: string): string {
  let h = String(t || '').replace(/[\[\]{}<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!h) return '';
  h = h[0].toUpperCase() + h.slice(1);
  return /[.!?…"”]$/.test(h) ? h : h + '.';
}

// 🌗 Mood: one plain sentence in the Author's Note that says how to write ("Write in a tense, suspenseful manner…").
// Only the sentence this script put there is ever replaced or removed – your own Author's Note text stays.
async function setMood(m: any) {
  const id = String((m && m.id) || '').slice(0, 30);
  const text = id ? String((m && m.text) || '').replace(/[\[\]{}<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  if (!(await api.v1.permissions.request('storyEdit' as any, 'Story Illustrator writes the mood of the story into the Author\'s Note.'))) {
    await status('Permission to change the Author\'s Note was not granted.');
    return;
  }
  const an = (api.v1 as any).an;
  let note = String((await an.get()) || '');
  const old = String((await api.v1.storyStorage.getOrDefault('il-moodLine', '')) || '').trim();
  if (old) note = note.split('\n').filter((l) => l.trim() !== old).join('\n');
  note = note.replace(/\s+$/, '');
  if (text) note = note ? note + '\n' + text : text;
  await an.set(note);
  await api.v1.storyStorage.set('il-moodLine', text);
  await api.v1.storyStorage.set('il-mood', text ? id : '');
  await status(text ? '🌗 Mood set in the Author\'s Note: ' + text : '🌗 Mood removed from the Author\'s Note.');
}

// 📝 Visual novel text: a short [ Style … ] block in the Author's Note, so the story leaves out what the picture shows.
// Whether it is on is read from the note itself, so it is right for every story, copy and chapter – and also after the
// block was edited or deleted by hand. Everything else in the note stays.
const VN_STYLE = '[ Style: visual novel. The place, the light, the clothes and the faces are already known, so leave their description out. ' +
  'Write what people say, do and think, and what is heard, smelled or felt. When something changes - another place, other clothes, nightfall, rain - ' +
  'say so once, in a few plain words. Someone new gets one short line about how they look. Short paragraphs of 1 to 3 sentences. ]';
const VN_STYLE_RE = /\n*\[ ?Style: visual novel\.[^\]]*\]/gi;
async function vnStyleOn(): Promise<boolean> {
  try { return String((await (api.v1 as any).an.get()) || '').search(VN_STYLE_RE) >= 0; } catch (_) { return false; }
}
async function toggleVnStyle() {
  try {
    if (!(await api.v1.permissions.request('storyEdit' as any, 'Story Illustrator writes the visual novel text style into the Author\'s Note.'))) {
      await status('Permission to change the Author\'s Note was not granted.');
      return;
    }
    const an = (api.v1 as any).an;
    const old = String((await an.get()) || '');
    const on = old.search(VN_STYLE_RE) >= 0;
    const rest = old.replace(VN_STYLE_RE, '').trim();
    await an.set(on ? rest : (rest ? rest + '\n' : '') + VN_STYLE);
    await status(on
      ? '📝 Visual novel text off – the style was taken out of the Author\'s Note.'
      : '📝 Visual novel text on for this story – from the next generation on, the text leaves out what the picture shows.');
    await refreshReviewWindow();
  } catch (e: any) {
    logError('changing the text style', e);
    await status('Could not change the Author\'s Note: ' + (e && e.message ? e.message : String(e)));
  }
}
async function vnStyleParts(): Promise<any[]> {
  const on = await vnStyleOn();
  return [
    { type: 'button', text: on ? '📝 Visual novel text: ON' : '📝 Visual novel text: OFF', callback: () => { toggleVnStyle(); } },
    note(on ? 'The story leaves out what the picture shows and says a change (place, clothes, time of day) once, briefly. The style is in this story\'s Author\'s Note.'
      : 'Turn on for less description in the story: dialogue, actions and thoughts, while the picture shows the rest. For this story only.'),
  ];
}

async function sendTurn(mode: string) {
  try {
    let text = String((await setting('il-userInput')) || '').trim();
    let nudge = '';
    const cutAt = text.indexOf(HINT_MARK);
    if (cutAt >= 0) { nudge = hintSentence(text.slice(cutAt + 1)); text = text.slice(0, cutAt).trim(); }
    if (!text) await api.v1.storage.set('il-turnHint', ''); // "Just continue": the old turn no longer applies
    if (text || nudge) {
      if (!(await api.v1.permissions.request('documentEdit', 'Story Illustrator adds your text to the story.'))) {
        await status('Permission to edit the document was not granted.');
        return;
      }
      const { text: said, target, me } = splitTarget(text);
      if (me && me !== (await protagonist())) await presetSetValue('il-protagonist', me); // 🎯 "You are"
      text = said.trim() ? await fixTurnText(said.trim(), mode, target) : '';
      let line = text ? formatTurn(text, mode, target) : '';
      if (nudge) line = line ? line + ' ' + nudge : (mode === 'do' || mode === 'say' ? '> ' + nudge : nudge);
      if (line) {
        // an action ("> You …") is added the way NovelAI adds your own adventure inputs, when the story has any
        const src = /^>/.test(line) && (await setting('il-taMark')) !== false ? await adventureSource() : '';
        if (src) {
          try { await api.v1.document.appendParagraph({ text: line, origin: [], formatting: [], source: src } as any); }
          catch (e) { logError('adding the turn as an adventure input', e); await api.v1.document.appendParagraph({ text: line } as any); }
        } else await api.v1.document.appendParagraph({ text: line } as any);
      }
      const hero = await protagonist();
      await api.v1.storage.set('il-turnHint', line && mode === 'do' && target && hero && target.toLowerCase() !== hero.toLowerCase()
        ? JSON.stringify({ line, me: hero, to: target, verb: guessVerb(text, target) } as TurnHint) : '');
      await api.v1.storage.set('il-userInput', '');
    }
    await continueStory();
  } catch (e: any) {
    await status('Could not add your text: ' + (e && e.message ? e.message : String(e)));
  }
}

// Labels the Violentmonkey renderer looks for – keep them exactly as they are.
// ✏️ Text edit: the visual novel sends { old, new } and the story is changed to match.
// Only the part that differs is replaced; everything around it stays as it was.
async function setParagraphText(sectionId: number, text: string) {
  try {
    await api.v1.document.updateParagraph(sectionId, { text } as any);
  } catch (_) {
    await api.v1.document.updateParagraph(sectionId, { text, formatting: [], origin: [] } as any);
  }
}

async function applyTextEdit() {
  try {
    const raw = String((await setting('il-editRequest')) || '').trim();
    if (!raw) return;
    let req: any;
    try { req = JSON.parse(raw); } catch (_) { await status('Text edit: the request could not be read.'); return; }
    const oldT = String(req.old || '').trim();
    const newT = String(req.new || '').trim();
    await api.v1.storage.set('il-editRequest', '');
    if (!oldT || oldT === newT) return;
    if (!(await api.v1.permissions.request('documentEdit', 'Story Illustrator applies your visual-novel text edits to the story.'))) {
      await status('Permission to edit the document was not granted.');
      return;
    }

    // The story as the visual novel sees it: one trimmed line per paragraph, markers left out.
    const all = await api.v1.document.scan();
    const lines: { id: number; text: string; lead: string; trail: string }[] = [];
    for (const s of all) {
      const t = String((s.section && s.section.text) || '');
      if (!t.trim() || MARKER_RE.test(t)) continue;
      lines.push({ id: s.sectionId, text: t.trim(), lead: (t.match(/^\s*/) as any)[0], trail: (t.match(/\s*$/) as any)[0] });
    }
    const full = lines.map((l) => l.text).join('\n');
    const pos = full.lastIndexOf(oldT);
    if (pos < 0) {
      await status('Text edit: that text was not found in the story (it may have been changed meanwhile).');
      return;
    }

    // Smallest changed region between the old and the new text.
    let a = 0;
    while (a < oldT.length && a < newT.length && oldT[a] === newT[a]) a++;
    let b = 0;
    while (b < oldT.length - a && b < newT.length - a && oldT[oldT.length - 1 - b] === newT[newT.length - 1 - b]) b++;
    const start = pos + a;
    const end = pos + oldT.length - b;
    const insert = newT.slice(a, newT.length - b);

    const starts: number[] = [];
    let off = 0;
    for (const l of lines) { starts.push(off); off += l.text.length + 1; }
    const lineAt = (o: number) => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= o) i++; return i; };
    const i0 = lineAt(start);
    const i1 = lineAt(end);
    const before = lines[i0].text.slice(0, start - starts[i0]);
    const after = lines[i1].text.slice(end - starts[i1]);
    let newLines = (before + insert + after).split('\n').map((l) => l.trim()).filter((l) => l);
    if (!newLines.length) newLines = [''];
    const affected = lines.slice(i0, i1 + 1);

    const common = Math.min(affected.length, newLines.length);
    for (let k = 0; k < common; k++) {
      const l = affected[k];
      const text = (k === 0 ? l.lead : '') + newLines[k] + (k === common - 1 && k === affected.length - 1 ? l.trail : '');
      if (text !== l.lead + l.text + l.trail) await setParagraphText(l.id, text);
    }
    for (let k = affected.length - 1; k >= common; k--) await api.v1.document.removeParagraph(affected[k].id);
    const anchor = affected[common - 1].id;
    for (let k = newLines.length - 1; k >= common; k--) {
      await api.v1.document.insertParagraphAfter(anchor, { text: newLines[k] } as any);
    }
    await status('Story updated with your edit.');
  } catch (e: any) {
    await status('Text edit failed: ' + (e && e.message ? e.message : String(e)));
  }
}

// Used by the visual novel's ✏️ button (Violentmonkey renderer) – keep the labels as they are.
function editParts(): any[] {
  return [
    { type: 'text', text: SCRIPT_UI.editLabel, noTemplate: true },
    { type: 'multilineTextInput', storageKey: 'il-editRequest' },
    { type: 'button', text: SCRIPT_UI.editButton, callback: () => { applyTextEdit(); } },
    note('Used by the ✏️ button in the visual-novel text box – you don’t need to type here.'),
  ];
}

function turnParts(): any[] {
  return [
    { type: 'text', text: SCRIPT_UI.turnLabel, noTemplate: true },
    { type: 'multilineTextInput', storageKey: 'il-userInput' },
    {
      type: 'row',
      content: [
        { type: 'button', text: SCRIPT_UI.turn.do, callback: () => { sendTurn('do'); } },
        { type: 'button', text: SCRIPT_UI.turn.say, callback: () => { sendTurn('say'); } },
        { type: 'button', text: SCRIPT_UI.turn.story, callback: () => { sendTurn('story'); } },
        { type: 'button', text: SCRIPT_UI.turn.write, callback: () => { sendTurn('write'); } },
      ],
    },
    note('Do / Say / Story = Text Adventure style · Write = Storyteller (plain text). Empty box = just continue.'),
    ...check('✏️ Fix spelling and grammar before adding it to the story', 'il-fixTurn'),
  ];
}

// 🎨 Generate image: send the reviewed prompt to the renderer.
async function generateImage() {
  await runBusy(async () => {
    const prompt = (await composeFinalPrompt()).trim();
    if (!prompt) throw new Error('The prompt is empty – fill in the fields first.');
    currentLine = await requestLine(prompt);
    await clearError();
    await markImageMade();
    await status('Generating the image…');
    await renderReviewWindow(true);
  });
}

// ---------------------------------------------------------------
// Deleting illustrations
// ---------------------------------------------------------------
async function markerSections(): Promise<number[]> {
  const all = await api.v1.document.scan();
  return all.filter((s: any) => MARKER_RE.test((s.section && s.section.text) || '')).map((s: any) => s.sectionId);
}

let confirmDeleteAllUntil = 0;
async function deleteAllIllustrations() {
  try {
    const ids = await markerSections();
    if (!ids.length) { await status('There are no old image markers in this story.'); return; }
    if (Date.now() > confirmDeleteAllUntil) {
      confirmDeleteAllUntil = Date.now() + 6000;
      await status('This removes ' + ids.length + ' old image markers from this story. Click the button again within 6 seconds to confirm.');
      return;
    }
    confirmDeleteAllUntil = 0;
    if (!(await api.v1.permissions.request('documentEdit', 'Story Illustrator removes illustrations from your story.'))) {
      await status('Permission to edit the document was not granted.');
      return;
    }
    await api.v1.document.removeParagraphs(ids);
    await status('Removed ' + ids.length + ' old image markers from the story.');
  } catch (e) {
    logError('deleting all illustrations', e);
    await status('Error deleting illustrations – see the script log.');
  }
}

async function resetSettings() {
  for (const k of Object.keys(DEFAULTS)) {
    if (k !== 'il-lastPrompt') await api.v1.storage.set(k, DEFAULTS[k]);
  }
  await refreshAllDropdowns();
  await status('Settings reset to default.');
} // account storage: it must travel to the other story
const CH_SKIP = /^(il-storyTag|il-sum|il-chSave|il-chSaved|il-chapterOf|il-chapter|il-bizQ)$|Mark$/i;
async function pushCastData() { try { await api.v1.ui.updateParts([{ id: 'il-cast-data', text: await castLine() } as any]); } catch (_) { /* panel closed */ } try { await suiteCtx(); } catch (_) { /* next time */ } }

// ✨ Does the protagonist already have a business in the story? raw = { id, kinds: [...] } → { ok, name, kind, who, whos, kindName, members: [{n, d}], why }
// 🎤 🌐 What you said or typed in your language (the viewer's Your turn box) → English for the story.
async function translateTurn(raw: any) {
  const id = String((raw && raw.id) || '').replace(/[^\w-]/g, '').slice(0, 24);
  if (!id) return;
  const text = String((raw && raw.text) || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
  if (!text) { await showMapAnswer(id, { err: 'nothing to translate' }); return; }
  if ((await setting('il-engine')) === 'none') { await showMapAnswer(id, { err: 'the AI is switched off in the Illustrator settings' }); return; }
  try {
    const adventure = String(raw.mode || '') === 'adventure';
    const hero = await protagonist();
    const tail = (await storyLines()).join('\n').slice(-1200);
    const lore: string[] = [];
    try { for (const c of (await listLoreCharacters()).slice(0, 40)) if (c && c.name) lore.push(c.name); } catch (_) { /* no lorebook */ }
    const q = '"""';
    const response = await glmGenerate(
      [
        { role: 'system', content: 'You translate the player\'s input for an English story into natural, fluent English. You answer with the English text only – no quotes, no notes, no explanation.' },
        { role: 'user', content:
          (tail ? 'The end of the story so far (for names, tense and tone):\n' + q + '\n' + tail + '\n' + q + '\n\n' : '') +
          (lore.length ? 'Names in this story (keep them exactly): ' + lore.join(', ') + '\n' : '') +
          (hero ? 'The player is ' + hero + '.\n' : '') +
          (adventure
            ? 'This is a turn of a text adventure. If it is an action of the player in the first person ("eu abro a porta", "vou até a taverna"), write it as a short action without "I" (open the door / go to the tavern). If it is something the player says, translate the words only. Keep it short.\n'
            : 'This is the next part of the story, written by the player. Write it as story prose in the same person and tense as the story above, faithful to what the player said – do not add events.\n') +
          'Translate (it may be Portuguese, Spanish or already English; fix the small mistakes of speech recognition):\n' + q + '\n' + text + '\n' + q },
      ] as any,
      { model: String(await setting('il-glmModel')), temperature: 0.3, max_tokens: 400 } as any,
      undefined,
      'background'
    );
    const t = String(response.choices[0].text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*(english|translation)\s*:\s*/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();
    await showMapAnswer(id, t ? { t: t.slice(0, 2000) } : { err: 'the AI gave no text' });
  } catch (e: any) {
    await showMapAnswer(id, { err: e && e.message ? String(e.message).slice(0, 120) : 'the AI failed' });
  }
}

// ---------------------------------------------------------------
// UI  (registered FIRST, so the button appears even if something later fails)
// ---------------------------------------------------------------
function logError(where: string, e: any) {
  try { api.v1.log('[Illustrator] ' + where + ' failed: ' + (e && e.message ? e.message : String(e))); } catch (_) { /* ignore */ }
}

// 1) The toolbar button – only fields shown in NovelAI's own example.
try {
  Promise.resolve(
    api.v1.ui.register([
      { type: 'toolbarButton', id: 'il-toolbar', text: '🎨 Illustrate', callback: () => { illustrate(); } } as any,
    ])
  )
    .then(() => api.v1.log('[Illustrator] toolbar button registered'))
    .catch((e: any) => logError('toolbar button', e));
} catch (e) {
  logError('toolbar button', e);
}

// 2) The sidebar panel with all settings – labels are plain text parts,
//    inputs use only the documented fields (type + storageKey).
const label = (t: string) => ({ type: 'text', text: t, noTemplate: true } as any);
const note = (t: string) => ({ type: 'text', text: t, markdown: true, noTemplate: true } as any);
const heading = (t: string) => ({ type: 'text', text: '### ' + t, markdown: true, noTemplate: true } as any);
const txt = (l: string, key: string) => [label(l), { type: 'textInput', storageKey: key } as any];
const num = (l: string, key: string) => [label(l), { type: 'numberInput', storageKey: key } as any];
const area = (l: string, key: string) => [label(l), { type: 'multilineTextInput', storageKey: key } as any];
const check = (l: string, key: string) => [label(l), { type: 'checkboxInput', storageKey: key } as any];

// ---- Dropdowns (NovelAI has no dropdown part, so: a button that opens a list of buttons) ----
type Dropdown = { key: string; title: string; options: [string, string][]; open: boolean };
const DROPDOWNS: { [name: string]: Dropdown } = {
  model: { key: 'il-imageModel', title: 'Image model', options: IMAGE_MODELS, open: false },
  size: { key: 'il-size', title: 'Image size', options: IMAGE_SIZES.map(([id, name]) => [id, name] as [string, string]), open: false },
  display: {
    key: 'il-display',
    title: 'Show illustrations in',
    options: [['panel', 'Bottom of the page (under the story)'], ['window', 'Floating window']],
    open: false,
  },
  framing: {
    key: 'il-framing',
    title: 'Camera framing (Standard and Light plans only)',
    options: [
      ['auto', 'Automatic – the AI picks by the moment and varies it'],
      ['close-up', 'Always close-up (face)'],
      ['portrait', 'Always portrait (head and shoulders)'],
      ['upper body', 'Always upper body'],
      ['cowboy shot', 'Always cowboy shot (head to thighs)'],
      ['full body', 'Always full body'],
      ['wide shot', 'Always wide shot (the place and everyone in it)'],
    ],
    open: false,
  },
  promptStyle: {
    key: 'il-promptStyle',
    title: 'Image prompt style',
    options: [
      ['tags', 'Tags only – comma-separated tags, the classic NovelAI way (precise, weaker at who does what)'],
      ['mixed', 'Tags + short description – tags plus one sentence for the picture and one per character (V4 and newer)'],
      ['natural', 'Natural language – the picture, the place and each action in plain English sentences (V4 and newer; looks stay tags)'],
    ],
    open: false,
  },
  promptLength: {
    key: 'il-promptLength',
    title: 'Image prompt detail',
    options: [
      ['short', 'Short – compact: about 12 to 20 tags or two sentences'],
      ['medium', 'Medium – about 25 to 40 tags or three to four sentences'],
      ['detailed', 'Detailed – rich: about 45 to 70 tags or five to seven sentences, with clothing details, background objects, light and composition'],
    ],
    open: false,
  },
  ucPreset: {
    key: 'il-ucPreset',
    title: 'Negative preset (the model\'s own Undesired Content)',
    options: [
      ['heavy', 'Heavy – NovelAI\'s full preset for the model (recommended)'],
      ['light', 'Light – NovelAI\'s short preset'],
      ['none', 'None – only your own negative prompt'],
    ],
    open: false,
  },
  plan: {
    key: 'il-plan',
    title: 'Scene plan',
    options: [
      ['studio', 'NAI Studio Scene Creator – your app\'s scene guidance: prompt, location, outfit and action (edit it in ✏️ Edit presets)'],
      ['standard', 'Standard – story beats, director’s shot and camera (most AI tokens)'],
      ['light', 'Light – key moment, actions and interactions only (about half the AI tokens)'],
    ],
    open: false,
  },
};

function optionName(dd: Dropdown, id: string): string {
  const found = dd.options.find(([oid]) => oid === id);
  return found ? found[1] : id;
}

function dropdownParts(name: string): any[] {
  const dd = DROPDOWNS[name];
  return [
    label(dd.title),
    { type: 'button', id: 'il-dd-' + name, text: dd.title + ' ▾', callback: () => { toggleDropdown(name); } },
    {
      type: 'container',
      id: 'il-dd-' + name + '-list',
      style: { display: 'none' },
      content: dd.options.map(([id, text], i) => ({
        type: 'button',
        id: 'il-dd-' + name + '-' + i,
        text,
        callback: () => { selectOption(name, id); },
      })),
    },
  ];
}

async function refreshDropdown(name: string) {
  const dd = DROPDOWNS[name];
  const current = String(await setting(dd.key));
  const parts: any[] = [
    { id: 'il-dd-' + name, text: optionName(dd, current) + (dd.open ? '  ▴' : '  ▾') },
    { id: 'il-dd-' + name + '-list', style: { display: dd.open ? 'flex' : 'none', flexDirection: 'column', gap: '4px' } },
  ];
  dd.options.forEach(([id, text], i) => {
    parts.push({ id: 'il-dd-' + name + '-' + i, text: (id === current ? '✓ ' : '   ') + text });
  });
  try { await api.v1.ui.updateParts(parts); } catch (e) { logError('updating ' + name + ' dropdown', e); }
}

async function refreshAllDropdowns() {
  for (const name of Object.keys(DROPDOWNS)) await refreshDropdown(name);
}

async function toggleDropdown(name: string) {
  DROPDOWNS[name].open = !DROPDOWNS[name].open;
  await refreshDropdown(name);
}

async function selectOption(name: string, id: string) {
  const dd = DROPDOWNS[name];
  await api.v1.storage.set(dd.key, id);
  dd.open = false;
  await refreshDropdown(name);
  await status(dd.title + ': ' + optionName(dd, id));
  if (name === 'model' && presetEditorOpen) await loadPresetEditor();
  if (name === 'display') {
    try {
      await renderPanel();
      if (id === 'window') await renderReviewWindow(true);
      else if (await windowIsOpen()) await illustrationWindow.close();
    } catch (e) {
      logError('switching where illustrations are shown', e);
    }
  }
}

// ✏️ Edit presets: the image model's quality tags and negative presets, and the three detail levels.
let presetEditorOpen = false;
const ED_LEVELS: [string, string][] = [['short', 'Short'], ['medium', 'Medium'], ['detailed', 'Detailed']];
function presetEditorParts(): any[] {
  return [
    { type: 'button', id: 'il-pe-btn', text: '✏️ Edit presets ▾', callback: () => { togglePresetEditor(); } },
    {
      type: 'container',
      id: 'il-pe',
      style: { display: 'none' },
      content: [
        { type: 'text', id: 'il-pe-head', text: '…', markdown: true, noTemplate: true },
        ...area('Quality tags (added at the end of the prompt when "Add the model\'s own quality tags" is on)', 'il-ed-q'),
        ...area('Heavy negative preset', 'il-ed-heavy'),
        ...area('Light negative preset', 'il-ed-light'),
        note('**Scene guidance** – what the AI is told when it plans a picture (Scene plan "NAI Studio Scene Creator"). ' +
             '{style} and {detail} become the texts below; {model}, {count_rule}, {interaction_rule}, {furry_rule} and {cast} are filled in by the script.'),
        ...area('Scene guidance', 'il-ed-guide'),
        note('**Prompt styles** – the text {style} becomes, for each "Image prompt style".'),
        ...STYLE_NAMES.flatMap(([k, nm]) => area(nm, 'il-ed-style-' + k)),
        note('**Detail levels** – the text {detail} becomes, for each "Image prompt detail".'),
        ...ED_LEVELS.flatMap(([k, nm]) => area(nm, 'il-ed-detail-' + k)),
        { type: 'text', id: 'il-pe-status', text: '', noTemplate: true },
        { type: 'button', text: '💾 Save presets', callback: () => { savePresetEditor(); } },
        { type: 'button', text: '↩ Back to NovelAI\'s presets for this model', callback: () => { resetPresetEditor('model'); } },
        { type: 'button', text: '↩ Back to the app\'s guidance, styles and detail levels', callback: () => { resetPresetEditor('detail'); } },
      ],
    },
  ];
}
async function loadPresetEditor() {
  let model = '';
  try { model = await imageModelId(); } catch (_) { /* custom model without an id */ }
  const t = model ? await presetTexts(model) : null;
  await api.v1.storage.set('il-ed-q', t ? t.q : '');
  await api.v1.storage.set('il-ed-heavy', t ? t.heavy : '');
  await api.v1.storage.set('il-ed-light', t ? t.light : '');
  const st = await studioTexts();
  await api.v1.storage.set('il-ed-guide', st.guide);
  for (const [k] of STYLE_NAMES) await api.v1.storage.set('il-ed-style-' + k, st.style[k] || '');
  for (const [k] of ED_LEVELS) await api.v1.storage.set('il-ed-detail-' + k, st.detail[k] || '');
  const own = ((await api.v1.storage.getOrDefault('il-presets', {})) || {})[t ? t.name : ''];
  const head = t
    ? '✏️ Presets for **' + t.name + '** (the image model chosen above' + (own && Object.keys(own).length ? ', edited by you' : ', NovelAI\'s own') + '). ' +
      'They are used for every picture made with this model; pick another model to edit its presets.'
    : '✏️ This image model has no NovelAI presets – only the detail levels can be edited.';
  try { await api.v1.ui.updateParts([{ id: 'il-pe-head', text: head } as any]); } catch (_) { /* sidebar closed */ }
}
async function togglePresetEditor() {
  presetEditorOpen = !presetEditorOpen;
  if (presetEditorOpen) await loadPresetEditor();
  try {
    await api.v1.ui.updateParts([
      { id: 'il-pe', style: { display: presetEditorOpen ? 'flex' : 'none', flexDirection: 'column', gap: '4px' } } as any,
      { id: 'il-pe-btn', text: presetEditorOpen ? '✏️ Edit presets ▴' : '✏️ Edit presets ▾' } as any,
      { id: 'il-pe-status', text: '' } as any,
    ]);
  } catch (e) { logError('opening the preset editor', e); }
}
async function presetEditorSay(t: string) {
  try { await api.v1.ui.updateParts([{ id: 'il-pe-status', text: t } as any]); } catch (_) { /* sidebar closed */ }
  await status(t);
}
const tidyTags = (t: string) => String(t || '').split(',').map((x) => x.trim()).filter(Boolean).join(', ');
async function savePresetEditor() {
  const clean = (v: any) => String(v || '').replace(/\r/g, '').trim();
  const own: any = { style: {}, detail: {} };
  const g = clean(await api.v1.storage.getOrDefault('il-ed-guide', ''));
  if (g && g !== STUDIO_GUIDE.trim()) own.guide = g; // an empty box means the app's guidance
  for (const [k] of STYLE_NAMES) { const v = clean(await api.v1.storage.getOrDefault('il-ed-style-' + k, '')); if (v && v !== STUDIO_STYLE[k]) own.style[k] = v; }
  for (const [k] of ED_LEVELS) { const v = clean(await api.v1.storage.getOrDefault('il-ed-detail-' + k, '')); if (v && v !== STUDIO_DETAIL[k]) own.detail[k] = v; }
  await api.v1.storage.set('il-studio', own);
  let model = '';
  try { model = await imageModelId(); } catch (_) { /* custom */ }
  const p = model ? presetOf(model) : null;
  if (p) {
    const all = (await api.v1.storage.getOrDefault('il-presets', {})) || {};
    const mine: any = {};
    for (const f of ['q', 'heavy', 'light'] as const) {
      const v = tidyTags(String((await api.v1.storage.getOrDefault('il-ed-' + f, '')) || ''));
      if (v !== p[f]) mine[f] = v; // an empty box is kept as empty: no tags at all
    }
    if (Object.keys(mine).length) all[p.name] = mine; else delete all[p.name];
    await api.v1.storage.set('il-presets', all);
  }
  await loadPresetEditor();
  await presetEditorSay('💾 Presets saved' + (p ? ' for ' + p.name : '') + ' – the next picture uses them.');
  await composeFinalPrompt();
}
async function resetPresetEditor(what: 'model' | 'detail') {
  if (what === 'detail') await api.v1.storage.set('il-studio', {});
  else {
    let model = '';
    try { model = await imageModelId(); } catch (_) { /* custom */ }
    const p = model ? presetOf(model) : null;
    if (!p) { await presetEditorSay('This image model has no NovelAI presets.'); return; }
    const all = (await api.v1.storage.getOrDefault('il-presets', {})) || {};
    delete all[p.name];
    await api.v1.storage.set('il-presets', all);
  }
  await loadPresetEditor();
  await presetEditorSay(what === 'detail' ? '↩ The app\'s guidance, styles and detail levels are back.' : '↩ NovelAI\'s own presets are back for this model.');
}

function buildPanelContent(): any[] {
  return [
  { type: 'button', text: '🎨 Illustrate now (review first)', callback: () => { illustrate(); } },
  { type: 'button', text: '🔄 Regenerate prompt', callback: () => { regeneratePrompt(); } },
  { type: 'button', text: '✅ Generate image from "Last prompt"', callback: () => { generateImage(); } },
  { type: 'button', text: '🖼️ Open illustration window', callback: () => { openGallery(); } },
  { type: 'button', text: '🧹 Remove old image markers from the story', callback: () => { deleteAllIllustrations(); } },
  { type: 'text', id: 'il-status', text: 'Ready.', noTemplate: true },
  { type: 'text', id: 'il-tokens', text: '🪙 AI tokens: …', noTemplate: true },
  { type: 'button', text: SCRIPT_UI.continue, callback: () => { continueStory(); } },
  ...area('Last prompt (editable)', 'il-lastPrompt'),

  ...castParts(),

  heading('Prompt engine'),
  ...txt('Engine: glm (AI writes tags) or none (raw story text)', 'il-engine'),
  ...txt('GLM model id', 'il-glmModel'),
  ...num('Temperature', 'il-temperature'),

  heading('Image generator'),
  ...dropdownParts('model'),
  ...txt('Custom model id (only used when "Custom" is selected)', 'il-customModel'),
  ...dropdownParts('size'),
  ...num('Steps', 'il-steps'),
  ...num('Guidance (scale)', 'il-scale'),
  ...num('CFG rescale', 'il-cfgRescale'),
  ...txt('Seed (blank = random)', 'il-seed'),
  ...txt('Sampler', 'il-sampler'),
  note('Samplers: k_euler_ancestral, k_euler, k_dpmpp_2s_ancestral, k_dpmpp_2m_sde, k_dpmpp_2m, k_dpmpp_sde'),
  ...check('Add the model\'s own quality tags (e.g. V5: very aesthetic, masterpiece, no text)', 'il-qualityToggle'),
  ...area('Base Prompt prefix (quality / art style tags – no characters)', 'il-prefix'),
  ...txt('Suffix', 'il-suffix'),
  ...dropdownParts('ucPreset'),
  ...dropdownParts('promptStyle'),
  ...dropdownParts('promptLength'),
  ...presetEditorParts(),
  ...area('Negative prompt (added on top of the preset)', 'il-negative'),
  ...check('Keep extra people out (adds "extra people, crowd…" to Undesired Content; "no humans" when nobody is in the scene)', 'il-noExtras'),

  heading('Character prompts'),
  ...check('Separate prompt for each character (like NovelAI’s Character boxes, V4 and newer)', 'il-charPrompts'),
  ...num('Max characters per image (V4/V4.5 allow 6)', 'il-maxCharacters'),
  note('The Base Prompt holds only the scene (place, lighting, camera, style); each character goes in its own box, ' +
       'like NovelAI’s image page. In "Last prompt": `Base Prompt: …`, then `Character 1: …`, optional `Character 1 UC: …`, and so on.'),

  heading('Lorebook characters'),
  ...txt('Only use this lorebook category (blank = all categories)', 'il-loreCategory'),
  note('A character counts as present when one of its lorebook **keys** or its name appears in the paragraphs being read. ' +
       'Tip: add a line like `Appearance: blue hair, cat ears, yellow eyes` to a character entry – it is used directly, ' +
       'and it is the only part used when the prompt engine is set to none.'),

  heading('Display & automation'),
  ...dropdownParts('display'),
  ...check('Illustrate automatically after each story generation (no review)', 'il-autoIllustrate'),
  ...dropdownParts('plan'),
  ...dropdownParts('framing'),
  ...check('🔗 Detect the scene and plan the picture in one AI call (fewer tokens, faster). Untick to use two separate calls. Standard and Light plans only', 'il-oneCall'),
  note('Each picture spends part of the script’s AI tokens (2,048 every 4 minutes, shared by all steps). ' +
       'The 🪙 line in the 🎨 Illustration panel shows what is left and what the last steps used.'),
  ...check('🧠 Let the AI think before answering (better on hard scenes, but uses much more of the script’s AI budget)', 'il-aiThink'),
  ...check('🎭 Layered view (optional) – backgrounds + character sprites made automatically, instead of the standard scene view', 'il-vnLayers'),
  ...num('…only every N generations (1 = every time)', 'il-autoEvery'),
  ...check('⏭ …and only when the scene changes: while the place and the people stay the same no picture is made and no AI tokens ' +
           'are used (at most 3 turns in a row, then one is drawn anyway). 🎨 Generate image still draws any moment', 'il-autoChange'),
  ...check('✂️ …and wait for the rest when the text stops in the middle of a sentence ("Selka entered the inn and"): the picture is made ' +
           'after the next generation, from both parts together (it waits once at most; no AI tokens used)', 'il-holdCut'),
  ...check('🎮 Text Adventure: add the turns sent from the viewer and the map the same way as the actions you type in NovelAI\'s own ' +
           'adventure box (with Xialong those are sent to the AI as instructions). Learned from your story – type one action in NovelAI first', 'il-taMark'),
  note('Automatic mode detects the scene, builds the prompt and generates the image by itself. ' +
       'Each image can cost Anlas, depending on your subscription, model and image size.'),

  heading('Story reading'),
  ...check('Read everything written since the last image (recommended)', 'il-readSince'),
  note('When on, the AI reads all the new text since the last image, plus a little earlier text for context. ' +
       'The settings below are used for the first image, when nothing new was written, or when this is off.'),
  ...num('Last paragraphs to read', 'il-paragraphs'),
  ...num('Max characters', 'il-maxChars'),
  ...check('Skip the review and generate the image immediately', 'il-skipReview'),

  { type: 'button', text: 'Reset all settings', callback: () => { resetSettings(); } },
  note('Images appear in a separate window (drawn by the **NovelAI Illustration Renderer** Violentmonkey script) – nothing is added to your story. ' +
       'Use ◀ ▶ in that window to see earlier images.'),
  ];
}

async function rebuildPanel() {
  loreChars = await listLoreCharacters();
  pickerOpen.length = 0;
  try {
    await api.v1.ui.update([{ id: 'il-sidebar', type: 'sidebarPanel', name: 'Illustrator', content: buildPanelContent() } as any]);
  } catch (e) {
    logError('rebuilding the panel', e);
  }
  await refreshAllDropdowns();
  await refreshCast();
  await status('Loaded ' + loreChars.length + ' lorebook characters.');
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
const LW_STORY = ['il-game', 'il-gameAt', 'il-biz', 'il-bizQ', 'il-bizMark'];
const ST_STORY = ['il-sum', 'il-chapter', 'il-chapterOf'];

// 🧩 The other scripts of the suite: 🗺 Living World (map, fights, business) and 📚 Story Tools (summary, chapter)
const suite: Record<string, string> = {};
const castExtra: Record<string, any> = {}; // their part of the [[illustration-cast]] line: bq (Living World), chs / chap (Story Tools)
const LW_REQ = ['lorecheck', 'lorepeople', 'quest', 'options', 'heroclass', 'fightline', 'mapstart', 'gamesave', 'gameload', 'biz', 'bizack',
  'bizidea', 'bizfind', 'bizfac', 'bizhire', 'bizevent', 'bizgoal', 'items', 'shop', 'mapfind', 'worldgen', 'mapgen'];
function isLwRequest(req: any): boolean {
  return LW_REQ.some((k) => (k === 'biz' ? req.biz !== undefined : !!req[k])) || Object.keys(req || {}).some((k) => /^(biz|fight)\w+$/.test(k) && !!req[k]) || !!(req.lore && typeof req.lore === 'object'); // any 🏯 biz… request is the Living World's
}
async function forwardToLw(req: any) {
  if (!suite.lw) {
    await busSend({ type: 'suite:ping' });
    for (let k = 0; k < 10 && !suite.lw; k++) await waitMs(250);
  }
  if (!suite.lw) {
    let id = '';
    for (const k of Object.keys(req)) if (req[k] && typeof req[k] === 'object' && req[k].id) id = String(req[k].id).replace(/[^\w-]/g, '').slice(0, 24);
    if (id) await showMapAnswer(id, { err: 'this needs the "Living World" NovelAI script – add it in Scripts and turn it on' });
    await status('🗺 The map, fights and business need the "Living World" NovelAI script – add it (Scripts) and turn it on.');
    return;
  }
  await busSend({ type: 'suite:lw-req', req });
}
// Before 3.65 this script kept the map's and the summary's story data itself: handed over once, when asked
async function suiteMigAnswer(d: any) {
  const story: Record<string, any> = {}, acct: Record<string, any> = {};
  for (const k of Array.isArray(d.story) ? d.story : []) {
    try { const v = await api.v1.storyStorage.get(String(k)); if (v !== undefined && v !== null) story[k] = v; } catch (_) { /* none */ }
  }
  if (!d.acctDone) for (const k of Array.isArray(d.acct) ? d.acct : []) {
    try { const v = await api.v1.storage.get(String(k)); if (v !== undefined && v !== null) acct[k] = v; } catch (_) { /* none */ }
  }
  await busSend({ type: 'suite:mig-data', to: d.who, story, acct });
}
// 📖 New chapter (Story Tools): this script's own story data goes along
async function suiteChPack(d: any) {
  const store: Record<string, any> = {};
  try {
    for (const k of (await (api.v1.storyStorage as any).list()) || []) {
      const key = String(k);
      if (CH_SKIP.test(key) || LW_STORY.includes(key) || ST_STORY.includes(key)) continue;
      const v = await api.v1.storyStorage.get(key);
      if (v !== undefined) store[key] = v;
    }
  } catch (e) { logError('packing this story\'s Illustrator data', e); }
  await busSend({ type: 'suite:ch-packed', nonce: d.nonce, from: 'il', store });
}
async function suiteChUnpack(d: any) {
  const store = (d.store && d.store.il) || {};
  for (const k of Object.keys(store)) await api.v1.storyStorage.set(k, store[k]);
  try { await api.v1.storyStorage.remove('il-storyTag'); } catch (_) { await api.v1.storyStorage.set('il-storyTag', ''); } // a new tag: the map keeps this chapter apart
  try { loreChars = await listLoreCharacters(); } catch (_) { /* keep */ }
  await loadSceneState();
  await busSend({ type: 'suite:ch-unpacked', nonce: d.nonce, from: 'il' });
  await pushCastData();
  await refreshCast();
}
// The story's context for the other scripts: who "you" are, where the story is, and the AI settings made here
let suiteCtxSent = '';
async function suiteCtx(force = false) {
  const ctx = {
    hero: await protagonist(),
    loc: String((await setting('il-location')) || ''),
    cat: String((await setting('il-loreCategory')) || ''),
    glm: String((await setting('il-glmModel')) || ''),
    think: (await setting('il-aiThink')) === true,
    engine: String((await setting('il-engine')) || 'glm'),
  };
  const j = JSON.stringify(ctx);
  if (!force && j === suiteCtxSent) return;
  suiteCtxSent = j;
  await busSend({ type: 'suite:ctx', ctx });
}
function suiteListen() {
  busListen(async (d: any) => {
    switch (d.type) {
      case 'suite:hello': if (d.who === 'lw' || d.who === 'st') suite[d.who] = String(d.v || '?'); break;
      case 'suite:ping': await busSend({ type: 'suite:hello', who: 'il', v: SCRIPT_VERSION }); await suiteCtx(true); break;
      case 'suite:answer': if (d.id) await showMapAnswer(String(d.id).replace(/[^\w-]/g, '').slice(0, 24), d.data); break;
      case 'suite:status': if (d.text) await status(String(d.text).slice(0, 300)); break;
      case 'suite:cast': if ((d.from === 'lw' || d.from === 'st') && d.data && typeof d.data === 'object') { castExtra[d.from] = d.data; await pushCastData(); } break;
      case 'suite:mig-ask': if (d.who === 'lw' || d.who === 'st') await suiteMigAnswer(d); break;
      case 'suite:ch-pack': await suiteChPack(d); break;
      case 'suite:ch-unpack': await suiteChUnpack(d); break;
    }
  });
}

// Fill in defaults first so the inputs show them, then add the panel.
(async () => {
  // 🧩 listen to the other scripts first, whatever happens below
  try { suiteListen(); await busSend({ type: 'suite:hello', who: 'il', v: SCRIPT_VERSION }); await busSend({ type: 'suite:ping' }); } catch (e) { logError('the suite messages', e); }
  try {
    for (const k of Object.keys(DEFAULTS)) await api.v1.storage.setIfAbsent(k, DEFAULTS[k]);
    // 3.58: automatic pictures plan the scene in full, like 🤖 Rewrite (the short plan left scenes and actions behind)
    if ((await api.v1.storage.getOrDefault('il-mig358', false)) !== true) { await api.v1.storage.set('il-sameLight', false); await api.v1.storage.set('il-mig358', true); }
    // 3.60: the renderer now writes in each model's own quality tags and negative preset – the old general defaults would only repeat them
    if ((await api.v1.storage.getOrDefault('il-mig360', false)) !== true) {
      if (String(await api.v1.storage.getOrDefault('il-prefix', '')) === 'masterpiece, best quality, ') await api.v1.storage.set('il-prefix', '');
      if (String(await api.v1.storage.getOrDefault('il-negative', '')) === 'lowres, bad anatomy, bad hands, text, watermark, blurry, worst quality') await api.v1.storage.set('il-negative', '');
      await api.v1.storage.set('il-mig360', true);
    }
    // 3.62: pictures are planned with NAI Studio's Scene Creator guidance
    if ((await api.v1.storage.getOrDefault('il-mig362', false)) !== true) { await api.v1.storage.set('il-plan', 'studio'); await api.v1.storage.set('il-mig362', true); }
  } catch (e) {
    logError('saving default settings', e);
  }
  try {
    loreChars = await listLoreCharacters();
    await api.v1.ui.register([{ type: 'sidebarPanel', id: 'il-sidebar', name: 'Illustrator', content: buildPanelContent() } as any]);
    api.v1.log('[Illustrator] sidebar panel registered');
    await loadGuidelines();
    await loadSceneState(); // 📖 this story's own scene (or an empty one)
    try { await renderPanel(); api.v1.log('[Illustrator] bottom panel registered'); } catch (e) { logError('bottom panel', e); }
    await refreshAllDropdowns();
    await refreshCast();
  } catch (e) {
    logError('sidebar panel', e);
  }
})();

// ---------------------------------------------------------------
// Keep markers out of the AI's context (registered last, inside try)
// ---------------------------------------------------------------
try {
  api.v1.hooks.register('onDocumentConvertedToText', (params: any) => {
    if (!params || !Array.isArray(params.sections)) return;
    // NovelAI requires the same number of sections back, so markers are
    // blanked (empty text) instead of removed.
    let changed = false;
    const sections = params.sections.map((s: any) => {
      if (!s) return s;
      // Only the marker is hidden; story text attached after it stays visible to the AI.
      if (s.section && typeof s.section.text === 'string' && MARKER_RE.test(s.section.text)) {
        changed = true;
        const rest = (splitMarker(s.section.text) as any).rest.replace(/^\s+/, '');
        return { ...s, section: { ...s.section, text: rest, formatting: [], origin: [] } };
      }
      if (typeof s.text === 'string' && MARKER_RE.test(s.text)) {
        changed = true;
        const rest = (splitMarker(s.text) as any).rest.replace(/^\s+/, '');
        return { ...s, text: rest, formatting: [], origin: [] };
      }
      return s;
    });
    if (!changed) return;
    return { sections } as any;
  });
  api.v1.log('[Illustrator] context filter registered');
} catch (e) {
  logError('context filter hook', e);
}

// ---------------------------------------------------------------
// Automatic illustration after each story generation
// ---------------------------------------------------------------
let autoCounter = 0;
let lastAutoStory = '';
let heldCut = 0; // ✂️ how many generations in a row the picture waited because the text stopped mid-sentence

// ✂️ Does the text stop in the middle of a sentence? ("Selka entered the inn and") The AI writes a limited amount per
// generation, so an action can be cut in two; a finished sentence ends in . ! ? … (or a dash), with or without a closing quote.
function cutMidSentence(story: string): boolean {
  const lines = String(story || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const last = lines.length ? lines[lines.length - 1] : '';
  if (!last || /^>/.test(last)) return false; // nothing, or one of your own adventure actions
  const t = last.replace(/[\s*_]+$/g, '');
  if (!/[\p{L}\p{N}]/u.test(t)) return false; // a divider such as ***
  return !/[.!?…~。！？—–]["“”'’»)\]]*$/.test(t) && !/["”»]$/.test(t);
}

async function autoIllustrate() {
  try {
    if (!(await setting('il-autoIllustrate'))) return;
    if (busy) return; // our own AI calls, or a step already running
    autoCounter++;
    const every = Math.max(1, Math.floor(Number(await setting('il-autoEvery')) || 1));
    if (autoCounter % every !== 0 && !heldCut) return; // (a picture that waited for the rest of a sentence is due now)
    // the newest text can reach the page a moment after the generation ends: read until it stops changing
    let story = await readStory();
    for (let k = 0; k < 6; k++) { await waitMs(700); const again = await readStory(); if (again === story) break; story = again; }
    if (!story || story === lastAutoStory) return; // nothing new (e.g. a cancelled generation)
    // ✂️ the text stops mid-sentence: wait for the next generation (once), so the whole action gets one picture
    if ((await setting('il-holdCut')) !== false && heldCut < 1 && cutMidSentence(story)) {
      heldCut++;
      await status('✂️ The text stops in the middle of a sentence – the picture waits for the next part, so the whole action is in it. 🎨 Generate image draws it now.');
      return;
    }
    if (heldCut) autoCounter = 0; // the "every N generations" count starts again from the picture that waited
    heldCut = 0;
    lastAutoStory = story;
    lastStoryText = story;
    if ((await setting('il-autoChange')) === true && (await setting('il-engine')) !== 'none') {
      const run = Number(await setting('il-skipRun')) || 0;
      let why = 'check failed';
      try { why = await sceneChange(story); } catch (e) { logError('checking for a scene change', e); }
      if (!why && run < 3) {
        await api.v1.storage.set('il-skipRun', run + 1);
        await status('⏭ Same place and people – no new picture this turn (' + (run + 1) + ' of 3 at most, no AI tokens used). 🎨 Generate image draws it anyway.');
        return;
      }
      if (!why) forceFullRead = true; // 3 turns skipped: what was missed may have changed the scene – read who and where again
      await api.v1.storage.set('il-skipRun', 0);
    }
    const planned = await runBusy(async () => {
      await status('New story text – illustrating automatically…');
      await detectAndBuild(story);
    });
    // ⛔ When reading the scene failed (no AI tokens, a cut-off answer…) the old prompt is still there:
    // don't spend Anlas on a picture of the previous moment. The error is already shown.
    if (planned) await generateImage();
  } catch (e) {
    logError('automatic illustration', e);
  }
}

try {
  api.v1.hooks.register('onGenerationEnd', () => {
    (async () => {
      // 🎨 the picture first: Story Tools (summary) and Living World (business clock) wait for 'done' before they use the AI
      await busSend({ type: 'suite:pic', state: 'start' });
      try { if (await vnLayersOn()) await vnUpdate(false); else await autoIllustrate(); } catch (e) { logError('automatic illustration', e); }
      await busSend({ type: 'suite:pic', state: 'done' });
    })();
  });
  api.v1.log('[Illustrator] automatic illustration hook registered');
} catch (e) {
  logError('automatic illustration hook', e);
}
