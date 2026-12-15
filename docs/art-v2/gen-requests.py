#!/usr/bin/env python3
"""Generate the Art v2 pilot NB3 request files from the spec.

Reads the style blocks from art-bible.md and the part templates and race lines
from pipeline-v2.md, so every prompt matches the spec word for word. Writes
docs/art-v2/pilot-<race>-request.md and docs/art-v2/prompts/<race>/<part>.prompt.txt.

Run from anywhere: python3 -I docs/art-v2/gen-requests.py
"""

import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BIBLE = (HERE / "art-bible.md").read_text()
PIPE = (HERE / "pipeline-v2.md").read_text()

RACES = {
    "human": {
        "name": "Human",
        "col": 1,
        "style": "HUMAN-STYLE-v2",
        "concept": "human-ui-kit-1.jpg",
        "key": ("flat saturated magenta #FF00FF", "magenta #FF00FF"),
    },
    "orc": {
        "name": "Orc",
        "col": 2,
        "style": "ORC-STYLE-v2",
        "concept": "orc-ui-kit-1.jpg",
        "key": ("flat saturated magenta #FF00FF", "magenta #FF00FF"),
    },
    "night-elf": {
        "name": "Night Elf",
        "col": 3,
        "style": "NIGHTELF-STYLE-v2",
        "concept": "nightelf-ui-kit-4.jpg",
        "key": ("flat saturated yellow #FFFF00", "yellow #FFFF00"),
    },
    "undead": {
        "name": "Undead",
        "col": 4,
        "style": "UNDEAD-STYLE-v2",
        "concept": "undead-ui-kit-3.jpg",
        "key": ("flat saturated magenta #FF00FF", "magenta #FF00FF"),
    },
}

CONCEPT_DIR_MAC = "/Users/orcdev/.local/share/ghostex/i/warcraftcn-concepts"
CONCEPT_DIR_WARCHIEF = "/home/orcdev/projects/warcraftcn-art/concepts"


def fail(msg):
    sys.exit(f"gen-requests: {msg}")


def style_block(name):
    m = re.search(r"`" + re.escape(name) + r"`:\*\*\s*\n> (.+)\n", BIBLE)
    if not m:
        fail(f"style block {name} not found")
    return m.group(1).strip()


def template(name):
    m = re.search(r"\*\*" + re.escape(name) + r"(?::\*\*|\*\*[^\n]*:)\s*\n> (.+)\n", PIPE)
    if not m:
        fail(f"template {name} not found")
    return m.group(1).strip()


def treatments():
    out = {}
    sec = PIPE[PIPE.index("**T-FACE-EDIT**") : PIPE.index("**T-GLOW:**")]
    for row in re.finditer(r"^\| (pressed|disabled) \| (.+?) \|$", sec, re.M):
        out[row.group(1)] = row.group(2).strip()
    if set(out) != {"pressed", "disabled"}:
        fail("treatment table incomplete")
    return out


def race_lines():
    sec = PIPE[PIPE.index("### 8.4 Race lines") : PIPE.index("### 8.5")]
    rows = {}
    for line in sec.splitlines():
        if not line.startswith("| ") or line.startswith("| Slot") or line.startswith("| ---"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split(" | ")]
        if len(cells) != 5:
            fail(f"race line row has {len(cells)} cells: {line[:60]}")
        rows[cells[0]] = cells[1:]
    return rows


TEMPLATES = {
    n: template(n)
    for n in (
        "T-FRAME-SMALL",
        "T-FACE",
        "T-FACE-EDIT",
        "T-GLOW",
        "T-BELLY",
        "T-JEWELS",
        "T-CAPS",
        "T-RUNS-H",
        "T-RUNS-V",
        "T-SHADE",
        "T-FILL",
        "T-PLAQUE",
        "T-DIVIDER",
        "T-ORNAMENTS",
    )
}
TREAT = treatments()
LINES = race_lines()


def line(slot, race):
    if slot not in LINES:
        fail(f"race line slot {slot!r} missing")
    return LINES[slot][RACES[race]["col"] - 1]


def mid(text):
    """A race line used mid-sentence: lower-case the first letter."""
    return text[0].lower() + text[1:]


