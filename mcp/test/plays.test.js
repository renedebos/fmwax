// THE SONGS PLAYED (the owner, 2026-12-03; plays.js): the house's own list of
// what played, kept for good. Spotify's history, read by the watch at least
// once an hour while music plays and once more after it stops; a Tidal song
// on a WiiM as the home helper reads it. Each play once.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker, { __test } from "../worker.js";
import { makeEnv, installFetch, track } from "./harness.js";
import { station, playRow, playHad, playsCsv, PLAYS_CSV_HEAD } from "../station.js";
import { PLAYS_EVERY_MS, playsDue, spotifyPlayRows, tidalHeard, logPlays, playsStats } from "../plays.js";

const { endlessWatch } = __test;
const MIN = 60_000;
const KEY = "abcdefabcdefabcdefabcdef";
const SECRET = "helper-secret-000000000000";
const PL = "SAMPLEPLAYLIST00000013";
const OWN = "OWNERSOWNPLAYLIST00001";
const T = (n) => `spotify:track:t${n}`;
const plays = (e) => e.STATION.plays;
const doc = (e) => JSON.parse(e.STATION.endless.doc);

function house() {
  const e = makeEnv();
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.HOUSE_TZ = "America/Los_Angeles";
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  e.WIIM_SPEAKERS = JSON.stringify({ "Pro Plus": "192.168.4.45", Ultra: "192.168.4.69" });
  e.HELPER_SECRET = SECRET;
  e.ENDLESS = JSON.stringify({ mode: "watch", dailyRuns: 12,
    presets: [{ button: 4, dj: "vibe", playlist: PL, hours: 4, topupMinutes: 20, batchMinutes: 45 }] });
  return e;
}
// A player and a history the test moves: `player.now` ({ pid, at } or null)
// and `player.history` ([{ uri, at, pid }], oldest first).
function spotify(player) {
  const f = installFetch({ contents: Array.from({ length: 10 }, (_, i) => ({ ...track(`t${i}`), duration_ms: 5 * MIN })) });
  const inner = globalThis.fetch;
  let histReads = 0;
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u));
    if (url.pathname === "/v1/me/player/recently-played") {
      histReads++;
      if (player.historyFails) return new Response("no", { status: 500 });
      return Response.json({ items: (player.history ?? []).slice(-50).reverse().map((h) => ({ played_at: new Date(h.at).toISOString(),
        track: { uri: h.uri, name: h.name ?? "A Song", duration_ms: 200000, artists: [{ name: "Someone" }, { name: "Else" }], album: { name: "An Album" } },
        context: h.pid ? { uri: `spotify:playlist:${h.pid}`, type: "playlist" } : h.album ? { uri: `spotify:album:${h.album}`, type: "album" } : null })) });
    }
    if (url.pathname === "/v1/me/player" && (init.method ?? "GET") === "GET") {
      const p = player.now;
      if (!p) return new Response(null, { status: 204 });
      return Response.json({ is_playing: true, device: { name: "Pro Plus", id: "d1" },
        context: p.pid ? { uri: `spotify:playlist:${p.pid}` } : null, progress_ms: 0,
        item: { uri: T(p.at), name: `Track t${p.at}`, artists: [{ name: "Someone" }] } });
    }
    return inner(u, init);
  };
  return { histReads: () => histReads, restore: () => { globalThis.fetch = inner; f.restore(); } };
}

