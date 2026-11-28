/**
 * Exact USDC money handling. Stellar amounts have 7 decimal places.
 * We store and compute in bigint "units" (1 USDC = 10_000_000 units) and never use floats for math.
 */
export const DECIMALS = 7;
export const UNIT = 10n ** BigInt(DECIMALS);

const AMOUNT_RE = /^(\d+)(?:\.(\d{1,7}))?$/;

/** "25.5" -> 255000000n. Throws on negatives, exponents, or more than 7 decimals. */
export function parseAmount(input: string): bigint {
  const s = input.trim();
  const m = AMOUNT_RE.exec(s);
  if (!m) throw new Error(`Invalid amount: "${input}"`);
  const whole = BigInt(m[1]);
  const frac = BigInt((m[2] ?? "").padEnd(DECIMALS, "0"));
  return whole * UNIT + frac;
}

export function toUnits(value: bigint | string): bigint {
  return typeof value === "bigint" ? value : BigInt(value);
}

/** 255000000n -> "25.5000000" (Stellar's canonical 7-decimal string). */
export function toStellarAmount(units: bigint | string): string {
  const u = toUnits(units);
  const neg = u < 0n;
  const abs = neg ? -u : u;
  const whole = abs / UNIT;
  const frac = (abs % UNIT).toString().padStart(DECIMALS, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

/** Human display: 1240000000n -> "1,240.00" (rounds half-up to `decimals`). */
export function formatUsdc(units: bigint | string, decimals = 2): string {
  const u = toUnits(units);
  const neg = u < 0n;
  const abs = neg ? -u : u;
  const scale = 10n ** BigInt(DECIMALS - decimals);
  const rounded = (abs + scale / 2n) / scale; // half-up
  const factor = 10n ** BigInt(decimals);
  const whole = rounded / factor;
  const frac = decimals > 0 ? "." + (rounded % factor).toString().padStart(decimals, "0") : "";
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "−" : ""}${wholeStr}${frac}`;
}

/** Only for animation/visual scale (progress bars, odometers). Never for accounting. */
export function unitsToNumber(units: bigint | string): number {
  return Number(toUnits(units)) / Number(UNIT);
}

export function percent(part: bigint | string, whole: bigint | string): number {
  const w = toUnits(whole);
  if (w === 0n) return 0;
  return Number((toUnits(part) * 10000n) / w) / 100;
}

export const usdc = (amount: number) => parseAmount(String(amount));
