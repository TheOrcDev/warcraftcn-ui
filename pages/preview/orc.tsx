import Head from "next/head";
import { Button } from "@/components/ui/warcraftcn/button";
import { Card, CardTitle } from "@/components/ui/warcraftcn/card";

// Keep both explicit and inherited requests on the original art until Orc v3.
export default function Preview() {
  return (
    <main className="mx-auto grid max-w-lg gap-8 p-6">
      <Head>
        <title>Orc · warcraftcn</title>
        <meta content="noindex" name="robots" />
      </Head>
      <Card art="v2" faction="orc">
        <CardTitle>The northern watch</CardTitle>
        <Button art="v2" faction="orc">
          Recruit
        </Button>
      </Card>
      <div data-wc2-race="orc">
        <Card art="v2" tile="paper">
          <CardTitle>Orders for the sentinels</CardTitle>
          <Button art="v2">Scout</Button>
        </Card>
      </div>
    </main>
  );
}
