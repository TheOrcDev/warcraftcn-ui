"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  code: string;
  slug: string;
  title: string;
}

export function ExamplePanel({ title, slug, code }: Props) {
  const [params, setParams] = useState("");
  const [source, setSource] = useState(false);
  const [compact, setCompact] = useState(false);
  const [still, setStill] = useState(false);
  const [notice, setNotice] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  const snippet = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    function update() {
      const race = root.dataset.wc2Race ?? "human";
      const theme = root.classList.contains("dark") ? "dark" : "light";
      setParams(new URLSearchParams({ race, theme }).toString());
    }
    const observer = new MutationObserver(update);
    observer.observe(root, { attributeFilter: ["class", "data-wc2-race"] });
    update();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = document.getElementById(
      "example-frame"
    ) as HTMLIFrameElement | null;
    function leave(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === frame?.contentWindow &&
        event.data === "exit-example"
      ) {
        toggle.current?.focus();
      }
    }
    window.addEventListener("message", leave);
    return () => window.removeEventListener("message", leave);
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setNotice("Example copied.");
    } catch {
      setSource(true);
      setNotice("Copy the selected code manually.");
      requestAnimationFrame(() => {
        if (snippet.current) {
          window.getSelection()?.selectAllChildren(snippet.current);
        }
      });
    }
  }

  const src = `/examples/${slug}?${params}&still=${Number(still)}`;
  return (
    <section
      aria-label={`${title} example`}
      className="my-5 border border-current/30"
    >
      <div className="flex flex-wrap items-center gap-x-3 border-current/30 border-b px-3 text-base [&_button]:min-h-11 [&_button]:cursor-pointer [&_button]:underline">
        <button
          aria-controls="example-content"
          onClick={() => {
            setSource(!source);
            setNotice("");
          }}
          ref={toggle}
          type="button"
        >
          {source ? "Show preview" : "Show code"}
        </button>
        <button onClick={copy} type="button">
          Copy code
        </button>
        {!source && (
          <>
            <button
              aria-pressed={compact}
              onClick={() => setCompact(!compact)}
              type="button"
            >
              {compact ? "Full width" : "Narrow"}
            </button>
            <label className="flex min-h-11 items-center gap-2">
              <input
                checked={still}
                onChange={(e) => setStill(e.target.checked)}
                type="checkbox"
              />
              Reduce motion
            </label>
            {params && (
              <a
                className="inline-flex min-h-11 items-center underline"
                href={src}
              >
                Open example
              </a>
            )}
          </>
        )}
        <span role="status">{notice}</span>
      </div>
      <div id="example-content">
        <pre
          className="overflow-auto bg-slate-950 p-4 text-slate-50 text-sm"
          hidden={!source}
        >
          <code ref={snippet}>{code}</code>
        </pre>
        <div hidden={source}>
          <iframe
            allow="autoplay 'none'"
            className="mx-auto block w-full"
            height={
              ["dropdown-menu", "toast", "tooltip"].includes(slug) ? 360 : 256
            }
            id="example-frame"
            src={params ? src : undefined}
            style={{ maxWidth: compact ? 320 : undefined }}
            title={`${title} interactive example`}
          />
        </div>
      </div>
    </section>
  );
}
