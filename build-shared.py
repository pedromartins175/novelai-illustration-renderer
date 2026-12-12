#!/usr/bin/env python3
"""Builds the shared edition of the renderer from novelai-illustration-renderer.user.js.

The shared edition is the same script without two things:
  - the 🎮 RPG Maker export
  - the 🔑 account chooser (it always uses the NovelAI account logged in on the browser)
Run it after every change to the renderer:  python3 build-shared.py
Every step checks that it found its place; a renderer change that moves one of them stops the build with a message.
"""
import re
import sys

SRC = 'novelai-illustration-renderer.user.js'
OUT = 'novelai-illustration-renderer.shared.user.js'
s = open(SRC, encoding='utf-8').read()


def swap(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit('build-shared: expected %d of this text, found %d:\n%s' % (count, n, old[:160]))
    s = s.replace(old, new)


def cut(start, end, new='', keep_end=True):
    """Removes from the line holding `start` up to (not including) the line holding `end`."""
    global s
    a = s.find(start)
    if a < 0 or s.count(start) != 1:
        sys.exit('build-shared: start not found once:\n' + start[:160])
    a = s.rfind('\n', 0, a) + 1
    b = s.find(end, a)
    if b < 0:
        sys.exit('build-shared: end not found:\n' + end[:160])
    b = s.rfind('\n', 0, b) + 1 if keep_end else s.find('\n', b) + 1
    s = s[:a] + new + s[b:]


# ---- header: its own name and update address, so it never replaces the full script
swap('// @name         NovelAI Illustration Renderer\n', '// @name         NovelAI Illustration Renderer (shared edition)\n')
swap('/main/novelai-illustration-renderer.user.js', '/main/' + OUT, 2)

# ---- accounts: always the logged-in account
swap('  // A pasted Persistent API Token (optional) takes priority.\n', '')
cut('  // 🔑 Accounts: pictures (and voices) can be made with any saved NovelAI account',
    '  // Anlas and plan of an account, for the menu',
    "  // Shared edition: pictures and voices are always made with the NovelAI account logged in on this browser.\n"
    "  const savedToken = () => '';\n"
    "  const authToken = () => sessionToken();\n"
    "  const accountName = () => 'the logged-in account';\n\n")
cut('  const accountSelects = new Set();', "  GM_registerMenuCommand('Account: check which login is used'",
    "  const refreshAccountSelects = () => {};\n"
    "  // Shows the Anlas of the logged-in account (next to the picture).\n"
    "  function accountSelect() {\n"
    "    const el = document.createElement('span');\n"
    "    el.className = 'nai-il-acct';\n"
    "    el.textContent = '👤 Logged-in account';\n"
    "    el.title = 'Pictures and voices are made with the NovelAI account you are logged in with here';\n"
    "    const fill = () => { const t = sessionToken(); if (t) anlasFor(t, true).then((x) => { if (x && el.isConnected) el.textContent = '👤 ' + x; }); };\n"
    "    el.addEventListener('mouseenter', fill);\n"
    "    fill();\n"
    "    return el;\n"
    "  }\n\n")
cut("  GM_registerMenuCommand('Account: check which login is used'", "  GM_registerMenuCommand('Visual novel: letter-by-letter text on/off'",
    "  GM_registerMenuCommand('Account: check which login is used', () => {\n"
    "    alert(sessionToken() ? 'Using the NovelAI account you are logged in with in this browser.' : 'No NovelAI login found. Log in to novelai.net in this browser.');\n"
    "  });\n")
cut("  GM_registerMenuCommand('Account: add another NovelAI account (API token)'", '  // Image storage (IndexedDB on novelai.net, this browser only)',
    '\n  // ---------------------------------------------------------------\n')
swap("""            reject(new Error(savedToken()
              ? 'NovelAI did not accept the account "' + accountName() + '" – its token may be old: remove it in the 🔑 menu and add it again, or pick another account.'
              : 'NovelAI did not accept your login – reload novelai.net (log in again if needed) and press Regenerate.'));""",
     """            reject(new Error('NovelAI did not accept your login – reload novelai.net (log in again if needed) and press Regenerate.'));""")
swap(" for this picture – pick another account in the 🔑 menu, or use settings that are free on Opus", " for this picture – use settings that are free on Opus")
swap("log in to novelai.net in this browser (or add an account in the 🔑 menu), then press", "log in to novelai.net in this browser, then press")
swap("    select.nai-il-acct{", "    span.nai-il-acct{display:inline-block;font:12px sans-serif;color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n    select.nai-il-acct{")

# ---- RPG Maker export
cut('  // 🎮 Export the scenes to RPG Maker (MZ, also MV)', '  // ---- a small zip writer', '')
s = re.sub(r'\n  // -{20,}\n(?=  // ---- a small zip writer)', '\n', s, count=1)
cut('  function openRpgExport() {', '  // 🎬 Storybook: the scenes as a film', '  // ---------------------------------------------------------------\n')
swap("    mk('🎮 Export to RPG Maker', '', () => openRpgExport(), !list.length);\n", '')

# ---- nothing of either may be left
for word in ['openRpgExport', 'rpgBuild', 'RPG_TAG', 'Persistent API Token', 'addAccountFlow', 'getAccounts', "'accounts'", '🔑']:
    if word in s:
        sys.exit('build-shared: "%s" is still in the shared edition' % word)

open(OUT, 'w', encoding='utf-8').write(s)
print('built', OUT, re.search(r'@version\s+(\S+)', s).group(1))
