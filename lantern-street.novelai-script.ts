// Lantern Street Builder – NovelAI User Script
// --------------------------------------------------------------
// 🏮 Builds the Lorebook of Lantern Street, the town of the Living Map 3D game window.
// You set the premise of the story (who the protagonist is, the mood); the people of the
// street are fixed by the game (their names, their jobs, where they stand) and the AI writes
// each one's Personality and Look to fit your premise.
//
// Install: NovelAI → User Scripts (Alt+X) → New script → paste this.
// --------------------------------------------------------------

const SCRIPT_VERSION = '1.1.0';
const PANEL_ID = 'lantern-street-builder';
const MODEL = 'glm-4-6';
const TOKEN_LIMIT = 2048;

// Inputs of the panel (kept between sessions)
const K = { hero: 'ls-hero', heroAbout: 'ls-heroAbout', mood: 'ls-mood', one: 'ls-one' };

// ---------------------------------------------------------------------------
// The street, as the game window has it. Names, jobs and places must stay the same as there.
// "seen": how the game draws the person, so that the written Look agrees with what you see.
// ---------------------------------------------------------------------------
type Person = { name: string; keys: string[]; age: string; role: string; found: string; seen: string; was?: string };
const PEOPLE: Person[] = [
  { name: 'Riku Okabe', keys: ['Riku Okabe', 'Riku'], age: 'mid twenties', role: 'night clerk of the Mimasu Mart convenience store', found: 'outside the door of Mimasu Mart on his break, or at the till', seen: 'short black hair, the green Mimasu Mart uniform shirt, dark trousers', was: 'Rin Okabe' },
  { name: 'Daichi Mori', keys: ['Daichi Mori', 'Daichi'], age: 'about twenty', role: 'the new clerk at the till of Mimasu Mart', found: 'behind the counter inside Mimasu Mart', seen: 'short black hair, the green Mimasu Mart uniform shirt, dark trousers' },
  { name: 'Marcus Vance', keys: ['Marcus Vance', 'Marcus'], age: 'late thirties', role: 'owner of Blue Hour Bar', found: 'in front of Blue Hour Bar hanging out the lanterns, or behind its counter', seen: 'short brown hair, a beard, a navy-blue shirt, black trousers', was: 'Mariko Vance' },
  { name: 'Hugo Tanabe', keys: ['Hugo Tanabe', 'Hugo'], age: 'fifties', role: 'taxi driver, regular of Blue Hour Bar', found: 'the last stool at the counter of Blue Hour Bar', seen: 'short dark hair, a beard, a grey shirt, dark trousers' },
  { name: 'Tomas Abe', keys: ['Tomas Abe', 'Tomas'], age: 'seventies', role: 'old regular of the Awa Coin Laundry', found: 'in front of Awa Coin Laundry or on its bench, with a can of coffee', seen: 'short grey hair, a grey beard, a grey shirt, brown trousers' },
  { name: 'Jun Park', keys: ['Jun Park', 'Jun'], age: 'about twenty', role: "the protagonist's neighbour from two doors down, a student", found: "on the pavement near the protagonist's home", seen: 'short red-dyed hair, a yellow shirt, blue-grey trousers', was: 'Juno Park' },
  { name: 'Goro Kumo', keys: ['Goro Kumo', 'Goro'], age: 'sixties', role: 'cook and owner of Kumo Ramen', found: 'behind the counter of Kumo Ramen', seen: "short white hair, a white cook's shirt, dark trousers" },
  { name: 'Mikio Hoshino', keys: ['Mikio Hoshino', 'Mikio'], age: 'early twenties', role: 'attendant of the Pixel Den arcade', found: 'at the prize counter of Pixel Den', seen: 'short purple-dyed hair, a black shirt, bright pink trousers, a ring of keys at his belt', was: 'Mika Hoshino' },
  { name: 'Leo Navarro', keys: ['Leo Navarro', 'Leo'], age: 'early twenties', role: 'night clerk at the front desk of Niji Karaoke, a music student', found: 'at the front desk of Niji Karaoke', seen: 'short black hair, brown skin, a purple shirt, black trousers' },
  { name: 'Fumio Arai', keys: ['Fumio Arai', 'Fumio'], age: 'seventies', role: 'keeper of the Tsuru-no-Yu bathhouse', found: 'at the high entrance desk of Tsuru-no-Yu', seen: 'bald, a grey beard, a lilac shirt, dark trousers', was: 'Fumiko Arai' },
  { name: 'Dr. Seiji Mizuno', keys: ['Seiji Mizuno', 'Seiji', 'Dr. Mizuno', 'the doctor'], age: 'forties', role: 'the only doctor of Hinode Clinic', found: 'in his room at Hinode Clinic', seen: 'short black hair, a white shirt, grey-blue trousers', was: 'Dr. Saeko Mizuno' },
  { name: 'Officer Daigo Hara', keys: ['Daigo Hara', 'Daigo', 'Officer Hara', 'the officer'], age: 'forties', role: 'police officer on night duty at the Lantern Street police box', found: 'behind the desk of the police box by the station', seen: 'short black hair, a police cap, a blue uniform shirt, dark-blue trousers' },
  { name: 'Isao Kato', keys: ['Isao Kato', 'Isao'], age: 'thirties', role: 'station attendant of Hoshikawa Station on the late shift', found: 'by the ticket gates of Hoshikawa Station', seen: 'short black hair, a uniform cap, a dark-blue uniform shirt and trousers', was: 'Ines Kato' },
  { name: 'Kazu Ibe', keys: ['Kazu Ibe', 'Kazu'], age: 'early twenties', role: 'apprentice at Nami Sushi', found: 'on a break at the back door of Nami Sushi, in the side alley', seen: 'short black hair, a white kitchen shirt, dark trousers' },
  { name: 'Akira Kisaragi', keys: ['Akira Kisaragi', 'Akira'], age: 'mid twenties', role: 'the young keeper of Tsukimi Shrine', found: 'sweeping the court of Tsukimi Shrine', seen: 'black hair tied back in a tail, a white top, red trousers', was: 'Aya Kisaragi' },
  { name: 'Noel Ibarra', keys: ['Noel Ibarra', 'Noel'], age: 'late twenties', role: 'street musician', found: 'on a bench in Hidamari Park after dark, with his guitar', seen: 'long brown hair, a beard, brown skin, a wine-red shirt, blue-grey trousers' },
  { name: 'Benji Oda', keys: ['Benji Oda', 'Benji'], age: 'fifties', role: 'keeper of the oden stall that sets up at night', found: 'behind his oden stall on the corner by Kaze Mansion, only after dark', seen: 'a big man, short black hair, a beard, a dark-blue shirt, dark trousers' },
];

