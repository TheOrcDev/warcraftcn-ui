import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import postcss from "postcss";
import ts from "typescript";

export const BASELINE_COMMIT = "67dfa8e30442ae042b3d63030c17cb00590542ff";
export const BASELINE_SHORT_SHA = "67dfa8e";

export const LEGACY_COMPONENTS = [
  { slug: "accordion", rebuildPhase: 2, lane: "C", issue: 6, rebuilt: false },
  { slug: "avatar", rebuildPhase: 2, lane: "C", issue: null, rebuilt: false },
  { slug: "badge", rebuildPhase: 2, lane: "A", issue: null, rebuilt: false },
  { slug: "button", rebuildPhase: 1, lane: "A", issue: null, rebuilt: false },
  { slug: "card", rebuildPhase: 1, lane: "C", issue: null, rebuilt: false },
  { slug: "checkbox", rebuildPhase: 2, lane: "A", issue: null, rebuilt: false },
  { slug: "cursor", rebuildPhase: 2, lane: "B", issue: null, rebuilt: false },
  {
    slug: "dropdown-menu",
    rebuildPhase: 2,
    lane: "D",
    issue: 2,
    rebuilt: false,
  },
  { slug: "input", rebuildPhase: 2, lane: "B", issue: null, rebuilt: false },
  { slug: "label", rebuildPhase: 2, lane: "B", issue: null, rebuilt: false },
  {
    slug: "pagination",
    rebuildPhase: 2,
    lane: "A",
    issue: null,
    rebuilt: false,
  },
  {
    slug: "radio-group",
    rebuildPhase: 2,
    lane: "D",
    issue: 37,
    rebuilt: false,
  },
  { slug: "skeleton", rebuildPhase: 2, lane: "C", issue: null, rebuilt: false },
  { slug: "spinner", rebuildPhase: 2, lane: "D", issue: null, rebuilt: false },
  { slug: "tabs", rebuildPhase: 1, lane: "D", issue: null, rebuilt: false },
  {
    slug: "textarea",
    rebuildPhase: 1,
    lane: "B",
    issue: 58,
    rebuilt: false,
  },
  { slug: "toast", rebuildPhase: 2, lane: "C", issue: null, rebuilt: false },
  { slug: "tooltip", rebuildPhase: 2, lane: "B", issue: null, rebuilt: false },
];

export const LEGACY_COMPONENT_SLUGS = LEGACY_COMPONENTS.map(
  (entry) => entry.slug
);

export const HOST_THEME_CLASSES = new Set(["dark", "light"]);

