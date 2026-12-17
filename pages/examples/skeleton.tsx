import { useRouter } from "next/router";
import Demo from "@/components/ui/warcraftcn/example/skeleton/demo";

export default function Example() {
  const { race } = useRouter().query;
  if (race === "night-elf") {
    return <Demo faction="elf" />;
  }
  return (
    <Demo faction={race === "orc" || race === "undead" ? race : "human"} />
  );
}
