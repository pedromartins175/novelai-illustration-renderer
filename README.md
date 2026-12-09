# NovelAI Illustration Renderer

Illustrates NovelAI stories and turns them into a visual novel. Two parts:

| File | What it is | Install |
|---|---|---|
| `novelai-illustration-renderer.user.js` | Violentmonkey script: generates the pictures, full screen, visual-novel views (scene and layered), character cards | Violentmonkey → Dashboard → + → Install from file |
| `Story Illustrator.naiscript` | NovelAI user script: reads the story, detects location and characters, builds prompts, settings | NovelAI → User Scripts (Alt+X) → Import |
| `Story Illustrator script.txt` | The same NovelAI script as plain text | NovelAI → User Scripts → New script → paste |
| `story-illustrator.novelai-script.ts` | Source of the NovelAI script | – |

Both scripts are needed; the NovelAI script's 🎨 Illustration panel must stay open while using the full-screen views.
