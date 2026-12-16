import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { artURL } from "../../registry/art.mjs";
import {
  checkForcedColors,
  checkKeyboardFocus,
  checkReducedMotion,
  checkReflow320,
  evaluateTriage,
  launchAuditBrowser,
  loadA11yRuntime,
  runAxeAudit,
  WCAG_22_AA_TAGS,
} from "../helpers/a11y.mjs";
import {
  BASELINE_SHORT_SHA,
  discoverComponentSlugs,
  formatWithLocalBiome,
  LEGACY_COMPONENTS,
} from "../helpers/components.mjs";
import { auditRebuild } from "./rebuild.mjs";

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, "../..");
const BASELINE_PATH = join(THIS_DIR, "baseline-triage.json");
const TRAILING_SLASH_RE = /\/+$/;
const COMPONENT_META = new Map(
  LEGACY_COMPONENTS.map((entry) => [entry.slug, entry])
);
const REBUILT_SLUGS = new Set(
  LEGACY_COMPONENTS.filter((entry) => entry.rebuilt).map((entry) => entry.slug)
);

function parseCsv(value) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function parseArgs(argv) {
  const opts = {
    baseUrl: process.env.A11Y_BASE_URL ?? "http://127.0.0.1:3000",
    mode: "preview",
    slugs: discoverComponentSlugs(REPO_ROOT),
    themes: ["dark", "light"],
    race: "default",
    strict: false,
    writeBaseline: false,
  };

  const valueSetters = {
    "--base-url": (val) => {
      opts.baseUrl = val.replace(TRAILING_SLASH_RE, "");
    },
    "--mode": (val) => {
      opts.mode = val;
    },
    "--slug": (val) => {
      opts.slugs = parseCsv(val);
    },
    "--themes": (val) => {
      opts.themes = parseCsv(val);
    },
    "--race": (val) => {
      opts.race = val;
    },
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--strict") {
      opts.strict = true;
    } else if (arg === "--write-baseline") {
      opts.writeBaseline = true;
    } else if (valueSetters[arg] && argv[i + 1]) {
      valueSetters[arg](argv[i + 1]);
      i += 1;
    }
  }

  return opts;
}

function buildRouteUrl(opts, slug, theme) {
  if (opts.mode === "docs") {
    return `${opts.baseUrl}/docs/components/${slug}`;
  }
  const params = new URLSearchParams({ theme, race: opts.race });
  return `${opts.baseUrl}/preview/${slug}?${params.toString()}`;
}

async function auditRoute(context, axe, opts, slug, theme) {
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const baseOrigin = new URL(opts.baseUrl).origin;

  await page.route("**/*", (route) => {
    const requestUrl = route.request().url();
    if (artURL.test(requestUrl)) {
      return route.fulfill({ path: `public${new URL(requestUrl).pathname}` });
    }
    if (
      new URL(requestUrl).origin === baseOrigin ||
      requestUrl.startsWith("data:") ||
      requestUrl.startsWith("blob:")
    ) {
      route.continue();
    } else {
      route.abort();
    }
  });

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!text.includes("ERR_FAILED")) {
        consoleErrors.push(text);
      }
    }
  });

  const url = buildRouteUrl(opts, slug, theme);
  const response = await page.goto(url, { waitUntil: "domcontentloaded" });
  const status = response?.status() ?? 0;
  if (status < 200 || status >= 400) {
    await page.close();
    throw new Error(`Route ${url} returned HTTP ${status}`);
  }

  if (opts.mode === "preview") {
    await page.waitForSelector('main[data-ready="true"]', { timeout: 10_000 });
  } else {
    await page.waitForSelector("main", { timeout: 10_000 });
  }

  const axeResult = await runAxeAudit(page, axe, {
    includeSelector: "main",
    tags: WCAG_22_AA_TAGS,
  });
  const reducedMotion = await checkReducedMotion(page, "main");
  const keyboard = await checkKeyboardFocus(page, "main");
  const reflow320 = await checkReflow320(page);
  const forcedColors = await checkForcedColors(page, axe, "main");

  await page.close();

  return {
    slug,
    theme,
    url,
    violations: axeResult.violations,
    incomplete: axeResult.incomplete,
    passCount: axeResult.passCount,
    keyboard,
    reflow320,
    reducedMotion,
    forcedColors,
    pageErrors,
    consoleErrors,
  };
}

