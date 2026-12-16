import type { GetServerSidePropsContext } from "next";
import Head from "next/head";
import { useRouter } from "next/router";
import { Sample } from "@/components/rebuild-sample";
import { catalog, kits, resolveRace } from "@/lib/rebuild";

export function getServerSideProps({ params }: GetServerSidePropsContext) {
  const item = catalog.find((entry) => entry.slug === params?.slug);
  return item ? { props: { item } } : { notFound: true };
}

export default function Preview({ item }: { item: (typeof catalog)[number] }) {
  const { query, isReady } = useRouter();
  const race = resolveRace(query.race);
  return (
    <main
      className="wc2 grid min-h-screen place-items-center bg-(--wc2-deep) text-(--wc2-body) [font-family:var(--wc2-prose)]"
      data-ready={isReady}
      data-wc2-race={race}
      data-wc2-theme="dark"
    >
      <Head>
        <title>{item.name} · Rebuild preview</title>
        <meta content="noindex, nofollow" name="robots" />
      </Head>
      <div className="w-full max-w-2xl p-6">
        <a
          className="inline-flex min-h-11 items-center text-lg underline focus-visible:outline-(--wc2-focus) focus-visible:outline-2 focus-visible:outline-offset-2"
          href={`/rebuild?race=${race}`}
        >
          Rebuild gallery
        </a>
        <p className="mt-12 text-(--wc2-label) text-lg">
          Phase {item.phase} · {kits[race]} · {item.status}
        </p>
        <h1 className="mt-2 text-5xl [font-family:var(--wc2-command)]">
          {item.name}
        </h1>
        <div className="mt-8">
          <Sample slug={item.slug} />
        </div>
      </div>
    </main>
  );
}