type Place = { name: string; keys: string[]; text: string };
const PLACES: Place[] = [
  { name: "The protagonist's home", keys: ['her home', 'his home', 'her house', 'his house', 'home'], text: 'A small two-storey house halfway down Lantern Street, with a low wall and a gate, where {hero} lives. Inside: a step at the door for shoes, a small kitchen, a low table with cushions, a sofa and a TV, and behind a half-height screen a bed, a desk with a computer and a shelf of books.' },
  { name: 'Mimasu Mart', keys: ['Mimasu Mart', 'the convenience store', 'konbini'], text: 'A 24-hour convenience store on the east side of Lantern Street, with green, white and orange stripes over its windows. Bright white light, rows of shelves, glass fridges along the back wall, a magazine rack at the front window, a hot-food case by the till, a food machine and a cash machine. Riku Okabe and Daichi Mori work the night shift.' },
  { name: 'Blue Hour Bar', keys: ['Blue Hour Bar', 'Blue Hour', 'the bar'], text: 'A small izakaya-style bar on the west side of Lantern Street: wooden front, a curtain over the door, red paper lanterns. Inside, a long dark counter with back-lit bottles, six stools, two small tables in the back, dim warm light. Marcus Vance owns it; Hugo Tanabe is always on the last stool.' },
  { name: 'Awa Coin Laundry', keys: ['Awa Coin Laundry', 'the laundry', 'coin laundry', 'laundromat'], text: 'A coin laundry on the west side of Lantern Street, open all night: a row of washers, stacked dryers, a folding table, a blue bench, a drinks machine, harsh white light and the smell of soap. Neighbours end up talking here while they wait. Tomas Abe is here most nights.' },
  { name: 'Kumo Ramen', keys: ['Kumo Ramen', 'the ramen shop'], text: 'A narrow ramen shop at the north end of the street: a counter with six red stools, a ticket machine by the door, steam and the smell of broth. Goro Kumo cooks an arm\'s length from his customers.' },
  { name: 'Pixel Den', keys: ['Pixel Den', 'the arcade'], text: 'A dark, loud game arcade on the east side of the street: rows of glowing cabinets back to back, two crane games, a rhythm game with a big screen, a prize counter. Mikio Hoshino runs it at night.' },
  { name: 'Niji Karaoke', keys: ['Niji Karaoke', 'the karaoke'], text: 'A five-floor karaoke house on the west side of the street. The lobby has a front desk, a sofa, a self-service drink bar and a corridor of five padded, numbered doors. Leo Navarro works the desk.' },
  { name: 'Tsuru-no-Yu', keys: ['Tsuru-no-Yu', 'the bathhouse', 'the sento', 'public bath'], text: 'An old public bathhouse on the cross street at the north end, with a tall chimney and a curtain over the door. Inside: a changing space with baskets and lockers, a cooler of small glass bottles of milk, washing places along the walls and one big, very hot tiled bath under a wall painting of a snow-capped mountain. Fumio Arai keeps the desk.' },
  { name: 'Hinode Clinic', keys: ['Hinode Clinic', 'the clinic'], text: 'A small neighbourhood clinic on the cross street at the north end that keeps late hours: a reception counter, a row of green chairs, and behind a half wall the doctor\'s room with an examination couch. Dr. Seiji Mizuno is its only doctor.' },
  { name: 'Lantern Street police box', keys: ['police box', 'koban', 'the police'], text: 'A small police box (koban) next to the station, with a red lamp over the door: one desk, a telephone, lockers, a big lit map of the district on the wall. Officer Daigo Hara has the night duty.' },
  { name: 'Hoshikawa Station', keys: ['Hoshikawa Station', 'the station', 'last train', 'ticket gates'], text: 'The railway station at the north end of Lantern Street, the way in and out of the neighbourhood: a row of ticket gates, an amber departure board, a map of the lines, stairs up to the platforms. The last trains leave around midnight. In front of it is a crossing with traffic lights and, on the cross street, a bus stop. Isao Kato is the attendant on the late shift.' },
  { name: 'Tsukimi Shrine', keys: ['Tsukimi Shrine', 'the shrine'], text: 'A small old shrine at the south end of the street, behind a red gate: a gravel court with a stone water basin, stone steps up to a terrace among pine and cherry trees, a wooden hall with an offering box and a bell, a rack of paper fortunes and wooden wish tablets. People on the street say that what is prayed for here gets heard, one way or another. Akira Kisaragi keeps it.' },
  { name: 'Hidamari Park', keys: ['Hidamari Park', 'the park', 'the swings'], text: 'A pocket park of sand between the buildings at the south end of the street: two swings, a slide, a climbing frame, a sandpit, benches, one lamp and a lone drinks machine. Empty at night except for Noel Ibarra and his guitar.' },
  { name: 'The alley behind Nami Sushi', keys: ['alley', 'Nami Sushi', 'back door'], text: 'A side alley off the east side of Lantern Street, behind the Nami Sushi restaurant: bins, crates of empty bottles, gas cylinders, a humming fan, a bare bulb over the kitchen\'s back door, a wire fence at the end. A grey stray cat with a torn ear owns it. Kazu Ibe takes his breaks here.' },
  { name: 'The roof of Kaze Mansion', keys: ['Kaze Mansion', 'the roof', 'rooftop'], text: 'Kaze Mansion is a seven-floor apartment block at the south end of the east side. A service door round its corner leads up to the flat roof: a water tank, laundry on lines, a bench, potted plants, a railing, and the whole of Lantern Street laid out below.' },
  { name: "Benji's oden stall", keys: ['oden stall', 'oden', "Benji's"], text: 'A wooden cart under a red roof that sets up on the corner by Kaze Mansion only after dark: a steaming pan of oden, three stools, a red lantern. Strangers end up talking here. Benji Oda runs it.' },
];
const OLD_HOME = /^Selka's home$/i; // (the home's entry of the first test Lorebook)

