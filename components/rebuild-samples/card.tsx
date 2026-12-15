import { CardExample } from "@/components/ui/warcraftcn/example/card";

export default function CardSample() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-4">
      <CardExample heading="h2" />
      <div className="[[inert]_&]:hidden">
        <CardExample heading="h2" tile="paper" />
      </div>
    </div>
  );
}