def cap(text):
    """A race line used after a colon that starts a sentence fragment."""
    return text[0].upper() + text[1:]


def end(text):
    """A race line used as the closing sentence."""
    return text if text.endswith(".") else text + "."


# Part list (pipeline §8.1). refs: accepted parts used as references in addition
# to the concept; "concept": whether the concept anchor goes in.
PARTS = [
    ("P01", "key-frame", "T-FRAME-SMALL", "16:9", "key", ["P09"], True,
     "Control frame: band 7 CSS px, corner 18 CSS px. Master corner 72 px (4×), minimum 36 px clean (2×).",
     ["A complete closed frame. The opening is flat key: no glow and no light spill into it.",
      "The band is even. The corners are clearly larger than the band.",
      "Straight lengths carry texture but no studs, straps or other hardware.",
      "The inner lip and the thin dark groove behind it are visible all the way round.",
      "Light from the upper left on all four sides."]),
    ("P02", "key-face-rest", "T-FACE", "16:9", "key", ["P09", "P01"], True,
     "Control face, 9-slice at 25%, middle stretched. Any native size above 2× of a 44 px tall button (88 px) works.",
     ["No frame, border, rivets or symbols on the plate.",
      "The sheen sits upper left. The centre is calm.",
      "A gold `#FFCC00` and a white label both reach 4.5:1 against the 95th-percentile lightest pixel of the centre."]),
    ("P03", "key-hover-glow", "T-BELLY", "16:9", "black", ["P02"], False,
     "Belly glow sprite stretched over the face. Low-frequency, any size.",
     ["Pure black outside the cloud (every channel ≤ 2/255).",
      "No shapes, frame or texture. The cloud fades out well before its edges.",
      "Hue matches the race glow colour."]),
    ("P04", "key-face-pressed", "T-FACE-EDIT:pressed", "16:9", "key", ["P02"], False,
     "Same geometry as P02.",
     ["Overlays P02: alpha mean absolute difference ≤ 2/255 after matting.",
      "About 40% darker, with a sunken groove along the upper and left inner edges."]),
    ("P05", "key-face-disabled", "T-FACE-EDIT:disabled", "16:9", "key", ["P02"], False,
     "Same geometry as P02.",
     ["Overlays P02: alpha mean absolute difference ≤ 2/255 after matting.",
      "Near-grey (mean chroma ≤ 8), about half brightness, no inner light or sheen.",
      "A muted `#8B929E` label still reaches 3:1."]),
    ("P06", "key-glow", "T-GLOW", "16:9", "black", ["P01"], False,
     "Rest and selected rim glow, 9-slice. The ring's aspect matches the P01 opening within 3%.",
     ["Ring only. Pure black elsewhere, including the centre (≤ 2/255).",
      "Even brightness around the ring. No sparkles or texture."]),
    ("P07", "jewels", "T-JEWELS", "1:1", "key", ["P09", "P01"], True,
     "Sprites: jewel 12 CSS px (master 48), stud 8 CSS px (master 32), small corner ornament 12 CSS px (master 48).",
     ["Four separate items, none touching each other or the edge.",
      "The unlit jewel shows a small specular dot at the upper left and its brightest colour on the lower-right rim.",
      "The lit jewel keeps its light inside the jewel and setting: the hue-ring test finds 0 key or glow pixels outside.",
      "Stud and ornament still read at 1× (8 and 12 CSS px)."]),
    ("P08", "crest-caps", "T-CAPS:crest", "1:1", "key", ["P09", "P01"], True,
     "Crest shoulders 20–24 CSS px (master 96). They overlay the P01 frame corners.",
     ["Four corner pieces, each painted for its own corner (not mirrored): light from the upper left on all four.",
      "The shoulders project past the band, giving the primary button its silhouette."]),
    ("P09", "keep-caps", "T-CAPS:surface", "1:1", "key", [], True,
     "Surface corner caps 48 CSS px (master 192, minimum 96 clean). **Material anchor**: generate first. The accepted pick becomes a reference for every later part.",
     ["Strictest part. The reviewer compares it side by side with the concept's frame corners.",
      "Four corner pieces, each painted for its own corner, light from the upper left on all four, band stubs cut off square.",
      "Inner lip and dark groove present. Every motif listed for this race's caps is present and readable at 1×.",
      "No text, runes, crests or familiar game emblems."]),
    ("P10", "keep-run-h", "T-RUNS-H", "16:9", "key", ["P09"], True,
     "Surface band 20 CSS px (master 80 thick, minimum 40). Period ≥ 128 CSS px after periodisation.",
     ["Two bands running full-bleed from the left edge to the right edge.",
      "Constant cross-section. The upper band is lit on top, the lower band in shadow.",
      "No hardware: the alpha-profile bump test finds none.",
      "A period is found with a seam jump ≤ 3/255."]),
    ("P11", "keep-run-v", "T-RUNS-V", "9:16", "key", ["P09", "P10"], True,
     "Same as P10, vertical.",
     ["Two bands running full-bleed from the top edge to the bottom edge, the grain vertical.",
      "The left band is lit on its left face, the right band in shadow.",
      "No hardware. Matches the P10 cross-section and materials."]),
    ("P12", "keep-shade", "T-SHADE", "16:9", "white", [], False,
     "Inner shade, 9-slice with fill, band 32 CSS px, used with `multiply`.",
     ["Pure white outside the rectangle and in the centre (≥ 253/255).",
      "Darker along the top and left inside edges. Smooth falloff with no lines.",
      "No colour (mean chroma ≤ 4)."]),
    ("P13", "stone-fill", "T-FILL:fill", "1:1", "key", ["P09"], True,
     "Tile 256 CSS px. Native master about 900 px (≈ 3.5×) with bleed for healing. Below 512 px clean is rejected.",
     ["After flattening: mean luminance ≤ 18%, p5–p95 spread ≤ 10 points, RMS contrast ≤ 0.10.",
      "Light text reaches 4.5:1 against the 95th-percentile lightest pixel.",
      "The 3×3 mosaic shows no visible repeat (secondary autocorrelation peak ≤ 0.35)."]),
    ("P14", "paper-fill", "T-FILL:paper", "1:1", "key", ["P09"], True,
     "Tile 256 CSS px. Same sizing as P13. **Light fill**: dark text.",
     ["After flattening: mean luminance ≥ 70%, p5–p95 spread ≤ 10 points, RMS contrast ≤ 0.10.",
      "Ink `#281C12` and dark gold `#774100` reach 4.5:1 against the 5th-percentile darkest pixel.",
      "No vignette, stains or writing."]),
    ("P15", "plaque", "T-PLAQUE", "16:9", "key", ["P09"], True,
     "Title plaque, 3-slice: height 40 CSS px, end caps 48 CSS px (masters 192×160).",
     ["Decorated ends. A plain centre that stays uniform along its length (passes the period test).",
      "Nothing written on it, no glyphs."]),
    ("P16", "divider", "T-DIVIDER", "16:9", "key", ["P09"], True,
     "Divider, 3-slice: height 12 CSS px, finials 24 CSS px (master 96).",
     ["A finial at both ends. The shaft is uniform between them."]),
    ("P17", "ornaments", "T-ORNAMENTS", "1:1", "key", ["P09"], True,
     "Ornaments 24–48 CSS px (masters up to 192). The rhythm piece is 16–28 CSS px and matches the P10 band thickness.",
     ["Four separate pieces, none touching.",
      "The rhythm piece is horizontal, sized to sit across the band, and lit from the upper left.",
      "Ornaments painted for one side (left or right) are not mirror copies."]),
]

