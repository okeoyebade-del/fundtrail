import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { config } from "@/lib/config";
import { Logo } from "./Logo";
import { NavLinks, StaticNavLinks } from "./NavLinks";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-5 sm:gap-x-7 py-3.5 lg:px-10">
        <Logo />
        {config.environmentLabel && (
          <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-muted">{config.environmentLabel}</span>
        )}
        <nav aria-label="Main" className="order-3 flex w-full gap-6 text-[15px] font-medium lg:order-none lg:w-auto">
          <Suspense fallback={<StaticNavLinks />}>
            <NavLinks />
          </Suspense>
        </nav>
        <form action="/campaigns" className="ml-auto hidden min-w-[240px] flex-1 items-center gap-2.5 rounded-full border border-line bg-white px-4 xl:flex xl:max-w-md">
          <Search className="size-4 text-muted" aria-hidden />
          <label htmlFor="site-search" className="sr-only">Search campaigns</label>
          <input id="site-search" name="q" type="search" placeholder="Search campaigns, organizations, memos…" className="min-h-11 w-full bg-transparent text-[15px] outline-none placeholder:text-faint" />
        </form>
        <div className="ml-auto flex items-center gap-3 sm:gap-4 xl:ml-0">
          <Link href="/signin" className="text-[15px] font-semibold text-ink">Sign in</Link>
          <Link href="/console/campaigns/new" className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-[15px] sm:px-5 font-semibold text-signal transition-transform hover:-translate-y-0.5">
            Start<span className="hidden sm:inline">&nbsp;a campaign</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
