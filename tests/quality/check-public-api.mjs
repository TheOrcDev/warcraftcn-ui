import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASELINE_COMMIT,
  BASELINE_SHORT_SHA,
  extractComponentApi,
  formatWithLocalBiome,
  LEGACY_COMPONENTS,
  listLibraryComponentFiles,
} from "../helpers/components.mjs";

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, "../..");
const SNAPSHOT_PATH = join(THIS_DIR, "public-api-contract.json");

function readGitFile(commit, repoPath) {
  return execFileSync("git", ["show", `${commit}:${repoPath}`], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
}

function buildBaselineContract() {
  const registry = JSON.parse(readGitFile(BASELINE_COMMIT, "registry.json"));
  const registryByName = new Map(
    registry.items.map((item) => [item.name, item])
  );

  const components = {};
  for (const meta of LEGACY_COMPONENTS) {
    const filePath = `components/ui/warcraftcn/${meta.slug}.tsx`;
    const source = readGitFile(BASELINE_COMMIT, filePath);
    const api = extractComponentApi(source, filePath);
    const regItem = registryByName.get(meta.slug);

    components[meta.slug] = {
      path: filePath,
      rebuildPhase: meta.rebuildPhase,
      lane: meta.lane,
      issue: meta.issue,
      inV1Registry: Boolean(regItem),
      valueExports: api.valueExports,
      typeExports: api.typeExports,
      usesForwardRef: api.usesForwardRef,
      usesSlotOrAsChild: api.usesSlotOrAsChild,
      hasUseClient: api.hasUseClient,
      v1CssImports: api.cssImports,
      v1Imports: api.imports,
    };
  }

  return {
    baselineCommit: BASELINE_COMMIT,
    baselineShortSha: BASELINE_SHORT_SHA,
    componentCount: LEGACY_COMPONENTS.length,
    deprecations: {},
    components,
  };
}

function verifyComponentExports(slug, expected, actual, deprecation, errors) {
  const deprecatedValues = new Set(deprecation?.valueExports ?? []);
  const deprecatedTypes = new Set(deprecation?.typeExports ?? []);

  for (const exportName of expected.valueExports) {
    if (
      !(
        deprecatedValues.has(exportName) ||
        actual.valueExports.includes(exportName)
      )
    ) {
      errors.push(
        `[${slug}] missing baseline value export "${exportName}" (found: ${actual.valueExports.join(", ")})`
      );
    }
  }

  for (const typeName of expected.typeExports) {
    if (
      !(deprecatedTypes.has(typeName) || actual.typeExports.includes(typeName))
    ) {
      errors.push(
        `[${slug}] missing baseline type export "${typeName}" (found: ${actual.typeExports.join(", ")})`
      );
    }
  }

  if (
    expected.usesSlotOrAsChild &&
    !deprecation?.slotOrAsChild &&
    !actual.usesSlotOrAsChild
  ) {
    errors.push(
      `[${slug}] baseline component supports Slot/asChild but current source removed it`
    );
  }
}

function verifyCurrentApi() {
  const contract = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8"));
  const currentFiles = new Map(
    listLibraryComponentFiles(REPO_ROOT).map((entry) => [entry.slug, entry])
  );
  const deprecations = contract.deprecations ?? {};

  const errors = [];
  let checkedCount = 0;

  for (const [slug, expected] of Object.entries(contract.components)) {
    const current = currentFiles.get(slug);
    if (!current) {
      errors.push(`[${slug}] missing component source file ${expected.path}`);
      continue;
    }

    const actual = extractComponentApi(current.source, current.path);
    checkedCount += 1;
    verifyComponentExports(slug, expected, actual, deprecations[slug], errors);
  }

  if (errors.length > 0) {
    console.error(
      `Public API contract check failed with ${errors.length} error(s):`
    );
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.log(
    `Public API contract OK: verified ${checkedCount}/${contract.componentCount} baseline v1 components against ${contract.baselineShortSha}.`
  );
}

if (process.argv.includes("--write")) {
  const contract = buildBaselineContract();
  writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(contract, null, 2)}\n`);
  formatWithLocalBiome(REPO_ROOT, SNAPSHOT_PATH);
  console.log(
    `Wrote ${SNAPSHOT_PATH} (${contract.componentCount} components from ${BASELINE_SHORT_SHA}).`
  );
} else {
  verifyCurrentApi();
}
