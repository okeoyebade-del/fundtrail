import { Suspense } from "react";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { ConsoleNav, ConsoleNavStatic } from "@/components/console/ConsoleNav";
import { Logo } from "@/components/site/Logo";
import { signOutAction } from "@/app/signin/actions";
import { requireSession } from "@/lib/auth/current";
import { findUserByEmail } from "@/lib/auth/users";
import { consoleOverview } from "@/lib/data";

/** Organizer console shell. src/proxy.ts redirects signed-out visitors; this re-checks the session server-side. */
export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <aside className="sticky top-0 z-30 flex flex-col gap-3 bg-ink px-4 py-3 text-white md:h-screen md:w-[272px] md:flex-none md:gap-6 md:px-4 md:py-6">
        <div className="flex items-center justify-between gap-3">
          <Logo inverted className="px-2 [&_span]:text-[22px]" />
          <form action={signOutAction} className="md:hidden">
            <button type="submit" aria-label="Sign out" className="grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
              <LogOut className="size-[18px]" aria-hidden />
            </button>
          </form>
        </div>
        <Suspense
          fallback={
            <>
              <div className="hidden h-14 rounded-2xl bg-white/5 md:block" />
              <ConsoleNavStatic orgSlug="" />
            </>
          }
        >
          <SidebarData />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 bg-paper">{children}</main>
    </div>
  );
}

async function SidebarData() {
  const session = await requireSession();
  const user = await findUserByEmail(session.e);
  const { org, unmatched } = await consoleOverview(session.o, user?.orgName);
  return (
    <>
      <button type="button" className="hidden min-h-14 items-center gap-2.5 rounded-2xl md:flex border border-white/12 bg-white/5 px-3 text-left text-sm font-semibold">
        <span className="grid size-8 place-items-center rounded-[10px] bg-trail font-extrabold" aria-hidden>{org.initials}</span>
        <span className="flex-1">
          {org.name}
          <br />
          <span className="text-xs font-medium text-white/60">Owner</span>
        </span>
        <ChevronsUpDown className="size-4 text-white/50" aria-hidden />
      </button>
      <Suspense fallback={<ConsoleNavStatic unmatchedCount={unmatched.length} orgSlug={org.slug} />}>
        <ConsoleNav unmatchedCount={unmatched.length} orgSlug={org.slug} />
      </Suspense>
      <div className="mt-auto hidden rounded-2xl border border-white/10 p-3 text-sm md:block">
        <div className="truncate text-white/70" title={session.e}>{session.e}</div>
        <form action={signOutAction} className="mt-2">
          <button type="submit" className="inline-flex min-h-10 items-center gap-2 font-semibold text-white/85 hover:text-white">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </>
  );
}
