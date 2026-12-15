#!/usr/bin/env python3
"""Generate the Art v2 pilot NB3 request files from the spec.

Reads the style blocks (art-bible.md §4-§5) and the part templates and race lines
(pipeline-v2.md §8.3-§8.4), so every prompt matches the spec word for word.
Writes docs/art-v2/pilot-<race>-request.md and docs/art-v2/prompts/<race>/<part>.prompt.txt.

Run: python3 -I docs/art-v2/gen-requests.py
"""

import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BIBLE = (HERE / "art-bible.md").read_text()
PIPE = (HERE / "pipeline-v2.md").read_text()

CONCEPT_DIR_MAC = "/Users/orcdev/.local/share/ghostex/i/warcraftcn-concepts"
CONCEPT_DIR_WARCHIEF = "/home/orcdev/projects/warcraftcn-art/concepts"
HUMAN_P09_C1 = "/home/orcdev/projects/warcraftcn-art/artv2-pilot/human/human-keep-caps-c1.jpg"

KEYS = {
    "magenta": ("flat saturated magenta #FF00FF", "magenta `#FF00FF`"),
    "rose": ("flat saturated hot rose #FF0080", "hot rose `#FF0080`"),
    "green": ("flat saturated green #00FF00", "green `#00FF00`"),
}

RACES = {
    "human": {"name": "Human", "col": 1, "block": "HUMAN", "concept": "human-ui-kit-1.jpg", "key": "magenta"},
    "orc": {"name": "Orc", "col": 2, "block": "ORC", "concept": "orc-ui-kit-1.jpg", "key": "magenta"},
    "night-elf": {"name": "Night Elf", "col": 3, "block": "NIGHTELF", "concept": "nightelf-ui-kit-4.jpg", "key": "rose"},
    "undead": {"name": "Undead", "col": 4, "block": "UNDEAD", "concept": "undead-ui-kit-3.jpg", "key": "magenta"},
}


def fail(msg):
    sys.exit(f"gen-requests: {msg}")


def bible_block(name):
    m = re.search(r"`" + re.escape(name) + r"`(?: \(shared by all races\))?:\s*\n\n> (.+)\n", BIBLE)
    if not m:
        fail(f"block {name} not found in art-bible.md")
    return m.group(1).strip()


def template(name):
    m = re.search(r"\*\*" + re.escape(name) + r"(?::\*\*|\*\*[^\n]*:)\s*\n> (.+)\n", PIPE)
    if not m:
        fail(f"template {name} not found in pipeline-v2.md")
    return m.group(1).strip()


def treatments():
    sec = PIPE[PIPE.index("**T-FACE-EDIT**") : PIPE.index("**T-GLOW**")]
    out = {r.group(1): r.group(2).strip() for r in re.finditer(r"^\| (pressed|disabled) \| (.+?) \|$", sec, re.M)}
    if set(out) != {"pressed", "disabled"}:
        fail("treatment table incomplete")
    return out


def race_lines():
    sec = PIPE[PIPE.index("### 8.4 Race lines") : PIPE.index("### 8.5")]
    rows = {}
    for ln in sec.splitlines():
        if not ln.startswith("| ") or ln.startswith("| Slot") or ln.startswith("| ---"):
            continue
        cells = [c.strip() for c in ln.strip().strip("|").split(" | ")]
        if len(cells) != 5:
            fail(f"race line row has {len(cells)} cells: {ln[:60]}")
        rows[cells[0]] = cells[1:]
    return rows


TEMPLATE_NAMES = [
    "T-FRAME-SMALL", "T-FACE", "T-FACE-EDIT", "T-GLOW", "T-BELLY", "T-JEWELS", "T-SHOULDERS", "T-SHOULDERS-HUMAN",
    "T-CAPS", "T-RUNS-H", "T-RUNS-V", "T-SHADE", "T-FILL", "T-PLAQUE", "T-DIVIDER", "T-ORNAMENTS",
]
TEMPLATES = {n: template(n) for n in TEMPLATE_NAMES}
TREAT = treatments()
LINES = race_lines()
BRUSH = bible_block("BRUSH-v2")


def line(slot, race):
    if slot not in LINES:
        fail(f"race line slot {slot!r} missing")
    return LINES[slot][RACES[race]["col"] - 1]


def sentence(text):
    return text if text.endswith(".") else text + "."


