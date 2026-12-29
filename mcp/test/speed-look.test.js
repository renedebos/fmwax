// THE LOOK, SIDE BY SIDE (2026-12-24): the limit's stamp and the helper's word
// are read beside the guests and the speakers' keys. The Spotify read still
// waits for all of them, and is never made while Spotify limits the house.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { THROTTLE_KEY } from "../services.js";
import { makeEnv, installFetch, buttons } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";

async function look({ until = 0, helperDown = false } = {}) {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001" });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.HELPER_SECRET = "h".repeat(32);
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus"]);
  e.WIIM_SPEAKERS = JSON.stringify({ "Pro Plus": "192.168.4.57" });
  if (until) await e.PROGRAMS.put(THROTTLE_KEY, JSON.stringify({ until }));
  const log = [];
  const kv = e.PROGRAMS.get.bind(e.PROGRAMS);
  // The limit's stamp is the slowest of all: only a read that waits for it is right.
  e.PROGRAMS.get = async (k, o) => { log.push(`start ${k}`); if (k === THROTTLE_KEY) await new Promise((r) => setTimeout(r, 40)); const v = await kv(k, o); log.push(`end ${k}`); return v; };
  const get = e.STATION.get.bind(e.STATION);
  e.STATION.get = (id) => { const s = get(id); return { fetch: async (u, i) => {
    const op = JSON.parse(i.body).op; log.push(`start ${op}`);
    if (op === "helper-get" && helperDown) throw new Error("the ledger is down");
    return s.fetch(u, i);
  } }; };
  const f = installFetch(), inner = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    const p = new URL(String(u)).pathname;
    if (p === "/v1/me/player") { log.push("spotify"); return Response.json({ is_playing: true, device: { id: "d", name: "Pro Plus" }, context: null,
      item: { id: "a", uri: "spotify:track:a", name: "Song A", duration_ms: 200000, artists: [{ name: "X" }] } }); }
    return inner(u, init);
  };
  try {
    const res = await worker.fetch(new Request(`https://x.test/buttons/${KEY}/playing`), e);
    return { status: res.status, body: await res.json(), log };
  } finally { globalThis.fetch = inner; f.restore(); }
}

test("the helper is asked while the limit's stamp is still being read, and Spotify only after both", async () => {
  const { log, status, body } = await look();
  assert.equal(status, 200);
  assert.ok(log.indexOf("start helper-get") < log.indexOf(`end ${THROTTLE_KEY}`), log.join(", "));
  assert.ok(log.indexOf("spotify") > log.indexOf(`end ${THROTTLE_KEY}`), log.join(", "));
  assert.equal(log.filter((x) => x === "spotify").length, 1);
  assert.equal(log.filter((x) => x === "start helper-get").length, 1);
  assert.match(JSON.stringify(body), /Song A/);
});

test("while Spotify limits the house, the look never asks it", async () => {
  const { log, status } = await look({ until: Date.now() + 600_000 });
  assert.equal(status, 200);
  assert.ok(!log.includes("spotify"), log.join(", "));
});

test("a helper that cannot be asked fails nothing beside it: the look reads Spotify, as before", async () => {
  const { status, body } = await look({ helperDown: true });
  assert.equal(status, 200);
  assert.match(JSON.stringify(body), /Song A/);
});
