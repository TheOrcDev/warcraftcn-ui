# Rebuild plan amendments for Art v2

These amendments supersede the production manifest, JPEG processing steps 2 and 5,
and registry transport and cost rules of the Phase 0 plan (37e9afd). The full
Phase 0 document lives on the phase0/plan branch.

## Pilot inventory

Start with Human, then Orc, Night Elf and Undead. Each accepted part has two
WebPs. Count the rows in scripts/assets/parts-v2.csv twice for the total. The
old fixed count of 148 and batch-1 insets apply only to legacy inventory.

| Component | Paint | CSS dimensions | Per race 1× / 2× |
| --- | --- | --- | --- |
| Button | Key with Crest, faces, jewels and light plates | 7 px band, 18 px corners, two 44 px shoulders | 45 / 100 KiB |
| Card | Keep, shade, caps, hardware, ornaments, Stone and Paper | 20 px band, 48 px caps, 256 px tiles | 80 / 200 KiB |

Use one native 1K NB3 painting per request. Never upscale. Use magenta for matted
stock, hot rose (#FF0080) for Night Elf and green (#00FF00) for Undead
jewels. Crop opaque faces and fills inside their painted outlines. Keep black light and white shadow plates opaque for additive and
multiply blending. Preserve directional paint, find repeat periods and blend
seams in linear light. Place hardware separately between caps. Flatten and
heal fills. Export both densities directly from the master and retain private
proofs. Never assemble new edges from a single cross-section.

For the pilot, name the four caps `keep-cap-ul`, `keep-cap-ur`, `keep-cap-bl`
and `keep-cap-br`. Export P08 as `crest-shoulder-left` and `crest-shoulder-right`
(kind cap), P07 as `jewel-rest` and `jewel-lit`, and the hardware as `rhythm`.
Use `keep-frame` for the P10 and P11 assembly. Match the size and bleed
variables to the measured anchors. Keep the 1 px stripe path isolated to
reproduction of archived batch-1 builds.

## Delivery

After review, append exports under public/art/v2 and update the active
manifest. Run scripts/index-art and import the generated styles/v2 component
sheet from its pilot recipe. Use image-set for sprites and tiles. Sliced paint
uses percentage insets and resolution queries to avoid gaps at 2×.

The default install fetches active paint from https://www.warcraftcn.com
under /art/v2/. Permit this origin in img-src. Requests disclose visitor IP
and potentially referrer to the host. Keep published hashes immutable and
available through at least twelve months after the next major version.
Use @warcraftcn/local/button or @warcraftcn/local/card for offline installs
with img-src data: allowed. This embeds all races and densities. Use one
flavour throughout an install.

Replace the 850 KiB ceiling with the transfer limits above, 10 KiB remote
art CSS or 1.6 MiB local art CSS per component and 4 MiB per race at 2×
across the library. Measure before freezing. Keep the 600 KiB cold route
image limit, LCP ≤ 2.5 s and CLS ≤ 0.1.