COMMON_M = "No halo after matting (hue-ring test 0 for this part's key, fringe-colour check passes), no text or glyphs, no cast shadow on the background, no enclosed holes showing the key."
COMMON_CROP = "Opaque interior crop: a clean rectangle well inside the painted edge, with no key pixels in it. No text or glyphs."
COMMON_PLATE = "Clean plate: no object, frame, text or texture."

STUB_CHECK = "Stubs are plain band with the race cross-section exactly as the prompt lists it, and no hardware on them. They will match P10 and P11."

# id, part, template, kind, blocks, aspect, refs, targets, accept notes
PARTS = [
    ("P09", "keep-caps", "T-CAPS", "M", "FULL", "1:1", ["concept"],
     "Cap 48 CSS px wide, band 20 CSS px. Master 192 px; minimum 96 px clean (2×). **Material anchor**: it must pass before any part that references it.",
     ["Clean cap width ≥ 96 source px (2× CSS), 192 px target (4×).",
      "Band thickness 35–42% of the cap width, identical at all eight stub ends (± 4%). All four corner blocks the same size (± 4%). No swelling on any corner.",
      STUB_CHECK,
      "The inner opening edges are straight and clean. No ornament passes the inner lip or enters the text zone.",
      "Each cap covers the band thickness plus at least 4 CSS px along both runs, so joints hide under it.",
      "Four corners each painted for their own position (not mirrored), with light from the upper left on all four.",
      "Every motif in this race's cap line is present and readable at 1×. Solid shapes only, no openwork.",
      "Reviewer compares it side by side with the concept's frame corners. Axes 1–5 apply (5 = consistency across the four corners)."]),
    ("P10", "keep-run-h", "T-RUNS-H", "M", "STYLE", "16:9", ["concept", "P09"],
     "Band 20 CSS px (master 80 thick, minimum 40). Period ≥ 128 CSS px after periodisation.",
     ["Two bands, full-bleed from the left edge to the right edge.",
      "Inner edges face the centre: the top band's lower edge and the bottom band's upper edge carry the inner lip.",
      "Constant cross-section, identical to the P09 stubs. Both bands the same thickness (± 4%).",
      "The top band is lit on its outer upper face. The bottom band's outer lower face is in shadow.",
      "No hardware: the alpha-profile bump test finds none.",
      "A period ≥ 128 CSS px is found with a seam jump ≤ 3/255."]),
    ("P11", "keep-run-v", "T-RUNS-V", "M", "STYLE", "9:16", ["concept", "P09", "P10"],
     "Same as P10, vertical. Record the actual 9:16 size on the first image.",
     ["Two bands, full-bleed from the top edge to the bottom edge, the texture running vertically.",
      "Inner edges face the centre: the left band's right edge and the right band's left edge carry the inner lip.",
      "Same cross-section and thickness as P10 and the P09 stubs (± 4%).",
      "The left band is lit on its outer left face. The right band's outer right face is in shadow.",
      "No hardware: the alpha-profile bump test finds none.",
      "A period ≥ 128 CSS px is found with a seam jump ≤ 3/255."]),
    ("P13", "stone-fill", "T-FILL:fill", "F-dark", "BRUSH", "1:1", ["concept"],
     "Tile 256 CSS px. Native master about 900 px (≈ 3.5×) with bleed for healing. Below 512 px clean is rejected.",
     ["Minimum clean crop 512 px.",
      "After flattening: text-zone mean L* ≤ 32, p5–p95 L* spread ≤ 12, no feature > 12% local contrast.",
      "`#F3F4F6` and `#FFCC00` reach 4.5:1 against the 95th-percentile lightest pixel.",
      "3×3 mosaic: secondary autocorrelation peak ≤ 0.35, seam jump ≤ 3/255."]),
    ("P14", "paper-fill", "T-FILL:paper", "F-light", "BRUSH", "1:1", [],
     "Tile 256 CSS px. Same sizing as P13. **Light fill**, dark text.",
     ["Minimum clean crop 512 px.",
      "After flattening: text-zone mean L* ≥ 78, p5–p95 L* spread ≤ 12, no feature > 12% local contrast.",
      "Ink `#281C12` reaches 4.5:1 and dark gold `#774100` (headings, large text) 3:1 against the 5th-percentile darkest pixel.",
      "3×3 mosaic: secondary autocorrelation peak ≤ 0.35, seam jump ≤ 3/255. No vignette, stains or writing."]),
    ("P01", "key-frame", "T-FRAME-SMALL", "M", "FULL", "16:9", ["concept", "P09"],
     "Control frame: band 7 CSS px, corner 18 CSS px, button height 44 CSS px. Master corner 72 px (4×), minimum 36 px clean (2×).",
     ["A complete closed frame. The opening is flat key: no light spill into it.",
      "The band is even. All four corners are the same size and clearly larger than the band.",
      "The straight lengths between corners are at least twice the corner width (enough run to periodise), with texture but no hardware.",
      "The inner lip and the thin dark groove are visible all the way round.",
      "The 7 px band still reads at 1×: large material shapes, no miniature bricks or noise.",
      "Light from the upper left on all four sides. Palette and brushwork match P09."]),
    ("P02", "key-face-rest", "T-FACE", "Face", "BRUSH", "16:9", [],
     "Keep both face ends at native scale and choose the centre mode at the P02 gate (pipeline §4.2). Any native size above 88 px tall (2× a 44 px button) works.",
     ["No frame, border, rivets or symbols. The sheen sits upper left.",
      "Label zone (central 60% × 50%): `#FFCC00` and `#FFFFFF` reach 4.5:1 against the 95th-percentile lightest pixel, p5–p95 L* spread ≤ 20, no feature > 12% local contrast."]),
    ("P03", "key-hover-glow", "T-BELLY", "B", "none", "16:9", ["P02"],
     "Centre the belly glow sprite at the face height and keep its aspect ratio. Low-frequency, any size.",
     ["Pure black more than 10% of the width from the light (every channel ≤ 2/255).",
      "No shapes, frame or texture. The cloud fades out well before its edges.",
      "The brightest 5% are within ±15° of the race glow hue."]),
    ("P04", "key-face-pressed", "T-FACE-EDIT:pressed", "Face", "BRUSH", "16:9", ["P02"],
     "Same plate as P02.",
     ["Plate outline (key-mask bounding box) within 2 source px of P02 on every side.",
      "Mean Y is 55–65% of P02. A sunken groove along the upper and left inner edges.",
      "`#FFFFFF` reaches 4.5:1 across the label zone, including over the moved lower-right sheen."]),
    ("P05", "key-face-disabled", "T-FACE-EDIT:disabled", "Face", "BRUSH", "16:9", ["P02"],
     "Same plate as P02.",
     ["Plate outline within 2 source px of P02 on every side.",
      "Near-grey (mean chroma C*ab ≤ 8), about half brightness, no sheen.",
      "A muted `#8B929E` label reaches 3:1."]),
    ("P06", "key-glow", "T-GLOW", "B", "none", "16:9", ["P01"],
     "Rest and selected rim glow, 9-slice without fill. Keep the ends fixed and periodise the horizontal centre.",
     ["Ring only. Pure black elsewhere, including the centre (every channel ≤ 2/255). No frame drawn.",
      "The ring's aspect matches the P01 opening within 3%.",
      "The brightest 5% are within ±15° of the race glow hue. Even brightness around the ring."]),
    ("P07", "jewels", "T-JEWELS", "M", "FULL", "1:1", ["concept", "P09"],
     "Sprites: jewel 12 CSS px (master 48), stud 8 CSS px (master 32), bead 8 CSS px (master 32).",
     ["Four separate items, none touching each other or the edge.",
      "The unlit jewel shows a small specular dot at the upper left and its richest colour on the lower-right rim.",
      "The lit jewel keeps all its colour inside the opaque setting: zero aura, and the hue-ring test finds 0 pixels outside.",
      "Stud and bead still read at 1× (8 CSS px)."]),
    ("P08", "crest-shoulders", "T-SHOULDERS", "M", "FULL", "16:9", ["P09", "P01"],
     "Left and right end shoulders for the Crest button: 44 CSS px tall (the P01 frame height), 12–16 CSS px wide, outward bleed ≤ 10 CSS px.",
     ["Two pieces, one painted for each end (not mirrored), light from the upper left on both.",
      "Each is as tall as the P01 frame, with a straight inner side that butts against the frame end. Neither collides with a 44 px button's top or bottom.",
      "Material, trim and lip match P01."]),
    ("P12", "keep-shade", "T-SHADE", "W", "none", "16:9", [],
     "Inner shade, 9-slice with fill, band 32 CSS px, used with `multiply`.",
     ["Pure white outside the rectangle and in its centre (≥ 253/255).",
      "Darker along the top and left inside edges, with a smooth falloff and no lines.",
      "No colour (mean chroma C*ab ≤ 4)."]),
    ("P15", "plaque", "T-PLAQUE", "M", "FULL", "16:9", ["concept", "P09"],
     "Title plaque, 3-slice: height 40 CSS px, end caps 48 CSS px (masters 192 × 160).",
     ["Decorated ends, each painted for its own side with the light from the upper left (not mirrored).",
      "A plain dark centre that stays uniform along its length (period test, seam jump ≤ 3/255).",
      "A `#FFCC00` title reaches 3:1 (large text) and `#F3F4F6` 4.5:1 against the 95th-percentile lightest pixel of the central panel.",
      "Nothing written on it, no glyphs."]),
    ("P16", "divider", "T-DIVIDER", "M", "FULL", "16:9", ["concept", "P09"],
     "Divider, 3-slice: height 12 CSS px, finials 24 CSS px (master 96).",
     ["A finial at both ends, each painted for its own side (not mirrored).",
      "The shaft is uniform between them (period test, seam jump ≤ 3/255).",
      "Reads at 1× at 12 CSS px tall."]),
    ("P17", "ornaments", "T-ORNAMENTS", "M", "FULL", "1:1", ["concept", "P09"],
     "Ornaments 24–48 CSS px (masters up to 192). The rhythm piece is 16–28 CSS px.",
     ["Four separate pieces, none touching.",
      "The rhythm piece has the orientation its line asks for (crossing the band, or sitting along a top edge), sized to the P10 band thickness and lit from the upper left.",
      "Pieces painted for one side (left or right) are not mirror copies.",
      "Every piece reads at 1× at its target size."]),
]

