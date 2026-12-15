# Warcraftcn Art Bible v2

**Status:** draft for review · 15 December 2026 · branch `art-v2/spec` off `rebuild/next` 044e215
**Replaces:** the per-race `STYLE-v1.md` blocks in `warcraftcn-art/phase1-batch1/<race>/` and the "Style bible" paragraph of `docs/rebuild-plan.md` wherever they conflict.
**Companion:** `docs/art-v2/pipeline-v2.md` covers parts, generation, processing, delivery, CSS layering, the quality gate and the pilot.
**Research:** builds on `docs/research/wc3-ui-research.md`. The Neon art research (`docs/research/wc3-art2-research.md`) had not arrived when this draft was written. See "Research fold-in" at the end.

OrcDev rejected batch 1 as "very ugly". The diagnosis in `pipeline-v2.md` §1 shows why. The batch-1 paintings were usable, but the pipeline flattened them into hairline borders around flat colour, and the briefs never asked for the layered, ornamented build of the approved concepts. This bible defines what the art must look like on screen, at real size, for each race. The pipeline defines how to get it there.

## 1. Settled decisions (carried forward, do not reopen)

- **Four full kits:** Human, Orc, Night Elf and Undead. Each kit gets its own paintings for every part. Never use one shared frame with a different accent colour.
- **Concept anchors:** `human-ui-kit-1`, `orc-ui-kit-1`, `nightelf-ui-kit-4` (mossy stone, living bark, leaves) and `undead-ui-kit-3` (bone-heavy). These are the visual target. Their pixels are never cut out and shipped.
- **Nano Banana 3 only.** All art is real NB3 paint. CSS and SVG never draw frames, bevels, rims, ornaments, glows or marks. CSS places, slices, clips, blends and animates the paintings.
- **Off-state controls glow too.** A control at rest has a living, low glow in its race accent. Hover, selected and armed states raise it. Only Disabled is dead.
- **Warcraft III informs the design but is never copied.** No Blizzard files, traces, insignia, fonts, characters or maps, and never game screenshots as model input.
- **No Cloudflare.**

## 2. What v2 changes, in one table

| Topic | Batch 1 (v1) | v2 rule |
| --- | --- | --- |
| Frame weight | 4–12 CSS px band with tiny corner nubs | Size classes (§3.1). A Card frame is 20–28 px of band with 48–64 px corner caps |
| Straight edges | One-pixel median profile stretched, so wood, stone and metal turned into stripes | Real painted runs that keep grain, chips and highlights. Hardware recurs on a rhythm |
| Ornaments | Cut away so they wouldn't repeat | A separate overlay layer: caps, jewels, clasps, finials, tusks, skulls and leaves |
| Face and fill | Flat swatch tiled at 64–80 px, or a busy plank wallpaper | Recessed fill under a painted inner shade. Large tiles (≥256 CSS px) with a quiet text zone |
| Depth | None: the box is texture plus a thin line | At least four planes: outer frame, inner fillet, recessed fill, ornaments. Plus a glow plane on interactive parts |
| States | CSS white overlay and CSS filters | Painted state overlays (glow, lit jewel, pressed face). Filters only as a measured fallback for Disabled |
| Race identity | Mostly hue | Silhouette, construction and motifs. Must pass the grayscale test (§6) |

## 3. Shared rules for every race

### 3.1 Size classes (CSS px at 1×)

The art is painted for the size it shows at. Every part belongs to exactly one class. The pipeline encodes 1× and 2× from 4× masters.

| Class | Used by | Band (edge run thickness) | Corner cap | Ornament overlays | Smallest readable motif |
| --- | --- | --- | --- | --- | --- |
| **Hero** | Dialog, Sheet, home campaign panel | 28–36 | 64–88 | 24–64, may overhang 16 outside | 6 px |
| **Surface** | Card (Keep), Alert, Panel-heavy menus | 20–28 | 48–64 | 16–48, may overhang 12 | 5 px |
| **Panel** | Tabs panel, Popover, Dropdown, Tooltip-large | 12–16 | 28–40 | 12–24, overhang ≤ 6 | 4 px |
| **Control** | Button (Key/Crest), Tab, Well (Input, Textarea), Select | 6–8 | 14–20 | 8–16 jewels and studs, no overhang | 3 px |
| **Micro** | Tag, Tip, Rail, Socket, Checkbox, Radio | 3–4 | 8–12 | none or one 6–8 stud | 2 px |

