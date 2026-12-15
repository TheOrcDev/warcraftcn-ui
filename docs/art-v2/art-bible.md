# Warcraftcn Art Bible v2

**Status:** draft for review · 15 December 2026 · branch `art-v2/spec` off `rebuild/next` 044e215
**Replaces:** the per-race `STYLE-v1.md` blocks in `warcraftcn-art/phase1-batch1/<race>/` and the "Style bible" paragraph of `docs/rebuild-plan.md` wherever they conflict.
**Companion:** `docs/art-v2/pipeline-v2.md` covers parts, generation, processing, delivery, CSS layering, the quality gate and the pilot.
**Research:** builds on `docs/research/wc3-ui-research.md` and the Neon asset-level study `docs/research/wc3-art2-research.md` (folded in. §7 lists what was adopted and what was not).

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
| Depth | None: the box is texture plus a thin line | The planes of §3.2: recessed fill, inner shade, contact trench, inner lip, band, caps and ornaments. Plus glow planes on interactive parts |
| States | CSS white overlay and CSS filters | Painted state overlays (glow, lit jewel, pressed face). Filters only as a measured fallback for Disabled |
| Race identity | Mostly hue | Silhouette, construction and motifs. Must pass the grayscale test (§6) |

## 3. Shared rules for every race

### 3.1 Size classes (CSS px at 1×)

The art is painted for the size it shows at. Every part belongs to exactly one class. The pipeline encodes 1× and 2× from 4× masters.

| Class | Used by | Band (edge run thickness) | Corner cap | Ornament overlays | Smallest readable motif |
| --- | --- | --- | --- | --- | --- |
| **Hero** | Dialog, Sheet, home campaign panel | 24–34 | 48–80 | 24–64, may overhang 16 outside | 6 px |
| **Surface** | Card (Keep), Alert, Panel-heavy menus | 16–24 | 36–56 | 16–48, may overhang 12 | 5 px |
| **Panel** | Tabs panel, Popover, Dropdown, Tooltip-large | 12–16 | 28–40 | 12–24, overhang ≤ 6 | 4 px |
| **Control** | Button (Key/Crest), Tab, Well (Input, Textarea), Select | 6–8 | 14–20 | 8–16 jewels and studs, no overhang | 3 px |
| **Micro** | Tag, Tip, Rail, Socket, Checkbox, Radio | 3–4 | 8–12 | none or one 6–8 stud | 2 px |

Smallest readable motif means the smallest feature that must stay visible at 1× (a rivet, a jewel facet, a leaf). Anything smaller is simplified in the painting, not left for the downsampler to blur. The band ranges follow the research's measured proportions: a dialog rim is 7–10% of the panel's narrowest side, a heavy hero rim 10–14%. Caps are 2–2.5× the band, heavier than the game's 1.5×, because the approved concepts carry bigger corner ornaments.

### 3.2 Light, depth and planes

