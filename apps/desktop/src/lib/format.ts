/** Formats a size given in KiB as a short human-readable string. */
export function formatKib(kib: number): string {
  if (kib < 1024) return `${kib} KB`;
  const mb = kib / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

/** Formats a CPU percentage, hiding noise below 0.1%. */
export function formatPercent(value: number): string {
  if (value < 0.1) return "0%";
  return `${value < 10 ? value.toFixed(1) : Math.round(value)}%`;
}

/** Formats an ISO timestamp relative to `now`, e.g. "5 min ago". */
export function formatRelative(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "Unknown";
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hr ago`;
  return `${Math.round(hours / 24)} days ago`;
}

/** Formats a socket endpoint, bracketing IPv6 addresses. */
export function formatEndpoint(address: string, port: number | null | undefined): string {
  const host = address.includes(":") ? `[${address}]` : address;
  return port == null ? host : `${host}:${port}`;
}

/** Splits a Windows path into folder and file name. */
export function splitPath(path: string): { dir: string; file: string } {
  const index = path.lastIndexOf("\\");
  return index < 0
    ? { dir: "", file: path }
    : { dir: path.slice(0, index), file: path.slice(index + 1) };
}
