import { describe, expect, it } from "vitest";
import { amountToUnits, classify, USDC_ISSUER } from "./ledger";

const pay = (over: Record<string, unknown> = {}) =>
  ({
    id: "1", paging_token: "1", type: "payment", transaction_hash: "a".repeat(64), transaction_successful: true, created_at: "2026-11-28T00:00:00Z",
    from: "GDONOR", to: "GORG", amount: "5.0000000", asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: USDC_ISSUER,
    transaction: { memo: "FT-7K3Q9XQ2", memo_type: "text", ledger: 10 },
    ...over,
  }) as Parameters<typeof classify>[0];
const memos = new Map([["FT-7K3Q9XQ2", { id: "camp-1", status: "active" }]]);

describe("Stellar amounts", () => {
  it("converts 7-decimal amounts to exact units", () => {
    expect(amountToUnits("12.5000000")).toBe(125_000_000n);
    expect(amountToUnits("0.0000001")).toBe(1n);
    expect(amountToUnits("100")).toBe(1_000_000_000n);
  });
});

describe("classifying incoming payments", () => {
  it("verifies USDC from the accepted issuer with the campaign memo", () => {
    expect(classify(pay(), memos)).toMatchObject({ status: "verified", campaignId: "camp-1", attribution: "memo" });
  });
  it("tolerates lowercase and O/0 look-alikes in the memo", () => {
    expect(classify(pay({ transaction: { memo: "ft-7k3q9xq2", memo_type: "text" } }), memos).status).toBe("verified");
  });
  it("rejects a fake USDC from another issuer", () => {
    expect(classify(pay({ asset_issuer: "GFAKEISSUER" }), memos)).toMatchObject({ status: "unmatched", reason: "ASSET_NOT_ACCEPTED" });
  });
  it("rejects XLM", () => {
    expect(classify(pay({ asset_type: "native", asset_code: undefined, asset_issuer: undefined }), memos).reason).toBe("ASSET_NOT_ACCEPTED");
  });
  it("leaves payments without a known memo unmatched", () => {
    expect(classify(pay({ transaction: { memo_type: "none" } }), memos).reason).toBe("MEMO_MISSING");
    expect(classify(pay({ transaction: { memo: "FT-ZZZZZZZZ", memo_type: "text" } }), memos).reason).toBe("MEMO_UNKNOWN");
  });
  it("never counts a failed transaction", () => {
    expect(classify(pay({ transaction_successful: false }), memos)).toMatchObject({ status: "failed", reason: "TX_FAILED" });
  });
});
