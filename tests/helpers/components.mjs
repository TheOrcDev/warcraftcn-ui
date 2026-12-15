import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import ts from "typescript";

export const BASELINE_COMMIT = "67dfa8e30442ae042b3d63030c17cb00590542ff";
export const BASELINE_SHORT_SHA = "67dfa8e";

export const LEGACY_COMPONENTS = [
  { slug: "accordion", rebuildPhase: 2, lane: "C", issue: 6 },
  { slug: "avatar", rebuildPhase: 2, lane: "C", issue: null },
  { slug: "badge", rebuildPhase: 2, lane: "A", issue: null },
  { slug: "button", rebuildPhase: 1, lane: "A", issue: null },
  { slug: "card", rebuildPhase: 1, lane: "C", issue: null },
  { slug: "checkbox", rebuildPhase: 2, lane: "A", issue: null },
  { slug: "cursor", rebuildPhase: 2, lane: "B", issue: null },
  { slug: "dropdown-menu", rebuildPhase: 2, lane: "D", issue: 2 },
  { slug: "input", rebuildPhase: 2, lane: "B", issue: null },
  { slug: "label", rebuildPhase: 2, lane: "B", issue: null },
  { slug: "pagination", rebuildPhase: 2, lane: "A", issue: null },
  { slug: "radio-group", rebuildPhase: 2, lane: "D", issue: 37 },
  { slug: "skeleton", rebuildPhase: 2, lane: "C", issue: null },
  { slug: "spinner", rebuildPhase: 2, lane: "D", issue: null },
  { slug: "tabs", rebuildPhase: 1, lane: "D", issue: null },
  { slug: "textarea", rebuildPhase: 1, lane: "B", issue: 58 },
  { slug: "toast", rebuildPhase: 2, lane: "C", issue: null },
  { slug: "tooltip", rebuildPhase: 2, lane: "B", issue: null },
];

export const LEGACY_COMPONENT_SLUGS = LEGACY_COMPONENTS.map(
  (entry) => entry.slug
);

const CSS_CLASS_RE = /\.([a-zA-Z_][a-zA-Z0-9_-]*)/g;
const CSS_KEYFRAME_RE = /@keyframes\s+([a-zA-Z_][a-zA-Z0-9_-]*)/g;
const CSS_CUSTOM_PROP_DEF_RE = /(--[a-zA-Z0-9_-]+)\s*:/g;
const CSS_REMOTE_URL_RE = /https?:\/\/[^\s"'()]+/g;
const CSS_COMMENT_RE = /\/\*[\s\S]*?\*\//g;
const CSS_URL_CONTENT_RE = /url\(([^)]+)\)/g;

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
    usesSlotOrAsChild:
      sourceText.includes("asChild") || sourceText.includes("Slot"),
    hasUseClient:
      sourceText.trimStart().startsWith('"use client"') ||
      sourceText.trimStart().startsWith("'use client'"),
  };
}

const NON_NETWORK_URLS = new Set(["http://www.w3.org/2000/svg"]);

export function extractCssContract(cssText) {
  const withoutComments = cssText.replace(CSS_COMMENT_RE, "");
  const remoteUrls = new Set();
  for (const match of withoutComments.matchAll(CSS_REMOTE_URL_RE)) {
    if (!NON_NETWORK_URLS.has(match[0])) {
      remoteUrls.add(match[0]);
    }
  }

  const withoutUrls = withoutComments.replace(CSS_URL_CONTENT_RE, "url()");

  const classNames = new Set();
  for (const match of withoutUrls.matchAll(CSS_CLASS_RE)) {
    classNames.add(match[1]);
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
    remoteUrls: [...remoteUrls].sort(),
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
