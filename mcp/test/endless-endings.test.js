// HOW AN ENDLESS SET ENDS (the review, 2026-12-24), with three-minute songs:
// ten minutes between two looks is more than three of them, so the end often
// falls where no look saw it. And the pause at the end: tried again when it
// fails, never over music somebody put on.
import { mock, test } from "node:test";
import assert from "node:assert/strict";

import { __test } from "../worker.js";
import { makeEnv, installFetch, track } from "./harness.js";
import * as E from "../endless.js";

const { endlessWatch, endlessJobs, callTool } = __test;
const PL = "SAMPLEPLAYLIST00000013", LANE = "SAMPLEPLAYLIST00000018", MIN = 60_000;
const U = (c) => "spotify:track:" + c.repeat(22);
const T0 = Date.parse("2026-09-24T02:00:00Z");      // 19:00 in the house

function house(over = {}, presets = null) {
  const e = makeEnv();
  e.HOUSE_TZ = "America/Los_Angeles";
  e.ENDLESS = JSON.stringify({ mode: "live", dailyRuns: over.runs ?? 12, presets: presets ??
    [{ button: 4, dj: "vibe", playlist: PL, hours: over.hours ?? 1, topupMinutes: 20, batchMinutes: 45 }] });
  e.AUTOFULFILL_ENABLED = "true"; e.REQUEST_ROUTINE_ID = "trig"; e.REQUEST_ROUTINE_TOKEN = "tok";
  return e;
}
// Ten three-minute songs t0 to t9; `p` is the player: at (a song's number, 99
// is autoplay's), playing, pid, queue (what Spotify says comes next).
function world(p) {
  const f = installFetch({ contents: Array.from({ length: 10 }, (_, i) => ({ ...track(`t${i}`), duration_ms: 3 * MIN })) });
  const inner = globalThis.fetch;
  const w = { f, pauses: 0, restore: () => { globalThis.fetch = inner; f.restore(); } };
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u)), m = init.method ?? "GET";
    if (url.hostname === "api.anthropic.com") return Response.json({ type: "routine_fire" });
    if (url.pathname === "/v1/me/player/recently-played") {
      return Response.json({ items: (p.history ?? []).slice().reverse().map((h) => ({ played_at: new Date(h.at).toISOString(),
        track: { uri: `spotify:track:t${h.n}`, name: "x", artists: [] }, context: { uri: `spotify:playlist:${PL}`, type: "playlist" } })) });
    }
    if (url.pathname === "/v1/me/player/queue") {
      if (p.queueFails) return new Response("bad gateway", { status: 502 });
      return Response.json({ currently_playing: null, queue: (p.queue ?? [97, 98]).map((n) => ({ uri: `spotify:track:t${n}` })) });
    }
    if (url.pathname === "/v1/me/player/pause") {
      w.pauses += 1;
      if (p.pauseFails) { if (p.pausesAnyway) p.playing = false; return new Response("bad gateway", { status: 502 }); }
      p.playing = false;
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/v1/me/player" && m === "GET") {
      w.reads = (w.reads ?? 0) + 1;
      if (p.onRead) p.onRead(w.reads);
      return Response.json({ is_playing: p.playing !== false, device: { name: "Pro Plus", id: "d1" },
        context: { uri: `spotify:playlist:${p.pid ?? PL}` }, progress_ms: 0,
        item: { uri: `spotify:track:t${p.at}`, name: "x", artists: [{ name: "Someone" }] } });
    }
    return inner(u, init);
  };
  return w;
}
const evs = (e) => e.STATION.endless.log.map((r) => r.event);
const doc = (e) => JSON.parse(e.STATION.endless.doc);
// One look per step, ten minutes apart unless `dt` says otherwise.
async function looks(e, p, t, steps) {
  for (const { dt = 10, ...s } of steps) {
    t += dt * MIN;
    Object.assign(p, { playing: true, onRead: null, pid: PL }, s);
    await endlessWatch(e, t);
  }
  return t;
}
const CAPPED = [{ dt: 0, at: 0 }, { dt: 61, at: 5 }];

test("the end no look saw: the last look at the third song from the end, then autoplay, and it is paused", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    await looks(e, p, T0, [...CAPPED, { at: 7 }, { at: 99 }]);
    assert.equal(w.pauses, 1);
    assert.equal(evs(e).at(-1), "stopped");
  } finally { w.restore(); }
});

