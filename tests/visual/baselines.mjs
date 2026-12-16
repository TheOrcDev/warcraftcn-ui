import { execFileSync } from "node:child_process";
import { hash, randomUUID } from "node:crypto";
import fs from "node:fs";
import { basename, join } from "node:path";

export const repo = "TheOrcDev/warcraftcn-ui";
export const manifestPath = "tests/visual/manifest.json";
export const cache = "coverage/visual-cache";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const digestPattern = /^[a-f0-9]{64}$/;

export function readManifest() {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  for (const path of fs.globSync("tests/visual/pins/*.json")) {
    manifest.components[basename(path, ".json")] = JSON.parse(
      fs.readFileSync(path, "utf8")
    );
  }
  if (manifest.tag !== "visual-baselines-v1") {
    throw new Error("Invalid release tag");
  }
  for (const [slug, entry] of Object.entries(manifest.components)) {
    if (
      !(
        slugPattern.test(slug) &&
        digestPattern.test(entry.sha256) &&
        Number.isSafeInteger(entry.size)
      ) ||
      entry.size < 1
    ) {
      throw new Error(`Invalid reference for ${slug}`);
    }
  }
  return manifest;
}

export function store(bytes) {
  const sha256 = hash("sha256", bytes);
  fs.mkdirSync(cache, { recursive: true });
  const temp = join(cache, randomUUID());
  fs.writeFileSync(temp, bytes);
  fs.renameSync(temp, join(cache, `${sha256}.tar.zst`));
  return { size: bytes.length, sha256 };
}

function matches(bytes, entry) {
  return bytes.length === entry.size && hash("sha256", bytes) === entry.sha256;
}

async function download(url, size) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  const length = response.headers.get("content-length");
  if (length !== null && Number(length) !== size) {
    await response.body?.cancel();
    throw new Error(`Content-Length mismatch for ${url}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function resolveArchive(manifest, slug) {
  const entry = manifest.components[slug];
  const name = `${entry.sha256}.tar.zst`;
  const path = join(cache, name);
  if (fs.existsSync(path)) {
    if (matches(fs.readFileSync(path), entry)) {
      return path;
    }
    fs.unlinkSync(path);
  }
  const url = `https://github.com/${repo}/releases/download/${manifest.tag}/${name}`;
  const bytes = await download(url, entry.size);
  if (!matches(bytes, entry)) {
    throw new Error(`Size or SHA-256 mismatch for ${entry.sha256}`);
  }
  store(bytes);
  return path;
}

// Include reverse registry dependencies and components used in docs examples.
export function affected(slug) {
  const { items } = JSON.parse(fs.readFileSync("registry.json", "utf8"));
  if (!items.some(({ name }) => name === slug)) {
    throw new Error(`Unknown component: ${slug}`);
  }
  const result = new Set([slug]);
  for (const dep of result) {
    for (const { name, registryDependencies } of items) {
      const docs = fs.readFileSync(
        `content/docs/components/${name}.mdx`,
        "utf8"
      );
      const style = `public/r/style-${name}.json`;
      if (!fs.existsSync(style)) {
        throw new Error(`Missing ${style}. Run pnpm build first.`);
      }
      const imports = JSON.parse(
        fs.readFileSync(style, "utf8")
      ).registryDependencies;
      if (
        imports.some((url) => basename(url, ".json") === `style-${dep}`) ||
        registryDependencies.some((url) => basename(url, ".json") === dep) ||
        docs.includes(`/warcraftcn/${dep}"`) ||
        docs.includes(`/warcraftcn/${dep}'`)
      ) {
        result.add(name);
      }
    }
  }
  return [...result];
}

if (import.meta.main && process.argv[2]) {
  const slugs = affected(process.argv[2]);
  process.stdout.write(`Checking ${slugs.join(", ")}\n`);
  const args = ["tests/visual/check.sh", "--grep", ` (?:${slugs.join("|")}) `];
  if (process.argv[3] === "--update") {
    args.push("--update-snapshots=changed");
  }
  execFileSync("sh", args, { stdio: "inherit" });
} else if (import.meta.main) {
  const manifest = readManifest();
  for (const slug of Object.keys(manifest.components)) {
    const archive = await resolveArchive(manifest, slug);
    const target = join("coverage/expected", slug);
    fs.mkdirSync(target, { recursive: true });
    execFileSync("tar", ["--zstd", "-xf", archive, "-C", target]);
  }
}
