import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import catalog from "../../content/docs/components/meta.json";

const leakedProps = /\b(?:title|href|description|classname):/i;
const heading = /^# /;

test("the public catalog, search and Markdown identify the same components", async ({
  request,
}, details) => {
  test.skip(details.project.name !== "360-light");
  execFileSync(process.execPath, ["scripts/docs-catalog.mjs", "--check"]);
  const text = async (path: string) => {
    const response = await request.get(path);
    expect(response.ok(), path).toBe(true);
    return response.text();
  };
  const map = await text("/sitemap.xml");
  const list = await text("/llms.txt");
  const full = await text("/llms-full.txt");
  expect(map).not.toContain("/preview");
  expect(map).not.toContain("/rebuild");
  expect(map).toContain("/contributors");
  expect((await request.get("/docs/no-such-page")).status()).toBe(404);
  for (const slug of catalog.pages) {
    const path =
      slug === "index" ? "/docs/components" : `/docs/components/${slug}`;
    expect(map).toContain(`${path}</loc>`);
    expect(list).toContain(`](${path})`);
    const md = await text(`${path}.mdx`);
    expect(md).toMatch(heading);
    expect(full).toContain(md.trim());
    const og = await request.get(`/og${path}/image.png`);
    expect(og.headers()["content-type"]).toContain("image/png");
    const query = encodeURIComponent(md.split("\n")[0].slice(2));
    const hits = JSON.parse(await text(`/api/search?query=${query}`)) as {
      url: string;
      content: string;
    }[];
    expect(hits.map((hit) => hit.url)).toContain(path);
    for (const hit of hits.filter((h) =>
      h.url.startsWith("/docs/components#")
    )) {
      expect(hit.content).not.toMatch(leakedProps);
    }
  }
});

test("syntax tokens have AA contrast", async ({ page }) => {
  await page.goto("/docs/components/button");
  const ratios = await page
    .locator("article figure.shiki")
    .evaluateAll((blocks) => {
      function luminance(color: string) {
        const [r, g, b] = Array.from(color.matchAll(/\d+/g), ([v]) => {
          const c = Number(v) / 255;
          return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
      }
      return blocks.flatMap((block) => {
        const bg = luminance(getComputedStyle(block).backgroundColor);
        return Array.from(block.querySelectorAll("pre span[style]"), (span) => {
          const fg = luminance(getComputedStyle(span).color);
          return Math.max(fg / bg, bg / fg);
        });
      });
    });
  expect(ratios.length).toBeGreaterThan(0);
  expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
});