ORDER = ["P09", "P10", "P11", "P13", "P14", "P01", "P02", "P03", "P04", "P05", "P06", "P07", "P08", "P12", "P15", "P16", "P17"]

RACE_NOTES = {
    "human": [
        "Magenta key on every keyed part: the Human palette has no pink or violet.",
        "No heraldic animals, crowns or lettering. The Crest lancet ears are original pointed diamond flanges, not the familiar spearhead.",
        "The fill is deep navy slate. Saturated cobalt belongs only to the button face and enamel channel, never to a large fill behind body text.",
    ],
    "orc": [
        "Magenta key on every keyed part.",
        "Tusks are generic beast tusks. No faction emblems, no runes.",
        "The P17 tusks are a left and a right painting, never one mirrored.",
        "The fill is charred hide, never planks.",
    ],
    "night-elf": [
        "Yellow `#FFFF00` key on every keyed part, because violet crystals and teal veins appear in caps, runs and ornaments. Leaf tips must stay yellow-green (about `#94C42B`), never pure yellow. If the hue-ring test eats the leaf tips, re-shoot that part on a blue `#0000FF` key.",
        "Top-heavy: the two upper caps are leafy and the two lower caps are rooted (P09).",
        "Moss appears on upper edges only.",
        "No runes, glyphs or faces anywhere, including on stone.",
    ],
    "undead": [
        "Magenta key on every keyed part. The amethyst jewel (P07) sits near magenta: if the hue-ring test finds violet spill, re-shoot P07 on a yellow `#FFFF00` key.",
        "Skulls are original stylised forms at Surface size only (P09), never a seal or emblem. Control-size parts use the stud block.",
        "Green light comes from inside the cracks, never green paint on the surface. No blood or gore.",
        "Cloth hangs below the bottom edge only.",
    ],
}


