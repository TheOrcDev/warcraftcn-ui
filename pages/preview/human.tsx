import { readFileSync } from "node:fs";
import Head from "next/head";
import { useState } from "react";
import { Button } from "@/components/ui/warcraftcn/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardTitle,
} from "@/components/ui/warcraftcn/card";
import styles from "./human.module.css";

// Preview deployments serve their own hashes before the production CDN has them.
export function getStaticProps() {
  const paint = ["button", "card"]
    .map((part) =>
      readFileSync(`components/ui/warcraftcn/styles/v2/${part}.css`, "utf8")
    )
    .join("\n")
    .replaceAll("https://www.warcraftcn.com/art/v2/", "/art/v2/")
    .replaceAll(":where(", ":is(");
  return { props: { paint } };
}

const states = ["Rest", "Hover", "Pressed", "Selected", "Disabled", "Focus"];

function Commands() {
  return (
    <section
      aria-label="Button states"
      className="mx-3 mt-10 mb-16 grid grid-cols-2 gap-x-9 gap-y-6 min-[560px]:grid-cols-3 min-[960px]:grid-cols-6"
      inert
    >
      {states.map((state) => (
        <div
          className="grid justify-items-center gap-4 text-[#afbdd2]"
          key={state}
        >
          <h2>{state}</h2>
          {(["default", "frame"] as const).map((variant) => (
            <Button
              art="v2"
              data-feedback={
                state === "Pressed" ? "press" : state.toLowerCase()
              }
              disabled={state === "Disabled"}
              key={variant}
              type="button"
              variant={variant}
            >
              {variant === "frame" ? "Crest" : "Key"}
            </Button>
          ))}
        </div>
      ))}
    </section>
  );
}

function Keep() {
  const [guards, setGuards] = useState(2);
  const [tracking, setTracking] = useState(false);
  return (
    <section
      aria-label="Keep cards"
      className={`${styles.cards} mx-auto grid max-w-[580px] gap-x-10 gap-y-15 min-[960px]:max-w-none min-[960px]:grid-cols-2`}
    >
      <Card art="v2">
        <h2 className="wc2-plaque">Barracks</h2>
        <CardTitle>Town Guard</CardTitle>
        <CardContent>
          Train a company of six guards to hold the northern gate until the
          caravans return.
        </CardContent>
        <div aria-hidden="true" className="wc2-divider" />
        <p aria-live="polite" className={styles.roster}>
          <span>Guards on duty</span>
          <strong>{guards} / 6</strong>
        </p>
        <CardFooter className="mt-auto justify-center gap-6 pt-3">
          <Button
            art="v2"
            disabled={guards === 0}
            onClick={() => setGuards(guards - 1)}
            type="button"
          >
            Dismiss
          </Button>
          <Button
            art="v2"
            disabled={guards === 6}
            onClick={() => setGuards(guards + 1)}
            type="button"
            variant="frame"
          >
            Train guard
          </Button>
        </CardFooter>
      </Card>
      <Card art="v2" tile="paper">
        <h2 className="wc2-plaque">Quest Log</h2>
        <CardTitle>The North Pass</CardTitle>
        <CardContent>
          The watchfires have gone dark. Send the guard to the pass and light
          the beacons before nightfall.
        </CardContent>
        <div aria-hidden="true" className="wc2-divider" />
        <p aria-live="polite" className={styles.roster}>
          <span>{guards === 6 ? "Company ready" : "Muster the guard"}</span>
          <strong>{guards} / 6</strong>
        </p>
        <CardFooter className="mt-auto justify-center gap-6 pt-3">
          <Button
            aria-pressed={tracking}
            art="v2"
            onClick={() => setTracking(!tracking)}
            type="button"
            variant="frame"
          >
            {tracking
              ? "Tracking the North Pass"
              : "Track the North Pass quest"}
          </Button>
        </CardFooter>
      </Card>
    </section>
  );
}

export default function HumanPilot({ paint }: { paint: string }) {
  return (
    <main className={styles.pilot} data-wc2-race="human" data-wc2-theme="dark">
      <Head>
        <title>Human Kingdom · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <style>{paint}</style>
      <header className={styles.title}>
        <div aria-hidden="true" className="wc2-divider hidden sm:block" />
        <h1>Human Kingdom</h1>
        <div aria-hidden="true" className="wc2-divider hidden sm:block" />
      </header>
      <Commands />
      <Keep />
    </main>
  );
}
