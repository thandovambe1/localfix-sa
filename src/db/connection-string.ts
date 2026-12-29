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
