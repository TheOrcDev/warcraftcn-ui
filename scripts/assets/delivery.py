"""One reviewed manifest for both v2 transports. Keep index-art stdlib-only."""
import base64
import csv
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ORIGIN = "https://www.warcraftcn.com/art/v2/"
RACES = ("human", "orc", "night-elf", "undead")
# One P12 plate serves the three post-Human races, including offline installs.
SHADE_RACES = ("orc", "night-elf", "undead")
LIMITS = {"button": (45, 100), "card": (80, 200)}
PARTS = dict(frame=(16, 40), run=(16, 40), cap=(4, 10), ornament=(4, 10),
             rhythm=(4, 10), jewel=(1.5, 3), face=(4, 10), fill=(16, 48),
             glow=(3, 8), shade=(3, 8), plaque=(6, 16), divider=(6, 16))
CONTROL = dict(frame=(6, 14), cap=(1.5, 3), run=(6, 14))
MANIFEST = Path("scripts/assets/parts-v2.csv")
ROOT = Path("public/art/v2")


def check(ok, message):
    if not ok:
        raise ValueError(message)


def validate_centre(job, policy):
    mode = job.get("centre")
    if job["kind"] != "face":
        check(mode is None, "centre mode only applies to faces")
        return
    check(mode in ("repeat", "stretch"), "unknown face centre")
    check(job.get("inset") and 0 < 2*job["inset"][0] < job["size"][0], "missing face ends")
    if mode == "stretch":
        check(job["id"] in policy["plankFaces"].get(job["race"], [])
              and not job.get("vertical") and job["size"] == [220, 32]
              and job.get("inset") == [44, 8], "unapproved plank stretch")


def inventory():
    if not MANIFEST.exists():
        return []
    with MANIFEST.open() as stream:
        rows = list(csv.DictReader(stream))
    for row in rows:
        for key in ("size", "inset", "anchor", "bleed", "vertical", "files", "master", "sources", "stock"):
            row[key] = json.loads(row[key])
        check(row["sources"] and all(re.fullmatch("[0-9a-f]{64}", s) for s in row["sources"]), "source")
    return rows


def location(row, file):
    name, race = row["id"], row["race"]
    sha, dpr = file["sha256"], file["dpr"]
    check(re.fullmatch("[a-z0-9-]+", name) and race in RACES, "invalid part")
    check(re.fullmatch("[0-9a-f]{64}", sha) and dpr in (1, 2), "invalid hash or DPR")
    return f"{race}/{name}@{dpr}x.{sha[:10]}.webp"


def face_settings(mode):
    # At 166px the two 6px insets and two 44px ends leave half of the 132px plank.
    if mode == "stretch":
        return ('--wc2-key-face-preferred:166px;--wc2-key-face-spacer:"";'
                '--wc2-key-face-limit:520px;--wc2-key-face-container:wc2-plank / inline-size;'
                '--wc2-key-face-layout:0 20% fill / 0 44px stretch repeat;')
    return ("--wc2-key-face-preferred:116px;--wc2-key-face-spacer:none;"
            "--wc2-key-face-limit:100%;--wc2-key-face-container:none;"
            "--wc2-key-face-layout:initial;")