Smallest readable motif means the smallest feature that must stay visible at 1× (a rivet, a jewel facet, a leaf). Anything smaller is simplified in the painting, not left for the downsampler to blur.

### 3.2 Light, depth and planes

- **One light for everything:** a warm key light from the upper left at about 45°, with a cool fill from the lower right. Upper and left outer faces carry the highlight. Lower and right faces carry the crevice shadow. Brief every part with this light, including fills, which take a soft upper-left falloff and never a centre hotspot.
- **Planes, back to front:** (1) recessed fill, (2) painted inner shade cast by the frame onto the fill, (3) inner fillet, a thin bright metal or bone or silver line around the opening, (4) the frame band, (5) corner caps and ornaments, (6) glow and state overlays, (7) text. Every Surface, Panel or Hero part shows at least planes 1 to 5. Controls show 1, 3, 4 and 6, plus jewels from 5.
- **Highlights:** at most 2% of a part's pixels near white (L* > 92). The rest of the bright metal sits in the L* 60–85 band. Over-bright plateaus read as plastic.
- **Bevel ratio:** the highlight edge is about one sixth of the band thickness, and the shadow crevice about one quarter. All parts of one kit share this ratio.

### 3.3 Detail density and texture scale

- **Density:** each 32 × 32 CSS px of frame band holds one or two readable features (a joint, a chip, a strap, a grain line). Never zero, which reads as a stripe. Never more than four, which reads as noise.
- **Fills:** one tile is at least 256 × 256 CSS px for Surface and Hero fills and 128 × 128 for Panel and Control faces. The tile's central 70% is the text zone. Its RMS luminance contrast is at most 0.10, and no feature there contrasts more than 12% with its surroundings. Character (cracks, moss, grain) sits outside the text zone or is very low contrast.
- **Wood grain, stone courses and bark furrows follow the run direction** (along the beam). Fills don't share the frame's grain direction. The Orc fill is hide or charred board, not a wallpaper of horizontal planks.

### 3.4 Colour on top of the art

- Command labels: gold `#FFCC00` at rest, white `#FFFFFF` on hover, pressed and selected, muted `#8B929E` when disabled. Body text `#F3F4F6`, headings gold in Marcellus.
- Each race tints shadows, not text. Text colours are the same in all four kits, so the API and a11y contracts don't change.
- Text contrast is measured against the 95th-percentile lightest pixel of the actual fill in the text zone: ≥ 4.5:1 for body and ≥ 3:1 for large text. A fill that fails gets darker in the painting. Never add a CSS scrim.
- Labels get a 1 px dark text shadow `rgba(0,0,0,.65)`. That is typography, not drawn art.

### 3.5 Glow model (all races)

| State | Rim glow (painted, additive) | Jewel or accent | Face |
| --- | --- | --- | --- |
| Rest | On at 35% | Dim, lit from within | Rest face |
| Hover (fine pointer) | 70% | Lit | Rest face plus a painted highlight sweep at 0.28 |
| Pressed | 55% | Lit | Pressed face (painted inverse shading), label and face down 1.5 px, frame fixed |
| Selected, active or armed | 100% plus Spark | Fully lit | Selected face (brighter) |
| Disabled | Off | Unlit, cold | Disabled face, charcoal |
| Invalid (fields) | Race warning rim at 80% (§4 per race) | n/a | Rest |
| Focus-visible | Unchanged. The system 2 px focus outline sits above all art | — | — |

Each glow is painted once per race, on pure black, as a 9-slice rim. CSS sets only its opacity and its `plus-lighter` blend.

## 4. Race kits

Each kit lists: concept anchor, construction, materials, palette, light notes, density, texture scale, motif library, per-state changes, do/don't pairs and the versioned NB3 style block. Hex values come from the approved rebuild palette, checked against samples from the concept sheets (sampled values in brackets).

### 4.1 Human: fortified keep

- **Concept anchor:** `human-ui-kit-1`. Grey dressed ashlar with polished brass corner plates, a cobalt enamel inner channel, gold fillets, and fleur-like gold filigree at the inner corners.
- **Construction:** symmetric, stepped and orthogonal. Corners are square stepped blocks with a brass shoulder plate and two dome rivets. The band is layered from outside in: grey ashlar course, then a brass fillet, then a cobalt enamel channel, then the gold inner fillet.
- **Materials:** dressed grey ashlar (chipped arrises, mortar joints every 64–96 CSS px), hammered steel plate, polished brass and antique gold, glassy cobalt enamel, royal blue cloth for banners.
- **Palette:**

