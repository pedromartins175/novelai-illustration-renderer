#!/usr/bin/env python3
"""Builds game/index.html from game/template.html, taking the game rules (classes, skills, creatures)
from the renderer, so the Living World prototype fights exactly like the Story Illustrator."""
import re, pathlib
root = pathlib.Path(__file__).parent
r = (root / 'novelai-illustration-renderer.user.js').read_text(encoding='utf-8')
def block(start, end):
    i = r.index(start); j = r.index(end, i)
    return '\n'.join(l[2:] if l.startswith('  ') else l for l in r[i:j].rstrip().split('\n'))
classes = block('  const CLASSES = [', '  const CLASS_SKILL')
skills = block('  const SKILLS = {', '  const skillList')
beasts = block('  const BEASTS = [', '  const BEAST_NAMES')
t = (root / 'game' / 'template.html').read_text(encoding='utf-8')
for k, v in (('/*CLASSES*/', classes), ('/*SKILLS*/', skills), ('/*BEASTS*/', beasts)):
    assert k in t, k
    t = t.replace(k, v)
(root / 'game' / 'index.html').write_text(t, encoding='utf-8')
print('built game/index.html', len(t), 'bytes')
