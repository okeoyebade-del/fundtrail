/** Middle-truncate a hash or Stellar key: 9f3ac21e…be51c21 -> 9f3a…c21 */
export function shortHash(value: string, head = 4, tail = 3): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function shortKey(key: string): string {
  return shortHash(key, 4, 4);
}

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

const dateOnly = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "28 Nov, 10:42" in UTC (deterministic on server and client). */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso)).replace(",", "");
}

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

export function formatDayMonth(iso: string): string {
  return dayMonth.format(new Date(iso));
}

export function pluralize(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}