| Role | Hex |
| --- | --- |
| Stone | `#464A52`, highlight `#7E848F` (`#656059`) |
| Gold and brass | `#D4A338`, mid `#AA916C`, shadow `#5C3B0E` |
| Cobalt | `#2563EB`, deep `#203858` (`#25476E`) |
| Fill | navy slate `#121721` to `#1D2F47` |
| Glow | `#4FA8FF` (hover face `#409AD0`) |
| Warning rim | `#E0523A` |

- **Light:** cool steel with warm gold glints. Enamel reflects a soft upper-left sheen band.
- **Density:** medium. Order comes from repetition: regular courses, evenly spaced rivets.
- **Texture scale:** ashlar blocks 48–96 CSS px long in Surface bands. The slate fill grain is fine (2–4 px features).

| Motif | Where | Class and layer |
| --- | --- | --- |
| Stepped square corner block with brass shoulder and a cobalt jewel | Every frame corner | Cap, Surface/Panel/Control |
| Gold filigree bracket (inner corner) | Inner corner of Surface and Hero apertures | Ornament overlay |
| Brass rivet pair | Corner caps. Every third ashlar joint on Surface runs | In cap or run rhythm |
| Pointed hexagonal title plaque (stone with gold border) | Top centre of Card, Dialog and Sheet headers | 3-slice overlay |
| Banner end-caps (grey steel spearhead finials) | Plaque and Divider ends | Ornament |
| Cobalt enamel channel | Between the outer course and the inner fillet on Surface bands | In run |
| Cobalt jewel in a gold bezel | Button corners, Radio orb, Spinner hub | Jewel sprite (rest and lit) |
| Gold tick, gold L-brackets | Checkbox mark, Armed (autocast) | Marks |

- **States:** the cobalt enamel face brightens to sky blue `#409AD0` and the inner rim glows. Selected tabs show a raised bright gold lip. Disabled turns the enamel to slate grey, with no glow.
- **Do / don't:**
  - Do: square steps, symmetric corners, a crisp gold fillet. Don't: round, organic corners or any asymmetry.
  - Do: one jewel per corner, cobalt in a gold bezel. Don't: a jewel on every rivet. Gems are rare.
  - Do: ashlar courses with real mortar joints along the run. Don't: a smooth grey bar with a blue stripe (batch 1).
  - Do: a deep navy fill with faint stone grain. Don't: saturated cobalt as a large fill behind body text.
- **NB3 style block `HUMAN-STYLE-v2`:**

> Original hand-painted fantasy strategy game interface art, early-2000s real-time-strategy style, straight-on orthographic view, crisp painterly detail at high resolution. Warm key light from the upper left at 45 degrees, cool fill from the lower right: upper and left faces carry bright bevel highlights, lower and right faces fall into deep crevice shadow. Human kingdom fortress style: symmetric, orderly, stepped square forms. Materials: dressed grey ashlar stone with chipped edges and mortar joints, hammered steel plate, polished brass and antique gold trim, glassy cobalt-blue enamel, small cobalt gemstones in gold bezels, dome rivets. Palette: stone grey #464A52 with highlights #7E848F, gold #D4A338, cobalt #2563EB, deep navy slate #121721. Readable large shapes with restrained wear. No text, letters, logos, heraldic animals, insignia, characters, watermarks or cast shadows on the background.

### 4.2 Orc: warpath timber and iron

- **Concept anchor:** `orc-ui-kit-1`. Split timber beams with red war-paint streaks, black iron L-brackets with pyramid rivets and outward spikes, leather lashings crossed in X, bone tusks lashed to the sides.
- **Construction:** asymmetric and overlapping. Beams run past each other at the corners (log-cabin joint) and the ends stick out. Iron brackets wrap the joints. Straps and bands recur along the beams on an irregular rhythm. Silhouettes break the rectangle with spikes and tusks.
- **Materials:** split, gouged timber with long grain, black hammered iron, raw leather thong, bleached bone tusk, charred hide or blackened board for fills, red ochre war paint.
- **Palette:**

