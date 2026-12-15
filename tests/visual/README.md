# Legacy visual checks

Use Linux x64 with Docker, GNU tar, zstd and the Node and pnpm versions pinned by the repo. Run `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm visual-check` from the project root.

Rebuild after editing the app. The script runs the production server and Chromium inside the pinned Playwright image.

Open `/preview/tabs?race=elf&theme=dark` in the site to inspect a fixture. Use a component filename without the extension. The isolated document keeps Radix portals and the Sonner host outside Fumadocs. Race values are `default`, `human`, `orc`, `elf` and `undead`. Themes are `light` and `dark`. Interact with the controls to see transient states.

The suite discovers top-level TSX files. Add corresponding entries to the preview map, the themed and passive lists and any state-specific steps. It captures the first rendered example on each real docs page as well as standalone states at DPR 1. The runner blocks external traffic. Both the docs and previews load local art and fonts.

Each component has one lossless tar.zst archive. Playwright reads ordinary PNG and CUR files under `coverage/expected/` after extraction. Identical images share one archive entry through tar hard links. Non-default toasts skip the identical triggers and tabs omit the duplicate pressed view. Standalone captures use the padded fixture bounds unless a portal is open.

The default check never writes missing references. It ignores one-level RGB rounding in Chromium (Playwright threshold 0.005) and allows zero pixels beyond that threshold across the entire screenshot, including corners, seams and focus rings. Native cursors are absent from headless screenshots, so the test displays the actual CUR inline and compares its bytes including hotspot coordinates.

Inspect failures under `coverage/visual/` or the CI visual-diffs artifact. Filter by test name or project. For an intentional change, inspect the diff first, then explicitly regenerate only the affected cases and rerun comparison. The bare `--update-snapshots` flag detaches shared files and repacks the references after a successful run. Review the extracted files before committing.

```sh
pnpm visual-check --grep 'tabs elf' --project 360-dark
pnpm visual-check --grep 'tabs elf' --project 360-dark --update-snapshots
pnpm visual-check
```

## Known legacy issues

- Frame buttons without sizing utilities can collapse around the text. See button rest.
- Pale labels have low contrast on light hosts. Input and textarea have no obvious invalid or keyboard focus treatment.
- The MDX examples include fixed widths that overflow narrow screens. Compare the phone and desktop docs captures.
- Expanded toast stacks can cover their own controls on phones. The harness activates additional variants by keyboard.

These references record the existing visuals. They do not represent accessibility approval or motion certification.
