import { existsSync } from "node:fs";
import { createRequire } from "node:module";

export const WCAG_22_AA_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];

const SYSTEM_CHROMIUM_CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
];

export function loadA11yRuntime() {
  const require = createRequire(import.meta.url);

  let playwright = null;
  for (const candidate of ["playwright", "playwright-core"]) {
    try {
      playwright = require(candidate);
      break;
    } catch {
      // Try next candidate.
    }
  }
  if (!playwright) {
    throw new Error(
      'Missing Playwright runtime. Install "playwright" or "playwright-core" (or expose it via NODE_PATH).'
    );
  }

  let axe = null;
  try {
    axe = require("axe-core");
  } catch {
    throw new Error(
      'Missing "axe-core". Install "axe-core" as a devDependency (or expose it via NODE_PATH).'
    );
  }

  return { playwright, axe };
}

export function resolveChromiumExecutable(playwright) {
  const envPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  try {
    const bundled = playwright.chromium.executablePath();
    if (bundled && existsSync(bundled)) {
      return bundled;
    }
  } catch {
    // Fall back to system Chromium when Playwright's pinned revision is absent.
  }

  for (const candidate of SYSTEM_CHROMIUM_CANDIDATES) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

export async function launchAuditBrowser(playwright) {
  const executablePath = resolveChromiumExecutable(playwright);
  return await playwright.chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
}

export async function runAxeAudit(
  page,
  axe,
  { includeSelector = "main", tags = WCAG_22_AA_TAGS } = {}
) {
  await page.addScriptTag({ content: axe.source });

  const raw = await page.evaluate(
    async ({ selector, runTags }) => {
      const target = document.querySelector(selector) ?? document.body;
      const results = await window.axe.run(target, {
        runOnly: {
          type: "tag",
          values: runTags,
        },
      });
      return {
        violations: results.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact ?? "unknown",
          help: violation.help,
          tags: violation.tags,
          nodeCount: violation.nodes.length,
          targets: violation.nodes
            .slice(0, 5)
            .map((node) => node.target.join(" ")),
        })),
        passCount: results.passes.length,
        incompleteCount: results.incomplete.length,
      };
    },
    { selector: includeSelector, runTags: tags }
  );

  raw.violations.sort((a, b) => a.id.localeCompare(b.id));
  return raw;
}

export async function checkReflow320(page) {
  const original = page.viewportSize() ?? { width: 1280, height: 800 };
  await page.setViewportSize({ width: 320, height: 720 });
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  await page.setViewportSize(original);
  return {
    ok: metrics.scrollWidth <= metrics.clientWidth,
    ...metrics,
  };
}

export async function checkKeyboardFocus(page, scopeSelector = "main") {
  const interactiveCount = await page.evaluate((selector) => {
    const root = document.querySelector(selector) ?? document.body;
    const focusables = root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    return focusables.length;
  }, scopeSelector);

  if (interactiveCount === 0) {
    return { interactiveCount: 0, focusedTag: null, focusVisible: true };
  }

  await page.keyboard.press("Tab");
  const focusInfo = await page.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) {
      return { focusedTag: null, focusVisible: false };
    }
    const style = window.getComputedStyle(active);
    const hasOutline =
      style.outlineStyle !== "none" &&
      Number.parseFloat(style.outlineWidth) > 0;
    const hasBoxShadow = style.boxShadow !== "none";
    return {
      focusedTag: active.tagName.toLowerCase(),
      focusVisible:
        hasOutline || hasBoxShadow || active.matches(":focus-visible"),
    };
  });

  return { interactiveCount, ...focusInfo };
}

export async function checkMediaModes(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const reducedMotionMatches = await page.evaluate(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  await page.emulateMedia({ forcedColors: "active" });
  const forcedColorsMatches = await page.evaluate(
    () => window.matchMedia("(forced-colors: active)").matches
  );

  await page.emulateMedia({
    reducedMotion: "no-preference",
    forcedColors: "none",
  });

  return { reducedMotionMatches, forcedColorsMatches };
}

export function evaluateTriage(
  records,
  triageBaseline,
  { strict = false } = {}
) {
  const triageMap = new Map();
  if (!strict && triageBaseline?.entries) {
    for (const entry of triageBaseline.entries) {
      const key = `${entry.slug}::${entry.theme}::${entry.ruleId}`;
      triageMap.set(key, entry);
    }
  }

  const seenKeys = new Set();
  const untriaged = [];
  const triagedMatches = [];

  for (const record of records) {
    for (const violation of record.violations) {
      const key = `${record.slug}::${record.theme}::${violation.id}`;
      seenKeys.add(key);
      if (triageMap.has(key)) {
        triagedMatches.push({
          slug: record.slug,
          theme: record.theme,
          ruleId: violation.id,
          impact: violation.impact,
          nodeCount: violation.nodeCount,
        });
      } else {
        untriaged.push({
          slug: record.slug,
          theme: record.theme,
          ruleId: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodeCount: violation.nodeCount,
          targets: violation.targets,
        });
      }
    }
  }

  const auditedScopes = new Set(
    records.map((record) => `${record.slug}::${record.theme}`)
  );
  const resolvedTriaged = [];
  for (const [key, entry] of triageMap.entries()) {
    const scopeKey = `${entry.slug}::${entry.theme}`;
    if (auditedScopes.has(scopeKey) && !seenKeys.has(key)) {
      resolvedTriaged.push(entry);
    }
  }

  return { untriaged, triagedMatches, resolvedTriaged };
}
