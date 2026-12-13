/**
 * Replaces personal identifiers (Windows user name and computer name) in
 * strings shown in the UI. Used by "Hide personal details" so screenshots and
 * screen shares do not reveal who or what machine they came from.
 *
 * Matching is deliberately narrow: the user name is replaced only as a whole
 * path segment under `\Users\` or as an entire field, and the computer name
 * only as an entire field or a `COMPUTER\user` prefix. That avoids mangling
 * unrelated text that happens to contain the same word.
 */
export type Redactor = (value: string) => string;

export const PLACEHOLDER_USER = "user";
export const PLACEHOLDER_COMPUTER = "PC";

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function createRedactor(identity: {
  userName: string | null;
  computerName: string | null;
}): Redactor {
  const user = identity.userName?.trim() ?? "";
  const computer = identity.computerName?.trim() ?? "";
  const rules: [RegExp, string][] = [];

  if (user.length >= 2) {
    const u = escapeRegExp(user);
    // C:\Users\<name>\...  (and forward-slash variants)
    rules.push([
      new RegExp(`([\\\\/]Users[\\\\/])${u}(?=[\\\\/"']|$)`, "gi"),
      `$1${PLACEHOLDER_USER}`,
    ]);
    // DOMAIN\<name> as a whole field
    rules.push([new RegExp(`^([^\\\\]+\\\\)${u}$`, "i"), `$1${PLACEHOLDER_USER}`]);
    // <name> as a whole field
    rules.push([new RegExp(`^${u}$`, "i"), PLACEHOLDER_USER]);
  }
  if (computer.length >= 2) {
    const c = escapeRegExp(computer);
    rules.push([new RegExp(`^${c}(?=\\\\|$)`, "i"), PLACEHOLDER_COMPUTER]);
    rules.push([new RegExp(`\\\\\\\\${c}(?=\\\\)`, "gi"), `\\\\${PLACEHOLDER_COMPUTER}`]);
  }

  return (value) =>
    rules.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value);
}

/** Applies `redact` to every string inside a JSON-like value. */
export function redactDeep<T>(value: T, redact: Redactor): T {
  if (typeof value === "string") return redact(value) as T;
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, redact)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = redactDeep(item, redact);
    return out as T;
  }
  return value;
}

/**
 * Reverses profile-path redaction so actions such as "Show in Explorer" act
 * on the real file. Only the `\Users\user` segment is restored.
 */
export function restoreProfilePath(path: string, userName: string | null): string {
  const user = userName?.trim() ?? "";
  if (user.length < 2) return path;
  return path.replace(
    new RegExp(`([\\\\/]Users[\\\\/])${PLACEHOLDER_USER}(?=[\\\\/]|$)`, "i"),
    (_, prefix: string) => `${prefix}${user}`,
  );
}

/**
 * True for addresses that identify this machine on the internet: any IPv4
 * outside private, loopback, link-local, and carrier-grade NAT ranges, and
 * any IPv6 outside loopback, link-local, and unique-local ranges.
 */
export function isPublicAddress(address: string): boolean {
  const a = address.toLowerCase();
  if (a.includes(":")) {
    const mapped = a.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped?.[1]) return isPublicAddress(mapped[1]);
    return !(a === "::" || a === "::1" || /^f[cd]/.test(a) || /^fe[89ab]/.test(a));
  }
  const [o1 = 0, o2 = 0] = a.split(".").map(Number);
  if (o1 === 0 || o1 === 10 || o1 === 127) return false;
  if (o1 === 169 && o2 === 254) return false;
  if (o1 === 172 && o2 >= 16 && o2 <= 31) return false;
  if (o1 === 192 && o2 === 168) return false;
  if (o1 === 100 && o2 >= 64 && o2 <= 127) return false;
  return true;
}

/** Label shown instead of this PC's public address in privacy mode. */
export const HIDDEN_ADDRESS = "your public IP";
