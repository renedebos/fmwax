// THE END OF AN ALBUM, ON THE TV AND THE TABLET (the owner, 2026-12-30, after
// Fine's "Jazz dreams" started with Play the album from a New Arrivals song:
// "when the album stops after the last song there is no option to go back or
// play again ... only to go home or about this song ... shouldnt there be more
// options like playing agian or play artist", then "yes to the three rows").
//
// 1. A START OF AN ALBUM IS WRITTEN DOWN (albumnote.js): the album, its artist
//    and the preset that played in the room before it, from the start's own
//    read-back.
// 2. THE QUIET HOUSE OFFERS IT while the home helper reads that speaker stopped
//    on a Spotify song of that album and of no playlist: the TV's round button
//    plays the album again, and More has "Play the album again", "More by
//    <artist>" and "Back to <preset>".
// 3. THE PRESSES are read fresh: refused once Spotify plays somewhere or the
//    speaker has moved on. More by the artist is play now's start by the
//    artist's own id, never by the name: a search for "Fine" finds Fine Young
//    Cannibals.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker, { __test } from "../worker.js";
import { ALBUM_NOTE_KEY, ALBUM_NOTE_MS, albumAfter, albumMayHaveEnded, noteAlbumStart, readAlbumNote } from "../albumnote.js";
import { playNowArtist } from "../playnow.js";
import { tvBand } from "../tv.js";
import { makeEnv, installFetch, track, buttons } from "./harness.js";

const { endlessLoad } = __test;
const KEY = "abcdefabcdefabcdefabcdef";
const SECRET = "helper-secret-000000000000";
const P = (n) => `00000000000000000000${String(n).padStart(2, "0")}`;
const T = (n) => `spotify:track:${String(n).padStart(22, "0")}`;
const SONG = "spotify:track:1234567890123456789012";
const ALBUM = "spotify:album:04vD00822fgNjeKsJTldbT";
const OTHER = "spotify:album:0000000000000000000000";
const ARTIST = "spotify:artist:6sFIWsNpZYqfjUpaCgueju";
const LANE = "SAMPLEPLAYLIST00000018";
const ROOM = { name: "Pro Plus", slug: "pro-plus", wiim: true };
const ID = { "Pro Plus": "d-pro", Ultra: "d-ul" };
const E = { ROOM_DEVICES: JSON.stringify(["Pro Plus", "Ultra"]), PLAY_NOW: "on" };
const NOTE = { at: Date.now(), device: "Pro Plus", album: { uri: ALBUM, name: "Jazz dreams" }, artist: { uri: ARTIST, name: "Fine" }, back: { btn: 2, name: "New Arrivals" } };
// The Pro Plus as the home helper reads it once the album's last song is over.
const ENDED = { state: "stop", source: "Spotify", track: "Much to say", artists: "Fine", album: "Jazz dreams" };
const lan = (r, hands = true) => ({ at: Date.now(), speakers: { "Pro Plus": r, Ultra: { state: "idle" } }, ...(hands ? { hands: true } : {}) });

