#!/usr/bin/env python3
"""Builds the NovelAI scripts of the suite (.naiscript to import, script.txt to paste) from their .ts sources:
Story Illustrator, Living World, Story Tools and Lantern Street Builder."""
import os
import re
import time

here = os.path.dirname(os.path.abspath(__file__))
INSTALL = '// Install: NovelAI → User Scripts (Alt+X) → New script → paste this.'
SCRIPTS = [
    ('story-illustrator.novelai-script.ts', 'Story Illustrator', '617c73b5-2538-4956-b268-30477e4798fb', 1796642143686,
     'Illustrates your story with NovelAI images. Detects the location and characters, builds a prompt you can review, reads Lorebook Builder entries, '
     'and works with the NovelAI Illustration Renderer Violentmonkey script. Part of a suite with Living World and Story Tools.'),
    ('living-world.novelai-script.ts', 'Living World', 'c130e94b-be14-4856-8569-72192c7b34df', 1797480000000,
     'The AI side of the living map, the fights and the business (the NovelAI Living Map, Battle and Business Violentmonkey add-ons). '
     'Reads the story and the Lorebook for them and keeps the saved game in the story. Needs the Story Illustrator.'),
    ('story-tools.novelai-script.ts', 'Story Tools', '7d425222-c8fe-4431-b395-0e88c56efa6d', 1797480000001,
     'A running summary of the story kept in Memory, and New chapter - the next story starts with the summary, Memory, Lorebook and '
     'the other scripts\' data carried over. Works best with the Story Illustrator.'),
    ('lantern-street.novelai-script.ts', 'Lantern Street Builder', '3e0f6a52-9c1b-4d7e-8a44-b7d2c5e19f60', 1797820000000,
     'Builds the Lorebook of Lantern Street, the town of the Living Map 3D game window. You set the premise and the protagonist - '
     'the AI writes the Personality and the Look of every person of the street to fit it. Their names, jobs and places are fixed by the game.'),
]
for ts_name, name, sid, created, desc in SCRIPTS:
    assert ': ' not in desc, 'no colon followed by a space in a .naiscript header value'
    src = open(os.path.join(here, ts_name), encoding='utf8').read()
    version = re.search(r"^const SCRIPT_VERSION = '([\d.]+)';", src, re.M).group(1)
    assert src.count(INSTALL) == 1, ts_name
    head = ('/*---\ncompatibilityVersion: naiscript-1.0\nid: %s\nname: %s\ncreatedAt: %d\nupdatedAt: %d\nversion: %s\nauthor: Story Illustrator\n'
            'description: %s\nmemoryLimit: 8\n---*/' % (sid, name, created, int(time.time() * 1000), version, desc))
    with open(os.path.join(here, name + '.naiscript'), 'w', encoding='utf8') as f:
        f.write(head + '\n' + src.replace(INSTALL, '// Install: NovelAI → User Scripts (Alt+X) → Import → choose this .naiscript file.'))
    with open(os.path.join(here, name + ' script.txt'), 'w', encoding='utf8') as f:
        f.write(src.replace(INSTALL, '// Install: NovelAI → User Scripts (Alt+X) → New script → paste all of this text.'))
    print('built', name, version)
