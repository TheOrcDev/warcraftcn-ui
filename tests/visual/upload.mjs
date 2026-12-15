import { execFileSync } from "node:child_process";
import { basename } from "node:path";
import { readManifest, repo, resolveArchive } from "./baselines.mjs";

const upload = process.argv[2] === "--upload";
if (upload && (process.env.CI || process.env.GITHUB_ACTIONS)) {
  throw new Error("Run uploads locally from a trusted checkout");
}
const manifest = readManifest();
const paths = new Set();
for (const slug of Object.keys(manifest.components)) {
  paths.add(await resolveArchive(manifest, slug));
}

const existing = upload
  ? JSON.parse(
      execFileSync(
        "gh",
        ["api", `repos/${repo}/releases/tags/${manifest.tag}`],
        { encoding: "utf8" }
      )
    ).assets
  : [];
for (const path of paths) {
  const name = basename(path);
  const asset = existing.find((item) => item.name === name);
  if (asset) {
    if (asset.digest !== `sha256:${name.split(".")[0]}`) {
      throw new Error(`Unexpected remote digest for ${name}`);
    }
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
