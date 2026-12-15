# Warcraftcn rebuild plan

**Approved plan · 15 December 2026 · [baseline 67dfa8e](https://github.com/TheOrcDev/warcraftcn-ui/tree/67dfa8e)**

One release brings together 18 rebuilds, 18 additions, the docs and the registry. Each component has four complete painted skins. The target is Classic Warcraft III at HD crispness. Repair installation first, approve the four visual directions, then prove the system with 16 pilot combinations before scaling to 144 component/race combinations.

This revision incorporates `docs/rebuild-plan-review.md` and `docs/research/wc3-ui-research.md`. OrcDev approved Phase 0 implementation on the integration branch. No new art or component redesign belongs in Phase 0. The separate install-only hotfix to main remains undecided. No merge or release is authorized.

## Timeline

Six implementation phases with a mandatory design review between 0 and 1. Estimates include component tests, examples and MDX. Four Astra lanes share the work. Art production and owner approvals have their own schedule below.

### 0 · Make installs measurable · 9–13 worker-days

A creates CI, locks tooling, declares all planned dependencies including the Radix umbrella, and builds the generator and install harness. D captures public APIs and the broken v1 fixture, formats the legacy tree once with Ultracite and enables Biome across the whole library. B then owns one isolated mechanical PR splitting the 981-line stylesheet, updating all 18 TSX imports, consolidating legacy images and replacing remote URLs. This PR and D’s format-only pass are explicit size exceptions. Finish them before parallel component work. C owns preview isolation, visual runner and browser config. Exit with check-assets, visual-check, registry and consumer jobs running, 18 working individual legacy installs on the integration preview, and visual defects recorded. A separate legacy hotfix remains an owner decision.

### Design gate · Research and approved concepts · prerequisite to phase 1

**Concept status.** OrcDev approved Human (`human-ui-kit-1`) and Orc (`orc-ui-kit-1`). The Image Gen Coordinator is revising Night Elf and Undead. Phase 0 needs no concept images. The design gate remains open until both remaining kits receive approval.

Use the research sections 1–9 and the 38 local studies in `docs/research/wc3-refs/` for human comparison. Compare RoC/TFT menu hierarchy, options density, the two HUDs, normal/pushed buttons, edit box, dialog, four slot materials and four icon states at real size. Opus records what each approved concept preserves or changes. Neon checks coverage against the component map and originality constraints. OrcDev approves one original NB3 kit sheet per race or returns specific changes. Freeze each approved sheet’s ID, hash, crop notes, palette, lighting and silhouette vocabulary. The image coordinator translates these into versioned written style references prefixed to every asset prompt. Never feed game references to a model or export pixels from a concept sheet. Block production painting and phase 1 until all four directions pass. The chosen Classic anchor and four skins are settled.

### 1 · Prove four kits · 11–16 worker-days

B first lands the shared recipe layer, typography, motion and token contract with Opus and Neon review. Then A Button, B Textarea, C Card and D Tabs prove the command face, resizing, heavy panel and selected state in all four races. Include a command-state strip, portrait and cursor scale samples. Test compressed bytes, 1×/2× seams, light/dark hosts, reduced motion and keyboard use. OrcDev signs off the 16 combinations and motion sheet before the remaining production batches. Freeze measured budgets or revise the estimates explicitly.

### 2 · Finish the existing library · 18–26 worker-days

First Input, Label, Badge, Avatar, Checkbox, Radio Group, Skeleton and Spinner. Then Accordion, Dropdown Menu, Tooltip, Pagination, Cursor and Toast. Exit with 18 components × four skins, passing old examples, migration fixtures and matching pages, sources and endpoints on preview.

### 3 · Complete requested features · 10–15 worker-days

Build Dialog, Progress, Slider, Toggle and Switch, then Toggle Group. Use the 24-component milestone solely for internal review. Verify all issue requirements and 96 race combinations on preview. No production switch.

### 4 · Complete common compositions · 14–21 worker-days

Add Field, Native Select, Button Group, Separator, Alert, Popover and Collapsible, then Select, Table, Breadcrumb, Alert Dialog and Sheet. Exercise a settings panel, confirmation, 4-column × 3-row command card, resource bar and sortable roster from installed files. Require all 36 components × four skins.

### 5 · Certify one release · 6–9 worker-days

A checks the frozen preview graph and rollback. B certifies the art manifest and budgets. C checks docs, search and navigation. D coordinates full browser and assistive-technology evidence. Attach the exact SHA, clean install logs, migration report, grouped diffs, notices, issue mapping and release notes to one switch-over PR. Re-run affected checks after changes and repeat full certification on the final candidate. Only OrcDev approves merging and releasing.

**Calendar planning.** Total 68–100 engineering worker-days. The ideal four-way floor is 17–25 working days before serial gates. Four art queues share one image coordinator. Budget 12–20 accepted master batches per race (multiple matching pieces per batch), plus two site masters. At an assumed two accepted batches per working day, 50–82 batches take 25–41 working days. Measure throughput in the pilot and recalibrate for rejected JPEGs and additional crops. Reserve 8–12 further operator-days for post-processing and inspection alongside generation. Critical path runs from phase 0 and concept approval through pilot approval, slowest race queue, component integration and certification. Allow roughly 7–12 working weeks with overlap, plus approval waits. Revisit the forecast after the first measured batches.

## What breaks today

Tested locally on the branch base with Node 26.14.0, pnpm 11.0.9 and shadcn 4.24.1. The September art audit is the input to the design, separate from these install observations.

| Probe | Result | Consequence |
| --- | --- | --- |
| `pnpm i` then `pnpm build` | Fumadocs generated files, then pnpm rejected ignored builds for esbuild, msw and sharp. The build wrapper repeated install and stopped. | Pin Node and pnpm. Review and explicitly allow or deny each lifecycle script in workspace policy. Test a clean frozen install without prompts. |
| `node_modules/.bin/next build` then `next start` via the same bin directory | Next 16.2.0 built with a broad file-tracing warning through `lib/package.ts`. Production index returned 16 items. Tabs and Toast both returned 404 despite 18 MDX pages. | Generate static payloads ahead of Next. Require page, metadata, source and endpoint parity. |
| Fresh Next 16.5.1 App Router, Tailwind 4, `shadcn init -d -y` (base-nova), `pnpm dlx shadcn@latest add http://127.0.0.1:38475/r/button.json -y` | CLI wrote six files. After Next typegen, tsc reported missing `@radix-ui/react-slot`. Rendering Button produced **45 build errors** including 44 unrelated asset lookups in shared CSS. Tabs add failed as missing. | Test compilation and rendering after add. Declare direct dependencies and split CSS by use. |
| Inspect installed Button | `button-bg.webp` grew from 28,578 to 51,881 bytes. All four WebP payloads contain replacement characters. `lib/package.ts` reads every file as UTF-8. | Binary bytes need a text-safe transport and a decoded hash check. Remote backgrounds can mask corrupt local files. |

Static findings also matter. Pagination declares bare `button` while importing the Warcraft path. `components.json` points at `app/globals.css`, but this repo imports `app/global.css`. Biome excludes `components/ui`. The current global stylesheet loads Google Cinzel and eight remote backgrounds. The home card fixes its height to 750px. The test MDX route reaches the generated docs and LLM feeds. Only Button and Tabs were exercised through add here. The full matrix below is future work.

Tabs and Toast were omitted from the 16-entry registry even though their TSX and MDX exist. Button and Badge import Slot and class-variance-authority without declaring them. Tabs imports a separate Radix package. The CLI writes file content as text, so both registry reading and CLI writing make raw binary transport unsafe. The shared stylesheet imports unrelated assets and hard-coded component aliases fail custom layouts. Each failure maps to the generation or smoke checks below.

## Component map

Order within each phase follows the waves above. A–D are worker assignments. Recipes refer to exact assets below. A plus joins layers or subparts. A slash separates alternatives. Every recipe is mandatory in all four races. Keep means accept the listed issue requirements. Deviations and their reasons appear inline. Test all interactive parts against the shared state rules.

| Component | Phase · lane | Scope | Recipe | Acceptance criteria |
| --- | --- | --- | --- | --- |
| Button | 1 A | Rebuild | Key / Crest + Enamel, Normal / Passive / Disabled / Armed + Spark | Native submit, Slot link, framed small and long labels |
| Textarea | 1 B | Rebuild #58 | Well + Grain | Vertical resize, auto-grow and controlled value |
| Card | 1 C | Rebuild | Keep + Stone / Paper | Header, content and footer at intrinsic height |
| Tabs | 1 D | Rebuild | Tab + Enamel, Panel + Stone | Arrow keys, selected lip, overflow and RTL |
| Input | 2 B | Rebuild | Well + Grain | Autofill, invalid, read-only and password |
| Label | 2 B | Rebuild | Marks (stud) | Click moves focus to named control |
| Badge | 2 A | Rebuild | Tag + Stone / Passive | Text and icon status without relying on color |
| Avatar | 2 C | Rebuild | Portrait / Mini | Crop user image, initials on error |
| Checkbox | 2 A | Rebuild | Socket + Marks (tick, mixed) | Mixed, form reset and disabled |
| Radio Group | 2 D | Rebuild #37 | Socket + Orb | Keep RadioGroup + Item, controlled/uncontrolled, arrows, both orientations, disabled items/group, required/optional and gem selection. |
| Skeleton | 2 C | Rebuild | Well + Stone | Stable box, hidden decoration |
| Spinner | 2 D | Rebuild | Dial + Spark | One loading announcement and static fallback |
| Accordion | 2 C | Rebuild #6 | Plaque + Marks, Panel + Paper | Keep Root, Item, Trigger and Content, single/multiple, arrows, Home/End, height motion, custom trigger icon and disabled items. |
| Dropdown Menu | 2 D | Rebuild #2 | Panel + Stone, Marks + Divider | Keep Root, Trigger, Content, Item, Separator, Label, Group, Sub, SubTrigger, SubContent, CheckboxItem, RadioGroup and RadioItem. Test keys, typeahead, Escape and entry/exit. |
| Tooltip | 2 B | Rebuild | Tip + Stone | White title, gold shortcut, costs, body and warning. Hover, focus, Escape and collision. |
| Pagination | 2 A | Rebuild | Button + Marks | Current page, disabled ends and valid links |
| Cursor | 2 B | Rebuild | Pointer set | Opt in locally, preserve text and touch behavior |
| Toast | 2 C | Rebuild | Scroll + Paper + Marks | Sonner host, wrap, dismiss, pause and live region |
| Dialog | 3 C | New #7 | Keep + Stone, Plaque + Marks | Keep Dialog, Trigger, Content, Header, Title, Description, Footer and Close. Responsive plaque title, painted X, dark overlay click, Escape, focus trap/restore, scroll lock, scale and fade. Decline optional backdrop particles to keep the form readable. |
| Progress | 3 B | New #8 | Rail + Resources + Spark + Marks | Keep 0–100 value, indeterminate loop, sm/default/lg, optional percentage, ARIA, painted end caps, shimmer and leading glint. Gold default, green→red health, blue mana, purple XP with segment marks, cast countdown example. |
| Slider | 3 D | New #33 | Rail + Resources + Orb, Tip + Stone + Marks | Keep min/max/step/value/onValueChange, single/range, both axes, arrows, Page Up/Down, Home/End, disabled, custom colors, painted ticks and value tooltip on hover/focus. Green HP, blue mana, red rage. Map gold to training, purple to XP for consistency with #8 and Classic. Offer gold XP via override. |
| Toggle | 3 A | New #35 | Key + Stone, Normal / Disabled / Armed + Spark | Keep pressed/onPressedChange, default/outline, sm/default/lg, disabled, Space/Enter, text/icon/both, warm hover and persistent gold selection. |
| Toggle Group | 3 A | New #36 | Toggle + Panel | Keep ToggleGroup and ToggleGroupItem, single/multiple, default/outline, sm/default/lg, disabled group/item, arrow navigation and animated selection on a framed bar. |
| Switch | 3 B | New #38 | Rail + Orb + Spark | Keep checked/onCheckedChange, clickable label, disabled, sm/default/lg, Space, form reset, recessed channel and sliding gem with gold glint. Mirror travel in RTL. |
| Field | 4 B | New | Label + Divider | Description and error IDs link to control |
| Native Select | 4 B | New | Well + Grain + Marks | Platform picker, option groups and reset |
| Button Group | 4 A | New | Button + Panel | Named 4×3 command card example, stable empty wells, cooldown and visible rings. |
| Separator | 4 A | New | Divider | Decorative and semantic orientations |
| Alert | 4 C | New | Panel + Stone + Marks | Static information versus live urgency |
| Popover | 4 D | New | Panel + Stone | Anchor flip, outside click, return focus |
| Collapsible | 4 C | New | Marks + Panel + Stone | Controlled expansion and inert hidden content |
| Select | 4 B | New | Key + Enamel, Panel + Stone + Marks | Typeahead, scroll and placeholder |
| Table | 4 A | New | Panel + Stone + Divider | Caption, headers and horizontal overflow |
| Breadcrumb | 4 D | New | Marks + Tag | Named navigation and current location |
| Alert Dialog | 4 C | New | Keep + Stone, Plaque + Button | Cancel receives initial focus, explicit action |
| Sheet | 4 D | New | Keep + Stone, Plaque + Marks | Dialog semantics, edge placement and safe areas |

### Coverage against shadcn/ui

The [current component index](https://ui.shadcn.com/docs/components) lists 66 entries in Components, excluding the separate AI Elements, Forms and Utilities lists. Include 35 of those plus the existing Cursor. Count Toast once, with Sonner as its engine. Keep the 31 others out of the committed scope for these reasons.

- **Show as recipes when useful** — Aspect Ratio, Direction, Empty, Input Group, Item, Kbd and Typography. Layout and text need examples and tokens more than another installer.
- **Next candidates after demand** — Combobox, Command, Context Menu, Drawer, Hover Card, Input OTP, Menubar, Navigation Menu, Scroll Area and Sidebar. Validate complex focus, touch and portal behavior before expanding the primitive set.
- **Defer specialized integrations** — Calendar, Carousel, Chart, Data Table, Date Picker and Resizable need separate decisions on dependencies, localization or gestures.
- **Outside the current application examples** — Attachment, Bubble, Code Block, Marker, Message, Message Scroller, Questionnaire and Trace. Revisit for an actual chat or developer-tool use case.

### Existing requests and contributor care

- **Supersede [PR #57](https://github.com/TheOrcDev/warcraftcn-ui/pull/57)** with the phase 3 Dialog. The open March PR has no checks and edits the old registry and hand-maintained docs indexes. Merging first would expose a short-lived contract. Review its Radix portal, trigger, close and MDX API as input. With permission, thank [@abdirahmanmahamoud](https://github.com/abdirahmanmahamoud), invite review, cross-link the successor and credit the original proposal in its PR and changelog. Preserve authorship if adapting commits. Close as superseded only when the replacement lands. Verify #7 against the released example.
- **Close #2, #6 and #37 after production verification.** They already exist. Check the original issue criteria against a working individual install, keyboard run and docs URL, then propose closure with that evidence. Keep any unmet criterion open. Avoid duplicate implementations.
- **Keep #58 open through resize verification.** Today `resize-none` can hide the bug while `field-sizing-content` still changes height. Enable vertical resize, test auto-grow separately and override to both axes in the fixture. Compare 160×96, 320×192 and 640×480 CSS px plus a continuous drag. All four 6px corners must match, edge scale must stay fixed and the center must reveal more grain with no stretched pixels.
- **Track the six new issues** against their phase 3 rows. Require a live example and a released install before proposing closure. No automatic closure from planning branches.

## Art direction and asset contracts

### Style bible · Classic RoC and TFT at HD crispness

Anchor the site in the high-contrast composition of the original menus. A right-hand command slab sits above a separate secondary action plate on wide screens. Stack both at narrow widths. In the console example preserve stable square command wells and tabular counters. Use Reforged selectively for responsive horizontal tabs, hotkey badges and the sapphire sliding orb. Avoid a fixed 4:3 canvas, muddy launcher panels and photoreal rendering.

Every surface has a bright upper-left bevel and deep lower-right crevice. Group detail into large readable planes, one or two distinctive corner shapes and a thin painted inner gold fillet. Use broad luminous cobalt enamel, antique gold labels, white hotkeys and values, dark recessed fields and quiet texture behind text. Identify a race in grayscale by outline, joinery, wear and the shape of the hand. Shared slot sizes preserve layout. Each race gets its own original paintings for every recipe, down to small marks and the pointer.

- **Human** — Symmetric stepped ashlar, hammered plate, polished brass fillets, square shoulder caps and articulated steel fingers. Frame #464A52, highlight #7E848F, navy slate #121721, gold #D4A338 and cobalt #2563EB.
- **Orc** — Asymmetric hewn beams, blunt iron straps, tusk-like hooks and leather lashings. Broad mitten with heavy knuckles. Timber #4A3524, light #78583D, charred hide #18120E, crimson #C53030 and ember #D97706.
- **Night Elf** — Sweeping bark forks, draped vines, moss-set stone, curved silver leaf guards and long slender fingers. Bark #3A2D1F, moss #4F7A28, pine #0F1716, moon teal #14B8A6 and violet #8B5CF6.
- **Undead** — Broken angular obsidian, pale rib braces, pitted iron, pyramid brass studs and a segmented claw. Obsidian #2A2C33, highlight #525663, crypt #0D0F14, cold green #4ADE80 and brass #A68A4B.

Use only real **Nano Banana 3** art. No CSS/SVG drawing of frames, bevels, rims, marks, dividers, icons or ornaments. CSS places, slices, clips and animates the paintings. Semantic text, system focus outlines and accessibility fallbacks remain native. No Blizzard files, traces, marks, insignia, proprietary fonts, recognizable characters, maps or audio. The archive stays local and excluded from version control, builds, model input and distribution. Credit the fan project clearly.

### Production manifest

**148 shipped image files** = 4 races × (12 assembled frames + 4 tiles + 12 sprites or atlases + 8 cursor PNGs) + 4 site files. This is 144 library exports and 4 shared site exports. Reuse an ID across components only within the same race. A sprite atlas counts once. Corners, strip crops, lossless working masters, approved concepts, fonts and effects do not add shipped files. Name exports `assets/<race>/<id>.<ext>` under `components/ui/warcraftcn/`, using human, orc, night-elf and undead. Keep site files in `public/site/`. No duplicate public library tree.

Each row before Emblem applies independently to each race. Dimensions are encoded pixels. For frames, a single inset applies to all sides. Pairs mean vertical then horizontal. The arrow gives CSS border width. F means transparent aperture and outside tips with repeating straight edges and fixed painted corners. T means opaque XY tile at the specified CSS size. S means alpha sprite, no slice or repeat, contain at stated CSS size. File caps are KiB each, subject to phase 1 measurement.

| ID | Pixels | Insets → CSS px | Alpha, repeat and display | State | Format · cap |
| --- | --- | --- | --- | --- | --- |
| Key | 320×144 | 24 → 6 | F · cobalt command housing | Action | WebP · 14 |
| Crest | 384×176 | 32 → 8 | F · projecting corner shoulders | Action | WebP · 20 |
| Well | 288×144 | 24 → 6 | F · narrow inner gold edge | Field | WebP · 12 |
| Panel | 352×256 | 32 → 8 | F · menu plate | Surface | WebP · 20 |
| Keep | 448×352 | 48 → 12 | F · outer masonry or race equivalent | Surface | WebP · 34 |
| Scroll | 320×224 | 40,24 → 10,6 | F · rolled caps | Surface | WebP · 22 |
| Rail | 192×48 | 12 → 3 | F · recessed track | Field | WebP · 6 |
| Tip | 256×144 | 12 → 3 | F · fine pewter and gold tooltip | Surface | WebP · 9 |
| Tag | 192×96 | 8 → 2 | F · chamfered badge | Surface | WebP · 5 |
| Plaque | 352×144 | 24 → 6 | F · banner title | Surface | WebP · 16 |
| Tab | 256×128 | 16 → 4 | F · raised lip | Action | WebP · 10 |
| Divider | 192×32 | 8 → 2 | F · fixed beam tips, repeat shaft, rotate for vertical | Base | WebP · 4 |
| Enamel | 256×128 | — | T · 64×32 cobalt face | Base | WebP · 8 |
| Grain | 256×256 | — | T · 64×64 recessed texture | Base | WebP · 10 |
| Stone | 320×320 | — | T · 80×80 race console material | Base | WebP · 14 |
| Paper | 256×256 | — | T · 64×64 aged fiber or hide | Base | WebP · 10 |
| Portrait | 192×192 | — | S · 48–80, square clear 144px window | Base | WebP · 12 |
| Mini | 96×96 | — | S · 32, simplified clear 72px window | Base | WebP · 5 |
| Socket | 96×96 | — | S · 24, dark center | Choice | WebP · 5 |
| Orb | 80×80 | — | S · 12–20, opaque jewel | Choice | WebP · 4 |
| Dial | 128×128 | — | S · 24–48 engraved open ring | Base | WebP · 8 |
| Marks | 256×128 | — | S · 4×2 slots, 16–24 each, tick, mixed, X, chevron, stud, notch, alert, gem | Host | WebP · 12 |
| Normal | 128×128 | — | S · 32–64, raised command aperture | Action | WebP · 8 |
| Passive | 128×128 | — | S · 32–64, feathered black aperture | Base | WebP · 6 |
| Disabled | 128×128 | — | S · 32–64, charcoal aperture | Disabled | WebP · 6 |
| Armed | 128×128 | — | S · 32–64, four gold brackets | Choice | WebP · 8 |
| Spark | 64×64 | — | S · 8–16, isolated glint | Host | WebP · 3 |
| Resources | 256×192 | — | Six opaque 256×32 bands, repeat X at 64×8 each, no slice | Host | WebP · 14 |
| Pointer set ×8 | 32×32 and 64×64 | — | S · 32, four poses at both densities | Pointer | PNG · 4 / 10 |
| Emblem | 512×512 | — | S · ≤256, original site seal | Base | WebP · 50 |
| Vista | 1280×720 | — | Opaque, no repeat, landscape crop, ≤640 CSS for 2× | Base | AVIF · 135 |
| Social | 1200×630 | — | Opaque fixed Vista crop, Emblem and typeset name, no repeat | Base | PNG · 350 |
| Favicon | 32×32 | — | S · 32, reduced Emblem | Base | PNG · 3 |

Resources bands are gold, green, yellow, red, blue and purple. Reveal the painted fill by clipping to value. Assemble atlas slots from individual isolated NB3 crops with edge gutters inside each cell. Use Marks for selected menu indicators, disclosure, close, separator details and Label stud. A native option popup keeps platform rendering while the closed control carries the full skin. Replace the old 3.1 MB logo and 5.6 MB OG image. Reuse Emblem on 404 and retire unused hero art after reference checks.

### States and affordances

- **Action** brightens the painted face on fine-pointer hover. Press sinks the face and label while the surround stays fixed. Selected tabs keep a bright painted lip and white text. **Field** brightens the inner rim, darkens on activation and retains stationary editable text. Pair errors with explicit messages. **Choice** adds a glint on hover and a brief depression on press, then reveals a painted check, mixed mark, jewel, armature or moved thumb.
- **Surface** stays still unless selectable, when its interactive row follows Action. **Base** is unchanged across states. **Host** follows the controlling part. Disabled overrides hover and press, suppresses loops and dims decoration while keeping text legible. Focus-visible on every interactive host gives an immediate 2px contrast outline with 2px offset above all imagery. Keep it on focusable aria-disabled items.
- **Normal / BTN** has a raised bright rim. **Passive / PASBTN** feathers into black with no interactive bevel or click semantics. **Disabled / DISBTN** replaces the rim, reduces image brightness about 50%, strongly desaturates and blocks activation. **Autocast / ATC** has four painted #FFE600 brackets. The armed state uses a moving Spark and persistent pressed semantics plus a text cue. These are original surround paintings around user content or a Marks gem.
- **Pointer** swaps instantly among point, interactive, clenched and unavailable poses. Each replaces the old race CUR with PNG image-set 1×/2× and a 1× fallback. Register tip at 2,2 and 4,4 source pixels respectively, CSS hotspot 2,2. Check alignment on both densities. Opt in locally, preserve native text selection and use platform pointers on coarse input, forced colors and keyboard focus.

### From JPEG to exact parts

1. **Queue by race.** The Image Gen Coordinator owns four parallel backlogs, Human, Orc, Night Elf and Undead. Each has a separate brief, concept ID, source folder and acceptance sheet. Rotate through the same recipe in all four before advancing. Start with Key, Crest, Well, Keep, Panel, Tab, Enamel, Grain, Stone, Paper and the pilot state/scale samples. Next deliver the phase 2 controls and remaining marks, then phase 3 tracks and overlays. Phase 4 reuses the kit. B owns deterministic processing, packaging and shared manifest changes across queues. No component worker generates substitutes.
2. **Capture original paint.** The available NB3 route produces native 1K JPEGs, typically 1344×756 landscape, with comparable other aspect ratios. No upscale, synthetic detail pass or assumed alpha. Record actual dimensions. Frame a few large isolated elbows, directional straight stock, one oversized stud or one uninterrupted material swatch per request. Use a uniform saturated magenta key absent from the subject, switching to a contrasting unused hue for violet work. Keep padding around the silhouette. Full-bleed Vista uses its native scene. The key surrounds isolated tiles, never the usable interior crop.
3. **Check source density before cutting.** Reserve at least twice the final encoded corner width and height in clean source paint (Keep needs ≥96×96 per corner), and twice the strip thickness with at least one full encoded repeat length. Prefer ≥256px subjects for 128px icon exports and ≥128px hands for 64px pointers. Select a closer composition when short. For the 320px Stone tile take ≥640px clean square stock. Native 1344×756 allows a 1280×720 Vista crop. Maintain the native upper bound at every step.
4. **Matte.** Archive untouched JPEGs privately. Sample the key around each island, remove connected key regions and marked internal holes with a tolerance for JPEG blocks, refine soft edges, decontaminate color spill and inspect over black, white and midgray. Protect bright in-art highlights from keying. Save full-resolution straight-alpha sRGB working PNGs. Re-shoot if halos or ringing remain.
5. **Assemble.** A versioned script reads crop coordinates and anchors. Cut UL, UR, BL, BR, T, L, B and R separately. Preserve lighting orientation. Place corners at exact inset sizes in a clear nine-slice canvas. Sample even longitudinal strips of painted stock, without rivets or unique marks. Match cross-sections at corner joins and make strip profiles invariant along travel so arbitrary repeat clipping remains invisible. Reserve motifs for corners. For fills, half-offset on both axes, heal the central cross from the same NB3 swatch, wrap back and check a 3×3 mosaic. Never draw replacement geometry. Inset the independent fixed-size tile just under the inner fillet.
6. **Downsample once from clean masters for each target.** Filter premultiplied alpha in linear light, recover straight alpha, snap anchors to integer pixels and check a restrained sharpening pass for ringing. Use 4× source insets, unitless border-image slices, repeat without fill, minimum size two caps plus content. A 24px corner occupies 6 CSS px, exactly 6/12 device pixels at DPR 1/2. Keep painted hairlines ≥4 encoded pixels for a full CSS pixel. Never scale the surrounding frame on hover. Review actual-size 1×/2× crops at odd widths and fractional zoom. Simplify the painting if details vanish.
7. **Encode and audit.** Default WebP uses lossy RGB quality 78–85 and lossless alpha. Allow lossless RGB only if it fits. Optimize precise PNGs, AVIF for opaque Vista, quantize Social after type review. Strip metadata. Record race, ID, approved concept, model, prompt, source hash, crop map, key tolerances, script and encoder versions, output hash, dimensions, insets, state, cap and consumers. Repeat the build and compare bytes.
8. **Block defects.** `check-assets` decodes all files, checks MIME, bytes, painted band width and CSS tile sizes, rejects duplicate hashes, missing race variants, remote assets and references to the archive. For frames require ≥50% painted corner coverage at alpha ≥128, interior alpha ≤1/255 beyond 1px tolerance, no clipped highlights and no fringe. Flag tile or strip seam RGB jumps more than 5/255 above neighboring mean. Compare protected corner, inner fillet and seam crops during resizing. Review grayscale silhouettes side by side to catch tint-only variants. Group evidence by source ID and race.

### Written NB3 briefs · look only

Prepend the approved concept’s written material and shape vocabulary. Use one subject per brief or a few separated parts. Set capture ratio, crop density, mask, slice widths and export dimensions in the job manifest. The model supplies paint. The script supplies precision.

> Shared direction — Original hand-painted early fantasy strategy interface, straight-on and orthographic. Strong upper-left light catches broad facets. Deep cool shadows collect below and to the right. Restrained wear, readable large shapes, clean isolation against flat solid magenta. No words, logos, insignia, familiar characters, watermarks or cast shadows on the key.

> Human command housing — A substantial stepped corner in hammered steel with a polished brass shoulder and a small recessed cobalt enamel jewel. Broad square silhouette. A fine warm inner molding meets a shadowed edge. Give the piece room to breathe.

> Orc straight stock — A long quiet unbroken length of split timber with a dark iron lip, leather binding grain and ember-warm reflected light. Keep the profile steady, without individual fasteners, knots or end decorations.

> Night Elf tooltip and field family — A delicate curved silver elbow nestles in dark living bark. A thin teal vein and one moss-green leaf distinguish the outside tip. Keep the inner luminous line calm and easy to read.

> Undead material swatch — A broad face of blue-black fractured stone with low-contrast mineral flecks and cold green reflected light. Even illumination, quiet center, no vignette or featured crack.

> Micro part and hand template — Isolate a single [polished check / sapphire thumb / gold corner bracket / pointing gauntlet] in [approved race materials]. Chunky readable profile, strong separation between light and dark facets. For a hand, angle the leading finger toward the upper left.

## Theme, motion and sound

### Shared contract before component PRs

B owns the versioned `.wc2-frame[data-recipe]` layer, imported recipe CSS, per-race art selectors, core tokens and hooks for hover, active, selected, checked, disabled, focus-visible and forced colors. Use a fixed surround and a separate decorative face plane. Replaced elements such as inputs use a wrapper. Scope all component and recipe rules to `@layer components` in Tailwind 4. Prove a supplied `className="px-2"` wins in the installed app. Per-component variables stay in that slug’s stylesheet. A component composes these recipes without reimplementing slicing.

Keep existing named exports, refs, variant helpers, Slot/asChild behavior, class overrides, `triggerScrollToast` and faction prop values. Map human, orc, elf and undead to full kits, with elf aliasing night-elf. Resolve default from the nearest race provider, falling back to Human to avoid inventing a fifth kit. Pass race and theme explicitly into portals and the Sonner host. Check nested overrides, SSR hydration and live switching without stale race artwork.

- **Surfaces** — Scope `--wc2-*` tokens to library roots. Void #06080B, obsidian #11161C, slate #1D232B, tooltip rgba(8,10,14,.92), iron #2E3136 and shadow #121417. Cobalt highlight/mid/deep #224BE0 / #0E238A / #060F47. Gold highlight/trim/shadow #F4CF1F / #B88A36 / #5C3B0E.
- **Type and value** — Gold #FFCC00 labels, white #FFFFFF active tab and hotkey, #F3F4F6 body, #8B929E muted. Health #22C55E / #FACC15 / #EF4444, mana #3B82F6, XP #9333EA, training #EAB308. Reinforce with labels and values. Verify text contrast independently of the paint targets. Measure over actual crops.
- **Theme** — Follow host preference, system fallback and explicit theme override. Preserve dark insets on light pages. Use parchment #F6EAD1, ink #281C12 and dark gold #774100 for exposed light surfaces. Focus #87DEFF on dark and #005983 on light. In forced colors set `border-image: none`, `background-image: none`, hide decorative planes and use system borders, Highlight focus and native state indicators.
- **Typography** — Use SIL OFL Marcellus 400 for mixed-case commands and headings, Alegreya Sans 400/500/700 for prose, inputs and tooltips, with Georgia and system sans fallbacks. Use tabular numbers and system monospace for timers and keycaps. No Friz Quadrata. Editable text ≥16px. Space in 4px units. Heights sm/default/lg ≥36/44/52px with horizontal padding 12/16/20px, 44px touch targets, wrapping and zoom.

### Signature motion

CSS transitions and Radix state hooks handle ordinary feedback. Sonner handles toast queuing and dismissal. Remove the Motion dependency from the installed Toast. Use mechanical deceleration cubic-bezier(.22,1,.36,1), zero bounce. Apply effects to painted NB3 layers. Keep the actual focus indication instantaneous.

| Component and trigger | Treatment | Reduced motion | Cost check |
| --- | --- | --- | --- |
| Button or Tab, hover and press | Additive face highlight to .28 over 120ms, depress 1.5px in 50ms, release in 100ms | Static highlight | Composite face only, no reflow |
| Dialog, Sheet, menu and Toast, open/close | Heavy plate settles 6px in 220ms, 130ms exit. Dialog inner content scales .98→1 and fades. Stationary border | Instant placement | No backdrop filter or full-page repaint |
| Tooltip on hover/focus | 80ms fade and 2px lift, avoid the trigger | Instant | One layer, no positioning loop |
| Accordion, selection, Switch | Measured height 160ms, thumb travel 120ms and single Spark | Jump to end | Limit layout to disclosure, thumb transform only |
| Command cooldown or cast start | Linear clockwise mask wipe over duration, 180ms gold finish | Numeric countdown and ready label | Profile a 64px mask, fall back to clipped linear reveal if expensive |
| Armed command enabled | Spark follows painted brackets every 2.2s | Static brackets and pressed label | One small transformed sprite per active slot |
| Progress changes or level up | Clip resource band, sweep a glint along leading edge, 180ms completion flash | Static fill and text | One moving sprite, no width layout loop |
| Spinner, Skeleton or unknown progress | Rotate Dial 1.4s, quiet 2.4s opacity pulse or sliding painted strip | Static mark and live status | Pause offscreen loops |
| Cursor interaction | Immediate pose swap on pointer down/up, hover or denial | Fixed pointer | Predecode, no JS pointer tracking |

Measure 20 live controls including an active command grid at 60Hz on a recorded device. Require p95 frames ≤16.7ms, no interaction tasks over 50ms or layout shifts on focus. Pause hidden loops, offer pause for extended decoration and honor reduced motion globally. No per-frame JS or permanent will-change. Wrapper JS gzip targets 3 KiB simple / 8 KiB composite. Report primitive cost separately and investigate any example exceeding 50 KiB added JS gzip.

**Optional sound stays muted by default.** An opt-in helper may synthesize original short ticks for controls, a heavier iron clunk for confirmation, a low error thud, paper tap for lists and brass hint chime for notifications. Activate only after explicit user gesture. Provide mute and volume, throttle repeats, silence hover and never rely on audio alone. Test muted startup, opt-in and teardown. No game samples.

## Registry and installation

### Branching and deployment

The Opus review identifies `main` as production for both warcraftcn.com and its registry. Create long-lived `rebuild/next` from the approved production SHA. Every rebuild PR targets it. Only a narrowly approved production hotfix and **one switch-over PR per release** may target `main`. Never merge a partial catalog to production. If a repair ships, reconcile it back into integration and rerun checks. No autonomous merge or release.

- **Owner prerequisite.** Before the first rebuild PR, OrcDev enables protection on both branches, restricts direct pushes and bypasses, requires PR review and configures required checks. A supplies stable job names and bootstraps the missing workflows on integration. Register newly visible checks after their first run and before the first merge. Block promotion if protection or preview access is missing.
- **Test origin.** Build a graph per deployment. Local runs use the actual localhost port. PRs test their immutable Vercel preview URL. After every approved integration merge, run against the exact Vercel deployment for the branch SHA and its preview alias. Check the alias resolves to that build. Use authenticated CI access for protected previews without embedding credentials in JSON. Crawlers, namespace config and direct URL commands must stay on the selected origin, including transitive dependencies.
- **Production.** Generate canonical URLs on `https://www.warcraftcn.com`. Test the apex redirect and both install forms. Before switch-over build the production graph offline and compare it with preview after normalizing only origins. Validate schemas, hashes and paths without accidentally fetching live v1 dependencies. Freeze the reviewed SHA. Obtain OrcDev’s explicit release approval before merging the switch-over because that merge publishes. Smoke the canonical host immediately afterward. On failure stop promotion and propose restoring the prior matched docs and registry deployment to OrcDev. No self-revert.
- **Infrastructure.** Use Vercel and same-origin assets. No Cloudflare anywhere, including DNS proxy, hosting, workers, CDN or images.

### Registry generation and byte budgets

1. **Source.** Maintain `registry/items/<slug>.json`, relative sibling and stylesheet imports, `components/ui/warcraftcn/<slug>.tsx`, `styles/<slug>.css`, `styles/core.css` and relative asset URLs. Fix the singular `app/global.css` path. Assemble `registry.json` deterministically, validate [item schema](https://ui.shadcn.com/docs/registry/registry-item-json), stage text files, run pinned `shadcn build` and validate emitted `public/r/` before Next. Retire both conflicting `app/r` routes and `lib/package.ts` together after parity. Preserve `/r/registry.json`, `/r/<slug>.json`, existing imports and [namespace](https://ui.shadcn.com/docs/registry/namespace) `@warcraftcn`.
2. **Targeting.** Prefer `registry:ui` for component sources with explicit nested UI alias targets and `registry:file` for adjacent text CSS. Prove the pinned CLI preserves `@ui/warcraftcn/` nesting in phase 0. If it flattens a path use an explicit alias-targeted file entry and rerun the matrix. Derive npm dependencies from parsed TS/TSX imports, re-exports, dynamic literals and CSS package imports. Normalize subpaths, distinguish peers and consumer aliases, reject missing, unused and unresolved dependencies. Standardize on `radix-ui` including Slot and Tabs. Derive CVA, Sonner and Fontsource where used. Verify the consumer’s `cn` alias.
3. **Transport.** The stock CLI writes text. Encode bytes as MIME-correct base64 data URLs in one versioned CSS resource per asset, referenced via relative imports from its recipes. Keep binary originals out of JSON text readers. Core supplies tokens and font setup once. Emit explicit absolute, origin-specific registry dependencies for core, assets and siblings. Test Pagination → Warcraftcn Button and Toggle Group → Toggle. Reject cycles and collisions. A full install must contain each of the 144 image payloads exactly once by decoded SHA-256. Resolve every installed CSS import and URL inside the graph, including Fontsource packages. Reject network CSS, external fonts and remote images.
4. **Consumer cost.** Count all four races even when a page displays one. The table caps total 361 KiB per race, 1,444 KiB library-wide before ~34% base64 expansion. Replace the old 160 KiB graph limit with provisional uncompressed ceilings of 1 MiB JSON and 850 KiB installed CSS per individual dependency closure, 2.25 MiB CSS for all components. Measure incremental transferred CSS gzip as well, ≤620 KiB per isolated route and ≤1.6 MiB in the all-items stress fixture. Gate home and fresh consumer on cold mobile-profile LCP ≤2.5s and CLS ≤0.1. Measure the actual emitted bundle, including duplicate imports and blocking time. Phase 1 must validate these provisional limits.
5. **Overages.** Deduplicate, trim atlas waste, simplify paint and re-encode before freezing. If the budget still fails, move oversized recipe subsets to separately imported per-race CSS chunks with the initial race selected before render and the other assets installed locally for switching. Test SSR, no flash and no lost variants. If raw JSON still fails, split optional example-only dependencies and remeasure. Block the candidate if unresolved. Never drop a race or rely on a remote image. For CSP prohibiting data images, document and test local build extraction to hashed files. Rewrite direct `border-image-source`, `background-image` and `cursor` properties with relative URLs in their owning stylesheets. Do not leave relative URLs inside custom properties.
6. **Fonts.** Import local Latin WOFF2 CSS via shared TSX from `@fontsource/marcellus` and `@fontsource/alegreya-sans`. Include OFL notices and swap fallbacks. Check root and src layouts after Tailwind 4 import processing, same-origin fonts ≤100 KiB total and offline fallback. Replace Inter and Cinzel network calls. No docs-only imports or required provider for basic use.

### CI and upgrade fixtures

- **Greenfield workflows.** A creates `.github/workflows/` with stable required checks for lint/types, registry/assets, build, install, accessibility and visual diff. Pin Node, pnpm and a verified CLI version. Review each ignored build script and record explicit allow/deny decisions, then test a clean frozen install. Generate twice and compare hashes. Compare public TSX ↔ descriptor ↔ MDX ↔ index ↔ endpoint sets, excluding explicitly marked internal helpers. Require JSON responses for all items and 404 for unknown slugs.
- **Per PR.** Use the pinned CLI on changed items and transitive reverse dependencies plus one all-items fixture. Determine impact from both old and new graphs. Core changes can affect every item. Create a pristine Next App Router, Tailwind 4, initialized shadcn fixture outside the repository. Copy it per smoke test without any previous Warcraftcn files. Run `pnpm dlx shadcn@${PINNED} add "$ORIGIN/r/button.json" -y` with the actual slug, then test `@warcraftcn/button` against the same origin. Repeat without overwrite, add siblings in both orders and verify unchanged user files. Check alias resolution, dependency ownership and asset hashes.
- **Nightly and release.** Shard all 36 individual installs across root/src, radix-nova/base-nova, default/custom aliases and URL/namespace, using both the pinned CLI and latest. Record resolved versions. Require both lanes green for release. Exercise strict CSP and offline rendering, portal race switches, and the complete upgrade path. Keep the latest lane off routine PRs.
- **Run the installed app.** Mount the exact published example, typegen, tsc, build, start and exercise with Playwright. Block external runtime requests. Assert fonts, decoded assets, computed style, focus, keyboard, race selection and preview parity. Fail on prompts, hydration errors, console failures or missing resources. Preserve logs, transfer sizes and failure screenshots.
- **Migration.** Reconstruct v1 from 67dfa8e, preserving an untouched failure fixture. The original CLI graph cannot build alone. For coexistence use a second fixture containing the complete old source assets and explicitly recorded dependency repairs. Snapshot both. Upgrade one Button in place with a reviewed diff, retain an old Checkbox and Tabs using the monolith, then upgrade all. Version selectors, keyframes and variables under wc2, assert no duplicate or conflicting rules in either import order, compare unchanged legacy computed styles and preserve edited files. Remove old CSS and duplicate assets only once the final legacy import is gone. Check no external requests in fully migrated mode. Record these results and exact manual steps in the migration guide.

## Documentation and home

Keep Next App Router, Fumadocs and the processed Markdown option in `source.config.ts`. Preserve existing slugs and redirects. Generate `content/docs/components/meta.json`, the component index and search links from descriptors. Remove the test article from published routes. Verify docs, search API, OG, contributors, not-found, sitemap, `llms.txt`, full corpus and per-page MDX all reflect exactly the available catalog.

- **Home.** Replace the fixed card with a responsive campaign panel. Use a compact emblem and headline, working install copy action, Browse components link and a live settings example assembled from the library. Follow with category navigation, accessible theme controls, contribution links, license and independent fan-project note. Add a four-race switcher and a live resource strip with painted health, mana, XP and training bands. Keep the hero quiet on mobile and defer below-fold media.
- **Guides.** Rewrite introduction, prerequisites, URL and namespace setup, local fonts and CSP, theme overrides, reduced motion, upgrades from copied files, troubleshooting and contribution/art standards. Preserve user edits through a diff-first migration guide. Include the missing-dependency and 404 symptoms above.
- **Every page.** Start with a working default and code toggle. Show direct URL and namespace install commands, prerequisites and client or host setup, minimal import and usage, then sizes, variants, states, composition, controlled/uncontrolled behavior, API tables for every part (type, default, events, ref and data attributes), keyboard and screen-reader notes, accessible names, theme tokens, migration and related links.
- **One example source.** Render and display the same typed fixture from `components/ui/warcraftcn/example/<slug>/`. Isolate it from Fumadocs CSS in a dedicated preview route with a titled frame, scoped portal root, reset, race, theme, width, mute and motion controls. Test code copy, deep links, search, mobile navigation, escape from previews and host Toaster setup. Compile snippets in the fresh consumer. Take screenshots of both standalone fixtures and embedded MDX, including overlays near viewport edges.

## Review and verification

- Use native semantics first, Radix for composite behavior and Sonner for Toast. Avoid mixing a second primitive implementation in one widget. Check name, role, value, disabled states, invalid descriptions, keyboard-only operation, RTL, focus restoration, modal inertness, live announcements and touch. Run axe with zero untriaged violations, manual NVDA/Firefox and VoiceOver/Safari checks before release. Require WCAG 2.2 AA, including text contrast 4.5:1 for normal text, 3:1 for large text and meaningful control boundaries, plus forced colors, 200% zoom and 320px reflow.
- **Assistive technology.** D runs Orca/Firefox on Warchief as the per-PR proxy for affected interactions. The Mac coordinator owns VoiceOver/Safari. D arranges a Windows tester for NVDA/Firefox and records operator, OS and browser before phase 5. If unavailable, flag a human release task for OrcDev to assign. Linux proxy results cannot clear either manual gate.
- **PR screenshots.** C pins browsers, OS, fonts, clock, data and motion. Run Chromium at DPR 1, 360 and 1440 widths, light and dark hosts, changed states and affected races. Shared changes cover all four races. Always compare protected corner, seam, hotspot and focus crops. Test the actual MDX embed and isolated preview.
- **Nightly and release screenshots.** Add 768px, DPR 2, Firefox and WebKit. Cross all races, themes and applicable rest, hover, pressed, disabled, keyboard focus, checked, error, expanded, loading and reduced-motion states. Wait for decode, pause loops and capture start/mid/end of transitions. Fail above 0.1% differing pixels or any protected crop change. Group expected, actual and diff by asset hash, race and affected components for one human review of each shared change. Never auto-accept.
- Run `pnpm check` (Ultracite/Biome), `pnpm types:check`, unit and interaction tests, registry checks, install smoke and `pnpm build`. Narrow the current Biome exclusion so the rebuilt tree is linted. Verify with a deliberate failing fixture in a disposable checkout. Follow `.claude/CLAUDE.md` and `contributing.md`. Use `category(scope): message`, e.g. `fix(textarea): preserve the frame on resize (#58)`, `feat(dialog): add accessible dialog`, `docs(button): document compact states`. Other allowed categories include refactor, build, test and ci.
- Astra authors implementation. Claude Hub Opus 5.5 reviews UI fidelity, motion, accessibility and API changes. Gemini 4 Neon High reviews registry, CI, dependency graphs, coverage and docs. Require both for shared styles, art contracts, primitives, installs and release candidates. Small Opus-authored tasks go to Neon and vice versa. A new author requires a different-model review of their changes. Recheck the exact head after fixes. Passing CI and review only make a PR eligible for OrcDev's decision.

## Running the workers

The Mac coordinator starts tracked Warchief threads only after implementation is authorized. OrcDev explicitly approved the Astra exception to Codex retirement for this project. Use Ghostex to launch the equivalent of `codex -m gpt-6.3-astra` in an isolated worktree. Give each thread its own branch from the latest approved integration SHA, port, acceptance rows and allowed paths. Example for the implementation stage only.

```bash
ghostex coordinator start-thread --computer Warchief --agent codex --account hub \
  --model gpt-6.3-astra --effort high --path /home/orcdev/projects/warcraftcn-ui \
  --worktree --base-branch rebuild/next --title "Astra — rebuild Button" \
  --task "Own Button files and tests only. Open a PR targeting rebuild/next. Do not merge."
```

Verify the worktree base and remote PR target separately. Use the same tracked launcher for Claude Hub reviews with `--agent claude --account hub --model 'opus[1m]' --effort high` and signed-in Gemini with `--agent antigravity --model gemini-4-neon --effort high`. Include Opus or Neon in titles. No native Claude. On limits move review to the other eligible model while preserving independent review.

| Lane | Shared paths owned exclusively | Boundary |
| --- | --- | --- |
| A · Registry | `registry.json`, registry generator, `app/r/`, `lib/package.ts`, `components.json`, package and lock files, workspace policy, CI and install harness | Install every planned dependency in phase 0. Generate shared outputs centrally. |
| B · Materials | Library `assets/`, `styles/core.css`, shared motion, manifest, `public/site/`, asset scripts | Import approved image deliveries. Freeze hashes before dependent work. |
| C · Docs | `app/` except registry, docs shell, `source.config.ts`, shared MDX, indexes, homepage, preview harness, visual runner and browser config | Generate nav from fragments. No edits to another worker's component page. |
| D · Quality | Biome config, shared test helpers, accessibility fixtures, migration contract | Own shared assertions and test infrastructure. A wires commands into CI. |

In every component phase the assigned lane alone edits its slug's TSX, CSS, example folder, `content/docs/components/<slug>.mdx`, `registry/items/<slug>.json`, tests and snapshot subtree. These explicit exceptions take precedence over shared ownership. Use batches only for two closely related small items. Keep each PR to ≤400 hand-written changed lines and ≤12 hand-edited files excluding generated indexes, approved binaries and baselines. Split composites into two ordered PRs, code and tests first, then docs. Keep the new item internal until both land. Stage its descriptor and an executable usage fixture with code, then generate the public page and index together with MDX. For the first PR, test the internal fixture separately from catalog parity. Avoid shared barrel edits.

Workers open PRs against rebuild/next when implementation is authorized. Include issue references, scope, head SHA, dependency graph, install transcript, screenshots, motion clip, accessibility evidence, size deltas, known limitations and rollback instructions. Reviewers return reproducible findings by severity against that SHA. Fix blockers, rerun jobs and obtain independent signoff. Route decisions through Ghostex and Grok Bot. OrcDev alone approves each merge and each release. A failed canary stops promotion. Present the previous matched docs and registry deployment for rollback approval.

## Risks and review decisions

### Where this plan differs from the review or research

- **B1–B3 accepted.** Integration previews isolate production. All four races start together. Background removal, cutting and assembly own precision. The design gate and measured pilot precede broad asset generation.
- **S1–S5 accepted with a revised delivery budget.** Import analysis, graph checks, consumer measurements, lossy RGB, the owned legacy split and shared cascade layer are required. The 160 KiB proposal cannot cover four full sets. Keep the stock CLI text transport and test actual consumer cost before freezing new ceilings.
- **S6–S7 and S13.** Keep issue requirements with the explicit visual exceptions in the table. Use Classic purple XP by default, allow gold via the slider override and omit optional ambient particles for readability. The research’s CSS/SVG micro-rims, vector spinner and pixel-exact prompt examples conflict with the approved NB3-only process. Real painted stock plus deterministic assembly protects both detail and geometry. Keep 4× inset masters for frame downsampling and ship the separately sized cursor PNGs.
- **S8–S12 accepted.** Tier install and screenshot work, assign manual readers, prove mixed-version upgrades and separate file ownership before scaling. Phase 0 changes stay isolated while the team resolves any CI or cascade failures.
- **N7 and N9.** Keep Astra as pilot implementer under the project-specific assignment, with Opus directing visual review and Neon checking delivery. OrcDev chose all 36 together, so 24 stays internal. A legacy repair would contain no rebuilt UI.
- **N10.** Retain Native Select and Breadcrumb. Keep Scroll Area deferred to avoid changing the approved 36. Test native overflow, keyboard scrolling and long lists in Dialog, Sheet, Dropdown Menu and Select. Use Panel and Rail art around those viewports without hiding platform scrollbars.

### Release risks

- A slow art queue can idle implementation. Work ahead on semantics, fixtures and MDX against approved contracts. Never substitute CSS artwork for missing imagery.
- Preview drift or an upstream CLI change can silently install stale dependencies. Require exact-host graph checks and a matching tested SHA. Hold promotion and propose rollback to OrcDev if production differs.
- Mixed legacy and rebuilt releases can break consumer overrides. Keep versioned scopes and publish the verified diff-first migration path. Never force overwrite.

## One open question for OrcDev

**Should the existing library get a separate install-only hotfix after phase 0?**

- **Recommended · Plan the hotfix.** Restore missing endpoints, dependency declarations, local fonts, split styles and intact asset delivery on existing skins. Port only verified repairs to a separate PR based on production, omit rebuild features and test the Vercel preview. This shortens the current outage but requires an extra production review and approval.
- **Wait for the full release.** Keep production unchanged until the 36-component switch-over. This avoids an extra deployment while leaving the confirmed install failures live longer.

The four race kits, Classic direction, NB3-only artwork and single rebuild release are settled. The hotfix decision alone sets scope. Protection settings, concept approval, pilot signoff, each merge and production release remain separate owner actions.