test("skipped through to the end with no look near it: paused once the list's own time has run out", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    let t = await looks(e, p, T0, [...CAPPED, { at: 5 }, { at: 99 }]);   // 15 minutes were left, ten have gone
    assert.equal(w.pauses, 0, "a song put in by hand looks the same: not yet");
    t = await looks(e, p, t, [{ at: 98 }]);
    assert.equal(w.pauses, 1);
  } finally { w.restore(); }
});

test("a curator who never answers: the set that ran out unseen asks again, and reaches its ceiling and its pause", async () => {
  const p = {}, w = world(p);
  try {
    const e = house({ hours: 4 });
    const t = await looks(e, p, T0, [{ dt: 0, at: 0 }, { at: 4 }, { at: 7 }, { at: 99 }, { at: 98 }, { at: 97 }]);
    assert.equal(evs(e).filter((x) => x === "topup").length, 2, "asked again");
    await looks(e, p, t, [{ dt: 240, at: 96 }, { at: 95 }]);
    assert.ok(evs(e).includes("ceiling"));
    assert.equal(w.pauses, 1);
  } finally { w.restore(); }
});

test("songs the listener put in the queue are not autoplay: the list is still ahead, so nothing is paused", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    const t = await looks(e, p, T0, [...CAPPED, { at: 8 }, { at: 99, queue: [98, 9] }, { at: 98, queue: [9] }]);
    assert.equal(w.pauses, 0);
    // The list then plays its last song and does run out.
    await looks(e, p, t, [{ at: 9, queue: [97] }, { at: 97, queue: [96] }]);
    assert.equal(w.pauses, 1, "the real end is still paused");
    assert.equal(evs(e).filter((x) => x === "session-start").length, 1, "one session all along");
  } finally { w.restore(); }
});

test("something else put on between the look and the pause is not paused", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    const t = await looks(e, p, T0, [...CAPPED, { at: 9 }]);
    const n = w.reads;
    await looks(e, p, t, [{ at: 99, onRead: (r) => { if (r > n + 1) p.pid = "OTHERPLAYLIST000000000"; } }]);
    assert.equal(w.pauses, 0);
    assert.equal(evs(e).at(-1), "stop-skipped");
  } finally { w.restore(); }
});

test("a pause that failed is tried at the next look, three times at most", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    const t = await looks(e, p, T0, [...CAPPED, { at: 9 }, { at: 99, pauseFails: true }, { at: 98, pauseFails: false }]);
    assert.equal(w.pauses, 2);
    assert.equal(evs(e).at(-1), "stopped");
    // Played on by the listener after a pause that took: theirs, never paused again.
    await looks(e, p, t, [{ at: 97 }, { at: 96 }]);
    assert.equal(w.pauses, 2);

    const e2 = house();
    w.pauses = 0;
    await looks(e2, p, T0, [...CAPPED, { at: 9 }, ...[99, 98, 97, 96, 95].map((at) => ({ at, pauseFails: true }))]);
    assert.equal(w.pauses, 3, "a speaker that will not take it is left alone");
  } finally { w.restore(); }
});

test("Spotify never says what is queued: the last try pauses without it, so autoplay does not run all night", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    const t = await looks(e, p, T0, [...CAPPED, { at: 9 }, { at: 99, queueFails: true }, { at: 98 }]);
    assert.equal(w.pauses, 0);
    await looks(e, p, t, [{ at: 97 }]);
    assert.equal(w.pauses, 1);
  } finally { w.restore(); }
});

test("a failed pause the listener has since answered: stopped and put on again, it is theirs", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    await looks(e, p, T0, [...CAPPED, { at: 9 }, { at: 99, pauseFails: true }, { at: 99, playing: false }, { at: 98, pauseFails: false }]);
    assert.equal(w.pauses, 1);
    // An error for a pause that took all the same is a pause.
    const e2 = house();
    w.pauses = 0;
    await looks(e2, p, T0, [...CAPPED, { at: 9 }, { at: 99, pauseFails: true, pausesAnyway: true }, { at: 98, pauseFails: false }]);
    assert.equal(w.pauses, 1);
  } finally { w.restore(); }
});

