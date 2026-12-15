import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { artURL, localGraph } from "./art.mjs";

// A disposable registry leaf exercises the install before any pilot ships.
// Give each race and density distinct bytes and use real painted stock.
export async function paintFixture(temp, origin) {
  const expected = new Map();
  let content = "";
  for (const race of ["human", "orc"]) {
    const dir = `/art/v2/${race}`;
    mkdirSync(join(temp, dir), { recursive: true });
    const pair = [];
    for (const dpr of [1, 2]) {
      const bytes = await sharp(
        `components/ui/warcraftcn/assets/${race}/keep.webp`
      )
        .resize(96 * dpr, 96 * dpr)
        .webp()
        .toBuffer();
      const hash = createHash("sha256")
        .update(bytes)
        .digest("hex")
        .slice(0, 10);
      const path = `${dir}/probe@${dpr}x.${hash}.webp`;
      writeFileSync(join(temp, path), bytes);
      expected.set(race + dpr, origin + path);
      pair.push(`url("https://www.warcraftcn.com${path}") ${dpr}x`);
    }
    content += `[data-probe="${race}"]{width:96px;height:96px;background:center/cover image-set(${pair.join(", ")})}\n`;
  }
  const name = "style-v2-probe";
  const type = "registry:file";
  const path = "components/ui/warcraftcn/styles/v2/probe.css";
  const target = "@ui/warcraftcn/styles/v2/probe.css";
  const entry = { name, type, files: [{ path, target, type, content }] };
  const dir = join(temp, "r");
  writeFileSync(join(dir, `${name}.json`), JSON.stringify(entry));
  localGraph(dir, [name], origin, temp);
  return expected;
}

const address = /http:\/\/127\.0\.0\.1:\d+/;

function ready(child) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Consumer startup timed out")),
      30_000
    );
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
      const url = output.match(address)?.[0];
      if (url && output.includes("Ready")) {
        clearTimeout(timer);
        resolve(url);
      }
    });
    child.once("exit", () => {
      clearTimeout(timer);
      reject(new Error(output));
    });
    child.once("error", reject);
  });
}

export async function checkConsumer(app, origin, expected, local) {
  const renders = [];
  const browser = await chromium.launch();
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"],
    {
      cwd: app,
      stdio: ["ignore", "pipe", "inherit"],
    }
  );
  const done = once(child, "exit");
  try {
    const consumer = await ready(child);
    for (const dpr of [1, 2]) {
      const page = await browser.newPage({
        viewport: { width: 1650, height: 962 },
        deviceScaleFactor: dpr,
        serviceWorkers: "block",
      });
      const requests = [];
      const denied = [];
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin === consumer) {
          return route.continue();
        }
        if (
          !local &&
          url.origin === origin &&
          artURL.test(`https://www.warcraftcn.com${url.pathname}`) &&
          !url.search
        ) {
          requests.push(url.href);
          return route.continue();
        }
        denied.push(url.href);
        return route.abort();
      });
      await page.goto(consumer);
      await page.getByRole("button", { name: "Test" }).waitFor();
      const probe = page.locator("[data-probe]");
      const snapshot = async (race) => {
        const dir = process.env.WC_ART_SCREENSHOTS;
        const mode = local ? "local" : "remote";
        const path = dir && join(dir, `registry-${mode}-${race}-${dpr}x.png`);
        const bytes = await probe.screenshot({ path });
        return createHash("sha256").update(bytes).digest("hex");
      };
      const first = await snapshot("human");
      const response = local
        ? null
        : page.waitForResponse(expected.get(`orc${dpr}`));
      await probe.evaluate((el) => el.setAttribute("data-probe", "orc"));
      if (response) {
        assert((await response).ok());
      }
      const second = await snapshot("orc");
      assert.deepEqual(denied, []);
      assert.deepEqual(
        requests.filter((url) => url.includes("/probe@")),
        local ? [] : [expected.get(`human${dpr}`), expected.get(`orc${dpr}`)]
      );
      assert.notEqual(first, second, "Installed paint did not switch race");
      renders.push(first, second);
      await page.close();
      console.log(`Consumer ${local ? "local" : "remote"} ${dpr}x passed`);
    }
    return renders;
  } finally {
    child.kill();
    await browser.close();
    await done;
  }
}
