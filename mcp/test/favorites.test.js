// FAVORITES (the owner, 2026-12-16: "a way to flag certain songs that i want
// to keep"; "option B but make it a heart"). The list is a Spotify playlist;
// the house keeps ids, dates, DJs and what it owes. These hold the parts that
// could lose a song: two taps at once, Spotify limiting the house, a playlist
// deleted or emptied, and a tap that lands while the list is being written.

import { test } from "node:test";
import assert from "node:assert/strict";

import realWorker from "../worker.js";
import { FAV_LEASE_MS, FAV_MAX, favOf, favsStep } from "../favs.js";
import { favList, favMend, favPlay, favTap, justPlayed } from "../favorites.js";
import { tvBand } from "../tv.js";
import { makeEnv, installFetch, fakeFavorites, buttons, withSheet } from "./harness.js";
const worker = withSheet(realWorker);

const KEY = "abcdefabcdefabcdefabcdef";
const id = (n) => `S${String(n).padStart(3, "0")}`.padEnd(22, "x");
const uri = (n) => `spotify:track:${id(n)}`;
const ids = (s) => s.songs.map((x) => Number(x.id.slice(1, 4)));
const env = () => Object.assign(makeEnv(), { PROGRAM_LIBRARY_KEY: KEY, BUTTONS: buttons({ 1: "0000000000000000000001" }), ROOM_DEVICES: JSON.stringify(["Pro Plus", "Ultra"]), __staleWaitsMs: 1 });
async function house(opts, run) {
  const f = installFetch(), e = env(), s = fakeFavorites(opts);
  try { await run(e, s, f); } finally { s.restore(); f.restore(); }
}

test("the book: a tap landing while its song is being written stays owed", () => {
  let doc = null;
  const step = (op, args, now) => { const r = favsStep(doc, op, args, now); if (r.doc) doc = r.doc; return r.out; };
  step("fav-set", { id: id(1), on: true, dj: "hank" }, 1000);
  const lease = step("fav-lease", { token: "a" }, 1100);
  assert.equal(lease.owed.length, 1);
  assert.equal(step("fav-lease", { token: "b" }, 1150).busy, true, "one writer at a time");
  step("fav-set", { id: id(1), on: false }, 1200);
  const after = step("fav-settle", { token: "a", done: lease.owed }, 1300);
  assert.deepEqual(after.owed.map((x) => x.s), ["drop"], "the removal, not settled by the adding");
  assert.deepEqual(step("fav-settle", { token: "a", done: after.owed }, 1400).owed, []);
  assert.equal(doc.songs[id(1)].s, "gone");
  // Hearted again inside the day: the first date and DJ come back.
  step("fav-set", { id: id(1), on: true, dj: "soul" }, 5000);
  assert.deepEqual([doc.songs[id(1)].at, doc.songs[id(1)].dj], [1000, "hank"]);
  // A writer that died lets go by itself, and cannot settle afterwards.
  step("fav-lease", { token: "c" }, 6000);
  assert.ok(!step("fav-lease", { token: "d" }, 6000 + FAV_LEASE_MS).busy);
  assert.equal(step("fav-settle", { token: "c", done: [] }, 6001 + FAV_LEASE_MS).ok, false);
});

test("the book: full at its limit, and only a Spotify song's id is taken", () => {
  const doc = { songs: Object.fromEntries(Array.from({ length: FAV_MAX }, (_, i) => [id(i), { s: "on", at: 1, r: 1 }])) };
  assert.equal(favsStep(doc, "fav-set", { id: "Z".repeat(22), on: true }).out.code, "full");
  assert.equal(favsStep(doc, "fav-set", { id: id(3), on: true }).out.ok, true, "one already in is no new one");
  assert.equal(favsStep(null, "fav-set", { id: "../x", on: true }).out.code, "no-song");
  assert.equal(favOf(doc, "tidal:track:5").on, false);
});

