"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { races } from "@/config/races";

export function ModeSwitcher() {
  const { theme, setTheme } = useTheme();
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
      <label>
        <select
          aria-label="Theme"
          onChange={(event) => setTheme(event.target.value)}
          value={theme ?? "system"}
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
    </div>
  );
}