- **One light direction for everything:** the key light comes from the upper left (about 135° screen angle). Upper and left outer faces carry the highlight. Lower and right faces carry the crevice shadow. Brief every part with this light, including fills, which take a soft upper-left falloff and never a centre hotspot.
- **Light temperature per race:** Human has a cool steel-blue key with a faint warm hearth bounce (`#9E350C`, 10–18%) in the lowest crevices. Orc has a warm key with an ember bounce. Night Elf has a cool moonlit key. Undead has a pale key with a faint green-violet bounce from its own glowing cracks. Highlights lean warm and shadows lean cool (indigo, olive-bronze, purple-umber), never neutral grey.
- **Planes, back to front:** (1) recessed fill, (2) painted inner shade cast by the frame onto the fill, (3) **contact AO trench**, a 1–3 CSS px near-black line (L* 8–15, measured at `#202020` in the reference) between the inner lip and the band, (4) inner lip, a thin bright line around the opening in the race's own material (Human gold, Orc dark iron, Night Elf moon-silver, Undead olive-bronze or bone), (5) the frame band, (6) silhouette overhang, corner caps and ornaments, (7) glow and state overlays, (8) text. Planes 3–5 are painted into the runs and caps. Every Surface, Panel or Hero part shows planes 1 to 6. Controls show 1, 3, 4, 5 and 7, plus jewels from 6.
- **Value tiers:** metal and gem highlights at 80–95% luminance, the structural material at 25–55%, and the recessed fill dark and calm: mean luminance ≤ 18%, and a 5th–95th percentile spread ≤ 10 points in the text zone. The game's own fills measure 3–13% mean with a 5–6 point spread. Batch 1 collapsed all three tiers into the middle.
- **Matte and specular discipline:** stone, timber, bark, bone, leather, cloth and parchment are dry matte. Sharp specular glints belong only to thin metal fillets, chamfered steel edges, rivet domes, jewels and enamel faces.
- **Contact AO:** every overlapping piece (rivet, fillet, leaf, stud, lashing, bone) sits in a tight 1–3 px near-black occlusion pocket. Without it, ornaments look like stickers.
- **Wear law:** exposed outer edges polish brighter and cleaner. Sheltered crevices collect grime, soot, moss or verdigris. Never the reverse.
- **Highlights:** at most 2% of a part's pixels near white (L* > 92). The rest of the bright metal sits in the L* 60–85 band. Over-bright plateaus read as plastic.
- **Bevel ratio:** the highlight edge is about one sixth of the band thickness, and the shadow crevice about one quarter. Bevels are hard-edged planes with decisive value steps, not airbrushed pillows. All parts of one kit share this ratio.
- **Silhouette breaks only at anchors:** the outer outline breaks at corners, top-centre keystones and deliberate overhangs. The inner content edge stays straight and clean, and no ornament enters the text area.

### 3.3 Detail density and texture scale

- **Density:** each 32 × 32 CSS px of frame band holds one or two readable features (a joint, a chip, a strap, a grain line). Never zero, which reads as a stripe. Never more than four, which reads as noise.
- **Fills:** one tile is at least 256 × 256 CSS px for Surface and Hero fills and 128 × 128 for Panel and Control faces. The tile's central 70% is the text zone. Its RMS luminance contrast is at most 0.10, and no feature there contrasts more than 12% with its surroundings. Character (cracks, moss, grain) sits outside the text zone or is very low contrast.
- **Wood grain, stone courses and bark furrows follow the run direction** (along the beam). Fills don't share the frame's grain direction. The Orc fill is hide or charred board, not a wallpaper of horizontal planks.
- **Material scale follows the band:** ashlar blocks are 2.2–3× as long as the band is thick. Rivets are 30–40% of the band width. A timber plank shows 3–5 bold fibres across its width, never a noisy photo grain. Miniature bricks and giant blurry grain both fail.
- **Chunky over intricate:** fine "filigree soup" turns to grey static at UI size. Every bevel edge must still read at 50% downscale of the 1× file.

### 3.4 Colour on top of the art

- Command labels: gold `#FFCC00` at rest, white `#FFFFFF` on hover, pressed and selected, muted `#8B929E` when disabled. Body text `#F3F4F6`, headings gold in Marcellus.
- On light fills (Paper), text switches to the plan's light-surface colours: ink `#281C12` for body and dark gold `#774100` for headings. They get their own contrast check against the darkest pixels of the fill (pipeline §7.1). Paper never carries light text.
- Each race tints shadows, not text. Text colours are the same in all four kits, so the API and a11y contracts don't change.
- Text contrast is measured against the 95th-percentile lightest pixel of the actual fill in the text zone: ≥ 4.5:1 for body and ≥ 3:1 for large text. A fill that fails gets darker in the painting. Never add a CSS scrim.
- Labels get a 1 px dark text shadow `rgba(0,0,0,.65)`. That is typography, not drawn art.

### 3.5 Glow model (all races)

| State | Rim glow (painted, additive) | Jewel or accent | Face |
| --- | --- | --- | --- |
| Rest | On at 35% | Dim, lit from within | Rest face |
| Hover (fine pointer) | 70% | Lit | Rest face, unchanged, plus the painted **belly glow** (a soft elliptical cloud of race light over the face centre) fading in to 100% |
| Pressed | 55% | Lit | Pressed face (painted 35–45% darker, top-left cushion turned into a sunken trench), label and face down 1.5 px, frame fixed |
| Selected, active or armed | 100% plus Spark | Fully lit | Selected face (brighter) and white label |
| Disabled | Off | Unlit, cold | Disabled face, flat charcoal. Small controls (Checkbox, Radio, tick) turn their trim to pewter `#8C9096`. Buttons and Tabs dim their trim. The pilot decides whether they go fully pewter |
| Invalid (fields) | Race warning rim at 80% (§4 per race) | n/a | Rest |
| Focus-visible | Unchanged. The system 2 px focus outline sits above all art | — | — |

