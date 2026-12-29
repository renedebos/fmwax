// A STEER TAKES THE PLACE OF AN OPEN TOP-UP (the review, 2026-11-19). A
// top-up asked for before a steer is in the old direction. Left open beside
// the steer it spent a second run, and its songs could land after the
// steer's, so the DJ seemed to drop the steer after a few songs.
import { test } from "node:test";
import assert from "node:assert/strict";

import { __test } from "../worker.js";
import { makeEnv, installFetch, track } from "./harness.js";
import { endlessPageSteer, endlessLoad } from "../endless.js";

const { endlessWatch, endlessJobs } = __test;
const PL = "SAMPLEPLAYLIST00000013", MIN = 60_000;

test("a steer drops a top-up no curator has taken, and gives its run back", async () => {
  const e = makeEnv();
  e.HOUSE_TZ = "America/Los_Angeles";
  e.ENDLESS = JSON.stringify({ mode: "live", dailyRuns: 12, presets: [{ button: 4, dj: "vibe", playlist: PL, hours: 4, topupMinutes: 20, batchMinutes: 45 }] });
  e.AUTOFULFILL_ENABLED = "true"; e.REQUEST_ROUTINE_ID = "trig"; e.REQUEST_ROUTINE_TOKEN = "tok";
  const f = installFetch({ contents: Array.from({ length: 10 }, (_, i) => ({ ...track(`t${i}`), duration_ms: 5 * MIN })) });
  const inner = globalThis.fetch; const player = { uri: "spotify:track:t0" };
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u));
    if (url.hostname === "api.anthropic.com") return Response.json({ type: "routine_fire" });
    if (url.pathname === "/v1/me/player/recently-played") return Response.json({ items: [] });
    if (url.pathname === "/v1/me/player" && (init.method ?? "GET") === "GET") {
      return Response.json({ is_playing: true, device: { name: "Pro Plus", id: "d1" }, context: { uri: `spotify:playlist:${PL}` },
        progress_ms: 10_000, item: { uri: player.uri, name: "x", artists: [{ name: "Someone" }] } });
    }
    return inner(u, init);
  };
  try {
    // A look that finds the list near its end files a top-up. The steer must
    // fall on the same house day as that look, so the looks are "now".
    let t = Date.now() - 12 * MIN;
    await endlessWatch(e, t); player.uri = "spotify:track:t8"; t += 10 * MIN; await endlessWatch(e, t);
    const before = await endlessLoad(e);
    assert.deepEqual((await endlessJobs(e)).map((j) => j.kind), ["topup"], "the top-up is open");
    const runs = before.runs;

    const s = await endlessPageSteer(e, { button: 4, words: "Change it up", leaveWords: true });
    assert.equal(s.status, "asked");
    const after = await endlessLoad(e);
    assert.deepEqual((await endlessJobs(e)).map((j) => j.kind), ["steer"], "only the steer is left");
    assert.equal(after.sessions["4"].pending, (await endlessJobs(e))[0].job_id, "and it is the session's open job");
    // (Run in the minutes after the house's midnight, the top-up is yesterday's and the count began again.)
    if (after.day === before.day) assert.equal(after.runs, runs, "one run for the two: the top-up's was given back, the steer's taken");
  } finally { globalThis.fetch = inner; f.restore(); }
});

// STEERED AGAIN SINCE (the owner, 2026-11-19): play now filed a steer for
// the curator, Talk then steered with its own songs, and the curator's set
// landed a minute later over them.
test("a curator's steer older than the DJ's latest steer is closed without a write; a top-up too", async () => {
  const e = makeEnv();
  e.HOUSE_TZ = "America/Los_Angeles";
  e.ENDLESS = JSON.stringify({ mode: "live", dailyRuns: 12, presets: [{ button: 4, dj: "vibe", playlist: PL, hours: 4, topupMinutes: 20, batchMinutes: 45 }] });
  e.AUTOFULFILL_ENABLED = "true"; e.REQUEST_ROUTINE_ID = "trig"; e.REQUEST_ROUTINE_TOKEN = "tok";
  const f = installFetch({ contents: Array.from({ length: 10 }, (_, i) => ({ ...track(`t${i}`), duration_ms: 5 * MIN })) });
  const inner = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u));
    if (url.hostname === "api.anthropic.com") return Response.json({ type: "routine_fire" });
    if (url.pathname === "/v1/me/player/recently-played") return Response.json({ items: [] });
    if (url.pathname === "/v1/me/player" && (init.method ?? "GET") === "GET") {
      return Response.json({ is_playing: true, device: { name: "Pro Plus", id: "d1" }, context: { uri: `spotify:playlist:${PL}` },
        progress_ms: 10_000, item: { uri: "spotify:track:t2", name: "x", artists: [{ name: "Someone" }] } });
    }
    return inner(u, init);
  };
  try {
    await endlessWatch(e, Date.now() - 2 * MIN);
    const asked = await endlessPageSteer(e, { button: 4, words: "the Ubiquity label", by: "by play now" });
    assert.equal(asked.status, "asked");
    const [job] = await endlessJobs(e);
    // Talk turns the DJ again a moment later, with songs of its own.
    const { endlessUpdate } = await import("../endless.js");
    await endlessUpdate(e, (st) => { st.sessions["4"].steer = { words: "Ubiquity, Talk's own", at: Date.now() + 1000 }; return {}; });
    const before = f.state.contents.map((x) => x.id).join(",");
    const out = await __test.callTool(e, "extend_endless", { job_id: job.job_id, uris: ["spotify:track:" + "u".repeat(22), "spotify:track:" + "v".repeat(22), "spotify:track:" + "w".repeat(22)] }, { remaining: 40 });
    assert.equal(out.status, "steered-since");
    assert.equal(f.state.contents.map((x) => x.id).join(","), before, "nothing written");
    assert.deepEqual(await endlessJobs(e), [], "the job is closed");
  } finally { globalThis.fetch = inner; f.restore(); }
});

