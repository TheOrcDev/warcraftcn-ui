import { readFileSync } from "node:fs";
import Head from "next/head";
import { useRouter } from "next/router";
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
    .replaceAll("https://www.warcraftcn.com/art/v2/", "/art/v2/");
  return { props: { paint } };
}

const button = { art: "v2", type: "button" } as const;
const states = ["Rest", "Hover", "Pressed", "Selected", "Disabled", "Focus"];

function Commands() {
  return (
    <section
      aria-label="Button states"
      className="mx-3 mt-10 mb-16 grid grid-cols-2 gap-x-9 gap-y-6 text-[#afbdd2] min-[560px]:grid-cols-3 min-[960px]:grid-cols-6"
      inert
    >
      {states.map((state) => (
        <div className="grid justify-items-center gap-4" key={state}>
          <h2>{state}</h2>
          {(["default", "frame"] as const).map((variant) => (
            <Button
              {...button}
              data-feedback={
                state === "Pressed" ? "press" : state.toLowerCase()
              }
              disabled={state === "Disabled"}
              key={variant}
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
  const quest = tracking
    ? "Tracking the North Pass"
    : "Track the North Pass quest";
  return (
    <section
      aria-label="Keep cards"
      className={`${styles.cards} mx-auto grid max-w-[580px] gap-x-10 gap-y-15 min-[960px]:max-w-none min-[960px]:grid-cols-2`}
    >
      {(["stone", "paper"] as const).map((tile) => {
        const paper = tile === "paper";
        return (
          <Card art="v2" key={tile} tile={tile}>
            <h2 className="wc2-plaque">{paper ? "Quest Log" : "Barracks"}</h2>
            <CardTitle>{paper ? "The North Pass" : "Town Guard"}</CardTitle>
            <CardContent>
              {paper
                ? "The watchfires have gone dark. Send the guard to the pass and light the beacons before nightfall."
                : "Train a company of six guards to hold the northern gate until the caravans return."}
            </CardContent>
            <div aria-hidden="true" className="wc2-divider" />
            <p
              aria-live="polite"
              className="flex items-center justify-between gap-2 font-medium"
            >
              <span>{paper ? "Muster the guard" : "Guards on duty"}</span>
              <strong className={styles.count}>{guards} / 6</strong>
            </p>
            <CardFooter className="mt-auto justify-center gap-6 pt-3">
              {!paper && (
                <Button
                  {...button}
                  disabled={!guards}
                  onClick={() => setGuards(guards - 1)}
                >
                  Dismiss
                </Button>
              )}
              <Button
                {...button}
                aria-pressed={paper ? tracking : undefined}
                disabled={!paper && guards === 6}
                onClick={
                  paper
                    ? () => setTracking(!tracking)
                    : () => setGuards(guards + 1)
                }
                variant="frame"
              >
                {paper ? quest : "Train guard"}
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </section>
  );
}

export default function HumanPilot({ paint }: { paint: string }) {
  const { race } = useRouter().query;
  if (race === "orc" || race === "night-elf" || race === "undead") {
    return (
      <>
        <Button {...button} faction={race}>
          Train
        </Button>
        <Card art="v2" data-wc2-race={race}>
          Keep
        </Card>
      </>
    );
  }
  return (
    <main
      className={`${styles.pilot} scheme-dark min-h-screen bg-[#0b1018] text-(--wc2-body)`}
      data-wc2-race="human"
      data-wc2-theme="dark"
    >
      <Head>
        <title>Human Kingdom · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <style>{paint}</style>
      <header
        className={`${styles.title} flex items-center justify-center gap-6 text-center text-[#efd096]`}
      >
        <div aria-hidden="true" className="wc2-divider hidden sm:block" />
        <h1>Human Kingdom</h1>
        <div aria-hidden="true" className="wc2-divider hidden sm:block" />
      </header>
      <Commands />
      <Keep />
    </main>
  );
}
