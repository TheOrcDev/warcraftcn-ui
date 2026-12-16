import { TierOnePreview } from "@/components/tier-one-preview";
import { getStaticProps as previewPaint } from "./human";

export function getStaticProps() {
  return previewPaint();
}

export default function Preview({ paint }: { paint: string }) {
  return <TierOnePreview paint={paint} race="night-elf" />;
}