def render(rows, races, local=False):
    policy = json.loads(Path(__file__).with_name("gate.json").read_text())
    totals, library = Counter(), Counter()
    races = {k:v.replace('"', "").replace(", ", ",") for k,v in races.items()}
    selectors = dict(races)
    selectors[SHADE_RACES] = ",".join(races[k] for k in SHADE_RACES if k in races)
    groups = defaultdict(lambda: defaultdict(list))
    slices = defaultdict(lambda: defaultdict(dict))
    seen = set()
    for row in rows:
        slug, race, name = row["component"], row["race"], row["id"]
        check(slug in LIMITS and (slug, race, name) not in seen, "unknown or duplicate part")
        seen.add((slug, race, name))
        kind = row["kind"]
        shared = slug == "card" and name == "keep-shade" and race in SHADE_RACES
        if shared:
            check(race == "orc" and kind == "shade", "use shared Orc P12")
        scope = SHADE_RACES if shared else race
        caps = PARTS[kind]
        if row["class"] in {"micro", "control"}:
            caps = CONTROL.get(kind, caps)
        urls = []
        check([f["dpr"] for f in row["files"]] == [1, 2], "expected 1x and 2x")
        for i, file in enumerate(row["files"]):
            path = location(row, file)
            data = (ROOT / path).read_bytes()
            check(hashlib.sha256(data).hexdigest() == file["sha256"], path)
            check(file.get("kib") == caps[i], f"wrong cap {path}")
            check(len(data) == file["bytes"] <= caps[i]*1024, f"part budget {path}")
            for owner in SHADE_RACES if shared else (race,):
                totals[slug, owner, i] += len(data)
                check(totals[slug, owner, i] <= LIMITS[slug][i]*1024, f"{slug} budget {owner}")
                if i:
                    library[owner] += len(data)
                    check(library[owner] <= 4*1024**2, f"library budget {owner}")
            url = ORIGIN + path
            # The entire remote URL must be safe as an unquoted CSS url() token.
            check(re.fullmatch(r"https://[a-z0-9./@-]+", url), "unsafe art URL")
            if local:
                url = "data:image/webp;base64," + base64.b64encode(data).decode()
            # Remote paths have a restricted alphabet. Keep data URLs quoted.
            urls.append(f'url("{url}")' if local else f"url({url})")
        var = "--wc2-" + name
        base = groups[slug][scope, 1]
        if kind == "face":
            validate_centre(row, policy)
        # Keep each race's native frame and rail dimensions at either DPR.
        if name == "key-frame":
            base.append(f'--wc2-key-outset:{row["bleed"] or 0}px;')
        if name == "key-glow":
            base.append(f'--wc2-key-glow-end:{row["inset"][0]}px;')
        if name == "keep-cap-ul":
            base.append(f'--wc2-keep-bleed:{round(row["bleed"])}px;--wc2-keep-cap:{row["size"][0]}px;')
        if name in ("keep-run-h-top", "keep-run-v-left"):
            axis = "v" if row["vertical"] else "h"
            base.append(f'--wc2-keep-{axis}:{max(row["size"])}px;')
        if kind == "face" and name == "key-face-rest":
            base.append(face_settings(row["centre"]))
        if row.get("inset"):
            x, y = (100*i/n for i, n in zip(row["inset"], row["size"], strict=True))
            check(0 < x < 50 and 0 <= y < 50 and row["slice"] == f"{y:.8g}% {x:.8g}%", name)
            # Percent slices on image-set lose edges at 2x in Firefox and WebKit.
            base.append(f"{var}:{urls[0]};")
            slices[slug][var][scope] = row["slice"]
            groups[slug][scope, 2].append(f"{var}:{urls[1]};")
        else:
            # The first candidate defaults to 1x. Keep the space after the
            # comma so Tailwind treats the second URL as a separate path.
            base.append(f"{var}:image-set({urls[0]}, {urls[1]} 2x);")
    for slug, group in groups.items():
        extras = {r["id"] for r in rows if r["component"] == slug
                  and r["kind"] in {"ornament", "rhythm", "plaque", "divider", "jewel", "cap"}}
        # Reuse the P12 selector for absent ornaments shared by all three
        # races. A part owned by any of them still needs per-race resets.
        if (SHADE_RACES, 1) in group:
            shared_missing = {part for part in extras
                              if all((slug, race, part) not in seen for race in SHADE_RACES)}
            for part in sorted(shared_missing):
                group[SHADE_RACES, 1].append(f"--wc2-{part}:none;")
            extras -= shared_missing
        for race in races:
            if (race, 1) in group:
                for part in sorted(extras):
                    if (slug, race, part) not in seen:
                        group[race, 1].append(f"--wc2-{part}:none;")
        chunks = []
        common = []
        for var, values in slices[slug].items():
            if len(set(values.values())) == 1:
                if next(iter(values.values())) == "25% 25%" and var in {"--wc2-key-frame", "--wc2-key-face-rest", "--wc2-key-glow", "--wc2-keep-shade", "--wc2-keep-frame"}:
                    continue
                common.append(f"{var}-slice:{next(iter(values.values()))};")
            else:
                for race, value in values.items():
                    group[race, 1].append(f"{var}-slice:{value};")
        if common:
            chunks.append(":where(.wc2,[data-wc2-race]){" + "".join(common) + "}")
        for density in (1, 2):
            css = "".join(f'{selector}{{{"".join(group[race, density])}}}'
                          for race, selector in selectors.items() if selector and (race, density) in group)
            if density == 2 and css:
                css = "@media(min-resolution:1.5dppx){" + css + "}"
            chunks.append(css)
        yield slug, "@layer components.wc2-recipes{" + "".join(chunks) + "}"


def audit(rows):
    from PIL import Image
    for row in rows:
        for file in row["files"]:
            path = ROOT / location(row, file)
            with Image.open(path) as image:
                image.load()
                check(image.format == "WEBP", path)
                check(image.size == tuple(n*file["dpr"] for n in row["size"]), path)
                if row["kind"] in {"glow", "shade", "fill", "face"}:
                    check("A" not in image.getbands(), f"expected opaque {path}")
    # Once the registry has been built, verify the installed offline leaves
    # independently of the generator, including both DPRs and every race.
    directory = Path("public/r/local")
    if directory.exists():
        for slug in {row["component"] for row in rows}:
            leaf = directory / f"style-v2-{slug}.json"
            css = json.loads(leaf.read_text())["files"][0]["content"]
            check("https:" not in css and len(css.encode()) <= 1.6*1024**2, leaf)
            payloads = re.findall(r'data:image/webp;base64,([^"]+)', css)
            actual = Counter(hashlib.sha256(base64.b64decode(v, validate=True)).hexdigest()
                             for v in payloads)
            expected = Counter(f["sha256"] for row in rows if row["component"] == slug
                               for f in row["files"])
            check(actual == expected, f"offline hash mismatch {leaf}")
    # Historical URLs remain valid even after their manifest entries retire.
    for path in ROOT.rglob("*"):
        if path.is_file():
            sha = hashlib.sha256(path.read_bytes()).hexdigest()[:10]
            check(path.parent.parent == ROOT and path.parent.name in RACES and
                  re.fullmatch(rf"[a-z0-9-]+@[12]x\.{sha}\.webp", path.name), path)