test("a play is a song's address and a moment; the same song at the same moment is the same play", () => {
  assert.equal(playRow({ uri: "https://example.com/x", at: 5 }), null);
  assert.equal(playRow({ uri: T(1), at: 0 }), null);
  assert.equal(playRow({ uri: "spotify:episode:abc", at: 5 }), null, "a song, not a podcast");
  const r = playRow({ uri: T(1), at: 1000.4, title: " A\u0000Song ", len: 200000, btn: 4, within: 0 });
  assert.equal(r.at, 1000); assert.equal(r.title, "A Song"); assert.equal(r.btn, 4); assert.equal(r.within, 0);
  assert.equal(playRow({ uri: "tidal:track:195651662", at: 5 }).uri, "tidal:track:195651662");
  assert.ok(playHad([{ at: 1000, speaker: null }], r));
  assert.ok(!playHad([{ at: 1001, speaker: null }], r), "Spotify's own moments are exact");
  // A play the helper heard: the same song on the same speaker inside its window.
  const h = playRow({ uri: "tidal:track:1", at: 600000, speaker: "Pro Plus", within: 400000 });
  assert.ok(playHad([{ at: 300000, speaker: "Pro Plus" }], h));
  assert.ok(!playHad([{ at: 300000, speaker: "Ultra" }], h), "another speaker is another play");
  assert.ok(!playHad([{ at: 100000, speaker: "Pro Plus" }], h), "and so is one long before");
});

test("the file: the house's own time, quotes doubled, and no cell a spreadsheet would run", () => {
  const csv = playsCsv([{ at: Date.parse("2026-12-04T05:41:00Z"), artists: "Sade", title: '=Smooth, "Operator"', album: "Diamond Life",
    len: 258000, catalog: "spotify", dj: "vibe", btn: 4, speaker: null, playlist: PL, uri: T(1) }], "America/Los_Angeles").split("\r\n");
  assert.equal(csv[0], PLAYS_CSV_HEAD.join(","));
  assert.equal(csv[1], `2026-12-03 21:41,Sade,"'=Smooth, ""Operator""",Diamond Life,4:18,spotify,vibe,4,,${PL},${T(1)}`);
  assert.equal(csv[2], "");
  assert.equal(playsCsv([], "Not/A_Zone").split("\r\n")[0], PLAYS_CSV_HEAD.join(","), "a zone it does not know is UTC, not an error");
});

test("when the watch reads the history for the list: playing and an hour since, or stopped since a look saw music", () => {
  const now = 10 * PLAYS_EVERY_MS;
  assert.ok(playsDue({}, true, now), "never read: now");
  assert.ok(!playsDue({ playsAt: now - PLAYS_EVERY_MS + 1 }, true, now));
  assert.ok(playsDue({ playsAt: now - PLAYS_EVERY_MS }, true, now));
  assert.ok(!playsDue({ playsAt: 0 }, false, now), "nothing playing and nothing owed: no call");
  assert.ok(playsDue({ playsAt: now - 1, playsOwed: true }, false, now), "the tail of what was playing");
});

test("the watch keeps every play of Spotify's history, a DJ's and the owner's own, each once", async () => {
  const t0 = Date.parse("2026-12-03T20:00:00Z");
  const player = { now: { pid: PL, at: 0 }, history: [
    { uri: T(7), at: t0 - 30 * MIN, pid: OWN, name: "From my own list" },
    { uri: T(8), at: t0 - 20 * MIN, album: "ALBUM1", name: "From an album" },
    { uri: T(0), at: t0 - 5 * MIN, pid: PL, name: "The DJ's" }] };
  const sp = spotify(player);
  try {
    const e = house();
    await endlessWatch(e, t0);
    assert.equal(sp.histReads(), 1, "music is playing and the list has never read the history");
    assert.deepEqual(plays(e).map((p) => [p.uri, p.at]).sort((a, b) => a[1] - b[1]),
      [[T(7), t0 - 30 * MIN], [T(8), t0 - 20 * MIN], [T(0), t0 - 5 * MIN]]);
    const dj = plays(e).find((p) => p.uri === T(0));
    assert.deepEqual([dj.dj, dj.btn, dj.playlist, dj.catalog, dj.via, dj.speaker], ["vibe", 4, PL, "spotify", "history", null]);
    assert.deepEqual([dj.artists, dj.title, dj.album, dj.len], ["Someone, Else", "The DJ's", "An Album", 200000]);
    const own = plays(e).find((p) => p.uri === T(7));
    assert.deepEqual([own.dj, own.btn, own.playlist, own.context], [null, null, OWN, `spotify:playlist:${OWN}`]);
    assert.equal(plays(e).find((p) => p.uri === T(8)).context, "spotify:album:ALBUM1");

    // Ten minutes on: the hour is not up, the watch does not read it for the list.
    player.history.push({ uri: T(1), at: t0 + 5 * MIN, pid: PL });
    await endlessWatch(e, t0 + 10 * MIN);
    assert.equal(sp.histReads(), 1);
    assert.equal(plays(e).length, 3);
    // The hour is up: read again; what it already has is not kept twice.
    player.history.push({ uri: T(2), at: t0 + 55 * MIN, pid: PL });
    for (let m = 20; m <= 60; m += 10) await endlessWatch(e, t0 + m * MIN);
    assert.equal(sp.histReads(), 2);
    assert.equal(plays(e).length, 5);
    assert.deepEqual(await playsStats(e), { count: 5, first: t0 - 30 * MIN, last: t0 + 55 * MIN });
  } finally { sp.restore(); }
});

