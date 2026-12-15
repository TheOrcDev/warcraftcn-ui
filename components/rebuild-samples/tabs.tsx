import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/warcraftcn/tabs";

export default function TabsSample() {
  return (
    <Tabs defaultValue="units">
      <TabsList aria-label="Roster">
        <TabsTrigger value="units">Units</TabsTrigger>
        <TabsTrigger value="heroes">Heroes</TabsTrigger>
        <TabsTrigger disabled value="skills">
          Skills
        </TabsTrigger>
      </TabsList>
      <TabsContent value="units">Footman · 2 armor</TabsContent>
      <TabsContent value="heroes">Paladin · Level 3</TabsContent>
    </Tabs>
  );
}
