# Warcraftcn Art Pipeline v2

**Status:** draft for review · 15 December 2026 · branch `art-v2/spec` off `rebuild/next` 044e215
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
| **Frame run** | `<recipe>-run-{h,v}` | Edge strip, `border-image` edge, `round`. Translation-invariant: texture but no discrete hardware | Straight alpha | Frame (planes 3–5) | Ashlar course, timber beam, stone plus bark root, bone run |
| **Rhythm piece** | `<race>-rhythm-<name>` | Sprite repeated along an edge with `background-repeat: space`, so copies are never clipped | Straight alpha | Plane 6 | Orc iron band, Human rivet plate, Undead bone clamp, Night Elf moss tuft |
| **Corner cap** | `<recipe>-cap-{ul,ur,bl,br}` | No slice. Fixed size, anchored to the band corner, may overhang | Straight alpha | Ornament (plane 6) | Stepped block, iron L-bracket, leaf guard, skull and claws |
| **Frame joint** | Generated with the runs | 9-slice corners under the caps. Only needs to be continuous | Straight alpha | Frame | Plain mitre of the run |
| **Fill** | `<material>-fill` | Seamless XY tile, ≥256 CSS px (Surface) | Opaque | Fill (plane 1) | Navy slate, charred hide, earthen bark, crypt stone, parchment |
| **Face** | `<recipe>-face-{rest,pressed,disabled,selected}` | 9-slice with `fill`, middle stretched (low-frequency paint only) | Opaque | Fill (controls) | Enamel, ember timber, aurora, plague slate |
| **Inner shade** | `<recipe>-shade` | 9-slice with `fill`, stretched | Opaque on white, blended `multiply` | Plane 2 | Shadow the frame casts onto the fill |
| **Ornament** | `<race>-orn-<name>` | No slice. Positioned by anchor | Straight alpha | Plane 6 | Tusk, leaf cluster, chain drape, cloth, filigree bracket, clasp |
| **3-slice ornament** | `plaque`, `divider` | Left cap, stretchable or repeating centre, right cap | Straight alpha | Plane 6 | Title plaque, divider bar with finials |
| **Jewel and mark sprite** | `<race>-jewel-{rest,lit}`, `stud`, `marks` | Sprite, fixed size | Straight alpha | Plane 6 | Corner jewel, stud, tick |
| **State overlay** | `<recipe>-glow`, `spark` | 9-slice (`fill` off) or sprite | Opaque on black, blended `plus-lighter` | Plane 7 | Rim glow, belly glow, spark |

Rules:
- **Caps hide joints.** Runs meet in a plain joint under each cap. A cap must cover the band thickness plus at least 4 CSS px along each run. Cross-section matching at the corners is no longer needed.
- **No mirroring of lit parts.** Flipping moves the highlight to the wrong side. Each corner cap and both run profiles (lit top and left, shadowed bottom and right) are painted. Only unlit glows and symmetric shades may be mirrored.
- **Runs are translation-invariant; hardware is a separate rhythm piece.** No discrete hardware (bands, rivets, studs, clamps) is painted into a run. `round` and `repeat` would cut such a piece in half at any width. Recurring hardware is a rhythm piece, laid along the edge by CSS with `space` so whole copies spread evenly. Continuous organic growth (a vine or root that loops back within one period) may stay in the run. Control and Micro sizes use no rhythm pieces.

## 3. Generation

### 3.1 Route and resolution

- **Model:** Nano Banana 3 only, through the Image Gen Coordinator's wrapper (`tools/agy-nb3.sh` with the `nb3check` model gate). Any non-NB3 result is rejected.
- **Native output on the current route:** **1K**: 1344×756 at 16:9 and 1024×1024 at 1:1 (measured in `phase1-batch1/*/manifest.csv`). The agy tool exposes aspect ratio and reference images only: no size and no seed.
- **Highest native NB3 output:** NB3 renders natively at **2K**. The image-gen notes record 300 native-2K images a day on Flow (Ultra), and the parked Vertex route accepts `--size 2K` (`tools/nb3-api.sh`). NB3 is priced at 4K on Vertex, but the wrapper refuses it, and Flow's 4K and 8K downloads are **upscales**, which this pipeline forbids. Flow image work is **paused** and the Vertex route is **parked** until OrcDev reopens them.
- **Decision:** v2 is designed to reach full quality at **1K**. The gain comes from asking for **one part per image**, not from more pixels. A 1K 2×2 corner sheet gives each cap about 400 source px, enough for a 64 CSS px cap at 4× (256 px) with 1.6× headroom. A 16:9 run sheet gives 1344 px of run per profile. Native 2K is optional. Use it only for Hero fills and the home vista, if OrcDev reopens a 2K route. Never upscale.

### 3.2 Canvas layouts (one part family per image)