function env(extra = {}) {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: P(1), 2: P(2), 3: P(3), 4: P(4), 5: P(5), 6: true, 7: P(7), 8: P(8) });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  e.HELPER_SECRET = SECRET;
  e.WIIM_SPEAKERS = JSON.stringify({ "Pro Plus": "192.168.4.45", Ultra: "192.168.4.69" });
  e.PLAY_NOW = "on";
  e.__staleWaitsMs = [];
  return Object.assign(e, extra);
}
// Spotify playing preset 2's list on the Pro Plus, a song of Fine's album;
// a start plays what it names where it names. `searches` and `albums` count
// the catalog calls More by the artist makes.
function player() {
  const inner = globalThis.fetch;
  const s = { playing: true, device: "Pro Plus", context: `spotify:playlist:${P(2)}`, plays: [], searches: [], albums: [] };
  const nameOf = (id) => Object.keys(ID).find((n) => ID[n] === id) ?? null;
  const fyc = (n) => ({ ...track(`fyc${n}`), uri: T(900 + n), name: `She Drives Me Crazy ${n}`, artists: [{ id: "fyc", name: "Fine Young Cannibals" }], album: { id: "raw", name: "The Raw & The Cooked" } });
  const own = (n) => ({ uri: T(n), id: T(n).split(":").pop(), name: `Fine song ${n}`, artists: [{ id: ARTIST.split(":").pop(), name: "Fine" }] });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const m = init.method ?? "GET";
    if (u.pathname === "/v1/me/player/devices") return Response.json({ devices: Object.keys(ID).map((n) => ({ id: ID[n], name: n })) });
    if (u.pathname === "/v1/me/player" && m === "GET") {
      if (!s.playing) return new Response(null, { status: 204 });
      return Response.json({ is_playing: true, progress_ms: 61_000, device: { id: ID[s.device], name: s.device },
        context: s.context ? { uri: s.context } : null, shuffle_state: false, repeat_state: "off",
        item: { name: "Goodbye brain", uri: SONG, id: SONG.split(":").pop(), type: "track", duration_ms: 170000, artists: [{ name: "Fine", uri: ARTIST }],
          album: { name: "Jazz dreams", uri: ALBUM, total_tracks: 12, artists: [{ name: "Fine", uri: ARTIST }] } } });
    }
    if (/^\/v1\/me\/player\/(shuffle|repeat)$/.test(u.pathname)) return new Response(null, { status: 204 });
    if (u.pathname === "/v1/me/player/play" && m === "PUT") {
      const body = JSON.parse(init.body || "{}");
      const dev = nameOf(u.searchParams.get("device_id"));
      if (!dev) return Response.json({ error: { status: 404 } }, { status: 404 });
      s.plays.push({ device: u.searchParams.get("device_id"), body });
      s.playing = true; s.device = dev; s.context = body.context_uri ?? null;
      return new Response(null, { status: 204 });
    }
    if (u.pathname === "/v1/search") { s.searches.push(u.searchParams.get("q")); return Response.json({ tracks: { items: [fyc(1), fyc(2), fyc(3)] } }); }
    if (u.pathname === `/v1/albums/${ALBUM.split(":").pop()}`) {
      s.albums.push(u.pathname);
      return Response.json({ id: ALBUM.split(":").pop(), name: "Jazz dreams", tracks: { items: [1, 2, 3, 4, 5, 6].map(own) } });
    }
    return inner(url, init);
  };
  return { s, restore: () => { globalThis.fetch = inner; } };
}
const press = (e, fields) => worker.fetch(new Request(`https://x.test/buttons/${KEY}/wiim/transport`, { method: "POST",
  headers: { accept: "application/json", origin: "https://x.test", "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString() }), e, { waitUntil() {} });
const helper = (e, speakers) => worker.fetch(new Request("https://x.test/helper/reading", {
  method: "POST", headers: { authorization: `Bearer ${SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ speakers }) }), e);
const look = async (e) => (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/tv/now?room=pro-plus`), e, { waitUntil() {} })).json();
const kept = async (e) => JSON.parse(await e.PROGRAMS.get(ALBUM_NOTE_KEY));
const ended = (e, extra = {}) => helper(e, [{ name: "Pro Plus", ...ENDED, ...extra }, { name: "Ultra", state: "idle" }]);

test("1: Play the album from a preset's song writes down the album, its artist and that preset", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    assert.deepEqual(await (await press(e, { do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: true, code: "ok" });
    const n = await kept(e);
    assert.equal(n.device, "Pro Plus");
    assert.deepEqual(n.album, { uri: ALBUM, name: "Jazz dreams" });
    assert.deepEqual(n.artist, { uri: ARTIST, name: "Fine" });
    assert.equal(n.back.btn, 2, "preset 2's list was playing in the room");
    assert.ok(Date.now() - n.at < 5000);
  } finally { p.restore(); f.restore(); }
});

test("1: the album started again keeps its way back; another album, or the same in another room, has none of its own", async () => {
  const e = env();
  const st = (uri, name = "Jazz dreams") => ({ is_playing: true, context: { uri }, item: { album: { uri, name, artists: [{ name: "Fine", uri: ARTIST }] } } });
  await noteAlbumStart(e, st(ALBUM), "Pro Plus", async () => ({ btn: 2, name: "New Arrivals" }));
  assert.deepEqual((await kept(e)).back, { btn: 2, name: "New Arrivals" });
  // Again, with nothing playing before it: the way back it had.
  await noteAlbumStart(e, st(ALBUM), "Pro Plus", null);
  assert.deepEqual((await kept(e)).back, { btn: 2, name: "New Arrivals" });
  // A way back that cannot be read is none, and the old one stays.
  await noteAlbumStart(e, st(ALBUM), "Pro Plus", async () => { throw new Error("no"); });
  assert.deepEqual((await kept(e)).back, { btn: 2, name: "New Arrivals" });
  await noteAlbumStart(e, st(ALBUM), "Ultra", null);
  assert.equal((await kept(e)).back, undefined, "another room");
  await noteAlbumStart(e, st(ALBUM), "Ultra", async () => ({ btn: 9, name: "Vibe" }));
  await noteAlbumStart(e, st(OTHER, "Another"), "Ultra", null);
  assert.equal((await kept(e)).back, undefined, "another album");
  assert.deepEqual((await kept(e)).album, { uri: OTHER, name: "Another" });
});

test("1: what is not an album playing, a key that is no WiiM key, and Various Artists are left out; a note past twelve hours is none", async () => {
  const e = env();
  assert.equal(await noteAlbumStart(e, { context: { uri: `spotify:playlist:${P(2)}` }, item: { album: { uri: ALBUM, name: "Jazz dreams" } } }, "Pro Plus"), null);
  assert.equal(await noteAlbumStart(e, { context: { uri: ALBUM }, item: { album: { uri: ALBUM, name: "" } } }, "Pro Plus"), null);
  assert.equal(await e.PROGRAMS.get(ALBUM_NOTE_KEY), null);
  const va = await noteAlbumStart(e, { context: { uri: ALBUM }, item: { artists: [{ name: "Fine", uri: ARTIST }], album: { uri: ALBUM, name: "Soul Hits", artists: [{ name: "Various Artists", uri: "spotify:artist:0LyfQWJT6nXafLPZqxe9Of" }] } } },
    "Pro Plus", async () => ({ btn: 13, name: "No such key" }));
  assert.deepEqual(va.album, { uri: ALBUM, name: "Soul Hits" });
  assert.equal(va.artist, undefined);
  assert.equal(va.back, undefined);
  // The song's own artist when the album names none.
  const lone = await noteAlbumStart(e, { context: { uri: ALBUM }, item: { artists: [{ name: "Fine", uri: ARTIST }], album: { uri: ALBUM, name: "Jazz dreams" } } }, "Pro Plus");
  assert.deepEqual(lone.artist, { uri: ARTIST, name: "Fine" });
  await e.PROGRAMS.put(ALBUM_NOTE_KEY, JSON.stringify({ ...NOTE, at: Date.now() - ALBUM_NOTE_MS - 1000 }));
  assert.equal(await readAlbumNote(e), null);
});

test("2: the note is offered only while the helper reads its speaker stopped on Spotify on that album, off any playlist", () => {
  assert.deepEqual(albumAfter(E, NOTE, lan(ENDED)), { device: "Pro Plus", album: NOTE.album, artist: NOTE.artist, back: NOTE.back });
  assert.deepEqual(albumAfter(E, NOTE, lan({ ...ENDED, state: "pause", album: "JAZZ DREAMS" })).album, NOTE.album, "paused at its end, and the name as the speaker spells it");
  for (const [why, r] of [
    ["playing", { ...ENDED, state: "play" }], ["idle", { state: "idle" }], ["on Tidal", { ...ENDED, source: "Tidal" }],
    ["a playlist's song, of that album or not", { ...ENDED, playlist: P(2) }], ["another album", { ...ENDED, album: "The Raw & The Cooked" }],
    ["no album read", { ...ENDED, album: undefined }]]) {
    assert.equal(albumAfter(E, NOTE, lan(r)), null, why);
  }
  assert.equal(albumAfter(E, NOTE, null), null, "no helper");
  assert.equal(albumAfter(E, null, lan(ENDED)), null, "no note");
  assert.equal(albumAfter(E, { ...NOTE, device: "Kitchen" }, { at: 1, speakers: { Kitchen: ENDED } }), null, "a speaker the pages may not name");
  assert.equal(albumAfter(E, { ...NOTE, album: { uri: "spotify:album:short", name: "X" } }, lan(ENDED)), null);
  // The rows that need more than the album.
  assert.equal(albumAfter({ ...E, PLAY_NOW: "dry" }, NOTE, lan(ENDED)).artist, undefined, "playing at once is not on");
  assert.equal(albumAfter(E, { ...NOTE, artist: { uri: "spotify:artist:nope", name: "Fine" } }, lan(ENDED)).artist, undefined);
  assert.equal(albumAfter(E, NOTE, lan(ENDED, false)).back, undefined, "the helper cannot press a key");
  assert.equal(albumAfter(E, { ...NOTE, back: { btn: 0, name: "x" } }, lan(ENDED)).back, undefined);
  // Whether the note is worth a read at all.
  assert.equal(albumMayHaveEnded(lan(ENDED)), true);
  assert.equal(albumMayHaveEnded(lan({ ...ENDED, playlist: P(2) })), false);
  assert.equal(albumMayHaveEnded(lan({ ...ENDED, state: "play" })), false);
  assert.equal(albumMayHaveEnded(null), false);
});

test("2: the TV's band at an album's end: the round button plays it again, and More has the three rows", () => {
  const sp = { "Pro Plus": ENDED, Ultra: { state: "idle" } };
  const o = (after) => ({ state: "quiet", lan: { at: Date.now(), hands: true, speakers: sp }, ...(after ? { after } : {}) });
  const b = tvBand(o(albumAfter(E, NOTE, lan(ENDED))), ROOM);
  assert.equal(b.tone, "held", "the round button shows play");
  assert.equal(b.title, "Much to say");
  assert.equal(b.still, true);
  assert.deepEqual(b.ctl, { do: "album", device: "Pro Plus", album: ALBUM, label: "Play Jazz dreams again on the Pro Plus" });
  assert.deepEqual(b.more, { album: { uri: ALBUM, name: "Jazz dreams", device: "Pro Plus", again: true }, dj: null,
    artist: { uri: ARTIST, name: "Fine", device: "Pro Plus" }, back: { btn: 2, name: "New Arrivals", device: "Pro Plus" } });
  // The album alone, where nothing more is known.
  const bare = tvBand(o({ device: "Pro Plus", album: NOTE.album }), ROOM);
  assert.deepEqual(bare.more, { album: { uri: ALBUM, name: "Jazz dreams", device: "Pro Plus", again: true }, dj: null });
  // As before without the note: the stopped song, no button, no rows.
  const none = tvBand(o(null), ROOM);
  assert.equal(none.tone, "off"); assert.equal(none.ctl, null); assert.equal(none.more, null); assert.equal(none.still, true);
  // The other room shows nothing of it.
  const ultra = tvBand(o(albumAfter(E, NOTE, lan(ENDED))), { name: "Ultra", slug: "ultra", wiim: true });
  assert.equal(ultra.ctl, null); assert.equal(ultra.more, null);
});

test("2 and 3: the TV's look offers the album once it has ended, and the round button's press starts it again from its first song", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "album", device: "Pro Plus", album: ALBUM });
    assert.equal(p.s.plays.length, 1);
    // The album plays: nothing offered.
    await helper(e, [{ name: "Pro Plus", ...ENDED, state: "play" }, { name: "Ultra", state: "idle" }]);
    assert.equal((await look(e)).band.ctl.do, "pause");
    // Its last song is over.
    p.s.playing = false;
    await ended(e);
    const a = await look(e);
    assert.equal(a.band.tone, "held");
    assert.deepEqual(a.band.ctl, { do: "album", device: "Pro Plus", album: ALBUM, label: "Play Jazz dreams again on the Pro Plus" });
    assert.equal(a.band.more.album.again, true);
    assert.deepEqual(a.band.more.artist, { uri: ARTIST, name: "Fine", device: "Pro Plus" });
    assert.equal(a.band.more.back, undefined, "no helper line in this test, so no key can be pressed");
    // The press.
    assert.deepEqual(await (await press(e, { do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: true, code: "ok" });
    assert.deepEqual(p.s.plays.at(-1), { device: "d-pro", body: { context_uri: ALBUM, offset: { position: 0 }, position_ms: 0 } });
    assert.equal((await kept(e)).back.btn, 2, "the way back to preset 2 is kept for the next end");
  } finally { p.restore(); f.restore(); }
});

test("2: with the helper's line open, the look names the way back, and its row presses that key on the speaker", async () => {
  const e = env();
  const keys = [];
  e.STATION.endless.hands = async (cmd) => { keys.push(cmd); return { ok: true }; };
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "album", device: "Pro Plus", album: ALBUM });
    p.s.playing = false;
    await ended(e);
    const back = (await look(e)).band.more.back;
    assert.equal(back.btn, 2); assert.equal(back.device, "Pro Plus");
    assert.deepEqual(await (await press(e, { do: "hkey", device: "Pro Plus", btn: String(back.btn) })).json(), { ok: true, code: "ok" });
    assert.deepEqual(keys.map((k) => [k.cmd, k.n, k.speaker]), [["key", 2, "Pro Plus"]]);
  } finally { p.restore(); f.restore(); }
});

