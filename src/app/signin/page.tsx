import Image from "next/image";
import { Check } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { Suspense } from "react";
import { AuthPanel } from "./SignInForm";

export const metadata = { title: "Organizer sign in" };

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-1 flex-col lg:flex-row">
      <section className="relative flex min-h-[420px] flex-1 flex-col justify-between overflow-hidden bg-ink p-8 text-white sm:p-14">
        <Image src="/images/signin.jpg" alt="Schoolchildren smiling through a classroom window" fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="animate-kenburns object-cover" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-ink/55 via-ink/10 to-ink/90" />
        <div aria-hidden className="absolute -right-48 top-28 size-[700px] animate-spin-slow rounded-full border border-dashed border-signal/35" />
        <div className="relative">
          <Logo inverted />
        </div>
        <div className="absolute right-8 top-1/3 hidden animate-float items-center gap-3 rounded-[20px] border border-white/30 bg-white/15 px-4 py-3.5 shadow-[0_20px_40px_-20px_rgba(0,0,0,.6)] backdrop-blur-xl sm:flex">
          <span className="grid size-9 place-items-center rounded-full bg-verified"><Check className="size-[18px]" strokeWidth={3} aria-hidden /></span>
          <span className="text-sm leading-snug">
            <strong>Verified on Stellar</strong>
            <br />
            <span className="text-white/80">Every gift gets a public receipt</span>
          </span>
        </div>
        <div className="relative">
          <h1 className="display text-6xl [text-shadow:0_4px_30px_rgba(0,0,0,.4)] sm:text-[80px]">Raise in the open.</h1>
          <ul className="mt-7 flex flex-col gap-3.5 text-[17px] text-white/90">
            <li>✓ Your keys stay in your wallet. FundTrail never holds funds.</li>
            <li>✓ Donations verify themselves on Stellar.</li>
            <li>✓ Every payout gets a public receipt.</li>
          </ul>
        </div>
      </section>
      <section className="flex flex-1 items-center justify-center p-8 sm:p-14">
        <div className="w-full max-w-[460px]">
          <Suspense fallback={<div className="skeleton h-[480px] rounded-3xl" />}>
            <AuthPanel />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