| Part | Aspect | Layout | Source density at 1K |
| --- | --- | --- | --- |
| Small frame (Control and Micro) | 16:9 | One complete frame, 85% of width, quiet runs | Corner ≈ 150–250 px for a 14–20 CSS px cap (master 56–80 px) |
| Corner caps (Panel and up) | 1:1 | 2×2 grid, one cap per quarter, in its own corner orientation | ≈ 400 px per cap |
| Runs, horizontal | 16:9 (21:9 if the route accepts it) | Two runs (lit top and shadowed bottom), full bleed left to right | 1344 px long, band about 120–180 px thick |
| Runs, vertical | 9:16 | Two runs (lit left and shadowed right), full bleed top to bottom | 1344 px long |
| Fill | 1:1 | One swatch, 85% of the canvas, key padding | ≈ 870 px clean square → 512 px tile at 2× (Surface) |
| Face | 16:9 | One plate, 90% of width | Stretched, so density only needs to cover the 9-slice edges |
| Inner shade | 16:9 | One soft shadow ring on white | Low-frequency |
| Glow and spark | 16:9 / 1:1 | One rim ring, one belly cloud (hover) or one glint, on pure black | Low-frequency |
| Plaque and divider | 16:9 | One object, 85% of width | Caps ≈ 250 px |
| Ornament sheet | 1:1 | 2×2 grid of separate pieces | ≈ 400 px each |

Use one part family per image, so a reject costs one family. The Image Gen Coordinator generates three candidates per part and keeps the best. Record all three hashes.

### 3.3 Seamless tiles and repeatable runs

- **Briefs ask for continuity:** runs "cut off by the image edges with the same cross-section profile along the whole length" and fills with "the same density everywhere, no vignette, no centre hotspot". NB3 doesn't produce exact tiles, so the processor makes them seamless (§4.3). The brief only has to avoid features that can't be healed: vignettes, gradients, unique landmarks.
- **Runs:** the processor searches for a period `L` that minimises the seam error between columns `x0` and `x0 + L` over the whole cross-section, then cross-fades a 24–48 source px zone in linear light. If a run still contains a discrete piece of hardware (a silhouette bump in the alpha profile), the processor rejects it. The brief asked for none.
- **Fills:** keep `tiles.py` (half-offset, heal from the same swatch, wrap, 3×3 mosaic check). Add a **low-frequency flatten** step: divide by a heavy Gaussian blur, re-multiply by the mean, clamp to ±4%. That removes NB3's vignettes and gradients before tiling. Then measure the text-zone RMS contrast from art bible §3.3.

### 3.4 Isolation: key, black or white

| Part kind | Background | Why |
| --- | --- | --- |
| Hard-edged opaque parts (runs, caps, ornaments, plaques, sprites) | Flat key: magenta `#FF00FF`. Night Elf violet and teal work, and any violet glow in the part, uses yellow `#FFFF00` or green `#00FF00` | Keyed matte with spill recovery (existing processor) |
| Glows, sparks and highlight sweeps | **Pure black** `#000000` | Composited with `mix-blend-mode: plus-lighter`. Black adds nothing, so **no matte and no halo** |
| Inner shade and AO | **Pure white** `#FFFFFF` | Composited with `multiply`. White multiplies to nothing, so **no matte** |
| Fills and faces | Key padding (crop clean interior) | Opaque. The key never enters the crop |

**Never bake light into a keyed part.** Batch-1 briefs asked frames to be "alive" with a glow at the inner edge. That glow is semi-transparent over the key and turns into a coloured halo after keying (Human Key, Orc Key). In v2 every keyed part is unlit by effects, and all glow comes from the black-background overlays.

**Experiment (pilot):** two-plate alpha for soft-edged keyed parts (leaves, cloth, chain). Generate the part on black, then edit-by-reference on white with "change only the background". If the plates register within 1 px, alpha = 1 − (white − black)/255 gives exact soft edges. Adopt it only if two of three pilot parts register.

### 3.5 Consistency

- **References per prompt:** the race concept anchor, plus the race **material anchor** (the first accepted cap sheet), plus the nearest accepted sibling (art bible §5). Never game screenshots.
- **State variants by edit:** pressed, disabled and selected faces are generated with the accepted rest face as reference and the "reproduce exactly, change only" wording from batch 1. After matting, check alignment by difference: mean absolute difference of alpha ≤ 2/255 against the rest face.
- **Seeds:** the agy route has no seed control. Repeatability comes from verbatim versioned blocks, references and recorded hashes. Never regenerate an accepted part. Re-shoot only on rejection.

## 4. Post-processing

### 4.1 Matte

Keep the existing processor (`scripts/assets/frames.py` `matte()`: key sampling, connected spill, straight-alpha recovery). Changes:

1. Per-part key from the job manifest (magenta, yellow or green).
2. Hue-ring test: after the matte, no pixel with alpha > 0.1 within 3 px of the silhouette may have hue within ±25° of the key and saturation > 0.3. Fail means re-matte, then re-shoot.
3. A 0.5 px alpha erode on hard-edged parts only, never on leaves or cloth.
4. Composite proofs over black, mid-grey `#808080` and white at 4× and 1×, saved in the private receipt.

