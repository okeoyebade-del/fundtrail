/**
 * Demo wallet for Stellar TESTNET, standing in for the organization's and donor's own wallets
 * (Freighter, Lobstr…). Keys come from .env.testnet (git-ignored). FundTrail itself never sees them.
 *
 *   node scripts/testnet/wallet.mjs sign "<message>"            ORG signs the ownership message → base64 signature
 *   node scripts/testnet/wallet.mjs donate <amount> [memo]      DONOR pays USDC to ORG (memo optional)
 *   node scripts/testnet/wallet.mjs payout <amount> [memo]      ORG pays USDC to PAYEE (a disbursement)
 *   node scripts/testnet/wallet.mjs balances
 */
import { readFileSync } from "node:fs";
import { Asset, BASE_FEE, Horizon, Keypair, Memo, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";

const env = Object.fromEntries(readFileSync(".env.testnet", "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => l.split("=", 2)));
const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
const server = new Horizon.Server("https://horizon-testnet.stellar.org");
const kp = (role) => Keypair.fromSecret(env[`${role}_SECRET`]);
const [cmd, a1, a2] = process.argv.slice(2);

async function pay(fromRole, toRole, amount, memo) {
  const from = kp(fromRole);
  const account = await server.loadAccount(from.publicKey());
  const b = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: env[`${toRole}_PUBLIC`], asset: USDC, amount }))
    .setTimeout(60);
  if (memo) b.addMemo(Memo.text(memo));
  const tx = b.build();
  tx.sign(from);
  const res = await server.submitTransaction(tx);
  console.log(JSON.stringify({ hash: res.hash, ledger: res.ledger, from: from.publicKey(), to: env[`${toRole}_PUBLIC`], amount, memo: memo ?? null }));
}

if (cmd === "sign") process.stdout.write(Buffer.from(kp("ORG").sign(Buffer.from(a1))).toString("base64") + "\n");
else if (cmd === "donate") await pay("DONOR", "ORG", a1, a2);
else if (cmd === "payout") await pay("ORG", "PAYEE", a1, a2);
else if (cmd === "balances") {
  for (const r of ["ORG", "DONOR", "PAYEE"]) {
    const acc = await server.loadAccount(env[`${r}_PUBLIC`]);
    console.log(r.padEnd(5), env[`${r}_PUBLIC`], "USDC", acc.balances.find((x) => x.asset_code === "USDC")?.balance ?? "-");
  }
} else console.error("usage: sign <message> | donate <amount> [memo] | payout <amount> [memo] | balances");