| Role | Hex |
| --- | --- |
| Timber | `#4A3524`, light `#78583D` (`#604734`) |
| Iron | `#2F2A27`, edge highlight `#5F5851` |
| Leather | `#582E1F` |
| Bone | `#D8C9A8`, shadow `#94785A` |
| Fill | charred hide `#18120E` to `#2B2723` |
| War paint | crimson `#C53030` (`#BB3D25`) |
| Glow | ember `#FF7A3D`, core `#D97706` |
| Warning rim | `#FFB020` |

- **Light:** the same upper-left key light, plus a warm ember bounce on lower edges when glowing.
- **Density:** high at joints, low along runs. Long quiet stretches of grain between heavy hardware.
- **Texture scale:** grain lines 1–3 CSS px wide and 40–120 px long. Iron bands every 120–200 CSS px on Surface runs.

| Motif | Where | Class and layer |
| --- | --- | --- |
| Iron L-bracket with pyramid rivets and an outward spike | Every frame corner | Cap |
| Crossed leather lashing | Corner caps, and next to bands along Surface runs | Cap and run rhythm |
| Iron band with a single spike | Rhythm along Surface and Panel runs, 1 per 120–200 px | Rhythm unit in run |
| Lashed bone tusk | Left and right sides of Card, Dialog and Plaque (one per side, not repeated) | Ornament overlay, overhang |
| Spiked iron boss | Radio orb, Spinner hub, Socket | Sprite |
| Red war-paint slash | Along beams, sparse (≤ 1 per run period) | In run |
| Bone toggle | Slider thumb | Sprite |

- **States:** the face is warm timber at rest with an ember inner glow. Hover is brighter ember. Selected adds a molten-orange rim and a white label. Disabled is ashen grey timber with no glow.
- **Do / don't:**
  - Do: overlapping beam ends and joints that look built by hand. Don't: a mitred picture frame.
  - Do: tusks and spikes breaking the outline. Don't: a tidy rectangle with a brown stroke (batch 1).
  - Do: a dark charred fill behind text. Don't: plank wallpaper behind text (batch 1 Stone).
  - Do: asymmetry in the paint (different strap spacing on each side). Don't: copy the same tusk onto all four sides.
- **NB3 style block `ORC-STYLE-v2`:**

> Original hand-painted fantasy strategy game interface art, early-2000s real-time-strategy style, straight-on orthographic view, crisp painterly detail at high resolution. Warm key light from the upper left at 45 degrees, cool fill from the lower right: upper and left faces carry bright bevel highlights, lower and right faces fall into deep crevice shadow. Orc war-camp style: brutal, hand-built, asymmetric. Materials: split and gouged dark timber beams with long grain and red ochre war-paint streaks, black hammered iron brackets and bands with pyramid rivets and short spikes, crossed raw-leather lashings, bleached bone tusks, charred hide. Palette: timber #4A3524 with highlights #78583D, iron #2F2A27, leather #582E1F, bone #D8C9A8, war-paint crimson #C53030, ember glow #FF7A3D. Readable large shapes, heavy wear. No text, letters, runes, logos, insignia, characters, watermarks or cast shadows on the background.

### 4.3 Night Elf: moonlit grove (`nightelf-ui-kit-4`)

- **Concept anchor:** `nightelf-ui-kit-4`. Pale mossy stone slabs as the base course, living bark roots twisting over them, tendril vines with small leaves, moss tufts, moon-silver leaf-guard corners with violet crystals, a teal-violet glow.
- **Construction:** organic over architectural. The structure is a stone course (repeatable), and the life on top is bark, vines and leaves (unique ornaments). Corners are silver leaf guards with a crystal. Vines run along the edge but loop back into themselves within one repeat unit.
- **Materials:** weathered pale grey-green stone, dark living bark with furrows, olive moss, small leaves, moon silver, violet and teal crystal.
- **Palette:**

| Role | Hex |
| --- | --- |
| Stone | `#696253`, light `#83857B` |
| Bark | `#3A2D1F`, highlight `#6A4A2E` |
| Moss | `#4F7A28` (`#7F7649`) |
| Fill | earthen dark `#2A241E` to `#4F453B` |
| Silver | `#A2AFBB` |
| Glow | moon teal `#14B8A6` / `#82DFD4`, violet `#8B5CF6` / `#7D72BE` |
| Warning rim | `#F472B6` |