function collectAllowlist(records, checkKey, detailFn) {
  return records
    .filter((record) => !record[checkKey].ok)
    .map((record) => {
      const meta = COMPONENT_META.get(record.slug);
      return {
        slug: record.slug,
        theme: record.theme,
        rebuildPhase: meta?.rebuildPhase ?? null,
        ownerLane: meta?.lane ?? null,
        ...detailFn(record[checkKey]),
      };
    })
    .sort((a, b) =>
      `${a.slug}:${a.theme}`.localeCompare(`${b.slug}:${b.theme}`)
    );
}

function buildBaselinePayload(records, opts) {
  const entries = [];
  for (const record of records) {
    const meta = COMPONENT_META.get(record.slug);
    for (const violation of record.violations) {
      entries.push({
        slug: record.slug,
        theme: record.theme,
        ruleId: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodeCount: violation.nodeCount,
        targets: violation.targets,
        rebuildPhase: meta?.rebuildPhase ?? null,
        ownerLane: meta?.lane ?? null,
        status: "legacy-triaged",
      });
    }
  }

  entries.sort((a, b) =>
    `${a.slug}:${a.theme}:${a.ruleId}`.localeCompare(
      `${b.slug}:${b.theme}:${b.ruleId}`
    )
  );

  return {
    baselineShortSha: BASELINE_SHORT_SHA,
    mode: opts.mode,
    race: opts.race,
    themes: opts.themes,
    wcagTags: WCAG_22_AA_TAGS,
    description:
      "Triaged Phase 0 legacy component WCAG 2.2 AA violations and bounded environment allowlists captured on isolated preview routes. Any new untriaged violation, increased nodeCount/scrollWidth/runningCount, or rebuilt-component failure fails CI; targets are informational.",
    entryCount: entries.length,
    entries,
    reflowAllowlist: collectAllowlist(records, "reflow320", (result) => ({
      scrollWidth: result.scrollWidth,
      clientWidth: result.clientWidth,
    })),
    keyboardAllowlist: collectAllowlist(records, "keyboard", (result) => ({
      focusedTag: result.focusedTag,
      focusedInsideScope: result.focusedInsideScope,
    })),
    reducedMotionAllowlist: collectAllowlist(
      records,
      "reducedMotion",
      (result) => ({
        runningCount: result.runningCount,
        runningNames: result.runningNames,
      })
    ),
    forcedColorsAllowlist: collectAllowlist(
      records,
      "forcedColors",
      (result) => ({
        violationRules: result.violations.map((v) => v.id),
        keyboardOk: result.keyboard.ok,
      })
    ),
  };
}

function logNeedsReviewSummary(records) {
  const groups = [];
  for (const record of records) {
    for (const item of record.incomplete) {
      groups.push(
        `${record.slug}(${record.theme}):${item.id}(${item.nodeCount})`
      );
    }
  }
  if (groups.length > 0) {
    console.log(
      `Axe needs-review groups (${groups.length}): ${groups.join(", ")}`
    );
  }
}