test("the first heart makes a private playlist called Favorites; the next goes on top; a second tap adds nothing", async () => {
  await house({}, async (e, s) => {
    assert.deepEqual(await favTap(e, { uri: uri(1), on: true, dj: "hank" }), { code: "ok", on: true });
    assert.equal(s.body.name, "Favorites"); assert.equal(s.body.public, false);
    await favTap(e, { uri: uri(2), on: true });
    await favTap(e, { uri: uri(2), on: true });
    assert.deepEqual(ids(s), [2, 1]); assert.equal(s.made, 1);
    assert.deepEqual(await favTap(e, { uri: uri(2), on: false }), { code: "ok", on: false });
    assert.deepEqual(ids(s), [1]);
    assert.equal((await favTap(e, { uri: "tidal:track:77", on: true })).code, "no-song");
  });
});

test("many taps at once: one playlist, every song on it once", async () => {
  await house({}, async (e, s) => {
    const out = await Promise.all([1, 2, 3, 4, 5, 3].map((n) => favTap(e, { uri: uri(n), on: true })));
    assert.ok(out.every((x) => x.code === "ok"), JSON.stringify(out));
    assert.equal(s.made, 1);
    assert.deepEqual(ids(s).sort(), [1, 2, 3, 4, 5]);
  });
});

test("Spotify limiting the house or failing: the heart is kept, and goes over when the page is opened", async () => {
  await house({}, async (e, s) => {
    await favTap(e, { uri: uri(1), on: true });
    s.fail["POST items"] = 500;
    assert.equal((await favTap(e, { uri: uri(2), on: true })).code, "waiting");
    assert.deepEqual(ids(s), [1]);
    delete s.fail["POST items"];
    const list = await favList(e);
    assert.equal(list.waiting, 0);
    assert.deepEqual(list.songs.map((x) => x.uri), [uri(2), uri(1)]);
    s.fail["DELETE items"] = 429;
    const out = await favTap(e, { uri: uri(3), on: true });
    assert.equal(out.code, "waiting"); assert.ok(out.mins > 0, "how long Spotify's limit lasts");
    const calls = s.calls.length;
    assert.equal((await favTap(e, { uri: uri(4), on: true })).code, "waiting");
    assert.equal((await favList(e)).state, "limited");
    assert.equal(s.calls.length, calls, "nothing is asked of Spotify while it is limiting");
  });
});

test("the playlist gone from Spotify: every song goes to a new one; only out of the library: said, and put back", async () => {
  await house({}, async (e, s) => {
    for (const n of [1, 2, 3]) await favTap(e, { uri: uri(n), on: true });
    s.gone = true;
    await favTap(e, { uri: uri(4), on: true });
    await favTap(e, { uri: uri(5), on: true });
    assert.equal(s.made, 2);
    assert.deepEqual(ids(s), [5, 4, 3, 2, 1], "all of them, in their order");
    s.library = false;
    const later = Date.now() + 7 * 60 * 60 * 1000;
    assert.equal((await favList(e, later)).away, true);
    assert.equal(await favMend(e, "library"), "back");
    assert.equal(s.library, true);
    assert.ok(!(await favList(e, later)).away);
  });
});

test("the list follows Spotify both ways, but an emptied playlist is asked about, not followed", async () => {
  await house({}, async (e, s) => {
    for (const n of [1, 2, 3, 4]) await favTap(e, { uri: uri(n), on: true, dj: "hank" });
    const soon = Date.now() + 5 * 60 * 1000;
    s.songs = s.songs.filter((x) => x.id !== id(2)); s.songs.push({ id: id(9), at: Date.now() });
    const list = await favList(e, soon);
    assert.deepEqual(list.songs.map((x) => [x.uri, x.dj]), [[uri(4), "hank"], [uri(3), "hank"], [uri(1), "hank"], [uri(9), null]]);
    assert.equal((await favTap(e, { uri: uri(9), on: true })).code, "ok");
    const was = s.songs; s.songs = [];
    // Read in the same minute as a change it says nothing: ten minutes on it does.
    const empty = await favList(e, soon + 10 * 60 * 1000);
    assert.equal(empty.state, "emptied"); assert.equal(empty.n, 4);
    assert.equal(await favMend(e, "refill"), "refilled");
    assert.deepEqual(ids(s).sort(), was.map((x) => Number(x.id.slice(1, 4))).sort());
  });
});