const WORLD_NAME = 'Lantern Street';
const WORLD_TEXT =
  'Lantern Street is one narrow shopping street in a Japanese city, a few minutes\' walk from end to end, and the whole story happens on it and ' +
  'around it. It is modern day. Neon signs, vending machines, wet asphalt after rain, the last trains around midnight. Everyone on the street knows ' +
  'everyone else, and rumours travel from the bar to the bathhouse to the convenience store within a day. Hoshikawa Station and the police box are ' +
  'at the north end, Tsukimi Shrine and Hidamari Park at the south end.';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
let busy = false;
let stopAsked = false;
let statusText = 'Ready. Write the premise, then press ✨ Build.';
let listText = '';

async function getText(key: string): Promise<string> {
  const v = await api.v1.storage.get(key);
  return typeof v === 'string' ? v.trim() : '';
}
const squash = (t: string) => String(t || '').replace(/\s+/g, ' ').trim();
const same = (a: string, b: string) => squash(a).toLowerCase() === squash(b).toLowerCase();
const bare = (n: string) => n.replace(/^(Dr\.|Officer)\s+/i, '');
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function setStatus(text: string): Promise<void> {
  statusText = text;
  try { await api.v1.ui.updateParts([{ id: 'ls-status', text } as any]); } catch (_) { /* panel closed */ }
}
async function allowedOutput(): Promise<number | null> {
  try {
    const v = await (api.v1 as any).script.getAllowedOutput();
    return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.floor(v)) : null;
  } catch (_) { return null; }
}

