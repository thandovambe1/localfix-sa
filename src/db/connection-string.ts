/**
 * Normalises the PostgreSQL connection string so that SSL is always verified
 * with full certificate + hostname checks for remote databases (Neon, etc.).
 *
 * Why this exists:
 *   `pg-connection-string` treats `sslmode=prefer|require|verify-ca` as aliases
 *   for `verify-full` and prints a deprecation warning on every such URL. The
 *   warning is about the URL itself, so the correct fix is to make the URL say
 *   `sslmode=verify-full` explicitly, not to silence the warning.
 *
 * Rules:
 *   - Remote host, no sslmode / prefer / require / verify-ca  -> sslmode=verify-full
 *   - Remote host, sslmode=verify-full                         -> unchanged
 *   - Remote host, sslmode=disable / allow                     -> throws (never disable SSL)
 *   - Loopback host (127.0.0.1, localhost, ::1)                -> unchanged (local dev DB)
 *
 * The Pool is created from this single URL only. No separate `ssl` option is
 * passed, so DATABASE_URL and the Pool config can never conflict.
 */

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

const UPGRADE_TO_VERIFY_FULL = new Set([
  "prefer",
  "require",
  "verify-ca",
]);

export function normalizeDatabaseUrl(rawUrl: string): string {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL");
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("DATABASE_URL must use the postgresql:// scheme");
  }

  if (LOOPBACK_HOSTS.has(url.hostname)) {
    return rawUrl;
  }

  const sslmode = url.searchParams.get("sslmode");

  if (sslmode === "disable" || sslmode === "allow") {
    throw new Error(
      `DATABASE_URL sets sslmode=${sslmode} for a remote host. SSL must not be disabled; use sslmode=verify-full.`,
    );
  }

  if (sslmode === null || UPGRADE_TO_VERIFY_FULL.has(sslmode)) {
    url.searchParams.set("sslmode", "verify-full");
    return url.toString();
  }

  // sslmode=verify-full (or any other explicit value) is passed through unchanged.
  return rawUrl;
}

/**
 * Returns true when the URL asks for SCRAM channel binding (`channel_binding=require`
 * or `prefer`). node-postgres does not read `channel_binding` from the URL, so the
 * Pool must enable it explicitly via `enableChannelBinding`. This is an
 * authentication setting, not an SSL setting, so it does not conflict with sslmode.
 */
export function wantsChannelBinding(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  const value = url.searchParams.get("channel_binding");
  return value === "require" || value === "prefer";
}
