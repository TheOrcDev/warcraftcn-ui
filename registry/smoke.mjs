import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const temp = mkdtempSync(join(tmpdir(), "wc-consumer-"));
const seed = join(temp, "seed");
const app = join(temp, "fresh");
const root = "components/ui/warcraftcn";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha = (data) => createHash("sha256").update(data).digest("hex");
const bin = (name) => resolve("node_modules/.bin", name);
// Exercise the consumer CLI without upgrading the docs site's shadcn dependencies.
const cli = ["pnpm", "dlx", "shadcn@4.24.1"];
const run = promisify(execFile);
const route = /^\/r\/[a-z0-9-]+\.json$/;
const server = createServer(({ url }, res) => {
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
  await command(seed, ...cli, "init", "-d", "-y");
  const config = json(join(seed, "components.json"));
  config.registries["@warcraftcn"] = `${origin}/r/{name}.json`;
  writeFileSync(join(seed, "components.json"), JSON.stringify(config));
  // Keep the template's Google font download out of the consumer test.
  writeFileSync(
    join(seed, "app/layout.tsx"),
    'import "./globals.css"; export default function Layout({children}: LayoutProps<"/">) {return <html lang="en"><body>{children}</body></html>}'
  );
}
const hostedImage =
  /https:\/\/warcraftcn\.com\/warcraftcn\/([a-z0-9/-]+\.(?:webp|png|cur|svg))/g;
const originals = new Set();
async function verifyImages() {
  const css = readFileSync(join(app, root, "styles/warcraft.css"), "utf8");
  assert(Buffer.byteLength(css) < 32_768, "Shared CSS exceeds 32 KiB");
  assert(!css.includes("../assets/"));
  const seen = new Set();
  for (const [, file] of css.matchAll(hostedImage)) {
    // Check deployment files locally. The new URLs only go live on release.
    const dir = file.startsWith("assets/") ? temp : "public";
    const bytes = readFileSync(join(dir, "warcraftcn", file));
    const hash = sha(bytes);
    assert(originals.has(hash), file);
    seen.add(hash);
    if (!file.endsWith(".cur")) {
      await sharp(bytes).raw().toBuffer();
    }
  }
  return seen;
}
async function install(names, all = false) {
  rmSync(app, { recursive: true, force: true });
  cpSync(seed, app, {
    recursive: true,
    filter: (path) => path !== join(seed, "node_modules"),
  });
  await command(app, "pnpm", "install", "--offline", "--frozen-lockfile");
  const urls = names.map((name) => `${origin}/r/${name}.json`);
  await command(app, ...cli, "add", ...urls, "-y");
  if (!all) {
    const installed = join(app, root, `${names[0]}.tsx`);
    const before = sha(readFileSync(installed));
    await command(app, ...cli, "add", `@warcraftcn/${names[0]}`, "-y");
    assert.equal(sha(readFileSync(installed)), before);
    await command(app, "node_modules/.bin/next", "typegen");
    await command(app, "node_modules/.bin/tsc", "--noEmit");
  }
  assert.equal(
    readFileSync(join(seed, "components/ui/button.tsx"), "utf8"),
    readFileSync(join(app, "components/ui/button.tsx"), "utf8")
  );
  const images = await verifyImages();
  if (["button", "tabs", "toast"].includes(names[0])) {
    assert(images.size > 0);
  }
  for (const name of names) {
    assert(existsSync(join(app, root, `${name}.tsx`)), name);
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
  await command(process.cwd(), process.execPath, "registry/build.mjs");
  const { items } = await (await fetch(`${origin}/r/registry.json`)).json();
  assert.equal((await fetch(`${origin}/r/unknown.json`)).status, 404);
  for (const file of readdirSync(join(temp, "r"))) {
    const entry = json(join(temp, "r", file));
    for (const dep of entry.registryDependencies ?? []) {
      assert.equal(new URL(dep).origin, origin);
    }
  }
  const names = items.map(({ name }) => name);
  for (const file of readdirSync(`${root}/assets`, { recursive: true })) {
    if (/\.(webp|svg|cur|png)$/.test(file)) {
      originals.add(sha(readFileSync(join(root, "assets", file))));
    }
  }
  await initialize();
  await install(names, true);
  writeFileSync(
    join(app, "app/page.tsx"),
    `"use client";
 ${names.map((name) => `import "@/components/ui/warcraftcn/${name}";`).join("\n")}
 import {Button} from "@/components/ui/warcraftcn/button";
 import {Tabs,TabsList,TabsTrigger,TabsContent} from "@/components/ui/warcraftcn/tabs";
 import {triggerScrollToast} from "@/components/ui/warcraftcn/toast";
 import {Toaster} from "sonner";
 export default function Page(){return <Tabs defaultValue="one"><TabsList><TabsTrigger value="one">One</TabsTrigger></TabsList><TabsContent value="one"><Button onClick={()=>triggerScrollToast({message:"Ready"})}>Test</Button></TabsContent><Toaster/></Tabs>}`
  );
  await command(app, "node_modules/.bin/next", "build");
  for (const name of names) {
    await install([name]);
  }
} finally {
  server.close();
  rmSync(temp, { recursive: true, force: true });
}
