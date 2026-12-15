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

const TABBABLE_SELECTOR = [
  'a[href]:not([tabindex="-1"])',
  'button:not([disabled]):not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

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

export async function checkKeyboardFocus(
  page,
  scopeSelector = "main",
  { allowBoxShadow = true, allowBorder = true } = {}
) {
  const interactiveCount = await page.evaluate(
    ({ selector, tabbableSelector }) => {
      const root = document.querySelector(selector) ?? document.body;
      const tabbables = [...root.querySelectorAll(tabbableSelector)].filter(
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

      if (tabbables.length === 0) {
        return 0;
      }

      document.getElementById("__a11y_focus_sentinel__")?.remove();
      document.getElementById("__a11y_no_transition__")?.remove();

      const noTransition = document.createElement("style");
      noTransition.id = "__a11y_no_transition__";
      noTransition.textContent =
        "*, *::before, *::after { transition: none !important; }";
      document.head.appendChild(noTransition);

      const sentinel = document.createElement("span");
      sentinel.id = "__a11y_focus_sentinel__";
      sentinel.tabIndex = -1;
      sentinel.style.position = "fixed";
      sentinel.style.opacity = "0";
      sentinel.style.pointerEvents = "none";
      root.insertBefore(sentinel, root.firstChild);
      sentinel.focus();

      return tabbables.length;
    },
    { selector: scopeSelector, tabbableSelector: TABBABLE_SELECTOR }
  );

  if (interactiveCount === 0) {
    return { interactiveCount: 0, focusedInsideScope: true, ok: true };
  }

  await page.keyboard.press("Tab");

  const after = await page.evaluate(
    ({ selector, boxShadowAllowed, borderAllowed }) => {
      document.getElementById("__a11y_focus_sentinel__")?.remove();
      const root = document.querySelector(selector) ?? document.body;
      const active = document.activeElement;
      if (!(active instanceof HTMLElement && root.contains(active))) {
        document.getElementById("__a11y_no_transition__")?.remove();
        return { focusedInsideScope: false, focusedTag: null, ok: false };
      }

      const readStyle = (el) => {
        const style = window.getComputedStyle(el);
        const hasVisibleBorder =
          (style.borderTopStyle !== "none" &&
            (Number.parseFloat(style.borderTopWidth) || 0) > 0) ||
          (style.borderRightStyle !== "none" &&
            (Number.parseFloat(style.borderRightWidth) || 0) > 0) ||
          (style.borderBottomStyle !== "none" &&
            (Number.parseFloat(style.borderBottomWidth) || 0) > 0) ||
          (style.borderLeftStyle !== "none" &&
            (Number.parseFloat(style.borderLeftWidth) || 0) > 0);
        return {
          outlineStyle: style.outlineStyle,
          outlineWidth: Number.parseFloat(style.outlineWidth) || 0,
          outlineColor: style.outlineColor,
          boxShadow: style.boxShadow,
          borderColor: style.borderColor,
          hasVisibleBorder,
        };
      };

      const focused = readStyle(active);
      active.blur();
      const unfocused = readStyle(active);
      document.getElementById("__a11y_no_transition__")?.remove();

      const hasVisibleOutline =
        focused.outlineStyle !== "none" && focused.outlineWidth > 0;
      const outlineChanged =
        hasVisibleOutline &&
        (unfocused.outlineStyle === "none" ||
          unfocused.outlineWidth === 0 ||
          focused.outlineStyle !== unfocused.outlineStyle ||
          focused.outlineWidth !== unfocused.outlineWidth ||
          focused.outlineColor !== unfocused.outlineColor);
      const boxShadowChanged =
        focused.boxShadow !== "none" &&
        focused.boxShadow !== unfocused.boxShadow;
      const borderChanged =
        focused.hasVisibleBorder &&
        focused.borderColor !== unfocused.borderColor;

      return {
        focusedInsideScope: true,
        focusedTag: active.tagName.toLowerCase(),
        ok:
          outlineChanged ||
          (borderAllowed && borderChanged) ||
          (boxShadowAllowed && boxShadowChanged),
        outlineChanged,
        boxShadowChanged,
        borderChanged,
      };
    },
    {
      selector: scopeSelector,
      boxShadowAllowed: allowBoxShadow,
      borderAllowed: allowBorder,
    }
  );

  return { interactiveCount, ...after };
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
  const keyboard = await checkKeyboardFocus(page, scopeSelector, {
    allowBoxShadow: false,
    allowBorder: false,
  });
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
  return violation.nodeCount <= entry.nodeCount;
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
        ? `exceeded triaged nodeCount (${entry.nodeCount} -> ${violation.nodeCount})`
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

function checkEnvironmentBounds(checkKey, result, entry) {
  if (
    checkKey === "reflow320" &&
    typeof entry.scrollWidth === "number" &&
    result.scrollWidth > entry.scrollWidth
  ) {
    return `scrollWidth grew (${entry.scrollWidth} -> ${result.scrollWidth})`;
  }
  if (
    checkKey === "reducedMotion" &&
    typeof entry.runningCount === "number" &&
    result.runningCount > entry.runningCount
  ) {
    return `runningCount grew (${entry.runningCount} -> ${result.runningCount})`;
  }
  if (checkKey === "forcedColors") {
    const baselineViolations = entry.violationRules?.length ?? 0;
    if (result.violations.length > baselineViolations) {
      return `forced-colors axe violations grew (${baselineViolations} -> ${result.violations.length})`;
    }
    if (!result.keyboard.ok && entry.keyboardOk) {
      return "forced-colors keyboard focus regressed";
    }
  }
  return null;
}

function evaluateEnvironmentAllowlist(
  records,
  allowlistEntries,
  { checkKey, strict, rebuiltSlugs }
) {
  const allowMap = new Map();
  if (!strict) {
    for (const entry of allowlistEntries ?? []) {
      allowMap.set(`${entry.slug}::${entry.theme}`, entry);
    }
  }

  const failures = [];
  const triaged = [];
  const resolved = [];

  for (const record of records) {
    const scopeKey = `${record.slug}::${record.theme}`;
    const result = record[checkKey];
    const entry = allowMap.get(scopeKey);

    if (!result || result.ok) {
      if (entry) {
        resolved.push({ slug: record.slug, theme: record.theme, checkKey });
      }
      continue;
    }

    const isStrictSlug = strict || rebuiltSlugs.has(record.slug);
    if (!isStrictSlug && entry) {
      const boundFailure = checkEnvironmentBounds(checkKey, result, entry);
      if (boundFailure) {
        failures.push({
          slug: record.slug,
          theme: record.theme,
          result,
          reason: boundFailure,
        });
      } else {
        triaged.push({ slug: record.slug, theme: record.theme, result });
      }
    } else {
      failures.push({
        slug: record.slug,
        theme: record.theme,
        result,
        reason: "not in baseline allowlist",
      });
    }
  }

  return { failures, triaged, resolved };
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