// The next three are the Codex review's (2026-12-16).
test("a call to Spotify that hangs and lands late never outlives a newer tap", async () => {
  await house({}, async (e, s) => {
    await favTap(e, { uri: uri(1), on: true });
    e.__favStepMs = 15;
    s.before = (what) => (what === "POST items" ? new Promise((r) => setTimeout(r, 60)) : null);
    assert.equal((await favTap(e, { uri: uri(2), on: true })).code, "waiting", "given up on, and still owed");
    await favTap(e, { uri: uri(2), on: false });
    assert.equal(s.calls.filter((x) => x === "DELETE items").length, 1, "nobody writes while the hung call may land");
    await new Promise((r) => setTimeout(r, 70));
    assert.deepEqual(ids(s), [2, 1], "it landed, after the heart was taken off");
    s.before = null;
    const real = Date.now;
    Date.now = () => real() + FAV_LEASE_MS + 1000;
    try { await favList(e); } finally { Date.now = real; }
    assert.deepEqual(ids(s), [1], "the last tap holds");
  });
});

test("a playlist made by a Worker that stopped before it said so is found again by its own words, not made twice", async () => {
  await house({}, async (e, s) => {
    s.lostAnswer = true;
    assert.equal((await favTap(e, { uri: uri(1), on: true })).code, "waiting");
    assert.equal(s.made, 1);
    const real = Date.now;
    Date.now = () => real() + FAV_LEASE_MS + 1000;
    try { assert.equal((await favTap(e, { uri: uri(2), on: true })).code, "ok"); } finally { Date.now = real; }
    assert.equal(s.made, 1); assert.deepEqual(ids(s), [2, 1]);
    // Spotify saying "not found" for a moment over a list that is there.
    let once = 404;
    s.fail["DELETE items"] = () => { const x = once; once = 0; return x; };
    assert.equal((await favTap(e, { uri: uri(4), on: true })).code, "waiting");
    assert.equal((await favTap(e, { uri: uri(4), on: false })).code, "ok");
    assert.equal(s.made, 1); assert.deepEqual(ids(s), [2, 1]);
    // A ledger lost altogether: the same list again, whole. A playlist of the
    // owner's own that is called Favorites is never taken for it (the fake's).
    const e2 = env();
    await favTap(e2, { uri: uri(3), on: true });
    assert.equal(s.made, 1); assert.deepEqual(ids(s), [3, 2, 1]);
    assert.equal((await favList(e2)).songs.length, 3);
  });
});

test("a playlist longer than the house reads: its first songs, nothing taken out by what was not seen, and the page says so", async () => {
  await house({}, async (e, s) => {
    await favTap(e, { uri: uri(900), on: true });
    const own = s.songs;
    s.songs = [...Array.from({ length: FAV_MAX }, (_, i) => ({ id: id(i), at: 1000 })), ...own];
    const soon = Date.now() + 5 * 60 * 1000, list = await favList(e, soon);
    assert.equal(list.long, true); assert.equal(list.songs.length, FAV_MAX);
    assert.equal((await favTap(e, { uri: uri(900), on: true })).code, "ok", "still hearted, past the part that was read");
    const html = await (await worker.fetch(new Request(`https://x.test/notes/${KEY}/favorites`), e)).text();
    assert.match(html, /holds more than 500 songs in Spotify/);
  });
});