test("after the music stops the watch reads the history once more, for the songs since", async () => {
  const t0 = Date.parse("2026-12-03T20:00:00Z");
  const player = { now: { pid: OWN, at: 0 }, history: [{ uri: T(0), at: t0 - 5 * MIN, pid: OWN }] };
  const sp = spotify(player);
  try {
    const e = house();
    await endlessWatch(e, t0);
    assert.equal(plays(e).length, 1);
    await endlessWatch(e, t0 + 30 * MIN);
    assert.equal(sp.histReads(), 1, "still playing, half an hour: not yet");
    player.history.push({ uri: T(1), at: t0 + 35 * MIN, pid: OWN }, { uri: T(2), at: t0 + 40 * MIN, pid: OWN });
    player.now = null;
    const before = sp.histReads();
    await endlessWatch(e, t0 + 60 * MIN);
    assert.ok(sp.histReads() > before, "stopped since a look saw music: the tail is read");
    assert.equal(plays(e).length, 3);
    // Quiet, and nothing owed: the list asks Spotify nothing more.
    const after = sp.histReads();
    const s = doc(e);
    await endlessWatch(e, t0 + 90 * MIN);
    assert.equal(s.playsOwed, false);
    assert.ok(!playsDue(s, false, t0 + 90 * MIN));
    assert.equal(plays(e).length, 3);
    assert.ok(sp.histReads() - after <= 1, "at most the watch's own half-hourly reading, which the list keeps too");
  } finally { sp.restore(); }
});

test("a history that cannot be read keeps nothing and is owed: the next look asks again", async () => {
  const t0 = Date.parse("2026-12-03T20:00:00Z");
  const player = { now: { pid: OWN, at: 0 }, history: [{ uri: T(0), at: t0 - 5 * MIN, pid: OWN }], historyFails: true };
  const sp = spotify(player);
  try {
    const e = house();
    await endlessWatch(e, t0);
    assert.equal(plays(e).length, 0);
    assert.equal(doc(e).playsOwed, true);
    assert.ok(!doc(e).playsAt);
    player.historyFails = false;
    await endlessWatch(e, t0 + 30 * MIN);
    assert.equal(plays(e).length, 1);
  } finally { sp.restore(); }
});

test("a play from a house playlist takes the DJ who wrote the song there, when the week still knows", async () => {
  const e = house();
  await station(e, "played-log", { rows: [[T(1), "Someone — A Song"]], dj: "hank", btn: 1, playlist: "requests000000000000001" });
  const rows = spotifyPlayRows(e, [
    { uri: T(1), at: 5000, pid: "requests000000000000001", title: "A Song", artists: "Someone" },
    { uri: T(2), at: 6000, pid: "requests000000000000001", title: "Another" },
    { uri: T(3), at: 7000, pid: PL }], { [PL]: { dj: "vibe", btn: 4 } });
  assert.equal(await logPlays(e, rows), 3);
  assert.equal(await logPlays(e, rows), 0, "asked twice, kept once");
  const by = Object.fromEntries(plays(e).map((p) => [p.uri, [p.dj, p.btn]]));
  assert.deepEqual(by[T(1)], ["hank", 1], "the DJ whose set it was");
  assert.deepEqual(by[T(2)], [null, null], "a song nobody of the house wrote there");
  assert.deepEqual(by[T(3)], ["vibe", 4], "the DJ on the preset now");
});

