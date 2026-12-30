import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { normalizeDatabaseUrl, wantsChannelBinding } from "./connection-string";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

// SSL is configured exclusively through the URL's sslmode (verify-full for
// remote hosts). No separate `ssl` option is passed to the Pool, so there is
// a single source of truth and no conflicting configuration.
// channel_binding from the URL is mirrored onto the Pool, because node-postgres
// ignores it in the connection string.
export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: normalizeDatabaseUrl(databaseUrl),
    enableChannelBinding: wantsChannelBinding(databaseUrl),
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