async function heroName(): Promise<string> { return (await getText(K.hero)) || 'Selka'; }

async function categoryId(name: string): Promise<string> {
  const cats: any[] = (await api.v1.lorebook.categories()) || [];
  const found = cats.find((c: any) => same(c.name || '', name));
  if (found) return found.id;
  const id = api.v1.uuid();
  const made: any = await api.v1.lorebook.createCategory({ id, name, enabled: true } as any);
  return typeof made === 'string' ? made : (made && made.id) || id;
}

// The entry of a subject: by its name, or by the name it had before (then it is renamed in place).
function findEntry(entries: any[], name: string, was?: string | RegExp): any {
  const by = (n: string) => entries.find((e: any) => same(e.displayName || '', n) || same(bare(e.displayName || ''), bare(n)));
  let e = by(name);
  if (!e && typeof was === 'string') e = by(was);
  if (!e && was instanceof RegExp) e = entries.find((x: any) => was.test(squash(x.displayName || '')));
  return e || null;
}
async function upsert(entries: any[], name: string, keys: string[], text: string, category: string, force: boolean, was?: string | RegExp): Promise<'made' | 'changed' | 'same'> {
  const e = findEntry(entries, name, was);
  if (!e) {
    const id = api.v1.uuid();
    await api.v1.lorebook.createEntry({ id, displayName: name, text, keys, category, enabled: true, forceActivation: force } as any);
    entries.push({ id, displayName: name, text, keys, category });
    return 'made';
  }
  const renamed = !same(e.displayName || '', name);
  if (!renamed && String(e.text || '') === text) return 'same';
  const patch: any = { text };
  if (renamed) { patch.displayName = name; patch.keys = keys; }
  await api.v1.lorebook.updateEntry(e.id, patch);
  e.text = text; e.displayName = name;
  return 'changed';
}

const lineOf = (text: string, label: string): string => {
  const m = String(text || '').match(new RegExp('^\\s*' + label + '\\s*:\\s*(.+)$', 'im'));
  return m ? m[1].trim() : '';
};
// Lines of an entry that are not this script's own (your notes, the Story Illustrator's "Outfit note:" / "Image tags:" lines) are kept.
// fresh: the Look was just rewritten, so the lines made from the old look (tags, outfit) are dropped.
const OWN_LINE = /^\s*(Character|Role|Usually found|Personality|Physical appearance)\s*:/i;
const LOOK_LINE = /^\s*(Image tags|Appearance|Outfit note|Outfit)\s*:/i;
function extraLines(text: string, fresh: boolean): string[] {
  return String(text || '').split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim() && !OWN_LINE.test(l) && !(fresh && LOOK_LINE.test(l)));
}
function personText(p: Person, personality: string, look: string, extra: string[] = []): string {
  return ['Character: ' + p.name, 'Role: ' + p.role, 'Usually found: ' + p.found,
    personality ? 'Personality: ' + personality : '', look ? 'Physical appearance: ' + look : ''].concat(extra).filter(Boolean).join('\n');
}
function heroText(name: string, about: string, personality: string, look: string, extra: string[] = []): string {
  return ['Character: ' + name, 'Role: the protagonist of the story' + (about ? '; ' + squash(about).replace(/[.\s]+$/, '') : ''),
    'Usually found: on Lantern Street; lives in the small house halfway down it',
    personality ? 'Personality: ' + personality : '', look ? 'Physical appearance: ' + look : ''].concat(extra).filter(Boolean).join('\n');
}
function worldText(hero: string, about: string, mood: string): string {
  return 'World: ' + WORLD_NAME + '\n' + WORLD_TEXT +
    '\nProtagonist: ' + hero + (about ? ' – ' + squash(about) : '') +
    (mood ? '\nPremise and mood of this story: ' + squash(mood) : '');
}