Black and white plates skip the matte. Glows go to an opaque RGB master. Shades go to an opaque RGB master, normalised so the outside reads exactly 255.

### 4.2 Slice and assemble

- **Small frames (mode A):** cut UL, UR, BL and BR at the recorded cap size, and cut real run segments (never a 1 px profile). Periodise them (§3.3) and lay out a 9-slice master. Delete the median and 1 px averaging path from `frames.py`.
- **Caps and ornaments:** crop each from its sheet to its alpha bounding box plus 4 px. Record the anchor (the band's outer corner inside the cap) in master px.
- **Runs (mode B):** periodise each profile and save as an edge strip. The 9-slice master is assembled from plain joints plus the four runs. The caps are separate files.
- **3-slice:** left cap, centre unit (periodised or stretch-safe), right cap.
- **Fills:** flatten, then tile (§3.3).

### 4.3 Scale targets

- **Masters:** 4× CSS. Every master dimension is a multiple of 4.
- **Shipped:** **1× and 2×**, each downsampled once from the master (premultiplied alpha, linear light, Lanczos-3), then straight alpha restored and edges snapped to integers. 1× gets an optional light unsharp mask (radius 0.5 px, amount 0.3) if it passes the ringing check. 3× screens use 2×, which looks acceptable at that density. Add 3× only for ornaments ≤ 64 CSS px if the pilot shows softness.
- **Slices:** `border-image-slice` uses **percentages** so the same CSS serves both densities. The pilot must verify this in Chromium, Firefox and WebKit with `image-set()`.

### 4.4 Format and encoding

| Kind | Format | Settings |
| --- | --- | --- |
| Alpha parts (runs, caps, ornaments, sprites, plaques) | WebP | Lossy RGB q 88 (q 90 caps and ornaments), lossless alpha, `-sharp_yuv`, `-m 6` |
| Fills and faces | WebP | q 84. AVIF q 60 measured in the pilot and adopted if ≥ 25% smaller at equal rubric score |
| Glows and shades | WebP | q 80, no alpha |
| Everything | — | Strip metadata. Record the source hash, crop map, key and tolerance, script and encoder versions, output hash, size, DPR and cap |

## 5. Delivery and budget

### 5.1 Remote image URLs (Q6): evaluation

OrcDev chose remote image URLs (Q6). That reverses the plan's "Never rely on a remote image", which existed mainly because base64 data URLs couldn't carry four races at quality: v2 is about 5–10× heavier than batch 1. Remote URLs are the right default for v2.

| For | Against, and the mitigation |
| --- | --- |
| The browser fetches **only the active race at the active DPR**. Data URLs ship all four races at every density inside the CSS | Consumer pages call `www.warcraftcn.com`. **Mitigation:** document `img-src` for CSP, and ship a local flavour (below) |
| No 34% base64 overhead and no 850 KiB CSS ceiling. CSS stays a few KiB per component | Visitor IPs and referrers reach the art host. **Mitigation:** no analytics on `/art/`, documented in the install guide |
| Shared parts (fills, glows) download once and cache across components and sites | Availability: if the host is down, the art disappears. **Mitigation:** every layer has a race fallback colour, and the frame falls back to a 1 px border in the race stone colour, legible like forced colours |
| Hashed, immutable URLs make updates explicit and old installs stable | Version skew. **Mitigation:** append-only `/art/v2/`, never delete a published hash, keep v2 for ≥ 12 months after a v3 |
| Fixes CSP-free consumers today with no build step | Protected Vercel previews block cross-site image requests. **Mitigation:** CI tests remote mode against local `next start` and preview installs in local mode |

**Shape:**
- URL: `https://www.warcraftcn.com/art/v2/<race>/<part>@<dpr>x.<sha256-10>.webp`, served by Vercel from `public/art/v2/` with `Cache-Control: public, max-age=31536000, immutable`. Vercel only, no Cloudflare. The registry generator writes the origin per deployment, as the plan already does for JSON.
- CSS holds **absolute** URLs in race-scoped custom properties, for example `--wc2-keep-cap-ul: image-set(url("…@1x.…webp") 1x, url("…@2x.…webp") 2x)`. Absolute URLs are safe inside custom properties. The plan's ban applied to relative ones.
- **Local flavour:** `@warcraftcn/local/<slug>` emits the same CSS with data URLs (both DPRs) for CSP-strict or offline consumers. It is heavier and capped separately (§5.2). Reuse the existing base64 transport and decoded-hash check.
- **Contract changes:** `check-assets` accepts exactly the canonical `/art/v2/` pattern and rejects every other remote URL. The consumer test "block external runtime requests" allows the art origin in remote mode and blocks all external requests in local mode.

### 5.2 Budget proposal (replaces the 850 KiB per-component install budget)

Numbers are per race. The probe's Orc Surface frame (462×244 at 2×, q 88) was 26.4 KiB. Estimates below scale from it and get frozen after the pilot measures them.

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
    /* Plane 7: painted glow, black plate, additive. Rest > 0 (off-state glows). */
    & > .wc2-glow {
      position: absolute; inset: var(--wc2-glow-inset); z-index: -1;
      border: var(--wc2-glow-w) solid transparent;
      border-image: var(--wc2-glow-img) var(--wc2-glow-slice) fill / var(--wc2-glow-w) stretch;
      mix-blend-mode: plus-lighter;
      opacity: var(--wc2-glow-rest, .35);
      transition: opacity var(--wc2-hover) var(--wc2-ease);
    }
    /* Plane 6: caps as four background layers, overhanging by --wc2-bleed. */
    & > .wc2-orn {
      position: absolute; inset: calc(-1 * var(--wc2-bleed)); z-index: -1;
      background:
        var(--wc2-cap-ul) left top / var(--wc2-cap-w) var(--wc2-cap-h) no-repeat,
        var(--wc2-cap-ur) right top / var(--wc2-cap-w) var(--wc2-cap-h) no-repeat,
        var(--wc2-cap-bl) left bottom / var(--wc2-cap-w) var(--wc2-cap-h) no-repeat,
        var(--wc2-cap-br) right bottom / var(--wc2-cap-w) var(--wc2-cap-h) no-repeat;
      &::before, &::after { content: ""; position: absolute; }   /* side ornaments, plaque */
    }
    /* Plane 6: rhythm pieces along an edge. space = whole copies, evenly spread, never clipped. */
    & > .wc2-rhythm {
      position: absolute; z-index: -1;
      inset: calc(var(--wc2-rhythm-offset) * -1) var(--wc2-cap-w) auto;   /* top edge, between caps */
      block-size: var(--wc2-rhythm-h);
      background: var(--wc2-rhythm-img) 0 0 / var(--wc2-rhythm-w) var(--wc2-rhythm-h) space no-repeat;
    }
  }
}
```

Rules:
- **Order:** face (−3) < runs (−2) < glow, rhythm pieces and caps (−1, in DOM order) < content. `isolation: isolate` keeps `multiply` and `plus-lighter` inside the component.
- **Rhythm pieces:** one `.wc2-rhythm` span per edge that carries them (usually top and bottom, or only top for Night Elf moss). Use `space` on the run axis and `no-repeat` across it. A component narrower than two pieces shows none, which is correct.
- **Hover:** `.wc2-face::after` holds the painted belly glow (black plate, `plus-lighter`) and fades from 0 to 1. The face texture itself doesn't change on hover.
- **Crispness:** caps and ornaments render at integer CSS sizes equal to encoded size ÷ DPR, at integer offsets. Never transform the frame, caps or ornaments. Press moves only `.wc2-face` and `.wc2-label` (1.5 px).
- **Bleed:** components with overhanging ornaments declare `--wc2-bleed`. Docs examples reserve it as margin, and the component never clips it (`overflow: visible`).
- **States:** CSS swaps `--wc2-fill` to the painted state face, sets glow opacity per the art bible §3.5 table, and swaps the jewel sprite. `filter` is allowed only for Disabled, and only if the rubric passes it against a painted disabled variant.
- **Forced colours and fallback:** `.wc2-face`, `.wc2-glow` and `.wc2-orn` hidden, `border-image: none`, system border, as in the current recipe layer.
- **Shared contract:** this replaces the single `::before` frame and `.wc2-face` in `styles/recipes.css`. Lane B owns the change. Components keep their APIs.

## 7. Quality gate

A reviewer from the **other model** (Neon if Opus integrated, Opus if Neon did) scores every part, then every component skin, then the race kit. Numbers come from `check-assets` and the art-v2 audit script. Visual scores come from the reviewer, using the evidence sheet below.

### 7.1 Per part (numeric, automated)

| Check | Pass | Fail |
| --- | --- | --- |
| Source density | Source px ≥ 2× the 4× master for caps, ornaments and runs | Under |
| Sharpness at 2× | Laplacian variance of the 2× file ≥ 0.85 × that of the master reduced the same way with an ideal filter. Silhouette 10–90% rise ≤ 2 device px | Below or wider |
| Halo | Hue-ring test (§4.1) finds 0 key-hue pixels. CIEDE2000 between the 2 px rim and the interior over black, grey and white ≤ 6 on average | Any key pixel, or ΔE > 6 |
| Seams | Run wrap and 3×3 fill mosaic: mean RGB jump at the seam ≤ 3/255 above the neighbouring mean, and seam gradient ≤ 1.5 × the mean | Above |
| Repetition | Fill autocorrelation secondary peak ≤ 0.35, and no feature > 12% contrast in the text zone | Above |
| Text zone | Fill mean luminance ≤ 18%, 5th–95th percentile spread ≤ 10 points, RMS contrast ≤ 0.10. Body text contrast ≥ 4.5:1 against the 95th-percentile lightest pixel | Above or below |
| Runs | No discrete hardware (silhouette bumps in the alpha profile along the run) | Any |
| Light | Mean L* of the upper and left outer rims ≥ 1.2 × lower and right | Under |
| Highlights | ≤ 2% of pixels with L* > 92, no clipped 2×2 white plateaus (existing check) | Over |
| Alignment (state variants) | Alpha MAD ≤ 2/255 against the rest part | Over |
| Bytes | Within the §5.2 caps | Over |

### 7.2 Per component and per kit (visual, reviewer)

The evidence sheet shows: actual-size crops at DPR 1 and 2 (corners, a seam, an ornament, text on fill), the component at three widths (minimum, typical, wide), every state, grayscale, and the concept pick side by side at the same scale.

Each axis is scored 1–5:

1. **Concept fidelity:** reads as the approved concept (construction, layers, ornament weight).
2. **Race identity:** the grayscale and swap tests (art bible §6) pass on their own.
3. **Material quality:** painterly and specific (grain, chips, wear), not flat, noisy or plastic.
4. **Composition and depth:** at least the required planes, the frame weight fits the size class, and ornaments are placed with intent.
5. **Consistency across parts:** one light, one bevel ratio, one palette. Caps, runs, fills and faces look painted by one hand.
6. **Legibility:** labels and body text read instantly at 1×. Art never competes with text.
7. **States:** rest glows, hover, pressed, selected and disabled are distinct, painted and aligned.

**Pass:** every numeric check passes, every visual axis ≥ 4, and the mean ≥ 4.2.
**Fix and recheck:** one numeric miss within 10% of its limit, or one axis at 3 with a concrete fix named.
**Fail (re-brief or re-shoot):** any axis ≤ 2, two or more axes at 3, any halo or seam fail, or a failed grayscale identity test.

No integration into `rebuild/next` before a kit passes. OrcDev signs off the pilot kit after it passes the gate.

## 8. Pilot

**Goal:** prove v2 quality with the smallest real set. That is **Button (Key, with Crest shoulders) and Card (Keep, Stone and Paper)** for one full race, then the other three.

**First race:** **Human** (recommended). It is the default and fallback kit, shown first on the site and docs, and its concept is the most Classic. Orc is the alternative if OrcDev wants the hardest silhouette first. Then Orc, Night Elf and Undead run in parallel queues.

**Flow:** Human P01–P17 → process → gate (other-model review) → integrate in a pilot branch → OrcDev signs off → three races in parallel → gate → OrcDev signs off the 8 combinations.

### 8.1 Asset list per race (17 accepted images, 3 candidates each)

| # | Part ID | Part template | Aspect | Key or plate | Ref (beyond concept) | Size class and targets |
| --- | --- | --- | --- | --- | --- | --- |
| P01 | `key-frame` | T-FRAME-SMALL | 16:9 | Key | — | Control: band 7, cap 18 |
| P02 | `key-face-rest` | T-FACE | 16:9 | Key | P01 | Control face, 9-slice 25% |
| P03 | `key-hover-glow` | T-BELLY | 16:9 | Black | P02 | Belly cloud over the face centre |
| P04 | `key-face-pressed` | T-FACE-EDIT (pressed) | 16:9 | Key | P02 | — |
| P05 | `key-face-disabled` | T-FACE-EDIT (disabled) | 16:9 | Key | P02 | — |
| P06 | `key-glow` | T-GLOW | 16:9 | Black | P01 | Rest and selected rim. Ring matches the P01 inner edge |
| P07 | `jewels` | T-JEWELS | 1:1 | Key | P01 | Jewel 12 CSS, stud 8 CSS, spark 16 CSS |
| P08 | `crest-caps` | T-CAPS (crest) | 1:1 | Key | P01 | Crest shoulders 20–24 CSS |
| P09 | `keep-caps` | T-CAPS (surface) | 1:1 | Key | — (becomes the **material anchor**) | Surface cap 48 CSS |
| P10 | `keep-run-h` | T-RUNS-H | 16:9 | Key | P09 | Surface band 20 |
| P11 | `keep-run-v` | T-RUNS-V | 9:16 | Key | P09, P10 | Surface band 20 |
| P12 | `keep-shade` | T-SHADE | 16:9 | White | — | Shade band 32 |
| P13 | `stone-fill` | T-FILL | 1:1 | Key | P09 | Tile 256 CSS |
| P14 | `paper-fill` | T-FILL | 1:1 | Key | P09 | Tile 256 CSS |
| P15 | `plaque` | T-PLAQUE | 16:9 | Key | P09 | Height 40 CSS, caps 48 CSS |
| P16 | `divider` | T-DIVIDER | 16:9 | Key | P09 | Height 12 CSS, finials 24 CSS |
| P17 | `ornaments` | T-ORNAMENTS | 1:1 | Key (Night Elf: yellow) | P09 | 24–48 CSS each. One of the four is the race's rhythm piece (16–28 CSS) |

Order: P09 first (material anchor), then P10, P11, P13, P01, P02, then the rest. Night Elf uses a yellow `#FFFF00` key on every part, because violet crystals and teal veins sit in caps, runs and ornaments. Undead uses magenta, but its violet glow appears only in black-plate parts.

