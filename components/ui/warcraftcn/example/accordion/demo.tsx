"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/warcraftcn/accordion";

export default function Example() {
  return (
    <Accordion className="max-w-md" collapsible type="single">
      <AccordionItem value="watch">
        <AccordionTrigger icon="shield">Night watch</AccordionTrigger>
        <AccordionContent>Change the guard at midnight.</AccordionContent>
      </AccordionItem>
      <AccordionItem value="gate">
        <AccordionTrigger>Gate orders</AccordionTrigger>
        <AccordionContent>Raise the bridge at dusk.</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