// ---------------------------------------------------------------------------
// ✨ The AI writes Personality and Look, a few people at a time
// ---------------------------------------------------------------------------
type Written = { personality: string; look: string };
function parseAnswer(answer: string, names: string[]): Record<string, Written> {
  const out: Record<string, Written> = {};
  const clean = String(answer || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '');
  for (const block of clean.split(/^\s*#{2,4}\s*/m)) {
    const head = squash(block.split('\n')[0] || '').replace(/^\d+[.)]\s*/, '').replace(/[*:]+$/g, '').trim();
    if (!head) continue;
    const name = names.find((n) => same(n, head) || same(bare(n), bare(head)) || bare(head).toLowerCase().startsWith(bare(n).toLowerCase()));
    if (!name) continue;
    const personality = squash(lineOf(block, 'Personality')).replace(/^\*+|\*+$/g, '');
    const look = squash(lineOf(block, '(?:Look|Physical appearance|Appearance)')).replace(/^\*+|\*+$/g, '');
    if (personality && look) out[name] = { personality, look };
  }
  return out;
}

async function askAi(hero: string, about: string, mood: string, group: Person[], withHero: boolean): Promise<Record<string, Written>> {
  const people = group.map((p, i) => (i + 1) + '. ' + p.name + ' – a man, ' + p.age + '; ' + p.role + '; usually ' + p.found + '. Seen in the game with: ' + p.seen + '.');
  const user = [
    'SETTING: ' + WORLD_TEXT,
    'PROTAGONIST: ' + hero + (about ? ' – ' + squash(about) : ' (nothing else is known yet)'),
    'PREMISE AND MOOD (set by the author – everything you write must fit it): ' + (mood ? squash(mood) : 'a slice-of-life story on the street; no premise given'),
    (withHero ? 'First write the protagonist, then these people' : 'Write these people') + ' of the street. Their names, jobs and places are fixed:\n' + people.join('\n'),
    'For every one answer exactly in this form, nothing else:\n### <full name>\nPersonality: <1 or 2 sentences, at most 35 words: temperament, how he talks, and how he stands toward ' + hero +
      ' given the premise>\nLook: <1 or 2 sentences, at most 30 words: age, build, face, hair, eyes and usual clothes – it must agree with how he is seen in the game>',
    withHero ? 'For the protagonist (### ' + hero + ') the Personality is their own temperament, and the Look follows what the author said about them; invent only what is missing.' : '',
    'Make them clearly different from one another. Plain facts, present tense, no lists, no comments.',
  ].filter(Boolean).join('\n\n');
  const left = await allowedOutput();
  const want = (group.length + (withHero ? 1 : 0)) * 120 + 40;
  if (left !== null && left < Math.min(want, 300)) throw new Error('wait');
  const response: any = await api.v1.generate(
    [
      { role: 'system' as const, content: 'You write short character notes for the Lorebook of an interactive story. You answer exactly in the form you are asked for.' },
      { role: 'user' as const, content: user + '\n/nothink' },
    ] as any,
    { model: MODEL, temperature: 0.85, max_tokens: want } as any,
    undefined,
    'background'
  );
  const text = String((response && response.choices && response.choices[0] && response.choices[0].text) || '');
  return parseAnswer(text, group.map((p) => p.name).concat(withHero ? [hero] : []));
}

// Waits until the script's AI allowance (2048 tokens per 4 minutes) has room again.
async function waitForTokens(need: number, done: number, total: number): Promise<boolean> {
  for (let i = 0; i < 40; i++) {
    const left = await allowedOutput();
    if (left === null || left >= need) return true;
    if (stopAsked) return false;
    await setStatus('⏳ ' + done + ' of ' + total + ' written. Waiting for the AI tokens to come back (' + left + ' of ' + TOKEN_LIMIT + ' left) – this takes up to 4 minutes…');
    await sleep(10000);
  }
  return false;
}

