interface NavMainItem {
  items: { title: string; url: string }[];
  title: string;
}

export const navItems = {
  header: [
    {
      label: "Docs",
      href: "/docs",
    },
    {
      label: "Components",
      href: "/docs/components",
    },
  ],
  navMain: [] as NavMainItem[],
};

export const TOP_LEVEL_SECTIONS = [{ name: "Get Started", href: "/docs" }];
