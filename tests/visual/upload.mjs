import { execFileSync } from "node:child_process";
import { basename } from "node:path";
import { readManifest, repo, resolveArchive } from "./baselines.mjs";

const upload = process.argv[2] === "--upload";
if (upload && (process.env.CI || process.env.GITHUB_ACTIONS)) {
  throw new Error("Run uploads locally from a trusted checkout");
}
const manifest = readManifest();
const releases = `repos/${repo}/releases`;
const id = execFileSync(
  "gh",
  ["api", `${releases}/tags/${manifest.tag}`, "--jq", ".id"],
  { encoding: "utf8" }
).trim();
const pages = JSON.parse(
  execFileSync(
    "gh",
    ["api", "--paginate", "--slurp", `${releases}/${id}/assets?per_page=100`],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  )
);
const existing = new Map(
  pages.flat().map((asset) => [asset.name, asset.digest])
);
const paths = new Set();
for (const slug of Object.keys(manifest.components)) {
  paths.add(await resolveArchive(manifest, slug));
}

for (const path of paths) {
  const name = basename(path);
  if (existing.has(name)) {
    if (existing.get(name) !== `sha256:${name.split(".")[0]}`) {
      throw new Error(`Unexpected remote digest for ${name}`);
    }
    process.stdout.write(`Already present: ${name}\n`);
    continue;
  }
  if (upload) {
    execFileSync(
      "gh",
      ["release", "upload", manifest.tag, path, "--repo", repo],
      { stdio: "inherit" }
    );
  } else {
    process.stdout.write(`Dry run: ${manifest.tag}/${name}\n`);
  }
}
