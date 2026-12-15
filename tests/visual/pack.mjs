import { hash } from "node:crypto";
import fs from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";

const source = "coverage/expected";
const files = fs.readdirSync(source, { recursive: true }).sort();
for (const name of fs
  .readdirSync("components/ui/warcraftcn")
  .filter((file) => file.endsWith(".tsx"))) {
  const slug = name.slice(0, -4);
  const seen = new Map();
  const entries = files.filter(
    (path) => path.startsWith(`${slug}-`) && path.includes("/")
  );
  for (const path of entries) {
    const input = fs.readFileSync(`${source}/${path}`);
    // Keep the PNG scanlines uncompressed so zstd can share artwork across states.
    const bytes = path.endsWith(".png")
      ? await sharp(input)
          .png({ adaptiveFiltering: true, compressionLevel: 0 })
          .toBuffer()
      : input;
    const digest = hash("sha256", bytes);
    const target = `coverage/pack/${path}`;
    fs.mkdirSync(dirname(target), { recursive: true });
    if (seen.has(digest)) {
      fs.linkSync(seen.get(digest), target);
    } else {
      fs.writeFileSync(target, bytes);
      seen.set(digest, target);
    }
  }
}