RACE_NOTES = {
    "human": [
        "Magenta key on every keyed part: the Human palette has no pink or violet.",
        "No heraldic animals, crowns or lettering. The Crest lancet ears are original pointed diamond flanges, not the familiar spearhead.",
        "Paint uses deep sapphire (`#142D54` to `#203858`), never the web-button blue `#2563EB`.",
        f"**P09 re-shoot:** the first calibration (`c1`, `{HUMAN_P09_C1}`) had the right craft, light and stone but long stubs, pierced filigree and a swollen BR stub. Pass `c1` as a second `--ref` for materials and light only. The prompt fixes the proportions, the solid fleur clasp and the three rivets.",
    ],
    "orc": [
        "Magenta key on every keyed part.",
        "The gate accepted P09 c3 as the Orc material anchor. Keep the short outward spikes and match P10 and P11 to the plain timber at the ends of the stubs.",
        "Tusks are generic beast tusks. No faction emblems, no runes.",
        "The P17 tusks are a left and a right painting, never one mirrored.",
        "The fill is charred hide, never planks.",
    ],
    "night-elf": [
        "Hot rose `#FF0080` key on every keyed part. Nothing in the Night Elf palette sits within 35° of it. Yellow clips moss and leaf tips, red clips the bark, blue clips the violet crystals.",
        "Top-heavy: the two upper caps are leafy and the two lower caps are rooted (P09).",
        "Moss only on upward-facing edges. No runes, glyphs or faces anywhere, including on stone.",
    ],
    "undead": [
        "Magenta key on every keyed part except P07 (jewels), which uses green `#00FF00` because the amethyst sits on magenta's hue-ring edge. Nothing violet or glowing appears in any keyed Undead prompt.",
        "Skulls are original stylised forms at Surface size only (P09), never a seal or emblem. Control-size parts use the stud block.",
        "Fel-green light lives only in the glow plates and the face. Cracks in keyed parts stay dark. No blood or gore.",
    ],
}