def subject(part, race):
    tname = part[2]
    key = RACES[race]["key"][0]
    base, _, variant = tname.partition(":")
    t = TEMPLATES[base]
    if base == "T-FRAME-SMALL":
        t = t.replace("{RACE: frame}", end(line("frame (P01)", race)))
    elif base == "T-FACE":
        t = t.replace("{RACE: face}", end(line("face (P02)", race)))
    elif base == "T-FACE-EDIT":
        tr = TREAT[variant].replace("{RACE disabled}", line("disabled", race))
        t = t.replace("{TREATMENT}.", tr).replace("{TREATMENT}", tr)
    elif base in ("T-GLOW", "T-BELLY"):
        t = t.replace("{RACE glow}", line("glow", race))
    elif base == "T-JEWELS":
        t = (
            t.replace("{RACE jewel}", line("jewel", race))
            .replace("{RACE glow}", line("glow", race))
            .replace("{RACE stud}", line("stud", race))
            .replace("{RACE small corner ornament}", line("small corner ornament", race))
        )
    elif base == "T-CAPS":
        slot = "caps: crest (P08)" if variant == "crest" else "caps: surface (P09)"
        t = t.replace("{RACE: caps (surface or crest)}", end(line(slot, race)))
    elif base in ("T-RUNS-H", "T-RUNS-V"):
        t = t.replace("{RACE: run}", end(line("run (P10, P11)", race)))
    elif base == "T-FILL":
        slot = "fill (P13)" if variant == "fill" else "paper (P14)"
        t = t.replace("{RACE fill}", mid(line(slot, race)))
    elif base == "T-PLAQUE":
        t = t.replace("{RACE plaque}", end(line("plaque", race)))
    elif base == "T-DIVIDER":
        t = t.replace("{RACE divider}", end(line("divider", race)))
    elif base == "T-ORNAMENTS":
        t = t.replace("{RACE ornaments}", end(line("ornaments (P17)", race)))
    t = t.replace("{KEY}", key)
    if "{" in t:
        fail(f"unfilled slot in {part[0]} for {race}: {t[t.index('{'):][:40]}")
    return t


def prompt(part, race):
    plate = part[4]
    # Light-only and shadow-only plates get no style block: it describes materials
    # the plate must not contain.
    if plate in ("black", "white"):
        return subject(part, race)
    return style_block(RACES[race]["style"]) + "\n\n" + subject(part, race)


def background(part, race):
    return {
        "key": f"keyed: {RACES[race]['key'][1]}",
        "black": "pure black #000000 (glow plate, no matte, used with plus-lighter)",
        "white": "pure white #FFFFFF (shadow plate, no matte, used with multiply)",
    }[part[4]]


def refs(part, race):
    out = []
    if part[6]:
        out.append(f"concept `{RACES[race]['concept']}`")
    for r in part[5]:
        out.append(f"accepted `{r}`")
    return ", ".join(out) if out else "none"


