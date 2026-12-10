#!/usr/bin/env python3
"""Builds Story Illustrator.naiscript and Story Illustrator script.txt from story-illustrator.novelai-script.ts."""
import os
import re
import time

here = os.path.dirname(os.path.abspath(__file__))
ts_file = os.path.join(here, 'story-illustrator.novelai-script.ts')
src = open(ts_file, encoding='utf8').read()
version = re.search(r"^const SCRIPT_VERSION = '([\d.]+)';", src, re.M).group(1)

INSTALL = '// Install: NovelAI → User Scripts (Alt+X) → New script → paste this.'
assert src.count(INSTALL) == 1


def wrap(install_line):
    return src.replace(INSTALL, install_line)


nai = os.path.join(here, 'Story Illustrator.naiscript')
old = open(nai, encoding='utf8').read()
head = old[:old.index('---*/') + 5]
head = re.sub(r'updatedAt: \d+', 'updatedAt: %d' % int(time.time() * 1000), head)
head = re.sub(r'(?m)^version: [\d.]+', 'version: ' + version, head)
with open(nai, 'w', encoding='utf8') as f:
    f.write(head + '\n' + wrap('// Install: NovelAI → User Scripts (Alt+X) → Import → choose this .naiscript file.'))
with open(os.path.join(here, 'Story Illustrator script.txt'), 'w', encoding='utf8') as f:
    f.write(wrap('// Install: NovelAI → User Scripts (Alt+X) → New script → paste all of this text.'))
print('built', version)
