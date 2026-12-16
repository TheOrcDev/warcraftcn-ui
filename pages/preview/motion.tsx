import Head from "next/head";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card } from "@/components/ui/warcraftcn/card";
import { getStaticProps as previewPaint } from "./human";

export function getStaticProps() {
  return previewPaint();
}

const kits = {
  human: "Human",
  orc: "Orc",
  "night-elf": "Night Elf",
  undead: "Undead",
};
const cues: Record<string, string> = {
  human: "Watch the inner shade lift.",
  orc: "Iron and rawhide stay still.",
  "night-elf": "Watch the two leaf sprays sway.",
  undead: "Watch the cloth swing from its rod.",
};
const actions = ["Recruit", "Send scout"];

export default function Motion({ paint }: { paint: string }) {
  const [race, setRace] = useState("human");
  const [paper, setPaper] = useState(false);
  const [light, setLight] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [selected, setSelected] = useState("");
  const [replay, setReplay] = useState(false);
  const replayState = replay ? "hover" : undefined;
  useEffect(() => {
    if (!replay) {
      return;
    }
    const id = setTimeout(() => setReplay(false), 2200);
    return () => clearTimeout(id);
  }, [replay]);
  return (
    <main
      className={`min-h-screen px-4 py-8 sm:py-[10vh] ${light ? "scheme-light bg-[#f7f4ed] text-[#29241e]" : "scheme-dark bg-[#101418] text-[#f1e8d7]"}`}
      data-wc2-race={race}
      data-wc2-theme={light ? "light" : "dark"}
    >
      <Head>
        <title>Button and Card motion · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <style>{paint}</style>
      <div className="mx-auto max-w-[660px] text-center [font-family:var(--wc2-prose)]">
        <h1 className="text-sm uppercase tracking-[.19em]">
          Warcraftcn · Button and Card motion
        </h1>
        <div className="my-4 flex flex-wrap justify-evenly text-lg">
          {Object.entries(kits).map(([id, name]) => (
            <button
              aria-pressed={race === id}
              className="min-h-11 cursor-pointer px-1 underline-offset-8 aria-pressed:font-bold aria-pressed:underline"
              key={id}
              onClick={() => {
                setRace(id);
                setReplay(false);
                setSelected("");
              }}
              type="button"
            >
              {name}
            </button>
          ))}
        </div>
        <Card
          art="v2"
          className="items-center gap-5 py-10"
          key={race}
          tile={paper ? "paper" : "stone"}
        >
          <h2 className="wc2-plaque w-full max-w-[310px] text-(--wc2-label) [font:1.15rem/40px_var(--wc2-command)]">
            War council
          </h2>
          <div className="flex flex-wrap justify-center gap-9 py-3">
            {actions.map((action, i) => (
              <div
                className="grid w-44 justify-items-center gap-5"
                key={action}
              >
                <span className="text-sm uppercase tracking-widest">
                  {i ? "Crest" : "Key"}
                </span>
                <Button
                  aria-pressed={selected === action}
                  art="v2"
                  className="select-none"
                  data-feedback={replayState}
                  disabled={disabled}
                  onClick={() => {
                    setReplay(false);
                    setSelected(selected === action ? "" : action);
                  }}
                  type="button"
                  variant={i ? "frame" : "default"}
                >
                  {action}
                </Button>
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="wc2-divider w-full max-w-96" />
          <p>
            Hold to press. Tap to select or clear.
            <br />
            {cues[race]}
          </p>
        </Card>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 text-lg">
          <button
            className="min-h-11 w-28 cursor-pointer underline underline-offset-4 disabled:opacity-60"
            disabled={disabled || replay}
            onClick={() => {
              setSelected("");
              setReplay(true);
            }}
            type="button"
          >
            {replay ? "Replaying…" : "Replay hover"}
          </button>
          <label className="flex min-h-11 items-center gap-2">
            <input
              checked={paper}
              onChange={() => setPaper(!paper)}
              type="checkbox"
            />
            Paper
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              checked={disabled}
              onChange={() => {
                setReplay(false);
                setDisabled(!disabled);
              }}
              type="checkbox"
            />
            Disabled
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              checked={light}
              onChange={() => setLight(!light)}
              type="checkbox"
            />
            Light page
          </label>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-8">
          <Button art="v2" disabled>
            Disabled Key
          </Button>
          <Button art="v2" disabled variant="frame">
            Disabled Crest
          </Button>
        </div>
      </div>
    </main>
  );
}