// THE SAME SONG FROM ANOTHER ALBUM (the owner, 2026-12-02: "cigarettes and
// coffee shows up multiple times... likely they are from different albums but
// they are the same song"). Play now's opener was playing; the curator's set
// replaced what was queued, and its second song was the opener from another
// album: a new Spotify id, so the house took it for a new song.
test("a curator's steer or top-up leaves out a song that stays on the list, from whatever album", async () => {
  const { station } = await import("../station.js");
  const U = (c) => "spotify:track:" + c.repeat(22);
  for (const kind of ["steer", "topup"]) {
    const e = makeEnv();
    e.HOUSE_TZ = "America/Los_Angeles";
    e.ENDLESS = JSON.stringify({ mode: "live", dailyRuns: 12, presets: [{ button: 4, dj: "vibe", playlist: PL, hours: 4, topupMinutes: 20, batchMinutes: 45 }] });
    e.AUTOFULFILL_ENABLED = "true"; e.REQUEST_ROUTINE_ID = "trig"; e.REQUEST_ROUTINE_TOKEN = "tok";
    const f = installFetch({ contents: [{ ...track("t0", "Cigarettes and Coffee", "Otis Redding"), duration_ms: 4 * MIN },
      ...Array.from({ length: 4 }, (_, i) => ({ ...track(`t${i + 1}`, `Opener ${i + 1}`, `Act ${i + 1}`), duration_ms: 4 * MIN }))] });
    const inner = globalThis.fetch;
    // A steer finds the first song playing; a top-up the last, the list nearly out.
    const on = kind === "steer" ? "t0" : "t4";
    globalThis.fetch = async (u, init = {}) => {
      const url = new URL(String(u));
      if (url.hostname === "api.anthropic.com") return Response.json({ type: "routine_fire" });
      if (url.pathname === "/v1/me/player/recently-played") return Response.json({ items: [] });
      if (url.pathname === "/v1/me/player" && (init.method ?? "GET") === "GET") {
        return Response.json({ is_playing: true, device: { name: "Pro Plus", id: "d1" }, context: { uri: `spotify:playlist:${PL}` },
          progress_ms: 10_000, item: { uri: `spotify:track:${on}`, name: "x", artists: [{ name: "Someone" }] } });
      }
      return inner(u, init);
    };
    try {
      await endlessWatch(e, Date.now() - 2 * MIN);
      if (kind === "steer") assert.equal((await endlessPageSteer(e, { button: 4, words: "Otis Redding", by: "by play now" })).status, "asked");
      const job = (await endlessJobs(e)).find((j) => j.kind === kind);
      assert.ok(job, `a ${kind} job is open`);
      await station(e, "seen-put", { rows: [[U("a"), "William Bell", "You Don't Miss Your Water", "The Soul of a Bell", 133000],
        [U("b"), "Otis Redding", "Cigarettes and Coffee", "The Soul Album", 240000],
        [U("c"), "Carla Thomas", "B-A-B-Y", "Carla", 170000], [U("d"), "Sam & Dave", "Hold On", "Hold On", 150000]] });
      const out = await __test.callTool(e, "extend_endless", { job_id: job.job_id, uris: [U("a"), U("b"), U("c"), U("d")] }, { remaining: 40 });
      assert.equal(out.status, kind === "steer" ? "steered" : "added", JSON.stringify(out));
      assert.deepEqual(out.left_out, ["Otis Redding — Cigarettes and Coffee"]);
      assert.equal(out.added, 3);
      const ids = f.state.contents.map((x) => x.id);
      assert.deepEqual(ids, kind === "steer" ? ["t0", "a".repeat(22), "c".repeat(22), "d".repeat(22)]
        : ["t0", "t1", "t2", "t3", "t4", "a".repeat(22), "c".repeat(22), "d".repeat(22)], "the song is on the list once");
      const log = e.STATION.endless.log.map((l) => `${l.event} ${l.detail ?? ""}`).join(" | ");
      assert.match(log, /1 left out, already on the list \(Otis Redding — Cigarettes and Coffee\)/, log);
    } finally { globalThis.fetch = inner; f.restore(); }
  }
});

