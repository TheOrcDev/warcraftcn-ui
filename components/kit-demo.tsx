"use client";

import { useState } from "react";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card, CardTitle } from "@/components/ui/warcraftcn/card";

export function KitDemo({ card = false }: { card?: boolean }) {
  const [race, setRace] = useState("human");
  const [paper, setPaper] = useState(false);
  const [training, setTraining] = useState(false);

  return (
    <div className="not-prose grid gap-6 py-3" data-wc2-race={race}>
      <div className="flex flex-wrap items-center gap-4">
        <label>
          Race
          <select
            className="ms-2 min-h-11 rounded-md border bg-background px-3 text-foreground"
            onChange={(event) => setRace(event.target.value)}
            value={race}
          >
            <option value="human">Human</option>
            <option value="night-elf">Night Elf</option>
            <option value="undead">Undead</option>
            <option value="orc">Orc</option>
          </select>
        </label>
        {card && (
          <label className="flex items-center gap-2">
            <input
              checked={paper}
              onChange={(event) => setPaper(event.target.checked)}
              type="checkbox"
            />
            Paper
          </label>
        )}
      </div>
      {card ? (
        <Card
          art="v2"
          className="mx-3 max-w-md"
          tile={paper ? "paper" : "stone"}
        >
          <CardTitle>Northwatch</CardTitle>
          Escort the last wagon through the mountain pass before nightfall.
        </Card>
      ) : (
        <div className="flex flex-wrap items-center gap-6 px-3">
          <Button
            aria-pressed={training}
            art="v2"
            onClick={() => setTraining(!training)}
            type="button"
          >
            Train
          </Button>
          <Button
            art="v2"
            disabled={!training}
            onClick={() => setTraining(false)}
            type="button"
            variant="frame"
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
