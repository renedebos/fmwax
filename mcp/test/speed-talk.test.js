// TALK'S DOORS ASK ONLY FOR WHAT THEY USE (2026-12-24): the usual speaker is
// said by the page and to the session; a spoken command, a beat and a hang-up
// worked it out, a ledger call each, and threw it away.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { makeEnv, installFetch, buttons } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";

test("the page and the session still know the speaker; tool, beat and closed never ask the helper for it", async () => {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001" });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.HELPER_SECRET = "h".repeat(32);
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Kitchen Echo"]);
  e.OPENAI_API_KEY = "sk-test";
  const ops = [];
  const get = e.STATION.get.bind(e.STATION);
  e.STATION.get = (id) => { const s = get(id); return { fetch: (u, i) => { ops.push(JSON.parse(i.body).op); return s.fetch(u, i); } }; };
  let sent = null;
  const f = installFetch({ openai: ({ body }) => { sent = JSON.stringify(body);
    return new Response(JSON.stringify({ session: { id: "live_abc" }, transport: { type: "webrtc", sdp: "v=0\r\n" } }), { status: 201 }); } });
  const post = async (door, type, body, cap) => {
    ops.length = 0;
    return worker.fetch(new Request(`https://x.test/buttons/${KEY}/talk/${door}`, { method: "POST", body,
      headers: { origin: "https://x.test", "content-type": type, cookie: "spk=kitchen-echo.99999999999", ...(cap ? { "x-talk-session": cap } : {}) } }), e);
  };
  try {
    const page = await worker.fetch(new Request(`https://x.test/buttons/${KEY}/talk`, { headers: { cookie: "spk=kitchen-echo.99999999999" } }), e);
    assert.equal(page.status, 200);
    assert.ok(ops.includes("helper-get"));
    const s = await post("session", "application/sdp", "v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\ns=-\r\n");
    assert.equal(s.status, 201);
    assert.ok(ops.includes("helper-get"), "the session asks which speaker");
    assert.match(sent, /Kitchen Echo/);
    const { cap } = await s.json();
    // A command that names no speaker, answered before and after alike.
    const tool = await post("tool", "application/json", JSON.stringify({ name: "list_programs", arguments: {} }), cap);
    assert.equal(tool.status, 200);
    assert.ok(!ops.includes("helper-get"), ops.join(", "));
    assert.equal((await post("beat", "application/json", "{}", cap)).status, 200);
    assert.deepEqual(ops.filter((o) => o === "helper-get"), []);
    assert.equal((await post("closed", "application/json", "{}", cap)).status, 200);
    assert.deepEqual(ops.filter((o) => o === "helper-get"), []);
  } finally { f.restore(); }
});
