import { existsSync, readFileSync } from "node:fs";

const component = /^\/docs\/components\/([a-z-]+)$/;

export function getExample(url: string) {
  const slug = component.exec(url)?.[1];
  if (!slug) {
    return;
  }
  const file = `components/ui/warcraftcn/example/${slug}/demo.tsx`;
  if (existsSync(file)) {
    return { slug, code: readFileSync(file, "utf8") };
  }
}