Each glow is painted once per race on pure black: the rim glow as a 9-slice ring, the belly glow as one stretched sprite. CSS sets only their opacity and the `plus-lighter` blend. As in the game, hover adds light on top of the unchanged face rather than swapping the face texture.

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

- **Light:** cool steel-blue key with warm gold glints, and a faint warm hearth bounce in the lowest stone crevices. Enamel reflects a crisp horizontal sheen band near the top.
- **Density:** medium. Order comes from repetition: regular courses, evenly spaced rivets.
- **Texture scale:** ashlar blocks 48–96 CSS px long in Surface bands. The slate fill grain is fine (2–4 px features).

| Motif | Where | Class and layer |
| --- | --- | --- |
| Monolithic stepped L-capstone with brass shoulder and a cobalt jewel (no weak mitre seam) | Every frame corner | Cap, Surface/Panel/Control |
| Gold filigree bracket (inner corner) | Inner corner of Surface and Hero apertures | Ornament overlay |
| Brass rivet pair on a small steel plate | Corner caps. Along Surface runs about every 96–128 px | In cap, and a rhythm overlay (never painted into the run) |
| Pointed steel lancet-ear finial flanked by two tiny rivets (original diamond or shield ear, not the familiar spearhead) | Crest button ends, dialog header flanks | Crest cap |
| Crenellated merlon steps on the top edge | Hero only (Dialog, home panel) | In the Hero top run |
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

> Original hand-painted fantasy strategy game interface art in the classic early-2000s real-time-strategy style, a strictly flat orthographic front-on 2D game UI asset with zero perspective. Chunky readable painterly planes and hard-edged deliberate brushwork. Locked directional key light from the upper left: upper and left bevels catch crisp highlights, lower and right faces fall into deep cool crevice shadow, and every overlapping piece sits in a tight dark contact shadow. Human kingdom fortress style: symmetric, orderly, stepped square forms. Materials: chunky dressed blue-grey ashlar stone with chipped edges and pitch-black mortar joints, dry matte, with a faint warm hearth glow in the lowest crevices; hammered dark steel plate; antique gold and brass trim with hard planar facets; glassy cobalt-blue enamel; small cobalt cabochon gems in gold bezels; dome rivets. Sharp specular glints only on the gold, steel edges and gems. Palette: stone grey #464A52 with highlights #7E848F, gold #D4A338, cobalt #2563EB, deep navy slate #121721. Restrained wear, bright polished edges, darker grime in crevices. No text, letters, runes, numbers, crests, logos, heraldic animals, insignia, characters, watermarks or cast shadows on the background.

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
| Crossed rawhide X-lashing | Corner caps, and beside each rhythm band | Cap and rhythm overlay |
| Iron band with a single spike, wrapping the beam | Along Surface and Panel runs, 1 per 120–200 px | Rhythm overlay (never painted into the run) |
| 45° iron or timber gusset inside the inner corner | Inner corners of Surface and Hero apertures | Ornament overlay |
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

> Original hand-painted fantasy strategy game interface art in the classic early-2000s real-time-strategy style, a strictly flat orthographic front-on 2D game UI asset with zero perspective. Chunky readable painterly planes and hard-edged deliberate brushwork. Locked warm directional key light from the upper left: upper and left bevels catch highlights, lower and right faces fall into deep purple-brown crevice shadow with a faint ember bounce, and every overlapping piece sits in a tight dark contact shadow. Orc war-camp style: brutal, hand-built, asymmetric. Materials: rough-hewn dark umber timber beams painted with bold sweeping grain strokes, notched edges and sparse red ochre war-paint streaks, dry matte; black hand-hammered iron brackets and bands with faceted pyramid bolts crushed into countersunk wood and short spikes; coarse tan rawhide X-lashings; matte bleached bone tusks with fibrous strokes and olive-taupe shadows; charred hide. Sharp specular glints only on iron edges and bolt facets. Palette: timber #4A3524 with highlights #78583D, iron #2F2A27, leather #582E1F, bone #D8C9A8, war-paint crimson #C53030, ember glow #FF7A3D. Heavy wear, bright worn iron edges, darker grime in crevices. No text, letters, runes, numbers, emblems, logos, insignia, characters, watermarks or cast shadows on the background.

