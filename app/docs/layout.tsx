import { DocsFooter } from "@/components/docs-footer";
import { DocsSidebar } from "@/components/docs-sidebar";

export default function Layout({ children }: LayoutProps<"/docs">) {
  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 p-3 md:block">
        <DocsSidebar />
      </aside>
      <main className="min-w-0 flex-1 bg-background">
        <div className="container flex-1 px-3 py-6">{children}</div>
        <DocsFooter />
      </main>
    </div>
  );
}