test("pressed again soon after the pause: a new start, with its own hours, top-ups and pause", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    let t = await looks(e, p, T0, [...CAPPED, { at: 9 }, { at: 99 }]);
    assert.equal(w.pauses, 1);
    const gen = doc(e).gen["4"];
    t = await looks(e, p, t, [{ at: 0 }]);
    assert.equal(evs(e).filter((x) => x === "session-start").length, 2);
    assert.equal(doc(e).sessions["4"].start, t);
    assert.equal(doc(e).gen["4"], gen + 1);
    t = await looks(e, p, t, [{ at: 4 }]);
    assert.equal(evs(e).at(-1), "topup", "it is topped up again");
    t = await looks(e, p, t, [{ at: 7 }, { dt: 45, at: 9 }, { at: 99 }]);
    assert.equal(w.pauses, 2, "and its own end is paused");
    // Stopped part of the way: those songs were all heard before the pause,
    // so none are kept as unplayed; the next press gets a fresh set.
    t = await looks(e, p, t, [{ at: 0 }, { at: 2 }, { at: 2, playing: false }, { at: 2, playing: false }]);
    assert.ok(!evs(e).includes("kept"));
    assert.equal(evs(e).at(-1), "fresh");
  } finally { w.restore(); }
});

test("pressed again and steered before a look saw it: the steer and its job carry over", async () => {
  const p = {}, w = world(p);
  try {
    const e = house();
    const at = Date.now() - 82 * MIN;
    await looks(e, p, at, [...CAPPED, { at: 9 }, { at: 99 }]);
    Object.assign(p, { at: 0, playing: true });
    assert.equal((await E.endlessPageSteer(e, { button: 4, words: "more Stax" })).status, "asked");
    await looks(e, p, Date.now(), [{ dt: 1, at: 0 }]);
    const s = doc(e).sessions["4"];
    assert.equal(s.steer.words, "more Stax");
    assert.ok(!s.capped && !s.stopped);
    assert.deepEqual((await endlessJobs(e)).map((j) => j.kind), ["steer"]);
  } finally { w.restore(); }
});

test("stopped by yesterday's runs and still on after midnight: today's ceiling can pause it", async () => {
  const s = { start: T0, misses: 0, dayCapped: true, stopped: true, stopTries: 1 };
  const st = { day: "2000-01-01", sessions: { 4: s, 5: { ...s, capped: true } } };
  E.endlessDay(house(), st, T0);
  assert.ok(!st.sessions[4].stopped && !st.sessions[4].stopTries);
  assert.ok(st.sessions[5].stopped, "one past its own ceiling was paused for good");
});

// ---- a guest DJ's opening that lands late ----

test("a guest DJ's opening that lands late, over the last DJ's music: the lane is theirs, watched, and only their songs count as theirs", async () => {
  const p = { at: 2, pid: LANE }, w = world(p);
  try {
    const e = house({}, [{ button: 4, dj: "vibe", playlist: PL }, { button: 7, lane: true, playlist: LANE }]);
    await E.endlessUpdate(e, (st) => {
      const r = E.endlessLaneTakeover(e, E.parseEndless(e), st, { dj: "gatefold", now: Date.now() });
      st.lane.ready = true;
      return r;
    });
    await endlessWatch(e, Date.now());
    const r = await E.playEndless(e, { dj: "deep-dive", device: "Pro Plus", budget: { remaining: 40 }, when: "now", words: "Miles Davis" });
    assert.equal(r.status, "making");
    let id = null;
    await E.endlessUpdate(e, (st) => { for (const j of Object.values(st.jobs)) { id = j.id; j.at -= 30 * MIN; if (j.deviceAt) j.deviceAt -= 30 * MIN; } return {}; });
    const songs = ["a", "b", "c", "d", "e", "f"].map(U);
    assert.equal((await callTool(e, "extend_endless", { job_id: id, uris: songs }, { remaining: 40 })).status, "added");
    assert.equal(doc(e).lane.ready, true);
    assert.equal(doc(e).lane.head, 10, "the ten before are the last DJ's");
    const t = Date.now() + 11 * MIN;
    p.at = 4; await endlessWatch(e, t);
    assert.ok(doc(e).sessions["7"], "the watch follows it");
    assert.deepEqual(doc(e).history["deep-dive"] ?? [], [], "the last DJ's songs are not theirs");
    // Stopped among the last DJ's songs: what is kept is the new DJ's alone.
    for (const n of [1, 2]) { p.playing = false; await endlessWatch(e, t + n * 10 * MIN); }
    const st = doc(e);
    assert.equal(st.lane.head, 0);
    assert.deepEqual(st.history["deep-dive"] ?? [], []);
    assert.deepEqual(w.f.state.contents.map((x) => x.uri), songs);
  } finally { w.restore(); }
});

