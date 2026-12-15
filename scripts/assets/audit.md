# Pilot paint checks

Run `scripts/audit-parts --stage /private/stage` after v2 ingest. It verifies
the reviewed CSV against the private masters and lists every missed limit.
Compare the pre-encode export with the decoded WebP using mean RGB SSIM
and mean and p95 ΔE00 for fills at 2× and faces at 1× and 2×.
All matted parts (M) retain their Laplacian variance check. Public CI checks
the measured values recorded alongside the reviewed hashes. Use `--policy path.json` for experiments.

Both densities use the per-kind WebP quality in gate.json. Ingest records
the quality and pre-encode seams alongside each hash. Private audits
recompute the seams from the master and public CI checks the recorded values.
Compare premultiplied RGB over every repeating axis. The Control frame
stretches its vertical sides, so only its top and bottom repeat.

Before WebP encoding, the jump limit is 3/255 and the gradient limit is 1.5.
For decoded strips at least 48 pixels long, keep the same jump limit and
use the 90th percentile of the strip's own 16-pixel block-boundary
gradients as the limit, clamped to [1.5, 2.0]. Count blocks from the encoded
image origin, including the inset before each strip. Shorter strips use
only the pre-encode check. Inspect the decoded repeats in the visual gate.

For a decoded fill, test each axis independently. If its internal mean
absolute difference is strictly below 0.6/255, use the absolute mean wrap
difference ≤ 1.5/255 in place of the gradient ratio. Keep the excess jump,
pre-encode and repetition checks. Inspect a 3×3 sheet at both densities.

Measure repetition on each decoded density. Find 5×5 local maxima on the
circular L* autocorrelation with wrap-around, then exclude the central
8 CSS px radius. The highest remaining peak must be ≤ 0.35.

The policy uses inclusive lower and upper bounds. Null means unbounded. Set
hard on rigid keyed pieces for the acutance check. Keep face IDs ending in
-rest, -pressed and -disabled and stage their matching crops together.

The hardware check allows two CSS pixels of silhouette variation for grain.
Bevel normals come from the distance to the alpha boundary. The black plate
background is measured away from pixels at or above 5% intensity. White
plates sample the outside edges and central fifth. These are proxies. Inspect
light direction, plate texture, hardware and halos again in the visual review.

For translucent rim pixels, compare the nearest fully opaque paint within
two CSS pixels. Measure shift on the positive part of each colour's projection
toward the key. Compare bevels over three CSS pixels at every density.
Stage each pair of standalone runs together. Append `-top` and `-bottom`
to one shared horizontal ID, or `-left` and `-right` to one shared vertical
ID. The audit compares the outer three CSS pixels across the pair. Glow hue uses
the 95th percentile of angular error from the race's colour range across
the brightest 5% of coloured paint, excluding near-white cores.

For a glow plate, a crop can supply `registration` instead of `box`. Set
`ridge` to the ring's peak bounds on the plate and `opening` and `frame` to
the opening and outer bounds on the reference. Each is a left, top, right,
bottom rectangle. Ingest solves the sample box independently on both axes,
checks the registered aspect within 3%, and records the resolved source box.
For the lit jewel only, exclude the stone from the bezel check using
the race's Lab hue range in degrees and minimum chroma in `gate.json`
(`litGem`). The alpha silhouette stays intact. The non-Human ranges are
initial settings for the §8.4 colours and need verification on real picks.

Run `scripts/test-fill-picks /path/to/artv2-pilot` with the private source
sheets and cwebp 1.6.0. At q95 the accepted Orc P13 and P14 measure
0.156/0.133 and 0.136/0.104 at 1×/2×. The two 900 px Orc grid crops
and rejected Human checkerboard must still fail at 1× (0.361, 0.435,
0.354). Synthetic grid and soft-spot controls run in CI.

For every race include the matching P02 in a state batch. Before resizing,
scale linear RGB uniformly by the target times the ratio of rest to state
mean Y in the middle 60% × 50% of each source crop. The receipt includes
the gain and reference hash. Check the complete Button by eye at both
densities after the numeric audit. Glow receipts record the scalar p99
black floor removed from the outer 4% border, capped at four levels.

Only hot-rose mattes get a second colour pass. Inside seven source pixels
of transparency, replace visible key-hued RGB with the nearest clean
opaque RGB. Keep alpha and recheck the original silhouette threshold.