const CSS_CLASS_RE = /\.([a-zA-Z_][a-zA-Z0-9_-]*)/g;
const CSS_KEYFRAME_RE = /@keyframes\s+([a-zA-Z_][a-zA-Z0-9_-]*)/g;
const CSS_CUSTOM_PROP_DEF_RE = /(--[a-zA-Z0-9_-]+)\s*:/g;
const CSS_REMOTE_URL_RE = /https?:\/\/[^\s"'()]+/g;
const CSS_COMMENT_RE = /\/\*[\s\S]*?\*\//g;
const CSS_URL_CONTENT_RE = /url\(([^)]+)\)/g;
const NON_NETWORK_URLS = new Set(["http://www.w3.org/2000/svg"]);
const WC2_SELECTOR_RE = /\.wc2(?:\b|_)|\[data-wc2/;
const ANIMATION_NAME_TOKEN_RE = /[a-zA-Z_-][a-zA-Z0-9_-]*/g;

export function sha256(bufferOrString) {
  return createHash("sha256").update(bufferOrString).digest("hex");
}

function hasExportModifier(node) {
  return (
    Array.isArray(node.modifiers) &&
    node.modifiers.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
  );
}

function addSpecifierExports(node, valueExports, typeExports) {
  if (!(node.exportClause && ts.isNamedExports(node.exportClause))) {
    return;
  }
  for (const element of node.exportClause.elements) {
    const exportedName = element.name.text;
    if (node.isTypeOnly || element.isTypeOnly) {
      typeExports.add(exportedName);
    } else {
      valueExports.add(exportedName);
    }
  }
}

function addDeclarationExports(node, valueExports, typeExports) {
  if (!hasExportModifier(node)) {
    return;
  }
  if (ts.isFunctionDeclaration(node) && node.name) {
    valueExports.add(node.name.text);
    return;
  }
  if (ts.isVariableStatement(node)) {
    for (const decl of node.declarationList.declarations) {
      if (ts.isIdentifier(decl.name)) {
        valueExports.add(decl.name.text);
      }
    }
    return;
  }
  if (
    (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) &&
    node.name
  ) {
    typeExports.add(node.name.text);
  }
}

function detectSlotOrAsChildAst(sourceFile) {
  let found = false;

  function visit(node) {
    if (found) {
      return;
    }
    if (
      ts.isIdentifier(node) &&
      (node.text === "asChild" || node.text === "Slot")
    ) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return found;
}

export function extractComponentApi(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

  const valueExports = new Set();
  const typeExports = new Set();
  const imports = [];
  const cssImports = [];

  for (const statement of sourceFile.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const specifier = statement.moduleSpecifier.text;
      if (specifier.endsWith(".css")) {
        cssImports.push(specifier);
      } else {
        imports.push(specifier);
      }
      continue;
    }

    if (ts.isExportDeclaration(statement)) {
      addSpecifierExports(statement, valueExports, typeExports);
      continue;
    }

    addDeclarationExports(statement, valueExports, typeExports);
  }

  return {
    valueExports: [...valueExports].sort(),
    typeExports: [...typeExports].sort(),
    imports: [...new Set(imports)].sort(),
    cssImports: [...new Set(cssImports)].sort(),
    usesForwardRef: sourceText.includes("forwardRef"),
    usesSlotOrAsChild: detectSlotOrAsChildAst(sourceFile),
    hasUseClient:
      sourceText.trimStart().startsWith('"use client"') ||
      sourceText.trimStart().startsWith("'use client'"),
  };
}

export function extractRemoteUrls(text) {
  const remoteUrls = new Set();
  for (const match of text.matchAll(CSS_REMOTE_URL_RE)) {
    if (!NON_NETWORK_URLS.has(match[0])) {
      remoteUrls.add(match[0]);
    }
  }
  return [...remoteUrls].sort();
}

export function extractCssContract(cssText) {
  const withoutComments = cssText.replace(CSS_COMMENT_RE, "");
  const remoteUrls = extractRemoteUrls(withoutComments);
  const withoutUrls = withoutComments.replace(CSS_URL_CONTENT_RE, "url()");

  const classNames = new Set();
  for (const match of withoutUrls.matchAll(CSS_CLASS_RE)) {
    if (!HOST_THEME_CLASSES.has(match[1])) {
      classNames.add(match[1]);
    }
  }

  const keyframes = new Set();
  for (const match of withoutUrls.matchAll(CSS_KEYFRAME_RE)) {
    keyframes.add(match[1]);
  }

  const customProperties = new Set();
  for (const match of withoutUrls.matchAll(CSS_CUSTOM_PROP_DEF_RE)) {
    customProperties.add(match[1]);
  }

  return {
    classNames: [...classNames].sort(),
    keyframes: [...keyframes].sort(),
    customProperties: [...customProperties].sort(),
    remoteUrls,
  };
}

function describeCssContainer(node) {
  if (!node) {
    return "root";
  }
  if (node.type === "rule") {
    return `rule "${node.selector}"`;
  }
  if (node.type === "atrule") {
    return `@${node.name}${node.params ? ` ${node.params}` : ""}`;
  }
  return node.type;
}

export function inspectCssRulesWithPostcss(cssText, from = "style.css") {
  const root = postcss.parse(cssText, { from });
  const wc2Rules = [];
  const keyframes = [];
  const remoteUrls = [];
  let totalRules = 0;

  root.walkAtRules("import", (atRule) => {
    for (const url of extractRemoteUrls(atRule.params)) {
      remoteUrls.push({ location: `@import ${atRule.params}`, url });
    }
  });

  root.walkAtRules("keyframes", (atRule) => {
    keyframes.push(atRule.params.trim());
  });

  root.walkDecls((decl) => {
    for (const url of extractRemoteUrls(decl.value)) {
      remoteUrls.push({
        location: `${describeCssContainer(decl.parent)} (${decl.prop})`,
        url,
      });
    }
  });

  root.walkRules((rule) => {
    if (
      rule.parent?.type === "atrule" &&
      rule.parent.name.toLowerCase().endsWith("keyframes")
    ) {
      return;
    }
    totalRules += 1;
    const customProps = [];
    const animationTokens = [];
    rule.walkDecls((decl) => {
      if (decl.prop.startsWith("--")) {
        customProps.push(decl.prop);
      }
      if (decl.prop === "animation" || decl.prop === "animation-name") {
        for (const match of decl.value.matchAll(ANIMATION_NAME_TOKEN_RE)) {
          animationTokens.push(match[0]);
        }
      }
    });

    const selectorChain = [rule.selector];
    for (let p = rule.parent; p; p = p.parent) {
      if (p.type === "rule") {
        selectorChain.unshift(p.selector);
      }
    }
    const fullSelector = selectorChain.join(" ");

    const isWc2Rule =
      WC2_SELECTOR_RE.test(fullSelector) ||
      customProps.some((prop) => prop.startsWith("--wc2-"));

    if (!isWc2Rule) {
      return;
    }

    const classes = [];
    for (const match of fullSelector.matchAll(CSS_CLASS_RE)) {
      if (!HOST_THEME_CLASSES.has(match[1])) {
        classes.push(match[1]);
      }
    }

    wc2Rules.push({
      selector: fullSelector,
      classes: [...new Set(classes)].sort(),
      customProps: [...new Set(customProps)].sort(),
      animationTokens: [...new Set(animationTokens)].sort(),
    });
  });

  return {
    totalRules,
    wc2Rules,
    keyframes: [...new Set(keyframes)].sort(),
    remoteUrls,
  };
}

export function listFilesRecursive(dirPath, rootDir = dirPath) {
  if (!existsSync(dirPath)) {
    return [];
  }
  const results = [];
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath, rootDir));
    } else if (entry.isFile()) {
      results.push(relative(rootDir, fullPath).replaceAll("\\", "/"));
    }
  }
  return results.sort();
}

