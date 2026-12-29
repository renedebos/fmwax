// ONE ANSWER, ALWAYS (the review, 2026-11-19). The helper's requests to a
// WiiM resolved only on the response's "end" or the request's "error". A
// speaker that sent headers and then stalled, or reset mid-answer, gave
// neither: the caller waited for ever, a press got no reply and readings
// stopped. Run against a local server that does each.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { ask, line, postPace } from "../../helper/fmwax-helper.mjs";

function server(how) {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      if (how === "fine") { res.end('{"status":"play"}'); return; }
      if (how === "silent") return;
      res.writeHead(200, { "content-type": "application/json", "content-length": "100" });
      res.write('{"status":');
      if (how === "reset") setTimeout(() => req.socket.destroy(), 100);
    });
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
}
const TIMEOUT = 400;
async function asked(how) {
  const s = await server(how);
  const t = Date.now();
  try {
    const v = await Promise.race([
      ask((on) => http.get({ host: "127.0.0.1", port: s.address().port, path: "/", timeout: TIMEOUT }, on), TIMEOUT, (res, body) => JSON.parse(body)),
      new Promise((r) => setTimeout(() => r("never settled"), TIMEOUT + 2500)),
    ]);
    return { v, ms: Date.now() - t };
  } finally { s.closeAllConnections(); s.close(); }
}

test("a whole answer is the answer", async () => {
  assert.deepEqual((await asked("fine")).v, { status: "play" });
});
test("no answer at all ends as nothing, at the timeout", async () => {
  const r = await asked("silent");
  assert.equal(r.v, null); assert.ok(r.ms < TIMEOUT + 1500, `took ${r.ms} ms`);
});
test("headers, then silence: ends as nothing, never waits for ever", async () => {
  const r = await asked("stall");
  assert.equal(r.v, null); assert.ok(r.ms < TIMEOUT + 1500, `took ${r.ms} ms`);
});
test("headers, then the connection dropped: ends as nothing", async () => {
  const r = await asked("reset");
  assert.equal(r.v, null); assert.ok(r.ms < TIMEOUT + 1500, `took ${r.ms} ms`);
});
test("an answer that can't be read ends as nothing", async () => {
  const s = await new Promise((resolve) => { const x = http.createServer((q, res) => res.end("not json")); x.listen(0, "127.0.0.1", () => resolve(x)); });
  try {
    assert.equal(await ask((on) => http.get({ host: "127.0.0.1", port: s.address().port, path: "/" }, on), 1000, (res, body) => JSON.parse(body)), null);
  } finally { s.closeAllConnections(); s.close(); }
});

// SENT, NOT ANSWERED (the review, 2026-11-19): told apart from a speaker that
// could not be reached, so the house does not start the music a second way.
test("a speaker reached that never answers is marked reached; one that refuses the connection is not", async () => {
  const s = await server("silent");
  const seen = {}, port = s.address().port;
  try {
    assert.equal(await ask((on) => http.get({ host: "127.0.0.1", port, path: "/", timeout: 300 }, on), 300, (r, b) => b, seen), null);
    assert.equal(seen.reached, true);
  } finally { s.closeAllConnections(); s.close(); }
  const gone = {};
  assert.equal(await ask((on) => http.get({ host: "127.0.0.1", port, path: "/", timeout: 300 }, on), 300, (r, b) => b, gone), null);
  assert.equal(gone.reached, undefined);
});

test("a command the speaker did not answer is no-answer; one that never reached it is unreachable", async () => {
  const { obey } = await import("../../helper/fmwax-helper.mjs");
  const m = { id: "1", cmd: "pause", speaker: "Pro Plus" };
  const sp = { "Pro Plus": "192.0.2.1" };
  assert.equal((await obey(sp, m, async (ip, c, j, t, seen) => { seen.reached = true; return null; })).code, "no-answer");
  assert.equal((await obey(sp, m, async () => null)).code, "unreachable");
  assert.equal((await obey(sp, m, async () => "nope")).code, "failed");
});

