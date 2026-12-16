import Head from "next/head";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card, CardTitle } from "@/components/ui/warcraftcn/card";

const locations = {
  "night-elf": ["Night Elf", "The moonwell", "Three wisps guard the spring."],
  orc: ["Orc", "The northern watch", "Three sentries guard the pass."],
  undead: ["Undead", "The watchtower", "Three sentries guard the tower."],
} as const;

const states = ["rest", "hover", "press", "selected", "focus", "disabled"];

export function TierOnePreview({
  paint,
  race,
}: {
  paint: string;
  race: keyof typeof locations;
}) {
  const [name, title, lead] = locations[race];
  return (
    <main
      className="scheme-dark min-h-screen bg-[#111618] px-5 py-12 text-(--wc2-body) [font-family:var(--wc2-prose)]"
      data-wc2-race={race}
      data-wc2-theme="dark"
    >
      <Head>
        <title>{name} · warcraftcn</title>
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
              faction={race}
              variant="frame"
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
          <h2 className="wc2-plaque mx-auto w-full max-w-[336px] text-center text-(--wc2-label) [font:1.1rem/40px_var(--wc2-command)]">
            {title}
          </h2>
          <p>
            {lead} At dusk, send a scout along the ridge to light the path
            through the forest.
          </p>
        </Card>
        <Card
          art="v2"
          faction={race === "night-elf" ? "elf" : race}
          tile="paper"
        >
          <CardTitle className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={
                race === "undead"
                  ? "h-[41px] w-[42px] shrink-0"
                  : "size-10 shrink-0"
              }
              style={{
                background:
                  race === "orc"
                    ? "var(--wc2-orn-chain) center / auto 40px no-repeat"
                    : "var(--wc2-orn-badge) center no-repeat",
              }}
            />
            Orders for the sentinels
          </CardTitle>
          <div aria-hidden="true" className="wc2-divider" />
          <p>
            Follow the river north until the trail divides. Leave a lookout at
            the crossing and return before dawn.
          </p>
        </Card>
      </section>
    </main>
  );
}
