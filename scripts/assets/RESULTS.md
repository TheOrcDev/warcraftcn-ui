# Human pilot codec results

All sixteen accepted Human picks passed private and public audits at both densities.
WebP encoding used cwebp 1.6.0 with `-sharp_yuv -m 6 -alpha_q 100`.
Pairs show 1× then 2×. Button excludes P08 pending acceptance.

| Part | Quality | 1× bytes | 2× bytes | Measurement |
| --- | ---: | ---: | ---: | --- |
| P01 Key frame c1 | 88 | 1,964 | 4,990 | Lighting 1.267 / 1.227 |
| P02 Rest face c2 | 86 | 276 | 478 | SSIM 0.9658 / 0.9753, gold contrast 6.20 / 6.14 |
| P03 Belly glow c2 | 80 | 238 | 434 | Hover gold contrast 4.76 / 4.75, selected white 4.95 / 4.93 |
| P04 Pressed face c5 | 86 | 238 | 416 | SSIM 0.9703 / 0.9768, brightness 56.5% / 56.9% of rest |
| P05 Disabled face c4 | 86 | 138 | 246 | SSIM 0.9830 / 0.9887, muted contrast 4.29 / 4.36 |
| P06 Rim glow c1 | 80 | 386 | 656 | Peak aspect 2.600 / 2.569 against 2.544 |
| P07 Jewels c3 | 90 | 1,004 | 2,284 | Lit bezel ratio 1.314 / 1.307 |
| P09 Keep caps r2-c3 | 90 | 6,702 | 16,038 | Upper-left lighting 1.342 / 1.369, zero key fringe |
| P10 Horizontal runs c2 | 88 | 2,422 | 5,886 | Paired lighting 1.733 / 1.614 |
| P11 Vertical runs c2 | 88 | 2,676 | 6,632 | Paired lighting 1.605 / 1.734 |
| P12 Shade c2 | 80 | 300 | 710 | Minimum white 253 / 254 |
| P13 Stone c1 | 95 | 4,856 | 26,924 | 2× SSIM 0.9683, mean / p95 ΔE00 1.174 / 2.527 |
| P14 Paper c1 | 95 | 8,162 | 40,230 | 2× SSIM 0.9633, mean / p95 ΔE00 0.867 / 1.793 |
| P15 Plaque c2 | 88 | 3,514 | 8,882 | Decoded centre gradient 1.105 / 1.319 |
| P16 Divider c1 | 88 | 1,326 | 3,454 | Decoded centre gradient 1.275 / 1.910 |
| P17 Ornaments c5 | 90 | 3,980 | 8,934 | Chain fringe zero with both holes keyed |
| Button subtotal | | 4,244 | 9,504 | 9.28 KiB of 100 KiB at 2× |
| Card subtotal | | 33,938 | 117,690 | 114.93 KiB of 200 KiB at 2× |

Across all six Face exports, the largest mean ΔE00 was 1.026 and the largest
p95 was 1.966. Both edited outlines differed from rest by one source pixel.

Review the paper texture again in the 1× Card evidence sheet. The measured
repeat score was 0.3324 against 0.35.

## Decoded gradient ceiling

Rows show the worst gradient per part and density. Block p90 uses the encoded
image grid. All strips passed the 1.5 pre-encode gradient and 3/255 excess jump
checks. Control frame vertical sides stretch.

| Part | Density | Strip | Gradient | Block p90 | Limit |
| --- | --- | --- | ---: | ---: | ---: |
| P01 | 1× | Top | 1.621 | 1.932 | 1.932 |
| P01 | 2× | Bottom | 1.400 | 3.746 | 2.000 |
| P13 | 1× | X | 1.861 | 2.003 | 2.000 |
| P13 | 2× | X | 1.383 | 1.756 | 1.756 |
| P14 | 1× | Y | 1.446 | 1.682 | 1.682 |
| P14 | 2× | Y | 1.235 | 1.507 | 1.507 |
| P16 | 1× | Centre | 1.275 | 2.423 | 2.000 |
| P16 | 2× | Centre | 1.910 | 2.398 | 2.000 |

## Negative controls

- Unhealed Stone and Paper failed all 20 decoded probes across q80, q86,
  q88, q90 and q95 at both densities. The control kept the same crops,
  illumination correction and wrapped resize, dropping the 32 px bleed on
  each side without healing. At q95 the worst gradients were 3.898 / 2.808
  for Stone and 3.223 / 2.631 for Paper.
- Flat resizing the synthetic frame bled a gold corner into its top strip.
  Pre-encode gradients were 26.607 / 51.345. Independent slices scored zero.
- A noisy decoded strip with a 1.91 gradient passed. A pre-encode value of
  1.51 on the same record failed first. A decoded gradient of 4.85 failed
  despite larger block noise and an excess jump of only 2/255.
- Rewriting RGB under zero alpha left a clean seam unchanged.

Run `scripts/test-parts`, `scripts/test-metrics` and `scripts/test-audit` for
the synthetic controls. The Human measurements require the private sources.