def key_for(part, race):
    if race == "undead" and part[0] == "P07":
        return "green"
    return RACES[race]["key"]


def subject(part, race):
    base, _, variant = part[2].partition(":")
    if base == "T-SHOULDERS" and race == "human":
        base = "T-SHOULDERS-HUMAN"
    t = TEMPLATES[base]
    L = lambda slot: line(slot, race)  # noqa: E731
    fills = {
        "{RACE frame}": sentence(L("frame")),
        "{RACE face}": L("face"),
        "{RACE glow}": L("glow"),
        "{RACE jewel}": L("jewel"),
        "{RACE jewel lit}": L("jewel lit"),
        "{RACE stud}": L("stud"),
        "{RACE bead}": L("bead"),
        "{RACE shoulders}": sentence(L("shoulders")),
        "{RACE section}": L("section"),
        "{RACE stubs}": L("stubs"),
        "{RACE caps}": sentence(L("caps")),
        "{RACE run}": sentence(L("run")),
        "{RACE plaque}": sentence(L("plaque")),
        "{RACE divider}": sentence(L("divider")),
        "{RACE ornaments}": sentence(L("ornaments")),
    }
    if base == "T-FACE-EDIT":
        t = t.replace("{TREATMENT}", TREAT[variant].replace("{RACE disabled}", L("disabled")))
    if base == "T-FILL":
        t = t.replace("{RACE fill}", L("fill" if variant == "fill" else "paper"))
    for k, v in fills.items():
        t = t.replace(k, v)
    t = t.replace("{KEY}", KEYS[key_for(part, race)][0])
    if "{" in t:
        fail(f"unfilled slot in {part[0]} for {race}: {t[t.index('{'):][:40]}")
    return t


