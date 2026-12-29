import assert from "node:assert/strict";


// Loaded at runtime by file URL so Node's ESM resolver can use the .ts extension
// (keeps tsconfig unchanged).
const helperUrl = new URL("../src/db/connection-string.ts", import.meta.url);
const { normalizeDatabaseUrl, wantsChannelBinding } = (await import(helperUrl.href)) as {
  normalizeDatabaseUrl: (url: string) => string;
  wantsChannelBinding: (url: string) => boolean;
};


const neon = "postgresql://user:pass@ep-test.us-east-2.aws.neon.tech/neondb";

// Remote host without sslmode -> verify-full
assert.equal(
  new URL(normalizeDatabaseUrl(neon)).searchParams.get("sslmode"),
  "verify-full",
);

// Weak aliases are upgraded to verify-full
for (const mode of ["prefer", "require", "verify-ca"]) {
  const out = normalizeDatabaseUrl(`${neon}?sslmode=${mode}`);
  assert.equal(new URL(out).searchParams.get("sslmode"), "verify-full", mode);
}

// Existing query params are preserved
const withParams = normalizeDatabaseUrl(`${neon}?sslmode=require&connect_timeout=10`);
assert.equal(new URL(withParams).searchParams.get("connect_timeout"), "10");
assert.equal(new URL(withParams).searchParams.get("sslmode"), "verify-full");

// verify-full passes through unchanged
const vf = `${neon}?sslmode=verify-full`;
assert.equal(normalizeDatabaseUrl(vf), vf);

// Loopback (local dev) passes through unchanged
const local = "postgresql://postgres:postgres@127.0.0.1:5432/app_db";
assert.equal(normalizeDatabaseUrl(local), local);

// SSL must never be disabled for remote hosts
assert.throws(() => normalizeDatabaseUrl(`${neon}?sslmode=disable`), /must not be disabled/);
assert.throws(() => normalizeDatabaseUrl(`${neon}?sslmode=allow`), /must not be disabled/);

// Invalid input is rejected
assert.throws(() => normalizeDatabaseUrl("not a url"), /not a valid/);
assert.throws(() => normalizeDatabaseUrl("mysql://a@b.com/db"), /postgresql:\/\//);

// The normalised URL must parse with pg-connection-string WITHOUT the deprecation warning
const warnings: string[] = [];
process.on("warning", (w) => {
  if (/SSL|sslmode/i.test(w.message)) warnings.push(w.message);
});
const { parse } = await import("pg-connection-string");
const parsed = parse(normalizeDatabaseUrl(`${neon}?sslmode=require`));
assert.equal(parsed.sslmode, "verify-full");
assert.ok(parsed.ssl && typeof parsed.ssl === "object");
await new Promise((r) => setImmediate(r));
assert.equal(warnings.length, 0, `unexpected warnings: ${warnings.join(" | ")}`);

// channel_binding=require (Neon default string) is kept and mirrored onto the Pool
const cb = `${neon}?sslmode=require&channel_binding=require`;
const cbOut = normalizeDatabaseUrl(cb);
assert.equal(new URL(cbOut).searchParams.get("sslmode"), "verify-full");
assert.equal(new URL(cbOut).searchParams.get("channel_binding"), "require");
assert.equal(wantsChannelBinding(cb), true);
assert.equal(wantsChannelBinding(neon), false);
assert.equal(wantsChannelBinding(`${neon}?channel_binding=disable`), false);

console.log("db connection-string tests: all passed");
