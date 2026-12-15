import { samples } from "@/.source/rebuild";

export const kits = {
  human: "Human",
  orc: "Orc",
  "night-elf": "Night Elf",
  undead: "Undead",
};
export type Race = keyof typeof kits;

export function resolveRace(value: string | string[] | undefined): Race {
  if (value === "elf") {
    return "night-elf";
  }
  return Object.keys(kits).find((key): key is Race => key === value) ?? "human";
}

export const phases = [
  ["Button", "Textarea", "Card", "Tabs"],
  [
    "Input",
    "Label",
    "Badge",
    "Avatar",
    "Checkbox",
    "Radio Group",
    "Skeleton",
    "Spinner",
    "Accordion",
    "Dropdown Menu",
    "Tooltip",
    "Pagination",
    "Cursor",
    "Toast",
  ],
  ["Dialog", "Progress", "Slider", "Toggle", "Toggle Group", "Switch"],
  [
    "Field",
    "Native Select",
    "Button Group",
    "Separator",
    "Alert",
    "Popover",
    "Collapsible",
    "Select",
    "Table",
    "Breadcrumb",
    "Alert Dialog",
    "Sheet",
  ],
];

export const catalog = phases.flatMap((names, index) =>
  names.map((name) => {
    const slug = name.toLowerCase().replaceAll(" ", "-");
    const sample = samples[slug];
    const status = sample ? "In progress" : "Not started";
    return {
      name,
      slug,
      phase: index + 1,
      status: sample?.rebuilt ? "Done" : status,
    };
  })
);
