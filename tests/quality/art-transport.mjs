import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { artURL, localPaint } from "../../registry/art.mjs";

const root = mkdtempSync(join(tmpdir(), "wc-art-"));
const browser = await chromium.launch();
try {
  const urls = {};
  let css = "";
  for (const race of ["orc", "human", "night-elf", "undead"]) {
    const paint = readFileSync(
      `components/ui/warcraftcn/assets/${race}/keep.webp`
    );
    const hash = createHash("sha256").update(paint).digest("hex").slice(0, 10);
    const dir = `/art/v2/${race}`;
    mkdirSync(join(root, dir), { recursive: true });
    const pair = [];
    for (const dpr of [1, 2]) {
      const path = `${dir}/keep-cap-ul@${dpr}x.${hash}.webp`;
      writeFileSync(join(root, path), paint);
      const url = `https://www.warcraftcn.com${path}`;
      urls[race + dpr] = url;
      pair.push(`url("${url}") ${dpr}x`);
    }
    css += `[data-race="${race}"]{--paint:image-set(${pair.join(",")})}`;
  }
  assert.throws(() => localPaint(css.replace("www.", "cdn."), root));
  for (const quote of ["", "'", '"']) {
    const token = (url) => `URL(  ${quote}${url}${quote}  )`;
    assert.equal(
      localPaint(token(urls.human1), root),
      localPaint(`url("${urls.human1}")`, root)
    );
    for (const bad of ["http://x", "HTTPS://x", "//x", "/x", "data:,x"]) {
      assert.throws(() => localPaint(token(bad), root));
    }
  }
  for (const bad of [
    'image-set("//x" 1x)',
    '@import "http://x"',
    "url(var(--path))",
    'url("https://x)',
    String.raw`u\72l(x)`,
  ]) {
    assert.throws(() => localPaint(bad, root));
  }
  for (const local of [false, true]) {
    const source = local ? localPaint(css, root) : css;
    for (const dpr of [1, 2]) {
      const page = await browser.newPage({
        viewport: { width: 1650, height: 962 },
        deviceScaleFactor: dpr,
      });
      const requests = [];
      await page.route("**/*", (route) => {
        const url = route.request().url();
        requests.push(url);
        return artURL.test(url)
          ? route.fulfill({ path: join(root, new URL(url).pathname) })
          : route.abort();
      });
      await page.setContent(
        `<style>${source}div{width:128px;height:128px;background:var(--paint)}</style><div data-race="human"></div>`
      );
      const host = page.locator("div");
      const before = await host.screenshot();
      const response = local ? null : page.waitForResponse(urls[`orc${dpr}`]);
      await host.evaluate((el) => el.setAttribute("data-race", "orc"));
      await response;
      assert(!before.equals(await host.screenshot()));
      assert.deepEqual(
        requests,
        local ? [] : [urls[`human${dpr}`], urls[`orc${dpr}`]]
      );
      await page.close();
    }
  }
} finally {
  await browser.close();
  rmSync(root, { recursive: true, force: true });
}
