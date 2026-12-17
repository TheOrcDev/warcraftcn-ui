import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { artURL } from "../../registry/art.mjs";

const embeddedArt = /data:image\/webp/;
const undeadStone = /undead\/stone-fill@1x/;
const pendingBadge = /Art pending/;

test.beforeEach(async ({ page, baseURL }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (artURL.test(url.href)) {
      return route.fulfill({ path: `public${url.pathname}` });
    }
    return url.origin === baseURL ? route.continue() : route.abort();
  });
});

for (const path of ["/preview/card", "/preview/rebuild/card"]) {
  test(`card rail and tile inset on ${path}`, async ({ page }) => {
    await page.goto(path);
    const card = page.locator(".wc2-card").first();
    await expect(card).toHaveCSS("border-width", "12px");
    const rect = (el: Element) => el.getBoundingClientRect().toJSON();
    const box = await card.evaluate(rect);
    const tile = await card.locator(".wc2-face").evaluate(rect);
    expect([tile.x - box.x, tile.y - box.y]).toEqual([6, 6]);
  });
}

test("card keeps intrinsic sections and native controls", async ({ page }) => {
  await page.goto("/docs/components/card");
  await page.evaluate(() => document.fonts.ready);
  for (const tile of ["stone", "paper"]) {
    const card = page.locator(
      `article .wc2-card:not([data-art])[data-tile="${tile}"]`
    );
    await expect(card).toHaveAttribute("data-recipe", "keep");
    await expect(card).toHaveAttribute("data-rule", "surface");
    const control = card.getByRole("checkbox", { name: "Track quest" });
    await control.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS("outline-width", "2px");
    await expect(control).toHaveCSS("outline-offset", "2px");
    const frame = card.locator("label");
    await frame.evaluate((label) => {
      label.classList.add("wc2", "wc2-frame");
      label.dataset.recipe = "well";
    });
    await expect(frame).toHaveCSS("outline-width", "2px");
    const focus = tile === "paper" ? "rgb(0, 89, 131)" : "rgb(135, 222, 255)";
    await expect(frame).toHaveCSS("outline-color", focus);
    await page.keyboard.press("Space");
    await expect(control).toBeChecked();
    await control.evaluate((input: HTMLInputElement) => {
      input.disabled = true;
    });
    await card.locator("label").click({ force: true });
    await expect(control).toBeChecked();

    const height = () => card.evaluate((el) => el.clientHeight);
    const before = await height();
    const body = card.locator('[data-slot="card-content"]');
    const fits = await body.evaluate((el) => {
      el.textContent = "Northwatch".repeat(60);
      return el.scrollWidth === el.clientWidth;
    });
    expect(fits).toBe(true);
    expect(await height()).toBeGreaterThan(before);
  }
});

test("card race inheritance and forced colors", async ({ page }) => {
  await page.goto("/docs/components/card");
  const card = page.locator("article .wc2-card:not([data-art])").first();
  const face = card.locator(".wc2-face");
  for (const [race, color] of [
    ["human", "rgb(18, 23, 33)"],
    ["orc", "rgb(24, 18, 14)"],
    ["night-elf", "rgb(15, 23, 22)"],
    ["elf", "rgb(15, 23, 22)"],
    ["undead", "rgb(13, 15, 20)"],
  ]) {
    await page.locator("article").evaluate((root, kit) => {
      root.dataset.wc2Race = kit;
    }, race);
    await expect(face).toHaveCSS("background-color", color);
  }
  await card.evaluate((root) => {
    root.dataset.wc2Race = "human";
  });
  await expect(face).toHaveCSS("background-color", "rgb(18, 23, 33)");
  await expect(face).toHaveCSS("transition-duration", "0s");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(face).toBeHidden();
  await expect(card).toHaveCSS("border-style", "solid");
});

