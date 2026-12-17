import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-6 px-6 py-6 text-center">
      <p>Independent fan project. Unaffiliated with Blizzard Entertainment.</p>
      <p>
        Built by{" "}
        <a
          className="inline-flex min-h-11 items-center underline"
          href="https://orcdev.com"
        >
          OrcDev
        </a>
      </p>
      <Link className="py-3 underline" href="/contributors">
        Contributors
      </Link>
      <a
        className="py-3 underline"
        href="https://github.com/TheOrcDev/warcraftcn-ui/blob/main/contributing.md"
      >
        Contribute
      </a>
      <a
        className="py-3 underline"
        href="https://github.com/TheOrcDev/warcraftcn-ui/blob/main/license.md"
      >
        MIT license
      </a>
    </footer>
  );
}
