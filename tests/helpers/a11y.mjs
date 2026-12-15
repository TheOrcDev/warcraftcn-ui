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
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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

async function ensureAxeLoaded(page, axe) {
  const hasAxe = await page.evaluate(() => Boolean(window.axe));
  if (!hasAxe) {
    await page.addScriptTag({ content: axe.source });
  }
}

export async function runAxeAudit(
  page,
  axe,
  { includeSelector = "main", tags = WCAG_22_AA_TAGS, disabledRules = [] } = {}
) {
  await ensureAxeLoaded(page, axe);

  const raw = await page.evaluate(
    async ({ selector, runTags, disabled }) => {
      const target = document.querySelector(selector) ?? document.body;
      const rules = {};
      for (const ruleId of disabled) {
        rules[ruleId] = { enabled: false };
      }
      const results = await window.axe.run(target, {
        runOnly: {
          type: "tag",
          values: runTags,
        },
        ...(disabled.length > 0 ? { rules } : {}),
      });

      const formatEntries = (list) =>
        list
          .map((item) => ({
            id: item.id,
            impact: item.impact ?? "unknown",
            help: item.help,
            tags: item.tags,
            nodeCount: item.nodes.length,
            targets: item.nodes.map((node) => node.target.join(" ")).sort(),
          }))
          .sort((a, b) => a.id.localeCompare(b.id));

      return {
        violations: formatEntries(results.violations),
        incomplete: formatEntries(results.incomplete),
        passCount: results.passes.length,
      };
    },
    { selector: includeSelector, runTags: tags, disabled: disabledRules }
  );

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
  const prep = await page.evaluate(
    ({ selector, focusableSelector }) => {
      const root = document.querySelector(selector) ?? document.body;
      const focusables = [...root.querySelectorAll(focusableSelector)].filter(
        (el) => {
          const style = window.getComputedStyle(el);
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            el.getBoundingClientRect().width > 0 &&
            el.getBoundingClientRect().height > 0
          );
        }
      );

      if (focusables.length === 0) {
        return { interactiveCount: 0, baseline: null };
      }

      const target = focusables[0];
      const before = window.getComputedStyle(target);
      const baseline = {
        tag: target.tagName.toLowerCase(),
        outlineStyle: before.outlineStyle,
        outlineWidth: Number.parseFloat(before.outlineWidth) || 0,
        outlineColor: before.outlineColor,
        boxShadow: before.boxShadow,
        borderColor: before.borderColor,
      };

      const existing = document.getElementById("__a11y_focus_sentinel__");
      existing?.remove();

      const sentinel = document.createElement("span");
      sentinel.id = "__a11y_focus_sentinel__";
      sentinel.tabIndex = -1;
      sentinel.style.position = "fixed";
      sentinel.style.opacity = "0";
      sentinel.style.pointerEvents = "none";
      target.parentNode?.insertBefore(sentinel, target);
      sentinel.focus();

      return { interactiveCount: focusables.length, baseline };
    },
    { selector: scopeSelector, focusableSelector: FOCUSABLE_SELECTOR }
  );

  if (prep.interactiveCount === 0) {
    return { interactiveCount: 0, focusedInsideScope: true, ok: true };
  }

  await page.keyboard.press("Tab");

  const after = await page.evaluate(
    ({ selector, baseline }) => {
      document.getElementById("__a11y_focus_sentinel__")?.remove();
      const root = document.querySelector(selector) ?? document.body;
      const active = document.activeElement;
      if (!(active && root.contains(active))) {
        return { focusedInsideScope: false, focusedTag: null, ok: false };
      }

      const style = window.getComputedStyle(active);
      const outlineWidth = Number.parseFloat(style.outlineWidth) || 0;
      const hasVisibleOutline =
        style.outlineStyle !== "none" && outlineWidth > 0;
      const outlineChanged =
        hasVisibleOutline &&
        (baseline.outlineStyle === "none" ||
          baseline.outlineWidth === 0 ||
          style.outlineStyle !== baseline.outlineStyle ||
          outlineWidth !== baseline.outlineWidth ||
          style.outlineColor !== baseline.outlineColor);
      const boxShadowChanged =
        style.boxShadow !== "none" && style.boxShadow !== baseline.boxShadow;
      const borderChanged = style.borderColor !== baseline.borderColor;

      return {
        focusedInsideScope: true,
        focusedTag: active.tagName.toLowerCase(),
        ok: outlineChanged || boxShadowChanged || borderChanged,
        outlineChanged,
        boxShadowChanged,
        borderChanged,
      };
    },
    { selector: scopeSelector, baseline: prep.baseline }
  );

  return { interactiveCount: prep.interactiveCount, ...after };
}

export async function checkReducedMotion(page, scopeSelector = "main") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const result = await page.evaluate((selector) => {
    const root = document.querySelector(selector) ?? document.body;
    const running = document
      .getAnimations({ subtree: true })
      .filter((animation) => {
        if (animation.playState !== "running") {
          return false;
        }
        if (
          typeof CSSTransition !== "undefined" &&
          animation instanceof CSSTransition
        ) {
          return false;
        }
        const target = animation.effect?.target;
        return target instanceof Element && root.contains(target);
      })
      .map((animation) => ({
        name: animation.animationName || animation.id || "web-animation",
        tag: animation.effect?.target?.tagName?.toLowerCase() ?? "unknown",
      }));

    return {
      ok: running.length === 0,
      runningCount: running.length,
      runningNames: [...new Set(running.map((item) => item.name))].sort(),
    };
  }, scopeSelector);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  return result;
}

