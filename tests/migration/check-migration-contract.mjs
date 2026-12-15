import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { artURL } from "../../registry/art.mjs";
import {
  BASELINE_COMMIT,
  BASELINE_SHORT_SHA,
  extractComponentApi,
  extractCssContract,
  formatWithLocalBiome,
  HOST_THEME_CLASSES,
  inspectCssRulesWithPostcss,
  LEGACY_COMPONENT_SLUGS,
  listFilesRecursive,
  sha256,
} from "../helpers/components.mjs";

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, "../..");
const SNAPSHOT_PATH = join(THIS_DIR, "v1-baseline-67dfa8e.json");

const BINARY_EXTENSIONS = new Set([".webp", ".png", ".cur", ".jpg", ".jpeg"]);
const PACKAGE_SPECIFIER_RE = /^(@[^/]+\/[^/]+|[^/@][^/]*)/;
const BUILTIN_OR_ALIAS_PREFIXES = ["@/", "./", "../", "node:"];
const IMPLICIT_PEER_PACKAGES = new Set(["react", "react-dom"]);

function readGitBuffer(commit, repoPath) {
  return execFileSync("git", ["show", `${commit}:${repoPath}`], {
    cwd: REPO_ROOT,
    maxBuffer: 20 * 1024 * 1024,
  });
}

function readGitBuffersBatch(commit, repoPaths) {
  const input = `${repoPaths.map((repoPath) => `${commit}:${repoPath}`).join("\n")}\n`;
  const raw = execFileSync("git", ["cat-file", "--batch"], {
    cwd: REPO_ROOT,
    input,
    maxBuffer: 64 * 1024 * 1024,
  });

  const results = new Map();
  let offset = 0;

  for (const repoPath of repoPaths) {
    const headerEnd = raw.indexOf(10, offset);
    if (headerEnd === -1) {
      throw new Error(`Unexpected end of git cat-file output at ${repoPath}`);
    }
    const header = raw.subarray(offset, headerEnd).toString("utf8");
    offset = headerEnd + 1;

    if (header.endsWith(" missing")) {
      results.set(repoPath, null);
      continue;
    }

    const parts = header.split(" ");
    const size = Number.parseInt(parts[2], 10);
    results.set(repoPath, raw.subarray(offset, offset + size));
    offset += size + 1;
  }

  return results;
}

function listGitTree(commit, dirPath) {
  const output = execFileSync(
    "git",
    ["ls-tree", "-r", "--name-only", commit, dirPath],
    { cwd: REPO_ROOT, encoding: "utf8" }
  );
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .sort();
}

function normalizePackageName(specifier) {
  if (
    BUILTIN_OR_ALIAS_PREFIXES.some((prefix) => specifier.startsWith(prefix))
  ) {
    return null;
  }
  const match = specifier.match(PACKAGE_SPECIFIER_RE);
  if (!match) {
    return null;
  }
  const pkg = match[1];
  if (IMPLICIT_PEER_PACKAGES.has(pkg)) {
    return null;
  }
  return pkg;
}

function measureUtf8Corruption(rawBuffer) {
  const utf8String = rawBuffer.toString("utf8");
  const roundTripped = Buffer.from(utf8String, "utf8");
  let replacementChars = 0;
  for (const ch of utf8String) {
    if (ch === "\uFFFD") {
      replacementChars += 1;
    }
  }
  return {
    rawBytes: rawBuffer.length,
    utf8Bytes: roundTripped.length,
    replacementChars,
    corrupted: !rawBuffer.equals(roundTripped),
  };
}

function inspectRegistryItem(item, sourceText) {
  const api = extractComponentApi(sourceText, `${item.name}.tsx`);
  const importedPackages = [
    ...new Set(api.imports.map(normalizePackageName).filter(Boolean)),
  ].sort();
  const declaredDeps = [...(item.dependencies ?? [])].sort();
  const missingDeps = importedPackages.filter(
    (pkg) => !declaredDeps.includes(pkg)
  );
  const unusedDeclaredDeps = declaredDeps.filter(
    (pkg) => !importedPackages.includes(pkg)
  );
  return {
    importedPackages,
    declaredDeps,
    missingDeps,
    unusedDeclaredDeps,
    registryDependencies: item.registryDependencies ?? [],
  };
}

