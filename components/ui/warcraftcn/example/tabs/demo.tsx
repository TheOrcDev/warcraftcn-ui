"use client";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/warcraftcn/tabs";

export default function Example() {
  return (
    <Tabs className="max-w-md" defaultValue="map">
      <TabsList aria-label="Scout report">
        <TabsTrigger value="map">Map</TabsTrigger>
        <TabsTrigger value="log">Log</TabsTrigger>
      </TabsList>
      <TabsContent value="map">The ford lies east.</TabsContent>
      <TabsContent value="log">Scouts returned at dawn.</TabsContent>
    </Tabs>
  );
}