export async function checkForcedColors(page, axe, scopeSelector = "main") {
  await page.emulateMedia({ forcedColors: "active" });
  const audit = await runAxeAudit(page, axe, {
    includeSelector: scopeSelector,
    tags: WCAG_22_AA_TAGS,
    disabledRules: ["color-contrast"],
  });
  const keyboard = await checkKeyboardFocus(page, scopeSelector);
  await page.emulateMedia({ forcedColors: "none" });

  return {
    ok: audit.violations.length === 0 && keyboard.ok,
    violations: audit.violations,
    keyboard,
  };
}

function isViolationCoveredByEntry(violation, entry) {
  if (!entry) {
    return false;
  }
  if (violation.nodeCount > entry.nodeCount) {
    return false;
  }
  const allowedTargets = new Set(entry.targets ?? []);
  return violation.targets.every((target) => allowedTargets.has(target));
}

function checkAxeRecord(
  record,
  triageMap,
  strictMode,
  seenKeys,
  triagedMatches,
  untriaged
) {
  for (const violation of record.violations) {
    const key = `${record.slug}::${record.theme}::${violation.id}`;
    seenKeys.add(key);
    const entry = strictMode ? undefined : triageMap.get(key);

    if (isViolationCoveredByEntry(violation, entry)) {
      triagedMatches.push({
        slug: record.slug,
        theme: record.theme,
        ruleId: violation.id,
        impact: violation.impact,
        nodeCount: violation.nodeCount,
      });
    } else {
      const reason = entry
        ? `exceeded triaged baseline (${entry.nodeCount} -> ${violation.nodeCount} nodes or new target)`
        : "not in baseline triage";
      untriaged.push({
        slug: record.slug,
        theme: record.theme,
        ruleId: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodeCount: violation.nodeCount,
        targets: violation.targets,
        reason,
      });
    }
  }
}

function evaluateEnvironmentAllowlist(
  records,
  allowlistEntries,
  { checkKey, strict, rebuiltSlugs }
) {
  const allowed = new Set(
    strict
      ? []
      : (allowlistEntries ?? []).map((entry) => `${entry.slug}::${entry.theme}`)
  );

  const failures = [];
  const triaged = [];

  for (const record of records) {
    const scopeKey = `${record.slug}::${record.theme}`;
    const result = record[checkKey];
    if (!result || result.ok) {
      continue;
    }

    const isStrictSlug = strict || rebuiltSlugs.has(record.slug);
    if (!isStrictSlug && allowed.has(scopeKey)) {
      triaged.push({ slug: record.slug, theme: record.theme, result });
    } else {
      failures.push({ slug: record.slug, theme: record.theme, result });
    }
  }

  return { failures, triaged };
}

export function evaluateTriage(
  records,
  triageBaseline,
  { strict = false, rebuiltSlugs = new Set() } = {}
) {
  const triageMap = new Map();
  if (!strict && triageBaseline?.entries) {
    for (const entry of triageBaseline.entries) {
      triageMap.set(`${entry.slug}::${entry.theme}::${entry.ruleId}`, entry);
    }
  }

  const seenKeys = new Set();
  const untriaged = [];
  const triagedMatches = [];

  for (const record of records) {
    const strictSlug = strict || rebuiltSlugs.has(record.slug);
    checkAxeRecord(
      record,
      triageMap,
      strictSlug,
      seenKeys,
      triagedMatches,
      untriaged
    );
  }

  const auditedScopes = new Set(
    records.map((record) => `${record.slug}::${record.theme}`)
  );
  const resolvedTriaged = [];
  for (const [key, entry] of triageMap.entries()) {
    if (
      auditedScopes.has(`${entry.slug}::${entry.theme}`) &&
      !seenKeys.has(key)
    ) {
      resolvedTriaged.push(entry);
    }
  }

  const envOpts = { strict, rebuiltSlugs };
  const reflow = evaluateEnvironmentAllowlist(
    records,
    triageBaseline?.reflowAllowlist,
    { ...envOpts, checkKey: "reflow320" }
  );
  const keyboard = evaluateEnvironmentAllowlist(
    records,
    triageBaseline?.keyboardAllowlist,
    { ...envOpts, checkKey: "keyboard" }
  );
  const reducedMotion = evaluateEnvironmentAllowlist(
    records,
    triageBaseline?.reducedMotionAllowlist,
    { ...envOpts, checkKey: "reducedMotion" }
  );
  const forcedColors = evaluateEnvironmentAllowlist(
    records,
    triageBaseline?.forcedColorsAllowlist,
    { ...envOpts, checkKey: "forcedColors" }
  );

  return {
    untriaged,
    triagedMatches,
    resolvedTriaged,
    reflow,
    keyboard,
    reducedMotion,
    forcedColors,
  };
}
