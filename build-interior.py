#!/usr/bin/env python3
"""Puts the interiors (interior/art.js, plan.js, model.js, interior.js, shell.js) into nai-living-map.user.js, between its two marks.
Edit the files in interior/, then run this: a user script has to be one single file."""
import os
here = os.path.dirname(os.path.abspath(__file__))
read = lambda f: open(os.path.join(here, f), encoding='utf8').read()
A, Z = '  // >>> interiors (made by build-interior.py from interior/*.js – edit there)\n', '  // <<< interiors\n'
body = ''.join(read('interior/' + f) for f in ('art.js', 'plan.js', 'model.js', 'interior.js', 'shell.js')) + ''.join(read('village/' + f) for f in ('village.js', 'styles.js', 'town.js'))
code = A + '  const INT = (() => {\n' + body + '\nreturn { T, KINDS, STYLES, TOWNS, makeTown, syncTown, assembleTown, buildVillage, bakeTown, paintTown, waterFx, frontOf, tallOf, lots, lotFor, lotFree, moveLot, moveProp, addProp, propFree, paintTownCell, townSound, plantList, groundList, sizeOf, theName, syncPlan, normalise, assemble, usualRooms, roomOf, inRoom, doorRect, infoOf, moveWall, moveDoor, addDoor, cutDoor, mayStand, fillRoom, emptyRoom, settle, FLOOR_NAME, floorsOf, buildInterior, personSprite, paintWindow, paintLight, paintBeams, thingWords };\n  })();\n' + Z
p = os.path.join(here, 'nai-living-map.user.js')
s = open(p, encoding='utf8').read()
i, j = s.index(A), s.index(Z) + len(Z)
open(p, 'w', encoding='utf8').write(s[:i] + code + s[j:])
print('interiors:', len(body), 'characters')
