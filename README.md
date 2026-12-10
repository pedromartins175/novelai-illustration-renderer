# NovelAI Illustration Renderer

Illustrates NovelAI stories and turns them into a visual novel. Two parts:

| File | What it is | Install |
|---|---|---|
| `novelai-illustration-renderer.user.js` | Violentmonkey script: generates the pictures, full screen, visual-novel views (scene and layered), character cards | Open the [install link](https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/novelai-illustration-renderer.user.js) with Violentmonkey installed – it then updates itself |
| `Story Illustrator.naiscript` | NovelAI user script: reads the story, detects location and characters, builds prompts, settings | NovelAI → User Scripts (Alt+X) → Import |
| `Story Illustrator script.txt` | The same NovelAI script as plain text | NovelAI → User Scripts → New script → paste |
| `story-illustrator.novelai-script.ts` | Source of the NovelAI script | – |
| `Lorebook Builder.naiscript` | Separate NovelAI user script: creates Lorebook entries (World, Character, Location) and keeps them up to date with the story | NovelAI → User Scripts (Alt+X) → Import |

Both scripts are needed; the NovelAI script's 🎨 Illustration panel must stay open while using the full-screen views.

## Updates

- **Renderer:** updates itself from this repository. Violentmonkey checks about once a day; to get a change right away open the Violentmonkey dashboard and click *Check for updates* (↻).
- **NovelAI script:** NovelAI can't update user scripts by themselves – when it changes, import the new `Story Illustrator.naiscript` (or paste `Story Illustrator script.txt`) again. Build the files with `python3 build-script.py`.

## Desktop app (Windows)

`desktop/` is a small app that opens the real NovelAI page in its own window with the picture tools built in – no browser or Violentmonkey needed.

- **Download:** [Releases](https://github.com/pedromartins175/novelai-illustration-renderer/releases) → the newest *Story Illustrator desktop* → `Story-Illustrator-Setup-….exe` (installer) or `Story-Illustrator-Portable-….exe`.
- **First start:** log in to NovelAI in the app. The NovelAI user script is still needed: menu **Story Illustrator → Save the NovelAI script (.naiscript) to import…**, then NovelAI → User Scripts → Import.
- **Updates:** the picture tools update themselves from this repository (menu *Story Illustrator → Check for picture tools updates*). The app itself only changes with a new release.
- **Data** (settings, scenes, accounts, pictures) is kept by the app, separately from your browser.

For personal use. Not made by or affiliated with NovelAI.