// mode: "missing" – only people without a Personality yet; "all" – everyone anew; "one" – the person named in the box
async function build(mode: 'missing' | 'all' | 'one'): Promise<void> {
  if (busy) { stopAsked = true; await setStatus('⏹ Stopping after the people being written now…'); return; }
  const granted = await api.v1.permissions.request('lorebookEdit', 'Lantern Street Builder needs permission to write this story\'s Lorebook.');
  if (!granted) { await setStatus('Permission denied – nothing was written.'); return; }
  busy = true; stopAsked = false;
  try {
    const hero = await heroName(), about = await getText(K.heroAbout), mood = await getText(K.mood);
    const entries: any[] = ((await api.v1.lorebook.entries()) || []).map((e: any) => ({ ...e }));
    const catWorld = await categoryId('World'), catPeople = await categoryId('Characters'), catPlaces = await categoryId('Locations');
    await setStatus('🏮 Writing the street and its places…');
    await upsert(entries, WORLD_NAME, [WORLD_NAME], worldText(hero, about, mood), catWorld, true);
    for (const pl of PLACES) {
      const text = 'Location: ' + pl.name + '\n' + pl.text.replace(/\{hero\}/g, hero);
      const have = findEntry(entries, pl.name, pl.name === PLACES[0].name ? OLD_HOME : undefined);
      // (a place you edited yourself is left alone – unless it still names someone who is not on the street any more)
      const stale = have && (PEOPLE.some((p) => p.was && String(have.text || '').includes(bare(p.was))) || !same(have.displayName || '', pl.name));
      if (!have || stale) await upsert(entries, pl.name, pl.keys.concat(pl.name === PLACES[0].name ? [hero + "'s home", hero + "'s house"] : []), text, catPlaces, false, pl.name === PLACES[0].name ? OLD_HOME : undefined);
    }
    // the people: their fixed lines are always put right; Personality and Look are kept unless they are to be rewritten
    let todo: Person[] = [];
    const one = mode === 'one' ? await getText(K.one) : '';
    let heroTodo = false;
    if (mode === 'one') {
      if (!one) { await setStatus('Write a name in the box first (for example Riku, or ' + hero + ').'); return; }
      const hit = PEOPLE.find((p) => same(p.name, one) || same(bare(p.name), one) || p.keys.some((k) => same(k, one)));
      if (hit) todo = [hit]; else if (same(one, hero)) heroTodo = true;
      else { await setStatus('"' + one + '" is not one of the people of the street. Their names are in the list below.'); return; }
    }
    for (const p of PEOPLE) {
      const have = findEntry(entries, p.name, p.was);
      const renamed = !!have && !same(bare(have.displayName || ''), bare(p.name));
      const personality = have && !renamed ? lineOf(have.text, 'Personality') : '', look = have && !renamed ? lineOf(have.text, 'Physical appearance') : '';
      await upsert(entries, p.name, p.keys, personText(p, personality, look, have && !renamed ? extraLines(have.text, false) : []), catPeople, false, p.was);
      if (mode === 'all' || (mode === 'missing' && (!personality || !look))) todo.push(p);
    }
    const heroHave = findEntry(entries, hero);
    const hp = heroHave ? lineOf(heroHave.text, 'Personality') : '', hl = heroHave ? lineOf(heroHave.text, 'Physical appearance') : '';
    await upsert(entries, hero, [hero], heroText(hero, about, hp, hl, heroHave ? extraLines(heroHave.text, false) : []), catPeople, false);
    if (mode === 'all' || (mode === 'missing' && (!hp || !hl))) heroTodo = true;

    const total = todo.length + (heroTodo ? 1 : 0);
    let done = 0; const failed: string[] = [];
    if (!total) { await setStatus('✅ The Lorebook is complete: the street, ' + PLACES.length + ' places, ' + hero + ' and ' + PEOPLE.length + ' people. Use 🔁 to rewrite everyone for a new premise.'); return; }
    const groups: Person[][] = [];
    for (let i = 0; i < todo.length; i += 4) groups.push(todo.slice(i, i + 4));
    if (!groups.length) groups.push([]);
    for (let g = 0; g < groups.length; g++) {
      if (stopAsked) break;
      const group = groups[g], withHero = heroTodo && g === 0;
      const names = group.map((p) => bare(p.name)).concat(withHero ? [hero] : []);
      let got: Record<string, Written> = {};
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!(await waitForTokens((names.length) * 120 + 40, done, total))) break;
        await setStatus('✨ Writing ' + names.join(', ') + '… (' + done + ' of ' + total + ' done)');
        try { got = { ...got, ...(await askAi(hero, about, mood, group.filter((p) => !got[p.name]), withHero && !got[hero])) }; }
        catch (err: any) { if (String(err && err.message) !== 'wait') { api.v1.error('Lantern Street Builder AI error:', err); await setStatus('The AI call failed: ' + (err && err.message || err)); } }
        if (group.every((p) => got[p.name]) && (!withHero || got[hero])) break;
      }
      for (const p of group) {
        const w = got[p.name];
        if (!w) { failed.push(bare(p.name)); continue; }
        const now = findEntry(entries, p.name);
        await upsert(entries, p.name, p.keys, personText(p, w.personality, w.look, now ? extraLines(now.text, true) : []), catPeople, false, p.was); done++;
      }
      if (withHero) { const w = got[hero]; if (w) { const now = findEntry(entries, hero); await upsert(entries, hero, [hero], heroText(hero, about, w.personality, w.look, now ? extraLines(now.text, true) : []), catPeople, false); done++; } else failed.push(hero); }
      await showList(entries);
    }
    await setStatus((stopAsked ? '⏹ Stopped. ' : failed.length ? '⚠️ ' : '✅ ') + done + ' of ' + total + ' written' +
      (failed.length ? '; not written: ' + failed.join(', ') + ' – press ✨ Build again to fill them in.' : '.') +
      ' You can edit any entry in the Lorebook; ✨ Build never overwrites a Personality or Look that is there.');
  } catch (err: any) {
    api.v1.error('Lantern Street Builder error:', err);
    await setStatus('Something went wrong: ' + (err && err.message || err));
  } finally {
    busy = false; stopAsked = false;
    try { await showList(); } catch (_) { /* optional */ }
  }
}