- **Light:** the upper-left key light is cooler (moonlight). Glows are teal-to-violet gradients, never a single flat hue.
- **Density:** the highest of the four kits on Surface frames. Leaves and tendrils are allowed to be busy on the frame, never on the fill.
- **Texture scale:** stone slabs 80–160 CSS px. Bark furrows 2–4 px. Leaves 6–12 px on Surface and 4–6 px on Panel. No leaves on Control frames, only moss specks.
- **Key colour:** magenta is fine for bark, stone and silver. Violet crystal and glow work uses a yellow `#FFFF00` or green `#00FF00` key, never magenta (§pipeline 3.4).

| Motif | Where | Class and layer |
| --- | --- | --- |
| Moon-silver leaf guard with a violet crystal | Every corner (Surface to Control) | Cap |
| Twisting bark root over the stone course | Surface and Hero runs, as a seamless rhythm unit | In run (repeat unit) |
| Leaf cluster with tendril | 1–2 per side on Surface and Hero, never mirrored | Ornament overlay, overhang |
| Moss tuft | Top edges only (gravity) | In run and small overlay |
| Teal crystal (faceted, vertical) | Slider thumb, Radio orb | Sprite |
| Glowing teal-violet vein | Inside the inner fillet (calm, continuous) | In run, plus the glow overlay |
| Curled vine scroll | Plaque and Divider ends | Ornament |

- **States:** the face is dark bark-brown at rest with a teal hairline glow. Hover is a teal-violet aurora face. Selected shows a teal lip with a pointed drop. Disabled is grey stone with no glow and no colour in the crystals.
- **Do / don't:**
  - Do: stone underneath, life on top, two clear layers. Don't: an olive stripe with green camo (batch 1).
  - Do: vines that grow along the run and join seamlessly across the repeat. Don't: median-sampled vines that smear into a brown band.
  - Do: moss mainly on top edges. Don't: an even green tint everywhere.
  - Do: a teal-to-violet glow. Don't: a flat teal enamel button (batch 1).
- **NB3 style block `NIGHTELF-STYLE-v2`:**

> Original hand-painted fantasy strategy game interface art, early-2000s real-time-strategy style, straight-on orthographic view, crisp painterly detail at high resolution. Cool moonlit key light from the upper left at 45 degrees, deeper cool fill from the lower right: upper and left faces carry soft silver highlights, lower and right faces fall into deep shadow. Ancient night elf grove style: organic and graceful, living wood grown over old stone. Materials: weathered pale grey-green stone slabs, dark furrowed living bark roots and twisting vines with small leaves, olive moss on upper edges, polished moon-silver leaf-shaped guards, faceted violet and teal crystals with a soft inner glow. Palette: stone #696253, bark #3A2D1F, moss #4F7A28, silver #A2AFBB, teal glow #14B8A6, violet #8B5CF6. Readable large shapes, gentle wear. No text, letters, runes, logos, insignia, characters, faces, watermarks or cast shadows on the background.

### 4.4 Undead: bone crypt (`undead-ui-kit-3`)

- **Concept anchor:** `undead-ui-kit-3`. Cracked dark crypt stone, long bones laid along the edges, skulls and clawed bone fingers at the corners, rusted chains draped across, tattered grey-blue cloth hanging from the edges, fel-green cracks and a green-violet plague glow.
- **Construction:** heavy and broken. Angular stone slabs with cracked, chipped corners. Bones bound to the frame with iron, chains slung diagonally. Silhouettes break with claws, skull crowns and torn cloth hanging below the bottom edge.
- **Materials:** blue-black cracked crypt stone, pale bleached bone, pitted rusted iron and chain, tarnished brass pyramid studs, tattered cloth, fel-green and violet magical light seeping from cracks.
- **Palette:**

| Role | Hex |
| --- | --- |
| Stone | `#2A2C33`, highlight `#525663` (`#504F4C`) |
| Bone | `#C9BE9E`, shadow `#968D76` (`#AA9B7E`) |
| Iron and chain | `#453A34` |
| Brass stud | `#A68A4B` |
| Cloth | `#3E4A52` |
| Fill | crypt `#0D0F14` to `#2B2A2A` |
| Glow | cold green `#4ADE80`, violet `#8F6EBA` |
| Warning rim | `#F87171` |

