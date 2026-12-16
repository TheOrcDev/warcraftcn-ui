import { source } from "@/lib/source";

export const revalidate = false;

export function GET() {
  const lines: string[] = [];
  lines.push("# Documentation");
  lines.push("");
  const pages = source
    .getPages()
    .toSorted((a, b) => a.url.localeCompare(b.url));
  for (const page of pages) {
    lines.push(`- [${page.data.title}](${page.url}): ${page.data.description}`);
  }
  return new Response(lines.join("\n"));
}