test("card contrast across every decoded tile pixel", async ({ page }) => {
  await page.goto("/preview/rebuild/card");
  await page.waitForSelector("main[data-ready=true]");
  for (const race of ["human", "orc", "night-elf", "undead"]) {
    await page.locator("main").evaluate((root, kit) => {
      root.dataset.wc2Race = kit;
    }, race);
    for (const tile of ["stone", "paper"]) {
      const card = page.locator(`.wc2-card[data-tile="${tile}"]`);
      const scheme = tile === "paper" ? "light" : "dark";
      await expect(card).toHaveCSS("color-scheme", scheme);
      const control = card.getByRole("checkbox");
      await control.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(control).toHaveCSS("outline-width", "2px");
      const contrast = await card.evaluate(async (root) => {
        const style = (selector: string, pseudo?: string) =>
          getComputedStyle(root.querySelector(selector) as Element, pseudo);
        const image = new Image();
        image.src = style(".wc2-face").backgroundImage.slice(5, -2);
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Missing canvas context");
        }
        ctx.drawImage(image, 0, 0);
        ctx.fillStyle = style(".wc2-face", "::before").backgroundColor;
        ctx.fillRect(0, 0, image.width, image.height);
        const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
        const linear = Array.from({ length: 256 }, (_, i) => {
          const v = i / 255;
          return v <= 0.040_45 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        const luminance = (r: number, g: number, b: number) =>
          0.05 + 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
        const minimum = (color: string) => {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
          const fg = luminance(r, g, b);
          let ratio = 21;
          for (let i = 0; i < pixels.length; i += 4) {
            const bg = luminance(pixels[i], pixels[i + 1], pixels[i + 2]);
            ratio = Math.min(ratio, Math.max(fg / bg, bg / fg));
          }
          return ratio;
        };
        return {
          body: minimum(getComputedStyle(root).color),
          title: minimum(style("h2").color),
          focus: minimum(style("input").outlineColor),
        };
      });
      const label = `${race} ${tile}`;
      expect(contrast.body, label).toBeGreaterThanOrEqual(4.5);
      expect(contrast.title, label).toBeGreaterThanOrEqual(3);
      expect(contrast.focus, label).toBeGreaterThanOrEqual(3);
    }
  }
});

test("painted kits on the home page and in the docs", async ({ page }) => {
  const missing: string[] = [];
  const loaded: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/art/v2/")) {
      (response.ok() ? loaded : missing).push(response.url());
    }
  });
  await page.goto("/");
  await expect(page.locator('.wc2-card[data-art="v2"]')).toBeVisible();
  await expect(
    page
      .getByRole("link", { name: "Get Started", exact: true })
      .filter({ visible: true })
      .last()
  ).toHaveAttribute("href", "/docs");
  for (const slug of ["button", "card"]) {
    await page.goto(`/docs/components/${slug}`);
    const preload = page.locator('link[rel="preload"][href*="stone-fill@"]');
    if (slug === "card") {
      // The last kit selected on the Button page survives navigation.
      await expect(preload).toHaveAttribute("href", undeadStone);
    } else {
      await expect(preload).toHaveCount(0);
    }
    const host = page.locator(`article .wc2-${slug}[data-art="v2"]`).first();
    const part = slug === "card" ? "keep-caps" : "key-frame";
    const race = page.getByRole("combobox", { name: "Race" });
    await race.selectOption("orc");
    await expect(host).toHaveCSS("border-image-source", embeddedArt, {
      pseudo: "before",
    });
    await page.reload();
    await expect(race).toHaveValue("orc");
    await expect(preload).toHaveCount(0);
    await expect(host).toHaveCSS("border-image-source", embeddedArt, {
      pseudo: "before",
    });
    for (const kit of ["human", "night-elf", "undead"]) {
      await page.getByRole("combobox", { name: "Race" }).selectOption(kit);
      const path = `/art/v2/${kit}/${part}@`;
      await expect(host).toHaveCSS(`--wc2-${part}`, new RegExp(path));
      await expect
        .poll(() => loaded.some((url) => url.includes(path)), { message: path })
        .toBe(true);
    }
    for (const button of await page.locator("article .wc2-button").all()) {
      await expect(button).not.toHaveCSS("content", pendingBadge, {
        pseudo: "after",
      });
    }
  }
  expect(
    loaded.filter(
      (url) => url.includes("/orc/") && !url.includes("/keep-shade@")
    )
  ).toEqual([]);
  expect(missing).toEqual([]);
});

