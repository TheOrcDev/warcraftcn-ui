import { Orders } from "@/components/ui/warcraftcn/example/textarea/controlled";
import { Textarea } from "@/components/ui/warcraftcn/textarea";

export default function Sample() {
  return (
    <div className="grid gap-6">
      <Orders />
      <Textarea
        aria-label="Previous orders"
        defaultValue="Stand down."
        disabled
      />
    </div>
  );
}

export function LegacyPreview({ faction }: { faction: string }) {
  return (
    <div
      className="grid w-full gap-4"
      data-wc2-race={faction === "default" ? "human" : faction}
    >
      <Textarea aria-label="Hero name" placeholder="Hero name" />
      <Textarea aria-label="Commander" defaultValue="Jaina" />
      <div>
        <Textarea
          aria-describedby="reason"
          aria-invalid
          aria-label="Destination"
          defaultValue="Invalid"
        />
        <p id="reason">Choose a destination on the map.</p>
      </div>
      <Textarea aria-label="Locked orders" defaultValue="Locked" disabled />
      <Textarea aria-label="Last report" defaultValue="Read only" readOnly />
    </div>
  );
}
