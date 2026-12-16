import Head from "next/head";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card, CardTitle } from "@/components/ui/warcraftcn/card";

import { getStaticProps as previewPaint } from "./human";

export function getStaticProps() {
  return previewPaint();
}

const states = ["rest", "hover", "press", "selected", "focus", "disabled"];

export default function NightElfPilot({ paint }: { paint: string }) {
  return (
    <main
      className="scheme-dark min-h-screen bg-[#111618] px-5 py-12 text-(--wc2-body) [font-family:var(--wc2-prose)]"
      data-wc2-race="night-elf"
      data-wc2-theme="dark"
    >
      <Head>
        <title>Night Elf · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <style>{paint}</style>
      <section
        aria-label="Button states"
        className="mx-auto grid max-w-[690px] gap-6"
        inert
      >
        {states.map((state) => (
          <div
            className="flex flex-wrap items-center justify-center gap-6 sm:justify-between"
            key={state}
          >
            <span className="w-full text-center capitalize sm:w-16 sm:text-left">
              {state}
            </span>
            <Button
              art="v2"
              data-feedback={state}
              disabled={state === "disabled"}
              faction="night-elf"
            >
              Recruit
            </Button>
            <Button
              art="v2"
              data-feedback={state}
              disabled={state === "disabled"}
            >
              Requisition lumber for the northern keep
            </Button>
          </div>
        ))}
      </section>
      <section
        aria-label="Keep cards"
        className="mx-auto mt-14 grid max-w-[690px] gap-12"
      >
        <Card art="v2">
          <CardTitle>The moonwell</CardTitle>
          <p>
            Three wisps guard the spring. At dusk, send a scout along the ridge
            to light the path through the forest.
          </p>
        </Card>
        <Card art="v2" faction="elf" tile="paper">
          <CardTitle>Orders for the sentinels</CardTitle>
          <p>
            Follow the river north until the trail divides. Leave a lookout at
            the crossing and return before dawn.
          </p>
        </Card>
      </section>
    </main>
  );
}
