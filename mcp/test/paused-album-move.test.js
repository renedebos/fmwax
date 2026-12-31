// PLAY THE ALBUM AND MOVE WHILE PAUSED, ON THE TV AND THE TABLET (the owner,
// 2026-12-28: "build play the album and move while paused").
//
// 1. THE PAUSE KEEPS THE SONG'S ALBUM (`songAlbum`), from the same read, beside
//    the note's `albumUri`, which means something else: an album that was
//    playing as itself. More while paused offers Play the album for an album of
//    more than one song, and a press starts it from its first song on the
//    paused speaker: allowed while Spotify plays nowhere, the house's own pause
//    names that speaker and that album, and the home helper does not hear the
//    speaker playing something else.
// 2. MOVE STAYS WHILE PAUSED: a room pressed starts the paused set there, at the
//    paused song and place, a fresh start as the bar's play is. Only with the
//    TV page's own `paused=1`: the phone's speaker sheet sends `do=move` too, and
//    while nothing plays its tap only picks the speaker for the next Play.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { PAUSE_NOTE_KEY, pausedFor } from "../now.js";
import { tvBand } from "../tv.js";
import { makeEnv, installFetch, track, buttons } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";
const SECRET = "helper-secret-000000000000";
const P = (n) => `00000000000000000000${String(n).padStart(2, "0")}`;
const SONG = "spotify:track:1234567890123456789012";
const ALBUM = "spotify:album:4RcpHyy4rL1RrB89Di3HrJ";
const OTHER = "spotify:album:0000000000000000000000";
const SLEEVE = "https://i.scdn.co/image/ab67616d00004851plateau";
const E = { ROOM_DEVICES: JSON.stringify(["Pro Plus", "Ultra"]) };
const ROOM = { name: "Pro Plus", slug: "pro-plus", wiim: true };
const ID = { "Pro Plus": "d-pro", Ultra: "d-ul" };

