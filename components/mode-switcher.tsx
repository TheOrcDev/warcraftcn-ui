"use client";

import { useEffect, useState } from "react";
import { ThemeSelect } from "@/components/theme-provider";
import { races } from "@/config/races";

export function ModeSwitcher() {
  const [race, setRace] = useState("human");
  useEffect(() => {
    setRace(document.documentElement.dataset.wc2Race ?? "human");
  }, []);

  return (
    <div className="flex items-center gap-2 md:gap-4">
      <label>
        <span className="sr-only xl:not-sr-only">Race </span>
        <select
          aria-label="Race"
          onChange={(event) => {
            const value = event.target.value;
            document.documentElement.dataset.wc2Race = value;
            setRace(value);
            try {
              localStorage.setItem("wc-race", value);
            } catch {
              // Keep the current selection when storage is disabled.
            }
          }}
          value={race}
        >
          {Object.entries(races).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <ThemeSelect hideLabel label="Theme" />
    </div>
  );
}
