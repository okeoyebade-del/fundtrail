/**
 * Creates the demo's Stellar TESTNET wallets (idempotent):
 *   ORG    the organization's designated receiving account (the org holds this key, not FundTrail)
 *   DONOR  a donor wallet that sends USDC donations
 *   PAYEE  a supplier the organization pays (disbursement recipient)
 * Each is funded with test XLM by Friendbot and given a USDC trustline.
 * Keys are written to .env.testnet (git-ignored). Testnet only: these keys hold no real value.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";

const HORIZON = "https://horizon-testnet.stellar.org";
const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
const FILE = ".env.testnet";
const server = new Horizon.Server(HORIZON);

const env = existsSync(FILE) ? Object.fromEntries(readFileSync(FILE, "utf8").split("\n").filter((l) => l.includes("=")).map((l) => l.split("=", 2))) : {};
const roles = ["ORG", "DONOR", "PAYEE"];
for (const r of roles) if (!env[`${r}_SECRET`]) env[`${r}_SECRET`] = Keypair.random().secret();
writeFileSync(FILE, "# Stellar TESTNET demo wallets (no real value). Never use on mainnet.\n" + roles.flatMap((r) => [`${r}_PUBLIC=${Keypair.fromSecret(env[`${r}_SECRET`]).publicKey()}`, `${r}_SECRET=${env[`${r}_SECRET`]}`]).join("\n") + "\n");

for (const r of roles) {
  const kp = Keypair.fromSecret(env[`${r}_SECRET`]);
  let account;
  try {
    account = await server.loadAccount(kp.publicKey());
  } catch {
    const res = await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
    if (!res.ok) throw new Error(`Friendbot failed for ${r}: ${res.status}`);
    account = await server.loadAccount(kp.publicKey());
  }
  const hasTrust = account.balances.some((b) => b.asset_code === "USDC" && b.asset_issuer === USDC.issuer);
  if (!hasTrust) {
    const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).addOperation(Operation.changeTrust({ asset: USDC })).setTimeout(60).build();
    tx.sign(kp);
    await server.submitTransaction(tx);
    account = await server.loadAccount(kp.publicKey());
  }
  const bal = (code) => account.balances.find((b) => (code === "XLM" ? b.asset_type === "native" : b.asset_code === code))?.balance ?? "0";
  console.log(`${r.padEnd(5)} ${kp.publicKey()}  XLM ${bal("XLM")}  USDC ${bal("USDC")}`);
}