def prompt(part, race):
    b = RACES[race]["block"]
    blocks = {
        "FULL": [bible_block(f"{b}-STYLE-v2"), bible_block(f"{b}-MATERIALS-v2")],
        "STYLE": [bible_block(f"{b}-STYLE-v2")],
        "BRUSH": [BRUSH],
        "none": [],
    }[part[4]]
    return "\n\n".join([*blocks, subject(part, race)])


def background(part, race):
    kind = part[3]
    if kind == "B":
        return "pure black `#000000` (glow plate, not matted, `plus-lighter`)"
    if kind == "W":
        return "pure white `#FFFFFF` (shadow plate, not matted, `multiply`)"
    k = KEYS[key_for(part, race)][1]
    if kind in ("F-dark", "F-light", "Face"):
        return f"thin {k} border (opaque interior crop, not matted)"
    return f"{k} key (matted)"


def blocks_label(part, race):
    b = RACES[race]["block"]
    return {
        "FULL": f"`{b}-STYLE-v2` + `{b}-MATERIALS-v2`",
        "STYLE": f"`{b}-STYLE-v2`",
        "BRUSH": "`BRUSH-v2`",
        "none": "none (plate)",
    }[part[4]]


def refs(part, race):
    out = []
    references = ["P01"] if race == "human" and part[0] == "P08" else part[6]
    for r in references:
        if r == "concept":
            out.append(f"concept `{RACES[race]['concept']}`")
        else:
            out.append(f"accepted `{r}`")
    if race == "human" and part[0] == "P09":
        out.append("rejected `c1` (materials and light only)")
    return ", ".join(out) if out else "none"


def requests(race):
    if race in ("night-elf", "undead"):
        return [part for part in PARTS if part[0] != "P12"]
    return PARTS


