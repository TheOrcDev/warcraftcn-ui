import assert from "node:assert/strict";
import fs from "node:fs";

const slugPattern = /^[a-z0-9-]+$/;

// Reviewed hash rows supersede these pending entries as art batches land.
const pendingArt = new Set(
  "crest keep scroll rail tip tag plaque divider enamel grain stone paper".split(
    " "
  )
);

export function verifyArt(graph, id, root, ingested) {
  assert(graph.has(`style-art-${id}`), `Missing art: ${id}`);
  const pending = !ingested.has(id);
  if (pending) {
    assert(pendingArt.has(id), `Unknown manifest id: ${id}`);
    const css = fs.readFileSync(`${root}/styles/art/${id}.css`, "utf8");
    assert(
      css.includes("--wc2-pending: initial;") &&
        !css.includes("@import") &&
        !css.includes("url("),
      id
    );
  }
  for (const race of ["human", "orc", "night-elf", "undead"]) {
    const leaf = `${race}-${id}`;
    const asset = `${root}/assets/${race}/${id}.webp`;
    const style = `${root}/styles/art/${leaf}.css`;
    assert.equal(graph.has(`style-art-${leaf}`), !pending, leaf);
    assert.equal(fs.existsSync(asset), !pending, asset);
    assert.equal(fs.existsSync(style), !pending, style);
  }
}

export function registration(slug) {
  const path = `registry/items/${slug}.json`;
  assert(fs.existsSync(path), `Missing ${path} for rebuild slug "${slug}"`);
  const { rebuilt = false, art } = JSON.parse(fs.readFileSync(path, "utf8"));
  assert.equal(typeof rebuilt, "boolean", slug);
  if (rebuilt) {
    assert(Array.isArray(art) && art.length, `${slug} needs art ids`);
  }
  return { rebuilt, art };
}

// Static imports for both SSR and hydration. Never catch errors from a fixture.
export function generateSamples() {
  const imports = [];
  const entries = [];
  for (const file of fs.globSync("components/rebuild-samples/*.tsx").sort()) {
    const path = file.replaceAll("\\", "/");
    const slug = path.split("/").pop().slice(0, -4);
    assert(slugPattern.test(slug), path);
    const id = `Sample${entries.length}`;
    imports.push(`import * as ${id} from "../${path.slice(0, -4)}";`);
    const { rebuilt } = registration(slug);
    entries.push(`"${slug}": { ...${id}, rebuilt: ${rebuilt} }`);
  }
  fs.mkdirSync(".source", { recursive: true });
  const file = ".source/rebuild.ts";
  const code = `${imports.join("\n")}
import type { ComponentType } from "react";
import type { Faction } from "@/components/ui/warcraftcn/checkbox";
export const samples: Record<string, {
  default: ComponentType;
  LegacyPreview?: ComponentType<{ faction: Faction }>;
  rebuilt: boolean;
}> = { ${entries.join(",\n")} };
`;
  if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== code) {
    fs.writeFileSync(file, code);
  }
}