test("the page: rows, Undo at its place, and the doors refuse a stranger", async () => {
  await house({ known: (x) => (x === id(1) ? { name: 'A "B" <i>', artists: [{ name: "C & D" }] } : null) }, async (e, s) => {
    const at = `https://x.test/notes/${KEY}/favorites`;
    const get = async (q = "") => { const r = await worker.fetch(new Request(at + q), e); return { status: r.status, html: await r.text() }; };
    const post = (door, body, headers = { origin: "https://x.test" }) => worker.fetch(new Request(`${at}/${door}`, { method: "POST", headers, body: new URLSearchParams(body), redirect: "manual" }), e);
    let p = await get();
    assert.equal(p.status, 200); assert.match(p.html, /Nothing here yet/); assert.equal(s.calls.length, 0, "an empty list asks Spotify nothing");
    for (const n of [1, 2, 3]) assert.deepEqual(await (await post("tap", { uri: uri(n), on: "1", dj: "hank" })).json(), { code: "ok", on: true });
    p = await get();
    assert.match(p.html, /<b>3<\/b> songs · play goes to the/);
    assert.ok(p.html.includes("A &quot;B&quot; &lt;i&gt;") && !p.html.includes('A "B" <i>'), "a title is text");
    assert.match(p.html, /Hank · today/);
    assert.match(p.html, /aria-current="page"[^>]*>Favorites|>Favorites<\/a>/);
    // Out, and back where it was.
    let r = await post("act", { do: "drop", uri: uri(2), pos: "1", t: "Song S002" });
    assert.equal(r.status, 303); assert.deepEqual(ids(s), [3, 1]);
    p = await get(new URL(r.headers.get("location"), at).search);
    assert.match(p.html, /Song S002 is out of Favorites\./);
    r = await post("act", { do: "undo", uri: uri(2), pos: "1" });
    assert.deepEqual(ids(s), [3, 2, 1]);
    assert.match((await get(new URL(r.headers.get("location"), at).search)).html, /Back in Favorites\./);
    // Strangers.
    assert.equal((await post("tap", { uri: uri(5), on: "1" }, { origin: "https://evil.test" })).status, 403);
    assert.equal((await post("tap", { uri: uri(5), on: "1" }, {})).status, 403, "a heart only from the house's own script");
    assert.equal((await post("act", { do: "empty" }, { origin: "https://evil.test" })).status, 403);
    assert.equal((await post("play", { do: "all", device: "Somebody's" })).status, 400);
    assert.equal((await worker.fetch(new Request(`${at}/tap`), e)).status, 405);
    assert.equal((await worker.fetch(new Request(at.replace(KEY, "wrongwrongwrongwrong")), e)).status, 404);
    assert.deepEqual(ids(s), [3, 2, 1]);
    // A said line is one of the page's own, never what the address carries.
    assert.ok(!(await get("?said=<b>hi&played=<b>x&on=Nobody")).html.includes("<b>hi"));
  });
});

test("a house with no Spotify has no Favorites", async () => {
  const f = installFetch(), e = env();
  e.SPOTIFY_REFRESH_TOKEN = ""; e.SPOTIFY_CLIENT_ID = "";
  try { assert.equal((await worker.fetch(new Request(`https://x.test/notes/${KEY}/favorites`), e)).status, 404); } finally { f.restore(); }
});

test("play: the list from its top or from a song, a mixed order as songs, and the album", async () => {
  await house({}, async (e, s) => {
    for (const n of [1, 2, 3]) await favTap(e, { uri: uri(n), on: true });
    const inner = globalThis.fetch, sent = [];
    let ctx = null;
    globalThis.fetch = async (u, init = {}) => {
      const url = new URL(String(u));
      if (url.pathname === "/v1/me/player/play") { const b = JSON.parse(init.body); sent.push(b); ctx = b.context_uri ?? null; return new Response(null, { status: 204 }); }
      if (url.pathname === "/v1/me/player" && (init.method ?? "GET") === "GET") return Response.json({ is_playing: true, device: { id: "device-1", name: "Pro Plus" }, context: ctx ? { uri: ctx } : null, item: { id: (sent.at(-1)?.uris?.[0] ?? uri(1)).split(":")[2], uri: sent.at(-1)?.uris?.[0] ?? uri(1), name: "x", artists: [] } });
      return inner(u, init);
    };
    try {
      const list = `spotify:playlist:${s.id}`;
      await favPlay(e, { what: "all", device: "Pro Plus" });
      await favPlay(e, { what: "song", uri: uri(2), device: "Pro Plus" });
      assert.equal(await favPlay(e, { what: "shuffle", device: "Pro Plus" }, () => 0), "ok");
      assert.equal(await favPlay(e, { what: "album", album: `spotify:album:${"A".repeat(22)}`, device: "Pro Plus" }), "ok");
      assert.equal(await favPlay(e, { what: "album", album: "spotify:album:../x", device: "Pro Plus" }), "failed");
      assert.equal(await favPlay(e, { what: "song", uri: "x", device: "Pro Plus" }), "failed");
      assert.equal(sent.length, 4, JSON.stringify(sent));
      assert.equal(sent[0].context_uri, list); assert.ok(!sent[0].offset);
      assert.deepEqual(sent[1].offset, { uri: uri(2) });
      assert.deepEqual([...sent[2].uris].sort(), [uri(1), uri(2), uri(3)]);
    } finally { globalThis.fetch = inner; }
  });
});

