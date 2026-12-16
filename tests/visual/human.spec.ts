import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { test as base, expect } from "@playwright/test";

import { railBlends } from "./rail-blends";

const test = base.extend({
  page: async ({ page }, use) => {
    const failures: string[] = [];
    page.on("requestfailed", (request) => {
      if (request.resourceType() === "image") {
        failures.push(request.url());
      }
    });
    page.on("response", (response) => {
      if (
        response.request().resourceType() === "image" &&
        response.status() >= 400
      ) {
        failures.push(`${response.status()} ${response.url()}`);
      }
    });
    await use(page);
    expect(failures).toEqual([]);
  },
});

test("Human pilot art and proportions", async ({ page }) => {
  const images: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") {
      images.push(r.url());
    }
  });
  await page.goto("/preview/human");
  await page.evaluate(() => document.fonts.ready);
  const buttons = page.locator(".wc2-button");
  await expect(buttons.first()).toHaveCSS("width", "116px");
  if ((page.viewportSize()?.width ?? 0) > 900) {
    const label = buttons.last().locator(".wc2-label");
    await label.evaluate((el) => {
      el.textContent = "Requisition lumber for the northern keep";
    });
  }
  const wide = await buttons.last().boundingBox();
  expect(wide?.width).toBeGreaterThan(195);
  for (const button of [buttons.first(), buttons.last()]) {
    await expect(button).toHaveCSS("height", "44px");
    const face = button.locator(".wc2-face");
    // The exported face is 110 × 32 with 44 px ends at native scale.
    await expect(face).toHaveCSS("height", "32px");
    await expect(face).toHaveCSS("border-image-width", "8px 44px");
    await expect(face).toHaveCSS("border-image-repeat", "repeat stretch");
    const frame = await button.evaluate((el) => {
      const css = getComputedStyle(el, "::before");
      return [css.borderImageWidth, css.borderImageRepeat];
    });
    expect(frame).toEqual(["18px", "round stretch"]);
    const rim = button.locator(".wc2-glow");
    await expect(rim).toHaveCSS("border-image-repeat", "round stretch");
  }
  for (const tile of ["stone", "paper"]) {
    const face = page.locator(`[data-material="${tile}"] > .wc2-face`);
    await expect(face).toHaveCSS("border-image-source", "none");
    const fill = new RegExp(`${tile}-fill`);
    await expect(face).toHaveCSS("background-image", fill);
  }
  expect(images.length).toBeGreaterThan(16);
  const art = new URL("/art/v2/human/", page.url());
  expect(images.every((url) => url.startsWith(art.href))).toBe(true);
});

