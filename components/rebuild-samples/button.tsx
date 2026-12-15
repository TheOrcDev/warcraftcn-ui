import { useRouter } from "next/router";
import { Button } from "@/components/ui/warcraftcn/button";
import type { Faction } from "@/components/ui/warcraftcn/checkbox";
import { ButtonExample } from "@/components/ui/warcraftcn/example/button";
export default function Sample() {
  return <ButtonExample showLink={useRouter().pathname !== "/rebuild"} />;
}

export function LegacyPreview({ faction }: { faction: Faction }) {
  return (["default", "frame"] as const).map((variant) => (
    <div className="flex items-center gap-3" key={variant}>
      <Button faction={faction} variant={variant}>
        Campaign
      </Button>
      <Button disabled faction={faction} variant={variant}>
        Locked
      </Button>
    </div>
  ));
}
