import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium, firefox, webkit } from "playwright-core";
import sharp from "sharp";

const css = ["core", "recipes", "planes", "button"]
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
  // Keep paint with a precise transparent aperture for counting lost pixels.
  const pixels = await sharp(paint)
    .extract({ left: 0, top: 0, width: 160, height: 160 })
    .resize(size, size)
    .removeAlpha()
    .ensureAlpha()
    .raw()
    .toBuffer();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      pixels[(y * size + x) * 4 + 3] =
        Math.min(x, y, size - 1 - x, size - 1 - y) < band ? 255 : 0;
    }
  }
  const raw = { width: size, height: size, channels: 4 };
  images.set(
    `frame${dpr}`,
    await sharp(pixels, { raw }).webp({ lossless: true }).toBuffer()
  );
}
// Exercise the actual manifest settings before the Orc kit is public.
const plank = execFileSync(
  "python3",
  [
    "-c",
    "from scripts.assets.delivery import face_settings; print(face_settings('stretch'))",
  ],
  { encoding: "utf8" }
);

async function checkPlank(page, dpr) {
  const tile = await sharp("components/ui/warcraftcn/assets/orc/stone.webp")
    .resize(220 * dpr, 32 * dpr, { fit: "fill" })
    .removeAlpha()
    .png()
    .toBuffer();
  const button = (
    text
  ) => `<button class="wc2-frame wc2-button" data-art="v2" data-tile="enamel" data-recipe="key" data-class="control">
    <span class="wc2-face"></span><span class="wc2-label">${text}</span></button>`;
  await page.setContent(`<style>${css}
    button{box-sizing:border-box;--wc2-key-face-rest:url(data:image/png;base64,${tile.toString("base64")})}
    .plank{${plank}}
    .plank button::before{border-image-outset:6px}
    section{display:flex;flex-wrap:nowrap;gap:16px;width:380px}
    article{width:200px} article button{width:100%}
    </style>
    <main>${button("Forge")}<section>${button("Forge").repeat(3)}</section>
    <article>${button("Requisition lumber for the northern keep")}</article></main>`);
  const first = page.locator("main > button");
  const row = page.locator("section");
  for (const mode of ["human", "plank"]) {
    await page.locator("main").evaluate((el, name) => {
      el.className = name;
    }, mode);
    assert.equal(
      (await first.boundingBox()).width,
      mode === "human" ? 116 : 166
    );
    // Demo spacing, minimum spike clearance, then a constrained consumer row.
    for (const gap of [16, 12, 8]) {
      await row.evaluate((el, px) => {
        el.style.gap = `${px}px`;
      }, gap);
      assert.equal(await row.evaluate((el) => el.scrollWidth), 380);
      const widths = await row
        .locator("button")
        .evaluateAll((items) => items.map((b) => b.offsetWidth));
      const width = mode === "human" ? 116 : Math.round((380 - 2 * gap) / 3);
      assert.deepEqual(widths, [width, width, width]);
    }
  }
  // Inspect the paint behind a wrapped label, including the native-width crop.
  await page.addStyleTag({ content: "article .wc2-label {visibility:hidden}" });
  for (const width of [200, 116]) {
    await page.locator("article").evaluate((el, w) => {
      el.style.width = `${w}px`;
    }, width);
    const face = page.locator("article .wc2-face");
    const box = await face.boundingBox();
    assert.ok(box.height >= 50);
    assert.equal(
      box.height,
      (await page.locator("article button").boundingBox()).height - 12
    );
    const { data, info } = await sharp(await face.screenshot())
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const stride = info.width * info.channels;
    const line = (y) => data.subarray(y * stride, (y + 1) * stride);
    assert.notDeepEqual(line(3 * dpr), line(12 * dpr));
    assert.deepEqual(line(3 * dpr), line(35 * dpr));
  }
}

async function check(engine, dpr) {
  const executablePath = engine === webkit ? process.env.WEBKIT_BIN : undefined;
  const browser = await engine.launch({ executablePath });
  try {
    const page = await browser.newPage({
      viewport: { width: 1650, height: 962 },
      deviceScaleFactor: dpr,
      reducedMotion: "reduce",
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
      <button class="wc2-frame" data-art="v2" data-class="control" data-recipe="key" data-rule="action"><span class="wc2-face" aria-hidden="true"></span><span class="wc2-glow" aria-hidden="true"></span><span class="wc2-label">Train</span></button>`);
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
    for (const edge of ["left", "right"]) {
      await host.evaluate((el, side) => {
        el.style.height = "160px";
        el.style.setProperty("--wc2-rhythm-offset", "2px");
        el.style.setProperty("--wc2-rhythm-gap", "16px");
        el.querySelector(".wc2-rhythm").dataset.edge = side;
      }, edge);
      const vertical = await sharp(await host.screenshot())
        .extract({
          left: (edge === "left" ? 1 : 154) * dpr,
          top: 48 * dpr,
          width: 1,
          height: 64 * dpr,
        })
        .removeAlpha()
        .raw()
        .toBuffer();
      assert.equal(
        vertical.filter(
          (v, i) => i % 3 === 0 && (v < 220 || vertical[i + 1] > 40)
        ).length,
        48 * dpr
      );
    }
    const button = page.locator("button");
    const repeat = (el) => getComputedStyle(el, "::before").borderImageRepeat;
    assert.equal(await button.evaluate(repeat), "round stretch");
    assert.ok(["round", "round round"].includes(await host.evaluate(repeat)));
    for (const [state, opacity, belly] of [
      ["rest", "0.35", "0"],
      ["hover", "0.7", "0.12"],
      ["press", "0.55", "0"],
      ["selected", "1", "0.28"],
      ["disabled", "0", "0"],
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
      assert.equal(
        await button
          .locator(".wc2-face")
          .evaluate((el) => getComputedStyle(el, "::after").opacity),
        belly
      );
    }
    await checkPlank(page, dpr);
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