test("Just played: Spotify's songs newest first, each once, with their hearts", async () => {
  await house({}, async (e) => {
    await favTap(e, { uri: uri(2), on: true });
    const inner = globalThis.fetch, at = (m) => new Date(Date.now() - m * 60_000).toISOString();
    const row = (n, m) => ({ played_at: at(m), track: { uri: uri(n), name: `Song ${n}`, artists: [{ name: "A" }], duration_ms: 1, album: { name: "x", images: [] } } });
    globalThis.fetch = async (u, init) => (String(u).includes("/recently-played") ? Response.json({ items: [row(1, 5), row(2, 9), row(1, 30)] }) : inner(u, init));
    try {
      const just = await justPlayed(e);
      assert.deepEqual(just.songs.map((x) => [x.uri, x.on]), [[uri(1), false], [uri(2), true]]);
      const html = await (await worker.fetch(new Request(`https://x.test/notes/${KEY}/favorites/just`), e)).text();
      assert.match(html, /5 min ago/);
      assert.equal((html.match(/data-keep="spotify/g) ?? []).length, 2);
    } finally { globalThis.fetch = inner; }
  });
});

test("the TV: a heart for a song whose mark is known, playing or paused, and none otherwise", () => {
  const PRO = { name: "Pro Plus", slug: "pro-plus", wiim: true };
  const o = { state: "playing", track: "A", artists: "B", device: "Pro Plus", pausable: "Pro Plus", uri: uri(1), fav: true, who: { dj: "hank", name: "Hank" } };
  assert.deepEqual(tvBand(o, PRO).heart, { uri: uri(1), on: true, dj: "hank" });
  assert.equal(tvBand({ ...o, fav: undefined }, PRO).heart, null);
  assert.equal(tvBand(o, { name: "Ultra", slug: "ultra", wiim: true }).heart, null, "not for a song in another room");
  const paused = { device: "Pro Plus", track: "A", again: true, uri: uri(2), fav: false, preset: { btn: 1, name: "Requests", dj: "Hank" } };
  assert.deepEqual(tvBand({ state: "quiet", paused }, PRO).heart, { uri: uri(2), on: false, dj: "" });
  const lan = { hands: true, at: 1, speakers: { "Pro Plus": { state: "play", source: "Tidal", track: "T", artists: "U", trackId: "5" } } };
  assert.equal(tvBand({ state: "quiet", lan }, PRO).heart, null, "nothing from Tidal");
});

test("Favorites on the TV: covers that play in the room shown, the Shelf's way in, and what a press came to", async () => {
  await house({ known: (x) => (x === id(2) ? { name: 'A "B" <i>', album: { name: "x", images: [{ url: "https://i.scdn.co/image/c", width: 300 }, { url: "https://evil.test/x", width: 200 }] } } : null) }, async (e, s) => {
    const tv = `https://x.test/buttons/${KEY}/tv`;
    const get = async (q) => (await worker.fetch(new Request(`${tv}/${q}`), e)).text();
    assert.match(await get("shelf?room=ultra"), /data-f="favorites" href="[^"]+\/tv\/favorites\?room=ultra"/);
    assert.match(await get("favorites?room=ultra"), /press the heart on the song page/);
    for (const n of [1, 2]) await favTap(e, { uri: uri(n), on: true, dj: "hank" });
    const html = await get("favorites?room=ultra");
    assert.match(html, /2 songs · a press plays on the Ultra/);
    assert.ok(html.includes(`action="/notes/${KEY}/favorites/play"`) && html.includes('name="device" value="Ultra"'));
    assert.match(html, new RegExp(`name="uri" value="${uri(2)}" data-f="s:0" data-home`), "the newest first, in hand");
    assert.ok(html.includes("A &quot;B&quot; &lt;i&gt;") && !html.includes('A "B" <i>') && !html.includes("evil.test"));
    const press = (body) => worker.fetch(new Request(`https://x.test/notes/${KEY}/favorites/play`, { method: "POST", redirect: "manual", headers: { origin: "https://x.test" }, body: new URLSearchParams({ back: "tv", ...body }) }), e);
    const inner = globalThis.fetch, sent = [];
    globalThis.fetch = async (u, init = {}) => {
      const url = new URL(String(u));
      if (url.pathname === "/v1/me/player/play") { sent.push(JSON.parse(init.body)); return new Response(null, { status: 204 }); }
      if (url.pathname === "/v1/me/player" && (init.method ?? "GET") === "GET" && sent.length) return Response.json({ is_playing: true, device: { id: "device-1", name: "Pro Plus" }, context: { uri: sent.at(-1).context_uri }, item: { id: id(1), uri: uri(1), name: "x", artists: [] } });
      return inner(u, init);
    };
    try {
      const r = await press({ device: "Pro Plus", uri: uri(1) });
      assert.equal(r.status, 303); assert.equal(r.headers.get("location"), `/buttons/${KEY}/tv?room=pro-plus&sp=fav-ok`);
      assert.deepEqual(sent[0].offset, { uri: uri(1) }, "a cover names its song, and the list goes on from there");
    } finally { globalThis.fetch = inner; }
    assert.match((await press({ device: "Ultra", do: "all" })).headers.get("location"), /sp=fav-(asleep|failed)$/, "a speaker Spotify does not list");
    const said = await (await worker.fetch(new Request(`${tv}?room=pro-plus&sp=fav-asleep`), e)).text();
    assert.match(said, /The Pro Plus is not in Spotify&#39;s list right now|The Pro Plus is not in Spotify's list right now/);
  });
});

// A PRESS THAT FAILS IS SAID IN PLACE here too (2026-12-24): Play all, Shuffle,
// Remove and Undo were the browser's own forms, so offline they left the app
// on the browser's error page. The guard also stops a second send.
test("Favorites' forms are sent from the page, and answered with where to go next", async () => {
  await house({}, async (e) => {
    const at = `https://x.test/notes/${KEY}/favorites`;
    await worker.fetch(new Request(`${at}/tap`, { method: "POST", headers: { origin: "https://x.test" }, body: new URLSearchParams({ uri: uri(1), on: "1" }) }), e);
    const html = await (await worker.fetch(new Request(at), e)).text();
    assert.equal(html.split("A PRESS THAT FAILS IS SAID IN PLACE").length, 2, "the guard, once");
    assert.ok(!html.includes("__sent"), "one guard against a second send: another would swallow the try again");
    assert.ok(!/<form[^>]*(target=|data-native|multipart)/.test(html), "every form is one the guard takes");
    const r = await worker.fetch(new Request(`${at}/act`, { method: "POST", headers: { origin: "https://x.test", "x-fmwax-page": "1" }, body: new URLSearchParams({ do: "drop", uri: uri(1), pos: "0", t: "S" }) }), e);
    assert.equal(r.status, 200); assert.match((await r.json()).to, /\/favorites\?out=/);
  });
});