test("site navigation links to public docs on mobile", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 768);
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Site navigation" });
  await expect(menu.getByRole("link")).toHaveCount(21);
  await menu.getByRole("link", { name: "Components" }).click();
  await expect(page).toHaveURL("/docs/components");
});

test("wide snippets scroll inside the docs column", async ({ page }) => {
  await page.goto("/docs/components/button");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 768, 820, 900, 1024, 1180, 1440]) {
    await page.setViewportSize({ width, height: 962 });
    const header = page.locator("header.site-bar");
    await expect(header.getByRole("link", { name: "GitHub" })).toBeVisible();
    await expect(
      width < 1024
        ? header.getByRole("button", { name: "Open navigation" })
        : header.getByRole("link", { name: "Docs", exact: true })
    ).toBeVisible();
    await expect(header).toHaveCSS("height", "56px");
    const result = await page.evaluate(() => {
      const main = document.querySelector("main");
      const blocks = [
        ...document.querySelectorAll<HTMLElement>(
          "article .fd-scroll-container:has(pre)"
        ),
      ].filter((el) => el.scrollWidth > el.clientWidth + 1);
      const scroll = blocks.every((el) => {
        el.scrollLeft = el.scrollWidth;
        const moved = el.scrollLeft > 0;
        el.scrollLeft = 0;
        return (
          moved && ["auto", "scroll"].includes(getComputedStyle(el).overflowX)
        );
      });
      return {
        right: main?.getBoundingClientRect().right,
        scroll,
        count: blocks.length,
      };
    });
    expect(result.right).toBeLessThanOrEqual(width + 1);
    expect(result.scroll).toBe(true);
    if (width === 1024) {
      expect(result.count).toBeGreaterThan(0);
    }
  }
});

test.describe("home stone preload", () => {
  test.use({ deviceScaleFactor: 2 });

  test("the immutable preload URL matches the script bytes", async ({
    page,
  }) => {
    await page.goto("/");
    const script = page.locator('script[src^="/preload-stone."]');
    const src = await script.getAttribute("src");
    const response = await page.request.get(src ?? "");
    expect(response.ok()).toBe(true);
    const hash = createHash("sha256")
      .update(await response.body())
      .digest("hex");
    expect(src).toBe(`/preload-stone.${hash.slice(0, 12)}.js`);
  });

  test("starts the saved kit's tile before CSS finishes", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("wc-race", "undead"));
    const css = Promise.withResolvers<void>();
    await page.route("**/*.css*", async (route) => {
      await css.promise;
      await route.fallback();
    });
    try {
      await Promise.all([
        page.waitForRequest("**/undead/stone-fill@2x.*", { timeout: 5000 }),
        page.goto("/", { waitUntil: "commit" }),
      ]);
    } finally {
      css.resolve();
    }
    await page.waitForLoadState("load");
  });

  for (const race of ["human", "night-elf", "undead", "orc"]) {
    test(`preloads only the active 2x tile for ${race}`, async ({ page }) => {
      if (race !== "human") {
        await page.addInitScript(
          (kit) => localStorage.setItem("wc-race", kit),
          race
        );
      }
      const tiles: string[] = [];
      page.on("request", (req) => {
        if (req.url().includes("/stone-fill@")) {
          tiles.push(req.url());
        }
      });
      await page.goto("/");
      const preloads = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLLinkElement>(
            'link[rel="preload"][as="image"][href*="stone-fill@"]'
          ),
          (link) => link.href
        )
      );
      expect(preloads).toHaveLength(race === "orc" ? 0 : 1);
      if (race !== "orc") {
        expect(preloads[0]).toContain(`/art/v2/${race}/stone-fill@2x.`);
        await expect(
          page.locator('link[rel="preload"][href*="stone-fill@"]')
        ).toHaveAttribute("fetchpriority", "high");
      }
      expect(tiles).toEqual(preloads);
    });
  }
});
