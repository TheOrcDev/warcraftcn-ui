import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/warcraftcn/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/warcraftcn/card";

export default function Home() {
  return (
    <div className="flex flex-col items-center px-4 pb-3">
      <h1 className="sr-only">warcraftcn - Warcraft UI components</h1>

      <Card art="v2" className="relative my-6 w-full max-w-xl">
        <CardHeader className="text-white">
          <CardTitle className="text-center font-bold text-2xl md:text-4xl">
            warcraftcn
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center gap-2 pt-5">
          <Image
            alt="logo"
            className="size-50 md:h-80 md:w-80"
            height={300}
            src="/warcraftcn-logo.png"
            width={300}
          />
          <p className="text-center text-white">
            A set of components inspired by classic Warcraft III RTS UI
            aesthetics. Open source, copy paste ready. Works with your favorite
            frameworks. Fan made. No affiliation.
          </p>
        </CardContent>
        <CardFooter className="flex flex-col items-center justify-center gap-4">
          <Button art="v2" asChild className="px-10 text-xl">
            <Link href="/docs">Get Started</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
