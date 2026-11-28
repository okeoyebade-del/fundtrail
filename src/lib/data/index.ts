import "server-only";
import { connection } from "next/server";
import { formatUsdc, toUnits } from "@/lib/money";
import type {
  ActivityEvent,
  Campaign,
  CampaignSummary,
  Contribution,
  ContributionStatus,
  Disbursement,
  Organization,
  Outflow,
  ReceivingAccount,
} from "@/lib/types";
import { desc } from "drizzle-orm";
import { getDb, hasDatabase } from "@/db/client";
import { sync_runs } from "@/db/schema";
import * as real from "./db";
import { computeFinancials } from "./financials";
import * as mock from "./mock-data";

/**
 * Data access layer. With DATABASE_URL set it reads Postgres (./db.ts): real campaigns and
 * contributions verified against Stellar. Without a database (local design work) it falls back to
 * the deterministic sample data in ./mock-data. Same signatures either way, so pages don't change.
 *
 * Every read calls `connection()`: financial data must be fresh on every request, so callers
 * render inside <Suspense> (Next.js Cache Components model).
 */

const orgById = (id: string) => mock.organizations.find((o) => o.id === id)!;

function summarize(c: Campaign): CampaignSummary {
  return {
    ...c,
    org: orgById(c.orgId),
    financials: computeFinancials(
      c.target,
      mock.contributions.filter((x) => x.campaignId === c.id),
      mock.disbursements.filter((d) => d.campaignId === c.id),
    ),
  };
}

const isPublic = (c: Campaign) => c.status !== "draft";

export async function listCampaigns(opts: { status?: Campaign["status"]; category?: string; q?: string } = {}): Promise<CampaignSummary[]> {
  await connection();
  if (hasDatabase()) return real.listCampaigns(opts);
  const q = opts.q?.trim().toLowerCase();
  return mock.campaigns
    .filter(isPublic)
    .filter((c) => (opts.status ? c.status === opts.status : true))
    .filter((c) => (opts.category ? c.category === opts.category : true))
    .filter((c) => {
      if (!q) return true;
      const org = orgById(c.orgId);
      return [c.title, c.purpose, c.refCode, org.name, c.location].some((s) => s.toLowerCase().includes(q));
    })
    .map(summarize);
}

export async function getCampaign(slug: string): Promise<CampaignSummary | null> {
  await connection();
  if (hasDatabase()) return real.getCampaign(slug);
  const c = mock.campaigns.find((x) => x.slug === slug && isPublic(x));
  return c ? summarize(c) : null;
}

export async function getCampaignById(id: string): Promise<CampaignSummary | null> {
  await connection();
  if (hasDatabase()) return real.getCampaignById(id);
  const c = mock.campaigns.find((x) => x.id === id);
  return c ? summarize(c) : null;
}

export async function listContributions(campaignId: string, status?: ContributionStatus): Promise<Contribution[]> {
  await connection();
  if (hasDatabase()) return real.listContributions(campaignId, status);
  return mock.contributions.filter((c) => c.campaignId === campaignId && (status ? c.status === status : true));
}

export async function listDisbursements(campaignId: string): Promise<Disbursement[]> {
  await connection();
  if (hasDatabase()) return real.listDisbursements(campaignId);
  return mock.disbursements
    .filter((d) => d.campaignId === campaignId)
    .sort((a, b) => Date.parse(a.disbursedOn) - Date.parse(b.disbursedOn));
}

export async function listActivity(campaignId: string, limit = 8): Promise<ActivityEvent[]> {
  await connection();
  if (hasDatabase()) return real.listActivity(campaignId, limit);
  const fromContribs: ActivityEvent[] = mock.contributions
    .filter((c) => c.campaignId === campaignId && c.status === "verified")
    .slice(0, 3)
    .map((c) => ({ id: `a_${c.id}`, campaignId, kind: "donation", text: `Donation verified · ${formatUsdc(c.amount!)} USDC`, at: c.closedAt }));
  const fromDisb: ActivityEvent[] = mock.disbursements
    .filter((d) => d.campaignId === campaignId)
    .map((d) => ({
      id: `a_${d.id}`,
      campaignId,
      kind: d.evidenceType === "manual" ? "self_reported" : "payout",
      text:
        d.evidenceType === "manual"
          ? `Self-reported spending added · ${d.purpose} · ${formatUsdc(d.amount)} USDC`
          : d.verification === "verified"
            ? `Payout verified on Stellar · ${formatUsdc(d.amount)} USDC to ${d.recipientReference.split(" · ")[0]}`
            : `Payout failed verification · ${d.purpose}`,
      at: d.closedAt ?? d.disbursedOn,
    }));
  const edits = mock.editEvents.filter((e) => e.campaignId === campaignId);
  return [...fromContribs, ...fromDisb, ...edits].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}

export async function getOrganization(slug: string): Promise<{ org: Organization; campaigns: CampaignSummary[]; accounts: ReceivingAccount[] } | null> {
  await connection();
  if (hasDatabase()) return real.getOrganization(slug);
  const org = mock.organizations.find((o) => o.slug === slug);
  if (!org) return null;
  return {
    org,
    campaigns: mock.campaigns.filter((c) => c.orgId === org.id && isPublic(c)).map(summarize),
    accounts: mock.receivingAccounts.filter((a) => a.orgId === org.id),
  };
}

