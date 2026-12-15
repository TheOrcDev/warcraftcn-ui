import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  manifestPath,
  readManifest,
  resolveArchive,
  seed,
  store,
} from "./baselines.mjs";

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
  process.chdir(dir);
  return dir;
}

test("Verify downloads, repair corrupt cache entries and reject bad responses", async (t) => {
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

test("Bootstrap tries git show before the pinned raw URL on a release 404", async (t) => {
  const dir = sandbox(t);
  const bytes = Buffer.from("fixture");
  const button = { sha256: hash("sha256", bytes), size: bytes.length };
  const manifest = { tag: "test-v1", bootstrap: true, components: { button } };
  const file = "tests/visual/baseline/button.tar.zst";
  const path = process.env.PATH;
  t.after(() => {
    process.env.PATH = path;
  });
  process.env.PATH = `${dir}:${path}`;
  fs.writeFileSync(
    "git",
    `#!/bin/sh
echo "$*" >> calls
test -f local || exit 1
printf fixture
`,
    { mode: 0o755 }
  );
  const request = t.mock.method(globalThis, "fetch", (url) => {
    if (url.startsWith("https://github.com/")) {
      return new Response(null, { status: 404 });
    }
    assert.equal(
      url,
      `https://raw.githubusercontent.com/TheOrcDev/warcraftcn-ui/${seed}/${file}`
    );
    return new Response(bytes, {
      headers: { "Content-Length": String(bytes.length) },
    });
  });
  fs.writeFileSync("local", "");
  const archive = await resolveArchive(manifest, "button");
  assert.equal(request.mock.callCount(), 1);
  fs.unlinkSync(archive);
  fs.unlinkSync("local");
  assert.deepEqual(
    fs.readFileSync(await resolveArchive(manifest, "button")),
    bytes
  );
  assert.equal(request.mock.callCount(), 3);
  assert.equal(
    fs.readFileSync("calls", "utf8"),
    `show ${seed}:${file}\n`.repeat(2)
  );
});

test("Dry run checks every release asset page and lists only missing uploads", (t) => {
  const dir = sandbox(t);
  const button = store(Buffer.from("fixture"));
  const tabs = store(Buffer.from("new"));
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ tag: "test-v1", components: { button, tabs } })
  );
  fs.writeFileSync(
    "gh",
    `#!/bin/sh
case "$*" in
  "api repos/TheOrcDev/warcraftcn-ui/releases/tags/test-v1 --jq .id") echo 42 ;;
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
    `Already present: ${button.sha256}.tar.zst\nDry run: test-v1/${tabs.sha256}.tar.zst\n`
  );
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