for (const [race, joint, bleed, glowEnd, cap, rail] of [
  ["night-elf", 22, 4, 38, 91, 121],
  ["undead", 20, 2, 36, 37, 110],
] as const) {
  test(`${race} uses its own paint and the shared shade`, async ({
    page,
    deviceScaleFactor,
  }) => {
    const images: string[] = [];
    page.on("response", (r) => {
      if (r.request().resourceType() === "image" && r.ok()) {
        images.push(new URL(r.url()).pathname);
      }
    });
    await page.goto(`/preview/${race}`);
    await page.evaluate(() => document.fonts.ready);
    const buttons = page.locator(".wc2-button");
    await expect(buttons).toHaveCount(12);
    await expect(buttons.first()).toHaveCSS("width", "166px");
    // One explicit faction and one inherited from the page.
    for (const index of [0, 1]) {
      const button = buttons.nth(index);
      const frame = await button.evaluate((el) => {
        const css = getComputedStyle(el, "::before");
        return [css.borderImageWidth, css.borderImageOutset];
      });
      const frameSource = await button.evaluate(
        (el) => getComputedStyle(el, "::before").borderImageSource
      );
      expect(frameSource).toContain(`/art/v2/${race}/key-frame@`);
      expect(frame).toEqual([`${joint}px`, `${bleed}px`]);
      await expect(button.locator(".wc2-glow")).toHaveCSS(
        "border-image-width",
        `18px ${glowEnd}px`
      );
      await expect(button.locator(".wc2-face")).toHaveCSS(
        "border-image-repeat",
        "stretch repeat"
      );
    }
    for (const tile of ["stone", "paper"]) {
      const card = page.locator(`[data-material="${tile}"]`);
      const fill = await card
        .locator(".wc2-face")
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(fill).toContain(`/art/v2/${race}/${tile}-fill@`);
      const corner = card.locator(".wc2-orn > span").last();
      await expect(corner).toHaveCSS("width", `${cap}px`);
      await expect(corner).toHaveCSS(
        "background-image",
        new RegExp(`/art/v2/${race}/keep-caps@`)
      );
      const ornament = await card
        .locator(".wc2-orn")
        .evaluate((el) => getComputedStyle(el, "::before").backgroundSize);
      expect(ornament).toBe("auto");
      const side = card.locator(".wc2-rails > span").last();
      const height = await card.evaluate(
        (el) => el.getBoundingClientRect().height
      );
      const splitBone = race === "undead" && height < 217;
      const splitStone =
        race === "night-elf" &&
        (height < 224 || (height > 296 && height < 315));
      const style = await side.evaluate((el) => {
        const css = getComputedStyle(el);
        return [
          css.backgroundSize,
          css.backgroundRepeat,
          css.getPropertyValue("--span"),
        ];
      });
      const cropped = Number(style[2]);
      expect(style[0].split(" ")[0]).toBe(
        deviceScaleFactor === 2 ? "48px" : "58px"
      );
      const repeat = splitBone || splitStone ? "no-repeat" : "no-repeat round";
      const pitch = splitBone ? 86 : rail;
      expect(style[1]).toBe(cropped ? "repeat-y" : repeat);
      expect(Number.parseFloat(style[0].split(" ")[1])).toBeCloseTo(
        cropped ? (100 * rail) / cropped : pitch,
        2
      );
    }
    if (race === "undead") {
      const badge = page.locator('[data-slot="card-title"] > span');
      await expect(badge).toHaveCSS("width", "42px");
      await expect(badge).toHaveCSS("height", "41px");
      await expect(badge).toHaveCSS("background-size", "auto");
    }
    await page.waitForLoadState("networkidle");
    expect(
      images.every((path) => path.includes(`@${deviceScaleFactor}x.`))
    ).toBe(true);
    expect(
      images.some((path) => path.startsWith("/art/v2/orc/keep-shade@"))
    ).toBe(true);
    expect(images.some((path) => path.includes("/jewels@"))).toBe(
      race !== "undead"
    );
    for (const part of [
      "key-frame",
      "key-face-disabled",
      "key-face-pressed",
      "keep-v",
      "keep-h",
      "keep-caps",
      "plaque",
      "divider",
      "rhythm",
      "orn-left",
      "orn-right",
      "orn-badge",
      "crest-shoulder-left",
      "crest-shoulder-right",
      "paper-fill",
      "stone-fill",
    ]) {
      expect(
        images.some((path) => path.startsWith(`/art/v2/${race}/${part}@`))
      ).toBe(true);
    }
    expect(
      images.every(
        (path) =>
          path.startsWith(`/art/v2/${race}/`) ||
          path.startsWith("/art/v2/orc/keep-shade@")
      )
    ).toBe(true);
  });
}
for (const [race, bleed] of [
  ["human", 0],
  ["night-elf", 4],
  ["undead", 2],
] as const) {
  test(`${race} focus clears both Key and Crest`, async ({ page }) => {
    await page.goto("/preview/human");
    const states = page.locator('section[aria-label="Button states"]');
    await states.evaluate((el, faction) => {
      el.setAttribute("data-wc2-race", faction);
      el.removeAttribute("inert");
    }, race);
    for (const recipe of ["key", "crest"]) {
      await page.keyboard.press("Tab");
      for (const state of [":focus-visible", '[data-feedback="focus"]']) {
        const host = states.locator(`[data-recipe="${recipe}"]${state}`);
        await expect(host).toHaveCSS("outline-style", "solid");
        await expect(host).toHaveCSS(
          "outline-offset",
          recipe === "crest" ? "12px" : `${bleed + 2}px`
        );
        expect(
          await host.evaluate((el) => {
            const box = el.getBoundingClientRect();
            const margin =
              Number.parseFloat(getComputedStyle(el).outlineOffset) - 2;
            const frame = getComputedStyle(el, "::before").borderImageOutset;
            if (Number.parseFloat(frame) > margin) {
              return false;
            }
            for (const child of el.querySelectorAll(".wc2-label,.wc2-orn")) {
              const { left, right, top, bottom } =
                child.getBoundingClientRect();
              if (
                left < box.left - margin ||
                right > box.right + margin ||
                top < box.top - margin ||
                bottom > box.bottom + margin
              ) {
                return false;
              }
            }
            return true;
          })
        ).toBe(true);
      }
    }
    await page.waitForLoadState("networkidle");
  });
}