### 8.2 Prompt assembly

`prompt = <RACE>-STYLE-v2 (art bible §4) + "\n\n" + template (below, with {KEY} and the race line filled in)`. `--ref` takes the concept anchor plus the refs in the table. `{KEY}` is "flat saturated magenta #FF00FF" (Night Elf: "flat saturated yellow #FFFF00"). Each template ends with the race line from §8.4.

### 8.3 Part templates (v1)

**T-FRAME-SMALL:**
> Subject: one complete small command-button frame, a wide rectangle about three times as wide as tall, seen straight on, centred, filling about 85% of the image width, with generous {KEY} padding all around it and the same flat {KEY} filling the empty opening. The band is even in thickness all the way round. The four corners are chunky pieces clearly larger than the band. The straight lengths between the corners carry real material texture along their whole length but no unique ornaments, no studs and no straps. A thin bright inner lip lines the opening, separated from the band by a thin dark contact groove. No glow and no light spill: the opening is perfectly flat {KEY}, and {KEY} never appears inside the painted frame. {RACE: frame}

**T-FACE:**
> Subject: one flat rectangular face plate, the front surface of a command button, about three times as wide as tall, seen straight on, filling about 90% of the image width, with {KEY} padding around it. A soft broad sheen in the upper left, slightly darker toward the lower right, the edges a touch darker than the middle. The centre is calm and even so a label can sit on it. A plain straight rectangular outline: no frame, no border, no rivets, no symbols. {RACE: face}

