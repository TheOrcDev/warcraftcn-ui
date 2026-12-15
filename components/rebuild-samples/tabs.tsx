import type { Faction } from "@/components/ui/warcraftcn/checkbox";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/warcraftcn/tabs";

export default function TabsSample({ faction }: { faction?: Faction }) {
  return (
    <Tabs defaultValue="units" faction={faction}>
      <TabsList aria-label="Roster">
        <TabsTrigger value="units">Units</TabsTrigger>
        <TabsTrigger value="heroes">Heroes</TabsTrigger>
        <TabsTrigger disabled value="skills">
          Skills
        </TabsTrigger>
      </TabsList>
      <TabsContent value="units">Footman</TabsContent>
      <TabsContent value="heroes">Paladin</TabsContent>
    </Tabs>
  );
}

export { TabsSample as LegacyPreview };
