import Link from "next/link";
import { StonePreload } from "@/components/site-art";
import groups from "@/config/catalog.json";
import { Campaign } from "./campaign";
import "./campaign.css";

export default function Home() {
  return (
    <main className="wc2 campaign">
      <StonePreload />
      <Campaign />
      <nav
        aria-label="Component categories"
        className="grid grid-cols-2 gap-6 md:grid-cols-4"
      >
        {Object.entries(groups).map(([group, names]) => (
          <section key={group}>
            <h2>{group}</h2>
            <div aria-hidden="true" className="wc2-divider" />
            {names.map((name) => (
              <Link
                href={`/docs/components/${name.toLowerCase().replaceAll(" ", "-")}`}
                key={name}
              >
                {name}
              </Link>
            ))}
          </section>
        ))}
      </nav>
    </main>
  );
}