### 4.3 Night Elf: moonlit grove (`nightelf-ui-kit-4`)

- **Concept anchor:** `nightelf-ui-kit-4`. Pale mossy stone slabs as the base course, living bark roots twisting over them, tendril vines with small leaves, moss tufts, moon-silver leaf-guard corners with violet crystals, a teal-violet glow.
- **Construction:** organic over architectural. The structure is a stone course (repeatable), and the life on top is bark, vines and leaves (unique ornaments). Corners are silver leaf guards with a crystal. Vines run along the edge but loop back into themselves within one repeat unit.
- **Vertical gravity:** the frame is top-heavy. Leaves and moss crown the top edge and the two upper caps. Lower down they thin out into twisted roots that grip the stone at the two lower caps, with a carved spiral keystone at bottom centre on Hero frames. So UL/UR caps (leafy) and BL/BR caps (rooted) are different paintings, not one design repeated four times.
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
| Moss tuft | Top edges only (gravity), about every 96–160 px | Rhythm overlay on the top edge |
| Gnarled root gripping the stone | The two lower caps | Cap (BL/BR) |
| Carved spiral stone keystone | Bottom centre of Hero frames | Ornament overlay |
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

> Original hand-painted fantasy strategy game interface art in the classic early-2000s real-time-strategy style, a strictly flat orthographic front-on 2D game UI asset with zero perspective. Chunky readable painterly planes and hard-edged deliberate brushwork. Locked cool moonlit key light from the upper left: upper and left bevels catch soft silver highlights, lower and right faces fall into deep shadow, and every overlapping leaf, root and guard sits in a tight dark contact shadow. Ancient night elf grove style: organic and graceful, living wood grown over old stone, heavier with leaves at the top and with roots at the bottom. Materials: weathered pale grey-green carved stone slabs, dry matte; deeply furrowed warm-brown living bark in stepped plates with sunlit upper-left bevels; twisting vines with hand-painted serrated leaves showing clear midribs and sunlit yellow-green tips; olive moss on upper edges only; polished moon-silver leaf-shaped guards; faceted violet and teal crystals with a soft inner glow. Sharp specular glints only on the silver and the crystals. Palette: stone #696253, bark #3A2D1F, moss #4F7A28, silver #A2AFBB, teal glow #14B8A6, violet #8B5CF6. Gentle wear. No text, letters, runes, numbers, glyphs, logos, insignia, characters, faces, watermarks or cast shadows on the background.

### 4.4 Undead: bone crypt (`undead-ui-kit-3`)

