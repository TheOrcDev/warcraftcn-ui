import Link from "next/link";
import { StonePreload } from "@/components/site-art";
import { Campaign } from "./campaign";
import "./campaign.css";

const paths = [
  ["Controls", "Button", "Checkbox", "Input", "Radio Group", "Textarea"],
  ["Navigation", "Accordion", "Dropdown Menu", "Pagination", "Tabs"],
  ["Display", "Avatar", "Badge", "Card", "Cursor", "Label"],
  ["Feedback", "Skeleton", "Spinner", "Toast", "Tooltip"],
];

export default function Home() {
  return (
    <main className="wc2 campaign">
      <StonePreload />
      <Campaign />
      <nav
        aria-label="Component categories"
        className="grid grid-cols-2 gap-6 md:grid-cols-4"
      >
        {paths.map(([group, ...names]) => (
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
