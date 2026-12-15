import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import {
  generateSamples,
  registration,
  verifyArt,
} from "../../registry/rebuild.mjs";
import {
  affected,
  manifestPath,
  readManifest,
  resolveArchive,
  store,
} from "./baselines.mjs";

const missingGraph = /Run pnpm build/;
const mismatch = /mismatch/;
const missing = /404/;
const badLength = /Content-Length mismatch/;

function sandbox(t) {
  const root = process.cwd();
  fs.mkdirSync("coverage", { recursive: true });
  const dir = fs.mkdtempSync(join(root, "coverage/visual-test-"));
  t.after(() => {
    process.chdir(root);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  fs.cpSync("tests/visual", join(dir, "tests/visual"), { recursive: true });
  fs.rmSync(join(dir, "tests/visual/pins"), { recursive: true, force: true });
  process.chdir(dir);
  return dir;
}

test("Verify downloads, repair corrupt cache entries and reject bad responses", async (t) => {
  sandbox(t);
  const bytes = Buffer.from("fixture");
  const entry = { sha256: hash("sha256", bytes), size: bytes.length };
  const manifest = {
    tag: "visual-baselines-v1",
    components: { button: entry },
  };
  const load = () => resolveArchive(manifest, "button");
  const request = t.mock.method(globalThis, "fetch", (url) => {
    assert.equal(
      url,
      `https://github.com/TheOrcDev/warcraftcn-ui/releases/download/visual-baselines-v1/${entry.sha256}.tar.zst`
    );
    return new Response(bytes);
  });
  const path = await load();
  assert.equal(await load(), path);
  assert.equal(request.mock.callCount(), 1);
  fs.writeFileSync(path, "corrupt");
  assert.deepEqual(fs.readFileSync(await load()), bytes);
  assert.equal(request.mock.callCount(), 2);
  fs.unlinkSync(path);
  request.mock.mockImplementation(
    () => new Response(bytes, { headers: { "Content-Length": "2" } })
  );
  await assert.rejects(load, badLength);
  request.mock.mockImplementation(() => new Response("corrupt"));
  await assert.rejects(load, mismatch);
  request.mock.mockImplementation(() => new Response("short"));
  await assert.rejects(load, mismatch);
  assert.equal(fs.existsSync(path), false);
  request.mock.mockImplementation(() => new Response(null, { status: 404 }));
  await assert.rejects(load, missing);
});

test("Dry run checks every release asset page and lists only missing uploads", (t) => {
  const dir = sandbox(t);
  const button = store(Buffer.from("fixture"));
  const tabs = store(Buffer.from("new"));
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ tag: "visual-baselines-v1", components: { button, tabs } })
  );
  fs.writeFileSync(
    "gh",
    `#!/bin/sh
case "$*" in
  "api repos/TheOrcDev/warcraftcn-ui/releases/tags/visual-baselines-v1 --jq .id") echo 42 ;;
  "api --paginate --slurp repos/TheOrcDev/warcraftcn-ui/releases/42/assets?per_page=100")
    echo '[[],[{"name":"${button.sha256}.tar.zst","digest":"sha256:${button.sha256}"}]]' ;;
  *) exit 1 ;;
esac
`,
    { mode: 0o755 }
  );
  const result = execFileSync(process.execPath, ["tests/visual/upload.mjs"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}` },
  });
  assert.equal(
    result,
    `Already present: ${button.sha256}.tar.zst\nDry run: visual-baselines-v1/${tabs.sha256}.tar.zst\n`
  );
});

test("Every update spelling isolates hard links and exact component directories", (t) => {
  const dir = sandbox(t);
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ tag: "visual-baselines-v1", components: {} })
  );
  fs.mkdirSync("components/ui/warcraftcn", { recursive: true });
  for (const slug of ["button", "button-group"]) {
    fs.writeFileSync(`components/ui/warcraftcn/${slug}.tsx`, "");
    const folder = `coverage/expected/${slug}/${slug}-rest`;
    fs.mkdirSync(folder, { recursive: true });
    for (const name of ["a", "b"]) {
      fs.writeFileSync(`${folder}/${name}.cur`, slug);
    }
  }
  execFileSync(process.execPath, ["tests/visual/pack.mjs"]);
  const original = readManifest().components;
  // Simulate another zstd version by storing the same tar without its checksum.
  const archive = `coverage/visual-cache/${original["button-group"].sha256}.tar.zst`;
  const tar = execFileSync("zstd", ["-dc", archive]);
  const alternate = store(
    execFileSync("zstd", ["--no-check", "-c"], { input: tar })
  );
  assert.notDeepEqual(alternate, original["button-group"]);
  original["button-group"] = alternate;
  fs.writeFileSync(
    "docker",
    `#!/bin/sh
set -eu
touch coverage/expected/button-group/button-group-rest/a.cur
cd coverage/expected/button
test ! -e button-group-rest
echo "$VALUE" > button-rest/a.cur
test "$(cat button-rest/b.cur)" = button
`,
    { mode: 0o755 }
  );
  for (const flag of [
    "-u",
    "--update-snapshots",
    "--update-snapshots=changed",
  ]) {
    fs.rmSync("tests/visual/pins", { recursive: true, force: true });
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({ tag: "visual-baselines-v1", components: original })
    );
    execFileSync("sh", ["tests/visual/check.sh", flag], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, VALUE: flag },
    });
    const updated = readManifest().components;
    assert.notDeepEqual(updated.button, original.button);
    assert.deepEqual(updated["button-group"], original["button-group"]);
  }
});

test("A dummy lane registers both previews and pending art with only its own files", (t) => {
  const dir = sandbox(t);
  fs.mkdirSync("registry/items", { recursive: true });
  fs.mkdirSync("components/rebuild-samples", { recursive: true });
  fs.writeFileSync(
    "registry/items/dummy.json",
    JSON.stringify({ rebuilt: true, art: ["keep"] })
  );
  const sample = "components/rebuild-samples/dummy";
  fs.writeFileSync(
    `${sample}.tsx`,
    'export default () => "sample"; export const LegacyPreview = () => "legacy";'
  );
  generateSamples();
  for (const file of [`${sample}.tsx`, ".source/rebuild.ts"]) {
    fs.writeFileSync(
      `${file.split(".ts")[0]}.js`,
      ts.transpile(fs.readFileSync(file, "utf8"), {
        module: ts.ModuleKind.CommonJS,
      })
    );
  }
  const load = createRequire(import.meta.url);
  const { samples } = load(join(dir, ".source/rebuild.js"));
  assert.equal(samples.dummy.default(), "sample");
  assert.equal(samples.dummy.rebuilt, true);
  assert.equal(samples.dummy.LegacyPreview(), "legacy");
  assert.equal(samples.absent, undefined);
  const { art } = registration("dummy");
  fs.unlinkSync("registry/items/dummy.json");
  assert.throws(generateSamples, {
    message: 'Missing registry/items/dummy.json for rebuild slug "dummy"',
  });
  fs.mkdirSync("styles/art", { recursive: true });
  fs.writeFileSync(
    "styles/art/keep.css",
    ".wc2-frame { --wc2-pending: initial; }"
  );
  const graph = new Set(
    ["keep", "unknown", "key"].map((id) => `style-art-${id}`)
  );
  const ingested = new Set(["key"]);
  verifyArt(graph, art[0], ".", ingested);
  assert.throws(() => verifyArt(graph, "unknown", ".", ingested));
  assert.throws(() => verifyArt(graph, "key", ".", ingested));
  fs.writeFileSync("styles/art/human-keep.css", "");
  assert.throws(() => verifyArt(graph, "keep", ".", ingested));
});

test("Button updates require a built graph and include CSS consumers", (t) => {
  const root = process.cwd();
  sandbox(t);
  fs.cpSync(join(root, "registry.json"), "registry.json");
  fs.symlinkSync(join(root, "content"), "content", "junction");
  assert.throws(() => affected("button"), missingGraph);
  const output = join(process.cwd(), "public");
  execFileSync(process.execPath, ["registry/build.mjs", "--dev"], {
    cwd: root,
    env: { ...process.env, REGISTRY_OUTPUT: output },
    stdio: "pipe",
  });
  const slugs = affected("button");
  assert(slugs.includes("badge"));
  assert(slugs.includes("pagination") && slugs.includes("toast"));
  assert(!slugs.includes("textarea"));
});
