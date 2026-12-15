import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { samples } from "@/.source/rebuild";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/warcraftcn/accordion";
import { Avatar } from "@/components/ui/warcraftcn/avatar";
import { Badge } from "@/components/ui/warcraftcn/badge";
import { Button } from "@/components/ui/warcraftcn/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/warcraftcn/card";
import { Checkbox, type Faction } from "@/components/ui/warcraftcn/checkbox";
import { Cursor } from "@/components/ui/warcraftcn/cursor";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/warcraftcn/dropdown-menu";
import { Input } from "@/components/ui/warcraftcn/input";
import { Label } from "@/components/ui/warcraftcn/label";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/warcraftcn/pagination";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/warcraftcn/radio-group";
import { Skeleton } from "@/components/ui/warcraftcn/skeleton";
import { Spinner } from "@/components/ui/warcraftcn/spinner";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/warcraftcn/tabs";
import { Textarea } from "@/components/ui/warcraftcn/textarea";
import { triggerScrollToast } from "@/components/ui/warcraftcn/toast";
import {
  Tooltip,
  TooltipBody,
  TooltipContent,
  TooltipTitle,
  TooltipTrigger,
} from "@/components/ui/warcraftcn/tooltip";

function fields(Field: typeof Input | typeof Textarea) {
  return (
    <>
      <Field placeholder="Hero name" />
      <Field defaultValue="Jaina" />
      <Field aria-invalid defaultValue="Invalid" />
      <Field defaultValue="Locked" disabled />
      <Field defaultValue="Read only" readOnly />
    </>
  );
}

