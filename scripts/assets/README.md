# Asset tools

Run from the repo root with uv and system Cairo (for the three legacy SVGs). The executable scripts pin Python dependencies independently of the docs app.

```sh
pnpm assets:test
pnpm assets:check
scripts/process-assets /tmp/master.png scripts/assets/sample.json /tmp/frame.webp
```

The test flattens the existing small button onto magenta with 8px padding and processes it twice per codec. The sample recipe fits that 792×255 input. Pass a private sRGB master and your own recipe for real exports. Keep the master and JSON receipt outside the repo.

- Set `size` to encoded width and height, `kib` to the compressed cap and `inset` to vertical then horizontal pixels. Use the planned values in `budgets.csv`.
- Supply each directional crop as left, top, width, height. Reserve twice the target thickness and one full repeat. The processor averages each straight run along its length, keeps oriented corners and leaves the aperture clear. Omit both inset and crops for an ordinary resize.
- Omit `key` for pre-matted sources. Otherwise use a contrasting flat RGB key, a per-channel tolerance and optional `holes` containing interior seed coordinates as [x, y] pairs. Fringe recovery requires a measurable key cast and a matching adjacent foreground sample. Neutral keys only remove connected regions. Inspect edges against black, gray and white.
- Choose PNG or WebP by extension. Capture stdout alongside concept, model, prompt, state and consumers in the private job record.

The checker freezes legacy paths, bytes and SHA-256 in `legacy.csv`. Remove rows as assets retire. A new library ID activates all four race checks. Put exports under `components/ui/warcraftcn/assets/<race>/` and site exports in `public/site/`. Check seams, highlights and silhouette differences visually before approving a kit.