function collectUntouchedFailureFixture(registry, cssContract) {
  const registryByName = new Map(
    registry.items.map((item) => [item.name, item])
  );
  const missingRegistryItems = LEGACY_COMPONENT_SLUGS.filter(
    (slug) => !registryByName.has(slug)
  );

  const dependencyGaps = {};
  const registryDependencyBugs = {};

  for (const slug of LEGACY_COMPONENT_SLUGS) {
    const item = registryByName.get(slug);
    if (!item) {
      continue;
    }
    const sourceText = readGitBuffer(
      BASELINE_COMMIT,
      `components/ui/warcraftcn/${slug}.tsx`
    ).toString("utf8");
    const analysis = inspectRegistryItem(item, sourceText);

    if (
      analysis.missingDeps.length > 0 ||
      analysis.unusedDeclaredDeps.length > 0
    ) {
      dependencyGaps[slug] = {
        declared: analysis.declaredDeps,
        imported: analysis.importedPackages,
        missing: analysis.missingDeps,
        unusedDeclared: analysis.unusedDeclaredDeps,
      };
    }

    if (analysis.registryDependencies.includes("button")) {
      registryDependencyBugs[slug] = {
        declaredRegistryDependencies: analysis.registryDependencies,
        actualImport: "@/components/ui/warcraftcn/button",
        issue:
          "Declares bare shadcn button instead of Warcraftcn button and omits warcraft.css",
      };
    }
  }

  const buttonItem = registryByName.get("button");
  const binaryCorruptionSamples = [];
  for (const file of buttonItem.files) {
    if (!BINARY_EXTENSIONS.has(extname(file.path).toLowerCase())) {
      continue;
    }
    const rawBuffer = readGitBuffer(BASELINE_COMMIT, file.path);
    binaryCorruptionSamples.push({
      path: file.path,
      sha256: sha256(rawBuffer),
      ...measureUtf8Corruption(rawBuffer),
    });
  }

  const componentsJson = JSON.parse(
    readGitBuffer(BASELINE_COMMIT, "components.json").toString("utf8")
  );
  const packageTs = readGitBuffer(BASELINE_COMMIT, "lib/package.ts").toString(
    "utf8"
  );

  return {
    description:
      "Untouched v1 baseline reconstructed from 67dfa8e. Preserves the exact failure modes preventing standalone CLI builds.",
    registryItemCount: registry.items.length,
    expectedComponentCount: LEGACY_COMPONENT_SLUGS.length,
    missingRegistryItems,
    dependencyGaps,
    registryDependencyBugs,
    utf8BinaryTransportBug: {
      source: "lib/package.ts",
      readsAllFilesAsUtf8: packageTs.includes('readFile(filePath, "utf-8")'),
      buttonBinarySamples: binaryCorruptionSamples,
    },
    componentsJsonCssMismatch: {
      configuredCssPath: componentsJson.tailwind.css,
      actualRepoCssPath: "app/global.css",
    },
    monolithRemoteUrls: cssContract.remoteUrls,
  };
}

function collectCoexistenceFixture(cssText, cssContract) {
  const sourceFiles = [];
  const binaryAssets = [];
  const repairedNpmDependencies = new Set();

  for (const slug of LEGACY_COMPONENT_SLUGS) {
    const filePath = `components/ui/warcraftcn/${slug}.tsx`;
    const buf = readGitBuffer(BASELINE_COMMIT, filePath);
    const sourceText = buf.toString("utf8");
    const api = extractComponentApi(sourceText, filePath);

    for (const specifier of api.imports) {
      const pkg = normalizePackageName(specifier);
      if (pkg) {
        repairedNpmDependencies.add(pkg);
      }
    }

    sourceFiles.push({
      slug,
      path: filePath,
      bytes: buf.length,
      sha256: sha256(buf),
    });
  }

  const assetPaths = listGitTree(
    BASELINE_COMMIT,
    "components/ui/warcraftcn/assets"
  );
  for (const assetPath of assetPaths) {
    const buf = readGitBuffer(BASELINE_COMMIT, assetPath);
    binaryAssets.push({
      path: assetPath,
      bytes: buf.length,
      sha256: sha256(buf),
    });
  }

  const cssBuf = Buffer.from(cssText, "utf8");

  return {
    description:
      "Coexistence v1 fixture containing complete 67dfa8e sources, intact binary assets, and explicit dependency repairs for staged v1 -> wc2 migration.",
    repairedNpmDependencies: [...repairedNpmDependencies].sort(),
    explicitRepairs: [
      "Install all direct npm imports omitted by v1 registry.json (class-variance-authority, @radix-ui/react-slot, @radix-ui/react-tabs, @radix-ui/react-tooltip, motion, sonner, lucide-react).",
      "Copy binary assets directly from 67dfa8e without lib/package.ts UTF-8 round-trip.",
      "Resolve pagination import against @/components/ui/warcraftcn/button instead of bare shadcn button.",
      "Include missing tabs.tsx and toast.tsx omitted from 67dfa8e registry.json.",
    ],
    stagedUpgradePlan: [
      "Stage 1: Snapshot working v1 coexistence app (Button, Checkbox, Tabs on warcraft.css monolith).",
      "Stage 2: Upgrade Button in place to wc2 with reviewed diff; keep legacy Checkbox and Tabs on monolith.",
      "Stage 3: Verify both import orders (v1-then-wc2 and wc2-then-v1) have zero selector/keyframe/variable collisions and preserve legacy computed styles.",
      "Stage 4: Upgrade remaining components, remove warcraft.css and legacy duplicate assets, assert zero external network requests.",
    ],
    monolithStylesheet: {
      path: "components/ui/warcraftcn/styles/warcraft.css",
      bytes: cssBuf.length,
      sha256: sha256(cssBuf),
      lineCount: cssText.split("\n").length,
      classNames: cssContract.classNames,
      keyframes: cssContract.keyframes,
      customProperties: cssContract.customProperties,
    },
    sourceFiles,
    assets: binaryAssets,
  };
}

