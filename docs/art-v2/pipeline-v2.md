# Warcraftcn Art Pipeline v2

**Status:** draft for review · 15 December 2026 · branch `art-v2/spec` · rules current as of `rebuild/next` `8449e13`
**Companion:** `docs/art-v2/art-bible.md` sets the look (size classes, light, motifs, style blocks). This document covers the diagnosis, parts, generation, processing, delivery, CSS layering, the quality gate and the pilot.
**Evidence:** `docs/art-v2/art-v2-review.html` shows the screenshots and the probe.
**Research:** `docs/research/wc3-art2-research.md` (Neon) reached the same failure list independently (its §5). Its claims were checked against the reference textures, and the corrections are in art bible §7.

## 1. Diagnosis: why batch 1 looks ugly

Method: built `rebuild/next` 044e215 in a clean worktree and captured `/preview/rebuild/{button,card,tabs,textarea}` for all four races at DPR 1 and 2 in Chromium. Inspected every shipped WebP, the batch-1 JPEGs and `scripts/assets/frames.py`. Then ran one throwaway probe: the same Orc Keep JPEG, reassembled with v2 rules (§2 and §6).

**Short answer:** the paintings were usable. The pipeline and the contracts threw away almost everything that made them look like the concepts, and the briefs never asked for the concepts' layered build.