// ---- a long pause ----

const heard = (e) => (doc(e).history.vibe ?? []).map((h) => h[0].split(":").pop());
const onList = (w) => w.f.state.contents.map((x) => x.uri.split(":").pop());

test("paused for two looks: the paused song stays at the top of what is kept, so playing on finds the set's place", async () => {
  const p = {}, w = world(p);
  try {
    const e = house({ hours: 4 });
    const t = await looks(e, p, T0, [{ dt: 0, at: 2 }, { at: 2, playing: false }, { at: 2, playing: false }]);
    assert.equal(evs(e).at(-1), "kept");
    assert.deepEqual(onList(w), ["t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"]);
    await looks(e, p, t, [{ dt: 31, at: 2 }]);
    assert.match(e.STATION.endless.log.at(-1).detail, /track 1 of 8/);
    assert.deepEqual(heard(e), ["t0", "t1", "t2"]);
    assert.equal((await endlessJobs(e)).length, 0, "no top-up: the set is all ahead");
  } finally { w.restore(); }
});

test("paused on another list's song, or gone: the heard songs are cut as before", async () => {
  const p = {}, w = world(p);
  try {
    const e = house({ hours: 4 });
    await looks(e, p, T0, [{ dt: 0, at: 2 }, { at: 2, playing: false, pid: "OTHERPLAYLIST000000000" }, { at: 2, playing: false, pid: "OTHERPLAYLIST000000000" }]);
    assert.deepEqual(onList(w), ["t3", "t4", "t5", "t6", "t7", "t8", "t9"]);
  } finally { w.restore(); }
});

test("first seen on a song that is not on the list: more is asked for, and the songs nobody heard are not written down as heard", async () => {
  const p = {}, w = world(p);
  try {
    const e = house({ hours: 4 });
    const t = await looks(e, p, T0, [{ dt: 0, at: 99 }, { at: 99 }]);
    assert.ok(evs(e).includes("topup"));
    assert.deepEqual(heard(e), []);
    await looks(e, p, t, [{ at: 1 }]);
    assert.deepEqual(heard(e), ["t0", "t1"], "seen on the list after all: from there as always");
  } finally { w.restore(); }
});

test("first seen past the end, and Spotify's history says the set was played: those songs are heard", async () => {
  const p = {}, w = world(p);
  try {
    const e = house({ hours: 4 });
    p.history = Array.from({ length: 10 }, (_, n) => ({ n, at: T0 - (30 - 3 * n) * MIN }));
    await looks(e, p, T0, [{ dt: 0, at: 99 }]);
    assert.equal(heard(e).length, 10);
  } finally { w.restore(); }
});

// ---- a steer is the session's open job ----

test("a steer on its way, from the page or the chat: the next look asks for no top-up beside it, and may once it is gone", async () => {
  // At noon: the day's runs start over at the house's midnight, which fell
  // between two looks here when the suite ran then (2026-12-25).
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-24T20:00:00Z") });
  try {
    for (const by of ["page", "chat"]) {
      const p = { at: 8 }, w = world(p);
      try {
        const e = house({ hours: 4 });
        await endlessWatch(e, Date.now() - 2 * MIN);
        if (by === "page") assert.equal((await E.endlessPageSteer(e, { button: 4, words: "more Stax" })).status, "asked");
        else assert.equal((await callTool(e, "steer_endless", { words: "more Stax" }, { remaining: 40 })).status, "asked");
        const runs = doc(e).runs;
        await endlessWatch(e, Date.now() + MIN);
        assert.deepEqual((await endlessJobs(e)).map((j) => j.kind), ["steer"], by);
        assert.equal(doc(e).runs, runs, "one run, not two");
        // Never answered: it is let go at its time, and the set is topped up.
        await endlessWatch(e, Date.now() + 27 * MIN);
        assert.deepEqual(Object.values(doc(e).jobs).map((j) => j.kind), ["topup"], by);
      } finally { w.restore(); }
    }
  } finally { mock.timers.reset(); }
});