function buildBaselineSnapshot() {
  const registry = JSON.parse(
    readGitBuffer(BASELINE_COMMIT, "registry.json").toString("utf8")
  );
  const cssText = readGitBuffer(
    BASELINE_COMMIT,
    "components/ui/warcraftcn/styles/warcraft.css"
  ).toString("utf8");
  const cssContract = extractCssContract(cssText);

  return {
    baselineCommit: BASELINE_COMMIT,
    baselineShortSha: BASELINE_SHORT_SHA,
    untouchedFailureFixture: collectUntouchedFailureFixture(
      registry,
      cssContract
    ),
    coexistenceFixture: collectCoexistenceFixture(cssText, cssContract),
  };
}

function hasBaselineCommitLocally() {
  try {
    execFileSync("git", ["cat-file", "-e", `${BASELINE_COMMIT}^{commit}`], {
      cwd: REPO_ROOT,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

function verifyGitHashes(snapshot, errors) {
  if (!hasBaselineCommitLocally()) {
    const message = `Baseline commit ${BASELINE_SHORT_SHA} is not present locally (shallow clone). Fetch full history (fetch-depth: 0) to verify snapshot hashes.`;
    if (process.env.CI) {
      errors.push(message);
    } else {
      console.warn(`Warning: ${message}`);
    }
    return 0;
  }

  const coexistence = snapshot.coexistenceFixture;
  const expectedEntries = [
    {
      path: coexistence.monolithStylesheet.path,
      sha256: coexistence.monolithStylesheet.sha256,
      bytes: coexistence.monolithStylesheet.bytes,
    },
    ...coexistence.sourceFiles,
    ...coexistence.assets,
    ...snapshot.untouchedFailureFixture.utf8BinaryTransportBug
      .buttonBinarySamples,
  ];

  const uniquePaths = [...new Set(expectedEntries.map((entry) => entry.path))];
  const buffers = readGitBuffersBatch(BASELINE_COMMIT, uniquePaths);

  for (const entry of expectedEntries) {
    const buf = buffers.get(entry.path);
    if (!buf) {
      errors.push(
        `Missing ${entry.path} in git baseline commit ${BASELINE_SHORT_SHA}`
      );
      continue;
    }
    const actualHash = sha256(buf);
    if (actualHash !== entry.sha256) {
      errors.push(
        `SHA-256 mismatch against git ${BASELINE_SHORT_SHA} for ${entry.path}`
      );
    }
    if (typeof entry.bytes === "number" && buf.length !== entry.bytes) {
      errors.push(
        `Byte length mismatch against git ${BASELINE_SHORT_SHA} for ${entry.path}`
      );
    }
  }

  return uniquePaths.length;
}

function verifySnapshotIntegrity(snapshot, errors) {
  if (snapshot.baselineCommit !== BASELINE_COMMIT) {
    errors.push(
      `Unexpected baselineCommit ${snapshot.baselineCommit} (expected ${BASELINE_COMMIT})`
    );
  }

  const failure = snapshot.untouchedFailureFixture;
  if (
    !(
      failure.missingRegistryItems.includes("tabs") &&
      failure.missingRegistryItems.includes("toast")
    )
  ) {
    errors.push(
      "untouchedFailureFixture must record missing tabs and toast items"
    );
  }
  if (!failure.utf8BinaryTransportBug.readsAllFilesAsUtf8) {
    errors.push(
      "untouchedFailureFixture must record UTF-8 binary read bug in lib/package.ts"
    );
  }
  for (const sample of failure.utf8BinaryTransportBug.buttonBinarySamples) {
    if (!sample.corrupted || sample.replacementChars === 0) {
      errors.push(
        `Expected UTF-8 corruption proof for ${sample.path} in untouchedFailureFixture`
      );
    }
  }

  const coexistence = snapshot.coexistenceFixture;
  if (coexistence.sourceFiles.length !== LEGACY_COMPONENT_SLUGS.length) {
    errors.push(
      `coexistenceFixture has ${coexistence.sourceFiles.length} source files (expected ${LEGACY_COMPONENT_SLUGS.length})`
    );
  }

  return verifyGitHashes(snapshot, errors);
}

function checkWc2Rule(relFile, rule, legacySets, errors) {
  for (const className of rule.classes) {
    if (legacySets.classes.has(className)) {
      errors.push(
        `[wc2 collision] ${relFile} rule "${rule.selector}" reuses legacy v1 class ".${className}"`
      );
    }
  }
  for (const prop of rule.customProps) {
    if (legacySets.customProps.has(prop)) {
      errors.push(
        `[wc2 collision] ${relFile} rule "${rule.selector}" reuses legacy v1 custom property "${prop}"`
      );
    }
  }
  for (const token of rule.animationTokens) {
    if (legacySets.keyframes.has(token)) {
      errors.push(
        `[wc2 collision] ${relFile} rule "${rule.selector}" references legacy v1 @keyframes "${token}"`
      );
    }
  }
}

function checkWc2StyleFile(relFile, fullPath, legacySets, errors) {
  const inspected = inspectCssRulesWithPostcss(
    readFileSync(fullPath, "utf8"),
    relFile
  );

  for (const entry of inspected.remoteUrls) {
    if (relFile.startsWith("v2/") && artURL.test(entry.url)) {
      continue;
    }
    errors.push(
      `[network ban] ${relFile} ${entry.location} contains forbidden remote URL "${entry.url}"`
    );
  }

  if (inspected.wc2Rules.length === 0) {
    return 0;
  }

  for (const rule of inspected.wc2Rules) {
    checkWc2Rule(relFile, rule, legacySets, errors);
  }

  const isDedicatedWc2Sheet =
    relFile.startsWith("wc2") ||
    inspected.wc2Rules.length === inspected.totalRules;
  if (isDedicatedWc2Sheet) {
    for (const keyframe of inspected.keyframes) {
      if (legacySets.keyframes.has(keyframe)) {
        errors.push(
          `[wc2 collision] ${relFile} reuses legacy v1 @keyframes "${keyframe}"`
        );
      }
    }
  }

  return inspected.wc2Rules.length;
}

function verifyWc2CoexistenceContract(snapshot, errors) {
  const stylesDir = join(REPO_ROOT, "components/ui/warcraftcn/styles");
  if (!existsSync(stylesDir)) {
    return 0;
  }

  const legacySets = {
    classes: new Set(
      snapshot.coexistenceFixture.monolithStylesheet.classNames.filter(
        (name) => !HOST_THEME_CLASSES.has(name)
      )
    ),
    keyframes: new Set(
      snapshot.coexistenceFixture.monolithStylesheet.keyframes
    ),
    customProps: new Set(
      snapshot.coexistenceFixture.monolithStylesheet.customProperties
    ),
  };

  const cssFiles = listFilesRecursive(stylesDir).filter(
    (file) => file.endsWith(".css") && file !== "warcraft.css"
  );
  let wc2RulesChecked = 0;

  for (const relFile of cssFiles) {
    wc2RulesChecked += checkWc2StyleFile(
      relFile,
      join(stylesDir, relFile),
      legacySets,
      errors
    );
  }

  return wc2RulesChecked;
}

function verifyMigrationContract() {
  const snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8"));
  const errors = [];

  const verifiedGitFiles = verifySnapshotIntegrity(snapshot, errors);
  const wc2RulesChecked = verifyWc2CoexistenceContract(snapshot, errors);

  if (errors.length > 0) {
    console.error(
      `Migration contract check failed with ${errors.length} error(s):`
    );
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.log(
    `Migration contract OK: verified ${verifiedGitFiles} git ${BASELINE_SHORT_SHA} file hashes (${snapshot.coexistenceFixture.sourceFiles.length} v1 sources, ${snapshot.coexistenceFixture.assets.length} v1 assets, ${snapshot.coexistenceFixture.monolithStylesheet.classNames.length} legacy selectors) and ${wc2RulesChecked} wc2 rules.`
  );
}

if (process.argv.includes("--write")) {
  const snapshot = buildBaselineSnapshot();
  writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
  formatWithLocalBiome(REPO_ROOT, SNAPSHOT_PATH);
  console.log(
    `Wrote ${SNAPSHOT_PATH} (${snapshot.coexistenceFixture.sourceFiles.length} components, ${snapshot.coexistenceFixture.assets.length} assets from ${BASELINE_SHORT_SHA}).`
  );
} else {
  verifyMigrationContract();
}
