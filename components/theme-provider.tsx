"use client";

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { type ComponentProps, useEffect, useState } from "react";

export function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}

export function ThemeSelect({
  label,
  hideLabel = false,
}: {
  label: string;
  hideLabel?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  // Match the server option during hydration, then show the stored choice
  // even when the OS and the resolved color scheme already agree.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <label>
      {!hideLabel && label}
      <select
        aria-label={label}
        onChange={(event) => setTheme(event.target.value)}
        value={mounted ? (theme ?? "system") : "system"}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
