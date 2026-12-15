import assert from "node:assert/strict";
import {
  checkForcedColors,
  checkReflow320,
  runAxeAudit,
} from "../helpers/a11y.mjs";

async function auditPage(page, axe, url, race) {
  const response = await page.goto(url);
  assert.equal(response?.status(), 200, url);
  assert.match(
    await response.text(),
    new RegExp(`data-wc2-race="${race}"`),
    url
  );
  await page.waitForSelector('main[data-ready="true"]');
  // Include document-level rules such as html-has-lang.
  const audit = await runAxeAudit(page, axe, { includeSelector: "html" });
  assert.deepEqual(
    audit.violations,
    [],
    `${url}: ${JSON.stringify(audit.violations)}`
  );
  assert.ok((await checkReflow320(page)).ok, `Overflow on ${url}`);
  await page.keyboard.press("Tab");
  const link = page.locator("main a:focus-visible");
  const focus = await link.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.outlineColor, css.outlineWidth, css.outlineOffset];
  });
  assert.deepEqual(focus, ["rgb(135, 222, 255)", "2px", "2px"], url);
  assert.ok(
    await page
      .locator("main a")
      .evaluateAll((links) =>
        links.every((el) => el.getBoundingClientRect().height >= 44)
      ),
    url
  );
  assert.ok((await checkForcedColors(page, axe)).ok, url);
  const pending = page.getByText("Art pending", { exact: true }).first();
  if (await pending.isVisible()) {
    await page.emulateMedia({ forcedColors: "active" });
    assert.ok(await pending.isVisible(), url);
    await page.emulateMedia({ forcedColors: "none" });
  }
}

export async function auditRebuild(context, axe, origin) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const race of ["human", "night-elf", "undead", "orc"]) {
    await auditPage(page, axe, `${origin}/rebuild?race=${race}`, race);
  }
  const paths = await page
    .locator("main li a")
    .evaluateAll((links) => links.map((el) => el.getAttribute("href")));
  assert.equal(new Set(paths).size, 36);
  for (const path of paths) {
    assert.ok(
      path.startsWith("/preview/rebuild/") && path.endsWith("?race=orc"),
      path
    );
    await auditPage(page, axe, origin + path, "orc");
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    "Rebuild accessibility passed for four gallery kits and all 36 previews."
  );
}