function env() {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: P(1), 2: P(2), 3: P(3), 4: P(4), 5: P(5), 6: true, 7: P(7), 8: P(8) });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  e.__staleWaitsMs = [];
  return e;
}
// Spotify playing a list on the Pro Plus, a minute into a song of an album of
// 14, until a pause; a start or a transfer plays what it names where it names.
// `asleep` speakers are off Spotify's list of devices.
function player() {
  const inner = globalThis.fetch;
  const s = { playing: true, device: "Pro Plus", context: `spotify:playlist:${P(2)}`, track: SONG, asleep: new Set(), plays: [], transfers: [] };
  const nameOf = (id) => Object.keys(ID).find((n) => ID[n] === id) ?? null;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const m = init.method ?? "GET";
    if (u.pathname === "/v1/me/player/devices") return Response.json({ devices: Object.keys(ID).filter((n) => !s.asleep.has(n)).map((n) => ({ id: ID[n], name: n })) });
    if (u.pathname === "/v1/me/player" && m === "GET") {
      if (!s.playing) return new Response(null, { status: 204 });
      return Response.json({ is_playing: true, progress_ms: 61_000, device: { id: ID[s.device], name: s.device },
        context: s.context ? { uri: s.context } : null, shuffle_state: false, repeat_state: "off",
        item: { name: "Plateau - Live", uri: s.track, id: s.track.split(":").pop(), type: "track", duration_ms: 214000, artists: [{ name: "Nirvana" }],
          album: { name: "MTV Unplugged in New York", uri: ALBUM, total_tracks: 14, images: [{ url: SLEEVE, width: 64 }, { url: `${SLEEVE}-640`, width: 640 }] } } });
    }
    if (u.pathname === "/v1/me/player/pause") { s.playing = false; return new Response(null, { status: 204 }); }
    if (/^\/v1\/me\/player\/(shuffle|repeat)$/.test(u.pathname)) return new Response(null, { status: 204 });
    if (u.pathname === "/v1/me/player/play" && m === "PUT") {
      const body = JSON.parse(init.body || "{}");
      const dev = nameOf(u.searchParams.get("device_id"));
      if (!dev || s.asleep.has(dev)) return Response.json({ error: { status: 404 } }, { status: 404 });
      s.plays.push({ device: u.searchParams.get("device_id"), body });
      s.playing = true; s.device = dev; s.context = body.context_uri ?? null;
      s.track = body.offset?.uri ?? body.uris?.[0] ?? "spotify:track:first00000000000000000";
      return new Response(null, { status: 204 });
    }
    if (u.pathname === "/v1/me/player" && m === "PUT") {
      const body = JSON.parse(init.body || "{}");
      s.transfers.push(body);
      const dev = nameOf(body.device_ids?.[0]);
      if (!dev || s.asleep.has(dev)) return Response.json({ error: { status: 404 } }, { status: 404 });
      s.device = dev;
      return new Response(null, { status: 204 });
    }
    return inner(url, init);
  };
  return { s, restore: () => { globalThis.fetch = inner; } };
}
const press = (e, fields) => worker.fetch(new Request(`https://x.test/buttons/${KEY}/wiim/transport`, { method: "POST",
  headers: { accept: "application/json", origin: "https://x.test", "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString() }), e, { waitUntil() {} });
const note = async (e) => JSON.parse(await e.PROGRAMS.get(PAUSE_NOTE_KEY));

test("1: the pause keeps the song's album and how many songs it has, beside the note's own albumUri", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    const out = await (await press(e, { do: "pause", device: "Pro Plus", tv: "1" })).json();
    assert.equal(out.ok, true);
    const n = await note(e);
    assert.deepEqual(n.songAlbum, { uri: ALBUM, n: 14 });
    assert.equal(n.albumUri, undefined, "a list was playing, not an album as itself: the bar's play starts the list");
    assert.deepEqual(out.paused.songAlbum, { uri: ALBUM, n: 14 });
  } finally { p.restore(); f.restore(); }
});

test("1: pausedFor passes the song's album on only for an album id and more than one song; a note from before has none", () => {
  const base = { at: Date.now(), device: "Pro Plus", track: "T", artists: "A", pid: P(2), uri: SONG };
  assert.deepEqual(pausedFor(E, { ...base, songAlbum: { uri: ALBUM, n: 14 } }).songAlbum, { uri: ALBUM, n: 14 });
  for (const bad of [{ uri: ALBUM, n: 1 }, { uri: ALBUM, n: 0 }, { uri: ALBUM, n: "14" }, { uri: ALBUM, n: 2.5 }, { uri: ALBUM },
    { uri: "spotify:album:short", n: 14 }, { uri: `spotify:playlist:${P(2)}`, n: 14 }, { uri: `${ALBUM}x`, n: 14 }, ALBUM, null]) {
    assert.equal(pausedFor(E, { ...base, songAlbum: bad }).songAlbum, undefined, JSON.stringify(bad));
  }
  assert.equal(pausedFor(E, base).songAlbum, undefined, "a note from before");
});

test("1 and 2: the paused band offers Play the album and Move only when the pause can be started again", () => {
  const base = { at: Date.now(), device: "Pro Plus", track: "T", artists: "A", album: "MTV Unplugged in New York", pid: P(2), uri: SONG };
  const band = (n, opts) => tvBand({ state: "quiet", paused: pausedFor(E, n) }, ROOM, Date.now(), opts);
  const b = band({ ...base, songAlbum: { uri: ALBUM, n: 14 } });
  assert.deepEqual(b.more, { album: { uri: ALBUM, name: "MTV Unplugged in New York", device: "Pro Plus" }, dj: null });
  assert.equal(b.move, "Pro Plus", "the room it is paused in, as the room it plays in while playing");
  assert.deepEqual(b.ctl, { do: "again", device: "Pro Plus", label: "Play it again on the Pro Plus" }, "the round button still plays it again");
  // With the DJ, both rows.
  const dj = band({ ...base, songAlbum: { uri: ALBUM, n: 14 }, dj: { key: "hank", name: "Hank" } });
  assert.deepEqual(dj.more, { album: { uri: ALBUM, name: "MTV Unplugged in New York", device: "Pro Plus" }, dj: { key: "hank", name: "Hank" } });
  // A note from before: Move, and no menu.
  const old = band(base);
  assert.equal(old.more, null);
  assert.equal(old.move, "Pro Plus");
  // Nothing the house can start again (a song with no set behind it): neither.
  const bare = band({ ...base, pid: null, songAlbum: { uri: ALBUM, n: 14 } });
  assert.equal(bare.ctl, null);
  assert.equal(bare.more, null);
  assert.equal(bare.move, "");
  // Paused on a speaker the pages may not name: neither.
  const far = tvBand({ state: "quiet", paused: pausedFor(E, { ...base, device: "Kitchen", songAlbum: { uri: ALBUM, n: 14 } }) }, { name: "Kitchen", slug: "kitchen" });
  assert.equal(far.more, null);
  assert.equal(far.move, "");
});

test("1: Play the album while paused starts the song's album from its first song on the paused speaker, and ends the pause", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "pause", device: "Pro Plus", tv: "1" });
    assert.equal(p.s.playing, false);
    assert.deepEqual(await (await press(e, { do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: true, code: "ok" });
    assert.deepEqual(p.s.plays, [{ device: "d-pro", body: { context_uri: ALBUM, offset: { position: 0 }, position_ms: 0 } }]);
    assert.equal(await e.PROGRAMS.get(PAUSE_NOTE_KEY), null, "the pause is over");
  } finally { p.restore(); f.restore(); }
});