// ---------------------------------------------------------------------------
// ✨ AI help for the three boxes of the panel. What is already in a box is taken as your idea and written out;
// an empty box is invented to fit the other two.
// ---------------------------------------------------------------------------
type Box = 'hero' | 'heroAbout' | 'mood';
let boxBusy = false;
async function aiBox(box: Box): Promise<void> {
  if (boxBusy || busy) { await setStatus('The AI is busy – wait for it to finish.'); return; }
  boxBusy = true;
  try {
    const hero = await getText(K.hero), about = await getText(K.heroAbout), mood = await getText(K.mood);
    const mine = box === 'hero' ? hero : box === 'heroAbout' ? about : mood;
    const what: Record<Box, { name: string; ask: string; tokens: number }> = {
      hero: { name: 'the protagonist\'s name', tokens: 30,
        ask: 'Give ONE fitting, memorable first name for the protagonist. It must not be the name of anyone of the street. Answer with the name only.' },
      heroAbout: { name: 'who the protagonist is', tokens: 130,
        ask: 'Write who the protagonist is and how they look, in 2 sentences, at most 45 words: first what they do on the street (their job or reason to be here, which may be at one of the places of the street), ' +
          'then age, build, hair, eyes and usual clothes. Do not start with the name. Answer with the text only.' },
      mood: { name: 'the premise', tokens: 170,
        ask: 'Write the premise and mood of the story in 2 or 3 sentences, at most 60 words: the situation the protagonist starts in, what kind of story it is (its genre and tone), ' +
          'and how the people of the street stand toward the protagonist. Answer with the text only.' },
    };
    const left = await allowedOutput();
    if (left !== null && left < what[box].tokens) { await setStatus('⏳ Out of AI tokens for now (' + left + ' of ' + TOKEN_LIMIT + ' left). They come back about 4 minutes after they were used.'); return; }
    await setStatus('✨ Writing ' + what[box].name + '…');
    const user = [
      'SETTING: ' + WORLD_TEXT,
      'PLACES OF THE STREET: ' + PLACES.slice(1).map((p) => p.name).join(', ') + '.',
      'PEOPLE OF THE STREET (all men; their names are taken): ' + PEOPLE.map((p) => bare(p.name) + ' (' + p.role + ')').join('; ') + '.',
      box !== 'hero' && hero ? 'PROTAGONIST\'S NAME: ' + hero : '',
      box !== 'heroAbout' && about ? 'WHO THE PROTAGONIST IS: ' + squash(about) : '',
      box !== 'mood' && mood ? 'PREMISE AND MOOD OF THE STORY: ' + squash(mood) : '',
      mine ? 'THE AUTHOR\'S OWN IDEA FOR THIS (keep what it says, write it out and complete it): ' + squash(mine) : '',
      what[box].ask,
    ].filter(Boolean).join('\n\n');
    const response: any = await api.v1.generate(
      [
        { role: 'system' as const, content: 'You help an author set up an interactive story. You answer with the asked text only: no title, no quotes, no comments.' },
        { role: 'user' as const, content: user + '\n/nothink' },
      ] as any,
      { model: MODEL, temperature: 0.9, max_tokens: what[box].tokens } as any,
      undefined,
      'background'
    );
    let out = String((response && response.choices && response.choices[0] && response.choices[0].text) || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '');
    out = squash(out).replace(/^["'“”*]+|["'“”*]+$/g, '').trim();
    if (box === 'hero') out = ((out.replace(/^(name|answer)\s*:\s*/i, '').match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]*/) || [''])[0]);
    if (!out || (box === 'hero' && (out.length > 24 || PEOPLE.some((p) => p.keys.some((k) => same(k, out)))))) { await setStatus('The AI gave nothing usable – press the button again.'); return; }
    await api.v1.storage.set(K[box], out);
    statusText = '✨ Wrote ' + what[box].name + '. Change anything you like; the button writes another one.';
    await renderPanel();
  } catch (err: any) {
    api.v1.error('Lantern Street Builder AI error:', err);
    await setStatus('The AI call failed: ' + (err && err.message || err));
  } finally { boxBusy = false; }
}