export async function getReceivingAccount(id: string): Promise<ReceivingAccount | null> {
  await connection();
  if (hasDatabase()) return real.getReceivingAccount(id);
  return mock.receivingAccounts.find((a) => a.id === id) ?? null;
}

export type TxLookup =
  | { kind: "contribution"; record: Contribution; campaign: CampaignSummary | null; account: ReceivingAccount }
  | { kind: "disbursement"; record: Disbursement; campaign: CampaignSummary; account: ReceivingAccount };

export async function lookupTransaction(hashOrId: string): Promise<TxLookup | null> {
  await connection();
  if (hasDatabase()) return real.lookupTransaction(hashOrId);
  const needle = hashOrId.trim().toLowerCase();
  // Full hash, record id, or (for convenience) a unique prefix of at least 8 characters
  const matches = (h: string | null) => !!h && (h === needle || (needle.length >= 8 && h.startsWith(needle)));
  const c = mock.contributions.find((x) => matches(x.txHash) || x.id === needle);
  if (c) {
    const camp = c.campaignId ? mock.campaigns.find((x) => x.id === c.campaignId) : undefined;
    return {
      kind: "contribution",
      record: c,
      campaign: camp ? summarize(camp) : null,
      account: mock.receivingAccounts.find((a) => a.id === c.receivingAccountId)!,
    };
  }
  const d = mock.disbursements.find((x) => matches(x.txHash) || x.id === needle);
  if (d) {
    const camp = summarize(mock.campaigns.find((x) => x.id === d.campaignId)!);
    return { kind: "disbursement", record: d, campaign: camp, account: mock.receivingAccounts.find((a) => a.id === camp.receivingAccountId)! };
  }
  return null;
}

export async function platformStats() {
  await connection();
  if (hasDatabase()) return real.platformStats();
  const all = mock.campaigns.filter(isPublic).map(summarize);
  const sum = (f: (c: CampaignSummary) => string) => all.reduce((acc, c) => acc + toUnits(f(c)), 0n).toString();
  return {
    campaignCount: all.length,
    verifiedIn: sum((c) => c.financials.verifiedIn),
    verifiedOut: sum((c) => c.financials.verifiedOut),
    selfReportedOut: sum((c) => c.financials.selfReportedOut),
    donationCount: all.reduce((n, c) => n + c.financials.verifiedInCount, 0),
  };
}

export async function recentVerified(limit = 8) {
  await connection();
  if (hasDatabase()) return real.recentVerified(limit);
  return mock.contributions
    .filter((c) => c.status === "verified" && c.campaignId)
    .slice(0, limit)
    .map((c) => ({ contribution: c, campaign: mock.campaigns.find((x) => x.id === c.campaignId)! }));
}

export async function syncStatus() {
  await connection();
  if (hasDatabase()) {
    const [last] = await getDb().select().from(sync_runs).orderBy(desc(sync_runs.id)).limit(1);
    if (last) return { ledger: last.ledger, now: last.ran_at.toISOString() };
  }
  return mock.SYNC;
}

/* ---------- organizer console (auth arrives with the backend) ---------- */

export async function consoleOverview(orgId: string, fallbackOrgName = "Your organization") {
  await connection();
  if (hasDatabase()) return real.consoleOverview(orgId, fallbackOrgName);
  const known = mock.organizations.find((o) => o.id === orgId);
  const org: Organization = known ?? {
    id: orgId, slug: "", name: fallbackOrgName, initials: fallbackOrgName.slice(0, 2).toUpperCase(),
    about: "", location: "", joined: new Date(0).toISOString(), cover: "/images/wall-w5.jpg",
  };
  const camps = mock.campaigns.filter((c) => c.orgId === orgId).map(summarize);
  const accountIds = new Set(mock.receivingAccounts.filter((a) => a.orgId === orgId).map((a) => a.id));
  const failedDisbursements = mock.disbursements.filter((d) => camps.some((c) => c.id === d.campaignId) && d.verification === "failed");
  return {
    org,
    campaigns: camps,
    accounts: mock.receivingAccounts.filter((a) => a.orgId === orgId),
    unmatched: mock.contributions.filter((c) => c.status === "unmatched" && accountIds.has(c.receivingAccountId)),
    outflows: mock.outflows.filter((o) => accountIds.has(o.receivingAccountId)),
    failedDisbursements,
  };
}

export async function accountActivity(accountId: string): Promise<{ account: ReceivingAccount; unmatched: Contribution[]; outflows: Outflow[]; campaigns: Campaign[] } | null> {
  await connection();
  if (hasDatabase()) return real.accountActivity(accountId);
  const account = mock.receivingAccounts.find((a) => a.id === accountId);
  if (!account) return null;
  return {
    account,
    unmatched: mock.contributions.filter((c) => c.status === "unmatched" && c.receivingAccountId === accountId),
    outflows: mock.outflows.filter((o) => o.receivingAccountId === accountId),
    campaigns: mock.campaigns.filter((c) => c.receivingAccountId === accountId),
  };
}