**T-FACE-EDIT** (ref = the accepted rest face):
> Subject: the reference image is this race's accepted button face. Reproduce exactly the same plate, with the same outline, size and position in the image, so the result overlays the reference pixel for pixel, on the same {KEY} background. Change only this: {TREATMENT}.

| Treatment | Text |
| --- | --- |
| pressed | the face is pushed in: about 40% darker overall, the bright upper-left cushion turned into a dark sunken groove along the upper and left inner edges, and the sheen moved to the lower right. |
| disabled | the face is dead and cold: desaturated to near-grey {RACE disabled}, about half the brightness, with no inner light and no sheen. |

**T-GLOW:**
> Subject: light only. A thin rectangular ring of soft glowing {RACE glow} light, about three times as wide as tall, filling about 85% of the image width, brightest along the ring line and fading smoothly outward and inward over a short distance. Pure flat black #000000 everywhere else, including the whole centre. No frame, no object, no texture, no sparkles.

**T-BELLY** (hover glow, ref = the accepted rest face for size):
> Subject: light only. One soft elliptical cloud of glowing {RACE glow} light, about three times as wide as tall, the size and position of the button face in the reference image, brightest in the middle and fading smoothly to nothing well before its edges. Pure flat black #000000 everywhere else. No frame, no object, no texture, no sparkles.

