// ONE READ OF THE SAME THING PER PAGE (2026-12-24): while one of the owner's
// pages is drawn, the endless state, the helper's view and a speaker's keys
// are each read once, whoever asks. Never on a press, never across requests,
// a copy each, and let go by a write.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { endlessLoad, endlessUpdate } from "../endless.js";
import { keepReading, readReadings } from "../room.js";
import { station } from "../station.js";
import { makeEnv, installFetch, buttons } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";
const TABLE = "<KeyList><Key3><Name>Jazz FM_#~2026-09-01 10:00:00</Name><Source>newTuneIn</Source></Key3></KeyList>";
const BOX = [{ name: "Pro Plus", slug: "pro-plus" }];

function env() {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001", 5: "0000000000000000000005" });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.HELPER_SECRET = "h".repeat(32);
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus"]);
  e.WIIM_SPEAKERS = JSON.stringify({ "Pro Plus": "192.168.4.57" });
  e.ENDLESS = JSON.stringify({ mode: "live", presets: [{ button: 5, dj: "hank", playlist: "0000000000000000000005" }] });
  const ops = [], gets = [];
  const fail = new Set();
  const get = e.STATION.get.bind(e.STATION);
  e.STATION.get = (id) => { const s = get(id); return { fetch: (u, i) => {
    const op = JSON.parse(i.body).op; ops.push(op);
    if (fail.delete(op)) return Promise.reject(new Error("no answer"));
    return s.fetch(u, i);
  } }; };
  const kv = e.PROGRAMS.get.bind(e.PROGRAMS);
  e.PROGRAMS.get = (k, o) => { gets.push(k); return kv(k, o); };
  return { e, ops, gets, fail, n: (op) => ops.filter((x) => x === op).length };
}

test("asked together or one after another, one read; each caller has a copy of its own", async () => {
  const h = env();
  h.e.__once = new Map();
  const [a, b] = await Promise.all([endlessLoad(h.e), endlessLoad(h.e)]);
  a.sessions["5"] = { changed: true };
  assert.deepEqual(b.sessions, {});
  assert.deepEqual((await endlessLoad(h.e)).sessions, {});
  assert.equal(h.n("endless-get"), 1);
  await h.e.PROGRAMS.put("reading:pro-plus", JSON.stringify({ at: "x", presets: [{ btn: 1, name: "One" }] }));
  const r1 = await readReadings(h.e, BOX), r2 = await readReadings(h.e, BOX);
  r1["pro-plus"].presets.pop();
  assert.equal(r2["pro-plus"].presets.length, 1);
  assert.equal(h.gets.filter((k) => k === "reading:pro-plus").length, 1);
});

test("without it (a press, the cron) every ask is a read", async () => {
  const h = env();
  await endlessLoad(h.e); await endlessLoad(h.e);
  await readReadings(h.e, BOX); await readReadings(h.e, BOX);
  assert.equal(h.n("endless-get"), 2);
  assert.equal(h.gets.filter((k) => k === "reading:pro-plus").length, 2);
});

test("a write lets the copy go: what was written is what is read next, by this page's own changes and a new reading", async () => {
  const h = env();
  h.e.__once = new Map();
  await endlessLoad(h.e);
  // Something else changed it since the page read it: a change starts from the ledger, not the copy.
  await station({ ...h.e, __once: null }, "endless-put", { doc: { lastLook: 7 } });
  let saw = null;
  const out = await endlessUpdate(h.e, (st) => { saw = st.lastLook; st.runs = 3; return { status: "ok" }; });
  assert.equal(out.status, "ok");
  assert.equal(saw, 7);
  assert.equal(h.n("endless-put"), 2, "landed at the first try");
  assert.equal((await endlessLoad(h.e)).runs, 3);
  assert.equal((await readReadings(h.e, BOX))["pro-plus"], null);
  await keepReading(h.e, BOX[0], TABLE);
  assert.equal((await readReadings(h.e, BOX))["pro-plus"].presets[0].name, "Jazz FM");
  await station(h.e, "helper-put", { doc: { at: 1, speakers: {} } });
  assert.equal(h.e.__once.has("helper-get"), false);
});

test("a read that failed is not shared: the next asks for itself", async () => {
  const h = env();
  h.e.__once = new Map();
  h.fail.add("endless-get");
  const [a, b] = await Promise.allSettled([endlessLoad(h.e), endlessLoad(h.e)]);
  assert.equal(a.status, "rejected");
  assert.equal(b.status, "fulfilled");
  assert.ok(await endlessLoad(h.e));
});

test("the DJs page asks once for each; a press shares nothing, and the next page reads again", async () => {
  const f = installFetch();
  try {
    const h = env();
    const page = () => worker.fetch(new Request(`https://x.test/buttons/${KEY}/djs`, { headers: { accept: "text/html" } }), h.e);
    const one = await (await page()).text();
    assert.equal(h.n("endless-get"), 1);
    assert.equal(h.n("helper-get"), 1);
    assert.equal(h.gets.filter((k) => k === "reading:pro-plus").length, 1);
    // Another request, after a change: nothing is carried over.
    await station(h.e, "endless-put", { doc: { assign: { 5: { dj: "pub-rock" } } } });
    h.ops.length = 0;
    const two = await (await page()).text();
    assert.equal(h.n("endless-get"), 1);
    assert.notEqual(one, two, "the page shows who is on the preset now");
    assert.equal("__once" in h.e, false, "never on the house's own env");
  } finally { f.restore(); }
});
