import Image from "next/image";
import Link from "next/link";
import { TiltCard } from "@/components/motion/TiltCard";
import { TrailProgress } from "@/components/motion/TrailProgress";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { formatUsdc } from "@/lib/money";
import type { CampaignSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CampaignCard({ campaign, featured = false, priority = false }: { campaign: CampaignSummary; featured?: boolean; priority?: boolean }) {
  const f = campaign.financials;
  return (
    <TiltCard className={cn("rounded-[28px]", featured && "md:col-span-2")}>
      <Link
        href={`/c/${campaign.slug}`}
        className="block h-full overflow-hidden rounded-[28px] border border-line bg-white transition-shadow duration-300 hover:shadow-[0_24px_48px_-20px_rgba(46,91,255,.45)]"
      >
        <div className={cn("relative overflow-hidden", featured ? "h-72 md:h-[340px]" : "h-48")}>
          <Image
            src={campaign.cover}
            alt={campaign.coverAlt}
            fill
            priority={priority}
            sizes={featured ? "(min-width: 768px) 66vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
          {featured && <span className="absolute left-5 top-5 rounded-full bg-signal px-3 py-1.5 text-xs font-extrabold tracking-wider text-ink">FEATURED</span>}
          {campaign.status === "paused" && (
            <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-body backdrop-blur">Paused · not taking new gifts</span>
          )}
          {campaign.status === "closed" && (
            <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-body backdrop-blur">Closed</span>
          )}
        </div>
        <div className={cn(featured ? "px-7 pb-7 pt-6" : "px-5 pb-6 pt-5")}>
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
            {campaign.org.name}
            <StatusBadge kind="verified">Owner verified</StatusBadge>
          </div>
          <h3 className={cn("mt-2", featured ? "display text-4xl" : "text-xl font-bold")}>{campaign.title}</h3>
          {featured && <p className="mt-2.5 text-base leading-relaxed text-body">{campaign.purpose}</p>}
          <div className="mt-4">
            <TrailProgress pct={f.progressPct} size={featured ? "lg" : "sm"} />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            <span>
              <span className="nums font-bold text-verified">✓ {formatUsdc(f.verifiedIn)}</span> of {formatUsdc(campaign.target, 0)} USDC
            </span>
            <span>{f.donorCount} donors</span>
            {BigInt(f.selfReportedOut) > 0n && <span className="text-manual">✎ {formatUsdc(f.selfReportedOut)} self-reported</span>}
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}

export function CampaignCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-white" aria-hidden>
      <div className="skeleton h-48" />
      <div className="flex flex-col gap-3 px-5 pb-6 pt-5">
        <div className="skeleton h-3 w-2/5 rounded" />
        <div className="skeleton h-5 w-4/5 rounded" />
        <div className="skeleton h-2 rounded" />
        <div className="skeleton h-3 w-3/5 rounded" />
      </div>
    </div>
  );
}
