import { readFileSync } from "node:fs";
import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card, CardTitle } from "@/components/ui/warcraftcn/card";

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
  const train = () => setGuards(guards + 1);
  const dismiss = () => setGuards(guards - 1);
  const track = () => setTracking(!tracking);
  const quest = tracking
    ? "Tracking the North Pass"
    : "Track the North Pass quest";
  return (
    <section
      aria-label="Keep cards"
      className="mx-auto grid max-w-[580px] gap-x-10 gap-y-15 min-[960px]:max-w-none min-[960px]:grid-cols-2"
    >
      {(["stone", "paper"] as const).map((tile) => {
        const paper = tile === "paper";
        return (
          <Card
            art="v2"
            className="px-[clamp(36px,4vw,60px)] pt-15 pb-12"
            key={tile}
            tile={tile}
          >
            <h2 className="wc2-plaque absolute inset-x-0 -top-2.5 mx-auto w-[min(250px,74%)] text-center text-(--wc2-label) [font:1.2rem/40px_var(--wc2-command)]">
              {paper ? "Quest Log" : "Barracks"}
            </h2>
            <CardTitle
              className="pl-12 text-[1.85rem] leading-[44px]"
              style={{
                background: paper
                  ? "var(--wc2-orn-clasp) left center / 39px 40px no-repeat"
                  : "var(--wc2-orn-shield) left center / 32px 40px no-repeat",
              }}
            >
              {paper ? "The North Pass" : "Town Guard"}
            </CardTitle>
            <p>
              {paper
                ? "The watchfires have gone dark. Send the guard to the pass and light the beacons before nightfall."
                : "Train a company of six guards to hold the northern gate until the caravans return."}
            </p>
            <div aria-hidden="true" className="wc2-divider" />
            <p
              aria-live="polite"
              className="flex items-center justify-between gap-2 font-medium"
            >
              <span>{paper ? "Muster the guard" : "Guards on duty"}</span>
              <strong className="text-(--wc2-card-heading) [font:1.25rem_var(--wc2-command)]">
                {guards} / 6
              </strong>
            </p>
            <footer className="mt-auto flex flex-wrap justify-center gap-6 pt-3">
              {!paper && (
                <Button {...button} disabled={!guards} onClick={dismiss}>
                  Dismiss
                </Button>
              )}
              <Button
                {...button}
                aria-pressed={paper ? tracking : undefined}
                disabled={!paper && guards === 6}
                onClick={paper ? track : train}
                variant="frame"
              >
                {paper ? quest : "Train guard"}
              </Button>
            </footer>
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
        <Button {...button} aria-label="Train" faction={race} />
        <Card art="v2" data-wc2-race={race} />
        <div data-wc2-race={race}>
          <Button {...button}>Train</Button>
          <Card art="v2">Keep</Card>
        </div>
      </>
    );
  }
  return (
    <main
      className="scheme-dark min-h-screen bg-[#0b1018] px-[max(20px,(100%-1120px)/2)] py-[clamp(32px,6vh,80px)] text-(--wc2-body) [font-family:var(--wc2-prose)]"
      data-wc2-race="human"
      data-wc2-theme="dark"
    >
      <Head>
        <title>Human Kingdom · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <style>{paint}</style>
      <header className="flex items-center justify-center gap-6 text-center text-[#efd096] [font:700_clamp(26px,4vw,42px)/1.2_var(--wc2-display)] [&>div]:w-[min(17vw,184px)]">
        <div aria-hidden="true" className="wc2-divider hidden sm:block" />
        <h1>Human Kingdom</h1>
        <div aria-hidden="true" className="wc2-divider hidden sm:block" />
      </header>
      <Commands />
      <Keep />
    </main>
  );
}