test("1: Play the album while paused is refused for another album, another speaker, no pause, or Spotify playing elsewhere", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "pause", device: "Pro Plus", tv: "1" });
    const album = async (device, uri) => (await press(e, { do: "album", device, album: uri })).json();
    assert.deepEqual(await album("Pro Plus", OTHER), { ok: false, code: "gone" }, "not the paused song's album");
    assert.deepEqual(await album("Ultra", ALBUM), { ok: false, code: "gone" }, "not the paused speaker");
    assert.equal(p.s.plays.length, 0, "nothing sent");
    assert.ok(await e.PROGRAMS.get(PAUSE_NOTE_KEY), "the pause stays");
    // Spotify playing in another room since: refused, as before.
    p.s.playing = true; p.s.device = "Ultra";
    assert.deepEqual(await album("Pro Plus", ALBUM), { ok: false, code: "gone" });
    // No pause at all: refused, as before.
    p.s.playing = false;
    await e.PROGRAMS.delete(PAUSE_NOTE_KEY);
    assert.deepEqual(await album("Pro Plus", ALBUM), { ok: false, code: "gone" });
    assert.equal(p.s.plays.length, 0);
  } finally { p.restore(); f.restore(); }
});

test("1: Play the album while paused is refused when the home helper hears the speaker playing something else; Spotify held there is fine", async () => {
  const e = env();
  e.HELPER_SECRET = SECRET;
  e.WIIM_SPEAKERS = JSON.stringify({ "Pro Plus": "192.168.4.45", Ultra: "192.168.4.69" });
  const helper = (speakers) => worker.fetch(new Request("https://x.test/helper/reading", {
    method: "POST", headers: { authorization: `Bearer ${SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ speakers }) }), e);
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "pause", device: "Pro Plus", tv: "1" });
    assert.equal((await helper([{ name: "Pro Plus", state: "play", source: "Tidal", track: "Just Like Honey" }, { name: "Ultra", state: "idle" }])).status, 200);
    assert.deepEqual(await (await press(e, { do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: false, code: "gone" },
      "Tidal took the room since the pause: a stale screen must not take it back");
    assert.equal(p.s.plays.length, 0);
    await helper([{ name: "Pro Plus", state: "pause", source: "Spotify" }, { name: "Ultra", state: "idle" }]);
    assert.deepEqual(await (await press(e, { do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: true, code: "ok" });
    assert.equal(p.s.plays.length, 1);
  } finally { p.restore(); f.restore(); }
});

test("2: Move with the TV's paused=1 starts the paused set on that speaker, at the paused song and place, and ends the pause", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "pause", device: "Pro Plus", tv: "1" });
    assert.equal((await note(e)).positionMs, 61_000);
    assert.deepEqual(await (await press(e, { do: "move", device: "Ultra", paused: "1" })).json(), { ok: true, code: "ok" });
    assert.deepEqual(p.s.plays, [{ device: "d-ul", body: { context_uri: `spotify:playlist:${P(2)}`, offset: { uri: SONG }, position_ms: 61_000 } }]);
    assert.equal(p.s.transfers.length, 0, "a fresh start, never Spotify's transfer of its own paused session");
    assert.equal(await e.PROGRAMS.get(PAUSE_NOTE_KEY), null, "the pause is over");
  } finally { p.restore(); f.restore(); }
});

test("2: Move without paused=1 while paused answers as before: quiet, nothing sent, the pause kept (the phone's tap only picks)", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "pause", device: "Pro Plus", tv: "1" });
    assert.deepEqual(await (await press(e, { do: "move", device: "Ultra" })).json(), { ok: false, code: "quiet" });
    assert.equal(p.s.plays.length + p.s.transfers.length, 0);
    assert.ok(await e.PROGRAMS.get(PAUSE_NOTE_KEY));
  } finally { p.restore(); f.restore(); }
});

test("2: Move while paused to a sleeping speaker is asleep and keeps the pause; to the paused speaker itself it plays it again there", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "pause", device: "Pro Plus", tv: "1" });
    p.s.asleep.add("Ultra");
    assert.deepEqual(await (await press(e, { do: "move", device: "Ultra", paused: "1" })).json(), { ok: false, code: "asleep" });
    assert.equal(p.s.plays.length, 0);
    assert.ok(await e.PROGRAMS.get(PAUSE_NOTE_KEY), "the pause stays, for its own play");
    assert.deepEqual(await (await press(e, { do: "move", device: "Pro Plus", paused: "1" })).json(), { ok: true, code: "ok" });
    assert.deepEqual(p.s.plays, [{ device: "d-pro", body: { context_uri: `spotify:playlist:${P(2)}`, offset: { uri: SONG }, position_ms: 61_000 } }]);
    assert.equal(await e.PROGRAMS.get(PAUSE_NOTE_KEY), null);
  } finally { p.restore(); f.restore(); }
});

test("2: Move with paused=1 and nothing paused is expired and sends nothing; with Spotify playing it is the usual move", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    p.s.playing = false;
    assert.deepEqual(await (await press(e, { do: "move", device: "Ultra", paused: "1" })).json(), { ok: false, code: "expired" });
    assert.equal(p.s.plays.length + p.s.transfers.length, 0);
    // Playing on the Pro Plus: the field is not looked at, and Spotify's own transfer moves it.
    p.s.playing = true;
    assert.deepEqual(await (await press(e, { do: "move", device: "Ultra", paused: "1" })).json(), { ok: true, code: "ok" });
    assert.deepEqual(p.s.transfers, [{ device_ids: ["d-ul"], play: true }]);
    assert.equal(p.s.plays.length, 0);
  } finally { p.restore(); f.restore(); }
});

test("2: Move while paused starts an album that was playing as itself, and a Shelf program, on the speaker pressed", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    p.s.playing = false;
    const put = (n) => e.PROGRAMS.put(PAUSE_NOTE_KEY, JSON.stringify({ at: Date.now(), device: "Pro Plus", track: "T", uri: SONG, pid: null, positionMs: 30_000, ...n }));
    await put({ albumUri: ALBUM });
    assert.deepEqual(await (await press(e, { do: "move", device: "Ultra", paused: "1" })).json(), { ok: true, code: "ok" });
    assert.deepEqual(p.s.plays.at(-1), { device: "d-ul", body: { context_uri: ALBUM, offset: { uri: SONG }, position_ms: 30_000 } });
    p.s.playing = false;
    const LATER = "spotify:track:2234567890123456789012";
    await put({ program: "a-set", uris: [SONG, LATER] });
    assert.equal((await (await press(e, { do: "move", device: "Ultra", paused: "1" })).json()).ok, true);
    assert.deepEqual(p.s.plays.at(-1), { device: "d-ul", body: { uris: [SONG, LATER], position_ms: 30_000 } });
    assert.equal(await e.PROGRAMS.get(PAUSE_NOTE_KEY), null);
  } finally { p.restore(); f.restore(); }
});

test("the page: Move from the paused band says paused=1, a paused room's tile says so, and Play the album from it is looked for at once", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  try {
    const html = await (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/tv?room=pro-plus`), e)).text();
    assert.ok(html.includes('function pausedHere() { return !!(band && band.ctl && band.ctl.do === "again"); }'), "the paused band is the one whose round button plays it again");
    assert.ok(html.includes('body: "do=move&device=" + enc(name) + (fromPause ? "&paused=1" : "")'), "only the paused band's move says so");
    assert.ok(html.includes('out.ok || out.code === "here" || out.code === "sent"'), "a start Spotify took without a read-back still goes to the room");
    assert.ok(html.includes('r.disabled ? (pausedHere() ? "Paused here" : "Playing here") : ""'));
    // Since 2026-12-30 an album started again at its own end is looked for the same way (album-end.test.js).
    assert.ok(html.includes('if (fromPause || fromEnd) { hold = { until: Date.now() + 3900, live: true }; ask(true); }'), "an album started from a pause is looked for at once, as the bar's play is");
    assert.ok(html.includes('if (out && out.code === "expired") { open("ctl"); say("Nothing is paused here any more, so there was nothing to move."); ask(true); return; }'), "a pause that ended meanwhile is said, and the screen looks again");
    assert.ok(html.includes('out.code === "gone" ? (fromEnd ? ALBUM_END_OVER : fromPause ? ALBUM_PAUSE_OVER : "")'), "from a pause, a refused album says why in its own words");
  } finally { f.restore(); }
});