**T-JEWELS:**
> Subject: a sprite sheet of three small separate objects and one light, in a 2 by 2 grid, each centred in its quarter with wide flat {KEY} gaps, all seen straight on and lit from the upper left. Top left: {RACE jewel}, unlit: a domed glossy cabochon seated deep in its bezel, a tiny sharp white highlight on the upper left of the dome and its colour brightest along the lower-right rim where light refracts through it. Top right: the same jewel glowing from inside in {RACE glow}, the light contained within the jewel and its bezel with no glow spilling outside it. Bottom left: {RACE stud}. Bottom right: {RACE small corner ornament}.

The Spark is a separate black-plate image (T-GLOW wording with "a small four-pointed star glint"). It belongs to the Armed state, which is outside this pilot.

**T-CAPS:**
> Subject: four separate frame corner pieces in a 2 by 2 grid, each in its own corner position: the top-left corner piece in the top-left quarter, top-right in the top-right, bottom-left in the bottom-left, bottom-right in the bottom-right. Each is an L-shaped corner where two frame bands meet, with both band stubs short and cut off square. All four share one design adapted to their corner, not mirrored copies: the light comes from the upper left on all four. A thin bright inner lip runs along the inside of each band stub, separated from it by a thin dark contact groove. Wide flat {KEY} gaps around and between them, and nothing touches the image edge. {RACE: caps (surface or crest)}

**T-RUNS-H:**
> Subject: two separate long straight horizontal frame bands of the same design, one across the upper third and one across the lower third of the image, each running the full image width and cut off cleanly by the left and right image edges, with flat {KEY} above, between and below them. The upper band is a top edge: its upper face catches the light. The lower band is a bottom edge: its upper face is in shadow and its lower face darker still. Each band keeps exactly the same cross-section profile along its whole length, with a thin bright inner lip along its inner edge behind a thin dark contact groove. Real material texture runs along it, but there are no bands, rivets, studs, clamps or other separate hardware anywhere on it. {RACE: run}

