import { useRouter } from "next/router";
import { Toaster } from "sonner";
import Demo from "@/components/ui/warcraftcn/example/toast/demo";

export default function Example() {
  const { race } = useRouter().query;
  const faction = race === "orc" || race === "undead" ? race : "human";
  return (
    <>
      <Demo faction={race === "night-elf" ? "elf" : faction} />
      <Toaster />
    </>
  );
}