const tidal = (ms, over = {}) => ({ "Pro Plus": { state: "play", source: "Tidal", track: "I Touch Myself", artists: "Lime Cordiale",
  album: "Like A Version", trackId: "195651662", pos: { ms, of: 215308 }, ...over } });

test("a Tidal song on a WiiM is heard once: 30 seconds in, not again on the next reading, a pause or a seek back", () => {
  const now = Date.parse("2026-12-03T20:00:00Z");
  assert.deepEqual(tidalHeard(null, tidal(5000), now), [], "not 30 seconds in yet");
  const [row] = tidalHeard({ speakers: tidal(5000) }, tidal(61000), now);
  assert.deepEqual([row.uri, row.at, row.title, row.artists, row.album, row.len, row.catalog, row.speaker, row.via],
    ["tidal:track:195651662", now - 61000, "I Touch Myself", "Lime Cordiale", "Like A Version", 215308, "tidal", "Pro Plus", "helper"]);
  assert.equal(row.within, 215308 - 10000, "a start inside the song's own length is the same play");
  assert.deepEqual(tidalHeard({ speakers: tidal(61000) }, tidal(121000), now), [], "the same play, a minute on");
  assert.deepEqual(tidalHeard({ speakers: tidal(61000, { state: "pause" }) }, tidal(62000), now), [], "played again after a pause");
  assert.equal(tidalHeard({ speakers: tidal(200000) }, tidal(40000), now).length, 1, "back at the start: asked of the ledger, which knows the window");
  assert.deepEqual(tidalHeard(null, tidal(61000, { state: "pause" }), now), [], "paused is not playing");
  assert.deepEqual(tidalHeard(null, tidal(61000, { source: "Spotify", trackId: "x".repeat(22) }), now), [], "Spotify's come from Spotify");
  assert.deepEqual(tidalHeard(null, tidal(61000, { trackId: undefined }), now), [], "a station has no song the house can name");
});

test("a Tidal song played twice running is two plays; a seek back inside it is one (Codex's review, 2026-12-03)", async () => {
  const e = house();
  const t = Date.parse("2026-12-03T20:00:00Z"), len = 215308;
  const heard = (now, ms) => tidalHeard(null, tidal(ms), now);
  assert.equal(await logPlays(e, heard(t + 61000, 61000)), 1, "the first time, begun at t");
  assert.equal(await logPlays(e, heard(t + 200000, 40000)), 0, "back to its start before it could have ended: the same play");
  assert.equal(await logPlays(e, heard(t + len + 61000, 61000)), 1, "begun again as the first ended: played again");
  assert.equal(await logPlays(e, heard(t + len + 121000, 121000)), 0, "and that one read again a minute on");
  assert.deepEqual(plays(e).map((p) => p.at), [t, Math.round((t + len) / 1000) * 1000], "to the second");
});