**T-RUNS-V:** the same as T-RUNS-H, rotated in wording: "two separate long straight vertical frame bands … one in the left third and one in the right third, each running the full image height and cut off by the top and bottom edges … the left band is a left edge whose left face catches the light; the right band is a right edge whose right face is in shadow." The race line is the same as for the horizontal runs, with the grain running vertically.

**T-SHADE:**
> Subject: shadow only, on pure flat white #FFFFFF. A soft dark inner shadow around the inside edge of a rectangle about two times as wide as tall, filling about 85% of the image: darker along the top and left inside edges and lighter along the bottom and right, fading smoothly to pure white towards the centre. Pure white outside the rectangle and in the centre. No lines, no objects, no texture, no colour.

**T-FILL:**
> Subject: one square swatch of {RACE fill}, seen straight on, filling about 85% of the image, with flat {KEY} padding on all sides. One uninterrupted surface, evenly lit edge to edge with no vignette, no frame and no gradient. Fine painterly texture with the same density everywhere, and very low contrast so that text can sit anywhere on it. No single feature stands out.

**T-PLAQUE:**
> Subject: one title plaque, a long horizontal plate about five times as wide as tall, seen straight on, filling about 85% of the image width, with {KEY} padding around it. A decorated left end and a decorated right end. Between them, a plain flat central panel whose texture is the same along its whole length so it can be stretched. Nothing written on it. {RACE plaque}

**T-DIVIDER:**
> Subject: one horizontal divider, a long thin bar spanning about 90% of the image width, seen straight on, centred, with {KEY} all around. A small ornamental finial at each end. The shaft between the finials is plain and uniform along its whole length. {RACE divider}

**T-ORNAMENTS:**
> Subject: four separate decorative pieces in a 2 by 2 grid, each centred in its quarter with wide flat {KEY} gaps, seen straight on and lit from the upper left. {RACE ornaments}

### 8.4 Race lines

| Slot | Human | Orc | Night Elf | Undead |
| --- | --- | --- | --- | --- |
| frame (P01) | Grey ashlar stone band with a polished antique-gold inner lip; each corner a square stepped steel block with a brass shoulder plate | Rough-hewn dark timber band with a dark hammered-iron inner lip; each corner a black iron L-bracket with faceted pyramid bolts and one short spike | Pale grey-green stone band with a thin moon-silver inner lip; each corner a silver leaf-shaped guard with a tiny violet crystal | Blue-black cracked crypt stone band with a corroded olive-bronze inner lip; each corner a squared stone block with a brass pyramid stud |
| face (P02) | Deep glassy cobalt-blue enamel, navy at the edges, gold-flecked | Dark oiled timber with long grain, red-brown, faint ember light in the grain | Dark polished bark-brown wood with a faint teal-violet aurora sheen | Dark slate with faint fel-green light seeping through hairline cracks |
| glow | sky blue #4FA8FF | ember orange #FF7A3D | teal #14B8A6 shading into violet #8B5CF6 | cold green #4ADE80 shading into violet #8F6EBA |
| disabled | slate grey | ashen grey-brown | grey stone | dead grey |
| jewel | a square-cut cobalt gemstone in a polished gold bezel | a round ember-orange stone in a black iron spiked setting | a faceted violet crystal in a moon-silver leaf setting | an oval deep-amethyst cabochon in a corroded bronze talon setting |
| stud | a polished brass dome rivet | a black iron pyramid rivet | a small moon-silver leaf stud | a tarnished brass pyramid stud |
| small corner ornament | a tiny gold filigree corner bracket | a tiny iron corner spike | a tiny curled vine with two leaves | a tiny bone claw tip |
| caps: crest (P08) | Projecting steel lancet-ear shoulders, each a pointed diamond-shaped forged flange flanked by two tiny dome rivets, with gold trim and a cobalt jewel, wider than the band | Heavy iron shoulders with two outward spikes and leather lashing | Sweeping moon-silver leaf wings with a violet crystal | Bone claws curling around a brass-studded stone block |
| caps: surface (P09) | A large square stepped ashlar corner block topped with a polished brass plate, two dome rivets and a cobalt jewel, with a gold filigree bracket reaching into the inner corner | Overlapping log-cabin beam ends lashed with crossed leather, wrapped by a black iron L-bracket with pyramid rivets and an outward spike | The two upper corners: a mossy stone corner block crowned by overlapping serrated leaves with clear midribs, held by a moon-silver leaf guard with a violet crystal. The two lower corners: the same stone block gripped by a gnarled bark root with few leaves, and the same silver guard and crystal | A skull with clawed bone fingers gripping a cracked crypt-stone corner block, a brass pyramid stud, thin fel-green light in the cracks |
| run (P10, P11) | A course of chunky dressed blue-grey ashlar blocks, each about two and a half times as long as the band is thick, with chipped edges and pitch-black mortar joints, then a polished brass fillet, then a channel of cobalt enamel, then the thin gold inner lip | A rough-hewn timber beam painted with three to five bold sweeping grain strokes across its width, notched edges and sparse red ochre war-paint streaks, then the dark iron inner lip | A course of weathered pale stone slabs with one dark bark root twisting along the top of the stones and looping back on itself so the pattern can repeat, moss on the upper edge only, then the moon-silver inner lip | A band of fractured crypt stone with long pale bones laid end to end along it, thin fel-green light in a few cracks, then the olive-bronze inner lip |
| fill (P13) | Deep navy slate stone, faint fine grain | Charred dark hide stretched flat, very faint creases | Dark earthen bark-brown stone, faint soft mottling | Blue-black crypt stone, faint mineral flecks |
| paper (P14) | Warm aged parchment, faint fibres | Pale scraped hide, faint pores | Pale silvery leaf-paper, faint veins | Grey-green burial linen, faint weave |
| plaque | Grey stone plate with a polished gold border and pointed hexagonal ends with steel spear finials | Timber plank bound by iron straps at each end, a bone tusk lashed to each end | Stone plate with a moon-silver rim, a curled vine scroll and a violet crystal at each end | Crypt stone plate with a bone rim and a small ribcage crest at each end |
| divider | A thin gold rod with small steel spear-point finials | A thin iron bar with spiked finials and a leather wrap at each end | A thin silver vine stem with a leaf finial at each end | A thin bone shaft with knuckle-joint ends |
| ornaments (P17) | Top left: a gold filigree inner-corner bracket. Top right: a cobalt jewel in a gold diamond clasp. Bottom left: a small steel shield-shaped boss without any emblem. Bottom right (rhythm piece): a small hammered steel plate with two brass dome rivets, made to sit across a stone band | Top left: a bleached bone tusk lashed with rawhide (pointing down). Top right: the same tusk pointing down, painted for the right side. Bottom left (rhythm piece): a black iron band wrapping a beam, one short spike, crossed rawhide lashing beside it. Bottom right: a 45° iron corner gusset plate with two bolts | Top left: a leaf cluster with a curling tendril, hanging left. Top right: a different leaf cluster hanging right. Bottom left (rhythm piece): a moss tuft with two small leaves, sitting on a top edge. Bottom right: a moon-silver crescent clasp with a violet crystal | Top left: a slung rusted iron chain, a short diagonal drape. Top right: a tattered grey-blue cloth hanging, ragged bottom edge. Bottom left (rhythm piece): an iron clamp around a bone with a brass pyramid stud. Bottom right: a bone ribcage crest piece |

