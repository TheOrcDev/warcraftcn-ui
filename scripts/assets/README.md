# Asset tools

Run from the repo root with uv and system Cairo (for the three legacy SVGs). The executable scripts pin Python dependencies independently of the docs app.

```sh
pnpm assets:test
pnpm assets:check
scripts/process-assets /tmp/master.png scripts/assets/sample.json /tmp/frame.webp
```

The test flattens the existing small button onto magenta with 8px padding and processes it twice per codec. The sample recipe fits that 792×255 input. Pass a private sRGB master and your own recipe for real exports. Keep the master and JSON receipt outside the repo.

- Set `size` to encoded width and height, `kib` to the compressed cap and `inset` to vertical then horizontal pixels. Use the planned values in `budgets.csv`.
- Supply each directional crop as left, top, width, height. Reserve twice the target thickness and one full repeat. The processor averages each straight run along its length, keeps oriented corners and leaves the aperture clear. Omit both inset and crops for an ordinary resize.
- Omit `key` for pre-matted sources. Otherwise use a contrasting flat RGB key, a per-channel tolerance and optional `holes` containing interior seed coordinates as [x, y] pairs. Fringe recovery requires a measurable key cast and a matching adjacent foreground sample. Neutral keys only remove connected regions. Inspect edges against black, gray and white.
- Choose PNG or WebP by extension. Capture stdout alongside concept, model, prompt, state and consumers in the private job record.

The checker freezes legacy paths, bytes and SHA-256 in `legacy.csv`. Remove rows as assets retire. A new library ID activates all four race checks. Put exports under `components/ui/warcraftcn/assets/<race>/` and site exports in `public/site/`. Check seams, highlights and silhouette differences visually before approving a kit.

## Phase 1 handoff

For each private JPEG under `~/projects/warcraftcn-art/phase1-batch1/<race>/`, review the matte and record a v1 map with `"key":"#ff00ff"`, measured tolerance, size and cap. Use the eight crops for frames. For opaque tiles use `"crop":[left,top,width,height]` on a clean, seam-matched area at least twice the output size. Keep samples and receipts private.

```sh
batch=~/projects/warcraftcn-art/phase1-batch1
scripts/process-assets "$batch/human/key.jpg" "$batch/human/key.json" "$batch/human/key.webp" > "$batch/human/key.receipt.json"
```

Review decoded edges on black, gray and white. The checker reads the recorded key from each painting CSV in `scripts/assets` and flags key casts and solid white 2×2 highlight plateaus. Re-matte or re-shoot flagged art.

Copy each reviewed four-race set to the library asset paths above. Run `scripts/index-art`, commit the generated CSS index with the exports and run `pnpm assets:check`. Missing sets show Art pending. Incomplete sets fail.

Accent / enamel pairs are Human gold / cobalt, Orc ember / crimson, Night Elf teal / violet and Undead cold green / brass. The accent is the brighter detail and enamel is the face material.

`core.css` declares Tailwind v4’s layer order so component CSS can load before or after Tailwind. Put component styles directly in `@layer components`. The `components.wc2-recipes` sublayer holds shared defaults and generated art, so component styles can override them in either import order. Interaction and accessibility rules stay in `components`. Tailwind utilities can still override normal component declarations.

Import `./styles/recipes.css` and only the IDs used, e.g. `./styles/art/key.css` and `./styles/art/enamel.css`. Each ID imports its four race payloads. Reserve the complete `styles/art.css` index for previews. Put `.wc2` on the outer root and switch `data-wc2-race` on it or any nested provider (human by default, orc, elf/night-elf, undead). Mirror race and `data-wc2-theme` on portal roots.

```html
<button class="wc2-frame" data-recipe="key" data-tile="enamel" data-rule="action">
  <span aria-hidden="true" class="wc2-face"></span>
  <span class="wc2-label">Train</span>
</button>
```

Use field wrappers around native editors, choice with a painted .wc2-mark, surface with optional data-selectable, base for static parts and host with data-feedback (hover, press, selected or disabled) mirrored from its controller. Keep native state, activation guards, error text and forced-color indicators in the component.

## Batch 1 frames

Run from the repo root, with the original race folders and delivery metadata intact.
The second argument is a private working directory outside the checkout.

```sh
scripts/ingest-frames ~/projects/warcraftcn-art/phase1-batch1 ~/projects/warcraftcn-art/work-v1
scripts/index-art --check
pnpm assets:check
```

