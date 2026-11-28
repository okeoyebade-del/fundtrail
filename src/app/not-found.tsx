import Link from "next/link";
import { LogoMark } from "@/components/site/Logo";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <LogoMark className="size-14" />
      <h1 className="display mt-6 text-5xl sm:text-6xl">This trail goes cold.</h1>
      <p className="mt-3 max-w-md text-[17px] text-muted">We couldn&apos;t find that page. The campaign may have been renamed, or the link has a typo.</p>
      <Link href="/campaigns" className="mt-7 inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">Browse campaigns</Link>
    </main>
  );
}
