#!/usr/bin/env python3
"""Fetches the photographed surfaces the game window wears (walls, roofs, streets, ground) from Poly Haven
(https://polyhaven.com – all CC0, public domain) into godot/tex/. Run by the build; nothing of it is kept in the
repository. The game works without them (everything is then worked out), so a failure here never stops the build.

For each slot a texture is picked: the one named in PINS, or else the most downloaded one that fits the slot's words.
tex/manifest.json says what was picked and how many metres one tile of it covers."""
import json, os, sys, urllib.request

API = "https://api.polyhaven.com"
UA = {"User-Agent": "LivingMap3D-build/0.2 (github.com/pedromartins175/novelai-illustration-renderer; hobby, non-commercial)"}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tex")
RES = "1k"

# slot: (words of which ALL must be found in the name, the categories or the tags; words that must NOT be found)
SLOTS = {
    "brick_a": (["brick", "wall"], ["floor", "broken", "damaged", "painted", "pavement", "paving"]),
    "brick_b": (["brick", "wall"], ["floor", "broken", "damaged", "pavement", "paving"]),
    "concrete_a": (["concrete", "wall"], ["floor", "damaged", "broken", "brick", "tiles"]),
    "concrete_b": (["concrete", "wall"], ["floor", "brick", "tiles"]),
    "plaster_a": (["plaster", "wall"], ["brick", "damaged", "broken", "floor", "peeling"]),
    "plaster_b": (["plaster", "wall"], ["brick", "floor"]),
    "wood_a": (["wood", "planks"], ["floor", "painted", "parquet"]),
    "stone_a": (["stone", "wall"], ["floor", "brick", "pavement"]),
    "roof_a": (["roofing", "tiles"], ["metal", "corrugated"]),
    "roof_b": (["roofing"], ["tiles"]),
    "asphalt_a": (["asphalt"], ["snow", "damaged", "cracked", "pothole"]),
    "pave_a": (["pavement"], ["snow", "asphalt", "grass"]),
    "cobble_a": (["cobblestone"], ["snow", "grass", "moss"]),
    "grass_a": (["grass", "terrain"], ["rock", "snow", "path", "leaves", "dry"]),
    "dirt_a": (["dirt"], ["snow", "grass", "rock", "leaves"]),
    "sand_a": (["sand"], ["rock", "snow", "stone", "grass"]),
    "snow_a": (["snow"], ["rock", "grass", "asphalt"]),
    "bark_a": (["bark"], []),
}
# a slot can be pinned to one texture by its Poly Haven id (the last part of its page address)
PINS = {}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def words_of(asset_id, info):
    return (asset_id.replace("_", " ") + " " + str(info.get("name", "")) + " " + " ".join(info.get("categories", [])) + " " + " ".join(info.get("tags", []))).lower()


def pick_file(files, names):
    for key in files:
        if key.lower() in names and isinstance(files[key], dict):
            by_res = files[key].get(RES) or files[key].get("2k")
            if isinstance(by_res, dict):
                for fmt in ("jpg", "png"):
                    if fmt in by_res and "url" in by_res[fmt]:
                        return by_res[fmt]["url"], fmt
    return None, None


def main():
    os.makedirs(OUT, exist_ok=True)
    try:
        assets = json.loads(get(API + "/assets?t=textures"))
    except Exception as e:  # noqa: BLE001
        print("could not read the list of textures:", e)
        return 0
    assets = {k: v for k, v in assets.items() if isinstance(v, dict) and v.get("type", 1) == 1}
    print(len(assets), "textures on Poly Haven")
    with open(os.path.join(OUT, "catalog.txt"), "w") as f:  # (what there is to choose from – for whoever pins the slots)
        for k in sorted(assets):
            v = assets[k]
            f.write("%s | %s | %s | %s | %s mm | %s\n" % (k, v.get("name", ""), ",".join(v.get("categories", [])), ",".join(v.get("tags", [])), v.get("dimensions"), v.get("download_count", 0)))
    used, manifest = set(), {}
    for slot, (need, avoid) in SLOTS.items():
        choice = PINS.get(slot)
        if choice not in assets:
            fits = [(v.get("download_count", 0), k) for k, v in assets.items() if k not in used and all(w in words_of(k, v) for w in need) and not any(w in words_of(k, v) for w in avoid)]
            choice = max(fits)[1] if fits else None
        if not choice:
            print(f"{slot}: nothing fits")
            continue
        used.add(choice)
        try:
            files = json.loads(get(f"{API}/files/{choice}"))
            got = {}
            for part, names in (("albedo", ("diffuse", "diff", "albedo", "col", "color")), ("normal", ("nor_gl", "normal", "nor")), ("rough", ("rough", "roughness"))):
                url, fmt = pick_file(files, names)
                if not url:
                    continue
                with open(os.path.join(OUT, f"{slot}_{part}.{fmt}"), "wb") as f:
                    f.write(get(url))
                got[part] = fmt
            if "albedo" not in got:
                print(f"{slot}: {choice} has no colour picture ({list(files)[:12]})")
                continue
            dims = assets[choice].get("dimensions") or [2000, 2000]
            manifest[slot] = {"id": choice, "name": assets[choice].get("name", choice), "size": round(float(dims[0]) / 1000.0, 2), "parts": got}
            print(f"{slot}: {choice} – {manifest[slot]['name']} – {manifest[slot]['size']} m – {'+'.join(got)}")
        except Exception as e:  # noqa: BLE001
            print(f"{slot}: {choice} failed: {e}")
    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1)
    print(len(manifest), "of", len(SLOTS), "slots filled")
    return 0


if __name__ == "__main__":
    sys.exit(main())
