import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { manifestPath, readManifest, resolveArchive } from "./baselines.mjs";

const mismatch = /mismatch/;
const missing = /404/;

function sandbox(t) {
  const root = process.cwd();
  fs.mkdirSync("coverage", { recursive: true });
  const dir = fs.mkdtempSync(join(root, "coverage/visual-test-"));
  t.after(() => {
    process.chdir(root);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  fs.cpSync("tests/visual", join(dir, "tests/visual"), { recursive: true });
  process.chdir(dir);
  return dir;
}

test("Verify fresh downloads and cache hits, reject missing or corrupt bytes", async (t) => {
  sandbox(t);
  const bytes = Buffer.from("fixture");
  const entry = { sha256: hash("sha256", bytes), size: bytes.length };
  const manifest = { tag: "test-v1", components: { button: entry } };
  const load = () => resolveArchive(manifest, "button");
  const request = t.mock.method(globalThis, "fetch", (url) => {
    assert.equal(
      url,
      `https://github.com/TheOrcDev/warcraftcn-ui/releases/download/test-v1/${entry.sha256}.tar.zst`
    );
    return new Response(bytes);
  });
  const path = await load();
  assert.equal(await load(), path);
  assert.equal(request.mock.callCount(), 1);
  fs.writeFileSync(path, "corrupt");
  await assert.rejects(load, mismatch);
  fs.unlinkSync(path);
  entry.size++;
  await assert.rejects(load, mismatch);
  assert.equal(fs.existsSync(path), false);
  request.mock.mockImplementation(() => new Response(null, { status: 404 }));
  await assert.rejects(load, missing);
});

test("Every update spelling isolates hard links and exact component directories", (t) => {
  const dir = sandbox(t);
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ tag: "test-v1", components: {} })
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
  fs.writeFileSync(
    "docker",
    `#!/bin/sh
set -eu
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
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({ tag: "test-v1", components: original })
    );
    execFileSync("sh", ["tests/visual/check.sh", flag], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, VALUE: flag },
    });
    const updated = readManifest().components;
    assert.notDeepEqual(updated.button, original.button);
    assert.deepEqual(updated["button-group"], original["button-group"]);
  }
});