const reading = (e, speakers) => worker.fetch(new Request("https://x.test/helper/reading", { method: "POST",
  headers: { authorization: `Bearer ${SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ speakers }) }), e);

test("the helper's readings put a Tidal song on the list, once, with its speaker", async () => {
  const f = installFetch({ contents: [] });
  try {
    const e = house();
    const one = (ms, over = {}) => [{ name: "Pro Plus", ...tidal(ms, over)["Pro Plus"] }];
    assert.equal((await reading(e, one(3000))).status, 200);
    assert.equal(plays(e).length, 0);
    await reading(e, one(63000));
    assert.equal(plays(e).length, 1);
    assert.deepEqual([plays(e)[0].uri, plays(e)[0].speaker, plays(e)[0].catalog, plays(e)[0].via], ["tidal:track:195651662", "Pro Plus", "tidal", "helper"]);
    await reading(e, one(123000));
    await reading(e, one(123000, { state: "pause" }));
    await reading(e, one(124000));
    // A seek back to the start of the same play: the ledger's window holds it.
    await reading(e, one(40000));
    assert.equal(plays(e).length, 1);
    // The next song.
    await reading(e, one(45000, { trackId: "777", track: "Another" }));
    assert.equal(plays(e).length, 2);
    // Spotify on a WiiM is not the helper's to keep.
    await reading(e, [{ name: "Ultra", state: "play", source: "Spotify", playlist: PL, track: "A song" }]);
    assert.equal(plays(e).length, 2);
  } finally { f.restore(); }
});

const get = (path) => new Request(`https://x.test${path}`, { headers: { accept: "text/html" } });

test("the Use page says how long the list is, and hands it over as a file for a spreadsheet", async () => {
  const f = installFetch({ contents: [] });
  try {
    const e = house();
    let html = await (await worker.fetch(get(`/buttons/${KEY}/use`), e)).text();
    assert.ok(html.includes('<h2 id="uplays">Songs played<span class="usub">the house\'s own list, kept for good</span></h2>'));
    assert.ok(html.includes("Nothing yet."));
    assert.ok(!html.includes("/plays.csv"));
    const at = Date.parse("2026-12-04T05:41:00Z");
    await logPlays(e, [{ at, uri: T(1), artists: "Sade", title: "Smooth Operator", album: "Diamond Life", len: 258000, catalog: "spotify", via: "history" },
      { at: at - 400 * 864e5, uri: T(2), artists: "Someone", title: "Long ago", catalog: "spotify", via: "history" }]);
    html = await (await worker.fetch(get(`/buttons/${KEY}/use`), e)).text();
    assert.ok(html.includes("<b>2</b> plays since <time datetime="));
    assert.ok(html.includes(`<a href="/buttons/${KEY}/plays.csv">Download the list</a>`));

    const r = await worker.fetch(get(`/buttons/${KEY}/plays.csv`), e);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "text/csv; charset=utf-8");
    assert.equal(r.headers.get("content-disposition"), 'attachment; filename="songs-played.csv"');
    assert.equal(r.headers.get("cache-control"), "no-store");
    const lines = (await r.text()).trim().split("\r\n");
    assert.equal(lines.length, 3);
    assert.equal(lines[1], `2026-12-03 21:41,Sade,Smooth Operator,Diamond Life,4:18,spotify,,,,,${T(1)}`, "the newest first, in the house's time");
    // A year alone, by the house's own clock: 05:00 UTC on New Year's Day is
    // still the old year's evening in San Francisco.
    await logPlays(e, [{ at: Date.parse("2026-01-01T05:00:00Z"), uri: T(3), title: "New Year's Eve", catalog: "spotify", via: "history" },
      { at: Date.parse("2026-01-01T09:00:00Z"), uri: T(4), title: "New Year's Day", catalog: "spotify", via: "history" }]);
    const y = await worker.fetch(get(`/buttons/${KEY}/plays.csv?year=2025`), e);
    assert.equal(y.headers.get("content-disposition"), 'attachment; filename="songs-played-2025.csv"');
    const ylines = (await y.text()).trim().split("\r\n");
    assert.deepEqual(ylines.slice(1).map((l) => l.split(",")[2]), ["New Year's Eve", "Long ago"]);
    const y26 = (await (await worker.fetch(get(`/buttons/${KEY}/plays.csv?year=2026`), e)).text()).trim().split("\r\n");
    assert.deepEqual(y26.slice(1).map((l) => l.split(",")[2]), ["Smooth Operator", "New Year's Day"]);
    // The page's key is the door; only a GET.
    assert.equal((await worker.fetch(get(`/buttons/${"x".repeat(24)}/plays.csv`), e)).status, 404);
    assert.equal((await worker.fetch(new Request(`https://x.test/buttons/${KEY}/plays.csv`, { method: "POST" }), e)).status, 405);
  } finally { f.restore(); }
});
