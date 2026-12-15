# Pilot paint checks

Run `scripts/audit-parts --stage /private/stage` after v2 ingest. It verifies
the pre-encode luma variance against the private master, reports each measurement
and lists all misses. In CI, `scripts/check-assets` uses the recorded variance and
source outlines from the reviewed CSV. Use `--policy path.json` for experiments.

The policy uses inclusive lower and upper bounds. Null means unbounded. Set
hard on rigid keyed pieces for the acutance check. Keep face IDs ending in
-rest, -pressed and -disabled and stage their matching crops together.

The hardware check allows two CSS pixels of silhouette variation for grain.
Bevel normals come from the distance to the alpha boundary. The black plate
background is measured away from pixels at or above 5% intensity. White
plates sample the outside edges and central fifth. These are proxies. Inspect
light direction, plate texture, hardware and halos again in the visual review.