test("3: the album again is refused once Spotify plays somewhere, the speaker has moved on, or for another album or room", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "album", device: "Pro Plus", album: ALBUM });
    p.s.playing = false; p.s.plays.length = 0;
    await ended(e);
    const album = async (device, uri) => (await press(e, { do: "album", device, album: uri })).json();
    assert.deepEqual(await album("Pro Plus", OTHER), { ok: false, code: "gone" }, "not the album that ended");
    assert.deepEqual(await album("Ultra", ALBUM), { ok: false, code: "gone" }, "not the speaker it ended on");
    // The speaker is on Tidal since, or holds a playlist's song, or reads nothing fresh of that album.
    await helper(e, [{ name: "Pro Plus", state: "play", source: "Tidal", track: "Just Like Honey" }, { name: "Ultra", state: "idle" }]);
    assert.deepEqual(await album("Pro Plus", ALBUM), { ok: false, code: "gone" }, "a stale screen must not take the room from Tidal");
    await ended(e, { playlist: P(2) });
    assert.deepEqual(await album("Pro Plus", ALBUM), { ok: false, code: "gone" }, "stopped on a preset's song since");
    assert.equal((await look(e)).band.more, null);
    // Spotify playing in the other room.
    await ended(e);
    p.s.playing = true; p.s.device = "Ultra";
    assert.deepEqual(await album("Pro Plus", ALBUM), { ok: false, code: "gone" });
    assert.equal(p.s.plays.length, 0, "nothing was sent");
    // No note at all (a house that never started an album): as before.
    p.s.playing = false;
    await e.PROGRAMS.delete(ALBUM_NOTE_KEY);
    assert.deepEqual(await album("Pro Plus", ALBUM), { ok: false, code: "gone" });
    assert.equal((await look(e)).band.ctl, null);
  } finally { p.restore(); f.restore(); }
});