function reportFailures(runtimeFailures, evaluation) {
  let hasFailures = false;

  for (const failure of runtimeFailures) {
    hasFailures = true;
    console.error(
      `Page error on ${failure.slug} (${failure.theme}): ${failure.pageErrors.join("; ")}`
    );
  }
  for (const issue of evaluation.untriaged) {
    hasFailures = true;
    console.error(
      `Untriaged WCAG 2.2 AA violation on ${issue.slug} (${issue.theme}): [${issue.impact}] ${issue.ruleId} (${issue.reason}) - ${issue.help} (${issue.nodeCount} node(s): ${issue.targets.join(", ")})`
    );
  }
  for (const item of evaluation.reflow.failures) {
    hasFailures = true;
    console.error(
      `320px reflow overflow on ${item.slug} (${item.theme}) [${item.reason}]: scrollWidth=${item.result.scrollWidth} > clientWidth=${item.result.clientWidth}`
    );
  }
  for (const item of evaluation.keyboard.failures) {
    hasFailures = true;
    console.error(
      `Keyboard focus indicator failure on ${item.slug} (${item.theme}) [${item.reason}]: focusedInsideScope=${item.result.focusedInsideScope}, tag=${item.result.focusedTag}`
    );
  }
  for (const item of evaluation.reducedMotion.failures) {
    hasFailures = true;
    console.error(
      `Reduced-motion violation on ${item.slug} (${item.theme}) [${item.reason}]: ${item.result.runningCount} running animation(s) (${item.result.runningNames.join(", ")})`
    );
  }
  for (const item of evaluation.forcedColors.failures) {
    hasFailures = true;
    console.error(
      `Forced-colors failure on ${item.slug} (${item.theme}) [${item.reason}]: axeViolations=${item.result.violations.length}, keyboardOk=${item.result.keyboard.ok}`
    );
  }

  return hasFailures;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { playwright, axe } = loadA11yRuntime();
  const browser = await launchAuditBrowser(playwright);

  const records = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    for (const slug of opts.slugs) {
      for (const theme of opts.themes) {
        records.push(await auditRoute(context, axe, opts, slug, theme));
      }
    }
    if (
      opts.mode === "preview" &&
      !opts.writeBaseline &&
      !process.argv.includes("--slug")
    ) {
      await auditRebuild(context, axe, opts.baseUrl);
    }
    await context.close();
  } finally {
    await browser.close();
  }

  if (opts.writeBaseline) {
    const payload = buildBaselinePayload(records, opts);
    writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);
    formatWithLocalBiome(REPO_ROOT, BASELINE_PATH);
    console.log(
      `Wrote ${BASELINE_PATH} (${payload.entryCount} axe entries, ${payload.reflowAllowlist.length} reflow, ${payload.keyboardAllowlist.length} keyboard, ${payload.reducedMotionAllowlist.length} reduced-motion, ${payload.forcedColorsAllowlist.length} forced-colors across ${records.length} route audits).`
    );
    return;
  }

  const triageBaseline = existsSync(BASELINE_PATH)
    ? JSON.parse(readFileSync(BASELINE_PATH, "utf8"))
    : { entries: [] };
  const evaluation = evaluateTriage(records, triageBaseline, {
    strict: opts.strict,
    rebuiltSlugs: REBUILT_SLUGS,
  });

  const runtimeFailures = records.filter(
    (record) => record.pageErrors.length > 0
  );

  console.log(
    `Audited ${records.length} route(s) in ${opts.mode} mode (${opts.slugs.length} slugs x ${opts.themes.length} themes).`
  );
  console.log(
    `Axe triaged: ${evaluation.triagedMatches.length} | untriaged: ${evaluation.untriaged.length} | resolved stale: ${evaluation.resolvedTriaged.length}`
  );
  console.log(
    `Enforced checks triaged/failed -> reflow: ${evaluation.reflow.triaged.length}/${evaluation.reflow.failures.length}, keyboard: ${evaluation.keyboard.triaged.length}/${evaluation.keyboard.failures.length}, reduced-motion: ${evaluation.reducedMotion.triaged.length}/${evaluation.reducedMotion.failures.length}, forced-colors: ${evaluation.forcedColors.triaged.length}/${evaluation.forcedColors.failures.length}`
  );
  logNeedsReviewSummary(records);

  const resolvedEnv = [
    ...evaluation.reflow.resolved,
    ...evaluation.keyboard.resolved,
    ...evaluation.reducedMotion.resolved,
    ...evaluation.forcedColors.resolved,
  ];
  if (evaluation.resolvedTriaged.length > 0 || resolvedEnv.length > 0) {
    console.log("Resolved triage/allowlist entries ready for removal:");
    for (const entry of evaluation.resolvedTriaged) {
      console.log(`  - [axe] ${entry.slug} (${entry.theme}): ${entry.ruleId}`);
    }
    for (const entry of resolvedEnv) {
      console.log(`  - [${entry.checkKey}] ${entry.slug} (${entry.theme})`);
    }
  }

  if (reportFailures(runtimeFailures, evaluation)) {
    process.exit(1);
  }

  console.log(
    "Accessibility gate OK: zero untriaged WCAG 2.2 AA, reflow, keyboard, reduced-motion, or forced-colors failures."
  );
}

await main();
