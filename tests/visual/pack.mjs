import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import fs from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";
import { readManifest, resolveArchive, store } from "./baselines.mjs";

const manifest = readManifest();
const maxBuffer = 128 * 1024 * 1024;
for (const name of fs
  .readdirSync("components/ui/warcraftcn")
  .filter((file) => file.endsWith(".tsx"))) {
  const slug = name.slice(0, -4);
  const source = `coverage/expected/${slug}`;
  if (!fs.existsSync(source)) {
    continue;
  }
  const entries = fs
    .readdirSync(source, { recursive: true })
    .filter((path) => path.endsWith(".png") || path.endsWith(".cur"))
    .sort();
  // Frozen archives use epoch mtimes. Skip untouched components on filtered updates.
  if (!entries.some((path) => fs.statSync(`${source}/${path}`).mtimeMs !== 0)) {
    continue;
  }
  const seen = new Map();
  const root = `coverage/pack/${slug}`;
  for (const path of entries) {
    const input = fs.readFileSync(`${source}/${path}`);
    // Keep the PNG scanlines uncompressed so zstd can share artwork across states.
    const bytes = path.endsWith(".png")
      ? await sharp(input)
          .png({ adaptiveFiltering: true, compressionLevel: 0 })
          .toBuffer()
      : input;
    const digest = hash("sha256", bytes);
    const target = `${root}/${path}`;
    fs.mkdirSync(dirname(target), { recursive: true });
    if (seen.has(digest)) {
      fs.linkSync(seen.get(digest), target);
    } else {
      fs.writeFileSync(target, bytes);
      seen.set(digest, target);
    }
  }

  const tar = execFileSync(
    "tar",
    [
      "--mtime=@0",
      "--owner=0",
      "--group=0",
      "--numeric-owner",
      "--mode=644",
      "-cf",
      "-",
      "--",
      ...entries,
    ],
    { cwd: root, maxBuffer }
  );
  // Different zstd versions can encode identical tar bytes differently.
  if (manifest.components[slug]) {
    const archive = await resolveArchive(manifest, slug);
    const previous = execFileSync("zstd", ["-dc", archive], { maxBuffer });
    if (tar.equals(previous)) {
      continue;
    }
  }
  const bytes = execFileSync("zstd", ["-12", "--long=26", "-c"], {
    input: tar,
    maxBuffer,
  });
  fs.mkdirSync("tests/visual/pins", { recursive: true });
  fs.writeFileSync(
    `tests/visual/pins/${slug}.json`,
    `${JSON.stringify(store(bytes), null, 2)}\n`
  );
}
