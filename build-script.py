#!/usr/bin/env python3
"""Builds the NovelAI script files from story-illustrator.novelai-script.ts:

  Story Illustrator.naiscript   - loader + the script (import once in NovelAI)
  Story Illustrator script.txt  - the same as plain text (paste)
  story-illustrator.bundle.js   - the script as JavaScript; the renderer delivers it to the loader (self-update)

Needs node and typescript (TS_PATH env, or the default below).
"""
import os
import re
import subprocess
import time

here = os.path.dirname(os.path.abspath(__file__))
ts_file = os.path.join(here, 'story-illustrator.novelai-script.ts')
src = open(ts_file, encoding='utf8').read()
version = re.search(r"^const SCRIPT_VERSION = '([\d.]+)';", src, re.M).group(1)
ts_path = os.environ.get('TS_PATH', '/home/claude/.npm-global/lib/node_modules/typescript')

NODE = (
    'const ts = require(process.argv[1]);'
    'const s = require("fs").readFileSync(process.argv[2], "utf8");'
    'const r = ts.transpileModule(s, { reportDiagnostics: true, compilerOptions: { target: "es2020", removeComments: true } });'
    'if (r.diagnostics.length) { console.error(JSON.stringify(r.diagnostics.map(d => d.messageText))); process.exit(1); }'
    'process.stdout.write(r.outputText);'
)
js = subprocess.run(['node', '-e', NODE, ts_path, ts_file], capture_output=True, text=True, check=True).stdout
with open(os.path.join(here, 'story-illustrator.bundle.js'), 'w', encoding='utf8') as f:
    f.write('// Story Illustrator ' + version + ' - built from story-illustrator.novelai-script.ts\n' + js)

LOADER = '''
// ---------------------------------------------------------------
// 🔄 Loader. Runs the newest saved version of the script (delivered by the renderer), or the one above.
// ---------------------------------------------------------------
(async () => {
  const EMBEDDED = '@VERSION@';
  const newer = (a: string, b: string) => {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };
  try {
    const meta: any = await api.v1.storage.getOrDefault('il-codeMeta', null);
    const tried = await api.v1.storage.getOrDefault('il-codeTry', '');
    if (meta && meta.v && meta.n > 0 && newer(meta.v, EMBEDDED) && tried !== meta.v) {
      let js = '';
      for (let i = 0; i < meta.n; i++) js += String((await api.v1.storage.getOrDefault('il-code-' + i, '')) || '');
      if (js.length === meta.len) {
        await api.v1.storage.set('il-codeTry', meta.v); // if it breaks, the next start uses the version above
        const AsyncFn = Object.getPrototypeOf(async function () { /* empty */ }).constructor;
        await new AsyncFn('api', js)(api);
        await api.v1.storage.set('il-codeTry', '');
        api.v1.log('[Illustrator] running updated script ' + meta.v);
        return;
      }
    }
  } catch (e: any) {
    try { api.v1.log('[Illustrator] the saved update failed, using the built-in script: ' + (e && e.message ? e.message : e)); } catch (_) { /* ignore */ }
  }
  await __storyIllustratorMain();
})();
'''.replace('@VERSION@', version)

INSTALL = '// Install: NovelAI → User Scripts (Alt+X) → New script → paste this.'
assert src.count(INSTALL) == 1


def wrap(install_line):
    return 'async function __storyIllustratorMain() {\n' + src.replace(INSTALL, install_line) + '\n}\n' + LOADER


nai = os.path.join(here, 'Story Illustrator.naiscript')
old = open(nai, encoding='utf8').read()
head = old[:old.index('---*/') + 5]
head = re.sub(r'updatedAt: \d+', 'updatedAt: %d' % int(time.time() * 1000), head)
head = re.sub(r'(?m)^version: [\d.]+', 'version: ' + version, head)
with open(nai, 'w', encoding='utf8') as f:
    f.write(head + '\n' + wrap('// Install: NovelAI → User Scripts (Alt+X) → Import → choose this .naiscript file.'))
with open(os.path.join(here, 'Story Illustrator script.txt'), 'w', encoding='utf8') as f:
    f.write(wrap('// Install: NovelAI → User Scripts (Alt+X) → New script → paste all of this text.'))
print('built', version, '-', len(js), 'characters of JavaScript')
