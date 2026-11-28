/** Crockford base32 without I, L, O, U: easy to read aloud and type. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const RE = /^FT-[0-9A-HJKMNP-TV-Z]{8}$/;

/** Campaign memo, e.g. "FT-7K3Q9XQ2" (11 bytes, well under Stellar's 28-byte MEMO_TEXT limit). */
export function generateRefCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = random(8);
  return "FT-" + Array.from(bytes, (b) => ALPHABET[b % 32]).join("");
}

/** Normalises user/wallet input: trims, uppercases, maps look-alikes (O→0, I/L→1). Returns null if it isn't a FundTrail memo. */
export function parseRefCode(memo: string | null | undefined): string | null {
  if (!memo) return null;
  const s = memo.trim().toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1");
  const fixed = s.startsWith("FT-") ? s : s.startsWith("FT") ? `FT-${s.slice(2)}` : s;
  return RE.test(fixed) ? fixed : null;
}
