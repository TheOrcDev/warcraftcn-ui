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


# Sheet name, number of columns and row-major member IDs.
LAYOUT = {
    "keep-caps": (2, tuple("keep-cap-"+c for c in ("ul","ur","bl","br"))),
    "keep-h": (1, ("keep-run-h-top","keep-run-h-bottom")),
    "keep-v": (2, ("keep-run-v-left","keep-run-v-right")),
    "jewels": (2, ("jewel-rest","jewel-lit","stud","bead")),
}
SHEET = {part: name for name, (_, names) in LAYOUT.items() for part in names}
P17 = {"orn-left", "orn-right", "orn-shield", "orn-clasp", "orn-chain", "orn-badge", "rhythm"}
# These are separate paintings, not pieces cut from a shared sheet.
SINGLE_PLATES = {
    "face": {"key-face-rest", "key-face-pressed", "key-face-disabled"},
    "fill": {"stone-fill", "paper-fill"},
    "glow": {"key-glow", "key-hover-glow"},
}


def record_source(seen, row, sources):
    """Only independent P17 sprites may come from different candidate sheets."""
    check(isinstance(sources, list) and len(sources) == 1 and isinstance(sources[0], str)
          and re.fullmatch("[0-9a-f]{64}", sources[0]), "expected one source SHA-256 per piece")
    name, kind = row["id"], row["kind"]
    # New sheets default to one source per kind until their families are declared.
    family = SHEET.get(name, kind)
    if name in P17 or kind in {"ornament", "rhythm"}:
        check(name in P17 and kind == ("rhythm" if name == "rhythm" else "ornament"), "unknown P17 piece")
        family = name
    elif name in SINGLE_PLATES.get(kind, ()):
        family = name
    elif kind == "run":
        family = name.rpartition("-")[0]
    elif kind == "jewel":
        family = "jewels"
    elif name in ("crest-shoulder-left", "crest-shoulder-right"):
        family = "crest-shoulders"
    if name.startswith(("keep-cap-","keep-run-")):
        cuts = row.get("cuts")
        if isinstance(cuts,str):
            cuts = json.loads(cuts)
        slot = row["race"], "registration"
        check(seen.setdefault(slot,cuts) == cuts, "mixed Keep registration")
        if cuts:
            family = "keep-frame"
    key = row["race"], family
    check(seen.setdefault(key, sources[0]) == sources[0], f"different plates for {family}")


