import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { basename, dirname, extname, join, relative } from "node:path/posix";
import postcss from "postcss";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import ts from "typescript";
import meta from "../content/docs/components/meta.json" with { type: "json" };
import pkg from "../package.json" with { type: "json" };

import { artURL, localGraph, rewriteUrls } from "./art.mjs";
import shipped from "./shipped-v1.json" with { type: "json" };

const homepage = "https://www.warcraftcn.com";
const deployment =
  process.env.VERCEL_ENV === "preview"
    ? `https://${process.env.VERCEL_URL}`
    : homepage;
const origin =
  process.env.REGISTRY_ORIGIN ??
  (process.argv.includes("--dev")
    ? `http://localhost:${process.env.PORT ?? 3000}`
    : deployment);
assert.equal(new URL(origin).origin, origin);
const root = "components/ui/warcraftcn";

const items = new Map();
const targets = new Set();
const read = (path) => readFileSync(path, "utf8");
const slugs = (dir, suffix) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(suffix))
    .map((file) => file.slice(0, -suffix.length))
    .sort();
const names = slugs("registry/items", ".json");
assert.deepEqual(names, slugs(root, ".tsx"));
assert.deepEqual(
  [...names, "index"].sort(),
  slugs("content/docs/components", ".mdx")
);
assert.deepEqual([...meta.pages].sort(), [...names, "index"].sort());

// These URLs are embedded in consumer CSS shipped by cd3f7a6. Publish
// them independently of which images the current component styles import.
function publishLegacyAssets(publicDir) {
  for (const [path, expected] of Object.entries(shipped.assets)) {
    // Both old .webp paths served identical PNG bytes before consolidation.
    const source = ["dropdown-menu-bg.webp", "textarea-bg.webp"].includes(path)
      ? "textarea-bg.png"
      : path.replace("assets/", "");
    const target = join(publicDir, "warcraftcn", path);
    cpSync(join(root, "assets", source), target);
    assert.equal(
      createHash("sha256").update(readFileSync(target)).digest("hex"),
      expected,
      target
    );
  }
}

const stage = mkdtempSync(join(tmpdir(), "warcraftcn-"));
function item(name, type = "registry:file") {
  assert(!items.has(name), `Duplicate item ${name}`);
  const entry = {
    name,
    type,
    dependencies: [],
    registryDependencies: [],
    files: [],
  };
  items.set(name, entry);
  return entry;
}
function stageFile(entry, file, text, type = "registry:file") {
  const path = join(root, file);
  assert(path.startsWith(`${root}/`) && !targets.has(path), path);
  targets.add(path);
  mkdirSync(dirname(join(stage, path)), { recursive: true });
  writeFileSync(join(stage, path), text);
  entry.files.push({ path, type, target: `@ui/warcraftcn/${file}` });
}
function depend(entry, name) {
  const url = `${origin}/r/${name}.json`;
  if (!entry.registryDependencies.includes(url)) {
    entry.registryDependencies.push(url);
  }
}
function external(entry, id) {
  const name = id
    .split("/")
    .slice(0, id.startsWith("@") ? 2 : 1)
    .join("/");
  assert(Object.hasOwn(pkg.dependencies, name), `Unknown package ${id}`);
  if (!entry.dependencies.includes(name)) {
    entry.dependencies.push(name);
  }
}
const mime = {
  ".cur": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};

function asset(entry, path, imports) {
  assert(path.startsWith("assets/"), path);
  const bytes = readFileSync(join(root, path));
  const name = `asset-v1-${createHash("sha256").update(bytes).digest("hex").slice(0, 20)}`;
  const file = `assets/${name}.css`;
  const variable = `--wc-${name}`;
  if (!items.has(name)) {
    const type = mime[extname(path)];
    assert(type, path);
    const data = bytes.toString("base64");
    stageFile(
      item(name),
      file,
      `:root { ${variable}: url("data:${type};base64,${data}"); }\n`
    );
  }
  depend(entry, name);
  imports.add(file);
  return `var(${variable})`;
}

