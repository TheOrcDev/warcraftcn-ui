import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { samples } from "@/.source/rebuild";
import { Sample } from "@/components/rebuild-sample";
import { catalog, kits, phases, resolveRace } from "@/lib/rebuild";

// Render the query-selected kit on the first paint. Shallow navigation updates it live.
export function getServerSideProps() {
  return { props: {} };
}

export default function Rebuild() {
  const router = useRouter();
  const race = resolveRace(router.query.race);
  return (
    <>
      <Head>
        <title>Rebuild gallery · Warcraftcn</title>
        <meta content="noindex, nofollow" name="robots" />
      </Head>
      <main
        className="wc2 min-h-screen bg-(--wc2-void) text-(--wc2-body) [font-family:var(--wc2-prose)]"
        data-ready={router.isReady}
        data-wc2-race={race}
        data-wc2-theme="dark"
      >
        <header className="bg-(--wc2-deep)">
          <div className="mx-auto max-w-7xl px-6 py-12 md:px-12">
            <p className="text-(--wc2-label) text-sm uppercase tracking-[.22em] [font-family:var(--wc2-display)]">
              Warcraftcn
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
              <h1 className="text-4xl [font-family:var(--wc2-command)] md:text-6xl">
                Rebuild gallery
              </h1>
              <nav
                aria-label="Race"
                className="flex flex-wrap gap-1 bg-black/30 p-1"
              >
                {Object.entries(kits).map(([id, label]) => (
                  <Link
                    aria-current={race === id ? "page" : undefined}
                    className="flex min-h-11 items-center px-4 text-lg hover:bg-white/10 focus-visible:outline-(--wc2-focus) focus-visible:outline-2 focus-visible:outline-offset-2 aria-[current=page]:bg-(--wc2-parchment) aria-[current=page]:text-(--wc2-ink)"
                    href={`/rebuild?race=${id}`}
                    key={id}
                    shallow
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            </div>
            <p className="mt-5 text-lg">
              {catalog.length} components across {phases.length} phases. Select
              a component to preview the {kits[race]} kit.
            </p>
          </div>
        </header>
        <div className="mx-auto max-w-7xl space-y-12 px-6 py-10 md:px-12">
          {phases.map(([first], index) => (
            <section key={first}>
              <h2 className="mb-4 text-(--wc2-label) text-2xl [font-family:var(--wc2-command)]">
                Phase {index + 1}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {catalog
                  .filter((item) => item.phase === index + 1)
                  .map((item) => (
                    <li
                      className="relative flex flex-col gap-5 bg-(--wc2-obsidian) p-5 hover:bg-(--wc2-slate)"
                      key={item.slug}
                    >
                      {(index === 0 || samples[item.slug]) && (
                        <Sample decorative slug={item.slug} />
                      )}
                      <a
                        className="group after:absolute after:inset-0 focus-visible:after:outline-(--wc2-focus) focus-visible:after:outline-2 focus-visible:after:outline-offset-2"
                        href={`/preview/rebuild/${item.slug}?race=${race}`}
                      >
                        <span>
                          <span className="block text-2xl [font-family:var(--wc2-command)] group-hover:underline">
                            {item.name}
                          </span>
                          <span className="text-lg text-neutral-400">
                            {item.status}
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
