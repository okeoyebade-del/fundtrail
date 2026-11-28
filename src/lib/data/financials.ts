import { percent, toUnits } from "@/lib/money";
import type { Contribution, Disbursement, Financials } from "@/lib/types";

/**
 * Mirrors the `campaign_financials` SQL view in docs/DESIGN.md §2.1.
 * Verified and self-reported money are summed separately and never mixed.
 */
export function computeFinancials(target: string, contributions: Contribution[], disbursements: Disbursement[]): Financials {
  let verifiedIn = 0n;
  let verifiedInCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  const donors = new Set<string>();

  for (const c of contributions) {
    if (c.status === "verified" && c.amount) {
      verifiedIn += toUnits(c.amount);
      verifiedInCount++;
      donors.add(c.sourceAccount);
    } else if (c.status === "pending") pendingCount++;
    else if (c.status === "failed") failedCount++;
  }

  let verifiedOut = 0n;
  let verifiedOutCount = 0;
  let selfReportedOut = 0n;
  let selfReportedOutCount = 0;
  for (const d of disbursements) {
    if (d.evidenceType === "onchain" && d.verification === "verified") {
      verifiedOut += toUnits(d.amount);
      verifiedOutCount++;
    } else if (d.evidenceType === "manual") {
      selfReportedOut += toUnits(d.amount);
      selfReportedOutCount++;
    }
  }

  const verifiedBalance = verifiedIn - verifiedOut;
  return {
    target,
    verifiedIn: verifiedIn.toString(),
    verifiedInCount,
    pendingCount,
    failedCount,
    verifiedOut: verifiedOut.toString(),
    verifiedOutCount,
    selfReportedOut: selfReportedOut.toString(),
    selfReportedOutCount,
    verifiedBalance: verifiedBalance.toString(),
    balanceAfterSelfReported: (verifiedBalance - selfReportedOut).toString(),
    progressPct: Math.min(100, percent(verifiedIn, target)),
    donorCount: donors.size,
  };
}
