# Legacy visual checks

Use Linux x64 with Docker, GNU tar, zstd and the Node and pnpm versions pinned by the repo. Run `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm visual-check` from the project root.

Rebuild after editing the app. The script runs the production server and Chromium inside the pinned Playwright image.

Open `/preview/tabs?race=elf&theme=dark` in the site to inspect a fixture. Use a component filename without the extension. The isolated document keeps Radix portals and the Sonner host outside Fumadocs. Race values are `default`, `human`, `orc`, `elf` and `undead`. Themes are `light` and `dark`. Interact with the controls to see transient states.

The suite discovers top-level TSX files. Add corresponding entries to the preview map, the themed and passive lists and any state-specific steps. It captures the first rendered example on each real docs page as well as standalone states at DPR 1. The browser blocks external traffic. Both the docs and previews load local art and fonts.

Each component has one lossless tar.zst archive. Playwright reads ordinary PNG and CUR files under `coverage/expected/<slug>/` after extraction. Each slug has its own directory so `button` and `button-group` remain independent. Identical images share one archive entry through tar hard links. Non-default toasts skip the identical triggers and tabs omit the duplicate pressed view. Standalone captures use the padded fixture bounds unless a portal is open.

The default check never writes missing references. It ignores one-level RGB rounding in Chromium (Playwright threshold 0.005) and allows zero pixels beyond that threshold across the entire screenshot, including corners, seams and focus rings. Native cursors are absent from headless screenshots, so the test displays the actual CUR inline and compares its bytes including hotspot coordinates.

Inspect failures under `coverage/visual/` or the CI visual-diffs artifact. Filter by test name or project. For an intentional change, inspect the diff first, then explicitly regenerate only the affected cases and rerun comparison. Use `-u`, `--update-snapshots` or `--update-snapshots=<mode>` to detach shared files before Playwright starts. Review the extracted files and pin diff.

**Repack on Linux/Docker** with GNU tar and zstd. The host runs the packer outside the Playwright container. Use a Linux host or run the entire update from a Linux environment with Docker access. Different zstd versions can produce different compressed bytes. After a successful update the runner compares each touched component's uncompressed tar with the pinned one. It preserves the original digest for identical tar bytes and compresses only changed or new archives into the ignored cache, writing one override per changed slug in `tests/visual/pins/`.

```sh
pnpm visual-check --grep 'tabs elf' --project 360-dark
pnpm visual-check --grep 'tabs elf' --project 360-dark --update-snapshots
pnpm visual-check
```

## Reference storage

The base manifest plus per-slug pins specify a release tag, byte length and SHA-256 per component. The runner reads `coverage/visual-cache/<sha256>.tar.zst` or downloads that filename anonymously from the [visual-baselines-v1 prerelease](https://github.com/TheOrcDev/warcraftcn-ui/releases/tag/visual-baselines-v1). It verifies both length and digest on every read before extraction. A corrupt cache entry is deleted and fetched again. The runner rejects a conflicting Content-Length before reading the body and checks the actual bytes even when that header is absent. A missing or invalid download fails the run. Actions restores the base cache. New pins fetch by digest.

To verify public downloads from the repository root, run `rm -rf coverage/visual-cache` followed by `pnpm visual-check`. This clears unpublished archives too, so use a checkout with no pending baseline changes.

### Publishing baseline changes

Run `node tests/visual/upload.mjs` from the repository root for a read-only dry run. The authenticated GitHub CLI checks every page of release assets and reports matching and missing files. A trusted maintainer with repository contents write access should reproduce and review changes locally, then run `node tests/visual/upload.mjs --upload` before submitting new pins. Keep the tag fixed and retain all earlier assets for historical checkouts. The uploader skips matching assets and never replaces an asset. Keep write credentials out of PR jobs. Commit only the changed pins alongside code changes.

## Plug in one rebuild lane

1. Default-export a no-props component from `components/rebuild-samples/<slug>.tsx`. The gallery makes it inert. The rebuild preview is interactive.
2. Optionally export `LegacyPreview({ faction })` from that file for `/preview/<slug>`. It takes effect only when rebuilt. Label controls and preserve the states targeted by Playwright.
3. In `registry/items/<slug>.json` set `"rebuilt": true` and `"art": ["keep", "stone", "paper"]` (Card example). Import each `./art/<id>.css` from your slug CSS. Only listed pending placeholders may omit race files. Restart dev after adding a file.
4. Run `pnpm build`, then `node tests/visual/baselines.mjs button` (replace button with your slug). This includes transitive registry and direct MDX consumers, including Badge, Pagination and Toast for Button.
5. Inspect diffs. For intentional changes run `node tests/visual/baselines.mjs button --update`, review the changed pins and run `pnpm visual-check` to catch indirect example usage. Repeat for any additional affected slug.
6. Run `node tests/visual/upload.mjs`, then `node tests/visual/upload.mjs --upload` locally after review. Only append SHA-named archives to the existing `visual-baselines-v1` prerelease. Never replace assets or create tags or releases.
7. Commit `tests/visual/pins/<affected-slug>.json` for each changed archive. Leave the base manifest alone. If lanes overlap, regenerate the affected pins after rebasing.

## Known legacy issues

- Frame buttons without sizing utilities can collapse around the text. See button rest.
- Pale labels have low contrast on light hosts. Input and textarea have no obvious invalid or keyboard focus treatment.
- The MDX examples include fixed widths that overflow narrow screens. Compare the phone and desktop docs captures.
- Expanded toast stacks can cover their own controls on phones. The harness activates additional variants by keyboard.

These references record the existing visuals. They do not represent accessibility approval or motion certification.