- **Concept anchor:** `undead-ui-kit-3`. Cracked dark crypt stone, long bones laid along the edges, skulls and clawed bone fingers at the corners, rusted chains draped across, tattered grey-blue cloth hanging from the edges, fel-green cracks and a green-violet plague glow.
- **Construction:** heavy and broken. Angular stone slabs with cracked, chipped corners. Bones bound to the frame with iron, chains slung diagonally. Silhouettes break with claws, skull crowns and torn cloth hanging below the bottom edge.
- **Materials:** blue-black cracked crypt stone, pale bleached bone, pitted rusted iron and chain, corroded olive-bronze trim with verdigris in the recesses (distinct from Human's bright gold), tarnished brass pyramid studs, deep amethyst cabochons, tattered cloth, fel-green and violet magical light seeping from cracks.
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
| Inward-curving bronze or bone talon (top corners), upward spur (bottom corners) | Panel corners, and behind the Surface skull caps | Cap |
| Oval amethyst cabochon in a bronze talon setting | Button corner jewel, Radio orb, Switch orb | Jewel sprite |
| Long bone laid along the edge | Surface runs, continuous, cut where it hides under a rhythm clamp | In run |
| Iron bone-clamp with a brass pyramid stud | Along Surface runs about every 120–180 px | Rhythm overlay (never painted into the run) |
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

> Original hand-painted fantasy strategy game interface art in the classic early-2000s real-time-strategy style, a strictly flat orthographic front-on 2D game UI asset with zero perspective. Chunky readable painterly planes and hard-edged deliberate brushwork. Locked pale directional key light from the upper left: upper and left bevels catch crisp highlights, lower and right faces fall into deep cold crevice shadow, and every bone, chain and stud sits in a tight dark contact shadow. Undead crypt style: heavy, broken, macabre but not gory. Materials: fractured matte blue-black crypt stone with sharp angular V-grooves and chipped corners; pale bleached bones and original stylised skulls painted with fibrous strokes and olive-taupe shadows, matte; pitted rusted iron bands and chains; corroded olive-bronze trim with verdigris in the recesses; faceted pyramid-cut tarnished brass studs; oval deep-amethyst cabochons; tattered grey-blue cloth; eerie fel-green and violet light glowing from inside cracks, a small bright core with only local spill. Sharp specular glints only on brass facets, bronze edges and gems. Palette: stone #2A2C33 with highlights #525663, bone #C9BE9E, iron #453A34, brass #A68A4B, cold green glow #4ADE80, violet #8F6EBA. Heavy wear. No text, letters, runes, numbers, seals, emblems, logos, insignia, characters, blood, gore, watermarks or cast shadows on the background.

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

Source: `docs/research/wc3-art2-research.md` (Neon, 15 December 2026). It independently reaches the same diagnosis: single-stroke frames, flat fills, stretched or median edges and CSS-only states read as cheap. Changes made to this bible are listed below. The style blocks are still unreleased, so they stay at v2.

**Adopted:**
- The five-layer frame (overhang, band, contact AO trench, inner fillet, recessed fill) → §3.2 planes, with the AO trench as its own plane.
- The 3-tier value separation and the ≤ 15% interior variance rule → §3.2 and the quality gate.
- Matte versus specular discipline, universal contact AO, the wear law and hard-edged planar bevels → §3.2 and every style block.
- Measured proportions: dialog rim 7–10% of the narrowest side, hero 10–14% → Surface and Hero bands lowered to 16–24 and 24–34 px (§3.1).
- Material scale (ashlar 2.2–3× the band, rivets 30–40% of the band, 3–5 fibres per plank) and "chunky, not intricate" → §3.3.
- Hardware-free runs: no discrete hardware is painted into a run. The game does put hardware on its runs (it tiles whole tiles), but `border-image` would clip it at arbitrary widths. Recurring hardware (Orc bands, Human rivet plates, Undead clamps, Night Elf moss tufts) is now a separate rhythm overlay, spaced by CSS without clipping (pipeline §6).
- Hover as an additive belly-glow sprite on top of the unchanged face. Pressed darkens 35–45% and sinks the cushion. Disabled also turns the trim to pewter → §3.5.
- Night Elf vertical gravity (leaves above, roots below, different upper and lower caps) → §4.3.
- Human lancet-ear finial for Crest, monolithic L-capstone, hearth bounce, Hero-only merlons → §4.1.
- Orc X-lashing and inner corner gussets → §4.2. Undead olive-bronze, amethyst cabochons and talons → §4.4.
- Prompt vocabulary: "strictly flat orthographic front-on 2D game UI asset, zero perspective", "chunky readable painterly planes", "hard-edged deliberate brushwork", contact shadows, and the matte and specular wording. Banned words: no pixel counts, no "transparent background", no "hyper-detailed", "intricate", "photorealistic" or "glossy" on matte materials, and no franchise names.
- Cabochon refraction: a small specular dot at the top left, with the internal colour brightest on the lower-right rim → jewel prompts (pipeline §8).

**Claims checked against the references** (`docs/research/wc3-refs/art2/`, looked at and measured locally, never used as model input):

| Claim | Check | Result |
| --- | --- | --- |
| 8-tile edge strips, 512×64 (EscMenu) and 1024×128 (Cinematic and tooltip) | `magick identify` on all 9 border files. Tiles in the order L, R, T, B, UL, UR, BL, BR | **Confirmed** |
| Five layers on every panel, with a gold inner fillet | Viewed all 8 race borders | **Partly.** Only the Human EscMenu border has the gold fillet. Orc ends in timber with iron bosses, Night Elf in ivy over bark, Undead in bronze relief, and none of the Cinematic borders has a fillet. → The bible keeps an inner lip on every kit because all four concepts show one, but in each race's own material (Human gold, Orc dark iron, Night Elf moon-silver, Undead olive-bronze or bone). |
| AO trench 2–3 px of pure `#050608` | Pixel profile across the Human EscMenu left tile | **Width confirmed, value not.** The trench is 2 px of `#202020` (about 13% luminance), between the stone and a 4 px gold fillet. → §3.2 now says near-black, L* 8–15. |
| Interior shading | Same profile | **Additional finding.** The game paints a soft 6 px black alpha shadow falling inward from the fillet onto the content, plus a 6 px outer drop shadow. This is the same job as the v2 inner shade (white plate, multiply). |
| No discrete hardware on straight runs | Orc EscMenu L, R, T and B tiles | **Contradicted.** Every Orc straight tile has a square iron boss in the middle, repeated per 64 px tile. The engine tiles whole tiles, so nothing gets clipped. → The v2 rhythm pieces (`space` repeat) give the same look without clipping. Runs themselves stay hardware-free. |
| Orc Cinematic splits materials: iron girders top and bottom, timber posts left and right, 45° gussets | Viewed `border-cinematic-orc` | **Confirmed** (not adopted as default. See below.) |
| Night Elf is top-heavy: ivy on top and upper corners, roots and a spiral keystone at the bottom | Viewed `border-escmenu-nightelf` | **Confirmed** → §4.3 |
| Undead uses bronze relief with bone ridges and amethyst gems (EscMenu), and corner skulls with green eyes (Cinematic) | Viewed both Undead borders | **Confirmed.** The game itself uses corner skulls, so "zero skulls" is about not copying, not about leaving skulls out. |
| Hover is a separate additive glow sprite in the race hue | `states-buttons-*`, column 2: an elliptical glow on black (blue, red, green, violet) | **Confirmed** → §3.5 belly glow |
| Pressed darkens the face | Column 3 | **Confirmed** (darker face, trim unchanged) |
| Disabled turns gold trim to pewter | Column 4 and `states-controls-4races` | **Partly.** The checkbox frame and tick turn silver-grey, and so do some console button trims. The EscMenu button sets keep gold trim around a grey face. → §3.5: trim cools toward pewter on small controls. Buttons dim their trim. The pilot decides. |
| Recessed interior at 5–16% luminance with 12–18% variation | Luminance stats on `bg-escmenu-*` (256×256) | **Darker and calmer than claimed.** Means: Human 3.2%, Orc 4.8%, Night Elf 13.4%, Undead 4.4%. The 5th–95th percentile spread is only 5–6 points. → The quality gate uses mean ≤ 18% (the concept fills are lighter) and a p5–p95 spread ≤ 10 points in the text zone. |
| Buttons: dark jewel-tone faces inside one shared gold chamfered trim | `states-buttons-*` | **Confirmed.** In the game, race identity on these buttons is mostly face hue. v2 goes further on purpose (full per-race frames), as OrcDev decided. |

**Not adopted, with reasons:**
- **CSS or SVG drawing** of hover glows (radial gradients), autocast L-brackets, inset vignette shadows, carved incisions, chamfered micro-rims and scrollbars. This conflicts with the standing NB3-only rule. Each one becomes a painted overlay: the belly glow and rim glow on black, the shade on white, and bracket sprites.
- **Disabled by CSS filter only.** It is kept as a measured fallback, but the painted disabled face comes first.
- **"Zero skulls"** in the Undead master prompt. The approved concept `undead-ui-kit-3` is bone-heavy by decision. Skulls stay as original stylised forms, never a copy of any game seal.
- **Orc horizontal iron girders with vertical timber posts.** A strong idea, but `orc-ui-kit-1` uses timber on all sides. It could become a Hero variant if OrcDev wants one.
- **Jewel-tone button faces** (Orc oxblood, Night Elf jade, Undead amethyst). The concepts set the faces (timber, bark with aurora, slate with fel light). The research's rule that faces stay dark is adopted.
- **Gold focus ring with faction bloom.** Focus colours are a plan contract (`#87DEFF` and `#005983`), outside this bible.
- **The single-frame master prompts in research §6.3.** v2 generates one part family per image (pipeline §3.2). Their vocabulary went into the style blocks.