test("3: play now by the artist's id: their songs elsewhere first, the album's own to fill, never another artist of the name", async () => {
  const id = ARTIST.split(":").pop(), alb = ALBUM.split(":").pop();
  const t = (n, by, album) => ({ uri: T(n), name: `Song ${n}`, artists: [by], album: { id: album } });
  const fine = { id, name: "Fine" }, fyc = { id: "fyc", name: "Fine Young Cannibals" };
  const asked = [];
  const catalog = {
    async search(q) { asked.push(q); return [t(1, fyc, "raw"), t(2, fine, alb), t(3, fine, "single"), t(4, fyc, "raw")]; },
    async album(a) { asked.push(`album ${a}`); return { tracks: { items: [t(2, fine), t(5, fine), t(6, fine), t(7, fine), t(8, fine), t(9, fine)] } }; },
  };
  const places = { lane: 7, own: {} };
  const x = await playNowArtist({ id, name: 'Fi"ne', album: { id: alb, name: "Jazz dreams" } }, { catalog, places, device: "Pro Plus" });
  assert.deepEqual(asked, ['artist:"Fine"', `album ${alb}`]);
  assert.equal(x.kind, "artist"); assert.equal(x.dj, "deep-dive"); assert.deepEqual(x.place, { button: 7, own: false });
  assert.deepEqual(x.songs.map((s) => s.uri), [T(3), T(2), T(5), T(6), T(7)], "the one not on the album first, then the album's own, five in all");
  assert.equal(x.searches, 2);
  assert.equal(x.withWords, true);
  assert.equal(x.words, 'Fi"ne, who made the album Jazz dreams', "the DJ is told the album, so the right Fine is looked up");
  assert.equal(x.device, "Pro Plus");
  // Five of theirs found elsewhere: the album is not asked for.
  asked.length = 0;
  const many = { async search() { return [1, 2, 3, 4, 5, 6].map((n) => t(n, fine, "other")); }, async album() { asked.push("album"); return null; } };
  assert.equal((await playNowArtist({ id, name: "Fine", album: { id: alb, name: "Jazz dreams" } }, { catalog: many, places, device: "Pro Plus" })).songs.length, 5);
  assert.deepEqual(asked, []);
  // A search that fails is no songs from it; the album still fills.
  const broken = { async search() { throw new Error("429"); }, album: catalog.album };
  assert.equal((await playNowArtist({ id, name: "Fine", album: { id: alb, name: "Jazz dreams" } }, { catalog: broken, places, device: "Pro Plus" })).songs.length, 5);
  // The DJ on a preset of their own: it starts as it is, nothing is searched.
  asked.length = 0;
  const own = await playNowArtist({ id, name: "Fine", album: { id: alb, name: "Jazz dreams" } }, { catalog, places: { lane: 7, own: { "deep-dive": 4 } }, device: "Pro Plus" });
  assert.deepEqual(own.songs, []); assert.deepEqual(asked, []); assert.deepEqual(own.place, { button: 4, own: true });
  // No DJ can carry it on: said, nothing to start.
  const nowhere = await playNowArtist({ id, name: "Fine" }, { catalog, places: null, device: "Pro Plus" });
  assert.equal(nowhere.place, null);
  assert.match(nowhere.say, /no DJ can carry it on/);
});

