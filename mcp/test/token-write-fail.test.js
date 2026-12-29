// A REFRESH WHOSE KV WRITE FAILS (the review, 2026-12-24). Spotify answers a
// refresh with a new refresh token and stops honouring the old one; the write
// that keeps it had no catch, so one failed put (the day's 1,000 spent, two
// writes in a second) lost the new token and signed the house out.

import { test } from "node:test";
import assert from "node:assert/strict";

import { __test } from "../worker.js";
import { makeEnv } from "./harness.js";
import { SPOTIFY_OUT_KEY } from "../services.js";

const { getAccessToken, forgetAccessTokens } = __test;
const AT = "2026-12-01T00:00:00.000Z";
const LIMIT = "KV put() limit exceeded for the day.";

// A service that rotates as Spotify does: only the newest refresh token
// works, and a replaced one answers invalid_grant. Either service's address.
function rotating(first = "r1") {
  const inner = globalThis.fetch;
  const s = { live: first, n: Number(first.slice(1)), sent: [], onRefresh: null };
  globalThis.fetch = async (u, init = {}) => {
    const { hostname } = new URL(String(u));
    if (hostname !== "accounts.spotify.com" && hostname !== "auth.tidal.com") return new Response("not faked", { status: 500 });
    const rt = new URLSearchParams(String(init.body)).get("refresh_token");
    s.sent.push(rt);
    if (rt !== s.live) return new Response('{"error":"invalid_grant"}', { status: 400 });
    s.n += 1;
    s.live = `r${s.n}`;
    await s.onRefresh?.();
    return Response.json({ access_token: `a${s.n}`, refresh_token: s.live, expires_in: 3600 });
  };
  s.restore = () => { globalThis.fetch = inner; forgetAccessTokens(); };
  return s;
}

// A house whose token store refuses the next `n` writes, and one that counts
// what reaches the station object.
function house(service = "spotify") {
  const e = makeEnv();
  const kv = e.TOKENS, put = kv.put.bind(kv);
  kv.fail = 0;
  kv.tries = 0;
  kv.put = async (...a) => {
    kv.tries += 1;
    if (kv.fail > 0) { kv.fail -= 1; throw new Error(LIMIT); }
    return put(...a);
  };
  kv.seed = (rec) => put(service, JSON.stringify(rec));
  kv.rec = async () => JSON.parse(await kv.get(service));
  const ops = [];
  const get = e.STATION.get.bind(e.STATION);
  e.STATION.down = false;
  e.STATION.get = (id) => ({ fetch: async (u, init) => {
    const { op } = JSON.parse(init.body);
    if (op.startsWith("token-")) {
      ops.push(op);
      if (e.STATION.down) throw new Error("the object is away");
    }
    return get(id).fetch(u, init);
  } });
  return { e, kv, ops };
}
const old = (over = {}) => ({ refresh_token: "r1", access_token: "a1", expires_at: 0, login_at: AT, account: { id: "h", name: "House" }, ...over });
// The kept access token's hour, gone by.
const expire = (e, service = "spotify") => {
  const k = `tokens:${service}`, had = e.STATION.tokensKept.get(k);
  if (had) e.STATION.tokensKept.set(k, { ...had, rec: { ...had.rec, expires_at: 0 } });
};

test("the normal path: one write, one question to the object at a refresh, none while the stored token is good", async () => {
  const { e, kv, ops } = house();
  const s = rotating();
  try {
    await kv.seed(old());
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    assert.equal(kv.tries, 1);
    assert.deepEqual(ops, ["token-read"]);
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    assert.deepEqual(ops, ["token-read"], "a stored token with time left asks nothing");
  } finally { s.restore(); }
});

test("a put that throws once is tried again, and the new token is kept in KV", async () => {
  const { e, kv, ops } = house();
  const s = rotating();
  try {
    await kv.seed(old());
    kv.fail = 1;
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    assert.equal((await kv.rec()).refresh_token, "r2");
    assert.equal((await kv.rec()).login_at, AT);
    assert.deepEqual(ops, ["token-read"], "nothing kept in the object");
  } finally { s.restore(); }
});