- **Light:** the upper-left key light is a little desaturated. Green light comes from inside the cracks (emissive), not from outside.
- **Density:** high at corners (skull, claws, chain anchor), medium along runs (bones laid end to end, studs).
- **Texture scale:** bone segments 40–90 CSS px on Surface runs. Stone slabs 100–200 px. Cracks are thin (1–2 px) and sparse.

| Motif | Where | Class and layer |
| --- | --- | --- |
| Skull with clawed bone fingers gripping the corner | Surface and Hero corners | Cap |
| Squared stone block with a pyramid brass stud | Panel and Control corners | Cap |
| Long bone laid along the edge, iron-bound at the ends | Surface runs, as a rhythm unit | In run |
| Slung rusted chain | One diagonal drape per Surface frame (top right or left), never repeated | Ornament overlay, overhang |
| Tattered cloth hanging | Bottom edge of Surface and Hero, 1–2 pieces | Ornament overlay, overhang below |
| Ribcage crest | Plaque top ends, Dialog title | Ornament |
| Fel-green crack glow | Inside cracks in runs and fill edges only | In run, plus the glow overlay |
| Skull ring | Spinner, Avatar portrait frame | Sprite |
| Bone toggle | Slider thumb | Sprite |

- **States:** the face is dark slate with a green crack glow at rest. Hover brings green-violet plague light swirling in the face. Selected is a bright green rim with a white label. Disabled is dead grey stone with the cracks unlit.
- **Do / don't:**
  - Do: bones, skulls, chains and cloth. This kit is bone-heavy by decision. Don't: plain grey stone with a single bone glyph (batch 1 corners).
  - Do: cracks that emit light. Don't: green paint on the surface.
  - Do: torn cloth that breaks the bottom edge. Don't: cloth on all four sides.
  - Do: one skull per corner at Surface size. Don't: skulls at Control size, where they turn into blobs. Use the stud block there.
- **NB3 style block `UNDEAD-STYLE-v2`:**

> Original hand-painted fantasy strategy game interface art, early-2000s real-time-strategy style, straight-on orthographic view, crisp painterly detail at high resolution. Pale key light from the upper left at 45 degrees, cold fill from the lower right: upper and left faces carry bright bevel highlights, lower and right faces fall into deep crevice shadow. Undead crypt style: heavy, broken, macabre but not gory. Materials: blue-black cracked crypt stone with chipped angular corners, pale bleached bones and skulls, pitted rusted iron bands and chains, tarnished brass pyramid studs, tattered grey-blue cloth, eerie fel-green and violet light glowing from inside cracks. Palette: stone #2A2C33 with highlights #525663, bone #C9BE9E, iron #453A34, brass #A68A4B, cold green glow #4ADE80, violet #8F6EBA. Readable large shapes, heavy wear. No text, letters, runes, logos, insignia, characters, blood, gore, watermarks or cast shadows on the background.

## 5. Prompt structure and versioning

Every NB3 prompt is assembled the same way, and the job manifest records the version of each block:

1. `<RACE>-STYLE-v2`: verbatim from §4.
2. `PART-<id>-v1`: the part template from `pipeline-v2.md` §8 (subject, layout on the canvas, isolation and background rule).
3. `<RACE>` subject line for that part (pipeline §8 tables).
4. References: the concept anchor, plus the kit's **material anchor**, the first accepted corner cap for that race. From the third accepted part onward, the closest accepted sibling part also goes in (for example, the Button frame when generating the Button face).

A change to any block bumps its version. Parts generated under an older block version keep their record and are re-reviewed against the new one before reuse.

## 6. Race identity checks (part of the quality gate)

- **Grayscale silhouette test:** render Button and Card for all four races at 1×, desaturated, on mid-grey. A reviewer who hasn't seen the labels names all four correctly.
- **Swap test:** recolour the Orc kit with the Human palette. It must still read as Orc (construction and motifs), not as a "brown Human".
- **Motif checklist:** every part has its required motifs from the race table above, legible at 1×.

## 7. Research fold-in

Pending: `docs/research/wc3-art2-research.md` (Neon). When it lands, check it against §3 (size classes and density), §4 (motif libraries) and §3.5 (state glow model). Record each change as a version bump on the affected style block or part template, with a one-line reason, here.