def write(race):
    r = RACES[race]
    pdir = HERE / "prompts" / race
    pdir.mkdir(parents=True, exist_ok=True)
    for old in pdir.glob("*.prompt.txt"):
        old.unlink()
    first = race == "human"
    md = [
        f"# Art v2 pilot: {r['name']} NB3 request",
        "",
        f"**For:** Image Gen Coordinator · **Spec:** `docs/art-v2/art-bible.md` §4–§5 and `docs/art-v2/pipeline-v2.md` §3, §7 and §8 · **Generated by** `docs/art-v2/gen-requests.py`. Don't edit the prompts by hand: change the spec and regenerate.",
        "",
        ("**Runs first.** Human proves the prompts through the Opus or Neon quality gate. Orc, Night Elf and Undead start straight after Human passes, with no owner wait."
         if first else
         "**Runs after Human passes the quality gate**, in parallel with the other two races, with no owner wait. If the Human gate changed a template or block, regenerate this file first."),
        "",
        "## Rules for every part",
        "",
        "- **Model and route:** Nano Banana 3 only, through `tools/agy-nb3.sh` with the `nb3check` gate. Native **1K** only: 1344×756 at 16:9 and 1024×1024 at 1:1 (measured in batch 1). Record the actual size of the first 9:16 image. No upscales, no other model, no conversion of the original JPEG.",
        "- **Candidates:** 3 per part (`c1`–`c3`). Record all three hashes. The gate reviewer picks one or rejects all three. A rejection re-shoots with the reviewer's note, never a silent retry.",
        f"- **Prompt file:** `docs/art-v2/prompts/{race}/<part>.prompt.txt` holds the exact prompt: the blocks listed for the part, then the subject, separated by blank lines.",
        f"- **References:** pass each as `--ref`. The concept is `{CONCEPT_DIR_MAC}/{r['concept']}` on the Mac (copy at `{CONCEPT_DIR_WARCHIEF}/{r['concept']}` on Warchief). \"Accepted Pxx\" means the gate-approved pick of that part. Never pass game screenshots or reference textures.",
        "- **Order:** the order of the table below. P09 is the material anchor and must pass before anything that references it.",
        f"- **Naming:** `{race}-<part>-c<n>.jpg` in the job folder `warcraftcn-art-v2/{race}/`. Keep the originals private, out of git.",
        "- **Handover:** the job folder path, the three hashes per part and the wrapper's JSON records. Processing (matte or crop, periodise, slice, encode) and the gate run after delivery.",
        "",
        "Example call:",
        "",
        "```sh",
        f"tools/agy-nb3.sh <job>/warcraftcn-art-v2/{race} {race}-keep-caps-c1 \\",
        f"  <repo>/docs/art-v2/prompts/{race}/P09-keep-caps.prompt.txt --aspect 1:1 \\",
        f"  --ref {CONCEPT_DIR_MAC}/{r['concept']} --note \"Art v2 pilot {r['name']} P09\"",
        "```",
        "",
        f"## {r['name']} notes",
        "",
        *[f"- {n}" for n in RACE_NOTES[race]],
        *(["- Reuse the accepted Orc P12 c2 Keep shade. Skip P12 generation for this race."]
          if race in ("night-elf", "undead") else []),
        "",
        "## Parts",
        "",
        "| # | Part | Kind | Aspect | Blocks | Background | References | Targets |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for p in requests(race):
        md.append(f"| {p[0]} | `{p[1]}` | {p[3]} | {p[5]} | {blocks_label(p, race)} | {background(p, race)} | {refs(p, race)} | {p[7]} |")
    md.append("")
    for p in requests(race):
        text = prompt(p, race)
        fname = f"{p[0]}-{p[1]}.prompt.txt"
        (pdir / fname).write_text(text + "\n")
        acceptance = list(p[8])
        if race == "orc" and p[0] == "P09":
            acceptance[acceptance.index(STUB_CHECK)] = line("stubs", race) + " The ends match P10 and P11."
        common = {"M": COMMON_M, "B": COMMON_PLATE, "W": COMMON_PLATE}.get(p[3], COMMON_CROP)
        md += [
            f"### {p[0]} · `{p[1]}`",
            "",
            f"- **Aspect:** {p[5]} · **Kind:** {p[3]} · **Blocks:** {blocks_label(p, race)}",
            f"- **Background:** {background(p, race)}",
            f"- **References:** {refs(p, race)}",
            f"- **Targets:** {p[7]}",
            f"- **Prompt file:** `docs/art-v2/prompts/{race}/{fname}`",
            "",
            "```text",
            text,
            "```",
            "",
            "**Accept when:**",
            "",
            *[f"- {a}" for a in acceptance],
            f"- {common}",
            "",
        ]
    (HERE / f"pilot-{race}-request.md").write_text("\n".join(md))


BANNED = re.compile(r"\b(glow|glowing|glows|emissive|luminous|polished|filigree|hearth|aurora light)\b", re.I)


def lint(race):
    """Keyed prompts must not carry emitted light or banned words."""
    for p in requests(race):
        if p[3] in ("B", "W"):
            continue
        text = prompt(p, race)
        hit = BANNED.search(text)
        if hit:
            fail(f"{race} {p[0]}: banned word {hit.group(0)!r} in a keyed or cropped prompt")


for race in RACES:
    lint(race)
    write(race)
print("wrote", ", ".join(f"pilot-{r}-request.md" for r in RACES), "and", sum(len(requests(r)) for r in RACES), "prompt files")
