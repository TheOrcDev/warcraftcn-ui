"use client";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useState } from "react";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card, CardTitle } from "@/components/ui/warcraftcn/card";

const command =
  "pnpm dlx shadcn@latest add https://www.warcraftcn.com/r/button.json https://www.warcraftcn.com/r/card.json";

export function Campaign() {
  const { theme, setTheme } = useTheme();
  const [paper, setPaper] = useState(false);
  const [still, setStill] = useState(false);
  const [notice, setNotice] = useState("");

  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(command);
      setNotice("Copied the Button and Card install command.");
    } catch {
      setNotice("Select the command and copy it manually.");
    }
  }

  return (
    <div className="campaign-intro" data-still={still}>
      <div className="campaign-column">
        <section>
          <p className="campaign-kicker">React component library</p>
          <h1>Warcraftcn</h1>
          <p className="max-w-md text-xl">
            Build a quest log, a command bar or an entire interface with 18
            components inspired by Warcraft III.
          </p>
          <Link
            className="my-4 inline-flex min-h-11 items-center underline underline-offset-4"
            href="/docs"
          >
            Get Started
          </Link>
        </section>
        <div className="campaign-install">
          <p className="mb-2 font-bold">Install Button and Card</p>
          <code className="block select-all [overflow-wrap:anywhere]">
            {command}
          </code>
          <p className="min-h-7 text-base" role="status">
            {notice}
          </p>
        </div>
      </div>
      <div className="campaign-column">
        <div className="campaign-actions flex flex-wrap justify-center gap-5">
          <Button art="v2" onClick={copyInstall} type="button">
            Copy install
          </Button>
          {/* Keep the original Orc Key until its Crest is ready. */}
          <Button asChild className="orc-browse" faction="orc">
            <Link href="/docs/components">Browse components</Link>
          </Button>
          <Button art="v2" asChild variant="frame">
            <Link href="/docs/components">Browse components</Link>
          </Button>
        </div>
        <Card
          art="v2"
          className="campaign-settings"
          tile={paper ? "paper" : "stone"}
        >
          <CardTitle>Interface settings</CardTitle>
          <div aria-hidden="true" className="wc2-divider" />
          <label>
            Site theme
            <select
              onChange={(event) => setTheme(event.target.value)}
              value={theme ?? "system"}
            >
              <option value="system">System</option>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
          <label>
            Card surface
            <select
              onChange={(e) => setPaper(e.target.value === "paper")}
              value={paper ? "paper" : "stone"}
            >
              <option value="stone">Stone</option>
              <option value="paper">Paper</option>
            </select>
          </label>
          <label>
            Reduce demo motion
            <input
              checked={still}
              onChange={(e) => setStill(e.target.checked)}
              type="checkbox"
            />
          </label>
        </Card>
      </div>
    </div>
  );
}
