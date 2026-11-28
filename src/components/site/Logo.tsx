import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const stroke = inverted ? "#fff" : "#0B0D17";
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn("size-7", className)}>
      <circle cx="16" cy="16" r="13" stroke={stroke} strokeWidth="2.5" strokeDasharray="3 3" />
      <path d="M6 21c5-1 6-9 11-9s5 6 9 5" stroke="#2E5BFF" strokeWidth="3" strokeLinecap="round" />
      <circle cx="26" cy="17" r="2.6" fill="#D4FF3A" stroke={inverted ? "none" : "#0B0D17"} strokeWidth="1.5" />
    </svg>
  );
}

export function Logo({ inverted = false, className }: { inverted?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", inverted ? "text-white" : "text-ink", className)}>
      <LogoMark inverted={inverted} />
      <span className="display text-[26px]">FundTrail</span>
    </Link>
  );
}