`batch1.csv` pins the source and output SHA-256 values. Coordinates are left, top,
right and bottom with exclusive ends. The source corner aspect ratio must match
the target inset ratio within 1% (square for all batch 1 frames). Anchor the four corner rectangles inside
`outer` at the recorded width and height. Sample each straight independently,
using a median across its length to keep local hardware out of the repeating
profile. The Undead Well runs lie between the bands. The Undead Panel's chain
is inside UR. Human and Undead Tab top stock comes from the centre plate.

The processor samples JPEG key chroma, follows connected spill and recovers
straight alpha before the linear-light resize. On yellow backgrounds only the
bright connected glow extends the screen. A three-source-pixel spill rim keeps
olive and brown paint opaque. The middle half of every painted cross-section
must decode at alpha 245 or higher. It writes the full-size matte,
private receipt and verified WebP per image. Keep the originals and job records
out of git. After reviewing replacements, update both hashes and copy only
the approved WebPs to the library. Rebuild the CSS with `scripts/index-art`.

### Keep and repeat tiles

The same command processes Keep and the opaque tiles. For tiles, `outer` is a
2× source rectangle and the corner and strip fields are empty. Leave clean
paint outside it on all four sides (96 source pixels for Enamel, 32 for Grain and Paper).
The processor checks this margin for the recorded key, half-offsets each axis
and blends overlapping paint from that swatch across the centre cut in linear
light. It undoes the offset and wraps the filter margin before resizing once.

Check the decoded 3×3 mosaics in the private work directory and the actual
CSS repeats at both densities. Run `scripts/test-assets` to exercise the
offset, unmodified centre pixels, opacity and both key colours.

For Stone the 640×640 crop yields a 320×320 export at 80×80 CSS px.
Use 56px of bleed except on the Orc planks, where 32px stays within the
outer boards. The Orc repeat spans five 128px board intervals, with the
wrap midway through a board. Human source coordinates 136 through 887
including bleed exclude the bevel. Night Elf Stone uses WebP quality 79
to meet the 14 KiB cap.

## Pipeline v2

Use `scripts/ingest-frames --v2 jobs.json /private/stage` with uv and cwebp
(libwebp-utils on Arch, webp on Ubuntu). Run
`scripts/test-parts` for a disposable example. Batch 1 remains reproducible
through the old tools. Never use its profile assembler for new parts.

```json
[
  {
    "race": "human",
    "component": "button",
    "class": "control",
    "kind": "face",
    "id": "key-face-pressed",
    "size": [96, 32],
    "inset": [24, 8],
    "key": "#ff00ff",
    "crops": { "part": { "file": "pressed.jpg", "box": [100, 200, 1060, 520] } }
  }
]
```

- Use one record per export. Supply CSS width and height in size, horizontal
  and vertical slice widths in inset (zero vertical for plaque and divider).
  Optional cuts are two horizontal offsets within a three-slice crop.
  Omit them to derive both end widths from the horizontal inset. Leave
  enough centre stock for seam selection. The processor periodises the
  centre and filters it separately from both ends at each density. Keep
  hardware inside the end caps. The same silhouette check as for runs
  rejects hardware bumps in the centre strip.
  Boxes are source left, top, right and bottom. Paths resolve beside the job.
- For frame replace part with T, B, L and R, optionally UL, UR, BL and BR.
  Give each run extra length for seam selection. For a separate run set
  vertical to true for side paint. Keep lit profiles distinct.
- For cap, ornament, rhythm and jewel isolate one sprite per box. Record
  anchor relative to the source box. The CSV records master coordinates
  after alpha trimming, padding and scaling. Supply bleed in CSS px.
  Set `"trim": false` for a measured crop that must preserve its exact box.
  V2 recovers straight RGB from clean solid paint at translucent edges
  after matting and after each resize. Alpha coverage stays intact.
  Use hard only for rigid pieces. Optional holes are source point pairs on
  each crop. Tolerance defaults to 96. Supply the actual key for the face
  outline and fill contamination checks. Neither interior crop is matted.
  Omit key on black and white plates. Night Elf uses #ff0080 and Undead
  jewels use #00ff00. Other keyed stock uses #ff00ff.
- Optional rhythm gap adds transparent space inside the CSS width of a
  sprite. Use an even gap for equal padding on both sides.
- For fill use a clean even square with 32 px bleed on every side. Masters
  target 4× except when native swatch stock limits them. Never enlarge.
- Inspect private proofs and receipts before copying parts-v2.csv and public
  files. Keep the staging directory outside the repository.