export function listLibraryComponentFiles(repoRoot) {
  const libDir = join(repoRoot, "components/ui/warcraftcn");
  if (!existsSync(libDir)) {
    return [];
  }
  return readdirSync(libDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && extname(entry.name) === ".tsx")
    .map((entry) => ({
      slug: basename(entry.name, ".tsx"),
      path: `components/ui/warcraftcn/${entry.name}`,
      source: readFileSync(join(libDir, entry.name), "utf8"),
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function discoverComponentSlugs(repoRoot) {
  const slugs = new Set(LEGACY_COMPONENT_SLUGS);

  const registryPath = join(repoRoot, "registry.json");
  if (existsSync(registryPath)) {
    const registry = JSON.parse(readFileSync(registryPath, "utf8"));
    for (const item of registry.items ?? []) {
      if (item.type === "registry:ui" && typeof item.name === "string") {
        slugs.add(item.name);
      }
    }
  }

  for (const entry of listLibraryComponentFiles(repoRoot)) {
    slugs.add(entry.slug);
  }

  return [...slugs].sort();
}

export function formatWithLocalBiome(repoRoot, filePath) {
  const biomeBin = join(repoRoot, "node_modules/.bin/biome");
  if (!existsSync(biomeBin)) {
    return;
  }
  execFileSync(biomeBin, ["format", "--write", filePath], {
    cwd: repoRoot,
    stdio: "ignore",
  });
}
