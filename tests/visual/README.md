# Legacy visual checks

Use Linux x64 with Docker, GNU tar, zstd and the Node and pnpm versions pinned by the repo. Run `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm visual-check` from the project root.

Rebuild after editing the app. The script runs the production server and Chromium inside the pinned Playwright image.

Open `/preview/tabs?race=elf&theme=dark` in the site to inspect a fixture. Use a component filename without the extension. The isolated document keeps Radix portals and the Sonner host outside Fumadocs. Race values are `default`, `human`, `orc`, `elf` and `undead`. Themes are `light` and `dark`. Interact with the controls to see transient states.

The suite discovers top-level TSX files. Add corresponding entries to the preview map, the themed and passive lists and any state-specific steps. It captures the first rendered example on each real docs page as well as standalone states at DPR 1. The browser blocks external traffic. Both the docs and previews load local art and fonts.

Each component has one lossless tar.zst archive. Playwright reads ordinary PNG and CUR files under `coverage/expected/<slug>/` after extraction. Each slug has its own directory so `button` and `button-group` remain independent. Identical images share one archive entry through tar hard links. Non-default toasts skip the identical triggers and tabs omit the duplicate pressed view. Standalone captures use the padded fixture bounds unless a portal is open.

The default check never writes missing references. It ignores one-level RGB rounding in Chromium (Playwright threshold 0.005) and allows zero pixels beyond that threshold across the entire screenshot, including corners, seams and focus rings. Native cursors are absent from headless screenshots, so the test displays the actual CUR inline and compares its bytes including hotspot coordinates.

Inspect failures under `coverage/visual/` or the CI visual-diffs artifact. Filter by test name or project. For an intentional change, inspect the diff first, then explicitly regenerate only the affected cases and rerun comparison. Use `-u`, `--update-snapshots` or `--update-snapshots=<mode>` to detach shared files before Playwright starts. Review the extracted files and manifest diff.

**Repack on Linux/Docker** with GNU tar and zstd. The host runs the packer outside the Playwright container. Use a Linux host or run the entire update from a Linux environment with Docker access. Different zstd versions can produce different compressed bytes. After a successful update the runner compares each touched component's uncompressed tar with the pinned one. It preserves the original digest for identical tar bytes and compresses only changed or new archives into the ignored cache, updating `tests/visual/manifest.json`.

```sh
pnpm visual-check --grep 'tabs elf' --project 360-dark
pnpm visual-check --grep 'tabs elf' --project 360-dark --update-snapshots
pnpm visual-check
```

## Reference storage

The manifest pins a release tag, byte length and SHA-256 per component. The runner reads `coverage/visual-cache/<sha256>.tar.zst` or downloads that filename anonymously from the project's GitHub Release. It verifies both length and digest on every read before extraction. A corrupt cache entry is deleted and fetched again. The runner rejects a conflicting Content-Length before reading the body and checks the actual bytes even when that header is absent. A missing or invalid download fails the run. After migration, Actions restores only the exact manifest's cache.

During migration only, `"bootstrap": true` permits a release 404 to use the original archives at commit `d0569a7e67df1917ea193b0b73d13887611b30c9` from local Git or the public raw URL for shallow clones. The same verification applies. This cannot supply changed baselines.

### One-time migration after owner approval

Run these commands from the **repository root of a reviewed checkout containing PR #69**. Use an authenticated GitHub CLI with repository contents write access. The first command creates the fixed tag and a public prerelease excluded from Latest. Keep the release open for new assets and never move the tag.

```sh
gh release create visual-baselines-v1 --repo TheOrcDev/warcraftcn-ui \
  --target d0569a7e67df1917ea193b0b73d13887611b30c9 --prerelease --latest=false \
  --title "Visual baselines v1" --notes "SHA-256-pinned visual regression references."
node tests/visual/upload.mjs
node tests/visual/upload.mjs --upload
```

After all 18 uploads, make the following changes together in the switch commit.

1. Remove `bootstrap` from `tests/visual/manifest.json`.
2. Delete the `seed` constant and the entire 404 fallback branch (Git and raw URL) from `tests/visual/baselines.mjs`. Download directly from the release. Remove the bootstrap test and its `seed` import from `tests/visual/storage.test.mjs`.
3. Delete the `storage` step and the cache step's `if:` in `.github/workflows/visual.yml`. Keep the manifest-keyed cache step.
4. Remove the migration instructions and bootstrap note from this guide.

Before committing, verify a cold run from the same repository root. Clearing the cache also deletes unpublished local archives, so use a checkout with no pending baseline changes.

```sh
rm -rf coverage/visual-cache
node --test tests/visual/storage.test.mjs
pnpm visual-check
```

All archives must now download from the public release. Retain earlier assets for historical checkouts.

### Later changes

Run `node tests/visual/upload.mjs` for a read-only dry run. It requires the release to exist, checks all pages of assets and reports matching and missing files. Have a trusted maintainer reproduce and review the changed references locally, then run the uploader with `--upload` before submitting the new manifest. It requires an existing release, skips matching assets and never replaces an asset. Keep write credentials out of PR jobs. Commit only the manifest alongside the code changes.

## Known legacy issues

- Frame buttons without sizing utilities can collapse around the text. See button rest.
- Pale labels have low contrast on light hosts. Input and textarea have no obvious invalid or keyboard focus treatment.
- The MDX examples include fixed widths that overflow narrow screens. Compare the phone and desktop docs captures.
- Expanded toast stacks can cover their own controls on phones. The harness activates additional variants by keyboard.

These references record the existing visuals. They do not represent accessibility approval or motion certification.
