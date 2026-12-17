import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { artURL, localPaint } from "./art.mjs";
import { registration, verifyArt } from "./rebuild.mjs";

import { checkConsumer, paintFixture } from "./runtime.mjs";

const temp = mkdtempSync(join(tmpdir(), "wc-consumer-"));
const seed = join(temp, "seed");
const app = join(temp, "fresh");
const root = "components/ui/warcraftcn";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha = (data) => createHash("sha256").update(data).digest("hex");
const bin = (name) => resolve("node_modules/.bin", name);
const run = promisify(execFile);
const route = /^\/r\/(?:local\/)?[a-z0-9-]+\.json$/;
const server = createServer(({ url }, res) => {
  if (artURL.test(`https://www.warcraftcn.com${url}`)) {
    const path = join(url.includes("/probe@") ? temp : "public", url);
    if (existsSync(path)) {
      res
        .writeHead(200, { "Content-Type": "image/webp" })
        .end(readFileSync(path));
      return;
    }
  }
  const file = join(temp, url);
  if (!(route.test(url) && existsSync(file))) {
    res.writeHead(404).end();
    return;
  }
  res
    .writeHead(200, { "Content-Type": "application/json" })
    .end(readFileSync(file));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const origin = `http://127.0.0.1:${server.address().port}`;
async function command(cwd, tool, ...args) {
  const result = await run(tool, args, {
    cwd,
    env: {
      ...process.env,
      CI: "1",
      REGISTRY_ORIGIN: origin,
      REGISTRY_OUTPUT: temp,
    },
    timeout: 240_000,
  });
  if (args[0] === "build") {
    process.stdout.write(result.stdout);
  }
}
async function initialize() {
  await command(
    temp,
    bin("create-next-app"),
    "seed",
    "--empty",
    "--ts",
    "--app",
    "--tailwind",
    "--use-pnpm",
    "--disable-git",
    "--skip-install",
    "--yes"
  );
  writeFileSync(
    join(seed, "pnpm-workspace.yaml"),
    "allowBuilds: {sharp: false, unrs-resolver: false}\n"
  );
  await command(seed, "pnpm", "install");
  await command(seed, bin("shadcn"), "init", "-d", "-y");
  const config = json(join(seed, "components.json"));
  config.registries["@warcraftcn"] = `${origin}/r/{name}.json`;
  writeFileSync(join(seed, "components.json"), JSON.stringify(config));
  // Keep the template's Google font download out of the consumer test.
  writeFileSync(
    join(seed, "app/layout.tsx"),
    'import "./globals.css"; export default function Layout({children}: LayoutProps<"/">) {return <html lang="en"><body>{children}</body></html>}'
  );
}
const payload = /data:image\/([^;]+);base64,([^"]+)/;
const originals = new Set();
// These paintings ship in per-recipe styles before any v2 component is public.
// Keep their exact manifest separate from the v1 install equality check.
async function verifyStagedPaintings() {
  const directory = join(root, "styles/art");
  const rows = readFileSync("scripts/assets/batch1.csv", "utf8")
    .trim()
    .split("\n");
  const header = rows.shift().split(",");
  const staged = new Map();
  const races = ["human", "orc", "night-elf", "undead"];
  const ids = [
    "key",
    "well",
    "panel",
    "tab",
    "keep",
    "enamel",
    "grain",
    "stone",
    "paper",
  ];
  for (const line of rows) {
    // All batch map fields are unquoted numbers, identifiers or space-separated coordinates.
    const fields = line.split(",");
    assert.equal(fields.length, header.length);
    const [race, id] = fields;
    assert(races.includes(race) && ids.includes(id));
    const file = `${race}/${id}.webp`;
    assert(!staged.has(file), file);
    staged.set(file, fields[header.indexOf("webp_sha256")]);
  }
  const hashes = new Set();
  for (const id of ids) {
    ingested.add(id);
    const css = readFileSync(join(directory, `${id}.css`), "utf8");
    const imports = Array.from(
      css.matchAll(/@import "\.\/([^"]+)";/g),
      (m) => m[1]
    );
    assert.deepEqual(
      imports.sort(),
      races.map((race) => `${race}-${id}.css`).sort()
    );
    assert(!css.includes("data:image/"), id);
    for (const race of races) {
      const file = `${race}/${id}.webp`;
      const expected = staged.get(file);
      assert.equal(
        sha(readFileSync(join(root, "assets", file))),
        expected,
        file
      );
      const leaf = readFileSync(join(directory, `${race}-${id}.css`), "utf8");
      assert(
        !leaf.includes("@import") && leaf.includes(`--wc2-art-${id}:`),
        file
      );
      assert.equal(leaf.split("url(").length, 2, file);
      const [, format, data] = leaf.match(payload);
      assert.equal(format, "webp", file);
      const bytes = Buffer.from(data, "base64");
      assert.equal(sha(bytes), expected, file);
      assert(!hashes.has(expected), file);
      hashes.add(expected);
      await sharp(bytes).raw().toBuffer();
    }
  }
  assert.equal(staged.size, hashes.size);
  process.stdout.write(
    `Verified ${staged.size} staged painting hashes and CSS payloads\n`
  );
  return staged;
}

const rebuilt = new Map();
const ingested = new Set();
const graphs = new Map();
const reachable = new Set();

function collectGraph(slug) {
  const graph = new Set([slug]);
  for (const id of graph) {
    reachable.add(id);
    const entry = json(join(temp, "r", `${id}.json`));
    for (const dep of entry.registryDependencies ?? []) {
      graph.add(basename(dep, ".json"));
    }
  }
  graphs.set(slug, graph);
}

function verifyGraph(slug, local) {
  const graph = graphs.get(slug);
  for (const id of graph) {
    const entry = json(join(temp, "r", `${id}.json`));
    for (const { path } of entry.files) {
      const installed = join(app, path);
      assert(existsSync(installed), installed);
      // Source art (including each embedded WebP) was verified against batch1.csv.
      if (path.startsWith(`${root}/styles/v2/`)) {
        const css = readFileSync(path, "utf8");
        assert.equal(
          readFileSync(installed, "utf8"),
          local
            ? localPaint(css)
            : css.replaceAll(
                "https://www.warcraftcn.com/art/v2/",
                `${origin}/art/v2/`
              )
        );
      }
      if (path.startsWith(`${root}/styles/art/`)) {
        assert(readFileSync(installed).equals(readFileSync(path)), path);
      }
    }
    for (const art of rebuilt.get(id) ?? []) {
      verifyArt(graph, art, root, ingested);
    }
  }
}

async function verifyImages() {
  const assets = join(app, root, "assets");
  const seen = new Set();
  if (!existsSync(assets)) {
    return seen;
  }
  for (const file of readdirSync(assets).filter((name) =>
    name.endsWith(".css")
  )) {
    const [, format, data] = readFileSync(join(assets, file), "utf8").match(
      payload
    );
    const bytes = Buffer.from(data, "base64");
    const hash = sha(bytes);
    assert.equal(file, `asset-v1-${hash.slice(0, 20)}.css`);
    assert(originals.has(hash) && !seen.has(hash), file);
    seen.add(hash);
    if (format !== "x-icon") {
      await sharp(bytes).raw().toBuffer();
    }
  }
  return seen;
}
async function install(names, all = false, local = false) {
  rmSync(app, { recursive: true, force: true });
  cpSync(seed, app, {
    recursive: true,
    filter: (path) => path !== join(seed, "node_modules"),
  });
  await command(app, "pnpm", "install", "--offline", "--frozen-lockfile");
  const prefix = local ? "local/" : "";
  const urls = names.map((name) =>
    local ? `@warcraftcn/local/${name}` : `${origin}/r/${name}.json`
  );
  if (local || all) {
    urls.push(`@warcraftcn/${prefix}style-v2-probe`);
  }
  await command(app, bin("shadcn"), "add", ...urls, "-y");
  if (!all) {
    const installed = join(app, root, `${names[0]}.tsx`);
    const before = sha(readFileSync(installed));
    await command(
      app,
      bin("shadcn"),
      "add",
      `@warcraftcn/${prefix}${names[0]}`,
      "-y"
    );
    assert.equal(sha(readFileSync(installed)), before);
    await command(app, "node_modules/.bin/next", "typegen");
    await command(app, "node_modules/.bin/tsc", "--noEmit");
  }
  assert.equal(
    readFileSync(join(seed, "components/ui/button.tsx"), "utf8"),
    readFileSync(join(app, "components/ui/button.tsx"), "utf8")
  );
  const images = await verifyImages();
  if (
    !rebuilt.has(names[0]) &&
    ["button", "tabs", "toast"].includes(names[0])
  ) {
    assert(images.size > 0);
  }
  for (const name of names) {
    assert(existsSync(join(app, root, `${name}.tsx`)), name);
    verifyGraph(name, local);
  }
  if (names.includes("pagination")) {
    assert(existsSync(join(app, root, "button.tsx")));
  }
  if (all) {
    assert.deepEqual(images, originals);
  }
  process.stdout.write(
    `Installed ${names.join(", ")} · ${images.size} verified assets\n`
  );
}
try {
  mkdirSync(join(temp, "r/local"), { recursive: true });
  const stale = join(temp, "r/local/stale.json");
  writeFileSync(stale, "{}");
  await command(process.cwd(), process.execPath, "registry/build.mjs");
  assert(!existsSync(stale), "stale offline leaf");
  const { items } = await (await fetch(`${origin}/r/registry.json`)).json();
  assert.equal((await fetch(`${origin}/r/unknown.json`)).status, 404);
  for (const file of readdirSync(join(temp, "r"))) {
    if (file === "local") {
      continue;
    }
    const entry = json(join(temp, "r", file));
    if (file !== "registry.json") {
      const offline = json(join(temp, "r", "local", file));
      for (const url of offline.registryDependencies ?? []) {
        assert(url.startsWith(`${origin}/r/local/`));
      }
      for (const asset of offline.files) {
        assert(!asset.content.includes("https://www.warcraftcn.com/art/v2/"));
      }
    }
    for (const dep of entry.registryDependencies ?? []) {
      assert.equal(new URL(dep).origin, origin);
    }
  }
  for (const { name } of items) {
    collectGraph(name);
    const entry = registration(name);
    if (entry.rebuilt) {
      rebuilt.set(name, entry.art);
    }
  }
  const names = items.map(({ name }) => name);
  const staged = await verifyStagedPaintings();
  for (const path of readdirSync(`${root}/assets`, { recursive: true })) {
    const file = path.replaceAll("\\", "/");
    if (staged.has(file)) {
      continue;
    }
    if (/\.(webp|svg|cur|png)$/.test(file)) {
      const hash = sha(readFileSync(join(root, "assets", file)));
      // Only a rebuilt slug's own orphaned files can retire. CSS imports and
      // shared images anywhere in the install graph keep the exact hash required.
      const owned = [...rebuilt.keys()].some(
        (slug) =>
          file.startsWith(`${slug}-bg.`) ||
          file.startsWith(`${slug}-bg-`) ||
          file.startsWith(`${slug}/`)
      );
      if (!owned || reachable.has(`asset-v1-${hash.slice(0, 20)}`)) {
        originals.add(hash);
      }
    }
  }
  await initialize();
  const expected = await paintFixture(temp, origin);
  await install(["button"], false, true);
  writeFileSync(
    join(app, "app/page.tsx"),
    `
    import "@/components/ui/warcraftcn/styles/v2/probe.css";
    import {Button} from "@/components/ui/warcraftcn/button";
    export default function Page(){return <><Button>Test</Button><div data-probe="human"/></>}`
  );
  await command(app, "node_modules/.bin/next", "build");
  const localRenders = await checkConsumer(app, origin, expected, true);
  await install(names, true);
  writeFileSync(
    join(app, "app/page.tsx"),
    `"use client";
 ${names.map((name) => `import "@/components/ui/warcraftcn/${name}";`).join("\n")}
 import "@/components/ui/warcraftcn/styles/v2/probe.css";
 import {Button} from "@/components/ui/warcraftcn/button";
 import {Tabs,TabsList,TabsTrigger,TabsContent} from "@/components/ui/warcraftcn/tabs";
 import {triggerScrollToast} from "@/components/ui/warcraftcn/toast";
 import {Toaster} from "sonner";
 export default function Page(){return <Tabs defaultValue="one"><TabsList><TabsTrigger value="one">One</TabsTrigger></TabsList><TabsContent value="one"><Button onClick={()=>triggerScrollToast({message:"Ready"})}>Test</Button></TabsContent><Toaster/><div data-probe="human"/></Tabs>}`
  );
  // Type-check the exact files offered by the docs against a fresh install.
  for (const name of names) {
    const demo = join(root, "example", name, "demo.tsx");
    if (existsSync(demo)) {
      cpSync(demo, join(app, "app", `example-${name}.tsx`));
    }
  }
  await command(app, "node_modules/.bin/next", "build");
  assert.deepEqual(
    await checkConsumer(app, origin, expected, false),
    localRenders
  );
  for (const name of names) {
    await install([name]);
  }
} finally {
  server.close();
  rmSync(temp, { recursive: true, force: true });
}
