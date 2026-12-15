import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const artURL =
  /^https:\/\/www\.warcraftcn\.com(\/art\/v2\/(?:human|orc|night-elf|undead)\/[a-z0-9-]+@[12]x\.([a-f0-9]{10})\.webp)$/;
const urlToken = /url\("([^"]+)"\)/g;

export function localPaint(css, root = "public") {
  const text = css.replace(urlToken, (token, url) => {
    const [, path, hash] = artURL.exec(url) ?? [];
    assert(path, token);
    const bytes = readFileSync(join(root, path));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex").slice(0, 10),
      hash
    );
    return `url("data:image/webp;base64,${bytes.toString("base64")}")`;
  });
  assert(!text.includes("https:"), "unconverted paint");
  assert(Buffer.byteLength(text) <= 1.6 * 1024 ** 2, "local art budget");
  return text;
}

// Keep the same install targets. Redirect every dependency, including
// composite components, so a local install never pulls a remote art leaf.
export function localGraph(out, names, origin) {
  const dir = join(out, "local");
  mkdirSync(dir, { recursive: true });
  for (const name of names) {
    const file = `${name}.json`;
    const entry = JSON.parse(readFileSync(join(out, file), "utf8"));
    const remote = structuredClone(entry);
    for (const asset of remote.files) {
      if (asset.path.includes("/styles/v2/")) {
        asset.content = asset.content.replaceAll(
          "https://www.warcraftcn.com/art/v2/",
          `${origin}/art/v2/`
        );
      }
    }
    writeFileSync(join(out, file), JSON.stringify(remote));
    entry.registryDependencies = entry.registryDependencies?.map((url) =>
      url.replace(`${origin}/r/`, `${origin}/r/local/`)
    );
    for (const asset of entry.files) {
      if (asset.path.includes("/styles/v2/")) {
        asset.content = localPaint(asset.content);
      }
    }
    writeFileSync(join(dir, file), JSON.stringify(entry));
  }
}
