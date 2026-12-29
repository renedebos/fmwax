// THE NOTES BEHIND A PLAYER READ (2026-12-24): keeping Spotify's answer for
// the house and the speaker's name stood in front of every pause, skip, move
// and look. They go on after the answer, on waitUntil. What must hold: a
// forget after a playback write is still waited for, and an answer kept late
// never comes back over it.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { playerState, spotify } from "../services.js";
import { station } from "../station.js";
import { makeEnv, installFetch, buttons } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";
const ST = { is_playing: true, device: { id: "d-pro", name: "Pro Plus" }, context: null, progress_ms: 5,
  item: { id: "a", uri: "spotify:track:a", name: "A", duration_ms: 200000, artists: [{ name: "X" }] } };

// The ledger's "player-put" held until `open`, and every step in one list.
function house() {
  const f = installFetch();
  const inner = globalThis.fetch;
  const log = [];
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u)), m = init.method ?? "GET", path = url.pathname.replace(/^\/v1/, "");
    if (!path.startsWith("/me/player")) return inner(u, init);
    log.push(`${m} ${path}`);
    return m === "GET" ? Response.json(ST) : new Response(null, { status: 204 });
  };
  const e = makeEnv();
  e.HELPER_SECRET = "h".repeat(32);
  let open = () => {}, broken = false;
  const gate = new Promise((r) => { open = r; });
  const get = e.STATION.get.bind(e.STATION);
  e.STATION.get = (id) => { const s = get(id); return { fetch: async (u, i) => {
    const op = JSON.parse(i.body).op;
    if (op === "player-put") { await gate; if (broken) throw new Error("the ledger is down"); }
    const r = await s.fetch(u, i);
    if (op.startsWith("player-")) log.push(op);
    return r;
  } }; };
  return { e, log, open, breakIt: () => { broken = true; }, restore: () => { globalThis.fetch = inner; f.restore(); } };
}
const kept = async (e) => (await station(e, "helper-get", {})).player;

test("a late keep does not bring back the answer from before a pause", async () => {
  const h = house();
  const held = [];
  h.e.__after = (p) => held.push(p);
  try {
    const st = await playerState(h.e);
    assert.equal(st.item.name, "A", "answered while the ledger was still busy");
    await spotify(h.e, "PUT", "/me/player/pause");
    assert.deepEqual(h.log, ["GET /me/player", "PUT /me/player/pause", "player-forget"], "the forget was waited for");
    h.open();
    await Promise.all(held);
    assert.equal(h.log.at(-1), "player-put", "the keep landed last");
    assert.equal(await kept(h.e), null, "and was refused");
  } finally { h.restore(); }
});

test("with no write after it, the late keep is kept, as before", async () => {
  const h = house();
  const held = [];
  h.e.__after = (p) => held.push(p);
  try {
    await playerState(h.e);
    h.open();
    await Promise.all(held);
    assert.equal((await kept(h.e)).st.item.name, "A");
  } finally { h.restore(); }
});

test("without a place to put it (the cron), the read waits for the keep", async () => {
  const h = house();
  try {
    let done = false;
    const p = playerState(h.e).then(() => { done = true; });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(done, false);
    h.open();
    await p;
    assert.equal(h.log.at(-1), "player-put");
  } finally { h.restore(); }
});

test("a whole request: the pause answers first, its notes are on waitUntil, and a ledger that fails them changes nothing", async () => {
  for (const fails of [false, true]) {
    const h = house();
    h.e.BUTTONS = buttons({ 1: "0000000000000000000001" });
    h.e.PROGRAM_LIBRARY_KEY = KEY;
    h.e.ROOM_DEVICES = JSON.stringify(["Pro Plus"]);
    if (fails) h.breakIt();
    const held = [];
    try {
      const res = await worker.fetch(new Request(`https://x.test/buttons/${KEY}/wiim/transport`, { method: "POST",
        headers: { accept: "application/json", origin: "https://x.test" }, body: new URLSearchParams({ do: "pause", device: "Pro Plus" }) }),
      h.e, { waitUntil: (p) => held.push(p) });
      const out = await res.json();
      assert.equal(out.code, "ok");
      assert.ok(!h.log.includes("player-put"), "answered before the keep landed");
      assert.ok(held.length >= 2, "the notes and the counters are held");
      h.open();
      await Promise.all(held);
      assert.equal(h.log.includes("player-put"), !fails);
      const n = h.e.STATION.calls;
      assert.ok(n.size > 0, "the calls are still counted, after the notes");
    } finally { h.restore(); }
  }
});