function envLane() {
  const e = makeEnv();
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.HOUSE_TZ = "America/Los_Angeles";
  e.ENDLESS = JSON.stringify({ mode: "live", dailyRuns: 12, presets: [{ button: 7, lane: true, playlist: LANE }] });
  e.AUTOFULFILL_ENABLED = "true";
  e.REQUEST_ROUTINE_ID = "trig_test";
  e.REQUEST_ROUTINE_TOKEN = "routine-token";
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  e.HELPER_SECRET = SECRET;
  e.WIIM_SPEAKERS = JSON.stringify({ "Pro Plus": "192.168.4.45", Ultra: "192.168.4.69" });
  e.PLAY_NOW = "on";
  e.__staleWaitsMs = [0];
  return e;
}

test("3: More by the artist starts their songs on the guest DJ's preset and asks the DJ to follow; refused when it is not that album's end", async () => {
  const e = envLane();
  const f = installFetch({ contents: Array.from({ length: 10 }, (_, i) => track(`old${i}`)) });
  const p = player();
  const inner = globalThis.fetch;
  let bells = 0;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u).startsWith("https://api.anthropic.com/")) { bells += 1; return Response.json({ type: "routine_fire" }); }
    return inner(u, init);
  };
  try {
    p.s.playing = false;
    await e.PROGRAMS.put(ALBUM_NOTE_KEY, JSON.stringify({ ...NOTE, at: Date.now() }));
    await ended(e);
    const artist = async (device, uri) => (await press(e, { do: "artist", device, artist: uri })).json();
    // Not the artist of the album that ended, or not its speaker: nothing is looked up or started.
    assert.deepEqual(await artist("Pro Plus", "spotify:artist:0000000000000000000000"), { ok: false, code: "gone" });
    assert.deepEqual(await artist("Ultra", ARTIST), { ok: false, code: "gone" });
    assert.equal(p.s.searches.length + p.s.plays.length, 0);
    // The row's press.
    const out = await artist("Pro Plus", ARTIST);
    assert.equal(out.ok, true, JSON.stringify(out));
    assert.equal(out.say, "Starting Fine on the Pro Plus, Fine song 1 first. Deep Dive takes it from there, on preset 7.");
    assert.deepEqual(p.s.searches, ['artist:"Fine"'], "one search by name, which finds Fine Young Cannibals alone");
    assert.equal(p.s.albums.length, 1, "so the album's own songs are the first five");
    assert.deepEqual(f.state.contents.map((t) => t.uri), [T(1), T(2), T(3), T(4), T(5)]);
    assert.equal(p.s.plays.at(-1).body.context_uri, `spotify:playlist:${LANE}`);
    const st = await endlessLoad(e);
    assert.equal(st.lane.dj, "deep-dive");
    assert.equal(st.lane.words, "Fine; Fine, who made the album Jazz dreams", "the artist first, then the album that says which Fine");
    assert.equal(bells, 1, "the curator is rung once, to follow");
    // Spotify plays now: a second press from a stale screen is refused.
    assert.deepEqual(await artist("Pro Plus", ARTIST), { ok: false, code: "gone" });
  } finally { globalThis.fetch = inner; p.restore(); f.restore(); }
});