### 8.5 Pilot exit

- The Human kit passes §7 with Opus integrating and Neon reviewing (or the reverse).
- Button and Card render in a pilot preview at 360, 768 and 1440 widths, DPR 1 and 2, in every state, with screenshots beside the concept.
- Measured bytes are recorded against §5.2, and the caps are frozen or revised.
- OrcDev approves Human, then the other three races repeat P01–P17.

## 9. Changes to existing tools and contracts

| Item | Change |
| --- | --- |
| `scripts/assets/frames.py` | Remove the 1 px profile and median runs. Add run periodisation, cap and ornament cropping with anchors, 3-slice, and per-DPR export |
| `scripts/assets/tiles.py` | Add the low-frequency flatten step, larger tiles (512 px at 2×) and text-zone metrics |
| `scripts/assets/budgets.csv`, `face-insets.csv` | Replace with a v2 part manifest: part, race, class, slices (%), anchor, bleed, DPR files and caps |
| `scripts/ingest-frames`, `scripts/index-art` | Emit remote-URL CSS (with image-set) and the local data-URL flavour from one manifest |
| `scripts/check-assets` | Allow only the canonical `/art/v2/` origin. Add the §7.1 checks. Keep the decoded-hash check for the local flavour |
| `styles/recipes.css` | Adopt the §6 structure (face, glow and ornament spans), keeping state hooks, focus and forced colours |
| `docs/rebuild-plan.md` | Amend the manifest table (sizes and file counts), "Never rely on a remote image" (Q6), the 850 KiB budget, and the "From JPEG to exact parts" steps 2 and 5 |

The shipped-file count grows from 148 to about 17 parts × 2 DPRs per component family per race. The pilot measures the real count and the plan gets a revised manifest.

## 10. Decisions for OrcDev

1. **First pilot race:** Human (recommended) or Orc.
2. **Remote URLs as default with a local data-URL flavour** (Q6 kept, plus a CSP and offline escape). Confirm.
3. **Native 2K:** not needed for the pilot. Reopening a 2K route (Flow images or the Vertex API) would help only Hero fills and the home vista.
4. **Budgets** in §5.2 replace the 850 KiB install cap. Frozen after the pilot measures them.
