import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/warcraftcn/card";

export function CardExample({
  tile = "stone",
  heading: Heading = "h3",
}: {
  tile?: "stone" | "paper";
  heading?: "h2" | "h3";
}) {
  return (
    <Card className="not-prose w-full max-w-sm" tile={tile}>
      <CardHeader>
        <CardTitle>
          <Heading>Northwatch</Heading>
        </CardTitle>
        <CardDescription>Supply run</CardDescription>
        <CardAction className="tabular-nums">2 / 3</CardAction>
      </CardHeader>
      <CardContent>
        Escort the last wagon through the mountain pass before nightfall.
      </CardContent>
      <CardFooter>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed has-checked:font-bold has-enabled:hover:underline">
          <input className="size-5" type="checkbox" />
          Track quest
        </label>
      </CardFooter>
    </Card>
  );
}
