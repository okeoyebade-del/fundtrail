import { Check, Clock, Loader2, PencilLine, X, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type BadgeKind = "verified" | "pending" | "detected" | "failed" | "unmatched" | "self-reported" | "neutral" | "dark";

const STYLES: Record<BadgeKind, string> = {
  verified: "bg-verified-bg text-verified border border-verified/30",
  pending: "bg-pending-bg text-pending border border-pending/30",
  detected: "bg-pending-bg text-pending border border-pending/30",
  failed: "bg-failed-bg text-failed border border-failed/30",
  unmatched: "bg-unmatched-bg text-unmatched border border-unmatched/30",
  "self-reported": "ants text-manual",
  neutral: "bg-[#F1F2F4] text-body",
  dark: "bg-ink text-signal",
};

const ICONS: Partial<Record<BadgeKind, React.ComponentType<{ className?: string }>>> = {
  verified: Check,
  pending: Clock,
  failed: X,
  unmatched: HelpCircle,
  "self-reported": PencilLine,
};

/**
 * The trust vocabulary from DESIGN.md §6. Status is never colour-only: every badge has an icon and words.
 * "Verified" must only be used for records backed by a Stellar operation.
 */
export function StatusBadge({ kind, children, className }: { kind: BadgeKind; children: React.ReactNode; className?: string }) {
  const Icon = ICONS[kind];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold", STYLES[kind], className)}>
      {kind === "detected" ? <Loader2 className="size-3 animate-spin" aria-hidden /> : Icon ? <Icon className="size-3" aria-hidden /> : null}
      {children}
    </span>
  );
}
