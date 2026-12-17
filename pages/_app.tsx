import type { AppProps } from "next/app";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import "./preview.css";

function ExampleHost({ Component, pageProps }: AppProps) {
  const { query, isReady, pathname } = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const root = document.documentElement;
    const race = String(query.race);
    root.dataset.wc2Race = ["human", "orc", "night-elf", "undead"].includes(
      race
    )
      ? race
      : "human";
    root.dataset.wc2Theme = query.theme === "dark" ? "dark" : "light";
    root.classList.toggle("dark", query.theme === "dark");
    root.toggleAttribute("data-still", query.still === "1");
    setReady(true);
    function leaveExample(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        window.parent !== window
      ) {
        window.parent.postMessage("exit-example", location.origin);
      }
    }
    window.addEventListener("keydown", leaveExample);
    return () => window.removeEventListener("keydown", leaveExample);
  }, [isReady, query]);
  return (
    <>
      <Head>
        <title>{pathname.split("/").at(-1)} example · Warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <main className="grid min-h-screen place-items-center bg-white p-5 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
        {ready && <Component {...pageProps} />}
      </main>
    </>
  );
}

export default function PreviewApp(props: AppProps) {
  if (props.router.pathname.startsWith("/examples/")) {
    return <ExampleHost {...props} />;
  }
  const { Component, pageProps } = props;
  return <Component {...pageProps} />;
}
