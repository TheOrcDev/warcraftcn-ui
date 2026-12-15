import { samples } from "@/.source/rebuild";

const pilots: Record<string, [string, string]> = {
  button: ["key", "enamel"],
  textarea: ["well", "grain"],
  card: ["keep", "stone"],
  tabs: ["tab", "enamel"],
};

// Static material samples until each component's own fixture lands.
export function Sample({
  slug,
  decorative,
}: {
  slug: string;
  decorative?: boolean;
}) {
  const Fixture = samples[slug]?.default;
  if (Fixture) {
    return decorative ? (
      <div inert>
        <Fixture />
      </div>
    ) : (
      <Fixture />
    );
  }
  const [recipe, tile] = pilots[slug] ?? [];
  return (
    <span
      aria-hidden={decorative}
      className="wc2-frame relative block min-h-24 after:hidden"
      data-recipe={recipe}
      data-rule="base"
      data-tile={tile}
    >
      <span aria-hidden="true" className="wc2-face absolute" />
      <span className="absolute inset-0 place-items-center bg-neutral-800 font-mono text-neutral-300 text-sm [display:var(--wc2-pending,grid)]">
        Art pending
      </span>
    </span>
  );
}
