# NovelAI Illustration Renderer

Illustrates NovelAI stories, turns them into a visual novel, and – with the add-ons – a living world with a map, fights and a business. Each feature is its own script, so you install only what you want.

### Violentmonkey (in the browser – they update themselves)

| Script | What it does | Needs |
|---|---|---|
| [NovelAI Illustration Renderer](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/novelai-illustration-renderer.user.js) | 🎨 Makes the pictures; scene viewer, visual novel, full screen, window, 📚 scenes, Your turn box with 🎤 voice | – |
| [NovelAI Living Map](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-living-map.user.js) | 🗺 The map of the story: places, people, travel; 🧱 depth (buildings are solid, you walk behind them and round them); 🛡 a party of Lorebook characters you ask to follow you; your character (stats, level, inventory, equipment); quests; 📯 news (as the story goes on the AI makes a place turn dangerous and gives a quest on it); ☠ dungeons (places the AI reads as hostile ground: their own map, creatures, hostile people, a boss; needs Battle); the saved game | Renderer |
| [NovelAI Battle](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-battle.user.js) | ⚔️ Turn-based fights with classes, skills and spells – enemies with a style, a weak spot and lines of their own, 🔍 Study, ⚡ momentum and class finishers, the place and items as tactics; 💔 morale, 🗣 talk and surrender with five endings that are remembered, goals from the story, boss phases and ultimates; creatures on the map; the class and gear screens (your party fights along and takes orders; a stage with animated blows; chains, reactions and guard breaks; twists from the AI in the middle of a fight) | Renderer + Living Map |
| [NovelAI Business](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-business.user.js) | 🏯 Run a business (dojo, shop, convenience store, tavern…): members, moods, staff, facilities, events, promotions; ⭐ ten reputation levels with goals, unlocks and a painting of the place for each; ⬆ facilities in three tiers, 🏬 branches around town run by your senior regulars, 🎓 a specialty (quality, community or prestige), a bookkeeper, a master and a guard on the staff; 🔥 crises with a comeback, 🥊 a rival with showdowns, 📅 the day's focus; 🗺 events played on the map (visitors to show around, trouble, errands) | Renderer + Living Map |
| [NovelAI Living Map 3D](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-living-3d.user.js) | 🧊 Walk the town in 3D: a third-person camera, streets and buildings built from the same map (names on the signs, people as small figures in their own colours), the hour and the weather of the story – night, neon, rain and wet streets that mirror the lights – a minimap; 🧍 your own 3D characters (.vrm files, as VRoid Studio makes them) for yourself and for anyone in the story, kept in the browser; 🗺 2D switches back at any time. Draws with three.js and three-vrm (one file, `lib/nai-three.js`, both MIT); nothing is generated, so it costs no Anlas | Renderer + Living Map 1.8 |
| [NovelAI Living Map – Godot bridge](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-godot-bridge.user.js) | 🎮 Shows the town in the **Living Map 3D game window** – a program of its own made with Godot (`godot/`, download under [Releases](https://github.com/pedromartins175/novelai-illustration-renderer/releases)): real lights and shadows, sharp walls and streets. From 0.3 it has a town of its own (Lantern Street: your home, a convenience store, a bar, a coin laundry and more, with their people; from 0.4 ten of the places have rooms you walk into, and there is a station, a shrine, a park, an alley, a roof and a night stall; from 0.5 the people can be your own VRM models, read from a folder on your computer); what you do there (E at a person or a door, or a line you type) becomes a turn of your story, and the story's new text is shown there. Started with `-- --map-town` it shows the town of the map instead, as before. It listens on this computer only | Renderer + Living Map 1.8.1 + the game window |

Open a link with Violentmonkey installed and press *Install*. The add-ons keep their data in the renderer's storage, so maps, inventory and businesses saved before the split are still there.

### NovelAI scripts (NovelAI → User Scripts, Alt+X → Import)

| Script | What it does | Needs |
|---|---|---|
| `Story Illustrator.naiscript` | Reads the story, detects place and characters, plans the picture, settings; the bridge to the Violentmonkey scripts | – |
| `Living World.naiscript` | The AI side of the map, the fights and the business, and (from 1.11) of the bonds with the people of the 3D game window; keeps the saved game in the story | Story Illustrator |
| `Story Tools.naiscript` | 📜 Running summary kept in Memory, 📖 New chapter | (works best with the Story Illustrator) |
| `Lorebook Builder.naiscript` | Creates Lorebook entries (World, Character, Location) and keeps them up to date; 🌍 Setting Maker: interviews you about an idea and makes a whole setting | – |

Each NovelAI script has its own AI allowance. The `… script.txt` files are the same scripts as text (User Scripts → New script → paste). Sources: `*.novelai-script.ts`. The Story Illustrator's 🎨 Illustration panel must stay open while using the full-screen views and the map. The first time each story is opened, Living World and Story Tools take over what the Story Illustrator kept for them before the split (saved game, business, summary).

## Updates

- **Violentmonkey scripts:** update themselves from this repository. Violentmonkey checks about once a day; to get a change right away open the Violentmonkey dashboard and click *Check for updates* (↻).
- **NovelAI scripts:** NovelAI can't update user scripts by themselves – when one changes, import its new `.naiscript` again. Build them with `python3 build-script.py`.

## Desktop app (Windows)

`desktop/` is a small app that opens the real NovelAI page in its own window with the picture tools built in – no browser or Violentmonkey needed.

- **Download:** [Releases](https://github.com/pedromartins175/novelai-illustration-renderer/releases) → the newest *Story Illustrator desktop* → `Story-Illustrator-Setup-….exe` (installer) or `Story-Illustrator-Portable-….exe`.
- **First start:** log in to NovelAI in the app. The NovelAI user script is still needed: menu **Story Illustrator → Save the NovelAI script (.naiscript) to import…**, then NovelAI → User Scripts → Import.
- **Updates:** the picture tools update themselves from this repository (menu *Story Illustrator → Check for picture tools updates*). The app itself only changes with a new release.
- **Data** (settings, scenes, accounts, pictures) is kept by the app, separately from your browser.

For personal use. Not made by or affiliated with NovelAI.