const cssImport = /^(?:url\()?["']([^"']+)["']/;
const styles = new Map();
function stylesheet(parent, path) {
  assert(path.startsWith("styles/") && path.endsWith(".css"), path);
  if (styles.has(path)) {
    depend(parent, styles.get(path));
    return;
  }
  const name = `style-${path.slice(7, -4).replaceAll("/", "-")}`;
  styles.set(path, name);
  depend(parent, name);
  const entry = item(name);
  const css = postcss.parse(read(join(root, path)));
  css.walkAtRules("import", (rule) => {
    const id = rule.params.match(cssImport)?.[1];
    assert(id, rule.params);
    if (id.startsWith(".")) {
      stylesheet(entry, join(dirname(path), id));
    } else {
      external(entry, id);
    }
  });
  const imports = new Set();
  css.walkDecls((decl) => {
    decl.value = rewriteUrls(decl.value, (url, id) =>
      id.startsWith("data:") ||
      (path.startsWith("styles/v2/") && artURL.test(id))
        ? url
        : asset(entry, join(dirname(path), id), imports)
    );
  });
  for (const file of imports) {
    css.prepend(`@import "${relative(dirname(path), file)}";`);
  }
  stageFile(entry, path, css.toString());
}

function component(name) {
  const entry = item(name, "registry:ui");
  const { title, description } = JSON.parse(
    read(`registry/items/${name}.json`)
  );
  Object.assign(entry, { title, description });
  const file = `${name}.tsx`;
  let code = read(join(root, file)).replaceAll(`@/${root}/`, "./");
  if (name === "toast" && !code.startsWith('"use client"')) {
    code = `"use client";\n${code}`;
  }
  for (const { fileName: id } of ts.preProcessFile(code, true, true)
    .importedFiles) {
    if (["react", "react-dom", "@/lib/utils"].includes(id)) {
      continue;
    }
    if (!id.startsWith(".")) {
      external(entry, id);
    } else if (id.endsWith(".css")) {
      stylesheet(entry, join(id));
    } else if (id === "./assets/spinner-path" || id === "./button-touch") {
      stageFile(entry, join(`${id}.ts`), read(join(root, `${id}.ts`)));
    } else {
      depend(entry, join(id));
    }
  }
  stageFile(entry, file, code, "registry:ui");
}
const visited = new Set();
function visit(entry, stack = []) {
  assert(entry, `Unresolved registry dependency: ${stack.join(" -> ")}`);
  assert(!stack.includes(entry.name), `Registry cycle: ${stack}`);
  if (visited.has(entry)) {
    return;
  }
  for (const url of entry.registryDependencies) {
    visit(items.get(basename(url, ".json")), [...stack, entry.name]);
  }
  visited.add(entry);
}

try {
  for (const name of names) {
    component(name);
  }
  for (const entry of items.values()) {
    entry.dependencies.sort();
    entry.registryDependencies.sort();
    visit(entry);
  }
  const registry = {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: "warcraftcn",
    homepage,
    items: [...items.values()],
  };
  registrySchema.parse(registry);
  writeFileSync(join(stage, "registry.json"), JSON.stringify(registry));
  execFileSync(resolve("node_modules/.bin/shadcn"), ["build"], {
    cwd: stage,
    stdio: "inherit",
  });
  const out = join(stage, "public/r");
  localGraph(out, items.keys(), origin);
  for (const name of items.keys()) {
    for (const dir of [out, join(out, "local")]) {
      registryItemSchema.parse(JSON.parse(read(join(dir, `${name}.json`))));
    }
  }
  registry.items = names.map((name) => items.get(name));
  const index = `${JSON.stringify(registry, null, 2)}\n`;
  writeFileSync(join(out, "registry.json"), index);
  if (origin === homepage) {
    writeFileSync(
      "registry.json",
      execFileSync(
        resolve("node_modules/.bin/biome"),
        ["format", "--stdin-file-path=registry.json"],
        { input: index }
      )
    );
  }
  const publicDir = process.env.REGISTRY_OUTPUT ?? "public";
  publishLegacyAssets(publicDir);
  const output = join(publicDir, "r");
  for (const prefix of ["", "local"]) {
    const dir = join(output, prefix);
    mkdirSync(dir, { recursive: true });
    const current = new Set(readdirSync(join(out, prefix)));
    for (const file of readdirSync(dir)) {
      if (file.endsWith(".json") && !current.has(file)) {
        rmSync(join(dir, file));
      }
    }
  }
  cpSync(out, output, { recursive: true });
  for (const name of shipped.components) {
    assert(names.includes(name), `Missing shipped component: ${name}`);
    assert.equal(JSON.parse(read(join(output, `${name}.json`))).name, name);
  }
} finally {
  rmSync(stage, { recursive: true, force: true });
}