test("Orc requests retain the original Button and Card paint", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/art/v2/")) {
      requests.push(r.url());
    }
  });
  await page.goto("/preview/orc", { waitUntil: "networkidle" });
  for (const kind of ["button", "card"]) {
    const hosts = page.locator(`.wc2-${kind}`);
    await expect(hosts).toHaveCount(2);
    const part = kind === "button" ? "key" : "keep";
    const original = readFileSync(
      `components/ui/warcraftcn/assets/orc/${part}.webp`,
      "base64"
    );
    for (const host of await hosts.all()) {
      const source = await host.evaluate(
        (el) => getComputedStyle(el, "::before").borderImageSource
      );
      expect(source).toContain(`data:image/webp;base64,${original}`);
    }
  }
  expect(requests).toEqual([]);
});

const order = ["human", "night-elf", "undead"];
for (const races of [order, [...order].reverse()]) {
  test(`Button and Card inherit the nearest provider: ${races.join(" / ")}`, async ({
    page,
  }) => {
    await page.goto("/preview/undead");
    const button = page.locator(".wc2-button:not([data-wc2-race])").first();
    const stone = page.locator('[data-material="stone"] > .wc2-face');
    for (const race of races) {
      await page.locator("main section").evaluateAll((sections, name) => {
        for (const section of sections) {
          const scope = document.createElement("div");
          scope.setAttribute("data-wc2-race", name);
          section.before(scope);
          scope.append(section);
        }
      }, race);
      const source = await button.evaluate(
        (el) => getComputedStyle(el, "::before").borderImageSource
      );
      expect(source).toContain(`/art/v2/${race}/key-frame@`);
      await expect(button.locator(".wc2-mark > span").first()).toHaveCSS(
        "background-image",
        race === "undead" ? "none" : new RegExp(`/art/v2/${race}/jewels@`)
      );
      await expect(stone).toHaveCSS(
        "background-image",
        new RegExp(`/art/v2/${race}/stone-fill@`)
      );
      await page.waitForLoadState("networkidle");
    }
  });
}

