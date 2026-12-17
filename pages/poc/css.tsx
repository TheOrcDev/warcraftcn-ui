import localFont from "next/font/local";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import s from "@/poc/css-wc3ui/poc.module.css";

const command = localFont({
  src: "../../node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2",
  weight: "400",
  variable: "--poc-command",
});
const prose = localFont({
  src: "../../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2",
  weight: "400",
  variable: "--poc-prose",
});

const RACES = [
  { id: "human", name: "Human" },
  { id: "orc", name: "Orc" },
  { id: "night-elf", name: "Night Elf" },
  { id: "undead", name: "Undead" },
] as const;

type Theme = "dark" | "light";

function Label({ children }: { children: string }) {
  return <span className={s.label}>{children}</span>;
}

function Hotkeyed({ text }: { text: string }) {
  return (
    <>
      <span className={s.hotkey}>{text[0]}</span>
      {text.slice(1)}
    </>
  );
}

function ButtonStates() {
  return (
    <div className={s.cell}>
      <Label>Button states</Label>
      <div className={s.states}>
        <button className={s.btn} type="button">
          <Hotkeyed text="Options" />
        </button>
        <button
          className={s.btn}
          data-state="hover"
          tabIndex={-1}
          type="button"
        >
          <Hotkeyed text="Hover" />
        </button>
        <button
          className={s.btn}
          data-state="pressed"
          tabIndex={-1}
          type="button"
        >
          <Hotkeyed text="Pressed" />
        </button>
        <button className={s.btn} disabled type="button">
          Disabled
        </button>
      </div>
      <div className={s.framed}>
        <button className={s.btn} type="button">
          <Hotkeyed text="Single Player" />
        </button>
      </div>
      <Label>Framed (main menu) variant, live</Label>
    </div>
  );
}

function Panel({ race }: { race: string }) {
  return (
    <div className={s.cell}>
      <Label>Panel frame</Label>
      <div className={s.panel}>
        <span aria-hidden className={s.corner} data-c="tl" />
        <span aria-hidden className={s.corner} data-c="tr" />
        <span aria-hidden className={s.corner} data-c="bl" />
        <span aria-hidden className={s.corner} data-c="br" />
        <span aria-hidden className={s.strap} data-s="t" />
        <span aria-hidden className={s.strap} data-s="b" />
        <h3 className={s.panelTitle}>Game Options</h3>
        <p>
          The {race} frame band, corners and bevels are drawn with gradients, a
          CSS mask, clip-path and SVG noise. No image files.
        </p>
      </div>
    </div>
  );
}

function SwordIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path
        d="M4 20l3-1 9-9 1-4-4 1-9 9-1 3 1 1z"
        fill="#e8e8ec"
        stroke="#222"
        strokeWidth=".8"
      />
      <path d="M4 15l5 5M3 21l2-2" stroke="#7a5208" strokeWidth="2" />
    </svg>
  );
}

function TooltipCard() {
  return (
    <div className={s.cell}>
      <Label>Card (tooltip)</Label>
      <article className={s.card}>
        <div className={s.cardHead}>
          <span className={s.icon}>
            <SwordIcon />
          </span>
          <h3 className={s.cardTitle}>Train Footsoldier</h3>
          <span className={s.badge}>F</span>
        </div>
        <div aria-hidden className={s.divider} />
        <p>Sturdy frontline infantry. Holds the line while casters work.</p>
        <div className={s.costs}>
          <span className={s.cost}>
            <i aria-hidden className={s.coin} />
            135
          </span>
          <span className={s.cost}>
            <i aria-hidden className={s.wood} />0
          </span>
          <span className={s.cost}>
            <i aria-hidden className={s.food} />2
          </span>
        </div>
      </article>
      <Label>Bars (bonus)</Label>
      <div className={s.bar} style={{ "--v": "64%" } as React.CSSProperties}>
        <span>416 / 650</span>
      </div>
      <div
        className={s.bar}
        data-kind="mana"
        style={{ "--v": "36%" } as React.CSSProperties}
      >
        <span>108 / 300</span>
      </div>
    </div>
  );
}

export default function PocCssPage() {
  const { query, isReady } = useRouter();
  const [theme, setTheme] = useState<Theme>("dark");
  const [only, setOnly] = useState<string | null>(null);
  const still = query.still === "1";

  useEffect(() => {
    if (!isReady) {
      return;
    }
    if (query.theme === "light") {
      setTheme("light");
    }
    const race = String(query.race ?? "");
    if (RACES.some((r) => r.id === race)) {
      setOnly(race);
    }
  }, [isReady, query.theme, query.race]);

  const races = only ? RACES.filter((r) => r.id === only) : RACES;

  return (
    <div
      className={`${s.page} ${command.variable} ${prose.variable}`}
      data-still={still ? "" : undefined}
      data-tex={query.tex === "off" ? "off" : undefined}
      data-theme={theme}
    >
      <Head>
        <title>CSS feasibility PoC · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <header className={s.head}>
        <div>
          <h1>Code-only Warcraft chrome: proof of concept</h1>
          <p>
            Button, panel frame and card in all four races, drawn only with CSS
            and inline SVG noise. Branch poc/css-wc3ui, not for merge.
          </p>
        </div>
        <div className={s.toggles}>
          <button
            aria-pressed={theme === "dark"}
            onClick={() => setTheme("dark")}
            type="button"
          >
            Dark
          </button>
          <button
            aria-pressed={theme === "light"}
            onClick={() => setTheme("light")}
            type="button"
          >
            Light
          </button>
        </div>
      </header>
      <main className={s.grid}>
        {races.map((race) => (
          <section
            aria-label={race.name}
            className={s.row}
            data-race={race.id}
            key={race.id}
          >
            <h2 className={s.rowTitle}>{race.name}</h2>
            <div className={s.cells}>
              <ButtonStates />
              <Panel race={race.name} />
              <TooltipCard />
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
