import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkKeyboardFocus,
  checkMediaModes,
  checkReflow320,
  evaluateTriage,
  launchAuditBrowser,
  loadA11yRuntime,
  runAxeAudit,
  WCAG_22_AA_TAGS,
} from "../helpers/a11y.mjs";
import {
  BASELINE_SHORT_SHA,
  LEGACY_COMPONENT_SLUGS,
  LEGACY_COMPONENTS,
} from "../helpers/components.mjs";

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = join(THIS_DIR, "baseline-triage.json");
const TRAILING_SLASH_RE = /\/+$/;
const COMPONENT_META = new Map(
  LEGACY_COMPONENTS.map((entry) => [entry.slug, entry])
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
    slugs: LEGACY_COMPONENT_SLUGS,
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
    if (
      requestUrl.startsWith(baseOrigin) ||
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
  const keyboard = await checkKeyboardFocus(page, "main");
  const reflow320 = await checkReflow320(page);
  const mediaModes = await checkMediaModes(page);

  await page.close();

  return {
    slug,
    theme,
    url,
    violations: axeResult.violations,
    passCount: axeResult.passCount,
    keyboard,
    reflow320,
    mediaModes,
    pageErrors,
    consoleErrors,
  };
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
      "Triaged Phase 0 legacy component WCAG 2.2 AA violations captured on isolated preview routes. Any new untriaged violation fails CI; remove entries as components are rebuilt in Phases 1-2.",
    entryCount: entries.length,
    entries,
  };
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
    await context.close();
  } finally {
    await browser.close();
  }

  if (opts.writeBaseline) {
    const payload = buildBaselinePayload(records, opts);
    writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(
      `Wrote ${BASELINE_PATH} (${payload.entryCount} triaged legacy entries across ${records.length} route audits).`
    );
    return;
  }

  const triageBaseline = existsSync(BASELINE_PATH)
    ? JSON.parse(readFileSync(BASELINE_PATH, "utf8"))
    : { entries: [] };
  const { untriaged, triagedMatches, resolvedTriaged } = evaluateTriage(
    records,
    triageBaseline,
    { strict: opts.strict }
  );

  const runtimeFailures = records.filter(
    (record) => record.pageErrors.length > 0
  );
  const reflowWarnings = records.filter((record) => !record.reflow320.ok);

  console.log(
    `Audited ${records.length} route(s) in ${opts.mode} mode (${opts.slugs.length} slugs x ${opts.themes.length} themes).`
  );
  console.log(
    `Triaged legacy violations: ${triagedMatches.length} | Untriaged violations: ${untriaged.length} | Resolved stale triage entries: ${resolvedTriaged.length}`
  );
  if (reflowWarnings.length > 0) {
    console.log(
      `320px reflow overflow recorded on ${reflowWarnings.length} legacy route(s): ${reflowWarnings
        .map((r) => `${r.slug}(${r.theme})`)
        .join(", ")}`
    );
  }
  if (resolvedTriaged.length > 0) {
    console.log("Resolved triage entries ready for removal:");
    for (const entry of resolvedTriaged) {
      console.log(`  - ${entry.slug} (${entry.theme}): ${entry.ruleId}`);
    }
  }

  if (runtimeFailures.length > 0 || untriaged.length > 0) {
    for (const failure of runtimeFailures) {
      console.error(
        `Page error on ${failure.slug} (${failure.theme}): ${failure.pageErrors.join("; ")}`
      );
    }
    for (const issue of untriaged) {
      console.error(
        `Untriaged WCAG 2.2 AA violation on ${issue.slug} (${issue.theme}): [${issue.impact}] ${issue.ruleId} - ${issue.help} (${issue.nodeCount} node(s): ${issue.targets.join(", ")})`
      );
    }
    process.exit(1);
  }

  console.log("Accessibility gate OK: zero untriaged WCAG 2.2 AA violations.");
}

await main();