// These P09 sheets are negative controls. Every replacement has to pass.
for (const [race, oldCap] of Object.entries({
  human: "d5b9b71a32",
  "night-elf": "261f5db683",
  undead: "8ff3d40ef2",
})) {
  test(`Card joins / ${race}`, async ({ page, deviceScaleFactor }, info) => {
    test.skip(
      !info.project.name.endsWith("x"),
      "Audited in the three-engine planes matrix with uv"
    );
    test.setTimeout(info.project.name === "firefox-2x" ? 360_000 : 240_000);
    await page.setViewportSize({ width: 3200, height: 2760 });
    await page.goto(`/preview/${race}`, { waitUntil: "networkidle" });
    await page.addStyleTag({
      content: `
      html, body { background: transparent !important; }
      body * {visibility:hidden!important}
      #joins, #joins * {visibility:visible!important}
      #joins .wc2-straps,#joins .wc2-orn::before,#joins .wc2-orn::after {display:none!important}
    `,
    });
    const data = await page.evaluate((faction) => {
      const grid = document.createElement("section");
      grid.id = "joins";
      grid.dataset.wc2Race = faction;
      document.body.append(grid);
      const widths = {
        human: [150, 164, 165, 223, 224, 232, 238, 239, 288, 301],
        "night-elf": [194, 224, 229, 230, 287, 288, 295, 301, 302, 280, 288],
        undead: [130, 138, 139, 208, 209, 216, 225, 226, 288, 301, 240, 288],
      };
      const heights = {
        human: [165, 166, 167, 168, 224, 225, 230, 235, 239, 240],
        "night-elf": [166, 167, 168, 192, 223, 296, 297, 305, 314, 315, 306],
        undead: [...Array.from({ length: 10 }, (_, i) => 207 + i), 180, 196],
      };
      const cases: {
        tile: string;
        width: number;
        height: number;
        x: number;
        y: number;
      }[] = [];
      for (const [j, tile] of ["stone", "paper"].entries()) {
        const original = document.querySelector(`[data-material="${tile}"]`);
        if (!original) {
          throw new Error(tile);
        }
        let x = 20;
        for (const width of [320, 360, 480, 640, 960]) {
          for (const [height, offset] of [
            [159, 0],
            [178, 200],
            [206, 420],
            [260, 680],
          ]) {
            cases.push({ tile, x, y: j * 1000 + offset + 20, width, height });
          }
          x += width + 40;
        }
        x = 16;
        const r = faction as keyof typeof widths;
        for (const [i, width] of widths[r].entries()) {
          cases.push({
            tile,
            x,
            y: 2020 + j * 370,
            width,
            height: heights[r][i],
          });
          x += width + 24;
        }
        for (const { width, height, x: left, y } of cases.filter(
          (c) => c.tile === tile
        )) {
          const card = original.cloneNode(true) as HTMLElement;
          for (const el of card.querySelectorAll(
            ":scope > :not([aria-hidden=true])"
          )) {
            el.remove();
          }
          card.style.cssText = `position:absolute;left:${left}px;top:${y}px;width:${width}px;max-width:none;height:${height}px;`;
          grid.append(card);
          if (card.offsetWidth !== width || card.offsetHeight !== height) {
            throw new Error("wrong Card geometry");
          }
        }
      }
      const card = grid.firstElementChild as HTMLElement;
      const cuts = Array.from(
        card.querySelectorAll(".wc2-rails > span"),
        (rail, i) => {
          const cs = getComputedStyle(rail);
          return (i < 2 ? [cs.left, cs.right] : [cs.top, cs.bottom]).map(
            Number.parseFloat
          );
        }
      );
      function measure(el: Element) {
        return Array.from(
          el.querySelectorAll(".wc2-rails > span"),
          (rail, i) => {
            const css = getComputedStyle(rail);
            const horizontal = i < 2;
            const axis = horizontal ? "h" : "v";
            const dim = horizontal ? "width" : "height";
            const length = rail.getBoundingClientRect()[dim];
            const period = Number.parseFloat(
              css.getPropertyValue(`--wc2-keep-${axis}-period`)
            );
            const size = css.backgroundSize.split(" ")[horizontal ? 0 : 1];
            const pitch = Number.parseFloat(size);
            const split = css.backgroundRepeat === "no-repeat";
            const span = Number(css.getPropertyValue("--span"));
            const position = horizontal
              ? css.backgroundPositionX
              : css.backgroundPositionY;
            if (
              span &&
              (Math.abs((pitch * span) / 100 - period) > 0.01 ||
                css.backgroundRepeat !== (horizontal ? "repeat-x" : "repeat-y"))
            ) {
              throw new Error("incorrect stone crop");
            }
            const seams: number[] = [];
            if (split) {
              const other = getComputedStyle(rail, "::after");
              if (
                other.content === "none" ||
                other.backgroundSize !== css.backgroundSize ||
                (horizontal
                  ? other.backgroundPositionX
                  : other.backgroundPositionY) !== "100%"
              ) {
                throw new Error("missing second anchor");
              }
              // Read the rendered offsets, including subpixel starts. The
              // centre insert hides the underlying split but has two joins.
              const insert = getComputedStyle(rail, "::before");
              const offset = horizontal ? "left" : "top";
              function edges(layer: CSSStyleDeclaration) {
                const start = Number.parseFloat(layer[offset]);
                const extent = Number.parseFloat(layer[dim]);
                const radius = layer.maskImage === "none" ? 0 : 10;
                if (radius && !layer.maskImage.includes("20px")) {
                  throw new Error("unexpected rail blend");
                }
                return [start + radius, start + extent - radius];
              }
              if (insert.content === "none") {
                seams.push(edges(other)[0]);
              } else {
                seams.push(...edges(insert));
                if (
                  insert.backgroundSize !== css.backgroundSize ||
                  (!horizontal && insert.backgroundPositionY !== "50%")
                ) {
                  throw new Error("misregistered bone insert");
                }
              }
              if (!horizontal && faction === "undead") {
                // Only the middle 70% of the bone is straight.
                const last = seams.at(-1) ?? 0;
                if (
                  Math.max(seams[0], length - last) > pitch * 0.85 ||
                  last - seams[0] > pitch * 0.7
                ) {
                  throw new Error("exposed bone knob");
                }
              }
            }
            const round = css.backgroundRepeat.includes("round");
            const scale = round
              ? length / (period * Math.max(1, Math.round(length / period)))
              : (pitch / period) * (size.endsWith("%") ? length / 100 : 1);
            if (!(scale >= 0.749_99 && scale <= 1.350_01)) {
              throw new Error(`${axis} rail ${length}px scaled to ${scale}`);
            }
            return [
              span,
              split ? pitch : 0,
              (Number.parseFloat(position) * (period - span)) / 100,
              seams,
            ];
          }
        );
      }
      const cards = Array.from(grid.children, (el, i) => ({
        ...cases[i],
        rails: measure(el),
      }));
      // Check both axes either side of every transition, including subpixel sizes.
      const probe = card.cloneNode(true) as HTMLElement;
      grid.append(probe);
      for (const size of [
        91, 99.5, 101.5, 118, 120, 126, 130, 139, 165, 166, 167, 169, 181, 184,
        193, 194, 196, 200, 208, 210, 217, 223, 224, 226, 230, 239, 240, 274,
        276, 287, 296, 298, 299, 302, 315, 319, 320,
      ]) {
        for (const offset of [-0.25, 0, 0.25]) {
          probe.style.width = `${size + offset}px`;
          probe.style.height = `${Math.max(159, size + offset)}px`;
          measure(probe);
        }
      }
      probe.remove();
      return {
        cards,
        cuts,
        caps: getComputedStyle(card).getPropertyValue("--wc2-keep-caps"),
      };
    }, race);
    expect(data.caps).toContain(`/${race}/keep-caps@`);
    await page.screenshot({ path: info.outputPath("cards.png") });
    const mask = await page.addStyleTag({
      content: `#joins .wc2-face{display:none!important}
        #joins .wc2-card{background:white!important}
        #joins .wc2-rails,#joins .wc2-orn{filter:brightness(0)}
        html {background:white!important}`,
    });
    await page.screenshot({
      path: info.outputPath("mask.png"),
    });
    await mask.evaluate((el) => (el as HTMLElement).remove());
    const strips = await railBlends(page, info, race);
    writeFileSync(
      info.outputPath("joins.json"),
      JSON.stringify({
        race,
        dpr: deviceScaleFactor,
        cuts: data.cuts,
        cards: data.cards,
        strips,
      })
    );
    const audit = spawnSync(
      "scripts/audit-parts",
      ["--joins", info.outputDir],
      { encoding: "utf8" }
    );
    console.log(audit.stdout);
    expect(audit.status, audit.stderr).toBe(data.caps.includes(oldCap) ? 2 : 0);
  });
}