for (const service of ["spotify", "tidal"]) {
  test(`${service}: a put that always throws loses nothing: a new isolate goes on from the object, and KV takes over again`, async () => {
    const { e, kv } = house(service);
    const s = rotating();
    try {
      await kv.seed(old());
      kv.fail = Infinity;
      forgetAccessTokens();
      assert.equal(await getAccessToken(e, service), "a2", "the request has its token");
      assert.equal((await kv.rec()).refresh_token, "r1");

      // A new isolate, within the hour: the kept access token, no refresh.
      forgetAccessTokens();
      assert.equal(await getAccessToken(e, service), "a2");
      assert.deepEqual(s.sent, ["r1"]);

      // The hour gone and KV still refusing: on from r2, and r3 is kept.
      expire(e, service);
      forgetAccessTokens();
      assert.equal(await getAccessToken(e, service), "a3");
      expire(e, service);
      forgetAccessTokens();

      // KV takes writes again: the record goes home and the object lets go.
      kv.fail = 0;
      assert.equal(await getAccessToken(e, service), "a4");
      assert.deepEqual(s.sent, ["r1", "r2", "r3"], "never a token already replaced");
      const rec = await kv.rec();
      assert.equal(rec.refresh_token, "r4");
      assert.equal(rec.login_at, AT);
      assert.deepEqual(rec.account, { id: "h", name: "House" });
      assert.deepEqual(Object.keys(rec).sort(), ["access_token", "account", "expires_at", "login_at", "refresh_token"]);
      assert.equal(e.STATION.tokensKept.size, 0);
      assert.equal(await e.PROGRAMS.get(SPOTIFY_OUT_KEY), null, "never called signed out");
    } finally { s.restore(); }
  });
}

test("the first run, from the bootstrap secret with nothing in KV, is kept too", async () => {
  const { e, kv } = house();
  const s = rotating();
  try {
    await kv.delete("spotify");
    e.SPOTIFY_REFRESH_TOKEN = "r1";
    kv.fail = Infinity;
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    assert.deepEqual(s.sent, ["r1"]);
  } finally { s.restore(); }
});

test("KV and the object both failing: the request still has its token, and this isolate goes on from the new one", async () => {
  const { e, kv } = house();
  const s = rotating();
  const now = Date.now;
  try {
    await kv.seed(old());
    kv.fail = Infinity;
    e.STATION.down = true;
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    // The hour passes in the same isolate; both stores are back.
    Date.now = () => now() + 3600_000;
    kv.fail = 0;
    e.STATION.down = false;
    assert.equal(await getAccessToken(e), "a3");
    assert.deepEqual(s.sent, ["r1", "r2"]);
    assert.equal((await kv.rec()).refresh_token, "r3");
  } finally { Date.now = now; s.restore(); }
});

test("a reconnect made since is what counts: the kept record is passed over, then let go", async () => {
  const { e, kv } = house();
  const s = rotating();
  const later = "2026-12-20T00:00:00.000Z";
  try {
    await kv.seed(old());
    kv.fail = Infinity;
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a2");
    assert.equal(e.STATION.tokensKept.size, 1);

    // Reconnected: KV holds a new sign-in, its first hour already gone.
    kv.fail = 0;
    await kv.seed(old({ refresh_token: "r10", login_at: later }));
    Object.assign(s, { live: "r10", n: 10, sent: [] });
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a11");
    assert.deepEqual(s.sent, ["r10"], "the new sign-in, not the kept one");
    assert.equal((await kv.rec()).login_at, later);
    assert.equal(e.STATION.tokensKept.size, 0);
  } finally { s.restore(); }
});

test("a reconnect between the failed write and the second try is not written over", async () => {
  const { e, kv } = house();
  const s = rotating();
  const later = "2026-12-20T00:00:00.000Z";
  try {
    await kv.seed(old());
    const put = kv.put;
    kv.put = async () => {
      kv.put = put;
      await kv.seed(old({ refresh_token: "new-rt", access_token: "new-at", expires_at: Date.now() + 3600_000, login_at: later }));
      throw new Error("KV PUT failed: 429 Too Many Requests");
    };
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "new-at");
    assert.equal((await kv.rec()).refresh_token, "new-rt");
    assert.equal(e.STATION.tokensKept.size, 0);
  } finally { s.restore(); }
});

test("no token is logged, put in the programs store, or handed out for any record but the one it follows", async () => {
  const { e, kv } = house();
  const s = rotating("r771");
  const said = [], was = { log: console.log, warn: console.warn, error: console.error };
  for (const k of Object.keys(was)) console[k] = (...a) => said.push(a.map(String).join(" "));
  try {
    await kv.seed(old({ refresh_token: "r771" }));
    kv.fail = Infinity;
    forgetAccessTokens();
    assert.equal(await getAccessToken(e), "a772");
    assert.ok(said.length >= 1, "the failure is said");
    assert.ok(!/[ra]77[12]/.test(said.join("\n")));
    assert.ok(!/[ra]77[12]/.test(JSON.stringify([...e.PROGRAMS.store])));
    const ask = async (args) => (await e.STATION.get("household").fetch("https://station/",
      { method: "POST", body: JSON.stringify({ op: "token-read", args }) })).json();
    assert.deepEqual(await ask({ service: "spotify" }), { ok: true, held: true, rec: null });
    assert.deepEqual(await ask({ service: "spotify", follows: "0".repeat(16) }), { ok: true, held: true, rec: null });
    assert.equal((await ask({ service: "elsewhere" })).ok, false);
  } finally { Object.assign(console, was); s.restore(); }
});
