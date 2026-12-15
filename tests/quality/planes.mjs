import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, firefox, webkit } from "playwright-core";
import sharp from "sharp";

const css = ["core", "recipes", "planes"]
  .map((name) =>
    readFileSync(`components/ui/warcraftcn/styles/${name}.css`, "utf8").replace(
      /^@import.*$/gm,
      ""
    )
  )
  .join("\n");
const paint = "components/ui/warcraftcn/assets/orc/keep.webp";
const images = new Map();
for (const dpr of [1, 2]) {
  const size = 80 * dpr;
  const band = 20 * dpr;
  // A real corner crop repeated across the band, with a precise transparent hole.
  const tile = await sharp(paint)
    .extract({ left: 0, top: 0, width: 48, height: 48 })
    .resize(band, band)
    .removeAlpha()
    .png()
    .toBuffer();
  const hole = await sharp({
    create: {
      width: 2 * band,
      height: 2 * band,
      channels: 3,
      background: "white",
    },
  })
    .png()
    .toBuffer();
  images.set(
    `frame${dpr}`,
    await sharp({
      create: { width: size, height: size, channels: 4, background: "black" },
    })
      .composite([
        { input: tile, tile: true },
        { input: hole, blend: "dest-out" },
      ])
      .webp({ lossless: true })
      .toBuffer()
  );
}
async function check(engine, dpr) {
  const executablePath = engine === webkit ? process.env.WEBKIT_BIN : undefined;
  const browser = await engine.launch({ executablePath });
  try {
    const page = await browser.newPage({
      viewport: { width: 1650, height: 962 },
      deviceScaleFactor: dpr,
    });
    const requests = [];
    await page.route("https://paint.test/**", async (route) => {
      const id = new URL(route.request().url()).pathname.slice(1);
      requests.push(id);
      await route.fulfill({ body: images.get(id), contentType: "image/webp" });
    });
    await page.setContent(`<style>${css}
      .wc2-frame {box-sizing:border-box;width:349px;height:171px;--wc2-fallback:#f0f;--wc2-hover:0s;--wc2-keep-frame:url("https://paint.test/frame1")} @media(min-resolution:1.5dppx){.wc2-frame{--wc2-keep-frame:url("https://paint.test/frame2")}}
      </style><div class="wc2-frame" data-art="v2" data-recipe="keep" data-class="surface"><span class="wc2-face" aria-hidden="true"></span><span class="wc2-rhythm" aria-hidden="true"></span></div>
      <button class="wc2-frame" data-art="v2" data-class="control" data-recipe="key" data-rule="action"><span class="wc2-glow" aria-hidden="true"></span><span class="wc2-label">Train</span></button>`);
    const host = page.locator("div");
    if (process.env.PROBE_IMAGE_SET) {
      await host.evaluate((el) =>
        el.style.setProperty(
          "--wc2-keep-frame",
          'image-set(url("https://paint.test/frame1") 1x,url("https://paint.test/frame2") 2x)'
        )
      );
    }
    const screenshot = await host.screenshot();
    const { data, info } = await sharp(screenshot)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.deepEqual(requests, [`frame${dpr}`]);
    assert.equal(info.width, 349 * dpr);
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * 3;
        const inside =
          Math.min(x, y, info.width - 1 - x, info.height - 1 - y) >= 20 * dpr;
        assert.equal(
          data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255,
          inside,
          `${engine.name()} ${dpr}x gap at ${x},${y}`
        );
      }
    }
    // A flat slice of the same paint should cover exactly two full widths.
    for (const width of [17, 48, 51, 52, 59]) {
      await host.evaluate((el, w) => {
        el.style.width = `${w + 96}px`;
        el.style.setProperty("--wc2-keep-frame", "none");
        el.style.setProperty("--wc2-rhythm", "var(--test-img)");
        el.style.setProperty(
          "--test-img",
          'image-set(url("https://paint.test/frame1") 1x,url("https://paint.test/frame2") 2x)'
        );
      }, width);
      const line = await sharp(await host.screenshot())
        .extract({
          left: 48 * dpr,
          top: 2 * dpr,
          width: width * dpr,
          height: 1,
        })
        .removeAlpha()
        .raw()
        .toBuffer();
      assert.equal(
        line.filter((v, i) => i % 3 === 0 && (v < 220 || line[i + 1] > 40))
          .length,
        width < 52 ? 0 : 48 * dpr,
        `${engine.name()} width ${width}`
      );
    }
    const button = page.locator("button");
    for (const [state, opacity] of [
      ["rest", "0.35"],
      ["hover", "0.7"],
      ["press", "0.55"],
      ["selected", "1"],
      ["disabled", "0"],
    ]) {
      await button.evaluate(
        (el, value) => el.setAttribute("data-feedback", value),
        state
      );
      assert.equal(
        await button
          .locator(".wc2-glow")
          .evaluate((el) => getComputedStyle(el).opacity),
        opacity
      );
    }
    console.log(engine.name(), dpr, "passed");
  } finally {
    await browser.close();
  }
}
for (const engine of [chromium, firefox, webkit]) {
  for (const dpr of [1, 2]) {
    await check(engine, dpr);
  }
}