function fixtures(faction: Faction) {
  return {
    accordion: (
      <Accordion collapsible defaultValue="sword" type="single">
        {(["sword", "shield", "rune-stone"] as const).map((icon) => (
          <AccordionItem
            disabled={icon === "rune-stone"}
            key={icon}
            value={icon}
          >
            <AccordionTrigger icon={icon}>{icon}</AccordionTrigger>
            <AccordionContent>Equip this item</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    ),
    avatar: (
      <>
        <Avatar faction={faction} size="sm" />
        <Avatar faction={faction} fallback="WC" />
        <Avatar
          alt="Hero"
          faction={faction}
          size="lg"
          src={`/site/${faction === "default" ? "human-peasant" : `${faction}-hero`}.webp`}
        />
      </>
    ),
    badge: (
      <>
        <Badge>Hero</Badge>
        <Badge faction="alliance" shape="shield" size="sm" variant="secondary">
          Alliance
        </Badge>
        <Badge faction="horde" shape="banner" size="lg" variant="destructive">
          Horde
        </Badge>
        <Badge asChild variant="outline">
          <button type="button">Outline</button>
        </Badge>
      </>
    ),
    button: (
      <>
        {(["default", "frame"] as const).map((variant) => (
          <div className="flex items-center gap-3" key={variant}>
            <Button variant={variant}>Campaign</Button>
            <Button disabled variant={variant}>
              Locked
            </Button>
          </div>
        ))}
      </>
    ),
    card: (
      <>
        {["default", "sm"].map((size) => (
          <Card data-size={size} key={size}>
            <CardHeader>
              <CardTitle>Keep</CardTitle>
              <CardDescription>Level 2</CardDescription>
              <CardAction>5</CardAction>
            </CardHeader>
            <CardContent>Training</CardContent>
            <CardFooter>Ready</CardFooter>
          </Card>
        ))}
      </>
    ),
    checkbox: (
      <>
        {[false, true, "indeterminate" as const].map((state) => (
          <Checkbox
            defaultChecked={state}
            faction={faction}
            key={String(state)}
          >
            {String(state)}
          </Checkbox>
        ))}
        <Checkbox disabled faction={faction}>
          Locked
        </Checkbox>
        <Checkbox defaultChecked disabled faction={faction}>
          Locked
        </Checkbox>
      </>
    ),
    cursor: (
      <Cursor className="p-8" faction={faction}>
        Hover here
      </Cursor>
    ),
    "dropdown-menu": (
      <DropdownMenu>
        <DropdownMenuTrigger>Options</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Game</DropdownMenuLabel>
          <DropdownMenuItem>
            Save<DropdownMenuShortcut>S</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled>Load</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem checked>Music</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem>Chat</DropdownMenuCheckboxItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Speed</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup value="Normal">
                {["Normal", "Fast"].map((speed) => (
                  <DropdownMenuRadioItem key={speed} value={speed}>
                    {speed}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
    input: fields(Input),
    label: (
      <>
        <Label>Name</Label>
        <Label required>Hero</Label>
        <Label disabled>Locked</Label>
        <Label variant="muted">Optional</Label>
      </>
    ),
    pagination: (
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious disabled />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="?page=1" isActive>
              1
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="?page=2">2</PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="?page=2" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    ),
    "radio-group": (
      <>
        {(["horizontal", "vertical"] as const).map((orientation) => (
          <RadioGroup
            defaultValue="A"
            key={orientation}
            orientation={orientation}
          >
            {["A", "B", "C"].map((value) => (
              <RadioGroupItem
                aria-label={value}
                disabled={value === "C"}
                key={value}
                value={value}
              />
            ))}
          </RadioGroup>
        ))}
      </>
    ),
    skeleton: (
      <>
        <Skeleton className="h-12 w-48" faction={faction} />
        <Skeleton className="size-16" faction={faction} variant="circular" />
      </>
    ),
    spinner: (
      <>
        <Spinner />
        <Spinner className="size-16" />
      </>
    ),
    tabs: (
      <Tabs defaultValue="one" faction={faction}>
        <TabsList>
          <TabsTrigger value="one">Units</TabsTrigger>
          <TabsTrigger value="two">Heroes</TabsTrigger>
          <TabsTrigger disabled value="three">
            Skills
          </TabsTrigger>
        </TabsList>
        <TabsContent value="one">Footman</TabsContent>
        <TabsContent value="two">Paladin</TabsContent>
      </Tabs>
    ),
    textarea: fields(Textarea),
    toast: (
      <>
        <Toaster expand visibleToasts={5} />
        {(["default", "success", "error", "warning", "info"] as const).map(
          (variant) => (
            <Button
              key={variant}
              onClick={() =>
                triggerScrollToast({
                  faction,
                  variant,
                  message: variant,
                  durationMs: 60_000,
                })
              }
            >
              {variant}
            </Button>
          )
        )}
      </>
    ),
    tooltip: (
      <>
        {(["default", "uncommon", "rare", "epic", "legendary"] as const).map(
          (variant) => (
            <Tooltip key={variant}>
              <TooltipTrigger>{variant}</TooltipTrigger>
              <TooltipContent variant={variant}>
                <TooltipTitle>Ring</TooltipTitle>
                <TooltipBody>+2 armor</TooltipBody>
              </TooltipContent>
            </Tooltip>
          )
        )}
      </>
    ),
  };
}
export function getStaticPaths() {
  return {
    paths: Object.keys(fixtures("default")).map((slug) => ({
      params: { slug },
    })),
    fallback: false,
  };
}
interface Params {
  slug: keyof ReturnType<typeof fixtures>;
}
export function getStaticProps({ params }: { params: Params }) {
  return { props: params };
}

const races: Faction[] = ["default", "human", "orc", "elf", "undead"];
export default function Preview({ slug }: Params) {
  const { query, isReady } = useRouter();
  const sample = samples[slug];
  const Override = sample?.rebuilt && sample.LegacyPreview;
  const dark = query.theme === "dark";
  const [appliedDark, setAppliedDark] = useState<boolean>();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    setAppliedDark(dark);
  }, [dark]);
  const faction = races.find((race) => race === query.race) ?? "default";
  return (
    <>
      <Head>
        <title>{slug} preview</title>
        <meta content="noindex, nofollow" name="robots" />
      </Head>
      <main
        className={
          dark
            ? "dark grid min-h-screen items-center bg-neutral-950 text-white"
            : "grid min-h-screen items-center bg-white text-black"
        }
        data-ready={isReady && appliedDark === dark}
      >
        <div
          className="mx-auto flex w-full max-w-4xl flex-wrap content-center items-center justify-center gap-4 p-4"
          key={faction}
        >
          {Override ? <Override faction={faction} /> : fixtures(faction)[slug]}
        </div>
      </main>
    </>
  );
}