test("3: More by the artist is off where the house does not play at once", async () => {
  const e = envLane();
  e.PLAY_NOW = "dry";
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    p.s.playing = false;
    await e.PROGRAMS.put(ALBUM_NOTE_KEY, JSON.stringify({ ...NOTE, at: Date.now() }));
    await ended(e);
    assert.equal((await look(e)).band.more.artist, undefined, "the row is not offered");
    const out = await (await press(e, { do: "artist", device: "Pro Plus", artist: ARTIST })).json();
    assert.equal(out.ok, false); assert.equal(out.code, "off");
    assert.equal(p.s.searches.length + p.s.plays.length, 0);
  } finally { p.restore(); f.restore(); }
});

test("the page: the round button carries the album, and More has the two new rows", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    await press(e, { do: "album", device: "Pro Plus", album: ALBUM });
    p.s.playing = false;
    await ended(e);
    const html = await (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/tv?room=pro-plus`), e, { waitUntil() {} })).text();
    assert.match(html, new RegExp(`data-do="album" data-device="Pro Plus" data-btn="" data-al="${ALBUM}" aria-label="Play Jazz dreams again on the Pro Plus"`));
    assert.match(html, /class="orow oartist" data-f="o-artist" data-artist hidden/);
    assert.match(html, /class="orow oret" data-f="o-ret" data-ret hidden/);
    assert.match(html, /"Play the album again"/);
  } finally { p.restore(); f.restore(); }
});
