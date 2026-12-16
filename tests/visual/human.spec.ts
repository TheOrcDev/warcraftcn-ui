import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { test as base, expect } from "@playwright/test";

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
  ["orc", 24, 6, 38, 59, 168],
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
      const splitBone =
        race === "undead" &&
        (await card.evaluate((el) => el.getBoundingClientRect().height)) < 217;
      const style = await side.evaluate((el) => {
        const css = getComputedStyle(el);
        return [
          css.backgroundSize,
          css.backgroundRepeat,
          css.getPropertyValue("--span"),
        ];
      });
      const cropped = Number(style[2]);
      if (race === "orc") {
        expect(style.slice(0, 2)).toEqual([`auto ${rail}px`, "repeat-y"]);
      } else {
        expect(style[0].split(" ")[0]).toBe(
          deviceScaleFactor === 2 ? "48px" : "58px"
        );
        const repeat = splitBone ? "no-repeat" : "no-repeat round";
        const pitch = splitBone ? 86 : rail;
        expect(style[1]).toBe(cropped ? "repeat-y" : repeat);
        expect(Number.parseFloat(style[0].split(" ")[1])).toBeCloseTo(
          cropped ? (100 * rail) / cropped : pitch,
          2
        );
      }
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
      race === "orc" ? "orn-chain" : "orn-badge",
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
  ["orc", 6],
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

const order = ["human", "orc", "night-elf", "undead"];
for (const races of [order, [...order].reverse()]) {
  test(`Button and Card inherit the nearest provider: ${races.join(" / ")}`, async ({
    page,
  }) => {
    await page.goto("/preview/orc");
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
  orc: "7399bd636d",
})) {
  test(`Card joins / ${race}`, async ({ page, deviceScaleFactor }, info) => {
    test.skip(
      !info.project.name.endsWith("x"),
      "Audited in the three-engine planes matrix with uv"
    );
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 2960, height: 2000 });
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
            const card = original.cloneNode(true) as HTMLElement;
            for (const el of card.querySelectorAll(
              ":scope > :not([aria-hidden=true])"
            )) {
              el.remove();
            }
            card.style.cssText = `position:absolute;left:${x}px;top:${j * 1000 + offset + 20}px;width:${width}px;max-width:none;height:${height}px;`;
            // The legacy Orc minimum is 166px. Force only this negative control.
            if (faction === "orc" && height === 159) {
              card.style.minBlockSize = "159px";
            }
            grid.append(card);
            if (card.offsetWidth !== width || card.offsetHeight !== height) {
              throw new Error("wrong Card geometry");
            }
          }
          x += width + 40;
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
      const spans = Array.from(grid.children)
        .slice(0, 4)
        .map((el) => {
          const rail = el.querySelectorAll(".wc2-rails > span:last-child")[0];
          const css = getComputedStyle(rail);
          const span = Number(css.getPropertyValue("--span"));
          const size = Number.parseFloat(css.backgroundSize.split(" ")[1]);
          const period = Number.parseFloat(
            css.getPropertyValue("--wc2-keep-v-period")
          );
          if (
            span &&
            (Math.abs((size * span) / 100 - period) > 0.01 ||
              css.backgroundRepeat !== "repeat-y")
          ) {
            throw new Error("incorrect side crop");
          }
          return [span, css.backgroundRepeat === "no-repeat" ? size : 0];
        });
      // Exercise both sides of each pitch change, including the gap before two repeats fit.
      const probe = card.cloneNode(true) as HTMLElement;
      grid.append(probe);
      const rail = probe.querySelectorAll(".wc2-rails > span:last-child")[0];
      for (const height of [
        159, 165, 166, 167, 168, 168.25, 169, 192, 193, 216, 217, 223, 224, 225,
        239, 240, 296, 297, 314, 315,
      ]) {
        probe.style.height = `${height}px`;
        const css = getComputedStyle(rail);
        const size = css.backgroundSize.split(" ")[1];
        const length = rail.getBoundingClientRect().height;
        const period = Number.parseFloat(
          css.getPropertyValue("--wc2-keep-v-period")
        );
        let scale = Number.parseFloat(size) / period;
        if (size.endsWith("%")) {
          scale *= length / 100;
        }
        if (css.backgroundRepeat === "no-repeat round") {
          scale = length / (period * Math.max(1, Math.round(length / period)));
        }
        if (!(scale >= 0.749_99 && scale <= 1.350_01)) {
          throw new Error(`${height}px rail scaled to ${scale}`);
        }
      }
      probe.remove();
      return {
        spans,
        cuts,
        caps: getComputedStyle(card).getPropertyValue("--wc2-keep-caps"),
      };
    }, race);
    expect(data.caps).toContain(`/${race}/keep-caps@`);
    await page.screenshot({ path: info.outputPath("cards.png") });
    await page.addStyleTag({
      content: `#joins .wc2-face{display:none!important}
        #joins .wc2-card{background:white!important}
        #joins .wc2-rails,#joins .wc2-orn{filter:brightness(0)}
        html {background:white!important}`,
    });
    await page.screenshot({
      path: info.outputPath("mask.png"),
    });
    writeFileSync(
      info.outputPath("joins.json"),
      JSON.stringify({
        race,
        dpr: deviceScaleFactor,
        cuts: data.cuts,
        spans: data.spans,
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