// 📋 Who is written already
async function showList(known?: any[]): Promise<void> {
  let entries: any[] = known || [];
  if (!known) { try { entries = (await api.v1.lorebook.entries()) || []; } catch (_) { entries = []; } }
  const hero = await heroName();
  const mark = (name: string, was?: string) => { const e = findEntry(entries, name, was); return !e ? '–' : (lineOf(e.text, 'Personality') && lineOf(e.text, 'Physical appearance')) && same(bare(e.displayName || ''), bare(name)) ? '✓' : '…'; };
  listText = '✓ written · … entry without Personality/Look · – not in the Lorebook yet\n' +
    [mark(hero) + ' ' + hero + ' (protagonist)'].concat(PEOPLE.map((p) => mark(p.name, p.was) + ' ' + bare(p.name) + ' – ' + p.role)).join('\n');
  try { await api.v1.ui.updateParts([{ id: 'ls-list', text: listText } as any]); } catch (_) { /* panel closed */ }
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------
const label = (t: string) => ({ type: 'text', text: t, noTemplate: true, style: { fontSize: '13px', marginTop: '8px' } } as any);
const small = (t: string) => ({ type: 'text', text: t, noTemplate: true, style: { fontSize: '12px', opacity: '0.75', marginBottom: '6px' } } as any);
const aiButton = (box: Box, text: string) => ({ type: 'button', text, callback: () => { aiBox(box); }, style: { alignSelf: 'flex-end', marginTop: '4px', fontSize: '12px' } } as any);
async function renderPanel(): Promise<void> {
  const content: any[] = [
    { type: 'text', text: '🏮 **Lantern Street Builder** ' + SCRIPT_VERSION, markdown: true, noTemplate: true },
    small('Builds this story\'s Lorebook for the Living Map 3D game window: the street, its places, the protagonist and the ' + PEOPLE.length +
      ' people who work there. Who they are and where they work is fixed by the game; the AI writes each one\'s Personality and Look to fit your premise.'),
    label('Protagonist\'s name'),
    { type: 'textInput', storageKey: K.hero, placeholder: 'Selka', style: { width: '100%' } },
    aiButton('hero', '✨ Suggest a name'),
    label('Who the protagonist is, and how they look'),
    { type: 'multilineTextInput', storageKey: K.heroAbout, placeholder: 'e.g. the new night clerk of the convenience store; a young cat-woman with long blue hair, slim, in a cream dress', style: { width: '100%', minHeight: '60px' } },
    aiButton('heroAbout', '✨ Write the protagonist with AI'),
    label('Premise and mood of the story'),
    { type: 'multilineTextInput', storageKey: K.mood, placeholder: 'e.g. She has just been hired at Mimasu Mart and knows nobody. Cozy slice of life with a slow romance; the men of the street are curious about the newcomer.', style: { width: '100%', minHeight: '90px' } },
    aiButton('mood', '✨ Write the premise with AI'),
    small('The ✨ buttons take what is already in a box as your idea and write it out; an empty box is invented to fit the other two.'),
    { type: 'button', text: '✨ Build (fills in what is missing)', callback: () => { build('missing'); }, style: { marginTop: '8px' } },
    { type: 'button', text: '🔁 Rewrite everyone for this premise', callback: () => { build('all'); } },
    small('While it is working, either button stops it. Everyone takes about 2,000 AI tokens – the script\'s whole allowance for 4 minutes – so it may pause and go on by itself.'),
    { type: 'text', id: 'ls-status', text: statusText, noTemplate: true, style: { marginTop: '6px', marginBottom: '6px' } },
    label('Rewrite one person'),
    { type: 'textInput', storageKey: K.one, placeholder: 'a name, e.g. Riku', style: { width: '100%' } },
    { type: 'button', text: '✨ Rewrite this person', callback: () => { build('one'); } },
    { type: 'text', id: 'ls-list', text: listText || '…', noTemplate: true, style: { fontSize: '12px', whiteSpace: 'pre-wrap', marginTop: '10px' } },
  ];
  await api.v1.ui.register([
    { type: 'scriptPanel', id: PANEL_ID, name: 'Lantern Street', iconId: 'file-text', content: [{ type: 'container', content, style: { padding: '8px', width: '100%' } }] } as any,
  ]);
}

(async () => {
  try {
    await renderPanel();
    await showList();
    api.v1.log('Lantern Street Builder ' + SCRIPT_VERSION + ' ready.');
  } catch (err) {
    api.v1.error('Lantern Street Builder could not start:', err);
  }
})();
