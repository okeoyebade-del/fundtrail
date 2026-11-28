/**
 * Domain types. They mirror the database design in docs/DESIGN.md so the mock data layer
 * can be swapped for Prisma/Neon without touching the UI. Money is always a bigint-as-string in units.
 */
export type Units = string;

export type CampaignStatus = "draft" | "active" | "paused" | "closed" | "archived";
export type ContributionStatus = "pending" | "verified" | "failed" | "unmatched";
export type Attribution = "memo" | "account_exclusive" | "organizer_manual";
export type EvidenceType = "onchain" | "manual";
export type DisbursementVerification = "not_applicable" | "pending" | "verified" | "failed";

export interface Organization {
  id: string;
  slug: string;
  name: string;
  initials: string;
  about: string;
  location: string;
  joined: string;
  cover: string;
}

export interface ReceivingAccount {
  id: string;
  orgId: string;
  publicKey: string;
  label: string;
  trustlineOk: boolean;
  ownershipVerified: boolean;
  onchainBalance: Units;
  lastSyncedAt: string;
}

export interface Campaign {
  id: string;
  slug: string;
  refCode: string;
  orgId: string;
  title: string;
  purpose: string;
  story: string;
  category: "Water" | "Education" | "Health" | "Relief" | "Community";
  location: string;
  target: Units;
  status: CampaignStatus;
  receivingAccountId: string;
  cover: string;
  coverAlt: string;
  createdAt: string;
  endsAt: string | null;
  featured?: boolean;
}

export interface VerificationCheck {
  label: string;
  ok: boolean;
}

export interface Contribution {
  id: string;
  campaignId: string | null;
  receivingAccountId: string;
  txHash: string;
  operationId: string | null;
  status: ContributionStatus;
  statusReason: string | null;
  attribution: Attribution | null;
  sourceAccount: string;
  amount: Units | null;
  displayName: string | null;
  memo: string | null;
  assetIssuer: string;
  ledger: number | null;
  closedAt: string;
  checks: VerificationCheck[];
}

export interface Disbursement {
  id: string;
  campaignId: string;
  amount: Units;
  purpose: string;
  recipientReference: string;
  recipientAccount: string | null;
  disbursedOn: string;
  evidenceType: EvidenceType;
  txHash: string | null;
  verification: DisbursementVerification;
  verificationReason: string | null;
  onchainAmount: Units | null;
  ledger: number | null;
  closedAt: string | null;
  checks: VerificationCheck[];
  editCount: number;
}

export interface ActivityEvent {
  id: string;
  campaignId: string;
  kind: "donation" | "payout" | "self_reported" | "edit" | "status";
  text: string;
  at: string;
}

export interface Financials {
  target: Units;
  verifiedIn: Units;
  verifiedInCount: number;
  pendingCount: number;
  failedCount: number;
  verifiedOut: Units;
  verifiedOutCount: number;
  selfReportedOut: Units;
  selfReportedOutCount: number;
  verifiedBalance: Units;
  balanceAfterSelfReported: Units;
  progressPct: number;
  donorCount: number;
}

export interface CampaignSummary extends Campaign {
  org: Organization;
  financials: Financials;
}

export interface Outflow {
  id: string;
  receivingAccountId: string;
  txHash: string;
  to: string;
  amount: Units;
  closedAt: string;
}
