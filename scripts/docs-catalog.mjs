import { readFileSync, writeFileSync } from "node:fs";
import groups from "../config/catalog.json" with { type: "json" };

const base = "content/docs/components";
const slugs = [];
const index = [
  "---",
  "title: Components",
  "description: Browse controls, navigation, display and feedback components.",
  "---",
];

for (const [title, names] of Object.entries(groups)) {
  index.push("", `## ${title}`, "");
  for (const name of names) {
    const slug = name.toLowerCase().replaceAll(" ", "-");
    slugs.push(slug);
    index.push(`- [${name}](/docs/components/${slug})`);
  }
}

function generate(file, text) {
  const path = `${base}/${file}`;
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8") !== text) {
      throw new Error(`Run node scripts/docs-catalog.mjs to update ${path}`);
    }
  } else {
    writeFileSync(path, text);
  }
}

generate("index.mdx", `${index.join("\n")}\n`);
generate(
  "meta.json",
  `${JSON.stringify({ title: "Components", pages: ["index", ...slugs.sort()] }, null, 2)}\n`
);