def write(race):
    r = RACES[race]
    pdir = HERE / "prompts" / race
    pdir.mkdir(parents=True, exist_ok=True)
    byid = {p[0]: p for p in PARTS}
    first = race == "human"
    md = [
        f"# Art v2 pilot: {r['name']} NB3 request",
        "",
        f"**For:** Image Gen Coordinator · **Spec:** `docs/art-v2/art-bible.md` (`{r['style']}`) and `docs/art-v2/pipeline-v2.md` §3, §7 and §8 · **Generated by** `docs/art-v2/gen-requests.py`, so don't edit the prompts by hand: change the spec and regenerate.",
        "",
        ("**Runs first.** Human proves the prompts through the Opus or Neon quality gate. Orc, Night Elf and Undead start straight after Human passes, with no owner wait."
         if first else
         "**Runs after Human passes the quality gate**, in parallel with the other two races. No owner wait. If the Human gate changed a template or block, regenerate this file first."),
        "",
        "## Rules for every part",
        "",
        "- **Model and route:** Nano Banana 3 only, through `tools/agy-nb3.sh` with the `nb3check` gate. Native **1K** only: 1344×756 at 16:9 and 1024×1024 at 1:1 (measured in batch 1). Record the actual size of the first 9:16 image. No upscales, no other model, no conversion of the original JPEG.",
        "- **Candidates:** 3 per part (`c1`–`c3`). Record all three hashes. The gate reviewer picks one or rejects all three. A rejection re-shoots with the reviewer's note, not a silent retry.",
        "- **Prompt file:** `docs/art-v2/prompts/" + race + "/<part>.prompt.txt` holds the exact prompt (style block, blank line, subject). Light and shadow plates have no style block.",
        f"- **References:** pass each as `--ref`. The concept is `{CONCEPT_DIR_MAC}/{r['concept']}` on the Mac (copy at `{CONCEPT_DIR_WARCHIEF}/{r['concept']}` on Warchief). \"Accepted Pxx\" means the gate-approved pick of that part. Never pass game screenshots or reference textures.",
        "- **Order:** " + ", ".join(f"{o} `{byid[o][1]}`" for o in ORDER) + ". P09 is the material anchor and must pass before anything that references it.",
        "- **Naming:** `" + race + "-<part>-c<n>.jpg` in the job folder `warcraftcn-art-v2/" + race + "/`. Keep originals private, out of git.",
        "- **Handover:** the job folder path, the three hashes per part and the wrapper's JSON records. Processing (matte, periodise, slice, encode) and the gate run after delivery.",
        "",
        "Example call:",
        "",
        "```sh",
        f"tools/agy-nb3.sh ~/projects/image-gen/projects/warcraftcn-art-v2/{race} {race}-keep-caps-c1 \\",
        f"  <repo>/docs/art-v2/prompts/{race}/P09-keep-caps.prompt.txt --aspect 1:1 \\",
        f"  --ref {CONCEPT_DIR_MAC}/{r['concept']} --note \"Art v2 pilot {r['name']} P09\"",
        "```",
        "",
        f"## {r['name']} notes",
        "",
        *[f"- {n}" for n in RACE_NOTES[race]],
        "",
        "## Parts",
        "",
        "| # | Part | Aspect | Background | References | Targets |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for o in ORDER:
        p = byid[o]
        md.append(f"| {p[0]} | `{p[1]}` | {p[3]} | {background(p, race)} | {refs(p, race)} | {p[7]} |")
    md.append("")
    for o in ORDER:
        p = byid[o]
        text = prompt(p, race)
        fname = f"{p[0]}-{p[1]}.prompt.txt"
        (pdir / fname).write_text(text + "\n")
        md += [
            f"### {p[0]} · `{p[1]}`",
            "",
            f"- **Aspect:** {p[3]} · **Background:** {background(p, race)} · **References:** {refs(p, race)}",
            f"- **Targets:** {p[7]}",
            f"- **Prompt file:** `docs/art-v2/prompts/{race}/{fname}`",
            "",
            "```text",
            text,
            "```",
            "",
            "**Accept when:**",
            "",
            *[f"- {a}" for a in p[8]],
            "- No halo after matting (hue-ring test 0), no text or glyphs, no cast shadow on the background." if p[4] == "key" else "- No objects, text or texture on the plate.",
            "",
        ]
    (HERE / f"pilot-{race}-request.md").write_text("\n".join(md))


for race in RACES:
    write(race)
print("wrote", ", ".join(f"pilot-{r}-request.md" for r in RACES), "and", len(PARTS) * len(RACES), "prompt files")