// AN IDEA ON ONE DJ'S TV SCREEN TURNS THAT DJ OR NOBODY (2026-12-24): a
// session outlives its music by up to ten minutes, so words asked on Hank's
// screen just after Vibe was pressed went to Vibe.
test("words on a DJ's TV screen never turn the DJ who plays now: refused, or their own preset started where the helper heard them stop", async () => {
  const { tvDjAct } = await import("../tvdj.js");
  const { endlessUpdate } = await import("../endless.js");
  const { station } = await import("../station.js");
  const P5 = "SAMPLEPLAYLIST00000015";
  const f = installFetch({ contents: Array.from({ length: 10 }, (_, i) => ({ ...track(`t${i}`), duration_ms: 5 * MIN })) });
  const inner = globalThis.fetch;
  let ctx = PL;
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u)), m = init.method ?? "GET";
    if (url.hostname === "api.anthropic.com") return Response.json({ type: "routine_fire" });
    if (url.pathname === "/v1/me/player/play" && m === "PUT") { ctx = JSON.parse(init.body ?? "{}").context_uri.split(":").pop(); return new Response(null, { status: 204 }); }
    if (url.pathname === "/v1/me/player" && m === "GET") {
      return Response.json({ is_playing: true, device: { name: "Pro Plus", id: "device-1" }, context: { uri: `spotify:playlist:${ctx}` },
        progress_ms: 0, shuffle_state: false, repeat_state: "off", item: f.state.contents[0] });
    }
    return inner(u, init);
  };
  const houseWith = async (extra = {}) => {
    const e = makeEnv();
    Object.assign(e, { HOUSE_TZ: "America/Los_Angeles", AUTOFULFILL_ENABLED: "true", REQUEST_ROUTINE_ID: "trig", REQUEST_ROUTINE_TOKEN: "tok",
      ROOM_DEVICES: JSON.stringify(["Pro Plus", "Ultra"]), __staleWaitsMs: [0],
      ENDLESS: JSON.stringify({ mode: "live", dailyRuns: 12, presets: [{ button: 4, dj: "vibe", playlist: PL }, { button: 5, dj: "hank", playlist: P5 }] }) }, extra);
    const s = { start: Date.now(), misses: 0, topups: 0, device: "Pro Plus" };
    await endlessUpdate(e, (st) => { st.sessions["4"] = { ...s }; st.sessions["5"] = { ...s }; return {}; });
    return e;
  };
  const say = (e) => tvDjAct(e, { waitUntil() {} }, { key: "hank", act: "words", words: "deep soul 45s", set: { len: 60, when: "next" }, room: "Pro Plus", rooms: ["Pro Plus", "Ultra"] });
  const steers = async (e) => Object.values((await endlessLoad(e)).jobs).filter((j) => j.kind === "steer").map((j) => [j.btn, j.dj]);
  try {
    // No helper: the session's word stands, and the player's own says who plays.
    const e = await houseWith();
    const out = await say(e);
    assert.deepEqual(await steers(e), [], "Vibe is not turned");
    assert.equal(out.said, "Hank isn't playing now, so nothing was turned.");
    // The helper hears another list on that speaker: Hank is started with the words.
    ctx = PL;
    const h = await houseWith({ HELPER_SECRET: "home-key", WIIM_SPEAKERS: JSON.stringify({ "Pro Plus": "192.168.4.45" }) });
    await station(h, "helper-put", { doc: { at: Date.now(), speakers: { "Pro Plus": { name: "Pro Plus", state: "play", source: "Spotify", playlist: PL } } } });
    await say(h);
    assert.equal(ctx, P5, "Hank's own preset");
    assert.deepEqual(await steers(h), [[5, "hank"]]);
    // Hank playing: turned, as before.
    ctx = P5;
    const on = await houseWith();
    await say(on);
    assert.equal((await endlessLoad(on)).sessions["5"].steer?.words, "deep soul 45s");
    assert.equal((await endlessLoad(on)).sessions["4"].steer ?? null, null);
  } finally { globalThis.fetch = inner; f.restore(); }
});