| # | Candidate | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Tiny frames relative to content | **Main cause** | Keep shows a 12 CSS px band, Key and Well 6 px, Tab 4 px. In the concepts, a card-sized frame is about 30–40 px of band with 60–80 px corner ornaments. The source corner shrinks 15–38× at 1× (`batch1.csv` corner widths ÷ CSS inset). Human Key: 127 source px become 6 CSS px. |
| 2 | Straight edges flattened | **Main cause** | `frames.py` `assemble()` resizes every straight crop to a 1 px cross-section (after a median when `robust`), then stretches it with NEAREST. Wood grain, ashlar joints, bark and bones become parallel stripes. Visible in every 2× corner crop. |
| 3 | Missing ornaments and layering | **Main cause** | Mid-run hardware, tusks, vines, chains and cloth were deliberately cropped out so they wouldn't repeat ("keep local hardware out of the repeating profile"). Batch-1 briefs asked for "no unique ornaments" on runs, and nothing in the pipeline put ornaments back as a separate layer. The concepts' plaques, inner filigree, side tusks, skulls and leaves don't exist anywhere in the kit. |
| 4 | Composition: a box with a texture | **Main cause** | Each component is one frame line plus one tiled swatch. No recessed fill, no inner shade, no inner fillet layer, no ornament plane (the art bible's planes 2, 3 and 6 are missing). |
| 5 | Flat, generic material | **Major** | Enamel faces are near-flat colour: Human `enamel.webp` is 366 bytes for 256×128. Tiles are shown at 64–80 CSS px, so any painterly variation is scaled down 8× and repeats every 64 px. Orc Stone is horizontal plank wallpaper behind text. Night Elf Stone is a high-contrast green camo with a visible repeat. |
| 6 | Per-race identity too weak | **Major (follows from 1–4)** | The batch-1 sources are distinct (tusks, vines, bones are present in the JPEGs). After assembly, all four races are the same thin bar with a small corner nub in a different hue. In grayscale, Button and Tabs are indistinguishable across races. |
| 7 | Off-state glow and states | **Major** | The baked "alive at rest" glow was keyed away or left as a faint halo. Hover is a CSS white `plus-lighter` overlay, Disabled a CSS filter, Selected `brightness(1.28)`. No painted state art reached the screen. Button shows "Art pending" for Crest, Normal, Passive, Disabled and Armed, so the batch looks unfinished. |
| 8 | Matting halos | **Contributing** | Human Key has a blue semi-transparent ring inside the aperture (the baked inner glow, partly keyed). The Orc Key source has an orange glow bleeding into the magenta. The probe shows a magenta fringe wherever a naive key is used. The existing processor's spill recovery is good. The real fix is not baking glows into keyed parts (§3.4). |
| 9 | Resolution and downscaling | **Contributing** | 1K output (1344×756) is not the limit at these CSS sizes: the 4× master was already denser than needed. The waste is that one 1K image covered a whole frame, so the corner got about 130–230 px. Masters are 4× CSS, but the browser downsamples them 4× at DPR 1 inside `border-image` with no per-DPR file. |
| 10 | Typography and colour on top | **Minor** | White Marcellus on saturated flat cobalt or teal reads as a web button, not a command plate. Gold labels exist only on Card. Fine once faces are dark, glassy and shaded (art bible §3.4). |
| 11 | WebP quality and budget compression | **Not a cause** | The four kits ship 18.7, 28.5, 36.9 and 22.1 KB of images (Human, Orc, Night Elf, Undead), against a planned 361 KiB per race. Only Night Elf Stone was pushed to quality 79. The art is small because it is simple, not because the encoder starved it. |
| 12 | Mismatched light direction | **Minor** | Frames are consistently lit from the upper left. Fills carry their own lighting (Orc planks have horizontal shading bands, Night Elf Stone a diagonal) and fight the frame. |

**Probe result:** the same batch-1 Orc Keep JPEG, assembled with 48 CSS px corners, real painted runs repeated with `round` and the tusk and iron band as separate overlays, already reads as an Orc frame. It still falls short of `orc-ui-kit-1` because the source has no recessed fill, inner shade or plaque, and the quick matte leaves a magenta fringe. So both halves need fixing: the assembly (§5, §7) and the briefs (§3, §8).

## 2. Asset taxonomy

One component skin is a stack of separately generated, separately processed parts. Every part has an ID, a size class (art bible §3.1), a layer and a slicing mode.

| Kind | ID pattern | Slicing and repeat | Alpha | Layer | Examples |
| --- | --- | --- | --- | --- | --- |
| **Frame run** | `<recipe>-run-{h,v}` | Edge strip, `border-image` edge, `round` (`round stretch` on Control frames). Translation-invariant: texture but no discrete hardware | Straight alpha | Frame (planes 3–5) | Ashlar course, timber beam, stone plus bark root, bone run |
| **Rhythm piece** | `<race>-rhythm-<name>` | Sprite repeated along an edge with `background-repeat: space`, so copies are never clipped | Straight alpha | Plane 6 | Orc iron band, Human rivet plate, Undead bone clamp, Night Elf moss tuft |
| **Corner cap** | `<recipe>-cap-{ul,ur,bl,br}` | No slice. Fixed size, anchored to the band corner, may overhang | Straight alpha | Ornament (plane 6) | Stepped block, iron L-bracket, leaf guard, skull and claws |
| **Frame joint** | Generated with the runs | 9-slice corners under the caps. Only needs to be continuous | Straight alpha | Frame | Plain mitre of the run |
| **Fill** | `<material>-fill` | Seamless XY tile, ≥256 CSS px (Surface) | Opaque | Fill (plane 1) | Navy slate, charred hide, earthen bark, crypt stone, parchment |
| **Face** | `<recipe>-face-{rest,pressed,disabled}` (Selected is composed, art bible §3.5) | Opaque interior crop with fixed ends and a centre mode set at the P02 gate | Opaque, never matted | Fill (controls) | Enamel, ember timber, aurora, plague slate |
| **Inner shade** | `<recipe>-shade` | 9-slice with `fill`, stretched | Opaque on white, blended `multiply` | Plane 2 | Shadow the frame casts onto the fill |
| **Ornament** | `<race>-orn-<name>` | No slice. Positioned by anchor | Straight alpha | Plane 6 | Tusk, leaf cluster, chain drape, cloth, clasp, boss |
| **3-slice ornament** | `plaque`, `divider` | Left cap, stretchable or repeating centre, right cap | Straight alpha | Plane 6 | Title plaque, divider bar with finials |
| **Jewel and mark sprite** | `<race>-jewel-{rest,lit}`, `stud`, `marks` | Sprite, fixed size | Straight alpha | Plane 6 | Corner jewel, stud, tick |
| **State overlay** | `<recipe>-glow` (rim), `<recipe>-hover-glow` (belly), `spark` | Rim: 9-slice **without** `fill` (the black centre is never painted). Belly: one centred background sprite at the face height, preserving aspect. Spark: sprite | Opaque on black, blended `plus-lighter`, never matted | Plane 7 | Rim glow, belly glow, spark |

Rules:
- **Caps hide joints.** Runs meet in a plain joint under each cap. A cap must cover the band thickness plus at least 4 CSS px along each run. Cross-section matching at the corners is no longer needed.
- **No mirroring of lit parts.** Flipping moves the highlight to the wrong side. Each corner cap and both run profiles (lit top and left, shadowed bottom and right) are painted. Only unlit glows and symmetric shades may be mirrored.
- **Runs are translation-invariant; hardware is a separate rhythm piece.** No discrete hardware (bands, rivets, studs, clamps) is painted into a run. `round` and `repeat` would cut such a piece in half at any width. Recurring hardware is a rhythm piece, laid along the edge by CSS with `space` so whole copies spread evenly. Continuous organic growth (a vine or root that loops back within one period) may stay in the run. Control and Micro sizes use no rhythm pieces.

## 3. Generation

### 3.1 Route and resolution

- **Model:** Nano Banana 3 only, through the Image Gen Coordinator's wrapper (`tools/agy-nb3.sh` with the `nb3check` model gate). Any non-NB3 result is rejected.
- **Native output on the current route:** **1K**: 1344×756 at 16:9 and 1024×1024 at 1:1 (measured in `phase1-batch1/*/manifest.csv`). The agy tool exposes aspect ratio and reference images only: no size and no seed.
- **Highest native NB3 output:** NB3 renders natively at **2K**. The image-gen notes record 300 native-2K images a day on Flow (Ultra), and the parked Vertex route accepts `--size 2K` (`tools/nb3-api.sh`). NB3 is priced at 4K on Vertex, but the wrapper refuses it, and Flow's 4K and 8K downloads are **upscales**, which this pipeline forbids. Flow image work is **paused** and the Vertex route is **parked** until OrcDev reopens them.
- **Decided (15 December 2026):** stay on native **1K**, one part per image, no upscales. 2K is not needed. The gain comes from asking for **one part per image**, not from more pixels. A 1K 2×2 corner sheet gives each cap about 400 source px, enough for a 64 CSS px cap at 4× (256 px) with 1.6× headroom. A 16:9 run sheet gives 1344 px of run per profile.

### 3.2 Canvas layouts (one part family per image)

| Part | Aspect | Layout | Source density at 1K |
| --- | --- | --- | --- |
| Small frame (Control and Micro) | 16:9 | One complete frame, 85% of width, quiet runs | Corner ≈ 150–250 px for a 14–20 CSS px cap (master 56–80 px) |
| Corner caps (Panel and up) | 1:1 | 2×2 grid, one cap per quarter, in its own corner orientation | ≈ 400 px per cap |
| Runs, horizontal | 16:9 (21:9 if the route accepts it) | Two runs (lit top and shadowed bottom), full bleed left to right | 1344 px long, band about 120–180 px thick |
| Runs, vertical | 9:16 | Two runs (lit left and shadowed right), full bleed top to bottom | 1344 px long |
| Fill | 1:1 | One swatch, about 94% of the canvas, a thin even key border | ≈ 960 px swatch → native master of about 900 px (≈ 3.5× a 256 CSS tile) with healing bleed. Below 2× (512 px clean) is rejected |
| Face | 16:9 | One plate, 90% of width | Leave a quiet centre suitable for the race’s P02 mode |
| Inner shade | 16:9 | One soft shadow ring on white | Low-frequency |
| Glow and spark | 16:9 / 1:1 | One rim ring, one belly cloud (hover) or one glint, on pure black | Low-frequency |
| Plaque and divider | 16:9 | One object, 85% of width | Caps ≈ 250 px |
| Ornament sheet | 1:1 | 2×2 grid of separate pieces | ≈ 400 px each |

Use one part family per image, so a reject costs one family. The Image Gen Coordinator generates three candidates per part and keeps the best. Record all three hashes.

Use one candidate per sheet. Only P17 permits independent picks across candidates, and those pieces must share their material and light direction. Record one full source SHA-256 per piece in the manifest. The staged audit matches it against the ingest receipt. P07 jewels, P08 shoulders, P09 caps and each pair of Keep rails must come from a single candidate for that sheet.

The Night Elf kit uses P17 c2 for both leaf clusters and the crescent clasp, and c1 for the moss. The Undead kit uses P17 c6 for the chain and c5 for the cloth, clamp and ribcage.

### 3.3 Seamless tiles and repeatable runs

- **Briefs ask for continuity:** runs "cut off by the image edges with the same cross-section profile along the whole length" and fills with "the same density everywhere, no vignette, no centre hotspot". NB3 doesn't produce exact tiles, so the processor makes them seamless (§4.3). The brief only has to avoid features that can't be healed: vignettes, gradients, unique landmarks.
- **Runs:** the processor searches for a period `L` that minimises the seam error between columns `x0` and `x0 + L` over the whole cross-section, then cross-fades a 24–48 source px zone in linear light. If a run still contains a discrete piece of hardware (a silhouette bump in the alpha profile), the processor rejects it. The brief asked for none.
- **Fills:** keep `tiles.py` (half-offset, heal from the same swatch, wrap, 3×3 mosaic check). Add a **low-frequency flatten** step: divide by a heavy Gaussian blur, re-multiply by the mean, clamp to ±4%. That removes NB3's vignettes and gradients before tiling. Then measure the text-zone RMS contrast from art bible §3.3.

### 3.4 Isolation: key, black or white

| Part kind | Background | Why |
| --- | --- | --- |
| **Matted parts:** small frame, caps, crest shoulders, runs, jewels, plaque, divider, ornaments | Flat key per race (art bible §5): magenta `#FF00FF` for Human, Orc and Undead, hot rose `#FF0080` for Night Elf, green `#00FF00` for Undead jewels | Keyed matte with spill recovery (existing processor) |
| **Black plates:** rim glow, belly glow, spark | **Pure black** `#000000` | Composited with `mix-blend-mode: plus-lighter`. Black adds nothing, so **no matte and no halo** |
| **White plates:** inner shade | **Pure white** `#FFFFFF` | Composited with `multiply`. White multiplies to nothing, so **no matte** |
| **Interior crops:** fills (Stone, Paper) and faces (rest, pressed, disabled) | Thin key border, cropped well inside the painted edge | Opaque, **never matted**. The key never enters the crop, so halo checks don't apply |

**Never bake light into a keyed part.** Batch-1 briefs asked frames to be "alive" with a glow at the inner edge. That glow is semi-transparent over the key and turns into a coloured halo after keying (Human Key, Orc Key). In v2 no keyed prompt and no style block mentions glow, glowing, emitted light, hearth, ember, fel or aurora light. All emitted light comes from the black plates. Lit jewels are painted as a bright opaque core inside a hard-edged opaque setting, with zero aura.

**Experiment (pilot):** two-plate alpha for soft-edged keyed parts (leaves, cloth, chain). Generate the part on black, then edit-by-reference on white with "change only the background". If the plates register within 1 px, alpha = 1 − (white − black)/255 gives exact soft edges. Adopt it only if two of three pilot parts register.

### 3.5 Consistency

- **References per prompt:** the race concept anchor, plus the race **material anchor** (the first accepted cap sheet), plus the nearest accepted sibling (art bible §5). Never game screenshots.
- **State variants by edit:** pressed and disabled faces are generated with the accepted rest face as the only reference and the "reproduce exactly, change only" wording from batch 1. Faces are interior crops, so alignment is checked on the plate outline: the key-mask bounding box matches P02 within 2 source px on every side, and the same crop rectangle is cut from all three.
- **Seeds:** the agy route has no seed control. Repeatability comes from verbatim versioned blocks, references and recorded hashes. Never regenerate an accepted part. Re-shoot only on rejection.

## 4. Post-processing

### 4.1 Matte

Keep the existing processor (`scripts/assets/frames.py` `matte()`: key sampling, connected spill, straight-alpha recovery). Changes:

1. Per-part key from the job manifest (magenta #FF00FF, hot rose #FF0080 (Night Elf) or green #00FF00 (Undead jewels)).
2. Hue-ring test: after the matte, no pixel with alpha > 0.1 within 3 px of the silhouette may have hue within ±25° of the key and saturation > 0.3. Fail means re-matte, then re-shoot. For Night Elf hot rose only, first repair JPEG bleed within 7 source px of the silhouette. For pixels with alpha ≥ 0.1 passing the key hue and saturation test, copy RGB from the nearest fully opaque pixel outside that hue mask. Preserve alpha, violet crystals and deeper paint. Then apply the unchanged 3 px check.
3. A 0.5 px alpha erode on hard-edged parts only, never on leaves or cloth.
4. Composite proofs over black, mid-grey `#808080` and white at 4× and 1×, saved in the private receipt.

Black and white plates skip the matte. For every B plate, take the p99 of the brightest RGB channel per pixel in the outer 4% border of the crop. Subtract this scalar floor (capped at 4/255) from all three channels, clip at zero and rescale the remaining range to 255 before making the opaque RGB master. Shades go to an opaque RGB master, normalised so the outside reads exactly 255.

For every race, pair the pressed and disabled interior crops with the accepted P02 for that race. Measure mean linear-light Y in the central 60% × 50% of each crop before resampling. Apply one uniform gain to linear RGB throughout each state. Use `target × mean Y(P02) / mean Y(state)`, targeting 0.60 for P04 and 0.50 for P05. Reject a missing reference, zero state mean or a gain outside [0.4, 1.25]. Record the gain and reference hash. Keep the paint geometry intact and rerun all Face checks.

### 4.2 Slice and assemble

- **Small frames (mode A):** cut UL, UR, BL and BR at the recorded cap size, and cut real run segments (never a 1 px profile). Periodise them (§3.3) and lay out a 9-slice master. Delete the median and 1 px averaging path from `frames.py`.
- **Caps and ornaments:** crop each from its sheet to its alpha bounding box plus 4 px. Record the anchor (the band's outer corner inside the cap) in master px.
- **Motif runs.** For regularly spaced details, set `motif` on each run job. Count visible pixels above the mean RGB threshold in each column (row for vertical runs). Measure pitch at the strongest autocorrelation peak of the centred counts inside `pitchRange`. Reserve 16 source pixels of healing stock at each end. Match cuts within ±0.5% of the largest whole number of pitches that fits. Only Keep runs (P10/P11) must span at least 128 CSS px. Check a motif's native period at the band's display scale too.
- **Rail pitch.** Only on a repeating run or a plaque or divider centre, resample one motif band along the repeat axis by at most 5%. Leave the thickness and end caps intact. Feather the band's inner boundary over four source pixels. Store the source interval, original and target pitch, whole count, start, period and centre cuts. Audit the bounds again from the stock dimensions. Undead P15 c3 aligns the lower rail from 401 to 418 px. A one-bone window starts at centre column 116, near the low-crack window at 108. The latter failed the pre-encode seam check. The repeat is 60 CSS px.
- **Short centres.** Below 128 CSS px, keep the seam checks and reject any feature above 12 L* in the panel. Check local contrast against a Gaussian blur (σ 3 device pixels, wrap in x) in the central 40% of rows between bevels at each density. On a divider measure along the median shaft profile to exclude the continuous bevel stripes. Inspect four repeats between the caps at both densities.
- **Undead plaque light.** Only the approved P15 c3 source and its exact 2× WebP, both SHA-256 pinned in `gate.json`, have a 1.192 minimum. The normal 1.20 applies at 1× and to all other exports.
- **Joining between motifs.** Undead P10 c2 uses `{"pitchRange":[150,600],"threshold":150,"gapPeriod":1222}`. At this approved length, search starts with zero bright pixels at both ends. Minimise the worse of the two pre-encode seam gradients at 1× and 2×. Both strips start at column 61 and span four bones in 145 CSS px. P11 c3 omits `gapPeriod` and uses the closest matching columns along its repeat axis. Store settings, pitch, count, start and period in the manifest. The healed cut stays at the file boundary for both pre-encode and decoded audits. Reject phase offsets. Inspect adjacent repeats for clipped or doubled details.
- **Runs (mode B):** periodise each profile and save as an edge strip. The 9-slice master is assembled from plain joints plus the four runs. Keep the caps separate through ingest, then pack the delivery sheets (§5.1).
- **Run direction.** When a run sheet is lit from the right, set `flipX: true` on both jobs for the same source. Reflect the full sheet horizontally without interpolation before cropping in the reflected coordinates. Record the flag in the manifest. The two original runs must retain inward-facing lips and pass every check, including paired lighting. Never flip a single band, duplicate a run or flip any other part kind.
- **3-slice:** left cap, centre, right cap. Export each piece separately at both densities. Periodise the centre and wrap it in x for P15, P16 and repeating faces. For those faces, blend the overlap from real stock on both sides of the centre cut.
- **Face centre mode.** At each race’s P02 gate, set `centre` in the manifest for P02, P04 and P05. All three must share the same mode, size and cuts. Human uses `repeat` (110 × 32 CSS px, 44 px ends). Orc planks, Night Elf bark and Undead slate use `stretch` (220 × 32, 44 px ends). The 132 px centre follows the horizontal grain, filtered without wrap or periodisation. Only faces approved in `gate.json` under `plankFaces` may stretch horizontally. Review at ≥ 2.5× centre expansion before approval. Also inspect rest, pressed and disabled at default width at 1× and 2×. Reject a dense vertical band behind the label. At the preferred width keep at least half the native centre width. Below it, crop the plank at native scale. On Undead P02 c3, the cracks stay in the ends and the centre contains only broad brushwork.
- **Rest tone.** P02 accepts one global linear-light `toneGain` from 0.8 to 1.0. Undead c3 uses 0.88 before slicing. P04 and P05 use the adjusted P02 as their brightness reference. Require gold #FFCC00 contrast ≥ 4.5:1 on all three decoded face states at each density, alongside their usual label checks.
- **Fills:** flatten, then tile (§3.3).
- **Undead P14 c2 only.** Apply ×1.46 in linear light after wrapping and before resizing, rejecting any clipping. When q95 exceeds the 48 KiB cap, use q93 at both densities for this linen. The 2× SSIM minimum is 0.948 for the exact source and export hashes in `gate.json` under `undeadP14`. All other checks still apply. Other fills follow §4.4.

For a rim glow (P06), register the bright ridge on the black plate to the P01 opening. Use the ridge bounds on the plate and the opening and outer frame bounds on P01. Map x and y independently to find the crop, then verify the registered ridge aspect is within 3% of the opening. Only glow plates may use this independent scaling. Divide each opening span by its ridge span. The larger factor divided by the smaller must be ≤ 1.10. After black-floor subtraction, measure full width at half maximum (FWHM) on each side using the mean brightness profile across the middle quarter. Compare the mean of the two registered side widths with the mean of the top and bottom widths. Larger ÷ smaller must be ≤ 1.15. Check that the corners trace the opening by eye. Never stretch keyed artwork to correct proportions. Periodise the horizontal centre of P06 independently of the ends. For the 84 × 44 plate, preserve 32 CSS px on each side and repeat the middle 20 CSS px. Audit the top and bottom as separate strips under §7.1.

### 4.3 Scale targets

- **Masters:** 4× CSS where the source allows, never upscaled. A part whose clean native crop falls between 2× and 4× CSS keeps its native master (Surface fills usually land at about 3.5×). Below 2× is rejected and re-shot. Every master dimension is a multiple of 4.
- **Shipped:** **1× and 2×**, each downsampled once from the master (premultiplied alpha, linear light, Lanczos-3), then straight alpha restored and edges snapped to integers. 1× gets an optional light unsharp mask (radius 0.5 px, amount 0.3) if it passes the ringing check. 3× screens use 2×, which looks acceptable at that density. Add 3× only for ornaments ≤ 64 CSS px if the pilot shows softness.
- **Slices:** `border-image-slice` uses **percentages** so the same CSS serves both densities. The pilot must verify this in Chromium, Firefox and WebKit with `image-set()`.

### 4.4 Format and encoding

| Kind | Format | Settings |
| --- | --- | --- |
| Alpha parts (runs, caps, ornaments, sprites, plaques) | WebP | Lossy RGB q 88 (q 90 caps, ornaments, rhythm pieces and jewels), lossless alpha, `-sharp_yuv`, `-m 6` |
| Fills | WebP | q 95 at both densities. Except for Undead P14 c2 (§4.2), only if the 512 × 512 px 2× encode exceeds 48 KiB, record its byte count and retry both densities at q 92. Reject if either exceeds its cap or fails any applicable decoded check. No lower quality is allowed. |
| Faces | WebP q92 | `-sharp_yuv -m 6`, perceptual retention as for fills at both 1× and 2× |
| Glows and shades | WebP | q 80, no alpha |
| Everything | — | Strip metadata. Record the source hash, crop map, key and tolerance, script and encoder versions, output hash, size, DPR and cap |

## 5. Delivery and budget

### 5.1 Remote image URLs (Q6): evaluation

**Decided (15 December 2026):** remote hashed URLs are the default (OrcDev's Q6), plus a local data-URL variant for strict CSP or offline use. This reverses the plan's "Never rely on a remote image", which existed mainly because base64 data URLs couldn't carry four races at quality: v2 is about 5–10× heavier than batch 1. §9.2 has the replacement plan text.

| For | Against, and the mitigation |
| --- | --- |
| The browser fetches **only the active race at the active DPR**. Data URLs ship all four races at every density inside the CSS | Consumer pages call `www.warcraftcn.com`. **Mitigation:** document `img-src` for CSP, and ship a local flavour (below) |
| No 34% base64 overhead and no 850 KiB CSS ceiling. CSS stays a few KiB per component | Visitor IPs and referrers reach the art host. **Mitigation:** no analytics on `/art/`, documented in the install guide |
| Shared parts (fills, glows) download once and cache across components and sites | Availability: if the host is down, the art disappears. **Mitigation:** every layer has a race fallback colour, and the frame falls back to a 1 px border in the race stone colour, legible like forced colours |
| Hashed, immutable URLs make updates explicit and old installs stable | Version skew. **Mitigation:** append-only `/art/v2/`, never delete a published hash, keep v2 for ≥ 12 months after a v3 |
| Fixes CSP-free consumers today with no build step | Protected Vercel previews block cross-site image requests. **Mitigation:** CI tests remote mode against local `next start` and preview installs in local mode |

**Shape:**
- URL: `https://www.warcraftcn.com/art/v2/<race>/<part>@<dpr>x.<sha256-10>.webp`, served by Vercel from `public/art/v2/` with `Cache-Control: public, max-age=31536000, immutable`. Vercel only, no Cloudflare. The registry generator writes the origin per deployment, as the plan already does for JSON.
- CSS holds **absolute** URLs in race-scoped custom properties, for example `--wc2-keep-caps: image-set(url(…@1x.…webp), url(…@2x.…webp) 2x)`. Absolute URLs are safe inside custom properties. The plan's ban applied to relative ones.
- **Local flavour:** `@warcraftcn/local/<slug>` emits the same CSS with data URLs (both DPRs) for CSP-strict or offline consumers. It is heavier and capped separately (§5.2). Reuse the existing base64 transport and decoded-hash check.
- **Contract changes:** `check-assets` accepts exactly the canonical `/art/v2/` pattern and rejects every other remote URL. The consumer test "block external runtime requests" allows the art origin in remote mode and blocks all external requests in local mode.

Run `scripts/pack-parts STAGE DEST` on a combined, audited private stage. Use separate directories. Preserve the private masters for `audit-parts --stage` on the packed export. Copy the packed manifest and hashed files to the registry and run `scripts/index-art`. Leave historical URLs intact.

- Group Keep caps in corner order, stack the horizontal rails and place vertical rails side by side. Export from the individual masters at the approved quality. The transparent gutters separate codec blocks. Crop to the native cell size in CSS and repeat only along each rail.
- Store rest, lit, stud and bead in four 12 px cells. Pack the decoded jewels losslessly. Switch the background position to select the lit cell.
- Audit each decoded cell against its original part reference. Check the original per-part caps and the sum of those caps for each sheet. Charge each sheet once per race and density, including in the offline registry.

### 5.2 Budget (replaces the 850 KiB per-component install budget)

**Decided (15 December 2026):** per-race budgets replace the 850 KiB cap (Button ≤ 100 KiB and Card ≤ 200 KiB at 2×). All numbers are frozen after the Human pilot measures them. Numbers are per race. The probe's Orc Surface frame (462×244 at 2×, q 88) was 26.4 KiB. The estimates below scale from it.

| Part class | 2× file cap | 1× file cap |
| --- | --- | --- |
| Surface 9-slice frame (runs and joints) | 40 KiB | 16 KiB |
| Control 9-slice frame | 14 KiB | 6 KiB |
| Corner cap, Surface (each) | 10 KiB | 4 KiB |
| Corner cap and jewel, Control (each) | 3 KiB | 1.5 KiB |
| Ornament (each) | 10 KiB | 4 KiB |
| Fill tile 512² at 2× (Surface) | 48 KiB | 16 KiB |
| Face (each state) | 10 KiB | 4 KiB |
| Glow and shade | 8 KiB | 3 KiB |
| Plaque and divider | 16 KiB | 6 KiB |

| Scope | Cap |
| --- | --- |
| Button, one race, all states, 2× transfer | ≤ 100 KiB (1×: ≤ 45 KiB) |
| Card, one race, Stone and Paper, 2× transfer | ≤ 200 KiB (1×: ≤ 80 KiB) |
| A docs route at 2×, cold, active race | ≤ 600 KiB images, LCP ≤ 2.5 s and CLS ≤ 0.1 on the mobile profile (plan gate unchanged) |
| CSS per component, all four races (remote) | ≤ 10 KiB |
| Shared v2 motion CSS, all four races (raw, once per page) | ≤ 4 KiB |
| Local flavour, CSS per component, all races and both DPRs | ≤ 1.6 MiB, opt-in, documented |
| Full library at 2×, one race | ≤ 4 MiB on disk (36 components, shared parts counted once) |

Decorative art must not delay text: frame and ornament images load without blocking render. Fallback colours paint first, and text never waits for an image.

## 6. Layering in CSS

Each framed host gets one fixed structure. The face and ornaments are spans (pseudo-elements can't hold enough layers). Everything decorative is `aria-hidden` and `pointer-events: none`.

```html
<button class="wc2-frame" data-recipe="key" data-size="control" data-rule="action">
  <span class="wc2-face" aria-hidden="true"></span>  <!-- fill or face, + ::before inner shade, + ::after hover belly glow -->
  <span class="wc2-glow" aria-hidden="true"></span>  <!-- painted rim glow, plus-lighter -->
  <span class="wc2-rhythm" aria-hidden="true"></span> <!-- Surface and up: rhythm pieces along an edge -->
  <span class="wc2-orn" aria-hidden="true"></span>   <!-- 4 corner caps, + ::before/::after side and top ornaments -->
  <span class="wc2-label">Train</span>
</button>
```

```css
@layer components {
  .wc2-frame[data-recipe] {
    position: relative;
    isolation: isolate;
    border: 0;
    background: var(--wc2-fallback) padding-box;     /* paints before any image arrives */
    padding: calc(var(--wc2-band) + var(--wc2-gutter));

    /* Planes 3–5: runs with their trench and inner lip, plus plain joints. Percent slices serve 1x and 2x. */
    &::before {
      content: ""; position: absolute; inset: 0; z-index: -2;
      border: var(--wc2-band) solid transparent;
      border-image: var(--wc2-run) var(--wc2-slice) / var(--wc2-band) round;
    }
    &[data-class="control"]::before {
      border-image-repeat: round stretch;
    }
    /* Planes 1 and 2: fill or face, then the painted inner shade. */
    & > .wc2-face {
      position: absolute; inset: var(--wc2-face-inset); z-index: -3;
      background: var(--wc2-fill) 0 0 / var(--wc2-tile) var(--wc2-tile) repeat;
      &::before {                                       /* inner shade, white plate */
        content: ""; position: absolute; inset: 0;
        border: var(--wc2-shade-w) solid transparent;
        border-image: var(--wc2-shade) var(--wc2-shade-slice) fill / var(--wc2-shade-w) stretch;
        mix-blend-mode: multiply;
      }
    }
    &[data-class="control"] > .wc2-face {
      border-image: var(--face) var(--wc2-key-face-layout, var(--wc2-key-face-rest-slice) fill / 8px 44px repeat stretch);
    }
    /* Plane 7: painted glow, black plate, additive. Rest > 0 (off-state glows). */
    & > .wc2-glow {
      position: absolute; inset: var(--wc2-glow-inset); z-index: -1;
      border: var(--wc2-glow-w) solid transparent;
      border-image: var(--wc2-glow-img) var(--wc2-glow-slice) / 18px 32px round stretch;   /* no fill: the centre stays unpainted */
      mix-blend-mode: plus-lighter;
      opacity: var(--wc2-glow-rest, .35);
      transition: opacity var(--wc2-hover) var(--wc2-ease);
    }
    /* Four fixed cells read the corresponding corners of one sheet. */
    & > .wc2-orn {
      position: absolute; inset: calc(-1 * var(--wc2-bleed)); z-index: -1;
      display: grid; place-content: space-between;
      grid-template: repeat(2, var(--wc2-cap-h)) / repeat(2, var(--wc2-cap-w));
      & > span { background: var(--wc2-keep-caps) no-repeat; }
      & > :nth-child(2) { background-position: right top; }
      & > :nth-child(3) { background-position: left bottom; }
      & > :nth-child(4) { background-position: right bottom; }
      &::before, &::after { content: ""; position: absolute; }   /* side ornaments, plaque */
    }
    /* Plane 6: rhythm pieces along an edge. space = whole copies, evenly spread, never clipped. */
    & > .wc2-rhythm {
      position: absolute; z-index: -1;
      inset: calc(var(--wc2-rhythm-offset) * -1) var(--wc2-cap-w) auto;   /* top edge, between caps */
      block-size: var(--wc2-rhythm-h);
      /* Zero copies below two pieces plus the gap: the width rounds down to 0, so nothing paints. */
      --wc2-rhythm-pair: calc(2 * var(--wc2-rhythm-w) + var(--wc2-rhythm-gap));
      background: var(--wc2-rhythm-img) 0 0 space no-repeat;
      background-size: min(var(--wc2-rhythm-w), round(down, 100%, var(--wc2-rhythm-pair))) var(--wc2-rhythm-h);
    }
  }
}
```

Rules:
- **Order:** face (−3) < runs (−2) < glow, rhythm pieces and caps (−1, in DOM order) < content. `isolation: isolate` keeps `multiply` and `plus-lighter` inside the component.
- **Rhythm pieces:** one `.wc2-rhythm` span per edge that carries them (usually top and bottom, or only top for Night Elf moss). Use `space` on the run axis and `no-repeat` across it. `space` still paints and clips one copy when even a single copy doesn't fit, so short runs suppress the layer explicitly. `background-size` uses `round(down, 100%, var(--wc2-rhythm-pair))`, so the piece size computes to zero, and no copy paints, whenever the run between the caps is shorter than two pieces plus the gap. Not a container query: that breaks intrinsic sizing of controls. Lane B (Astra) verified this in Chromium, Firefox and WebKit. Never rely on `space` alone to hide it.
- **Labels:** no CSS `text-shadow` on the Button label (or any label), per the no-CSS-shadows rule. Contrast comes from the painted face and the label colour, checked by the label-zone row in §7.1.
- **Button proportions.** All races share a 116 CSS px minimum, capped by the available width. Orc, Night Elf and Undead Buttons prefer 166 × 44 CSS px. Subtracting two 6 px insets and two 44 px ends leaves 66 px for the 132 px centre. Below 154 px of face width, crop the opaque plank horizontally at native scale.
- **Orc Button spacing.** Leave at least 12 CSS px between adjacent Buttons to clear two 6 px spike overhangs. Use 16 px (`gap-4`) in new demos and docs so the tips stay visibly separate. Three 116 px Buttons fit a 380 px row with two 16 px gaps. Keep the 8 px case only as a no-wrap overflow test.
- **Wrapped labels.** Fill the entire opening. For Orc, Night Elf and Undead, slice the full height of the grain with `0 20% fill / 0 44px stretch repeat`. The two 44 px sides set the vertical period to 32 CSS px at both densities. Use `center / auto 32px repeat-y` for the cropped face. Review a two-line label at 1× and 2× and check that no bare strips appear above or below the paint.
- **Frame proportions.** Keep the 18 px corners fixed and the shoulders at their native aspect. A longer label adds horizontal repeats of the periodised frame and rim. At 44 px tall, the short vertical runs occupy their native 8 px. Check the face at default width and with a 40-character label at 1× and 2×. Keep both ends at native scale. Limit Orc, Night Elf and Undead Buttons to 520 CSS px. For the Human 110 × 32 face, retain the native 44 px ends and repeat the central 22 px. Centre the belly sprite at `auto 100%`. Keep Card rails at their native period and repeat from the centre under the fixed caps.
- **Orc P01 gate exception.** Corner spikes on Orc Control frames may project up to 6 CSS px beyond the body. Reserve 6 px of `--wc2-bleed` for c1 (5.2 px measured). Use `border-image-outset` for the spikes so the paint does not enlarge the scrollable row. The single-line body stays 44 px tall.
- **Night Elf P01 gate exception.** Allow foliage on Control corners only. The c2 leaves project 3.3 CSS px. Reserve 4 CSS px of bleed with `border-image-outset` and 22 px slices around a 44 px body. Keep the straight runs clear of leaf clusters.
- **Hover and selection.** Keep the rest face. Fade its painted belly glow (`.wc2-face::after`, black plate, `plus-lighter`) from zero to 12% on hover. Selected, active and armed states use 28% belly glow, 100% rim glow, the lit jewel and a white label. Check the composited label contrast at both densities.
- **Crispness:** caps and ornaments render at integer CSS sizes equal to encoded size ÷ DPR, at integer offsets. Never transform the frame, caps or ornaments. Press moves only `.wc2-face` and `.wc2-label` (1.5 px).
- **Bleed:** components with overhanging ornaments declare `--wc2-bleed`. Docs examples reserve it as margin, and the component never clips it (`overflow: visible`).
- **States:** CSS swaps `--face` to `--wc2-key-face-{pressed,disabled}`, sets glow opacity per the art bible §3.5 table, and swaps the jewel sprite. `filter` is allowed only for Disabled, and only if the rubric passes it against a painted disabled variant.
- **Forced colours and fallback:** `.wc2-face`, `.wc2-glow` and `.wc2-orn` hidden, `border-image: none`, system border, as in the current recipe layer.
- v2 hosts opt in with `data-art="v2"` in `styles/planes.css`; the legacy `recipes.css` rules stay unchanged and never match a v2 host.

## 7. Quality gate

A reviewer from the **other model** (Neon if Opus integrated, Opus if Neon did) scores every part, then every component skin, then the race kit. Numbers come from `check-assets` and the art-v2 audit script. Visual scores come from the reviewer, using the evidence sheet below.

### 7.1 Per part (numeric, automated)

**Measures.** *L\** is CIELAB lightness (D65) computed from sRGB, 0–100, used for calmness and spread. *Y* is WCAG relative luminance (linear), used only for contrast ratios. Percentiles are taken over the zone named in the row. Use straight alpha except for seams, which use premultiplied RGB. Nothing is measured composited over a background unless the row says so.

**Part kinds** (from §3.4): **M** matted parts (P01, P07, P08, P09, P10, P11, P15, P16, P17). **F-dark** dark fill (P13). **F-light** light fill (P14). **Face** interior-cropped faces (P02, P04, P05). **B** black plates (P03, P06). **W** white plate (P12).

| Check | Applies to | Pass | Fail |
| --- | --- | --- | --- |
| Source density | M, F, Face | Clean native source ≥ **2× the CSS target** on the part's governing dimension (cap width, band thickness, tile width, plaque height, finial width). 4× preferred. Never upscaled | Below 2× |
| Encode sharpness | M | Laplacian variance of the encoded 2× file ≥ 0.90 × that of the same 2× image before encoding (Lanczos-3 in linear light from the master, §4.3). Measures encoder loss only | Below |
| Perceptual retention | F-dark and F-light at 2×, Face at 1× and 2× | Compare each `export_part` output immediately before WebP encoding with the decoded image at the same size. Use `fill_retention` for both wrapped tiles and faces. Mean RGB SSIM ≥ 0.95 across the three sRGB channels (7 × 7 windows, range 0–1). Only the pinned Undead P14 c2 2× export may use 0.948 (§4.2). Per-pixel ΔE00 in Lab D65 must have mean ≤ 1.5 and p95 ≤ 3.0 | Any miss |
| Hard-edge acutance | M, hard-edged materials only (stone, metal, timber, bone, gems) | Silhouette 10–90% alpha rise ≤ 2 device px at 2×. Soft-edged pieces (leaves, moss, cloth, chain, fur, vines) are excluded | Wider |
| Halo: hue ring | M | 0 pixels with alpha ≥ 0.1 within 3 px of the silhouette, hue within ±25° of the part's key and saturation > 0.3 | Any |
| Halo: fringe colour | M | On straight-alpha RGB, compare each rim pixel (alpha 0.1–0.99, plus opaque pixels within 2 px of the silhouette) with the nearest fully opaque pixel 3–5 px inward. Mean ΔE00 ≤ 10, and the mean a\*b\* shift toward the key's a\*b\* direction ≤ 2 | Above |
| Plate purity | B | After the capped black-floor correction (§4.1), background pixels (more than 10% of the image width from the light) ≤ 2/255 in every channel. The brightest 5% of pixels within ±15° of the target glow hue | Above, or off-hue |
| Plate purity | W | Outside the rectangle and in its centre ≥ 253/255. Mean chroma C\*ab ≤ 4. No lines or texture | Below, or tinted |
| Pre-encode seams | Repeating frame edges, runs, repeating 3-slice centres and both fill axes | At each density, check the exact pre-encode export first. Excess jump ≤ 3/255 and gradient ≤ 1.5 | Any miss |
| Decoded seams | Same strips at least 48 device px long along the repeat axis | Excess jump ≤ 3/255 and gradient ≤ `max(1.5, min(block p90, 2.0))`. For a decoded fill axis with mean adjacent difference < 0.6/255, replace the gradient test with mean absolute wrap difference ≤ 1.5/255 | Any miss |
| Repetition | F | At both decoded densities, 3×3 mosaic autocorrelation secondary peak ≤ 0.35, and no feature > 12% local L\* contrast in the text zone (central 70%) | Above |
| Text zone, dark fill | F-dark | Text zone mean L\* ≤ 32, p5–p95 L\* spread ≤ 12. `#F3F4F6` and `#FFCC00` ≥ 4.5:1 against the Y of the 95th-percentile **lightest** pixel | Above or below |
| Text zone, light fill | F-light | Text zone mean L\* ≥ 78, p5–p95 L\* spread ≤ 12. Body ink `#281C12` ≥ 4.5:1 and dark gold `#774100` headings (large text, ≥ 24 px) ≥ 3:1 against the Y of the 5th-percentile **darkest** pixel | Above or below |
| Label zone | Face | After the bounded state gain (§4.1), check the assembled Button by eye at 1× and 2× for each race. Central 60% × 50% of the face. Require `#FFCC00` ≥ 4.5:1 on every state. Rest (P02): `#FFFFFF` ≥ 4.5:1 against the 95th-percentile lightest pixel, p5–p95 L\* spread ≤ 20 (sheen allowed), no feature > 12% local contrast. Pressed (P04): `#FFFFFF` ≥ 4.5:1, mean Y 55–65% of P02. Disabled (P05): `#8B929E` ≥ 3:1, mean chroma C\*ab ≤ 8 | Any miss |
| Hardware | M runs (P10, P11) | No discrete bumps in the alpha profile along the run | Any |
| Light direction | P01 (whole frame), both shoulders of P08, P07, P15, P16, P17 | Mean L\* of up- and left-facing bevel rims ≥ 1.2 × down- and right-facing rims. Judge fills, faces and plates visually | Under |
| Cap light direction | P09, four caps per race and density | Both top/bottom ratios ≥ 1.20 and both left/right ratios ≥ 0.95. Also require the UL bevel ≥ 1.20 or at least one left/right ratio ≥ 1.10 | Any miss, duplicate or missing cap |
| Run light direction | P10 and P11 pairs | Compare the same outer material across the pair. Trim transparent overhang on each side before averaging L\* over the outer 3 CSS px at each density, for pixels with alpha > 0.5. Top ÷ bottom for horizontal runs and left ÷ right for vertical runs must each be ≥ 1.20 | Under or missing partner |
| Highlights | M, Face | ≤ 2% of pixels with L\* > 92, and no clipped 2×2 white plateaus (existing check) | Over |
| Alignment | P04, P05 | Key-mask bounding box within 2 source px of P02 on every side | Off |
| Bytes | Every shipped file | Within the §5.2 caps | Over |

P18 replaces P09–P11 with a single native 1024² keyed Keep. Supply `ingest-parts` with `kind: "keep-frame"`, `race`, `file`, `key` and `blocks`. Each of `top`, `bottom`, `left` and `right` in `blocks` gives two corner extents in source pixels from the outer band intersections, in left-to-right or top-to-bottom order. For P18 only, use whole-block repeats ≥90 CSS px and inspect repetition at 960 CSS px. Separate P10/P11 runs still require 128 CSS px. Pair the longest clean spans on opposite sides, allowing asymmetric ends. Exclude 1 CSS px at each cut when checking bumps. Measure each boundary’s maximum deviation from its own median, up to 10% of the band. Record the native wrap filter radius parameter (`wrapSigma`, up to 5 source pixels). Cut on mortar at least 4 CSS px beyond each block. A native `jointMargin` under 1 CSS px can move the cut to the outside of that mortar. Check stub and run widths within ±4%. Where the two cuts differ, `feather` tapers the last 8 CSS px of the stub toward the adjoining run’s opening profile in linear light. For `blockFace`, cut at the annotated silhouette jump within 1 CSS px of the block, keeping one entire motif. Check width on the run side alone. Key enclosed pockets as additional flood seeds. Measure ornament overhang separately from the outer band anchor.

Before cutting P18, measure each pair of packed runs at both densities. If either ratio is below 1.20, use the largest linear-light gain in hundredths from 1.00 down to 0.60 reaching 1.22 at both densities. Reject the plate if none works. Apply the same linear ramp across the whole plate, including both corner blocks, from unity at the outer boundary of the inner lip to the solved gain at the outer edge. Use y for the bottom band and x for the right band. Leave the lip and the rest of the plate untouched. Record both ramp intervals and gains in the shared cuts receipt. Recheck lighting, highlights, wraps and halos, and inspect both densities at 960 CSS px.

For a block face, round the corner length up to contain the silhouette. Use `outerTrim` to remove at most one source pixel at a chipped outside edge, keeping the inner edge fixed. The `blockRuns` setting may register the horizontal and vertical whole-bone periods independently within the 5% rail limit. The `rail` value gives the expansion of the inner metal strip in source pixels at each end. Keep total expansion within 5%, centre the strip, feather its boundary over four source pixels and leave the bone, thickness and caps intact.

Keep all four runs at 0.75–1.35× native scale, including phone widths. P18 Cards share a 159 CSS px minimum height. Use windows with both ends within 1 CSS px of registered mortar joints. Human uses 82.5 or 112 px vertically and 115.5 px horizontally where whole tiles would distort. Night Elf anchors each end at its original cut below 224 px high and between 296 and 315 px high. The two pieces overlap inside the stone at native pitch. The Undead sides below 217 px keep both ends at 86/110 scale. Above 181 px, cover the meeting point with the straight middle of the same shaft. Below 319 px wide the horizontal bones retain native pitch, with a second bone from 226 px. Mount P17 at 48 px from the top of the band. Orc retains the legacy centred repeats, 40 px insets and its original minimum until redesign.

When registered offsets cannot join the two original ends at matching mortar, blend only the existing NB3 paint over 20 CSS px. For example, a 288 px Night Elf Card leaves 130 px between two 79 px corners. The bottom rail has joints every 48 px, so the closest registered span is 144 px. Moving the far end alone would miss the corner. The CSS cut values locate the start of the overlap relative to the run midpoint, keeping the transition away from highlights on the lip.

For each hand-tuned overlap, sweep both opposite rails every 0.5 CSS px on Stone. Start at widths of 110 px for Human, 158 px for Night Elf and 86 px for Undead. Include both short height ranges and the gaps between whole repeat counts. Capture each strip normally, with the upper layer hidden and with that layer unmasked. For an insert, compare both ends against the underlying painted halves. Measure the mean pixelwise ΔE00 between the two layer captures over each full 20 × 20 CSS px overlap. Cap it at the plate’s natural p90 for adjacent 20 × 20 patches, sampled every CSS px along the four complete rails on the 260 px reference grid, clear of the 4 px contact shadows. This ceiling flags gross mismatches such as moss over bare stone. It can miss doubled cracks or faded mortar. Check for ghosting by eye at real size. Ghosting visible only under magnification is acceptable. Check the visible midpoint independently against the existing split limits.

Below 186 CSS px wide, centre a 28 px Night Elf run under the corners so the full transition fits with 4 px of paint on each side. Below 168 px, crop the two inner cap tips equally to keep 10 px of the lip visible. The 158 px sweep starts where the two original 79 px corners would touch.

Run the Playwright “Card joins” tests for Stone and Paper at widths of 320, 360, 480, 640 and 960 CSS px and heights of 159, 178, 206 and 260 CSS px at 1× and 2×. Also audit every crop mode, the narrow transitions including 288 px width, and Undead heights 207–216 px. Use the original 260 px grid as the complete-run reference population for every height. Short windows may have no interior mortar joints. They run `scripts/audit-parts --joins <grid-directory>` against the composited frame and a coverage mask with hanging ornaments and straps isolated. All eight corner joins and every exposed split must pass. Read the actual pseudo-element geometry and sample each mask at half opacity. When a centre insert covers the split, check both insert edges. Internal seams always use the two-sided stone limits, even on Undead. They receive neither the one-device-pixel chip allowance nor the block-face exception. Lip centre and band edges must stay within 0.5 CSS px. Measure each run’s interior lip variation at the 90th percentile of profile pairs 10 CSS px apart.

- At P18 stone joints, compare 2 CSS px profiles 4 CSS px apart. Within 1 CSS px of a joint, allow one device pixel at either band edge. Allow the larger of 0.5 CSS px and the run’s interior thickness variation, capped at 1 CSS px. Limit band L*, cut-face step and mean ΔE00 to their respective 90th percentiles across registered internal joints in the rendered tiles at that density. ΔE00 must also stay within 6. Lip brightness may vary by the greater of the joint and interior 90th percentiles, capped at 6 L*.
- At a block face, compare the exposed band’s edges at +1…+3 CSS px and its lip at +4…+6 CSS px with +10…+12 CSS px. This excludes the painted contact shadow from the lip measurement. Allow 1 CSS px thickness variation and the run’s interior brightness variation up to 10 L*. Omit the three across-block colour metrics.

Review the finished assembly at actual size and 4× beside the plate.

For P09, compare the same material at the cut ends of opposing stubs. Sample the last 6 CSS px along each stub. In each column of a horizontal stub (H) or row of a vertical stub (V), take the first 3 CSS px of opaque paint (alpha > 0.5) from the outside inward. Skip shorter samples. Use mean L* across these pixels for each stub. Record UL.H ÷ BL.H, UR.H ÷ BR.H, UL.V ÷ UR.V and BL.V ÷ BR.V alongside the UL bevel.

The following soft lighting exceptions apply only to the named piece, source SHA-256, density and WebP SHA-256 in `gate.json`. All other P08 and P17 pieces retain the 1.20 floor.

| Piece | 1× minimum | 2× minimum |
| --- | ---: | ---: |
| Night Elf P17 c2 left leaves | 1.19 | 1.15 |
| Night Elf P17 c2 right leaves | 1.10 | 1.07 |
| Night Elf P08 c6 left shoulder, dark vine on the lit edge | 0.97 | 0.97 |
| Undead P17 c5 cloth | 1.10 | 1.14 |
| Undead P17 c5 ribcage | 1.12 | 1.17 |
| Undead P08 c5 left shoulder | 1.14 | 1.15 |
| Undead P08 c5 right shoulder | 1.17 | 1.20 |

For the lit P07 jewel, measure lighting on the metal bezel alone. Compute the bevel normals from the full opaque silhouette, then omit the lit stone from both light samples using the race’s Lab hue and chroma limits in `gate.json` (`litGem`). Keep the ≥ 1.20 ratio. Verify the mask against the painted stone and setting when each race arrives.

**Seam measurement.** Multiply each sRGB channel by alpha before taking differences. For each adjacent pair of columns along a repeat, average the absolute channel differences over the strip height and RGB channels. Use rows for vertical repeats. Excess jump is the first-to-last difference minus the mean of the two differences immediately beside the join. Gradient is the first-to-last difference divided by the mean of all internal differences (denominator floor 1e-8).

For the decoded check, divide each difference across an internal 16-device-pixel block boundary by the same mean. Count block boundaries from the encoded image origin, including the inset before each strip. Take the 90th percentile of those ratios on that strip and axis. The decoded allowance never exceeds 2.0 and cannot relax the pre-encode check. Strips shorter than 48 device px use only the pre-encode check. A stretched plank has no wrap seam, so both seam checks are inapplicable. All faces retain the perceptual and label-zone checks. Control frames repeat horizontally and stretch the short vertical sides, so only the top and bottom have wrap seams. Surface frames repeat on both axes.

**Quiet fills.** Apply the low-signal rule independently along each axis of decoded P13 and P14 at 1× and 2×. Compare the unadjusted mean absolute difference between the first and last columns or rows against 1.5/255. At exactly 0.6/255 internal difference, retain the normal gradient test. Keep both pre-encode tests, decoded excess jump and a visual check of the decoded 3×3 sheet at both densities.

**Secondary peak.** Compute the normalised circular autocorrelation of mean-centred L* on one decoded tile. Find local maxima using a 5×5 neighbourhood with wrap-around before excluding the central 8 CSS px radius (8 device px at 1×, 16 at 2×). Take the largest remaining peak. This excludes the falling slope of the central peak while still detecting repeated grids and checkerboards.

### 7.2 Visual review (reviewer)

The evidence sheet shows: actual-size crops at DPR 1 and 2 (corners, a seam, an ornament, text on fill), the component at three widths (minimum, typical, wide), every state, grayscale, and the concept pick side by side at the same scale.

Each axis is scored 1–5:

1. **Concept fidelity:** reads as the approved concept (construction, layers, ornament weight).
2. **Race identity:** the identity tests in art bible §6.
3. **Material quality:** painterly and specific (grain, chips, wear), not flat, noisy or plastic.
4. **Composition and depth:** for a component, the required planes are present, the frame weight fits the size class, and ornaments are placed with intent. For a single part: silhouette, proportions and bevel ratio.
5. **Consistency across parts:** one light, one bevel ratio, one palette. Caps, runs, fills and faces look painted by one hand.
6. **Legibility:** labels and body text read instantly at 1×. Art never competes with text.
7. **States:** rest glows, hover, pressed, selected and disabled are distinct and aligned.

**Which axes apply where:**

| Level | Axes |
| --- | --- |
| Single part | 1, 3, 4 for every non-plate part. 5 against the accepted siblings, for every part after P09. 6 for faces, fills and the plaque. 7 for P03–P06, judged against P02. Plates (P03, P06, P12) get only "clean plate: yes or no" plus 7 where listed |
| Component (Button, Card) | 1–7. Axis 2 uses the Human-only proxy at the Human gate |
| Race kit, four-race gate | 1–7. Axis 2 uses the full grayscale lineup and the swap test |

**Pass:** every applicable numeric check passes, every applicable axis ≥ 4, and the mean ≥ 4.2.
**Fix and recheck:** one numeric miss within 10% of its limit, or one axis at 3 with a concrete fix named.
**Fail (re-brief or re-shoot):** any axis ≤ 2, two or more axes at 3, any halo or seam fail, or a failed identity test (the proxy at the Human gate).

No integration into `rebuild/next` before a kit passes. There is no separate owner sign-off for the pilot (decided 15 December 2026). OrcDev reviews the finished kits from the links.

## 8. Pilot

**Goal:** prove v2 quality with the smallest real set. That is **Button (Key, with Crest shoulders) and Card (Keep, Stone and Paper)** for one full race, then the other three.

**First race (decided 15 December 2026):** **Human**. It is the default and fallback kit, shown first on the site and docs, and its concept is the most Classic. Then Orc, Night Elf and Undead run in parallel queues. The Human request is `docs/art-v2/pilot-human-request.md`.

**Flow (decided 15 December 2026, no pilot preview and no OrcDev wait):** Human P01–P17 → process → Opus or Neon quality gate (§7). Once Human passes, which proves the prompts, Orc, Night Elf and Undead run straight after in parallel → process → gate → integrate → links to OrcDev. Requests: `docs/art-v2/pilot-<race>-request.md`.

### 8.1 Asset list per race

Use three candidates per generated part. Human and Orc each generate 17 parts. Night Elf and Undead each generate 16 and share Orc P12 c2. Keep the existing Human shade. Deliver the shared plate once per density and count its bytes against each consuming race’s Card budget.

Kinds and blocks follow §7.1 and art bible §5. **FULL** = `<RACE>-STYLE-v2` + `<RACE>-MATERIALS-v2`. **STYLE** = `<RACE>-STYLE-v2` only. **BRUSH** = `BRUSH-v2`. "Concept" is the race's concept pick.

| # | Part ID | Template | Kind | Blocks | Aspect | Background | References | Targets (CSS px) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P09 | `keep-caps` | T-CAPS | M | FULL | 1:1 | Race key | Concept (Human re-shoot: also the rejected `c1`, for materials and light only) | Cap 48 wide, band 20. **Material anchor** |
| P10 | `keep-run-h` | T-RUNS-H | M | STYLE | 16:9 | Race key | Concept, P09 | Band 20, period ≥ 128 |
| P11 | `keep-run-v` | T-RUNS-V | M | STYLE | 9:16 | Race key | Concept, P09, P10 | Band 20, period ≥ 128 |
| P13 | `stone-fill` | T-FILL | F-dark | BRUSH | 1:1 | Thin race key border | Concept | Tile 256 |
| P14 | `paper-fill` | T-FILL | F-light | BRUSH | 1:1 | Thin race key border | none | Tile 256 |
| P01 | `key-frame` | T-FRAME-SMALL | M | FULL | 16:9 | Race key | Concept, P09 | Band 7, corner 18, button height 44 |
| P02 | `key-face-rest` | T-FACE | Face | BRUSH | 16:9 | Race key | none | Keep both ends at native scale and choose the centre mode under §4.2 |
| P03 | `key-hover-glow` | T-BELLY | B | none | 16:9 | Black | P02 | Belly cloud over the face |
| P04 | `key-face-pressed` | T-FACE-EDIT (pressed) | Face | BRUSH | 16:9 | Race key | P02 only | Same plate as P02 |
| P05 | `key-face-disabled` | T-FACE-EDIT (disabled) | Face | BRUSH | 16:9 | Race key | P02 only | Same plate as P02 |
| P06 | `key-glow` | T-GLOW | B | none | 16:9 | Black | P01 | Ring on the P01 opening (aspect within 3%) |
| P07 | `jewels` | T-JEWELS | M | FULL | 1:1 | Race key (Undead: green `#00FF00`) | Concept, P09 | Jewel 12, stud 8, bead 8 |
| P08 | `crest-shoulders` | T-SHOULDERS | M | FULL | 16:9 | Race key | Human P01 only, other races P09 and P01 | Left and right end shoulders, 44 tall, 12–16 wide, outward bleed ≤ 10 |
| P12 | `keep-shade` | T-SHADE | W | none | 16:9 | White | none | Shade band 32. Night Elf and Undead reuse Orc c2 |
| P15 | `plaque` | T-PLAQUE | M | FULL | 16:9 | Race key | Concept, P09 | Height 40, end caps 48, dark central panel |
| P16 | `divider` | T-DIVIDER | M | FULL | 16:9 | Race key | Concept, P09 | Height 12, finials 24 |
| P17 | `ornaments` | T-ORNAMENTS | M | FULL | 1:1 | Race key | Concept, P09 | Ornaments 24–48. Rhythm piece 16–28 |

The table is in run order. P09 is the material anchor and passes the gate before anything that references it. Race keys: art bible §5. The Spark belongs to the Armed state and is outside this pilot.

### 8.2 Prompt assembly

`prompt = blocks (per the table, separated by a blank line) + blank line + subject`. The subject is the template below with `{KEY}` and the race slots filled from §8.4. `{KEY}` reads "flat saturated <colour name> <hex>", for example "flat saturated magenta #FF00FF". `docs/art-v2/gen-requests.py` assembles every prompt from this section and from art bible §4–§5, and writes the request files and prompt files. Never hand-edit a prompt: change the spec and regenerate.

### 8.3 Part templates (v2)

**T-FRAME-SMALL:**
> Subject: one complete small command-button frame, a wide rectangle about three times as wide as tall, seen straight on, centred, filling about 85% of the image width, with generous {KEY} padding all around it and the same {KEY} filling the empty opening. The band is even in thickness all the way round. The four corners are chunky pieces clearly larger than the band, all four the same size. The straight lengths between the corners carry real material texture along their whole length but no unique ornaments, no studs and no straps. A thin bright inner lip lines the opening, separated from the band by a thin dark contact groove. The opening is perfectly {KEY}, and {KEY} never appears inside the painted frame. Every shape is solid, with no openwork. {RACE frame}

**T-FACE:**
> Subject: one flat rectangular face plate, the front surface of a command button, about three times as wide as tall, seen straight on, filling about 90% of the image width, with {KEY} padding around it. A soft broad sheen in the upper left, a touch darker toward the lower right. The centre is calm and even so a label can sit on it. A plain straight rectangular outline: no frame, no border, no rivets, no symbols. The surface is {RACE face}.

**T-FACE-EDIT** (reference: the accepted rest face only):
> Subject: the reference image is this race's accepted button face. Reproduce exactly the same plate, with the same outline, size and position in the image, so the result overlays the reference pixel for pixel, on the same {KEY} background. Change only this: {TREATMENT}

| Treatment | Text |
| --- | --- |
| pressed | the face is pushed in: about 40% darker overall, the bright upper-left cushion turned into a dark sunken groove along the upper and left inner edges, and the sheen moved to the lower right. |
| disabled | the face is dead and cold: desaturated to {RACE disabled}, about half the brightness, with no sheen. |

**T-GLOW** (reference: the accepted small frame):
> Subject: light only, on pure flat black #000000. A thin rectangular ring of soft {RACE glow} light that traces the inner edge of the opening of the frame in the reference image, with the same size, proportions and position, brightest along the ring line and fading smoothly outward and inward over a short distance. Pure black everywhere else, including the whole centre. Do not draw the frame: no object, no texture, no sparkles, light only.

**T-BELLY** (reference: the accepted rest face):
> Subject: light only, on pure flat black #000000. One soft elliptical cloud of {RACE glow} light, about three times as wide as tall, the size and position of the button face in the reference image, brightest in the middle and fading smoothly to nothing well before its edges. Pure black everywhere else. Do not draw the face: no object, no texture, no sparkles, light only.

**T-JEWELS:**
> Subject: a sprite sheet of four small separate opaque objects in a 2 by 2 grid, each centred in its quarter with wide {KEY} gaps, all seen straight on and lit from the upper left. Top left: {RACE jewel}, unlit, seated deep in its setting, with a tiny sharp white highlight on its upper left and its colour richest along the lower-right rim. Top right: the same jewel with its core lit bright {RACE jewel lit} from inside, the colour kept entirely inside the opaque hard-edged setting, with zero aura, bloom or halo beyond it. Bottom left: {RACE stud}. Bottom right: {RACE bead}. Every object is solid, with no openwork.

**T-SHOULDERS-HUMAN** (round 3, reference P01 c1 only):
> Subject: two separate end shoulders for a primary command button, side by side with a very wide {KEY} gap between them, seen straight on, with {KEY} all around and nothing touching the image edge. Each piece is one slim vertical forged steel bar exactly as tall as the frame in the reference image and only as wide as that frame's stone band, with a straight vertical inner edge that butts against the end of the frame. Halfway up, a small diamond-shaped steel lancet ear sticks out from the bar's outer edge, reaching outward about as far as the bar is wide, and nothing else sticks out. Each whole piece is about one fifth as wide as it is tall. There is no stone, no panel, no inner frame and no second border on the bar: only steel, a thin antique-gold trim line along its edges, two tiny gold dome rivets on the bar, one above and one below the ear, and a small sapphire cabochon in the centre of the ear. The left piece is the left end of the button and its ear points left, toward the light; the right piece is the right end and its ear points right, away from the light, so its ear's outer faces are in shadow. On both pieces the upper and left bevels are bright and the lower and right bevels are dark: the right piece is a separate painting, never a flipped copy of the left. Every shape is solid, with no openwork. Each shoulder is {RACE shoulders}

**T-SHOULDERS** (Orc, Night Elf and Undead, references P09 and P01):
> Subject: two separate end shoulders for a primary command button, side by side with a wide {KEY} gap between them, seen straight on, with {KEY} all around and nothing touching the image edge. The left piece is painted for the left end of the button and the right piece for the right end, not mirrored copies: the light comes from the upper left on both. Each is about as tall as the frame in the reference image and projects outward, away from the button, by about one third of its height, with a straight inner side that butts against the end of the frame. Every shape is solid, with no openwork. {RACE shoulders}

The Orc P09 gate accepted c3 as the material anchor. Its short outward spikes and single crossed rawhide lashing beside the block set the Orc treatment. P10 and P11 match the plain ends of the stubs.

**T-CAPS:**
> Subject: four separate frame corner pieces in a 2 by 2 grid, each in its own corner position: the top-left corner piece in the top-left quarter, top-right in the top-right, bottom-left in the bottom-left, bottom-right in the bottom-right. Each piece is a solid corner block with two short straight band stubs leaving it, one horizontal and one vertical, each reaching about one third of the piece's width past the block with the cross-section continuing to the edge, without a finished end face. The band is about two fifths as thick as the whole piece is wide. All eight stubs have exactly the same thickness and the same cross-section; from the outer edge to the inner edge facing the centre of the image: {RACE section}. {RACE stubs} All four corner blocks are exactly the same size and share one design adapted to their corner, not mirrored copies: the light comes from the upper left on all four. Every shape is solid: no openwork, no pierced holes and no enclosed gaps showing the background. Wide {KEY} gaps around and between the pieces, and nothing touches the image edge. {RACE caps}

**T-RUNS-H:**
> Subject: two separate long straight horizontal frame bands of the same design: a top edge across the upper third of the image and a bottom edge across the lower third, each running the full image width and cut off cleanly by the left and right image edges, with {KEY} above, between and below them. Each band's inner edge faces the centre of the image: the top band's inner edge is its lower edge, and the bottom band's inner edge is its upper edge. Cross-section from the outer edge to the inner edge: {RACE section}. Each band keeps exactly this cross-section and thickness along its whole length. The top band's outer upper face catches the light; the bottom band's outer lower face falls into shadow. Real material texture runs along the bands, but there are no bands, rivets, studs, clamps or other separate hardware anywhere on them. {RACE run}

**T-RUNS-V:**
> Subject: two separate long straight vertical frame bands of the same design: a left edge down the left third of the image and a right edge down the right third, each running the full image height and cut off cleanly by the top and bottom image edges, with {KEY} to the left of, between and to the right of them. Each band's inner edge faces the centre of the image: the left band's inner edge is its right edge, and the right band's inner edge is its left edge. Cross-section from the outer edge to the inner edge: {RACE section}. Each band keeps exactly this cross-section and thickness along its whole length. The left band's outer left face catches the light; the right band's outer right face falls into shadow. Real material texture runs vertically along the bands, but there are no bands, rivets, studs, clamps or other separate hardware anywhere on them. {RACE run}

**T-SHADE:**
> Subject: shadow only, on pure flat white #FFFFFF. A soft dark inner shadow around the inside edge of a rectangle about two times as wide as tall, filling about 85% of the image: darker along the top and left inside edges and lighter along the bottom and right, fading smoothly to pure white towards the centre. Pure white outside the rectangle and in the centre. No lines, no objects, no texture, no colour.

**T-FILL:**
> Subject: one square swatch of {RACE fill}, seen straight on, filling almost the whole image, about 94% of its width and height, with only a thin even border of {KEY} on all sides. One uninterrupted surface, evenly lit edge to edge, with no vignette, no frame and no gradient. Fine painterly texture with the same density everywhere, and very low contrast so that text can sit anywhere on it. No single feature stands out.

**T-PLAQUE:**
> Subject: one title plaque, a long horizontal plate about five times as wide as tall, seen straight on, filling about 85% of the image width, with {KEY} padding around it. A decorated left end and a decorated right end, each painted for its own side with the light from the upper left on both. Between them, a plain flat central panel whose texture is the same along its whole length so it can be stretched. Nothing written on it. Every shape is solid, with no openwork. {RACE plaque}

**T-DIVIDER:**
> Subject: one horizontal divider, a long thin bar spanning about 90% of the image width, seen straight on, centred, with {KEY} all around. A small ornamental finial at each end, each painted for its own side with the light from the upper left on both. The shaft between the finials is plain and uniform along its whole length. {RACE divider}

**T-ORNAMENTS:**
> Subject: four separate decorative pieces in a 2 by 2 grid, each centred in its quarter with wide {KEY} gaps, seen straight on and lit from the upper left. {RACE ornaments}

### 8.4 Race lines

| Slot | Human | Orc | Night Elf | Undead |
| --- | --- | --- | --- | --- |
| section | a course of chunky dressed blue-grey ashlar stone, a thin dark groove, a channel of deep sapphire enamel, a thin dark groove, then a thin hand-painted beveled antique-gold inner lip | a rough-hewn dark umber timber beam, a thin dark groove, then a dark hand-hammered iron inner lip | a course of weathered pale grey-green stone slabs with a dark bark root twisting along its outer half, a thin dark groove, then a thin hand-painted beveled moon-silver inner lip | a band of fractured blue-black crypt stone with a pale bone laid along its outer half, a thin dark groove, then a thin corroded olive-bronze inner lip |
| stubs | The stubs are plain band only, with no rivets, gems, plates or ornaments on them. | Each stub may carry one crossed rawhide lashing beside the block. Leave the far end of each stub plain timber, with no rivets, gems, plates or ornaments. | The stubs are plain band only, with no rivets, gems, plates or ornaments on them. | The stubs are plain band only, with no rivets, gems, plates or ornaments on them. |
| caps | Each corner block is square stepped ashlar carrying a hand-painted beveled antique brushed gold L-shaped plate with three dome rivets, one at the outer corner and one on each arm, around a central sapphire cabochon. Tucked tightly into the inner corner sits a compact, solid, chunky beveled antique-gold fleur clasp: solid metal with no openwork and no pierced holes, not reaching past the inner lip | Each corner block is the overlapping log-cabin ends of two timber beams, lashed with crossed rawhide and wrapped by a black iron L-bracket with faceted pyramid bolts and short outward spikes, with a small solid 45° iron gusset plate in the inner corner | The two upper corner blocks are mossy stone crowned by overlapping serrated leaves with clear midribs, held by a moon-silver leaf guard set with a small violet crystal. The two lower corner blocks are the same stone gripped by a gnarled bark root with few leaves, with the same silver guard and crystal | Each corner block is cracked crypt stone gripped by an original stylised skull with clawed bone fingers, with one brass pyramid stud |
| run | The ashlar blocks are each about two and a half times as long as the band is thick, with chipped edges and pitch-black mortar joints | The timber shows three to five bold sweeping grain strokes across its width, notched edges and sparse red ochre war-paint streaks | The root loops back on itself so the pattern can repeat, and moss grows only on upward-facing edges | The bones lie end to end, and a few dark hairline cracks cross the stone |
| frame | Grey ashlar stone band with a hand-painted beveled antique-gold inner lip; each corner a square stepped steel block with a brushed brass shoulder plate | Rough-hewn dark timber band with a dark hand-hammered iron inner lip; each corner a black iron L-bracket with faceted pyramid bolts and one short spike | Pale grey-green stone band with a thin moon-silver inner lip; each corner a silver leaf-shaped guard with a small violet crystal | Blue-black cracked crypt stone band with a corroded olive-bronze inner lip; each corner a squared stone block with a brass pyramid stud |
| face | deep sapphire-blue enamel, navy at the edges, with subtle painterly brushwork | dark oiled timber with long red-brown grain and a faint warm orange tint deep in the grain | matte dark furrowed bark-brown wood with a faint teal-violet sheen | dark slate with thin pale fel-green veins in hairline cracks |
| disabled | a near-grey cold slate | a near-grey ashen brown | a near-grey weathered stone | a lifeless near-grey |
| glow | sky blue #4FA8FF | ember orange #FF7A3D | teal #14B8A6 shading into violet #8B5CF6 | cold green #4ADE80 shading into violet #8F6EBA |
| jewel | a domed sapphire-blue cabochon in a hand-painted beveled antique-gold marquise bezel | a domed carnelian cabochon in a black iron spiked setting | a small faceted violet crystal in a moon-silver leaf setting | an oval deep-amethyst cabochon in a corroded olive-bronze talon setting |
| jewel lit | sky blue | ember orange | pale violet | amethyst |
| stud | a hand-painted beveled antique-gold dome rivet | a black iron pyramid rivet | a small moon-silver leaf stud | a tarnished brass pyramid stud |
| bead | a tiny round antique-gold boss | a tiny round iron boss | a tiny moon-silver bead | a tiny bone bead in a brass ring |
| shoulders | Human steel and antique gold, with a sapphire cabochon | Each shoulder is a heavy black iron plate with two outward spikes and rawhide lashing | Each shoulder is a sweeping moon-silver leaf wing with a small violet crystal | Each shoulder is a clawed bone hand gripping a brass-studded stone end block |
| fill | deep navy slate stone with a faint fine grain | charred dark hide stretched flat, with very faint creases | dark earthen bark-brown stone with faint soft mottling | blue-black crypt stone with faint mineral flecks |
| paper | warm pale aged parchment with faint fibres | pale scraped hide with faint pores | pale silvery leaf-paper with faint veins | pale grey-green burial linen with a faint weave |
| plaque | A grey stone plate with an antique-gold border, pointed hexagonal ends with steel spear-point finials, and a dark slate central panel | A timber plank bound by iron straps at each end, a bone tusk lashed to each end, and a dark charred central panel | A stone plate with a moon-silver rim, a curled vine scroll and a small violet crystal at each end, and a dark earthen central panel | A crypt stone plate with a bone rim, a small ribcage crest at each end, and a dark central panel |
| divider | A thin antique-gold rod with small steel spear-point finials | A thin iron bar with spiked finials and a leather wrap at each end | A thin silver vine stem with a leaf finial at each end | A thin bone shaft with knuckle-joint ends |
| ornaments | Every piece is solid except the natural open centres of the iron chain links, which show clean flat saturated magenta #FF00FF. Top left: a small steel shield-shaped boss without any emblem. Top right: an antique-gold diamond clasp set with a sapphire cabochon. Bottom left (rhythm piece): a single isolated vertical rectangular hammered steel strap plate with beveled chamfered edges and two antique-gold dome rivets (one near the top, one near the bottom), tall and narrow (about twice as tall as wide), floating completely alone on the flat saturated magenta #FF00FF background with zero stone, zero bricks, and zero band behind it. Bottom right: two hanging dark iron chain links on an antique-gold mount | Every shape is solid, with no openwork and no pierced holes. Top left: a bleached bone tusk lashed with rawhide, pointing down, painted for the left side. Top right: a different tusk pointing down, painted for the right side. Bottom left (rhythm piece): a black iron band wrapping a beam, one short spike, crossed rawhide beside it: a little taller than the band and narrow along it. Bottom right: a short hanging leather thong with a bone bead | Every shape is solid, with no openwork and no pierced holes. Top left: a leaf cluster with a curling tendril, hanging to the left. Top right: a different leaf cluster hanging to the right. Bottom left (rhythm piece): a moss tuft with two small leaves sitting on a top edge, wide along the edge and low. Bottom right: a moon-silver crescent clasp with a small violet crystal | Every shape is solid, with no openwork and no pierced holes. Top left: a short diagonal drape of rusted iron chain. Top right: a tattered grey-blue cloth hanging, with a ragged bottom edge. Bottom left (rhythm piece): an iron clamp around a bone with a brass pyramid stud, crossing the band: a little taller than the band and narrow along it. Bottom right: a bone ribcage crest piece |

### 8.5 Pilot exit

- Each kit passes §7. The model that didn't integrate the kit runs the art gate.
- The gate's evidence sheet renders Button and Card at 360, 768 and 1440 widths, DPR 1 and 2, in every state, beside the concept.
- Measured bytes are recorded against §5.2, and the caps are frozen or revised after Human.
- The other three races start as soon as Human passes, with no owner wait. OrcDev gets the links once all four kits pass.

## 9. Changes to existing tools and contracts

Decided on 15 December 2026: Human first, remote hashed URLs as the default with a local data-URL variant, per-race budgets, and native 1K only. Astra builds the pipeline from this section. The model that didn't integrate the kit runs the art gate (§7).

### 9.1 Tools (`scripts/` and `styles/`, lane B)

| Item | Change |
| --- | --- |
| `scripts/assets/frames.py` | Remove the 1 px profile and median path in `assemble()`. Add: run periodisation (§3.3) with a hardware-bump rejection, cap and ornament cropping to the alpha box plus 4 px with recorded anchors, 3-slice cutting, the hue-ring halo test (§4.1), and per-DPR export (1× and 2× from the 4× master) |
| New: plate processing | Black plates (glows) go to opaque RGB, used with `plus-lighter`. White plates (shades) go to opaque RGB normalised so the outside reads exactly 255, used with `multiply`. Neither is matted |
| `scripts/assets/tiles.py` | Add the low-frequency flatten step, 512 px tiles at 2× (256 CSS), and text-zone metrics (mean, p5–p95 spread, RMS contrast) |
| `scripts/assets/budgets.csv`, `face-insets.csv`, `batch1.csv` | Replace with one v2 part manifest (`scripts/assets/parts-v2.csv`): race, part, class, kind, slice %, anchor, bleed, CSS size, plate, source hash, 1× and 2× output hashes and caps (§5.2). Keep the batch-1 files until batch-1 assets are retired |
| `scripts/ingest-parts` | Read the v2 manifest. Write hashed outputs to `public/art/v2/<race>/<part>@<dpr>x.<sha256-10>.webp`. Never overwrite or delete an existing hash |
| `scripts/index-art` | From the same manifest, emit **remote** CSS (absolute `image-set()` URLs in race-scoped custom properties, origin per deployment) and **local** CSS (the same rules with base64 data URLs for both DPRs) |
| `scripts/check-assets` | Allow exactly the canonical origin pattern `https://<deployment-origin>/art/v2/…` in remote CSS and reject every other remote URL. In local CSS, decode every data URL and check its hash against the manifest. Add the §7.1 numeric checks and the §5.2 per-file and per-component caps |
| Registry (`registry/items/<slug>.json`, generator) | Each slug gets two flavours: `@warcraftcn/<slug>` (remote, default) and `@warcraftcn/local/<slug>` (data URLs). Same TSX and same recipe CSS. Only the art CSS differs |
| `styles/planes.css` | Adopt the §6 structure: `.wc2-face` (fill and face, `::before` shade, `::after` belly glow), `.wc2-glow`, `.wc2-rhythm`, `.wc2-orn`, fallback colours, `--wc2-bleed`. Keep the state hooks, focus and forced-colours rules. **Legacy recipes stay isolated:** the v2 structure is opt-in per host (`data-art="v2"`) in its own stylesheet. The batch-1 `.wc2-frame[data-recipe]` rules and art CSS stay unchanged until each component moves to v2, and neither set of selectors matches the other's hosts |
| Vercel config | `Cache-Control: public, max-age=31536000, immutable` for `/art/v2/*`. No analytics or middleware on that path. No Cloudflare |
| Consumer CI | Remote mode allows only the art origin (tested against local `next start`). Local mode blocks every external request. Preview installs use local mode, because protected previews block cross-site images |

### 9.2 Amendments to `docs/rebuild-plan.md`

The plan lives on `phase0/plan`, not on `rebuild/next`, so this branch doesn't edit it. Apply these replacements there (the plan owner's lane), quoting the current text.

| Plan section | Current text | Replace with |
| --- | --- | --- |
| Art direction → Production manifest | "**148 shipped image files** = 4 races × (12 assembled frames + 4 tiles + 12 sprites or atlases + 8 cursor PNGs) + 4 site files." and the ID table's pixel sizes, insets and caps | "Art v2 ships layered parts at 1× and 2× per race, listed in `scripts/assets/parts-v2.csv` and specified in `docs/art-v2/pipeline-v2.md` §2 and §5.2. The file count and caps are frozen after the Human pilot. The ID table below is superseded for every recipe that has a v2 part list." |
| From JPEG to exact parts, step 2 | "Frame a few large isolated elbows, directional straight stock, one oversized stud or one uninterrupted material swatch per request. Use a uniform saturated magenta key…" | "Native 1K only, no upscales. One part family per image (`pipeline-v2.md` §3.2). Magenta key for hard-edged parts (hot rose `#FF0080` for Night Elf, green `#00FF00` for Undead jewels), pure black for glows and pure white for shadows (§3.4). Never bake light into a keyed part." |
| From JPEG to exact parts, step 5 | "Sample even longitudinal strips of painted stock, without rivets or unique marks. Match cross-sections at corner joins…" | "Periodise real painted runs (no median or 1 px profiles). Corner caps and ornaments are separate overlays that cover the joints. Recurring hardware is a rhythm piece laid with `space` (`pipeline-v2.md` §4.2 and §6)." |
| From JPEG to exact parts, step 6 | "Use 4× source insets, unitless border-image slices…" | "Downsample 4× masters once to 1× and 2× files. Percentage slices serve both through `image-set()` (`pipeline-v2.md` §4.3)." |
| Registry → Transport (step 3) | "Encode bytes as MIME-correct base64 data URLs in one versioned CSS resource per asset… Reject network CSS, external fonts and remote images." | "Default flavour: CSS references hashed, immutable remote images at `/art/v2/` on the deployment origin (Q6). Local flavour `@warcraftcn/local/<slug>`: the same CSS with base64 data URLs and the decoded-hash check. Reject network CSS, external fonts and every remote image outside the canonical art path." |
| Registry → Consumer cost (step 4) | "…provisional uncompressed ceilings of 1 MiB JSON and 850 KiB installed CSS per individual dependency closure, 2.25 MiB CSS for all components…" | "Per race at 2×: Button ≤ 100 KiB and Card ≤ 200 KiB image transfer, a docs route ≤ 600 KiB, CSS ≤ 10 KiB per component (remote). Local flavour ≤ 1.6 MiB CSS per component. Frozen after the pilot. LCP and CLS gates unchanged." |
| Registry → Overages (step 5) | "Never drop a race or rely on a remote image." | "Never drop a race. Remote art is the default and must degrade to the race fallback colours. The local flavour serves CSP-strict and offline consumers." |
| CI → Run the installed app | "Block external runtime requests." | "Remote mode: allow only the art origin. Local mode: block all external runtime requests." |
| Theme → forced colours and fallbacks | (add) | "Every art layer has a race fallback colour that paints before any image arrives." |