def geometry(part, size, dpr):
    name = SHEET[part]
    columns, members = LAYOUT[name]
    y, x = divmod(members.index(part), columns)
    w, h = size
    a, b = (12, 12) if name == "jewels" else (w, h)
    if w > a or h > b:
        raise ValueError(f"{part} exceeds cell")
    # Transparent separation keeps independent rails out of the same WebP
    # blocks. These gutters passed the decoded wrap checks at each density.
    dx, dy = {"keep-caps": (8,8), "keep-h": (0,18), "keep-v": (18 if dpr == 1 else 8,0),
              "jewels": (0,0)}[name]
    l, t = x*(a+dx)+(a-w)//2, y*(b+dy)+(b-h)//2
    dims = ((columns*a+dx)*dpr, (len(members)//columns*b+dy)*dpr)
    return dims, tuple(v*dpr for v in (l,t,l+w,t+h))


def groups(rows):
    by_sheet = defaultdict(dict)
    for row in rows:
        part = row["id"]
        if part in SHEET:
            group = by_sheet[row["race"], SHEET[part]]
            if part in group:
                raise ValueError(f"duplicate sheet member {part}")
            group[part] = row
    for (race, name), group in by_sheet.items():
        members = LAYOUT[name][1]
        if group.keys() != set(members):
            raise ValueError(f"incomplete {race}/{name}")
        yield name, [group[k] for k in members]


def packed(rows):
    result = [r for r in rows if r["id"] not in SHEET]
    for name, parts in groups(rows):
        first = parts[0]
        size = geometry(first["id"], first["size"], 1)[0]
        check(all(len(r["files"]) == 2 and all("sheet" in f for f in r["files"]) for r in parts),
              f"missing sheet {name}")
        files = [f["sheet"] for f in first["files"]]
        for r in parts:
            check([f["dpr"] for f in r["files"]] == [1,2], "invalid sheet densities")
            for f, limit in zip(r["files"], PARTS[r["kind"]], strict=True):
                check(f["bytes"] <= limit*1024 and f["kib"] == limit, "individual sheet member budget")
            if (geometry(r["id"], r["size"], 1)[0] != size
                    or r["component"] != first["component"] or r["kind"] != first["kind"]
                    or [f["sheet"] for f in r["files"]] != files):
                raise ValueError(f"inconsistent sheet {name}")
        result.append(dict(first, id=name, size=size, files=files, cell=first["size"]))
    return result


def inventory(*, individual=False):
    if not MANIFEST.exists():
        return []
    with MANIFEST.open() as stream:
        rows = list(csv.DictReader(stream))
    for row in rows:
        for key in ("size", "inset", "anchor", "bleed", "vertical", "files", "master", "sources", "stock"):
            row[key] = json.loads(row[key])
        check(row["sources"] and all(re.fullmatch("[0-9a-f]{64}", s) for s in row["sources"]), "source")
    if individual:
        return rows
    # Keep P07 in the source audit. The Undead Button uses the studs on P01.
    return [r for r in packed(rows)
            if (r["component"], r["race"], r["id"]) != ("button", "undead", "jewels")]


def location(row, file):
    name, race = row["id"], row["race"]
    sha, dpr = file["sha256"], file["dpr"]
    check(re.fullmatch("[a-z0-9-]+", name) and race in RACES, "invalid part")
    check(re.fullmatch("[0-9a-f]{64}", sha) and dpr in (1, 2), "invalid hash or DPR")
    return f"{race}/{name}@{dpr}x.{sha[:10]}.webp"


def face_settings(mode, crop_name=None):
    # At 166px the two 6px insets and two 44px ends leave half of the 132px plank.
    if mode == "stretch":
        containers = f"wc2-plank {crop_name}" if crop_name else "wc2-plank"
        return ('--wc2-key-face-preferred:166px;--wc2-key-face-spacer:"";'
                f'--wc2-key-face-limit:520px;--wc2-key-face-container:{containers} / inline-size;'
                '--wc2-key-face-layout:0 20% fill / 0 44px stretch repeat;')
    return ("--wc2-key-face-preferred:116px;--wc2-key-face-spacer:none;"
            "--wc2-key-face-limit:100%;--wc2-key-face-container:none;"
            "--wc2-key-face-layout:initial;")


def button_face(row, policy, crops):
    # A second container name limits the native-width crop to this race.
    race = row["race"]
    settings = policy["overrides"].get(race, {})
    light = settings.get("selectedLight", policy["selectedLight"])
    check(0 <= light <= 1, f"invalid selected light for {race}")
    name = None
    if "crop" in settings:
        start, end = settings["crop"]
        width, height = row["size"]
        check(row["centre"] == "stretch" and 0 <= start < end <= width, f"invalid face crop for {race}")
        name = f"wc2-{race}"
        crops.append(f'@container {name} ({start}px <= width < {end}px){{'
                     '.wc2-button[data-art=v2]>.wc2-face::before{content:"";'
                     f'background:var(--face) center/auto {height}px repeat-y}}}}')
    return face_settings(row["centre"], name) + f"--wc2-selected-light:{light};"


def render(rows, races, local=False):
    policy = json.loads(Path(__file__).with_name("gate.json").read_text())
    totals, library = Counter(), Counter()
    races = {k:v.replace('"', "").replace(", ", ",") for k,v in races.items()}
    selectors = dict(races)
    selectors[SHADE_RACES] = ",".join(races[k] for k in SHADE_RACES if k in races)
    groups = defaultdict(lambda: defaultdict(list))
    slices = defaultdict(lambda: defaultdict(dict))
    crops = []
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
        if name in LAYOUT:
            caps = tuple(k*len(LAYOUT[name][1]) for k in caps)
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
        if name == "keep-caps":
            cuts = json.loads(row.get("cuts") or "null")
            hang = policy["hang"][race]
            anchor = cuts["anchor"] if cuts else hang
            base.append(f'--wc2-keep-anchor:{anchor}px;--wc2-keep-cap:{row["cell"][0]}px;')
            # Leave a short exposed lip even where the Night Elf corners would touch.
            width = 'min(var(--wc2-keep-cap),50% - 5px)' if race == "night-elf" else 'var(--wc2-keep-cap)'
            base.append(f'--wc2-keep-width:{width};')
            # P17 sprites attach to the band independently of P18 cap padding.
            base.append(f'--wc2-hang:{hang}px;--wc2-rails:wc2-{race};')
            if race == "orc":
                base.append('--wc2-card-min:166px;')
            sides = cuts["sides"] if cuts else dict.fromkeys(("top","bottom","left","right"), [40])
            for side, opposite in (("top","bottom"),("left","right")):
                lengths = sides[side]
                check(lengths == sides[opposite], f"unpaired {side} cuts for {race}")
                if len(set(lengths)) == 1:
                    lengths = lengths[:1]
                base.append(f'--wc2-j{side[0]}:'+" ".join(f"{n}px" for n in lengths)+";")
        if name in ("keep-h","keep-v"):
            base.append(f'--wc2-{name}-period:{max(row["cell"])}px;')
        if name == "rhythm":
            base.append(f'--wc2-strap-width:{row["size"][0]}px;')
        if name == "crest-shoulder-left":
            base.append(f'--wc2-crest-bleed:{row["bleed"]}px;')
        if kind == "face" and name == "key-face-rest":
            base.append(button_face(row, policy["buttonFace"], crops))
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
        if slug == "button":
            chunks.extend(crops)
        yield slug, "@layer components.wc2-recipes{" + "".join(chunks) + "}"


def audit(rows):
    from PIL import Image
    for row in rows:
        for file in row["files"]:
            path = ROOT / location(row, file)
            with Image.open(path) as image:
                image.load()
                check(image.format == "WEBP", path)
                size = tuple(n*file["dpr"] for n in row["size"])
                if row["id"] in LAYOUT:
                    size, _ = geometry(LAYOUT[row["id"]][1][0], row["cell"], file["dpr"])
                check(image.size == size, path)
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
