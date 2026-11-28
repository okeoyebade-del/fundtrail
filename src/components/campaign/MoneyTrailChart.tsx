import { formatUsdc, toUnits, usdc } from "@/lib/money";
import { shortHash } from "@/lib/format";
import type { Contribution, Disbursement, Financials } from "@/lib/types";

const H = 400; // px for the full verified-in total
const L = { x: 200, w: 20 }; // left nodes
const M = { x: 640, w: 30 }; // campaign node
const R = { x: 1080, w: 20 }; // right nodes

const band = (x1: number, y1a: number, y1b: number, x2: number, y2a: number, y2b: number) => {
  const cx = (x1 + x2) / 2;
  return `M${x1} ${y1a} C${cx} ${y1a} ${cx} ${y2a} ${x2} ${y2a} L${x2} ${y2b} C${cx} ${y2b} ${cx} ${y1b} ${x1} ${y1b} Z`;
};

/**
 * Sankey-style "follow the money" view, computed from verified records only.
 * Solid = backed by Stellar transactions. Hatched + dashed = organizer claims with no chain evidence.
 */
export function MoneyTrailChart({ financials, contributions, disbursements }: { financials: Financials; contributions: Contribution[]; disbursements: Disbursement[] }) {
  const total = toUnits(financials.verifiedIn);
  if (total === 0n) {
    return <div className="rounded-[28px] border border-line bg-white p-10 text-center text-muted">No verified donations yet. The trail starts with the first gift.</div>;
  }
  const scale = (u: bigint) => Number((u * BigInt(H * 1000)) / total) / 1000;

  // Left: verified gifts grouped by size
  const groups = [
    { label: "Gifts of 100+", test: (u: bigint) => u >= usdc(100) },
    { label: "Gifts of 25–99", test: (u: bigint) => u >= usdc(25) && u < usdc(100) },
    { label: "Gifts under 25", test: (u: bigint) => u < usdc(25) },
  ]
    .map((g) => {
      const rows = contributions.filter((c) => c.status === "verified" && c.amount && g.test(toUnits(c.amount)));
      return { label: g.label, count: rows.length, sum: rows.reduce((a, c) => a + toUnits(c.amount!), 0n) };
    })
    .filter((g) => g.sum > 0n);

  // Right: verified payouts + verified balance
  const payouts = disbursements.filter((d) => d.evidenceType === "onchain" && d.verification === "verified");
  const balance = toUnits(financials.verifiedBalance);
  const selfReported = toUnits(financials.selfReportedOut);
  const right = [
    ...payouts.map((d) => ({ kind: "payout" as const, label: d.recipientReference.split(" · ")[0], sub: `✓ ${formatUsdc(d.amount)} · tx ${shortHash(d.txHash ?? "")}`, sum: toUnits(d.amount) })),
    ...(balance > 0n ? [{ kind: "balance" as const, label: `Verified balance ${formatUsdc(balance)}`, sub: "verified in − verified out", sum: balance }] : []),
  ];

  const top = 70;
  const lGap = 20;
  const rGap = 24;
  let ly = top - ((groups.length - 1) * lGap) / 2 + 10;
  let my = top;
  const leftNodes = groups.map((g) => {
    const h = scale(g.sum);
    const node = { ...g, y: ly, h, my };
    ly += h + lGap;
    my += h;
    return node;
  });
  let ry = top - ((right.length - 1) * rGap) / 2 + 10;
  let mo = top;
  const rightNodes = right.map((r) => {
    const h = scale(r.sum);
    const node = { ...r, y: ry, h, mo };
    ry += h + rGap;
    mo += h;
    return node;
  });
  const height = Math.max(ly, ry, top + H) + 60;
  const balanceNode = rightNodes.find((n) => n.kind === "balance");
  const srH = balanceNode ? Math.min(scale(selfReported), balanceNode.h) : 0;

  return (
    <figure className="m-0 rounded-[28px] border border-line bg-white px-4 py-7 sm:px-7">
      <svg
        viewBox={`0 0 1400 ${height}`}
        className="block h-auto w-full font-sans"
        role="img"
        aria-label={`Flow of ${formatUsdc(total)} verified USDC: ${payouts.length} verified payouts and a verified balance of ${formatUsdc(balance)}. ${selfReported > 0n ? `${formatUsdc(selfReported)} is self-reported as spent.` : ""}`}
      >
        <defs>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="3" height="8" fill="#475569" fillOpacity=".2" />
          </pattern>
        </defs>
        <g style={{ animation: "wipe-in 1.8s cubic-bezier(.65,0,.35,1) both" }}>
          {leftNodes.map((n, i) => (
            <path key={n.label} d={band(L.x + L.w, n.y, n.y + n.h, M.x, n.my, n.my + n.h)} fill="#047857" fillOpacity={0.2 - i * 0.04} />
          ))}
          {rightNodes.map((n) => (
            <path
              key={n.label}
              d={band(M.x + M.w, n.mo, n.mo + n.h, R.x, n.y, n.y + n.h)}
              fill={n.kind === "payout" ? "#2E5BFF" : "#0B0D17"}
              fillOpacity={n.kind === "payout" ? 0.22 : 0.1}
              className="transition-[fill-opacity] duration-300 hover:fill-opacity-40"
            />
          ))}
          {balanceNode && srH > 0 && (
            <path
              d={band(M.x + M.w, balanceNode.mo + balanceNode.h - srH, balanceNode.mo + balanceNode.h, R.x, balanceNode.y + balanceNode.h - srH, balanceNode.y + balanceNode.h)}
              fill="url(#hatch)"
              stroke="#475569"
              strokeWidth={1.5}
              strokeDasharray="6 6"
              style={{ animation: "march 1.4s linear infinite" }}
            />
          )}
        </g>

        {leftNodes.map((n) => (
          <g key={n.label}>
            <rect x={L.x} y={n.y} width={L.w} height={Math.max(n.h, 2)} rx={4} fill="#047857" />
            <text x={L.x - 12} y={n.y + n.h / 2 - 4} textAnchor="end" fontSize="15" fontWeight="700" fill="#0B0D17">{n.label}</text>
            <text x={L.x - 12} y={n.y + n.h / 2 + 16} textAnchor="end" fontSize="13" fill="#5B5F6B">{n.count} gifts · {formatUsdc(n.sum)}</text>
          </g>
        ))}

        <rect x={M.x} y={top} width={M.w} height={H} rx={6} fill="#0B0D17" />
        <text x={M.x + M.w / 2} y={top - 26} textAnchor="middle" fontSize="16" fontWeight="800" fill="#0B0D17">CAMPAIGN</text>
        <text x={M.x + M.w / 2} y={top - 8} textAnchor="middle" fontSize="13" fontWeight="700" fill="#047857">✓ {formatUsdc(total)} verified in</text>
        {financials.pendingCount > 0 && (
          <text x={M.x + M.w / 2} y={top + H + 26} textAnchor="middle" fontSize="13" fill="#B45309">+ {financials.pendingCount} pending, added once verified</text>
        )}

        {rightNodes.map((n) => (
          <g key={n.label}>
            <rect x={R.x} y={n.y} width={R.w} height={Math.max(n.h - (n.kind === "balance" ? srH : 0), 2)} rx={4} fill={n.kind === "payout" ? "#2E5BFF" : "#0B0D17"} />
            <text x={R.x + 36} y={n.y + Math.min(n.h, 60) / 2 - 2} fontSize="15" fontWeight="700" fill="#0B0D17">{n.label}</text>
            <text x={R.x + 36} y={n.y + Math.min(n.h, 60) / 2 + 18} fontSize="13" fill={n.kind === "payout" ? "#1E40D8" : "#5B5F6B"}>{n.sub}</text>
          </g>
        ))}
        {balanceNode && srH > 0 && (
          <g>
            <rect x={R.x} y={balanceNode.y + balanceNode.h - srH} width={R.w} height={srH} rx={4} fill="#fff" stroke="#475569" strokeWidth={2} strokeDasharray="4 3" />
            <text x={R.x + 36} y={balanceNode.y + balanceNode.h - srH / 2 + 2} fontSize="14" fontWeight="700" fill="#475569">✎ {formatUsdc(selfReported)} self-reported</text>
            <text x={R.x + 36} y={balanceNode.y + balanceNode.h - srH / 2 + 20} fontSize="13" fill="#475569">no transaction · not verified</text>
          </g>
        )}
      </svg>
      <figcaption className="mt-3 text-[13px] text-muted">Solid flows are backed by Stellar transactions. The hatched part is spending the organizer reported without a transaction.</figcaption>
    </figure>
  );
}