// A SPEAKER'S ADDRESS IS ONE AT HOME (the review, 2026-11-19).
test("only an address at home is a speaker's: at the helper and at the house", async () => {
  const { homeAddress, houseSpeakers } = await import("../../helper/fmwax-helper.mjs");
  const room = await import("../room.js");
  for (const f of [homeAddress, room.homeAddress]) {
    for (const a of ["192.168.4.45", "10.0.0.7", "172.16.0.1", "172.31.255.254"]) assert.equal(f(a), true, a);
    for (const a of ["8.8.8.8", "172.32.0.1", "169.254.169.254", "127.0.0.1", "192.168.1.999", "example.com", "", null, "192.168.4.45:80"]) assert.equal(f(a), false, String(a));
  }
  const said = { learns: false, speakers: { "Pro Plus": "192.168.4.45", Ultra: "203.0.113.9" } };
  const lines = [];
  const got = await houseSpeakers({ url: "https://x.test", secret: "s" }, { get: async () => Response.json(said), log: (...a) => lines.push(a.join(" ")) });
  assert.deepEqual(got, { "Pro Plus": "192.168.4.45" });
  assert.match(lines.join("\n"), /Ultra at 203\.0\.113\.9 - not an address at home/);
});

// A HOUSE THAT DOES NOT TAKE THE READINGS (2026-12-24): posted every three
// seconds for good, and the log said nothing.
test("readings refused: the wait doubles to a minute, the reason is logged once, and a taken one starts afresh", () => {
  const said = [], p = postPace((t) => said.push(t));
  let now = 0, posts = 0;
  for (; now < 3600_000; now += 3000) if (p.due(now)) { posts++; p.done(404, now); }
  assert.ok(posts > 50 && posts < 70, `${posts} posts in an hour, not 1200`);
  assert.equal(said.length, 1); assert.match(said[0], /does not know this key/);
  now += 60_000;
  p.done(500, now); p.done("fetch failed", now); p.done("fetch failed", now);
  assert.equal(said.length, 3);
  p.done(true, now);
  assert.equal(p.due(now), true); assert.match(said[3], /again/);
  p.done(503, now); assert.equal(p.due(now + 2999), false); assert.equal(p.due(now + 3000), true);
});

// TWO HELPERS, ONE HOUSE (2026-12-24): each took the line from the other
// every two seconds, for good.
test("two helpers for one house: the one replaced says so and leaves the line alone for five minutes", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
  t.mock.method(console, "log", () => {});
  const said = [];
  t.mock.method(console, "error", (...a) => said.push(a.join(" ")));
  const made = [];
  class Socket {
    constructor() {
      this.readyState = 0; made.push(this);
      setTimeout(() => {
        for (const old of made) if (old !== this && old.readyState === 1) { old.readyState = 3; old.onclose?.({ code: 1000, reason: "replaced" }); }
        this.readyState = 1; this.onopen?.();
      }, 10);
    }
    send(text) { if (text === "ping") this.onmessage?.({ data: "pong" }); }
    close() { this.readyState = 3; }
  }
  const get = async () => ({ ok: true, json: async () => ({ hands: true }) });
  line({ url: "https://x.test", secret: "s" }, Socket, get);
  t.mock.timers.tick(20);
  line({ url: "https://x.test", secret: "s" }, Socket, get);
  for (let i = 0; i < 60; i++) { t.mock.timers.tick(10_000); await new Promise((r) => setImmediate(r)); }
  assert.ok(made.length <= 5, `${made.length} lines in ten minutes`);
  assert.equal(made.filter((s) => s.readyState === 1).length, 1, "one is always open");
  assert.match(said[0], /another helper is connected to this house/);
});

// Under a linked home folder it ended at once, and said nothing.
test("the helper starts when it is reached through a link", () => {
  const dir = mkdtempSync(join(tmpdir(), "fmwax-link-"));
  try {
    symlinkSync(fileURLToPath(new URL("../..", import.meta.url)), join(dir, "home"), "dir");
    const r = spawnSync(process.execPath, [join(dir, "home", "helper", "fmwax-helper.mjs")], { encoding: "utf8", env: { PATH: process.env.PATH, HOME: dir, USERPROFILE: dir }, timeout: 20_000 });
    assert.equal(r.status, 2); assert.match(r.stderr, /No HELPER_SECRET/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
